import {
	BehaviorSubject,
	combineLatest,
	concatMap,
	distinctUntilChanged,
	map,
	Observable,
	of,
	shareReplay,
	tap,
} from "rxjs";
import type { WalletId } from "../utils/WalletId";
import { createDeferredConnects } from "./deferredConnects";
import { abortedError, type KheopskitError, toConnectError } from "./errors";
import { AccessRevoked, forgetRevokedWallet, reconnect } from "./reconnect";
import type { KheopskitStore } from "./store";
import type { BaseWallet, ConnectOptions, WalletStatus } from "./types";

/**
 * Compare two wallet arrays by their relevant properties (not functions).
 * Shared by every platform's injected-wallets stream.
 */
const walletsEqual = <
	W extends Pick<BaseWallet, "id" | "status" | "error" | "name">,
>(
	a: W[],
	b: W[],
): boolean => {
	if (a.length !== b.length) return false;
	return a.every(
		(w, i) =>
			w.id === b[i]?.id &&
			w.status === b[i]?.status &&
			w.error === b[i]?.error &&
			w.name === b[i]?.name,
	);
};

/**
 * The platform-specific surface of an injected-wallets stream. Everything else
 * — the connect/disconnect state machine, the connected-ids bookkeeping, the
 * store persistence, change detection and sharing — is owned by
 * {@link createInjectedWallets$}.
 *
 * @typeParam TSource - a wallet as the platform's registry reports it
 * @typeParam TWallet - the platform's wallet type
 * @typeParam THandle - live connection handle retained while connected
 */
export type InjectedWalletsAdapter<
	TSource,
	TWallet extends BaseWallet,
	THandle = void,
> = {
	/** Live registry of the platform's injected wallets (emits `[]` during SSR). */
	sources$: Observable<readonly TSource[]>;
	/** Stable wallet id for a registry entry. */
	getWalletId: (source: TSource) => WalletId;
	/**
	 * Platform connect call. The resolved value is retained as the wallet's
	 * live handle until disconnect.
	 */
	connect: (
		source: TSource,
		walletId: WalletId,
		automatic: boolean,
	) => Promise<THandle>;
	reconnect?: "silent" | "enable";
	grantsNoAccount?: (handle: THandle) => boolean;
	isAccessRevoked?: (error: unknown) => boolean;
	/** `true` maps the platform's rejection to `USER_REJECTED`; absent means never. */
	isUserRejection?: (error: unknown) => boolean;
	releaseAbandonedHandle?: (handle: THandle, walletId: WalletId) => void;
	/**
	 * Optional platform disconnect call. The wallet shows disconnected while it
	 * runs and shows connected again if it fails.
	 */
	disconnect?: (source: TSource, walletId: WalletId) => Promise<void>;
	/**
	 * Runs after a disconnect fully applied — the place to drop cached account
	 * observables so a later reconnect rebuilds them against a fresh handle.
	 */
	onDisconnected?: (walletId: WalletId) => void;
	/** Build the platform wallet object for one registry entry. */
	buildWallet: (args: {
		source: TSource;
		walletId: WalletId;
		/** Live connection handle; `undefined` while disconnected. */
		handle: THandle | undefined;
		status: WalletStatus;
		error: KheopskitError | undefined;
		isConnected: boolean;
		connect: (options?: ConnectOptions) => Promise<void>;
		disconnect: () => Promise<void>;
	}) => TWallet;
};

type Connecting = {
	status: "connecting";
	promise: Promise<void>;
	silent: boolean;
	anchored: boolean;
	manualAnchored: boolean;
	waiting: number;
	answered: boolean;
	abort: () => void;
};

type Connection<THandle> =
	| Connecting
	| { status: "connected"; handle: THandle }
	| { status: "disconnecting"; handle: THandle; settled: Promise<void> }
	| { status: "disconnected"; error: KheopskitError };

const join = (
	connecting: Connecting,
	walletId: WalletId,
	signal: AbortSignal | undefined,
): Promise<void> => {
	if (!signal) {
		connecting.anchored = true;
		return connecting.promise;
	}
	connecting.waiting++;
	return new Promise<void>((resolve, reject) => {
		const leave = () => {
			if (connecting.answered) return;
			reject(abortedError(walletId, "connect"));
			connecting.waiting--;
			if (!connecting.anchored && connecting.waiting === 0) connecting.abort();
		};
		signal.addEventListener("abort", leave, { once: true });
		connecting.promise
			.then(resolve, reject)
			.finally(() => signal.removeEventListener("abort", leave));
	});
};

/**
 * The shared engine behind every platform's injected-wallets stream: tracks
 * each wallet's connection (pending attempt or live handle), shares one
 * in-flight connect per wallet, persists connected ids to the store for
 * auto-reconnect, and re-emits the wallet list whenever the registry or
 * connection state changes.
 */
export const createInjectedWallets$ = <
	TSource,
	TWallet extends BaseWallet,
	THandle = void,
>(
	store: KheopskitStore,
	adapter: InjectedWalletsAdapter<TSource, TWallet, THandle>,
): Observable<TWallet[]> =>
	new Observable<TWallet[]>((subscriber) => {
		const connections$ = new BehaviorSubject<
			ReadonlyMap<WalletId, Connection<THandle>>
		>(new Map());
		const teardown = new AbortController();
		const queued = createDeferredConnects();
		let present = new Set<WalletId>();

		const abortConnectsOfSourcesThatLeft = (sources: readonly TSource[]) => {
			present = new Set(sources.map((source) => adapter.getWalletId(source)));
			for (const [walletId, connection] of connections$.value)
				if (connection.status === "connecting" && !present.has(walletId))
					connection.abort();
		};

		const setConnection = (
			walletId: WalletId,
			connection: Connection<THandle> | undefined,
		) => {
			const next = new Map(connections$.value);
			if (connection) next.set(walletId, connection);
			else next.delete(walletId);
			connections$.next(next);
		};

		const publishConnected = (
			walletId: WalletId,
			handle: THandle,
			onPublished?: () => void,
		) => {
			const connected: Connection<THandle> = { status: "connected", handle };
			setConnection(walletId, connected);
			onPublished?.();
			if (connections$.value.get(walletId) === connected)
				store.rememberWallet(walletId);
		};

		const startConnect = (
			source: TSource,
			walletId: WalletId,
			signal: AbortSignal | undefined,
			automatic: boolean,
		): Promise<void> => {
			const controller = new AbortController();
			const promise = new Promise<void>((resolve, reject) => {
				controller.signal.addEventListener(
					"abort",
					() => {
						setConnection(walletId, undefined);
						reject(abortedError(walletId, "connect"));
					},
					{ once: true },
				);
				new Promise<THandle>((res) =>
					res(adapter.connect(source, walletId, automatic)),
				).then(
					(handle) => {
						connecting.answered = true;
						if (controller.signal.aborted) {
							adapter.releaseAbandonedHandle?.(handle, walletId);
							return;
						}
						if (
							automatic &&
							!manuallyJoined() &&
							adapter.grantsNoAccount?.(handle)
						) {
							adapter.releaseAbandonedHandle?.(handle, walletId);
							setConnection(walletId, undefined);
							forgetRevokedWallet(store, walletId);
							reject(new AccessRevoked());
							return;
						}
						publishConnected(walletId, handle, resolve);
					},
					(error) => {
						connecting.answered = true;
						if (controller.signal.aborted) return;
						const connectError = toConnectError(
							error,
							walletId,
							adapter.isUserRejection ?? (() => false),
						);
						const revoked =
							error instanceof AccessRevoked ||
							!!adapter.isAccessRevoked?.(error);
						if (
							automatic &&
							(revoked || connectError.code === "USER_REJECTED")
						) {
							const retrySilent =
								connecting.silent &&
								revoked &&
								connectError.code !== "USER_REJECTED";
							setConnection(
								walletId,
								!retrySilent && manuallyJoined()
									? { status: "disconnected", error: connectError }
									: undefined,
							);
							forgetRevokedWallet(store, walletId);
							reject(retrySilent ? new AccessRevoked() : connectError);
							return;
						}
						setConnection(walletId, {
							status: "disconnected",
							error: connectError,
						});
						reject(connectError);
					},
				);
			});
			const connecting: Connecting = {
				status: "connecting",
				promise,
				silent: automatic && adapter.reconnect === "silent",
				anchored: false,
				manualAnchored: false,
				waiting: 0,
				answered: false,
				abort: () => {
					if (connections$.value.get(walletId) === connecting)
						controller.abort();
				},
			};
			const manuallyJoined = () =>
				connecting.manualAnchored || connecting.waiting > 0;
			setConnection(walletId, connecting);
			return join(connecting, walletId, signal);
		};

		const untilSettled = (
			disconnecting: Promise<void>,
			walletId: WalletId,
			signal: AbortSignal,
		): Promise<void> =>
			new Promise<void>((resolve, reject) => {
				const signals = [teardown.signal, signal];
				const settle = () => {
					for (const s of signals) s.removeEventListener("abort", settle);
					if (signals.some((s) => s.aborted))
						reject(abortedError(walletId, "connect"));
					else resolve();
				};
				if (signals.some((s) => s.aborted)) return settle();
				for (const s of signals)
					s.addEventListener("abort", settle, { once: true });
				disconnecting.then(settle, settle);
			});

		const connect = (
			source: TSource,
			walletId: WalletId,
			options?: ConnectOptions,
			automatic = false,
		): Promise<void> => {
			if (teardown.signal.aborted || !present.has(walletId))
				return Promise.reject(abortedError(walletId, "connect"));
			const current = connections$.value.get(walletId);
			if (current?.status === "connected") return Promise.resolve();
			if (current?.status === "disconnecting")
				return queued.defer(
					walletId,
					options?.signal,
					(signal) => untilSettled(current.settled, walletId, signal),
					() => connect(source, walletId, options, automatic),
				);
			if (options?.signal?.aborted)
				return Promise.reject(abortedError(walletId, "connect"));
			if (current?.status === "connecting") {
				if (current.silent && !automatic)
					return queued.defer(
						walletId,
						options?.signal,
						async (signal) => {
							try {
								await join(current, walletId, signal);
								return false;
							} catch (error) {
								if (error instanceof AccessRevoked) return true;
								throw error;
							}
						},
						(retry) =>
							retry ? connect(source, walletId, options) : Promise.resolve(),
					);
				if (!automatic && !options?.signal) current.manualAnchored = true;
				return join(current, walletId, options?.signal);
			}
			return startConnect(source, walletId, options?.signal, automatic);
		};

		const forgetAndDisconnect = async (
			source: TSource,
			walletId: WalletId,
			handle: THandle,
		): Promise<void> => {
			try {
				store.forgetWallet(walletId);
				await adapter.disconnect?.(source, walletId);
			} catch (error) {
				if (!teardown.signal.aborted) publishConnected(walletId, handle);
				throw error;
			}
			if (teardown.signal.aborted) return;
			setConnection(walletId, undefined);
			adapter.onDisconnected?.(walletId);
		};

		const disconnectConnected = (
			source: TSource,
			walletId: WalletId,
			handle: THandle,
		): Promise<void> => {
			let settle!: (platformDisconnect: Promise<void>) => void;
			const settled = new Promise<void>((resolve) => {
				settle = resolve;
			});
			setConnection(walletId, { status: "disconnecting", handle, settled });
			settle(forgetAndDisconnect(source, walletId, handle));
			return settled;
		};

		const disconnect = (source: TSource, walletId: WalletId): Promise<void> => {
			queued.cancel(walletId);
			const current = connections$.value.get(walletId);
			if (current?.status === "connected")
				return disconnectConnected(source, walletId, current.handle);
			if (current?.status === "disconnecting") return current.settled;
			store.forgetWallet(walletId);
			if (!current) return Promise.resolve();
			if (current.status === "disconnected") {
				if (connections$.value.get(walletId) === current)
					setConnection(walletId, undefined);
				return Promise.resolve();
			}
			current.abort();
			return Promise.resolve();
		};

		const sub = combineLatest([adapter.sources$, connections$])
			.pipe(
				tap(([sources]) => abortConnectsOfSourcesThatLeft(sources)),
				map(([sources, connections]) =>
					sources.map((source): TWallet => {
						const walletId = adapter.getWalletId(source);
						const connection = connections.get(walletId);
						const connected =
							connection?.status === "connected" ? connection : undefined;
						const wallet = adapter.buildWallet({
							source,
							walletId,
							handle: connected?.handle,
							status:
								connection?.status === "disconnecting"
									? "disconnected"
									: (connection?.status ?? "disconnected"),
							error:
								connection?.status === "disconnected"
									? connection.error
									: undefined,
							isConnected: connected !== undefined,
							connect: (options) => connect(source, walletId, options),
							disconnect: () => disconnect(source, walletId),
						});
						if (adapter.reconnect)
							Object.defineProperty(wallet, reconnect, {
								value: () => connect(source, walletId, undefined, true),
							});
						return wallet;
					}),
				),
				distinctUntilChanged(walletsEqual),
				concatMap((wallets) => of(wallets)),
			)
			.subscribe(subscriber);

		return () => {
			teardown.abort();
			for (const connection of connections$.value.values())
				if (connection.status === "connecting") connection.abort();
			sub.unsubscribe();
		};
	}).pipe(shareReplay({ refCount: true, bufferSize: 1 }));

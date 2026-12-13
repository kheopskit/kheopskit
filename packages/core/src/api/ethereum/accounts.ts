import {
	combineLatest,
	distinctUntilChanged,
	firstValueFrom,
	map,
	Observable,
	of,
	ReplaySubject,
	race,
	shareReplay,
	tap,
	timer,
} from "rxjs";
import {
	createWalletClient,
	custom,
	type EIP1193Provider,
	getAddress,
} from "viem";
import { getWalletAccountId } from "../../utils";
import { getCachedObservable$ } from "../../utils/getCachedObservable";
import {
	createPlatformAccounts$,
	getCaip10Addresses,
	getSessionCaip10s,
	type LiveWalletConnectWallet,
} from "../platformAccounts";
import { AccessRevoked } from "../reconnect";
import type { WalletConnectWallet } from "../types";
import type {
	EthereumAccount,
	EthereumInjectedWallet,
	EthereumWallet,
} from "./types";

const normalizeEvmChainId = (value: unknown): number | undefined => {
	let raw = value;

	if (typeof raw === "string" && raw.startsWith("eip155:")) {
		raw = raw.slice("eip155:".length);
	}

	if (typeof raw === "bigint") {
		return raw >= 0n ? Number(raw) : undefined;
	}

	if (typeof raw === "number") {
		return Number.isInteger(raw) && raw >= 0 ? raw : undefined;
	}

	if (typeof raw === "string") {
		const normalized = raw.trim().toLowerCase();
		if (!normalized) return undefined;
		const parsed = normalized.startsWith("0x")
			? Number.parseInt(normalized, 16)
			: Number.parseInt(normalized, 10);
		return Number.isNaN(parsed) ? undefined : parsed;
	}

	return undefined;
};

const toCaipNetworkId = (value: unknown): string | undefined => {
	const chainId = normalizeEvmChainId(value);
	return chainId === undefined ? undefined : `eip155:${chainId}`;
};

type ReportedAccounts = {
	addresses: string[];
	chainId: number | undefined;
	recovery?: { awaitingChain: boolean; needsAccounts: boolean };
	release?: () => void;
};

const lastReported = new WeakMap<EIP1193Provider, ReportedAccounts>();

const CHAIN_ANSWER_TIMEOUT_MS = 2_000;
const MAX_PERMISSION_READS = 3;

const readPermissions = (provider: EIP1193Provider) =>
	provider.request({ method: "eth_accounts" }).then(
		(addresses) => ({ addresses }),
		(error: unknown) => ({ error }),
	);

const readChainId = (provider: EIP1193Provider) =>
	firstValueFrom(
		race(
			provider
				.request({ method: "eth_chainId" })
				.then(normalizeEvmChainId, () => undefined),
			timer(CHAIN_ANSWER_TIMEOUT_MS).pipe(map(() => undefined)),
		),
	);

export const requestAccountsOnChain = async (
	provider: EIP1193Provider,
	automatic = false,
) => {
	lastReported.get(provider)?.release?.();
	const reported: ReportedAccounts = { addresses: [], chainId: undefined };
	let accountsChanged = false;
	let reconnected = false;
	let connectEvents = 0;
	let wakeOnConnect: (() => void) | undefined;
	let chainEvents = 0;
	const handleAccountsChanged = (addresses: string[]) => {
		accountsChanged = true;
		reported.addresses = addresses;
		if (reported.recovery) reported.recovery.needsAccounts = false;
	};
	const handleChainChanged = (value: unknown) => {
		const chainId = normalizeEvmChainId(value);
		if (reported.recovery && chainId === undefined) return;
		reported.chainId = chainId;
		if (reported.recovery) reported.recovery.awaitingChain = false;
		chainEvents++;
	};
	const handleConnect = (info: { chainId?: unknown }) => {
		reconnected = true;
		connectEvents++;
		wakeOnConnect?.();
		if (!reported.recovery) return;
		reported.recovery.needsAccounts = !reported.addresses.length;
		handleChainChanged(info?.chainId);
	};
	const handleDisconnect = () => {
		reconnected = false;
		accountsChanged = false;
		reported.addresses = [];
		reported.chainId = undefined;
		reported.recovery = { awaitingChain: true, needsAccounts: false };
		chainEvents++;
	};
	const release = () => {
		provider.removeListener("accountsChanged", handleAccountsChanged);
		provider.removeListener("chainChanged", handleChainChanged);
		provider.removeListener("connect", handleConnect);
		provider.removeListener("disconnect", handleDisconnect);
		delete reported.release;
	};
	provider.on("accountsChanged", handleAccountsChanged);
	provider.on("chainChanged", handleChainChanged);
	provider.on("disconnect", handleDisconnect);
	provider.on("connect", handleConnect);
	try {
		let approved: string[];
		if (automatic) {
			let reads = 0;
			let pending: ReturnType<typeof readPermissions> | undefined;
			for (;;) {
				const before = connectEvents;
				const connected = new Promise<void>((resolve) => {
					wakeOnConnect = resolve;
				});
				if (!pending) {
					if (++reads > MAX_PERMISSION_READS)
						throw new Error(
							"Ethereum provider kept reconnecting during permission check",
						);
					pending = readPermissions(provider);
				}
				const answer = await Promise.race([connected, pending]);
				wakeOnConnect = undefined;
				if (!accountsChanged && reconnected && before !== connectEvents) {
					pending = undefined;
					continue;
				}
				if (answer && "error" in answer) throw answer.error;
				if (!answer && !accountsChanged) continue;
				approved = answer?.addresses ?? reported.addresses;
				break;
			}
		} else {
			approved = await provider.request({ method: "eth_requestAccounts" });
		}
		if (automatic && !(accountsChanged ? reported.addresses : approved).length)
			throw new AccessRevoked();
		if (
			!accountsChanged &&
			approved.length &&
			!(automatic && reported.recovery && !reconnected)
		)
			handleAccountsChanged(approved);
		const read = chainEvents;
		const hadAccounts = reported.addresses.length > 0;
		const chainId = await readChainId(provider);
		if (automatic && accountsChanged && !reported.addresses.length)
			throw new AccessRevoked();
		const recovery = reported.recovery;
		if (read === chainEvents) {
			if (!recovery) reported.chainId = chainId;
			else if (
				hadAccounts &&
				reported.addresses.length &&
				recovery.awaitingChain
			) {
				recovery.awaitingChain = false;
				reported.chainId = chainId;
			}
		}
		const expiry = setTimeout(release, 0);
		reported.release = () => {
			clearTimeout(expiry);
			release();
		};
		lastReported.set(provider, reported);
	} finally {
		if (!reported.release) release();
	}
};

const getInjectedWalletAccounts$ = (
	wallet: EthereumInjectedWallet,
): Observable<EthereumAccount[]> => {
	if (!wallet.isConnected) return of([]);

	return getCachedObservable$(`accounts:${wallet.id}`, () =>
		new Observable<EthereumAccount[]>((subscriber) => {
			const addresses$ = new ReplaySubject<string[]>(1);
			const chainId$ = new ReplaySubject<number | undefined>(1);
			const reported = lastReported.get(wallet.provider);
			if (reported) {
				addresses$.next(reported.addresses);
				chainId$.next(reported.chainId);
			}

			const getAccount = (
				address: string,
				chainId: number | undefined,
			): EthereumAccount => {
				const client = createWalletClient({
					account: address as `0x${string}`,
					transport: custom(wallet.provider as EIP1193Provider),
				});

				return {
					id: getWalletAccountId(wallet.id, address),
					platform: "ethereum",
					client,
					address: getAddress(address),
					chainId,
					walletName: wallet.name,
					walletId: wallet.id,
				};
			};

			let accountEvents = 0;
			let chainEvents = 0;
			let awaitingAccounts = !reported?.addresses.length;
			let recovery = reported?.recovery;
			let pendingAddresses: string[] | undefined;
			let readingChain = false;

			const reportChain = (chainId: number | undefined) => {
				if (recovery) recovery.awaitingChain = false;
				readingChain = false;
				chainId$.next(chainId);
				if (pendingAddresses) {
					const addresses = pendingAddresses;
					pendingAddresses = undefined;
					addresses$.next(addresses);
				}
			};

			const reportAccounts = (addresses: string[]) => {
				pendingAddresses = undefined;
				awaitingAccounts = !addresses.length;
				if (recovery) recovery.needsAccounts = false;
				if (!addresses.length || !recovery?.awaitingChain) {
					addresses$.next(addresses);
					return;
				}
				pendingAddresses = addresses;
				addresses$.next([]);
				if (readingChain) return;
				readingChain = true;
				const read = ++chainEvents;
				void readChainId(wallet.provider).then((chainId) => {
					if (read === chainEvents && !subscriber.closed) reportChain(chainId);
				});
			};

			const readAccounts = () => {
				const read = ++accountEvents;
				wallet.provider.request({ method: "eth_accounts" }).then(
					(addresses) => {
						if (read === accountEvents && !subscriber.closed)
							reportAccounts(addresses);
					},
					(error) => {
						if (read !== accountEvents || subscriber.closed) return;
						console.error("Failed to get accounts", error);
						reportAccounts([]);
					},
				);
			};

			const handleAccountsChanged = (addresses: string[]) => {
				accountEvents++;
				reportAccounts(addresses);
			};

			const handleChainChanged = (chainIdHex: unknown) => {
				const chainId = normalizeEvmChainId(chainIdHex);
				if (chainId === undefined && recovery?.awaitingChain) return;
				chainEvents++;
				reportChain(chainId);
			};

			const handleConnect = (connectInfo: { chainId?: unknown }) => {
				if (recovery) recovery.needsAccounts = awaitingAccounts;
				handleChainChanged(connectInfo?.chainId);
				if (awaitingAccounts) readAccounts();
			};

			const handleDisconnect = () => {
				accountEvents++;
				chainEvents++;
				pendingAddresses = undefined;
				readingChain = false;
				awaitingAccounts = true;
				recovery = { awaitingChain: true, needsAccounts: false };
				addresses$.next([]);
				chainId$.next(undefined);
			};

			// Subscribe to provider events
			wallet.provider.on("accountsChanged", handleAccountsChanged);
			wallet.provider.on("chainChanged", handleChainChanged);
			wallet.provider.on("connect", handleConnect);
			wallet.provider.on("disconnect", handleDisconnect);

			reported?.release?.();

			if (reported?.recovery) {
				if (reported.recovery.needsAccounts) readAccounts();
				else if (reported.recovery.awaitingChain && reported.addresses.length)
					reportAccounts(reported.addresses);
			} else {
				const chainEventsBeforeRead = chainEvents;
				readAccounts();
				const chainOutdated = () => chainEvents !== chainEventsBeforeRead;
				wallet.provider
					.request({ method: "eth_chainId" })
					.then((chainIdHex: unknown) => {
						if (!chainOutdated())
							chainId$.next(normalizeEvmChainId(chainIdHex));
					})
					.catch(() => {
						if (!chainOutdated()) chainId$.next(undefined);
					});
			}

			// Combine addresses + chainId into account list
			const sub = combineLatest([addresses$, chainId$])
				.pipe(
					tap(([addresses, chainId]) =>
						lastReported.set(wallet.provider, {
							addresses: pendingAddresses ?? addresses,
							chainId,
							recovery: addresses.length ? undefined : recovery,
						}),
					),
					map(([addresses, chainId]) =>
						addresses.map((addr) => getAccount(addr, chainId)),
					),
				)
				.subscribe(subscriber);

			return () => {
				wallet.provider.removeListener(
					"accountsChanged",
					handleAccountsChanged,
				);
				wallet.provider.removeListener("chainChanged", handleChainChanged);
				wallet.provider.removeListener("connect", handleConnect);
				wallet.provider.removeListener("disconnect", handleDisconnect);
				sub.unsubscribe();
			};
		}).pipe(shareReplay({ refCount: true, bufferSize: 1 })),
	);
};

const wrapWalletConnectProvider = (
	provider: EIP1193Provider,
	sessionTopic: string,
	caipNetworkId: string | undefined,
): EIP1193Provider => {
	return new Proxy(provider, {
		get(target, prop, receiver) {
			if (prop !== "request") return Reflect.get(target, prop, receiver);

			// biome-ignore lint/suspicious/noExplicitAny: EIP-1193 request args
			return (args: any) => {
				if (!args || typeof args !== "object" || !args.method)
					return target.request(args);
				// Build a new object rather than mutating the caller's args: the
				// EIP-1193 request object is owned by viem and may be frozen or reused.
				const next = { ...args };
				if (next.topic === undefined) next.topic = sessionTopic;
				if (next.chainId === undefined && caipNetworkId !== undefined)
					next.chainId = caipNetworkId;
				// WalletConnect's UniversalProvider reads the target CAIP chain id from
				// the SECOND positional argument of `request(args, chainId)`, not from a
				// field on the args object. This AppKit instance has no native eip155
				// adapter, so the provider has no default chain — without the positional
				// chain id every call is rejected ("Unsupported chains" / "Method not
				// found"). Pass it positionally so the request routes to the session's
				// chain.
				return (
					target.request as (a: unknown, chainId?: string) => Promise<unknown>
				)(next, caipNetworkId);
			};
		},
	});
};

const sameAddresses = (a: string[], b: string[]) =>
	a.length === b.length && a.every((addr, i) => addr === b[i]);

const getWalletConnectAccounts$ = (
	wallet: LiveWalletConnectWallet,
): Observable<EthereumAccount[]> => {
	const provider = wallet.appKit.getProvider("eip155");

	if (!wallet.platforms.includes("ethereum") || !provider?.session)
		return of([]);

	return getCachedObservable$(`accounts:${wallet.id}:ethereum:`, () =>
		new Observable<EthereumAccount[]>((subscriber) => {
			const caipNetworkId$ = new ReplaySubject<string | undefined>(1);
			const addresses$ = new ReplaySubject<string[]>(1);

			// AppKit's getAccount("eip155").allAccounts is empty because this AppKit
			// instance has no native eip155 adapter — eip155 runs through the
			// WalletConnect UniversalProvider, so the session is the source of truth
			// (mirrors the polkadot/solana AppKit paths). Accounts are CAIP-10 strings
			// ("eip155:<chainRef>:<address>"), one entry per chain, so dedupe to unique
			// addresses. Read live on each change so switching/adding accounts is
			// reflected.
			const readAddresses = (): string[] => {
				const session = provider.session;
				if (!session) return [];
				const addresses = new Set<string>();
				for (const raw of getCaip10Addresses(
					getSessionCaip10s(session, "eip155"),
				)) {
					try {
						addresses.add(getAddress(raw));
					} catch {
						// skip malformed CAIP-10 address
					}
				}
				return [...addresses];
			};

			// Derive the CAIP network id from the session's eip155 CAIP-10 accounts
			// ("eip155:<ref>:<addr>") as a synchronous fallback for eth_chainId.
			const readCaipNetworkId = (): string | undefined => {
				const session = provider.session;
				if (!session) return undefined;
				for (const account of getSessionCaip10s(session, "eip155")) {
					const ref = account.split(":")[1];
					if (ref) return `eip155:${ref}`;
				}
				return undefined;
			};

			const handleChainChanged = (chainId: unknown) => {
				const caipNetworkId = toCaipNetworkId(chainId);
				if (caipNetworkId) {
					caipNetworkId$.next(caipNetworkId);
				}
			};

			const handleAccountsChanged = () => addresses$.next(readAddresses());

			provider.on("chainChanged", handleChainChanged);
			provider.on("accountsChanged", handleAccountsChanged);
			provider.on("session_update", handleAccountsChanged);
			// Seed the chain id from the session synchronously so the account list can
			// surface even if eth_chainId never resolves; eth_chainId then refines it.
			// Without this seed, combineLatest below never fires when eth_chainId
			// rejects or returns an unparseable value, and the accounts silently never
			// appear (the injected path seeds undefined on failure for the same reason).
			caipNetworkId$.next(readCaipNetworkId());
			provider
				.request({ method: "eth_chainId" })
				.then(handleChainChanged)
				.catch(() => {});
			addresses$.next(readAddresses());

			const sub = combineLatest([
				caipNetworkId$.pipe(distinctUntilChanged()),
				addresses$.pipe(distinctUntilChanged(sameAddresses)),
			])
				.pipe(
					map(([caipNetworkId, addresses]) => {
						const chainId = normalizeEvmChainId(caipNetworkId);
						const transport = custom(
							wrapWalletConnectProvider(
								provider as unknown as EIP1193Provider,
								// biome-ignore lint/style/noNonNullAssertion: legacy
								provider.session!.topic,
								caipNetworkId,
							),
						);
						return addresses.map((addr): EthereumAccount => {
							const client = createWalletClient({
								account: addr as `0x${string}`,
								transport,
							});

							return {
								id: getWalletAccountId(wallet.id, addr),
								platform: "ethereum",
								walletName: wallet.name,
								walletId: wallet.id,
								address: addr as `0x${string}`,
								client,
								chainId,
							};
						});
					}),
				)
				.subscribe(subscriber);

			return () => {
				provider.off("chainChanged", handleChainChanged);
				provider.off("accountsChanged", handleAccountsChanged);
				provider.off("session_update", handleAccountsChanged);
				sub.unsubscribe();
			};
		}).pipe(shareReplay({ refCount: true, bufferSize: 1 })),
	);
};

export const getEthereumAccounts$ = (
	ethereumWallets: Observable<(EthereumWallet | WalletConnectWallet)[]>,
) =>
	createPlatformAccounts$({
		wallets$: ethereumWallets,
		getInjectedAccounts$: getInjectedWalletAccounts$,
		getWalletConnectAccounts$,
		// Re-emit on chain switches, not just account id changes.
		accountChangeKey: (account) => `${account.id}|${account.chainId ?? ""}`,
	});

import {
	combineLatest,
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
	isAddress,
	MethodNotSupportedRpcError,
	UnauthorizedProviderError,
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
import type { WalletConnectProvider, WalletConnectWallet } from "../types";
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
	if (
		typeof value === "string" &&
		!/^(?:eip155:)?(?:0x[0-9a-f]+|[0-9]+)$/i.test(value)
	)
		return undefined;
	const chainId = normalizeEvmChainId(value);
	return Number.isSafeInteger(chainId) ? `eip155:${chainId}` : undefined;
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

type SigningTarget = { signer: unknown; chainId?: unknown };

const signingTargetFor = (
	method: string,
): ((params: unknown[]) => SigningTarget) | undefined => {
	switch (method) {
		case "personal_sign":
			return ([, signer]) => ({ signer });
		case "eth_signTypedData":
		case "eth_signTypedData_v1":
			return ([first, second]) => ({
				signer: Array.isArray(first) ? second : first,
			});
		case "eth_sign":
		case "eth_signTypedData_v3":
		case "eth_signTypedData_v4":
			return ([signer]) => ({ signer });
		case "eth_sendTransaction":
		case "wallet_sendTransaction":
		case "wallet_sendCalls":
		case "eth_signTransaction":
			return ([transaction]) => {
				if (
					!transaction ||
					typeof transaction !== "object" ||
					!("from" in transaction)
				)
					return { signer: undefined };
				return {
					signer: transaction.from,
					chainId: "chainId" in transaction ? transaction.chainId : undefined,
				};
			};
		default:
			return undefined;
	}
};

const matchesNetwork = (value: unknown, network: string) => {
	if (typeof value === "string" && !/^(?:0x[0-9a-f]+|[0-9]+)$/i.test(value))
		return false;
	const id = normalizeEvmChainId(value);
	return Number.isSafeInteger(id) && network === `eip155:${id}`;
};

const requireSigningGrant = (
	{ namespaces }: NonNullable<WalletConnectProvider["session"]>,
	network: string,
	method: string,
	signer: unknown,
) => {
	if (typeof signer !== "string" || !isAddress(signer, { strict: false }))
		throw new UnauthorizedProviderError(
			new Error("Missing WalletConnect signer"),
		);
	const target = `${network}:${signer.toLowerCase()}`;
	const grants = [namespaces.eip155, namespaces[network]].filter((grant) =>
		grant?.accounts?.some((account) => account.toLowerCase() === target),
	);
	if (grants.some((grant) => grant?.methods?.includes(method))) return;

	if (method === "wallet_sendTransaction" && grants.length)
		throw new MethodNotSupportedRpcError(
			new Error("WalletConnect method unavailable"),
			{ method },
		);
	throw new UnauthorizedProviderError(
		new Error("No matching WalletConnect grant"),
	);
};

const wrapWalletConnectProvider = (
	provider: WalletConnectProvider,
	sessionTopic: string,
	caipNetworkId: string | undefined,
	isCurrent: () => boolean,
) => ({
	async request(args: { method: string; params?: unknown }) {
		const next = { topic: sessionTopic, chainId: caipNetworkId, ...args };
		const { method } = next;
		const getTarget = signingTargetFor(method);
		if (!getTarget) return provider.request(next, caipNetworkId);

		if (
			!isCurrent() ||
			!caipNetworkId ||
			provider.session?.topic !== sessionTopic
		)
			throw new UnauthorizedProviderError(
				new Error("Stale WalletConnect client"),
			);

		const params = structuredClone(next.params);
		const { signer, chainId } = getTarget(Array.isArray(params) ? params : []);
		const activeChain = await provider.request(
			{ method: "eth_chainId" },
			caipNetworkId,
		);

		const session = provider.session;
		if (
			!isCurrent() ||
			!matchesNetwork(activeChain, caipNetworkId) ||
			(chainId !== undefined && !matchesNetwork(chainId, caipNetworkId)) ||
			session?.topic !== sessionTopic
		)
			throw new UnauthorizedProviderError(
				new Error("No matching WalletConnect grant"),
			);

		requireSigningGrant(session, caipNetworkId, method, signer);
		if (method === "wallet_sendCalls")
			return provider.request({ method, params }, caipNetworkId);

		return provider.client.request({
			topic: sessionTopic,
			chainId: caipNetworkId,
			request: { method, params },
		});
	},
});

const sameAddresses = (a: string[], b: string[]) =>
	a.length === b.length && a.every((addr, i) => addr === b[i]);

const getWalletConnectAccounts$ = (
	wallet: LiveWalletConnectWallet,
): Observable<EthereumAccount[]> => {
	const { provider } = wallet;

	if (!wallet.platforms.includes("ethereum") || !provider?.session)
		return of([]);

	return getCachedObservable$(`accounts:${wallet.id}:ethereum:`, () =>
		new Observable<EthereumAccount[]>((subscriber) => {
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

			const readCaipNetworkId = (): string | undefined => {
				const session = provider.session;
				if (!session) return undefined;
				const { rpcProviders } = provider as {
					rpcProviders?: { eip155?: { getDefaultChain?: () => unknown } };
				};
				try {
					const id = toCaipNetworkId(rpcProviders?.eip155?.getDefaultChain?.());
					if (id) return id;
				} catch {
					// The provider may not have selected a chain yet.
				}
				for (const account of getSessionCaip10s(session, "eip155")) {
					const ref = account.split(":")[1];
					if (ref) return `eip155:${ref}`;
				}
				return undefined;
			};

			let selection = {
				id: readCaipNetworkId(),
				topic: provider.session?.topic,
			};
			let addresses = readAddresses();
			const emit = () => {
				const selected = selection;
				const { id, topic } = selected;
				if (!topic) return subscriber.next([]);
				const chainId = normalizeEvmChainId(id);
				const transport = custom(
					wrapWalletConnectProvider(
						provider,
						topic,
						id,
						() => !subscriber.closed && selection === selected,
					),
				);
				subscriber.next(
					addresses.map(
						(addr): EthereumAccount => ({
							id: getWalletAccountId(wallet.id, addr),
							platform: "ethereum",
							walletName: wallet.name,
							walletId: wallet.id,
							address: addr as `0x${string}`,
							client: createWalletClient({
								account: addr as `0x${string}`,
								transport,
							}),
							chainId,
						}),
					),
				);
			};

			let chainEventReceived = false;
			const handleChainChanged = (chainId: unknown) => {
				const id = toCaipNetworkId(chainId);
				if (!id) return;
				chainEventReceived = true;
				if (id === selection.id) return;
				selection = { ...selection, id };
				emit();
			};

			const refreshAccounts = (sessionUpdated: boolean) => {
				const topic = provider.session?.topic;
				const next = readAddresses();
				if (topic !== selection.topic) {
					selection = { id: readCaipNetworkId(), topic };
				} else if (!sessionUpdated && sameAddresses(addresses, next)) return;
				addresses = next;
				emit();
			};
			const handleAccountsChanged = () => refreshAccounts(false);
			const handleSessionUpdate = () => refreshAccounts(true);

			provider.on("chainChanged", handleChainChanged);
			provider.on("accountsChanged", handleAccountsChanged);
			provider.on("session_update", handleSessionUpdate);
			const initial = selection;
			provider
				.request({ method: "eth_chainId" }, initial.id)
				.then((id) => {
					if (!chainEventReceived && selection === initial)
						handleChainChanged(id);
				})
				.catch(() => {});
			emit();

			return () => {
				provider.off("chainChanged", handleChainChanged);
				provider.off("accountsChanged", handleAccountsChanged);
				provider.off("session_update", handleSessionUpdate);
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

import { EventEmitter } from "node:events";
import UniversalProvider from "@walletconnect/universal-provider";
import {
	BehaviorSubject,
	filter,
	firstValueFrom,
	of,
	take,
	toArray,
} from "rxjs";
import type { RpcTransactionRequest } from "viem";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { WALLET_CONNECT_WALLET_ID, type WalletId } from "../../utils/WalletId";
import type { LiveWalletConnectWallet } from "../platformAccounts";
import { AccessRevoked } from "../reconnect";
import type { WalletConnectProvider } from "../types";
import { pairingNamespaces } from "../walletconnect/networks";
import type { EthereumAccount, EthereumInjectedWallet } from "./types";

// Valid Ethereum address for tests
const MOCK_ADDRESS = "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed";

// We need to test getEthereumAccounts$ which is the public API.
// The internal getInjectedWalletAccounts$ is exercised through it.

/**
 * Creates a mock EIP-1193 provider with event emitter support.
 */
const createMockProvider = () => {
	const listeners = new Map<string, Set<(...args: unknown[]) => void>>();

	const provider = {
		request: vi.fn(),
		on: vi.fn((event: string, handler: (...args: unknown[]) => void) => {
			let eventListeners = listeners.get(event);
			if (!eventListeners) {
				eventListeners = new Set();
				listeners.set(event, eventListeners);
			}
			eventListeners.add(handler);
		}),
		removeListener: vi.fn(
			(event: string, handler: (...args: unknown[]) => void) => {
				listeners.get(event)?.delete(handler);
			},
		),
		// Test helper to emit events
		_emit: (event: string, ...args: unknown[]) => {
			for (const handler of listeners.get(event) ?? []) {
				handler(...args);
			}
		},
		_listenerCount: (event: string) => listeners.get(event)?.size ?? 0,
	};

	return provider;
};

const createMockInjectedWallet = (
	provider: ReturnType<typeof createMockProvider>,
	overrides: Partial<
		Exclude<EthereumInjectedWallet, { isPlaceholder: true }>
	> = {},
): EthereumInjectedWallet => ({
	platform: "ethereum",
	type: "injected",
	id: "ethereum:mock-wallet" as WalletId,
	sourceId: "mock-wallet",
	provider: provider as unknown as NonNullable<
		EthereumInjectedWallet["provider"]
	>,
	name: "Mock Wallet",
	icon: "data:image/svg+xml,...",
	status: "connected",
	isConnected: true,
	connect: vi.fn(),
	disconnect: vi.fn(),
	...overrides,
});

// The single platform-less WalletConnect connector, configured to carry the
// eip155 namespace.
const createMockWalletConnectWallet = (
	provider: ReturnType<typeof createMockProvider> | UniversalProvider,
	overrides: Partial<LiveWalletConnectWallet> = {},
): LiveWalletConnectWallet => ({
	type: "walletconnect",
	id: WALLET_CONNECT_WALLET_ID,
	platforms: ["ethereum"],
	name: "WalletConnect",
	icon: "data:image/svg+xml,...",
	status: "connected",
	isConnected: true,
	connect: vi.fn(),
	disconnect: vi.fn(),
	provider: provider as unknown as WalletConnectProvider,
	networks: [],
	...overrides,
});

/**
 * Attaches a WalletConnect session to a mock provider. The eip155 accounts are
 * derived from `session.namespaces` (CAIP-10 strings), mirroring how the WalletConnect
 * path reads them at runtime. Returns the session so tests can mutate
 * `namespaces` and re-emit `accountsChanged`.
 */
const setWalletConnectSession = (
	provider: ReturnType<typeof createMockProvider>,
	accounts: string[] = [`eip155:1:${MOCK_ADDRESS}`],
) => {
	const session = {
		topic: "test-topic",
		namespaces: { eip155: { accounts } },
	};
	(provider as unknown as { session: typeof session }).session = session;
	(provider as unknown as { off: typeof provider.removeListener }).off =
		provider.removeListener;
	return session;
};

describe("Ethereum chain ID tracking", () => {
	// Use dynamic import to avoid module-level caching issues
	const importAccounts = async () => {
		// Clear cached observables between tests
		const { clearAllCachedObservables } = await import(
			"../../utils/getCachedObservable"
		);
		clearAllCachedObservables();

		return import("./accounts");
	};

	describe("injected wallet chainId", () => {
		it("populates chainId from initial eth_chainId request", async () => {
			const provider = createMockProvider();
			provider.request.mockImplementation(async ({ method }) => {
				if (method === "eth_accounts") return [MOCK_ADDRESS];
				if (method === "eth_chainId") return "0x1"; // mainnet
				return null;
			});

			const wallet = createMockInjectedWallet(provider);
			const { getEthereumAccounts$ } = await importAccounts();

			const accounts = await firstValueFrom(getEthereumAccounts$(of([wallet])));

			expect(accounts).toHaveLength(1);
			expect(accounts[0]?.chainId).toBe(1);
			expect(accounts[0]?.name).toBeUndefined();
		});

		it("updates chainId on chainChanged event (hex string)", async () => {
			const provider = createMockProvider();
			provider.request.mockImplementation(async ({ method }) => {
				if (method === "eth_accounts") return [MOCK_ADDRESS];
				if (method === "eth_chainId") return "0x1";
				return null;
			});

			const wallet = createMockInjectedWallet(provider);
			const { getEthereumAccounts$ } = await importAccounts();

			const accounts$ = getEthereumAccounts$(of([wallet]));

			// Collect 2 emissions: initial + chain change
			const resultsPromise = firstValueFrom(accounts$.pipe(take(2), toArray()));

			// Wait a tick for initial values
			await new Promise((r) => setTimeout(r, 10));

			// Simulate chain switch to Polygon (0x89 = 137)
			provider._emit("chainChanged", "0x89");

			const results = await resultsPromise;
			expect(results).toHaveLength(2);
			expect(results[0]?.[0]?.chainId).toBe(1);
			expect(results[1]?.[0]?.chainId).toBe(137);
		});

		it("updates chainId on chainChanged event (numeric)", async () => {
			const provider = createMockProvider();
			provider.request.mockImplementation(async ({ method }) => {
				if (method === "eth_accounts") return [MOCK_ADDRESS];
				if (method === "eth_chainId") return "0x1";
				return null;
			});

			const wallet = createMockInjectedWallet(provider);
			const { getEthereumAccounts$ } = await importAccounts();

			const accounts$ = getEthereumAccounts$(of([wallet]));

			const resultsPromise = firstValueFrom(accounts$.pipe(take(2), toArray()));

			await new Promise((r) => setTimeout(r, 10));

			// Some wallets emit numeric chain ID
			provider._emit("chainChanged", 42161);

			const results = await resultsPromise;
			expect(results[1]?.[0]?.chainId).toBe(42161);
		});

		it.each([
			"approval",
			"both events",
			"accounts only",
			"connect only",
			"no event",
		])(
			"uses only fresh information after an interrupted connection with %s",
			async (recovery) => {
				const provider = createMockProvider();
				const wallet = createMockInjectedWallet(provider);
				if (wallet.isPlaceholder) throw new Error("Expected a live provider");
				let answerChain!: (chain: string) => void;
				provider.request
					.mockImplementationOnce(async () => [MOCK_ADDRESS])
					.mockImplementationOnce(
						() =>
							new Promise<string>((resolve) => {
								answerChain = resolve;
							}),
					)
					.mockImplementation(async ({ method }) => {
						if (method === "eth_chainId") return "0x89";
						return recovery === "no event" || recovery === "connect only"
							? [MOCK_ADDRESS]
							: [];
					});
				const { requestAccountsOnChain, getEthereumAccounts$ } =
					await importAccounts();
				const connecting = requestAccountsOnChain(wallet.provider);
				if (recovery !== "approval") await Promise.resolve();
				provider._emit("disconnect");
				await Promise.resolve();
				if (recovery === "both events") provider._emit("chainChanged", "0x89");
				if (recovery === "both events" || recovery === "accounts only")
					provider._emit("accountsChanged", [MOCK_ADDRESS]);
				answerChain("0x1");
				await connecting;
				if (recovery === "connect only")
					provider._emit("connect", { chainId: "0x89" });
				const frames: EthereumAccount[][] = [];
				const stream = getEthereumAccounts$(of([wallet]));
				if (recovery === "no event") stream.subscribe().unsubscribe();
				const sub = stream.subscribe((accounts) => frames.push(accounts));
				try {
					await new Promise((resolve) => setTimeout(resolve, 0));
					const expected =
						recovery === "no event"
							? []
							: [
									{
										address: MOCK_ADDRESS,
										chainId: recovery === "approval" ? 1 : 137,
									},
								];
					expect(frames.at(-1)).toMatchObject(expected);
					expect(frames.flat()).toMatchObject(expected);
				} finally {
					sub.unsubscribe();
				}
				expect(provider._listenerCount("disconnect")).toBe(0);
			},
		);

		it("keeps listening for disconnect between approval and the live subscription", async () => {
			const provider = createMockProvider();
			provider.request.mockImplementation(async ({ method }) =>
				method === "eth_chainId" ? "0x1" : [MOCK_ADDRESS],
			);
			const wallet = createMockInjectedWallet(provider);
			if (wallet.isPlaceholder) throw new Error("Expected a live provider");
			const { requestAccountsOnChain, getEthereumAccounts$ } =
				await importAccounts();
			await requestAccountsOnChain(wallet.provider);
			provider._emit("disconnect");
			const frames: EthereumAccount[][] = [];
			const sub = getEthereumAccounts$(of([wallet])).subscribe((accounts) =>
				frames.push(accounts),
			);
			try {
				await new Promise((resolve) => setTimeout(resolve, 0));
				expect(frames).toEqual([[]]);
			} finally {
				sub.unsubscribe();
			}
			expect(provider._listenerCount("disconnect")).toBe(0);
		});

		it("keeps returning accounts across a resubscription while the chain is pending", async () => {
			const provider = createMockProvider();
			let answerChain!: (chain: string) => void;
			provider.request.mockImplementation(({ method }) =>
				method === "eth_accounts"
					? Promise.resolve([])
					: new Promise<string>((resolve) => {
							answerChain = resolve;
						}),
			);
			const { getEthereumAccounts$ } = await importAccounts();
			const stream = getEthereumAccounts$(
				of([createMockInjectedWallet(provider)]),
			);
			const first = stream.subscribe();
			provider._emit("disconnect");
			provider._emit("accountsChanged", [MOCK_ADDRESS]);
			first.unsubscribe();
			const frames: EthereumAccount[][] = [];
			const second = stream.subscribe((accounts) => frames.push(accounts));
			try {
				answerChain("0x89");
				await new Promise((resolve) => setTimeout(resolve, 0));
				expect(frames).toMatchObject([
					[],
					[{ address: MOCK_ADDRESS, chainId: 137 }],
				]);
			} finally {
				second.unsubscribe();
			}
		});

		it("refreshes accounts when connect overtakes an empty initial read", async () => {
			const provider = createMockProvider();
			let answer!: (addresses: string[]) => void;
			provider.request
				.mockImplementationOnce(
					() =>
						new Promise<string[]>((resolve) => {
							answer = resolve;
						}),
				)
				.mockImplementation(async ({ method }) =>
					method === "eth_chainId" ? "0x1" : [MOCK_ADDRESS],
				);
			const { getEthereumAccounts$ } = await importAccounts();
			const frames: EthereumAccount[][] = [];
			const sub = getEthereumAccounts$(
				of([createMockInjectedWallet(provider)]),
			).subscribe((accounts) => frames.push(accounts));
			try {
				provider._emit("connect", { chainId: "0x89" });
				answer([]);
				await new Promise((resolve) => setTimeout(resolve, 0));
				expect(frames.at(-1)).toMatchObject([
					{ address: MOCK_ADDRESS, chainId: 137 },
				]);
			} finally {
				sub.unsubscribe();
			}
		});

		it("drops late initial responses and waits for the regranted account's current chain", async () => {
			const provider = createMockProvider();
			let answerAccounts!: (value: string[]) => void;
			const reads: ((chain: string) => void)[] = [];
			provider.request.mockImplementation(({ method }) =>
				method === "eth_accounts"
					? new Promise((resolve) => {
							answerAccounts = resolve;
						})
					: new Promise<string>((resolve) => {
							reads.push(resolve);
						}),
			);
			const { getEthereumAccounts$ } = await importAccounts();
			const frames: EthereumAccount[][] = [];
			const sub = getEthereumAccounts$(
				of([createMockInjectedWallet(provider)]),
			).subscribe((a) => frames.push(a));
			try {
				provider._emit("disconnect");
				answerAccounts([MOCK_ADDRESS]);
				reads[0]?.("0x1");
				await new Promise((resolve) => setTimeout(resolve, 0));
				expect(frames).toEqual([[]]);
				for (const read of reads.splice(1)) read("0x1");
				await new Promise((resolve) => setTimeout(resolve, 0));
				expect(frames).toEqual([[]]);
				provider._emit("accountsChanged", [MOCK_ADDRESS]);
				expect(frames).toEqual([[]]);
				reads[1]?.("0x89");
				await new Promise((resolve) => setTimeout(resolve, 0));
				expect(frames).toMatchObject([
					[],
					[{ address: MOCK_ADDRESS, chainId: 137 }],
				]);
			} finally {
				sub.unsubscribe();
			}
		});

		it("uses a newer chain event and ignores a regrant superseded by another disconnect", async () => {
			const provider = createMockProvider();
			const reads: ((chain: string) => void)[] = [];
			provider.request.mockImplementation(({ method }) =>
				method === "eth_accounts"
					? Promise.resolve([MOCK_ADDRESS])
					: new Promise<string>((resolve) => {
							reads.push(resolve);
						}),
			);
			const { getEthereumAccounts$ } = await importAccounts();
			const frames: EthereumAccount[][] = [];
			const sub = getEthereumAccounts$(
				of([createMockInjectedWallet(provider)]),
			).subscribe((a) => frames.push(a));
			try {
				reads[0]?.("0x1");
				await new Promise((resolve) => setTimeout(resolve, 0));
				provider._emit("disconnect");
				provider._emit("accountsChanged", [MOCK_ADDRESS]);
				provider._emit("disconnect");
				reads[1]?.("0x1");
				await new Promise((resolve) => setTimeout(resolve, 0));
				expect(frames).toMatchObject([[{ chainId: 1 }], []]);
				provider._emit("accountsChanged", [MOCK_ADDRESS]);
				provider._emit("chainChanged", "0x89");
				reads[2]?.("0x1");
				await new Promise((resolve) => setTimeout(resolve, 0));
				expect(frames).toMatchObject([
					[{ chainId: 1 }],
					[],
					[{ chainId: 137 }],
				]);
				provider._emit("disconnect");
				provider._emit("accountsChanged", [MOCK_ADDRESS]);
				provider._emit("disconnect");
				provider._emit("chainChanged", "0x1");
				expect(frames.at(-1)).toEqual([]);
			} finally {
				sub.unsubscribe();
			}
		});

		it("removes all accounts on disconnect without waiting for another provider event", async () => {
			const provider = createMockProvider();
			provider.request.mockImplementation(async ({ method }) => {
				if (method === "eth_accounts") return [MOCK_ADDRESS];
				if (method === "eth_chainId") return "0x1";
				return null;
			});

			const wallet = createMockInjectedWallet(provider);
			const { getEthereumAccounts$ } = await importAccounts();

			const accounts$ = getEthereumAccounts$(of([wallet]));

			const resultsPromise = firstValueFrom(accounts$.pipe(take(2), toArray()));

			await new Promise((r) => setTimeout(r, 10));

			provider._emit("disconnect");

			const results = await resultsPromise;
			expect(results[0]?.[0]?.chainId).toBe(1);
			expect(results[1]).toEqual([]);
		});

		it.each([
			{ event: "chainChanged", args: ["0x89"] },
			{ event: "connect", args: [{ chainId: "0x89" }] },
		])(
			"keeps the chain of a $event event sent while the first eth_chainId answer was on its way",
			async ({ event, args }) => {
				const provider = createMockProvider();
				let answerChain: (chainId: string) => void = () => {};
				provider.request.mockImplementation(async ({ method }) => {
					if (method === "eth_accounts") return [MOCK_ADDRESS];
					if (method === "eth_chainId")
						return new Promise((resolve) => {
							answerChain = resolve;
						});
					return null;
				});
				const { getEthereumAccounts$ } = await importAccounts();
				let latest: EthereumAccount[] = [];
				const sub = getEthereumAccounts$(
					of([createMockInjectedWallet(provider)]),
				).subscribe((accounts) => {
					latest = accounts;
				});

				provider._emit(event, ...args);
				answerChain("0x1");
				await new Promise((r) => setTimeout(r, 10));
				sub.unsubscribe();

				expect(latest).toMatchObject([{ chainId: 137 }]);
			},
		);

		it("keeps the accounts of an accountsChanged event sent while the first eth_accounts answer was on its way", async () => {
			const provider = createMockProvider();
			const OTHER_ADDRESS = "0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359";
			let answerAccounts: (accounts: string[]) => void = () => {};
			provider.request.mockImplementation(async ({ method }) => {
				if (method === "eth_accounts")
					return new Promise((resolve) => {
						answerAccounts = resolve;
					});
				if (method === "eth_chainId") return "0x1";
				return null;
			});
			const { getEthereumAccounts$ } = await importAccounts();
			let latest: EthereumAccount[] = [];
			const sub = getEthereumAccounts$(
				of([createMockInjectedWallet(provider)]),
			).subscribe((accounts) => {
				latest = accounts;
			});

			provider._emit("accountsChanged", [OTHER_ADDRESS]);
			answerAccounts([MOCK_ADDRESS]);
			await new Promise((r) => setTimeout(r, 10));
			sub.unsubscribe();

			expect(latest.map((account) => account.address)).toEqual([OTHER_ADDRESS]);
		});

		it("restores chainId from the connect event after a reconnect", async () => {
			const provider = createMockProvider();
			provider.request.mockImplementation(async ({ method }) => {
				if (method === "eth_accounts") return [MOCK_ADDRESS];
				if (method === "eth_chainId") return "0x1";
				return null;
			});

			const wallet = createMockInjectedWallet(provider);
			const { getEthereumAccounts$ } = await importAccounts();

			let latest: EthereumAccount[] = [];
			const sub = getEthereumAccounts$(of([wallet])).subscribe((accounts) => {
				latest = accounts;
			});
			await new Promise((r) => setTimeout(r, 10));

			provider._emit("accountsChanged", []);
			provider._emit("disconnect", { code: 4901 });
			provider._emit("connect", { chainId: "0x89" });
			provider._emit("accountsChanged", [MOCK_ADDRESS]);
			await new Promise((r) => setTimeout(r, 10));
			sub.unsubscribe();

			expect(latest).toMatchObject([{ address: MOCK_ADDRESS, chainId: 137 }]);
		});

		it("restores accounts on connect alone and ignores a slower read after accountsChanged", async () => {
			const provider = createMockProvider();
			let answerAccounts!: (accounts: string[]) => void;
			provider.request.mockImplementation(({ method }) =>
				method === "eth_chainId"
					? Promise.resolve("0x1")
					: new Promise((resolve) => {
							answerAccounts = resolve;
						}),
			);
			const { getEthereumAccounts$ } = await importAccounts();
			const frames: EthereumAccount[][] = [];
			const sub = getEthereumAccounts$(
				of([createMockInjectedWallet(provider)]),
			).subscribe((a) => frames.push(a));
			try {
				provider._emit("disconnect");
				provider._emit("connect", { chainId: "0x89" });
				answerAccounts([MOCK_ADDRESS]);
				await new Promise((resolve) => setTimeout(resolve, 0));
				expect(frames).toMatchObject([[], [{ chainId: 137 }]]);
				provider._emit("disconnect");
				provider._emit("connect", { chainId: "0x1" });
				provider._emit("accountsChanged", []);
				answerAccounts([MOCK_ADDRESS]);
				await new Promise((resolve) => setTimeout(resolve, 0));
				expect(frames).toMatchObject([[], [{ chainId: 137 }], []]);
				provider._emit("disconnect");
				provider._emit("connect", {});
				answerAccounts([MOCK_ADDRESS]);
				await new Promise((resolve) => setTimeout(resolve, 0));
				expect(frames.at(-1)).toMatchObject([{ chainId: 1 }]);
			} finally {
				sub.unsubscribe();
			}
		});

		it("removes all listeners on teardown", async () => {
			const provider = createMockProvider();
			provider.request.mockImplementation(async ({ method }) => {
				if (method === "eth_accounts") return [MOCK_ADDRESS];
				if (method === "eth_chainId") return "0x1";
				return null;
			});

			const wallet = createMockInjectedWallet(provider);
			const { getEthereumAccounts$ } = await importAccounts();

			const sub = getEthereumAccounts$(of([wallet])).subscribe();

			await new Promise((r) => setTimeout(r, 10));

			expect(provider._listenerCount("accountsChanged")).toBe(1);
			expect(provider._listenerCount("chainChanged")).toBe(1);
			expect(provider._listenerCount("disconnect")).toBe(1);
			expect(provider._listenerCount("connect")).toBe(1);

			sub.unsubscribe();

			expect(provider._listenerCount("accountsChanged")).toBe(0);
			expect(provider._listenerCount("chainChanged")).toBe(0);
			expect(provider._listenerCount("disconnect")).toBe(0);
			expect(provider._listenerCount("connect")).toBe(0);
		});

		it("disconnected wallet returns empty accounts with no listeners", async () => {
			const provider = createMockProvider();
			const wallet = createMockInjectedWallet(provider, {
				isConnected: false,
			});
			const { getEthereumAccounts$ } = await importAccounts();

			const accounts = await firstValueFrom(getEthereumAccounts$(of([wallet])));

			expect(accounts).toHaveLength(0);
			expect(provider.on).not.toHaveBeenCalled();
		});

		it("handles eth_chainId request failure gracefully", async () => {
			const provider = createMockProvider();
			provider.request.mockImplementation(async ({ method }) => {
				if (method === "eth_accounts") return [MOCK_ADDRESS];
				if (method === "eth_chainId") throw new Error("RPC error");
				return null;
			});

			const wallet = createMockInjectedWallet(provider);
			const { getEthereumAccounts$ } = await importAccounts();

			const accounts = await firstValueFrom(getEthereumAccounts$(of([wallet])));

			expect(accounts).toHaveLength(1);
			expect(accounts[0]?.chainId).toBeUndefined();
		});
	});

	describe("automatic account check", () => {
		const checkWith = async (
			events: string[],
			first: string[] | undefined,
			next: string[],
		) => {
			const provider = createMockProvider();
			const wallet = createMockInjectedWallet(provider);
			if (wallet.isPlaceholder) throw new Error("Expected a live provider");
			let answer!: (addresses: string[]) => void;
			provider.request
				.mockImplementationOnce(
					() =>
						new Promise<string[]>((resolve) => {
							answer = resolve;
						}),
				)
				.mockImplementation(async ({ method }) =>
					method === "eth_chainId" ? "0x1" : next,
				);
			const accounts = await importAccounts();
			const checking = accounts.requestAccountsOnChain(wallet.provider, true);
			for (const event of events) provider._emit(event, { chainId: "0x1" });
			if (first) answer(first);
			return { provider, wallet, checking, ...accounts };
		};

		it.each([[["connect"]], [["disconnect", "connect"]]])(
			"reads the accounts again when %j overtakes an empty answer",
			async (events) => {
				const restored = await checkWith(events, [], [MOCK_ADDRESS]);
				await expect(restored.checking).resolves.toBeUndefined();
				const revoked = await checkWith(events, [], []);
				await expect(revoked.checking).rejects.toBeInstanceOf(AccessRevoked);
			},
		);

		it("does not wait for an interrupted read or publish a stale grant after reconnect", async () => {
			const pending = await checkWith(["disconnect", "connect"], undefined, [
				MOCK_ADDRESS,
			]);
			await expect(pending.checking).resolves.toBeUndefined();
			const stale = await checkWith(["connect"], [MOCK_ADDRESS], []);
			await expect(stale.checking).rejects.toBeInstanceOf(AccessRevoked);
		});

		it.each(["granted", "revoked", "pending", "denied"])(
			"ignores a %s permission check interrupted by a second reconnect",
			async (stale) => {
				const provider = createMockProvider();
				const wallet = createMockInjectedWallet(provider);
				if (wallet.isPlaceholder) throw new Error("Expected a live provider");
				const reconnect = () => {
					provider._emit("disconnect");
					provider._emit("connect", { chainId: "0x1" });
				};
				provider.request
					.mockImplementationOnce(() => new Promise(() => {}))
					.mockImplementationOnce(async () => {
						reconnect();
						if (stale === "pending") return new Promise(() => {});
						if (stale === "denied")
							throw Object.assign(new Error(), { code: 4100 });
						return stale === "granted" ? [MOCK_ADDRESS] : [];
					})
					.mockResolvedValueOnce(stale === "granted" ? [] : [MOCK_ADDRESS])
					.mockResolvedValue("0x1");
				const { requestAccountsOnChain } = await importAccounts();
				const checking = requestAccountsOnChain(wallet.provider, true);
				reconnect();
				if (stale === "granted")
					await expect(checking).rejects.toBeInstanceOf(AccessRevoked);
				else await expect(checking).resolves.toBeUndefined();
				expect(provider.request).toHaveBeenNthCalledWith(3, {
					method: "eth_accounts",
				});
			},
		);

		it("ends an unstable permission check without treating it as revocation", async () => {
			const provider = createMockProvider();
			const wallet = createMockInjectedWallet(provider);
			if (wallet.isPlaceholder) throw new Error("Expected a live provider");
			provider.request.mockImplementation(async () => {
				provider._emit("connect", { chainId: "0x1" });
				return [];
			});
			const { requestAccountsOnChain } = await importAccounts();
			await expect(
				requestAccountsOnChain(wallet.provider, true),
			).rejects.toThrow(/kept reconnecting/);
			expect(provider.request).toHaveBeenCalledTimes(3);
			expect(provider._listenerCount("connect")).toBe(0);
		});

		it("forgets on an empty answer without reading again once the provider disconnected", async () => {
			const { provider, checking } = await checkWith(
				["connect", "disconnect"],
				[],
				[MOCK_ADDRESS],
			);
			await expect(checking).rejects.toBeInstanceOf(AccessRevoked);
			expect(provider.request).toHaveBeenCalledTimes(1);
		});

		it("lists no account for an answer a disconnect overtook until the provider reconnects", async () => {
			const { provider, wallet, checking, getEthereumAccounts$ } =
				await checkWith(["disconnect"], [MOCK_ADDRESS], [MOCK_ADDRESS]);
			await checking;
			const frames: string[][] = [];
			const sub = getEthereumAccounts$(of([wallet])).subscribe((accounts) =>
				frames.push(accounts.map((account) => account.address)),
			);
			try {
				await new Promise((resolve) => setTimeout(resolve, 0));
				expect(frames).toEqual([[]]);
				provider._emit("connect", { chainId: "0x1" });
				await new Promise((resolve) => setTimeout(resolve, 0));
				expect(frames.at(-1)).toEqual([MOCK_ADDRESS]);
			} finally {
				sub.unsubscribe();
			}
		});
	});

	describe("isSameAccountsList change detection", () => {
		it("detects chainId changes even with same account IDs", async () => {
			const provider = createMockProvider();
			provider.request.mockImplementation(async ({ method }) => {
				if (method === "eth_accounts") return [MOCK_ADDRESS];
				if (method === "eth_chainId") return "0x1";
				return null;
			});

			const wallet = createMockInjectedWallet(provider);
			const { getEthereumAccounts$ } = await importAccounts();

			const accounts$ = getEthereumAccounts$(of([wallet]));

			const resultsPromise = firstValueFrom(accounts$.pipe(take(2), toArray()));

			await new Promise((r) => setTimeout(r, 10));

			// Chain switch — same account ID, different chainId
			provider._emit("chainChanged", "0xa");

			const results = await resultsPromise;
			// Both emissions should come through (not deduplicated)
			expect(results).toHaveLength(2);
			expect(results[0]?.[0]?.chainId).toBe(1);
			expect(results[1]?.[0]?.chainId).toBe(10);
		});
	});

	describe("WalletConnect wallet chainId", () => {
		it("normalizes hex chainId from provider request", async () => {
			const provider = createMockProvider();
			setWalletConnectSession(provider);

			provider.request.mockImplementation(async ({ method }) => {
				if (method === "eth_chainId") return "0x89";
				return null;
			});

			const wallet = createMockWalletConnectWallet(provider);
			const { getEthereumAccounts$ } = await importAccounts();

			// The account surfaces immediately with the session-derived chain, then
			// converges to the chain eth_chainId reports — wait for the converged value.
			const accounts = await firstValueFrom(
				getEthereumAccounts$(of([wallet])).pipe(
					filter((a) => a[0]?.chainId === 137),
					take(1),
				),
			);

			expect(accounts).toHaveLength(1);
			expect(accounts[0]?.chainId).toBe(137);
		});

		it("updates chainId when WalletConnect provider emits chainChanged", async () => {
			const provider = createMockProvider();
			setWalletConnectSession(provider);

			provider.request.mockImplementation(async ({ method }) => {
				if (method === "eth_chainId") return "0x1";
				return null;
			});

			const wallet = createMockWalletConnectWallet(provider);
			const { getEthereumAccounts$ } = await importAccounts();

			const accounts$ = getEthereumAccounts$(of([wallet]));
			const resultsPromise = firstValueFrom(accounts$.pipe(take(2), toArray()));

			await new Promise((r) => setTimeout(r, 10));
			provider._emit("chainChanged", "0x89");

			const results = await resultsPromise;
			expect(results).toHaveLength(2);
			expect(results[0]?.[0]?.chainId).toBe(1);
			expect(results[1]?.[0]?.chainId).toBe(137);
		});

		it("updates accounts when WalletConnect provider emits accountsChanged", async () => {
			const provider = createMockProvider();
			// The session's eip155 namespace is read live on each change, so drive it
			// through a session whose accounts list we mutate by reference.
			const session = setWalletConnectSession(provider);

			provider.request.mockImplementation(async ({ method }) => {
				if (method === "eth_chainId") return "0x1";
				return null;
			});

			const SECOND_ADDRESS = "0x1111111111111111111111111111111111111111";
			const wallet = createMockWalletConnectWallet(provider);

			const { getEthereumAccounts$ } = await importAccounts();

			const accounts$ = getEthereumAccounts$(of([wallet]));
			const resultsPromise = firstValueFrom(accounts$.pipe(take(2), toArray()));

			await new Promise((r) => setTimeout(r, 10));

			// Wallet authorizes a second account, then notifies via accountsChanged.
			session.namespaces.eip155.accounts = [
				`eip155:1:${MOCK_ADDRESS}`,
				`eip155:1:${SECOND_ADDRESS}`,
			];
			provider._emit("accountsChanged", [MOCK_ADDRESS, SECOND_ADDRESS]);

			const results = await resultsPromise;
			expect(results).toHaveLength(2);
			expect(results[0]).toHaveLength(1);
			expect(results[1]).toHaveLength(2);
			expect(results[1]?.[1]?.address).toBe(SECOND_ADDRESS);
		});

		it("normalizes decimal chainId from provider request", async () => {
			const provider = createMockProvider();
			setWalletConnectSession(provider);

			provider.request.mockImplementation(async ({ method }) => {
				if (method === "eth_chainId") return "137";
				return null;
			});

			const wallet = createMockWalletConnectWallet(provider);
			const { getEthereumAccounts$ } = await importAccounts();

			// The account surfaces immediately with the session-derived chain, then
			// converges to the chain eth_chainId reports — wait for the converged value.
			const accounts = await firstValueFrom(
				getEthereumAccounts$(of([wallet])).pipe(
					filter((a) => a[0]?.chainId === 137),
					take(1),
				),
			);

			expect(accounts).toHaveLength(1);
			expect(accounts[0]?.chainId).toBe(137);
		});

		it("surfaces WalletConnect accounts even when eth_chainId rejects", async () => {
			const provider = createMockProvider();
			setWalletConnectSession(provider);

			provider.request.mockImplementation(async ({ method }) => {
				if (method === "eth_chainId") throw new Error("not supported");
				return null;
			});

			const wallet = createMockWalletConnectWallet(provider);
			const { getEthereumAccounts$ } = await importAccounts();

			// Regression: a rejecting eth_chainId must not strand the account list.
			// The chainId falls back to the session-advertised chain (eip155:1).
			const accounts = await firstValueFrom(getEthereumAccounts$(of([wallet])));

			expect(accounts).toHaveLength(1);
			expect(accounts[0]?.chainId).toBe(1);
		});

		it("tears down WalletConnect chain/account listeners on unsubscribe", async () => {
			const provider = createMockProvider();
			setWalletConnectSession(provider);

			provider.request.mockImplementation(async ({ method }) => {
				if (method === "eth_chainId") return "0x1";
				return null;
			});

			const wallet = createMockWalletConnectWallet(provider);
			const { getEthereumAccounts$ } = await importAccounts();

			const sub = getEthereumAccounts$(of([wallet])).subscribe();
			await new Promise((r) => setTimeout(r, 10));

			expect(provider._listenerCount("chainChanged")).toBe(1);
			expect(provider._listenerCount("accountsChanged")).toBe(1);
			expect(provider._listenerCount("session_update")).toBe(1);

			sub.unsubscribe();

			expect(provider._listenerCount("chainChanged")).toBe(0);
			expect(provider._listenerCount("accountsChanged")).toBe(0);
			expect(provider._listenerCount("session_update")).toBe(0);
		});
	});

	describe("WalletConnect account derivation (WalletConnect 0-accounts regression)", () => {
		const importAccounts = async () => {
			const { clearAllCachedObservables } = await import(
				"../../utils/getCachedObservable"
			);
			clearAllCachedObservables();
			return import("./accounts");
		};

		it("lists the connected account from session namespaces", async () => {
			const provider = createMockProvider();
			setWalletConnectSession(provider);
			provider.request.mockImplementation(async () => "0x1");

			const wallet = createMockWalletConnectWallet(provider);
			// Prove the source of truth is the session, not allAccounts.

			const { getEthereumAccounts$ } = await importAccounts();
			const accounts = await firstValueFrom(getEthereumAccounts$(of([wallet])));

			expect(accounts).toHaveLength(1);
			expect(accounts[0]?.address).toBe(MOCK_ADDRESS);
			expect(accounts[0]?.name).toBeUndefined();
		});

		it("dedupes one address advertised on multiple eip155 chains", async () => {
			const provider = createMockProvider();
			setWalletConnectSession(provider, [
				`eip155:1:${MOCK_ADDRESS}`,
				`eip155:137:${MOCK_ADDRESS}`,
			]);
			provider.request.mockImplementation(async () => "0x1");

			const wallet = createMockWalletConnectWallet(provider);
			const { getEthereumAccounts$ } = await importAccounts();
			const accounts = await firstValueFrom(getEthereumAccounts$(of([wallet])));

			expect(accounts).toHaveLength(1);
			expect(accounts[0]?.address).toBe(MOCK_ADDRESS);
		});

		it("returns no accounts when the provider has no session", async () => {
			const provider = createMockProvider();
			// No setWalletConnectSession → provider.session is undefined.
			(provider as unknown as { off: typeof provider.removeListener }).off =
				provider.removeListener;

			const wallet = createMockWalletConnectWallet(provider);
			const { getEthereumAccounts$ } = await importAccounts();
			const accounts = await firstValueFrom(getEthereumAccounts$(of([wallet])));

			expect(accounts).toHaveLength(0);
		});
	});
});

describe("WalletConnect signing", () => {
	type Namespaces = NonNullable<UniversalProvider["session"]>["namespaces"];
	const address = MOCK_ADDRESS.toLowerCase();
	const second = "0x1111111111111111111111111111111111111111";
	const method = "eth_sendTransaction";
	const grant = {
		accounts: [`eip155:1:${address}`, `eip155:137:${address}`],
		methods: [method, "personal_sign"],
		events: [],
	};
	const revoked = { ...grant, methods: ["eth_accounts"] };
	const transaction = {
		method,
		params: [{ from: MOCK_ADDRESS, to: second }],
	} satisfies { method: typeof method; params: [RpcTransactionRequest] };

	const devnet = "solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1";
	const mainnet = "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp";

	async function pair(
		onFirstAccount?: (provider: UniversalProvider) => void,
		extra: Namespaces = {},
	) {
		const { clearAllCachedObservables } = await import(
			"../../utils/getCachedObservable"
		);
		clearAllCachedObservables();
		const { getEthereumAccounts$ } = await import("./accounts");
		let session = {
			topic: "test",
			namespaces: { eip155: grant, ...extra } as Namespaces,
		};
		const wallet = vi.fn().mockResolvedValue("0x01");
		const client = Object.assign(new EventEmitter(), {
			core: {
				projectId: "test",
				storage: { getItem: vi.fn(), setItem: vi.fn(), getKeys: () => [] },
			},
			pairing: { getAll: () => [] },
			session: { getAll: () => [], get: () => session },
			connect: async () => ({ approval: async () => session }),
			request: wallet,
		});
		const provider = await UniversalProvider.init({
			client: client as unknown as UniversalProvider["client"],
			disableProviderPing: true,
		});
		await provider.connect({
			optionalNamespaces: pairingNamespaces([
				{ caipNetworkId: "eip155:1", rpcUrl: "https://mainnet.invalid" },
				{ caipNetworkId: "eip155:137", rpcUrl: "https://polygon.invalid" },
				{ caipNetworkId: devnet, rpcUrl: "https://devnet.invalid" },
				{ caipNetworkId: mainnet, rpcUrl: "https://solana.invalid" },
			]),
		});
		const http = vi.fn().mockResolvedValue("0x17");
		const ethereum = provider.rpcProviders.eip155;
		if (!ethereum) throw new Error("Missing Ethereum provider");
		for (const network of Object.values(provider.rpcProviders))
			for (const rpc of Object.values(network.httpProviders))
				vi.spyOn(rpc, "request").mockImplementation(http);
		const wallets = new BehaviorSubject([
			createMockWalletConnectWallet(provider),
		]);
		const accounts = getEthereumAccounts$(wallets);
		let first = true;
		const subscription = accounts.subscribe(() => {
			if (!first) return;
			first = false;
			onFirstAccount?.(provider);
		});
		onTestFinished(() => {
			subscription.unsubscribe();
			vi.restoreAllMocks();
			clearAllCachedObservables();
		});
		const current = async () => {
			const [account] = await firstValueFrom(accounts);
			if (!account || account.isPlaceholder) throw new Error("Missing account");
			return account.client;
		};
		const update = (namespaces: Namespaces) => {
			session = { ...session, namespaces };
			client.emit("session_update", {
				topic: session.topic,
				params: { namespaces },
			});
		};
		return {
			provider,
			wallets,
			update,
			current,
			account: await current(),
			stop: () => subscription.unsubscribe(),
			wallet,
			http,
		};
	}

	it("routes a restored chain-specific grant to the wallet and reads to HTTP", async () => {
		const { account, update, wallet, http } = await pair();
		update({ eip155: revoked });
		update({ "eip155:1": { ...grant, accounts: [`eip155:1:${address}`] } });
		await account.request(transaction);
		expect(http).not.toHaveBeenCalled();
		expect(wallet).toHaveBeenCalledWith({
			topic: "test",
			chainId: "eip155:1",
			request: transaction,
		});
		await expect(
			account.request({ method: "eth_estimateGas", params: [{ to: second }] }),
		).resolves.toBe("0x17");
		expect(http).toHaveBeenCalledOnce();
	});

	it("requires the requested account and method in one grant on the selected chain", async () => {
		const { account, update, wallet, http } = await pair();
		update({
			eip155: revoked,
			"eip155:1": { ...grant, accounts: [`eip155:1:${second}`] },
		});
		await expect(account.request(transaction)).rejects.toMatchObject({
			code: 4100,
		});
		expect(wallet).not.toHaveBeenCalled();
		await account.signMessage({ account: second, message: "test" });
		expect(wallet).toHaveBeenCalledWith(
			expect.objectContaining({
				request: { method: "personal_sign", params: ["0x74657374", second] },
			}),
		);
		expect(http).not.toHaveBeenCalled();
	});

	it("refreshes the client when another platform joins the session", async () => {
		const { provider, account, wallets, current, wallet, http } = await pair();
		wallets.next([
			createMockWalletConnectWallet(provider, {
				platforms: ["polkadot", "ethereum"],
			}),
		]);
		await expect(account.request(transaction)).rejects.toMatchObject({
			code: 4100,
		});
		await (await current()).request(transaction);
		expect(wallet).toHaveBeenCalledOnce();
		expect(http).not.toHaveBeenCalled();
	});

	it("keeps the Ethereum client when Solana switches networks", async () => {
		const { provider, current, account, wallet, http } = await pair(undefined, {
			solana: {
				accounts: [`${devnet}:test`, `${mainnet}:test`],
				methods: [],
				events: [],
			},
		});
		provider.setDefaultChain(devnet);
		provider.setDefaultChain(mainnet);
		const selected = await current();
		expect(await selected.getChainId()).toBe(1);
		await selected.request(transaction);
		expect(selected).toBe(account);
		expect(wallet).toHaveBeenCalledOnce();
		expect(http).not.toHaveBeenCalled();
	});

	it("uses the approved transaction method after the wallet removes a successful fallback", async () => {
		const { current, wallet, http, update } = await pair();
		update({
			eip155: { ...grant, methods: [method, "wallet_sendTransaction"] },
		});
		const send = async () =>
			(await current()).sendTransaction({ chain: null, to: second, value: 0n });
		wallet.mockRejectedValueOnce({ code: -32601, message: "Method not found" });
		await send();
		update({ eip155: grant });
		await send();
		expect(wallet.mock.calls.map(([call]) => call.request.method)).toEqual([
			method,
			"wallet_sendTransaction",
			method,
		]);
		expect(http).not.toHaveBeenCalled();
	});

	it("replaces the client when the session changes with the same address and permissions", async () => {
		const { account, provider, current, wallet, http, update } = await pair();
		if (!provider.session) throw new Error("Missing session");
		provider.session.topic = "replacement";
		update({ eip155: grant });
		await expect(account.request(transaction)).rejects.toMatchObject({
			code: 4100,
		});
		expect(wallet).not.toHaveBeenCalled();
		await (await current()).request(transaction);
		expect(wallet).toHaveBeenCalledWith(
			expect.objectContaining({ topic: "replacement" }),
		);
		expect(http).not.toHaveBeenCalled();
	});

	it("requires the refreshed client after switching between two approved chains", async () => {
		const { account, provider, current, wallet, http } = await pair();
		provider.setDefaultChain("eip155:137");
		await expect(account.request(transaction)).rejects.toMatchObject({
			code: 4100,
		});
		expect(wallet).not.toHaveBeenCalled();
		await (await current()).request(transaction);
		expect(wallet).toHaveBeenCalledWith({
			topic: "test",
			chainId: "eip155:137",
			request: transaction,
		});
		expect(http).not.toHaveBeenCalled();
	});

	it("does not revive the old client when switching back", async () => {
		const { account, provider, current, wallet, http } = await pair();
		provider.setDefaultChain("eip155:137");
		provider.setDefaultChain("eip155:1");
		await expect(account.request(transaction)).rejects.toMatchObject({
			code: 4100,
		});
		expect(wallet).not.toHaveBeenCalled();
		await (await current()).request(transaction);
		expect(wallet).toHaveBeenCalledOnce();
		expect(http).not.toHaveBeenCalled();
	});

	it("keeps a network switch made before the initial network read resolves", async () => {
		const { current, wallet, http } = await pair((provider) =>
			provider.setDefaultChain("eip155:137"),
		);
		const selected = await current();
		expect(await selected.getChainId()).toBe(137);
		await selected.request(transaction);
		expect(wallet).toHaveBeenCalledWith({
			topic: "test",
			chainId: "eip155:137",
			request: transaction,
		});
		expect(http).not.toHaveBeenCalled();
	});

	it("rejects a client that stopped observing network changes", async () => {
		const { account, provider, stop, wallet, http } = await pair();
		stop();
		provider.setDefaultChain("eip155:137");
		provider.setDefaultChain("eip155:1");
		await expect(account.request(transaction)).rejects.toMatchObject({
			code: 4100,
		});
		expect(wallet).not.toHaveBeenCalled();
		expect(http).not.toHaveBeenCalled();
	});

	it.each(["immediate", "microtask", "restart", "restart on Polygon"])(
		"publishes a new client after a rapid round trip (%s)",
		async (timing) => {
			const { provider, stop, wallet, http } = await pair();
			stop();
			const { createKheopskit } = await import("../instance");
			const { ethereum } = await import("./plugin");
			const kit = createKheopskit({
				platforms: [{ ...ethereum(), getWallets$: () => of([]) }],
				walletConnect: {
					type: "walletconnect",
					metadata: { name: "Test", description: "", url: "", icons: [] },
					getWallet$: () => of(createMockWalletConnectWallet(provider)),
				},
			});
			let subscription = kit.kheopskit$.subscribe();
			onTestFinished(() => subscription.unsubscribe());
			const { getWalletAccountId } = await import(
				"../../utils/WalletAccountId"
			);
			const id = getWalletAccountId(WALLET_CONNECT_WALLET_ID, MOCK_ADDRESS);
			const initial = await kit.waitForAccount(id);
			if (timing.startsWith("restart")) {
				subscription.unsubscribe();
				if (timing === "restart on Polygon")
					provider.setDefaultChain("eip155:137");
				subscription = kit.kheopskit$.subscribe();
				const restarted = await kit.waitForAccount(id);
				expect(restarted.chainId).toBe(timing === "restart" ? 1 : 137);
			}
			provider.setDefaultChain("eip155:137");
			if (timing === "microtask") await Promise.resolve();
			provider.setDefaultChain("eip155:1");
			const refreshed = await kit.waitForAccount(id);
			await expect(initial.client.request(transaction)).rejects.toMatchObject({
				code: 4100,
			});
			expect(refreshed.client).not.toBe(initial.client);
			await refreshed.client.request(transaction);
			expect(wallet).toHaveBeenCalledOnce();
			expect(http).not.toHaveBeenCalled();
		},
	);

	it.each([`eip155:1:${second}`, `eip155:137:${address}`])(
		"preserves the wallet error when the retry method is granted only to %s",
		async (other) => {
			const { account, wallet, http, update } = await pair();
			update({
				eip155: {
					...grant,
					accounts: [other],
					methods: ["wallet_sendTransaction"],
				},
				"eip155:1": { ...grant, accounts: [`eip155:1:${address}`] },
			});
			wallet.mockRejectedValueOnce({
				code: -32602,
				message: "Wallet transaction error",
			});
			await expect(
				account.sendTransaction({ chain: null, to: second, value: 0n }),
			).rejects.toMatchObject({ cause: { code: -32602 } });
			expect(wallet).toHaveBeenCalledOnce();
			expect(http).not.toHaveBeenCalled();
		},
	);

	it.each([-32000, -32601, -32602, -32004])(
		"preserves wallet error %i when viem probes an unsupported transaction method",
		async (code) => {
			const { account, wallet, http } = await pair();
			wallet.mockRejectedValueOnce({
				code,
				message: "Wallet transaction error",
			});
			await expect(
				account.sendTransaction({ chain: null, to: second, value: 0n }),
			).rejects.toMatchObject({ cause: { code } });
			expect(wallet).toHaveBeenCalledOnce();
			expect(http).not.toHaveBeenCalled();
		},
	);

	it.each(["chain", "permission"])(
		"rejects a %s change during the network check",
		async (change) => {
			const { account, provider, update, wallet, http } = await pair();
			vi.spyOn(provider, "request").mockImplementationOnce(async () => {
				if (change === "chain") provider.setDefaultChain("eip155:137");
				else update({ eip155: revoked });
				return 1;
			});
			await expect(account.request(transaction)).rejects.toMatchObject({
				code: 4100,
			});
			expect(wallet).not.toHaveBeenCalled();
			expect(http).not.toHaveBeenCalled();
		},
	);

	it("rejects an unapproved explicit signer and a grant for another chain", async () => {
		const { account, wallet, http, update } = await pair();
		await expect(
			account.signMessage({ account: second, message: "test" }),
		).rejects.toMatchObject({ code: 4100 });
		update({ "eip155:137": { ...grant, accounts: [`eip155:137:${address}`] } });
		await expect(account.request(transaction)).rejects.toMatchObject({
			code: 4100,
		});
		expect(wallet).not.toHaveBeenCalled();
		expect(http).not.toHaveBeenCalled();
	});

	it("checks the network in a batch before handing it to WalletConnect", async () => {
		const { account, update, wallet, http } = await pair();
		update({ eip155: { ...grant, methods: ["wallet_sendCalls"] } });
		const batch = {
			from: MOCK_ADDRESS,
			calls: [{ to: second }],
			version: "2.0.0",
			atomicRequired: false,
		} as const;
		await expect(
			account.request({
				method: "wallet_sendCalls",
				params: [{ ...batch, chainId: "0x89" }],
			}),
		).rejects.toMatchObject({ code: 4100 });
		expect(wallet).not.toHaveBeenCalled();
		const selectedBatch = { ...batch, chainId: "0x1" } as const;
		await account.request({
			method: "wallet_sendCalls",
			params: [selectedBatch],
		});
		expect(wallet).toHaveBeenCalledWith({
			topic: "test",
			chainId: "eip155:1",
			request: { method: "wallet_sendCalls", params: [selectedBatch] },
		});
		expect(http).not.toHaveBeenCalled();
	});

	it("keeps typed data on the session and checks the signer in the first parameter", async () => {
		const { account, update, wallet, http } = await pair();
		const method = "eth_signTypedData_v4";
		update({ eip155: revoked });
		update({
			"eip155:1": {
				accounts: [`eip155:1:${address}`],
				methods: [method],
				events: [],
			},
		});
		await expect(
			account.request({ method, params: [second, "{}"] }),
		).rejects.toMatchObject({ code: 4100 });
		await account.request({ method, params: [MOCK_ADDRESS, "{}"] });
		expect(wallet).toHaveBeenCalledOnce();
		expect(http).not.toHaveBeenCalled();
	});

	it("does not borrow permission from a different network's namespace", async () => {
		const { account, update, wallet, http } = await pair();
		update({ "eip155:137": grant });
		await expect(account.request(transaction)).rejects.toMatchObject({
			code: 4100,
		});
		expect(wallet).not.toHaveBeenCalled();
		expect(http).not.toHaveBeenCalled();
	});
});

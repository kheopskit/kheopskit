import { firstValueFrom } from "rxjs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { KheopskitStore } from "../store";
import type { SolanaWallet } from "./types";

type Listener = (...args: unknown[]) => void;

const { mockState, emitEvent } = vi.hoisted(() => {
	const state = {
		wallets: [] as unknown[],
		listeners: new Map<string, Set<Listener>>(),
	};
	return {
		mockState: state,
		emitEvent: (event: string, ...args: unknown[]) => {
			for (const cb of state.listeners.get(event) ?? []) cb(...args);
		},
	};
});

vi.mock("@wallet-standard/app", () => ({
	getWallets: () => ({
		get: () => mockState.wallets,
		on: (event: string, cb: Listener) => {
			let set = mockState.listeners.get(event);
			if (!set) {
				set = new Set();
				mockState.listeners.set(event, set);
			}
			set.add(cb);
			return () => set?.delete(cb);
		},
		register: () => () => {},
	}),
}));

const createMockStandardWallet = (name: string, solana = true) => ({
	version: "1.0.0",
	name,
	icon: "data:image/svg+xml;base64,AAAA",
	chains: solana ? ["solana:mainnet", "solana:devnet"] : ["eip155:1"],
	accounts: [],
	features: {
		"standard:connect": {
			version: "1.0.0",
			connect: vi.fn(async () => ({ accounts: [] })),
		},
		...(solana
			? { "solana:signMessage": { version: "1.0.0", signMessage: vi.fn() } }
			: {}),
	},
});

const mockStore = {
	rememberWallet: vi.fn(),
	forgetWallet: vi.fn(),
} as unknown as KheopskitStore;

const importWallets = async () => import("./wallets");

beforeEach(() => {
	mockState.wallets = [];
	mockState.listeners = new Map();
	vi.clearAllMocks();
	vi.resetModules();
});

describe("getSolanaWallets$", () => {
	it("surfaces registered Solana wallets", async () => {
		mockState.wallets = [createMockStandardWallet("Phantom")];
		const { getSolanaWallets$ } = await importWallets();

		const wallets = await firstValueFrom(getSolanaWallets$(mockStore));

		expect(wallets).toHaveLength(1);
		expect(wallets[0]?.name).toBe("Phantom");
		expect(wallets[0]?.id).toBe("solana:Phantom");
		expect(wallets[0]?.platform).toBe("solana");
		expect(wallets[0]?.isConnected).toBe(false);
	});

	it("filters out non-Solana Wallet Standard wallets", async () => {
		mockState.wallets = [
			createMockStandardWallet("Phantom"),
			createMockStandardWallet("MetaMask", false),
		];
		const { getSolanaWallets$ } = await importWallets();

		const wallets = await firstValueFrom(getSolanaWallets$(mockStore));

		expect(wallets).toHaveLength(1);
		expect(wallets[0]?.name).toBe("Phantom");
	});

	it("re-emits when a wallet registers", async () => {
		const { getSolanaWallets$ } = await importWallets();

		const seen: number[] = [];
		const sub = getSolanaWallets$(mockStore).subscribe((w) =>
			seen.push(w.length),
		);

		await new Promise((r) => setTimeout(r, 10));

		mockState.wallets = [createMockStandardWallet("Phantom")];
		emitEvent("register", mockState.wallets[0]);

		await new Promise((r) => setTimeout(r, 10));
		sub.unsubscribe();

		expect(seen[0]).toBe(0);
		expect(seen.at(-1)).toBe(1);
	});

	it("connects a wallet via standard:connect and flips isConnected", async () => {
		const standardWallet = createMockStandardWallet("Phantom");
		mockState.wallets = [standardWallet];
		const { getSolanaWallets$ } = await importWallets();

		let latest: SolanaWallet[] = [];
		const sub = getSolanaWallets$(mockStore).subscribe((w) => {
			latest = w;
		});

		await new Promise((r) => setTimeout(r, 10));
		expect(latest[0]?.isConnected).toBe(false);

		await latest[0]?.connect();
		await new Promise((r) => setTimeout(r, 10));

		expect(
			standardWallet.features["standard:connect"].connect,
		).toHaveBeenCalled();
		expect(latest[0]?.isConnected).toBe(true);
		expect(mockStore.rememberWallet).toHaveBeenCalledWith("solana:Phantom");

		sub.unsubscribe();
	});

	describe("when standard:connect answers accounts the wallet does not list yet", () => {
		const answeringWallet = (withEvents: boolean) => {
			const standardWallet = createMockStandardWallet("Phantom");
			const answer = { accounts: [{ address: "Alice" }] };
			return {
				...standardWallet,
				features: {
					...standardWallet.features,
					"standard:connect": { version: "1.0.0", connect: async () => answer },
					...(withEvents
						? { "standard:events": { version: "1.0.0", on: () => () => {} } }
						: {}),
				},
			};
		};

		const connectedAfter = async (withEvents: boolean, ms: number) => {
			vi.useFakeTimers();
			try {
				mockState.wallets = [answeringWallet(withEvents)];
				const { getSolanaWallets$ } = await importWallets();
				let latest: SolanaWallet[] = [];
				const sub = getSolanaWallets$(mockStore).subscribe((w) => {
					latest = w;
				});
				latest[0]?.connect().catch(() => {});
				await vi.advanceTimersByTimeAsync(ms);
				sub.unsubscribe();
				return latest[0]?.isConnected;
			} finally {
				vi.useRealTimers();
			}
		};

		it("stays connecting for up to 2 seconds while the wallet never lists them", async () => {
			expect(await connectedAfter(true, 1_999)).toBe(false);
			expect(await connectedAfter(true, 2_000)).toBe(true);
		});

		it("connects at once when the wallet cannot report account changes", async () => {
			expect(await connectedAfter(false, 0)).toBe(true);
		});
	});

	it("clears cached account observables when a wallet disconnects", async () => {
		const standardWallet = createMockStandardWallet("Phantom");
		mockState.wallets = [standardWallet];
		const { getSolanaWallets$ } = await importWallets();
		const { getCachedObservable$, clearAllCachedObservables } = await import(
			"../../utils/getCachedObservable"
		);
		clearAllCachedObservables();

		let latest: SolanaWallet[] = [];
		const sub = getSolanaWallets$(mockStore).subscribe((w) => {
			latest = w;
		});
		await new Promise((r) => setTimeout(r, 10));

		await latest[0]?.connect();
		await new Promise((r) => setTimeout(r, 10));

		// Seed a cached account observable as the accounts layer would (any value
		// works — the cache is identity-based).
		const key = "accounts:solana:Phantom:solana:mainnet";
		const original = { tag: "original" };
		expect(getCachedObservable$(key, () => original)).toBe(original);

		await latest[0]?.disconnect();
		await new Promise((r) => setTimeout(r, 10));

		// Entry is gone, so the factory runs again and returns the fresh instance.
		const fresh = { tag: "fresh" };
		expect(getCachedObservable$(key, () => fresh)).toBe(fresh);

		sub.unsubscribe();
	});
});

import { firstValueFrom, type Subscription } from "rxjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cachedWalletOf, createMemoryStorage } from "../testing";
import type { WalletId } from "../utils/WalletId";
import type { KheopskitStore } from "./store";
import type { KheopskitState } from "./types";

type Listener = (...args: unknown[]) => void;

const { registry, emitEvent } = vi.hoisted(() => {
	const state = {
		wallets: [] as unknown[],
		listeners: new Map<string, Set<Listener>>(),
	};
	return {
		registry: state,
		emitEvent: (event: string) => {
			for (const cb of state.listeners.get(event) ?? []) cb();
		},
	};
});

vi.mock("@wallet-standard/app", () => ({
	getWallets: () => ({
		get: () => registry.wallets,
		on: (event: string, cb: Listener) => {
			let set = registry.listeners.get(event);
			if (!set) {
				set = new Set();
				registry.listeners.set(event, set);
			}
			set.add(cb);
			return () => set?.delete(cb);
		},
		register: () => () => {},
	}),
}));

const accounts = [
	{
		address: "So11111111111111111111111111111111111111112",
		publicKey: new Uint8Array(32),
		chains: ["solana:mainnet"],
		features: [],
	},
];

const phantom = {
	version: "1.0.0",
	name: "Phantom",
	icon: "data:image/svg+xml;base64,AAAA",
	chains: ["solana:mainnet"],
	accounts,
	features: {
		"standard:connect": {
			version: "1.0.0",
			connect: vi.fn(async () => ({ accounts })),
		},
		"standard:disconnect": {
			version: "1.0.0",
			disconnect: vi.fn(async () => {}),
		},
		"solana:signMessage": { version: "1.0.0", signMessage: vi.fn() },
	},
};

let subscription: Subscription | undefined;
let store: KheopskitStore;
let latest: KheopskitState | undefined;

const remembered = async () =>
	(await firstValueFrom(store.observable)).remembered ?? [];

beforeEach(async () => {
	vi.useFakeTimers();
	vi.resetModules();
	registry.wallets = [];
	registry.listeners = new Map();
	const { createKheopskitStore } = await import("./store");
	store = createKheopskitStore({ storage: createMemoryStorage() });
});

afterEach(() => {
	subscription?.unsubscribe();
	subscription = undefined;
	latest = undefined;
	vi.useRealTimers();
	vi.restoreAllMocks();
	phantom.features["standard:connect"].connect.mockReset();
	phantom.features["standard:disconnect"].disconnect.mockReset();
});

const run = async (walletId: string, platform: "solana" | "polkadot") => {
	const { kheopskitRun$ } = await import("./kheopskit");
	const plugin =
		platform === "solana"
			? (await import("./solana/plugin")).solana()
			: (await import("./polkadot/plugin")).polkadot();
	subscription = kheopskitRun$(
		{ platforms: [plugin], hydrationGracePeriod: 3000 },
		{ store },
	).subscribe((state) => {
		latest = state;
	});
	return () => latest?.wallets.find((w) => w.id === walletId);
};

describe("WalletConnection.tla findings replayed on kheopskitRun$", () => {
	it("A: a placeholder disconnect() while the connected extension is briefly gone disconnects it", async () => {
		store.rememberWallet("solana:Phantom" as WalletId);
		store.setCachedState([cachedWalletOf("solana:Phantom", "Phantom")], []);
		registry.wallets = [phantom];
		const wallet = await run("solana:Phantom", "solana");
		await vi.advanceTimersByTimeAsync(20);
		expect(wallet()).toMatchObject({
			isPlaceholder: false,
			status: "connected",
		});

		registry.wallets = [];
		emitEvent("unregister");
		await vi.advanceTimersByTimeAsync(20);
		expect(wallet()).toMatchObject({ isPlaceholder: true });
		await wallet()?.disconnect();
		expect(
			phantom.features["standard:disconnect"].disconnect,
		).toHaveBeenCalledTimes(1);
		expect(await remembered()).toEqual([]);

		registry.wallets = [phantom];
		emitEvent("register");
		await vi.advanceTimersByTimeAsync(20);

		expect(wallet()?.status).toBe("disconnected");
	});

	it("cancels a waiting connect when the placeholder disconnects a previously discovered extension", async () => {
		store.rememberWallet("solana:Phantom" as WalletId);
		store.setCachedState([cachedWalletOf("solana:Phantom", "Phantom")], []);
		registry.wallets = [phantom];
		const wallet = await run("solana:Phantom", "solana");
		await vi.advanceTimersByTimeAsync(20);
		registry.wallets = [];
		emitEvent("unregister");
		await vi.advanceTimersByTimeAsync(20);
		expect(wallet()).toMatchObject({ isPlaceholder: true });

		const connecting = wallet()
			?.connect()
			.catch((e: unknown) => e);
		const disconnecting = wallet()?.disconnect();
		registry.wallets = [phantom];
		emitEvent("register");
		await vi.advanceTimersByTimeAsync(20);
		await disconnecting;

		expect(await connecting).toMatchObject({ code: "ABORTED" });
		expect(wallet()?.status).toBe("disconnected");
		expect(await remembered()).toEqual([]);
		expect(phantom.features["standard:connect"].connect).toHaveBeenCalledTimes(
			1,
		);
	});

	it("B: a placeholder disconnect() cancels the placeholder connect() made before it", async () => {
		const { createFakePolkadotExtension } = await import("../testing");
		vi.spyOn(document, "readyState", "get").mockReturnValue("complete");
		store.setCachedState(
			[
				{
					...cachedWalletOf("polkadot:talisman", "Talisman"),
					isConnected: false,
				},
			],
			[],
		);
		const wallet = await run("polkadot:talisman", "polkadot");
		await vi.advanceTimersByTimeAsync(10);
		expect(wallet()).toMatchObject({ isPlaceholder: true });

		const connecting = wallet()
			?.connect()
			.catch((e: unknown) => e);
		await wallet()?.disconnect();
		const talisman = createFakePolkadotExtension({ name: "talisman" });
		await vi.advanceTimersByTimeAsync(5_000);

		expect(wallet()?.status).toBe("disconnected");
		expect(talisman.enableCalls()).toEqual([]);
		expect(await remembered()).toEqual([]);
		expect(await connecting).toMatchObject({ code: "ABORTED" });
		talisman.uninstall();
	});
});

describe("WalletConnection.tla replayed on a createKheopskit instance", () => {
	const start = async (present: boolean, remembered = present) => {
		const id = "solana:Phantom";
		store.setCachedState(
			[{ ...cachedWalletOf(id, "Phantom"), isConnected: remembered }],
			[],
		);
		if (remembered) store.rememberWallet(id as WalletId);
		if (present) registry.wallets = [phantom];
		const { createKheopskit } = await import("../index");
		const { solana } = await import("./solana/plugin");
		subscription = createKheopskit(
			{ platforms: [solana()], hydrationGracePeriod: 3000 },
			{ store },
		).kheopskit$.subscribe((state) => {
			latest = state as KheopskitState;
		});
		await vi.advanceTimersByTimeAsync(20);
		return () => latest?.wallets.find((w) => w.id === id);
	};

	it("B: disconnect before same-task registration prevents a waiting connect from asking the extension", async () => {
		const wallet = await start(false);
		expect(wallet()?.isPlaceholder).toBe(true);
		const connecting = expect(wallet()?.connect()).rejects.toMatchObject({
			code: "ABORTED",
		});
		await vi.advanceTimersByTimeAsync(20);
		const disconnecting = wallet()?.disconnect();
		registry.wallets = [phantom];
		emitEvent("register");
		await vi.advanceTimersByTimeAsync(20);
		await Promise.all([connecting, disconnecting]);
		expect(phantom.features["standard:connect"].connect).not.toHaveBeenCalled();
		expect(wallet()?.status).toBe("disconnected");
		expect(await remembered()).toEqual([]);
	});

	it("C: disconnect as the first disconnect settles stops a queued connect before it asks the extension", async () => {
		const wallet = await start(true);
		expect(wallet()?.status).toBe("connected");
		let release!: () => void;
		phantom.features["standard:disconnect"].disconnect.mockImplementationOnce(
			() =>
				new Promise<void>((resolve) => {
					release = resolve;
				}),
		);
		const first = wallet()?.disconnect();
		const queued = expect(wallet()?.connect()).rejects.toMatchObject({
			code: "ABORTED",
		});
		await vi.advanceTimersByTimeAsync(20);
		release();
		const last = wallet()?.disconnect();
		await vi.advanceTimersByTimeAsync(20);
		await Promise.all([first, queued, last]);
		expect(phantom.features["standard:connect"].connect).toHaveBeenCalledTimes(
			1,
		);
		expect(wallet()?.status).toBe("disconnected");
		expect(await remembered()).toEqual([]);
	});

	it("D: a placeholder disconnect() sticks when the extension registers while the call is on its way", async () => {
		const connect = phantom.features["standard:connect"].connect;
		const outcomes: { status?: string; remembered: string[] }[] = [];

		for (const microtasks of [0, 1, 2, 3, 4, 5, 6, 7, 8]) {
			subscription?.unsubscribe();
			vi.resetModules();
			registry.wallets = [];
			registry.listeners = new Map();
			const { createKheopskitStore } = await import("./store");
			store = createKheopskitStore({ storage: createMemoryStorage() });
			const wallet = await start(false, true);
			expect(wallet()).toMatchObject({ isPlaceholder: true });

			let grant = () => {};
			connect.mockImplementation(
				() =>
					new Promise((resolve) => {
						grant = () => resolve({ accounts });
					}),
			);
			const disconnecting = wallet()?.disconnect();
			for (let i = 0; i < microtasks; i++) await Promise.resolve();
			registry.wallets = [phantom];
			emitEvent("register");
			await disconnecting;
			grant();
			await vi.advanceTimersByTimeAsync(20);

			outcomes.push({
				status: wallet()?.status,
				remembered: await remembered(),
			});
		}

		expect(outcomes).toEqual(
			outcomes.map(() => ({ status: "disconnected", remembered: [] })),
		);
	});
});

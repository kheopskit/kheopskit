import { BehaviorSubject, firstValueFrom, type Subscription } from "rxjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cachedWalletOf, createMemoryStorage } from "../testing";
import type { WalletId } from "../utils/WalletId";
import type { KheopskitStore } from "./store";
import type { BaseWallet, KheopskitState } from "./types";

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

const phantom = {
	version: "1.0.0",
	name: "Phantom",
	icon: "data:image/svg+xml;base64,AAAA",
	chains: ["solana:mainnet"],
	accounts: [],
	features: {
		"standard:connect": {
			version: "1.0.0",
			connect: vi.fn(async () => ({ accounts: [] })),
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

		registry.wallets = [phantom];
		emitEvent("register");
		await vi.advanceTimersByTimeAsync(20);

		expect(wallet()?.status).toBe("disconnected");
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

describe("WalletConnection.tla finding replayed on createInjectedWallets$", () => {
	it("C: a disconnect() cancels a connect() queued behind a pending platform disconnect", async () => {
		const { createInjectedWallets$ } = await import("./injectedWallets");
		const sources$ = new BehaviorSubject([{ name: "fake" }]);
		let releaseDisconnect!: () => void;
		const connect = vi.fn(async () => "handle");
		const wallets$ = createInjectedWallets$<
			{ name: string },
			BaseWallet,
			string
		>(store, {
			sources$,
			getWalletId: () => "solana:fake" as WalletId,
			connect,
			disconnect: () =>
				new Promise<void>((resolve) => {
					releaseDisconnect = resolve;
				}),
			buildWallet: ({
				walletId,
				status,
				error,
				isConnected,
				connect,
				disconnect,
			}) => ({
				id: walletId,
				platform: "solana",
				type: "injected",
				name: "Fake",
				icon: "",
				status,
				error,
				isConnected,
				connect,
				disconnect,
			}),
		});
		let wallet: BaseWallet | undefined;
		const sub = wallets$.subscribe((ws) => {
			wallet = ws[0];
		});
		await wallet?.connect();

		const firstDisconnect = wallet?.disconnect();
		const queuedConnect = wallet?.connect();
		const lastDisconnect = wallet?.disconnect();
		releaseDisconnect();
		await Promise.all([firstDisconnect, lastDisconnect, queuedConnect]);
		await vi.advanceTimersByTimeAsync(0);

		sub.unsubscribe();
		expect(wallet?.status).toBe("disconnected");
		expect(connect).toHaveBeenCalledTimes(1);
		expect(await remembered()).toEqual([]);
	});
});

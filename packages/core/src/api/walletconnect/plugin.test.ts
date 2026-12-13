import { EventEmitter } from "node:events";
import { firstValueFrom, of, Subscription } from "rxjs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clearAllCachedObservables } from "../../utils/getCachedObservable";
import { kheopskitRun$ } from "../kheopskit";
import { polkadot } from "../polkadot/plugin";
import { createKheopskitStore } from "../store";
import type {
	KheopskitState,
	PlatformContext,
	WalletConnectPairing,
	WalletConnectProvider,
	WalletConnectWallet,
} from "../types";
import { pairingNamespaces } from "./networks";
import { type WalletConnectOptions, walletConnect } from "./plugin";

const options: WalletConnectOptions = {
	projectId: "test",
	metadata: { name: "Test Dapp", description: "", url: "", icons: [] },
	networks: [
		{ caipNetworkId: "polkadot:dot" },
		{ caipNetworkId: "eip155:1", rpcUrl: "https://rpc.example.com" },
		{ caipNetworkId: "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp" },
	],
};

const ctx = { config: { debug: false } } as PlatformContext;
const alice = "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY";
const bob = "5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty";
type Session = NonNullable<WalletConnectProvider["session"]>;
const deferredSession = () => {
	let resolve: (value: Session) => void = () => {};
	let reject: (error: unknown) => void = () => {};
	const promise = new Promise<Session>((accept, fail) => {
		resolve = accept;
		reject = fail;
	});
	return { promise, resolve, reject };
};
const session = (name = "Nova", address = alice): Session => ({
	topic: name,
	namespaces: { polkadot: { accounts: [`polkadot:dot:${address}`] } },
	peer: { metadata: { name, icons: [name ? `icon:${name}` : ""] } },
});

const init = vi.hoisted(() => vi.fn());
vi.mock("@walletconnect/universal-provider", () => ({
	UniversalProvider: { init },
}));

const createProvider = (initial?: Session) => {
	const provider = Object.assign(new EventEmitter(), {
		session: initial,
		namespaces: initial?.namespaces,
		client: {
			request: vi.fn(),
			session: { keys: [] as string[] },
			proposal: { getAll: vi.fn(() => [{ id: 123, pairingTopic: "first" }]) },
			core: {
				expirer: { set: vi.fn() },
				relayer: Object.assign(new EventEmitter(), { connected: true }),
				pairing: { disconnect: vi.fn(async () => {}) },
			},
		},
		connect: vi.fn<() => Promise<Session>>(),
		disconnect: vi.fn(async () => {
			provider.session = undefined;
		}),
	});
	init.mockResolvedValue(provider);
	return provider;
};

let subscriptions = new Subscription();
afterEach(() => {
	subscriptions.unsubscribe();
	subscriptions = new Subscription();
	vi.useRealTimers();
	vi.restoreAllMocks();
	init.mockReset();
	clearAllCachedObservables();
});

const observe = async (initial?: Session) => {
	const provider = createProvider(initial);
	const connector = walletConnect(options);
	let current: WalletConnectWallet | null = null;
	let pairing: WalletConnectPairing | null = null;
	subscriptions.add(
		connector.pairing$.subscribe((value) => {
			pairing = value;
		}),
	);
	subscriptions.add(
		connector.getWallet$(ctx).subscribe((value) => {
			current = value;
		}),
	);
	const wallet = () => {
		if (!current) throw Error("missing wallet");
		return current;
	};
	await vi.waitFor(() => expect(current).toBeTruthy());
	return { provider, wallet, pairing: () => pairing };
};

describe("WalletConnect", () => {
	it("limits requests to configured namespaces and keeps method permissions and legacy Solana IDs", () => {
		const result = pairingNamespaces(options.networks);
		expect(result.eip155?.rpcMap).toEqual({ "1": "https://rpc.example.com" });
		expect(result.eip155?.methods).toEqual(
			expect.arrayContaining([
				"personal_sign",
				"eth_signTypedData",
				"wallet_addEthereumChain",
				"wallet_sendCalls",
			]),
		);
		expect(result.solana?.chains).toEqual([
			"solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp",
			"solana:4sGjMW1sUnHzSxGspuhpqLDx6wiyjNtZ",
		]);
		expect(
			Object.keys(pairingNamespaces([{ caipNetworkId: "polkadot:dot" }])),
		).toEqual(["polkadot"]);
		expect(() => pairingNamespaces([])).toThrow(/at least one/);
		expect(() => pairingNamespaces([{ caipNetworkId: "eip155:abc" }])).toThrow(
			/Invalid/,
		);
	});
	it("does not block injected wallets when provider initialization fails", async () => {
		init.mockRejectedValueOnce(new Error("unavailable"));
		const error = vi.spyOn(console, "error").mockImplementation(() => {});
		expect(
			await firstValueFrom(walletConnect(options).getWallet$(ctx)),
		).toBeNull();
		expect(error).toHaveBeenCalledWith(
			expect.stringContaining("@walletconnect/universal-provider"),
			expect.anything(),
		);
	});
	it("uses a single proposal, then lists only the approved platforms and peer", async () => {
		const { provider, wallet, pairing } = await observe();
		const approval = deferredSession();
		provider.connect.mockReturnValue(approval.promise);
		expect(wallet()).toMatchObject({
			name: "WalletConnect",
			platforms: [],
			status: "disconnected",
			icon: expect.stringMatching(/^data:image/),
		});
		expect(init).toHaveBeenCalledWith({
			projectId: "test",
			metadata: options.metadata,
		});
		await wallet().connect();
		await wallet().connect();
		expect(wallet().status).toBe("connecting");
		expect(provider.connect).toHaveBeenCalledExactlyOnceWith({
			optionalNamespaces: pairingNamespaces(options.networks),
		});
		provider.emit("display_uri", "wc:test@2");
		expect(pairing()).toMatchObject({ status: "pending", uri: "wc:test@2" });
		provider.session = session();
		approval.resolve(provider.session);
		await approval.promise;
		expect(pairing()).toBeNull();
		expect(wallet()).toMatchObject({
			platforms: ["polkadot"],
			status: "connected",
			name: "Nova",
			icon: "icon:Nova",
		});
		await wallet().connect();
		expect(provider.connect).toHaveBeenCalledTimes(1);
		await wallet().disconnect();
		expect(provider.disconnect).toHaveBeenCalledOnce();
		expect(wallet().isConnected).toBe(false);
	});
	it("restores one session, falls back to the logo for blank metadata, and tracks namespace changes", async () => {
		const { provider, wallet } = await observe(session(""));
		expect(wallet()).toMatchObject({
			name: "WalletConnect",
			icon: expect.stringMatching(/^data:image/),
			status: "connected",
		});
		const next = session();
		next.namespaces.eip155 = { accounts: ["eip155:1:address"] };
		next.namespaces.solana = { accounts: ["solana:chain:address"] };
		provider.session = next;
		provider.emit("session_update");
		expect(wallet().platforms).toEqual(["polkadot", "ethereum", "solana"]);
		next.namespaces = { solana: next.namespaces.solana };
		provider.emit("session_update");
		expect(wallet().platforms).toEqual(["solana"]);
		provider.session = undefined;
		provider.emit("session_delete");
		expect(wallet()).toMatchObject({
			name: "WalletConnect",
			platforms: [],
			isConnected: false,
		});
	});
	it("ignores restored namespaces outside the configuration", async () => {
		createProvider(session());
		const plugin = walletConnect({
			...options,
			networks: [{ caipNetworkId: "eip155:1" }],
		});
		expect(await firstValueFrom(plugin.getWallet$(ctx))).toMatchObject({
			platforms: [],
			isConnected: false,
		});
	});
	it("lets the user pair again if the client has already removed the session", async () => {
		const { provider, wallet } = await observe(session());
		provider.disconnect.mockRejectedValueOnce(new Error("No matching key"));
		await wallet().disconnect();
		expect(wallet().status).toBe("disconnected");
		expect(provider.session).toBeUndefined();
		expect(provider.namespaces).toBeUndefined();
		provider.connect.mockRejectedValueOnce({ code: 5100 });
		await wallet().connect();
		expect(provider.connect).toHaveBeenCalledOnce();
	});
	it("keeps the approvals when disconnect fails for a live session", async () => {
		const live = session();
		const { provider, wallet } = await observe(live);
		provider.client.session.keys.push(live.topic);
		provider.disconnect.mockRejectedValueOnce(new Error("Offline"));
		await expect(wallet().disconnect()).rejects.toThrow("Offline");
		expect(provider.session).toBe(live);
		expect(provider.namespaces).toBe(live.namespaces);
		expect(wallet().status).toBe("connected");
	});
	it("explains unsupported chains instead of blaming the network", async () => {
		const { provider, wallet, pairing } = await observe();
		provider.connect.mockRejectedValueOnce({ code: 5100 });
		await wallet().connect();
		expect(pairing()).toMatchObject({ status: "error", reason: "unsupported" });
	});
	it("keeps a usable code when the expiry timestamp is malformed", async () => {
		const { provider, wallet, pairing } = await observe();
		vi.useFakeTimers();
		const approval = deferredSession();
		provider.connect.mockReturnValue(approval.promise);
		await wallet().connect();
		provider.emit("display_uri", "wc:first@2?expiryTimestamp=bad");
		await vi.advanceTimersByTimeAsync(1);
		expect(pairing()?.status).toBe("pending");
		pairing()?.cancel();
		approval.reject({ code: 5000 });
	});
	it("clears a cancelled pairing and disconnects a late approval", async () => {
		const { provider, wallet, pairing } = await observe();
		const approval = deferredSession();
		provider.connect.mockReturnValue(approval.promise);
		await wallet().connect();
		provider.emit("display_uri", "wc:test@2");
		pairing()?.cancel();
		expect(provider.client.core.pairing.disconnect).toHaveBeenCalledWith({
			topic: "test",
		});
		expect(provider.listenerCount("display_uri")).toBe(0);
		expect(pairing()).toBeNull();
		provider.session = session();
		approval.resolve(provider.session);
		await approval.promise;
		expect(provider.disconnect).toHaveBeenCalledOnce();
		expect(wallet().status).toBe("disconnected");
	});
	it("never publishes a session cancelled while the provider is saving it", async () => {
		const { provider, wallet, pairing } = await observe();
		const saving = deferredSession();
		provider.connect.mockReturnValueOnce(saving.promise);
		await wallet().connect();
		provider.emit("display_uri", "wc:first@2");
		provider.session = session();
		pairing()?.cancel();
		const during = wallet().status;
		saving.resolve(provider.session);
		await vi.waitFor(() => expect(provider.session).toBeUndefined());
		expect([during, wallet().status]).toEqual(["disconnected", "disconnected"]);
	});
	it("finishes discarding the old approval before the next session can take its place", async () => {
		const { provider, wallet, pairing } = await observe();
		const saving = deferredSession();
		const next = deferredSession();
		provider.connect
			.mockReturnValueOnce(saving.promise)
			.mockReturnValueOnce(next.promise);
		await wallet().connect();
		provider.emit("display_uri", "wc:first@2");
		pairing()?.cancel();
		await wallet().connect();
		expect(provider.connect).toHaveBeenCalledOnce();
		expect(provider.client.core.expirer.set).toHaveBeenCalledWith(123, 0);
		provider.session = session("Old");
		saving.resolve(provider.session);
		await vi.waitFor(() => expect(provider.connect).toHaveBeenCalledTimes(2));
		expect(provider.session).toBeUndefined();
		provider.emit("display_uri", "wc:next@2");
		provider.session = session("New");
		next.resolve(provider.session);
		await next.promise;
		expect(wallet()).toMatchObject({ name: "New", status: "connected" });
		expect(provider.session?.topic).toBe("New");
	});
	it("never shows a cancelled code when the user retries before it arrives", async () => {
		const { provider, wallet, pairing } = await observe();
		const first = deferredSession();
		const second = deferredSession();
		provider.connect
			.mockReturnValueOnce(first.promise)
			.mockReturnValueOnce(second.promise);
		await wallet().connect();
		pairing()?.cancel();
		await wallet().connect();
		provider.emit("display_uri", "wc:cancelled@2");
		await Promise.resolve();
		expect(pairing()?.status).toBe("connecting");
		expect(provider.client.core.pairing.disconnect).toHaveBeenCalledWith({
			topic: "cancelled",
		});
		first.reject({ code: 5000 });
		await vi.waitFor(() => expect(provider.connect).toHaveBeenCalledTimes(2));
		provider.emit("display_uri", "wc:current@2");
		expect(pairing()).toMatchObject({ status: "pending", uri: "wc:current@2" });
		pairing()?.cancel();
		second.reject({ code: 5000 });
	});
	it("starts a retry's timeout only after the old relay request finishes", async () => {
		const { provider, wallet, pairing } = await observe();
		vi.useFakeTimers();
		const first = deferredSession();
		const next = deferredSession();
		provider.connect
			.mockReturnValueOnce(first.promise)
			.mockReturnValueOnce(next.promise);
		await wallet().connect();
		await vi.advanceTimersByTimeAsync(20000);
		const failed = pairing();
		if (failed?.status !== "error") throw Error("expected timeout");
		failed.retry();
		await vi.advanceTimersByTimeAsync(40000);
		first.reject(new Error("publish timed out"));
		await vi.advanceTimersByTimeAsync(0);
		expect(provider.connect).toHaveBeenCalledTimes(2);
		provider.emit("display_uri", "wc:next@2");
		expect(pairing()).toMatchObject({ status: "pending", uri: "wc:next@2" });
		pairing()?.cancel();
		next.reject({ code: 5000 });
	});
	it("waits for the relay, expires, and lets a new attempt survive an old rejection", async () => {
		const { provider, wallet, pairing } = await observe();
		vi.useFakeTimers();
		const first = deferredSession();
		const second = deferredSession();
		provider.connect
			.mockReturnValueOnce(first.promise)
			.mockReturnValueOnce(second.promise);
		const relay = provider.client.core.relayer;
		relay.connected = false;
		await wallet().connect();
		provider.emit("display_uri", "wc:first@2");
		expect(pairing()?.status).toBe("connecting");
		relay.connected = true;
		relay.emit("relayer_connect");
		expect(pairing()?.status).toBe("pending");
		await vi.advanceTimersByTimeAsync(300000);
		const expired = pairing();
		if (expired?.status !== "error") throw Error("expected expiry");
		expect(expired.reason).toBe("expired");
		expired.retry();
		first.reject({ code: 5000 });
		await vi.advanceTimersByTimeAsync(0);
		provider.emit("display_uri", "wc:second@2");
		expect(pairing()).toMatchObject({ status: "pending", uri: "wc:second@2" });
		second.reject({ code: 5000 });
		await vi.advanceTimersByTimeAsync(0);
		expect(pairing()).toMatchObject({ status: "error", reason: "rejected" });
		pairing()?.cancel();
		expect(pairing()).toBeNull();
	});
	it("reports an empty approval instead of leaving a connected session", async () => {
		const { provider, wallet, pairing } = await observe();
		provider.connect.mockImplementation(async () => {
			const empty = { topic: "t", namespaces: {} };
			provider.session = empty;
			return empty;
		});
		await wallet().connect();
		await vi.waitFor(() =>
			expect(pairing()).toMatchObject({
				status: "error",
				reason: "unsupported",
			}),
		);
		expect(provider.disconnect).toHaveBeenCalledOnce();
		expect(wallet().isConnected).toBe(false);
	});
	it("releases listeners, rebuilds accounts after a session swap while unobserved and handles a wallet-side disconnect", async () => {
		const provider = createProvider(session());
		const connector = walletConnect(options);
		const mount = () => {
			const store = createKheopskitStore();
			let current: KheopskitState | undefined;
			const sub = kheopskitRun$(
				{
					platforms: [{ ...polkadot(), getWallets$: () => of([]) }],
					walletConnect: connector,
				},
				{ store },
			).subscribe((s) => {
				current = s;
			});
			sub.add(() => store.destroy());
			subscriptions.add(sub);
			return {
				sub,
				accounts: () => current?.accounts.map((a) => [a.address, a.walletName]),
			};
		};
		const first = mount();
		await vi.waitFor(() => expect(first.accounts()).toEqual([[alice, "Nova"]]));
		first.sub.unsubscribe();
		expect(provider.eventNames()).toEqual([]);
		provider.session = session("SubWallet", bob);
		const second = mount();
		await vi.waitFor(() =>
			expect(second.accounts()).toEqual([[bob, "SubWallet"]]),
		);
		expect(init).toHaveBeenCalledOnce();
		provider.session = undefined;
		provider.emit("session_delete");
		await vi.waitFor(() => expect(second.accounts()).toEqual([]));
	});
});

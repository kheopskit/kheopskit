import { BehaviorSubject } from "rxjs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { WalletId } from "../utils/WalletId";
import {
	createInjectedWallets$,
	type InjectedWalletsAdapter,
} from "./injectedWallets";
import { createKheopskitStore } from "./store";
import type { BaseWallet } from "./types";

type FakeSource = { name: string };

const walletId = "polkadot:fake" as WalletId;

const makeAdapter = (
	sources$: BehaviorSubject<FakeSource[]>,
	overrides: Partial<
		InjectedWalletsAdapter<FakeSource, BaseWallet, string>
	> = {},
): InjectedWalletsAdapter<FakeSource, BaseWallet, string> => ({
	sources$,
	getWalletId: () => walletId,
	connect: vi.fn().mockResolvedValue("handle"),
	buildWallet: ({
		walletId,
		handle,
		status,
		error,
		isConnected,
		connect,
		disconnect,
	}) => ({
		id: walletId,
		platform: "polkadot",
		type: "injected",
		name: `Fake ${handle ?? ""}`.trim(),
		icon: "",
		status,
		error,
		isConnected,
		connect,
		disconnect,
	}),
	...overrides,
});

const createDeferred = <T>() => {
	let resolve!: (value: T) => void;
	let reject!: (error: unknown) => void;
	const promise = new Promise<T>((res, rej) => {
		resolve = res;
		reject = rej;
	});
	return { promise, resolve, reject };
};

const settleMicrotasks = async () => {
	for (let i = 0; i < 20; i++) await Promise.resolve();
};

type Settlement = "pending" | "resolved" | "rejected";

const settlementOf = async (promise: Promise<unknown>): Promise<Settlement> => {
	let state: Settlement = "pending";
	promise.then(
		() => {
			state = "resolved";
		},
		() => {
			state = "rejected";
		},
	);
	await settleMicrotasks();
	return state;
};

const rememberedWalletIds = (): string[] =>
	JSON.parse(localStorage.getItem("kheopskit") || "{}").remembered ?? [];

const capReentries = (disconnecting: Promise<void>, limit: number) => {
	const then = disconnecting.then.bind(disconnecting);
	const waits = vi
		.spyOn(disconnecting, "then")
		.mockImplementation((...args) => {
			if (waits.mock.calls.length > limit)
				throw new Error(
					`connect re-entered the settled disconnect ${limit} times`,
				);
			return then(...args);
		});
};

const setup = (
	overrides: Partial<
		InjectedWalletsAdapter<FakeSource, BaseWallet, string>
	> = {},
	store = createKheopskitStore(),
) => {
	const sources$ = new BehaviorSubject<FakeSource[]>([{ name: "fake" }]);
	const adapter = makeAdapter(sources$, overrides);
	const wallets$ = createInjectedWallets$(store, adapter);
	const emissions: BaseWallet[][] = [];
	const sub = wallets$.subscribe((wallets) => emissions.push(wallets));
	const wallet = () => {
		const latest = emissions.at(-1)?.[0];
		if (!latest) throw new Error("no wallet emitted");
		return latest;
	};
	return { store, sources$, adapter, wallets$, emissions, sub, wallet };
};

describe("createInjectedWallets$", () => {
	beforeEach(() => {
		localStorage.clear();
	});

	it("emits disconnected wallets, then connected after connect()", async () => {
		const { emissions, sub, wallet } = setup();

		expect(emissions.at(-1)?.map((w) => w.isConnected)).toEqual([false]);

		await wallet().connect();

		expect(emissions.at(-1)?.map((w) => w.isConnected)).toEqual([true]);
		expect(rememberedWalletIds()).toContain(walletId);

		sub.unsubscribe();
	});

	it("concurrent connect calls share one platform connect", async () => {
		const deferred = createDeferred<string>();
		const connect = vi.fn(() => deferred.promise);
		const { sub, wallet } = setup({ connect });

		const first = wallet().connect();
		const second = wallet().connect();
		expect(connect).toHaveBeenCalledTimes(1);

		deferred.resolve("handle");
		await expect(Promise.all([first, second])).resolves.toEqual([
			undefined,
			undefined,
		]);
		expect(wallet().isConnected).toBe(true);
		expect(connect).toHaveBeenCalledTimes(1);

		sub.unsubscribe();
	});

	it("connect on a connected wallet and disconnect on a disconnected wallet resolve without calling the platform", async () => {
		const connect = vi.fn().mockResolvedValue("handle");
		const disconnect = vi.fn(async () => {});
		const { sub, wallet } = setup({ connect, disconnect });

		await wallet().connect();
		await expect(wallet().connect()).resolves.toBeUndefined();
		expect(connect).toHaveBeenCalledTimes(1);
		expect(wallet().isConnected).toBe(true);

		await wallet().disconnect();
		await expect(wallet().disconnect()).resolves.toBeUndefined();
		expect(disconnect).toHaveBeenCalledTimes(1);
		expect(wallet().isConnected).toBe(false);

		sub.unsubscribe();
	});

	it("abort rejects with ABORTED and a late handle never connects or remembers", async () => {
		const deferred = createDeferred<string>();
		const releaseAbandonedHandle = vi.fn();
		const { sub, wallet } = setup({
			connect: () => deferred.promise,
			releaseAbandonedHandle,
		});

		const controller = new AbortController();
		const pending = wallet().connect({ signal: controller.signal });
		controller.abort();
		deferred.resolve("late-handle");

		await expect(pending).rejects.toMatchObject({
			name: "KheopskitError",
			code: "ABORTED",
			walletId,
		});
		await settleMicrotasks();

		expect(wallet().isConnected).toBe(false);
		expect(rememberedWalletIds()).toEqual([]);
		expect(releaseAbandonedHandle).toHaveBeenCalledWith(
			"late-handle",
			walletId,
		);

		sub.unsubscribe();
	});

	it("an already aborted signal rejects without calling the platform or disturbing a pending connect", async () => {
		const deferred = createDeferred<string>();
		const connect = vi.fn(() => deferred.promise);
		const { sub, wallet } = setup({ connect });

		const controller = new AbortController();
		controller.abort();
		await expect(
			wallet().connect({ signal: controller.signal }),
		).rejects.toMatchObject({ code: "ABORTED" });
		expect(connect).not.toHaveBeenCalled();

		const pending = wallet().connect();
		await expect(
			wallet().connect({ signal: controller.signal }),
		).rejects.toMatchObject({ code: "ABORTED" });
		expect(connect).toHaveBeenCalledTimes(1);
		deferred.resolve("handle");
		await expect(pending).resolves.toBeUndefined();
		expect(wallet().isConnected).toBe(true);

		sub.unsubscribe();
	});

	it("a sharer's abort rejects only its own promise; the attempt survives while another sharer remains", async () => {
		const deferred = createDeferred<string>();
		const connect = vi.fn(() => deferred.promise);
		const releaseAbandonedHandle = vi.fn();
		const { sub, wallet } = setup({ connect, releaseAbandonedHandle });

		const controller = new AbortController();
		const leaving = wallet().connect({ signal: controller.signal });
		const staying = wallet().connect();
		controller.abort();

		expect(await settlementOf(leaving)).toBe("rejected");
		await expect(leaving).rejects.toMatchObject({ code: "ABORTED", walletId });
		expect(await settlementOf(staying)).toBe("pending");
		expect(connect).toHaveBeenCalledTimes(1);

		deferred.resolve("handle");
		await expect(staying).resolves.toBeUndefined();
		expect(wallet().isConnected).toBe(true);
		expect(wallet().name).toBe("Fake handle");
		expect(rememberedWalletIds()).toEqual([walletId]);
		expect(releaseAbandonedHandle).not.toHaveBeenCalled();

		sub.unsubscribe();
	});

	it("the attempt is abandoned once every signalled sharer has aborted, and a fresh connect asks the platform again", async () => {
		const first = createDeferred<string>();
		const second = createDeferred<string>();
		const connect = vi
			.fn<() => Promise<string>>()
			.mockReturnValueOnce(first.promise)
			.mockReturnValueOnce(second.promise);
		const releaseAbandonedHandle = vi.fn();
		const { sub, wallet } = setup({ connect, releaseAbandonedHandle });

		const controllerA = new AbortController();
		const controllerB = new AbortController();
		const sharerA = wallet().connect({ signal: controllerA.signal });
		const sharerB = wallet().connect({ signal: controllerB.signal });

		controllerA.abort();
		expect(await settlementOf(sharerA)).toBe("rejected");
		expect(await settlementOf(sharerB)).toBe("pending");

		controllerB.abort();
		expect(await settlementOf(sharerB)).toBe("rejected");
		await expect(sharerB).rejects.toMatchObject({ code: "ABORTED", walletId });

		first.resolve("late-handle");
		await settleMicrotasks();
		expect(wallet().isConnected).toBe(false);
		expect(rememberedWalletIds()).toEqual([]);
		expect(releaseAbandonedHandle).toHaveBeenCalledWith(
			"late-handle",
			walletId,
		);

		const retry = wallet().connect();
		expect(connect).toHaveBeenCalledTimes(2);
		second.resolve("handle-2");
		await expect(retry).resolves.toBeUndefined();
		expect(wallet().name).toBe("Fake handle-2");

		sub.unsubscribe();
	});

	it("disconnect during a pending connect aborts it", async () => {
		const deferred = createDeferred<string>();
		const releaseAbandonedHandle = vi.fn();
		const disconnect = vi.fn(async () => {});
		const { sub, wallet } = setup({
			connect: () => deferred.promise,
			disconnect,
			releaseAbandonedHandle,
		});

		const pending = wallet().connect();
		const disconnecting = wallet().disconnect();

		expect(await settlementOf(disconnecting)).toBe("resolved");
		await expect(pending).rejects.toMatchObject({ code: "ABORTED", walletId });
		expect(wallet().isConnected).toBe(false);

		deferred.resolve("late-handle");
		await settleMicrotasks();
		expect(wallet().isConnected).toBe(false);
		expect(rememberedWalletIds()).toEqual([]);
		expect(disconnect).not.toHaveBeenCalled();
		expect(releaseAbandonedHandle).toHaveBeenCalledWith(
			"late-handle",
			walletId,
		);

		sub.unsubscribe();
	});

	it("wraps platform rejections as USER_REJECTED or CONNECT_FAILED and lets a later connect retry", async () => {
		const refusal = new Error("Rejected");
		const failure = new Error("boom");
		const connect = vi
			.fn<() => Promise<string>>()
			.mockRejectedValueOnce(refusal)
			.mockRejectedValueOnce(failure)
			.mockResolvedValueOnce("handle");
		const { sub, wallet } = setup({
			connect,
			isUserRejection: (error) => error === refusal,
		});

		await expect(wallet().connect()).rejects.toMatchObject({
			name: "KheopskitError",
			code: "USER_REJECTED",
			walletId,
			cause: refusal,
		});
		await expect(wallet().connect()).rejects.toMatchObject({
			code: "CONNECT_FAILED",
			walletId,
			cause: failure,
		});
		expect(wallet().isConnected).toBe(false);
		expect(rememberedWalletIds()).toEqual([]);

		await expect(wallet().connect()).resolves.toBeUndefined();
		expect(wallet().isConnected).toBe(true);
		expect(connect).toHaveBeenCalledTimes(3);

		sub.unsubscribe();
	});

	it("a source that leaves while its connect is pending aborts the attempt, releases the late handle and never remembers the wallet", async () => {
		const grant = createDeferred<string>();
		const releaseAbandonedHandle = vi.fn();
		const { sources$, emissions, sub, wallet } = setup({
			connect: () => grant.promise,
			releaseAbandonedHandle,
		});
		const connecting = wallet().connect();
		expect(await settlementOf(connecting)).toBe("pending");
		const before = emissions.length;

		sources$.next([]);
		expect(await settlementOf(connecting)).toBe("rejected");
		await expect(connecting).rejects.toMatchObject({
			code: "ABORTED",
			walletId,
		});
		expect(emissions.slice(before)).toEqual([[]]);

		grant.resolve("handle");
		await settleMicrotasks();
		expect(releaseAbandonedHandle).toHaveBeenCalledWith("handle", walletId);
		expect(rememberedWalletIds()).toEqual([]);
		expect(emissions.slice(before)).toEqual([[]]);

		sub.unsubscribe();
	});

	it("connect on a wallet whose source has left rejects ABORTED without asking the platform", async () => {
		const connect = vi.fn().mockResolvedValue("handle");
		const { sources$, sub, wallet } = setup({ connect });
		const stale = wallet();

		sources$.next([]);
		const connecting = stale.connect();
		expect(await settlementOf(connecting)).toBe("rejected");
		await expect(connecting).rejects.toMatchObject({
			code: "ABORTED",
			walletId,
		});
		expect(connect).not.toHaveBeenCalled();
		expect(rememberedWalletIds()).toEqual([]);

		sub.unsubscribe();
	});

	it("a connect queued behind a pending disconnect rejects ABORTED when the source leaves, without asking the platform again", async () => {
		const platformDisconnect = createDeferred<void>();
		const connect = vi.fn().mockResolvedValue("handle");
		const { sources$, sub, wallet } = setup({
			connect,
			disconnect: () => platformDisconnect.promise,
		});
		await wallet().connect();
		const disconnecting = wallet().disconnect();
		const queued = wallet().connect();
		expect(await settlementOf(queued)).toBe("pending");

		sources$.next([]);
		platformDisconnect.resolve();
		expect(await settlementOf(disconnecting)).toBe("resolved");
		expect(await settlementOf(queued)).toBe("rejected");
		await expect(queued).rejects.toMatchObject({ code: "ABORTED", walletId });
		expect(connect).toHaveBeenCalledTimes(1);
		expect(rememberedWalletIds()).toEqual([]);

		sub.unsubscribe();
	});

	it("tearing down the stream rejects a pending connect with ABORTED and releases the late handle", async () => {
		const deferred = createDeferred<string>();
		const releaseAbandonedHandle = vi.fn();
		const { sub, wallet, emissions } = setup({
			connect: () => deferred.promise,
			releaseAbandonedHandle,
		});

		const pending = wallet().connect();
		sub.unsubscribe();

		expect(await settlementOf(pending)).toBe("rejected");
		await expect(pending).rejects.toMatchObject({ code: "ABORTED", walletId });

		const emitted = emissions.length;
		deferred.resolve("late-handle");
		await settleMicrotasks();
		expect(emissions.length).toBe(emitted);
		expect(rememberedWalletIds()).toEqual([]);
		expect(releaseAbandonedHandle).toHaveBeenCalledWith(
			"late-handle",
			walletId,
		);
	});

	it("a connect queued behind a pending disconnect rejects ABORTED after teardown and never asks the platform again", async () => {
		const platformDisconnect = createDeferred<void>();
		const connect = vi.fn().mockResolvedValue("handle");
		const { sub, wallet } = setup({
			connect,
			disconnect: () => platformDisconnect.promise,
		});

		await wallet().connect();
		const disconnecting = wallet().disconnect();
		capReentries(disconnecting, 50);
		const queued = wallet().connect();
		sub.unsubscribe();
		platformDisconnect.resolve();

		expect(await settlementOf(disconnecting)).toBe("resolved");
		expect(await settlementOf(queued)).toBe("rejected");
		await expect(queued).rejects.toMatchObject({ code: "ABORTED", walletId });
		expect(connect).toHaveBeenCalledTimes(1);
		expect(rememberedWalletIds()).toEqual([]);
	});

	it("a connect queued behind a pending disconnect rejects ABORTED when its signal aborts, even if the platform never answers", async () => {
		const platformDisconnect = createDeferred<void>();
		const connect = vi.fn().mockResolvedValue("handle");
		const { sub, wallet } = setup({
			connect,
			disconnect: () => platformDisconnect.promise,
		});

		await wallet().connect();
		const disconnecting = wallet().disconnect();
		const controller = new AbortController();
		const queued = wallet().connect({ signal: controller.signal });
		expect(await settlementOf(queued)).toBe("pending");

		controller.abort();
		expect(await settlementOf(queued)).toBe("rejected");
		await expect(queued).rejects.toMatchObject({ code: "ABORTED", walletId });
		expect(await settlementOf(disconnecting)).toBe("pending");
		expect(connect).toHaveBeenCalledTimes(1);

		sub.unsubscribe();
	}, 1000);

	it("a connect queued behind a pending disconnect rejects ABORTED on teardown, even if the platform never answers", async () => {
		const platformDisconnect = createDeferred<void>();
		const connect = vi.fn().mockResolvedValue("handle");
		const { sub, wallet } = setup({
			connect,
			disconnect: () => platformDisconnect.promise,
		});

		await wallet().connect();
		const disconnecting = wallet().disconnect();
		const queued = wallet().connect();
		expect(await settlementOf(queued)).toBe("pending");

		sub.unsubscribe();
		expect(await settlementOf(queued)).toBe("rejected");
		await expect(queued).rejects.toMatchObject({ code: "ABORTED", walletId });
		expect(await settlementOf(disconnecting)).toBe("pending");
		expect(connect).toHaveBeenCalledTimes(1);
	}, 1000);

	it("a teardown in the microtask after the pending disconnect settles still rejects the queued connect ABORTED", async () => {
		const platformDisconnect = createDeferred<void>();
		const connect = vi.fn().mockResolvedValue("handle");
		const { sub, wallet } = setup({
			connect,
			disconnect: () => platformDisconnect.promise,
		});

		await wallet().connect();
		const disconnecting = wallet().disconnect();
		capReentries(disconnecting, 50);
		const queued = wallet().connect();
		disconnecting.then(() => sub.unsubscribe());
		platformDisconnect.resolve();

		expect(await settlementOf(queued)).toBe("rejected");
		await expect(queued).rejects.toMatchObject({ code: "ABORTED", walletId });
		expect(connect).toHaveBeenCalledTimes(1);
		expect(rememberedWalletIds()).toEqual([]);
	});

	it("a platform disconnect that rejects after teardown leaves the wallet forgotten and a stale connect rejects ABORTED", async () => {
		const platformDisconnect = createDeferred<void>();
		const connect = vi.fn().mockResolvedValue("handle");
		const { sub, wallet, emissions } = setup({
			connect,
			disconnect: () => platformDisconnect.promise,
		});

		await wallet().connect();
		const disconnecting = wallet().disconnect();
		const stale = wallet();
		sub.unsubscribe();
		const emitted = emissions.length;
		const failure = new Error("extension busy");
		platformDisconnect.reject(failure);

		await expect(disconnecting).rejects.toBe(failure);
		expect(rememberedWalletIds()).toEqual([]);
		const reconnect = stale.connect();
		expect(await settlementOf(reconnect)).toBe("rejected");
		await expect(reconnect).rejects.toMatchObject({
			code: "ABORTED",
			walletId,
		});
		expect(connect).toHaveBeenCalledTimes(1);
		expect(emissions.length).toBe(emitted);
	});

	it("a platform disconnect that resolves after teardown forgets the wallet without touching the stream's state", async () => {
		const platformDisconnect = createDeferred<void>();
		const onDisconnected = vi.fn();
		const { sub, wallet, emissions } = setup({
			disconnect: () => platformDisconnect.promise,
			onDisconnected,
		});

		await wallet().connect();
		expect(rememberedWalletIds()).toEqual([walletId]);
		const disconnecting = wallet().disconnect();
		sub.unsubscribe();
		expect(rememberedWalletIds()).toEqual([]);
		const emitted = emissions.length;
		platformDisconnect.resolve();

		expect(await settlementOf(disconnecting)).toBe("resolved");
		expect(rememberedWalletIds()).toEqual([]);
		expect(emissions.length).toBe(emitted);
		expect(onDisconnected).not.toHaveBeenCalled();
	});

	it("a platform disconnect released after a new subscription reconnected the wallet leaves it remembered", async () => {
		const platformDisconnect = createDeferred<void>();
		const { store, sub, wallet } = setup({
			disconnect: () => platformDisconnect.promise,
		});

		await wallet().connect();
		const disconnecting = wallet().disconnect();
		sub.unsubscribe();

		const next = setup({}, store);
		await next.wallet().connect();
		expect(rememberedWalletIds()).toEqual([walletId]);

		platformDisconnect.resolve();
		expect(await settlementOf(disconnecting)).toBe("resolved");
		expect(rememberedWalletIds()).toEqual([walletId]);
		expect(next.wallet().isConnected).toBe(true);

		next.sub.unsubscribe();
	});

	it("a storage write that fails on the forget leaves the disconnect complete and the next connect asks the platform again", async () => {
		let writesFail = false;
		const store = createKheopskitStore({
			storage: {
				getItem: () => null,
				setItem: () => {
					if (writesFail) throw new DOMException("full", "QuotaExceededError");
				},
				removeItem: () => {},
			},
		});
		const connect = vi.fn().mockResolvedValue("handle");
		const { sub, wallet } = setup(
			{ connect, disconnect: async () => {} },
			store,
		);

		await wallet().connect();
		writesFail = true;
		const disconnecting = wallet().disconnect();
		capReentries(disconnecting, 50);
		expect(await settlementOf(disconnecting)).toBe("resolved");

		const reconnect = wallet().connect();
		expect(await settlementOf(reconnect)).toBe("resolved");
		expect(wallet().isConnected).toBe(true);
		expect(connect).toHaveBeenCalledTimes(2);

		sub.unsubscribe();
	}, 1000);

	it("connect resolves and the wallet is connected when every storage write throws", async () => {
		const store = createKheopskitStore({
			storage: {
				getItem: () => null,
				setItem: () => {
					throw new DOMException("full", "QuotaExceededError");
				},
				removeItem: () => {},
			},
		});
		const { sub, wallet } = setup({}, store);

		const connecting = wallet().connect();
		expect(await settlementOf(connecting)).toBe("resolved");
		expect(wallet().isConnected).toBe(true);

		sub.unsubscribe();
	}, 1000);

	it("runs platform disconnect before clearing state and onDisconnected after", async () => {
		const calls: string[] = [];
		const { sub, wallet } = setup({
			disconnect: async () => {
				calls.push("platform-disconnect");
			},
			onDisconnected: () => calls.push("on-disconnected"),
		});

		await wallet().connect();
		await wallet().disconnect();

		expect(calls).toEqual(["platform-disconnect", "on-disconnected"]);
		expect(rememberedWalletIds()).not.toContain(walletId);

		sub.unsubscribe();
	});

	it("keeps the wallet connected when the platform disconnect fails", async () => {
		const failure = new Error("extension busy");
		const disconnect = vi.fn().mockRejectedValueOnce(failure);
		const { sub, wallet } = setup({ disconnect });

		await wallet().connect();
		await expect(wallet().disconnect()).rejects.toBe(failure);
		expect(wallet().isConnected).toBe(true);
		expect(rememberedWalletIds()).toContain(walletId);

		sub.unsubscribe();
	});

	it("disconnect forgets the wallet before asking the platform and remembers it again when the platform refuses", async () => {
		const platformDisconnect = createDeferred<void>();
		const { sub, wallet } = setup({
			disconnect: () => platformDisconnect.promise,
		});

		await wallet().connect();
		const disconnecting = wallet().disconnect();
		capReentries(disconnecting, 50);
		expect(rememberedWalletIds()).toEqual([]);

		const failure = new Error("extension busy");
		platformDisconnect.reject(failure);
		await expect(disconnecting).rejects.toBe(failure);
		expect(rememberedWalletIds()).toEqual([walletId]);
		expect(wallet().isConnected).toBe(true);
		await expect(wallet().connect()).resolves.toBeUndefined();

		sub.unsubscribe();
	});

	it("a disconnect a store observer starts while a disconnect forgets a connected wallet joins it", async () => {
		const platformDisconnect = createDeferred<void>();
		const disconnect = vi.fn(() => platformDisconnect.promise);
		const { sub, store, wallet } = setup({ disconnect });
		await wallet().connect();

		let forgets = 0;
		const joined: Promise<void>[] = [];
		const storeSub = store.observable.subscribe(({ remembered }) => {
			if (remembered?.includes(walletId)) return;
			forgets++;
			if (forgets === 1) joined.push(wallet().disconnect());
		});
		const first = wallet().disconnect();

		expect(forgets).toBe(1);
		expect(joined).toHaveLength(1);
		expect(await settlementOf(Promise.all(joined))).toBe("pending");

		platformDisconnect.resolve();
		await Promise.all([first, ...joined]);
		expect(disconnect).toHaveBeenCalledTimes(1);
		expect(wallet().isConnected).toBe(false);

		storeSub.unsubscribe();
		sub.unsubscribe();
	});

	it("disconnecting on the first connected emission leaves the wallet forgotten and all subscribers disconnected", async () => {
		const disconnect = vi.fn(async () => {});
		const { sub, wallets$, wallet } = setup({ disconnect });

		const disconnecting: Promise<void>[] = [];
		const appSub = wallets$.subscribe(([shown]) => {
			if (shown?.isConnected && disconnecting.length === 0)
				disconnecting.push(shown.disconnect());
		});
		const later: string[] = [];
		const laterSub = wallets$.subscribe(([shown]) => {
			if (shown) later.push(shown.status);
		});
		await wallet().connect();
		await Promise.all(disconnecting);
		laterSub.unsubscribe();

		expect(later).toEqual([
			"disconnected",
			"connecting",
			"connected",
			"disconnected",
		]);
		expect(disconnecting).toHaveLength(1);
		expect(disconnect).toHaveBeenCalledTimes(1);
		expect(wallet().isConnected).toBe(false);
		expect(rememberedWalletIds()).toEqual([]);

		appSub.unsubscribe();
		sub.unsubscribe();
	});

	it("a disconnect started from the emission that shows the wallet connected again after a refused disconnect leaves it forgotten", async () => {
		const failure = new Error("extension busy");
		const disconnect = vi
			.fn<() => Promise<void>>()
			.mockRejectedValueOnce(failure)
			.mockResolvedValue(undefined);
		const { sub, wallets$, wallet } = setup({ disconnect });

		let shownConnected = 0;
		const disconnecting: Promise<void>[] = [];
		const appSub = wallets$.subscribe(([shown]) => {
			if (!shown?.isConnected) return;
			shownConnected++;
			if (shownConnected === 2) disconnecting.push(shown.disconnect());
		});
		await wallet().connect();
		await expect(wallet().disconnect()).rejects.toBe(failure);
		await Promise.all(disconnecting);

		expect(disconnecting).toHaveLength(1);
		expect(disconnect).toHaveBeenCalledTimes(2);
		expect(wallet().isConnected).toBe(false);
		expect(rememberedWalletIds()).toEqual([]);

		appSub.unsubscribe();
		sub.unsubscribe();
	});

	it("a disconnect that fails to forget a connected wallet rejects and leaves it connected", async () => {
		const disconnect = vi.fn().mockResolvedValue(undefined);
		const { sub, store, wallet } = setup({ disconnect });
		await wallet().connect();
		vi.spyOn(store, "forgetWallet").mockImplementationOnce(() => {
			throw new Error("storage read failed");
		});

		await expect(wallet().disconnect()).rejects.toThrow("storage read failed");
		expect(wallet().isConnected).toBe(true);
		expect(disconnect).not.toHaveBeenCalled();

		await wallet().disconnect();
		expect(wallet().isConnected).toBe(false);

		sub.unsubscribe();
	});

	it("shows the wallet disconnected while the platform disconnect runs, and connected again when the platform refuses", async () => {
		const platformDisconnect = createDeferred<void>();
		const { sub, wallet, emissions } = setup({
			disconnect: () => platformDisconnect.promise,
		});

		await wallet().connect();
		const shownFrom = emissions.length;
		const disconnecting = wallet().disconnect();
		expect([wallet().status, wallet().isConnected, wallet().name]).toEqual([
			"disconnected",
			false,
			"Fake",
		]);

		platformDisconnect.reject(new Error("extension busy"));
		await expect(disconnecting).rejects.toThrow("extension busy");
		expect(emissions.slice(shownFrom).map((w) => w[0]?.status)).toEqual([
			"disconnected",
			"connected",
		]);
		expect(wallet().name).toBe("Fake handle");

		sub.unsubscribe();
	});

	it.each([false, true])(
		"cancels earlier queued connects immediately (connect again: %s)",
		async (connectAgain) => {
			const platformDisconnect = createDeferred<void>();
			const { sub, wallet, adapter } = setup({
				disconnect: () => platformDisconnect.promise,
			});
			await wallet().connect();
			const first = wallet().disconnect();
			const queued = [wallet().connect(), wallet().connect()];
			const last = wallet().disconnect();
			await Promise.all(
				queued.map((call) =>
					expect(call).rejects.toMatchObject({ code: "ABORTED", walletId }),
				),
			);
			expect(adapter.connect).toHaveBeenCalledTimes(1);
			expect(rememberedWalletIds()).toEqual([]);
			const later = connectAgain ? wallet().connect() : undefined;
			platformDisconnect.resolve();
			await Promise.all([first, last, later]);
			expect(adapter.connect).toHaveBeenCalledTimes(connectAgain ? 2 : 1);
			expect(wallet().status).toBe(connectAgain ? "connected" : "disconnected");
			expect(rememberedWalletIds()).toEqual(connectAgain ? [walletId] : []);
			sub.unsubscribe();
		},
	);

	it("a disconnect() made as the pending disconnect settles cancels a queued connect already woken", async () => {
		const platformDisconnect = createDeferred<void>();
		const { sub, wallet, adapter } = setup({
			disconnect: () => platformDisconnect.promise,
		});
		await wallet().connect();
		const first = wallet().disconnect();
		const queued = wallet().connect();
		const last = first.then(() => wallet().disconnect());
		platformDisconnect.resolve();
		await expect(queued).rejects.toMatchObject({ code: "ABORTED", walletId });
		await last;
		expect(adapter.connect).toHaveBeenCalledTimes(1);
		expect(wallet().status).toBe("disconnected");
		expect(rememberedWalletIds()).toEqual([]);
		sub.unsubscribe();
	});

	it("a connect during a pending disconnect keeps the wallet disconnected until the platform disconnect resolves, then connects again", async () => {
		const platformDisconnect = createDeferred<void>();
		const connect = vi.fn().mockResolvedValue("handle");
		const { sub, wallet, emissions } = setup({
			connect,
			disconnect: () => platformDisconnect.promise,
		});

		await wallet().connect();
		const shownFrom = emissions.length;
		const disconnecting = wallet().disconnect();
		const reconnecting = wallet().connect();
		expect(await settlementOf(reconnecting)).toBe("pending");
		expect(wallet().status).toBe("disconnected");

		platformDisconnect.resolve();
		expect(await settlementOf(disconnecting)).toBe("resolved");
		expect(await settlementOf(reconnecting)).toBe("resolved");
		expect(emissions.slice(shownFrom).map((w) => w[0]?.status)).toEqual([
			"disconnected",
			"connecting",
			"connected",
		]);
		expect(connect).toHaveBeenCalledTimes(2);
		expect(rememberedWalletIds()).toEqual([walletId]);

		sub.unsubscribe();
	});

	it("exposes the connect handle to buildWallet while connected", async () => {
		const { sub, wallet } = setup();

		await wallet().connect();
		expect(wallet().name).toBe("Fake handle");

		sub.unsubscribe();
	});

	it("does not re-emit when the wallet list is unchanged", async () => {
		const { sub, sources$, emissions } = setup();

		sources$.next([{ name: "fake" }]);
		expect(emissions.length).toBe(1);

		sub.unsubscribe();
	});
});

describe("createInjectedWallets$ status", () => {
	beforeEach(() => {
		localStorage.clear();
	});

	it("a user connect shows connecting until it settles and records the error on failure", async () => {
		const first = createDeferred<string>();
		const second = createDeferred<string>();
		const connect = vi
			.fn()
			.mockReturnValueOnce(first.promise)
			.mockReturnValueOnce(second.promise);
		const { sub, wallet } = setup({ connect });

		expect([wallet().status, wallet().isConnected, wallet().error]).toEqual([
			"disconnected",
			false,
			undefined,
		]);

		const attempt = wallet().connect();
		expect([wallet().status, wallet().isConnected]).toEqual([
			"connecting",
			false,
		]);

		first.reject(new Error("locked"));
		await expect(attempt).rejects.toMatchObject({ code: "CONNECT_FAILED" });
		expect([wallet().status, wallet().isConnected]).toEqual([
			"disconnected",
			false,
		]);
		expect(wallet().error?.code).toBe("CONNECT_FAILED");
		expect(wallet().error?.cause).toEqual(new Error("locked"));

		const retry = wallet().connect();
		expect([wallet().status, wallet().error]).toEqual([
			"connecting",
			undefined,
		]);

		second.resolve("handle");
		await retry;
		expect([wallet().status, wallet().isConnected, wallet().error]).toEqual([
			"connected",
			true,
			undefined,
		]);

		sub.unsubscribe();
	});

	it("a disconnect on a wallet whose connect failed resolves at once and clears the error", async () => {
		const disconnect = vi.fn().mockResolvedValue(undefined);
		const { sub, wallet } = setup({
			connect: vi.fn().mockRejectedValue(new Error("locked")),
			disconnect,
		});

		await expect(wallet().connect()).rejects.toMatchObject({
			code: "CONNECT_FAILED",
		});
		await expect(wallet().disconnect()).resolves.toBeUndefined();

		expect(disconnect).not.toHaveBeenCalled();
		expect([wallet().status, wallet().error]).toEqual([
			"disconnected",
			undefined,
		]);

		sub.unsubscribe();
	});

	it("a connect a store observer starts while a disconnect forgets a failed wallet stays shared", async () => {
		const pending = createDeferred<string>();
		const connect = vi
			.fn<() => Promise<string>>()
			.mockRejectedValueOnce(new Error("locked"))
			.mockReturnValue(pending.promise);
		const { sub, store, wallet } = setup({ connect });
		store.rememberWallet(walletId);
		await expect(wallet().connect()).rejects.toMatchObject({
			code: "CONNECT_FAILED",
		});

		let retry: Promise<void> | undefined;
		const storeSub = store.observable.subscribe(({ remembered }) => {
			if (!remembered?.includes(walletId) && !retry) retry = wallet().connect();
		});
		await wallet().disconnect();

		expect(wallet().status).toBe("connecting");
		const joined = wallet().connect();
		pending.resolve("handle");
		await Promise.all([retry, joined]);
		expect(connect).toHaveBeenCalledTimes(2);

		storeSub.unsubscribe();
		sub.unsubscribe();
	});

	it("an aborted connect leaves no error", async () => {
		const deferred = createDeferred<string>();
		const { sub, wallet } = setup({ connect: vi.fn(() => deferred.promise) });
		const controller = new AbortController();

		const attempt = wallet().connect({ signal: controller.signal });
		controller.abort();
		await expect(attempt).rejects.toMatchObject({ code: "ABORTED" });

		expect([wallet().status, wallet().error]).toEqual([
			"disconnected",
			undefined,
		]);

		sub.unsubscribe();
	});
});

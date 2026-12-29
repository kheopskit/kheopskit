import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryStorage } from "../../testing";
import { createKheopskitStore } from "../store";
import { getEthereumWallets$ } from "./wallets";

const walletDetail = (name: string, uuid = `uuid-${name}`) => ({
	info: { uuid, name, icon: "data:image/svg+xml,", rdns: `test.${name}` },
	provider: { request: async () => [], on: () => {}, removeListener: () => {} },
});

type WalletDetail = ReturnType<typeof walletDetail>;

const announce = (detail: WalletDetail) =>
	window.dispatchEvent(new CustomEvent("eip6963:announceProvider", { detail }));

describe("Ethereum wallet discovery", () => {
	const cleanups: (() => void)[] = [];

	afterEach(() => {
		for (const cleanup of cleanups.splice(0).reverse()) cleanup();
	});

	const onProviderRequest = (answer: () => void) => {
		window.addEventListener("eip6963:requestProvider", answer);
		cleanups.push(() =>
			window.removeEventListener("eip6963:requestProvider", answer),
		);
	};

	const discover = () => {
		const store = createKheopskitStore({ storage: createMemoryStorage() });
		const wallets$ = getEthereumWallets$(store);
		const lists: string[][] = [];
		const subscribe = () => {
			const subscription = wallets$.subscribe((wallets) =>
				lists.push(wallets.map(({ name }) => name)),
			);
			cleanups.push(() => subscription.unsubscribe());
			return subscription;
		};
		cleanups.push(() => store.destroy());
		return { lists, subscribe };
	};

	it("lists the wallets that answer the request synchronously in its first emission", () => {
		onProviderRequest(() => announce(walletDetail("first")));
		onProviderRequest(() => announce(walletDetail("second")));
		const { lists, subscribe } = discover();

		subscribe();

		expect(lists).toEqual([["first", "second"]]);
	});

	it("adds a wallet that announces itself later", () => {
		onProviderRequest(() => announce(walletDetail("early")));
		const { lists, subscribe } = discover();
		subscribe();

		announce(walletDetail("late"));

		expect(lists).toEqual([["early"], ["early", "late"]]);
	});

	it("keeps the first wallet announced under a uuid", () => {
		const { lists, subscribe } = discover();
		subscribe();

		announce(walletDetail("original", "same-uuid"));
		announce(walletDetail("original", "same-uuid"));
		announce(walletDetail("impostor", "same-uuid"));
		announce(walletDetail("other"));

		expect(lists).toEqual([[], ["original"], ["original", "other"]]);
	});

	it("shares one request between subscribers until the last one leaves", () => {
		const requested = vi.fn();
		onProviderRequest(requested);
		const { lists, subscribe } = discover();
		const first = subscribe();
		const second = subscribe();
		expect(requested).toHaveBeenCalledTimes(1);

		first.unsubscribe();
		lists.length = 0;
		announce(walletDetail("late"));
		expect(lists).toEqual([["late"]]);

		second.unsubscribe();
		announce(walletDetail("unheard"));
		expect(lists).toEqual([["late"]]);
	});

	it("starts over with a new request on the next subscription", () => {
		const installed = new Set([walletDetail("kept"), walletDetail("removed")]);
		onProviderRequest(() => {
			for (const detail of installed) announce(detail);
		});
		const { lists, subscribe } = discover();
		subscribe().unsubscribe();
		for (const detail of installed)
			if (detail.info.name === "removed") installed.delete(detail);

		subscribe();

		expect(lists).toEqual([["kept", "removed"], ["kept"]]);
	});

	it("removes every announcement listener it added once nothing is subscribed", () => {
		const listening = new Set<unknown>();
		const add = window.addEventListener.bind(window);
		const remove = window.removeEventListener.bind(window);
		vi.spyOn(window, "addEventListener").mockImplementation(
			(type: string, listener: EventListenerOrEventListenerObject) => {
				if (type === "eip6963:announceProvider") listening.add(listener);
				add(type, listener);
			},
		);
		vi.spyOn(window, "removeEventListener").mockImplementation(
			(type: string, listener: EventListenerOrEventListenerObject) => {
				if (type === "eip6963:announceProvider") listening.delete(listener);
				remove(type, listener);
			},
		);
		cleanups.push(() => vi.restoreAllMocks());
		const { subscribe } = discover();

		const subscription = subscribe();
		expect(listening.size).toBe(1);

		subscription.unsubscribe();
		expect(listening.size).toBe(0);
	});

	describe("on the server", () => {
		beforeEach(() => {
			vi.stubGlobal("window", undefined);
			cleanups.push(() => vi.unstubAllGlobals());
		});

		it("lists no wallet", () => {
			const { lists, subscribe } = discover();

			subscribe();

			expect(lists).toEqual([[]]);
		});
	});
});

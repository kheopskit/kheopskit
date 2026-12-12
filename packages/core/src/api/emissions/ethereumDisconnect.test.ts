import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createMemoryStorage } from "../../testing";
import { ethereum } from "../ethereum/plugin";
import {
	ETHEREUM_BASELINE,
	installEthereumWallet,
	uninstallAll,
} from "./fakeWallets";
import { closeAllPages, openPage, settle } from "./page";

beforeEach(() => {
	vi.useFakeTimers();
});
afterEach(() => {
	closeAllPages();
	uninstallAll();
	vi.useRealTimers();
});

const setup = () => {
	const storage = createMemoryStorage();
	const wallet = installEthereumWallet(
		{ name: "Test" },
		{
			...ETHEREUM_BASELINE,
			disconnectAllEvents: ["disconnect"],
			delivery: "sync",
		},
	);
	const load = () => openPage(storage, { platforms: [ethereum()] });
	return { wallet, load };
};

it("does not bring back cached accounts when the provider disconnects during hydration", async () => {
	const { wallet, load } = setup();
	const first = load();
	await first.framesDuring(() => first.wallet(wallet.label).connect());
	first.close();
	const page = load();
	await vi.advanceTimersByTimeAsync(50);
	expect(page.frames.at(-1)).toMatchObject({
		isHydrating: true,
		accounts: ["Test/ethereum Alice @1"],
	});
	wallet.disconnectAll();
	await vi.advanceTimersByTimeAsync(1);
	expect(page.frames.at(-1)?.accounts).toEqual([]);
});

it.each(["connect", "reload"])(
	"discards the initial account snapshot interrupted by disconnect on %s",
	async (action) => {
		const { wallet, load } = setup();
		if (action === "reload") {
			const first = load();
			await first.framesDuring(() => first.wallet(wallet.label).connect());
			first.close();
		}
		wallet.stallChainRead();
		const page = load();
		if (action === "connect") await settle();
		const connecting =
			action === "connect" ? page.wallet(wallet.label).connect() : undefined;
		await vi.advanceTimersByTimeAsync(50);
		expect(page.wallet(wallet.label).status).toBe("connecting");
		const from = page.frames.length;
		wallet.disconnectAll();
		wallet.answerChainRead();
		wallet.stallChainRead();
		await vi.advanceTimersByTimeAsync(100);
		await connecting;
		expect(page.frames.slice(from).flatMap((frame) => frame.accounts)).toEqual(
			[],
		);
		expect(page.wallet(wallet.label).status).toBe("connected");
		wallet.connectAll();
		await vi.advanceTimersByTimeAsync(100);
		expect(page.frames.at(-1)?.accounts).toEqual([]);
		wallet.answerChainRead();
		await settle();
		expect(page.frames.at(-1)?.accounts).toEqual(["Test/ethereum Alice @1"]);
	},
);

it("keeps the original chain deadline while returning accounts change", async () => {
	const { wallet, load } = setup();
	const page = load();
	await page.framesDuring(() => page.wallet(wallet.label).connect());
	wallet.disconnectAll();
	await vi.advanceTimersByTimeAsync(1);
	wallet.stallChainRead();
	wallet.connectAll();
	await vi.advanceTimersByTimeAsync(1900);
	wallet.setAccounts(["Bob"]);
	await vi.advanceTimersByTimeAsync(99);
	expect(page.frames.at(-1)?.accounts).toEqual([]);
	await vi.advanceTimersByTimeAsync(1);
	expect(page.frames.at(-1)?.accounts).toEqual(["Test/ethereum Bob"]);
	wallet.answerChainRead();
});

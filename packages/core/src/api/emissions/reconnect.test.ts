import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createMemoryStorage } from "../../testing";
import { ethereum } from "../ethereum/plugin";
import { solana } from "../solana/plugin";
import {
	ETHEREUM_BASELINE,
	installEthereumWallet,
	installSolanaWallet,
	SOLANA_BASELINE,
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

const revokedPage = async (platform: "ethereum" | "solana", error?: number) => {
	const storage = createMemoryStorage();
	const wallet =
		platform === "ethereum"
			? installEthereumWallet(
					{ name: "Wallet" },
					{
						...ETHEREUM_BASELINE,
						delivery: { latencyMs: 100 },
						revoked: error
							? { code: error, message: "Provider unavailable" }
							: "prompt",
					},
				)
			: installSolanaWallet(
					{ name: "Wallet" },
					{ ...SOLANA_BASELINE, delivery: { latencyMs: 100 } },
				);
	const load = () =>
		openPage(storage, {
			platforms: [platform === "ethereum" ? ethereum() : solana()],
		});
	const first = load();
	await first.framesDuring(() => first.wallet(wallet.label).connect());
	first.close();
	wallet.disconnectAll();
	await settle();
	const page = load();
	await vi.advanceTimersByTimeAsync(1);
	const current = () => page.wallet(wallet.label);
	expect(current().status).toBe("connecting");
	return { wallet, load, page, current };
};

it.each(["ethereum", "solana"] as const)(
	"a Connect click during a silent %s check asks once after revocation",
	async (platform) => {
		const { wallet, current, page } = await revokedPage(platform);
		const calls = [current().connect(), current().connect()];
		expect(wallet.promptsShown()).toBe(1);
		await settle();
		await Promise.all(calls);
		expect(wallet.promptsShown()).toBe(2);
		expect(current().status).toBe("connected");
		const cleared = page.frames.findIndex((f) =>
			f.wallets.includes(`${wallet.label} disconnected`),
		);
		expect(cleared).toBeGreaterThan(0);
		expect(
			page.frames.slice(cleared).flatMap((f) => f.accounts),
		).not.toContainEqual(expect.stringContaining("(cached)"));
	},
);

it.each(["ethereum", "solana"] as const)(
	"Disconnect cancels a Connect waiting on the silent %s check",
	async (platform) => {
		const { wallet, current } = await revokedPage(platform);
		const call = expect(current().connect()).rejects.toMatchObject({
			code: "ABORTED",
		});
		const disconnect = current().disconnect();
		await settle();
		await Promise.all([call, disconnect]);
		expect(wallet.promptsShown()).toBe(1);
		expect(current().status).toBe("disconnected");
	},
);

it.each([4900, 4901, -32603])(
	"a temporary Ethereum error %s stays visible and retries on the next load",
	async (code) => {
		const { wallet, page, current, load } = await revokedPage("ethereum", code);
		await settle();
		expect(current().error?.code).toBe("CONNECT_FAILED");
		page.close();
		wallet.connectAll();
		const next = load();
		await settle();
		expect(next.wallet(wallet.label).status).toBe("connected");
		expect(wallet.promptsShown()).toBe(1);
	},
);

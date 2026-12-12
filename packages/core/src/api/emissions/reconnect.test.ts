import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createMemoryStorage } from "../../testing";
import { ethereum } from "../ethereum/plugin";
import { polkadot } from "../polkadot/plugin";
import { solana } from "../solana/plugin";
import {
	ETHEREUM_BASELINE,
	installEthereumWallet,
	installPolkadotWallet,
	installSolanaWallet,
	POLKADOT_BASELINE,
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

const PLUGINS = { ethereum, polkadot, solana };

const revokedPage = async (
	platform: keyof typeof PLUGINS,
	revocation?: number | "prompt",
) => {
	const storage = createMemoryStorage();
	const wallet =
		platform === "ethereum"
			? installEthereumWallet(
					{ name: "Wallet" },
					{
						...ETHEREUM_BASELINE,
						delivery: { latencyMs: 100 },
						revoked:
							typeof revocation === "number"
								? { code: revocation, message: "Provider unavailable" }
								: "prompt",
					},
				)
			: platform === "polkadot"
				? installPolkadotWallet(
						{ name: "Wallet" },
						{
							...POLKADOT_BASELINE,
							delivery: { latencyMs: 100 },
							revoked: {
								enableRejects: "No accounts are authorised to connect",
							},
						},
					)
				: installSolanaWallet(
						{ name: "Wallet" },
						{
							...SOLANA_BASELINE,
							delivery: { latencyMs: 100 },
							silentRevocation:
								typeof revocation === "number"
									? { code: revocation, message: "Unauthorized" }
									: revocation === "prompt"
										? "prompt"
										: "empty",
						},
					);
	const load = () => openPage(storage, { platforms: [PLUGINS[platform]()] });
	const first = load();
	await first.framesDuring(() => first.wallet(wallet.label).connect());
	first.close();
	wallet.disconnectAll();
	await settle();
	if (revocation === "prompt") wallet.answerPrompts("hold");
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

it("a refused Solana prompt during restoration never opens a second prompt for a waiting click", async () => {
	const { wallet, current } = await revokedPage("solana", "prompt");
	expect(wallet.openPrompts()).toBe(1);
	const click = expect(current().connect()).rejects.toMatchObject({
		code: "USER_REJECTED",
	});
	wallet.releasePrompts("refuse");
	await settle();
	await click;
	expect(wallet.promptsShown()).toBe(2);
	expect(wallet.openPrompts()).toBe(0);
	expect(current().error?.code).toBe("USER_REJECTED");
	expect(current().status).toBe("disconnected");
});

it.each([4001, 4100])(
	"a waiting Connect click retries lost access but respects Ethereum refusal (%s)",
	async (code) => {
		const { wallet, current } = await revokedPage("ethereum", code);
		const click = current()
			.connect()
			.catch((error) => error.code);
		wallet.connectAll();
		await settle();
		expect(await click).toBe(code === 4001 ? "USER_REJECTED" : undefined);
		expect(current().error?.code).toBe(
			code === 4001 ? "USER_REJECTED" : undefined,
		);
		expect(current().status).toBe(code === 4001 ? "disconnected" : "connected");
	},
);

it.each([
	["solana", "USER_REJECTED"],
	["polkadot", "CONNECT_FAILED"],
] as const)(
	"a waiting Connect click gets the %s wallet's refusal without another prompt (%s)",
	async (platform, code) => {
		const { wallet, current } = await revokedPage(platform, 4001);
		const click = expect(current().connect()).rejects.toMatchObject({ code });
		await settle();
		await click;
		expect(wallet.promptsShown()).toBe(1);
		expect(current().status).toBe("disconnected");
	},
);

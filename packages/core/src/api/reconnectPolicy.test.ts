import { describe, expect, it, vi } from "vitest";
import { createMemoryStorage } from "../testing/memoryStorage";
import type { WalletId } from "../utils/WalletId";
import { createReconnectPolicy, reconnectCandidates$ } from "./reconnectPolicy";
import { createKheopskitStore } from "./store";

describe("createReconnectPolicy", () => {
	it("connects once and skips further attempts after success", async () => {
		const policy = createReconnectPolicy();
		const connect = vi.fn().mockResolvedValue(undefined);

		await policy.attempt("w1", connect);
		await policy.attempt("w1", connect);
		expect(connect).toHaveBeenCalledTimes(1);
	});

	it("dedupes concurrent attempts for the same wallet", async () => {
		const policy = createReconnectPolicy();
		let release = () => {};
		const connect = vi.fn(
			() =>
				new Promise<void>((resolve) => {
					release = resolve;
				}),
		);

		const first = policy.attempt("w1", connect);
		await policy.attempt("w1", connect);
		expect(connect).toHaveBeenCalledTimes(1);

		release();
		await first;
	});

	it("tracks wallets independently", async () => {
		const policy = createReconnectPolicy();
		const connect = vi.fn().mockResolvedValue(undefined);

		await policy.attempt("w1", connect);
		await policy.attempt("w2", connect);
		expect(connect).toHaveBeenCalledTimes(2);
	});

	it("rethrows a failure and never attempts that wallet again", async () => {
		const policy = createReconnectPolicy();
		const connect = vi.fn().mockRejectedValue(new Error("denied"));

		await expect(policy.attempt("w1", connect)).rejects.toThrow("denied");
		await policy.attempt("w1", connect);
		expect(connect).toHaveBeenCalledTimes(1);
	});

	it("never attempts a settled wallet, and leaves other wallets attemptable", async () => {
		const policy = createReconnectPolicy();
		const connect = vi.fn().mockResolvedValue(undefined);

		policy.settle("w1");
		await policy.attempt("w1", connect);
		await policy.attempt("w2", connect);
		expect(connect.mock.calls).toHaveLength(1);
	});
});

describe("reconnectCandidates$", () => {
	it("emits again only when the remaining candidates change", () => {
		const talisman: WalletId = "polkadot:talisman";
		const subwallet: WalletId = "polkadot:subwallet-js";
		const store = createKheopskitStore({ storage: createMemoryStorage() });
		store.rememberWallet(talisman);
		store.rememberWallet(subwallet);
		const emissions: WalletId[][] = [];
		const sub = reconnectCandidates$(store).subscribe((ids) =>
			emissions.push(ids),
		);

		store.rememberWallet("ethereum:metamask");
		store.forgetWallet("ethereum:metamask");
		store.forgetWallet(talisman);
		sub.unsubscribe();

		expect(emissions).toEqual([[talisman, subwallet], [subwallet]]);
	});
});

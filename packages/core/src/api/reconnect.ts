import type { WalletId } from "../utils/WalletId";
import type { BaseWallet, KheopskitStore } from "./types";

export const reconnect = Symbol.for("kheopskit.reconnect");

export const reconnectWallet = (
	wallet: BaseWallet & { [reconnect]?: () => Promise<void> },
) => wallet[reconnect]?.() ?? wallet.connect();

export class AccessRevoked extends Error {}

export const forgetRevokedWallet = (
	store: KheopskitStore,
	walletId: WalletId,
) => {
	store.forgetWallet(walletId);
	const cached = store.getCachedState();
	if (
		cached.wallets.some((w) => w.id === walletId && w.isConnected) ||
		cached.accounts.some((a) => a.walletId === walletId)
	) {
		store.setCachedState(
			cached.wallets.map((w) =>
				w.id === walletId ? { ...w, isConnected: false } : w,
			),
			cached.accounts.filter((a) => a.walletId !== walletId),
		);
	}
};

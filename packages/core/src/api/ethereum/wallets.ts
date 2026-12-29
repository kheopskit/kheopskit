import { clearCachedObservable } from "../../utils/getCachedObservable";
import { getWalletId } from "../../utils/WalletId";
import { isEip1193UserRejection } from "../errors";
import { createInjectedWallets$ } from "../injectedWallets";
import type { KheopskitStore } from "../store";
import { requestAccountsOnChain } from "./accounts";
import { announcedProviders$, type EIP6963ProviderDetail } from "./eip6963";
import type { EthereumInjectedWallet } from "./types";

// The shared WalletConnect connector is emitted once by core (see
// `getWallets$`), not per platform — so this returns only injected wallets.
export const getEthereumWallets$ = (store: KheopskitStore) =>
	createInjectedWallets$<EIP6963ProviderDetail, EthereumInjectedWallet>(store, {
		sources$: announcedProviders$,
		getWalletId: (pd) => getWalletId("ethereum", pd.info.rdns),
		reconnect: "silent",
		connect: (pd, _, automatic) =>
			requestAccountsOnChain(pd.provider, automatic),
		isAccessRevoked: (error) =>
			(error as { code?: unknown } | null)?.code === 4100,
		isUserRejection: isEip1193UserRejection,
		// Drop the cached account observable so a later reconnect rebuilds it
		// against the current provider, not a stale closure.
		onDisconnected: (walletId) => clearCachedObservable(`accounts:${walletId}`),
		buildWallet: ({
			source: pd,
			walletId,
			status,
			error,
			isConnected,
			connect,
			disconnect,
		}) => ({
			platform: "ethereum",
			type: "injected",
			id: walletId,
			name: pd.info.name,
			icon: pd.info.icon,
			provider: pd.provider,
			status,
			error,
			isConnected,
			sourceId: pd.info.rdns,
			connect,
			disconnect,
		}),
	});

/// <reference types="vite/client" />
import { type EthereumAccount, ethereum } from "@kheopskit/core/ethereum";
import { type PolkadotAccount, polkadot } from "@kheopskit/core/polkadot";
import { type SolanaAccount, solana } from "@kheopskit/core/solana";
import { walletConnect } from "@kheopskit/core/walletconnect";
import { type CreateKheopskitConfig, createKheopskit } from "@kheopskit/react";
import { NETWORKS } from "./chains";

/**
 * Platform plugins enabled in the playground. The tuple type flows through
 * `useWallets<Platforms>()` so account/wallet types stay SDK-precise.
 */
export const platforms = [
	polkadot({ accountTypes: ["sr25519", "ed25519", "ecdsa", "ethereum"] }),
	ethereum(),
	solana({ chain: "solana:mainnet" }),
] as const;

export type Platforms = typeof platforms;
export type WalletAccount = PolkadotAccount | EthereumAccount | SolanaAccount;

export const kheopskitConfig = {
	appName: "Kheopskit Demo",
	autoReconnect: true,
	platforms,
	debug: false,
	storageKey: "kheopskit",
	hydrationGracePeriod: 500,
	hydrationTimeout: 3000,
	walletConnect: import.meta.env.VITE_WALLET_CONNECT_PROJECT_ID
		? walletConnect({
				projectId: import.meta.env.VITE_WALLET_CONNECT_PROJECT_ID,
				metadata: {
					name: "Kheopskit Demo",
					description: "Kheopskit Demo",
					url: typeof window !== "undefined" ? window.location.origin : "",
					icons: [],
				},
				networks: NETWORKS,
			})
		: undefined,
} satisfies CreateKheopskitConfig<Platforms>;

export const { KheopskitProvider, useWallets, useAccounts } = createKheopskit(
	kheopskitConfig,
	{ ssr: true },
);

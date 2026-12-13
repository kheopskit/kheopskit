import * as viemChains from "viem/chains";
import type { PolkadotChainId } from "../getPolkadotApi";

export const polkadot = {
	id: "91b171bb158e2d3848fa23a9f1c25182",
	name: "Polkadot",
	nativeCurrency: { name: "Polkadot", symbol: "DOT", decimals: 10 },
	rpcUrls: {
		default: {
			http: ["https://rpc.ibp.network/polkadot"],
			webSocket: ["wss://rpc.ibp.network/polkadot"],
		},
	},
	blockExplorers: {
		default: {
			name: "Polkadot Explorer",
			url: "https://polkadot.subscan.io/",
		},
	},
	chainNamespace: "polkadot",
	caipNetworkId: "polkadot:91b171bb158e2d3848fa23a9f1c25182",
} as const;

export const polkadotAssetHub = {
	id: "68d56f15f85d3136970ec16946040bc1",
	name: "Polkadot Asset Hub",
	nativeCurrency: { name: "Polkadot", symbol: "DOT", decimals: 10 },
	rpcUrls: {
		default: {
			http: ["https://polkadot-asset-hub-rpc.polkadot.io"],
			webSocket: ["wss://polkadot-asset-hub-rpc.polkadot.io"],
		},
	},
	blockExplorers: {
		default: {
			name: "Polkadot Explorer",
			url: "https://assethub-polkadot.subscan.io/",
		},
	},
	chainNamespace: "polkadot",
	caipNetworkId: "polkadot:68d56f15f85d3136970ec16946040bc1",
} as const;

export const westendAssetHub = {
	id: "67f9723393ef76214df0118c34bbbd3d",
	name: "Westend Asset Hub",
	nativeCurrency: { name: "Westend", symbol: "WND", decimals: 10 },
	rpcUrls: {
		default: {
			http: ["https://westend-asset-hub.polkadot.io"],
			webSocket: ["wss://westend-asset-hub.polkadot.io"],
		},
	},
	blockExplorers: {
		default: {
			name: "Polkadot Explorer",
			url: "https://assethub-westend.subscan.io/",
		},
	},
	chainNamespace: "polkadot",
	caipNetworkId: "polkadot:67f9723393ef76214df0118c34bbbd3d",
} as const;

const viemChainToWalletConnectChain = (chain: viemChains.Chain) => {
	// Don't use structuredClone - viem chains may contain functions that can't be cloned
	return {
		id: chain.id.toString(),
		name: chain.name,
		nativeCurrency: chain.nativeCurrency,
		rpcUrls: chain.rpcUrls,
		rpcUrl: chain.rpcUrls.default.http[0],
		blockExplorers: chain.blockExplorers,
		contracts: chain.contracts,
		chainNamespace: "eip155",
		caipNetworkId: `eip155:${chain.id}`,
	} as const;
};

const solana = {
	id: "5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp",
	name: "Solana",
	chainNamespace: "solana",
	caipNetworkId: "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp",
	blockExplorers: { default: { name: "Solscan", url: "https://solscan.io" } },
} as const;

export const NETWORKS = [
	polkadot,
	polkadotAssetHub,
	westendAssetHub,
	viemChainToWalletConnectChain(viemChains.sepolia),
	viemChainToWalletConnectChain(viemChains.moonbaseAlpha),
	viemChainToWalletConnectChain(viemChains.mainnet),
	viemChainToWalletConnectChain(viemChains.westendAssetHub),
	solana,
] as const;

export const VIEM_CHAINS_BY_ID: Record<number, viemChains.Chain> =
	Object.fromEntries(Object.values(viemChains).map((c) => [c.id, c]));

// maps a chain id to a papi descriptor key
export const CHAIN_ID_TO_DOT_CHAIN_ID: Record<string, PolkadotChainId> = {
	"91b171bb158e2d3848fa23a9f1c25182": "polkadot",
	"68d56f15f85d3136970ec16946040bc1": "polkadotAssetHub",
	"67f9723393ef76214df0118c34bbbd3d": "westendAssetHub",
};

type Network = (typeof NETWORKS)[number];

export const isPolkadotNetwork = (network: Network) =>
	network.chainNamespace === "polkadot";
export const isEthereumNetwork = (network: Network) =>
	network.chainNamespace === "eip155";
export const isSolanaNetwork = (network: Network) =>
	network.chainNamespace === "solana";

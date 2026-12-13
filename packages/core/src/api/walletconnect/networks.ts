import type { NamespaceConfig } from "@walletconnect/universal-provider";
import { KheopskitError } from "../errors";
import type { WalletConnectNetwork, WalletPlatform } from "../types";

export const namespaces = {
	polkadot: "polkadot",
	ethereum: "eip155",
	solana: "solana",
} as const satisfies Record<WalletPlatform, string>;

const methods = {
	polkadot: ["polkadot_signTransaction", "polkadot_signMessage"],
	solana: [
		"solana_signTransaction",
		"solana_signMessage",
		"solana_signAndSendTransaction",
	],
	eip155: [
		"eth_accounts",
		"eth_requestAccounts",
		"eth_sendRawTransaction",
		"eth_sign",
		"eth_signTransaction",
		"eth_signTypedData",
		"eth_signTypedData_v3",
		"eth_signTypedData_v4",
		"eth_sendTransaction",
		"personal_sign",
		"wallet_switchEthereumChain",
		"wallet_addEthereumChain",
		"wallet_getPermissions",
		"wallet_requestPermissions",
		"wallet_registerOnboarding",
		"wallet_watchAsset",
		"wallet_scanQRCode",
		"wallet_getCallsStatus",
		"wallet_showCallsStatus",
		"wallet_sendCalls",
		"wallet_getCapabilities",
		"wallet_grantPermissions",
		"wallet_revokePermissions",
		"wallet_getAssets",
	],
};

const legacySolanaIds: Record<string, string> = {
	"solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp":
		"solana:4sGjMW1sUnHzSxGspuhpqLDx6wiyjNtZ",
	"solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1":
		"solana:8E9rvCKLFQia2Y35HXjjpWzj8weVo44K",
};

export const pairingNamespaces = (
	networks: readonly WalletConnectNetwork[],
) => {
	const result: NamespaceConfig = {};
	if (!networks.length)
		throw new KheopskitError(
			"INVALID_CONFIG",
			"WalletConnect needs at least one network",
		);
	for (const { caipNetworkId, rpcUrl } of networks) {
		const [namespace, ref] = caipNetworkId?.split(":") ?? [];
		if (
			(namespace !== "eip155" &&
				namespace !== "solana" &&
				namespace !== "polkadot") ||
			!ref ||
			!/^[-_a-zA-Z0-9]{1,32}$/.test(ref) ||
			caipNetworkId !== `${namespace}:${ref}` ||
			(namespace === "eip155" && !/^\d+$/.test(ref))
		)
			throw new KheopskitError(
				"INVALID_CONFIG",
				`Invalid WalletConnect network ${caipNetworkId}`,
			);
		result[namespace] ??= {
			chains: [],
			methods: methods[namespace],
			events: ["accountsChanged", "chainChanged"],
			rpcMap: {},
		};
		const entry = result[namespace];
		if (!entry.chains.includes(caipNetworkId)) entry.chains.push(caipNetworkId);
		const legacy = legacySolanaIds[caipNetworkId];
		if (legacy && !entry.chains.includes(legacy)) entry.chains.push(legacy);
		if (rpcUrl && entry.rpcMap) entry.rpcMap[ref] = rpcUrl;
	}
	return result;
};

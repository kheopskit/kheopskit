import { createConfig, http } from "wagmi";
import type { Chain } from "wagmi/chains";
import {
	isEthereumNetwork,
	NETWORKS,
	VIEM_CHAINS_BY_ID,
} from "./config/chains";

const toViemChain = (network: (typeof NETWORKS)[number]): Chain => {
	const viemChain = VIEM_CHAINS_BY_ID[Number(network.id)];
	if (viemChain) return viemChain;
	return { ...(network as unknown as Chain), id: Number(network.id) };
};

const chains = NETWORKS.filter(isEthereumNetwork).map(toViemChain) as [
	Chain,
	...Chain[],
];

const transports = chains.reduce(
	(acc, chain) => {
		acc[chain.id] = http();
		return acc;
	},
	{} as Record<number, ReturnType<typeof http>>,
);

export const wagmiConfig = createConfig({
	chains,
	transports,
});

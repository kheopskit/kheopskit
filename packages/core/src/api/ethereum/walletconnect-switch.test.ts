import { EventEmitter } from "node:events";
import https from "node:https";
import UniversalProvider from "@walletconnect/universal-provider";
import { firstValueFrom, map, shareReplay } from "rxjs";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";
import { clearAllCachedObservables } from "../../utils/getCachedObservable";
import { resolveConfig } from "../config";
import { createKheopskitStore } from "../store";
import { pairingNamespaces } from "../walletconnect/networks";
import { walletConnect } from "../walletconnect/plugin";
import { getEthereumAccounts$ } from "./accounts";
import { ethereum } from "./plugin";

type Namespaces = NonNullable<UniversalProvider["session"]>["namespaces"];
const address = "0x1111111111111111111111111111111111111111";
const mainnet = {
	accounts: [`eip155:1:${address}`],
	methods: ["eth_sendTransaction"],
	events: [],
};
const moonbeam = {
	...mainnet,
	accounts: [...mainnet.accounts, `eip155:1284:${address}`],
};
const networks = [
	{ caipNetworkId: "eip155:1", rpcUrl: "https://mainnet.invalid" },
	{ caipNetworkId: "eip155:1284", rpcUrl: "https://moonbeam.invalid" },
	{ caipNetworkId: "polkadot:dot", rpcUrl: "https://dot.invalid" },
] as const;
const proposal = { optionalNamespaces: pairingNamespaces(networks) };

afterEach(() => {
	vi.restoreAllMocks();
	clearAllCachedObservables();
});

async function pair(namespaces: Namespaces) {
	const storage = new Map<string, unknown>();
	let session: { topic: string; namespaces: Namespaces } | undefined;
	const client = Object.assign(new EventEmitter(), {
		core: {
			projectId: "test",
			storage: {
				getItem: (key: string) => storage.get(key),
				setItem: (key: string, value: unknown) =>
					storage.set(key, structuredClone(value)),
				removeItem: (key: string) => storage.delete(key),
				getKeys: () => [...storage.keys()],
			},
		},
		session: { get: () => session, getAll: () => (session ? [session] : []) },
		pairing: { getAll: () => [] },
		connect: async () => ({
			approval: async () => {
				session = { topic: crypto.randomUUID(), namespaces };
				return session;
			},
		}),
		disconnect: async () => {
			session = undefined;
		},
		request: vi.fn().mockRejectedValue(new Error("Unexpected wallet request")),
	});
	const http = vi.spyOn(https, "request").mockImplementation(() => {
		throw new Error("Unexpected HTTP request");
	});
	onTestFinished(() => {
		expect(http).not.toHaveBeenCalled();
		expect(client.request).not.toHaveBeenCalled();
	});
	const restore = () =>
		UniversalProvider.init({
			client: client as unknown as UniversalProvider["client"],
			disableProviderPing: true,
		});
	const provider = await restore();
	await provider.connect(proposal);
	const update = (next: Namespaces) => {
		if (!session) throw new Error("No session");
		namespaces = next;
		session = { ...session, namespaces };
		client.emit("session_update", {
			topic: session.topic,
			params: { namespaces },
		});
	};

	vi.spyOn(UniversalProvider, "init").mockResolvedValueOnce(provider);
	const wallets = walletConnect({
		projectId: "test",
		metadata: { name: "Test", url: "", description: "", icons: [] },
		networks,
	}).getWallet$({
		store: createKheopskitStore(),
		config: resolveConfig({ platforms: [ethereum()] }),
	});
	const accounts = getEthereumAccounts$(
		wallets.pipe(map((wallet) => (wallet ? [wallet] : []))),
	).pipe(shareReplay({ bufferSize: 1, refCount: true }));
	const subscription = accounts.subscribe();
	onTestFinished(() => subscription.unsubscribe());
	const account = async () => {
		const [current] = await firstValueFrom(accounts);
		if (!current || current.isPlaceholder)
			throw new Error("Expected a live Ethereum account");
		return current;
	};
	return { provider, update, restore, accounts, account };
}

function canSend(provider: UniversalProvider, chain: number) {
	return Object.values(provider.session?.namespaces ?? {}).some(
		({ accounts, methods }) =>
			methods.includes("eth_sendTransaction") &&
			accounts.includes(`eip155:${chain}:${address}`),
	);
}

it("can select a newly granted chain locally when session_update omits chains", async () => {
	const { provider, update, account } = await pair({ eip155: mainnet });
	const initial = await account();
	expect(await initial.client.getChainId()).toBe(1);
	expect(canSend(provider, 1284)).toBe(false);
	update({ eip155: moonbeam });
	expect(canSend(provider, 1284)).toBe(true);
	await expect(initial.client.switchChain({ id: 1284 })).rejects.toThrow(
		"Failed to switch to chain 'eip155:1284'",
	);
	expect(await initial.client.getChainId()).toBe(1);

	expect(canSend(provider, 1284)).toBe(true);
	provider.setDefaultChain("eip155:1284");
	const selected = await account();
	expect(selected.chainId).toBe(1284);
	expect(await selected.client.getChainId()).toBe(1284);
	expect(canSend(provider, 1284)).toBe(true);

	update({ eip155: { ...moonbeam, methods: [] } });
	expect((await account()).chainId).toBe(1284);
	expect(canSend(provider, 1284)).toBe(false);
	update({ eip155: mainnet });
	expect(canSend(provider, 1284)).toBe(false);
});

it("switches directly when session_update includes the new chain in chains", async () => {
	const { provider, update, account } = await pair({ eip155: mainnet });
	const initial = await account();
	expect(await initial.client.getChainId()).toBe(1);
	update({ eip155: { ...moonbeam, chains: ["eip155:1", "eip155:1284"] } });
	expect(canSend(provider, 1284)).toBe(true);
	await initial.client.switchChain({ id: 1284 });
	const selected = await account();
	expect(selected.chainId).toBe(1284);
	expect(await selected.client.getChainId()).toBe(1284);
});

it("needs a new pairing to use Ethereum added to a Polkadot-only session", async () => {
	const polkadot = {
		accounts: ["polkadot:dot:alice"],
		methods: ["polkadot_signMessage"],
		events: [],
	};
	const { provider, update, accounts, account, restore } = await pair({
		polkadot,
	});
	expect(await firstValueFrom(accounts)).toEqual([]);
	update({ polkadot, eip155: mainnet });
	const visible = await account();
	expect(visible.address).toBe(address);
	expect(canSend(provider, 1)).toBe(true);
	await expect(visible.client.getChainId()).rejects.toThrow(
		"Namespace 'eip155' is not configured",
	);

	const restored = await restore();
	const readChain = () =>
		restored.request({ method: "eth_chainId" }, "eip155:1");
	await expect(readChain()).rejects.toThrow(
		"Namespace 'eip155' is not configured",
	);
	await restored.disconnect();
	await restored.connect(proposal);
	expect(await readChain()).toBe(1);
	expect(canSend(restored, 1)).toBe(true);
});

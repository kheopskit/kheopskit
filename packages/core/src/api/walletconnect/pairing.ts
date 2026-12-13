import type UniversalProvider from "@walletconnect/universal-provider";
import type { NamespaceConfig } from "@walletconnect/universal-provider";
import type { BehaviorSubject } from "rxjs";
import type { WalletConnectPairing } from "../types";

type Failure = Extract<WalletConnectPairing, { status: "error" }>["reason"];

const failureReason = (error: unknown): Failure => {
	const { code, message } = (error ?? {}) as {
		code?: number;
		message?: string;
	};
	if (code !== undefined && code >= 5100 && code <= 5104) return "unsupported";
	if (
		code === 4001 ||
		(code !== undefined && code >= 5000 && code <= 5003) ||
		/reject|declin|disapprov/i.test(message ?? "")
	)
		return "rejected";
	if (code === 8000 || /expir/i.test(message ?? "")) return "expired";
	return "unavailable";
};

export const disconnectSession = async (provider: UniversalProvider) => {
	const topic = provider.session?.topic;
	if (!topic) return;
	try {
		await provider.disconnect();
	} catch (error) {
		if (provider.client.session.keys.includes(topic)) throw error;
		if (provider.session?.topic === topic) {
			provider.session = undefined;
			provider.namespaces = undefined;
		}
	}
};

export const createPairing = (
	provider: UniversalProvider,
	optionalNamespaces: NamespaceConfig,
	pairing: BehaviorSubject<WalletConnectPairing | null>,
	accept: () => boolean,
) => {
	const { relayer, pairing: pairings } = provider.client.core;
	let inFlight: Promise<void> | undefined;
	const discard = (link: string) => {
		const topic = link.slice(3).split("@")[0];
		if (!topic) return;
		const proposal = provider.client.proposal
			.getAll()
			.find((item) => item.pairingTopic === topic);
		if (proposal) provider.client.core.expirer.set(proposal.id, 0);
		void pairings.disconnect({ topic }).catch(() => {});
	};
	const start = async () => {
		if (pairing.value && pairing.value.status !== "error") return;
		if (
			pairing.observers?.length <= 1 &&
			(typeof process === "undefined" || process.env.NODE_ENV !== "production")
		)
			console.warn(
				"[kheopskit] Mount <WalletConnectDialog /> or subscribe to pairing$ to display a pairing code.",
			);
		let active = true;
		let uri: string | undefined;
		const finish = (reason?: Failure) => {
			if (!active) return;
			active = false;
			clearTimeout(timer);
			relayer.off("relayer_connect", showCode);
			if (uri && (!provider.session || reason)) discard(uri);
			if (!reason) return pairing.next(null);
			const error: WalletConnectPairing = {
				status: "error",
				reason,
				retry: () => {
					if (pairing.value === error) void start();
				},
				cancel: () => {
					if (pairing.value === error) pairing.next(null);
				},
			};
			pairing.next(error);
		};
		const cancel = () => finish();
		let timer: ReturnType<typeof setTimeout> | undefined;
		const showCode = () => {
			if (!active || !uri) return;
			clearTimeout(timer);
			const expiry = new URLSearchParams(uri.split("?")[1]).get(
				"expiryTimestamp",
			);
			const delay = expiry ? Number(expiry) * 1000 - Date.now() : 300000;
			timer = setTimeout(
				() => finish("expired"),
				Number.isFinite(delay) ? Math.max(0, delay) : 300000,
			);
			pairing.next({ status: "pending", uri, cancel });
		};
		const display = (link: string) => {
			if (!/^wc:[^@]+@2\b/.test(link)) return finish("unavailable");
			if (!active) return discard(link);
			uri = link;
			if (relayer.connected) showCode();
			else relayer.once("relayer_connect", showCode);
		};
		pairing.next({ status: "connecting", cancel });
		if (inFlight) await inFlight;
		if (!active) return;
		timer = setTimeout(() => finish("unavailable"), 20000);
		let release: () => void = () => {};
		inFlight = new Promise<void>((resolve) => {
			release = resolve;
		});
		try {
			if (provider.session) await disconnectSession(provider);
			if (!active) return;
			provider.once("display_uri", display);
			const session = await provider.connect({ optionalNamespaces });
			if (!active || !session || !accept()) {
				if (session && provider.session?.topic === session.topic)
					await disconnectSession(provider);
				return finish("unsupported");
			}
			finish();
		} catch (error) {
			finish(failureReason(error));
		} finally {
			provider.off("display_uri", display);
			inFlight = undefined;
			release();
		}
	};
	return start;
};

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
	if (
		code === 4001 ||
		code === 5000 ||
		/reject|declin|disapprov/i.test(message ?? "")
	)
		return "rejected";
	if (code === 8000 || /expir/i.test(message ?? "")) return "expired";
	return "unavailable";
};

export const createPairing = (
	provider: UniversalProvider,
	optionalNamespaces: NamespaceConfig,
	pairing: BehaviorSubject<WalletConnectPairing | null>,
	hasAccounts: () => boolean,
) => {
	const { relayer, pairing: pairings } = provider.client.core;
	let preparingCode: Promise<void> | undefined;
	const discard = (link: string) => {
		const topic = link.slice(3).split("@")[0];
		if (topic) void pairings.disconnect({ topic }).catch(() => {});
	};
	const start = async () => {
		if (pairing.value && pairing.value.status !== "error") return;
		if (
			pairing.observers.length <= 1 &&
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
			if (uri && !provider.session) discard(uri);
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
		let timer = setTimeout(() => finish("unavailable"), 20000);
		const showCode = () => {
			if (!active || !uri) return;
			clearTimeout(timer);
			const expiry = new URL(uri).searchParams.get("expiryTimestamp");
			const delay = expiry ? Number(expiry) * 1000 - Date.now() : 300000;
			timer = setTimeout(() => finish("expired"), delay);
			pairing.next({ status: "pending", uri, cancel });
		};
		let release: (() => void) | undefined;
		const display = (link: string) => {
			release?.();
			if (!active) return discard(link);
			uri = link;
			if (relayer.connected) showCode();
			else relayer.once("relayer_connect", showCode);
		};
		pairing.next({ status: "connecting", cancel });
		try {
			if (preparingCode) await preparingCode;
			if (!active) return;
			if (provider.session) await provider.disconnect();
			if (!active) return;
			preparingCode = new Promise<void>((resolve) => {
				release = () => {
					preparingCode = undefined;
					release = undefined;
					resolve();
				};
			});
			provider.once("display_uri", display);
			const session = await provider.connect({ optionalNamespaces });
			if (!active || !hasAccounts()) {
				if (session && provider.session?.topic === session.topic)
					await provider.disconnect();
				return finish("unsupported");
			}
			finish();
		} catch (error) {
			finish(failureReason(error));
		} finally {
			release?.();
			provider.off("display_uri", display);
		}
	};
	return start;
};

import type UniversalProvider from "@walletconnect/universal-provider";
import {
	BehaviorSubject,
	catchError,
	defer,
	distinctUntilChanged,
	fromEvent,
	map,
	merge,
	type Observable,
	of,
	shareReplay,
	switchMap,
	tap,
} from "rxjs";
import { clearCachedObservablesByPrefix } from "../../utils/getCachedObservable";
import { WALLET_CONNECT_WALLET_ID } from "../../utils/WalletId";
import { getSessionCaip10s } from "../platformAccounts";
import type {
	WalletConnectMetadata,
	WalletConnectNetwork,
	WalletConnectPairing,
	WalletConnectPlugin,
	WalletConnectWallet,
	WalletPlatform,
} from "../types";
import { namespaces, pairingNamespaces } from "./networks";
import { createPairing, disconnectSession } from "./pairing";

export type WalletConnectOptions = {
	projectId: string;
	metadata: WalletConnectMetadata;
	networks: readonly [WalletConnectNetwork, ...WalletConnectNetwork[]];
};

export const WALLET_CONNECT_ICON =
	"data:image/svg+xml;base64,PHN2ZyBmaWxsPSJub25lIiBoZWlnaHQ9IjQwMCIgdmlld0JveD0iMCAwIDQwMCA0MDAiIHdpZHRoPSI0MDAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyIgeG1sbnM6eGxpbms9Imh0dHA6Ly93d3cudzMub3JnLzE5OTkveGxpbmsiPjxjbGlwUGF0aCBpZD0iYSI+PHBhdGggZD0ibTAgMGg0MDB2NDAwaC00MDB6Ii8+PC9jbGlwUGF0aD48ZyBjbGlwLXBhdGg9InVybCgjYSkiPjxjaXJjbGUgY3g9IjIwMCIgY3k9IjIwMCIgZmlsbD0iIzMzOTZmZiIgcj0iMTk5LjUiIHN0cm9rZT0iIzY2YjFmZiIvPjxwYXRoIGQ9Im0xMjIuNTE5IDE0OC45NjVjNDIuNzkxLTQxLjcyOSAxMTIuMTcxLTQxLjcyOSAxNTQuOTYyIDBsNS4xNSA1LjAyMmMyLjE0IDIuMDg2IDIuMTQgNS40NjkgMCA3LjU1NWwtMTcuNjE3IDE3LjE4Yy0xLjA3IDEuMDQzLTIuODA0IDEuMDQzLTMuODc0IDBsLTcuMDg3LTYuOTExYy0yOS44NTMtMjkuMTExLTc4LjI1My0yOS4xMTEtMTA4LjEwNiAwbC03LjU5IDcuNDAxYy0xLjA3IDEuMDQzLTIuODA0IDEuMDQzLTMuODc0IDBsLTE3LjYxNy0xNy4xOGMtMi4xNC0yLjA4Ni0yLjE0LTUuNDY5IDAtNy41NTV6bTE5MS4zOTcgMzUuNTI5IDE1LjY3OSAxNS4yOWMyLjE0IDIuMDg2IDIuMTQgNS40NjkgMCA3LjU1NWwtNzAuNyA2OC45NDRjLTIuMTM5IDIuMDg3LTUuNjA4IDIuMDg3LTcuNzQ4IDBsLTUwLjE3OC00OC45MzFjLS41MzUtLjUyMi0xLjQwMi0uNTIyLTEuOTM3IDBsLTUwLjE3OCA0OC45MzFjLTIuMTM5IDIuMDg3LTUuNjA4IDIuMDg3LTcuNzQ4IDBsLTcwLjcwMTUtNjguOTQ1Yy0yLjEzOTYtMi4wODYtMi4xMzk2LTUuNDY5IDAtNy41NTVsMTUuNjc5NS0xNS4yOWMyLjEzOTYtMi4wODYgNS42MDg1LTIuMDg2IDcuNzQ4MSAwbDUwLjE3ODkgNDguOTMyYy41MzUuNTIyIDEuNDAyLjUyMiAxLjkzNyAwbDUwLjE3Ny00OC45MzJjMi4xMzktMi4wODcgNS42MDgtMi4wODcgNy43NDggMGw1MC4xNzkgNDguOTMyYy41MzUuNTIyIDEuNDAyLjUyMiAxLjkzNyAwbDUwLjE3OS00OC45MzFjMi4xMzktMi4wODcgNS42MDgtMi4wODcgNy43NDggMHoiIGZpbGw9IiNmZmYiLz48L2c+PC9zdmc+";

export const walletConnect = ({
	projectId,
	metadata,
	networks,
}: WalletConnectOptions): WalletConnectPlugin & {
	readonly pairing$: Observable<WalletConnectPairing | null>;
} => {
	const optionalNamespaces = pairingNamespaces(networks);
	const enabled = (Object.keys(namespaces) as WalletPlatform[]).filter(
		(platform) => optionalNamespaces[namespaces[platform]],
	);
	const pairing = new BehaviorSubject<WalletConnectPairing | null>(null);
	const connectProvider = (provider: UniversalProvider) => {
		let accepted = true;
		const approved = () =>
			enabled.filter(
				(platform) =>
					provider.session &&
					getSessionCaip10s(provider.session, namespaces[platform]).length > 0,
			);
		const start = createPairing(provider, optionalNamespaces, pairing, () => {
			accepted = approved().length > 0;
			return accepted;
		});
		const connect = async () => {
			if (accepted && approved().length) return;
			accepted = false;
			void start();
		};
		const disconnect = async () => {
			pairing.value?.cancel();
			if (accepted) await disconnectSession(provider);
			pairing.next(null);
		};
		const read = (): WalletConnectWallet => {
			const platforms = accepted ? approved() : [];
			const isConnected = platforms.length > 0;
			const peer = isConnected ? provider.session?.peer?.metadata : undefined;
			const connecting = pairing.value && pairing.value.status !== "error";
			return {
				id: WALLET_CONNECT_WALLET_ID,
				type: "walletconnect",
				platforms,
				provider,
				networks,
				name: peer?.name || "WalletConnect",
				icon: peer?.icons?.[0] || WALLET_CONNECT_ICON,
				connect,
				disconnect,
				isConnected,
				status: isConnected
					? "connected"
					: connecting
						? "connecting"
						: "disconnected",
			};
		};
		return defer(() => {
			for (const platform of enabled)
				clearCachedObservablesByPrefix(
					`accounts:${WALLET_CONNECT_WALLET_ID}:${platform}:`,
				);
			let previous: WalletPlatform[] = [];
			return merge(
				fromEvent(provider, "session_update"),
				fromEvent(provider, "session_delete"),
				fromEvent(provider, "disconnect"),
				pairing,
			).pipe(
				map(read),
				distinctUntilChanged(
					(a, b) =>
						a.status === b.status &&
						a.name === b.name &&
						a.icon === b.icon &&
						a.platforms.join() === b.platforms.join(),
				),
				tap((wallet) => {
					for (const platform of previous)
						if (!wallet.platforms.includes(platform))
							clearCachedObservablesByPrefix(
								`accounts:${WALLET_CONNECT_WALLET_ID}:${platform}:`,
							);
					previous = wallet.platforms;
				}),
			);
		});
	};
	const connector$ = defer(async () => {
		const { UniversalProvider } = await import(
			"@walletconnect/universal-provider"
		);
		return connectProvider(
			await UniversalProvider.init({ projectId, metadata }),
		);
	}).pipe(
		catchError((cause: unknown) => {
			console.error(
				"[kheopskit] WalletConnect failed to load. Install @walletconnect/universal-provider or remove config.walletConnect.",
				cause,
			);
			return of(null);
		}),
		shareReplay(1),
	);
	const wallet$ = connector$.pipe(
		switchMap((wallet) => wallet ?? of(null)),
		shareReplay({ refCount: true, bufferSize: 1 }),
	);
	return {
		type: "walletconnect",
		metadata,
		pairing$: pairing.asObservable(),
		getWallet$: () => (typeof window === "undefined" ? of(null) : wallet$),
	};
};

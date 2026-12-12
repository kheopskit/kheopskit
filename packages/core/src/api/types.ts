import type { Observable } from "rxjs";
import type { WalletAccountId } from "../utils";
import type { WalletId } from "../utils/WalletId";
import type { KheopskitError } from "./errors";

export type WalletPlatform = "polkadot" | "ethereum" | "solana";

/**
 * Minimal structural view of a WalletConnect `UniversalProvider`, the subset
 * kheopskit reads. Declared locally so core never depends on
 * `@walletconnect/universal-provider`. The concrete instance comes from
 * `@reown/appkit` at runtime.
 */
export type WalletConnectProvider = {
	session?: {
		topic: string;
		namespaces: Record<string, { accounts?: string[]; methods?: string[] }>;
		peer?: { metadata: { name?: string; icons?: string[] } };
	};
	client: {
		request<T = unknown>(args: {
			topic: string;
			chainId: string;
			request: { method: string; params: unknown };
		}): Promise<T>;
	};
	request(args: { method: string; params?: unknown }): Promise<unknown>;
	on(event: string, listener: (...args: unknown[]) => void): void;
	off(event: string, listener: (...args: unknown[]) => void): void;
};

/**
 * Minimal structural view of the Reown AppKit instance, the subset kheopskit's
 * account factories use. Exposed as the `appKit` escape hatch on AppKit wallets;
 * cast it to `@reown/appkit`'s `AppKit` type for the full API. Declared locally
 * so core never depends on `@reown/appkit`'s types (it's an optional peer).
 */
export type AppKitInstance = {
	getProvider<T = WalletConnectProvider>(namespace: string): T | undefined;
	getAccount(
		namespace: string,
	): { allAccounts: { address: string }[] } | undefined;
	getCaipNetworks(namespace: string): { caipNetworkId?: string }[];
};

export type WalletType = "injected" | "walletconnect";

/**
 * Where a wallet stands with the dapp. `connecting` covers a `connect()` call
 * in flight and an auto-reconnect in flight alike.
 */
export type WalletStatus = "disconnected" | "connecting" | "connected";

export type PolkadotAccountType = "sr25519" | "ed25519" | "ecdsa" | "ethereum";

/** Options accepted by {@link BaseWallet.connect}. */
export type ConnectOptions = {
	/**
	 * Ends this caller's wait for the platform's answer: its promise rejects
	 * with a `KheopskitError` of code `ABORTED`. An abort after the platform
	 * has granted the connect changes nothing. A Polkadot extension counts as
	 * granted only once its account list has been read, and a Solana wallet
	 * whose `standard:connect` answers accounts only once it lists them (or
	 * 2 seconds later). Other callers
	 * sharing the attempt keep waiting. The extension's own prompt may stay
	 * open: nothing can withdraw it from the page. A Polkadot `connect()`
	 * started while that prompt is open waits for it instead of asking again,
	 * and connects with the handle it answers. Once no caller waits any more
	 * and no later `connect()` joined that prompt, kheopskit drops a handle
	 * the platform hands back afterwards without revoking the platform's
	 * grant, and the wallet is neither connected nor remembered. Kheopskit
	 * sets no timeout of its own, because an extension prompt
	 * pends only while the user has not answered it; pass
	 * `AbortSignal.timeout(ms)` to cap the wait.
	 */
	signal?: AbortSignal;
};

/**
 * SDK-free fields common to every wallet, regardless of platform. Platform
 * packages (`@kheopskit/core/<platform>`) extend this with SDK-typed fields
 * (the injected provider/extension/standard-wallet handle).
 */
export type BaseWallet = {
	/** `<platform>:<identifier>`, e.g. `polkadot:talisman`. Stable across reloads. */
	id: WalletId;
	/** The platform whose registry listed the wallet. */
	platform: WalletPlatform;
	/**
	 * `"injected"`, for a browser extension or Wallet Standard wallet. The
	 * WalletConnect connector is the separate {@link WalletConnectWallet}.
	 */
	type: WalletType;
	/** Display name, e.g. `Talisman`. */
	name: string;
	/** Icon URL or data URI. `""` when the wallet exposes none. */
	icon: string;
	/**
	 * `true` for a wallet restored from the cache that kheopskit has not
	 * discovered yet: its SDK handle and `sourceId` are absent and it is never
	 * connected. On `kheopskit$` its `connect()` waits for the live wallet and
	 * connects that one, rejecting with `WALLET_PENDING` if hydration ends first
	 * and `ABORTED` if its `signal` fires, the subscription ends or a later
	 * `disconnect()` cancels the injected wallet's waiting connect. On
	 * `getHydratedSnapshot` it rejects with `WALLET_PENDING`. On `kheopskit$`,
	 * `disconnect()` forgets the wallet and disconnects a discovered extension
	 * even while it is missing from the registry. Set on every wallet of
	 * `kheopskit$` and of the hydrated snapshot; plugins leave it unset.
	 */
	isPlaceholder?: boolean;
	/**
	 * `connecting` while a `connect()` call or an auto-reconnect waits for the
	 * platform, `connected` once the platform granted it, `disconnected`
	 * otherwise. On a reload, a remembered wallet kheopskit will reconnect is
	 * `connecting` from the first frame when the cache recorded it connected,
	 * which the cache does 1 s after the state settles.
	 */
	status: WalletStatus;
	/**
	 * A refused manual `connect()` (`USER_REJECTED`) or a failed connection
	 * attempt (`CONNECT_FAILED`, or `FEATURE_NOT_SUPPORTED`
	 * for a Wallet Standard wallet without `standard:connect`). Cleared when
	 * the next attempt starts or `disconnect()` is called. An aborted attempt
	 * sets nothing.
	 */
	error?: KheopskitError;
	/** `status === "connected"`. */
	isConnected: boolean;
	/**
	 * Connects the wallet.
	 *
	 * - **Shared in flight.** Concurrent calls on one wallet share a single
	 *   platform attempt and the platform is asked once. Each call gets its own
	 *   promise: aborting a caller's `signal` rejects only that caller with code
	 *   `ABORTED`. The attempt itself is abandoned only when every caller that
	 *   passed a signal has aborted and no caller without one joined, when
	 *   `disconnect()` is called, or when the last `kheopskit$` subscriber
	 *   unsubscribes; those reject every remaining caller with `ABORTED`.
	 * - **Idempotent.** On a connected wallet it resolves at once without
	 *   touching the platform, unless a `disconnect()` still waits for the
	 *   platform. It then waits for that disconnect to settle and connects
	 *   again if the wallet ended up disconnected. A later `disconnect()`
	 *   cancels that waiting connect with `ABORTED`.
	 * - **Abortable.** See {@link ConnectOptions.signal}. There is no default
	 *   timeout.
	 * - **Settles with the state.** It resolves only after `kheopskit$` has
	 *   emitted a state in which this wallet has `isConnected: true`, so the
	 *   consumer-visible state already reflects the connect. On platforms that
	 *   list accounts asynchronously (Ethereum `eth_accounts`), the accounts may
	 *   arrive in a later emission. No emission shows a disconnected wallet
	 *   still listing live accounts, or a connected wallet listing the accounts
	 *   of a previous connection. During hydration a wallet's cached
	 *   placeholder accounts stay listed, even while a failed reconnect shows
	 *   it disconnected, until the wallet shows `disconnected` without an
	 *   `error`, as after a `disconnect()`. Another wallet's pending
	 *   `eth_accounts` request never delays them. A `disconnect()` that
	 *   completes while it waits for that state rejects it with `ABORTED`. If
	 *   the platform's disconnect is still pending or refuses, it resolves once
	 *   the state shows the wallet connected (today only Solana has a platform
	 *   disconnect). A `connect()`
	 *   whose wallet disappears before the platform grants it (an extension
	 *   removed, a Wallet Standard wallet unregistered) rejects `ABORTED`;
	 *   granted first, it resolves and the wallet stays remembered. Once the last `kheopskit$`
	 *   subscriber has unsubscribed, a call on a wallet object from that
	 *   subscription rejects with `ABORTED` without asking the platform,
	 *   placeholders included.
	 * - **Typed rejections.** A platform rejection is wrapped in a
	 *   `KheopskitError` carrying the original error as `cause` and the
	 *   `walletId`: `USER_REJECTED` when the user refused the prompt,
	 *   `CONNECT_FAILED` otherwise. A Wallet Standard wallet without
	 *   `standard:connect` rejects with `FEATURE_NOT_SUPPORTED`.
	 */
	connect: (options?: ConnectOptions) => Promise<void>;
	/**
	 * Disconnects the wallet.
	 *
	 * It forgets the wallet at once, whatever its status, so the next load does
	 * not reconnect it. On a disconnected wallet it then clears `error` and
	 * resolves. While a `connect()` waits
	 * for the platform to grant it, it aborts that connect (its promise rejects
	 * with `ABORTED`) and never waits for the extension prompt. Otherwise it
	 * first waits for the platform's disconnect and rejects if that fails, so
	 * callers can surface or retry. It then resolves once `kheopskit$` has
	 * emitted a state in which this wallet has `isConnected: false`, or once a
	 * later `connect()`, the wallet leaving the list or the end of the
	 * subscription makes that emission impossible. Once the last `kheopskit$`
	 * subscriber has unsubscribed, a call on a wallet object from that
	 * subscription rejects with `ABORTED` without asking the platform and
	 * without changing the remembered list, except on a placeholder, whose
	 * `disconnect()` resolves. A `disconnect()` started before that point
	 * settles once the platform has answered: the wallet was
	 * forgotten when it was called, and nothing else is written once the
	 * subscription has ended.
	 */
	disconnect: () => Promise<void>;
};

/**
 * SDK-free fields common to every account, regardless of platform. Platform
 * packages extend this with their SDK-typed signer/client.
 */
export type BaseWalletAccount = {
	/** `<walletId>::<address>`, e.g. `polkadot:talisman::5Grw…`. */
	id: WalletAccountId;
	/**
	 * `true` for an account restored from the cache that the live wallet has
	 * not listed yet: its signing surface is absent. Set on every account of
	 * `kheopskit$` and of the hydrated snapshot; plugins leave it unset.
	 */
	isPlaceholder?: boolean;
	/** The platform of the wallet that lists the account. */
	platform: WalletPlatform;
	/** Base58 (Solana), SS58 (Polkadot) or 0x-hex (Ethereum) address. */
	address: string;
	/**
	 * Friendly account name, when the wallet exposes one: the extension's
	 * account name on Polkadot, the Wallet Standard `label` on Solana. Always
	 * `undefined` on Ethereum.
	 */
	name?: string;
	/** `name` of the wallet that lists the account. */
	walletName: string;
	/** `id` of the wallet that lists the account. */
	walletId: WalletId;
};

type LiveWalletConnectWallet = {
	/** See {@link BaseWallet.isPlaceholder}. */
	isPlaceholder?: false;
	/** `"walletconnect"`, the one connector shared by every platform. */
	id: WalletId;
	/** Narrow with {@link isWalletConnectWallet}. */
	type: "walletconnect";
	/**
	 * Platforms (namespaces) the live session currently carries. Empty until
	 * connected; populated with whatever the wallet approved (e.g. just
	 * `["ethereum"]`, or `["polkadot", "ethereum"]`).
	 */
	platforms: WalletPlatform[];
	/**
	 * Raw Reown AppKit instance, exposed as an escape hatch for advanced use
	 * (custom modal control, reading providers directly). Most consumers should
	 * use `connect`/`disconnect` and the derived accounts instead.
	 */
	appKit: AppKitInstance;
	/** The name AppKit reports for the paired wallet, `"WalletConnect"` when it reports none. */
	name: string;
	/** The icon AppKit reports for the paired wallet, the WalletConnect logo when it reports none. */
	icon: string;
	/**
	 * `connecting` while `connect()` opens the modal, `connected` while a
	 * session is live, `disconnected` otherwise. On a reload with a cached
	 * session it is `connecting` until AppKit restores the session or hydration
	 * ends.
	 */
	status: WalletStatus;
	/** The last `connect()` whose modal failed to open. Cleared by the next call. */
	error?: KheopskitError;
	/** `status === "connected"`. */
	isConnected: boolean;
	/**
	 * Opens the WalletConnect modal and resolves once it is open; `isConnected`
	 * follows when the user approves a session. Unlike injected wallets, this
	 * promise does not wait for the state to show the connector connected, and
	 * `signal` is accepted for signature compatibility only.
	 */
	connect: (options?: ConnectOptions) => Promise<void>;
	/** Ends the live session when there is one; resolves at once otherwise. */
	disconnect: () => Promise<void>;
};

/**
 * The single WalletConnect connector, shared across every platform.
 *
 * Unlike injected wallets, it is **not tied to a platform**: one WalletConnect
 * session spans whichever namespaces the remote wallet approves in a single
 * pairing (a namespace can't be added to a live session afterwards). So there is
 * exactly one of these in `wallets`, discriminated by `type: "walletconnect"`.
 * Its accounts appear in `accounts`, each carrying its own `platform`.
 *
 * A placeholder (see {@link BaseWallet.isPlaceholder}) has no `appKit`.
 */
export type WalletConnectWallet =
	| LiveWalletConnectWallet
	| PlaceholderWallet<LiveWalletConnectWallet, "appKit">;

/**
 * The cached stand-in for a live item `T`: `isPlaceholder: true`, and the
 * fields `K`, which only the live item carries, absent. Platform account and
 * wallet types are `T | Placeholder<T, K>`, so narrow on `isPlaceholder`
 * before reading a field of `K`.
 */
export type Placeholder<T, K extends keyof T> = Omit<T, K | "isPlaceholder"> & {
	/** Restored from the cache and not yet replaced by the live item. */
	isPlaceholder: true;
} & { [P in K]?: undefined };

/** A {@link Placeholder} wallet, which is never connected. */
export type PlaceholderWallet<
	T extends { isConnected: boolean },
	K extends keyof T,
> = Omit<Placeholder<T, K>, "isConnected"> & { isConnected: false };

/** Narrows a wallet to the platform-less {@link WalletConnectWallet}. */
export const isWalletConnectWallet = (
	wallet: BaseWallet | WalletConnectWallet,
): wallet is WalletConnectWallet => wallet.type === "walletconnect";

/**
 * Narrows a wallet to an injected (browser-extension / Wallet Standard) wallet,
 * the complement of {@link isWalletConnectWallet}. `state.wallets` is
 * `(InjectedWallet | WalletConnectWallet)[]`, so use this to recover the
 * injected-only fields when iterating: `platform`, `sourceId`, and the SDK
 * handle (`provider` on Ethereum, `extension` on Polkadot, `wallet` on Solana).
 *
 * @example
 * ```ts
 * for (const wallet of wallets.filter(isInjectedWallet)) {
 *   console.log(wallet.platform, wallet.sourceId); // typed, no WC widening
 * }
 * ```
 */
export const isInjectedWallet = <W extends BaseWallet | WalletConnectWallet>(
	wallet: W,
): wallet is Exclude<W, WalletConnectWallet> => wallet.type === "injected";

/**
 * Dapp metadata shown in the WalletConnect modal. Mirrors WalletConnect's
 * `Metadata`, declared locally so core doesn't depend on
 * `@walletconnect/universal-provider`.
 */
export type WalletConnectMetadata = {
	name: string;
	description: string;
	url: string;
	icons: string[];
};

/**
 * The WalletConnect connector for `config.walletConnect`. Create it with
 * `walletConnect()` from `@kheopskit/core/walletconnect`; that entry is the only
 * one that loads Reown AppKit.
 */
export type WalletConnectPlugin = {
	readonly type: "walletconnect";
	readonly metadata: WalletConnectMetadata;
	getWallet$(ctx: PlatformContext): Observable<WalletConnectWallet | null>;
};

/**
 * Context passed to a platform plugin's `getWallets$`. Carries the shared store
 * and the resolved core config (for WalletConnect / debug).
 */
export type PlatformContext = {
	store: KheopskitStore;
	config: KheopskitConfig;
	/**
	 * Moments to re-read a registry that has no announce event. Emits at
	 * subscribe and on a tail restarted at window `load`, and completes after
	 * the last read. {@link KheopskitState.isDiscovering} turns `false` on the
	 * first wallet list after that and after a WalletConnect connector loads.
	 */
	registryReads$?: Observable<void>;
};

/**
 * A platform plugin. Created by the per-platform factories exported from
 * `@kheopskit/core/polkadot`, `/ethereum`, `/solana`. Core iterates plugins
 * generically and never imports a platform SDK itself.
 *
 * @typeParam TPlatform - the platform discriminant
 * @typeParam TWallet - the platform's wallet type (extends {@link BaseWallet})
 * @typeParam TAccount - the platform's account type (extends {@link BaseWalletAccount})
 */
export type KheopskitPlatform<
	TPlatform extends WalletPlatform = WalletPlatform,
	TWallet extends BaseWallet = BaseWallet,
	TAccount extends BaseWalletAccount = BaseWalletAccount,
> = {
	readonly platform: TPlatform;
	// Declared as methods (not arrow properties) so parameters are checked
	// bivariantly — this lets a specific `KheopskitPlatform<"polkadot", …>` be
	// assigned to the base `KheopskitPlatform` despite the contravariant
	// `wallets$` parameter.
	getWallets$(ctx: PlatformContext): Observable<TWallet[]>;
	// Receives this platform's (injected) wallets plus the shared, platform-less
	// WalletConnect connector — the plugin derives its injected accounts and, if
	// the WC session carries its namespace, its WalletConnect accounts.
	getAccounts$(
		wallets$: Observable<(TWallet | WalletConnectWallet)[]>,
	): Observable<TAccount[]>;
	/**
	 * Optional hydration filter. Cached accounts for which this returns false are
	 * dropped during SSR hydration (Polkadot uses it to honour `accountTypes`).
	 */
	acceptsCachedAccount?(cached: CachedAccount): boolean;
};

type ElementOf<T> = T extends readonly (infer E)[] ? E : never;

/** The account type produced by a plugin (inferred from its `getAccounts$`). */
export type AccountOf<T> = T extends {
	getAccounts$: (wallets$: never) => Observable<infer R>;
}
	? ElementOf<R>
	: never;

/** The wallet type produced by a plugin (inferred from its `getWallets$`). */
export type WalletOf<T> = T extends {
	getWallets$: (ctx: never) => Observable<infer R>;
}
	? ElementOf<R>
	: never;

export type KheopskitConfig<
	P extends readonly KheopskitPlatform[] = readonly KheopskitPlatform[],
> = {
	/**
	 * Which remembered injected wallets kheopskit reconnects after a reload.
	 *
	 * A wallet is remembered on every successful `connect()` and forgotten on
	 * `disconnect()`, whatever this option says; the list is the store's
	 * `remembered`. `true` reconnects every remembered injected wallet, `false`
	 * none, and a function is asked for each cached connected injected wallet
	 * on the first frame, then for each remembered one with its live object
	 * before the attempt. The function must be synchronous and pure. It runs on
	 * the server and on the client for the same input and both must agree, or
	 * the markup diverges. It receives the {@link BaseWallet} fields only, so
	 * key on `id`.
	 *
	 * The WalletConnect row is not governed by this option: AppKit restores its
	 * own session on load, and the row hydrates `connecting` while it does.
	 *
	 * Ethereum reads `eth_accounts` and Solana requests a silent connection.
	 * A Solana wallet that ignores this option or a Polkadot extension that
	 * requires authorisation can still prompt. A built-in wallet that reports
	 * no accounts or denies access is forgotten and shows disconnected with
	 * no error or cached accounts. Other failures keep it remembered.
	 *
	 * A manual `connect()` or `disconnect()` on a remembered wallet ends its
	 * automatic reconnect for the session. A `disconnect()` forgets the wallet
	 * whatever its status, so one made while the automatic reconnect still
	 * waits for the extension aborts it, and the next load does not reconnect it.
	 * Automatic reconnect also ends when the wallet disappears mid-attempt; the
	 * wallet stays remembered for the next load.
	 *
	 * A cached connected wallet this accepts shows `status: "connecting"` from
	 * the first frame until its attempt settles. A wallet this rejects shows
	 * `disconnected` from the first frame, without its cached accounts, so
	 * nothing flashes from connected to disconnected.
	 *
	 * @default true
	 */
	autoReconnect: boolean | ((wallet: BaseWallet) => boolean);
	/**
	 * Platform plugins to enable, e.g. `[polkadot(), solana({ chain })]`.
	 * Import factories from `@kheopskit/core/<platform>`.
	 *
	 * Cached wallets and accounts of a platform missing here are omitted from
	 * the first emission on, and its remembered wallets are not reconnected.
	 * They stay remembered, so adding the platform back makes them eligible
	 * for reconnect under `autoReconnect` again. The cached WalletConnect row
	 * likewise requires `walletConnect`.
	 */
	platforms: P;
	/** Create with `walletConnect()` from `@kheopskit/core/walletconnect`. */
	walletConnect?: WalletConnectPlugin;
	/**
	 * Dapp name sent to Polkadot injected extensions on connect. Some
	 * extensions (e.g. polkadot.js) warn about a suspicious origin when it's
	 * empty.
	 *
	 * @default walletConnect.metadata.name, then window.location.hostname
	 */
	appName?: string;
	/**
	 * Logs the resolved config, every state emission and the hydration and
	 * persistence steps with `console.debug`.
	 *
	 * @default false
	 */
	debug: boolean;
	/**
	 * Custom storage key for persisting wallet connection state.
	 * Useful when running multiple kheopskit instances on the same domain
	 * to prevent state conflicts between different dapps.
	 *
	 * @default "kheopskit"
	 */
	storageKey: string;
	/**
	 * Minimum time in milliseconds the cached placeholders are shown after a
	 * reload, so the wallet list does not flash while extensions inject and
	 * remembered wallets reconnect. Hydration goes on past it until the rule
	 * documented on {@link KheopskitConfig.hydrationTimeout} ends it, and that
	 * timeout wins over a longer grace period. The old cap of six times this
	 * value is gone, so an app that raises it sets `hydrationTimeout` as well.
	 *
	 * `0` disables placeholders: `isHydrating` is `false` from the first
	 * emission.
	 *
	 * @default 500
	 */
	hydrationGracePeriod: number;
	/**
	 * Upper bound in milliseconds on {@link KheopskitState.isHydrating}.
	 *
	 * `isHydrating` turns `false` once `hydrationGracePeriod` has elapsed and
	 * every cached wallet has settled. A cached wallet missing from the
	 * discovered wallets settles when discovery ends
	 * ({@link KheopskitState.isDiscovering} is `false`). A discovered one
	 * settles at once unless it hydrated as `connecting`. Then it settles when
	 * connected once its account list has been read (an empty list counts) or
	 * connected with no cached accounts, disconnected with `error` set, or
	 * disconnected and not remembered (a wallet remembered after hydration
	 * began does not count). At
	 * `hydrationTimeout` hydration ends whatever is pending, and a wallet whose
	 * reconnect is still pending stays `connecting`.
	 *
	 * - When every cached wallet is discovered and settled, hydration ends at
	 *   the grace period, without waiting for `load`. A cached wallet that has
	 *   not appeared holds hydration until discovery ends (1100 ms after `load`
	 *   or after subscribe, whichever is later, or later while a WalletConnect
	 *   connector loads), or until `hydrationTimeout`.
	 * - A built-in wallet that returns no accounts on reload settles as
	 *   disconnected. Its cached accounts disappear in that same update.
	 * - A failed reconnect ends that wallet's wait.
	 * - A prompt the extension opens for a revoked site holds hydration until
	 *   the user answers or `hydrationTimeout` elapses.
	 *
	 * @default 3000
	 */
	hydrationTimeout: number;
};

/**
 * The current kheopskit state.
 *
 * @remarks
 * While {@link KheopskitState.isHydrating} is `true`, `wallets` and `accounts`
 * may contain placeholders restored from the cache, flagged
 * `isPlaceholder: true`. Each platform type is a union on that flag: a
 * placeholder lacks the SDK handles (`account.txCreator` or `polkadotSigner`
 * on Polkadot, `account.client` on Ethereum, `account.signer` / `getSigner` on
 * Solana, `wallet.extension` / `provider` / `wallet` and `sourceId`). Reading
 * one without narrowing yields a possibly-`undefined` value, so the compiler
 * rejects using it as present until you narrow:
 *
 * ```ts
 * if (account.isPlaceholder) return;
 * account.txCreator; // TxCreator
 * ```
 *
 * A placeholder wallet's `connect()` waits for the live wallet and connects
 * it, rejecting with `WALLET_PENDING` if hydration ends first. No item is a
 * placeholder once `isHydrating` is `false`.
 *
 * The plain, serializable platform data that is persisted in the cache IS
 * restored on the placeholders (Ethereum `chainId`, Polkadot key `type`), so it
 * renders immediately on reload without flashing. Solana `chains` is not
 * cached: a placeholder account's is empty.
 */
export type KheopskitState<
	P extends readonly KheopskitPlatform[] = readonly KheopskitPlatform[],
> = {
	/**
	 * Every discovered wallet, connected or not, then the WalletConnect
	 * connector once AppKit has loaded, when `config.walletConnect` is set.
	 * While `isHydrating` is `true`, also the cached placeholders. Sorted by
	 * platform (Polkadot, Ethereum, Solana, WalletConnect), then Talisman
	 * first, then by name.
	 */
	wallets: (WalletOf<P[number]> | WalletConnectWallet)[];
	/**
	 * The accounts of every connected wallet. While `isHydrating` is `true`,
	 * also the cached placeholders of every wallet that has no live account
	 * yet and does not show `disconnected` without an `error`. Grouped by platform, then by wallet (Talisman first, then by wallet
	 * name); inside a wallet, in the order the wallet lists them.
	 */
	accounts: AccountOf<P[number]>[];
	/** The resolved config, with every default filled in. */
	config: KheopskitConfig<P>;
	/**
	 * Whether the state is still being hydrated from cache.
	 *
	 * During hydration, cached wallets/accounts may be displayed before the
	 * actual wallet extensions have injected. See the type-level remarks: those
	 * are flagged `isPlaceholder: true` and carry no SDK handle.
	 */
	isHydrating: boolean;
	/**
	 * Whether wallet discovery may still be incomplete.
	 *
	 * `true` until the Polkadot registry (`window.injectedWeb3`) read window
	 * ends, 1100 ms after `load` or after subscribe, whichever is later. With
	 * `config.walletConnect`, it also waits for the connector to load. The
	 * emission that turns it `false` lists every Polkadot extension injected
	 * before the last read. A wallet that injects later is not listed until
	 * the next subscription. Always `true` on the server.
	 *
	 * Ethereum (EIP-6963) and Solana (Wallet Standard) registries are
	 * event-driven and need no re-read.
	 */
	isDiscovering: boolean;
};

/** Shape of the persisted store data (localStorage, or cookies in compact form). */
export type KheopskitStoreData = {
	/** Wallets the user connected and has not disconnected */
	remembered?: WalletId[];
	/** Cached wallet state for SSR hydration to prevent UI flash */
	cachedWallets?: CachedWallet[];
	/** Cached account state for SSR hydration to prevent UI flash */
	cachedAccounts?: CachedAccount[];
};

/**
 * The persisted settings store shared between core and framework bindings.
 * Declared structurally here (implemented by `createKheopskitStore`) so modules
 * can depend on the interface without importing the implementation.
 */
export type KheopskitStore = {
	observable: Observable<KheopskitStoreData>;
	rememberWallet: (walletId: WalletId) => void;
	forgetWallet: (walletId: WalletId) => void;
	getCachedState: () => { wallets: CachedWallet[]; accounts: CachedAccount[] };
	setCachedState: (wallets: CachedWallet[], accounts: CachedAccount[]) => void;
	/** Stops cross-tab storage sync and completes `observable`. */
	destroy: () => void;
};

/**
 * Serializable wallet data for SSR hydration cache.
 * Contains only the data needed to render wallet UI without flash.
 * Note: icon is NOT stored to save cookie space - it's looked up at hydration time.
 */
export type CachedWallet = {
	id: WalletId;
	/** Absent for the platform-less WalletConnect connector. */
	platform?: WalletPlatform;
	type: WalletType;
	name: string;
	isConnected: boolean;
};

/**
 * Serializable account data for SSR hydration cache.
 * Contains only the data needed to render account UI without flash.
 */
export type CachedAccount = {
	id: string;
	platform: WalletPlatform;
	address: string;
	name?: string;
	/** Cached chain ID for Ethereum accounts. */
	chainId?: number;
	/** Cached key type for Polkadot accounts. */
	polkadotAccountType?: PolkadotAccountType;
	walletId: WalletId;
	walletName: string;
};

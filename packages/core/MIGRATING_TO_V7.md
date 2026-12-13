# Upgrading from v6 to v7

For React apps using WalletConnect, mount one `<WalletConnectDialog />` inside
`<KheopskitProvider>` or supply your own pairing UI. Start at the app root
unless you [pair from a modal drawer](#pair-from-a-modal-drawer).
Apps using browser extensions alone need no changes.

## Replace AppKit

Keep your existing WalletConnect project ID and metadata. If no other feature
uses AppKit, remove it. Install the optional provider in each app using
WalletConnect.

```sh
pnpm remove @reown/appkit
pnpm add @walletconnect/universal-provider@^2.26.1
```

Replace AppKit network definitions with a nonempty list of CAIP-2 network IDs.
Supply `rpcUrl` for custom Ethereum RPCs. An old network object can have a
compatible `caipNetworkId`, but its nested `rpcUrls` will be ignored.

```tsx
import { walletConnect } from "@kheopskit/core/walletconnect";
import { ethereum } from "@kheopskit/core/ethereum";
import { createKheopskit } from "@kheopskit/react";
import { WalletConnectDialog } from "@kheopskit/react/walletconnect";

const connector = walletConnect({
  projectId,
  metadata,
  networks: [{ caipNetworkId: "eip155:1", rpcUrl: "https://ethereum-rpc.publicnode.com" }],
});

const { KheopskitProvider, useWallet } = createKheopskit({
  platforms: [ethereum()],
  walletConnect: connector,
});

export function App() {
  return (
    <KheopskitProvider>
      <WalletConnectDialog />
      <WalletList />
    </KheopskitProvider>
  );
}
```

Use one connector per app. The provider restores sessions on reload.
Disconnect before pairing with a different wallet.

The connected row uses the wallet’s own name and icon. Use `WALLET_CONNECT_ICON`
from `@kheopskit/core/walletconnect` as a fallback for cached or broken icons.

## Switch Ethereum networks

Replace `AppKit.switchNetwork(network)` with `account.client.switchChain({ id })`,
where `id` is a number (e.g. `1` for `eip155:1`). The wallet can approve a
subset of the requested networks and methods. Switching doesn’t grant access.

Before sending, find the exact `eip155:<chain ID>:<address>` and
`eth_sendTransaction` in the **same** session namespace, even on the current
chain. For other actions, check the method you need, such as `personal_sign`.

Permissions can change while the wallet and visible accounts stay the same.
Use the `useWallet` hook above to find the account’s wallet and subscribe to
`session_update`. React calls the cleanup function when the provider changes
or the component unmounts.

```tsx
import type { EthereumAccount } from "@kheopskit/core/ethereum";
import { useCallback, useSyncExternalStore } from "react";

function SwitchNetwork({ account, id }: { account: EthereumAccount; id: number }) {
  const wallet = useWallet(account.walletId);
  const provider = wallet?.type === "walletconnect" && wallet.isConnected
    ? wallet.provider
    : undefined;
  const subscribe = useCallback((refresh: () => void) => {
    provider?.on("session_update", refresh);
    return () => provider?.off("session_update", refresh);
  }, [provider]);

  const target = `eip155:${id}:${account.address.toLowerCase()}`;
  const canSend = () =>
    Object.values(provider?.session?.namespaces ?? {}).some(({ accounts, methods }) =>
      methods?.includes("eth_sendTransaction") &&
      accounts?.some(value => value.toLowerCase() === target)
    );
  const approved = useSyncExternalStore(subscribe, canSend, () => false);

  if (account.isPlaceholder || !provider) return null;
  if (!approved) return <p>Disconnect and reconnect to approve this account on chain {id}.</p>;
  if (account.chainId === id) return null;
  const switchNetwork = () => account.client.switchChain({ id }).catch(showError);
  return <button type="button" onClick={switchNetwork}>Switch network</button>;
}
```

Use your own error handler for `showError`. Before sending, wait for the
updated account on the target chain and recheck approval.

## Pair from a modal drawer

A drawer can trap focus inside its content, mark the rest of the app
`aria-hidden` and close on Escape. This can make a root dialog inaccessible
or dismiss both layers at once. If pairing starts in the drawer, **move**
the dialog into its content and keep the drawer mounted throughout pairing.

```tsx
<WalletConnectDialog className="wallet-pairing" />
```

In the drawer’s existing Escape handler, leave Escape to the native dialog
while it is open. Check the dialog itself because **Try again** removes the
focused button and focus can land on `document.body`.

```ts
function onDrawerKeyDown(event: KeyboardEvent) {
  if (event.key !== "Escape") return;
  if (document.querySelector("dialog.wallet-pairing[open]")) return;
  closeDrawer();
}
```

If your drawer library handles Escape, veto just its close request. Calling
`preventDefault()` on the key event can also block the browser’s native
`cancel` event, which the dialog uses to cancel pairing.

## Custom pairing UI

With core alone, subscribe to `connector.pairing$` before calling
`wallet.connect()`. The call starts a pairing. Read `wallet.isConnected`
to know when approval has arrived.

- `null` closes the UI.
- `connecting` waits for the relay.
- `pending` provides `uri` for a QR code, a copy button or a mobile link.
  Keep this short-lived pairing link private.
- `error` provides a reason and a `retry()` action. Reasons are `expired`,
  `rejected`, `unsupported` and `unavailable`.

Call `cancel()` when the user dismisses the pairing UI. Unsubscribe on teardown.
Some mobile wallets do not handle a bare `wc:` link. The React dialog also
offers **Copy link** so users can paste it into their wallet.

## Other API changes

- Read `wallet.provider.session` on a live WalletConnect wallet in place of
  `wallet.appKit.getProvider(namespace)?.session`. The provider is shared
  across platforms. Narrow out `isPlaceholder` first.
- `AppKitInstance`, `appKitOptions`, `themeMode`, `themeVariables` and
  `resetAppKitCache` are removed. Style the dialog with `className` and
  `--kk-wc-background`, `--kk-wc-text` and `--kk-wc-accent`.
- Apps that use AppKit's wallet explorer, social login or on-ramp need to
  configure those features separately.

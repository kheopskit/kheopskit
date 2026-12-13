# Upgrading from v6 to v7

React apps using WalletConnect must mount `<WalletConnectDialog />` once at the app root
inside `<KheopskitProvider>` or supply their own pairing UI. Apps using browser
extensions alone need no changes.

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

const { KheopskitProvider } = createKheopskit({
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

Use one connector per app. A single pairing asks for the configured networks,
and the wallet can approve a subset. The provider restores sessions on reload.
Disconnect before switching wallets or changing approved networks.

The connected row uses the wallet’s own name and icon. Use `WALLET_CONNECT_ICON`
from `@kheopskit/core/walletconnect` as a fallback for cached or broken icons.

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

# Wallet discovery

When the playground loads, the Wallets table lists every wallet that Kheopskit discovers: Polkadot extensions (`window.injectedWeb3`), Ethereum wallets (EIP-6963), Solana wallets (Wallet Standard), and, when the app has a WalletConnect project ID, one WalletConnect row. Each row shows the platform, the icon and name, an account count, and a `Connect` button.

## Sub-features

- `discovery-polkadot` lists each `injectedWeb3` extension under platform `polkadot`.
- `discovery-ethereum` lists each EIP-6963 provider under platform `ethereum`, with its announced name and icon.
- `discovery-solana` lists each Wallet Standard wallet under platform `solana`.
- `discovery-walletconnect` shows a single `WalletConnect` row with platform `—` when a project ID is configured.
- `discovery-count` shows `0` accounts for every wallet that is not connected.
- `discovery-settled` shows `Looking for wallets…` above the table until the last registry read, 1100 ms after `load` or after subscribe, whichever is later (later while a WalletConnect connector loads), then hides it. A Polkadot extension that injects before `load` but after the subscribe reads (0 to 1100 ms) is listed within a few frames of `load`, without a reload.

## How to get to it (user POV)

- Open the playground root `/`. The `Wallets` card ("Connect a mobile wallet or browser extension") is the first block.

## Driving it with run.sh

Preconditions:

- A fresh context with the mock wallets injected. The `test` fixture does this.

- **Load.** Run `await page.goto("/")`. The heading `/Kheopskit Playground/` and the text `Connect a mobile wallet or browser extension` are visible.
- **Polkadot row.** Run `walletsTable(page).getByRole("row", { name: /mock-polkadot-wallet/ })`. The row is visible, contains `polkadot`, and has a `Connect` button.
- **Ethereum row.** Use the row name `/Mock Ethereum Wallet/`. The row contains `ethereum` and a blue icon.
- **Solana row.** Use the row name `/Mock Solana Wallet/`. The row contains `solana` and a purple icon.
- **Settled.** Wait for `page.getByText("Looking for wallets…")` to be hidden. The WalletConnect row joins after the injected rows, once Universal Provider loads.
- **WalletConnect row.** Use the row name `/WalletConnect/`. When `walletConnectConfigured` is `true`, its first cell is `—`. Otherwise the row count is `0`.
- **Counts.** Every row has a cell with exact text `0`: `row.getByRole("cell", { name: "0", exact: true })`.
- **Proof.** After the settled step, run `snap(page, testInfo, "01-discovered")`. The ARIA snapshot lists three rows, four with a WalletConnect project ID.

## Driving `discovery-settled`

`e2e/tests/discovery-at-load.spec.ts` drives it on every app:

```bash
.claude/skills/verify/scripts/run.sh vite-react e2e/tests/discovery-at-load.spec.ts
```

- **Race.** The init script `e2e/mocks/late-wallet.js` injects `late-mock-wallet` 1500 ms after kheopskit's first `injectedWeb3` read, and inserts an image at `DOMContentLoaded`. The spec holds that image until the injection has happened, so `load` always fires after it. The injection is timed from that first read, not from `DOMContentLoaded`, because nextjs-react and tanstack-start subscribe 200 to 350 ms after `DOMContentLoaded`, which leaves too little margin past the 1100 ms poll.
- **Expected end state.** With no WalletConnect project ID (as in e2e), `Looking for wallets…` is visible until the last registry read, 1100 ms after `load`, and hidden after. The `late-mock-wallet` row appears no later than 300 ms after `load`.
- **Proof.** The spec attaches `discovery-timestamps.json` (registry reads, injection, `load`, first row frame, status shown and hidden) and logs the `load`-to-row delay.

## Gotchas

- `Looking for wallets…` is still visible when a default `page.goto` returns, because discovery ends 1100 ms after `load`. To see the page before `load`, navigate with `{ waitUntil: "commit" }`.
- The Polkadot mock has no icon. Its row name is the extension key `mock-polkadot-wallet`, not a display name.
- On the real-wallet path, the list reflects the extensions installed in the user's Chrome. Assert only on wallets you know are there.
- Clicking `Connect` on the WalletConnect row opens the pairing dialog. A mobile wallet can scan the QR code or open the link directly on a touch device.

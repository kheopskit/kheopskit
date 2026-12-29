# kheopskit

## 7.3.0

### Minor Changes

- [#277](https://github.com/kheopskit/kheopskit/pull/277) [`761f01c`](https://github.com/kheopskit/kheopskit/commit/761f01cea3430c32f5bd019f96540978183303a1) Thanks [@0xKheops](https://github.com/0xKheops)! - Ethereum wallets no longer need `mipd`. KheopsKit now discovers them itself, so `viem` is the only package to add for Ethereum. After upgrading, uninstall `mipd` if your app doesn't use it directly.

### Patch Changes

- Updated dependencies [[`761f01c`](https://github.com/kheopskit/kheopskit/commit/761f01cea3430c32f5bd019f96540978183303a1)]:
  - @kheopskit/core@7.3.0
  - @kheopskit/react@7.3.0

## 7.2.0

### Minor Changes

- [#272](https://github.com/kheopskit/kheopskit/pull/272) [`1d029ad`](https://github.com/kheopskit/kheopskit/commit/1d029ad7b6f0c3ee71cf68f300a2b03b591d001f) Thanks [@0xKheops](https://github.com/0xKheops)! - Style individual parts of `WalletConnectDialog` with `classNames`, target pairing states with `data-state`, and set the Open wallet text color with `--kk-wc-accent-foreground`.

### Patch Changes

- Updated dependencies [[`1d029ad`](https://github.com/kheopskit/kheopskit/commit/1d029ad7b6f0c3ee71cf68f300a2b03b591d001f)]:
  - @kheopskit/core@7.2.0
  - @kheopskit/react@7.2.0

## 7.1.0

### Minor Changes

- [#270](https://github.com/kheopskit/kheopskit/pull/270) [`08bad11`](https://github.com/kheopskit/kheopskit/commit/08bad1114547c5f24a2e397d43cef4ae9427e434) Thanks [@0xKheops](https://github.com/0xKheops)! - Use `<WalletConnectDialog cancelOnUnmount />` to cancel an unfinished pairing when the dialog unmounts. By default, pairing continues.

### Patch Changes

- [#268](https://github.com/kheopskit/kheopskit/pull/268) [`23e562d`](https://github.com/kheopskit/kheopskit/commit/23e562da51e80f8c3d285d5e67f6c5275ea3fa64) Thanks [@0xKheops](https://github.com/0xKheops)! - The v7 migration guide explains how to detect WalletConnect approval and cancellation after a custom pairing screen closes.

- [#261](https://github.com/kheopskit/kheopskit/pull/261) [`1e9ed7f`](https://github.com/kheopskit/kheopskit/commit/1e9ed7f276bf5477d2e2d5ba6c942ba5a8931869) Thanks [@0xKheops](https://github.com/0xKheops)! - `@kheopskit/core` no longer depends on `lodash-es`.

- [#271](https://github.com/kheopskit/kheopskit/pull/271) [`5e89a4d`](https://github.com/kheopskit/kheopskit/commit/5e89a4df393893379c09bccb28b240658f97def9) Thanks [@0xKheops](https://github.com/0xKheops)! - Keep WalletConnect pairing active when dragging or selecting text across the dialog edge. A backdrop click now dismisses the dialog only when it starts and ends on the backdrop.

- [#266](https://github.com/kheopskit/kheopskit/pull/266) [`a5b7dfe`](https://github.com/kheopskit/kheopskit/commit/a5b7dfe46ea9de8ed763af6a00b9890e47d51563) Thanks [@0xKheops](https://github.com/0xKheops)! - The v7 migration guide explains how to recover when WalletConnect can’t switch to a newly approved network or use a newly added platform.

- [#267](https://github.com/kheopskit/kheopskit/pull/267) [`be79bcd`](https://github.com/kheopskit/kheopskit/commit/be79bcde0afaf4f8c39497b7e18a71db5c61e0d5) Thanks [@0xKheops](https://github.com/0xKheops)! - Keep Ethereum signing requests on the approved WalletConnect session after permissions change. Keep the account subscription open while signing. After switching networks or sessions, use the refreshed account client. Stale clients reject signing requests with error 4100.
- Updated dependencies [[`23e562d`](https://github.com/kheopskit/kheopskit/commit/23e562da51e80f8c3d285d5e67f6c5275ea3fa64), [`1e9ed7f`](https://github.com/kheopskit/kheopskit/commit/1e9ed7f276bf5477d2e2d5ba6c942ba5a8931869), [`08bad11`](https://github.com/kheopskit/kheopskit/commit/08bad1114547c5f24a2e397d43cef4ae9427e434), [`5e89a4d`](https://github.com/kheopskit/kheopskit/commit/5e89a4df393893379c09bccb28b240658f97def9), [`a5b7dfe`](https://github.com/kheopskit/kheopskit/commit/a5b7dfe46ea9de8ed763af6a00b9890e47d51563), [`be79bcd`](https://github.com/kheopskit/kheopskit/commit/be79bcde0afaf4f8c39497b7e18a71db5c61e0d5)]:
  - @kheopskit/core@7.1.0
  - @kheopskit/react@7.1.0

## 7.0.2

### Patch Changes

- [#259](https://github.com/kheopskit/kheopskit/pull/259) [`ac70564`](https://github.com/kheopskit/kheopskit/commit/ac70564beba0bf16645bb8a2dae991c16f033d33) Thanks [@0xKheops](https://github.com/0xKheops)! - Bump `@noble/hashes` to 2.5.0 and `@scure/base` to 2.5.1.
- Updated dependencies [[`ac70564`](https://github.com/kheopskit/kheopskit/commit/ac70564beba0bf16645bb8a2dae991c16f033d33)]:
  - @kheopskit/core@7.0.2
  - @kheopskit/react@7.0.2

## 7.0.1

### Patch Changes

- [#258](https://github.com/kheopskit/kheopskit/pull/258) [`f702fc7`](https://github.com/kheopskit/kheopskit/commit/f702fc744d6536f35bbc9f71f46aed43f86a046f) Thanks [@0xKheops](https://github.com/0xKheops)! - Focus the WalletConnect title when the dialog opens so Safari only highlights Close when you navigate to it.

- [#256](https://github.com/kheopskit/kheopskit/pull/256) [`3c925a3`](https://github.com/kheopskit/kheopskit/commit/3c925a32e773746c85ef6994fc0695e99d60ab53) Thanks [@0xKheops](https://github.com/0xKheops)! - The v7 migration guide now shows how to switch Ethereum networks, track WalletConnect permissions and pair from a modal drawer.
- Updated dependencies [[`f702fc7`](https://github.com/kheopskit/kheopskit/commit/f702fc744d6536f35bbc9f71f46aed43f86a046f), [`3c925a3`](https://github.com/kheopskit/kheopskit/commit/3c925a32e773746c85ef6994fc0695e99d60ab53)]:
  - @kheopskit/core@7.0.1
  - @kheopskit/react@7.0.1

## 7.0.0

### Major Changes

- [#253](https://github.com/kheopskit/kheopskit/pull/253) [`48fe7ce`](https://github.com/kheopskit/kheopskit/commit/48fe7ceae46b95fcdacad00199b64d6c4067965d) Thanks [@0xKheops](https://github.com/0xKheops)! - WalletConnect now uses Universal Provider. Install `@walletconnect/universal-provider`, pass CAIP-2 networks and mount `WalletConnectDialog` or handle pairing yourself. See `packages/core/MIGRATING_TO_V7.md` for the replacement APIs.

### Patch Changes

- [#255](https://github.com/kheopskit/kheopskit/pull/255) [`18ff7c3`](https://github.com/kheopskit/kheopskit/commit/18ff7c31b20452e79b7d30d90ef344f0da8f344a) Thanks [@0xKheops](https://github.com/0xKheops)! - The setup guides now link to the [WalletConnect Dashboard](https://dashboard.walletconnect.com) to get a project ID.
- Updated dependencies [[`18ff7c3`](https://github.com/kheopskit/kheopskit/commit/18ff7c31b20452e79b7d30d90ef344f0da8f344a), [`48fe7ce`](https://github.com/kheopskit/kheopskit/commit/48fe7ceae46b95fcdacad00199b64d6c4067965d)]:
  - @kheopskit/core@7.0.0
  - @kheopskit/react@7.0.0

## 6.0.6

### Patch Changes

- [#250](https://github.com/kheopskit/kheopskit/pull/250) [`e34a65e`](https://github.com/kheopskit/kheopskit/commit/e34a65e1b99906f35c3d7dd098bd9d603c272f59) Thanks [@0xKheops](https://github.com/0xKheops)! - Ethereum accounts disappear when the wallet disconnects, even if it sends no account update. When access returns, KheopsKit checks the current chain before listing accounts again.

- [#252](https://github.com/kheopskit/kheopskit/pull/252) [`f229b85`](https://github.com/kheopskit/kheopskit/commit/f229b851f8aa8b719bfdd3f02403fcfc8d733c62) Thanks [@0xKheops](https://github.com/0xKheops)! - When an Ethereum wallet reconnects repeatedly during page load, KheopsKit discards outdated permission checks. If the wallet keeps reconnecting, the check fails temporarily and the wallet stays remembered for the next load.

- [#251](https://github.com/kheopskit/kheopskit/pull/251) [`a31a648`](https://github.com/kheopskit/kheopskit/commit/a31a648b5d61a21f86a78bd4d75d0ac0981cf602) Thanks [@0xKheops](https://github.com/0xKheops)! - On reload, Ethereum checks existing permissions and Solana requests a silent connection. If an injected wallet denies access or returns no accounts, it is forgotten and its cached accounts disappear as it disconnects. Temporary failures remain visible and can retry on the next load. Polkadot extensions and Solana wallets that ignore silent requests can still prompt.

- [#247](https://github.com/kheopskit/kheopskit/pull/247) [`0fc2cd4`](https://github.com/kheopskit/kheopskit/commit/0fc2cd490aef943de380125dda381f20089d732a) Thanks [@0xKheops](https://github.com/0xKheops)! - A disconnected injected wallet stays disconnected even if its extension appears or disappears during page load. Disconnecting cancels earlier connection requests waiting for the extension or for a previous disconnect. Those requests reject with `ABORTED`.
- Updated dependencies [[`e34a65e`](https://github.com/kheopskit/kheopskit/commit/e34a65e1b99906f35c3d7dd098bd9d603c272f59), [`f229b85`](https://github.com/kheopskit/kheopskit/commit/f229b851f8aa8b719bfdd3f02403fcfc8d733c62), [`a31a648`](https://github.com/kheopskit/kheopskit/commit/a31a648b5d61a21f86a78bd4d75d0ac0981cf602), [`0fc2cd4`](https://github.com/kheopskit/kheopskit/commit/0fc2cd490aef943de380125dda381f20089d732a)]:
  - @kheopskit/core@6.0.6
  - @kheopskit/react@6.0.6

## 6.0.5

### Patch Changes

- [#246](https://github.com/kheopskit/kheopskit/pull/246) [`c09519a`](https://github.com/kheopskit/kheopskit/commit/c09519a4a7f4ce453e1ce2d402860a61e3886fc9) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed three ways a disconnected wallet could appear connected again. All subscribers to an injected wallet stream now see connection changes in order. A successful WalletConnect disconnect clears the saved session and accounts before a reload. After a failed storage write, the next wallet update retries the save even if the remembered list is unchanged.

- [#231](https://github.com/kheopskit/kheopskit/pull/231) [`86736bd`](https://github.com/kheopskit/kheopskit/commit/86736bd6a9b8b759ce683d8b290645b29c79611b) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed: disconnecting a wallet from the app after its automatic reconnect failed on a reload now shows the wallet `disconnected` without the accounts cached from the previous visit. Before, `kheopskit$` kept the failed reconnect's `error` on the wallet and listed those cached accounts until hydration ended. On an injected wallet, `disconnect()` now clears the wallet's `error`.

- [#230](https://github.com/kheopskit/kheopskit/pull/230) [`40a1980`](https://github.com/kheopskit/kheopskit/commit/40a1980c84a80335e985d6cd1e9871c96aa6840f) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed: disconnecting a wallet from the app while a reload is still restoring it shows the wallet `disconnected` without the accounts cached from the previous visit. Before, `kheopskit$` listed those cached accounts on the disconnected wallet until hydration ended. A reconnect that fails on its own still keeps them until then.

- [#236](https://github.com/kheopskit/kheopskit/pull/236) [`7ce8df7`](https://github.com/kheopskit/kheopskit/commit/7ce8df7ad279f835578490a11a5095786ad2ac7d) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed: on a connected Solana wallet, a `disconnect()` started from a `store.observable` subscriber while another `disconnect()` forgets the wallet now waits for that disconnect instead of calling the wallet's `standard:disconnect` a second time.

- [#241](https://github.com/kheopskit/kheopskit/pull/241) [`756f5af`](https://github.com/kheopskit/kheopskit/commit/756f5af8ffa072d23bf51a0e6cdc65e47a0010f3) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed: a `disconnect()` called on an injected wallet from the wallets emission that shows it connected, right after a connect or a refused disconnect, now leaves the wallet forgotten, so the next page load no longer reconnects it.

- [#243](https://github.com/kheopskit/kheopskit/pull/243) [`7dc06c2`](https://github.com/kheopskit/kheopskit/commit/7dc06c25d5f98bd0edd22d1d04a16ec89ccc4069) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed: forgetting a wallet that is not remembered, or remembering one that already is, no longer notifies `store.observable` subscribers. A subscriber that calls `disconnect()` whenever a wallet is not remembered no longer recurses until `RangeError: Maximum call stack size exceeded`.

- [#225](https://github.com/kheopskit/kheopskit/pull/225) [`ef1e2f7`](https://github.com/kheopskit/kheopskit/commit/ef1e2f7cf27606121f067439fc6a389136837632) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed: a remembered wallet whose automatic reconnect fails (`CONNECT_FAILED`, for example Talisman rejecting `enable()` after "Disconnect All") shows `disconnected` with its `error`. It gets no further automatic attempts during the current `kheopskit$` run, so changes to other wallets no longer make it flicker back to `connecting`. The wallet stays remembered and can reconnect automatically when a new run starts. A wallet that is not injected yet is still reconnected once it appears.

- [#223](https://github.com/kheopskit/kheopskit/pull/223) [`9b1233b`](https://github.com/kheopskit/kheopskit/commit/9b1233b9f57d016fb8311f398833f8e6940bf91e) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed: a Solana wallet's accounts show in the same `kheopskit$` emission that shows it connected, even when the wallet lists its accounts only after `standard:connect` resolves, instead of one emission later. When `standard:connect` answers accounts the wallet doesn't list yet, the connect now waits until the wallet lists them, for at most 2 seconds.

- [#227](https://github.com/kheopskit/kheopskit/pull/227) [`4598714`](https://github.com/kheopskit/kheopskit/commit/4598714e2c4a8c9a39f159750bf209669680181e) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed: disconnecting a Solana wallet from the app shows it `disconnected` in the next `kheopskit$` emission, instead of first emitting it `connected` with no accounts. The wallet shows `disconnected` while its `standard:disconnect` call runs, and shows `connected` again if that call fails. A `connect()` made during the disconnect still waits for it to finish.

- [#244](https://github.com/kheopskit/kheopskit/pull/244) [`5b929a2`](https://github.com/kheopskit/kheopskit/commit/5b929a2eff0013ae5ded9d745bb90f8d72c91a1f) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed: disconnecting WalletConnect while a reload is still restoring the wallet shows it `disconnected` without the accounts cached from the previous visit. Before, once AppKit had restored the session, a disconnect during hydration kept WalletConnect `connecting` with those cached accounts until `hydrationTimeout`.
- Updated dependencies [[`c09519a`](https://github.com/kheopskit/kheopskit/commit/c09519a4a7f4ce453e1ce2d402860a61e3886fc9), [`86736bd`](https://github.com/kheopskit/kheopskit/commit/86736bd6a9b8b759ce683d8b290645b29c79611b), [`40a1980`](https://github.com/kheopskit/kheopskit/commit/40a1980c84a80335e985d6cd1e9871c96aa6840f), [`7ce8df7`](https://github.com/kheopskit/kheopskit/commit/7ce8df7ad279f835578490a11a5095786ad2ac7d), [`756f5af`](https://github.com/kheopskit/kheopskit/commit/756f5af8ffa072d23bf51a0e6cdc65e47a0010f3), [`7dc06c2`](https://github.com/kheopskit/kheopskit/commit/7dc06c25d5f98bd0edd22d1d04a16ec89ccc4069), [`ef1e2f7`](https://github.com/kheopskit/kheopskit/commit/ef1e2f7cf27606121f067439fc6a389136837632), [`9b1233b`](https://github.com/kheopskit/kheopskit/commit/9b1233b9f57d016fb8311f398833f8e6940bf91e), [`4598714`](https://github.com/kheopskit/kheopskit/commit/4598714e2c4a8c9a39f159750bf209669680181e), [`5b929a2`](https://github.com/kheopskit/kheopskit/commit/5b929a2eff0013ae5ded9d745bb90f8d72c91a1f)]:
  - @kheopskit/core@6.0.5
  - @kheopskit/react@6.0.5

## 6.0.4

### Patch Changes

- [#213](https://github.com/kheopskit/kheopskit/pull/213) [`c6036ff`](https://github.com/kheopskit/kheopskit/commit/c6036ff141717c053c4fe070ddd29b2e5a6f998d) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed: when the paired wallet ends the WalletConnect session, the WalletConnect wallet now turns `disconnected` and its accounts leave the list, and pairing again connects it. Before, it stayed `connected` with the session's accounts until a page reload, signing with them failed with `NO_SESSION`, and `disconnect()` changed nothing.
- Updated dependencies [[`c6036ff`](https://github.com/kheopskit/kheopskit/commit/c6036ff141717c053c4fe070ddd29b2e5a6f998d)]:
  - @kheopskit/core@6.0.4
  - @kheopskit/react@6.0.4

## 6.0.3

### Patch Changes

- [#210](https://github.com/kheopskit/kheopskit/pull/210) [`db1da91`](https://github.com/kheopskit/kheopskit/commit/db1da9101e3d7e6b180fde2d49882c3794950afe) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed: when a wallet paired over WalletConnect reports an empty icon or name, the WalletConnect connector shows the WalletConnect logo and name instead of a broken image and a blank name.

- [#212](https://github.com/kheopskit/kheopskit/pull/212) [`6f7496a`](https://github.com/kheopskit/kheopskit/commit/6f7496abea802936ce3997e96382b2e2b3cb4b6f) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed: `signRaw` on a Polkadot account connected over WalletConnect now targets a chain the session approved for that account and for `polkadot_signMessage`, preferring the order of the configured networks. Before, it always targeted the first configured network, so wallets that did not approve that network rejected the request.
- Updated dependencies [[`db1da91`](https://github.com/kheopskit/kheopskit/commit/db1da9101e3d7e6b180fde2d49882c3794950afe), [`6f7496a`](https://github.com/kheopskit/kheopskit/commit/6f7496abea802936ce3997e96382b2e2b3cb4b6f)]:
  - @kheopskit/core@6.0.3
  - @kheopskit/react@6.0.3

## 6.0.2

### Patch Changes

- [#196](https://github.com/kheopskit/kheopskit/pull/196) [`843ec8e`](https://github.com/kheopskit/kheopskit/commit/843ec8e8d28d9607eb913c590a6925f12880317d) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed: an injected Ethereum wallet's accounts and chain show in the same `kheopskit$` emission that shows the wallet connected, on a user connect and on a reload's reconnect, instead of one emission later. A wallet's late `eth_accounts` or `eth_chainId` answer no longer overwrites an `accountsChanged`, `chainChanged` or `connect` event sent after it was asked. A connect no longer waits forever for a wallet that never answers `eth_chainId`: after 2 seconds its accounts show without a chain.
- Updated dependencies [[`843ec8e`](https://github.com/kheopskit/kheopskit/commit/843ec8e8d28d9607eb913c590a6925f12880317d)]:
  - @kheopskit/core@6.0.2
  - @kheopskit/react@6.0.2

## 6.0.1

### Patch Changes

- [#193](https://github.com/kheopskit/kheopskit/pull/193) [`9b27768`](https://github.com/kheopskit/kheopskit/commit/9b2776849925029cf22c5d2ad4deddc25d68c572) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed: injected Ethereum accounts take their chain from the EIP-1193 `connect` event, so they no longer report no chain after the wallet disconnects and reconnects the site (for example, Talisman's Disconnect All then Connect All).
- Updated dependencies [[`9b27768`](https://github.com/kheopskit/kheopskit/commit/9b2776849925029cf22c5d2ad4deddc25d68c572)]:
  - @kheopskit/core@6.0.1
  - @kheopskit/react@6.0.1

## 6.0.0

### Major Changes

- [#135](https://github.com/kheopskit/kheopskit/pull/135) [`3afa342`](https://github.com/kheopskit/kheopskit/commit/3afa34256a14c67dfa6302743716153a511a5c4b) Thanks [@0xKheops](https://github.com/0xKheops)! - `connect()` and `disconnect()` are safe to call from UI code.
  
  - Removed error codes `WALLET_ALREADY_CONNECTED` and `WALLET_NOT_CONNECTED`: `connect()` on a connected wallet and `disconnect()` on a disconnected wallet resolve at once.
  - New error codes `ABORTED`, `USER_REJECTED` and `CONNECT_FAILED`. A platform's connect rejection is wrapped in a `KheopskitError` carrying `cause` and `walletId`.
  - Concurrent `connect()` calls on one wallet share a single platform attempt; the platform is asked once. Each call gets its own promise.
  - `connect(options?: { signal?: AbortSignal })`: an abort before the platform answers rejects that caller with `ABORTED` and leaves the other callers waiting. An abort after the platform granted the connect changes nothing, and a Polkadot extension counts as granted only once its account list has been read. Once no caller waits, kheopskit drops a late handle without revoking the platform's grant, and the wallet is neither connected nor remembered. No default timeout.
  - `disconnect()` during a `connect()` the platform has not granted aborts it and never waits for the extension prompt. A `disconnect()` that completes while a granted `connect()` still waits for the state rejects that connect `ABORTED`; if the platform's disconnect is still pending or refuses, the connect resolves once the state shows the wallet connected (today only Solana has a platform disconnect). A waiting `disconnect()` is resolved by a `connect()`.
  - `connect()` resolves once `kheopskit$` has emitted the wallet with `isConnected: true`, or once the wallet has left the list after the platform granted it. `disconnect()` resolves, after the platform has answered its disconnect, once `kheopskit$` has emitted `isConnected: false`, or once a later `connect()`, the wallet leaving the list or the end of the subscription makes that emission impossible. After the last subscriber has unsubscribed, `connect()` and `disconnect()` on an injected wallet from that subscription reject `ABORTED` without asking the platform or changing the remembered list. A placeholder's `connect()` rejects the same way and its `disconnect()` resolves; the WalletConnect connector is not wrapped and still calls AppKit.
  - `disconnect()` forgets the wallet before asking the platform and remembers it again if the platform refuses. A `connect()` queued behind a pending `disconnect()` rejects `ABORTED` as soon as its `signal` fires or the last subscriber unsubscribes.
  - Persistence is best-effort: a storage write that throws keeps the in-memory state while the store is observed and never rejects `connect()` or `disconnect()`.
  - Wallet objects keep their identity across emissions that only change accounts.
  - `kheopskit$` no longer throttles by 16 ms. A synchronous burst is coalesced into one emission, so no emission shows a disconnected wallet still listing live accounts (cached placeholder accounts stay listed during hydration). On platforms that list accounts asynchronously (Ethereum `eth_accounts`) the accounts may arrive in an emission after `connect()` resolved.
  - A `connect()` whose wallet disappears before the platform grants it (extension removed, Wallet Standard unregister) rejects `ABORTED`; granted first, it resolves and the wallet stays remembered. A `disconnect()` waiting for the state resolves; one still waiting for the platform settles when the platform answers.
  - Fixed: with two connected wallets, disconnecting one no longer leaves its accounts in the state while the other wallet's accounts are being re-read.

- [#141](https://github.com/kheopskit/kheopskit/pull/141) [`d8198d3`](https://github.com/kheopskit/kheopskit/commit/d8198d3af41a21dd81d8294a731684ea46427a33) Thanks [@0xKheops](https://github.com/0xKheops)! - Placeholders restored from the cache carry `isPlaceholder: true`, and each platform account and wallet type is a union on it.
  
  - Reading `account.txCreator` (or `polkadotSigner`), `account.signRaw`, `account.client`, `account.signer`, `account.getSigner`, `wallet.provider`, `wallet.wallet` or the WalletConnect wallet's `appKit` without narrowing on `isPlaceholder` yields a possibly-`undefined` value, so calling it or using it as present fails to compile, and `wallet.sourceId` becomes `string | undefined`.
  - A placeholder wallet's `connect()` waits for the live wallet and connects it, rejecting `WALLET_PENDING` if hydration ends first and `ABORTED` if its signal fires or the subscription ends. Its `disconnect()` resolves at once. `PendingWalletError` is removed.
  - A cached wallet present in the live registry is not a placeholder and carries its live `connect()` and `disconnect()`. A Polkadot wallet's `extension` stays `undefined` until its reconnect succeeds.

- [#138](https://github.com/kheopskit/kheopskit/pull/138) [`4a3c02a`](https://github.com/kheopskit/kheopskit/commit/4a3c02af5009ffe01170548d33a55a9dc4b6366c) Thanks [@0xKheops](https://github.com/0xKheops)! - Polkadot raw signing and the injected handle:
  
  - `account.signRaw(data, options?)` signs a string as text or a `Uint8Array` as hex with the wallet's raw signing call (`signer.signRaw` for an extension, `polkadot_signMessage` over WalletConnect) and resolves the hex signature. With no `options.type`, a string is sent with `type: "payload"` and a `Uint8Array` with `type: "bytes"`; an explicit `options.type` is sent as given, except over WalletConnect, which sends no `type`. A hex-looking string is sent as text; pass a `Uint8Array` for bytes. Talisman's Sign In screen follows text `data`; Enkrypt reads `type` as the encoding of `data` and so needs the matching value.
  - `wallet.extension` is the raw object `enable()` returned, typed as `PolkadotInjected`, instead of pjs-signer's `InjectedExtension`. kheopskit calls `enable()` itself.
  - `ethereum` accounts get their `txCreator` built with the `ecdsa` signature type, so fee estimation and dry runs use a 65-byte mock signature. polkadot-api v2's `getPolkadotSignerFromPjs` ignores the signature type, so this change does not reach `polkadotSigner`.
  - The extension's account subscription is released on disconnect and when the last subscriber leaves.
  - Accounts the extension lists without a `type` are now kept as `sr25519`; `polkadot({ accountTypes })` is the only type filter.
  - `connect()` rejects `CONNECT_FAILED` (with an `Error` naming the extension as `cause`) when the `enable()` result lacks `accounts.get`, `accounts.subscribe`, `signer.signPayload` or `signer.signRaw`, or when `accounts.get()` rejects (a rejection whose message matches a known refusal maps to `USER_REJECTED`), and an account kheopskit cannot build is skipped instead of stalling the wallet's list.
  - `readonly` and `partOfPortfolio`, which Talisman adds for its own dapp origins, are typed as optional booleans on `PolkadotAccount`.

- [#137](https://github.com/kheopskit/kheopskit/pull/137) [`13c1bba`](https://github.com/kheopskit/kheopskit/commit/13c1bba70200012f8b63e65f998b9e9d88b6d1c4) Thanks [@0xKheops](https://github.com/0xKheops)! - Rename the persisted `autoReconnect` list to `remembered` (read-migrated) and the store methods to `rememberWallet`/`forgetWallet`; add a `storage` option and `destroy()` to `createKheopskitStore`; re-emit renamed accounts; keep each wallet's accounts in extension order. The store holds its cross-tab sync only while `store.observable` is observed. See MIGRATING_TO_V6.md.

- [#140](https://github.com/kheopskit/kheopskit/pull/140) [`0b5d0c1`](https://github.com/kheopskit/kheopskit/commit/0b5d0c1c81da88a08b9284b5c14d2b6e69b2ceeb) Thanks [@0xKheops](https://github.com/0xKheops)! - Every wallet carries a `status` and its last connect `error`, and `autoReconnect` takes a predicate.
  
  - `BaseWallet.status` is `"disconnected" | "connecting" | "connected"`; `isConnected` is `status === "connected"`. `connecting` covers a `connect()` call and an auto-reconnect alike. `BaseWallet.error` holds the last `USER_REJECTED` or `CONNECT_FAILED`, or `FEATURE_NOT_SUPPORTED` for a Wallet Standard wallet without `standard:connect`, and is cleared when the next attempt starts. The WalletConnect connector carries the same fields.
  - `autoReconnect: boolean | ((wallet: BaseWallet) => boolean)` governs injected wallets. The function must be synchronous and pure; it decides per remembered injected wallet. Every successful connect is still remembered, whatever this option says. The WalletConnect row follows AppKit's own session restore and hydrates `connecting` while AppKit restores.
  - A reconnect the user refuses forgets the wallet, so the next load does not prompt again. Other failures set `error`, keep the wallet remembered and are retried on later changes to the wallet list, 3 attempts in total. A manual `connect()` or `disconnect()` on a remembered wallet ends its automatic reconnect for the session. A `disconnect()` while the automatic reconnect still waits for the extension aborts it without forgetting the wallet, so the next load reconnects it. Automatic reconnect also ends when the wallet disappears mid-attempt; the wallet stays remembered for the next load. Nothing is written to `console.error`.
  - On a reload, a cached connected wallet shows `status: "connecting"` with `isConnected: false` from the first frame until its reconnect settles; one the predicate rejects shows `disconnected` without its cached accounts. No emission shows `isConnected: true` with a status other than `connected`.
  - `getHydratedSnapshot(store, config, options)` takes the resolved config (`platforms` and `autoReconnect`) in place of the platforms array.

- [#142](https://github.com/kheopskit/kheopskit/pull/142) [`6365290`](https://github.com/kheopskit/kheopskit/commit/63652909861336ea19986dd141102a00be524808) Thanks [@0xKheops](https://github.com/0xKheops)! - WalletConnect is a plugin from the new `@kheopskit/core/walletconnect` entry. A dapp that does not import it bundles none of kheopskit's AppKit code and no AppKit chunks.
  
  - `config.walletConnect` takes `walletConnect({ projectId, metadata, networks })`. A raw options object is a type error, and `getKheopskit$` throws a `KheopskitError` with the new code `INVALID_CONFIG`.
  - `resetAppKitCache` moved to `@kheopskit/core/walletconnect`.
  - `WalletConnectConfig` is now `WalletConnectOptions`, exported from `@kheopskit/core/walletconnect`. The unused `relayUrl` option is removed.

### Minor Changes

- [#155](https://github.com/kheopskit/kheopskit/pull/155) [`d3a05e1`](https://github.com/kheopskit/kheopskit/commit/d3a05e14f6eebebf182f3d2ddfee4057321fbab0) Thanks [@0xKheops](https://github.com/0xKheops)! - Added: `account.name` is readable on every account type. Solana accounts take it from the Wallet Standard `label`, and Ethereum accounts leave it `undefined`.

- [#166](https://github.com/kheopskit/kheopskit/pull/166) [`3c2bad1`](https://github.com/kheopskit/kheopskit/commit/3c2bad12e121cede1e95d93d7967d7bb96192180) Thanks [@0xKheops](https://github.com/0xKheops)! - Breaking: `getKheopskit$` and its `GetKheopskitOptions` type are removed from `@kheopskit/core`; create one instance with `createKheopskit(config, options)` and subscribe its `kheopskit$` once at app start. A `@kheopskit/react` provider that receives `ssrCookies` needs an instance created with `createKheopskit(config, { ssr: true })`; without it, `ssrCookies` is a type error. On the server, a store that `createKheopskit` creates ignores `rememberWallet`, `forgetWallet` and `setCachedState`, so module code shared by every request cannot change it.
  
  Added: `createKheopskit` in `@kheopskit/core` returns `kheopskit$` and `store`. Every subscriber of `kheopskit$` shares one pipeline, which runs while something subscribes, and a wallet's `connect()` and `disconnect()` act on the pipeline running when they are called. `@kheopskit/react`'s `createKheopskit` is built on it. `@kheopskit/core/internal` gains the instance plumbing that `@kheopskit/react` uses; it is not public API.

- [#139](https://github.com/kheopskit/kheopskit/pull/139) [`28ef218`](https://github.com/kheopskit/kheopskit/commit/28ef21809d1219bc80ff385faf3625447fabbdb9) Thanks [@0xKheops](https://github.com/0xKheops)! - Add `@kheopskit/core/testing`: `createFakePolkadotExtension`, `createMemoryStorage`, `cachedWalletOf` and `cachedAccountOf`, to run kheopskit in tests without a browser extension.

- [#134](https://github.com/kheopskit/kheopskit/pull/134) [`c04ead2`](https://github.com/kheopskit/kheopskit/commit/c04ead23cfa2b4ba0f7431a510dbf46cc51a2d5c) Thanks [@0xKheops](https://github.com/0xKheops)! - Add `isDiscovering` to the kheopskit state, and read `window.injectedWeb3` again at window `load` (and 100 ms later) so Polkadot extensions that inject just before `load` are listed. `isDiscovering` is `true` until that `load` read has landed, `false` from the first emission when subscribing after `load`, and `true` on the server.

- [#143](https://github.com/kheopskit/kheopskit/pull/143) [`dd319cf`](https://github.com/kheopskit/kheopskit/commit/dd319cff47893c61ee76f6c2b87814422599499b) Thanks [@0xKheops](https://github.com/0xKheops)! - Hydration ends as soon as the facts allow, and persistence never writes an empty cache for a wallet still connecting.
  
  - `isHydrating` turns `false` once `hydrationGracePeriod` has elapsed, discovery has ended (`isDiscovering` is `false`), and every wallet that hydrated as `connecting` has settled. A wallet has settled when it is absent from the discovered wallets, connected once its account list has been read (an empty list counts; a custom platform plugin not built on kheopskit's account engine settles on its first listed account instead, as in 5.x) or connected with no cached accounts, disconnected with `error` set, or disconnected and not remembered when hydration began. At `hydrationTimeout` hydration ends whatever is pending, and a wallet whose reconnect is still pending stays `connecting`.
  - Discovery ends only after the page fires `load`, so a page with a cache hydrates until `load` or `hydrationTimeout`, whichever comes first, even when no wallet reconnects. With the extension gone, hydration no longer runs to 3 s. It ends once the grace period has elapsed and the page has loaded, or at `hydrationTimeout` if that comes first. MIGRATING_TO_V6.md section 8 lists the cases that hold hydration until the timeout.
  - New `hydrationTimeout` option (default 3000 ms). `hydrationTimeout` replaces the old cap of six times `hydrationGracePeriod` and wins over a longer grace period, so an app that raised `hydrationGracePeriod` sets `hydrationTimeout` as well.
  - When the cache is written, a wallet whose `status` is `connecting` keeps its previous cached entry and accounts. Every other wallet is written from live data.

- [#167](https://github.com/kheopskit/kheopskit/pull/167) [`4817131`](https://github.com/kheopskit/kheopskit/commit/4817131306f04ec74d81f95e8727a24c37f1acdb) Thanks [@0xKheops](https://github.com/0xKheops)! - Added: `createKheopskit` returns `waitForAccount(accountId, { signal })`, which resolves with the live account once the running instance lists it, rejects `ACCOUNT_UNAVAILABLE` when the account's wallet settled listing other accounts but not this one or is not connected (a connected wallet that lists no accounts keeps the wait open until `signal` fires), and rejects `ABORTED` like a wallet's `connect()`. `@kheopskit/react`'s `createKheopskit` returns it too.

- [#147](https://github.com/kheopskit/kheopskit/pull/147) [`2b197de`](https://github.com/kheopskit/kheopskit/commit/2b197deba67a66b5bbe6ef0b0e5be9a8494055e1) Thanks [@0xKheops](https://github.com/0xKheops)! - `@kheopskit/react`: `createKheopskit(config, { store? })` also returns `kheopskit$` and `store`, so code outside React shares the provider's pipeline. New hooks `useWallet`, `useAccount` and `useConnect`, and a `store` prop on `KheopskitProvider`. Unmounting the provider now stops its pipeline.

- [#162](https://github.com/kheopskit/kheopskit/pull/162) [`da040e1`](https://github.com/kheopskit/kheopskit/commit/da040e1f1e8e84a21e7abd4481111ff077c0efdb) Thanks [@0xKheops](https://github.com/0xKheops)! - Added: `walletConnect({ appKitOptions })` forwards any other Reown `createAppKit` option to AppKit, such as `featuredWalletIds`, `features` or `allWallets`. The keys kheopskit sets (`projectId`, `metadata`, `networks`, `themeMode`, `themeVariables`, `universalProviderConfigOverride`) are rejected by the type and keep their kheopskit values.

### Patch Changes

- [#175](https://github.com/kheopskit/kheopskit/pull/175) [`1e7c03e`](https://github.com/kheopskit/kheopskit/commit/1e7c03eb6b59a22e0ba5f54b26841e5c3f8fd3bc) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed: a wallet whose account stream errors, such as an extension whose `accounts.subscribe` throws, no longer stops `kheopskit$`. That wallet lists no accounts, kheopskit logs a warning, and every other wallet keeps its accounts and updates.

- [#177](https://github.com/kheopskit/kheopskit/pull/177) [`fac5d40`](https://github.com/kheopskit/kheopskit/commit/fac5d40fa222f0f496c283a8571879470643b422) Thanks [@0xKheops](https://github.com/0xKheops)! - Added: `@kheopskit/core/testing` exports `DISCOVERY_WINDOW_MS`, `DEFAULT_HYDRATION_GRACE_PERIOD_MS` and `DEFAULT_HYDRATION_TIMEOUT_MS`, so a test advances fake timers past kheopskit's timings without copying the numbers.

- [#157](https://github.com/kheopskit/kheopskit/pull/157) [`2eb5c08`](https://github.com/kheopskit/kheopskit/commit/2eb5c086c201763e84065e05785012d0a845d05d) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed: Polkadot discovery now reads `window.injectedWeb3` at `load` and 100, 300, 600 and 1100 ms after it, as it already did after subscribe. `isDiscovering` is `true` until the last read, 1100 ms after `load` or after subscribe, whichever is later, so no read is pending once it turns `false`, and that emission lists every extension injected before that read. With `config.walletConnect`, it also waits for the connector to load. A subscription that starts after `load` no longer reads `false` from its first emission. On the server, the registry is read once and no timer is set.
  
  Hydration waits for discovery only while a cached wallet has not been discovered. When every cached wallet is discovered and settled, `isHydrating` ends at the grace period without waiting for `load`.

- [#148](https://github.com/kheopskit/kheopskit/pull/148) [`ce96842`](https://github.com/kheopskit/kheopskit/commit/ce968421ad52c3ef2b0986fdf3bb7e647edd1352) Thanks [@0xKheops](https://github.com/0xKheops)! - Document the wallet lifecycle (discovery, hydration, reconnect, connect, persistence, signing, testing) with every default and delay in the core README, complete `MIGRATING_TO_V6.md`, add JSDoc to every public config, state, wallet and account field and every error code, and ship `CHANGELOG.md` in both packages.

- [#170](https://github.com/kheopskit/kheopskit/pull/170) [`98abf8d`](https://github.com/kheopskit/kheopskit/commit/98abf8d9fa298224e339a1701fab33d86703c233) Thanks [@0xKheops](https://github.com/0xKheops)! - Changed: injected Polkadot wallets that implement `signer.createTransaction` now build the transaction themselves, when the installed polkadot-api exports `getAccountTxCreator` from `polkadot-api/pjs-signer`. This signs on chains whose transaction extensions pjs-signer does not know, such as Paseo Asset Hub's `AsScarcity`. Other wallets and polkadot-api versions keep signing with `signPayload`.

- [#164](https://github.com/kheopskit/kheopskit/pull/164) [`0e03c4b`](https://github.com/kheopskit/kheopskit/commit/0e03c4bdc7aafa1d2c5649b3673e41da44d3052e) Thanks [@0xKheops](https://github.com/0xKheops)! - Docs: SSR examples and snippets forward only the `kheopskit` cookie as `ssrCookies`, never the whole cookie header. The core README adds a "Knowing when wallets have settled" recipe and states what the cookie and `localStorage` hold.

- [#145](https://github.com/kheopskit/kheopskit/pull/145) [`8878459`](https://github.com/kheopskit/kheopskit/commit/8878459cdcd36563fad908da15df8e9af0a63f8b) Thanks [@0xKheops](https://github.com/0xKheops)! - Docs: a `disconnect()` whose platform call is still pending or refused leaves a granted `connect()` to resolve once the state shows the wallet connected, and a `disconnect()` waiting for the platform settles with the platform's answer.

- [#146](https://github.com/kheopskit/kheopskit/pull/146) [`d750f01`](https://github.com/kheopskit/kheopskit/commit/d750f01414009de816d39076441a8145ec190f7d) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed: in `kheopskit$`, each wallet's accounts are read on their own stream, started empty when the wallet connects and ended when it disconnects. A wallet that reconnects never shows the accounts of its previous connection and `connect()` never resolves on such an emission; one wallet's pending `eth_accounts` request no longer delays another wallet's accounts or account changes; a wallet connecting or disconnecting no longer makes its siblings re-read their accounts; a Polkadot extension's `accounts.subscribe` runs once per connection.

- [#160](https://github.com/kheopskit/kheopskit/pull/160) [`4e55488`](https://github.com/kheopskit/kheopskit/commit/4e5548833b782669f00e33452f5ed4dff9ddcac0) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed: a remembered wallet forgotten before it injects is no longer reconnected when it does. A placeholder's `disconnect()` now forgets the wallet, or calls the live wallet's `disconnect()` once that one is discovered. `store.forgetWallet(walletId)` during the session cancels the automatic reconnect for good, even if the wallet is remembered again. `disconnect()` now forgets the wallet whatever its status, including while its automatic reconnect waits for the extension or after that reconnect failed, so the next load does not reconnect it. A wallet the user disconnects during hydration no longer holds `isHydrating` until `hydrationTimeout`.

- [#152](https://github.com/kheopskit/kheopskit/pull/152) [`af84029`](https://github.com/kheopskit/kheopskit/commit/af84029112400600db23a901bb8e8fea10366f2b) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed: a Polkadot `connect()` started while the extension prompt of an abandoned attempt (aborted `signal` or `disconnect()`) is still open now waits for that prompt instead of calling `enable()` again, and connects when the user approves it. Before, Talisman rejected the new attempt with `USER_REJECTED` ("has not been authorised") and polkadot-js with `CONNECT_FAILED` ("Pending authorisation request already exists"), and approving the first prompt connected nothing.

- [#163](https://github.com/kheopskit/kheopskit/pull/163) [`1cc653d`](https://github.com/kheopskit/kheopskit/commit/1cc653d954f02b670f05639fd83b34da29ded5d6) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed: wallets and accounts cached for a platform missing from `platforms` no longer show on the first frame, in the SSR markup or as hydration placeholders. The cached WalletConnect row and its accounts likewise need `walletConnect` in the config, and a WalletConnect account needs its platform in `platforms`. Remembered wallets of a removed platform are not reconnected and stay remembered, so adding the platform back restores their reconnect.

- [#168](https://github.com/kheopskit/kheopskit/pull/168) [`0f58896`](https://github.com/kheopskit/kheopskit/commit/0f58896af3fcf1ba2bd8d17bed40c74a60adb8be) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed: with `walletConnect`, `wallets` lists the injected wallets without waiting for Reown AppKit to download and start. The WalletConnect wallet joins the list once AppKit loads, and `isDiscovering` still stays `true` until then.

- [#168](https://github.com/kheopskit/kheopskit/pull/168) [`0f58896`](https://github.com/kheopskit/kheopskit/commit/0f58896af3fcf1ba2bd8d17bed40c74a60adb8be) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed: `walletConnect()` asks AppKit for Polkadot and Solana methods only when `networks` includes a network of that namespace. Before, a Polkadot-only dapp sent an empty Solana namespace, and Reown rejected the pairing, so the modal closed without a QR code.
- Updated dependencies [[`1e7c03e`](https://github.com/kheopskit/kheopskit/commit/1e7c03eb6b59a22e0ba5f54b26841e5c3f8fd3bc), [`fac5d40`](https://github.com/kheopskit/kheopskit/commit/fac5d40fa222f0f496c283a8571879470643b422), [`d3a05e1`](https://github.com/kheopskit/kheopskit/commit/d3a05e14f6eebebf182f3d2ddfee4057321fbab0), [`3afa342`](https://github.com/kheopskit/kheopskit/commit/3afa34256a14c67dfa6302743716153a511a5c4b), [`3c2bad1`](https://github.com/kheopskit/kheopskit/commit/3c2bad12e121cede1e95d93d7967d7bb96192180), [`28ef218`](https://github.com/kheopskit/kheopskit/commit/28ef21809d1219bc80ff385faf3625447fabbdb9), [`c04ead2`](https://github.com/kheopskit/kheopskit/commit/c04ead23cfa2b4ba0f7431a510dbf46cc51a2d5c), [`2eb5c08`](https://github.com/kheopskit/kheopskit/commit/2eb5c086c201763e84065e05785012d0a845d05d), [`ce96842`](https://github.com/kheopskit/kheopskit/commit/ce968421ad52c3ef2b0986fdf3bb7e647edd1352), [`dd319cf`](https://github.com/kheopskit/kheopskit/commit/dd319cff47893c61ee76f6c2b87814422599499b), [`98abf8d`](https://github.com/kheopskit/kheopskit/commit/98abf8d9fa298224e339a1701fab33d86703c233), [`4817131`](https://github.com/kheopskit/kheopskit/commit/4817131306f04ec74d81f95e8727a24c37f1acdb), [`0e03c4b`](https://github.com/kheopskit/kheopskit/commit/0e03c4bdc7aafa1d2c5649b3673e41da44d3052e), [`8878459`](https://github.com/kheopskit/kheopskit/commit/8878459cdcd36563fad908da15df8e9af0a63f8b), [`d750f01`](https://github.com/kheopskit/kheopskit/commit/d750f01414009de816d39076441a8145ec190f7d), [`4e55488`](https://github.com/kheopskit/kheopskit/commit/4e5548833b782669f00e33452f5ed4dff9ddcac0), [`d8198d3`](https://github.com/kheopskit/kheopskit/commit/d8198d3af41a21dd81d8294a731684ea46427a33), [`af84029`](https://github.com/kheopskit/kheopskit/commit/af84029112400600db23a901bb8e8fea10366f2b), [`4a3c02a`](https://github.com/kheopskit/kheopskit/commit/4a3c02af5009ffe01170548d33a55a9dc4b6366c), [`2b197de`](https://github.com/kheopskit/kheopskit/commit/2b197deba67a66b5bbe6ef0b0e5be9a8494055e1), [`13c1bba`](https://github.com/kheopskit/kheopskit/commit/13c1bba70200012f8b63e65f998b9e9d88b6d1c4), [`1cc653d`](https://github.com/kheopskit/kheopskit/commit/1cc653d954f02b670f05639fd83b34da29ded5d6), [`0b5d0c1`](https://github.com/kheopskit/kheopskit/commit/0b5d0c1c81da88a08b9284b5c14d2b6e69b2ceeb), [`da040e1`](https://github.com/kheopskit/kheopskit/commit/da040e1f1e8e84a21e7abd4481111ff077c0efdb), [`0f58896`](https://github.com/kheopskit/kheopskit/commit/0f58896af3fcf1ba2bd8d17bed40c74a60adb8be), [`0f58896`](https://github.com/kheopskit/kheopskit/commit/0f58896af3fcf1ba2bd8d17bed40c74a60adb8be), [`6365290`](https://github.com/kheopskit/kheopskit/commit/63652909861336ea19986dd141102a00be524808)]:
  - @kheopskit/core@6.0.0
  - @kheopskit/react@6.0.0

## 6.0.0-rc.6

### Patch Changes

- [#170](https://github.com/kheopskit/kheopskit/pull/170) [`98abf8d`](https://github.com/kheopskit/kheopskit/commit/98abf8d9fa298224e339a1701fab33d86703c233) Thanks [@0xKheops](https://github.com/0xKheops)! - Changed: injected Polkadot wallets that implement `signer.createTransaction` now build the transaction themselves, when the installed polkadot-api exports `getAccountTxCreator` from `polkadot-api/pjs-signer`. This signs on chains whose transaction extensions pjs-signer does not know, such as Paseo Asset Hub's `AsScarcity`. Other wallets and polkadot-api versions keep signing with `signPayload`.
- Updated dependencies [[`98abf8d`](https://github.com/kheopskit/kheopskit/commit/98abf8d9fa298224e339a1701fab33d86703c233)]:
  - @kheopskit/core@6.0.0-rc.6
  - @kheopskit/react@6.0.0-rc.6

## 6.0.0-rc.5

### Patch Changes

- [#168](https://github.com/kheopskit/kheopskit/pull/168) [`0f58896`](https://github.com/kheopskit/kheopskit/commit/0f58896af3fcf1ba2bd8d17bed40c74a60adb8be) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed: with `walletConnect`, `wallets` lists the injected wallets without waiting for Reown AppKit to download and start. The WalletConnect wallet joins the list once AppKit loads, and `isDiscovering` still stays `true` until then.

- [#168](https://github.com/kheopskit/kheopskit/pull/168) [`0f58896`](https://github.com/kheopskit/kheopskit/commit/0f58896af3fcf1ba2bd8d17bed40c74a60adb8be) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed: `walletConnect()` asks AppKit for Polkadot and Solana methods only when `networks` includes a network of that namespace. Before, a Polkadot-only dapp sent an empty Solana namespace, and Reown rejected the pairing, so the modal closed without a QR code.
- Updated dependencies [[`0f58896`](https://github.com/kheopskit/kheopskit/commit/0f58896af3fcf1ba2bd8d17bed40c74a60adb8be), [`0f58896`](https://github.com/kheopskit/kheopskit/commit/0f58896af3fcf1ba2bd8d17bed40c74a60adb8be)]:
  - @kheopskit/core@6.0.0-rc.5
  - @kheopskit/react@6.0.0-rc.5

## 6.0.0-rc.4

### Minor Changes

- [#166](https://github.com/kheopskit/kheopskit/pull/166) [`3c2bad1`](https://github.com/kheopskit/kheopskit/commit/3c2bad12e121cede1e95d93d7967d7bb96192180) Thanks [@0xKheops](https://github.com/0xKheops)! - Breaking: `getKheopskit$` and its `GetKheopskitOptions` type are removed from `@kheopskit/core`; create one instance with `createKheopskit(config, options)` and subscribe its `kheopskit$` once at app start. A `@kheopskit/react` provider that receives `ssrCookies` needs an instance created with `createKheopskit(config, { ssr: true })`; without it, `ssrCookies` is a type error. On the server, a store that `createKheopskit` creates ignores `rememberWallet`, `forgetWallet` and `setCachedState`, so module code shared by every request cannot change it.
  
  Added: `createKheopskit` in `@kheopskit/core` returns `kheopskit$` and `store`. Every subscriber of `kheopskit$` shares one pipeline, which runs while something subscribes, and a wallet's `connect()` and `disconnect()` act on the pipeline running when they are called. `@kheopskit/react`'s `createKheopskit` is built on it. `@kheopskit/core/internal` gains the instance plumbing that `@kheopskit/react` uses; it is not public API.

- [#167](https://github.com/kheopskit/kheopskit/pull/167) [`4817131`](https://github.com/kheopskit/kheopskit/commit/4817131306f04ec74d81f95e8727a24c37f1acdb) Thanks [@0xKheops](https://github.com/0xKheops)! - Added: `createKheopskit` returns `waitForAccount(accountId, { signal })`, which resolves with the live account once the running instance lists it, rejects `ACCOUNT_UNAVAILABLE` when the account's wallet settled listing other accounts but not this one or is not connected (a connected wallet that lists no accounts keeps the wait open until `signal` fires), and rejects `ABORTED` like a wallet's `connect()`. `@kheopskit/react`'s `createKheopskit` returns it too.

- [#162](https://github.com/kheopskit/kheopskit/pull/162) [`da040e1`](https://github.com/kheopskit/kheopskit/commit/da040e1f1e8e84a21e7abd4481111ff077c0efdb) Thanks [@0xKheops](https://github.com/0xKheops)! - Added: `walletConnect({ appKitOptions })` forwards any other Reown `createAppKit` option to AppKit, such as `featuredWalletIds`, `features` or `allWallets`. The keys kheopskit sets (`projectId`, `metadata`, `networks`, `themeMode`, `themeVariables`, `universalProviderConfigOverride`) are rejected by the type and keep their kheopskit values.

### Patch Changes

- [#164](https://github.com/kheopskit/kheopskit/pull/164) [`0e03c4b`](https://github.com/kheopskit/kheopskit/commit/0e03c4bdc7aafa1d2c5649b3673e41da44d3052e) Thanks [@0xKheops](https://github.com/0xKheops)! - Docs: SSR examples and snippets forward only the `kheopskit` cookie as `ssrCookies`, never the whole cookie header. The core README adds a "Knowing when wallets have settled" recipe and states what the cookie and `localStorage` hold.

- [#163](https://github.com/kheopskit/kheopskit/pull/163) [`1cc653d`](https://github.com/kheopskit/kheopskit/commit/1cc653d954f02b670f05639fd83b34da29ded5d6) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed: wallets and accounts cached for a platform missing from `platforms` no longer show on the first frame, in the SSR markup or as hydration placeholders. The cached WalletConnect row and its accounts likewise need `walletConnect` in the config, and a WalletConnect account needs its platform in `platforms`. Remembered wallets of a removed platform are not reconnected and stay remembered, so adding the platform back restores their reconnect.
- Updated dependencies [[`3c2bad1`](https://github.com/kheopskit/kheopskit/commit/3c2bad12e121cede1e95d93d7967d7bb96192180), [`4817131`](https://github.com/kheopskit/kheopskit/commit/4817131306f04ec74d81f95e8727a24c37f1acdb), [`0e03c4b`](https://github.com/kheopskit/kheopskit/commit/0e03c4bdc7aafa1d2c5649b3673e41da44d3052e), [`1cc653d`](https://github.com/kheopskit/kheopskit/commit/1cc653d954f02b670f05639fd83b34da29ded5d6), [`da040e1`](https://github.com/kheopskit/kheopskit/commit/da040e1f1e8e84a21e7abd4481111ff077c0efdb)]:
  - @kheopskit/core@6.0.0-rc.4
  - @kheopskit/react@6.0.0-rc.4

## 6.0.0-rc.3

### Patch Changes

- [#160](https://github.com/kheopskit/kheopskit/pull/160) [`4e55488`](https://github.com/kheopskit/kheopskit/commit/4e5548833b782669f00e33452f5ed4dff9ddcac0) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed: a remembered wallet forgotten before it injects is no longer reconnected when it does. A placeholder's `disconnect()` now forgets the wallet, or calls the live wallet's `disconnect()` once that one is discovered. `store.forgetWallet(walletId)` during the session cancels the automatic reconnect for good, even if the wallet is remembered again. `disconnect()` now forgets the wallet whatever its status, including while its automatic reconnect waits for the extension or after that reconnect failed, so the next load does not reconnect it. A wallet the user disconnects during hydration no longer holds `isHydrating` until `hydrationTimeout`.
- Updated dependencies [[`4e55488`](https://github.com/kheopskit/kheopskit/commit/4e5548833b782669f00e33452f5ed4dff9ddcac0)]:
  - @kheopskit/core@6.0.0-rc.3
  - @kheopskit/react@6.0.0-rc.3

## 6.0.0-rc.2

### Minor Changes

- [#155](https://github.com/kheopskit/kheopskit/pull/155) [`d3a05e1`](https://github.com/kheopskit/kheopskit/commit/d3a05e14f6eebebf182f3d2ddfee4057321fbab0) Thanks [@0xKheops](https://github.com/0xKheops)! - Added: `account.name` is readable on every account type. Solana accounts take it from the Wallet Standard `label`, and Ethereum accounts leave it `undefined`.

### Patch Changes

- [#157](https://github.com/kheopskit/kheopskit/pull/157) [`2eb5c08`](https://github.com/kheopskit/kheopskit/commit/2eb5c086c201763e84065e05785012d0a845d05d) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed: Polkadot discovery now reads `window.injectedWeb3` at `load` and 100, 300, 600 and 1100 ms after it, as it already did after subscribe. `isDiscovering` is `true` until the last read, 1100 ms after `load` or after subscribe, whichever is later, so no read is pending once it turns `false`, and that emission lists every extension injected before that read. With `config.walletConnect`, it also waits for the connector to load. A subscription that starts after `load` no longer reads `false` from its first emission. On the server, the registry is read once and no timer is set.
  
  Hydration waits for discovery only while a cached wallet has not been discovered. When every cached wallet is discovered and settled, `isHydrating` ends at the grace period without waiting for `load`.
- Updated dependencies [[`d3a05e1`](https://github.com/kheopskit/kheopskit/commit/d3a05e14f6eebebf182f3d2ddfee4057321fbab0), [`2eb5c08`](https://github.com/kheopskit/kheopskit/commit/2eb5c086c201763e84065e05785012d0a845d05d)]:
  - @kheopskit/core@6.0.0-rc.2
  - @kheopskit/react@6.0.0-rc.2

## 6.0.0-rc.1

### Patch Changes

- [#152](https://github.com/kheopskit/kheopskit/pull/152) [`af84029`](https://github.com/kheopskit/kheopskit/commit/af84029112400600db23a901bb8e8fea10366f2b) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed: a Polkadot `connect()` started while the extension prompt of an abandoned attempt (aborted `signal` or `disconnect()`) is still open now waits for that prompt instead of calling `enable()` again, and connects when the user approves it. Before, Talisman rejected the new attempt with `USER_REJECTED` ("has not been authorised") and polkadot-js with `CONNECT_FAILED` ("Pending authorisation request already exists"), and approving the first prompt connected nothing.
- Updated dependencies [[`af84029`](https://github.com/kheopskit/kheopskit/commit/af84029112400600db23a901bb8e8fea10366f2b)]:
  - @kheopskit/core@6.0.0-rc.1
  - @kheopskit/react@6.0.0-rc.1

## 6.0.0-rc.0

### Major Changes

- [#135](https://github.com/kheopskit/kheopskit/pull/135) [`3afa342`](https://github.com/kheopskit/kheopskit/commit/3afa34256a14c67dfa6302743716153a511a5c4b) Thanks [@0xKheops](https://github.com/0xKheops)! - `connect()` and `disconnect()` are safe to call from UI code.
  
  - Removed error codes `WALLET_ALREADY_CONNECTED` and `WALLET_NOT_CONNECTED`: `connect()` on a connected wallet and `disconnect()` on a disconnected wallet resolve at once.
  - New error codes `ABORTED`, `USER_REJECTED` and `CONNECT_FAILED`. A platform's connect rejection is wrapped in a `KheopskitError` carrying `cause` and `walletId`.
  - Concurrent `connect()` calls on one wallet share a single platform attempt; the platform is asked once. Each call gets its own promise.
  - `connect(options?: { signal?: AbortSignal })`: an abort before the platform answers rejects that caller with `ABORTED` and leaves the other callers waiting. An abort after the platform granted the connect changes nothing, and a Polkadot extension counts as granted only once its account list has been read. Once no caller waits, kheopskit drops a late handle without revoking the platform's grant, and the wallet is neither connected nor remembered. No default timeout.
  - `disconnect()` during a `connect()` the platform has not granted aborts it and never waits for the extension prompt. A `disconnect()` that completes while a granted `connect()` still waits for the state rejects that connect `ABORTED`; if the platform's disconnect is still pending or refuses, the connect resolves once the state shows the wallet connected (today only Solana has a platform disconnect). A waiting `disconnect()` is resolved by a `connect()`.
  - `connect()` resolves once `kheopskit$` has emitted the wallet with `isConnected: true`, or once the wallet has left the list after the platform granted it. `disconnect()` resolves, after the platform has answered its disconnect, once `kheopskit$` has emitted `isConnected: false`, or once a later `connect()`, the wallet leaving the list or the end of the subscription makes that emission impossible. After the last subscriber has unsubscribed, `connect()` and `disconnect()` on an injected wallet from that subscription reject `ABORTED` without asking the platform or changing the remembered list. A placeholder's `connect()` rejects the same way and its `disconnect()` resolves; the WalletConnect connector is not wrapped and still calls AppKit.
  - `disconnect()` forgets the wallet before asking the platform and remembers it again if the platform refuses. A `connect()` queued behind a pending `disconnect()` rejects `ABORTED` as soon as its `signal` fires or the last subscriber unsubscribes.
  - Persistence is best-effort: a storage write that throws keeps the in-memory state while the store is observed and never rejects `connect()` or `disconnect()`.
  - Wallet objects keep their identity across emissions that only change accounts.
  - `kheopskit$` no longer throttles by 16 ms. A synchronous burst is coalesced into one emission, so no emission shows a disconnected wallet still listing live accounts (cached placeholder accounts stay listed during hydration). On platforms that list accounts asynchronously (Ethereum `eth_accounts`) the accounts may arrive in an emission after `connect()` resolved.
  - A `connect()` whose wallet disappears before the platform grants it (extension removed, Wallet Standard unregister) rejects `ABORTED`; granted first, it resolves and the wallet stays remembered. A `disconnect()` waiting for the state resolves; one still waiting for the platform settles when the platform answers.
  - Fixed: with two connected wallets, disconnecting one no longer leaves its accounts in the state while the other wallet's accounts are being re-read.

- [#141](https://github.com/kheopskit/kheopskit/pull/141) [`d8198d3`](https://github.com/kheopskit/kheopskit/commit/d8198d3af41a21dd81d8294a731684ea46427a33) Thanks [@0xKheops](https://github.com/0xKheops)! - Placeholders restored from the cache carry `isPlaceholder: true`, and each platform account and wallet type is a union on it.
  
  - Reading `account.txCreator` (or `polkadotSigner`), `account.signRaw`, `account.client`, `account.signer`, `account.getSigner`, `wallet.provider`, `wallet.wallet` or the WalletConnect wallet's `appKit` without narrowing on `isPlaceholder` yields a possibly-`undefined` value, so calling it or using it as present fails to compile, and `wallet.sourceId` becomes `string | undefined`.
  - A placeholder wallet's `connect()` waits for the live wallet and connects it, rejecting `WALLET_PENDING` if hydration ends first and `ABORTED` if its signal fires or the subscription ends. Its `disconnect()` resolves at once. `PendingWalletError` is removed.
  - A cached wallet present in the live registry is not a placeholder and carries its live `connect()` and `disconnect()`. A Polkadot wallet's `extension` stays `undefined` until its reconnect succeeds.

- [#138](https://github.com/kheopskit/kheopskit/pull/138) [`4a3c02a`](https://github.com/kheopskit/kheopskit/commit/4a3c02af5009ffe01170548d33a55a9dc4b6366c) Thanks [@0xKheops](https://github.com/0xKheops)! - Polkadot raw signing and the injected handle:
  
  - `account.signRaw(data, options?)` signs a string as text or a `Uint8Array` as hex with the wallet's raw signing call (`signer.signRaw` for an extension, `polkadot_signMessage` over WalletConnect) and resolves the hex signature. With no `options.type`, a string is sent with `type: "payload"` and a `Uint8Array` with `type: "bytes"`; an explicit `options.type` is sent as given, except over WalletConnect, which sends no `type`. A hex-looking string is sent as text; pass a `Uint8Array` for bytes. Talisman's Sign In screen follows text `data`; Enkrypt reads `type` as the encoding of `data` and so needs the matching value.
  - `wallet.extension` is the raw object `enable()` returned, typed as `PolkadotInjected`, instead of pjs-signer's `InjectedExtension`. kheopskit calls `enable()` itself.
  - `ethereum` accounts get their `txCreator` built with the `ecdsa` signature type, so fee estimation and dry runs use a 65-byte mock signature. polkadot-api v2's `getPolkadotSignerFromPjs` ignores the signature type, so this change does not reach `polkadotSigner`.
  - The extension's account subscription is released on disconnect and when the last subscriber leaves.
  - Accounts the extension lists without a `type` are now kept as `sr25519`; `polkadot({ accountTypes })` is the only type filter.
  - `connect()` rejects `CONNECT_FAILED` (with an `Error` naming the extension as `cause`) when the `enable()` result lacks `accounts.get`, `accounts.subscribe`, `signer.signPayload` or `signer.signRaw`, or when `accounts.get()` rejects (a rejection whose message matches a known refusal maps to `USER_REJECTED`), and an account kheopskit cannot build is skipped instead of stalling the wallet's list.
  - `readonly` and `partOfPortfolio`, which Talisman adds for its own dapp origins, are typed as optional booleans on `PolkadotAccount`.

- [#137](https://github.com/kheopskit/kheopskit/pull/137) [`13c1bba`](https://github.com/kheopskit/kheopskit/commit/13c1bba70200012f8b63e65f998b9e9d88b6d1c4) Thanks [@0xKheops](https://github.com/0xKheops)! - Rename the persisted `autoReconnect` list to `remembered` (read-migrated) and the store methods to `rememberWallet`/`forgetWallet`; add a `storage` option and `destroy()` to `createKheopskitStore`; re-emit renamed accounts; keep each wallet's accounts in extension order. The store holds its cross-tab sync only while `store.observable` is observed. See MIGRATING_TO_V6.md.

- [#140](https://github.com/kheopskit/kheopskit/pull/140) [`0b5d0c1`](https://github.com/kheopskit/kheopskit/commit/0b5d0c1c81da88a08b9284b5c14d2b6e69b2ceeb) Thanks [@0xKheops](https://github.com/0xKheops)! - Every wallet carries a `status` and its last connect `error`, and `autoReconnect` takes a predicate.
  
  - `BaseWallet.status` is `"disconnected" | "connecting" | "connected"`; `isConnected` is `status === "connected"`. `connecting` covers a `connect()` call and an auto-reconnect alike. `BaseWallet.error` holds the last `USER_REJECTED` or `CONNECT_FAILED`, or `FEATURE_NOT_SUPPORTED` for a Wallet Standard wallet without `standard:connect`, and is cleared when the next attempt starts. The WalletConnect connector carries the same fields.
  - `autoReconnect: boolean | ((wallet: BaseWallet) => boolean)` governs injected wallets. The function must be synchronous and pure; it decides per remembered injected wallet. Every successful connect is still remembered, whatever this option says. The WalletConnect row follows AppKit's own session restore and hydrates `connecting` while AppKit restores.
  - A reconnect the user refuses forgets the wallet, so the next load does not prompt again. Other failures set `error`, keep the wallet remembered and are retried on later changes to the wallet list, 3 attempts in total. A manual `connect()` or `disconnect()` on a remembered wallet ends its automatic reconnect for the session. A `disconnect()` while the automatic reconnect still waits for the extension aborts it without forgetting the wallet, so the next load reconnects it. Automatic reconnect also ends when the wallet disappears mid-attempt; the wallet stays remembered for the next load. Nothing is written to `console.error`.
  - On a reload, a cached connected wallet shows `status: "connecting"` with `isConnected: false` from the first frame until its reconnect settles; one the predicate rejects shows `disconnected` without its cached accounts. No emission shows `isConnected: true` with a status other than `connected`.
  - `getHydratedSnapshot(store, config, options)` takes the resolved config (`platforms` and `autoReconnect`) in place of the platforms array.

- [#142](https://github.com/kheopskit/kheopskit/pull/142) [`6365290`](https://github.com/kheopskit/kheopskit/commit/63652909861336ea19986dd141102a00be524808) Thanks [@0xKheops](https://github.com/0xKheops)! - WalletConnect is a plugin from the new `@kheopskit/core/walletconnect` entry. A dapp that does not import it bundles none of kheopskit's AppKit code and no AppKit chunks.
  
  - `config.walletConnect` takes `walletConnect({ projectId, metadata, networks })`. A raw options object is a type error, and `getKheopskit$` throws a `KheopskitError` with the new code `INVALID_CONFIG`.
  - `resetAppKitCache` moved to `@kheopskit/core/walletconnect`.
  - `WalletConnectConfig` is now `WalletConnectOptions`, exported from `@kheopskit/core/walletconnect`. The unused `relayUrl` option is removed.

### Minor Changes

- [#139](https://github.com/kheopskit/kheopskit/pull/139) [`28ef218`](https://github.com/kheopskit/kheopskit/commit/28ef21809d1219bc80ff385faf3625447fabbdb9) Thanks [@0xKheops](https://github.com/0xKheops)! - Add `@kheopskit/core/testing`: `createFakePolkadotExtension`, `createMemoryStorage`, `cachedWalletOf` and `cachedAccountOf`, to run kheopskit in tests without a browser extension.

- [#134](https://github.com/kheopskit/kheopskit/pull/134) [`c04ead2`](https://github.com/kheopskit/kheopskit/commit/c04ead23cfa2b4ba0f7431a510dbf46cc51a2d5c) Thanks [@0xKheops](https://github.com/0xKheops)! - Add `isDiscovering` to the kheopskit state, and read `window.injectedWeb3` again at window `load` (and 100 ms later) so Polkadot extensions that inject just before `load` are listed. `isDiscovering` is `true` until that `load` read has landed, `false` from the first emission when subscribing after `load`, and `true` on the server.

- [#143](https://github.com/kheopskit/kheopskit/pull/143) [`dd319cf`](https://github.com/kheopskit/kheopskit/commit/dd319cff47893c61ee76f6c2b87814422599499b) Thanks [@0xKheops](https://github.com/0xKheops)! - Hydration ends as soon as the facts allow, and persistence never writes an empty cache for a wallet still connecting.
  
  - `isHydrating` turns `false` once `hydrationGracePeriod` has elapsed, discovery has ended (`isDiscovering` is `false`), and every wallet that hydrated as `connecting` has settled. A wallet has settled when it is absent from the discovered wallets, connected once its account list has been read (an empty list counts; a custom platform plugin not built on kheopskit's account engine settles on its first listed account instead, as in 5.x) or connected with no cached accounts, disconnected with `error` set, or disconnected and not remembered when hydration began. At `hydrationTimeout` hydration ends whatever is pending, and a wallet whose reconnect is still pending stays `connecting`.
  - Discovery ends only after the page fires `load`, so a page with a cache hydrates until `load` or `hydrationTimeout`, whichever comes first, even when no wallet reconnects. With the extension gone, hydration no longer runs to 3 s. It ends once the grace period has elapsed and the page has loaded, or at `hydrationTimeout` if that comes first. MIGRATING_TO_V6.md section 8 lists the cases that hold hydration until the timeout.
  - New `hydrationTimeout` option (default 3000 ms). `hydrationTimeout` replaces the old cap of six times `hydrationGracePeriod` and wins over a longer grace period, so an app that raised `hydrationGracePeriod` sets `hydrationTimeout` as well.
  - When the cache is written, a wallet whose `status` is `connecting` keeps its previous cached entry and accounts. Every other wallet is written from live data.

- [#147](https://github.com/kheopskit/kheopskit/pull/147) [`2b197de`](https://github.com/kheopskit/kheopskit/commit/2b197deba67a66b5bbe6ef0b0e5be9a8494055e1) Thanks [@0xKheops](https://github.com/0xKheops)! - `@kheopskit/react`: `createKheopskit(config, { store? })` also returns `kheopskit$` and `store`, so code outside React shares the provider's pipeline. New hooks `useWallet`, `useAccount` and `useConnect`, and a `store` prop on `KheopskitProvider`. Unmounting the provider now stops its pipeline.

### Patch Changes

- [#148](https://github.com/kheopskit/kheopskit/pull/148) [`ce96842`](https://github.com/kheopskit/kheopskit/commit/ce968421ad52c3ef2b0986fdf3bb7e647edd1352) Thanks [@0xKheops](https://github.com/0xKheops)! - Document the wallet lifecycle (discovery, hydration, reconnect, connect, persistence, signing, testing) with every default and delay in the core README, complete `MIGRATING_TO_V6.md`, add JSDoc to every public config, state, wallet and account field and every error code, and ship `CHANGELOG.md` in both packages.

- [#145](https://github.com/kheopskit/kheopskit/pull/145) [`8878459`](https://github.com/kheopskit/kheopskit/commit/8878459cdcd36563fad908da15df8e9af0a63f8b) Thanks [@0xKheops](https://github.com/0xKheops)! - Docs: a `disconnect()` whose platform call is still pending or refused leaves a granted `connect()` to resolve once the state shows the wallet connected, and a `disconnect()` waiting for the platform settles with the platform's answer.

- [#146](https://github.com/kheopskit/kheopskit/pull/146) [`d750f01`](https://github.com/kheopskit/kheopskit/commit/d750f01414009de816d39076441a8145ec190f7d) Thanks [@0xKheops](https://github.com/0xKheops)! - Fixed: in `kheopskit$`, each wallet's accounts are read on their own stream, started empty when the wallet connects and ended when it disconnects. A wallet that reconnects never shows the accounts of its previous connection and `connect()` never resolves on such an emission; one wallet's pending `eth_accounts` request no longer delays another wallet's accounts or account changes; a wallet connecting or disconnecting no longer makes its siblings re-read their accounts; a Polkadot extension's `accounts.subscribe` runs once per connection.
- Updated dependencies [[`3afa342`](https://github.com/kheopskit/kheopskit/commit/3afa34256a14c67dfa6302743716153a511a5c4b), [`28ef218`](https://github.com/kheopskit/kheopskit/commit/28ef21809d1219bc80ff385faf3625447fabbdb9), [`c04ead2`](https://github.com/kheopskit/kheopskit/commit/c04ead23cfa2b4ba0f7431a510dbf46cc51a2d5c), [`ce96842`](https://github.com/kheopskit/kheopskit/commit/ce968421ad52c3ef2b0986fdf3bb7e647edd1352), [`dd319cf`](https://github.com/kheopskit/kheopskit/commit/dd319cff47893c61ee76f6c2b87814422599499b), [`8878459`](https://github.com/kheopskit/kheopskit/commit/8878459cdcd36563fad908da15df8e9af0a63f8b), [`d750f01`](https://github.com/kheopskit/kheopskit/commit/d750f01414009de816d39076441a8145ec190f7d), [`d8198d3`](https://github.com/kheopskit/kheopskit/commit/d8198d3af41a21dd81d8294a731684ea46427a33), [`4a3c02a`](https://github.com/kheopskit/kheopskit/commit/4a3c02af5009ffe01170548d33a55a9dc4b6366c), [`2b197de`](https://github.com/kheopskit/kheopskit/commit/2b197deba67a66b5bbe6ef0b0e5be9a8494055e1), [`13c1bba`](https://github.com/kheopskit/kheopskit/commit/13c1bba70200012f8b63e65f998b9e9d88b6d1c4), [`0b5d0c1`](https://github.com/kheopskit/kheopskit/commit/0b5d0c1c81da88a08b9284b5c14d2b6e69b2ceeb), [`6365290`](https://github.com/kheopskit/kheopskit/commit/63652909861336ea19986dd141102a00be524808)]:
  - @kheopskit/core@6.0.0-rc.0
  - @kheopskit/react@6.0.0-rc.0

## 5.3.0

### Minor Changes

- [#126](https://github.com/kheopskit/kheopskit/pull/126) [`8d5fe21`](https://github.com/kheopskit/kheopskit/commit/8d5fe21d97026dfebd0a4c2c06312a030a607326) Thanks [@0xKheops](https://github.com/0xKheops)! - Add `appName` config, sent as the dapp name to Polkadot injected extensions so polkadot.js no longer flags a suspicious origin ([#125](https://github.com/kheopskit/kheopskit/issues/125)).

### Patch Changes

- Updated dependencies [[`8d5fe21`](https://github.com/kheopskit/kheopskit/commit/8d5fe21d97026dfebd0a4c2c06312a030a607326)]:
  - @kheopskit/core@5.3.0
  - @kheopskit/react@5.3.0

## 5.2.1

### Patch Changes

- [#91](https://github.com/kheopskit/kheopskit/pull/91) [`1450f7a`](https://github.com/kheopskit/kheopskit/commit/1450f7a474c22e15139264b8cfa66e1d8d2d2d02) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump `@noble/hashes` to 2.4.0 and `@scure/base` to 2.4.0.

- Updated dependencies [[`1450f7a`](https://github.com/kheopskit/kheopskit/commit/1450f7a474c22e15139264b8cfa66e1d8d2d2d02)]:
  - @kheopskit/core@5.2.1
  - @kheopskit/react@5.2.1

## 5.2.0

### Minor Changes

- [#105](https://github.com/kheopskit/kheopskit/pull/105) [`eb0c430`](https://github.com/kheopskit/kheopskit/commit/eb0c430ccfe09a90d7076aaeae07c0170fa808a8) Thanks [@0xKheops](https://github.com/0xKheops)! - Support polkadot-api v3 alongside v2.

  polkadot-api v3 replaced the `PolkadotSigner` interface with `TxCreator`: injected accounts now expose `txCreator` instead of `polkadotSigner`, and `getPolkadotSignerFromPjs` became `getTxCreatorFromPjs`. `@kheopskit/core` detects which one the installed `polkadot-api/pjs-signer` provides at runtime, so `PolkadotAccount` carries `txCreator` on v3 and `polkadotSigner` on v2, for both injected and WalletConnect accounts. The `polkadot-api` peer range stays `>=2.0.0`; apps on v2 are unaffected.

  Adds the `UNSUPPORTED_VERSION` error code, thrown when neither factory is found.

### Patch Changes

- Updated dependencies [[`eb0c430`](https://github.com/kheopskit/kheopskit/commit/eb0c430ccfe09a90d7076aaeae07c0170fa808a8)]:
  - @kheopskit/core@5.2.0
  - @kheopskit/react@5.2.0

## 5.1.2

### Patch Changes

- [#81](https://github.com/kheopskit/kheopskit/pull/81) [`55e7091`](https://github.com/kheopskit/kheopskit/commit/55e70912343763a8ee31a981f6332b06b6293f8e) Thanks [@0xKheops](https://github.com/0xKheops)! - Fix broken type declarations published in `@kheopskit/react@5.1.1`, where `useAccounts()` collapsed to `any` and `useWallets()` referenced undeclared identifiers. Consumers saw a wave of `TS7006: Parameter implicitly has an 'any' type` errors on accounts and wallets.

- Updated dependencies [[`55e7091`](https://github.com/kheopskit/kheopskit/commit/55e70912343763a8ee31a981f6332b06b6293f8e)]:
  - @kheopskit/core@5.1.2
  - @kheopskit/react@5.1.2

## 5.1.1

### Patch Changes

- [#71](https://github.com/kheopskit/kheopskit/pull/71) [`8da651c`](https://github.com/kheopskit/kheopskit/commit/8da651c1bd8d4bf5b698df4ba6784f786820d11c) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump `@noble/hashes` to `^2.2.0`. The 2.x export map dropped extensionless subpaths, so the internal address validators now import from `@noble/hashes/sha3.js` and `@noble/hashes/blake2.js` (`blake2b` no longer has its own module). No API or behavior change.

- [#68](https://github.com/kheopskit/kheopskit/pull/68) [`f1e8049`](https://github.com/kheopskit/kheopskit/commit/f1e804978b807fdfff1126d54431a642fbc4f83b) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump `@scure/base` to `^2.2.0`, aligning core with the range the examples already use. The `base58`/`base64` coders used by the address validators and the Solana signer are unchanged; no API or behavior change.

- [#77](https://github.com/kheopskit/kheopskit/pull/77) [`6f225b7`](https://github.com/kheopskit/kheopskit/commit/6f225b7e2396437da20d30c3dfd96ceb36795ae7) Thanks [@0xKheops](https://github.com/0xKheops)! - Build both packages with [tsdown](https://tsdown.dev) instead of tsup, and move the toolchain to TypeScript 7.

  TypeScript 7 only ships a stable `tsc` binary — its main entry now exports just `version`, and the compiler API moved to `typescript/unstable/*`. Every tool that reaches for `require('typescript')` breaks, including the `rollup-plugin-dts` that tsup uses for declaration emit. tsdown declares support for TypeScript 7 and is tsup's successor.

  The published layout is unchanged: `dist/index.mjs` + `dist/index.d.mts` for ESM and `dist/index.js` + `dist/index.d.ts` for CJS (`fixedExtension: false` preserves tsup's extensions), all `exports` entries resolve, the `"use client"` banner is still emitted for `@kheopskit/react`, and the per-entry bundle isolation check still passes for all 16 entry bundles. Chunk file names differ, since the bundler differs.

- Updated dependencies [[`8da651c`](https://github.com/kheopskit/kheopskit/commit/8da651c1bd8d4bf5b698df4ba6784f786820d11c), [`f1e8049`](https://github.com/kheopskit/kheopskit/commit/f1e804978b807fdfff1126d54431a642fbc4f83b), [`6f225b7`](https://github.com/kheopskit/kheopskit/commit/6f225b7e2396437da20d30c3dfd96ceb36795ae7)]:
  - @kheopskit/core@5.1.1
  - @kheopskit/react@5.1.1

## 5.1.0

### Minor Changes

- [#58](https://github.com/kheopskit/kheopskit/pull/58) [`4bdd521`](https://github.com/kheopskit/kheopskit/commit/4bdd521c067fb9e5e6c78c2a9b6ba465cfbacadd) Thanks [@0xKheops](https://github.com/0xKheops)! - Internal architecture refactor (behavior-preserving):

  - New public `getHydratedSnapshot` helper — the single implementation of the cached-state hydration pipeline, shared by core's observable seed and the React provider's `serverValue`/`initialValue` (which no longer import from `@kheopskit/core/internal`).
  - Platform plugins now share one injected-wallets engine (`createInjectedWallets$`) and one accounts pipeline (`createPlatformAccounts$`) instead of triplicating the connect/disconnect state machine, change detection, and WalletConnect CAIP-10 session parsing.
  - Auto-reconnect bookkeeping extracted into a tested reconnect policy (bounded retries unchanged).
  - Compact cookie codec split out of `store.ts` into its own module; `KheopskitStore` is now a structural type in `types.ts` (no more type-level `types ↔ store` import cycle).
  - React's `useSyncExternalStore` adapter renamed `createStore` → `createExternalStore` (internal; not exported).
  - Removed dead code: unused `sleep`/`throwAfter`/`getAccountAddressType` utils, the deprecated `store` singleton export, dead `defaultStore` parameter defaults.
  - `@kheopskit/core/internal` no longer exports `acceptsCachedAccount`, `hydrateWallet`, `hydrateAccount`, `getCachedIcon`, `sortWallets`, `sortAccounts` (subsumed by the public `getHydratedSnapshot`; the `/internal` entry is documented as non-semver).
  - Fixed a stray comma text node rendered by the vite example; CI lint now fails on warnings like the pre-commit hook.

### Patch Changes

- Updated dependencies [[`4bdd521`](https://github.com/kheopskit/kheopskit/commit/4bdd521c067fb9e5e6c78c2a9b6ba465cfbacadd)]:
  - @kheopskit/core@5.1.0
  - @kheopskit/react@5.1.0

## 5.0.1

### Patch Changes

- [`98786a2`](https://github.com/kheopskit/kheopskit/commit/98786a2a8bcbafe3314637c1388c3e49255da242) Thanks [@0xKheops](https://github.com/0xKheops)! - fix chain switching

- Updated dependencies [[`98786a2`](https://github.com/kheopskit/kheopskit/commit/98786a2a8bcbafe3314637c1388c3e49255da242)]:
  - @kheopskit/core@5.0.1
  - @kheopskit/react@5.0.1

## 5.0.0

### Major Changes

- [#55](https://github.com/kheopskit/kheopskit/pull/55) [`75333cf`](https://github.com/kheopskit/kheopskit/commit/75333cfa6636edc3b32070136367ef01fef0a9ed) Thanks [@0xKheops](https://github.com/0xKheops)! - WalletConnect is now a single, platform-less connector instead of one wallet per platform.

  A WalletConnect session is shared across every namespace and is established in a single pairing, so `wallets` now contains exactly one `WalletConnectWallet` (`type: "walletconnect"`, no `platform`) with a `platforms: WalletPlatform[]` array of the namespaces the live session actually approved. Its accounts still appear in `accounts`, each carrying its own `platform`.

  This fixes the previous behaviour where each platform showed its own "WalletConnect" connect button — only the first did anything, and disconnecting one tore down the whole session.

  BREAKING CHANGES:

  - Removed `AppKitWallet`, `PolkadotAppKitWallet`, `EthereumAppKitWallet`, `SolanaAppKitWallet`. Use `WalletConnectWallet` together with the `isWalletConnectWallet(wallet)` type guard (exported from `@kheopskit/core` and from each platform entry point).
  - `WalletType` is now `"injected" | "walletconnect"` (`"appKit"` removed).
  - The WalletConnect entry has no `platform` field — narrow with `isWalletConnectWallet(wallet)` before reading `wallet.platform`. Per-platform wallet filters (`wallets.filter(w => w.platform === "polkadot")`) no longer match it; find it with `wallets.find(isWalletConnectWallet)`.
  - Connect/disconnect are session-wide: connecting opens one modal and the wallet approves whichever namespaces it supports; a namespace cannot be added to a live session (disconnect and re-pair to change the approved set).
  - `getKheopskit$` takes an options object instead of positional arguments: `getKheopskit$(config, ssrCookies?, store?)` → `getKheopskit$(config, { ssrCookies?, store? })`. The React `KheopskitProvider` is unaffected.

  ***

  This release also hardens the multi-platform connector and the surrounding pipeline.

  **Fixes**

  - WalletConnect: the Reown AppKit instance is now created at most once per process. Previously a `KheopskitProvider` unmount/remount (or React StrictMode) could re-run `createAppKit`, which throws on Reown's duplicate web-component / modal singleton.
  - Ethereum over WalletConnect: accounts now surface even when `eth_chainId` rejects or returns an unparseable value — the chain id falls back to the session-advertised chain and refines from there. Previously the account list could silently never appear.
  - The persisted snapshot now updates on an Ethereum chain switch; the cached `chainId` was previously skipped because an account id is chain-independent.
  - Solana over WalletConnect: AppKit's deprecated CAIP-2 cluster ids are now recognised, so a session advertising them is labelled with the right cluster instead of falling back to the configured chain.
  - `KheopskitProvider` subscribes to the underlying observable from a committed effect, not during render, so a discarded render (StrictMode / concurrent rendering) can no longer leak a subscription. The internal store also no longer double-invokes a subscriber's initial callback.
  - Auto-reconnect caps retries per wallet, so a permanently-failing `connect()` (e.g. a permission denied) is no longer retried on every `wallets$` emission.
  - The WalletConnect Ethereum provider wrapper no longer mutates the caller's request object.
  - The UI state comparator now reflects WalletConnect `platforms` (and wallet name/icon) changes, so the list updates when the approved namespaces change.

  **DX**

  - `@kheopskit/react` ships a `"use client"` banner, so `KheopskitProvider`, `useWallets` and `useAccounts` can be imported directly into a Next.js App Router Server Component without a manual client-boundary wrapper.
  - New public exports: `isInjectedWallet` (the complement of `isWalletConnectWallet`, from `@kheopskit/core` and each platform entry point), plus `parseWalletAccountId` and `isValidWalletId` from `@kheopskit/core`.
  - `KheopskitError.walletId` is now typed `WalletId` instead of `string`.
  - Both packages declare `"sideEffects": false` and split their `types` per `import`/`require` condition for correct ESM/CJS type resolution.
  - `KheopskitProvider` warns in development when it receives a new `config` reference on each render — the footgun that recreates the store and re-subscribes every render. Pass a stable config (module scope, `useMemo`, or `createKheopskit`).

### Patch Changes

- Updated dependencies [[`75333cf`](https://github.com/kheopskit/kheopskit/commit/75333cfa6636edc3b32070136367ef01fef0a9ed)]:
  - @kheopskit/core@5.0.0
  - @kheopskit/react@5.0.0

## 5.0.0

### Major Changes

- WalletConnect is now a single, platform-less connector instead of one wallet per platform.

  A WalletConnect session is shared across every namespace and is established in a single pairing, so `wallets` now contains exactly one `WalletConnectWallet` (`type: "walletconnect"`, no `platform`) with a `platforms: WalletPlatform[]` array of the namespaces the live session actually approved. Its accounts still appear in `accounts`, each carrying its own `platform`.

  This fixes the previous behaviour where each platform showed its own "WalletConnect" connect button — only the first did anything, and disconnecting one tore down the whole session.

  BREAKING CHANGES:

  - Removed `AppKitWallet`, `PolkadotAppKitWallet`, `EthereumAppKitWallet`, `SolanaAppKitWallet`. Use `WalletConnectWallet` together with the `isWalletConnectWallet(wallet)` type guard (exported from `@kheopskit/core` and from each platform entry point).
  - `WalletType` is now `"injected" | "walletconnect"` (`"appKit"` removed).
  - The WalletConnect entry has no `platform` field — narrow with `isWalletConnectWallet(wallet)` before reading `wallet.platform`. Per-platform wallet filters (`wallets.filter(w => w.platform === "polkadot")`) no longer match it; find it with `wallets.find(isWalletConnectWallet)`.
  - Connect/disconnect are session-wide: connecting opens one modal and the wallet approves whichever namespaces it supports; a namespace cannot be added to a live session (disconnect and re-pair to change the approved set).

### Patch Changes

- [`ef02b3a`](https://github.com/kheopskit/kheopskit/commit/ef02b3ade87c04c1732e746f4490b70b94b85451) Thanks [@0xKheops](https://github.com/0xKheops)! - fix: wallet connect ethereum

- Updated dependencies [[`ef02b3a`](https://github.com/kheopskit/kheopskit/commit/ef02b3ade87c04c1732e746f4490b70b94b85451)]:
  - @kheopskit/core@5.0.0
  - @kheopskit/react@5.0.0

## 4.0.0

### Major Changes

- [`e431cf5`](https://github.com/kheopskit/kheopskit/commit/e431cf5264de6b91dbecd53472d010717f1fab5a) Thanks [@0xKheops](https://github.com/0xKheops)! - Version unification: @kheopskit/core, @kheopskit/react and the repository release tag now share a single version number, starting at 4.0.0, and will stay in lockstep going forward.

  The version-alignment bump on its own introduces no API changes; this release also ships the Solana + plugin-architecture work (see the accompanying changeset), which **is** breaking. Consumers must update their ranges when upgrading: `@kheopskit/core` `^1.x` → `^4.0.0`, `@kheopskit/react` `^3.x` → `^4.0.0`.

- [#53](https://github.com/kheopskit/kheopskit/pull/53) [`4971fdc`](https://github.com/kheopskit/kheopskit/commit/4971fdc7c453ea93f0a559c5a7fca92408193ed6) Thanks [@0xKheops](https://github.com/0xKheops)! - Add Solana support and move to a plugin / subpath-exports architecture so dapps install only the SDKs for the platforms they use.

  **New: Solana** — injected wallets via the Wallet Standard, WalletConnect via Reown AppKit. Solana accounts expose `@solana/kit` signer interfaces (`signer` / `getSigner(chain)`).

  **Breaking: platforms are now plugins.** Each platform lives behind its own entry point and brings its own optional peer dependencies. A Polkadot-only dapp never pulls Ethereum/Solana code or their SDKs (`viem`, `@solana/kit`, `mipd`, `@wallet-standard/*`) into its bundle or type-check.

  Migration:

  ```diff
  - import { getKheopskit$ } from "@kheopskit/core";
  + import { getKheopskit$ } from "@kheopskit/core";
  + import { polkadot } from "@kheopskit/core/polkadot";
  + import { solana } from "@kheopskit/core/solana";

    getKheopskit$({
  -   platforms: ["polkadot", "solana"],
  -   polkadotAccountTypes: ["sr25519"],
  -   solanaChain: "solana:devnet",
  +   platforms: [
  +     polkadot({ accountTypes: ["sr25519"] }),
  +     solana({ chain: "solana:devnet" }),
  +   ],
    });
  ```

  - `config.platforms` takes plugin objects (from `@kheopskit/core/<platform>`), and is required (no default).
  - `polkadotAccountTypes` and `solanaChain` move into `polkadot({ accountTypes })` and `solana({ chain })`.
  - Platform types (`PolkadotAccount`, `EthereumAccount`, `SolanaAccount`, `WalletAccount`, …) are exported from the platform entry points, not the package root.
  - `viem` is now an (optional) peer dependency instead of a bundled dependency; `mipd` and `@wallet-standard/*` likewise. Install the SDKs for the platforms you use (see README).
  - React: `useWallets()` returns the SDK-free base shapes; call `useWallets<typeof platforms>()` to recover platform-precise account/wallet types (React contexts cannot be generic).

  Address validation in core is unchanged — it now uses `@scure/base` + `@noble/hashes` directly instead of the platform SDKs.

- [#53](https://github.com/kheopskit/kheopskit/pull/53) [`4971fdc`](https://github.com/kheopskit/kheopskit/commit/4971fdc7c453ea93f0a559c5a7fca92408193ed6) Thanks [@0xKheops](https://github.com/0xKheops)! - v4 API ergonomics and breaking-change cleanup (landed alongside the Solana / plugin work).

  **Breaking**

  - `wallet.disconnect()` now returns `Promise<void>` (was `() => void`). It awaits the underlying provider/extension disconnect and rejects on failure, so disconnect errors are no longer silently swallowed. Fire-and-forget call sites keep working.
  - Injected wallet identifier fields are unified to `wallet.sourceId` (was `providerId` on Ethereum, `walletStandardId` on Solana, `extensionId` on Polkadot). The value is unchanged per platform.
  - Wallet operations throw a typed `KheopskitError` (with a stable `.code`: `WALLET_ALREADY_CONNECTED`, `WALLET_NOT_CONNECTED`, `FEATURE_NOT_SUPPORTED`, `NO_SESSION`, `NO_PROVIDER`) instead of an ad-hoc `Error`.
  - `account.walletId` is now branded `WalletId` (was `string`).
  - Internal hydration/cache plumbing (`hydrateAccount`, `hydrateWallet`, `getCachedIcon`, `acceptsCachedAccount`, `clearCachedObservable`, …) moved from the package root to `@kheopskit/core/internal` and is no longer part of the semver-stable public API.

  **Added**

  - `createKheopskit({ platforms })` (`@kheopskit/react`) returns a `KheopskitProvider` plus `useWallets` / `useAccounts` hooks already typed to your platform tuple — no more repeating `useWallets<typeof platforms>()`. A standalone `useAccounts` hook is also exported.
  - New public exports from `@kheopskit/core`: `WalletId`, `getWalletId`, `parseWalletId`, `WalletAccountId`, `getWalletAccountId`, `KheopskitError`, `KheopskitErrorCode`, `isValidAddress`. Per-platform address validators are exported from the platform entries: `isEthereumAddress` (`/ethereum`), `isSs58Address` (`/polkadot`), `isSolanaAddress` (`/solana`).
  - The three `*AppKitWallet` types are now aliases of a single generic `AppKitWallet<P>`.

  **Fixed**

  - WalletConnect (AppKit) wallets now clear their cached account observables on `disconnect`, so a later reconnect rebuilds against the fresh session instead of a stale provider closure (previously only injected wallets did this). The Ethereum AppKit account cache is keyed per wallet id instead of a shared static key.
  - Solana AppKit accounts now report the clusters the WalletConnect session actually advertises (falling back to the configured chain).
  - `KheopskitState` change-detection now also reacts to Solana `chains` and Polkadot key-type changes (previously only Ethereum `chainId`).

### Patch Changes

- [`875a5da`](https://github.com/kheopskit/kheopskit/commit/875a5da787785d7d73e9beb3b4011f45098ff126) Thanks [@0xKheops](https://github.com/0xKheops)! - Fix WalletConnect accounts not appearing for Substrate. Reown AppKit never populates `getAccount("polkadot").allAccounts` (the polkadot namespace has no native AppKit adapter), so connected sessions reported zero accounts and no signer was available. Polkadot accounts are now derived from the WalletConnect session namespaces (CAIP-10 entries, deduplicated across chains), which is the authoritative source and works on all AppKit 1.8.x versions.

- Updated dependencies [[`e431cf5`](https://github.com/kheopskit/kheopskit/commit/e431cf5264de6b91dbecd53472d010717f1fab5a), [`4971fdc`](https://github.com/kheopskit/kheopskit/commit/4971fdc7c453ea93f0a559c5a7fca92408193ed6), [`4971fdc`](https://github.com/kheopskit/kheopskit/commit/4971fdc7c453ea93f0a559c5a7fca92408193ed6), [`875a5da`](https://github.com/kheopskit/kheopskit/commit/875a5da787785d7d73e9beb3b4011f45098ff126)]:
  - @kheopskit/core@4.0.0
  - @kheopskit/react@4.0.0

## 0.2.1

### Patch Changes

- Updated dependencies [[`6f42b72`](https://github.com/kheopskit/kheopskit/commit/6f42b72b2335acd7053b1811f5aa69eed28768f6)]:
  - @kheopskit/react@3.0.0
  - @kheopskit/core@1.0.0

## 0.2.0

### Minor Changes

- [#35](https://github.com/kheopskit/kheopskit/pull/35) [`728c5e5`](https://github.com/kheopskit/kheopskit/commit/728c5e5dd09af5614a12667bdafaa189a4fe4ac7) Thanks [@0xKheops](https://github.com/0xKheops)! - polkadot account type filter

### Patch Changes

- Updated dependencies [[`728c5e5`](https://github.com/kheopskit/kheopskit/commit/728c5e5dd09af5614a12667bdafaa189a4fe4ac7)]:
  - @kheopskit/core@0.2.0
  - @kheopskit/react@2.0.0

## 0.1.2

### Patch Changes

- Updated dependencies [[`6fb777a`](https://github.com/kheopskit/kheopskit/commit/6fb777ad9605465050a2e477084c6be7426c4abf)]:
  - @kheopskit/core@0.1.2
  - @kheopskit/react@1.0.1

## 0.1.1

### Patch Changes

- Updated dependencies [[`bd76383`](https://github.com/kheopskit/kheopskit/commit/bd763833afea4443923fe7f9592471ab73af676d)]:
  - @kheopskit/core@0.1.1
  - @kheopskit/react@1.0.1

## 0.1.0

### Minor Changes

- [#29](https://github.com/kheopskit/kheopskit/pull/29) [`27518cf`](https://github.com/kheopskit/kheopskit/commit/27518cf85af04fcc617365193fe885a4f9184fcd) Thanks [@0xKheops](https://github.com/0xKheops)! - feat: SSR support with cookie-based storage and storageKey namespace option

### Patch Changes

- Updated dependencies [[`27518cf`](https://github.com/kheopskit/kheopskit/commit/27518cf85af04fcc617365193fe885a4f9184fcd)]:
  - @kheopskit/react@1.0.0
  - @kheopskit/core@0.1.0

## 0.0.27

### Patch Changes

- [#27](https://github.com/kheopskit/kheopskit/pull/27) [`db07cec`](https://github.com/kheopskit/kheopskit/commit/db07cec441b9c7ddb8fdc1e0efdedfcb83246b2f) Thanks [@0xKheops](https://github.com/0xKheops)! - bump dependencies and improve performance

## 0.0.26

### Patch Changes

- Updated dependencies [[`b3d5f98`](https://github.com/kheopskit/kheopskit/commit/b3d5f989a33f9c13f56833f71494df5091c4930c), [`cd73eb1`](https://github.com/kheopskit/kheopskit/commit/cd73eb18840a69b49238629051450eca26b9e275)]:
  - @kheopskit/core@0.0.21
  - @kheopskit/react@0.0.25

## 0.0.25

### Patch Changes

- Updated dependencies [[`920ed5b`](https://github.com/kheopskit/kheopskit/commit/920ed5babefc6d38ddc18bde3d68ff945cd1a0af)]:
  - @kheopskit/react@0.0.24

## 0.0.24

### Patch Changes

- [`87bbfb0`](https://github.com/kheopskit/kheopskit/commit/87bbfb016b15bd0378a62943ccbe1403a6e5d07e) Thanks [@0xKheops](https://github.com/0xKheops)! - test: changeset2

- [`87bbfb0`](https://github.com/kheopskit/kheopskit/commit/87bbfb016b15bd0378a62943ccbe1403a6e5d07e) Thanks [@0xKheops](https://github.com/0xKheops)! - test: changeset

- Updated dependencies [[`87bbfb0`](https://github.com/kheopskit/kheopskit/commit/87bbfb016b15bd0378a62943ccbe1403a6e5d07e)]:
  - @kheopskit/core@0.0.20
  - @kheopskit/react@0.0.23

## 0.0.23

### Patch Changes

- [`e68aaa5`](https://github.com/kheopskit/kheopskit/commit/e68aaa5019630b03660d1cb5e95a9188cf972ebf) Thanks [@0xKheops](https://github.com/0xKheops)! - test: changeset

- Updated dependencies [[`e68aaa5`](https://github.com/kheopskit/kheopskit/commit/e68aaa5019630b03660d1cb5e95a9188cf972ebf)]:
  - @kheopskit/core@0.0.19
  - @kheopskit/react@0.0.22

## 0.0.22

### Patch Changes

- Updated dependencies [[`a35e7f9`](https://github.com/kheopskit/kheopskit/commit/a35e7f9808bd215088dbfb7747d217622e429618)]:
  - @kheopskit/react@0.0.21

## 0.0.21

### Patch Changes

- [`fa9a13e`](https://github.com/kheopskit/kheopskit/commit/fa9a13edfc5dbee8a4093dd2079929880049ed23) Thanks [@0xKheops](https://github.com/0xKheops)! - feat: root changeset

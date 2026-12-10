---
name: wallet-connection
description: TLA+ model of one injected wallet's connect, disconnect and auto-reconnect flows, checked with TLC in about 5 s. Use before changing or reviewing code it covers (injectedWallets.ts, wallets.ts, reconnectPolicy.ts, store remember/forget, kheopskit.ts placeholders), when a race between connect(), disconnect(), the extension and page load is suspected, or to recheck the model after those files changed.
---

# Wallet connection model

`WalletConnection.tla` models one injected wallet in `@kheopskit/core`: the user's `connect()` and `disconnect()` (with abort signals), the extension's answers, auto-reconnect on page load, the store's `remembered` list, the placeholder shown while the extension is missing during hydration, store subscribers that call back in, and a kheopskit$ run ending and a new one starting. TLC explores every order of these steps within the bounds in `WalletConnection.cfg`.

## Properties

| Property | Holds when | Harm when broken |
| --- | --- | --- |
| `DisconnectSticks` | Once `disconnect()` resolves, the wallet stays disconnected and forgotten until the app calls `connect()` again. | A wallet the user disconnected comes back, now or on the next load, and the site sees their accounts again. |
| `ConnectedIsRemembered` | A wallet the live run holds connected, with its extension present, is in the store's `remembered` list. | The next load does not restore a wallet that shows connected. |
| `AutoReconnectAsksOnce` | Auto-reconnect starts at most one platform connect per run. | The extension prompts again and again on load. |
| `AskedOnce` | The run waits on at most one platform connect at a time. | Two extension prompts for one connect. |

## Does a change touch the model?

Last confirmed in sync with the code at commit **`7ce8df7`**. List what changed since:

```bash
git log --oneline 7ce8df7..HEAD -- packages/core/src/api/injectedWallets.ts packages/core/src/api/wallets.ts packages/core/src/api/reconnectPolicy.ts packages/core/src/api/store.ts packages/core/src/api/kheopskit.ts packages/core/src/api/liveActions.ts packages/core/src/utils/createStore.ts packages/core/src/utils/createHydrationBuffer.ts
```

A change touches the model when it alters a function in this map. Each operator in the spec names its code too. The model's `status` is the engine's `Connection` for the wallet: `"none"` is no map entry (`!current`), `"failed"` is a `disconnected` entry with an error, and the other values keep their code names.

| Code (under `packages/core/src/`) | Model |
| --- | --- |
| `api/injectedWallets.ts` `connect`, `join`, `startConnect`, `untilSettled` | `EngineConnect`, `Join`, `StartConnect`, `queued` calls woken in `Microtask` |
| `api/injectedWallets.ts` `disconnect`, `disconnectConnected`, `forgetAndDisconnect` | `Disconnect`, `FinishDisconnectOther`, `AskPlatformDisconnect`, `PlatformDisconnects`, `PlatformRefusesDisconnect` |
| `api/injectedWallets.ts` the `startConnect` answer handlers, the abort listener, `Connecting.abort` | `PlatformGrants`, `PlatformRefuses`, `AbortAttempt`, `GuardedAbort`, `UserAbort` |
| `api/injectedWallets.ts` `abortConnectsOfSourcesThatLeft`, teardown | `ExtensionLeaves`, `ExtensionJoins`, `RunEnds` |
| `api/wallets.ts` `settleOnUserCall`, `reconnect`, `subAutoReconnect` | `AppConnect`/`AppDisconnect` (policy settle), `AutoReconnectDue`, `AutoReconnect`, `autoCatch` in `Microtask` |
| `api/reconnectPolicy.ts` `createReconnectPolicy`, `reconnectCandidates$` | `policySettled`, `candidate` (set at `RunStarts`, cleared by `Forget`) |
| `api/store.ts` `rememberWallet`, `forgetWallet`; `utils/createStore.ts` `update` (emits synchronously) | `Remember`, `Forget`, and the `frame` pause where `ObserverConnects` and `ObserverDisconnects` can call back in |
| `api/kheopskit.ts` `deferToLive`, `whenLive`, `settleWithState` entry; `utils/createHydrationBuffer.ts` placeholders | `AppConnect`/`AppDisconnect` `hydrating` branches, `ph` calls, `HydrationEnds` |
| `api/liveActions.ts` `walletActions` | user steps act only while `live`; it looks the wallet up a microtask later, so instance wallets never re-enter during a store write (see Scope) |

## Run

```bash
.claude/skills/wallet-connection/scripts/check.sh
```

It installs the pinned TLC 1.7.4 and Java (Temurin 25) with `mise` on first use, or uses `TLA2TOOLS` and `JAVA` when set. Expected today: `Model checking completed. No error has been found.` with about 480,000 distinct states. A violation prints the invariant and the TLC action of each step.

`node .claude/skills/wallet-connection/scripts/mutants.mjs` reapplies five one-line breaks of the code to copies of the spec and expects each one caught. Run it after editing the spec, to show the check can still fail.

`check.sh Chart.cfg` checks small bounds (261 states, one platform connect). Use it to draw the whole flow.

`check.sh` also takes a config path anywhere, such as a copy with one property removed. TLC stops at the first property that breaks, so check the others on such a copy.

## Read every result with /statechart

Copy `WalletConnection.tla`, the config you ran and the view module `view.mjs` to a scratch folder outside the repo, and give them to `/statechart`. A violation comes back as its shortest path in plain words; replay that path, since `check.sh` runs TLC on many workers and can print a longer one. A pass on `Chart.cfg` comes back as a chart of how the wallet moves between states. The main config exceeds the chart's state budget, so it gives paths only, and after the first break it may list other properties under "Rules not checked": check them with `check.sh` on a copy of the config without the broken one.

## Real bug or modeling error

Replay the path against the real code, one test step per model step, before you call it a bug. `replays/findings.test.ts` shows the pattern for both layers: `kheopskitRun$` with a mocked Wallet Standard registry or `createFakePolkadotExtension` (seed the store with `setCachedState([cachedWalletOf(...)])` for a placeholder, plus `rememberWallet` for an auto-reconnect), and `createInjectedWallets$` with a deferred platform disconnect. Copy a replay into `packages/core/src/api/` and run it from the repo root, where `vitest.config.ts` sets up jsdom: `pnpm vitest run packages/core/src/api/<file>`. Count a replay as failing only when it fails at its final assertion. Delete the copy afterwards.

- The replay shows the bad state: a real bug. Report it with the path in the code's words, and put the model back to match the code before the change under review. Change the property or the model only if the user decides the behavior is intended.
- The replay does not: the model is wrong. Find the step whose atomicity or guard differs from the code, fix the model, and rerun.

## Known findings

Three scenario switches in `WalletConnection.cfg` are `FALSE`, so the main check passes. `Findings.cfg` turns them all on; `check.sh Findings.cfg` stops at the first break, `DisconnectSticks`. On a copy without it, `ConnectedIsRemembered` breaks too, and the other two properties hold. Each switch on its own breaks `DisconnectSticks`. Each finding replays on the real code in `replays/findings.test.ts`, where all four tests (A to D) fail today.

- **A, `LeavesWhileHeld`**: the extension leaves the registry while the wallet is connected, during hydration (Wallet Standard `unregister`). The wallet shows as a placeholder, and its `disconnect()` only forgets the wallet. When the extension registers again, the wallet shows connected but forgotten, and the platform disconnect was never called.
- **B, `DisconnectWhilePlaceholderConnectWaits`**: on a placeholder, the app calls `connect()` and then `disconnect()`. The disconnect resolves, then the extension injects and the earlier connect runs: the wallet ends connected and remembered.
- **C, `DisconnectWhileConnectWaitsOnDisconnect`**: a `connect()` called while a platform disconnect is pending waits for that disconnect. A `disconnect()` called after it joins the pending one and resolves, and then the waiting connect asks the extension again: connected and remembered.
- **D, not modeled**: on a placeholder, `disconnect()` is called through a `createKheopskit` instance, and the extension registers a few microtasks later in the same task, before the wrapper looks the wallet up. Auto-reconnect has already asked the extension, so the placeholder's `disconnect()` only forgets the wallet and resolves; on the grant the wallet ends connected and remembered. The model treats registration and publication of the live wallet as one step, so it cannot reach this; tracking the published wallet separately is the follow-up.

When a fix lands, set its switch to `TRUE` in `WalletConnection.cfg`, rerun, and drop the finding from this list and its replay. Every constant the spec declares stays assigned in all three configs; to retire a switch, remove it from the spec and from every config in the same change.

## Scope and assumptions

- One injected wallet. The engine keys all state by wallet id, so wallets do not interact. WalletConnect is out of scope.
- The app calls the wallets that a `kheopskitRun$` state publishes, after that state is published, or calls them from a store subscriber. A call made in the same task as a registry change, before the new state is published, is not modeled. Apps get their wallets from `createKheopskit` instances, whose `liveActions.ts` wrapper looks the wallet up a few microtasks after the call: a call made after the registry change sees the new state and cannot re-enter during a store write, but a registry change that lands in the caller's task between the call and that lookup still hits the gap (finding D). Before reporting a violation that needs a store subscriber's call (`ObserverConnects`, `ObserverDisconnects`) as user-facing, replay it through an instance's wallets.
- Every platform disconnect can stay pending and can be refused. Only Solana has a platform disconnect today; Polkadot and Ethereum finish it one continuation later. A violation that needs a refused disconnect, or an extension answer or registry change while the disconnect is pending, applies to Solana only. Calls made in the same task land in the pending window on every platform: finding C replays on Polkadot too.
- A run ends, hydration ends, and the extension leaves or joins, only once pending continuations have run.
- `remembered` changes only through the modeled code: not from another tab (`utils/createStore.ts` syncs storage events), and not from the app calling `store.rememberWallet` or `store.forgetWallet`.
- Bounds: 2 runs, 3 platform connects, 2 platform disconnects, 4 app calls (1 of them from a store subscriber), 2 registry changes. A pass covers these bounds only.
- A synchronous JavaScript run is one step, split at each store write so a subscriber can call in (one level deep). Promise continuations run in any order among themselves. The app can call or abort between them, but every one of them runs before the next extension answer or registry change.
- Hydration's timers and settle rules are not modeled: it can end at any such point.
- `disconnect()` counts as resolved when the engine's promise settles. The `kheopskit.ts` wait for a matching state (`whenState`, `supersede`) is not modeled, nor is the connect promise's resolution.
- A store write never throws (the code tolerates write failures; the model does not explore them).

## Keep it in sync

When you review or make a change to covered code:

1. Mirror it in the operator the map names, keeping one JavaScript synchronous run per step.
2. Run `check.sh`. Once it passes, run `mutants.mjs`; it means nothing while the check already fails. Update a mutant whose text no longer matches the spec, so each one still mirrors its line of code.
3. Replay any new violation before reporting it.
4. Move the sync commit above to the new `HEAD` only after you have read every covered function changed since the old one and confirmed that the model describes it.

For drift found later, after changes that skipped this check, use `/maintain-formal-verification-skill`.

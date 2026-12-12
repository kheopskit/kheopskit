---
name: wallet-connection
description: TLA+ model of one injected wallet's connect, disconnect and auto-reconnect flows, checked with TLC in about 5 s. Use before changing or reviewing code it covers (injectedWallets.ts, deferredConnects.ts, wallets.ts, reconnectPolicy.ts, store remember/forget, kheopskit.ts placeholders), when a race between connect(), disconnect(), the extension and page load is suspected, or to recheck the model after those files changed.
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

The model includes the automatic reconnect fixes following **`e34a65e`** on main. This command lists changes from that baseline, including those fixes.

```bash
git log --oneline e34a65e..HEAD -- packages/core/src/api/injectedWallets.ts packages/core/src/api/deferredConnects.ts packages/core/src/api/wallets.ts packages/core/src/api/reconnect.ts packages/core/src/api/reconnectPolicy.ts packages/core/src/api/store.ts packages/core/src/api/kheopskit.ts packages/core/src/api/liveActions.ts packages/core/src/api/instance.ts packages/core/src/utils/createStore.ts packages/core/src/utils/createHydrationBuffer.ts
```

A change touches the model when it alters a function in this map. The model's `status` is the engine's `Connection` for the wallet: `"none"` is no map entry (`!current`), `"failed"` is a `disconnected` entry with an error, and the other values keep their code names.

The registry, the engine and the app can disagree briefly. `present` tracks registry membership. `retained` means this run has a disconnect function for the cached id, even while the extension is missing. `published` tracks what the latest state shows (`"live"`, `"placeholder"` or `"absent"`). Registry changes update the engine first. `Publish` changes the wallet the app can call and wakes placeholder connects when the live wallet appears.

| Code (under `packages/core/src/`) | Model |
| --- | --- |
| `api/injectedWallets.ts` `connect`, `join`, `startConnect`, `untilSettled` | `EngineConnect`, `JoinPending`, `Join`, `StartConnect`, `queued` and `retry` calls woken in `Microtask` |
| `api/injectedWallets.ts` `disconnect`, `disconnectConnected`, `forgetAndDisconnect` | `Disconnect`, `FinishDisconnectOther`, `AskPlatformDisconnect`, `PlatformDisconnects`, `PlatformRefusesDisconnect` |
| `api/injectedWallets.ts` `publishConnected`, the `startConnect` answer handlers, the abort listener, `Connecting.abort` | `PlatformGrants`, `PlatformRefuses`, `AbortAttempt`, `GuardedAbort`, `UserAbort` |
| `api/injectedWallets.ts` `abortConnectsOfSourcesThatLeft`, teardown | `ExtensionLeaves`, `ExtensionJoins`, `RunEnds` |
| `api/deferredConnects.ts` `defer`, `cancel` | `Cancel` marks earlier `ph`, `queued` or `retry` calls done, even between a wake and its `Microtask`. Later calls get new entries. |
| `api/wallets.ts` `settleOnUserCall`, `reconnect`, `subAutoReconnect` | `AppConnect`/`AppDisconnect` (policy settle), `AutoReconnectDue`, `AutoReconnect` |
| `api/reconnect.ts` `forgetRevokedWallet`, `AccessRevoked` | `PlatformRefuses` forgets denied restores. A waiting click can retry lost access via `Microtask`. A refused prompt ends the attempt and shows an error if the click is still active. |
| `api/reconnectPolicy.ts` `createReconnectPolicy`, `reconnectCandidates$` | `policySettled`, `candidate` (set at `RunStarts`, cleared by `Forget`) |
| `api/store.ts` `rememberWallet`, `forgetWallet`; `utils/createStore.ts` `update` (emits synchronously) | `Remember`, `Forget`, and the `frame` pause for `ObserverConnects` and `ObserverDisconnects` only when `remembered` changes |
| `api/kheopskit.ts` `deferToLive`, `whenLive`, `settleWithState`, `injectedDisconnects`, `debounceTime` and `latest`, plus `utils/createHydrationBuffer.ts` placeholders | `AppConnect` and `AppDisconnect` dispatch on `published`, `retained` supplies the placeholder disconnect, `Publish`, `HydrationEnds` |
| `api/liveActions.ts` `walletActions` | user steps represent dispatch to the published wallet after the wrapper lookup (see Scope) |

## Run

```bash
.claude/skills/wallet-connection/scripts/check.sh
```

It installs the pinned TLC 1.7.4 and Java (Temurin 25) with `mise` on first use, or uses `TLA2TOOLS` and `JAVA` when set. Expect `Model checking completed. No error has been found.` with 914,828 distinct states. A violation prints the invariant and the TLC action of each step.

`node .claude/skills/wallet-connection/scripts/mutants.mjs` checks ten deliberate regressions on copies of the spec. It isolates each disconnect race with one scenario switch enabled in a copy of `Findings.cfg` and runs six other mutations against the main config.

`check.sh Findings.cfg` checks all four races together in one run (23,042 distinct states). `check.sh Chart.cfg` uses one platform connect and no registry changes (386 distinct states) to draw the flow.

`check.sh` also takes a config path anywhere, such as a copy with one property removed. TLC stops at the first property that breaks, so check the others on such a copy.

## Read every result with /statechart

Copy `WalletConnection.tla`, the config you ran and the view module `view.mjs` to a scratch folder outside the repo, and give them to `/statechart`. A violation comes back as its shortest path in plain words; replay that path, since `check.sh` runs TLC on many workers and can print a longer one. A pass on `Chart.cfg` comes back as a chart of how the wallet moves between states. The main config exceeds the chart's state budget, so it gives paths only, and after the first break it may list other properties under "Rules not checked": check them with `check.sh` on a copy of the config without the broken one.

## Real bug or modeling error

Replay the path against the real code, one test step per model step, before you call it a bug. Run the existing regressions from the repo root with jsdom:

```bash
pnpm vitest run packages/core/src/api/connectionRaces.test.ts packages/core/src/api/injectedWallets.test.ts
```

Use `connectionRaces.test.ts` for the mocked Wallet Standard registry, `createFakePolkadotExtension` or a `createKheopskit` instance. Seed `setCachedState([cachedWalletOf(...)])` for a placeholder and `rememberWallet` for auto-reconnect. Use `injectedWallets.test.ts` for a deferred platform disconnect. Check that a replay reaches its intended assertion.

- The replay shows the bad state: a real bug. Report it with the path in the code's words, and put the model back to match the code before the change under review. Change the property or the model only if the user decides the behavior is intended.
- The replay does not: the model is wrong. Find the step whose atomicity or guard differs from the code, fix the model, and rerun.

## Disconnect regressions

All four switches are enabled in the main check. The mutants restore the old behavior and print the path that breaks `DisconnectSticks`.

| Scenario | What the check exercises |
| --- | --- |
| A, `LeavesWhileHeld` | A connected extension unregisters. The placeholder uses the retained disconnect even while the extension is missing. |
| B, `DisconnectWhilePlaceholderConnectWaits` | Disconnect cancels earlier placeholder connects before they can ask the extension. With no retained wallet, disconnect only needs to forget the id after cancellation. |
| C, `DisconnectWhileConnectWaitsOnDisconnect` | A second disconnect cancels connects queued behind the first, including a continuation that has yet to run. |
| D, `DisconnectBeforeLivePublication` | The extension registers and auto-reconnect starts. A disconnect reaching the still-published placeholder uses the retained disconnect to abort the attempt. |

A and D restore the same mistake in isolation by making placeholder disconnects only forget. In D, look for `ExtensionJoins → AutoReconnect → UserDisconnect` before `Publish`. TLC can stop as soon as disconnect resolves with a connect still in progress. The instance replay grants that connect to check the final state.

## Scope and assumptions

- One cached injected wallet, initially remembered or forgotten. The model tracks one id and one extension at a time. WalletConnect is out of scope.
- The app calls the last published wallet. An instance cancels earlier injected connects for that id synchronously at disconnect entry, then looks up the wallet a few microtasks later. The model allows dispatch on either side of publication without counting those microtasks. It tracks the published wallet kind only. Status is the engine's current status.
- Store subscribers can call back into the run directly. Instance wrappers cannot re-enter during a store write. Replay paths involving `ObserverConnects` or `ObserverDisconnects` through an instance before reporting them as user-facing. Direct subscribers to the internal engine stream are outside the model, so `publishConnected` and its guarded remember are one step up to a store write.
- Every platform disconnect can stay pending and can be refused. Only Solana has a platform disconnect today; Polkadot and Ethereum finish it one continuation later. A violation that needs a refused disconnect, or an extension answer or registry change while the disconnect is pending, applies to Solana only. Calls made in the same task land in the pending window on every platform: finding C replays on Polkadot too.
- A run ends, hydration ends or the registry changes only after pending continuations and publication. Run start and hydration end include their publication.
- `remembered` changes only through the modeled code: not from another tab (`utils/createStore.ts` syncs storage events), and not from the app calling `store.rememberWallet` or `store.forgetWallet`.
- Bounds: 2 runs, 3 platform connects, 2 platform disconnects, 4 app calls (1 of them from a store subscriber), 2 registry changes. A pass covers these bounds only.
- A synchronous JavaScript run is one step, split when a store update emits so a subscriber can call in (one level deep). Promise continuations run in any order among themselves. The app can call or abort between them, but every one of them runs before the next extension answer or registry change.
- Hydration's timers and settle rules are not modeled: it can end at any such point.
- `disconnect()` counts as resolved when the engine's promise settles. The `kheopskit.ts` wait for a matching state (`whenState`, `supersede`) is not modeled, nor is the connect promise's resolution.
- A store write never throws (the code tolerates write failures; the model does not explore them).

## Keep it in sync

When you review or make a change to covered code:

1. Mirror it in the operator the map names, keeping one JavaScript synchronous run per step.
2. Run `check.sh`. Once it passes, run `mutants.mjs`; it means nothing while the check already fails. Update a mutant whose text no longer matches the spec, so each one still mirrors its line of code.
3. Replay any new violation before reporting it.
4. Update the main baseline above and name the changes included after it only after you have read every covered function changed since the old one and confirmed that the model describes it.

For drift found later, after changes that skipped this check, use `/maintain-formal-verification-skill`.

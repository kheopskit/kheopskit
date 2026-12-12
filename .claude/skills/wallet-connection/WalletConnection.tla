---------------------------- MODULE WalletConnection ----------------------------
(***************************************************************************)
(* One injected wallet's connect and disconnect flows in @kheopskit/core.  *)
(* Every operator names the code it mirrors; paths are relative to         *)
(* packages/core/src/api/.                                                  *)
(*                                                                         *)
(* Atomicity: one JavaScript synchronous run is one step. A step that      *)
(* writes the store pauses (`frame`) so a store.observable subscriber can  *)
(* call connect() or disconnect() before the run goes on, as it can in the *)
(* code (utils/createStore.ts emits synchronously). Promise continuations  *)
(* are microtasks (`mq`): they run in any order, and all of them run       *)
(* before the next platform answer or registry change. The app can call    *)
(* or abort between them.                                                  *)
(***************************************************************************)
EXTENDS Naturals, Sequences, FiniteSets

CONSTANTS
    MaxRuns,            \* kheopskit$ subscriptions started, one after the other
    MaxAttempts,        \* platform connect calls
    MaxDisconnects,     \* platform disconnect calls
    MaxUserCalls,       \* connect() and disconnect() calls by the app
    MaxObserverCalls,   \* of those, calls made from a store.observable subscriber
    MaxSourceChanges,   \* times the extension leaves or joins the registry
    LeavesWhileHeld,    \* the extension may leave the registry while the wallet is connected or disconnecting
    DisconnectWhilePlaceholderConnectWaits, \* the app may call disconnect() while a placeholder connect() waits for the extension
    DisconnectBeforeLivePublication, \* disconnect() reaches a placeholder after injection but before publication
    DisconnectWhileConnectWaitsOnDisconnect \* the app may call disconnect() while a connect() waits for a pending disconnect

VARIABLE s

None == [k |-> "none"]

\* Settled promises and answered attempts keep no history, so equal futures share one state
DoneCall          == [kind |-> "done", a |-> 0, d |-> 0, sig |-> FALSE, done |-> TRUE, fresh |-> FALSE, run |-> 0]
AnsweredAttempt   == [run |-> 0, anchored |-> TRUE, waiting |-> 0, answered |-> TRUE, aborted |-> TRUE, auto |-> FALSE]
AbandonedAttempt  == [run |-> 0, anchored |-> TRUE, waiting |-> 0, answered |-> FALSE, aborted |-> TRUE, auto |-> FALSE]
SettledDisconnect == [run |-> 0, asked |-> TRUE, outcome |-> "settled"]

Init ==
    \E remembered \in BOOLEAN :
    s = [ remembered    |-> remembered, \* store.ts: previous load may have remembered the cached wallet
          present       |-> TRUE,   \* injectedWallets.ts: `present`, the registry lists the extension
          published     |-> "absent", \* kheopskit.ts: wallet kind in the latest debounced state
          retained      |-> FALSE,  \* injectedDisconnects has seen the wallet in this run
          live          |-> FALSE,  \* a kheopskit$ run is subscribed
          run           |-> 0,
          hydrating     |-> FALSE,  \* kheopskit.ts: the cached wallet still shows as a placeholder when absent
          status        |-> "none", \* injectedWallets.ts: Connection of the live run; "none" = no map entry
          cur           |-> 0,      \* attempt (connecting, failed) or disconnect (disconnecting) behind status
          candidate     |-> FALSE,  \* reconnectPolicy.ts: reconnectCandidates$ still lists the wallet
          policySettled |-> FALSE,  \* reconnectPolicy.ts: createReconnectPolicy settledWalletIds has the wallet
          att           |-> << >>,  \* platform connect attempts (Connecting records)
          dis           |-> << >>,  \* platform disconnects (Disconnecting.settled)
          calls         |-> << >>,  \* pending connect()/disconnect() promises the model tracks
          mq            |-> {},     \* microtask queue
          frame         |-> None,   \* synchronous run paused on a store write
          userCalls     |-> 0,
          observerCalls |-> 0,
          sourceChanges |-> 0,
          quiet         |-> FALSE,  \* history: a disconnect() resolved and no connect() was called after it was called
          autoStarts    |-> 0 ]     \* history: platform connects auto-reconnect started in this run

-----------------------------------------------------------------------------
(* Store: store.ts rememberWallet / forgetWallet. A forget also drops the   *)
(* wallet from reconnectCandidates$ for the rest of the run.               *)

Forget(x)   == [x EXCEPT !.remembered = FALSE, !.candidate = FALSE]
Remember(x) == [x EXCEPT !.remembered = TRUE]

CanPause(x) == x.observerCalls < MaxObserverCalls
PauseOnWrite(before, after) ==
    IF before.remembered # after.remembered /\ CanPause(before)
    THEN [after EXCEPT !.frame = [k |-> "store"]]
    ELSE after

Enqueue(x, msgs) == [x EXCEPT !.mq = x.mq \cup msgs]

AddCall(x, c) == [x EXCEPT !.calls = Append(x.calls, c)]

\* deferredConnects.ts: cancel also stops a resumed caller until it enters connect()
Cancel(x, kind) ==
    [x EXCEPT !.calls = [i \in DOMAIN x.calls |->
        IF x.calls[i].kind = kind THEN DoneCall ELSE x.calls[i]]]

-----------------------------------------------------------------------------
(* injectedWallets.ts                                                       *)

\* join(): every caller that passed a signal is a tracked "join" call
SettleJoins(x, a) ==
    [x EXCEPT !.calls = [i \in DOMAIN x.calls |->
        IF x.calls[i].kind \in {"join", "retry"} /\ x.calls[i].a = a
        THEN DoneCall ELSE x.calls[i]]]

\* startConnect(): the AbortController listener
AbortAttempt(x, a) ==
    SettleJoins([x EXCEPT !.status = "none", !.cur = 0, !.att[a] = AbandonedAttempt], a)

\* Connecting.abort(): aborts only while the attempt is still the wallet's connection
GuardedAbort(x, a) ==
    IF x.status = "connecting" /\ x.cur = a THEN AbortAttempt(x, a) ELSE x

\* join()
Join(x, a, sig) ==
    IF sig
    THEN AddCall([x EXCEPT !.att[a].waiting = @ + 1],
                 [kind |-> "join", a |-> a, d |-> 0, sig |-> TRUE, done |-> FALSE, fresh |-> FALSE, run |-> x.run])
    ELSE [x EXCEPT !.att[a].anchored = TRUE]

\* startConnect(): calls adapter.connect synchronously
StartConnect(x, sig, isAuto) ==
    LET a == Len(x.att) + 1
        y == [x EXCEPT !.att = Append(x.att,
                          [run |-> x.run, anchored |-> FALSE, waiting |-> 0, answered |-> FALSE,
                           aborted |-> FALSE, auto |-> isAuto]),
                       !.status = "connecting", !.cur = a,
                       !.autoStarts = @ + (IF isAuto THEN 1 ELSE 0)]
    IN Join(y, a, sig)

\* A manual call during a silent check can retry interactively if access was lost.
JoinPending(x, sig) ==
    IF x.att[x.cur].auto
    THEN AddCall(x, [kind |-> "retry", a |-> x.cur, d |-> 0, sig |-> sig,
                     done |-> FALSE, fresh |-> FALSE, run |-> x.run])
    ELSE Join(x, x.cur, sig)

\* connect()
EngineConnect(x, sig, isAuto) ==
    CASE ~x.live \/ ~x.present     -> x
      [] x.status = "connected"     -> x
      [] x.status = "disconnecting" -> AddCall(x, [kind |-> "queued", a |-> 0, d |-> x.cur, sig |-> sig,
                                                   done |-> FALSE, fresh |-> FALSE, run |-> x.run])
      [] x.status = "connecting"    -> JoinPending(x, sig)
      [] OTHER                      -> StartConnect(x, sig, isAuto)

\* forgetAndDisconnect(): adapter.disconnect is called after the forget
AskPlatformDisconnect(x, d) == [x EXCEPT !.dis[d].asked = TRUE]

\* disconnect() after its forget, for a wallet that was not connected
FinishDisconnectOther(x, f) ==
    LET y == CASE f.st = "failed"     -> IF x.status = "failed" /\ x.cur = f.a
                                         THEN [x EXCEPT !.status = "none", !.cur = 0] ELSE x
               [] f.st = "connecting" -> GuardedAbort(x, f.a)
               [] OTHER               -> x
    IN Enqueue(y, {[t |-> "wake", i |-> f.c, ok |-> TRUE]})

\* disconnect(); `c` is the caller's tracked promise
Disconnect(state, c, pausing) ==
    LET x == Cancel(Cancel(state, "queued"), "retry") IN
    CASE x.status = "connected" ->
            \* disconnectConnected(): disconnecting first, then forgetAndDisconnect()
            LET d == Len(x.dis) + 1
                y == Forget([x EXCEPT !.dis = Append(x.dis, [run |-> x.run, asked |-> FALSE, outcome |-> "pending"]),
                                      !.status = "disconnecting", !.cur = d,
                                      !.calls[c].d = d])
            IN IF pausing /\ x.remembered /\ CanPause(y)
               THEN [y EXCEPT !.frame = [k |-> "forgotConnected", d |-> d, c |-> c, st |-> "", a |-> 0]]
               ELSE AskPlatformDisconnect(y, d)
      [] x.status = "disconnecting" -> [x EXCEPT !.calls[c].d = x.cur]
      [] OTHER ->
            LET y == Forget(x)
                f == [k |-> "forgotOther", d |-> 0, c |-> c, st |-> x.status, a |-> x.cur]
            IN IF pausing /\ x.remembered /\ CanPause(y) THEN [y EXCEPT !.frame = f] ELSE FinishDisconnectOther(y, f)

WaitersOn(x, d) == {i \in DOMAIN x.calls :
                        x.calls[i].kind \in {"dc", "queued"} /\ x.calls[i].d = d /\ ~x.calls[i].done}

-----------------------------------------------------------------------------
(* wallets.ts subAutoReconnect: on every wallet-list emission that shows a *)
(* remembered candidate disconnected, reconnect() runs reconnectPolicy      *)
(* attempt(), which settles the wallet and calls connect() synchronously.  *)
(* It is due as soon as its condition holds and runs before anything else. *)

AutoReconnectDue(x) ==
    /\ x.live /\ x.present /\ x.candidate /\ ~x.policySettled
    /\ x.status \in {"none", "failed", "disconnecting"}

-----------------------------------------------------------------------------
(* Calls from the app. They go through kheopskit.ts settleWithState /       *)
(* deferToLive and wallets.ts settleOnUserCall, which settles the policy.  *)

ConnectIntent(x) ==
    [x EXCEPT !.quiet = FALSE,
              !.calls = [i \in DOMAIN x.calls |-> [x.calls[i] EXCEPT !.fresh = FALSE]]]

AppConnect(x, sig) ==
    LET y == ConnectIntent(x) IN
    IF x.published = "live"
    THEN EngineConnect([y EXCEPT !.policySettled = TRUE], sig, FALSE)
    ELSE AddCall(y, [kind |-> "ph", a |-> 0, d |-> 0, sig |-> sig, done |-> FALSE,
                     fresh |-> FALSE, run |-> x.run])

AppDisconnect(x, pausing) ==
    LET c == Len(x.calls) + 1
        y == AddCall(Cancel(x, "ph"), [kind |-> "dc", a |-> 0, d |-> 0, sig |-> FALSE, done |-> FALSE,
                                       fresh |-> TRUE, run |-> x.run])
    IN IF x.published = "live" \/ x.retained
       THEN Disconnect([y EXCEPT !.policySettled = TRUE], c, pausing)
       ELSE \* No injected wallet yet: forget without calling the engine.
            LET z == Forget(y) IN
            IF pausing /\ x.remembered /\ CanPause(z)
            THEN [z EXCEPT !.frame = [k |-> "forgotPlaceholder", c |-> c]]
            ELSE Enqueue(z, {[t |-> "wake", i |-> c, ok |-> TRUE]})

-----------------------------------------------------------------------------
(* Steps                                                                    *)

\* No synchronous run is in progress: the app's code can run, also before pending continuations
AppCanAct == s.frame = None /\ ~AutoReconnectDue(s)

WalletKind(x) ==
    IF ~x.live THEN "absent"
    ELSE IF x.present THEN "live"
    ELSE IF x.hydrating THEN "placeholder" ELSE "absent"

\* The task is over and its continuations ran: the next click, answer or registry change can come
Idle == s.mq = {} /\ AppCanAct /\ s.published = WalletKind(s)

CanCall == s.published # "absent" /\ s.userCalls < MaxUserCalls

AutoReconnect ==
    /\ AutoReconnectDue(s)
    /\ s' = EngineConnect([s EXCEPT !.policySettled = TRUE], FALSE, TRUE)

UserConnect ==
    /\ AppCanAct /\ CanCall
    /\ \E sig \in BOOLEAN :
         s' = [AppConnect(s, sig) EXCEPT !.userCalls = @ + 1]

Waiting(x, kind) == \E i \in DOMAIN x.calls : x.calls[i].kind = kind

DisconnectAllowed(x) ==
    /\ DisconnectBeforeLivePublication \/ x.published # "placeholder" \/ ~x.present
    /\ DisconnectWhilePlaceholderConnectWaits \/ ~Waiting(x, "ph")
    /\ DisconnectWhileConnectWaitsOnDisconnect \/ ~Waiting(x, "queued")

UserDisconnect ==
    /\ AppCanAct /\ CanCall
    /\ DisconnectAllowed(s)
    /\ s' = AppDisconnect([s EXCEPT !.userCalls = @ + 1], TRUE)

ObserverCanCall == s.frame # None /\ ~AutoReconnectDue(s) /\ CanPause(s) /\ CanCall
ObserverCall(x) == [x EXCEPT !.observerCalls = @ + 1, !.userCalls = @ + 1]

\* A store.observable subscriber calls connect() during a store write
ObserverConnects ==
    /\ ObserverCanCall
    /\ \E sig \in BOOLEAN : s' = AppConnect(ObserverCall(s), sig)

\* A store.observable subscriber calls disconnect() during a store write
ObserverDisconnects ==
    /\ ObserverCanCall /\ DisconnectAllowed(s)
    /\ s' = AppDisconnect(ObserverCall(s), FALSE)

\* The paused synchronous run goes on after the store's subscribers return
ResumeAfterStoreWrite ==
    /\ s.frame # None /\ ~AutoReconnectDue(s)
    /\ LET x == [s EXCEPT !.frame = None] IN
       s' = CASE s.frame.k = "forgotConnected"   -> AskPlatformDisconnect(x, s.frame.d)
              [] s.frame.k = "forgotOther"       -> FinishDisconnectOther(x, s.frame)
              [] s.frame.k = "forgotPlaceholder" -> Enqueue(x, {[t |-> "wake", i |-> s.frame.c, ok |-> TRUE]})
              [] OTHER                           -> x

\* An AbortSignal passed to connect() fires
UserAbort ==
    /\ AppCanAct
    /\ \E i \in DOMAIN s.calls :
         LET c == s.calls[i] IN
         /\ c.sig /\ ~c.done
         /\ IF c.kind = "join"
            THEN \* join(): leave()
                 /\ ~s.att[c.a].answered
                 /\ LET y == [s EXCEPT !.calls[i] = DoneCall, !.att[c.a].waiting = @ - 1] IN
                    s' = IF ~y.att[c.a].anchored /\ y.att[c.a].waiting = 0 THEN GuardedAbort(y, c.a) ELSE y
            ELSE \* untilSettled() and whenLive() reject on abort
                 s' = [s EXCEPT !.calls[i] = DoneCall]

\* startConnect(): adapter.connect resolves; a late handle of an abandoned attempt is released
PlatformGrants ==
    /\ Idle
    /\ \E a \in DOMAIN s.att :
         /\ ~s.att[a].answered
         /\ LET x == [s EXCEPT !.att[a] = AnsweredAttempt] IN
            s' = IF s.att[a].aborted
                 THEN x
                 ELSE PauseOnWrite(x, Remember(SettleJoins([x EXCEPT !.status = "connected", !.cur = 0], a)))

\* An empty or refused restore forgets the wallet. Only silent checks allow
\* a waiting user click to retry. A joined refusal surfaces the error while
\* still forgetting the wallet. A temporary failure stays remembered.
PlatformRefuses ==
    /\ Idle
    /\ \E a \in DOMAIN s.att, outcome \in {"failed", "denied", "silentDenied"} :
         /\ ~s.att[a].answered
         /\ LET x == [s EXCEPT !.att[a] = AnsweredAttempt]
                y == SettleJoins(x, a)
                waiting == {i \in DOMAIN s.calls : s.calls[i].kind = "retry" /\ s.calls[i].a = a}
                retry == Enqueue(x, {[t |-> "wake", i |-> i, ok |-> FALSE] : i \in waiting})
                z == IF outcome = "silentDenied" THEN retry ELSE y
            IN s' = CASE s.att[a].aborted -> x
                      [] s.att[a].auto /\ outcome = "denied" /\ waiting # {} ->
                           PauseOnWrite(x, Forget([y EXCEPT !.status = "failed", !.cur = a]))
                      [] s.att[a].auto /\ outcome # "failed" ->
                           PauseOnWrite(x, Forget([z EXCEPT !.status = "none", !.cur = 0]))
                      [] OTHER -> [y EXCEPT !.status = "failed", !.cur = a]

\* forgetAndDisconnect(): adapter.disconnect resolves (or `await undefined` without one)
PlatformDisconnects ==
    /\ Idle
    /\ \E d \in DOMAIN s.dis :
         /\ s.dis[d].asked /\ s.dis[d].outcome = "pending"
         /\ LET x == [s EXCEPT !.dis[d] = SettledDisconnect]
                y == IF s.dis[d].run = s.run /\ s.live THEN [x EXCEPT !.status = "none", !.cur = 0] ELSE x
            IN s' = Enqueue(y, {[t |-> "wake", i |-> i, ok |-> TRUE] : i \in WaitersOn(s, d)})

\* forgetAndDisconnect(): adapter.disconnect rejects
PlatformRefusesDisconnect ==
    /\ Idle
    /\ \E d \in DOMAIN s.dis :
         /\ s.dis[d].asked /\ s.dis[d].outcome = "pending"
         /\ LET x == Enqueue([s EXCEPT !.dis[d] = SettledDisconnect],
                             {[t |-> "wake", i |-> i, ok |-> FALSE] : i \in WaitersOn(s, d)})
            IN s' = IF s.dis[d].run = s.run /\ s.live
                    THEN PauseOnWrite(x, Remember([x EXCEPT !.status = "connected", !.cur = 0]))
                    ELSE x

\* A promise the model tracks settles
Microtask ==
    /\ s.frame = None /\ ~AutoReconnectDue(s)
    /\ \E m \in s.mq :
         LET x == [s EXCEPT !.mq = @ \ {m}]
             c == s.calls[m.i]
         IN
         CASE c.done -> s' = x
           [] c.kind = "dc" ->
                s' = [x EXCEPT !.calls[m.i] = DoneCall, !.quiet = @ \/ (m.ok /\ c.fresh)]
           [] c.kind \in {"queued", "retry"} ->
                \* disconnect settled or silent check denied access
                s' = LET y == [x EXCEPT !.calls[m.i] = DoneCall] IN
                     IF c.run = s.run THEN EngineConnect(y, c.sig, FALSE) ELSE y
           [] c.kind = "ph" ->
                \* deferToLive().connect: whenLive() resolved, then live.connect()
                s' = IF s.live
                     THEN EngineConnect([x EXCEPT !.calls[m.i] = DoneCall, !.policySettled = TRUE], c.sig, FALSE)
                     ELSE [x EXCEPT !.calls[m.i] = DoneCall]

\* abortConnectsOfSourcesThatLeft()
ExtensionLeaves ==
    /\ Idle /\ s.present /\ s.sourceChanges < MaxSourceChanges
    /\ LeavesWhileHeld \/ s.status \notin {"connected", "disconnecting"}
    /\ LET x == [s EXCEPT !.present = FALSE, !.sourceChanges = @ + 1] IN
       s' = IF x.status = "connecting" THEN GuardedAbort(x, x.cur) ELSE x

\* settleWithState retains the injected disconnect before debounceTime publishes the wallet.
ExtensionJoins ==
    /\ Idle /\ ~s.present /\ s.sourceChanges < MaxSourceChanges
    /\ s' = [s EXCEPT !.present = TRUE, !.retained = s.live, !.sourceChanges = @ + 1]

\* kheopskit.ts: latest = state; whenLive() waits for this publication.
Publish ==
    /\ AppCanAct /\ s.published # WalletKind(s)
    /\ LET x == [s EXCEPT !.published = WalletKind(s)] IN
       s' = IF x.published = "live"
            THEN Enqueue(x, {[t |-> "phWake", i |-> i, ok |-> TRUE] :
                              i \in {j \in DOMAIN s.calls : s.calls[j].kind = "ph"}})
            ELSE x

\* kheopskit.ts: hydration ends; whenLive() rejects for a wallet still missing
HydrationEnds ==
    /\ Idle /\ s.live /\ s.hydrating
    /\ s' = [Cancel(s, "ph") EXCEPT !.hydrating = FALSE,
                                    !.published = IF s.present THEN "live" ELSE "absent"]

\* The last kheopskit$ subscriber leaves: createInjectedWallets$ teardown
RunEnds ==
    /\ Idle /\ s.live
    /\ LET x == IF s.status = "connecting" THEN GuardedAbort(s, s.cur) ELSE s IN
       s' = [x EXCEPT !.published = "absent", !.retained = FALSE,
                      !.live = FALSE, !.status = "none", !.cur = 0, !.hydrating = FALSE,
                      !.calls = [i \in DOMAIN x.calls |->
                          IF x.calls[i].kind \in {"queued", "ph"}
                          THEN DoneCall ELSE x.calls[i]]]

\* A new kheopskit$ subscription: fresh engine and policy, candidates read from the store
RunStarts ==
    /\ Idle /\ ~s.live /\ s.run < MaxRuns
    /\ s' = ([s EXCEPT !.live = TRUE, !.run = @ + 1, !.hydrating = TRUE,
                                    !.published = IF s.present THEN "live" ELSE "placeholder", !.retained = s.present,
                                    !.status = "none", !.cur = 0,
                                    !.candidate = s.remembered, !.policySettled = FALSE,
                                    !.autoStarts = 0])

Next ==
    \/ AutoReconnect
    \/ UserConnect \/ UserDisconnect \/ UserAbort
    \/ ObserverConnects \/ ObserverDisconnects \/ ResumeAfterStoreWrite
    \/ PlatformGrants \/ PlatformRefuses
    \/ PlatformDisconnects \/ PlatformRefusesDisconnect
    \/ Microtask
    \/ ExtensionLeaves \/ ExtensionJoins \/ Publish
    \/ HydrationEnds \/ RunEnds \/ RunStarts

Spec == Init /\ [][Next]_s

Bounds ==
    /\ Len(s.att) <= MaxAttempts
    /\ Len(s.dis) <= MaxDisconnects

-----------------------------------------------------------------------------
(* Properties                                                               *)

\* Once disconnect() resolves, the wallet stays disconnected and forgotten
\* until the app calls connect() again.
DisconnectSticks ==
    s.quiet => ~s.remembered /\ s.status \in {"none", "failed"}

\* A wallet the live run shows connected is remembered, so the next load restores it.
ConnectedIsRemembered ==
    (s.live /\ s.present /\ s.status = "connected" /\ s.frame = None) => s.remembered

\* Auto-reconnect asks the extension at most once per run.
AutoReconnectAsksOnce ==
    s.autoStarts <= 1

\* At most one platform connect the run still waits on.
AskedOnce ==
    Cardinality({a \in DOMAIN s.att :
        s.att[a].run = s.run /\ ~s.att[a].answered /\ ~s.att[a].aborted}) <= 1

=============================================================================

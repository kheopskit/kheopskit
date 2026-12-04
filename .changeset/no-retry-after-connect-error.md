---
"kheopskit": patch
"@kheopskit/core": patch
"@kheopskit/react": patch
---

Fixed: a remembered wallet whose automatic reconnect fails (`CONNECT_FAILED`, for example Talisman rejecting `enable()` after "Disconnect All") shows `disconnected` with its `error`. It gets no further automatic attempts during the current `kheopskit$` run, so changes to other wallets no longer make it flicker back to `connecting`. The wallet stays remembered and can reconnect automatically when a new run starts. A wallet that is not injected yet is still reconnected once it appears.

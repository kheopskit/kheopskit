---
"kheopskit": patch
"@kheopskit/core": patch
"@kheopskit/react": patch
---

Fixed: a remembered wallet whose automatic reconnect fails (`CONNECT_FAILED`, for example Talisman rejecting `enable()` after "Disconnect All") stays `disconnected` with its `error` for the rest of the page load, instead of being retried up to 3 times as other wallets change and flickering back to `connecting` each time. The wallet stays remembered, so the next load tries again. A wallet that is not injected yet is still reconnected once it appears.

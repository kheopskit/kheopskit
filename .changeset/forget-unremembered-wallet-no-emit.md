---
"kheopskit": patch
"@kheopskit/core": patch
"@kheopskit/react": patch
---

Fixed: forgetting a wallet that is not remembered, or remembering one that already is, no longer notifies `store.observable` subscribers. A subscriber that calls `disconnect()` whenever a wallet is not remembered no longer recurses until `RangeError: Maximum call stack size exceeded`.

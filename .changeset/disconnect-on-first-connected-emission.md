---
"kheopskit": patch
"@kheopskit/core": patch
"@kheopskit/react": patch
---

Fixed: a `disconnect()` called on an injected wallet from the wallets emission that shows it connected, right after a connect or a refused disconnect, now leaves the wallet forgotten, so the next page load no longer reconnects it.

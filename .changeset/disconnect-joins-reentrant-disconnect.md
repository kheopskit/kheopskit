---
"kheopskit": patch
"@kheopskit/core": patch
"@kheopskit/react": patch
---

Fixed: on a connected injected wallet, a `disconnect()` started from a `store.observable` subscriber while another `disconnect()` forgets the wallet now waits for that disconnect instead of asking the wallet to disconnect a second time.

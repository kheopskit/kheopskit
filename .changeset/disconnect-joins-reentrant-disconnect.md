---
"kheopskit": patch
"@kheopskit/core": patch
"@kheopskit/react": patch
---

Fixed: on a connected Solana wallet, a `disconnect()` started from a `store.observable` subscriber while another `disconnect()` forgets the wallet now waits for that disconnect instead of calling the wallet's `standard:disconnect` a second time.

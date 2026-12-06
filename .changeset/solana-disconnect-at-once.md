---
"kheopskit": patch
"@kheopskit/core": patch
"@kheopskit/react": patch
---

Fixed: disconnecting a Solana wallet from the app shows it `disconnected` in the next `kheopskit$` emission, instead of first emitting it `connected` with no accounts. The wallet shows `disconnected` while its `standard:disconnect` call runs, and shows `connected` again if that call fails. A `connect()` made during the disconnect still waits for it to finish.

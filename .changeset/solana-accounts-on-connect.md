---
"kheopskit": patch
"@kheopskit/core": patch
"@kheopskit/react": patch
---

Fixed: a Solana wallet's accounts show in the same `kheopskit$` emission that shows it connected, even when the wallet lists its accounts only after `standard:connect` resolves, instead of one emission later. When `standard:connect` answers accounts the wallet doesn't list yet, the connect now waits until the wallet lists them, for at most 2 seconds.

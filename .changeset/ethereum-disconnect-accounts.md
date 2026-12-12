---
"kheopskit": patch
"@kheopskit/core": patch
"@kheopskit/react": patch
---

Ethereum accounts disappear when the wallet disconnects, even if it sends no account update. When access returns, KheopsKit checks the current chain before listing accounts again.

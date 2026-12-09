---
"kheopskit": patch
"@kheopskit/core": patch
"@kheopskit/react": patch
---

Fixed: disconnecting a wallet from the app after its automatic reconnect failed on a reload now shows the wallet `disconnected` without the accounts cached from the previous visit. Before, `kheopskit$` kept the failed reconnect's `error` on the wallet and listed those cached accounts until hydration ended. On an injected wallet, `disconnect()` now clears the wallet's `error`.

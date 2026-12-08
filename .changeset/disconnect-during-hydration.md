---
"kheopskit": patch
"@kheopskit/core": patch
"@kheopskit/react": patch
---

Fixed: disconnecting a wallet from the app while a reload is still restoring it shows the wallet `disconnected` without the accounts cached from the previous visit. Before, `kheopskit$` listed those cached accounts on the disconnected wallet until hydration ended. A reconnect that fails on its own still keeps them until then.

---
"kheopskit": patch
"@kheopskit/core": patch
"@kheopskit/react": patch
---

Fixed: disconnecting WalletConnect while a reload is still restoring the wallet shows it `disconnected` without the accounts cached from the previous visit. Before, once AppKit had restored the session, a disconnect during hydration kept WalletConnect `connecting` with those cached accounts until `hydrationTimeout`.

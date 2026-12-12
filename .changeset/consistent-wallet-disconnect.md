---
"kheopskit": patch
"@kheopskit/core": patch
"@kheopskit/react": patch
---

Fixed three ways a disconnected wallet could appear connected again. All subscribers to an injected wallet stream now see connection changes in order. A successful WalletConnect disconnect clears the saved session and accounts before a reload. After a failed storage write, the next wallet update retries the save even if the remembered list is unchanged.

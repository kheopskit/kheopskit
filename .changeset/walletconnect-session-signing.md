---
"kheopskit": patch
"@kheopskit/core": patch
"@kheopskit/react": patch
---

Keep Ethereum signing requests on the approved WalletConnect session after permissions change. Keep the account subscription open while signing. After switching networks or sessions, use the refreshed account client. Stale clients reject signing requests with error 4100.

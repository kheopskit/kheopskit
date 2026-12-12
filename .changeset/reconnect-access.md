---
"kheopskit": patch
"@kheopskit/core": patch
"@kheopskit/react": patch
---

On reload, Ethereum checks existing permissions and Solana requests a silent connection. If an injected wallet denies access or returns no accounts, it is forgotten and its cached accounts disappear as it disconnects. Temporary failures remain visible and can retry on the next load. Polkadot extensions and Solana wallets that ignore silent requests can still prompt.

---
"kheopskit": minor
"@kheopskit/core": minor
"@kheopskit/react": minor
---

Ethereum wallets no longer need `mipd`. KheopsKit now discovers them itself, so `viem` is the only package to add for Ethereum. After upgrading, uninstall `mipd` if your app doesn't use it directly.

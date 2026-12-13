---
"kheopskit": patch
"@kheopskit/core": patch
"@kheopskit/react": patch
---

When an Ethereum wallet reconnects repeatedly during page load, KheopsKit discards outdated permission checks. If the wallet keeps reconnecting, the check fails temporarily and the wallet stays remembered for the next load.

---
"kheopskit": patch
"@kheopskit/core": patch
"@kheopskit/react": patch
---

A disconnected injected wallet stays disconnected even if its extension appears or disappears during page load. Disconnecting cancels earlier connection requests waiting for the extension or for a previous disconnect. Those requests reject with `ABORTED`.

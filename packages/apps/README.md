# packages/apps — Open Accounting applications

Applications live here by platform family. `cross/` holds the cross-platform
client: the accounting workspace UI (Next.js static export) embedded in a
Tauri 2 native shell.

The app is local-first — books live in browser/webview storage. Future
platform shells must stay thin shells over the same product logic, never
reimplementations.

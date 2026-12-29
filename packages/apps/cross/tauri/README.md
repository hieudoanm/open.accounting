# Open Accounting app

Local-first accounting workspace implemented as a Next.js static export inside a
Tauri v2 shell.

```bash
pnpm install
pnpm dev
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm dev:desktop
```

The first implemented slice covers double-entry validation, document approval,
cash/banking lists, purchasing and sales lists, trial balance, income statement,
inventory and fixed-asset master data, e-invoice status surfaces, offline review
hints, and JSON import/export.

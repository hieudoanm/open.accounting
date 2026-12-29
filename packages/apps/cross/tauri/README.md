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

The implemented slices cover double-entry validation, document approval, cash
movement summaries, purchasing and sales invoices, integer VAT splitting, linked
e-invoice lifecycle controls, stock movements on invoice approval,
weighted-average inventory cost, trial balance, income statement, VAT summary,
fixed-asset master data, document detail drill-down, offline review hints, and
JSON import/export.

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
weighted-average inventory cost, invoice-linked receipt/payment settlement,
over-settlement prevention, receivable/payable aging, direct cash-flow
reporting, fixed-asset depreciation journal workflows, manual bank-statement
reconciliation, warehouse-aware stock movements, inventory adjustment documents,
trial balance, income statement, VAT summary, fixed-asset master data, document
detail drill-down, offline review hints, and JSON import/export.

## Screenshots

| Light overview                                                       | Dark overview                                                      |
| -------------------------------------------------------------------- | ------------------------------------------------------------------ |
| ![Overview in light mode](screenshots/desktop/01-overview-light.png) | ![Overview in dark mode](screenshots/desktop/02-overview-dark.png) |

| Cash & banking                                             | Inventory                                          | E-invoices                                           |
| ---------------------------------------------------------- | -------------------------------------------------- | ---------------------------------------------------- |
| ![Cash & banking](screenshots/desktop/03-cash-banking.png) | ![Inventory](screenshots/desktop/07-inventory.png) | ![E-invoices](screenshots/desktop/06-e-invoices.png) |

| Reports                                        | Document detail                                                | Inventory adjustment form                                                    |
| ---------------------------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| ![Reports](screenshots/desktop/11-reports.png) | ![Document detail](screenshots/desktop/14-document-detail.png) | ![Inventory adjustment](screenshots/desktop/17-new-inventory-adjustment.png) |

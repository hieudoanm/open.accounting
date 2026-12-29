# 02 — Features

## Planned module surface

- **Cash & banking** — receipts, payments, reconciliation
- **Purchasing** — supplier invoices, input VAT, payables
- **Sales** — customer invoices, output VAT, receivables
- **E-invoices** — lifecycle states per Vietnamese e-invoice practice
- **Inventory** — items, warehouses, stock movements
- **Tax** — VAT declarations, TT99/2025 account mapping
- **Fixed assets** — register, depreciation schedules
- **Approvals** — document review and sign-off workflows
- **Reporting** — trial balance, income statement, cash flow, ledger exports
- **AI-assisted review** — anomaly hints on entries; optional, offline-first

## Current state

Scaffold: monorepo, Tauri shell, landing site, branding, CI. Modules are
implemented incrementally per `docs/10-implementation-plan.md`.

## Deliberately absent

- Multi-user concurrency, cloud sync, auth — single-operator local workspace
- Direct tax-authority submission

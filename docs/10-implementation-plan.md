# 10 — Implementation plan

## Done

- Monorepo scaffold: workspace, turbo, hooks, CI, release pipeline
- Tauri desktop shell around the static product app
- Landing site scaffold, branding pipeline (Phosphor calculator, monochrome)
- TT99/2025-inspired chart of accounts and integer-đồng double-entry core
- Document model with draft → approval → immutable posted lifecycle
- Cash movement summary and trial balance report
- Sales/purchase VAT splitting and linked e-invoice lifecycle controls
- Inventory movements on invoice approval with weighted-average cost and stock
  availability checks
- Document detail drill-down and deterministic offline review hints

## Next

1. Bank reconciliation and receipt/payment settlement against open invoices
2. Fixed-asset depreciation posting schedules
3. Receivable/payable aging and cash-flow reports
4. Warehouse-aware inventory movements and stock adjustment documents
5. E-invoice adjustment/cancellation documents linked back to source invoices
6. Richer AI-assisted review as an optional offline-tolerant layer
7. Native backend persistence once the local-first product model stabilizes

## Principles

- Vertical slices: one module working end-to-end before the next
- The trial balance is the earliest proof the core is correct

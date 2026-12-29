# 10 — Implementation plan

## Done

- Monorepo scaffold: workspace, turbo, hooks, CI, release pipeline
- Tauri desktop shell around the static product app
- Landing site scaffold, branding pipeline (₫ glyph, monochrome)

## Next

1. `src/lib/accounts` + TT99/2025 default chart of accounts
2. Document model with draft → approval → posted lifecycle
3. Cash & banking module end-to-end (first vertical slice)
4. Trial balance report — proving the double-entry core
5. Sales + VAT, then purchasing; e-invoice states
6. Inventory, fixed assets + depreciation, remaining reports
7. AI-assisted review as an optional offline-tolerant layer

## Principles

- Vertical slices: one module working end-to-end before the next
- The trial balance is the earliest proof the core is correct

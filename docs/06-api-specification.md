# 06 — API specification

No network API. The specification surface is the internal `src/lib` contract.

## Library modules (planned)

- `accounts` — chart of accounts, TT99/2025 defaults
- `documents` — document lifecycle, state transitions, validation
- `posting` — double-entry rules, balance enforcement
- `vat` — input/output VAT calculation and declaration aggregation
- `depreciation` — straight-line schedules for fixed assets
- `reports` — trial balance, income statement, cash flow projections
- `persistence` — versioned workspace schema, migration helpers and backend
  selection across native app-data files/browser storage

## Guarantees

- Pure functions with explicit dependencies — no hidden state
- All money arithmetic in integers; rounding rules explicit at boundaries
- Every module unit-tested; property-style tests for balancing invariants

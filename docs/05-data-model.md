# 05 — Data model

Local-first: entities persist as JSON in webview `localStorage`, versioned by a
schema key for future migrations.

## Core entities

- **Account** — TT99/2025 chart of accounts entry: code, name, category (asset,
  liability, equity, revenue, expense), normal balance side
- **Document** — a business document (receipt, payment, purchase invoice, sales
  invoice) with status (draft, pending approval, approved, cancelled) and
  e-invoice lifecycle state where applicable
- **Entry** — double-entry posting lines: account, debit/credit amounts in
  integer minor units (VND has no minor unit in practice — integer đồng)
- **Party** — customers and suppliers with tax codes
- **Item** — inventory items; **Asset** — fixed assets with depreciation
  schedule parameters

## Invariants

- Every document's entries balance: sum of debits equals sum of credits
- Amounts are integers — never floating point
- Posted (approved) documents are immutable; corrections are new documents

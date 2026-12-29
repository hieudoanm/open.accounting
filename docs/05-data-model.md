# 05 — Data model

Local-first: entities persist as JSON in webview `localStorage`, versioned by a
schema key for future migrations.

## Core entities

- **Account** — TT99/2025 chart of accounts entry: code, name, category (asset,
  liability, equity, revenue, expense), normal balance side
- **Document** — a business document (receipt, payment, purchase invoice, sales
  invoice, manual journal) with status (draft, pending approval, approved,
  cancelled) and e-invoice lifecycle state where applicable; receipts and
  payments can reference the invoice they settle; depreciation journals can
  reference their fixed asset
- **Invoice** — a linked inbound/outbound e-invoice record carrying net and VAT
  amounts, lifecycle state and optional source-document reference
- **Entry** — double-entry posting lines: account, debit/credit amounts in
  integer minor units (VND has no minor unit in practice — integer đồng)
- **Party** — customers and suppliers with tax codes
- **Item** — inventory items; **Asset** — fixed assets with depreciation
  schedule parameters

## Invariants

- Every document's entries balance: sum of debits equals sum of credits
- Amounts are integers — never floating point
- Posted (approved) documents are immutable; corrections are new documents
- Invoice settlements must match the invoice direction and party, use the
  receivable/payable control account, and may not exceed the remaining open
  balance after other approved settlements; mixed cash documents allocate only
  the amount posted to that control account
- Open receivable/payable balances derive from approved source invoices minus
  approved linked settlements; draft and pending documents never affect them
- A fixed asset may have at most one non-cancelled depreciation journal per
  month; approving that journal increments elapsed useful life by one month

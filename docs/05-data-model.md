# 05 — Data model

Local-first: entities persist as a portable JSON workspace. Desktop builds store
that workspace in the native Tauri app-data file while maintaining a browser
backup; static browser builds persist it in webview `localStorage`. The schema
key is versioned for future migrations.

## Core entities

- **Account** — TT99/2025 chart of accounts entry: code, name, category (asset,
  liability, equity, revenue, expense), normal balance side
- **Document** — a business document (receipt, payment, purchase invoice, sales
  invoice, inventory adjustment, inventory transfer, invoice adjustment, invoice
  cancellation, manual journal) with status (draft, pending approval, approved,
  cancelled) and e-invoice lifecycle state where applicable; receipts and
  payments can reference the invoice they settle; depreciation journals can
  reference their fixed asset; stock-moving documents can reference their
  warehouse; transfers also reference a target warehouse; invoice corrections
  reference their corrected invoice, an increase/decrease direction for
  adjustments, and optionally the source item, quantity and warehouse when the
  correction physically moves stock
- **Invoice** — a linked inbound/outbound e-invoice record carrying original net
  and VAT amounts, lifecycle state and optional source-document reference;
  effective amounts derive from those original amounts plus approved linked
  corrections
- **Entry** — double-entry posting lines: account, debit/credit amounts in
  integer minor units (VND has no minor unit in practice — integer đồng)
- **Party** — customers and suppliers with tax codes
- **Item** — inventory items; **Asset** — fixed assets with depreciation
  schedule parameters
- **Warehouse** — stock locations; **WarehouseStock** — per-item, per-warehouse
  quantities whose aggregate backs the item balance
- **BankStatementLine** — a signed bank movement with a reference, description
  and reconciliation status (unmatched, matched, ignored)

## Invariants

- Every document's entries balance: sum of debits equals sum of credits
- Amounts are integers — never floating point
- Posted (approved) documents are immutable; corrections are new documents
- Invoice settlements must match the invoice direction and party, use the
  receivable/payable control account, and may not exceed the remaining open
  balance after other approved settlements; mixed cash documents allocate only
  the amount posted to that control account
- Open receivable/payable balances derive from effective approved source invoice
  amounts minus approved linked settlements; draft and pending documents never
  affect them
- Invoice corrections require an issued source invoice backed by an approved
  source document with a standard VAT posting shape. Stock-moving sales invoices
  must also have a matching COGS (632) and inventory-issue (156) pair;
  stock-moving purchase invoices must post their net amount to inventory (156).
  Correction entries must exactly reverse (decrease/cancel) or repeat (increase)
  that shape using proportional integer net/VAT allocation
- Quantity-carrying sales corrections reverse or repeat inventory/COGS postings
  at the source invoice unit cost; quantity-carrying purchase corrections move
  stock in or back out through inventory (156). Purchase stock adjustments
  require a quantity so item valuation remains consistent, while sales stock
  adjustments may omit quantity for price-only corrections. Decrease quantities
  may not exceed the correctable quantity after earlier approved corrections
- Cancellation corrections apply to the full original invoice gross amount and
  full source stock quantity, and may be created only for issued invoices;
  adjustment corrections may increase or decrease issued or already-adjusted
  invoices. A decrease may not reduce the effective invoice balance below the
  amount already settled
- Source invoices become adjusted or cancelled only when the linked correction
  document is approved; the source accounting document remains immutable
- A fixed asset may have at most one non-cancelled depreciation journal per
  month; approving that journal increments elapsed useful life by one month.
  Assets carry an active/disposed lifecycle; depreciation cannot be generated
  for disposed assets
- At most one non-cancelled VAT settlement document may exist per month; its
  postings must exactly offset the smaller of the deductible input VAT (33311)
  and output VAT payable (3331) ledger balances, revalidated at approval time
- Payment documents debiting output VAT payable (3331) must credit a cash or
  bank account by exactly the settled amount, may not exceed the outstanding
  payable balance at approval time, and cannot carry additional postings
- At most one non-cancelled income-closing document may exist per month; its
  postings must exactly transfer current revenue and expense ledger balances
  into retained earnings (421), revalidated at approval time, and closing with
  negative operational balances is rejected
- Reports are period-aware: income statements measure operational postings
  inside the selected period, trial balances present positions as of period
  end, and general ledgers carry pre-period opening balances forward; storage
  itself remains period-agnostic
- Income statements measure operational activity and exclude closing postings;
  the balance sheet presents unclosed operational net results inside equity so
  that assets always equal liabilities plus equity
- Opening-balance documents may only post to asset, liability and equity
  accounts; revenue and expense positions always start at zero and accumulate
  through operational documents alone
- Asset disposal documents derecognize exactly the asset's current accumulated
  depreciation (214) and net book value (811) against the asset cost account
  (211); at most one open disposal may exist per asset, disposal entries are
  revalidated for staleness at approval, and approving a disposal marks the
  asset disposed without further lifecycle mutation
- Cash and bank accounts may not be overdrawn: approval rejects documents
  whose cash credits exceed the available balance plus same-document cash
  debits
- Notes are append-only annotation records referencing documents; they never
  alter document content and are allowed on documents in any status
- Recurring templates are configuration records, not ledger data; generated
  documents are ordinary drafts validated like any manual document, and
  template dates advance month-by-month clamped to month end
- Invoices carry optional payment terms in days (default 30); due dates are
  derived, never stored, and rows count overdue only while outstanding
  amounts survive past the due date; cash-flow forecasts place open amounts
  in their due-date month, overdue amounts immediately
- Bulk approval threads the workspace through each document in sequence, so
  liquidity, inventory and settlement validations observe earlier approvals
  in the same batch; failures are reported per document without blocking
  valid approvals
- Attachments are metadata-only records (file name, size, MIME type,
  optional SHA-256 digest) linked to documents; binary content is never
  stored, and removal is allowed because attachments are operational
  evidence, not annotations; digests enable later integrity verification
- Stock cards derive opening quantities retroactively (current register
  minus net approved movements), exact because movements only apply at
  approval; transfers net to zero in aggregate but move warehouse scopes
- Duplication is limited to operational document types; clones never copy
  settlement allocations and generated documents (depreciation, settlements,
  closings, openings, disposals, corrections) cannot be duplicated
- Aging reconstruction is approval-time aware: invoices, corrections and
  settlements approved after the as-of date are excluded, so historical
  month-end positions are reproducible
- Warehouse stock may not become negative; sales, decrease adjustments and
  quantity-carrying invoice corrections check availability in the selected
  warehouse, not only aggregate item stock. Approval updates aggregate item
  valuation from the inventory posting amount as well as quantity
- Inventory adjustments require an item, warehouse, direction and exact integer
  posting value derived from quantity times weighted-average unit cost
- Inventory transfers require distinct source and target warehouses, sufficient
  source stock and equal inventory (156) debit/credit postings at quantity times
  weighted-average unit cost; approval moves warehouse quantities without
  changing aggregate item stock
- A bank statement line can match at most one approved cash document, and a cash
  document can match at most one statement line; matches require the same signed
  integer cash amount. Statement CSV imports use date, reference, description
  and signed integer amount columns, and invalid files are rejected atomically
- Native persistence must preserve the exact portable JSON workspace, migrate an
  existing browser workspace on first desktop launch, avoid overwriting an
  unreadable native file unless the user imports, resets or restores a backup,
  and surface write failures rather than silently dropping data
- Each native workspace is an independent portable JSON document stored in its
  own app-data file; the workspace registry only records ids, names and the
  active workspace, never ledger content
- Native writes must always target the workspace that produced them, even when
  the operator switches workspaces while writes are queued
- Backups are immutable copies of a workspace file; restore replaces the active
  workspace file atomically and never mutates other workspaces or the backup
  itself
- Master-data identifiers are stable foreign keys: item SKUs never change after
  creation, item valuation (on-hand, unit cost) only changes through approved
  inventory movements, and party/warehouse tax codes and codes must stay unique
  within a workspace
- Offline review findings are derived, never persisted or posted: they must link
  to source entities where possible and be reproducible from workspace data

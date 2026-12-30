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
- Receipt/payment settlement allocation against approved open invoices with
  over-settlement, party, direction and control-account validation
- Receivable/payable open-balance aging and settlement status reporting
- Direct cash-flow reporting across operating, investing and financing activity
- Fixed-asset depreciation positions plus monthly depreciation journal
  generation, duplicate-period prevention and approval-driven elapsed-life
  updates
- Bank statement line capture, exact signed-amount matching, auto-match
  suggestions, ignore/unmatch controls and unmatched cash movement review
- Bank-statement CSV import with atomic validation plus normalized-reference and
  wider-date-window reconciliation suggestions
- Warehouse-aware invoice stock movements and validated increase/decrease
  inventory adjustment documents
- Warehouse transfer documents with distinct source/target validation,
  inventory-only postings and reorder-point purchase suggestions
- Document detail drill-down and deterministic offline review hints
- Application-shaped loading skeletons, helpful empty states, inline error
  banners and route error boundaries
- E-invoice adjustment/cancellation correction documents linked to source
  invoices, with proportional integer VAT allocation, exact posting validation,
  settlement-aware reduction limits, effective invoice amounts and
  approval-driven source state transitions
- Inventory-aware e-invoice corrections that reverse or add warehouse stock,
  reverse or repeat sales COGS postings, enforce correctable quantities and keep
  item valuation aligned with inventory posting amounts
- Structured offline review findings with high/medium/low severity, accounting
  categories, category filtering, source-document drill-down and deterministic
  checks across workflow rules, inventory reconciliation, cash balances, bank
  reconciliation, aging, VAT rates and e-invoice/source consistency
- Native desktop workspace persistence through Tauri commands with durable
  app-data file writes, browser-storage migration and fallback, write blocking
  for unreadable native data, settings visibility and hook/Rust coverage
- Multi-workspace native operations: a registry of named workspaces with
  explicit file locations, legacy single-file migration, workspace creation and
  switching with per-workspace write routing, plus timestamped backup snapshots,
  listings and confirmed restore in Settings
- Master-data management: company profile editing with Vietnamese tax-code
  validation, customer/supplier creation and editing with tax-code uniqueness,
  inventory item creation with SKU normalization and valuation-preserving
  updates, warehouse creation and editing, and immediate availability of new
  master data in document forms

- Fixed-asset master data: asset creation with code/cost/useful-life
  validation, two-click disposal that drafts an exact accumulated-depreciation
  and net-book-value write-off journal (214/811 against 211), duplicate and
  staleness protection, disposed-asset depreciation blocking and legacy
  workspace migration

- Period-end closing and reporting depth: monthly VAT settlement documents
  that offset ledger-verified input VAT (33311) against output VAT (3331) with
  duplicate-period and staleness protection, plus trial-balance drill-down into
  per-account general ledgers with chronological postings, running balances
  and document-detail navigation

- Income closing and financial statements: monthly income-closing documents
  that transfer revenue and expense balances into retained earnings (421) with
  duplicate-period and staleness protection, operational income statements that
  stay meaningful after closing, and a self-balancing balance sheet with
  unclosed current earnings presented inside equity

- Opening-balance migration: a guided assistant that captures balance-sheet
  opening positions in account-normal directions with live debit/credit
  balancing, posting through an approval-controlled opening-balance document
  restricted to non-operational accounts, plus seed alignment so the ledger
  matches the inventory and fixed-asset registers

- Customer/supplier account statements: per-party control-account ledgers
  (131/331) drilled from the master-data registers, with chronological
  postings, direction-aware running balances, closing badges and
  document-detail navigation

- Period-filtered reporting: a monthly period selector scoping the income
  statement to operational postings inside the period, presenting the trial
  balance as of period end, and carrying opening balances forward in
  general-ledger drill-downs with non-navigable opening rows

- VAT payment loop: guided settlement of outstanding output VAT payable (3331)
  from the bank account through approval-controlled payment documents, with
  balance-capped amounts, exact cash-pairing validation and staleness
  protection, closing the invoice-to-settlement-to-payment tax cycle

- Liquidity protection and comparative reporting: approval-time validation
  blocking cash/bank overdrafts with same-document offset awareness, plus
  prior-month comparison deltas coloured by favourability in periodic income
  statements
- As-of aging reconstruction and period-scoped party statements: aging
  balances reconstructable at any date using approval-time cutoffs for
  invoices, corrections and settlements, and customer/supplier statements
  scoped to monthly periods with opening-balance carry-forward
- Document notes: append-only annotation trails on any document without
  mutating immutable records, surfaced in document detail views
- Recurring documents: monthly templates that generate draft documents on
  their due dates with catch-up for missed months, advancing next-due dates
  and entering the normal approval workflow
- Multi-line journal entries: the document form edits arbitrary journal
  lines with per-line accounts, amounts and memos instead of simple pairs
- Dashboard trend analytics: trailing monthly revenue/expense bars with
  profit badges computed from operational period income statements
- Document duplication: operational documents clone into fresh drafts with
  deduplicated copy numbers; generated documents stay exclusive to their
  dedicated workflows
- Cash-flow forecasting: heuristic monthly projections settling open
  invoices inside their aging-bucket windows and repeating recurring
  templates, with shortfall warnings
- Inventory valuation reporting: item-by-warehouse matrices valued at
  weighted-average cost with warehouse totals, reconciled against the 156
  inventory ledger account
- Per-item stock cards (the kho): chronological movement history with
  retroactively derived opening quantities, warehouse scoping and document
  drill-down
- Document attachment metadata: file references registered against documents
  in any status, with removal support, SHA-256 integrity digests and
  re-verification, while binary content stays in the user's own storage
- Printable vouchers: paper-style voucher previews with company header,
  bordered entry tables, amount-in-words totals, signature blocks and print
  output
- Global document search: ranked matching across numbers, parties and
  descriptions from the header, with keyboard navigation into document
  detail
- Bulk approval operations: queue-level multi-selection with batch
  approval threading evolving liquidity, inventory and settlement state,
  plus per-document failure reporting
- Invoice payment terms: configurable terms in days deriving invoice due
  dates, overdue detection in settlement aging and due-date-aware cash-flow
  forecast placement
- Audit trail: chronological operational history derived from document,
  note and attachment timestamps with document drill-down
- Report CSV exports: RFC-4180 exports for trial balance, general ledgers
  and settlement aging with period-aware filenames

## Next

1. Relational storage if the portable JSON model outgrows a single document

## Principles

- Vertical slices: one module working end-to-end before the next
- The trial balance is the earliest proof the core is correct

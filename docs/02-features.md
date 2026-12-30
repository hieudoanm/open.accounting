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

Implemented local-first slices:

- integer-đồng double-entry validation and immutable approved documents
- draft → pending approval → approved/cancelled workflows
- cash movement summaries, cash/bank positions and document detail drill-down
- purchase and sales invoices with integer VAT splitting
- linked e-invoice records with draft issuance/registration plus approved
  adjustment and cancellation correction documents; corrections preserve VAT
  proportions, protect settled balances and update effective receivable/payable
  amounts only after approval. Stock-moving corrections can carry quantities
  that return or add warehouse stock, reverse or repeat sales COGS postings and
  keep inventory valuation aligned with the ledger; price-only sales adjustments
  remain available when no quantity is moved
- stock-linked invoices that move inventory on approval, including
  weighted-average purchase cost and sales stock checks
- receipt/payment allocation to open customer and supplier invoices, including
  partial settlement, over-settlement prevention, control-account validation and
  settlement drill-down
- receivable/payable open balances with settlement status and aging buckets
- direct cash-flow summaries across operating, investing and financing activity
- fixed-asset accumulated/net-book depreciation positions and monthly
  depreciation journals that enter the approval workflow
- fixed-asset master-data creation with validation and approval-driven disposal
  write-offs that derecognize accumulated depreciation and net book value
- monthly VAT settlement documents that offset ledger-verified input VAT
  against output VAT through the approval workflow
- guided VAT payment documents that settle outstanding output VAT payable from
  the bank with balance-capped validation, closing the tax loop
- general-ledger drill-down from the trial balance with chronological postings,
  running balances in account-normal direction and document-detail navigation
- monthly income-closing documents that transfer revenue and expense balances
  into retained earnings through the approval workflow, with income statements
  that keep measuring operational activity after closing
- a self-balancing balance sheet that presents unclosed current earnings inside
  equity until closing moves them into retained earnings
- opening-balance migration with a guided account-normal assistant and
  approval-controlled documents restricted to balance-sheet accounts
- customer/supplier account statements drilling from master data into
  per-party control-account ledgers with running balances
- period-filtered reporting with monthly scoping for income statements,
  as-of-period-end trial balances and opening-balance carry-forward in
  general ledgers
- approval-time liquidity protection that blocks cash and bank overdrafts
- prior-month comparison deltas in periodic income statements, coloured by
  favourability
- as-of receivable/payable aging reconstruction using approval-time cutoffs
- period-scoped party account statements with opening-balance carry-forward
- append-only document notes that annotate records without mutating them
- monthly recurring document templates that generate drafts on their due
  dates with missed-month catch-up
- multi-line journal entry editing with per-line accounts, amounts and memos
- trailing monthly revenue/expense trend analytics on the dashboard
- document duplication cloning operational records into fresh drafts
- heuristic cash-flow forecasting from open invoices and recurring templates
- warehouse-level inventory valuation reconciled against the inventory ledger
- per-item stock cards with movement history and derived opening quantities
- document attachment metadata registry with SHA-256 integrity verification
- printable vouchers with amount-in-words totals and signature blocks
- global ranked document search from the application header
- bulk approval with sequential validation and per-document failure reporting
- invoice payment terms with due dates, overdue detection and due-aware forecasting
- derived audit trail with chronological operational history and drill-down
- CSV exports for trial balance, general ledgers and settlement aging
- manual and CSV-imported bank-statement lines with exact signed-amount
  matching, normalized reference/date-tolerant suggestions, one-to-one document
  allocation, ignore/unmatch controls and unmatched ledger movement review
- warehouse-aware purchasing, sales, inventory adjustment and transfer documents
  with warehouse-level availability checks, weighted-average inventory valuation
  and reorder-point purchase suggestions
- trial balance, income statement, VAT summary, inventory valuation and
  fixed-asset register surfaces
- structured offline review findings grouped by severity and category, with
  source-document drill-down where applicable, plus JSON import/export/reset
- native desktop workspace persistence through Tauri app-data file commands with
  synchronized writes, browser-backup migration, write-failure surfacing and
  static-browser localStorage fallback
- multi-workspace management in the desktop shell: named workspaces with
  explicit app-data file locations, workspace creation and switching, isolated
  per-workspace browser backups and automatic migration of the legacy
  single-file layout
- workspace backup management in the desktop shell: on-demand snapshots of the
  active workspace file, timestamped backup listings and confirmed restore with
  write-protection recovery
- master-data management: editable company profile with 10/13-digit Vietnamese
  tax-code validation, customer/supplier registers with tax-code uniqueness,
  inventory items with immutable SKUs and valuation-preserving edits, and
  warehouse registers whose entries flow straight into document forms
- application-level loading skeletons, empty states and recoverable error
  banners/boundaries

Modules are implemented incrementally per `docs/10-implementation-plan.md`.

## Deliberately absent

- Multi-user concurrency, cloud sync, auth — single-operator local workspace
- Direct tax-authority submission

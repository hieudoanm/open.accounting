# @open-accounting/tauri

Local-first Open Accounting product frontend. Next.js 16 static export + React
19 + Tailwind CSS v4 + DaisyUI 5, embedded in a thin Tauri v2 shell. The app is
English-first in copy, Vietnamese-first in accounting domain concepts, and must
work without network access.

## Current product scope

Implemented first slice:

- TT99/2025-inspired chart of accounts in `src/lib/accounts.ts`
- integer-đồng double-entry document validation in `src/lib/accounting.ts`
- draft → pending approval → approved/cancelled document workflow
- cash movement summaries, purchasing and sales document workflows
- invoice VAT splitting and linked e-invoice lifecycle transitions
- linked e-invoice adjustment/cancellation correction documents with exact
  VAT-shape validation, settlement-aware reduction limits, effective invoice
  amounts and stock/COGS movement support for inventory-backed invoices
- invoice-linked settlement allocation, receivable/payable aging and direct
  cash-flow summaries
- fixed-asset depreciation journal generation and approval-driven useful-life
  updates
- fixed-asset creation with validated master data and approval-controlled
  disposal write-off journals (214/811 against 211)
- monthly VAT settlement documents offsetting ledger-verified input VAT (33311)
  against output VAT (3331) with duplicate-period and staleness validation
- guided VAT payment documents settling outstanding output VAT payable (3331)
  from bank/cash with balance-capped, exact-pairing validation
- trial-balance drill-down into per-account general ledgers with running
  balances and document-detail navigation
- monthly income-closing documents transferring revenue/expense balances into
  retained earnings (421), with operational income statements excluding closing
  postings and a self-balancing balance sheet carrying unclosed earnings in
  equity
- opening-balance migration documents restricted to balance-sheet accounts, with
  a guided normal-direction assistant in Settings; the demo seed's opening
  document aligns the ledger with inventory/fixed-asset registers
- per-party customer/supplier account statements (131/331 control ledgers)
  drilled from the master-data registers with document-detail navigation
- period-filtered reporting: monthly scoping for income statements,
  as-of-period-end trial balances and opening-balance carry-forward in general
  ledger drill-downs
- approval-time liquidity protection blocking cash/bank overdrafts, plus
  prior-month comparison deltas in periodic income statements
- as-of aging reconstruction with approval-time cutoffs, plus period-scoped
  party statements carrying opening balances forward
- append-only document notes surfaced in the document detail view
- monthly recurring document templates generating drafts with due catch-up
- multi-line journal entry editing in the new-document form
- trailing monthly income trend analytics on the dashboard
- document duplication cloning operational documents into fresh drafts
- heuristic cash-flow forecasting in the cash module
- warehouse-level inventory valuation reconciled against the 156 ledger
- per-item stock cards with retroactively derived opening quantities
- document attachment metadata registry with SHA-256 integrity verification
- printable voucher previews with amount-in-words totals and print CSS
- global ranked document search from the application header
- bulk approval queue threading sequential validation across batches
- invoice payment terms with due dates, overdue detection and due-aware
- derived audit trail module with chronological operational history forecasting
- CSV exports for trial balance, general ledgers and settlement aging
- stock-linked invoice approval with weighted-average cost and warehouse-level
  stock checks
- inventory adjustment/transfer documents, warehouse stock positions and
  reorder-point purchase suggestions
- manual/CSV bank statement capture, reconciliation matching and unmatched cash
  review
- loading skeleton, empty-state and recoverable error-state surfaces
- trial balance, income statement, VAT, cash and inventory positions
- document detail drill-down, fixed asset, tax and structured offline review
  surfaces
- JSON export/import/reset plus native app-data file persistence through Tauri
  commands, with browser/webview `localStorage` backup and static fallback
- native multi-workspace registry with per-workspace files/write routing and
  timestamped backup/restore management in Settings
- master-data management for company profile, parties, inventory items and
  warehouses with Vietnamese tax-code validation and valuation-preserving item
  edits

Later modules should follow `docs/10-implementation-plan.md` and remain vertical
slices. Approved documents are immutable; corrections are new documents.

## Commands

```bash
pnpm dev            # Next.js on :3300
pnpm build          # static export → out/
pnpm typecheck
pnpm lint
pnpm test           # accounting-domain coverage enforced
pnpm dev:desktop    # Tauri shell + frontend dev server
pnpm build:desktop  # production native bundle
```

For `src-tauri` changes also run:

```bash
cd src-tauri
cargo fmt --check
cargo check
cargo clippy -- -D warnings
```

## Conventions

- Keep `output: 'export'`; no API routes, server runtime or required network.
- Money is integer đồng in `src/lib`; format only at the UI edge.
- Domain logic belongs in `src/lib`; components stay presentational.
- Use `react-icons/pi`; the brand mark is `PiCalculatorBold`.
- Grayscale-first UI; semantic colors only for status and validation states.
- Do not copy MISA code, copy, artwork, icons, layouts or trade dress.

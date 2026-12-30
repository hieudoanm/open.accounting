# 07 — UI/UX design

Desktop-first workspace layout inside the Tauri shell.

## Layout

- Left navigation: module sections (cash, purchasing, sales, invoices,
  inventory, tax, assets, approvals, reports)
- Document lists with status filters; document editors as focused forms
- Reports as printable tables with export actions, including invoice-aging and
  cash-flow summary surfaces
- Receipt/payment entry can allocate cash movements to open approved invoices
  and pre-fills the appropriate receivable/payable control accounts
- Reports expose a monthly period selector that scopes the income statement,
  presents the trial balance as of period end and prepends non-navigable
  opening-balance rows to period general ledgers; periodic income statements
  show prior-month delta badges coloured by favourability; aging reports
  accept an as-of date and reconstruct positions from approval-time cutoffs,
  and party statements accept a monthly period with non-navigable opening
  rows; the header carries global ranked document search, and document
  detail views carry printable voucher previews, an
  attachment registry and an
  append-only notes thread with
  timestamps; the dashboard carries a recurring-documents card with due
  badges, one-click generation and template management; journal documents
  replace the simple amount/account pair with a multi-line entry editor; the
  dashboard visualises trailing monthly revenue/expense trends with
  profit badges; document detail views offer duplication for operational
  document types; the cash module carries a forward cash-flow forecast with
  stated heuristic assumptions and shortfall warnings; the inventory module
  carries a warehouse valuation matrix with ledger reconciliation, and item
  rows drill into per-item stock cards with warehouse scoping
- Reports expose trial-balance rows as drill-down targets opening a per-account
  general ledger with running balances; ledger rows open the source document
  detail; trial balance, ledger and aging cards carry CSV export actions with
  period-aware filenames
- Reports present a balance sheet with a balanced/out-of-balance badge and a
  period-end income-closing card with closable totals, current-period document
  state and a queueing action
- Tax exposes a period-end VAT settlement card with ledger balances, settleable
  amount, current-period document state and a queueing action that hands the
  settlement to the approval queue, plus a VAT payment card with the
  outstanding payable balance, pending-payment state and a queueing action
- Invoice settlement tables expose due dates with overdue badges, and invoice
  document forms capture payment terms in days next to the VAT rate
- The audit-trail module renders a derived chronological event feed — creation,
  approval, note and attachment events with kind badges — drilling into
  document detail
- The approvals module exposes bulk selection with batch approval, sequential
  validation semantics and per-document failure reporting alongside the
  per-row approve/return actions
- Master data exposes per-party account statements as inline drill-down cards
  with control-account postings, running balances and document-detail
  navigation
- Settings expose an opening-balance assistant listing balance-sheet accounts
  with normal-direction inputs, live debit/credit totals and a balance gate on
  submission
- Fixed assets expose accumulated and net-book values plus a monthly action that
  queues depreciation journals for approval; a validated creation form registers
  new assets, and a two-click disposal action drafts the write-off journal and
  hands it to the approval queue, with disposed assets visibly badged and
  excluded from further depreciation
- E-invoices show effective net/VAT/gross amounts and linked correction status;
  adjustment uses a focused gross-amount form with a source-aware stock quantity
  field when the invoice moved inventory. Correction documents remain visible in
  the purchasing/sales document lists and approval queue, including their
  inventory/COGS posting lines in detail drill-down
- Cash & banking includes statement-line entry, CSV import, auto-match
  suggestions, one-click match/unmatch and ignore/restore controls
- Inventory shows per-warehouse badges, reorder-point purchase suggestions and
  exposes inventory adjustment/transfer documents in the same approval lifecycle
  as other documents
- Settings exposes the persistence backend, workspace file location, workspace
  switcher/creation and backup management; browser builds see an explanatory
  empty state instead of native-only controls
- Initial workspace hydration uses an application-shaped skeleton rather than a
  spinner; route-level loading UI uses the same skeleton language
- Empty modules explain what is missing and how to populate it; operational and
  import failures appear as dismissible inline error banners, with route error
  boundaries as the final recovery surface
- AI review is a severity/category-filtered exception workbench rather than a
  chatbot: findings explain the issue, expose linked source-document drill-down
  where available, and state clearly that deterministic assistance never posts
- Settings expose the active persistence backend, native-file location when
  available, desktop-shell availability and write-protection state so storage
  behavior is inspectable rather than hidden

## Conventions

- Tailwind CSS v4 + DaisyUI 5; grayscale-first palette, semantic colors only for
  success/warning/info/error states
- Monospace for amounts, account codes and document numbers
- Phosphor icons (`react-icons/pi`)
- Vietnamese-aware formatting: đồng amounts grouped with dots or plain digits,
  no decimal fraction
- Dense, keyboard-friendly data entry — accountants live on the keyboard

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
- Fixed assets expose accumulated and net-book values plus a monthly action that
  queues depreciation journals for approval
- Cash & banking includes statement-line entry, auto-match suggestions,
  one-click match/unmatch and ignore/restore controls
- Inventory shows per-warehouse badges and exposes inventory adjustment
  documents in the same approval lifecycle as other documents

## Conventions

- Tailwind CSS v4 + DaisyUI 5; grayscale-first palette, semantic colors only for
  success/warning/info/error states
- Monospace for amounts, account codes and document numbers
- Phosphor icons (`react-icons/pi`)
- Vietnamese-aware formatting: đồng amounts grouped with dots or plain digits,
  no decimal fraction
- Dense, keyboard-friendly data entry — accountants live on the keyboard

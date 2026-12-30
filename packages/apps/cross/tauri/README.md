# Open Accounting app

Local-first accounting workspace implemented as a Next.js static export inside a
Tauri v2 shell.

```bash
pnpm install
pnpm dev
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm dev:desktop
```

The implemented slices cover double-entry validation, document approval, cash
movement summaries, purchasing and sales invoices, integer VAT splitting, linked
e-invoice lifecycle controls, stock movements on invoice approval,
weighted-average inventory cost, invoice-linked receipt/payment settlement,
over-settlement prevention, linked e-invoice adjustment/cancellation correction
documents with settlement-aware validation, effective invoice amounts and
quantity-aware stock/COGS correction movements, receivable/payable aging, direct
cash-flow reporting, fixed-asset depreciation journal workflows, manual and
CSV-imported bank-statement reconciliation, warehouse-aware stock movements,
inventory adjustment and transfer documents, reorder-point purchase suggestions,
trial balance, income statement, VAT summary, fixed-asset master data, document
detail drill-down, structured severity/category-filtered offline review findings
with document drill-down, loading/empty/error state handling, native desktop
app-data persistence with browser migration/fallback, multi-workspace management
with backup/restore snapshots, master-data management for company profile,
parties, items and warehouses, and JSON import/export.

## Screenshots

| Light overview                                                       | Dark overview                                                      |
| -------------------------------------------------------------------- | ------------------------------------------------------------------ |
| ![Overview in light mode](screenshots/desktop/01-overview-light.png) | ![Overview in dark mode](screenshots/desktop/02-overview-dark.png) |

| Cash & banking                                             | Inventory                                          | E-invoices                                           |
| ---------------------------------------------------------- | -------------------------------------------------- | ---------------------------------------------------- |
| ![Cash & banking](screenshots/desktop/03-cash-banking.png) | ![Inventory](screenshots/desktop/07-inventory.png) | ![E-invoices](screenshots/desktop/06-e-invoices.png) |

| Reports                                        | Document detail                                                | AI review                                          |
| ---------------------------------------------- | -------------------------------------------------------------- | -------------------------------------------------- |
| ![Reports](screenshots/desktop/11-reports.png) | ![Document detail](screenshots/desktop/14-document-detail.png) | ![AI review](screenshots/desktop/12-ai-review.png) |

| New document form                                        | Sales invoice form                                                  | Inventory adjustment form                                                    |
| -------------------------------------------------------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| ![New document](screenshots/desktop/15-new-document.png) | ![Sales invoice form](screenshots/desktop/16-new-sales-invoice.png) | ![Inventory adjustment](screenshots/desktop/17-new-inventory-adjustment.png) |

| Multi-line journal editor                                            |
| -------------------------------------------------------------------- |
| ![Multi-line journal](screenshots/desktop/33-multi-line-journal.png) |

| Stock-aware e-invoice adjustment form                                             | Correction document detail                                                           |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| ![E-invoice adjustment form](screenshots/desktop/21-einvoice-adjustment-form.png) | ![Correction document detail](screenshots/desktop/22-einvoice-adjustment-detail.png) |

| Master data registers                                  | Master data item form                                                      |
| ------------------------------------------------------ | -------------------------------------------------------------------------- |
| ![Master data](screenshots/desktop/23-master-data.png) | ![Master data item form](screenshots/desktop/24-master-data-item-form.png) |

| Party account statement                                        | Period-filtered reporting                                        | As-of aging reconstruction                             |
| -------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------ |
| ![Party statement](screenshots/desktop/29-party-statement.png) | ![Period reporting](screenshots/desktop/30-period-reporting.png) | ![As-of aging](screenshots/desktop/31-as-of-aging.png) |

| Fixed-asset register with disposal                       | New fixed-asset form                                           |
| -------------------------------------------------------- | -------------------------------------------------------------- |
| ![Fixed assets](screenshots/desktop/09-fixed-assets.png) | ![New fixed asset](screenshots/desktop/25-new-fixed-asset.png) |

| VAT settlement in the Tax module       | General ledger drill-down                                    |
| -------------------------------------- | ------------------------------------------------------------ |
| ![Tax](screenshots/desktop/08-tax.png) | ![General ledger](screenshots/desktop/26-general-ledger.png) |

| Balance sheet and income closing                           | Opening balance assistant                                        |
| ---------------------------------------------------------- | ---------------------------------------------------------------- |
| ![Balance sheet](screenshots/desktop/27-balance-sheet.png) | ![Opening balances](screenshots/desktop/28-opening-balances.png) |

| Inventory transfer form                                                  | Settings with persistence backend                | Recurring documents                                                    |
| ------------------------------------------------------------------------ | ------------------------------------------------ | ---------------------------------------------------------------------- |
| ![Inventory transfer](screenshots/desktop/18-new-inventory-transfer.png) | ![Settings](screenshots/desktop/13-settings.png) | ![Recurring documents](screenshots/desktop/32-recurring-documents.png) |

| Stock card                                           | Approvals                                          | Purchasing                                           |
| ---------------------------------------------------- | -------------------------------------------------- | ---------------------------------------------------- |
| ![Stock card](screenshots/desktop/34-stock-card.png) | ![Approvals](screenshots/desktop/10-approvals.png) | ![Purchasing](screenshots/desktop/04-purchasing.png) |

| Printable voucher                              | Sales                                      |
| ---------------------------------------------- | ------------------------------------------ |
| ![Voucher](screenshots/desktop/35-voucher.png) | ![Sales](screenshots/desktop/05-sales.png) |

| Document search                                                |
| -------------------------------------------------------------- |
| ![Document search](screenshots/desktop/36-document-search.png) |

| Audit trail                                            |
| ------------------------------------------------------ |
| ![Audit trail](screenshots/desktop/37-audit-trail.png) |

| Loading skeleton                                                 | Error state                                            | Empty state                                            |
| ---------------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------ |
| ![Loading skeleton](screenshots/desktop/00-loading-skeleton.png) | ![Error state](screenshots/desktop/19-error-state.png) | ![Empty state](screenshots/desktop/20-empty-state.png) |

# Open Accounting

Open Accounting is a clean-room, local-first accounting workspace inspired by
the breadth of modern Vietnamese accounting products: cash and banking,
purchasing, sales, electronic invoices, inventory, tax, fixed assets, approval
workflows, management reporting and AI-assisted review.

The repository is a pnpm/Turborepo monorepo.

- `packages/landing` — static marketing site for GitHub Pages.
- `packages/apps/cross/tauri` — Next.js static-export product app embedded in a
  Tauri v2 desktop shell.

## Screenshots

### Accounting app

<table>
  <tr>
    <td width="50%">
      <img src="packages/apps/cross/tauri/screenshots/desktop/01-overview-light.png" alt="Open Accounting overview in light mode" />
    </td>
    <td width="50%">
      <img src="packages/apps/cross/tauri/screenshots/desktop/02-overview-dark.png" alt="Open Accounting overview in dark mode" />
    </td>
  </tr>
  <tr>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/06-e-invoices.png" alt="Electronic invoice lifecycle" />
    </td>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/07-inventory.png" alt="Inventory register" />
    </td>
  </tr>
  <tr>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/11-reports.png" alt="Trial balance and income statement reports" />
    </td>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/14-document-detail.png" alt="Accounting document detail drill-down" />
    </td>
  </tr>
  <tr>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/15-new-document.png" alt="New accounting document form" />
    </td>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/16-new-sales-invoice.png" alt="New sales invoice document form" />
    </td>
  </tr>
  <tr>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/18-new-inventory-transfer.png" alt="Warehouse transfer document form" />
    </td>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/21-einvoice-adjustment-form.png" alt="Stock-aware linked e-invoice adjustment form" />
    </td>
  </tr>
  <tr>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/22-einvoice-adjustment-detail.png" alt="Inventory-aware invoice correction document detail" />
    </td>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/12-ai-review.png" alt="Structured offline AI review workbench" />
    </td>
  </tr>
  <tr>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/23-master-data.png" alt="Master data registers for parties, items and warehouses" />
    </td>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/24-master-data-item-form.png" alt="New inventory item master data form" />
    </td>
  </tr>
  <tr>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/09-fixed-assets.png" alt="Fixed-asset register with disposal controls" />
    </td>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/25-new-fixed-asset.png" alt="New fixed-asset creation form" />
    </td>
  </tr>
  <tr>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/08-tax.png" alt="Tax module with period-end VAT settlement" />
    </td>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/26-general-ledger.png" alt="General ledger drill-down from the trial balance" />
    </td>
  </tr>
  <tr>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/30-period-reporting.png" alt="Period-filtered reports with as-of trial balance" />
    </td>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/11-reports.png" alt="Reports with trial balance and income statement" />
    </td>
  </tr>
  <tr>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/29-party-statement.png" alt="Period-scoped customer account statement in master data" />
    </td>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/31-as-of-aging.png" alt="As-of receivable and payable aging reconstruction" />
    </td>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/03-cash-banking.png" alt="Cash and banking with bank-statement reconciliation" />
    </td>
  </tr>
  <tr>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/27-balance-sheet.png" alt="Balance sheet and period-end income closing" />
    </td>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/28-opening-balances.png" alt="Opening balance migration assistant" />
    </td>
  </tr>
  <tr>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/13-settings.png" alt="Settings showing native persistence backend state" />
    </td>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/20-empty-state.png" alt="Helpful empty states in the inventory module" />
    </td>
  </tr>
  <tr>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/32-recurring-documents.png" alt="Recurring document templates on the dashboard" />
    </td>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/10-approvals.png" alt="Approval queue with pending documents" />
    </td>
  </tr>
  <tr>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/33-multi-line-journal.png" alt="Multi-line journal entry editor" />
    </td>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/17-new-inventory-adjustment.png" alt="Inventory adjustment document form" />
    </td>
  </tr>
  <tr>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/34-stock-card.png" alt="Per-item stock card with movement history" />
    </td>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/04-purchasing.png" alt="Purchasing module with supplier invoices" />
    </td>
  </tr>
  <tr>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/35-voucher.png" alt="Printable voucher preview with signature blocks" />
    </td>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/05-sales.png" alt="Sales module with receivables positions" />
    </td>
  </tr>
  <tr>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/36-document-search.png" alt="Global document search with ranked results" />
    </td>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/19-error-state.png" alt="Recoverable error state" />
    </td>
  </tr>
  <tr>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/37-audit-trail.png" alt="Audit trail with chronological operational history" />
    </td>
    <td>
      <img src="packages/apps/cross/tauri/screenshots/desktop/00-loading-skeleton.png" alt="Loading skeleton while the workspace hydrates" />
    </td>
  </tr>
</table>

### Landing site

<table>
  <tr>
    <td width="38%">
      <img src="packages/landing/screenshots/desktop/00-home-light.png" alt="Open Accounting landing page in light mode" />
    </td>
    <td width="38%">
      <img src="packages/landing/screenshots/desktop/00-home-dark.png" alt="Open Accounting landing page in dark mode" />
    </td>
    <td width="24%">
      <img src="packages/landing/screenshots/mobile/00-home-light.png" alt="Open Accounting landing page on mobile" />
    </td>
  </tr>
</table>

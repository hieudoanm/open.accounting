'use client';

import { useMemo, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent, ReactNode } from 'react';
import {
  PiArrowCounterClockwise,
  PiBank,
  PiBookOpenText,
  PiCalculatorBold,
  PiCaretLeft,
  PiChartLineUp,
  PiCheckCircle,
  PiClipboardText,
  PiClockCounterClockwise,
  PiDatabase,
  PiDownloadSimple,
  PiEye,
  PiFilePlus,
  PiFiles,
  PiGauge,
  PiInvoice,
  PiMoon,
  PiPackage,
  PiRobot,
  PiSun,
  PiUploadSimple,
  PiVault,
  PiCopy,
  PiNotePencil,
  PiPrinter,
  PiPaperclip,
  PiWarningCircle,
} from 'react-icons/pi';

import {
  accountLedgerPosition,
  accumulatedDepreciation,
  bankReconciliationRows,
  bankReconciliationSummary,
  cashFlowForecast,
  cashFlowReport,
  cashMovement,
  cashPosition,
  documentInvoiceAmounts,
  validateDocumentDuplication,
  trialBalanceCsv,
  generalLedgerCsv,
  invoiceSettlementCsv,
  auditTrail,
  amountInWords,
  searchDocuments,
  documentAttachments,
  documentNotes,
  effectiveInvoiceAmounts,
  effectiveInvoiceGross,
  balanceSheet,
  formatVnd,
  generalLedger,
  monthlyIncomeTrend,
  incomeClosingAmounts,
  incomeStatement,
  itemStockCard,
  inventoryValuationReport,
  inventoryValue,
  invoiceSettlementRows,
  isInvoiceCorrectionDocument,
  monthlyDepreciation,
  netBookValue,
  reorderSuggestions,
  reviewFindings,
  reviewWorkspace,
  sumEntries,
  taxSummary,
  trialBalance,
  vatSettlementAmounts,
  trialBalanceTotals,
  validateDocument,
  validateInvoiceCorrection,
  type InvoiceCorrectionInput,
  warehouseStockSummary,
  type InvoiceSettlementRow,
  type ReviewCategory,
} from '@/lib/accounting';
import LoadingSkeleton from '@/components/LoadingSkeleton';
import CompanyProfileCard from '@/components/CompanyProfileCard';
import OpeningBalanceModal from '@/components/OpeningBalanceModal';
import {
  DisposeAssetButton,
  NewAssetModal,
} from '@/components/FixedAssetForms';
import MasterDataModule from '@/components/MasterDataModule';
import RecurringDocumentsCard from './RecurringDocumentsCard';
import WorkspaceManagerCard from '@/components/WorkspaceManagerCard';
import { useAccounting, type AccountingState } from '@/lib/useAccounting';
import { DOCUMENT_TYPE_LABELS } from '@/lib/types';
import type {
  AccountingDocument,
  DocumentInput,
  DocumentStatus,
  DocumentType,
  InventoryAdjustmentDirection,
  Invoice,
  InvoiceCorrectionDirection,
  WorkspaceData,
} from '@/lib/types';

type ModuleId =
  | 'dashboard'
  | 'cash'
  | 'purchasing'
  | 'sales'
  | 'invoices'
  | 'inventory'
  | 'tax'
  | 'assets'
  | 'approvals'
  | 'reports'
  | 'audit'
  | 'assistant'
  | 'masterData'
  | 'settings';

const MODULES: Array<{ id: ModuleId; label: string; icon: typeof PiGauge }> = [
  { id: 'dashboard', label: 'Overview', icon: PiGauge },
  { id: 'cash', label: 'Cash & banking', icon: PiBank },
  { id: 'purchasing', label: 'Purchasing', icon: PiVault },
  { id: 'sales', label: 'Sales', icon: PiChartLineUp },
  { id: 'invoices', label: 'E-invoices', icon: PiInvoice },
  { id: 'inventory', label: 'Inventory', icon: PiPackage },
  { id: 'tax', label: 'Tax', icon: PiClipboardText },
  { id: 'assets', label: 'Fixed assets', icon: PiBookOpenText },
  { id: 'approvals', label: 'Approvals', icon: PiCheckCircle },
  { id: 'reports', label: 'Reports', icon: PiFiles },
  { id: 'audit', label: 'Audit trail', icon: PiClockCounterClockwise },
  { id: 'assistant', label: 'AI review', icon: PiRobot },
  { id: 'masterData', label: 'Master data', icon: PiDatabase },
  { id: 'settings', label: 'Settings', icon: PiArrowCounterClockwise },
];

function cx(...classes: Array<string | false | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

function Card({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cx(
        'card border-base-300 bg-base-100 border shadow-sm',
        className
      )}>
      <div className="card-body p-5">{children}</div>
    </section>
  );
}

function ModuleHeader({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-black tracking-tight">{title}</h1>
        <p className="text-base-content/55 mt-1 max-w-2xl text-sm">
          {description}
        </p>
      </div>
      {action}
    </div>
  );
}

function StatusBadge({ status }: { status: DocumentStatus }) {
  const style =
    status === 'approved'
      ? 'badge-success'
      : status === 'pendingApproval'
        ? 'badge-warning'
        : status === 'cancelled'
          ? 'badge-error'
          : 'badge-neutral';
  const label = status === 'pendingApproval' ? 'pending approval' : status;
  return (
    <span className={cx('badge badge-sm font-semibold', style)}>{label}</span>
  );
}

function SettlementStatusBadge({
  status,
}: {
  status: InvoiceSettlementRow['settlementStatus'];
}) {
  const style =
    status === 'settled'
      ? 'badge-success'
      : status === 'partiallySettled'
        ? 'badge-warning'
        : 'badge-neutral';
  const label =
    status === 'partiallySettled'
      ? 'partially settled'
      : status === 'settled'
        ? 'settled'
        : 'open';
  return (
    <span className={cx('badge badge-sm font-semibold', style)}>{label}</span>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="border-base-300 grid place-items-center rounded-2xl border border-dashed p-10 text-center">
      <PiWarningCircle className="text-base-content/30 mb-3 size-8" />
      <h3 className="font-bold">{title}</h3>
      <p className="text-base-content/50 mt-1 max-w-md text-sm">{body}</p>
    </div>
  );
}

function ErrorBanner({
  message,
  onDismiss,
}: {
  message: string;
  onDismiss: () => void;
}) {
  return (
    <div className="alert alert-error mb-4 shadow-sm" role="alert">
      <PiWarningCircle className="size-5 shrink-0" />
      <span className="text-sm font-semibold">{message}</span>
      <button
        type="button"
        className="btn btn-xs btn-ghost ml-auto"
        aria-label="Dismiss error"
        onClick={onDismiss}>
        Dismiss
      </button>
    </div>
  );
}

function MetricCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <Card>
      <p className="text-base-content/50 text-xs font-bold tracking-[0.18em] uppercase">
        {label}
      </p>
      <p className="mt-2 font-mono text-2xl font-black tracking-tight">
        {value}
      </p>
      <p className="text-base-content/50 mt-1 text-xs">{detail}</p>
    </Card>
  );
}

function documentTotal(document: AccountingDocument): number {
  if (document.type === 'purchaseInvoice' || document.type === 'salesInvoice') {
    const amounts = documentInvoiceAmounts(document);
    return amounts.net + amounts.vat;
  }
  if (isInvoiceCorrectionDocument(document)) {
    return document.entries
      .filter(
        (entry) => entry.accountCode === '131' || entry.accountCode === '331'
      )
      .reduce((total, entry) => total + entry.debit + entry.credit, 0);
  }
  return sumEntries(document.entries).debit;
}

function partyName(data: WorkspaceData, partyId?: string): string {
  return data.parties.find((party) => party.id === partyId)?.name ?? '—';
}

function actionLabel(
  document: AccountingDocument
): { next: DocumentStatus; label: string } | null {
  if (document.status === 'draft')
    return { next: 'pendingApproval', label: 'Submit' };
  if (document.status === 'pendingApproval')
    return { next: 'approved', label: 'Approve' };
  return null;
}

function invoiceActions(invoice: Invoice): Array<{
  next: Invoice['state'];
  label: string;
  className: string;
}> {
  if (invoice.state === 'draft') {
    return [
      {
        next: 'issued',
        label: invoice.direction === 'outbound' ? 'Issue' : 'Register',
        className: 'btn-primary',
      },
      { next: 'cancelled', label: 'Cancel', className: 'btn-ghost text-error' },
    ];
  }
  return [];
}

function ApprovalsQueue({
  data,
  accounting,
  onView,
}: {
  data: WorkspaceData;
  accounting: AccountingState;
  onView: (id: string) => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<{
    approved: string[];
    failed: { number: string; error: string }[];
  } | null>(null);
  const documents = data.documents.filter(
    (document) => document.status === 'pendingApproval'
  );
  const allSelected =
    documents.length > 0 &&
    documents.every((document) => selected.includes(document.id));
  const toggleAll = () => {
    setSelected(allSelected ? [] : documents.map((document) => document.id));
    setFeedback(null);
  };
  const toggle = (documentId: string) => {
    setSelected((current) =>
      current.includes(documentId)
        ? current.filter((id) => id !== documentId)
        : [...current, documentId]
    );
    setFeedback(null);
  };
  const approveSelected = () => {
    const outcome = accounting.approveDocuments(selected);
    setFeedback(outcome);
    setSelected([]);
  };
  const selectedCount = selected.length;
  return (
    <>
      <Card className="mb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-black">Bulk approval</h2>
            <p className="text-base-content/50 mt-1 text-sm">
              Select documents below and approve them in one batch. Each
              document is validated in sequence — liquidity, inventory and
              settlement checks see the approvals that came before it in the
              batch.
            </p>
          </div>
          <div className="flex items-center gap-3">
            {selectedCount > 0 ? (
              <span className="badge badge-neutral">
                {selectedCount} selected
              </span>
            ) : null}
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={selectedCount === 0}
              onClick={approveSelected}>
              <PiCheckCircle /> Approve selected
            </button>
          </div>
        </div>
        {feedback ? (
          <div className="mt-3 space-y-1 text-sm">
            {feedback.approved.length > 0 ? (
              <p className="text-success">
                Approved: {feedback.approved.join(', ')}.
              </p>
            ) : null}
            {feedback.failed.map((failure) => (
              <p key={failure.number} className="text-error">
                {failure.number}: {failure.error}
              </p>
            ))}
            {feedback.approved.length === 0 && feedback.failed.length === 0 ? (
              <p className="text-base-content/50">Nothing was approved.</p>
            ) : null}
          </div>
        ) : null}
      </Card>
      {documents.length === 0 ? (
        <EmptyState
          title="Approval queue clear"
          body="Submit documents for approval and they will wait here for review."
        />
      ) : (
        <div className="border-base-300 overflow-x-auto rounded-2xl border">
          <table className="table-sm table">
            <thead>
              <tr>
                <th>
                  <input
                    type="checkbox"
                    className="checkbox checkbox-sm"
                    aria-label="Select all pending documents"
                    checked={allSelected}
                    onChange={toggleAll}
                  />
                </th>
                <th>Number</th>
                <th>Date</th>
                <th>Party</th>
                <th>Description</th>
                <th className="text-right">Amount</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {documents.map((document) => (
                <tr key={document.id}>
                  <td>
                    <input
                      type="checkbox"
                      className="checkbox checkbox-sm"
                      aria-label={`Select ${document.number}`}
                      checked={selected.includes(document.id)}
                      onChange={() => toggle(document.id)}
                    />
                  </td>
                  <td className="font-mono font-bold">{document.number}</td>
                  <td className="font-mono">{document.date}</td>
                  <td>{partyName(data, document.partyId)}</td>
                  <td className="max-w-xs truncate">{document.description}</td>
                  <td className="text-right font-mono font-bold">
                    {formatVnd(documentTotal(document))}
                  </td>
                  <td>
                    <div className="flex justify-end gap-1">
                      <button
                        className="btn btn-xs btn-ghost btn-square"
                        aria-label={`View ${document.number}`}
                        onClick={() => onView(document.id)}>
                        <PiEye />
                      </button>
                      <button
                        className="btn btn-xs btn-primary"
                        onClick={() =>
                          accounting.transitionDocument(document.id, 'approved')
                        }>
                        Approve
                      </button>
                      <button
                        className="btn btn-xs btn-ghost"
                        onClick={() =>
                          accounting.transitionDocument(document.id, 'draft')
                        }>
                        Return
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function DocumentsTable({
  data,
  documents,
  onTransition,
  onView,
}: {
  data: WorkspaceData;
  documents: AccountingDocument[];
  onTransition: (id: string, next: DocumentStatus) => void;
  onView: (id: string) => void;
}) {
  if (documents.length === 0) {
    return (
      <EmptyState
        title="No documents"
        body="Create a document to start this ledger slice."
      />
    );
  }
  return (
    <div className="border-base-300 overflow-x-auto rounded-2xl border">
      <table className="table-sm table">
        <thead>
          <tr>
            <th>Number</th>
            <th>Date</th>
            <th>Party</th>
            <th>Description</th>
            <th className="text-right">Amount</th>
            <th>Status</th>
            <th className="text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {documents.map((document) => {
            const action = actionLabel(document);
            return (
              <tr key={document.id}>
                <td className="font-mono font-bold">{document.number}</td>
                <td className="font-mono">{document.date}</td>
                <td>{partyName(data, document.partyId)}</td>
                <td className="max-w-xs truncate">{document.description}</td>
                <td className="text-right font-mono font-bold">
                  {formatVnd(documentTotal(document))}
                </td>
                <td>
                  <StatusBadge status={document.status} />
                </td>
                <td>
                  <div className="flex justify-end gap-1">
                    <button
                      className="btn btn-xs btn-ghost btn-square"
                      aria-label={`View ${document.number}`}
                      onClick={() => onView(document.id)}>
                      <PiEye />
                    </button>
                    {action ? (
                      <button
                        className="btn btn-xs btn-primary"
                        onClick={() => onTransition(document.id, action.next)}>
                        {action.label}
                      </button>
                    ) : null}
                    {document.status === 'pendingApproval' ? (
                      <button
                        className="btn btn-xs btn-ghost"
                        onClick={() => onTransition(document.id, 'draft')}>
                        Return
                      </button>
                    ) : null}
                    {document.status !== 'approved' &&
                    document.status !== 'cancelled' ? (
                      <button
                        className="btn btn-xs btn-ghost text-error"
                        onClick={() => onTransition(document.id, 'cancelled')}>
                        Cancel
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function SettlementMetrics({
  rows,
  openLabel,
  settledLabel,
}: {
  rows: InvoiceSettlementRow[];
  openLabel: string;
  settledLabel: string;
}) {
  const outstanding = rows.reduce(
    (total, row) => total + row.outstandingAmount,
    0
  );
  const settled = rows.reduce((total, row) => total + row.settledAmount, 0);
  const aged = rows.filter(
    (row) => row.outstandingAmount > 0 && row.ageDays > 30
  );
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <MetricCard
        label={openLabel}
        value={formatVnd(outstanding)}
        detail={`${rows.filter((row) => row.outstandingAmount > 0).length} invoice(s) still open`}
      />
      <MetricCard
        label={settledLabel}
        value={formatVnd(settled)}
        detail="Approved invoice-linked cash allocations"
      />
      <MetricCard
        label="Aged over 30 days"
        value={formatVnd(
          aged.reduce((total, row) => total + row.outstandingAmount, 0)
        )}
        detail={`${aged.length} invoice(s) in older aging buckets`}
      />
    </div>
  );
}

function OpenInvoiceSettlementTable({
  data,
  direction,
  onView,
}: {
  data: WorkspaceData;
  direction: Invoice['direction'];
  onView: (documentId: string) => void;
}) {
  const rows = invoiceSettlementRows(data)
    .filter((row) => row.invoice.direction === direction)
    .sort((a, b) => b.outstandingAmount - a.outstandingAmount);
  if (rows.length === 0) {
    return (
      <EmptyState
        title="No approved invoice balances"
        body="Approve a customer or supplier invoice to start settlement tracking."
      />
    );
  }
  const totals = rows.reduce(
    (total, row) => ({
      gross: total.gross + row.grossAmount,
      settled: total.settled + row.settledAmount,
      outstanding: total.outstanding + row.outstandingAmount,
    }),
    { gross: 0, settled: 0, outstanding: 0 }
  );
  return (
    <Card>
      <div className="overflow-x-auto">
        <table className="table-sm table whitespace-nowrap">
          <thead>
            <tr>
              <th>Invoice</th>
              <th>Source</th>
              <th>Party</th>
              <th>Date</th>
              <th className="text-right">Gross</th>
              <th className="text-right">Settled</th>
              <th className="text-right">Outstanding</th>
              <th>Due</th>
              <th>Age</th>
              <th>Status</th>
              <th className="text-right">
                <span className="sr-only">View</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.invoice.id}>
                <td className="font-mono font-bold">{row.invoice.number}</td>
                <td className="font-mono">{row.sourceDocument.number}</td>
                <td>{row.partyName}</td>
                <td className="font-mono">{row.invoice.date}</td>
                <td className="text-right font-mono">
                  {formatVnd(row.grossAmount)}
                </td>
                <td className="text-right font-mono">
                  {formatVnd(row.settledAmount)}
                </td>
                <td className="text-right font-mono font-bold">
                  {formatVnd(row.outstandingAmount)}
                </td>
                <td>
                  <span className="font-mono">{row.dueDate}</span>
                  {row.overdue ? (
                    <span className="badge badge-error badge-sm ml-2">
                      overdue
                    </span>
                  ) : null}
                </td>
                <td>
                  <span className="font-mono">{row.ageDays}d</span>
                  <span className="badge badge-outline badge-sm ml-2">
                    {row.agingBucket}
                  </span>
                </td>
                <td>
                  <SettlementStatusBadge status={row.settlementStatus} />
                </td>
                <td>
                  <div className="flex justify-end">
                    <button
                      className="btn btn-xs btn-ghost btn-square"
                      aria-label={`View source ${row.sourceDocument.number}`}
                      onClick={() => onView(row.sourceDocument.id)}>
                      <PiEye />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-bold">
              <td colSpan={4}>Total</td>
              <td className="text-right font-mono">
                {formatVnd(totals.gross)}
              </td>
              <td className="text-right font-mono">
                {formatVnd(totals.settled)}
              </td>
              <td className="text-right font-mono">
                {formatVnd(totals.outstanding)}
              </td>
              <td colSpan={4} />
            </tr>
          </tfoot>
        </table>
      </div>
    </Card>
  );
}

function ReorderSuggestionsCard({ data }: { data: WorkspaceData }) {
  const suggestions = reorderSuggestions(data);
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-black">Reorder purchase suggestions</h2>
          <p className="text-base-content/50 mt-1 text-sm">
            Quantities needed to return low-stock items to their reorder point.
          </p>
        </div>
        <span className="badge badge-outline">
          {suggestions.length} suggestion(s)
        </span>
      </div>
      <div className="mt-4">
        {suggestions.length === 0 ? (
          <EmptyState
            title="No reorder suggestions"
            body={
              data.items.length === 0
                ? 'No inventory items are available for reorder analysis.'
                : 'All tracked inventory items are at or above their reorder points.'
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-sm table whitespace-nowrap">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Item</th>
                  <th className="text-right">On hand</th>
                  <th className="text-right">Reorder point</th>
                  <th className="text-right">Suggested purchase</th>
                </tr>
              </thead>
              <tbody>
                {suggestions.map(({ item, suggestedQuantity }) => (
                  <tr key={item.sku}>
                    <td className="font-mono font-bold">{item.sku}</td>
                    <td>{item.name}</td>
                    <td className="text-right font-mono">{item.onHand}</td>
                    <td className="text-right font-mono">
                      {item.reorderPoint}
                    </td>
                    <td className="text-right font-mono font-bold">
                      {suggestedQuantity} {item.unit}(s)
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Card>
  );
}

function BankReconciliationCard({
  data,
  onAdd,
  onImport,
  onAutoMatch,
  onMatch,
  onUnmatch,
  onIgnore,
  onError,
}: {
  data: WorkspaceData;
  onAdd: (input: {
    date: string;
    reference: string;
    description: string;
    amount: number;
  }) => void;
  onImport: (csv: string) => number;
  onAutoMatch: () => void;
  onMatch: (lineId: string, documentId: string) => void;
  onUnmatch: (lineId: string) => void;
  onIgnore: (lineId: string, ignored: boolean) => void;
  onError: (cause: unknown, fallback: string) => void;
}) {
  const [lineFormOpen, setLineFormOpen] = useState(false);
  const [lineDate, setLineDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [lineReference, setLineReference] = useState('');
  const [lineDescription, setLineDescription] = useState('');
  const [lineAmount, setLineAmount] = useState('');
  const csvInputRef = useRef<HTMLInputElement>(null);
  const rows = bankReconciliationRows(data);
  const summary = bankReconciliationSummary(data);
  const suggestedCount = rows.filter((row) => row.suggestedDocument).length;
  const submitLine = (event: FormEvent) => {
    event.preventDefault();
    const amount = Number.parseInt(
      lineAmount.replaceAll('.', '').replaceAll(',', ''),
      10
    );
    try {
      onAdd({
        date: lineDate,
        reference: lineReference,
        description: lineDescription,
        amount,
      });
      setLineReference('');
      setLineDescription('');
      setLineAmount('');
      setLineFormOpen(false);
    } catch (cause) {
      onError(cause, 'Could not add statement line.');
    }
  };
  const importStatementFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    void file
      .text()
      .then((csv) => {
        try {
          onImport(csv);
        } catch (cause) {
          onError(cause, 'Could not import the bank statement CSV.');
        }
      })
      .catch((cause) => {
        onError(cause, 'Could not read the bank statement CSV.');
      });
    event.target.value = '';
  };
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-black">Bank reconciliation</h2>
          <p className="text-base-content/50 mt-1 text-sm">
            Capture or import statement lines, then match them with approved
            cash movements. CSV columns: date, reference, description, signed
            amount.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="badge badge-success badge-outline">
            {summary.matchedLines} matched
          </span>
          <span className="badge badge-warning badge-outline">
            {summary.unmatchedLines} unmatched lines
          </span>
          <span className="badge badge-outline">
            {summary.unmatchedDocuments} unmatched ledger movements
          </span>
          <button
            className="btn btn-sm btn-ghost"
            onClick={() => setLineFormOpen((open) => !open)}>
            Add line
          </button>
          <button
            className="btn btn-sm btn-ghost"
            onClick={() => csvInputRef.current?.click()}>
            Import CSV
          </button>
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            aria-label="Import bank statement CSV"
            onChange={importStatementFile}
          />
          <button
            className="btn btn-sm btn-outline"
            disabled={suggestedCount === 0}
            onClick={onAutoMatch}>
            Auto-match {suggestedCount ? `(${suggestedCount})` : ''}
          </button>
        </div>
      </div>
      {lineFormOpen ? (
        <form
          className="bg-base-200 mt-4 grid gap-3 rounded-2xl p-4 md:grid-cols-5"
          onSubmit={submitLine}>
          <label className="form-control">
            <span className="label-text mb-1 text-xs font-bold">Date</span>
            <input
              className="input input-sm input-bordered w-full font-mono"
              type="date"
              value={lineDate}
              onChange={(event) => setLineDate(event.target.value)}
              required
            />
          </label>
          <label className="form-control">
            <span className="label-text mb-1 text-xs font-bold">Reference</span>
            <input
              className="input input-sm input-bordered w-full font-mono"
              value={lineReference}
              onChange={(event) => setLineReference(event.target.value)}
              required
            />
          </label>
          <label className="form-control md:col-span-2">
            <span className="label-text mb-1 text-xs font-bold">
              Description
            </span>
            <input
              className="input input-sm input-bordered w-full"
              value={lineDescription}
              onChange={(event) => setLineDescription(event.target.value)}
              required
            />
          </label>
          <label className="form-control">
            <span className="label-text mb-1 text-xs font-bold">
              Signed amount
            </span>
            <input
              className="input input-sm input-bordered w-full font-mono"
              inputMode="numeric"
              value={lineAmount}
              onChange={(event) => setLineAmount(event.target.value)}
              placeholder="-2500000"
              required
            />
          </label>
          <div className="flex justify-end gap-2 md:col-span-5">
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => setLineFormOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-sm btn-primary">
              Add statement line
            </button>
          </div>
        </form>
      ) : null}
      {rows.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            title="No bank statement lines"
            body="Captured bank statement lines will appear here for offline reconciliation."
          />
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="table-sm table whitespace-nowrap">
            <thead>
              <tr>
                <th>Date</th>
                <th>Reference</th>
                <th>Description</th>
                <th className="text-right">Amount</th>
                <th>Status</th>
                <th>Document</th>
                <th>Suggestion</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ line, matchedDocument, suggestedDocument }) => (
                <tr key={line.id}>
                  <td className="font-mono">{line.date}</td>
                  <td className="font-mono font-bold">{line.reference}</td>
                  <td className="max-w-xs truncate">{line.description}</td>
                  <td
                    className={cx(
                      'text-right font-mono font-bold',
                      line.amount >= 0 ? 'text-success' : 'text-error'
                    )}>
                    {line.amount >= 0 ? '+' : '−'}
                    {formatVnd(Math.abs(line.amount))}
                  </td>
                  <td>
                    <span
                      className={cx(
                        'badge badge-sm font-semibold',
                        line.status === 'matched'
                          ? 'badge-success'
                          : line.status === 'ignored'
                            ? 'badge-neutral'
                            : 'badge-warning'
                      )}>
                      {line.status}
                    </span>
                  </td>
                  <td className="font-mono">
                    {matchedDocument?.number ?? '—'}
                  </td>
                  <td className="font-mono">
                    {line.status === 'unmatched'
                      ? (suggestedDocument?.number ?? '—')
                      : '—'}
                  </td>
                  <td>
                    <div className="flex justify-end gap-1">
                      {line.status === 'unmatched' && suggestedDocument ? (
                        <button
                          className="btn btn-xs btn-primary"
                          onClick={() =>
                            onMatch(line.id, suggestedDocument.id)
                          }>
                          Match
                        </button>
                      ) : null}
                      {line.status === 'matched' ? (
                        <button
                          className="btn btn-xs btn-ghost"
                          onClick={() => onUnmatch(line.id)}>
                          Unmatch
                        </button>
                      ) : null}
                      {line.status === 'ignored' ? (
                        <button
                          className="btn btn-xs btn-ghost"
                          onClick={() => onIgnore(line.id, false)}>
                          Restore
                        </button>
                      ) : (
                        <button
                          className="btn btn-xs btn-ghost"
                          onClick={() => onIgnore(line.id, true)}>
                          Ignore
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-bold">
                <td colSpan={3}>Net statement movement</td>
                <td className="text-right font-mono">
                  {formatVnd(summary.statementNet)}
                </td>
                <td colSpan={2}>Ledger movement</td>
                <td className="text-right font-mono">
                  {formatVnd(summary.ledgerNet)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </Card>
  );
}

function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = window.document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function DocumentSearch({
  data,
  onSelect,
}: {
  data: WorkspaceData;
  onSelect: (documentId: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const results = searchDocuments(data, query);
  const close = () => {
    setOpen(false);
    setQuery('');
  };
  return (
    <div className="relative">
      {open ? (
        <button
          type="button"
          aria-label="Close search"
          className="fixed inset-0 z-30 cursor-default"
          onClick={close}
        />
      ) : null}
      <input
        type="search"
        className="input input-sm input-bordered relative z-40 w-40 md:w-56"
        placeholder="Search documents…"
        aria-label="Search documents"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') close();
          if (event.key === 'Enter' && results.length > 0) {
            onSelect(results[0].id);
            close();
          }
        }}
      />
      {open && query.trim().length >= 2 ? (
        <div className="card bg-base-100 absolute right-0 z-40 mt-1 max-h-96 w-80 overflow-y-auto shadow-xl md:w-96">
          <div className="card-body p-2">
            {results.length === 0 ? (
              <p className="text-base-content/50 p-3 text-sm">
                No documents match “{query.trim()}”.
              </p>
            ) : (
              <ul className="space-y-1">
                {results.map((document) => (
                  <li key={document.id}>
                    <button
                      type="button"
                      className="hover:bg-base-200 w-full rounded-lg px-3 py-2 text-left"
                      onClick={() => {
                        onSelect(document.id);
                        close();
                      }}>
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-mono text-sm font-bold">
                          {document.number}
                        </span>
                        <StatusBadge status={document.status} />
                      </span>
                      <span className="text-base-content/60 mt-0.5 block truncate text-xs">
                        {DOCUMENT_TYPE_LABELS[document.type]} · {document.date}{' '}
                        · {partyName(data, document.partyId)}
                      </span>
                      <span className="mt-0.5 block truncate text-xs">
                        {document.description}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

const VOUCHER_TITLES: Partial<Record<DocumentType, string>> = {
  receipt: 'Receipt voucher',
  payment: 'Payment voucher',
  purchaseInvoice: 'Purchase invoice voucher',
  salesInvoice: 'Sales invoice voucher',
  inventoryAdjustment: 'Inventory adjustment voucher',
  inventoryTransfer: 'Inventory transfer voucher',
  journal: 'Journal voucher',
};

function VoucherPreview({
  data,
  document,
  onClose,
}: {
  data: WorkspaceData;
  document: AccountingDocument;
  onClose: () => void;
}) {
  const totals = sumEntries(document.entries);
  const title =
    VOUCHER_TITLES[document.type] ?? DOCUMENT_TYPE_LABELS[document.type];
  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-black/45 p-4 backdrop-blur-sm">
      <button
        type="button"
        aria-label="Close voucher preview"
        className="fixed inset-0 cursor-default"
        onClick={onClose}
      />
      <div className="voucher-print relative mx-auto mt-6 max-w-3xl rounded-none bg-white p-10 font-serif text-black shadow-2xl">
        <div className="no-print absolute top-4 right-4 flex gap-2 font-sans">
          <button
            type="button"
            className="btn btn-neutral btn-sm"
            onClick={() => window.print()}>
            <PiPrinter /> Print
          </button>
          <button
            type="button"
            className="btn btn-sm btn-circle btn-ghost"
            aria-label="Close voucher"
            onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="text-center">
          <p className="text-sm font-bold uppercase">{data.company.name}</p>
          <p className="text-xs">
            Tax code {data.company.taxCode} · {data.company.accountingStandard}
          </p>
          <h2 className="mt-6 text-xl font-black tracking-wide uppercase">
            {title}
          </h2>
          <p className="mt-1 font-mono text-sm">
            No. {document.number} · Date {document.date}
          </p>
        </div>
        <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="font-bold">Party</dt>
          <dd>{partyName(data, document.partyId)}</dd>
          <dt className="font-bold">Description</dt>
          <dd>{document.description}</dd>
          <dt className="font-bold">Status</dt>
          <dd>
            <span className="capitalize">{document.status}</span>
            {document.approvedAt
              ? ` on ${document.approvedAt.slice(0, 10)}`
              : ''}
          </dd>
        </dl>
        <table className="mt-6 w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className="border border-black px-2 py-1 text-left">
                Account
              </th>
              <th className="border border-black px-2 py-1 text-left">Memo</th>
              <th className="border border-black px-2 py-1 text-right">
                Debit
              </th>
              <th className="border border-black px-2 py-1 text-right">
                Credit
              </th>
            </tr>
          </thead>
          <tbody>
            {document.entries.map((entry) => (
              <tr key={entry.id}>
                <td className="border border-black px-2 py-1 font-mono">
                  {entry.accountCode}
                </td>
                <td className="border border-black px-2 py-1">{entry.memo}</td>
                <td className="border border-black px-2 py-1 text-right font-mono">
                  {entry.debit ? formatVnd(entry.debit) : '—'}
                </td>
                <td className="border border-black px-2 py-1 text-right font-mono">
                  {entry.credit ? formatVnd(entry.credit) : '—'}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-bold">
              <td className="border border-black px-2 py-1" colSpan={2}>
                Total
              </td>
              <td className="border border-black px-2 py-1 text-right font-mono">
                {formatVnd(totals.debit)}
              </td>
              <td className="border border-black px-2 py-1 text-right font-mono">
                {formatVnd(totals.credit)}
              </td>
            </tr>
          </tfoot>
        </table>
        <p className="mt-3 text-sm">
          <span className="font-bold">In words: </span>
          <span className="capitalize italic">
            {amountInWords(totals.debit)}.
          </span>
        </p>
        <div className="mt-10 grid grid-cols-3 gap-6 text-center text-sm">
          {['Prepared by', 'Chief accountant', 'Approved by'].map((role) => (
            <div key={role}>
              <p className="font-bold">{role}</p>
              <p className="text-xs italic">(signature and full name)</p>
              <div className="mt-16 border-b border-black" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

async function hashFileSha256(file: File): Promise<string | undefined> {
  try {
    if (!globalThis.crypto?.subtle) return undefined;
    const digest = await globalThis.crypto.subtle.digest(
      'SHA-256',
      await file.arrayBuffer()
    );
    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    return undefined;
  }
}

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  if (bytes >= 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${bytes} B`;
}

function DocumentDetailModal({
  data,
  document,
  onClose,
  onAddNote,
  onAddAttachment,
  onRemoveAttachment,
  onDuplicate,
}: {
  data: WorkspaceData;
  document: AccountingDocument;
  onClose: () => void;
  onAddNote?: (documentId: string, text: string) => void;
  onAddAttachment?: (input: {
    documentId: string;
    fileName: string;
    fileSize: number;
    mimeType?: string;
    sha256?: string;
  }) => void;
  onRemoveAttachment?: (attachmentId: string) => void;
  onDuplicate?: (documentId: string) => string;
}) {
  const [noteText, setNoteText] = useState('');
  const [noteError, setNoteError] = useState('');
  const [attachmentError, setAttachmentError] = useState('');
  const [voucherOpen, setVoucherOpen] = useState(false);
  const [verifications, setVerifications] = useState<
    Record<string, 'match' | 'mismatch' | 'checking'>
  >({});
  const [duplicateError, setDuplicateError] = useState('');
  const duplicable = validateDocumentDuplication(document).length === 0;
  const notes = documentNotes(data, document.id);
  const attachments = documentAttachments(data, document.id);
  const totals = sumEntries(document.entries);
  const errors = [
    ...validateDocument(document, data.accounts),
    ...validateInvoiceCorrection(data, document),
  ];
  const invoice = data.invoices.find(
    (candidate) => candidate.documentId === document.id
  );
  const settlementInvoice = data.invoices.find(
    (candidate) => candidate.id === document.settlementInvoiceId
  );
  const correctedInvoice = data.invoices.find(
    (candidate) => candidate.id === document.correctedInvoiceId
  );
  const fixedAsset = data.fixedAssets.find(
    (candidate) => candidate.id === document.fixedAssetId
  );
  const inventoryItem = data.items.find(
    (candidate) => candidate.sku === document.itemSku
  );
  const warehouse = data.warehouses.find(
    (candidate) => candidate.id === document.warehouseId
  );
  const transferWarehouse = data.warehouses.find(
    (candidate) => candidate.id === document.transferWarehouseId
  );
  if (voucherOpen) {
    return (
      <VoucherPreview
        data={data}
        document={document}
        onClose={() => setVoucherOpen(false)}
      />
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/45 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true">
      <button
        className="fixed inset-0 cursor-default"
        aria-label="Close document details"
        onClick={onClose}
      />
      <div className="card bg-base-100 relative mx-auto mt-10 max-w-4xl shadow-2xl">
        <div className="card-body">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-base-content/45 text-xs font-bold tracking-[0.18em] uppercase">
                {DOCUMENT_TYPE_LABELS[document.type]}
              </p>
              <h2 className="mt-1 font-mono text-2xl font-black">
                {document.number}
              </h2>
              <p className="text-base-content/55 mt-1 text-sm">
                {document.date} · {partyName(data, document.partyId)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={document.status} />
              <span className="badge badge-outline">
                {document.eInvoiceState}
              </span>
              {onDuplicate && duplicable ? (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  title="Clone as a new draft"
                  onClick={() => {
                    try {
                      onDuplicate(document.id);
                      onClose();
                    } catch (cause) {
                      setDuplicateError(
                        cause instanceof Error ? cause.message : String(cause)
                      );
                    }
                  }}>
                  <PiCopy /> Duplicate
                </button>
              ) : null}
              <button
                type="button"
                className="btn btn-outline btn-sm"
                title="Printable voucher preview"
                onClick={() => setVoucherOpen(true)}>
                <PiPrinter /> Voucher
              </button>
              <button
                type="button"
                className="btn btn-sm btn-circle btn-ghost"
                aria-label="Close details"
                onClick={onClose}>
                ✕
              </button>
            </div>
          </div>
          <p className="mt-4 text-sm font-semibold">{document.description}</p>
          {errors.length > 0 ? (
            <div className="alert alert-error mt-4 text-sm">
              {errors.join(' ')}
            </div>
          ) : null}
          <div className="border-base-300 mt-5 overflow-x-auto rounded-2xl border">
            <table className="table-sm table">
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Memo</th>
                  <th className="text-right">Debit</th>
                  <th className="text-right">Credit</th>
                </tr>
              </thead>
              <tbody>
                {document.entries.map((entry) => {
                  const account = data.accounts.find(
                    (candidate) => candidate.code === entry.accountCode
                  );
                  return (
                    <tr key={entry.id}>
                      <td>
                        <span className="font-mono font-bold">
                          {entry.accountCode}
                        </span>
                        <span className="text-base-content/50 ml-2">
                          {account?.name ?? 'Unknown account'}
                        </span>
                      </td>
                      <td className="max-w-xs truncate">{entry.memo}</td>
                      <td className="text-right font-mono">
                        {entry.debit ? formatVnd(entry.debit) : '—'}
                      </td>
                      <td className="text-right font-mono">
                        {entry.credit ? formatVnd(entry.credit) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="font-bold">
                  <td colSpan={2}>Total</td>
                  <td className="text-right font-mono">
                    {formatVnd(totals.debit)}
                  </td>
                  <td className="text-right font-mono">
                    {formatVnd(totals.credit)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          <div className="mt-5 grid gap-3 text-sm md:grid-cols-2 xl:grid-cols-5">
            <div className="bg-base-200 rounded-2xl p-4">
              <p className="text-base-content/45 text-xs font-bold uppercase">
                Created
              </p>
              <p className="mt-1 font-mono">
                {document.createdAt.slice(0, 10)}
              </p>
            </div>
            <div className="bg-base-200 rounded-2xl p-4">
              <p className="text-base-content/45 text-xs font-bold uppercase">
                Approved
              </p>
              <p className="mt-1 font-mono">
                {document.approvedAt?.slice(0, 10) ?? '—'}
              </p>
            </div>
            <div className="bg-base-200 rounded-2xl p-4">
              <p className="text-base-content/45 text-xs font-bold uppercase">
                Linked e-invoice
              </p>
              <p className="mt-1 font-mono">
                {invoice ? `${invoice.number} · ${invoice.state}` : '—'}
              </p>
            </div>
            <div className="bg-base-200 rounded-2xl p-4">
              <p className="text-base-content/45 text-xs font-bold uppercase">
                Settlement target
              </p>
              <p className="mt-1 font-mono">
                {settlementInvoice
                  ? `${settlementInvoice.number} · ${settlementInvoice.state}`
                  : '—'}
              </p>
            </div>
            <div className="bg-base-200 rounded-2xl p-4">
              <p className="text-base-content/45 text-xs font-bold uppercase">
                Fixed asset
              </p>
              <p className="mt-1 font-mono">
                {fixedAsset ? `${fixedAsset.code} · ${fixedAsset.name}` : '—'}
              </p>
            </div>
            <div className="bg-base-200 rounded-2xl p-4">
              <p className="text-base-content/45 text-xs font-bold uppercase">
                Corrected e-invoice
              </p>
              <p className="mt-1 font-mono">
                {correctedInvoice
                  ? `${correctedInvoice.number} · ${correctedInvoice.state}`
                  : '—'}
              </p>
            </div>
            <div className="bg-base-200 rounded-2xl p-4">
              <p className="text-base-content/45 text-xs font-bold uppercase">
                Correction direction
              </p>
              <p className="mt-1 font-mono">
                {document.correctionDirection ?? '—'}
              </p>
            </div>
            <div className="bg-base-200 rounded-2xl p-4">
              <p className="text-base-content/45 text-xs font-bold uppercase">
                Inventory item
              </p>
              <p className="mt-1 font-mono">
                {inventoryItem
                  ? `${inventoryItem.sku} × ${document.quantity ?? 0}`
                  : '—'}
              </p>
            </div>
            <div className="bg-base-200 rounded-2xl p-4">
              <p className="text-base-content/45 text-xs font-bold uppercase">
                Warehouse
              </p>
              <p className="mt-1 font-mono">
                {warehouse
                  ? `${warehouse.code} · ${document.adjustmentDirection ?? 'movement'}`
                  : '—'}
              </p>
            </div>
            <div className="bg-base-200 rounded-2xl p-4">
              <p className="text-base-content/45 text-xs font-bold uppercase">
                Transfer target
              </p>
              <p className="mt-1 font-mono">
                {transferWarehouse
                  ? `${transferWarehouse.code} · ${transferWarehouse.name}`
                  : '—'}
              </p>
            </div>
          </div>
          <div className="mt-5">
            <h3 className="flex items-center gap-2 text-sm font-black uppercase">
              <PiPaperclip /> Attachments
              {attachments.length > 0 ? (
                <span className="badge badge-ghost badge-sm">
                  {attachments.length}
                </span>
              ) : null}
            </h3>
            {attachments.length === 0 ? (
              <p className="text-base-content/50 mt-2 text-sm">
                No attachments yet. Only file metadata is registered here — keep
                the original files in your own storage.
              </p>
            ) : (
              <ul className="mt-2 space-y-2">
                {attachments.map((attachment) => (
                  <li
                    key={attachment.id}
                    className="bg-base-200 flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">
                        {attachment.fileName}
                      </p>
                      <p className="text-base-content/45 font-mono text-xs">
                        {formatFileSize(attachment.fileSize)}
                        {attachment.mimeType ? ` · ${attachment.mimeType}` : ''}
                        {' · '}
                        {attachment.createdAt.slice(0, 16).replace('T', ' ')}
                      </p>
                      {attachment.sha256 ? (
                        <p
                          className="text-base-content/45 truncate font-mono text-xs"
                          title={attachment.sha256}>
                          sha256 {attachment.sha256.slice(0, 16)}…
                        </p>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-1">
                      {attachment.sha256 ? (
                        <label
                          className={`btn btn-ghost btn-xs ${
                            verifications[attachment.id] === 'match'
                              ? 'text-success'
                              : verifications[attachment.id] === 'mismatch'
                                ? 'text-error'
                                : ''
                          }`}
                          aria-label={`Verify attachment ${attachment.fileName}`}>
                          {verifications[attachment.id] === 'match'
                            ? 'Integrity verified'
                            : verifications[attachment.id] === 'mismatch'
                              ? 'Hash mismatch'
                              : verifications[attachment.id] === 'checking'
                                ? 'Checking…'
                                : 'Verify'}
                          <input
                            type="file"
                            className="hidden"
                            onChange={(event) => {
                              const file = event.target.files?.[0];
                              if (!file) return;
                              setVerifications((current) => ({
                                ...current,
                                [attachment.id]: 'checking',
                              }));
                              void (async () => {
                                const digest = await hashFileSha256(file);
                                setVerifications((current) => ({
                                  ...current,
                                  [attachment.id]:
                                    digest !== undefined &&
                                    digest === attachment.sha256
                                      ? 'match'
                                      : 'mismatch',
                                }));
                              })();
                              event.target.value = '';
                            }}
                          />
                        </label>
                      ) : null}
                      {onRemoveAttachment ? (
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs"
                          aria-label={`Remove attachment ${attachment.fileName}`}
                          onClick={() => onRemoveAttachment(attachment.id)}>
                          Remove
                        </button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {onAddAttachment ? (
              <div className="mt-3">
                <input
                  type="file"
                  className="file-input file-input-sm file-input-bordered w-full"
                  aria-label="Attach file"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    void (async () => {
                      try {
                        const sha256 = await hashFileSha256(file);
                        onAddAttachment({
                          documentId: document.id,
                          fileName: file.name,
                          fileSize: file.size,
                          mimeType: file.type || undefined,
                          sha256,
                        });
                        setAttachmentError('');
                      } catch (cause) {
                        setAttachmentError(
                          cause instanceof Error ? cause.message : String(cause)
                        );
                      }
                    })();
                    event.target.value = '';
                  }}
                />
              </div>
            ) : null}
            {attachmentError ? (
              <p className="text-error mt-2 text-xs">{attachmentError}</p>
            ) : null}
          </div>
          <div className="mt-5">
            <h3 className="flex items-center gap-2 text-sm font-black uppercase">
              <PiNotePencil /> Notes
              {notes.length > 0 ? (
                <span className="badge badge-ghost badge-sm">
                  {notes.length}
                </span>
              ) : null}
            </h3>
            {notes.length === 0 ? (
              <p className="text-base-content/50 mt-2 text-sm">
                No notes yet. Notes are append-only annotations and never change
                the document itself.
              </p>
            ) : (
              <ul className="mt-2 space-y-2">
                {notes.map((note) => (
                  <li
                    key={note.id}
                    className="bg-base-200 rounded-xl px-3 py-2 text-sm">
                    <p className="whitespace-pre-wrap">{note.text}</p>
                    <p className="text-base-content/45 mt-1 font-mono text-xs">
                      {note.createdAt.slice(0, 16).replace('T', ' ')}
                    </p>
                  </li>
                ))}
              </ul>
            )}
            {onAddNote ? (
              <form
                className="mt-3 flex items-start gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  try {
                    onAddNote(document.id, noteText);
                    setNoteText('');
                    setNoteError('');
                  } catch (cause) {
                    setNoteError(
                      cause instanceof Error ? cause.message : String(cause)
                    );
                  }
                }}>
                <input
                  type="text"
                  className="input input-sm input-bordered flex-1"
                  placeholder="Add a note…"
                  value={noteText}
                  onChange={(event) => setNoteText(event.target.value)}
                  aria-label="Note text"
                />
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={noteText.trim().length === 0}>
                  Add note
                </button>
              </form>
            ) : null}
            {noteError ? (
              <p className="text-error mt-2 text-xs">{noteError}</p>
            ) : null}
            {duplicateError ? (
              <p className="text-error mt-2 text-xs">{duplicateError}</p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function NewDocumentModal({
  data,
  initialNumber,
  initialDate,
  onClose,
  onCreate,
}: {
  data: WorkspaceData;
  initialNumber: string;
  initialDate: string;
  onClose: () => void;
  onCreate: (input: DocumentInput) => void;
}) {
  const [type, setType] = useState<DocumentType>('receipt');
  const [number, setNumber] = useState(initialNumber);
  const [date, setDate] = useState(initialDate);
  const [partyId, setPartyId] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [vatRate, setVatRate] = useState(10);
  const [paymentTerms, setPaymentTerms] = useState('30');
  const [itemSku, setItemSku] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [warehouseId, setWarehouseId] = useState(data.warehouses[0]?.id ?? '');
  const [transferWarehouseId, setTransferWarehouseId] = useState(
    data.warehouses[1]?.id ?? ''
  );
  const [adjustmentDirection, setAdjustmentDirection] =
    useState<InventoryAdjustmentDirection>('decrease');
  const [settlementInvoiceId, setSettlementInvoiceId] = useState('');
  const [error, setError] = useState('');

  const defaults: Record<DocumentType, [string, string]> = {
    receipt: ['112', '411'],
    payment: ['642', '112'],
    purchaseInvoice: ['156', '331'],
    salesInvoice: ['131', '511'],
    inventoryAdjustment: ['642', '156'],
    inventoryTransfer: ['156', '156'],
    invoiceAdjustment: ['642', '331'],
    invoiceCancellation: ['642', '331'],
    assetDisposal: ['214', '211'],
    vatSettlement: ['3331', '33311'],
    incomeClosing: ['511', '421'],
    openingBalance: ['156', '411'],
    journal: ['642', '112'],
  };
  const [debitAccount, setDebitAccount] = useState(defaults.receipt[0]);
  const [creditAccount, setCreditAccount] = useState(defaults.receipt[1]);
  const [journalLines, setJournalLines] = useState<
    Array<{
      key: string;
      accountCode: string;
      debit: string;
      credit: string;
      memo: string;
    }>
  >([
    {
      key: 'line-1',
      accountCode: defaults.journal[0],
      debit: '',
      credit: '',
      memo: '',
    },
    {
      key: 'line-2',
      accountCode: defaults.journal[1],
      debit: '',
      credit: '',
      memo: '',
    },
  ]);

  const settlementDirection =
    type === 'receipt' ? 'outbound' : type === 'payment' ? 'inbound' : null;
  const settlementOptions = settlementDirection
    ? invoiceSettlementRows(data).filter(
        (row) =>
          row.invoice.direction === settlementDirection &&
          row.invoice.partyId === partyId &&
          row.outstandingAmount > 0
      )
    : [];

  const journalType = type === 'journal';

  const chooseSettlement = (invoiceId: string) => {
    setSettlementInvoiceId(invoiceId);
    const row = settlementOptions.find(
      (candidate) => candidate.invoice.id === invoiceId
    );
    if (!row) return;
    setAmount(String(row.outstandingAmount));
    setDescription(
      `${type === 'receipt' ? 'Customer receipt' : 'Supplier payment'} for ${row.invoice.number}`
    );
    if (type === 'receipt') {
      setDebitAccount('112');
      setCreditAccount('131');
    } else if (type === 'payment') {
      setDebitAccount('331');
      setCreditAccount('112');
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError('');
    const invoiceType = type === 'purchaseInvoice' || type === 'salesInvoice';
    const adjustmentType = type === 'inventoryAdjustment';
    const transferType = type === 'inventoryTransfer';
    const stockDocumentType = adjustmentType || transferType;
    const inventoryMovementType = invoiceType || stockDocumentType;
    const movementQuantity = Number.parseInt(quantity, 10);
    const selectedItem = data.items.find((item) => item.sku === itemSku);
    const parsedAmount = Number.parseInt(
      amount.replaceAll('.', '').replaceAll(',', ''),
      10
    );
    const value = stockDocumentType
      ? (selectedItem?.unitCost ?? 0) * movementQuantity
      : parsedAmount;
    if (
      !stockDocumentType &&
      !journalType &&
      (!Number.isInteger(value) || value <= 0)
    ) {
      setError('Enter a positive integer đồng amount.');
      return;
    }
    try {
      if (invoiceType && !partyId) {
        setError('Invoice documents require a customer or supplier.');
        return;
      }
      if (stockDocumentType && !itemSku) {
        setError(
          transferType
            ? 'Inventory transfers require an item.'
            : 'Inventory adjustments require an item.'
        );
        return;
      }
      if (
        transferType &&
        (!transferWarehouseId || transferWarehouseId === warehouseId)
      ) {
        setError('Choose a different target warehouse for the transfer.');
        return;
      }
      if (inventoryMovementType && itemSku && !warehouseId) {
        setError('Choose a warehouse for the stock movement.');
        return;
      }
      if (
        inventoryMovementType &&
        itemSku &&
        (!Number.isInteger(movementQuantity) || movementQuantity <= 0)
      ) {
        setError('Enter a positive integer inventory quantity.');
        return;
      }
      if (itemSku && !selectedItem) {
        setError('Choose a valid inventory item.');
        return;
      }
      if (stockDocumentType && (!selectedItem || value <= 0)) {
        setError(
          transferType
            ? 'Inventory transfers require a valid item and quantity.'
            : 'Inventory adjustments require a valid item and quantity.'
        );
        return;
      }
      const net = invoiceType ? Math.round(value / (1 + vatRate / 100)) : value;
      const vat = invoiceType ? value - net : 0;
      const costOfGoods =
        type === 'salesInvoice' && selectedItem && itemSku
          ? selectedItem.unitCost * movementQuantity
          : 0;
      const inventoryCostEntries =
        costOfGoods > 0
          ? [
              {
                id: 'line-cogs',
                accountCode: '632',
                debit: costOfGoods,
                credit: 0,
                memo: `Cost of ${movementQuantity} × ${selectedItem?.sku}`,
              },
              {
                id: 'line-inventory-out',
                accountCode: '156',
                debit: 0,
                credit: costOfGoods,
                memo: 'Inventory issue cost',
              },
            ]
          : [];
      const adjustmentEntries = adjustmentType
        ? adjustmentDirection === 'increase'
          ? [
              {
                id: 'line-inventory-in',
                accountCode: '156',
                debit: value,
                credit: 0,
                memo: description || 'Inventory increase',
              },
              {
                id: 'line-adjustment-credit',
                accountCode: '642',
                debit: 0,
                credit: value,
                memo: 'Inventory adjustment offset',
              },
            ]
          : [
              {
                id: 'line-adjustment-expense',
                accountCode: '642',
                debit: value,
                credit: 0,
                memo: description || 'Inventory decrease',
              },
              {
                id: 'line-inventory-out',
                accountCode: '156',
                debit: 0,
                credit: value,
                memo: 'Inventory adjustment issue',
              },
            ]
        : [];
      const transferEntries = transferType
        ? [
            {
              id: 'line-transfer-in',
              accountCode: '156',
              debit: value,
              credit: 0,
              memo: description || 'Inventory transfer receipt',
            },
            {
              id: 'line-transfer-out',
              accountCode: '156',
              debit: 0,
              credit: value,
              memo: description || 'Inventory transfer issue',
            },
          ]
        : [];
      const journalEntries = journalType
        ? journalLines.map((line, index) => {
            const debit = Number.parseInt(
              line.debit.replaceAll('.', '').replaceAll(',', ''),
              10
            );
            const credit = Number.parseInt(
              line.credit.replaceAll('.', '').replaceAll(',', ''),
              10
            );
            return {
              id: `line-journal-${index}`,
              accountCode: line.accountCode,
              debit: Number.isInteger(debit) ? debit : 0,
              credit: Number.isInteger(credit) ? credit : 0,
              memo: line.memo || description || 'Journal line',
            };
          })
        : [];
      const entries = journalType
        ? journalEntries
        : adjustmentType
          ? adjustmentEntries
          : transferType
            ? transferEntries
            : invoiceType
              ? type === 'salesInvoice'
                ? [
                    {
                      id: 'line-receivable',
                      accountCode: debitAccount,
                      debit: value,
                      credit: 0,
                      memo: description || 'Invoice gross amount',
                    },
                    {
                      id: 'line-revenue',
                      accountCode: creditAccount,
                      debit: 0,
                      credit: net,
                      memo: description || 'Net revenue',
                    },
                    {
                      id: 'line-output-vat',
                      accountCode: '3331',
                      debit: 0,
                      credit: vat,
                      memo: 'Output VAT',
                    },
                    ...inventoryCostEntries,
                  ]
                : [
                    {
                      id: 'line-inventory',
                      accountCode: debitAccount,
                      debit: net,
                      credit: 0,
                      memo: description || 'Net purchase',
                    },
                    {
                      id: 'line-input-vat',
                      accountCode: '33311',
                      debit: vat,
                      credit: 0,
                      memo: 'Input VAT',
                    },
                    {
                      id: 'line-payable',
                      accountCode: creditAccount,
                      debit: 0,
                      credit: value,
                      memo: description || 'Supplier payable',
                    },
                  ]
              : [
                  {
                    id: 'line-debit',
                    accountCode: debitAccount,
                    debit: value,
                    credit: 0,
                    memo: description || 'Debit line',
                  },
                  {
                    id: 'line-credit',
                    accountCode: creditAccount,
                    debit: 0,
                    credit: value,
                    memo: description || 'Credit line',
                  },
                ];
      onCreate({
        type,
        number,
        date,
        partyId: stockDocumentType ? undefined : partyId || undefined,
        description,
        itemSku:
          inventoryMovementType && itemSku && selectedItem
            ? itemSku
            : undefined,
        quantity:
          inventoryMovementType && itemSku && movementQuantity > 0
            ? movementQuantity
            : undefined,
        warehouseId:
          inventoryMovementType && itemSku && warehouseId
            ? warehouseId
            : undefined,
        transferWarehouseId:
          transferType && transferWarehouseId ? transferWarehouseId : undefined,
        adjustmentDirection: adjustmentType ? adjustmentDirection : undefined,
        settlementInvoiceId:
          (type === 'receipt' || type === 'payment') && settlementInvoiceId
            ? settlementInvoiceId
            : undefined,
        paymentTermsDays: invoiceType
          ? Number.parseInt(paymentTerms, 10) || undefined
          : undefined,
        entries: entries.filter((entry) => entry.debit + entry.credit > 0),
      });
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Could not create the document.'
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/45 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true">
      <button
        className="fixed inset-0 cursor-default"
        aria-label="Close dialog"
        onClick={onClose}
      />
      <form
        className="card bg-base-100 relative mx-auto mt-10 max-w-3xl shadow-2xl"
        onSubmit={submit}>
        <div className="card-body">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-black">New accounting document</h2>
            <button
              type="button"
              className="btn btn-sm btn-circle btn-ghost"
              onClick={onClose}>
              ✕
            </button>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="form-control">
              <span className="label-text mb-1 font-semibold">Type</span>
              <select
                className="select select-bordered w-full"
                value={type}
                onChange={(event) => {
                  const next = event.target.value as DocumentType;
                  setType(next);
                  setSettlementInvoiceId('');
                  if (
                    next === 'inventoryAdjustment' ||
                    next === 'inventoryTransfer'
                  )
                    setPartyId('');
                  if (next === 'inventoryAdjustment') {
                    setDebitAccount(
                      adjustmentDirection === 'increase' ? '156' : '642'
                    );
                    setCreditAccount(
                      adjustmentDirection === 'increase' ? '642' : '156'
                    );
                  } else {
                    setDebitAccount(defaults[next][0]);
                    setCreditAccount(defaults[next][1]);
                  }
                }}>
                <option value="receipt">Receipt</option>
                <option value="payment">Payment</option>
                <option value="purchaseInvoice">Purchase invoice</option>
                <option value="salesInvoice">Sales invoice</option>
                <option value="inventoryAdjustment">
                  Inventory adjustment
                </option>
                <option value="inventoryTransfer">Inventory transfer</option>
                <option value="journal">Manual journal</option>
              </select>
            </label>
            <label className="form-control">
              <span className="label-text mb-1 font-semibold">Number</span>
              <input
                className="input input-bordered w-full font-mono"
                value={number}
                onChange={(event) => setNumber(event.target.value)}
                required
              />
            </label>
            <label className="form-control">
              <span className="label-text mb-1 font-semibold">Date</span>
              <input
                className="input input-bordered w-full font-mono"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                required
              />
            </label>
            <label className="form-control">
              <span className="label-text mb-1 font-semibold">Party</span>
              <select
                className="select select-bordered w-full"
                value={partyId}
                disabled={
                  type === 'inventoryAdjustment' || type === 'inventoryTransfer'
                }
                onChange={(event) => {
                  setPartyId(event.target.value);
                  setSettlementInvoiceId('');
                }}>
                <option value="">No party</option>
                {data.parties.map((party) => (
                  <option key={party.id} value={party.id}>
                    {party.name}
                  </option>
                ))}
              </select>
            </label>
            {type === 'receipt' || type === 'payment' ? (
              <label className="form-control md:col-span-2">
                <span className="label-text mb-1 font-semibold">
                  Invoice settlement
                </span>
                <select
                  className="select select-bordered w-full"
                  value={settlementInvoiceId}
                  onChange={(event) => chooseSettlement(event.target.value)}
                  disabled={!partyId || settlementOptions.length === 0}>
                  <option value="">No invoice allocation</option>
                  {settlementOptions.map((row) => (
                    <option key={row.invoice.id} value={row.invoice.id}>
                      {row.invoice.number} · open{' '}
                      {formatVnd(row.outstandingAmount)}
                    </option>
                  ))}
                </select>
                <span className="label-text-alt text-base-content/45 mt-1">
                  {partyId
                    ? settlementOptions.length > 0
                      ? 'Selecting an invoice pre-fills the open balance and receivable/payable accounts.'
                      : 'No approved open invoice balance exists for this party.'
                    : 'Choose a party to allocate this cash movement to an open invoice.'}
                </span>
              </label>
            ) : null}
            <label className="form-control md:col-span-2">
              <span className="label-text mb-1 font-semibold">Description</span>
              <input
                className="input input-bordered w-full"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                required
              />
            </label>
            {!journalType ? (
              <>
                <label className="form-control">
                  <span className="label-text mb-1 font-semibold">
                    Debit account
                  </span>
                  <select
                    className="select select-bordered w-full font-mono"
                    value={debitAccount}
                    onChange={(event) => setDebitAccount(event.target.value)}
                    disabled={
                      Boolean(settlementInvoiceId) ||
                      type === 'inventoryAdjustment' ||
                      type === 'inventoryTransfer'
                    }>
                    {data.accounts.map((account) => (
                      <option key={account.code} value={account.code}>
                        {account.code} · {account.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="form-control">
                  <span className="label-text mb-1 font-semibold">
                    Credit account
                  </span>
                  <select
                    className="select select-bordered w-full font-mono"
                    value={creditAccount}
                    onChange={(event) => setCreditAccount(event.target.value)}
                    disabled={
                      Boolean(settlementInvoiceId) ||
                      type === 'inventoryAdjustment' ||
                      type === 'inventoryTransfer'
                    }>
                    {data.accounts.map((account) => (
                      <option key={account.code} value={account.code}>
                        {account.code} · {account.name}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            ) : null}
            {journalType ? (
              <div className="md:col-span-3">
                <div className="mb-1 flex items-center justify-between">
                  <span className="label-text text-xs font-bold">
                    Journal lines
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs"
                    onClick={() =>
                      setJournalLines((lines) => [
                        ...lines,
                        {
                          key: `line-${lines.length + 1}-${Date.now()}`,
                          accountCode: data.accounts[0]?.code ?? '642',
                          debit: '',
                          credit: '',
                          memo: '',
                        },
                      ])
                    }>
                    + Add line
                  </button>
                </div>
                <div className="space-y-2">
                  {journalLines.map((line, index) => (
                    <div
                      key={line.key}
                      className="grid items-end gap-2 md:grid-cols-[1.4fr_0.8fr_0.8fr_1.4fr_auto]">
                      <select
                        className="select select-sm select-bordered w-full font-mono"
                        value={line.accountCode}
                        aria-label={`Journal line ${index + 1} account`}
                        onChange={(event) =>
                          setJournalLines((lines) =>
                            lines.map((candidate) =>
                              candidate.key === line.key
                                ? {
                                    ...candidate,
                                    accountCode: event.target.value,
                                  }
                                : candidate
                            )
                          )
                        }>
                        {data.accounts.map((account) => (
                          <option key={account.code} value={account.code}>
                            {account.code} · {account.name}
                          </option>
                        ))}
                      </select>
                      <input
                        className="input input-sm input-bordered w-full font-mono"
                        inputMode="numeric"
                        placeholder="Debit"
                        aria-label={`Journal line ${index + 1} debit`}
                        value={line.debit}
                        onChange={(event) =>
                          setJournalLines((lines) =>
                            lines.map((candidate) =>
                              candidate.key === line.key
                                ? { ...candidate, debit: event.target.value }
                                : candidate
                            )
                          )
                        }
                      />
                      <input
                        className="input input-sm input-bordered w-full font-mono"
                        inputMode="numeric"
                        placeholder="Credit"
                        aria-label={`Journal line ${index + 1} credit`}
                        value={line.credit}
                        onChange={(event) =>
                          setJournalLines((lines) =>
                            lines.map((candidate) =>
                              candidate.key === line.key
                                ? { ...candidate, credit: event.target.value }
                                : candidate
                            )
                          )
                        }
                      />
                      <input
                        className="input input-sm input-bordered w-full"
                        placeholder="Memo"
                        aria-label={`Journal line ${index + 1} memo`}
                        value={line.memo}
                        onChange={(event) =>
                          setJournalLines((lines) =>
                            lines.map((candidate) =>
                              candidate.key === line.key
                                ? { ...candidate, memo: event.target.value }
                                : candidate
                            )
                          )
                        }
                      />
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs"
                        aria-label={`Remove journal line ${index + 1}`}
                        disabled={journalLines.length <= 2}
                        onClick={() =>
                          setJournalLines((lines) =>
                            lines.filter(
                              (candidate) => candidate.key !== line.key
                            )
                          )
                        }>
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
                <p className="text-base-content/45 mt-1 text-xs">
                  Each line is one-sided; debit and credit totals must balance.
                  Empty lines are dropped.
                </p>
              </div>
            ) : null}
            {type === 'purchaseInvoice' || type === 'salesInvoice' ? (
              <>
                <label className="form-control">
                  <span className="label-text mb-1 font-semibold">
                    VAT rate
                  </span>
                  <select
                    className="select select-bordered w-full font-mono"
                    value={vatRate}
                    onChange={(event) =>
                      setVatRate(Number(event.target.value))
                    }>
                    <option value={0}>0%</option>
                    <option value={5}>5%</option>
                    <option value={8}>8%</option>
                    <option value={10}>10%</option>
                  </select>
                </label>
                <label className="form-control">
                  <span className="label-text mb-1 font-semibold">
                    Payment terms (days)
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    className="input input-bordered w-full font-mono"
                    value={paymentTerms}
                    aria-label="Payment terms in days"
                    onChange={(event) => setPaymentTerms(event.target.value)}
                  />
                </label>
              </>
            ) : null}
            {type === 'purchaseInvoice' ||
            type === 'salesInvoice' ||
            type === 'inventoryAdjustment' ||
            type === 'inventoryTransfer' ? (
              <>
                <label className="form-control">
                  <span className="label-text mb-1 font-semibold">
                    Inventory item
                  </span>
                  <select
                    className="select select-bordered w-full"
                    value={itemSku}
                    onChange={(event) => setItemSku(event.target.value)}>
                    <option value="">
                      {type === 'inventoryAdjustment' ||
                      type === 'inventoryTransfer'
                        ? 'Choose item'
                        : 'No stock movement'}
                    </option>
                    {data.items.map((item) => (
                      <option key={item.sku} value={item.sku}>
                        {item.sku} · {item.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="form-control">
                  <span className="label-text mb-1 font-semibold">
                    Quantity
                  </span>
                  <input
                    className="input input-bordered w-full font-mono"
                    inputMode="numeric"
                    value={quantity}
                    onChange={(event) => setQuantity(event.target.value)}
                    disabled={!itemSku}
                  />
                  <span className="label-text-alt text-base-content/45 mt-1">
                    {type === 'inventoryAdjustment' ||
                    type === 'inventoryTransfer'
                      ? 'Movement value is calculated from the current weighted-average cost.'
                      : 'Purchases use weighted-average cost; sales check warehouse stock at approval.'}
                  </span>
                </label>
                <label className="form-control">
                  <span className="label-text mb-1 font-semibold">
                    {type === 'inventoryTransfer'
                      ? 'Source warehouse'
                      : 'Warehouse'}
                  </span>
                  <select
                    className="select select-bordered w-full"
                    value={warehouseId}
                    onChange={(event) => setWarehouseId(event.target.value)}
                    disabled={!itemSku}>
                    {data.warehouses.map((warehouse) => (
                      <option key={warehouse.id} value={warehouse.id}>
                        {warehouse.code} · {warehouse.name}
                      </option>
                    ))}
                  </select>
                </label>
                {type === 'inventoryTransfer' ? (
                  <label className="form-control">
                    <span className="label-text mb-1 font-semibold">
                      Target warehouse
                    </span>
                    <select
                      className="select select-bordered w-full"
                      value={transferWarehouseId}
                      onChange={(event) =>
                        setTransferWarehouseId(event.target.value)
                      }
                      disabled={!itemSku}>
                      {data.warehouses.map((warehouse) => (
                        <option key={warehouse.id} value={warehouse.id}>
                          {warehouse.code} · {warehouse.name}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
                {type === 'inventoryAdjustment' ? (
                  <label className="form-control">
                    <span className="label-text mb-1 font-semibold">
                      Adjustment direction
                    </span>
                    <select
                      className="select select-bordered w-full"
                      value={adjustmentDirection}
                      onChange={(event) => {
                        const next = event.target
                          .value as InventoryAdjustmentDirection;
                        setAdjustmentDirection(next);
                        setDebitAccount(next === 'increase' ? '156' : '642');
                        setCreditAccount(next === 'increase' ? '642' : '156');
                      }}>
                      <option value="decrease">Decrease stock</option>
                      <option value="increase">Increase stock</option>
                    </select>
                  </label>
                ) : null}
                {type === 'inventoryAdjustment' ||
                type === 'inventoryTransfer' ? (
                  <div className="bg-base-200 rounded-2xl p-4 text-sm md:col-span-2">
                    Calculated movement value:{' '}
                    <span className="font-mono font-bold">
                      {formatVnd(
                        (data.items.find((item) => item.sku === itemSku)
                          ?.unitCost ?? 0) *
                          (Number.parseInt(quantity, 10) || 0)
                      )}
                    </span>
                  </div>
                ) : null}
              </>
            ) : null}
            {type !== 'inventoryAdjustment' &&
            type !== 'inventoryTransfer' &&
            !journalType ? (
              <label className="form-control md:col-span-2">
                <span className="label-text mb-1 font-semibold">
                  {type === 'purchaseInvoice' || type === 'salesInvoice'
                    ? 'Gross amount (integer đồng)'
                    : 'Amount (integer đồng)'}
                </span>
                <input
                  className="input input-bordered w-full font-mono"
                  inputMode="numeric"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  placeholder="1000000"
                  required
                />
                {type === 'purchaseInvoice' || type === 'salesInvoice' ? (
                  <span className="label-text-alt text-base-content/45 mt-1">
                    This gross amount is split into net and integer VAT lines.
                  </span>
                ) : null}
              </label>
            ) : null}
          </div>
          {error ? (
            <div className="alert alert-error mt-4 text-sm">{error}</div>
          ) : null}
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              <PiFilePlus /> Create draft
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

function InvoiceAdjustmentModal({
  data,
  invoice,
  onClose,
  onCreate,
  onCreated,
}: {
  data: WorkspaceData;
  invoice: Invoice;
  onClose: () => void;
  onCreate: (
    input: Omit<InvoiceCorrectionInput, 'invoiceId' | 'kind'>
  ) => string;
  onCreated: (documentId: string) => void;
}) {
  const correctionCount = data.documents.filter(
    (document) => document.correctedInvoiceId === invoice.id
  ).length;
  const [number, setNumber] = useState(
    `ADJ-${invoice.number}-${correctionCount + 1}`
  );
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [correctionDirection, setCorrectionDirection] =
    useState<InvoiceCorrectionDirection>('decrease');
  const [grossAmount, setGrossAmount] = useState('');
  const [quantity, setQuantity] = useState('');
  const [description, setDescription] = useState(
    `Adjustment for e-invoice ${invoice.number}`
  );
  const [error, setError] = useState('');
  const effectiveGross = effectiveInvoiceGross(data, invoice);
  const sourceDocument = data.documents.find(
    (document) => document.id === invoice.documentId
  );
  const sourceItem = data.items.find(
    (item) => item.sku === sourceDocument?.itemSku
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError('');
    const amount = Number.parseInt(
      grossAmount.replaceAll('.', '').replaceAll(',', ''),
      10
    );
    if (!Number.isInteger(amount) || amount <= 0) {
      setError('Enter a positive integer gross adjustment amount.');
      return;
    }
    const correctionQuantity = quantity.trim()
      ? Number.parseInt(quantity, 10)
      : undefined;
    if (
      correctionQuantity !== undefined &&
      (!Number.isInteger(correctionQuantity) || correctionQuantity <= 0)
    ) {
      setError('Enter a positive integer stock quantity, or leave it empty.');
      return;
    }
    try {
      const documentId = onCreate({
        number,
        date,
        description,
        correctionDirection,
        grossAmount: amount,
        quantity: correctionQuantity,
      });
      onCreated(documentId);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Could not create the invoice adjustment.'
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/45 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true">
      <button
        className="fixed inset-0 cursor-default"
        aria-label="Close invoice adjustment"
        onClick={onClose}
      />
      <form
        className="card bg-base-100 relative mx-auto mt-10 max-w-2xl shadow-2xl"
        onSubmit={submit}>
        <div className="card-body">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-base-content/45 text-xs font-bold tracking-[0.18em] uppercase">
                E-invoice adjustment
              </p>
              <h2 className="mt-1 font-mono text-2xl font-black">
                {invoice.number}
              </h2>
              <p className="text-base-content/55 mt-1 text-sm">
                Current effective gross:{' '}
                <span className="font-mono font-bold">
                  {formatVnd(effectiveGross)}
                </span>
              </p>
            </div>
            <button
              type="button"
              className="btn btn-sm btn-circle btn-ghost"
              aria-label="Close adjustment form"
              onClick={onClose}>
              ✕
            </button>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="form-control">
              <span className="label-text mb-1 font-semibold">Direction</span>
              <select
                className="select select-bordered w-full"
                value={correctionDirection}
                onChange={(event) =>
                  setCorrectionDirection(
                    event.target.value as InvoiceCorrectionDirection
                  )
                }>
                <option value="decrease">Decrease invoice</option>
                <option value="increase">Increase invoice</option>
              </select>
            </label>
            <label className="form-control">
              <span className="label-text mb-1 font-semibold">
                Gross amount (integer đồng)
              </span>
              <input
                className="input input-bordered w-full font-mono"
                inputMode="numeric"
                value={grossAmount}
                onChange={(event) => setGrossAmount(event.target.value)}
                placeholder="110000000"
                required
              />
              <span className="label-text-alt text-base-content/45 mt-1">
                Net and VAT are allocated proportionally from the source
                invoice.
              </span>
            </label>
            {sourceItem ? (
              <label className="form-control md:col-span-2">
                <span className="label-text mb-1 font-semibold">
                  {invoice.direction === 'outbound'
                    ? 'Stock quantity (optional)'
                    : 'Stock quantity'}
                </span>
                <input
                  className="input input-bordered w-full font-mono"
                  inputMode="numeric"
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                  placeholder={`Quantity in ${sourceItem.unit}s`}
                  required={invoice.direction === 'inbound'}
                />
                <span className="label-text-alt text-base-content/45 mt-1">
                  {invoice.direction === 'outbound'
                    ? `Leave empty for a price-only sales correction. A quantity returns ${sourceItem.sku} to stock on decrease or issues it on increase.`
                    : `Purchase stock corrections require a quantity. A decrease sends ${sourceItem.sku} back to the supplier; an increase receives additional stock.`}{' '}
                  COGS and inventory valuation use the source invoice cost.
                </span>
              </label>
            ) : null}
            <label className="form-control">
              <span className="label-text mb-1 font-semibold">Number</span>
              <input
                className="input input-bordered w-full font-mono"
                value={number}
                onChange={(event) => setNumber(event.target.value)}
                required
              />
            </label>
            <label className="form-control">
              <span className="label-text mb-1 font-semibold">Date</span>
              <input
                className="input input-bordered w-full font-mono"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                required
              />
            </label>
            <label className="form-control md:col-span-2">
              <span className="label-text mb-1 font-semibold">Description</span>
              <input
                className="input input-bordered w-full"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                required
              />
            </label>
          </div>
          <div className="bg-base-200 mt-4 rounded-2xl p-4 text-sm">
            The adjustment is created as a draft accounting document. It changes
            the source e-invoice state only after approval.
          </div>
          {error ? (
            <div className="alert alert-error mt-4 text-sm">{error}</div>
          ) : null}
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              <PiFilePlus /> Create adjustment draft
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

function ItemStockCardPanel({
  data,
  itemSku,
  onClose,
  onViewDocument,
}: {
  data: WorkspaceData;
  itemSku: string;
  onClose: () => void;
  onViewDocument?: (documentId: string) => void;
}) {
  const [warehouseId, setWarehouseId] = useState('');
  const card = itemStockCard(data, itemSku, warehouseId || undefined);
  if (!card) return null;
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-black">
            <PiPackage /> {card.item.sku} — stock card
          </h2>
          <p className="text-base-content/50 mt-1 text-sm">
            Chronological approved movements for {card.item.name}; opening
            quantity derived retroactively from the register.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            className="select select-sm select-bordered"
            value={warehouseId}
            onChange={(event) => setWarehouseId(event.target.value)}
            aria-label="Stock card warehouse">
            <option value="">All warehouses</option>
            {data.warehouses.map((warehouse) => (
              <option key={warehouse.id} value={warehouse.id}>
                {warehouse.code} · {warehouse.name}
              </option>
            ))}
          </select>
          <span className="badge badge-outline font-mono">
            closing {card.closingQuantity} {card.item.unit}
          </span>
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            onClick={onClose}>
            Close
          </button>
        </div>
      </div>
      {card.rows.length === 0 && card.openingQuantity === 0 ? (
        <div className="border-base-300 text-base-content/55 rounded-xl border border-dashed px-4 py-6 text-center text-sm">
          No approved movements for this item yet.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="table-sm table whitespace-nowrap">
            <thead>
              <tr>
                <th>Date</th>
                <th>Document</th>
                <th>Description</th>
                <th className="text-right">In</th>
                <th className="text-right">Out</th>
                <th className="text-right">Balance</th>
              </tr>
            </thead>
            <tbody>
              <tr className="text-base-content/60">
                <td colSpan={3} className="font-semibold">
                  Opening quantity
                </td>
                <td className="text-right font-mono">—</td>
                <td className="text-right font-mono">—</td>
                <td className="text-right font-mono font-bold">
                  {card.openingQuantity}
                </td>
              </tr>
              {card.rows.map((row) => (
                <tr
                  key={row.documentId}
                  className={
                    onViewDocument ? 'hover cursor-pointer' : undefined
                  }
                  onClick={() => onViewDocument?.(row.documentId)}>
                  <td className="font-mono">{row.date}</td>
                  <td>
                    <span className="font-mono font-bold">
                      {row.documentNumber}
                    </span>{' '}
                    <span className="badge badge-ghost badge-xs">
                      {DOCUMENT_TYPE_LABELS[row.documentType]}
                    </span>
                  </td>
                  <td className="max-w-md truncate">{row.description}</td>
                  <td className="text-success text-right font-mono">
                    {row.quantityIn > 0 ? `+${row.quantityIn}` : '—'}
                  </td>
                  <td className="text-error text-right font-mono">
                    {row.quantityOut > 0 ? `−${row.quantityOut}` : '—'}
                  </td>
                  <td className="text-right font-mono font-bold">
                    {row.balance}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function InventoryValuationCard({ data }: { data: WorkspaceData }) {
  const report = inventoryValuationReport(data);
  const ledgerPosition = accountLedgerPosition(data, '156');
  const reconciled = report.totalValue === ledgerPosition.balance;
  if (report.rows.length === 0) return null;
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-black">Inventory valuation</h2>
          <p className="text-base-content/50 mt-1 text-sm">
            Warehouse quantities valued at item weighted-average cost,
            reconciled against the 156 inventory ledger account.
          </p>
        </div>
        <span
          className={`badge ${reconciled ? 'badge-success' : 'badge-error'}`}>
          {reconciled
            ? 'reconciled with ledger'
            : `ledger ${formatVnd(ledgerPosition.balance)}`}
        </span>
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="table-sm table whitespace-nowrap">
          <thead>
            <tr>
              <th>SKU</th>
              {data.warehouses.map((warehouse) => (
                <th key={warehouse.id} className="text-right">
                  {warehouse.code}
                </th>
              ))}
              <th className="text-right">Quantity</th>
              <th className="text-right">Unit cost</th>
              <th className="text-right">Value</th>
            </tr>
          </thead>
          <tbody>
            {report.rows.map((row) => (
              <tr key={row.item.sku}>
                <td>
                  <span className="font-mono font-bold">{row.item.sku}</span>{' '}
                  <span className="text-base-content/50 text-xs">
                    {row.item.name}
                  </span>
                </td>
                {row.quantities.map((entry) => (
                  <td key={entry.warehouseId} className="text-right font-mono">
                    {entry.onHand > 0 ? entry.onHand : '—'}
                  </td>
                ))}
                <td className="text-right font-mono font-bold">
                  {row.totalQuantity}
                </td>
                <td className="text-right font-mono">
                  {formatVnd(row.unitCost)}
                </td>
                <td className="text-right font-mono">
                  {formatVnd(row.totalValue)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td className="font-bold">Warehouse totals</td>
              {report.warehouseTotals.map((entry) => (
                <td
                  key={entry.warehouseId}
                  className="text-right font-mono text-xs">
                  {formatVnd(entry.value)}
                </td>
              ))}
              <td colSpan={2} className="text-right font-bold">
                Total value
              </td>
              <td className="text-right font-mono font-bold">
                {formatVnd(report.totalValue)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </Card>
  );
}

function MonthlyTrendCard({ data }: { data: WorkspaceData }) {
  const trend = monthlyIncomeTrend(data, 6);
  const maximum = Math.max(
    1,
    ...trend.flatMap((point) => [point.revenue, point.expenses])
  );
  if (trend.length === 0) {
    return null;
  }
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-black">Monthly trend</h2>
          <p className="text-base-content/50 mt-1 text-sm">
            Operational revenue and expenses per month from approved documents;
            closing entries never distort the series.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className="flex items-center gap-1">
            <span className="bg-primary inline-block size-2 rounded-full" />
            Revenue
          </span>
          <span className="flex items-center gap-1">
            <span className="bg-base-content/30 inline-block size-2 rounded-full" />
            Expenses
          </span>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-6 items-end gap-3">
        {trend.map((point) => (
          <div key={point.month} className="flex flex-col items-center gap-1">
            <div className="flex h-32 w-full items-end justify-center gap-1">
              <div
                className="bg-primary w-1/3 rounded-t"
                style={{
                  height:
                    point.revenue > 0
                      ? `${Math.max((point.revenue / maximum) * 100, 4)}%`
                      : '0%',
                }}
                title={`Revenue ${formatVnd(point.revenue)}`}
              />
              <div
                className="bg-base-content/30 w-1/3 rounded-t"
                style={{
                  height:
                    point.expenses > 0
                      ? `${Math.max((point.expenses / maximum) * 100, 4)}%`
                      : '0%',
                }}
                title={`Expenses ${formatVnd(point.expenses)}`}
              />
            </div>
            <span className="font-mono text-xs">{point.month.slice(5)}</span>
            <span
              className={`badge badge-xs ${
                point.profitBeforeTax >= 0 ? 'badge-success' : 'badge-error'
              }`}
              title="Profit before tax">
              {point.profitBeforeTax >= 0 ? '+' : ''}
              {formatVnd(point.profitBeforeTax)}
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}

function Dashboard({
  data,
  accounting,
}: {
  data: WorkspaceData;
  accounting: AccountingState;
}) {
  const cash = cashPosition(data);
  const income = incomeStatement(data);
  const rows = trialBalance(data);
  const totals = trialBalanceTotals(rows);
  const pending = data.documents.filter(
    (document) => document.status === 'pendingApproval'
  ).length;
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Cash position"
          value={formatVnd(cash.total)}
          detail="Cash on hand plus bank deposits"
        />
        <MetricCard
          label="Revenue"
          value={formatVnd(income.revenue)}
          detail="Approved sales revenue"
        />
        <MetricCard
          label="Inventory"
          value={formatVnd(inventoryValue(data))}
          detail={`${data.items.length} tracked items`}
        />
        <MetricCard
          label="Approval queue"
          value={String(pending)}
          detail="Documents awaiting review"
        />
      </div>
      <div className="mt-4">
        <MonthlyTrendCard data={data} />
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
        <Card>
          <h2 className="text-lg font-black">Close readiness</h2>
          <div className="mt-4 space-y-4">
            {[
              [
                'Double-entry control',
                totals.debit === totals.credit ? 100 : 45,
              ],
              [
                'Approval completion',
                data.documents.length
                  ? Math.round(
                      ((data.documents.length - pending) /
                        data.documents.length) *
                        100
                    )
                  : 100,
              ],
              [
                'Invoice lifecycle',
                Math.round(
                  (data.invoices.filter((invoice) => invoice.state === 'issued')
                    .length /
                    Math.max(data.invoices.length, 1)) *
                    100
                ),
              ],
            ].map(([label, value]) => (
              <div key={label}>
                <div className="mb-1 flex justify-between text-sm">
                  <span>{label}</span>
                  <span className="font-mono">{value}%</span>
                </div>
                <progress
                  className="progress progress-primary w-full"
                  value={Number(value)}
                  max="100"
                />
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <h2 className="text-lg font-black">Offline review hints</h2>
          <ul className="mt-3 space-y-3 text-sm">
            {reviewWorkspace(data)
              .slice(0, 4)
              .map((hint) => (
                <li key={hint} className="flex gap-2">
                  <PiRobot className="text-primary mt-0.5 shrink-0" />
                  {hint}
                </li>
              ))}
          </ul>
        </Card>
      </div>
      <div className="mt-4">
        <RecurringDocumentsCard data={data} accounting={accounting} />
      </div>
    </>
  );
}

function invoiceAgingTotals(
  rows: InvoiceSettlementRow[],
  direction: Invoice['direction']
): Record<InvoiceSettlementRow['agingBucket'], number> {
  const totals: Record<InvoiceSettlementRow['agingBucket'], number> = {
    '0-30': 0,
    '31-60': 0,
    '61-90': 0,
    '90+': 0,
  };
  for (const row of rows) {
    if (row.invoice.direction !== direction || row.outstandingAmount <= 0) {
      continue;
    }
    totals[row.agingBucket] += row.outstandingAmount;
  }
  return totals;
}

function CashFlowForecastCard({ data }: { data: WorkspaceData }) {
  const forecast = cashFlowForecast(data, 4);
  const position = cashPosition(data);
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-black">Cash-flow forecast</h2>
          <p className="text-base-content/50 mt-1 text-sm">
            Heuristic projection: open invoices settle inside their aging bucket
            windows and recurring templates repeat monthly. A planning aid, not
            a ledger fact.
          </p>
        </div>
        <span className="badge badge-outline font-mono">
          today {formatVnd(position.total)}
        </span>
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="table-sm table whitespace-nowrap">
          <thead>
            <tr>
              <th>Month</th>
              <th className="text-right">Expected inflow</th>
              <th className="text-right">Expected outflow</th>
              <th className="text-right">Net</th>
              <th className="text-right">Projected balance</th>
            </tr>
          </thead>
          <tbody>
            {forecast.map((row) => (
              <tr key={row.month}>
                <td className="font-mono font-bold">{row.month}</td>
                <td className="text-success text-right font-mono">
                  {row.expectedInflow > 0 ? formatVnd(row.expectedInflow) : '—'}
                </td>
                <td className="text-error text-right font-mono">
                  {row.expectedOutflow > 0
                    ? formatVnd(row.expectedOutflow)
                    : '—'}
                </td>
                <td className="text-right font-mono">
                  {row.net === 0
                    ? '—'
                    : `${row.net > 0 ? '+' : ''}${formatVnd(row.net)}`}
                </td>
                <td
                  className={`text-right font-mono font-bold ${
                    row.projectedBalance < 0 ? 'text-error' : ''
                  }`}>
                  {formatVnd(row.projectedBalance)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {forecast.some((row) => row.projectedBalance < 0) ? (
        <p className="text-error mt-2 text-xs font-semibold">
          Projected cash shortfall — review collection and payment timing.
        </p>
      ) : null}
    </Card>
  );
}

function AgingReport({ data }: { data: WorkspaceData }) {
  const [asOfInput, setAsOfInput] = useState('');
  const asOf = asOfInput ? new Date(`${asOfInput}T23:59:59`) : new Date();
  const rows = invoiceSettlementRows(data, asOf);
  const buckets: Array<InvoiceSettlementRow['agingBucket']> = [
    '0-30',
    '31-60',
    '61-90',
    '90+',
  ];
  const reportRows = [
    ['Receivables', invoiceAgingTotals(rows, 'outbound')],
    ['Payables', invoiceAgingTotals(rows, 'inbound')],
  ] as const;
  const openInvoiceCount = rows.filter(
    (row) => row.outstandingAmount > 0
  ).length;
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-black">Receivable/payable aging</h2>
          <p className="text-base-content/50 mt-1 text-sm">
            Outstanding approved invoice balances grouped by invoice age.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-sm">
            <span className="text-base-content/60">As of</span>
            <input
              type="date"
              className="input input-sm input-bordered"
              value={asOfInput}
              onChange={(event) => setAsOfInput(event.target.value)}
              aria-label="Aging as of"
            />
          </label>
          {asOfInput ? (
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              onClick={() => setAsOfInput('')}>
              Today
            </button>
          ) : null}
          <span className="badge badge-outline">
            {openInvoiceCount} open invoice(s)
          </span>
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            onClick={() =>
              downloadCsv(
                `aging${asOfInput ? `-${asOfInput}` : ''}.csv`,
                invoiceSettlementCsv(rows)
              )
            }>
            <PiDownloadSimple /> CSV
          </button>
        </div>
      </div>
      {asOfInput ? (
        <p className="text-base-content/50 mt-2 text-xs">
          Reconstructed as of {asOfInput}: only invoices, corrections and
          settlements approved on or before that date are counted.
        </p>
      ) : null}
      <div className="mt-4 overflow-x-auto">
        <table className="table-sm table">
          <thead>
            <tr>
              <th>Balance</th>
              {buckets.map((bucket) => (
                <th key={bucket} className="text-right">
                  {bucket} days
                </th>
              ))}
              <th className="text-right">Total open</th>
            </tr>
          </thead>
          <tbody>
            {reportRows.map(([label, totals]) => {
              const total = buckets.reduce(
                (sum, bucket) => sum + totals[bucket],
                0
              );
              return (
                <tr key={label}>
                  <td className="font-bold">{label}</td>
                  {buckets.map((bucket) => (
                    <td key={bucket} className="text-right font-mono">
                      {formatVnd(totals[bucket])}
                    </td>
                  ))}
                  <td className="text-right font-mono font-bold">
                    {formatVnd(total)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function CashFlowReportCard({ data }: { data: WorkspaceData }) {
  const report = cashFlowReport(data);
  const rows = [
    ['Operating activities', report.operating],
    ['Investing activities', report.investing],
    ['Financing activities', report.financing],
  ] as const;
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-black">Cash-flow summary</h2>
          <p className="text-base-content/50 mt-1 text-sm">
            Direct cash and bank movements across all approved documents.
          </p>
        </div>
        <span className="badge badge-outline">net {formatVnd(report.net)}</span>
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="table-sm table">
          <thead>
            <tr>
              <th>Category</th>
              <th className="text-right">Inflow</th>
              <th className="text-right">Outflow</th>
              <th className="text-right">Net</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, category]) => (
              <tr key={label}>
                <td className="font-bold">{label}</td>
                <td className="text-right font-mono">
                  {formatVnd(category.inflow)}
                </td>
                <td className="text-right font-mono">
                  {formatVnd(category.outflow)}
                </td>
                <td className="text-right font-mono font-bold">
                  {formatVnd(category.net)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-bold">
              <td>Net cash movement</td>
              <td colSpan={2} />
              <td className="text-right font-mono">{formatVnd(report.net)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </Card>
  );
}

function BalanceSheetCard({ data }: { data: WorkspaceData }) {
  const sheet = balanceSheet(data);
  const renderRows = (rows: { code: string; name: string; amount: number }[]) =>
    rows.map((row) => (
      <div
        key={row.code}
        className="border-base-200 flex items-center justify-between border-b py-1.5 last:border-0">
        <span className="text-sm">
          <span className="font-mono font-bold">{row.code}</span> {row.name}
        </span>
        <span className="font-mono text-sm">{formatVnd(row.amount)}</span>
      </div>
    ));
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-black">Balance sheet</h2>
        <span
          className={cx(
            'badge',
            sheet.balanced ? 'badge-success' : 'badge-error'
          )}>
          {sheet.balanced ? 'balanced' : 'out of balance'}
        </span>
      </div>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <div>
          <h3 className="text-base-content/55 text-xs font-black tracking-wide uppercase">
            Assets
          </h3>
          <div className="mt-1">{renderRows(sheet.assets)}</div>
          <div className="mt-2 flex items-center justify-between font-bold">
            <span className="text-sm">Total assets</span>
            <span className="font-mono text-sm">
              {formatVnd(sheet.totalAssets)}
            </span>
          </div>
        </div>
        <div>
          <h3 className="text-base-content/55 text-xs font-black tracking-wide uppercase">
            Liabilities &amp; equity
          </h3>
          <div className="mt-1">
            {renderRows(sheet.liabilities)}
            {renderRows(sheet.equity)}
            {sheet.currentEarnings !== 0 ? (
              <div className="border-base-200 flex items-center justify-between border-b py-1.5">
                <span className="text-sm">
                  <span className="font-mono font-bold">421x</span> Unclosed
                  current earnings
                </span>
                <span className="font-mono text-sm">
                  {formatVnd(sheet.currentEarnings)}
                </span>
              </div>
            ) : null}
          </div>
          <div className="mt-2 flex items-center justify-between font-bold">
            <span className="text-sm">Total liabilities &amp; equity</span>
            <span className="font-mono text-sm">
              {formatVnd(sheet.totalLiabilitiesAndEquity)}
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
}

function IncomeClosingCard({
  data,
  onQueue,
}: {
  data: WorkspaceData;
  onQueue: () => void;
}) {
  const amounts = incomeClosingAmounts(data);
  const currentPeriod = new Date().toISOString().slice(0, 7);
  const periodDocument = data.documents.find(
    (document) =>
      document.type === 'incomeClosing' &&
      document.status !== 'cancelled' &&
      document.date.slice(0, 7) === currentPeriod
  );
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-black">Period-end income closing</h2>
          <p className="text-base-content/50 mt-1 text-sm">
            Close revenue and expense balances into retained earnings (421) once
            per month. Approval posts the closing entries; operational reports
            keep measuring pre-closing activity.
          </p>
        </div>
        <span className="badge badge-outline font-mono">
          period {currentPeriod}
        </span>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {[
          ['Closable revenue', amounts.revenueTotal],
          ['Closable expenses', amounts.expenseTotal],
          ['Net result', amounts.netProfit],
        ].map(([label, value]) => (
          <div key={label} className="bg-base-200/60 rounded-lg p-3">
            <div className="text-base-content/55 text-xs font-bold">
              {label}
            </div>
            <div className="mt-1 font-mono text-sm font-black">
              {formatVnd(Number(value))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {periodDocument ? (
          <span
            className={cx(
              'badge',
              periodDocument.status === 'approved'
                ? 'badge-success'
                : 'badge-warning'
            )}>
            {periodDocument.number} {periodDocument.status}
          </span>
        ) : (
          <button
            type="button"
            className="btn btn-neutral btn-sm"
            disabled={!amounts.closable}
            onClick={onQueue}>
            <PiFilePlus /> Queue income closing
          </button>
        )}
        {!periodDocument && !amounts.closable ? (
          <span className="text-base-content/50 text-sm">
            Nothing to close: operational balances are zero.
          </span>
        ) : null}
      </div>
    </Card>
  );
}

function VatPaymentCard({
  data,
  onQueue,
}: {
  data: WorkspaceData;
  onQueue: () => void;
}) {
  const payable = Math.max(0, accountLedgerPosition(data, '3331').balance);
  const pending = data.documents.find(
    (document) =>
      document.type === 'payment' &&
      document.entries.some(
        (entry) => entry.accountCode === '3331' && entry.debit > 0
      ) &&
      (document.status === 'draft' || document.status === 'pendingApproval')
  );
  return (
    <Card className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black">
            VAT payment to the tax authority
          </h2>
          <p className="text-base-content/50 mt-1 text-sm">
            Settle the outstanding output VAT payable (3331) from the bank
            account. Approval posts the payment and closes the tax loop.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm">
            Outstanding{' '}
            <span className="font-mono font-black">{formatVnd(payable)}</span>
          </span>
          {pending ? (
            <span className="badge badge-warning">
              {pending.number} awaiting approval
            </span>
          ) : (
            <button
              type="button"
              className="btn btn-neutral btn-sm"
              disabled={payable <= 0}
              onClick={onQueue}>
              <PiFilePlus /> Queue VAT payment
            </button>
          )}
        </div>
      </div>
    </Card>
  );
}

function VatSettlementCard({
  data,
  onQueue,
}: {
  data: WorkspaceData;
  onQueue: () => void;
}) {
  const amounts = vatSettlementAmounts(data);
  const currentPeriod = new Date().toISOString().slice(0, 7);
  const periodDocument = data.documents.find(
    (document) =>
      document.type === 'vatSettlement' &&
      document.status !== 'cancelled' &&
      document.date.slice(0, 7) === currentPeriod
  );
  const queued =
    periodDocument?.status === 'draft' ||
    periodDocument?.status === 'pendingApproval';
  return (
    <Card className="mt-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-black">Period-end VAT settlement</h2>
          <p className="text-base-content/50 mt-1 text-sm">
            Offset deductible input VAT (33311) against output VAT payable
            (3331) once per month. Approval posts the write-down into the
            ledger; any remaining input VAT stays deductible.
          </p>
        </div>
        <span className="badge badge-outline font-mono">
          period {currentPeriod}
        </span>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {[
          ['Input VAT balance (33311)', amounts.inputVatBalance],
          ['Output VAT balance (3331)', amounts.outputVatBalance],
          ['Settleable this period', amounts.settleableAmount],
        ].map(([label, value]) => (
          <div key={label} className="bg-base-200/60 rounded-lg p-3">
            <div className="text-base-content/55 text-xs font-bold">
              {label}
            </div>
            <div className="mt-1 font-mono text-sm font-black">
              {formatVnd(Number(value))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {periodDocument ? (
          <>
            <span
              className={cx(
                'badge',
                periodDocument.status === 'approved'
                  ? 'badge-success'
                  : 'badge-warning'
              )}>
              {periodDocument.number} {periodDocument.status}
            </span>
            {queued ? (
              <span className="text-base-content/55 text-sm">
                Review and approve the settlement in the approval queue.
              </span>
            ) : null}
          </>
        ) : (
          <button
            type="button"
            className="btn btn-neutral btn-sm"
            disabled={amounts.settleableAmount <= 0}
            onClick={onQueue}>
            <PiFilePlus /> Queue VAT settlement
          </button>
        )}
        {!periodDocument && amounts.settleableAmount <= 0 ? (
          <span className="text-base-content/50 text-sm">
            Nothing to settle: both ledger balances must be positive.
          </span>
        ) : null}
      </div>
    </Card>
  );
}

function Reports({
  data,
  onViewDocument,
  onQueueClosing,
}: {
  data: WorkspaceData;
  onViewDocument: (documentId: string) => void;
  onQueueClosing: () => void;
}) {
  const [periodMonth, setPeriodMonth] = useState('');
  const period = useMemo(() => {
    if (!periodMonth) return undefined;
    const [year, month] = periodMonth.split('-').map(Number);
    const lastDay = new Date(year, month, 0).getDate();
    return {
      from: `${periodMonth}-01`,
      to: `${periodMonth}-${String(lastDay).padStart(2, '0')}`,
    };
  }, [periodMonth]);
  const rows = trialBalance(data, period);
  const totals = trialBalanceTotals(rows);
  const income = incomeStatement(data, period);
  const priorPeriod = useMemo(() => {
    if (!period) return undefined;
    const [year, month] = period.from.split('-').map(Number);
    const prior = new Date(year, month - 2, 1);
    const priorMonth = `${prior.getFullYear()}-${String(prior.getMonth() + 1).padStart(2, '0')}`;
    const lastDay = new Date(
      prior.getFullYear(),
      prior.getMonth() + 1,
      0
    ).getDate();
    return {
      from: `${priorMonth}-01`,
      to: `${priorMonth}-${String(lastDay).padStart(2, '0')}`,
      label: priorMonth,
    };
  }, [period]);
  const priorIncome = priorPeriod ? incomeStatement(data, priorPeriod) : null;
  const [ledgerAccountCode, setLedgerAccountCode] = useState<string | null>(
    null
  );
  const ledgerAccount = ledgerAccountCode
    ? data.accounts.find((account) => account.code === ledgerAccountCode)
    : undefined;
  const ledgerRows = ledgerAccountCode
    ? generalLedger(data, ledgerAccountCode, period)
    : [];
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="text-sm font-semibold" htmlFor="report-period">
          Reporting period
        </label>
        <input
          id="report-period"
          type="month"
          className="input input-bordered input-sm"
          value={periodMonth}
          onChange={(event) => setPeriodMonth(event.target.value)}
        />
        {period ? (
          <>
            <span className="badge badge-neutral font-mono">
              {period.from} → {period.to}
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              onClick={() => setPeriodMonth('')}>
              All time
            </button>
          </>
        ) : (
          <span className="text-base-content/50 text-sm">
            All approved documents; pick a month for periodic statements.
          </span>
        )}
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-black">
              Trial balance{period ? ' (as of period end)' : ''}
            </h2>
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              onClick={() =>
                downloadCsv(
                  `trial-balance${period ? `-${period}` : ''}.csv`,
                  trialBalanceCsv(rows)
                )
              }>
              <PiDownloadSimple /> CSV
            </button>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="table-sm table">
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Name</th>
                  <th className="text-right">Debit</th>
                  <th className="text-right">Credit</th>
                  <th className="text-right">Balance</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.account.code}
                    className={cx(
                      'hover cursor-pointer',
                      ledgerAccountCode === row.account.code && 'bg-base-200'
                    )}
                    onClick={() =>
                      setLedgerAccountCode((current) =>
                        current === row.account.code ? null : row.account.code
                      )
                    }>
                    <td className="font-mono font-bold">{row.account.code}</td>
                    <td>{row.account.name}</td>
                    <td className="text-right font-mono">
                      {formatVnd(row.debit)}
                    </td>
                    <td className="text-right font-mono">
                      {formatVnd(row.credit)}
                    </td>
                    <td className="text-right font-mono font-bold">
                      {formatVnd(row.balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-bold">
                  <td colSpan={2}>Total</td>
                  <td className="text-right font-mono">
                    {formatVnd(totals.debit)}
                  </td>
                  <td className="text-right font-mono">
                    {formatVnd(totals.credit)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>
        <Card>
          <h2 className="text-lg font-black">
            Income statement{period ? ` — ${periodMonth}` : ''}
          </h2>
          <dl className="mt-4 space-y-4">
            {(
              [
                ['Revenue', income.revenue, priorIncome?.revenue, true],
                ['Expenses', income.expenses, priorIncome?.expenses, false],
                [
                  'Profit before tax',
                  income.profitBeforeTax,
                  priorIncome?.profitBeforeTax,
                  true,
                ],
                [
                  'Output VAT payable',
                  income.outputVat,
                  priorIncome?.outputVat,
                  true,
                ],
              ] as [string, number, number | undefined, boolean][]
            ).map(([label, value, prior, favorableWhenUp]) => {
              const delta = prior !== undefined ? value - prior : undefined;
              const favorable =
                delta !== undefined &&
                (favorableWhenUp ? delta >= 0 : delta <= 0);
              return (
                <div
                  key={label}
                  className="border-base-200 flex items-center justify-between border-b pb-3 last:border-0">
                  <dt className="text-base-content/60 text-sm">{label}</dt>
                  <dd className="flex items-center gap-2 font-mono font-bold">
                    {delta !== undefined && delta !== 0 ? (
                      <span
                        className={cx(
                          'badge badge-xs font-mono',
                          favorable ? 'badge-success' : 'badge-error'
                        )}
                        title={`vs ${priorPeriod?.label}`}>
                        {delta > 0 ? '+' : '−'}
                        {formatVnd(Math.abs(delta))}
                      </span>
                    ) : null}
                    {formatVnd(Number(value))}
                  </dd>
                </div>
              );
            })}
          </dl>
          {priorIncome && priorPeriod ? (
            <p className="text-base-content/45 mt-3 text-xs">
              Deltas compare against {priorPeriod.label}; badges are coloured by
              favourability.
            </p>
          ) : null}
        </Card>
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <BalanceSheetCard data={data} />
        <IncomeClosingCard data={data} onQueue={onQueueClosing} />
      </div>
      {ledgerAccount && ledgerAccountCode ? (
        <Card className="mt-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-black">
                General ledger — {ledgerAccount.code} {ledgerAccount.name}
              </h2>
              <p className="text-base-content/50 mt-1 text-sm">
                Approved postings in chronological order with a running balance
                in the account&apos;s normal direction.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={() =>
                  downloadCsv(
                    `ledger-${ledgerAccount.code}${period ? `-${period}` : ''}.csv`,
                    generalLedgerCsv(ledgerRows)
                  )
                }>
                <PiDownloadSimple /> CSV
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setLedgerAccountCode(null)}>
                Close ledger
              </button>
            </div>
          </div>
          {ledgerRows.length === 0 ? (
            <EmptyState
              title="No postings yet"
              body="Approved documents touching this account will appear here."
            />
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="table-sm table whitespace-nowrap">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Document</th>
                    <th>Description</th>
                    <th className="text-right">Debit</th>
                    <th className="text-right">Credit</th>
                    <th className="text-right">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {ledgerRows.map((row, index) => (
                    <tr
                      key={`${row.documentId}-${index}`}
                      className={
                        row.documentId ? 'hover cursor-pointer' : 'opacity-70'
                      }
                      onClick={() =>
                        row.documentId && onViewDocument(row.documentId)
                      }>
                      <td className="font-mono">{row.date}</td>
                      <td>
                        <span className="font-mono font-bold">
                          {row.documentNumber}
                        </span>{' '}
                        <span className="badge badge-ghost badge-xs">
                          {row.documentType === 'opening'
                            ? 'opening'
                            : DOCUMENT_TYPE_LABELS[row.documentType]}
                        </span>
                      </td>
                      <td className="max-w-md truncate">
                        {row.memo || row.description}
                      </td>
                      <td className="text-right font-mono">
                        {row.debit > 0 ? formatVnd(row.debit) : '—'}
                      </td>
                      <td className="text-right font-mono">
                        {row.credit > 0 ? formatVnd(row.credit) : '—'}
                      </td>
                      <td className="text-right font-mono font-bold">
                        {formatVnd(row.balance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : null}
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <AgingReport data={data} />
        <CashFlowReportCard data={data} />
      </div>
    </>
  );
}

function ReviewWorkspaceCard({
  data,
  onViewDocument,
}: {
  data: WorkspaceData;
  onViewDocument: (documentId: string) => void;
}) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | ReviewCategory>(
    'all'
  );
  const findings = useMemo(() => reviewFindings(data), [data]);
  const categories = useMemo(
    () => [...new Set(findings.map((finding) => finding.category))],
    [findings]
  );
  const activeCategory = categories.includes(categoryFilter as ReviewCategory)
    ? categoryFilter
    : 'all';
  const visibleFindings = findings.filter(
    (finding) => activeCategory === 'all' || finding.category === activeCategory
  );
  const severityOrder = { high: 0, medium: 1, low: 2 };
  const counts = {
    high: findings.filter((finding) => finding.severity === 'high').length,
    medium: findings.filter((finding) => finding.severity === 'medium').length,
    low: findings.filter((finding) => finding.severity === 'low').length,
  };
  const categoryLabel = (category: ReviewCategory) =>
    category === 'e-invoice'
      ? 'E-invoice'
      : category.charAt(0).toUpperCase() + category.slice(1);
  const severityBadge = {
    high: 'badge-error',
    medium: 'badge-warning',
    low: 'badge-neutral',
  };

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-black">Offline-assisted review</h2>
          <p className="text-base-content/55 mt-1 max-w-2xl text-sm">
            Deterministic local checks organize exceptions by severity, category
            and source document. They assist review and never post
            automatically.
          </p>
        </div>
        <span className="badge badge-neutral badge-outline font-semibold">
          {findings.length} finding(s)
        </span>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {(
          [
            ['High', counts.high, 'text-error'],
            ['Medium', counts.medium, 'text-warning'],
            ['Low', counts.low, 'text-base-content/60'],
          ] as const
        ).map(([label, count, className]) => (
          <div key={label} className="bg-base-200 rounded-2xl p-4">
            <p className="text-base-content/50 text-xs font-bold tracking-[0.18em] uppercase">
              {label} severity
            </p>
            <p className={cx('mt-2 font-mono text-2xl font-black', className)}>
              {count}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          className={cx(
            'btn btn-sm',
            activeCategory === 'all' ? 'btn-neutral' : 'btn-ghost'
          )}
          onClick={() => setCategoryFilter('all')}>
          All categories
        </button>
        {categories.map((category) => (
          <button
            key={category}
            type="button"
            className={cx(
              'btn btn-sm capitalize',
              activeCategory === category ? 'btn-neutral' : 'btn-ghost'
            )}
            onClick={() => setCategoryFilter(category)}>
            {categoryLabel(category)}
          </button>
        ))}
      </div>

      {visibleFindings.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            title="No review findings"
            body="The deterministic offline checks did not find exceptions in the current workspace or selected category."
          />
        </div>
      ) : (
        <ul className="mt-5 space-y-3">
          {[...visibleFindings]
            .sort(
              (left, right) =>
                severityOrder[left.severity] - severityOrder[right.severity]
            )
            .map((finding) => {
              const linkedDocumentId =
                finding.documentId ??
                data.invoices.find(
                  (invoice) => invoice.id === finding.invoiceId
                )?.documentId;
              return (
                <li
                  key={finding.id}
                  className="border-base-300 bg-base-100 rounded-2xl border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 gap-3">
                      <PiRobot className="text-primary mt-1 size-5 shrink-0" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={cx(
                              'badge badge-sm font-semibold',
                              severityBadge[finding.severity]
                            )}>
                            {finding.severity}
                          </span>
                          <span className="badge badge-sm badge-outline capitalize">
                            {categoryLabel(finding.category)}
                          </span>
                          {finding.itemSku ? (
                            <span className="badge badge-sm badge-ghost font-mono">
                              {finding.itemSku}
                            </span>
                          ) : null}
                        </div>
                        <h3 className="mt-2 font-bold">{finding.title}</h3>
                        <p className="text-base-content/60 mt-1 text-sm">
                          {finding.detail}
                        </p>
                      </div>
                    </div>
                    {linkedDocumentId ? (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => onViewDocument(linkedDocumentId)}>
                        <PiEye /> View document
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
        </ul>
      )}
    </Card>
  );
}

export default function AccountingApp() {
  const accounting = useAccounting();
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [documentModalOpen, setDocumentModalOpen] = useState(false);
  const [selectedDocumentId, setSelectedDocumentId] = useState<string | null>(
    null
  );
  const [stockCardItemSku, setStockCardItemSku] = useState<string | null>(null);
  const [adjustmentInvoiceId, setAdjustmentInvoiceId] = useState<string | null>(
    null
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [openingModalOpen, setOpeningModalOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [documentSeed, setDocumentSeed] = useState({
    number: 'DOC-0001',
    date: '2026-12-29',
  });
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { data } = accounting;

  const documentsByType = useMemo(
    () => (types: DocumentType[]) =>
      data.documents.filter((document) => types.includes(document.type)),
    [data.documents]
  );

  const documentsForInvoiceModule = (
    baseType: 'purchaseInvoice' | 'salesInvoice',
    direction: Invoice['direction']
  ) =>
    data.documents.filter((document) => {
      if (document.type === baseType) return true;
      if (!isInvoiceCorrectionDocument(document)) return false;
      return (
        data.invoices.find(
          (invoice) => invoice.id === document.correctedInvoiceId
        )?.direction === direction
      );
    });

  const changeTheme = (next: 'light' | 'dark') => {
    setTheme(next);
    document.documentElement.dataset.theme = `open-accounting-${next}`;
    window.localStorage.setItem(
      'open-accounting-theme',
      `open-accounting-${next}`
    );
  };

  const showError = (cause: unknown, fallback: string) => {
    setActionError(cause instanceof Error ? cause.message : fallback);
  };

  const exportFile = () => {
    const blob = new Blob([accounting.exportWorkspace()], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const anchor = window.document.createElement('a');
    anchor.href = url;
    anchor.download = 'open-accounting-workspace.json';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const importFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    void file
      .text()
      .then((text) => {
        try {
          accounting.importWorkspace(text);
          setActionError(null);
        } catch (cause) {
          showError(cause, 'Import failed.');
        }
      })
      .catch((cause) => {
        showError(cause, 'Could not read the workspace file.');
      });
    event.target.value = '';
  };

  if (!accounting.hydrated) {
    return <LoadingSkeleton />;
  }

  const transition = (id: string, next: DocumentStatus) => {
    try {
      accounting.transitionDocument(id, next);
    } catch (cause) {
      showError(cause, 'Transition failed.');
    }
  };

  const createDepreciation = (assetId: string) => {
    try {
      accounting.createDepreciationDocument(assetId);
      setActiveModule('approvals');
    } catch (cause) {
      showError(cause, 'Could not create depreciation journal.');
    }
  };

  const disposeAsset = (assetId: string) => {
    try {
      accounting.createAssetDisposalDocument(assetId);
      setActiveModule('approvals');
    } catch (cause) {
      showError(cause, 'Could not create the disposal document.');
    }
  };

  const queueVatSettlement = () => {
    try {
      accounting.createVatSettlementDocument();
      setActiveModule('approvals');
    } catch (cause) {
      showError(cause, 'Could not create the VAT settlement document.');
    }
  };

  const queueIncomeClosing = () => {
    try {
      accounting.createIncomeClosingDocument();
      setActiveModule('approvals');
    } catch (cause) {
      showError(cause, 'Could not create the income closing document.');
    }
  };

  const queueVatPayment = () => {
    try {
      accounting.createVatPaymentDocument();
      setActiveModule('approvals');
    } catch (cause) {
      showError(cause, 'Could not create the VAT payment document.');
    }
  };

  const autoMatchBank = () => {
    try {
      accounting.autoMatchBankStatementLines();
    } catch (cause) {
      showError(cause, 'Auto-matching failed.');
    }
  };

  const matchBankLine = (lineId: string, documentId: string) => {
    try {
      accounting.matchBankStatementLine(lineId, documentId);
    } catch (cause) {
      showError(cause, 'Bank matching failed.');
    }
  };

  const unmatchBankLine = (lineId: string) => {
    try {
      accounting.unmatchBankStatementLine(lineId);
    } catch (cause) {
      showError(cause, 'Bank unmatching failed.');
    }
  };

  const ignoreBankLine = (lineId: string, ignored: boolean) => {
    try {
      accounting.setBankStatementLineIgnored(lineId, ignored);
    } catch (cause) {
      showError(cause, 'Bank line update failed.');
    }
  };

  const transitionInvoiceState = (
    invoiceId: string,
    next: Invoice['state']
  ) => {
    try {
      accounting.transitionInvoice(invoiceId, next);
    } catch (cause) {
      showError(cause, 'Invoice transition failed.');
    }
  };

  const createInvoiceCancellation = (invoice: Invoice) => {
    const correctionCount = data.documents.filter(
      (document) => document.correctedInvoiceId === invoice.id
    ).length;
    try {
      const documentId = accounting.createInvoiceCorrectionDocument({
        invoiceId: invoice.id,
        kind: 'cancellation',
        number: `CXL-${invoice.number}-${correctionCount + 1}`,
        date: new Date().toISOString().slice(0, 10),
        description: `Cancellation correction for e-invoice ${invoice.number}`,
      });
      setSelectedDocumentId(documentId);
    } catch (cause) {
      showError(cause, 'Could not create the invoice cancellation.');
    }
  };

  const openDocumentModal = () => {
    const now = new Date();
    setDocumentSeed({
      number: `DOC-${now.getFullYear()}-${String(Date.now()).slice(-4)}`,
      date: now.toISOString().slice(0, 10),
    });
    setDocumentModalOpen(true);
  };

  const active =
    MODULES.find((module) => module.id === activeModule) ?? MODULES[0];
  const selectedDocument = data.documents.find(
    (document) => document.id === selectedDocumentId
  );
  const adjustmentInvoice = data.invoices.find(
    (invoice) => invoice.id === adjustmentInvoiceId
  );
  const newButton = (
    <button className="btn btn-primary btn-sm" onClick={openDocumentModal}>
      <PiFilePlus /> New document
    </button>
  );

  let content: ReactNode;
  if (activeModule === 'dashboard')
    content = <Dashboard data={data} accounting={accounting} />;
  else if (activeModule === 'cash') {
    const movement = cashMovement(data);
    content = (
      <>
        <div className="grid gap-4 md:grid-cols-3">
          <MetricCard
            label="Approved receipts"
            value={formatVnd(movement.receipts)}
            detail="Money entering cash or bank accounts"
          />
          <MetricCard
            label="Approved payments"
            value={formatVnd(movement.payments)}
            detail="Money leaving cash or bank accounts"
          />
          <MetricCard
            label="Net movement"
            value={formatVnd(movement.net)}
            detail="Receipts minus payments"
          />
        </div>
        <div className="mt-4">
          <BankReconciliationCard
            data={data}
            onAdd={accounting.createBankStatementLine}
            onImport={accounting.importBankStatementLines}
            onAutoMatch={autoMatchBank}
            onMatch={matchBankLine}
            onUnmatch={unmatchBankLine}
            onIgnore={ignoreBankLine}
            onError={showError}
          />
        </div>
        <div className="mt-4">
          <CashFlowForecastCard data={data} />
        </div>
        <h2 className="mt-6 mb-3 text-lg font-black">Cash documents</h2>
        <DocumentsTable
          data={data}
          documents={documentsByType(['receipt', 'payment'])}
          onTransition={transition}
          onView={setSelectedDocumentId}
        />
      </>
    );
  } else if (activeModule === 'purchasing') {
    const rows = invoiceSettlementRows(data).filter(
      (row) => row.invoice.direction === 'inbound'
    );
    content = (
      <>
        <SettlementMetrics
          rows={rows}
          openLabel="Open payables"
          settledLabel="Settled payables"
        />
        <div className="mt-4">
          <OpenInvoiceSettlementTable
            data={data}
            direction="inbound"
            onView={setSelectedDocumentId}
          />
        </div>
        <h2 className="mt-6 mb-3 text-lg font-black">Purchase documents</h2>
        <DocumentsTable
          data={data}
          documents={documentsForInvoiceModule('purchaseInvoice', 'inbound')}
          onTransition={transition}
          onView={setSelectedDocumentId}
        />
      </>
    );
  } else if (activeModule === 'sales') {
    const rows = invoiceSettlementRows(data).filter(
      (row) => row.invoice.direction === 'outbound'
    );
    content = (
      <>
        <SettlementMetrics
          rows={rows}
          openLabel="Open receivables"
          settledLabel="Collected receivables"
        />
        <div className="mt-4">
          <OpenInvoiceSettlementTable
            data={data}
            direction="outbound"
            onView={setSelectedDocumentId}
          />
        </div>
        <h2 className="mt-6 mb-3 text-lg font-black">Sales documents</h2>
        <DocumentsTable
          data={data}
          documents={documentsForInvoiceModule('salesInvoice', 'outbound')}
          onTransition={transition}
          onView={setSelectedDocumentId}
        />
      </>
    );
  } else if (activeModule === 'approvals')
    content = (
      <ApprovalsQueue
        data={data}
        accounting={accounting}
        onView={setSelectedDocumentId}
      />
    );
  else if (activeModule === 'reports')
    content = (
      <Reports
        data={data}
        onViewDocument={setSelectedDocumentId}
        onQueueClosing={queueIncomeClosing}
      />
    );
  else if (activeModule === 'audit') {
    const events = auditTrail(data);
    content = (
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-black">Audit trail</h2>
            <p className="text-base-content/50 mt-1 text-sm">
              Chronological operational history derived from document, note and
              attachment timestamps — newest first. The trail is derived, never
              stored: the ledger itself is the source of truth.
            </p>
          </div>
          <span className="badge badge-outline">{events.length} events</span>
        </div>
        {events.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title="No activity yet"
              body="Create documents, notes or attachments and the operational history appears here."
            />
          </div>
        ) : (
          <ul className="mt-4 space-y-2">
            {events.map((event) => (
              <li key={event.id}>
                <button
                  type="button"
                  className="hover:bg-base-200 flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left"
                  onClick={() => setSelectedDocumentId(event.documentId)}>
                  <span
                    className={`badge badge-sm ${
                      event.kind === 'documentApproved'
                        ? 'badge-success'
                        : event.kind === 'documentCreated'
                          ? 'badge-neutral'
                          : 'badge-outline'
                    }`}>
                    {event.kind === 'documentApproved'
                      ? 'approved'
                      : event.kind === 'documentCreated'
                        ? 'created'
                        : event.kind === 'noteAdded'
                          ? 'note'
                          : 'attachment'}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">
                      {event.summary}
                    </span>
                    <span className="text-base-content/50 font-mono text-xs">
                      {DOCUMENT_TYPE_LABELS[event.documentType]} ·{' '}
                      {event.at.slice(0, 16).replace('T', ' ')}
                    </span>
                  </span>
                  <PiEye className="text-base-content/40 shrink-0" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    );
  } else if (activeModule === 'invoices') {
    content = (
      <Card>
        {data.invoices.length === 0 ? (
          <EmptyState
            title="No e-invoices"
            body="Create a purchase or sales invoice document to start the e-invoice lifecycle."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-sm table whitespace-nowrap">
              <thead>
                <tr>
                  <th>Number</th>
                  <th>Source document</th>
                  <th>Party</th>
                  <th className="text-right">Net</th>
                  <th className="text-right">VAT</th>
                  <th className="text-right">Gross</th>
                  <th>State</th>
                  <th>Correction</th>
                  <th className="bg-base-100 sticky right-0 text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.invoices.map((invoice) => {
                  const sourceDocument = data.documents.find(
                    (document) => document.id === invoice.documentId
                  );
                  const correctionDocument = data.documents.find(
                    (document) =>
                      document.correctedInvoiceId === invoice.id &&
                      document.status !== 'cancelled'
                  );
                  const effectiveAmounts = effectiveInvoiceAmounts(
                    data,
                    invoice
                  );
                  return (
                    <tr key={invoice.id}>
                      <td className="font-mono font-bold">{invoice.number}</td>
                      <td>
                        {sourceDocument ? (
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold">
                              {sourceDocument.number}
                            </span>
                            <StatusBadge status={sourceDocument.status} />
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="max-w-28 truncate">
                        {partyName(data, invoice.partyId)}
                      </td>
                      <td className="text-right font-mono">
                        {formatVnd(effectiveAmounts.net)}
                      </td>
                      <td className="text-right font-mono">
                        {formatVnd(effectiveAmounts.vat)}
                      </td>
                      <td className="text-right font-mono font-bold">
                        {formatVnd(effectiveAmounts.gross)}
                      </td>
                      <td>
                        <span className="badge badge-outline">
                          {invoice.state}
                        </span>
                      </td>
                      <td>
                        {correctionDocument ? (
                          <div className="flex items-center gap-2">
                            <button
                              className="font-mono text-xs font-bold underline"
                              onClick={() =>
                                setSelectedDocumentId(correctionDocument.id)
                              }>
                              {correctionDocument.number}
                            </button>
                            <StatusBadge status={correctionDocument.status} />
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="bg-base-100 sticky right-0">
                        <div className="flex justify-end gap-1">
                          {invoiceActions(invoice).map((action) => (
                            <button
                              key={action.next}
                              className={cx('btn btn-xs', action.className)}
                              onClick={() =>
                                transitionInvoiceState(invoice.id, action.next)
                              }>
                              {action.label}
                            </button>
                          ))}
                          {invoice.state === 'issued' ||
                          invoice.state === 'adjusted' ? (
                            <button
                              className="btn btn-xs btn-outline"
                              onClick={() =>
                                setAdjustmentInvoiceId(invoice.id)
                              }>
                              Adjust
                            </button>
                          ) : null}
                          {invoice.state === 'issued' ? (
                            <button
                              className="btn btn-xs btn-ghost text-error"
                              onClick={() =>
                                createInvoiceCancellation(invoice)
                              }>
                              Cancel
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    );
  } else if (activeModule === 'inventory') {
    content = (
      <>
        <Card>
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-black">Warehouse stock</h2>
              <p className="text-base-content/50 mt-1 text-sm">
                Aggregate item balances with warehouse-level availability.
              </p>
            </div>
            <span className="badge badge-outline">
              {data.warehouses.length} warehouse(s)
            </span>
          </div>
          {data.items.length === 0 ? (
            <EmptyState
              title="No inventory items"
              body="Import or seed inventory items before warehouse movements can be tracked."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="table-sm table whitespace-nowrap">
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Item</th>
                    <th>Warehouses</th>
                    <th className="text-right">On hand</th>
                    <th className="text-right">Reorder point</th>
                    <th className="text-right">Unit cost</th>
                    <th className="text-right">Value</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((item) => (
                    <tr key={item.sku}>
                      <td className="font-mono font-bold">{item.sku}</td>
                      <td>
                        {item.name}
                        <span className="text-base-content/40 ml-2">
                          {item.unit}
                        </span>
                      </td>
                      <td>
                        <div className="flex flex-wrap gap-1">
                          {warehouseStockSummary(data, item.sku).map(
                            ({ warehouse, onHand }) => (
                              <span
                                key={warehouse.id}
                                className="badge badge-outline badge-sm font-mono">
                                {warehouse.code} {onHand}
                              </span>
                            )
                          )}
                        </div>
                      </td>
                      <td className="text-right font-mono">{item.onHand}</td>
                      <td className="text-right font-mono">
                        {item.reorderPoint}
                      </td>
                      <td className="text-right font-mono">
                        {formatVnd(item.unitCost)}
                      </td>
                      <td className="text-right font-mono font-bold">
                        {formatVnd(item.onHand * item.unitCost)}
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs"
                          aria-label={`Stock card for ${item.sku}`}
                          onClick={() =>
                            setStockCardItemSku((current) =>
                              current === item.sku ? null : item.sku
                            )
                          }>
                          Card
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        {stockCardItemSku ? (
          <div className="mt-4">
            <ItemStockCardPanel
              data={data}
              itemSku={stockCardItemSku}
              onClose={() => setStockCardItemSku(null)}
              onViewDocument={setSelectedDocumentId}
            />
          </div>
        ) : null}
        <div className="mt-4">
          <ReorderSuggestionsCard data={data} />
        </div>
        <div className="mt-4">
          <InventoryValuationCard data={data} />
        </div>
        <h2 className="mt-6 mb-3 text-lg font-black">
          Inventory movement documents
        </h2>
        <DocumentsTable
          data={data}
          documents={documentsByType([
            'inventoryAdjustment',
            'inventoryTransfer',
          ])}
          onTransition={transition}
          onView={setSelectedDocumentId}
        />
      </>
    );
  } else if (activeModule === 'tax') {
    const tax = taxSummary(data);
    content = (
      <>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label="Output VAT"
            value={formatVnd(tax.outputVat)}
            detail={`Net sales ${formatVnd(tax.netOutput)}`}
          />
          <MetricCard
            label="Input VAT"
            value={formatVnd(tax.inputVat)}
            detail={`Net purchases ${formatVnd(tax.netInput)}`}
          />
          <MetricCard
            label="VAT payable"
            value={formatVnd(tax.vatPayable)}
            detail="Output VAT minus deductible input VAT"
          />
          <MetricCard
            label="Standard"
            value={data.company.accountingStandard}
            detail="Vietnamese-first chart mapping"
          />
        </div>
        <VatSettlementCard data={data} onQueue={queueVatSettlement} />
        <VatPaymentCard data={data} onQueue={queueVatPayment} />
        <Card className="mt-4">
          <h2 className="text-lg font-black">VAT control notes</h2>
          <p className="text-base-content/55 mt-2 text-sm">
            Only approved documents enter the VAT position. Draft and pending
            invoices remain visible in operations but do not affect the tax
            summary until approval.
          </p>
        </Card>
      </>
    );
  } else if (activeModule === 'assets') {
    const currentPeriod = new Date().toISOString().slice(0, 7);
    content = (
      <Card>
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-black">Fixed-asset register</h2>
            <p className="text-base-content/50 mt-1 text-sm">
              Queue one straight-line depreciation journal per asset and month;
              approval increments elapsed useful life.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="badge badge-outline font-mono">
              period {currentPeriod}
            </span>
            <button
              type="button"
              className="btn btn-neutral btn-sm"
              onClick={() => setAssetModalOpen(true)}>
              <PiFilePlus /> New asset
            </button>
          </div>
        </div>
        {data.fixedAssets.length === 0 ? (
          <EmptyState
            title="No fixed assets"
            body="Create the first fixed asset to start tracking depreciation and disposal."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-sm table whitespace-nowrap">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Asset</th>
                  <th className="text-right">Cost</th>
                  <th className="text-right">Monthly</th>
                  <th className="text-right">Accumulated</th>
                  <th className="text-right">Net book</th>
                  <th className="text-right">Elapsed</th>
                  <th className="text-right">Depreciation</th>
                </tr>
              </thead>
              <tbody>
                {data.fixedAssets.map((asset) => {
                  const disposed = (asset.status ?? 'active') === 'disposed';
                  const fullyDepreciated =
                    asset.elapsedMonths >= asset.usefulLifeMonths;
                  const periodDocument = data.documents.find(
                    (document) =>
                      document.type === 'journal' &&
                      document.fixedAssetId === asset.id &&
                      document.status !== 'cancelled' &&
                      document.date.slice(0, 7) === currentPeriod
                  );
                  return (
                    <tr key={asset.id} className={disposed ? 'opacity-55' : ''}>
                      <td className="font-mono font-bold">{asset.code}</td>
                      <td>
                        {asset.name}
                        {disposed ? (
                          <span className="badge badge-error badge-soft badge-sm ml-2">
                            disposed
                          </span>
                        ) : null}
                      </td>
                      <td className="text-right font-mono">
                        {formatVnd(asset.cost)}
                      </td>
                      <td className="text-right font-mono">
                        {formatVnd(
                          monthlyDepreciation(
                            asset.cost,
                            asset.usefulLifeMonths
                          )
                        )}
                      </td>
                      <td className="text-right font-mono">
                        {formatVnd(accumulatedDepreciation(asset))}
                      </td>
                      <td className="text-right font-mono font-bold">
                        {formatVnd(netBookValue(asset))}
                      </td>
                      <td className="text-right font-mono">
                        {asset.elapsedMonths}/{asset.usefulLifeMonths}
                      </td>
                      <td>
                        <div className="flex justify-end gap-1">
                          {!disposed ? (
                            <button
                              className="btn btn-xs btn-outline"
                              aria-label={
                                fullyDepreciated
                                  ? `Depreciation complete for ${asset.code}`
                                  : periodDocument
                                    ? periodDocument.status === 'approved'
                                      ? `Depreciation posted for ${asset.code}`
                                      : `Depreciation queued for ${asset.code}`
                                    : `Queue depreciation for ${asset.code}`
                              }
                              disabled={
                                fullyDepreciated || Boolean(periodDocument)
                              }
                              onClick={() => createDepreciation(asset.id)}>
                              {fullyDepreciated
                                ? 'Fully depreciated'
                                : periodDocument
                                  ? periodDocument.status === 'approved'
                                    ? 'Posted'
                                    : 'Queued'
                                  : 'Queue month'}
                            </button>
                          ) : null}
                          <DisposeAssetButton
                            asset={asset}
                            onDispose={disposeAsset}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    );
  } else if (activeModule === 'assistant') {
    content = (
      <ReviewWorkspaceCard data={data} onViewDocument={setSelectedDocumentId} />
    );
  } else if (activeModule === 'masterData') {
    content = (
      <MasterDataModule
        data={data}
        accounting={accounting}
        onViewDocument={setSelectedDocumentId}
      />
    );
  } else {
    content = (
      <div className="grid gap-4 lg:grid-cols-2">
        <CompanyProfileCard accounting={accounting} />
        <Card>
          <h2 className="text-lg font-black">Workspace data</h2>
          <p className="text-base-content/55 mt-1 text-sm">
            Export a portable JSON ledger, import a previous export, or reset
            demo data.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <button className="btn btn-outline btn-sm" onClick={exportFile}>
              <PiDownloadSimple /> Export JSON
            </button>
            <button
              className="btn btn-outline btn-sm"
              onClick={() => fileInputRef.current?.click()}>
              <PiUploadSimple /> Import JSON
            </button>
            <button
              className="btn btn-error btn-outline btn-sm"
              onClick={accounting.resetWorkspace}>
              <PiArrowCounterClockwise /> Reset demo
            </button>
          </div>
        </Card>
        <Card>
          <h2 className="text-lg font-black">Opening balances</h2>
          <p className="text-base-content/55 mt-1 text-sm">
            Migrate balance-sheet opening positions from a prior system into an
            approval-controlled opening document.
          </p>
          <div className="mt-5">
            <button
              className="btn btn-outline btn-sm"
              onClick={() => setOpeningModalOpen(true)}>
              <PiFilePlus /> Enter opening balances
            </button>
          </div>
        </Card>
        <Card>
          <h2 className="text-lg font-black">Persistence</h2>
          <p className="text-base-content/55 mt-1 text-sm">
            The desktop shell stores the workspace in its native app-data
            directory and keeps a browser backup. Static browser builds use
            localStorage only.
          </p>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-base-content/50">Active backend</dt>
              <dd className="font-semibold">
                {accounting.persistence.backend === 'native'
                  ? 'Native app-data file'
                  : 'Browser localStorage'}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-base-content/50">Desktop shell</dt>
              <dd className="font-semibold">
                {accounting.persistence.nativeAvailable
                  ? 'available'
                  : 'not running'}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-base-content/50">Write protection</dt>
              <dd
                className={cx(
                  'font-semibold',
                  accounting.persistence.writeBlocked && 'text-warning'
                )}>
                {accounting.persistence.writeBlocked ? 'active' : 'inactive'}
              </dd>
            </div>
            <div>
              <dt className="text-base-content/50">Native file</dt>
              <dd className="mt-1 font-mono text-xs break-all">
                {accounting.persistence.nativePath ??
                  'Not used in this browser build'}
              </dd>
            </div>
          </dl>
        </Card>
        <div className="lg:col-span-2">
          <WorkspaceManagerCard
            key={accounting.persistence.workspaceId ?? 'browser'}
            accounting={accounting}
            showError={showError}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-base-100 flex h-dvh overflow-hidden">
      <aside className="border-base-300 bg-base-200 hidden w-72 shrink-0 flex-col border-r lg:flex">
        <div className="border-base-300 flex h-16 items-center gap-3 border-b px-5">
          <span className="bg-neutral text-neutral-content grid size-10 place-items-center rounded-xl">
            <PiCalculatorBold className="size-6" />
          </span>
          <div>
            <p className="leading-none font-black">Open Accounting</p>
            <p className="text-base-content/45 mt-1 text-xs">
              local-first ledger
            </p>
          </div>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {MODULES.map((module) => (
            <button
              key={module.id}
              className={cx(
                'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition',
                activeModule === module.id
                  ? 'bg-neutral text-neutral-content'
                  : 'text-base-content/65 hover:bg-base-100 hover:text-base-content'
              )}
              onClick={() => setActiveModule(module.id)}>
              <module.icon className="size-5" />
              {module.label}
              {module.id === 'approvals' ? (
                <span className="badge badge-sm ml-auto">
                  {
                    data.documents.filter(
                      (document) => document.status === 'pendingApproval'
                    ).length
                  }
                </span>
              ) : null}
            </button>
          ))}
        </nav>
      </aside>
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="border-base-300 flex h-16 shrink-0 items-center gap-3 border-b px-4">
          <button
            className="btn btn-ghost btn-sm btn-square lg:hidden"
            aria-label="Toggle navigation"
            onClick={() => setMobileNavOpen((open) => !open)}>
            <PiCaretLeft />
          </button>
          <div className="min-w-0">
            <p className="truncate text-sm font-black">{data.company.name}</p>
            <p className="text-base-content/45 font-mono text-xs">
              {data.company.taxCode} · {data.company.accountingStandard}
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <DocumentSearch data={data} onSelect={setSelectedDocumentId} />
            <button
              className="btn btn-ghost btn-sm btn-square"
              aria-label="Toggle theme"
              onClick={() => changeTheme(theme === 'light' ? 'dark' : 'light')}>
              {theme === 'light' ? <PiMoon /> : <PiSun />}
            </button>
            {newButton}
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto p-4 md:p-6">
          {accounting.workspaceError ? (
            <ErrorBanner
              message={accounting.workspaceError}
              onDismiss={accounting.clearWorkspaceError}
            />
          ) : null}
          {actionError ? (
            <ErrorBanner
              message={actionError}
              onDismiss={() => setActionError(null)}
            />
          ) : null}
          <ModuleHeader
            title={active.label}
            description="Integer-đồng double-entry records with draft, approval and immutable approved states."
            action={undefined}
          />
          {content}
        </div>
      </main>
      {mobileNavOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            className="absolute inset-0 bg-black/35"
            aria-label="Close navigation"
            onClick={() => setMobileNavOpen(false)}
          />
          <nav className="bg-base-100 border-base-300 relative h-full w-72 border-r p-3 shadow-2xl">
            <div className="mb-3 flex items-center gap-3 px-2 py-2">
              <span className="bg-neutral text-neutral-content grid size-9 place-items-center rounded-xl">
                <PiCalculatorBold className="size-5" />
              </span>
              <span className="font-black">Open Accounting</span>
            </div>
            {MODULES.map((module) => (
              <button
                key={module.id}
                className={cx(
                  'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold',
                  activeModule === module.id
                    ? 'bg-neutral text-neutral-content'
                    : 'text-base-content/65 hover:bg-base-200'
                )}
                onClick={() => {
                  setActiveModule(module.id);
                  setMobileNavOpen(false);
                }}>
                <module.icon className="size-5" />
                {module.label}
              </button>
            ))}
          </nav>
        </div>
      ) : null}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json"
        className="hidden"
        onChange={importFile}
      />
      {selectedDocument ? (
        <DocumentDetailModal
          data={data}
          document={selectedDocument}
          onClose={() => setSelectedDocumentId(null)}
          onAddNote={accounting.addDocumentNote}
          onAddAttachment={accounting.addDocumentAttachment}
          onRemoveAttachment={accounting.removeDocumentAttachment}
          onDuplicate={accounting.duplicateDocument}
        />
      ) : null}
      {assetModalOpen ? (
        <NewAssetModal
          accounting={accounting}
          onClose={() => setAssetModalOpen(false)}
        />
      ) : null}
      {openingModalOpen ? (
        <OpeningBalanceModal
          accounting={accounting}
          onClose={() => setOpeningModalOpen(false)}
          onCreated={() => setActiveModule('approvals')}
        />
      ) : null}
      {documentModalOpen ? (
        <NewDocumentModal
          data={data}
          initialNumber={documentSeed.number}
          initialDate={documentSeed.date}
          onClose={() => setDocumentModalOpen(false)}
          onCreate={accounting.createDocument}
        />
      ) : null}
      {adjustmentInvoice ? (
        <InvoiceAdjustmentModal
          data={data}
          invoice={adjustmentInvoice}
          onClose={() => setAdjustmentInvoiceId(null)}
          onCreate={(input) =>
            accounting.createInvoiceCorrectionDocument({
              ...input,
              invoiceId: adjustmentInvoice.id,
              kind: 'adjustment',
            })
          }
          onCreated={(documentId) => {
            setAdjustmentInvoiceId(null);
            setSelectedDocumentId(documentId);
          }}
        />
      ) : null}
    </div>
  );
}

import type {
  Account,
  AccountingDocument,
  DocumentStatus,
  EInvoiceState,
  Entry,
  FixedAsset,
  Invoice,
  Item,
  WorkspaceData,
} from './types';

export interface TrialBalanceRow {
  account: Account;
  debit: number;
  credit: number;
  balance: number;
}

export interface TaxSummary {
  outputVat: number;
  inputVat: number;
  vatPayable: number;
  netOutput: number;
  netInput: number;
}

export interface CashMovement {
  receipts: number;
  payments: number;
  net: number;
}

export interface CashFlowCategory {
  inflow: number;
  outflow: number;
  net: number;
}

export interface CashFlowReport {
  operating: CashFlowCategory;
  investing: CashFlowCategory;
  financing: CashFlowCategory;
  net: number;
}

export interface IncomeStatement {
  revenue: number;
  expenses: number;
  outputVat: number;
  profitBeforeTax: number;
}

export type InvoiceSettlementStatus = 'open' | 'partiallySettled' | 'settled';

export type InvoiceAgingBucket = '0-30' | '31-60' | '61-90' | '90+';

export interface InvoiceSettlementRow {
  invoice: Invoice;
  sourceDocument: AccountingDocument;
  partyName: string;
  grossAmount: number;
  settledAmount: number;
  outstandingAmount: number;
  settlementStatus: InvoiceSettlementStatus;
  ageDays: number;
  agingBucket: InvoiceAgingBucket;
}

export function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function sumEntries(entries: Entry[]): {
  debit: number;
  credit: number;
} {
  return entries.reduce(
    (total, entry) => ({
      debit: total.debit + entry.debit,
      credit: total.credit + entry.credit,
    }),
    { debit: 0, credit: 0 }
  );
}

export function entriesBalance(entries: Entry[]): boolean {
  const total = sumEntries(entries);
  return total.debit === total.credit && total.debit > 0;
}

export function validateDocument(
  document: Pick<AccountingDocument, 'entries' | 'itemSku' | 'quantity'>,
  accounts: Account[]
): string[] {
  const errors: string[] = [];
  const accountCodes = new Set(accounts.map((account) => account.code));
  if (document.entries.length < 2)
    errors.push('A document needs at least two entry lines.');
  if (!entriesBalance(document.entries))
    errors.push(
      'Debit and credit totals must balance and be greater than zero.'
    );
  for (const entry of document.entries) {
    if (!accountCodes.has(entry.accountCode))
      errors.push(`Unknown account ${entry.accountCode}.`);
    if (!Number.isInteger(entry.debit) || !Number.isInteger(entry.credit))
      errors.push('Amounts must be integer đồng.');
    if (entry.debit < 0 || entry.credit < 0)
      errors.push('Amounts cannot be negative.');
    if (entry.debit > 0 && entry.credit > 0)
      errors.push('An entry cannot contain both debit and credit amounts.');
    if (entry.debit === 0 && entry.credit === 0)
      errors.push('Every entry needs a debit or credit amount.');
  }
  if (document.itemSku) {
    if (!Number.isInteger(document.quantity) || (document.quantity ?? 0) <= 0) {
      errors.push('Inventory documents need a positive integer quantity.');
    }
  }
  return [...new Set(errors)];
}

export function approvedDocuments(data: WorkspaceData): AccountingDocument[] {
  return data.documents.filter((document) => document.status === 'approved');
}

export function trialBalance(data: WorkspaceData): TrialBalanceRow[] {
  const totals = new Map<string, { debit: number; credit: number }>();
  for (const document of approvedDocuments(data)) {
    for (const entry of document.entries) {
      const current = totals.get(entry.accountCode) ?? { debit: 0, credit: 0 };
      current.debit += entry.debit;
      current.credit += entry.credit;
      totals.set(entry.accountCode, current);
    }
  }
  return data.accounts.map((account) => {
    const total = totals.get(account.code) ?? { debit: 0, credit: 0 };
    const raw = total.debit - total.credit;
    return {
      account,
      debit: total.debit,
      credit: total.credit,
      balance: (account.normalSide === 'debit' ? raw : -raw) + 0,
    };
  });
}

export function trialBalanceTotals(rows: TrialBalanceRow[]): {
  debit: number;
  credit: number;
} {
  return rows.reduce(
    (total, row) => ({
      debit: total.debit + row.debit,
      credit: total.credit + row.credit,
    }),
    { debit: 0, credit: 0 }
  );
}

export function incomeStatement(data: WorkspaceData): IncomeStatement {
  const rows = trialBalance(data);
  const balance = (code: string) =>
    rows.find((row) => row.account.code === code)?.balance ?? 0;
  const revenue = balance('511');
  const expenses = balance('632') + balance('642');
  return {
    revenue,
    expenses,
    outputVat: balance('3331'),
    profitBeforeTax: revenue - expenses,
  };
}

export function cashPosition(data: WorkspaceData): {
  cash: number;
  bank: number;
  total: number;
} {
  const rows = trialBalance(data);
  const balance = (code: string) =>
    rows.find((row) => row.account.code === code)?.balance ?? 0;
  const cash = balance('111');
  const bank = balance('112');
  return { cash, bank, total: cash + bank };
}

export function inventoryValue(data: WorkspaceData): number {
  return data.items.reduce(
    (total, item) => total + item.onHand * item.unitCost,
    0
  );
}

export function monthlyDepreciation(
  cost: number,
  usefulLifeMonths: number
): number {
  if (usefulLifeMonths <= 0) return 0;
  return Math.floor(cost / usefulLifeMonths);
}

export function accumulatedDepreciation(
  asset: Pick<FixedAsset, 'cost' | 'usefulLifeMonths' | 'elapsedMonths'>
): number {
  if (asset.usefulLifeMonths <= 0) return 0;
  const elapsed = Math.max(
    0,
    Math.min(asset.elapsedMonths, asset.usefulLifeMonths)
  );
  return Math.floor((asset.cost * elapsed) / asset.usefulLifeMonths);
}

export function depreciationAmountForMonth(
  cost: number,
  usefulLifeMonths: number,
  month: number
): number {
  if (month < 1 || month > usefulLifeMonths) return 0;
  return (
    accumulatedDepreciation({ cost, usefulLifeMonths, elapsedMonths: month }) -
    accumulatedDepreciation({
      cost,
      usefulLifeMonths,
      elapsedMonths: month - 1,
    })
  );
}

export function netBookValue(
  asset: Pick<FixedAsset, 'cost' | 'usefulLifeMonths' | 'elapsedMonths'>
): number {
  return Math.max(asset.cost - accumulatedDepreciation(asset), 0);
}

export function applyInventoryMovement(
  items: Item[],
  document: AccountingDocument
): Item[] {
  if (!document.itemSku) return items;
  const quantity = document.quantity ?? 0;
  const item = items.find((candidate) => candidate.sku === document.itemSku);
  if (!item) throw new Error(`Unknown inventory item ${document.itemSku}.`);
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new Error('Inventory movement quantity must be a positive integer.');
  }
  if (document.type === 'salesInvoice') {
    if (item.onHand < quantity) {
      throw new Error(
        `${item.sku} has only ${item.onHand} ${item.unit}(s) on hand.`
      );
    }
    return items.map((candidate) =>
      candidate.sku === item.sku
        ? { ...candidate, onHand: candidate.onHand - quantity }
        : candidate
    );
  }
  if (document.type === 'purchaseInvoice') {
    const amounts = documentInvoiceAmounts(document);
    const nextOnHand = item.onHand + quantity;
    const nextUnitCost = Math.round(
      (item.onHand * item.unitCost + amounts.net) / nextOnHand
    );
    return items.map((candidate) =>
      candidate.sku === item.sku
        ? { ...candidate, onHand: nextOnHand, unitCost: nextUnitCost }
        : candidate
    );
  }
  throw new Error('Inventory movements require a purchase or sales invoice.');
}

export function documentInvoiceAmounts(
  document: Pick<AccountingDocument, 'type' | 'entries'>
): { net: number; vat: number } {
  const totals = sumEntries(document.entries);
  const outputVat = document.entries
    .filter((entry) => entry.accountCode === '3331')
    .reduce((total, entry) => total + entry.credit - entry.debit, 0);
  const inputVat = document.entries
    .filter((entry) => entry.accountCode === '33311')
    .reduce((total, entry) => total + entry.debit - entry.credit, 0);
  if (document.type === 'salesInvoice') {
    const revenue = document.entries
      .filter((entry) => entry.accountCode === '511')
      .reduce((total, entry) => total + entry.credit - entry.debit, 0);
    return { net: revenue, vat: outputVat };
  }
  if (document.type === 'purchaseInvoice')
    return { net: totals.debit - inputVat, vat: inputVat };
  return { net: totals.debit, vat: 0 };
}

export function taxSummary(data: WorkspaceData): TaxSummary {
  return approvedDocuments(data).reduce<TaxSummary>(
    (summary, document) => {
      const amounts = documentInvoiceAmounts(document);
      if (document.type === 'salesInvoice') {
        summary.outputVat += amounts.vat;
        summary.netOutput += amounts.net;
      }
      if (document.type === 'purchaseInvoice') {
        summary.inputVat += amounts.vat;
        summary.netInput += amounts.net;
      }
      summary.vatPayable = summary.outputVat - summary.inputVat;
      return summary;
    },
    { outputVat: 0, inputVat: 0, vatPayable: 0, netOutput: 0, netInput: 0 }
  );
}

export function cashMovement(data: WorkspaceData): CashMovement {
  const movement = approvedDocuments(data).reduce(
    (summary, document) => {
      const amount = sumEntries(document.entries).debit;
      if (document.type === 'receipt') summary.receipts += amount;
      if (document.type === 'payment') summary.payments += amount;
      return summary;
    },
    { receipts: 0, payments: 0 }
  );
  return { ...movement, net: movement.receipts - movement.payments };
}

function emptyCashFlowCategory(): CashFlowCategory {
  return { inflow: 0, outflow: 0, net: 0 };
}

function addCashFlow(category: CashFlowCategory, delta: number): void {
  if (delta > 0) category.inflow += delta;
  if (delta < 0) category.outflow += -delta;
  category.net += delta;
}

export function cashFlowReport(data: WorkspaceData): CashFlowReport {
  const report: CashFlowReport = {
    operating: emptyCashFlowCategory(),
    investing: emptyCashFlowCategory(),
    financing: emptyCashFlowCategory(),
    net: 0,
  };
  for (const document of approvedDocuments(data)) {
    const cashDelta = document.entries
      .filter(
        (entry) => entry.accountCode === '111' || entry.accountCode === '112'
      )
      .reduce((total, entry) => total + entry.debit - entry.credit, 0);
    if (cashDelta === 0) continue;
    const settlementInvoice = document.settlementInvoiceId
      ? data.invoices.find(
          (invoice) => invoice.id === document.settlementInvoiceId
        )
      : undefined;
    const settlementSource = data.documents.find(
      (candidate) => candidate.id === settlementInvoice?.documentId
    );
    const counterAccounts = new Set(
      [...document.entries, ...(settlementSource?.entries ?? [])]
        .filter(
          (entry) => entry.accountCode !== '111' && entry.accountCode !== '112'
        )
        .map((entry) => entry.accountCode)
    );
    const category = [...counterAccounts].some((code) =>
      ['411', '421'].includes(code)
    )
      ? report.financing
      : [...counterAccounts].some((code) => ['211', '214'].includes(code))
        ? report.investing
        : report.operating;
    addCashFlow(category, cashDelta);
    report.net += cashDelta;
  }
  return report;
}

export function documentSettlementAmount(
  document: Pick<AccountingDocument, 'type' | 'entries'>
): number {
  if (document.type === 'receipt') {
    return document.entries
      .filter((entry) => entry.accountCode === '131')
      .reduce((total, entry) => total + entry.credit, 0);
  }
  if (document.type === 'payment') {
    return document.entries
      .filter((entry) => entry.accountCode === '331')
      .reduce((total, entry) => total + entry.debit, 0);
  }
  return sumEntries(document.entries).debit;
}

export function invoiceAgingBucket(ageDays: number): InvoiceAgingBucket {
  if (ageDays <= 30) return '0-30';
  if (ageDays <= 60) return '31-60';
  if (ageDays <= 90) return '61-90';
  return '90+';
}

function invoiceAgeDays(invoiceDate: string, asOf: Date): number {
  const start = Date.parse(`${invoiceDate}T00:00:00.000Z`);
  if (!Number.isFinite(start)) return 0;
  const end = Date.parse(`${asOf.toISOString().slice(0, 10)}T00:00:00.000Z`);
  return Math.max(0, Math.floor((end - start) / 86_400_000));
}

export function invoiceSettlementRows(
  data: WorkspaceData,
  asOf = new Date()
): InvoiceSettlementRow[] {
  const approvedInvoiceDocuments = new Set(
    approvedDocuments(data)
      .filter(
        (document) =>
          document.type === 'purchaseInvoice' ||
          document.type === 'salesInvoice'
      )
      .map((document) => document.id)
  );
  return data.invoices.flatMap((invoice) => {
    const sourceDocument = data.documents.find(
      (document) => document.id === invoice.documentId
    );
    if (!sourceDocument || !approvedInvoiceDocuments.has(sourceDocument.id)) {
      return [];
    }
    const grossAmount = invoice.netAmount + invoice.vatAmount;
    const settledAmount = data.documents
      .filter(
        (document) =>
          document.status === 'approved' &&
          document.settlementInvoiceId === invoice.id
      )
      .reduce(
        (total, document) => total + documentSettlementAmount(document),
        0
      );
    const outstandingAmount = Math.max(grossAmount - settledAmount, 0);
    const ageDays = invoiceAgeDays(invoice.date, asOf);
    return [
      {
        invoice,
        sourceDocument,
        partyName:
          data.parties.find((party) => party.id === invoice.partyId)?.name ??
          'Unknown party',
        grossAmount,
        settledAmount,
        outstandingAmount,
        settlementStatus:
          outstandingAmount === 0
            ? 'settled'
            : settledAmount > 0
              ? 'partiallySettled'
              : 'open',
        ageDays,
        agingBucket: invoiceAgingBucket(ageDays),
      },
    ];
  });
}

export function validateInvoiceSettlement(
  data: WorkspaceData,
  document: Pick<
    AccountingDocument,
    'type' | 'partyId' | 'entries' | 'settlementInvoiceId'
  >,
  excludeDocumentId?: string
): string[] {
  if (!document.settlementInvoiceId) return [];
  const errors: string[] = [];
  if (document.type !== 'receipt' && document.type !== 'payment') {
    errors.push('Only receipts and payments can settle invoices.');
    return errors;
  }
  const invoice = data.invoices.find(
    (candidate) => candidate.id === document.settlementInvoiceId
  );
  if (!invoice) {
    errors.push('Settlement target invoice was not found.');
    return errors;
  }
  const sourceDocument = data.documents.find(
    (candidate) => candidate.id === invoice.documentId
  );
  if (!sourceDocument || sourceDocument.status !== 'approved') {
    errors.push('Settlement targets must be approved invoice documents.');
  }
  const expectedDirection =
    document.type === 'receipt' ? 'outbound' : 'inbound';
  if (invoice.direction !== expectedDirection) {
    errors.push(
      document.type === 'receipt'
        ? 'Receipts can only settle customer sales invoices.'
        : 'Payments can only settle supplier purchase invoices.'
    );
  }
  if (!document.partyId || document.partyId !== invoice.partyId) {
    errors.push('Settlement party must match the invoice party.');
  }
  const amount = documentSettlementAmount(document);
  const settledElsewhere = data.documents
    .filter(
      (candidate) =>
        candidate.id !== excludeDocumentId &&
        candidate.status === 'approved' &&
        candidate.settlementInvoiceId === invoice.id
    )
    .reduce(
      (total, candidate) => total + documentSettlementAmount(candidate),
      0
    );
  const outstanding = invoice.netAmount + invoice.vatAmount - settledElsewhere;
  if (amount > outstanding) {
    errors.push(
      `Settlement exceeds the open invoice balance of ${formatVnd(outstanding)}.`
    );
  }
  if (document.type === 'receipt') {
    const hasReceivableCredit = document.entries.some(
      (entry) => entry.accountCode === '131' && entry.credit > 0
    );
    if (!hasReceivableCredit) {
      errors.push('Invoice receipts must credit trade receivables (131).');
    }
  }
  if (document.type === 'payment') {
    const hasPayableDebit = document.entries.some(
      (entry) => entry.accountCode === '331' && entry.debit > 0
    );
    if (!hasPayableDebit) {
      errors.push('Invoice payments must debit trade payables (331).');
    }
  }
  return [...new Set(errors)];
}

export function validateDepreciationDocument(
  data: WorkspaceData,
  document: Pick<
    AccountingDocument,
    'type' | 'date' | 'entries' | 'fixedAssetId'
  >,
  excludeDocumentId?: string
): string[] {
  if (!document.fixedAssetId) return [];
  const errors: string[] = [];
  if (document.type !== 'journal') {
    errors.push('Depreciation must be posted as a manual journal.');
    return errors;
  }
  const asset = data.fixedAssets.find(
    (candidate) => candidate.id === document.fixedAssetId
  );
  if (!asset) {
    errors.push('Depreciation target asset was not found.');
    return errors;
  }
  const expected = depreciationAmountForMonth(
    asset.cost,
    asset.usefulLifeMonths,
    asset.elapsedMonths + 1
  );
  if (expected <= 0) {
    errors.push(
      `${asset.code} does not have a positive monthly depreciation amount.`
    );
  }
  if (asset.elapsedMonths >= asset.usefulLifeMonths) {
    errors.push(`${asset.code} is already fully depreciated.`);
  }
  const period = document.date.slice(0, 7);
  const duplicate = data.documents.some(
    (candidate) =>
      candidate.id !== excludeDocumentId &&
      candidate.fixedAssetId === asset.id &&
      candidate.status !== 'cancelled' &&
      candidate.date.slice(0, 7) === period
  );
  if (duplicate) {
    errors.push(
      `${asset.code} already has a depreciation document for ${period}.`
    );
  }
  const expense = document.entries.find(
    (entry) => entry.accountCode === '642' && entry.debit > 0
  );
  const accumulated = document.entries.find(
    (entry) => entry.accountCode === '214' && entry.credit > 0
  );
  if (!expense || expense.debit !== expected) {
    errors.push(
      `Depreciation journals must debit administrative expenses (642) by ${formatVnd(expected)}.`
    );
  }
  if (!accumulated || accumulated.credit !== expected) {
    errors.push(
      `Depreciation journals must credit accumulated depreciation (214) by ${formatVnd(expected)}.`
    );
  }
  if (sumEntries(document.entries).debit !== expected) {
    errors.push(
      'Depreciation journals cannot contain additional posting amounts.'
    );
  }
  return [...new Set(errors)];
}

export function canTransitionEInvoice(
  status: EInvoiceState,
  next: EInvoiceState
): boolean {
  if (status === 'draft') return next === 'issued' || next === 'cancelled';
  if (status === 'issued') return next === 'adjusted' || next === 'cancelled';
  return false;
}

export function canTransition(
  status: DocumentStatus,
  next: DocumentStatus
): boolean {
  if (status === 'approved' || status === 'cancelled') return false;
  if (status === 'draft')
    return next === 'pendingApproval' || next === 'cancelled';
  if (status === 'pendingApproval')
    return next === 'approved' || next === 'draft' || next === 'cancelled';
  return false;
}

export function reviewWorkspace(data: WorkspaceData): string[] {
  const hints: string[] = [];
  const invalid = data.documents.filter(
    (document) =>
      document.status !== 'cancelled' &&
      validateDocument(document, data.accounts).length > 0
  );
  if (invalid.length > 0)
    hints.push(`${invalid.length} document(s) fail double-entry validation.`);
  const pending = data.documents.filter(
    (document) => document.status === 'pendingApproval'
  ).length;
  if (pending > 0)
    hints.push(`${pending} document(s) are waiting for approval.`);
  const highRisk = data.parties.filter((party) => party.riskLevel === 'high');
  if (highRisk.length > 0)
    hints.push(
      `Review high-risk counterparties: ${highRisk.map((party) => party.name).join(', ')}.`
    );
  const lowStock = data.items.filter((item) => item.onHand < item.reorderPoint);
  if (lowStock.length > 0)
    hints.push(`Low stock: ${lowStock.map((item) => item.sku).join(', ')}.`);
  const agedReceivables = invoiceSettlementRows(data).filter(
    (row) =>
      row.invoice.direction === 'outbound' &&
      row.outstandingAmount > 0 &&
      row.ageDays > 30
  );
  if (agedReceivables.length > 0)
    hints.push(
      `${agedReceivables.length} customer invoice(s) have been open for more than 30 days.`
    );
  const agedPayables = invoiceSettlementRows(data).filter(
    (row) =>
      row.invoice.direction === 'inbound' &&
      row.outstandingAmount > 0 &&
      row.ageDays > 30
  );
  if (agedPayables.length > 0)
    hints.push(
      `${agedPayables.length} supplier invoice(s) have been open for more than 30 days.`
    );
  const duplicateInvoices = new Set<string>();
  const seen = new Set<string>();
  for (const invoice of data.invoices) {
    const key = `${invoice.direction}:${invoice.number}:${invoice.partyId}`;
    if (seen.has(key)) duplicateInvoices.add(invoice.number);
    seen.add(key);
  }
  if (duplicateInvoices.size > 0)
    hints.push(
      `Possible duplicate invoice numbers: ${[...duplicateInvoices].join(', ')}.`
    );
  if (hints.length === 0) hints.push('No offline review exceptions detected.');
  return hints;
}

export function formatVnd(amount: number): string {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function isWorkspaceData(value: unknown): value is WorkspaceData {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<WorkspaceData>;
  return (
    candidate.schemaVersion === 1 &&
    Array.isArray(candidate.accounts) &&
    Array.isArray(candidate.parties) &&
    Array.isArray(candidate.documents) &&
    Array.isArray(candidate.invoices) &&
    Array.isArray(candidate.items) &&
    Array.isArray(candidate.fixedAssets)
  );
}

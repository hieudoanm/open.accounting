import type {
  Account,
  AccountingDocument,
  DocumentStatus,
  Entry,
  WorkspaceData,
} from './types';

export interface TrialBalanceRow {
  account: Account;
  debit: number;
  credit: number;
  balance: number;
}

export interface IncomeStatement {
  revenue: number;
  expenses: number;
  outputVat: number;
  profitBeforeTax: number;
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
  document: Pick<AccountingDocument, 'entries'>,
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
      balance: account.normalSide === 'debit' ? raw : -raw,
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

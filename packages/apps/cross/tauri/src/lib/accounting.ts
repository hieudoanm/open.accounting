import { TT99_ACCOUNTS } from './accounts';
import type {
  RecurringTemplate,
  DocumentAttachment,
  DocumentNote,
  Account,
  AccountingDocument,
  Party,
  PartyRole,
  BankStatementLine,
  DocumentInput,
  DocumentStatus,
  DocumentType,
  EInvoiceState,
  Entry,
  FixedAsset,
  Invoice,
  InvoiceCorrectionDirection,
  Item,
  Warehouse,
  WarehouseStock,
  WorkspaceData,
} from './types';
import { DOCUMENT_TYPE_LABELS } from './types';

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
  dueDate: string;
  overdue: boolean;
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

export interface ReportPeriod {
  from: string;
  to: string;
}

export function periodDocuments(
  data: WorkspaceData,
  period?: ReportPeriod
): AccountingDocument[] {
  const documents = approvedDocuments(data);
  if (!period) return documents;
  return documents.filter(
    (document) => document.date >= period.from && document.date <= period.to
  );
}

export function trialBalance(
  data: WorkspaceData,
  period?: ReportPeriod
): TrialBalanceRow[] {
  const totals = new Map<string, { debit: number; credit: number }>();
  const documents = period
    ? approvedDocuments(data).filter((document) => document.date <= period.to)
    : approvedDocuments(data);
  for (const document of documents) {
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

export function operationalAccountNet(
  data: WorkspaceData,
  period?: ReportPeriod
): Map<string, number> {
  const totals = new Map<string, number>();
  for (const document of periodDocuments(data, period)) {
    if (document.type === 'incomeClosing') continue;
    for (const entry of document.entries) {
      totals.set(
        entry.accountCode,
        (totals.get(entry.accountCode) ?? 0) + entry.debit - entry.credit
      );
    }
  }
  return totals;
}

export function incomeStatement(
  data: WorkspaceData,
  period?: ReportPeriod
): IncomeStatement {
  const net = operationalAccountNet(data, period);
  let revenue = 0;
  let expenses = 0;
  for (const account of data.accounts) {
    const value = net.get(account.code) ?? 0;
    if (account.category === 'revenue') revenue += -value;
    if (account.category === 'expense') expenses += value;
  }
  const outputVat = -(net.get('3331') ?? 0) + 0;
  return {
    revenue: revenue + 0,
    expenses: expenses + 0,
    outputVat,
    profitBeforeTax: revenue - expenses + 0,
  };
}

export interface BalanceSheetSection {
  code: string;
  name: string;
  amount: number;
}

export interface BalanceSheet {
  assets: BalanceSheetSection[];
  totalAssets: number;
  liabilities: BalanceSheetSection[];
  totalLiabilities: number;
  equity: BalanceSheetSection[];
  currentEarnings: number;
  totalEquity: number;
  totalLiabilitiesAndEquity: number;
  balanced: boolean;
}

export function balanceSheet(data: WorkspaceData): BalanceSheet {
  const rawNet = new Map<string, number>();
  for (const document of approvedDocuments(data)) {
    for (const entry of document.entries) {
      rawNet.set(
        entry.accountCode,
        (rawNet.get(entry.accountCode) ?? 0) + entry.debit - entry.credit
      );
    }
  }
  const section = (account: Account, sign: 1 | -1): BalanceSheetSection => ({
    code: account.code,
    name: account.name,
    amount: sign * (rawNet.get(account.code) ?? 0),
  });
  const assets = data.accounts
    .filter((account) => account.category === 'asset')
    .map((account) => section(account, 1))
    .filter((row) => row.amount !== 0);
  const liabilities = data.accounts
    .filter((account) => account.category === 'liability')
    .map((account) => section(account, -1))
    .filter((row) => row.amount !== 0);
  const equity = data.accounts
    .filter((account) => account.category === 'equity')
    .map((account) => section(account, -1))
    .filter((row) => row.amount !== 0);
  const unclosed = data.accounts
    .filter(
      (account) =>
        account.category === 'revenue' || account.category === 'expense'
    )
    .reduce((total, account) => total + (rawNet.get(account.code) ?? 0), 0);
  const currentEarnings = -unclosed + 0;
  const totalAssets = assets.reduce((total, row) => total + row.amount, 0);
  const totalLiabilities = liabilities.reduce(
    (total, row) => total + row.amount,
    0
  );
  const totalEquity =
    equity.reduce((total, row) => total + row.amount, 0) + currentEarnings;
  return {
    assets,
    totalAssets,
    liabilities,
    totalLiabilities,
    equity,
    currentEarnings,
    totalEquity,
    totalLiabilitiesAndEquity: totalLiabilities + totalEquity,
    balanced: totalAssets === totalLiabilities + totalEquity,
  };
}

export interface MonthlyIncomePoint {
  month: string;
  revenue: number;
  expenses: number;
  profitBeforeTax: number;
}

export function monthlyIncomeTrend(
  data: WorkspaceData,
  monthCount = 6
): MonthlyIncomePoint[] {
  const documents = approvedDocuments(data);
  if (documents.length === 0) return [];
  const latest = documents
    .map((document) => document.date)
    .sort()
    .at(-1)!
    .slice(0, 7);
  const [latestYear, latestMonth] = latest.split('-').map(Number);
  const points: MonthlyIncomePoint[] = [];
  for (let offset = monthCount - 1; offset >= 0; offset -= 1) {
    const date = new Date(Date.UTC(latestYear, latestMonth - 1 - offset, 1));
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth() + 1;
    const key = `${year}-${String(month).padStart(2, '0')}`;
    const lastDay = new Date(Date.UTC(year, month, 0))
      .toISOString()
      .slice(0, 10);
    const statement = incomeStatement(data, {
      from: `${key}-01`,
      to: lastDay,
    });
    points.push({
      month: key,
      revenue: statement.revenue,
      expenses: statement.expenses,
      profitBeforeTax: statement.profitBeforeTax,
    });
  }
  return points;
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

export interface CashFlowForecastMonth {
  month: string;
  expectedInflow: number;
  expectedOutflow: number;
  net: number;
  projectedBalance: number;
}

/**
 * Heuristic cash projection: open invoice balances are expected in their
 * due-date month (overdue amounts immediately), and recurring templates
 * repeat monthly on their due dates. This is a planning aid, not a ledger
 * fact.
 */
export function cashFlowForecast(
  data: WorkspaceData,
  monthCount = 4,
  asOf = new Date()
): CashFlowForecastMonth[] {
  const today = asOf.toISOString().slice(0, 10);
  const currentMonth = today.slice(0, 7);
  const monthKeys: string[] = [];
  const [year, month] = currentMonth.split('-').map(Number);
  for (let index = 0; index < monthCount; index += 1) {
    const date = new Date(Date.UTC(year, month - 1 + index, 1));
    monthKeys.push(
      `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`
    );
  }

  const inflows = new Map<string, number>(monthKeys.map((key) => [key, 0]));
  const outflows = new Map<string, number>(monthKeys.map((key) => [key, 0]));
  const add = (map: Map<string, number>, offset: number, amount: number) => {
    if (offset >= monthKeys.length) return;
    const key = monthKeys[Math.max(offset, 0)];
    map.set(key, (map.get(key) ?? 0) + amount);
  };

  for (const row of invoiceSettlementRows(data, asOf)) {
    if (row.outstandingAmount <= 0) continue;
    const dueMonth = row.dueDate.slice(0, 7);
    let offset = monthKeys.indexOf(dueMonth);
    if (offset === -1) {
      // Overdue amounts are expected immediately; dues beyond the horizon
      // fall outside the projection.
      offset = dueMonth < currentMonth ? 0 : monthKeys.length;
    }
    if (row.invoice.direction === 'outbound') {
      add(inflows, offset, row.outstandingAmount);
    } else {
      add(outflows, offset, row.outstandingAmount);
    }
  }

  for (const template of data.recurringTemplates) {
    let date = template.nextDate;
    for (const key of monthKeys) {
      while (date.slice(0, 7) < key) {
        date = advanceRecurringDate(date);
      }
      if (date.slice(0, 7) === key) {
        const cashAccounts = new Set(['111', '112']);
        const cashIn = cashAccounts.has(template.debitAccount);
        const cashOut = cashAccounts.has(template.creditAccount);
        const target = cashOut && !cashIn ? outflows : cashIn ? inflows : null;
        target?.set(key, (target.get(key) ?? 0) + template.amount);
      }
    }
  }

  let balance = cashPosition(data).total;
  return monthKeys.map((key) => {
    const expectedInflow = inflows.get(key) ?? 0;
    const expectedOutflow = outflows.get(key) ?? 0;
    const net = expectedInflow - expectedOutflow;
    balance += net;
    return {
      month: key,
      expectedInflow: expectedInflow + 0,
      expectedOutflow: expectedOutflow + 0,
      net: net + 0,
      projectedBalance: balance + 0,
    };
  });
}

export function inventoryValue(data: WorkspaceData): number {
  return data.items.reduce(
    (total, item) => total + item.onHand * item.unitCost,
    0
  );
}

export interface ReorderSuggestion {
  item: Item;
  shortfall: number;
  suggestedQuantity: number;
}

export function reorderSuggestions(data: WorkspaceData): ReorderSuggestion[] {
  return data.items
    .filter((item) => item.onHand < item.reorderPoint)
    .map((item) => ({
      item,
      shortfall: item.reorderPoint - item.onHand,
      suggestedQuantity: item.reorderPoint - item.onHand,
    }))
    .sort((a, b) => b.shortfall - a.shortfall);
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

export interface InventoryValuationRow {
  item: Item;
  quantities: Array<{ warehouseId: string; onHand: number }>;
  totalQuantity: number;
  unitCost: number;
  totalValue: number;
}

export interface InventoryValuationReport {
  rows: InventoryValuationRow[];
  warehouseTotals: Array<{ warehouseId: string; value: number }>;
  totalValue: number;
}

export function inventoryValuationReport(
  data: WorkspaceData
): InventoryValuationReport {
  const rows: InventoryValuationRow[] = data.items.map((item) => {
    const quantities = data.warehouses.map((warehouse) => ({
      warehouseId: warehouse.id,
      onHand: warehouseStockQuantity(data, item.sku, warehouse.id),
    }));
    const totalQuantity = quantities.reduce(
      (total, entry) => total + entry.onHand,
      0
    );
    return {
      item,
      quantities,
      totalQuantity,
      unitCost: item.unitCost,
      totalValue: totalQuantity * item.unitCost + 0,
    };
  });
  const warehouseTotals = data.warehouses.map((warehouse) => ({
    warehouseId: warehouse.id,
    value:
      rows.reduce((total, row) => {
        const entry = row.quantities.find(
          (candidate) => candidate.warehouseId === warehouse.id
        );
        return total + (entry?.onHand ?? 0) * row.unitCost;
      }, 0) + 0,
  }));
  return {
    rows,
    warehouseTotals,
    totalValue: rows.reduce((total, row) => total + row.totalValue, 0) + 0,
  };
}

export interface StockCardRow {
  documentId: string;
  documentNumber: string;
  documentType: DocumentType;
  date: string;
  description: string;
  quantityIn: number;
  quantityOut: number;
  balance: number;
}

export interface StockCard {
  item: Item;
  warehouseId?: string;
  openingQuantity: number;
  rows: StockCardRow[];
  closingQuantity: number;
}

function documentStockEffect(
  document: AccountingDocument,
  warehouseId?: string
): { quantityIn: number; quantityOut: number } | null {
  const quantity = document.quantity ?? 0;
  if (quantity <= 0) return null;
  const isSourceWarehouse =
    !warehouseId ||
    document.warehouseId === warehouseId ||
    (!document.warehouseId && warehouseId === undefined);
  const isTargetWarehouse =
    warehouseId !== undefined && document.transferWarehouseId === warehouseId;
  switch (document.type) {
    case 'purchaseInvoice':
      return isSourceWarehouse
        ? { quantityIn: quantity, quantityOut: 0 }
        : null;
    case 'salesInvoice':
      return isSourceWarehouse
        ? { quantityIn: 0, quantityOut: quantity }
        : null;
    case 'inventoryAdjustment':
      if (!isSourceWarehouse) return null;
      return document.adjustmentDirection === 'increase'
        ? { quantityIn: quantity, quantityOut: 0 }
        : { quantityIn: 0, quantityOut: quantity };
    case 'inventoryTransfer': {
      const quantityOut = isSourceWarehouse ? quantity : 0;
      const quantityIn = isTargetWarehouse ? quantity : 0;
      if (!warehouseId) {
        return { quantityIn: 0, quantityOut: 0 };
      }
      if (quantityIn === 0 && quantityOut === 0) return null;
      return { quantityIn, quantityOut };
    }
    default:
      return null;
  }
}

/**
 * Chronological stock card (the kho) for one item. Opening quantity is
 * derived retroactively as the current register quantity minus net approved
 * movements, which is exact because movements only apply at approval.
 */
export function itemStockCard(
  data: WorkspaceData,
  itemSku: string,
  warehouseId?: string
): StockCard | null {
  const item = data.items.find((candidate) => candidate.sku === itemSku);
  if (!item) return null;
  const scoped = approvedDocuments(data)
    .filter((document) => document.itemSku === itemSku)
    .sort((left, right) => {
      const byDate = left.date.localeCompare(right.date);
      if (byDate !== 0) return byDate;
      return left.createdAt.localeCompare(right.createdAt);
    });
  const effects = scoped
    .map((document) => ({
      document,
      effect: documentStockEffect(document, warehouseId),
    }))
    .filter(
      (
        entry
      ): entry is {
        document: AccountingDocument;
        effect: { quantityIn: number; quantityOut: number };
      } => entry.effect !== null
    );
  const netMovement = effects.reduce(
    (total, entry) =>
      total + entry.effect.quantityIn - entry.effect.quantityOut,
    0
  );
  const closingQuantity = warehouseId
    ? warehouseStockQuantity(data, itemSku, warehouseId)
    : item.onHand;
  const openingQuantity = closingQuantity - netMovement;
  const rows: StockCardRow[] = [];
  let balance = openingQuantity;
  for (const { document, effect } of effects) {
    balance += effect.quantityIn - effect.quantityOut;
    rows.push({
      documentId: document.id,
      documentNumber: document.number,
      documentType: document.type,
      date: document.date,
      description: document.description,
      quantityIn: effect.quantityIn,
      quantityOut: effect.quantityOut,
      balance,
    });
  }
  return {
    item,
    warehouseId,
    openingQuantity: openingQuantity + 0,
    rows,
    closingQuantity: closingQuantity + 0,
  };
}

export function warehouseStockQuantity(
  data: WorkspaceData,
  itemSku: string,
  warehouseId: string
): number {
  const stock = data.warehouseStocks.find(
    (candidate) =>
      candidate.itemSku === itemSku && candidate.warehouseId === warehouseId
  );
  if (stock) return stock.onHand;
  const hasAnyStockRow = data.warehouseStocks.some(
    (candidate) => candidate.itemSku === itemSku
  );
  if (!hasAnyStockRow && data.warehouses[0]?.id === warehouseId) {
    return data.items.find((item) => item.sku === itemSku)?.onHand ?? 0;
  }
  return 0;
}

export function warehouseStockSummary(
  data: WorkspaceData,
  itemSku: string
): Array<{ warehouse: Warehouse; onHand: number }> {
  return data.warehouses.map((warehouse) => ({
    warehouse,
    onHand: warehouseStockQuantity(data, itemSku, warehouse.id),
  }));
}

function upsertWarehouseStock(
  stocks: WarehouseStock[],
  warehouseId: string,
  itemSku: string,
  onHand: number
): WarehouseStock[] {
  const exists = stocks.some(
    (candidate) =>
      candidate.warehouseId === warehouseId && candidate.itemSku === itemSku
  );
  if (!exists) return [...stocks, { warehouseId, itemSku, onHand }];
  return stocks.map((candidate) =>
    candidate.warehouseId === warehouseId && candidate.itemSku === itemSku
      ? { ...candidate, onHand }
      : candidate
  );
}

export function applyInventoryMovement(
  data: WorkspaceData,
  document: AccountingDocument
): Pick<WorkspaceData, 'items' | 'warehouseStocks'> {
  if (!document.itemSku) {
    return { items: data.items, warehouseStocks: data.warehouseStocks };
  }
  const quantity = document.quantity ?? 0;
  const item = data.items.find(
    (candidate) => candidate.sku === document.itemSku
  );
  if (!item) throw new Error(`Unknown inventory item ${document.itemSku}.`);
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new Error('Inventory movement quantity must be a positive integer.');
  }
  const warehouseId = document.warehouseId ?? data.warehouses[0]?.id;
  const warehouse = data.warehouses.find(
    (candidate) => candidate.id === warehouseId
  );
  if (!warehouse) throw new Error('Inventory movements require a warehouse.');
  if (document.type === 'inventoryTransfer') {
    const targetWarehouse = data.warehouses.find(
      (candidate) => candidate.id === document.transferWarehouseId
    );
    if (!targetWarehouse) {
      throw new Error('Inventory transfers require a target warehouse.');
    }
    if (targetWarehouse.id === warehouse.id) {
      throw new Error('Inventory transfer warehouses must be different.');
    }
    const sourceOnHand = warehouseStockQuantity(data, item.sku, warehouse.id);
    if (sourceOnHand < quantity) {
      throw new Error(
        `${item.sku} has only ${sourceOnHand} ${item.unit}(s) on hand at ${warehouse.name}.`
      );
    }
    const targetOnHand = warehouseStockQuantity(
      data,
      item.sku,
      targetWarehouse.id
    );
    const warehouseStocks = upsertWarehouseStock(
      upsertWarehouseStock(
        data.warehouseStocks,
        warehouse.id,
        item.sku,
        sourceOnHand - quantity
      ),
      targetWarehouse.id,
      item.sku,
      targetOnHand + quantity
    );
    return { items: data.items, warehouseStocks };
  }
  let direction: 'increase' | 'decrease' | undefined;
  if (document.type === 'purchaseInvoice') direction = 'increase';
  else if (document.type === 'salesInvoice') direction = 'decrease';
  else if (document.type === 'inventoryAdjustment') {
    direction = document.adjustmentDirection;
  } else if (isInvoiceCorrectionDocument(document)) {
    const invoice = data.invoices.find(
      (candidate) => candidate.id === document.correctedInvoiceId
    );
    if (!invoice) {
      throw new Error(
        'Inventory invoice corrections require a source invoice.'
      );
    }
    const reversing =
      document.type === 'invoiceCancellation' ||
      document.correctionDirection === 'decrease';
    direction =
      invoice.direction === 'inbound'
        ? reversing
          ? 'decrease'
          : 'increase'
        : reversing
          ? 'increase'
          : 'decrease';
  }
  if (!direction) {
    throw new Error(
      'Inventory movements require a supported invoice, correction, adjustment or transfer document.'
    );
  }
  const warehouseOnHand = warehouseStockQuantity(data, item.sku, warehouse.id);
  if (direction === 'decrease' && warehouseOnHand < quantity) {
    throw new Error(
      `${item.sku} has only ${warehouseOnHand} ${item.unit}(s) on hand at ${warehouse.name}.`
    );
  }
  const delta = direction === 'increase' ? quantity : -quantity;
  const warehouseStocks = upsertWarehouseStock(
    data.warehouseStocks,
    warehouse.id,
    item.sku,
    warehouseOnHand + delta
  );
  const nextOnHand = item.onHand + delta;
  const inventoryPostingAmount = document.entries
    .filter((entry) => entry.accountCode === '156')
    .reduce(
      (total, entry) =>
        total + (direction === 'increase' ? entry.debit : entry.credit),
      0
    );
  const nextInventoryValue =
    item.onHand * item.unitCost +
    (direction === 'increase'
      ? inventoryPostingAmount
      : -inventoryPostingAmount);
  if (nextInventoryValue < 0) {
    throw new Error(`${item.sku} inventory value cannot become negative.`);
  }
  const nextUnitCost =
    nextOnHand === 0
      ? item.unitCost
      : Math.round(nextInventoryValue / nextOnHand);
  return {
    warehouseStocks,
    items: data.items.map((candidate) =>
      candidate.sku === item.sku
        ? { ...candidate, onHand: nextOnHand, unitCost: nextUnitCost }
        : candidate
    ),
  };
}

export function validateInventoryAdjustment(
  data: WorkspaceData,
  document: Pick<
    AccountingDocument,
    | 'type'
    | 'entries'
    | 'itemSku'
    | 'quantity'
    | 'warehouseId'
    | 'adjustmentDirection'
  >
): string[] {
  if (document.type !== 'inventoryAdjustment') return [];
  const errors: string[] = [];
  const item = data.items.find(
    (candidate) => candidate.sku === document.itemSku
  );
  if (!item) errors.push('Inventory adjustments require a valid item.');
  const warehouse = data.warehouses.find(
    (candidate) => candidate.id === document.warehouseId
  );
  if (!warehouse) errors.push('Inventory adjustments require a warehouse.');
  if (
    document.adjustmentDirection !== 'increase' &&
    document.adjustmentDirection !== 'decrease'
  ) {
    errors.push('Choose whether the adjustment increases or decreases stock.');
  }
  if (!Number.isInteger(document.quantity) || (document.quantity ?? 0) <= 0) {
    errors.push('Inventory adjustments need a positive integer quantity.');
  }
  if (!item || !warehouse || !document.adjustmentDirection) {
    return [...new Set(errors)];
  }
  const quantity = document.quantity ?? 0;
  const expected = quantity * item.unitCost;
  const inventoryAccount = document.entries.find(
    (entry) => entry.accountCode === '156'
  );
  const expenseAccount = document.entries.find(
    (entry) => entry.accountCode === '642'
  );
  const inventoryValid =
    document.adjustmentDirection === 'increase'
      ? inventoryAccount?.debit === expected && inventoryAccount.credit === 0
      : inventoryAccount?.credit === expected && inventoryAccount.debit === 0;
  const expenseValid =
    document.adjustmentDirection === 'increase'
      ? expenseAccount?.credit === expected && expenseAccount.debit === 0
      : expenseAccount?.debit === expected && expenseAccount.credit === 0;
  if (!inventoryValid) {
    errors.push(
      `Inventory adjustment must post inventory (156) at ${formatVnd(expected)}.`
    );
  }
  if (!expenseValid) {
    errors.push(
      `Inventory adjustment must post the adjustment expense (642) at ${formatVnd(expected)}.`
    );
  }
  if (sumEntries(document.entries).debit !== expected) {
    errors.push('Inventory adjustments cannot contain extra posting amounts.');
  }
  if (
    document.adjustmentDirection === 'decrease' &&
    warehouseStockQuantity(data, item.sku, warehouse.id) < quantity
  ) {
    errors.push(`${item.sku} does not have enough stock at ${warehouse.name}.`);
  }
  return [...new Set(errors)];
}

export function validateInventoryTransfer(
  data: WorkspaceData,
  document: Pick<
    AccountingDocument,
    | 'type'
    | 'entries'
    | 'itemSku'
    | 'quantity'
    | 'warehouseId'
    | 'transferWarehouseId'
  >
): string[] {
  if (document.type !== 'inventoryTransfer') return [];
  const errors: string[] = [];
  const item = data.items.find(
    (candidate) => candidate.sku === document.itemSku
  );
  if (!item) errors.push('Inventory transfers require a valid item.');
  const sourceWarehouse = data.warehouses.find(
    (candidate) => candidate.id === document.warehouseId
  );
  const targetWarehouse = data.warehouses.find(
    (candidate) => candidate.id === document.transferWarehouseId
  );
  if (!sourceWarehouse)
    errors.push('Inventory transfers require a source warehouse.');
  if (!targetWarehouse)
    errors.push('Inventory transfers require a target warehouse.');
  if (
    sourceWarehouse &&
    targetWarehouse &&
    sourceWarehouse.id === targetWarehouse.id
  ) {
    errors.push('Inventory transfer warehouses must be different.');
  }
  if (!Number.isInteger(document.quantity) || (document.quantity ?? 0) <= 0) {
    errors.push('Inventory transfers need a positive integer quantity.');
  }
  if (!item || !sourceWarehouse || !targetWarehouse) {
    return [...new Set(errors)];
  }
  const quantity = document.quantity ?? 0;
  const expected = quantity * item.unitCost;
  const nonInventoryEntry = document.entries.some(
    (entry) => entry.accountCode !== '156'
  );
  const inventoryDebit = document.entries
    .filter((entry) => entry.accountCode === '156')
    .reduce((total, entry) => total + entry.debit, 0);
  const inventoryCredit = document.entries
    .filter((entry) => entry.accountCode === '156')
    .reduce((total, entry) => total + entry.credit, 0);
  if (nonInventoryEntry) {
    errors.push(
      'Inventory transfers can only contain inventory (156) postings.'
    );
  }
  if (inventoryDebit !== expected || inventoryCredit !== expected) {
    errors.push(
      `Inventory transfers must debit and credit inventory (156) at ${formatVnd(expected)}.`
    );
  }
  if (sumEntries(document.entries).debit !== expected) {
    errors.push('Inventory transfers cannot contain extra posting amounts.');
  }
  if (warehouseStockQuantity(data, item.sku, sourceWarehouse.id) < quantity) {
    errors.push(
      `${item.sku} does not have enough stock at ${sourceWarehouse.name}.`
    );
  }
  return [...new Set(errors)];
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
      if (isInvoiceCorrectionDocument(document)) {
        const correction = signedInvoiceCorrectionAmounts(data, document);
        if (correction?.direction === 'outbound') {
          summary.outputVat += correction.vat;
          summary.netOutput += correction.net;
        }
        if (correction?.direction === 'inbound') {
          summary.inputVat += correction.vat;
          summary.netInput += correction.net;
        }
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

export interface BankReconciliationRow {
  line: BankStatementLine;
  matchedDocument?: AccountingDocument;
  suggestedDocument?: AccountingDocument;
}

export interface BankReconciliationSummary {
  matchedLines: number;
  unmatchedLines: number;
  ignoredLines: number;
  unmatchedDocuments: number;
  statementNet: number;
  ledgerNet: number;
}

export function documentCashDelta(
  document: Pick<AccountingDocument, 'entries'>
): number {
  return document.entries
    .filter(
      (entry) => entry.accountCode === '111' || entry.accountCode === '112'
    )
    .reduce((total, entry) => total + entry.debit - entry.credit, 0);
}

function cashMovementDocuments(data: WorkspaceData): AccountingDocument[] {
  return approvedDocuments(data).filter(
    (document) => documentCashDelta(document) !== 0
  );
}

function dateDistanceDays(left: string, right: string): number {
  const start = Date.parse(`${left}T00:00:00.000Z`);
  const end = Date.parse(`${right}T00:00:00.000Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 999;
  return Math.abs(Math.floor((end - start) / 86_400_000));
}

export type BankStatementLineInput = Pick<
  BankStatementLine,
  'date' | 'reference' | 'description' | 'amount'
>;

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  const pushField = () => {
    row.push(field.trim());
    field = '';
  };
  const pushRow = () => {
    pushField();
    if (row.some((value) => value.length > 0)) rows.push(row);
    row = [];
  };
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (inQuotes) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += character;
      }
      continue;
    }
    if (character === '"' && field.trim().length === 0) {
      inQuotes = true;
      field = '';
    } else if (character === ',') {
      pushField();
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && text[index + 1] === '\n') index += 1;
      pushRow();
    } else {
      field += character;
    }
  }
  if (field.length > 0 || row.length > 0) pushRow();
  return rows;
}

export function parseBankStatementCsv(text: string): {
  lines: BankStatementLineInput[];
  errors: string[];
} {
  const rows = parseCsvRows(text);
  const errors: string[] = [];
  if (rows.length === 0) {
    return { lines: [], errors: ['The CSV file is empty.'] };
  }
  const headers = rows[0].map((header) =>
    header
      .replace(/^\uFEFF/, '')
      .trim()
      .toLowerCase()
      .replace(/[\s_-]+/g, '')
  );
  const column = (name: string) => headers.indexOf(name);
  const indexes = {
    date: column('date'),
    reference: column('reference'),
    description: column('description'),
    amount: column('amount'),
  };
  const missing = Object.entries(indexes)
    .filter(([, index]) => index < 0)
    .map(([name]) => name);
  if (missing.length > 0) {
    return {
      lines: [],
      errors: [
        `The CSV header must include date, reference, description and amount columns; missing ${missing.join(', ')}.`,
      ],
    };
  }
  if (rows.length === 1) {
    return {
      lines: [],
      errors: ['The CSV file does not contain any statement lines.'],
    };
  }
  const lines: BankStatementLineInput[] = [];
  rows.slice(1).forEach((row, rowIndex) => {
    const lineNumber = rowIndex + 2;
    if (row.length !== headers.length) {
      errors.push(
        `CSV row ${lineNumber} has ${row.length} column(s); expected ${headers.length}.`
      );
    }
    const value = (index: number) => row[index]?.trim() ?? '';
    const amountText = value(indexes.amount).replace(/[\s_]/g, '');
    const amount = /^[-+]?\d+$/.test(amountText)
      ? Number.parseInt(amountText, 10)
      : Number.NaN;
    lines.push({
      date: value(indexes.date),
      reference: value(indexes.reference),
      description: value(indexes.description),
      amount,
    });
  });
  return { lines, errors };
}

export function validateBankStatementLineInput(
  data: WorkspaceData,
  input: BankStatementLineInput
): string[] {
  const errors: string[] = [];
  if (!input.date) {
    errors.push('Bank statement lines require a date.');
  } else if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    errors.push('Bank statement dates must use YYYY-MM-DD format.');
  }
  if (!input.reference.trim())
    errors.push('Bank statement lines require a reference.');
  if (!input.description.trim())
    errors.push('Bank statement lines require a description.');
  if (!Number.isInteger(input.amount) || input.amount === 0) {
    errors.push('Bank statement amounts must be non-zero integer đồng.');
  }
  if (
    data.bankStatementLines.some(
      (line) =>
        line.reference.trim().toLowerCase() ===
        input.reference.trim().toLowerCase()
    )
  ) {
    errors.push(`Statement reference ${input.reference} already exists.`);
  }
  return [...new Set(errors)];
}

export function validateBankStatementLineBatch(
  data: WorkspaceData,
  inputs: BankStatementLineInput[]
): string[] {
  const errors: string[] = [];
  const seenReferences = new Set<string>();
  inputs.forEach((input, index) => {
    const row = index + 2;
    const referenceKey = input.reference.trim().toLowerCase();
    if (referenceKey) {
      if (seenReferences.has(referenceKey)) {
        errors.push(
          `CSV row ${row}: statement reference ${input.reference} is duplicated in the file.`
        );
      }
      seenReferences.add(referenceKey);
    }
    for (const error of validateBankStatementLineInput(data, input)) {
      errors.push(`CSV row ${row}: ${error}`);
    }
  });
  return [...new Set(errors)];
}

export function bankStatementLineMatchesDocument(
  line: Pick<BankStatementLine, 'amount'>,
  document: Pick<AccountingDocument, 'entries'>
): boolean {
  const delta = documentCashDelta(document);
  return (
    delta !== 0 &&
    Math.abs(delta) === Math.abs(line.amount) &&
    Math.sign(delta) === Math.sign(line.amount)
  );
}

function bankStatementMatchScore(
  line: BankStatementLine,
  document: AccountingDocument
): number {
  if (!bankStatementLineMatchesDocument(line, document)) return -1;
  const normalize = (value: string) =>
    value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const documentNumber = normalize(document.number);
  const referenceHit =
    documentNumber.length > 0 &&
    (normalize(line.reference).includes(documentNumber) ||
      normalize(line.description).includes(documentNumber));
  const distance = dateDistanceDays(line.date, document.date);
  if (!referenceHit && distance > 30) return -1;
  return (referenceHit ? 100 : 0) + Math.max(0, 30 - distance);
}

export function bankStatementMatchSuggestions(
  data: WorkspaceData
): Map<string, string> {
  const matchedDocumentIds = new Set(
    data.bankStatementLines
      .filter((line) => line.status === 'matched' && line.documentId)
      .map((line) => line.documentId as string)
  );
  const availableDocuments = cashMovementDocuments(data).filter(
    (document) => !matchedDocumentIds.has(document.id)
  );
  const suggestions = new Map<string, string>();
  const used = new Set<string>();
  const lines = data.bankStatementLines
    .filter((line) => line.status === 'unmatched')
    .sort((a, b) => a.date.localeCompare(b.date));
  for (const line of lines) {
    const candidates = availableDocuments
      .filter((document) => !used.has(document.id))
      .map((document) => ({
        document,
        score: bankStatementMatchScore(line, document),
      }))
      .filter((candidate) => candidate.score >= 0)
      .sort((a, b) => b.score - a.score);
    const best = candidates[0];
    if (best) {
      suggestions.set(line.id, best.document.id);
      used.add(best.document.id);
    }
  }
  return suggestions;
}

export function validateBankStatementMatch(
  data: WorkspaceData,
  lineId: string,
  documentId: string
): string[] {
  const errors: string[] = [];
  const line = data.bankStatementLines.find(
    (candidate) => candidate.id === lineId
  );
  if (!line) return ['Bank statement line was not found.'];
  const document = data.documents.find(
    (candidate) => candidate.id === documentId
  );
  if (!document) return ['Cash document was not found.'];
  if (document.status !== 'approved') {
    errors.push('Only approved cash documents can be reconciled.');
  }
  if (!bankStatementLineMatchesDocument(line, document)) {
    errors.push(
      'The statement line and document must have the same signed cash amount.'
    );
  }
  const conflictingLine = data.bankStatementLines.find(
    (candidate) =>
      candidate.id !== lineId &&
      candidate.status === 'matched' &&
      candidate.documentId === documentId
  );
  if (conflictingLine) {
    errors.push(
      `${document.number} is already matched to ${conflictingLine.reference}.`
    );
  }
  return [...new Set(errors)];
}

export function bankReconciliationRows(
  data: WorkspaceData
): BankReconciliationRow[] {
  const suggestions = bankStatementMatchSuggestions(data);
  return [...data.bankStatementLines]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((line) => ({
      line,
      matchedDocument: data.documents.find(
        (document) => document.id === line.documentId
      ),
      suggestedDocument: data.documents.find(
        (document) => document.id === suggestions.get(line.id)
      ),
    }));
}

export function unmatchedCashMovementDocuments(
  data: WorkspaceData
): AccountingDocument[] {
  const matchedDocumentIds = new Set(
    data.bankStatementLines
      .filter((line) => line.status === 'matched' && line.documentId)
      .map((line) => line.documentId as string)
  );
  return cashMovementDocuments(data).filter(
    (document) => !matchedDocumentIds.has(document.id)
  );
}

export function bankReconciliationSummary(
  data: WorkspaceData
): BankReconciliationSummary {
  return {
    matchedLines: data.bankStatementLines.filter(
      (line) => line.status === 'matched'
    ).length,
    unmatchedLines: data.bankStatementLines.filter(
      (line) => line.status === 'unmatched'
    ).length,
    ignoredLines: data.bankStatementLines.filter(
      (line) => line.status === 'ignored'
    ).length,
    unmatchedDocuments: unmatchedCashMovementDocuments(data).length,
    statementNet: data.bankStatementLines
      .filter((line) => line.status !== 'ignored')
      .reduce((total, line) => total + line.amount, 0),
    ledgerNet: cashMovementDocuments(data).reduce(
      (total, document) => total + documentCashDelta(document),
      0
    ),
  };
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

export function isInvoiceCorrectionDocument(
  document: Pick<AccountingDocument, 'type'>
): boolean {
  return (
    document.type === 'invoiceAdjustment' ||
    document.type === 'invoiceCancellation'
  );
}

export interface InvoiceCorrectionInput {
  invoiceId: string;
  kind: 'adjustment' | 'cancellation';
  number: string;
  date: string;
  description: string;
  correctionDirection?: InvoiceCorrectionDirection;
  grossAmount?: number;
  quantity?: number;
}

interface InvoicePostingShape {
  sourceDocument: AccountingDocument;
  controlAccount: string;
  netAccount: string;
  vatAccount: '3331' | '33311';
  stock?: {
    itemSku: string;
    warehouseId?: string;
    quantity: number;
    unitCost: number;
    costAmount: number;
  };
}

function invoicePostingShape(
  data: WorkspaceData,
  invoice: Invoice
): { shape?: InvoicePostingShape; errors: string[] } {
  const errors: string[] = [];
  const sourceDocument = data.documents.find(
    (document) => document.id === invoice.documentId
  );
  if (!sourceDocument) {
    return { errors: ['Corrected invoice source document was not found.'] };
  }
  if (sourceDocument.status !== 'approved') {
    errors.push('Corrected invoice source documents must be approved.');
  }
  const expectedType =
    invoice.direction === 'outbound' ? 'salesInvoice' : 'purchaseInvoice';
  if (sourceDocument.type !== expectedType) {
    errors.push(
      'Corrected invoice direction does not match its source document.'
    );
  }
  if (errors.length > 0) return { errors };

  const grossAmount = invoice.netAmount + invoice.vatAmount;
  const controlAccount = invoice.direction === 'outbound' ? '131' : '331';
  const vatAccount = invoice.direction === 'outbound' ? '3331' : '33311';
  const activeEntries = sourceDocument.entries.filter(
    (entry) => entry.debit + entry.credit > 0
  );
  const isControl = (entry: Entry) => {
    if (entry.accountCode !== controlAccount) return false;
    return invoice.direction === 'outbound'
      ? entry.debit === grossAmount && entry.credit === 0
      : entry.credit === grossAmount && entry.debit === 0;
  };
  const isVat = (entry: Entry) => {
    if (entry.accountCode !== vatAccount) return false;
    return invoice.direction === 'outbound'
      ? entry.credit === invoice.vatAmount && entry.debit === 0
      : entry.debit === invoice.vatAmount && entry.credit === 0;
  };
  const isOutboundCogs = (entry: Entry) =>
    invoice.direction === 'outbound' &&
    entry.accountCode === '632' &&
    entry.debit > 0 &&
    entry.credit === 0;
  const isOutboundInventoryCost = (entry: Entry) =>
    invoice.direction === 'outbound' &&
    entry.accountCode === '156' &&
    entry.credit > 0 &&
    entry.debit === 0;
  const controlEntries = activeEntries.filter(isControl);
  const vatEntries = activeEntries.filter(isVat);
  const cogsEntries = activeEntries.filter(isOutboundCogs);
  const inventoryCostEntries = activeEntries.filter(isOutboundInventoryCost);
  const netEntries = activeEntries.filter(
    (entry) =>
      !isControl(entry) &&
      !isVat(entry) &&
      !isOutboundCogs(entry) &&
      !isOutboundInventoryCost(entry)
  );
  const netEntryAmount = (entry: Entry) =>
    invoice.direction === 'outbound' ? entry.credit : entry.debit;
  const stockEntryCount = sourceDocument.itemSku
    ? cogsEntries.length + inventoryCostEntries.length
    : 0;
  if (
    controlEntries.length !== 1 ||
    netEntries.length !== 1 ||
    netEntryAmount(netEntries[0]) !== invoice.netAmount ||
    (invoice.vatAmount > 0 && vatEntries.length !== 1) ||
    (invoice.vatAmount === 0 && vatEntries.length !== 0) ||
    activeEntries.length !==
      controlEntries.length +
        netEntries.length +
        vatEntries.length +
        stockEntryCount
  ) {
    errors.push(
      `Invoice ${invoice.number} does not have a supported standard VAT posting shape.`
    );
    return { errors };
  }
  const netEntry = netEntries[0];
  const validNetDirection =
    invoice.direction === 'outbound'
      ? netEntry.credit === invoice.netAmount && netEntry.debit === 0
      : netEntry.debit === invoice.netAmount && netEntry.credit === 0;
  if (!validNetDirection) {
    errors.push(
      `Invoice ${invoice.number} does not have a supported standard VAT posting shape.`
    );
    return { errors };
  }

  let stock: InvoicePostingShape['stock'];
  if (sourceDocument.itemSku) {
    const quantity = sourceDocument.quantity ?? 0;
    const itemExists = data.items.some(
      (item) => item.sku === sourceDocument.itemSku
    );
    const warehouseId = sourceDocument.warehouseId ?? data.warehouses[0]?.id;
    if (
      !itemExists ||
      !Number.isInteger(quantity) ||
      quantity <= 0 ||
      !warehouseId
    ) {
      errors.push(
        'Stock-moving invoice corrections require a valid item, quantity and warehouse.'
      );
    }
    if (invoice.direction === 'outbound') {
      const cogsAmount = cogsEntries[0]?.debit ?? 0;
      const inventoryCostAmount = inventoryCostEntries[0]?.credit ?? 0;
      if (
        cogsEntries.length !== 1 ||
        inventoryCostEntries.length !== 1 ||
        cogsAmount !== inventoryCostAmount ||
        cogsAmount <= 0
      ) {
        errors.push(
          `Invoice ${invoice.number} does not have a supported inventory COGS posting shape.`
        );
      }
      if (errors.length === 0) {
        stock = {
          itemSku: sourceDocument.itemSku,
          warehouseId,
          quantity,
          unitCost: Math.round(cogsAmount / quantity),
          costAmount: cogsAmount,
        };
      }
    } else {
      if (netEntry.accountCode !== '156') {
        errors.push(
          'Stock-moving purchase invoices must post their net amount to inventory (156).'
        );
      }
      if (errors.length === 0) {
        stock = {
          itemSku: sourceDocument.itemSku,
          warehouseId,
          quantity,
          unitCost: Math.round(invoice.netAmount / quantity),
          costAmount: invoice.netAmount,
        };
      }
    }
  } else if (cogsEntries.length > 0 || inventoryCostEntries.length > 0) {
    errors.push(
      `Invoice ${invoice.number} does not have a supported inventory COGS posting shape.`
    );
  }
  if (errors.length > 0) return { errors };
  return {
    shape: {
      sourceDocument,
      controlAccount,
      netAccount: netEntry.accountCode,
      vatAccount,
      stock,
    },
    errors: [],
  };
}

function invoiceCorrectionEntries(
  invoice: Invoice,
  shape: InvoicePostingShape,
  kind: InvoiceCorrectionInput['kind'],
  correctionDirection: InvoiceCorrectionDirection | undefined,
  grossAmount: number,
  quantity: number | undefined,
  memo: string
): Entry[] {
  const originalGross = invoice.netAmount + invoice.vatAmount;
  const netAmount = Math.round(
    (grossAmount * invoice.netAmount) / originalGross
  );
  const vatAmount = grossAmount - netAmount;
  const reversing =
    kind === 'cancellation' || correctionDirection === 'decrease';
  const description = memo || `Correction for ${invoice.number}`;
  const entries: Entry[] = [];
  const push = (
    id: string,
    accountCode: string,
    debit: number,
    credit: number,
    entryMemo: string
  ) => {
    if (debit + credit > 0) {
      entries.push({ id, accountCode, debit, credit, memo: entryMemo });
    }
  };
  if (invoice.direction === 'outbound') {
    if (reversing) {
      push('correction-revenue', shape.netAccount, netAmount, 0, description);
      push(
        'correction-vat',
        shape.vatAccount,
        vatAmount,
        0,
        'Output VAT reversal'
      );
      push(
        'correction-receivable',
        shape.controlAccount,
        0,
        grossAmount,
        `Receivable correction for ${invoice.number}`
      );
    } else {
      push(
        'correction-receivable',
        shape.controlAccount,
        grossAmount,
        0,
        `Receivable increase for ${invoice.number}`
      );
      push('correction-revenue', shape.netAccount, 0, netAmount, description);
      push(
        'correction-vat',
        shape.vatAccount,
        0,
        vatAmount,
        'Additional output VAT'
      );
    }
  } else if (reversing) {
    push(
      'correction-payable',
      shape.controlAccount,
      grossAmount,
      0,
      `Payable correction for ${invoice.number}`
    );
    push('correction-expense', shape.netAccount, 0, netAmount, description);
    push(
      'correction-vat',
      shape.vatAccount,
      0,
      vatAmount,
      'Input VAT reversal'
    );
  } else {
    push('correction-expense', shape.netAccount, netAmount, 0, description);
    push(
      'correction-vat',
      shape.vatAccount,
      vatAmount,
      0,
      'Additional input VAT'
    );
    push(
      'correction-payable',
      shape.controlAccount,
      0,
      grossAmount,
      `Payable increase for ${invoice.number}`
    );
  }

  const correctionQuantity = quantity ?? 0;
  if (
    shape.stock &&
    correctionQuantity > 0 &&
    invoice.direction === 'outbound'
  ) {
    const costAmount = shape.stock.unitCost * correctionQuantity;
    if (reversing) {
      push(
        'correction-inventory-return',
        '156',
        costAmount,
        0,
        `Inventory return for ${invoice.number}`
      );
      push(
        'correction-cogs-reversal',
        '632',
        0,
        costAmount,
        'Cost of goods sold reversal'
      );
    } else {
      push(
        'correction-cogs',
        '632',
        costAmount,
        0,
        'Additional cost of goods sold'
      );
      push(
        'correction-inventory-out',
        '156',
        0,
        costAmount,
        `Inventory issue for ${invoice.number}`
      );
    }
  }
  return entries;
}

export function buildInvoiceCorrectionDocumentInput(
  data: WorkspaceData,
  input: InvoiceCorrectionInput
): DocumentInput {
  const invoice = data.invoices.find(
    (candidate) => candidate.id === input.invoiceId
  );
  if (!invoice) throw new Error('Corrected invoice was not found.');
  const { shape, errors } = invoicePostingShape(data, invoice);
  if (!shape) throw new Error(errors.join(' '));
  const correctionDirection =
    input.kind === 'cancellation'
      ? 'decrease'
      : (input.correctionDirection ?? 'decrease');
  const grossAmount =
    input.kind === 'cancellation'
      ? invoice.netAmount + invoice.vatAmount
      : (input.grossAmount ?? Number.NaN);
  if (!Number.isInteger(grossAmount) || grossAmount <= 0) {
    throw new Error(
      'Invoice adjustments need a positive integer gross amount.'
    );
  }
  const correctionQuantity =
    input.kind === 'cancellation' ? shape.stock?.quantity : input.quantity;
  if (
    correctionQuantity !== undefined &&
    (!Number.isInteger(correctionQuantity) || correctionQuantity <= 0)
  ) {
    throw new Error(
      'Stock correction quantities must be positive integers when provided.'
    );
  }
  const type =
    input.kind === 'cancellation' ? 'invoiceCancellation' : 'invoiceAdjustment';
  return {
    type,
    number: input.number,
    date: input.date,
    partyId: invoice.partyId,
    description: input.description,
    itemSku:
      shape.stock && correctionQuantity ? shape.stock.itemSku : undefined,
    quantity:
      shape.stock && correctionQuantity ? correctionQuantity : undefined,
    warehouseId:
      shape.stock && correctionQuantity ? shape.stock.warehouseId : undefined,
    correctedInvoiceId: invoice.id,
    correctionDirection,
    entries: invoiceCorrectionEntries(
      invoice,
      shape,
      input.kind,
      correctionDirection,
      grossAmount,
      correctionQuantity,
      input.description
    ),
  };
}

export function invoiceCorrectionGrossAmount(
  data: WorkspaceData,
  document: Pick<AccountingDocument, 'type' | 'entries' | 'correctedInvoiceId'>
): number {
  const invoice = data.invoices.find(
    (candidate) => candidate.id === document.correctedInvoiceId
  );
  if (!invoice || !isInvoiceCorrectionDocument(document)) return 0;
  const controlAccount = invoice.direction === 'outbound' ? '131' : '331';
  return document.entries
    .filter((entry) => entry.accountCode === controlAccount)
    .reduce((total, entry) => total + entry.debit + entry.credit, 0);
}

function approvedOnOrBefore(
  document: AccountingDocument,
  asOf?: string
): boolean {
  if (!asOf) return true;
  const approvedDate = document.approvedAt?.slice(0, 10) ?? document.date;
  return approvedDate <= asOf;
}

export function invoiceCorrectionTotals(
  data: WorkspaceData,
  invoice: Invoice,
  excludeDocumentId?: string,
  asOf?: string
): { increaseGross: number; decreaseGross: number; cancelled: boolean } {
  return data.documents.reduce<{
    increaseGross: number;
    decreaseGross: number;
    cancelled: boolean;
  }>(
    (totals, document) => {
      if (
        document.id === excludeDocumentId ||
        document.status !== 'approved' ||
        document.correctedInvoiceId !== invoice.id ||
        !isInvoiceCorrectionDocument(document) ||
        !approvedOnOrBefore(document, asOf)
      ) {
        return totals;
      }
      const amount = invoiceCorrectionGrossAmount(data, document);
      if (
        document.type === 'invoiceCancellation' ||
        document.correctionDirection === 'decrease'
      ) {
        totals.decreaseGross += amount;
      } else {
        totals.increaseGross += amount;
      }
      if (document.type === 'invoiceCancellation') totals.cancelled = true;
      return totals;
    },
    { increaseGross: 0, decreaseGross: 0, cancelled: false }
  );
}

export function effectiveInvoiceAmounts(
  data: WorkspaceData,
  invoice: Invoice,
  excludeDocumentId?: string,
  asOf?: string
): { net: number; vat: number; gross: number } {
  const corrections = invoiceCorrectionTotals(
    data,
    invoice,
    excludeDocumentId,
    asOf
  );
  if (corrections.cancelled) return { net: 0, vat: 0, gross: 0 };
  const signed = data.documents.reduce(
    (totals, document) => {
      if (
        document.id === excludeDocumentId ||
        document.status !== 'approved' ||
        document.correctedInvoiceId !== invoice.id ||
        !approvedOnOrBefore(document, asOf)
      ) {
        return totals;
      }
      const amounts = signedInvoiceCorrectionAmounts(data, document);
      if (!amounts) return totals;
      totals.net += amounts.net;
      totals.vat += amounts.vat;
      return totals;
    },
    { net: 0, vat: 0 }
  );
  const net = Math.max(invoice.netAmount + signed.net, 0);
  const vat = Math.max(invoice.vatAmount + signed.vat, 0);
  return { net, vat, gross: net + vat };
}

export function effectiveInvoiceGross(
  data: WorkspaceData,
  invoice: Invoice,
  excludeDocumentId?: string,
  asOf?: string
): number {
  return effectiveInvoiceAmounts(data, invoice, excludeDocumentId, asOf).gross;
}

export function approvedInvoiceSettlementAmount(
  data: WorkspaceData,
  invoice: Invoice,
  excludeDocumentId?: string,
  asOf?: string
): number {
  return data.documents
    .filter(
      (document) =>
        document.id !== excludeDocumentId &&
        document.status === 'approved' &&
        document.settlementInvoiceId === invoice.id &&
        approvedOnOrBefore(document, asOf)
    )
    .reduce((total, document) => total + documentSettlementAmount(document), 0);
}

function postingFingerprint(entries: Entry[]): string[] {
  return entries
    .filter((entry) => entry.debit + entry.credit > 0)
    .map((entry) => [entry.accountCode, entry.debit, entry.credit].join(':'))
    .sort();
}

export function validateInvoiceCorrection(
  data: WorkspaceData,
  document: Pick<
    AccountingDocument,
    | 'type'
    | 'entries'
    | 'correctedInvoiceId'
    | 'correctionDirection'
    | 'itemSku'
    | 'quantity'
    | 'warehouseId'
  >,
  excludeDocumentId?: string
): string[] {
  if (!isInvoiceCorrectionDocument(document)) return [];
  const errors: string[] = [];
  const invoice = data.invoices.find(
    (candidate) => candidate.id === document.correctedInvoiceId
  );
  if (!invoice) {
    return ['Invoice corrections require a linked source invoice.'];
  }
  const { shape, errors: shapeErrors } = invoicePostingShape(data, invoice);
  errors.push(...shapeErrors);
  if (document.type === 'invoiceCancellation') {
    if (invoice.state !== 'issued') {
      errors.push('Only issued e-invoices can be cancelled by correction.');
    }
  } else if (invoice.state !== 'issued' && invoice.state !== 'adjusted') {
    errors.push('Only issued or adjusted e-invoices can be adjusted.');
  }
  if (
    document.type === 'invoiceAdjustment' &&
    document.correctionDirection !== 'increase' &&
    document.correctionDirection !== 'decrease'
  ) {
    errors.push(
      'Invoice adjustments require an increase or decrease direction.'
    );
  }
  const grossAmount = invoiceCorrectionGrossAmount(data, document);
  if (!Number.isInteger(grossAmount) || grossAmount <= 0) {
    errors.push('Invoice corrections need a positive integer gross amount.');
  }
  if (!shape || errors.length > 0) return [...new Set(errors)];

  const kind =
    document.type === 'invoiceCancellation' ? 'cancellation' : 'adjustment';
  const direction =
    kind === 'cancellation' ? 'decrease' : document.correctionDirection;
  const expectedEntries = invoiceCorrectionEntries(
    invoice,
    shape,
    kind,
    direction,
    grossAmount,
    document.quantity,
    ''
  );
  const actual = postingFingerprint(document.entries);
  const expected = postingFingerprint(expectedEntries);
  if (
    actual.length !== expected.length ||
    actual.some((entry, index) => entry !== expected[index])
  ) {
    errors.push(
      'Invoice correction postings must exactly reverse or repeat the source invoice VAT posting shape.'
    );
  }

  const correctionQuantity = document.quantity;
  if (shape.stock) {
    const hasQuantity = correctionQuantity !== undefined;
    if (
      hasQuantity &&
      (!Number.isInteger(correctionQuantity) || correctionQuantity <= 0)
    ) {
      errors.push('Stock correction quantities must be positive integers.');
    }
    if (hasQuantity && document.itemSku !== shape.stock.itemSku) {
      errors.push('Stock correction items must match the source invoice.');
    }
    const expectedWarehouseId =
      shape.stock.warehouseId ?? data.warehouses[0]?.id;
    if (
      hasQuantity &&
      (document.warehouseId ?? data.warehouses[0]?.id) !== expectedWarehouseId
    ) {
      errors.push('Stock correction warehouses must match the source invoice.');
    }
    if (!hasQuantity && (document.itemSku || document.warehouseId)) {
      errors.push(
        'Financial-only invoice corrections cannot carry stock movement metadata.'
      );
    }
    if (
      invoice.direction === 'inbound' &&
      document.type === 'invoiceAdjustment' &&
      correctionQuantity === undefined
    ) {
      errors.push(
        'Stock-moving purchase adjustments require a quantity so inventory valuation stays consistent.'
      );
    }
    if (
      document.type === 'invoiceCancellation' &&
      correctionQuantity !== shape.stock.quantity
    ) {
      errors.push(
        'Stock-moving invoice cancellations must reverse the full source quantity.'
      );
    }
    if (
      hasQuantity &&
      (kind === 'cancellation' || direction === 'decrease') &&
      correctionQuantity
    ) {
      const netPreviouslyCorrectedQuantity = data.documents.reduce(
        (total, candidate) => {
          if (
            candidate.id === excludeDocumentId ||
            candidate.status !== 'approved' ||
            candidate.correctedInvoiceId !== invoice.id ||
            !isInvoiceCorrectionDocument(candidate)
          ) {
            return total;
          }
          const quantity = candidate.quantity ?? 0;
          const decreasing =
            candidate.type === 'invoiceCancellation' ||
            candidate.correctionDirection === 'decrease';
          return total + (decreasing ? -quantity : quantity);
        },
        0
      );
      const returnableQuantity =
        shape.stock.quantity + netPreviouslyCorrectedQuantity;
      if (correctionQuantity > returnableQuantity) {
        errors.push(
          `Stock correction quantity exceeds the correctable quantity of ${returnableQuantity}.`
        );
      }
    }
  } else if (
    correctionQuantity !== undefined ||
    document.itemSku ||
    document.warehouseId
  ) {
    errors.push(
      'Stock movement metadata requires a stock-moving source invoice.'
    );
  }

  const decreaseAmount =
    kind === 'cancellation' || direction === 'decrease' ? grossAmount : 0;
  if (decreaseAmount > 0) {
    const effectiveBefore = effectiveInvoiceGross(
      data,
      invoice,
      excludeDocumentId
    );
    const settledAmount = approvedInvoiceSettlementAmount(
      data,
      invoice,
      excludeDocumentId
    );
    const reducibleAmount = Math.max(effectiveBefore - settledAmount, 0);
    if (decreaseAmount > reducibleAmount) {
      errors.push(
        `Invoice correction exceeds the unsettled correctable balance of ${formatVnd(reducibleAmount)}.`
      );
    }
  }
  return [...new Set(errors)];
}

export function signedInvoiceCorrectionAmounts(
  data: WorkspaceData,
  document: Pick<
    AccountingDocument,
    'type' | 'entries' | 'correctedInvoiceId' | 'correctionDirection'
  >
): {
  direction: Invoice['direction'];
  net: number;
  vat: number;
} | null {
  if (!isInvoiceCorrectionDocument(document)) return null;
  const invoice = data.invoices.find(
    (candidate) => candidate.id === document.correctedInvoiceId
  );
  if (!invoice) return null;
  const gross = invoiceCorrectionGrossAmount(data, document);
  const vatAccount = invoice.direction === 'outbound' ? '3331' : '33311';
  const vatMagnitude = document.entries
    .filter((entry) => entry.accountCode === vatAccount)
    .reduce((total, entry) => total + entry.debit + entry.credit, 0);
  const sign =
    document.type === 'invoiceCancellation' ||
    document.correctionDirection === 'decrease'
      ? -1
      : 1;
  return {
    direction: invoice.direction,
    net: sign * (gross - vatMagnitude),
    vat: sign * vatMagnitude,
  };
}

export const DEFAULT_PAYMENT_TERMS_DAYS = 30;

/** Invoice due date: invoice date plus payment terms (default 30 days). */
export function invoiceDueDate(
  invoice: Pick<Invoice, 'date' | 'paymentTermsDays'>
): string {
  const terms = invoice.paymentTermsDays ?? DEFAULT_PAYMENT_TERMS_DAYS;
  const date = new Date(`${invoice.date}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + terms);
  return date.toISOString().slice(0, 10);
}

export function validatePaymentTerms(days: number | undefined): string[] {
  if (days === undefined) return [];
  if (!Number.isInteger(days) || days < 1 || days > 365) {
    return ['Payment terms must be a whole number of days between 1 and 365.'];
  }
  return [];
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
    const asOfDate = asOf.toISOString().slice(0, 10);
    if (!approvedOnOrBefore(sourceDocument as AccountingDocument, asOfDate)) {
      return [];
    }
    const grossAmount = effectiveInvoiceGross(
      data,
      invoice,
      undefined,
      asOfDate
    );
    const settledAmount = approvedInvoiceSettlementAmount(
      data,
      invoice,
      undefined,
      asOfDate
    );
    const outstandingAmount = Math.max(grossAmount - settledAmount, 0);
    const ageDays = invoiceAgeDays(invoice.date, asOf);
    const dueDate = invoiceDueDate(invoice);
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
        dueDate,
        overdue: outstandingAmount > 0 && asOfDate.slice(0, 10) > dueDate,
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
  const settledElsewhere = approvedInvoiceSettlementAmount(
    data,
    invoice,
    excludeDocumentId
  );
  const outstanding =
    effectiveInvoiceGross(data, invoice, excludeDocumentId) - settledElsewhere;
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
  if (!document.fixedAssetId || document.type !== 'journal') return [];
  const errors: string[] = [];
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
  if ((asset.status ?? 'active') === 'disposed') {
    errors.push(`${asset.code} has been disposed and cannot be depreciated.`);
  }
  const period = document.date.slice(0, 7);
  const duplicate = data.documents.some(
    (candidate) =>
      candidate.id !== excludeDocumentId &&
      candidate.type === 'journal' &&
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

export function accountLedgerPosition(
  data: WorkspaceData,
  accountCode: string
): { debit: number; credit: number; balance: number } {
  const account = data.accounts.find(
    (candidate) => candidate.code === accountCode
  );
  const totals = approvedDocuments(data).reduce(
    (accumulator, document) => {
      for (const entry of document.entries) {
        if (entry.accountCode !== accountCode) continue;
        accumulator.debit += entry.debit;
        accumulator.credit += entry.credit;
      }
      return accumulator;
    },
    { debit: 0, credit: 0 }
  );
  const net = totals.debit - totals.credit;
  const balance = account?.normalSide === 'credit' ? -net : net;
  return { ...totals, balance };
}

export interface PartyStatementRow {
  documentId: string;
  documentNumber: string;
  documentType: DocumentType;
  date: string;
  description: string;
  debit: number;
  credit: number;
  balance: number;
}

export interface PartyStatement {
  party: Party;
  controlAccountCode: string;
  rows: PartyStatementRow[];
  openingBalance?: number;
  closingBalance: number;
}

export function partyStatement(
  data: WorkspaceData,
  partyId: string,
  period?: { start: string; end: string }
): PartyStatement | null {
  const party = data.parties.find((candidate) => candidate.id === partyId);
  if (!party) return null;
  const controlAccountCode = party.role === 'customer' ? '131' : '331';
  const creditNormal = party.role === 'supplier';
  const rows: PartyStatementRow[] = [];
  let balance = 0;
  let openingBalance = 0;
  const sorted = [...approvedDocuments(data)].sort((left, right) => {
    const byDate = left.date.localeCompare(right.date);
    if (byDate !== 0) return byDate;
    return left.createdAt.localeCompare(right.createdAt);
  });
  for (const document of sorted) {
    if (document.partyId !== partyId) continue;
    const controlEntries = document.entries.filter(
      (entry) => entry.accountCode === controlAccountCode
    );
    if (controlEntries.length === 0) continue;
    const debit = controlEntries.reduce(
      (total, entry) => total + entry.debit,
      0
    );
    const credit = controlEntries.reduce(
      (total, entry) => total + entry.credit,
      0
    );
    const net = debit - credit;
    const signedNet = creditNormal ? -net : net;
    if (period) {
      if (document.date < period.start) {
        openingBalance += signedNet;
        continue;
      }
      if (document.date > period.end) continue;
    }
    balance += signedNet;
    rows.push({
      documentId: document.id,
      documentNumber: document.number,
      documentType: document.type,
      date: document.date,
      description: document.description,
      debit,
      credit,
      balance: openingBalance + balance,
    });
  }
  return {
    party,
    controlAccountCode,
    rows,
    openingBalance: period ? openingBalance + 0 : undefined,
    closingBalance: openingBalance + balance + 0,
  };
}

const DUPLICABLE_DOCUMENT_TYPES = new Set<DocumentType>([
  'receipt',
  'payment',
  'journal',
  'purchaseInvoice',
  'salesInvoice',
  'inventoryAdjustment',
  'inventoryTransfer',
]);

export function validateDocumentDuplication(
  document: Pick<AccountingDocument, 'type'>
): string[] {
  if (!DUPLICABLE_DOCUMENT_TYPES.has(document.type)) {
    return [
      'Generated documents (depreciation, settlements, closings, openings, disposals and corrections) are produced by their dedicated workflows and cannot be duplicated.',
    ];
  }
  return [];
}

export function validateRecurringTemplate(
  data: WorkspaceData,
  template: Pick<
    RecurringTemplate,
    | 'label'
    | 'type'
    | 'description'
    | 'amount'
    | 'debitAccount'
    | 'creditAccount'
    | 'nextDate'
    | 'partyId'
  >
): string[] {
  const errors: string[] = [];
  if (template.label.trim().length === 0) {
    errors.push('Recurring templates require a label.');
  }
  if (!['receipt', 'payment', 'journal'].includes(template.type)) {
    errors.push(
      'Recurring templates only support receipts, payments and journals.'
    );
  }
  if (!Number.isInteger(template.amount) || template.amount <= 0) {
    errors.push('Recurring amounts must be positive integer dong.');
  }
  const accountCodes = new Set(data.accounts.map((account) => account.code));
  if (!accountCodes.has(template.debitAccount)) {
    errors.push('Debit account must exist in the chart of accounts.');
  }
  if (!accountCodes.has(template.creditAccount)) {
    errors.push('Credit account must exist in the chart of accounts.');
  }
  if (template.debitAccount === template.creditAccount) {
    errors.push('Debit and credit accounts must differ.');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(template.nextDate)) {
    errors.push('Next date must be an ISO date.');
  }
  if (
    template.partyId &&
    !data.parties.some((party) => party.id === template.partyId)
  ) {
    errors.push('Party must exist.');
  }
  return errors;
}

export function dueRecurringTemplates(
  data: WorkspaceData,
  asOf: string
): RecurringTemplate[] {
  return data.recurringTemplates
    .filter((template) => template.nextDate <= asOf)
    .sort((left, right) => left.nextDate.localeCompare(right.nextDate));
}

export function recurringDocumentInput(
  template: RecurringTemplate,
  date: string
): DocumentInput {
  return {
    type: template.type,
    number: `REC-${date.slice(0, 7)}-${template.id.slice(-4).toUpperCase()}`,
    date,
    partyId: template.partyId,
    description: `${template.label} — ${template.description}`.trim(),
    entries: [
      {
        id: 'line-debit',
        accountCode: template.debitAccount,
        debit: template.amount,
        credit: 0,
        memo: template.label,
      },
      {
        id: 'line-credit',
        accountCode: template.creditAccount,
        debit: 0,
        credit: template.amount,
        memo: template.label,
      },
    ],
  };
}

export function advanceRecurringDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  const next = new Date(Date.UTC(year, month, 1));
  const lastDay = new Date(
    Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)
  ).getUTCDate();
  next.setUTCDate(Math.min(day, lastDay));
  return next.toISOString().slice(0, 10);
}

export function documentNotes(
  data: WorkspaceData,
  documentId: string
): DocumentNote[] {
  return data.notes
    .filter((note) => note.documentId === documentId)
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
}

const WORDS_ONES = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
];
const WORDS_TENS = [
  '',
  '',
  'twenty',
  'thirty',
  'forty',
  'fifty',
  'sixty',
  'seventy',
  'eighty',
  'ninety',
];
const WORDS_SCALES = ['', 'thousand', 'million', 'billion', 'trillion'];

function wordsBelowThousand(value: number): string {
  const parts: string[] = [];
  const hundreds = Math.floor(value / 100);
  const remainder = value % 100;
  if (hundreds > 0) parts.push(`${WORDS_ONES[hundreds]} hundred`);
  if (remainder >= 20) {
    const tens = Math.floor(remainder / 10);
    const ones = remainder % 10;
    parts.push(
      ones > 0 ? `${WORDS_TENS[tens]}-${WORDS_ONES[ones]}` : WORDS_TENS[tens]
    );
  } else if (remainder > 0) {
    parts.push(WORDS_ONES[remainder]);
  }
  return parts.join(' ');
}

/** English amount-in-words for integer đồng, as printed on vouchers. */
export function amountInWords(amount: number): string {
  if (!Number.isInteger(amount) || amount < 0) return '';
  if (amount === 0) return 'zero đồng';
  const groups: string[] = [];
  let remaining = amount;
  let scale = 0;
  while (remaining > 0 && scale < WORDS_SCALES.length) {
    const chunk = remaining % 1000;
    if (chunk > 0) {
      const words = wordsBelowThousand(chunk);
      groups.unshift(
        WORDS_SCALES[scale] ? `${words} ${WORDS_SCALES[scale]}` : words
      );
    }
    remaining = Math.floor(remaining / 1000);
    scale += 1;
  }
  return `${groups.join(' ')} đồng`;
}

/** Ranked document search across numbers, parties and descriptions. */
/** RFC-4180-style CSV row serialisation for report exports. */
export function csvEscape(value: string | number): string {
  const text = String(value);
  if (/[",\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function toCsv(rows: Array<Array<string | number>>): string {
  return rows.map((row) => row.map(csvEscape).join(',')).join('\n');
}

export function trialBalanceCsv(rows: TrialBalanceRow[]): string {
  return toCsv([
    ['Account', 'Name', 'Debit', 'Credit'],
    ...rows.map((row) => [
      row.account.code,
      row.account.name,
      row.debit,
      row.credit,
    ]),
  ]);
}

export function generalLedgerCsv(rows: GeneralLedgerRow[]): string {
  return toCsv([
    ['Date', 'Document', 'Description', 'Debit', 'Credit', 'Balance'],
    ...rows.map((row) => [
      row.date,
      row.documentType === 'opening' ? 'Opening balance' : row.documentNumber,
      row.description,
      row.debit,
      row.credit,
      row.balance,
    ]),
  ]);
}

export function invoiceSettlementCsv(rows: InvoiceSettlementRow[]): string {
  return toCsv([
    [
      'Invoice',
      'Source',
      'Party',
      'Date',
      'Due date',
      'Gross',
      'Settled',
      'Outstanding',
      'Age days',
      'Bucket',
      'Overdue',
    ],
    ...rows.map((row) => [
      row.invoice.number,
      row.sourceDocument.number,
      row.partyName,
      row.invoice.date,
      row.dueDate,
      row.grossAmount,
      row.settledAmount,
      row.outstandingAmount,
      row.ageDays,
      row.agingBucket,
      row.overdue ? 'yes' : 'no',
    ]),
  ]);
}

export function searchDocuments(
  data: WorkspaceData,
  query: string,
  limit = 8
): AccountingDocument[] {
  const needle = query.trim().toLowerCase();
  if (needle.length < 2) return [];
  return data.documents
    .map((document) => {
      const number = document.number.toLowerCase();
      const description = document.description.toLowerCase();
      const party = (
        data.parties.find((candidate) => candidate.id === document.partyId)
          ?.name ?? ''
      ).toLowerCase();
      let score = 0;
      if (number === needle) score = 100;
      else if (number.startsWith(needle)) score = 80;
      else if (number.includes(needle)) score = 60;
      else if (party.includes(needle)) score = 40;
      else if (description.includes(needle)) score = 20;
      return { document, score };
    })
    .filter((entry) => entry.score > 0)
    .sort(
      (left, right) =>
        right.score - left.score ||
        right.document.date.localeCompare(left.document.date) ||
        right.document.createdAt.localeCompare(left.document.createdAt)
    )
    .slice(0, limit)
    .map((entry) => entry.document);
}

export interface AuditTrailEvent {
  id: string;
  at: string;
  kind:
    'documentCreated' | 'documentApproved' | 'noteAdded' | 'attachmentAdded';
  documentId: string;
  documentNumber: string;
  documentType: DocumentType;
  summary: string;
}

/**
 * Chronological operational history derived from document, note and
 * attachment timestamps. Derived, never stored — the ledger itself is the
 * source of truth.
 */
export function auditTrail(
  data: WorkspaceData,
  limit = 100
): AuditTrailEvent[] {
  const events: AuditTrailEvent[] = [];
  for (const document of data.documents) {
    events.push({
      id: `created-${document.id}`,
      at: document.createdAt,
      kind: 'documentCreated',
      documentId: document.id,
      documentNumber: document.number,
      documentType: document.type,
      summary: `${document.number} created as ${DOCUMENT_TYPE_LABELS[document.type].toLowerCase()}`,
    });
    if (document.approvedAt) {
      events.push({
        id: `approved-${document.id}`,
        at: document.approvedAt,
        kind: 'documentApproved',
        documentId: document.id,
        documentNumber: document.number,
        documentType: document.type,
        summary: `${document.number} approved and posted`,
      });
    }
  }
  const documentsById = new Map(
    data.documents.map((document) => [document.id, document])
  );
  for (const note of data.notes) {
    const document = documentsById.get(note.documentId);
    if (!document) continue;
    events.push({
      id: `note-${note.id}`,
      at: note.createdAt,
      kind: 'noteAdded',
      documentId: document.id,
      documentNumber: document.number,
      documentType: document.type,
      summary: `Note added to ${document.number}: ${note.text.slice(0, 80)}${note.text.length > 80 ? '…' : ''}`,
    });
  }
  for (const attachment of data.attachments) {
    const document = documentsById.get(attachment.documentId);
    if (!document) continue;
    events.push({
      id: `attachment-${attachment.id}`,
      at: attachment.createdAt,
      kind: 'attachmentAdded',
      documentId: document.id,
      documentNumber: document.number,
      documentType: document.type,
      summary: `${attachment.fileName} attached to ${document.number}`,
    });
  }
  return events
    .sort(
      (left, right) =>
        right.at.localeCompare(left.at) || right.id.localeCompare(left.id)
    )
    .slice(0, limit);
}

export function documentAttachments(
  data: WorkspaceData,
  documentId: string
): DocumentAttachment[] {
  return data.attachments
    .filter((attachment) => attachment.documentId === documentId)
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
}

export function validateDocumentAttachment(
  data: WorkspaceData,
  attachment: Pick<DocumentAttachment, 'documentId' | 'fileName' | 'fileSize'>
): string[] {
  const errors: string[] = [];
  if (
    !data.documents.some((document) => document.id === attachment.documentId)
  ) {
    errors.push('Attachments must reference an existing document.');
  }
  if (attachment.fileName.trim().length === 0) {
    errors.push('Attachment file name must not be empty.');
  }
  if (attachment.fileName.trim().length > 255) {
    errors.push('Attachment file name must be at most 255 characters.');
  }
  if (!Number.isInteger(attachment.fileSize) || attachment.fileSize < 0) {
    errors.push('Attachment file size must be a non-negative integer.');
  }
  return errors;
}

export function validateDocumentNote(
  data: WorkspaceData,
  note: Pick<DocumentNote, 'documentId' | 'text'>
): string[] {
  const errors: string[] = [];
  if (!data.documents.some((document) => document.id === note.documentId)) {
    errors.push('Notes must reference an existing document.');
  }
  if (note.text.trim().length === 0) {
    errors.push('Note text must not be empty.');
  }
  if (note.text.trim().length > 1000) {
    errors.push('Note text must be at most 1000 characters.');
  }
  return errors;
}

export function vatSettlementAmounts(data: WorkspaceData): {
  inputVatBalance: number;
  outputVatBalance: number;
  settleableAmount: number;
} {
  const inputVatBalance = Math.max(
    0,
    accountLedgerPosition(data, '33311').balance
  );
  const outputVatBalance = Math.max(
    0,
    accountLedgerPosition(data, '3331').balance
  );
  return {
    inputVatBalance,
    outputVatBalance,
    settleableAmount: Math.min(inputVatBalance, outputVatBalance),
  };
}

export function vatSettlementEntries(amount: number): Omit<Entry, 'id'>[] {
  return [
    {
      accountCode: '3331',
      debit: amount,
      credit: 0,
      memo: 'Output VAT offset against deductible input VAT',
    },
    {
      accountCode: '33311',
      debit: 0,
      credit: amount,
      memo: 'Deductible input VAT settled against output VAT',
    },
  ];
}

export function validateCashLiquidity(
  data: WorkspaceData,
  document: Pick<AccountingDocument, 'entries'>,
  excludeDocumentId?: string
): string[] {
  const errors: string[] = [];
  for (const accountCode of ['111', '112']) {
    const credit = document.entries
      .filter((entry) => entry.accountCode === accountCode)
      .reduce((total, entry) => total + entry.credit, 0);
    if (credit <= 0) continue;
    const debit = document.entries
      .filter((entry) => entry.accountCode === accountCode)
      .reduce((total, entry) => total + entry.debit, 0);
    let balance = 0;
    const sorted = [...approvedDocuments(data)].sort((left, right) => {
      const byDate = left.date.localeCompare(right.date);
      if (byDate !== 0) return byDate;
      return left.createdAt.localeCompare(right.createdAt);
    });
    for (const approved of sorted) {
      if (approved.id === excludeDocumentId) continue;
      for (const entry of approved.entries) {
        if (entry.accountCode === accountCode) {
          balance += entry.debit - entry.credit;
        }
      }
    }
    const available = balance + debit;
    if (credit > available) {
      const account = data.accounts.find(
        (candidate) => candidate.code === accountCode
      );
      errors.push(
        `${account?.name ?? accountCode} only has ${formatVnd(Math.max(0, balance))} available; this document pays out ${formatVnd(credit)} and would overdraw the account.`
      );
    }
  }
  return [...new Set(errors)];
}

export function vatPaymentEntries(amount: number): Omit<Entry, 'id'>[] {
  return [
    {
      accountCode: '3331',
      debit: amount,
      credit: 0,
      memo: 'VAT payable settled to the tax authority',
    },
    {
      accountCode: '112',
      debit: 0,
      credit: amount,
      memo: 'Bank payment for VAT liability',
    },
  ];
}

export function validateVatPaymentDocument(
  data: WorkspaceData,
  document: Pick<AccountingDocument, 'type' | 'entries'>
): string[] {
  const vatDebit = document.entries.find(
    (entry) => entry.accountCode === '3331' && entry.debit > 0
  );
  if (!vatDebit || document.type !== 'payment') return [];
  const errors: string[] = [];
  const payable = Math.max(0, accountLedgerPosition(data, '3331').balance);
  if (payable <= 0) {
    errors.push('There is no outstanding output VAT payable to settle.');
  }
  if (vatDebit.debit > payable) {
    errors.push(
      `VAT payment of ${formatVnd(vatDebit.debit)} exceeds the outstanding payable balance of ${formatVnd(payable)}; the document is stale or misstated.`
    );
  }
  const cashCredit = document.entries.find(
    (entry) =>
      (entry.accountCode === '111' || entry.accountCode === '112') &&
      entry.credit > 0
  );
  if (!cashCredit || cashCredit.credit !== vatDebit.debit) {
    errors.push(
      'VAT payments must credit a cash or bank account by exactly the settled amount.'
    );
  }
  if (document.entries.length !== 2) {
    errors.push('VAT payment documents cannot contain additional postings.');
  }
  return [...new Set(errors)];
}

export function incomeClosingAmounts(data: WorkspaceData): {
  revenueAccounts: BalanceSheetSection[];
  expenseAccounts: BalanceSheetSection[];
  revenueTotal: number;
  expenseTotal: number;
  netProfit: number;
  closable: boolean;
} {
  const rows = trialBalance(data);
  const revenueAccounts = rows
    .filter((row) => row.account.category === 'revenue' && row.balance !== 0)
    .map((row) => ({
      code: row.account.code,
      name: row.account.name,
      amount: row.balance,
    }));
  const expenseAccounts = rows
    .filter((row) => row.account.category === 'expense' && row.balance !== 0)
    .map((row) => ({
      code: row.account.code,
      name: row.account.name,
      amount: row.balance,
    }));
  const revenueTotal = revenueAccounts.reduce(
    (total, row) => total + row.amount,
    0
  );
  const expenseTotal = expenseAccounts.reduce(
    (total, row) => total + row.amount,
    0
  );
  return {
    revenueAccounts,
    expenseAccounts,
    revenueTotal,
    expenseTotal,
    netProfit: revenueTotal - expenseTotal,
    closable: revenueTotal > 0 || expenseTotal > 0,
  };
}

export function incomeClosingEntries(data: WorkspaceData): Omit<Entry, 'id'>[] {
  const amounts = incomeClosingAmounts(data);
  const entries: Omit<Entry, 'id'>[] = [];
  for (const revenue of amounts.revenueAccounts) {
    if (revenue.amount <= 0) continue;
    entries.push({
      accountCode: revenue.code,
      debit: revenue.amount,
      credit: 0,
      memo: `Close ${revenue.name} to retained earnings`,
    });
  }
  if (amounts.revenueTotal > 0) {
    entries.push({
      accountCode: '421',
      debit: 0,
      credit: amounts.revenueTotal,
      memo: 'Revenue closed into retained earnings',
    });
  }
  if (amounts.expenseTotal > 0) {
    entries.push({
      accountCode: '421',
      debit: amounts.expenseTotal,
      credit: 0,
      memo: 'Expenses closed into retained earnings',
    });
  }
  for (const expense of amounts.expenseAccounts) {
    if (expense.amount <= 0) continue;
    entries.push({
      accountCode: expense.code,
      debit: 0,
      credit: expense.amount,
      memo: `Close ${expense.name} to retained earnings`,
    });
  }
  return entries;
}

export function validateIncomeClosingDocument(
  data: WorkspaceData,
  document: Pick<AccountingDocument, 'type' | 'date' | 'entries'>,
  excludeDocumentId?: string
): string[] {
  if (document.type !== 'incomeClosing') return [];
  const errors: string[] = [];
  const amounts = incomeClosingAmounts(data);
  if (!amounts.closable) {
    errors.push(
      'There is nothing to close: revenue and expense ledger balances are all zero.'
    );
  }
  const negative = [
    ...amounts.revenueAccounts,
    ...amounts.expenseAccounts,
  ].filter((row) => row.amount < 0);
  if (negative.length > 0) {
    errors.push(
      `Cannot close with negative operational balances: ${negative
        .map((row) => row.code)
        .join(', ')}.`
    );
  }
  const period = document.date.slice(0, 7);
  const duplicate = data.documents.some(
    (candidate) =>
      candidate.id !== excludeDocumentId &&
      candidate.type === 'incomeClosing' &&
      candidate.status !== 'cancelled' &&
      candidate.date.slice(0, 7) === period
  );
  if (duplicate) {
    errors.push(`An income closing document already exists for ${period}.`);
  }
  const expected = incomeClosingEntries(data);
  const shape = (entries: Pick<Entry, 'accountCode' | 'debit' | 'credit'>[]) =>
    entries
      .map((entry) => `${entry.accountCode}:${entry.debit}:${entry.credit}`)
      .sort()
      .join('|');
  if (shape(document.entries) !== shape(expected)) {
    errors.push(
      'Income closing postings do not match current operational balances; the document is stale or misstated.'
    );
  }
  return [...new Set(errors)];
}

export function openingBalanceEntries(
  inputs: { accountCode: string; amount: number }[],
  accounts: Account[]
): Omit<Entry, 'id'>[] {
  return inputs
    .filter((input) => input.amount > 0)
    .map((input) => {
      const account = accounts.find(
        (candidate) => candidate.code === input.accountCode
      );
      const creditNormal = account?.normalSide === 'credit';
      return {
        accountCode: input.accountCode,
        debit: creditNormal ? 0 : input.amount,
        credit: creditNormal ? input.amount : 0,
        memo: 'Opening balance migration',
      };
    });
}

export function validateOpeningBalanceDocument(
  data: WorkspaceData,
  document: Pick<AccountingDocument, 'type' | 'entries'>
): string[] {
  if (document.type !== 'openingBalance') return [];
  const errors: string[] = [];
  const categories = new Map(
    data.accounts.map((account) => [account.code, account.category])
  );
  const operational = document.entries.filter((entry) => {
    const category = categories.get(entry.accountCode);
    return category === 'revenue' || category === 'expense';
  });
  if (operational.length > 0) {
    errors.push(
      `Opening balances can only post to balance-sheet accounts; ${[
        ...new Set(operational.map((entry) => entry.accountCode)),
      ].join(', ')} ${operational.length === 1 ? 'is' : 'are'} operational.`
    );
  }
  if (document.entries.length < 2) {
    errors.push('Opening balances need at least two posting lines.');
  }
  return [...new Set(errors)];
}

export function validateVatSettlementDocument(
  data: WorkspaceData,
  document: Pick<AccountingDocument, 'type' | 'date' | 'entries'>,
  excludeDocumentId?: string
): string[] {
  if (document.type !== 'vatSettlement') return [];
  const errors: string[] = [];
  const { settleableAmount } = vatSettlementAmounts(data);
  if (settleableAmount <= 0) {
    errors.push(
      'There is no settleable VAT: both deductible input VAT (33311) and output VAT (3331) need positive ledger balances.'
    );
  }
  const period = document.date.slice(0, 7);
  const duplicate = data.documents.some(
    (candidate) =>
      candidate.id !== excludeDocumentId &&
      candidate.type === 'vatSettlement' &&
      candidate.status !== 'cancelled' &&
      candidate.date.slice(0, 7) === period
  );
  if (duplicate) {
    errors.push(`A VAT settlement document already exists for ${period}.`);
  }
  const expected = vatSettlementEntries(settleableAmount);
  const outputEntry = document.entries.find(
    (entry) => entry.accountCode === '3331' && entry.debit > 0
  );
  const inputEntry = document.entries.find(
    (entry) => entry.accountCode === '33311' && entry.credit > 0
  );
  if (!outputEntry || outputEntry.debit !== settleableAmount) {
    errors.push(
      `VAT settlement must debit output VAT payable (3331) by ${formatVnd(settleableAmount)}; the document is stale or misstated.`
    );
  }
  if (!inputEntry || inputEntry.credit !== settleableAmount) {
    errors.push(
      `VAT settlement must credit input VAT deductible (33311) by ${formatVnd(settleableAmount)}; the document is stale or misstated.`
    );
  }
  if (
    sumEntries(document.entries).debit !== settleableAmount ||
    document.entries.length !== expected.length
  ) {
    errors.push('VAT settlement documents cannot contain additional postings.');
  }
  return [...new Set(errors)];
}

export interface GeneralLedgerRow {
  documentId: string;
  documentNumber: string;
  documentType: DocumentType | 'opening';
  date: string;
  description: string;
  memo: string;
  debit: number;
  credit: number;
  balance: number;
}

export function generalLedger(
  data: WorkspaceData,
  accountCode: string,
  period?: ReportPeriod
): GeneralLedgerRow[] {
  const account = data.accounts.find(
    (candidate) => candidate.code === accountCode
  );
  if (!account) return [];
  const rows: GeneralLedgerRow[] = [];
  const direction = account.normalSide === 'credit' ? -1 : 1;
  let balance = 0;
  const sorted = [...approvedDocuments(data)].sort((left, right) => {
    const byDate = left.date.localeCompare(right.date);
    if (byDate !== 0) return byDate;
    return left.createdAt.localeCompare(right.createdAt);
  });
  if (period) {
    for (const document of sorted) {
      if (document.date >= period.from) break;
      for (const entry of document.entries) {
        if (entry.accountCode !== accountCode) continue;
        balance += direction * (entry.debit - entry.credit);
      }
    }
    rows.push({
      documentId: '',
      documentNumber: '—',
      documentType: 'opening',
      date: period.from,
      description: 'Opening balance carried forward',
      memo: '',
      debit: 0,
      credit: 0,
      balance,
    });
  }
  for (const document of sorted) {
    if (period && (document.date < period.from || document.date > period.to)) {
      continue;
    }
    for (const entry of document.entries) {
      if (entry.accountCode !== accountCode) continue;
      const net = entry.debit - entry.credit;
      balance += direction * net;
      rows.push({
        documentId: document.id,
        documentNumber: document.number,
        documentType: document.type,
        date: document.date,
        description: document.description,
        memo: entry.memo,
        debit: entry.debit,
        credit: entry.credit,
        balance,
      });
    }
  }
  return rows;
}

export function canTransitionEInvoice(
  status: EInvoiceState,
  next: EInvoiceState
): boolean {
  if (status === 'draft') return next === 'issued' || next === 'cancelled';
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

export type ReviewSeverity = 'high' | 'medium' | 'low';

export type ReviewCategory =
  | 'ledger'
  | 'approval'
  | 'counterparty'
  | 'inventory'
  | 'bank'
  | 'receivable'
  | 'payable'
  | 'tax'
  | 'e-invoice';

export interface ReviewFinding {
  id: string;
  severity: ReviewSeverity;
  category: ReviewCategory;
  title: string;
  detail: string;
  message: string;
  documentId?: string;
  invoiceId?: string;
  itemSku?: string;
  partyId?: string;
}

export function reviewFindings(data: WorkspaceData): ReviewFinding[] {
  const findings: ReviewFinding[] = [];
  const add = (finding: Omit<ReviewFinding, 'message'>) => {
    findings.push({
      ...finding,
      message: `${finding.title} ${finding.detail}`,
    });
  };

  const invalid = data.documents.filter(
    (document) =>
      document.status !== 'cancelled' &&
      validateDocument(document, data.accounts).length > 0
  );
  if (invalid.length > 0) {
    add({
      id: 'invalid-double-entry',
      severity: 'high',
      category: 'ledger',
      title: `${invalid.length} document(s) fail double-entry validation.`,
      detail: `Review ${invalid
        .slice(0, 3)
        .map((document) => document.number)
        .join(', ')} before approval or export.`,
    });
  }

  const ruleViolations = data.documents
    .filter(
      (document) =>
        document.status === 'draft' || document.status === 'pendingApproval'
    )
    .map((document) => ({
      document,
      errors: [
        ...validateInventoryAdjustment(data, document),
        ...validateInventoryTransfer(data, document),
        ...validateInvoiceCorrection(data, document),
        ...validateInvoiceSettlement(data, document),
        ...validateDepreciationDocument(data, document),
      ],
    }))
    .filter((candidate) => candidate.errors.length > 0);
  if (ruleViolations.length > 0) {
    add({
      id: 'workflow-rule-violations',
      severity: 'high',
      category: 'ledger',
      title: `${ruleViolations.length} draft or pending document(s) violate workflow rules.`,
      detail: `${ruleViolations
        .slice(0, 3)
        .map(({ document }) => document.number)
        .join(', ')} need correction before approval.`,
    });
  }

  const pending = data.documents.filter(
    (document) => document.status === 'pendingApproval'
  ).length;
  if (pending > 0) {
    add({
      id: 'pending-approval',
      severity: 'medium',
      category: 'approval',
      title: `${pending} document(s) are waiting for approval.`,
      detail: 'Review the approval queue before relying on reports.',
    });
  }

  const staleDrafts = data.documents.filter((document) => {
    if (document.status !== 'draft') return false;
    const documentTime = Date.parse(`${document.date}T00:00:00.000Z`);
    return (
      Number.isFinite(documentTime) &&
      Date.now() - documentTime > 14 * 24 * 60 * 60 * 1000
    );
  });
  if (staleDrafts.length > 0) {
    add({
      id: 'stale-drafts',
      severity: 'low',
      category: 'approval',
      title: `${staleDrafts.length} draft document(s) are more than 14 days old.`,
      detail:
        'Submit, complete or cancel stale drafts so the workspace reflects current operations.',
    });
  }

  const highRisk = data.parties.filter((party) => party.riskLevel === 'high');
  if (highRisk.length > 0) {
    add({
      id: 'high-risk-counterparties',
      severity: 'medium',
      category: 'counterparty',
      title: `Review high-risk counterparties: ${highRisk.map((party) => party.name).join(', ')}.`,
      detail: 'Check tax codes, invoice references and settlement history.',
      partyId: highRisk[0]?.id,
    });
  }

  const lowStock = data.items.filter((item) => item.onHand < item.reorderPoint);
  if (lowStock.length > 0) {
    add({
      id: 'low-stock',
      severity: 'medium',
      category: 'inventory',
      title: `Low stock: ${lowStock.map((item) => item.sku).join(', ')}.`,
      detail: 'Create purchase invoices for reorder-point shortfalls.',
      itemSku: lowStock[0]?.sku,
    });
  }

  const stockMismatches = data.items
    .map((item) => ({
      item,
      warehouseQuantity: data.warehouseStocks
        .filter((stock) => stock.itemSku === item.sku)
        .reduce((total, stock) => total + stock.onHand, 0),
    }))
    .filter(({ item, warehouseQuantity }) => warehouseQuantity !== item.onHand);
  for (const { item, warehouseQuantity } of stockMismatches) {
    add({
      id: `stock-mismatch-${item.sku}`,
      severity: 'high',
      category: 'inventory',
      title: `${item.sku} warehouse quantities do not reconcile to item stock.`,
      detail: `Warehouses contain ${warehouseQuantity}, while the item register shows ${item.onHand}.`,
      itemSku: item.sku,
    });
  }

  const negativeWarehouseStock = data.warehouseStocks.filter(
    (stock) => stock.onHand < 0
  );
  for (const stock of negativeWarehouseStock) {
    const warehouse = data.warehouses.find(
      (candidate) => candidate.id === stock.warehouseId
    );
    add({
      id: `negative-stock-${stock.itemSku}-${stock.warehouseId}`,
      severity: 'high',
      category: 'inventory',
      title: `${stock.itemSku} has negative stock at ${warehouse?.name ?? stock.warehouseId}.`,
      detail: `Warehouse quantity is ${stock.onHand}; review stock-moving documents.`,
      itemSku: stock.itemSku,
    });
  }

  const cash = cashPosition(data);
  if (cash.cash < 0) {
    add({
      id: 'negative-cash',
      severity: 'high',
      category: 'ledger',
      title: 'Cash on hand is negative.',
      detail: `Cash account 111 is ${formatVnd(cash.cash)}; review receipt and payment postings.`,
    });
  }
  if (cash.bank < 0) {
    add({
      id: 'negative-bank',
      severity: 'high',
      category: 'ledger',
      title: 'Bank balance is negative.',
      detail: `Bank account 112 is ${formatVnd(cash.bank)}; review payments and reconciliation.`,
    });
  }

  const reconciliation = bankReconciliationSummary(data);
  if (reconciliation.unmatchedLines > 0) {
    add({
      id: 'unmatched-bank-lines',
      severity: 'medium',
      category: 'bank',
      title: `${reconciliation.unmatchedLines} bank statement line(s) need reconciliation.`,
      detail: 'Use suggestions, manual matching or ignore with a review note.',
    });
  }
  if (reconciliation.unmatchedDocuments > 0) {
    add({
      id: 'unmatched-ledger-cash',
      severity: 'medium',
      category: 'bank',
      title: `${reconciliation.unmatchedDocuments} approved cash movement(s) have no matched bank statement line.`,
      detail: 'Import or capture the missing statement activity before close.',
    });
  }

  const settlementRows = invoiceSettlementRows(data);
  const agedReceivables = settlementRows.filter(
    (row) =>
      row.invoice.direction === 'outbound' &&
      row.outstandingAmount > 0 &&
      row.ageDays > 30
  );
  if (agedReceivables.length > 0) {
    add({
      id: 'aged-receivables',
      severity: 'medium',
      category: 'receivable',
      title: `${agedReceivables.length} customer invoice(s) have been open for more than 30 days.`,
      detail: `Oldest exposed balance: ${formatVnd(
        Math.max(...agedReceivables.map((row) => row.outstandingAmount))
      )}.`,
      invoiceId: agedReceivables[0]?.invoice.id,
    });
  }
  const agedPayables = settlementRows.filter(
    (row) =>
      row.invoice.direction === 'inbound' &&
      row.outstandingAmount > 0 &&
      row.ageDays > 30
  );
  if (agedPayables.length > 0) {
    add({
      id: 'aged-payables',
      severity: 'medium',
      category: 'payable',
      title: `${agedPayables.length} supplier invoice(s) have been open for more than 30 days.`,
      detail: `Largest open supplier balance: ${formatVnd(
        Math.max(...agedPayables.map((row) => row.outstandingAmount))
      )}.`,
      invoiceId: agedPayables[0]?.invoice.id,
    });
  }

  const duplicateInvoices = new Set<string>();
  const seen = new Set<string>();
  for (const invoice of data.invoices) {
    const key = `${invoice.direction}:${invoice.number}:${invoice.partyId}`;
    if (seen.has(key)) duplicateInvoices.add(invoice.number);
    seen.add(key);
  }
  if (duplicateInvoices.size > 0) {
    add({
      id: 'duplicate-invoices',
      severity: 'high',
      category: 'e-invoice',
      title: `Possible duplicate invoice numbers: ${[...duplicateInvoices].join(', ')}.`,
      detail:
        'Confirm supplier/customer invoice references before posting corrections.',
    });
  }

  for (const invoice of data.invoices) {
    const sourceDocument = data.documents.find(
      (document) => document.id === invoice.documentId
    );
    if (
      (invoice.state === 'issued' || invoice.state === 'adjusted') &&
      sourceDocument?.status !== 'approved'
    ) {
      add({
        id: `unapproved-einvoice-source-${invoice.id}`,
        severity: 'high',
        category: 'e-invoice',
        title: `${invoice.number} is ${invoice.state} without an approved source document.`,
        detail:
          'Approve the source document first or correct the imported workspace state.',
        documentId: sourceDocument?.id,
        invoiceId: invoice.id,
      });
    }
    if (
      invoice.netAmount > 0 &&
      invoice.state !== 'cancelled' &&
      sourceDocument?.status === 'approved'
    ) {
      const closestRateDifference = [0, 5, 8, 10].reduce(
        (best, rate) =>
          Math.min(
            best,
            Math.abs(
              invoice.vatAmount - Math.round((invoice.netAmount * rate) / 100)
            )
          ),
        Number.POSITIVE_INFINITY
      );
      if (closestRateDifference > 1) {
        add({
          id: `vat-rate-${invoice.id}`,
          severity: 'medium',
          category: 'tax',
          title: `${invoice.number} does not match a standard VAT rate.`,
          detail: `Net ${formatVnd(invoice.netAmount)} and VAT ${formatVnd(invoice.vatAmount)} differ from 0%, 5%, 8% or 10% by more than integer rounding.`,
          documentId: sourceDocument.id,
          invoiceId: invoice.id,
        });
      }
    }
  }

  return findings;
}

export function reviewWorkspace(data: WorkspaceData): string[] {
  const hints = reviewFindings(data).map((finding) => finding.message);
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

export function normalizeWorkspaceData(data: WorkspaceData): WorkspaceData {
  const warehouses =
    Array.isArray(data.warehouses) && data.warehouses.length > 0
      ? data.warehouses
      : [{ id: 'warehouse-main', code: 'MAIN', name: 'Main warehouse' }];
  const warehouseStocks = Array.isArray(data.warehouseStocks)
    ? data.warehouseStocks
    : data.items.map((item) => ({
        warehouseId: warehouses[0].id,
        itemSku: item.sku,
        onHand: item.onHand,
      }));
  const bankStatementLines = Array.isArray(data.bankStatementLines)
    ? data.bankStatementLines
    : [];
  const notes = Array.isArray(data.notes) ? data.notes : [];
  const attachments = Array.isArray(data.attachments) ? data.attachments : [];
  const recurringTemplates = Array.isArray(data.recurringTemplates)
    ? data.recurringTemplates
    : [];
  const accountCodes = new Set(data.accounts.map((account) => account.code));
  const accounts = [
    ...data.accounts,
    ...TT99_ACCOUNTS.filter((account) => !accountCodes.has(account.code)),
  ];
  const fixedAssets = data.fixedAssets.map((asset) => ({
    ...asset,
    status: asset.status ?? 'active',
  }));
  return {
    ...data,
    accounts,
    fixedAssets,
    warehouses,
    warehouseStocks,
    bankStatementLines,
    notes,
    attachments,
    recurringTemplates,
  };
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
    Array.isArray(candidate.fixedAssets) &&
    (candidate.warehouses === undefined ||
      Array.isArray(candidate.warehouses)) &&
    (candidate.warehouseStocks === undefined ||
      Array.isArray(candidate.warehouseStocks)) &&
    (candidate.bankStatementLines === undefined ||
      Array.isArray(candidate.bankStatementLines))
  );
}

export interface PartyInput {
  role: PartyRole;
  name: string;
  taxCode: string;
  riskLevel: Party['riskLevel'];
}

export interface ItemInput {
  sku: string;
  name: string;
  unit: string;
  reorderPoint: number;
  unitCost: number;
}

export interface WarehouseInput {
  code: string;
  name: string;
}

export interface CompanyProfileInput {
  name: string;
  taxCode: string;
}

export function normalizeTaxCode(taxCode: string): string {
  return taxCode.replace(/[^0-9]/g, '');
}

export function validateTaxCode(taxCode: string): string | null {
  const normalized = normalizeTaxCode(taxCode);
  if (!/^\d{10}(\d{3})?$/.test(normalized)) {
    return 'Tax code must be 10 digits, or 13 digits with a branch suffix.';
  }
  return null;
}

export function validateCompanyProfileInput(
  input: CompanyProfileInput
): string[] {
  const errors: string[] = [];
  if (!input.name.trim()) errors.push('Company name is required.');
  if (input.name.trim().length > 200) {
    errors.push('Company name must be at most 200 characters.');
  }
  const taxCodeError = validateTaxCode(input.taxCode);
  if (taxCodeError) errors.push(taxCodeError);
  return errors;
}

export function validatePartyInput(
  data: WorkspaceData,
  input: PartyInput,
  existingPartyId?: string
): string[] {
  const errors: string[] = [];
  if (!input.name.trim()) errors.push('Party name is required.');
  if (input.name.trim().length > 200) {
    errors.push('Party name must be at most 200 characters.');
  }
  const taxCodeError = validateTaxCode(input.taxCode);
  if (taxCodeError) errors.push(taxCodeError);
  const normalized = normalizeTaxCode(input.taxCode);
  if (
    normalized &&
    data.parties.some(
      (party) =>
        party.id !== existingPartyId &&
        normalizeTaxCode(party.taxCode) === normalized
    )
  ) {
    errors.push('Another party already uses this tax code.');
  }
  return errors;
}

export function normalizeSku(sku: string): string {
  return sku.trim().toUpperCase();
}

export function validateSkuFormat(sku: string): boolean {
  return /^[A-Z0-9][A-Z0-9-]{0,31}$/.test(normalizeSku(sku));
}

export function validateItemInput(
  data: WorkspaceData,
  input: ItemInput,
  existingSku?: string
): string[] {
  const errors: string[] = [];
  const sku = normalizeSku(input.sku);
  if (!validateSkuFormat(sku)) {
    errors.push(
      'SKU must start with a letter or digit and use only letters, digits and dashes (at most 32 characters).'
    );
  }
  if (data.items.some((item) => item.sku === sku && item.sku !== existingSku)) {
    errors.push(`Item ${sku} already exists.`);
  }
  if (!input.name.trim()) errors.push('Item name is required.');
  if (!input.unit.trim()) errors.push('Item unit is required.');
  if (!Number.isInteger(input.reorderPoint) || input.reorderPoint < 0) {
    errors.push('Reorder point must be a non-negative integer.');
  }
  if (!Number.isInteger(input.unitCost) || input.unitCost < 0) {
    errors.push('Unit cost must be a non-negative integer đồng amount.');
  }
  return errors;
}

export function normalizeWarehouseCode(code: string): string {
  return code.trim().toUpperCase();
}

export function validateWarehouseInput(
  data: WorkspaceData,
  input: WarehouseInput,
  existingWarehouseId?: string
): string[] {
  const errors: string[] = [];
  const code = normalizeWarehouseCode(input.code);
  if (!/^[A-Z0-9][A-Z0-9-]{0,15}$/.test(code)) {
    errors.push(
      'Warehouse code must start with a letter or digit and use only letters, digits and dashes (at most 16 characters).'
    );
  }
  if (
    data.warehouses.some(
      (warehouse) =>
        warehouse.code === code && warehouse.id !== existingWarehouseId
    )
  ) {
    errors.push(`Warehouse code ${code} is already in use.`);
  }
  if (!input.name.trim()) errors.push('Warehouse name is required.');
  return errors;
}

export interface FixedAssetInput {
  code: string;
  name: string;
  cost: number;
  usefulLifeMonths: number;
}

export function normalizeAssetCode(code: string): string {
  return code.trim().toUpperCase();
}

export function validateFixedAssetInput(
  data: WorkspaceData,
  input: FixedAssetInput,
  existingAssetId?: string
): string[] {
  const errors: string[] = [];
  const code = normalizeAssetCode(input.code);
  if (!/^[A-Z0-9][A-Z0-9-]{0,15}$/.test(code)) {
    errors.push(
      'Asset code must start with a letter or digit and use only letters, digits and dashes (at most 16 characters).'
    );
  }
  if (
    data.fixedAssets.some(
      (asset) => asset.code === code && asset.id !== existingAssetId
    )
  ) {
    errors.push(`Asset code ${code} is already in use.`);
  }
  if (!input.name.trim()) errors.push('Asset name is required.');
  if (!Number.isInteger(input.cost) || input.cost <= 0) {
    errors.push('Asset cost must be a positive integer đồng amount.');
  }
  if (
    !Number.isInteger(input.usefulLifeMonths) ||
    input.usefulLifeMonths < 1 ||
    input.usefulLifeMonths > 600
  ) {
    errors.push(
      'Useful life must be a whole number of months between 1 and 600.'
    );
  }
  return errors;
}

export function assetDisposalAmounts(
  asset: Pick<FixedAsset, 'cost' | 'usefulLifeMonths' | 'elapsedMonths'>
): {
  accumulated: number;
  netBookValue: number;
} {
  return {
    accumulated: accumulatedDepreciation(asset),
    netBookValue: netBookValue(asset),
  };
}

export function assetDisposalEntries(asset: FixedAsset): Omit<Entry, 'id'>[] {
  const { accumulated, netBookValue } = assetDisposalAmounts(asset);
  const entries: Omit<Entry, 'id'>[] = [];
  if (accumulated > 0) {
    entries.push({
      accountCode: '214',
      debit: accumulated,
      credit: 0,
      memo: `${asset.code} reverse accumulated depreciation`,
    });
  }
  if (netBookValue > 0) {
    entries.push({
      accountCode: '811',
      debit: netBookValue,
      credit: 0,
      memo: `${asset.code} remaining book value written off`,
    });
  }
  entries.push({
    accountCode: '211',
    debit: 0,
    credit: asset.cost,
    memo: `${asset.code} derecognize asset cost`,
  });
  return entries;
}

export function validateAssetDisposalDocument(
  data: WorkspaceData,
  document: Pick<
    AccountingDocument,
    'type' | 'entries' | 'fixedAssetId' | 'status'
  >,
  excludeDocumentId?: string
): string[] {
  if (document.type !== 'assetDisposal') return [];
  const errors: string[] = [];
  if (!document.fixedAssetId) {
    errors.push('Disposal documents must reference a fixed asset.');
    return errors;
  }
  const asset = data.fixedAssets.find(
    (candidate) => candidate.id === document.fixedAssetId
  );
  if (!asset) {
    errors.push('Disposal target asset was not found.');
    return errors;
  }
  if ((asset.status ?? 'active') === 'disposed') {
    errors.push(`${asset.code} has already been disposed.`);
  }
  const openDuplicate = data.documents.some(
    (candidate) =>
      candidate.id !== excludeDocumentId &&
      candidate.type === 'assetDisposal' &&
      candidate.fixedAssetId === asset.id &&
      (candidate.status === 'draft' || candidate.status === 'pendingApproval')
  );
  if (openDuplicate) {
    errors.push(`${asset.code} already has an open disposal document.`);
  }
  const expected = assetDisposalEntries(asset);
  const actual = document.entries.map((entry) => ({
    accountCode: entry.accountCode,
    debit: entry.debit,
    credit: entry.credit,
  }));
  const expectedSimple = expected.map((entry) => ({
    accountCode: entry.accountCode,
    debit: entry.debit,
    credit: entry.credit,
  }));
  if (JSON.stringify(actual) !== JSON.stringify(expectedSimple)) {
    errors.push(
      'Disposal postings are stale or incorrect; recreate the disposal document for current cost and accumulated depreciation.'
    );
  }
  return [...new Set(errors)];
}

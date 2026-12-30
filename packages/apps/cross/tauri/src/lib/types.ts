export type AccountCategory =
  'asset' | 'liability' | 'equity' | 'revenue' | 'expense';

export type BalanceSide = 'debit' | 'credit';

export interface Account {
  code: string;
  name: string;
  category: AccountCategory;
  normalSide: BalanceSide;
  parentCode?: string;
}

export type PartyRole = 'customer' | 'supplier';

export interface Party {
  id: string;
  role: PartyRole;
  name: string;
  taxCode: string;
  riskLevel: 'low' | 'medium' | 'high';
}

export type DocumentType =
  | 'receipt'
  | 'payment'
  | 'purchaseInvoice'
  | 'salesInvoice'
  | 'inventoryAdjustment'
  | 'inventoryTransfer'
  | 'invoiceAdjustment'
  | 'invoiceCancellation'
  | 'assetDisposal'
  | 'vatSettlement'
  | 'incomeClosing'
  | 'openingBalance'
  | 'journal';

export type DocumentStatus =
  'draft' | 'pendingApproval' | 'approved' | 'cancelled';

export type EInvoiceState =
  'notApplicable' | 'draft' | 'issued' | 'cancelled' | 'adjusted';

export type InventoryAdjustmentDirection = 'increase' | 'decrease';

export type InvoiceCorrectionDirection = 'increase' | 'decrease';

export interface Entry {
  id: string;
  accountCode: string;
  debit: number;
  credit: number;
  memo: string;
}

export interface AccountingDocument {
  id: string;
  type: DocumentType;
  number: string;
  date: string;
  partyId?: string;
  description: string;
  status: DocumentStatus;
  eInvoiceState: EInvoiceState;
  itemSku?: string;
  quantity?: number;
  warehouseId?: string;
  transferWarehouseId?: string;
  adjustmentDirection?: InventoryAdjustmentDirection;
  settlementInvoiceId?: string;
  fixedAssetId?: string;
  correctedInvoiceId?: string;
  correctionDirection?: InvoiceCorrectionDirection;
  paymentTermsDays?: number;
  entries: Entry[];
  createdAt: string;
  approvedAt?: string;
}

export interface Invoice {
  id: string;
  documentId?: string;
  direction: 'inbound' | 'outbound';
  number: string;
  partyId: string;
  date: string;
  netAmount: number;
  vatAmount: number;
  paymentTermsDays?: number;
  state: Exclude<EInvoiceState, 'notApplicable'>;
}

export interface Item {
  sku: string;
  name: string;
  unit: string;
  onHand: number;
  reorderPoint: number;
  unitCost: number;
}

export interface FixedAsset {
  id: string;
  code: string;
  name: string;
  cost: number;
  usefulLifeMonths: number;
  elapsedMonths: number;
  status?: 'active' | 'disposed';
}

export interface Warehouse {
  id: string;
  code: string;
  name: string;
}

export interface WarehouseStock {
  warehouseId: string;
  itemSku: string;
  onHand: number;
}

export type BankStatementLineStatus = 'unmatched' | 'matched' | 'ignored';

export interface BankStatementLine {
  id: string;
  date: string;
  reference: string;
  description: string;
  amount: number;
  status: BankStatementLineStatus;
  documentId?: string;
}

export interface CompanyProfile {
  name: string;
  taxCode: string;
  currency: 'VND';
  accountingStandard: 'TT99/2025';
}

export type RecurringDocumentType = 'receipt' | 'payment' | 'journal';

export interface RecurringTemplateInput {
  label: string;
  type: RecurringDocumentType;
  partyId?: string;
  description: string;
  amount: number;
  debitAccount: string;
  creditAccount: string;
  nextDate: string;
}

export interface RecurringTemplate {
  id: string;
  label: string;
  type: RecurringDocumentType;
  partyId?: string;
  description: string;
  amount: number;
  debitAccount: string;
  creditAccount: string;
  nextDate: string;
  createdAt: string;
}

export interface DocumentNote {
  id: string;
  documentId: string;
  text: string;
  createdAt: string;
}

export interface DocumentAttachment {
  id: string;
  documentId: string;
  fileName: string;
  fileSize: number;
  mimeType?: string;
  sha256?: string;
  createdAt: string;
}

export interface WorkspaceData {
  schemaVersion: 1;
  company: CompanyProfile;
  accounts: Account[];
  parties: Party[];
  documents: AccountingDocument[];
  invoices: Invoice[];
  items: Item[];
  fixedAssets: FixedAsset[];
  warehouses: Warehouse[];
  warehouseStocks: WarehouseStock[];
  bankStatementLines: BankStatementLine[];
  notes: DocumentNote[];
  attachments: DocumentAttachment[];
  recurringTemplates: RecurringTemplate[];
}

export interface DocumentInput {
  type: DocumentType;
  number: string;
  date: string;
  partyId?: string;
  description: string;
  itemSku?: string;
  quantity?: number;
  warehouseId?: string;
  transferWarehouseId?: string;
  adjustmentDirection?: InventoryAdjustmentDirection;
  settlementInvoiceId?: string;
  fixedAssetId?: string;
  correctedInvoiceId?: string;
  correctionDirection?: InvoiceCorrectionDirection;
  paymentTermsDays?: number;
  entries: Entry[];
}

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  receipt: 'Receipt',
  payment: 'Payment',
  purchaseInvoice: 'Purchase invoice',
  salesInvoice: 'Sales invoice',
  inventoryAdjustment: 'Inventory adjustment',
  inventoryTransfer: 'Inventory transfer',
  invoiceAdjustment: 'E-invoice adjustment',
  invoiceCancellation: 'E-invoice cancellation',
  assetDisposal: 'Asset disposal',
  vatSettlement: 'VAT settlement',
  incomeClosing: 'Income closing',
  openingBalance: 'Opening balance',
  journal: 'Manual journal',
};

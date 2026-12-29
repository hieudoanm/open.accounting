export interface ModuleCard {
  title: string;
  summary: string;
  points: string[];
  tone: string;
}

export interface WorkflowStep {
  step: string;
  title: string;
  detail: string;
}

export const modules: ModuleCard[] = [
  {
    title: 'Cash and banking',
    summary:
      'Track cash receipts, payments, deposits, bank statements and loan drawdowns in one cashbook.',
    points: [
      'Receipt and payment vouchers',
      'Bank reconciliation',
      'Multi-currency balances',
    ],
    tone: 'bg-emerald-500',
  },
  {
    title: 'Purchasing and payables',
    summary:
      'Convert supplier invoices into controlled vouchers while keeping supplier aging visible.',
    points: [
      'Purchase invoices',
      'Supplier risk flags',
      'Payment approval trails',
    ],
    tone: 'bg-sky-500',
  },
  {
    title: 'Sales and receivables',
    summary:
      'Manage quotes, orders, sales invoices, collections and customer credit exposure together.',
    points: ['Quotes and orders', 'Customer aging', 'Revenue by channel'],
    tone: 'bg-violet-500',
  },
  {
    title: 'Electronic invoices',
    summary:
      'Model the lifecycle of inbound and outbound e-invoices with validation and retention states.',
    points: [
      'Validity checks',
      'Batch voucher creation',
      'Long-term archive status',
    ],
    tone: 'bg-rose-500',
  },
  {
    title: 'Inventory and costing',
    summary:
      'Control receipts, issues, transfers, stock counts and weighted-average cost assumptions.',
    points: ['Warehouse movements', 'Low-stock alerts', 'Cost of goods sold'],
    tone: 'bg-amber-500',
  },
  {
    title: 'Tax and compliance',
    summary:
      'Prepare VAT, corporate income tax and statutory report packs with review-ready evidence.',
    points: [
      'TT99-aware ledgers',
      'Declaration workflow',
      'Digital signature handoff',
    ],
    tone: 'bg-teal-500',
  },
  {
    title: 'Assets and tools',
    summary:
      'Register fixed assets and consumable tools, then schedule depreciation or allocation.',
    points: ['Asset register', 'Depreciation schedules', 'Movement history'],
    tone: 'bg-indigo-500',
  },
  {
    title: 'Reports and analytics',
    summary:
      'Build management, financial, cash, debt, inventory and cost reports from consistent entries.',
    points: [
      'Financial statements',
      '200+ report patterns',
      'Board-ready KPIs',
    ],
    tone: 'bg-fuchsia-500',
  },
];

export const workflow: WorkflowStep[] = [
  {
    step: '01',
    title: 'Capture',
    detail:
      'Invoices, bank movements, warehouse documents and manual journals enter through one controlled intake.',
  },
  {
    step: '02',
    title: 'Validate',
    detail:
      'Rules check balancing, tax rates, duplicate documents, supplier anomalies and missing approval evidence.',
  },
  {
    step: '03',
    title: 'Post',
    detail:
      'Approved vouchers update the general ledger, sub-ledgers, inventory positions and cash forecasts together.',
  },
  {
    step: '04',
    title: 'Explain',
    detail:
      'Dashboards and an assistant summarize movement, exceptions and recommended follow-up actions.',
  },
];

export const integrations = [
  'Tax authority declaration handoff',
  'Internet banking statement import',
  'E-invoice provider synchronization',
  'E-commerce revenue channels',
  'Digital signature evidence',
  'Spreadsheet import and export',
];

export const reportFamilies = [
  'Balance sheet',
  'Income statement',
  'Cash flow',
  'Receivable aging',
  'Payable aging',
  'Inventory valuation',
  'Cost analysis',
  'VAT ledger',
];

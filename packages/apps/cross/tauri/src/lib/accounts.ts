import type { Account } from './types';

export const TT99_ACCOUNTS: Account[] = [
  { code: '111', name: 'Cash on hand', category: 'asset', normalSide: 'debit' },
  {
    code: '112',
    name: 'Bank deposits',
    category: 'asset',
    normalSide: 'debit',
  },
  {
    code: '131',
    name: 'Trade receivables',
    category: 'asset',
    normalSide: 'debit',
  },
  { code: '156', name: 'Inventory', category: 'asset', normalSide: 'debit' },
  { code: '211', name: 'Fixed assets', category: 'asset', normalSide: 'debit' },
  {
    code: '214',
    name: 'Accumulated depreciation',
    category: 'asset',
    normalSide: 'credit',
  },
  {
    code: '331',
    name: 'Trade payables',
    category: 'liability',
    normalSide: 'credit',
  },
  {
    code: '3331',
    name: 'Output VAT payable',
    category: 'liability',
    normalSide: 'credit',
  },
  {
    code: '33311',
    name: 'Input VAT deductible',
    category: 'asset',
    normalSide: 'debit',
  },
  {
    code: '411',
    name: 'Owner capital',
    category: 'equity',
    normalSide: 'credit',
  },
  {
    code: '421',
    name: 'Retained earnings',
    category: 'equity',
    normalSide: 'credit',
  },
  {
    code: '511',
    name: 'Sales revenue',
    category: 'revenue',
    normalSide: 'credit',
  },
  {
    code: '632',
    name: 'Cost of goods sold',
    category: 'expense',
    normalSide: 'debit',
  },
  {
    code: '642',
    name: 'Administrative expenses',
    category: 'expense',
    normalSide: 'debit',
  },
  {
    code: '811',
    name: 'Other expenses',
    category: 'expense',
    normalSide: 'debit',
  },
];

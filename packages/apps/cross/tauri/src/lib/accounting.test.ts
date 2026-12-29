import { describe, expect, it } from 'vitest';

import {
  applyInventoryMovement,
  approvedDocuments,
  canTransition,
  canTransitionEInvoice,
  cashPosition,
  cashMovement,
  documentInvoiceAmounts,
  entriesBalance,
  formatVnd,
  incomeStatement,
  inventoryValue,
  isWorkspaceData,
  monthlyDepreciation,
  reviewWorkspace,
  taxSummary,
  trialBalance,
  trialBalanceTotals,
  validateDocument,
} from './accounting';
import { TT99_ACCOUNTS } from './accounts';
import { createSeedWorkspace } from './seed';
import type { Entry } from './types';

const balanced: Entry[] = [
  { id: '1', accountCode: '112', debit: 1000, credit: 0, memo: 'in' },
  { id: '2', accountCode: '411', debit: 0, credit: 1000, memo: 'capital' },
];

describe('double-entry validation', () => {
  it('accepts balanced integer entries', () => {
    expect(entriesBalance(balanced)).toBe(true);
    expect(validateDocument({ entries: balanced }, TT99_ACCOUNTS)).toEqual([]);
  });

  it('rejects negative, dual-sided and empty entry amounts', () => {
    const errors = validateDocument(
      {
        entries: [
          { id: '1', accountCode: '112', debit: -1, credit: 0, memo: 'bad' },
          { id: '2', accountCode: '411', debit: 1, credit: 1, memo: 'bad' },
          { id: '3', accountCode: '111', debit: 0, credit: 0, memo: 'bad' },
        ],
      },
      TT99_ACCOUNTS
    );
    expect(errors.join(' ')).toContain('negative');
    expect(errors.join(' ')).toContain('both debit and credit');
    expect(errors.join(' ')).toContain('needs a debit or credit');
  });

  it('requires positive integer quantities for inventory movements', () => {
    expect(
      validateDocument(
        { entries: balanced, itemSku: 'SKU-001', quantity: 0 },
        TT99_ACCOUNTS
      ).join(' ')
    ).toContain('positive integer quantity');
  });

  it('requires at least two lines', () => {
    expect(
      validateDocument({ entries: [balanced[0]] }, TT99_ACCOUNTS).join(' ')
    ).toContain('at least two');
  });

  it('rejects unbalanced, unknown and fractional entries', () => {
    const errors = validateDocument(
      {
        entries: [
          {
            id: '1',
            accountCode: '999',
            debit: 1000.5,
            credit: 0,
            memo: 'bad',
          },
          { id: '2', accountCode: '411', debit: 0, credit: 999, memo: 'bad' },
        ],
      },
      TT99_ACCOUNTS
    );
    expect(errors.join(' ')).toContain('balance');
    expect(errors.join(' ')).toContain('Unknown account');
    expect(errors.join(' ')).toContain('integer');
  });
});

describe('reports', () => {
  const workspace = createSeedWorkspace();

  it('builds a balanced trial balance from approved documents only', () => {
    const rows = trialBalance(workspace);
    const totals = trialBalanceTotals(rows);
    expect(approvedDocuments(workspace)).toHaveLength(2);
    expect(totals.debit).toBe(totals.credit);
    expect(rows.find((row) => row.account.code === '112')?.balance).toBe(
      2_000_000_000
    );
  });

  it('calculates income, cash and inventory positions', () => {
    expect(incomeStatement(workspace).revenue).toBe(800_000_000);
    expect(incomeStatement(workspace).profitBeforeTax).toBe(800_000_000);
    expect(cashPosition(workspace).total).toBe(2_000_000_000);
    expect(inventoryValue(workspace)).toBeGreaterThan(0);
  });
});

describe('operational summaries', () => {
  const workspace = createSeedWorkspace();

  it('derives invoice net and VAT amounts from posting lines', () => {
    const sales = workspace.documents.find(
      (document) => document.id === 'doc-sale-1'
    );
    const purchase = workspace.documents.find(
      (document) => document.id === 'doc-purchase-1'
    );
    expect(sales ? documentInvoiceAmounts(sales) : null).toEqual({
      net: 800_000_000,
      vat: 80_000_000,
    });
    expect(purchase ? documentInvoiceAmounts(purchase) : null).toEqual({
      net: 420_000_000,
      vat: 42_000_000,
    });
  });

  it('summarizes VAT from approved documents only', () => {
    expect(taxSummary(workspace)).toEqual({
      outputVat: 80_000_000,
      inputVat: 0,
      vatPayable: 80_000_000,
      netOutput: 800_000_000,
      netInput: 0,
    });
  });

  it('summarizes approved cash movement', () => {
    expect(cashMovement(workspace)).toEqual({
      receipts: 2_000_000_000,
      payments: 0,
      net: 2_000_000_000,
    });
  });

  it('applies purchase movements with weighted-average cost', () => {
    const purchase = workspace.documents.find(
      (document) => document.id === 'doc-purchase-1'
    );
    expect(purchase).toBeDefined();
    const moved = applyInventoryMovement(workspace.items, {
      ...purchase!,
      itemSku: 'SKU-001',
      quantity: 10,
    });
    const item = moved.find((candidate) => candidate.sku === 'SKU-001');
    expect(item?.onHand).toBe(830);
    expect(item?.unitCost).toBe(
      Math.round((820 * 145_000 + 420_000_000) / 830)
    );
  });

  it('applies sales movements and rejects insufficient stock', () => {
    const sale = workspace.documents.find(
      (document) => document.id === 'doc-sale-1'
    );
    expect(sale).toBeDefined();
    const moved = applyInventoryMovement(workspace.items, {
      ...sale!,
      itemSku: 'SKU-001',
      quantity: 20,
    });
    expect(moved.find((item) => item.sku === 'SKU-001')?.onHand).toBe(800);
    expect(() =>
      applyInventoryMovement(workspace.items, {
        ...sale!,
        itemSku: 'SKU-001',
        quantity: 10_000,
      })
    ).toThrow('only 820');
  });
});

describe('workflow and review', () => {
  it('controls document transitions', () => {
    expect(canTransition('draft', 'pendingApproval')).toBe(true);
    expect(canTransition('pendingApproval', 'approved')).toBe(true);
    expect(canTransition('approved', 'cancelled')).toBe(false);
    expect(canTransitionEInvoice('draft', 'issued')).toBe(true);
    expect(canTransitionEInvoice('issued', 'adjusted')).toBe(true);
    expect(canTransitionEInvoice('cancelled', 'issued')).toBe(false);
    expect(canTransitionEInvoice('notApplicable', 'issued')).toBe(false);
  });

  it('produces offline review hints', () => {
    const hints = reviewWorkspace(createSeedWorkspace());
    expect(hints.join(' ')).toContain('waiting for approval');
    expect(hints.join(' ')).toContain('Low stock');
  });

  it('detects invalid documents and duplicate invoices', () => {
    const workspace = createSeedWorkspace();
    workspace.documents[0].entries[0].debit = 1;
    workspace.invoices.push({ ...workspace.invoices[0], id: 'duplicate' });
    const hints = reviewWorkspace(workspace).join(' ');
    expect(hints).toContain('fail double-entry validation');
    expect(hints).toContain('duplicate invoice');
  });

  it('returns a clean hint when no exceptions exist and rejects unknown statuses', () => {
    const workspace = createSeedWorkspace();
    workspace.documents = workspace.documents.filter(
      (document) => document.status === 'approved'
    );
    workspace.parties = workspace.parties.filter(
      (party) => party.riskLevel !== 'high'
    );
    workspace.items = workspace.items.map((item) => ({
      ...item,
      onHand: item.reorderPoint,
    }));
    expect(reviewWorkspace(workspace)).toEqual([
      'No offline review exceptions detected.',
    ]);
    expect(canTransition('cancelled', 'draft')).toBe(false);
    expect(canTransition('draft', 'approved')).toBe(false);
  });

  it('calculates straight-line monthly depreciation in integer dong', () => {
    expect(monthlyDepreciation(720_000_000, 96)).toBe(7_500_000);
    expect(monthlyDepreciation(100, 0)).toBe(0);
  });
});

describe('workspace format', () => {
  it('recognizes seed workspaces and formats VND without decimals', () => {
    expect(isWorkspaceData(createSeedWorkspace())).toBe(true);
    expect(isWorkspaceData({ schemaVersion: 1 })).toBe(false);
    expect(formatVnd(1_234_567)).toContain('1.234.567');
  });
});

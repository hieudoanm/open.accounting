import { describe, expect, it } from 'vitest';

import {
  accumulatedDepreciation,
  searchDocuments,
  invoiceDueDate,
  validatePaymentTerms,
  auditTrail,
  csvEscape,
  trialBalanceCsv,
  generalLedgerCsv,
  invoiceSettlementCsv,
  amountInWords,
  applyInventoryMovement,
  approvedDocuments,
  bankReconciliationSummary,
  bankStatementMatchSuggestions,
  buildInvoiceCorrectionDocumentInput,
  canTransition,
  canTransitionEInvoice,
  cashFlowReport,
  cashPosition,
  cashMovement,
  depreciationAmountForMonth,
  documentInvoiceAmounts,
  documentSettlementAmount,
  effectiveInvoiceAmounts,
  effectiveInvoiceGross,
  entriesBalance,
  formatVnd,
  incomeStatement,
  inventoryValue,
  invoiceAgingBucket,
  invoiceCorrectionGrossAmount,
  itemStockCard,
  inventoryValuationReport,
  cashFlowForecast,
  monthlyIncomeTrend,
  invoiceSettlementRows,
  documentAttachments,
  validateDocumentAttachment,
  documentNotes,
  advanceRecurringDate,
  dueRecurringTemplates,
  recurringDocumentInput,
  validateRecurringTemplate,
  validateDocumentNote,
  isWorkspaceData,
  monthlyDepreciation,
  netBookValue,
  normalizeWorkspaceData,
  parseBankStatementCsv,
  reorderSuggestions,
  reviewFindings,
  reviewWorkspace,
  signedInvoiceCorrectionAmounts,
  sumEntries,
  unmatchedCashMovementDocuments,
  taxSummary,
  trialBalance,
  trialBalanceTotals,
  validateBankStatementLineBatch,
  validateBankStatementLineInput,
  assetDisposalAmounts,
  assetDisposalEntries,
  validateAssetDisposalDocument,
  balanceSheet,
  openingBalanceEntries,
  partyStatement,
  validateCashLiquidity,
  validateVatPaymentDocument,
  vatPaymentEntries,
  validateOpeningBalanceDocument,
  incomeClosingAmounts,
  incomeClosingEntries,
  validateIncomeClosingDocument,
  validateVatSettlementDocument,
  vatSettlementAmounts,
  vatSettlementEntries,
  accountLedgerPosition,
  generalLedger,
  validateCompanyProfileInput,
  validateFixedAssetInput,
  validateItemInput,
  validatePartyInput,
  validateWarehouseInput,
  validateBankStatementMatch,
  validateDocument,
  validateDepreciationDocument,
  validateInventoryAdjustment,
  validateInventoryTransfer,
  validateInvoiceCorrection,
  validateInvoiceSettlement,
  warehouseStockQuantity,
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
    expect(approvedDocuments(workspace)).toHaveLength(6);
    expect(totals.debit).toBe(totals.credit);
    expect(rows.find((row) => row.account.code === '112')?.balance).toBe(
      2_235_000_000
    );
  });

  it('calculates income, cash and inventory positions', () => {
    expect(incomeStatement(workspace).revenue).toBe(800_000_000);
    expect(incomeStatement(workspace).profitBeforeTax).toBe(650_000_000);
    expect(cashPosition(workspace).total).toBe(2_235_000_000);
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
      inputVat: 15_000_000,
      vatPayable: 65_000_000,
      netOutput: 800_000_000,
      netInput: 150_000_000,
    });
  });

  it('summarizes approved cash movement', () => {
    expect(cashMovement(workspace)).toEqual({
      receipts: 2_300_000_000,
      payments: 65_000_000,
      net: 2_235_000_000,
    });
  });

  it('classifies direct cash flow across approved documents', () => {
    expect(cashFlowReport(workspace)).toEqual({
      operating: {
        inflow: 300_000_000,
        outflow: 65_000_000,
        net: 235_000_000,
      },
      investing: { inflow: 0, outflow: 0, net: 0 },
      financing: {
        inflow: 2_000_000_000,
        outflow: 0,
        net: 2_000_000_000,
      },
      net: 2_235_000_000,
    });
  });

  it('ignores cash-to-bank transfers in total cash flow', () => {
    const transferred = {
      ...workspace,
      documents: [
        ...workspace.documents,
        {
          id: 'doc-transfer-test',
          type: 'journal' as const,
          number: 'JV-TRANSFER',
          date: '2026-12-20',
          description: 'Cash to bank transfer',
          status: 'approved' as const,
          eInvoiceState: 'notApplicable' as const,
          createdAt: '2026-12-20T00:00:00.000Z',
          entries: [
            {
              id: 'cash-in',
              accountCode: '111',
              debit: 10_000_000,
              credit: 0,
              memo: 'Cash increase',
            },
            {
              id: 'bank-out',
              accountCode: '112',
              debit: 0,
              credit: 10_000_000,
              memo: 'Bank decrease',
            },
          ],
        },
      ],
    };
    expect(cashFlowReport(transferred).net).toBe(2_235_000_000);
  });

  it('applies purchase movements with weighted-average cost', () => {
    const purchase = workspace.documents.find(
      (document) => document.id === 'doc-purchase-1'
    );
    expect(purchase).toBeDefined();
    const moved = applyInventoryMovement(workspace, {
      ...purchase!,
      itemSku: 'SKU-001',
      quantity: 10,
      warehouseId: 'warehouse-main',
    });
    const item = moved.items.find((candidate) => candidate.sku === 'SKU-001');
    expect(item?.onHand).toBe(830);
    expect(
      moved.warehouseStocks.find(
        (stock) =>
          stock.itemSku === 'SKU-001' && stock.warehouseId === 'warehouse-main'
      )?.onHand
    ).toBe(810);
    expect(item?.unitCost).toBe(
      Math.round((820 * 145_000 + 420_000_000) / 830)
    );
  });

  it('applies sales movements and rejects insufficient stock', () => {
    const sale = workspace.documents.find(
      (document) => document.id === 'doc-sale-1'
    );
    expect(sale).toBeDefined();
    const moved = applyInventoryMovement(workspace, {
      ...sale!,
      itemSku: 'SKU-001',
      quantity: 20,
      warehouseId: 'warehouse-main',
    });
    expect(moved.items.find((item) => item.sku === 'SKU-001')?.onHand).toBe(
      800
    );
    expect(
      moved.warehouseStocks.find(
        (stock) =>
          stock.itemSku === 'SKU-001' && stock.warehouseId === 'warehouse-main'
      )?.onHand
    ).toBe(780);
    expect(() =>
      applyInventoryMovement(workspace, {
        ...sale!,
        itemSku: 'SKU-001',
        quantity: 10_000,
        warehouseId: 'warehouse-main',
      })
    ).toThrow('only 800');
  });
});

describe('warehouse-aware inventory adjustments', () => {
  it('validates and applies the seeded decrease at warehouse level', () => {
    const workspace = createSeedWorkspace();
    const adjustment = workspace.documents.find(
      (document) => document.id === 'doc-adjustment-1'
    );
    expect(adjustment).toBeDefined();
    expect(validateInventoryAdjustment(workspace, adjustment!)).toEqual([]);
    const moved = applyInventoryMovement(workspace, adjustment!);
    const movedWorkspace = { ...workspace, ...moved };
    expect(moved.items.find((item) => item.sku === 'SKU-002')?.onHand).toBe(
      200
    );
    expect(
      warehouseStockQuantity(movedWorkspace, 'SKU-002', 'warehouse-main')
    ).toBe(200);
    expect(
      warehouseStockQuantity(movedWorkspace, 'SKU-002', 'warehouse-north')
    ).toBe(0);
  });

  it('applies increase adjustments using inventory and offset accounts', () => {
    const workspace = createSeedWorkspace();
    const adjustment = workspace.documents.find(
      (document) => document.id === 'doc-adjustment-1'
    );
    const increase = {
      ...adjustment!,
      adjustmentDirection: 'increase' as const,
      entries: [
        {
          id: 'inventory-in',
          accountCode: '156',
          debit: 520_000,
          credit: 0,
          memo: 'Inventory increase',
        },
        {
          id: 'offset',
          accountCode: '642',
          debit: 0,
          credit: 520_000,
          memo: 'Adjustment offset',
        },
      ],
    };
    expect(validateInventoryAdjustment(workspace, increase)).toEqual([]);
    const moved = applyInventoryMovement(workspace, increase);
    expect(
      warehouseStockQuantity(
        { ...workspace, ...moved },
        'SKU-002',
        'warehouse-main'
      )
    ).toBe(220);
  });

  it('rejects invalid adjustment postings and insufficient warehouse stock', () => {
    const workspace = createSeedWorkspace();
    const adjustment = workspace.documents.find(
      (document) => document.id === 'doc-adjustment-1'
    );
    expect(
      validateInventoryAdjustment(workspace, {
        ...adjustment!,
        entries: adjustment!.entries.map((entry) =>
          entry.accountCode === '642' ? { ...entry, debit: 500_000 } : entry
        ),
      }).join(' ')
    ).toContain('adjustment expense');
    expect(() =>
      applyInventoryMovement(workspace, {
        ...adjustment!,
        warehouseId: 'warehouse-north',
      })
    ).toThrow('only 0');
  });

  it('checks sales availability in the selected warehouse rather than aggregate stock', () => {
    const workspace = createSeedWorkspace();
    const sale = workspace.documents.find(
      (document) => document.id === 'doc-sale-1'
    );
    expect(() =>
      applyInventoryMovement(workspace, {
        ...sale!,
        itemSku: 'SKU-001',
        quantity: 25,
        warehouseId: 'warehouse-north',
      })
    ).toThrow('only 20');
  });
});

describe('bank statement reconciliation', () => {
  it('suggests exact signed matches without reusing documents', () => {
    const workspace = createSeedWorkspace();
    const suggestions = bankStatementMatchSuggestions(workspace);
    expect(suggestions.get('bank-line-2')).toBe('doc-settle-sale-1');
    expect(suggestions.get('bank-line-3')).toBe('doc-settle-purchase-1');
    expect(suggestions.has('bank-line-4')).toBe(false);
  });

  it('summarizes matched, unmatched and ledger-side exceptions', () => {
    const workspace = createSeedWorkspace();
    expect(bankReconciliationSummary(workspace)).toEqual({
      matchedLines: 1,
      unmatchedLines: 3,
      ignoredLines: 0,
      unmatchedDocuments: 2,
      statementNet: 2_232_500_000,
      ledgerNet: 2_235_000_000,
    });
    expect(
      unmatchedCashMovementDocuments(workspace).map((document) => document.id)
    ).toEqual(['doc-settle-sale-1', 'doc-settle-purchase-1']);
  });

  it('validates manual statement matches by signed amount and document reuse', () => {
    const workspace = createSeedWorkspace();
    expect(
      validateBankStatementMatch(workspace, 'bank-line-2', 'doc-settle-sale-1')
    ).toEqual([]);
    expect(
      validateBankStatementMatch(
        workspace,
        'bank-line-2',
        'doc-settle-purchase-1'
      ).join(' ')
    ).toContain('same signed cash amount');
    workspace.bankStatementLines = workspace.bankStatementLines.map((line) =>
      line.id === 'bank-line-2'
        ? {
            ...line,
            status: 'matched' as const,
            documentId: 'doc-settle-sale-1',
          }
        : line
    );
    expect(
      validateBankStatementMatch(
        workspace,
        'bank-line-3',
        'doc-settle-sale-1'
      ).join(' ')
    ).toContain('same signed cash amount');
  });

  it('validates manually entered statement lines and duplicate references', () => {
    const workspace = createSeedWorkspace();
    expect(
      validateBankStatementLineInput(workspace, {
        date: '2026-12-29',
        reference: 'BANK-NEW-1',
        description: 'Customer transfer',
        amount: 10_000_000,
      })
    ).toEqual([]);
    expect(
      validateBankStatementLineInput(workspace, {
        date: '2026-12-29',
        reference: 'BANK-RC-0002',
        description: 'Duplicate reference',
        amount: 10_000_000,
      }).join(' ')
    ).toContain('already exists');
    expect(
      validateBankStatementLineInput(workspace, {
        date: '2026-12-29',
        reference: 'BANK-ZERO',
        description: 'Zero amount',
        amount: 0,
      }).join(' ')
    ).toContain('non-zero integer');
  });
});

describe('as-of settlement reconstruction and statement periods', () => {
  it('reconstructs aging as of a date before a settlement was approved', () => {
    const data = createSeedWorkspace();
    const settlement = data.documents.find(
      (document) => document.settlementInvoiceId === 'inv-out-1'
    );
    expect(settlement).toBeDefined();
    const approvedDate =
      settlement!.approvedAt?.slice(0, 10) ?? settlement!.date;

    const beforeSettlement = invoiceSettlementRows(
      data,
      new Date(new Date(`${approvedDate}T00:00:00Z`).getTime() - 86_400_000)
    ).find((row) => row.invoice.id === 'inv-out-1');
    expect(beforeSettlement!.settledAmount).toBe(0);
    expect(beforeSettlement!.outstandingAmount).toBe(
      beforeSettlement!.grossAmount
    );
    expect(beforeSettlement!.settlementStatus).toBe('open');

    const afterSettlement = invoiceSettlementRows(
      data,
      new Date(`${approvedDate}T12:00:00Z`)
    ).find((row) => row.invoice.id === 'inv-out-1');
    expect(afterSettlement!.settledAmount).toBe(300_000_000);
  });

  it('excludes invoices approved after the as-of date', () => {
    const data = createSeedWorkspace();
    const source = data.documents.find((document) =>
      data.invoices.some(
        (invoice) =>
          invoice.documentId === document.id && invoice.id === 'inv-out-1'
      )
    );
    const approvedDate = source!.approvedAt?.slice(0, 10) ?? source!.date;
    const rows = invoiceSettlementRows(
      data,
      new Date(new Date(`${approvedDate}T00:00:00Z`).getTime() - 86_400_000)
    );
    expect(rows.some((row) => row.invoice.id === 'inv-out-1')).toBe(false);
  });

  it('scopes party statements to a period with opening balance carry-forward', () => {
    const data = createSeedWorkspace();
    const allTime = partyStatement(data, 'customer-1');
    const dates = allTime!.rows.map((row) => row.date).sort();
    const firstMonth = dates[0].slice(0, 7);
    const end = new Date(
      Date.UTC(Number(firstMonth.slice(0, 4)), Number(firstMonth.slice(5)), 0)
    )
      .toISOString()
      .slice(0, 10);
    const period = { start: `${firstMonth}-01`, end };
    const scoped = partyStatement(data, 'customer-1', period);

    expect(scoped!.openingBalance).toBeDefined();
    const expectedOpening = allTime!.rows
      .filter((row) => row.date < period.start)
      .reduce((total, row) => total + row.debit - row.credit, 0);
    expect(scoped!.openingBalance).toBe(expectedOpening + 0);
    expect(
      scoped!.rows.every(
        (row) => row.date >= period.start && row.date <= period.end
      )
    ).toBe(true);

    let balance = scoped!.openingBalance!;
    for (const row of scoped!.rows) {
      balance += row.debit - row.credit;
      expect(row.balance).toBe(balance);
    }
    expect(scoped!.closingBalance).toBe(balance);

    // running balances align with the all-time statement for shared documents
    for (const row of scoped!.rows) {
      const matching = allTime!.rows.find(
        (candidate) => candidate.documentId === row.documentId
      );
      expect(matching!.balance).toBe(row.balance);
    }
  });

  it('keeps all-time statement behaviour when no period is given', () => {
    const data = createSeedWorkspace();
    const statement = partyStatement(data, 'customer-1');
    expect(statement!.openingBalance).toBeUndefined();
    expect(statement!.closingBalance).toBe(580_000_000);
  });
});

describe('document notes', () => {
  it('validates note target and text', () => {
    const data = createSeedWorkspace();
    const documentId = data.documents[0].id;
    expect(validateDocumentNote(data, { documentId, text: 'ok' })).toEqual([]);
    expect(
      validateDocumentNote(data, { documentId, text: '   ' }).join(' ')
    ).toContain('empty');
    expect(
      validateDocumentNote(data, { documentId: 'missing', text: 'ok' }).join(
        ' '
      )
    ).toContain('existing document');
    expect(
      validateDocumentNote(data, { documentId, text: 'x'.repeat(1001) }).join(
        ' '
      )
    ).toContain('1000');
  });

  it('lists notes for a document in chronological order', () => {
    const data = createSeedWorkspace();
    const documentId = data.documents[0].id;
    const noted = {
      ...data,
      notes: [
        {
          id: 'n2',
          documentId,
          text: 'second',
          createdAt: '2026-12-02T10:00:00Z',
        },
        {
          id: 'n1',
          documentId,
          text: 'first',
          createdAt: '2026-12-01T10:00:00Z',
        },
        {
          id: 'n3',
          documentId: 'other',
          text: 'elsewhere',
          createdAt: '2026-12-01T10:00:00Z',
        },
      ],
    };
    const notes = documentNotes(noted, documentId);
    expect(notes.map((note) => note.id)).toEqual(['n1', 'n2']);
  });

  it('defaults missing notes arrays for legacy workspaces', () => {
    const data = createSeedWorkspace() as unknown as Record<string, unknown>;
    delete data.notes;
    const normalized = normalizeWorkspaceData(
      data as unknown as ReturnType<typeof createSeedWorkspace>
    );
    expect(normalized.notes).toEqual([]);
  });
});

describe('document attachments', () => {
  it('validates attachment target, file name and size', () => {
    const data = createSeedWorkspace();
    const documentId = data.documents[0].id;
    expect(
      validateDocumentAttachment(data, {
        documentId,
        fileName: 'invoice.pdf',
        fileSize: 1024,
      })
    ).toEqual([]);
    expect(
      validateDocumentAttachment(data, {
        documentId,
        fileName: '  ',
        fileSize: 1,
      }).join(' ')
    ).toContain('empty');
    expect(
      validateDocumentAttachment(data, {
        documentId: 'missing',
        fileName: 'invoice.pdf',
        fileSize: 1,
      }).join(' ')
    ).toContain('existing document');
    expect(
      validateDocumentAttachment(data, {
        documentId,
        fileName: 'invoice.pdf',
        fileSize: -1,
      }).join(' ')
    ).toContain('non-negative');
    expect(
      validateDocumentAttachment(data, {
        documentId,
        fileName: 'x'.repeat(256),
        fileSize: 1,
      }).join(' ')
    ).toContain('255');
  });

  it('lists attachments for a document in chronological order', () => {
    const data = createSeedWorkspace();
    const documentId = data.documents[0].id;
    const attached = {
      ...data,
      attachments: [
        {
          id: 'a2',
          documentId,
          fileName: 'second.pdf',
          fileSize: 200,
          createdAt: '2026-12-02T10:00:00Z',
        },
        {
          id: 'a1',
          documentId,
          fileName: 'first.pdf',
          fileSize: 100,
          createdAt: '2026-12-01T10:00:00Z',
        },
        {
          id: 'a3',
          documentId: 'other',
          fileName: 'elsewhere.pdf',
          fileSize: 50,
          createdAt: '2026-12-01T10:00:00Z',
        },
      ],
    };
    const attachments = documentAttachments(attached, documentId);
    expect(attachments.map((attachment) => attachment.id)).toEqual([
      'a1',
      'a2',
    ]);
  });

  it('defaults missing attachments arrays for legacy workspaces', () => {
    const data = createSeedWorkspace() as unknown as Record<string, unknown>;
    delete data.attachments;
    const normalized = normalizeWorkspaceData(
      data as unknown as ReturnType<typeof createSeedWorkspace>
    );
    expect(normalized.attachments).toEqual([]);
  });
});

describe('recurring templates', () => {
  const templateInput = {
    label: 'Office rent',
    type: 'payment' as const,
    description: 'Monthly lease',
    amount: 25_000_000,
    debitAccount: '642',
    creditAccount: '112',
    nextDate: '2026-12-05',
  };

  it('validates template inputs', () => {
    const data = createSeedWorkspace();
    expect(validateRecurringTemplate(data, templateInput)).toEqual([]);
    expect(
      validateRecurringTemplate(data, { ...templateInput, label: ' ' }).join(
        ' '
      )
    ).toContain('label');
    expect(
      validateRecurringTemplate(data, { ...templateInput, amount: 0 }).join(' ')
    ).toContain('positive integer');
    expect(
      validateRecurringTemplate(data, {
        ...templateInput,
        debitAccount: '999',
      }).join(' ')
    ).toContain('chart of accounts');
    expect(
      validateRecurringTemplate(data, {
        ...templateInput,
        creditAccount: '642',
      }).join(' ')
    ).toContain('differ');
    expect(
      validateRecurringTemplate(data, {
        ...templateInput,
        partyId: 'missing',
      }).join(' ')
    ).toContain('Party');
  });

  it('builds balanced two-entry document inputs', () => {
    const data = createSeedWorkspace();
    const template = {
      id: 'recurring-x',
      ...templateInput,
      createdAt: '2026-12-01T00:00:00Z',
    };
    const input = recurringDocumentInput(template, '2026-12-05');
    expect(input.type).toBe('payment');
    expect(input.number).toBe('REC-2026-12-NG-X');
    expect(input.entries).toHaveLength(2);
    expect(input.entries[0]).toMatchObject({
      accountCode: '642',
      debit: 25_000_000,
      credit: 0,
    });
    expect(input.entries[1]).toMatchObject({
      accountCode: '112',
      debit: 0,
      credit: 25_000_000,
    });
    expect(validateDocument(input, data.accounts)).toEqual([]);
  });

  it('finds due templates ordered by next date', () => {
    const data = createSeedWorkspace();
    expect(dueRecurringTemplates(data, '2026-12-31')).toEqual([]);
    expect(
      dueRecurringTemplates(data, '2027-01-05').map((template) => template.id)
    ).toEqual(['recurring-rent']);
  });

  it('advances dates month by month clamping to month end', () => {
    expect(advanceRecurringDate('2026-01-31')).toBe('2026-02-28');
    expect(advanceRecurringDate('2026-12-05')).toBe('2027-01-05');
    expect(advanceRecurringDate('2024-01-31')).toBe('2024-02-29');
  });

  it('defaults missing template arrays for legacy workspaces', () => {
    const data = createSeedWorkspace() as unknown as Record<string, unknown>;
    delete data.recurringTemplates;
    const normalized = normalizeWorkspaceData(
      data as unknown as ReturnType<typeof createSeedWorkspace>
    );
    expect(normalized.recurringTemplates).toEqual([]);
  });
});

describe('monthly income trend', () => {
  it('builds trailing monthly series ending at the latest document month', () => {
    const data = createSeedWorkspace();
    const trend = monthlyIncomeTrend(data, 6);
    expect(trend).toHaveLength(6);
    const months = trend.map((point) => point.month);
    expect(months[months.length - 1]).toBe('2026-12');
    expect(months[0]).toBe('2026-07');
    const november = trend.find((point) => point.month === '2026-11');
    expect(november!.revenue).toBe(800_000_000);
    const december = trend.find((point) => point.month === '2026-12');
    expect(december!.revenue).toBe(0);
    expect(december!.expenses).toBeGreaterThan(0);
    expect(december!.profitBeforeTax).toBe(
      december!.revenue - december!.expenses
    );
  });

  it('returns an empty series without approved documents', () => {
    const data = createSeedWorkspace();
    const draftOnly = {
      ...data,
      documents: data.documents.map((document) => ({
        ...document,
        status: 'draft' as const,
      })),
    };
    expect(monthlyIncomeTrend(draftOnly)).toEqual([]);
  });
});

describe('cash flow forecast', () => {
  it('projects open invoices into their due-date months', () => {
    const data = createSeedWorkspace();
    const asOf = new Date('2026-12-29T00:00:00Z');
    const forecast = cashFlowForecast(data, 4, asOf);
    expect(forecast).toHaveLength(4);
    expect(forecast[0].month).toBe('2026-12');

    // inv-out-1 receivable (580m open, due 2026-12-08 at default 30-day
    // terms) lands in december; inv-in-2 payable (100m open, due
    // 2027-01-04) lands in january
    expect(forecast[0].expectedInflow).toBeGreaterThanOrEqual(580_000_000);
    const january = forecast[1];
    expect(january.expectedOutflow).toBeGreaterThanOrEqual(100_000_000);

    // recurring rent (25m payment, next due 2027-01-05) hits january onward
    expect(january.expectedOutflow).toBeGreaterThanOrEqual(25_000_000);
    const february = forecast[2];
    expect(february.expectedOutflow).toBeGreaterThanOrEqual(25_000_000);

    // projected balances run cumulatively from the current cash position
    const start = cashPosition(data).total;
    let expected = start + forecast[0].net;
    expect(forecast[0].projectedBalance).toBe(expected);
    expected += forecast[1].net;
    expect(forecast[1].projectedBalance).toBe(expected);
  });

  it('honours explicit payment terms when placing open invoices', () => {
    const data = createSeedWorkspace();
    const extended = {
      ...data,
      invoices: data.invoices.map((invoice) =>
        invoice.id === 'inv-out-1'
          ? { ...invoice, paymentTermsDays: 90 }
          : invoice
      ),
    };
    const asOf = new Date('2026-12-29T00:00:00Z');
    const forecast = cashFlowForecast(extended, 4, asOf);
    // 90-day terms push the 2026-11-08 invoice to 2027-02-06 — february
    expect(forecast[0].expectedInflow).toBeLessThan(580_000_000);
    expect(forecast[2].expectedInflow).toBeGreaterThanOrEqual(580_000_000);
  });

  it('ignores recurring journals that do not touch cash accounts', () => {
    const data = createSeedWorkspace();
    const withJournal = {
      ...data,
      recurringTemplates: [
        {
          id: 'recurring-journal',
          label: 'Allocation',
          type: 'journal' as const,
          description: 'Non-cash allocation',
          amount: 9_000_000,
          debitAccount: '642',
          creditAccount: '335',
          nextDate: '2026-12-01',
          createdAt: '2026-12-01T00:00:00Z',
        },
      ],
    };
    const asOf = new Date('2026-12-29T00:00:00Z');
    const withJournalForecast = cashFlowForecast(withJournal, 2, asOf);
    const plain = cashFlowForecast(data, 2, asOf);
    expect(withJournalForecast[0].expectedOutflow).toBe(
      plain[0].expectedOutflow
    );
  });
});

describe('inventory valuation report', () => {
  it('values per-warehouse quantities at item weighted-average cost', () => {
    const data = createSeedWorkspace();
    const report = inventoryValuationReport(data);
    expect(report.rows).toHaveLength(data.items.length);
    for (const row of report.rows) {
      const expectedQuantity = row.quantities.reduce(
        (total, entry) => total + entry.onHand,
        0
      );
      expect(row.totalQuantity).toBe(expectedQuantity);
      expect(row.totalQuantity).toBe(row.item.onHand);
      expect(row.totalValue).toBe(row.totalQuantity * row.unitCost);
    }
    expect(report.warehouseTotals).toHaveLength(data.warehouses.length);
    const warehouseSum = report.warehouseTotals.reduce(
      (total, entry) => total + entry.value,
      0
    );
    expect(warehouseSum).toBe(report.totalValue);
    expect(report.totalValue).toBe(inventoryValue(data));
  });

  it('matches the inventory ledger position in the seed', () => {
    const data = createSeedWorkspace();
    const report = inventoryValuationReport(data);
    const ledger = accountLedgerPosition(data, '156');
    expect(report.totalValue).toBe(ledger.balance);
  });
});

describe('item stock card', () => {
  it('derives opening quantities retroactively and runs balances forward', () => {
    const seed = createSeedWorkspace();
    const data = {
      ...seed,
      documents: seed.documents.map((document) =>
        document.itemSku
          ? {
              ...document,
              status: 'approved' as const,
              approvedAt: `${document.date}T09:00:00.000Z`,
            }
          : document
      ),
    };
    const card = itemStockCard(data, 'SKU-002');
    expect(card).not.toBeNull();
    expect(card!.rows.length).toBeGreaterThan(0);

    const net = card!.rows.reduce(
      (total, row) => total + row.quantityIn - row.quantityOut,
      0
    );
    expect(card!.openingQuantity + net).toBe(card!.closingQuantity);
    expect(card!.closingQuantity).toBe(
      data.items.find((item) => item.sku === 'SKU-002')!.onHand
    );

    let balance = card!.openingQuantity;
    for (const row of card!.rows) {
      balance += row.quantityIn - row.quantityOut;
      expect(row.balance).toBe(balance);
    }
    // chronological ordering
    for (let index = 1; index < card!.rows.length; index += 1) {
      expect(
        card!.rows[index].date.localeCompare(card!.rows[index - 1].date)
      ).toBeGreaterThanOrEqual(0);
    }
  });

  it('scopes movements per warehouse including transfers', () => {
    const data = createSeedWorkspace();
    const aggregate = itemStockCard(data, 'SKU-001');
    const main = itemStockCard(data, 'SKU-001', 'warehouse-main');
    const north = itemStockCard(data, 'SKU-001', 'warehouse-north');
    expect(main!.closingQuantity).toBe(
      warehouseStockQuantity(data, 'SKU-001', 'warehouse-main')
    );
    expect(north!.closingQuantity).toBe(
      warehouseStockQuantity(data, 'SKU-001', 'warehouse-north')
    );
    // transfers net to zero in aggregate but move warehouse scopes
    const transfer = data.documents.find(
      (document) =>
        document.type === 'inventoryTransfer' &&
        document.itemSku === 'SKU-001' &&
        document.status === 'approved'
    );
    if (transfer) {
      const aggregateRow = aggregate!.rows.find(
        (row) => row.documentId === transfer.id
      );
      expect(
        !aggregateRow ||
          (aggregateRow.quantityIn === 0 && aggregateRow.quantityOut === 0)
      ).toBe(true);
      const scopedRow = [...main!.rows, ...north!.rows].find(
        (row) => row.documentId === transfer.id
      );
      expect(scopedRow).toBeDefined();
    }
  });

  it('excludes pending documents and unknown items', () => {
    const data = createSeedWorkspace();
    const allPending = {
      ...data,
      documents: data.documents.map((document) => ({
        ...document,
        status: 'pendingApproval' as const,
      })),
    };
    const card = itemStockCard(allPending, 'SKU-001');
    expect(card!.rows).toEqual([]);
    expect(card!.openingQuantity).toBe(card!.closingQuantity);
    expect(itemStockCard(data, 'missing-sku')).toBeNull();
  });
});

describe('invoice settlement and aging', () => {
  const asOf = new Date('2026-12-29T00:00:00.000Z');

  it('derives open balances and aging buckets from approved settlements', () => {
    const rows = invoiceSettlementRows(createSeedWorkspace(), asOf);
    expect(rows).toHaveLength(2);
    const receivable = rows.find((row) => row.invoice.id === 'inv-out-1');
    const payable = rows.find((row) => row.invoice.id === 'inv-in-2');
    expect(receivable).toMatchObject({
      grossAmount: 880_000_000,
      settledAmount: 300_000_000,
      outstandingAmount: 580_000_000,
      settlementStatus: 'partiallySettled',
      ageDays: 51,
      agingBucket: '31-60',
    });
    expect(payable).toMatchObject({
      grossAmount: 165_000_000,
      settledAmount: 65_000_000,
      outstandingAmount: 100_000_000,
      settlementStatus: 'partiallySettled',
      ageDays: 24,
      agingBucket: '0-30',
    });
  });

  it('excludes unapproved source invoices from settlement rows', () => {
    const rows = invoiceSettlementRows(createSeedWorkspace(), asOf);
    expect(rows.some((row) => row.invoice.id === 'inv-in-1')).toBe(false);
  });

  it('classifies aging bucket boundaries', () => {
    expect(invoiceAgingBucket(0)).toBe('0-30');
    expect(invoiceAgingBucket(30)).toBe('0-30');
    expect(invoiceAgingBucket(31)).toBe('31-60');
    expect(invoiceAgingBucket(61)).toBe('61-90');
    expect(invoiceAgingBucket(91)).toBe('90+');
  });

  it('accepts a valid partial customer receipt allocation', () => {
    const workspace = createSeedWorkspace();
    expect(
      validateInvoiceSettlement(workspace, {
        type: 'receipt',
        partyId: 'customer-1',
        settlementInvoiceId: 'inv-out-1',
        entries: [
          {
            id: 'cash',
            accountCode: '112',
            debit: 50_000_000,
            credit: 0,
            memo: 'bank receipt',
          },
          {
            id: 'receivable',
            accountCode: '131',
            debit: 0,
            credit: 50_000_000,
            memo: 'settle receivable',
          },
        ],
      })
    ).toEqual([]);
  });

  it('allocates only the control-account amount for mixed cash documents', () => {
    expect(
      documentSettlementAmount({
        type: 'receipt',
        entries: [
          {
            id: 'cash',
            accountCode: '112',
            debit: 60_000_000,
            credit: 0,
            memo: 'bank receipt',
          },
          {
            id: 'receivable',
            accountCode: '131',
            debit: 0,
            credit: 40_000_000,
            memo: 'invoice allocation',
          },
          {
            id: 'other-income',
            accountCode: '511',
            debit: 0,
            credit: 20_000_000,
            memo: 'other operating income',
          },
        ],
      })
    ).toBe(40_000_000);
    expect(
      documentSettlementAmount({
        type: 'payment',
        entries: [
          {
            id: 'payable',
            accountCode: '331',
            debit: 35_000_000,
            credit: 0,
            memo: 'invoice allocation',
          },
          {
            id: 'expense',
            accountCode: '642',
            debit: 5_000_000,
            credit: 0,
            memo: 'bank charge',
          },
          {
            id: 'cash',
            accountCode: '112',
            debit: 0,
            credit: 40_000_000,
            memo: 'bank payment',
          },
        ],
      })
    ).toBe(35_000_000);
  });

  it('rejects over-settlement, direction mismatch and missing control accounts', () => {
    const workspace = createSeedWorkspace();
    const entries = [
      {
        id: 'cash',
        accountCode: '112',
        debit: 600_000_000,
        credit: 0,
        memo: 'bank receipt',
      },
      {
        id: 'receivable',
        accountCode: '131',
        debit: 0,
        credit: 600_000_000,
        memo: 'settle receivable',
      },
    ];
    expect(
      validateInvoiceSettlement(workspace, {
        type: 'receipt',
        partyId: 'customer-1',
        settlementInvoiceId: 'inv-out-1',
        entries,
      }).join(' ')
    ).toContain('exceeds the open invoice balance');
    expect(
      validateInvoiceSettlement(workspace, {
        type: 'payment',
        partyId: 'customer-1',
        settlementInvoiceId: 'inv-out-1',
        entries,
      }).join(' ')
    ).toContain('Payments can only settle supplier purchase invoices');
    expect(
      validateInvoiceSettlement(workspace, {
        type: 'receipt',
        partyId: 'customer-1',
        settlementInvoiceId: 'inv-out-1',
        entries: [
          {
            id: 'cash',
            accountCode: '112',
            debit: 1_000,
            credit: 0,
            memo: 'bank receipt',
          },
          {
            id: 'equity',
            accountCode: '411',
            debit: 0,
            credit: 1_000,
            memo: 'wrong control account',
          },
        ],
      }).join(' ')
    ).toContain('must credit trade receivables');
  });

  it('rejects settlement of invoices whose source document is not approved', () => {
    const workspace = createSeedWorkspace();
    expect(
      validateInvoiceSettlement(workspace, {
        type: 'payment',
        partyId: 'supplier-1',
        settlementInvoiceId: 'inv-in-1',
        entries: [
          {
            id: 'payable',
            accountCode: '331',
            debit: 1_000,
            credit: 0,
            memo: 'settle payable',
          },
          {
            id: 'cash',
            accountCode: '112',
            debit: 0,
            credit: 1_000,
            memo: 'bank payment',
          },
        ],
      }).join(' ')
    ).toContain('must be approved invoice documents');
  });
});

describe('invoice correction documents', () => {
  it('builds proportional sales decrease adjustments with exact VAT reversal postings', () => {
    const workspace = createSeedWorkspace();
    const input = buildInvoiceCorrectionDocumentInput(workspace, {
      invoiceId: 'inv-out-1',
      kind: 'adjustment',
      correctionDirection: 'decrease',
      grossAmount: 110_000_000,
      number: 'ADJ-SI-0001',
      date: '2026-12-22',
      description: 'Partial sales price decrease',
    });

    expect(input).toMatchObject({
      type: 'invoiceAdjustment',
      partyId: 'customer-1',
      correctedInvoiceId: 'inv-out-1',
      correctionDirection: 'decrease',
    });
    expect(input.entries).toEqual([
      expect.objectContaining({
        accountCode: '511',
        debit: 100_000_000,
        credit: 0,
      }),
      expect.objectContaining({
        accountCode: '3331',
        debit: 10_000_000,
        credit: 0,
      }),
      expect.objectContaining({
        accountCode: '131',
        debit: 0,
        credit: 110_000_000,
      }),
    ]);
    expect(validateInvoiceCorrection(workspace, input)).toEqual([]);
  });

  it('builds purchase increase adjustments in the original posting direction', () => {
    const workspace = createSeedWorkspace();
    const input = buildInvoiceCorrectionDocumentInput(workspace, {
      invoiceId: 'inv-in-2',
      kind: 'adjustment',
      correctionDirection: 'increase',
      grossAmount: 16_500_000,
      number: 'ADJ-SUP-2099',
      date: '2026-12-22',
      description: 'Additional logistics charge',
    });

    expect(input.entries).toEqual([
      expect.objectContaining({
        accountCode: '642',
        debit: 15_000_000,
        credit: 0,
      }),
      expect.objectContaining({
        accountCode: '33311',
        debit: 1_500_000,
        credit: 0,
      }),
      expect.objectContaining({
        accountCode: '331',
        debit: 0,
        credit: 16_500_000,
      }),
    ]);
    expect(validateInvoiceCorrection(workspace, input)).toEqual([]);
  });

  it('applies approved corrections to effective invoice balances, settlements and tax summaries', () => {
    const workspace = createSeedWorkspace();
    const input = buildInvoiceCorrectionDocumentInput(workspace, {
      invoiceId: 'inv-out-1',
      kind: 'adjustment',
      correctionDirection: 'decrease',
      grossAmount: 220_000_000,
      number: 'ADJ-SI-0001',
      date: '2026-12-22',
      description: 'Partial sales price decrease',
    });
    workspace.documents.unshift({
      ...input,
      id: 'doc-invoice-adjustment-test',
      status: 'approved',
      eInvoiceState: 'notApplicable',
      createdAt: '2026-12-22T08:00:00.000Z',
      approvedAt: '2026-12-22T09:00:00.000Z',
    });

    expect(effectiveInvoiceAmounts(workspace, workspace.invoices[0])).toEqual({
      net: 600_000_000,
      vat: 60_000_000,
      gross: 660_000_000,
    });
    expect(effectiveInvoiceGross(workspace, workspace.invoices[0])).toBe(
      660_000_000
    );
    const row = invoiceSettlementRows(workspace).find(
      (candidate) => candidate.invoice.id === 'inv-out-1'
    );
    expect(row).toMatchObject({
      grossAmount: 660_000_000,
      settledAmount: 300_000_000,
      outstandingAmount: 360_000_000,
    });
    expect(
      signedInvoiceCorrectionAmounts(workspace, workspace.documents[0])
    ).toEqual({
      direction: 'outbound',
      net: -200_000_000,
      vat: -20_000_000,
    });
    expect(taxSummary(workspace)).toMatchObject({
      outputVat: 60_000_000,
      netOutput: 600_000_000,
    });
    expect(incomeStatement(workspace).revenue).toBe(600_000_000);
  });

  it('builds full cancellations but protects settled invoice balances', () => {
    const workspace = createSeedWorkspace();
    const input = buildInvoiceCorrectionDocumentInput(workspace, {
      invoiceId: 'inv-out-1',
      kind: 'cancellation',
      number: 'CXL-SI-0001',
      date: '2026-12-22',
      description: 'Cancel incorrect sales invoice',
    });

    expect(input.type).toBe('invoiceCancellation');
    expect(sumEntries(input.entries)).toEqual({
      debit: 880_000_000,
      credit: 880_000_000,
    });
    expect(validateInvoiceCorrection(workspace, input).join(' ')).toContain(
      'unsettled correctable balance'
    );

    workspace.documents = workspace.documents.filter(
      (document) => document.id !== 'doc-settle-sale-1'
    );
    expect(validateInvoiceCorrection(workspace, input)).toEqual([]);
    workspace.documents.unshift({
      ...input,
      id: 'doc-invoice-cancellation-test',
      status: 'approved',
      eInvoiceState: 'notApplicable',
      createdAt: '2026-12-22T08:00:00.000Z',
      approvedAt: '2026-12-22T09:00:00.000Z',
    });
    expect(effectiveInvoiceGross(workspace, workspace.invoices[0])).toBe(0);
  });

  it('rejects over-reductions and tampered postings', () => {
    const workspace = createSeedWorkspace();
    const overReduction = buildInvoiceCorrectionDocumentInput(workspace, {
      invoiceId: 'inv-out-1',
      kind: 'adjustment',
      correctionDirection: 'decrease',
      grossAmount: 581_000_000,
      number: 'ADJ-TOO-MUCH',
      date: '2026-12-22',
      description: 'Excessive sales decrease',
    });
    expect(
      validateInvoiceCorrection(workspace, overReduction).join(' ')
    ).toContain('unsettled correctable balance');

    const baseline = buildInvoiceCorrectionDocumentInput(workspace, {
      invoiceId: 'inv-out-1',
      kind: 'adjustment',
      correctionDirection: 'decrease',
      grossAmount: 110_000_000,
      number: 'ADJ-SHAPE',
      date: '2026-12-22',
      description: 'Shape baseline',
    });
    const tampered = {
      ...baseline,
      entries: baseline.entries.map((entry) =>
        entry.accountCode === '511'
          ? { ...entry, debit: entry.debit - 1 }
          : entry
      ),
    };
    expect(validateInvoiceCorrection(workspace, tampered).join(' ')).toContain(
      'exactly reverse or repeat'
    );
  });

  it('builds stock-aware sales returns with inventory and COGS reversal postings', () => {
    const workspace = createSeedWorkspace();
    workspace.documents = workspace.documents.map((document) =>
      document.id === 'doc-sale-1'
        ? {
            ...document,
            itemSku: 'SKU-001',
            quantity: 2,
            warehouseId: 'warehouse-main',
            entries: [
              ...document.entries,
              {
                id: 'sale-cogs',
                accountCode: '632',
                debit: 290_000,
                credit: 0,
                memo: 'Cost of goods sold',
              },
              {
                id: 'sale-inventory-out',
                accountCode: '156',
                debit: 0,
                credit: 290_000,
                memo: 'Inventory issue cost',
              },
            ],
          }
        : document
    );

    const input = buildInvoiceCorrectionDocumentInput(workspace, {
      invoiceId: 'inv-out-1',
      kind: 'adjustment',
      correctionDirection: 'decrease',
      grossAmount: 110_000_000,
      quantity: 1,
      number: 'ADJ-STOCK-RETURN',
      date: '2026-12-22',
      description: 'Return one bag from the sale',
    });

    expect(input).toMatchObject({
      itemSku: 'SKU-001',
      quantity: 1,
      warehouseId: 'warehouse-main',
    });
    expect(input.entries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          accountCode: '511',
          debit: 100_000_000,
          credit: 0,
        }),
        expect.objectContaining({
          accountCode: '3331',
          debit: 10_000_000,
          credit: 0,
        }),
        expect.objectContaining({
          accountCode: '131',
          debit: 0,
          credit: 110_000_000,
        }),
        expect.objectContaining({
          accountCode: '156',
          debit: 145_000,
          credit: 0,
        }),
        expect.objectContaining({
          accountCode: '632',
          debit: 0,
          credit: 145_000,
        }),
      ])
    );
    expect(invoiceCorrectionGrossAmount(workspace, input)).toBe(110_000_000);
    expect(sumEntries(input.entries)).toEqual({
      debit: 110_145_000,
      credit: 110_145_000,
    });
    expect(validateInvoiceCorrection(workspace, input)).toEqual([]);
    expect(signedInvoiceCorrectionAmounts(workspace, input)).toEqual({
      direction: 'outbound',
      net: -100_000_000,
      vat: -10_000_000,
    });
  });

  it('enforces stock correction metadata and correctable quantity limits', () => {
    const workspace = createSeedWorkspace();
    workspace.documents = workspace.documents.map((document) =>
      document.id === 'doc-sale-1'
        ? {
            ...document,
            itemSku: 'SKU-001',
            quantity: 2,
            warehouseId: 'warehouse-main',
            entries: [
              ...document.entries,
              {
                id: 'sale-cogs',
                accountCode: '632',
                debit: 290_000,
                credit: 0,
                memo: 'Cost of goods sold',
              },
              {
                id: 'sale-inventory-out',
                accountCode: '156',
                debit: 0,
                credit: 290_000,
                memo: 'Inventory issue cost',
              },
            ],
          }
        : document
    );
    const input = buildInvoiceCorrectionDocumentInput(workspace, {
      invoiceId: 'inv-out-1',
      kind: 'adjustment',
      correctionDirection: 'decrease',
      grossAmount: 110_000_000,
      quantity: 1,
      number: 'ADJ-STOCK-LIMIT',
      date: '2026-12-22',
      description: 'Stock return metadata baseline',
    });

    expect(validateInvoiceCorrection(workspace, input)).toEqual([]);
    expect(
      validateInvoiceCorrection(workspace, {
        ...input,
        itemSku: undefined,
      }).join(' ')
    ).toContain('items must match');
    expect(
      validateInvoiceCorrection(workspace, {
        ...input,
        warehouseId: 'warehouse-north',
      }).join(' ')
    ).toContain('warehouses must match');
    expect(
      validateInvoiceCorrection(workspace, {
        ...input,
        quantity: 3,
      }).join(' ')
    ).toContain('correctable quantity of 2');

    const financialOnly = buildInvoiceCorrectionDocumentInput(workspace, {
      invoiceId: 'inv-out-1',
      kind: 'adjustment',
      correctionDirection: 'decrease',
      grossAmount: 110_000_000,
      number: 'ADJ-PRICE-ONLY',
      date: '2026-12-22',
      description: 'Price-only stock invoice correction',
    });
    expect(financialOnly.itemSku).toBeUndefined();
    expect(validateInvoiceCorrection(workspace, financialOnly)).toEqual([]);
  });
});

describe('workflow and review', () => {
  it('controls document transitions', () => {
    expect(canTransition('draft', 'pendingApproval')).toBe(true);
    expect(canTransition('pendingApproval', 'approved')).toBe(true);
    expect(canTransition('approved', 'cancelled')).toBe(false);
    expect(canTransitionEInvoice('draft', 'issued')).toBe(true);
    expect(canTransitionEInvoice('issued', 'adjusted')).toBe(false);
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

  it('produces structured review findings with severity, category and links', () => {
    const findings = reviewFindings(createSeedWorkspace());
    expect(
      findings.find((finding) => finding.id === 'pending-approval')
    ).toMatchObject({
      severity: 'medium',
      category: 'approval',
    });
    expect(
      findings.find((finding) => finding.id === 'low-stock')
    ).toMatchObject({
      severity: 'medium',
      category: 'inventory',
      itemSku: 'SKU-002',
    });
    expect(
      findings.find((finding) => finding.id === 'aged-receivables')?.invoiceId
    ).toBe('inv-out-1');
  });

  it('flags stale drafts as low-severity review findings', () => {
    const workspace = createSeedWorkspace();
    workspace.documents = workspace.documents.map((document) =>
      document.status === 'draft'
        ? { ...document, date: '2020-01-01' }
        : document
    );
    expect(
      reviewFindings(workspace).find((finding) => finding.id === 'stale-drafts')
    ).toMatchObject({
      severity: 'low',
      category: 'approval',
    });
  });

  it('detects stock mismatches and nonstandard VAT rates', () => {
    const workspace = createSeedWorkspace();
    workspace.items = workspace.items.map((item) =>
      item.sku === 'SKU-001' ? { ...item, onHand: item.onHand + 1 } : item
    );
    workspace.invoices = workspace.invoices.map((invoice) =>
      invoice.id === 'inv-out-1'
        ? { ...invoice, vatAmount: invoice.vatAmount + 1_000_000 }
        : invoice
    );

    const findings = reviewFindings(workspace);
    expect(
      findings.find((finding) => finding.id === 'stock-mismatch-SKU-001')
    ).toMatchObject({
      severity: 'high',
      category: 'inventory',
      itemSku: 'SKU-001',
    });
    expect(
      findings.find((finding) => finding.id === 'vat-rate-inv-out-1')
    ).toMatchObject({
      severity: 'medium',
      category: 'tax',
      invoiceId: 'inv-out-1',
      documentId: 'doc-sale-1',
    });
  });

  it('detects negative cash, warehouse stock and inconsistent e-invoice sources', () => {
    const workspace = createSeedWorkspace();
    workspace.documents.unshift({
      ...workspace.documents[0],
      id: 'doc-negative-bank',
      number: 'PV-NEGATIVE',
      type: 'payment',
      entries: [
        {
          id: 'negative-expense',
          accountCode: '642',
          debit: 3_000_000_000,
          credit: 0,
          memo: 'Oversized payment',
        },
        {
          id: 'negative-bank',
          accountCode: '112',
          debit: 0,
          credit: 3_000_000_000,
          memo: 'Bank overpayment',
        },
      ],
    });
    workspace.warehouseStocks[0].onHand = -1;
    workspace.invoices = workspace.invoices.map((invoice) =>
      invoice.id === 'inv-in-1' ? { ...invoice, state: 'issued' } : invoice
    );

    const findings = reviewFindings(workspace);
    expect(findings.some((finding) => finding.id === 'negative-bank')).toBe(
      true
    );
    expect(
      findings.some((finding) =>
        finding.id.startsWith('negative-stock-SKU-001')
      )
    ).toBe(true);
    expect(
      findings.find(
        (finding) => finding.id === 'unapproved-einvoice-source-inv-in-1'
      )
    ).toMatchObject({
      severity: 'high',
      category: 'e-invoice',
      invoiceId: 'inv-in-1',
      documentId: 'doc-purchase-1',
    });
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
    workspace.warehouseStocks = workspace.items.map((item) => ({
      warehouseId: workspace.warehouses[0].id,
      itemSku: item.sku,
      onHand: item.reorderPoint,
    }));
    const today = new Date().toISOString().slice(0, 10);
    workspace.invoices = workspace.invoices.map((invoice) => ({
      ...invoice,
      date: today,
    }));
    workspace.bankStatementLines = workspace.documents
      .filter(
        (document) =>
          document.status === 'approved' &&
          (document.type === 'receipt' || document.type === 'payment')
      )
      .map((document, index) => ({
        id: `clean-line-${index}`,
        date: document.date,
        reference: `CLEAN-${document.number}`,
        description: document.description,
        amount:
          document.type === 'payment'
            ? -sumEntries(document.entries).debit
            : sumEntries(document.entries).debit,
        status: 'matched' as const,
        documentId: document.id,
      }));
    expect(reviewWorkspace(workspace)).toEqual([
      'No offline review exceptions detected.',
    ]);
    expect(canTransition('cancelled', 'draft')).toBe(false);
    expect(canTransition('draft', 'approved')).toBe(false);
  });

  it('calculates straight-line depreciation positions in integer dong', () => {
    const asset = createSeedWorkspace().fixedAssets[0];
    expect(monthlyDepreciation(720_000_000, 96)).toBe(7_500_000);
    expect(monthlyDepreciation(100, 0)).toBe(0);
    expect(accumulatedDepreciation(asset)).toBe(135_000_000);
    expect(netBookValue(asset)).toBe(585_000_000);
    expect(depreciationAmountForMonth(100, 3, 1)).toBe(33);
    expect(depreciationAmountForMonth(100, 3, 2)).toBe(33);
    expect(depreciationAmountForMonth(100, 3, 3)).toBe(34);
    expect(
      accumulatedDepreciation({
        cost: 100,
        usefulLifeMonths: 3,
        elapsedMonths: 3,
      })
    ).toBe(100);
  });

  it('validates depreciation journal amount, accounts and monthly uniqueness', () => {
    const workspace = createSeedWorkspace();
    const journal = {
      type: 'journal' as const,
      date: '2026-12-29',
      fixedAssetId: 'asset-1',
      entries: [
        {
          id: 'expense',
          accountCode: '642',
          debit: 7_500_000,
          credit: 0,
          memo: 'depreciation expense',
        },
        {
          id: 'accumulated',
          accountCode: '214',
          debit: 0,
          credit: 7_500_000,
          memo: 'accumulated depreciation',
        },
      ],
    };
    expect(validateDepreciationDocument(workspace, journal)).toEqual([]);
    expect(
      validateDepreciationDocument(workspace, {
        ...journal,
        entries: journal.entries.map((entry) =>
          entry.id === 'expense' ? { ...entry, debit: 7_000_000 } : entry
        ),
      }).join(' ')
    ).toContain('must debit administrative expenses');
    workspace.documents.push({
      ...journal,
      id: 'dep-existing',
      number: 'DEP-FA-001-202612',
      partyId: undefined,
      description: 'Existing depreciation',
      status: 'approved',
      eInvoiceState: 'notApplicable',
      createdAt: '2026-12-29T00:00:00.000Z',
    });
    expect(
      validateDepreciationDocument(workspace, journal, 'dep-new').join(' ')
    ).toContain('already has a depreciation document');
  });

  it('rejects depreciation for fully depreciated assets', () => {
    const workspace = createSeedWorkspace();
    workspace.fixedAssets[0].elapsedMonths =
      workspace.fixedAssets[0].usefulLifeMonths;
    expect(
      validateDepreciationDocument(workspace, {
        type: 'journal',
        date: '2026-12-29',
        fixedAssetId: 'asset-1',
        entries: [],
      }).join(' ')
    ).toContain('already fully depreciated');
  });
});

describe('warehouse transfer documents', () => {
  it('validates and applies transfers between warehouses without changing aggregate stock', () => {
    const workspace = createSeedWorkspace();
    const transfer = workspace.documents.find(
      (document) => document.id === 'doc-transfer-1'
    );
    expect(transfer).toBeDefined();
    expect(validateInventoryTransfer(workspace, transfer!)).toEqual([]);
    const before = workspace.items.find((item) => item.sku === 'SKU-003');
    const moved = applyInventoryMovement(workspace, transfer!);
    const movedWorkspace = { ...workspace, ...moved };
    expect(
      warehouseStockQuantity(movedWorkspace, 'SKU-003', 'warehouse-main')
    ).toBe(350);
    expect(
      warehouseStockQuantity(movedWorkspace, 'SKU-003', 'warehouse-north')
    ).toBe(190);
    expect(moved.items.find((item) => item.sku === 'SKU-003')?.onHand).toBe(
      before?.onHand
    );
  });

  it('rejects same-warehouse, invalid-posting and insufficient-stock transfers', () => {
    const workspace = createSeedWorkspace();
    const transfer = workspace.documents.find(
      (document) => document.id === 'doc-transfer-1'
    );
    expect(
      validateInventoryTransfer(workspace, {
        ...transfer!,
        transferWarehouseId: 'warehouse-main',
      }).join(' ')
    ).toContain('must be different');
    expect(
      validateInventoryTransfer(workspace, {
        ...transfer!,
        entries: transfer!.entries.map((entry) =>
          entry.id === 'e-transfer-1' ? { ...entry, accountCode: '642' } : entry
        ),
      }).join(' ')
    ).toContain('only contain inventory');
    expect(
      validateInventoryTransfer(workspace, {
        ...transfer!,
        warehouseId: 'warehouse-north',
        transferWarehouseId: 'warehouse-main',
        quantity: 10_000,
        entries: transfer!.entries.map((entry) => ({
          ...entry,
          debit: entry.debit ? 1_180_000_000 : 0,
          credit: entry.credit ? 1_180_000_000 : 0,
        })),
      }).join(' ')
    ).toContain('does not have enough stock');
  });

  it('throws for transfer application without distinct valid warehouses', () => {
    const workspace = createSeedWorkspace();
    const transfer = workspace.documents.find(
      (document) => document.id === 'doc-transfer-1'
    );
    expect(() =>
      applyInventoryMovement(workspace, {
        ...transfer!,
        transferWarehouseId: undefined,
      })
    ).toThrow('target warehouse');
    expect(() =>
      applyInventoryMovement(workspace, {
        ...transfer!,
        transferWarehouseId: 'warehouse-main',
      })
    ).toThrow('must be different');
  });

  it('suggests replenishment back to reorder point', () => {
    const suggestions = reorderSuggestions(createSeedWorkspace());
    expect(suggestions[0]).toMatchObject({
      shortfall: 30,
      suggestedQuantity: 30,
    });
    expect(suggestions[0].item.sku).toBe('SKU-002');
  });
});

describe('bank statement CSV import', () => {
  it('parses headers, quoted descriptions, signed amounts and CRLF rows', () => {
    const parsed = parseBankStatementCsv(
      '\uFEFFdate,reference,description,amount\r\n' +
        '2026-12-29,BANK-CSV-1,"Customer transfer, final",+2500000\r\n' +
        '2026-12-30,BANK-CSV-2,"Supplier ""priority"" payment",-1500000\r\n'
    );
    expect(parsed.errors).toEqual([]);
    expect(parsed.lines).toEqual([
      {
        date: '2026-12-29',
        reference: 'BANK-CSV-1',
        description: 'Customer transfer, final',
        amount: 2_500_000,
      },
      {
        date: '2026-12-30',
        reference: 'BANK-CSV-2',
        description: 'Supplier "priority" payment',
        amount: -1_500_000,
      },
    ]);
  });

  it('reports empty files, missing headers, missing rows and wrong column counts', () => {
    expect(parseBankStatementCsv('').errors).toEqual([
      'The CSV file is empty.',
    ]);
    expect(
      parseBankStatementCsv('date,reference,amount\n2026-12-29,REF,100')
        .errors[0]
    ).toContain('missing description');
    expect(
      parseBankStatementCsv('date,reference,description,amount\n').errors
    ).toEqual(['The CSV file does not contain any statement lines.']);
    expect(
      parseBankStatementCsv(
        'date,reference,description,amount\n2026-12-29,REF,100\n'
      ).errors[0]
    ).toContain('expected 4');
  });

  it('validates batches with row numbers, duplicate references and invalid values', () => {
    const workspace = createSeedWorkspace();
    const errors = validateBankStatementLineBatch(workspace, [
      {
        date: '2026-12-29',
        reference: 'bank-rc-0002',
        description: 'Existing reference',
        amount: 1,
      },
      {
        date: '29/12/2026',
        reference: 'BANK-CSV-DUP',
        description: 'Duplicate one',
        amount: 1,
      },
      {
        date: '2026-12-29',
        reference: 'bank-csv-dup',
        description: 'Duplicate two',
        amount: 0,
      },
    ]).join(' ');
    expect(errors).toContain('CSV row 2');
    expect(errors).toContain('already exists');
    expect(errors).toContain('YYYY-MM-DD');
    expect(errors).toContain('duplicated in the file');
    expect(errors).toContain('non-zero integer');
  });

  it('uses normalized references and a wider date window for suggestions', () => {
    const workspace = createSeedWorkspace();
    workspace.bankStatementLines = [
      {
        id: 'bank-line-fuzzy',
        date: '2026-12-20',
        reference: 'transfer ref',
        description: 'payment for rc 0002 customer',
        amount: 300_000_000,
        status: 'unmatched',
      },
    ];
    expect(
      bankStatementMatchSuggestions(workspace).get('bank-line-fuzzy')
    ).toBe('doc-settle-sale-1');

    workspace.bankStatementLines = [
      {
        id: 'bank-line-date-window',
        date: '2027-01-05',
        reference: 'no document reference',
        description: 'unrelated narration',
        amount: 300_000_000,
        status: 'unmatched',
      },
    ];
    expect(
      bankStatementMatchSuggestions(workspace).get('bank-line-date-window')
    ).toBe('doc-settle-sale-1');

    workspace.bankStatementLines = [
      {
        ...workspace.bankStatementLines[0],
        date: '2027-01-20',
      },
    ];
    expect(
      bankStatementMatchSuggestions(workspace).has('bank-line-date-window')
    ).toBe(false);
  });
});

describe('workspace format', () => {
  it('recognizes seed workspaces and formats VND without decimals', () => {
    expect(isWorkspaceData(createSeedWorkspace())).toBe(true);
    expect(isWorkspaceData({ schemaVersion: 1 })).toBe(false);
    expect(formatVnd(1_234_567)).toContain('1.234.567');
  });

  it('migrates legacy workspaces with warehouse and bank-statement defaults', () => {
    const legacy = { ...createSeedWorkspace() } as Partial<
      ReturnType<typeof createSeedWorkspace>
    >;
    delete legacy.warehouses;
    delete legacy.warehouseStocks;
    delete legacy.bankStatementLines;
    expect(isWorkspaceData(legacy)).toBe(true);
    const normalized = normalizeWorkspaceData(
      legacy as ReturnType<typeof createSeedWorkspace>
    );
    expect(normalized.warehouses).toHaveLength(1);
    expect(
      normalized.warehouseStocks
        .filter((stock) => stock.itemSku === 'SKU-001')
        .reduce((total, stock) => total + stock.onHand, 0)
    ).toBe(820);
    expect(normalized.bankStatementLines).toEqual([]);
  });
  describe('master-data validation', () => {
    it('validates company profile names and tax codes', () => {
      expect(
        validateCompanyProfileInput({ name: '  ', taxCode: '0101234567' })
      ).toContain('Company name is required.');
      expect(
        validateCompanyProfileInput({ name: 'Valid Co.', taxCode: '123' })
      ).toHaveLength(1);
      expect(
        validateCompanyProfileInput({
          name: 'Valid Co.',
          taxCode: '0101234567',
        })
      ).toEqual([]);
      expect(
        validateCompanyProfileInput({
          name: 'Valid Co.',
          taxCode: '0101234567-001',
        })
      ).toEqual([]);
    });

    it('validates party input and tax-code uniqueness', () => {
      const data = createSeedWorkspace();
      expect(
        validatePartyInput(data, {
          role: 'customer',
          name: 'New Customer',
          taxCode: '0301234567',
          riskLevel: 'low',
        })
      ).toEqual([]);
      const errors = validatePartyInput(data, {
        role: 'customer',
        name: '',
        taxCode: '0304567890',
        riskLevel: 'low',
      });
      expect(errors).toContain('Party name is required.');
      expect(errors).toContain('Another party already uses this tax code.');
      expect(
        validatePartyInput(
          data,
          {
            role: 'customer',
            name: 'Renamed',
            taxCode: data.parties[0].taxCode,
            riskLevel: 'low',
          },
          data.parties[0].id
        )
      ).toEqual([]);
    });

    it('validates item input with sku format and uniqueness', () => {
      const data = createSeedWorkspace();
      expect(
        validateItemInput(data, {
          sku: 'sku-100',
          name: 'New item',
          unit: 'kg',
          reorderPoint: 10,
          unitCost: 5000,
        })
      ).toEqual([]);
      const errors = validateItemInput(data, {
        sku: 'SKU-001',
        name: '',
        unit: '',
        reorderPoint: -1,
        unitCost: 1.5,
      });
      expect(errors.some((error) => error.includes('already exists'))).toBe(
        true
      );
      expect(errors).toContain('Item name is required.');
      expect(errors).toContain('Item unit is required.');
      expect(errors).toContain('Reorder point must be a non-negative integer.');
      expect(errors).toContain(
        'Unit cost must be a non-negative integer đồng amount.'
      );
      expect(
        validateItemInput(data, {
          sku: 'bad sku!',
          name: 'Item',
          unit: 'kg',
          reorderPoint: 0,
          unitCost: 0,
        })[0]
      ).toContain('SKU must start with a letter or digit');
    });

    it('validates warehouse code format and uniqueness', () => {
      const data = createSeedWorkspace();
      expect(
        validateWarehouseInput(data, { code: 'south', name: 'South warehouse' })
      ).toEqual([]);
      const errors = validateWarehouseInput(data, {
        code: data.warehouses[0].code,
        name: '',
      });
      expect(errors.some((error) => error.includes('already in use'))).toBe(
        true
      );
      expect(errors).toContain('Warehouse name is required.');
      expect(
        validateWarehouseInput(
          data,
          { code: data.warehouses[0].code, name: 'Renamed' },
          data.warehouses[0].id
        )
      ).toEqual([]);
    });
  });
  describe('fixed-asset master data and disposal', () => {
    it('validates asset input format, cost and useful life', () => {
      const data = createSeedWorkspace();
      expect(
        validateFixedAssetInput(data, {
          code: 'fa-100',
          name: 'New forklift',
          cost: 150000000,
          usefulLifeMonths: 72,
        })
      ).toEqual([]);
      const errors = validateFixedAssetInput(data, {
        code: 'FA-001',
        name: '',
        cost: 0,
        usefulLifeMonths: 0,
      });
      expect(errors.some((error) => error.includes('already in use'))).toBe(
        true
      );
      expect(errors).toContain('Asset name is required.');
      expect(errors).toContain(
        'Asset cost must be a positive integer đồng amount.'
      );
      expect(errors.some((error) => error.includes('Useful life'))).toBe(true);
      expect(
        validateFixedAssetInput(data, {
          code: 'FA-100',
          name: 'Forklift',
          cost: 150000000,
          usefulLifeMonths: 601,
        })
      ).toHaveLength(1);
    });

    it('computes disposal amounts and entries from current valuation', () => {
      const data = createSeedWorkspace();
      const asset = data.fixedAssets[0];
      const { accumulated, netBookValue } = assetDisposalAmounts(asset);
      expect(accumulated).toBeGreaterThan(0);
      expect(netBookValue).toBe(asset.cost - accumulated);

      const entries = assetDisposalEntries(asset);
      expect(entries).toHaveLength(3);
      expect(entries[0]).toMatchObject({
        accountCode: '214',
        debit: accumulated,
        credit: 0,
      });
      expect(entries[1]).toMatchObject({
        accountCode: '811',
        debit: netBookValue,
        credit: 0,
      });
      expect(entries[2]).toMatchObject({
        accountCode: '211',
        debit: 0,
        credit: asset.cost,
      });
      const debit = entries.reduce((total, entry) => total + entry.debit, 0);
      const credit = entries.reduce((total, entry) => total + entry.credit, 0);
      expect(debit).toBe(credit);
    });

    it('omits the write-off expense line for fully depreciated assets', () => {
      const asset = {
        id: 'asset-x',
        code: 'FA-X',
        name: 'Fully depreciated',
        cost: 100000000,
        usefulLifeMonths: 48,
        elapsedMonths: 48,
        status: 'active' as const,
      };
      const entries = assetDisposalEntries(asset);
      expect(entries).toHaveLength(2);
      expect(entries.every((entry) => entry.accountCode !== '811')).toBe(true);
    });

    it('validates disposal documents against staleness, duplicates and disposed assets', () => {
      const data = createSeedWorkspace();
      const asset = data.fixedAssets[0];
      const validDocument = {
        type: 'assetDisposal' as const,
        status: 'pendingApproval' as const,
        fixedAssetId: asset.id,
        entries: assetDisposalEntries(asset).map((entry, index) => ({
          ...entry,
          id: `entry-${index}`,
        })),
      };
      expect(validateAssetDisposalDocument(data, validDocument)).toEqual([]);

      const stale = {
        ...validDocument,
        entries: validDocument.entries.map((entry) =>
          entry.accountCode === '811'
            ? { ...entry, debit: entry.debit - 1 }
            : entry
        ),
      };
      expect(
        validateAssetDisposalDocument(data, stale).some((error) =>
          error.includes('stale')
        )
      ).toBe(true);

      const withDuplicate = {
        ...data,
        documents: [
          ...data.documents,
          {
            ...validDocument,
            id: 'doc-disposal-open',
            number: 'DSP-1',
            date: '2026-12-30',
            description: '',
            eInvoiceState: 'notApplicable' as const,
            createdAt: 'x',
          },
        ],
      };
      expect(
        validateAssetDisposalDocument(withDuplicate, validDocument).some(
          (error) => error.includes('open disposal')
        )
      ).toBe(true);

      const disposedData = {
        ...data,
        fixedAssets: data.fixedAssets.map((candidate) =>
          candidate.id === asset.id
            ? { ...candidate, status: 'disposed' as const }
            : candidate
        ),
      };
      expect(
        validateAssetDisposalDocument(disposedData, validDocument).some(
          (error) => error.includes('already been disposed')
        )
      ).toBe(true);

      expect(
        validateAssetDisposalDocument(data, {
          ...validDocument,
          fixedAssetId: 'missing-asset',
        })
      ).toContain('Disposal target asset was not found.');
    });

    it('rejects depreciation for disposed assets and ignores disposal docs in period checks', () => {
      const data = createSeedWorkspace();
      const asset = data.fixedAssets[0];
      const disposedData = {
        ...data,
        fixedAssets: data.fixedAssets.map((candidate) =>
          candidate.id === asset.id
            ? { ...candidate, status: 'disposed' as const }
            : candidate
        ),
      };
      const depreciationDocument = {
        type: 'journal' as const,
        date: '2027-01-15',
        fixedAssetId: asset.id,
        entries: [],
      };
      expect(
        validateDepreciationDocument(disposedData, depreciationDocument).some(
          (error) => error.includes('disposed')
        )
      ).toBe(true);
    });

    it('normalizes legacy workspaces with default asset status and merged accounts', () => {
      const legacy = JSON.parse(
        JSON.stringify(createSeedWorkspace())
      ) as ReturnType<typeof createSeedWorkspace>;
      legacy.fixedAssets = legacy.fixedAssets.map((asset) => {
        const clone = { ...asset } as Partial<typeof asset>;
        delete clone.status;
        return clone as typeof asset;
      });
      legacy.accounts = legacy.accounts.filter(
        (account) => account.code !== '811'
      );
      const normalized = normalizeWorkspaceData(legacy);
      expect(
        normalized.fixedAssets.every((asset) => asset.status === 'active')
      ).toBe(true);
      expect(
        normalized.accounts.some((account) => account.code === '811')
      ).toBe(true);
    });
  });
  describe('VAT settlement', () => {
    it('computes settleable amounts from ledger balances', () => {
      const data = createSeedWorkspace();
      const amounts = vatSettlementAmounts(data);
      const input = accountLedgerPosition(data, '33311');
      const output = accountLedgerPosition(data, '3331');
      expect(input.balance).toBeGreaterThan(0);
      expect(output.balance).toBeGreaterThan(0);
      expect(amounts.settleableAmount).toBe(
        Math.min(input.balance, output.balance)
      );
    });

    it('builds balanced settlement entries', () => {
      const entries = vatSettlementEntries(5000000);
      expect(entries).toHaveLength(2);
      expect(entries[0]).toMatchObject({
        accountCode: '3331',
        debit: 5000000,
        credit: 0,
      });
      expect(entries[1]).toMatchObject({
        accountCode: '33311',
        debit: 0,
        credit: 5000000,
      });
    });

    it('validates settlement amount, shape, duplicates and ignores other types', () => {
      const data = createSeedWorkspace();
      const { settleableAmount } = vatSettlementAmounts(data);
      const validDocument = {
        type: 'vatSettlement' as const,
        date: '2027-03-31',
        entries: vatSettlementEntries(settleableAmount).map((entry, index) => ({
          ...entry,
          id: `entry-${index}`,
        })),
      };
      expect(validateVatSettlementDocument(data, validDocument)).toEqual([]);
      expect(
        validateVatSettlementDocument(data, {
          ...validDocument,
          type: 'journal' as never,
        })
      ).toEqual([]);

      const stale = {
        ...validDocument,
        entries: validDocument.entries.map((entry) =>
          entry.accountCode === '3331'
            ? { ...entry, debit: entry.debit - 1 }
            : entry
        ),
      };
      expect(
        validateVatSettlementDocument(data, stale).some((error) =>
          error.includes('stale')
        )
      ).toBe(true);

      const extra = {
        ...validDocument,
        entries: [
          ...validDocument.entries,
          {
            id: 'entry-extra',
            accountCode: '642',
            debit: 1,
            credit: 0,
            memo: '',
          },
        ],
      };
      expect(
        validateVatSettlementDocument(data, extra).some((error) =>
          error.includes('additional postings')
        )
      ).toBe(true);

      const withDuplicate = {
        ...data,
        documents: [
          ...data.documents,
          {
            ...validDocument,
            id: 'doc-vat-dup',
            number: 'VAT-DUP',
            description: '',
            status: 'pendingApproval' as const,
            eInvoiceState: 'notApplicable' as const,
            createdAt: 'x',
          },
        ],
      };
      expect(
        validateVatSettlementDocument(withDuplicate, validDocument).some(
          (error) => error.includes('already exists')
        )
      ).toBe(true);
    });

    it('refuses settlement when either ledger balance is not positive', () => {
      const data = createSeedWorkspace();
      const empty = { ...data, documents: [] as typeof data.documents };
      const document = {
        type: 'vatSettlement' as const,
        date: '2027-03-31',
        entries: vatSettlementEntries(1).map((entry, index) => ({
          ...entry,
          id: `entry-${index}`,
        })),
      };
      expect(
        validateVatSettlementDocument(empty, document).some((error) =>
          error.includes('no settleable VAT')
        )
      ).toBe(true);
    });
  });

  describe('general ledger', () => {
    it('lists approved postings chronologically with running balances', () => {
      const data = createSeedWorkspace();
      const rows = generalLedger(data, '112');
      expect(rows.length).toBeGreaterThan(1);
      for (let index = 1; index < rows.length; index += 1) {
        expect(
          rows[index].date.localeCompare(rows[index - 1].date)
        ).toBeGreaterThanOrEqual(0);
      }
      let balance = 0;
      for (const row of rows) {
        balance += row.debit - row.credit;
        expect(row.balance).toBe(balance);
      }
      expect(rows.every((row) => row.documentType)).toBe(true);
    });

    it('tracks credit-normal balances in the credit direction', () => {
      const data = createSeedWorkspace();
      const rows = generalLedger(data, '3331');
      expect(rows.length).toBeGreaterThan(0);
      let balance = 0;
      for (const row of rows) {
        balance += row.credit - row.debit;
        expect(row.balance).toBe(balance);
      }
    });

    it('excludes draft and pending documents and unknown accounts', () => {
      const data = createSeedWorkspace();
      const pendingOnly = {
        ...data,
        documents: data.documents.map((document) => ({
          ...document,
          status: 'pendingApproval' as const,
        })),
      };
      expect(generalLedger(pendingOnly, '112')).toEqual([]);
      expect(generalLedger(data, '999')).toEqual([]);
    });
  });
  describe('income closing', () => {
    it('computes closable operational balances from the ledger', () => {
      const data = createSeedWorkspace();
      const amounts = incomeClosingAmounts(data);
      expect(amounts.revenueTotal).toBeGreaterThan(0);
      expect(amounts.expenseTotal).toBeGreaterThan(0);
      expect(amounts.netProfit).toBe(
        amounts.revenueTotal - amounts.expenseTotal
      );
      expect(amounts.closable).toBe(true);
      expect(amounts.revenueAccounts.some((row) => row.code === '511')).toBe(
        true
      );
    });

    it('builds balanced closing entries into retained earnings', () => {
      const data = createSeedWorkspace();
      const entries = incomeClosingEntries(data);
      const debit = entries.reduce((total, entry) => total + entry.debit, 0);
      const credit = entries.reduce((total, entry) => total + entry.credit, 0);
      expect(debit).toBe(credit);
      expect(entries.some((entry) => entry.accountCode === '421')).toBe(true);
      expect(
        entries.find((entry) => entry.accountCode === '511')?.debit
      ).toBeGreaterThan(0);
      expect(
        entries.find((entry) => entry.accountCode === '642')?.credit
      ).toBeGreaterThan(0);
    });

    it('validates duplicates, staleness and empty periods', () => {
      const data = createSeedWorkspace();
      const validDocument = {
        type: 'incomeClosing' as const,
        date: '2027-03-31',
        entries: incomeClosingEntries(data).map((entry, index) => ({
          ...entry,
          id: `entry-${index}`,
        })),
      };
      expect(validateIncomeClosingDocument(data, validDocument)).toEqual([]);
      expect(
        validateIncomeClosingDocument(data, {
          ...validDocument,
          type: 'journal' as never,
        })
      ).toEqual([]);

      const stale = {
        ...validDocument,
        entries: validDocument.entries.map((entry) =>
          entry.accountCode === '511' && entry.debit > 0
            ? { ...entry, debit: entry.debit - 1 }
            : entry
        ),
      };
      expect(
        validateIncomeClosingDocument(data, stale).some((error) =>
          error.includes('stale')
        )
      ).toBe(true);

      const withDuplicate = {
        ...data,
        documents: [
          ...data.documents,
          {
            ...validDocument,
            id: 'doc-clo-dup',
            number: 'CLO-DUP',
            description: '',
            status: 'pendingApproval' as const,
            eInvoiceState: 'notApplicable' as const,
            createdAt: 'x',
          },
        ],
      };
      expect(
        validateIncomeClosingDocument(withDuplicate, validDocument).some(
          (error) => error.includes('already exists')
        )
      ).toBe(true);

      const empty = { ...data, documents: [] as typeof data.documents };
      expect(
        validateIncomeClosingDocument(empty, validDocument).some((error) =>
          error.includes('nothing to close')
        )
      ).toBe(true);
    });

    it('keeps the income statement operational after closing postings', () => {
      const data = createSeedWorkspace();
      const before = incomeStatement(data);
      const entries = incomeClosingEntries(data).map((entry, index) => ({
        ...entry,
        id: `closing-${index}`,
      }));
      const closed = {
        ...data,
        documents: [
          {
            id: 'doc-closing-approved',
            type: 'incomeClosing' as const,
            number: 'CLO-1',
            date: '2026-12-31',
            description: '',
            status: 'approved' as const,
            eInvoiceState: 'notApplicable' as const,
            entries,
            createdAt: 'x',
          },
          ...data.documents,
        ],
      };
      const after = incomeStatement(closed);
      expect(after.revenue).toBe(before.revenue);
      expect(after.expenses).toBe(before.expenses);
      expect(after.profitBeforeTax).toBe(before.profitBeforeTax);

      const amounts = incomeClosingAmounts(closed);
      expect(amounts.closable).toBe(false);
      expect(amounts.revenueTotal).toBe(0);
    });
  });

  describe('balance sheet', () => {
    it('balances assets against liabilities, equity and unclosed earnings', () => {
      const data = createSeedWorkspace();
      const sheet = balanceSheet(data);
      expect(sheet.balanced).toBe(true);
      expect(sheet.totalAssets).toBe(sheet.totalLiabilitiesAndEquity);
      expect(sheet.totalAssets).toBeGreaterThan(0);
      expect(sheet.currentEarnings).toBeGreaterThan(0);
      expect(sheet.assets.some((row) => row.code === '112')).toBe(true);
      expect(sheet.liabilities.some((row) => row.code === '3331')).toBe(true);
      expect(sheet.equity.some((row) => row.code === '411')).toBe(true);
    });

    it('nets contra-asset accumulated depreciation inside assets', () => {
      const data = createSeedWorkspace();
      const withDepreciation = {
        ...data,
        documents: [
          {
            id: 'doc-manual-dep',
            type: 'journal' as const,
            number: 'JV-DEP',
            date: '2026-12-15',
            description: '',
            status: 'approved' as const,
            eInvoiceState: 'notApplicable' as const,
            entries: [
              {
                id: 'dep-1',
                accountCode: '642',
                debit: 1000000,
                credit: 0,
                memo: '',
              },
              {
                id: 'dep-2',
                accountCode: '214',
                debit: 0,
                credit: 1000000,
                memo: '',
              },
            ],
            createdAt: 'x',
          },
          ...data.documents,
        ],
      };
      const sheet = balanceSheet(withDepreciation);
      const depreciation = sheet.assets.find((row) => row.code === '214');
      expect(depreciation).toBeDefined();
      expect(depreciation!.amount).toBeLessThan(0);
      expect(sheet.balanced).toBe(true);
    });

    it('moves earnings into equity after an approved closing', () => {
      const data = createSeedWorkspace();
      const before = balanceSheet(data);
      const entries = incomeClosingEntries(data).map((entry, index) => ({
        ...entry,
        id: `closing-${index}`,
      }));
      const closed = {
        ...data,
        documents: [
          {
            id: 'doc-closing-approved',
            type: 'incomeClosing' as const,
            number: 'CLO-1',
            date: '2026-12-31',
            description: '',
            status: 'approved' as const,
            eInvoiceState: 'notApplicable' as const,
            entries,
            createdAt: 'x',
          },
          ...data.documents,
        ],
      };
      const after = balanceSheet(closed);
      expect(after.balanced).toBe(true);
      expect(after.currentEarnings).toBe(0);
      expect(after.totalAssets).toBe(before.totalAssets);
      const retained = after.equity.find((row) => row.code === '421');
      expect(retained?.amount).toBe(before.currentEarnings);
    });
  });
  describe('opening balances', () => {
    it('builds entries in account-normal directions and skips zero amounts', () => {
      const data = createSeedWorkspace();
      const entries = openingBalanceEntries(
        [
          { accountCode: '156', amount: 1000000 },
          { accountCode: '411', amount: 1000000 },
          { accountCode: '112', amount: 0 },
        ],
        data.accounts
      );
      expect(entries).toHaveLength(2);
      expect(entries[0]).toMatchObject({
        accountCode: '156',
        debit: 1000000,
        credit: 0,
      });
      expect(entries[1]).toMatchObject({
        accountCode: '411',
        debit: 0,
        credit: 1000000,
      });
    });

    it('rejects operational accounts and accepts balance-sheet postings', () => {
      const data = createSeedWorkspace();
      const valid = {
        type: 'openingBalance' as const,
        entries: [
          { id: 'e1', accountCode: '112', debit: 500, credit: 0, memo: '' },
          { id: 'e2', accountCode: '411', debit: 0, credit: 500, memo: '' },
        ],
      };
      expect(validateOpeningBalanceDocument(data, valid)).toEqual([]);
      expect(
        validateOpeningBalanceDocument(data, {
          ...valid,
          type: 'journal' as never,
        })
      ).toEqual([]);

      const operational = {
        type: 'openingBalance' as const,
        entries: [
          { id: 'e1', accountCode: '511', debit: 500, credit: 0, memo: '' },
          { id: 'e2', accountCode: '411', debit: 0, credit: 500, memo: '' },
        ],
      };
      expect(
        validateOpeningBalanceDocument(data, operational).some((error) =>
          error.includes('balance-sheet accounts')
        )
      ).toBe(true);

      const single = {
        type: 'openingBalance' as const,
        entries: [
          { id: 'e1', accountCode: '112', debit: 500, credit: 0, memo: '' },
        ],
      };
      expect(
        validateOpeningBalanceDocument(data, single).some((error) =>
          error.includes('at least two')
        )
      ).toBe(true);
    });

    it('seed opening document aligns ledger with inventory and asset registers', () => {
      const data = createSeedWorkspace();
      const opening = data.documents.find(
        (document) => document.type === 'openingBalance'
      );
      expect(opening).toBeDefined();
      expect(validateOpeningBalanceDocument(data, opening!)).toEqual([]);

      const sheet = balanceSheet(data);
      expect(sheet.balanced).toBe(true);
      const inventory = sheet.assets.find((row) => row.code === '156');
      const registerValue = data.items.reduce(
        (total, item) => total + item.onHand * item.unitCost,
        0
      );
      expect(inventory?.amount).toBe(registerValue);
      const fixedAssets = sheet.assets.find((row) => row.code === '211');
      expect(fixedAssets?.amount).toBe(
        data.fixedAssets.reduce((total, asset) => total + asset.cost, 0)
      );
      const depreciation = sheet.assets.find((row) => row.code === '214');
      expect(depreciation?.amount).toBeLessThan(0);
    });
  });
  describe('party statements', () => {
    it('builds customer statements on receivables with running balances', () => {
      const data = createSeedWorkspace();
      const statement = partyStatement(data, 'customer-1');
      expect(statement).not.toBeNull();
      expect(statement!.controlAccountCode).toBe('131');
      expect(statement!.rows.length).toBeGreaterThan(1);

      for (let index = 1; index < statement!.rows.length; index += 1) {
        expect(
          statement!.rows[index].date.localeCompare(
            statement!.rows[index - 1].date
          )
        ).toBeGreaterThanOrEqual(0);
      }
      let balance = 0;
      for (const row of statement!.rows) {
        balance += row.debit - row.credit;
        expect(row.balance).toBe(balance);
      }
      expect(statement!.closingBalance).toBe(balance);
      expect(
        statement!.rows.every((row) => row.debit > 0 || row.credit > 0)
      ).toBe(true);
    });

    it('builds supplier statements on payables in credit direction', () => {
      const data = createSeedWorkspace();
      const statement = partyStatement(data, 'supplier-1');
      expect(statement).not.toBeNull();
      expect(statement!.controlAccountCode).toBe('331');
      if (statement!.rows.length > 0) {
        let balance = 0;
        for (const row of statement!.rows) {
          balance += row.credit - row.debit;
          expect(row.balance).toBe(balance);
        }
      }
    });

    it('excludes other parties, pending documents and non-control entries', () => {
      const data = createSeedWorkspace();
      const statement = partyStatement(data, 'customer-2');
      const otherDocuments = new Set(
        data.documents
          .filter((document) => document.partyId !== 'customer-2')
          .map((document) => document.id)
      );
      expect(
        statement!.rows.every((row) => !otherDocuments.has(row.documentId))
      ).toBe(true);

      const allPending = {
        ...data,
        documents: data.documents.map((document) => ({
          ...document,
          status: 'pendingApproval' as const,
        })),
      };
      expect(partyStatement(allPending, 'customer-1')!.rows).toEqual([]);
      expect(partyStatement(data, 'missing-party')).toBeNull();
    });
  });
  describe('period-filtered reporting', () => {
    const period = { from: '2026-12-01', to: '2026-12-31' };

    it('filters the income statement to operational postings in the period', () => {
      const data = createSeedWorkspace();
      const allTime = incomeStatement(data);
      const monthly = incomeStatement(data, period);
      const november = incomeStatement(data, {
        from: '2026-11-01',
        to: '2026-11-30',
      });
      expect(allTime.revenue).toBeGreaterThanOrEqual(monthly.revenue);
      expect(november.revenue).toBeGreaterThan(0);
      expect(monthly.revenue).toBeLessThanOrEqual(allTime.revenue);
      const empty = incomeStatement(data, {
        from: '2020-01-01',
        to: '2020-01-31',
      });
      expect(empty.revenue).toBe(0);
      expect(empty.expenses).toBe(0);
    });

    it('computes the trial balance as of period end', () => {
      const data = createSeedWorkspace();
      const allTime = trialBalance(data);
      const asOf = trialBalance(data, { from: '', to: '2026-11-30' });
      const allTime112 = allTime.find((row) => row.account.code === '112');
      const asOf112 = asOf.find((row) => row.account.code === '112');
      expect(asOf112!.debit).toBeLessThanOrEqual(allTime112!.debit);
      const prehistoric = trialBalance(data, { from: '', to: '2020-01-01' });
      expect(
        prehistoric.every((row) => row.debit === 0 && row.credit === 0)
      ).toBe(true);
    });

    it('prepends an opening balance row when a period is selected', () => {
      const data = createSeedWorkspace();
      const rows = generalLedger(data, '112', period);
      expect(rows[0].documentType).toBe('opening');
      expect(rows[0].documentId).toBe('');
      expect(rows[0].date).toBe(period.from);
      // opening balance equals the net of all postings before the period
      let expected = 0;
      for (const document of approvedDocuments(data)) {
        if (document.date >= period.from) break;
        for (const entry of document.entries) {
          if (entry.accountCode === '112')
            expected += entry.debit - entry.credit;
        }
      }
      expect(rows[0].balance).toBe(expected);

      // subsequent rows continue the running balance and stay inside the period
      for (const row of rows.slice(1)) {
        expect(row.date >= period.from && row.date <= period.to).toBe(true);
      }
      let balance = rows[0].balance;
      for (const row of rows.slice(1)) {
        balance += row.debit - row.credit;
        expect(row.balance).toBe(balance);
      }
    });

    it('keeps all-time ledgers unchanged when no period is given', () => {
      const data = createSeedWorkspace();
      const rows = generalLedger(data, '112');
      expect(rows.every((row) => row.documentType !== 'opening')).toBe(true);
      expect(rows.length).toBeGreaterThan(0);
    });
  });
  describe('VAT payments', () => {
    it('builds payment entries settling the payable through the bank', () => {
      const entries = vatPaymentEntries(80000000);
      expect(entries).toHaveLength(2);
      expect(entries[0]).toMatchObject({
        accountCode: '3331',
        debit: 80000000,
        credit: 0,
      });
      expect(entries[1]).toMatchObject({
        accountCode: '112',
        debit: 0,
        credit: 80000000,
      });
    });

    it('validates amount caps, cash pairing and posting shape', () => {
      const data = createSeedWorkspace();
      const payable = Math.max(0, accountLedgerPosition(data, '3331').balance);
      expect(payable).toBeGreaterThan(0);

      const valid = {
        type: 'payment' as const,
        entries: vatPaymentEntries(payable).map((entry, index) => ({
          ...entry,
          id: `entry-${index}`,
        })),
      };
      expect(validateVatPaymentDocument(data, valid)).toEqual([]);

      const excessive = {
        type: 'payment' as const,
        entries: vatPaymentEntries(payable + 1).map((entry, index) => ({
          ...entry,
          id: `entry-${index}`,
        })),
      };
      expect(
        validateVatPaymentDocument(data, excessive).some((error) =>
          error.includes('exceeds the outstanding payable')
        )
      ).toBe(true);

      const wrongCash = {
        type: 'payment' as const,
        entries: valid.entries.map((entry, index) =>
          index === 1 ? { ...entry, credit: entry.credit - 1 } : entry
        ),
      };
      expect(
        validateVatPaymentDocument(data, wrongCash).some((error) =>
          error.includes('exactly the settled amount')
        )
      ).toBe(true);

      const extra = {
        type: 'payment' as const,
        entries: [
          ...valid.entries,
          { id: 'extra', accountCode: '642', debit: 1, credit: 0, memo: '' },
        ],
      };
      expect(
        validateVatPaymentDocument(data, extra).some((error) =>
          error.includes('additional postings')
        )
      ).toBe(true);

      // non-payment types and non-VAT payments are out of scope
      expect(
        validateVatPaymentDocument(data, {
          type: 'journal' as never,
          entries: valid.entries,
        })
      ).toEqual([]);
      expect(
        validateVatPaymentDocument(data, {
          type: 'payment' as const,
          entries: [
            { id: 'a', accountCode: '642', debit: 100, credit: 0, memo: '' },
            { id: 'b', accountCode: '112', debit: 0, credit: 100, memo: '' },
          ],
        })
      ).toEqual([]);
    });

    it('refuses payment when no payable balance is outstanding', () => {
      const data = createSeedWorkspace();
      const empty = { ...data, documents: [] as typeof data.documents };
      const document = {
        type: 'payment' as const,
        entries: vatPaymentEntries(100).map((entry, index) => ({
          ...entry,
          id: `entry-${index}`,
        })),
      };
      expect(
        validateVatPaymentDocument(empty, document).some((error) =>
          error.includes('no outstanding output VAT')
        )
      ).toBe(true);
    });
  });
  describe('cash liquidity', () => {
    it('allows payments within the available bank balance', () => {
      const data = createSeedWorkspace();
      const document = {
        entries: [
          { id: 'a', accountCode: '642', debit: 1000, credit: 0, memo: '' },
          { id: 'b', accountCode: '112', debit: 0, credit: 1000, memo: '' },
        ],
      };
      expect(validateCashLiquidity(data, document)).toEqual([]);
    });

    it('blocks payments exceeding the available balance', () => {
      const data = createSeedWorkspace();
      const bank = accountLedgerPosition(data, '112');
      const document = {
        entries: [
          {
            id: 'a',
            accountCode: '642',
            debit: bank.debit - bank.credit + 1,
            credit: 0,
            memo: '',
          },
          {
            id: 'b',
            accountCode: '112',
            debit: 0,
            credit: bank.debit - bank.credit + 1,
            memo: '',
          },
        ],
      };
      const errors = validateCashLiquidity(data, document);
      expect(errors.some((error) => error.includes('overdraw'))).toBe(true);
    });

    it('counts same-document cash debits toward availability', () => {
      const data = createSeedWorkspace();
      const bank = accountLedgerPosition(data, '112');
      const balance = bank.debit - bank.credit;
      const document = {
        entries: [
          { id: 'a', accountCode: '112', debit: 100, credit: 0, memo: '' },
          {
            id: 'b',
            accountCode: '112',
            debit: 0,
            credit: balance + 100,
            memo: '',
          },
        ],
      };
      expect(validateCashLiquidity(data, document)).toEqual([]);
    });

    it('ignores documents without cash credits', () => {
      const data = createSeedWorkspace();
      const document = {
        entries: [
          { id: 'a', accountCode: '642', debit: 100, credit: 0, memo: '' },
          { id: 'b', accountCode: '411', debit: 0, credit: 100, memo: '' },
        ],
      };
      expect(validateCashLiquidity(data, document)).toEqual([]);
    });
  });
});

describe('amountInWords', () => {
  it('spells integer đồng amounts for vouchers', () => {
    expect(amountInWords(0)).toBe('zero đồng');
    expect(amountInWords(5)).toBe('five đồng');
    expect(amountInWords(21)).toBe('twenty-one đồng');
    expect(amountInWords(115)).toBe('one hundred fifteen đồng');
    expect(amountInWords(25000)).toBe('twenty-five thousand đồng');
    expect(amountInWords(880000000)).toBe('eight hundred eighty million đồng');
    expect(amountInWords(1234567890)).toBe(
      'one billion two hundred thirty-four million five hundred sixty-seven thousand eight hundred ninety đồng'
    );
    expect(amountInWords(1000001)).toBe('one million one đồng');
  });

  it('rejects non-integer and negative amounts', () => {
    expect(amountInWords(-5)).toBe('');
    expect(amountInWords(1.5)).toBe('');
  });
});

describe('searchDocuments', () => {
  it('ranks exact numbers above prefix, substring, party and description', () => {
    const data = createSeedWorkspace();
    const document = data.documents.find(
      (candidate) => candidate.number === 'SI-0001'
    );
    expect(document).toBeDefined();
    const target = {
      ...document!,
      id: 'doc-target',
      number: 'SI-0001',
      description: 'unrelated',
      partyId: undefined,
    };
    const prefixed = {
      ...document!,
      id: 'doc-prefix',
      number: 'SI-0001-COPY',
      description: 'unrelated',
      partyId: undefined,
    };
    const partyMatch = {
      ...document!,
      id: 'doc-party',
      number: 'ZZ-9999',
      description: 'unrelated',
      partyId: document!.partyId,
    };
    const descriptionMatch = {
      ...document!,
      id: 'doc-desc',
      number: 'ZZ-9998',
      description: 'contains si-0001 reference',
      partyId: undefined,
    };
    const haystack = {
      ...data,
      documents: [descriptionMatch, partyMatch, prefixed, target],
    };
    const results = searchDocuments(haystack, 'si-0001');
    expect(results.map((entry) => entry.id)).toEqual([
      'doc-target',
      'doc-prefix',
      'doc-desc',
    ]);
  });

  it('matches parties case-insensitively and respects the limit', () => {
    const data = createSeedWorkspace();
    const customer = data.parties.find((party) => party.role === 'customer');
    expect(customer).toBeDefined();
    const results = searchDocuments(data, customer!.name.toLowerCase());
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((document) => document.partyId === customer!.id)).toBe(
      true
    );
    expect(searchDocuments(data, customer!.name, 1)).toHaveLength(1);
  });

  it('requires at least two characters and trims input', () => {
    const data = createSeedWorkspace();
    expect(searchDocuments(data, 's')).toEqual([]);
    expect(searchDocuments(data, '  ')).toEqual([]);
    expect(searchDocuments(data, ' SI-0001 ').length).toBeGreaterThan(0);
  });
});

describe('payment terms and due dates', () => {
  it('computes due dates from invoice date plus terms', () => {
    expect(invoiceDueDate({ date: '2026-11-08' })).toBe('2026-12-08');
    expect(invoiceDueDate({ date: '2026-11-08', paymentTermsDays: 90 })).toBe(
      '2027-02-06'
    );
    expect(invoiceDueDate({ date: '2026-01-31', paymentTermsDays: 30 })).toBe(
      '2026-03-02'
    );
  });

  it('validates payment terms ranges', () => {
    expect(validatePaymentTerms(undefined)).toEqual([]);
    expect(validatePaymentTerms(30)).toEqual([]);
    expect(validatePaymentTerms(0).join(' ')).toContain('between 1 and 365');
    expect(validatePaymentTerms(366).join(' ')).toContain('between 1 and 365');
    expect(validatePaymentTerms(1.5).join(' ')).toContain('between 1 and 365');
  });

  it('marks settlement rows overdue only when outstanding past the due date', () => {
    const data = createSeedWorkspace();
    const rows = invoiceSettlementRows(data, new Date('2026-12-29T00:00:00Z'));
    const receivable = rows.find((row) => row.invoice.id === 'inv-out-1');
    expect(receivable?.dueDate).toBe('2026-12-08');
    expect(receivable?.overdue).toBe(true);

    const payable = rows.find((row) => row.invoice.id === 'inv-in-2');
    expect(payable?.dueDate).toBe('2027-01-04');
    expect(payable?.overdue).toBe(false);

    // fully settled rows never count as overdue
    const early = invoiceSettlementRows(data, new Date('2026-12-01T00:00:00Z'));
    const earlyReceivable = early.find((row) => row.invoice.id === 'inv-out-1');
    expect(earlyReceivable?.overdue ?? false).toBe(false);
  });
});

describe('audit trail', () => {
  it('derives creation and approval events newest-first', () => {
    const data = createSeedWorkspace();
    const trail = auditTrail(data);
    expect(trail.length).toBeGreaterThan(0);
    for (let index = 1; index < trail.length; index += 1) {
      expect(trail[index - 1].at >= trail[index].at).toBe(true);
    }
    const approved = data.documents.find(
      (document) => document.status === 'approved' && document.approvedAt
    );
    expect(approved).toBeDefined();
    const kinds = trail
      .filter((event) => event.documentId === approved!.id)
      .map((event) => event.kind);
    expect(kinds).toContain('documentCreated');
    expect(kinds).toContain('documentApproved');
  });

  it('interleaves note and attachment events and respects the limit', () => {
    const data = createSeedWorkspace();
    const document = data.documents[0];
    const enriched = {
      ...data,
      notes: [
        {
          id: 'n1',
          documentId: document.id,
          text: 'verified',
          createdAt: '2999-01-01T00:00:00Z',
        },
      ],
      attachments: [
        {
          id: 'a1',
          documentId: document.id,
          fileName: 'scan.pdf',
          fileSize: 10,
          createdAt: '2999-01-02T00:00:00Z',
        },
      ],
    };
    const trail = auditTrail(enriched);
    expect(trail[0].kind).toBe('attachmentAdded');
    expect(trail[1].kind).toBe('noteAdded');
    expect(trail[0].summary).toContain('scan.pdf');
    expect(auditTrail(enriched, 3)).toHaveLength(3);
  });

  it('skips orphan notes and attachments without failing', () => {
    const data = createSeedWorkspace();
    const orphaned = {
      ...data,
      notes: [
        {
          id: 'orphan',
          documentId: 'missing',
          text: 'nowhere',
          createdAt: '2026-12-01T00:00:00Z',
        },
      ],
    };
    expect(
      auditTrail(orphaned).every((event) => event.documentId !== 'missing')
    ).toBe(true);
  });
});

describe('report csv exports', () => {
  it('escapes commas, quotes and newlines per RFC 4180', () => {
    expect(csvEscape('plain')).toBe('plain');
    expect(csvEscape('with,comma')).toBe('"with,comma"');
    expect(csvEscape('with"quote')).toBe('"with""quote"');
    expect(csvEscape('with\nnewline')).toBe('"with\nnewline"');
    expect(csvEscape(42)).toBe('42');
  });

  it('serialises the trial balance with a header row', () => {
    const data = createSeedWorkspace();
    const csv = trialBalanceCsv(trialBalance(data));
    const lines = csv.split('\n');
    expect(lines[0]).toBe('Account,Name,Debit,Credit');
    expect(lines.length).toBeGreaterThan(1);
    const bank = lines.find((line) => line.startsWith('112,'));
    expect(bank).toBeDefined();
  });

  it('serialises ledgers and settlement rows with due dates and overdue flags', () => {
    const data = createSeedWorkspace();
    const ledger = generalLedger(data, '112');
    const csv = generalLedgerCsv(ledger);
    expect(csv.split('\n')[0]).toBe(
      'Date,Document,Description,Debit,Credit,Balance'
    );

    const rows = invoiceSettlementRows(data, new Date('2026-12-29T00:00:00Z'));
    const settlementCsv = invoiceSettlementCsv(rows);
    const receivable = settlementCsv
      .split('\n')
      .find((line) => line.startsWith('EINV-000881,'));
    expect(receivable).toBeDefined();
    expect(receivable).toContain('2026-12-08');
    expect(receivable).toContain('yes');
  });
});

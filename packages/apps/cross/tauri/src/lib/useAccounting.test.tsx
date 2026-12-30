import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { invoiceSettlementRows } from './accounting';
import { useAccounting } from './useAccounting';
import type { DocumentInput } from './types';

const salesInput: DocumentInput = {
  type: 'salesInvoice',
  number: 'SI-TEST-1',
  date: '2026-12-20',
  partyId: 'customer-1',
  description: 'Hook test sale',
  entries: [
    {
      id: 'receivable',
      accountCode: '131',
      debit: 110_000_000,
      credit: 0,
      memo: 'Gross invoice',
    },
    {
      id: 'revenue',
      accountCode: '511',
      debit: 0,
      credit: 100_000_000,
      memo: 'Net revenue',
    },
    {
      id: 'vat',
      accountCode: '3331',
      debit: 0,
      credit: 10_000_000,
      memo: 'Output VAT',
    },
  ],
};

const purchaseInput: DocumentInput = {
  type: 'purchaseInvoice',
  number: 'PI-TEST-1',
  date: '2026-12-21',
  partyId: 'supplier-1',
  description: 'Hook test inventory purchase',
  itemSku: 'SKU-001',
  quantity: 10,
  entries: [
    {
      id: 'inventory',
      accountCode: '156',
      debit: 100_000_000,
      credit: 0,
      memo: 'Net inventory purchase',
    },
    {
      id: 'input-vat',
      accountCode: '33311',
      debit: 10_000_000,
      credit: 0,
      memo: 'Input VAT',
    },
    {
      id: 'payable',
      accountCode: '331',
      debit: 0,
      credit: 110_000_000,
      memo: 'Supplier payable',
    },
  ],
};

const inventorySaleInput: DocumentInput = {
  ...salesInput,
  number: 'SI-TEST-INVENTORY',
  itemSku: 'SKU-001',
  quantity: 2,
  entries: [
    ...salesInput.entries,
    {
      id: 'cogs',
      accountCode: '632',
      debit: 290_000,
      credit: 0,
      memo: 'Cost of goods sold',
    },
    {
      id: 'inventory-out',
      accountCode: '156',
      debit: 0,
      credit: 290_000,
      memo: 'Inventory issue cost',
    },
  ],
};

describe('useAccounting workspace operations', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('creates a linked e-invoice for invoice documents', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    const invoiceCount = result.current.data.invoices.length;

    let documentId = '';
    act(() => {
      documentId = result.current.createDocument(salesInput);
    });

    const document = result.current.data.documents.find(
      (candidate) => candidate.id === documentId
    );
    const invoice = result.current.data.invoices.find(
      (candidate) => candidate.documentId === documentId
    );
    expect(document?.eInvoiceState).toBe('draft');
    expect(invoice).toMatchObject({
      direction: 'outbound',
      number: 'SI-TEST-1',
      netAmount: 100_000_000,
      vatAmount: 10_000_000,
      state: 'draft',
    });
    expect(result.current.data.invoices).toHaveLength(invoiceCount + 1);
  });

  it('moves linked document and invoice e-invoice states together', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    let documentId = '';
    act(() => {
      documentId = result.current.createDocument(salesInput);
    });
    const invoice = result.current.data.invoices.find(
      (candidate) => candidate.documentId === documentId
    );
    expect(invoice).toBeDefined();
    expect(() =>
      result.current.transitionInvoice(invoice!.id, 'issued')
    ).toThrow('before issuing or registering');

    act(() => {
      result.current.transitionDocument(documentId, 'pendingApproval');
    });
    act(() => {
      result.current.transitionDocument(documentId, 'approved');
    });
    act(() => {
      result.current.transitionInvoice(invoice!.id, 'issued');
    });

    expect(
      result.current.data.invoices.find(
        (candidate) => candidate.id === invoice!.id
      )?.state
    ).toBe('issued');
    expect(
      result.current.data.documents.find(
        (candidate) => candidate.id === documentId
      )?.eInvoiceState
    ).toBe('issued');
  });

  it('moves inventory when a purchase invoice is approved', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    const before = result.current.data.items.find(
      (item) => item.sku === 'SKU-001'
    );
    expect(before).toBeDefined();

    let documentId = '';
    act(() => {
      documentId = result.current.createDocument(purchaseInput);
    });
    act(() => {
      result.current.transitionDocument(documentId, 'pendingApproval');
    });
    act(() => {
      result.current.transitionDocument(documentId, 'approved');
    });

    const after = result.current.data.items.find(
      (item) => item.sku === 'SKU-001'
    );
    expect(after?.onHand).toBe((before?.onHand ?? 0) + 10);
    expect(after?.unitCost).toBe(
      Math.round(
        ((before?.onHand ?? 0) * (before?.unitCost ?? 0) + 100_000_000) /
          ((before?.onHand ?? 0) + 10)
      )
    );
  });

  it('reduces inventory when a stock-linked sales invoice is approved', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    const before = result.current.data.items.find(
      (item) => item.sku === 'SKU-001'
    );

    let documentId = '';
    act(() => {
      documentId = result.current.createDocument(inventorySaleInput);
    });
    act(() => {
      result.current.transitionDocument(documentId, 'pendingApproval');
    });
    act(() => {
      result.current.transitionDocument(documentId, 'approved');
    });

    expect(
      result.current.data.items.find((item) => item.sku === 'SKU-001')?.onHand
    ).toBe((before?.onHand ?? 0) - 2);
  });

  it('allocates an approved customer receipt against an open sales invoice', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    const before = invoiceSettlementRows(result.current.data).find(
      (row) => row.invoice.id === 'inv-out-1'
    );
    expect(before?.outstandingAmount).toBe(580_000_000);

    let documentId = '';
    act(() => {
      documentId = result.current.createDocument({
        type: 'receipt',
        number: 'RC-TEST-SETTLE',
        date: '2026-12-22',
        partyId: 'customer-1',
        description: 'Partial settlement of EINV-000881',
        settlementInvoiceId: 'inv-out-1',
        entries: [
          {
            id: 'cash',
            accountCode: '112',
            debit: 50_000_000,
            credit: 0,
            memo: 'Customer bank receipt',
          },
          {
            id: 'receivable',
            accountCode: '131',
            debit: 0,
            credit: 50_000_000,
            memo: 'Settle trade receivable',
          },
        ],
      });
    });
    act(() => {
      result.current.transitionDocument(documentId, 'pendingApproval');
    });
    act(() => {
      result.current.transitionDocument(documentId, 'approved');
    });

    const row = invoiceSettlementRows(result.current.data).find(
      (candidate) => candidate.invoice.id === 'inv-out-1'
    );
    expect(row?.settledAmount).toBe(350_000_000);
    expect(row?.outstandingAmount).toBe(530_000_000);
    expect(
      result.current.data.documents.find(
        (document) => document.id === documentId
      )?.settlementInvoiceId
    ).toBe('inv-out-1');
  });

  it('rejects settlement drafts that exceed the open invoice balance', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    const documentCount = result.current.data.documents.length;

    expect(() =>
      result.current.createDocument({
        type: 'receipt',
        number: 'RC-TEST-OVER',
        date: '2026-12-22',
        partyId: 'customer-1',
        description: 'Over-settlement attempt',
        settlementInvoiceId: 'inv-out-1',
        entries: [
          {
            id: 'cash',
            accountCode: '112',
            debit: 600_000_000,
            credit: 0,
            memo: 'Customer bank receipt',
          },
          {
            id: 'receivable',
            accountCode: '131',
            debit: 0,
            credit: 600_000_000,
            memo: 'Settle trade receivable',
          },
        ],
      })
    ).toThrow('exceeds the open invoice balance');
    expect(result.current.data.documents).toHaveLength(documentCount);
  });

  it('queues depreciation and increments asset elapsed life on approval', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    const before = result.current.data.fixedAssets.find(
      (asset) => asset.id === 'asset-1'
    );
    expect(before?.elapsedMonths).toBe(18);

    let documentId = '';
    act(() => {
      documentId = result.current.createDepreciationDocument('asset-1');
    });

    const pending = result.current.data.documents.find(
      (document) => document.id === documentId
    );
    expect(pending).toMatchObject({
      type: 'journal',
      status: 'pendingApproval',
      fixedAssetId: 'asset-1',
    });
    expect(pending?.entries).toEqual([
      expect.objectContaining({
        accountCode: '642',
        debit: 7_500_000,
      }),
      expect.objectContaining({
        accountCode: '214',
        credit: 7_500_000,
      }),
    ]);

    act(() => {
      result.current.transitionDocument(documentId, 'approved');
    });

    expect(
      result.current.data.fixedAssets.find((asset) => asset.id === 'asset-1')
        ?.elapsedMonths
    ).toBe(19);
    expect(
      result.current.data.documents.find(
        (document) => document.id === documentId
      )?.status
    ).toBe('approved');
  });

  it('prevents duplicate depreciation journals in the same month', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    act(() => {
      result.current.createDepreciationDocument('asset-1');
    });

    expect(() => result.current.createDepreciationDocument('asset-1')).toThrow(
      'already has a depreciation document'
    );
  });

  it('creates and approves warehouse-aware inventory adjustments', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    const before = result.current.data.items.find(
      (item) => item.sku === 'SKU-001'
    );
    expect(before?.onHand).toBe(820);

    let documentId = '';
    act(() => {
      documentId = result.current.createDocument({
        type: 'inventoryAdjustment',
        number: 'IA-TEST-1',
        date: '2026-12-29',
        description: 'North warehouse cycle-count decrease',
        itemSku: 'SKU-001',
        quantity: 3,
        warehouseId: 'warehouse-north',
        adjustmentDirection: 'decrease',
        entries: [
          {
            id: 'expense',
            accountCode: '642',
            debit: 435_000,
            credit: 0,
            memo: 'Inventory shrinkage',
          },
          {
            id: 'inventory',
            accountCode: '156',
            debit: 0,
            credit: 435_000,
            memo: 'Inventory decrease',
          },
        ],
      });
    });
    act(() => {
      result.current.transitionDocument(documentId, 'pendingApproval');
    });
    act(() => {
      result.current.transitionDocument(documentId, 'approved');
    });

    expect(
      result.current.data.items.find((item) => item.sku === 'SKU-001')?.onHand
    ).toBe(817);
    expect(
      result.current.data.warehouseStocks.find(
        (stock) =>
          stock.itemSku === 'SKU-001' && stock.warehouseId === 'warehouse-north'
      )?.onHand
    ).toBe(17);
    expect(
      result.current.data.warehouseStocks.find(
        (stock) =>
          stock.itemSku === 'SKU-001' && stock.warehouseId === 'warehouse-main'
      )?.onHand
    ).toBe(800);
  });

  it('rejects inventory adjustments with inconsistent posting amounts', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    expect(() =>
      result.current.createDocument({
        type: 'inventoryAdjustment',
        number: 'IA-TEST-BAD',
        date: '2026-12-29',
        description: 'Incorrect inventory adjustment',
        itemSku: 'SKU-001',
        quantity: 3,
        warehouseId: 'warehouse-north',
        adjustmentDirection: 'decrease',
        entries: [
          {
            id: 'expense',
            accountCode: '642',
            debit: 400_000,
            credit: 0,
            memo: 'Incorrect amount',
          },
          {
            id: 'inventory',
            accountCode: '156',
            debit: 0,
            credit: 400_000,
            memo: 'Incorrect amount',
          },
        ],
      })
    ).toThrow('inventory (156)');
  });

  it('creates, auto-matches, unmatches and ignores bank statement lines', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    let lineId = '';
    act(() => {
      lineId = result.current.createBankStatementLine({
        date: '2026-12-29',
        reference: 'BANK-MANUAL-1',
        description: 'Manual unmatched bank fee',
        amount: -1_000_000,
      });
    });
    expect(
      result.current.data.bankStatementLines.find((line) => line.id === lineId)
    ).toMatchObject({ status: 'unmatched', amount: -1_000_000 });
    expect(() =>
      result.current.createBankStatementLine({
        date: '2026-12-29',
        reference: 'BANK-MANUAL-1',
        description: 'Duplicate reference',
        amount: -1_000_000,
      })
    ).toThrow('already exists');

    let matchedCount = 0;
    act(() => {
      matchedCount = result.current.autoMatchBankStatementLines();
    });
    expect(matchedCount).toBe(2);
    expect(
      result.current.data.bankStatementLines.find(
        (line) => line.id === 'bank-line-2'
      )
    ).toMatchObject({
      status: 'matched',
      documentId: 'doc-settle-sale-1',
    });
    expect(
      result.current.data.bankStatementLines.find(
        (line) => line.id === 'bank-line-3'
      )
    ).toMatchObject({
      status: 'matched',
      documentId: 'doc-settle-purchase-1',
    });

    act(() => {
      result.current.unmatchBankStatementLine('bank-line-2');
    });
    expect(
      result.current.data.bankStatementLines.find(
        (line) => line.id === 'bank-line-2'
      )
    ).toMatchObject({ status: 'unmatched', documentId: undefined });

    act(() => {
      result.current.setBankStatementLineIgnored(lineId, true);
    });
    expect(
      result.current.data.bankStatementLines.find((line) => line.id === lineId)
        ?.status
    ).toBe('ignored');
    act(() => {
      result.current.setBankStatementLineIgnored(lineId, false);
    });
    expect(
      result.current.data.bankStatementLines.find((line) => line.id === lineId)
        ?.status
    ).toBe('unmatched');
  });

  it('creates and approves warehouse transfer documents', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    let documentId = '';
    act(() => {
      documentId = result.current.createDocument({
        type: 'inventoryTransfer',
        number: 'IT-TEST-1',
        date: '2026-12-29',
        description: 'Transfer rice to north warehouse',
        itemSku: 'SKU-001',
        quantity: 3,
        warehouseId: 'warehouse-main',
        transferWarehouseId: 'warehouse-north',
        entries: [
          {
            id: 'transfer-in',
            accountCode: '156',
            debit: 435_000,
            credit: 0,
            memo: 'Inventory transfer in',
          },
          {
            id: 'transfer-out',
            accountCode: '156',
            debit: 0,
            credit: 435_000,
            memo: 'Inventory transfer out',
          },
        ],
      });
    });
    act(() => {
      result.current.transitionDocument(documentId, 'pendingApproval');
    });
    act(() => {
      result.current.transitionDocument(documentId, 'approved');
    });

    expect(
      result.current.data.items.find((item) => item.sku === 'SKU-001')?.onHand
    ).toBe(820);
    expect(
      result.current.data.warehouseStocks.find(
        (stock) =>
          stock.itemSku === 'SKU-001' && stock.warehouseId === 'warehouse-main'
      )?.onHand
    ).toBe(797);
    expect(
      result.current.data.warehouseStocks.find(
        (stock) =>
          stock.itemSku === 'SKU-001' && stock.warehouseId === 'warehouse-north'
      )?.onHand
    ).toBe(23);
  });

  it('rejects transfers with duplicate source and target warehouses', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    expect(() =>
      result.current.createDocument({
        type: 'inventoryTransfer',
        number: 'IT-TEST-BAD',
        date: '2026-12-29',
        description: 'Invalid same-warehouse transfer',
        itemSku: 'SKU-001',
        quantity: 1,
        warehouseId: 'warehouse-main',
        transferWarehouseId: 'warehouse-main',
        entries: [
          {
            id: 'transfer-in',
            accountCode: '156',
            debit: 145_000,
            credit: 0,
            memo: 'Inventory transfer in',
          },
          {
            id: 'transfer-out',
            accountCode: '156',
            debit: 0,
            credit: 145_000,
            memo: 'Inventory transfer out',
          },
        ],
      })
    ).toThrow('must be different');
  });

  it('imports bank statement CSV files atomically and rejects duplicates', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    const csv =
      'date,reference,description,amount\n' +
      '2026-12-29,BANK-CSV-HOOK-1,Customer transfer,1000000\n' +
      '2026-12-30,BANK-CSV-HOOK-2,Bank fee,-500000\n';

    let imported = 0;
    act(() => {
      imported = result.current.importBankStatementLines(csv);
    });
    expect(imported).toBe(2);
    expect(
      result.current.data.bankStatementLines.filter((line) =>
        line.reference.startsWith('BANK-CSV-HOOK')
      )
    ).toHaveLength(2);
    expect(() => result.current.importBankStatementLines(csv)).toThrow(
      'already exists'
    );
    expect(
      result.current.data.bankStatementLines.filter((line) =>
        line.reference.startsWith('BANK-CSV-HOOK')
      )
    ).toHaveLength(2);
  });

  it('surfaces unreadable stored workspaces as a recoverable error state', async () => {
    window.localStorage.setItem('open-accounting.workspace.v1', '{bad json');
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    expect(result.current.workspaceError).toContain('unreadable');
    expect(result.current.data.company.name).toContain('Demo');
    act(() => {
      result.current.clearWorkspaceError();
    });
    expect(result.current.workspaceError).toBeNull();
  });

  it('migrates imported legacy workspaces with inventory and bank defaults', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    const legacy = {
      ...result.current.data,
    } as Partial<typeof result.current.data>;
    delete legacy.warehouses;
    delete legacy.warehouseStocks;
    delete legacy.bankStatementLines;

    act(() => {
      result.current.importWorkspace(JSON.stringify(legacy));
    });

    expect(result.current.data.warehouses).toHaveLength(1);
    expect(
      result.current.data.warehouseStocks
        .filter((stock) => stock.itemSku === 'SKU-001')
        .reduce((total, stock) => total + stock.onHand, 0)
    ).toBe(820);
    expect(result.current.data.bankStatementLines).toEqual([]);
  });

  it('creates and approves linked sales adjustment corrections', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    expect(() =>
      result.current.transitionInvoice('inv-out-1', 'adjusted')
    ).toThrow('Cannot move invoice');

    let correctionId = '';
    act(() => {
      correctionId = result.current.createInvoiceCorrectionDocument({
        invoiceId: 'inv-out-1',
        kind: 'adjustment',
        correctionDirection: 'decrease',
        grossAmount: 110_000_000,
        number: 'ADJ-EINV-000881',
        date: '2026-12-22',
        description: 'Partial sales price decrease',
      });
    });
    expect(
      result.current.data.documents.find(
        (document) => document.id === correctionId
      )
    ).toMatchObject({
      type: 'invoiceAdjustment',
      status: 'draft',
      correctedInvoiceId: 'inv-out-1',
    });

    act(() => {
      result.current.transitionDocument(correctionId, 'pendingApproval');
    });
    act(() => {
      result.current.transitionDocument(correctionId, 'approved');
    });

    expect(
      result.current.data.invoices.find((invoice) => invoice.id === 'inv-out-1')
        ?.state
    ).toBe('adjusted');
    expect(
      result.current.data.documents.find(
        (document) => document.id === 'doc-sale-1'
      )?.eInvoiceState
    ).toBe('adjusted');
    expect(
      invoiceSettlementRows(result.current.data).find(
        (row) => row.invoice.id === 'inv-out-1'
      )
    ).toMatchObject({
      grossAmount: 770_000_000,
      settledAmount: 300_000_000,
      outstandingAmount: 470_000_000,
    });
  });

  it('cancels an issued purchase e-invoice through a linked correction document', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    let sourceDocumentId = '';
    act(() => {
      sourceDocumentId = result.current.createDocument({
        ...purchaseInput,
        number: 'PI-CANCEL-TEST',
        itemSku: undefined,
        quantity: undefined,
        entries: purchaseInput.entries.map((entry, index) =>
          index === 0 ? { ...entry, accountCode: '642' } : entry
        ),
      });
    });
    act(() => {
      result.current.transitionDocument(sourceDocumentId, 'pendingApproval');
    });
    act(() => {
      result.current.transitionDocument(sourceDocumentId, 'approved');
    });
    const invoice = result.current.data.invoices.find(
      (candidate) => candidate.documentId === sourceDocumentId
    );
    expect(invoice).toBeDefined();
    act(() => {
      result.current.transitionInvoice(invoice!.id, 'issued');
    });

    let correctionId = '';
    act(() => {
      correctionId = result.current.createInvoiceCorrectionDocument({
        invoiceId: invoice!.id,
        kind: 'cancellation',
        number: 'CXL-PI-CANCEL-TEST',
        date: '2026-12-23',
        description: 'Cancel incorrect supplier invoice',
      });
    });
    act(() => {
      result.current.transitionDocument(correctionId, 'pendingApproval');
    });
    act(() => {
      result.current.transitionDocument(correctionId, 'approved');
    });

    expect(
      result.current.data.invoices.find(
        (candidate) => candidate.id === invoice!.id
      )?.state
    ).toBe('cancelled');
    expect(
      invoiceSettlementRows(result.current.data).find(
        (row) => row.invoice.id === invoice!.id
      )
    ).toMatchObject({
      grossAmount: 0,
      outstandingAmount: 0,
      settlementStatus: 'settled',
    });
  });

  it('rejects over-settled cancellations and excessive stock correction quantities', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    expect(() =>
      result.current.createInvoiceCorrectionDocument({
        invoiceId: 'inv-out-1',
        kind: 'cancellation',
        number: 'CXL-BLOCKED',
        date: '2026-12-23',
        description: 'Attempt to cancel a partially settled invoice',
      })
    ).toThrow('unsettled correctable balance');

    let stockDocumentId = '';
    act(() => {
      stockDocumentId = result.current.createDocument({
        ...purchaseInput,
        number: 'PI-STOCK-CORRECTION',
        itemSku: 'SKU-001',
        quantity: 10,
      });
    });
    act(() => {
      result.current.transitionDocument(stockDocumentId, 'pendingApproval');
    });
    act(() => {
      result.current.transitionDocument(stockDocumentId, 'approved');
    });
    const stockInvoice = result.current.data.invoices.find(
      (candidate) => candidate.documentId === stockDocumentId
    );
    act(() => {
      result.current.transitionInvoice(stockInvoice!.id, 'issued');
    });

    expect(() =>
      result.current.createInvoiceCorrectionDocument({
        invoiceId: stockInvoice!.id,
        kind: 'adjustment',
        correctionDirection: 'decrease',
        grossAmount: 11_000_000,
        quantity: 11,
        number: 'ADJ-STOCK-BLOCKED',
        date: '2026-12-23',
        description: 'Attempt to return more than the purchased quantity',
      })
    ).toThrow('correctable quantity of 10');
  });

  it('applies purchase e-invoice corrections to warehouse stock', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    let sourceDocumentId = '';
    act(() => {
      sourceDocumentId = result.current.createDocument({
        ...purchaseInput,
        number: 'PI-STOCK-ADJUSTMENT',
        itemSku: 'SKU-001',
        quantity: 10,
      });
    });
    act(() => {
      result.current.transitionDocument(sourceDocumentId, 'pendingApproval');
    });
    act(() => {
      result.current.transitionDocument(sourceDocumentId, 'approved');
    });
    const invoice = result.current.data.invoices.find(
      (candidate) => candidate.documentId === sourceDocumentId
    );
    act(() => {
      result.current.transitionInvoice(invoice!.id, 'issued');
    });
    const itemBeforeCorrection = result.current.data.items.find(
      (item) => item.sku === 'SKU-001'
    );
    const quantityBeforeCorrection = itemBeforeCorrection?.onHand;

    let correctionId = '';
    act(() => {
      correctionId = result.current.createInvoiceCorrectionDocument({
        invoiceId: invoice!.id,
        kind: 'adjustment',
        correctionDirection: 'decrease',
        grossAmount: 11_000_000,
        quantity: 1,
        number: 'ADJ-PI-STOCK',
        date: '2026-12-23',
        description: 'Return one purchased bag to the supplier',
      });
    });
    expect(
      result.current.data.documents.find(
        (document) => document.id === correctionId
      )
    ).toMatchObject({
      itemSku: 'SKU-001',
      quantity: 1,
      warehouseId: 'warehouse-main',
    });
    act(() => {
      result.current.transitionDocument(correctionId, 'pendingApproval');
    });
    act(() => {
      result.current.transitionDocument(correctionId, 'approved');
    });

    const correctedItem = result.current.data.items.find(
      (item) => item.sku === 'SKU-001'
    );
    expect(correctedItem?.onHand).toBe((quantityBeforeCorrection ?? 0) - 1);
    expect(correctedItem?.unitCost).toBe(
      Math.round(
        ((quantityBeforeCorrection ?? 0) *
          (itemBeforeCorrection?.unitCost ?? 0) -
          10_000_000) /
          ((quantityBeforeCorrection ?? 0) - 1)
      )
    );
    expect(
      result.current.data.invoices.find(
        (candidate) => candidate.id === invoice!.id
      )?.state
    ).toBe('adjusted');
  });

  it('applies sales e-invoice corrections to stock and COGS', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    let sourceDocumentId = '';
    act(() => {
      sourceDocumentId = result.current.createDocument(inventorySaleInput);
    });
    act(() => {
      result.current.transitionDocument(sourceDocumentId, 'pendingApproval');
    });
    act(() => {
      result.current.transitionDocument(sourceDocumentId, 'approved');
    });
    const invoice = result.current.data.invoices.find(
      (candidate) => candidate.documentId === sourceDocumentId
    );
    act(() => {
      result.current.transitionInvoice(invoice!.id, 'issued');
    });
    const quantityBeforeCorrection = result.current.data.items.find(
      (item) => item.sku === 'SKU-001'
    )?.onHand;

    let correctionId = '';
    act(() => {
      correctionId = result.current.createInvoiceCorrectionDocument({
        invoiceId: invoice!.id,
        kind: 'adjustment',
        correctionDirection: 'decrease',
        grossAmount: 55_000_000,
        quantity: 1,
        number: 'ADJ-SI-STOCK',
        date: '2026-12-23',
        description: 'Customer returns one sold bag',
      });
    });
    const correction = result.current.data.documents.find(
      (document) => document.id === correctionId
    );
    expect(correction).toMatchObject({
      itemSku: 'SKU-001',
      quantity: 1,
      warehouseId: 'warehouse-main',
    });
    expect(correction?.entries).toEqual(
      expect.arrayContaining([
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
    act(() => {
      result.current.transitionDocument(correctionId, 'pendingApproval');
    });
    act(() => {
      result.current.transitionDocument(correctionId, 'approved');
    });

    expect(
      result.current.data.items.find((item) => item.sku === 'SKU-001')?.onHand
    ).toBe((quantityBeforeCorrection ?? 0) + 1);

    let increaseCorrectionId = '';
    act(() => {
      increaseCorrectionId = result.current.createInvoiceCorrectionDocument({
        invoiceId: invoice!.id,
        kind: 'adjustment',
        correctionDirection: 'increase',
        grossAmount: 55_000_000,
        quantity: 1,
        number: 'ADJ-SI-STOCK-INCREASE',
        date: '2026-12-24',
        description: 'Additional sold bag on the same invoice',
      });
    });
    expect(
      result.current.data.documents.find(
        (document) => document.id === increaseCorrectionId
      )?.entries
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          accountCode: '632',
          debit: 145_000,
          credit: 0,
        }),
        expect.objectContaining({
          accountCode: '156',
          debit: 0,
          credit: 145_000,
        }),
      ])
    );
    act(() => {
      result.current.transitionDocument(
        increaseCorrectionId,
        'pendingApproval'
      );
    });
    act(() => {
      result.current.transitionDocument(increaseCorrectionId, 'approved');
    });
    expect(
      result.current.data.items.find((item) => item.sku === 'SKU-001')?.onHand
    ).toBe(quantityBeforeCorrection ?? 0);
    expect(
      result.current.data.invoices.find(
        (candidate) => candidate.id === invoice!.id
      )?.state
    ).toBe('adjusted');
  });

  it('rejects invalid document and invoice transitions before mutating state', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    const draft = result.current.data.documents.find(
      (document) => document.status === 'draft'
    );
    const invoice = result.current.data.invoices.find(
      (candidate) => candidate.state === 'draft'
    );
    expect(draft).toBeDefined();
    expect(invoice).toBeDefined();

    expect(() =>
      result.current.transitionDocument(draft!.id, 'approved')
    ).toThrow('Cannot move');
    expect(() =>
      result.current.transitionInvoice(invoice!.id, 'adjusted')
    ).toThrow('Cannot move invoice');
  });
  it('updates the company profile with validation', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    act(() => {
      result.current.updateCompanyProfile({
        name: '  Hanoi Trading Co.  ',
        taxCode: '010-9998887',
      });
    });
    expect(result.current.data.company.name).toBe('Hanoi Trading Co.');
    expect(result.current.data.company.taxCode).toBe('0109998887');

    expect(() =>
      result.current.updateCompanyProfile({ name: '', taxCode: '0101234567' })
    ).toThrow('Company name is required');
    expect(() =>
      result.current.updateCompanyProfile({ name: 'Valid', taxCode: '123' })
    ).toThrow('Tax code');
  });

  it('creates and updates parties with validation', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    const before = result.current.data.parties.length;

    let partyId = '';
    act(() => {
      partyId = result.current.saveParty({
        role: 'supplier',
        name: 'Delta Materials',
        taxCode: '0102223334',
        riskLevel: 'medium',
      });
    });
    expect(result.current.data.parties).toHaveLength(before + 1);
    expect(
      result.current.data.parties.find((party) => party.id === partyId)?.name
    ).toBe('Delta Materials');

    act(() => {
      result.current.saveParty(
        {
          role: 'supplier',
          name: 'Delta Materials JSC',
          taxCode: '0102223334',
          riskLevel: 'low',
        },
        partyId
      );
    });
    const updated = result.current.data.parties.find(
      (party) => party.id === partyId
    );
    expect(updated?.name).toBe('Delta Materials JSC');
    expect(updated?.riskLevel).toBe('low');
    expect(result.current.data.parties).toHaveLength(before + 1);

    expect(() =>
      result.current.saveParty({
        role: 'customer',
        name: 'Duplicate',
        taxCode: '0102223334',
        riskLevel: 'low',
      })
    ).toThrow('already uses this tax code');
    expect(() =>
      result.current.saveParty(
        {
          role: 'customer',
          name: 'Ghost',
          taxCode: '0100000000',
          riskLevel: 'low',
        },
        'missing-party'
      )
    ).toThrow('Party not found');
  });

  it('creates items with initial cost and preserves valuation on update', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    act(() => {
      result.current.saveItem({
        sku: 'sku-900',
        name: 'Premium coffee 1kg',
        unit: 'bag',
        reorderPoint: 20,
        unitCost: 125000,
      });
    });
    const created = result.current.data.items.find(
      (item) => item.sku === 'SKU-900'
    );
    expect(created).toMatchObject({
      name: 'Premium coffee 1kg',
      onHand: 0,
      unitCost: 125000,
      reorderPoint: 20,
    });

    act(() => {
      result.current.saveItem(
        {
          sku: 'SKU-900',
          name: 'Premium coffee 1kg (new crop)',
          unit: 'bag',
          reorderPoint: 30,
          unitCost: 1,
        },
        'SKU-900'
      );
    });
    const updatedItem = result.current.data.items.find(
      (item) => item.sku === 'SKU-900'
    );
    expect(updatedItem?.name).toBe('Premium coffee 1kg (new crop)');
    expect(updatedItem?.reorderPoint).toBe(30);
    expect(updatedItem?.unitCost).toBe(125000);

    const existing = result.current.data.items[0];
    expect(() =>
      result.current.saveItem(
        {
          sku: 'renamed-sku',
          name: 'Rename attempt',
          unit: 'kg',
          reorderPoint: 0,
          unitCost: 0,
        },
        existing.sku
      )
    ).toThrow('SKU cannot change');
    expect(() =>
      result.current.saveItem({
        sku: existing.sku,
        name: 'Duplicate',
        unit: 'kg',
        reorderPoint: 0,
        unitCost: 0,
      })
    ).toThrow('already exists');
  });

  it('creates and updates warehouses with validation', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    const before = result.current.data.warehouses.length;

    let warehouseId = '';
    act(() => {
      warehouseId = result.current.saveWarehouse({
        code: 'south',
        name: 'South warehouse',
      });
    });
    expect(result.current.data.warehouses).toHaveLength(before + 1);
    const created = result.current.data.warehouses.find(
      (warehouse) => warehouse.id === warehouseId
    );
    expect(created).toMatchObject({ code: 'SOUTH', name: 'South warehouse' });

    act(() => {
      result.current.saveWarehouse(
        { code: 'SOUTH', name: 'South distribution hub' },
        warehouseId
      );
    });
    expect(
      result.current.data.warehouses.find(
        (warehouse) => warehouse.id === warehouseId
      )?.name
    ).toBe('South distribution hub');

    expect(() =>
      result.current.saveWarehouse({ code: 'south', name: 'Duplicate' })
    ).toThrow('already in use');
    expect(() =>
      result.current.saveWarehouse({ code: 'ok', name: 'Ghost' }, 'missing')
    ).toThrow('Warehouse not found');
  });
  it('creates fixed assets with validation', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    const before = result.current.data.fixedAssets.length;

    act(() => {
      result.current.saveFixedAsset({
        code: 'fa-100',
        name: 'New forklift',
        cost: 150000000,
        usefulLifeMonths: 72,
      });
    });
    expect(result.current.data.fixedAssets).toHaveLength(before + 1);
    const created = result.current.data.fixedAssets.at(-1);
    expect(created).toMatchObject({
      code: 'FA-100',
      name: 'New forklift',
      elapsedMonths: 0,
      status: 'active',
    });

    expect(() =>
      result.current.saveFixedAsset({
        code: 'FA-100',
        name: 'Duplicate',
        cost: 1,
        usefulLifeMonths: 12,
      })
    ).toThrow('already in use');
    expect(() =>
      result.current.saveFixedAsset({
        code: 'FA-200',
        name: 'Broken',
        cost: 0,
        usefulLifeMonths: 12,
      })
    ).toThrow('positive integer');
  });

  it('runs the disposal workflow from draft to approved write-off', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    const asset = result.current.data.fixedAssets[0];

    let documentId = '';
    act(() => {
      documentId = result.current.createAssetDisposalDocument(asset.id);
    });
    const document = result.current.data.documents.find(
      (candidate) => candidate.id === documentId
    );
    expect(document).toMatchObject({
      type: 'assetDisposal',
      status: 'pendingApproval',
      fixedAssetId: asset.id,
    });
    const debit = document!.entries.reduce(
      (total, entry) => total + entry.debit,
      0
    );
    const credit = document!.entries.reduce(
      (total, entry) => total + entry.credit,
      0
    );
    expect(debit).toBe(credit);
    expect(debit).toBe(asset.cost);

    expect(() => result.current.createAssetDisposalDocument(asset.id)).toThrow(
      'open disposal'
    );

    act(() => {
      result.current.transitionDocument(documentId, 'approved');
    });
    const disposed = result.current.data.fixedAssets.find(
      (candidate) => candidate.id === asset.id
    );
    expect(disposed?.status).toBe('disposed');
    expect(disposed?.elapsedMonths).toBe(asset.elapsedMonths);

    expect(() => result.current.createAssetDisposalDocument(asset.id)).toThrow(
      'already been disposed'
    );
    expect(() => result.current.createDepreciationDocument(asset.id)).toThrow(
      'disposed'
    );
  });

  it('blocks stale disposal approval when depreciation advanced meanwhile', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    const asset = result.current.data.fixedAssets[1];

    let disposalId = '';
    act(() => {
      disposalId = result.current.createAssetDisposalDocument(asset.id);
    });

    let depreciationId = '';
    act(() => {
      depreciationId = result.current.createDepreciationDocument(asset.id);
    });
    act(() => {
      result.current.transitionDocument(depreciationId, 'approved');
    });

    expect(() =>
      result.current.transitionDocument(disposalId, 'approved')
    ).toThrow('stale');
  });
  it('queues and approves a VAT settlement that offsets ledger balances', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    let documentId = '';
    act(() => {
      documentId = result.current.createVatSettlementDocument();
    });
    const document = result.current.data.documents.find(
      (candidate) => candidate.id === documentId
    );
    expect(document).toMatchObject({
      type: 'vatSettlement',
      status: 'pendingApproval',
    });
    const debit = document!.entries.reduce(
      (total, entry) => total + entry.debit,
      0
    );
    expect(debit).toBeGreaterThan(0);

    expect(() => result.current.createVatSettlementDocument()).toThrow(
      'already exists'
    );

    act(() => {
      result.current.transitionDocument(documentId, 'approved');
    });
    const approved = result.current.data.documents.find(
      (candidate) => candidate.id === documentId
    );
    expect(approved?.status).toBe('approved');
  });
  it('queues and approves income closing that zeroes operational balances', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    let documentId = '';
    act(() => {
      documentId = result.current.createIncomeClosingDocument();
    });
    const document = result.current.data.documents.find(
      (candidate) => candidate.id === documentId
    );
    expect(document).toMatchObject({
      type: 'incomeClosing',
      status: 'pendingApproval',
    });
    const debit = document!.entries.reduce(
      (total, entry) => total + entry.debit,
      0
    );
    const credit = document!.entries.reduce(
      (total, entry) => total + entry.credit,
      0
    );
    expect(debit).toBe(credit);
    expect(debit).toBeGreaterThan(0);

    expect(() => result.current.createIncomeClosingDocument()).toThrow(
      'already exists'
    );

    act(() => {
      result.current.transitionDocument(documentId, 'approved');
    });
    expect(
      result.current.data.documents.find(
        (candidate) => candidate.id === documentId
      )?.status
    ).toBe('approved');

    expect(() => result.current.createIncomeClosingDocument()).toThrow();
  });
  it('creates and approves opening balance documents', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    expect(() =>
      result.current.createOpeningBalanceDocument({
        date: '2026-11-01',
        description: 'Unbalanced',
        amounts: [{ accountCode: '112', amount: 1000 }],
      })
    ).toThrow();

    expect(() =>
      result.current.createOpeningBalanceDocument({
        date: '2026-11-01',
        description: 'Operational',
        amounts: [
          { accountCode: '511', amount: 1000 },
          { accountCode: '411', amount: 1000 },
        ],
      })
    ).toThrow('balance-sheet');

    let documentId = '';
    act(() => {
      documentId = result.current.createOpeningBalanceDocument({
        date: '2026-11-01',
        description: 'Additional migrated balances',
        amounts: [
          { accountCode: '111', amount: 5000000 },
          { accountCode: '411', amount: 5000000 },
        ],
      });
    });
    const document = result.current.data.documents.find(
      (candidate) => candidate.id === documentId
    );
    expect(document).toMatchObject({
      type: 'openingBalance',
      status: 'pendingApproval',
    });
    expect(document!.entries).toHaveLength(2);

    act(() => {
      result.current.transitionDocument(documentId, 'approved');
    });
    expect(
      result.current.data.documents.find(
        (candidate) => candidate.id === documentId
      )?.status
    ).toBe('approved');
  });
  it('queues and approves a VAT payment that settles the payable balance', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    let documentId = '';
    act(() => {
      documentId = result.current.createVatPaymentDocument();
    });
    const document = result.current.data.documents.find(
      (candidate) => candidate.id === documentId
    );
    expect(document).toMatchObject({
      type: 'payment',
      status: 'pendingApproval',
    });
    const debit = document!.entries
      .filter((entry) => entry.accountCode === '3331')
      .reduce((total, entry) => total + entry.debit, 0);
    expect(debit).toBeGreaterThan(0);
    expect(document!.entries).toHaveLength(2);

    act(() => {
      result.current.transitionDocument(documentId, 'approved');
    });
    expect(
      result.current.data.documents.find(
        (candidate) => candidate.id === documentId
      )?.status
    ).toBe('approved');

    // payable fully settled: no further payment can be created
    expect(() => result.current.createVatPaymentDocument()).toThrow(
      'no outstanding output VAT payable'
    );
  });
  it('blocks approval of payments that would overdraw the bank account', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    const bank = result.current.data.documents
      .filter((document) => document.status === 'approved')
      .reduce((total, document) => {
        for (const entry of document.entries) {
          if (entry.accountCode === '112') total += entry.debit - entry.credit;
        }
        return total;
      }, 0);

    // create an oversized payment directly through the document form path
    const overdraft = bank + 1;
    let documentId = '';
    act(() => {
      documentId = result.current.createDocument({
        type: 'payment',
        number: 'PMT-OVERDRAFT',
        date: '2026-12-30',
        description: 'Overdraft attempt',
        entries: [
          {
            id: 'od-1',
            accountCode: '642',
            debit: overdraft,
            credit: 0,
            memo: '',
          },
          {
            id: 'od-2',
            accountCode: '112',
            debit: 0,
            credit: overdraft,
            memo: '',
          },
        ],
      });
    });
    const created = result.current.data.documents.find(
      (candidate) => candidate.id === documentId
    );
    if (created?.status === 'draft') {
      act(() => {
        result.current.transitionDocument(documentId, 'pendingApproval');
      });
    }
    expect(() =>
      result.current.transitionDocument(documentId, 'approved')
    ).toThrow('overdraw');
  });

  it('appends document notes without mutating the document', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    const documentId = result.current.data.documents[0].id;
    const before = result.current.data.documents[0];

    act(() => {
      result.current.addDocumentNote(documentId, '  Verified with supplier.  ');
    });
    const notes = result.current.data.notes.filter(
      (note) => note.documentId === documentId
    );
    expect(notes).toHaveLength(1);
    expect(notes[0].text).toBe('Verified with supplier.');
    expect(result.current.data.documents[0]).toEqual(before);

    expect(() => result.current.addDocumentNote(documentId, '   ')).toThrow(
      'empty'
    );
    expect(() =>
      result.current.addDocumentNote('missing-document', 'text')
    ).toThrow('existing document');
  });

  it('registers and removes document attachments', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    const documentId = result.current.data.documents[0].id;
    const before = result.current.data.documents[0];

    act(() => {
      result.current.addDocumentAttachment({
        documentId,
        fileName: '  supplier-invoice.pdf  ',
        fileSize: 48211,
        mimeType: 'application/pdf',
      });
    });
    const attachments = result.current.data.attachments.filter(
      (attachment) => attachment.documentId === documentId
    );
    expect(attachments).toHaveLength(1);
    expect(attachments[0].fileName).toBe('supplier-invoice.pdf');
    expect(attachments[0].fileSize).toBe(48211);

    act(() => {
      result.current.addDocumentAttachment({
        documentId,
        fileName: 'signed-scan.png',
        fileSize: 904,
        mimeType: 'image/png',
        sha256: 'ab12cd34',
      });
    });
    const hashed = result.current.data.attachments.find(
      (attachment) => attachment.fileName === 'signed-scan.png'
    );
    expect(hashed?.sha256).toBe('ab12cd34');
    expect(result.current.data.documents[0]).toEqual(before);

    expect(() =>
      result.current.addDocumentAttachment({
        documentId,
        fileName: '   ',
        fileSize: 1,
      })
    ).toThrow('empty');
    expect(() =>
      result.current.addDocumentAttachment({
        documentId: 'missing-document',
        fileName: 'file.pdf',
        fileSize: 1,
      })
    ).toThrow('existing document');

    act(() => {
      result.current.removeDocumentAttachment(attachments[0].id);
    });
    const remaining = result.current.data.attachments.filter(
      (attachment) => attachment.documentId === documentId
    );
    expect(remaining).toHaveLength(1);
    expect(remaining[0].fileName).toBe('signed-scan.png');
  });

  it('bulk-approves valid documents and reports per-document failures', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    // submit all drafts so they become approvable
    const drafts = result.current.data.documents.filter(
      (document) => document.status === 'draft'
    );
    for (const document of drafts) {
      act(() => {
        result.current.transitionDocument(document.id, 'pendingApproval');
      });
    }
    const pending = result.current.data.documents.filter(
      (document) => document.status === 'pendingApproval'
    );
    expect(pending.length).toBeGreaterThan(1);

    let outcome!: ReturnType<typeof result.current.approveDocuments>;
    act(() => {
      outcome = result.current.approveDocuments([
        ...pending.map((document) => document.id),
        'missing-id',
      ]);
    });
    expect(outcome.approved.length).toBe(pending.length);
    expect(outcome.failed).toHaveLength(1);
    expect(outcome.failed[0].error).toContain('not found');
    expect(
      result.current.data.documents.filter(
        (document) => document.status === 'pendingApproval'
      )
    ).toHaveLength(0);
  });

  it('bulk approval threads liquidity so joint overdrafts fail', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    const cash = result.current.data.accounts.find(
      (account) => account.code === '112'
    );
    expect(cash).toBeDefined();
    const bankPosition = result.current.data.documents
      .filter((document) => document.status === 'approved')
      .flatMap((document) => document.entries)
      .filter((entry) => entry.accountCode === '112')
      .reduce((total, entry) => total + entry.debit - entry.credit, 0);
    expect(bankPosition).toBeGreaterThan(0);

    // create two payments that each fit in the bank balance but jointly overdraw
    const amount = Math.floor(bankPosition / 2) + 1;
    const ids: string[] = [];
    for (const label of ['first', 'second']) {
      act(() => {
        ids.push(
          result.current.createDocument({
            type: 'payment',
            number: `PAY-BULK-${label}`,
            date: '2026-12-20',
            description: `bulk liquidity probe ${label}`,
            entries: [
              {
                id: 'e1',
                accountCode: '642',
                debit: amount,
                credit: 0,
                memo: '',
              },
              {
                id: 'e2',
                accountCode: '112',
                debit: 0,
                credit: amount,
                memo: '',
              },
            ],
          })
        );
      });
    }
    for (const id of ids) {
      act(() => {
        result.current.transitionDocument(id, 'pendingApproval');
      });
    }
    let outcome!: ReturnType<typeof result.current.approveDocuments>;
    act(() => {
      outcome = result.current.approveDocuments(ids);
    });
    // exactly one approval succeeds; the second is rejected by liquidity
    expect(outcome.approved).toHaveLength(1);
    expect(outcome.failed).toHaveLength(1);
    expect(outcome.failed[0].error).toContain('overdraw');
  });

  it('generates due recurring documents as drafts and advances dates', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    // seed template is due 2027-01-05 — nothing due before then
    const before = result.current.data.documents.length;
    act(() => {
      result.current.saveRecurringTemplate({
        label: 'Insurance',
        type: 'payment',
        description: 'Monthly insurance premium',
        amount: 5_000_000,
        debitAccount: '642',
        creditAccount: '112',
        nextDate: '2020-01-15',
      });
    });
    let generated = 0;
    act(() => {
      generated = result.current.generateRecurringDocuments();
    });
    expect(generated).toBeGreaterThan(1);
    const created = result.current.data.documents.filter((document) =>
      document.number.startsWith('REC-')
    );
    expect(created).toHaveLength(generated);
    expect(created.every((document) => document.status === 'draft')).toBe(true);
    expect(created.every((document) => document.type === 'payment')).toBe(true);
    // template next date advanced beyond today
    const template = result.current.data.recurringTemplates.find(
      (candidate) => candidate.label === 'Insurance'
    );
    const today = new Date().toISOString().slice(0, 10);
    expect(template!.nextDate > today).toBe(true);
    // monthly spacing preserved
    expect(template!.nextDate.endsWith('-15')).toBe(true);
    expect(
      result.current.data.documents.length - before === generated ||
        result.current.data.documents.length === before + generated
    ).toBe(true);

    // second run generates nothing new
    let again = -1;
    act(() => {
      again = result.current.generateRecurringDocuments();
    });
    expect(again).toBe(0);
  });

  it('duplicates operational documents as fresh drafts', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    const source = result.current.data.documents.find(
      (document) => document.number === 'PV-0002'
    );
    expect(source).toBeDefined();
    const countBefore = result.current.data.documents.length;

    let newId = '';
    act(() => {
      newId = result.current.duplicateDocument(source!.id);
    });
    expect(newId).not.toBe(source!.id);
    expect(result.current.data.documents.length).toBe(countBefore + 1);
    const clone = result.current.data.documents.find(
      (document) => document.id === newId
    );
    expect(clone).toBeDefined();
    expect(clone!.status).toBe('draft');
    expect(clone!.number).toBe('PV-0002-COPY');
    expect(clone!.approvedAt).toBeUndefined();
    expect(clone!.entries.length).toBe(source!.entries.length);
    expect(clone!.entries[0].debit).toBe(source!.entries[0].debit);
    expect(clone!.settlementInvoiceId).toBeUndefined();

    // second duplication dedupes the number
    act(() => {
      result.current.duplicateDocument(source!.id);
    });
    expect(
      result.current.data.documents.some(
        (document) => document.number === 'PV-0002-COPY2'
      )
    ).toBe(true);
  });

  it('blocks duplication of generated documents', async () => {
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    const opening = result.current.data.documents.find(
      (document) => document.type === 'openingBalance'
    );
    expect(opening).toBeDefined();
    expect(() => result.current.duplicateDocument(opening!.id)).toThrow(
      'dedicated workflows'
    );
    expect(() => result.current.duplicateDocument('missing')).toThrow(
      'not found'
    );
  });
});

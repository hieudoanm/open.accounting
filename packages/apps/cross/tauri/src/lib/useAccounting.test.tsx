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
});

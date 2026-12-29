'use client';

import { useCallback, useEffect, useState } from 'react';

import {
  applyInventoryMovement,
  canTransition,
  canTransitionEInvoice,
  depreciationAmountForMonth,
  documentInvoiceAmounts,
  isWorkspaceData,
  makeId,
  validateDocument,
  validateDepreciationDocument,
  validateInvoiceSettlement,
} from './accounting';
import { createSeedWorkspace } from './seed';
import type {
  AccountingDocument,
  DocumentInput,
  DocumentStatus,
  Invoice,
  WorkspaceData,
} from './types';

const STORAGE_KEY = 'open-accounting.workspace.v1';

export interface AccountingState {
  hydrated: boolean;
  data: WorkspaceData;
  createDocument: (input: DocumentInput) => string;
  createDepreciationDocument: (assetId: string) => string;
  transitionDocument: (documentId: string, next: DocumentStatus) => void;
  transitionInvoice: (invoiceId: string, next: Invoice['state']) => void;
  exportWorkspace: () => string;
  importWorkspace: (json: string) => void;
  resetWorkspace: () => void;
}

function parseWorkspace(json: string): WorkspaceData {
  const value: unknown = JSON.parse(json);
  if (!isWorkspaceData(value)) {
    throw new Error(
      'This file is not a valid Open Accounting workspace export.'
    );
  }
  return value;
}

function invoiceForDocument(document: AccountingDocument): Invoice | null {
  if (
    (document.type !== 'purchaseInvoice' && document.type !== 'salesInvoice') ||
    !document.partyId
  ) {
    return null;
  }
  const amounts = documentInvoiceAmounts(document);
  return {
    id: makeId('inv'),
    documentId: document.id,
    direction: document.type === 'salesInvoice' ? 'outbound' : 'inbound',
    number: document.number,
    partyId: document.partyId,
    date: document.date,
    netAmount: amounts.net,
    vatAmount: amounts.vat,
    state: 'draft',
  };
}

export function useAccounting(): AccountingState {
  const [hydrated, setHydrated] = useState(false);
  const [data, setData] = useState<WorkspaceData>(() => createSeedWorkspace());

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored) {
        try {
          setData(parseWorkspace(stored));
        } catch {
          window.localStorage.removeItem(STORAGE_KEY);
        }
      }
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data, hydrated]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try {
        setData(parseWorkspace(event.newValue));
      } catch {}
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const createDocument = useCallback(
    (input: DocumentInput) => {
      const errors = validateDocument(
        {
          entries: input.entries,
          itemSku: input.itemSku,
          quantity: input.quantity,
        },
        data.accounts
      );
      if (errors.length > 0) throw new Error(errors.join(' '));
      if (
        (input.type === 'purchaseInvoice' || input.type === 'salesInvoice') &&
        !input.partyId
      ) {
        throw new Error('Invoice documents require a customer or supplier.');
      }
      const settlementErrors = validateInvoiceSettlement(data, input);
      if (settlementErrors.length > 0) {
        throw new Error(settlementErrors.join(' '));
      }
      const depreciationErrors = validateDepreciationDocument(data, input);
      if (depreciationErrors.length > 0) {
        throw new Error(depreciationErrors.join(' '));
      }
      const now = new Date().toISOString();
      const document: AccountingDocument = {
        ...input,
        id: makeId('doc'),
        status: 'draft',
        eInvoiceState:
          input.type === 'purchaseInvoice' || input.type === 'salesInvoice'
            ? 'draft'
            : 'notApplicable',
        createdAt: now,
      };
      const invoice = invoiceForDocument(document);
      setData((current) => ({
        ...current,
        documents: [document, ...current.documents],
        invoices: invoice ? [invoice, ...current.invoices] : current.invoices,
      }));
      return document.id;
    },
    [data]
  );

  const createDepreciationDocument = useCallback(
    (assetId: string) => {
      const asset = data.fixedAssets.find(
        (candidate) => candidate.id === assetId
      );
      if (!asset) throw new Error('Fixed asset not found.');
      const amount = depreciationAmountForMonth(
        asset.cost,
        asset.usefulLifeMonths,
        asset.elapsedMonths + 1
      );
      const now = new Date().toISOString();
      const date = now.slice(0, 10);
      const period = date.slice(0, 7);
      const document: AccountingDocument = {
        id: makeId('doc'),
        type: 'journal',
        number: `DEP-${asset.code}-${period.replace('-', '')}`,
        date,
        description: `Monthly depreciation for ${asset.name} (${period})`,
        status: 'pendingApproval',
        eInvoiceState: 'notApplicable',
        fixedAssetId: asset.id,
        createdAt: now,
        entries: [
          {
            id: makeId('entry'),
            accountCode: '642',
            debit: amount,
            credit: 0,
            memo: `${asset.code} monthly depreciation expense`,
          },
          {
            id: makeId('entry'),
            accountCode: '214',
            debit: 0,
            credit: amount,
            memo: `${asset.code} accumulated depreciation`,
          },
        ],
      };
      const errors = [
        ...validateDocument(document, data.accounts),
        ...validateDepreciationDocument(data, document),
      ];
      if (errors.length > 0) throw new Error(errors.join(' '));
      setData((current) => ({
        ...current,
        documents: [document, ...current.documents],
      }));
      return document.id;
    },
    [data]
  );

  const transitionDocument = useCallback(
    (documentId: string, next: DocumentStatus) => {
      const document = data.documents.find(
        (candidate) => candidate.id === documentId
      );
      if (!document) throw new Error('Document not found.');
      if (!canTransition(document.status, next)) {
        throw new Error(
          `Cannot move ${document.number} from ${document.status} to ${next}.`
        );
      }
      if (next === 'approved') {
        const errors = validateDocument(document, data.accounts);
        if (errors.length > 0) throw new Error(errors.join(' '));
        const settlementErrors = validateInvoiceSettlement(
          data,
          document,
          documentId
        );
        if (settlementErrors.length > 0) {
          throw new Error(settlementErrors.join(' '));
        }
        const depreciationErrors = validateDepreciationDocument(
          data,
          document,
          documentId
        );
        if (depreciationErrors.length > 0) {
          throw new Error(depreciationErrors.join(' '));
        }
        applyInventoryMovement(data.items, document);
      }
      setData((current) => ({
        ...current,
        items:
          next === 'approved'
            ? applyInventoryMovement(current.items, document)
            : current.items,
        fixedAssets:
          next === 'approved' && document.fixedAssetId
            ? current.fixedAssets.map((asset) =>
                asset.id === document.fixedAssetId
                  ? {
                      ...asset,
                      elapsedMonths: Math.min(
                        asset.elapsedMonths + 1,
                        asset.usefulLifeMonths
                      ),
                    }
                  : asset
              )
            : current.fixedAssets,
        documents: current.documents.map((candidate) =>
          candidate.id === documentId
            ? {
                ...candidate,
                status: next,
                approvedAt:
                  next === 'approved'
                    ? new Date().toISOString()
                    : candidate.approvedAt,
              }
            : candidate
        ),
      }));
    },
    [data]
  );

  const transitionInvoice = useCallback(
    (invoiceId: string, next: Invoice['state']) => {
      const invoice = data.invoices.find(
        (candidate) => candidate.id === invoiceId
      );
      if (!invoice) throw new Error('Invoice not found.');
      if (!canTransitionEInvoice(invoice.state, next)) {
        throw new Error(
          `Cannot move invoice ${invoice.number} from ${invoice.state} to ${next}.`
        );
      }
      const sourceDocument = data.documents.find(
        (document) => document.id === invoice.documentId
      );
      if (
        next === 'issued' &&
        sourceDocument &&
        sourceDocument.status !== 'approved'
      ) {
        throw new Error(
          `Approve ${sourceDocument.number} before issuing or registering its invoice.`
        );
      }
      setData((current) => ({
        ...current,
        invoices: current.invoices.map((candidate) =>
          candidate.id === invoiceId ? { ...candidate, state: next } : candidate
        ),
        documents: current.documents.map((document) =>
          document.id === invoice.documentId
            ? { ...document, eInvoiceState: next }
            : document
        ),
      }));
    },
    [data.documents, data.invoices]
  );

  const exportWorkspace = useCallback(
    () => JSON.stringify(data, null, 2),
    [data]
  );

  const importWorkspace = useCallback((json: string) => {
    setData(parseWorkspace(json));
  }, []);

  const resetWorkspace = useCallback(() => {
    setData(createSeedWorkspace());
    window.localStorage.removeItem(STORAGE_KEY);
  }, []);

  return {
    hydrated,
    data,
    createDocument,
    createDepreciationDocument,
    transitionDocument,
    transitionInvoice,
    exportWorkspace,
    importWorkspace,
    resetWorkspace,
  };
}

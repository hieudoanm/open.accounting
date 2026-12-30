'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  applyInventoryMovement,
  bankStatementMatchSuggestions,
  buildInvoiceCorrectionDocumentInput,
  canTransition,
  canTransitionEInvoice,
  depreciationAmountForMonth,
  documentInvoiceAmounts,
  isWorkspaceData,
  makeId,
  normalizeWorkspaceData,
  parseBankStatementCsv,
  validateBankStatementLineBatch,
  validateBankStatementLineInput,
  validateBankStatementMatch,
  validateDocument,
  validateDepreciationDocument,
  validateInventoryAdjustment,
  validateInventoryTransfer,
  validateInvoiceCorrection,
  validateInvoiceSettlement,
  type InvoiceCorrectionInput,
} from './accounting';
import {
  isNativeWorkspaceAvailable,
  loadNativeWorkspace,
  saveNativeWorkspace,
} from './nativeWorkspace';
import { createSeedWorkspace } from './seed';
import type {
  AccountingDocument,
  DocumentInput,
  DocumentStatus,
  Invoice,
  WorkspaceData,
} from './types';

const STORAGE_KEY = 'open-accounting.workspace.v1';

export interface WorkspacePersistence {
  backend: 'browser' | 'native';
  nativeAvailable: boolean;
  nativePath: string | null;
  writeBlocked: boolean;
}

export interface AccountingState {
  hydrated: boolean;
  persistence: WorkspacePersistence;
  workspaceError: string | null;
  data: WorkspaceData;
  clearWorkspaceError: () => void;
  createDocument: (input: DocumentInput) => string;
  createInvoiceCorrectionDocument: (input: InvoiceCorrectionInput) => string;
  createDepreciationDocument: (assetId: string) => string;
  createBankStatementLine: (input: {
    date: string;
    reference: string;
    description: string;
    amount: number;
  }) => string;
  importBankStatementLines: (csv: string) => number;
  autoMatchBankStatementLines: () => number;
  matchBankStatementLine: (lineId: string, documentId: string) => void;
  unmatchBankStatementLine: (lineId: string) => void;
  setBankStatementLineIgnored: (lineId: string, ignored: boolean) => void;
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
  return normalizeWorkspaceData(value);
}

function readBrowserWorkspace(): {
  workspace: WorkspaceData | null;
  unreadable: boolean;
} {
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (!stored) return { workspace: null, unreadable: false };
  try {
    return { workspace: parseWorkspace(stored), unreadable: false };
  } catch {
    window.localStorage.removeItem(STORAGE_KEY);
    return { workspace: null, unreadable: true };
  }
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
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [persistence, setPersistence] = useState<WorkspacePersistence>({
    backend: 'browser',
    nativeAvailable: false,
    nativePath: null,
    writeBlocked: false,
  });
  const [data, setData] = useState<WorkspaceData>(() => createSeedWorkspace());
  const nativeSaveQueue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let cancelled = false;
    const hydrate = async () => {
      const browser = readBrowserWorkspace();
      let workspace = browser.workspace;
      let error: string | null = null;
      let nextPersistence: WorkspacePersistence = {
        backend: 'browser',
        nativeAvailable: false,
        nativePath: null,
        writeBlocked: false,
      };

      if (isNativeWorkspaceAvailable()) {
        nextPersistence = {
          ...nextPersistence,
          nativeAvailable: true,
        };
        try {
          const snapshot = await loadNativeWorkspace();
          if (cancelled) return;
          nextPersistence = {
            ...nextPersistence,
            backend: 'native',
            nativePath: snapshot.path,
          };
          if (snapshot.content) {
            try {
              workspace = parseWorkspace(snapshot.content);
            } catch {
              workspace = browser.workspace;
              error = browser.workspace
                ? 'The native workspace file is unreadable. The browser backup was opened without overwriting either file; import a valid export or reset the workspace to replace the native file.'
                : 'The native workspace file is unreadable. The demo ledger was opened without overwriting that file; import a valid export or reset the workspace to replace it.';
              nextPersistence = {
                ...nextPersistence,
                writeBlocked: true,
              };
            }
          }
        } catch {
          error =
            'Native workspace persistence was unavailable, so browser storage is being used for this session.';
        }
      }

      if (!workspace && browser.unreadable && !error) {
        error =
          'The stored browser workspace was unreadable, so the demo ledger was restored.';
      }

      if (cancelled) return;
      if (workspace) setData(workspace);
      setPersistence(nextPersistence);
      setWorkspaceError(error);
      setHydrated(true);
    };
    void hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated || persistence.writeBlocked) return;
    const serialized = JSON.stringify(data);
    window.localStorage.setItem(STORAGE_KEY, serialized);
    if (persistence.backend !== 'native') return;
    let cancelled = false;
    const write = nativeSaveQueue.current.then(async () => {
      try {
        const path = await saveNativeWorkspace(serialized);
        if (!cancelled) {
          setPersistence((current) =>
            current.nativePath === path
              ? current
              : { ...current, nativePath: path }
          );
        }
      } catch {
        if (!cancelled) {
          setWorkspaceError(
            'The workspace could not be written to the native app-data file. The browser backup was still updated.'
          );
        }
      }
    });
    nativeSaveQueue.current = write;
    return () => {
      cancelled = true;
    };
  }, [data, hydrated, persistence.backend, persistence.writeBlocked]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try {
        setData(parseWorkspace(event.newValue));
      } catch {
        setWorkspaceError(
          'A workspace update from another tab was unreadable and was ignored.'
        );
      }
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
      const inventoryErrors = [
        ...validateInventoryAdjustment(data, input),
        ...validateInventoryTransfer(data, input),
      ];
      if (inventoryErrors.length > 0) {
        throw new Error(inventoryErrors.join(' '));
      }
      const depreciationErrors = validateDepreciationDocument(data, input);
      if (depreciationErrors.length > 0) {
        throw new Error(depreciationErrors.join(' '));
      }
      const correctionErrors = validateInvoiceCorrection(data, input);
      if (correctionErrors.length > 0) {
        throw new Error(correctionErrors.join(' '));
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

  const createInvoiceCorrectionDocument = useCallback(
    (input: InvoiceCorrectionInput) => {
      const correctionInput = buildInvoiceCorrectionDocumentInput(data, input);
      const errors = [
        ...validateDocument(correctionInput, data.accounts),
        ...validateInvoiceCorrection(data, correctionInput),
      ];
      if (errors.length > 0) throw new Error(errors.join(' '));
      const now = new Date().toISOString();
      const document: AccountingDocument = {
        ...correctionInput,
        id: makeId('doc'),
        status: 'draft',
        eInvoiceState: 'notApplicable',
        createdAt: now,
      };
      setData((current) => ({
        ...current,
        documents: [document, ...current.documents],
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

  const createBankStatementLine = useCallback(
    (input: {
      date: string;
      reference: string;
      description: string;
      amount: number;
    }) => {
      const lineInput = {
        ...input,
        reference: input.reference.trim(),
        description: input.description.trim(),
      };
      const errors = validateBankStatementLineInput(data, lineInput);
      if (errors.length > 0) throw new Error(errors.join(' '));
      const line = {
        ...lineInput,
        id: makeId('bank-line'),
        status: 'unmatched' as const,
      };
      setData((current) => ({
        ...current,
        bankStatementLines: [line, ...current.bankStatementLines],
      }));
      return line.id;
    },
    [data]
  );

  const importBankStatementLines = useCallback(
    (csv: string) => {
      const parsed = parseBankStatementCsv(csv);
      const errors = [
        ...parsed.errors,
        ...validateBankStatementLineBatch(data, parsed.lines),
      ];
      if (errors.length > 0) throw new Error(errors.join(' '));
      const lines = parsed.lines.map((line) => ({
        ...line,
        id: makeId('bank-line'),
        status: 'unmatched' as const,
      }));
      setData((current) => ({
        ...current,
        bankStatementLines: [...lines, ...current.bankStatementLines],
      }));
      return lines.length;
    },
    [data]
  );

  const autoMatchBankStatementLines = useCallback(() => {
    const suggestions = bankStatementMatchSuggestions(data);
    setData((current) => {
      const currentSuggestions = bankStatementMatchSuggestions(current);
      return {
        ...current,
        bankStatementLines: current.bankStatementLines.map((line) => {
          const documentId = currentSuggestions.get(line.id);
          return line.status === 'unmatched' && documentId
            ? { ...line, status: 'matched' as const, documentId }
            : line;
        }),
      };
    });
    return suggestions.size;
  }, [data]);

  const matchBankStatementLine = useCallback(
    (lineId: string, documentId: string) => {
      const errors = validateBankStatementMatch(data, lineId, documentId);
      if (errors.length > 0) throw new Error(errors.join(' '));
      setData((current) => ({
        ...current,
        bankStatementLines: current.bankStatementLines.map((line) =>
          line.id === lineId
            ? { ...line, status: 'matched' as const, documentId }
            : line
        ),
      }));
    },
    [data]
  );

  const unmatchBankStatementLine = useCallback((lineId: string) => {
    setData((current) => ({
      ...current,
      bankStatementLines: current.bankStatementLines.map((line) => {
        if (line.id !== lineId) return line;
        return {
          ...line,
          status: 'unmatched' as const,
          documentId: undefined,
        };
      }),
    }));
  }, []);

  const setBankStatementLineIgnored = useCallback(
    (lineId: string, ignored: boolean) => {
      setData((current) => ({
        ...current,
        bankStatementLines: current.bankStatementLines.map((line) => {
          if (line.id !== lineId) return line;
          if (ignored) {
            return {
              ...line,
              status: 'ignored' as const,
              documentId: undefined,
            };
          }
          return {
            ...line,
            status: 'unmatched' as const,
            documentId: undefined,
          };
        }),
      }));
    },
    []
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
        const inventoryErrors = [
          ...validateInventoryAdjustment(data, document),
          ...validateInventoryTransfer(data, document),
        ];
        if (inventoryErrors.length > 0) {
          throw new Error(inventoryErrors.join(' '));
        }
        const depreciationErrors = validateDepreciationDocument(
          data,
          document,
          documentId
        );
        if (depreciationErrors.length > 0) {
          throw new Error(depreciationErrors.join(' '));
        }
        const correctionErrors = validateInvoiceCorrection(
          data,
          document,
          documentId
        );
        if (correctionErrors.length > 0) {
          throw new Error(correctionErrors.join(' '));
        }
        applyInventoryMovement(data, document);
      }
      setData((current) => {
        const inventoryMovement =
          next === 'approved'
            ? applyInventoryMovement(current, document)
            : null;
        const correctedInvoice = document.correctedInvoiceId
          ? current.invoices.find(
              (invoice) => invoice.id === document.correctedInvoiceId
            )
          : undefined;
        const correctionState =
          next === 'approved' && document.type === 'invoiceCancellation'
            ? 'cancelled'
            : next === 'approved' && document.type === 'invoiceAdjustment'
              ? 'adjusted'
              : undefined;
        return {
          ...current,
          items: inventoryMovement?.items ?? current.items,
          warehouseStocks:
            inventoryMovement?.warehouseStocks ?? current.warehouseStocks,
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
          invoices:
            correctionState && correctedInvoice
              ? current.invoices.map((invoice) =>
                  invoice.id === correctedInvoice.id
                    ? { ...invoice, state: correctionState }
                    : invoice
                )
              : current.invoices,
          documents: current.documents.map((candidate) => {
            if (candidate.id === documentId) {
              return {
                ...candidate,
                status: next,
                approvedAt:
                  next === 'approved'
                    ? new Date().toISOString()
                    : candidate.approvedAt,
              };
            }
            if (
              correctionState &&
              correctedInvoice?.documentId === candidate.id
            ) {
              return { ...candidate, eInvoiceState: correctionState };
            }
            return candidate;
          }),
        };
      });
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

  const clearWorkspaceError = useCallback(() => {
    setWorkspaceError(null);
  }, []);

  const exportWorkspace = useCallback(
    () => JSON.stringify(data, null, 2),
    [data]
  );

  const importWorkspace = useCallback((json: string) => {
    const workspace = parseWorkspace(json);
    setPersistence((current) => ({ ...current, writeBlocked: false }));
    setData(workspace);
  }, []);

  const resetWorkspace = useCallback(() => {
    setPersistence((current) => ({ ...current, writeBlocked: false }));
    setData(createSeedWorkspace());
    window.localStorage.removeItem(STORAGE_KEY);
  }, []);

  return {
    hydrated,
    persistence,
    workspaceError,
    data,
    clearWorkspaceError,
    createDocument,
    createInvoiceCorrectionDocument,
    createDepreciationDocument,
    createBankStatementLine,
    importBankStatementLines,
    autoMatchBankStatementLines,
    matchBankStatementLine,
    unmatchBankStatementLine,
    setBankStatementLineIgnored,
    transitionDocument,
    transitionInvoice,
    exportWorkspace,
    importWorkspace,
    resetWorkspace,
  };
}

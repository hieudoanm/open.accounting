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
  normalizeSku,
  normalizeTaxCode,
  normalizeWarehouseCode,
  assetDisposalEntries,
  incomeClosingEntries,
  openingBalanceEntries,
  accountLedgerPosition,
  validateCashLiquidity,
  validateIncomeClosingDocument,
  validateOpeningBalanceDocument,
  validateVatPaymentDocument,
  vatPaymentEntries,
  validateVatSettlementDocument,
  vatSettlementAmounts,
  vatSettlementEntries,
  normalizeAssetCode,
  validateAssetDisposalDocument,
  validateCompanyProfileInput,
  validateDocumentDuplication,
  validateDocumentAttachment,
  validateDocumentNote,
  validatePaymentTerms,
  validateDocument,
  validateDepreciationDocument,
  validateFixedAssetInput,
  type FixedAssetInput,
  validateItemInput,
  validatePartyInput,
  validateWarehouseInput,
  type CompanyProfileInput,
  type ItemInput,
  type PartyInput,
  type WarehouseInput,
  validateInventoryAdjustment,
  validateInventoryTransfer,
  validateInvoiceCorrection,
  validateInvoiceSettlement,
  type InvoiceCorrectionInput,
  advanceRecurringDate,
  dueRecurringTemplates,
  recurringDocumentInput,
  validateRecurringTemplate,
} from './accounting';
import {
  catalogNativeWorkspaces,
  createNativeWorkspace,
  createNativeWorkspaceBackup,
  isNativeWorkspaceAvailable,
  listNativeWorkspaceBackups,
  loadNativeWorkspace,
  restoreNativeWorkspaceBackup,
  saveNativeWorkspace,
  switchNativeWorkspace,
} from './nativeWorkspace';
import { createSeedWorkspace } from './seed';
import type {
  RecurringTemplate,
  RecurringTemplateInput,
  DocumentAttachment,
  DocumentNote,
  AccountingDocument,
  DocumentInput,
  DocumentStatus,
  Invoice,
  Item,
  WorkspaceData,
} from './types';

const STORAGE_KEY = 'open-accounting.workspace.v1';

export interface WorkspaceSummary {
  id: string;
  name: string;
  path: string;
  sizeBytes: number;
  active: boolean;
}

export interface WorkspaceBackup {
  fileName: string;
  sizeBytes: number;
  createdUnixMs: number;
}

export interface WorkspacePersistence {
  backend: 'browser' | 'native';
  nativeAvailable: boolean;
  nativePath: string | null;
  writeBlocked: boolean;
  workspaceId: string | null;
  workspaces: WorkspaceSummary[];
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
  saveFixedAsset: (input: FixedAssetInput) => string;
  createAssetDisposalDocument: (assetId: string) => string;
  createVatSettlementDocument: () => string;
  createIncomeClosingDocument: () => string;
  createVatPaymentDocument: () => string;
  createOpeningBalanceDocument: (input: {
    date: string;
    description: string;
    amounts: { accountCode: string; amount: number }[];
  }) => string;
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
  approveDocuments: (documentIds: string[]) => {
    approved: string[];
    failed: { number: string; error: string }[];
  };
  transitionInvoice: (invoiceId: string, next: Invoice['state']) => void;
  exportWorkspace: () => string;
  importWorkspace: (json: string) => void;
  resetWorkspace: () => void;
  updateCompanyProfile: (input: CompanyProfileInput) => void;
  addDocumentNote: (documentId: string, text: string) => void;
  addDocumentAttachment: (input: {
    documentId: string;
    fileName: string;
    fileSize: number;
    mimeType?: string;
    sha256?: string;
  }) => void;
  removeDocumentAttachment: (attachmentId: string) => void;
  duplicateDocument: (documentId: string) => string;
  saveRecurringTemplate: (
    input: RecurringTemplateInput,
    templateId?: string
  ) => void;
  removeRecurringTemplate: (templateId: string) => void;
  generateRecurringDocuments: () => number;
  saveParty: (input: PartyInput, partyId?: string) => string;
  saveItem: (input: ItemInput, existingSku?: string) => string;
  saveWarehouse: (input: WarehouseInput, warehouseId?: string) => string;
  createWorkspace: (name: string) => Promise<void>;
  switchWorkspace: (workspaceId: string) => Promise<void>;
  createBackup: () => Promise<void>;
  listBackups: () => Promise<WorkspaceBackup[]>;
  restoreBackup: (fileName: string) => Promise<void>;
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

function readBrowserWorkspace(key: string): {
  workspace: WorkspaceData | null;
  unreadable: boolean;
} {
  const stored = window.localStorage.getItem(key);
  if (!stored) return { workspace: null, unreadable: false };
  try {
    return { workspace: parseWorkspace(stored), unreadable: false };
  } catch {
    window.localStorage.removeItem(key);
    return { workspace: null, unreadable: true };
  }
}

function browserBackupKey(workspaceId: string | null): string {
  return workspaceId ? `${STORAGE_KEY}.${workspaceId}` : STORAGE_KEY;
}

const initialPersistence: WorkspacePersistence = {
  backend: 'browser',
  nativeAvailable: false,
  nativePath: null,
  writeBlocked: false,
  workspaceId: null,
  workspaces: [],
};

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
    paymentTermsDays: document.paymentTermsDays,
    state: 'draft',
  };
}

export function useAccounting(): AccountingState {
  const [hydrated, setHydrated] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [persistence, setPersistence] =
    useState<WorkspacePersistence>(initialPersistence);
  const [data, setData] = useState<WorkspaceData>(() => createSeedWorkspace());
  const nativeSaveQueue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let cancelled = false;
    const hydrate = async () => {
      let workspace: WorkspaceData | null = null;
      let error: string | null = null;
      let nextPersistence: WorkspacePersistence = initialPersistence;

      if (!isNativeWorkspaceAvailable()) {
        const browser = readBrowserWorkspace(STORAGE_KEY);
        workspace = browser.workspace;
        if (!workspace && browser.unreadable) {
          error =
            'The stored browser workspace was unreadable, so the demo ledger was restored.';
        }
      } else {
        nextPersistence = { ...nextPersistence, nativeAvailable: true };
        try {
          const snapshot = await loadNativeWorkspace();
          if (cancelled) return;
          const catalog = await catalogNativeWorkspaces().catch(() => null);
          if (cancelled) return;
          nextPersistence = {
            ...nextPersistence,
            backend: 'native',
            nativePath: snapshot.path,
            workspaceId: snapshot.workspaceId,
            workspaces: catalog?.workspaces ?? [],
          };
          const backupKey = browserBackupKey(snapshot.workspaceId);
          let browser = readBrowserWorkspace(backupKey);
          if (!browser.workspace && !browser.unreadable) {
            browser = readBrowserWorkspace(STORAGE_KEY);
          }
          workspace = browser.workspace;
          if (snapshot.content) {
            try {
              workspace = parseWorkspace(snapshot.content);
            } catch {
              workspace = browser.workspace;
              error = browser.workspace
                ? 'The native workspace file is unreadable. The browser backup was opened without overwriting either file; import a valid export, restore a backup or reset the workspace to replace the native file.'
                : 'The native workspace file is unreadable. The demo ledger was opened without overwriting that file; import a valid export, restore a backup or reset the workspace to replace it.';
              nextPersistence = {
                ...nextPersistence,
                writeBlocked: true,
              };
            }
          } else if (!workspace && browser.unreadable) {
            error =
              'The stored browser backup was unreadable, so the demo ledger was restored.';
          }
        } catch {
          const browser = readBrowserWorkspace(STORAGE_KEY);
          workspace = browser.workspace;
          error =
            'Native workspace persistence was unavailable, so browser storage is being used for this session.';
        }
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
    const backupKey = browserBackupKey(
      persistence.backend === 'native' ? persistence.workspaceId : null
    );
    window.localStorage.setItem(backupKey, serialized);
    if (persistence.backend !== 'native' || !persistence.workspaceId) return;
    const workspaceId = persistence.workspaceId;
    let cancelled = false;
    const write = nativeSaveQueue.current.then(async () => {
      try {
        const path = await saveNativeWorkspace(workspaceId, serialized);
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
  }, [
    data,
    hydrated,
    persistence.backend,
    persistence.workspaceId,
    persistence.writeBlocked,
  ]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      const watchedKey = browserBackupKey(
        persistence.backend === 'native' ? persistence.workspaceId : null
      );
      if (event.key !== watchedKey || !event.newValue) return;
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
  }, [persistence.backend, persistence.workspaceId]);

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
      const disposalInputErrors = validateAssetDisposalDocument(data, {
        ...input,
        status: 'draft',
      });
      if (disposalInputErrors.length > 0) {
        throw new Error(disposalInputErrors.join(' '));
      }
      const termsErrors = validatePaymentTerms(input.paymentTermsDays);
      if (termsErrors.length > 0) {
        throw new Error(termsErrors.join(' '));
      }
      if (
        input.paymentTermsDays !== undefined &&
        input.type !== 'purchaseInvoice' &&
        input.type !== 'salesInvoice'
      ) {
        throw new Error(
          'Payment terms only apply to purchase and sales invoices.'
        );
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

  const createVatSettlementDocument = useCallback(() => {
    const { settleableAmount } = vatSettlementAmounts(data);
    const now = new Date().toISOString();
    const date = now.slice(0, 10);
    const period = date.slice(0, 7);
    const document: AccountingDocument = {
      id: makeId('doc'),
      type: 'vatSettlement',
      number: `VAT-${period.replace('-', '')}`,
      date,
      description: `VAT settlement for ${period}: output VAT offset against deductible input VAT`,
      status: 'pendingApproval',
      eInvoiceState: 'notApplicable',
      createdAt: now,
      entries: vatSettlementEntries(settleableAmount).map((entry) => ({
        ...entry,
        id: makeId('entry'),
      })),
    };
    const errors = [
      ...validateDocument(document, data.accounts),
      ...validateVatSettlementDocument(data, document),
    ];
    if (errors.length > 0) throw new Error(errors.join(' '));
    setData((current) => ({
      ...current,
      documents: [document, ...current.documents],
    }));
    return document.id;
  }, [data]);

  const createIncomeClosingDocument = useCallback(() => {
    const now = new Date().toISOString();
    const date = now.slice(0, 10);
    const period = date.slice(0, 7);
    const document: AccountingDocument = {
      id: makeId('doc'),
      type: 'incomeClosing',
      number: `CLO-${period.replace('-', '')}`,
      date,
      description: `Income closing for ${period}: revenue and expenses closed into retained earnings`,
      status: 'pendingApproval',
      eInvoiceState: 'notApplicable',
      createdAt: now,
      entries: incomeClosingEntries(data).map((entry) => ({
        ...entry,
        id: makeId('entry'),
      })),
    };
    const errors = [
      ...validateDocument(document, data.accounts),
      ...validateIncomeClosingDocument(data, document),
    ];
    if (errors.length > 0) throw new Error(errors.join(' '));
    setData((current) => ({
      ...current,
      documents: [document, ...current.documents],
    }));
    return document.id;
  }, [data]);

  const createVatPaymentDocument = useCallback(() => {
    const payable = Math.max(0, accountLedgerPosition(data, '3331').balance);
    if (payable <= 0) {
      throw new Error('There is no outstanding output VAT payable to settle.');
    }
    const now = new Date().toISOString();
    const date = now.slice(0, 10);
    const document: AccountingDocument = {
      id: makeId('doc'),
      type: 'payment',
      number: `VP-${date.replaceAll('-', '')}`,
      date,
      description: 'VAT payable settlement to the tax authority',
      status: 'pendingApproval',
      eInvoiceState: 'notApplicable',
      createdAt: now,
      entries: vatPaymentEntries(payable).map((entry) => ({
        ...entry,
        id: makeId('entry'),
      })),
    };
    const errors = [
      ...validateDocument(document, data.accounts),
      ...validateVatPaymentDocument(data, document),
    ];
    if (errors.length > 0) throw new Error(errors.join(' '));
    setData((current) => ({
      ...current,
      documents: [document, ...current.documents],
    }));
    return document.id;
  }, [data]);

  const createOpeningBalanceDocument = useCallback(
    (input: {
      date: string;
      description: string;
      amounts: { accountCode: string; amount: number }[];
    }) => {
      const now = new Date().toISOString();
      const document: AccountingDocument = {
        id: makeId('doc'),
        type: 'openingBalance',
        number: `OP-${input.date.replaceAll('-', '').slice(0, 8)}`,
        date: input.date,
        description: input.description || 'Opening balance migration',
        status: 'pendingApproval',
        eInvoiceState: 'notApplicable',
        createdAt: now,
        entries: openingBalanceEntries(input.amounts, data.accounts).map(
          (entry) => ({ ...entry, id: makeId('entry') })
        ),
      };
      const errors = [
        ...validateDocument(document, data.accounts),
        ...validateOpeningBalanceDocument(data, document),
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

  const saveFixedAsset = useCallback(
    (input: FixedAssetInput) => {
      const errors = validateFixedAssetInput(data, input);
      if (errors.length > 0) throw new Error(errors.join(' '));
      const asset = {
        id: makeId('asset'),
        code: normalizeAssetCode(input.code),
        name: input.name.trim(),
        cost: input.cost,
        usefulLifeMonths: input.usefulLifeMonths,
        elapsedMonths: 0,
        status: 'active' as const,
      };
      setData((current) => ({
        ...current,
        fixedAssets: [...current.fixedAssets, asset],
      }));
      return asset.id;
    },
    [data]
  );

  const createAssetDisposalDocument = useCallback(
    (assetId: string) => {
      const asset = data.fixedAssets.find(
        (candidate) => candidate.id === assetId
      );
      if (!asset) throw new Error('Fixed asset not found.');
      if ((asset.status ?? 'active') === 'disposed') {
        throw new Error(`${asset.code} has already been disposed.`);
      }
      const now = new Date().toISOString();
      const date = now.slice(0, 10);
      const document: AccountingDocument = {
        id: makeId('doc'),
        type: 'assetDisposal',
        number: `DSP-${asset.code}-${date.replaceAll('-', '')}`,
        date,
        description: `Disposal write-off of ${asset.name} (${asset.code})`,
        status: 'pendingApproval',
        eInvoiceState: 'notApplicable',
        fixedAssetId: asset.id,
        createdAt: now,
        entries: assetDisposalEntries(asset).map((entry) => ({
          ...entry,
          id: makeId('entry'),
        })),
      };
      const errors = [
        ...validateDocument(document, data.accounts),
        ...validateAssetDisposalDocument(data, document),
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

  function applyDocumentApproval(
    workspace: WorkspaceData,
    document: AccountingDocument
  ): WorkspaceData {
    const errors = validateDocument(document, workspace.accounts);
    if (errors.length > 0) throw new Error(errors.join(' '));
    const settlementErrors = validateInvoiceSettlement(
      workspace,
      document,
      document.id
    );
    if (settlementErrors.length > 0)
      throw new Error(settlementErrors.join(' '));
    const inventoryErrors = [
      ...validateInventoryAdjustment(workspace, document),
      ...validateInventoryTransfer(workspace, document),
    ];
    if (inventoryErrors.length > 0) throw new Error(inventoryErrors.join(' '));
    const depreciationErrors = validateDepreciationDocument(
      workspace,
      document,
      document.id
    );
    if (depreciationErrors.length > 0) {
      throw new Error(depreciationErrors.join(' '));
    }
    const correctionErrors = validateInvoiceCorrection(
      workspace,
      document,
      document.id
    );
    if (correctionErrors.length > 0)
      throw new Error(correctionErrors.join(' '));
    const disposalErrors = validateAssetDisposalDocument(
      workspace,
      document,
      document.id
    );
    if (disposalErrors.length > 0) throw new Error(disposalErrors.join(' '));
    const vatSettlementErrors = validateVatSettlementDocument(
      workspace,
      document,
      document.id
    );
    if (vatSettlementErrors.length > 0) {
      throw new Error(vatSettlementErrors.join(' '));
    }
    const incomeClosingErrors = validateIncomeClosingDocument(
      workspace,
      document,
      document.id
    );
    if (incomeClosingErrors.length > 0) {
      throw new Error(incomeClosingErrors.join(' '));
    }
    const openingBalanceErrors = validateOpeningBalanceDocument(
      workspace,
      document
    );
    if (openingBalanceErrors.length > 0) {
      throw new Error(openingBalanceErrors.join(' '));
    }
    const vatPaymentErrors = validateVatPaymentDocument(workspace, document);
    if (vatPaymentErrors.length > 0) {
      throw new Error(vatPaymentErrors.join(' '));
    }
    const liquidityErrors = validateCashLiquidity(
      workspace,
      document,
      document.id
    );
    if (liquidityErrors.length > 0) throw new Error(liquidityErrors.join(' '));

    const inventoryMovement = applyInventoryMovement(workspace, document);
    const correctedInvoice = document.correctedInvoiceId
      ? workspace.invoices.find(
          (invoice) => invoice.id === document.correctedInvoiceId
        )
      : undefined;
    const correctionState =
      document.type === 'invoiceCancellation'
        ? 'cancelled'
        : document.type === 'invoiceAdjustment'
          ? 'adjusted'
          : undefined;
    return {
      ...workspace,
      items: inventoryMovement?.items ?? workspace.items,
      warehouseStocks:
        inventoryMovement?.warehouseStocks ?? workspace.warehouseStocks,
      fixedAssets:
        document.fixedAssetId && document.type === 'journal'
          ? workspace.fixedAssets.map((asset) =>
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
          : document.type === 'assetDisposal'
            ? workspace.fixedAssets.map((asset) =>
                asset.id === document.fixedAssetId
                  ? { ...asset, status: 'disposed' as const }
                  : asset
              )
            : workspace.fixedAssets,
      invoices:
        correctionState && correctedInvoice
          ? workspace.invoices.map((invoice) =>
              invoice.id === correctedInvoice.id
                ? { ...invoice, state: correctionState }
                : invoice
            )
          : workspace.invoices,
      documents: workspace.documents.map((candidate) => {
        if (candidate.id === document.id) {
          return {
            ...candidate,
            status: 'approved' as const,
            approvedAt: new Date().toISOString(),
          };
        }
        if (correctionState && correctedInvoice?.documentId === candidate.id) {
          return { ...candidate, eInvoiceState: correctionState };
        }
        return candidate;
      }),
    };
  }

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
        // Throws synchronously on validation errors; the result is
        // recomputed against current state inside the updater.
        applyDocumentApproval(data, document);
      }
      setData((current) => {
        if (next === 'approved') {
          return applyDocumentApproval(current, document);
        }
        return {
          ...current,
          documents: current.documents.map((candidate) =>
            candidate.id === documentId
              ? { ...candidate, status: next }
              : candidate
          ),
        };
      });
    },
    [data]
  );

  const approveDocuments = useCallback(
    (documentIds: string[]) => {
      let workspace = data;
      const approved: string[] = [];
      const failed: { number: string; error: string }[] = [];
      for (const documentId of documentIds) {
        const document = workspace.documents.find(
          (candidate) => candidate.id === documentId
        );
        if (!document) {
          failed.push({ number: documentId, error: 'Document not found.' });
          continue;
        }
        if (!canTransition(document.status, 'approved')) {
          failed.push({
            number: document.number,
            error: `Cannot approve a ${document.status} document.`,
          });
          continue;
        }
        try {
          workspace = applyDocumentApproval(workspace, document);
          approved.push(document.number);
        } catch (cause) {
          failed.push({
            number: document.number,
            error: cause instanceof Error ? cause.message : String(cause),
          });
        }
      }
      if (approved.length > 0) setData(workspace);
      return { approved, failed };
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
    setPersistence((current) => {
      window.localStorage.removeItem(browserBackupKey(current.workspaceId));
      return { ...current, writeBlocked: false };
    });
    setData(createSeedWorkspace());
    window.localStorage.removeItem(STORAGE_KEY);
  }, []);

  const updateCompanyProfile = useCallback((input: CompanyProfileInput) => {
    const errors = validateCompanyProfileInput(input);
    if (errors.length > 0) throw new Error(errors.join(' '));
    setData((current) => ({
      ...current,
      company: {
        ...current.company,
        name: input.name.trim(),
        taxCode: normalizeTaxCode(input.taxCode),
      },
    }));
  }, []);

  const addDocumentNote = useCallback(
    (documentId: string, text: string) => {
      const errors = validateDocumentNote(data, { documentId, text });
      if (errors.length > 0) throw new Error(errors.join(' '));
      const note: DocumentNote = {
        id: makeId('note'),
        documentId,
        text: text.trim(),
        createdAt: new Date().toISOString(),
      };
      setData((current) => ({ ...current, notes: [...current.notes, note] }));
    },
    [data]
  );

  const addDocumentAttachment = useCallback(
    (input: {
      documentId: string;
      fileName: string;
      fileSize: number;
      mimeType?: string;
      sha256?: string;
    }) => {
      const errors = validateDocumentAttachment(data, input);
      if (errors.length > 0) throw new Error(errors.join(' '));
      const attachment: DocumentAttachment = {
        id: makeId('attachment'),
        documentId: input.documentId,
        fileName: input.fileName.trim(),
        fileSize: input.fileSize,
        mimeType: input.mimeType?.trim() || undefined,
        sha256: input.sha256 || undefined,
        createdAt: new Date().toISOString(),
      };
      setData((current) => ({
        ...current,
        attachments: [...current.attachments, attachment],
      }));
    },
    [data]
  );

  const removeDocumentAttachment = useCallback((attachmentId: string) => {
    setData((current) => ({
      ...current,
      attachments: current.attachments.filter(
        (attachment) => attachment.id !== attachmentId
      ),
    }));
  }, []);

  const duplicateDocument = useCallback(
    (documentId: string) => {
      const source = data.documents.find(
        (document) => document.id === documentId
      );
      if (!source) throw new Error('Document not found.');
      const errors = validateDocumentDuplication(source);
      if (errors.length > 0) throw new Error(errors.join(' '));
      const today = new Date().toISOString().slice(0, 10);
      const usedNumbers = new Set(
        data.documents.map((document) => document.number)
      );
      let number = `${source.number}-COPY`;
      let suffix = 2;
      while (usedNumbers.has(number)) {
        number = `${source.number}-COPY${suffix}`;
        suffix += 1;
      }
      return createDocument({
        type: source.type,
        number,
        date: today,
        partyId: source.partyId,
        description: source.description,
        itemSku: source.itemSku,
        quantity: source.quantity,
        warehouseId: source.warehouseId,
        transferWarehouseId: source.transferWarehouseId,
        adjustmentDirection: source.adjustmentDirection,
        settlementInvoiceId: undefined,
        entries: source.entries.map((entry) => ({ ...entry })),
      });
    },
    [data, createDocument]
  );

  const saveRecurringTemplate = useCallback(
    (input: RecurringTemplateInput, templateId?: string) => {
      if (
        templateId &&
        !data.recurringTemplates.some((template) => template.id === templateId)
      ) {
        throw new Error('Recurring template not found.');
      }
      const errors = validateRecurringTemplate(data, input);
      if (errors.length > 0) throw new Error(errors.join(' '));
      const id = templateId ?? makeId('recurring');
      setData((current) => {
        const record: RecurringTemplate = {
          id,
          label: input.label.trim(),
          type: input.type,
          partyId: input.partyId || undefined,
          description: input.description.trim(),
          amount: input.amount,
          debitAccount: input.debitAccount,
          creditAccount: input.creditAccount,
          nextDate: input.nextDate,
          createdAt:
            current.recurringTemplates.find((template) => template.id === id)
              ?.createdAt ?? new Date().toISOString(),
        };
        const exists = current.recurringTemplates.some(
          (template) => template.id === id
        );
        return {
          ...current,
          recurringTemplates: exists
            ? current.recurringTemplates.map((template) =>
                template.id === id ? record : template
              )
            : [record, ...current.recurringTemplates],
        };
      });
    },
    [data]
  );

  const removeRecurringTemplate = useCallback((templateId: string) => {
    setData((current) => ({
      ...current,
      recurringTemplates: current.recurringTemplates.filter(
        (template) => template.id !== templateId
      ),
    }));
  }, []);

  const generateRecurringDocuments = useCallback(() => {
    const today = new Date().toISOString().slice(0, 10);
    const due = dueRecurringTemplates(data, today);
    if (due.length === 0) return 0;
    const now = new Date().toISOString();
    const documents: AccountingDocument[] = [];
    const advanced = new Map<string, string>();
    const usedNumbers = new Set(
      data.documents.map((document) => document.number)
    );
    for (const template of due) {
      let date = template.nextDate;
      while (date <= today) {
        const input = recurringDocumentInput(template, date);
        let number = input.number;
        let suffix = 2;
        while (usedNumbers.has(number)) {
          number = `${input.number}-${suffix}`;
          suffix += 1;
        }
        usedNumbers.add(number);
        const candidate = { ...input, number };
        const errors = validateDocument(
          {
            entries: candidate.entries,
            itemSku: candidate.itemSku,
            quantity: candidate.quantity,
          },
          data.accounts
        );
        if (errors.length > 0) {
          throw new Error(`${template.label}: ${errors.join(' ')}`);
        }
        documents.push({
          ...candidate,
          id: makeId('doc'),
          status: 'draft',
          eInvoiceState: 'notApplicable',
          createdAt: now,
        });
        date = advanceRecurringDate(date);
      }
      advanced.set(template.id, date);
    }
    setData((current) => ({
      ...current,
      documents: [...documents.reverse(), ...current.documents],
      recurringTemplates: current.recurringTemplates.map((template) =>
        advanced.has(template.id)
          ? { ...template, nextDate: advanced.get(template.id)! }
          : template
      ),
    }));
    return documents.length;
  }, [data]);

  const saveParty = useCallback(
    (input: PartyInput, partyId?: string) => {
      if (partyId && !data.parties.some((party) => party.id === partyId)) {
        throw new Error('Party not found.');
      }
      const errors = validatePartyInput(data, input, partyId);
      if (errors.length > 0) throw new Error(errors.join(' '));
      const id = partyId ?? makeId('party');
      const record = {
        id,
        role: input.role,
        name: input.name.trim(),
        taxCode: normalizeTaxCode(input.taxCode),
        riskLevel: input.riskLevel,
      };
      setData((current) => ({
        ...current,
        parties: partyId
          ? current.parties.map((party) =>
              party.id === partyId ? record : party
            )
          : [...current.parties, record],
      }));
      return id;
    },
    [data]
  );

  const saveItem = useCallback(
    (input: ItemInput, existingSku?: string) => {
      const sku = normalizeSku(input.sku);
      const existing = existingSku
        ? data.items.find((item) => item.sku === existingSku)
        : undefined;
      if (existingSku && !existing) throw new Error('Item not found.');
      if (existingSku && existingSku !== sku) {
        throw new Error('Item SKU cannot change after creation.');
      }
      const errors = validateItemInput(data, input, existingSku);
      if (errors.length > 0) throw new Error(errors.join(' '));
      const record: Item = {
        sku,
        name: input.name.trim(),
        unit: input.unit.trim(),
        reorderPoint: input.reorderPoint,
        onHand: existing?.onHand ?? 0,
        unitCost: existing ? existing.unitCost : input.unitCost,
      };
      setData((current) => ({
        ...current,
        items: existing
          ? current.items.map((item) =>
              item.sku === existingSku ? record : item
            )
          : [...current.items, record],
      }));
      return sku;
    },
    [data]
  );

  const saveWarehouse = useCallback(
    (input: WarehouseInput, warehouseId?: string) => {
      if (
        warehouseId &&
        !data.warehouses.some((warehouse) => warehouse.id === warehouseId)
      ) {
        throw new Error('Warehouse not found.');
      }
      const errors = validateWarehouseInput(data, input, warehouseId);
      if (errors.length > 0) throw new Error(errors.join(' '));
      const id = warehouseId ?? makeId('warehouse');
      const record = {
        id,
        code: normalizeWarehouseCode(input.code),
        name: input.name.trim(),
      };
      setData((current) => ({
        ...current,
        warehouses: warehouseId
          ? current.warehouses.map((warehouse) =>
              warehouse.id === warehouseId ? record : warehouse
            )
          : [...current.warehouses, record],
      }));
      return id;
    },
    [data]
  );

  const requireNativeWorkspace = useCallback((): string => {
    if (persistence.backend !== 'native' || !persistence.workspaceId) {
      throw new Error(
        'Multiple workspaces and backups require the desktop application.'
      );
    }
    return persistence.workspaceId;
  }, [persistence.backend, persistence.workspaceId]);

  const switchWorkspace = useCallback(
    async (workspaceId: string) => {
      requireNativeWorkspace();
      if (workspaceId === persistence.workspaceId) return;
      const snapshot = await switchNativeWorkspace(workspaceId);
      const catalog = await catalogNativeWorkspaces().catch(() => null);
      let workspace = createSeedWorkspace();
      let blocked = false;
      if (snapshot.content) {
        try {
          workspace = parseWorkspace(snapshot.content);
        } catch {
          blocked = true;
          setWorkspaceError(
            'The selected workspace file is unreadable. The demo ledger was opened without overwriting that file; import a valid export, restore a backup or reset the workspace to replace it.'
          );
        }
      }
      setPersistence((current) => ({
        ...current,
        workspaceId: snapshot.workspaceId,
        nativePath: snapshot.path,
        writeBlocked: blocked,
        workspaces: catalog?.workspaces ?? current.workspaces,
      }));
      setData(workspace);
    },
    [persistence.workspaceId, requireNativeWorkspace]
  );

  const createWorkspace = useCallback(
    async (name: string) => {
      requireNativeWorkspace();
      const created = await createNativeWorkspace(name);
      await switchWorkspace(created.id);
    },
    [requireNativeWorkspace, switchWorkspace]
  );

  const createBackup = useCallback(async () => {
    const workspaceId = requireNativeWorkspace();
    if (persistence.writeBlocked) {
      throw new Error(
        'Write protection is active; recover the workspace before creating backups.'
      );
    }
    const serialized = JSON.stringify(data);
    await saveNativeWorkspace(workspaceId, serialized);
    await createNativeWorkspaceBackup(workspaceId);
  }, [data, persistence.writeBlocked, requireNativeWorkspace]);

  const listBackups = useCallback(async (): Promise<WorkspaceBackup[]> => {
    const workspaceId = requireNativeWorkspace();
    const backups = await listNativeWorkspaceBackups(workspaceId);
    return backups.map((backup) => ({
      fileName: backup.fileName,
      sizeBytes: backup.sizeBytes,
      createdUnixMs: backup.createdUnixMs,
    }));
  }, [requireNativeWorkspace]);

  const restoreBackup = useCallback(
    async (fileName: string) => {
      const workspaceId = requireNativeWorkspace();
      const content = await restoreNativeWorkspaceBackup(workspaceId, fileName);
      const workspace = parseWorkspace(content);
      setPersistence((current) => ({ ...current, writeBlocked: false }));
      setData(workspace);
    },
    [requireNativeWorkspace]
  );

  return {
    hydrated,
    persistence,
    workspaceError,
    data,
    clearWorkspaceError,
    createDocument,
    createInvoiceCorrectionDocument,
    createDepreciationDocument,
    createVatSettlementDocument,
    createIncomeClosingDocument,
    createVatPaymentDocument,
    createOpeningBalanceDocument,
    saveFixedAsset,
    createAssetDisposalDocument,
    createBankStatementLine,
    importBankStatementLines,
    autoMatchBankStatementLines,
    matchBankStatementLine,
    unmatchBankStatementLine,
    setBankStatementLineIgnored,
    transitionDocument,
    approveDocuments,
    transitionInvoice,
    exportWorkspace,
    importWorkspace,
    resetWorkspace,
    updateCompanyProfile,
    duplicateDocument,
    saveRecurringTemplate,
    removeRecurringTemplate,
    generateRecurringDocuments,
    addDocumentNote,
    addDocumentAttachment,
    removeDocumentAttachment,
    saveParty,
    saveItem,
    saveWarehouse,
    createWorkspace,
    switchWorkspace,
    createBackup,
    listBackups,
    restoreBackup,
  };
}

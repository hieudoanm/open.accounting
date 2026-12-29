'use client';

import { useCallback, useEffect, useState } from 'react';

import {
  canTransition,
  isWorkspaceData,
  makeId,
  validateDocument,
} from './accounting';
import { createSeedWorkspace } from './seed';
import type {
  AccountingDocument,
  DocumentInput,
  DocumentStatus,
  WorkspaceData,
} from './types';

const STORAGE_KEY = 'open-accounting.workspace.v1';

export interface AccountingState {
  hydrated: boolean;
  data: WorkspaceData;
  createDocument: (input: DocumentInput) => string;
  transitionDocument: (documentId: string, next: DocumentStatus) => void;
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
        { entries: input.entries },
        data.accounts
      );
      if (errors.length > 0) throw new Error(errors.join(' '));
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
      setData((current) => ({
        ...current,
        documents: [document, ...current.documents],
      }));
      return document.id;
    },
    [data.accounts]
  );

  const transitionDocument = useCallback(
    (documentId: string, next: DocumentStatus) => {
      setData((current) => ({
        ...current,
        documents: current.documents.map((document) => {
          if (document.id !== documentId) return document;
          if (!canTransition(document.status, next)) {
            throw new Error(
              `Cannot move ${document.number} from ${document.status} to ${next}.`
            );
          }
          if (next === 'approved') {
            const errors = validateDocument(document, current.accounts);
            if (errors.length > 0) throw new Error(errors.join(' '));
          }
          return {
            ...document,
            status: next,
            approvedAt:
              next === 'approved'
                ? new Date().toISOString()
                : document.approvedAt,
          };
        }),
      }));
    },
    []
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
    transitionDocument,
    exportWorkspace,
    importWorkspace,
    resetWorkspace,
  };
}

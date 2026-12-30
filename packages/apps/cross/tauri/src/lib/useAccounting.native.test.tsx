import { invoke } from '@tauri-apps/api/core';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createSeedWorkspace } from './seed';
import { useAccounting } from './useAccounting';

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(),
}));

const invokeMock = invoke as unknown as ReturnType<typeof vi.fn>;
const nativePath = '/native/open-accounting-workspace.v1.json';

function installNativeRuntime() {
  Object.defineProperty(window, '__TAURI_INTERNALS__', {
    value: {},
    configurable: true,
  });
}

function removeNativeRuntime() {
  delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
}

function mockNativeSnapshot(content: string | null) {
  invokeMock.mockImplementation((command: string) => {
    if (command === 'workspace_load') {
      return Promise.resolve({
        content,
        path: nativePath,
        workspaceId: 'default',
      });
    }
    if (command === 'workspace_catalog') {
      return Promise.resolve({
        activeWorkspaceId: 'default',
        workspaces: [
          {
            id: 'default',
            name: 'Main workspace',
            path: nativePath,
            sizeBytes: content?.length ?? 0,
            active: true,
          },
        ],
      });
    }
    if (command === 'workspace_save' || command === 'workspace_clear') {
      return Promise.resolve(nativePath);
    }
    return Promise.reject(new Error(`unexpected command ${command}`));
  });
}

interface NativeEnvironment {
  files: Map<string, string>;
  backups: Map<string, string>;
  workspaceIds: string[];
  registry: { activeWorkspaceId: string };
}

function mockNativeEnvironment(
  initialContent: string | null = null
): NativeEnvironment {
  const files = new Map<string, string>();
  if (initialContent) files.set('default', initialContent);
  const backups = new Map<string, string>();
  const workspaceIds = ['default'];
  const registry = { activeWorkspaceId: 'default' };
  let backupCounter = 0;

  invokeMock.mockImplementation(
    (command: string, args?: Record<string, string>) => {
      const workspaceId = args?.workspaceId ?? registry.activeWorkspaceId;
      switch (command) {
        case 'workspace_load':
          return Promise.resolve({
            content: files.get(registry.activeWorkspaceId) ?? null,
            path: `/native/${registry.activeWorkspaceId}.json`,
            workspaceId: registry.activeWorkspaceId,
          });
        case 'workspace_catalog':
          return Promise.resolve({
            activeWorkspaceId: registry.activeWorkspaceId,
            workspaces: workspaceIds.map((id) => ({
              id,
              name: id === 'default' ? 'Main workspace' : `Workspace ${id}`,
              path: `/native/${id}.json`,
              sizeBytes: files.get(id)?.length ?? 0,
              active: id === registry.activeWorkspaceId,
            })),
          });
        case 'workspace_save':
          files.set(workspaceId, args?.content ?? '');
          return Promise.resolve(`/native/${workspaceId}.json`);
        case 'workspace_create': {
          const id = (args?.name ?? 'workspace')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '');
          if (!workspaceIds.includes(id)) workspaceIds.push(id);
          return Promise.resolve({
            id,
            name: args?.name ?? '',
            path: `/native/${id}.json`,
            sizeBytes: 0,
            active: false,
          });
        }
        case 'workspace_switch':
          registry.activeWorkspaceId = workspaceId;
          return Promise.resolve({
            content: files.get(workspaceId) ?? null,
            path: `/native/${workspaceId}.json`,
            workspaceId,
          });
        case 'workspace_backup_create': {
          const content = files.get(workspaceId);
          if (!content) {
            return Promise.reject(new Error('workspace not written yet'));
          }
          backupCounter += 1;
          const fileName = `backup-170000000000${backupCounter}-1.json`;
          backups.set(`${workspaceId}/${fileName}`, content);
          return Promise.resolve({
            fileName,
            path: `/backups/${workspaceId}/${fileName}`,
            sizeBytes: content.length,
            createdUnixMs: 1700000000000 + backupCounter * 1000,
          });
        }
        case 'workspace_backup_list':
          return Promise.resolve(
            [...backups.keys()]
              .filter((key) => key.startsWith(`${workspaceId}/`))
              .map((key) => {
                const fileName = key.slice(workspaceId.length + 1);
                return {
                  fileName,
                  path: `/backups/${key}`,
                  sizeBytes: backups.get(key)?.length ?? 0,
                  createdUnixMs: 1700000000000,
                };
              })
          );
        case 'workspace_backup_restore': {
          const key = `${workspaceId}/${args?.fileName}`;
          const content = backups.get(key);
          if (content === undefined) {
            return Promise.reject(new Error('backup not found'));
          }
          files.set(workspaceId, content);
          return Promise.resolve(content);
        }
        default:
          return Promise.reject(new Error(`unexpected command ${command}`));
      }
    }
  );
  return { files, backups, workspaceIds, registry };
}

describe('useAccounting native persistence', () => {
  beforeEach(() => {
    window.localStorage.clear();
    invokeMock.mockReset();
    removeNativeRuntime();
  });

  it('loads the native app-data workspace before browser storage', async () => {
    installNativeRuntime();
    const nativeWorkspace = createSeedWorkspace();
    nativeWorkspace.company.name = 'Native Workspace Co.';
    const browserWorkspace = createSeedWorkspace();
    browserWorkspace.company.name = 'Browser Backup Co.';
    window.localStorage.setItem(
      'open-accounting.workspace.v1',
      JSON.stringify(browserWorkspace)
    );
    mockNativeSnapshot(JSON.stringify(nativeWorkspace));

    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    expect(result.current.data.company.name).toBe('Native Workspace Co.');
    expect(result.current.persistence).toMatchObject({
      backend: 'native',
      nativeAvailable: true,
      nativePath,
      writeBlocked: false,
    });
  });

  it('migrates a browser workspace into empty native storage', async () => {
    installNativeRuntime();
    const browserWorkspace = createSeedWorkspace();
    browserWorkspace.company.name = 'Migrated Browser Co.';
    window.localStorage.setItem(
      'open-accounting.workspace.v1',
      JSON.stringify(browserWorkspace)
    );
    mockNativeSnapshot(null);

    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    expect(result.current.data.company.name).toBe('Migrated Browser Co.');
    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith(
        'workspace_save',
        expect.objectContaining({
          content: expect.stringContaining('Migrated Browser Co.'),
        })
      )
    );
  });

  it('falls back to browser storage when native persistence is unavailable', async () => {
    installNativeRuntime();
    const browserWorkspace = createSeedWorkspace();
    browserWorkspace.company.name = 'Browser Fallback Co.';
    window.localStorage.setItem(
      'open-accounting.workspace.v1',
      JSON.stringify(browserWorkspace)
    );
    invokeMock.mockImplementation((command: string) =>
      command === 'workspace_load'
        ? Promise.reject(new Error('IPC unavailable'))
        : Promise.reject(new Error(`unexpected command ${command}`))
    );

    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    expect(result.current.data.company.name).toBe('Browser Fallback Co.');
    expect(result.current.persistence).toMatchObject({
      backend: 'browser',
      nativeAvailable: true,
      nativePath: null,
    });
    expect(result.current.workspaceError).toContain(
      'Native workspace persistence was unavailable'
    );
  });

  it('does not overwrite an unreadable native workspace file', async () => {
    installNativeRuntime();
    mockNativeSnapshot('{bad native json');

    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(result.current.workspaceError).toContain(
      'native workspace file is unreadable'
    );
    expect(result.current.persistence.writeBlocked).toBe(true);
    expect(
      invokeMock.mock.calls.some(([command]) => command === 'workspace_save')
    ).toBe(false);
  });

  it('opens the browser backup read-only when the native file is unreadable', async () => {
    installNativeRuntime();
    const backup = createSeedWorkspace();
    backup.company.name = 'Protected Backup Co.';
    window.localStorage.setItem(
      'open-accounting.workspace.v1',
      JSON.stringify(backup)
    );
    mockNativeSnapshot('{bad native json');

    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(result.current.data.company.name).toBe('Protected Backup Co.');
    expect(result.current.workspaceError).toContain(
      'browser backup was opened'
    );
    expect(result.current.persistence.writeBlocked).toBe(true);
    expect(
      invokeMock.mock.calls.some(([command]) => command === 'workspace_save')
    ).toBe(false);
  });

  it('reset recovers a blocked native file and persists the seed workspace', async () => {
    installNativeRuntime();
    mockNativeSnapshot('{bad native json');

    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    act(() => {
      result.current.resetWorkspace();
    });

    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith(
        'workspace_save',
        expect.objectContaining({
          content: expect.stringContaining('Open Accounting Demo Co.'),
        })
      )
    );
    expect(result.current.persistence.writeBlocked).toBe(false);
  });

  it('writes imported workspaces to native storage', async () => {
    installNativeRuntime();
    mockNativeSnapshot(null);
    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    const imported = createSeedWorkspace();
    imported.company.name = 'Imported Native Co.';
    act(() => {
      result.current.importWorkspace(JSON.stringify(imported));
    });

    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith(
        'workspace_save',
        expect.objectContaining({
          content: expect.stringContaining('Imported Native Co.'),
        })
      )
    );
  });
  it('creates and opens a new workspace with isolated persistence', async () => {
    installNativeRuntime();
    const environment = mockNativeEnvironment(
      JSON.stringify(createSeedWorkspace())
    );

    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    await waitFor(() => expect(environment.files.has('default')).toBe(true));

    await act(async () => {
      await result.current.createWorkspace('Branch Office');
    });

    expect(result.current.persistence.workspaceId).toBe('branch-office');
    expect(result.current.persistence.nativePath).toBe(
      '/native/branch-office.json'
    );
    expect(
      result.current.persistence.workspaces.map((workspace) => workspace.id)
    ).toEqual(['default', 'branch-office']);
    await waitFor(() =>
      expect(environment.files.has('branch-office')).toBe(true)
    );
    expect(
      window.localStorage.getItem('open-accounting.workspace.v1.branch-office')
    ).toContain('Open Accounting Demo Co.');
  });

  it('switches workspaces and routes native writes by workspace id', async () => {
    installNativeRuntime();
    const environment = mockNativeEnvironment(null);
    const branchWorkspace = createSeedWorkspace();
    branchWorkspace.company.name = 'Branch Ledger Co.';
    environment.files.set('branch', JSON.stringify(branchWorkspace));
    environment.workspaceIds.push('branch');

    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    expect(result.current.data.company.name).not.toBe('Branch Ledger Co.');

    invokeMock.mockClear();
    await act(async () => {
      await result.current.switchWorkspace('branch');
    });

    expect(result.current.data.company.name).toBe('Branch Ledger Co.');
    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith(
        'workspace_save',
        expect.objectContaining({ workspaceId: 'branch' })
      )
    );
    expect(
      invokeMock.mock.calls.some(
        ([command, args]) =>
          command === 'workspace_save' &&
          (args as { workspaceId?: string }).workspaceId === 'default'
      )
    ).toBe(false);
  });

  it('creates backups from the current in-memory state and lists them', async () => {
    installNativeRuntime();
    mockNativeEnvironment(JSON.stringify(createSeedWorkspace()));

    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    let backups: Awaited<ReturnType<typeof result.current.listBackups>> = [];
    await act(async () => {
      await result.current.createBackup();
      backups = await result.current.listBackups();
    });

    expect(backups).toHaveLength(1);
    expect(backups[0].fileName).toMatch(/^backup-.*\.json$/);

    const saveOrder = invokeMock.mock.calls.findIndex(
      ([command]) => command === 'workspace_save'
    );
    const backupOrder = invokeMock.mock.calls.findIndex(
      ([command]) => command === 'workspace_backup_create'
    );
    expect(saveOrder).toBeGreaterThanOrEqual(0);
    expect(backupOrder).toBeGreaterThan(saveOrder);
  });

  it('restores a backup and replaces the active workspace state', async () => {
    installNativeRuntime();
    const environment = mockNativeEnvironment(
      JSON.stringify(createSeedWorkspace())
    );

    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    await act(async () => {
      await result.current.createBackup();
    });

    const imported = createSeedWorkspace();
    imported.company.name = 'Mutated Ledger Co.';
    act(() => {
      result.current.importWorkspace(JSON.stringify(imported));
    });
    expect(result.current.data.company.name).toBe('Mutated Ledger Co.');

    let backups: Awaited<ReturnType<typeof result.current.listBackups>> = [];
    await act(async () => {
      backups = await result.current.listBackups();
    });
    await act(async () => {
      await result.current.restoreBackup(backups[0].fileName);
    });

    expect(result.current.data.company.name).toBe(
      'Open Accounting Demo Co., Ltd.'
    );
    expect(environment.files.get('default')).toContain(
      'Open Accounting Demo Co.'
    );
  });

  it('rejects workspace operations in browser mode', async () => {
    mockNativeEnvironment(null);

    const { result } = renderHook(() => useAccounting());
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    expect(result.current.persistence.backend).toBe('browser');

    await expect(result.current.createWorkspace('Nope')).rejects.toThrow(
      'desktop application'
    );
    await expect(result.current.createBackup()).rejects.toThrow(
      'desktop application'
    );
    await expect(result.current.listBackups()).rejects.toThrow(
      'desktop application'
    );
    await expect(result.current.restoreBackup('backup-1.json')).rejects.toThrow(
      'desktop application'
    );
    await expect(result.current.switchWorkspace('other')).rejects.toThrow(
      'desktop application'
    );
  });
});

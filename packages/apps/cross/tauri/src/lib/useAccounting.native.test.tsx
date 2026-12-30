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
      return Promise.resolve({ content, path: nativePath });
    }
    if (command === 'workspace_save' || command === 'workspace_clear') {
      return Promise.resolve(nativePath);
    }
    return Promise.reject(new Error(`unexpected command ${command}`));
  });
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
});

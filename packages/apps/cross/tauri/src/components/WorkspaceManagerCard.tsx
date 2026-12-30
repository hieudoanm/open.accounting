'use client';

import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  PiArchive,
  PiArrowCounterClockwise,
  PiCheckCircle,
  PiFolderOpen,
  PiPlus,
} from 'react-icons/pi';

import type { AccountingState, WorkspaceBackup } from '@/lib/useAccounting';

function formatBackupTime(createdUnixMs: number): string {
  if (!createdUnixMs) return 'unknown time';
  return new Date(createdUnixMs).toLocaleString('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function formatSize(sizeBytes: number): string {
  if (sizeBytes < 1024) return `${sizeBytes} B`;
  if (sizeBytes < 1024 * 1024) return `${(sizeBytes / 1024).toFixed(1)} KiB`;
  return `${(sizeBytes / (1024 * 1024)).toFixed(1)} MiB`;
}

export default function WorkspaceManagerCard({
  accounting,
  showError,
}: {
  accounting: AccountingState;
  showError: (cause: unknown, fallback: string) => void;
}) {
  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  const [backups, setBackups] = useState<WorkspaceBackup[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmRestore, setConfirmRestore] = useState<string | null>(null);

  const native = accounting.persistence.backend === 'native';
  const workspaceId = accounting.persistence.workspaceId;

  const refreshBackups = useCallback(async () => {
    if (!native) return;
    try {
      setBackups(await accounting.listBackups());
    } catch {
      setBackups([]);
    }
  }, [accounting, native]);

  useEffect(() => {
    if (!native) return;
    let cancelled = false;
    accounting
      .listBackups()
      .then((list) => {
        if (!cancelled) setBackups(list);
      })
      .catch(() => {
        if (!cancelled) setBackups([]);
      });
    return () => {
      cancelled = true;
    };
  }, [accounting, native, workspaceId]);

  const run = async (operation: () => Promise<void>, fallback: string) => {
    setBusy(true);
    setNotice(null);
    try {
      await operation();
    } catch (cause) {
      showError(cause, fallback);
    } finally {
      setBusy(false);
    }
  };

  const createWorkspace = (event: FormEvent) => {
    event.preventDefault();
    const name = newWorkspaceName.trim();
    if (!name) return;
    void run(async () => {
      await accounting.createWorkspace(name);
      setNewWorkspaceName('');
      setNotice(`Workspace “${name}” created and opened.`);
    }, 'Could not create the workspace.');
  };

  const switchWorkspace = (id: string, name: string) => {
    void run(async () => {
      await accounting.switchWorkspace(id);
      setNotice(`Workspace “${name}” opened.`);
    }, 'Could not open the workspace.');
  };

  const createBackup = () => {
    void run(async () => {
      await accounting.createBackup();
      await refreshBackups();
      setNotice('Backup created from the current workspace state.');
    }, 'Could not create the backup.');
  };

  const restoreBackup = (fileName: string) => {
    if (confirmRestore !== fileName) {
      setConfirmRestore(fileName);
      return;
    }
    setConfirmRestore(null);
    void run(async () => {
      await accounting.restoreBackup(fileName);
      setNotice('Backup restored. The workspace now matches the backup file.');
    }, 'Could not restore the backup.');
  };

  return (
    <div className="card bg-base-100 border-base-300 border shadow-none">
      <div className="card-body gap-4 p-5">
        <div>
          <h2 className="text-lg font-black">Workspaces &amp; backups</h2>
          <p className="text-base-content/55 mt-1 text-sm">
            Keep separate ledgers for different companies and snapshot the
            active workspace before risky corrections. New workspaces start from
            the demo chart and sample data.
          </p>
        </div>
        {!native ? (
          <div className="border-base-300 text-base-content/55 rounded-xl border border-dashed px-4 py-6 text-center text-sm">
            Multiple workspaces and managed backups are available in the desktop
            application. This browser build stores a single workspace in
            localStorage; use JSON export for portability.
          </div>
        ) : (
          <>
            {notice ? (
              <output className="alert alert-success alert-soft text-sm">
                <PiCheckCircle className="size-4" />
                {notice}
              </output>
            ) : null}
            <div>
              <h3 className="text-sm font-bold">Workspaces</h3>
              <ul className="mt-2 space-y-2">
                {accounting.persistence.workspaces.map((workspace) => (
                  <li
                    key={workspace.id}
                    className="border-base-300 flex flex-wrap items-center gap-3 rounded-xl border px-3 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">
                        {workspace.name}
                        {workspace.active ? (
                          <span className="badge badge-neutral badge-sm ml-2">
                            active
                          </span>
                        ) : null}
                      </p>
                      <p className="text-base-content/45 truncate font-mono text-xs">
                        {workspace.path} · {formatSize(workspace.sizeBytes)}
                      </p>
                    </div>
                    {!workspace.active ? (
                      <button
                        type="button"
                        className="btn btn-outline btn-xs"
                        disabled={busy}
                        onClick={() =>
                          switchWorkspace(workspace.id, workspace.name)
                        }>
                        <PiFolderOpen /> Open
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
              <form
                className="mt-3 flex flex-wrap items-center gap-2"
                onSubmit={createWorkspace}>
                <input
                  className="input input-sm input-bordered min-w-48 flex-1"
                  placeholder="New workspace name"
                  value={newWorkspaceName}
                  onChange={(event) => setNewWorkspaceName(event.target.value)}
                  maxLength={80}
                />
                <button
                  type="submit"
                  className="btn btn-neutral btn-sm"
                  disabled={busy || !newWorkspaceName.trim()}>
                  <PiPlus /> Create &amp; open
                </button>
              </form>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold">Backups</h3>
                <button
                  type="button"
                  className="btn btn-outline btn-xs ml-auto"
                  disabled={busy || accounting.persistence.writeBlocked}
                  onClick={createBackup}>
                  <PiArchive /> Backup now
                </button>
              </div>
              {accounting.persistence.writeBlocked ? (
                <p className="text-warning mt-2 text-xs">
                  Write protection is active; backups are paused until the
                  workspace is recovered.
                </p>
              ) : null}
              {backups === null ? (
                <div className="mt-3 space-y-2">
                  <div className="skeleton h-8 w-full" />
                  <div className="skeleton h-8 w-full" />
                </div>
              ) : backups.length === 0 ? (
                <div className="border-base-300 text-base-content/55 mt-3 rounded-xl border border-dashed px-4 py-5 text-center text-sm">
                  No backups yet for this workspace.
                </div>
              ) : (
                <ul className="mt-3 space-y-2">
                  {backups.map((backup) => (
                    <li
                      key={backup.fileName}
                      className="border-base-300 flex flex-wrap items-center gap-3 rounded-xl border px-3 py-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold">
                          {formatBackupTime(backup.createdUnixMs)}
                        </p>
                        <p className="text-base-content/45 truncate font-mono text-xs">
                          {backup.fileName} · {formatSize(backup.sizeBytes)}
                        </p>
                      </div>
                      <button
                        type="button"
                        className={`btn btn-xs ${
                          confirmRestore === backup.fileName
                            ? 'btn-warning'
                            : 'btn-outline'
                        }`}
                        disabled={busy}
                        onClick={() => restoreBackup(backup.fileName)}>
                        <PiArrowCounterClockwise />
                        {confirmRestore === backup.fileName
                          ? 'Confirm restore'
                          : 'Restore'}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

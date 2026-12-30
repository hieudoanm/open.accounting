import { invoke } from '@tauri-apps/api/core';

export interface NativeWorkspaceSnapshot {
  content: string | null;
  path: string;
  workspaceId: string;
}

export interface NativeWorkspaceInfo {
  id: string;
  name: string;
  path: string;
  sizeBytes: number;
  active: boolean;
}

export interface NativeWorkspaceCatalog {
  activeWorkspaceId: string;
  workspaces: NativeWorkspaceInfo[];
}

export interface NativeBackupInfo {
  fileName: string;
  path: string;
  sizeBytes: number;
  createdUnixMs: number;
}

export function isNativeWorkspaceAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    '__TAURI_INTERNALS__' in (window as unknown as Record<string, unknown>)
  );
}

export function loadNativeWorkspace(): Promise<NativeWorkspaceSnapshot> {
  return invoke<NativeWorkspaceSnapshot>('workspace_load');
}

export function saveNativeWorkspace(
  workspaceId: string,
  content: string
): Promise<string> {
  return invoke<string>('workspace_save', { workspaceId, content });
}

export function catalogNativeWorkspaces(): Promise<NativeWorkspaceCatalog> {
  return invoke<NativeWorkspaceCatalog>('workspace_catalog');
}

export function createNativeWorkspace(
  name: string
): Promise<NativeWorkspaceInfo> {
  return invoke<NativeWorkspaceInfo>('workspace_create', { name });
}

export function switchNativeWorkspace(
  workspaceId: string
): Promise<NativeWorkspaceSnapshot> {
  return invoke<NativeWorkspaceSnapshot>('workspace_switch', { workspaceId });
}

export function createNativeWorkspaceBackup(
  workspaceId: string
): Promise<NativeBackupInfo> {
  return invoke<NativeBackupInfo>('workspace_backup_create', { workspaceId });
}

export function listNativeWorkspaceBackups(
  workspaceId: string
): Promise<NativeBackupInfo[]> {
  return invoke<NativeBackupInfo[]>('workspace_backup_list', { workspaceId });
}

export function restoreNativeWorkspaceBackup(
  workspaceId: string,
  fileName: string
): Promise<string> {
  return invoke<string>('workspace_backup_restore', { workspaceId, fileName });
}

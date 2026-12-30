import { invoke } from '@tauri-apps/api/core';

export interface NativeWorkspaceSnapshot {
  content: string | null;
  path: string;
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

export function saveNativeWorkspace(content: string): Promise<string> {
  return invoke<string>('workspace_save', { content });
}

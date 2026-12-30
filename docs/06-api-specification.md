# 06 — API specification

No network API. The specification surface is the internal `src/lib` contract.

## Library modules (planned)

- `accounts` — chart of accounts, TT99/2025 defaults
- `documents` — document lifecycle, state transitions, validation
- `posting` — double-entry rules, balance enforcement
- `vat` — input/output VAT calculation and declaration aggregation
- `depreciation` — straight-line schedules for fixed assets
- `reports` — trial balance, income statement, cash flow projections
- `persistence` — versioned workspace schema, migration helpers and backend
  selection across native app-data files/browser storage

## Native desktop commands

The Tauri shell exposes workspace persistence commands over IPC:

- `workspace_load` — read the active workspace file (migrating the legacy
  single-file layout into the registry on first use)
- `workspace_save(workspaceId, content)` — atomically write a specific workspace
  file; rejects unknown ids, empty content and oversized payloads
- `workspace_catalog` — list registered workspaces with ids, names, file
  locations, sizes and the active workspace
- `workspace_create(name)` — register a new named workspace
- `workspace_switch(workspaceId)` — change the active workspace and read its
  content
- `workspace_backup_create(workspaceId)` — snapshot the current workspace file
  into the per-workspace backup directory
- `workspace_backup_list(workspaceId)` — list timestamped backups, newest first
- `workspace_backup_restore(workspaceId, fileName)` — atomically replace the
  workspace file with a backup copy and return its content; backup file names
  are validated against path traversal

## Guarantees

- Pure functions with explicit dependencies — no hidden state
- All money arithmetic in integers; rounding rules explicit at boundaries
- Every module unit-tested; property-style tests for balancing invariants

# 04 — Architecture

pnpm/turbo monorepo, static everywhere.

## Packages

- `packages/apps/cross/tauri` — `@open.accounting/tauri`; the product: Next.js
  static export embedded in a Tauri v2 desktop shell. Domain logic in `src/lib`,
  components presentational
- `packages/landing` — `@open.accounting/landing`; marketing/downloads site,
  Next.js static export → GitHub Pages

## Data flow

```
user input ──► src/lib (pure accounting logic) ──► persistence adapter
                   │                                    ├─► Tauri app-data file
                   │                                    └─► localStorage backup
                   │
                   └──► report renderers (presentational components)
```

No network in the correctness path: optional refreshes (e.g. AI assistance)
degrade gracefully to offline behaviour.

## Conventions

- The Tauri shell is thin — Rust owns only native workspace-file persistence
  commands, not accounting business logic
- Money math in integer minor units inside `src/lib`; formatting at the edge
- `cargo check/fmt/clippy` gate Rust changes; pnpm gates cover the rest

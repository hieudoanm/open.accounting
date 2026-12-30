# packages/apps/cross — cross-platform client

`tauri/` — the accounting workspace UI (Next.js static export in `out/`) plus
its Tauri 2 shell (`src-tauri/`). The shell is a thin webview wrapper; all
accounting behaviour lives in the frontend's `src/lib` domain layer.

## Commands

```bash
cd tauri
pnpm install && pnpm dev
pnpm typecheck && pnpm lint && pnpm test && pnpm build
pnpm dev:desktop     # desktop shell, dev
pnpm build:desktop   # desktop shell, production bundle
```

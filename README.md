# Open Accounting

Open Accounting is a clean-room, local-first accounting workspace inspired by
the breadth of modern Vietnamese accounting products: cash and banking,
purchasing, sales, electronic invoices, inventory, tax, fixed assets, approval
workflows, management reporting and AI-assisted review.

The repository is a pnpm/Turborepo monorepo.

- `packages/landing` — static marketing site for GitHub Pages.
- `packages/apps/cross/tauri` — Next.js static-export product app embedded in a
  Tauri v2 desktop shell.

## Commands

```bash
pnpm install
pnpm dev            # landing on :3000, product app on :3300
pnpm build          # static exports
pnpm typecheck
pnpm lint
pnpm test
pnpm dev:desktop    # Tauri desktop development shell
pnpm build:desktop  # production desktop bundle
```

This is original software. It does not copy MISA code, copy, icons, or trade
dress.

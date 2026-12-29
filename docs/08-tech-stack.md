# 08 — Tech stack

## Product app

- Next.js 16 App Router static export + React 19, TypeScript strict
- Tauri v2 desktop shell (thin Rust host)
- Tailwind CSS v4 + DaisyUI 5
- Vitest + Testing Library; coverage enforced

## Landing

- Next.js 16 static export → GitHub Pages
- Shared molecules contract with sibling repos where applicable

## Workspace

- pnpm 12 + Turborepo; pinned dependencies, committed lockfile
- prettier + eslint; husky + lint-staged + commitlint
- GitHub Actions: ci-cross-tauri (quality + six-OS bundle matrix), ci-landing
  (validate + Pages deploy), ci-release (rolling latest)

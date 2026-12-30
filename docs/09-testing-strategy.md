# 09 — Testing strategy

## Domain logic

- `src/lib` units are pure and unit-tested — balancing invariants, VAT rounding,
  depreciation schedules get property-style coverage
- Posted-document immutability and state transitions tested as behaviour
- Persistence selection, browser-to-native migration, write blocking and
  native-file round trips tested as behaviour

## UI

- Component tests with Testing Library — behaviour over implementation
- Route-level smoke tests per app-router conventions

## Gates

- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` green
- Rust shell: `cargo check`, `cargo fmt --check`, `cargo clippy -D warnings`
- CI: quality job gates PRs; bundle matrix runs on master only

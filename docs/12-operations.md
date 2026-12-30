# 12 — Operations

## Routine maintenance

- Keep dependencies pinned exactly; batch updates deliberately
- Regenerate branding rasters via `assets/svg-to-png.sh` +
  `assets/sync-assets.sh` after touching vector masters

## Release flow

- Master push → bundle matrix builds in `ci-cross-tauri`
- Manual `ci-release` dispatch → downloads matrix artifacts, recreates the
  rolling `latest` release with RELEASE.md notes
- No version tags — rolling release only

## Failure modes

- workspace schema drift: bump the persistence schema key and write a migration;
  never silently drop user data. Native files must preserve the portable JSON
  payload exactly and unreadable files require user-directed import/reset rather
  than automatic overwriting
- CI bundle rename mismatches: artifact names are filesystem-safe slugs — never
  template scoped package names into filenames

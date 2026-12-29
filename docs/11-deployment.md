# 11 — Deployment

## Desktop app

- Rolling `latest` GitHub release via manual `ci-release` dispatch — renames
  per-arch bundles (`open-accounting-<triple>.<ext>`)
- Bundle matrix: macOS (arm/intel dmg), Linux (deb/rpm/AppImage, x64/arm),
  Windows (msi/nsis, x64/arm)
- Unsigned builds: users on macOS may need to bypass Gatekeeper for unsigned
  DMGs; signing is out of scope until certificates exist

## Landing site

- GitHub Pages project site — static export deployed by `ci-landing.yaml` on
  master pushes

## Secrets

- `GITHUB_TOKEN` suffices for CI and release; no additional secrets required

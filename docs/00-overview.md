# 00 — Overview

Open Accounting is a clean-room, local-first accounting workspace inspired by
the breadth of modern Vietnamese accounting products. It covers the daily
workflow of a small-business accountant: cash and banking, purchasing, sales,
electronic invoices, inventory, tax, fixed assets, approval workflows,
management reporting and AI-assisted review.

## Scope

- Vietnamese accounting practice: TT99/2025 accounts, VAT, e-invoice statuses
- Desktop application (Tauri v2 shell around a static Next.js export)
- Marketing/downloads site on GitHub Pages

## Goals

- Local-first: every feature works offline; data belongs to the user
- Clean-room: original implementation and copy throughout
- Accounting logic isolated in testable `src/lib` modules

## Non-goals

- Not a MISA clone — no copied code, text, artwork, layouts or trade dress
- No cloud sync, accounts, telemetry or required backend
- Not a tax authority integration — e-invoice workflows are represented, not
  submitted

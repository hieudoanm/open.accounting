# 01 — Requirements

## Functional

- Record and reconcile cash and bank transactions
- Manage purchasing and sales documents with VAT handling
- Track electronic invoice lifecycle states (draft, issued, cancelled, adjusted)
- Maintain inventory items and fixed assets with depreciation
- Generate management reports (trial balance, income statement, cash flow)
- Support approval workflows for documents
- AI-assisted review of entries, offline-tolerant (assistive, never required)

## Non-functional

- Fully offline-capable: desktop state persists in a native app-data workspace
  file with browser backup; static browser builds use webview `localStorage`
- Deterministic accounting calculations — money math in integer minor units
- Vietnamese-first domain model, English-first codebase and copy

## Constraints

- Strict clean-room rule: MISA (or any vendor) is market research only
- Static exports everywhere — no Next.js API routes or server runtime

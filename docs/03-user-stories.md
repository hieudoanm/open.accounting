# 03 — User stories

## Small-business accountant

> As an accountant at a Vietnamese SME, I want to record cash, purchase and
> sales documents offline with correct VAT handling, so that my books are
> consistent without depending on a vendor cloud.

## Accountant collecting and paying invoices

> As an accountant, I want receipts and payments allocated to open customer or
> supplier invoices with over-settlement prevention, so that receivable and
> payable balances remain trustworthy.

## Accountant correcting issued invoices

> As an accountant, I want issued e-invoice adjustments and cancellations to be
> posted as reviewed correction documents linked to their source invoices, so
> that approved ledger history remains immutable while VAT, receivable and
> payable balances stay correct. When the source invoice moved stock, I want the
> correction to reverse or add the related warehouse quantity and sales COGS
> rather than leaving inventory behind.

## Accountant reconciling the bank

> As an accountant, I want manually captured or CSV-imported bank statement
> lines matched one-to-one with approved cash movements, so that unmatched bank
> activity and ledger entries are visible before close even when references are
> formatted differently.

## Inventory keeper adjusting stock

> As an inventory keeper, I want warehouse-aware stock movements, controlled
> inventory adjustment documents and validated warehouse transfers, so that
> cycle-count corrections and stock relocation preserve both warehouse
> quantities and the accounting ledger.

## Desktop operator trusting local persistence

> As a desktop operator, I want my workspace stored in a native app-data file
> with migration from the original browser storage and protection against
> overwriting unreadable data, so that the application remains local-first
> without depending on webview storage behavior.

## Accountant managing several companies

> As an accountant for several small companies, I want separate named workspaces
> with visible file locations and quick switching, so that each ledger stays
> isolated while remaining fully offline.

> As a cautious operator, I want timestamped backups of the active workspace
> with a confirmed restore flow, so that I can snapshot the ledger before risky
> corrections and recover without touching hidden application files.

## Operator working through uncertain states

> As an operator, I want clear loading skeletons, helpful empty states and
> recoverable error messages, so that I always know whether the workspace is
> loading, genuinely empty or needs corrective action.

## Accountant maintaining master data

> As an accountant, I want to maintain customers, suppliers, inventory items,
> warehouses and my company profile inside the app, so that new workspaces can
> grow beyond the demo template without editing JSON exports by hand.

## Accountant closing the period

> As an accountant, I want to settle deductible input VAT against output VAT
> once per month through an approval-controlled document, and drill from the
> trial balance into any account's general ledger, so that period-end closing
> is reproducible and every balance can be traced back to source documents.

> As an accountant, I want to close revenue and expense balances into retained
> earnings at period end and read a balance sheet that always balances, so that
> financial statements reflect the true position before, during and after the
> closing workflow.

## Accountant working in spreadsheets

> As an accountant, I want one-click CSV exports of the trial balance,
> account ledgers and invoice aging, so I can analyse positions in a
> spreadsheet or hand them to a tax advisor without retyping anything.

## Auditor reviewing operational history

> As an auditor, I want a chronological trail of everything that happened in
> the workspace — documents created and approved, notes, attachments — with
> drill-down into each document, so I can retrace the period's operations
> without interviewing the accountant.

## Accountant chasing overdue invoices

> As an accountant, I want invoices to carry payment terms so due dates and
> overdue exposure surface automatically — in the aging tables and in cash
> projections — instead of tracking collection deadlines in a spreadsheet.

## Chief accountant clearing the approval queue

> As a chief accountant, I want to select a batch of reviewed documents and
> approve them together — with each one still validated in sequence against
> the evolving ledger — so month-end queues clear quickly without weakening
> liquidity or inventory controls.

## Accountant finding a document

> As an accountant, I want to search all documents by number, party or
> description from anywhere in the app, so I can jump straight to the
> document a colleague or auditor asks about instead of browsing modules.

## Accountant printing vouchers

> As an accountant, I want a printable voucher for any document — company
> header, entries, totals in figures and words, signature blocks — so the
> paper archive required by auditors matches the ledger exactly.

## Accountant tracking supporting evidence

> As an accountant, I want to register which files support each document —
> contracts, scanned invoices, bank advice — so the ledger stays audit-ready,
> while the files themselves remain in my own storage since the app is
> local-first; integrity digests let me prove a file is unchanged since it
> was attached.

## Warehouse keeper tracing movements

> As a warehouse keeper, I want a chronological stock card per item — every
> receipt, issue, adjustment and transfer with running balances, scoped per
> warehouse — so any quantity discrepancy can be traced back to the exact
> document that caused it.

## Accountant valuing inventory

> As an accountant, I want inventory valued per warehouse at weighted-average
> cost with a reconciliation badge against the inventory ledger account, so
> the stock report and the balance sheet can never silently disagree.

## Owner planning cash

> As a business owner, I want a forward cash projection built from open
> receivables, payables and recurring commitments, so I can see a coming
> shortfall weeks ahead — with the heuristic assumptions stated plainly so I
> never mistake the forecast for a ledger fact.

## Accountant repeating similar documents

> As an accountant, I want to duplicate an existing document into a fresh
> draft, so repetitive postings like monthly service invoices start from a
> correct copy instead of re-keying every line — while generated documents
> like closings and settlements stay exclusive to their own workflows.

## Owner reviewing business performance

> As a business owner, I want the dashboard to show monthly revenue and
> expense trends with profit outcomes at a glance, so that I can judge the
> direction of the business without assembling reports by hand.

## Accountant posting compound journals

> As an accountant, I want journal documents with arbitrary debit and credit
> lines — splitting one posting across several accounts in a single document —
> so compound real-world entries like batch allocations stay atomic and
> balanced instead of being fragmented into artificial pairs.

## Accountant handling recurring expenses

> As an accountant, I want monthly recurring payments like rent and insurance
> templated once and generated as drafts on their due dates — catching up any
> missed months — so routine postings never depend on memory, while every
> generated document still passes through approval.

## Accountant annotating records

> As an accountant, I want to attach notes to any document — including
> approved ones — so that context like phone confirmations or filing
> references lives next to the record, without ever mutating the immutable
> document itself.

## Accountant reviewing balances at a point in time

> As an accountant, I want to reconstruct receivable/payable aging as of any
> past date, so that month-end balances match what was actually approved at
> the time, and I want party statements scoped to a period with opening
> balances carried forward, so counterparties can be sent clean periodic
> statements.

## Accountant controlling cash

> As an accountant, I want payments that would overdraw a cash or bank account
> blocked at approval time, so that the ledger can never carry a negative cash
> position, and I want monthly income statements compared against the prior
> month so period performance is visible at a glance.

## Accountant paying tax liabilities

> As an accountant, I want to settle outstanding VAT payable to the tax
> authority through a guided payment document, so that the tax position moves
> from invoice to settlement to payment without manual journal guesswork.

## Accountant reading periodic statements

> As an accountant, I want to scope the income statement, trial balance and
> general ledgers to a month, so that I can compare periods and explain how
> each period-end position emerged from opening balances and period movements.

## Accountant reviewing party balances

> As an accountant, I want to open any customer or supplier account statement
> from the master-data register and trace every movement back to its source
> document, so that receivable and payable positions are explainable without
> exporting data.

## Accountant migrating opening balances

> As an accountant adopting the app mid-year, I want to enter my prior system's
> opening balances in each account's normal direction with live balancing, so
> that the ledger starts from my real position through the same approval
> controls as every other posting.

## Accountant disposing of a fixed asset

> As an accountant, I want to register new fixed assets with validated cost and
> useful life, and dispose of them through an approval-controlled write-off
> journal, so that accumulated depreciation and net book value are derecognized
> exactly once and fully depreciated assets never keep depreciating.

## Owner reviewing the business

> As a business owner, I want a trial balance and income statement generated
> from my own entries, together with cash-flow and invoice aging summaries, so
> that I can review performance and liquidity without learning double-entry
> bookkeeping.

## Reviewer / approver

> As a senior accountant, I want documents to pass through an approval state, so
> that posted entries have been reviewed before reporting.

## Accountant using offline review assistance

> As an accountant, I want deterministic offline findings grouped by severity
> and accounting category, with links back to source documents, so that I can
> prioritize ledger, inventory, bank, tax and e-invoice exceptions without
> sending my books to a network service or allowing automatic postings.

## Auditor of correctness

> As a careful user, I want every calculation reproducible and testable, so that
> I can trust the numbers the application shows me.

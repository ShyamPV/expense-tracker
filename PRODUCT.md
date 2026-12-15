# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary:** the owner, managing their own household money across several bank accounts (e.g. Cheque, Joint, Savings).
- **Also:** other people who open the hosted site (GitHub Pages) to track their own money. They arrive with no data and no guidance beyond the app itself, so first run must explain itself.
- Used on desktop/laptop and phone in roughly equal measure.

## Product Purpose

Turn the CSV/Excel exports people already download from their bank into a clear picture of where their money goes, without connecting a bank account or sending data anywhere. Every visit serves one of four jobs, all equally important:

1. **Monthly review:** where did the money go last month, and how does it compare?
2. **Stay on budget:** mid-month, is spending on track against the limits I set?
3. **Import & tidy:** upload new bank exports, then fix categories and rules.
4. **Find a payment:** look up a specific transaction or recurring bill.

Success: a person can import a statement, see their month and correct categories in a few minutes, and trust that the numbers are right.

## Positioning

Private by construction: everything runs and stays in the browser (IndexedDB). No accounts, no server, no bank login. Works from a local file or the hosted site, offline. Backups are encrypted files the user holds.

## Operating Context

- Data comes from bank exports (CSV, XLS/XLSX), with NZ bank layouts in mind: preamble lines, dd/mm dates, Debit/Credit columns, bracketed negatives. Column mapping is remembered per account.
- Transfers between one's own accounts are detected by keywords and excluded from totals.
- Categories have subcategories. Rules map description keywords to categories; a category picked by hand is never overwritten.
- Each browser/address keeps its own data; moving between them is done with an encrypted backup export/import.

## Capabilities and Constraints

- Pages: Upload (accounts + transfer keywords), Dashboard, Insights (savings rate, trends, YoY, forecast, top payees), Budgets (weekly/monthly limits), Recurring (detected repeats + global search), Transactions, Categories (categories, subcategories, rules), Settings (backup, storage, reset).
- Vanilla HTML/CSS/JS with classic scripts, no build step; must work from `file://`. Libraries are vendored locally (Chart.js 4.4.1, SheetJS 0.20.3). No external requests (no web fonts or CDNs).
- Light and dark themes (follows the system, with a manual toggle).
- UI tests (`tests/smoke.mjs`) drive the app by element IDs and classes, so those must keep working.
- Currency shown with `$`. Dates shown in NZ style.

## Brand Commitments

- None binding. The current name "Budget Tracker" is a placeholder; the owner wants a new name proposed (to be confirmed by them).

## Evidence on Hand

- Built-in sample data (36 transactions across three accounts) for demonstration.
- No testimonials, user counts or claims exist. Do not invent any.

## Product Principles

1. **Your data stays yours.** Never imply syncing, accounts or uploads; say plainly where data lives.
2. **Numbers you can trust.** Totals, transfers and categories must be explainable; show the transactions behind any figure.
3. **Fast routine.** The monthly import → review → fix loop should take minutes and feel the same every time.
4. **Self-explaining for newcomers.** Someone arriving with an empty app must know what to do next without reading docs.
5. **Correct once.** Fixing a category or rule should stick and not need repeating.

## Accessibility & Inclusion

- No formal standard set. Baseline: readable contrast in both themes, full keyboard use, and comfortable touch targets on phones.

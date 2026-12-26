# Budget Tracker

A lightweight personal finance dashboard for tracking income, expenses, budgets, recurring payments, and account activity from your bank's CSV or Excel exports. Everything runs and stays in your browser — no server, no build step, and no internet connection needed.

## What this app does

This app lets you:
- Upload transaction data for multiple accounts
- Review spending and income in a dashboard
- Analyse trends and savings rate over time
- Set category budgets and monitor progress
- Detect recurring transactions
- Manage categories and auto-categorisation rules
- Export and import encrypted backups
- Keep everything saved locally in your browser

## Main functionality

### 1. Multi-account transaction import
- Add multiple accounts such as cheque, joint, and savings
- Upload CSV or Excel files (`.csv`, `.xlsx`, `.xls`) for each account
- Extra lines above the header row (common in NZ bank CSVs) are skipped automatically
- Map columns to Date, Payee, Memo and either a signed Amount or separate Debit / Credit columns
- The column mapping is remembered per account, and a preview shows how rows will be read before importing
- Dates like `15/08/2026`, `2026-08-15` and `15 Aug 2026` are understood (day first, as NZ banks export)
- Re-importing an overlapping file skips transactions already saved, while genuine repeats (two identical coffees on the same day) are kept
- A summary shows how many transactions were added, already saved, or skipped
- Load sample data to test the app quickly

### 2. Transfer detection
- Flag transactions as transfers based on configurable keywords
- Exclude transfers from totals and summaries
- Pick **Transfer** as a transaction's category to add its description to the transfer keywords; every matching transaction, already saved or imported later, becomes a transfer (with Undo)
- Manage transfer keywords from the Import page, which also has a short how-to guide

### 3. Overview
- A month calendar of daily spending: recurring bills show as solid capsules on the days they were paid, and bills expected after your latest import as dashed capsules (step forward a month to see what's coming)
- Money in, spent and left over for the period; tap any figure to open the transactions behind it
- What's new since your last visit, how many transactions still need a category, budget progress and bills to come
- Filter by:
  - time period: month, week, year, or all time
  - account
  - main category (which narrows the category list to its subcategories)
  - category
- See spending by category in charts and breakdowns
- Review recent transactions and category totals

### 4. Insights and analytics
- Compare two to four months, or years, side by side: money in, spent, left over and each category, with the change between them (open a main category for its subcategories)
- Monthly savings rate tracking
- Spending trends by category
- Category comparison charts
- Year-over-year comparisons for expenses, income, and net totals
- Top payees and average monthly spend by category

### 5. Budget management
- Create budget targets by category
- Set weekly or monthly budgets
- View budget progress with visual bars and charts
- Compare actual spending against planned limits

### 6. Recurring transaction detection
- Detect repeating payees based on transaction history
- Show estimated annual cost for recurring payments
- Search transactions globally across accounts
- Filter recurring items by frequency

### 7. Category and rule management
- Create, rename and delete main categories and subcategories (renames carry through to transactions, rules and budgets)
- Assign colors to categories
- Add auto-categorisation rules using keywords; the whole keyword must appear in the payee / memo, so sharing one word (such as a city) is not enough
- Picking a category for a transaction creates a rule for that payee and updates its other transactions
- Categories you pick by hand are never overwritten by rules
- "Tidy rules" removes duplicate keywords

### 8. Backup and restore
- Export all categories, rules, transfer keywords, budgets, and saved transactions to an encrypted backup file (AES-256-GCM, key derived with PBKDF2-SHA256, 600,000 iterations and a random salt)
- Import a backup file later with the same password — backups made by older versions still open
- Clear saved transactions or reset all stored data

### 9. User experience features
- Dark mode toggle
- Responsive layout for smaller screens
- On-screen notifications, with Undo for deleting a transaction or budget
- Works offline: Chart.js and SheetJS are bundled in `vendor/`

## How to run

Open the app by launching the main file in a browser:

- Open [index.html](index.html) in your browser

No build step is required.

### Hosted version (GitHub Pages)

[.github/workflows/deploy.yml](.github/workflows/deploy.yml) runs the syntax checks, unit tests and browser smoke test on every push and pull request. When `main` passes, it publishes the app (`index.html`, `css/`, `js/`, `vendor/` only) to GitHub Pages.

One-time setup: in the repository go to **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**. You can also start a deploy by hand from the **Actions** tab ("Test and deploy" → Run workflow).

Your transactions never leave your browser, including on the hosted version. Each address has its own separate storage, so data from the local `index.html` doesn't appear on the hosted site (or the other way round). To move it across, use **Settings → Export encrypted backup** on one and **Import** on the other.

## Data storage

Data is stored in your browser's IndexedDB, which has room for years of transactions (the old localStorage store was limited to about 5 MB). Data saved by older versions is moved across automatically the first time you open this version. If a save ever fails, a warning appears at the top of the page.

Browser storage belongs to one browser on one computer, so use **Settings → Export encrypted backup** regularly to keep a copy.

## Project layout

```
index.html          page markup
css/styles.css      styles (Apple-style glass navigation, light + dark themes)
js/core.js          pure logic: date/amount parsing, rule matching, import mapping (unit tested)
js/ui.js            notifications, dialogs, icons
js/storage.js       IndexedDB persistence, migration, backup encryption
js/*.js             one file per page (upload, dashboard, calendar, insights, budgets, …); app.js starts everything
vendor/             Chart.js 4.4.1 and SheetJS 0.20.3 (with licences)
tests/              unit tests and a browser smoke test
.github/workflows/  CI: test, then deploy to GitHub Pages
```

## Tests

Requires Node.js 22 or newer; no packages to install.

- `node --test` — unit tests for the parsing and matching logic in `js/core.js`
- `node tests/smoke.mjs` — opens the app in headless Edge or Chrome with a throwaway profile and runs through importing, categorising, budgets, backups, storage migration and reset. Set `BROWSER` to the browser's path if it isn't found automatically.

## Suggested workflow

1. Add one or more accounts
2. Upload transaction files
3. Review the dashboard and insights
4. Set budgets and recurring rules
5. Export a backup file for safekeeping

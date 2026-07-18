# Budget Tracker

A lightweight personal finance dashboard for tracking income, expenses, budgets, recurring payments, and account activity from CSV-style transaction uploads.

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
- Upload transaction files for each account
- Map imported CSV columns to the expected fields
- Load sample data to test the app quickly

### 2. Transfer detection
- Flag transactions as transfers based on configurable keywords
- Exclude transfers from totals and summaries
- Manage transfer keywords from the Upload page

### 3. Dashboard overview
- View income, expense, and net totals
- Filter by:
  - time period: month, week, year, or all time
  - account
  - category
- See spending by category in charts and breakdowns
- Review recent transactions and category totals

### 4. Insights and analytics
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
- Create main categories and subcategories
- Assign colors to categories
- Add auto-categorisation rules using keywords
- Rules automatically apply to matching transactions

### 8. Backup and restore
- Export all categories, rules, transfer keywords, budgets, and saved transactions to an encrypted backup file
- Import a backup file later with the same password
- Clear saved transactions or reset all stored data

### 9. User experience features
- Dark mode toggle
- Responsive layout for smaller screens
- Browser-based storage with local persistence

## How to run

Open the app by launching the main file in a browser:

- Open [index.html](index.html) in your browser

No build step is required.

## Data storage

The app stores data in your browser using local storage. If you want to preserve your data, use the backup export feature in the Settings page.

## Suggested workflow

1. Add one or more accounts
2. Upload transaction files
3. Review the dashboard and insights
4. Set budgets and recurring rules
5. Export a backup file for safekeeping

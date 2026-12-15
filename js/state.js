// ═══════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════
const DEFAULT_ACCOUNTS = [
  { id: 'cheque', label: 'Cheque', desc: 'Personal income & expenses', color: '#378ADD' },
  { id: 'joint', label: 'Joint', desc: 'Household expenses', color: '#1D9E75' },
  { id: 'savings', label: 'Savings', desc: 'Savings & transfers', color: '#BA7517' },
];
const DEFAULT_CATEGORIES = [
  { name: 'Food & Groceries', color: '#D85A30', subs: ['Groceries', 'Dining Out', 'Coffee', 'Takeaways'] },
  { name: 'Housing', color: '#378ADD', subs: ['Rent', 'Mortgage', 'Repairs', 'Furniture'] },
  { name: 'Transport', color: '#BA7517', subs: ['Fuel', 'Parking', 'Insurance', 'Public Transport', 'Registration'] },
  { name: 'Utilities', color: '#533AB7', subs: ['Power', 'Water', 'Gas', 'Internet', 'Phone'] },
  { name: 'Entertainment', color: '#D4537E', subs: ['Streaming', 'Cinema', 'Sports', 'Hobbies'] },
  { name: 'Health', color: '#1D9E75', subs: ['Doctor', 'Pharmacy', 'Gym', 'Dental'] },
  { name: 'Subscriptions', color: '#5E6AD2', subs: ['Software', 'Memberships', 'News'] },
  { name: 'Insurance', color: '#639922', subs: ['Car Insurance', 'Home Insurance', 'Life Insurance', 'Health Insurance'] },
  { name: 'Income', color: '#0F6E56', subs: ['Salary', 'Freelance', 'Interest', 'Bonus'] },
  { name: 'Other', color: '#888', subs: [] },
];
const DEFAULT_XFER_KEYWORDS = ['transfer', 'trf', 'xfer', 'to savings', 'from savings', 'to cheque', 'to joint', 'weekly allowance', 'auto transfer'];
const CAT_COLORS = ['#D85A30', '#1D9E75', '#378ADD', '#BA7517', '#533AB7', '#D4537E', '#639922', '#5E6AD2', '#E24B4A', '#0F6E56', '#C47D0E', '#7B61FF'];
const PER_PAGE = 25;

// ═══════════════════════════════════════════════════════
// STATE
// ═══════════════════════════════════════════════════════
// ACCOUNTS is dynamic — loaded from storage or the defaults above.
// Each account may carry `mapping`: the column mapping last used to import its files.
let ACCOUNTS = structuredClone(DEFAULT_ACCOUNTS);
let accountData = {};
let savedTxMap = {};          // fingerprint → tx object (persisted). tx.manual = category picked by hand
let allTx = [];               // merged live view, newest first
let txById = new Map();       // id → tx, rebuilt with allTx
let categories = [];
let rules = [];
let xferKeywords = [];

// Dashboard filter state
let periodMode = 'month', periodIndex = 0, periodList = [], activePeriod = null;
let dashAcctFilter = new Set();  // populated after accounts load
let dashCatFilter = new Set();

// Transactions page state
let txAcctFilter = new Set();    // populated after accounts load
let txTab = 'all', txSearch = '', txCatFilterVal = '', txPage = 1;

// Dashboard tx card state
let dashTxSearch = '', dashTxTypeFilter = '', dashTxPage = 1;

// Charts
let pieChart, barChart, netChart, savingsRateChart, trendChart, stackedCatChart, yoyChart, mainCatPieChart, budgetInsightChart, forecastChart;
// Budgets: {catName: {weekly, monthly}} (older data may hold a plain monthly number)
let budgets = {};
// Recurring cache
let recurringGroups = [];
let selectedColor = CAT_COLORS[0];
// Import in progress: { acct, headers, records, date1904, fileName }
let pendingImport = null;

// ═══════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════
const DEFAULT_ACCOUNTS = [
  { id: 'cheque', label: 'Cheque', desc: 'Personal income & expenses', color: '#007AFF' },
  { id: 'joint', label: 'Joint', desc: 'Household expenses', color: '#34C759' },
  { id: 'savings', label: 'Savings', desc: 'Savings & transfers', color: '#FF9500' },
];
const DEFAULT_CATEGORIES = [
  { name: 'Food & Groceries', color: '#FF3B30', subs: ['Groceries', 'Dining Out', 'Coffee', 'Takeaways'] },
  { name: 'Housing', color: '#007AFF', subs: ['Rent', 'Mortgage', 'Repairs', 'Furniture'] },
  { name: 'Transport', color: '#FF9500', subs: ['Fuel', 'Parking', 'Insurance', 'Public Transport', 'Registration'] },
  { name: 'Utilities', color: '#5856D6', subs: ['Power', 'Water', 'Gas', 'Internet', 'Phone'] },
  { name: 'Entertainment', color: '#FF2D55', subs: ['Streaming', 'Cinema', 'Sports', 'Hobbies'] },
  { name: 'Health', color: '#34C759', subs: ['Doctor', 'Pharmacy', 'Gym', 'Dental'] },
  { name: 'Subscriptions', color: '#AF52DE', subs: ['Software', 'Memberships', 'News'] },
  { name: 'Insurance', color: '#30B0C7', subs: ['Car Insurance', 'Home Insurance', 'Life Insurance', 'Health Insurance'] },
  { name: 'Income', color: '#00C7BE', subs: ['Salary', 'Freelance', 'Interest', 'Bonus'] },
  { name: 'Other', color: '#8E8E93', subs: [] },
];
const DEFAULT_XFER_KEYWORDS = ['transfer', 'trf', 'xfer', 'to savings', 'from savings', 'to cheque', 'to joint', 'weekly allowance', 'auto transfer'];
const XFER_CATEGORY = 'Transfer'; // category shown on transfers; picking it by hand adds a transfer keyword
const CAT_COLORS = ['#FF3B30', '#34C759', '#007AFF', '#FF9500', '#5856D6', '#FF2D55', '#30B0C7', '#AF52DE', '#A2845E', '#00C7BE', '#FFCC00', '#32ADE6'];
// Colours used by earlier versions → their Apple system colour equivalents (one-time migration in app.js).
const LEGACY_COLOR_MAP = { '#D85A30': '#FF3B30', '#1D9E75': '#34C759', '#378ADD': '#007AFF', '#BA7517': '#FF9500', '#533AB7': '#5856D6', '#D4537E': '#FF2D55', '#639922': '#30B0C7', '#5E6AD2': '#AF52DE', '#E24B4A': '#A2845E', '#0F6E56': '#00C7BE', '#C47D0E': '#FFCC00', '#7B61FF': '#32ADE6', '#888': '#8E8E93', '#888888': '#8E8E93' };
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
let dashMainFilter = new Set(); // main categories; combines with dashCatFilter (see dashCatMatch)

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

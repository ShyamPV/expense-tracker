// ═══════════════════════════════════════════════════════
// CORE — pure helpers (no DOM). Loaded first in the browser and
// required directly by the Node tests in tests/core.test.js.
// ═══════════════════════════════════════════════════════

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

// ── Formatting ───────────────────────────────────────────
// Escape text before putting it into innerHTML / attribute values (bank descriptions can contain " < & ')
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function fmt(n) { return '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
// Display a transaction's date nicely from dateObj; fall back to raw string
// Compact money for chart axes: 950 → "$950", 3500 → "$3.5k", -1200 → "-$1.2k", 0.25 → "$0.25".
function fmtAxis(v) {
  const n = Number(v), a = Math.abs(n);
  if (!isFinite(n)) return '';
  const body = a >= 1e6 ? +(a / 1e6).toFixed(1) + 'm' : a >= 1000 ? +(a / 1000).toFixed(1) + 'k' : String(+a.toFixed(2));
  return (n < 0 ? '-$' : '$') + body;
}
function fmtDate(t) {
  if (t.dateObj) return t.dateObj.toLocaleDateString('en-NZ', { day: '2-digit', month: 'short', year: 'numeric' });
  return t.date || '—';
}
const pad2 = n => String(n).padStart(2, '0');
function isoDate(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
function monthKey(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`; }
function monthKeyLabel(k, style = 'short') {
  const [y, m] = k.split('-');
  return new Date(+y, +m - 1, 1).toLocaleString('default', style === 'long' ? { month: 'long', year: 'numeric' } : { month: 'short', year: '2-digit' });
}

// ── Dates ────────────────────────────────────────────────
function makeDate(y, mo, d) {
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const dt = new Date(y, mo - 1, d);
  return dt.getMonth() === mo - 1 ? dt : null; // reject e.g. 31/02
}
// Excel serial → local date. Uses UTC parts so the result never shifts a day with timezone.
// date1904: workbooks saved by old Mac Excel count days from 1904 instead of 1900.
function serialToDate(n, date1904 = false) {
  if (!isFinite(n) || n < 1) return null;
  if (date1904) n += 1462;
  const d = new Date(Math.round((n - 25569) * 86400000));
  return isNaN(d.getTime()) ? null : new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}
// Return a new Date at local midnight for the same calendar date as d
function localDate(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }

function parseDate(s) {
  if (!s && s !== 0) return null;
  if (s instanceof Date) return isNaN(s.getTime()) ? null : localDate(s);
  if (typeof s === 'number') return serialToDate(s);
  const str = String(s).trim();
  if (!str) return null;
  // ISO YYYY-MM-DD — what we store internally after import (also YYYY/MM/DD)
  let m = str.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return makeDate(+m[1], +m[2], +m[3]);
  // DD/MM/YYYY (NZ bank format) — also - or . separators and 2-digit years.
  // Treated as MM/DD only when the second number can't be a month.
  m = str.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})\b/);
  if (m) {
    let a = +m[1], b = +m[2], y = +m[3];
    if (y < 100) y += 2000;
    if (b > 12 && a <= 12) [a, b] = [b, a];
    return makeDate(y, b, a);
  }
  // "15 Aug 2026" / "15-Aug-26"
  m = str.match(/^(\d{1,2})[\s\-/]([A-Za-z]{3,})[\s\-/,]+(\d{2}|\d{4})\b/);
  if (m) {
    const mi = MONTHS.indexOf(m[2].slice(0, 3).toLowerCase());
    let y = +m[3]; if (y < 100) y += 2000;
    if (mi >= 0) return makeDate(y, mi + 1, +m[1]);
  }
  // Bare Excel serial stored as text (older imports saved e.g. "45291")
  if (/^\d{5}(\.\d+)?$/.test(str)) return serialToDate(+str);
  return null;
}

function isoWeek(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const ys = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return `${t.getUTCFullYear()}-W${pad2(Math.ceil((((t - ys) / 86400000) + 1) / 7))}`;
}

// ── Amounts ──────────────────────────────────────────────
// Returns a number, or null when the cell is blank / not a number.
// Handles "$1,234.50", "-85", "(85.00)" and "85.00 DR" (both negative).
function parseAmount(raw) {
  if (typeof raw === 'number') return isFinite(raw) ? raw : null;
  const s = String(raw ?? '').trim();
  if (!s) return null;
  let n = parseFloat(s.replace(/[^0-9.\-]/g, ''));
  if (isNaN(n)) return null;
  if (/^\(.*\)$/.test(s) || /\bDR\b/i.test(s)) n = -Math.abs(n);
  return n;
}

// ── Text matching for categorisation rules ───────────────
// normText and keywordMatches are the old, looser matching. They no longer choose categories;
// they are kept to find and undo what that matching did (see cleanCategoryFor in data.js).
// Lower-cases and drops tokens with 2+ digits (card numbers, references, dates)
// so "COUNTDOWN AKL 4829 15/08" and "COUNTDOWN AKL 1177 02/09" look the same.
const normMemo = new Map();
function normText(s) {
  const key = String(s ?? '');
  let v = normMemo.get(key);
  if (v === undefined) {
    v = key.toLowerCase().split(/\s+/).filter(tok => tok && (tok.match(/\d/g) || []).length < 2).join(' ');
    if (normMemo.size > 50000) normMemo.clear();
    normMemo.set(key, v);
  }
  return v;
}
// A keyword matches loosely if it is a plain substring (old behaviour), or if it matches once
// reference numbers are ignored on both sides.
function keywordMatches(kw, text) {
  const k = String(kw ?? '').toLowerCase().trim();
  if (!k) return false;
  if (String(text ?? '').toLowerCase().includes(k)) return true;
  const nk = normText(k);
  return !!nk && normText(text).includes(nk);
}
// Keyword saved when the user picks a category by hand: the full description, numbers included,
// so "PMT TO FC 12-3456-0789012-00 LAWYER" and "PMT TO FC 38-9012-0345678-00 POWER" stay apart.
function exactKeywordFor(tx) { return String(tx.combined || tx.payee || '').toLowerCase().trim(); }

// Which rule decides a transaction? Returns the rule index, or -1.
// The whole keyword must appear in the description; the longest (most specific) one wins.
// Sharing only some words (e.g. "auckland") is never enough.
function bestRuleIndex(rules, text) {
  const raw = String(text ?? '').toLowerCase();
  let best = -1, bestLen = 0;
  rules.forEach((r, i) => r.keywords.forEach(k => {
    const kk = String(k ?? '').toLowerCase().trim();
    if (kk && kk.length > bestLen && raw.includes(kk)) { best = i; bestLen = kk.length; }
  }));
  return best;
}
// Earlier versions saved hand-picked descriptions with their numbers removed ("4829 AUCKLAND 1177" → "auckland").
// True if `kw` is such a shortened form of this transaction's payee or full description.
function isShortenedKeyword(kw, tx) {
  const k = String(kw ?? '').toLowerCase().trim();
  return !!k && k !== exactKeywordFor(tx) && [tx.payee, tx.combined].some(s => {
    const full = String(s ?? '').toLowerCase().trim();
    return full !== k && /\d/.test(full) && full.split(/\s+/).join(' ') !== k && normText(full) === k;
  });
}

// Remove empty and duplicate keywords (case-insensitive; the first occurrence is kept).
// Returns { rules, removed }.
function tidyRules(rules) {
  const seen = new Set();
  let before = 0, after = 0;
  const out = [];
  for (const r of rules) {
    before += r.keywords.length;
    const kws = [];
    r.keywords.forEach(k => { const kk = String(k ?? '').toLowerCase().trim(); if (kk && !seen.has(kk)) { seen.add(kk); kws.push(kk); } });
    after += kws.length;
    if (kws.length) out.push({ ...r, keywords: kws });
  }
  return { rules: out, removed: before - after };
}

// ── Import: header detection, column guessing, row mapping ─
const HEADER_DATE_RE = /date|time|when/i;
const HEADER_AMT_RE = /amount|amt|value|debit|credit|withdraw|deposit|money/i;
const cellText = c => (c instanceof Date ? isoDate(c) : String(c ?? '')).trim();

// Bank CSVs often start with a few lines of account info before the real header row.
function findHeaderRow(rows) {
  const limit = Math.min(rows.length, 30);
  for (let i = 0; i < limit; i++) {
    const cells = (rows[i] || []).map(cellText).filter(Boolean);
    if (cells.length >= 2 && cells.some(c => HEADER_DATE_RE.test(c)) && cells.some(c => HEADER_AMT_RE.test(c))) return i;
  }
  for (let i = 0; i < limit; i++) if ((rows[i] || []).map(cellText).filter(Boolean).length >= 2) return i;
  return 0;
}
function makeHeaders(row) {
  const used = {};
  return (row || []).map((c, i) => {
    let name = cellText(c) || `Column ${i + 1}`;
    if (used[name]) name = `${name} (${++used[name]})`; else used[name] = 1;
    return name;
  });
}
// rows: array of arrays (SheetJS header:1). Returns { headers, records }.
function rowsToRecords(rows) {
  const h = findHeaderRow(rows);
  const headers = makeHeaders(rows[h]);
  const width = Math.max(headers.length, ...rows.slice(h + 1).map(r => (r || []).length));
  while (headers.length < width) headers.push(`Column ${headers.length + 1}`);
  const records = [];
  for (const r of rows.slice(h + 1)) {
    if (!r || !r.some(c => cellText(c) !== '')) continue;
    const o = {};
    headers.forEach((name, j) => { o[name] = r[j] ?? ''; });
    records.push(o);
  }
  return { headers, records };
}

const MAP_FIELDS = [
  { key: 'date', re: /date|time|when/i },
  { key: 'amount', re: /amount|amt|value|sum|money/i, not: /balance|debit|credit/i },
  { key: 'debit', re: /debit|withdraw|money out|paid out|payments?\b/i },
  { key: 'credit', re: /credit|deposit|money in|paid in|receipts?\b/i },
  { key: 'payee', re: /payee|merchant|description|desc|name|recipient|other party|^details$/i },
  { key: 'memo', re: /memo|particulars|detail|note|narr|ref|code/i },
];
function guessMapping(headers) {
  const map = {}, taken = new Set();
  for (const f of MAP_FIELDS) {
    const h = headers.find(h => !taken.has(h) && f.re.test(h) && !(f.not && f.not.test(h)));
    if (h) { map[f.key] = h; taken.add(h); }
  }
  if (map.amount) { delete map.debit; delete map.credit; }
  return map;
}

// Turn records into transaction fields using the column map.
// Returns { items, skipped, badDates }. Each item: { dateStr, dateObj, date, payee, memo, combined, amount }.
// dateStr is what goes into the fingerprint and matches what older versions stored.
function mapImportRows(records, map, { date1904 = false } = {}) {
  const items = [];
  let skipped = 0, badDates = 0;
  records.forEach((r, i) => {
    let amount;
    if (map.amount) amount = parseAmount(r[map.amount]);
    else {
      const d = map.debit ? parseAmount(r[map.debit]) : null;
      const c = map.credit ? parseAmount(r[map.credit]) : null;
      amount = d === null && c === null ? null : Math.abs(c || 0) - Math.abs(d || 0);
    }
    if (amount === null) { skipped++; return; }
    const rawDate = map.date ? r[map.date] : null;
    let dateObj = null, dateStr = '';
    if (rawDate instanceof Date) { dateObj = parseDate(rawDate); dateStr = dateObj ? isoDate(dateObj) : ''; }
    else if (typeof rawDate === 'number') { dateObj = serialToDate(rawDate, date1904); dateStr = dateObj ? isoDate(dateObj) : String(rawDate); }
    else if (rawDate !== null && rawDate !== undefined) { dateStr = String(rawDate).trim(); dateObj = parseDate(dateStr); }
    if (map.date && !dateStr) { skipped++; return; } // e.g. totals / balance lines
    if (map.date && !dateObj) badDates++;
    const payee = map.payee ? String(r[map.payee] ?? '').trim() : '';
    const memo = map.memo ? String(r[map.memo] ?? '').trim() : '';
    const combined = (payee + ' ' + memo).trim() || `row-${i}`;
    items.push({ dateStr, dateObj, date: dateObj ? isoDate(dateObj) : dateStr, payee, memo, combined, amount });
  });
  return { items, skipped, badDates };
}

// Fingerprint used for de-duplication. Identical transactions within one file
// (two $5 coffees on the same day) get #2, #3… so they are not mistaken for duplicates;
// the first keeps the plain fingerprint so it still matches earlier imports.
function assignFingerprints(acct, items) {
  const count = {};
  items.forEach(it => {
    const base = `${acct}|${it.dateStr}|${it.combined}|${it.amount}`;
    count[base] = (count[base] || 0) + 1;
    it.fp = count[base] === 1 ? base : `${base}#${count[base]}`;
  });
  return items;
}

// ── Period comparison (Insights) ─────────────────────────
// Totals for each of `periods`, oldest first: all months ("2026-08") or all years ("2026"). parentOf maps a category to its main category.
// Transfers are left out. Every `vals` array lines up with `periods`; `change` is last period minus first.
// Returns { income, expense, net, cats: [{ name, vals, change, subs: [{ name, vals, change }] }] }, biggest change first.
function comparePeriods(txs, periods, parentOf = c => c) {
  const row = name => ({ name, vals: periods.map(() => 0) });
  const income = row('income'), expense = row('expense'), mains = new Map();
  for (const t of txs) {
    if (t.type === 'transfer' || !t.dateObj) continue;
    const i = periods.indexOf(monthKey(t.dateObj).slice(0, periods[0].length));
    if (i < 0) continue;
    if (t.type === 'income') { income.vals[i] += t.amount; continue; }
    const amt = Math.abs(t.amount), cat = t.category || '', main = cat ? parentOf(cat) : '';
    expense.vals[i] += amt;
    if (!mains.has(main)) mains.set(main, { ...row(main), subs: new Map() });
    const m = mains.get(main);
    m.vals[i] += amt;
    if (!m.subs.has(cat)) m.subs.set(cat, row(cat));
    m.subs.get(cat).vals[i] += amt;
  }
  const done = r => { r.vals = r.vals.map(v => Math.round(v * 100) / 100); r.change = Math.round((r.vals[r.vals.length - 1] - r.vals[0]) * 100) / 100; return r; };
  const sorted = map => [...map.values()].map(done).sort((a, b) => Math.abs(b.change) - Math.abs(a.change) || Math.max(...b.vals) - Math.max(...a.vals));
  const net = { name: 'net', vals: periods.map((_, i) => income.vals[i] - expense.vals[i]) };
  return { income: done(income), expense: done(expense), net: done(net), cats: sorted(mains).map(m => ({ ...m, subs: sorted(m.subs) })) };
}

if (typeof module !== 'undefined') {
  module.exports = {
    fmtAxis, comparePeriods,
    esc, fmt, isoDate, monthKey, parseDate, serialToDate, makeDate, isoWeek, parseAmount,
    normText, keywordMatches, exactKeywordFor, bestRuleIndex, isShortenedKeyword, tidyRules,
    findHeaderRow, makeHeaders, rowsToRecords, guessMapping, mapImportRows, assignFingerprints,
  };
}

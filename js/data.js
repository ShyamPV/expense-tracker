// ═══════════════════════════════════════════════════════
// CATEGORY RULES
// ═══════════════════════════════════════════════════════
// The most specific matching keyword wins (see bestRuleIndex); otherwise keep the current category.
function applyCategoryRules(t) {
  const i = bestRuleIndex(rules, t.combined);
  return i >= 0 ? rules[i].category : (t.category || '');
}
// Like applyCategoryRules, but also clears a category that the old, looser matching gave: the rule's keyword
// (looked up in `oldRules`) shares only some words with the description and no rule really matches.
function cleanCategoryFor(t, oldRules = rules) {
  const i = bestRuleIndex(rules, t.combined);
  if (i >= 0) return rules[i].category;
  const loose = oldRules.some(r => r.category === t.category && r.keywords.some(k => keywordMatches(k, t.combined)));
  return loose ? '' : (t.category || '');
}
// One-time fix for data categorised by the looser matching. Hand-picked categories are kept.
// Returns { changed, removed: [keywords dropped], undo }.
function fixLooseMatches() {
  const oldRules = structuredClone(rules);
  const picked = allTx.filter(t => t.manual && t.category && t.type !== 'transfer');
  const removed = [];
  oldRules.forEach(r => r.keywords.forEach(k => {
    if (picked.some(t => t.category === r.category && isShortenedKeyword(k, t))) { removeRuleKeyword(k); removed.push(k); }
  }));
  const fix = repairRules(); // saves the full descriptions of hand-picked transactions instead
  const before = allTx.filter(t => t.type !== 'transfer' && !t.manual).map(t => ({ t, category: t.category }));
  before.forEach(b => { b.t.category = cleanCategoryFor(b.t, oldRules); });
  const changed = before.filter(b => b.t.category !== (b.category || ''));
  return {
    changed: changed.length, added: fix.added, removed: [...removed, ...fix.removed],
    undo: () => { rules = oldRules; changed.forEach(b => { b.t.category = b.category; }); },
  };
}
// Put a keyword in exactly one rule (the one for `category`), creating that rule if needed.
function setRuleKeyword(kw, category) {
  removeRuleKeyword(kw);
  let rule = rules.find(r => r.category === category);
  if (!rule) { rule = { keywords: [], category }; rules.push(rule); }
  rule.keywords.push(kw);
}
function removeRuleKeyword(kw) {
  const kk = String(kw).toLowerCase().trim();
  rules.forEach(r => { r.keywords = r.keywords.filter(k => String(k).toLowerCase().trim() !== kk); });
  rules = rules.filter(r => r.keywords.length);
}
// Make the rules agree with the categories you picked by hand.
//  1. Drop keywords that are too broad to be useful: they match hand-picked transactions spread over
//     several categories (e.g. "pmt to fc" matching payments you filed under Personal, Lawyer and Power).
//  2. Any hand-picked transaction the rules would still send elsewhere gets its full description as a keyword.
// Returns { added, removed: [keywords dropped] }.
function repairRules() {
  const picked = allTx.filter(t => t.manual && t.category && t.type !== 'transfer');
  const descs = new Set(picked.map(exactKeywordFor));
  const removed = [];
  rules.forEach(r => r.keywords.slice().forEach(k => {
    const kk = String(k).toLowerCase().trim();
    if (!kk || descs.has(kk)) return;
    const hits = picked.filter(t => exactKeywordFor(t).includes(kk));
    if (new Set(hits.map(t => t.category)).size < 2) return;
    if (hits.filter(t => t.category === r.category).length / hits.length >= 0.8) return;
    removeRuleKeyword(kk); removed.push(kk);
  }));
  let added = 0;
  picked.forEach(t => {
    if (applyCategoryRules({ combined: t.combined }) === t.category) return;
    setRuleKeyword(exactKeywordFor(t), t.category); added++;
  });
  return { added, removed };
}
// Move category/account colours from the old palette to the Apple system colours. Returns true if anything changed.
function modernizeColors() {
  let changed = false;
  const swap = o => { const n = LEGACY_COLOR_MAP[String(o.color || '').toUpperCase()]; if (n && n !== o.color) { o.color = n; changed = true; } };
  categories.forEach(swap); ACCOUNTS.forEach(swap);
  return changed;
}
function hasCategoryNamed(name) { return categories.some(c => c.name === name || (c.subs || []).includes(name)); }

// ═══════════════════════════════════════════════════════
// REBUILD ALL TX
// ═══════════════════════════════════════════════════════
function rebuildAllTx() {
  // savedTxMap is the single source of truth.
  // Step 1: build accountData index — include ALL known account IDs
  // (from ACCOUNTS list + any account IDs already in savedTxMap)
  const fresh = {};
  ACCOUNTS.forEach(a => { fresh[a.id] = []; });

  allTx = [];
  txById = new Map();
  const seen = new Set();
  const transferIsUserCategory = hasCategoryNamed('Transfer');

  Object.values(savedTxMap).forEach(tx => {
    if (!tx) return;
    const key = tx.fp || tx.id;
    if (seen.has(key)) return;
    seen.add(key);

    hydrateTx(tx);

    // fix combined if missing
    if (!tx.combined) tx.combined = ((tx.payee || '') + ' ' + (tx.memo || '')).trim() || '';

    tx.type = isXfer(tx.combined) ? 'transfer' : tx.amount >= 0 ? 'income' : 'expense';
    if (tx.type === 'transfer') {
      tx.category = 'Transfer';
    } else {
      // no longer a transfer (keyword removed) — drop the auto-assigned 'Transfer' label
      if (tx.category === 'Transfer' && !transferIsUserCategory) tx.category = '';
      if (!tx.category) tx.category = applyCategoryRules(tx);
    }

    // ensure account slot exists for every tx (handles accounts not in ACCOUNTS list)
    if (!fresh[tx.account]) fresh[tx.account] = [];
    fresh[tx.account].push(tx);
    allTx.push(tx);
    txById.set(tx.id, tx);
  });

  accountData = fresh;

  // Step 2: sync filter Sets so every known account is visible by default
  const allAcctIds = new Set([...ACCOUNTS.map(a => a.id), ...Object.keys(accountData)]);
  allAcctIds.forEach(id => {
    dashAcctFilter.add(id);
    txAcctFilter.add(id);
  });

  allTx.sort((a, b) => {
    if (!a.dateObj && !b.dateObj) return 0;
    if (!a.dateObj) return 1; if (!b.dateObj) return -1;
    return b.dateObj - a.dateObj;
  });
  buildPeriodList();
  buildDashCatChips();
}

// ═══════════════════════════════════════════════════════
// DATE HELPERS (parsing lives in core.js)
// ═══════════════════════════════════════════════════════
// Re-hydrate a transaction object that came from storage or a backup file:
// dateObj is always re-parsed from tx.date.
function hydrateTx(tx) {
  tx.dateObj = tx.date ? parseDate(tx.date) : null;
  return tx;
}
function pKey(t) {
  if (!t.dateObj) return 'Unknown';
  const d = t.dateObj;
  if (periodMode === 'year') return String(d.getFullYear());
  if (periodMode === 'week') return isoWeek(d);
  if (periodMode === 'month') return monthKey(d);
  return 'All time';
}
function pLabel(key) {
  if (key === 'All time' || key === 'Unknown') return key;
  if (periodMode === 'year') return key;
  if (periodMode === 'week') { const [y, w] = key.split('-W'); return `Week ${w}, ${y}`; }
  return monthKeyLabel(key, 'long');
}

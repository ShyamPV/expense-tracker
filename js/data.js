// ═══════════════════════════════════════════════════════
// CATEGORY RULES
// ═══════════════════════════════════════════════════════
// First rule with a matching keyword wins; otherwise keep the current category.
function applyCategoryRules(t) {
  for (const rule of rules) {
    if (rule.keywords.some(k => keywordMatches(k, t.combined))) return rule.category;
  }
  return t.category || '';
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

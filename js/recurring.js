// ═══════════════════════════════════════════════════════
// RECURRING DETECTION
// ═══════════════════════════════════════════════════════
function detectRecurring() {
  const groups = {};
  allTx.filter(t => t.type !== 'transfer' && t.combined).forEach(t => {
    const k = t.combined.toLowerCase().trim();
    if (!groups[k]) groups[k] = [];
    groups[k].push(t);
  });
  recurringGroups = Object.entries(groups)
    .filter(([, txs]) => txs.length >= 2)
    .map(([payee, txs]) => {
      txs.sort((a, b) => a.dateObj && b.dateObj ? a.dateObj - b.dateObj : 0);
      const amounts = txs.map(t => Math.abs(t.amount));
      const avgAmt = amounts.reduce((s, a) => s + a, 0) / amounts.length;
      const consistent = amounts.every(a => Math.abs(a - avgAmt) / avgAmt < 0.15);
      // detect frequency
      let freq = 'Irregular';
      if (txs.length >= 2 && txs[0].dateObj && txs[1].dateObj) {
        const diffs = [];
        for (let i = 1; i < txs.length; i++) {
          if (txs[i].dateObj && txs[i - 1].dateObj)
            diffs.push((txs[i].dateObj - txs[i - 1].dateObj) / (1000 * 60 * 60 * 24));
        }
        const avgDiff = diffs.reduce((s, d) => s + d, 0) / diffs.length;
        if (avgDiff < 9) freq = 'Weekly';
        else if (avgDiff < 16) freq = 'Fortnightly';
        else if (avgDiff < 35) freq = 'Monthly';
        else if (avgDiff < 100) freq = 'Quarterly';
        else freq = 'Annual';
      }
      return { payee, txs, avgAmt, consistent, freq, category: txs[0].category || '' };
    })
    .sort((a, b) => b.txs.length - a.txs.length || b.avgAmt - a.avgAmt);
}

function annualCost(g) {
  const freq = { Weekly: 52, Fortnightly: 26, Monthly: 12, Quarterly: 4, Annual: 1 };
  return freq[g.freq] ? g.avgAmt * freq[g.freq] : null;
}

function renderRecurring() {
  const wrap = document.getElementById('recurringList');
  if (!recurringGroups.length) {
    wrap.innerHTML = '<div style="color:var(--text4);font-size:13px;padding:1rem 0;">No data yet — upload transactions to detect recurring payments.</div>';
    return;
  }
  const freqFilter = document.getElementById('recFreqFilter')?.value || '';
  const filtered = freqFilter ? recurringGroups.filter(g => g.freq === freqFilter) : recurringGroups;
  if (!filtered.length) {
    wrap.innerHTML = '<div style="color:var(--text4);font-size:13px;padding:1rem 0;">No recurring transactions match this filter.</div>';
    return;
  }
  const totalAnnual = filtered.reduce((s, g) => { const ac = annualCost(g); return ac ? s + ac : s; }, 0);
  wrap.innerHTML = `<div style="font-size:12px;color:var(--text3);margin-bottom:.75rem;padding:8px 12px;background:var(--info-bg);border-radius:8px;">
${filtered.length} recurring payment${filtered.length !== 1 ? 's' : ''} detected${totalAnnual ? ` · estimated <strong>${fmt(totalAnnual)}/year</strong>` : ''}
  </div>`+ filtered.slice(0, 50).map(g => {
    const ac = annualCost(g);
    return `<div class="rec-item">
  <span class="rec-badge">${g.freq}</span>
  <span class="rec-payee" title="${esc(g.txs[g.txs.length - 1].combined || g.payee)}">${esc(g.txs[g.txs.length - 1].combined || g.payee)}</span>
  <div style="display:flex;flex-direction:column;align-items:flex-end;gap:2px;flex-shrink:0;">
    <span class="rec-meta">${g.txs.length}× · ~${fmt(g.avgAmt)}</span>
    ${ac ? `<span style="font-size:11px;color:var(--text3)">${fmt(ac)}/yr</span>` : ''}
  </div>
  ${g.category ? `<span style="font-size:11px;padding:2px 7px;border-radius:99px;background:${getCatColor(g.category)}22;color:${getCatColor(g.category)};white-space:nowrap;">${g.category}</span>` : ''}
</div>`;
  }).join('');
}

document.getElementById('detectRecurringBtn').onclick = () => { detectRecurring(); renderRecurring(); };
document.getElementById('recFreqFilter')?.addEventListener('change', renderRecurring);

// ═══════════════════════════════════════════════════════
// GLOBAL SEARCH
// ═══════════════════════════════════════════════════════
function populateGsAcctFilter() {
  const sel = document.getElementById('gsAcctFilter'); if (!sel) return;
  sel.innerHTML = '<option value="">All accounts</option>' + ACCOUNTS.map(a => `<option value="${a.id}">${a.label}</option>`).join('');
}

function runGlobalSearch() {
  const q = (document.getElementById('globalSearch')?.value || '').trim().toLowerCase();
  const typeF = document.getElementById('gsTypeFilter')?.value || '';
  const acctF = document.getElementById('gsAcctFilter')?.value || '';
  const wrap = document.getElementById('globalSearchResults');
  const countEl = document.getElementById('gsResultCount');
  if (!q) { if (wrap) wrap.innerHTML = ''; if (countEl) countEl.textContent = ''; return; }
  const results = allTx.filter(t => {
    if (typeF && t.type !== typeF) return false;
    if (acctF && t.account !== acctF) return false;
    const hay = (t.combined + t.date + (t.category || '') + String(Math.abs(t.amount))).toLowerCase();
    return hay.includes(q);
  });
  if (countEl) countEl.textContent = results.length ? `${results.length} result${results.length !== 1 ? 's' : ''}` : ' ';
  if (!wrap) return;
  if (!results.length) { wrap.innerHTML = '<div style="color:var(--text4);font-size:13px;padding:.75rem 0;">No results found.</div>'; return; }
  const acctColor = id => (ACCOUNTS.find(a => a.id === id) || { color: '#aaa' }).color;
  wrap.innerHTML = results.slice(0, 50).map(t => `
<div class="gs-result">
  <span class="gs-date">${t.date || '—'}</span>
  <span class="acct-dot" style="background:${acctColor(t.account)}" title="${esc(acctLabel(t.account))}"></span>
  <span class="gs-payee" title="${esc(t.combined)}">${esc(t.combined) || '—'}</span>
  ${t.category ? `<span class="gs-cat" style="background:${getCatColor(t.category)}22;color:${getCatColor(t.category)}">${esc(t.category)}</span>` : ''}
  <span class="gs-amt ${t.type === 'income' ? 'amount-inc' : t.type === 'expense' ? 'amount-exp' : ''}">${t.type === 'income' ? '+' : t.type === 'expense' ? '-' : ''}${fmt(t.amount)}</span>
</div>`).join('');
}

document.getElementById('globalSearch')?.addEventListener('input', runGlobalSearch);
document.getElementById('gsTypeFilter')?.addEventListener('change', runGlobalSearch);
document.getElementById('gsAcctFilter')?.addEventListener('change', runGlobalSearch);

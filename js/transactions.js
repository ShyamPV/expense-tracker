// ═══════════════════════════════════════════════════════
// TRANSACTIONS PAGE
// ═══════════════════════════════════════════════════════
function buildTxTable() {
  let src = allTx.filter(t => txAcctFilter.has(t.account));
  if (txTab === 'income') src = src.filter(t => t.type === 'income');
  if (txTab === 'expense') src = src.filter(t => t.type === 'expense');
  if (txTab === 'transfer') src = src.filter(t => t.type === 'transfer');
  if (txTab === 'unset') src = src.filter(t => t.type !== 'transfer' && !t.category);
  if (txCatFilterVal) src = src.filter(t => t.category === txCatFilterVal);
  if (txSearch) src = src.filter(t => (t.combined + t.date + t.category).toLowerCase().includes(txSearch));

  document.getElementById('txTotalCount').textContent = `${src.length} transaction${src.length !== 1 ? 's' : ''}`;
  const total = src.length, pages = Math.ceil(total / PER_PAGE) || 1;
  if (txPage > pages) txPage = 1;
  const slice = src.slice((txPage - 1) * PER_PAGE, txPage * PER_PAGE);
  const catOpts = buildCatOpts(); // acct colours resolved dynamically via ACCOUNTS

  document.getElementById('txBody').innerHTML = slice.length
    ? slice.map(t => `<tr class="${!t.category && t.type !== 'transfer' ? 'unset-highlight' : ''}">
    <td style="color:var(--text3);font-size:12px">${fmtDate(t)}</td>
    <td class="tx-col-acct"><span class="acct-dot" style="background:${acctColor(t.account)}"></span>${esc(acctLabel(t.account))}</td>
    <td title="${esc(t.combined)}">${esc(t.combined) || '—'}</td>
    <td class="tx-col-type"><span class="badge badge-${t.type === 'transfer' ? 'transfer' : t.type === 'income' ? 'income' : 'expense'}">${t.type === 'transfer' ? 'Transfer' : t.type === 'income' ? 'Income' : 'Expense'}</span></td>
    <td><select class="cat-sel" data-id="${t.id}" ${t.type === 'transfer' ? 'disabled' : ''}>${catOpts}</select></td>
    <td style="text-align:right" class="${t.type === 'income' ? 'amount-inc' : t.type === 'expense' ? 'amount-exp' : ''}">${t.type === 'income' ? '+' : t.type === 'expense' ? '-' : ''}${fmt(t.amount)}</td>
    <td style="text-align:center"><button class="del-tx-btn" data-id="${t.id}" title="Delete transaction" aria-label="Delete transaction">✕</button></td>
  </tr>`).join('')
    : `<tr><td colspan="7" style="text-align:center;padding:2rem;color:var(--text4);font-size:13px">No transactions found</td></tr>`;

  // set values + listeners
  document.querySelectorAll('.cat-sel').forEach(sel => {
    const t = txById.get(sel.dataset.id);
    if (t) sel.value = t.category || '';
    if (t?.manual) sel.title = 'Chosen by you — rules will not change it';
    sel.onchange = () => assignCategory(sel.dataset.id, sel.value);
  });

  // delete listeners
  document.querySelectorAll('.del-tx-btn').forEach(btn => btn.onclick = () => deleteTx(btn.dataset.id));

  // update cat filter dropdown
  const cats = [...new Set(allTx.filter(t => t.category && t.type !== 'transfer').map(t => t.category))].sort();
  const cf = document.getElementById('txCatFilter');
  const prev = cf.value;
  cf.innerHTML = '<option value="">All categories</option>' + cats.map(c => `<option value="${esc(c)}"${c === prev ? ' selected' : ''}>${esc(c)}</option>`).join('');

  const pg = document.getElementById('pagination');
  if (pages <= 1) { pg.innerHTML = ''; return; }
  pg.innerHTML = `<span>${(txPage - 1) * PER_PAGE + 1}–${Math.min(txPage * PER_PAGE, total)} of ${total}</span>
<button class="pg-btn"${txPage <= 1 ? ' disabled' : ''} id="pgP">‹ Prev</button>
<button class="pg-btn"${txPage >= pages ? ' disabled' : ''} id="pgN">Next ›</button>`;
  document.getElementById('pgP').onclick = () => { txPage--; buildTxTable(); };
  document.getElementById('pgN').onclick = () => { txPage++; buildTxTable(); };
}

// The user picked a category by hand. The transaction is marked manual (rules never change it),
// other transactions from the same payee follow along, and a rule keyword is remembered for future imports.
// (allTx holds the same objects as savedTxMap, so updating them updates what gets saved.)
function assignCategory(id, catName) {
  const t = txById.get(id); if (!t) return;
  const kw = ruleKeywordFor(t);
  t.category = catName;
  t.manual = !!catName;
  let followed = 0;
  if (catName && kw) {
    allTx.forEach(x => {
      if (x !== t && x.type !== 'transfer' && !x.manual && x.category !== catName && ruleKeywordFor(x) === kw) { x.category = catName; followed++; }
    });
    // keep the keyword in exactly one rule, so an older rule for another category can't win
    rules.forEach(r => { if (r.category !== catName) r.keywords = r.keywords.filter(k => k !== kw); });
    rules = rules.filter(r => r.keywords.length);
    let rule = rules.find(r => r.category === catName);
    if (!rule) { rule = { keywords: [], category: catName }; rules.push(rule); }
    if (!rule.keywords.includes(kw)) rule.keywords.push(kw);
    // if a broader keyword in an earlier rule would still catch this payee, give this rule priority
    if (applyCategoryRules({ combined: t.combined }) !== catName) rules.unshift(rules.splice(rules.indexOf(rule), 1)[0]);
  }
  saveState();
  buildTxTable();
  buildDashCatChips();
  if (followed) toast(`Also moved ${followed} other matching transaction${followed !== 1 ? 's' : ''} to ${catName}.`);
}

function deleteTx(id) {
  const t = txById.get(id);
  if (!t) return;
  const key = t.fp && savedTxMap[t.fp] === t ? t.fp : Object.keys(savedTxMap).find(k => savedTxMap[k] === t);
  if (!key) return;
  delete savedTxMap[key];
  const refresh = () => { rebuildAllTx(); saveState(); updateSavedTxInfo(); buildTxTable(); renderUploadSlots(); };
  refresh();
  const label = t.payee || t.combined || 'transaction';
  toast(`Deleted "${label}" (${fmtDate(t)}, ${fmt(t.amount)}).`, {
    action: { label: 'Undo', fn: () => { savedTxMap[key] = t; refresh(); toast('Transaction restored.'); } },
  });
}

document.querySelectorAll('.tx-tab').forEach(btn => btn.onclick = () => {
  document.querySelectorAll('.tx-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active'); txTab = btn.dataset.tab; txPage = 1; buildTxTable();
});
document.getElementById('txSearch').oninput = e => { txSearch = e.target.value.toLowerCase(); txPage = 1; buildTxTable(); };
document.getElementById('txCatFilter').onchange = e => { txCatFilterVal = e.target.value; txPage = 1; buildTxTable(); };

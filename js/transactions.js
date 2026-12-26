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
  const catOpts = buildCatOpts() + (hasCategoryNamed(XFER_CATEGORY) ? '' : `<option value="${XFER_CATEGORY}">${XFER_CATEGORY} (between my accounts)</option>`); // acct colours resolved dynamically via ACCOUNTS

  document.getElementById('txBody').innerHTML = slice.length
    ? slice.map(t => `<tr class="${!t.category && t.type !== 'transfer' ? 'unset-highlight' : ''}">
    <td style="color:var(--text3);font-size:12px">${fmtDate(t)}</td>
    <td class="tx-col-acct"><span class="acct-dot" style="background:${acctColor(t.account)}"></span>${esc(acctLabel(t.account))}</td>
    <td title="${esc(t.combined)}">${isNewTx(t) ? '<span class="new-dot" title="New since your last visit"><span class="sr-only">New: </span></span>' : ''}${esc(t.combined) || '—'}</td>
    <td class="tx-col-type"><span class="badge badge-${t.type === 'transfer' ? 'transfer' : t.type === 'income' ? 'income' : 'expense'}">${t.type === 'transfer' ? 'Transfer' : t.type === 'income' ? 'Income' : 'Expense'}</span></td>
    <td><select class="cat-sel" data-id="${t.id}" ${t.type === 'transfer' ? 'disabled' : ''}>${catOpts}</select></td>
    <td style="text-align:right" class="${t.type === 'income' ? 'amount-inc' : t.type === 'expense' ? 'amount-exp' : ''}">${t.type === 'income' ? '+' : t.type === 'expense' ? '-' : ''}${fmt(t.amount)}</td>
    <td style="text-align:center"><button class="del-tx-btn" data-id="${t.id}" title="Delete transaction" aria-label="Delete transaction">${icon('x', { size: 14 })}</button></td>
  </tr>`).join('')
    : `<tr><td colspan="7" style="text-align:center;padding:2rem;color:var(--text4);font-size:13px">No transactions found</td></tr>`;

  // set values + listeners
  document.querySelectorAll('.cat-sel').forEach(sel => {
    const t = txById.get(sel.dataset.id);
    if (t) sel.value = t.category || '';
    if (t?.type === 'transfer') sel.title = 'Matches a transfer keyword — remove the keyword on the Import page to change this';
    else if (t?.manual) sel.title = 'Chosen by you — rules will not change it';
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
<button class="pg-btn"${txPage <= 1 ? ' disabled' : ''} id="pgP">${icon('chevron-left', { size: 15 })} Prev</button>
<button class="pg-btn"${txPage >= pages ? ' disabled' : ''} id="pgN">Next ${icon('chevron-right', { size: 15 })}</button>`;
  document.getElementById('pgP').onclick = () => { txPage--; buildTxTable(); };
  document.getElementById('pgN').onclick = () => { txPage++; buildTxTable(); };
}

// The user picked a category by hand. The transaction is marked manual (rules never change it) and its
// FULL description is saved as a rule keyword, so only transactions with exactly the same description
// follow it — "PMT TO FC ... LAWYER" and "PMT TO FC ... POWER" can live in different categories.
// (allTx holds the same objects as savedTxMap, so updating them updates what gets saved.)
function assignCategory(id, catName) {
  const t = txById.get(id); if (!t) return;
  if (catName === XFER_CATEGORY) { markAsTransfer(t); return; }
  t.category = catName;
  t.manual = !!catName;
  let followed = 0;
  if (catName) {
    const kw = exactKeywordFor(t);
    if (kw) setRuleKeyword(kw, catName);
    allTx.forEach(x => {
      if (x === t || x.manual || x.type === 'transfer') return;
      if (exactKeywordFor(x) === kw && x.category !== catName) { x.category = catName; followed++; }
    });
  }
  saveState();
  buildTxTable();
  buildDashCatChips();
  if (followed) toast(`Also moved ${followed} other transaction${followed !== 1 ? 's' : ''} with exactly the same description to ${catName}.`);
}

// The user picked "Transfer": save the full description as a transfer keyword, so every transaction
// containing it — already saved or imported later — becomes a transfer (see isXfer / rebuildAllTx).
function markAsTransfer(t) {
  const kw = exactKeywordFor(t);
  if (!kw || /^row-\d+$/.test(kw)) { // import's placeholder for rows with no payee or memo
    buildTxTable();
    toast("This transaction has no description, so it can't be used as a transfer keyword.", { type: 'error' });
    return;
  }
  const before = allTx.filter(x => x.type !== 'transfer').map(x => ({ x, category: x.category, manual: x.manual }));
  const refresh = () => { rebuildAllTx(); saveState(); renderXferTags(); renderUploadSlots(); buildTxTable(); };
  xferKeywords.push(kw);
  rebuildAllTx();
  const changed = before.filter(b => b.x.type === 'transfer');
  changed.forEach(b => { b.x.manual = false; });
  refresh();
  const others = changed.length - 1;
  toast(`Added "${kw}" to your transfer keywords.` + (others ? ` ${others} other matching transaction${others !== 1 ? 's' : ''} also marked as ${others !== 1 ? 'transfers' : 'a transfer'}.` : ''), {
    type: 'success',
    action: { label: 'Undo', fn: () => {
      xferKeywords = xferKeywords.filter(k => k !== kw);
      changed.forEach(b => { b.x.category = b.category; b.x.manual = b.manual; });
      refresh();
      toast('Transfer keyword removed.');
    } },
  });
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

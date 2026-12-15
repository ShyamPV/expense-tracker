// ═══════════════════════════════════════════════════════
// UPLOAD SLOTS
// ═══════════════════════════════════════════════════════
const IMPORT_ACCEPT = '.csv,.txt,.xls,.xlsx,.xlsm,.ods';

function renderUploadSlots() {
  const grid = document.getElementById('uploadGrid');
  grid.innerHTML = ACCOUNTS.map(a => {
    const txCount = (accountData[a.id] || []).length;
    const loaded = txCount > 0;
    return `<div class="upload-slot${loaded ? ' loaded' : ''}" id="slot-${esc(a.id)}" data-acct="${esc(a.id)}" style="--acct:${esc(a.color)}" tabindex="0" role="button" aria-label="Import a file into ${esc(a.label)}">
  <button class="slot-edit" data-acct="${esc(a.id)}" title="Edit account" aria-label="Edit account">${icon('pencil', { size: 14 })}</button>
  <span class="slot-badge" aria-hidden="true">${icon(loaded ? 'circle-check' : 'import', { size: 20, stroke: 2 })}</span>
  <div class="slot-name">${esc(a.label)}</div>
  <div class="slot-desc">${esc(a.desc || '')}</div>
  ${loaded
        ? `<div class="slot-file">${txCount} transaction${txCount !== 1 ? 's' : ''}</div>
       <button class="slot-clear" data-acct="${esc(a.id)}" title="Clear transactions">Clear</button>`
        : `<div class="slot-hint">Click or drop a CSV or Excel file</div>`}
</div>`;
  }).join('');

  grid.querySelectorAll('.upload-slot').forEach(slot => {
    slot.onclick = e => {
      if (e.target.closest('.slot-clear') || e.target.closest('.slot-edit')) return;
      triggerUpload(slot.dataset.acct);
    };
    slot.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === slot) { e.preventDefault(); triggerUpload(slot.dataset.acct); } };
    slot.ondragover = e => { e.preventDefault(); slot.classList.add('drag'); };
    slot.ondragleave = () => slot.classList.remove('drag');
    slot.ondrop = e => { e.preventDefault(); slot.classList.remove('drag'); handleFile(e.dataTransfer.files[0], slot.dataset.acct); };
  });
  grid.querySelectorAll('.slot-clear').forEach(btn => btn.onclick = async e => {
    e.stopPropagation();
    const acct = btn.dataset.acct;
    const n = (accountData[acct] || []).length;
    if (!await confirmDialog({ title: `Clear ${acctLabel(acct)}?`, message: `${n} imported transactions will be removed from this account. This cannot be undone.`, confirmLabel: 'Clear transactions', danger: true })) return;
    (accountData[acct] || []).forEach(t => { if (t.fp) delete savedTxMap[t.fp]; });
    accountData[acct] = [];
    saveState(); rebuildAllTx(); renderUploadSlots(); updateSavedTxInfo();
    toast(`Cleared ${n} transactions from ${acctLabel(acct)}.`);
  });
  grid.querySelectorAll('.slot-edit').forEach(btn => btn.onclick = e => {
    e.stopPropagation();
    showAcctModal(btn.dataset.acct);
  });
}

function acctOf(id) { return ACCOUNTS.find(a => a.id === id); }
function acctLabel(id) { return acctOf(id)?.label || id; }
function acctColor(id) { return acctOf(id)?.color || '#aaa'; }

// ── Account add/edit modal ───────────────────────────────────────────────────
const ACCT_COLORS = ['#007AFF', '#34C759', '#FF9500', '#FF3B30', '#5856D6', '#FF2D55', '#00C7BE', '#AF52DE', '#30B0C7', '#8E8E93'];

function showAcctModal(editId) {
  const existing = editId ? acctOf(editId) : null;
  const hasData = !!(editId && (accountData[editId] || []).length);
  let pickedColor = existing ? existing.color : ACCT_COLORS[0];
  const m = openModal(`
  <h3>${existing ? 'Edit account' : 'Add account'}</h3>
  <div style="display:flex;flex-direction:column;gap:12px;margin:1rem 0 1.25rem;">
    <label class="form-label">Account name *<input id="acctNameInp" class="modal-input" type="text" value="${esc(existing?.label || '')}" placeholder="e.g. Cheque"></label>
    <label class="form-label">Description<input id="acctDescInp" class="modal-input" type="text" value="${esc(existing?.desc || '')}" placeholder="e.g. Personal expenses"></label>
    <div class="form-label">Colour
      <div class="acct-color-pick">
        ${ACCT_COLORS.map(c => `<span class="acct-color-swatch${c === pickedColor ? ' selected' : ''}" style="background:${c}" data-c="${c}" role="button" tabindex="0" aria-label="Colour ${c}"></span>`).join('')}
      </div>
    </div>
  </div>
  <div class="modal-error" hidden></div>
  <div style="display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap;">
    <div>${existing ? `<button data-act="delete" class="btn btn-danger btn-sm"${hasData ? ' disabled title="Clear this account\'s transactions before deleting it"' : ''}>Delete account</button>` : ''}</div>
    <div style="display:flex;gap:8px;">
      <button data-act="cancel" class="btn">Cancel</button>
      <button data-act="save" class="btn btn-primary">${existing ? 'Save changes' : 'Add account'}</button>
    </div>
  </div>`, { onKey: e => { if (e.key === 'Escape') m.close(); } });
  const $ = s => m.card.querySelector(s);

  m.card.querySelectorAll('.acct-color-swatch').forEach(s => s.onclick = s.onkeydown = ev => {
    if (ev.type === 'keydown' && ev.key !== 'Enter' && ev.key !== ' ') return;
    pickedColor = s.dataset.c;
    m.card.querySelectorAll('.acct-color-swatch').forEach(x => x.classList.toggle('selected', x.dataset.c === pickedColor));
  });
  $('[data-act=cancel]').onclick = m.close;

  const delBtn = $('[data-act=delete]');
  if (delBtn && !hasData) delBtn.onclick = async () => {
    if (!await confirmDialog({ title: `Delete account "${existing.label}"?`, confirmLabel: 'Delete account', danger: true })) return;
    ACCOUNTS.splice(ACCOUNTS.findIndex(a => a.id === editId), 1);
    delete accountData[editId];
    saveState(); initAccountData(); rebuildAllTx(); renderUploadSlots();
    renderDashAcctChips(); renderTxAcctChips();
    m.close();
  };

  $('[data-act=save]').onclick = () => {
    const label = $('#acctNameInp').value.trim();
    const desc = $('#acctDescInp').value.trim();
    const err = $('.modal-error');
    if (!label) { err.textContent = 'Account name is required.'; err.hidden = false; return; }
    if (ACCOUNTS.some(a => a.id !== editId && a.label.toLowerCase() === label.toLowerCase())) { err.textContent = 'An account with this name already exists.'; err.hidden = false; return; }
    if (existing) {
      existing.label = label; existing.desc = desc; existing.color = pickedColor;
    } else {
      const id = label.toLowerCase().replace(/[^a-z0-9]/g, '_') + '_' + Date.now();
      ACCOUNTS.push({ id, label, desc, color: pickedColor });
      accountData[id] = [];
      dashAcctFilter.add(id); txAcctFilter.add(id);
    }
    saveState(); renderUploadSlots(); renderDashAcctChips(); renderTxAcctChips();
    m.close();
  };
  $('#acctNameInp').focus();
  $('#acctNameInp').onkeydown = e => { if (e.key === 'Enter') $('[data-act=save]').click(); };
}

document.getElementById('addAcctBtn').onclick = () => showAcctModal(null);

function triggerUpload(acct) {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = IMPORT_ACCEPT;
  inp.onchange = e => handleFile(e.target.files[0], acct);
  inp.click();
}

// ═══════════════════════════════════════════════════════
// FILE HANDLING — CSV and Excel
// ═══════════════════════════════════════════════════════
async function handleFile(file, acct) {
  if (!file) return;
  const name = file.name.toLowerCase();
  if (!/\.(csv|txt|xlsx?|xlsm|ods)$/.test(name)) {
    toast('Please choose a CSV or Excel file (.csv, .xlsx or .xls).', { type: 'error' });
    return;
  }
  try {
    let wb;
    if (/\.(csv|txt)$/.test(name)) {
      // decode as UTF-8 ourselves; raw:true keeps every cell as text so "05/08/2026" isn't
      // re-interpreted as a US-style date — our own parser handles NZ day-first dates
      const text = (await file.text()).replace(/^﻿/, '');
      wb = XLSX.read(text, { type: 'string', raw: true });
    } else {
      // cellDates:false → date cells arrive as Excel serial numbers, converted without timezone drift
      wb = XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: 'array', cellDates: false });
    }
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true, blankrows: false });
    const { headers, records } = rowsToRecords(rows);
    if (!records.length) { toast('No transactions found in that file.', { type: 'error' }); return; }
    pendingImport = { acct, headers, records, date1904: !!wb.Workbook?.WBProps?.date1904, fileName: file.name };
    showMapModal();
  } catch (ex) { toast('Could not read that file: ' + ex.message, { type: 'error' }); }
}

// ═══════════════════════════════════════════════════════
// COLUMN MAP MODAL
// ═══════════════════════════════════════════════════════
const MAP_UI = [
  { key: 'date', label: 'Date *' },
  { key: 'payee', label: 'Payee / Merchant' },
  { key: 'memo', label: 'Memo / Details (optional)' },
  { key: 'amount', label: 'Amount (+ in, − out)' },
  { key: 'debit', label: 'Debit / money out (if no Amount)' },
  { key: 'credit', label: 'Credit / money in (if no Amount)' },
];

function showMapModal() {
  const { acct, headers, fileName, records } = pendingImport;
  const saved = acctOf(acct)?.mapping;
  const usable = saved && Object.values(saved).every(h => !h || headers.includes(h));
  const map = usable ? saved : guessMapping(headers);
  document.getElementById('mapModalTitle').textContent = `Import into ${acctLabel(acct)}`;
  document.getElementById('mapModalSub').textContent = `${fileName} · ${records.length} rows. ${usable ? 'Using the columns you chose last time for this account.' : 'Check the columns below match your file.'}`;
  document.getElementById('mapHint').textContent = `Columns found: ${headers.join(', ')}`;
  document.getElementById('mapColMap').innerHTML = MAP_UI.map(f => `
    <div class="col-map-item">
      <label for="mf_${f.key}">${f.label}</label>
      <select id="mf_${f.key}">
        <option value="">— not used —</option>
        ${headers.map(h => `<option value="${esc(h)}"${h === map[f.key] ? ' selected' : ''}>${esc(h)}</option>`).join('')}
      </select>
    </div>`).join('');
  document.querySelectorAll('#mapColMap select').forEach(s => s.onchange = renderMapPreview);
  document.getElementById('mapError').hidden = true;
  renderMapPreview();
  document.getElementById('mapModal').style.display = 'flex';
  document.getElementById('mf_date').focus();
}

function readMap() {
  const map = {};
  MAP_UI.forEach(f => { const v = document.getElementById('mf_' + f.key).value; if (v) map[f.key] = v; });
  if (map.amount) { delete map.debit; delete map.credit; }
  return map;
}

function renderMapPreview() {
  const map = readMap();
  const el = document.getElementById('mapPreview');
  if (!map.date || !(map.amount || map.debit || map.credit)) { el.innerHTML = '<div class="map-preview-note">Choose the Date column and either Amount or Debit/Credit to see a preview.</div>'; return; }
  const { items, skipped, badDates } = mapImportRows(pendingImport.records, map, pendingImport);
  const rows = items.slice(0, 5).map(it => `<tr>
      <td>${it.dateObj ? esc(fmtDate(it)) : `<span class="warn">${esc(it.dateStr || '?')}</span>`}</td>
      <td class="map-preview-desc">${esc(it.combined)}</td>
      <td style="text-align:right" class="${it.amount >= 0 ? 'amount-inc' : 'amount-exp'}">${it.amount >= 0 ? '+' : '-'}${fmt(it.amount)}</td></tr>`).join('');
  const notes = [`${items.length} transaction${items.length !== 1 ? 's' : ''} ready`];
  if (skipped) notes.push(`${skipped} row${skipped !== 1 ? 's' : ''} skipped (no amount or date)`);
  if (badDates) notes.push(`<span class="warn">${badDates} date${badDates !== 1 ? 's' : ''} not recognised</span>`);
  el.innerHTML = `<table class="map-preview-table"><thead><tr><th>Date</th><th>Description</th><th style="text-align:right">Amount</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="map-preview-note">${notes.join(' · ')}</div>`;
}

function closeMapModal() { document.getElementById('mapModal').style.display = 'none'; pendingImport = null; }
document.getElementById('mapCancelBtn').onclick = closeMapModal;
document.getElementById('mapModal').addEventListener('keydown', e => { if (e.key === 'Escape') closeMapModal(); });

document.getElementById('mapConfirmBtn').onclick = () => {
  const map = readMap();
  const err = document.getElementById('mapError');
  const problem = !map.date ? 'Choose the Date column.'
    : !(map.amount || map.debit || map.credit) ? 'Choose the Amount column, or the Debit and/or Credit columns.' : null;
  if (problem) { err.textContent = problem; err.hidden = false; return; }

  const { acct, records, date1904 } = pendingImport;
  const { items, skipped, badDates } = mapImportRows(records, map, { date1904 });
  const { added, dups } = importItems(acct, items);
  const a = acctOf(acct); if (a) a.mapping = map; // remember for next time

  closeMapModal();
  saveState();
  rebuildAllTx();
  renderUploadSlots();
  renderDashAcctChips();
  renderTxAcctChips();
  updateSavedTxInfo();
  const parts = [`Imported ${added} new transaction${added !== 1 ? 's' : ''} into ${acctLabel(acct)}.`];
  if (dups) parts.push(`${dups} already saved.`);
  if (skipped) parts.push(`${skipped} row${skipped !== 1 ? 's' : ''} skipped.`);
  if (badDates) parts.push(`${badDates} date${badDates !== 1 ? 's' : ''} not recognised.`);
  toast(parts.join(' '), { type: added ? 'success' : 'info', duration: 7000 });
};

// Add mapped rows to savedTxMap, skipping ones already saved. Returns { added, dups }.
function importItems(acct, items) {
  assignFingerprints(acct, items);
  const stamp = Date.now();
  let added = 0, dups = 0;
  items.forEach((it, i) => {
    const existing = savedTxMap[it.fp];
    if (existing) {
      if (it.dateObj) existing.date = it.date; // repairs dates older versions couldn't read
      dups++;
      return;
    }
    const tx = {
      id: `${acct}-${stamp}-${i}`, account: acct, date: it.date, dateObj: it.dateObj,
      payee: it.payee, memo: it.memo, combined: it.combined, amount: it.amount, fp: it.fp,
      type: isXfer(it.combined) ? 'transfer' : it.amount >= 0 ? 'income' : 'expense',
      category: '',
    };
    tx.category = tx.type === 'transfer' ? 'Transfer' : applyCategoryRules(tx);
    savedTxMap[it.fp] = tx;
    added++;
  });
  return { added, dups };
}

// ═══════════════════════════════════════════════════════
// TRANSFER DETECTION
// ═══════════════════════════════════════════════════════
function isXfer(text) {
  if (!text) return false;
  const t = String(text).toLowerCase();
  return xferKeywords.some(k => k && t.includes(k.toLowerCase()));
}

function renderXferTags() {
  const wrap = document.getElementById('xferTagsWrap');
  wrap.innerHTML = xferKeywords.map((k, i) => `<span class="kw-tag">${esc(k)}<button data-i="${i}" aria-label="Remove ${esc(k)}">${icon('x', { size: 13 })}</button></span>`).join('');
  wrap.querySelectorAll('button').forEach(btn => btn.onclick = () => {
    xferKeywords.splice(+btn.dataset.i, 1); saveState(); renderXferTags(); rebuildAllTx(); renderUploadSlots();
  });
}
document.getElementById('xferAddBtn').onclick = () => {
  const v = document.getElementById('xferInput').value.trim();
  if (!v) return;
  if (!xferKeywords.some(k => k.toLowerCase() === v.toLowerCase())) xferKeywords.push(v);
  document.getElementById('xferInput').value = '';
  saveState(); renderXferTags(); rebuildAllTx(); renderUploadSlots();
};
document.getElementById('xferInput').onkeydown = e => { if (e.key === 'Enter') document.getElementById('xferAddBtn').click(); };

// ═══════════════════════════════════════════════════════
// SAMPLE DATA
// ═══════════════════════════════════════════════════════
const SAMPLES = {
  cheque: `Date,Payee,Memo,Amount
2024-01-26,Employer Ltd,Salary January,4500
2024-01-27,Transfer to Savings,Auto transfer,-4000
2024-01-28,BP Fuel,Petrol fill,-85
2024-02-01,Netflix,Monthly sub,-18
2024-02-03,AA Insurance,Car insurance,-120
2024-02-08,Z Energy,Fuel,-90
2024-02-10,Spotify,Music sub,-12
2024-02-25,Employer Ltd,Salary February,4500
2024-02-26,Transfer to Savings,Auto transfer,-4000
2024-03-01,AMI Insurance,Home insurance,-95
2024-03-05,BP Fuel,Petrol,-82
2024-03-07,Adobe,Creative Cloud,-55
2024-03-25,Employer Ltd,Salary March,4500
2024-03-26,Transfer to Savings,Auto transfer,-4000`,
  joint: `Date,Payee,Memo,Amount
2024-01-28,Countdown,Weekly groceries,-185
2024-02-08,Watercare,Water bill,-65
2024-02-01,Genesis Energy,Power bill,-140
2024-02-04,Countdown,Weekly groceries,-195
2024-02-11,Countdown,Weekly groceries,-172
2024-02-18,Countdown,Weekly groceries,-168
2024-02-22,Vector,Gas bill,-88
2024-02-25,Countdown,Weekly groceries,-190
2024-03-04,Countdown,Weekly groceries,-185
2024-03-08,Watercare,Water bill,-60
2024-03-01,Genesis Energy,Power bill,-155
2024-03-18,Countdown,Weekly groceries,-178`,
  savings: `Date,Payee,Memo,Amount
2024-01-27,Transfer from Cheque,Auto transfer,4000
2024-01-28,Transfer to Joint,Weekly allowance,-600
2024-01-28,Transfer to Cheque,Weekly allowance,-400
2024-02-26,Transfer from Cheque,Auto transfer,4000
2024-02-27,Transfer to Joint,Weekly allowance,-600
2024-02-27,Transfer to Cheque,Weekly allowance,-400
2024-03-26,Transfer from Cheque,Auto transfer,4000
2024-03-27,Transfer to Joint,Weekly allowance,-600
2024-03-27,Transfer to Cheque,Weekly allowance,-400
2024-03-31,Interest,Savings interest,28`
};

// Categories for the sample payees, so the sample overview shows a real breakdown.
// Only applied to sample rows just added, and only when that category still exists. No rules are created.
const SAMPLE_CATS = {
  'Employer Ltd': 'Salary', 'Interest': 'Interest', 'BP Fuel': 'Fuel', 'Z Energy': 'Fuel', 'Netflix': 'Streaming',
  'Spotify': 'Streaming', 'AA Insurance': 'Car Insurance', 'AMI Insurance': 'Home Insurance', 'Adobe': 'Software',
  'Countdown': 'Groceries', 'Watercare': 'Water', 'Genesis Energy': 'Power', 'Vector': 'Gas',
};

document.getElementById('loadSampleBtn').onclick = () => {
  let added = 0;
  const before = new Set(Object.keys(savedTxMap));
  const known = new Set(categories.flatMap(c => [c.name, ...(c.subs || [])]));
  Object.entries(SAMPLES).forEach(([acct, csv]) => {
    if (!acctOf(acct)) { ACCOUNTS.push(structuredClone(DEFAULT_ACCOUNTS.find(a => a.id === acct))); dashAcctFilter.add(acct); txAcctFilter.add(acct); }
    const { headers, records } = rowsToRecords(csv.trim().split(/\r?\n/).map(l => l.split(',')));
    added += importItems(acct, mapImportRows(records, guessMapping(headers)).items).added;
  });
  Object.entries(savedTxMap).forEach(([fp, t]) => {
    const cat = SAMPLE_CATS[t.payee];
    if (!before.has(fp) && !t.category && cat && known.has(cat)) t.category = cat;
  });
  saveState(); rebuildAllTx(); renderUploadSlots(); renderDashAcctChips(); renderTxAcctChips(); updateSavedTxInfo();
  toast(added ? `Loaded ${added} sample transactions.` : 'Sample data is already loaded.');
};

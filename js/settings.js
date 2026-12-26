// ═══════════════════════════════════════════════════════
// SETTINGS — encrypted backup export / import, clear, reset
// ═══════════════════════════════════════════════════════
document.getElementById('exportSettingsBtn').onclick = async () => {
  const pwd = await promptDialog({
    title: 'Set backup password', type: 'password', confirmLabel: 'Next',
    message: 'This password encrypts your backup file. You will need it to import — there is no way to recover it.',
    validate: v => v.length < 8 ? 'Use at least 8 characters.' : null,
  });
  if (!pwd) return;
  const again = await promptDialog({
    title: 'Confirm password', type: 'password', confirmLabel: 'Export',
    message: 'Type the same password again.',
    validate: v => v !== pwd ? "Passwords don't match." : null,
  });
  if (!again) return;
  const payload = JSON.stringify({ accounts: ACCOUNTS, categories, rules, xferKeywords, savedTxMap, budgets });
  try {
    const encrypted = await encryptData(payload, pwd);
    // wrap in a thin JSON envelope so the file is clearly identifiable
    const envelope = JSON.stringify({ bt_encrypted: true, v: 2, data: encrypted }, null, 2);
    const url = URL.createObjectURL(new Blob([envelope], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'budget-tracker-backup.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    toast('Encrypted backup downloaded.', { type: 'success' });
  } catch (ex) { toast('Encryption failed: ' + ex.message, { type: 'error' }); }
};

document.getElementById('importSettingsBtn').onclick = () => document.getElementById('importSettingsFile').click();
document.getElementById('importSettingsFile').onchange = async e => {
  const file = e.target.files[0]; if (!file) return;
  e.target.value = '';
  const text = await file.text();
  let envelope;
  try { envelope = JSON.parse(text); } catch { toast('That file is not a valid backup (not JSON).', { type: 'error' }); return; }

  let jsonStr;
  if (envelope.bt_encrypted) {
    let wrong = false;
    for (; ;) {
      const pwd = await promptDialog({
        title: 'Enter backup password', type: 'password', confirmLabel: 'Import',
        message: wrong ? 'That password did not work — try again.' : 'Enter the password used when this backup was exported.',
      });
      if (!pwd) return;
      try { jsonStr = await decryptData(envelope.data, pwd); break; }
      catch (ex) { wrong = true; }
    }
  } else {
    jsonStr = text; // legacy unencrypted file
  }

  try {
    const d = JSON.parse(jsonStr);
    const before = Object.keys(savedTxMap).length;
    if (d.accounts) ACCOUNTS = d.accounts;
    if (d.budgets) budgets = d.budgets;
    if (d.categories) categories = d.categories;
    if (d.rules) rules = d.rules;
    if (d.xferKeywords) xferKeywords = d.xferKeywords;
    if (d.savedTxMap) {
      // merge — don't overwrite existing category assignments
      Object.entries(d.savedTxMap).forEach(([fp, tx]) => {
        if (!savedTxMap[fp]) savedTxMap[fp] = tx;
        else if (!savedTxMap[fp].category && tx.category) { savedTxMap[fp].category = tx.category; savedTxMap[fp].manual = tx.manual; }
      });
    }
    initAccountData();
    saveState();
    rebuildAllTx();
    renderAll();
    renderDashAcctChips();
    renderTxAcctChips();
    updateSavedTxInfo();
    const n = Object.keys(savedTxMap).length;
    toast(`Backup imported — ${n - before} new transaction${n - before !== 1 ? 's' : ''}, ${n} in total.`, { type: 'success' });
  } catch (ex) { toast('Failed to read backup data: ' + ex.message, { type: 'error' }); }
};

document.getElementById('clearSavedTxBtn').onclick = async () => {
  const n = Object.keys(savedTxMap).length;
  if (!await confirmDialog({ title: 'Clear all saved transactions?', message: `${n} transactions will be removed from this browser. Categories, rules and budgets are kept.\nThis cannot be undone — export a backup first if unsure.`, confirmLabel: 'Clear transactions', danger: true })) return;
  savedTxMap = {};
  saveState(); rebuildAllTx(); renderUploadSlots(); updateSavedTxInfo();
  toast('All saved transactions cleared.');
};

document.getElementById('resetAllBtn').onclick = async () => {
  if (!await confirmDialog({ title: 'Reset all data?', message: 'This removes every account, category, rule, budget and transaction from this browser.\nThis cannot be undone — export a backup first if unsure.', confirmLabel: 'Reset everything', danger: true })) return;
  try { await Store.clear(); } catch (e) { console.warn('Clear failed', e); }
  applyState({});
  dashCatFilter.clear(); dashMainFilter.clear();
  saveState(); rebuildAllTx(); renderAll();
  renderDashAcctChips(); renderTxAcctChips(); updateSavedTxInfo();
  toast('All data has been reset.');
};

function updateSavedTxInfo() {
  const n = Object.keys(savedTxMap).length;
  document.getElementById('savedTxInfo').textContent =
    `${n} transaction${n !== 1 ? 's' : ''} saved across all accounts. New imports are deduplicated against this list.`;
  const si = document.getElementById('storageInfo');
  if (si) storageSummary().then(t => { si.textContent = t; });
}

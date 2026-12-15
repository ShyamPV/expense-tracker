// ═══════════════════════════════════════════════════════
// NAV
// ═══════════════════════════════════════════════════════
document.querySelectorAll('.nav-btn').forEach(btn => btn.onclick = () => {
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('page-' + btn.dataset.page).classList.add('active');
  if (btn.dataset.page === 'dashboard') refreshDashboard();
  if (btn.dataset.page === 'insights') refreshInsights();
  if (btn.dataset.page === 'budgets') { renderBudgetCatSel(); buildBudgetPeriodList(); renderBudgetPeriodNav(); renderBudgetList(); buildBudgetChart(); buildBudgetInsights(); buildBudgetTxCard(); }
  if (btn.dataset.page === 'recurring') { detectRecurring(); renderRecurring(); populateGsAcctFilter(); }
  if (btn.dataset.page === 'transactions') { renderTxAcctChips(); buildTxTable(); }
  if (btn.dataset.page === 'categories') { renderCatTags(); renderRules(); renderCatSelects(); }
  if (btn.dataset.page === 'settings') { updateSavedTxInfo(); }
});
document.getElementById('goToDash').onclick = () => {
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.page === 'dashboard'));
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-dashboard').classList.add('active');
  refreshDashboard();
};

// ═══════════════════════════════════════════════════════
// INIT
// ═══════════════════════════════════════════════════════
function renderAll() {
  renderUploadSlots(); renderXferTags(); renderColorPicker(); renderCatTags(); renderCatSelects(); renderRules();
}

(async function init() {
  try {
    await loadState(); // IndexedDB is asynchronous
  } catch (e) {
    console.warn('Startup load failed', e);
    showBanner('Saved data could not be loaded: ' + e.message);
    applyState({});
  }
  rebuildAllTx();  // populate allTx + accountData from savedTxMap on every page load
  // One-time repair (v3): earlier versions saved shortened keywords such as "pmt to fc" that sent
  // unrelated payments to one category. Make the rules match the hand-picked categories.
  if (!localStorage.getItem('bt_rules_v3')) {
    try {
      const fix = repairRules();
      localStorage.setItem('bt_rules_v3', '1');
      if (fix.added || fix.removed.length) {
        saveState();
        toast(`Rules updated to match the categories you picked by hand`
          + (fix.removed.length ? ` (removed too-broad: ${fix.removed.map(k => `"${k}"`).join(', ')})` : '')
          + '. Use "Re-apply rules" to re-check other transactions.',
          { duration: 15000, action: { label: 'Re-apply rules', fn: () => { document.querySelector('.nav-btn[data-page="categories"]').click(); document.getElementById('reapplyRulesBtn').click(); } } });
      }
    } catch (e) { console.warn('Rule repair failed', e); }
  }
  renderAll();
  renderDashAcctChips();
  renderTxAcctChips();
  updateSavedTxInfo();
  window.__btReady = true; // used by tests/smoke.mjs
})();

// ═══════════════════════════════════════════════════════
// DARK MODE
// ═══════════════════════════════════════════════════════
function applyDarkMode(dark) {
  document.documentElement.classList.toggle('dark', dark);
  const icon = document.getElementById('darkModeIcon');
  const label = document.getElementById('darkModeLabel');
  if (icon) icon.textContent = dark ? '☀️' : '🌙';
  if (label) label.textContent = dark ? 'Light mode' : 'Dark mode';
  // Update Chart.js defaults so existing and future charts use dark colours
  if (typeof Chart !== 'undefined') {
    const fg = dark ? '#9da3b4' : '#666';
    const grid = dark ? '#2a2d37' : '#f0f0ee';
    Chart.defaults.color = fg;
    Chart.defaults.borderColor = grid;
    // Re-render any open charts
    Chart.instances && Object.values(Chart.instances).forEach(c => {
      if (c && c.options) {
        try {
          if (c.options.scales) {
            Object.values(c.options.scales).forEach(s => {
              if (s.ticks) s.ticks.color = fg;
              if (s.grid) s.grid.color = grid;
            });
          }
          if (c.options.plugins && c.options.plugins.legend && c.options.plugins.legend.labels) {
            c.options.plugins.legend.labels.color = fg;
          }
          c.update('none');
        } catch (e) { }
      }
    });
  }
  try { localStorage.setItem('bt_dark', dark ? '1' : '0'); } catch (e) { }
}

(function initDarkMode() {
  let dark = false;
  try {
    const saved = localStorage.getItem('bt_dark');
    dark = saved !== null ? saved === '1' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch (e) { }
  applyDarkMode(dark);
})();

document.getElementById('darkModeToggle').onclick = () => {
  applyDarkMode(!document.documentElement.classList.contains('dark'));
};

// Keep system preference in sync if user hasn't manually set it
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
  try { if (localStorage.getItem('bt_dark') === null) applyDarkMode(e.matches); } catch (_) { }
});

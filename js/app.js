// ═══════════════════════════════════════════════════════
// NAV
// ═══════════════════════════════════════════════════════
const PAGE_RENDER = {
  dashboard: () => refreshDashboard(),
  insights: () => refreshInsights(),
  budgets: () => { renderBudgetCatSel(); buildBudgetPeriodList(); renderBudgetPeriodNav(); renderBudgetList(); buildBudgetChart(); buildBudgetInsights(); buildBudgetTxCard(); },
  recurring: () => { detectRecurring(); renderRecurring(); populateGsAcctFilter(); },
  transactions: () => { renderTxAcctChips(); buildTxTable(); },
  categories: () => { renderCatTags(); renderRules(); renderCatSelects(); },
  settings: () => updateSavedTxInfo(),
};
let currentPage = 'upload';
function showPage(page) {
  currentPage = page;
  document.querySelectorAll('.nav-btn').forEach(b => {
    const on = b.dataset.page === page;
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('active', p.id === 'page-' + page));
  document.body.dataset.page = page;   // drives the page tint
  moveNavIndicator();
  PAGE_RENDER[page]?.();
}
// The glass capsule behind the active tab glides to it (see .nav-indicator)
function moveNavIndicator() {
  const nav = document.querySelector('.nav'), ind = nav?.querySelector('.nav-indicator'), btn = nav?.querySelector('.nav-btn.active');
  if (!ind || !btn || !btn.offsetWidth) { if (ind) ind.style.opacity = 0; return; }
  ind.style.opacity = 1;
  ind.style.width = btn.offsetWidth + 'px';
  ind.style.height = btn.offsetHeight + 'px';
  ind.style.transform = `translate(${btn.offsetLeft}px, ${btn.offsetTop}px)`;
}
window.addEventListener('resize', () => requestAnimationFrame(moveNavIndicator));
document.querySelectorAll('.nav-btn').forEach(btn => btn.onclick = () => showPage(btn.dataset.page));
document.getElementById('goToDash').onclick = () => showPage('dashboard');
document.getElementById('appImportBtn').onclick = () => showPage('upload');
document.getElementById('appSettingsBtn').onclick = () => showPage('settings');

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
  // One-time repair (v4): earlier versions matched rules on shared words once numbers were ignored, so one
  // "... AUCKLAND ..." hand-pick could pull in every Auckland payment. Undo that and tighten the rules.
  if (!localStorage.getItem('bt_rules_v4')) {
    try {
      const fix = fixLooseMatches();
      localStorage.setItem('bt_rules_v4', '1');
      if (fix.added || fix.removed.length || fix.changed) saveState();
      if (fix.removed.length || fix.changed) {
        toast(`Rules now need the full keyword to match. ${fix.changed} transaction${fix.changed !== 1 ? 's' : ''} matched only on common words and ${fix.changed !== 1 ? 'were' : 'was'} corrected; any left without a category are in Transactions → Needs a category.`
          + (fix.removed.length ? ` Too-broad keywords removed: ${fix.removed.map(k => `"${k}"`).join(', ')}.` : ''),
          { duration: 30000, action: { label: 'Undo', fn: () => { fix.undo(); saveState(); renderRules(); PAGE_RENDER[currentPage]?.(); } } });
      }
    } catch (e) { console.warn('Rule repair failed', e); }
  }
  if (!localStorage.getItem('bt_colors_v2')) {
    try { if (modernizeColors()) saveState(); localStorage.setItem('bt_colors_v2', '1'); } catch (e) { console.warn('Colour update failed', e); }
  }
  renderAll();
  renderDashAcctChips();
  renderTxAcctChips();
  updateSavedTxInfo();
  showPage(allTx.length ? 'dashboard' : 'upload');  // newcomers start at Import
  requestAnimationFrame(() => document.documentElement.classList.add('ready'));  // enable transitions after first paint
  window.__btReady = true; // used by tests/smoke.mjs
})();

// ═══════════════════════════════════════════════════════
// DARK MODE
// ═══════════════════════════════════════════════════════
function applyDarkMode(dark, persist = true) {
  document.documentElement.classList.toggle('dark', dark);
  const btn = document.getElementById('darkModeToggle');
  const iconEl = document.getElementById('darkModeIcon');
  const label = document.getElementById('darkModeLabel');
  const next = dark ? 'Switch to light mode' : 'Switch to dark mode';
  if (iconEl) iconEl.innerHTML = icon(dark ? 'sun' : 'moon', { size: 18 });
  if (label) label.textContent = next;
  if (btn) { btn.title = next; btn.setAttribute('aria-label', next); }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#000000' : '#F2F2F7');
  if (typeof Chart !== 'undefined') {
    Chart.defaults.color = sys('label-2');
    Chart.defaults.borderColor = sys('chart-grid');
    Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
    Chart.defaults.plugins.legend.labels.usePointStyle = true;   // dot legends everywhere, like the HTML legends
    Chart.defaults.plugins.legend.labels.pointStyle = 'circle';
    Chart.defaults.plugins.legend.labels.boxWidth = 8;
    Chart.defaults.plugins.legend.labels.boxHeight = 8;
    Chart.defaults.elements.bar.borderRadius = 6;                  // rounded bar caps
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) Chart.defaults.animation = false;
  }
  if (persist) try { localStorage.setItem('bt_dark', dark ? '1' : '0'); } catch (e) { }
}

(function initDarkMode() {
  let dark = false;
  try {
    const saved = localStorage.getItem('bt_dark');
    dark = saved !== null ? saved === '1' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch (e) { }
  applyDarkMode(dark, false);   // following the system until the user picks
})();

document.getElementById('darkModeToggle').onclick = () => {
  applyDarkMode(!document.documentElement.classList.contains('dark'));
  PAGE_RENDER[currentPage]?.();   // redraw charts in the new theme's colours
};

// Keep system preference in sync if user hasn't manually set it
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
  try { if (localStorage.getItem('bt_dark') === null) { applyDarkMode(e.matches, false); PAGE_RENDER[currentPage]?.(); } } catch (_) { }
});

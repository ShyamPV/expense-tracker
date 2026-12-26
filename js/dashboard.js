// ═══════════════════════════════════════════════════════
// PERIOD NAV
// ═══════════════════════════════════════════════════════
function buildPeriodList() {
  if (periodMode === 'all') { periodList = ['All time']; periodIndex = 0; activePeriod = null; return; }
  const keys = new Set(allTx.filter(t => t.type !== 'transfer').map(t => pKey(t)));
  periodList = [...keys].filter(k => k !== 'Unknown').sort();
  const latestIndex = periodList.length - 1;
  // the month or week after the latest import joins the list when bills are expected in it,
  // so you can step forward and see what's coming up on the calendar
  if ((periodMode === 'month' || periodMode === 'week') && periodList.length && typeof expectedBills === 'function') {
    const latest = allTx.reduce((m, t) => (t.dateObj && t.dateObj > m ? t.dateObj : m), new Date(0));
    const next = periodMode === 'month' ? new Date(latest.getFullYear(), latest.getMonth() + 1, 1) : new Date(latest.getFullYear(), latest.getMonth(), latest.getDate() + 7);
    const nextKey = pKey({ dateObj: next });
    const until = periodMode === 'month' ? new Date(next.getFullYear(), next.getMonth() + 1, 0) : new Date(next.getFullYear(), next.getMonth(), next.getDate() + 7);
    if (!keys.has(nextKey) && expectedBills(until).bills.some(b => pKey({ dateObj: b.date }) === nextKey)) periodList.push(nextKey);
  }
  // keep the period the user is viewing if it still exists; otherwise default to the most recent with data
  const keep = activePeriod ? periodList.indexOf(activePeriod) : -1;
  periodIndex = keep >= 0 ? keep : latestIndex;
  activePeriod = periodList[periodIndex] || null;
}

function renderPeriodNav() {
  const jump = document.getElementById('periodJump');
  const isAll = periodMode === 'all';
  // "All time" has nothing to step through: keep the title, hide the arrows and the jump list
  document.getElementById('periodPrev').hidden = isAll;
  document.getElementById('periodNext').hidden = isAll;
  jump.hidden = isAll;
  document.getElementById('periodLabel').textContent = isAll ? 'All time' : activePeriod ? pLabel(activePeriod) : 'No data yet';
  if (!isAll) {
    document.getElementById('periodPrev').disabled = periodIndex <= 0;
    document.getElementById('periodNext').disabled = periodIndex >= periodList.length - 1;
    jump.innerHTML = periodList.map((p, i) => `<option value="${i}"${i === periodIndex ? ' selected' : ''}>${pLabel(p)}</option>`).join('');
  }
}

document.getElementById('periodPrev').onclick = () => { if (periodIndex > 0) { periodIndex--; activePeriod = periodList[periodIndex]; refreshDashboard(); } };
document.getElementById('periodNext').onclick = () => { if (periodIndex < periodList.length - 1) { periodIndex++; activePeriod = periodList[periodIndex]; refreshDashboard(); } };
document.getElementById('periodJump').onchange = e => { periodIndex = +e.target.value; activePeriod = periodList[periodIndex]; refreshDashboard(); };
// Only dashboard period tabs (not budget period tabs)
document.querySelectorAll('#page-dashboard .period-tab').forEach(btn => btn.onclick = () => {
  document.querySelectorAll('#page-dashboard .period-tab').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('#page-dashboard .period-tab').forEach(b => b.setAttribute('aria-pressed', b === btn));
  btn.classList.add('active'); periodMode = btn.dataset.period; buildPeriodList(); refreshDashboard();
});

// ═══════════════════════════════════════════════════════
// ACCOUNT + CATEGORY CHIPS
// ═══════════════════════════════════════════════════════
// Account filter chips: toggle buttons tinted with the account colour
function acctChipHtml(a, on) {
  return `<button type="button" class="chip acct-chip${on ? ' on' : ''}" data-acct="${esc(a.id)}" style="--c:${esc(a.color)}" aria-pressed="${on}"><span class="dot"></span>${esc(a.label)}</button>`;
}
function renderDashAcctChips() {
  const wrap = document.getElementById('dashAcctChips');
  wrap.innerHTML = ACCOUNTS.map(a => acctChipHtml(a, dashAcctFilter.has(a.id))).join('');
  wrap.querySelectorAll('.chip').forEach(chip => chip.onclick = () => {
    const id = chip.dataset.acct;
    if (dashAcctFilter.has(id)) { if (dashAcctFilter.size > 1) dashAcctFilter.delete(id); }
    else dashAcctFilter.add(id);
    renderDashAcctChips(); refreshDashboard();
  });
}

// Does a category pass the overview's main-category and category filters? (nothing selected = everything passes)
function dashCatMatch(cat) {
  return (!dashMainFilter.size || dashMainFilter.has(getCatParent(cat))) && (!dashCatFilter.size || dashCatFilter.has(cat));
}
function renderDashMainChips(mains) {
  const wrap = document.getElementById('dashMainChips');
  document.getElementById('dashMainGroup').hidden = !mains.length;
  const all = !dashMainFilter.size; // selected ones come first so they stay visible
  wrap.innerHTML = `<button type="button" class="chip cat-chip all${all ? ' on' : ''}" aria-pressed="${all}">All</button>`
    + [...mains.filter(m => dashMainFilter.has(m)), ...mains.filter(m => !dashMainFilter.has(m))].map(m => { const on = dashMainFilter.has(m); return `<button type="button" class="chip cat-chip${on ? ' on' : ''}" data-main="${esc(m)}" style="--c:${getCatColor(m)}" aria-pressed="${on}"><span class="dot"></span>${esc(m)}</button>`; }).join('');
  wrap.scrollLeft = 0;
  wrap.querySelectorAll('.chip').forEach(chip => chip.onclick = () => {
    const m = chip.dataset.main;
    if (m === undefined) dashMainFilter.clear();
    else if (!dashMainFilter.delete(m)) dashMainFilter.add(m);
    // drop category picks that the main-category choice now hides
    if (dashMainFilter.size) [...dashCatFilter].forEach(c => { if (!dashMainFilter.has(getCatParent(c))) dashCatFilter.delete(c); });
    refreshDashboard();
  });
}

function buildDashCatChips() {
  const used = [...new Set(allTx.filter(t => t.type !== 'transfer' && t.category).map(t => t.category))].sort();
  renderDashMainChips([...new Set([...used.map(getCatParent), ...dashMainFilter])].sort());
  const cats = used.filter(c => !dashMainFilter.size || dashMainFilter.has(getCatParent(c))); // only those under the chosen main categories
  const availWrap = document.getElementById('dashCatAvailable');
  const selWrap = document.getElementById('dashCatSelected');
  if (!availWrap || !selWrap) return;

  if (!cats.length) {
    availWrap.innerHTML = '<span class="chip-empty">Categories appear here once transactions have them.</span>';
    selWrap.innerHTML = '';
    return;
  }

  const allSelected = dashCatFilter.size === 0;
  const chip = (c, on) => `<button type="button" class="chip cat-chip${on ? ' on' : ''}" data-cat="${esc(c)}" style="--c:${getCatColor(c)}" aria-pressed="${on}"><span class="dot"></span>${esc(c)}</button>`;
  // Selected categories first (filled), then the rest; "All" clears the filter
  selWrap.innerHTML = `<button type="button" class="chip cat-chip all${allSelected ? ' on' : ''}" data-cat="__all__" aria-pressed="${allSelected}">All</button>`
    + cats.filter(c => dashCatFilter.has(c)).map(c => chip(c, true)).join('');
  availWrap.innerHTML = cats.filter(c => !dashCatFilter.has(c)).map(c => chip(c, false)).join('');

  // Click handlers on both rows
  [availWrap, selWrap].forEach(wrap => {
    wrap.querySelectorAll('.chip.cat-chip[data-cat]').forEach(chip => chip.onclick = () => {
      const c = chip.dataset.cat;
      if (c === '__all__') dashCatFilter.clear();
      else if (dashCatFilter.has(c)) dashCatFilter.delete(c);
      else dashCatFilter.add(c);
      refreshDashboard();
    });
  });
}
function renderTxAcctChips() {
  const wrap = document.getElementById('txAcctChips');
  wrap.innerHTML = ACCOUNTS.map(a => acctChipHtml(a, txAcctFilter.has(a.id))).join('');
  wrap.querySelectorAll('.chip').forEach(chip => chip.onclick = () => {
    const id = chip.dataset.acct;
    if (txAcctFilter.has(id)) { if (txAcctFilter.size > 1) txAcctFilter.delete(id); }
    else txAcctFilter.add(id);
    renderTxAcctChips(); buildTxTable();
  });
}

// ═══════════════════════════════════════════════════════
// FILTERED TX GETTERS
// ═══════════════════════════════════════════════════════
// (esc, fmt, fmtDate live in core.js)
// ── Budget entry helpers (declared early — used by trend chart) ──────────────
function budgetEntry(cat) { const b = budgets[cat]; if (!b) return { weekly: null, monthly: null }; if (typeof b === 'number') return { weekly: null, monthly: b }; return b; }
function budgetMonthly(cat) { const e = budgetEntry(cat); if (e.monthly) return e.monthly; if (e.weekly) return e.weekly * 52 / 12; return null; }
function budgetWeekly(cat) { const e = budgetEntry(cat); if (e.weekly) return e.weekly; if (e.monthly) return e.monthly * 12 / 52; return null; }

// ── Chart theme helper ───────────────────────────────
function chartTheme() {
  return { fg: sys('label-2'), grid: sys('chart-grid'), zero: sys('label-3'), bg: sys('surface') };
}

function getCatColor(name) {
  // direct match
  const c = categories.find(x => x.name === name); if (c) return c.color;
  // subcategory — inherit parent colour
  const parent = categories.find(x => (x.subs || []).includes(name));
  return parent ? parent.color : '#888';
}
function getCatParent(name) {
  const parent = categories.find(x => (x.subs || []).includes(name));
  return parent ? parent.name : name;
}

// The dashboard calls this from many widgets; refreshDashboard() computes it once and caches it.
let dashBaseCache = null;
function getDashBaseTx() {
  if (dashBaseCache) return dashBaseCache;
  return allTx.filter(t => {
    if (t.type === 'transfer') return false;
    if (!dashAcctFilter.has(t.account)) return false;
    if (periodMode !== 'all' && activePeriod && pKey(t) !== activePeriod) return false;
    if (!dashCatMatch(t.category)) return false;
    return true;
  });
}

// ═══════════════════════════════════════════════════════
// DASHBOARD REFRESH
// ═══════════════════════════════════════════════════════
function refreshDashboard() {
  if (!document.getElementById('page-dashboard').classList.contains('active')) return;
  renderPeriodNav();
  renderDashAcctChips();
  buildDashCatChips();
  dashBaseCache = null;
  dashBaseCache = getDashBaseTx();
  // a period with nothing in it gets one line instead of six empty charts
  const none = !dashBaseCache.length;
  document.querySelectorAll('#page-dashboard .dash-charts').forEach(el => { el.hidden = none; });
  document.getElementById('dashChartsEmpty').hidden = !none;
  try {
    buildMetrics();
    buildMonthCalendar();
    if (none) document.getElementById('dashChartsEmptyText').textContent = activePeriod && periodMode !== 'all'
      ? `No transactions in ${pLabel(activePeriod)} yet${document.querySelector('#calGrid .cal-bill') ? ' — expected bills are on the calendar above' : ''}.`
      : 'No transactions match these filters.';
    buildPieChart();
    buildBarChart();
    buildNetChart();
    buildCatList();
    buildMainCatPieChart();
    buildBreakdown();
    buildPeriodTxCard();
    updateChartTitles();
  } finally { dashBaseCache = null; }
}

function updateChartTitles() {
  const s = periodMode === 'all' ? 'all time' : periodMode === 'month' ? 'by month' : periodMode === 'week' ? 'by week' : 'by year';
  document.getElementById('barTitle').textContent = `Income vs expenses (${s})`;
  document.getElementById('netTitle').textContent = `Net balance (${s})`;
  document.getElementById('breakdownTitle').textContent = `Breakdown by ${periodMode === 'all' ? 'month' : periodMode}`;
  const pl = activePeriod ? pLabel(activePeriod) : 'all time';
  document.getElementById('periodTxTitle').textContent = `Transactions — ${pl}`;
}

function buildMetrics() {
  const src = getDashBaseTx();
  const inc = src.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const exp = Math.abs(src.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0));
  const net = inc - exp;
  // each figure is a button that opens the rows behind it in the period's transaction list
  const box = document.getElementById('metrics');
  const chev = `<span class="row-chev" aria-hidden="true">${icon('chevron-right', { size: 14 })}</span>`;
  box.innerHTML = `
<button type="button" class="metric" data-type="income" title="Show money in"><span class="metric-label">Money in</span><span class="metric-value income">${fmt(inc)}</span>${chev}</button>
<button type="button" class="metric" data-type="expense" title="Show spending"><span class="metric-label">Spent</span><span class="metric-value expense">${fmt(exp)}</span>${chev}</button>
<button type="button" class="metric metric-net" data-type="" title="Show all transactions"><span class="metric-label">${net >= 0 ? 'Left over' : 'Overspent'}</span><span class="metric-value net ${net >= 0 ? 'pos' : 'neg'}">${net < 0 ? '-' : ''}${fmt(net)}</span>${chev}</button>
<button type="button" class="metric" data-type="" title="Show all transactions"><span class="metric-label">Transactions</span><span class="metric-value">${src.length}</span>${chev}</button>`;
  box.querySelectorAll('.metric').forEach(b => b.onclick = () => {
    dashTxTypeFilter = b.dataset.type; dashTxPage = 1;
    document.getElementById('dashTxTypeFilter').value = b.dataset.type;
    buildPeriodTxCard();
    document.getElementById('periodTxCard').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });
}

function buildPieChart() {
  const cats = {};
  getDashBaseTx().filter(t => t.type === 'expense').forEach(t => { const k = t.category || 'Unset'; cats[k] = (cats[k] || 0) + Math.abs(t.amount); });
  const sorted = Object.entries(cats).sort((a, b) => b[1] - a[1]);
  const total = sorted.reduce((s, e) => s + e[1], 0);
  if (pieChart) pieChart.destroy();
  pieChart = new Chart(document.getElementById('pieChart'), {
    type: 'doughnut',
    data: {
      labels: sorted.map(e => e[0]),
      datasets: [{
        data: sorted.map(e => e[1]),
        backgroundColor: sorted.map(e => getCatColor(e[0])),
        borderWidth: 2,
        borderColor: sys('surface'),
        hoverOffset: 6,
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      cutout: '62%',
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx => {
              const pct = total > 0 ? ((ctx.raw / total) * 100).toFixed(1) : '0';
              return ` ${ctx.label}: ${fmt(ctx.raw)} (${pct}%)`;
            }
          }
        }
      }
    }
  });
  // Rich legend with % and amount
  document.getElementById('pieLegend').innerHTML = sorted.map(e => {
    const pct = total > 0 ? ((e[1] / total) * 100).toFixed(1) : '0';
    return `<span class="legend-item" style="min-width:130px;justify-content:space-between;gap:10px;">
  <span style="display:flex;align-items:center;gap:4px;"><span class="legend-dot" style="background:${getCatColor(e[0])}"></span>${esc(e[0])}</span>
  <span style="color:var(--text4)">${pct}%</span>
</span>`;
  }).join('');
}

function buildMainCatPieChart() {
  // Roll up all expenses to main categories only
  const totals = {};
  getDashBaseTx().filter(t => t.type === 'expense').forEach(t => {
    const cat = t.category || 'Unset';
    // find main category — if cat is a subcategory, use parent; else use cat itself
    const main = getCatParent(cat);
    totals[main] = (totals[main] || 0) + Math.abs(t.amount);
  });
  const sorted = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  const total = sorted.reduce((s, e) => s + e[1], 0);
  const labels = sorted.map(e => e[0]);
  const data = sorted.map(e => e[1]);
  const colors = labels.map(l => getCatColor(l));

  if (mainCatPieChart) mainCatPieChart.destroy();
  mainCatPieChart = new Chart(document.getElementById('mainCatPieChart'), {
    type: 'doughnut',
    data: { labels, datasets: [{ data, backgroundColor: colors, borderWidth: 2, borderColor: 'transparent', hoverOffset: 6 }] },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '58%',
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx => {
              const pct = total > 0 ? ((ctx.raw / total) * 100).toFixed(1) : '0';
              return ` ${ctx.label}: ${fmt(ctx.raw)} (${pct}%)`;
            }
          }
        }
      }
    }
  });

  // Legend
  document.getElementById('mainCatPieLegend').innerHTML = sorted.map(([name, amt]) => {
    const pct = total > 0 ? ((amt / total) * 100).toFixed(1) : '0';
    return `<span class="legend-item" style="min-width:140px;justify-content:space-between;gap:8px;">
  <span style="display:flex;align-items:center;gap:4px;"><span class="legend-dot" style="background:${getCatColor(name)}"></span>${esc(name)}</span>
  <span style="color:var(--text3)">${pct}%</span>
</span>`;
  }).join('');

  // Bar breakdown (right card)
  const spentCats = new Set(getDashBaseTx().filter(t => t.type === 'expense').map(t => t.category));
  document.getElementById('mainCatBars').innerHTML = sorted.map(([name, amt]) => {
    const pct = total > 0 ? Math.round((amt / total) * 100) : 0;
    const color = getCatColor(name);
    // count subcategories that contributed
    const subs = categories.find(c => c.name === name)?.subs || [];
    const activeSubs = subs.filter(s => spentCats.has(s));
    return `<div style="min-width:0">
  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:2px;">
    <span style="font-size:13px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--label)">${esc(name)}</span>
    <span style="font-size:12px;color:var(--text3);white-space:nowrap">${pct}% · ${fmt(amt)}</span>
  </div>
  <div class="cat-bar"><div class="cat-bar-fill" style="width:${pct}%;background:${color}"></div></div>
  ${activeSubs.length ? `<div style="font-size:11px;color:var(--text4);margin-top:2px;">${activeSubs.map(esc).join(' · ')}</div>` : ''}
</div>`;
  }).join('<div style="height:2px"></div>');
}

function getSubPeriods() {
  const groups = {};
  getDashBaseTx().forEach(t => {
    let key;
    if (!t.dateObj) key = 'Unknown';
    else if (periodMode === 'all' || periodMode === 'year') { const d = t.dateObj; key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; }
    else { const d = t.dateObj; key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
    if (!groups[key]) groups[key] = { income: 0, expense: 0 };
    if (t.type === 'income') groups[key].income += t.amount;
    else groups[key].expense += Math.abs(t.amount);
  });
  return Object.entries(groups).sort((a, b) => a[0] > b[0] ? 1 : -1);
}
function subLabel(key) {
  if (key === 'Unknown') return '?';
  if (key.length === 7) { const [y, m] = key.split('-'); return new Date(+y, +m - 1, 1).toLocaleString('default', { month: 'short', year: '2-digit' }); }
  const d = new Date(key + 'T00:00:00'); return d.toLocaleString('default', { month: 'short', day: 'numeric' });
}

function buildBarChart() {
  const g = getSubPeriods();
  if (barChart) barChart.destroy();
  barChart = new Chart(document.getElementById('barChart'), {
    type: 'bar',
    data: {
      labels: g.map(x => subLabel(x[0])), datasets: [
        {
          label: 'Income', data: g.map(x => x[1].income), backgroundColor: sys('pos-fill'),
          borderColor: sys('pos-fill'), borderWidth: 1, borderRadius: 4, borderSkipped: false, barPercentage: .5, categoryPercentage: .7
        },
        {
          label: 'Expenses', data: g.map(x => x[1].expense), backgroundColor: sys('neg-fill'),
          borderColor: sys('neg-fill'), borderWidth: 1, borderRadius: 4, borderSkipped: false, barPercentage: .5, categoryPercentage: .7
        },
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx => `${ctx.dataset.label}: ${fmt(ctx.raw)}`,
            afterBody: items => {
              if (items.length === 2) {
                const net = items[0].raw - items[1].raw;
                return [`Net: ${net >= 0 ? '+' : ''}${fmt(net)}`];
              }
            }
          }
        }
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 11 }, maxRotation: 45, autoSkip: g.length > 14, color: () => chartTheme().fg } },
        y: { grid: { color: () => chartTheme().grid }, ticks: { font: { size: 11 }, callback: fmtAxis, color: () => chartTheme().fg }, border: { display: false } }
      }
    }
  });
}

function buildNetChart() {
  const g = getSubPeriods();
  const nets = g.map(x => x[1].income - x[1].expense);
  // colour each point: green if positive, red if negative
  const pointColors = nets.map(n => n >= 0 ? sys('pos-fill') : sys('neg-fill'));
  const gradientFill = true; // use segment colouring
  if (netChart) netChart.destroy();
  netChart = new Chart(document.getElementById('netChart'), {
    type: 'line',
    data: {
      labels: g.map(x => subLabel(x[0])), datasets: [{
        label: 'Net', data: nets,
        borderColor: sys('accent'),
        backgroundColor: (ctx) => {
          const chart = ctx.chart; const { ctx: c, chartArea } = chart;
          if (!chartArea) return sys('accent', .08);
          const gradient = c.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
          gradient.addColorStop(0, sys('accent', .2));
          gradient.addColorStop(1, sys('accent', 0));
          return gradient;
        },
        fill: true, tension: .35,
        pointRadius: 5, pointHoverRadius: 7,
        pointBackgroundColor: pointColors,
        pointBorderColor: sys('surface'), pointBorderWidth: 2,
        borderWidth: 2.5,
        segment: {
          borderColor: ctx => {
            const v = nets[ctx.p1DataIndex];
            return v >= 0 ? sys('pos-fill') : sys('neg-fill');
          }
        }
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx => { const v = ctx.raw; return `Net: ${v >= 0 ? '+' : ''}${fmt(v)}`; }
          }
        }
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 11 }, maxRotation: 45, autoSkip: g.length > 14, color: () => chartTheme().fg } },
        y: {
          grid: { color: ctx => ctx.tick.value === 0 ? chartTheme().zero : chartTheme().grid },
          ticks: { font: { size: 11 }, callback: fmtAxis, color: () => chartTheme().fg },
          border: { display: false }
        }
      }
    }
  });
}

function buildCatList() {
  const cats = {};
  getDashBaseTx().filter(t => t.type === 'expense').forEach(t => { const k = t.category || 'Unset'; cats[k] = (cats[k] || 0) + Math.abs(t.amount); });
  const sorted = Object.entries(cats).sort((a, b) => b[1] - a[1]).slice(0, 7);
  const max = sorted[0] ? sorted[0][1] : 1;
  document.getElementById('catList').innerHTML = sorted.length
    ? sorted.map(([name, amt]) => `
  <div style="min-width:0">
    <div style="display:flex;justify-content:space-between;gap:8px">
      <span class="cat-name">${esc(name)}</span><span class="cat-amt">${fmt(amt)}</span>
    </div>
    <div class="cat-bar"><div class="cat-bar-fill" style="width:${Math.round(amt / max * 100)}%;background:${getCatColor(name)}"></div></div>
  </div>`).join('<div style="height:2px"></div>')
    : '<div style="color:var(--text4);font-size:13px;padding:.75rem 0">No expense data for this period</div>';
}

function buildBreakdown() {
  const gMode = periodMode === 'all' ? 'month' : periodMode;
  const groups = {};
  allTx.filter(t => t.type !== 'transfer' && dashAcctFilter.has(t.account) && dashCatMatch(t.category)).forEach(t => {
    if (!t.dateObj) return;
    const d = t.dateObj;
    let k = gMode === 'year' ? String(d.getFullYear()) : gMode === 'week' ? isoWeek(d) : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (!groups[k]) groups[k] = { income: 0, expense: 0 };
    if (t.type === 'income') groups[k].income += t.amount; else groups[k].expense += Math.abs(t.amount);
  });
  const mLabel = k => {
    if (gMode === 'year') return k;
    if (gMode === 'week') { const [y, w] = k.split('-W'); return `Week ${w}, ${y}`; }
    const [y, m] = k.split('-'); return new Date(+y, +m - 1, 1).toLocaleString('default', { month: 'short', year: 'numeric' });
  };
  document.getElementById('breakdownBody').innerHTML = Object.keys(groups).sort().reverse().map(k => {
    const g = groups[k]; const net = g.income - g.expense;
    const isAct = periodMode !== 'all' && k === activePeriod;
    return `<tr style="${isAct ? 'background:var(--period-active-bg);' : ''}">
  <td><span class="period-badge${isAct ? ' active-period' : ''}" data-key="${k}">${mLabel(k)}</span></td>
  <td style="text-align:right;color:var(--pos)">${fmt(g.income)}</td>
  <td style="text-align:right;color:var(--label)">${fmt(g.expense)}</td>
  <td style="text-align:right;font-weight:600;color:${net >= 0 ? 'var(--pos)' : 'var(--neg)'}">${net < 0 ? '-' : ''}${fmt(net)}</td>
</tr>`;
  }).join('');
  // keep the selected period in view inside the scrolling list (never moves the page itself)
  const box = document.getElementById('breakdownScroll'), act = box.querySelector('.active-period')?.closest('tr');
  if (act) {
    const b = box.getBoundingClientRect(), r = act.getBoundingClientRect(), head = box.querySelector('thead').offsetHeight;
    if (r.top < b.top + head) box.scrollTop -= b.top + head - r.top;
    else if (r.bottom > b.bottom) box.scrollTop += r.bottom - b.bottom;
  }
  document.querySelectorAll('.period-badge[data-key]').forEach(b => b.onclick = () => {
    const k = b.dataset.key;
    if (periodMode === 'all') {
      if (k.length === 4) periodMode = 'year';
      else if (k.includes('-W')) periodMode = 'week';
      else periodMode = 'month';
      document.querySelectorAll('#page-dashboard .period-tab').forEach(x => x.classList.toggle('active', x.dataset.period === periodMode));
      buildPeriodList();
    }
    periodIndex = periodList.indexOf(k); if (periodIndex < 0) periodIndex = 0;
    activePeriod = periodList[periodIndex] || null;
    refreshDashboard();
  });
}

// ─── Period transactions card ────────────────────────────────────────────────
document.getElementById('dashTxSearch').oninput = e => { dashTxSearch = e.target.value.toLowerCase(); dashTxPage = 1; buildPeriodTxCard(); };
document.getElementById('dashTxTypeFilter').onchange = e => { dashTxTypeFilter = e.target.value; dashTxPage = 1; buildPeriodTxCard(); };

function buildPeriodTxCard() {
  let src = getDashBaseTx();
  if (dashTxTypeFilter) src = src.filter(t => t.type === dashTxTypeFilter);
  if (dashTxSearch) src = src.filter(t => (t.combined + t.date + t.category).toLowerCase().includes(dashTxSearch));
  document.getElementById('periodTxCount').textContent = `${src.length} transaction${src.length !== 1 ? 's' : ''}`;
  const total = src.length, pages = Math.ceil(total / PER_PAGE) || 1;
  if (dashTxPage > pages) dashTxPage = 1;
  const slice = src.slice((dashTxPage - 1) * PER_PAGE, dashTxPage * PER_PAGE);
  // acct colours now dynamic via ACCOUNTS
  document.getElementById('dashTxBody').innerHTML = slice.length
    ? slice.map(t => `<tr>
    <td style="color:var(--text3);font-size:12px">${fmtDate(t)}</td>
    <td><span class="acct-dot" style="background:${acctColor(t.account)}"></span>${esc(acctLabel(t.account))}</td>
    <td title="${esc(t.combined)}">${esc(t.combined) || '—'}</td>
    <td style="color:var(--text2);font-size:12px">${esc(t.category) || '—'}</td>
    <td><span class="badge badge-${t.type === 'income' ? 'income' : 'expense'}">${t.type === 'income' ? 'Income' : 'Expense'}</span></td>
    <td style="text-align:right" class="${t.type === 'income' ? 'amount-inc' : 'amount-exp'}">${t.type === 'income' ? '+' : '-'}${fmt(t.amount)}</td>
  </tr>`).join('')
    : `<tr><td colspan="6" style="text-align:center;padding:1.5rem;color:var(--text4);font-size:13px">No transactions for this period</td></tr>`;
  const pg = document.getElementById('dashTxPagination');
  if (pages <= 1) { pg.innerHTML = ''; return; }
  pg.innerHTML = `<span>${(dashTxPage - 1) * PER_PAGE + 1}–${Math.min(dashTxPage * PER_PAGE, total)} of ${total}</span>
<button class="pg-btn"${dashTxPage <= 1 ? ' disabled' : ''} id="dPgP" aria-label="Previous page">${icon('chevron-left', { size: 15 })}</button>
<button class="pg-btn"${dashTxPage >= pages ? ' disabled' : ''} id="dPgN" aria-label="Next page">${icon('chevron-right', { size: 15 })}</button>`;
  document.getElementById('dPgP').onclick = () => { dashTxPage--; buildPeriodTxCard(); };
  document.getElementById('dPgN').onclick = () => { dashTxPage++; buildPeriodTxCard(); };
}

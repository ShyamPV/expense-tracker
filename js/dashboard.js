// ═══════════════════════════════════════════════════════
// PERIOD NAV
// ═══════════════════════════════════════════════════════
function buildPeriodList() {
  if (periodMode === 'all') { periodList = ['All time']; periodIndex = 0; activePeriod = null; return; }
  const keys = new Set(allTx.filter(t => t.type !== 'transfer').map(t => pKey(t)));
  periodList = [...keys].filter(k => k !== 'Unknown').sort();
  // keep the period the user is viewing if it still exists; otherwise default to the most recent
  const keep = activePeriod ? periodList.indexOf(activePeriod) : -1;
  periodIndex = keep >= 0 ? keep : periodList.length - 1;
  activePeriod = periodList[periodIndex] || null;
}

function renderPeriodNav() {
  const nav = document.getElementById('periodNav');
  const jump = document.getElementById('periodJump');
  const isAll = periodMode === 'all';
  // hide nav arrows and jump dropdown in "all time" mode but keep space
  nav.style.display = isAll ? 'none' : 'flex';
  jump.style.display = isAll ? 'none' : 'block';
  if (!isAll) {
    document.getElementById('periodLabel').textContent = activePeriod ? pLabel(activePeriod) : '—';
    document.getElementById('periodPrev').disabled = periodIndex <= 0;
    document.getElementById('periodNext').disabled = periodIndex >= periodList.length - 1;
    jump.innerHTML = periodList.map((p, i) => `<option value="${i}"${i === periodIndex ? ' selected' : ''}>${pLabel(p)}</option>`).join('');
  } else {
    document.getElementById('periodLabel').textContent = '';
  }
}

document.getElementById('periodPrev').onclick = () => { if (periodIndex > 0) { periodIndex--; activePeriod = periodList[periodIndex]; refreshDashboard(); } };
document.getElementById('periodNext').onclick = () => { if (periodIndex < periodList.length - 1) { periodIndex++; activePeriod = periodList[periodIndex]; refreshDashboard(); } };
document.getElementById('periodJump').onchange = e => { periodIndex = +e.target.value; activePeriod = periodList[periodIndex]; refreshDashboard(); };
// Only dashboard period tabs (not budget period tabs)
document.querySelectorAll('#page-dashboard .period-tab').forEach(btn => btn.onclick = () => {
  document.querySelectorAll('#page-dashboard .period-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active'); periodMode = btn.dataset.period; buildPeriodList(); refreshDashboard();
});

// ═══════════════════════════════════════════════════════
// ACCOUNT + CATEGORY CHIPS
// ═══════════════════════════════════════════════════════
function acctChipStyle(a, active) {
  return active
    ? `background:${a.color}22;color:${a.color};border-color:${a.color}88;`
    : `background:var(--bg4);color:var(--text4);border-color:var(--border2);`;
}
function renderDashAcctChips() {
  const wrap = document.getElementById('dashAcctChips');
  wrap.innerHTML = ACCOUNTS.map(a => {
    const on = dashAcctFilter.has(a.id);
    return `<span class="chip" data-acct="${esc(a.id)}" style="${acctChipStyle(a, on)}">${esc(a.label)}</span>`;
  }).join('');
  wrap.querySelectorAll('.chip').forEach(chip => chip.onclick = () => {
    const id = chip.dataset.acct;
    if (dashAcctFilter.has(id)) { if (dashAcctFilter.size > 1) dashAcctFilter.delete(id); }
    else dashAcctFilter.add(id);
    renderDashAcctChips(); refreshDashboard();
  });
}

function buildDashCatChips() {
  const cats = [...new Set(allTx.filter(t => t.type !== 'transfer' && t.category).map(t => t.category))].sort();
  const availWrap = document.getElementById('dashCatAvailable');
  const selWrap = document.getElementById('dashCatSelected');
  if (!availWrap || !selWrap) return;

  if (!cats.length) {
    availWrap.innerHTML = '<span style="font-size:12px;color:var(--text4);font-style:italic;">No categories yet</span>';
    selWrap.innerHTML = '';
    return;
  }

  const allSelected = dashCatFilter.size === 0;
  const selectedCats = cats.filter(c => dashCatFilter.has(c));
  const availableCats = cats.filter(c => !dashCatFilter.has(c));

  // Available row — All pill + unselected categories
  availWrap.innerHTML = [
    `<span class="chip cat-chip${allSelected ? ' on' : ''}" data-cat="__all__"
  style="${allSelected ? 'background:var(--text);color:var(--bg);border-color:var(--text);' : ''}font-weight:600;flex-shrink:0;">All</span>`,
    ...availableCats.map(c => {
      const color = getCatColor(c);
      return `<span class="chip cat-chip" data-cat="${esc(c)}"
    style="flex-shrink:0;border-color:${color};color:${color};">${esc(c)}</span>`;
    })
  ].join('');

  // Selected row — active categories
  selWrap.innerHTML = selectedCats.length
    ? selectedCats.map(c => {
      const color = getCatColor(c);
      return `<span class="chip cat-chip on" data-cat="${esc(c)}"
      style="flex-shrink:0;background:${color};border-color:${color};color:#fff;">${esc(c)}</span>`;
    }).join('')
    : `<span style="font-size:12px;color:var(--text4);font-style:italic;">None — showing all</span>`;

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
  wrap.innerHTML = ACCOUNTS.map(a => {
    const on = txAcctFilter.has(a.id);
    return `<span class="chip" data-acct="${esc(a.id)}" style="${acctChipStyle(a, on)}">${esc(a.label)}</span>`;
  }).join('');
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
  const dark = document.documentElement.classList.contains('dark');
  return {
    fg: dark ? '#9da3b4' : '#666',
    grid: dark ? '#2a2d37' : '#f0f0ee',
    zero: dark ? '#444' : '#bbb',
    bg: dark ? '#1c1f26' : '#fff',
  };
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
    if (dashCatFilter.size > 0 && !dashCatFilter.has(t.category)) return false;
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
  try {
    buildMetrics();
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
  document.getElementById('metrics').innerHTML = `
<div class="metric"><div class="metric-label">Income</div><div class="metric-value income">${fmt(inc)}</div></div>
<div class="metric"><div class="metric-label">Expenses</div><div class="metric-value expense">${fmt(exp)}</div></div>
<div class="metric"><div class="metric-label">Net</div><div class="metric-value net ${net >= 0 ? 'pos' : 'neg'}">${net < 0 ? '-' : ''}${fmt(net)}</div></div>
<div class="metric"><div class="metric-label">Transactions</div><div class="metric-value">${src.length}</div></div>`;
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
        borderColor: '#fff',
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
    <span style="font-size:13px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:${color}">${esc(name)}</span>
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
          label: 'Income', data: g.map(x => x[1].income), backgroundColor: 'rgba(29,158,117,.85)',
          borderColor: '#1D9E75', borderWidth: 1, borderRadius: 4, borderSkipped: false, barPercentage: .5, categoryPercentage: .7
        },
        {
          label: 'Expenses', data: g.map(x => x[1].expense), backgroundColor: 'rgba(216,90,48,.85)',
          borderColor: '#D85A30', borderWidth: 1, borderRadius: 4, borderSkipped: false, barPercentage: .5, categoryPercentage: .7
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
        y: { grid: { color: () => chartTheme().grid }, ticks: { font: { size: 11 }, callback: v => '$' + (v >= 1000 ? (v / 1000).toFixed(0) + 'k' : v), color: () => chartTheme().fg }, border: { display: false } }
      }
    }
  });
}

function buildNetChart() {
  const g = getSubPeriods();
  const nets = g.map(x => x[1].income - x[1].expense);
  // colour each point: green if positive, red if negative
  const pointColors = nets.map(n => n >= 0 ? '#1D9E75' : '#D85A30');
  const gradientFill = true; // use segment colouring
  if (netChart) netChart.destroy();
  netChart = new Chart(document.getElementById('netChart'), {
    type: 'line',
    data: {
      labels: g.map(x => subLabel(x[0])), datasets: [{
        label: 'Net', data: nets,
        borderColor: '#378ADD',
        backgroundColor: (ctx) => {
          const chart = ctx.chart; const { ctx: c, chartArea } = chart;
          if (!chartArea) return 'rgba(55,138,221,.08)';
          const gradient = c.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
          gradient.addColorStop(0, 'rgba(55,138,221,.18)');
          gradient.addColorStop(1, 'rgba(55,138,221,.01)');
          return gradient;
        },
        fill: true, tension: .35,
        pointRadius: 5, pointHoverRadius: 7,
        pointBackgroundColor: pointColors,
        pointBorderColor: '#fff', pointBorderWidth: 2,
        borderWidth: 2.5,
        segment: {
          borderColor: ctx => {
            const v = nets[ctx.p1DataIndex];
            return v >= 0 ? '#1D9E75' : '#D85A30';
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
          ticks: { font: { size: 11 }, callback: v => (v < 0 ? '-' : '') + '$' + Math.abs(v >= 1000 ? (v / 1000).toFixed(1) + 'k' : Math.round(v)), color: () => chartTheme().fg },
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
  allTx.filter(t => t.type !== 'transfer' && dashAcctFilter.has(t.account) && (dashCatFilter.size === 0 || dashCatFilter.has(t.category))).forEach(t => {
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
  <td style="text-align:right;color:#1D9E75">${fmt(g.income)}</td>
  <td style="text-align:right;color:#D85A30">${fmt(g.expense)}</td>
  <td style="text-align:right;font-weight:600;color:${net >= 0 ? '#1D9E75' : '#D85A30'}">${net < 0 ? '-' : ''}${fmt(net)}</td>
</tr>`;
  }).join('');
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
<button class="pg-btn"${dashTxPage <= 1 ? ' disabled' : ''} id="dPgP">‹</button>
<button class="pg-btn"${dashTxPage >= pages ? ' disabled' : ''} id="dPgN">›</button>`;
  document.getElementById('dPgP').onclick = () => { dashTxPage--; buildPeriodTxCard(); };
  document.getElementById('dPgN').onclick = () => { dashTxPage++; buildPeriodTxCard(); };
}

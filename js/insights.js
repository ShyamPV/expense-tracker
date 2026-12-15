// ═══════════════════════════════════════════════════════
// INSIGHTS PAGE
// ═══════════════════════════════════════════════════════
function refreshInsights() {
  if (!document.getElementById('page-insights').classList.contains('active')) return;
  buildInsightsMetrics();
  buildSavingsRateChart();
  populateTrendCatSelect();
  buildTrendChart();
  buildStackedCatChart();
  buildYoyChart();
  buildTopPayees();
  buildAvgCatList();
  buildForecastChart();
}

function getMonthlyGroups() {
  const groups = {};
  allTx.filter(t => t.type !== 'transfer').forEach(t => {
    if (!t.dateObj) return;
    const d = t.dateObj;
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (!groups[k]) groups[k] = { income: 0, expense: 0 };
    if (t.type === 'income') groups[k].income += t.amount;
    else groups[k].expense += Math.abs(t.amount);
  });
  return Object.entries(groups).sort((a, b) => a[0] > b[0] ? 1 : -1).map(([k, v]) => ({
    k, income: v.income, expense: v.expense,
    rate: v.income > 0 ? Math.round(((v.income - v.expense) / v.income) * 100) : 0
  }));
}

function buildInsightsMetrics() {
  const data = getMonthlyGroups();
  if (!data.length) { document.getElementById('insightsMetrics').innerHTML = ''; return; }
  const avgInc = data.reduce((s, d) => s + d.income, 0) / data.length;
  const avgExp = data.reduce((s, d) => s + d.expense, 0) / data.length;
  const avgRate = Math.round(data.reduce((s, d) => s + d.rate, 0) / data.length);
  const best = data.reduce((a, b) => a.rate > b.rate ? a : b);
  const worst = data.reduce((a, b) => a.rate < b.rate ? a : b);
  const mLabel = k => { const [y, m] = k.split('-'); return new Date(+y, +m - 1, 1).toLocaleString('default', { month: 'short', year: '2-digit' }); };
  document.getElementById('insightsMetrics').innerHTML = `
<div class="metric"><div class="metric-label">Avg monthly income</div><div class="metric-value income">${fmt(avgInc)}</div></div>
<div class="metric"><div class="metric-label">Avg monthly expenses</div><div class="metric-value expense">${fmt(avgExp)}</div></div>
<div class="metric"><div class="metric-label">Avg savings rate</div><div class="metric-value ${avgRate >= 20 ? 'income' : avgRate >= 0 ? '' : 'expense'}" style="${avgRate < 20 && avgRate >= 0 ? 'color:#BA7517' : ''}">${avgRate}%</div></div>
<div class="metric"><div class="metric-label">Best month</div><div class="metric-value" style="font-size:16px;color:#1D9E75">${mLabel(best.k)} <span style="font-size:13px">${best.rate}%</span></div></div>
<div class="metric"><div class="metric-label">Worst month</div><div class="metric-value" style="font-size:16px;color:#D85A30">${mLabel(worst.k)} <span style="font-size:13px">${worst.rate}%</span></div></div>`;
}

function buildSavingsRateChart() {
  const data = getMonthlyGroups();
  const labels = data.map(d => { const [y, m] = d.k.split('-'); return new Date(+y, +m - 1, 1).toLocaleString('default', { month: 'short', year: '2-digit' }); });
  const rates = data.map(d => d.rate);
  const colors = rates.map(r => r >= 20 ? 'rgba(29,158,117,.8)' : r >= 0 ? 'rgba(186,117,23,.8)' : 'rgba(216,90,48,.8)');
  if (savingsRateChart) savingsRateChart.destroy();
  savingsRateChart = new Chart(document.getElementById('savingsRateChart'), {
    type: 'bar',
    data: {
      labels, datasets: [{
        label: 'Savings rate %', data: rates,
        backgroundColor: colors, borderRadius: 4, borderSkipped: false,
        borderColor: colors.map(c => c.replace('.8)', '.95)')), borderWidth: 1
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx => `Savings rate: ${ctx.raw}%`,
            afterLabel: ctx => {
              const d = data[ctx.dataIndex];
              return [`Income: ${fmt(d.income)}`, `Expenses: ${fmt(d.expense)}`];
            }
          }
        }
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 11 }, maxRotation: 45, autoSkip: data.length > 12, color: () => chartTheme().fg } },
        y: {
          grid: { color: c => c.tick.value === 0 ? chartTheme().zero : chartTheme().grid }, border: { display: false },
          ticks: { font: { size: 11 }, callback: v => `${v}%`, color: () => chartTheme().fg },
          min: Math.min(-10, Math.min(...rates) - 5)
        }
      }
    }
  });
  const avg = rates.length ? Math.round(rates.reduce((s, r) => s + r, 0) / rates.length) : 0;
  const badge = document.getElementById('savingsRateBadge');
  badge.textContent = `${avg}% avg`;
  badge.style.color = avg >= 20 ? '#1D9E75' : avg >= 0 ? '#BA7517' : '#D85A30';
}

function populateTrendCatSelect() {
  const sel = document.getElementById('trendCatSelect');
  const cats = [...new Set(allTx.filter(t => t.type === 'expense' && t.category).map(t => t.category))].sort();
  const prev = sel.value;
  sel.innerHTML = `<option value="__all__"${prev === '__all__' || !prev ? ' selected' : ''}>All categories</option>`
    + cats.map(c => `<option value="${esc(c)}"${c === prev ? ' selected' : ''}>${esc(c)}</option>`).join('');
  if (!sel.value) sel.value = '__all__';
  sel.onchange = buildTrendChart;
}

// One pass over the data: expense totals per category per month → { cat: { 'YYYY-MM': amount } }
function expenseByCatMonth() {
  const out = {};
  for (const t of allTx) {
    if (t.type !== 'expense' || !t.dateObj || !t.category) continue;
    const mk = monthKey(t.dateObj), row = out[t.category] || (out[t.category] = {});
    row[mk] = (row[mk] || 0) + Math.abs(t.amount);
  }
  return out;
}

function buildTrendChart() {
  const cat = document.getElementById('trendCatSelect')?.value || '__all__';
  const isAll = cat === '__all__';

  // Build monthly group data
  const groups = {};
  // For "all" mode build one dataset per top category (stacked-line style)
  if (isAll) {
    // collect all months
    const months = [...new Set(allTx.filter(t => t.type === 'expense' && t.dateObj).map(t => {
      const d = t.dateObj; return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    }))].sort();
    // get top 6 categories by total
    const catTotals = {};
    allTx.filter(t => t.type === 'expense' && t.category).forEach(t => {
      catTotals[t.category] = (catTotals[t.category] || 0) + Math.abs(t.amount);
    });
    const topCats = Object.entries(catTotals).sort((a, b) => b[1] - a[1]).slice(0, 6).map(e => e[0]);
    const byCatMonth = expenseByCatMonth();
    const labels = months.map(k => { const [y, m] = k.split('-'); return new Date(+y, +m - 1, 1).toLocaleString('default', { month: 'short', year: '2-digit' }); });
    // also a "Total" line
    const totalByMonth = {};
    allTx.filter(t => t.type === 'expense' && t.dateObj).forEach(t => {
      const d = t.dateObj; const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      totalByMonth[k] = (totalByMonth[k] || 0) + Math.abs(t.amount);
    });
    const totalVals = months.map(m => totalByMonth[m] || 0);
    const avgTotal = totalVals.length ? totalVals.reduce((s, v) => s + v, 0) / totalVals.length : 0;
    const datasets = [
      // total line bold on top
      {
        label: 'Total', data: totalVals,
        borderColor: '#378ADD', backgroundColor: 'rgba(55,138,221,.07)',
        fill: true, tension: .35, pointRadius: 4, pointBackgroundColor: '#378ADD',
        pointBorderColor: '#fff', pointBorderWidth: 2, borderWidth: 2.5, order: 0
      },
      // avg dashed
      {
        label: 'Avg', data: totalVals.map(() => avgTotal),
        borderColor: '#aaa', borderDash: [4, 4], borderWidth: 1.5,
        pointRadius: 0, fill: false, tension: 0, order: 99
      },
      // per-category thin lines
      ...topCats.map(c => {
        const color = getCatColor(c);
        const vals = months.map(mk => byCatMonth[c]?.[mk] || 0);
        return {
          label: c, data: vals, borderColor: color, backgroundColor: 'transparent',
          fill: false, tension: .35, pointRadius: 3, pointBackgroundColor: color,
          pointBorderColor: '#fff', pointBorderWidth: 1, borderWidth: 1.5, order: 1
        };
      })
    ];
    if (trendChart) trendChart.destroy();
    trendChart = new Chart(document.getElementById('trendChart'), {
      type: 'line', data: { labels, datasets },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: true, position: 'bottom', labels: { font: { size: 11 }, boxWidth: 10, padding: 8, color: () => chartTheme().fg } },
          tooltip: { callbacks: { label: ctx => `${ctx.dataset.label}: ${fmt(ctx.raw)}` } }
        },
        scales: {
          x: { grid: { display: false }, ticks: { font: { size: 11 }, maxRotation: 45, color: () => chartTheme().fg } },
          y: {
            grid: { color: () => chartTheme().grid }, border: { display: false },
            ticks: { font: { size: 11 }, callback: v => '$' + (v >= 1000 ? (v / 1000).toFixed(0) + 'k' : v), color: () => chartTheme().fg }
          }
        }
      }
    });
    const badge = document.getElementById('trendAvgBadge');
    if (badge) badge.textContent = `avg ${fmt(avgTotal)}/mo total`;
    return;
  }

  // Single category mode
  allTx.filter(t => t.type === 'expense' && t.category === cat).forEach(t => {
    if (!t.dateObj) return;
    const d = t.dateObj;
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    groups[k] = (groups[k] || 0) + Math.abs(t.amount);
  });
  const sorted = Object.entries(groups).sort((a, b) => a[0] > b[0] ? 1 : -1);
  const labels = sorted.map(([k]) => { const [y, m] = k.split('-'); return new Date(+y, +m - 1, 1).toLocaleString('default', { month: 'short', year: '2-digit' }); });
  const vals = sorted.map(([, v]) => v);
  const avg = vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : 0;
  const color = getCatColor(cat);
  const budget = budgetMonthly(cat); // monthly value for trend chart (which groups by month)
  const datasets = [{
    label: cat, data: vals,
    borderColor: color, backgroundColor: color + '18',
    fill: true, tension: .35, pointRadius: 5,
    pointBackgroundColor: vals.map(v => v > avg * 1.3 ? '#D85A30' : color),
    pointBorderColor: '#fff', pointBorderWidth: 2, borderWidth: 2.5
  }, {
    label: 'Monthly avg', data: vals.map(() => avg),
    borderColor: '#aaa', borderDash: [4, 4], borderWidth: 1.5,
    pointRadius: 0, fill: false, tension: 0
  }];
  if (budget) datasets.push({
    label: 'Budget', data: vals.map(() => budget),
    borderColor: '#D85A30', borderDash: [6, 3], borderWidth: 1.5,
    pointRadius: 0, fill: false, tension: 0
  });
  if (trendChart) trendChart.destroy();
  trendChart = new Chart(document.getElementById('trendChart'), {
    type: 'line', data: { labels, datasets },
    options: {
      responsive: true, maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: ctx => ctx.dataset.label === cat ? `${cat}: ${fmt(ctx.raw)}` : ctx.dataset.label === 'Budget' ? `Budget: ${fmt(ctx.raw)}` : `Avg: ${fmt(ctx.raw)}` } }
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 11 }, maxRotation: 45, color: () => chartTheme().fg } },
        y: {
          grid: { color: () => chartTheme().grid }, border: { display: false },
          ticks: { font: { size: 11 }, callback: v => '$' + (v >= 1000 ? (v / 1000).toFixed(0) + 'k' : v), color: () => chartTheme().fg }
        }
      }
    }
  });
  const badge = document.getElementById('trendAvgBadge');
  if (badge) badge.textContent = `avg ${fmt(avg)}/mo`;
}

function buildStackedCatChart() {
  // get top 6 expense categories by total
  const totals = {};
  allTx.filter(t => t.type === 'expense' && t.category).forEach(t => {
    totals[t.category] = (totals[t.category] || 0) + Math.abs(t.amount);
  });
  const topCats = Object.entries(totals).sort((a, b) => b[1] - a[1]).slice(0, 6).map(e => e[0]);
  // get monthly labels
  const monthKeys = [...new Set(allTx.filter(t => t.type === 'expense' && t.dateObj).map(t => {
    const d = t.dateObj; return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }))].sort();
  const labels = monthKeys.map(k => { const [y, m] = k.split('-'); return new Date(+y, +m - 1, 1).toLocaleString('default', { month: 'short', year: '2-digit' }); });
  const byCatMonth = expenseByCatMonth();
  const datasets = topCats.map(cat => {
    const color = getCatColor(cat);
    const data = monthKeys.map(mk => byCatMonth[cat]?.[mk] || 0);
    return { label: cat, data, backgroundColor: color + 'cc', borderColor: color, borderWidth: 1, borderRadius: 2 };
  });
  if (stackedCatChart) stackedCatChart.destroy();
  stackedCatChart = new Chart(document.getElementById('stackedCatChart'), {
    type: 'bar', data: { labels, datasets },
    options: {
      responsive: true, maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            footer: items => `Total: ${fmt(items.reduce((s, i) => s + i.raw, 0))}`
          }
        }
      },
      scales: {
        x: { stacked: true, grid: { display: false }, ticks: { font: { size: 11 }, maxRotation: 45, autoSkip: monthKeys.length > 12, color: () => chartTheme().fg } },
        y: {
          stacked: true, grid: { color: () => chartTheme().grid }, border: { display: false },
          ticks: { font: { size: 11 }, callback: v => '$' + (v >= 1000 ? (v / 1000).toFixed(0) + 'k' : v), color: () => chartTheme().fg }
        }
      }
    }
  });
  document.getElementById('stackedLegend').innerHTML = topCats.map(c =>
    `<span class="legend-item"><span class="legend-dot" style="background:${getCatColor(c)}"></span>${esc(c)}</span>`).join('');
}

function buildYoyChart() {
  const metric = document.getElementById('yoyMetric')?.value || 'expense';
  const years = [...new Set(allTx.filter(t => t.type !== 'transfer' && t.dateObj).map(t => t.dateObj.getFullYear()))].sort();
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const palette = ['#378ADD', '#D85A30', '#1D9E75', '#533AB7', '#BA7517', '#D4537E'];
  // one pass: income / expense per year per month
  const sums = {};
  for (const t of allTx) {
    if (t.type === 'transfer' || !t.dateObj) continue;
    const row = sums[t.dateObj.getFullYear()] || (sums[t.dateObj.getFullYear()] = Array.from({ length: 12 }, () => ({ income: 0, expense: 0 })));
    if (t.type === 'income') row[t.dateObj.getMonth()].income += t.amount;
    else row[t.dateObj.getMonth()].expense += Math.abs(t.amount);
  }
  const datasets = years.map((yr, i) => {
    const col = palette[i % palette.length];
    const data = months.map((_, mi) => {
      const s = sums[yr][mi];
      return metric === 'income' ? s.income : metric === 'net' ? s.income - s.expense : s.expense;
    });
    return {
      label: String(yr), data, borderColor: col, backgroundColor: col + '18',
      fill: false, tension: .3, pointRadius: 4, pointBackgroundColor: col,
      pointBorderColor: '#fff', pointBorderWidth: 2, borderWidth: 2
    };
  });
  if (yoyChart) yoyChart.destroy();
  yoyChart = new Chart(document.getElementById('yoyChart'), {
    type: 'line', data: { labels: months, datasets },
    options: {
      responsive: true, maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { title: items => `${items[0].label} — ${metric.charAt(0).toUpperCase() + metric.slice(1)}` } }
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 11 }, color: () => chartTheme().fg } },
        y: {
          grid: { color: () => chartTheme().grid }, border: { display: false },
          ticks: { font: { size: 11 }, callback: v => (v < 0 ? '-' : '') + '$' + (Math.abs(v) >= 1000 ? (Math.abs(v) / 1000).toFixed(0) + 'k' : Math.abs(v)), color: () => chartTheme().fg }
        }
      }
    }
  });
  document.getElementById('yoyLegend').innerHTML = datasets.map(ds =>
    `<span class="legend-item"><span class="legend-dot" style="background:${ds.borderColor}"></span>${ds.label}</span>`).join('');
  if (document.getElementById('yoyMetric')) document.getElementById('yoyMetric').onchange = buildYoyChart;
}

function buildTopPayees() {
  const totals = {};
  allTx.filter(t => t.type === 'expense' && t.combined).forEach(t => {
    const k = t.combined.toLowerCase().trim();
    if (!totals[k]) totals[k] = { payee: t.combined, amount: 0, count: 0 };
    totals[k].amount += Math.abs(t.amount); totals[k].count++;
  });
  const sorted = Object.values(totals).sort((a, b) => b.amount - a.amount).slice(0, 10);
  const max = sorted[0] ? sorted[0].amount : 1;
  const wrap = document.getElementById('topPayeesList');
  if (!wrap) return;
  wrap.innerHTML = sorted.map((p, i) => `
<div style="min-width:0">
  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
    <span style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1" title="${esc(p.payee)}">${esc(p.payee)}</span>
    <span style="font-size:12px;color:var(--text3);white-space:nowrap">${p.count}×</span>
    <span style="font-size:13px;font-weight:500;color:#D85A30;white-space:nowrap">${fmt(p.amount)}</span>
  </div>
  <div class="cat-bar"><div class="cat-bar-fill" style="width:${Math.round(p.amount / max * 100)}%;background:#D85A30"></div></div>
</div>`).join('<div style="height:2px"></div>');
}

function buildAvgCatList() {
  // months active per category
  const catMonths = {}; const catTotals = {};
  allTx.filter(t => t.type === 'expense' && t.category && t.dateObj).forEach(t => {
    const c = t.category; const k = `${t.dateObj.getFullYear()}-${String(t.dateObj.getMonth() + 1).padStart(2, '0')}`;
    if (!catMonths[c]) catMonths[c] = new Set();
    catMonths[c].add(k);
    catTotals[c] = (catTotals[c] || 0) + Math.abs(t.amount);
  });
  const avgs = Object.keys(catTotals).map(c => ({
    name: c, avg: catTotals[c] / (catMonths[c]?.size || 1), total: catTotals[c]
  })).sort((a, b) => b.avg - a.avg).slice(0, 8);
  const max = avgs[0] ? avgs[0].avg : 1;
  const wrap = document.getElementById('avgCatList');
  if (!wrap) return;
  wrap.innerHTML = avgs.map(a => `
<div style="min-width:0">
  <div style="display:flex;justify-content:space-between;gap:8px">
    <span style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(a.name)}</span>
    <span style="font-size:13px;font-weight:500;color:var(--text2);white-space:nowrap">${fmt(a.avg)}/mo</span>
  </div>
  <div class="cat-bar"><div class="cat-bar-fill" style="width:${Math.round(a.avg / max * 100)}%;background:${getCatColor(a.name)}"></div></div>
</div>`).join('<div style="height:2px"></div>');
}

// ═══════════════════════════════════════════════════════
// FORECAST
// ═══════════════════════════════════════════════════════
function buildForecastChart() {
  // Populate category selector (All + individual cats)
  const allCats = [...new Set(allTx.filter(t => t.type === 'expense' && t.category).map(t => getCatParent(t.category)))].sort();
  const sel = document.getElementById('forecastCatSel');
  const monthsSel = document.getElementById('forecastMonths');
  if (!sel || !monthsSel) return;
  const prev = sel.value;
  sel.innerHTML = `<option value="__all__"${prev === '__all__' || !prev ? ' selected' : ''}>All expenses</option>`
    + allCats.map(c => `<option value="${esc(c)}"${c === prev ? ' selected' : ''}>${esc(c)}</option>`).join('');
  if (!sel.value) sel.value = '__all__';
  sel.onchange = buildForecastChart;
  monthsSel.onchange = buildForecastChart;

  const catFilter = sel.value;
  const ahead = +monthsSel.value || 6;

  // Build monthly actuals
  const monthMap = {};
  allTx.filter(t => t.type === 'expense' && t.dateObj).forEach(t => {
    const parent = getCatParent(t.category || '');
    if (catFilter !== '__all__' && parent !== catFilter) return;
    const d = t.dateObj;
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    monthMap[k] = (monthMap[k] || 0) + Math.abs(t.amount);
  });
  // every month from the first to the last month with any spending — months with none count as $0
  // (otherwise gaps squash the timeline and distort the trend)
  const monthKeys = [];
  const spanned = allTx.filter(t => t.type === 'expense' && t.dateObj).map(t => monthKey(t.dateObj)).sort();
  if (Object.keys(monthMap).length) {
    let [y, m] = spanned[0].split('-').map(Number);
    const last = spanned[spanned.length - 1];
    for (; ;) {
      const k = `${y}-${String(m).padStart(2, '0')}`;
      monthKeys.push(k); monthMap[k] = monthMap[k] || 0;
      if (k >= last) break;
      if (++m > 12) { m = 1; y++; }
    }
  }
  if (monthKeys.length < 2) {
    const el = document.getElementById('forecastSummary');
    if (el) el.innerHTML = '<div style="font-size:13px;color:var(--text4);">Not enough data to forecast — need at least 2 months of history.</div>';
    if (forecastChart) { forecastChart.destroy(); forecastChart = null; }
    return;
  }

  const actuals = monthKeys.map(k => monthMap[k]);

  // Weighted moving average — last 3 months, recent months weighted more
  function weightedAvg(vals) {
    const n = Math.min(3, vals.length);
    const slice = vals.slice(-n);
    const weights = slice.map((_, i) => i + 1); // 1,2,3 (most recent = highest)
    const total = weights.reduce((s, w) => s + w, 0);
    return slice.reduce((s, v, i) => s + v * weights[i], 0) / total;
  }

  // Standard deviation of last N months
  function stdDev(vals, n = 6) {
    const slice = vals.slice(-Math.min(n, vals.length));
    const mean = slice.reduce((s, v) => s + v, 0) / slice.length;
    return Math.sqrt(slice.reduce((s, v) => s + (v - mean) ** 2, 0) / slice.length);
  }

  // Month arithmetic
  function addMonths(ym, n) {
    let [y, m] = ym.split('-').map(Number);
    m += n;
    while (m > 12) { m -= 12; y++; }
    return `${y}-${String(m).padStart(2, '0')}`;
  }
  function monthLabel(ym) {
    const [y, m] = ym.split('-');
    return new Date(+y, +m - 1, 1).toLocaleString('default', { month: 'short', year: '2-digit' });
  }

  // Simple linear trend from last 6 months
  const trendWindow = Math.min(6, actuals.length);
  const trendData = actuals.slice(-trendWindow);
  const n = trendData.length;
  const xMean = (n - 1) / 2;
  const yMean = trendData.reduce((s, v) => s + v, 0) / n;
  const slope = trendData.reduce((s, v, i) => s + (i - xMean) * (v - yMean), 0) / trendData.reduce((s, _, i) => s + (i - xMean) ** 2, 0) || 0;

  const sd = stdDev(actuals);
  const base = weightedAvg(actuals);

  // Project forward
  const forecastMonths = [];
  const forecastVals = [];
  const upperBand = [];
  const lowerBand = [];
  const lastMonthKey = monthKeys[monthKeys.length - 1];
  for (let i = 1; i <= ahead; i++) {
    const mk = addMonths(lastMonthKey, i);
    const projected = Math.max(0, base + slope * i);
    forecastMonths.push(mk);
    forecastVals.push(Math.round(projected));
    upperBand.push(Math.round(projected + sd));
    lowerBand.push(Math.round(Math.max(0, projected - sd)));
  }

  // Budget line if applicable
  let budgetLine = null;
  if (catFilter !== '__all__') {
    const bm = budgetMonthly(catFilter);
    if (bm) budgetLine = forecastMonths.map(() => bm);
  }

  // Combined labels and data
  const allLabels = [...monthKeys, ...forecastMonths];
  const historicalData = [...actuals, ...forecastMonths.map(() => null)];
  const projectedData = [...monthKeys.map(() => null), ...forecastVals];
  // connect last actual to first forecast
  projectedData[monthKeys.length - 1] = actuals[actuals.length - 1];
  // indexed by data point: hide the joining point on the last actual month, show forecast points
  const projectedRadius = allLabels.map((_, i) => i < monthKeys.length ? 0 : 4);
  const upperData = [...monthKeys.map(() => null), ...upperBand];
  const lowerData = [...monthKeys.map(() => null), ...lowerBand];

  const datasets = [
    {
      label: 'Actual', data: historicalData, borderColor: '#378ADD', backgroundColor: 'rgba(55,138,221,.08)',
      fill: true, tension: .3, pointRadius: 3, pointBackgroundColor: '#378ADD',
      pointBorderColor: '#fff', pointBorderWidth: 1.5, borderWidth: 2
    },
    {
      label: 'Forecast', data: projectedData, borderColor: '#BA7517', borderDash: [6, 3],
      backgroundColor: 'transparent', fill: false, tension: .3,
      pointRadius: projectedRadius,
      pointBackgroundColor: '#BA7517', pointBorderColor: '#fff', pointBorderWidth: 1.5, borderWidth: 2
    },
    {
      label: 'Upper band', data: upperData, borderColor: 'rgba(186,117,23,.25)',
      backgroundColor: 'rgba(186,117,23,.08)', fill: '+1', tension: .3,
      pointRadius: 0, borderWidth: 1, borderDash: [2, 3]
    },
    {
      label: 'Lower band', data: lowerData, borderColor: 'rgba(186,117,23,.25)',
      backgroundColor: 'rgba(186,117,23,.08)', fill: false, tension: .3,
      pointRadius: 0, borderWidth: 1, borderDash: [2, 3]
    },
  ];
  if (budgetLine) datasets.push({
    label: `Budget (${fmt(budgetLine[0])}/mo)`,
    data: [...monthKeys.map(() => budgetLine[0]), ...budgetLine],
    borderColor: '#D85A30', borderDash: [5, 3], borderWidth: 1.5,
    pointRadius: 0, fill: false, tension: 0
  });

  if (forecastChart) forecastChart.destroy();
  const el = document.getElementById('forecastChart'); if (!el) return;
  forecastChart = new Chart(el, {
    type: 'line',
    data: { labels: allLabels.map(monthLabel), datasets },
    options: {
      responsive: true, maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          display: true, position: 'top', labels: {
            font: { size: 11 }, boxWidth: 10, padding: 10,
            filter: item => item.datasetIndex <= 1 || (budgetLine && item.datasetIndex === 4),
            color: () => chartTheme().fg
          }
        },
        tooltip: {
          callbacks: {
            label: ctx => {
              if (ctx.raw === null) return null;
              return `${ctx.dataset.label}: ${fmt(ctx.raw)}`;
            },
            afterBody: items => {
              const fIdx = items.findIndex(i => i.datasetIndex === 1 && i.raw !== null);
              if (fIdx >= 0) {
                const u = items.find(i => i.datasetIndex === 2)?.raw;
                const l = items.find(i => i.datasetIndex === 3)?.raw;
                if (u && l) return [`Range: ${fmt(l)} – ${fmt(u)}`];
              }
            }
          }
        }
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 11 }, maxRotation: 45, autoSkip: allLabels.length > 14, color: () => chartTheme().fg } },
        y: {
          grid: { color: () => chartTheme().grid }, border: { display: false },
          ticks: { font: { size: 11 }, callback: v => '$' + (v >= 1000 ? (v / 1000).toFixed(0) + 'k' : v), color: () => chartTheme().fg }
        }
      }
    }
  });

  // Summary cards
  const avgForecast = forecastVals.reduce((s, v) => s + v, 0) / forecastVals.length;
  const avgActual = actuals.slice(-3).reduce((s, v) => s + v, 0) / Math.min(3, actuals.length);
  const change = avgActual > 0 ? ((avgForecast - avgActual) / avgActual * 100) : 0;
  const sumEl = document.getElementById('forecastSummary');
  if (sumEl) sumEl.innerHTML = `
<div class="metric" style="flex:1"><div class="metric-label">Avg actual (last 3mo)</div><div class="metric-value expense">${fmt(avgActual)}</div></div>
<div class="metric" style="flex:1"><div class="metric-label">Avg forecast</div><div class="metric-value" style="color:#BA7517">${fmt(avgForecast)}</div></div>
<div class="metric" style="flex:1"><div class="metric-label">Projected trend</div><div class="metric-value ${change > 5 ? 'expense' : change < -5 ? 'income' : ''}">${change >= 0 ? '+' : ''}${change.toFixed(1)}%</div></div>
<div class="metric" style="flex:1"><div class="metric-label">Forecast range</div><div class="metric-value" style="font-size:14px">${fmt(lowerBand[0])} – ${fmt(upperBand[0])}</div></div>`;
}

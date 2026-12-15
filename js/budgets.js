// ═══════════════════════════════════════════════════════
// BUDGETS PAGE
// ═══════════════════════════════════════════════════════
let budgetChart = null;
// Budget helpers defined earlier — see below fmt()

let budgetPeriodMode = 'week', budgetPeriodIndex = 0, budgetPeriodList = [], budgetActivePeriod = null;

function buildBudgetPeriodList() {
  if (budgetPeriodMode === 'all') { budgetPeriodList = ['All time']; budgetPeriodIndex = 0; budgetActivePeriod = null; return; }
  const keys = new Set(allTx.filter(t => t.type !== 'transfer' && t.dateObj).map(t => {
    const d = t.dateObj;
    if (budgetPeriodMode === 'year') return String(d.getFullYear());
    if (budgetPeriodMode === 'week') return isoWeek(d);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }));
  budgetPeriodList = [...keys].filter(Boolean).sort();
  // always default to the most recent period
  budgetPeriodIndex = budgetPeriodList.length - 1;
  budgetActivePeriod = budgetPeriodList[budgetPeriodIndex] || null;
}

function budgetPKey(t) {
  if (!t.dateObj) return null;
  const d = t.dateObj;
  if (budgetPeriodMode === 'year') return String(d.getFullYear());
  if (budgetPeriodMode === 'week') return isoWeek(d);
  if (budgetPeriodMode === 'month') return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  return null;
}

function budgetPLabel(key) {
  if (!key || key === 'All time') return 'All time';
  if (budgetPeriodMode === 'year') return key;
  if (budgetPeriodMode === 'week') { const [y, w] = key.split('-W'); return `Week ${w}, ${y}`; }
  const [y, m] = key.split('-');
  return new Date(+y, +m - 1, 1).toLocaleString('default', { month: 'long', year: 'numeric' });
}

function renderBudgetPeriodNav() {
  const nav = document.getElementById('budgetPeriodNav');
  if (!nav) return;
  const isAll = budgetPeriodMode === 'all';
  nav.style.display = isAll ? 'none' : 'flex';
  if (!isAll) {
    document.getElementById('budgetPeriodLabel').textContent = budgetActivePeriod ? budgetPLabel(budgetActivePeriod) : '—';
    document.getElementById('budgetPeriodPrev').disabled = budgetPeriodIndex <= 0;
    document.getElementById('budgetPeriodNext').disabled = budgetPeriodIndex >= budgetPeriodList.length - 1;
  }
}

document.querySelectorAll('#budgetPeriodTabs .period-tab').forEach(btn => btn.onclick = () => {
  document.querySelectorAll('#budgetPeriodTabs .period-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active'); budgetPeriodMode = btn.dataset.bperiod;
  buildBudgetPeriodList(); renderBudgetPeriodNav(); renderBudgetList(); buildBudgetChart(); buildBudgetInsights(); buildBudgetTxCard();
});
document.getElementById('budgetPeriodPrev').onclick = () => {
  if (budgetPeriodIndex > 0) {
    budgetPeriodIndex--; budgetActivePeriod = budgetPeriodList[budgetPeriodIndex];
    renderBudgetPeriodNav(); renderBudgetList(); buildBudgetChart(); buildBudgetTxCard();
  }
};
document.getElementById('budgetPeriodNext').onclick = () => {
  if (budgetPeriodIndex < budgetPeriodList.length - 1) {
    budgetPeriodIndex++; budgetActivePeriod = budgetPeriodList[budgetPeriodIndex];
    renderBudgetPeriodNav(); renderBudgetList(); buildBudgetChart(); buildBudgetTxCard();
  }
};

function getBudgetSpend() {
  const spend = {};
  allTx.filter(t => t.type === 'expense' && (budgetPeriodMode === 'all' || !budgetActivePeriod || budgetPKey(t) === budgetActivePeriod)).forEach(t => {
    const k = t.category || 'Unset';
    spend[k] = (spend[k] || 0) + Math.abs(t.amount);
    const parent = categories.find(c => (c.subs || []).includes(k));
    if (parent) spend[parent.name] = (spend[parent.name] || 0) + Math.abs(t.amount);
  });
  return { spend };
}

// Convert a budget entry to the limit for the current view period.
// Uses the entry's own frequency where it matches the view (a monthly target in month view
// is used as-is), so this agrees with budgetMonthly() used by the insights section.
function budgetLimit(cat) {
  const e = budgetEntry(cat);
  if (!e.weekly && !e.monthly) return null;
  if (budgetPeriodMode === 'week') return budgetWeekly(cat);
  if (budgetPeriodMode === 'month') return budgetMonthly(cat);
  if (budgetPeriodMode === 'year') return budgetMonthly(cat) * 12;
  // all time: weekly limit × number of weeks that have data
  const weeks = new Set(allTx.filter(t => t.type !== 'transfer' && t.dateObj).map(t => isoWeek(t.dateObj))).size || 1;
  return budgetWeekly(cat) * weeks;
}

function renderBudgetCatSel() {
  const sel = document.getElementById('budgetCatSel');
  const cats = [];
  categories.forEach(c => { cats.push({ name: c.name, indent: false }); (c.subs || []).forEach(s => cats.push({ name: s, indent: true })); });
  sel.innerHTML = cats.map(({ name, indent }) => `<option value="${esc(name)}">${indent ? '\u00a0\u00a0' : ''} ${esc(name)}</option>`).join('');
}

function renderBudgetList() {
  renderBudgetPeriodNav();
  const wrap = document.getElementById('budgetList');
  const { spend } = getBudgetSpend();
  const viewLabel = budgetPeriodMode === 'week' ? 'weekly' : budgetPeriodMode === 'month' ? 'monthly' : budgetPeriodMode === 'year' ? 'annual' : 'all time';
  const cats = Object.keys(budgets);

  // Summary
  const totalBudget = cats.reduce((s, cat) => { const l = budgetLimit(cat); return l ? s + l : s; }, 0);
  const totalSpend = cats.reduce((s, cat) => s + (spend[cat] || 0), 0);
  const summaryEl = document.getElementById('budgetSummary');
  if (summaryEl && cats.length) {
    summaryEl.innerHTML = `
  <div class="metric" style="flex:1"><div class="metric-label">Budget (${viewLabel})</div><div class="metric-value">${fmt(totalBudget)}</div></div>
  <div class="metric" style="flex:1"><div class="metric-label">Total spent</div><div class="metric-value expense">${fmt(totalSpend)}</div></div>
  <div class="metric" style="flex:1"><div class="metric-label">${totalSpend > totalBudget ? 'Over by' : 'Remaining'}</div><div class="metric-value ${totalSpend > totalBudget ? 'expense' : 'income'}">${fmt(Math.abs(totalBudget - totalSpend))}</div></div>`;
  } else if (summaryEl) summaryEl.innerHTML = '';

  if (!cats.length) {
    wrap.innerHTML = '<div style="color:var(--text4);font-size:13px;padding:1rem 0;">No budget targets set yet — add one below.</div>'; return;
  }

  const budgetChartLabel = document.getElementById('budgetChartLabel');
  if (budgetChartLabel) budgetChartLabel.textContent = `Showing ${viewLabel} limits`;

  wrap.innerHTML = cats.map(cat => {
    const e = budgetEntry(cat);
    const limit = budgetLimit(cat);
    if (!limit) return '';
    const used = spend[cat] || 0;
    const pct = limit > 0 ? Math.round((used / limit) * 100) : 0; // the bar width is capped, the figure is not
    const over = used > limit; const near = pct >= 80 && !over;
    const barColor = over ? 'var(--neg)' : near ? 'var(--warn)' : 'var(--pos)';
    const barFill = over ? 'var(--neg-fill)' : near ? 'var(--warn-fill)' : 'var(--pos-fill)';
    // show both weekly and monthly for context
    const freqLabel = e.weekly && !e.monthly ? `Weekly: ${fmt(e.weekly)}`
      : e.monthly && !e.weekly ? `Monthly: ${fmt(e.monthly)}`
        : `Weekly: ${fmt(budgetWeekly(cat))} · Monthly: ${fmt(budgetMonthly(cat))}`;
    return `<div class="budget-item">
  <div class="budget-header">
    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
      <span class="budget-name">${esc(cat)}</span>
      <span style="width:8px;height:8px;border-radius:50%;background:${getCatColor(cat)};display:inline-block;flex-shrink:0;"></span>
      <span style="font-size:11px;color:var(--text4);">${freqLabel}</span>
      ${over ? '<span style="font-size:11px;background:var(--exp-badge-bg);color:var(--neg);padding:1px 6px;border-radius:99px;">Over</span>' : near ? '<span style="font-size:11px;background:color-mix(in srgb,var(--warn) 15%,var(--bg2));color:var(--warn);padding:1px 6px;border-radius:99px;">Near limit</span>' : ''}
    </div>
    <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
      <span class="budget-amounts">
        <span style="color:${over ? barColor : 'var(--label)'};font-weight:600">${fmt(used)}</span>
        <span style="color:var(--text4)"> / ${fmt(limit)}</span>
      </span>
      <button class="btn btn-xs edit-budget">Edit</button>
      <button class="btn btn-xs btn-danger del-budget" data-cat="${esc(cat)}">Remove</button>
    </div>
  </div>
  <div class="budget-bar-track"><div class="budget-bar-fill" style="width:${Math.min(100, pct)}%;background:${barFill};"></div></div>
  <div class="budget-pct" style="color:${barColor}">${over ? `${fmt(used - limit)} over (${pct}%)` : pct === 0 ? 'No spending recorded' : `${pct}% used — ${fmt(limit - used)} remaining`}</div>
  <div class="budget-edit-row" style="display:none;">
    <span style="font-size:12px;color:var(--text3);">Update:</span>
    <select class="edit-freq-sel">
      <option value="weekly"${!e.monthly ? ' selected' : ''}>Weekly</option>
      <option value="monthly"${e.monthly ? ' selected' : ''}>Monthly</option>
    </select>
    <input type="number" class="edit-amt-inp" placeholder="Amount" min="0" step="10"
      value="${e.monthly || e.weekly || ''}">
    <button class="btn btn-primary btn-xs save-budget-edit" data-cat="${esc(cat)}">Save</button>
    <button class="btn btn-xs cancel-budget-edit">Cancel</button>
  </div>
</div>`;
  }).join('');
  wrap.querySelectorAll('.del-budget').forEach(btn => btn.onclick = () => {
    const cat = btn.dataset.cat, prev = budgets[cat];
    const refresh = () => { saveState(); renderBudgetList(); buildBudgetChart(); buildBudgetInsights(); };
    delete budgets[cat]; refresh();
    toast(`Removed budget for ${cat}.`, { action: { label: 'Undo', fn: () => { budgets[cat] = prev; refresh(); } } });
  });

  // Save edit
  wrap.querySelectorAll('.save-budget-edit').forEach(btn => {
    btn.onclick = () => {
      const cat = btn.dataset.cat;
      const row = btn.closest('.budget-edit-row');
      const freq = row.querySelector('.edit-freq-sel').value;
      const amt = parseFloat(row.querySelector('.edit-amt-inp').value);
      if (isNaN(amt) || amt <= 0) { toast('Enter an amount above zero.', { type: 'error' }); return; }
      const existing = budgetEntry(cat);
      if (freq === 'weekly') budgets[cat] = { weekly: amt, monthly: existing.monthly };
      else budgets[cat] = { weekly: existing.weekly, monthly: amt };
      saveState(); renderBudgetList(); buildBudgetChart(); buildBudgetInsights();
    };
  });

  // Open / cancel edit
  wrap.querySelectorAll('.edit-budget').forEach(btn => btn.onclick = () => toggleBudgetEdit(btn));
  wrap.querySelectorAll('.cancel-budget-edit').forEach(btn => {
    btn.onclick = () => {
      const item = btn.closest('.budget-item');
      item.querySelector('.budget-edit-row').style.display = 'none';
      item.querySelector('.edit-budget').textContent = 'Edit';
    };
  });
}

// Toggle edit row visibility
function toggleBudgetEdit(btn) {
  const row = btn.closest('.budget-item')?.querySelector('.budget-edit-row');
  if (!row) return;
  const open = row.style.display === 'none' || row.style.display === '';
  row.style.display = open ? 'flex' : 'none';
  btn.textContent = open ? 'Cancel edit' : 'Edit';
  if (open) {
    const inp = row.querySelector('.edit-amt-inp');
    if (inp) inp.focus();
  }
}

function buildBudgetChart() {
  const { spend } = getBudgetSpend();
  const cats = Object.keys(budgets).filter(c => budgetLimit(c) !== null);
  if (!cats.length) { if (budgetChart) { budgetChart.destroy(); budgetChart = null; } return; }
  const budgetVals = cats.map(c => budgetLimit(c) || 0);
  const spendVals = cats.map(c => spend[c] || 0);
  const barColors = cats.map((_, i) => spendVals[i] > budgetVals[i] ? sys('neg-fill') : spendVals[i] / budgetVals[i] > .8 ? sys('warn-fill') : sys('pos-fill'));
  if (budgetChart) budgetChart.destroy();
  const el = document.getElementById('budgetChart'); if (!el) return;
  budgetChart = new Chart(el, {
    type: 'bar',
    data: {
      labels: cats, datasets: [
        { label: 'Budget', data: budgetVals, backgroundColor: () => chartTheme().grid, borderColor: () => chartTheme().zero, borderWidth: 1, borderRadius: 4, borderSkipped: false, barPercentage: .45, categoryPercentage: .8 },
        { label: 'Spent', data: spendVals, backgroundColor: barColors, borderColor: barColors, borderWidth: 0, borderRadius: 4, borderSkipped: false, barPercentage: .45, categoryPercentage: .8 },
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { position: 'top', labels: { font: { size: 11 }, boxWidth: 10, padding: 12 } },
        tooltip: { callbacks: { label: ctx => `${ctx.dataset.label}: ${fmt(ctx.raw)}` } }
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 11 }, color: () => chartTheme().fg } },
        y: { grid: { color: () => chartTheme().grid }, border: { display: false }, ticks: { font: { size: 11 }, callback: fmtAxis, color: () => chartTheme().fg } }
      }
    }
  });
}

// ── Budget Insights ─────────────────────────────────────────────────────────

function buildBudgetInsights() {
  const cats = Object.keys(budgets).filter(c => budgetLimit(c) !== null);
  if (!cats.length) {
    const s = document.getElementById('budgetInsightsSummary');
    const a = document.getElementById('budgetAlerts');
    if (s) s.innerHTML = ''; if (a) a.innerHTML = '';
    return;
  }

  // Build month list from all transactions
  const monthKeys = [...new Set(allTx.filter(t => t.type === 'expense' && t.dateObj).map(t => {
    const d = t.dateObj; return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }))].sort();

  // Per-category, per-month spend
  const catMonthSpend = {};
  cats.forEach(cat => { catMonthSpend[cat] = {}; });
  allTx.filter(t => t.type === 'expense' && t.dateObj).forEach(t => {
    const cat = t.category || '';
    const mk = `${t.dateObj.getFullYear()}-${String(t.dateObj.getMonth() + 1).padStart(2, '0')}`;
    // Direct match — transaction category is itself a budget category
    if (catMonthSpend[cat] !== undefined) {
      catMonthSpend[cat][mk] = (catMonthSpend[cat][mk] || 0) + Math.abs(t.amount);
    }
    // Parent rollup — transaction category is a subcategory; accumulate to its main category
    const parent = categories.find(c => (c.subs || []).includes(cat));
    if (parent && catMonthSpend[parent.name] !== undefined) {
      catMonthSpend[parent.name][mk] = (catMonthSpend[parent.name][mk] || 0) + Math.abs(t.amount);
    }
  });

  // Stats: months over, months near, worst overspend
  let totalOver = 0, totalNear = 0, worstCat = '', worstAmt = 0;
  const overCats = [];
  cats.forEach(cat => {
    const monthlyLim = budgetMonthly(cat);
    if (!monthlyLim) return;
    let catOver = 0;
    monthKeys.forEach(mk => {
      const spent = catMonthSpend[cat][mk] || 0;
      if (spent > monthlyLim) catOver++;
    });
    if (catOver > 0) { overCats.push({ cat, catOver }); totalOver += catOver; }
    // worst single-month overspend
    monthKeys.forEach(mk => {
      const spent = catMonthSpend[cat][mk] || 0;
      const overage = spent - monthlyLim;
      if (overage > worstAmt) { worstAmt = overage; worstCat = cat; }
    });
  });

  // Summary metrics
  const summaryEl = document.getElementById('budgetInsightsSummary');
  if (summaryEl) {
    const trackedMonths = monthKeys.length || 1;
    summaryEl.innerHTML = `
  <div class="metric" style="flex:1"><div class="metric-label">Months tracked</div><div class="metric-value">${trackedMonths}</div></div>
  <div class="metric" style="flex:1"><div class="metric-label">Budget categories</div><div class="metric-value">${cats.length}</div></div>
  <div class="metric" style="flex:1"><div class="metric-label">Over-budget instances</div><div class="metric-value ${totalOver > 0 ? 'expense' : ''}">${totalOver}</div></div>
  ${worstCat ? `<div class="metric" style="flex:1"><div class="metric-label">Biggest overspend</div><div class="metric-value expense" style="font-size:15px;">${esc(worstCat)} +${fmt(worstAmt)}</div></div>` : ''}`;
  }

  // Alerts
  const alertsEl = document.getElementById('budgetAlerts');
  if (alertsEl) {
    if (!overCats.length) {
      alertsEl.innerHTML = `<div style="font-size:13px;color:var(--pos);padding:10px 14px;background:color-mix(in srgb,var(--pos-fill) 10%,var(--bg2));border-radius:8px;border:1px solid color-mix(in srgb,var(--pos-fill) 20%,var(--bg2));">${icon('circle-check')} All categories are within budget across all tracked months.</div>`;
    } else {
      // Current month alert
      const curMk = monthKeys[monthKeys.length - 1];
      const curAlerts = [];
      cats.forEach(cat => {
        const monthlyLim = budgetMonthly(cat);
        if (!monthlyLim) return;
        const spent = catMonthSpend[cat][curMk] || 0;
        const pct = spent / monthlyLim * 100;
        if (spent > monthlyLim) curAlerts.push({ cat, spent, limit: monthlyLim, pct, over: true });
        else if (pct >= 80) curAlerts.push({ cat, spent, limit: monthlyLim, pct, over: false });
      });
      const curMonthLabel = curMk ? new Date(+curMk.split('-')[0], +curMk.split('-')[1] - 1, 1).toLocaleString('default', { month: 'long', year: 'numeric' }) : '';
      alertsEl.innerHTML = (curAlerts.length
        ? curAlerts.map(a => `
      <div class="budget-alert ${a.over ? 'over' : 'near'}">
        <span class="budget-alert-icon" style="color:${a.over ? 'var(--neg)' : 'var(--warn)'}">${icon('alert', { size: 18 })}</span>
        <div class="budget-alert-text">
          <div class="budget-alert-title">${esc(a.cat)} — ${a.over ? 'Over budget' : 'Near limit'} in ${curMonthLabel}</div>
          Spent ${fmt(a.spent)} of ${fmt(a.limit)} limit (${Math.round(a.pct)}%)${a.over ? ` · ${fmt(a.spent - a.limit)} over` : ''}
        </div>
      </div>`).join('')
        : `<div style="font-size:13px;color:var(--pos);padding:8px 12px;background:color-mix(in srgb,var(--pos-fill) 10%,var(--bg2));border-radius:8px;">${icon('circle-check')} No budget alerts for ${curMonthLabel}.</div>`)
        + overCats.map(({ cat, catOver }) => `
    <div class="budget-alert over" style="margin-top:6px;">
      <span class="budget-alert-icon" style="color:var(--label-2)">${icon('insights', { size: 18 })}</span>
      <div class="budget-alert-text">
        <div class="budget-alert-title">${esc(cat)} — over budget ${catOver} time${catOver !== 1 ? 's' : ''} historically</div>
        Monthly limit: ${fmt(budgetMonthly(cat) || 0)} · Consider raising the budget or reducing spending.
      </div>
    </div>`).join('');
    }
  }

  // Populate category selector
  const sel = document.getElementById('budgetInsightCatSel');
  if (sel) {
    const prev = sel.value;
    sel.innerHTML = cats.map(c => `<option value="${esc(c)}"${c === prev ? ' selected' : ''}>${esc(c)}</option>`).join('');
    if (!sel.value && cats.length) sel.value = cats[0];
    sel.onchange = () => buildBudgetInsightChart(catMonthSpend, monthKeys);
  }

  buildBudgetInsightChart(catMonthSpend, monthKeys);
  buildBudgetHeatmap(cats, catMonthSpend, monthKeys);
}

function buildBudgetInsightChart(catMonthSpend, monthKeys) {
  const cat = document.getElementById('budgetInsightCatSel')?.value;
  if (!cat || !monthKeys.length) { if (budgetInsightChart) { budgetInsightChart.destroy(); budgetInsightChart = null; } return; }
  const monthlyLim = budgetMonthly(cat);
  const vals = monthKeys.map(mk => catMonthSpend[cat] ? catMonthSpend[cat][mk] || 0 : 0);
  const labels = monthKeys.map(mk => { const [y, m] = mk.split('-'); return new Date(+y, +m - 1, 1).toLocaleString('default', { month: 'short', year: '2-digit' }); });
  const barColors = vals.map(v => monthlyLim ? v > monthlyLim ? sys('neg-fill') : v / monthlyLim >= .8 ? sys('warn-fill') : sys('pos-fill') : sys('pos-fill'));

  const datasets = [{
    label: 'Spent', data: vals, backgroundColor: barColors,
    borderColor: barColors,
    borderWidth: 1, borderRadius: 4, borderSkipped: false, barPercentage: .6
  }];
  if (monthlyLim) datasets.push({
    label: `Budget (${fmt(monthlyLim)}/mo)`,
    data: monthKeys.map(() => monthlyLim),
    type: 'line', borderColor: sys('accent'), borderDash: [5, 3], borderWidth: 2,
    pointRadius: 0, fill: false, tension: 0, order: -1
  });

  if (budgetInsightChart) budgetInsightChart.destroy();
  const el = document.getElementById('budgetInsightChart'); if (!el) return;
  budgetInsightChart = new Chart(el, {
    type: 'bar', data: { labels, datasets },
    options: {
      responsive: true, maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: !!monthlyLim, position: 'top', labels: { font: { size: 11 }, boxWidth: 10, padding: 10, color: () => chartTheme().fg } },
        tooltip: { callbacks: { label: ctx => `${ctx.dataset.label}: ${fmt(ctx.raw)}` } }
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 11 }, color: () => chartTheme().fg } },
        y: { grid: { color: () => chartTheme().grid }, border: { display: false }, ticks: { font: { size: 11 }, callback: fmtAxis, color: () => chartTheme().fg } }
      }
    }
  });
}

function buildBudgetHeatmap(cats, catMonthSpend, monthKeys) {
  const table = document.getElementById('budgetHeatmap');
  if (!table || !monthKeys.length || !cats.length) { if (table) table.innerHTML = ''; return; }

  const months = monthKeys.slice(-12); // last 12 months
  const monthLabels = months.map(mk => { const [y, m] = mk.split('-'); return new Date(+y, +m - 1, 1).toLocaleString('default', { month: 'short', year: '2-digit' }); });

  let html = `<tr><th class="heatmap-label">Category</th>${monthLabels.map(l => `<th class="heatmap-month">${l}</th>`).join('')}</tr>`;

  cats.forEach(cat => {
    const monthlyLim = budgetMonthly(cat);
    html += `<tr><td class="heatmap-label" style="border-bottom:none;padding:8px 10px;">${esc(cat)}</td>`;
    months.forEach(mk => {
      const spent = catMonthSpend[cat] ? catMonthSpend[cat][mk] || 0 : 0;
      if (!spent) {
        html += `<td class="heatmap-cell" style="color:var(--text4);background:transparent;">—</td>`;
        return;
      }
      let bg, fg;
      if (monthlyLim) {
        const pct = spent / monthlyLim;
        if (pct > 1) { bg = 'color-mix(in srgb, var(--neg-fill) 18%, transparent)'; fg = 'var(--neg)'; }
        else if (pct >= .8) { bg = 'color-mix(in srgb, var(--warn-fill) 18%, transparent)'; fg = 'var(--warn)'; }
        else { bg = 'color-mix(in srgb, var(--pos-fill) 14%, transparent)'; fg = 'var(--pos)'; }
      } else {
        bg = 'color-mix(in srgb, var(--accent) 10%, transparent)'; fg = 'var(--accent)';
      }
      const pctTxt = monthlyLim ? ` (${Math.round(spent / monthlyLim * 100)}%)` : '';
      html += `<td class="heatmap-cell" style="background:${bg};color:${fg};" title="${esc(cat)} · ${mk}: ${fmt(spent)}${monthlyLim ? ` / ${fmt(monthlyLim)}` : ''}${pctTxt}">${fmt(spent)}${pctTxt}</td>`;
    });
    html += '</tr>';
  });

  table.innerHTML = html;
}

// ── Budget period transactions card ─────────────────────────────────────────
let budgetTxSearch = '', budgetTxTypeFilter = '', budgetTxCatFilter = '', budgetTxPage = 1;

function buildBudgetTxCard() {
  // get transactions for the selected budget period
  let src = allTx.filter(t => t.type !== 'transfer');
  if (budgetPeriodMode !== 'all' && budgetActivePeriod) {
    src = src.filter(t => budgetPKey(t) === budgetActivePeriod);
  }
  // apply local filters
  if (budgetTxTypeFilter) src = src.filter(t => t.type === budgetTxTypeFilter);
  if (budgetTxCatFilter) src = src.filter(t => t.category === budgetTxCatFilter);
  if (budgetTxSearch) src = src.filter(t => (t.combined + t.date + (t.category || '')).toLowerCase().includes(budgetTxSearch));

  // update period label
  const titleEl = document.getElementById('budgetTxTitle');
  if (titleEl) titleEl.textContent = budgetActivePeriod && budgetPeriodMode !== 'all'
    ? `Transactions — ${budgetPLabel(budgetActivePeriod)}`
    : 'Transactions — all time';

  // update category filter options
  const cats = [...new Set(src.map(t => t.category).filter(Boolean))].sort();
  const cf = document.getElementById('budgetTxCatFilter');
  if (cf) {
    const prev = cf.value;
    cf.innerHTML = '<option value="">All categories</option>' + cats.map(c => `<option value="${esc(c)}"${c === prev ? ' selected' : ''}>${esc(c)}</option>`).join('');
  }

  const count = document.getElementById('budgetTxCount');
  if (count) count.textContent = `${src.length} transaction${src.length !== 1 ? 's' : ''}`;

  const total = src.length, pages = Math.ceil(total / PER_PAGE) || 1;
  if (budgetTxPage > pages) budgetTxPage = 1;
  const slice = src.slice((budgetTxPage - 1) * PER_PAGE, budgetTxPage * PER_PAGE);

  const acctColor = id => (ACCOUNTS.find(a => a.id === id) || { color: '#aaa' }).color;
  const acctLabel = id => (ACCOUNTS.find(a => a.id === id) || { label: id }).label;

  document.getElementById('budgetTxBody').innerHTML = slice.length
    ? slice.map(t => `<tr>
    <td style="color:var(--text3);font-size:12px">${fmtDate(t)}</td>
    <td><span class="acct-dot" style="background:${acctColor(t.account)}"></span>${acctLabel(t.account)}</td>
    <td title="${esc(t.combined)}">${esc(t.combined) || '—'}</td>
    <td style="color:var(--text2);font-size:12px">${esc(t.category) || '—'}</td>
    <td><span class="badge badge-${t.type === 'income' ? 'income' : 'expense'}">${t.type === 'income' ? 'Income' : 'Expense'}</span></td>
    <td style="text-align:right" class="${t.type === 'income' ? 'amount-inc' : 'amount-exp'}">${t.type === 'income' ? '+' : '-'}${fmt(t.amount)}</td>
  </tr>`).join('')
    : `<tr><td colspan="6" style="text-align:center;padding:1.5rem;color:var(--text4);font-size:13px">No transactions for this period</td></tr>`;

  const pg = document.getElementById('budgetTxPagination');
  if (pages <= 1) { if (pg) pg.innerHTML = ''; return; }
  pg.innerHTML = `<span>${(budgetTxPage - 1) * PER_PAGE + 1}–${Math.min(budgetTxPage * PER_PAGE, total)} of ${total}</span>
<button class="pg-btn"${budgetTxPage <= 1 ? ' disabled' : ''} id="bPgP" aria-label="Previous page">${icon('chevron-left', { size: 15 })}</button>
<button class="pg-btn"${budgetTxPage >= pages ? ' disabled' : ''} id="bPgN" aria-label="Next page">${icon('chevron-right', { size: 15 })}</button>`;
  document.getElementById('bPgP').onclick = () => { budgetTxPage--; buildBudgetTxCard(); };
  document.getElementById('bPgN').onclick = () => { budgetTxPage++; buildBudgetTxCard(); };
}

document.getElementById('budgetTxSearch').addEventListener('input', e => { budgetTxSearch = e.target.value.toLowerCase(); budgetTxPage = 1; buildBudgetTxCard(); });
document.getElementById('budgetTxTypeFilter').addEventListener('change', e => { budgetTxTypeFilter = e.target.value; budgetTxPage = 1; buildBudgetTxCard(); });
document.getElementById('budgetTxCatFilter').addEventListener('change', e => { budgetTxCatFilter = e.target.value; budgetTxPage = 1; buildBudgetTxCard(); });

document.getElementById('addBudgetBtn').onclick = () => {
  const cat = document.getElementById('budgetCatSel').value;
  const freq = document.getElementById('budgetFreq').value; // 'weekly' or 'monthly'
  const amt = parseFloat(document.getElementById('budgetAmt').value);
  if (!cat || isNaN(amt) || amt <= 0) { toast('Choose a category and enter an amount above zero.', { type: 'error' }); return; }
  const existing = budgetEntry(cat);
  if (freq === 'weekly') budgets[cat] = { weekly: amt, monthly: existing.monthly };
  else budgets[cat] = { weekly: existing.weekly, monthly: amt };
  document.getElementById('budgetAmt').value = '';
  saveState(); renderBudgetList(); buildBudgetChart(); buildBudgetInsights(); buildBudgetTxCard();
};

// Update placeholder text when frequency changes
document.getElementById('budgetFreq').onchange = function () {
  const inp = document.getElementById('budgetAmt');
  const lbl = document.getElementById('budgetAmtLabel');
  if (this.value === 'weekly') {
    inp.placeholder = 'e.g. 150';
    if (lbl) lbl.textContent = 'Weekly amount ($)';
  } else {
    inp.placeholder = 'e.g. 500';
    if (lbl) lbl.textContent = 'Monthly amount ($)';
  }
};

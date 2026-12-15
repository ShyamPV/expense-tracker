// ═══════════════════════════════════════════════════════
// MONTH AT A GLANCE — the dashboard's calendar
// Each day shows what was spent (a bar in category colours, scaled to the period's
// biggest day), money in, and recurring bills expected after the latest import.
// Week view shows 7 days; year view shows 12 months; "All time" hides the calendar.
// ═══════════════════════════════════════════════════════
let calSelected = null;   // ISO date (or YYYY-MM in year view) whose transactions are listed

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAY_MS = 86400000;
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const addMonths = (d, n) => {
  const t = new Date(d.getFullYear(), d.getMonth() + n, 1);
  return new Date(t.getFullYear(), t.getMonth(), Math.min(d.getDate(), new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate()));
};
const fmtShort = n => '$' + (Math.abs(n) >= 10000 ? (Math.abs(n) / 1000).toFixed(0) + 'k' : Math.abs(n) >= 1000 ? (Math.abs(n) / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : Math.round(Math.abs(n)).toLocaleString('en-US'));
const dayLabel = d => d.toLocaleDateString('en-NZ', { weekday: 'long', day: 'numeric', month: 'long' });

// "New since your last visit": transaction ids carry their import time (account-stamp-index).
// The previous visit's time is read once at start-up; rows imported after it stay marked for this visit.
const seenBefore = (() => {
  let v = 0;
  try { v = +localStorage.getItem('bt_seen') || 0; localStorage.setItem('bt_seen', String(Date.now())); } catch { /* storage blocked */ }
  return v || Date.now();
})();
const importStamp = t => { const m = /-(\d{13})-\d+$/.exec(t.id || ''); return m ? +m[1] : 0; };
const isNewTx = t => importStamp(t) > seenBefore;

// Select a day on the calendar, moving to its month or week first when it is in the list
function jumpToDay(iso) {
  if (periodMode === 'all') return;
  const d = new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
  const k = pKey({ dateObj: d }), i = periodList.indexOf(k);
  if (i >= 0) { periodIndex = i; activePeriod = k; }
  calSelected = periodMode === 'year' ? iso.slice(0, 7) : iso;
  refreshDashboard();
  document.getElementById('calDay').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
}

// The days (or months) the active period covers: [{ key, date, inPeriod }]
function calendarCells() {
  if (!activePeriod || periodMode === 'all') return null;
  if (periodMode === 'year') {
    const y = +activePeriod;
    return { kind: 'year', cells: Array.from({ length: 12 }, (_, m) => ({ key: `${y}-${pad2(m + 1)}`, date: new Date(y, m, 1), inPeriod: true })) };
  }
  let start, end;
  if (periodMode === 'month') {
    const [y, m] = activePeriod.split('-').map(Number);
    start = new Date(y, m - 1, 1); end = new Date(y, m, 0);
  } else { // ISO week "YYYY-Www": Monday of week 1 is the Monday on/before 4 January
    const [y, w] = activePeriod.split('-W').map(Number);
    const jan4 = new Date(y, 0, 4);
    start = addDays(jan4, -((jan4.getDay() + 6) % 7) + (w - 1) * 7); end = addDays(start, 6);
  }
  const first = addDays(start, -((start.getDay() + 6) % 7));              // back to Monday
  const last = addDays(end, 6 - ((end.getDay() + 6) % 7));                 // on to Sunday
  const cells = [];
  for (let d = first; d <= last; d = addDays(d, 1)) cells.push({ key: isoDate(d), date: d, inPeriod: d >= start && d <= end });
  return { kind: 'days', cells, start, end };
}

// Recurring expenses projected forward from the latest transaction we have.
// Returns [{ date, key, payee, amount, category }] up to `until`.
function expectedBills(until) {
  const latest = allTx.reduce((m, t) => (t.dateObj && t.dateObj > m ? t.dateObj : m), new Date(0));
  if (!latest.getTime()) return { latest: null, bills: [], recurring: new Set() };
  const step = { Weekly: d => addDays(d, 7), Fortnightly: d => addDays(d, 14), Monthly: d => addMonths(d, 1), Quarterly: d => addMonths(d, 3), Annual: d => addMonths(d, 12) };
  const groups = new Map();
  allTx.filter(t => t.type === 'expense' && t.dateObj && t.combined && dashAcctFilter.has(t.account)).forEach(t => {
    const k = t.combined.toLowerCase().trim();
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(t);
  });
  const bills = [], recurring = new Set(); // recurring: description keys of bills that repeat regularly
  groups.forEach((txs, k) => {
    if (txs.length < 2) return;
    txs.sort((a, b) => a.dateObj - b.dateObj);
    const amounts = txs.map(t => Math.abs(t.amount)), avg = amounts.reduce((s, a) => s + a, 0) / amounts.length;
    if (!amounts.every(a => Math.abs(a - avg) / avg < 0.15)) return;
    const gaps = txs.slice(1).map((t, i) => (t.dateObj - txs[i].dateObj) / DAY_MS), gap = gaps.reduce((s, g) => s + g, 0) / gaps.length;
    if (gaps.some(g => Math.abs(g - gap) > Math.max(4, gap * .25))) return;        // irregular timing — don't guess
    const freq = gap < 9 ? 'Weekly' : gap < 16 ? 'Fortnightly' : gap < 35 ? 'Monthly' : gap < 100 ? 'Quarterly' : gap < 400 ? 'Annual' : null;
    if (!freq) return;
    const last = txs[txs.length - 1];
    if ((latest - last.dateObj) / DAY_MS > gap * 1.6) return;                       // stopped happening
    recurring.add(k);
    if (dashCatFilter.size && !dashCatFilter.has(last.category)) return;
    for (let d = step[freq](last.dateObj); d <= until; d = step[freq](d)) {
      if (d > latest) bills.push({ date: d, key: isoDate(d), payee: last.payee || last.combined, amount: avg, category: last.category });
    }
  });
  bills.sort((a, b) => a.date - b.date || b.amount - a.amount);
  return { latest, bills, recurring };
}

function buildMonthCalendar() {
  const view = document.getElementById('monthView');
  if (!view) return;
  const cal = calendarCells();
  view.classList.toggle('no-cal', !cal);
  buildMonthSide(cal);
  if (!cal) { calSelected = null; return; }

  const src = getDashBaseTx();
  const keyOf = cal.kind === 'year' ? t => monthKey(t.dateObj) : t => isoDate(t.dateObj);
  const days = new Map();
  src.forEach(t => {
    if (!t.dateObj) return;
    const k = keyOf(t);
    if (!days.has(k)) days.set(k, { spent: 0, income: 0, cats: new Map(), txs: [] });
    const e = days.get(k);
    e.txs.push(t);
    if (t.type === 'expense') { const a = Math.abs(t.amount), c = t.category || 'Unset'; e.spent += a; e.cats.set(c, (e.cats.get(c) || 0) + a); }
    else if (t.type === 'income') e.income += t.amount;
  });
  const maxSpent = Math.max(1, ...[...days.values()].map(e => e.spent));

  const periodEnd = cal.kind === 'year' ? new Date(+activePeriod, 11, 31) : cal.end;
  const { latest, bills, recurring } = expectedBills(periodEnd);
  const isBill = t => t.type === 'expense' && t.combined && recurring.has(t.combined.toLowerCase().trim());
  const billsBy = new Map();
  bills.forEach(b => { const k = cal.kind === 'year' ? b.key.slice(0, 7) : b.key; if (!billsBy.has(k)) billsBy.set(k, []); billsBy.get(k).push(b); });
  const todayKey = cal.kind === 'year' ? monthKey(new Date()) : isoDate(new Date());

  if (calSelected && !cal.cells.some(c => c.key === calSelected && c.inPeriod)) calSelected = null;

  const grid = document.getElementById('calGrid');
  grid.className = 'cal-grid' + (cal.kind === 'year' ? ' cal-year' : '') + (periodMode === 'week' ? ' cal-week' : '');
  const head = cal.kind === 'days' ? DOW.map(d => `<div class="cal-dow" aria-hidden="true">${d}</div>`).join('') : '';
  grid.innerHTML = head + cal.cells.map(c => {
    const e = days.get(c.key), due = billsBy.get(c.key) || [];
    if (!c.inPeriod) return `<div class="cal-cell out" aria-hidden="true"><span class="cal-n">${c.date.getDate()}</span></div>`;
    const label = cal.kind === 'year' ? c.date.toLocaleDateString('en-NZ', { month: 'short' }) : c.date.getDate();
    // bills as capsules: solid = a recurring bill paid that day, dashed = expected
    const paid = e && cal.kind === 'days' ? e.txs.filter(isBill) : [];
    const caps = [
      ...paid.map(t => `<span class="cal-bill paid" style="--c:${getCatColor(t.category || 'Unset')}" title="Paid: ${esc(t.payee || t.combined)} ${fmt(t.amount)}"><span class="cal-bill-name">${esc(t.payee || t.combined)}</span> ${fmtShort(Math.abs(t.amount))}</span>`),
      ...due.map(b => `<span class="cal-bill" style="--c:${getCatColor(b.category)}" title="Expected: ${esc(b.payee)} ~${fmt(b.amount)}"><span class="cal-bill-name">${esc(b.payee)}</span> ~${fmtShort(b.amount)}</span>`),
    ];
    const segs = e ? [...e.cats.entries()].sort((a, b) => b[1] - a[1]) : [];
    const bar = e && e.spent ? `<span class="cal-bar" style="width:${Math.max(6, e.spent / maxSpent * 100)}%">${segs.map(([cat, a]) => `<i style="flex:${a};background:${getCatColor(cat)}"></i>`).join('')}</span>` : '';
    const aria = [cal.kind === 'year' ? c.date.toLocaleDateString('en-NZ', { month: 'long', year: 'numeric' }) : dayLabel(c.date),
      e && e.spent ? `spent ${fmt(e.spent)}` : 'no spending', e && e.income ? `received ${fmt(e.income)}` : '',
      due.length ? `${due.length} bill${due.length > 1 ? 's' : ''} expected` : ''].filter(Boolean).join(', ');
    return `<button type="button" class="cal-cell${c.key === todayKey ? ' today' : ''}${c.key === calSelected ? ' sel' : ''}${e ? '' : ' empty'}" data-key="${c.key}" aria-label="${esc(aria)}" aria-pressed="${c.key === calSelected}">
  <span class="cal-n">${label}</span>
  ${e && e.spent ? `<span class="cal-amt">${fmtShort(e.spent)}</span>` : ''}
  ${e && e.income ? `<span class="cal-in">+${fmtShort(e.income)}</span>` : ''}
  ${caps.slice(0, 2).join('')}
  ${caps.length > 2 ? `<span class="cal-more">+${caps.length - 2} more</span>` : ''}
  ${bar}
</button>`;
  }).join('');

  grid.querySelectorAll('.cal-cell[data-key]').forEach(b => b.onclick = () => {
    calSelected = calSelected === b.dataset.key ? null : b.dataset.key;
    grid.querySelectorAll('.cal-cell[data-key]').forEach(x => { const on = x.dataset.key === calSelected; x.classList.toggle('sel', on); x.setAttribute('aria-pressed', on); });
    renderCalDay(days, billsBy, cal.kind);
  });
  renderCalDay(days, billsBy, cal.kind);

  const legend = document.getElementById('calLegend');
  if (legend) {
    const parts = [];
    if (recurring.size && cal.kind === 'days') parts.push('Solid = bill paid');
    if (latest && bills.length) parts.push(`dashed = expected after your latest import (${latest.toLocaleDateString('en-NZ', { day: 'numeric', month: 'short' })})`);
    legend.textContent = parts.join(' · ').replace(/^d/, 'D');
  }
}

// The selected day's transactions, listed under the grid
function renderCalDay(days, billsBy, kind) {
  const box = document.getElementById('calDay');
  if (!calSelected) { box.hidden = true; box.innerHTML = ''; return; }
  const e = days.get(calSelected), due = billsBy.get(calSelected) || [];
  const d = kind === 'year' ? new Date(+calSelected.slice(0, 4), +calSelected.slice(5, 7) - 1, 1) : new Date(+calSelected.slice(0, 4), +calSelected.slice(5, 7) - 1, +calSelected.slice(8, 10));
  const title = kind === 'year' ? d.toLocaleDateString('en-NZ', { month: 'long', year: 'numeric' }) : dayLabel(d);
  const txs = e ? [...e.txs].sort((a, b) => a.amount - b.amount) : [];
  const shown = txs.slice(0, 12);
  box.hidden = false;
  box.innerHTML = `<div class="cal-day-head"><h3>${esc(title)}</h3>
  <span>${e && e.spent ? `Spent <b class="amount-exp">${fmt(e.spent)}</b>` : 'Nothing spent'}${e && e.income ? ` · In <b class="amount-inc">${fmt(e.income)}</b>` : ''}</span>
  <button type="button" class="icon-btn" id="calDayClose" aria-label="Close day">${icon('x', { size: 16 })}</button></div>
  <ul class="day-list">${shown.map(t => `<li>
    <span class="dot" style="background:${getCatColor(t.category || 'Unset')}"></span>
    <span class="day-payee" title="${esc(t.combined)}">${esc(t.payee || t.combined)}</span>
    <span class="day-cat">${esc(t.category || 'Unset')}</span>
    <span class="day-amt ${t.type === 'income' ? 'amount-inc' : 'amount-exp'}">${t.type === 'income' ? '+' : '-'}${fmt(t.amount)}</span></li>`).join('')}
  ${due.map(b => `<li class="expected">
    <span class="dot" style="background:${getCatColor(b.category)}"></span>
    <span class="day-payee">${esc(b.payee)}</span>
    <span class="day-cat">Expected</span>
    <span class="day-amt">~${fmt(b.amount)}</span></li>`).join('')}
  ${!shown.length && !due.length ? '<li class="day-empty">No transactions on this day.</li>' : ''}
  </ul>${txs.length > shown.length ? `<p class="day-more">${txs.length - shown.length} more in the transaction list below.</p>` : ''}`;
  document.getElementById('calDayClose').onclick = () => {
    calSelected = null; box.hidden = true;
    document.querySelectorAll('#calGrid .cal-cell.sel').forEach(x => { x.classList.remove('sel'); x.setAttribute('aria-pressed', 'false'); });
  };
}

// Side column: budgets for the period and bills still to come
function buildMonthSide(cal) {
  // New since your last visit, and rows still needing a category
  const fresh = allTx.filter(isNewTx).length, unset = allTx.filter(t => !t.category && t.type !== 'transfer').length;
  const nCard = document.getElementById('sideNewCard');
  nCard.hidden = !fresh && !unset;
  document.getElementById('sideNewTitle').textContent = fresh ? 'New since your last visit' : 'To tidy up';
  document.getElementById('sideNew').innerHTML = `<ul class="bill-list">
  ${fresh ? `<li><button type="button" class="side-link" data-tab="all"><span class="dot" style="background:var(--accent)"></span><span class="side-name">${fresh} new transaction${fresh > 1 ? 's' : ''}</span><span class="row-chev" aria-hidden="true">${icon('chevron-right', { size: 14 })}</span></button></li>` : ''}
  ${unset ? `<li><button type="button" class="side-link" data-tab="unset"><span class="dot" style="background:var(--warn-fill)"></span><span class="side-name">${unset} need${unset > 1 ? '' : 's'} a category</span><span class="row-chev" aria-hidden="true">${icon('chevron-right', { size: 14 })}</span></button></li>` : ''}</ul>`;
  nCard.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
    showPage('transactions');
    document.querySelector(`.tx-tab[data-tab="${b.dataset.tab}"]`)?.click();
  });

  document.getElementById('sideSummaryTitle').textContent = activePeriod && periodMode !== 'all' ? pLabel(activePeriod) : 'All time';

  // Budgets — spend in the active period against the limit converted to the period
  const bWrap = document.getElementById('sideBudgets');
  const cats = Object.keys(budgets).filter(c => budgetMonthly(c));
  if (!cats.length) {
    bWrap.innerHTML = `<p class="side-empty">No budgets yet. <button type="button" class="link-btn" data-go="budgets">Set a budget</button> to see progress here.</p>`;
  } else {
    const spent = {};
    getDashBaseTx().filter(t => t.type === 'expense').forEach(t => {
      const a = Math.abs(t.amount);
      spent[t.category] = (spent[t.category] || 0) + a;
      const p = getCatParent(t.category); if (p !== t.category) spent[p] = (spent[p] || 0) + a;
    });
    const months = periodMode === 'year' ? 12 : periodMode === 'all' ? Math.max(1, new Set(allTx.filter(t => t.dateObj).map(t => monthKey(t.dateObj))).size) : 1;
    const limitFor = c => periodMode === 'week' ? budgetWeekly(c) : budgetMonthly(c) * months;
    const rows = cats.map(c => ({ c, used: spent[c] || 0, lim: limitFor(c) })).map(r => ({ ...r, pct: r.lim ? r.used / r.lim : 0 }))
      .sort((a, b) => b.pct - a.pct).slice(0, 5);
    bWrap.innerHTML = rows.map(r => {
      const tone = r.pct > 1 ? 'over' : r.pct >= .8 ? 'near' : 'ok';
      return `<div class="side-budget ${tone}">
  <div class="side-row"><span class="dot" style="background:${getCatColor(r.c)}"></span><span class="side-name">${esc(r.c)}</span>
  <span class="side-val">${fmt(r.used)} <small>of ${fmt(r.lim)}</small></span></div>
  <div class="meter" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(r.pct * 100)}" aria-label="${esc(r.c)} budget used"><i style="width:${Math.min(100, r.pct * 100)}%"></i></div>
</div>`;
    }).join('');
  }

  // Bills to come — next 35 days after the latest import
  const sWrap = document.getElementById('sideBills');
  const latest = allTx.reduce((m, t) => (t.dateObj && t.dateObj > m ? t.dateObj : m), new Date(0));
  const { bills } = latest.getTime() ? expectedBills(addDays(latest, 35)) : { bills: [] };
  sWrap.innerHTML = bills.length
    ? `<ul class="bill-list">${bills.slice(0, 6).map(b => `<li><button type="button" class="side-link" data-day="${b.key}" title="Show ${esc(b.payee)} on the calendar"><span class="dot" style="background:${getCatColor(b.category)}"></span>
  <span class="side-name">${esc(b.payee)}</span>
  <span class="bill-date">${b.date.toLocaleDateString('en-NZ', { day: 'numeric', month: 'short' })}</span>
  <span class="side-val">~${fmt(b.amount)}</span><span class="row-chev" aria-hidden="true">${icon('chevron-right', { size: 14 })}</span></button></li>`).join('')}</ul>
  <p class="side-note">Based on payments that repeat on a regular schedule.</p>`
    : `<p class="side-empty">Nothing expected in the 5 weeks after your latest import. Bills appear here once a payment has repeated on a regular schedule.</p>`;

  sWrap.querySelectorAll('[data-day]').forEach(b => b.onclick = () => jumpToDay(b.dataset.day));
  document.querySelectorAll('#monthView [data-go]').forEach(b => b.onclick = () => showPage(b.dataset.go));
}

// Review captures. SHOT_MODE=phone hides the fixed tab bar on full-page shots (a full-page capture
// would paint it mid-page over content) and adds viewport-only shots that show it in place.
export async function steps({ step, load, shot }) {
  const phone = process.env.SHOT_MODE === 'phone';
  const wait = ms => `await new Promise(r => setTimeout(r, ${ms}));`;
  const clean = `document.querySelectorAll('#toastHost .toast').forEach(t => t.remove());`;
  const go = p => `document.querySelector('.nav-btn[data-page="${p}"]').click(); ${clean} ${wait(700)}`;
  const css = id => (on, rule) => `(() => { let s = document.getElementById('${id}'); if (!s) { s = document.createElement('style'); s.id = '${id}'; document.head.append(s); } s.textContent = ${on} ? ${JSON.stringify(rule)} : ''; })();`;
  const fullPage = css('cap-full');
  const viewportOnly = css('cap-vp');
  const full = async name => { await step('full ' + name, `${fullPage(true, phone ? '.nav{display:none!important}' : '')} ${wait(50)} return true`); await shot(name); };
  const vp = async name => {
    if (!phone) return;
    await step('vp ' + name, `${fullPage(false, '')} window.scrollTo(0, 0); ${viewportOnly(true, 'html,body{height:844px!important;overflow:hidden!important}')} ${wait(100)} return true`);
    await shot(name + '-viewport');
    await step('vp off ' + name, `${viewportOnly(false, '')} return true`);
  };

  await load();
  await step('setup', `Chart.defaults.animation = false;
    const s = document.createElement('style'); s.textContent = 'html{scrollbar-width:none} ::-webkit-scrollbar{display:none}'; document.head.append(s);
    applyDarkMode(false, false); ${wait(400)} return true`);
  await full('00-empty'); await vp('00-empty');

  await step('load samples', `document.getElementById('loadSampleBtn').click(); ${wait(900)} ${clean} return allTx.length`);
  for (const p of ['dashboard', 'upload', 'transactions', 'budgets', 'insights', 'recurring', 'categories', 'settings']) {
    await step('nav ' + p, `${go(p)} return true`);
    await full(p);
  }
  await step('back to overview', `${go('dashboard')} return true`);
  await vp('dashboard');

  await step('pick a day', `const c = [...document.querySelectorAll('.cal-cell')].find(c => c.querySelector('.cal-amt')); c && c.click(); ${wait(400)} return !!c`);
  await full('dashboard-day');

  await step('coming month with bills', `document.getElementById('periodNext').click(); ${wait(600)}
    return [document.getElementById('periodLabel').textContent, document.querySelectorAll('.cal-bill').length, document.querySelectorAll('#sideBills li').length]`);
  await full('dashboard-bills'); await vp('dashboard-bills');

  await step('set budgets', `${go('budgets')}
    [...document.querySelectorAll('#budgetPeriodTabs button')].find(b => /month/i.test(b.textContent))?.click(); ${wait(300)}
    const add = (cat, amt) => { const sel = document.getElementById('budgetCatSel'); sel.value = cat; sel.dispatchEvent(new Event('change'));
      const f = document.getElementById('budgetFreq'); f.value = [...f.options].find(o => /month/i.test(o.value + o.text))?.value ?? f.value; f.dispatchEvent(new Event('change'));
      document.getElementById('budgetAmt').value = amt; document.getElementById('addBudgetBtn').click(); };
    add('Groceries', 300); add('Power', 200); add('Fuel', 95); add('Software', 80); ${wait(600)} ${clean}
    return document.querySelectorAll('#budgetList .budget-item').length`);
  await full('budgets-set');
  await step('overview with budgets', `${go('dashboard')} document.getElementById('periodPrev').click(); ${wait(500)} return document.querySelectorAll('#sideBudgets .side-budget').length`);
  await full('dashboard-budgets');

  await step('dark', `applyDarkMode(true, false); ${go('dashboard')} ${wait(300)} return true`);
  await full('dashboard-dark');
  await step('dark tx', `${go('transactions')} return true`);
  await full('transactions-dark');
}

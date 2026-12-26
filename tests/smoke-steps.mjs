// Steps run by tests/smoke.mjs inside the real page (fresh, throwaway browser profile).
const PAGES = ['dashboard', 'insights', 'budgets', 'recurring', 'transactions', 'categories', 'settings', 'upload'];

// injected into the page before the steps
const HELPERS = `
window.T = {
  sleep: ms => new Promise(r => setTimeout(r, ms)),
  async waitFor(fn, ms = 4000) { const end = Date.now() + ms; for (;;) { const v = fn(); if (v) return v; if (Date.now() > end) throw new Error('timeout waiting for ' + fn); await T.sleep(25); } },
  nav(p) { document.querySelector('.nav-btn[data-page="' + p + '"]').click(); },
  visitAll() { ${JSON.stringify(PAGES)}.forEach(p => T.nav(p)); },
  lastToast() { const t = [...document.querySelectorAll('#toastHost .toast span')].pop(); return t ? t.textContent : ''; },
  async dialog(value) { // answer the open confirm / prompt dialog
    const m = await T.waitFor(() => document.querySelector('.modal-overlay[style*="z-index: 500"] .modal, .modal-overlay[style*="z-index:500"] .modal'));
    const inp = m.querySelector('input'); if (inp && value !== undefined) inp.value = value;
    m.querySelector('[data-act=ok]').click(); await T.sleep(30);
  },
  async importFile(name, content, acct = 'cheque') {
    await handleFile(new File([content], name), acct);
    await T.waitFor(() => document.getElementById('mapModal').style.display === 'flex');
    const preview = document.getElementById('mapPreview').textContent;
    const before = Object.keys(savedTxMap).length;
    document.getElementById('mapConfirmBtn').click();
    return { preview, added: Object.keys(savedTxMap).length - before, toast: T.lastToast() };
  },
  async flush() { await saveState(); },
  async legacyV1Encrypt(text, pwd) { // the pre-v2 backup algorithm, to prove old backups still open
    const enc = new TextEncoder(), iv = crypto.getRandomValues(new Uint8Array(12));
    const km = await crypto.subtle.importKey('raw', enc.encode(pwd), { name: 'PBKDF2' }, false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: enc.encode(pwd), iterations: 200000, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(text)));
    const out = new Uint8Array(13 + ct.length); out[0] = 1; out.set(iv, 1); out.set(ct, 13);
    return bytesToB64(out);
  },
};`;

const ASB_CSV = `Created date / time : 15 December 2026 / 10:15:00
Bank 12; Branch 3456; Account 0123456-00 (Streamline)
From date 20260801
To date 20260831

Date,Unique Id,Tran Type,Cheque Number,Payee,Memo,Amount
05/08/2026,1,D/C,,FLAT WHITE CAFE,Card 1234,-5.50
05/08/2026,2,D/C,,FLAT WHITE CAFE,Card 1234,-5.50
06/08/2026,3,D/C,,"COUNTDOWN AKL 4829",Card 1234,(45.20)
15/08/2026,4,CREDIT,,EMPLOYER LTD,Salary,"3,200.00"
16/08/2026,5,D/C,,Tom's "Bar" <b>,Card 1234,-12.00
,,,,Closing balance,,
`;
const DEBIT_CREDIT_CSV = `Transaction Date,Description,Debit,Credit,Balance
1 Sep 2026,PAK N SAVE,30.00,,100
2 Sep 2026,REFUND,,10.00,110
`;

export async function steps({ step, load, sleep, resize }) {
  await load();
  await step('helpers', HELPERS + 'return true');
  await step('libraries load locally; storage is IndexedDB', `return [typeof Chart, typeof XLSX, XLSX.version, Store.backend]`);
  await step('no external requests in markup', `return [...document.querySelectorAll('script[src],link[href]')].map(e => e.src || e.href).filter(u => !u.startsWith('file:') && !u.startsWith('data:')).length === 0 || (()=>{throw new Error('external resource')})()`);

  await step('load sample data', `document.getElementById('loadSampleBtn').click(); await T.flush(); return [allTx.length, T.lastToast()]`);
  await step('visit every page (light)', `T.visitAll(); return true`);
  await step('visit every page (dark)', `document.getElementById('darkModeToggle').click(); T.visitAll(); document.getElementById('darkModeToggle').click(); return document.documentElement.classList.contains('dark')`);
  await step('dashboard metrics', `T.nav('dashboard'); return document.getElementById('metrics').textContent.replace(/\\s+/g,' ').trim().slice(0, 70)`);
  await step('Spent opens the period expenses', `
    document.querySelector('#metrics .metric[data-type="expense"]').click();
    const rows = [...document.querySelectorAll('#periodTxBody tr, #page-dashboard .tx-compact tbody tr')];
    const types = new Set(allTx.filter(t => dashTxTypeFilter && t.type === dashTxTypeFilter).map(t => t.type));
    if (dashTxTypeFilter !== 'expense' || document.getElementById('dashTxTypeFilter').value !== 'expense') throw new Error('filter not set');
    document.querySelector('#metrics .metric:last-child').click();
    return [rows.length > 0, [...types]]`);
  await step('calendar: paid bills solid, next month shows expected bills, bill rows select their day', `
    const paid = document.querySelectorAll('#calGrid .cal-bill.paid').length;
    document.querySelector('#sideBills [data-day]').click();
    const sel = document.querySelector('#calGrid .cal-cell.sel')?.dataset.key;
    const label = document.getElementById('periodLabel').textContent;
    const due = document.querySelectorAll('#calGrid .cal-bill:not(.paid)').length;
    const empty = !document.getElementById('dashChartsEmpty').hidden;
    document.getElementById('periodPrev').click();
    if (!paid || !sel || !due || !empty) throw new Error(JSON.stringify({ paid, sel, due, empty }));
    return [label, sel, paid, due]`);

  await load();
  await step('data survives reload (IndexedDB)', HELPERS + `return allTx.length === 36 || (()=>{throw new Error('got ' + allTx.length)})()`);

  await step('CSV import: preamble, dd/mm dates, brackets, quotes, same-day repeats', `
    const r = await T.importFile('asb.csv', ${JSON.stringify(ASB_CSV)});
    if (r.added !== 5) throw new Error('added ' + r.added + ' / ' + r.toast);
    const coffee = allTx.filter(t => t.payee === 'FLAT WHITE CAFE');
    const cd = allTx.find(t => t.payee.startsWith('COUNTDOWN'));
    if (coffee.length !== 2 || coffee[0].date !== '2026-08-05' || cd.amount !== -45.2) throw new Error(JSON.stringify([coffee.length, coffee[0]?.date, cd?.amount]));
    return [r.toast, ACCOUNTS.find(a => a.id === 'cheque').mapping]`);
  await step('re-importing the same CSV adds nothing', `const r = await T.importFile('asb.csv', ${JSON.stringify(ASB_CSV)}); if (r.added) throw new Error('dupes ' + r.added); return r.toast`);
  await step('escaped payee renders as text', `T.nav('transactions'); document.getElementById('txSearch').value = 'bar'; document.getElementById('txSearch').dispatchEvent(new Event('input')); const cell = document.querySelector('#txBody td[title]'); return cell.textContent`);
  await step('Debit/Credit CSV import', `const r = await T.importFile('dc.csv', ${JSON.stringify(DEBIT_CREDIT_CSV)}, 'joint'); const amts = allTx.filter(t => t.account === 'joint' && t.date.startsWith('2026-09')).map(t => t.amount).sort(); if (JSON.stringify(amts) !== '[-30,10]') throw new Error(JSON.stringify(amts)); return r.preview.slice(0, 80)`);
  await step('Excel import with real date cells', `
    const ws = XLSX.utils.aoa_to_sheet([['Date', 'Details', 'Amount'], [new Date(2026, 9, 3), 'Z ENERGY', -80], [new Date(2026, 9, 4), 'BP', -60]], { cellDates: false });
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'S');
    const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
    const r = await T.importFile('oct.xlsx', buf, 'savings');
    const d = allTx.filter(t => t.account === 'savings' && t.date.startsWith('2026-10')).map(t => t.date).sort();
    if (JSON.stringify(d) !== '["2026-10-03","2026-10-04"]') throw new Error(JSON.stringify(d) + r.toast);
    return d`);

  await step('hand-picked category: manual flag + full-description rule keyword', `
    T.nav('transactions'); document.getElementById('txSearch').value = 'countdown'; document.getElementById('txSearch').dispatchEvent(new Event('input'));
    const sel = document.querySelector('#txBody .cat-sel'); sel.value = 'Dining Out'; sel.dispatchEvent(new Event('change'));
    const t = allTx.find(t => t.payee.startsWith('COUNTDOWN'));
    const rule = rules.find(r => r.category === 'Dining Out');
    if (!t.manual || !rule.keywords.includes('countdown akl 4829 card 1234')) throw new Error(JSON.stringify([t.manual, rule]));
    return rule.keywords`);
  await step('adding a rule never overrides a hand-picked category', `
    T.nav('categories'); document.getElementById('ruleKw').value = 'countdown'; document.getElementById('ruleCat').value = 'Groceries';
    document.getElementById('addRuleBtn').click();
    const t = allTx.find(t => t.payee.startsWith('COUNTDOWN'));
    const sample = allTx.find(t => t.payee === 'Countdown');
    if (t.category !== 'Dining Out' || sample.category !== 'Groceries') throw new Error(t.category + ' / ' + sample.category);
    return T.lastToast()`);
  await step('rename category updates transactions, rules and budgets', `
    budgets['Groceries'] = { monthly: 600 };
    renameCategory('Groceries', 'Supermarket');
    const n = allTx.filter(t => t.category === 'Supermarket').length;
    if (!n || budgets['Groceries'] || !budgets['Supermarket'] || !rules.some(r => r.category === 'Supermarket')) throw new Error('rename incomplete');
    return n`);
  await step('delete category via dialog clears its transactions', `
    T.nav('categories');
    const i = categories.findIndex(c => c.name === 'Food & Groceries');
    document.querySelector('.del-cat-btn[data-ci="' + i + '"]').click();
    await T.dialog();
    if (categories.some(c => c.name === 'Food & Groceries') || allTx.some(t => ['Supermarket', 'Dining Out'].includes(t.category)) || budgets['Supermarket']) throw new Error('not cleaned up');
    return categories.length`);
  await step('tidy rules removes duplicates only', `rules.push({ category: 'Fuel', keywords: ['z energy 4821 card 1234', 'Z Energy 4821 Card 1234', 'z energy 9911 card 1234'] }); renderRules(); document.getElementById('tidyRulesBtn').click(); await T.dialog();
    const k = rules.find(r => r.category === 'Fuel').keywords;
    if (JSON.stringify(k) !== '["z energy 4821 card 1234","z energy 9911 card 1234"]') throw new Error(JSON.stringify(k));
    return k`);
  await step('PMT TO FC payments: each hand-pick only moves identical descriptions', `
    for (const c of ['Personal', 'Lawyer', 'Power']) if (!hasCategoryNamed(c)) categories.push({ name: c, color: '#888', subs: [] });
    const mk = (id, memo, amt) => ({ id, fp: id, account: 'everyday', date: '2026-11-0' + id.slice(-1), payee: 'PMT TO FC', memo, combined: 'PMT TO FC ' + memo, amount: amt });
    rules.push({ category: 'Personal', keywords: ['pmt to fc'] }); // a too-broad keyword from an older version
    [mk('pmt1', '12-3456-0789012-00 SAVINGS', -100), mk('pmt2', '38-9012-0345678-00 LAWYER', -900), mk('pmt3', '02-0500-0111222-00 POWER', -150), mk('pmt4', '38-9012-0345678-00 LAWYER', -450)]
      .forEach(t => { savedTxMap[t.fp] = t; });
    rebuildAllTx(); renderCatSelects();
    assignCategory('pmt2', 'Lawyer'); assignCategory('pmt3', 'Power'); assignCategory('pmt1', 'Personal');
    const c = id => txById.get(id).category;
    if (c('pmt1') !== 'Personal' || c('pmt2') !== 'Lawyer' || c('pmt3') !== 'Power' || c('pmt4') !== 'Lawyer') throw new Error([1,2,3,4].map(i => c('pmt' + i)).join());
    return [1,2,3,4].map(i => c('pmt' + i))`);
  await step('re-apply rules removes the too-broad keyword and keeps hand-picks', `
    T.nav('categories'); document.getElementById('reapplyRulesBtn').click(); await T.dialog();
    if (rules.some(r => r.keywords.includes('pmt to fc'))) throw new Error('broad keyword kept');
    const c = id => txById.get(id).category;
    if (c('pmt1') !== 'Personal' || c('pmt2') !== 'Lawyer' || c('pmt3') !== 'Power' || c('pmt4') !== 'Lawyer') throw new Error([1,2,3,4].map(i => c('pmt' + i)).join());
    return T.lastToast()`);
  await step('picking Transfer adds a keyword, marks matches and future imports; undo restores', `
    const mk = (id, memo, category, manual) => ({ id, fp: id, account: 'cheque', date: '2026-11-1' + id.slice(-1), payee: 'MOVE MONEY', memo, combined: 'MOVE MONEY ' + memo, amount: -50, category, manual });
    [mk('mv1', 'KIWISAVE', '', false), mk('mv2', 'KIWISAVE', 'Personal', true), mk('mv3', 'OTHER', '', false)].forEach(t => { savedTxMap[t.fp] = t; });
    rebuildAllTx(); T.nav('transactions');
    const s = document.getElementById('txSearch'); s.value = 'move money'; s.dispatchEvent(new Event('input'));
    const types = () => ['mv1', 'mv2', 'mv3'].map(i => txById.get(i).type).join();
    const pick = () => { const sel = document.querySelector('#txBody .cat-sel[data-id="mv1"]'); sel.value = 'Transfer'; sel.dispatchEvent(new Event('change')); };
    const count = xferKeywords.length;
    pick();
    if (types() !== 'transfer,transfer,expense' || !document.getElementById('xferTagsWrap').textContent.includes('move money kiwisave')) throw new Error(types());
    if (document.querySelector('#txBody .cat-sel[data-id="mv1"]').value !== 'Transfer') throw new Error('select is blank');
    const msg = T.lastToast();
    [...document.querySelectorAll('#toastHost .toast-action')].pop().click();
    const b = txById.get('mv2');
    if (types() !== 'expense,expense,expense' || b.category !== 'Personal' || !b.manual || xferKeywords.length !== count) throw new Error('undo: ' + types() + b.category);
    pick();
    await T.importFile('later.csv', 'Date,Payee,Memo,Amount\\n20/12/2026,Move Money,Kiwisave,-70\\n');
    if (allTx.find(t => t.amount === -70 && t.payee === 'Move Money').type !== 'transfer') throw new Error('later import not a transfer');
    return msg`);
  await step('sharing only "Auckland" never sets a category; old wrong ones are cleaned up, with undo', `
    const keep = structuredClone(rules);
    const mk = (id, payee, category, manual) => ({ id, fp: id, account: 'cheque', date: '2026-11-2' + id.slice(-1), payee, memo: '', combined: payee, amount: -20, category, manual });
    [mk('ak1', '4829 AUCKLAND 1177', 'Cinema', true), mk('ak2', 'PARKING AUCKLAND 5521', 'Cinema'), mk('ak3', '4829 AUCKLAND 1177', 'Cinema'), mk('ak4', 'CORNER SHOP', 'Fuel')].forEach(t => { savedTxMap[t.fp] = t; });
    rules.push({ category: 'Cinema', keywords: ['auckland'] }); // as saved by an older version
    rebuildAllTx();
    const cats = () => ['ak1', 'ak2', 'ak3', 'ak4'].map(i => txById.get(i).category).join();
    const fix = fixLooseMatches();
    if (cats() !== 'Cinema,,Cinema,Fuel' || !fix.removed.includes('auckland')) throw new Error(cats() + JSON.stringify(fix));
    const r = await T.importFile('ak.csv', 'Date,Payee,Memo,Amount\\n21/12/2026,Bakery Auckland 9911,,-7\\n');
    if (allTx.find(t => t.payee.startsWith('Bakery')).category) throw new Error('import matched on Auckland');
    fix.undo();
    if (cats() !== 'Cinema,Cinema,Cinema,Fuel') throw new Error('undo ' + cats());
    rules = keep; ['ak1', 'ak2', 'ak3', 'ak4'].forEach(i => { delete savedTxMap[i]; }); rebuildAllTx();
    return fix.removed`);
  // Categories page layout: long names and bank descriptions must never overlap, spill or be cut off
  await step('prepare long categories and rules', `
    window.__keep = structuredClone({ categories, rules, xferKeywords });
    categories.push({ name: 'A very long category name that somebody might really type in', color: '#007AFF', subs: ['An equally long subcategory name for good measure', 'Unbreakablesubcategorynamewithoutanyspacesatall'] });
    rules.push({ category: 'Cinema', keywords: ['event cinemas queen st auckland 4829 card 1234 ref 889123', 'x'.repeat(90)] },
      { category: 'A very long category name that somebody might really type in', keywords: Array.from({ length: 30 }, (_, i) => 'pmt to fc 12-3456-0789012-00 lawyer smith and partners ' + i) });
    xferKeywords.push('automatic payment 12-3456-0789012-00 to our joint household account ref 889123');
    categories.forEach(c => openCatPanels.add(c.name)); rules.forEach(r => openRulePanels.add(r.category));
    renderXferTags(); T.nav('categories'); return rules.length`);
  for (const width of [360, 390, 768, 1100, 1280, 1920]) {
    await resize(width);
    for (const [page, sel] of [['categories', '.cat-tree-item, .cat-tree-header, .cat-tree-header > *, .sub-chip, .sub-chip > *, .sub-add-row > *, .item-actions > *, .kw-list > li, .kw-list > li > *, .add-cat-row > *, .rules-toolbar > *, .card-title-row > *'], ['upload', '#xferTagsWrap .kw-tag, #xferTagsWrap .kw-tag > *']]) {
      await step(`${page} page layout at ${width}px: nothing overlaps, spills or is cut off`, `
        T.nav('${page}'); await T.sleep(20);
        const root = document.getElementById('page-${page}'), bad = [];
        const name = e => (e.className?.baseVal ?? e.className ?? e.id) + ' "' + (e.textContent || e.id).trim().slice(0, 30) + '"';
        const els = [...root.querySelectorAll('${sel}')].filter(e => e.offsetWidth && e.offsetHeight);
        if (els.length < 5) throw new Error('page not rendered');
        if (document.documentElement.scrollWidth > innerWidth) bad.push('page scrolls sideways');
        const groups = new Map();
        els.forEach(e => {
          const r = e.getBoundingClientRect(), card = e.closest('.card').getBoundingClientRect();
          if (r.left < card.left - 1 || r.right > card.right + 1) bad.push('outside card: ' + name(e));
          if (!/INPUT|SELECT/.test(e.tagName) && !e.querySelector('.kw-list')) { // the keyword list scrolls on purpose
            if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') bad.push('text wider than box: ' + name(e));
            const text = document.createRange(); text.selectNodeContents(e); const tr = text.getBoundingClientRect();
            if (tr.height && (tr.bottom > r.bottom + 1 || tr.top < r.top - 1)) bad.push('text taller than box: ' + name(e));
          }
          if (!groups.has(e.parentElement)) groups.set(e.parentElement, []);
          groups.get(e.parentElement).push([e, r]);
        });
        groups.forEach(g => g.forEach(([a, x], i) => g.slice(i + 1).forEach(([b, y]) => {
          if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1) bad.push('overlap: ' + name(a) + ' / ' + name(b));
        })));
        const nav = document.querySelector('.nav').getBoundingClientRect(), tab = document.querySelector('.nav-btn.active').getBoundingClientRect();
        if (tab.width && tab.right > Math.min(nav.right, innerWidth) + 1) bad.push('active tab is cut off');
        if (bad.length) throw new Error(bad.length + ' problems: ' + bad.slice(0, 6).join(' | '));
        return els.length + ' elements checked'`);
    }
  }
  await resize(1280);
  await step('rules: collapse, search, remove a keyword and undo', `
    T.nav('categories'); openRulePanels.clear(); renderRules();
    if (document.querySelector('#rulesList .kw-list')) throw new Error('should start collapsed');
    const hdr = [...document.querySelectorAll('#rulesList .cat-tree-header')].find(h => h.textContent.includes('Cinema')); hdr.click();
    if (document.querySelectorAll('#rulesList .kw-list').length !== 1) throw new Error('did not expand');
    const s = document.getElementById('ruleSearch'); s.value = 'queen st'; s.dispatchEvent(new Event('input'));
    if (document.querySelectorAll('#rulesList .kw-list li').length !== 1) throw new Error('search');
    const has = () => rules.some(r => r.keywords.some(k => k.includes('queen st')));
    document.querySelector('#rulesList .del-kw').click(); if (has()) throw new Error('not removed');
    [...document.querySelectorAll('#toastHost .toast-action')].pop().click(); if (!has()) throw new Error('not restored');
    s.value = ''; s.dispatchEvent(new Event('input'));
    ({ categories, rules, xferKeywords } = window.__keep); openCatPanels.clear(); openRulePanels.clear();
    renderXferTags(); renderCatTree(); renderRules(); renderCatSelects(); await saveState(); return true`);
  await step('breakdown by month scrolls in its card, with a fixed header and the selected month in view', `
    const ids = [];
    for (let i = 0; i < 36; i++) { const id = 'bd' + i, d = new Date(2021, i, 10); ids.push(id); savedTxMap[id] = { id, fp: id, account: 'cheque', date: isoDate(d), payee: 'HISTORY', memo: '', combined: 'HISTORY', amount: -10 }; }
    rebuildAllTx(); T.nav('dashboard');
    const box = document.getElementById('breakdownScroll'), rows = box.querySelectorAll('tbody tr').length;
    if (rows < 36 || box.clientHeight > 340 || box.scrollHeight <= box.clientHeight) throw new Error(JSON.stringify([rows, box.clientHeight, box.scrollHeight]));
    box.querySelector('[data-key="2021-02"]').click(); await T.sleep(30);
    const b = box.getBoundingClientRect(), th = box.querySelector('th').getBoundingClientRect(), a = box.querySelector('.active-period').closest('tr').getBoundingClientRect();
    if (activePeriod !== '2021-02' || a.top < th.bottom - 1 || a.bottom > b.bottom + 1 || Math.abs(th.top - b.top) > 1) throw new Error(JSON.stringify([activePeriod, b.top, th.top, a.top, a.bottom, b.bottom]));
    ids.forEach(i => { delete savedTxMap[i]; }); periodIndex = 0; rebuildAllTx(); refreshDashboard();
    return rows + ' months'`);
  await step('overview main-category filter narrows figures, breakdown and the category chips', `
    const mk = (id, category, amount) => ({ id, fp: id, account: 'cheque', date: '2026-12-05', payee: id, memo: '', combined: id, amount, category, manual: true });
    [mk('mf1', 'Fuel', -40), mk('mf2', 'Parking', -5), mk('mf3', 'Rent', -300)].forEach(t => { savedTxMap[t.fp] = t; });
    rebuildAllTx(); T.nav('dashboard');
    const chip = m => document.querySelector('#dashMainChips [data-main="' + m + '"]');
    const ids = () => getDashBaseTx().map(t => t.id).filter(i => i.startsWith('mf')).sort().join();
    const expect = (want, what) => { if (ids() !== want) throw new Error(what + ': ' + ids()); };
    periodMode = 'all'; buildPeriodList(); refreshDashboard(); expect('mf1,mf2,mf3', 'no filter');
    chip('Transport').click(); expect('mf1,mf2', 'Transport');
    if (document.querySelector('#dashMainChips [data-main]').dataset.main !== 'Transport') throw new Error('selected main category is not first');
    if (getDashBaseTx().some(t => getCatParent(t.category) !== 'Transport')) throw new Error('other categories leaked in');
    const cats = [...document.querySelectorAll('#dashCatAvailable [data-cat]')].map(c => c.dataset.cat);
    if (!cats.includes('Fuel') || cats.includes('Rent')) throw new Error('chips ' + cats);
    document.querySelector('#dashCatAvailable [data-cat="Fuel"]').click(); expect('mf1', 'Transport + Fuel');
    chip('Housing').click(); chip('Transport').click(); expect('mf3', 'Housing only');
    if (dashCatFilter.size) throw new Error('hidden category still selected');
    renameCategory('Housing', 'Home'); refreshDashboard(); expect('mf3', 'after rename'); renameCategory('Home', 'Housing'); refreshDashboard();
    document.querySelector('#dashMainChips .all').click(); expect('mf1,mf2,mf3', 'All');
    ['mf1', 'mf2', 'mf3'].forEach(i => { delete savedTxMap[i]; }); periodMode = 'month'; rebuildAllTx(); refreshDashboard();
    return cats`);
  await step('insights: compare months, change, add and remove a month, open a category', `
    const mk = (id, date, category, amount) => ({ id, fp: id, account: 'cheque', date, payee: id, memo: '', combined: id, amount, category, manual: true });
    [mk('cm1', '2022-01-05', 'Fuel', -40), mk('cm2', '2022-02-05', 'Fuel', -60), mk('cm3', '2022-02-06', 'Parking', -15), mk('cm4', '2022-03-05', 'Rent', -300)].forEach(t => { savedTxMap[t.fp] = t; });
    rebuildAllTx(); cmpPicked.month = []; T.nav('insights');
    const latest = getMonthlyGroups().map(g => g.k).slice(-2);
    if (cmpPicked.month.join() !== latest.join()) throw new Error('default months ' + cmpPicked.month);
    const pick = (i, v) => { const s = document.querySelectorAll('#cmpPicks select')[i]; s.value = v; s.dispatchEvent(new Event('change')); };
    pick(0, '2022-01'); pick(1, '2022-02');
    const text = s => document.querySelector(s).textContent.replace(/\\s+/g, ' ').trim();
    if (!text('.cmp-lead').includes('$35.00 more') || !text('.cmp-lead').includes('Transport (+$35.00)')) throw new Error(text('.cmp-lead'));
    const row = n => [...document.querySelectorAll('.cmp-table tbody tr')].find(r => r.cells[0].textContent.trim() === n);
    const vals = n => [...row(n).cells].slice(1).map(c => c.textContent.trim()).join('|');
    if (vals('Transport') !== '$40.00|$75.00|+$35.00 +88%') throw new Error(vals('Transport'));
    row('Transport').querySelector('button').click();
    if (vals('Parking') !== '$0.00|$15.00|+$15.00') throw new Error(vals('Parking'));
    document.getElementById('cmpAdd').click();
    if (cmpPicked.month.length !== 3) throw new Error('month not added');
    document.querySelector('#cmpPicks .sub-chip-del').click();
    if (cmpPicked.month.length !== 2) throw new Error('month not removed');
    cmpPicked.month = ['2022-01', '2022-02', '2022-03', latest[1]]; buildCompare(); return text('.cmp-lead')`);
  await step('insights: compare years, warn about part years, months kept when switching back', `
    const kept = cmpPicked.month.join();
    document.querySelector('#cmpMode [data-mode="year"]').click();
    const s = document.querySelectorAll('#cmpPicks select'); s[0].value = '2022'; s[0].dispatchEvent(new Event('change'));
    const row = [...document.querySelectorAll('.cmp-table tbody tr')].find(r => r.cells[0].textContent.trim() === 'Spent');
    if (cmpPicked.year[0] !== '2022' || row.cells[1].textContent !== '$415.00') throw new Error(cmpPicked.year + row.textContent);
    const note = document.querySelector('.cmp-note').textContent;
    if (!note.includes('2022 has transactions in 3 of 12 months')) throw new Error(note);
    document.querySelector('#cmpMode [data-mode="month"]').click();
    if (cmpPicked.month.join() !== kept) throw new Error('months lost');
    return note`);
  for (const width of [360, 768, 1280]) {
    await resize(width);
    await step('insights: four-month comparison fits its card at ' + width + 'px', `
      const card = document.getElementById('cmpCard').getBoundingClientRect(), wrap = document.querySelector('#cmpBody .table-scroll').getBoundingClientRect();
      const out = [...document.querySelectorAll('#cmpPicks > *, #cmpBody > *')].filter(e => { const r = e.getBoundingClientRect(); return r.left < card.left - 1 || r.right > card.right + 1; });
      if (out.length || wrap.right > card.right + 1 || document.documentElement.scrollWidth > innerWidth) throw new Error('spills: ' + out.map(e => e.className) + ' page ' + document.documentElement.scrollWidth);
      // category names may wrap between words but never inside one
      const split = [...document.querySelectorAll('.cmp-table .cmp-cat > span:not(.dot):not(.cat-tree-chevron)')].filter(e => e.getClientRects().length && e.offsetHeight > 24 * e.textContent.trim().split(/\\s+/).length);
      if (split.length) throw new Error('split words: ' + split.map(e => e.textContent));
      return true`);
  }
  await resize(1280);
  await step('compare months clean-up', `['cm1', 'cm2', 'cm3', 'cm4'].forEach(i => { delete savedTxMap[i]; }); cmpPicked.month = []; cmpPicked.year = []; openCmpCats.clear(); rebuildAllTx(); refreshInsights(); return cmpPicked.month`);
  // payee and memo are always shown whole: every character present, nothing clipped
  await step('long memo data', `
    window.LONG = 'COUNTDOWN AUCKLAND  CENTRAL ' + 'REF1234567890'.repeat(6) + ' Card 1234   particulars and a long memo that must stay whole END';
    ['06', '07', '08'].forEach((m, i) => { savedTxMap['lm' + i] = { id: 'lm' + i, account: 'cheque', date: '2027-' + m + '-10', payee: 'COUNTDOWN', memo: LONG.slice(10), combined: LONG, amount: -50, fp: 'lm' + i, category: 'Fuel' }; });
    rebuildAllTx(); T.nav('dashboard'); return LONG.length`);
  for (const width of [390, 768, 1280]) {
    await resize(width);
    await step('full payee and memo everywhere at ' + width + 'px', `
      const seen = [];
      const check = (sel, need = true) => {
        const els = [...document.querySelectorAll(sel)].filter(e => e.textContent.includes('COUNTDOWN AUCKLAND') && e.getClientRects().length);
        if (need && !els.length) throw new Error('not shown: ' + sel);
        els.forEach(e => {
          if (!e.textContent.includes(LONG)) throw new Error('text changed: ' + sel);
          const cs = getComputedStyle(e);
          if (cs.textOverflow === 'ellipsis' || cs.whiteSpace !== 'pre-wrap' || e.scrollWidth > e.clientWidth + 1 && cs.display !== 'inline') throw new Error('clipped: ' + sel);
          for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
            if (getComputedStyle(p).overflowX === 'hidden' && e.getBoundingClientRect().right > p.getBoundingClientRect().right + 1) throw new Error('cut by ' + p.className + ': ' + sel);
          }
        });
        seen.push(sel + ' ' + els.length);
      };
      T.nav('dashboard'); document.querySelector('.period-tab[data-period="month"], #periodTabs [data-mode="month"]')?.click();
      jumpToDay('2027-08-10');
      check('#calDay .day-payee'); check('.cal-bill-name', innerWidth > 700); check('#sideBills .side-name'); check('#page-dashboard .tx-table td:nth-child(3)', false);
      T.nav('transactions'); const q = document.getElementById('txSearch'); q.value = 'countdown auckland'; q.dispatchEvent(new Event('input')); await T.sleep(250);
      check('#txBody td:nth-child(3)'); q.value = ''; q.dispatchEvent(new Event('input'));
      T.nav('recurring'); document.getElementById('detectRecurringBtn').click(); check('.rec-payee');
      const g = document.getElementById('globalSearch'); g.value = 'countdown auckland'; g.dispatchEvent(new Event('input')); check('.gs-payee', false); g.value = ''; g.dispatchEvent(new Event('input'));
      T.nav('insights'); check('#topPayeesList span');
      if (document.documentElement.scrollWidth > innerWidth) throw new Error('page scrolls sideways');
      return seen`);
  }
  await resize(1280);
  await step('long memo clean-up', `['lm0', 'lm1', 'lm2'].forEach(i => { delete savedTxMap[i]; }); calSelected = null; rebuildAllTx(); T.nav('dashboard'); refreshDashboard(); return true`);
  await step('delete transaction then undo', `
    T.nav('transactions'); document.getElementById('txSearch').value = ''; document.getElementById('txSearch').dispatchEvent(new Event('input'));
    const before = allTx.length;
    document.querySelector('#txBody .del-tx-btn').click();
    if (allTx.length !== before - 1) throw new Error('not deleted');
    [...document.querySelectorAll('#toastHost .toast-action')].pop().click();
    if (allTx.length !== before) throw new Error('not restored');
    return before`);
  await step('budget page renders with edit + remove/undo', `
    budgets['Fuel'] = { monthly: 200 }; T.nav('budgets');
    document.querySelector('.edit-budget').click();
    document.querySelector('.del-budget').click(); if (budgets['Fuel']) throw new Error('not removed');
    [...document.querySelectorAll('#toastHost .toast-action')].pop().click();
    if (!budgets['Fuel']) throw new Error('undo failed: ' + JSON.stringify([...document.querySelectorAll('#toastHost .toast')].map(t => [t.className, t.textContent]))); await T.flush(); return true`);
  await step('insights + forecast render', `T.nav('insights'); return document.getElementById('forecastSummary').textContent.replace(/\\s+/g, ' ').trim().slice(0, 60)`);

  await step('backup v2 round trip', `const b = await encryptData('{"x":1}', 'correct horse'); const bytes = b64ToBytes(b); return [bytes[0], await decryptData(b, 'correct horse')]`);
  await step('wrong password is rejected', `try { await decryptData(await encryptData('x', 'right-password'), 'wrong-password'); } catch { return 'rejected'; } throw new Error('accepted')`);
  await step('old v1 backup imports through the UI', `
    const v1 = await T.legacyV1Encrypt(JSON.stringify({ savedTxMap: { 'cheque|2020-01-01|Old Tx|-1': { id: 'old1', account: 'cheque', date: '2020-01-01', payee: 'Old Tx', memo: '', combined: 'Old Tx', amount: -1, fp: 'cheque|2020-01-01|Old Tx|-1', category: '' } } }), 'legacy-pass');
    const file = new File([JSON.stringify({ bt_encrypted: true, v: 1, data: v1 })], 'old.json');
    const inp = document.getElementById('importSettingsFile'); const dt = new DataTransfer(); dt.items.add(file); inp.files = dt.files;
    inp.dispatchEvent(new Event('change'));
    await T.dialog('legacy-pass');
    await T.waitFor(() => allTx.some(t => t.id === 'old1'));
    return T.lastToast()`);

  await step('save failure shows a banner', `
    const real = Store.writeAll; Store.writeAll = async () => { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; };
    await saveState(); const banner = document.getElementById('saveBanner')?.textContent;
    Store.writeAll = real; await saveState();
    if (!banner || document.getElementById('saveBanner')) throw new Error('banner: ' + banner);
    return banner.slice(0, 60)`);

  // migration from the old localStorage format
  await step('prepare legacy localStorage data', `
    const legacy = { 'cheque|2024-05-01|Legacy Payee|-9': { id: 'lg1', account: 'cheque', date: '2024-05-01', payee: 'Legacy Payee', memo: '', combined: 'Legacy Payee', amount: -9, fp: 'cheque|2024-05-01|Legacy Payee|-9', category: 'Other' } };
    Store.db.close();
    await new Promise((res, rej) => { const r = indexedDB.deleteDatabase(DB_NAME); r.onsuccess = res; r.onerror = rej; r.onblocked = res; });
    localStorage.setItem('bt_savedTx', JSON.stringify(legacy)); localStorage.setItem('bt_rules', '[]');
    return true`);
  await load();
  await step('legacy data migrated to IndexedDB and old copy removed', HELPERS + `
    if (allTx.length !== 1 || allTx[0].id !== 'lg1') throw new Error('got ' + allTx.length);
    if (localStorage.getItem('bt_savedTx') !== null) throw new Error('legacy copy left behind');
    const d = await Store.readAll(); return [Object.keys(d.savedTx).length, Store.backend]`);

  await step('reset all data', `T.nav('settings'); document.getElementById('resetAllBtn').click(); await T.dialog(); await T.flush(); return [allTx.length, categories.length]`);
  await load();
  await step('reset persists after reload', HELPERS + `if (allTx.length) throw new Error(allTx.length); T.visitAll(); return true`);
}

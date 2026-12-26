// ═══════════════════════════════════════════════════════
// CATEGORIES PAGE
// ═══════════════════════════════════════════════════════
function renderColorPicker() {
  document.getElementById('colorPick').innerHTML = CAT_COLORS.map(c => `
<button type="button" class="color-swatch${c === selectedColor ? ' selected' : ''}" style="background:${c}" data-c="${c}" aria-pressed="${c === selectedColor}" aria-label="Colour ${c}"></button>`).join('');
  document.querySelectorAll('.color-swatch').forEach(s => s.onclick = () => { selectedColor = s.dataset.c; renderColorPicker(); });
}
function renderCatTags() { renderCatTree(); } // alias kept for compat

const openCatPanels = new Set(); // main category names whose panel is expanded

function allCategoryNames() { return categories.flatMap(c => [c.name, ...(c.subs || [])]); }
function nameTaken(name, except) {
  const n = name.toLowerCase();
  return allCategoryNames().some(x => x !== except && x.toLowerCase() === n);
}
function txCountFor(names) { const s = new Set(names); return Object.values(savedTxMap).filter(t => s.has(t.category)).length; }

function renderCatTree() {
  const wrap = document.getElementById('catTreeWrap');
  if (!wrap) return;
  wrap.innerHTML = categories.map((c, i) => {
    const subs = c.subs || [];
    const open = openCatPanels.has(c.name);
    return `<div class="cat-tree-item">
  <div class="cat-tree-header" data-ci="${i}" role="button" tabindex="0" aria-expanded="${open}">
    <span class="cat-tree-dot" style="background:${c.color}"></span>
    <span class="cat-tree-name">${esc(c.name)}</span>
    <span class="cat-tree-count">${subs.length ? `${subs.length} subcategor${subs.length !== 1 ? 'ies' : 'y'}` : ''}</span>
    <span class="cat-tree-chevron${open ? ' open' : ''}">${icon('chevron-right', { size: 16 })}</span>
  </div>
  <div class="cat-tree-body${open ? ' open' : ''}" id="cat-body-${i}">
    <div class="sub-list">
      ${subs.map((s, si) => `<span class="sub-chip"><button class="sub-chip-name" data-ci="${i}" data-si="${si}" title="Rename">${esc(s)}</button><button class="sub-chip-del" data-ci="${i}" data-si="${si}" aria-label="Delete ${esc(s)}">${icon('x', { size: 13 })}</button></span>`).join('')}
      ${!subs.length ? '<span class="empty-note">No subcategories yet</span>' : ''}
    </div>
    <div class="sub-add-row">
      <input type="text" class="sub-input" data-ci="${i}" placeholder="Add subcategory" aria-label="New subcategory of ${esc(c.name)}">
      <button class="btn btn-sm sub-add-btn" data-ci="${i}">Add</button>
    </div>
    <div class="item-actions">
      <button class="btn btn-xs rename-cat-btn" data-ci="${i}">Rename category</button>
      <button class="btn btn-xs btn-danger del-cat-btn" data-ci="${i}">Delete category</button>
    </div>
  </div>
</div>`;
  }).join('');

  // toggle expand
  wrap.querySelectorAll('.cat-tree-header').forEach(hdr => {
    hdr.onclick = e => {
      if (e.target.closest('button')) return;
      const name = categories[+hdr.dataset.ci].name;
      if (openCatPanels.has(name)) openCatPanels.delete(name); else openCatPanels.add(name);
      renderCatTree();
    };
    hdr.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === hdr) { e.preventDefault(); hdr.click(); } };
  });

  wrap.querySelectorAll('.rename-cat-btn').forEach(btn => btn.onclick = () => promptRename(categories[+btn.dataset.ci].name));
  wrap.querySelectorAll('.sub-chip-name').forEach(btn => btn.onclick = () => promptRename(categories[+btn.dataset.ci].subs[+btn.dataset.si]));

  // delete main category (and its subcategories)
  wrap.querySelectorAll('.del-cat-btn').forEach(btn => btn.onclick = async () => {
    const c = categories[+btn.dataset.ci];
    const names = [c.name, ...(c.subs || [])];
    if (!await confirmDialog({ title: `Delete "${c.name}"?`, message: deleteImpactText(names), confirmLabel: 'Delete category', danger: true })) return;
    categories.splice(categories.indexOf(c), 1);
    removeCategoryNames(names);
  });

  // delete subcategory
  wrap.querySelectorAll('.sub-chip-del').forEach(btn => btn.onclick = async () => {
    const c = categories[+btn.dataset.ci], s = c.subs[+btn.dataset.si];
    if (txCountFor([s]) || budgets[s] || rules.some(r => r.category === s)) {
      if (!await confirmDialog({ title: `Delete "${s}"?`, message: deleteImpactText([s]), confirmLabel: 'Delete subcategory', danger: true })) return;
    }
    c.subs.splice(c.subs.indexOf(s), 1);
    removeCategoryNames([s]);
  });

  // add subcategory
  wrap.querySelectorAll('.sub-add-btn').forEach(btn => btn.onclick = () => {
    const c = categories[+btn.dataset.ci];
    const inp = wrap.querySelector(`.sub-input[data-ci="${btn.dataset.ci}"]`);
    const name = inp.value.trim(); if (!name) return;
    if (nameTaken(name)) { toast(`"${name}" is already a category or subcategory.`, { type: 'error' }); return; }
    (c.subs = c.subs || []).push(name);
    openCatPanels.add(c.name);
    saveState(); renderCatTree(); renderCatSelects();
    wrap.querySelector(`.sub-input[data-ci="${btn.dataset.ci}"]`)?.focus();
  });

  wrap.querySelectorAll('.sub-input').forEach(inp => inp.onkeydown = e => {
    if (e.key === 'Enter') wrap.querySelector(`.sub-add-btn[data-ci="${inp.dataset.ci}"]`).click();
  });
}

function deleteImpactText(names) {
  const n = txCountFor(names);
  const r = rules.filter(x => names.includes(x.category)).length;
  const b = names.filter(x => budgets[x]).length;
  const parts = [];
  if (names.length > 1) parts.push(`Its ${names.length - 1} subcategor${names.length === 2 ? 'y' : 'ies'} will be deleted too.`);
  parts.push(n ? `${n} transaction${n !== 1 ? 's' : ''} will become uncategorised (matching rules may re-categorise them).` : 'No transactions use it.');
  if (r) parts.push(`${r} rule${r !== 1 ? 's' : ''} will be removed.`);
  if (b) parts.push(`${b} budget${b !== 1 ? 's' : ''} will be removed.`);
  return parts.join('\n');
}

// Clear every reference to deleted category names, then refresh.
function removeCategoryNames(names) {
  const s = new Set(names);
  Object.values(savedTxMap).forEach(t => { if (s.has(t.category)) { t.category = ''; t.manual = false; } });
  rules = rules.filter(r => !s.has(r.category));
  names.forEach(n => { delete budgets[n]; dashCatFilter.delete(n); dashMainFilter.delete(n); });
  saveState(); rebuildAllTx(); renderCatTree(); renderCatSelects(); renderRules();
}

async function promptRename(oldName) {
  const newName = await promptDialog({
    title: `Rename "${oldName}"`, value: oldName, confirmLabel: 'Rename',
    message: 'Transactions, rules and budgets using this name are updated too.',
    validate: v => v !== oldName && nameTaken(v, oldName) ? `"${v}" already exists.` : null,
  });
  if (!newName || newName === oldName) return;
  renameCategory(oldName, newName);
  toast(`Renamed "${oldName}" to "${newName}".`, { type: 'success' });
}

function renameCategory(oldName, newName) {
  categories.forEach(c => {
    if (c.name === oldName) { c.name = newName; if (openCatPanels.delete(oldName)) openCatPanels.add(newName); }
    c.subs = (c.subs || []).map(s => s === oldName ? newName : s);
  });
  Object.values(savedTxMap).forEach(t => { if (t.category === oldName) t.category = newName; });
  rules.forEach(r => { if (r.category === oldName) r.category = newName; });
  if (budgets[oldName] !== undefined) { budgets[newName] = budgets[oldName]; delete budgets[oldName]; }
  if (dashCatFilter.delete(oldName)) dashCatFilter.add(newName);
  if (dashMainFilter.delete(oldName)) dashMainFilter.add(newName);
  if (txCatFilterVal === oldName) txCatFilterVal = newName;
  saveState(); rebuildAllTx(); renderCatTree(); renderCatSelects(); renderRules();
}

document.getElementById('addCatBtn').onclick = () => {
  const name = document.getElementById('newCatName').value.trim(); if (!name) return;
  if (nameTaken(name)) { toast(`"${name}" is already a category or subcategory.`, { type: 'error' }); return; }
  categories.push({ name, color: selectedColor, subs: [] });
  document.getElementById('newCatName').value = '';
  saveState(); renderCatTree(); renderCatSelects();
};
document.getElementById('newCatName').onkeydown = e => { if (e.key === 'Enter') document.getElementById('addCatBtn').click(); };

function catOptionsHtml() {
  return categories.map(c => {
    const subs = (c.subs || []);
    if (subs.length) {
      return `<optgroup label="${esc(c.name)}">
    <option value="${esc(c.name)}" style="font-weight:700">${esc(c.name)}</option>
    ${subs.map(s => `<option value="${esc(s)}">  ${esc(s)}</option>`).join('')}
  </optgroup>`;
    }
    return `<option value="${esc(c.name)}" style="font-weight:700">${esc(c.name)}</option>`;
  }).join('');
}
function renderCatSelects() {
  const rc = document.getElementById('ruleCat'); if (rc) rc.innerHTML = catOptionsHtml();
}
// Grouped <select> options for transaction category assignment
function buildCatOpts() { return `<option value="">— unset —</option>` + catOptionsHtml(); }

// ═══════════════════════════════════════════════════════
// RULES
// ═══════════════════════════════════════════════════════
const openRulePanels = new Set(); // categories whose rule is expanded
let ruleSearch = '';

function renderRules() {
  const wrap = document.getElementById('rulesList');
  document.getElementById('ruleSearch').hidden = !rules.length;
  if (!rules.length) {
    wrap.innerHTML = '<p class="empty-note">No rules yet. Pick a category for any transaction to create one.</p>';
    return;
  }
  // "Matched" = transactions this rule actually decides (the most specific matching keyword wins)
  const wins = rules.map(() => 0);
  allTx.forEach(t => { if (t.type === 'transfer') return; const i = bestRuleIndex(rules, t.combined); if (i >= 0) wins[i]++; });
  // Searching opens the matching rules and shows only the matching keywords (all of them if the category matches).
  const shown = rules.map((r, ri) => ({
    r, ri, kws: r.keywords.map((k, ki) => ({ k, ki })).filter(({ k }) => !ruleSearch || r.category.toLowerCase().includes(ruleSearch) || String(k).toLowerCase().includes(ruleSearch)),
  })).filter(x => x.kws.length).sort((a, b) => a.r.category.localeCompare(b.r.category));
  wrap.innerHTML = shown.map(({ r, ri, kws }) => {
    const open = !!ruleSearch || openRulePanels.has(r.category), n = r.keywords.length;
    return `<div class="cat-tree-item">
  <div class="cat-tree-header" data-ri="${ri}" role="button" tabindex="0" aria-expanded="${open}">
    <span class="cat-tree-dot" style="background:${getCatColor(r.category)}"></span>
    <span class="cat-tree-name">${esc(r.category)}</span>
    <span class="cat-tree-count" title="${n} keyword${n !== 1 ? 's' : ''}, deciding ${wins[ri]} transaction${wins[ri] !== 1 ? 's' : ''}">${n} keyword${n !== 1 ? 's' : ''} · ${wins[ri]} matched</span>
    <span class="cat-tree-chevron${open ? ' open' : ''}">${icon('chevron-right', { size: 16 })}</span>
  </div>
  <div class="cat-tree-body${open ? ' open' : ''}">${!open ? '' : `
    <ul class="kw-list">${kws.map(({ k, ki }) => `<li><span class="kw-text">${esc(k)}</span><button class="sub-chip-del del-kw" data-ri="${ri}" data-ki="${ki}" aria-label="Remove keyword ${esc(k)}">${icon('x', { size: 14 })}</button></li>`).join('')}</ul>
    <div class="item-actions"><button class="btn btn-xs btn-danger del-rule" data-ri="${ri}">Delete rule</button></div>`}
  </div>
</div>`;
  }).join('') || '<p class="empty-note">No rules match your search.</p>';

  wrap.querySelectorAll('.cat-tree-header').forEach(hdr => {
    hdr.onclick = () => {
      if (ruleSearch) return; // every match is already open
      const name = rules[+hdr.dataset.ri].category;
      if (!openRulePanels.delete(name)) openRulePanels.add(name);
      renderRules();
      wrap.querySelector(`.cat-tree-header[data-ri="${hdr.dataset.ri}"]`)?.focus();
    };
    hdr.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hdr.click(); } };
  });
  // Both removals can be undone; transactions keep the category they already have.
  const change = (message, fn) => {
    const before = structuredClone(rules);
    fn(); saveState(); renderRules();
    toast(message, { action: { label: 'Undo', fn: () => { rules = before; saveState(); renderRules(); } } });
  };
  wrap.querySelectorAll('.del-kw').forEach(btn => btn.onclick = () => {
    const ri = +btn.dataset.ri, r = rules[ri], k = r.keywords[+btn.dataset.ki];
    change(`Removed "${k}" from ${r.category}.`, () => { r.keywords.splice(+btn.dataset.ki, 1); if (!r.keywords.length) rules.splice(ri, 1); });
  });
  wrap.querySelectorAll('.del-rule').forEach(btn => btn.onclick = () => {
    const ri = +btn.dataset.ri;
    change(`Deleted the ${rules[ri].category} rule.`, () => rules.splice(ri, 1));
  });
}
document.getElementById('ruleSearch').oninput = e => { ruleSearch = e.target.value.trim().toLowerCase(); renderRules(); };

// Re-run rules over every transaction except transfers and ones categorised by hand.
// dryRun: just count what would change.
function reapplyRules(dryRun = false) {
  let changed = 0;
  allTx.forEach(t => {
    if (t.type === 'transfer' || t.manual) return;
    const c = cleanCategoryFor(t);
    if (c !== (t.category || '')) { changed++; if (!dryRun) t.category = c; }
  });
  return changed;
}

document.getElementById('reapplyRulesBtn').onclick = async () => {
  const before = structuredClone(rules);
  const fix = repairRules();
  const n = reapplyRules(true);
  const ruleNote = (fix.added ? `${fix.added} rule keyword${fix.added !== 1 ? 's' : ''} will be added so your hand-picked categories stick. ` : '')
    + (fix.removed.length ? `Too-broad keyword${fix.removed.length !== 1 ? 's' : ''} removed: ${fix.removed.map(k => `"${k}"`).join(', ')}. ` : '');
  if (!n && !ruleNote) { toast('Every transaction already matches your rules.'); return; }
  const ok = await confirmDialog({
    title: 'Re-apply rules?',
    message: (ruleNote ? ruleNote + '\n' : '')
      + `${n} transaction${n !== 1 ? 's' : ''} will change: each gets the category of its best-matching rule, or none if only a few words matched.\nCategories you picked by hand are not changed.`,
    confirmLabel: n ? `Update ${n}` : 'Update rules',
  });
  if (!ok) { rules = before; return; }
  reapplyRules();
  saveState(); renderRules(); buildTxTable(); buildDashCatChips();
  toast(n ? `Updated ${n} transaction${n !== 1 ? 's' : ''}.` : 'Rules updated.', { type: 'success' });
};

document.getElementById('addRuleBtn').onclick = () => {
  const kw = document.getElementById('ruleKw').value.trim();
  const cat = document.getElementById('ruleCat').value;
  if (!kw || !cat) return;
  const keywords = kw.split(',').map(k => k.trim().toLowerCase()).filter(Boolean);
  const existing = rules.find(r => r.category === cat);
  if (existing) { keywords.forEach(k => { if (!existing.keywords.includes(k)) existing.keywords.push(k); }); }
  else rules.push({ keywords, category: cat });
  document.getElementById('ruleKw').value = '';
  const changed = reapplyRules();
  saveState(); renderRules(); buildTxTable(); buildDashCatChips();
  toast(`Rule saved${changed ? ` — ${changed} transaction${changed !== 1 ? 's' : ''} re-categorised` : ''}. Categories you picked by hand are never changed by rules.`);
};
document.getElementById('ruleKw').onkeydown = e => { if (e.key === 'Enter') document.getElementById('addRuleBtn').click(); };

document.getElementById('tidyRulesBtn').onclick = async () => {
  const { rules: tidied, removed } = tidyRules(rules);
  const emptied = rules.length - tidied.length;
  if (!removed) { toast('Rules are already tidy.'); return; }
  if (!await confirmDialog({
    title: 'Tidy rules?',
    message: `Removes ${removed} keyword${removed !== 1 ? 's' : ''}: duplicate and empty keywords are dropped${emptied ? `, leaving ${emptied} empty rule${emptied !== 1 ? 's' : ''} to delete` : ''}.\nExisting transaction categories are not changed.`,
    confirmLabel: 'Tidy rules',
  })) return;
  rules = tidied;
  saveState(); renderRules();
  toast(`Removed ${removed} duplicate keyword${removed !== 1 ? 's' : ''}.`, { type: 'success' });
};

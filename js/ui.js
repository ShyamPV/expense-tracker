// ═══════════════════════════════════════════════════════
// UI HELPERS — toasts, dialogs, banner, icons
// (replace the browser's alert / confirm / prompt boxes; all themed via CSS variables)
// ═══════════════════════════════════════════════════════

// ── Toasts ───────────────────────────────────────────────
// toast('Saved') · toast('Failed', { type: 'error' }) · toast('Deleted', { action: { label: 'Undo', fn } })
function toast(message, { type = 'info', action = null, duration } = {}) {
  let host = document.getElementById('toastHost');
  if (!host) { host = document.createElement('div'); host.id = 'toastHost'; host.setAttribute('aria-live', 'polite'); document.body.appendChild(host); }
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.setAttribute('role', type === 'error' ? 'alert' : 'status');
  const msg = document.createElement('span');
  msg.textContent = message;
  el.appendChild(msg);
  if (action) {
    const b = document.createElement('button');
    b.className = 'toast-action'; b.textContent = action.label;
    b.onclick = () => { dismiss(); action.fn(); };
    el.appendChild(b);
  }
  const x = document.createElement('button');
  x.className = 'toast-close'; x.setAttribute('aria-label', 'Dismiss'); x.innerHTML = icon('x', { size: 14 });
  x.onclick = () => dismiss();
  el.appendChild(x);
  host.appendChild(el);
  // keep at most 4 on screen — drop the oldest
  const live = [...host.querySelectorAll('.toast:not(.toast-out)')];
  live.slice(0, Math.max(0, live.length - 4)).forEach(t => { t.classList.add('toast-out'); setTimeout(() => t.remove(), 200); });
  let timer = setTimeout(dismiss, duration ?? (action ? 8000 : type === 'error' ? 9000 : 4000));
  el.onmouseenter = () => clearTimeout(timer);
  el.onmouseleave = () => { timer = setTimeout(dismiss, 2500); };
  function dismiss() { clearTimeout(timer); el.classList.add('toast-out'); setTimeout(() => el.remove(), 200); }
  return dismiss;
}

// ── Persistent banner (used for storage failures) ───────
function showBanner(message, { id = 'appBanner', type = 'error' } = {}) {
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement('div');
    el.id = id; el.className = `app-banner app-banner-${type}`; el.setAttribute('role', 'alert');
    document.querySelector('.container')?.prepend(el);
  }
  el.innerHTML = `<span>${esc(message)}</span><button class="toast-close" aria-label="Dismiss">${icon('x', { size: 14 })}</button>`;
  el.querySelector('button').onclick = () => el.remove();
}
function hideBanner(id = 'appBanner') { document.getElementById(id)?.remove(); }

// ── Modal dialogs ────────────────────────────────────────
// Builds a .modal-overlay with a .modal card; resolves via the returned promise.
function openModal(innerHtml, { onKey } = {}) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.style.zIndex = 500;
  overlay.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${innerHtml}</div>`;
  document.body.appendChild(overlay);
  const prevFocus = document.activeElement;
  const close = () => { overlay.remove(); document.removeEventListener('keydown', keyHandler, true); prevFocus?.focus?.(); };
  const keyHandler = e => onKey && onKey(e);
  document.addEventListener('keydown', keyHandler, true);
  return { overlay, card: overlay.firstElementChild, close };
}

// await confirmDialog({ title, message, confirmLabel, danger }) → true / false
function confirmDialog({ title = 'Are you sure?', message = '', confirmLabel = 'OK', cancelLabel = 'Cancel', danger = false } = {}) {
  return new Promise(resolve => {
    let m;
    const done = v => { m.close(); resolve(v); };
    m = openModal(`
      <h3>${esc(title)}</h3>
      ${message ? `<p class="modal-sub" style="white-space:pre-line">${esc(message)}</p>` : ''}
      <div class="btn-row">
        <button class="btn" data-act="cancel">${esc(cancelLabel)}</button>
        <button class="btn ${danger ? 'btn-danger-solid' : 'btn-primary'}" data-act="ok">${esc(confirmLabel)}</button>
      </div>`, { onKey: e => { if (e.key === 'Escape') { e.preventDefault(); done(false); } } });
    m.overlay.onclick = e => { if (e.target === m.overlay) done(false); };
    m.card.querySelector('[data-act=cancel]').onclick = () => done(false);
    const ok = m.card.querySelector('[data-act=ok]');
    ok.onclick = () => done(true);
    ok.focus();
  });
}

// await promptDialog({ title, message, value, type: 'text'|'password', validate }) → string or null
// validate(value) may return an error message to keep the dialog open.
function promptDialog({ title, message = '', value = '', type = 'text', placeholder = '', confirmLabel = 'OK', validate } = {}) {
  return new Promise(resolve => {
    let m;
    const done = v => { m.close(); resolve(v); };
    m = openModal(`
      <h3>${esc(title)}</h3>
      ${message ? `<p class="modal-sub">${esc(message)}</p>` : ''}
      <input class="modal-input" type="${type === 'password' ? 'password' : 'text'}" placeholder="${esc(placeholder)}" value="${esc(value)}" autocomplete="${type === 'password' ? 'new-password' : 'off'}">
      <div class="modal-error" hidden></div>
      <div class="btn-row">
        <button class="btn" data-act="cancel">Cancel</button>
        <button class="btn btn-primary" data-act="ok">${esc(confirmLabel)}</button>
      </div>`, { onKey: e => { if (e.key === 'Escape') { e.preventDefault(); done(null); } } });
    const inp = m.card.querySelector('input'), err = m.card.querySelector('.modal-error');
    const submit = () => {
      const v = type === 'password' ? inp.value : inp.value.trim();
      const problem = !v ? 'Please enter a value.' : validate ? validate(v) : null;
      if (problem) { err.textContent = problem; err.hidden = false; inp.focus(); return; }
      done(v);
    };
    m.card.querySelector('[data-act=cancel]').onclick = () => done(null);
    m.card.querySelector('[data-act=ok]').onclick = submit;
    inp.onkeydown = e => { if (e.key === 'Enter') submit(); };
    inp.focus(); inp.select();
  });
}

// ── Icons (inline SVG, replaces the external icon font) ──
const ICONS = {
  upload: '<path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/><path d="M7 9l5-5 5 5"/><path d="M12 4v12"/>',
  'circle-check': '<circle cx="12" cy="12" r="9"/><path d="M9 12l2 2 4-4"/>',
  pencil: '<path d="M4 20h4L18.5 9.5a2.83 2.83 0 0 0-4-4L4 16v4"/><path d="M13.5 6.5l4 4"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><circle cx="12" cy="16" r="1"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  'lock-open': '<rect x="5" y="11" width="14" height="10" rx="2"/><circle cx="12" cy="16" r="1"/><path d="M8 11V7a4 4 0 0 1 8 0"/>',
  import: '<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 21h14"/>',
  calendar: '<rect x="3" y="4.5" width="18" height="16.5" rx="3.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
  insights: '<path d="M3 20.5h18"/><path d="M5 15.5l4.5-5 4 3.5 5.5-8"/>',
  budgets: '<path d="M12 3a9 9 0 1 0 9 9h-9z"/><path d="M15 2.6A9 9 0 0 1 21.4 9H15z"/>',
  recurring: '<path d="M17 2.5l3 3-3 3"/><path d="M4 11.5v-2a4 4 0 0 1 4-4h12"/><path d="M7 21.5l-3-3 3-3"/><path d="M20 12.5v2a4 4 0 0 1-4 4H4"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4.5" cy="6" r="1.2"/><circle cx="4.5" cy="12" r="1.2"/><circle cx="4.5" cy="18" r="1.2"/>',
  tag: '<path d="M3 12V4.5A1.5 1.5 0 0 1 4.5 3H12l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  sliders: '<path d="M4 6h9M19 6h1M4 12h3M13 12h7M4 18h11M21 18h-1"/><circle cx="16" cy="6" r="2.5"/><circle cx="10" cy="12" r="2.5"/><circle cx="18" cy="18" r="2.5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M2 12h2.5M19.5 12H22M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>',
  moon: '<path d="M20.5 13.2A8.5 8.5 0 1 1 10.8 3.5a6.6 6.6 0 0 0 9.7 9.7z"/>',
  'chevron-left': '<path d="M15 5l-7 7 7 7"/>',
  'chevron-right': '<path d="M9 5l7 7-7 7"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20.5 20.5l-4.5-4.5"/>',
  alert: '<path d="M10.3 3.9L2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4.5M12 17.5v.01"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 3.5V8h4.5"/><path d="M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 20.5V16h-4.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  wallet: '<rect x="3" y="6" width="18" height="14" rx="3.5"/><path d="M3 10h18"/><path d="M16 15h2"/><path d="M6 6V5a2 2 0 0 1 2-2h8"/>',
};
function icon(name, { size = 16, color = 'currentColor', stroke = 1.9 } = {}) {
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

// Theme colour from the CSS custom properties (charts can't read var() themselves).
// sys('pos-fill') → '#34C759' · sys('accent', .1) → 'rgba(0,122,255,0.1)'
function sys(name, alpha) {
  const v = getComputedStyle(document.documentElement).getPropertyValue('--' + name).trim() || '#8e8e93';
  if (alpha == null) return v;
  const m = /^#([0-9a-f]{6})$/i.exec(v);
  if (!m) return v;
  const n = parseInt(m[1], 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${alpha})`;
}

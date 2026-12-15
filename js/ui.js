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
  x.className = 'toast-close'; x.setAttribute('aria-label', 'Dismiss'); x.textContent = '×';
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
  el.innerHTML = `<span>${esc(message)}</span><button class="toast-close" aria-label="Dismiss">×</button>`;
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
};
function icon(name, { size = 16, color = 'currentColor' } = {}) {
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

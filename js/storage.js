// ═══════════════════════════════════════════════════════
// PERSIST — IndexedDB (falls back to localStorage if IndexedDB is unavailable)
// ═══════════════════════════════════════════════════════
// localStorage holds only ~5 MB, so transaction history now lives in IndexedDB.
// Data from older versions is moved across automatically on first load.
const LEGACY_KEYS = { accounts: 'bt_accounts', budgets: 'bt_budgets', cats: 'bt_cats', rules: 'bt_rules', xfer: 'bt_xfer', savedTx: 'bt_savedTx' };
const STATE_KEYS = Object.keys(LEGACY_KEYS);
const DB_NAME = 'budget-tracker', DB_STORE = 'state';

const idbReq = req => new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });
const idbTx = tx => new Promise((res, rej) => { tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error || new Error('Write aborted')); });

const Store = {
  backend: null, // 'idb' | 'local'
  db: null,
  async open() {
    try {
      if (!window.indexedDB) throw new Error('IndexedDB not available');
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(DB_STORE);
      this.db = await idbReq(req);
      this.backend = 'idb';
    } catch (e) {
      console.warn('IndexedDB unavailable, using localStorage', e);
      this.backend = 'local';
    }
    // ask the browser not to evict our data under storage pressure (best effort)
    try { await navigator.storage?.persist?.(); } catch (e) { }
  },
  async readAll() {
    if (this.backend === 'local') return readLegacy() || {};
    const tx = this.db.transaction(DB_STORE, 'readonly'), st = tx.objectStore(DB_STORE);
    const out = {};
    await Promise.all(STATE_KEYS.map(async k => { const v = await idbReq(st.get(k)); if (v !== undefined) out[k] = v; }));
    return out;
  },
  async writeAll(data) {
    if (this.backend === 'local') {
      STATE_KEYS.forEach(k => localStorage.setItem(LEGACY_KEYS[k], JSON.stringify(data[k])));
      return;
    }
    const tx = this.db.transaction(DB_STORE, 'readwrite'), st = tx.objectStore(DB_STORE);
    STATE_KEYS.forEach(k => st.put(data[k], k));
    await idbTx(tx);
  },
  async clear() {
    if (this.backend === 'idb') { const tx = this.db.transaction(DB_STORE, 'readwrite'); tx.objectStore(DB_STORE).clear(); await idbTx(tx); }
    clearLegacy();
  },
};

// Old versions stored everything in localStorage under bt_* keys
function readLegacy() {
  const out = {};
  let found = false;
  for (const k of STATE_KEYS) {
    try {
      const raw = localStorage.getItem(LEGACY_KEYS[k]);
      if (raw !== null) { out[k] = JSON.parse(raw); found = true; }
    } catch (e) { console.warn('Could not read stored ' + k, e); }
  }
  return found ? out : null;
}
function clearLegacy() { try { Object.values(LEGACY_KEYS).forEach(k => localStorage.removeItem(k)); } catch (e) { } }

function snapshot() {
  return { accounts: ACCOUNTS, budgets, cats: categories, rules, xfer: xferKeywords, savedTx: savedTxMap };
}

// ── Saving ───────────────────────────────────────────────
// saveState() can be called as often as needed: writes are batched and run one at a time,
// always saving the latest state. Failures are shown on screen, not just in the console.
let saveChain = Promise.resolve(), saveQueued = false, saveBusy = 0, saveFailed = false;
function saveState() {
  if (saveQueued) return saveChain;
  saveQueued = true; saveBusy++;
  saveChain = saveChain
    .then(() => new Promise(r => setTimeout(r, 30)))
    .then(() => { saveQueued = false; return Store.writeAll(snapshot()); })
    .then(() => { if (saveFailed) { saveFailed = false; hideBanner('saveBanner'); toast('Saving works again.', { type: 'success' }); } })
    .catch(e => {
      saveFailed = true;
      console.warn('Save failed', e);
      showBanner(`Your latest changes could not be saved (${e && e.name === 'QuotaExceededError' ? 'browser storage is full' : (e && e.message) || e}). Export a backup from Settings so nothing is lost.`, { id: 'saveBanner' });
    })
    .finally(() => { saveBusy--; });
  return saveChain;
}
window.addEventListener('beforeunload', e => { if (saveBusy > 0) { e.preventDefault(); e.returnValue = ''; } });

// ── Loading ──────────────────────────────────────────────
function initAccountData() {
  // build accountData keys from current ACCOUNTS list
  const fresh = {};
  ACCOUNTS.forEach(a => { fresh[a.id] = accountData[a.id] || []; });
  accountData = fresh;
  dashAcctFilter = new Set(ACCOUNTS.map(a => a.id));
  txAcctFilter = new Set(ACCOUNTS.map(a => a.id));
}

function applyState(d) {
  ACCOUNTS = Array.isArray(d.accounts) ? d.accounts : structuredClone(DEFAULT_ACCOUNTS);
  budgets = d.budgets && typeof d.budgets === 'object' ? d.budgets : {};
  categories = Array.isArray(d.cats) && d.cats.length ? d.cats : structuredClone(DEFAULT_CATEGORIES);
  rules = Array.isArray(d.rules) ? d.rules : [];
  xferKeywords = Array.isArray(d.xfer) && d.xfer.length ? d.xfer : [...DEFAULT_XFER_KEYWORDS];
  savedTxMap = d.savedTx && typeof d.savedTx === 'object' ? d.savedTx : {};
  accountData = {};
  initAccountData();
}

async function loadState() {
  await Store.open();
  let d = {};
  try { d = await Store.readAll(); }
  catch (e) { console.warn('Load failed', e); showBanner('Saved data could not be read: ' + e.message, { id: 'saveBanner' }); }

  // First run after upgrading: move localStorage data into IndexedDB, verify, then free the old copy.
  if (Store.backend === 'idb' && !STATE_KEYS.some(k => k in d)) {
    const legacy = readLegacy();
    if (legacy) {
      try {
        await Store.writeAll({ ...snapshotDefaults(), ...legacy });
        const check = await Store.readAll();
        const want = Object.keys(legacy.savedTx || {}).length, got = Object.keys(check.savedTx || {}).length;
        if (got !== want) throw new Error(`verification failed (${got} of ${want} transactions)`);
        clearLegacy();
        d = check;
        if (want) setTimeout(() => toast(`Moved ${want} saved transactions to larger browser storage.`, { type: 'success' }), 300);
      } catch (e) {
        console.warn('Migration failed — keeping localStorage copy', e);
        d = legacy;
      }
    }
  }
  applyState(d);
}
function snapshotDefaults() {
  return { accounts: structuredClone(DEFAULT_ACCOUNTS), budgets: {}, cats: structuredClone(DEFAULT_CATEGORIES), rules: [], xfer: [...DEFAULT_XFER_KEYWORDS], savedTx: {} };
}

async function storageSummary() {
  const where = Store.backend === 'idb' ? 'database (IndexedDB)' : 'localStorage (limited to about 5 MB)';
  try {
    const { usage, quota } = await navigator.storage.estimate();
    if (usage !== undefined && quota) return `Stored in this browser's ${where}: ${(usage / 1048576).toFixed(1)} MB used of ${(quota / 1048576 / 1024).toFixed(1)} GB available.`;
  } catch (e) { }
  return `Stored in this browser's ${where}.`;
}

// ═══════════════════════════════════════════════════════
// CRYPTO HELPERS  (AES-GCM via Web Crypto API)
// ═══════════════════════════════════════════════════════
// Backup format v2: [0x02][16-byte random salt][12-byte IV][ciphertext], PBKDF2-SHA256 600k iterations.
// Format v1 (older backups): [0x01][IV][ciphertext], salt = the password itself, 200k iterations — still readable.
const KDF_ITERATIONS = { 1: 200000, 2: 600000 };

async function deriveKey(password, saltBytes, iterations) {
  const keyMaterial = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), { name: 'PBKDF2' }, false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: saltBytes, iterations, hash: 'SHA-256' },
    keyMaterial, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
  );
}

function bytesToB64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}
function b64ToBytes(b64) {
  const bin = atob(b64), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function encryptData(plaintext, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, KDF_ITERATIONS[2]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plaintext)));
  const out = new Uint8Array(1 + 16 + 12 + ct.length);
  out[0] = 2; out.set(salt, 1); out.set(iv, 17); out.set(ct, 29);
  return bytesToB64(out);
}

async function decryptData(b64, password) {
  const bytes = b64ToBytes(b64);
  let key, iv, ct;
  if (bytes[0] === 1) {
    iv = bytes.slice(1, 13); ct = bytes.slice(13);
    key = await deriveKey(password, new TextEncoder().encode(password), KDF_ITERATIONS[1]);
  } else if (bytes[0] === 2) {
    const salt = bytes.slice(1, 17); iv = bytes.slice(17, 29); ct = bytes.slice(29);
    key = await deriveKey(password, salt, KDF_ITERATIONS[2]);
  } else throw new Error('Unknown backup format version ' + bytes[0]);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
  return new TextDecoder().decode(plain);
}

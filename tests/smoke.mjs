// End-to-end smoke test: opens index.html in a headless Edge/Chrome (throwaway profile),
// drives the real UI through the main flows and fails on any page error.
//
//   node tests/smoke.mjs            (set BROWSER=path\to\chrome.exe to pick a browser)
//
// Needs Node 22+ (built-in WebSocket). No npm packages required.
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pageUrl = pathToFileURL(join(root, 'index.html')).href;

const candidates = [
  process.env.BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge',
].filter(Boolean);
const browserPath = candidates.find(p => existsSync(p));
if (!browserPath) { console.error('No Chrome/Edge found — set BROWSER=/path/to/browser'); process.exit(2); }

const profile = mkdtempSync(join(tmpdir(), 'bt-smoke-'));
const proc = spawn(browserPath, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', '--disable-extensions', 'about:blank'], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function devtoolsPort() {
  for (let i = 0; i < 100; i++) {
    try { return readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0].trim(); } catch { await sleep(100); }
  }
  throw new Error('browser did not start');
}

let ws, msgId = 0;
const pending = new Map(), problems = [];
function send(method, params = {}) {
  const id = ++msgId;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((res, rej) => pending.set(id, { res, rej }));
}
async function evaluate(expr) {
  const r = await send('Runtime.evaluate', { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}
async function load(url = pageUrl) {
  await send('Page.navigate', { url });
  for (let i = 0; i < 100; i++) {
    await sleep(100);
    try { if (await evaluate('return window.__btReady === true')) return; } catch { }
  }
  throw new Error('app did not become ready (window.__btReady)');
}

let passed = 0;
async function step(name, expr) {
  const before = problems.length;
  try {
    const v = await evaluate(expr);
    await sleep(50);
    if (problems.length > before) throw new Error(problems.slice(before).join('\n'));
    passed++; console.log('  ok  ', name, v !== undefined ? `→ ${JSON.stringify(v)}` : '');
  } catch (e) { console.log('  FAIL', name, '\n       ', String(e.message).split('\n').join('\n        ')); process.exitCode = 1; }
}

try {
  const port = await devtoolsPort();
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); return; }
    if (m.method === 'Runtime.exceptionThrown') problems.push('page exception: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') problems.push('console.error: ' + m.params.args.map(a => a.value ?? a.description).join(' '));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') problems.push('log: ' + m.params.entry.text + ' ' + (m.params.entry.url || ''));
  };
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');

  await send('Emulation.setDeviceMetricsOverride', { width: +(process.env.SMOKE_WIDTH || 1280), height: +(process.env.SMOKE_HEIGHT || 900), deviceScaleFactor: 1, mobile: false });
  const resize = async (width, height = 900) => { await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }); await sleep(100); };
  // optional: SMOKE_STEPS=other-steps.mjs, SMOKE_SHOTS=dir (steps can call shot('name') to save a PNG)
  const shot = async name => {
    if (!process.env.SMOKE_SHOTS) return;
    const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    writeFileSync(join(process.env.SMOKE_SHOTS, name + '.png'), Buffer.from(data, 'base64'));
  };
  const { steps } = await import(pathToFileURL(resolve(process.env.SMOKE_STEPS || join(root, 'tests', 'smoke-steps.mjs'))).href);
  await steps({ step, load, evaluate, sleep, shot, resize });
} catch (e) {
  console.log('  FAIL harness', e.message); process.exitCode = 1;
} finally {
  try { ws?.close(); } catch { }
  proc.kill();
  await sleep(500);
  try { rmSync(profile, { recursive: true, force: true }); } catch { }
  console.log(process.exitCode ? `\nFAILED (${passed} passed)` : `\nall ${passed} steps passed`);
}

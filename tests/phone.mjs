// Opens the built page in a hidden browser at phone size.   node phone.mjs FOLDER-WITH-index.html OUT-FOLDER photo.jpg…   steps come from walk.mjs, clean.mjs or fingers.mjs. BROWSER=google-chrome if you don't have chromium.
import { spawn } from 'child_process';
import fs from 'fs';
import http from 'http';
import path from 'path';
const [DIR, OUT, STEPS, ...pics] = process.argv.slice(2),
  z = (t) => new Promise((r) => setTimeout(r, t));
fs.mkdirSync(OUT, { recursive: true });
const T = {
    '.html': 'text/html; charset=utf-8',
    '.png': 'image/png',
    '.js': 'text/javascript',
    '.webmanifest': 'application/manifest+json',
  },
  asked = [];
const srv = http
  .createServer((q, s) => {
    const f = path.join(DIR, path.basename(q.url.split('?')[0]) || 'index.html');
    asked.push(q.url);
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) {
      s.writeHead(404);
      return s.end();
    }
    s.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' });
    s.end(fs.readFileSync(f));
  })
  .listen(0, '127.0.0.1');
await z(100);
const U = `http://127.0.0.1:${srv.address().port}`,
  dp = 9500 + (process.pid % 400),
  prof = OUT + '/prof' + process.pid;
const p = spawn(
  'nice',
  [
    process.env.BROWSER || 'chromium',
    '--headless=new',
    '--no-first-run',
    '--password-store=basic',
    '--use-mock-keychain',
    '--hide-scrollbars',
    `--user-data-dir=${prof}`,
    `--remote-debugging-port=${dp}`,
    'about:blank',
  ],
  { detached: true, stdio: 'ignore' },
);
const end = () => {
  try {
    process.kill(-p.pid);
  } catch {}
  setTimeout(() => {
    fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5 });
    process.exit();
  }, 500);
};
setTimeout(() => {
  console.log('time is up');
  end();
}, 85000);
let t;
for (let i = 0; i < 80; i++) {
  try {
    t = (await (await fetch(`http://127.0.0.1:${dp}/json`)).json()).find((t) => t.type == 'page');
    if (t) break;
  } catch {}
  await z(150);
}
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const W = {},
  err = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.method == 'Runtime.exceptionThrown')
    err.push(
      m.params.exceptionDetails.exception?.description?.slice(0, 300) || m.params.exceptionDetails.text,
    );
  if (m.method == 'Log.entryAdded') err.push(m.params.entry.text.slice(0, 200));
  if (m.method == 'Page.javascriptDialogOpening') {
    err.push('dialog ' + m.params.message.slice(0, 150));
    c('Page.handleJavaScriptDialog', { accept: true, promptText: 'Beach look' });
  }
  if (W[m.id]) {
    W[m.id](m.result || m.error);
    delete W[m.id];
  }
};
const c = (m, a = {}) =>
  new Promise((r) => {
    W[++id] = r;
    ws.send(JSON.stringify({ id, method: m, params: a }));
  });
const ev = async (x) => {
  const r = await c('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true });
  return r?.exceptionDetails
    ? 'ERR ' + r.exceptionDetails.exception?.description?.slice(0, 300)
    : r?.result?.value;
};
const snap = async (n) => {
  const r = await c('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
  fs.writeFileSync(`${OUT}/${n}.jpg`, Buffer.from(r.data, 'base64'));
};
const touch = async (type, ...pts) =>
    c('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i })) }),
  tap = async (x, y) => {
    await touch('touchStart', [x, y]);
    await z(40);
    await touch('touchEnd');
    await z(120);
  };
const pick = async (sel, f) => {
  const { root } = await c('DOM.getDocument');
  const { nodeId } = await c('DOM.querySelector', { nodeId: root.nodeId, selector: sel });
  await c('DOM.setFileInputFiles', { nodeId, files: f });
};
await c('Page.enable');
await c('Runtime.enable');
await c('DOM.enable');
await c('Log.enable');
await c('Emulation.setDeviceMetricsOverride', {
  width: 393,
  height: 852,
  deviceScaleFactor: 2,
  mobile: true,
});
await c('Emulation.setTouchEmulationEnabled', { enabled: true });
await c('Page.navigate', { url: U + '/index.html' });
await z(900);
try {
  await (await import(path.resolve(STEPS))).default({ srv, c, ev, snap, touch, tap, pick, z, pics, OUT, fs });
} catch (e) {
  console.log('TEST BROKE', e);
}
console.log('asked from the server:', [...new Set(asked)].join(' '));
console.log('errors', err);
end();

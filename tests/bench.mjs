// Zero-dependency benchmark: drives the mobilecli WebSocket server directly
// (Node's built-in WebSocket) and measures per-operation latency. Run it once
// per backend (agent vs adb) to reproduce the before/after numbers.
//
//   DEVICE_ID=<id from `mobilecli devices`> node bench.mjs "<label>"
//
// Requires only: a running mobilecli server (default ws://localhost:12000/ws)
// and the test app installed (dev.mobilewright.testapp).

const WS_URL = process.env.MW_WS || 'ws://localhost:12000/ws';
const DEVICE_ID = process.env.DEVICE_ID;
const PKG = 'dev.mobilewright.testapp';
const LABEL = process.argv[2] || 'run';

if (!DEVICE_ID) {
  console.error('DEVICE_ID env is required (get it from `mobilecli devices`).');
  process.exit(2);
}

function connect() {
  return new Promise((res, rej) => {
    const ws = new WebSocket(WS_URL);
    ws.addEventListener('open', () => res(ws));
    ws.addEventListener('error', (e) => rej(new Error('cannot connect to ' + WS_URL)));
  });
}

let id = 0;
function call(ws, method, params = {}) {
  return new Promise((resolve, reject) => {
    const myId = ++id;
    const onMsg = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id !== myId) return;
      ws.removeEventListener('message', onMsg);
      m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result);
    };
    ws.addEventListener('message', onMsg);
    ws.send(JSON.stringify({ jsonrpc: '2.0', id: myId, method, params: { deviceId: DEVICE_ID, ...params } }));
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function bench(ws, label, method, params, n) {
  try { await call(ws, method, params); } catch {} // warmup
  const t = []; let errs = 0;
  for (let i = 0; i < n; i++) {
    const t0 = performance.now();
    try { await call(ws, method, params); t.push(performance.now() - t0); }
    catch { t.push(performance.now() - t0); errs++; }
  }
  t.sort((a, b) => a - b);
  const avg = t.reduce((a, b) => a + b, 0) / t.length;
  console.log(`  ${label.padEnd(20)} avg=${avg.toFixed(1)}ms  p50=${t[n >> 1].toFixed(1)}ms${errs ? `  ERR=${errs}/${n}` : ''}`);
  return Number(avg.toFixed(1));
}

const ws = await connect();

// fresh app state
try { await call(ws, 'device.apps.terminate', { bundleId: PKG }); } catch {}
await call(ws, 'device.apps.launch', { bundleId: PKG });
await sleep(1500);

// functional sanity: tapping "TAP ME" should increment "Count: 0" -> "Count: 1"
function nodes(res) { const o = []; const w = (n) => { o.push(n); (n.children || []).forEach(w); }; (res.elements || []).forEach(w); return o; }
const before = nodes(await call(ws, 'device.dump.ui'));
const btn = before.find((n) => n.text === 'TAP ME');
if (btn) {
  const cx = btn.rect.x + (btn.rect.width >> 1), cy = btn.rect.y + (btn.rect.height >> 1);
  await call(ws, 'device.io.tap', { x: cx, y: cy });
  await sleep(400);
  const after = nodes(await call(ws, 'device.dump.ui'));
  console.log(`  functional: counter -> ${after.filter((n) => n.text?.startsWith('Count:')).map((n) => n.text)} ${after.some((n) => n.text === 'Count: 1') ? '(PASS)' : ''}`);
}

console.log(`\n=== ${LABEL} ===`);
const r = {};
r.dump = await bench(ws, 'dump.ui', 'device.dump.ui', {}, 20);
r.tap = await bench(ws, 'io.tap', 'device.io.tap', { x: 300, y: 400 }, 20);
r.button = await bench(ws, 'io.button', 'device.io.button', { button: 'VOLUME_DOWN' }, 10);
r.gesture = await bench(ws, 'io.gesture', 'device.io.gesture', {
  actions: [
    { type: 'pointerMove', x: 540, y: 1400, duration: 0 },
    { type: 'pointerDown', x: 540, y: 1400, duration: 0 },
    { type: 'pointerMove', x: 540, y: 1000, duration: 0 },
    { type: 'pointerUp', x: 540, y: 1000, duration: 0 },
  ],
}, 10);
r.screenshot = await bench(ws, 'screenshot', 'device.screenshot', { format: 'jpeg', quality: 90 }, 10);
console.log('JSON ' + JSON.stringify({ label: LABEL, ...r }));
ws.close();

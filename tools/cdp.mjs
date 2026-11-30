// Drive headless Chrome over the DevTools protocol for review: real time, DOM + WebGL in one screenshot.
//   node tools/cdp.mjs "<query>" step [step...]
// steps:  wait:1500 | shot:name | eval:<js> | click:x,y | move:x,y | key:Escape | size:w,h
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, '_shots'); mkdirSync(out, { recursive: true });
const [query = '', ...steps] = process.argv.slice(2);
const port = 9300 + Math.floor(Math.random() * 500), prof = mkdtempSync(join(tmpdir(), 'kc3d-'));
let W = 1440, H = 900;
const sz = steps.find((s) => s.startsWith('size:')); if (sz) [W, H] = sz.slice(5).split(',').map(Number);
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', `--window-size=${W},${H}`, '--hide-scrollbars', '--mute-audio', '--no-first-run', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const pend = new Map(), logs = [];
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
try {
  let target;
  for (let i = 0; i < 60 && !target; i++) { await sleep(250); try { const l = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); target = l.find((t) => t.type === 'page'); } catch (e) { /* not up yet */ } }
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => { ws.onopen = r; });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id).res(d.result || d.error); pend.delete(d.id); } else if (d.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(d.params.type)) logs.push(d.params.type + ': ' + d.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300)); else if (d.method === 'Runtime.exceptionThrown') logs.push('EXC: ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text).slice(0, 400)); };
  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: W < 700 });
  // phone-like conditions: CPU=4 (times slower), NET=down_mbps,up_mbps,latency_ms
  if (process.env.CPU) await send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
  if (process.env.NET) { const [d, u, l] = process.env.NET.split(',').map(Number); await send('Network.enable'); await send('Network.emulateNetworkConditions', { offline: false, downloadThroughput: d * 125000, uploadThroughput: u * 125000, latency: l }); }
  await send('Page.navigate', { url: `${process.env.BASE || 'http://localhost:4329'}/?${query}` });
  const ev = async (js) => (await send('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true })).result?.value;
  if (!process.env.EARLY) for (let i = 0; i < 120; i++) { await sleep(250); if (await ev('!!(window.__room && window.__room.ready)')) break; } // EARLY=1: run the steps from the first moment, to watch the load itself
  for (const s of steps) {
    const k = s.slice(0, s.indexOf(':')), v = s.slice(s.indexOf(':') + 1);
    if (k === 'wait') await sleep(+v);
    else if (k === 'shot') { const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); writeFileSync(join(out, `${v}.jpg`), Buffer.from(r.data, 'base64')); }
    else if (k === 'eval') console.log('eval>', JSON.stringify(await ev(v)));
    else if (k === 'click' || k === 'move') { const [x, y] = v.split(',').map(Number); await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); if (k === 'click') { await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }); } }
    else if (k === 'key') { await send('Input.dispatchKeyEvent', { type: 'keyDown', key: v, code: v }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: v, code: v }); }
  }
  console.log('err>', await ev('window.__ERR || null'));
  if (logs.length) console.log('console>\n' + [...new Set(logs)].slice(0, 12).join('\n'));
} finally { try { ws?.close(); } catch (e) { /* */ } chrome.kill(); await sleep(200); try { rmSync(prof, { recursive: true, force: true }); } catch (e) { /* */ } }

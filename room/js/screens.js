// screens.js — every glowing display in the room is a live canvas. A scheduler redraws a few per frame.
import * as THREE from 'three';
import { rng, clamp } from './kit.js';

export const FONT = { mono: '"JetBrains Mono", ui-monospace, Menlo, monospace', disp: '"Bebas Neue", "Arial Narrow", Impact, sans-serif', body: 'Archivo, "Helvetica Neue", Arial, sans-serif' };
export const BRAND = { black: '#080808', white: '#F0EDE6', lime: '#C8FF47', film: '#FF3B4E', design: '#6EA8FF' };

export class Screens {
  constructor(ctx) { this.ctx = ctx; this.list = []; this.i = 0; }
  // returns a MeshBasicMaterial showing the canvas; draw(g, t, w, h, screen) repaints it
  add(name, w, h, draw, { fps = 10, gain = 1.25 } = {}) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const mat = new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(gain, gain, gain) });
    const s = { name, c, g, t, mat, draw, fps, last: -1, w, h, on: true, gain };
    try { draw(g, 0, w, h, s); } catch (e) { console.error('screen', name, e); }
    this.list.push(s); this[name] = s;
    return s;
  }
  update(t) {
    // at most two repaints a frame, whoever is most overdue
    let budget = 2;
    for (let k = 0; k < this.list.length && budget > 0; k++) {
      const s = this.list[(this.i + k) % this.list.length];
      if (!s.on || s.fps <= 0) continue;
      if (t - s.last >= 1 / s.fps) {
        try { s.draw(s.g, t, s.w, s.h, s); } catch (e) { if (!s.err) { console.error('screen', s.name, e); s.err = 1; } }
        s.t.needsUpdate = true; s.last = t; budget--;
        this.i = (this.i + k + 1) % this.list.length;
      }
    }
  }
}

// ---------- shared drawing bits ----------
export function chrome(g, x, y, w, h, title, accent) {
  g.fillStyle = '#0b0c10'; g.fillRect(x, y, w, h);
  g.fillStyle = '#15171d'; g.fillRect(x, y, w, 26);
  for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x + 14 + i * 14, y + 13, 4, 0, 7); g.fillStyle = ['#ff5f57', '#febc2e', '#28c840'][i]; g.fill(); }
  g.fillStyle = accent; g.fillRect(x, y + 26, w, 2);
  g.fillStyle = '#9aa0ab'; g.font = `11px ${FONT.mono}`; g.textBaseline = 'middle'; g.fillText(title, x + 62, y + 14);
}

const CODE = `import { Agent, tool } from "./harness"
import { resolve } from "./mcp/resolve"

// every reel follows the same house rules
const HOUSE_STYLE = await spec.load("edit-brief.md")

export const editor = new Agent({
  name: "agentic-video-edit",
  model: "claude",
  tools: [timeline, fusion, remotion, captions],
  memory: { scope: "project", recall: true },
})

async function cutReel(take) {
  const beats = await transcribe(take)
  const cuts = planJumpCuts(beats, { punchIn: 1.3 })
  for (const cut of cuts) {
    await timeline.razor(cut.at)
    await timeline.zoom(cut.clip, cut.scale)
  }
  const titles = await remotion.render(beats.emphasis)
  await timeline.place(titles, { track: "V3" })
  return captions.burn(beats, HOUSE_STYLE)
}

def build_scrambler(rake=25, trail=117):
    frame = tube_frame(headstock, swingarm)
    engine = v_twin(angle=50, cooled="air")
    route_cables(engine, frame)
    assert sweep(rig).collisions == 0
    return bake_pbr(frame, wear="wasteland")

tool("pubmed.search", async ({ claim }) => {
  const papers = await eutils.find(claim)
  return score(claim, papers)
})

// TODO: sleep
// TODO: more coffee
// FIXME: the cat walked on the keyboard again
const followUps = momentum.review(crm)
  .filter(idea => idea.evidence.length > 1)
  .slice(0, 5)

export default harness.serve({ voice: true })`.split('\n');
const KW = /\b(import|from|export|const|async|await|function|return|for|of|new|def|assert|default|true|false)\b/g;

export function drawCode(g, t, w, h, s) {
  const ctx = s.ctx3;
  const typed = ctx ? ctx.state.typed || 0 : t * 9;
  chrome(g, 0, 0, w, h, 'harness.ts — room', BRAND.lime);
  g.fillStyle = '#0b0c10'; g.fillRect(0, 28, w, h - 28);
  g.fillStyle = '#101218'; g.fillRect(0, 28, 44, h - 28);
  const lh = 21, rows = Math.floor((h - 50) / lh);
  const total = CODE.reduce((a, l) => a + l.length + 1, 0);
  let n = Math.floor(typed) % (total + 60);
  // find cursor line/col
  let line = 0, col = 0, acc = 0;
  for (line = 0; line < CODE.length; line++) { if (acc + CODE[line].length + 1 > n) { col = n - acc; break; } acc += CODE[line].length + 1; }
  if (line >= CODE.length) { line = CODE.length - 1; col = CODE[line].length; }
  const first = Math.max(0, line - rows + 6);
  g.font = `14px ${FONT.mono}`; g.textBaseline = 'top';
  for (let r = 0; r < rows; r++) {
    const li = first + r; if (li > line) break;
    const y = 40 + r * lh;
    g.fillStyle = '#4b5160'; g.fillText(String(li + 1).padStart(3, ' '), 6, y);
    const txt = li === line ? CODE[li].slice(0, col) : CODE[li];
    let x = 56;
    const isComment = /^\s*(\/\/|#)/.test(txt);
    if (isComment) { g.fillStyle = '#5c6370'; g.fillText(txt, x, y); x += g.measureText(txt).width; } else {
      let last = 0; KW.lastIndex = 0; let m;
      const parts = [];
      while ((m = KW.exec(txt))) { if (m.index > last) parts.push([txt.slice(last, m.index), 0]); parts.push([m[0], 1]); last = m.index + m[0].length; }
      if (last < txt.length) parts.push([txt.slice(last), 0]);
      for (const [p, k] of parts) {
        if (k) { g.fillStyle = '#ff7b8a'; g.fillText(p, x, y); x += g.measureText(p).width; continue; }
        // strings in lime, the rest pale
        const segs = p.split(/("[^"]*"?)/);
        for (const sg of segs) { if (!sg) continue; g.fillStyle = sg[0] === '"' ? BRAND.lime : '#cdd3de'; g.fillText(sg, x, y); x += g.measureText(sg).width; }
      }
    }
    if (li === line && Math.floor(t * 2.2) % 2 === 0) { g.fillStyle = BRAND.lime; g.fillRect(x + 1, y - 1, 8, 17); }
  }
  // status bar
  g.fillStyle = BRAND.lime; g.fillRect(0, h - 22, w, 22);
  g.fillStyle = '#0b0c10'; g.font = `11px ${FONT.mono}`; g.textBaseline = 'middle';
  g.fillText(`  NORMAL   main ✓   Ln ${line + 1}, Col ${col + 1}   UTF-8   ☕ ${3 + Math.floor(t / 240)}`, 4, h - 11);
}

const LOG = [
  ['sales-coach', 'scored call #214 → 8/10'], ['browser-agent', 'observe() → 14 elements'], ['momentum', '3 follow-ups, 2 dropped (weak)'],
  ['claim-check', 'PubMed: 6 papers matched'], ['browser-agent', "click('Submit')"], ['harness', 'voice session: gemini-live'],
  ['creative-intel', '+4 studies, +31 mentions'], ['video-edit', 'razor @ 00:14:07'], ['zoom→notion', 'filed 2 meeting notes'],
  ['harness', 'memory.recall(user) ✓'], ['sales-coach', 'new rule proposed'], ['birthday', 'sent 1 email'],
  ['video-edit', 'captions: 96 placed'], ['claim-check', 'verdict: mostly false'], ['momentum', 'evidence linked ×5'],
  ['harness', 'tool: calendar.create'], ['creative-intel', 'eval 19/19 passing'], ['local-ai', 'qwen · 41 tok/s'],
];

export function drawMain(g, t, w, h) {
  g.fillStyle = '#07080b'; g.fillRect(0, 0, w, h);
  const pw = Math.floor(w / 3) - 8;
  // ---- pane 1: timeline (films) ----
  let x = 6; const y = 6, ph = h - 12;
  chrome(g, x, y, pw, ph, 'RESOLVE — shannon_sizzle_v7', BRAND.film);
  // viewer
  const vw = pw - 40, vh = Math.floor(ph * 0.42), vx = x + 20, vy = y + 40;
  const gr = g.createLinearGradient(vx, vy, vx + vw, vy + vh);
  const hue = (t * 12) % 360;
  gr.addColorStop(0, `hsl(${hue},45%,22%)`); gr.addColorStop(1, `hsl(${(hue + 60) % 360},55%,12%)`);
  g.fillStyle = gr; g.fillRect(vx, vy, vw, vh);
  g.fillStyle = 'rgba(255,255,255,0.08)'; g.beginPath(); g.arc(vx + vw * (0.35 + 0.1 * Math.sin(t * 0.4)), vy + vh * 0.5, vh * 0.28, 0, 7); g.fill();
  g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(vx, vy, vw, vh * 0.1); g.fillRect(vx, vy + vh * 0.9, vw, vh * 0.1);
  g.fillStyle = BRAND.white; g.font = `28px ${FONT.disp}`; g.textBaseline = 'alphabetic'; g.fillText('YOUR STORY', vx + 18, vy + vh * 0.78);
  const tc = (t * 24) % (24 * 60 * 2), ff = Math.floor(tc % 24), ss = Math.floor(tc / 24) % 60, mm = Math.floor(tc / 1440);
  g.font = `12px ${FONT.mono}`; g.fillStyle = '#cdd3de'; g.fillText(`00:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}:${String(ff).padStart(2, '0')}`, vx, vy + vh + 18);
  // tracks
  const ty = vy + vh + 30, th = Math.floor((y + ph - ty - 12) / 6);
  const R = rng(7);
  const scroll = (t * 14) % 400;
  for (let k = 0; k < 6; k++) {
    g.fillStyle = '#12141a'; g.fillRect(x + 8, ty + k * th, pw - 16, th - 3);
    g.fillStyle = '#6b7280'; g.font = `10px ${FONT.mono}`; g.textBaseline = 'middle'; g.fillText(k < 4 ? `V${4 - k}` : `A${k - 3}`, x + 12, ty + k * th + th / 2);
    g.save(); g.beginPath(); g.rect(x + 34, ty + k * th, pw - 44, th - 3); g.clip();
    let cx = x + 34 - scroll;
    while (cx < x + pw) {
      const cw = R.range(30, 130);
      if (R() < (k === 3 ? 0.95 : 0.6)) {
        g.fillStyle = k < 4 ? ['#ffb23e', '#ff6f7d', '#b48cff', BRAND.film][k] : '#2fbf8f';
        g.globalAlpha = 0.85; g.fillRect(cx, ty + k * th + 2, cw - 2, th - 7); g.globalAlpha = 1;
        if (k >= 4) { g.strokeStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); for (let q = 0; q < cw; q += 3) { const a = (Math.sin(q * 0.7 + cx) * 0.5 + 0.5) * (th - 12) * 0.5; g.moveTo(cx + q, ty + k * th + th / 2 - a); g.lineTo(cx + q, ty + k * th + th / 2 + a); } g.stroke(); }
      }
      cx += cw;
    }
    g.restore();
  }
  g.fillStyle = '#fff'; g.fillRect(x + 34 + (pw - 44) * 0.42, ty - 4, 2, th * 6 + 4);
  // ---- pane 2: viewport (forms) ----
  x += pw + 12;
  chrome(g, x, y, pw, ph, 'BLENDER — scrambler.py', BRAND.design);
  const cx = x + pw / 2, cy = y + ph * 0.52;
  g.strokeStyle = 'rgba(110,168,255,0.14)'; g.lineWidth = 1;
  for (let i = -6; i <= 6; i++) { g.beginPath(); g.moveTo(cx + i * 34 - 90, y + ph - 30); g.lineTo(cx + i * 12, cy + 20); g.stroke(); }
  for (let i = 0; i < 6; i++) { const yy = cy + 20 + Math.pow(i / 5, 1.8) * (ph * 0.36); g.beginPath(); g.moveTo(x + 14, yy); g.lineTo(x + pw - 14, yy); g.stroke(); }
  // rotating wire wheel + frame (a nod to the bike)
  const a = t * 0.5;
  const proj = (X, Y, Z) => { const xr = X * Math.cos(a) + Z * Math.sin(a), zr = -X * Math.sin(a) + Z * Math.cos(a); const s = 150 / (3.2 + zr); return [cx + xr * s, cy - Y * s + 12]; };
  g.strokeStyle = BRAND.design; g.lineWidth = 1.2;
  const wheel = (wx) => { for (const rr of [0.5, 0.38]) { g.beginPath(); for (let i = 0; i <= 28; i++) { const th2 = i / 28 * 6.2832; const p = proj(wx + Math.cos(th2) * rr, Math.sin(th2) * rr, 0); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.stroke(); } for (let i = 0; i < 10; i++) { const th2 = i / 10 * 6.2832 + t; const p0 = proj(wx, 0, 0), p1 = proj(wx + Math.cos(th2) * 0.38, Math.sin(th2) * 0.38, 0); g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.stroke(); } };
  wheel(-0.85); wheel(0.85);
  const fr = [[-0.85, 0, 0], [-0.25, 0.1, 0], [0.3, 0.75, 0], [0.85, 0, 0], [0.45, 0.95, 0], [0.3, 0.75, 0], [-0.4, 0.7, 0], [-0.25, 0.1, 0], [-0.4, 0.7, 0], [-0.85, 0, 0]];
  g.beginPath(); fr.forEach((p, i) => { const q = proj(...p); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.stroke();
  g.fillStyle = '#9aa0ab'; g.font = `11px ${FONT.mono}`; g.textBaseline = 'top';
  g.fillText('rake 25°  trail 117mm  lock ±35°', x + 14, y + 38);
  g.fillStyle = BRAND.design; g.fillText(`verts ${(48213 + Math.floor(t * 3) % 90)}  collisions 0 ✓`, x + 14, y + 54);
  // ---- pane 3: agents (agents) ----
  x += pw + 12;
  chrome(g, x, y, pw, ph, 'agents — tail -f', BRAND.lime);
  g.font = `12px ${FONT.mono}`; g.textBaseline = 'top';
  const lines = Math.floor((ph - 60) / 18), base = Math.floor(t * 1.6);
  for (let i = 0; i < lines; i++) {
    const L = LOG[(base + i) % LOG.length], yy = y + 38 + i * 18;
    const age = lines - i;
    g.globalAlpha = clamp(1.1 - age * 0.035, 0.35, 1);
    g.fillStyle = '#5c6370'; g.fillText(`${String(9 + ((base + i) >> 4) % 12).padStart(2, '0')}:${String((base + i) * 7 % 60).padStart(2, '0')}`, x + 12, yy);
    g.fillStyle = BRAND.lime; g.fillText(`[${L[0]}]`, x + 58, yy);
    g.fillStyle = '#cdd3de'; g.fillText(L[1], x + 58 + g.measureText(`[${L[0]}] `).width, yy);
  }
  g.globalAlpha = 1;
  const sp = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏'[Math.floor(t * 10) % 10];
  g.fillStyle = BRAND.lime; g.fillText(`${sp} 4 agents running · 0 errors`, x + 12, y + ph - 22);
}

export function drawLaptop(g, t, w, h, s) {
  const ctx = s.ctx3, on = ctx && ctx.state.music;
  g.fillStyle = '#0d0b10'; g.fillRect(0, 0, w, h);
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#2a1830'); gr.addColorStop(1, '#0d1420');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  // spinning record
  const cx = w * 0.27, cy = h * 0.5, r = h * 0.32;
  g.save(); g.translate(cx, cy); g.rotate(on ? t * 1.8 : 0.4);
  g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = '#0a0a0c'; g.fill();
  for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(0, 0, r * (0.42 + i * 0.062), 0.3, 2.2); g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = 1; g.stroke(); }
  g.beginPath(); g.arc(0, 0, r * 0.34, 0, 7); g.fillStyle = BRAND.film; g.fill();
  g.fillStyle = '#0a0a0c'; g.font = `bold 11px ${FONT.mono}`; g.textAlign = 'center'; g.fillText('ROOM FM', 0, 4);
  g.restore(); g.textAlign = 'left';
  g.fillStyle = BRAND.white; g.font = `34px ${FONT.disp}`; g.textBaseline = 'top'; g.fillText('LATE NIGHT BUILD', w * 0.5, h * 0.2);
  g.fillStyle = '#9aa0ab'; g.font = `13px ${FONT.mono}`; g.fillText(on ? 'room radio · ambient · now playing' : 'paused · click the record player', w * 0.5, h * 0.2 + 42);
  // equaliser
  for (let i = 0; i < 22; i++) {
    const a = on ? (0.25 + 0.75 * Math.abs(Math.sin(t * (2 + (i % 5)) + i * 1.3))) : 0.08;
    g.fillStyle = i % 3 === 0 ? BRAND.lime : '#cdd3de'; g.fillRect(w * 0.5 + i * 11, h * 0.78 - a * h * 0.26, 7, a * h * 0.26);
  }
  const d = new Date();
  g.fillStyle = '#9aa0ab'; g.font = `12px ${FONT.mono}`; g.fillText(d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), w - 62, 10);
}

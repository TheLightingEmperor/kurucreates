// zone_ai.js — "AI Agents": a mission-control wall on the left wall. Nine live screens (one per fresh
// build), a credenza with a small server rack, "the shelf" of earlier builds as data cartridges, and a
// little desk robot that keeps an eye on you.
import * as THREE from 'three';
import { rbox, box, cyl, add, group, boxUV, merge, xf, rng, glowTexture, tube, lathe, TAU, sphere, clamp, lerp, smooth } from './kit.js';
import { canvas, tex, roundRect } from './tex.js';
import { FONT, BRAND } from './screens.js';
import { ITEMS } from './content.js';

const WALL = -3.6;            // wall surface (things face +x)
const ZC = -0.75, YC = 1.62;  // centre of the screen block
const SW = 0.62, SH = 0.37, GAP = 0.04;

// ====================================================================================
//  The nine screens. 384 x 230 canvases, dark + lime + mono, each with its own life.
// ====================================================================================
const W = 384, H = 230;
const INK = '#F0EDE6', DIM = '#8a909c', FAINT = '#4b5160', PANEL = '#12141a', BG = '#0a0b0e', AMBER = '#ffb23e';
const mono = (px, b = '') => `${b}${px}px ${FONT.mono}`;
const disp = (px) => `${px}px ${FONT.disp}`;
const hsh = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const rr = (g, x, y, w, h, r) => roundRect(g, x, y, w, h, r);

function hdr(g, n, title, status, t) {
  g.globalAlpha = 1; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillStyle = BG; g.fillRect(0, 0, W, H);
  g.fillStyle = PANEL; g.fillRect(0, 0, W, 24);
  g.fillStyle = BRAND.lime; g.fillRect(0, 24, W, 1.5);
  g.font = mono(11, 'bold '); g.fillStyle = BRAND.lime; g.fillText(n, 8, 12.5);
  g.font = mono(11); g.fillStyle = INK; g.fillText(title.toUpperCase(), 54, 12.5);
  g.textAlign = 'right'; g.font = mono(9); g.fillStyle = DIM; g.fillText(status, W - 18, 12.5);
  g.beginPath(); g.arc(W - 9, 12, 3, 0, 7); g.fillStyle = Math.floor(t * 1.4) % 2 ? BRAND.lime : '#5d7a1c'; g.fill();
  g.textAlign = 'left';
}

// N°01 — voice session: orb, waveform, six swappable providers
const PROVIDERS = ['OpenAI Realtime', 'Gemini Live', 'Sarvam · हिंदी', 'Deepgram', 'AssemblyAI', 'xAI Grok'];
const TOOLS = ['calendar.create ✓', 'gmail.search ✓', 'notion.append ✓', 'hubspot.lookup ✓', 'memory.recall ✓'];
function dHarness(g, t) {
  hdr(g, 'N°01', 'Multi-Agent Harness', 'in production', t);
  const speaking = (t % 9) > 4.2;
  const env = speaking ? 0.35 + 0.65 * Math.abs(Math.sin(t * 2.3) * Math.sin(t * 0.9 + 1)) : 0.1 + 0.08 * Math.sin(t * 1.7);
  const cx = 52, cy = 92, r = 24 + env * 9;
  const og = g.createRadialGradient(cx, cy, 2, cx, cy, r + 14);
  og.addColorStop(0, 'rgba(200,255,71,0.95)'); og.addColorStop(0.45, 'rgba(200,255,71,0.35)'); og.addColorStop(1, 'rgba(200,255,71,0)');
  g.fillStyle = og; g.beginPath(); g.arc(cx, cy, r + 14, 0, 7); g.fill();
  g.strokeStyle = 'rgba(200,255,71,0.5)'; g.lineWidth = 1;
  for (let i = 0; i < 2; i++) { const rp = 26 + ((t * 14 + i * 16) % 32); g.globalAlpha = 1 - (rp - 26) / 32; g.beginPath(); g.arc(cx, cy, rp, 0, 7); g.stroke(); }
  g.globalAlpha = 1;
  // waveform
  for (let i = 0; i < 44; i++) {
    const a = env * (0.18 + 0.82 * Math.abs(Math.sin(i * 0.61 + t * 7.3) * Math.sin(i * 0.23 - t * 3.1))) + 0.03;
    g.fillStyle = i % 5 === 0 ? BRAND.lime : (speaking ? '#cdd3de' : '#59606d');
    g.fillRect(104 + i * 6.2, cy - a * 36, 3.6, a * 72);
  }
  g.font = mono(10, 'bold '); g.fillStyle = speaking ? BRAND.lime : INK; g.fillText(speaking ? '◆ speaking' : '● listening', 14, 142);
  g.font = mono(9); g.fillStyle = DIM; g.fillText('voice session · WebRTC · memory on', 104, 142);
  // provider chips, one live
  const act = Math.floor(t / 3.2) % 6;
  g.font = mono(9);
  for (let i = 0; i < 6; i++) {
    const x = 12 + (i % 3) * 122, y = 156 + Math.floor(i / 3) * 24;
    rr(g, x, y, 116, 18, 9);
    if (i === act) { g.fillStyle = BRAND.lime; g.fill(); g.fillStyle = '#0a0b0e'; } else { g.strokeStyle = '#2a2e37'; g.lineWidth = 1; g.stroke(); g.fillStyle = '#9aa0ab'; }
    g.fillText(PROVIDERS[i], x + 9, y + 9.5);
  }
  g.fillStyle = FAINT; g.fillText(`tool: ${TOOLS[Math.floor(t / 2.1) % TOOLS.length]}`, 12, 216);
  g.textAlign = 'right'; g.fillText('relay ▸ 6 providers', W - 10, 216); g.textAlign = 'left';
}

// N°02 — a headless browser stepping through observe → plan → click
const B_EL = [[22, 64, 112, 9, 'h1'], [22, 82, 196, 17, 'email'], [22, 106, 196, 17, 'address'], [22, 130, 92, 17, 'plan ▾'], [22, 160, 84, 21, 'Submit']];
const B_STEPS = ['observe()', 'plan → 3 steps', 'type  #email', 'type  #address', 'click Submit'];
function dBrowser(g, t) {
  hdr(g, 'N°02', 'Browser Tasks Agent', 'live · self-hosted', t);
  const c = t % 10;
  rr(g, 8, 32, 236, 190, 5); g.fillStyle = '#101218'; g.fill();
  rr(g, 14, 38, 224, 15, 7); g.fillStyle = '#1b1e26'; g.fill();
  g.font = mono(8); g.fillStyle = DIM; g.fillText('⌕  shop.example / checkout', 22, 46);
  const stage = c < 2.2 ? 0 : c < 3.4 ? 1 : c < 5.2 ? 2 : c < 7 ? 3 : 4;
  const seen = Math.min(5, Math.floor(c / 0.42));
  B_EL.forEach(([x, y, w, h, lab], i) => {
    if (i === 0) { g.fillStyle = '#3a3f4b'; g.fillRect(x, y, w, h); g.fillStyle = '#2a2e37'; g.fillRect(x + w + 8, y + 2, 50, 5); } else if (i === 4) { rr(g, x, y, w, h, 4); g.fillStyle = stage === 4 && c > 8.6 ? BRAND.lime : '#2c3340'; g.fill(); g.fillStyle = stage === 4 && c > 8.6 ? '#0a0b0e' : INK; g.font = mono(9, 'bold '); g.fillText(c > 8.9 ? 'Sent ✓' : lab, x + 16, y + 11); } else {
      rr(g, x, y, w, h, 3); g.strokeStyle = '#2f3440'; g.lineWidth = 1; g.stroke();
      g.font = mono(8); g.fillStyle = FAINT;
      let txt = lab;
      if (i === 1 && stage >= 2) { const s = 'hmu@karankothari.com'; txt = s.slice(0, Math.floor(clamp((c - 3.6) / 1.4) * s.length)); g.fillStyle = INK; }
      if (i === 2 && stage >= 3) { const s = '221B, somewhere nice'; txt = s.slice(0, Math.floor(clamp((c - 5.4) / 1.4) * s.length)); g.fillStyle = INK; }
      g.fillText(txt, x + 6, y + 9);
    }
    if (i < seen || stage > 0) { // the agent's view: every element boxed and numbered
      g.strokeStyle = 'rgba(200,255,71,0.75)'; g.setLineDash([3, 2]); g.strokeRect(x - 3, y - 3, w + 6, h + 6); g.setLineDash([]);
      g.fillStyle = BRAND.lime; g.fillRect(x + w + 3 - 13, y - 9, 13, 9); g.fillStyle = '#0a0b0e'; g.font = mono(7, 'bold '); g.fillText(String(i + 1), x + w - 6, y - 4.5);
    }
  });
  // cursor glides to its target, clicks
  const tgt = stage <= 1 ? [200, 196] : stage === 2 ? [150, 92] : stage === 3 ? [150, 116] : [64, 172];
  const from = stage <= 2 ? [200, 196] : stage === 3 ? [150, 92] : [150, 116];
  const st0 = [0, 2.2, 3.4, 5.2, 7][stage];
  const k = smooth(0, 0.5, c - st0);
  const px = lerp(from[0], tgt[0], k), py = lerp(from[1], tgt[1], k);
  if (stage >= 2) { const rp = ((c - st0 - 0.5) * 30); if (rp > 0 && rp < 16) { g.strokeStyle = `rgba(200,255,71,${1 - rp / 16})`; g.lineWidth = 1.5; g.beginPath(); g.arc(tgt[0], tgt[1], rp, 0, 7); g.stroke(); } }
  g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(px, py); g.lineTo(px, py + 13); g.lineTo(px + 3.6, py + 9.8); g.lineTo(px + 6.4, py + 15); g.lineTo(px + 8.4, py + 14); g.lineTo(px + 5.8, py + 9); g.lineTo(px + 10, py + 9); g.closePath(); g.fill(); g.stroke();
  // step list
  g.font = mono(9);
  g.fillStyle = DIM; g.fillText('GOAL', 254, 40); g.fillStyle = INK; g.fillText('"check out the', 254, 54); g.fillText(' cart for me"', 254, 66);
  B_STEPS.forEach((s, i) => {
    const y = 90 + i * 20, done = i < stage, cur = i === stage;
    if (cur) { g.fillStyle = 'rgba(200,255,71,0.12)'; g.fillRect(250, y - 9, 128, 18); }
    g.fillStyle = done ? BRAND.lime : cur ? INK : FAINT;
    g.fillText(`${done ? '✓' : cur ? '▸' : '·'} ${s}`, 254, y);
  });
  g.fillStyle = FAINT; g.font = mono(8); g.fillText('CDP · small fast model', 254, 204); g.fillText('session: encrypted', 254, 216);
}

// N°03 — evidence-linked dashboard
const C_TABS = ['Retail', 'Changed', 'Creative', 'Buzz', 'Ads', 'Science', 'Ask'];
const C_TICK = ['+4 PubMed studies', '+31 mentions', '2 competitor ads new', '23 SKUs tracked', 'claim ↔ study linked'];
function dCreative(g, t) {
  hdr(g, 'N°03', 'Creative Intelligence', 'live · client', t);
  const act = Math.floor(t / 2.6) % 7;
  g.font = mono(8);
  C_TABS.forEach((s, i) => { const x = 8 + i * 53; if (i === act) { g.fillStyle = BRAND.lime; g.fillRect(x, 31, 50, 14); g.fillStyle = '#0a0b0e'; } else { g.fillStyle = '#171a21'; g.fillRect(x, 31, 50, 14); g.fillStyle = DIM; } g.fillText(`0${i + 1} ${s}`.slice(0, 9), x + 4, 38.5); });
  // chart
  const x0 = 14, y0 = 58, cw = 226, ch = 112;
  g.strokeStyle = '#1c2029'; g.lineWidth = 1;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(x0, y0 + i * ch / 4); g.lineTo(x0 + cw, y0 + i * ch / 4); g.stroke(); }
  const p = clamp(((t + act * 0.7) % 6) / 4.2);
  const series = (seed, col, wd) => {
    g.strokeStyle = col; g.lineWidth = wd; g.beginPath();
    let lx = 0, ly = 0;
    for (let i = 0; i <= 28 * p; i++) { const u = i / 28; const v = 0.25 + 0.5 * u * (seed ? 0.5 : 1) + 0.16 * Math.sin(u * 9 + seed * 2 + act) * (1 - u * 0.3) + 0.06 * Math.sin(u * 23 + seed); lx = x0 + u * cw; ly = y0 + ch - v * ch; i ? g.lineTo(lx, ly) : g.moveTo(lx, ly); }
    g.stroke(); return [lx, ly];
  };
  series(1, '#59606d', 1.2);
  const hd = series(0, BRAND.lime, 2);
  g.fillStyle = BRAND.lime; g.beginPath(); g.arc(hd[0], hd[1], 3.2, 0, 7); g.fill();
  g.fillStyle = FAINT; g.font = mono(8); g.fillText('what changed · 7 days', x0, y0 + ch + 12);
  // evals
  g.font = disp(58); g.fillStyle = BRAND.lime; g.textBaseline = 'alphabetic'; g.fillText('19/19', 254, 112);
  g.textBaseline = 'middle'; g.font = mono(9); g.fillStyle = INK; g.fillText('evals passing', 256, 124);
  for (let i = 0; i < 19; i++) { g.fillStyle = (Math.floor(t * 6) % 26) === i ? '#fff' : BRAND.lime; g.fillRect(256 + (i % 10) * 12, 136 + Math.floor(i / 10) * 10, 9, 6); }
  g.fillStyle = DIM; g.font = mono(8); g.fillText('number guard · on', 256, 166);
  // ticker
  g.fillStyle = PANEL; g.fillRect(0, 196, W, 34);
  const k = Math.floor(t / 2.2);
  g.fillStyle = BRAND.lime; g.font = mono(9, 'bold '); g.fillText('▲', 12, 213);
  g.fillStyle = INK; g.font = mono(9); g.fillText(C_TICK[k % C_TICK.length], 28, 213);
  g.fillStyle = FAINT; g.textAlign = 'right'; g.fillText('every number traces to a source', W - 10, 213); g.textAlign = 'left';
}

// N°04 — claim pipeline lighting up stage by stage
const P_STAGES = ['Fetch', 'Transcribe', 'Claims', 'PubMed', 'Score'];
const P_CLAIMS = [['"…melts fat while you sleep"', 2, 'unsupported'], ['"…lowers fasting glucose"', 7, 'mostly true'], ['"…replaces your statin"', 1, 'false']];
function dClaims(g, t) {
  hdr(g, 'N°04', 'Viral Claim Checker', 'built · internal', t);
  const cyc = t * 0.8, a = Math.floor(cyc) % 7, f = cyc - Math.floor(cyc), ci = Math.floor(cyc / 7) % 3;
  const xs = (i) => 40 + i * 76;
  g.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    g.strokeStyle = '#242832'; g.beginPath(); g.moveTo(xs(i) + 14, 66); g.lineTo(xs(i + 1) - 14, 66); g.stroke();
    const k = i < a ? 1 : i === a ? f : 0;
    if (k > 0) { g.strokeStyle = BRAND.lime; g.beginPath(); g.moveTo(xs(i) + 14, 66); g.lineTo(lerp(xs(i) + 14, xs(i + 1) - 14, k), 66); g.stroke(); }
  }
  P_STAGES.forEach((s, i) => {
    const done = i < a, cur = i === a;
    g.beginPath(); g.arc(xs(i), 66, 13, 0, 7); g.fillStyle = done ? BRAND.lime : '#12141a'; g.fill();
    g.strokeStyle = done || cur ? BRAND.lime : '#2a2e37'; g.lineWidth = 1.5; g.stroke();
    if (cur) { g.beginPath(); g.arc(xs(i), 66, 9, t * 6, t * 6 + 4.2); g.stroke(); }
    g.textAlign = 'center'; g.font = mono(9, 'bold '); g.fillStyle = done ? '#0a0b0e' : DIM; g.fillText(done ? '✓' : String(i + 1), xs(i), 66.5);
    g.font = mono(8.5); g.fillStyle = done || cur ? INK : FAINT; g.fillText(s, xs(i), 90);
  });
  g.textAlign = 'left';
  // the claim under test
  rr(g, 10, 106, W - 20, 82, 6); g.fillStyle = PANEL; g.fill();
  const C = P_CLAIMS[ci];
  g.font = mono(8); g.fillStyle = DIM; g.fillText(`CLAIM ${ci + 1} / 3 · reel 00:${14 + ci * 9}`, 20, 120);
  g.font = mono(11); g.fillStyle = INK; g.fillText(a >= 2 ? C[0] : '…transcribing', 20, 138);
  g.font = mono(8.5); g.fillStyle = a >= 3 ? BRAND.lime : FAINT; g.fillText(a >= 3 ? `PubMed: ${3 + ci * 2} papers matched` : 'PubMed: —', 20, 156);
  // score bar
  const sc = a >= 5 ? C[1] : a === 4 ? C[1] * f : 0;
  g.fillStyle = '#1c2029'; g.fillRect(20, 168, 220, 8);
  g.fillStyle = C[1] >= 5 ? BRAND.lime : BRAND.film; g.fillRect(20, 168, 22 * sc, 8);
  g.font = mono(10, 'bold '); g.fillStyle = INK; g.fillText(a >= 4 ? `${sc.toFixed(1)} / 10` : '— / 10', 250, 172);
  if (a >= 5) { g.fillStyle = C[1] >= 5 ? BRAND.lime : BRAND.film; g.font = mono(9, 'bold '); g.fillText(C[2].toUpperCase(), 306, 120); }
  g.font = mono(8); g.fillStyle = FAINT; g.fillText('failover: openai ✕ → gemini ✓', 12, 206); g.fillText('report.csv · sources cited', 12, 218);
  g.textAlign = 'right'; g.fillText('trending finder: 12 reels', W - 10, 218); g.textAlign = 'left';
}

// N°05 — the morning score
const K_SC = [8.0, 6.5, 9.0, 7.5];
const K_WELL = ['asked about budget early', 'handled the pricing objection', 'clear next step + date'];
const K_DIFF = ['never asked who else decides', 'pitched before discovery'];
function dCoach(g, t) {
  hdr(g, 'N°05', 'Sales Call Coach', 'runs daily', t);
  const c = t % 8, k = Math.floor(t / 8) % 4, s = K_SC[k] * smooth(0.3, 2.2, c);
  const cx = 82, cy = 142, r = 58, a0 = Math.PI * 0.8, a1 = Math.PI * 2.2;
  g.lineCap = 'round'; g.lineWidth = 9;
  g.strokeStyle = '#1c2029'; g.beginPath(); g.arc(cx, cy, r, a0, a1); g.stroke();
  g.strokeStyle = BRAND.lime; g.beginPath(); g.arc(cx, cy, r, a0, a0 + (a1 - a0) * s / 10); g.stroke();
  g.lineCap = 'butt'; g.lineWidth = 1; g.strokeStyle = '#3a3f4b';
  for (let i = 0; i <= 10; i++) { const a = a0 + (a1 - a0) * i / 10; g.beginPath(); g.moveTo(cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12)); g.lineTo(cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8)); g.stroke(); }
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = disp(50); g.fillStyle = INK; g.fillText(s.toFixed(1), cx, cy + 14);
  g.textBaseline = 'middle'; g.font = mono(9); g.fillStyle = DIM; g.fillText('/ 10 · call', cx, cy + 28);
  g.textAlign = 'left';
  g.font = mono(8.5); g.fillStyle = DIM; g.fillText(`CALL #${214 + k} · 31 min · yesterday`, 12, 42);
  g.fillStyle = BRAND.lime; g.font = mono(8.5, 'bold '); g.fillText('WENT WELL', 168, 60);
  g.font = mono(8.5);
  K_WELL.forEach((w, i) => { const on = c > 2.4 + i * 0.6; g.fillStyle = on ? INK : '#22252d'; g.fillText(on ? `✓ ${w}` : '▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁', 168, 76 + i * 15); });
  g.fillStyle = AMBER; g.font = mono(8.5, 'bold '); g.fillText('DO DIFFERENTLY', 168, 132);
  g.font = mono(8.5);
  K_DIFF.forEach((w, i) => { const on = c > 4.4 + i * 0.6; g.fillStyle = on ? INK : '#22252d'; g.fillText(on ? `→ ${w}` : '▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁', 168, 148 + i * 15); });
  if (c > 6) { rr(g, 168, 180, 204, 18, 4); g.fillStyle = 'rgba(200,255,71,0.14)'; g.fill(); g.fillStyle = BRAND.lime; g.fillText('+ new coaching rule proposed', 174, 189.5); }
  g.fillStyle = FAINT; g.font = mono(8); g.fillText('skipped 3 non-sales calls · filed in Notion ✓', 12, 218);
}

// N°06 — a short, honest list
const M_ROWS = [['Send the case study she asked for', 9.1, 'email · 3 d'], ['Congratulate on the funding news', 8.4, 'news · today'], ['Re-open the paused pilot: new budget cycle', 7.8, 'notes · calendar'], ['"Just checking in"', 3.2, 'no evidence'], ['Intro to their ops lead', 7.1, 'meeting · CRM']];
function dMomentum(g, t) {
  hdr(g, 'N°06', 'Relationship Momentum', 'runs daily', t);
  const c = t % 9, scan = Math.floor(c / 0.9);
  g.font = mono(8); g.fillStyle = DIM; g.fillText('FOLLOW-UP IDEAS · scored, sourced', 12, 40); g.textAlign = 'right'; g.fillText('SCORE', W - 14, 40); g.textAlign = 'left';
  M_ROWS.forEach((R, i) => {
    const y = 52 + i * 29, weak = i === 3, seen = scan > i, cur = scan === i;
    rr(g, 10, y, W - 20, 25, 4); g.fillStyle = cur ? 'rgba(200,255,71,0.10)' : PANEL; g.fill();
    if (cur) { g.strokeStyle = BRAND.lime; g.lineWidth = 1; g.stroke(); }
    const dead = weak && c > 4.4;
    g.font = mono(9, 'bold '); g.fillStyle = dead ? FAINT : BRAND.lime; g.fillText(String(i + 1).padStart(2, '0'), 17, y + 9);
    g.font = mono(9); g.fillStyle = dead ? FAINT : INK; g.fillText(R[0], 38, y + 9);
    g.font = mono(7.5); g.fillStyle = FAINT; g.fillText(dead ? 'dropped: weak' : `evidence: ${R[2]}`, 38, y + 19);
    if (weak && c > 4.4) { const k = clamp((c - 4.4) / 0.5); g.strokeStyle = BRAND.film; g.lineWidth = 1.5; g.beginPath(); g.moveTo(36, y + 9); g.lineTo(36 + 118 * k, y + 9); g.stroke(); if (dead) { g.fillStyle = BRAND.film; g.font = mono(8, 'bold '); } }
    // score chip
    const sv = seen || cur ? R[1] : 0;
    rr(g, W - 58, y + 5, 42, 15, 7); g.fillStyle = dead ? '#2a1418' : sv ? (R[1] > 5 ? BRAND.lime : '#3a3f4b') : '#1c2029'; g.fill();
    g.textAlign = 'center'; g.font = mono(9, 'bold '); g.fillStyle = dead ? BRAND.film : '#0a0b0e'; g.fillText(sv ? R[1].toFixed(1) : '··', W - 37, y + 13); g.textAlign = 'left';
  });
  g.font = mono(8); g.fillStyle = BRAND.film; g.fillText('✕', 12, 212); g.fillStyle = DIM; g.fillText('never prospects · never sends · never pads the list', 24, 212);
}

// N°07 — the spreadsheet, as a shared app
const R_ROWS = [['@lifts.daily', '184K', 0.92], ['@sana.cooks', '61K', 0.88], ['@trail.kev', '312K', 0.54], ['@studio.mo', '27K', 0.97], ['@deskplants', '95K', 0.81]];
const R_ST = [['PROSPECT', '#3a3f4b', INK], ['ACTIVE', BRAND.lime, '#0a0b0e'], ['CURRENT', BRAND.design, '#0a0b0e']];
function dCreator(g, t) {
  hdr(g, 'N°07', 'Creator Platform', 'live · client', t);
  const tick = Math.floor(t / 1.9), sub = (t / 1.9) % 1;
  const views = ['Current', 'Prospect', 'Active'];
  g.font = mono(8.5);
  views.forEach((v, i) => { const on = i === Math.floor(t / 7) % 3; g.fillStyle = on ? INK : FAINT; g.fillText(v, 12 + i * 62, 40); if (on) { g.fillStyle = BRAND.lime; g.fillRect(12 + i * 62, 47, 40, 1.5); } });
  g.fillStyle = FAINT; g.font = mono(7.5);
  [['CREATOR', 12], ['REACH', 132], ['REAL FOLLOWERS', 186], ['STATUS', 302]].forEach(([s, x]) => g.fillText(s, x, 60));
  R_ROWS.forEach((R, i) => {
    const y = 68 + i * 25;
    g.fillStyle = i % 2 ? BG : '#0f1116'; g.fillRect(8, y, W - 16, 23);
    g.beginPath(); g.arc(21, y + 11.5, 7, 0, 7); g.fillStyle = `hsl(${70 + i * 55},35%,42%)`; g.fill();
    g.font = mono(9); g.fillStyle = INK; g.fillText(R[0], 34, y + 12);
    g.fillStyle = DIM; g.fillText(R[1], 132, y + 12);
    g.fillStyle = '#1c2029'; g.fillRect(186, y + 9, 76, 5);
    g.fillStyle = R[2] > 0.7 ? BRAND.lime : BRAND.film; g.fillRect(186, y + 9, 76 * R[2], 5);
    g.font = mono(8); g.fillStyle = R[2] > 0.7 ? DIM : BRAND.film; g.fillText(`${Math.round(R[2] * 100)}%`, 268, y + 12);
    // status pill; one flips each beat
    const flips = Math.floor((tick + 4 - i) / 5), st = R_ST[(i + flips) % 3];
    const flipping = (tick % 5) === i && sub < 0.25;
    const sy = flipping ? Math.abs(Math.cos(sub / 0.25 * Math.PI)) : 1;
    g.save(); g.translate(336, y + 11.5); g.scale(1, Math.max(0.08, sy));
    rr(g, -34, -8, 68, 16, 8); g.fillStyle = st[1]; g.fill();
    g.textAlign = 'center'; g.font = mono(8, 'bold '); g.fillStyle = st[2]; g.fillText(st[0], 0, 0.5);
    g.restore(); g.textAlign = 'left';
    if ((tick % 5) === i && sub < 0.6) { g.strokeStyle = `rgba(200,255,71,${1 - sub / 0.6})`; g.lineWidth = 1; g.strokeRect(8.5, y + 0.5, W - 17, 22); }
  });
  g.font = mono(8.5); g.fillStyle = sub < 0.5 ? BRAND.lime : '#7c9a2c'; g.fillText('● synced for the team', 12, 212);
  g.fillStyle = FAINT; g.textAlign = 'right'; g.fillText('xlsx → app · shipped same day', W - 10, 212); g.textAlign = 'left';
}

// N°08 — a reel assembling itself
const E_TR = [['V4', 'Captions', BRAND.lime], ['V3', 'Titles', INK], ['V2', 'Motion', BRAND.design], ['V1', 'Talent', BRAND.film]];
function dEdit(g, t) {
  hdr(g, 'N°08', 'Agentic Video Edit', 'shipped reels', t);
  const c = (t % 10) / 10, x0 = 64, x1 = W - 10, tw = x1 - x0;
  // ruler
  g.font = mono(7.5); g.fillStyle = FAINT;
  for (let i = 0; i <= 4; i++) { const x = x0 + (i / 4) * tw; g.fillRect(x, 34, 1, 5); g.fillText(`00:${String(i * 10).padStart(2, '0')}`, x + 3, 37); }
  E_TR.forEach(([id, name, col], k) => {
    const y = 46 + k * 30;
    g.fillStyle = '#0f1116'; g.fillRect(8, y, W - 16, 26);
    g.font = mono(9, 'bold '); g.fillStyle = col; g.fillText(id, 12, y + 9);
    g.font = mono(7.5); g.fillStyle = DIM; g.fillText(name, 12, y + 19);
    const n = [48, 6, 11, 23][k];
    for (let i = 0; i < n; i++) {
      const u0 = (i + (k === 0 ? 0 : hsh(i * 3.1 + k) * 0.35)) / n, u1 = u0 + (k === 3 ? 1 / n - 0.002 : (0.35 + hsh(i * 7.7 + k) * 0.5) / n);
      if (u0 > c + 0.02) continue; // the agent hasn't placed these yet
      const fresh = clamp(1 - (c - u0) * 14);
      g.globalAlpha = k === 3 ? 0.85 : 0.9; g.fillStyle = fresh > 0 ? '#fff' : col;
      g.fillRect(x0 + u0 * tw, y + 3, Math.max(1.5, (Math.min(u1, c + 0.02) - u0) * tw - 1), 20);
      if (k === 3 && i % 3 === 0 && fresh <= 0) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x0 + u0 * tw + 2, y + 6, (u1 - u0) * tw - 6, 14); } // punch-in
    }
    g.globalAlpha = 1;
  });
  // audio
  const ya = 46 + 4 * 30;
  g.fillStyle = '#0f1116'; g.fillRect(8, ya, W - 16, 20); g.font = mono(9, 'bold '); g.fillStyle = '#2fbf8f'; g.fillText('A1', 12, ya + 10);
  g.strokeStyle = '#2fbf8f'; g.lineWidth = 1; g.beginPath();
  for (let x = 0; x < tw; x += 2.5) { const a = (0.2 + 0.8 * Math.abs(Math.sin(x * 0.31) * Math.sin(x * 0.07 + 2))) * 8; g.moveTo(x0 + x, ya + 10 - a); g.lineTo(x0 + x, ya + 10 + a); }
  g.stroke();
  // playhead
  const px = x0 + c * tw;
  g.fillStyle = '#fff'; g.fillRect(px, 40, 1.5, ya + 20 - 40); g.beginPath(); g.moveTo(px - 4, 40); g.lineTo(px + 5.5, 40); g.lineTo(px + 0.75, 46); g.closePath(); g.fill();
  // counters
  g.font = mono(9); g.fillStyle = INK;
  g.fillText(`cuts ${Math.min(23, Math.floor(c * 24))}/23`, 12, 200); g.fillText(`overlays ${Math.min(11, Math.floor(c * 11.5))}/11`, 100, 200);
  g.fillStyle = BRAND.lime; g.fillText(`captions ${Math.min(96, Math.floor(c * 100))}/96`, 210, 200);
  g.fillStyle = FAINT; g.font = mono(8); g.fillText('driven by script · Resolve MCP · house-style spec', 12, 216);
}

// N°09 — a model that never phones home
const A_QA = [['why does my render flicker?', ['Two meshes share one plane, so', 'they fight for the same pixels.', 'Offset one by a millimetre, or', 'turn on polygon offset.']], ['name a cat that types', ['Keys. Or "Ctrl-Paw-Delete".', 'She already owns the keyboard', 'at 3 a.m. anyway.']]];
function dAtelier(g, t) {
  hdr(g, 'N°09', 'Atelier · Local AI', 'on-device', t);
  const c = t % 11, k = Math.floor(t / 11) % 2, Q = A_QA[k][0], A = A_QA[k][1];
  g.font = mono(8.5); g.fillStyle = BRAND.lime; g.fillText('● offline', 12, 40); g.fillStyle = DIM; g.fillText('qwen3.5 · 9B · Ollama · localhost only', 70, 40);
  const sent = c > 2.2;
  if (sent) {
    g.font = mono(9.5); const qw = g.measureText(Q).width + 18;
    rr(g, W - 12 - qw, 52, qw, 20, 9); g.fillStyle = '#23262e'; g.fill(); g.fillStyle = INK; g.fillText(Q, W - 12 - qw + 9, 62.5);
    // streamed reply
    const total = A.join('').length, n = Math.floor(clamp((c - 2.9) / 5) * total);
    let left = n;
    g.fillStyle = BRAND.lime; g.fillRect(12, 84, 2, 14 * A.length + 2);
    g.fillStyle = INK; g.font = mono(9.5);
    for (let i = 0; i < A.length && left > 0; i++) { const s = A[i].slice(0, left); g.fillText(s, 22, 92 + i * 14); if (left <= A[i].length && Math.floor(t * 3) % 2) { g.fillStyle = BRAND.lime; g.fillRect(24 + g.measureText(s).width, 86 + i * 14, 6, 11); g.fillStyle = INK; } left -= A[i].length; }
    const streaming = c > 2.9 && c < 7.9;
    g.font = mono(8.5); g.fillStyle = streaming ? BRAND.lime : FAINT; g.fillText(streaming ? `${(39 + Math.sin(t * 3.3) * 3.4).toFixed(1)} tok/s` : `${total} chars · 0 bytes sent`, 22, 162);
  }
  // input
  rr(g, 10, 178, W - 20, 30, 15); g.fillStyle = PANEL; g.fill(); g.strokeStyle = '#2a2e37'; g.lineWidth = 1; g.stroke();
  g.font = mono(9.5);
  if (!sent) { const s = Q.slice(0, Math.floor(clamp(c / 1.8) * Q.length)); g.fillStyle = INK; g.fillText(s, 26, 193.5); if (Math.floor(t * 3) % 2) { g.fillStyle = BRAND.lime; g.fillRect(28 + g.measureText(s).width, 186, 1.5, 14); } } else { g.fillStyle = FAINT; g.fillText('Ask anything. Nothing leaves this Mac.', 26, 193.5); }
  g.beginPath(); g.arc(W - 27, 193, 10, 0, 7); g.fillStyle = BRAND.lime; g.fill(); g.fillStyle = '#0a0b0e'; g.font = mono(11, 'bold '); g.textAlign = 'center'; g.fillText('↑', W - 27, 193.5); g.textAlign = 'left';
  g.font = mono(8); g.fillStyle = FAINT; g.fillText('no cloud · zero deps · starts at login', 12, 221);
}

const WALL_SCREENS = [
  ['a-harness', dHarness], ['a-browser', dBrowser], ['a-creative', dCreative],
  ['a-claims', dClaims], ['a-coach', dCoach], ['a-momentum', dMomentum],
  ['a-creator', dCreator], ['a-edit', dEdit], ['a-atelier', dAtelier],
];
const SHELF = ['a-exec', 'a-leadlens', 'a-birthday', 'a-mail', 'a-zoom'];

// ====================================================================================
//  Rack faces: one painted atlas (2000 px per metre) for every device front.
// ====================================================================================
const PXM = 2000, RW = 0.483, U = 0.04445;
const RACK = [ // top to bottom
  { id: 'patch', u: 1 }, { id: 'brush', u: 1 }, { id: 'switch', u: 1 }, { id: 'blank', u: 1 }, { id: 'srvA', u: 2 }, { id: 'srvB', u: 2 }, { id: 'ups', u: 1 },
];
function paintRack(leds) {
  const cw = Math.round(RW * PXM), uh = Math.round(U * PXM);
  const [c, g] = canvas(1024, 1024);
  g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024);
  const R = rng(404);
  let y = 0;
  const face = (h, tone = 30) => {
    const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, `rgb(${tone + 10},${tone + 11},${tone + 14})`); gr.addColorStop(1, `rgb(${tone - 4},${tone - 3},${tone})`);
    g.fillStyle = gr; g.fillRect(0, y, cw, h);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${R() * 0.025})`; g.fillRect(R() * cw, y + R() * h, R.range(4, 40), 1); }
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, y + h - 2, cw, 2); g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(0, y, cw, 1.5);
    // rack ears
    for (const ex of [0, cw - 34]) { g.fillStyle = 'rgba(255,255,255,0.035)'; g.fillRect(ex, y, 34, h); for (const fy of h > uh * 1.5 ? [0.2, 0.8] : [0.5]) { g.beginPath(); g.ellipse(ex + 17, y + h * fy, 9, 6, 0, 0, 7); g.fillStyle = '#07080a'; g.fill(); } }
  };
  const label = (s, x, yy, px = 13, col = '#aeb4bf', f = FONT.mono) => { g.font = `${px}px ${f}`; g.fillStyle = col; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(s, x, yy); };
  const port = (x, yy, w = 26, h = 22) => { g.fillStyle = '#050607'; g.fillRect(x, yy, w, h); g.fillStyle = '#16181c'; g.fillRect(x + 3, yy + 2, w - 6, h - 9); g.fillStyle = '#6a5a2c'; for (let i = 0; i < 6; i++) g.fillRect(x + 5 + i * 3, yy + 3, 1.4, 6); g.fillStyle = '#0d0e11'; g.fillRect(x + w / 2 - 5, yy + h - 7, 10, 5); };
  const rows = {};
  for (const D of RACK) {
    const h = uh * D.u; rows[D.id] = { y, h }; D.y = y; D.h = h;
    if (D.id === 'patch') {
      face(h, 34);
      for (let i = 0; i < 24; i++) { const x = 62 + i * 34 + Math.floor(i / 6) * 16; port(x, y + 40); label(String(i + 1).padStart(2, '0'), x + 5, y + 30, 11, '#8a909c'); D.ports = D.ports || []; D.ports.push([x + 13, y + 51]); }
      g.fillStyle = '#d8d3c6'; g.fillRect(62, y + 8, 196, 13); label('DESK · WALL 1-9 · AP · PRINTER', 66, y + 15, 10, '#22252b');
      label('CAT6A', 880, y + 16, 12, '#6b7280');
    } else if (D.id === 'brush') {
      face(h, 22);
      for (let x = 50; x < cw - 50; x += 3) { g.strokeStyle = `rgba(${R.int(8, 34)},${R.int(8, 34)},${R.int(10, 38)},1)`; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y + 14); g.lineTo(x + R.range(-3, 3), y + h - 12); g.stroke(); }
      g.fillStyle = '#0c0d10'; g.fillRect(50, y + 8, cw - 100, 8);
    } else if (D.id === 'switch') {
      face(h, 28);
      label('KURU·NET', 48, y + 30, 20, '#e8e4da', FONT.disp); label('24G-PoE', 48, y + 58, 11, '#6b7280');
      D.ports = [];
      for (let i = 0; i < 24; i++) { const cx = 150 + Math.floor(i / 2) * 31 + Math.floor(i / 12) * 14, cy = y + 18 + (i % 2) * 34; port(cx, cy, 24, 22); D.ports.push([cx + 12, cy + 11]); leds.push({ px: cx + 4, py: cy - 5, dev: D, kind: 'link', s: i }); leds.push({ px: cx + 19, py: cy - 5, dev: D, kind: 'act', s: i + 40 }); }
      for (let i = 0; i < 4; i++) { g.fillStyle = '#050607'; g.fillRect(760 + i * 34, y + 30, 28, 24); g.fillStyle = '#23262c'; g.fillRect(763 + i * 34, y + 33, 22, 18); }
      label('SFP+', 762, y + 68, 10, '#6b7280'); label('CONSOLE', 46, y + 76, 9, '#6b7280');
      leds.push({ px: 900, py: y + 24, dev: D, kind: 'power', s: 1 }); leds.push({ px: 900, py: y + 44, dev: D, kind: 'status', s: 2 });
    } else if (D.id === 'blank') {
      face(h, 26);
      for (let x = 60; x < cw - 60; x += 14) for (let k = 0; k < 4; k++) { g.fillStyle = '#060709'; g.beginPath(); g.ellipse(x + (k % 2) * 7, y + 18 + k * 16, 4.4, 5, 0, 0, 7); g.fill(); }
    } else if (D.id === 'srvA') {
      face(h, 30);
      for (let i = 0; i < 8; i++) { // drive caddies
        const x = 46 + (i % 4) * 150, yy = y + 12 + Math.floor(i / 4) * 78;
        g.fillStyle = '#0b0c0f'; g.fillRect(x, yy, 142, 70); g.fillStyle = '#1d2026'; g.fillRect(x + 3, yy + 3, 136, 64);
        for (let k = 0; k < 9; k++) for (let m = 0; m < 4; m++) { g.fillStyle = '#07080a'; g.beginPath(); g.arc(x + 30 + k * 11 + (m % 2) * 5.5, yy + 14 + m * 12, 3.6, 0, 7); g.fill(); }
        g.fillStyle = '#2c3038'; g.fillRect(x + 6, yy + 8, 14, 54); g.fillStyle = '#C8FF47'; g.fillRect(x + 8, yy + 52, 10, 3);
        label(`${i}`, x + 9, yy + 20, 10, '#8a909c');
        leds.push({ px: x + 132, py: yy + 10, dev: D, kind: 'drive', s: i * 3 + 7 }); leds.push({ px: x + 132, py: yy + 20, dev: D, kind: 'ok', s: i });
      }
      // right: id panel
      g.fillStyle = '#0b0c0f'; g.fillRect(660, y + 12, 250, 154);
      for (let x = 670; x < 900; x += 10) for (let k = 0; k < 9; k++) { g.fillStyle = '#17191e'; g.beginPath(); g.arc(x + (k % 2) * 5, y + 26 + k * 10, 3.4, 0, 7); g.fill(); }
      g.fillStyle = '#d8d3c6'; g.fillRect(676, y + 124, 120, 30); label('STORE-01', 682, y + 133, 13, '#16181c'); label('32 TB · RAIDZ2', 682, y + 147, 9, '#3a3f4b');
      g.beginPath(); g.arc(872, y + 140, 13, 0, 7); g.fillStyle = '#16181c'; g.fill(); g.strokeStyle = '#3a3f4b'; g.lineWidth = 2; g.stroke();
      leds.push({ px: 872, py: y + 140, dev: D, kind: 'power', s: 3 });
    } else if (D.id === 'srvB') {
      face(h, 24);
      // hex mesh
      for (let yy = y + 14; yy < y + h - 12; yy += 9) for (let x = 46 + ((Math.round((yy - y) / 9)) % 2) * 5.5; x < 640; x += 11) { g.fillStyle = '#050607'; g.beginPath(); g.arc(x, yy, 4, 0, 7); g.fill(); }
      g.fillStyle = '#C8FF47'; g.fillRect(40, y + h - 12, 608, 4);
      label('AGENT NODE 01', 670, y + 30, 24, '#e8e4da', FONT.disp);
      // little LCD
      g.fillStyle = '#060a04'; g.fillRect(668, y + 52, 190, 64); g.strokeStyle = '#2a2e37'; g.lineWidth = 2; g.strokeRect(668, y + 52, 190, 64);
      label('4 AGENTS UP', 678, y + 70, 16, '#C8FF47'); label('0 ERR · 41 tok/s', 678, y + 90, 12, '#8fb82e'); label('uptime 212 d', 678, y + 106, 10, '#5d7a1c');
      for (let i = 0; i < 4; i++) leds.push({ px: 676 + i * 22, py: y + 140, dev: D, kind: 'gpu', s: i + 20 });
      g.beginPath(); g.arc(890, y + 84, 14, 0, 7); g.fillStyle = '#16181c'; g.fill(); g.strokeStyle = '#3a3f4b'; g.lineWidth = 2; g.stroke();
      leds.push({ px: 890, py: y + 84, dev: D, kind: 'power', s: 5 });
      label('⚠ do not unplug. it knows.', 670, y + 160, 9, '#6b7280');
    } else if (D.id === 'ups') {
      face(h, 20);
      g.fillStyle = '#060a04'; g.fillRect(60, y + 16, 210, 56); label('LOAD 38%', 70, y + 34, 18, '#C8FF47'); label('RUNTIME 47 MIN', 70, y + 58, 12, '#8fb82e');
      for (let i = 0; i < 5; i++) { g.fillStyle = i < 4 ? '#C8FF47' : '#23262c'; g.fillRect(300 + i * 22, y + 30, 16, 28); }
      for (let i = 0; i < 6; i++) { g.fillStyle = '#050607'; g.fillRect(520 + i * 62, y + 20, 46, 48); g.fillStyle = '#17191e'; g.fillRect(528 + i * 62, y + 30, 6, 16); g.fillRect(552 + i * 62, y + 30, 6, 16); g.beginPath(); g.arc(543 + i * 62, y + 56, 4, 0, 7); g.fill(); }
      leds.push({ px: 440, py: y + 44, dev: D, kind: 'power', s: 9 });
    }
    y += h;
  }
  const t = tex(c, { wrap: false });
  return { t, rows, total: y, cw };
}

// ====================================================================================
//  build
// ====================================================================================
export async function buildAI(ctx) {
  const { M, room } = ctx;
  const R = rng(909);
  const zg = group(room, { name: 'zoneAI' });
  const lime = new THREE.Color(BRAND.lime);
  const M4 = (p, e) => new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(e[0], e[1], e[2], 'YXZ')), new THREE.Vector3(1, 1, 1));
  const at = (geo, m) => geo.clone().applyMatrix4(m);
  // a canvas plane that faces +x (text reads correctly from the room)
  const faceX = (w, h, mat, p, extra = {}) => add(zg, new THREE.PlaneGeometry(w, h), mat, { p, r: [0, Math.PI / 2, 0], cast: false, ...extra });

  // every small light in the zone is one instance of this
  const ledList = []; // {p:[x,y,z], kind, s}

  // ---------------------------------------------------------------- backing panel + rail frame
  const felt = M.fabric(0x1a1d21, { weave: 'weaveN', scale: 46, n: 0.7, sheen: 0.25 });
  const PZ0 = ZC - 1.06, PZ1 = ZC + 1.06, PY0 = 0.965, PY1 = 2.275;
  add(zg, boxUV(xf(box(0.012, PY1 - PY0, PZ1 - PZ0), { p: [WALL + 0.006, (PY0 + PY1) / 2, ZC] }), 1), felt, { name: 'aiBacking' });
  {
    const st = [];
    // frame around the panel
    st.push(xf(rbox(0.022, 0.022, PZ1 - PZ0 + 0.03, 0.004, 1), { p: [WALL + 0.014, PY1 + 0.006, ZC] }));
    st.push(xf(rbox(0.022, 0.022, PZ1 - PZ0 + 0.03, 0.004, 1), { p: [WALL + 0.014, PY0 - 0.006, ZC] }));
    for (const z of [PZ0 - 0.006, PZ1 + 0.006]) st.push(xf(rbox(0.022, PY1 - PY0 + 0.03, 0.022, 0.004, 1), { p: [WALL + 0.014, (PY0 + PY1) / 2, z] }));
    // three horizontal rails, two uprights, wall standoffs with bolt heads
    for (let r = 0; r < 3; r++) st.push(xf(rbox(0.03, 0.045, 2.02, 0.005, 1), { p: [WALL + 0.027, YC + (1 - r) * (SH + GAP), ZC] }));
    for (const z of [ZC - 0.33, ZC + 0.33]) st.push(xf(rbox(0.016, 1.2, 0.05, 0.004, 1), { p: [WALL + 0.02, YC, z] }));
    for (let r = 0; r < 3; r++) for (const z of [ZC - 0.98, ZC - 0.33, ZC + 0.33, ZC + 0.98]) st.push(xf(cyl(0.007, 0.007, 0.008, 6), { p: [WALL + 0.045, YC + (1 - r) * (SH + GAP), z], r: [0, 0, Math.PI / 2] }));
    add(zg, merge(st), M.steel, { name: 'aiRail' });
  }

  // ---------------------------------------------------------------- the 3 x 3 wall
  const bodies = [], backs = [], arms = [], glassG = [];
  const bodyG = rbox(SW, SH, 0.022, 0.007, 2), backG = rbox(0.36, 0.215, 0.032, 0.014, 3);
  const glassMat = M.glass.clone(); glassMat.opacity = 0.05; glassMat.side = THREE.FrontSide; glassMat.roughness = 0.32; // soft sheen, no pin-point hotspots from the lime lamp
  WALL_SCREENS.forEach(([id, draw], i) => {
    const row = Math.floor(i / 3), col = i % 3;
    const z = ZC + (1 - col) * (SW + GAP), y = YC + (1 - row) * (SH + GAP);
    const tilt = (1 - row) * 0.055, yaw = (1 - col) * 0.06;
    const x = WALL + 0.13 + Math.abs(1 - col) * 0.012;
    const m = M4([x, y, z], [tilt, Math.PI / 2 + yaw, 0]);
    bodies.push(at(xf(bodyG, { p: [0, 0, -0.011] }), m));
    backs.push(at(xf(backG, { p: [0, 0, -0.036] }), m));
    // vents on the back bulge + a thin chin bar
    for (let k = 0; k < 6; k++) backs.push(at(xf(box(0.2, 0.003, 0.004), { p: [0, 0.07 - k * 0.012, -0.053] }), m));
    // VESA plate, ball joint and arm back to the rail
    arms.push(at(xf(rbox(0.11, 0.11, 0.008, 0.004, 1), { p: [0, 0, -0.056] }), m));
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) arms.push(at(xf(cyl(0.004, 0.004, 0.004, 6), { p: [sx * 0.04, sy * 0.04, -0.062], r: [Math.PI / 2, 0, 0] }), m));
    arms.push(at(xf(sphere(0.018, 12, 8), { p: [0, 0, -0.068] }), m));
    arms.push(xf(cyl(0.013, 0.015, 0.05, 12), { p: [WALL + 0.066, y, z], r: [0, 0, Math.PI / 2] }));
    arms.push(xf(rbox(0.012, 0.075, 0.075, 0.004, 1), { p: [WALL + 0.047, y, z] }));
    // screen
    const S = ctx.screens.add(`ai${i}`, W, H, draw, { fps: 7, gain: 1.02 });
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(SW - 0.014, SH - 0.014), S.mat);
    sm.applyMatrix4(m); sm.translateZ(0.0006); sm.name = `aiScreen:${id}`;
    zg.add(sm);
    glassG.push(at(xf(new THREE.PlaneGeometry(SW - 0.014, SH - 0.014), { p: [0, 0, 0.0016] }), m));
    const it = ITEMS[id];
    ctx.hit(sm, { id: `item:${id}`, label: it.title, cursor: 'pointer' });
    ctx.spot(id, [x + 0.05, y, z], { cam: [WALL + 1.2, lerp(y, YC, 0.25), z + (1 - col) * 0.06], look: [WALL, y, z] });
    // standby LED on the chin
    const lp = new THREE.Vector3(SW / 2 - 0.022, -SH / 2 + 0.0035, 0.0012).applyMatrix4(m);
    ledList.push({ p: [lp.x, lp.y, lp.z], kind: 'standby', s: i });
  });
  add(zg, merge(bodies), M.black, { name: 'aiMonitors' });
  add(zg, merge(backs), M.blackMatte);
  add(zg, merge(arms), M.steel);
  add(zg, merge(glassG), glassMat, { cast: false, recv: false, order: 6 });

  // ---------------------------------------------------------------- LED strip under the block + spill on the wall
  {
    const STRIP = 1.35, PT = 1.05;
    const stripMat = new THREE.MeshBasicMaterial({ color: lime.clone().multiplyScalar(STRIP) });
    add(zg, rbox(0.007, 0.006, 2.0, 0.002, 1), stripMat, { p: [WALL + 0.03, PY0 - 0.02, ZC], cast: false });
    add(zg, rbox(0.014, 0.012, 2.04, 0.003, 1), M.alu, { p: [WALL + 0.028, PY0 - 0.012, ZC], cast: false });
    const spillMat = new THREE.MeshBasicMaterial({ map: glowTexture(), color: lime, transparent: true, opacity: 0.11, blending: THREE.AdditiveBlending, depthWrite: false });
    const sp = faceX(2.6, 0.8, spillMat, [WALL + 0.0015, 0.86, ZC], { recv: false, order: 3 });
    const sp2 = faceX(2.5, 1.7, spillMat.clone(), [WALL + 0.02, YC, ZC], { recv: false, order: 3 }); sp2.material.opacity = 0.05;
    const pl = new THREE.PointLight(0xc8ff47, PT, 4.0, 1.7); pl.position.set(WALL + 1.05, 1.2, ZC); zg.add(pl);
    const rl = new THREE.RectAreaLight(new THREE.Color(0.76, 1.0, 0.74), 1.7, 1.95, 1.15);
    rl.position.set(WALL + 0.16, YC, ZC); rl.lookAt(0, YC, ZC); zg.add(rl);
    ctx.lights.ai = { point: pl, rect: rl, strip: stripMat, spill: [sp.material, sp2.material], on: true };
    ctx.tick((t) => {
      const L = ctx.lights.ai, k = L.on ? 1 : 0, br = 0.94 + 0.06 * Math.sin(t * 0.9);
      if (ctx.state.party) { stripMat.color.setHSL((t * 0.3) % 1, 1, 0.55).multiplyScalar(STRIP * k); pl.color.setHSL((t * 0.3) % 1, 1, 0.55); } else { stripMat.color.copy(lime).multiplyScalar(STRIP * k * br); pl.color.copy(lime); }
      pl.intensity = PT * k * br; sp.material.opacity = 0.11 * k * br; sp2.material.opacity = 0.05 * k; rl.intensity = 1.7 * k;
    });
  }

  // ---------------------------------------------------------------- credenza
  const CZ0 = ZC - 1.05, CZ1 = ZC + 1.05, CX0 = WALL + 0.012, CX1 = WALL + 0.445, CH = 0.62;
  const BAY = { a: [ZC + 0.37, CZ1 - 0.02], b: [ZC - 0.35, ZC + 0.35], c: [CZ0 + 0.02, ZC - 0.37] }; // rack | tambour | cubby
  {
    // walnut top, grain running the long way
    const top = xf(boxUV(rbox(CZ1 - CZ0 + 0.03, 0.032, CX1 - CX0 + 0.02, 0.008, 3), 1.1), { r: [0, Math.PI / 2, 0], p: [(CX0 + CX1) / 2 + 0.004, CH - 0.016, ZC] });
    add(zg, top, M.walnut, { name: 'aiConsoleTop' });
    // steel frame
    const fr = [];
    for (const z of [CZ0 + 0.012, ZC - 0.36, ZC + 0.36, CZ1 - 0.012]) for (const x of [CX0 + 0.012, CX1 - 0.012]) {
      fr.push(xf(rbox(0.024, CH - 0.035, 0.024, 0.004, 1), { p: [x, (CH - 0.035) / 2, z] }));
      fr.push(xf(cyl(0.016, 0.02, 0.012, 10), { p: [x, 0.006, z] }));
    }
    for (const x of [CX0 + 0.012, CX1 - 0.012]) for (const y of [0.105, CH - 0.045]) fr.push(xf(rbox(0.022, 0.022, CZ1 - CZ0, 0.004, 1), { p: [x, y, ZC] }));
    for (const z of [CZ0 + 0.012, CZ1 - 0.012]) for (const y of [0.105, CH - 0.045]) fr.push(xf(rbox(CX1 - CX0, 0.022, 0.022, 0.004, 1), { p: [(CX0 + CX1) / 2, y, z] }));
    add(zg, merge(fr), M.steel, { name: 'aiConsoleFrame' });
    // carcass: ends, dividers, floor, back
    const wd = [];
    for (const z of [CZ0 + 0.03, CZ1 - 0.03]) wd.push(xf(box(CX1 - CX0 - 0.03, CH - 0.17, 0.014), { p: [(CX0 + CX1) / 2, 0.118 + (CH - 0.17) / 2, z] }));
    for (const z of [ZC - 0.36, ZC + 0.36]) wd.push(xf(box(CX1 - CX0 - 0.06, CH - 0.17, 0.012), { p: [(CX0 + CX1) / 2 - 0.012, 0.118 + (CH - 0.17) / 2, z] }));
    wd.push(xf(box(CX1 - CX0 - 0.03, 0.014, CZ1 - CZ0 - 0.05), { p: [(CX0 + CX1) / 2, 0.123, ZC] }));
    wd.push(xf(box(0.01, CH - 0.17, CZ1 - CZ0 - 0.05), { p: [CX0 + 0.03, 0.118 + (CH - 0.17) / 2, ZC] }));
    wd.push(xf(box(CX1 - CX0 - 0.06, 0.014, BAY.c[1] - BAY.c[0] - 0.03), { p: [(CX0 + CX1) / 2 - 0.012, 0.335, (BAY.c[0] + BAY.c[1]) / 2] })); // cubby shelf
    add(zg, boxUV(merge(wd), 0.8), M.darkWood, { name: 'aiCarcass' });
    // end panels in walnut veneer so the sides read as furniture
    for (const z of [CZ0 + 0.004, CZ1 - 0.004]) add(zg, boxUV(xf(rbox(CX1 - CX0 - 0.05, CH - 0.19, 0.008, 0.002, 1), { p: [(CX0 + CX1) / 2, 0.125 + (CH - 0.19) / 2, z] }), 0.9), M.walnut);
    // tambour door: fluted walnut slats
    const fl = [];
    const n = 34, z0 = BAY.b[0] + 0.022, z1 = BAY.b[1] - 0.022;
    for (let i = 0; i < n; i++) fl.push(xf(cyl(0.0102, 0.0102, CH - 0.19, 8), { p: [CX1 - 0.03, 0.128 + (CH - 0.19) / 2, lerp(z0, z1, i / (n - 1))], r: [0, R.range(0, 1), 0] }));
    fl.push(xf(box(0.012, CH - 0.19, z1 - z0 + 0.02), { p: [CX1 - 0.038, 0.128 + (CH - 0.19) / 2, (z0 + z1) / 2] }));
    add(zg, merge(fl), M.walnut, { name: 'aiTambour' });
    add(zg, rbox(0.012, 0.075, 0.014, 0.004, 2), M.brass, { p: [CX1 - 0.016, 0.44, z1 - 0.012] });
    // brass plate: MISSION CONTROL
    const [pc, px] = canvas(512, 96);
    const pg = px.createLinearGradient(0, 0, 0, 96); pg.addColorStop(0, '#d2b06a'); pg.addColorStop(0.5, '#b38d47'); pg.addColorStop(1, '#8f6d33');
    px.fillStyle = pg; px.fillRect(0, 0, 512, 96);
    for (let i = 0; i < 500; i++) { px.fillStyle = `rgba(255,240,200,${R() * 0.07})`; px.fillRect(R() * 512, R() * 96, R.range(20, 120), 1); }
    px.strokeStyle = 'rgba(40,26,8,0.75)'; px.lineWidth = 2; px.strokeRect(9, 9, 494, 78);
    px.fillStyle = 'rgba(30,20,6,0.9)'; px.textAlign = 'center'; px.textBaseline = 'middle'; px.font = `58px ${FONT.disp}`;
    px.fillText('MISSION  CONTROL', 256, 51);
    const plateMat = new THREE.MeshStandardMaterial({ map: tex(pc, { wrap: false }), metalness: 0.9, roughness: 0.38 });
    add(zg, rbox(0.006, 0.05, 0.27, 0.002, 1), M.brass, { p: [CX1 + 0.003, CH - 0.07, ZC] });
    faceX(0.262, 0.044, plateMat, [CX1 + 0.0064, CH - 0.07, ZC], { name: 'missionPlate' });
    ctx.repaintMissionPlate = () => { px.fillStyle = pg; px.fillRect(14, 14, 484, 68); px.fillStyle = 'rgba(30,20,6,0.9)'; px.font = `58px ${FONT.disp}`; px.fillText('MISSION  CONTROL', 256, 51); plateMat.map.needsUpdate = true; };
    for (const dz of [-0.124, 0.124]) add(zg, cyl(0.0035, 0.0035, 0.003, 8), M.steel, { p: [CX1 + 0.0075, CH - 0.07, ZC + dz], r: [0, 0, Math.PI / 2], cast: false });
  }

  // ---------------------------------------------------------------- rack bay (viewer's left)
  const rackZ = (BAY.a[0] + BAY.a[1]) / 2, rackTop = CH - 0.058, rackX = CX1 - 0.03;
  let patchPorts = [], switchPorts = [];
  {
    const ledsPx = [];
    const A = paintRack(ledsPx);
    const rackMat = new THREE.MeshStandardMaterial({ map: A.t, roughness: 0.55, metalness: 0.35 });
    const faces = [], chassis = [], bits = [];
    let y = rackTop;
    const toWorld = (D, px, py) => [rackX + 0.002, D.wy - (py - D.y) / PXM, rackZ + RW / 2 - px / PXM];
    for (const D of RACK) {
      const h = U * D.u - 0.0015; D.wy = y;
      const g = new THREE.PlaneGeometry(RW, h);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (A.cw / 1024), 1 - (D.y + (1 - uv.getY(i)) * D.h) / 1024);
      faces.push(xf(g, { r: [0, Math.PI / 2, 0], p: [rackX + 0.0006, y - h / 2, rackZ] }));
      const depth = D.id === 'patch' || D.id === 'brush' || D.id === 'blank' ? 0.05 : 0.3;
      chassis.push(xf(rbox(depth, h, RW - 0.004, 0.002, 1), { p: [rackX - depth / 2, y - h / 2, rackZ] }));
      // ear screws
      for (const s of [-1, 1]) for (const fy of D.u > 1 ? [0.2, 0.8] : [0.5]) bits.push(xf(cyl(0.0042, 0.0042, 0.003, 8), { p: [rackX + 0.002, y - h * fy, rackZ + s * (RW / 2 - 0.0085)], r: [0, 0, Math.PI / 2] }));
      // pull handles on the 2U servers
      if (D.u > 1) for (const s of [-1, 1]) bits.push(xf(tube([[0, 0.028, 0], [0.016, 0.026, 0], [0.018, 0, 0], [0.016, -0.026, 0], [0, -0.028, 0]], 0.0028, 6, 16), { p: [rackX + 0.001, y - h / 2, rackZ + s * (RW / 2 - 0.022)] }));
      if (D.ports) { const pts = D.ports.map(([px, py]) => toWorld(D, px, py)); if (D.id === 'patch') patchPorts = pts; else switchPorts = pts; }
      y -= U * D.u;
    }
    for (const L of ledsPx) ledList.push({ p: toWorld(L.dev, L.px, L.py), kind: L.kind, s: L.s });
    add(zg, merge(faces), rackMat, { name: 'aiRackFaces', cast: false });
    add(zg, merge(chassis), M.blackMatte, { name: 'aiRackChassis' });
    add(zg, merge(bits), M.chrome, { cast: false });
    // rack posts with square holes hinted by tiny dark studs
    const posts = [];
    for (const s of [-1, 1]) {
      posts.push(xf(rbox(0.004, CH - 0.19, 0.022, 0.001, 1), { p: [rackX - 0.001, 0.128 + (CH - 0.19) / 2, rackZ + s * (RW / 2 + 0.014)] }));
      posts.push(xf(rbox(0.3, CH - 0.19, 0.003, 0.001, 1), { p: [rackX - 0.15, 0.128 + (CH - 0.19) / 2, rackZ + s * (RW / 2 + 0.026)] }));
    }
    add(zg, merge(posts), M.steel);
    // patch cables: panel -> brush manager -> switch, each with its own sag
    const colors = [[0xc8ff47, []], [0x6ea8ff, []], [0xd9d4c8, []], [0xffb23e, []]], plugs = [];
    const pr = rng(31);
    const used = new Set();
    for (let i = 0; i < 13; i++) {
      const a = patchPorts[i * 2 - (i > 8 ? 3 : 0) + (i % 3 === 0 ? 1 : 0)] || patchPorts[i];
      let j = pr.int(0, switchPorts.length - 1); while (used.has(j)) j = (j + 1) % switchPorts.length; used.add(j);
      const b = switchPorts[j];
      const out = pr.range(0.028, 0.06), midY = lerp(a[1], b[1], 0.5) - pr.range(0.004, 0.02);
      const pts = [[a[0] + 0.004, a[1], a[2]], [a[0] + out * 0.7, a[1] - 0.006, a[2]], [a[0] + out, midY, lerp(a[2], b[2], 0.5)], [b[0] + out * 0.7, b[1] + 0.005, b[2]], [b[0] + 0.004, b[1], b[2]]];
      colors[i % 3 === 0 ? 0 : i % 4 === 1 ? 1 : i % 5 === 2 ? 3 : 2][1].push(tube(pts, 0.0028, 6, 22));
      for (const e of [a, b]) plugs.push(xf(rbox(0.012, 0.008, 0.009, 0.002, 1), { p: [e[0] + 0.005, e[1], e[2]] }));
    }
    for (const [c, list] of colors) if (list.length) add(zg, merge(list), M.paint(c, 0.55), { cast: false });
    const plugMat = M.glass.clone(); plugMat.opacity = 0.55; plugMat.color.set(0xdfe6ea);
    add(zg, merge(plugs), plugMat, { cast: false, order: 6 });
  }

  // ---------------------------------------------------------------- cubby (viewer's right): NAS, router, boxes
  {
    const cz = (BAY.c[0] + BAY.c[1]) / 2;
    const sy = 0.342; // top of the cubby shelf
    // 4-bay NAS
    const nz = cz + 0.13, nx = CX1 - 0.17;
    add(zg, rbox(0.2, 0.17, 0.165, 0.012, 3), M.paint(0x1c1e22, 0.5, 0.2), { p: [nx, sy + 0.09, nz] });
    const trays = [], vent = [];
    for (let i = 0; i < 4; i++) {
      const tz = nz + 0.054 - i * 0.036;
      trays.push(xf(rbox(0.006, 0.13, 0.031, 0.003, 1), { p: [nx + 0.1, sy + 0.1, tz] }));
      vent.push(xf(box(0.002, 0.02, 0.02), { p: [nx + 0.1035, sy + 0.05, tz] }));
      ledList.push({ p: [nx + 0.104, sy + 0.158, tz], kind: 'drive', s: 60 + i * 5 });
    }
    add(zg, merge(trays), M.paint(0x2b2e34, 0.4, 0.3));
    add(zg, merge(vent), M.blackMatte, { cast: false });
    for (const fz of [-0.06, 0.06]) for (const fx of [-0.07, 0.07]) add(zg, cyl(0.009, 0.009, 0.006, 8), M.rubber, { p: [nx + fx, sy + 0.003, nz + fz], cast: false });
    ledList.push({ p: [nx + 0.1035, sy + 0.022, nz + 0.066], kind: 'power', s: 11 }); ledList.push({ p: [nx + 0.1035, sy + 0.022, nz + 0.054], kind: 'status', s: 12 });
    // router with three antennas
    const rz = cz - 0.17, rx = CX1 - 0.15;
    add(zg, rbox(0.14, 0.03, 0.2, 0.01, 3), M.white, { p: [rx, sy + 0.017, rz], r: [0, 0.08, 0] });
    const ant = [];
    for (let i = 0; i < 3; i++) { const az = rz - 0.075 + i * 0.075; ant.push(xf(cyl(0.004, 0.0055, 0.15, 8), { p: [rx - 0.06, sy + 0.1, az], r: [0, 0, (i - 1) * 0.1 + 0.06] })); ant.push(xf(cyl(0.007, 0.007, 0.014, 8), { p: [rx - 0.06, sy + 0.028, az] })); }
    add(zg, merge(ant), M.white);
    for (let i = 0; i < 5; i++) ledList.push({ p: [rx + 0.071, sy + 0.02, rz + 0.06 - i * 0.014], kind: i === 0 ? 'power' : 'act', s: 80 + i });
    // lower shelf: archive boxes with hand-labelled fronts
    const [bc, bx] = canvas(768, 160);
    const labels = [['PROMPTS', 'v1 → v37', '#b9a67e'], ['EVALS', 'pass / fail / ???', '#8f8a7c'], ['LOGS 2025', 'do not read', '#a3956f']];
    labels.forEach(([a, b, c], i) => {
      bx.fillStyle = c; bx.fillRect(i * 256, 0, 256, 160);
      for (let k = 0; k < 220; k++) { bx.fillStyle = `rgba(${R() < 0.5 ? 0 : 255},${R() < 0.5 ? 0 : 240},${R() < 0.5 ? 0 : 200},${R() * 0.05})`; bx.fillRect(i * 256 + R() * 256, R() * 160, R.range(8, 60), 1.2); }
      bx.fillStyle = '#efe9da'; bx.fillRect(i * 256 + 44, 46, 168, 70); bx.strokeStyle = 'rgba(0,0,0,0.35)'; bx.lineWidth = 2; bx.strokeRect(i * 256 + 44, 46, 168, 70);
      bx.fillStyle = '#1b1c20'; bx.textAlign = 'center'; bx.textBaseline = 'middle'; bx.font = `38px ${FONT.disp}`; bx.fillText(a, i * 256 + 128, 74);
      bx.font = `13px ${FONT.mono}`; bx.fillStyle = '#4b5160'; bx.fillText(b, i * 256 + 128, 100);
      bx.fillStyle = 'rgba(0,0,0,0.5)'; bx.beginPath(); bx.ellipse(i * 256 + 128, 26, 26, 8, 0, 0, 7); bx.fill();
    });
    const boxMat = new THREE.MeshStandardMaterial({ map: tex(bc, { wrap: false }), roughness: 0.95 });
    const bodiesB = [], fronts = [];
    labels.forEach((_, i) => {
      const bz = cz + 0.2 - i * 0.2 + R.range(-0.006, 0.006), bxp = CX1 - 0.19 + R.range(-0.012, 0.004), ry = R.range(-0.05, 0.05);
      bodiesB.push(xf(rbox(0.3, 0.18, 0.185, 0.006, 2), { p: [bxp, 0.13 + 0.09, bz], r: [0, ry, 0] }));
      const g = new THREE.PlaneGeometry(0.183, 0.176); const uv = g.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setX(k, (i + uv.getX(k)) / 3);
      fronts.push(xf(xf(g, { r: [0, Math.PI / 2, 0], p: [0.1503, 0, 0] }), { p: [bxp, 0.13 + 0.09, bz], r: [0, ry, 0] }));
    });
    add(zg, merge(bodiesB), M.card);
    add(zg, merge(fronts), boxMat, { cast: false });
  }

  // ---------------------------------------------------------------- cable spines from the wall to the console
  {
    const sp = [], ties = [], drops = [];
    for (const z of [ZC - 0.33, ZC + 0.33]) {
      const n = 13;
      for (let i = 0; i < n; i++) sp.push(xf(rbox(0.026, 0.022, 0.05, 0.007, 2), { p: [WALL + 0.03 + Math.sin(i / (n - 1) * Math.PI) * 0.012, PY0 - 0.045 - i * 0.0245, z + Math.sin(i * 0.9) * 0.002], r: [0, 0, Math.sin(i / (n - 1) * Math.PI * 2) * 0.12] }));
      sp.push(xf(rbox(0.05, 0.012, 0.07, 0.004, 1), { p: [WALL + 0.03, CH + 0.006, z] }));
    }
    // a few loose runs that didn't make it into the spine, tied off
    const dr = rng(52);
    for (const z of [ZC - 0.99, ZC + 0.97]) {
      for (let k = 0; k < 2; k++) {
        const zz = z + k * 0.012 - 0.006;
        drops.push(tube([[WALL + 0.02, PY0 + 0.05, zz], [WALL + 0.018, PY0 - 0.1, zz + dr.range(-0.01, 0.01)], [WALL + 0.02, 0.78, zz + dr.range(-0.012, 0.012)], [WALL + 0.016, CH - 0.02, zz]], 0.0032, 6, 20));
      }
      for (const y of [0.9, 0.74]) ties.push(xf(rbox(0.012, 0.008, 0.03, 0.003, 1), { p: [WALL + 0.02, y, z] }));
    }
    add(zg, merge(sp), M.blackMatte, { name: 'aiSpines' });
    add(zg, merge(drops), M.rubber, { cast: false });
    add(zg, merge(ties), M.paint(0xc8ff47, 0.7), { cast: false });
    // wall outlet + the one cord everything depends on
    add(zg, rbox(0.008, 0.115, 0.075, 0.004, 2), M.white, { p: [WALL + 0.004, 0.32, CZ1 + 0.13] });
    add(zg, rbox(0.03, 0.036, 0.036, 0.008, 2), M.black, { p: [WALL + 0.022, 0.335, CZ1 + 0.13] });
    add(zg, tube([[WALL + 0.036, 0.335, CZ1 + 0.13], [WALL + 0.07, 0.2, CZ1 + 0.12], [WALL + 0.08, 0.03, CZ1 + 0.07], [WALL + 0.07, 0.03, CZ1 - 0.02], [WALL + 0.05, 0.14, CZ1 - 0.08]], 0.004, 6, 28), M.rubber, { cast: false });
  }

  // ---------------------------------------------------------------- THE SHELF: five cartridges in a cradle
  {
    const TOP = CH, cx = WALL + 0.25, cz0 = ZC + 0.86, pitch = 0.122;
    const czMid = cz0 - pitch * 2;
    // cradle: base, lip, back rest
    const cr = [];
    cr.push(xf(rbox(0.13, 0.022, pitch * 5 + 0.04, 0.006, 2), { p: [cx - 0.012, TOP + 0.011, czMid] }));
    cr.push(xf(rbox(0.012, 0.016, pitch * 5 + 0.04, 0.004, 2), { p: [cx + 0.046, TOP + 0.029, czMid] }));
    cr.push(xf(rbox(0.012, 0.085, pitch * 5 + 0.04, 0.004, 2), { p: [cx - 0.055, TOP + 0.06, czMid], r: [0, 0, 0.3] }));
    for (let i = 1; i < 5; i++) cr.push(xf(rbox(0.08, 0.012, 0.006, 0.002, 1), { p: [cx + 0.0, TOP + 0.027, cz0 - pitch * i + pitch / 2] }));
    add(zg, boxUV(merge(cr), 0.5), M.oak, { name: 'shelfCradle' });
    // paper label on the lip
    const [lc, lx] = canvas(512, 48);
    const lipMat = new THREE.MeshStandardMaterial({ map: tex(lc, { wrap: false }), roughness: 0.9 });
    const paintLip = () => {
      lx.fillStyle = '#e9e2d0'; lx.fillRect(0, 0, 512, 48); lx.textAlign = 'left'; lx.textBaseline = 'middle';
      lx.fillStyle = '#1b1c20'; lx.font = `30px ${FONT.disp}`; lx.fillText('THE SHELF', 14, 26);
      const wd = lx.measureText('THE SHELF').width;
      lx.font = `13px ${FONT.mono}`; lx.fillStyle = '#4b5160'; lx.fillText('earlier builds · where it started', 14 + wd + 14, 26, 512 - wd - 40);
      lipMat.map.needsUpdate = true;
    };
    paintLip(); ctx.repaintShelfLip = paintLip;
    faceX(0.3, 0.028, lipMat, [cx + 0.0535, TOP + 0.016, czMid + 0.12]);

    // label atlas
    const [ac, ax] = canvas(1280, 200);
    const bands = ['#C8FF47', '#d9a441', '#6EA8FF', '#e07a5f', '#b9b4a6'];
    const paintLabels = () => {
      SHELF.forEach((id, i) => {
        const it = ITEMS[id], x = i * 256;
        ax.fillStyle = '#ece5d4'; ax.fillRect(x, 0, 256, 200);
        ax.fillStyle = bands[i]; ax.fillRect(x, 0, 256, 38);
        ax.fillStyle = '#14151a'; ax.textAlign = 'left'; ax.textBaseline = 'middle'; ax.font = `bold 17px ${FONT.mono}`; ax.fillText(it.kind.toUpperCase(), x + 14, 20);
        ax.textAlign = 'right'; ax.font = `15px ${FONT.mono}`; ax.fillText(`0${i + 1}/05`, x + 244, 20); ax.textAlign = 'left';
        // wrap the title, then pick a size that leaves room for the status line
        const words = it.title.toUpperCase().split(' ');
        const wrap = (px) => { ax.font = `${px}px ${FONT.disp}`; const out = []; let line = ''; for (const w of words) { const tr = line ? `${line} ${w}` : w; if (ax.measureText(tr).width > 228 && line) { out.push(line); line = w; } else line = tr; } out.push(line); return out; };
        let px = 48, lines = wrap(px);
        while (lines.length * px * 0.92 > 108 && px > 26) { px -= 4; lines = wrap(px); }
        ax.fillStyle = '#14151a'; ax.font = `${px}px ${FONT.disp}`;
        lines.forEach((ln, k) => ax.fillText(ln, x + 13, 50 + px * 0.55 + k * px * 0.92));
        ax.strokeStyle = 'rgba(20,21,26,0.3)'; ax.lineWidth = 1.5; ax.beginPath(); ax.moveTo(x + 13, 168); ax.lineTo(x + 243, 168); ax.stroke();
        ax.font = `14px ${FONT.mono}`; ax.fillStyle = '#4b5160'; ax.fillText(it.status.toLowerCase(), x + 14, 184);
      });
    };
    paintLabels();
    const atlas = tex(ac, { wrap: false });
    const labelMat = new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.85 });
    ctx.repaintShelfLabels = () => { paintLabels(); atlas.needsUpdate = true; };
    // one cartridge, built facing +z
    const CWd = 0.104, CHt = 0.132, CTh = 0.026;
    const shell = merge([
      rbox(CWd, CHt, CTh, 0.006, 3),
      ...[-2, -1, 0, 1, 2].map((k) => xf(rbox(0.012, 0.004, CTh + 0.002, 0.0015, 1), { p: [k * 0.016, CHt / 2 - 0.004, 0] })), // grip ridges
      xf(rbox(0.016, 0.01, CTh + 0.0015, 0.002, 1), { p: [-CWd / 2 + 0.016, -CHt / 2 + 0.006, 0] }), // write-protect tab
    ]);
    const colors = [0x2a2c31, 0x3d4436, 0x34404f, 0x55342d, 0xb9b3a4];
    const dark = [], light = [];
    SHELF.forEach((id, i) => {
      const z = cz0 - pitch * i + R.range(-0.004, 0.004);
      const m = M4([cx - 0.012 + R.range(-0.003, 0.003), TOP + 0.022 + CHt / 2 * Math.cos(0.3) + 0.004, z], [-0.3, Math.PI / 2 + R.range(-0.035, 0.035), R.range(-0.012, 0.012)]);
      const g = group(zg, { name: `cart:${id}` }); g.applyMatrix4(m);
      add(g, shell, M.paint(colors[i], 0.62));
      const lg = new THREE.PlaneGeometry(0.088, 0.0688); const uv = lg.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setX(k, (i + uv.getX(k)) / 5);
      add(g, lg, labelMat, { p: [0, 0.023, CTh / 2 + 0.0004], cast: false });
      // tape window with two hubs, four corner screws
      dark.push(at(xf(rbox(0.066, 0.026, 0.002, 0.004, 1), { p: [0, -0.037, CTh / 2] }), m));
      for (const s of [-1, 1]) { light.push(at(xf(cyl(0.0085, 0.0085, 0.002, 12), { p: [s * 0.018, -0.037, CTh / 2 + 0.0008], r: [Math.PI / 2, 0, 0] }), m)); for (let k = 0; k < 6; k++) light.push(at(xf(box(0.0018, 0.004, 0.0022), { p: [s * 0.018 + Math.cos(k / 6 * TAU + i) * 0.0095, -0.037 + Math.sin(k / 6 * TAU + i) * 0.0095, CTh / 2 + 0.0008], r: [0, 0, k / 6 * TAU + i + Math.PI / 2] }), m)); }
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) light.push(at(xf(cyl(0.0026, 0.0026, 0.0015, 8), { p: [sx * (CWd / 2 - 0.008), sy * (CHt / 2 - 0.008) - (sy > 0 ? 0.004 : 0), CTh / 2 + 0.0004], r: [Math.PI / 2, 0, 0] }), m));
      ctx.hit(g, { id: `item:${id}`, label: ITEMS[id].title, cursor: 'pointer' });
      ctx.spot(id, [cx + 0.03, TOP + 0.2, z], { cam: [WALL + 1.02, TOP + 0.42, z + 0.05], look: [cx - 0.02, TOP + 0.085, z] });
    });
    add(zg, merge(dark), M.blackGloss, { cast: false });
    add(zg, merge(light), M.paint(0xd8d3c6, 0.5), { cast: false });
  }

  // ---------------------------------------------------------------- the robot
  {
    const P = new THREE.Vector3(WALL + 0.27, CH, ZC - 0.08);
    const baseYaw = Math.PI / 2 - 0.18;
    const g = group(zg, { p: [P.x, P.y, P.z], r: [0, baseYaw, 0], name: 'robot' });
    const enamel = M.ceramic.clone(); enamel.color.set(0xc9c2b3); enamel.roughness = 0.38; enamel.clearcoat = 0.45; enamel.envMapIntensity = 0.7;
    const dk = M.paint(0x24262b, 0.5, 0.3);
    // tracks
    const tr = [];
    for (const s of [-1, 1]) {
      tr.push(xf(rbox(0.03, 0.036, 0.1, 0.016, 4), { p: [s * 0.046, 0.019, 0] }));
      for (let k = 0; k < 9; k++) tr.push(xf(box(0.032, 0.003, 0.004), { p: [s * 0.046, 0.0375, -0.04 + k * 0.01] }));
    }
    add(g, merge(tr), M.rubber);
    const wh = [];
    for (const s of [-1, 1]) for (const z of [-0.03, 0, 0.03]) wh.push(xf(cyl(0.011, 0.011, 0.004, 12), { p: [s * 0.0625, 0.019, z], r: [0, 0, Math.PI / 2] }));
    wh.push(xf(rbox(0.07, 0.016, 0.07, 0.005, 2), { p: [0, 0.028, 0] }));
    add(g, merge(wh), M.alu);
    // body: a soft egg in cream enamel with a brass belt
    add(g, lathe([[0.0001, 0.03], [0.034, 0.031], [0.052, 0.05], [0.058, 0.085], [0.054, 0.118], [0.04, 0.142], [0.022, 0.152], [0.0001, 0.154]], 36, true, 6), enamel);
    add(g, new THREE.TorusGeometry(0.0565, 0.004, 8, 40), M.brass, { p: [0, 0.066, 0], r: [Math.PI / 2, 0, 0] });
    // chest panel
    add(g, rbox(0.05, 0.036, 0.006, 0.005, 2), dk, { p: [0, 0.102, 0.053], r: [-0.14, 0, 0] });
    add(g, cyl(0.006, 0.006, 0.004, 12), M.brass, { p: [0.014, 0.096, 0.0575], r: [Math.PI / 2 - 0.14, 0, 0], cast: false });
    const chestLeds = [];
    for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.CircleGeometry(0.0034, 10), new THREE.MeshBasicMaterial({ color: lime.clone().multiplyScalar(1.4) })); c.position.set(-0.016 + i * 0.009, 0.109, 0.0575); c.rotation.x = -0.14; g.add(c); chestLeds.push(c); }
    // arms: one resting, one raised in a small hello
    const armG = [];
    armG.push(xf(sphere(0.013, 12, 8), { p: [-0.06, 0.118, 0] })); armG.push(xf(sphere(0.013, 12, 8), { p: [0.06, 0.118, 0] }));
    add(g, merge(armG), M.brass);
    const limb = [];
    limb.push(tube([[-0.066, 0.116, 0.002], [-0.086, 0.09, 0.012], [-0.088, 0.062, 0.03]], 0.0062, 8, 14));
    limb.push(tube([[0.066, 0.12, 0.002], [0.09, 0.132, 0.014], [0.097, 0.165, 0.022]], 0.0062, 8, 14));
    add(g, merge(limb), enamel);
    const claw = [];
    for (const [px, py, pz, rz] of [[-0.088, 0.054, 0.034, 0], [0.098, 0.174, 0.024, Math.PI]]) { claw.push(xf(new THREE.TorusGeometry(0.0095, 0.003, 6, 14, Math.PI * 1.3), { p: [px, py, pz], r: [0, 0, rz + Math.PI * 0.85] })); claw.push(xf(cyl(0.0058, 0.0058, 0.008, 8), { p: [px, py + (rz ? -0.006 : 0.006), pz] })); }
    add(g, merge(claw), dk);
    // neck bellows
    const nk = [xf(cyl(0.011, 0.014, 0.022, 12), { p: [0, 0.163, 0] })];
    for (let i = 0; i < 3; i++) nk.push(xf(new THREE.TorusGeometry(0.0135 - i * 0.001, 0.003, 6, 18), { p: [0, 0.157 + i * 0.0065, 0], r: [Math.PI / 2, 0, 0] }));
    add(g, merge(nk), M.rubber);
    // head
    const head = group(g, { p: [0, 0.176, 0], name: 'robotHead' });
    add(head, rbox(0.104, 0.072, 0.078, 0.027, 5), enamel, { p: [0, 0.036, 0] });
    add(head, rbox(0.084, 0.042, 0.008, 0.014, 3), M.blackGloss, { p: [0, 0.037, 0.0365] });
    const eyeMat = new THREE.MeshBasicMaterial({ color: lime.clone().multiplyScalar(1.5) });
    const eyeG = new THREE.CircleGeometry(0.0105, 20);
    const eyes = [];
    for (const s of [-1, 1]) { const e = new THREE.Mesh(eyeG, eyeMat); e.position.set(s * 0.02, 0.038, 0.0409); head.add(e); eyes.push(e); }
    // ear dials + antenna
    const ears = [];
    for (const s of [-1, 1]) { ears.push(xf(cyl(0.015, 0.017, 0.01, 18), { p: [s * 0.056, 0.036, 0], r: [0, 0, Math.PI / 2] })); ears.push(xf(cyl(0.006, 0.006, 0.008, 10), { p: [s * 0.064, 0.036, 0], r: [0, 0, Math.PI / 2] })); }
    ears.push(xf(cyl(0.0016, 0.0022, 0.05, 6), { p: [0.022, 0.095, -0.008], r: [0, 0, -0.12] }));
    ears.push(xf(cyl(0.006, 0.008, 0.006, 10), { p: [0.019, 0.073, -0.008] }));
    add(head, merge(ears), M.brass);
    const tipMat = new THREE.MeshBasicMaterial({ color: lime.clone().multiplyScalar(2.5) });
    const tip = add(head, sphere(0.0058, 12, 8), tipMat, { p: [0.025, 0.122, -0.008], cast: false });
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: lime, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.scale.setScalar(0.07); halo.position.copy(tip.position); halo.renderOrder = 20; head.add(halo);
    // a tiny brass name tag on the track guard
    add(g, rbox(0.03, 0.008, 0.002, 0.001, 1), M.brass, { p: [0, 0.03, 0.036], cast: false });

    ctx.hit(g, { id: 'egg:robot', label: 'Robot', cursor: 'pointer' });
    ctx.parts.robot = { g, head, eyes, tip: tipMat, halo, excited: -99 };
    const cam = ctx.camera, st = { yaw: 0, pitch: 0 }, tc = new THREE.Color();
    ctx.tick((t, dt) => {
      const Rb = ctx.parts.robot;
      const dx = cam.position.x - P.x, dz = cam.position.z - P.z, dy = cam.position.y - (P.y + 0.21);
      let yaw = Math.atan2(dx, dz) - baseYaw; yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
      const ex = clamp(1 - (t - Rb.excited) / 2.4); // a happy wiggle after a click
      const tgtYaw = clamp(yaw, -1.35, 1.35) + Math.sin(t * 13) * 0.35 * ex;
      const tgtPitch = clamp(-Math.atan2(dy, Math.hypot(dx, dz)) * 0.6, -0.35, 0.3);
      const k = 1 - Math.exp(-dt * 5);
      st.yaw += (tgtYaw - st.yaw) * k; st.pitch += (tgtPitch - st.pitch) * k;
      head.rotation.set(st.pitch, st.yaw, Math.sin(t * 0.7) * 0.05 + Math.sin(t * 16) * 0.08 * ex);
      head.position.y = 0.176 + Math.sin(t * 2.1) * 0.0012 + ex * Math.abs(Math.sin(t * 9)) * 0.008;
      const bl = (t * 0.31 + 0.4) % 1 > 0.965 ? 0.1 : 1;
      eyes[0].scale.set(1, bl * (1 - ex * 0.45), 1); eyes[1].scale.set(1, bl * (1 - ex * 0.45), 1);
      const pulse = 0.55 + 0.45 * Math.sin(t * 3.2);
      tipMat.color.copy(ctx.state.party ? tc.setHSL((t * 0.6) % 1, 1, 0.55) : lime).multiplyScalar(0.8 + 1.1 * pulse);
      halo.material.opacity = 0.15 + 0.3 * pulse;
      for (let i = 0; i < 3; i++) chestLeds[i].material.color.copy(lime).multiplyScalar((Math.floor(t * 3) % 3) === i ? 1.6 : 0.3);
    });
  }

  // ---------------------------------------------------------------- other things on the top
  {
    // stack light: red / amber off, lime on
    const sx = WALL + 0.16, sz = CZ0 + 0.14;
    add(zg, cyl(0.024, 0.027, 0.018, 20), M.black, { p: [sx, CH + 0.009, sz] });
    add(zg, cyl(0.0055, 0.0055, 0.09, 10), M.alu, { p: [sx, CH + 0.06, sz] });
    const lens = (y, c, op) => { const m = M.glass.clone(); m.color.set(c); m.opacity = op; m.side = THREE.FrontSide; return add(zg, cyl(0.02, 0.02, 0.03, 20), m, { p: [sx, y, sz], cast: false, order: 6 }); };
    lens(CH + 0.12 + 0.064, 0x7a1418, 0.75); lens(CH + 0.12 + 0.032, 0x8a5a10, 0.75);
    const onMat = new THREE.MeshBasicMaterial({ color: lime.clone().multiplyScalar(1.25) });
    add(zg, cyl(0.02, 0.02, 0.03, 20), onMat, { p: [sx, CH + 0.12, sz], cast: false });
    const rings = [];
    for (let i = 0; i < 4; i++) rings.push(xf(cyl(0.0215, 0.0215, 0.003, 20), { p: [sx, CH + 0.104 + i * 0.032, sz] }));
    rings.push(xf(lathe([[0.0215, 0], [0.018, 0.008], [0.0001, 0.011]], 20), { p: [sx, CH + 0.2015, sz] }));
    add(zg, merge(rings), M.black);
    const sh = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: lime, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false }));
    sh.scale.setScalar(0.16); sh.position.set(sx + 0.01, CH + 0.12, sz); sh.renderOrder = 20; zg.add(sh);
    ctx.parts.stackLight = { on: onMat, halo: sh };
    ctx.tick((t) => { const b = 0.82 + 0.18 * Math.sin(t * 2.4); onMat.color.copy(lime).multiplyScalar(1.25 * b); sh.material.opacity = 0.3 * b; });

    // flip counter: days since last hallucination
    const [fc, fx] = canvas(384, 168);
    const paintSign = () => {
      fx.fillStyle = '#101114'; fx.fillRect(0, 0, 384, 168);
      fx.fillStyle = '#e9e2d0'; fx.textAlign = 'center'; fx.textBaseline = 'middle'; fx.font = `13px ${FONT.mono}`; fx.fillText('DAYS SINCE LAST', 192, 20); fx.fillText('HALLUCINATION', 192, 38);
      for (let i = 0; i < 3; i++) {
        const x = 78 + i * 80;
        roundRect(fx, x, 54, 68, 88, 8); fx.fillStyle = '#1e2026'; fx.fill();
        fx.fillStyle = '#F0EDE6'; fx.font = `86px ${FONT.disp}`; fx.fillText('0', x + 34, 102);
        fx.fillStyle = '#08090b'; fx.fillRect(x, 97, 68, 2.5);
        fx.fillStyle = '#34373f'; fx.fillRect(x - 3, 90, 5, 16); fx.fillRect(x + 66, 90, 5, 16);
      }
      fx.fillStyle = '#6b7280'; fx.font = `11px ${FONT.mono}`; fx.fillText('(we reset it this morning)', 192, 156);
    };
    paintSign();
    const signTex = tex(fc, { wrap: false });
    ctx.repaintAISign = () => { paintSign(); signTex.needsUpdate = true; };
    const sg = group(zg, { p: [WALL + 0.2, CH, CZ0 + 0.42], r: [0, Math.PI / 2 + 0.16, 0] });
    const body = group(sg, { p: [0, 0.052, 0], r: [-0.22, 0, 0] });
    add(body, rbox(0.2, 0.092, 0.022, 0.006, 2), M.black);
    add(body, new THREE.PlaneGeometry(0.188, 0.082), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.7 }), { p: [0, 0, 0.0113], cast: false });
    add(sg, tube([[-0.07, 0.03, -0.012], [-0.07, 0.002, -0.06], [0.07, 0.002, -0.06], [0.07, 0.03, -0.012]], 0.0025, 6, 24, false, 0.2), M.chrome);

    // a coiled spare patch cable with a tie
    const coil = [];
    for (let i = 0; i <= 120; i++) { const u = i / 120, a = u * TAU * 3.2; coil.push([Math.cos(a) * (0.05 + u * 0.004), 0.004 + u * 0.012 + Math.sin(a * 3) * 0.0008, Math.sin(a) * (0.05 + u * 0.004)]); }
    const cg = group(zg, { p: [WALL + 0.3, CH, ZC - 0.5], r: [0, 0.6, 0] });
    add(cg, tube(coil, 0.0031, 6, 200), M.paint(0xc8ff47, 0.55));
    add(cg, rbox(0.012, 0.02, 0.012, 0.003, 1), M.black, { p: [0.052, 0.01, 0] });
    add(cg, rbox(0.012, 0.008, 0.009, 0.002, 1), M.paint(0xdfe6ea, 0.3), { p: [0.05, 0.004, 0.03], r: [0, 0.5, 0], cast: false });
  }

  // ---------------------------------------------------------------- all the little lights, one draw call
  {
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0022, 0.0034, 0.0034), new THREE.MeshBasicMaterial({ color: 0xffffff }), ledList.length);
    const m4 = new THREE.Matrix4(), c = new THREE.Color();
    ledList.forEach((L, i) => {
      const big = L.kind === 'power' || L.kind === 'gpu' ? 1.5 : 1;
      m4.makeScale(1, big, big); m4.setPosition(L.p[0], L.p[1], L.p[2]); im.setMatrixAt(i, m4); im.setColorAt(i, c.setRGB(0, 0, 0));
    });
    im.castShadow = false; im.receiveShadow = false; im.frustumCulled = false; im.name = 'aiLeds';
    zg.add(im);
    let last = -1;
    ctx.tick((t) => {
      const q = Math.floor(t * 12); if (q === last) return; last = q;
      const party = ctx.state.party;
      for (let i = 0; i < ledList.length; i++) {
        const L = ledList[i], h = hsh(L.s * 3.7 + q * 0.37), slow = hsh(L.s * 1.3 + Math.floor(q / 9));
        let r = 0, g = 0, b = 0;
        switch (L.kind) {
          case 'link': if (slow > 0.22) { r = 0.5; g = 2.2; b = 0.3; } break;
          case 'act': if (slow > 0.22 && h > 0.45) { r = 2.4; g = 1.5; b = 0.2; } break;
          case 'drive': if (h > 0.5) { r = 1.4; g = 2.4; b = 0.5; } else { r = 0.2; g = 0.4; b = 0.08; } break;
          case 'ok': r = 0.3; g = 1.4; b = 0.25; break;
          case 'gpu': { const k = 0.5 + 0.5 * Math.sin(t * 2.2 + L.s); r = 1.6 * k; g = 2.6 * k; b = 0.5 * k; break; }
          case 'power': r = 1.3; g = 1.45; b = 1.6; break;
          case 'status': if (Math.floor(q / 6) % 2) { r = 2.4; g = 1.4; b = 0.2; } break;
          default: r = 0.5; g = 0.5; b = 0.55; // standby
        }
        if (party && L.kind !== 'standby') c.setHSL((L.s * 0.13 + t * 0.5) % 1, 1, 0.55).multiplyScalar(2.2); else c.setRGB(r, g, b);
        im.setColorAt(i, c);
      }
      im.instanceColor.needsUpdate = true;
    });
  }

  // fonts may land after the first paint: redo the static labels once they do
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { try { ctx.repaintMissionPlate(); ctx.repaintShelfLabels(); ctx.repaintAISign(); ctx.repaintShelfLip(); } catch (e) { /* cosmetic */ } });

  // ---------------------------------------------------------------- navigation
  ctx.views.ai = { cam: [-0.62, 1.48, -0.75], look: [WALL, 1.26, -0.75], fov: 42 };
  ctx.anchors.ai = new THREE.Vector3(WALL + 0.2, YC, ZC);
}

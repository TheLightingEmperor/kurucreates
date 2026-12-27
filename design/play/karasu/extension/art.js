// KarasuCam artwork: detailed crows drawn feather by feather in canvas 2D.
// Three views (from below/behind, side profile, head-on), each pre-rendered
// as a 16-frame wing-beat cycle, plus loose feathers, ink puffs and a
// plumage texture used while the body turns into crows.
(() => {
  'use strict';
  const K = (globalThis.Karasu = globalThis.Karasu || {});
  if (K.Art) return;

  const SPR = 256, FRAMES = 16, GLIDE = 4, TAU = Math.PI * 2;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
  const rgb = (r, g, b) => `rgb(${Math.max(0, r) | 0},${Math.max(0, g) | 0},${Math.max(0, b) | 0})`;

  // one feather, quill at the origin, pointing along `ang`
  function feather(g, x, y, ang, len, wid, b = 0) {
    if (len < 0.8) return;
    const w = wid;
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    g.beginPath();
    g.moveTo(0, -w * 0.28);
    g.bezierCurveTo(len * 0.35, -w * 0.62, len * 0.8, -w * 0.52, len, -w * 0.06);
    g.quadraticCurveTo(len * 1.015, w * 0.14, len * 0.9, w * 0.32);
    g.bezierCurveTo(len * 0.62, w * 0.62, len * 0.28, w * 0.55, 0, w * 0.28);
    g.closePath();
    const gr = g.createLinearGradient(0, -w * 0.55, 0, w * 0.55);
    gr.addColorStop(0, rgb(22 + b, 24 + b, 36 + b));
    gr.addColorStop(0.35, rgb(8 + b, 8 + b, 12 + b));
    gr.addColorStop(1, rgb(3 + b, 3 + b, 5 + b));
    g.fillStyle = gr;
    g.fill();
    g.lineWidth = Math.max(0.7, w * 0.07);
    g.strokeStyle = 'rgba(140,150,205,0.2)';
    g.stroke();
    g.beginPath();
    g.moveTo(len * 0.02, 0);
    g.quadraticCurveTo(len * 0.5, -w * 0.08, len * 0.93, -w * 0.04);
    g.lineWidth = Math.max(0.5, w * 0.05);
    g.strokeStyle = 'rgba(125,132,175,0.32)';
    g.stroke();
    g.restore();
  }

  // A wing built from secondaries, a fan of fingered primaries and a covert
  // patch on top. `out` = span direction on screen (its length is the
  // foreshortening), `back` = chord direction on screen. sw = sweep, spread 0..1.
  function wing(g, s, S, S2, out, back, sw, spread, b) {
    const armL = s * 0.2, primL = s * 0.21, secL = s * 0.115;
    const dir = (phi) => [out[0] * Math.cos(phi) + back[0] * Math.sin(phi), out[1] * Math.cos(phi) + back[1] * Math.sin(phi)];
    const ang = (v) => Math.atan2(v[1], v[0]);
    const mag = (v) => Math.hypot(v[0], v[1]);
    const d = dir(sw);
    const Wr = [S[0] + d[0] * armL, S[1] + d[1] * armL];

    // secondaries along the trailing edge
    const NS = 10, bases = [];
    for (let j = 0; j < NS; j++) {
      const f = (j + 0.5) / NS;
      const bx = S2[0] + (Wr[0] - S2[0]) * f, by = S2[1] + (Wr[1] - S2[1]) * f;
      const dv = dir(sw + 1.5 - 0.45 * f);
      const L = secL * (0.92 + 0.2 * f) * (0.94 + 0.12 * Math.sin(j * 2.3));
      feather(g, bx, by, ang(dv), L * mag(dv), s * 0.052, b);
      bases.push([bx + dv[0] * L * 0.42, by + dv[1] * L * 0.42]);
    }
    // primaries: the splayed "fingers" of a crow's wingtip
    const NP = 7;
    for (let i = NP - 1; i >= 0; i--) {
      const k = i / (NP - 1);                      // 0 = outermost
      const dv = dir(sw + 0.02 + k * (0.3 + 0.75 * spread));
      const L = primL * (1 - 0.3 * k) * (i === 0 ? 0.9 : 1);
      const bx = Wr[0] - d[0] * armL * 0.18 * k, by = Wr[1] - d[1] * armL * 0.18 * k;
      feather(g, bx, by, ang(dv), L * mag(dv), s * (0.036 + 0.008 * k), b);
    }
    // coverts: the smooth upper part of the wing
    const front = [-back[0] * s * 0.035, -back[1] * s * 0.035];
    g.beginPath();
    g.moveTo(S[0], S[1]);
    g.quadraticCurveTo(S[0] + d[0] * armL * 0.55 + front[0], S[1] + d[1] * armL * 0.55 + front[1], Wr[0], Wr[1]);
    const tipDir = dir(sw + 0.4);
    g.lineTo(Wr[0] + tipDir[0] * primL * 0.28, Wr[1] + tipDir[1] * primL * 0.28);
    for (let j = NS - 1; j >= 0; j--) g.lineTo(bases[j][0], bases[j][1]);
    g.lineTo(S2[0], S2[1]);
    g.closePath();
    const gr = g.createLinearGradient(S[0], S[1], Wr[0] + 0.01, Wr[1] + 0.01);
    gr.addColorStop(0, rgb(20 + b, 21 + b, 33 + b));
    gr.addColorStop(0.5, rgb(8 + b, 8 + b, 12 + b));
    gr.addColorStop(1, rgb(5 + b, 5 + b, 7 + b));
    g.fillStyle = gr;
    g.fill();
    g.lineWidth = Math.max(0.6, s * 0.004);
    g.strokeStyle = 'rgba(140,150,200,0.22)';
    g.stroke();
    // two rows of small covert feathers
    for (let r = 0; r < 2; r++) {
      for (let j = 0; j < 7; j++) {
        const f = (j + 0.5) / 7;
        const px = S[0] + (Wr[0] - S[0]) * f + back[0] * s * (0.02 + r * 0.035);
        const py = S[1] + (Wr[1] - S[1]) * f + back[1] * s * (0.02 + r * 0.035);
        const dv = dir(sw + 1.3 - 0.3 * f);
        feather(g, px, py, ang(dv), s * (0.06 - r * 0.012) * mag(dv), s * 0.032, b + 5 - r * 3);
      }
    }
    // iridescent sheen across the shoulder
    g.save();
    g.globalCompositeOperation = 'lighter';
    const sh = g.createRadialGradient(S[0] + d[0] * armL * 0.4, S[1] + d[1] * armL * 0.4, 0, S[0] + d[0] * armL * 0.4, S[1] + d[1] * armL * 0.4, s * 0.12);
    sh.addColorStop(0, 'rgba(55,50,115,0.13)');
    sh.addColorStop(1, 'rgba(60,55,120,0)');
    g.fillStyle = sh;
    g.fillRect(-s, -s, 2 * s, 2 * s);
    g.restore();
  }

  // soft overlapping feather edges on the body (staggered arcs, low contrast)
  function scales(g, cx, cy, rx, ry, size, rows, ang) {
    g.save();
    g.beginPath();
    g.ellipse(cx, cy, rx, ry, 0, 0, TAU);
    g.clip();
    g.lineWidth = Math.max(0.6, size * 0.06);
    const ca = Math.cos(ang), sa = Math.sin(ang);
    for (let r = 0; r < rows * 2; r++) {
      const y = cy - ry + (r / (rows * 2 - 1)) * ry * 2;
      for (let x = cx - rx + ((r % 2) * size * 0.45); x < cx + rx; x += size * 0.9) {
        g.strokeStyle = `rgba(125,135,185,${0.08 + ((x * 7 + r * 13) % 10) * 0.012})`;
        g.beginPath();
        g.arc(x, y, size * 0.45, ang - 1.1, ang + 1.1);
        g.stroke();
      }
    }
    g.restore();
    void ca; void sa;
  }

  function eye(g, x, y, r) {
    g.fillStyle = '#020203';
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(90,95,120,0.6)';
    g.lineWidth = Math.max(0.6, r * 0.25);
    g.stroke();
    g.fillStyle = 'rgba(235,240,255,0.95)';
    g.beginPath(); g.arc(x + r * 0.3, y - r * 0.35, r * 0.32, 0, TAU); g.fill();
  }

  function bristles(g, x, y, len, ang, n) {
    g.strokeStyle = 'rgba(40,42,55,0.9)';
    g.lineWidth = 1;
    for (let i = 0; i < n; i++) {
      const a = ang + (i - n / 2) * 0.12;
      g.beginPath();
      g.moveTo(x, y + (i - n / 2) * 1.2);
      g.lineTo(x + Math.cos(a) * len, y + (i - n / 2) * 1.2 + Math.sin(a) * len);
      g.stroke();
    }
  }

  // flap pose for frame f: wing angle (up +), how folded it is (upstroke)
  function pose(f) {
    const ph = (f / FRAMES) * TAU;
    const th = 0.2 + 1.0 * Math.cos(ph);
    const fold = clamp01(-Math.sin(ph)) * 0.85;
    return { th, fold, sw: 0.1 + 0.6 * fold, spread: 1 - fold };
  }

  // ---- view 1: from below / behind, head toward +x, wings spread on +-y
  function drawTop(g, s, f) {
    const { th, sw, spread } = pose(f);
    const proj = Math.max(0.18, Math.cos(th));
    for (let i = -5; i <= 5; i++) {
      const len = s * (0.2 - Math.abs(i) * 0.009);
      feather(g, -s * 0.11, i * s * 0.004, Math.PI + i * 0.06, len, s * 0.048, 2 - Math.abs(i) * 0.4);
    }
    for (const side of [-1, 1]) {
      wing(g, s, [s * 0.06, side * s * 0.03], [-s * 0.06, side * s * 0.03], [0, side * proj], [-1, 0], sw, spread, 0);
    }
    const gr = g.createRadialGradient(s * 0.03, -s * 0.02, s * 0.01, 0, 0, s * 0.2);
    gr.addColorStop(0, '#1c1e2c'); gr.addColorStop(0.5, '#0a0a0f'); gr.addColorStop(1, '#040406');
    g.fillStyle = gr;
    g.beginPath(); g.ellipse(s * 0.02, 0, s * 0.17, s * 0.064, 0, 0, TAU); g.fill();
    scales(g, s * 0.03, 0, s * 0.13, s * 0.05, s * 0.045, 3, Math.PI, 4);
    // tucked feet
    g.strokeStyle = '#141418'; g.lineWidth = s * 0.008; g.lineCap = 'round';
    for (const side of [-1, 1]) {
      g.beginPath(); g.moveTo(-s * 0.06, side * s * 0.022); g.lineTo(-s * 0.13, side * s * 0.026);
      g.moveTo(-s * 0.13, side * s * 0.026); g.lineTo(-s * 0.15, side * s * 0.04);
      g.moveTo(-s * 0.13, side * s * 0.026); g.lineTo(-s * 0.155, side * s * 0.02); g.stroke();
    }
    // head and heavy beak
    const hg = g.createRadialGradient(s * 0.2, -s * 0.02, 0, s * 0.19, 0, s * 0.06);
    hg.addColorStop(0, '#1f2132'); hg.addColorStop(1, '#050507');
    g.fillStyle = hg;
    g.beginPath(); g.arc(s * 0.19, 0, s * 0.055, 0, TAU); g.fill();
    scales(g, s * 0.17, 0, s * 0.04, s * 0.04, s * 0.025, 2, Math.PI, 6);
    g.fillStyle = '#0b0b0e';
    g.beginPath(); g.moveTo(s * 0.225, -s * 0.024); g.lineTo(s * 0.335, 0); g.lineTo(s * 0.225, s * 0.024); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(150,155,185,0.45)'; g.lineWidth = s * 0.004;
    g.beginPath(); g.moveTo(s * 0.23, 0); g.lineTo(s * 0.325, 0); g.stroke();
    bristles(g, s * 0.225, 0, s * 0.03, 0, 5);
    eye(g, s * 0.205, -s * 0.042, s * 0.009);
    eye(g, s * 0.205, s * 0.042, s * 0.009);
  }

  // ---- view 2: side profile, facing +x
  function drawSide(g, s, f) {
    const { th, sw, spread } = pose(f);
    const out = [0, -Math.sin(th)];
    // far wing (slightly offset and darker)
    wing(g, s, [s * 0.085, -s * 0.06], [-s * 0.045, -s * 0.055], out, [-1, 0.08], sw, spread, -5);
    // tail
    for (let i = 0; i < 5; i++) feather(g, -s * 0.13, -s * 0.01 + i * s * 0.004, Math.PI - 0.12 + i * 0.05, s * (0.21 - i * 0.008), s * 0.05, 2 - i);
    // body
    const gr = g.createLinearGradient(0, -s * 0.08, 0, s * 0.08);
    gr.addColorStop(0, '#1e2030'); gr.addColorStop(0.4, '#0a0a0f'); gr.addColorStop(1, '#030304');
    g.fillStyle = gr;
    g.beginPath(); g.ellipse(0, 0, s * 0.18, s * 0.072, -0.08, 0, TAU); g.fill();
    scales(g, s * 0.03, s * 0.01, s * 0.14, s * 0.055, s * 0.042, 4, Math.PI - 0.15, 3);
    // tucked legs
    g.strokeStyle = '#141418'; g.lineWidth = s * 0.009; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-s * 0.02, s * 0.06); g.lineTo(-s * 0.08, s * 0.075); g.lineTo(-s * 0.1, s * 0.085);
    g.moveTo(-s * 0.08, s * 0.075); g.lineTo(-s * 0.105, s * 0.07); g.stroke();
    // head
    const hx = s * 0.185, hy = -s * 0.04;
    const hg = g.createRadialGradient(hx - s * 0.01, hy - s * 0.025, 0, hx, hy, s * 0.065);
    hg.addColorStop(0, '#24273a'); hg.addColorStop(0.6, '#0a0a0e'); hg.addColorStop(1, '#040405');
    g.fillStyle = hg;
    g.beginPath(); g.arc(hx, hy, s * 0.06, 0, TAU); g.fill();
    // shaggy throat hackles
    g.fillStyle = '#0c0c11';
    g.beginPath(); g.moveTo(hx - s * 0.05, hy + s * 0.02);
    for (let i = 0; i <= 6; i++) {
      const x = hx - s * 0.05 + i * s * 0.014;
      g.lineTo(x, hy + s * (0.06 + (i % 2 ? 0.022 : 0.006)));
    }
    g.lineTo(hx + s * 0.04, hy + s * 0.02); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(130,140,185,0.25)'; g.lineWidth = 1; g.stroke();
    // beak: heavy, slightly hooked
    const bx = hx + s * 0.045;
    const bg = g.createLinearGradient(0, hy - s * 0.03, 0, hy + s * 0.02);
    bg.addColorStop(0, '#2a2b33'); bg.addColorStop(1, '#070708');
    g.fillStyle = bg;
    g.beginPath(); g.moveTo(bx, hy - s * 0.03);
    g.quadraticCurveTo(bx + s * 0.08, hy - s * 0.03, bx + s * 0.115, hy + s * 0.008);
    g.quadraticCurveTo(bx + s * 0.07, hy + s * 0.008, bx + s * 0.005, hy + s * 0.012);
    g.closePath(); g.fill();
    g.beginPath(); g.moveTo(bx + s * 0.005, hy + s * 0.012);
    g.quadraticCurveTo(bx + s * 0.06, hy + s * 0.012, bx + s * 0.1, hy + s * 0.012);
    g.quadraticCurveTo(bx + s * 0.06, hy + s * 0.03, bx, hy + s * 0.022); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(160,165,195,0.45)'; g.lineWidth = s * 0.004;
    g.beginPath(); g.moveTo(bx + s * 0.01, hy - s * 0.022); g.quadraticCurveTo(bx + s * 0.07, hy - s * 0.024, bx + s * 0.105, hy + s * 0.004); g.stroke();
    bristles(g, bx - s * 0.005, hy - s * 0.012, s * 0.035, -0.1, 6);
    eye(g, hx + s * 0.018, hy - s * 0.012, s * 0.012);
    // near wing
    wing(g, s, [s * 0.06, -s * 0.045], [-s * 0.07, -s * 0.04], out, [-1, 0.08], sw, spread, 2);
  }

  // ---- view 3: head-on, flying at the camera
  function drawFront(g, s, f) {
    const { th, sw, spread } = pose(f);
    for (let i = -4; i <= 4; i++) feather(g, i * s * 0.006, s * 0.08, Math.PI / 2 + i * 0.07, s * 0.12, s * 0.05, -2);
    for (const side of [-1, 1]) {
      const out = [side * Math.cos(th), -Math.sin(th)];
      wing(g, s, [side * s * 0.05, -s * 0.03], [side * s * 0.045, s * 0.05], out, [0, 0.8], sw * 0.6, spread, 0);
    }
    const gr = g.createRadialGradient(-s * 0.02, 0, 0, 0, s * 0.04, s * 0.11);
    gr.addColorStop(0, '#1c1e2c'); gr.addColorStop(1, '#040406');
    g.fillStyle = gr;
    g.beginPath(); g.ellipse(0, s * 0.04, s * 0.085, s * 0.1, 0, 0, TAU); g.fill();
    scales(g, 0, s * 0.05, s * 0.07, s * 0.08, s * 0.04, 4, Math.PI / 2, 3);
    const hg = g.createRadialGradient(-s * 0.02, -s * 0.08, 0, 0, -s * 0.05, s * 0.075);
    hg.addColorStop(0, '#26293c'); hg.addColorStop(0.6, '#0a0a0e'); hg.addColorStop(1, '#040405');
    g.fillStyle = hg;
    g.beginPath(); g.arc(0, -s * 0.05, s * 0.07, 0, TAU); g.fill();
    scales(g, 0, -s * 0.04, s * 0.05, s * 0.05, s * 0.026, 3, Math.PI / 2, 6);
    // beak pointing at us
    const bg = g.createLinearGradient(-s * 0.03, 0, s * 0.03, 0);
    bg.addColorStop(0, '#0a0a0c'); bg.addColorStop(0.5, '#34353f'); bg.addColorStop(1, '#070708');
    g.fillStyle = bg;
    g.beginPath(); g.moveTo(-s * 0.03, -s * 0.05); g.lineTo(s * 0.03, -s * 0.05); g.lineTo(0, s * 0.005); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(170,175,205,0.5)'; g.lineWidth = s * 0.004;
    g.beginPath(); g.moveTo(0, -s * 0.05); g.lineTo(0, -s * 0.002); g.stroke();
    bristles(g, -s * 0.025, -s * 0.055, s * 0.025, -2.4, 4);
    bristles(g, s * 0.025, -s * 0.055, s * 0.025, -0.7, 4);
    eye(g, -s * 0.042, -s * 0.07, s * 0.013);
    eye(g, s * 0.042, -s * 0.07, s * 0.013);
  }

  function looseFeather(seed) {
    const c = mk(128, 128), g = c.getContext('2d');
    g.translate(64, 64);
    const L = 110, W = 26 + seed * 6;
    g.beginPath();
    g.moveTo(-L / 2, 0);
    g.bezierCurveTo(-L * 0.2, -W * 0.7, L * 0.25, -W * 0.6, L / 2, -2);
    g.bezierCurveTo(L * 0.25, W * 0.45, -L * 0.2, W * 0.5, -L / 2 + 8, 1);
    g.closePath();
    const gr = g.createLinearGradient(0, -W / 2, 0, W / 2);
    gr.addColorStop(0, '#2c2f42'); gr.addColorStop(0.5, '#101016'); gr.addColorStop(1, '#070709');
    g.fillStyle = gr; g.fill();
    // barbs
    g.save(); g.clip();
    g.strokeStyle = 'rgba(150,158,200,0.2)'; g.lineWidth = 1;
    for (let x = -L / 2 + 10; x < L / 2; x += 3) {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 9, -W * 0.6); g.moveTo(x, 0); g.lineTo(x + 8, W * 0.55); g.stroke();
    }
    // splits in the vane
    g.globalCompositeOperation = 'destination-out';
    g.lineWidth = 2.2;
    [[-8, -1], [14, -1], [4, 1], [26, 1]].slice(0, 2 + seed).forEach(([x, sgn]) => {
      g.beginPath(); g.moveTo(x, sgn * 2); g.lineTo(x + 12, sgn * W * 0.7); g.stroke();
    });
    g.restore();
    // shaft
    g.strokeStyle = 'rgba(150,155,185,0.7)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(-L / 2 - 6, 1); g.quadraticCurveTo(0, -2, L / 2, -2); g.stroke();
    return c;
  }

  function puff() {
    const c = mk(128, 128), g = c.getContext('2d');
    for (let i = 0; i < 7; i++) {
      const x = 64 + Math.cos(i * 2.4) * 18, y = 64 + Math.sin(i * 2.4) * 14, r = 28 + (i % 3) * 8;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(8,8,13,0.35)');
      gr.addColorStop(1, 'rgba(8,8,13,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 128, 128);
    }
    return c;
  }

  // fine black plumage: what the body turns into just before it bursts
  K.plumage = (W, H) => {
    const c = mk(W, H), g = c.getContext('2d');
    g.fillStyle = '#07070a';
    g.fillRect(0, 0, W, H);
    const fs = Math.max(9, W / 80);
    let row = 0;
    for (let y = -fs; y < H + fs; y += fs * 0.5, row++) {
      for (let x = (row % 2) * fs * 0.35 - fs; x < W + fs; x += fs * 0.7) {
        const b = (Math.random() * 10) | 0;
        g.beginPath();
        g.moveTo(x - fs * 0.45, y);
        g.quadraticCurveTo(x, y + fs * 1.15, x + fs * 0.45, y);
        g.fillStyle = rgb(9 + b, 9 + b, 14 + b);
        g.fill();
        g.strokeStyle = `rgba(120,130,185,${0.12 + Math.random() * 0.14})`;
        g.lineWidth = 1;
        g.stroke();
      }
    }
    // patches of blue-purple sheen
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 40; i++) {
      const x = Math.random() * W, y = Math.random() * H, r = fs * (3 + Math.random() * 6);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${40 + Math.random() * 30 | 0},40,${90 + Math.random() * 40 | 0},0.18)`);
      gr.addColorStop(1, 'rgba(40,40,90,0)');
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    return c;
  };

  function sheet(draw, scale) {
    const out = [];
    for (let f = 0; f < FRAMES; f++) {
      const c = mk(SPR, SPR), g = c.getContext('2d');
      g.translate(SPR / 2, SPR / 2);
      g.lineJoin = 'round';
      draw(g, SPR * scale, f);
      out.push(c);
    }
    return out;
  }

  const Art = { SPR, FRAMES, GLIDE, ready: false };
  Art.build = () => {
    if (Art.ready) return Art;
    // each view at 256, 128 and 64 px, shrunk in high quality, so small
    // crows stay sharp instead of shimmering
    const mips = (frames) => {
      const lv = [frames];
      for (let size = SPR / 2; size >= 64; size /= 2) {
        lv.push(lv[lv.length - 1].map((src) => {
          const c = mk(size, size), g = c.getContext('2d');
          g.imageSmoothingQuality = 'high';
          g.drawImage(src, 0, 0, size, size);
          return c;
        }));
      }
      return lv;
    };
    Art.top = mips(sheet(drawTop, 1.05));
    Art.side = mips(sheet(drawSide, 0.98));
    Art.front = mips(sheet(drawFront, 0.85));
    Art.feathers = [looseFeather(0), looseFeather(1), looseFeather(2)];
    Art.puff = puff();
    Art.ready = true;
    return Art;
  };
  K.Art = Art;
})();

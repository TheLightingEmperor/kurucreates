// tex.js — every surface in the room is painted here, in code, at load.
import * as THREE from 'three';
import { rng, clamp, lerp } from './kit.js';

// big painted surfaces (floor, brick, wood, rug) are made at a fraction of their size on phones
let TS = 1;
export function setTexScale(k) { TS = k; }
export const texSize = (n) => Math.max(256, Math.round(n * TS));
export function canvas(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })];
}

export function tex(c, { srgb = true, repeat = null, aniso = 8, wrap = true, mip = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (wrap) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = aniso;
  if (!mip) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
  return t;
}

// ---------- tileable value noise ----------
const N = 256;
function grid(seed) { const r = rng(seed), g = new Float32Array(N * N); for (let i = 0; i < g.length; i++) g[i] = r(); return g; }
const G = [grid(11), grid(23), grid(37)];
function vnoise(x, y, per, gi = 0) { // x,y in lattice units, wraps every `per`
  const g = G[gi];
  let xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const w = (v) => ((v % per) + per) % per;
  const x0 = w(xi), x1 = w(xi + 1), y0 = w(yi), y1 = w(yi + 1);
  const a = g[(y0 % N) * N + (x0 % N)], b = g[(y0 % N) * N + (x1 % N)], c = g[(y1 % N) * N + (x0 % N)], d = g[(y1 % N) * N + (x1 % N)];
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
// u,v in [0,1); freq = lattice cells across the tile
export function fbm(u, v, freq = 4, oct = 4, gi = 0, gain = 0.5) {
  let s = 0, a = 0.5, f = freq, n = 0;
  for (let o = 0; o < oct; o++) { s += a * vnoise(u * f, v * f, f, gi); n += a; a *= gain; f *= 2; }
  return s / n;
}

// fill a canvas with greyscale from a function of (u, v)
export function paint(ctx, w, h, fn) {
  const im = ctx.createImageData(w, h), d = im.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = fn(x / w, y / h, x, y), o = (y * w + x) * 4;
    if (typeof v === 'number') { const b = clamp(v) * 255; d[o] = d[o + 1] = d[o + 2] = b; d[o + 3] = 255; } else { d[o] = v[0]; d[o + 1] = v[1]; d[o + 2] = v[2]; d[o + 3] = v[3] === undefined ? 255 : v[3]; }
  }
  ctx.putImageData(im, 0, 0);
}

// height canvas (red channel) -> tangent-space normal map canvas
export function normalFromHeight(hc, strength = 2, shrink = 1) {
  if (shrink > 1) { const [sc, sx] = canvas(Math.round(hc.width / shrink), Math.round(hc.height / shrink)); sx.drawImage(hc, 0, 0, sc.width, sc.height); hc = sc; strength /= shrink; }
  const w = hc.width, h = hc.height;
  const src = hc.getContext('2d').getImageData(0, 0, w, h).data;
  const [c, x] = canvas(w, h);
  const im = x.createImageData(w, h), d = im.data;
  const H = (i, j) => src[((((j % h) + h) % h) * w + (((i % w) + w) % w)) * 4];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const dx = (H(i + 1, j) - H(i - 1, j)) * strength / 255;
    const dy = (H(i, j + 1) - H(i, j - 1)) * strength / 255;
    const l = 1 / Math.hypot(dx, dy, 1), o = (j * w + i) * 4;
    d[o] = (-dx * l * 0.5 + 0.5) * 255; d[o + 1] = (dy * l * 0.5 + 0.5) * 255; d[o + 2] = (l * 0.5 + 0.5) * 255; d[o + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  return c;
}

const rgb = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// ---------- wood ----------
// draws grain along X inside a rect; used for planks, desk tops, shelves
function grain(x, hx, x0, y0, w, h, base, dark, r, { rings = 0.5, knot = 0.25 } = {}) {
  x.save(); hx.save();
  x.beginPath(); x.rect(x0, y0, w, h); x.clip();
  hx.beginPath(); hx.rect(x0, y0, w, h); hx.clip();
  const tone = r.range(-0.1, 0.12);
  const b = mix3(base, tone > 0 ? [255, 235, 200] : dark, Math.abs(tone));
  x.fillStyle = rgb(b); x.fillRect(x0, y0, w, h);
  hx.fillStyle = `rgb(${150 + r.range(-10, 10)},0,0)`; hx.fillRect(x0, y0, w, h);
  // broad cathedral bands
  const bands = 3 + Math.floor(r() * 4);
  for (let i = 0; i < bands; i++) {
    const yy = y0 + r() * h, amp = r.range(2, h * 0.25), ph = r() * 6, fq = r.range(0.4, 1.4) * Math.PI / w;
    x.beginPath();
    for (let s = 0; s <= 24; s++) { const px = x0 + (s / 24) * w, py = yy + Math.sin(px * fq + ph) * amp; s ? x.lineTo(px, py) : x.moveTo(px, py); }
    x.strokeStyle = `rgba(${dark[0]},${dark[1]},${dark[2]},${r.range(0.05, 0.14) * rings * 2})`;
    x.lineWidth = r.range(3, h * 0.2); x.stroke();
  }
  // fine fibres
  const fibres = Math.floor(h * 1.6);
  for (let i = 0; i < fibres; i++) {
    const yy = y0 + r() * h, len = r.range(w * 0.15, w * 0.9), xs = x0 + r() * w - len * 0.3;
    const drift = r.range(-1.5, 1.5);
    const lightS = r() < 0.35;
    x.beginPath(); x.moveTo(xs, yy); x.bezierCurveTo(xs + len * 0.3, yy + drift, xs + len * 0.6, yy - drift, xs + len, yy + drift * 0.5);
    x.strokeStyle = lightS ? `rgba(255,236,205,${r.range(0.03, 0.09)})` : `rgba(${dark[0]},${dark[1]},${dark[2]},${r.range(0.05, 0.22)})`;
    x.lineWidth = r.range(0.5, 1.6); x.stroke();
    if (!lightS && r() < 0.5) { hx.beginPath(); hx.moveTo(xs, yy); hx.lineTo(xs + len, yy + drift * 0.5); hx.strokeStyle = `rgba(90,0,0,${r.range(0.1, 0.35)})`; hx.lineWidth = 1; hx.stroke(); }
  }
  if (r() < knot) {
    const kx = x0 + r.range(0.15, 0.85) * w, ky = y0 + r.range(0.25, 0.75) * h, kr = r.range(h * 0.08, h * 0.2);
    for (let q = 5; q > 0; q--) {
      x.beginPath(); x.ellipse(kx, ky, kr * q * 0.9, kr * q * 0.45, 0, 0, 7);
      x.strokeStyle = `rgba(${dark[0] * 0.7},${dark[1] * 0.7},${dark[2] * 0.7},${0.10 + 0.05 * (5 - q)})`; x.lineWidth = 1.2; x.stroke();
    }
    x.beginPath(); x.ellipse(kx, ky, kr * 0.9, kr * 0.5, 0, 0, 7); x.fillStyle = `rgba(${dark[0] * 0.5},${dark[1] * 0.45},${dark[2] * 0.4},0.3)`; x.fill();
    hx.beginPath(); hx.ellipse(kx, ky, kr * 0.9, kr * 0.5, 0, 0, 7); hx.fillStyle = 'rgba(70,0,0,0.25)'; hx.fill();
  }
  x.restore(); hx.restore();
}

// plank floor: returns {map, normalMap, roughnessMap}; one tile = `metres` square
export function plankFloor({ size = 2048, metres = 4, plankW = 0.13, base = [150, 104, 64], dark = [78, 48, 26], seed = 5 } = {}) {
  size = texSize(size);
  const r = rng(seed);
  const [c, x] = canvas(size, size), [hc, hx] = canvas(size, size), [rc, rx] = canvas(size, size);
  const rows = Math.round(metres / plankW), rh = size / rows;
  x.fillStyle = '#1a0f08'; x.fillRect(0, 0, size, size);
  hx.fillStyle = 'rgb(40,0,0)'; hx.fillRect(0, 0, size, size);
  rx.fillStyle = 'rgb(150,150,150)'; rx.fillRect(0, 0, size, size);
  for (let j = 0; j < rows; j++) {
    let px = -r() * size * 0.4;
    while (px < size) {
      const len = r.range(0.9, 2.2) / metres * size;
      const gap = 1.6;
      for (const ox of [0, size]) { // wrap
        const x0 = px + ox - (px + len > size ? size : 0);
        if (ox === size && px + len <= size) continue;
        const r2 = rng(Math.floor(j * 977 + px * 13 + 7));
        grain(x, hx, x0 + gap, j * rh + gap, len - gap * 2, rh - gap * 2, base, dark, r2);
        rx.fillStyle = `rgb(${120 + r2() * 60 | 0},0,0)`; rx.globalAlpha = 0.6; rx.fillRect(x0 + gap, j * rh + gap, len - gap * 2, rh - gap * 2); rx.globalAlpha = 1;
      }
      px += len;
    }
  }
  // wear: soft lighter traffic patches + scratches
  for (let i = 0; i < 40; i++) {
    const g = x.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, 'rgba(255,240,215,0.05)'); g.addColorStop(1, 'rgba(255,240,215,0)');
    x.save(); x.translate(r() * size, r() * size); x.scale(r.range(80, 320), r.range(60, 200)); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore();
  }
  for (let i = 0; i < 160; i++) {
    const sx = r() * size, sy = r() * size, a = r() * 6.3, l = r.range(10, 90);
    x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + Math.cos(a) * l, sy + Math.sin(a) * l);
    x.strokeStyle = `rgba(255,245,225,${r.range(0.03, 0.09)})`; x.lineWidth = 0.7; x.stroke();
    rx.beginPath(); rx.moveTo(sx, sy); rx.lineTo(sx + Math.cos(a) * l, sy + Math.sin(a) * l); rx.strokeStyle = 'rgba(210,0,0,0.5)'; rx.lineWidth = 1; rx.stroke();
  }
  const o = { aniso: 16 };
  const [rs, rsx] = canvas(size / 2, size / 2); rsx.drawImage(rc, 0, 0, size / 2, size / 2);
  return { map: tex(c, o), normalMap: tex(normalFromHeight(hc, 4.4, 2), { ...o, srgb: false }), roughnessMap: tex(grey(rs), { ...o, srgb: false }) };
}

function grey(c) { // copy red to all channels so roughness (G) reads it
  const x = c.getContext('2d'), im = x.getImageData(0, 0, c.width, c.height), d = im.data;
  for (let i = 0; i < d.length; i += 4) { d[i + 1] = d[i]; d[i + 2] = d[i]; }
  x.putImageData(im, 0, 0); return c;
}

// single slab of wood (desk tops, shelves, furniture)
export function woodSlab({ size = 1024, base = [92, 58, 36], dark = [40, 22, 12], seed = 9, boards = 3 } = {}) {
  size = texSize(size);
  const r = rng(seed);
  const [c, x] = canvas(size, size), [hc, hx] = canvas(size, size);
  const bh = size / boards;
  for (let j = 0; j < boards; j++) grain(x, hx, 0, j * bh, size, bh, base, dark, rng(seed * 31 + j), { rings: 0.9, knot: 0.5 });
  for (let j = 1; j < boards; j++) { x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, j * bh - 0.5, size, 1); }
  return { map: tex(c), normalMap: tex(normalFromHeight(hc, 1.2), { srgb: false }) };
}

// a tiling speckle, stamped with the canvas API (much cheaper than per-pixel noise)
let _spk = null;
function speckle(x, w, h, alpha, scale = 1, mode = 'source-over') {
  if (!_spk) { const [c, g] = canvas(256, 256); const im = g.createImageData(256, 256), d = im.data, r = rng(4242); for (let i = 0; i < d.length; i += 4) { const v = r() * 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; } g.putImageData(im, 0, 0); _spk = c; }
  x.save(); x.globalAlpha = alpha; x.globalCompositeOperation = mode; x.scale(scale, scale); x.fillStyle = x.createPattern(_spk, 'repeat'); x.fillRect(0, 0, w / scale, h / scale); x.restore();
}

// ---------- brick ----------
export function brick({ size = 1024, rows = 28, cols = 9, paint: pc = [38, 46, 58], seed = 3 } = {}) {
  size = texSize(size);
  const r = rng(seed);
  const [c, x] = canvas(size, size), [hc, hx] = canvas(size, size), [rc, rx] = canvas(size, size);
  const bw = size / cols, bh = size / rows, m = Math.max(2, bh * 0.14);
  // mortar
  x.fillStyle = rgb([pc[0] * 0.55 + 6, pc[1] * 0.55 + 6, pc[2] * 0.55 + 6]); x.fillRect(0, 0, size, size); speckle(x, size, size, 0.1, 2);
  hx.fillStyle = 'rgb(62,0,0)'; hx.fillRect(0, 0, size, size); speckle(hx, size, size, 0.12, 2);
  rx.fillStyle = 'rgb(235,235,235)'; rx.fillRect(0, 0, size, size);
  for (let j = 0; j < rows; j++) for (let i = -1; i < cols + 1; i++) {
    const off = (j % 2) * 0.5 * bw;
    const x0 = i * bw + off + m / 2 + r.range(-0.6, 0.6), y0 = j * bh + m / 2 + r.range(-0.5, 0.5), w = bw - m + r.range(-1, 1), h = bh - m;
    const t = r.range(-0.12, 0.12);
    const col = mix3(pc, t > 0 ? [255, 255, 255] : [0, 0, 0], Math.abs(t));
    for (const ox of [0, -size, size]) {
      if (x0 + ox > size || x0 + ox + w < 0) continue;
      const X = x0 + ox;
      x.fillStyle = rgb(col); roundRect(x, X, y0, w, h, 2.5); x.fill();
      // face height: raised, slightly crowned, pitted
      const hv = 150 + r.range(-18, 22);
      hx.fillStyle = `rgb(${hv},0,0)`; roundRect(hx, X, y0, w, h, 3); hx.fill();
      hx.strokeStyle = `rgba(90,0,0,0.5)`; hx.lineWidth = 2; roundRect(hx, X + 1, y0 + 1, w - 2, h - 2, 3); hx.stroke();
      rx.fillStyle = `rgb(${170 + r.range(-25, 30) | 0},0,0)`; roundRect(rx, X, y0, w, h, 2.5); rx.fill();
      // pits + chips
      const pits = 3 + Math.floor(r() * 7);
      for (let k = 0; k < pits; k++) {
        const px = X + r() * w, py = y0 + r() * h, pr = r.range(0.6, 2.6);
        hx.beginPath(); hx.arc(px, py, pr, 0, 7); hx.fillStyle = `rgba(60,0,0,${r.range(0.3, 0.8)})`; hx.fill();
        x.beginPath(); x.arc(px, py, pr, 0, 7); x.fillStyle = `rgba(0,0,0,${r.range(0.08, 0.2)})`; x.fill();
      }
      if (r() < 0.035) { // paint chipped back to fired clay
        const px = X + (r() < 0.5 ? r.range(0, 8) : w - r.range(0, 8)), py = y0 + r() * h;
        x.beginPath(); x.ellipse(px, py, r.range(3, 9), r.range(2, 5), r() * 3, 0, 7); x.fillStyle = `rgba(${96 + r() * 20 | 0},${52 + r() * 12 | 0},${40 + r() * 10 | 0},0.8)`; x.fill();
      }
      // brush strokes of paint
      for (let k = 0; k < 4; k++) { x.fillStyle = `rgba(255,255,255,${r.range(0.01, 0.035)})`; x.fillRect(X + 2, y0 + r() * h, w - 4, r.range(1, 3)); }
    }
  }
  return { map: tex(c), normalMap: tex(normalFromHeight(hc, 3.2), { srgb: false }), roughnessMap: tex(grey(rc), { srgb: false }) };
}

export function roundRect(x, X, Y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  x.beginPath(); x.moveTo(X + r, Y); x.lineTo(X + w - r, Y); x.quadraticCurveTo(X + w, Y, X + w, Y + r); x.lineTo(X + w, Y + h - r);
  x.quadraticCurveTo(X + w, Y + h, X + w - r, Y + h); x.lineTo(X + r, Y + h); x.quadraticCurveTo(X, Y + h, X, Y + h - r); x.lineTo(X, Y + r); x.quadraticCurveTo(X, Y, X + r, Y); x.closePath();
}

// ---------- generic greyscale detail maps ----------
function heightTex(size, fn, strength, opts = {}) {
  const [hc, hx] = canvas(size, size);
  paint(hx, size, size, fn);
  return tex(normalFromHeight(hc, strength), { srgb: false, ...opts });
}
function greyTex(size, fn, opts = {}) { const [c, x] = canvas(size, size); paint(x, size, size, fn); return tex(c, { srgb: false, ...opts }); }

export function buildDetailMaps() {
  const M = {};
  // painted plaster: roller stipple + slow undulation
  M.plasterN = heightTex(256, (u, v) => 0.5 + (fbm(u, v, 6, 3) - 0.5) * 0.5 + (fbm(u, v, 64, 2, 1) - 0.5) * 0.35, 1.2);
  M.plasterR = greyTex(256, (u, v) => 0.78 + (fbm(u, v, 8, 4, 2) - 0.5) * 0.3);
  // woven cloth
  M.weaveN = heightTex(128, (u, v) => { const a = Math.sin(u * Math.PI * 32), b = Math.sin(v * Math.PI * 32); return 0.5 + 0.25 * a * (Math.floor(v * 16) % 2 ? 1 : -1) + 0.25 * b * (Math.floor(u * 16) % 2 ? 1 : -1); }, 2.5);
  // chunky knit
  M.knitN = heightTex(128, (u, v) => { const cx = (u * 8) % 1, cy = (v * 8 + (Math.floor(u * 8) % 2) * 0.5) % 1; const d = Math.abs(cx - 0.5) * 2; const vv = Math.abs(((cy + d * 0.5) % 1) - 0.5) * 2; return 0.25 + 0.6 * (1 - d * d) * (0.6 + 0.4 * vv); }, 3.5);
  // leather pebble
  M.leatherN = heightTex(256, (u, v) => { const a = fbm(u, v, 48, 2, 0), b = fbm(u, v, 96, 2, 1); return 0.5 + (Math.abs(a - 0.5) * 2 - 0.5) * 0.5 + (b - 0.5) * 0.3; }, 2.0);
  // brushed / smudged surfaces
  M.smudgeR = greyTex(256, (u, v) => 0.42 + (fbm(u, v, 5, 4, 1) - 0.5) * 0.5 + (fbm(u * 1, v * 1, 40, 2, 2) - 0.5) * 0.12);
  M.brushedR = greyTex(256, (u, v) => 0.35 + (fbm(u * 0.03, v, 200, 2, 0) - 0.5) * 0.35);
  M.brushedN = heightTex(256, (u, v) => 0.5 + (fbm(u * 0.02, v, 220, 2, 2) - 0.5) * 0.6, 0.8);
  // fine plastic / paint grain
  M.grainN = heightTex(256, (u, v) => fbm(u, v, 128, 2, 1), 1.2);
  // cork
  M.corkN = heightTex(256, (u, v) => { const a = fbm(u, v, 40, 3, 0); return a > 0.55 ? 0.3 : 0.6 + (fbm(u, v, 120, 2, 1) - 0.5) * 0.3; }, 2.4);
  // rug / carpet pile
  M.pileN = heightTex(256, (u, v) => fbm(u, v, 110, 2, 0) * 0.7 + fbm(u, v, 24, 2, 1) * 0.3, 3.5);
  // concrete-ish cut edge
  M.concreteN = heightTex(256, (u, v) => fbm(u, v, 20, 5, 2), 2.0);
  // cloth folds (hoodies, blankets): long soft creases
  M.foldN = heightTex(256, (u, v) => { const w = fbm(u, v, 3, 3, 1) * 2.2; return 0.5 + 0.3 * Math.sin((u * 5 + w) * Math.PI * 2) * fbm(u, v, 4, 2, 2) + (fbm(u, v, 14, 2, 0) - 0.5) * 0.3; }, 2.0);
  return M;
}

// ---------- rug ----------
export function rugTexture({ w = 1536, h = 1024, seed = 4 } = {}) {
  w = texSize(w); h = texSize(h);
  const r = rng(seed);
  const [c, x] = canvas(w, h);
  const P = { bg: '#7a2b22', deep: '#2a1420', ink: '#1c2233', sand: '#d6b98a', teal: '#2f5d62', ochre: '#c98a2e', cream: '#e9dcc3' };
  x.fillStyle = P.bg; x.fillRect(0, 0, w, h);
  // borders
  const bands = [[0, P.deep], [26, P.sand], [34, P.ink], [70, P.ochre], [78, P.deep], [96, P.bg]];
  for (let i = 0; i < bands.length; i++) { const [o, col] = bands[i]; x.fillStyle = col; x.fillRect(o, o, w - o * 2, h - o * 2); }
  // border diamonds
  const diamond = (cx, cy, s, col) => { x.beginPath(); x.moveTo(cx, cy - s); x.lineTo(cx + s, cy); x.lineTo(cx, cy + s); x.lineTo(cx - s, cy); x.closePath(); x.fillStyle = col; x.fill(); };
  for (let i = 0; i < 42; i++) { const t = (i + 0.5) / 42; diamond(52 + t * (w - 104), 52, 11, i % 2 ? P.sand : P.teal); diamond(52 + t * (w - 104), h - 52, 11, i % 2 ? P.sand : P.teal); }
  for (let i = 0; i < 26; i++) { const t = (i + 0.5) / 26; diamond(52, 52 + t * (h - 104), 11, i % 2 ? P.teal : P.sand); diamond(w - 52, 52 + t * (h - 104), 11, i % 2 ? P.teal : P.sand); }
  // field: lattice of stepped medallions
  const stepped = (cx, cy, s, cols) => {
    for (let k = 0; k < cols.length; k++) {
      const q = s * (1 - k / cols.length);
      x.fillStyle = cols[k]; x.beginPath();
      const st = 6;
      for (let i = 0; i < st * 4; i++) {
        const side = Math.floor(i / st), f = (i % st) / st;
        const a = [[0, -1], [1, 0], [0, 1], [-1, 0]][side], b = [[1, 0], [0, 1], [-1, 0], [0, -1]][side];
        const px = cx + (a[0] * (1 - f) + b[0] * f) * q, py = cy + (a[1] * (1 - f) + b[1] * f) * q * 0.82;
        const sx = Math.round(px / 8) * 8, sy = Math.round(py / 8) * 8;
        i ? x.lineTo(sx, sy) : x.moveTo(sx, sy);
      }
      x.closePath(); x.fill();
    }
  };
  stepped(w / 2, h / 2, 330, [P.ink, P.sand, P.teal, P.bg, P.ochre, P.deep, P.cream]);
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) stepped(w / 2 + dx * 470, h / 2 + dy * 250, 120, [P.ink, P.ochre, P.cream, P.teal]);
  for (const dx of [-1, 1]) stepped(w / 2 + dx * 520, h / 2, 90, [P.deep, P.sand, P.bg]);
  for (let i = 0; i < 130; i++) { // scattered little motifs
    const px = r.range(130, w - 130), py = r.range(120, h - 120);
    const dxm = Math.abs(px - w / 2) / 360 + Math.abs(py - h / 2) / 300;
    if (dxm < 1.05) continue;
    diamond(px, py, r.range(5, 11), r.pick([P.sand, P.teal, P.ochre, P.ink]));
  }
  // weave: thread lines, speckle, soft fading
  x.fillStyle = 'rgba(0,0,0,0.09)'; for (let j = 0; j < h; j += 3) x.fillRect(0, j, w, 1);
  speckle(x, w, h, 0.16, 1, 'multiply'); speckle(x, w, h, 0.07, 9, 'multiply');
  x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) { const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); const lite = r() < 0.5; g.addColorStop(0, lite ? 'rgba(255,240,215,0.07)' : 'rgba(0,0,0,0.1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.save(); x.translate(r() * w, r() * h); x.scale(r.range(90, 320), r.range(70, 220)); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore(); }
  return tex(c, { wrap: false });
}

// ---------- window rain ----------
export function rainNormal(size = 512, seed = 8) {
  const r = rng(seed);
  const [hc, hx] = canvas(size, size);
  hx.fillStyle = 'rgb(128,0,0)'; hx.fillRect(0, 0, size, size);
  for (let i = 0; i < 520; i++) {
    const px = r() * size, py = r() * size, pr = Math.pow(r(), 2.5) * 9 + 1.2;
    const g = hx.createRadialGradient(px, py, 0, px, py, pr);
    g.addColorStop(0, 'rgba(255,0,0,0.95)'); g.addColorStop(1, 'rgba(128,0,0,0)');
    hx.fillStyle = g; hx.beginPath(); hx.ellipse(px, py, pr * 0.85, pr, 0, 0, 7); hx.fill();
    if (pr > 6 && r() < 0.6) { // trail
      const len = r.range(30, 160);
      const g2 = hx.createLinearGradient(px, py - len, px, py);
      g2.addColorStop(0, 'rgba(160,0,0,0)'); g2.addColorStop(1, 'rgba(210,0,0,0.6)');
      hx.fillStyle = g2; hx.fillRect(px - pr * 0.35, py - len, pr * 0.7, len);
    }
  }
  return tex(normalFromHeight(hc, 4), { srgb: false });
}

// ---------- city at night (seen through the window) ----------
export function cityBackdrop(w = 1024, h = 768, seed = 12) {
  const r = rng(seed);
  const [c, x] = canvas(w, h);
  const sky = x.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#141b42'); sky.addColorStop(0.4, '#2c3468'); sky.addColorStop(0.68, '#5d4a80'); sky.addColorStop(1, '#94607a');
  x.fillStyle = sky; x.fillRect(0, 0, w, h);
  // moon haze
  const mg = x.createRadialGradient(w * 0.72, h * 0.2, 0, w * 0.72, h * 0.2, 260);
  mg.addColorStop(0, 'rgba(200,215,255,0.5)'); mg.addColorStop(0.1, 'rgba(160,180,240,0.22)'); mg.addColorStop(1, 'rgba(120,140,220,0)');
  x.fillStyle = mg; x.fillRect(0, 0, w, h);
  x.beginPath(); x.arc(w * 0.72, h * 0.2, 26, 0, 7); x.fillStyle = '#eef2ff'; x.fill();
  // far to near skylines
  for (let layer = 0; layer < 4; layer++) {
    const baseY = h * (0.52 + layer * 0.11), tone = 44 - layer * 9;
    let px = -20;
    while (px < w) {
      const bw = r.range(26, 90) * (1 + layer * 0.35), bh = r.range(60, 300) * (1 - layer * 0.12);
      x.fillStyle = `rgb(${tone},${tone + 2},${tone + 26 - layer * 3})`;
      x.fillRect(px, baseY - bh, bw, h);
      if (r() < 0.3) { x.fillRect(px + bw * 0.4, baseY - bh - r.range(10, 40), 3, 40); }
      // windows
      const cw = 5 + layer * 2, ch = 7 + layer * 2;
      for (let wy = baseY - bh + 8; wy < h; wy += ch + 5) for (let wx = px + 5; wx < px + bw - cw; wx += cw + 4) {
        if (r() < 0.32) {
          const warm = r() < 0.72;
          x.fillStyle = warm ? `rgba(255,${190 + r() * 40 | 0},${110 + r() * 50 | 0},${r.range(0.5, 1)})` : `rgba(${150 + r() * 60 | 0},${200 + r() * 40 | 0},255,${r.range(0.4, 0.9)})`;
          x.fillRect(wx, wy, cw, ch);
        }
      }
      px += bw + r.range(-4, 14);
    }
  }
  // street glow
  const sg = x.createLinearGradient(0, h * 0.75, 0, h);
  sg.addColorStop(0, 'rgba(255,150,80,0)'); sg.addColorStop(1, 'rgba(255,150,80,0.35)');
  x.fillStyle = sg; x.fillRect(0, h * 0.75, w, h * 0.25);
  return tex(c, { wrap: false });
}

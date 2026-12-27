// kit.js: a builder. Everything still in a district is merged into one mesh with painted vertices, so a district is one draw.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ink, glow } from './ink.js';
import GLYPHS from './glyphs.js';

export const TW = 28, TH = 35, TAU = Math.PI * 2, DEG = Math.PI / 180;
export const C = { mari: '#F6AE1C', ink: '#1A1024', post: '#D7301F', paper: '#FFFDF7', cream: '#FFF1D6', wood: '#8a4b2a', dark: '#2a1c2e', steel: '#9aa0a6', leaf: '#3f7d4e', sand: '#EBD5A4', sky: '#7CC4BE', gold: '#E9B43A' };
const m4 = new THREE.Matrix4(), eu = new THREE.Euler(), qu = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), col = new THREE.Color();
export const seeded = (s = 1) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
export const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };

export function rect(w, h, r = 0, x = -w / 2, y = -h / 2) { const s = new THREE.Shape(); if (!r) { s.moveTo(x, y); s.lineTo(x + w, y); s.lineTo(x + w, y + h); s.lineTo(x, y + h); s.closePath(); return s; } s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
export function poly(pts) { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; }
export function ring(R, r, n = 48) { const s = new THREE.Shape(); s.absarc(0, 0, R, 0, TAU, false); const h = new THREE.Path(); h.absarc(0, 0, r, 0, TAU, true); s.holes.push(h); s.n = n; return s; }
export function gearShape(n, R, tooth, hub = 0.18, holes = 0, rim = 0.2) {
  const s = new THREE.Shape(), st = TAU / n; for (let i = 0; i < n; i++) { const a = i * st, p = (r, k) => [r * Math.cos(a + k * st), r * Math.sin(a + k * st)]; const L = [p(R - tooth, -0.3), p(R, -0.14), p(R, 0.14), p(R - tooth, 0.3)]; L.forEach((q, j) => (i || j ? s.lineTo(...q) : s.moveTo(...q))); } s.closePath();
  if (holes) { const r1 = R * hub * 1.7, r2 = R * (1 - rim) - tooth, g = 0.16; for (let i = 0; i < holes; i++) { const a0 = i / holes * TAU + g, a1 = (i + 1) / holes * TAU - g, h = new THREE.Path(); h.absarc(0, 0, r2, a0, a1, false); h.absarc(0, 0, r1, a1 - 0.1, a0 + 0.1, true); h.closePath(); s.holes.push(h); } }
  return s;
}
/** Shapes for a line of standing type. */
export function letters(text, size = 1, gap = -0.02) {
  const out = []; let x = 0; const k = size / 1000;
  for (const ch of text) {
    if (ch === ' ') { x += 0.24 * size; continue; } const g = GLYPHS[ch]; if (!g) continue; const sp = new THREE.ShapePath(), a = g[1].split(' '); let i = 0; const n = () => +a[i++] * k;
    while (i < a.length) { const op = a[i++]; if (op === 'M') sp.moveTo(n(), n()); else if (op === 'L') sp.lineTo(n(), n()); else if (op === 'Q') sp.quadraticCurveTo(n(), n(), n(), n()); else if (op === 'C') sp.bezierCurveTo(n(), n(), n(), n(), n(), n()); }
    out.push({ ch, x, w: g[0] * k, shapes: sp.toShapes(false) }); x += g[0] * k + gap * size;
  }
  out.width = x - gap * size; return out;
}

/** Collects pieces, then bakes them into one mesh. Every call returns the builder. */
export class Build {
  constructor(parent, mat) { this.g = []; this.parent = parent; this.mat = mat; this.at = new THREE.Matrix4(); }
  geo(geometry, x = 0, y = 0, z = 0, color = '#fff', o = {}) {
    let g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') g.deleteAttribute(k);
    if (o.flat) g.computeVertexNormals();
    qu.setFromEuler(eu.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')); const s = o.s ?? 1; m4.compose(v3.set(x, y, z), qu, Array.isArray(s) ? s3.set(...s) : s3.set(s, s, s)); g.applyMatrix4(m4); g.applyMatrix4(this.at);
    if (!g.attributes.color) { const n = g.attributes.position.count, a = new Float32Array(n * 3); col.set(color); for (let i = 0; i < n; i++) col.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
    this.g.push(g); return this;
  }
  box(w, h, d, x, y, z, c, o = {}) { return this.geo(new THREE.BoxGeometry(w, h, d), x, y + h / 2, z, c, o); } // y is the underside
  cyl(rt, rb, h, x, y, z, c, o = {}) { return this.geo(new THREE.CylinderGeometry(rt, rb, h, o.n || 20, 1, !!o.open, 0, o.arc || TAU), x, y + (o.mid ? 0 : h / 2), z, c, o); }
  sph(r, x, y, z, c, o = {}) { return this.geo(new THREE.SphereGeometry(r, o.n || 18, o.m || 12), x, y, z, c, o); }
  cone(r, h, x, y, z, c, o = {}) { return this.geo(new THREE.ConeGeometry(r, h, o.n || 18), x, y + h / 2, z, c, o); }
  tor(R, r, x, y, z, c, o = {}) { return this.geo(new THREE.TorusGeometry(R, r, o.m || 8, o.n || 36, o.arc || TAU), x, y, z, c, o); }
  ext(shape, d, x, y, z, c, o = {}) { const g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: !!o.bevel, bevelSize: o.bevel || 0, bevelThickness: o.bevel || 0, bevelSegments: 1, curveSegments: o.seg || 10 }); return this.geo(g, x, y, z, c, o); }
  flat(shape, x, y, z, c, o = {}) { return this.geo(new THREE.ShapeGeometry(shape, o.seg || 16), x, y, z, c, { rx: -Math.PI / 2, ...o }); }
  tube(pts, r, c, o = {}) { const k = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), !!o.closed, 'catmullrom', o.tension ?? 0.5); return this.geo(new THREE.TubeGeometry(k, o.n || pts.length * 8, r, o.m || 6, !!o.closed), 0, 0, 0, c); }
  lathe(pts, x, y, z, c, o = {}) { return this.geo(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), o.n || 24), x, y, z, c, o); }
  bake(o = {}) {
    if (!this.g.length) return null; const g = mergeGeometries(this.g, false); this.g.forEach((x) => x.dispose()); this.g = [];
    const m = new THREE.Mesh(g, o.mat || this.mat || ink(0xffffff, { vertexColors: true, side: THREE.DoubleSide })); m.castShadow = o.cast !== false; m.receiveShadow = true; g.computeBoundingSphere(); (o.to || this.parent)?.add(m); return m;
  }
}
export const mesh = (fn, o) => { const b = new Build(null); fn(b); return b.bake(o); };

/** A canvas painted with a function, in units you choose. */
export function paint(w, h, px, draw, o = {}) {
  const c = document.createElement('canvas'); c.width = Math.round(w * px); c.height = Math.round(h * px); const g = c.getContext('2d'); g.scale(px, px); g.lineJoin = g.lineCap = 'round'; draw(g, w, h, c);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = o.aniso || 8; t.canvas = c; return t;
}
export const font = (px, w = 800, s = 100, f = 'Anek') => `${w} ${s === 75 ? 'condensed' : s === 125 ? 'expanded' : 'normal'} ${px}px ${f}`;
export function text(g, s, x, y, px, c, o = {}) { g.font = font(px, o.w || 800, o.s || 100, o.f || 'Anek'); g.fillStyle = c; g.textAlign = o.a || 'left'; g.textBaseline = o.b || 'alphabetic'; if ('letterSpacing' in g) g.letterSpacing = `${(o.ls ?? -0.03) * px}px`; if (o.max) { const w = g.measureText(s).width; if (w > o.max) g.font = font(px * o.max / w, o.w || 800, o.s || 100, o.f || 'Anek'); } g.fillText(s, x, y); }
/** A flat board with writing on it. */
export function sign(w, h, bg, draw, o = {}) {
  const t = paint(w, h, o.px || 128, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); draw(g, w, h); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), o.lit ? glow(0xffffff, { map: t, side: o.side || 0 }) : ink(0xffffff, { map: t, fresh: true, side: o.side || 0 })); m.receiveShadow = !o.lit; return m;
}

// ---------- solid things ----------
export class Solids {
  constructor() { this.list = []; }
  box(x, z, w, d, h = 9, ry = 0, y = 0, extra) { const s = { t: 0, x, z, hw: w / 2, hd: d / 2, c: Math.cos(ry), s: Math.sin(ry), y0: y, y1: y + h, r: Math.hypot(w, d) / 2, ...extra }; this.list.push(s); return s; }
  cyl(x, z, r, h = 9, y = 0, extra) { const s = { t: 1, x, z, r, y0: y, y1: y + h, ...extra }; this.list.push(s); return s; }
  /** Pushes a standing circle out of whatever it is in; returns the height of the floor under it. */
  solve(p, r, step = 0.36, tall = 1.6) {
    let floor = p.base ?? 0, hit = false;
    for (const s of this.list) {
      if (s.off) continue; const dx = p.x - s.x, dz = p.z - s.z, R = s.r + r; if (dx * dx + dz * dz > R * R) continue; if (p.y + tall < s.y0) continue;
      if (s.t) { const d = Math.hypot(dx, dz) || 1e-4; if (p.y + step >= s.y1) { if (d < s.r + r * 0.4) floor = Math.max(floor, s.y1); continue; } const k = R / d; p.x = s.x + dx * k; p.z = s.z + dz * k; hit = s; }
      else {
        const lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c, ox = Math.abs(lx) - s.hw, oz = Math.abs(lz) - s.hd; if (ox > r || oz > r) continue;
        if (s.ramp) { if (ox < 0 && oz < 0) { const k = clamp((lz * s.ramp + s.hd) / (2 * s.hd)); const y = lerp(s.y0, s.y1, k); if (p.y + 0.6 >= y) { floor = Math.max(floor, y); continue; } } else continue; }
        if (p.y + step >= s.y1) { if (ox < r * 0.4 && oz < r * 0.4) floor = Math.max(floor, s.y1); continue; }
        let nx = lx, nz = lz; if (ox < 0 && oz < 0) { if (ox > oz) nx = Math.sign(lx || 1) * (s.hw + r); else nz = Math.sign(lz || 1) * (s.hd + r); }
        else { const cx = clamp(lx, -s.hw, s.hw), cz = clamp(lz, -s.hd, s.hd), ex = lx - cx, ez = lz - cz, d = Math.hypot(ex, ez); if (d >= r) continue; nx = cx + ex / d * r; nz = cz + ez / d * r; }
        p.x = s.x + nx * s.c + nz * s.s; p.z = s.z - nx * s.s + nz * s.c; hit = s;
      }
    }
    p.hit = hit; return floor;
  }
}

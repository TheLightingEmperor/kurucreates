// land.js: the sheet itself. Sixteen perforated stamps on a stamp collector's desk, and a tram that runs along the perforations.
import * as THREE from 'three';
import { TW, TH, TAU, C, Build, paint, text, font, rect, ring, letters, seeded, clamp, lerp, smooth, sign } from './kit.js';
import { ink, glow } from './ink.js';

export const GRID = [['virat', 'films', 'vanraj', 'minna'], ['scrambler', 'karasu', 'agents', 'dakiya'], ['gauntlet', 'avatars', 'kabe', 'island'], ['flintlock', 'room', 'home', 'post']];
export const cell = (id) => { for (let r = 0; r < 4; r++) { const c = GRID[r].indexOf(id); if (c >= 0) return { c, r, x: (c - 1.5) * TW, z: (r - 1.5) * TH }; } };
export const under = (x, z) => { const c = Math.floor(x / TW + 2), r = Math.floor(z / TH + 2); return GRID[r]?.[c] ?? null; };
export const DROP = 0.55; // how far the desk is below the paper

function stampShape() { // the paper of one stamp: straight sides with half-round bites
  const s = new THREE.Shape(), R = 0.40, nx = 20, nz = 25, px = TW / nx, pz = TH / nz, w = TW / 2, h = TH / 2; s.moveTo(-w, -h + R);
  const side = (n, f) => { for (let i = 0; i < n; i++) f(i); };
  s.lineTo(-w, -h + R); side(nz - 1, (i) => { const y = -h + (i + 1) * pz; s.lineTo(-w, y - R); s.absarc(-w, y, R, -Math.PI / 2, Math.PI / 2, false); }); s.lineTo(-w, h - R); s.absarc(-w, h, R, -Math.PI / 2, 0, false);
  side(nx - 1, (i) => { const x = -w + (i + 1) * px; s.lineTo(x - R, h); s.absarc(x, h, R, Math.PI, TAU, false); }); s.lineTo(w - R, h); s.absarc(w, h, R, Math.PI, Math.PI * 1.5, false);
  side(nz - 1, (i) => { const y = h - (i + 1) * pz; s.lineTo(w, y + R); s.absarc(w, y, R, Math.PI / 2, Math.PI * 1.5, false); }); s.lineTo(w, -h + R); s.absarc(w, -h, R, Math.PI / 2, Math.PI, false);
  side(nx - 1, (i) => { const x = w - (i + 1) * px; s.lineTo(x + R, -h); s.absarc(x, -h, R, 0, Math.PI, false); }); s.lineTo(-w + R, -h); s.absarc(-w, -h, R, 0, Math.PI / 2, false);
  return s;
}
export const TRACK = (() => { // a rounded loop along the inner perforations
  const x = TW, z = TH, r = 6, p = new THREE.CurvePath(), v = (a, b) => new THREE.Vector3(a, 0, b), arc = (a, c, b) => p.add(new THREE.QuadraticBezierCurve3(a, c, b)), line = (a, b) => p.add(new THREE.LineCurve3(a, b));
  line(v(x - r, z), v(-x + r, z)); arc(v(-x + r, z), v(-x, z), v(-x, z - r)); line(v(-x, z - r), v(-x, -z + r)); arc(v(-x, -z + r), v(-x, -z), v(-x + r, -z)); line(v(-x + r, -z), v(x - r, -z)); arc(v(x - r, -z), v(x, -z), v(x, -z + r)); line(v(x, -z + r), v(x, z - r)); arc(v(x, z - r), v(x, z), v(x - r, z));
  p.len = p.getLength(); return p;
})();

export function buildLand(W, PRINT) {
  const { scene, solids, phone } = W, px = phone ? 18 : 36;
  // ---- paper
  const paper = new THREE.InstancedMesh(new THREE.ExtrudeGeometry(stampShape(), { depth: DROP, bevelEnabled: false, curveSegments: 5 }).rotateX(Math.PI / 2), ink('#FFFDF7'), 16);
  paper.receiveShadow = true; paper.castShadow = false; scene.add(paper); const m = new THREE.Matrix4(); W.tiles = {};
  GRID.forEach((row, r) => row.forEach((id, c) => {
    const i = r * 4 + c, { x, z } = cell(id); m.makeTranslation(x, 0, z); paper.setMatrixAt(i, m); const p = PRINT[id], w = TW - 3, h = TH - 3;
    const t = paint(w, h, px, (g) => {
      g.fillStyle = p.g; g.fillRect(0, 0, w, h); g.save(); g.translate(w / 2, h / 2); p.draw?.(g, w, h); g.restore();
      text(g, p.v, 0.9, 5.1, 5.4, p.k, { s: 75, ls: -0.02, f: p.vf }); if (p.u) { g.font = font(5.4, 800, 75); text(g, p.u, 0.9 + (p.vw || p.v.length * 2.3), 2.9, 2.4, p.k, { s: 75 }); }
      text(g, p.n, 0.9, h - 1.05, 2.3, p.k, { max: w - 2 }); if (p.nat) text(g, p.nat, w - 0.9, 2.3, 1.7, p.k, { a: 'right', f: p.nf, w: p.nf === 'Dela' ? 400 : 700, ls: 0 });
    });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), ink(0xffffff, { map: t, fresh: true })); q.position.set(x, 0.012, z); q.receiveShadow = true; scene.add(q); W.tiles[id] = { print: q };
  }));
  // ---- the desk
  const desk = new THREE.Mesh(new THREE.CircleGeometry(900, 64).rotateX(-Math.PI / 2), ink(C.mari, { fresh: true })); desk.position.y = -DROP; desk.receiveShadow = true; scene.add(desk);
  const sx = TW * 2, sz = TH * 2, b = new Build(scene), D = -DROP;
  const S = solids;
  // pins at the corners
  for (const [x, z] of [[-sx + 1.4, -sz + 1.4], [sx - 1.4, -sz + 1.4], [-sx + 1.4, sz - 1.4], [sx - 1.4, sz - 1.4]]) { b.lathe([[0, 0], [0.16, 0.3], [0.2, 3.2], [2.0, 3.4], [2.15, 4.0], [1.25, 4.7], [1.05, 7.4], [1.9, 8.4], [2.0, 9.2], [1.6, 9.8], [0, 10]], x, 0, z, C.post, { n: 28 }); b.cyl(0.17, 0.17, 3.3, x, 0, z, '#cfd3d8', { n: 10 }); S.cyl(x, z, 0.5, 10); }
  // a fountain pen, lying along the west side
  { const x = -sx - 13, r = 3.1, y = D + r, o = { rx: Math.PI / 2, mid: 1, n: 32 }; b.cyl(r, r, 56, x, y, 6, '#1d2f6f', o).cyl(r * 0.96, r, 6, x, y, 37, '#1d2f6f', o).cyl(r * 1.06, r * 1.06, 1.6, x, y, -22, C.gold, o).cyl(r * 1.06, r * 1.06, 0.7, x, y, -19.6, C.gold, o).cyl(r * 0.78, r * 0.92, 9, x, y, -27, '#14183a', { ...o, rx: -Math.PI / 2 });
    b.ext((() => { const s = new THREE.Shape(); s.moveTo(-1.9, 0); s.quadraticCurveTo(-2.2, 5, 0, 11); s.quadraticCurveTo(2.2, 5, 1.9, 0); s.closePath(); const h = new THREE.Path(); h.absarc(0, 4.6, 0.45, 0, TAU, true); s.holes.push(h); return s; })(), 0.35, x, y + 0.5, -31, C.gold, { rx: -Math.PI / 2 }); b.box(0.1, 0.1, 5.4, x, y + 0.86, -39.2, C.ink); b.box(0.9, 0.5, 30, x, y + r - 0.1, 16, C.gold); b.sph(0.9, x, y + r + 0.1, 1.4, C.gold); S.box(x, 2, 6.2, 78, 6.2, 0, D); }
  // ink, a rubber stamp and its pad
  { const x = -sx - 16, z = -sz - 4; b.box(12, 9, 12, x, D, z, '#23315f').cyl(3.6, 4.2, 2.2, x, D + 9, z, '#23315f').cyl(4.1, 4.1, 3.4, x, D + 11, z, C.ink); b.box(8.6, 4.8, 0.2, x, D + 2, z + 6.02, C.paper); b.ext(letters('INK', 3.4)[0].shapes, 0.12, x - 2.6, D + 3.2, z + 6.1, C.ink); const L = letters('INK', 3.4); for (const l of L.slice(1)) b.ext(l.shapes, 0.12, x - 2.6 + l.x, D + 3.2, z + 6.1, C.ink); S.box(x, z, 12, 12, 14, 0, D); }
  { const x = sx + 15, z = -30; b.box(11, 4, 8, x, D, z, C.wood).lathe([[0, 0], [2.2, 0], [1.5, 2.6], [1.5, 5], [2.7, 8], [2.2, 10.4], [0, 11.2]], x, D + 4, z, '#b96a3a', { n: 24 }); b.box(11.2, 0.7, 8.2, x, D, z, C.post); S.box(x, z, 11, 8, 15, 0, D); const zz = -10; b.box(17, 2, 12, x + 1, D, zz, '#30343c').box(14.6, 0.4, 9.6, x + 1, D + 1.9, zz, C.post); S.box(x + 1, zz, 17, 12, 2.3, 0, D); }
  // a cup of tea
  { const x = sx + 17, z = 22, cy = '#EAF0F2'; b.lathe([[0, 0], [7, 0], [11.5, 1.2], [11.8, 1.6], [7, 0.9], [0, 0.9]], x, D, z, cy, { n: 44 }).lathe([[3.6, 0.9], [5.6, 2.2], [7.1, 6], [7.5, 10], [7.0, 10], [6.6, 6], [5, 2.8], [0, 2.4]], x, D, z, cy, { n: 44 }).cyl(7.02, 7.02, 0.1, x, D + 9, z, '#b8703a', { n: 44 }).tor(3, 0.75, x + 8.2, D + 5.4, z, cy, { arc: TAU * 0.62, rz: -1.95 }); b.tor(7.55, 0.16, x, D + 8.4, z, C.post, { rx: Math.PI / 2, n: 44 }); S.cyl(x, z, 11.6, 1.5, D); S.cyl(x, z, 7.4, 11, D); }
  // a ruler along the north, and spare stamps strewn about
  { const z = -sz - 8; b.box(112, 0.9, 9, 6, D, z, '#E9C46A'); for (let i = 0; i <= 108; i++) b.box(0.13, 0.03, i % 10 ? (i % 5 ? 1.5 : 2.3) : 3.4, -48 + i, D + 0.9, z + 4.5 - (i % 10 ? (i % 5 ? 0.75 : 1.15) : 1.7), C.ink); S.box(6, z, 112, 9, 0.9, 0, D); }
  b.bake();
  const stray = ['kuru', 'coach', 'claims', 'film', 'harness'], place = [[-22, sz + 20, 0.35], [24, sz + 17, -0.2], [sx + 14, 52, 0.5], [-sx - 14, 58, -0.4], [2, sz + 27, 0.08]];
  stray.forEach((id, i) => { const t = W.tex(`/site/stamps/${id}.webp`); const q = new THREE.Mesh(new THREE.PlaneGeometry(14, 17.5).rotateX(-Math.PI / 2), ink(0xffffff, { map: t, fresh: true, alphaTest: 0.5 })); q.position.set(place[i][0], D + 0.05, place[i][1]); q.rotation.y = place[i][2]; q.receiveShadow = true; scene.add(q); });

  // ---- rails
  const n = 420, rail = (off, w, y, c, dash) => { const P = [], pos = [], idx = []; const a = new THREE.Vector3(), t = new THREE.Vector3(); for (let i = 0; i <= n; i++) { TRACK.getPointAt(Math.min(1, i / n), a); TRACK.getTangentAt(Math.min(1, i / n), t); const nx = -t.z, nz = t.x; pos.push(a.x + nx * (off - w), y, a.z + nz * (off - w), a.x + nx * (off + w), y, a.z + nz * (off + w)); if (i < n) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const q = new THREE.Mesh(g, ink(c, { side: 2 })); q.receiveShadow = true; scene.add(q); };
  rail(0, 1.35, 0.03, '#6b6470'); rail(-0.72, 0.09, 0.075, '#e7e2ea'); rail(0.72, 0.09, 0.075, '#e7e2ea');
  { const g = new THREE.BoxGeometry(2.3, 0.04, 0.42), k = Math.round(TRACK.len / 1.4), t = new THREE.InstancedMesh(g, ink('#4a3a44'), k), a = new THREE.Vector3(), d = new THREE.Vector3(), o = new THREE.Object3D(); for (let i = 0; i < k; i++) { TRACK.getPointAt(i / k, a); TRACK.getTangentAt(i / k, d); o.position.set(a.x, 0.045, a.z); o.rotation.y = Math.atan2(d.x, d.z); o.updateMatrix(); t.setMatrixAt(i, o.matrix); } t.receiveShadow = true; scene.add(t); }
}

/** The Minna Line: two cars in Showa cream and red. */
export class Tram {
  constructor(W) {
    this.W = W; this.s = TRACK.len * 0.03; this.v = 0; this.wait = 2; this.cars = [0, 1].map((i) => { const o = new THREE.Group(), b = new Build(o), L = 7.6, w = 2.5; b.box(w - 0.2, 0.5, L - 0.6, 0, 0.35, 0, '#3a3440'); b.box(w, 1.15, L, 0, 0.75, 0, C.post).box(w, 0.42, L, 0, 2.85, 0, C.cream).box(w + 0.02, 0.1, L + 0.02, 0, 1.88, 0, C.gold);
      for (const sx of [-1, 1]) { for (let k = 0; k <= 5; k++) if (!(k > 1 && k < 4)) b.box(0.1, 1.0, 0.22, sx * (w / 2 - 0.05), 1.9, -L / 2 + 0.11 + k * (L - 0.22) / 5, C.cream); for (const kz of [-0.85, 0.85]) b.box(0.12, 2.3, 0.14, sx * (w / 2 - 0.05), 0.7, kz, C.cream); for (const q of [-1, 1]) for (const zz of [-0.55, 0.55]) b.cyl(0.36, 0.36, 0.2, sx * 0.75, 0.40, q * 2.4 + zz, '#1c1822', { rz: Math.PI / 2, mid: 1, n: 14 }); }
      const e = i ? -1 : 1; b.box(w, 1.0, 0.1, 0, 1.9, -e * (L / 2 - 0.05), C.cream); for (const sx of [-1, 0, 1]) b.box(sx ? 0.14 : 0.1, 1.0, 0.1, sx * (w / 2 - 0.07), 1.9, e * (L / 2 - 0.05), C.cream); b.cyl(0.24, 0.24, 0.12, 0.7, 1.3, e * (L / 2 + 0.03), '#FFF7D6', { rx: Math.PI / 2, mid: 1 }).cyl(0.24, 0.24, 0.12, -0.7, 1.3, e * (L / 2 + 0.03), '#FFF7D6', { rx: Math.PI / 2, mid: 1 });
      b.geo(new THREE.CylinderGeometry(w * 0.62, w * 0.62, L + 0.3, 24, 1, false, -0.93, 1.86), 0, 3.27 - w * 0.62 * 0.6 + 0.02, 0, '#7a4a3a', { rx: Math.PI / 2, ry: 0 }); b.box(0.8, 0.22, 2, 0, 3.72, 0, '#5a3a34'); for (const sx of [-1, 1]) b.box(0.55, 0.42, L - 3.6 > 0 ? 2.0 : 1, sx * 0.85, 1.1, -2.3, '#2A7D72').box(0.55, 0.42, 2.0, sx * 0.85, 1.1, 2.3, '#2A7D72'); b.box(w - 0.1, 0.1, L - 0.2, 0, 1.0, 0, '#a97a4a');
      b.bake(); const s = sign(1.9, 0.36, C.paper, (g) => text(g, 'みんなの線', 0.95, 0.27, 0.24, C.ink, { f: 'Dela', w: 400, a: 'center', ls: 0 })); s.position.set(0, 3.06, e * (L / 2 + 0.02)); if (e < 0) s.rotation.y = Math.PI; o.add(s); W.scene.add(o); return o; });
    this.box = this.cars.map(() => W.solids.box(0, 0, 2.6, 7.7, 3.6)); this.stops = [0.115, 0.365, 0.615, 0.865].map((k) => k * TRACK.len); this.rider = null; this.p = new THREE.Vector3(); this.t = new THREE.Vector3(); this.names = ['Avatars and the Room', 'Scrambler and Gauntlet', 'Films and Vanraj', 'Dakiya and Island'];
  }
  pose(o, s) { const L = TRACK.len, a = new THREE.Vector3(), b = new THREE.Vector3(); TRACK.getPointAt((((s + 2.4) % L) + L) % L / L, a); TRACK.getPointAt((((s - 2.4) % L) + L) % L / L, b); o.position.set((a.x + b.x) / 2, 0.05, (a.z + b.z) / 2); o.rotation.y = Math.atan2(a.x - b.x, a.z - b.z); }
  update(dt, player) {
    const L = TRACK.len; let d = 1e9; for (const s of this.stops) { const k = (((s - this.s) % L) + L) % L; if (k < d) d = k; }
    if (this.wait > 0) { this.wait -= dt; this.v = 0; if (this.wait <= 0) { this.s += 0.4; this.W.sfx?.('bell', this.cars[0].position); } }
    else { const want = Math.min(9.5, Math.sqrt(2 * 2.6 * Math.max(0, d)) + 0.25); this.v += clamp(want - this.v, -9 * dt, 2.6 * dt); if (d < 0.12) { this.wait = this.rider ? 3.2 : 5; this.v = 0; } }
    this.s += this.v * dt; this.pose(this.cars[0], this.s); this.pose(this.cars[1], this.s - 8.3);
    this.cars.forEach((c, i) => { const b = this.box[i]; b.x = c.position.x; b.z = c.position.z; b.c = Math.cos(c.rotation.y); b.s = Math.sin(c.rotation.y); b.off = !!this.rider; });
  }
  get stopped() { return this.wait > 0; }
  near(p) { return Math.min(...this.cars.map((c) => Math.hypot(c.position.x - p.x, c.position.z - p.z))); }
  seat(out) { const c = this.cars[1]; out.set(0, 1.12, 0).applyMatrix4(c.matrixWorld); return c.rotation.y; }
}

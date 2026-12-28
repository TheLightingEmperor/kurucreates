// kit.js — geometry + scene helpers shared by every part of the room.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export { THREE, mergeGeometries };

// ---------- seeded random ----------
export function rng(seed = 1) {
  let a = (seed * 2654435761) >>> 0;
  const f = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * f());
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.sign = () => (f() < 0.5 ? -1 : 1);
  return f;
}

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const TAU = Math.PI * 2;

// ---------- geometry ----------
const _rb = new Map();
export function rbox(w, h, d, r = 0.008, seg = 3) {
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  const k = `${w.toFixed(4)}|${h.toFixed(4)}|${d.toFixed(4)}|${r.toFixed(4)}|${seg}`;
  let g = _rb.get(k);
  if (!g) { g = new RoundedBoxGeometry(w, h, d, seg, Math.max(r, 1e-4)); _rb.set(k, g); }
  return g;
}
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (rt, rb, h, seg = 24, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
export const sphere = (r, ws = 24, hs = 16) => new THREE.SphereGeometry(r, ws, hs);

// lathe from [[radius, y], ...]; smooth=true runs the profile through a spline first
export function lathe(pts, seg = 32, smooth = false, sub = 6) {
  let p = pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.00001), y));
  if (smooth) p = new THREE.SplineCurve(p).getPoints(pts.length * sub);
  const g = new THREE.LatheGeometry(p, seg);
  g.computeVertexNormals();
  return g;
}

// tube through points [[x,y,z],...]
export function tube(points, radius = 0.01, radial = 8, tubular = 0, closed = false, tension = 0.5) {
  const v = points.map((p) => (p.isVector3 ? p : new THREE.Vector3(p[0], p[1], p[2])));
  const curve = new THREE.CatmullRomCurve3(v, closed, 'catmullrom', tension);
  return new THREE.TubeGeometry(curve, tubular || Math.max(8, v.length * 8), radius, radial, closed);
}

// a cable that sags between two points
export function cable(a, b, sag = 0.1, radius = 0.006, radial = 6) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const pts = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const p = A.clone().lerp(B, t);
    p.y -= Math.sin(Math.PI * t) * sag;
    pts.push(p);
  }
  return tube(pts, radius, radial, 24);
}

// extrude a 2D outline [[x,y],...] (closed) with a small bevel
export function extrude(outline, depth, bevel = 0.004, holes = null, curveSeg = 8) {
  const s = (outline instanceof THREE.Shape) ? outline : new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  if (holes) for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.ExtrudeGeometry(s, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: curveSeg > 20 ? 5 : 2, curveSegments: curveSeg,
  });
  return g;
}

export function roundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  r = Math.min(r, w / 2, h / 2);
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// Loft: a smooth skin through cross-sections placed along a path.
// sections: [{p:[x,y,z], rx, rz, e (superellipse exponent, 2 = ellipse), tw (twist), fz (front scale), bz (back scale)}]
// The ring's local X axis stays as close to `side` as it can; local Z completes the frame.
export function loft(sections, { radial = 28, sub = 6, side = [1, 0, 0], capStart = true, capEnd = true } = {}) {
  const pts = sections.map((s) => new THREE.Vector3(...s.p));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const n = (sections.length - 1) * sub + 1;
  const pos = [], uv = [], idx = [];
  const sideV = new THREE.Vector3(...side).normalize();
  const T = new THREE.Vector3(), X = new THREE.Vector3(), Z = new THREE.Vector3(), C = new THREE.Vector3();
  const cr = (a, b, c, d, t) => { // catmull-rom scalar
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  };
  const val = (key, def, i, f) => {
    const g = (j) => { const s = sections[clamp(j, 0, sections.length - 1)]; return s[key] === undefined ? def : s[key]; };
    return cr(g(i - 1), g(i), g(i + 1), g(i + 2), f);
  };
  for (let k = 0; k < n; k++) {
    const u = k / (n - 1);
    const fi = u * (sections.length - 1);
    const i = Math.min(Math.floor(fi), sections.length - 2), f = fi - i;
    // point by section index (not arc length) so radii line up with centres
    const a = pts[Math.max(i - 1, 0)], b = pts[i], c = pts[i + 1], d = pts[Math.min(i + 2, pts.length - 1)];
    C.set(cr(a.x, b.x, c.x, d.x, f), cr(a.y, b.y, c.y, d.y, f), cr(a.z, b.z, c.z, d.z, f));
    const f2 = Math.min(f + 0.02, 1), f1 = Math.max(f - 0.02, 0);
    T.set(cr(a.x, b.x, c.x, d.x, f2) - cr(a.x, b.x, c.x, d.x, f1), cr(a.y, b.y, c.y, d.y, f2) - cr(a.y, b.y, c.y, d.y, f1), cr(a.z, b.z, c.z, d.z, f2) - cr(a.z, b.z, c.z, d.z, f1));
    if (T.lengthSq() < 1e-12) T.set(0, 1, 0);
    T.normalize();
    X.copy(sideV).addScaledVector(T, -sideV.dot(T));
    if (X.lengthSq() < 1e-8) X.set(0, 0, 1).addScaledVector(T, -T.z);
    X.normalize();
    Z.crossVectors(X, T).normalize();
    const rx = Math.max(val('rx', 0.1, i, f), 0.0005), rz = Math.max(val('rz', 0.1, i, f), 0.0005);
    const e = Math.max(val('e', 2, i, f), 1.2), tw = val('tw', 0, i, f);
    const fz = val('fz', 1, i, f), bz = val('bz', 1, i, f);
    for (let j = 0; j <= radial; j++) {
      const th = (j / radial) * TAU + tw;
      const cs = Math.cos(th), sn = Math.sin(th);
      const m = Math.pow(Math.pow(Math.abs(cs), e) + Math.pow(Math.abs(sn), e), -1 / e);
      const lx = cs * m * rx;
      const lz = sn * m * rz * (sn > 0 ? fz : bz);
      pos.push(C.x + X.x * lx + Z.x * lz, C.y + X.y * lx + Z.y * lz, C.z + X.z * lx + Z.z * lz);
      uv.push(j / radial, u);
    }
  }
  const row = radial + 1;
  for (let k = 0; k < n - 1; k++) for (let j = 0; j < radial; j++) {
    const a = k * row + j, b = a + 1, c = a + row, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const cap = (k, flip) => {
    const base = pos.length / 3;
    let cx = 0, cy = 0, cz = 0;
    for (let j = 0; j < radial; j++) { const o = (k * row + j) * 3; cx += pos[o]; cy += pos[o + 1]; cz += pos[o + 2]; }
    pos.push(cx / radial, cy / radial, cz / radial); uv.push(0.5, k ? 1 : 0);
    for (let j = 0; j < radial; j++) {
      const a = k * row + j, b = a + 1;
      if (flip) idx.push(base, a, b); else idx.push(base, b, a);
    }
  };
  if (capStart) cap(0, true);
  if (capEnd) cap(n - 1, false);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // weld the seam normals
  const nrm = g.attributes.normal;
  for (let k = 0; k < n; k++) {
    const a = k * row, b = a + radial;
    const x = nrm.getX(a) + nrm.getX(b), y = nrm.getY(a) + nrm.getY(b), z = nrm.getZ(a) + nrm.getZ(b);
    const l = Math.hypot(x, y, z) || 1;
    nrm.setXYZ(a, x / l, y / l, z / l); nrm.setXYZ(b, x / l, y / l, z / l);
  }
  return g;
}

// soft cushion: a rounded box whose faces puff out and whose edges pinch like stitched fabric
export function cushion(w, h, d, { puff = 0.35, seg = 14, r = 0.04, sag = 0, seed = 1, wrinkle = 0.004 } = {}) {
  const g = new RoundedBoxGeometry(w, h, d, 6, Math.min(r, h / 2 - 1e-3)).clone();
  // RoundedBox has few face segments; subdivide by rebuilding from a denser box
  const dense = new THREE.BoxGeometry(w, h, d, seg, Math.max(4, Math.round(seg * h / w)), seg);
  const p = dense.attributes.position, R = rng(seed);
  const ph = [R() * 9, R() * 9, R() * 9];
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const nx = x / (w / 2), ny = y / (h / 2), nz = z / (d / 2);
    // round corners (superellipsoid projection)
    const e = 6;
    const m = Math.pow(Math.pow(Math.abs(nx), e) + Math.pow(Math.abs(ny), e) + Math.pow(Math.abs(nz), e), -1 / e);
    const k = lerp(1, m, 0.85);
    x *= k; y *= k; z *= k;
    // puff: thicker in the middle of the big faces
    const bulge = (1 - nx * nx) * (1 - nz * nz);
    y += Math.sign(ny) * Math.abs(ny) * bulge * puff * h * 0.5;
    y -= sag * bulge * (ny > 0 ? 1 : 0.2);
    // wrinkles
    y += Math.sin(x * 23 + ph[0]) * Math.sin(z * 19 + ph[1]) * wrinkle * (1 - bulge * 0.5);
    x += Math.sin(y * 31 + z * 17 + ph[2]) * wrinkle * 0.6;
    p.setXYZ(i, x, y, z);
  }
  dense.computeVertexNormals();
  g.dispose();
  return dense;
}

// assign UVs from world-ish position so a tiling texture keeps one scale across many boxes
// a throw pillow: two skins sewn at the rim, fat in the middle, pinched at the corners (lies in XY, thick along Z)
export function pillow(w, h, t, { seg = 32, pinch = 0.07, seed = 1 } = {}) {
  const pos = [], uv = [], idx = [], R = rng(seed), ph = [R() * 9, R() * 9, R() * 9], n = seg + 1;
  for (const side of [1, -1]) for (let j = 0; j <= seg; j++) for (let i = 0; i <= seg; i++) {
    const u = (i / seg) * 2 - 1, v = (j / seg) * 2 - 1;
    const x = u * (w / 2) * (1 - pinch * (1 - v * v)), y = v * (h / 2) * (1 - pinch * (1 - u * u)); // edges bow in between the corners
    const fill = Math.pow(1 - Math.pow(Math.abs(u), 2.6), 0.55) * Math.pow(1 - Math.pow(Math.abs(v), 2.6), 0.55);
    // stuffing never sits evenly, and the cover pulls into faint folds toward each corner
    const lump = 1 + Math.sin(u * 5 + ph[0]) * Math.sin(v * 4 + ph[1]) * 0.06 + Math.sin((Math.abs(u) - Math.abs(v)) * 16 + ph[2]) * 0.035 * Math.abs(u * v);
    pos.push(x, y, side * (t / 2) * fill * lump); uv.push((u + 1) / 2, (v + 1) / 2);
  }
  for (let sd = 0; sd < 2; sd++) for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) {
    const a = sd * n * n + j * n + i, b = a + 1, c = a + n, d = c + 1;
    if (sd === 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export function boxUV(geo, metres = 1, offset = [0, 0, 0]) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  const p = g.attributes.position, n = g.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const x = p.getX(i) + offset[0], y = p.getY(i) + offset[1], z = p.getZ(i) + offset[2];
    let u, v;
    if (ay >= ax && ay >= az) { u = x; v = -z; } else if (ax >= az) { u = z * (n.getX(i) > 0 ? -1 : 1); v = y; } else { u = x * (n.getZ(i) > 0 ? 1 : -1); v = y; }
    uv[i * 2] = u / metres; uv[i * 2 + 1] = v / metres;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

// bake a transform into a clone
export function xf(geo, { p = [0, 0, 0], r = [0, 0, 0], s = 1 } = {}) {
  const g = geo.clone();
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...p),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),
    typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s));
  g.applyMatrix4(m);
  return g;
}

export function merge(list) {
  const clean = list.map((g) => {
    const c = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(c.attributes)) if (!['position', 'normal', 'uv'].includes(k)) c.deleteAttribute(k);
    if (!c.attributes.uv) c.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(c.attributes.position.count * 2), 2));
    if (!c.attributes.normal) c.computeVertexNormals();
    return c;
  });
  return mergeGeometries(clean, false);
}

// ---------- scene helpers ----------
export function add(parent, geo, mat, { p, r, s, name, cast = true, recv = true, order } = {}) {
  const m = new THREE.Mesh(geo, mat);
  if (p) m.position.set(p[0], p[1], p[2]);
  if (r) m.rotation.set(r[0], r[1], r[2]);
  if (s !== undefined) { if (typeof s === 'number') m.scale.setScalar(s); else m.scale.set(s[0], s[1], s[2]); }
  if (name) m.name = name;
  m.castShadow = cast; m.receiveShadow = recv;
  if (order !== undefined) m.renderOrder = order;
  parent.add(m);
  return m;
}

export function group(parent, { p, r, s, name } = {}) {
  const g = new THREE.Group();
  if (p) g.position.set(p[0], p[1], p[2]);
  if (r) g.rotation.set(r[0], r[1], r[2]);
  if (s !== undefined) { if (typeof s === 'number') g.scale.setScalar(s); else g.scale.set(s[0], s[1], s[2]); }
  if (name) g.name = name;
  if (parent) parent.add(g);
  return g;
}

// soft additive glow sprite (for bulbs, LEDs, neon halos)
let _glowTex = null;
export function glowTexture() {
  if (_glowTex) return _glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.12, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.16)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.03)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  _glowTex = new THREE.CanvasTexture(c);
  return _glowTex;
}
export function glow(parent, color, size, p, opacity = 1) {
  const m = new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const s = new THREE.Sprite(m);
  s.scale.setScalar(size);
  if (p) s.position.set(p[0], p[1], p[2]);
  s.renderOrder = 20;
  parent.add(s);
  return s;
}

// blob contact shadow decal (grounds small objects the shadow maps resolve poorly)
let _blobTex = null;
export function blobShadow(parent, w, d, p, opacity = 0.45) {
  if (!_blobTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.5, 'rgba(0,0,0,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    _blobTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: _blobTex, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.userData.blob = true; m.rotation.x = -Math.PI / 2;
  m.position.set(p[0], p[1] + 0.002, p[2]);
  m.renderOrder = 2;
  parent.add(m);
  m.userData.blob = true; return m;
}

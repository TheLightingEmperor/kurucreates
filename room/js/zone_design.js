// zone_design.js — Design & 3D: the maker's corner on the left wall.
// Workbench + pegboard, a printer that really prints, the real models (scrambler, flintlock, gauntlet),
// the Vanraj lightbox, an arcade cabinet for Dakiya, and three devices for the interfaces.
import * as THREE from 'three';
import { rbox, cyl, add, group, boxUV, merge, mergeGeometries, xf, rng, glow, tube, lathe, TAU, sphere, extrude, roundedRectShape, blobShadow, loft, clamp, lerp, smooth } from './kit.js';
import { canvas, tex, normalFromHeight, roundRect } from './tex.js';
import { FONT, BRAND } from './screens.js';

const WX = -3.6;                       // left wall surface
const HINDI = '"Kohinoor Devanagari", "Devanagari Sangam MN", "Noto Sans Devanagari", sans-serif';

// collect static geometry per material, then emit one mesh each.
// P(colour) marks plain painted plastic: all of it in a bucket shares ONE vertex-coloured mesh.
const P = (color) => ({ tint: color });
let _tintMat = null;
const _tc = new THREE.Color();
function mergeTinted(list) {
  const gs = list.map(([g, color]) => {
    const n = g.index ? g.toNonIndexed() : g.clone();
    for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k);
    if (!n.attributes.normal) n.computeVertexNormals();
    const cnt = n.attributes.position.count;
    if (!n.attributes.uv) n.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(cnt * 2), 2));
    _tc.set(color);
    const col = new Float32Array(cnt * 3);
    for (let i = 0; i < cnt; i++) { col[i * 3] = _tc.r; col[i * 3 + 1] = _tc.g; col[i * 3 + 2] = _tc.b; }
    n.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return n;
  });
  return mergeGeometries(gs, false);
}
function bucket(parent) {
  const map = new Map(), tinted = [];
  return {
    put(mat, geo, o) { const g = o ? xf(geo, o) : geo; if (mat.tint !== undefined) { tinted.push([g, mat.tint]); return this; } let a = map.get(mat); if (!a) map.set(mat, a = []); a.push(g); return this; },
    flush(opts) {
      const out = [];
      for (const [mat, list] of map) out.push(add(parent, merge(list), mat, opts));
      if (tinted.length) out.push(add(parent, mergeTinted(tinted), _tintMat, opts));
      map.clear(); tinted.length = 0; return out;
    },
  };
}

// plain Float32 copy of an attribute (handles quantised / normalised glTF data)
function f32(attr, n) {
  const a = new Float32Array(attr.count * n);
  for (let i = 0; i < attr.count; i++) { a[i * n] = attr.getX(i); a[i * n + 1] = attr.getY(i); if (n > 2) a[i * n + 2] = attr.getZ(i); }
  return new THREE.BufferAttribute(a, n);
}
// collapse a loaded model into one mesh per material, in the space of `root`
function bakeByMaterial(root, filter) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), m = new THREE.Matrix4();
  const byMat = new Map();
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material)) return;
    for (let q = o; q && q !== root.parent; q = q.parent) if (!q.visible) return;
    if (filter && !filter(o)) return;
    const src = o.geometry, g = new THREE.BufferGeometry();
    g.setAttribute('position', f32(src.attributes.position, 3));
    if (src.attributes.normal) g.setAttribute('normal', f32(src.attributes.normal, 3));
    g.setAttribute('uv', src.attributes.uv ? f32(src.attributes.uv, 2) : new THREE.BufferAttribute(new Float32Array(src.attributes.position.count * 2), 2));
    const n = src.attributes.position.count;
    let idx = src.index ? Array.from(src.index.array) : Array.from({ length: n }, (_, i) => i);
    m.multiplyMatrices(inv, o.matrixWorld);
    if (m.determinant() < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
    g.setIndex(idx);
    g.applyMatrix4(m);
    if (!src.attributes.normal) g.computeVertexNormals();
    let a = byMat.get(o.material); if (!a) byMat.set(o.material, a = []); a.push(g);
  });
  const out = new THREE.Group();
  for (const [mat, list] of byMat) {
    const mesh = new THREE.Mesh(mergeGeometries(list, false), mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    out.add(mesh);
    list.forEach((g) => g.dispose());
  }
  return out;
}
function tameMaterials(root) { // transmission would cost a whole extra scene pass
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    for (const mt of ms) { if (mt && mt.emissiveIntensity > 1.2) mt.emissiveIntensity = 1.2; if (mt && mt.transmission > 0) { mt.transmission = 0; mt.transparent = true; mt.opacity = Math.min(mt.opacity, 0.38); mt.depthWrite = false; } }
  });
}

// engraved brass plate
function brassPlate(lines, w = 512, h = 128) {
  const [c, x] = canvas(w, h);
  const g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#c9a25a'); g.addColorStop(0.5, '#b08a48'); g.addColorStop(1, '#8f6c34');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(255,240,200,${0.02 + (i % 5) * 0.008})`; x.fillRect(0, (i * 37) % h, w, 1); }
  x.strokeStyle = 'rgba(40,24,6,0.55)'; x.lineWidth = 2; x.strokeRect(7, 7, w - 14, h - 14);
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(32,18,4,0.88)';
  lines.forEach(([txt, font, y]) => { x.font = font; x.fillText(txt, w / 2, h * y); });
  for (const [sx, sy] of [[16, 16], [w - 16, 16], [16, h - 16], [w - 16, h - 16]]) { x.beginPath(); x.arc(sx, sy, 4, 0, 7); x.fillStyle = 'rgba(60,40,10,0.8)'; x.fill(); }
  return new THREE.MeshStandardMaterial({ map: tex(c, { wrap: false }), metalness: 0.9, roughness: 0.34 });
}

export async function buildDesign(ctx) {
  const { M, room } = ctx;
  const R = rng(404);
  const zg = group(room, { name: 'zoneDesign' });
  const S = ctx.screens;
  const itemHit = (obj, id, label) => ctx.hit(obj, { id: `item:${id}`, label, cursor: 'pointer' });

  // ---------- shared materials ----------
  const hammer = M.paint(0x2c4257, 0.5, 0.35);          // blue-grey machine paint
  _tintMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, roughnessMap: M.D.smudgeR });
  const dkPlastic = M.paint(0x1b1d21, 0.5);
  const [lc, lx] = canvas(8, 64);
  { const im = lx.createImageData(8, 64); for (let y = 0; y < 64; y++) for (let i = 0; i < 8; i++) { const v = (0.5 + 0.5 * Math.sin((y / 64) * TAU * 4)) * 255, o = (y * 8 + i) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = v; im.data[o + 3] = 255; } lx.putImageData(im, 0, 0); }
  const layerN = tex(normalFromHeight(lc, 1.6), { srgb: false });
  const filament = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.4, normalMap: layerN, normalScale: new THREE.Vector2(0.8, 0.8), envMapIntensity: 0.8 });
  const filBlue = filament(0x4f86e0), filBone = filament(0xd9d2c2), filGraphite = filament(0x2a2c30);

  // =====================================================================
  // WORKBENCH
  // =====================================================================
  const BZ0 = 0.70, BZ1 = 2.08, BZC = (BZ0 + BZ1) / 2, BL = BZ1 - BZ0, BD = 0.65, BH = 0.9, BX = WX + 0.02 + BD / 2;
  const benchG = group(zg, { name: 'workbench' });
  add(benchG, xf(boxUV(rbox(BL, 0.046, BD, 0.008, 2), 0.5), { r: [0, Math.PI / 2, 0], p: [BX, BH - 0.023, BZC] }), M.oak, { name: 'benchTop' });
  {
    const B = bucket(benchG);
    const lh = BH - 0.046;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const lxp = BX + sx * (BD / 2 - 0.045), lzp = BZC + sz * (BL / 2 - 0.05);
      B.put(M.steel, rbox(0.045, lh - 0.02, 0.045, 0.005, 2), { p: [lxp, lh / 2 + 0.01, lzp] });
      B.put(P(0x17181a), cyl(0.02, 0.024, 0.02, 12), { p: [lxp, 0.01, lzp] });
      B.put(M.steel, rbox(0.07, 0.006, 0.07, 0.002, 1), { p: [lxp, lh - 0.003, lzp] });
    }
    for (const sx of [-1, 1]) for (const y of [0.2, lh - 0.04]) B.put(M.steel, rbox(0.028, 0.05, BL - 0.1, 0.004, 1), { p: [BX + sx * (BD / 2 - 0.045), y, BZC] });
    for (const sz of [-1, 1]) for (const y of [0.2, lh - 0.04]) B.put(M.steel, rbox(BD - 0.09, 0.05, 0.028, 0.004, 1), { p: [BX, y, BZC + sz * (BL / 2 - 0.05)] });
    // bolts on the frame faces
    for (const sz of [-1, 1]) for (const y of [0.2, lh - 0.04]) B.put(M.chrome, cyl(0.006, 0.006, 0.006, 6), { p: [BX + BD / 2 - 0.02, y, BZC + sz * (BL / 2 - 0.05)], r: [0, 0, Math.PI / 2] });
    // lower shelf
    B.put(M.plywood, boxUV(rbox(BD - 0.07, 0.018, BL - 0.08, 0.004, 1), 0.8), { p: [BX, 0.234, BZC] });

    // drawer unit hung under the top (right end)
    const dz = 1.80, dy = lh - 0.135;
    B.put(hammer, rbox(0.56, 0.21, 0.46, 0.006, 2), { p: [BX, dy, dz] });
    for (const yy of [dy + 0.052, dy - 0.052]) {
      B.put(M.paint(0x34506b, 0.45, 0.35), rbox(0.012, 0.094, 0.43, 0.004, 2), { p: [BX + 0.284, yy, dz] });
      B.put(M.alu, rbox(0.014, 0.012, 0.15, 0.004, 1), { p: [BX + 0.297, yy + 0.02, dz] });
      B.put(P(0xe6dfcf), rbox(0.002, 0.022, 0.05, 0.0005, 1), { p: [BX + 0.291, yy - 0.018, dz + 0.13] });
    }

    // parts bins on the lower shelf (open toward the room)
    const binGeo = (w, h, d) => merge([
      xf(rbox(w, 0.004, d, 0.001, 1), { p: [0, 0.002, 0] }), xf(rbox(w, h, 0.004, 0.001, 1), { p: [0, h / 2, -d / 2 + 0.002] }),
      xf(rbox(0.004, h, d, 0.001, 1), { p: [-w / 2 + 0.002, h / 2, 0] }), xf(rbox(0.004, h, d, 0.001, 1), { p: [w / 2 - 0.002, h / 2, 0] }),
      xf(rbox(w, h * 0.5, 0.004, 0.001, 1), { p: [0, h * 0.23, d / 2 + 0.014], r: [-0.5, 0, 0] }),
    ]);
    const binCols = [0x2f4a6b, 0x8a8d91, 0xa5502f];
    const bg = binGeo(0.142, 0.115, 0.24);
    for (let i = 0; i < 6; i++) {
      const z = BZ0 + 0.14 + i * 0.152, c = binCols[(i * 2 + 1) % 3];
      B.put(P(c), bg, { p: [BX + 0.12, 0.244, z], r: [0, Math.PI / 2 + R.range(-0.03, 0.03), 0] });
      B.put(P(0xe6dfcf), rbox(0.002, 0.022, 0.07, 0.0005, 1), { p: [BX + 0.262, 0.262, z], r: [0, 0, -0.5] });
      if (i === 1 || i === 2 || i === 4) B.put(P(binCols[i % 3]), bg, { p: [BX + 0.1, 0.362, z + R.range(-0.006, 0.006)], r: [0, Math.PI / 2, 0] });
      // something in each: bolts, a wire coil, heat-set inserts
      if (i % 3 === 0) for (let k = 0; k < 9; k++) B.put(M.chrome, cyl(0.004, 0.004, 0.028, 6), { p: [BX + 0.12 + R.range(-0.08, 0.1), 0.256 + R() * 0.012, z + R.range(-0.05, 0.05)], r: [R() * 3, R() * 3, Math.PI / 2] });
      if (i % 3 === 1) B.put(M.copper, new THREE.TorusGeometry(0.04, 0.009, 8, 24), { p: [BX + 0.14, 0.262, z], r: [Math.PI / 2 - 0.2, 0, 0] });
      if (i % 3 === 2) for (let k = 0; k < 12; k++) B.put(M.brass, cyl(0.004, 0.004, 0.006, 8), { p: [BX + 0.12 + R.range(-0.08, 0.1), 0.254 + R() * 0.008, z + R.range(-0.05, 0.05)], r: [R() * 3, 0, R() * 3] });
    }
    // steel toolbox
    const tbz = BZ1 - 0.2, tbM = M.paint(0x8a2a22, 0.42, 0.4);
    B.put(tbM, rbox(0.21, 0.13, 0.4, 0.008, 2), { p: [BX + 0.08, 0.309, tbz] });
    B.put(tbM, rbox(0.215, 0.035, 0.405, 0.01, 2), { p: [BX + 0.08, 0.39, tbz] });
    for (const sz of [-0.13, 0.13]) B.put(M.alu, rbox(0.006, 0.04, 0.03, 0.002, 1), { p: [BX + 0.187, 0.365, tbz + sz] });
    B.put(M.black, tube([[BX + 0.08, 0.407, tbz - 0.09], [BX + 0.08, 0.432, tbz - 0.07], [BX + 0.08, 0.432, tbz + 0.07], [BX + 0.08, 0.407, tbz + 0.09]], 0.007, 8, 24));

    // ---- on the top: vise ----
    const vx = BX + BD / 2 - 0.085, vz = 1.96, vy = BH;
    B.put(hammer, rbox(0.1, 0.018, 0.1, 0.005, 2), { p: [vx - 0.01, vy + 0.009, vz] });
    B.put(hammer, rbox(0.036, 0.078, 0.086, 0.008, 2), { p: [vx - 0.03, vy + 0.055, vz] });
    B.put(hammer, rbox(0.05, 0.012, 0.07, 0.004, 1), { p: [vx - 0.04, vy + 0.098, vz] }); // anvil
    B.put(hammer, rbox(0.15, 0.03, 0.04, 0.006, 2), { p: [vx + 0.03, vy + 0.042, vz] });
    B.put(hammer, rbox(0.03, 0.072, 0.086, 0.008, 2), { p: [vx + 0.042, vy + 0.06, vz] });
    for (const jx of [-0.01, 0.025]) B.put(M.steel, rbox(0.005, 0.022, 0.082, 0.001, 1), { p: [vx + jx, vy + 0.084, vz] });
    B.put(M.chrome, cyl(0.007, 0.007, 0.09, 12), { p: [vx + 0.1, vy + 0.042, vz], r: [0, 0, Math.PI / 2] });
    B.put(M.chrome, cyl(0.0042, 0.0042, 0.12, 8), { p: [vx + 0.135, vy + 0.042, vz + 0.012], r: [Math.PI / 2 - 0.35, 0, 0] });
    for (const s of [-1, 1]) B.put(M.chrome, sphere(0.0075, 10, 8), { p: [vx + 0.135, vy + 0.042 + s * 0.02, vz + 0.012 + s * 0.056] });
    B.put(hammer, rbox(0.05, 0.07, 0.06, 0.006, 1), { p: [BX + BD / 2 - 0.02, vy - 0.06, vz] });   // clamp under the edge
    B.put(M.chrome, cyl(0.006, 0.006, 0.06, 8), { p: [BX + BD / 2 - 0.03, vy - 0.11, vz] });

    // ---- soldering station ----
    const sx0 = WX + 0.16, sz0 = 2.0;
    B.put(M.paint(0x24364a, 0.5, 0.2), rbox(0.13, 0.085, 0.11, 0.008, 2), { p: [sx0, BH + 0.0425, sz0] });
    B.put(M.alu, cyl(0.014, 0.016, 0.014, 20), { p: [sx0 + 0.07, BH + 0.035, sz0 - 0.025], r: [0, 0, Math.PI / 2] });
    B.put(M.blackGloss, rbox(0.003, 0.028, 0.045, 0.001, 1), { p: [sx0 + 0.0655, BH + 0.058, sz0 + 0.02] });
    const ix = WX + 0.36, iz = 1.99;                           // iron stand
    B.put(M.black, rbox(0.075, 0.012, 0.12, 0.004, 2), { p: [ix, BH + 0.006, iz] });
    B.put(P(0xc9a43a), rbox(0.045, 0.01, 0.04, 0.004, 2), { p: [ix, BH + 0.016, iz + 0.035] });
    const coil = [], dir = new THREE.Vector3(0.0, 0.6, -0.8).normalize(), n1 = new THREE.Vector3(1, 0, 0), n2 = new THREE.Vector3().crossVectors(dir, n1);
    for (let i = 0; i <= 110; i++) { const u = i / 110, a = u * TAU * 11, rr = lerp(0.013, 0.008, u); coil.push(new THREE.Vector3(ix, BH + 0.03, iz - 0.005).addScaledVector(dir, u * 0.075).addScaledVector(n1, Math.cos(a) * rr).addScaledVector(n2, Math.sin(a) * rr)); }
    B.put(M.chrome, tube(coil, 0.0012, 4, 330));
    B.put(M.chrome, cyl(0.002, 0.002, 0.03, 6), { p: [ix, BH + 0.02, iz - 0.005] });
    const iq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir), ie = new THREE.Euler().setFromQuaternion(iq);
    const ipos = (d) => { const v = new THREE.Vector3(ix, BH + 0.03, iz - 0.005).addScaledVector(dir, d); return [v.x, v.y, v.z]; };
    B.put(M.chrome, cyl(0.003, 0.0012, 0.07, 8), { p: ipos(0.045), r: [ie.x, ie.y, ie.z] });
    B.put(P(0x2c5fa8), lathe([[0.006, 0], [0.011, 0.012], [0.0105, 0.06], [0.0085, 0.1], [0.006, 0.105]], 14, true, 3), { p: ipos(-0.105), r: [ie.x, ie.y, ie.z] });
    B.put(P(0x17181a), tube([ipos(-0.105), [ix + 0.01, BH + 0.004, iz + 0.11], [ix - 0.08, BH + 0.004, iz + 0.07], [sx0 + 0.03, BH + 0.02, sz0 + 0.056]], 0.0025, 5, 30));
    glow(benchG, 0xff8a30, 0.03, [sx0 + 0.068, BH + 0.058, sz0 + 0.02], 0.9);
    // solder reel
    B.put(P(0xcfcac0), lathe([[0.006, 0], [0.024, 0], [0.024, 0.003], [0.008, 0.004], [0.008, 0.03], [0.024, 0.031], [0.024, 0.034], [0.006, 0.034]], 20), { p: [WX + 0.3, BH, 1.86] });
    B.put(M.paint(0x9a9da2, 0.3, 1), cyl(0.019, 0.019, 0.026, 20), { p: [WX + 0.3, BH + 0.017, 1.86] });

    // ---- cutting mat + hand tools ----
    const mz = 1.40, mxp = BX + 0.14;
    const [mc, mx2] = canvas(512, 768);
    mx2.fillStyle = '#1f4a3c'; mx2.fillRect(0, 0, 512, 768);
    mx2.strokeStyle = 'rgba(235,245,225,0.20)'; mx2.lineWidth = 1;
    for (let i = 0; i <= 30; i++) { mx2.beginPath(); mx2.moveTo(16 + i * 16, 16); mx2.lineTo(16 + i * 16, 752); mx2.stroke(); }
    for (let i = 0; i <= 46; i++) { mx2.beginPath(); mx2.moveTo(16, 16 + i * 16); mx2.lineTo(496, 16 + i * 16); mx2.stroke(); }
    mx2.strokeStyle = 'rgba(235,245,225,0.55)'; mx2.lineWidth = 1.5;
    for (let i = 0; i <= 6; i++) { mx2.beginPath(); mx2.moveTo(16 + i * 80, 16); mx2.lineTo(16 + i * 80, 752); mx2.stroke(); }
    for (let i = 0; i <= 9; i++) { mx2.beginPath(); mx2.moveTo(16, 16 + i * 80); mx2.lineTo(496, 16 + i * 80); mx2.stroke(); }
    mx2.beginPath(); mx2.moveTo(16, 752); mx2.lineTo(496, 272); mx2.moveTo(16, 752); mx2.lineTo(293, 272); mx2.stroke();
    mx2.fillStyle = 'rgba(235,245,225,0.7)'; mx2.font = `11px ${FONT.mono}`;
    for (let i = 0; i <= 6; i++) mx2.fillText(String(i * 5), 19 + i * 80, 12);
    for (let i = 0; i < 80; i++) { mx2.strokeStyle = `rgba(10,30,22,${0.15 + R() * 0.25})`; mx2.beginPath(); const a = R() * 512, b = R() * 768, l = R.range(20, 120), an = R() * 6.3; mx2.moveTo(a, b); mx2.lineTo(a + Math.cos(an) * l, b + Math.sin(an) * l); mx2.stroke(); }
    const matGeo = rbox(0.3, 0.003, 0.45, 0.0012, 1).clone();
    { const p = matGeo.attributes.position, uv = matGeo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 0.3 + 0.5, 0.5 - p.getZ(i) / 0.45); }
    add(benchG, matGeo, new THREE.MeshStandardMaterial({ map: tex(mc, { wrap: false }), roughness: 0.85 }), { p: [mxp, BH + 0.0015, mz], r: [0, 0.03, 0], cast: false });
    // calipers
    const cg = (o) => ({ p: [mxp + 0.06 + o[0], BH + 0.005 + (o[1] || 0), mz - 0.08 + o[2]], r: [0, 0.35, 0] });
    B.put(M.alu, rbox(0.012, 0.003, 0.2, 0.001, 1), cg([0, 0, 0]));
    B.put(M.alu, rbox(0.05, 0.003, 0.01, 0.001, 1), { p: [mxp + 0.045, BH + 0.005, mz - 0.166], r: [0, 0.35, 0] });
    B.put(P(0x1b1d21), rbox(0.03, 0.008, 0.04, 0.003, 1), { p: [mxp + 0.05, BH + 0.007, mz - 0.11], r: [0, 0.35, 0] });
    B.put(P(0xb8c4b4), rbox(0.014, 0.0005, 0.024, 0.0002, 1), { p: [mxp + 0.05, BH + 0.0112, mz - 0.11], r: [0, 0.35, 0] });
    // hobby knife, pencil, steel rule, loose screws
    B.put(M.alu, cyl(0.004, 0.004, 0.11, 10), { p: [mxp - 0.06, BH + 0.007, mz + 0.1], r: [Math.PI / 2, 0, 0.9] });
    B.put(M.chrome, rbox(0.006, 0.0006, 0.022, 0.0002, 1), { p: [mxp - 0.011, BH + 0.007, mz + 0.139], r: [0, 0.67, 0] });
    B.put(P(0xc79a2b), cyl(0.0035, 0.0035, 0.15, 6), { p: [mxp + 0.03, BH + 0.007, mz + 0.15], r: [Math.PI / 2, 0, -0.5] });
    B.put(M.alu, rbox(0.026, 0.001, 0.31, 0.0004, 1), { p: [mxp - 0.12, BH + 0.0038, mz + 0.02], r: [0, -0.04, 0] });
    for (let k = 0; k < 10; k++) B.put(M.chrome, cyl(0.0022, 0.0022, 0.012, 6), { p: [mxp + R.range(-0.1, 0.1), BH + 0.0055, mz + R.range(0.16, 0.21)], r: [Math.PI / 2, 0, R() * 3] });
    B.flush();
  }

  // =====================================================================
  // PEGBOARD + SHELF (wall above the bench, left half)
  // =====================================================================
  const PZ = 1.10, PY = 1.47, PW = 0.72, PH = 0.78;
  const pg = group(zg, { p: [WX + 0.022, PY, PZ], r: [0, Math.PI / 2, 0], name: 'pegboard' }); // local x = viewer's right, z = out of the wall
  {
    const cw = 1024, ch = Math.round(1024 * PH / PW);
    const [pc, px] = canvas(cw, ch), [hc, hx] = canvas(cw, ch);
    px.fillStyle = '#b4afa3'; px.fillRect(0, 0, cw, ch);
    for (let i = 0; i < 2600; i++) { px.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '90,80,60'},${R() * 0.05})`; px.fillRect(R() * cw, R() * ch, R.range(2, 30), 1); }
    hx.fillStyle = 'rgb(200,0,0)'; hx.fillRect(0, 0, cw, ch);
    const pitch = 0.0254 / PW * cw, cols = Math.floor(PW / 0.0254) - 1, rows = Math.floor(PH / 0.0254) - 1;
    const ox = (cw - (cols - 1) * pitch) / 2, oy = (ch - (rows - 1) * pitch) / 2;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const hx0 = ox + i * pitch, hy0 = oy + j * pitch;
      px.beginPath(); px.arc(hx0, hy0, 4.4, 0, 7); px.fillStyle = '#17150f'; px.fill();
      px.beginPath(); px.arc(hx0, hy0 + 0.8, 5.2, 0, 7); px.strokeStyle = 'rgba(60,50,35,0.35)'; px.lineWidth = 1; px.stroke();
      hx.beginPath(); hx.arc(hx0, hy0, 5, 0, 7); hx.fillStyle = 'rgb(20,0,0)'; hx.fill();
    }
    const pmat = new THREE.MeshStandardMaterial({ map: tex(pc, { wrap: false }), normalMap: tex(normalFromHeight(hc, 2.4), { srgb: false, wrap: false }), roughness: 0.72 });
    add(pg, new THREE.PlaneGeometry(PW, PH), pmat, { p: [0, 0, 0.0085], cast: false, name: 'pegFace' });
    const B = bucket(pg);
    B.put(P(0xa8a398), rbox(PW, PH, 0.008, 0.002, 1), { p: [0, 0, 0.004] });
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) { B.put(M.chrome, cyl(0.007, 0.007, 0.004, 10), { p: [sx * (PW / 2 - 0.03), sy * (PH / 2 - 0.03), 0.0095], r: [Math.PI / 2, 0, 0] }); B.put(P(0xcfcac0), cyl(0.01, 0.01, 0.02, 8), { p: [sx * (PW / 2 - 0.03), sy * (PH / 2 - 0.03), -0.008], r: [Math.PI / 2, 0, 0] }); }
    const hook = (x, y, len = 0.035) => B.put(M.chrome, tube([[x, y - 0.012, 0.008], [x, y, 0.012], [x, y, len], [x, y + 0.012, len + 0.004]], 0.0018, 5, 14));

    // screwdriver rail
    B.put(P(0x1b1d21), rbox(0.27, 0.018, 0.034, 0.004, 1), { p: [-0.19, 0.2, 0.03] });
    const sdCols = [0xb5382e, 0x2c4c7c, 0xb5382e, 0xc7922b, 0x2c4c7c];
    for (let i = 0; i < 5; i++) {
      const x = -0.3 + i * 0.055, hl = 0.09 - i * 0.006, sl = 0.13 - i * 0.014, hr = 0.0135 - i * 0.001;
      B.put(P(sdCols[i]), lathe([[hr * 0.6, 0], [hr, hl * 0.2], [hr * 0.82, hl * 0.45], [hr, hl - 0.02], [hr * 0.7, hl - 0.003], [0.0001, hl]], 14, true, 3), { p: [x, 0.21, 0.03], r: [0, 0, R.range(-0.03, 0.03)] });
      B.put(M.chrome, cyl(0.0028 - i * 0.0002, 0.0028 - i * 0.0002, sl, 8), { p: [x, 0.21 - sl / 2, 0.03] });
    }
    // pliers + side cutters
    const pliers = (x, y, rot, s, gripCol) => {
      const o = (g) => xf(xf(g, { s }), { r: [0, 0, rot], p: [x, y, 0.02] });
      for (const sd of [-1, 1]) {
        B.put(M.steel, o(xf(rbox(0.008, 0.055, 0.006, 0.002, 1), { p: [sd * 0.0036, 0.03, 0], r: [0, 0, sd * 0.05] })));
        const path = [[sd * 0.004, -0.004, 0], [sd * 0.011, -0.035, 0], [sd * 0.02, -0.08, 0], [sd * 0.022, -0.125, 0]];
        B.put(M.steel, o(tube(path.slice(0, 3), 0.0034, 6, 10)));
        B.put(P(gripCol), o(tube(path.slice(1), 0.0058, 8, 14)));
      }
      B.put(M.chrome, o(xf(cyl(0.008, 0.008, 0.009, 12), { r: [Math.PI / 2, 0, 0] })));
      hook(x - 0.0, y + 0.012 * s, 0.03);
    };
    pliers(0.1, 0.21, 0.07, 1, 0x24507f);
    pliers(0.2, 0.22, -0.05, 0.8, 0xb5382e);
    // combination wrenches
    for (let i = 0; i < 3; i++) {
      const x = 0.285 + i * 0.0, L = 0.13 - i * 0.02; // stacked diagonally below
      const wx = 0.27 + i * 0.035, wy = 0.2 - i * 0.008;
      const o = (g) => xf(g, { r: [0, 0, R.range(-0.05, 0.05)], p: [wx, wy - L / 2, 0.016] });
      B.put(M.chrome, o(rbox(0.01, L, 0.0035, 0.0015, 1)));
      B.put(M.chrome, o(xf(new THREE.TorusGeometry(0.0095, 0.0036, 8, 18), { p: [0, L / 2 + 0.008, 0] })));
      for (const sd of [-1, 1]) B.put(M.chrome, o(xf(rbox(0.0055, 0.017, 0.0035, 0.0015, 1), { p: [sd * 0.0075, -L / 2 - 0.007, 0], r: [0, 0, sd * -0.12] })));
      hook(wx, wy + 0.008, 0.026);
      void x;
    }
    // hammer
    {
      const hx0 = -0.08, hy0 = -0.01;
      B.put(M.oak, loft([{ p: [hx0, hy0 - 0.25, 0.024], rx: 0.014, rz: 0.01 }, { p: [hx0, hy0 - 0.14, 0.024], rx: 0.011, rz: 0.009 }, { p: [hx0, hy0, 0.024], rx: 0.011, rz: 0.008 }], { radial: 12, sub: 4 }));
      B.put(M.steel, rbox(0.05, 0.027, 0.025, 0.005, 2), { p: [hx0 + 0.005, hy0 + 0.006, 0.024] });
      B.put(M.steel, cyl(0.0145, 0.0135, 0.022, 14), { p: [hx0 + 0.04, hy0 + 0.006, 0.024], r: [0, 0, Math.PI / 2] });
      B.put(M.steel, rbox(0.04, 0.012, 0.022, 0.004, 1), { p: [hx0 - 0.036, hy0 + 0.012, 0.024], r: [0, 0, -0.35] });
      hook(hx0 - 0.02, hy0 - 0.01, 0.04); hook(hx0 + 0.022, hy0 - 0.01, 0.04);
    }
    // try square
    B.put(M.alu, rbox(0.17, 0.03, 0.0016, 0.0005, 1), { p: [0.12, -0.03, 0.014] });
    B.put(M.walnut, rbox(0.022, 0.11, 0.014, 0.003, 1), { p: [0.035, -0.07, 0.016] });
    for (const yy of [-0.035, -0.105]) B.put(M.brass, cyl(0.004, 0.004, 0.016, 8), { p: [0.035, yy, 0.016], r: [Math.PI / 2, 0, 0] });
    hook(0.1, -0.022, 0.024);
    // tape rolls on a peg
    B.put(M.chrome, cyl(0.004, 0.004, 0.085, 8), { p: [0.27, -0.1, 0.05], r: [Math.PI / 2 - 0.08, 0, 0] });
    const ring = (ri, ro, w) => lathe([[ri, 0], [ro, 0], [ro, w], [ri, w], [ri, 0]], 28);
    B.put(P(0x3d6fb5), ring(0.02, 0.036, 0.024), { p: [0.27, -0.118, 0.022], r: [Math.PI / 2, 0, 0] });
    B.put(P(0xb8862f), ring(0.02, 0.03, 0.02), { p: [0.27, -0.114, 0.05], r: [Math.PI / 2, 0, 0] });
    // scissors
    {
      const sx = -0.27, sy = -0.07;
      for (const sd of [-1, 1]) {
        B.put(P(0xc45a23), new THREE.TorusGeometry(0.013, 0.0035, 6, 18), { p: [sx + sd * 0.014, sy - 0.1, 0.016], s: [1, 1.25, 1] });
        B.put(M.chrome, rbox(0.008, 0.105, 0.0015, 0.0006, 1), { p: [sx + sd * 0.004, sy - 0.035, 0.016], r: [0, 0, sd * -0.11] });
      }
      B.put(M.chrome, cyl(0.003, 0.003, 0.005, 8), { p: [sx, sy - 0.045, 0.017], r: [Math.PI / 2, 0, 0] });
      hook(sx - 0.014, sy - 0.088, 0.024);
    }
    // hex keys fanned in a holder
    B.put(P(0x8a2a22), rbox(0.075, 0.022, 0.014, 0.004, 1), { p: [-0.16, -0.255, 0.02] });
    for (let i = 0; i < 6; i++) {
      const x = -0.19 + i * 0.012, L = 0.05 + i * 0.012, r = 0.0012 + i * 0.0003;
      B.put(M.steel, tube([[x, -0.25, 0.02], [x, -0.25 + L, 0.02], [x + 0.004, -0.25 + L + 0.004, 0.02], [x + 0.018 + i * 0.002, -0.25 + L + 0.004, 0.02]], r, 5, 12, false, 0.1));
    }
    // mini bins along the bottom
    const mb = merge([xf(rbox(0.085, 0.003, 0.06, 0.001, 1), { p: [0, 0.0015, 0] }), xf(rbox(0.085, 0.05, 0.003, 0.001, 1), { p: [0, 0.025, -0.0285] }), xf(rbox(0.003, 0.05, 0.06, 0.001, 1), { p: [-0.041, 0.025, 0] }), xf(rbox(0.003, 0.05, 0.06, 0.001, 1), { p: [0.041, 0.025, 0] }), xf(rbox(0.085, 0.026, 0.003, 0.001, 1), { p: [0, 0.013, 0.0285] })]);
    [0x2f4a6b, 0xa5502f, 0x8a8d91, 0x2f4a6b].forEach((c, i) => B.put(P(c), mb, { p: [0.02 + i * 0.092, -0.345, 0.04] }));
    // enamel sign
    const [sc, sx2] = canvas(512, 96);
    sx2.fillStyle = '#101820'; sx2.fillRect(0, 0, 512, 96); sx2.strokeStyle = BRAND.design; sx2.lineWidth = 4; sx2.strokeRect(6, 6, 500, 84);
    sx2.fillStyle = '#e9e4d8'; sx2.font = `52px ${FONT.disp}`; sx2.textAlign = 'center'; sx2.textBaseline = 'middle'; sx2.fillText('MEASURE TWICE · PRINT ONCE', 256, 52);
    add(pg, new THREE.PlaneGeometry(0.34, 0.064), new THREE.MeshStandardMaterial({ map: tex(sc, { wrap: false }), roughness: 0.35, metalness: 0.2 }), { p: [0.02, 0.335, 0.012], r: [0, 0, -0.012], cast: false });
    B.put(M.steel, rbox(0.345, 0.069, 0.003, 0.001, 1), { p: [0.02, 0.335, 0.0095], r: [0, 0, -0.012] });

    // shelf above, with spools and the LED strip underneath
    const shY = PH / 2 + 0.075;
    B.put(M.oak, boxUV(rbox(PW + 0.04, 0.028, 0.21, 0.006, 2), 0.7), { p: [0, shY, 0.1] });
    for (const sx of [-0.27, 0.27]) { B.put(M.steel, rbox(0.022, 0.16, 0.006, 0.002, 1), { p: [sx, shY - 0.09, 0.001] }); B.put(M.steel, rbox(0.022, 0.006, 0.18, 0.002, 1), { p: [sx, shY - 0.017, 0.09] }); B.put(M.steel, rbox(0.016, 0.005, 0.2, 0.002, 1), { p: [sx, shY - 0.09, 0.085], r: [-0.74, 0, 0] }); }
    B.put(M.alu, rbox(PW - 0.04, 0.008, 0.016, 0.002, 1), { p: [0, shY - 0.018, 0.185] });
    const ledMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.43, 0.66, 1.0).multiplyScalar(1.9) });
    add(pg, rbox(PW - 0.06, 0.003, 0.009, 0.001, 1), ledMat, { p: [0, shY - 0.0235, 0.185], cast: false });
    const spill = glow(pg, BRAND.design, 1, [0, PH / 2 - 0.1, 0.02], 0.13); spill.scale.set(PW * 1.4, 0.5, 1);
    const [lbc, lbx] = canvas(256, 256);
    lbx.fillStyle = '#ece7da'; lbx.beginPath(); lbx.arc(128, 128, 126, 0, 7); lbx.fill();
    lbx.fillStyle = '#17181b'; lbx.beginPath(); lbx.arc(128, 128, 44, 0, 7); lbx.fill();
    lbx.fillStyle = BRAND.design; lbx.fillRect(18, 150, 220, 6);
    lbx.fillStyle = '#17181b'; lbx.font = `34px ${FONT.disp}`; lbx.textAlign = 'center'; lbx.fillText('PLA+  1.75', 128, 62); lbx.font = `13px ${FONT.mono}`; lbx.fillText('1 KG · 215°C · DRY ME', 128, 190); lbx.fillText('ROOM FILAMENT CO.', 128, 210);
    const labelMat = new THREE.MeshStandardMaterial({ map: tex(lbc, { wrap: false }), roughness: 0.8, transparent: true, alphaTest: 0.5 });
    const spool = (x, mat, rw, parent = pg, o = {}) => {
      const g = group(parent, { p: [x, shY + 0.014 + 0.1, 0.1], r: [Math.PI / 2, 0, R.range(-0.4, 0.4)], ...o });
      const fl = lathe([[0.027, 0], [0.1, 0], [0.1, 0.004], [0.027, 0.004], [0.027, 0]], 40);
      add(g, merge([xf(fl, { p: [0, -0.0325, 0] }), xf(fl, { p: [0, 0.0285, 0] }), xf(cyl(0.03, 0.03, 0.061, 24, true), {})]), M.blackMatte);
      const wg = lathe([[rw, -0.0285], [rw, 0.0285]], 48); { const uv = wg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 34); }
      add(g, wg, mat);
      add(g, new THREE.CircleGeometry(0.062, 32), labelMat, { p: [0, 0.0328, 0], r: [-Math.PI / 2, 0, 0], cast: false });
      return g;
    };
    spool(-0.24, filBlue, 0.086); spool(-0.02, filBone, 0.07);
    B.put(P(0xa98b64), rbox(0.21, 0.13, 0.17, 0.004, 1), { p: [0.24, shY + 0.079, 0.1], r: [0, 0.06, 0] });
    B.put(P(0xe6dfcf), rbox(0.1, 0.05, 0.001, 0.0004, 1), { p: [0.235, shY + 0.085, 0.186], r: [0, 0.06, 0] });
    B.put(P(0x8a6f48), rbox(0.212, 0.002, 0.05, 0.0005, 1), { p: [0.24, shY + 0.145, 0.1], r: [0, 0.06, 0] });
    B.flush();
    const led = new THREE.PointLight(new THREE.Color(0.43, 0.66, 1.0), 1.2, 3.5, 1.8);
    led.position.set(WX + 0.55, PY + shY - 0.16, PZ + 0.1); zg.add(led);
    ctx.lights.designLed = led;
  }

  // =====================================================================
  // 3D PRINTER (local: x = width, z = front → world +x)
  // =====================================================================
  {
    const pr = group(zg, { p: [BX - 0.02, BH, 0.955], r: [0, Math.PI / 2, 0], name: 'printer' });
    const B = bucket(pr), NY = 0.4, H = 0.13;
    B.put(P(0x1b1d21), rbox(0.4, 0.075, 0.4, 0.012, 3), { p: [0, 0.0495, 0] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      B.put(P(0x17181a), cyl(0.018, 0.02, 0.014, 12), { p: [sx * 0.16, 0.007, sz * 0.16] });
      B.put(M.alu, rbox(0.02, 0.385, 0.02, 0.002, 1), { p: [sx * 0.19, 0.087 + 0.1925, sz * 0.19] });
      B.put(P(0x1b1d21), rbox(0.034, 0.03, 0.034, 0.004, 1), { p: [sx * 0.19, 0.1, sz * 0.19] });
      B.put(P(0x1b1d21), rbox(0.034, 0.03, 0.034, 0.004, 1), { p: [sx * 0.19, 0.462, sz * 0.19] });
    }
    for (const s of [-1, 1]) { B.put(M.alu, rbox(0.36, 0.02, 0.02, 0.002, 1), { p: [0, 0.4695, s * 0.19] }); B.put(M.alu, rbox(0.02, 0.02, 0.36, 0.002, 1), { p: [s * 0.19, 0.4695, 0] }); }
    // z motion: lead screws + rods at the back
    for (const s of [-1, 1]) { B.put(M.chrome, cyl(0.004, 0.004, 0.37, 8), { p: [s * 0.12, 0.27, -0.165] }); B.put(M.chrome, cyl(0.005, 0.005, 0.37, 8), { p: [s * 0.165, 0.27, -0.165] }); B.put(M.black, rbox(0.042, 0.04, 0.042, 0.004, 1), { p: [s * 0.12, 0.107, -0.165] }); }
    // xy rails + steppers + belts
    for (const s of [-1, 1]) { B.put(M.chrome, cyl(0.005, 0.005, 0.36, 8), { p: [s * 0.165, 0.445, 0], r: [Math.PI / 2, 0, 0] }); B.put(M.black, rbox(0.042, 0.038, 0.042, 0.004, 1), { p: [s * 0.165, 0.44, -0.175] }); B.put(M.alu, cyl(0.007, 0.007, 0.012, 10), { p: [s * 0.165, 0.465, -0.175] }); B.put(P(0x17181a), rbox(0.0015, 0.006, 0.33, 0.0005, 1), { p: [s * 0.178, 0.455, 0.0] }); }
    // controls on the base front
    B.put(M.alu, cyl(0.013, 0.015, 0.012, 20), { p: [0.035, 0.05, 0.206], r: [Math.PI / 2, 0, 0] });
    B.put(M.black, rbox(0.016, 0.006, 0.004, 0.001, 1), { p: [0.12, 0.04, 0.2] });
    glow(pr, 0xff3b30, 0.02, [0.155, 0.05, 0.203], 0.9);
    // LED bar under the front beam
    add(pr, rbox(0.3, 0.004, 0.008, 0.001, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.95, 1).multiplyScalar(1.3) }), { p: [0, 0.458, 0.185], cast: false });
    glow(pr, 0xdfe8ff, 0.45, [0, 0.36, 0.1], 0.07);
    // spool on an outrigger arm (hangs past the end of the bench)
    B.put(M.alu, rbox(0.1, 0.02, 0.02, 0.003, 1), { p: [0.24, 0.31, -0.19] });
    B.put(M.chrome, cyl(0.006, 0.006, 0.1, 8), { p: [0.285, 0.31, -0.145], r: [Math.PI / 2, 0, 0] });
    B.flush();
    const sp = group(pr, { p: [0.285, 0.31, -0.105], name: 'printSpool' });
    {
      const fl = lathe([[0.027, 0], [0.082, 0], [0.082, 0.004], [0.027, 0.004], [0.027, 0]], 36);
      const g = merge([xf(fl, { p: [0, -0.031, 0] }), xf(fl, { p: [0, 0.027, 0] }), xf(cyl(0.03, 0.03, 0.058, 20, true), {})]);
      add(sp, xf(g, { r: [Math.PI / 2, 0, 0] }), M.blackMatte);
      const wg = lathe([[0.064, -0.027], [0.064, 0.027]], 40); { const uv = wg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 30); }
      add(sp, xf(wg, { r: [Math.PI / 2, 0, 0] }), filBlue);
      for (let i = 0; i < 3; i++) add(sp, cyl(0.012, 0.012, 0.064, 12), M.blackMatte, { p: [Math.cos(i * TAU / 3) * 0.046, Math.sin(i * TAU / 3) * 0.046, -0.002], r: [Math.PI / 2, 0, 0], cast: false });
    }
    add(pr, tube([[0.285, 0.374, -0.105], [0.27, 0.45, -0.11], [0.2, 0.487, -0.12]], 0.0012, 4, 14), filBlue, { cast: false });
    // status screen
    const sPr = S.add('d_printer', 256, 96, (g, t, w, h, s) => {
      g.fillStyle = '#06080c'; g.fillRect(0, 0, w, h);
      const p = s.prog || 0, done = p >= 1;
      g.fillStyle = BRAND.design; g.font = `bold 15px ${FONT.mono}`; g.textBaseline = 'top'; g.fillText('ROOM·CUBE', 10, 8);
      g.fillStyle = '#9aa0ab'; g.font = `11px ${FONT.mono}`; g.fillText(done ? 'done · remove part' : 'spiral_vase.gcode', 10, 30);
      g.strokeStyle = '#2a2f3a'; g.strokeRect(10.5, 50.5, 180, 12); g.fillStyle = done ? BRAND.lime : BRAND.design; g.fillRect(12, 52, 177 * p, 9);
      g.fillStyle = '#e8edf5'; g.font = `bold 16px ${FONT.mono}`; g.fillText(`${Math.round(p * 100)}%`, 200, 46);
      g.fillStyle = '#ff9a4d'; g.font = `11px ${FONT.mono}`; g.fillText(`N 215°  B 60°  L ${s.layer || 0}/260`, 10, 72);
    }, { fps: 1, gain: 1.4 });
    add(pr, new THREE.PlaneGeometry(0.115, 0.043), sPr.mat, { p: [-0.09, 0.052, 0.2012], cast: false, recv: false });
    add(pr, rbox(0.125, 0.052, 0.004, 0.002, 1), M.blackGloss, { p: [-0.09, 0.052, 0.199] });

    // bed (drops as the print grows)
    const bed = group(pr, { name: 'bed' });
    add(bed, merge([xf(rbox(0.27, 0.006, 0.27, 0.003, 1), { p: [0, -0.006, 0] }), xf(rbox(0.31, 0.016, 0.03, 0.003, 1), { p: [0, -0.014, -0.15] }), xf(rbox(0.03, 0.014, 0.3, 0.003, 1), { p: [0, -0.014, -0.02] })]), M.alu);
    add(bed, rbox(0.252, 0.004, 0.252, 0.002, 1), new THREE.MeshStandardMaterial({ color: 0x3a3324, roughness: 0.62, normalMap: M.rep(M.D.grainN, 6, 6), normalScale: new THREE.Vector2(0.9, 0.9) }), { p: [0, -0.001, 0] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(bed, cyl(0.012, 0.012, 0.008, 12), M.black, { p: [sx * 0.115, -0.014, sz * 0.115], cast: false });
    // the part: a twisted, lobed vase that really grows
    const NR = 64, NS = 72;
    const vp = [0, 0];
    const vasePoint = (y, th) => { const u = y / H, rad = (0.036 + 0.011 * Math.sin(u * 4.1 + 0.5) + 0.004 * u) * (1 + 0.07 * Math.cos(6 * (th + u * 1.4))); vp[0] = Math.cos(th) * rad; vp[1] = Math.sin(th) * rad; };
    const vg = new THREE.BufferGeometry(), vpos = new Float32Array((NR + 1) * NS * 3), vuv = new Float32Array((NR + 1) * NS * 2), vidx = [];
    for (let i = 0; i <= NR; i++) for (let j = 0; j < NS; j++) { vuv[(i * NS + j) * 2] = j / NS; vuv[(i * NS + j) * 2 + 1] = (i / NR) * H / 0.002; }
    for (let i = 0; i < NR; i++) for (let j = 0; j < NS; j++) { const a = i * NS + j, b = i * NS + (j + 1) % NS, c = a + NS, d = b + NS; vidx.push(a, c, b, b, c, d); }
    vg.setAttribute('position', new THREE.BufferAttribute(vpos, 3)); vg.setAttribute('uv', new THREE.BufferAttribute(vuv, 2)); vg.setIndex(vidx);
    const setVase = (h) => {
      for (let i = 0; i <= NR; i++) { const y = Math.min((i / NR) * H, h); for (let j = 0; j < NS; j++) { vasePoint(y, (j / NS) * TAU); const o = (i * NS + j) * 3; vpos[o] = vp[0]; vpos[o + 1] = y; vpos[o + 2] = vp[1]; } }
      vg.attributes.position.needsUpdate = true; vg.computeVertexNormals();
    };
    setVase(H * 0.5); vg.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, H / 2, 0), 0.2);
    const vm = filBlue.clone(); vm.side = THREE.DoubleSide;
    const vase = add(bed, vg, vm, { p: [0, 0.001, 0], name: 'printedVase' });
    // a skirt line on the bed (first layer outline)
    { const sk = []; for (let j = 0; j <= 60; j++) { vasePoint(0, (j / 60) * TAU); sk.push([vp[0] * 1.25, 0.0014, vp[1] * 1.25]); } add(bed, tube(sk, 0.0005, 3, 120, true), filBlue, { cast: false }); }

    // gantry: beam slides front-back, head slides along it
    const beam = group(pr, { p: [0, 0.445, 0], name: 'xBeam' });
    add(beam, merge([xf(rbox(0.345, 0.018, 0.022, 0.003, 1), {}), xf(rbox(0.03, 0.03, 0.04, 0.004, 1), { p: [-0.165, 0, 0] }), xf(rbox(0.03, 0.03, 0.04, 0.004, 1), { p: [0.165, 0, 0] })]), M.alu);
    add(beam, rbox(0.33, 0.006, 0.0015, 0.0005, 1), M.rubber, { p: [0, 0.006, 0.0125], cast: false });
    const head = group(beam, { name: 'toolhead' });
    {
      const hb = bucket(head);
      hb.put(P(0x1b1d21), rbox(0.05, 0.056, 0.036, 0.006, 2), { p: [0, -0.004, 0.03] });
      hb.put(P(0x4f86e0), rbox(0.04, 0.02, 0.03, 0.005, 2), { p: [0, -0.034, 0.045], r: [0.5, 0, 0] });
      hb.put(M.black, cyl(0.017, 0.017, 0.008, 18), { p: [0, 0.0, 0.05], r: [Math.PI / 2, 0, 0] });
      hb.put(M.alu, cyl(0.006, 0.006, 0.0085, 10), { p: [0, 0.0, 0.051], r: [Math.PI / 2, 0, 0] });
      hb.put(M.alu, rbox(0.018, 0.011, 0.018, 0.002, 1), { p: [0, -0.033, 0.026] });
      hb.put(M.brass, lathe([[0.0001, 0], [0.0012, 0], [0.004, 0.005], [0.004, 0.007], [0.0001, 0.007]], 10), { p: [0, -0.045, 0.026] });
      hb.put(P(0x17181a), tube([[0.012, 0.02, 0.03], [0.03, 0.05, 0.02], [0.06, 0.045, 0.0]], 0.003, 5, 12));
      hb.flush();
    }
    const HZ = 0.026;                             // nozzle offset on the head, in z
    const nozzle = glow(head, 0xff8a3a, 0.035, [0, -0.045, HZ], 0.9);
    // PTFE tube from the frame to the head: fixed topology, positions rewritten in the tick
    const SEG = 18, RAD = 5, tpos = new Float32Array((SEG + 1) * RAD * 3), tnrm = new Float32Array((SEG + 1) * RAD * 3), tidx = [];
    for (let i = 0; i < SEG; i++) for (let j = 0; j < RAD; j++) { const a = i * RAD + j, b = i * RAD + (j + 1) % RAD, c = a + RAD, d = b + RAD; tidx.push(a, b, c, b, d, c); }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(tpos, 3)); tg.setAttribute('normal', new THREE.BufferAttribute(tnrm, 3)); tg.setIndex(tidx);
    tg.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.45, 0), 0.5);
    const ptfe = add(pr, tg, new THREE.MeshStandardMaterial({ color: 0xdfe6ee, roughness: 0.3, transparent: true, opacity: 0.8 }), { cast: false });
    ptfe.frustumCulled = false;
    const AX = 0.2, AY = 0.487, AZ = -0.12;
    const setTube = (bx, by, bz) => {
      const cx = (AX + bx) / 2, cy = Math.max(AY, by) + 0.1, cz = (AZ + bz) / 2 - 0.02, r = 0.0022;
      for (let i = 0; i <= SEG; i++) {
        const u = i / SEG, v = 1 - u;
        const x = v * v * AX + 2 * u * v * cx + u * u * bx, y = v * v * AY + 2 * u * v * cy + u * u * by, z = v * v * AZ + 2 * u * v * cz + u * u * bz;
        let tx = 2 * v * (cx - AX) + 2 * u * (bx - cx), ty = 2 * v * (cy - AY) + 2 * u * (by - cy), tz = 2 * v * (cz - AZ) + 2 * u * (bz - cz);
        const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
        // N = T x (0,0,1), B = T x N
        let nx = ty, ny = -tx, nz = 0; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
        const bx2 = ty * nz - tz * ny, by2 = tz * nx - tx * nz, bz2 = tx * ny - ty * nx;
        for (let j = 0; j < RAD; j++) {
          const a = (j / RAD) * TAU, c = Math.cos(a), s = Math.sin(a), o = (i * RAD + j) * 3;
          const ox = c * nx + s * bx2, oy = c * ny + s * by2, oz = c * nz + s * bz2;
          tpos[o] = x + ox * r; tpos[o + 1] = y + oy * r; tpos[o + 2] = z + oz * r; tnrm[o] = ox; tnrm[o + 1] = oy; tnrm[o + 2] = oz;
        }
      }
      tg.attributes.position.needsUpdate = true; tg.attributes.normal.needsUpdate = true;
    };

    const LAYERS = 260; let lastLayer = -1;
    ctx.parts.printer = { g: pr, bed, head, vase };
    ctx.hit(pr, { id: 'egg:printer', label: '3D printer', cursor: 'pointer' });
    ctx.tick((t, dt) => {
      const cyc = (t + 21) % 60, printing = cyc < 50;
      const p = clamp(cyc / 50), reset = smooth(57, 59.6, cyc);
      const layer = Math.min(LAYERS, Math.floor(p * LAYERS)), h = (layer / LAYERS) * H;
      if (layer !== lastLayer) { setVase(Math.max(h, 0.0004)); lastLayer = layer; sPr.prog = p; sPr.layer = layer; }
      vase.visible = cyc < 57.2;
      bed.position.y = NY - 0.0015 - lerp(h, 0, reset);
      // head traces the wall of the vase at the current layer, then parks
      const th = t * 2.6; vasePoint(h, th);
      const park = printing ? 0 : smooth(50, 51.2, cyc) * (1 - smooth(59, 60, cyc));
      const hx = lerp(vp[0], 0.11, park), hz = lerp(vp[1], -0.11, park);
      head.position.x = hx; beam.position.z = hz - HZ;
      nozzle.material.opacity = printing ? 0.75 + 0.2 * Math.sin(t * 9) : 0.25;
      if (printing) sp.rotation.z -= dt * 0.35;
      setTube(hx, 0.445 + 0.03, hz - HZ + 0.03);
    });
  }

  // =====================================================================
  // INTERFACES: tablet, small monitor, phone
  // =====================================================================
  {
    // --- Star Sight: a small monitor at the back of the bench ---
    const mg = group(zg, { p: [WX + 0.2, BH, 1.4], r: [0, Math.PI / 2 - 0.12, 0], name: 'uiMonitor' });
    const sStar = S.add('d_star', 640, 374, (g, t, w, h) => {
      g.fillStyle = '#0a0d18'; g.fillRect(0, 0, w, h);
      const gr = g.createRadialGradient(w * 0.8, h * 0.2, 0, w * 0.8, h * 0.2, w * 0.7); gr.addColorStop(0, 'rgba(110,168,255,0.22)'); gr.addColorStop(1, 'rgba(110,168,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const sr = rng(12);
      for (let i = 0; i < 46; i++) { const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.7 + i)); g.fillStyle = `rgba(230,238,255,${0.25 + 0.5 * tw * sr()})`; g.fillRect(sr() * w, sr() * h * 0.5, 1.6, 1.6); }
      g.fillStyle = '#eef2ff'; g.font = `600 22px ${FONT.body}`; g.textBaseline = 'top'; g.fillText('✦ star sight', 22, 16);
      g.fillStyle = '#7f8aa8'; g.font = `11px ${FONT.mono}`; g.fillText('signal over noise', 24, 44);
      const cards = [['The slow web is winning again', 0.92], ['Notes on making small tools', 0.81], ['What a good feed remembers', 0.74], ['Reading list: deep attention', 0.66]];
      cards.forEach(([title, sig], i) => {
        const y = 74 + i * 70;
        g.fillStyle = 'rgba(255,255,255,0.055)'; roundRect(g, 22, y, 400, 58, 10); g.fill();
        g.fillStyle = `hsl(${218 + i * 14},60%,${52 - i * 4}%)`; roundRect(g, 32, y + 10, 38, 38, 8); g.fill();
        g.fillStyle = '#e8edfa'; g.font = `600 14px ${FONT.body}`; g.fillText(title, 82, y + 12);
        g.fillStyle = '#7f8aa8'; g.font = `11px ${FONT.mono}`; g.fillText(`${6 + i * 3} min · saved by ${12 + i * 7}`, 82, y + 34);
        const s2 = sig + 0.03 * Math.sin(t * 0.8 + i);
        g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(330, y + 39, 80, 4); g.fillStyle = BRAND.design; g.fillRect(330, y + 39, 80 * s2, 4);
      });
      // signal meter
      const cx = 530, cy = 200, r0 = 62;
      g.lineWidth = 9; g.lineCap = 'round';
      g.strokeStyle = 'rgba(255,255,255,0.08)'; g.beginPath(); g.arc(cx, cy, r0, Math.PI * 0.75, Math.PI * 2.25); g.stroke();
      const lvl = 0.78 + 0.08 * Math.sin(t * 0.6);
      g.strokeStyle = BRAND.design; g.beginPath(); g.arc(cx, cy, r0, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * lvl)); g.stroke();
      g.fillStyle = '#eef2ff'; g.font = `600 30px ${FONT.body}`; g.textAlign = 'center'; g.fillText(`${Math.round(lvl * 100)}`, cx, cy - 20);
      g.fillStyle = '#7f8aa8'; g.font = `11px ${FONT.mono}`; g.fillText('SIGNAL', cx, cy + 16); g.fillText('noise filtered: 1,284', cx, cy + 92); g.textAlign = 'left'; g.lineCap = 'butt';
    }, { fps: 4, gain: 1.25 });
    add(mg, new THREE.PlaneGeometry(0.36, 0.21), sStar.mat, { p: [0, 0.2, 0.0085], cast: false, recv: false });
    add(mg, rbox(0.374, 0.226, 0.014, 0.005, 2), M.black, { p: [0, 0.2, 0] });
    add(mg, merge([xf(rbox(0.03, 0.14, 0.012, 0.004, 1), { p: [0, 0.1, -0.016], r: [0.12, 0, 0] }), xf(rbox(0.17, 0.008, 0.12, 0.004, 2), { p: [0, 0.004, -0.02] })]), M.alu);
    itemHit(mg, 'd-star', 'Star Sight');
    ctx.spot('d-star', [WX + 0.22, BH + 0.4, 1.4], { cam: [WX + 1.0, BH + 0.33, 1.5], look: [WX + 0.2, BH + 0.2, 1.4] });

    // --- MidjourneyCodes: tablet on a folding stand ---
    const tg2 = group(zg, { p: [BX + 0.2, BH, 1.25], r: [0, Math.PI / 2 + 0.22, 0], name: 'uiTablet' });
    const sMj = S.add('d_mjc', 384, 540, (g, t, w, h) => {
      g.fillStyle = '#0c0b10'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f3efe6'; g.font = `600 20px ${FONT.body}`; g.textBaseline = 'top'; g.fillText('style codes', 18, 16);
      g.fillStyle = '#8b8794'; g.font = `10px ${FONT.mono}`; g.fillText('curated --sref library · 412 looks', 18, 42);
      const sel = Math.floor(t / 2.4) % 9, sr = rng(21);
      for (let i = 0; i < 9; i++) {
        const cx = 18 + (i % 3) * 120, cy = 66 + Math.floor(i / 3) * 152, hue = sr() * 360, h2 = (hue + sr.range(30, 120)) % 360;
        const gr = g.createLinearGradient(cx, cy, cx + 108, cy + 108); gr.addColorStop(0, `hsl(${hue},62%,56%)`); gr.addColorStop(0.55, `hsl(${h2},55%,36%)`); gr.addColorStop(1, `hsl(${(h2 + 40) % 360},50%,16%)`);
        g.fillStyle = gr; roundRect(g, cx, cy, 108, 108, 12); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.16)'; g.beginPath(); g.arc(cx + 30 + sr() * 50, cy + 30 + sr() * 40, 14 + sr() * 18, 0, 7); g.fill();
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.moveTo(cx, cy + 108); g.lineTo(cx + 40 + sr() * 30, cy + 60); g.lineTo(cx + 108, cy + 108); g.fill();
        g.fillStyle = i === sel ? BRAND.design : 'rgba(255,255,255,0.09)'; roundRect(g, cx, cy + 116, 108, 22, 11); g.fill();
        g.fillStyle = i === sel ? '#08101e' : '#cfcad8'; g.font = `10px ${FONT.mono}`; g.fillText(i === sel ? 'copied ✓' : `--sref ${1000000 + Math.floor(sr() * 8999999)}`, cx + 9, cy + 122);
        if (i === sel) { g.strokeStyle = BRAND.design; g.lineWidth = 3; roundRect(g, cx - 2, cy - 2, 112, 112, 13); g.stroke(); }
      }
    }, { fps: 2, gain: 1.25 });
    const tb = group(tg2, { p: [0, 0.135, 0.0], r: [-0.32, 0, 0] });
    add(tb, rbox(0.182, 0.252, 0.0075, 0.008, 3), M.alu);
    add(tb, rbox(0.176, 0.246, 0.002, 0.007, 2), M.blackGloss, { p: [0, 0, 0.0035], cast: false });
    add(tb, new THREE.PlaneGeometry(0.164, 0.2306), sMj.mat, { p: [0, 0, 0.0048], cast: false, recv: false });
    add(tg2, merge([xf(rbox(0.11, 0.006, 0.12, 0.003, 1), { p: [0, 0.003, -0.02] }), xf(rbox(0.09, 0.16, 0.006, 0.003, 1), { p: [0, 0.075, -0.052], r: [-0.32, 0, 0] }), xf(rbox(0.11, 0.014, 0.012, 0.003, 1), { p: [0, 0.011, 0.04] })]), M.alu);
    itemHit(tg2, 'd-mjc', 'MidjourneyCodes');
    ctx.spot('d-mjc', [BX + 0.2, BH + 0.33, 1.25], { cam: [BX + 0.85, BH + 0.3, 1.38], look: [BX + 0.18, BH + 0.13, 1.25] });

    // --- Book Your AI Clone: phone on a wooden stand ---
    const pg2 = group(zg, { p: [BX + 0.22, BH, 1.56], r: [0, Math.PI / 2 - 0.2, 0], name: 'uiPhone' });
    const sCl = S.add('d_clone', 216, 444, (g, t, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#12131a'); gr.addColorStop(1, '#1b1420'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f3efe6'; g.textAlign = 'center'; g.textBaseline = 'top'; g.font = `600 17px ${FONT.body}`; g.fillText('Book your AI clone', w / 2, 30);
      // face outline being scanned
      g.strokeStyle = '#cfd6ea'; g.lineWidth = 2; g.beginPath(); g.ellipse(w / 2, 136, 38, 48, 0, 0, 7); g.stroke();
      g.beginPath(); g.moveTo(w / 2 - 62, 228); g.quadraticCurveTo(w / 2 - 58, 188, w / 2 - 20, 182); g.moveTo(w / 2 + 62, 228); g.quadraticCurveTo(w / 2 + 58, 188, w / 2 + 20, 182); g.stroke();
      const sy = 92 + ((t * 40) % 130);
      const lg = g.createLinearGradient(0, sy - 14, 0, sy); lg.addColorStop(0, 'rgba(110,168,255,0)'); lg.addColorStop(1, 'rgba(110,168,255,0.5)'); g.fillStyle = lg; g.fillRect(w / 2 - 66, sy - 14, 132, 14);
      g.fillStyle = BRAND.design; g.fillRect(w / 2 - 66, sy, 132, 2);
      for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(w / 2 - 30 + i * 30, 252, 6, 0, 7); g.fillStyle = i <= Math.floor(t / 3) % 3 ? BRAND.design : 'rgba(255,255,255,0.18)'; g.fill(); }
      g.font = `10px ${FONT.mono}`; g.fillStyle = '#9aa0b4'; g.fillText('likeness · voice · go live', w / 2, 268);
      ['Tue 10:00', 'Wed 14:30', 'Fri 09:15'].forEach((s2, i) => { const on = i === 1; g.fillStyle = on ? 'rgba(110,168,255,0.22)' : 'rgba(255,255,255,0.07)'; roundRect(g, 22, 292 + i * 32, w - 44, 26, 13); g.fill(); g.fillStyle = on ? '#dfe9ff' : '#b9bdc9'; g.font = `11px ${FONT.mono}`; g.fillText(s2, w / 2, 299 + i * 32); });
      const pul = 0.85 + 0.15 * Math.sin(t * 3);
      g.fillStyle = `rgba(110,168,255,${pul})`; roundRect(g, 22, 394, w - 44, 34, 17); g.fill();
      g.fillStyle = '#08101e'; g.font = `700 15px ${FONT.body}`; g.fillText('Book', w / 2, 403); g.textAlign = 'left';
    }, { fps: 3, gain: 1.3 });
    const phb = group(pg2, { p: [0, 0.092, 0.004], r: [-0.3, 0, 0] });
    add(phb, rbox(0.073, 0.15, 0.008, 0.009, 3), M.blackGloss);
    add(phb, new THREE.PlaneGeometry(0.066, 0.1357), sCl.mat, { p: [0, 0, 0.0043], cast: false, recv: false });
    add(pg2, boxUV(merge([xf(rbox(0.085, 0.022, 0.075, 0.006, 2), { p: [0, 0.011, -0.008] }), xf(rbox(0.085, 0.07, 0.014, 0.005, 2), { p: [0, 0.05, -0.036], r: [-0.3, 0, 0] })]), 0.3), M.walnut);
    itemHit(pg2, 'd-clone', 'Book Your AI Clone');
    ctx.spot('d-clone', [BX + 0.22, BH + 0.24, 1.56], { cam: [BX + 0.72, BH + 0.24, 1.5], look: [BX + 0.2, BH + 0.09, 1.56] });
  }

  // =====================================================================
  // GAUNTLET on its stand (real model arrives after boot)
  // =====================================================================
  {
    const gx = WX + 0.34, gz = 1.78;
    const sg = group(zg, { p: [gx, BH, gz], name: 'gauntletStand' });
    add(sg, boxUV(lathe([[0.0001, 0], [0.078, 0], [0.082, 0.006], [0.074, 0.016], [0.06, 0.02], [0.022, 0.024], [0.0001, 0.024]], 36, false), 0.3), M.walnut);
    add(sg, merge([xf(cyl(0.007, 0.007, 0.05, 12), { p: [0, 0.049, 0] }), xf(cyl(0.03, 0.012, 0.016, 20), { p: [0, 0.08, 0] })]), M.brass);
    const hold = group(sg, { p: [0, 0.088, 0], r: [0, -0.5, -0.1], name: 'gauntletHold' });
    // stand-in: a plain mannequin forearm + mitt
    const mq = new THREE.MeshStandardMaterial({ color: 0x4d4944, roughness: 0.7 });
    const ph = group(hold);
    add(ph, loft([{ p: [0, 0, 0], rx: 0.045, rz: 0.04 }, { p: [0, 0.1, 0], rx: 0.04, rz: 0.034 }, { p: [0, 0.19, 0], rx: 0.03, rz: 0.024 }, { p: [0, 0.21, 0], rx: 0.036, rz: 0.018 }, { p: [0, 0.27, 0], rx: 0.044, rz: 0.016 }, { p: [0, 0.34, 0], rx: 0.036, rz: 0.012 }, { p: [0, 0.37, 0], rx: 0.02, rz: 0.008 }], { radial: 20, sub: 5, side: [0, 0, 1] }), mq);
    itemHit(sg, 'd-gauntlet', 'Web-Shooter Gauntlet');
    ctx.spot('d-gauntlet', [gx + 0.05, BH + 0.56, gz], { cam: [gx + 0.78, BH + 0.36, gz + 0.3], look: [gx, BH + 0.26, gz] });
    ctx.parts.gauntlet = { stand: sg, hold };
    const later = () => ctx.loadGLB('./design/viewer/web-shooter/web_shooter.glb').then((gltf) => {
      const src = gltf.scene;
      src.traverse((o) => { if (/^FX_/.test(o.name)) o.visible = false; });
      tameMaterials(src);
      // millimetres, forearm along +Z, back of the hand +Y  →  metres, fingers up, back of the hand toward +X
      const tmp = new THREE.Group(); tmp.add(src);
      src.scale.setScalar(0.001); src.rotation.set(Math.PI / 2, 0, 0);
      const spin = new THREE.Group(); spin.rotation.y = Math.PI / 2; spin.add(tmp);
      const baked = bakeByMaterial(spin);
      const bb = new THREE.Box3().setFromObject(baked);
      baked.position.set(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
      hold.remove(ph); hold.add(baked); ctx.warm?.(baked);
      ctx.parts.gauntlet.model = baked;
      ctx.dirtyShadows(3);
    }).catch((e) => console.warn('gauntlet model', e));
    if (ctx.ready) later(); else window.addEventListener('room-ready', () => setTimeout(later, 1200), { once: true });
  }

  // =====================================================================
  // FLINTLOCK on a wall plaque + VANRAJ lightbox above it
  // =====================================================================
  const FZ = 1.77;
  {
    const fg = group(zg, { p: [WX, 1.62, FZ], r: [0, Math.PI / 2, 0], name: 'flintlockPlaque' }); // local z = out of wall
    add(fg, extrude(roundedRectShape(0.62, 0.28, 0.035), 0.016, 0.005), M.walnut, { p: [0, 0, 0.005] });
    const B = bucket(fg);
    for (const [hx, hy] of [[-0.035, 0.02], [0.13, 0.038]]) {
      B.put(M.brass, tube([[hx, hy + 0.03, 0.026], [hx, hy + 0.012, 0.03], [hx, hy - 0.004, 0.05], [hx, hy - 0.004, 0.085], [hx, hy + 0.014, 0.095]], 0.004, 8, 20));
      B.put(M.brass, cyl(0.012, 0.012, 0.004, 14), { p: [hx, hy + 0.028, 0.028], r: [Math.PI / 2, 0, 0] });
    }
    B.flush();
    add(fg, new THREE.PlaneGeometry(0.2, 0.034), brassPlate([['FLINTLOCK · DISMANTLED', `34px ${FONT.disp}`, 0.4], ['40 PARTS · REBUILT FROM ONE PHOTO', `15px ${FONT.mono}`, 0.76]], 512, 88), { p: [0, -0.108, 0.0268], cast: false });
    itemHit(fg, 'd-flintlock', 'Flintlock, Dismantled');
    ctx.spot('d-flintlock', [WX + 0.12, 1.8, FZ], { cam: [WX + 1.0, 1.62, FZ + 0.14], look: [WX, 1.61, FZ] });
    ctx.parts.flintlock = { g: fg };

    // lightbox
    const vg2 = group(zg, { p: [WX, 2.085, FZ], r: [0, Math.PI / 2, 0], name: 'vanrajLightbox' });
    const fw = 0.6, fh = 0.3375, th = 0.07;
    add(vg2, rbox(fw + 0.04, fh + th + 0.045, 0.05, 0.006, 2), M.blackMatte, { p: [0, 0, 0.025] });
    const vb = bucket(vg2);
    for (const s of [-1, 1]) { vb.put(M.alu, rbox(fw + 0.044, 0.012, 0.008, 0.002, 1), { p: [0, s * (fh + th + 0.036) / 2, 0.052] }); vb.put(M.alu, rbox(0.012, fh + th + 0.045, 0.008, 0.002, 1), { p: [s * (fw + 0.032) / 2, 0, 0.052] }); }
    vb.flush({ cast: false });
    const poster = new THREE.MeshBasicMaterial({ map: ctx.loadTex('./design/media/vr-face.jpg'), color: new THREE.Color(1.1, 1.1, 1.1) });
    add(vg2, new THREE.PlaneGeometry(fw, fh), poster, { p: [0, th / 2 + 0.003, 0.0505], cast: false, recv: false });
    const [tc, tx] = canvas(1024, 120);
    tx.fillStyle = '#0c0705'; tx.fillRect(0, 0, 1024, 120);
    tx.fillStyle = '#ffb347'; tx.textBaseline = 'middle'; tx.font = `92px ${FONT.disp}`; tx.fillText('VANRAJ', 28, 66);
    tx.font = `34px ${HINDI}`; tx.fillStyle = '#f0d9b0'; tx.fillText('वनराज', 300, 60);
    tx.textAlign = 'right'; tx.font = `19px ${FONT.mono}`; tx.fillStyle = '#c9b594'; tx.fillText('KING OF THE FOREST', 996, 44); tx.fillText('A 72-SECOND FILM · PLAYS IN ONE HTML FILE', 996, 78);
    add(vg2, new THREE.PlaneGeometry(fw, th), new THREE.MeshBasicMaterial({ map: tex(tc, { wrap: false }), color: new THREE.Color(1.15, 1.15, 1.15) }), { p: [0, -fh / 2 - 0.002, 0.0505], cast: false, recv: false });
    const halo = glow(vg2, 0xffb070, 1, [0, 0, 0.012], 0.16); halo.scale.set(1.25, 0.95, 1);
    add(zg, tube([[WX + 0.012, 2.085 - 0.22, FZ + 0.27], [WX + 0.01, 1.4, FZ + 0.325], [WX + 0.01, 1.0, FZ + 0.32]], 0.0028, 5, 20), M.rubber, { cast: false });
    itemHit(vg2, 'd-vanraj', 'Vanraj');
    ctx.spot('d-vanraj', [WX + 0.12, 2.36, FZ], { cam: [WX + 1.15, 2.02, FZ + 0.1], look: [WX, 2.07, FZ] });
  }

  // =====================================================================
  // WASTELAND SCRAMBLER on a turntable plinth, under its own spot
  // =====================================================================
  const TX = -2.05, TZ = 1.98, PLH = 0.2;
  {
    const pl = group(zg, { p: [TX, 0, TZ], name: 'scramblerPlinth' });
    add(pl, boxUV(lathe([[0.0001, 0.02], [0.6, 0.02], [0.6, PLH - 0.03], [0.585, PLH - 0.018], [0.0001, PLH - 0.018]], 64, false), 0.9), M.walnut);
    add(pl, lathe([[0.0001, 0], [0.615, 0], [0.62, 0.008], [0.615, 0.02], [0.0001, 0.02]], 64), M.steel);
    add(pl, lathe([[0.56, PLH - 0.018], [0.578, PLH - 0.018], [0.578, PLH - 0.004], [0.56, PLH - 0.004], [0.56, PLH - 0.018]], 64), M.brass);
    const tt = group(pl, { p: [0, PLH - 0.016, 0], name: 'turntable' });
    add(tt, lathe([[0.0001, 0], [0.55, 0], [0.555, 0.006], [0.548, 0.016], [0.0001, 0.016]], 64), M.blackMatte, { name: 'turntableDisc' });
    add(tt, lathe([[0.5, 0.016], [0.52, 0.016], [0.52, 0.0175], [0.5, 0.0175], [0.5, 0.016]], 64), M.alu, { cast: false });
    // museum label: brass plate on a walnut wedge, on the floor toward the room
    const pa = 0.62, lr = 0.79;
    const lab = group(pl, { p: [Math.sin(pa) * lr, 0, Math.cos(pa) * lr], r: [0, pa, 0], name: 'scramblerLabel' });
    add(lab, boxUV(extrude([[-0.06, 0], [0.06, 0], [0.06, 0.012], [-0.045, 0.1], [-0.06, 0.1]], 0.4, 0.003), 0.3), M.walnut, { p: [0.2, 0, 0], r: [0, -Math.PI / 2, 0] });
    const tilt = Math.atan2(0.105, 0.088);
    add(lab, new THREE.PlaneGeometry(0.36, 0.1), brassPlate([['WASTELAND SCRAMBLER', `60px ${FONT.disp}`, 0.4], ['1:2.4 MODEL  ·  CONCEPT @NORA.PRAGMATIK', `19px ${FONT.mono}`, 0.76]], 640, 178), { p: [0, 0.058, 0.0115], r: [-tilt, 0, 0], cast: false });
    blobShadow(room, 1.7, 1.7, [TX, 0, TZ], 0.5);
    itemHit(pl, 'd-scrambler', 'Wasteland Scrambler');
    ctx.spot('d-scrambler', [TX, 1.02, TZ], { cam: [TX + 1.3, 0.78, TZ + 0.72], look: [TX, 0.5, TZ] });
    ctx.parts.turntable = tt;
    ctx.tick((t) => { tt.rotation.y = 0.9 + t * 0.2; });

    // track spot hung from the beam
    const fx = group(zg, { p: [TX + 0.25, 2.7, 1.65], name: 'designSpot' });
    add(fx, merge([xf(rbox(0.16, 0.012, 0.06, 0.003, 1), { p: [0, -0.006, 0] }), xf(cyl(0.008, 0.008, 0.07, 8), { p: [0, -0.045, 0] })]), M.steel);
    const can = group(fx, { p: [0, -0.1, 0] });
    const target = new THREE.Vector3(TX, 0.5, TZ), from = new THREE.Vector3(TX + 0.25, 2.6, 1.65);
    can.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), target.clone().sub(from).normalize());
    const canMat = M.paint(0x17181b, 0.45, 0.5).clone(); canMat.side = THREE.DoubleSide;
    add(can, lathe([[0.05, -0.105], [0.047, -0.1], [0.045, 0.02], [0.03, 0.03]], 28, false), canMat);
    add(can, cyl(0.03, 0.03, 0.004, 20), M.steel, { p: [0, 0.03, 0] });
    add(can, cyl(0.036, 0.036, 0.004, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.86, 0.66).multiplyScalar(4) }), { p: [0, -0.07, 0], cast: false });
    glow(can, 0xffd9a8, 0.3, [0, -0.1, 0], 0.5);
    const spot = new THREE.SpotLight(new THREE.Color(1, 0.88, 0.72), 22, 6, 0.42, 0.6, 1.6);
    spot.position.copy(from).addScaledVector(target.clone().sub(from).normalize(), 0.12); spot.target.position.copy(target);
    spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0005; spot.shadow.normalBias = 0.012; spot.shadow.radius = 3.5; spot.shadow.camera.near = 0.3; spot.shadow.camera.far = 5;
    room.add(spot, spot.target);
    ctx.lights.designSpot = spot;

    const loadBike = (ctx.lateGLB || ctx.loadGLB)('./design/viewer/scrambler/wasteland_scrambler.glb').then((gltf) => {
      const bike = gltf.scene; tameMaterials(bike);
      bike.traverse((o) => { if (o.isMesh) o.castShadow = false; });   // it turns; a decal that turns with it stands in for its shadow
      const bb = new THREE.Box3().setFromObject(bike), sz = bb.getSize(new THREE.Vector3());
      const len = Math.max(sz.x, sz.z), sc = 0.98 / len;
      const h = new THREE.Group(); h.add(bike);
      bike.position.set(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
      h.scale.setScalar(sc); h.position.y = 0.0175;
      if (sz.x > sz.z) h.rotation.y = Math.PI / 2;
      tt.add(h); ctx.warm?.(h);
      const sh = blobShadow(tt, sz.z > sz.x ? 0.5 : 1.15, sz.z > sz.x ? 1.15 : 0.5, [0, 0.018, 0], 0.62);
      sh.renderOrder = 3;
      ctx.parts.scrambler = { model: h, scale: sc, size: sz.toArray() };
    }).catch((e) => console.warn('scrambler model', e));

    const loadGun = (ctx.lateGLB || ctx.loadGLB)('./room/models/flintlock.glb').then((gltf) => {
      const gun = gltf.scene; tameMaterials(gun);
      gun.traverse((o) => { if (/CONTROL/i.test(o.name) && !o.isMesh) o.visible = true; });
      const holder = new THREE.Group(); holder.add(gun);
      const baked = bakeByMaterial(holder);
      const bb = new THREE.Box3().setFromObject(baked), sz = bb.getSize(new THREE.Vector3());
      const c = bb.getCenter(new THREE.Vector3());
      const sc = sz.x > 0.6 || sz.x < 0.3 ? 0.46 / sz.x : 1;
      const wrap = new THREE.Group(); wrap.add(baked); baked.position.set(-c.x, -c.y, -c.z);
      wrap.scale.setScalar(sc); wrap.position.set(0.005, 0.012, 0.03 + (sz.z * sc) / 2 + 0.012); wrap.rotation.z = 0.06;
      ctx.parts.flintlock.g.add(wrap); ctx.warm?.(wrap);
      ctx.parts.flintlock.model = wrap; ctx.parts.flintlock.size = sz.toArray(); ctx.parts.flintlock.scale = sc;
    }).catch((e) => console.warn('flintlock model', e));
    // not awaited: the room opens without them and they slot in when they land
  }

  // =====================================================================
  // ARCADE CABINET — Dakiya (local: front = +z)
  // =====================================================================
  {
    const AW = 0.58, HW = AW / 2, ST = 0.018, IW = AW - ST * 2;
    const facing = Math.atan2(0.82, 0.57);
    const ag = group(zg, { p: [-3.135, 0.012, 2.545], r: [0, facing, 0], name: 'arcade' });
    const O = [[-0.34, 0], [0.24, 0], [0.24, 0.74], [0.33, 0.79], [0.33, 0.85], [0.11, 0.97], [0.03, 1.43], [0.19, 1.5], [0.19, 1.7], [0.0, 1.745], [-0.34, 1.66]];
    const side = extrude(O, ST, 0.0015); side.rotateY(-Math.PI / 2);
    const lam = new THREE.MeshPhysicalMaterial({ color: 0x0b0c10, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.25, roughnessMap: M.D.smudgeR });
    add(ag, merge([xf(side, { p: [HW, 0, 0] }), xf(side, { p: [-HW + ST, 0, 0] })]), lam, { name: 'arcadeSides' });
    const core = extrude(O, IW, 0); core.rotateY(-Math.PI / 2);
    add(ag, xf(core, { p: [IW / 2, 0, 0] }), M.blackMatte, { name: 'arcadeCore' });
    // T-molding
    const tm = [];
    for (let i = 0; i < O.length; i++) { const a = O[i], b = O[(i + 1) % O.length]; for (const f of [0.06, 0.5, 0.94]) tm.push([0, lerp(a[1], b[1], f), lerp(a[0], b[0], f)]); }
    const tmg = tube(tm, 0.0105, 8, 260, true, 0.2);
    add(ag, merge([xf(tmg, { p: [HW - ST / 2, 0, 0] }), xf(tmg, { p: [-HW + ST / 2, 0, 0] })]), M.paint(0x3f74c9, 0.3), { name: 'tMolding' });
    // helper: a frame sitting on one edge of the profile (local y runs along the edge, z is its outward normal)
    const onSeg = (i, off = 0) => { const a = O[i], b = O[i + 1], dz = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dz, dy), nz = dy / len, ny = -dz / len; return group(ag, { p: [0, (a[1] + b[1]) / 2 + ny * off, (a[0] + b[0]) / 2 + nz * off], r: [Math.atan2(dz, dy), 0, 0] }); };

    // --- marquee ---
    const mq = onSeg(7, 0.002);
    const [mc, mx] = canvas(1024, 330);
    { const gr = mx.createLinearGradient(0, 0, 1024, 330); gr.addColorStop(0, '#1d5f66'); gr.addColorStop(0.5, '#2f8a8c'); gr.addColorStop(1, '#1d5f66'); mx.fillStyle = gr; mx.fillRect(0, 0, 1024, 330);
      // little skyline: arch, domes, towers
      mx.fillStyle = 'rgba(0,0,0,0.38)';
      const mr = rng(77); let px0 = 0; while (px0 < 1024) { const bw = mr.range(30, 80), bh = mr.range(40, 130); mx.fillRect(px0, 330 - bh, bw, bh); if (mr() < 0.4) { mx.beginPath(); mx.arc(px0 + bw / 2, 330 - bh, bw * 0.34, Math.PI, 0); mx.fill(); mx.fillRect(px0 + bw / 2 - 1.5, 330 - bh - bw * 0.34 - 14, 3, 16); } px0 += bw + mr.range(0, 12); }
      for (let i = 0; i < 70; i++) { mx.fillStyle = `rgba(255,${200 + mr() * 50 | 0},${120 + mr() * 80 | 0},${0.4 + mr() * 0.5})`; mx.fillRect(mr() * 1024, 240 + mr() * 80, 4, 5); }
      mx.textAlign = 'center'; mx.textBaseline = 'middle';
      // the title in the game's own letter colours
      mx.font = `196px ${FONT.disp}`; mx.lineWidth = 18; mx.lineJoin = 'round';
      { const L = [...'DAKIYA'], cl = ['#f5c84f', '#fbf3dd', '#e0813a', '#fbf3dd', '#e0813a', '#f5c84f'], gap = 14, wd = L.map((c) => mx.measureText(c).width); let x = 512 - (wd.reduce((a, b) => a + b, 0) + gap * 5) / 2;
        L.forEach((c, i) => { const cx2 = x + wd[i] / 2; mx.strokeStyle = '#16282c'; mx.strokeText(c, cx2 + 5, 163); mx.strokeText(c, cx2, 157); mx.fillStyle = cl[i]; mx.fillText(c, cx2, 157); x += wd[i] + gap; }); }
      mx.font = `44px ${HINDI}`; mx.fillStyle = '#fbf3dd'; mx.fillText('डाकिया', 512, 276);
      mx.font = `22px ${FONT.mono}`; mx.fillStyle = '#f5c84f'; mx.fillText('★ FIVE LETTERS TO DELIVER ★', 512, 44);
      // sealed letters in the corners
      const env = (x, y, s, r) => { mx.save(); mx.translate(x, y); mx.rotate(r); mx.scale(s, s); mx.fillStyle = '#fbf3dd'; mx.strokeStyle = '#16282c'; mx.lineWidth = 3; mx.beginPath(); mx.rect(-34, -23, 68, 46); mx.fill(); mx.stroke(); mx.beginPath(); mx.moveTo(-34, -23); mx.lineTo(0, 6); mx.lineTo(34, -23); mx.stroke(); mx.fillStyle = '#c4483d'; mx.beginPath(); mx.arc(0, 5, 8, 0, 7); mx.fill(); mx.restore(); };
      env(100, 236, 1.5, -0.2); env(924, 236, 1.5, 0.2); env(90, 74, 1, 0.16); env(934, 74, 1, -0.16);
      // airmail edge
      for (let i = 0; i < 40; i++) { mx.fillStyle = ['#c4483d', '#fbf3dd', '#2b5f9e', '#fbf3dd'][i % 4]; for (const y0 of [0, 318]) { mx.beginPath(); mx.moveTo(i * 28 - 10, y0 + 12); mx.lineTo(i * 28 + 18, y0 + 12); mx.lineTo(i * 28 + 28, y0); mx.lineTo(i * 28, y0); mx.fill(); } } }
    const mqMat = new THREE.MeshBasicMaterial({ map: tex(mc, { wrap: false }), color: new THREE.Color(1.5, 1.5, 1.5) });
    add(mq, new THREE.PlaneGeometry(IW - 0.012, 0.172), mqMat, { p: [0, 0, 0.01], cast: false, recv: false, name: 'marquee' });
    add(mq, merge([xf(rbox(IW, 0.016, 0.02, 0.003, 1), { p: [0, 0.094, 0.008] }), xf(rbox(IW, 0.016, 0.02, 0.003, 1), { p: [0, -0.094, 0.008] })]), M.black);
    add(mq, rbox(IW - 0.012, 0.172, 0.002, 0.0005, 1), Object.assign(M.glass.clone(), { opacity: 0.1 }), { p: [0, 0, 0.014], cast: false, order: 6 });
    const mqGlow = glow(mq, 0xffc27a, 0.75, [0, 0, 0.06], 0.22);

    // --- speaker panel under the marquee ---
    const spk = onSeg(6, 0.001);
    const [sc, sx] = canvas(512, 160);
    sx.fillStyle = '#0c0d10'; sx.fillRect(0, 0, 512, 160);
    for (const cx of [128, 384]) for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) { if (i * i + j * j > 52) continue; sx.beginPath(); sx.arc(cx + i * 8.5, 80 + j * 8.5, 2.5, 0, 7); sx.fillStyle = '#000'; sx.fill(); sx.beginPath(); sx.arc(cx + i * 8.5, 80.8 + j * 8.5, 3.1, 0, 7); sx.strokeStyle = 'rgba(255,255,255,0.08)'; sx.stroke(); }
    add(spk, new THREE.PlaneGeometry(IW, 0.17), new THREE.MeshStandardMaterial({ map: tex(sc, { wrap: false }), roughness: 0.55, metalness: 0.4 }), { p: [0, 0, 0.002], cast: false });

    // --- screen behind slanted glass ---
    const scr = onSeg(5, 0);
    const SL = Math.hypot(O[6][0] - O[5][0], O[6][1] - O[5][1]);
    const SW = 0.42, SH = 0.315, sOff = 0.012;
    const shots = ['dk-planet', 'dk-bazaar', 'dk-post-office', 'dk-shiva', 'dk-jetty'].map((n) => { const im = new Image(); im.src = `./design/media/${n}.jpg`; return im; });
    const names = ['A SMALL ROUND TOWN', 'THE BAZAAR', 'THE POST OFFICE', 'SHIVA HILL', 'THE JETTY'];
    const sArc = S.add('d_arcade', 512, 384, (g, t, w, h) => {
      const k = Math.floor(t / 4.5), f = (t / 4.5) % 1, im = shots[k % shots.length], prev = shots[(k + shots.length - 1) % shots.length];
      g.fillStyle = '#05060a'; g.fillRect(0, 0, w, h);
      const draw = (img, a) => { if (!img.complete || !img.naturalWidth) return; g.globalAlpha = a; const z = (1.04 + 0.05 * f) * Math.max(w / img.naturalWidth, h / img.naturalHeight), iw = img.naturalWidth * z, ih = img.naturalHeight * z; g.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih); g.globalAlpha = 1; };
      if (f < 0.12) draw(prev, 1); draw(im, f < 0.12 ? f / 0.12 : 1);
      // hud
      g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, 0, w, 30); g.fillRect(0, h - 58, w, 58);
      g.font = `bold 15px ${FONT.mono}`; g.textBaseline = 'top'; g.fillStyle = '#ff5a6a'; g.fillText('1UP', 12, 8); g.fillStyle = '#fff'; g.fillText(String(4200 + (Math.floor(t * 7) % 60) * 10).padStart(6, '0'), 50, 8);
      g.fillStyle = BRAND.lime; g.fillText(`LETTERS ${k % 6}/5`, 190, 8); g.fillStyle = '#ffd95a'; g.textAlign = 'right'; g.fillText('HI 099990', w - 12, 8); g.textAlign = 'left';
      g.fillStyle = '#ffd95a'; g.font = `34px ${FONT.disp}`; g.fillText(names[k % names.length], 14, h - 52);
      g.textAlign = 'center'; g.font = `bold 15px ${FONT.mono}`;
      if (Math.floor(t * 1.6) % 2 === 0) { g.fillStyle = '#fff'; g.fillText(Math.floor(t / 3) % 2 ? 'INSERT COIN' : 'PRESS START', w / 2, h - 20); }
      g.textAlign = 'left';
      // scanlines + tube vignette
      g.fillStyle = 'rgba(0,0,0,0.2)'; for (let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1);
      const vg = g.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, h * 0.8); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)'); g.fillStyle = vg; g.fillRect(0, 0, w, h);
    }, { fps: 8, gain: 1.35 });
    // slightly domed tube face
    const tubeG = new THREE.PlaneGeometry(SW, SH, 16, 12); { const p = tubeG.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / (SW / 2), y = p.getY(i) / (SH / 2); p.setZ(i, 0.012 * (1 - x * x) * (1 - y * y * 0.8)); } tubeG.computeVertexNormals(); }
    add(scr, tubeG, sArc.mat, { p: [0, sOff, 0.004], cast: false, recv: false, name: 'arcadeScreen' });
    const bz = [];
    const bt = 0.024, sideW = (IW - SW) / 2, topH = SL / 2 - SH / 2 - sOff, botH = SL / 2 - SH / 2 + sOff;
    bz.push(xf(rbox(sideW + 0.004, SL, bt, 0.004, 1), { p: [-(SW + sideW) / 2, 0, bt / 2] }), xf(rbox(sideW + 0.004, SL, bt, 0.004, 1), { p: [(SW + sideW) / 2, 0, bt / 2] }));
    bz.push(xf(rbox(SW + 0.004, topH, bt, 0.004, 1), { p: [0, SL / 2 - topH / 2, bt / 2] }), xf(rbox(SW + 0.004, botH, bt, 0.004, 1), { p: [0, -SL / 2 + botH / 2, bt / 2] }));
    add(scr, merge(bz), M.black, { name: 'bezel' });
    const [bc, bx] = canvas(512, 64); bx.fillStyle = '#0a0b0e'; bx.fillRect(0, 0, 512, 64); bx.textAlign = 'center'; bx.textBaseline = 'middle'; bx.font = `13px ${FONT.mono}`; bx.fillStyle = '#8f96a3'; bx.fillText('◄ ► WALK     ● TALK     ● JUMP     ● RUN', 256, 22); bx.fillStyle = BRAND.design; bx.fillText('POST OFFICE · GOL SHEHER', 256, 44);
    add(scr, new THREE.PlaneGeometry(SW, 0.05), new THREE.MeshStandardMaterial({ map: tex(bc, { wrap: false }), roughness: 0.5 }), { p: [0, -SL / 2 + botH / 2, bt + 0.0006], cast: false });
    add(scr, new THREE.PlaneGeometry(IW, SL), Object.assign(M.glassDark.clone(), { opacity: 0.16, envMapIntensity: 2.2 }), { p: [0, 0, bt + 0.004], cast: false, recv: false, order: 7 });

    // --- control panel ---
    const cp = onSeg(4, 0);
    const CL = Math.hypot(O[5][0] - O[4][0], O[5][1] - O[4][1]);
    const [cc, cx] = canvas(1024, 472);
    { cx.fillStyle = '#0d0f16'; cx.fillRect(0, 0, 1024, 472);
      for (let i = 0; i < 9; i++) { cx.fillStyle = [BRAND.design, BRAND.film, BRAND.lime][i % 3]; cx.globalAlpha = 0.85; cx.beginPath(); cx.moveTo(-120 + i * 46, 472); cx.lineTo(-90 + i * 46, 472); cx.lineTo(110 + i * 46, 0); cx.lineTo(80 + i * 46, 0); cx.fill(); } cx.globalAlpha = 1;
      cx.fillStyle = '#0d0f16'; cx.fillRect(360, 0, 664, 472);
      cx.font = `22px ${FONT.mono}`; cx.fillStyle = '#b9c0cc'; cx.textAlign = 'center';
      cx.fillText('MOVE', 268, 440); ['TALK', 'JUMP', 'RUN'].forEach((s2, i) => cx.fillText(s2, 566 + i * 124, 440));
      cx.font = `64px ${FONT.disp}`; cx.fillStyle = '#ffd95a'; cx.fillText('1P', 930, 110); }
    add(cp, rbox(IW, CL, 0.014, 0.004, 2), M.black, { p: [0, 0, 0.007] });
    add(cp, new THREE.PlaneGeometry(IW - 0.008, CL - 0.01), new THREE.MeshStandardMaterial({ map: tex(cc, { wrap: false }), roughness: 0.3 }), { p: [0, 0, 0.0146], cast: false });
    const cb = bucket(cp);
    const jx = -0.125, jy = 0.0;
    cb.put(M.black, cyl(0.026, 0.028, 0.004, 24), { p: [jx, jy, 0.017], r: [Math.PI / 2, 0, 0] });
    cb.put(M.chrome, cyl(0.0055, 0.0055, 0.06, 10), { p: [jx + 0.006, jy + 0.004, 0.046], r: [Math.PI / 2 - 0.07, 0, 0.1] });
    cb.put(M.blackMatte, cyl(0.012, 0.016, 0.006, 16), { p: [jx, jy, 0.021], r: [Math.PI / 2, 0, 0] });
    const btnP = [];
    for (let i = 0; i < 6; i++) { const col = i % 3, row = Math.floor(i / 3); btnP.push([0.035 + col * 0.07 + row * 0.014, 0.034 - row * 0.062 + [0, 0.012, 0.006][col]]); }
    for (const [bx2, by2] of btnP) cb.put(M.black, cyl(0.0185, 0.021, 0.006, 20), { p: [bx2, by2, 0.0175], r: [Math.PI / 2, 0, 0] });
    cb.flush();
    add(cp, sphere(0.0185, 20, 14), new THREE.MeshPhysicalMaterial({ color: 0xc8202c, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 }), { p: [jx + 0.012, jy + 0.008, 0.08], name: 'joyBall' });
    const btnCols = [BRAND.lime, BRAND.film, BRAND.design, '#f0ede6', BRAND.lime, BRAND.film], btnMats = [];
    btnP.forEach(([bx2, by2], i) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(btnCols[i]) }); btnMats.push(m); add(cp, lathe([[0.0142, 0], [0.0142, 0.004], [0.011, 0.007], [0.0001, 0.0075]], 18), m, { p: [bx2, by2, 0.0195], r: [Math.PI / 2, 0, 0], cast: false }); });
    // start buttons on the front lip
    const lip = onSeg(3, 0);
    add(lip, rbox(IW, 0.06, 0.006, 0.002, 1), M.black, { p: [0, 0, 0.003] });
    const startMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.9, 0.85) });
    add(lip, merge([-0.06, 0.06].map((sx2) => xf(cyl(0.011, 0.012, 0.005, 16), { p: [sx2, 0, 0.0075], r: [Math.PI / 2, 0, 0] }))), M.black);
    add(lip, merge([-0.06, 0.06].map((sx2) => xf(cyl(0.008, 0.008, 0.004, 14), { p: [sx2, 0, 0.011], r: [Math.PI / 2, 0, 0] }))), startMat, { cast: false });

    // --- front: coin door, kick plate, vents ---
    const fr = onSeg(1, 0), fb = bucket(fr);  // local y: -0.37 (floor) … +0.37
    const dy0 = 0.09;
    fb.put(M.steel, rbox(0.31, 0.39, 0.012, 0.004, 2), { p: [0, dy0, 0.006] });
    fb.put(M.paint(0x16171a, 0.42, 0.7), rbox(0.285, 0.365, 0.006, 0.004, 2), { p: [0, dy0, 0.014] });
    for (const sx2 of [-0.065, 0.065]) {
      fb.put(M.paint(0x8f9297, 0.35, 1), rbox(0.085, 0.13, 0.008, 0.006, 2), { p: [sx2, dy0 + 0.085, 0.02] });
      fb.put(M.black, rbox(0.005, 0.034, 0.003, 0.001, 1), { p: [sx2 + 0.022, dy0 + 0.1, 0.0245] });
      fb.put(M.black, rbox(0.05, 0.03, 0.006, 0.003, 1), { p: [sx2, dy0 + 0.04, 0.022] });
    }
    fb.put(M.chrome, cyl(0.009, 0.009, 0.008, 14), { p: [0, dy0 + 0.085, 0.02], r: [Math.PI / 2, 0, 0] });
    fb.put(M.black, rbox(0.004, 0.009, 0.004, 0.001, 1), { p: [0, dy0 + 0.085, 0.0245] });
    fb.put(M.black, rbox(0.12, 0.05, 0.008, 0.004, 1), { p: [0, dy0 - 0.11, 0.019] });
    fb.put(M.paint(0x8f9297, 0.35, 1), rbox(0.1, 0.008, 0.012, 0.003, 1), { p: [0, dy0 - 0.088, 0.024] });
    for (const hy of [dy0 + 0.13, dy0 - 0.13]) fb.put(M.steel, cyl(0.006, 0.006, 0.04, 8), { p: [-0.16, hy, 0.012] });
    fb.put(M.alu, rbox(IW, 0.11, 0.004, 0.001, 1), { p: [0, -0.31, 0.002] });
    for (let i = 0; i < 7; i++) fb.put(M.black, rbox(0.2, 0.006, 0.003, 0.001, 1), { p: [0, -0.2 + i * 0.013, 0.002] });
    fb.flush();
    const coinMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 0.5, 0.15) });
    add(fr, merge([-0.065, 0.065].map((sx2) => xf(rbox(0.028, 0.036, 0.004, 0.003, 1), { p: [sx2 - 0.014, dy0 + 0.098, 0.025] }))), coinMat, { cast: false });
    glow(fr, 0xff7a2a, 0.16, [-0.014, dy0 + 0.098, 0.04], 0.3);
    // side art (tall, kept behind the raked front edge)
    const AWp = 384, AHp = 1704;
    const [ac, ax] = canvas(AWp, AHp);
    { const gr = ax.createLinearGradient(0, 0, 0, AHp); gr.addColorStop(0, '#2a7f82'); gr.addColorStop(0.6, '#174a50'); gr.addColorStop(1, '#0a1416'); ax.fillStyle = gr; roundRect(ax, 0, 0, AWp, AHp, 36); ax.fill();
      ax.save(); ax.beginPath(); roundRect(ax, 0, 0, AWp, AHp, 36); ax.clip();
      const ar = rng(5);
      for (let i = 0; i < 90; i++) { ax.fillStyle = `rgba(255,255,255,${0.15 + ar() * 0.5})`; ax.fillRect(ar() * AWp, ar() * 520, 2.4, 2.4); }
      const cols = ['#c4483d', '#f6efdc', '#e0813a', '#f2c14e'];
      for (let i = 0; i < 4; i++) { ax.fillStyle = cols[i]; ax.beginPath(); ax.moveTo(0, 1010 + i * 62); ax.lineTo(AWp, 760 + i * 62); ax.lineTo(AWp, 802 + i * 62); ax.lineTo(0, 1052 + i * 62); ax.fill(); }
      ax.fillStyle = '#07080f'; let q = 0; while (q < AWp) { const bw = ar.range(34, 80), bh = ar.range(70, 230); ax.fillRect(q, AHp - bh, bw, bh); if (ar() < 0.45) { ax.beginPath(); ax.arc(q + bw / 2, AHp - bh, bw * 0.36, Math.PI, 0); ax.fill(); ax.fillRect(q + bw / 2 - 2, AHp - bh - bw * 0.36 - 18, 4, 20); } q += bw + 4; }
      for (let i = 0; i < 70; i++) { ax.fillStyle = `rgba(255,${190 + ar() * 60 | 0},110,${0.5 + ar() * 0.5})`; ax.fillRect(ar() * AWp, AHp - 190 + ar() * 180, 5, 7); }
      // a red letterbox standing on the stripes
      const cy = 800;
      { const mg = ax.createRadialGradient(190, cy, 60, 190, cy, 250); mg.addColorStop(0, 'rgba(244,236,208,0.95)'); mg.addColorStop(0.62, 'rgba(244,236,208,0.9)'); mg.addColorStop(0.66, 'rgba(244,236,208,0.16)'); mg.addColorStop(1, 'rgba(244,236,208,0)'); ax.fillStyle = mg; ax.fillRect(0, cy - 260, AWp, 520); }
      ax.strokeStyle = '#16282c'; ax.lineWidth = 7; ax.lineJoin = 'round';
      const slab = (x, y, w2, h2, r, c) => { ax.fillStyle = c; ax.beginPath(); roundRect(ax, x, y, w2, h2, r); ax.fill(); ax.stroke(); };
      slab(106, cy + 186, 168, 40, 6, '#16282c'); slab(118, cy - 96, 144, 286, 8, '#c4483d');
      ax.fillStyle = 'rgba(0,0,0,0.18)'; ax.fillRect(222, cy - 92, 36, 278);
      ax.fillStyle = '#c4483d'; ax.beginPath(); ax.moveTo(108, cy - 104); ax.quadraticCurveTo(190, cy - 214, 272, cy - 104); ax.closePath(); ax.fill(); ax.stroke(); slab(100, cy - 112, 180, 26, 8, '#a8372f');
      slab(142, cy - 62, 96, 18, 6, '#16282c');
      ax.save(); ax.translate(196, cy - 78); ax.rotate(-0.14); ax.fillStyle = '#fbf3dd'; ax.lineWidth = 5; ax.beginPath(); ax.rect(-42, -34, 84, 48); ax.fill(); ax.stroke(); ax.beginPath(); ax.moveTo(-42, -34); ax.lineTo(0, -2); ax.lineTo(42, -34); ax.stroke(); ax.restore();
      slab(140, cy - 14, 100, 78, 6, '#fbf3dd'); ax.textAlign = 'center'; ax.textBaseline = 'middle'; ax.fillStyle = '#c4483d'; ax.font = `bold 46px ${HINDI}`; ax.fillText('डाक', 190, cy + 28);
      ax.textBaseline = 'alphabetic';
      ax.save(); ax.translate(250, 520); ax.rotate(-Math.PI / 2); ax.font = `150px ${FONT.disp}`; ax.fillStyle = '#f5c84f'; ax.textAlign = 'left'; ax.fillText('DAKIYA', 0, 0); ax.font = `44px ${FONT.disp}`; ax.fillStyle = '#fbf3dd'; ax.fillText('A VERY SMALL ROUND TOWN', 4, 62); ax.restore();
      ax.restore(); }
    const artMat = new THREE.MeshStandardMaterial({ map: tex(ac, { wrap: false }), roughness: 0.42, transparent: true, alphaTest: 0.5 });
    add(ag, merge([-1, 1].map((s) => xf(new THREE.PlaneGeometry(0.32, 1.42), { p: [s * (HW + 0.0022), 0.84, -0.155], r: [0, s * Math.PI / 2, 0] }))), artMat, { cast: false });
    // leg levellers + power lead to the wall
    add(ag, merge([-1, 1].flatMap((sx2) => [-0.3, 0.2].map((sz) => xf(cyl(0.018, 0.022, 0.014, 10), { p: [sx2 * 0.24, -0.006, sz] })))), M.steel);
    add(ag, tube([[0.1, 0.08, -0.34], [0.12, 0.02, -0.42], [0.3, 0.0, -0.44]], 0.004, 5, 14), M.rubber, { cast: false });
    blobShadow(room, 1.0, 1.05, [-3.12, 0, 2.56], 0.5);

    itemHit(ag, 'd-dakiya', 'Dakiya');
    ctx.spot('d-dakiya', [-3.0, 1.9, 2.62], { cam: [-1.85, 1.3, 2.78], look: [-3.1, 1.15, 2.56] });
    ctx.parts.arcade = { g: ag, screen: sArc, marquee: mqMat };
    const cA = new THREE.Color();
    ctx.tick((t) => {
      const step = Math.floor(t * 3) % 8;
      btnMats.forEach((m, i) => { const on = ctx.state.party ? (Math.floor(t * 10) + i) % 2 : (i === step || i === step - 1 ? 1 : 0); cA.set(btnCols[i]); m.color.copy(cA).multiplyScalar(0.55 + 1.6 * on); });
      const fl = 1.45 + 0.07 * Math.sin(t * 50) * Math.sin(t * 3.1);
      mqMat.color.setRGB(fl, fl, fl); mqGlow.material.opacity = 0.2 + 0.03 * Math.sin(t * 2.3);
      const sb = Math.floor(t * 1.6) % 2 ? 0.95 : 0.35; startMat.color.setRGB(sb, sb, sb * 0.93);
    });
  }

  // =====================================================================
  // SHOP STOOL
  // =====================================================================
  {
    const st = group(zg, { p: [-2.66, 0, 1.0], r: [0, 0.4, 0], name: 'stool' });
    add(st, boxUV(lathe([[0.0001, 0.6], [0.15, 0.6], [0.165, 0.612], [0.165, 0.628], [0.15, 0.638], [0.06, 0.632], [0.0001, 0.63]], 40, false), 0.4), M.oak);
    const lg = [];
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.4; lg.push(tube([[Math.cos(a) * 0.1, 0.6, Math.sin(a) * 0.1], [Math.cos(a) * 0.15, 0.3, Math.sin(a) * 0.15], [Math.cos(a) * 0.2, 0.012, Math.sin(a) * 0.2]], 0.011, 8, 12)); lg.push(xf(cyl(0.014, 0.016, 0.014, 10), { p: [Math.cos(a) * 0.2, 0.007, Math.sin(a) * 0.2] })); }
    lg.push(xf(new THREE.TorusGeometry(0.166, 0.008, 8, 40), { p: [0, 0.22, 0], r: [Math.PI / 2, 0, 0] }));
    lg.push(xf(cyl(0.11, 0.11, 0.006, 24), { p: [0, 0.597, 0] }));
    add(st, merge(lg), M.steel);
    blobShadow(room, 0.6, 0.6, [-2.66, 0, 1.0], 0.4);
  }

  // =====================================================================
  // zone view
  // =====================================================================
  ctx.views.design = { cam: [0.1, 1.72, 1.75], look: [-3.4, 0.98, 1.8], fov: 46 };
}

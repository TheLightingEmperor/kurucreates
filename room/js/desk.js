// desk.js — the workstation: desk, three screens, PC with a glass side, keyboard, lamp, chair, neon.
import * as THREE from 'three';
import { rbox, box, cyl, add, group, boxUV, merge, xf, rng, glow, tube, lathe, TAU, sphere, cushion, cable, extrude, roundedRectShape, blobShadow, loft } from './kit.js';
import { canvas, tex } from './tex.js';
import { Screens, drawMain, drawCode, drawLaptop, BRAND, FONT } from './screens.js';

export const DESK = { x: -0.75, z: -2.51, top: 0.745, w: 2.4, d: 0.86 };

// bend a flat (XY) geometry around a vertical axis so its edges come toward +Z
function bend(g, R) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), a = x / R, r = R - z;
    p.setXYZ(i, Math.sin(a) * r, p.getY(i), R - Math.cos(a) * r);
  }
  g.computeVertexNormals();
  return g;
}

// ---------- monoline neon alphabet (x-height = 1) ----------
const ell = (cx, cy, rx, ry, n = 14) => { const a = []; for (let i = 0; i <= n; i++) { const t = (i / n) * TAU + Math.PI * 0.5; a.push([cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]); } return a; };
const GLYPH = {
  f: { w: 0.56, s: [[[0.56, 1.5], [0.42, 1.62], [0.27, 1.52], [0.22, 1.25], [0.22, 0]], [[0.02, 1.0], [0.46, 1.0]]] },
  i: { w: 0.26, s: [[[0.1, 1.0], [0.1, 0]], [[0.1, 1.3], [0.1, 1.36]]] },
  l: { w: 0.36, s: [[[0.1, 1.6], [0.1, 0.2], [0.16, 0.04], [0.28, 0.0]]] },
  m: { w: 0.98, s: [[[0.08, 1.0], [0.08, 0]], [[0.08, 0.7], [0.18, 0.93], [0.34, 1.0], [0.45, 0.86], [0.46, 0.6], [0.46, 0]], [[0.46, 0.7], [0.56, 0.93], [0.72, 1.0], [0.83, 0.86], [0.84, 0.6], [0.84, 0]]] },
  s: { w: 0.6, s: [[[0.5, 0.84], [0.4, 0.97], [0.24, 1.0], [0.11, 0.9], [0.1, 0.72], [0.28, 0.54], [0.45, 0.4], [0.5, 0.22], [0.4, 0.05], [0.24, 0.0], [0.08, 0.13]]] },
  o: { w: 0.66, s: [ell(0.3, 0.5, 0.23, 0.5)] },
  r: { w: 0.5, s: [[[0.08, 1.0], [0.08, 0]], [[0.08, 0.68], [0.17, 0.9], [0.3, 1.0], [0.44, 0.95]]] },
  a: { w: 0.74, s: [ell(0.3, 0.48, 0.22, 0.48), [[0.52, 1.0], [0.52, 0.16], [0.58, 0.03], [0.68, 0.0]]] },
  g: { w: 0.68, s: [ell(0.3, 0.5, 0.22, 0.48), [[0.52, 1.0], [0.52, -0.28], [0.45, -0.5], [0.29, -0.58], [0.12, -0.48]]] },
  e: { w: 0.64, s: [[[0.09, 0.52], [0.5, 0.52], [0.5, 0.74], [0.4, 0.95], [0.26, 1.0], [0.12, 0.88], [0.07, 0.5], [0.13, 0.14], [0.28, 0.0], [0.44, 0.06], [0.53, 0.2]]] },
  n: { w: 0.62, s: [[[0.08, 1.0], [0.08, 0]], [[0.08, 0.7], [0.18, 0.93], [0.36, 1.0], [0.47, 0.86], [0.48, 0.6], [0.48, 0]]] },
  t: { w: 0.5, s: [[[0.2, 1.45], [0.2, 0.2], [0.27, 0.04], [0.42, 0.0]], [[0.02, 1.0], [0.44, 1.0]]] },
  '&': { w: 0.76, s: [[[0.64, 0.0], [0.24, 0.72], [0.16, 1.05], [0.3, 1.3], [0.45, 1.12], [0.36, 0.85], [0.12, 0.5], [0.09, 0.22], [0.24, 0.0], [0.45, 0.08], [0.63, 0.46]]] },
  ',': { w: 0.26, s: [[[0.1, 0.1], [0.11, -0.02], [0.04, -0.2]]] },
  '.': { w: 0.26, s: [[[0.1, 0.0], [0.1, 0.07]]] },
  ' ': { w: 0.34, s: [] },
};
export function neonWord(str, unit, radius, color, power = 3.2) {
  const g = new THREE.Group(), tubes = [], caps = [];
  let x = 0;
  for (const ch of str) {
    const G = GLYPH[ch]; if (!G) continue;
    for (const st of G.s) {
      const pts = st.map(([px, py]) => new THREE.Vector3((x + px) * unit, py * unit, 0));
      tubes.push(tube(pts, radius, 8, Math.max(6, pts.length * 5), false, 0.5));
      // glass ends that dive back into the plate
      for (const e of [pts[0], pts[pts.length - 1]]) caps.push(xf(sphere(radius * 1.02, 8, 6), { p: [e.x, e.y, 0] }));
    }
    x += G.w + 0.07;
  }
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) });
  const m = new THREE.Mesh(merge([...tubes, ...caps]), mat);
  g.add(m); g.userData = { width: x * unit, mat, base: new THREE.Color(color), power };
  return g;
}

export function buildDesk(ctx) {
  const { M, room } = ctx;
  const D = DESK, R = rng(202);
  const S = ctx.screens;
  const dg = group(room, { name: 'desk' });
  const top = D.top;

  // ---------- desk ----------
  add(dg, boxUV(xf(rbox(D.w, 0.036, D.d, 0.012, 3), { p: [D.x, top - 0.018, D.z] }), 1.2), M.walnut, { name: 'deskTop' });
  {
    const legs = [];
    for (const sx of [-1, 1]) {
      const lx = D.x + sx * (D.w / 2 - 0.22);
      legs.push(xf(rbox(0.075, top - 0.06, 0.055, 0.006, 2), { p: [lx, (top - 0.06) / 2 + 0.024, D.z + 0.02] }));
      legs.push(xf(rbox(0.075, 0.026, 0.7, 0.008, 2), { p: [lx, 0.013, D.z] }));
      legs.push(xf(rbox(0.11, 0.012, 0.5, 0.004, 1), { p: [lx, top - 0.042, D.z] }));
      for (const fz of [-0.33, 0.33]) legs.push(xf(cyl(0.018, 0.022, 0.012, 12), { p: [lx, 0.004, D.z + fz] }));
    }
    legs.push(xf(rbox(D.w - 0.5, 0.05, 0.03, 0.004, 1), { p: [D.x, top - 0.07, D.z - 0.12] }));
    // cable tray
    legs.push(xf(rbox(1.3, 0.012, 0.13, 0.004, 1), { p: [D.x, top - 0.16, D.z - 0.3] }));
    legs.push(xf(rbox(1.3, 0.08, 0.008, 0.003, 1), { p: [D.x, top - 0.12, D.z - 0.36] }));
    add(dg, merge(legs), M.steel);
    // power strip + cables in the tray
    add(dg, rbox(0.34, 0.03, 0.05, 0.006, 2), M.white, { p: [D.x - 0.2, top - 0.14, D.z - 0.3] });
    glow(dg, 0xff4020, 0.035, [D.x - 0.34, top - 0.122, D.z - 0.29], 0.9);
    const cab = [];
    const rr = rng(77);
    for (let i = 0; i < 7; i++) cab.push(cable([D.x - 0.3 + i * 0.09, top - 0.13, D.z - 0.3], [D.x - 0.5 + rr() * 1.1, top - 0.03, D.z - 0.38], rr.range(0.03, 0.09), 0.004, 5));
    cab.push(cable([D.x - 0.36, top - 0.14, D.z - 0.3], [D.x - 1.3, 0.02, D.z - 0.38], 0.2, 0.005, 5));
    add(dg, merge(cab), M.rubber, { cast: false });
  }
  // drawer unit
  {
    const ux = D.x - D.w / 2 + 0.3, uz = D.z + 0.02;
    add(dg, rbox(0.42, 0.56, 0.56, 0.01, 2), M.white, { p: [ux, 0.33, uz] });
    const fr = [], hd = [];
    for (let i = 0; i < 3; i++) {
      const hh = [0.14, 0.14, 0.24][i], yy = [0.53, 0.38, 0.18][i];
      fr.push(xf(rbox(0.4, hh - 0.012, 0.014, 0.005, 2), { p: [ux, yy, uz + 0.283] }));
      hd.push(xf(rbox(0.12, 0.012, 0.014, 0.004, 1), { p: [ux, yy + hh / 2 - 0.03, uz + 0.298] }));
    }
    add(dg, merge(fr), M.paint(0xe6e1d8, 0.45));
    add(dg, merge(hd), M.alu);
    for (const cx of [-0.17, 0.17]) for (const cz of [-0.23, 0.23]) add(dg, cyl(0.022, 0.022, 0.03, 12), M.black, { p: [ux + cx, 0.025, uz + cz], r: [0, 0, Math.PI / 2] });
  }

  // ---------- desk mat ----------
  add(dg, rbox(0.92, 0.004, 0.4, 0.002, 1), M.fabric(0x26282c, { weave: 'pileN', scale: 5, n: 0.8, sheen: 0.3 }), { p: [D.x + 0.04, top + 0.002, D.z + 0.21], cast: false });

  // ---------- main ultrawide (curved) ----------
  const mon = group(dg, { p: [D.x, 1.2, D.z - 0.2], name: 'monitorMain' });
  {
    const W = 0.84, H = 0.36, RC = 1.5;
    const sMain = S.add('main', 1536, 660, drawMain, { fps: 12, gain: 1.35 });
    add(mon, bend(new THREE.PlaneGeometry(W, H, 40, 1), RC), sMain.mat, { p: [0, 0, 0.0135], cast: false, recv: false, name: 'screenMain' });
    add(mon, bend(new THREE.BoxGeometry(W + 0.016, H + 0.018, 0.024, 40, 1, 1), RC), M.black);
    add(mon, bend(new THREE.BoxGeometry(W * 0.5, H * 0.6, 0.03, 16, 1, 1).translate(0, 0, -0.024), RC), M.blackMatte);
    add(mon, bend(new THREE.PlaneGeometry(W, H, 40, 1), RC), M.glass, { p: [0, 0, 0.0145], cast: false, recv: false, order: 6 }).material = M.glass.clone();
    mon.children[mon.children.length - 1].material.opacity = 0.06;
    // chin logo + power led
    glow(mon, 0xffffff, 0.02, [W / 2 - 0.02, -H / 2 - 0.004, 0.06], 0.7);
    // arm: clamp, post, two links, VESA
    const arm = [];
    arm.push(xf(rbox(0.09, 0.02, 0.1, 0.004, 1), { p: [0, top + 0.01 - 1.2, -0.17] }));
    arm.push(xf(cyl(0.02, 0.02, 0.34, 16), { p: [0, top + 0.18 - 1.2, -0.17] }));
    arm.push(xf(rbox(0.05, 0.045, 0.16, 0.012, 2), { p: [0, -0.08, -0.1], r: [0.5, 0, 0] }));
    arm.push(xf(cyl(0.024, 0.024, 0.05, 16), { p: [0, -0.04, -0.045], r: [Math.PI / 2, 0, 0] }));
    arm.push(xf(rbox(0.11, 0.11, 0.012, 0.004, 1), { p: [0, -0.02, -0.03] }));
    add(mon, merge(arm), M.steel);
    // webcam
    add(mon, rbox(0.075, 0.026, 0.028, 0.01, 2), M.black, { p: [0, H / 2 + 0.02, 0.01] });
    add(mon, cyl(0.009, 0.009, 0.006, 14), M.blackGloss, { p: [0, H / 2 + 0.02, 0.026], r: [Math.PI / 2, 0, 0] });
    ctx.parts.webcamLed = glow(mon, 0x40ff60, 0.018, [0.026, H / 2 + 0.02, 0.026], 0.9);
    // sticky notes on the bezel
    const notes = [[0xf6e27a, -0.3, 0.05], [0xff9aa8, -0.18, -0.04], [0xa8e6a1, 0.26, 0.03]];
    notes.forEach(([c, nx, rz], i) => add(mon, bend(new THREE.PlaneGeometry(0.055, 0.055).translate(nx, -H / 2 - 0.02, 0.0002), RC), M.paint(c, 0.9), { p: [0, 0, 0.0142], r: [0, 0, rz], cast: false }));
    // monitor light bar
    add(mon, rbox(0.42, 0.018, 0.022, 0.008, 2), M.black, { p: [0, H / 2 + 0.006, 0.05] });
    const spill = new THREE.RectAreaLight(new THREE.Color(0.72, 0.84, 1.0), 5.5, W * 0.95, H * 0.9);
    spill.position.set(0, 0, 0.05); spill.lookAt(0, 0, 5);
    mon.add(spill); mon.children[mon.children.length - 1].rotation.set(0, 0, 0);
    spill.lookAt(new THREE.Vector3(D.x, 1.15, 5));
    ctx.lights.monitor = spill;
  }

  // ---------- vertical side monitor ----------
  const mv = group(dg, { p: [D.x - 0.66, 1.2, D.z - 0.12], r: [0, 0.42, 0], name: 'monitorSide' });
  {
    const W = 0.325, H = 0.565;
    const sCode = S.add('code', 512, 890, drawCode, { fps: 12, gain: 1.3 }); sCode.ctx3 = ctx;
    add(mv, new THREE.PlaneGeometry(W, H), sCode.mat, { p: [0, 0, 0.0125], cast: false, recv: false, name: 'screenCode' });
    add(mv, rbox(W + 0.014, H + 0.016, 0.022, 0.006, 2), M.black);
    add(mv, rbox(W * 0.5, H * 0.4, 0.02, 0.008, 2), M.blackMatte, { p: [0, 0, -0.02] });
    const st = [];
    st.push(xf(cyl(0.016, 0.016, 0.46, 14), { p: [0, -0.23, -0.05] }));
    st.push(xf(cyl(0.11, 0.115, 0.012, 32), { p: [0, top + 0.006 - 1.2, -0.05] }));
    st.push(xf(rbox(0.05, 0.05, 0.04, 0.006, 1), { p: [0, -0.02, -0.035] }));
    add(mv, merge(st), M.alu);
  }

  // ---------- laptop on a stand ----------
  const lap = group(dg, { p: [D.x + 0.63, top, D.z - 0.07], r: [0, -0.42, 0], name: 'laptop' });
  {
    const stand = [];
    stand.push(xf(rbox(0.24, 0.006, 0.2, 0.003, 1), { p: [0, 0.003, 0] }));
    stand.push(xf(rbox(0.03, 0.11, 0.012, 0.004, 1), { p: [-0.09, 0.055, -0.04], r: [0.35, 0, 0] }));
    stand.push(xf(rbox(0.03, 0.11, 0.012, 0.004, 1), { p: [0.09, 0.055, -0.04], r: [0.35, 0, 0] }));
    stand.push(xf(rbox(0.26, 0.006, 0.22, 0.003, 1), { p: [0, 0.105, 0.0], r: [0.2, 0, 0] }));
    add(lap, merge(stand), M.alu);
    const body = group(lap, { p: [0, 0.112, 0.0], r: [0.2, 0, 0] });
    add(body, rbox(0.31, 0.012, 0.215, 0.006, 2), M.alu, { p: [0, 0.006, 0] });
    add(body, rbox(0.27, 0.001, 0.105, 0.0005, 1), M.blackMatte, { p: [0, 0.0125, -0.035], cast: false });
    add(body, rbox(0.11, 0.001, 0.065, 0.0005, 1), M.paint(0x9da0a6, 0.4, 1), { p: [0, 0.0125, 0.065], cast: false });
    const lid = group(body, { p: [0, 0.012, -0.105], r: [-0.42, 0, 0] });
    add(lid, rbox(0.31, 0.2, 0.007, 0.004, 2), M.alu, { p: [0, 0.1, 0] });
    const sL = S.add('laptop', 640, 400, drawLaptop, { fps: 10, gain: 1.2 }); sL.ctx3 = ctx;
    add(lid, new THREE.PlaneGeometry(0.295, 0.185), sL.mat, { p: [0, 0.1, 0.0038], cast: false, recv: false, name: 'screenLaptop' });
  }

  // ---------- keyboard ----------
  const kb = group(dg, { p: [D.x, top + 0.006, D.z + 0.215], r: [0.09, 0, 0], name: 'keyboard' });
  {
    const U = 0.019;
    add(kb, rbox(15 * U + 0.022, 0.022, 6 * U + 0.02, 0.008, 3), M.paint(0x2a2d33, 0.45, 0.4), { p: [0, 0.008, 0] });
    const rows = [
      Array(15).fill(1), [...Array(13).fill(1), 2], [1.5, ...Array(12).fill(1), 1.5], [1.75, ...Array(11).fill(1), 2.25],
      [2.25, ...Array(10).fill(1), 1.75, 1], [1.25, 1.25, 1.25, 5.25, 1, 1, 1, 1, 1, 1],
    ];
    const keys = [];
    rows.forEach((row, r) => { let x = -7.5 * U; row.forEach((w, i) => { keys.push({ x: x + (w * U) / 2, z: (r - 2.5) * U, w, r, i }); x += w * U; }); });
    const cap = rbox(U - 0.0022, 0.0085, U - 0.0022, 0.0028, 2);
    const im = new THREE.InstancedMesh(cap, new THREE.MeshStandardMaterial({ roughness: 0.62 }), keys.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), po = new THREE.Vector3(), col = new THREE.Color();
    keys.forEach((k, n) => {
      sc.set((k.w * U - 0.0022) / (U - 0.0022), 1, 1); po.set(k.x, 0.0232, k.z);
      m4.compose(po, q, sc); im.setMatrixAt(n, m4);
      const mod = k.w > 1 || k.r === 0 || (k.r === 4 && k.i === 12) || (k.r === 5 && k.w === 1);
      let c = mod ? 0x3b3f47 : 0xd9d4c8;
      if (k.r === 0 && k.i === 0) c = 0xc8ff47; if (k.r === 3 && k.w === 2.25) c = 0xff3b4e; if (k.r === 5 && k.w === 5.25) c = 0xd9d4c8;
      if (k.r === 4 && k.i === 12) c = 0x6ea8ff;
      im.setColorAt(n, col.set(c));
    });
    im.castShadow = true; im.receiveShadow = true; kb.add(im);
    ctx.parts.keys = { mesh: im, keys, U, m4, q, sc, po, press: new Float32Array(keys.length) };
    // coiled cable to the back
    const coil = [];
    for (let i = 0; i <= 90; i++) { const u = i / 90; coil.push([0.11 + Math.cos(u * TAU * 14) * 0.006, 0.012 + Math.sin(u * TAU * 14) * 0.006, -0.07 - u * 0.2]); }
    add(kb, tube(coil, 0.0022, 5, 360), M.paint(0xc8ff47, 0.5), { cast: false });
    add(kb, cyl(0.005, 0.005, 0.03, 10), M.alu, { p: [0.11, 0.012, -0.066], r: [Math.PI / 2, 0, 0] });
    // wrist rest
    add(dg, boxUV(xf(rbox(0.3, 0.018, 0.075, 0.009, 3), { p: [D.x, top + 0.013, D.z + 0.33] }), 0.4), M.oak);
  }

  // ---------- mouse ----------
  {
    const mg = group(dg, { p: [D.x + 0.31, top + 0.004, D.z + 0.24], r: [0, -0.12, 0], name: 'mouse' });
    const body = loft([
      { p: [0, 0.004, 0.058], rx: 0.02, rz: 0.006 }, { p: [0, 0.012, 0.04], rx: 0.03, rz: 0.014 }, { p: [0, 0.017, 0.012], rx: 0.032, rz: 0.021 },
      { p: [0, 0.016, -0.02], rx: 0.031, rz: 0.019 }, { p: [0, 0.011, -0.046], rx: 0.027, rz: 0.012 }, { p: [0, 0.005, -0.058], rx: 0.018, rz: 0.005 },
    ], { radial: 20, sub: 5, side: [1, 0, 0] });
    add(mg, body, M.paint(0x1a1b1e, 0.5));
    add(mg, cyl(0.0045, 0.0045, 0.007, 12), M.rubber, { p: [0, 0.032, -0.03], r: [0, 0, Math.PI / 2] });
    add(mg, rbox(0.0012, 0.004, 0.05, 0.0005, 1), M.black, { p: [0, 0.0315, -0.036], r: [0.25, 0, 0], cast: false });
    ctx.parts.mouse = mg; ctx.anchors.mouse = new THREE.Vector3(D.x + 0.31, top + 0.04, D.z + 0.24);
  }

  // ---------- PC tower with glass side ----------
  const pc = group(dg, { p: [D.x + 0.99, top, D.z + 0.02], r: [0, 1.05, 0], name: 'pc' });
  {
    const w = 0.22, h = 0.46, d = 0.44;
    const shell = [];
    shell.push(xf(rbox(w, 0.012, d, 0.004, 1), { p: [0, 0.018, 0] }));
    shell.push(xf(rbox(w, 0.012, d, 0.004, 1), { p: [0, h, 0] }));
    shell.push(xf(rbox(0.012, h, d, 0.004, 1), { p: [w / 2 - 0.006, h / 2 + 0.01, 0] }));
    shell.push(xf(rbox(w, h, 0.012, 0.004, 1), { p: [0, h / 2 + 0.01, -d / 2 + 0.006] }));
    for (const fx of [-0.08, 0.08]) for (const fz of [-0.17, 0.17]) shell.push(xf(cyl(0.014, 0.016, 0.014, 12), { p: [fx, 0.006, fz] }));
    // PSU shroud + drive cage
    shell.push(xf(rbox(w - 0.014, 0.085, d - 0.02, 0.004, 1), { p: [0, 0.066, 0] }));
    add(pc, merge(shell), M.paint(0x16171a, 0.5, 0.6));
    // glass: left side (-x) and front (+z)
    const gl = M.glassDark.clone(); gl.opacity = 0.32;
    add(pc, rbox(0.005, h - 0.02, d - 0.012, 0.002, 1), gl, { p: [-w / 2 + 0.003, h / 2 + 0.012, 0], cast: false, order: 8 });
    add(pc, rbox(w - 0.012, h - 0.02, 0.005, 0.002, 1), gl, { p: [0, h / 2 + 0.012, d / 2 - 0.003], cast: false, order: 8 });
    // motherboard
    const [mc, mx] = canvas(256, 256);
    mx.fillStyle = '#0b0d10'; mx.fillRect(0, 0, 256, 256);
    const mr = rng(31);
    mx.strokeStyle = 'rgba(120,140,160,0.25)'; mx.lineWidth = 1;
    for (let i = 0; i < 70; i++) { const x0 = mr() * 256, y0 = mr() * 256; mx.beginPath(); mx.moveTo(x0, y0); const l = mr.range(10, 60); mx.lineTo(x0 + l, y0); mx.lineTo(x0 + l + 8, y0 + 8); mx.stroke(); }
    for (let i = 0; i < 40; i++) { mx.fillStyle = mr() < 0.5 ? '#22262c' : '#3a3f47'; mx.fillRect(mr() * 240, mr() * 240, mr.range(4, 18), mr.range(4, 12)); }
    add(pc, new THREE.PlaneGeometry(d * 0.72, h * 0.74), new THREE.MeshStandardMaterial({ map: tex(mc), roughness: 0.6, metalness: 0.3 }), { p: [w / 2 - 0.014, h * 0.58, -0.03], r: [0, -Math.PI / 2, 0] });
    const rgbMats = [];
    const rgbMat = () => { const m = new THREE.MeshBasicMaterial({ color: 0xffffff }); rgbMats.push(m); return m; };
    // fans: front x3, rear x1, top x2
    const fans = [];
    const fan = (p, r, rad = 0.058) => {
      const f = group(pc, { p, r });
      add(f, new THREE.TorusGeometry(rad, 0.005, 8, 40), rgbMat(), { cast: false });
      add(f, rbox(rad * 2 + 0.014, rad * 2 + 0.014, 0.022, 0.006, 1), M.black, { p: [0, 0, -0.013] }).material = M.blackMatte;
      const rot = group(f);
      add(rot, cyl(0.016, 0.016, 0.016, 16), M.black, { r: [Math.PI / 2, 0, 0] });
      // nine swept blades: each a curved, pitched sheet that widens toward the rim
      const bp = [], bi = [], NR = 8, NC = 4;
      for (let i = 0; i < 9; i++) {
        const a0 = (i / 9) * TAU, base = bp.length / 3;
        for (let k = 0; k <= NR; k++) for (let c = 0; c <= NC; c++) {
          const u = k / NR, v = c / NC * 2 - 1, r = rad * (0.3 + 0.62 * u);
          const ang = a0 + u * 0.75 + v * (0.3 - 0.06 * u) * (0.55 + 0.45 * Math.sin(u * Math.PI * 0.9 + 0.3));
          bp.push(Math.cos(ang) * r, Math.sin(ang) * r, v * 0.006 * (1 - 0.3 * u));
        }
        for (let k = 0; k < NR; k++) for (let c = 0; c < NC; c++) { const q = base + k * (NC + 1) + c; bi.push(q, q + NC + 1, q + 1, q + 1, q + NC + 1, q + NC + 2); }
      }
      const bladeG = new THREE.BufferGeometry(); bladeG.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bladeG.setIndex(bi); bladeG.computeVertexNormals();
      add(rot, bladeG, new THREE.MeshStandardMaterial({ color: 0x9fb0c0, transparent: true, opacity: 0.42, roughness: 0.3, depthWrite: false, side: THREE.DoubleSide }), { cast: false });
      fans.push(rot);
    };
    for (let i = 0; i < 3; i++) fan([0, 0.165 + i * 0.125, d / 2 - 0.03], [0, 0, 0]);
    fan([0, h - 0.11, -d / 2 + 0.03], [0, Math.PI, 0], 0.05);
    for (const fz of [-0.07, 0.07]) fan([0, h - 0.03, fz], [-Math.PI / 2, 0, 0], 0.055);
    // GPU: a slab with a glowing edge and its own fans
    add(pc, rbox(0.11, 0.05, 0.29, 0.006, 2), M.paint(0x1d1f23, 0.4, 0.7), { p: [0.02, 0.24, -0.04] });
    add(pc, rbox(0.004, 0.012, 0.22, 0.002, 1), rgbMat(), { p: [-0.037, 0.255, -0.04], cast: false });
    for (const fz of [-0.13, -0.04, 0.05]) add(pc, cyl(0.036, 0.036, 0.004, 24), M.blackMatte, { p: [0.02, 0.213, fz] });
    // CPU block with a little round display
    add(pc, cyl(0.036, 0.036, 0.03, 32), M.black, { p: [w / 2 - 0.045, h * 0.7, -0.03], r: [0, 0, Math.PI / 2] });
    add(pc, new THREE.TorusGeometry(0.033, 0.003, 8, 36), rgbMat(), { p: [w / 2 - 0.062, h * 0.7, -0.03], r: [0, Math.PI / 2, 0], cast: false });
    const sT = S.add('cpu', 96, 96, (g, t, W2, H2) => { g.fillStyle = '#050608'; g.fillRect(0, 0, W2, H2); g.fillStyle = BRAND.lime; g.font = `bold 34px ${FONT.mono}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`${46 + Math.round(Math.sin(t * 0.3) * 4)}°`, 48, 44); g.font = `11px ${FONT.mono}`; g.fillStyle = '#9aa0ab'; g.fillText('CPU', 48, 72); }, { fps: 1, gain: 1.6 });
    add(pc, new THREE.CircleGeometry(0.028, 28), sT.mat, { p: [w / 2 - 0.0615, h * 0.7, -0.03], r: [0, -Math.PI / 2, 0], cast: false });
    // AIO tubes
    add(pc, tube([[w / 2 - 0.05, h * 0.7 + 0.03, -0.03], [0.03, h * 0.86, -0.02], [0.0, h - 0.06, 0.02]], 0.007, 8, 24), M.rubber);
    add(pc, tube([[w / 2 - 0.05, h * 0.7 + 0.03, -0.05], [0.04, h * 0.84, -0.07], [0.0, h - 0.06, -0.06]], 0.007, 8, 24), M.rubber);
    // RAM
    for (let i = 0; i < 4; i++) { add(pc, rbox(0.03, 0.12, 0.006, 0.002, 1), M.paint(0x22252a, 0.35, 0.8), { p: [w / 2 - 0.03, h * 0.7, 0.045 + i * 0.011] }); add(pc, rbox(0.006, 0.118, 0.005, 0.002, 1), rgbMat(), { p: [w / 2 - 0.047, h * 0.7, 0.045 + i * 0.011], cast: false }); }
    // power button
    add(pc, cyl(0.008, 0.008, 0.004, 16), M.alu, { p: [-0.07, h + 0.008, d / 2 - 0.04] });
    glow(pc, 0xffffff, 0.02, [-0.07, h + 0.012, d / 2 - 0.04], 0.8);
    const pl = new THREE.PointLight(0xc8ff47, 1.4, 2.2, 1.8); pl.position.set(-0.02, h * 0.55, 0.02); pc.add(pl);
    const cols = [new THREE.Color(BRAND.lime), new THREE.Color(BRAND.design), new THREE.Color(BRAND.film)], c = new THREE.Color(), c2 = new THREE.Color();
    ctx.tick((t, dt) => {
      const speed = ctx.state.party ? 6 : 1;
      fans.forEach((f, i) => { f.rotation.z -= dt * (14 + i * 2) * speed; });
      rgbMats.forEach((m, i) => {
        const u = ((t * (ctx.state.party ? 1.2 : 0.06) + i * 0.035) % 1) * 3, k = Math.floor(u), f = u - k;
        c.copy(cols[k % 3]).lerp(cols[(k + 1) % 3], f * f * (3 - 2 * f));
        if (i === 0) c2.copy(c);
        m.color.copy(c).multiplyScalar(2.6);
      });
      pl.color.copy(c2);
    });
  }

  // ---------- desk lamp (articulated) ----------
  {
    const lg = group(dg, { p: [D.x - 1.02, top, D.z - 0.24], name: 'deskLamp' });
    add(lg, lathe([[0.085, 0], [0.088, 0.012], [0.07, 0.022], [0.02, 0.03], [0.014, 0.05]], 36, true, 4), M.paint(0x1f2a24, 0.35, 0.3));
    const j1 = group(lg, { p: [0, 0.05, 0], r: [0, 0.75, 0.42] });
    const armGeo = merge([xf(cyl(0.006, 0.006, 0.42, 8), { p: [-0.012, 0.21, 0] }), xf(cyl(0.006, 0.006, 0.42, 8), { p: [0.012, 0.21, 0] }), xf(cyl(0.011, 0.011, 0.04, 12), { p: [0, 0, 0], r: [Math.PI / 2, 0, 0] })]);
    add(j1, armGeo, M.brass);
    const j2 = group(j1, { p: [0, 0.42, 0], r: [0, 0, -1.55] });
    add(j2, armGeo, M.brass);
    // springs
    const spring = (len) => { const pts = []; for (let i = 0; i <= 80; i++) { const u = i / 80; pts.push([Math.cos(u * TAU * 16) * 0.006, u * len, Math.sin(u * TAU * 16) * 0.006]); } return tube(pts, 0.0012, 4, 240); };
    add(j1, spring(0.16), M.chrome, { p: [0.022, 0.05, 0.012], cast: false });
    add(j2, spring(0.16), M.chrome, { p: [0.022, 0.05, 0.012], cast: false });
    const head = group(j2, { p: [0, 0.42, 0], r: [0, 0, -0.95] });
    add(head, cyl(0.011, 0.011, 0.04, 12), M.brass, { r: [Math.PI / 2, 0, 0] });
    const shade = lathe([[0.028, 0], [0.032, 0.02], [0.05, 0.06], [0.085, 0.13], [0.088, 0.135]], 36, true, 4);
    const shadeMat = M.paint(0x1f2a24, 0.35, 0.3).clone(); shadeMat.side = THREE.DoubleSide;
    add(head, shade, shadeMat, { p: [0, 0.02, 0] });
    const bulb = add(head, sphere(0.026, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.72, 0.38).multiplyScalar(5) }), { p: [0, 0.09, 0], cast: false });
    const halo = glow(head, 0xffb066, 0.34, [0, 0.13, 0], 0.55);
    // the light itself
    head.updateWorldMatrix(true, false);
    const wp = new THREE.Vector3(); bulb.getWorldPosition(wp);
    const sp = new THREE.SpotLight(new THREE.Color(1.0, 0.74, 0.44), 26, 4.5, 0.82, 0.75, 1.6);
    sp.position.copy(wp); sp.target.position.set(D.x - 0.42, top, D.z + 0.12);
    sp.castShadow = true; sp.shadow.mapSize.set(1024, 1024); sp.shadow.bias = -0.0006; sp.shadow.normalBias = 0.012; sp.shadow.radius = 4; sp.shadow.camera.near = 0.08; sp.shadow.camera.far = 4;
    room.add(sp, sp.target);
    ctx.lights.deskLamp = { light: sp, bulb, halo, on: true, base: 26 };
    ctx.parts.deskLamp = lg;
    ctx.hit(lg, { id: 'egg:lamp', label: 'Desk lamp', cursor: 'pointer' });
  }

  // ---------- small things on the desk ----------
  {
    // coffee mug with steam
    const mug = group(dg, { p: [D.x + 0.49, top, D.z + 0.2], r: [0, 0.6, 0], name: 'mug' });
    add(mug, lathe([[0.0001, 0.004], [0.034, 0.004], [0.038, 0.012], [0.04, 0.085], [0.041, 0.094], [0.037, 0.094], [0.036, 0.016], [0.0001, 0.012]], 32, false), M.ceramic.clone());
    mug.children[0].material.color.set(0x1b1b1f);
    add(mug, new THREE.TorusGeometry(0.026, 0.006, 10, 24, Math.PI * 1.15), mug.children[0].material, { p: [0.04, 0.052, 0], r: [0, 0, -Math.PI * 0.58] });
    add(mug, cyl(0.0365, 0.0365, 0.002, 28), M.paint(0x24130a, 0.2), { p: [0, 0.082, 0], cast: false });
    ctx.parts.mug = mug; ctx.anchors.mug = new THREE.Vector3(D.x + 0.49, top + 0.1, D.z + 0.2);
    ctx.hit(mug, { id: 'egg:coffee', label: 'Coffee', cursor: 'pointer' });
    add(dg, cyl(0.05, 0.05, 0.004, 28), M.cork, { p: [D.x + 0.49, top + 0.002, D.z + 0.2], cast: false });

    // notebook + pen
    const nb = group(dg, { p: [D.x - 0.44, top, D.z + 0.27], r: [0, 0.22, 0] });
    add(nb, rbox(0.15, 0.014, 0.21, 0.004, 2), M.leather(0x1c1c20, 3), { p: [0, 0.007, 0] });
    add(nb, rbox(0.012, 0.016, 0.21, 0.003, 1), M.paint(0xff3b4e, 0.6), { p: [0.04, 0.0075, 0], cast: false });
    add(nb, cyl(0.0045, 0.0045, 0.14, 10), M.brass, { p: [0.11, 0.006, 0.02], r: [Math.PI / 2, 0, 0.3] });
    // phone on a puck charger
    const ph = group(dg, { p: [D.x - 0.56, top, D.z + 0.05], r: [0, 0.5, 0], name: 'phone' });
    add(ph, cyl(0.05, 0.052, 0.008, 32), M.white, { p: [0, 0.004, 0] });
    add(ph, rbox(0.072, 0.008, 0.148, 0.008, 3), M.blackGloss, { p: [0, 0.012, 0] });
    const sPh = S.add('phone', 180, 370, (g, t, w, h, s) => {
      g.fillStyle = '#050608'; g.fillRect(0, 0, w, h);
      if (!s.lit) return;
      const d = new Date();
      g.fillStyle = '#F0EDE6'; g.textAlign = 'center'; g.font = `58px ${FONT.disp}`; g.fillText(d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }), w / 2, 110);
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.roundRect(12, 170, w - 24, 78, 14); g.fill();
      g.textAlign = 'left'; g.fillStyle = BRAND.lime; g.font = `bold 13px ${FONT.body}`; g.fillText(s.msg?.[0] || 'New message', 24, 196);
      g.fillStyle = '#cdd3de'; g.font = `12px ${FONT.body}`; g.fillText(s.msg?.[1] || '', 24, 216); g.fillText(s.msg?.[2] || '', 24, 233);
    }, { fps: 1, gain: 1.4 });
    add(ph, new THREE.PlaneGeometry(0.066, 0.14), sPh.mat, { p: [0, 0.0162, 0], r: [-Math.PI / 2, 0, 0], cast: false });
    ctx.parts.phone = ph; ctx.hit(ph, { id: 'egg:phone', label: 'Phone', cursor: 'pointer' });

    // stream deck: three big buttons, one per practice
    const sd = group(dg, { p: [D.x - 0.3, top, D.z - 0.02], r: [0, 0.2, 0], name: 'streamDeck' });
    add(sd, rbox(0.14, 0.03, 0.09, 0.008, 2), M.black, { p: [0, 0.02, 0], r: [0.5, 0, 0] });
    add(sd, rbox(0.12, 0.012, 0.07, 0.004, 1), M.black, { p: [0, 0.006, 0.01] });
    [[BRAND.film, 'videos'], [BRAND.design, 'design'], [BRAND.lime, 'ai']].forEach(([c, z], i) => {
      const b = add(sd, rbox(0.034, 0.034, 0.008, 0.006, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.6) }), { p: [-0.042 + i * 0.042, 0.03, 0.012], r: [0.5 - Math.PI / 2, 0, 0], cast: false });
      ctx.hit(b, { id: `zone:${z}`, label: z === 'ai' ? 'AI Agents' : z === 'videos' ? 'Videos' : 'Design & 3D', cursor: 'pointer' });
    });

    // Rubik-ish cube (original colours, scrambles when clicked)
    const cube = group(dg, { p: [D.x + 0.76, top + 0.029, D.z + 0.3], r: [0, 0.5, 0], name: 'cube' });
    const cubies = [];
    const cc = [0xc8ff47, 0xff3b4e, 0x6ea8ff, 0xf0ede6, 0xffa23e, 0x8b6cff];
    const cr = rng(5);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c3 = -1; c3 <= 1; c3++) {
      const cb = group(cube, { p: [a * 0.019, b * 0.019, c3 * 0.019] });
      add(cb, rbox(0.0185, 0.0185, 0.0185, 0.003, 2), M.black);
      const faces = [[1, 0, 0, a === 1], [-1, 0, 0, a === -1], [0, 1, 0, b === 1], [0, -1, 0, b === -1], [0, 0, 1, c3 === 1], [0, 0, -1, c3 === -1]];
      faces.forEach(([nx, ny, nz, on], fi) => { if (!on) return; const st = add(cb, rbox(0.0145, 0.0145, 0.001, 0.002, 1), M.paint(cc[cr.int(0, 5)], 0.35), { p: [nx * 0.0093, ny * 0.0093, nz * 0.0093], cast: false }); if (nx) st.rotation.y = Math.PI / 2; if (ny) st.rotation.x = Math.PI / 2; });
      cubies.push(cb);
    }
    ctx.parts.cube = { g: cube, cubies }; ctx.hit(cube, { id: 'egg:cube', label: 'Cube', cursor: 'pointer' });

    // energy drink cans, one crushed
    const can = lathe([[0.0001, 0], [0.024, 0], [0.029, 0.006], [0.029, 0.112], [0.025, 0.12], [0.0001, 0.12]], 24);
    add(dg, can, M.paint(0x101114, 0.3, 0.8), { p: [D.x + 0.86, top, D.z - 0.2] });
    add(dg, cyl(0.0292, 0.0292, 0.05, 24, true), M.paint(0xc8ff47, 0.35, 0.5), { p: [D.x + 0.86, top + 0.06, D.z - 0.2], cast: false });
    add(dg, can, M.paint(0x101114, 0.3, 0.8), { p: [D.x + 0.93, top + 0.029, D.z - 0.3], r: [Math.PI / 2, 0, 0.6], s: [1, 0.86, 1] });

    // succulent
    const pot = group(dg, { p: [D.x - 0.86, top, D.z + 0.12] });
    add(pot, lathe([[0.0001, 0], [0.03, 0], [0.042, 0.05], [0.044, 0.056], [0.038, 0.056], [0.036, 0.05], [0.0001, 0.046]], 24), M.paint(0xb5654a, 0.9));
    const leaves = [];
    const lr = rng(8);
    for (let ring = 0; ring < 4; ring++) for (let i = 0; i < 7 - ring; i++) {
      const a = (i / (7 - ring)) * TAU + ring * 0.5, tilt = 1.1 - ring * 0.28, len = 0.04 - ring * 0.006;
      const leaf = loft([{ p: [0, 0, 0], rx: 0.006, rz: 0.003 }, { p: [0, len * 0.5, 0], rx: 0.011, rz: 0.005 }, { p: [0, len, 0], rx: 0.002, rz: 0.001 }], { radial: 8, sub: 3 });
      leaves.push(xf(xf(leaf, { r: [0, 0, -tilt] }), { r: [0, a, 0], p: [0, 0.052 + ring * 0.004, 0] }));
    }
    add(pot, merge(leaves), M.foliage(0x5f8f6a));

    // little mic on a boom arm, parked to the side
    const mic = group(dg, { p: [D.x + 0.52, top, D.z - 0.36], name: 'mic' });
    add(mic, rbox(0.06, 0.05, 0.06, 0.006, 1), M.steel, { p: [0, 0.01, 0] });
    add(mic, tube([[0, 0.03, 0], [0.0, 0.3, 0.0], [-0.03, 0.52, 0.03], [-0.16, 0.63, 0.12], [-0.3, 0.6, 0.22]], 0.008, 8, 40), M.steel);
    const mh = group(mic, { p: [-0.3, 0.6, 0.22], r: [0.3, 0.5, 0.2] });
    add(mh, cyl(0.026, 0.026, 0.11, 24), M.paint(0x17181b, 0.4, 0.6), { p: [0, -0.07, 0] });
    add(mh, lathe([[0.0001, 0], [0.02, 0.004], [0.028, 0.03], [0.027, 0.06], [0.0001, 0.06]], 20, true, 3), M.paint(0x3a3d43, 0.5, 0.9), { p: [0, -0.165, 0] });
    add(mh, new THREE.TorusGeometry(0.04, 0.004, 8, 30), M.steel, { p: [0, -0.09, 0], r: [Math.PI / 2, 0, 0] });
    ctx.parts.micLed = glow(mh, 0xff3b4e, 0.02, [0, -0.02, 0.027], 0.9);
  }

  // ---------- wall shelf + neon ----------
  {
    const sy = 1.8, sx0 = D.x - D.w / 2 + 0.02, sx1 = D.x + D.w / 2 - 0.02, sz = -3 + 0.12;
    add(dg, boxUV(xf(rbox(sx1 - sx0, 0.034, 0.24, 0.008, 2), { p: [(sx0 + sx1) / 2, sy, sz] }), 1.0), M.oak, { name: 'deskShelf' });
    const br = [];
    for (const bx of [sx0 + 0.2, D.x, sx1 - 0.2]) {
      br.push(xf(rbox(0.028, 0.2, 0.008, 0.002, 1), { p: [bx, sy - 0.11, -2.994] }));
      br.push(xf(rbox(0.028, 0.008, 0.2, 0.002, 1), { p: [bx, sy - 0.02, sz - 0.01] }));
      br.push(xf(rbox(0.02, 0.006, 0.25, 0.002, 1), { p: [bx, sy - 0.11, sz - 0.02], r: [-0.78, 0, 0] }));
    }
    add(dg, merge(br), M.steel);
    ctx.anchors.deskShelf = { y: sy + 0.017, x0: sx0, x1: sx1, z: sz };

    // neon: films, forms & agents.
    const ng = group(dg, { p: [D.x, 2.24, -2.955], name: 'neon' });
    const unit = 0.112, words = [['films,', BRAND.film], ['forms', BRAND.design], ['&', '#fff1dc'], ['agents.', BRAND.lime]];
    const built = words.map(([w, c]) => neonWord(w, unit, 0.008, c, 3.0));
    const gap = unit * 0.42, total = built.reduce((a, b) => a + b.userData.width, 0) + gap * (built.length - 1);
    let x = -total / 2;
    const neon = [];
    built.forEach((b, i) => {
      b.position.set(x, -unit * 0.5, 0.028); ng.add(b);
      // light spilling on the brick behind each word
      const sp = glow(ng, words[i][1], 0.75, [x + b.userData.width / 2, 0.02, 0.004], 0.1);
      sp.scale.set(b.userData.width * 1.5 + 0.2, 0.42, 1);
      neon.push({ g: b, spill: sp, color: new THREE.Color(words[i][1]).lerp(new THREE.Color(1, 1, 1), 0.3) }); // the gas burns paler than its glow
      x += b.userData.width + gap;
    });
    // acrylic backing + standoffs + lead
    add(ng, merge([xf(rbox(total + 0.1, 0.012, 0.012, 0.003, 1), { p: [0, 0.03 + unit * 1.05, 0.006] }), xf(rbox(total + 0.1, 0.012, 0.012, 0.003, 1), { p: [0, 0.03 - unit * 1.2, 0.006] })]), M.steel);
    
    add(dg, tube([[D.x + total / 2 + 0.06, 2.08, -2.985], [D.x + total / 2 + 0.1, 1.95, -2.99], [D.x + total / 2 + 0.09, 1.84, -2.99]], 0.003, 5, 16), M.rubber, { cast: false });
    const nl = new THREE.PointLight(0xffc9d0, 2.2, 4.2, 1.7); nl.position.set(D.x, 2.2, -2.6); room.add(nl);
    ctx.lights.neon = { parts: neon, light: nl, on: true };
    ctx.tick((t) => {
      const N = ctx.lights.neon;
      neon.forEach((n, i) => {
        // the '&' has a loose transformer: it stutters now and then
        let k = N.on ? 1 : 0;
        if (i === 2 && N.on) { const ph = (t * 0.23) % 1; if (ph > 0.94) k = 0.25 + 0.75 * Math.abs(Math.sin(t * 60)); }
        const hum = 0.96 + 0.04 * Math.sin(t * 37 + i);
        n.g.userData.mat.color.copy(n.color).multiplyScalar(n.g.userData.power * k * hum);
        n.spill.material.opacity = 0.1 * k;
      });
      nl.intensity = N.on ? 2.2 : 0;
    });
    ctx.hit(ng, { id: 'egg:neon', label: 'Neon', cursor: 'pointer' });
  }

  // ---------- chair ----------
  {
    const cg = group(room, { p: [D.x, 0, D.z + 0.72], name: 'chair' });
    const base = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + 0.3;
      base.push(xf(rbox(0.3, 0.03, 0.045, 0.012, 2), { p: [Math.cos(a) * 0.16, 0.085, Math.sin(a) * 0.16], r: [0, -a, -0.1] }));
      base.push(xf(cyl(0.026, 0.026, 0.022, 14), { p: [Math.cos(a) * 0.3 + 0.012, 0.028, Math.sin(a) * 0.3], r: [Math.PI / 2, 0, a] }));
      base.push(xf(cyl(0.026, 0.026, 0.022, 14), { p: [Math.cos(a) * 0.3 - 0.012, 0.028, Math.sin(a) * 0.3], r: [Math.PI / 2, 0, a] }));
      base.push(xf(cyl(0.008, 0.008, 0.04, 8), { p: [Math.cos(a) * 0.3, 0.06, Math.sin(a) * 0.3] }));
    }
    base.push(xf(cyl(0.045, 0.05, 0.05, 20), { p: [0, 0.1, 0] }));
    add(cg, merge(base), M.black);
    add(cg, cyl(0.022, 0.022, 0.22, 16), M.chrome, { p: [0, 0.22, 0] });
    add(cg, cyl(0.03, 0.03, 0.12, 16), M.black, { p: [0, 0.34, 0] });
    const sw = group(cg, { p: [0, 0, 0], name: 'chairSwivel' });
    add(sw, rbox(0.3, 0.04, 0.26, 0.012, 2), M.steel, { p: [0, 0.41, 0] });
    const leather = M.leather(0x141416, 4);
    add(sw, cushion(0.5, 0.09, 0.48, { puff: 0.3, seg: 16, seed: 3 }), leather, { p: [0, 0.475, 0.0] });
    // back: uprights + padded shell, leaning back a touch
    const bk = group(sw, { p: [0, 0.5, 0.24], r: [0.13, 0, 0] });
    add(bk, rbox(0.07, 0.3, 0.03, 0.012, 2), M.steel, { p: [0, 0.05, 0.02] });
    const back = cushion(0.46, 0.56, 0.07, { puff: 0.25, seg: 16, seed: 4 });
    // wrap the back gently around the sitter
    { const p = back.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, p.getZ(i) - x * x * 0.55); } back.computeVertexNormals(); }
    add(bk, back, leather, { p: [0, 0.4, -0.01] });
    add(bk, rbox(0.012, 0.5, 0.012, 0.004, 1), M.paint(0xff3b4e, 0.5), { p: [-0.2, 0.4, 0.012], cast: false });
    add(bk, rbox(0.012, 0.5, 0.012, 0.004, 1), M.paint(0xff3b4e, 0.5), { p: [0.2, 0.4, 0.012], cast: false });
    // (no armrests: his jacket is wide)
    ctx.parts.chair = cg; ctx.parts.chairSwivel = sw;
    blobShadow(room, 0.9, 0.9, [D.x, 0, D.z + 0.72], 0.5);
  }
  ctx.desk = D;
  ctx.anchors.desk = new THREE.Vector3(D.x, 1.2, D.z - 0.2);
}

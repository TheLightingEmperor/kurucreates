// cozy.js — everything that makes the room lived-in: couch, cat, books, plants, lamps, fridge,
// the door corner (contact), wall art, dust in the light.
import { buildCat } from './cat.js';
import * as THREE from 'three';
import { rbox, box, cyl, add, group, boxUV, merge, xf, rng, glow, tube, lathe, TAU, sphere, cushion, pillow, cable, loft, clamp, lerp, smooth, blobShadow, extrude, roundedRectShape } from './kit.js';
import { canvas, tex, roundRect } from './tex.js';
import { FONT, BRAND } from './screens.js';

// a leaf: a strip that folds along its midrib and droops toward the tip
function leafGeo(len, wid, { droop = 0.35, fold = 0.25, segL = 8, segW = 4, tipPow = 1.6, base = 0.12 } = {}) {
  const g = new THREE.PlaneGeometry(1, 1, segW, segL);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, v = p.getY(i) + 0.5; // u -1..1 across, v 0..1 along
    const prof = Math.pow(Math.sin(Math.PI * Math.pow(v, 0.75)), 0.8) * (1 - Math.pow(v, tipPow) * 0.35) + base * (1 - v);
    const x = u * wid * 0.5 * prof;
    const z = Math.abs(u) * fold * wid * prof - droop * len * v * v;
    p.setXYZ(i, x, v * len * (1 - droop * 0.2 * v), z);
  }
  g.computeVertexNormals();
  return g;
}

// painted leaf: midrib, side veins, blotchy greens (u across, v along)
function leafTex(base = [34, 88, 46], seed = 1) {
  const [c, x] = canvas(128, 256); const r = rng(seed);
  const g = x.createLinearGradient(0, 256, 0, 0); g.addColorStop(0, `rgb(${base[0] * 0.75 | 0},${base[1] * 0.8 | 0},${base[2] * 0.75 | 0})`); g.addColorStop(1, `rgb(${base[0] * 1.15 | 0},${base[1] * 1.12 | 0},${base[2] | 0})`);
  x.fillStyle = g; x.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '160,220,120'},${r.range(0.03, 0.09)})`; x.beginPath(); x.ellipse(r() * 128, r() * 256, r.range(6, 22), r.range(10, 40), 0, 0, 7); x.fill(); }
  x.strokeStyle = 'rgba(190,225,150,0.5)'; x.lineWidth = 2.2; x.beginPath(); x.moveTo(64, 256); x.lineTo(64, 0); x.stroke();
  x.lineWidth = 1; x.strokeStyle = 'rgba(190,225,150,0.26)';
  for (let i = 0; i < 13; i++) { const y = 246 - i * 19; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(64, y); x.quadraticCurveTo(64 + s * 30, y - 16, 64 + s * 64, y - 44); x.stroke(); } }
  return tex(c, { wrap: false });
}

function label(w, h, draw, opts = {}) { const [c, x] = canvas(w, h); draw(x, w, h); return tex(c, { wrap: false, ...opts }); }

export async function buildCozy(ctx) {
  const { M, room } = ctx;
  const R = rng(404);
  const S = ctx.screens;

  // =====================================================================================
  // COUCH + CAT + COFFEE TABLE (centre-right, facing the projector screen)
  // =====================================================================================
  const couch = group(room, { p: [0.42, 0, 0.5], r: [0, Math.PI / 2, 0], name: 'couch' }); // local +z faces the screen (+x world)
  {
    const velvet = M.fabric(0x3f4f31, { rough: 0.92, sheen: 0.45, sheenColor: 0x6f8458, scale: 30, n: 0.35 });
    const W = 1.86, Dp = 0.9;
    // plinth + turned legs
    add(couch, boxUV(xf(rbox(W - 0.06, 0.07, Dp - 0.08, 0.01, 2), { p: [0, 0.165, 0] }), 1), M.darkWood);
    const legs = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) legs.push(xf(lathe([[0.016, 0], [0.02, 0.02], [0.024, 0.09], [0.03, 0.13]], 14), { p: [sx * (W / 2 - 0.1), 0, sz * (Dp / 2 - 0.1)] }));
    add(couch, merge(legs), M.oak);
    // body: base, back, arms — all soft
    add(couch, cushion(W - 0.02, 0.2, Dp - 0.02, { puff: 0.1, seg: 14, seed: 11, wrinkle: 0.002 }), velvet, { p: [0, 0.3, 0] });
    add(couch, cushion(W - 0.02, 0.5, 0.2, { puff: 0.14, seg: 14, seed: 12, wrinkle: 0.002 }), velvet, { p: [0, 0.58, -Dp / 2 + 0.11], r: [-0.1, 0, 0] });
    for (const sx of [-1, 1]) add(couch, cushion(0.2, 0.34, Dp - 0.04, { puff: 0.2, seg: 12, seed: 13 + sx, wrinkle: 0.002 }), velvet, { p: [sx * (W / 2 - 0.1), 0.52, 0.0] });
    // seat + back cushions
    for (const sx of [-1, 1]) {
      add(couch, cushion(0.71, 0.15, 0.64, { puff: 0.42, seg: 16, seed: 20 + sx, sag: 0.012 }), velvet, { p: [sx * 0.36, 0.47, 0.06] });
      add(couch, cushion(0.7, 0.42, 0.17, { puff: 0.5, seg: 16, seed: 30 + sx }), velvet, { p: [sx * 0.36, 0.72, -0.22], r: [-0.22, 0, 0] });
    }
    // piping along the front edge
    add(couch, tube([[-W / 2 + 0.2, 0.395, Dp / 2 - 0.02], [0, 0.398, Dp / 2 - 0.016], [W / 2 - 0.2, 0.395, Dp / 2 - 0.02]], 0.006, 6, 20), M.fabric(0x33412a), { cast: false });
    // throw pillows
    add(couch, pillow(0.42, 0.42, 0.17, { seed: 41 }), M.fabric(0xd49a2f, { scale: 14, n: 0.9, weave: 'knitN' }), { p: [-0.62, 0.74, -0.06], r: [-0.42, 0.25, 0.12] });
    add(couch, pillow(0.38, 0.38, 0.16, { seed: 42 }), M.fabric(0xb4532f, { scale: 20, n: 0.7 }), { p: [-0.3, 0.7, -0.02], r: [-0.5, -0.2, -0.1] });
    add(couch, pillow(0.36, 0.24, 0.14, { seed: 43, pinch: 0.05 }), M.fabric(0xd9d2c0, { scale: 12, n: 1.0, weave: 'knitN' }), { p: [0.56, 0.66, 0.0], r: [-0.55, -0.3, 0.05] });
    // knit blanket thrown over the far arm: a sheet that follows the arm then falls
    {
      const g = new THREE.PlaneGeometry(0.62, 1.1, 22, 36);
      const p = g.attributes.position;
      const armX = -(W / 2 - 0.1), topY = 0.72;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i), v = p.getY(i); // v along the drape direction
        const fold = Math.sin(u * 19 + v * 3) * 0.012 + Math.sin(u * 7 - v * 11) * 0.008;
        let x, y;
        const a = v / 0.115; // wrap the arm top like a half cylinder, then hang
        if (Math.abs(v) < 0.18) { x = Math.sin(clamp(a, -1.57, 1.57)) * 0.115; y = topY + Math.cos(clamp(a, -1.57, 1.57)) * 0.115 - 0.1; } else { const d = Math.abs(v) - 0.18; x = Math.sign(v) * (0.115 + Math.min(d, 0.05) * 0.2 + fold); y = topY - 0.1 - d * 0.98; }
        if (y < 0.02) { x += Math.sign(v) * (0.02 - y) * 0.9; y = 0.02 + fold * 0.3; }
        p.setXYZ(i, armX + x, y, u + Math.sin(v * 9) * 0.015 + 0.12);
      }
      g.computeVertexNormals();
      const m = M.fabric(0xcfc6b0, { weave: 'knitN', scale: 18, n: 1.3, sheen: 0.4 }); m.side = THREE.DoubleSide;
      add(couch, g, m, { name: 'blanket' });
    }
    blobShadow(room, 2.3, 1.4, [0.42, 0, 0.5], 0.55).rotation.z = Math.PI / 2;
  }

  // ---------- the cat (a black cat, asleep on the couch): cat.js ----------
  buildCat(ctx, couch, { p: [0.36, 0.552, 0.12], r: [0, 2.2, 0], s: 1.12 });

  // ---------- coffee table ----------
  {
    const ct = group(room, { p: [1.72, 0, 0.5], r: [0, 0.03, 0], name: 'coffeeTable' });
    add(ct, boxUV(xf(rbox(0.6, 0.035, 1.1, 0.012, 3), { p: [0, 0.4, 0] }), 0.9), M.walnut);
    add(ct, boxUV(xf(rbox(0.5, 0.02, 0.96, 0.008, 2), { p: [0, 0.15, 0] }), 0.9), M.walnut);
    const legs = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { legs.push(tube([[sx * 0.24, 0.39, sz * 0.48], [sx * 0.265, 0.01, sz * 0.5]], 0.006, 6, 4)); legs.push(tube([[sx * 0.2, 0.39, sz * 0.46], [sx * 0.265, 0.01, sz * 0.5]], 0.006, 6, 4)); }
    add(ct, merge(legs), M.steel);
    // on top: a stack of magazines, remote, candle, bowl of snacks, a game controller
    const mags = [0x8a2f2a, 0xd8cdb4, 0x2c3e55];
    mags.forEach((c, i) => add(ct, rbox(0.21, 0.008, 0.28, 0.003, 1), M.paint(c, 0.7), { p: [-0.1 + i * 0.006, 0.422 + i * 0.008, -0.3], r: [0, 0.2 - i * 0.14, 0] }));
    add(ct, rbox(0.045, 0.014, 0.17, 0.006, 2), M.black, { p: [0.14, 0.425, -0.22], r: [0, -0.5, 0] });
    // candle in a jar
    const cj = group(ct, { p: [0.1, 0.418, 0.1] });
    add(cj, lathe([[0.0001, 0], [0.036, 0], [0.038, 0.004], [0.038, 0.07], [0.036, 0.072], [0.034, 0.07], [0.034, 0.008], [0.0001, 0.008]], 24), M.glass, { cast: false, order: 6 });
    add(cj, cyl(0.033, 0.033, 0.04, 20), M.paint(0xe6d9bd, 0.6), { p: [0, 0.028, 0], cast: false });
    const flame = add(cj, lathe([[0.0001, 0], [0.005, 0.006], [0.0035, 0.016], [0.0001, 0.026]], 10, true, 3), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.62, 0.2).multiplyScalar(5) }), { p: [0, 0.052, 0], cast: false });
    const fh = glow(cj, 0xffa040, 0.3, [0, 0.07, 0], 0.5);
    const cl = new THREE.PointLight(0xff9a4a, 0.9, 2.4, 1.8); cl.position.set(0, 0.1, 0); cj.add(cl);
    ctx.lights.candle = { light: cl, flame, halo: fh, on: true };
    ctx.tick((t) => { const L = ctx.lights.candle, f = L.on ? 0.82 + 0.18 * Math.sin(t * 11) * Math.sin(t * 7.3) + 0.05 * Math.sin(t * 31) : 0; cl.intensity = 0.9 * f; flame.scale.set(1, 0.9 + f * 0.25, 1); flame.visible = L.on; fh.material.opacity = 0.5 * f; flame.rotation.z = Math.sin(t * 9) * 0.08; });
    ctx.hit(cj, { id: 'egg:candle', label: 'Candle', cursor: 'pointer' });
    // snack bowl
    const bowl = group(ct, { p: [-0.08, 0.418, 0.3] });
    add(bowl, lathe([[0.0001, 0.004], [0.05, 0.004], [0.085, 0.045], [0.09, 0.06], [0.086, 0.06], [0.08, 0.046], [0.048, 0.012], [0.0001, 0.012]], 28, true, 3), M.ceramic);
    const chips = []; const cr = rng(3);
    for (let i = 0; i < 46; i++) { const a = cr() * TAU, rr = Math.sqrt(cr()) * 0.066; chips.push(xf(sphere(0.011, 6, 4), { p: [Math.cos(a) * rr, 0.04 + cr() * 0.018 + (0.066 - rr) * 0.2, Math.sin(a) * rr], s: [1, 0.55 + cr() * 0.4, 0.9], r: [cr() * 3, cr() * 3, cr() * 3] })); }
    add(bowl, merge(chips), M.paint(0xd9a441, 0.8));
    // game controller (generic)
    const gp = group(ct, { p: [0.12, 0.42, 0.34], r: [0, 0.6, 0] });
    { // a gamepad: a body with two grips that curve back toward the player, sticks, a d-pad, four buttons, shoulder keys
      const shell = [loft([{ p: [-0.072, 0.017, 0.004], rx: 0.016, rz: 0.012 }, { p: [-0.05, 0.019, -0.004], rx: 0.03, rz: 0.016, e: 2.6 }, { p: [0, 0.019, -0.009], rx: 0.027, rz: 0.0145, e: 2.6 }, { p: [0.05, 0.019, -0.004], rx: 0.03, rz: 0.016, e: 2.6 }, { p: [0.072, 0.017, 0.004], rx: 0.016, rz: 0.012 }], { radial: 22, sub: 7, side: [0, 0, 1] })];
      for (const sx of [-1, 1]) shell.push(loft([{ p: [sx * 0.05, 0.019, -0.004], rx: 0.024, rz: 0.015 }, { p: [sx * 0.058, 0.017, 0.024], rx: 0.02, rz: 0.015 }, { p: [sx * 0.066, 0.013, 0.05], rx: 0.016, rz: 0.013 }, { p: [sx * 0.07, 0.011, 0.066], rx: 0.009, rz: 0.008 }], { radial: 18, sub: 6, side: [1, 0, 0] }));
      add(gp, merge(shell), M.paint(0x343840, 0.48));   // slate, so the candle beside it does not bleach it
      const dark = [];
      for (const [sx, sz] of [[-0.046, -0.006], [0.022, 0.012]]) dark.push(xf(cyl(0.0095, 0.0105, 0.004, 20), { p: [sx, 0.0355, sz] }), xf(cyl(0.0048, 0.0058, 0.008, 12), { p: [sx, 0.0405, sz] }), xf(sphere(0.0098, 18, 10), { p: [sx, 0.0462, sz], s: [1, 0.36, 1] }));      // two sticks
      dark.push(xf(rbox(0.026, 0.004, 0.0085, 0.0015, 1), { p: [-0.022, 0.0355, 0.012] }), xf(rbox(0.0085, 0.004, 0.026, 0.0015, 1), { p: [-0.022, 0.0355, 0.012] }));                                                                                                    // d-pad
      for (const sx of [-1, 1]) dark.push(xf(rbox(0.032, 0.008, 0.012, 0.004, 2), { p: [sx * 0.05, 0.026, -0.027], r: [0.5, 0, 0] }));                                                                                                                                  // shoulder keys
      dark.push(xf(rbox(0.006, 0.002, 0.0035, 0.001, 1), { p: [-0.008, 0.0348, -0.008] }), xf(rbox(0.006, 0.002, 0.0035, 0.001, 1), { p: [0.008, 0.0348, -0.008] }));                                                                                                    // menu keys
      add(gp, merge(dark), M.paint(0x0e0f12, 0.4), { cast: false });
      [[0.048, -0.016, 0xff3b4e], [0.059, -0.006, 0xc8ff47], [0.037, -0.006, 0x6ea8ff], [0.048, 0.004, 0xf2c94c]].forEach(([bx, bz, c]) => add(gp, xf(sphere(0.0052, 14, 8), { s: [1, 0.5, 1] }), M.paint(c, 0.35), { p: [bx, 0.0355, bz], cast: false }));
      add(gp, sphere(0.0022, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xc8ff47).multiplyScalar(1.6) }), { p: [0, 0.0348, 0.002], cast: false });                                                                                                      // the little light that says it is on
    }
    // lower shelf: board game boxes + a basket
    [[0x25364a, 'TINY PLANET'], [0x7a2b22, 'MERGE CONFLICT'], [0xc9a23b, 'YAK SHAVERS']].forEach(([c, name], i) => {
      const bx = add(ct, rbox(0.26, 0.045, 0.26, 0.004, 1), M.paint(c, 0.75), { p: [0.02, 0.185 + i * 0.047, -0.26 + i * 0.01], r: [0, 0.1 - i * 0.12, 0] });
      const lt = label(256, 44, (x, w, h) => { x.fillStyle = '#' + c.toString(16).padStart(6, '0'); x.fillRect(0, 0, w, h); x.fillStyle = '#F0EDE6'; x.font = `30px ${FONT.disp}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, w / 2, h / 2 + 2); });
      add(bx, new THREE.PlaneGeometry(0.24, 0.04), new THREE.MeshStandardMaterial({ map: lt, roughness: 0.75 }), { p: [-0.1305, 0, 0], r: [0, -Math.PI / 2, 0], cast: false });
    });
    blobShadow(room, 0.9, 1.4, [1.72, 0, 0.5], 0.45);
  }

  // =====================================================================================
  // FLOOR LAMP (the warm key) + PENDANT (soft fill)
  // =====================================================================================
  {
    const fl = group(room, { p: [1.28, 0, -0.86], name: 'floorLamp' });
    const legs = [];
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.4; legs.push(tube([[Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3], [Math.cos(a) * 0.05, 1.18, Math.sin(a) * 0.05]], 0.014, 8, 4)); }
    add(fl, merge(legs), M.oak);
    add(fl, cyl(0.06, 0.06, 0.03, 20), M.brass, { p: [0, 1.17, 0] });
    add(fl, cyl(0.012, 0.012, 0.2, 10), M.brass, { p: [0, 1.28, 0] });
    const shadeMat = new THREE.MeshStandardMaterial({ color: 0xe8d8b8, roughness: 0.9, emissive: new THREE.Color(1.0, 0.6, 0.3), emissiveIntensity: 0.55, side: THREE.DoubleSide, normalMap: M.rep(M.D.weaveN, 20, 6), normalScale: new THREE.Vector2(0.5, 0.5) });
    add(fl, cyl(0.2, 0.24, 0.3, 40, true), shadeMat, { p: [0, 1.5, 0], cast: false });
    // diffuser discs so the bare bulb never stares into the lens
    add(fl, cyl(0.198, 0.198, 0.004, 40), shadeMat, { p: [0, 1.648, 0], cast: false });
    add(fl, new THREE.RingGeometry(0.06, 0.238, 40), shadeMat, { p: [0, 1.352, 0], r: [Math.PI / 2, 0, 0], cast: false });
    const bulb = add(fl, sphere(0.035, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.75, 0.42).multiplyScalar(2.2) }), { p: [0, 1.48, 0], cast: false });
    const halo = glow(fl, 0xffb46a, 0.6, [0, 1.5, 0], 0.08);
    const pl = new THREE.PointLight(new THREE.Color(1.0, 0.7, 0.42), 11, 9, 1.7);
    pl.position.set(0, 1.5, 0); pl.castShadow = true; pl.shadow.mapSize.set(1024, 1024); pl.shadow.bias = -0.002; pl.shadow.normalBias = 0.03; pl.shadow.radius = 5; pl.shadow.camera.near = 0.28; pl.shadow.camera.far = 9;
    fl.add(pl);
    // pull chain
    add(fl, cyl(0.001, 0.001, 0.16, 4), M.brass, { p: [0.07, 1.3, 0.02], cast: false });
    add(fl, sphere(0.006, 8, 6), M.brass, { p: [0.07, 1.215, 0.02], cast: false });
    ctx.lights.floorLamp = { light: pl, bulb, halo, shade: shadeMat, on: true, base: 11 };
    ctx.hit(fl, { id: 'egg:floorlamp', label: 'Floor lamp', cursor: 'pointer' });

    // pendant: a paper globe on the middle beam, left of centre
    const pd = group(room, { p: [-1.75, 0, 0.05], name: 'pendant' });
    add(pd, cyl(0.0025, 0.0025, 0.55, 5), M.rubber, { p: [0, 2.42, 0], cast: false });
    add(pd, cyl(0.03, 0.03, 0.02, 14), M.steel, { p: [0, 2.69, 0] });
    const globeMat = new THREE.MeshStandardMaterial({ color: 0xf0e4c8, roughness: 1, emissive: new THREE.Color(1.0, 0.68, 0.38), emissiveIntensity: 0.5, normalMap: M.rep(M.D.plasterN, 3, 2), normalScale: new THREE.Vector2(0.6, 0.6) });
    const prof = []; for (let i = 0; i <= 96; i++) { const a = -Math.PI / 2 + 0.2 + (i / 96) * (Math.PI - 0.4); prof.push([Math.cos(a) * 0.235 * (1 + 0.016 * Math.abs(Math.sin((i / 96) * Math.PI * 16))), Math.sin(a) * 0.2]); }
    const gg = lathe(prof, 56); add(pd, merge([xf(new THREE.TorusGeometry(prof[0][0], 0.0035, 6, 40), { p: [0, 1.98 + prof[0][1], 0], r: [Math.PI / 2, 0, 0] }), xf(new THREE.TorusGeometry(prof[96][0], 0.0035, 6, 40), { p: [0, 1.98 + prof[96][1], 0], r: [Math.PI / 2, 0, 0] })]), M.steel, { cast: false });
    add(pd, gg, globeMat, { p: [0, 1.98, 0], cast: false });
    const ph = glow(pd, 0xffb870, 0.8, [0, 1.98, 0], 0.12);
    const pp = new THREE.PointLight(new THREE.Color(1.0, 0.72, 0.46), 7.5, 8, 1.7); pp.position.set(0, 1.96, 0); pd.add(pp);
    ctx.lights.pendant = { light: pp, shade: globeMat, halo: ph, on: true, base: 7.5 };
  }

  // =====================================================================================
  // BOOKSHELF (back-left corner) — books, records, games, a typewriter (writing)
  // =====================================================================================
  {
    const bs = group(room, { p: [-2.95, 0, -2.83], name: 'bookshelf' });
    const W = 1.16, H = 2.12, Dp = 0.32, th = 0.022;
    const parts = [];
    parts.push(xf(rbox(th, H, Dp, 0.004, 1), { p: [-W / 2 + th / 2, H / 2, 0] }));
    parts.push(xf(rbox(th, H, Dp, 0.004, 1), { p: [W / 2 - th / 2, H / 2, 0] }));
    const shelfY = [0.08, 0.5, 0.9, 1.28, 1.66, 2.1];
    for (const y of shelfY) parts.push(xf(rbox(W - th * 2, th, Dp - 0.01, 0.004, 1), { p: [0, y, 0] }));
    parts.push(xf(rbox(W, 0.08, 0.02, 0.004, 1), { p: [0, 0.04, Dp / 2 - 0.02] }));
    add(bs, boxUV(merge(parts), 0.9), M.oak);
    add(bs, rbox(W - 0.02, H - 0.02, 0.008, 0.002, 1), M.darkWood, { p: [0, H / 2, -Dp / 2 + 0.006] });

    // books: boards + spine + page block, four instanced meshes for the whole case
    const palette = [0x7a2b22, 0x25364a, 0x3d4a35, 0xb5832c, 0x1c1c20, 0xd6cbb2, 0x5b3a52, 0x8c4a2f, 0x2f5d62, 0x9c9486, 0x40312a, 0xa33b3b, 0x394d6b, 0xc9a23b, 0x263026];
    const books = [];
    const br = rng(606);
    const fill = (y, x0, x1) => {
      let x = x0;
      while (x < x1 - 0.02) {
        const t = br.range(0.016, 0.046), h = br.range(0.17, 0.3), d = br.range(0.13, 0.2);
        if (x + t > x1) break;
        const lean = br() < 0.08 ? br.range(0.08, 0.2) : 0;
        books.push({ x: x + t / 2, y: y + th / 2, t, h, d, lean, c: br.pick(palette) });
        x += t + (lean ? 0.04 : 0.0015) + (br() < 0.05 ? br.range(0.01, 0.05) : 0);
      }
    };
    fill(0.5, -W / 2 + th + 0.01, 0.1);
    fill(0.9, -W / 2 + th + 0.01, 0.24);
    fill(1.28, -0.18, 0.4);
    fill(1.66, -W / 2 + th + 0.01, -0.12);
    fill(0.08, -W / 2 + th + 0.2, W / 2 - th - 0.02);
    const mk = (geo, mat) => { const im = new THREE.InstancedMesh(geo, mat, books.length); im.castShadow = true; im.receiveShadow = true; bs.add(im); return im; };
    const ub = box(1, 1, 1);
    const cov = new THREE.MeshStandardMaterial({ roughness: 0.78 });
    const iA = mk(ub, cov), iB = mk(ub, cov), iS = mk(ub, cov), iP = mk(ub, M.paper);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color(), piv = new THREE.Matrix4();
    books.forEach((b, i) => {
      const z0 = Dp / 2 - 0.03 - b.d / 2 - br.range(0, 0.02);
      const place = (im, ox, oy, oz, sx, sy, sz) => {
        q.setFromEuler(e.set(0, 0, -b.lean));
        v.set(ox, oy, oz).applyQuaternion(q).add(new THREE.Vector3(b.x, b.y, z0));
        m4.compose(v, q, s.set(sx, sy, sz)); im.setMatrixAt(i, m4);
      };
      const ct = 0.0026;
      place(iA, -b.t / 2 + ct / 2, b.h / 2, 0, ct, b.h, b.d);
      place(iB, b.t / 2 - ct / 2, b.h / 2, 0, ct, b.h, b.d);
      place(iS, 0, b.h / 2, b.d / 2 - ct / 2, b.t, b.h, ct);
      place(iP, 0, b.h / 2, -0.003, b.t - ct * 2, b.h - 0.008, b.d - 0.008);
      col.set(b.c).multiplyScalar(br.range(0.75, 1.1));
      iA.setColorAt(i, col); iB.setColorAt(i, col); iS.setColorAt(i, col);
    });
    // titled spines (one atlas, readable when you lean in)
    const TITLES = ['HOW TO EXIT VIM', 'STORY FIRST', 'IT WORKED ON MY MACHINE', 'THE ART OF THE CUT', 'AGENTS OF CHANGE', 'BLENDER FOR HUMANS', 'FORTY-TWO', 'DELHI: A TINY PLANET', 'COLOR + SOUND', 'HOOKS THAT HOLD', "DON'T PANIC", 'PROMPTS I REGRET', 'TIGERS: A FIELD GUIDE', 'MOSTLY WORKING SOFTWARE', 'CAT ON KEYBOARD: A MEMOIR', 'RENDER TIME'];
    const [ac, ax] = canvas(1024, 512);
    const cellW = 64, cellH = 512;
    const picks = books.map((b, i) => i).filter((i) => books[i].t > 0.026 && !books[i].lean).slice(0, 200);
    const chosen = []; for (let k = 0; k < TITLES.length && picks.length; k++) chosen.push(picks.splice(Math.floor(br() * picks.length), 1)[0]);
    const spineGeos = [];
    chosen.forEach((bi, k) => {
      const b = books[bi];
      ax.save(); ax.translate(k * cellW, 0);
      ax.fillStyle = '#' + new THREE.Color(b.c).getHexString(); ax.fillRect(0, 0, cellW, cellH);
      const light = new THREE.Color(b.c).getHSL({}).l < 0.45;
      ax.fillStyle = light ? '#e9dcc3' : '#1a1410';
      ax.fillRect(8, 26, cellW - 16, 3); ax.fillRect(8, cellH - 30, cellW - 16, 3);
      ax.translate(cellW / 2, cellH / 2); ax.rotate(Math.PI / 2);
      let fs = 30; ax.font = `${fs}px ${FONT.disp}`; while (ax.measureText(TITLES[k]).width > cellH - 90 && fs > 12) { fs -= 2; ax.font = `${fs}px ${FONT.disp}`; }
      ax.textAlign = 'center'; ax.textBaseline = 'middle'; ax.fillText(TITLES[k], 0, 2);
      ax.restore();
      const g = new THREE.PlaneGeometry(b.t - 0.002, b.h - 0.004);
      const uv = g.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setX(j, (k + uv.getX(j)) * cellW / 1024);
      const z0 = Dp / 2 - 0.03 - 0.0;
      spineGeos.push(xf(g, { p: [b.x, b.y + b.h / 2, Dp / 2 - 0.0285] }));
      // pull titled books flush to the front so the label sits on their spine
      const zf = Dp / 2 - 0.03 - b.d / 2;
      const ct = 0.0026;
      const set = (im, ox, oy, oz, sx, sy, sz) => { m4.compose(v.set(b.x + ox, b.y + oy, zf + oz), q.identity(), s.set(sx, sy, sz)); im.setMatrixAt(bi, m4); };
      set(iA, -b.t / 2 + ct / 2, b.h / 2, 0, ct, b.h, b.d); set(iB, b.t / 2 - ct / 2, b.h / 2, 0, ct, b.h, b.d); set(iS, 0, b.h / 2, b.d / 2 - ct / 2, b.t, b.h, ct); set(iP, 0, b.h / 2, -0.003, b.t - ct * 2, b.h - 0.008, b.d - 0.008);
      const c1 = new THREE.Color(b.c); iA.setColorAt(bi, c1); iB.setColorAt(bi, c1); iS.setColorAt(bi, c1);
    });
    if (spineGeos.length) add(bs, merge(spineGeos), new THREE.MeshStandardMaterial({ map: tex(ac, { wrap: false }), roughness: 0.78 }), { cast: false });
    [iA, iB, iS, iP].forEach((im) => { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; });

    // records leaning in a crate (shelf 2, right)
    const crate = group(bs, { p: [0.4, 0.9 + th / 2, 0.0] });
    add(crate, boxUV(merge([xf(rbox(0.26, 0.01, 0.26, 0.002, 1), { p: [0, 0.005, 0] }), xf(rbox(0.008, 0.2, 0.26, 0.002, 1), { p: [-0.126, 0.1, 0] }), xf(rbox(0.008, 0.2, 0.26, 0.002, 1), { p: [0.126, 0.1, 0] }), xf(rbox(0.26, 0.06, 0.008, 0.002, 1), { p: [0, 0.04, 0.126] }), xf(rbox(0.26, 0.06, 0.008, 0.002, 1), { p: [0, 0.15, 0.126] })]), 0.4), M.plywood);
    const recs = [];
    for (let i = 0; i < 22; i++) recs.push(xf(box(0.004, 0.25, 0.25), { p: [-0.11 + i * 0.0102, 0.14, 0], r: [0, 0, -0.04 - (i % 5) * 0.004] }));
    add(crate, merge(recs), M.paint(0x1d1b1a, 0.6));
    // typewriter (My Writings: coming soon) on shelf 3, left
    const tw = group(bs, { p: [-0.36, 1.28 + th / 2, 0.02], r: [0, 0.18, 0], name: 'typewriter' });
    add(tw, loft([{ p: [0, 0.0, 0.13], rx: 0.15, rz: 0.012, e: 4 }, { p: [0, 0.03, 0.1], rx: 0.155, rz: 0.03, e: 4 }, { p: [0, 0.07, 0.0], rx: 0.16, rz: 0.07, e: 4 }, { p: [0, 0.075, -0.1], rx: 0.16, rz: 0.075, e: 4 }], { radial: 24, sub: 5, side: [1, 0, 0] }), M.paint(0x2f4a44, 0.35, 0.2));
    add(tw, cyl(0.022, 0.022, 0.36, 18), M.black, { p: [0, 0.135, -0.08], r: [0, 0, Math.PI / 2] });
    for (const sx of [-1, 1]) add(tw, cyl(0.03, 0.03, 0.012, 18), M.chrome, { p: [sx * 0.185, 0.135, -0.08], r: [0, 0, Math.PI / 2] });
    const tk = [];
    for (let r2 = 0; r2 < 4; r2++) for (let i = 0; i < 10 - (r2 % 2); i++) tk.push(xf(cyl(0.008, 0.008, 0.004, 10), { p: [-0.1 + i * 0.022 + (r2 % 2) * 0.011, 0.05 + r2 * 0.014, 0.1 - r2 * 0.026], r: [0.5, 0, 0] }));
    add(tw, merge(tk), M.paint(0xe6dfcf, 0.4));
    const sheet = label(256, 320, (x, w, h) => { x.fillStyle = '#efe9da'; x.fillRect(0, 0, w, h); x.fillStyle = '#2a2622'; x.font = `22px ${FONT.mono}`; x.fillText('MY WRITINGS', 28, 60); x.font = `15px ${FONT.mono}`; ['a personal journal.', 'thoughts written as', 'they come, kept in', 'public.', '', 'coming soon_'].forEach((l, i) => x.fillText(l, 28, 100 + i * 24)); });
    add(tw, new THREE.PlaneGeometry(0.2, 0.25), new THREE.MeshStandardMaterial({ map: sheet, roughness: 0.95, side: THREE.DoubleSide }), { p: [0, 0.27, -0.1], r: [-0.18, 0, 0] });
    ctx.hit(tw, { id: 'egg:writing', label: 'My Writings', cursor: 'pointer' });
    ctx.spot('writing', [-3.3, 1.62, -2.6], { cam: [-2.5, 1.55, -1.5], look: [-3.3, 1.45, -2.8] });
    // globe (shelf 4, right)
    const gl = group(bs, { p: [0.22, 1.66 + th / 2, 0.0], name: 'globe' });
    add(gl, lathe([[0.07, 0], [0.072, 0.008], [0.02, 0.016], [0.01, 0.05]], 24, true, 3), M.darkWood);
    const gt = label(512, 256, (x, w, h) => { x.fillStyle = '#2b4a63'; x.fillRect(0, 0, w, h); const gr = rng(9); x.fillStyle = '#b89f6a'; for (let i = 0; i < 26; i++) { x.beginPath(); const cx = gr() * w, cy = h * 0.2 + gr() * h * 0.6; for (let k = 0; k < 9; k++) { const a = k / 9 * TAU, rr = (16 + gr() * 44) * (0.6 + gr() * 0.6); const px = cx + Math.cos(a) * rr * 1.5, py = cy + Math.sin(a) * rr; k ? x.lineTo(px, py) : x.moveTo(px, py); } x.closePath(); x.fill(); } x.strokeStyle = 'rgba(240,230,200,0.25)'; for (let i = 1; i < 12; i++) { x.beginPath(); x.moveTo(i * w / 12, 0); x.lineTo(i * w / 12, h); x.stroke(); } for (let i = 1; i < 6; i++) { x.beginPath(); x.moveTo(0, i * h / 6); x.lineTo(w, i * h / 6); x.stroke(); } }, { wrap: true });
    const ball = add(gl, sphere(0.1, 32, 20), new THREE.MeshStandardMaterial({ map: gt, roughness: 0.45 }), { p: [0, 0.165, 0], r: [0, 0, 0.41] });
    add(gl, new THREE.TorusGeometry(0.108, 0.004, 6, 40, Math.PI), M.brass, { p: [0, 0.165, 0], r: [0, 0, 0.41 - Math.PI / 2] });
    ctx.parts.globe = ball; ctx.hit(gl, { id: 'egg:globe', label: 'Globe', cursor: 'pointer' });
    // top of the case: a trailing plant, a storage box, a d20
    const d20 = add(bs, new THREE.IcosahedronGeometry(0.03, 0), new THREE.MeshPhysicalMaterial({ color: 0x6ea8ff, roughness: 0.15, transmission: 0, clearcoat: 1, flatShading: true }), { p: [-0.08, 0.9 + th / 2 + 0.3, 0.1], name: 'd20' });
    d20.position.set(0.47, 1.28 + th / 2 + 0.028, 0.08);
    ctx.parts.d20 = d20; ctx.hit(d20, { id: 'egg:d20', label: 'D20', cursor: 'pointer' });
    add(bs, rbox(0.3, 0.16, 0.24, 0.008, 2), M.fabric(0x4b4f55, { scale: 10 }), { p: [0.34, 2.1 + 0.09, 0] });
    // hourglass, photo frame, small camera on shelf 5
    const hgG = group(bs, { p: [0.36, 0.5 + th / 2, 0.02] });
    add(hgG, lathe([[0.03, 0], [0.03, 0.008], [0.026, 0.01], [0.004, 0.07], [0.026, 0.13], [0.03, 0.132], [0.03, 0.14]], 20, false), M.glass, { cast: false, order: 6 });
    add(hgG, cyl(0.036, 0.036, 0.008, 18), M.brass, { p: [0, 0.004, 0] }); add(hgG, cyl(0.036, 0.036, 0.008, 18), M.brass, { p: [0, 0.14, 0] });
    add(hgG, lathe([[0.0001, 0.01], [0.022, 0.012], [0.004, 0.05], [0.0001, 0.05]], 14), M.paint(0xd9a441, 0.9), { cast: false });
    const cam = group(bs, { p: [-0.02, 1.66 + th / 2, 0.04], r: [0, 0.35, 0] });
    add(cam, rbox(0.13, 0.075, 0.045, 0.008, 2), M.leather(0x1a1a1c, 8), { p: [0, 0.04, 0] });
    add(cam, rbox(0.13, 0.02, 0.046, 0.006, 2), M.alu, { p: [0, 0.085, 0] });
    add(cam, lathe([[0.03, 0], [0.032, 0.012], [0.028, 0.03], [0.026, 0.045], [0.0001, 0.045]], 24), M.black, { p: [0.01, 0.04, 0.022], r: [Math.PI / 2, 0, 0] });
    add(cam, cyl(0.02, 0.02, 0.002, 20), M.blackGloss, { p: [0.01, 0.04, 0.068], r: [Math.PI / 2, 0, 0], cast: false });
    add(cam, cyl(0.007, 0.007, 0.01, 10), M.alu, { p: [-0.04, 0.1, 0] });
    ctx.anchors.bookshelf = new THREE.Vector3(-2.95, 1.3, -2.7);
  }

  // =====================================================================================
  // PLANTS
  // =====================================================================================
  const potGeo = (r, h) => lathe([[0.0001, 0], [r * 0.72, 0], [r * 0.78, h * 0.1], [r, h * 0.92], [r * 1.04, h], [r * 0.94, h], [r * 0.9, h * 0.9], [0.0001, h * 0.88]], 28);
  // rubber plant between the bookshelf and the desk
  {
    const pg = group(room, { p: [-2.16, 0, -2.6], name: 'rubberPlant' });
    add(pg, potGeo(0.17, 0.3), M.paint(0xcfc7b8, 0.85));
    add(pg, cyl(0.15, 0.15, 0.01, 24), M.paint(0x2a2018, 1), { p: [0, 0.268, 0], cast: false });
    const stems = [], leaves = [];
    const pr = rng(51);
    for (let sIdx = 0; sIdx < 3; sIdx++) {
      const lean = [pr.range(-0.12, 0.12), pr.range(-0.1, 0.12)], h = pr.range(1.0, 1.45);
      const path = [];
      for (let i = 0; i <= 6; i++) { const u = i / 6; path.push([lean[0] * u * u * 2 + (sIdx - 1) * 0.04, 0.27 + u * h, lean[1] * u * u * 2]); }
      stems.push(tube(path, 0.011 - sIdx * 0.001, 6, 18));
      const n = 9 + sIdx * 2;
      for (let i = 0; i < n; i++) {
        const u = 0.22 + (i / n) * 0.78, a = i * 2.4 + sIdx + pr.range(-0.3, 0.3), L = pr.range(0.2, 0.32) * (1 - u * 0.25);
        const lf = leafGeo(L, L * 0.5, { droop: 0.42, fold: 0.22, segL: 9, segW: 4, tipPow: 2.2 });
        const base = [lean[0] * u * u * 2 + (sIdx - 1) * 0.04, 0.27 + u * h, lean[1] * u * u * 2];
        leaves.push(xf(xf(xf(lf, { r: [lerp(1.35, 0.5, u) + pr.range(-0.15, 0.15), 0, pr.range(-0.25, 0.25)] }), { p: [0, 0, 0.012] }), { r: [0, a, 0], p: base }));
      }
    }
    add(pg, merge(stems), M.paint(0x3a2c20, 0.9));
    const lm = new THREE.MeshPhysicalMaterial({ map: leafTex([30, 80, 44], 3), roughness: 0.3, side: THREE.DoubleSide, clearcoat: 0.4, clearcoatRoughness: 0.3, sheen: 0.4, sheenColor: new THREE.Color(0.4, 0.8, 0.4) });
    const lv = add(pg, merge(leaves), lm);
    ctx.tick((t) => { lv.rotation.z = Math.sin(t * 0.6) * 0.006; lv.rotation.x = Math.sin(t * 0.47 + 1) * 0.005; });
    blobShadow(room, 0.6, 0.6, [-2.16, 0, -2.6], 0.5);
  }
  // window sill: snake plant, cactus trio, a watering can
  {
    const sillY = 0.95, z = -2.9;
    const sp = group(room, { p: [1.55, sillY, z], name: 'snakePlant' });
    add(sp, potGeo(0.085, 0.13), M.paint(0xb5654a, 0.9));
    const blades = [], sr = rng(71);
    for (let i = 0; i < 11; i++) { const a = sr() * TAU, L = sr.range(0.22, 0.46); const b = leafGeo(L, 0.05, { droop: 0.04 + sr() * 0.08, fold: 0.5, segL: 8, segW: 2, tipPow: 3, base: 0.5 }); blades.push(xf(xf(b, { r: [sr.range(0.02, 0.22), 0, 0] }), { r: [0, a, 0], p: [Math.cos(a) * 0.02, 0.11, Math.sin(a) * 0.02] })); }
    add(sp, merge(blades), new THREE.MeshStandardMaterial({ map: leafTex([52, 104, 58], 5), roughness: 0.5, side: THREE.DoubleSide }));
    for (let i = 0; i < 3; i++) {
      const cg = group(room, { p: [2.55 + i * 0.16, sillY, z - 0.01 + (i % 2) * 0.03] });
      add(cg, potGeo(0.045, 0.06), M.paint([0xd9d2c0, 0x2f5d62, 0xb5832c][i], 0.85));
      const ribs = 9, hgt = [0.09, 0.14, 0.07][i], rad = [0.03, 0.022, 0.034][i];
      const secs = []; for (let k = 0; k <= 5; k++) { const u = k / 5; secs.push({ p: [0, 0.055 + u * hgt, 0], rx: rad * Math.sin(Math.PI * (0.18 + u * 0.8)) + 0.004, rz: rad * Math.sin(Math.PI * (0.18 + u * 0.8)) + 0.004 }); }
      const cg2 = loft(secs, { radial: ribs * 4, sub: 4 });
      { const p = cg2.attributes.position; for (let j = 0; j < p.count; j++) { const x = p.getX(j), zz = p.getZ(j), a = Math.atan2(zz, x), k2 = 1 + Math.cos(a * ribs) * 0.1; p.setX(j, x * k2); p.setZ(j, zz * k2); } cg2.computeVertexNormals(); }
      add(cg, cg2, M.foliage(0x4c7a4a));
    }
    const wc = group(room, { p: [2.02, sillY, z], r: [0, 0.7, 0] });
    add(wc, lathe([[0.0001, 0], [0.05, 0], [0.055, 0.01], [0.045, 0.1], [0.04, 0.105]], 22), M.copper);
    add(wc, tube([[0.045, 0.03, 0], [0.1, 0.08, 0], [0.15, 0.13, 0]], 0.007, 8, 10), M.copper);
    add(wc, new THREE.TorusGeometry(0.04, 0.005, 6, 20, Math.PI), M.copper, { p: [-0.045, 0.06, 0], r: [0, 0, Math.PI / 2] });
  }
  // pothos trailing from the desk shelf
  if (ctx.anchors.deskShelf) {
    const A = ctx.anchors.deskShelf;
    const pg = group(room, { p: [A.x0 + 0.24, A.y, A.z + 0.02], name: 'pothos' });
    add(pg, potGeo(0.075, 0.11), M.paint(0xd9d2c0, 0.8));
    const vines = [], lvs = [], vr = rng(88);
    for (let i = 0; i < 7; i++) {
      const a = -0.3 + (i / 6) * 3.6, len = vr.range(0.35, 0.95);
      const path = [], dx = Math.cos(a) * 0.1, dz = Math.max(0.03, Math.sin(a) * 0.12 + 0.06);
      for (let k = 0; k <= 8; k++) { const u = k / 8; path.push(new THREE.Vector3(dx * Math.min(1, u * 3) + Math.sin(u * 7 + i) * 0.015, 0.1 + Math.sin(Math.min(1, u * 3) * Math.PI * 0.5) * 0.03 - Math.max(0, u - 0.3) * len, dz * Math.min(1, u * 3) + Math.cos(u * 5 + i) * 0.012)); }
      vines.push(tube(path, 0.003, 5, 24));
      const curve = new THREE.CatmullRomCurve3(path);
      const nL = Math.round(len * 16);
      for (let k = 0; k < nL; k++) { const u = 0.12 + (k / nL) * 0.88, p = curve.getPoint(u); const L = vr.range(0.045, 0.075); const lf = leafGeo(L, L * 0.82, { droop: 0.3, fold: 0.2, segL: 5, segW: 3, tipPow: 2.5, base: 0.05 }); lvs.push(xf(xf(lf, { r: [1.9 + vr.range(-0.4, 0.4), 0, 0] }), { r: [0, vr() * TAU, vr.range(-0.3, 0.3)], p: [p.x, p.y, p.z] })); }
    }
    add(pg, merge(vines), M.paint(0x4a6a3a, 0.8), { cast: false });
    const pl = add(pg, merge(lvs), new THREE.MeshPhysicalMaterial({ map: leafTex([58, 124, 60], 7), roughness: 0.4, side: THREE.DoubleSide, sheen: 0.4, sheenColor: new THREE.Color(0.6, 0.9, 0.4) }));
    ctx.tick((t) => { pl.rotation.z = Math.sin(t * 0.8) * 0.008; });
  }

  // =====================================================================================
  // DESK SHELF DRESSING: speakers, books, camera, robot toy, polaroids on a string
  // =====================================================================================
  if (ctx.anchors.deskShelf) {
    const A = ctx.anchors.deskShelf;
    const sg = group(room, { p: [0, A.y, A.z], name: 'shelfProps' });
    // studio monitors (speakers)
    for (const sx of [A.x0 + 0.62, A.x1 - 0.2]) {
      const spk = group(sg, { p: [sx, 0, 0], r: [0, sx < -0.75 ? 0.2 : -0.2, 0] });
      add(spk, rbox(0.16, 0.25, 0.19, 0.012, 2), M.blackMatte, { p: [0, 0.125, -0.01] });
      add(spk, lathe([[0.0001, 0.006], [0.02, 0.01], [0.05, 0.028], [0.055, 0.03], [0.058, 0.026]], 28), M.paint(0xd8c9a0, 0.5), { p: [0, 0.095, 0.058], r: [Math.PI / 2, 0, 0] });
      add(spk, lathe([[0.0001, 0.008], [0.014, 0.006], [0.022, 0.001], [0.024, 0.004]], 20), M.steel, { p: [0, 0.2, 0.084], r: [Math.PI / 2, 0, 0] });
      glow(spk, 0xffffff, 0.014, [0.06, 0.02, 0.087], 0.8);
      ctx.parts.speakers = ctx.parts.speakers || []; ctx.parts.speakers.push(spk.children[1]);
    }
    // a short run of books + bookend
    const bks = []; const sr = rng(15); let bx = A.x0 + 0.86;
    for (let i = 0; i < 9; i++) { const t = sr.range(0.02, 0.04), h = sr.range(0.17, 0.24); bks.push([bx + t / 2, t, h, sr.pick([0x7a2b22, 0x25364a, 0xd6cbb2, 0x1c1c20, 0xb5832c, 0x2f5d62])]); bx += t + 0.002; }
    bks.forEach(([x, t, h, c]) => add(sg, rbox(t, h, 0.15, 0.003, 1), M.paint(c, 0.8), { p: [x, h / 2, -0.01] }));
    add(sg, extrude([[0, 0], [0.09, 0], [0.09, 0.01], [0.01, 0.01], [0.01, 0.13], [0, 0.13]], 0.1, 0.002), M.brass, { p: [bx + 0.002, 0, -0.06] });
    // robot toy (original): a round-headed tin robot
    const rb = group(sg, { p: [D_SHELF_X(A, 0.56), 0, 0.02], r: [0, -0.3, 0], name: 'tinRobot' });
    add(rb, rbox(0.06, 0.07, 0.045, 0.012, 3), M.paint(0xc9a23b, 0.4, 0.5), { p: [0, 0.075, 0] });
    add(rb, sphere(0.03, 18, 14), M.paint(0xd8d2c4, 0.35, 0.6), { p: [0, 0.14, 0], s: [1, 0.85, 0.9] });
    for (const sx of [-1, 1]) { add(rb, cyl(0.006, 0.006, 0.006, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3b4e).multiplyScalar(2) }), { p: [sx * 0.011, 0.142, 0.026], r: [Math.PI / 2, 0, 0], cast: false }); add(rb, cyl(0.009, 0.01, 0.04, 10), M.paint(0x8f8a80, 0.4, 0.7), { p: [sx * 0.018, 0.02, 0] }); add(rb, tube([[sx * 0.032, 0.095, 0], [sx * 0.05, 0.07, 0.01], [sx * 0.052, 0.045, 0.02]], 0.006, 6, 8), M.paint(0x8f8a80, 0.4, 0.7)); }
    add(rb, cyl(0.0015, 0.0015, 0.03, 4), M.steel, { p: [0, 0.175, 0] }); add(rb, sphere(0.005, 8, 6), M.paint(0xff3b4e, 0.3), { p: [0, 0.192, 0] });
    // rocket
    const rk = group(sg, { p: [D_SHELF_X(A, 0.72), 0, 0.0] });
    add(rk, lathe([[0.0001, 0.21], [0.012, 0.18], [0.022, 0.12], [0.024, 0.06], [0.02, 0.03], [0.012, 0.03]], 20, true, 3), M.paint(0xe9e6df, 0.35));
    add(rk, lathe([[0.0001, 0.21], [0.012, 0.18], [0.0185, 0.145]], 20, true, 3), M.paint(0xff3b4e, 0.35), { s: [1.02, 1.001, 1.02], cast: false });
    for (let i = 0; i < 3; i++) add(rk, extrude([[0, 0], [0.03, -0.03], [0.03, 0.0], [0, 0.05]], 0.003, 0.001), M.paint(0xff3b4e, 0.35), { p: [Math.cos(i * TAU / 3) * 0.02, 0.03, Math.sin(i * TAU / 3) * 0.02], r: [0, -i * TAU / 3, 0] });
    // polaroids on a string below the shelf — stills from the real projects
    const pics = ['sc-hero', 'vr-face', 'dk-bazaar', 'ws-01_hero', 'fl-hero', 'vr-dawn', 'sc-gauges'];
    const y0 = -0.085, xa = A.x0 + 0.06, xb = A.x0 + 0.06 + 1.05;
    const strPts = []; for (let i = 0; i <= 14; i++) { const u = i / 14; strPts.push([lerp(xa, xb, u), y0 - Math.sin(Math.PI * u) * 0.05, 0.1]); }
    add(sg, tube(strPts, 0.0012, 4, 28), M.paint(0xcbbf9f, 1), { cast: false });
    pics.forEach((nm, i) => {
      const u = (i + 0.5) / pics.length, x = lerp(xa, xb, u), y = y0 - Math.sin(Math.PI * u) * 0.05;
      const pg = group(sg, { p: [x, y, 0.101], r: [0.05, 0, (R() - 0.5) * 0.16] });
      add(pg, rbox(0.088, 0.106, 0.0012, 0.0005, 1), M.paper, { p: [0, -0.055, 0] });
      const t = ctx.loadTex(`/design/media/${nm}.jpg`);
      add(pg, new THREE.PlaneGeometry(0.076, 0.076), new THREE.MeshStandardMaterial({ map: t, roughness: 0.4 }), { p: [0, -0.046, 0.0009], cast: false });
      add(pg, rbox(0.008, 0.022, 0.006, 0.002, 1), M.oak, { p: [0, -0.004, 0.001] });
    });
  }

  // =====================================================================================
  // MINI FRIDGE + COFFEE CORNER (right of the desk)
  // =====================================================================================
  {
    const fx = 0.86, fz = -2.72;
    const fg = group(room, { p: [fx, 0, fz], name: 'fridge' });
    const body = [];
    body.push(xf(rbox(0.5, 0.86, 0.5, 0.02, 3), { p: [0, 0.44, -0.02] }));
    add(fg, merge(body), M.paint(0x16171a, 0.5, 0.3));
    for (const fx2 of [-0.2, 0.2]) for (const fz2 of [-0.2, 0.18]) add(fg, cyl(0.02, 0.02, 0.012, 12), M.black, { p: [fx2, 0.006, fz2] });
    // lit interior behind a glass door
    const inner = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.75, 0.9, 1.0).multiplyScalar(0.55) });
    add(fg, new THREE.PlaneGeometry(0.4, 0.7), inner, { p: [0, 0.45, 0.02], cast: false });
    const cans = [], cr = rng(19), canCols = [0xc8ff47, 0xff3b4e, 0x6ea8ff, 0xf0ede6];
    const canMats = canCols.map((c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(0.5) }));
    const rows = [[0.14], [0.37], [0.6]];
    const perMat = canCols.map(() => []);
    rows.forEach(([y], ri) => {
      add(fg, rbox(0.42, 0.006, 0.3, 0.002, 1), M.glass, { p: [0, y - 0.004, 0.08], cast: false, order: 5 });
      for (let i = 0; i < 6; i++) for (let k = 0; k < 2; k++) { if (cr() < 0.12) continue; perMat[(i + ri) % 4].push(xf(cyl(0.03, 0.03, 0.115, 14), { p: [-0.17 + i * 0.068, y + 0.06, 0.16 - k * 0.07] })); }
    });
    perMat.forEach((list, i) => { if (list.length) add(fg, merge(list), canMats[i], { cast: false }); });
    const door = group(fg, { p: [-0.25, 0, 0.235], name: 'fridgeDoor' });
    const dgl = M.glassDark.clone(); dgl.opacity = 0.12; dgl.envMapIntensity = 0.5; dgl.roughness = 0.2;
    add(door, rbox(0.42, 0.72, 0.008, 0.003, 1), dgl, { p: [0.25, 0.45, 0.0], cast: false, order: 7 });
    const fr = [xf(rbox(0.5, 0.05, 0.03, 0.008, 2), { p: [0.25, 0.835, 0] }), xf(rbox(0.5, 0.05, 0.03, 0.008, 2), { p: [0.25, 0.065, 0] }), xf(rbox(0.045, 0.82, 0.03, 0.008, 2), { p: [0.022, 0.45, 0] }), xf(rbox(0.045, 0.82, 0.03, 0.008, 2), { p: [0.478, 0.45, 0] })];
    add(door, merge(fr), M.paint(0x16171a, 0.5, 0.3));
    add(door, rbox(0.016, 0.3, 0.022, 0.006, 2), M.alu, { p: [0.455, 0.5, 0.024] });
    ctx.parts.fridgeDoor = door; ctx.hit(fg, { id: 'egg:fridge', label: 'Fridge', cursor: 'pointer' });
    // stickers on the side
    const st = label(256, 256, (x, w, h) => { x.clearRect(0, 0, w, h); const sr2 = rng(7); const cols = [BRAND.lime, BRAND.film, BRAND.design, '#F0EDE6', '#ffa23e']; const txt = ['SHIP IT', 'CTRL+S', '☕', 'HELLO', '404', 'RENDER', 'v14', '{ }']; for (let i = 0; i < 8; i++) { x.save(); x.translate(40 + (i % 3) * 82 + sr2() * 20, 46 + Math.floor(i / 3) * 82 + sr2() * 18); x.rotate((sr2() - 0.5) * 0.7); x.fillStyle = cols[i % 5]; roundRect(x, -34, -18, 68, 36, 9); x.fill(); x.fillStyle = '#0b0c10'; x.font = `22px ${FONT.disp}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt[i], 0, 2); x.restore(); } });
    add(fg, new THREE.PlaneGeometry(0.4, 0.4), new THREE.MeshStandardMaterial({ map: st, transparent: true, roughness: 0.5 }), { p: [-0.2515, 0.5, -0.02], r: [0, -Math.PI / 2, 0], cast: false });
    // on top: tray, espresso machine, mugs, jar
    const topY = 0.87;
    add(fg, rbox(0.46, 0.012, 0.42, 0.006, 2), M.oak, { p: [0, topY + 0.006, -0.03] });
    const em = group(fg, { p: [-0.07, topY + 0.012, -0.08], name: 'espresso' });
    { // a small lever-less espresso machine: steel box, black fascia with a gauge, group head, portafilter, steam wand, drip tray
      const steelM = M.alu, darkM = M.blackMatte;
      add(em, merge([xf(rbox(0.21, 0.3, 0.17, 0.014, 3), { p: [0, 0.165, -0.035] }), xf(rbox(0.21, 0.085, 0.13, 0.014, 3), { p: [0, 0.2725, 0.1] })]), steelM);   // column + the head that overhangs the cup
      add(em, rbox(0.214, 0.03, 0.3, 0.008, 2), darkM, { p: [0, 0.015, 0.035] });                                                 // base
      const grate = [xf(rbox(0.19, 0.004, 0.13, 0.002, 1), { p: [0, 0.032, 0.105] })];
      for (let k = 0; k < 11; k++) grate.push(xf(rbox(0.184, 0.003, 0.0045, 0.001, 1), { p: [0, 0.0355, 0.05 + k * 0.011] }));
      add(em, merge(grate), M.chrome, { cast: false });                                                                           // drip tray grate
      add(em, rbox(0.196, 0.062, 0.004, 0.002, 1), M.blackGloss, { p: [0, 0.273, 0.166], cast: false });                          // fascia
      // gauge: white dial, ticks and a needle, behind a chrome bezel
      const dial = label(128, 128, (x) => { x.fillStyle = '#f2efe8'; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill(); x.strokeStyle = '#1a1a1a'; x.lineWidth = 3; for (let k = 0; k <= 10; k++) { const a = Math.PI * 0.75 + (k / 10) * Math.PI * 1.5; x.beginPath(); x.moveTo(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46); x.lineTo(64 + Math.cos(a) * (k % 5 ? 53 : 57), 64 + Math.sin(a) * (k % 5 ? 53 : 57)); x.stroke(); } x.strokeStyle = '#3f8f4a'; x.lineWidth = 6; x.beginPath(); x.arc(64, 64, 38, Math.PI * 1.35, Math.PI * 1.75); x.stroke(); x.strokeStyle = '#c0392b'; x.lineWidth = 4; x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + Math.cos(Math.PI * 1.52) * 44, 64 + Math.sin(Math.PI * 1.52) * 44); x.stroke(); x.fillStyle = '#1a1a1a'; x.beginPath(); x.arc(64, 64, 6, 0, 7); x.fill(); x.font = `11px ${FONT.mono}`; x.textAlign = 'center'; x.fillText('BAR', 64, 96); });
      add(em, new THREE.CircleGeometry(0.02, 28), new THREE.MeshStandardMaterial({ map: dial, roughness: 0.4 }), { p: [-0.055, 0.273, 0.1685], cast: false });
      add(em, new THREE.TorusGeometry(0.021, 0.0028, 8, 30), M.chrome, { p: [-0.055, 0.273, 0.1688], cast: false });
      const btn = []; for (let k = 0; k < 3; k++) btn.push(xf(cyl(0.0085, 0.0085, 0.006, 18), { p: [0.012 + k * 0.03, 0.273, 0.169], r: [Math.PI / 2, 0, 0] }));
      add(em, merge(btn), M.chrome, { cast: false });
      glow(em, 0xffa23e, 0.022, [0.072, 0.293, 0.171], 0.9);
      // group head + portafilter with two spouts and a handle that sticks out toward you
      add(em, merge([xf(cyl(0.034, 0.034, 0.022, 28), { p: [0, 0.219, 0.105] }), xf(cyl(0.031, 0.027, 0.028, 28), { p: [0, 0.196, 0.105] }), xf(cyl(0.006, 0.004, 0.02, 10), { p: [-0.011, 0.174, 0.105] }), xf(cyl(0.006, 0.004, 0.02, 10), { p: [0.011, 0.174, 0.105] })]), M.chrome);
      add(em, tube([[0.02, 0.196, 0.125], [0.05, 0.193, 0.175], [0.075, 0.186, 0.225]], 0.011, 12, 14), M.black);
      // steam wand: down the side, a ball joint, and a tip
      add(em, merge([tube([[0.092, 0.262, 0.11], [0.112, 0.25, 0.125], [0.118, 0.17, 0.13], [0.112, 0.1, 0.14]], 0.0042, 8, 18), xf(sphere(0.009, 12, 10), { p: [0.092, 0.262, 0.11] }), xf(cyl(0.0058, 0.0042, 0.016, 10), { p: [0.1115, 0.094, 0.141], r: [0.1, 0, 0.08] })]), M.chrome);
      // cup rail on top, where the cups keep warm
      add(em, merge([tube([[-0.092, 0.336, -0.105], [-0.092, 0.336, 0.15], [0.092, 0.336, 0.15], [0.092, 0.336, -0.105], [-0.092, 0.336, -0.105]], 0.0032, 6, 40, false, 0.02), ...[[-0.092, -0.105], [-0.092, 0.15], [0.092, 0.15], [0.092, -0.105]].map(([px, pz]) => xf(cyl(0.0028, 0.0028, 0.022, 6), { p: [px, 0.326, pz] }))]), M.chrome, { cast: false });
    }
    // espresso cups: thin lip, a handle, a saucer
    const cupG = merge([lathe([[0.0001, 0.004], [0.017, 0.004], [0.02, 0.008], [0.026, 0.03], [0.0295, 0.05], [0.03, 0.0535], [0.0278, 0.053], [0.024, 0.03], [0.018, 0.011], [0.0001, 0.011]], 36, true, 5), xf(new THREE.TorusGeometry(0.012, 0.0032, 8, 18, Math.PI * 1.15), { p: [0.03, 0.03, 0], r: [0, 0, -Math.PI * 0.575] })]);
    const saucerG = lathe([[0.0001, 0.0015], [0.02, 0.0015], [0.034, 0.004], [0.046, 0.0085], [0.0465, 0.0105], [0.034, 0.0065], [0.02, 0.0045], [0.0001, 0.0045]], 36, true, 5);
    const cup = (to, p, ry, mat, saucer) => { const g = group(to, { p, r: [0, ry, 0] }); add(g, cupG, mat, { p: [0, saucer ? 0.003 : 0, 0] }); if (saucer) add(g, saucerG, mat); return g; };
    { const c = cup(em, [0, 0.0375, 0.105], -0.7, M.ceramic, false); add(c, new THREE.CircleGeometry(0.0262, 24), new THREE.MeshStandardMaterial({ color: 0x24140b, roughness: 0.22 }), { p: [0, 0.044, 0], r: [-Math.PI / 2, 0, 0], cast: false }); }   // one being pulled: crema-dark
    cup(em, [-0.045, 0.3285, 0.02], 0.4, M.ceramic, false); cup(em, [0.035, 0.3285, -0.03], 2.4, M.ceramic, false);                                                                                                                                      // two warming on top
    cup(fg, [0.15, topY + 0.012, 0.08], 0.5, M.ceramic, true); cup(fg, [0.17, topY + 0.012, -0.02], 1, M.paint(0xff3b4e, 0.3), true);
    const jar = group(fg, { p: [0.14, topY + 0.012, -0.15] });
    add(jar, lathe([[0.0001, 0], [0.045, 0], [0.048, 0.01], [0.048, 0.12], [0.036, 0.135], [0.036, 0.145]], 20), M.glass, { cast: false, order: 6 });
    add(jar, cyl(0.04, 0.04, 0.012, 18), M.cork, { p: [0, 0.15, 0] });
    const beans = []; const b2 = rng(4); for (let i = 0; i < 60; i++) { const a = b2() * TAU, rr = Math.sqrt(b2()) * 0.04; beans.push(xf(sphere(0.007, 6, 4), { p: [Math.cos(a) * rr, 0.01 + b2() * 0.085, Math.sin(a) * rr], s: [1, 0.6, 0.7], r: [b2() * 3, b2() * 3, 0] })); }
    add(jar, merge(beans), M.paint(0x3a2218, 0.6), { cast: false });
    ctx.anchors.espresso = new THREE.Vector3(fx - 0.07, topY + 0.36, fz + 0.06);
    blobShadow(room, 0.7, 0.7, [fx, 0, fz], 0.5);
  }

  // =====================================================================================
  // UNDER THE WINDOW: radiator, telescope, guitar + amp
  // =====================================================================================
  {
    // cast-iron column radiator
    const rad = group(room, { p: [2.2, 0, -2.89], name: 'radiator' });
    const cols = [];
    for (let i = 0; i < 16; i++) {
      const x = -0.56 + i * 0.075;
      cols.push(xf(rbox(0.055, 0.56, 0.035, 0.016, 2), { p: [x, 0.38, -0.03] })); cols.push(xf(rbox(0.055, 0.56, 0.035, 0.016, 2), { p: [x, 0.38, 0.03] }));
      cols.push(xf(rbox(0.06, 0.05, 0.11, 0.02, 2), { p: [x, 0.66, 0] })); cols.push(xf(rbox(0.06, 0.05, 0.11, 0.02, 2), { p: [x, 0.1, 0] }));
    }
    for (const sx of [-0.56, 0.565]) { cols.push(xf(cyl(0.012, 0.016, 0.08, 10), { p: [sx, 0.04, 0] })); }
    cols.push(xf(cyl(0.014, 0.014, 0.12, 10), { p: [0.65, 0.12, 0], r: [0, 0, Math.PI / 2] }));
    cols.push(xf(cyl(0.012, 0.012, 0.14, 10), { p: [0.7, 0.06, 0] }));
    add(rad, merge(cols), M.paint(0xb8b1a3, 0.5, 0.2));
    add(rad, cyl(0.022, 0.02, 0.04, 12), M.brass, { p: [0.7, 0.14, 0] });

    // telescope on a tripod, aimed out of the window
    const ts = group(room, { p: [3.02, 0, -2.2], r: [0, 0.5, 0], name: 'telescope' });
    const tl = [];
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; tl.push(tube([[Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36], [Math.cos(a) * 0.03, 1.02, Math.sin(a) * 0.03]], 0.012, 8, 4)); }
    add(ts, merge(tl), M.oak);
    add(ts, cyl(0.04, 0.045, 0.06, 16), M.brass, { p: [0, 1.04, 0] });
    const tb = group(ts, { p: [0, 1.12, 0], r: [-0.42, -0.9, 0] });
    add(tb, lathe([[0.0001, -0.34], [0.034, -0.34], [0.036, -0.3], [0.04, 0.0], [0.05, 0.3], [0.056, 0.36], [0.05, 0.36]], 28), M.paint(0xe9e6df, 0.35), { r: [Math.PI / 2, 0, 0] });
    add(tb, cyl(0.057, 0.057, 0.03, 28), M.brass, { p: [0, 0, 0.34], r: [Math.PI / 2, 0, 0] });
    add(tb, cyl(0.041, 0.041, 0.03, 20), M.brass, { p: [0, 0, 0.0], r: [Math.PI / 2, 0, 0] });
    add(tb, cyl(0.016, 0.02, 0.09, 14), M.black, { p: [0, 0.02, -0.38], r: [Math.PI / 2 + 0.5, 0, 0] });
    add(tb, cyl(0.012, 0.012, 0.2, 10), M.black, { p: [0.04, 0.055, 0.05], r: [Math.PI / 2, 0, 0] });
    ctx.hit(ts, { id: 'egg:telescope', label: 'Telescope', cursor: 'pointer' });
    ctx.spot('telescope', [3.02, 1.35, -2.2], {});

    // electric guitar on a stand + small amp (right wall, back)
    const gs = group(room, { p: [3.28, 0, -1.95], r: [0, -Math.PI / 2 + 0.25, 0], name: 'guitar' });
    const stand = [tube([[0, 0.02, -0.16], [0, 0.4, 0], [0, 0.95, 0.02]], 0.009, 8, 12), tube([[-0.2, 0.02, 0.14], [0, 0.4, 0], [0.2, 0.02, 0.14]], 0.009, 8, 12), tube([[-0.1, 0.3, 0.06], [-0.1, 0.27, 0.13]], 0.008, 6, 4), tube([[0.1, 0.3, 0.06], [0.1, 0.27, 0.13]], 0.008, 6, 4), tube([[-0.1, 0.3, 0.06], [0.1, 0.3, 0.06]], 0.008, 6, 4)];
    add(gs, merge(stand), M.black);
    const gt = group(gs, { p: [0, 0.31, 0.085], r: [-0.12, 0, 0] });
    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(0, 0); bodyShape.bezierCurveTo(0.2, -0.02, 0.22, 0.2, 0.14, 0.26); bodyShape.bezierCurveTo(0.1, 0.3, 0.16, 0.36, 0.13, 0.43); bodyShape.bezierCurveTo(0.1, 0.48, 0.05, 0.4, 0.04, 0.36);
    bodyShape.lineTo(-0.04, 0.36); bodyShape.bezierCurveTo(-0.06, 0.44, -0.12, 0.5, -0.15, 0.44); bodyShape.bezierCurveTo(-0.17, 0.36, -0.1, 0.3, -0.15, 0.25); bodyShape.bezierCurveTo(-0.23, 0.18, -0.2, -0.02, 0, 0);
    add(gt, extrude(bodyShape, 0.032, 0.01, null, 40), new THREE.MeshPhysicalMaterial({ color: 0x7a1f24, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 }), { p: [0, 0, -0.016] });
    { // pickguard: one swept curve under the strings, like the real thing
      const pg = new THREE.Shape();
      pg.moveTo(-0.035, 0.345); pg.lineTo(0.035, 0.345); pg.bezierCurveTo(0.06, 0.32, 0.105, 0.3, 0.1, 0.24); pg.bezierCurveTo(0.125, 0.16, 0.13, 0.07, 0.07, 0.045);
      pg.bezierCurveTo(0.02, 0.03, -0.03, 0.06, -0.05, 0.1); pg.bezierCurveTo(-0.075, 0.16, -0.06, 0.2, -0.075, 0.24); pg.bezierCurveTo(-0.085, 0.29, -0.05, 0.32, -0.035, 0.345);
      add(gt, extrude(pg, 0.0022, 0.0008, null, 24), new THREE.MeshPhysicalMaterial({ color: 0xece7da, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2 }), { p: [0, 0, 0.0262], cast: false });
      const hw = [xf(rbox(0.082, 0.02, 0.008, 0.003, 2), { p: [0, 0.085, 0.031] })]; // bridge plate + six saddles
      for (let i = 0; i < 6; i++) hw.push(xf(rbox(0.008, 0.014, 0.006, 0.002, 1), { p: [-0.0275 + i * 0.011, 0.088, 0.037] }));
      hw.push(xf(cyl(0.006, 0.007, 0.008, 12), { p: [0, -0.008, 0.0], r: [0, 0, 0] }), xf(cyl(0.006, 0.007, 0.008, 12), { p: [-0.118, 0.468, 0.0], r: [0, 0, 0.9] })); // strap buttons
      add(gt, merge(hw), M.chrome, { cast: false });
    }
    add(gt, boxUV(xf(rbox(0.045, 0.66, 0.022, 0.008, 2), { p: [0, 0.66, 0.012] }), 0.5), M.darkWood);
    add(gt, extrude([[-0.03, 0], [0.03, 0], [0.04, 0.14], [0.02, 0.18], [-0.035, 0.15]], 0.016, 0.003), M.oak, { p: [0, 0.99, 0.0] });
    const frets = []; for (let i = 0; i < 20; i++) frets.push(xf(box(0.046, 0.002, 0.003), { p: [0, 0.98 - Math.pow(0.9439, i) * 0.6 + 0.02 * 0, 0.0245] }));
    for (let i = 0; i < 6; i++) frets.push(xf(cyl(0.0006, 0.0006, 0.92, 4), { p: [-0.015 + i * 0.006, 0.56, 0.03] }));
    for (const py of [0.14, 0.2, 0.27]) frets.push(xf(rbox(0.07, 0.016, 0.01, 0.003, 1), { p: [0, py, 0.03] }));
    for (let i = 0; i < 6; i++) frets.push(xf(cyl(0.006, 0.006, 0.02, 8), { p: [(i < 3 ? -0.04 : 0.045), 1.02 + (i % 3) * 0.04, 0.008], r: [0, 0, Math.PI / 2] }));
    add(gt, merge(frets), M.chrome, { cast: false });
    for (const [kx, ky] of [[0.06, 0.08], [0.085, 0.13]]) add(gt, cyl(0.011, 0.012, 0.014, 14), M.black, { p: [kx, ky, 0.034], r: [Math.PI / 2, 0, 0] });
    ctx.hit(gs, { id: 'egg:guitar', label: 'Guitar', cursor: 'pointer' });
    ctx.parts.guitar = gt;
    const amp = group(room, { p: [3.3, 0, -2.62], r: [0, -Math.PI / 2 + 0.5, 0], name: 'amp' });
    add(amp, rbox(0.42, 0.4, 0.22, 0.014, 2), M.leather(0x151516, 10), { p: [0, 0.21, 0] });
    add(amp, rbox(0.37, 0.27, 0.01, 0.006, 1), M.fabric(0x5a4630, { scale: 40, n: 1 }), { p: [0, 0.165, 0.108] });
    add(amp, rbox(0.37, 0.05, 0.012, 0.004, 1), M.brass, { p: [0, 0.35, 0.108] });
    const knobs = []; for (let i = 0; i < 5; i++) knobs.push(xf(cyl(0.011, 0.012, 0.014, 12), { p: [-0.12 + i * 0.05, 0.35, 0.12], r: [Math.PI / 2, 0, 0] }));
    add(amp, merge(knobs), M.black);
    ctx.parts.ampLed = glow(amp, 0xff3b4e, 0.025, [0.15, 0.35, 0.118], 0.9);
    add(room, cable([3.27, 0.36, -2.0], [3.22, 0.3, -2.5], 0.34, 0.004, 5), M.rubber, { cast: false });
  }

  // =====================================================================================
  // DOOR CORNER = CONTACT: wall phone, mat lettering, letters on the floor, key hooks, shoes, skateboard
  // =====================================================================================
  {
    const x1 = 3.6;
    // "say hello." woven into the door mat
    const mt = label(512, 320, (x, w, h) => { x.fillStyle = '#3a342c'; x.fillRect(0, 0, w, h); x.strokeStyle = '#c9b790'; x.lineWidth = 6; x.strokeRect(16, 16, w - 32, h - 32); x.fillStyle = '#e4d6b4'; x.font = `120px ${FONT.disp}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('SAY HELLO.', w / 2, h / 2 + 8); });
    add(room, new THREE.PlaneGeometry(0.8, 0.5), new THREE.MeshStandardMaterial({ map: mt, roughness: 1, normalMap: M.rep(M.D.pileN, 5, 3), normalScale: new THREE.Vector2(1.2, 1.2) }), { p: [x1 - 0.42, 0.0135, 2.15], r: [-Math.PI / 2, 0, -Math.PI / 2], cast: false });
    // letters that came through the slot
    const env = group(room, { p: [x1 - 0.3, 0.016, 2.02], name: 'letters' });
    [[0, 0, 0.3, 0xefe9da], [0.08, 0.07, -0.5, 0xe4d9c2], [-0.05, 0.16, 1.1, 0xf3eee2]].forEach(([dx, dz, ry, c], i) => {
      const e = add(env, rbox(0.22, 0.003, 0.11, 0.001, 1), M.paint(c, 0.95), { p: [dx, i * 0.003, dz], r: [0, ry, 0] });
      const et = label(256, 128, (x, w, h) => { x.fillStyle = '#' + c.toString(16); x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(0,0,0,0.12)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(w / 2, h * 0.55); x.lineTo(w, 0); x.stroke(); x.fillStyle = '#b3352f'; x.fillRect(w - 46, 12, 32, 38); x.fillStyle = '#2a2622'; x.font = `16px ${FONT.mono}`; x.fillText(['hmu@karankothari.com', 'To: Karan', 'A film? An agent?'][i], 18, h - 26); });
      add(e, new THREE.PlaneGeometry(0.218, 0.108), new THREE.MeshStandardMaterial({ map: et, roughness: 0.95 }), { p: [0, 0.0018, 0], r: [-Math.PI / 2, 0, 0], cast: false });
    });
    // retro wall phone on the strip past the door
    const ph = group(room, { p: [x1 - 0.001, 1.38, 2.82], r: [0, -Math.PI / 2, 0], name: 'wallPhone' });
    add(ph, rbox(0.17, 0.25, 0.05, 0.02, 3), M.paint(0xb3352f, 0.3), { p: [0, 0, 0.025] });
    add(ph, cyl(0.055, 0.055, 0.008, 28), M.paint(0xe9e6df, 0.4), { p: [0, -0.03, 0.054], r: [Math.PI / 2, 0, 0] });
    const holes = []; for (let i = 0; i < 10; i++) { const a = 0.6 + (i / 10) * 5.2; holes.push(xf(cyl(0.007, 0.007, 0.003, 8), { p: [Math.cos(a) * 0.04, -0.03 + Math.sin(a) * 0.04, 0.059], r: [Math.PI / 2, 0, 0] })); }
    add(ph, merge(holes), M.black, { cast: false });
    const hs = group(ph, { p: [0, 0.1, 0.07], name: 'handset' });
    add(hs, loft([{ p: [-0.1, -0.012, 0], rx: 0.024, rz: 0.02 }, { p: [-0.08, 0.004, 0], rx: 0.018, rz: 0.016 }, { p: [0, 0.01, 0], rx: 0.014, rz: 0.014 }, { p: [0.08, 0.004, 0], rx: 0.018, rz: 0.016 }, { p: [0.1, -0.012, 0], rx: 0.024, rz: 0.02 }], { radial: 14, sub: 5, side: [0, 0, 1] }), M.paint(0xb3352f, 0.3));
    const cord = []; for (let i = 0; i <= 120; i++) { const u = i / 120; cord.push([-0.1 + Math.cos(u * TAU * 22) * 0.008, 0.09 - u * 0.5 + Math.sin(Math.PI * u) * 0.05, 0.06 + Math.sin(u * TAU * 22) * 0.008 + Math.sin(Math.PI * u) * 0.04]); }
    add(ph, tube(cord, 0.002, 4, 480), M.paint(0xb3352f, 0.4), { cast: false });
    ctx.parts.wallPhone = { g: ph, handset: hs }; ctx.hit(ph, { id: 'zone:contact', label: 'Say hello', cursor: 'pointer' });
    // key hooks + keys + a tote
    const kh = group(room, { p: [x1 - 0.001, 1.76, 2.83], r: [0, -Math.PI / 2, 0] });   // above the wall phone, by the door's handle side (it used to sit under the review frames)
    add(kh, boxUV(rbox(0.3, 0.07, 0.016, 0.006, 2), 0.3), M.oak, { p: [0, 0, 0.008] });
    for (let i = 0; i < 4; i++) add(kh, tube([[-0.1 + i * 0.066, 0, 0.016], [-0.1 + i * 0.066, -0.01, 0.035], [-0.1 + i * 0.066, 0.006, 0.042]], 0.003, 6, 8), M.brass);
    add(kh, new THREE.TorusGeometry(0.014, 0.0015, 5, 16), M.chrome, { p: [-0.1, -0.028, 0.036] });
    add(kh, extrude([[0, 0], [0.012, 0], [0.012, -0.03], [0.008, -0.034], [0.008, -0.04], [0.004, -0.044], [0, -0.04]], 0.002, 0.0005), M.brass, { p: [-0.108, -0.04, 0.035] });
    add(kh, rbox(0.03, 0.05, 0.004, 0.006, 2), M.paint(0xc8ff47, 0.5), { p: [-0.085, -0.066, 0.038], r: [0, 0, 0.2] });
    { // a baseball cap on the last hook: crown facing the room, brim hanging down
      const cap = group(kh, { p: [0.098, -0.078, 0.018], r: [0.1, 0, 0.07] });
      const capM = M.fabric(0x1c1c20, { scale: 10 }); capM.side = THREE.DoubleSide;
      add(cap, xf(new THREE.SphereGeometry(0.08, 30, 14, 0, TAU, 0, Math.PI / 2), { r: [Math.PI / 2, 0, 0], s: [1, 0.8, 1] }), capM);
      const brim = new THREE.Shape(); brim.moveTo(-0.073, 0); brim.absellipse(0, 0, 0.073, 0.088, Math.PI, TAU, false); brim.closePath();
      add(cap, extrude(brim, 0.004, 0.0012, null, 24), capM, { p: [0, -0.068, 0.012], r: [-0.42, 0, 0] });
      add(cap, sphere(0.0075, 12, 8), capM, { p: [0, 0, 0.065], s: [1, 1, 0.5], cast: false });
      add(cap, rbox(0.03, 0.014, 0.002, 0.001, 1), M.paint(0xc8ff47, 0.5), { p: [0, -0.034, 0.0565], r: [-0.55, 0, 0], cast: false });
    }
    // shoes by the door + skateboard leaning on the wall
    { // a pair of canvas sneakers, kicked off: rubber sole with toe spring, shaped upper, toe cap, padded collar, laces
      const side = { radial: 20, sub: 5, side: [1, 0, 0] };
      const soleG = loft([{ p: [0, 0.013, 0.139], rx: 0.02, rz: 0.012, e: 3 }, { p: [0, 0.013, 0.125], rx: 0.036, rz: 0.013, e: 4 }, { p: [0, 0.013, 0.06], rx: 0.04, rz: 0.013, e: 4 }, { p: [0, 0.013, 0], rx: 0.038, rz: 0.013, e: 4 }, { p: [0, 0.013, -0.06], rx: 0.047, rz: 0.013, e: 4 }, { p: [0, 0.014, -0.11], rx: 0.042, rz: 0.013, e: 4 }, { p: [0, 0.017, -0.138], rx: 0.026, rz: 0.012, e: 3 }, { p: [0, 0.019, -0.147], rx: 0.008, rz: 0.008, e: 2 }], side);
      const upperG = loft([{ p: [0, 0.056, 0.131], rx: 0.02, rz: 0.03 }, { p: [0, 0.058, 0.118], rx: 0.033, rz: 0.038 }, { p: [0, 0.06, 0.07], rx: 0.038, rz: 0.04 }, { p: [0, 0.054, 0.01], rx: 0.04, rz: 0.034 }, { p: [0, 0.046, -0.05], rx: 0.044, rz: 0.025 }, { p: [0, 0.04, -0.1], rx: 0.04, rz: 0.019 }, { p: [0, 0.035, -0.132], rx: 0.024, rz: 0.013 }, { p: [0, 0.033, -0.14], rx: 0.006, rz: 0.006 }], side);
      const rubber = [soleG, xf(sphere(1, 18, 12), { p: [0, 0.036, -0.108], s: [0.0425, 0.0215, 0.04] })];   // sole + toe cap
      const laces = [];
      for (let k = 0; k < 5; k++) laces.push(xf(cyl(0.0022, 0.0022, 0.036, 6), { p: [0, 0.0955 - k * 0.0056, 0.034 - k * 0.019], r: [0, (k % 2 ? 1 : -1) * 0.3, Math.PI / 2] }));
      const canvasM = M.fabric(0x25364a, { scale: 46, n: 0.5, sheen: 0.3 }), rubberM = M.paint(0xe8e4dc, 0.62), liningM = M.paint(0x0c0f14, 0.95), laceM = M.paint(0xe9e5dc, 0.8);
      for (const [dx, dz, ry, rz] of [[-0.75, 2.62, 0.3, 0], [-0.62, 2.76, -0.5, 0]]) {
        const sh = group(room, { p: [x1 + dx, 0, dz], r: [0, ry, rz] });
        add(sh, merge(rubber), rubberM);
        add(sh, upperG, canvasM);
        add(sh, xf(new THREE.TorusGeometry(0.029, 0.0052, 8, 22), { p: [0, 0.0945, 0.084], r: [Math.PI / 2 + 0.12, 0, 0], s: [1, 1.28, 1] }), canvasM);   // padded collar
        add(sh, xf(sphere(1, 16, 8), { p: [0, 0.0965, 0.084], s: [0.027, 0.003, 0.036] }), liningM, { cast: false });                               // the dark inside
        add(sh, merge(laces), laceM, { cast: false });
      }
    }
    const sk = group(room, { p: [x1 - 0.1, 0, 1.45], r: [0.0, -Math.PI / 2, 1.33], name: 'skateboard' });
    const deck = new THREE.Shape(); deck.absellipse(0, 0, 0.1, 0.1, 0, TAU);
    const dg = extrude(roundedRectShape(0.2, 0.8, 0.1), 0.012, 0.002);
    { const p = dg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); const k = Math.max(0, Math.abs(y) - 0.27); p.setZ(i, p.getZ(i) + k * k * 2.2); } dg.computeVertexNormals(); }
    add(sk, dg, M.plywood, { p: [0, 0.42, 0] });
    add(sk, extrude(roundedRectShape(0.196, 0.796, 0.098), 0.001, 0), M.paint(0x1c1c20, 1), { p: [0, 0.42, 0.014], cast: false });
    for (const ty of [0.16, 0.68]) { add(sk, rbox(0.15, 0.03, 0.03, 0.006, 1), M.alu, { p: [0, ty, -0.02] }); for (const sx of [-1, 1]) add(sk, cyl(0.027, 0.027, 0.032, 16), M.paint(sx > 0 ? 0xc8ff47 : 0xf0ede6, 0.5), { p: [sx * 0.09, ty, -0.03], r: [0, 0, Math.PI / 2] }); }
    ctx.hit(sk, { id: 'egg:skate', label: 'Skateboard', cursor: 'pointer' });
    ctx.views.contact = { cam: [1.45, 1.38, 2.74], look: [3.6, 0.92, 2.2], fov: 50 };
    ctx.spot('contact', [3.45, 1.55, 2.82], {});
  }

  // =====================================================================================
  // WALL ART + CLOCK + CALENDAR
  // =====================================================================================
  {
    const frame = (parent, w, h, map, p, r, { mat = M.black, glassy = true, mount = 0.02, dim = 1 } = {}) => {
      const g = group(parent, { p, r });
      const fw = 0.022;
      add(g, merge([xf(rbox(w + fw * 2, fw, 0.03, 0.004, 1), { p: [0, h / 2 + fw / 2, 0.015] }), xf(rbox(w + fw * 2, fw, 0.03, 0.004, 1), { p: [0, -h / 2 - fw / 2, 0.015] }), xf(rbox(fw, h, 0.03, 0.004, 1), { p: [-w / 2 - fw / 2, 0, 0.015] }), xf(rbox(fw, h, 0.03, 0.004, 1), { p: [w / 2 + fw / 2, 0, 0.015] })]), mat);
      add(g, new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.85, color: new THREE.Color(dim, dim, dim) }), { p: [0, 0, 0.012], cast: false });
      if (glassy) { const gm = M.glass.clone(); gm.opacity = 0.07; add(g, new THREE.PlaneGeometry(w, h), gm, { p: [0, 0, 0.02], cast: false, order: 6 }); }
      return g;
    };
    // posters: his own work, treated as film one-sheets (right wall, back) and a type print (left wall, back)
    const poster = (title, sub, img, tint) => {
      const [c, x] = canvas(512, 720);
      x.fillStyle = '#0b0c10'; x.fillRect(0, 0, 512, 720);
      const t = tex(c, { wrap: false });
      const im = new Image(); im.onload = () => {
        const s = Math.max(512 / im.width, 520 / im.height); x.drawImage(im, (512 - im.width * s) / 2, 0, im.width * s, im.height * s);
        const gr = x.createLinearGradient(0, 300, 0, 720); gr.addColorStop(0, 'rgba(11,12,16,0)'); gr.addColorStop(0.45, 'rgba(11,12,16,0.92)'); gr.addColorStop(1, '#0b0c10'); x.fillStyle = gr; x.fillRect(0, 300, 512, 420);
        x.fillStyle = '#F0EDE6'; x.font = `96px ${FONT.disp}`; x.textAlign = 'center'; x.fillText(title, 256, 610);
        x.fillStyle = tint; x.font = `15px ${FONT.mono}`; x.fillText(sub, 256, 644);
        x.fillStyle = 'rgba(240,237,230,0.5)'; x.font = `11px ${FONT.mono}`; x.fillText('A KARAN KOTHARI PRODUCTION · GENERATED IN CODE', 256, 690);
        t.needsUpdate = true;
      }; im.src = img;
      return t;
    };
    frame(room, 0.5, 0.7, poster('VANRAJ', 'KING OF THE FOREST', '/design/media/vr-wide.jpg', BRAND.film), [3.599, 1.72, -2.35], [0, -Math.PI / 2, 0]);
    frame(room, 0.42, 0.59, poster('SCRAMBLER', 'WASTELAND · V-TWIN', '/design/media/sc-sideright.jpg', BRAND.design), [-3.599, 1.4, -2.44], [0, Math.PI / 2, 0]);
    const type = label(512, 720, (x, w, h) => { x.fillStyle = '#e9e2d0'; x.fillRect(0, 0, w, h); x.fillStyle = '#16171a'; x.font = `150px ${FONT.disp}`; x.textAlign = 'left'; ['STORY', 'FIRST.'].forEach((l, i) => x.fillText(l, 40, 190 + i * 132)); x.fillStyle = '#b3352f'; x.fillRect(40, 350, 120, 10); x.fillStyle = '#16171a'; x.font = `17px ${FONT.mono}`; ['built to stop the scroll.', '', 'films, forms & agents', 'est. somewhere around', '3 a.m.'].forEach((l, i) => x.fillText(l, 40, 420 + i * 28)); x.font = `13px ${FONT.mono}`; x.fillText('N° 042 / 100', 40, 680); });
    frame(room, 0.42, 0.59, type, [-3.599, 2.12, -2.44], [0, Math.PI / 2, 0.0], { mat: M.oak });   // hung clear above the Scrambler one-sheet (they used to overlap)
    // the wall behind you when you walk in: a salon hang of the work itself
    const hang = [[-0.52, 1.8, 0.66, 0.42, 'sc-frontthreequarterleft'], [0.3, 1.88, 0.5, 0.32, 'vr-dawn'], [0.98, 1.76, 0.6, 0.4, 'dk-planet'], [-0.4, 1.27, 0.5, 0.32, 'ws-01_hero'], [0.34, 1.37, 0.6, 0.4, 'fl-hero'], [1.06, 1.25, 0.46, 0.3, 'vr-court'], [1.72, 1.6, 0.4, 0.27, 'sc-gauges'], [-1.18, 1.56, 0.44, 0.3, 'dk-shiva']];
    hang.forEach(([x, y, w, h, img], i) => frame(room, w, h, ctx.loadTex(`/design/media/${img}.jpg`), [x, y, 2.998], [0, Math.PI, (i % 3 - 1) * 0.006], { mat: i % 3 === 1 ? M.oak : M.black, glassy: false, dim: 0.5 }));
    // a slim console under it, with a lamp-lit plant and a stack of books
    const cs = group(room, { p: [0.3, 0, 2.84], name: 'hallConsole' });
    add(cs, boxUV(xf(rbox(1.5, 0.03, 0.26, 0.008, 2), { p: [0, 0.78, 0] }), 0.9), M.walnut);
    const cl = []; for (const sx of [-0.7, 0.7]) for (const sz of [-0.1, 0.1]) cl.push(tube([[sx, 0.77, sz], [sx * 1.02, 0.01, sz * 1.1]], 0.009, 6, 4));
    cl.push(xf(rbox(1.4, 0.02, 0.02, 0.004, 1), { p: [0, 0.3, -0.1] }));
    add(cs, merge(cl), M.steel);
    [[0x25364a, 0.3], [0xd6cbb2, 0.26], [0x7a2b22, 0.22]].forEach(([c, w], i) => add(cs, rbox(w, 0.03, 0.2, 0.004, 1), M.paint(c, 0.8), { p: [-0.42, 0.81 + i * 0.03, 0], r: [0, 0.1 - i * 0.12, 0] }));
    add(cs, lathe([[0.0001, 0], [0.07, 0], [0.085, 0.02], [0.06, 0.16], [0.035, 0.2], [0.04, 0.22]], 24, true, 3), M.ceramic, { p: [0.4, 0.795, 0] });
    { const st = []; const sr = rng(61); for (let i = 0; i < 7; i++) { const a = sr() * TAU, L = sr.range(0.28, 0.5); st.push(tube([[0.4, 1.0, 0], [0.4 + Math.cos(a) * 0.05, 1.0 + L * 0.6, Math.sin(a) * 0.03 - 0.02], [0.4 + Math.cos(a) * 0.14, 1.0 + L, Math.sin(a) * 0.06 - 0.05]], 0.003, 5, 10)); }
      add(cs, merge(st), M.paint(0x8a7a52, 0.9));
      const tufts = []; const tr = rng(62); for (let i = 0; i < 7; i++) { const a = tr() * TAU, L = tr.range(0.28, 0.5); for (let k = 0; k < 5; k++) tufts.push(xf(sphere(0.012, 6, 5), { p: [0.4 + Math.cos(a) * 0.14 + tr.range(-0.02, 0.02), 1.0 + L + tr.range(-0.03, 0.03), Math.sin(a) * 0.06 - 0.05 + tr.range(-0.02, 0.02)], s: [1, 1.5, 1] })); }
      add(cs, merge(tufts), M.paint(0xd9cfae, 1)); }
    add(cs, lathe([[0.0001, 0], [0.05, 0], [0.052, 0.008], [0.018, 0.02], [0.012, 0.03]], 20, true, 3), M.brass, { p: [0.02, 0.795, 0.02] });
    add(cs, sphere(0.0001, 3, 2), M.brass); // keys dish stand-in kept tiny

    const ck = group(room, { p: [3.598, 2.35, 2.15], r: [0, -Math.PI / 2, 0], name: 'clock' });
    add(ck, cyl(0.15, 0.15, 0.03, 48), M.black, { p: [0, 0, 0.015], r: [Math.PI / 2, 0, 0] });
    const face = label(256, 256, (x, w, h) => { x.fillStyle = '#ece6d6'; x.beginPath(); x.arc(128, 128, 126, 0, 7); x.fill(); x.fillStyle = '#16171a'; for (let i = 0; i < 60; i++) { x.save(); x.translate(128, 128); x.rotate(i / 60 * TAU); x.fillRect(-1 - (i % 5 === 0 ? 1.5 : 0), -118, i % 5 === 0 ? 5 : 2, i % 5 === 0 ? 20 : 8); x.restore(); } x.font = `20px ${FONT.disp}`; x.textAlign = 'center'; x.fillText('KURU', 128, 92); });
    add(ck, new THREE.CircleGeometry(0.138, 48), new THREE.MeshStandardMaterial({ map: face, roughness: 0.6 }), { p: [0, 0, 0.031], cast: false });
    const hH = add(ck, rbox(0.012, 0.085, 0.004, 0.002, 1).clone().translate(0, 0.036, 0), M.black, { p: [0, 0, 0.035], cast: false });
    const hM = add(ck, rbox(0.008, 0.125, 0.004, 0.002, 1).clone().translate(0, 0.055, 0), M.black, { p: [0, 0, 0.038], cast: false });
    const hS = add(ck, rbox(0.003, 0.14, 0.003, 0.001, 1).clone().translate(0, 0.05, 0), M.paint(0xff3b4e, 0.5), { p: [0, 0, 0.041], cast: false });
    add(ck, cyl(0.008, 0.008, 0.016, 12), M.brass, { p: [0, 0, 0.038], r: [Math.PI / 2, 0, 0] });
    let lastSec = -1;
    ctx.tick(() => { const d = new Date(), s = d.getSeconds(); if (s === lastSec) return; lastSec = s; const m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60; hS.rotation.z = -s / 60 * TAU; hM.rotation.z = -m / 60 * TAU; hH.rotation.z = -h / 12 * TAU; });
    // tear-off calendar by the desk (today's date)
    const cal = group(room, { p: [-2.25, 1.55, -2.992], name: 'calendar' });
    const d = new Date();
    const ct = label(256, 320, (x, w, h) => { x.fillStyle = '#efe9da'; x.fillRect(0, 0, w, h); x.fillStyle = '#b3352f'; x.fillRect(0, 0, w, 70); x.fillStyle = '#efe9da'; x.font = `44px ${FONT.disp}`; x.textAlign = 'center'; x.fillText(d.toLocaleString('en', { month: 'long' }).toUpperCase(), w / 2, 52); x.fillStyle = '#16171a'; x.font = `190px ${FONT.disp}`; x.fillText(String(d.getDate()), w / 2, 240); x.font = `26px ${FONT.mono}`; x.fillText(d.toLocaleString('en', { weekday: 'long' }).toLowerCase(), w / 2, 290); });
    add(cal, rbox(0.17, 0.215, 0.012, 0.003, 1), M.paper, { p: [0, 0, 0.006] });
    add(cal, new THREE.PlaneGeometry(0.168, 0.212), new THREE.MeshStandardMaterial({ map: ct, roughness: 0.95 }), { p: [0, 0, 0.0125], cast: false });
    add(cal, cyl(0.004, 0.004, 0.012, 8), M.brass, { p: [0, 0.12, 0.004], r: [Math.PI / 2, 0, 0] });
  }

  // =====================================================================================
  // FLOOR LIFE: robot vacuum, backpack, bin with paper balls, a cable run, floor cushion
  // =====================================================================================
  {
    const vac = group(room, { p: [-1.6, 0, 1.0], name: 'vacuum' });
    add(vac, lathe([[0.0001, 0.012], [0.16, 0.012], [0.168, 0.02], [0.168, 0.07], [0.16, 0.078], [0.0001, 0.078]], 40), M.paint(0x202226, 0.35, 0.2));
    add(vac, cyl(0.055, 0.055, 0.016, 28), M.blackGloss, { p: [0, 0.086, 0] });
    const vl = add(vac, new THREE.TorusGeometry(0.058, 0.003, 6, 36), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xc8ff47).multiplyScalar(1.6) }), { p: [0, 0.092, 0], r: [Math.PI / 2, 0, 0], cast: false });
    add(vac, rbox(0.1, 0.012, 0.03, 0.004, 1), M.black, { p: [0, 0.07, 0.15] });
    ctx.parts.vacuum = { g: vac, ring: vl, mode: 'roam', hold: 0 };
    ctx.hit(vac, { id: 'egg:vacuum', label: 'Robot vacuum', cursor: 'pointer' });
    // a slow closed-form wander over the open floor on the left
    ctx.tick((t) => {
      const V = ctx.parts.vacuum, u = t * 0.07;
      const x = -1.75 + Math.sin(u * 1.0) * 0.75 + Math.sin(u * 2.3 + 1) * 0.3, z = 0.75 + Math.sin(u * 1.7 + 0.5) * 0.55 + Math.cos(u * 0.9) * 0.3;
      const dx = Math.cos(u * 1.0) * 0.75 + Math.cos(u * 2.3 + 1) * 0.69, dz = Math.cos(u * 1.7 + 0.5) * 0.935 - Math.sin(u * 0.9) * 0.27;
      vac.position.set(x, 0, z); vac.rotation.y = Math.atan2(dx, dz) + (V.spin || 0);
      if (V.spin) V.spin = Math.max(0, V.spin - 0.25);
    });
    // waste bin with crumpled drafts
    const bin = group(room, { p: [-2.12, 0, -1.95], name: 'bin' });
    add(bin, lathe([[0.0001, 0.004], [0.11, 0.004], [0.115, 0.01], [0.14, 0.3], [0.142, 0.305], [0.136, 0.305], [0.11, 0.014], [0.0001, 0.012]], 28), M.paint(0x2a2d33, 0.5, 0.6));
    const balls = []; const br2 = rng(12);
    for (let i = 0; i < 9; i++) { const g = new THREE.IcosahedronGeometry(br2.range(0.03, 0.045), 1); const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const n = 1 + (Math.sin(p.getX(k) * 190 + i) * Math.cos(p.getY(k) * 170) * 0.16); p.setXYZ(k, p.getX(k) * n, p.getY(k) * n, p.getZ(k) * n); } g.computeVertexNormals(); const inBin = i < 6; balls.push(xf(g, { p: inBin ? [br2.range(-0.06, 0.06), 0.16 + i * 0.028, br2.range(-0.06, 0.06)] : [br2.range(-0.3, 0.32), 0.035, br2.range(0.16, 0.4)] })); }
    add(bin, merge(balls), M.paper);
    ctx.hit(bin, { id: 'egg:bin', label: 'Drafts', cursor: 'pointer' });
    // backpack slumped against the drawer unit
    const bp = group(room, { p: [-2.02, 0, -2.0 + 0.62], r: [0, 0.5, -0.12], name: 'backpack' });
    bp.position.set(-1.86, 0, -1.3);   // clear of the bin
    add(bp, cushion(0.3, 0.44, 0.18, { puff: 0.5, seg: 14, seed: 77 }), M.fabric(0x25364a, { scale: 26, n: 0.7 }), { p: [0, 0.23, 0] });
    add(bp, cushion(0.24, 0.2, 0.07, { puff: 0.6, seg: 10, seed: 78 }), M.fabric(0x1e2c3d, { scale: 26, n: 0.7 }), { p: [0, 0.16, 0.11] });
    add(bp, tube([[-0.08, 0.44, 0], [0, 0.5, 0], [0.08, 0.44, 0]], 0.008, 6, 10), M.fabric(0x1e2c3d));
    add(bp, rbox(0.04, 0.012, 0.004, 0.002, 1), M.paint(0xc8ff47, 0.5), { p: [0.06, 0.25, 0.146], cast: false });
    {
      const zip = [tube([[-0.135, 0.3, 0.05], [-0.125, 0.4, 0.045], [-0.07, 0.462, 0.04], [0, 0.478, 0.038], [0.07, 0.462, 0.04], [0.125, 0.4, 0.045], [0.135, 0.3, 0.05]], 0.0035, 6, 30),   // main zip over the top
        tube([[-0.1, 0.235, 0.152], [-0.05, 0.25, 0.158], [0.05, 0.25, 0.158], [0.1, 0.235, 0.152]], 0.003, 6, 16)];                                                                              // front pocket zip
      add(bp, merge(zip), M.paint(0x0f141c, 0.6), { cast: false });
      add(bp, merge([xf(rbox(0.008, 0.026, 0.004, 0.002, 1), { p: [0.132, 0.285, 0.056], r: [0, 0, 0.15] }), xf(rbox(0.008, 0.024, 0.004, 0.002, 1), { p: [0.098, 0.222, 0.156], r: [0, 0, -0.4] })]), M.chrome, { cast: false });
      add(bp, cushion(0.05, 0.16, 0.12, { puff: 0.3, seg: 8, seed: 79 }), M.fabric(0x1e2c3d, { scale: 26, n: 0.7 }), { p: [0.165, 0.12, 0] });                                                         // side pocket
      add(bp, merge([xf(cyl(0.03, 0.03, 0.2, 18), { p: [0.168, 0.21, 0] }), xf(cyl(0.02, 0.028, 0.03, 18), { p: [0.168, 0.325, 0] })]), M.alu);                                                         // steel bottle in it
      add(bp, cyl(0.021, 0.021, 0.022, 18), M.black, { p: [0.168, 0.35, 0] });
    }
    // floor cushion (pouf) near the design corner
    { // a round knitted pouf: a squashed ball, flat where it sits, gathered into a button at the top
      const g = new THREE.SphereGeometry(0.32, 56, 30), q = g.attributes.position;
      for (let i = 0; i < q.count; i++) {
        let x = q.getX(i), y = q.getY(i), z = q.getZ(i);
        const ny = y / 0.32, rr = Math.hypot(x, z) / 0.32, th = Math.atan2(z, x);
        const side = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(ny), 2.2)), 0.5);                     // fuller sides than a ball
        const gore = 1 - 0.03 * Math.pow(Math.abs(Math.cos(th * 6)), 8) * side;                        // twelve seams round the outside
        const k = (rr > 1e-4 ? (side * 0.32) / (rr * 0.32) : 1) * gore;
        x *= k; z *= k;
        y = ny * 0.135 - (ny > 0 ? 0.03 * Math.exp(-rr * rr * side * side * 40) : 0);                  // the button pulls the top in
        if (ny < 0) y = Math.max(y, -0.118);                                                           // it sits flat on the floor
        q.setXYZ(i, x, y, z);
      }
      g.computeVertexNormals();
      const pf = group(room, { p: [-0.9, 0.118, 2.3], r: [0, 0.4, 0], name: 'pouf' });
      add(pf, g, M.fabric(0x8a4630, { weave: 'knitN', scale: 16, n: 1.4 }));
      add(pf, xf(sphere(0.022, 14, 10), { p: [0, 0.108, 0], s: [1, 0.45, 1] }), M.fabric(0x6d3625, { scale: 30, n: 0.6 }), { cast: false });
    }
    blobShadow(room, 0.85, 0.85, [-0.9, 0, 2.3], 0.5);
  }

  // =====================================================================================
  // AIR: dust in the lamp light, the moon shaft, steam off the mug
  // =====================================================================================
  {
    // dust motes: points that drift in closed form, brightest near lamps
    const N = 520, pos = new Float32Array(N * 3), seed = new Float32Array(N * 4), dr = rng(33);
    for (let i = 0; i < N; i++) { pos[i * 3] = dr.range(-3.3, 3.3); pos[i * 3 + 1] = dr.range(0.3, 2.6); pos[i * 3 + 2] = dr.range(-2.8, 2.8); seed[i * 4] = dr(); seed[i * 4 + 1] = dr(); seed[i * 4 + 2] = dr(); seed[i * 4 + 3] = dr(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
    const dm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { t: { value: 0 }, px: { value: 1 }, L1: { value: new THREE.Vector3(1.28, 1.5, -0.86) }, L2: { value: new THREE.Vector3(-1.2, 1.4, -2.4) }, L3: { value: new THREE.Vector3(2.0, 1.2, -1.6) } },
      vertexShader: `attribute vec4 seed; uniform float t, px; uniform vec3 L1, L2, L3; varying float vA;
        void main(){ vec3 p = position; float a = seed.x * 6.283;
          p.x += sin(t * (0.05 + seed.y * 0.08) + a) * 0.35; p.y += sin(t * (0.04 + seed.z * 0.06) + a * 1.7) * 0.22 + sin(t * 0.21 + a) * 0.03; p.z += cos(t * (0.045 + seed.w * 0.07) + a * 0.6) * 0.35;
          float l = 0.5 / (0.2 + dot(p - L1, p - L1)) + 0.25 / (0.2 + dot(p - L2, p - L2)) + 0.5 / (0.25 + dot(p - L3, p - L3));
          vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
          float s = (0.004 + seed.y * 0.005) * px / max(-mv.z, 0.3); gl_PointSize = max(s, 1.2);
          vA = clamp(l, 0., 1.) * (0.35 + 0.65 * (0.5 + 0.5 * sin(t * (0.6 + seed.z) + a * 3.))) * min(1., s / 1.2) * smoothstep(0.25, 1.2, -mv.z); }`,
      fragmentShader: `varying float vA; void main(){ vec2 d = gl_PointCoord - .5; float r = dot(d, d); if (r > .25) discard; gl_FragColor = vec4(vec3(1.0, 0.86, 0.66) * vA * (1. - r * 4.) * 0.5, 1.); }`,
    });
    const pts = new THREE.Points(g, dm); pts.frustumCulled = false; pts.renderOrder = 15; room.add(pts);
    ctx.tick((t) => { dm.uniforms.t.value = t; dm.uniforms.px.value = ctx.renderer.domElement.height / (2 * Math.tan(ctx.camera.fov * Math.PI / 360)); });
    ctx.envHide = (ctx.envHide || []).concat([pts]);

    // linen curtains, drawn to the sides of the window
    {
      const linen = M.fabric(0xe2d6bf, { weave: 'weaveN', scale: 9, n: 0.7, sheen: 0.3 }); linen.side = THREE.DoubleSide;
      const Y = [2.60, 2.50, 2.1, 1.6, 1.15, 0.94], n = 96, cr2 = rng(61);
      for (const [xa, xb, ph] of [[0.93, 1.36, 0.4], [3.05, 3.46, 2.1]]) {
        const g = new THREE.PlaneGeometry(1, 1, n, (Y.length - 1) * 4), p = g.attributes.position, w = xb - xa, jit = Array.from({ length: 9 }, () => cr2.range(-0.5, 0.5));
        for (let i = 0; i < p.count; i++) {
          const u = p.getX(i) + 0.5, v = 0.5 - p.getY(i), f = u * 7.5, k = Math.floor(f), a = f * TAU + lerp(jit[k % 9], jit[(k + 1) % 9], f - k) * 1.4 + ph, open = 0.55 + v * 0.55;
          p.setXYZ(i, xa + w * u + Math.sin(a * 0.5) * 0.006 * v, 2.60 + (0.93 - 2.60) * v, -2.795 + Math.sin(a) * 0.024 * open + Math.sin(a * 0.37 + v * 2) * 0.008 * v);
        }
        g.computeVertexNormals(); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w * 2.2, uv.getY(i) * 1.67);
        add(room, g, linen, { name: 'curtain' });
      }
      add(room, merge([xf(cyl(0.009, 0.009, 2.72, 12), { p: [2.195, 2.61, -2.795], r: [0, 0, Math.PI / 2] }), xf(sphere(0.018, 16, 12), { p: [0.83, 2.61, -2.795] }), xf(sphere(0.018, 16, 12), { p: [3.555, 2.61, -2.795] }), ...[0.9, 2.195, 3.49].map((x) => xf(cyl(0.006, 0.006, 0.2, 8), { p: [x, 2.61, -2.9], r: [Math.PI / 2, 0, 0] }))]), M.steel, { name: 'curtainRod' });
    }

    // moon shaft through the window
    const win = { x0: 1.2, x1: 3.2, y0: 0.95, y1: 1.9 };
    const dir = new THREE.Vector3(0.9 - 4.6, 0 - 5.4, 0.6 + 8.2).normalize();
    const len = 3.6;
    const sg = new THREE.BufferGeometry();
    const a = [win.x0, win.y0, -2.98], b = [win.x1, win.y0, -2.98], c = [win.x1, win.y1, -2.98], d2 = [win.x0, win.y1, -2.98];
    const far = (p) => [p[0] + dir.x * len, p[1] + dir.y * len, p[2] + dir.z * len];
    const quads = [[a, b], [b, c], [c, d2], [d2, a]];
    const P = [], U = [];
    // a few slabs through the volume so it reads from any side
    for (let k = 0; k < 5; k++) { const u = (k + 0.5) / 5; const p0 = [lerp(win.x0, win.x1, u), win.y0, -2.98], p1 = [lerp(win.x0, win.x1, u), win.y1, -2.98]; const q0 = far(p0), q1 = far(p1); P.push(...p0, ...p1, ...q1, ...p0, ...q1, ...q0); U.push(0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0); }
    for (let k = 0; k < 3; k++) { const v = (k + 0.5) / 3; const p0 = [win.x0, lerp(win.y0, win.y1, v), -2.98], p1 = [win.x1, lerp(win.y0, win.y1, v), -2.98]; const q0 = far(p0), q1 = far(p1); P.push(...p0, ...p1, ...q1, ...p0, ...q1, ...q0); U.push(0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0); }
    sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0.016 }, t: { value: 0 } },
      vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform float k, t; varying vec2 vUv; varying vec3 vW; void main(){ float a = (1. - vUv.x) * (1. - vUv.x) * smoothstep(0., .12, vUv.y) * smoothstep(1., .88, vUv.y) * smoothstep(0.0, 0.25, vW.y); a *= 0.8 + 0.2 * sin(vW.x * 9. + vW.z * 7. + t * 0.2); gl_FragColor = vec4(vec3(0.55, 0.68, 1.0) * a * k, 1.); }' });
    const shaft = new THREE.Mesh(sg, sm); shaft.renderOrder = 14; shaft.frustumCulled = false; room.add(shaft);
    ctx.parts.moonShaft = sm; ctx.tick((t) => { sm.uniforms.t.value = t; });
    ctx.envHide.push(shaft);

    // steam from the mug: six soft puffs rising in a loop
    if (ctx.anchors.mug) {
      const sg2 = group(room, { p: [ctx.anchors.mug.x, ctx.anchors.mug.y - 0.01, ctx.anchors.mug.z], name: 'steam' });
      const puffs = []; for (let i = 0; i < 6; i++) { const s = glow(sg2, 0xffffff, 0.05, [0, 0, 0], 0); s.material.blending = THREE.NormalBlending; puffs.push(s); }
      ctx.parts.steam = { puffs, k: 1 };
      ctx.tick((t) => { const K = ctx.parts.steam.k; puffs.forEach((s, i) => { const u = (t * 0.22 + i / 6) % 1; s.position.set(Math.sin(u * 5 + i * 2) * 0.015 * u * 3, u * 0.2, Math.cos(u * 4 + i) * 0.012 * u * 3); s.scale.setScalar(0.03 + u * 0.08); s.material.opacity = Math.sin(Math.PI * u) * 0.09 * K; }); });
      ctx.envHide.push(sg2);
    }
  }
}

function D_SHELF_X(A, u) { return A.x0 + (A.x1 - A.x0) * u; }

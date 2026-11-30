// zone_video.js — the edit bay / home cinema on the right wall: pull-down screen fed by a ceiling
// projector, an ON AIR box by the door, and a walnut console carrying one prop per kind of video.
import * as THREE from 'three';
import { rbox, cyl, sphere, add, group, boxUV, merge, xf, rng, glow, tube, lathe, loft, TAU, lerp, clamp } from './kit.js';
import { canvas, tex } from './tex.js';
import { FONT, BRAND } from './screens.js';
import { ITEMS } from './content.js';

const WALL_X = 3.6;
const W = (lx, y, lz) => [WALL_X - lz, y, lx]; // wall-local (along wall, up, out from wall) -> world
const HAND = '"Marker Felt", "Bradley Hand", "Segoe Print", "Comic Sans MS", cursive';

// one merged mesh per material: keeps the zone to a few dozen draw calls
function bucket(parent, { cast = true, recv = true } = {}) {
  const map = new Map();
  return {
    put(mat, geo, p, r, s) {
      if (!map.has(mat)) map.set(mat, []);
      map.get(mat).push(p || r || s !== undefined ? xf(geo, { p: p || [0, 0, 0], r: r || [0, 0, 0], s: s === undefined ? 1 : s }) : geo);
      return this;
    },
    // a view of this bucket that first carries geometry through a fixed transform (static sub-assemblies)
    sub(m) {
      const self = this;
      return { put(mat, geo, p, r, s) { const g = (p || r || s !== undefined ? xf(geo, { p: p || [0, 0, 0], r: r || [0, 0, 0], s: s === undefined ? 1 : s }) : geo.clone()); g.applyMatrix4(m); self.put(mat, g); return this; }, flush() {} };
    },
    flush() {
      const out = [];
      for (const [mat, list] of map) {
        const m = new THREE.Mesh(merge(list), mat);
        m.castShadow = cast; m.receiveShadow = recv; parent.add(m); out.push(m);
      }
      map.clear();
      return out;
    },
  };
}

// a cylinder between two points
const _up = new THREE.Vector3(0, 1, 0);
function strut(a, b, r, seg = 8, r2 = r) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const g = new THREE.CylinderGeometry(r2, r, d.length(), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(_up, d.clone().normalize()));
  const m = A.add(B).multiplyScalar(0.5);
  g.translate(m.x, m.y, m.z);
  return g;
}
const zcyl = (rt, rb, h, seg = 24) => new THREE.CylinderGeometry(rt, rb, h, seg).rotateX(Math.PI / 2); // axis along z
const xcyl = (rt, rb, h, seg = 24) => new THREE.CylinderGeometry(rt, rb, h, seg).rotateZ(Math.PI / 2); // axis along x

// additive volumes must not write into the AO pass (it re-draws every mesh with a normal material)
function noAO(mesh) {
  const own = mesh.material, full = { start: 0, count: Infinity };
  mesh.onBeforeRender = (r, s, c, geo, mat) => { if (mat !== own) geo.setDrawRange(0, 0); };
  mesh.onAfterRender = (r, s, c, geo) => { geo.setDrawRange(full.start, full.count); };
  mesh.userData.noAO = true;
  mesh.castShadow = false; mesh.receiveShadow = false;
  return mesh;
}

function wrapText(g, text, x, y, maxW, lh) {
  const words = text.split(' '); let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (g.measureText(t).width > maxW && line) { g.fillText(line, x, y); y += lh; line = w; } else line = t;
  }
  if (line) { g.fillText(line, x, y); y += lh; }
  return y;
}

export async function buildVideo(ctx) {
  const { M, room } = ctx;
  const R = rng(404);
  try { await Promise.race([Promise.all([document.fonts.load(`20px ${FONT.disp}`), document.fonts.load(`12px ${FONT.mono}`), document.fonts.load(`12px ${FONT.body}`)]), new Promise((r) => setTimeout(r, 1200))]); } catch (e) { /* fall back to system fonts */ }

  const zg = group(room, { p: [WALL_X, 0, 0], r: [0, -Math.PI / 2, 0], name: 'zoneVideo' }); // local: x along wall (= world z), z out into the room
  const red = new THREE.Color(BRAND.film);
  const redPaint = M.paint(0xd4303f, 0.45);
  const bodyGrey = M.paint(0x1b1c1f, 0.5, 0.3);
  const emit = (r, g, b, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r * k, g * k, b * k) });

  // =====================================================================================
  // 1. PROJECTOR SCREEN
  // =====================================================================================
  const SC = { cx: -0.1, w: 2.3, h: 2.3 * 9 / 16, y0: 1.0 };
  SC.cy = SC.y0 + SC.h / 2; SC.top = 2.4; SC.bot = 0.972; SC.fw = SC.w + 0.09;
  const scr = group(zg, { name: 'projectorScreen' });
  const sag = (x, y) => { // the fabric is never dead flat: a slow ripple, and the free corners curl forward
    const d = clamp((SC.top - y) / (SC.top - SC.bot));
    return 0.052 + d * (0.0045 * Math.sin(x * 2.3 + 0.7) + 0.0028 * Math.sin(x * 5.3 + 2.0)) + d * d * 0.011 * Math.pow(Math.abs(x - SC.cx) / (SC.fw / 2), 3);
  };
  const sheet = (w, h, cx, cy, off, sx = 28, sy = 14) => {
    const g = new THREE.PlaneGeometry(w, h, sx, sy); g.translate(cx, cy, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, sag(p.getX(i), p.getY(i)) + off);
    g.computeVertexNormals(); return g;
  };
  let reel = null;
  {
    // black-backed fabric with masking borders, image area in front of it
    add(scr, sheet(SC.fw, SC.top - SC.bot, SC.cx, (SC.top + SC.bot) / 2, 0), new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.96, side: THREE.DoubleSide }), { name: 'screenFabric' });
    const fb = ctx.screens.add('reel', 960, 540, (g, t, w, h) => {
      g.fillStyle = '#0a0a0c'; g.fillRect(0, 0, w, h);
      const gr = g.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w * 0.6); gr.addColorStop(0, '#26161a'); gr.addColorStop(1, '#070708');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      // film leader sweep
      const a = (t * 1.2) % TAU;
      g.strokeStyle = 'rgba(240,237,230,0.14)'; g.lineWidth = 3;
      g.beginPath(); g.arc(w / 2, h / 2, 190, 0, TAU); g.stroke(); g.beginPath(); g.arc(w / 2, h / 2, 150, 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(w / 2 - 230, h / 2); g.lineTo(w / 2 + 230, h / 2); g.moveTo(w / 2, h / 2 - 230); g.lineTo(w / 2, h / 2 + 230); g.stroke();
      g.fillStyle = 'rgba(255,59,78,0.16)'; g.beginPath(); g.moveTo(w / 2, h / 2); g.arc(w / 2, h / 2, 190, -Math.PI / 2, -Math.PI / 2 + a); g.closePath(); g.fill();
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = BRAND.film; g.font = `18px ${FONT.mono}`; g.fillText('●  N O W   S H O W I N G', w / 2, h / 2 - 96);
      g.fillStyle = BRAND.white; g.font = `150px ${FONT.disp}`; g.fillText('THE CRAFT', w / 2, h / 2 + 8);
      g.fillStyle = '#9aa0ab'; g.font = `16px ${FONT.mono}`; g.fillText('KARAN KOTHARI — PRODUCTION · SELECT TO PLAY', w / 2, h / 2 + 104);
      g.fillStyle = BRAND.film; g.fillRect(0, h - 8, w * ((t * 0.08) % 1), 8);
    }, { fps: 6, gain: 1.1 });
    const image = add(scr, sheet(SC.w, SC.h, SC.cx, SC.cy, 0.0016), fb.mat, { cast: false, recv: false, name: 'screenImage' });
    reel = { mesh: image, fallback: fb, video: null, playing: false };
    // the film itself
    try {
      const v = document.createElement('video');
      v.src = './public/website-intro.mp4'; v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
      v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
      const vt = new THREE.VideoTexture(v); vt.colorSpace = THREE.SRGBColorSpace; vt.anisotropy = 8;
      const vm = new THREE.MeshBasicMaterial({ map: vt, color: new THREE.Color(1.1, 1.1, 1.1) });
      const go = () => { const p = v.play(); if (p && p.catch) p.catch(() => {}); };
      v.addEventListener('playing', () => { if (!reel.playing) { reel.playing = true; image.material = vm; fb.on = false; } });
      v.addEventListener('error', () => { reel.playing = false; image.material = fb.mat; fb.on = true; });
      v.addEventListener('ended', () => { if (reel.hold || !v.loop) return; try { v.currentTime = 0; } catch (e) { /* */ } go(); }); // reel.js takes over when it is present
      window.addEventListener('pointerdown', () => { if (v.paused && !reel.hold) go(); });
      try { go(); } catch (e) { /* stays on the title card */ }
      reel.video = v; reel.videoMat = vm;
    } catch (e) { /* stays on the title card */ }
    ctx.parts.reel = reel;

    const B = bucket(scr);
    // housing tube, end caps, wall brackets
    B.put(M.alu, xcyl(0.046, 0.046, 2.52, 28), [SC.cx, 2.444, 0.062]);
    B.put(M.alu, rbox(2.5, 0.012, 0.03, 0.003, 1), [SC.cx, 2.398, 0.056]);
    for (const s of [-1, 1]) {
      B.put(M.black, xcyl(0.05, 0.05, 0.024, 28), [SC.cx + s * 1.27, 2.444, 0.062]);
      B.put(M.black, xcyl(0.012, 0.012, 0.012, 12), [SC.cx + s * 1.285, 2.444, 0.062]);
      const bx = SC.cx + s * 0.92;
      B.put(M.steel, rbox(0.045, 0.13, 0.006, 0.002, 1), [bx, 2.47, 0.004]);
      B.put(M.steel, rbox(0.045, 0.006, 0.075, 0.002, 1), [bx, 2.497, 0.04]);
      B.put(M.steel, rbox(0.045, 0.05, 0.006, 0.002, 1), [bx, 2.475, 0.078]);
      for (const sy of [2.43, 2.51]) B.put(M.chrome, zcyl(0.006, 0.006, 0.004, 10), [bx, sy, 0.008]);
    }
    // weighted bottom bar, pull cord and tab
    B.put(M.black, rbox(SC.fw + 0.02, 0.03, 0.022, 0.008, 2), [SC.cx, 0.958, sag(SC.cx, SC.bot) + 0.001]);
    for (const s of [-1, 1]) B.put(M.alu, xcyl(0.016, 0.016, 0.012, 14), [SC.cx + s * (SC.fw / 2 + 0.014), 0.958, sag(SC.cx, SC.bot) + 0.001]);
    const pcx = SC.cx - 0.52; // pull cord hangs between the props, not over one
    B.put(M.whiteMatte, tube([[pcx, 0.944, 0.056], [pcx + 0.002, 0.9, 0.058], [pcx - 0.002, 0.865, 0.06]], 0.0016, 5, 10));
    B.put(M.oak, lathe([[0.0005, 0], [0.008, 0.005], [0.0085, 0.022], [0.004, 0.03], [0.0005, 0.032]], 12, true, 3), [pcx - 0.002, 0.835, 0.06]);
    B.flush();
    ctx.hit(scr, { id: 'item:v-reel', label: ITEMS['v-reel'].title, cursor: 'pointer' });
    ctx.spot('v-reel', W(SC.cx, SC.cy + 0.25, 0.2), { cam: [1.15, 1.62, -0.1], look: W(SC.cx, SC.cy, 0) });
  }

  // screen bounce
  const bounce = new THREE.RectAreaLight(new THREE.Color(0.8, 0.87, 1.0), 3.0, SC.w, SC.h);
  bounce.position.set(SC.cx, SC.cy, 0.1); bounce.rotation.y = Math.PI; zg.add(bounce);
  ctx.lights.screenBounce = bounce;

  // =====================================================================================
  // 2. CEILING PROJECTOR + LIGHT CONE
  // =====================================================================================
  const PJ = { x: 0.9, y: 2.5, z: 0.05 };
  const target = new THREE.Vector3(...W(SC.cx, SC.cy, 0.054));
  const pj = group(room, { p: [PJ.x, 0, PJ.z], name: 'projector' });
  let coneMat, lensMat, lensGlow;
  {
    const B = bucket(pj);
    // plate bolted under the beam, pole, swivel
    B.put(M.steel, rbox(0.16, 0.008, 0.11, 0.003, 1), [0, 2.696, 0]);
    for (const sx of [-0.06, 0.06]) for (const sz of [-0.035, 0.035]) B.put(M.chrome, cyl(0.007, 0.007, 0.006, 6), [sx, 2.69, sz]);
    B.put(M.steel, cyl(0.016, 0.016, 0.1, 14), [0, 2.645, 0]);
    B.put(M.steel, cyl(0.024, 0.024, 0.03, 14), [0, 2.6, 0]);
    B.put(M.steel, sphere(0.022, 14, 10), [0, 2.582, 0]);
    // signal + power cables climb the pole to the beam and run off toward the wall
    B.put(M.rubber, tube([[-0.19, 2.5, 0.05], [-0.25, 2.54, 0.04], [-0.2, 2.63, 0.03], [-0.05, 2.672, 0.022], [0.0, 2.69, 0.058]], 0.0045, 6, 30));
    B.put(M.rubber, tube([[-0.19, 2.49, -0.04], [-0.27, 2.52, -0.03], [-0.22, 2.62, -0.02], [-0.06, 2.668, -0.02], [0.0, 2.692, -0.058]], 0.0035, 6, 30));
    B.put(M.rubber, tube([[0.0, 2.69, 0.058], [0.3, 2.694, 0.064], [1.2, 2.693, 0.066], [2.2, 2.694, 0.064], [2.69, 2.693, 0.066]], 0.0045, 5, 24));
    for (const kx of [0.5, 1.4, 2.3]) B.put(M.steel, rbox(0.012, 0.012, 0.022, 0.003, 1), [kx, 2.694, 0.064]);

    // the body hangs inverted and tilts down at the screen
    const dir = target.clone().sub(new THREE.Vector3(PJ.x, PJ.y, PJ.z));
    const body = group(pj, { p: [0, PJ.y, 0] });
    body.rotation.order = 'YZX';
    body.rotation.y = Math.atan2(-dir.z, dir.x); body.rotation.z = Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
    { // hang it so the bracket hub sits exactly under the swivel ball
      const hub = new THREE.Vector3(0, 0.082, 0).applyEuler(body.rotation);
      body.position.set(-hub.x, 2.582 - hub.y, -hub.z);
    }
    body.updateMatrix();
    const P = B.sub(body.matrix);
    const shell = M.paint(0xd8d5cd, 0.5), dark = M.paint(0x16171a, 0.55);
    P.put(shell, rbox(0.36, 0.105, 0.29, 0.022, 4), [0, 0, 0]);
    P.put(dark, rbox(0.012, 0.085, 0.262, 0.004, 1), [0.176, 0, 0]);       // front fascia
    P.put(dark, rbox(0.012, 0.07, 0.24, 0.004, 1), [-0.177, 0, 0]);         // rear I/O panel
    P.put(shell, rbox(0.3, 0.006, 0.23, 0.003, 1), [0, 0.055, 0]);          // (top when installed) base plate
    // spider bracket up to the swivel
    for (const [sx, sz] of [[-0.12, -0.09], [-0.12, 0.09], [0.12, -0.09], [0.12, 0.09]]) {
      P.put(M.steel, strut([sx, 0.058, sz], [0, 0.074, 0], 0.006, 6));
      P.put(M.chrome, cyl(0.008, 0.008, 0.008, 8), [sx, 0.06, sz]);
    }
    P.put(M.steel, cyl(0.03, 0.03, 0.012, 16), [0, 0.076, 0]);
    // side vents: slatted grilles
    for (const sz of [-1, 1]) for (let i = 0; i < 11; i++) P.put(dark, rbox(0.012, 0.062, 0.004, 0.001, 1), [-0.13 + i * 0.019, -0.002, sz * 0.1455], [0, sz * 0.5, 0]);
    // lens offset to one side, barrel with zoom + focus rings
    const lz = -0.075;
    P.put(dark, xcyl(0.058, 0.058, 0.014, 32), [0.184, 0.002, lz]);
    P.put(M.steel, xcyl(0.047, 0.05, 0.05, 32), [0.208, 0.002, lz]);
    P.put(M.rubber, xcyl(0.052, 0.052, 0.018, 32), [0.2, 0.002, lz]);
    P.put(M.alu, xcyl(0.0485, 0.0485, 0.004, 32), [0.232, 0.002, lz]);
    for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; P.put(M.rubber, rbox(0.016, 0.004, 0.005, 0.001, 1), [0.2, 0.002 + Math.cos(a) * 0.053, lz + Math.sin(a) * 0.053], [a, 0, 0]); }
    // IR window, focus dial, feet, ports
    P.put(M.blackGloss, rbox(0.004, 0.022, 0.04, 0.002, 1), [0.183, 0.012, 0.07]);
    P.put(dark, cyl(0.022, 0.022, 0.008, 20), [0.1, -0.056, -0.075]);
    for (const [fx, fz] of [[0.14, 0.1], [0.14, -0.1], [-0.14, 0]]) P.put(M.rubber, cyl(0.012, 0.014, 0.01, 12), [fx, -0.057, fz]);
    for (let i = 0; i < 4; i++) P.put(M.steel, rbox(0.006, 0.012, 0.022, 0.001, 1), [-0.184, 0.012, -0.08 + i * 0.045]);
    P.put(M.steel, rbox(0.006, 0.02, 0.03, 0.001, 1), [-0.184, -0.018, 0.07]);
    B.flush();
    // logo strip (own mark)
    {
      const [c, g] = canvas(256, 48); g.fillStyle = '#d8d5cd'; g.fillRect(0, 0, 256, 48);
      g.fillStyle = '#2a2b2e'; g.font = `bold 26px ${FONT.body}`; g.textBaseline = 'middle'; g.fillText('KURU', 10, 25); g.fillStyle = BRAND.film; g.fillText('·', 86, 23); g.fillStyle = '#6b6d72'; g.font = `15px ${FONT.mono}`; g.fillText('LUMEN 4K', 102, 26);
      add(body, new THREE.PlaneGeometry(0.12, 0.022), new THREE.MeshStandardMaterial({ map: tex(c, { wrap: false }), roughness: 0.5 }), { p: [0.02, -0.02, 0.1455], cast: false });
    }
    lensMat = emit(0.85, 0.92, 1.0, 3.2);
    add(body, new THREE.CircleGeometry(0.036, 28).rotateY(Math.PI / 2), lensMat, { p: [0.2345, 0.002, lz], cast: false, recv: false, name: 'lens' });
    add(body, new THREE.CircleGeometry(0.044, 28).rotateY(Math.PI / 2), M.glass, { p: [0.236, 0.002, lz], cast: false, recv: false, order: 6 });
    lensGlow = glow(body, 0xcfe0ff, 0.34, [0.25, 0.002, lz], 0.55);
    ctx.parts.projectorLed = glow(body, 0x40ff70, 0.022, [0.186, -0.03, 0.09], 0.9);

    // the throw: a soft additive frustum from the lens to the four corners of the image
    body.updateWorldMatrix(true, false);
    const lensW = new THREE.Vector3(0.24, 0.002, lz).applyMatrix4(body.matrixWorld);
    const corners = [[SC.cx - SC.w / 2, SC.y0], [SC.cx + SC.w / 2, SC.y0], [SC.cx + SC.w / 2, SC.y0 + SC.h], [SC.cx - SC.w / 2, SC.y0 + SC.h]].map(([lx, y]) => new THREE.Vector3(...W(lx, y, sag(lx, y) + 0.004)));
    const cen = corners.reduce((a, c) => a.add(c), new THREE.Vector3()).multiplyScalar(0.25);
    const near = corners.map((c) => lensW.clone().lerp(c, 0.012));
    const pos = [], uv = [], wgt = [];
    const N = 12;
    const face = (a0, a1, b0, b1, w) => { // a = lens end, b = screen end
      const base = pos.length / 3;
      for (let i = 0; i <= N; i++) for (let j = 0; j <= 1; j++) {
        const u = i / N, p = (j ? a1 : a0).clone().lerp(j ? b1 : b0, u);
        pos.push(p.x, p.y, p.z); uv.push(u, j); wgt.push(w);
      }
      for (let i = 0; i < N; i++) { const a = base + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    };
    const idx = [];
    for (let k = 0; k < 4; k++) face(near[k], near[(k + 1) % 4], corners[k], corners[(k + 1) % 4], 1);
    face(near[0], near[2], corners[0], corners[2], 0.7); face(near[1], near[3], corners[1], corners[3], 0.7);          // diagonals give it body
    const mid = (a, b) => a.clone().add(b).multiplyScalar(0.5);
    face(mid(near[0], near[3]), mid(near[1], near[2]), mid(corners[0], corners[3]), mid(corners[1], corners[2]), 0.7); // and a horizontal sheet
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    cg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    cg.setAttribute('wgt', new THREE.Float32BufferAttribute(wgt, 1));
    cg.setIndex(idx);
    cg.computeVertexNormals();
    coneMat = new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 }, k: { value: 1 }, strength: { value: 0.28 }, tint: { value: new THREE.Color(0.78, 0.86, 1.0) } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      vertexShader: `attribute float wgt; varying vec2 vUv; varying vec3 vW; varying vec3 vN; varying float vWgt;
        void main(){ vUv = uv; vWgt = wgt; vN = normal; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float t, k, strength; uniform vec3 tint; varying vec2 vUv; varying vec3 vW; varying vec3 vN; varying float vWgt;
        float h3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
        float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
        void main(){
          float along = mix(1.0, 0.22, smoothstep(0., 1., vUv.x)) * smoothstep(0., .03, vUv.x) * (1. - smoothstep(.93, 1., vUv.x) * .6);
          float edge = pow(max(sin(vUv.y * 3.14159), 0.), .7);
          vec3 q = vW * vec3(2.2, 3.4, 2.2) + vec3(t * .05, -t * .035, t * .04);
          float dust = .55 + .9 * vn(q) * vn(q * 2.7 + 4.);
          float motes = smoothstep(.82, .98, vn(vW * 34. + vec3(0., -t * .12, t * .05))) * .9;
          // a sheet seen edge-on is a hard line, seen face-on it is the thick of the beam: weight by facing
          vec3 vd = vW - cameraPosition; float facing = abs(dot(normalize(vN + 1e-5), vd / max(length(vd), 1e-4)));
          float body = smoothstep(.08, .75, facing);
          gl_FragColor = vec4(tint * strength * vWgt * k * along * edge * body * (dust + motes), 1.);
        }`,
    });
    const cone = noAO(new THREE.Mesh(cg, coneMat));
    cone.frustumCulled = false; cone.renderOrder = 15; cone.name = 'projectorCone';
    room.add(cone);
    ctx.parts.projector = { cone, lens: lensMat, glow: lensGlow, body, on: true };
  }

  // =====================================================================================
  // 3. ON AIR LIGHTBOX (beside the door) + THE REVIEWS UNDER IT
  // =====================================================================================
  {
    const sx = 1.33, sy = 2.27;
    const sg = group(zg, { p: [sx, sy, 0], name: 'onAir' });
    const B = bucket(sg);
    B.put(M.blackMatte, rbox(0.4, 0.16, 0.07, 0.012, 3), [0, 0, 0.035]);
    B.put(M.steel, rbox(0.37, 0.13, 0.004, 0.006, 1), [0, 0, 0.0715]);
    for (const s of [-1, 1]) for (const t of [-1, 1]) B.put(M.chrome, zcyl(0.005, 0.005, 0.004, 8), [s * 0.185, t * 0.065, 0.073]);
    // conduit dropping in from above
    B.put(M.steel, cyl(0.008, 0.008, 0.54, 10), [0.15, 0.35, 0.012]);
    B.put(M.steel, rbox(0.03, 0.02, 0.02, 0.004, 1), [0.15, 0.09, 0.012]);
    B.put(M.steel, rbox(0.035, 0.012, 0.018, 0.003, 1), [0.15, 0.42, 0.012]);
    B.flush();
    const [c, g] = canvas(512, 176);
    const gr = g.createLinearGradient(0, 0, 0, 176); gr.addColorStop(0, '#f02a3e'); gr.addColorStop(0.5, '#e01228'); gr.addColorStop(1, '#b30a1e');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 176);
    g.fillStyle = 'rgba(255,255,255,0.08)'; for (let i = 0; i < 44; i++) g.fillRect(0, i * 4, 512, 1);
    g.strokeStyle = 'rgba(255,240,235,0.9)'; g.lineWidth = 5; g.strokeRect(14, 14, 484, 148);
    g.fillStyle = '#fff4ee'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `132px ${FONT.disp}`;
    g.fillText('ON  AIR', 256, 96);
    const mat = new THREE.MeshBasicMaterial({ map: tex(c, { wrap: false }), color: new THREE.Color(1.35, 1.35, 1.35) });
    add(sg, new THREE.PlaneGeometry(0.352, 0.118), mat, { p: [0, 0, 0.074], cast: false, recv: false });
    const light = new THREE.PointLight(red.clone(), 1.5, 3.2, 1.8); light.position.set(0, -0.02, 0.26); sg.add(light);
    ctx.lights.rec = { light, mat, on: true, base: 1.5 };
    ctx.hit(sg, { id: 'egg:onair', label: 'On air', cursor: 'pointer' });
  }
  {
    // three small framed five-star notes
    const Q = (ITEMS['v-love'] && ITEMS['v-love'].quotes) || [];
    const picks = ['Karan just gets it.', 'Karan Kothari delivered big time.', 'Life. Saver.'];
    const fg = group(zg, { name: 'reviews' });
    const B = bucket(fg);
    const frameMat = [M.oak, M.black, M.oak];
    const gl = [];
    Q.slice(0, 3).forEach((q, i) => {
      const text = q[0].includes(picks[i]) ? picks[i] : q[0].split('. ')[0] + '.';
      const fy = 1.97 - i * 0.265, fx = 1.3 + [0.012, -0.016, 0.008][i], rot = [0.012, -0.018, 0.01][i];
      const w = 0.3, h = 0.21, bw = 0.016;
      for (const s of [-1, 1]) {
        B.put(frameMat[i], rbox(w, bw, 0.02, 0.004, 1), [fx, fy + s * (h / 2 - bw / 2), 0.012], [0, 0, rot]);
        B.put(frameMat[i], rbox(bw, h - bw * 2, 0.02, 0.004, 1), [fx + s * (w / 2 - bw / 2) * Math.cos(rot), fy + s * (w / 2 - bw / 2) * Math.sin(rot), 0.012], [0, 0, rot]);
      }
      const [c, g] = canvas(512, 344);
      g.fillStyle = '#efe8d8'; g.fillRect(0, 0, 512, 344);
      g.fillStyle = 'rgba(120,100,70,0.05)'; for (let k = 0; k < 500; k++) g.fillRect((k * 197) % 512, (k * 89) % 344, 2, 1);
      g.strokeStyle = '#cfc5ae'; g.lineWidth = 2; g.strokeRect(22, 22, 468, 300);
      g.fillStyle = BRAND.film; g.font = '40px serif'; g.textAlign = 'center'; g.fillText('★ ★ ★ ★ ★', 256, 84);
      g.fillStyle = '#1b1a18'; g.font = `italic 600 38px ${FONT.body}`;
      const y = wrapText(g, `“${text}”`, 256, 150, 410, 46);
      g.fillStyle = '#1b1a18'; g.font = `600 20px ${FONT.body}`; g.fillText(q[1], 256, Math.max(y + 14, 256));
      g.fillStyle = '#7a7466'; g.font = `15px ${FONT.mono}`; g.fillText(q[2].toUpperCase(), 256, Math.max(y + 40, 284));
      add(fg, new THREE.PlaneGeometry(w - bw * 1.6, h - bw * 1.6), new THREE.MeshStandardMaterial({ map: tex(c, { wrap: false }), roughness: 0.9 }), { p: [fx, fy, 0.012], r: [0, 0, rot], cast: false });
      gl.push(xf(new THREE.PlaneGeometry(w - bw * 1.6, h - bw * 1.6), { p: [fx, fy, 0.019], r: [0, 0, rot] }));
    });
    B.flush();
    if (gl.length) { const gm = M.glass.clone(); gm.opacity = 0.1; add(fg, merge(gl), gm, { cast: false, recv: false, order: 6 }); }
    ctx.hit(fg, { id: 'item:v-love', label: ITEMS['v-love'].title, cursor: 'pointer' });
    ctx.spot('v-love', W(1.3, 2.1, 0.12), { cam: [2.5, 1.72, 0.92], look: W(1.3, 1.72, 0) });
  }

  // =====================================================================================
  // 4. MEDIA CONSOLE
  // =====================================================================================
  const CX = -0.1, TOP = 0.5;
  {
    const cg = group(zg, { name: 'console' });
    const B = bucket(cg);
    const wd = (g) => boxUV(g, 1.1);
    B.put(M.walnut, wd(xf(rbox(2.4, 0.03, 0.44, 0.008, 2), { p: [CX, TOP - 0.015, 0.235] })));
    B.put(M.walnut, wd(xf(rbox(2.36, 0.025, 0.4, 0.006, 2), { p: [CX, 0.1425, 0.23] })));
    for (const s of [-1, 1]) B.put(M.walnut, wd(xf(rbox(0.025, 0.33, 0.4, 0.006, 2), { p: [CX + s * 1.1875, 0.3125, 0.23] })));
    for (const s of [-1, 1]) B.put(M.walnut, wd(xf(rbox(0.022, 0.318, 0.38, 0.004, 1), { p: [CX + s * 0.4, 0.3125, 0.225] })));
    B.put(M.blackMatte, rbox(2.35, 0.32, 0.008, 0.002, 1), [CX, 0.3125, 0.036]);
    // steel sled legs
    for (const s of [-1, 1]) {
      const lx = CX + s * 0.98;
      B.put(M.steel, rbox(0.03, 0.118, 0.03, 0.005, 1), [lx, 0.071, 0.07]);
      B.put(M.steel, rbox(0.03, 0.118, 0.03, 0.005, 1), [lx, 0.071, 0.4]);
      B.put(M.steel, rbox(0.03, 0.02, 0.36, 0.005, 1), [lx, 0.012, 0.235]);
    }
    B.put(M.steel, rbox(1.93, 0.02, 0.02, 0.004, 1), [CX, 0.115, 0.07]);
    // right bay: tambour door of thin slats, brass pull
    const rb0 = CX + 0.4 + 0.011, rb1 = CX + 1.175, nS = 38;
    for (let i = 0; i < nS; i++) B.put(M.walnut, rbox((rb1 - rb0) / nS - 0.0022, 0.305, 0.011, 0.0045, 2), [rb0 + (i + 0.5) * (rb1 - rb0) / nS, 0.3125, 0.424]);
    B.put(M.brass, rbox(0.012, 0.09, 0.014, 0.004, 1), [rb0 + 0.05, 0.3125, 0.436]);
    // centre bay: receiver with a player on top
    const rcx = CX - 0.02, rcy = 0.155 + 0.065;
    B.put(M.black, rbox(0.43, 0.13, 0.3, 0.008, 2), [rcx, rcy, 0.22]);
    B.put(M.alu, zcyl(0.03, 0.03, 0.024, 32), [rcx + 0.15, rcy, 0.378]);
    B.put(M.black, zcyl(0.0315, 0.0315, 0.01, 32), [rcx + 0.15, rcy, 0.372]);
    for (let i = 0; i < 4; i++) B.put(M.alu, zcyl(0.008, 0.008, 0.012, 14), [rcx - 0.17 + i * 0.035, rcy - 0.035, 0.374]);
    B.put(M.alu, zcyl(0.006, 0.006, 0.006, 12), [rcx - 0.19, rcy + 0.03, 0.372]);
    for (const fx of [-0.18, 0.18]) for (const fz of [0.1, 0.34]) B.put(M.rubber, cyl(0.014, 0.014, 0.008, 12), [rcx + fx, 0.159, fz]);
    B.put(M.paint(0x24262b, 0.4, 0.5), rbox(0.36, 0.036, 0.25, 0.006, 2), [rcx - 0.02, rcy + 0.065 + 0.022, 0.215]);
    B.put(M.blackGloss, rbox(0.14, 0.006, 0.002, 0.001, 1), [rcx - 0.06, rcy + 0.065 + 0.024, 0.341]);
    // left bay: a camera lens on its cap, beside the tapes
    const lb = CX - 1.175;
    B.put(M.black, lathe([[0.0005, 0], [0.04, 0], [0.042, 0.006], [0.042, 0.03], [0.038, 0.036], [0.038, 0.07], [0.041, 0.076], [0.041, 0.1], [0.036, 0.104], [0.0005, 0.104]], 28), [lb + 0.69, 0.155, 0.24]);
    B.put(redPaint, cyl(0.0425, 0.0425, 0.004, 28), [lb + 0.69, 0.155 + 0.034, 0.24]);
    B.put(M.rubber, cyl(0.0432, 0.0432, 0.026, 28), [lb + 0.69, 0.155 + 0.055, 0.24]);
    B.flush();
    // receiver display
    const disp = ctx.screens.add('avr', 256, 48, (g, t, w, h) => {
      g.fillStyle = '#030405'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffb04a'; g.font = `bold 17px ${FONT.mono}`; g.textBaseline = 'middle'; g.textAlign = 'left';
      g.fillText('PROJ · HDMI 2', 8, 25); g.textAlign = 'right'; g.fillText(`-${24 + (Math.floor(t / 7) % 2)} dB`, w - 8, 25);
    }, { fps: 0.5, gain: 1.5 });
    add(cg, new THREE.PlaneGeometry(0.17, 0.032), disp.mat, { p: [rcx - 0.08, rcy + 0.022, 0.3712], cast: false, recv: false });
    glow(cg, 0x4aa8ff, 0.016, [rcx + 0.13, rcy + 0.089, 0.343], 0.9);
    // tapes: instanced spines with paper labels
    const N = 24, tape = rbox(1, 1, 1, 0.06, 1);
    const im = new THREE.InstancedMesh(tape, new THREE.MeshStandardMaterial({ roughness: 0.55 }), N);
    const lm = new THREE.InstancedMesh(rbox(1, 1, 1, 0.02, 1), new THREE.MeshStandardMaterial({ roughness: 0.95 }), N);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), po = new THREE.Vector3(), col = new THREE.Color();
    const pal = [0x14151a, 0x1e2027, 0x2a2420, 0x16202a, 0x3a1418, 0x0f1012, 0xd4303f, 0x22262c, 0xc9b98f];
    let x = lb + 0.04;
    for (let i = 0; i < N; i++) {
      const w = R.range(0.021, 0.03), h = R.range(0.186, 0.205), d = R.range(0.1, 0.125);
      const lean = i >= N - 3 ? -0.16 - (i - (N - 3)) * 0.035 : R.range(-0.012, 0.012);
      const lx = x + w / 2 + (i >= N - 3 ? 0.02 + (i - (N - 3)) * 0.012 : 0);
      e.set(0, 0, lean); q.setFromEuler(e);
      po.set(lx, 0.155 + h / 2, 0.3 + R.range(-0.012, 0.01)); sc.set(w, h, d);
      m4.compose(po, q, sc); im.setMatrixAt(i, m4); im.setColorAt(i, col.set(R.pick(pal)));
      po.set(lx + Math.sin(-lean) * 0.01, 0.155 + h * R.range(0.45, 0.62), po.z + d / 2 + 0.0006); sc.set(w * 0.72, h * R.range(0.28, 0.42), 0.002);
      m4.compose(po, q, sc); lm.setMatrixAt(i, m4); lm.setColorAt(i, col.set(R() < 0.25 ? 0xff7a86 : 0xe8e0cc));
      x += w + 0.0012;
    }
    im.castShadow = im.receiveShadow = true; lm.castShadow = false; lm.receiveShadow = true;
    cg.add(im, lm);
  }

  // every prop on the console top lives in its own group: local origin on the walnut
  const prop = (lx, lz, yaw, name) => group(zg, { p: [lx, TOP, lz], r: [0, yaw, 0], name });
  const register = (g, id, lx, lz, h, camLx = lx) => {
    ctx.hit(g, { id: `item:${id}`, label: ITEMS[id].title, cursor: 'pointer' });
    ctx.spot(id, W(lx, TOP + h + 0.07, lz), { cam: W(camLx, 0.86, lz + 0.78), look: W(lx, TOP + h * 0.5, lz) });
  };

  // ---------- letter board: THE CRAFT ----------
  {
    const g0 = prop(-1.12, 0.095, 0.14, 'letterBoard');
    const tilt = group(g0, { r: [-0.15, 0, 0] });
    const w = 0.32, h = 0.44, bw = 0.022;
    const B = bucket(tilt);
    for (const s of [-1, 1]) {
      B.put(M.oak, rbox(w, bw, 0.026, 0.005, 2), [0, h / 2 + s * (h / 2 - bw / 2), 0]);
      B.put(M.oak, rbox(bw, h - bw * 2, 0.026, 0.005, 2), [s * (w / 2 - bw / 2), h / 2, 0]);
    }
    B.put(M.blackMatte, rbox(w - 0.01, h - 0.01, 0.008, 0.002, 1), [0, h / 2, -0.008]);
    B.flush();
    const [c, g] = canvas(512, 736);
    g.fillStyle = '#131314'; g.fillRect(0, 0, 512, 736);
    for (let y = 0; y < 736; y += 16) { g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, y, 512, 3); g.fillStyle = 'rgba(255,255,255,0.035)'; g.fillRect(0, y + 3, 512, 2); }
    g.fillStyle = '#f2efe8'; g.textBaseline = 'alphabetic';
    const snap = (y) => Math.round(y / 16) * 16 - 2; // letters sit in the grooves
    g.font = `110px ${FONT.disp}`; g.textAlign = 'center'; g.fillText('THE CRAFT', 256, snap(132));
    g.fillStyle = BRAND.film; g.fillRect(96, 160, 320, 5);
    const list = ITEMS['v-reel'].list || [];
    g.textAlign = 'left';
    list.forEach((s, i) => {
      const y = snap(250 + i * 78);
      g.fillStyle = BRAND.film; g.font = `46px ${FONT.disp}`; g.fillText(String(i + 1).padStart(2, '0'), 44, y);
      g.fillStyle = '#f2efe8'; g.font = `38px ${FONT.disp}`; g.fillText(s.toUpperCase().replace(' & ', ' + '), 112, y, 372);
    });
    g.fillStyle = '#8d8a82'; g.font = `19px ${FONT.mono}`; g.textAlign = 'center'; g.fillText('STORY FIRST · BUILT TO STOP THE SCROLL', 256, 706);
    add(tilt, new THREE.PlaneGeometry(w - bw * 1.7, h - bw * 1.7), new THREE.MeshStandardMaterial({ map: tex(c, { wrap: false }), roughness: 1.0 }), { p: [0, h / 2, -0.0035], cast: false });
  }

  // ---------- film cans ----------
  {
    const g0 = prop(-0.79, 0.25, 0.3, 'filmCans');
    const can = lathe([[0.0005, 0], [0.097, 0], [0.1, 0.003], [0.1, 0.012], [0.1015, 0.013], [0.1015, 0.029], [0.098, 0.032], [0.09, 0.032], [0.088, 0.0295], [0.0005, 0.0295]], 40);
    const B = bucket(g0);
    const offs = [[0, 0, 0], [0.012, 0.6, -0.008], [-0.01, 1.7, 0.01]];
    offs.forEach(([ox, ry, oz], i) => B.put(i === 1 ? M.paint(0x30343a, 0.4, 0.9) : M.alu, can, [ox, i * 0.0325, oz], [0, ry, 0]));
    B.put(M.paint(0xe8e0cc, 0.95), rbox(0.05, 0.02, 0.001, 0.0005, 1), [0.012, 0.0325 + 0.021, 0.094], [0, 0.12, 0]);
    B.put(redPaint, rbox(0.03, 0.02, 0.001, 0.0005, 1), [-0.045, 0.021, 0.0905], [0, -0.46, 0]);
    B.flush();
    const [c, g] = canvas(256, 256);
    g.fillStyle = '#e7dfcb'; g.beginPath(); g.arc(128, 128, 126, 0, TAU); g.fill();
    g.strokeStyle = '#1b1a18'; g.lineWidth = 3; g.beginPath(); g.arc(128, 128, 112, 0, TAU); g.stroke();
    g.fillStyle = '#1b1a18'; g.textAlign = 'center'; g.font = `34px ${FONT.disp}`; g.fillText('KURU CREATES', 128, 94, 170);
    g.fillStyle = BRAND.film; g.fillRect(40, 108, 176, 4);
    g.fillStyle = '#1b1a18'; g.font = `28px ${HAND}`; g.fillText('Reel 03 · master', 128, 150, 200); g.font = `20px ${HAND}`; g.fillText('do not tape over!!', 128, 184, 180);
    g.font = `13px ${FONT.mono}`; g.fillText('35MM · 24 FPS · COLOUR', 128, 216);
    add(g0, new THREE.CircleGeometry(0.066, 36).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex(c, { wrap: false }), roughness: 0.9 }), { p: [-0.01, 0.0325 * 2 + 0.0298, 0.01], r: [0, 0.4, 0], cast: false });
  }

  // ---------- v-edits: clapperboard ----------
  {
    const lx = -0.45, lz = 0.22;
    const g0 = prop(lx, lz, 0.2, 'clapperboard');
    const tilt = group(g0, { r: [-0.16, 0, 0] });
    const B = bucket(tilt);
    B.put(M.black, rbox(0.28, 0.2, 0.012, 0.004, 2), [0, 0.102, 0]);
    // hinge plates + pin
    B.put(M.brass, rbox(0.034, 0.05, 0.003, 0.001, 1), [-0.118, 0.215, 0.0086]);
    B.put(M.brass, zcyl(0.007, 0.007, 0.022, 12), [-0.14, 0.236, 0]);
    for (const [sx, sy] of [[-0.127, 0.2], [-0.109, 0.2], [-0.118, 0.228]]) B.put(M.chrome, zcyl(0.0028, 0.0028, 0.002, 8), [sx, sy, 0.0105]);
    // wire easel behind
    B.put(M.steel, tube([[-0.06, 0.15, -0.007], [-0.06, 0.06, -0.05], [-0.06, 0.003, -0.086], [0.06, 0.003, -0.086], [0.06, 0.06, -0.05], [0.06, 0.15, -0.007]], 0.0026, 6, 40, false, 0.1));
    B.flush();
    // slate face
    const [c, g] = canvas(640, 448);
    g.fillStyle = '#0d0d0f'; g.fillRect(0, 0, 640, 448);
    g.strokeStyle = '#e9e6de'; g.lineWidth = 4;
    const rows = [0, 104, 228, 338, 448];
    g.strokeRect(6, 6, 628, 436);
    for (const y of rows.slice(1, 4)) { g.beginPath(); g.moveTo(6, y); g.lineTo(634, y); g.stroke(); }
    for (const x of [214, 428]) { g.beginPath(); g.moveTo(x, 104); g.lineTo(x, 228); g.stroke(); }
    g.beginPath(); g.moveTo(320, 228); g.lineTo(320, 448); g.stroke();
    g.fillStyle = '#e9e6de'; g.font = `600 17px ${FONT.body}`; g.textBaseline = 'top'; g.textAlign = 'left';
    [['PROD.', 18, 16], ['ROLL', 18, 114], ['SCENE', 226, 114], ['TAKE', 440, 114], ['DIRECTOR', 18, 238], ['CAMERA', 332, 238], ['DATE', 18, 348], ['', 332, 348]].forEach(([s, x, y]) => g.fillText(s, x, y));
    g.fillText('DAY  NITE  INT  EXT  MOS', 332, 350);
    // chalk
    g.fillStyle = '#f4f1ea'; g.textBaseline = 'alphabetic';
    const chalk = (s, x, y, px, rot = 0) => { g.save(); g.translate(x, y); g.rotate(rot); g.font = `${px}px ${HAND}`; g.globalAlpha = 0.92; g.fillText(s, 0, 0); g.globalAlpha = 0.35; g.fillText(s, 1.5, 1); g.restore(); };
    chalk('Kuru Creates — the reel', 100, 78, 46, -0.012);
    chalk('A07', 60, 204, 62, 0.02); chalk('12', 290, 204, 66, -0.03); chalk('3', 512, 206, 70, 0.04);
    chalk('K. Kothari', 28, 316, 50, -0.02); chalk('K. Kothari', 340, 316, 50, 0.015);
    chalk(new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' }), 28, 424, 46, -0.01);
    g.strokeStyle = '#f4f1ea'; g.lineWidth = 3; g.beginPath(); g.ellipse(408, 392, 34, 17, -0.1, 0, TAU); g.stroke(); // "NITE" circled
    for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(255,255,255,${0.012 + (k % 5) * 0.004})`; g.fillRect((k * 151) % 640, (k * 67) % 448, 3, 2); } // chalk dust
    add(tilt, new THREE.PlaneGeometry(0.272, 0.19), new THREE.MeshStandardMaterial({ map: tex(c, { wrap: false }), roughness: 0.75 }), { p: [0, 0.102, 0.0064], cast: false });
    // striped sticks
    const [sc, sg] = canvas(512, 64);
    sg.fillStyle = '#f1eee6'; sg.fillRect(0, 0, 512, 64); sg.fillStyle = '#0d0d0f';
    for (let i = -2; i < 12; i++) { sg.beginPath(); sg.moveTo(i * 56, 64); sg.lineTo(i * 56 + 28, 64); sg.lineTo(i * 56 + 68, 0); sg.lineTo(i * 56 + 40, 0); sg.closePath(); sg.fill(); }
    const stripe = new THREE.MeshStandardMaterial({ map: tex(sc, { wrap: false }), roughness: 0.5 });
    add(tilt, rbox(0.284, 0.03, 0.016, 0.003, 1), stripe, { p: [0, 0.217, 0] });
    const arm = group(tilt, { p: [-0.14, 0.236, 0], r: [0, 0, 0.36] });
    add(arm, xf(rbox(0.284, 0.03, 0.016, 0.003, 1), { p: [0.142, 0.012, 0] }), stripe);
    ctx.parts.clapper = { arm, open: 0.36 };
    register(g0, 'v-edits', lx, lz, 0.3);
  }

  // ---------- v-avatars: hologram pad ----------
  let holo = null;
  {
    const lx = -0.07, lz = 0.25;
    const g0 = prop(lx, lz, 0, 'hologramPad');
    const B = bucket(g0);
    B.put(M.blackGloss, lathe([[0.0005, 0], [0.082, 0], [0.086, 0.006], [0.084, 0.022], [0.074, 0.03], [0.06, 0.03], [0.058, 0.024], [0.0005, 0.024]], 40));
    B.put(M.alu, cyl(0.0865, 0.0865, 0.003, 40), [0, 0.011, 0]);
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; B.put(M.rubber, cyl(0.01, 0.01, 0.004, 10), [Math.cos(a) * 0.065, 0.001, Math.sin(a) * 0.065]); }
    B.put(M.rubber, tube([[-0.02, 0.008, -0.085], [-0.04, 0.004, -0.14], [-0.12, 0.004, -0.17], [-0.2, 0.004, -0.19]], 0.003, 5, 20));
    B.flush();
    const lime = emit(0.78, 1.0, 0.42, 1.7);
    add(g0, new THREE.TorusGeometry(0.067, 0.0028, 8, 48).rotateX(Math.PI / 2), lime, { p: [0, 0.0305, 0], cast: false, recv: false });
    add(g0, new THREE.CircleGeometry(0.056, 32).rotateX(-Math.PI / 2), emit(0.3, 0.42, 0.2, 1.0), { p: [0, 0.0245, 0], cast: false, recv: false });
    // the bust: neck + shoulders + head, drawn as light
    const bust = merge([
      loft([{ p: [0, 0.0, 0], rx: 0.082, rz: 0.044, e: 2.6 }, { p: [0, 0.028, 0], rx: 0.08, rz: 0.046, e: 2.4 }, { p: [0, 0.05, 0], rx: 0.045, rz: 0.036 }, { p: [0, 0.066, 0], rx: 0.024, rz: 0.026 }, { p: [0, 0.092, -0.004], rx: 0.023, rz: 0.025 }], { radial: 14, sub: 2, capStart: false, capEnd: false }),
      loft([{ p: [0, 0.086, -0.016], rx: 0.016, rz: 0.018 }, { p: [0, 0.1, -0.011], rx: 0.036, rz: 0.038, e: 2.2 }, { p: [0, 0.128, -0.004], rx: 0.047, rz: 0.054, e: 2.2 }, { p: [0, 0.16, 0], rx: 0.051, rz: 0.062 }, { p: [0, 0.192, 0.003], rx: 0.05, rz: 0.063 }, { p: [0, 0.22, 0.004], rx: 0.04, rz: 0.052 }, { p: [0, 0.238, 0.005], rx: 0.02, rz: 0.028 }, { p: [0, 0.243, 0.005], rx: 0.004, rz: 0.005 }], { radial: 14, sub: 2, capStart: false, capEnd: false }),
    ]);
    const spin = group(g0, { p: [0, 0.052, 0] });
    const lineMat = new THREE.LineBasicMaterial({ color: new THREE.Color(0.62, 1.0, 0.4).multiplyScalar(0.8), transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false });
    const wire = new THREE.LineSegments(new THREE.WireframeGeometry(bust), lineMat);
    const ptsMat = new THREE.PointsMaterial({ color: new THREE.Color(0.9, 1.0, 0.75).multiplyScalar(1.0), size: 0.004, sizeAttenuation: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    const pts = new THREE.Points(bust, ptsMat);
    wire.renderOrder = pts.renderOrder = 16;
    spin.add(wire, pts);
    // faint projection cone + a scan ring that travels the bust
    const hc = new THREE.CylinderGeometry(0.105, 0.058, 0.3, 32, 1, true); hc.translate(0, 0.15, 0);
    const hcMat = new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 }, k: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float t, k; varying vec2 vUv;
        void main(){ float a = pow(clamp(1. - vUv.y, 0., 1.), 1.6) * (.75 + .25 * sin(vUv.y * 90. - t * 5.)); gl_FragColor = vec4(vec3(.55, 1., .38) * a * .07 * k, 1.); }`,
    });
    const hcone = noAO(new THREE.Mesh(hc, hcMat)); hcone.position.y = 0.03; hcone.renderOrder = 14; g0.add(hcone);
    const ring = add(g0, new THREE.TorusGeometry(0.068, 0.0012, 6, 48).rotateX(Math.PI / 2), emit(0.7, 1.0, 0.45, 1.1), { p: [0, 0.1, 0], cast: false, recv: false });
    const hg = glow(g0, 0xa8ff60, 0.26, [0, 0.07, 0], 0.09);
    holo = { spin, lineMat, ptsMat, hcMat, ring, hg, on: true };
    ctx.parts.hologram = holo;
    register(g0, 'v-avatars', lx, lz, 0.3);
  }

  // ---------- v-ugc: phone in a mini tripod with a ring light ----------
  {
    const lx = 0.27, lz = 0.23;
    const g0 = prop(lx, lz, -0.12, 'ugcRig');
    const B = bucket(g0);
    // bendy-leg mini tripod
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * TAU + Math.PI / 2;
      const c = Math.cos(a), s = Math.sin(a);
      B.put(M.rubber, tube([[c * 0.012, 0.094, s * 0.012], [c * 0.045, 0.072, s * 0.045], [c * 0.074, 0.03, s * 0.074], [c * 0.088, 0.008, s * 0.088]], 0.0075, 8, 16));
      B.put(M.rubber, sphere(0.0105, 10, 8), [c * 0.089, 0.0095, s * 0.089]);
      for (const u of [0.35, 0.6]) B.put(M.steel, sphere(0.0086, 8, 6), [lerp(c * 0.012, c * 0.088, u), lerp(0.094, 0.008, u) + 0.006, lerp(s * 0.012, s * 0.088, u)]);
    }
    B.put(M.black, cyl(0.018, 0.02, 0.022, 16), [0, 0.1, 0]);
    B.put(M.steel, sphere(0.012, 12, 10), [0, 0.118, 0]);
    B.put(M.black, cyl(0.006, 0.006, 0.16, 10), [0, 0.2, -0.012]);
    B.put(M.alu, zcyl(0.008, 0.008, 0.012, 10), [0.017, 0.118, 0]);
    // spring clamp around the phone
    const py = 0.262;
    B.put(M.black, rbox(0.03, 0.172, 0.01, 0.004, 1), [0, py, -0.008]);
    B.put(M.black, rbox(0.046, 0.012, 0.022, 0.004, 1), [0, py + 0.083, -0.001]);
    B.put(M.black, rbox(0.046, 0.012, 0.022, 0.004, 1), [0, py - 0.083, -0.001]);
    B.put(M.rubber, rbox(0.04, 0.004, 0.012, 0.001, 1), [0, py + 0.076, 0.002]);
    B.put(M.rubber, rbox(0.04, 0.004, 0.012, 0.001, 1), [0, py - 0.076, 0.002]);
    // phone
    B.put(M.blackGloss, rbox(0.072, 0.15, 0.008, 0.0038, 3), [0, py, 0.004]);
    // ring light shell + gooseneck + inline dimmer
    B.put(M.blackMatte, new THREE.TorusGeometry(0.118, 0.0135, 12, 56), [0, py, -0.006], [0, 0, 0], [1, 1, 0.7]);
    B.put(M.black, tube([[0, 0.125, -0.014], [0, 0.135, -0.03], [0, 0.146, -0.022], [0, 0.146, -0.006]], 0.005, 6, 14));
    B.put(M.rubber, tube([[0.0, 0.146, -0.012], [0.03, 0.1, -0.05], [0.07, 0.02, -0.09], [0.1, 0.004, -0.14], [0.2, 0.004, -0.16]], 0.0022, 5, 30));
    B.put(M.white, rbox(0.016, 0.01, 0.04, 0.004, 1), [0.083, 0.006, -0.112], [0, -0.5, 0]);
    B.flush();
    const ringMat = emit(1.0, 0.9, 0.76, 1.35);
    add(g0, new THREE.TorusGeometry(0.118, 0.0092, 10, 64), ringMat, { p: [0, py, 0.0035], s: [1, 1, 0.6], cast: false, recv: false });
    const ph = ctx.screens.add('ugcPhone', 180, 376, (g, t, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3a2a3e'); gr.addColorStop(1, '#161019'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      // a presenter silhouette, framed for vertical
      g.fillStyle = '#c68e68'; g.beginPath(); g.arc(w / 2, 150 + Math.sin(t * 1.3) * 2, 34, 0, TAU); g.fill();
      g.fillStyle = '#20151c'; g.beginPath(); g.arc(w / 2, 136 + Math.sin(t * 1.3) * 2, 36, Math.PI, TAU); g.fill();
      g.fillStyle = '#e8e2d6'; g.beginPath(); g.ellipse(w / 2, 280, 66, 90, 0, Math.PI, TAU); g.fill();
      // framing guides, record pill, caption
      g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1; for (const x of [w / 3, 2 * w / 3]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (const y of [h / 3, 2 * h / 3]) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      const s = Math.floor(t) % 60;
      g.fillStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.roundRect(w / 2 - 44, 14, 88, 24, 12); g.fill();
      if (Math.floor(t * 2) % 2) { g.fillStyle = BRAND.film; g.beginPath(); g.arc(w / 2 - 30, 26, 5, 0, TAU); g.fill(); }
      g.fillStyle = '#fff'; g.font = `bold 13px ${FONT.mono}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(`00:${String(s).padStart(2, '0')}`, w / 2 - 18, 27);
      g.fillStyle = '#fff'; g.font = `bold 15px ${FONT.body}`; g.textAlign = 'center';
      const cap = ['okay so I tried this…', 'and honestly?', 'it actually works.', 'link in bio ↓'][Math.floor(t / 2.2) % 4];
      g.fillStyle = 'rgba(0,0,0,0.55)'; const cw = g.measureText(cap).width + 16; g.fillRect(w / 2 - cw / 2, 306, cw, 24); g.fillStyle = '#fff'; g.fillText(cap, w / 2, 319);
      g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(w / 2, h - 26, 13, 0, TAU); g.stroke(); g.fillStyle = BRAND.film; g.beginPath(); g.arc(w / 2, h - 26, 8, 0, TAU); g.fill();
    }, { fps: 3, gain: 1.25 });
    add(g0, new THREE.PlaneGeometry(0.066, 0.143), ph.mat, { p: [0, py, 0.0083], cast: false, recv: false });
    ctx.parts.ringLight = ringMat;
    register(g0, 'v-ugc', lx, lz, 0.4);
  }

  // ---------- popcorn (easter egg) + v-fun: megaphone ----------
  {
    const tx = 0.57, tz = 0.135;
    const g0 = prop(tx, tz, 0.5, 'popcorn');
    const [c, g] = canvas(512, 256);
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#f3ede0' : '#d4303f'; g.fillRect(i * 32, 0, 32, 256); }
    g.fillStyle = 'rgba(0,0,0,0.07)'; g.fillRect(0, 200, 512, 56);
    for (const ox of [128, 384]) {
      g.fillStyle = '#f3ede0'; g.beginPath(); g.ellipse(ox, 122, 88, 50, 0, 0, TAU); g.fill(); g.strokeStyle = '#8f1d2a'; g.lineWidth = 5; g.stroke();
      g.fillStyle = '#8f1d2a'; g.font = `58px ${FONT.disp}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('POPCORN', ox, 118, 150);
      g.font = `14px ${FONT.mono}`; g.fillText('FRESH · HOT · LOUD', ox, 152);
    }
    const tm = new THREE.MeshStandardMaterial({ map: tex(c), roughness: 0.75, side: THREE.DoubleSide });
    add(g0, new THREE.CylinderGeometry(0.076, 0.056, 0.15, 36, 1, true).translate(0, 0.076, 0), tm);
    const B = bucket(g0);
    B.put(M.paint(0xf3ede0, 0.8), cyl(0.056, 0.056, 0.004, 28), [0, 0.003, 0]);
    B.put(M.paint(0xf3ede0, 0.8), new THREE.TorusGeometry(0.0765, 0.003, 6, 40).rotateX(Math.PI / 2), [0, 0.151, 0]);
    B.flush();
    // kernels: a lumpy blob, instanced into a heap and a few escapees
    const lump = merge([xf(new THREE.IcosahedronGeometry(0.0082, 1), { p: [0, 0, 0] }), xf(new THREE.IcosahedronGeometry(0.0066, 1), { p: [0.0062, 0.003, 0.002] }), xf(new THREE.IcosahedronGeometry(0.0062, 1), { p: [-0.004, 0.005, 0.0045] }), xf(new THREE.IcosahedronGeometry(0.0058, 1), { p: [-0.002, -0.002, -0.006] }), xf(new THREE.IcosahedronGeometry(0.0052, 1), { p: [0.003, 0.0062, -0.003] })]);
    lump.computeVertexNormals();
    const NK = 96, km = new THREE.InstancedMesh(lump, new THREE.MeshStandardMaterial({ roughness: 0.92 }), NK);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), po = new THREE.Vector3(), col = new THREE.Color();
    const Rk = rng(55);
    const spilled = [[0.1, 0.008, 0.07], [0.125, 0.008, 0.02], [0.085, 0.008, 0.11], [-0.1, 0.008, 0.09], [0.15, 0.008, 0.1], [0.06, 0.008, 0.14]];
    for (let i = 0; i < NK; i++) {
      if (i < spilled.length) po.set(...spilled[i]);
      else { const a = Rk() * TAU, rr = Math.sqrt(Rk()) * 0.066; po.set(Math.cos(a) * rr, 0.138 + (1 - (rr / 0.066) ** 2) * 0.04 * (0.6 + Rk() * 0.6) + Rk() * 0.008, Math.sin(a) * rr); }
      e.set(Rk() * TAU, Rk() * TAU, Rk() * TAU); q.setFromEuler(e); sc.setScalar(Rk.range(0.85, 1.3));
      m4.compose(po, q, sc); km.setMatrixAt(i, m4);
      const k = Rk(); km.setColorAt(i, col.setRGB(0.98 - k * 0.1, 0.9 - k * 0.14, 0.66 - k * 0.3));
    }
    km.castShadow = km.receiveShadow = true; g0.add(km);
    ctx.parts.popcorn = { mesh: km, tub: g0 };
    ctx.hit(g0, { id: 'egg:popcorn', label: 'Popcorn', cursor: 'pointer' });

    // megaphone resting on its bell and grip
    const mx = 0.66, mz = 0.315;
    const g1 = prop(mx, mz, -0.35, 'megaphone');
    const lie = group(g1, { p: [-0.115, 0.0745, 0], r: [0, 0, -Math.PI / 2] }); // local +y runs along the horn
    const horn = lathe([[0.021, 0], [0.023, 0.05], [0.032, 0.12], [0.05, 0.185], [0.066, 0.22], [0.0735, 0.232]], 40, true, 5);
    const hm = M.paint(0xd4303f, 0.38).clone(); hm.side = THREE.DoubleSide;
    add(lie, horn, hm);
    const Bm = bucket(lie);
    Bm.put(M.paint(0xf0ebe0, 0.5), new THREE.TorusGeometry(0.0735, 0.0042, 8, 44).rotateX(Math.PI / 2), [0, 0.232, 0]);
    Bm.put(M.paint(0xf0ebe0, 0.5), cyl(0.027, 0.027, 0.07, 28), [0, -0.03, 0]);
    Bm.put(M.paint(0xf0ebe0, 0.5), cyl(0.0235, 0.0235, 0.008, 28), [0, 0.052, 0]);
    Bm.put(M.steel, lathe([[0.0005, -0.086], [0.016, -0.083], [0.025, -0.072], [0.027, -0.064]], 24, true, 3));
    Bm.put(M.black, cyl(0.0275, 0.0275, 0.006, 28), [0, -0.05, 0]);
    // pistol grip + trigger + lanyard ring (grip points to local +x, i.e. down once laid over)
    Bm.put(M.black, rbox(0.052, 0.026, 0.03, 0.009, 2), [0.05, -0.022, 0], [0, 0, 0.14]);
    Bm.put(redPaint, rbox(0.016, 0.008, 0.012, 0.003, 1), [0.036, -0.004, 0], [0, 0, 0.5]);
    Bm.put(M.chrome, new THREE.TorusGeometry(0.008, 0.0015, 6, 16), [0, -0.092, 0]);
    Bm.flush();
    // inner dark of the horn mouth
    add(lie, new THREE.CircleGeometry(0.022, 20).rotateX(-Math.PI / 2), M.blackMatte, { p: [0, 0.03, 0], cast: false });
    ctx.hit(g1, { id: 'item:v-fun', label: ITEMS['v-fun'].title, cursor: 'pointer' });
    ctx.spot('v-fun', W(0.62, TOP + 0.27, 0.24), { cam: W(0.62, 0.86, 1.02), look: W(0.62, TOP + 0.08, 0.22) });
  }

  // ---------- v-fashion: perfume on silk, magazines ----------
  {
    const lx = 0.94, lz = 0.22;
    const g0 = prop(lx, lz, -0.18, 'fashion');
    const B = bucket(g0);
    const mh = 0.0075, mags = [[0.0, 0.0, 0.02, 0xe9e4d8], [0.006, -0.004, -0.06, 0x16171a], [-0.004, 0.005, 0.09, 0xe9e4d8], [0.003, 0.0, -0.02, 0xcfc8b8]];
    mags.forEach(([ox, oz, ry, col], i) => B.put(M.paint(col, 0.7), rbox(0.2, mh, 0.268, 0.002, 1), [ox, mh / 2 + i * mh, oz], [0, ry, 0]));
    B.flush();
    const cover = (title, sub, bg, ink, accent, seed) => {
      const [c, g] = canvas(384, 512), Rc = rng(seed);
      g.fillStyle = bg; g.fillRect(0, 0, 384, 512);
      const gr = g.createRadialGradient(230, 300, 10, 230, 300, 260); gr.addColorStop(0, accent); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 384, 512);
      // an abstract figure: tall drape and a disc
      g.fillStyle = ink; g.globalAlpha = 0.9; g.beginPath(); g.moveTo(150, 512); g.bezierCurveTo(140, 330, 190, 250, 205, 190); g.bezierCurveTo(232, 260, 300, 350, 290, 512); g.closePath(); g.fill();
      g.beginPath(); g.arc(207, 160, 34, 0, TAU); g.fill(); g.globalAlpha = 1;
      for (let i = 0; i < 5; i++) { g.strokeStyle = accent; g.globalAlpha = 0.5; g.lineWidth = 1.5; g.beginPath(); g.arc(207, 160, 50 + i * 16 + Rc() * 6, -0.6, 0.9); g.stroke(); } g.globalAlpha = 1;
      g.fillStyle = ink; g.textAlign = 'center'; g.font = `italic 700 112px Didot, "Bodoni 72", "Playfair Display", Georgia, serif`; g.fillText(title, 192, 108, 350);
      g.font = `13px ${FONT.mono}`; g.fillText(sub, 192, 134);
      g.textAlign = 'left'; g.font = `600 15px ${FONT.body}`; g.fillText('THE SLOW ISSUE', 22, 440); g.font = `12px ${FONT.mono}`; g.fillText('gloss, glass & gold', 22, 460); g.fillText('N° 07 · AW26', 22, 478);
      return new THREE.MeshStandardMaterial({ map: tex(c, { wrap: false }), roughness: 0.32 });
    };
    const top = mags.length * mh;
    add(g0, new THREE.PlaneGeometry(0.2, 0.268).rotateX(-Math.PI / 2), cover('NOIR', 'A  T  E  L  I  E  R     Q  U  A  R  T  E  R  L  Y', '#d9d2c2', '#16130f', 'rgba(212,48,63,0.55)', 3), { p: [0.003, top + 0.0004, 0], r: [0, -0.02, 0], cast: false });
    add(g0, new THREE.PlaneGeometry(0.2, 0.268).rotateX(-Math.PI / 2), cover('FORME', 'S  T  I  L  L     L  I  F  E     ·     M  O  T  I  O  N', '#1a1b20', '#ece6d8', 'rgba(201,138,46,0.6)', 9), { p: [-0.004, top - mh + 0.0004, 0.005], r: [0, 0.09, 0], cast: false });
    // silk: thrown over the corner of the stack, pooling on the walnut
    {
      const sw = 0.3, sd = 0.24, g = new THREE.PlaneGeometry(sw, sd, 44, 34); g.rotateX(-Math.PI / 2);
      const p = g.attributes.position, cx = 0.05, cz = 0.045;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i), wx = x + cx, wz = z + cz;
        const on = (1 - THREE.MathUtils.smoothstep(wx, 0.085, 0.118)) * (1 - THREE.MathUtils.smoothstep(wz, 0.118, 0.15)); // over the magazines?
        const folds = 0.0052 * Math.sin(x * 46 + z * 13 + 0.4) + 0.0036 * Math.sin(x * 21 - z * 37 + 1.7) + 0.0022 * Math.sin(x * 83 + z * 61);
        const off = 1 - on;
        p.setXYZ(i, wx + off * 0.004 * Math.sin(z * 50), on * (top + 0.0026) + 0.003 + folds * (0.35 + off * 1.1) + off * 0.004, wz);
      }
      g.computeVertexNormals();
      const silk = new THREE.MeshPhysicalMaterial({ color: 0x6b1622, roughness: 0.3, sheen: 1, sheenRoughness: 0.25, sheenColor: new THREE.Color(1.0, 0.45, 0.5), side: THREE.DoubleSide, envMapIntensity: 1.1 });
      add(g0, g, silk, { r: [0, 0.3, 0], name: 'silk' });
    }
    // bottle
    const bg = group(g0, { p: [0.03, top + 0.007, 0.03], r: [0, 0.4, 0] });
    const glassM = new THREE.MeshPhysicalMaterial({ color: 0xffe9cf, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.5, flatShading: true, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 2.6, depthWrite: false, specularIntensity: 1 });
    const liquid = new THREE.MeshPhysicalMaterial({ color: 0xb8701f, roughness: 0.12, flatShading: true, emissive: new THREE.Color(0x5a2a06), emissiveIntensity: 0.5, envMapIntensity: 1.8, transparent: true, opacity: 0.88 });
    add(bg, merge([xf(new THREE.CylinderGeometry(0.0295, 0.0335, 0.058, 8), { p: [0, 0.036, 0] }), xf(new THREE.CylinderGeometry(0.012, 0.0295, 0.012, 8), { p: [0, 0.071, 0] })]), liquid, { s: [1, 1, 0.62], cast: false, order: 8 });
    add(bg, merge([xf(new THREE.CylinderGeometry(0.033, 0.037, 0.076, 8), { p: [0, 0.038, 0] }), xf(new THREE.CylinderGeometry(0.013, 0.033, 0.02, 8), { p: [0, 0.086, 0] }), xf(new THREE.CylinderGeometry(0.037, 0.035, 0.006, 8), { p: [0, 0.003, 0] })]), glassM, { s: [1, 1, 0.66], order: 9 });
    const Bb = bucket(bg);
    Bb.put(M.brass, cyl(0.0125, 0.0125, 0.012, 16), [0, 0.101, 0]);
    const capG = new THREE.CylinderGeometry(0.019, 0.0165, 0.034, 8).toNonIndexed(); capG.computeVertexNormals(); // faceted stopper
    Bb.put(M.brass, capG, [0, 0.124, 0], [0, 0.39, 0]);
    Bb.put(M.paint(0xefe6d2, 0.8), rbox(0.03, 0.019, 0.0012, 0.0005, 1), [0, 0.04, 0.0238]);
    Bb.put(M.brass, rbox(0.033, 0.0012, 0.0014, 0.0004, 1), [0, 0.0505, 0.0238]);
    Bb.put(M.brass, rbox(0.033, 0.0012, 0.0014, 0.0004, 1), [0, 0.0295, 0.0238]);
    Bb.flush();
    register(g0, 'v-fashion', lx, lz, 0.17, lx - 0.12);
  }

  // =====================================================================================
  // v-brand: CINEMA CAMERA ON STICKS (on the floor by the door end of the console)
  // =====================================================================================
  {
    const TP = { x: 2.93, z: 1.4 };
    const tg = group(room, { p: [TP.x, 0, TP.z], name: 'cinemaCamera' });
    const B = bucket(tg);
    const hubY = 1.17, spread = 0.37, angs = [Math.PI / 6, Math.PI * 5 / 6, Math.PI * 1.5];
    B.put(M.steel, cyl(0.062, 0.05, 0.06, 24), [0, hubY + 0.02, 0]);
    B.put(M.black, cyl(0.066, 0.066, 0.012, 24), [0, hubY + 0.054, 0]);
    for (const a of angs) {
      const c = Math.cos(a), s = Math.sin(a), tx = -s, tz = c; // tangent
      const top = [c * 0.055, hubY, s * 0.055], foot = [c * spread, 0.03, s * spread];
      const at = (u) => [lerp(top[0], foot[0], u), lerp(top[1], foot[1], u), lerp(top[2], foot[2], u)];
      const m = at(0.56), k = at(0.5);
      for (const o of [-0.017, 0.017]) B.put(M.steel, strut([top[0] + tx * o, top[1], top[2] + tz * o], [m[0] + tx * o, m[1], m[2] + tz * o], 0.0095, 10));
      B.put(M.alu, strut(at(0.47), at(0.995), 0.0105, 10));
      B.put(M.black, rbox(0.06, 0.03, 0.03, 0.006, 1), k, [0, -a + Math.PI / 2, 0]);          // leg clamp
      B.put(M.black, rbox(0.052, 0.03, 0.03, 0.006, 1), [top[0], top[1] - 0.01, top[2]], [0, -a + Math.PI / 2, 0]);
      B.put(M.alu, xf(zcyl(0.007, 0.007, 0.02, 10), { r: [0, -a, 0], p: [k[0] + c * 0.022, k[1], k[2] + s * 0.022] }));
      B.put(M.rubber, cyl(0.026, 0.03, 0.03, 16), [foot[0], 0.015, foot[2]]);
      // mid-level spreader
      const sp = at(0.6);
      B.put(M.steel, strut([0, sp[1] - 0.03, 0], [sp[0], sp[1], sp[2]], 0.006, 8));
      B.put(M.black, sphere(0.012, 10, 8), sp);
    }
    B.put(M.black, cyl(0.028, 0.028, 0.03, 16), [0, lerp(hubY, 0.03, 0.6) - 0.03, 0]);
    blobUnder(room, TP.x, TP.z);

    // fluid head + camera, panned toward the man at the desk
    const aim = new THREE.Vector3(-0.75, 1.15, -1.8).sub(new THREE.Vector3(TP.x, 1.45, TP.z));
    const hd = group(tg, { p: [0, hubY + 0.06, 0], r: [0, Math.atan2(-aim.x, -aim.z), 0] }); // local -z looks down the lens
    hd.updateMatrix();
    const H = B.sub(hd.matrix);
    H.put(M.black, cyl(0.05, 0.056, 0.05, 24), [0, 0.025, 0]);
    H.put(bodyGrey, rbox(0.1, 0.075, 0.11, 0.012, 2), [0, 0.088, 0]);
    H.put(M.alu, xcyl(0.02, 0.02, 0.016, 16), [-0.058, 0.088, 0]);
    H.put(M.black, xcyl(0.016, 0.016, 0.02, 12), [0.06, 0.1, 0.02]);
    H.put(M.steel, strut([0.058, 0.09, 0.035], [0.2, -0.06, 0.4], 0.008, 10));
    H.put(M.rubber, strut([0.165, -0.022, 0.31], [0.21, -0.071, 0.427], 0.0125, 12));
    H.put(M.steel, rbox(0.06, 0.012, 0.17, 0.003, 1), [0, 0.131, 0]);

    const cam = group(hd, { p: [0, 0.137, 0], r: [-0.05, 0, 0] });
    cam.updateMatrix();
    const C = B.sub(new THREE.Matrix4().multiplyMatrices(hd.matrix, cam.matrix));
    const by = 0.085; // body centre above the plate
    C.put(bodyGrey, rbox(0.15, 0.14, 0.2, 0.014, 3), [0, by, 0.02]);
    C.put(bodyGrey, rbox(0.11, 0.012, 0.12, 0.004, 1), [0, by + 0.075, 0.02]);                 // top cheese plate
    C.put(M.black, rbox(0.152, 0.05, 0.06, 0.006, 1), [0, by - 0.03, 0.05]);
    for (let i = 0; i < 6; i++) C.put(M.black, rbox(0.004, 0.05, 0.004, 0.001, 1), [0.0765, by + 0.02, -0.03 + i * 0.012]); // vent
    C.put(M.steel, zcyl(0.055, 0.055, 0.02, 36), [0, by, -0.088]);                              // lens mount
    C.put(M.alu, zcyl(0.057, 0.057, 0.004, 36), [0, by, -0.099]);
    // lens: barrel, geared focus ring, iris ring, red line, front
    C.put(M.black, zcyl(0.046, 0.044, 0.15, 36), [0, by, -0.172]);
    C.put(M.rubber, zcyl(0.0505, 0.0505, 0.034, 36), [0, by, -0.15]);
    for (let i = 0; i < 36; i++) { const a = i / 36 * TAU; C.put(M.rubber, rbox(0.0045, 0.004, 0.034, 0.001, 1), [Math.cos(a) * 0.0515, by + Math.sin(a) * 0.0515, -0.15], [0, 0, a + Math.PI / 2]); }
    C.put(M.blackMatte, zcyl(0.048, 0.048, 0.016, 36), [0, by, -0.196]);
    C.put(redPaint, zcyl(0.0468, 0.0468, 0.003, 36), [0, by, -0.212]);
    C.put(M.black, zcyl(0.05, 0.047, 0.03, 36), [0, by, -0.236]);
    // matte box with a top flag
    for (const s of [-1, 1]) {
      C.put(M.blackMatte, rbox(0.16, 0.006, 0.07, 0.002, 1), [0, by + s * 0.058, -0.286], [s * -0.12, 0, 0]);
      C.put(M.blackMatte, rbox(0.006, 0.118, 0.07, 0.002, 1), [s * 0.078, by, -0.286], [0, s * -0.12, 0]);
      C.put(M.alu, zcyl(0.004, 0.004, 0.006, 8), [s * 0.083, by + 0.04, -0.262]);
      C.put(M.alu, zcyl(0.004, 0.004, 0.006, 8), [s * 0.083, by - 0.04, -0.262]);
    }
    C.put(M.blackMatte, rbox(0.15, 0.11, 0.004, 0.002, 1), [0, by, -0.2525]);                 // back plate round the lens
    C.put(M.black, zcyl(0.054, 0.05, 0.012, 36), [0, by, -0.256]);                            // rubber donut
    C.put(M.blackMatte, rbox(0.172, 0.004, 0.095, 0.002, 1), [0, by + 0.083, -0.34], [0.42, 0, 0]);
    C.put(M.steel, xcyl(0.004, 0.004, 0.168, 8), [0, by + 0.063, -0.3]);
    // 15 mm rods, bridge, follow focus
    for (const s of [-1, 1]) C.put(M.alu, zcyl(0.0075, 0.0075, 0.34, 12), [s * 0.03, 0.0, -0.1]);
    C.put(M.black, rbox(0.09, 0.03, 0.022, 0.005, 1), [0, 0.006, -0.12]);
    C.put(M.black, rbox(0.09, 0.026, 0.022, 0.005, 1), [0, 0.004, -0.262]);
    C.put(M.black, strut([0, by - 0.066, -0.275], [0, 0.012, -0.262], 0.006, 8));
    C.put(M.black, rbox(0.03, 0.05, 0.03, 0.006, 1), [-0.062, 0.03, -0.15]);
    C.put(M.paint(0xe9e5dc, 0.6), xcyl(0.03, 0.03, 0.012, 28), [-0.088, 0.045, -0.15]);
    C.put(M.black, xcyl(0.021, 0.021, 0.02, 20), [-0.098, 0.045, -0.15]);
    // top handle
    C.put(M.steel, tube([[0, by + 0.078, -0.055], [0, by + 0.125, -0.06], [0, by + 0.14, -0.03], [0, by + 0.14, 0.07], [0, by + 0.122, 0.092], [0, by + 0.078, 0.092]], 0.009, 10, 40, false, 0.25));
    C.put(M.rubber, zcyl(0.0135, 0.0135, 0.085, 16), [0, by + 0.14, 0.02]);
    // battery on the back, with charge pips
    C.put(M.black, rbox(0.1, 0.125, 0.052, 0.008, 2), [0, by + 0.002, 0.146]);
    C.put(M.steel, rbox(0.11, 0.135, 0.008, 0.003, 1), [0, by + 0.002, 0.121]);
    // monitor on an arm
    C.put(M.steel, strut([-0.05, by + 0.08, 0.05], [-0.09, by + 0.135, 0.07], 0.006, 8));
    C.put(M.steel, sphere(0.01, 10, 8), [-0.09, by + 0.135, 0.07]);
    C.put(M.steel, strut([-0.09, by + 0.135, 0.07], [-0.13, by + 0.155, 0.075], 0.006, 8));
    // side: record ring, dial, ports
    C.put(M.alu, xcyl(0.014, 0.014, 0.006, 20), [0.077, by + 0.03, 0.07]);
    C.put(redPaint, xcyl(0.009, 0.009, 0.008, 16), [0.078, by + 0.03, 0.07]);
    C.put(M.alu, xcyl(0.012, 0.012, 0.01, 20), [0.078, by - 0.01, 0.07]);
    for (let i = 0; i < 3; i++) C.put(M.steel, xcyl(0.006, 0.006, 0.006, 10), [0.077, by - 0.045, 0.0 + i * 0.022]);
    // shotgun mic in a little cradle
    C.put(M.blackMatte, zcyl(0.011, 0.011, 0.2, 12), [0.05, by + 0.115, -0.03]);
    C.put(M.rubber, rbox(0.03, 0.035, 0.03, 0.006, 1), [0.05, by + 0.097, 0.0]);
    B.flush();
    // monitor
    const mon = group(cam, { p: [-0.15, by + 0.175, 0.07], r: [0.06, -Math.PI / 2 + 0.3, 0] }); // faces the operator standing at the camera's left: the room side
    add(mon, rbox(0.14, 0.09, 0.018, 0.006, 2), M.black);
    const ms = ctx.screens.add('camMon', 320, 200, (g, t, w, h) => {
      g.fillStyle = '#141018'; g.fillRect(0, 0, w, h);
      const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#3a2a22'); gr.addColorStop(1, '#0c1018'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      // what it sees: a man at a desk, back to camera, lit by screens
      g.fillStyle = '#7fb0ff'; g.globalAlpha = 0.5; g.fillRect(120, 58, 110, 46); g.globalAlpha = 1;
      g.fillStyle = '#0b0b0d'; g.beginPath(); g.arc(172, 92, 17, 0, TAU); g.fill(); g.beginPath(); g.ellipse(172, 150, 42, 46, 0, Math.PI, TAU); g.fill(); g.fillRect(96, 150, 160, 8);
      g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1.5; g.strokeRect(24, 16, w - 48, h - 32);
      g.beginPath(); g.moveTo(w / 2 - 8, h / 2); g.lineTo(w / 2 + 8, h / 2); g.moveTo(w / 2, h / 2 - 8); g.lineTo(w / 2, h / 2 + 8); g.stroke();
      g.font = `bold 12px ${FONT.mono}`; g.textBaseline = 'top'; g.textAlign = 'left';
      if (Math.floor(t * 2) % 2) { g.fillStyle = BRAND.film; g.beginPath(); g.arc(34, 30, 5, 0, TAU); g.fill(); }
      const f = Math.floor(t * 24), ss = Math.floor(t) % 60, mm = Math.floor(t / 60) % 60;
      g.fillStyle = '#fff'; g.fillText(`${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}:${String(f % 24).padStart(2, '0')}`, 44, 24);
      g.textAlign = 'right'; g.fillText('6K 24p  T2.1', w - 30, 24); g.textAlign = 'left'; g.fillText('ISO 800 · 5600K', 30, h - 70);
      // waveform strip
      g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(28, h - 54, 92, 34);
      g.fillStyle = BRAND.lime; for (let i = 0; i < 44; i++) { const a = 6 + 20 * Math.abs(Math.sin(i * 0.4 + t) * Math.sin(i * 0.13)); g.fillRect(30 + i * 2, h - 22 - a, 1, 2); }
    }, { fps: 3, gain: 1.25 });
    add(mon, new THREE.PlaneGeometry(0.126, 0.079), ms.mat, { p: [0, 0, 0.0095], cast: false, recv: false });
    // lens glass, battery pips, tally
    { // front element: dark glass with the coloured ghosts every coated lens shows
      const [lc, lg2] = canvas(256, 256);
      const g0 = lg2.createRadialGradient(128, 128, 6, 128, 128, 128); g0.addColorStop(0, '#020204'); g0.addColorStop(0.55, '#0a0816'); g0.addColorStop(0.9, '#16102c'); g0.addColorStop(1, '#05050a');
      lg2.fillStyle = g0; lg2.beginPath(); lg2.arc(128, 128, 128, 0, TAU); lg2.fill();
      const ghost = (x, y, r, col, a) => { const gg = lg2.createRadialGradient(x, y, 0, x, y, r); gg.addColorStop(0, col); gg.addColorStop(1, 'rgba(0,0,0,0)'); lg2.globalAlpha = a; lg2.fillStyle = gg; lg2.beginPath(); lg2.arc(x, y, r, 0, TAU); lg2.fill(); lg2.globalAlpha = 1; };
      lg2.save(); lg2.beginPath(); lg2.arc(128, 128, 122, 0, TAU); lg2.clip();
      ghost(84, 80, 70, 'rgba(150,110,255,1)', 0.5); ghost(170, 176, 60, 'rgba(60,220,190,1)', 0.35); ghost(96, 92, 20, 'rgba(255,255,255,1)', 0.8); ghost(150, 150, 9, 'rgba(255,240,220,1)', 0.7);
      lg2.restore();
      for (const rr of [118, 96, 70, 44]) { lg2.strokeStyle = 'rgba(120,130,170,0.22)'; lg2.lineWidth = 1.5; lg2.beginPath(); lg2.arc(128, 128, rr, 0, TAU); lg2.stroke(); }
      add(cam, new THREE.CircleGeometry(0.043, 36).rotateY(Math.PI), new THREE.MeshBasicMaterial({ map: tex(lc, { wrap: false }), color: new THREE.Color(0.75, 0.75, 0.75) }), { p: [0, by, -0.2625], cast: false, recv: false });
    }
    const pips = [];
    for (let i = 0; i < 4; i++) pips.push(xf(rbox(0.006, 0.006, 0.002, 0.001, 1), { p: [-0.024 + i * 0.012, by + 0.045, 0.1725] }));
    add(cam, merge(pips), emit(0.4, 1.0, 0.45, 1.8), { cast: false, recv: false });
    const tallyMat = emit(1.0, 0.16, 0.2, 3.2);
    add(cam, sphere(0.007, 12, 8), tallyMat, { p: [0.05, by + 0.076, 0.105], cast: false, recv: false });
    add(cam, sphere(0.006, 12, 8), tallyMat, { p: [-0.05, by + 0.05, -0.081], cast: false, recv: false }); // front tally
    const tallyGlow = glow(cam, 0xff3040, 0.09, [-0.05, by + 0.05, -0.088], 0.85);
    ctx.parts.tally = { mat: tallyMat, glow: tallyGlow };
    // name plate
    {
      const [c, g] = canvas(256, 64); g.fillStyle = '#1b1c1f'; g.fillRect(0, 0, 256, 64);
      g.fillStyle = '#e9e5dc'; g.font = `44px ${FONT.disp}`; g.textBaseline = 'middle'; g.fillText('KK', 12, 34); g.fillStyle = BRAND.film; g.fillRect(60, 14, 4, 36); g.fillStyle = '#9aa0ab'; g.font = `bold 20px ${FONT.mono}`; g.fillText('CINE 6K', 76, 35);
      add(cam, new THREE.PlaneGeometry(0.08, 0.02).rotateY(Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex(c, { wrap: false }), roughness: 0.5 }), { p: [0.0756, by + 0.055, 0.0], cast: false });
    }
    // power lead trailing to the floor
    add(tg, tube([[0.06, 1.42, 0.2], [0.14, 1.2, 0.3], [0.16, 0.7, 0.26], [0.22, 0.2, 0.3], [0.3, 0.012, 0.42], [0.45, 0.01, 0.3], [0.62, 0.01, 0.12]], 0.0045, 6, 60), M.rubber, { cast: false });
    ctx.hit(tg, { id: 'item:v-brand', label: ITEMS['v-brand'].title, cursor: 'pointer' });
    ctx.spot('v-brand', [TP.x - 0.05, 1.78, TP.z], { cam: [1.72, 1.55, 0.3], look: [TP.x, 1.3, TP.z] });
  }

  // =====================================================================================
  // LED PANEL ON A STAND (back end of the console)
  // =====================================================================================
  {
    const lg = group(room, { p: [3.22, 0, -1.47], name: 'ledPanel' });
    const B = bucket(lg);
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * TAU + 0.5, c = Math.cos(a), s = Math.sin(a);
      B.put(M.steel, strut([c * 0.02, 0.33, s * 0.02], [c * 0.27, 0.014, s * 0.27], 0.008, 8));
      B.put(M.steel, strut([c * 0.02, 0.16, s * 0.02], [c * 0.15, 0.165, s * 0.15], 0.005, 6));
      B.put(M.rubber, sphere(0.013, 10, 8), [c * 0.272, 0.013, s * 0.272]);
    }
    B.put(M.steel, cyl(0.014, 0.014, 0.75, 12), [0, 0.5, 0]);
    B.put(M.alu, cyl(0.011, 0.011, 0.72, 12), [0, 1.2, 0]);
    B.put(M.alu, cyl(0.008, 0.008, 0.26, 12), [0, 1.66, 0]);
    for (const y of [0.34, 0.875, 1.555]) { B.put(M.black, cyl(0.02, 0.02, 0.04, 14), [0, y, 0]); B.put(M.black, xcyl(0.007, 0.007, 0.04, 8), [0.03, y, 0]); }
    B.put(M.rubber, tube([[0, 1.72, 0.03], [0.03, 1.5, 0.06], [0.02, 0.9, 0.04], [0.04, 0.3, 0.06], [0.1, 0.012, 0.16], [0.02, 0.01, 0.3], [-0.1, 0.01, 0.24], [-0.06, 0.01, 0.12]], 0.004, 6, 60));
    B.flush();
    const hd = group(lg, { p: [0, 1.8, 0], r: [0, -Math.PI / 2 - 0.5, 0] }); // local +z is where it shines: into the room, toward the couch
    const tilt = group(hd, { r: [0.28, 0, 0] });
    const P = bucket(tilt);
    P.put(M.black, rbox(0.34, 0.24, 0.045, 0.01, 2), [0, 0, 0]);
    P.put(M.steel, tube([[-0.19, 0, 0], [-0.2, -0.06, -0.03], [-0.1, -0.15, -0.05], [0.1, -0.15, -0.05], [0.2, -0.06, -0.03], [0.19, 0, 0]], 0.007, 8, 40, false, 0.2));
    for (const s of [-1, 1]) P.put(M.black, xcyl(0.016, 0.016, 0.02, 14), [s * 0.185, 0, 0]);
    for (let i = 0; i < 9; i++) P.put(M.blackMatte, rbox(0.3, 0.004, 0.012, 0.001, 1), [0, -0.09 + i * 0.0225, -0.027]); // heat-sink fins
    // barn doors
    P.put(M.blackMatte, rbox(0.33, 0.1, 0.003, 0.001, 1), [0, 0.158, 0.05], [-0.6, 0, 0]);
    P.put(M.blackMatte, rbox(0.33, 0.1, 0.003, 0.001, 1), [0, -0.158, 0.05], [0.6, 0, 0]);
    P.put(M.blackMatte, rbox(0.09, 0.22, 0.003, 0.001, 1), [-0.2, 0, 0.045], [0, -0.75, 0]);
    P.put(M.blackMatte, rbox(0.09, 0.22, 0.003, 0.001, 1), [0.2, 0, 0.045], [0, 0.75, 0]);
    P.flush();
    const [c, g] = canvas(256, 176);
    g.fillStyle = '#2a2018'; g.fillRect(0, 0, 256, 176);
    for (let y = 0; y < 11; y++) for (let x = 0; x < 16; x++) { const warm = (x + y) % 2; g.fillStyle = warm ? '#ffd9a0' : '#fff3e2'; g.beginPath(); g.arc(8 + x * 16, 8 + y * 16, 4.4, 0, TAU); g.fill(); }
    const pm = new THREE.MeshBasicMaterial({ map: tex(c, { wrap: false }), color: new THREE.Color(1.5, 1.32, 1.05) });
    add(tilt, new THREE.PlaneGeometry(0.31, 0.21), pm, { p: [0, 0, 0.0232], cast: false, recv: false });
    ctx.parts.ledPanel = { mat: pm, on: true };
    ctx.hit(lg, { id: 'egg:keylight', label: 'Key light', cursor: 'pointer' });
  }

  // =====================================================================================
  // LIFE
  // =====================================================================================
  ctx.views.videos = { cam: [0.7, 1.5, -0.1], look: [3.6, 1.45, -0.1], fov: 44 };
  const clap = ctx.parts.clapper;
  ctx.tick((t) => {
    // the picture breathes: bounce light and throw follow a slow pseudo-random luminance
    const lum = 0.86 + 0.14 * Math.sin(t * 1.7) * Math.sin(t * 0.63 + 1.2) + 0.05 * Math.sin(t * 7.3);
    const pj2 = ctx.parts.projector, onP = pj2.on ? 1 : 0;
    bounce.intensity = 3.0 * lum * onP;
    coneMat.uniforms.t.value = t; coneMat.uniforms.k.value = lum * onP;
    lensMat.color.setRGB(0.85 * 3.2 * lum * onP + 0.02, 0.92 * 3.2 * lum * onP + 0.02, 3.2 * lum * onP + 0.03);
    lensGlow.material.opacity = 0.55 * lum * onP;
    // on-air box hums; the tally blinks with it
    const rec = ctx.lights.rec, hum = 0.96 + 0.04 * Math.sin(t * 31), k = rec.on ? hum : 0.06;
    rec.mat.color.setScalar(1.35 * k); rec.light.intensity = rec.on ? rec.base * hum : 0;
    const ty = ctx.parts.tally, blink = (t % 1.6) < 1.1 ? 1 : 0.15;
    ty.mat.color.setRGB(3.2 * blink, 0.5 * blink, 0.64 * blink); ty.glow.material.opacity = 0.85 * blink;
    // hologram
    if (holo) {
      const flick = holo.on ? 0.88 + 0.12 * Math.sin(t * 23) * Math.sin(t * 3.1) : 0;
      holo.spin.rotation.y = t * 0.5;
      holo.lineMat.opacity = 0.42 * flick; holo.ptsMat.opacity = 0.8 * flick;
      holo.hcMat.uniforms.t.value = t; holo.hcMat.uniforms.k.value = flick;
      holo.ring.position.y = 0.06 + (0.5 + 0.5 * Math.sin(t * 0.9)) * 0.23; holo.ring.visible = holo.on;
      holo.hg.material.opacity = 0.09 * flick;
    }
    if (clap && clap.snap !== undefined) { // optional: someone set parts.clapper.snap = time of a clap
      const a = t - clap.snap; clap.arm.rotation.z = a < 0.09 ? clap.open * (1 - a / 0.09) : a < 0.6 ? 0 : Math.min(clap.open, (a - 0.6) * 1.2);
    }
  });

  function blobUnder(parent, x, z) { // soft contact under the tripod
    const [c, g] = canvas(64, 64); const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), new THREE.MeshBasicMaterial({ map: tex(c, { wrap: false }), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.003, z); m.renderOrder = 2; parent.add(m);
  }
}

// kuru.js — Kuru's body and face. guide.js flies him around and decides what he says; this file is what he
// looks like and how he feels: a face with a dozen expressions, two small arms that gesture, a springy antenna,
// thruster rings, and lights that take the colour of his mood.
import * as THREE from 'three';
import { rbox, cyl, add, group, sphere, glow, clamp, lerp, TAU, lathe, roundedRectShape, blobShadow, merge, xf } from './kit.js';

const LIME = '#C8FF47', INK = '#07080b';
// eye: rect | arc (^) | shut (‿) | wide | heart | star | spiral       mouth: smile | grin | o | flat | wavy | cat
// arms: [raise forward, swing out] in radians, for his left and right
const REST = [0.1, 0.45];
const MOODS = {
  idle:      { eye: 'rect', mouth: 'smile', led: 0xc8ff47 },
  happy:     { eye: 'arc', mouth: 'grin', blush: 1, led: 0xc8ff47, arms: [[0, 1.15], [0, 1.15]], wiggle: 0.18 },
  excited:   { eye: 'star', mouth: 'grin', blush: 0.6, extra: 'sparkle', led: 0xfff27a, arms: [[0, 2.5], [0, 2.5]], wiggle: 0.3, hop: 1 },
  love:      { eye: 'heart', mouth: 'cat', blush: 1, col: '#FF6B9A', led: 0xff5c8a, arms: [[-2.25, -0.3], [-2.25, -0.3]] },
  proud:     { eye: 'arc', mouth: 'cat', blush: 0.5, extra: 'sparkle', led: 0xc8ff47, arms: [[-0.35, 0.95], [-0.35, 0.95]] },
  curious:   { eye: 'rect', sl: 1.2, sr: 0.78, mouth: 'o', extra: 'q', led: 0x6ea8ff, arms: [REST, [-2.0, -0.28]], lean: 0.22 },
  thinking:  { eye: 'rect', open: 0.78, look: [0.75, -0.85], mouth: 'flat', extra: 'dots', led: 0xffb347, arms: [REST, [-2.0, -0.28]], lean: -0.14 },
  focused:   { eye: 'rect', open: 0.6, brow: 0.55, mouth: 'flat', led: 0xc8ff47, arms: [[0.95, 0.3], [0.95, 0.3]] },
  surprised: { eye: 'wide', mouth: 'o', extra: 'bang', led: 0xffffff, arms: [[0, 1.9], [0, 1.9]] },
  wink:      { eye: 'rect', wink: true, mouth: 'grin', blush: 0.4, led: 0xc8ff47, arms: [REST, [0, 1.3]] },
  sleepy:    { eye: 'shut', mouth: 'flat', extra: 'zzz', col: '#8FB6FF', led: 0x3d5f9e, arms: [[0, 0.1], [0, 0.1]], nod: 0.2, sink: 0.05 },
  dizzy:     { eye: 'spiral', mouth: 'wavy', led: 0xffb347, arms: [[0, 1.4], [0, 1.4]], wiggle: 0.35, wobble: 0.14 },
  music:     { eye: 'shut', mouth: 'smile', blush: 0.4, extra: 'note', led: 0xc8ff47, arms: [[0, 0.85], [0, 0.85]], sway: 0.13 },
};

export function buildKuru(ctx, room) {
  const k = group(room, { name: 'kuru', p: [0.0, 1.3, 1.2] });
  const tilt = group(k);
  const shell = new THREE.MeshPhysicalMaterial({ color: 0xc4bdab, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.25, envMapIntensity: 0.8 });   // a shade off white: pure white bleaches out beside the screens
  const trim = new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: 0.45, metalness: 0.4 });
  const ledMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xc8ff47).multiplyScalar(1.3) });   // every accent light on him shares this
  const o = { cast: false };

  // ---- body: the shell, a dark visor, and the hardware that makes him read as a built thing ----
  add(tilt, rbox(0.172, 0.142, 0.132, 0.058, 8), shell, o);
  add(tilt, rbox(0.14, 0.092, 0.02, 0.034, 6), trim, { p: [0, 0.004, 0.06], ...o });                                             // visor
  add(tilt, merge([
    xf(new THREE.TorusGeometry(0.05, 0.008, 8, 36), { p: [0, -0.07, 0], r: [Math.PI / 2, 0, 0] }),                              // thruster ring
    lathe([[0.03, -0.06], [0.047, -0.066], [0.052, -0.073], [0.045, -0.08], [0.03, -0.082]], 32),                               // the skirt it sits on
    xf(cyl(0.011, 0.014, 0.009, 16), { p: [0.03, 0.0725, -0.01] }),                                                             // antenna socket
    xf(cyl(0.017, 0.017, 0.01, 18), { p: [-0.086, 0, -0.005], r: [0, 0, Math.PI / 2] }), xf(cyl(0.017, 0.017, 0.01, 18), { p: [0.086, 0, -0.005], r: [0, 0, Math.PI / 2] }),   // fin hubs
    ...[0, 1, 2, 3].map((i) => xf(rbox(0.05, 0.0035, 0.003, 0.001, 1), { p: [0, 0.03 - i * 0.008, -0.0665] })),                 // vents on his back
    ...[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sy]) => xf(cyl(0.0035, 0.0035, 0.002, 8), { p: [sx * 0.058, sy * 0.045, 0.062], r: [Math.PI / 2, 0, 0] })),   // screw heads
  ]), trim, o);
  add(tilt, merge([
    xf(new THREE.TorusGeometry(0.0405, 0.002, 6, 36), { p: [0, -0.0815, 0], r: [Math.PI / 2, 0, 0] }),                          // a thin lit ring inside the thruster
    xf(new THREE.TorusGeometry(0.0125, 0.0014, 6, 20), { p: [0.03, 0.0775, -0.01], r: [Math.PI / 2, 0, 0] }),                   // and one round the antenna socket
  ]), ledMat, o);
  add(tilt, rbox(0.03, 0.01, 0.002, 0.001, 1), new THREE.MeshStandardMaterial({ color: 0xb08a48, metalness: 1, roughness: 0.35 }), { p: [0, -0.02, -0.0665], ...o });   // serial plate
  const jet = add(tilt, cyl(0.036, 0.024, 0.012, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xc8ff47).multiplyScalar(1.6) }), { p: [0, -0.076, 0], ...o });
  const under = glow(tilt, 0xc8ff47, 0.22, [0, -0.11, 0], 0.35);
  // rings of light that fall away from the thruster: the thing actually holding him up
  const rings = [0, 1, 2].map(() => add(tilt, new THREE.TorusGeometry(0.034, 0.0022, 6, 28), new THREE.MeshBasicMaterial({ color: 0xc8ff47, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }), { r: [Math.PI / 2, 0, 0], ...o }));

  // ---- antenna on a spring ----
  const ant = group(tilt, { p: [0.03, 0.075, -0.01] });
  add(ant, cyl(0.0022, 0.003, 0.05, 6), trim, { p: [0, 0.025, 0], ...o });
  const tipMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3b4e).multiplyScalar(1.6) });
  add(ant, sphere(0.0085, 12, 10), tipMat, { p: [0, 0.054, 0], ...o });
  const tipGlow = glow(ant, 0xff3b4e, 0.07, [0, 0.054, 0], 0.6);

  // ---- fins (they flap) with a light strip each ----
  const fins = [];
  for (const sx of [-1, 1]) {
    const f = group(tilt, { p: [sx * 0.086, 0.0, -0.005] });
    add(f, rbox(0.014, 0.05, 0.07, 0.007, 3), shell, { p: [sx * 0.012, 0, 0], ...o });
    add(f, rbox(0.004, 0.034, 0.05, 0.002, 1), ledMat, { p: [sx * 0.0205, 0, 0], ...o });
    fins.push(f);
  }

  // ---- arms: a shoulder ball, a short arm and a mitten. They hang by default and gesture with his mood ----
  const arms = [];
  for (const sx of [-1, 1]) {
    const a = group(tilt, { p: [sx * 0.079, -0.041, 0.016] });
    add(a, sphere(0.0105, 12, 10), trim, o);
    add(a, new THREE.CapsuleGeometry(0.0078, 0.026, 4, 12), shell, { p: [0, -0.023, 0], ...o });
    add(a, sphere(0.0128, 14, 10), trim, { p: [0, -0.047, 0], s: [1, 1.08, 0.9], ...o });
    a.rotation.order = 'ZXY';
    arms.push({ g: a, sx, x: REST[0], out: REST[1] });
  }

  // ---- the face: a rounded screen under a pane of glass ----
  const F = { want: 'idle', shown: 'idle', k: 1, lx: 0, ly: 0, ex: 0, ey: 0, talk: 0, open: 1, sl: 1, sr: 1, brow: 0, blush: 0, last: 0, blinkAt: 2.5, blinkEnd: 0, temp: null, until: 0 };
  const star = (g, R, r, n, rot) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + (i / (n * 2)) * TAU, q = i % 2 ? r : R; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fill(); };
  const face = ctx.screens.add('kuru', 352, 224, (g, t, w, h) => {
    const dt = clamp(t - F.last, 0, 0.1); F.last = t;
    // a change of expression goes through a blink: eyes close, swap, open
    if (F.shown !== F.want) { F.k -= dt * 12; if (F.k <= 0) { F.k = 0; F.shown = F.want; } } else F.k = Math.min(1, F.k + dt * 12);
    const M = MOODS[F.shown] || MOODS.idle, ease = Math.min(1, dt * 10);
    for (const [key, def] of [['open', 1], ['sl', 1], ['sr', 1], ['brow', 0], ['blush', 0]]) F[key] += ((M[key] ?? def) - F[key]) * ease;
    F.ex += ((M.look ? M.look[0] : F.lx) * 24 - F.ex) * Math.min(1, dt * 8); F.ey += ((M.look ? M.look[1] : F.ly) * 14 - F.ey) * Math.min(1, dt * 8);
    if (t > F.blinkAt) { F.blinkEnd = t + 0.13; F.blinkAt = t + 2 + Math.random() * 3.5; }
    const blink = t < F.blinkEnd, col = M.col || LIME, ex = F.ex, ey = F.ey;
    g.fillStyle = INK; g.fillRect(0, 0, w, h);
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const sx of [-1, 1]) {
      let type = M.eye; if (M.wink && sx > 0) type = 'arc';
      if (blink && (type === 'rect' || type === 'wide')) type = 'line';
      const sc = sx < 0 ? F.sl : F.sr;
      g.save(); g.translate(w / 2 + sx * 68 + ex, h * 0.44 + ey); g.scale(sc, sc * Math.max(0.07, F.k));
      g.fillStyle = col; g.strokeStyle = col; g.lineWidth = 17;
      if (type === 'rect') {
        const hh = 68 * F.open;
        g.beginPath(); g.roundRect(-24, -hh / 2, 48, hh, Math.min(22, hh / 2)); g.fill();
        g.fillStyle = INK;
        if (F.brow > 0.03) { g.beginPath(); g.moveTo(-32, -hh / 2 - 3); g.lineTo(32, -hh / 2 - 3); g.lineTo(sx < 0 ? 32 : -32, -hh / 2 + hh * F.brow * 0.7); g.closePath(); g.fill(); }   // a lid that slants down toward the middle: determined
        if (hh > 34) { g.beginPath(); g.arc(8 + ex * 0.2, -hh * 0.2, 8, 0, 7); g.fill(); }
      } else if (type === 'line') { g.beginPath(); g.moveTo(-26, 0); g.lineTo(26, 0); g.stroke(); }
      else if (type === 'arc') { g.beginPath(); g.arc(0, 16, 30, Math.PI * 1.12, Math.PI * 1.88); g.stroke(); }
      else if (type === 'shut') { g.beginPath(); g.arc(0, -16, 30, Math.PI * 0.14, Math.PI * 0.86); g.stroke(); }
      else if (type === 'wide') { g.beginPath(); g.arc(0, 0, 32, 0, 7); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(ex * 0.3, ey * 0.3, 12, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(ex * 0.3 + 5, ey * 0.3 - 5, 3.5, 0, 7); g.fill(); }
      else if (type === 'heart') { const s = 31 * (1 + 0.09 * Math.sin(t * 8)); g.beginPath(); g.moveTo(0, s * 0.92); g.bezierCurveTo(-s * 1.5, -s * 0.1, -s * 0.75, -s * 1.15, 0, -s * 0.4); g.bezierCurveTo(s * 0.75, -s * 1.15, s * 1.5, -s * 0.1, 0, s * 0.92); g.fill(); }
      else if (type === 'star') star(g, 36 + Math.sin(t * 9 + sx) * 3, 12, 4, t * 1.6 * sx);
      else if (type === 'spiral') { g.lineWidth = 8; g.beginPath(); for (let a = 0; a < 10.4; a += 0.25) { const r = a * 3.1, q = a * sx + t * 7 * sx; g[a ? 'lineTo' : 'moveTo'](Math.cos(q) * r, Math.sin(q) * r); } g.stroke(); }
      g.restore();
    }
    if (F.blush > 0.02) { g.fillStyle = `rgba(255,107,154,${(0.5 * F.blush).toFixed(3)})`; for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(w / 2 + sx * 112 + ex, h * 0.67 + ey, 21, 11, 0, 0, 7); g.fill(); } }
    // mouth: whatever the mood, it moves when he talks
    const mx = w / 2 + ex * 0.6, my = h * 0.77 + ey * 0.5, mouth = F.talk > 0 ? 'talk' : M.mouth;
    g.fillStyle = col; g.strokeStyle = col; g.lineWidth = 9; g.beginPath();
    if (mouth === 'talk') { const m = 7 + Math.abs(Math.sin(t * 17)) * 17; g.roundRect(mx - 16, my - m / 2, 32, m, 7); g.fill(); }
    else if (mouth === 'grin') { g.arc(mx, my - 11, 22, 0, Math.PI); g.closePath(); g.fill(); }
    else if (mouth === 'o') { g.ellipse(mx, my - 2, 8, 10, 0, 0, 7); g.stroke(); }
    else if (mouth === 'flat') { g.moveTo(mx - 14, my); g.lineTo(mx + 14, my); g.stroke(); }
    else if (mouth === 'wavy') { for (let i = 0; i <= 12; i++) g[i ? 'lineTo' : 'moveTo'](mx - 24 + i * 4, my + Math.sin(i * 1.1 + t * 9) * 5); g.stroke(); }
    else if (mouth === 'cat') { g.arc(mx - 10, my - 8, 10, Math.PI * 0.08, Math.PI * 0.95); g.stroke(); g.beginPath(); g.arc(mx + 10, my - 8, 10, Math.PI * 0.05, Math.PI * 0.92); g.stroke(); }
    else { g.arc(mx, my - 9, 18, Math.PI * 0.2, Math.PI * 0.8); g.stroke(); }
    // the little marks that float beside his head
    const X = M.extra; g.fillStyle = col; g.strokeStyle = col;
    if (X === 'q' || X === 'bang') { g.font = '700 58px Archivo, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(w * 0.9, h * 0.22 + Math.sin(t * 5) * 4); g.rotate(0.2); g.fillText(X === 'q' ? '?' : '!', 0, 0); g.restore(); }
    else if (X === 'zzz') { g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 3; i++) { const p = (t * 0.45 + i / 3) % 1; g.globalAlpha = Math.sin(p * Math.PI); g.font = `700 ${Math.round(20 + p * 30)}px Archivo, Arial, sans-serif`; g.fillText('z', w * 0.76 + p * 46, h * 0.36 - p * 62); } g.globalAlpha = 1; }
    else if (X === 'dots') { const n = Math.floor(t * 3) % 4; for (let i = 0; i < 3; i++) { g.globalAlpha = i < n ? 1 : 0.22; g.beginPath(); g.arc(w * 0.78 + i * 20, h * 0.16, 6, 0, 7); g.fill(); } g.globalAlpha = 1; }
    else if (X === 'note') { g.save(); g.translate(w * 0.88, h * 0.24 + Math.sin(t * 4) * 6); g.rotate(Math.sin(t * 2) * 0.2); g.lineWidth = 6; g.beginPath(); g.ellipse(-6, 16, 10, 7.5, -0.4, 0, 7); g.fill(); g.beginPath(); g.moveTo(3, 14); g.lineTo(3, -22); g.lineTo(20, -14); g.stroke(); g.restore(); }
    else if (X === 'sparkle') { for (const [px, py, ph, sz] of [[0.1, 0.2, 0, 15], [0.9, 0.18, 2, 18], [0.88, 0.8, 4, 11]]) { const a = 0.5 + 0.5 * Math.sin(t * 7 + ph); g.globalAlpha = a; g.save(); g.translate(w * px, h * py); star(g, sz * (0.6 + a * 0.4), sz * 0.22, 4, 0); g.restore(); } g.globalAlpha = 1; }
    g.fillStyle = 'rgba(0,0,0,0.17)'; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);   // scan lines: it is a screen
  }, { fps: 30, gain: 1.35 });
  {
    const sg = new THREE.ShapeGeometry(roundedRectShape(0.128, 0.082, 0.029), 10), p = sg.attributes.position, uv = sg.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 0.128 + 0.5, p.getY(i) / 0.082 + 0.5);
    add(tilt, sg, face.mat, { p: [0, 0.004, 0.0705], cast: false, recv: false });
    add(tilt, sg, new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.03, roughness: 0.05, clearcoat: 1, envMapIntensity: 0.9, depthWrite: false }), { p: [0, 0.004, 0.0716], cast: false, recv: false, order: 6 });   // the glass over it
  }
  const shadow = blobShadow(room, 0.34, 0.34, [0, 0, 0], 0.4);   // he casts no real shadow (he would smear it across the room), so a soft one follows him on the floor

  // ---- state ----
  const S = { aw: 0, av: 0, pop: 0, pv: 0, wave: 0, led: new THREE.Color(0xc8ff47), mood: 'idle' };
  const _c = new THREE.Color();
  const K = { root: k, tilt, face: F, dy: 0 };
  K.mood = (name, secs = 1.5) => { if (!MOODS[name]) return; F.temp = name; F.until = ctx.state.t + secs; };   // a passing expression; he returns to his base mood after
  K.wave = (secs = 1.6) => { S.wave = ctx.state.t + secs; };
  K.is = () => F.want;
  // every frame: base = what he would feel left alone; side = which of his sides the thing he is showing is on (0 = nothing)
  K.update = (t, dt, { speed = 0, base = 'idle', side = 0 } = {}) => {
    const want = t < F.until && F.temp ? F.temp : base;
    if (want !== F.want) { F.want = want; S.pv += 2.2; S.av += 5; }                      // a new feeling makes him pop, and sets the antenna wagging
    const M = MOODS[F.want] || MOODS.idle;
    // squash-and-stretch pop, antenna spring
    S.pv += (-190 * S.pop - 13 * S.pv) * dt; S.pop += S.pv * dt;
    const lean = -clamp(speed * 0.22, 0, 0.6);
    S.av += (-130 * (S.aw - lean) - 8 * S.av) * dt; S.aw += S.av * dt;
    ant.rotation.x = S.aw; ant.rotation.z = -0.2 + Math.sin(t * 3.1) * 0.03 + S.aw * 0.3;
    tilt.scale.set(1 - S.pop * 0.5, 1 + S.pop, 1 - S.pop * 0.5);
    // body language
    tilt.rotation.x = clamp(speed * 0.12, 0, 0.45) + Math.sin(t * 1.3) * 0.03 + (M.nod || 0) * (1 + 0.3 * Math.sin(t * 0.9));
    tilt.rotation.z = Math.sin(t * 1.7) * 0.04 + (M.lean || 0) + (M.wobble ? Math.sin(t * 10) * M.wobble : 0) + (M.sway ? Math.sin(t * 2.6) * M.sway : 0);
    K.dy = (M.hop ? Math.abs(Math.sin(t * 9)) * 0.028 : 0) - (M.sink || 0) + (M.sink ? Math.sin(t * 0.8) * 0.01 : 0);
    const flap = 0.25 + Math.min(1, speed * 0.6) * 0.5 + (M.hop ? 0.3 : 0);
    fins[0].rotation.z = 0.25 + Math.sin(t * (7 + speed * 5) * (F.want === 'sleepy' ? 0.3 : 1)) * flap; fins[1].rotation.z = -fins[0].rotation.z;
    // arms
    const waving = t < S.wave;
    arms.forEach((a, i) => {
      let [x, out] = (M.arms || [REST, REST])[i];
      if (side && (F.want === 'idle' || F.want === 'proud') && a.sx === side) { x = -1.25; out = 0.75; }      // presenting: the arm on that side lifts toward the piece
      if (waving && i === 1) { x = -0.2; out = 2.45 + Math.sin(t * 13) * 0.42; }
      if (M.wiggle) out += Math.sin(t * 11 + i * 2) * M.wiggle;
      const e = 1 - Math.exp(-dt * 11);
      a.x += (x - a.x) * e; a.out += (out - a.out) * e;
      a.g.rotation.x = a.x; a.g.rotation.z = a.out * a.sx;
    });
    // lights: thruster, falling rings, antenna tip, and every accent in the colour of his mood
    const party = ctx.state.party ? 1 : 0;
    S.led.lerp(_c.setHex(M.led || 0xc8ff47), 1 - Math.exp(-dt * 6));
    if (party) S.led.setHSL((t * 0.5) % 1, 1, 0.56);
    ledMat.color.copy(S.led).multiplyScalar(0.95);
    jet.material.color.copy(S.led).multiplyScalar(1.3 + Math.min(1.2, speed * 0.5)); under.material.color.copy(S.led); under.material.opacity = 0.28 + Math.min(0.4, speed * 0.2);
    rings.forEach((r, i) => { const p = (t * (1.3 + speed * 0.5) + i / 3) % 1; r.position.y = -0.088 - p * 0.085; r.scale.setScalar(1 - p * 0.5); r.material.color.copy(S.led); r.material.opacity = (1 - p) * (0.32 + Math.min(0.45, speed * 0.25)) * (F.want === 'sleepy' ? 0.4 : 1); });
    const pulse = F.talk > 0 ? 0.6 + 0.4 * Math.sin(t * 14) : 0.5 + 0.2 * Math.sin(t * 2);
    tipMat.color.setRGB(1.6 * pulse + 0.3, 0.37 * pulse, 0.49 * pulse); tipGlow.material.opacity = 0.25 + pulse * 0.5;
    // floor shadow
    const hgt = k.position.y;
    shadow.position.set(k.position.x, 0.004, k.position.z); shadow.scale.setScalar((0.8 + hgt * 0.35) * k.scale.x); shadow.material.opacity = 0.38 * clamp(1 - (hgt - 0.4) / 2.3, 0.12, 1);
  };
  return K;
}

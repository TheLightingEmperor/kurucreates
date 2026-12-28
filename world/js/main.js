// main.js: boot, player, camera, frame loop. The world is the sheet of stamps in land.js + districts.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { InkPass, ink, glow } from './ink.js';
import { Karan, damp, dampAngle } from './karan.js';
import { Solids, Build, seeded, clamp, lerp, smooth, TW, TH, TAU, C, paint, text } from './kit.js';
import { buildLand, Tram, GRID, cell, under, DROP } from './land.js';
import { BUILD, PRINT, NAMES, robot } from './districts.js';
import { Crows } from './crows.js';
import { ITEMS, byZone } from '../../room/js/content.js';
import { initUI } from './ui.js';
import { initAudio } from './audio.js';

const Q = new URLSearchParams(location.search), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = Q.has('phone') || (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820);
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene(); scene.background = new THREE.Color(C.mari);
const camera = new THREE.PerspectiveCamera(52, 1, 0.25, 520), post = new InkPass(renderer, phone);
scene.add(new THREE.AmbientLight(new THREE.Color(0.70, 0.62, 0.78), Math.PI)); const sun = new THREE.DirectionalLight(new THREE.Color(0.36, 0.41, 0.26), Math.PI); sun.castShadow = true; sun.shadow.mapSize.setScalar(phone ? 1024 : 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06; scene.add(sun, sun.target); const SUN = V(-0.42, 1, 0.52).normalize();

const draco = new DRACOLoader().setDecoderPath('/room/vendor/three/addons/libs/draco/gltf/'), loader = new GLTFLoader().setDRACOLoader(draco), texs = new Map(), vids = [];
const W = window.__world = {
  THREE, scene, camera, phone, calm, solids: new Solids(), spots: [], d: {}, visited: new Set(JSON.parse(localStorage.getItem('stamps') || '[]')), items: byZone, ITEMS, NAMES, cell, state: { mode: 'load', t: 0 },
  glb: (n) => loader.loadAsync(`/world/models/${n}.glb`),
  tex(u, size) { if (texs.has(u)) return texs.get(u); let t; if (/\.svg$/.test(u)) { const c = document.createElement('canvas'); c.width = c.height = size || 256; t = new THREE.CanvasTexture(c); const i = new Image(); i.onload = () => { const k = Math.min(c.width / i.width, c.height / i.height) || 1; c.getContext('2d').drawImage(i, (c.width - i.width * k) / 2, (c.height - i.height * k) / 2, i.width * k, i.height * k); t.needsUpdate = true; }; i.src = u; } else t = new THREE.TextureLoader().load(u); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; texs.set(u, t); return t; },
  video(u, at, r) { const v = document.createElement('video'); Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'none', src: u }); const t = new THREE.VideoTexture(v); t.colorSpace = THREE.SRGBColorSpace; vids.push({ v, at, r }); return t; },
};

// ---------- districts ----------
function district(id) {
  const c = cell(id), o = new THREE.Group(); o.position.set(c.x, 0, c.z); scene.add(o); const ticks = [], n = GRID.flat().indexOf(id);
  const S = { list: W.solids.list, box: (x, z, ...a) => W.solids.box(c.x + x, c.z + z, ...a), cyl: (x, z, ...a) => W.solids.cyl(c.x + x, c.z + z, ...a) };
  const d = W.d[id] = { id, o, S, W, at: V(c.x, 0, c.z), rnd: seeded(n * 97 + 13), ticks, tick: (f) => ticks.push(f), b: new Build(o), up: 0, spot(x, z, r, e) { const s = { ...e, x: c.x + x, z: c.z + z, r, d: id }; W.spots.push(s); return s; } };
  const wait = BUILD[id](d); const m = d.b.bake(); d.main = m; if (wait?.then) wait.then(() => { d.b.bake(); }, (e) => console.warn(id, e)); return d;
}

// ---------- player ----------
const P = W.player = { pos: V(0, 0, 0), vel: V(), yaw: Math.PI, speed: 0, grounded: true, vy: 0, goal: null, ride: null, frozen: false, radius: 0.34, input: { x: 0, y: 0, run: false, jump: false }, last: V() };
const cam = W.cam = { yaw: 0, pitch: 0.12, dist: phone ? 7.4 : 6.6, tgt: V(), held: 0, blend: 1, from: null, map: 0 };
let karan, twin, bike, tram, crows, marker;
const camDir = V(), tmp = V(), tmp2 = V();

function moveWalk(dt) {
  const I = P.input; let mx = I.x, my = I.y, run = I.run, mag = Math.min(1, Math.hypot(mx, my));
  if (mag > 0.05) { P.goal = null; const a = cam.yaw - Math.atan2(mx, my); tmp.set(Math.sin(a), 0, Math.cos(a)); }
  else if (P.goal) { tmp.set(P.goal.x - P.pos.x, 0, P.goal.z - P.pos.z); const L = tmp.length(); run = L > 9; if (L < (P.goal.near || 0.35) || (P.goal.t += dt) > 14 || (P.goal.t > 0.6 && P.stuck > 0.5)) { const g = P.goal; P.goal = null; mag = 0; if (g.then && L < (g.near || 0.35) + 2.5) g.then(); } else { mag = Math.min(1, L / 1.2 + 0.3); tmp.normalize(); } } else mag = 0;
  const wade = P.wet ? 0.55 : 1, max = (run ? 8.4 : 5.0) * wade, want = mag * max, was = P.speed;
  P.speed = damp(P.speed, want, want > P.speed ? 7 : 10, dt); let turn = 0;
  if (mag > 0.02) { const y = Math.atan2(tmp.x, tmp.z), o = P.yaw; P.yaw = dampAngle(P.yaw, y, 11, dt); turn = Math.atan2(Math.sin(P.yaw - o), Math.cos(P.yaw - o)) / dt; }
  P.vel.set(Math.sin(P.yaw) * P.speed, 0, Math.cos(P.yaw) * P.speed); P.last.copy(P.pos); P.pos.addScaledVector(P.vel, dt); P.landed = 0;
  settle(dt, P.radius, I.jump && P.grounded); if (I.jump) I.jump = false;
  const real = Math.hypot(P.pos.x - P.last.x, P.pos.z - P.last.z) / dt; P.stuck = real < P.speed * 0.3 && P.speed > 1 ? (P.stuck || 0) + dt : 0;
  return { speed: Math.min(P.speed, real + 0.6), turn, grounded: P.grounded, vy: P.vy, landed: P.landed, accel: (P.speed - was) / dt };
}
function settle(dt, r, jump) {
  P.vy -= 21 * dt; if (jump) { P.vy = 7.4; P.grounded = false; W.sfx?.('jump'); }
  const on = under(P.pos.x, P.pos.z), w = on && W.d[on]?.water; P.base = on ? 0 : -DROP; P.wet = false; if (w) { const a = W.d[on].at, k = ((P.pos.x - a.x - w.x) / w.a) ** 2 + ((P.pos.z - a.z - w.z) / w.b) ** 2; if (k < 1) { P.base = -0.42 * smooth(0, 0.25, 1 - k); P.wet = k < 0.9; } }
  const q = { x: P.pos.x, y: P.pos.y, z: P.pos.z, base: P.base }, f = W.solids.solve(q, r); P.pos.x = q.x; P.pos.z = q.z; P.bump = q.hit;
  const ny = P.pos.y + P.vy * dt; if (ny <= f + 0.001 || (P.grounded && P.vy <= 0 && ny - f < 0.3)) { if (!P.grounded && P.vy < -2.5) { P.landed = -P.vy; W.sfx?.('land'); } P.slope = P.grounded ? (f - P.pos.y) / dt : 0; P.pos.y = P.grounded ? damp(P.pos.y, f, 22, dt) : f; if (Math.abs(P.pos.y - f) < 0.004) P.pos.y = f; P.vy = Math.max(P.vy, 0) * 0; P.grounded = true; } else { if (P.grounded && P.ride && P.slope > 1.5) P.vy = Math.min(9, P.slope * 0.95); P.grounded = false; P.pos.y += P.vy * dt; }
}

// ---------- the scrambler ----------
const RIDE = { lean: 0.36, hip: V(0, 0.99, -0.22), handL: V(0.33, 1.25, 0.21), handR: V(-0.33, 1.25, 0.21), footL: V(0.2, 0.42, -0.08), footR: V(-0.2, 0.42, -0.08) };
async function loadBike() {
  const g = await W.glb('bike'), root = new THREE.Group(), lean = new THREE.Group(), parts = {}; root.add(lean); g.scene.updateMatrixWorld(true);
  g.scene.traverse((m) => { if (!m.isMesh) return; const n = (m.name && !/^mesh/i.test(m.name) ? m.name : m.parent.name).replace(/_.*/, ''); m.material = ink(0xffffff, { vertexColors: true, side: 2 }); m.castShadow = m.receiveShadow = true; parts[n] = m; });
  const get = (n) => parts[n]; const st = new THREE.Group(); st.position.set(0, 0.983, 0.499); const ax = V(0, 0.9063, -0.4226).normalize(); // the real steering axis, at its real rake
  const put = (m, to, off) => { const w = new THREE.Matrix4().copy(m.matrixWorld); to.add(m); w.decompose(m.position, m.quaternion, m.scale); m.position.sub(off); };
  put(get('body'), lean, V()); put(get('wheelR'), lean, V()); put(get('steer'), st, st.position); put(get('wheelF'), st, st.position); lean.add(st);
  const a = W.d.scrambler.at; bike = W.bike = { root, lean, st, ax, wf: get('wheelF'), wr: get('wheelR'), v: 0, s: 0, roll: 0, home: V(a.x, 0.14, a.z + 1), pos: V(a.x, 0.14, a.z + 1), yaw: -0.7, spin: 0, solid: W.solids.box(0, 0, 0.7, 2.2, 1.2) }; scene.add(root); placeBike();
  bike.spot = { id: 'ride', name: 'Wasteland Scrambler', do: 'Ride it', r: 2.5, d: 'scrambler', x: 0, z: 0 }; W.spots.push(bike.spot); placeBike();
}
function placeBike() { bike.root.position.copy(bike.pos); bike.root.rotation.y = bike.yaw; if (bike.spot) { bike.spot.x = bike.pos.x; bike.spot.z = bike.pos.z; } const s = bike.solid; s.x = bike.pos.x; s.z = bike.pos.z; s.c = Math.cos(bike.yaw); s.s = Math.sin(bike.yaw); s.y0 = bike.pos.y; s.y1 = bike.pos.y + 1.2; s.off = P.ride === 'bike'; if (P.ride !== 'bike') bike.lean.rotation.z = 0.16; }
W.mount = () => { if (!bike || W.d.scrambler.busy) return; P.ride = 'bike'; P.goal = null; P.pos.copy(bike.pos); P.yaw = bike.yaw; bike.v = 0; P.radius = 0.62; bike.solid.off = true; W.sfx?.('start'); W.ui.ride(true); cam.held = 0; };
W.dismount = () => { if (P.ride === 'bike') { bike.pos.copy(P.pos); bike.yaw = P.yaw; P.ride = null; bike.v = 0; placeBike(); P.radius = 0.34; const s = Math.cos(P.yaw), c = -Math.sin(P.yaw); P.pos.x += s * 1.05; P.pos.z += c * 1.05; W.sfx?.('stop'); } if (P.ride === 'tram') { P.ride = null; tram.rider = null; const cr = tram.cars[1]; tmp.set(2.6, 0, 0).applyMatrix4(cr.matrixWorld); P.pos.set(tmp.x, 0, tmp.z); } P.speed = 0; karan.root.rotation.set(0, P.yaw, 0); W.ui.ride(false); };
W.board = () => { P.ride = 'tram'; P.goal = null; tram.rider = P; W.sfx?.('bell', P.pos); W.ui.ride(true, 'tram'); };
function moveBike(dt) {
  const I = P.input, B = bike; let gas = I.y, st = -I.x; if (W.touch && Math.hypot(I.x, I.y) > 0.12) { const a = cam.yaw - Math.atan2(I.x, I.y); let e = a - P.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); gas = Math.min(1, Math.hypot(I.x, I.y)) * (Math.abs(e) > 2.3 && B.v < 2 ? -1 : 1); st = clamp(e * 1.6, -1, 1); }
  const top = I.run ? 24 : 17; B.v += gas > 0 ? gas * (P.grounded ? 9.5 : 1) * dt * (1 - Math.max(0, B.v) / top) * 1.6 : gas * (B.v > 0 ? 19 : 6) * dt; B.v -= Math.sign(B.v) * Math.min(Math.abs(B.v), (gas ? 0.6 : 2.6) * dt); B.v = clamp(B.v, -4, top); if (P.wet) B.v = damp(B.v, clamp(B.v, -3, 5), 3, dt);
  B.s = damp(B.s, st, 7, dt); const grip = 2.35 / (1 + Math.abs(B.v) * 0.075), rate = B.s * grip * clamp(B.v / 3.4, -1, 1); if (P.grounded) P.yaw += rate * dt; else P.yaw += rate * 0.25 * dt;
  P.vel.set(Math.sin(P.yaw) * B.v, 0, Math.cos(P.yaw) * B.v); P.last.copy(P.pos); P.pos.addScaledVector(P.vel, dt); P.landed = 0; settle(dt, P.radius, I.jump && P.grounded && B.v > 3); I.jump = false; const real = Math.hypot(P.pos.x - P.last.x, P.pos.z - P.last.z) / dt; if (P.bump && real < Math.abs(B.v) * 0.75) { if (Math.abs(B.v) > 7) W.sfx?.('thud'); B.v = Math.sign(B.v) * real * 0.6; }
  P.speed = Math.abs(B.v); B.roll = damp(B.roll, clamp(-rate * B.v * 0.052, -0.62, 0.62), 7, dt); B.pitch = damp(B.pitch || 0, P.grounded ? clamp(-(P.slope || 0) / Math.max(4, B.v), -0.4, 0.4) - (gas > 0 && B.v < 5 ? 0.07 : 0) + (gas < 0 && B.v > 3 ? 0.05 : 0) : clamp(-P.vy * 0.03, -0.25, 0.3), 9, dt);
  B.pos.copy(P.pos); B.yaw = P.yaw; B.root.position.copy(P.pos); B.root.rotation.set(B.pitch, P.yaw, 0, 'YXZ'); B.lean.rotation.z = B.roll; B.st.quaternion.setFromAxisAngle(B.ax, B.s * 0.42 / (1 + B.v * 0.09)); const w = B.v / 0.40 * dt; B.wf.rotateOnAxis(tmp.set(1, 0, 0), w); B.wr.rotateOnAxis(tmp, w); if (B.spot) { B.spot.x = P.pos.x; B.spot.z = P.pos.z; }
  karan.root.position.copy(P.pos); karan.root.rotation.set(B.pitch, P.yaw, 0, 'YXZ'); karan.root.rotateZ(B.roll); W.engine = { v: B.v, gas: Math.max(0, gas) };
}

// ---------- travel by crow ----------
W.travel = (id, after) => {
  if (crows.busy) return; const d = W.d[id]; if (!d) return; if (P.ride) W.dismount(); const a = d.at; const B = W.landing(id), far = P.pos.distanceTo(B) > 14; P.frozen = true; P.goal = null; karan.play('snap', 1.1); W.sfx?.('snap');
  setTimeout(() => { crows.carry(P.pos, B, () => { karan.root.visible = false; if (far) { cam.jump = true; } P.pos.copy(B); P.yaw = Math.PI; P.speed = 0; }, () => { karan.root.visible = true; P.frozen = false; after?.(); }); W.sfx?.('caw'); }, 400);
  if (cam.map) W.map(false);
};
W.vanish = () => { if (crows.busy) return; P.frozen = true; karan.play('snap', 1.1); W.sfx?.('snap'); P.yaw = 0; const B = P.pos.clone(); setTimeout(() => { crows.carry(P.pos, B, () => { karan.root.visible = false; }, () => { karan.root.visible = true; P.frozen = false; karan.play('cheer', 1.2); }); W.sfx?.('caw'); }, 400); };
W.landing = (id) => { const a = W.d[id].at, L = { home: [0, 10.5], avatars: [0, 6.5], karasu: [0, 13], agents: [0, 12.5], films: [0, 12], vanraj: [0, 12.6], scrambler: [2.2, 7], kabe: [0, 9], minna: [1.8, 7.2], island: [0.5, 8], dakiya: [0, 11] }[id] || [0, 9]; return V(a.x + L[0], 0, a.z + L[1]); };
W.go = (s) => { P.goal = { x: s.x, z: s.z, near: Math.max(0.8, s.r * 0.72), t: 0, then: () => W.act(s) }; };

// ---------- cancelled stamps ----------
const marks = {}; let markTex;
function postmark(id, quiet) {
  if (marks[id]) return; markTex ||= paint(10, 6, 40, (g) => { g.strokeStyle = g.fillStyle = 'rgba(26,16,36,.86)'; g.lineWidth = 0.17; for (const r of [2.6, 1.75]) { g.beginPath(); g.arc(3, 3, r, 0, TAU); g.stroke(); } for (let i = 0; i < 5; i++) { g.beginPath(); for (let x = 5.4; x < 9.8; x += 0.1) g.lineTo(x, 1.2 + i * 0.9 + Math.sin(x * 2.6) * 0.17); g.stroke(); } const d = new Date(); text(g, d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }).toUpperCase(), 3, 2.98, 0.82, 'rgba(26,16,36,.9)', { a: 'center' }); text(g, String(d.getFullYear()), 3, 3.85, 0.82, 'rgba(26,16,36,.9)', { a: 'center' }); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 5.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: markTex, transparent: true, depthWrite: false })); const c = cell(id); m.position.set(c.x + 6.6, 0.024, c.z + 13.1); m.rotation.y = 0.16; scene.add(m); marks[id] = { m, t: quiet ? 9 : 0 };
}
function visit(id) { if (W.visited.has(id)) return; W.visited.add(id); localStorage.setItem('stamps', JSON.stringify([...W.visited])); postmark(id); W.sfx?.('thunk'); W.ui.count(); if (W.visited.size === 16) setTimeout(() => { karan.play('cheer', 3); W.ui.say('full'); W.sfx?.('fanfare'); }, 900); }

// ---------- camera ----------
W.map = (on) => { on = on ?? !cam.map; if (cam.map === +on) return; cam.map = +on; cam.k = 0; cam.fromP = camera.position.clone(); cam.fromQ = camera.quaternion.clone(); cam.blend = 0; W.ui.map(on); };
const mapPose = (p, q) => { const a = camera.aspect, tall = a < 0.95, H = 16 + Math.max(TH * 4 * 1.12, (TW * 4 * (tall ? 1.06 : 1.12)) / a) / 2 / Math.tan(camera.fov * Math.PI / 360); const hw = H * Math.tan(camera.fov * Math.PI / 360) * a, off = tall ? 0 : Math.max(0, hw - TW * 2 - 9); const ik = tall ? (W.introK || 0) : 0, H2 = H * (1 + ik * 0.12); p.set(-(W.introK || 0) * off, H2 * 0.985, H2 * 0.13 + 2 - ik * H2 * 0.27); const e = tmp2.set(p.x, 0, 2 - ik * H2 * 0.27); const m = new THREE.Matrix4().lookAt(p, e, V(0, 1, 0)); q.setFromRotationMatrix(m); };
const P0 = V(), Q0 = new THREE.Quaternion(), P1 = V(), Q1 = new THREE.Quaternion(), eye = V();
function followPose(dt) {
  const ride = P.ride === 'bike', tr = P.ride === 'tram'; cam.held = Math.max(0, cam.held - dt); const moving = P.speed > 0.8;
  if (tr) cam.yaw = cam.held ? cam.yaw : dampAngle(cam.yaw, P.yaw + Math.PI * 0 + 0.9, 1.2, dt); else if (moving && !cam.held && !P.frozen) { const back = P.yaw, diff = Math.atan2(Math.sin(back - cam.yaw), Math.cos(back - cam.yaw)); const k = ride ? 3.2 : (Math.abs(diff) > 2.4 ? 0.15 : 0.85) * (W.touch ? 1.5 : 1); cam.yaw = dampAngle(cam.yaw, back, k, dt); if (ride) cam.pitch = damp(cam.pitch, 0.13, 1.2, dt); }
  const base = ride ? 7.6 + P.speed * 0.13 : tr ? 12 : cam.dist, dist = cam.dd = damp(cam.dd || base, base * (cam.zoom || 1), 4, dt);
  tmp.set(P.pos.x, P.pos.y + (ride ? 1.35 : tr ? 2 : 1.35), P.pos.z); if (cam.jump) { cam.tgt.copy(tmp); cam.jump = false; cam.yaw = Math.PI; } cam.tgt.x = damp(cam.tgt.x, tmp.x, 14, dt); cam.tgt.z = damp(cam.tgt.z, tmp.z, 14, dt); cam.tgt.y = damp(cam.tgt.y, tmp.y, 7, dt);
  const cp = Math.cos(cam.pitch), side = W.ui?.panelOpen && innerWidth > 900 ? 1 : 0; cam.side = damp(cam.side || 0, side, 4, dt);
  P0.set(cam.tgt.x - Math.sin(cam.yaw) * cp * dist, Math.max(cam.tgt.y + Math.sin(cam.pitch) * dist, (under(P.pos.x, P.pos.z) ? 0 : -DROP) + 0.35), cam.tgt.z - Math.cos(cam.yaw) * cp * dist);
  // never put a wall between the camera and Karan
  let clear = 1; if (!tr) { for (const o of W.solids.list) { if (o.off || o.r > 40 || (o.t === 0 && o.y1 - o.y0 < 1.6)) continue; const R = o.r + dist; if ((o.x - cam.tgt.x) ** 2 + (o.z - cam.tgt.z) ** 2 > R * R) continue; for (let i = 2; i <= 10; i++) { const k = i / 10; if (k >= clear) break; const x = lerp(cam.tgt.x, P0.x, k) - o.x, z = lerp(cam.tgt.z, P0.z, k) - o.z, y = lerp(cam.tgt.y, P0.y, k); if (y > o.y1 || y < o.y0) continue; if (o.t ? x * x + z * z < (o.r + 0.25) ** 2 : Math.abs(x * o.c - z * o.s) < o.hw + 0.25 && Math.abs(x * o.s + z * o.c) < o.hd + 0.25) { clear = Math.max(0.24, k - 0.1); break; } } } }
  cam.clear = clear < (cam.clear ?? 1) ? damp(cam.clear ?? 1, clear, 16, dt) : damp(cam.clear ?? 1, clear, 2.5, dt); P0.lerpVectors(cam.tgt, P0, cam.clear);
  eye.copy(cam.tgt); eye.y += dist * 0.13 * Math.max(0, 1 - cam.pitch * 1.4); const rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw), s = -cam.side * dist * 0.28; eye.x += rx * s; eye.z += rz * s; P0.x += rx * s; P0.z += rz * s; // make room for the panel
  Q0.setFromRotationMatrix(new THREE.Matrix4().lookAt(P0, eye, V(0, 1, 0)));
}
function updateCamera(dt) {
  followPose(dt); const want = camera.aspect < 0.8 ? 62 : 52; if (Math.abs(camera.fov - want) > 0.1) { camera.fov = want; camera.updateProjectionMatrix(); }
  if (cam.map) mapPose(P0, Q0); if (cam.blend < 1) { cam.blend = Math.min(1, cam.blend + dt / (cam.dur || 1.5)); const k = smooth(0, 1, cam.blend); P1.lerpVectors(cam.fromP, P0, k); Q1.slerpQuaternions(cam.fromQ, Q0, smooth(0.05, 0.95, cam.blend)); camera.position.copy(P1); camera.quaternion.copy(Q1); } else { camera.position.copy(P0); camera.quaternion.copy(Q0); }
}

// ---------- which spot is in reach ----------
let near = null; W.act = (s = near) => { if (!s) { if (P.ride) W.dismount(); return; } if (P.frozen) return;
  if (s.id === 'ride') return P.ride === 'bike' ? W.dismount() : W.mount(); if (s.id === 'tram') return W.board(); if (s.id === 'snap') { P.pos.x = s.x; P.pos.z = s.z; return W.vanish(); } if (s.id === 'room') return W.ui.leave('/room/'); if (P.ride) W.dismount(); P.goal = null; W.ui.open(s.id, s); };
const tramSpot = { id: 'tram', name: 'Minna Line', do: 'Get on board', r: 4 };
function reach() {
  let best = null, bd = 1e9; if (P.ride) { near = W.near = null; return; }
  if (!P.frozen && !cam.map) { for (const s of W.spots) { const d = Math.hypot(P.pos.x - s.x, P.pos.z - s.z) / s.r; if (d < 1 && d < bd) { bd = d; best = s; } } if (!best && tram && tram.stopped && tram.near(P.pos) < 5.4) best = tramSpot; }
  if (best !== near) { near = best; W.near = best; W.ui.prompt(best); }
}

// ---------- frame ----------
const dlg = document.getElementById('player'); let last = 0, zone = null, step = 0, fps = { n: 0, t: 0, lvl: 0 }, dprK = 1; W.clock = 0;
function size() { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, phone ? 1.75 : 2) * dprK, cap = (phone ? 1.5e6 : 3.2e6), k = Math.min(d, Math.sqrt(cap / (w * h))); renderer.setPixelRatio(k); renderer.setSize(w, h, false); post.size(w, h, k); camera.aspect = w / h; camera.updateProjectionMatrix(); } addEventListener('resize', size);
function frame(now) {
  const raw = Math.min(0.1, (now - last) / 1000 || 0.016); last = now; if (dlg.open || W.paused) return; const dt = Math.min(raw, 0.05); W.clock += dt; const t = W.clock;
  let s = { speed: 0, grounded: true };
  if (W.state.mode === 'play') {
    if (!P.frozen) { if (P.ride === 'bike') { moveBike(dt); s = { speed: 0, ride: RIDE, lookYaw: -bike.s * 0.4 }; } else if (P.ride === 'tram') { P.yaw = tram.seat(P.pos); P.speed = 0; } else { const n = Math.max(1, Math.ceil(dt / 0.018)); for (let i = 0; i < n; i++) s = moveWalk(dt / n); } } else { P.speed = 0; }
    if (!P.ride || P.ride === 'tram') { karan.root.position.copy(P.pos); karan.root.rotation.set(0, P.yaw, 0); }
    if (under(P.pos.x, P.pos.z) === null) { const m = Math.max(Math.abs(P.pos.x) - TW * 2, Math.abs(P.pos.z) - TH * 2); if (m > 34 && !crows.busy) { W.ui.say('far'); W.travel('home'); } }
  }
  if (!s.ride && !P.frozen) { const h = near && near.x !== undefined ? near : null; if (h && P.speed < 0.5) { tmp.set(h.x - P.pos.x, 0, h.z - P.pos.z); } if (P.speed < 0.3 && W.pointer) { s.lookYaw = clamp(-W.pointer.x * 0.9 * Math.cos(P.yaw - cam.yaw) * -1, -0.9, 0.9); s.lookPitch = clamp(-W.pointer.y * 0.3, -0.3, 0.3); if (Math.cos(P.yaw - cam.yaw) < 0) s.lookYaw *= 1; } }
  if (P.speed > 1.5 && karan.act?.name === 'wave') karan.act = null;
  karan.update(dt, s); if (!s.ride && P.grounded && P.speed > 1.2) { const k = Math.floor(karan.phase * 2); if (k !== step) { step = k; W.sfx?.(P.wet ? 'splash' : 'step', null, Math.min(1, P.speed / 7)); } }
  tram?.update(dt, P.pos); crows.update(dt, karan.root.visible ? P.pos : null); crows.scale = 1;
  // districts: rise at the start, then only the ones nearby stay lively
  for (const id in W.d) { const d = W.d[id], D = Math.hypot(P.pos.x - d.at.x, P.pos.z - d.at.z), far = D > (phone ? 50 : 78) && !cam.map && W.state.mode === 'play', nearby = Math.abs(P.pos.x - d.at.x) < TW / 2 && Math.abs(P.pos.z - d.at.z) < TH / 2; if (!far || id === 'kabe') for (const f of d.ticks) f(t, dt, nearby, far); }
  if (twin) { const a = W.d.avatars.at, zc = a.z + W.d.avatars.twinZ, on = Math.abs(P.pos.x - a.x) < TW / 2 && P.pos.z > zc && P.pos.z < zc + 17 && !P.ride && karan.root.visible; twin.root.visible = on; if (on) { twin.root.position.set(P.pos.x, P.pos.y, 2 * zc - P.pos.z); twin.root.rotation.y = Math.PI - P.yaw; twin.root.scale.set(-1, 1, 1); twin.root.rotation.y = Math.PI - P.yaw + Math.PI * 0; for (const n in karan.b) { twin.b[n].quaternion.copy(karan.b[n].quaternion); twin.b[n].position.copy(karan.b[n].position); } twin.eyes.visible = karan.eyes.visible; } }
  for (const v of vids) { const on = !document.hidden && Math.hypot(P.pos.x - v.at.x, P.pos.z - v.at.z) < v.r; if (on && v.v.paused) v.v.play().catch(() => {}); else if (!on && !v.v.paused) v.v.pause(); }
  for (const id in marks) { const k = marks[id]; if (k.t < 1) { k.t += dt; const e = smooth(0, 0.16, k.t); k.m.scale.setScalar(lerp(1.9, 1, e)); k.m.material.opacity = undefined ?? 1; k.m.visible = k.t > 0.02; } }
  const z = under(P.pos.x, P.pos.z); if (W.state.mode === 'play' && z !== zone) { zone = z; if (z) { if (z !== 'post') W.lastStamp = z; visit(z); W.ui.place(z); } }
  guide(dt, t); reach(); if (marker) { marker.position.y = 0; marker.rotation.y += dt * 1.6; marker.visible = !!near && near !== tramSpot && !W.ui.panelOpen && !P.ride; if (marker.visible) { marker.position.set(near.x, (near.id === 'ride' ? 1.9 : 0) + 0.05, near.z); marker.children[0].scale.setScalar(1 + Math.sin(t * 4) * 0.06); } }
  if (W.goalRing) { const g = P.goal; W.goalRing.visible = !!g; if (g) { W.goalRing.position.set(g.x, 0.05, g.z); W.goalRing.scale.setScalar(1 + Math.sin(t * 9) * 0.12); } }
  if (W.state.mode === 'intro') intro(dt); else updateCamera(dt);
  const nr = camera.position.y > 60 ? 6 : 0.25; if (camera.near !== nr) { camera.near = nr; camera.updateProjectionMatrix(); }
  // the sun follows, and takes in the whole sheet when seen from above
  const hi = camera.position.y > 60, ext = hi ? 95 : P.ride ? 42 : 34; if (sun.ext !== ext) { sun.ext = ext; const c = sun.shadow.camera; c.left = c.bottom = -ext; c.right = c.top = ext; c.near = 1; c.far = 260; c.updateProjectionMatrix(); }
  if (hi) sun.target.position.set(0, 0, 0); else { const g = ext / 512; sun.target.position.set(Math.round(P.pos.x / g) * g + 0, 0, Math.round(P.pos.z / g) * g); } sun.position.copy(sun.target.position).addScaledVector(SUN, 130); sun.target.updateMatrixWorld();
  post.render(scene, camera, t); W.audio?.update?.(dt);
  fps.n++; fps.t += raw; if (fps.t > 2.5) { const f = fps.n / fps.t; W.fps = f; if (f < 34 && fps.lvl < 3 && W.state.mode === 'play' && !document.hidden && !Q.has('nogov')) { fps.lvl++; dprK *= 0.82; if (fps.lvl === 2) { sun.shadow.mapSize.setScalar(1024); sun.shadow.map?.dispose(); sun.shadow.map = null; } size(); } fps.n = fps.t = 0; }
}

// ---------- Kuru, who keeps you company ----------
let kuru; const kp = V();
function guide(dt, t) { if (!kuru) return; const a = P.yaw + (Math.cos(P.yaw - cam.yaw) < 0 ? 2.0 : 1.2), r = P.ride ? 2.4 : 1.7; tmp.set(P.pos.x + Math.sin(a) * r, P.pos.y + 0.75 + Math.sin(t * 2.1) * 0.08 + (P.ride ? 0.6 : 0), P.pos.z + Math.cos(a) * r); kp.lerp(tmp, 1 - Math.exp(-dt * (P.ride ? 6 : 3.4))); if (kp.distanceTo(tmp) > 24) kp.copy(tmp); kuru.position.copy(kp); const to = W.ui?.talking ? camera.position : P.pos; kuru.rotation.y = dampAngle(kuru.rotation.y, P.speed > 1 ? P.yaw : Math.atan2(to.x - kp.x, to.z - kp.z), 5, dt); kuru.rotation.x = clamp(P.speed * 0.035, 0, 0.3); W.kuru = kuru; }

// ---------- opening shot ----------
const I0 = { t: 0 };
function intro(dt) {
  I0.t += dt; const t = I0.t, hold = calm ? 0.01 : 1.7, dur = calm ? 0.01 : 3.6; let k = clamp((t - hold) / dur); if (I0.skip) k = 1;
  for (const id in W.d) { const d = W.d[id], c = cell(id), h = cell('home'), D = Math.hypot(c.c - h.c, c.r - h.r), u = clamp((t - hold * 0.62 - D * 0.24) / 0.95), e = I0.skip ? 1 : u < 1 ? 1 - Math.pow(1 - u, 3) * Math.cos(u * 7.5) : 1; d.o.scale.set(1, Math.max(0.004, e), 1); d.o.visible = u > 0 || !!I0.skip; }
  W.introK = 1 - smooth(0, 0.35, k); mapPose(P1, Q1); followPose(dt); const e = k < 1 ? k * k * k * (k * (k * 6 - 15) + 10) : 1; camera.position.lerpVectors(P1, P0, e); camera.position.y = lerp(P1.y, P0.y, 1 - Math.pow(1 - e, 1.6)); Q0.slerp(Q1, 1 - smooth(0.35, 0.97, e)); camera.quaternion.copy(Q0);
  if (k > 0.02 && !I0.off) { I0.off = 1; W.ui.enter(); } if (k >= 1) { for (const id in W.d) W.d[id].o.scale.set(1, 1, 1); W.introK = 0; W.state.mode = 'play'; cam.blend = 1; W.ui.ready(); if (!calm) karan.play('wave', 2.2); W.start?.(); }
}
W.skip = () => { if (W.state.mode === 'intro') I0.skip = true; };

// ---------- boot ----------
async function boot() {
  const bar = (k) => W.onload?.(k), rest = () => new Promise((r) => setTimeout(r)); W.ui = initUI(W); W.audio = initAudio(W); size(); bar(0.05);
  const [g] = await Promise.all([W.glb('karan'), Promise.race([Promise.all(['800 40px Anek', '800 condensed 40px Anek', '600 40px Anek', '700 40px "Anek Deva"', '40px Dela'].map((f) => document.fonts.load(f, 'Kकरण来'))), new Promise((r) => setTimeout(r, 2500))])]); bar(0.35);
  karan = W.karan = new Karan(g); scene.add(karan.root); await rest(); buildLand(W, PRINT); bar(0.5); await rest(); const ids = GRID.flat(); for (let i = 0; i < ids.length; i++) { if (!Q.has('only') || Q.get('only').split(',').includes(ids[i])) district(ids[i]); bar(0.5 + 0.35 * (i + 1) / 16); if (i % 3 === 2) await rest(); }
  crows = W.crows = new Crows(scene, 150); const kd = W.d.karasu; if (kd) crows.perch(kd.perches.slice(0, 96).map(([x, y, z]) => [kd.at.x + x, y, kd.at.z + z])); crows.onScare = () => W.sfx?.('caw'); tram = W.tram = new Tram(W); for (const id of W.visited) if (W.d[id]) postmark(id, true);
  kuru = robot(); kuru.scale.setScalar(0.74); scene.add(kuru);
  marker = new THREE.Group(); const mk = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.78, 24).rotateX(-Math.PI / 2), glow(C.post, { transparent: true, opacity: 0.9, depthWrite: false })); marker.add(mk); scene.add(marker); W.goalRing = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.36, 20).rotateX(-Math.PI / 2), glow(C.paper)); W.goalRing.visible = false; scene.add(W.goalRing);
  const at = Q.get('at') || 'home', B = W.d[at] ? W.landing(at) : V(); P.pos.copy(B); P.yaw = at === 'home' ? 0.12 : Math.PI; cam.yaw = Math.PI; cam.tgt.set(B.x, 1.3, B.z); karan.root.position.copy(P.pos); karan.root.rotation.y = P.yaw; bar(0.9);
  try { await renderer.compileAsync(scene, camera); } catch (e) { console.warn(e); } bar(1);
  W.state.mode = 'intro'; if (Q.has('at')) I0.skip = true; W.ui.loaded(); last = performance.now(); renderer.setAnimationLoop(frame); document.addEventListener('visibilitychange', () => { last = performance.now(); });
  // everything that can wait
  loadBike().catch((e) => console.warn('bike', e)); W.glb('karan').then((t) => { twin = new Karan(t, { twin: true }); twin.root.visible = false; twin.body.material.side = THREE.DoubleSide; scene.add(twin.root); });
}
boot().catch((e) => { console.error(e); W.onfail?.(e); });
W.wipe = (k) => { post.u.wipe.value = k; };

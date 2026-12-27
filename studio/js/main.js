// main.js: the studio. Loads the baked room, puts the living things in it, and moves the camera between a few good views.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { U, dress, live } from './mats.js';
import { makeBoard } from './board.js';
import { makeWall } from './wall.js';
import { NICHE, city, bike, sheet } from './things.js';
import { Crows } from './crows.js';
import { Karan, damp } from './karan.js';
import { initUI } from './ui.js';
import { buildKuru } from '../../room/js/kuru.js';
import { buildCat } from '../../room/js/cat.js';
import { Screens } from '../../room/js/screens.js';
import { initAudio } from '../../room/js/audio.js';
import VER from './ver.js';
import { ITEMS, byZone } from '../../room/js/content.js';

const Q = new URLSearchParams(location.search), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, smooth = (k) => k * k * k * (k * (k * 6 - 15) + 10);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, phone = Q.has('phone') || (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820);
const canvas = document.getElementById('gl'), renderer = new THREE.WebGLRenderer({ canvas, antialias: phone, powerPreference: 'high-performance', stencil: false });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.76; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8a77a8); const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 260);
const S = window.__studio = { THREE, scene, camera, renderer, phone, calm, ITEMS, byZone, targets: [], at: 'home', item: null, state: { mode: 'load' }, t: 0 };

// ---------- loading ----------
const loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('/room/vendor/three/addons/libs/draco/gltf/')), TL = new THREE.TextureLoader(), texs = new Map();
const glb = (u) => loader.loadAsync(u);
const tex = (n, srgb) => { const k = n + (srgb ? 1 : 0); if (texs.has(k)) return texs.get(k); const t = TL.load(n[0] === '/' ? n : `/studio/tex/${n}.webp`); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (n[0] !== '/' && !/^city/.test(n)) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = phone ? 4 : 8; if (n[0] !== '/') t.flipY = true; texs.set(k, t); return t; };
const video = (u) => { const v = document.createElement('video'); Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'none', src: u }); const t = new THREE.VideoTexture(v); t.colorSpace = THREE.SRGBColorSpace; return t; };

// ---------- views ----------
const GXf = 4.72;
const VIEW = S.VIEW = {
  home: { p: [-0.25, 1.62, 5.3], l: [-0.12, 1.42, -2], f: 50 }, films: { p: [-0.86, 1.66, -0.62], l: [-5.2, 1.70, -0.62], f: 51, w: 0.47 }, design: { p: [0.72, 1.84, 2.25], l: [4.9, 1.46, -0.90], f: 50 }, agents: { p: [-2.80, 1.60, -0.55], l: [-3.16, 1.62, -4.3], f: 48, w: 0.45 },
  about: { p: [0.62, 1.50, -0.62], l: [-0.16, 1.24, -2.62], f: 40 }, contact: { p: [1.55, 1.52, 2.95], l: [5.0, 1.26, 3.44], f: 47 },
};
export const ORDER = ['home', 'films', 'design', 'agents', 'about', 'contact']; S.ORDER = ORDER;
const cam = S.cam = { p: V(), l: V(), f: 50, k: 1, dur: 1, a: null, b: null, yaw: 0, pitch: 0, yawT: 0, pitchT: 0, px: 0, py: 0, pxs: 0, pys: 0, sh: 0, shT: 0, shy: 0, shyT: 0 };
const goal = (v) => ({ p: V(...v.p), l: V(...v.l), f: v.f });
function fly(v, dur) { const b = goal(v), d = cam.p.distanceTo(b.p); cam.a = { p: cam.p.clone(), l: lookNow(), f: cam.f }; cam.b = b; cam.k = 0; cam.dur = calm ? 0.01 : dur || clamp(1.0 + d * 0.22, 1.15, 2.6); cam.yawT = cam.pitchT = cam.yaw = cam.pitch = 0; cam.lift = d > 3 ? 0.10 : 0; }
const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _v = V(), _q = new THREE.Quaternion();
function lookNow() { _v.set(0, 0, -1).applyQuaternion(baseQ); return cam.p.clone().addScaledVector(_v, Math.max(1.5, cam.p.distanceTo(cam.l))); } const baseQ = new THREE.Quaternion(), mx = new THREE.Matrix4();
S.itemView = (id) => {
  const n = L.niches.find((x) => x.id === (ID[id] || id)); if (n) { const y = n.p[1] + 0.56, low = n.p[1] < 1; return { p: [GXf - 1.62, low ? y + 0.28 : y - 0.04, n.p[2] + 0.42], l: [GXf + 0.2, y, n.p[2]], f: 44 }; }
  if (id === 'd-scrambler') return { p: [L.plinth[0] - 1.55, 1.30, -L.plinth[1] + 2.35], l: [L.plinth[0] - 0.02, 0.72, -L.plinth[1]], f: 44 };
  if (/^v-/.test(id)) return VIEW.films; if (/^a-/.test(id)) return { p: [-3.05, 1.66, -1.55], l: [-3.52, 1.78, -4.3], f: 47 }; return VIEW[S.at];
}; const ID = { 'd-star': 'd-mjc', 'd-clone': 'd-mjc' };

let L, karan, board, wall, crows, kuru, catG, niches = {}, kshadow, key;
// ---------- Karan: where he is and how he holds himself at each view ----------
const POSE = {
  desk: { at: [-0.10, 0, -2.52], yaw: 0.10, lean: -0.06, hip: V(0, 0.80, -0.06), footL: V(0.13, 0.142, 0.36), footR: V(-0.06, 0.150, 0.43), knee: 0.25, toe: 0.12, handL: V(0.33, 0.80, -0.20), handR: V(-0.33, 0.80, -0.20), wristL: [-0.55, 0.2, 0.25], wristR: [-0.55, 0.2, 0.25], elbow: -1.2 },
  sofa: { at: [-2.42, 0, -1.58], yaw: -Math.PI / 2, lean: -0.22, hip: V(0, 0.60, -0.03), footL: V(0.19, 0.142, 0.52), footR: V(-0.15, 0.142, 0.44), knee: 0.5, handL: V(0.21, 0.66, 0.30), handR: V(-0.21, 0.66, 0.28), wristL: [-1.1, 0, 0], wristR: [-1.1, 0, 0], elbow: -0.3 },
  board: { at: [-1.78, 0, -3.10], yaw: -0.36, stand: 1, show: 1 }, bike: { at: [2.60, 0, -2.28], yaw: -0.40, stand: 1 }, door: { at: [4.18, 0, 2.38], yaw: -1.30, stand: 1 },
};
const WHERE = { home: 'desk', about: 'desk', films: 'sofa', agents: 'board', design: 'bike', contact: 'door' }; const K = { now: 'desk', next: null };
function place(n) { const p = POSE[n]; K.now = n; karan.root.position.set(...p.at); karan.root.rotation.y = p.yaw; karan.root.visible = true; }
function sendKaran(n) { if (!karan) return; if (K.now === n && !crows?.busy) return; K.next = n; if (crows.busy) return; const go = () => { const to = K.next; K.next = null; if (!to || to === K.now) return; const a = V(...POSE[K.now].at), b = V(...POSE[to].at); karan.play('snap', 1); S.audio?.snap?.(); setTimeout(() => crows.carry(a, b, () => { karan.root.visible = false; S.audio?.puff?.(); }, () => { place(to); setTimeout(() => { if (K.next) { const w = () => (crows.busy ? setTimeout(w, 100) : go()); w(); } else if (to !== 'sofa' && to !== 'board') karan.play('wave', 1.9); }, 250); }), calm ? 0 : 330); }; if (calm) { place(n); K.next = null; return; } go(); }
S.snap = () => { if (!karan || crows.busy) return; karan.play('snap', 1); S.audio?.snap?.(); const a = V(...POSE[K.now].at); setTimeout(() => crows.carry(a, a.clone().add(V(0.01, 0, 0)), () => { karan.root.visible = false; }, () => { karan.root.visible = true; karan.play('cheer', 1.3); }), 330); };

// ---------- going places ----------
S.go = (at, { quiet } = {}) => { if (!VIEW[at]) return; S.at = at; S.item = null; S.walk = null; fly(VIEW[at]); sendKaran(WHERE[at]); wall?.focus(null); if (at === 'films') wall?.start(); if (board) board.u.sel.value = -1; if (at === 'agents') board?.show(); S.audio?.whoosh?.(1.2); S.ui.station(at, quiet); };
// going straight to a piece: Karan is simply there, and nothing flies across it
S.open = (id) => { const it = ITEMS[id]; if (!it) return; const at = it.zone === 'videos' ? 'films' : it.zone === 'ai' ? 'agents' : 'design'; const from = S.at; S.at = at; S.item = id; S.walk = null; fly(S.itemView(id), from === at ? 1.15 : 0); if (karan && !crows?.busy && K.now !== WHERE[at]) setTimeout(() => { if (S.item && WHERE[S.at] !== K.now && !crows.busy) place(WHERE[S.at]); }, cam.dur * 450); if (at === 'films') { wall.start(); wall.focus(id); } if (at === 'agents') { board.show(); board.u.sel.value = board.rows.findIndex((r) => r.id === id); } S.audio?.click?.(); S.ui.item(id); };
S.step = (d) => { const i = ORDER.indexOf(S.at); S.go(ORDER[(i + d + ORDER.length) % ORDER.length]); };
// stepping to a spot on the floor: only where a person could stand
const BLOCK = [[-4.0, -1.55, -2.35, 1.1], [-1.4, 1.35, -4.0, -2.55], [-5.2, -4.55, -5, 6], [4.35, 5.2, -5, 2.6], [-5.2, 5.2, -5, -3.75], [4.6, 5.2, 2.6, 6], [-3.9, -3.0, 1.2, 2.2]];
const free = (x, z) => Math.abs(x) < 4.5 && z > -3.7 && z < 5.4 && !BLOCK.some((b) => x > b[0] && x < b[1] && z > b[2] && z < b[3]) && Math.hypot(x - 2.05, z + 0.35) > 1.65;
S.walkTo = (x, z) => { if (!free(x, z)) return false; const d = V(x - cam.p.x, 0, z - cam.p.z); if (d.length() < 0.4) return false; const f = V(0, 0, -1).applyQuaternion(camera.quaternion); f.y = 0; f.normalize(); S.item = null; S.walk = { x, z }; fly({ p: [x, 1.6, z], l: [x + f.x * 3, 1.45, z + f.z * 3], f: 52 }, clamp(d.length() * 0.42, 0.7, 2)); S.ui.roam(); S.audio?.step?.(); return true; };

// ---------- picking ----------
const ray = new THREE.Raycaster(), nd = new THREE.Vector2(), hitMat = new THREE.MeshBasicMaterial({ visible: false });
function target(mesh, o) { mesh.userData.T = { ...o, mesh }; S.targets.push(mesh); return mesh; } const hitBox = (w, h, d, x, y, z, o) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hitMat); m.position.set(x, y, z); m.updateMatrixWorld(); scene.add(m); return target(m, o); };
S.pick = (cx, cy) => {
  nd.set(cx / innerWidth * 2 - 1, 1 - cy / innerHeight * 2); ray.setFromCamera(nd, camera); const h = ray.intersectObjects(S.targets, false)[0], fl = -ray.ray.origin.y / ray.ray.direction.y;
  if (h && !(ray.ray.direction.y < 0 && fl < h.distance)) { const T = h.object.userData.T; if (T.sub) { const s = T.sub(h.uv); return s ? { ...T, ...s } : null; } return T; }
  if (ray.ray.direction.y < -0.02 && fl < 11) { const p = ray.ray.at(fl, V()); if (free(p.x, p.z)) return { floor: p }; } return null;
};

async function boot() {
  const bar = (k) => S.onload?.(k), breathe = () => new Promise((r) => setTimeout(r)); S.ui = initUI(S); size(); bar(0.06);
  const img = (u) => new Promise((r) => { const t = TL.load(u, () => r(t), undefined, () => r(t)); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; t.generateMipmaps = true; });
  const sfx = phone ? '-s' : ''; let done = 0; const step = (p) => p.then((x) => { bar(0.06 + 0.72 * (++done / 6)); return x; });
  const [lay, room, l0, l1, kg, cg] = await Promise.all([step(fetch('/studio/layout.json?v=' + VER).then((r) => r.json())), step(glb('/studio/studio.glb?v=' + VER)), step(img(`/studio/light0${sfx}.webp?v=${VER}`)), step(img(`/studio/light1${sfx}.webp?v=${VER}`)), step(glb('/world/models/karan.glb')), step(glb('/studio/crow.glb')), Promise.race([Promise.all(['800 40px Anek', '700 40px Anek', '600 40px Anek', '700 40px "Anek Deva"', '40px Dela'].map((f) => document.fonts.load(f, 'Aक来'))), new Promise((r) => setTimeout(r, 2500))])]);
  L = S.L = lay; dress(room.scene, L, tex, { L0: l0, L1: l1 }); scene.add(room.scene); S.room = room.scene; city(scene, tex); await breathe();
  // light for what moves: a warm key from the ceiling, the sunset behind, and a floor that only catches shadows
  key = new THREE.DirectionalLight(0xffeedd, 1.7); key.castShadow = true; key.shadow.mapSize.setScalar(phone ? 512 : 1024); Object.assign(key.shadow.camera, { left: -1.1, right: 1.1, top: 1.3, bottom: -1.1, near: 0.5, far: 8 }); key.shadow.radius = 5; key.shadow.bias = -0.0008; key.shadow.normalBias = 0.02; const rim = new THREE.DirectionalLight(0xffb27a, 1.9); rim.position.set(2.5, 2.6, -7); const fill = new THREE.HemisphereLight(0xfff4ea, 0xb98a62, 0.55); scene.add(key, key.target, rim, fill);
  kshadow = new THREE.Mesh(new THREE.PlaneGeometry(3, 3).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: 0x1c0d06, opacity: 0.42, polygonOffset: true, polygonOffsetFactor: -1 })); kshadow.position.y = 0.004; kshadow.receiveShadow = true; scene.add(kshadow);
  const ctx = S.ctx = { phone, scene, camera, parts: {}, M: { paint: (c, r) => live({ color: c, roughness: r }), black: new THREE.MeshBasicMaterial({ color: 0x050506 }) }, state: { t: 0, party: false, music: false }, ticks: [], tick(f) { this.ticks.push(f); }, hit() {}, dirtyShadows() {}, refreshAO() {} }; ctx.screens = new Screens(ctx); S.audio = initAudio(ctx);
  board = S.board = makeBoard(L, byZone('ai')); scene.add(board.mesh); target(board.mesh, { kind: 'board', sub: (uv) => { const r = board.rowAt(uv); return r < 0 ? null : { row: r, id: board.rows[r].id, label: ITEMS[board.rows[r].id].title }; } });
  wall = S.wall = makeWall(L); scene.add(wall.mesh); target(wall.mesh, { kind: 'wall', sub: (uv) => { const i = wall.tileAt(uv); return i < 0 ? null : { tile: i, film: wall.tiles[i].v, label: wall.tiles[i].v.title }; } });
  karan = S.karan = new Karan(kg); scene.add(karan.root); place('desk'); hitBox(0.7, 1.75, 0.7, -0.10, 0.87, -2.45, { kind: 'karan', label: 'Karan', karan: 1 }); S.karanHit = S.targets[S.targets.length - 1];
  crows = S.crows = new Crows(scene, cg, { n: phone ? 46 : 84, sky: phone ? 7 : 13 }); crows.perch(0.9, 0.39, -4.86, 0.6, 1); crows.perch(1.35, 0.39, -4.80, -0.5, 0.92); crows.perch(3.0, 0.878, -5.16, 0.2, 0.95); crows.perch(L.board.x + 0.9, L.board.z + L.board.h / 2 + 0.07, -4.25, 0.35, 0.95);
  const top = crows.perch(5.02, 1.72, 3.13, -1.9, 0.9); top.keep = 1; for (const b of crows.birds) { b.b.updateMatrixWorld(); const m = hitBox(0.28, 0.4, 0.45, b.b.position.x, b.b.position.y + 0.18, b.b.position.z, { kind: 'crow', label: 'A crow', bird: b }); m.name = 'crow'; }
  await breathe(); bar(0.84);
  // the niches
  for (const n of L.niches) { const g = new THREE.Group(); g.position.set(n.p[0] + 0.20, n.p[1] + 0.002, n.p[2]); g.rotation.y = -Math.PI / 2; scene.add(g); const N = niches[n.id] = { ticks: [], on: false, g }; const X = { tex, video, glb, tick: (f) => N.ticks.push(f), paper, perch: (p, x, y, z, yaw, sc) => { const b = new THREE.Mesh(crows.P, crows.pm); b.position.set(x, y, z); b.rotation.y = yaw; b.scale.setScalar(sc); p.add(b); crows.birds.push({ b, yaw, to: yaw, t: 1, hop: 0, y }); } }; N.X = X; const r = NICHE[n.id](g, X); r?.catch?.((e) => console.warn(n.id, e)); hitBox(0.5, 1.12, 0.94, n.p[0] + 0.20, n.p[1] + 0.56, n.p[2], { kind: 'item', id: n.id === 'd-mjc' ? 'd-mjc' : n.id, label: n.id === 'd-mjc' ? 'Three websites' : ITEMS[n.id].title, niche: n.id }); }
  hitBox(0.9, 1.35, 2.3, L.plinth[0], 0.85, -L.plinth[1], { kind: 'item', id: 'd-scrambler', label: 'Wasteland Scrambler' }).rotation.y = 0.62; S.targets[S.targets.length - 1].updateMatrixWorld();
  bike({ glb }, L, phone).then((o) => { scene.add(o); S.bike = o; });
  { const s = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 1.70), live({ map: sheet(), roughness: 0.75, envMapIntensity: 0.6 })); s.position.set(5.2 - 0.016, 1.62, 4.42); s.rotation.y = -Math.PI / 2; scene.add(s); target(s, { kind: 'sheet', label: 'The sheet of stamps' }); s.updateMatrixWorld(); }
  hitBox(0.35, 0.8, 0.45, 5.05, 1.36, 3.12, { kind: 'letterbox', label: 'Write to me' });
  // things that answer when touched
  hitBox(0.45, 1.05, 0.4, -4.55, 0.6, 2.05, { kind: 'toy', label: 'Guitar', do: () => S.audio.strum?.() }); hitBox(0.34, 0.3, 0.46, -5.0, 1.32, 3.9, { kind: 'toy', label: 'Record player', do: () => S.ui.music() }); hitBox(0.3, 0.3, 0.3, 4.94, 0.62, 4.94, { kind: 'toy', label: 'Helmet', do: () => S.open('d-scrambler') });
  { const couch = new THREE.Group(); couch.position.set(-2.46, 0.475, 0.62); scene.add(couch); buildCat(ctx, couch, { p: [0, 0, 0], r: [0, -1.1, 0], s: 1.12 }); catG = ctx.parts.cat; hitBox(0.5, 0.3, 0.5, -2.46, 0.58, 0.62, { kind: 'toy', label: 'Billi', do: () => { S.audio.meow?.(); if (catG) catG.awakeUntil = ctx.state.t + 4; } }); }
  try { kuru = S.kuru = buildKuru(ctx, scene); const kg2 = scene.getObjectByName('kuru'); kuru.g = kg2; kg2.scale.setScalar(1.5); S.kuruHit = hitBox(0.34, 0.4, 0.34, 0, 0, 0, { kind: 'toy', label: 'Kuru', do: () => { S.audio.robot?.(); kuru.mood(['love', 'excited', 'wink', 'surprised', 'dizzy'][Math.floor(Math.random() * 5)], 2.4); } }); } catch (e) { console.warn('kuru', e); }
  laptop(); bar(0.9); await breathe();
  // the room reflected in itself
  Object.assign(cam, goal(VIEW.home)); apply(0); capture(); try { await renderer.compileAsync(scene, camera); } catch (e) { console.warn(e); } bar(1); setTimeout(capture, 2600);
  const start = location.hash.slice(1), map = { videos: 'films', ai: 'agents', post: 'contact', virat: 'd-virat', vanraj: 'd-vanraj', karasu: 'd-karasu', minna: 'd-minna', kabe: 'd-kabe', dakiya: 'd-dakiya', scrambler: 'd-scrambler', gauntlet: 'd-gauntlet', flintlock: 'd-flintlock' }, s0 = map[start] || start;
  // arrive: from the doorway, forward into the room
  cam.p.set(...(calm ? VIEW.home.p : [1.35, 1.66, 5.55])); cam.l.set(0.2, 1.45, -2); cam.f = 58; S.state.mode = 'play'; last = performance.now(); renderer.setAnimationLoop(frame); S.ui.ready(); fly(VIEW.home, 3.2); setTimeout(() => board.show(), 900); setTimeout(() => karan.play('wave', 2.4), 1700); if (ITEMS[s0]) S.open(s0); else if (VIEW[s0] && s0 !== 'home') S.go(s0); setTimeout(() => wall.start(), 1200);
}
function paper(s, w, h, sz, col) { const c = document.createElement('canvas'); c.width = w * 1600; c.height = h * 1600; const x = c.getContext('2d'); x.font = `800 ${sz * 1600}px Anek`; x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, c.width / 2, c.height / 2 + sz * 100); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true })); }
function laptop() { const c = document.createElement('canvas'); c.width = 640; c.height = 416; const x = c.getContext('2d'); x.fillStyle = '#17131f'; x.fillRect(0, 0, 640, 416); const cs = ['#F6AE1C', '#7CC4BE', '#F07A6A', '#EFE7D6', '#9C7BFF']; let k = 7; const r = () => (k = (k * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 17; i++) { let px = 34 + (Math.floor(r() * 4)) * 22; for (let j = 0; j < 2 + r() * 4; j++) { const w = 18 + r() * 90; x.fillStyle = cs[Math.floor(r() * 5)]; x.globalAlpha = 0.85; x.beginPath(); x.roundRect(px, 28 + i * 22, w, 9, 4); x.fill(); px += w + 10; } } x.globalAlpha = 1; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.315, 0.202), new THREE.MeshBasicMaterial({ map: t })); const g = new THREE.Group(); g.position.set(-0.91, 0.735, -3.12); g.rotation.y = 0.32; m.position.set(0, 0.128, -0.137); m.rotation.x = -0.24; g.add(m); scene.add(g); }
let envRT = null, pm = null; function capture() { renderer.shadowMap.needsUpdate = true; const n = phone ? 128 : 256, rt = new THREE.WebGLCubeRenderTarget(n, { type: THREE.HalfFloatType, generateMipmaps: false }), cc = new THREE.CubeCamera(0.05, 200, rt); cc.position.copy(U.bPos.value); const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; const kv = karan.root.visible; karan.root.visible = false; if (S.kuru?.g) S.kuru.g.visible = false; cc.update(renderer, scene); karan.root.visible = kv; if (S.kuru?.g) S.kuru.g.visible = true; renderer.toneMapping = tm; pm ||= new THREE.PMREMGenerator(renderer); const old = envRT; envRT = pm.fromCubemap(rt.texture); scene.environment = envRT.texture; rt.dispose(); old?.dispose(); }

// ---------- picture ----------
let composer, bloom; if (!phone) { const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); composer = new EffectComposer(renderer, rt); composer.addPass(new RenderPass(scene, camera)); bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.16, 0.5, 1.35); composer.addPass(bloom); composer.addPass(new OutputPass()); }
let dk = 1; function size() { const w = innerWidth, h = innerHeight, cap = phone ? 1.6e6 : 3.6e6, d = Math.min(Math.min(devicePixelRatio || 1, 2) * dk, Math.sqrt(cap / (w * h))); renderer.setPixelRatio(d); renderer.setSize(w, h, false); if (composer) { composer.setPixelRatio(d); composer.setSize(w, h); } camera.aspect = w / h; S.ui?.layout?.(); } addEventListener('resize', size);
function apply(dt) {
  if (cam.k < 1 && cam.b) { cam.k = Math.min(1, cam.k + dt / cam.dur); const e = smooth(cam.k), { a, b } = cam; cam.p.lerpVectors(a.p, b.p, e); cam.p.y += Math.sin(e * Math.PI) * cam.lift; cam.l.lerpVectors(a.l, b.l, e); cam.f = lerp(a.f, b.f, e); const da = a.l.clone().sub(a.p).normalize(), db = b.l.clone().sub(b.p).normalize(); if (da.dot(db) < 0.35) { const ya = Math.atan2(da.x, da.z), yb = Math.atan2(db.x, db.z); let d = yb - ya; d = Math.atan2(Math.sin(d), Math.cos(d)); const y = ya + d * e, pt = lerp(Math.asin(da.y), Math.asin(db.y), e), R = lerp(a.p.distanceTo(a.l), b.p.distanceTo(b.l), e); cam.l.set(cam.p.x + Math.sin(y) * Math.cos(pt) * R, cam.p.y + Math.sin(pt) * R, cam.p.z + Math.cos(y) * Math.cos(pt) * R); } }
  mx.lookAt(cam.p, cam.l, camera.up); baseQ.setFromRotationMatrix(mx); const s = 1 - Math.exp(-dt * 7); cam.yaw += (cam.yawT - cam.yaw) * s; cam.pitch += (cam.pitchT - cam.pitch) * s; const m = calm || phone ? 0 : 1; cam.pxs += (cam.px * m - cam.pxs) * (1 - Math.exp(-dt * 3)); cam.pys += (cam.py * m - cam.pys) * (1 - Math.exp(-dt * 3));
  _e.set(cam.pitch - cam.pys * 0.012, cam.yaw - cam.pxs * 0.022, 0); camera.quaternion.copy(baseQ); _q.setFromEuler(_e); const yawQ = _q2.setFromAxisAngle(camera.up, _e.y), pQ = _q.setFromAxisAngle(_v.set(1, 0, 0), _e.x); camera.quaternion.premultiply(yawQ).multiply(pQ); camera.position.copy(cam.p); _v.set(1, 0, 0).applyQuaternion(camera.quaternion); camera.position.addScaledVector(_v, cam.pxs * 0.07); camera.position.y -= cam.pys * 0.035;
  const tall = camera.aspect < 0.9, f = tall ? 2 * Math.atan(Math.tan(cam.f * Math.PI / 360) * clamp(1.05 / camera.aspect, 1, 1.75)) * 180 / Math.PI : camera.aspect < 1.5 ? cam.f * clamp(1.5 / camera.aspect, 1, 1.25) : cam.f; const cw = tall ? 0 : clamp(-cam.sh * 2, 0, innerWidth * 0.5); const wt = tall && !S.item && VIEW[S.at]?.w; cam.wf = lerp(cam.wf || 0, wt ? 2 * Math.atan(wt / camera.aspect) * 180 / Math.PI : 0, 1 - Math.exp(-dt * 4)); camera.fov = Math.min(Math.max(cam.wf, 2 * Math.atan(Math.tan(f * Math.PI / 360) * (1 + cw / (innerWidth - cw) * (cam.fit ?? 0.45))) * 180 / Math.PI), 84); cam.sh += (cam.shT - cam.sh) * (1 - Math.exp(-dt * 4)); cam.shy += (cam.shyT - cam.shy) * (1 - Math.exp(-dt * 4)); if (Math.abs(cam.sh) > 0.5 || Math.abs(cam.shy) > 0.5) camera.setViewOffset(innerWidth, innerHeight, cam.sh, cam.shy, innerWidth, innerHeight); else if (camera.view?.enabled) camera.clearViewOffset(); camera.updateProjectionMatrix();
} const _q2 = new THREE.Quaternion();
let last = 0, fk = { n: 0, t: 0, lv: 0 }; const kp = V(0.6, 1.5, -1.9), dlg = document.getElementById('player'), h0 = V();
function frame(now) {
  const raw = Math.min(0.1, (now - last) / 1000 || 0.016); last = now; if (dlg.open || document.hidden) return; const dt = Math.min(raw, 0.05) * (S.warp || 1), t = (S.t += dt), ctx = S.ctx; ctx.state.t = t; if (S.freeze) { draw(); return; }
  apply(dt); board.tick(t); if (Math.random() < dt * 0.10 && !crows.busy) board.flick(); wall.tick(t, dt); for (const f of ctx.ticks) f(t, dt); ctx.screens.update(t);
  // Karan looks at you, or at what you are looking at
  const p = POSE[K.now]; h0.copy(camera.position).sub(karan.root.position); let yaw = Math.atan2(h0.x, h0.z) - karan.root.rotation.y; yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)); const seen = Math.abs(yaw) < 1.75, dist = Math.hypot(h0.x, h0.z), pit = -Math.atan2(h0.y - 1.5 + (p.hip ? 0.92 - p.hip.y : 0), dist); if (p.show && !karan.act && !crows.busy && t % 9 < 0.05) karan.play('show', 5.5);
  karan.update(dt, { speed: 0, lookYaw: seen ? clamp(yaw, -1, 1) : 0, lookPitch: seen ? clamp(pit, -0.35, 0.35) : 0, pose: p.stand ? null : p }); S.karanHit.position.set(karan.root.position.x, 0.87, karan.root.position.z + (p.stand ? 0 : 0.05)); S.karanHit.updateMatrixWorld();
  crows.update(dt, t, camera.position);
  key.target.position.copy(karan.root.position); key.target.position.y = 0.8; key.position.copy(key.target.position).add(_v.set(-0.9, 3.1, 1.7)); key.target.updateMatrixWorld(); kshadow.position.x = karan.root.position.x; kshadow.position.z = karan.root.position.z; renderer.shadowMap.needsUpdate = true;
  if (kuru?.g) { const k = kuru.g, a = K.now === 'desk' ? (S.at === 'about' ? [0.42, 1.86, -2.5] : [0.72, 1.50, -2.35]) : K.now === 'sofa' ? [-2.5, 1.36, -2.30] : K.now === 'board' ? [-1.42, 2.30, -3.2] : K.now === 'bike' ? [2.05, 1.95, -2.35] : [4.0, 2.0, 1.8]; h0.set(a[0], a[1] + Math.sin(t * 1.3) * 0.03, a[2]); const sp = kp.distanceTo(h0); kp.lerp(h0, 1 - Math.exp(-dt * 1.7)); k.position.copy(kp); const w = Math.atan2(camera.position.x - kp.x, camera.position.z - kp.z); k.rotation.y += Math.atan2(Math.sin(w - k.rotation.y), Math.cos(w - k.rotation.y)) * (1 - Math.exp(-dt * 4)); kuru.update(t, dt, { speed: Math.min(1.5, sp), base: S.ctx.state.music ? 'music' : 'idle' }); S.kuruHit.position.copy(kp); S.kuruHit.updateMatrixWorld(); }
  for (const id in niches) { const n = niches[id], on = (S.item && (ID[S.item] || S.item) === id) || S.hot?.niche === id; if (on !== n.on) { n.on = on; if (on && n.X.hoverDo && S.item === id) n.X.hoverDo(); } n.s = damp(n.s || 1, on ? 1.045 : 1, 8, dt); n.g.scale.setScalar(n.s); if (S.at === 'design' || S.at === 'home' || S.walk || S.item || id === 'd-kabe') for (const f of n.ticks) f(t, dt, on); }
  draw(); S.ui.tick?.(t);
  fk.n++; fk.t += raw; if (fk.t > 2.2) { const f = fk.n / fk.t; S.fps = f; if (f < 40 && fk.lv < 4 && !Q.has('nogov')) { fk.lv++; if (fk.lv === 2 && bloom) { bloom.enabled = false; } else { dk *= 0.84; size(); } } fk.n = fk.t = 0; }
}
function draw() { if (composer) composer.render(); else renderer.render(scene, camera); }
boot().catch((e) => { console.error(e); document.body.classList.add('failed'); });

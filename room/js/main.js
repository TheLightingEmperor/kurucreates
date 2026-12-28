// main.js — boot: renderer, post chain, staged build, frame loop.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { buildMaterials } from './mats.js';
import { setTexScale } from './tex.js';
import { Screens } from './screens.js';
import { buildShell, ROOM } from './shell.js';
import { fetchLight, applyLight, liveWire, meshList, mix } from './light.js';
import LIGHT from './lightver.js';

const Q = new URLSearchParams(location.search);
const canvas = document.getElementById('gl');
// phones get a lighter build: smaller painted textures, no ambient-occlusion pass, one environment capture
const PHONE = Q.has('phone') ? Q.get('phone') !== '0' : (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820);
setTexScale(PHONE ? 0.5 : 1);
// dev: ?cold makes every built-in shader unique to this run, so the GPU's shader cache cannot help (a first visit)
if (Q.has('cold')) THREE.ShaderChunk.dithering_fragment += `\n gl_FragColor.rgb += vec3(${(1e-7 + Math.random() * 1e-6).toFixed(12)});`;
const ctx = window.__room = {
  Q, THREE, phone: PHONE,
  scene: new THREE.Scene(),
  room: new THREE.Group(),
  anchors: {}, parts: {}, lights: {}, hits: [], ticks: [], screens: {},
  state: { party: false, lightsOn: true, t: 0, zone: 'home' },
  tick(fn) { this.ticks.push(fn); },
  hit(obj, data) { obj.userData.hit = data; this.hits.push(obj); return obj; },
  // navigation registry: zone views and per-item hotspots
  views: {}, spots: {},
  spot(id, pos, o = {}) { this.spots[id] = { id, pos: new THREE.Vector3(...pos), ...o }; return this.spots[id]; },
  shadowDirty: 2, // frames of shadow refresh still owed
  dirtyShadows(frames = 2) { this.shadowDirty = Math.max(this.shadowDirty, frames); },
};
ctx.scene.add(ctx.room);
ctx.screens = new Screens(ctx);
ctx.tick((t) => ctx.screens.update(t));
const draco = new DRACOLoader().setDecoderPath('/room/vendor/three/addons/libs/draco/gltf/');
const gltfLoader = new GLTFLoader().setDRACOLoader(draco);
ctx.loadGLB = (url) => new Promise((res, rej) => gltfLoader.load(url, res, undefined, rej));
// the avatar is the one model the room waits for: its download and decode start now and run beside everything else
ctx.preload = { avatar: Q.has('only') && !Q.get('only').includes('man') ? null : ctx.loadGLB('/room/models/karan-avatar.glb').catch((e) => e) };
// the other models are extras: they wait until the room is open so they never compete with it for bandwidth
const opened = new Promise((r) => window.addEventListener('room-ready', r, { once: true }));
ctx.lateGLB = (url, delay = 300) => opened.then(() => new Promise((r) => setTimeout(r, delay))).then(() => ctx.loadGLB(url));
ctx.loadTex = (url) => { const t = new THREE.TextureLoader().load(url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
ctx.scene.background = new THREE.Color(0x05060a);
// the room's light was ray-traced ahead of time (tools/room); without it the room falls back to its live lamps (?live)
const stored = Q.has('live') || Q.has('bake') || Q.has('only') ? Promise.resolve(null) : fetchLight(LIGHT, PHONE);

// ---------- renderer ----------
const renderer = ctx.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: Q.has('shot') });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
RectAreaLightUniformsLib.init();

const camera = ctx.camera = new THREE.PerspectiveCamera(30, 1, 0.08, 80);
camera.position.set(3.4, 5.2, 11.2);
camera.lookAt(0, 1.1, -0.3);

// ---------- post ----------
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: Q.has('msaa') ? parseInt(Q.get('msaa')) : PHONE ? 0 : 4 });
const composer = ctx.composer = new EffectComposer(renderer, rt);
const renderPass = new RenderPass(ctx.scene, camera);
composer.addPass(renderPass);
const gtao = ctx.gtao = new GTAOPass(ctx.scene, camera, 4, 4);
gtao.updateGtaoMaterial({ radius: 0.42, distanceExponent: 1.4, thickness: 1.2, scale: 1.25, samples: 12, distanceFallOff: 1.0, screenSpaceRadius: false });
gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 8 });
gtao.blendIntensity = 1.0;
{ const full = gtao.setSize.bind(gtao); gtao.setSize = (w, h) => full(Math.ceil(w * 0.5), Math.ceil(h * 0.5)); } // AO at half resolution: it is blurred anyway
// keep glass, glows, shafts and sprites out of the AO depth/normal pass (they are not solid)
let aoList = null;
ctx.refreshAO = () => { aoList = null; };
gtao._overrideVisibility = function () {
  if (!aoList) {
    aoList = [];
    ctx.scene.traverse((o) => { const m = o.material; if (o.isPoints || o.isLine || o.isSprite || (o.isMesh && m && !Array.isArray(m) && (m.transparent || m.userData.noAO))) aoList.push(o); });
  }
  for (const o of aoList) if (o.visible) { o.visible = false; this._visibilityCache.push(o); }
};
if (!Q.has('noao') && !PHONE) composer.addPass(gtao);
const bloom = ctx.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.6, 1.0);
if (!Q.has('nobloom')) composer.addPass(bloom);
composer.addPass(new OutputPass());
if (PHONE) composer.addPass(new FXAAPass());
const finalPass = ctx.finalPass = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, t: { value: 0 }, vig: { value: 0.55 }, grain: { value: 0.035 }, ca: { value: 0.0012 }, fade: { value: 0 }, tone: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float t, vig, grain, ca, fade, tone; varying vec2 vUv;
    float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    void main(){
      vec2 d = vUv - .5; float r2 = dot(d, d);
      vec3 c;
      c.r = texture2D(tDiffuse, vUv + d * ca * (1. + r2 * 3.)).r;
      c.g = texture2D(tDiffuse, vUv).g;
      c.b = texture2D(tDiffuse, vUv - d * ca * (1. + r2 * 3.)).b;
      c *= 1. - smoothstep(.10, .85, r2 * 1.6) * vig;
      // gentle filmic split tone: cool shadows, warm highlights
      float l = dot(c, vec3(.299, .587, .114));
      c = mix(c, c * vec3(.94, .99, 1.07), (1. - smoothstep(0., .35, l)) * .5 * tone);
      c = mix(c, c * vec3(1.05, 1.0, .93), smoothstep(.45, 1., l) * .5 * tone);
      c += (h(gl_FragCoord.xy + fract(t) * 91.7) - .5) * grain;
      c *= 1. - fade;
      gl_FragColor = vec4(c, 1.);
    }`,
});
composer.addPass(finalPass);

// quality governor: if frames run long, step the resolution down (never mid-flight, never back up)
const gov = { scale: [1, 0.86, 0.74, 0.62], level: 0, acc: 0, n: 0, hold: 0 };
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  const budget = (Q.has('q') ? parseFloat(Q.get('q')) : 1) * (PHONE ? 1.15e6 : 2.3e6);
  if (w * h * dpr * dpr > budget) dpr = Math.sqrt(budget / (w * h));
  dpr *= gov.scale[gov.level];
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  composer.setPixelRatio(dpr);
  composer.setSize(w, h);
  camera.aspect = w / h;
  ctx.vw = w; ctx.vh = h;
  ctx.nav?.onResize?.();
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

// ---------- static shadows + room-captured environment ----------
const tiny = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType });
function showAll(v) { const h = ctx.hideFromOutside; if (h) { h.front.visible = v; h.ceil.visible = v; } }
// The shadow maps are redrawn by rendering the scene through a camera that sees nothing: the lights still cast,
// but the room itself is not drawn a second time (it used to be, on every refresh).
const blind = new THREE.PerspectiveCamera(1, 1, 0.01, 0.02);
blind.position.set(0, -500, 0); blind.lookAt(0, -600, 0); blind.updateMatrixWorld();
function refreshShadows() {
  showAll(true);
  renderer.shadowMap.needsUpdate = true;
  renderer.setRenderTarget(tiny);
  renderer.render(ctx.scene, blind);
  renderer.setRenderTarget(null);
}
let pmrem = null, envRT = null;
const ENV = PHONE ? 128 : 256;
// A blank environment of the final size, set before any shader is compiled. Without it every lit material is
// compiled twice: once with no environment, then again (on the main thread) the moment the real one arrives.
function blankEnv() {
  const cubeRT = new THREE.WebGLCubeRenderTarget(ENV, { type: THREE.HalfFloatType });
  for (let i = 0; i < 6; i++) { renderer.setRenderTarget(cubeRT, i); renderer.clear(); }
  renderer.setRenderTarget(null);
  pmrem = new THREE.PMREMGenerator(renderer);
  envRT = pmrem.fromCubemap(cubeRT.texture);
  ctx.scene.environment = envRT.texture;
  ctx.scene.environmentIntensity = 0.85;
  cubeRT.dispose();
}
// Materials that differ only in which plain maps they carry each need their own shader. Giving the ones without
// a colour / roughness / metalness map a white pixel lets them share one, which cuts the compile roughly by a third.
function shareShaders() {
  const px = (srgb) => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return t; };
  const white = px(true), plain = px(false), seen = new Set();
  ctx.scene.traverse((o) => {
    const m = o.material;
    if (!m || Array.isArray(m) || !m.isMeshStandardMaterial || seen.has(m)) return;
    seen.add(m);
    if (!m.map) m.map = white;
    if (!m.roughnessMap) m.roughnessMap = plain;
    if (!m.metalnessMap) m.metalnessMap = plain;
    // see-through, two-sided surfaces are otherwise drawn in two passes, each with a shader of its own
    if (m.transparent && m.side === THREE.DoubleSide) m.forceSinglePass = true;
  });
}
// Phones: fewer and simpler lit shaders. Each one is compiled on the device before the room can be drawn, and that
// compile is the slowest part of a first visit; the accents dropped here still glow, they just stop lighting things.
function lightenForPhone() {
  ctx.scene.traverse((o) => {
    if (o.isPointLight) { if (o.castShadow) o.castShadow = false; else if (o.intensity < 1.6) o.visible = false; }
    if (o.isRectAreaLight) o.visible = false;
    const m = o.material;
    if (m && m.isMeshPhysicalMaterial) { m.sheen = 0; m.clearcoat = 0; }
  });
}
// The effect passes each carry small shaders that would otherwise be compiled one by one, on the main thread,
// inside the first frame. Compile them alongside the room's.
function warmPost() {
  const mats = new Set(), take = (v) => { if (v && v.isShaderMaterial) mats.add(v); };
  for (const pass of composer.passes.concat([composer.copyPass])) {
    if (!pass || pass.enabled === false) continue;
    for (const v of Object.values(pass)) { take(v); if (Array.isArray(v)) v.forEach(take); }
  }
  // (same vertex layout as the passes' own full-screen triangle, so the compiled shaders are the ones they will use)
  const tmp = new THREE.Scene(), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 2, 0, 0, 2, 0], 2));
  for (const m of mats) { const q = new THREE.Mesh(g, m); q.frustumCulled = false; tmp.add(q); }
  return renderer.compileAsync(tmp, camera);
}
ctx.captureEnv = function captureEnv() {
  showAll(true);
  const cubeRT = new THREE.WebGLCubeRenderTarget(ENV, { type: THREE.HalfFloatType });
  const cc = new THREE.CubeCamera(0.05, 40, cubeRT);
  cc.position.set(0.2, 1.45, 0.3);
  const hide = ctx.envHide || [];
  hide.forEach((o) => { o.userData._v = o.visible; o.visible = false; });
  cc.update(renderer, ctx.scene);
  hide.forEach((o) => { o.visible = o.userData._v; });
  pmrem = pmrem || new THREE.PMREMGenerator(renderer);
  const old = envRT;
  envRT = pmrem.fromCubemap(cubeRT.texture);
  ctx.scene.environment = envRT.texture;
  ctx.scene.environmentIntensity = 0.85;
  cubeRT.dispose(); if (old) old.dispose();
};

// ---------- staged build (keeps the loader alive) ----------
const stages = [];
const stage = (label, fn) => stages.push([label, fn]);
ctx.stage = stage;

stage('Mixing paint', () => { ctx.M = buildMaterials(); });
stage('Raising walls', () => buildShell(ctx));

const optional = [
  ['Building the desk', () => import('./desk.js'), 'buildDesk', 'desk'],
  ['Wiring the agent wall', () => import('./zone_ai.js'), 'buildAI', 'zone_ai'],
  ['Threading the projector', () => import('./zone_video.js'), 'buildVideo', 'zone_video'],
  ['Cutting the reel', () => import('./reel.js'), 'buildReel', 'reel'],
  ['Tooling the workbench', () => import('./zone_design.js'), 'buildDesign', 'zone_design'],
  ['Making it cozy', () => import('./cozy.js'), 'buildCozy', 'cozy'],
  ['Hiding secrets', () => import('./eggs.js'), 'buildEggs', 'eggs'],
  ['Waking the guide', () => import('./guide.js'), 'buildGuide', 'guide'],
  ['Seating the man', () => import('./man.js'), 'buildMan', 'man'], // last: his model has had the whole build to arrive
].filter(([, , , key]) => !Q.has('only') || Q.get('only').split(',').some((k) => key.includes(k)));
// everything downloads at once, while the textures are being painted
const mark = (k) => { (window.__marks = window.__marks || {})[k] = Math.round(performance.now()); (window.__progs = window.__progs || {})[k] = renderer.info.programs?.length || 0; };
mark('start');
const grab = (load) => load().catch((e) => e);
const mods = optional.map(([, load]) => grab(load));
const late = [() => import('./ui.js'), () => import('./audio.js'), () => import('./nav.js')].map(grab);
const fonts = Promise.race([
  Promise.all(['40px "Bebas Neue"', '12px "JetBrains Mono"', '500 14px Archivo'].map((f) => document.fonts.load(f))),
  new Promise((r) => setTimeout(r, 1400)),
]).catch(() => {});
optional.forEach(([label, , fn], i) => stage(label, async () => {
  const mod = await mods[i];
  if (mod instanceof Error) { if (!/Failed to fetch|404|Cannot find/i.test(String(mod))) { console.error(mod); window.__ERR = String(mod); } return; }
  await mod[fn](ctx);
}));

// late arrivals (big models): compile off the main thread, then show them
ctx.warm = (obj) => {
  obj.visible = false;
  const show = () => { obj.visible = true; ctx.dirtyShadows(3); ctx.refreshAO(); };
  renderer.setRenderTarget(rt);
  const p = renderer.compileAsync ? renderer.compileAsync(obj, camera, ctx.scene) : Promise.resolve();
  renderer.setRenderTarget(null);
  p.then(show, show);
};

// With the light stored, live lamps only have to light what moves: Karan, Kuru, and models that arrive late.
function restLights() {
  ctx.baked = true; gtao.enabled = false; renderer.shadowMap.enabled = true;
  const L = ctx.lights, keep = new Set([L.hemi, L.floorLamp?.light, L.pendant?.light]);
  ctx.scene.traverse((o) => { if (o.isLight && !keep.has(o)) o.visible = false; if (o.userData.blob && !o.userData.keep) o.visible = false; });
  L.hemi.color.setRGB(0.76, 0.76, 0.84); L.hemi.groundColor.setRGB(0.46, 0.36, 0.28); L.hemi.intensity = 1.15;
  L.floorLamp.light.color.setRGB(1, 0.82, 0.62);
  L.floorLamp.light.castShadow = false; L.floorLamp.light.intensity = L.floorLamp.base = 9; L.pendant.light.intensity = L.pendant.base = 5;
  const face = new THREE.PointLight(0xbfd2ff, 2.2, 3, 1.6); face.position.set(-0.75, 1.3, -2.35); ctx.scene.add(face);
  const key = new THREE.DirectionalLight(0xffe4c8, 1.35); key.position.set(2.2, 2.7, 0.8); key.target.position.set(-0.75, 0.8, -1.7); key.castShadow = !PHONE; key.shadow.mapSize.set(1024, 1024);
  const c = key.shadow.camera; c.left = c.bottom = -1.1; c.right = c.top = 1.1; c.near = 1; c.far = 7; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.012; key.shadow.radius = 4; ctx.scene.add(key, key.target); L.key = key; L.face = face;
  for (const { o, kind } of meshList(ctx)) if (kind === 'live' || kind === 'glass') for (const m of [].concat(o.material)) if (m.isMeshStandardMaterial) { if (kind === 'glass' && !m.userData.wired) m.envMapIntensity *= 0.35; liveWire(m); }
  const W = [['floorLamp', 0.42], ['pendant', 0.27], ['deskLamp', 0.13], ['string', 0.18]], on = { w: 1 };
  ctx.tick((t, dt) => { let w = 0; for (const [k, s] of W) if (L[k]?.on !== false) w += s; on.w += (w - on.w) * (1 - Math.exp(-dt * 9)); mix.warm.value = on.w; key.intensity = 1.35 * on.w; if (ctx.state.party) mix.tint.value.setFromColor(PARTY.setHSL((t * 0.22) % 1, 0.75, 0.62)).multiplyScalar(1.5); else mix.tint.value.lerp(ONE, 1 - Math.exp(-dt * 6)); });
  renderer.toneMappingExposure = +(Q.get('exp') || 0.8);
  Object.assign(bloom, { strength: 0.22, radius: 0.55, threshold: 1.0 });
  const u = finalPass.uniforms; u.vig.value = 0.22; u.grain.value = 0.012; u.ca.value = 0; u.tone.value = 0.25;
}
const ONE = new THREE.Vector3(1, 1, 1), PARTY = new THREE.Color();

const barEl = document.getElementById('bar'); // the loader says one thing ("Preparing the experience"); only the bar moves
const tickUI = () => new Promise((r) => setTimeout(r, 0));
async function boot() {
  resize();
  for (let i = 0; i < stages.length; i++) {
    const [label, fn] = stages[i];
    if (barEl) barEl.style.transform = `scaleX(${(i + 0.4) / (stages.length + 1)})`;
    await tickUI();
    if (i === 2) await fonts; // labels are painted from here on
    const t0 = performance.now();
    try { await fn(); } catch (e) { console.error(label, e); window.__ERR = `${label}: ${e.stack || e}`; }
    (window.__times = window.__times || {})[label] = Math.round(performance.now() - t0);
  }
  mark('built');
  if (Q.has('bake')) { ctx.nav = { mode: 'home', zone: 'home' }; camera.position.set(3.02, 1.92, 2.74); for (const f of ctx.ticks) f(0, 0.016); (await import('./dump.js')).dump(ctx); return; } // dev: hand the room to tools/room/bake.py
  // light budget: every real light is paid for by every lit pixel, so keep only the ones that earn it
  if (ctx.lights.ai?.rect) ctx.lights.ai.rect.visible = false;
  if (ctx.lights.string?.lights?.[1]) { ctx.lights.string.lights[1].visible = false; ctx.lights.string.lights[0].intensity = ctx.lights.string.lights[2].intensity = 4.2; }
  if (barEl) barEl.style.transform = 'scaleX(0.94)';
  await tickUI();
  // compile every shader in parallel (off the main thread where the browser allows) before anything draws
  showAll(true);
  if (PHONE) lightenForPhone();
  if (!Q.has('noshare')) shareShaders();
  if (applyLight(ctx, await stored)) restLights();
  blankEnv();
  // (compile against a render target: that is where every frame is drawn, and the shader variant differs from the on-screen one)
  renderer.setRenderTarget(rt);
  try {
    if (renderer.compileAsync) await Promise.all([renderer.compileAsync(ctx.scene, camera), warmPost().catch((e) => console.warn(e))]);
    else renderer.compile(ctx.scene, camera);
  } catch (e) { console.warn(e); }
  renderer.setRenderTarget(null);
  mark('compiled');
  refreshShadows();
  mark('shadows');
  ctx.captureEnv();
  mark('env1');
  if (!PHONE) ctx.captureEnv(); // second bounce: the room lit by its own first capture
  mark('lit');
  const keys = [['initUI', 'ui'], ['initAudio', 'audio'], ['initNav', 'nav']];
  for (let i = 0; i < late.length; i++) {
    const m = await late[i];
    try { if (m instanceof Error) throw m; ctx[keys[i][1]] = m[keys[i][0]](ctx); } catch (e) { console.error(e); window.__ERR = `${keys[i][1]}: ${e.stack || e}`; }
  }
  mark('wired');
  frame(0);
  if (barEl) barEl.style.transform = 'scaleX(1)';
  ctx.ready = true; mark('ready');
  document.body.classList.add('ready', 'loaded');
  window.dispatchEvent(new Event('room-ready'));
  // straight into the room: no gate. Sound stays off until asked for (browsers require a gesture anyway).
  ctx.nav?.enter(Q.has('shot') || Q.has('skip'));
  if (Q.has('go')) { const g = Q.get('go'); (ctx.nav && (g.includes('-') ? ctx.nav.openItem(g) : ctx.nav.go(g))); }
  if (Q.has('shot') && Q.get('shot') !== '1') return shoot();
  if (Q.has('noraf')) setInterval(() => frame(performance.now()), 33); else renderer.setAnimationLoop(frame);
}

// ---------- review stills (dev): ?shot=NAME&cams=px,py,pz,tx,ty,tz,fov;...&wait=3 -> POST /__shot ----------
async function shoot() {
  const name = Q.get('shot'), wait = parseFloat(Q.get('wait') || '3');
  const cams = (Q.get('cams') || '').split(';').filter(Boolean).map((s) => s.split(',').map(Number));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const info = { err: null };
  try {
    if (Q.has('do')) { try { await (0, eval)(`(async (ctx) => { ${Q.get('do')} })`)(ctx); } catch (e) { info.doErr = String(e); } }
    let now = performance.now();
    for (let i = 0; i < Math.round(wait * 20); i++) { now += 50; frame(now); if (i % 8 === 0) await sleep(30); }
    const list = cams.length ? cams : [null];
    const cols = list.length > 1 ? 2 : 1, rows = Math.ceil(list.length / cols);
    const cw = canvas.width, ch = canvas.height;
    const sheet = document.createElement('canvas'); sheet.width = cw * cols; sheet.height = ch * rows;
    const g = sheet.getContext('2d');
    list.forEach((c, i) => {
      ctx.shotCam = c;
      for (let k = 0; k < 3; k++) { now += 50; frame(now); }
      g.drawImage(canvas, (i % cols) * cw, Math.floor(i / cols) * ch);
    });
    info.calls = renderer.info.render.calls; info.tris = renderer.info.render.triangles; info.times = window.__times; info.err = window.__ERR || null;
    info.programs = renderer.info.programs?.length; info.geoms = renderer.info.memory.geometries; info.tex = renderer.info.memory.textures;
    const blob = await new Promise((r) => sheet.toBlob(r, 'image/jpeg', 0.9));
    await fetch(`/__shot?name=${name}.jpg`, { method: 'POST', body: blob });
  } catch (e) { info.err = String(e.stack || e); }
  await fetch(`/__shot?name=${name}.txt`, { method: 'POST', body: JSON.stringify(info) });
}

// ---------- frame ----------
const clock = { last: 0, t: Q.has('t') ? parseFloat(Q.get('t')) : 0 };
const paused = Q.has('pause');
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - clock.last) / 1000)); clock.last = now;
  if (!paused) clock.t += dt;
  const t = ctx.state.t = clock.t;
  for (const f of ctx.ticks) f(t, dt);
  ctx.nav?.update?.(t, dt);
  if (ctx.shotCam || Q.has('cam')) {
    const c = ctx.shotCam || Q.get('cam').split(',').map(Number);
    camera.position.set(c[0], c[1], c[2]); camera.lookAt(c[3], c[4], c[5]);
    if (c[6]) { camera.fov = c[6]; camera.updateProjectionMatrix(); }
  }
  if (ctx.shadowDirty > 0) { refreshShadows(); ctx.shadowDirty--; }
  // dollhouse rule: the near wall and the lid vanish when you stand outside them
  const h = ctx.hideFromOutside, p = camera.position;
  if (h) {
    const inside = p.x > ROOM.x0 && p.x < ROOM.x1 && p.z > ROOM.z0 && p.z < ROOM.z1 && p.y < ROOM.H;
    h.front.visible = p.z < ROOM.z1 - 0.02;
    h.ceil.visible = inside;
  }
  if (ctx.ready && ctx.ui?.frameOpen) return; // a game or video covers the room: leave the GPU to it
  finalPass.uniforms.t.value = t;
  composer.render(dt);
  if (ctx.ready && !Q.has('shot') && !Q.has('q') && dt > 0 && dt < 0.25) {
    gov.acc += dt; gov.n++;
    if (gov.n >= 80) {
      const avg = gov.acc / gov.n; gov.acc = 0; gov.n = 0;
      if (gov.hold > 0) gov.hold--; else if (avg > 1 / 43 && gov.level < gov.scale.length - 1) { gov.level++; gov.hold = 2; resize(); if (gov.level === 3) gtao.enabled = false; }
    }
  }
}

boot();

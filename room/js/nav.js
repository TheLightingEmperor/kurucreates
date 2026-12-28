// nav.js — you are standing in the room. Drag to look, click the floor (or WASD) to walk,
// click things to use them. Zones and items glide the camera to a good spot and open a panel;
// stepping back leaves you standing right there.
import * as THREE from 'three';
import { ZONES, ITEMS, byZone } from './content.js';
import { clamp, lerp, ease } from './kit.js';

const EYE = 1.56;
// furniture footprints [x0, x1, z0, z1] — where feet cannot go
const BLOCKS = [
  [-3.6, 0.55, -3.0, -1.22],   // bookshelf, desk, chair
  [0.55, 1.2, -3.0, -2.35],    // fridge
  [1.2, 3.6, -3.0, -2.5],      // radiator + sill
  [2.6, 3.6, -2.6, -1.7],      // telescope, guitar, amp
  [-3.6, -3.0, -1.95, 0.45],   // agent console
  [-3.6, -2.85, 0.55, 2.25],   // workbench
  [-2.95, -2.3, 0.95, 1.6],    // shop stool
  [-3.6, -2.55, 2.1, 3.0],     // arcade
  [-2.68, -1.42, 1.36, 2.6],   // scrambler plinth
  [-0.08, 0.92, -0.45, 1.45],  // couch
  [1.42, 2.02, -0.05, 1.05],   // coffee table
  [1.0, 1.56, -1.14, -0.58],   // floor lamp
  [-1.2, -0.6, 2.0, 2.6],      // pouf
  [3.12, 3.6, -1.4, 1.2],      // media console
  [2.6, 3.3, 1.1, 1.75],       // cinema camera
  [2.92, 3.5, -1.78, -1.18],   // LED panel
];
const BODY = 0.18;

export function initNav(ctx) {
  const cam = ctx.camera, dom = ctx.renderer.domElement, ui = ctx.ui;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
  const nav = { mode: 'home', zone: 'home', item: null, entered: false };

  ctx.views.about = ctx.views.about || { cam: [0.62, 1.14, -0.5], look: [-0.75, 1.06, -1.8], fov: 38 }; // at his eye level: the sculpt looks slightly down
  ctx.views.contact = ctx.views.contact || { cam: [1.45, 1.38, 2.74], look: [3.6, 0.92, 2.2], fov: 50 };
  ctx.views.home = { cam: [3.02, 1.92, 2.74], look: [-0.75, 0.98, -1.5], fov: 60 };
  ctx.views.homeTall = { cam: [3.0, 1.86, 2.72], look: [-0.62, 0.42, -1.25], fov: 50 };
  const zoneMark = { videos: [2.92, 1.62, 1.42], ai: [-3.45, 2.42, -0.75], design: [-3.3, 2.5, 1.5], about: [ctx.desk ? ctx.desk.x : -0.75, 1.72, -1.75], contact: [3.5, 2.2, 2.15] };

  // ---------- where feet may go ----------
  function resolve(p) {
    p.x = clamp(p.x, -3.25, 3.25); p.z = clamp(p.z, -2.7, 2.68);
    for (let pass = 0; pass < 3; pass++) for (const b of BLOCKS) {
      const x0 = b[0] - BODY, x1 = b[1] + BODY, z0 = b[2] - BODY, z1 = b[3] + BODY;
      if (p.x <= x0 || p.x >= x1 || p.z <= z0 || p.z >= z1) continue;
      const dl = p.x - x0, dr = x1 - p.x, db = p.z - z0, df = z1 - p.z, m = Math.min(dl, dr, db, df);
      if (m === dl) p.x = x0; else if (m === dr) p.x = x1; else if (m === db) p.z = z0; else p.z = z1;
      p.x = clamp(p.x, -3.25, 3.25); p.z = clamp(p.z, -2.7, 2.68);
    }
    return p;
  }
  // route finding: a coarse grid over the floor, breadth-first, then straightened
  const solid = (x, z) => Math.abs(x) > 3.25 || z < -2.7 || z > 2.68 || BLOCKS.some((b) => x > b[0] - BODY && x < b[1] + BODY && z > b[2] - BODY && z < b[3] + BODY);
  const CELL = 0.08, GX0 = -3.25, GZ0 = -2.7, GW = Math.floor(6.5 / CELL) + 1, GH = Math.floor(5.38 / CELL) + 1;
  const freeCell = new Uint8Array(GW * GH);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) freeCell[j * GW + i] = solid(GX0 + i * CELL, GZ0 + j * CELL) ? 0 : 1;
  const sight = (ax, az, bx, bz) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.06); for (let k = 1; k < n; k++) { const u = k / n; if (solid(ax + (bx - ax) * u, az + (bz - az) * u)) return false; } return true; };
  const nearestFree = (x, z) => { let best = -1, bd = 1e9; const ci = Math.round((x - GX0) / CELL), cj = Math.round((z - GZ0) / CELL); for (let r = 0; r < 20 && best < 0; r++) for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) { if (i < 0 || j < 0 || i >= GW || j >= GH || !freeCell[j * GW + i]) continue; const d = (i - ci) ** 2 + (j - cj) ** 2; if (d < bd) { bd = d; best = j * GW + i; } } return best; };
  const prev = new Int32Array(GW * GH), queue = new Int32Array(GW * GH);
  function route(fx, fz, tx, tz) {
    if (sight(fx, fz, tx, tz) && !solid(fx, fz)) return [[tx, tz]];
    const s = nearestFree(fx, fz), g = nearestFree(tx, tz); if (s < 0 || g < 0) return [[tx, tz]];
    prev.fill(-1); prev[s] = s; let qh = 0, qt = 0; queue[qt++] = s;
    while (qh < qt) {
      const c = queue[qh++]; if (c === g) break;
      const ci = c % GW, cj = (c / GW) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= GW || j >= GH) continue;
        const n = j * GW + i; if (prev[n] >= 0 || !freeCell[n]) continue;
        if (di && dj && (!freeCell[cj * GW + i] || !freeCell[j * GW + ci])) continue; // no cutting corners
        prev[n] = c; queue[qt++] = n;
      }
    }
    if (prev[g] < 0) return [[tx, tz]];
    const cells = []; for (let c = g; c !== s; c = prev[c]) cells.push(c); cells.reverse();
    const pts = cells.map((c) => [GX0 + (c % GW) * CELL, GZ0 + ((c / GW) | 0) * CELL]); pts.push([tx, tz]);
    const out = []; let ax = fx, az = fz, k = 0;
    while (k < pts.length) { let far = k; for (let m = pts.length - 1; m > k; m--) if (sight(ax, az, pts[m][0], pts[m][1])) { far = m; break; } out.push(pts[far]); ax = pts[far][0]; az = pts[far][1]; k = far + 1; }
    return out;
  }
  const blocked = (x, z) => BLOCKS.some((b) => x > b[0] && x < b[1] && z > b[2] && z < b[3]) || Math.abs(x) > 3.45 || z < -2.9 || z > 2.9;

  // ---------- state ----------
  const SPAWN = { pos: new THREE.Vector3(0.28, EYE, 2.4), yaw: 0.15, pitch: -0.06 };
  const walk = { pos: new THREE.Vector3(0.28, EYE, 2.66), want: SPAWN.pos.clone(), yaw: SPAWN.yaw, pitch: SPAWN.pitch, yawT: SPAWN.yaw, pitchT: SPAWN.pitch, dist: 0, auto: true, path: [] };
  const cur = { pos: walk.pos.clone(), quat: new THREE.Quaternion(), fov: 62 };
  const tw = { on: false, t: 0, dur: 1, a: { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 60 }, b: { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 60 }, c: new THREE.Vector3() };
  const look = { yaw: 0, pitch: 0, yawT: 0, pitchT: 0, px: 0, py: 0, pxS: 0, pyS: 0 };
  const shift = { x: 0, target: 0, y: 0, targetY: 0 };
  const keys = new Set();
  const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _m = new THREE.Matrix4(), _up = new THREE.Vector3(0, 1, 0), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _f = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _p = new THREE.Vector3();
  const walkFov = () => { const a = ctx.vw / ctx.vh; return a < 0.8 ? 78 : a < 1.25 ? 68 : 60; };
  const walkQuat = (out) => out.setFromEuler(_e.set(walk.pitch, walk.yaw, 0, 'YXZ'));

  function walkTo(x, z) { walk.want.set(x, EYE, z); resolve(walk.want); walk.path = route(walk.pos.x, walk.pos.z, walk.want.x, walk.want.z); walk.auto = true; }

  function focusPose(out) {
    const s = nav.mode === 'item' && nav.item && ctx.spots[nav.item]?.cam ? ctx.spots[nav.item] : null;
    let v = s ? { cam: s.cam, look: s.look, fov: s.fov || (ctx.views[nav.zone]?.fov || 42) - 4 } : ctx.views[nav.zone];
    if (nav.mode === 'home' && ctx.vw < ctx.vh) v = ctx.views.homeTall;
    const aspect = ctx.vw / ctx.vh, f = THREE.MathUtils.degToRad(v.fov || 42);
    out.pos.set(...v.cam);
    out.quat.setFromRotationMatrix(_m.lookAt(out.pos, _a.set(...v.look), _up));
    out.fov = aspect < 1.2 ? clamp(THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(f / 2) * Math.min(2.1, 1.2 / aspect))), 20, 86) : (v.fov || 42);
    return out;
  }
  function fly(dur) {
    tw.a.pos.copy(cur.pos); tw.a.quat.copy(cur.quat); tw.a.fov = cur.fov;
    focusPose(tw.b);
    const d = tw.a.pos.distanceTo(tw.b.pos);
    tw.dur = reduce ? 0.3 : (dur || clamp(0.8 + d * 0.22, 1.0, 2.4));
    tw.c.copy(tw.a.pos).lerp(tw.b.pos, 0.5); tw.c.y = Math.min(2.3, tw.c.y + 0.12 + d * 0.04); // a slight rise, like standing up to cross the room
    tw.t = 0; tw.on = true; look.yawT = look.pitchT = 0;
    if (d > 0.5) ctx.audio?.whoosh?.(tw.dur);
  }
  // leave a focus view: you stay where the camera is, standing, free to look and walk
  function toWalk() {
    walk.pos.copy(cur.pos);
    _e.setFromQuaternion(cur.quat, 'YXZ'); walk.yaw = walk.yawT = _e.y; walk.pitch = _e.x; walk.pitchT = clamp(_e.x, -0.35, 0.3);
    walk.want.copy(resolve(_a.copy(cur.pos))); walk.want.y = EYE; walk.auto = true; walk.path = [];
    tw.on = false; nav.mode = 'walk'; nav.zone = 'home'; nav.item = null;
  }

  // ---------- state changes ----------
  function setHash(h) { try { history.replaceState(null, '', h ? `#${h}` : location.pathname + location.search); } catch (e) { /* file:// */ } }
  function syncChrome() {
    document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('on', a.dataset.go === nav.zone));
    const walking = nav.mode === 'home';
    document.getElementById('back').hidden = walking;
    document.querySelector('#back span').textContent = nav.mode === 'item' ? ZONES[nav.zone]?.title || 'Back' : 'Whole room';
    const touch = matchMedia('(pointer: coarse)').matches;
    document.getElementById('hint').textContent = nav.mode !== 'walk' && !walking ? '' : walking ? (touch ? 'Tap anything. Drag to look around.' : 'Click anything. Drag to look around, click the floor to walk.') : (ZONES[nav.zone]?.hint || 'Drag to look around, Esc to step back.');
    shift.target = ui.panelOpen && ctx.vw > 820 ? Math.min(410, ctx.vw * 0.36) * 0.5 : 0;
    shift.targetY = ui.panelOpen && ctx.vw <= 820 ? ctx.vh * 0.24 : 0;
    document.body.dataset.zone = nav.zone;
  }
  const nearestAngle = (target, from) => { let d = (target - from) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return from + d; };
  nav.go = (z) => {
    if (!nav.entered) return;
    ctx.guide?.interrupt?.();
    if (z === 'home' || !ZONES[z]) { // back to where you came in
      ui.closePanel(); setHash(''); nav.mode = 'home'; nav.zone = 'home'; nav.item = null; syncChrome(); fly(); return;
    }
    if (!ctx.views[z]) { ui.toast('That corner is still being built.'); return; }
    nav.mode = 'zone'; nav.zone = z; nav.item = null;
    ui.showZone(z); setHash(z); syncChrome(); fly();
    if (z === 'about') setTimeout(() => ctx.man?.wave(), 900);
    if (z === 'contact') ctx.eggs?.ring?.();
  };
  nav.openItem = (id) => {
    const it = ITEMS[id]; if (!it || !nav.entered) return;
    ctx.guide?.interrupt?.();
    nav.mode = 'item'; nav.zone = it.zone; nav.item = id;
    ui.showItem(id); setHash(id); syncChrome(); fly();
    ctx.audio?.blip?.();
  };
  // the guide drives these: glide to a zone or item without opening its panel
  nav.tour = (st) => { nav.mode = st.item ? 'item' : 'zone'; nav.zone = st.zone; nav.item = st.item || null; ui.closePanel(); setHash(''); syncChrome(); fly(); if (st.zone === 'about' && !st.item) setTimeout(() => ctx.man?.wave(), 900); };
  nav.release = () => nav.go('home');
  nav.back = () => {
    if (ui.frameOpen) return ui.closeFrame();
    if (ctx.guide?.touring) return ctx.guide.stop();
    if (ui.current?.eggs) { ui.closePanel(); if (nav.mode === 'item') ui.showItem(nav.item); else if (nav.mode === 'zone') ui.showZone(nav.zone); syncChrome(); return; }
    if (nav.mode === 'item') return nav.go(nav.zone);
    if (nav.mode === 'zone' || nav.mode === 'walk') nav.go('home');
  };
  nav.enter = (instant) => {
    nav.entered = true;
    document.body.classList.add('in');
    const h = decodeURIComponent(location.hash.slice(1));
    focusPose(cur); if (!instant && !reduce) { cur.pos.y += 0.12; cur.fov += 5; }
    if (ITEMS[h]) { nav.mode = 'item'; nav.zone = ITEMS[h].zone; nav.item = h; ui.showItem(h); fly(instant ? 0.01 : 0); } else if (ZONES[h] && h !== 'home' && ctx.views[h]) { nav.mode = 'zone'; nav.zone = h; ui.showZone(h); fly(instant ? 0.01 : 0); }
    syncChrome();
  };
  nav.onResize = () => { syncChrome(); };

  // ---------- markers ----------
  const marks = document.getElementById('marks'), mk = [];
  const addMark = (cls, pos, html, color, onClick, show) => {
    const el = document.createElement('button'); el.className = `mk ${cls}`; el.style.setProperty('--c', color); el.innerHTML = `<span class="dot"></span><span class="lab">${html}</span>`;
    el.tabIndex = -1; el.addEventListener('click', (e) => { e.stopPropagation(); onClick(); });
    marks.appendChild(el); mk.push({ el, pos: pos.isVector3 ? pos : V(pos), show, vis: false });
  };
  Object.entries(zoneMark).forEach(([z, p], i) => { if (ctx.views[z]) addMark('zone', p, z === 'about' ? 'Karan' : z === 'contact' ? 'Say hello' : ZONES[z].title, ZONES[z].color, () => nav.go(z), () => nav.mode === 'walk' || nav.mode === 'home'); });
  Object.values(ctx.spots).forEach((s) => { const it = ITEMS[s.id]; if (!it) return; addMark('item', s.pos, it.title, ZONES[it.zone].color, () => nav.openItem(s.id), () => (nav.zone === it.zone && nav.item !== s.id) || (nav.mode === 'walk' && cur.pos.distanceToSquared(s.pos) < 6.2)); });
  function updateMarks() {
    for (const m of mk) {
      const want = nav.entered && m.show() && !tw.on;
      let on = false;
      if (want) { _p.copy(m.pos).project(cam); on = _p.z < 1 && Math.abs(_p.x) < 0.98 && _p.y < 0.86 && _p.y > -0.9; if (on) m.el.style.transform = `translate(${((_p.x * 0.5 + 0.5) * ctx.vw).toFixed(1)}px, ${((-_p.y * 0.5 + 0.5) * ctx.vh).toFixed(1)}px)`; }
      if (on !== m.vis) { m.vis = on; m.el.classList.toggle('show', on); }
    }
  }

  // ---------- floor ring: where a click would take you ----------
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.17, 48), new THREE.MeshBasicMaterial({ color: 0xf0ede6, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.022; ring.renderOrder = 12; ctx.room.add(ring);
  const ringS = { want: 0, pulse: 0 };

  // ---------- pointer ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), tip = document.getElementById('tip');
  const ptr = { down: false, x: 0, y: 0, moved: 0, dirty: false, last: 0 };
  function pick(x, y) {
    ndc.set((x / ctx.vw) * 2 - 1, -(y / ctx.vh) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    const hits = ray.intersectObjects(ctx.hits, true);
    for (const h of hits) {
      if (h.object.isSprite || h.object.isPoints) continue;
      let o = h.object; while (o && !o.userData.hit) o = o.parent;
      if (o) return { data: o.userData.hit, obj: o, point: h.point };
    }
    return null;
  }
  function floorAt() { // uses the ray left by pick()
    const o = ray.ray.origin, d = ray.ray.direction; if (d.y > -0.06) return null;
    const t = -o.y / d.y; if (t > 9) return null;
    const x = o.x + d.x * t, z = o.z + d.z * t;
    return blocked(x, z) ? null : _b.set(x, 0, z);
  }
  function act(hit) {
    const id = hit.data.id;
    if (id.startsWith('zone:')) return nav.go(id.slice(5));
    if (id.startsWith('item:')) return nav.openItem(id.slice(5));
    if (id === 'guide') return ctx.guide?.menu?.();
    if (id === 'about') { ctx.eggs?.trigger?.('wave'); return nav.zone === 'about' ? ctx.man?.wave() : nav.go('about'); }
    if (id.startsWith('egg:')) return ctx.eggs?.trigger?.(id.slice(4), hit);
  }
  dom.addEventListener('pointerdown', (e) => { if (!nav.entered) return; ptr.down = true; ptr.x = e.clientX; ptr.y = e.clientY; ptr.moved = 0; dom.setPointerCapture?.(e.pointerId); });
  dom.addEventListener('pointermove', (e) => {
    const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y; ptr.x = e.clientX; ptr.y = e.clientY; ptr.dirty = true;
    look.px = (e.clientX / ctx.vw) * 2 - 1; look.py = (e.clientY / ctx.vh) * 2 - 1;
    if (!ptr.down) return;
    ptr.moved += Math.abs(dx) + Math.abs(dy);
    const k = (cam.fov / 60) * (e.pointerType === 'touch' ? 0.0042 : 0.0032);
    if (nav.mode === 'walk') { walk.yawT += dx * k; walk.pitchT = clamp(walk.pitchT + dy * k * 0.8, -0.85, 0.7); } else { look.yawT = clamp(look.yawT + dx * 0.0022, -0.6, 0.6); look.pitchT = clamp(look.pitchT + dy * 0.0018, -0.32, 0.32); }
  });
  dom.addEventListener('pointerup', (e) => {
    if (!ptr.down) return; ptr.down = false;
    if (ptr.moved >= 7 || tw.on) return;
    const h = pick(e.clientX, e.clientY); if (h) return act(h);
    if (nav.mode === 'home') { const f = floorAt(); if (f) toWalk(); }
    if (nav.mode === 'walk') { const f = floorAt(); if (f) { walkTo(f.x, f.z); ring.position.set(walk.want.x, 0.022, walk.want.z); ringS.pulse = 1; ctx.audio?.step?.(); } }
  });
  dom.addEventListener('pointercancel', () => { ptr.down = false; });
  dom.addEventListener('pointerleave', () => { tip.classList.remove('show'); look.px = look.py = 0; ringS.want = 0; });
  dom.addEventListener('wheel', (e) => {
    e.preventDefault(); if (!nav.entered || nav.mode !== 'walk') return;
    const s = clamp(-e.deltaY * 0.0035, -0.7, 0.7);
    walk.want.x += -Math.sin(walk.yaw) * s; walk.want.z += -Math.cos(walk.yaw) * s; resolve(walk.want); walk.auto = true; walk.path = [];
  }, { passive: false });
  function hover() {
    if (!ptr.dirty || ptr.down || tw.on || !nav.entered) return;
    const now = performance.now(); if (now - ptr.last < 70) return; ptr.last = now; ptr.dirty = false;
    const h = pick(ptr.x, ptr.y);
    const f = !h && (nav.mode === 'walk' || nav.mode === 'home') ? floorAt() : null;
    dom.style.cursor = h ? 'pointer' : 'grab';
    if (h && h.data.label) { tip.textContent = h.data.label; tip.style.transform = `translate(${ptr.x + 14}px, ${ptr.y + 16}px)`; tip.classList.add('show'); } else tip.classList.remove('show');
    if (f && ringS.pulse <= 0) { ring.position.set(f.x, 0.022, f.z); ringS.want = 1; } else if (!f) ringS.want = 0;
  }

  // ---------- keys ----------
  const order = ['videos', 'ai', 'design', 'about', 'contact'];
  const MOVE = { w: 1, s: 1, a: 1, d: 1, arrowup: 1, arrowdown: 1, arrowleft: 1, arrowright: 1 };
  window.addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, textarea')) return;
    if (!nav.entered) return;
    if (e.key === 'Escape') return nav.back();
    if (!ui.frameOpen && ctx.guide?.key?.(e)) return;
    const inSeq = ctx.eggs?.key?.(e);
    if (ui.frameOpen || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k >= '1' && k <= '5') return nav.go(order[+k - 1]);
    if (k === '0' || k === 'h') return nav.go('home');
    if (k === 'm') return document.getElementById('sound').click();
    if (nav.mode === 'home' && 'wasd'.includes(k)) toWalk();
    if (nav.mode === 'walk') { if (MOVE[k]) { keys.add(k); e.preventDefault(); } return; }
    if (inSeq) return;
    if (k === 'arrowright' || k === 'arrowleft') {
      const d = k === 'arrowright' ? 1 : -1;
      if (nav.mode === 'item') { const s = byZone(nav.zone), i = s.findIndex((q) => q.id === nav.item); return nav.openItem(s[(i + d + s.length) % s.length].id); }
      const i = order.indexOf(nav.zone); return nav.go(order[(i + d + order.length) % order.length]);
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());
  document.getElementById('back').addEventListener('click', () => nav.back());
  window.addEventListener('hashchange', () => { const h = decodeURIComponent(location.hash.slice(1)); if (ITEMS[h] && nav.item !== h) nav.openItem(h); else if (ZONES[h] && nav.zone !== h) nav.go(h); });

  // ---------- per frame ----------
  nav.update = (t, dt) => {
    if (tw.on) {
      tw.t += dt / tw.dur; const u = ease(Math.min(1, tw.t));
      focusPose(tw.b);
      _a.copy(tw.a.pos).lerp(tw.c, u); _b.copy(tw.c).lerp(tw.b.pos, u); cur.pos.copy(_a).lerp(_b, u);
      cur.quat.copy(tw.a.quat).slerp(tw.b.quat, Math.min(1, u * 1.1));
      cur.fov = lerp(tw.a.fov, tw.b.fov, u);
      if (tw.t >= 1) tw.on = false;
    } else if (nav.mode === 'walk') {
      let fwd = 0, side = 0, turn = 0;
      if (keys.has('w') || keys.has('arrowup')) fwd += 1; if (keys.has('s') || keys.has('arrowdown')) fwd -= 1;
      if (keys.has('d')) side += 1; if (keys.has('a')) side -= 1;
      if (keys.has('arrowleft')) turn += 1; if (keys.has('arrowright')) turn -= 1;
      walk.yawT += turn * 1.7 * dt;
      if (fwd || side) {
        const sy = Math.sin(walk.yaw), cy = Math.cos(walk.yaw), n = Math.hypot(fwd, side);
        walk.want.x = walk.pos.x + (-sy * fwd + cy * side) / n * 0.35; walk.want.z = walk.pos.z + (-cy * fwd - sy * side) / n * 0.35;
        resolve(walk.want); walk.auto = false; walk.path = [];
        _a.set(walk.want.x - walk.pos.x, 0, walk.want.z - walk.pos.z); const l = _a.length();
        if (l > 1e-4) { const st = Math.min(l, 2.1 * dt); walk.pos.x += _a.x / l * st; walk.pos.z += _a.z / l * st; walk.dist += st; }
      } else {
        // follow the route one corner at a time, easing in to the final spot
        const wp = walk.path.length ? walk.path[0] : null, tx = wp ? wp[0] : walk.want.x, tz = wp ? wp[1] : walk.want.z;
        _a.set(tx - walk.pos.x, 0, tz - walk.pos.z); const l = _a.length(), rem = Math.hypot(walk.want.x - walk.pos.x, walk.want.z - walk.pos.z);
        if (l > 0.004) { const st = Math.min(l, clamp(rem * 2.6, 0.25, 2.5) * dt); walk.pos.x += _a.x / l * st; walk.pos.z += _a.z / l * st; walk.dist += st; }
        if (wp && l < 0.07) walk.path.shift();
      }
      // furniture pushes you out gently (matters when you stand up out of a seated view)
      _a.copy(walk.pos); resolve(_a); const kr = 1 - Math.exp(-dt * 7); walk.pos.x = lerp(walk.pos.x, _a.x, kr); walk.pos.z = lerp(walk.pos.z, _a.z, kr);
      walk.pos.y = lerp(walk.pos.y, EYE, 1 - Math.exp(-dt * 4));
      const kk = 1 - Math.exp(-dt * 14);
      walk.yaw = lerp(walk.yaw, walk.yawT, kk); walk.pitch = lerp(walk.pitch, walk.pitchT, kk);
      cur.pos.copy(walk.pos); cur.pos.y += Math.sin(walk.dist * 7.2) * 0.011 + Math.sin(t * 0.9) * 0.003;
      walkQuat(cur.quat);
      cur.fov = lerp(cur.fov, walkFov(), 1 - Math.exp(-dt * 3.5));
    } else { // holding a focus view (it may move on resize)
      focusPose(tw.b); const k = 1 - Math.exp(-dt * 5);
      cur.pos.lerp(tw.b.pos, k); cur.quat.slerp(tw.b.quat, k); cur.fov = lerp(cur.fov, tw.b.fov, k);
    }
    cam.position.copy(cur.pos); cam.quaternion.copy(cur.quat); cam.fov = cur.fov;
    if (nav.mode !== 'walk' && !tw.on) { // a little head movement with the mouse, more with a drag
      look.pxS = lerp(look.pxS, look.px, 1 - Math.exp(-dt * 3)); look.pyS = lerp(look.pyS, look.py, 1 - Math.exp(-dt * 3));
      if (!ptr.down) { look.yawT *= 1 - Math.min(1, dt * 0.6); look.pitchT *= 1 - Math.min(1, dt * 0.6); }
      look.yaw = lerp(look.yaw, look.yawT, 1 - Math.exp(-dt * 8)); look.pitch = lerp(look.pitch, look.pitchT, 1 - Math.exp(-dt * 8));
      cam.getWorldDirection(_f); _r.crossVectors(_f, cam.up).normalize(); _u.crossVectors(_r, _f);
      cam.position.addScaledVector(_r, look.pxS * 0.1).addScaledVector(_u, -look.pyS * 0.06);
      cam.rotateY(-look.yaw - look.pxS * 0.035); cam.rotateX(-look.pitch - look.pyS * 0.02);
    } else { look.yaw = look.pitch = 0; look.pxS = look.pyS = 0; }
    shift.x = lerp(shift.x, shift.target, 1 - Math.exp(-dt * 4)); shift.y = lerp(shift.y, shift.targetY, 1 - Math.exp(-dt * 4));
    if (Math.abs(shift.x) > 0.5 || Math.abs(shift.y) > 0.5) cam.setViewOffset(ctx.vw, ctx.vh, shift.x, shift.y, ctx.vw, ctx.vh); else if (cam.view && cam.view.enabled) cam.clearViewOffset();
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    // floor ring
    const pulsing = ringS.pulse > 0;
    ringS.pulse = Math.max(0, ringS.pulse - dt * 1.6);
    const ro = nav.mode === 'walk' && !tw.on ? Math.max(ringS.want * 0.28, ringS.pulse * 0.8) : 0;
    ring.material.opacity = lerp(ring.material.opacity, ro, 1 - Math.exp(-dt * 10)); ring.visible = ring.material.opacity > 0.01;
    ring.scale.setScalar(pulsing ? 1 + (1 - ringS.pulse) * 0.9 : 1);
    hover(); updateMarks();
  };
  nav.pose = cur; nav.walk = walk; nav.route = route; nav.solid = solid;
  syncChrome();
  return nav;
}

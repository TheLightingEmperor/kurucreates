// guide.js — Kuru, the room's guide. A palm-sized hovering robot that keeps you company,
// offers a tour, flies to each piece and tells you what it is. Click him to ask the way.
import * as THREE from 'three';
import { rbox, cyl, add, group, sphere, glow, clamp, lerp, TAU } from './kit.js';
import { ZONES, ITEMS, byZone } from './content.js';

const ZONE_SAY = {
  about: "That's Karan. Films, 3D and AI agents, all from that one chair. Click him and he'll turn round.",
  videos: 'The edit bay. Brand films, AI ads, avatars and short-form. Everything on the console is a reel.',
  ai: 'Mission control. Each screen is an agent or platform he shipped, running live. The cartridges are the early ones.',
  design: "The workbench. These are the real models, built in code. The arcade plays his game, right here.",
  contact: "And that's the door. Email, a call or the form: he reads all of it.",
};
const firstSentence = (s) => { const m = String(s || '').match(/^.*?[.!?](\s|$)/); return (m ? m[0] : String(s || '')).trim(); };

export async function buildGuide(ctx) {
  const { room } = ctx;
  const G = ctx.guide = { touring: false, i: 0, stops: [], driving: false };

  // ---------------------------------------------------------------- the little robot
  const k = group(room, { name: 'kuru', p: [0.0, 1.3, 1.2] });
  const tilt = group(k);
  const shell = new THREE.MeshPhysicalMaterial({ color: 0xf1e9d6, roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.22, envMapIntensity: 1.1 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: 0.45, metalness: 0.4 });
  add(tilt, rbox(0.172, 0.142, 0.132, 0.058, 8), shell, { cast: false });
  add(tilt, rbox(0.14, 0.092, 0.02, 0.034, 6), trim, { p: [0, 0.004, 0.06], cast: false });           // visor
  add(tilt, new THREE.TorusGeometry(0.05, 0.008, 8, 36), trim, { p: [0, -0.07, 0], r: [Math.PI / 2, 0, 0], cast: false }); // thruster ring
  const jet = add(tilt, cyl(0.036, 0.024, 0.012, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xc8ff47).multiplyScalar(1.6) }), { p: [0, -0.076, 0], cast: false });
  const under = glow(tilt, 0xc8ff47, 0.22, [0, -0.11, 0], 0.35);
  // antenna with a light on the end
  add(tilt, cyl(0.0022, 0.003, 0.05, 6), trim, { p: [0.03, 0.094, -0.01], r: [0, 0, -0.2], cast: false });
  const tipMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3b4e).multiplyScalar(1.6) });
  add(tilt, sphere(0.0085, 12, 10), tipMat, { p: [0.036, 0.122, -0.01], cast: false });
  const tipGlow = glow(tilt, 0xff3b4e, 0.07, [0.036, 0.122, -0.01], 0.6);
  // two stubby fins that flap
  const fins = [];
  for (const sx of [-1, 1]) { const f = group(tilt, { p: [sx * 0.086, 0.0, -0.005] }); add(f, rbox(0.014, 0.05, 0.07, 0.007, 3), shell, { p: [sx * 0.012, 0, 0], cast: false }); add(f, rbox(0.004, 0.034, 0.05, 0.002, 1), new THREE.MeshStandardMaterial({ color: 0x6ea8ff, roughness: 0.4 }), { p: [sx * 0.0205, 0, 0], cast: false }); fins.push(f); }
  // little screw heads and a serial plate: he is a real object
  for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) add(tilt, cyl(0.0035, 0.0035, 0.002, 8), trim, { p: [sx * 0.058, sy * 0.045, 0.062], r: [Math.PI / 2, 0, 0], cast: false });
  add(tilt, rbox(0.03, 0.01, 0.002, 0.001, 1), new THREE.MeshStandardMaterial({ color: 0xb08a48, metalness: 1, roughness: 0.35 }), { p: [0, -0.02, -0.0665], cast: false });

  // the face: two eyes on a little screen
  const F = { mood: 'idle', lx: 0, ly: 0, talk: 0, blinkAt: 2 };
  const face = ctx.screens.add('kuru', 176, 112, (g, t, w, h) => {
    g.fillStyle = '#07080b'; g.fillRect(0, 0, w, h);
    const blink = (t % 3.7) > 3.56 || F.mood === 'blink';
    const ex = F.lx * 12, ey = F.ly * 8;
    g.fillStyle = '#C8FF47'; g.strokeStyle = '#C8FF47'; g.lineCap = 'round'; g.lineWidth = 9;
    for (const sx of [-1, 1]) {
      const cx = w / 2 + sx * 34 + ex, cy = h * 0.44 + ey;
      if (F.mood === 'happy') { g.beginPath(); g.arc(cx, cy + 8, 15, Math.PI * 1.12, Math.PI * 1.88); g.stroke(); }
      else if (blink) { g.beginPath(); g.moveTo(cx - 13, cy); g.lineTo(cx + 13, cy); g.stroke(); }
      else { g.beginPath(); g.roundRect(cx - 12, cy - 17, 24, 34, 11); g.fill(); g.fillStyle = '#07080b'; g.beginPath(); g.arc(cx + 4 + F.lx * 3, cy - 7, 4, 0, 7); g.fill(); g.fillStyle = '#C8FF47'; }
    }
    // a tiny mouth that moves when he talks
    const m = F.talk > 0 ? 3 + Math.abs(Math.sin(t * 17)) * 7 : 0;
    g.lineWidth = 5; g.beginPath();
    if (m > 0) { g.roundRect(w / 2 - 8 + ex * 0.6, h * 0.76 + ey * 0.5 - m / 2, 16, m, 3); g.fill(); } else { g.arc(w / 2 + ex * 0.6, h * 0.72 + ey * 0.5, 9, Math.PI * 0.2, Math.PI * 0.8); g.stroke(); }
  }, { fps: 15, gain: 1.35 });
  const facePlane = add(tilt, new THREE.PlaneGeometry(0.126, 0.08), face.mat, { p: [0, 0.004, 0.0705], cast: false, recv: false });
  ctx.hit(k, { id: 'guide', label: 'Kuru, your guide', cursor: 'pointer' });
  ctx.envHide = (ctx.envHide || []).concat([k]);
  void facePlane;

  // ---------------------------------------------------------------- the speech bubble
  const el = document.createElement('div'); el.id = 'guide'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Kuru, your guide');
  el.innerHTML = '<div class="who"><b>KURU</b><span class="prog"></span><button class="gx" aria-label="Dismiss">✕</button></div><p class="txt"></p><div class="acts"></div><div class="mini"></div>';
  document.body.appendChild(el);
  const $txt = el.querySelector('.txt'), $acts = el.querySelector('.acts'), $mini = el.querySelector('.mini'), $prog = el.querySelector('.prog');
  const B = { open: false, full: '', shown: 0, hideAt: 0 };
  function say(text, acts = [], mini = [], { prog = '', hold = 0 } = {}) {
    B.full = text; B.shown = 0; B.open = true; B.hideAt = hold ? ctx.state.t + hold : 0;
    $txt.textContent = ''; $prog.textContent = prog;
    const mk = (a, cls) => { const b = document.createElement('button'); b.className = cls + (a.primary ? ' primary' : ''); b.textContent = a.label; b.addEventListener('click', (e) => { e.stopPropagation(); a.go(); }); return b; };
    $acts.replaceChildren(...acts.map((a) => mk(a, 'gbtn'))); $mini.replaceChildren(...mini.map((a) => mk(a, 'glink')));
    el.classList.add('open'); F.talk = 1; ctx.audio?.chirp?.();
  }
  const hush = () => { B.open = false; el.classList.remove('open'); };
  el.querySelector('.gx').addEventListener('click', () => { if (G.touring) G.stop(); else hush(); });

  // ---------------------------------------------------------------- the tour
  const pretty = (z) => ZONES[z]?.title === 'Karan Kothari' ? 'Karan' : z === 'contact' ? 'The door' : ZONES[z]?.title;
  function buildStops(full) {
    const s = [{ zone: 'about', say: ZONE_SAY.about }];
    for (const z of ['videos', 'ai', 'design']) {
      s.push({ zone: z, say: ZONE_SAY[z] });
      if (full) for (const it of byZone(z)) { if (!ctx.spots[it.id]) continue; s.push({ zone: z, item: it.id, say: `${it.title}. ${it.tagline || firstSentence(it.body) || ''}`.trim() }); }
    }
    s.push({ zone: 'contact', say: ZONE_SAY.contact });
    return s;
  }
  function show(i) {
    G.i = clamp(i, 0, G.stops.length - 1); const st = G.stops[G.i], last = G.i === G.stops.length - 1;
    G.driving = true; ctx.nav.tour(st); G.driving = false;
    const acts = [];
    if (G.i > 0) acts.push({ label: '←', go: () => show(G.i - 1) });
    acts.push(last ? { label: 'Say hello', primary: true, go: () => { G.stop(true); ctx.nav.go('contact'); } } : { label: 'Next →', primary: true, go: () => show(G.i + 1) });
    const mini = [];
    if (st.item) mini.push({ label: 'Open it', go: () => { const id = st.item; pause(); ctx.nav.openItem(id); } });
    else if (st.zone !== 'about' && st.zone !== 'contact') mini.push({ label: 'See the list', go: () => { const z = st.zone; pause(); ctx.nav.go(z); } });
    const nz = G.stops.findIndex((q, j) => j > G.i && !q.item && q.zone !== st.zone);
    if (st.item && nz > 0) mini.push({ label: `Skip to ${pretty(G.stops[nz].zone)}`, go: () => show(nz) });
    mini.push({ label: 'End tour', go: () => G.stop() });
    say(st.say, acts, mini, { prog: `${G.i + 1} / ${G.stops.length} · ${pretty(st.zone)}` });
  }
  const pause = () => { G.touring = false; G.paused = true; hush(); };
  G.start = (full) => { G.stops = buildStops(full); G.touring = true; G.paused = false; try { sessionStorage.setItem('kk-kuru', '1'); } catch (e) { /* */ } show(0); };
  G.resume = () => { G.touring = true; G.paused = false; show(G.i); };
  G.stop = (quiet) => {
    const was = G.touring; G.touring = false; G.paused = false;
    if (was && !quiet) { ctx.nav.release(); say("Tour's over. Wander as you like, and click me if you want directions.", [], [], { hold: 5 }); F.mood = 'happy'; setTimeout(() => { F.mood = 'idle'; }, 1600); } else if (!quiet) hush();
  };
  G.interrupt = () => { if (G.driving) return; if (G.touring) pause(); else if (B.open && !B.hideAt) hush(); };
  G.menu = () => {
    if (G.touring) return;
    const go = (z) => () => { hush(); ctx.nav.go(z); };
    const acts = G.paused ? [{ label: 'Resume tour', primary: true, go: G.resume }] : [{ label: 'Quick tour', primary: true, go: () => G.start(false) }, { label: 'Show me everything', go: () => G.start(true) }];
    say(G.paused ? 'Shall we carry on, or somewhere else?' : 'Where to?', acts, [{ label: 'Videos', go: go('videos') }, { label: 'AI Agents', go: go('ai') }, { label: 'Design & 3D', go: go('design') }, { label: 'Say hello', go: go('contact') }, { label: 'Never mind', go: hush }]);
    ctx.eggs?.trigger?.('guide');
  };
  G.key = (e) => {
    if (!G.touring) return false;
    if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter') { if (G.i < G.stops.length - 1) show(G.i + 1); else G.stop(); e.preventDefault(); return true; }
    if (e.key === 'ArrowLeft') { if (G.i > 0) show(G.i - 1); return true; }
    return false;
  };
  G.cheer = () => { F.mood = 'happy'; S.spin = TAU; setTimeout(() => { F.mood = 'idle'; }, 1500); };
  G.greet = () => {
    let seen = false; try { seen = !!sessionStorage.getItem('kk-kuru'); } catch (e) { /* */ }
    if (seen || location.hash.length > 1) return;
    say("Hi, I'm Kuru. I look after this room. Want me to show you around?", [{ label: 'Quick tour', primary: true, go: () => G.start(false) }, { label: 'Show me everything', go: () => G.start(true) }],
      [{ label: "I'll wander", go: () => { try { sessionStorage.setItem('kk-kuru', '1'); } catch (e) { /* */ } say('Okay. Drag to look, click the floor to walk. Click me if you get lost. There is soft music too: press M.', [], [], { hold: 7 }); } }]);
  };
  document.getElementById('guideBtn')?.addEventListener('click', () => (G.touring ? G.stop() : B.open && !B.hideAt ? hush() : G.menu()));
  window.addEventListener('room-ready', () => setTimeout(G.greet, 1400), { once: true });

  // ---------------------------------------------------------------- flight
  const S = { pos: k.position.clone(), vel: new THREE.Vector3(), yaw: 0, spin: 0, size: 1 };
  const _t = new THREE.Vector3(), _f = new THREE.Vector3(), _r = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _i = new THREE.Vector3(), _p = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const cam = ctx.camera;
  // where he should be right now, and what he is looking at (if anything)
  function wish(out, interest) {
    const nav = ctx.nav; let has = false; S.size = 1;
    if (nav && nav.mode !== 'walk' && nav.zone === 'videos' && (!nav.item || nav.item === 'v-reel')) { // stay beside the projector screen, never in front of the film
      interest.set(3.55, 1.6, -0.1); out.set(3.22, 1.32, -1.36); has = true;
    } else if (nav && nav.mode !== 'walk') {
      const sp = nav.item ? ctx.spots[nav.item] : null, v = ctx.views[nav.zone];
      if (sp && sp.cam) { _c.set(...sp.cam); if (sp.look) interest.set(...sp.look); else interest.copy(sp.pos); _d.copy(_c).sub(interest); const L = _d.length(); _d.normalize(); _r.crossVectors(_d, UP).normalize(); const side = ctx.vw / ctx.vh < 1 ? 0.12 : 0.22; out.copy(interest).addScaledVector(_d, 0.3 * L).addScaledVector(_r, side * L).addScaledVector(UP, 0.09 * L); S.size = clamp(L * 0.6, 0.32, 1); has = true; }
      else if (v) { _c.set(...v.cam); interest.set(...v.look); _d.copy(_c).sub(interest); const L = _d.length(); _d.normalize(); _r.crossVectors(_d, UP).normalize(); out.copy(interest).addScaledVector(_d, Math.min(1.0, L * 0.42)).addScaledVector(_r, 0.62).addScaledVector(UP, 0.34); has = true; }
    }
    if (!has) { // keep the visitor company: ahead and a little to the left, below eye level
      cam.getWorldDirection(_f); _f.y = 0; if (_f.lengthSq() < 1e-6) _f.set(0, 0, -1); _f.normalize(); _r.crossVectors(_f, UP);
      out.copy(cam.position).addScaledVector(_f, 1.25).addScaledVector(_r, -0.58); out.y = cam.position.y - 0.24;
    }
    out.x = clamp(out.x, -3.42, 3.42); out.z = clamp(out.z, -2.82, 2.82); out.y = clamp(out.y, 0.55, 2.35);
    return has;
  }
  let lastHover = 0;
  ctx.tick((t, dt) => {
    const has = wish(_t, _i);
    const far = S.pos.distanceTo(_t);
    const kf = 1 - Math.exp(-dt * (has ? 3.2 : 2.0));
    _p.copy(S.pos); S.pos.lerp(_t, kf);
    S.vel.copy(S.pos).sub(_p).divideScalar(Math.max(dt, 1e-3));
    const speed = S.vel.length();
    k.position.copy(S.pos); k.position.y += Math.sin(t * 2.2) * 0.016 + Math.sin(t * 3.7) * 0.004 + Math.sin(Math.PI * clamp(far / 2.5)) * 0.0;
    // face the visitor when settled, the way he is going when he is moving, and glance at what he is showing
    const toCam = Math.atan2(cam.position.x - S.pos.x, cam.position.z - S.pos.z);
    let want = toCam;
    if (speed > 0.9) want = Math.atan2(S.vel.x, S.vel.z);
    else if (has) { const toIt = Math.atan2(_i.x - S.pos.x, _i.z - S.pos.z); let d = toIt - toCam; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; want = toCam + d * (0.28 + 0.2 * Math.sin(t * 0.7)); F.lx = clamp(-d * 0.7, -1, 1); }
    if (!has || speed > 0.9) F.lx = lerp(F.lx, 0, 0.1);
    let dy = want - S.yaw; while (dy > Math.PI) dy -= TAU; while (dy < -Math.PI) dy += TAU;
    S.yaw += dy * (1 - Math.exp(-dt * 6));
    if (S.spin > 0) S.spin = Math.max(0, S.spin - dt * 9);
    k.rotation.y = S.yaw + S.spin;
    k.scale.setScalar(lerp(k.scale.x, S.size, 1 - Math.exp(-dt * 3))); // he shrinks a little for close-ups so he never hides the piece
    tilt.rotation.x = clamp(speed * 0.12, 0, 0.45) + Math.sin(t * 1.3) * 0.03;
    tilt.rotation.z = Math.sin(t * 1.7) * 0.04;
    const flap = 0.25 + Math.min(1, speed * 0.6) * 0.5;
    fins[0].rotation.z = 0.25 + Math.sin(t * (7 + speed * 5)) * flap; fins[1].rotation.z = -fins[0].rotation.z;
    const party = ctx.state.party ? 1 : 0;
    jet.material.color.setHSL(party ? (t * 0.5) % 1 : 0.2, 1, 0.56).multiplyScalar(1.3 + Math.min(1.2, speed * 0.5)); under.material.opacity = 0.28 + Math.min(0.4, speed * 0.2);
    const pulse = F.talk > 0 ? 0.6 + 0.4 * Math.sin(t * 14) : 0.5 + 0.2 * Math.sin(t * 2);
    tipMat.color.setRGB(1.6 * pulse + 0.3, 0.37 * pulse, 0.49 * pulse); tipGlow.material.opacity = 0.25 + pulse * 0.5;

    // bubble: typewriter + follow him on screen
    if (B.open) {
      if (B.shown < B.full.length) { B.shown = Math.min(B.full.length, B.shown + dt * 46); $txt.textContent = B.full.slice(0, Math.floor(B.shown)); } else F.talk = 0;
      if (B.hideAt && t > B.hideAt) hush();
      const narrow = ctx.vw <= 820;
      if (narrow) { el.style.transform = ''; el.classList.add('dock'); }
      else {
        el.classList.remove('dock');
        _p.copy(k.position); _p.y += 0.13 * k.scale.x; _p.project(cam);
        const w = el.offsetWidth, h = el.offsetHeight, padR = ctx.ui?.panelOpen ? 440 : 16;
        let x = (_p.x * 0.5 + 0.5) * ctx.vw + 26, y = (-_p.y * 0.5 + 0.5) * ctx.vh - h - 6;
        if (_p.z > 1 || Math.abs(_p.x) > 1.25 || Math.abs(_p.y) > 1.25) { x = 28; y = ctx.vh - h - 86; } // he is out of view: park it
        x = clamp(x, 16, ctx.vw - w - padR); y = clamp(y, 74, ctx.vh - h - 74);
        el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      }
    } else F.talk = 0;
    if (t - lastHover > 6 && !B.open && !has) { lastHover = t; F.ly = Math.sin(t) * 0.3; }
  });
}

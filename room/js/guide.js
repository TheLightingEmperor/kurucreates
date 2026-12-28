// guide.js — Kuru, the room's guide. A palm-sized hovering robot that keeps you company,
// offers a tour, flies to each piece and tells you what it is. Click him to ask the way.
import * as THREE from 'three';
import { clamp, lerp, TAU } from './kit.js';
import { buildKuru } from './kuru.js';
import { ZONES, ITEMS, byZone } from './content.js';

const ZONE_SAY = {
  about: "That's Karan. Films, 3D and AI agents, all from that one chair. Click him to say hi.",
  videos: 'The edit bay. Brand films, AI ads, avatars and short-form. Everything on the console is a reel.',
  ai: 'Mission control. Each screen is an agent or platform he shipped, running live. The cartridges are the early ones.',
  design: "The workbench. These are the real models, built in code. The arcade plays his game, right here.",
  contact: "And that's the door. Email, a call or the form: he reads all of it.",
};
const firstSentence = (s) => { const m = String(s || '').match(/^.*?[.!?](\s|$)/); return (m ? m[0] : String(s || '')).trim(); };

export async function buildGuide(ctx) {
  const { room } = ctx;
  const G = ctx.guide = { touring: false, i: 0, stops: [], driving: false };

  // ---------------------------------------------------------------- the little robot (body, face and moods: kuru.js)
  const K = buildKuru(ctx, room), k = K.root, F = K.face;
  ctx.hit(k, { id: 'guide', label: 'Kuru, your guide', cursor: 'pointer' });
  ctx.envHide = (ctx.envHide || []).concat([k]);
  G.kuru = K;
  let arriveMood = null;                                   // an expression saved for the moment he gets where he is going
  const onArrive = (name, secs) => { arriveMood = [name, secs]; };

  // ---------------------------------------------------------------- the speech bubble
  const el = document.createElement('div'); el.id = 'guide'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Kuru, your guide');
  el.innerHTML = '<div class="who"><b>Kuru</b><span class="prog"></span><button class="gx" aria-label="Dismiss"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9m0-9l-9 9"/></svg></button></div><p class="txt"></p><div class="acts"></div><div class="mini"></div>';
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
    if (G.i > 0) acts.push({ label: 'Back', go: () => show(G.i - 1) });
    acts.push(last ? { label: 'Say hello', primary: true, go: () => { G.stop(true); ctx.nav.go('contact'); } } : { label: 'Next', primary: true, go: () => show(G.i + 1) });
    const mini = [];
    if (st.item) mini.push({ label: 'Open it', go: () => { const id = st.item; pause(); ctx.nav.openItem(id); } });
    else if (st.zone !== 'about' && st.zone !== 'contact') mini.push({ label: 'See the list', go: () => { const z = st.zone; pause(); ctx.nav.go(z); } });
    const nz = G.stops.findIndex((q, j) => j > G.i && !q.item && q.zone !== st.zone);
    if (st.item && nz > 0) mini.push({ label: `Skip to ${pretty(G.stops[nz].zone)}`, go: () => show(nz) });
    mini.push({ label: 'End tour', go: () => G.stop() });
    say(st.say, acts, mini, { prog: `${G.i + 1} of ${G.stops.length}` });
    onArrive(st.item ? 'proud' : last ? 'happy' : 'excited', 1.7);
  }
  const pause = () => { G.touring = false; G.paused = true; hush(); K.mood('thinking', 2.2); };
  G.start = (full) => { G.stops = buildStops(full); G.touring = true; G.paused = false; try { sessionStorage.setItem('kk-kuru', '1'); } catch (e) { /* */ } show(0); };
  G.resume = () => { G.touring = true; G.paused = false; show(G.i); };
  G.stop = (quiet) => {
    const was = G.touring; G.touring = false; G.paused = false;
    if (was && !quiet) { ctx.nav.release(); say("Tour's over. Wander as you like, and click me if you want directions.", [], [], { hold: 5 }); K.mood('happy', 2.2); K.wave(1.6); } else if (!quiet) hush();
  };
  G.interrupt = () => { if (G.driving) return; if (G.touring) pause(); else if (B.open && !B.hideAt) hush(); };
  G.menu = () => {
    if (G.touring) return;
    const wasAsleep = K.is() === 'sleepy'; G.poke?.();
    const go = (z) => () => { hush(); ctx.nav.go(z); };
    const acts = G.paused ? [{ label: 'Resume tour', primary: true, go: G.resume }] : [{ label: 'Quick tour', primary: true, go: () => G.start(false) }, { label: 'Show me everything', go: () => G.start(true) }];
    say(G.paused ? 'Shall we carry on, or somewhere else?' : 'Where to?', acts, [{ label: 'Videos', go: go('videos') }, { label: 'AI agents', go: go('ai') }, { label: 'Design and 3D', go: go('design') }, { label: 'Say hello', go: go('contact') }, { label: 'Never mind', go: hush }]);
    K.mood(wasAsleep ? 'surprised' : 'curious', wasAsleep ? 1.1 : 2.4);
    ctx.eggs?.trigger?.('guide');
  };
  G.key = (e) => {
    if (!G.touring) return false;
    if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter') { if (G.i < G.stops.length - 1) show(G.i + 1); else G.stop(); e.preventDefault(); return true; }
    if (e.key === 'ArrowLeft') { if (G.i > 0) show(G.i - 1); return true; }
    return false;
  };
  G.cheer = () => { K.mood('love', 1.7); S.spin = TAU; setTimeout(() => K.mood('dizzy', 0.9), 1700); };   // a secret found: heart eyes, a spin, and a moment to recover from it
  G.greet = () => {
    let seen = false; try { seen = !!sessionStorage.getItem('kk-kuru'); } catch (e) { /* */ }
    if (seen || location.hash.length > 1) return;
    K.mood('happy', 2.6); K.wave(2.2);
    say("Hi, I'm Kuru. This is Karan's room. He makes films, designs in 3D and builds AI agents. Shall I show you around?", [{ label: 'Quick tour', primary: true, go: () => G.start(false) }, { label: 'Show me everything', go: () => G.start(true) }],
      [{ label: "I'll wander", go: () => { try { sessionStorage.setItem('kk-kuru', '1'); } catch (e) { /* */ } say('Okay. Drag to look, click the floor to walk. Click me if you get lost. There is soft music too: press M.', [], [], { hold: 7 }); K.mood('wink', 1.6); } }]);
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
    if (nav && nav.mode === 'home') { // beside the couch, where he hides neither Karan nor the sign
      cam.getWorldDirection(_f); _r.crossVectors(_f, UP).normalize(); _c.crossVectors(_r, _f).normalize(); const a = ctx.vw / ctx.vh, s = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * 1.5;
      out.copy(cam.position).addScaledVector(_f, 1.5).addScaledVector(_r, a < 1 ? -0.62 * s * a : -0.36 * s * a).addScaledVector(_c, a < 1 ? 0.34 * s : -0.2 * s); return false;
    }
    if (!has) { // keep the visitor company: ahead and a little to the left, below eye level
      cam.getWorldDirection(_f); _f.y = 0; if (_f.lengthSq() < 1e-6) _f.set(0, 0, -1); _f.normalize(); _r.crossVectors(_f, UP);
      out.copy(cam.position).addScaledVector(_f, 1.25).addScaledVector(_r, -0.58); out.y = cam.position.y - 0.24;
    }
    out.x = clamp(out.x, -3.42, 3.42); out.z = clamp(out.z, -2.82, 2.82); out.y = clamp(out.y, 0.55, 2.35);
    return has;
  }
  // what the visitor last did, and when: left alone long enough he dozes off
  let lastActive = 0, fidgetAt = 9, lit = true, side = 0, dozing = false;
  const active = () => { lastActive = ctx.state.t; };
  G.poke = active;
  for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart']) window.addEventListener(ev, active, { passive: true });
  const _lastCam = new THREE.Vector3(), _lastQ = new THREE.Quaternion();
  ctx.tick((t, dt) => {
    const has = wish(_t, _i);
    const far = S.pos.distanceTo(_t);
    const kf = 1 - Math.exp(-dt * (has ? 3.2 : 2.0));
    _p.copy(S.pos); S.pos.lerp(_t, kf);
    S.vel.copy(S.pos).sub(_p).divideScalar(Math.max(dt, 1e-3));
    const speed = S.vel.length();
    k.position.copy(S.pos); k.position.y += Math.sin(t * 2.2) * 0.016 + Math.sin(t * 3.7) * 0.004 + K.dy;
    // face the visitor when settled, the way he is going when he is moving, and glance at what he is showing
    const toCam = Math.atan2(cam.position.x - S.pos.x, cam.position.z - S.pos.z);
    let want = toCam; side = 0;
    if (speed > 0.9) want = Math.atan2(S.vel.x, S.vel.z);
    else if (has) { const toIt = Math.atan2(_i.x - S.pos.x, _i.z - S.pos.z); let d = toIt - toCam; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; want = toCam + d * (0.28 + 0.2 * Math.sin(t * 0.7)); F.lx = clamp(d * 0.7, -1, 1); side = Math.abs(d) > 0.12 ? Math.sign(d) : 0; }
    if (!has || speed > 0.9) F.lx = lerp(F.lx, 0, 0.1);
    let dy = want - S.yaw; while (dy > Math.PI) dy -= TAU; while (dy < -Math.PI) dy += TAU;
    S.yaw += dy * (1 - Math.exp(-dt * 6));
    if (S.spin > 0) S.spin = Math.max(0, S.spin - dt * 9);
    k.rotation.y = S.yaw + S.spin;
    k.scale.setScalar(lerp(k.scale.x, S.size, 1 - Math.exp(-dt * 3))); // he shrinks a little for close-ups so he never hides the piece

    // ---- how he feels ----
    if (cam.position.distanceToSquared(_lastCam) > 1e-6 || Math.abs(cam.quaternion.dot(_lastQ)) < 0.999999) { active(); _lastCam.copy(cam.position); _lastQ.copy(cam.quaternion); }
    if (arriveMood && speed < 0.45 && far < 0.35) { K.mood(...arriveMood); arriveMood = null; }
    if (ctx.state.lightsOn !== lit) { lit = ctx.state.lightsOn; K.mood(lit ? 'happy' : 'surprised', 1.5); }          // someone hit the light switch
    const asleep = t - lastActive > 45 && !B.open && !G.touring;
    if (dozing && !asleep) K.mood('surprised', 0.9);                                                      // woken up
    dozing = asleep;
    const base = asleep ? 'sleepy' : speed > 1.1 ? 'focused' : ctx.state.party ? 'excited' : (ctx.state.music && !B.open) ? 'music' : 'idle';
    if (base === 'idle' && !B.open && !has && t > fidgetAt) {                                                          // small signs of life when nothing is happening
      fidgetAt = t + 6 + Math.random() * 6;
      const r = Math.random();
      if (r < 0.45) { F.lx = (Math.random() - 0.5) * 1.8; F.ly = (Math.random() - 0.5) * 1.2; setTimeout(() => { F.lx = 0; F.ly = 0; }, 1300); }
      else K.mood(r < 0.62 ? 'wink' : r < 0.8 ? 'curious' : r < 0.92 ? 'happy' : 'proud', 1.3);
    }
    K.update(t, dt, { speed, base, side: B.open || G.touring ? side : 0 });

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
        el.classList.toggle('flip', ctx.nav?.mode === 'home'); if (ctx.nav?.mode === 'home') { x = (_p.x * 0.5 + 0.5) * ctx.vw - w - 44; y = (-_p.y * 0.5 + 0.5) * ctx.vh - h * 0.42; }
        x = clamp(x, 16, ctx.vw - w - padR); y = clamp(y, 74, ctx.vh - h - 74);
        el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      }
    } else F.talk = 0;
  });
}

// eggs.js — the secrets. Most things in the room answer a click; this file is where they answer.
import * as THREE from 'three';
import { clamp, lerp, ease, TAU, sphere } from './kit.js';

export async function buildEggs(ctx) {
  const LIST = [
    ['cat', 'Woke the cat', 'Someone is asleep on the couch'],
    ['wave', 'Said hi to Karan', 'Say hi to the man at the desk'],
    ['lamp', 'Desk lamp', 'A brass lamp with a switch'],
    ['floorlamp', 'Floor lamp', 'The warm light by the couch'],
    ['lights', 'Lights out', 'There is a switch by the door'],
    ['candle', 'Blew out the candle', 'Something small is burning'],
    ['neon', 'Neon', 'The sign over the desk'],
    ['coffee', 'More coffee', 'His mug is never empty'],
    ['phone', 'Checked his phone', 'A phone on a charger'],
    ['cube', 'Scrambled the cube', 'Six colours on the desk'],
    ['radio', 'Room FM', 'The laptop is playing something'],
    ['globe', 'Spun the globe', 'On the bookshelf'],
    ['d20', 'Rolled the d20', 'A blue twenty-sided thing'],
    ['writing', 'Found the typewriter', 'A page is still in it'],
    ['fridge', 'Raided the fridge', 'Cold drinks, glass door'],
    ['storm', 'Summoned lightning', 'Tap the weather'],
    ['telescope', 'Looked through the telescope', 'Aimed at the sky'],
    ['guitar', 'Strummed the guitar', 'Six strings in the corner'],
    ['vacuum', 'Bothered the robot vacuum', 'It never stops'],
    ['skate', 'Kickflip', 'Leaning by the door'],
    ['bin', 'Three-pointer', 'Where drafts go'],
    ['robot', 'Met the desk robot', 'Something small guards mission control'],
    ['popcorn', 'Stole some popcorn', 'Movie snacks'],
    ['onair', 'Went off air', 'A red sign by the screen'],
    ['printer', 'Checked the print', 'Something is being made, layer by layer'],
    ['guide', 'Asked Kuru the way', 'Someone small is hovering near you'],
    ['konami', 'Party mode', '↑ ↑ ↓ ↓ ← → ← → B A'],
  ].map(([id, name, hint]) => ({ id, name, hint }));

  const E = ctx.eggs = { list: LIST, found: new Set(), handlers: {} };
  try { JSON.parse(localStorage.getItem('kk-room-eggs') || '[]').forEach((i) => E.found.add(i)); } catch (e) { /* private mode */ }
  const paint = () => { const a = document.getElementById('eggCount'), b = document.getElementById('eggTotal'); if (a) a.textContent = E.found.size; if (b) b.textContent = E.list.length; };
  paint();
  E.reset = () => { E.found.clear(); try { localStorage.removeItem('kk-room-eggs'); } catch (e) { /* */ } paint(); };
  const say = (msg, id) => {
    let small = null;
    if (id && !E.found.has(id) && E.list.some((l) => l.id === id)) {
      E.found.add(id); try { localStorage.setItem('kk-room-eggs', JSON.stringify([...E.found])); } catch (e) { /* */ }
      paint(); small = `Secret ${E.found.size} of ${E.list.length}`; ctx.guide?.cheer?.();
      if (E.found.size === E.list.length) { setTimeout(() => { ctx.ui?.toast('You found everything. You should probably hire him.', 'All secrets'); ctx.audio?.tada?.(); party(8); }, 2600); }
    }
    ctx.ui?.toast(msg, small);
  };

  // tiny animation runner
  const anims = [];
  const anim = (dur, fn, done) => anims.push({ t: 0, dur, fn, done });
  ctx.tick((t, dt) => { for (let i = anims.length - 1; i >= 0; i--) { const a = anims[i]; a.t += dt; const u = Math.min(1, a.t / a.dur); a.fn(u, dt); if (u >= 1) { anims.splice(i, 1); a.done && a.done(); } } });

  // ---------- lamps ----------
  const orig = new Map();
  function setLamp(L, on) {
    if (!L) return; L.on = on;
    if (L.light) { if (L.base === undefined) L.base = L.light.intensity; L.light.intensity = on ? L.base : 0; }
    if (L.bulb) L.bulb.visible = on; if (L.halo) L.halo.visible = on;
    if (L.shade) { if (!orig.has(L.shade)) orig.set(L.shade, L.shade.emissiveIntensity); for (const m of [L.shade, ...(ctx.dressed?.get(L.shade) || [])]) m.emissiveIntensity = on ? orig.get(L.shade) : 0.02; }
    setTimeout(() => ctx.captureEnv(), 60);
  }
  const H = E.handlers;
  H.lamp = () => { const L = ctx.lights.deskLamp; setLamp(L, !L.on); ctx.audio?.click(); say(L.on ? 'Lamp on.' : 'Lamp off. Moodier.', 'lamp'); };
  H.floorlamp = () => { const L = ctx.lights.floorLamp; setLamp(L, !L.on); ctx.audio?.click(); say(L.on ? 'Warm again.' : 'Pulled the chain.', 'floorlamp'); };
  H.lights = () => {
    const on = !ctx.state.lightsOn; ctx.state.lightsOn = on;
    ['deskLamp', 'floorLamp', 'pendant'].forEach((k) => setLamp(ctx.lights[k], on));
    if (ctx.lights.string) { ctx.lights.string.on = on; ctx.lights.string.lights.forEach((l) => { l.intensity = on ? 4.2 : 0; }); ctx.lights.string.halos.forEach((h) => { h.visible = on; }); }
    if (ctx.parts.lightToggle) ctx.parts.lightToggle.rotation.x = on ? 0.25 : -0.25;
    ctx.audio?.click(); say(on ? 'And there was light.' : 'Lights out. The screens do the rest.', 'lights');
  };
  H.candle = () => { const L = ctx.lights.candle; L.on = !L.on; ctx.audio?.puff(); say(L.on ? 'Relit.' : 'Make a wish.', 'candle'); };
  H.neon = () => { const N = ctx.lights.neon; N.on = !N.on; ctx.audio?.buzz(); say(N.on ? 'films, forms & agents.' : 'Neon off. The transformer says thanks.', 'neon'); };

  // ---------- desk ----------
  let cups = 3;
  H.coffee = () => { cups++; if (ctx.parts.steam) { ctx.parts.steam.k = 4; anim(3, (u) => { ctx.parts.steam.k = lerp(4, 1, u); }); } ctx.audio?.pop(); say(`Coffee no. ${cups}. It's fine. Everything is fine.`, 'coffee'); };
  const MSG = [['Mom', 'Beta, khana kha liya?', '(did you eat?)'], ['Client', '"tiny change"', 'can we redo all of it?'], ['Render', 'Finished in 3h 12m', 'there is one typo.'], ['Billi 🐈', 'feed me.', 'now.'], ['Calendar', 'Sleep', 'moved to tomorrow']];
  let msgI = 0;
  H.phone = () => { const s = ctx.screens.phone; if (!s) return; s.lit = true; s.msg = MSG[msgI++ % MSG.length]; s.last = -1; s.fps = 2; ctx.audio?.buzz(); const m = s.msg; say(`${m[0]}: ${m[1]}`, 'phone'); clearTimeout(H._ph); H._ph = setTimeout(() => { s.lit = false; s.last = -1; }, 7000); };
  let cubeBusy = false;
  H.cube = () => {
    const C = ctx.parts.cube; if (!C || cubeBusy) return; cubeBusy = true; say('Scrambled. He will notice.', 'cube');
    const pivot = new THREE.Group(); C.g.add(pivot);
    let n = 0;
    const turn = () => {
      if (n++ >= 7) { C.g.remove(pivot); cubeBusy = false; return; }
      const axis = ['x', 'y', 'z'][Math.floor(Math.random() * 3)], layer = Math.floor(Math.random() * 3) - 1, dir = Math.random() < 0.5 ? 1 : -1;
      pivot.rotation.set(0, 0, 0); pivot.updateMatrixWorld();
      const sel = C.cubies.filter((c) => Math.round(c.position[axis] / 0.019) === layer);
      sel.forEach((c) => pivot.attach(c));
      ctx.audio?.click();
      anim(0.2, (u) => { pivot.rotation[axis] = ease(u) * dir * Math.PI / 2; }, () => { pivot.updateMatrixWorld(); sel.forEach((c) => { C.g.attach(c); c.position.set(Math.round(c.position.x / 0.019) * 0.019, Math.round(c.position.y / 0.019) * 0.019, Math.round(c.position.z / 0.019) * 0.019); }); turn(); });
    };
    turn();
  };
  const laptop = ctx.room.getObjectByName('laptop');
  if (laptop) ctx.hit(laptop, { id: 'egg:radio', label: 'Room FM', cursor: 'pointer' });
  H.radio = () => { const A = ctx.audio; if (!A) return; if (!A.on) { A.set(true); A.setMusic(true); } else A.setMusic(!A.music); say(A.music ? 'Room FM: on. Slow and soft.' : 'Room FM: off.', 'radio'); };

  // ---------- bookshelf ----------
  let globeV = 0;
  ctx.tick((t, dt) => { if (ctx.parts.globe) { ctx.parts.globe.rotation.y += (0.05 + globeV) * dt; globeV *= Math.exp(-dt * 0.9); } });
  H.globe = () => { globeV += 9; ctx.audio?.whoosh(0.6); say('Round and round. Next stop: wherever the client is.', 'globe'); };
  H.d20 = () => {
    const d = ctx.parts.d20; if (!d) return; const y0 = d.userData.y0 ?? (d.userData.y0 = d.position.y), n = 1 + Math.floor(Math.random() * 20);
    ctx.audio?.dice();
    anim(0.9, (u) => { d.position.y = y0 + Math.sin(Math.PI * u) * 0.16 * (1 - u * 0.3); d.rotation.x += 0.4 * (1 - u); d.rotation.z += 0.33 * (1 - u); }, () => { d.position.y = y0; say(n === 20 ? 'Natural 20. Obviously.' : n === 1 ? 'A 1. We do not speak of it.' : `You rolled a ${n}.`, 'd20'); });
  };
  H.writing = () => { say('My Writings: a journal, kept in public. Coming soon.', 'writing'); };

  // ---------- kitchen-ish ----------
  let fridgeOpen = false;
  H.fridge = () => { const d = ctx.parts.fridgeDoor; if (!d) return; fridgeOpen = !fridgeOpen; const a = d.rotation.y, b = fridgeOpen ? -1.75 : 0; ctx.audio?.fridge(); anim(0.7, (u) => { d.rotation.y = lerp(a, b, ease(u)); ctx.dirtyShadows(1); }); say(fridgeOpen ? 'Lime, red, blue, white. Sorted by mood.' : 'Closed. Nobody saw anything.', 'fridge'); };

  // ---------- weather ----------
  const glass = ctx.room.getObjectByName('rainGlass');
  if (glass) ctx.hit(glass, { id: 'egg:storm', label: 'The weather', cursor: 'pointer' });
  const moonBase = ctx.lights.moon ? ctx.lights.moon.intensity : 1;
  function lightning(loud) {
    anim(0.9, (u) => { const f = (Math.sin(u * 37) > 0.2 ? 1 : 0.15) * (1 - u) * (u < 0.08 ? u / 0.08 : 1); if (ctx.rainMat) ctx.rainMat.uniforms.flash.value = f * 1.6; if (ctx.lights.moon) ctx.lights.moon.intensity = moonBase * (1 + f * 5); }, () => { if (ctx.rainMat) ctx.rainMat.uniforms.flash.value = 0; if (ctx.lights.moon) ctx.lights.moon.intensity = moonBase; });
    if (loud) ctx.audio?.thunder();
  }
  H.storm = () => { lightning(true); say('Thunder. The cat did not move.', 'storm'); };
  let nextStorm = 38;
  ctx.tick((t) => { if (t > nextStorm) { nextStorm = t + 45 + (Math.sin(t * 12.9898) * 43758.5453 % 1 + 1) % 1 * 50; lightning(true); } });

  // telescope: a little night sky of its own
  H.telescope = () => {
    const el = document.getElementById('scope'), c = document.getElementById('scopeC'); if (!el) return;
    el.hidden = false; say('Clear enough, between the clouds.', 'telescope');
    const S = 900; c.width = c.height = S; const g = c.getContext('2d');
    const stars = []; let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 700; i++) stars.push([rnd() * S, rnd() * S, Math.pow(rnd(), 3) * 2.2 + 0.3, rnd() * 6.28, rnd()]);
    const KK = [[[250, 300], [250, 520]], [[250, 420], [350, 300]], [[250, 420], [360, 520]], [[520, 300], [520, 520]], [[520, 420], [620, 300]], [[520, 420], [630, 520]]];
    let raf = 0; const t0 = performance.now();
    const draw = () => {
      const t = (performance.now() - t0) / 1000;
      const bg = g.createRadialGradient(S * 0.5, S * 0.55, 50, S / 2, S / 2, S * 0.6); bg.addColorStop(0, '#0b1230'); bg.addColorStop(1, '#02030a'); g.fillStyle = bg; g.fillRect(0, 0, S, S);
      g.save(); g.translate(S / 2, S / 2); g.rotate(t * 0.01); g.translate(-S / 2, -S / 2);
      for (const [x, y, r, p, hue] of stars) { g.globalAlpha = 0.55 + 0.45 * Math.sin(t * 2 + p); g.fillStyle = hue < 0.15 ? '#ffd9a8' : hue > 0.9 ? '#a8c8ff' : '#fff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
      g.globalAlpha = Math.min(1, t * 0.25) * 0.55; g.strokeStyle = '#C8FF47'; g.lineWidth = 1.2;
      for (const [a, b] of KK) { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); for (const q of [a, b]) { g.beginPath(); g.arc(q[0], q[1], 3.2, 0, 7); g.fillStyle = '#fff'; g.fill(); } }
      g.globalAlpha = Math.min(1, t * 0.25) * 0.7; g.fillStyle = '#C8FF47'; g.font = '13px "JetBrains Mono", monospace'; g.fillText('CONSTELLATION KK · visible only from this room', 250, 560);
      g.restore(); g.globalAlpha = 1;
      const st = (t % 5) / 0.7; if (st < 1) { const x = 150 + st * 520, y = 120 + st * 210; const gr = g.createLinearGradient(x - 120, y - 48, x, y); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0.9)'); g.strokeStyle = gr; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 120, y - 48); g.lineTo(x, y); g.stroke(); }
      raf = requestAnimationFrame(draw);
    };
    draw();
    el.onclick = () => { cancelAnimationFrame(raf); el.hidden = true; };
  };

  // ---------- corner toys ----------
  H.guitar = () => { ctx.audio?.strum(); const g = ctx.parts.guitar; if (g) { const x0 = g.position.x; anim(1.2, (u) => { g.position.x = x0 + Math.sin(u * 90) * 0.0025 * (1 - u); }, () => { g.position.x = x0; }); } say('E major. The only chord he remembers.', 'guitar'); };
  H.vacuum = () => { const V = ctx.parts.vacuum; if (!V) return; V.spin = TAU * 2; ctx.audio?.beep(3); say('It is doing its best.', 'vacuum'); };
  H.skate = () => { const s = ctx.room.getObjectByName('skateboard'); if (!s) return; const p0 = s.position.clone(), r0 = s.rotation.clone(); ctx.audio?.pop(); anim(0.8, (u) => { s.position.y = p0.y + Math.sin(Math.PI * u) * 0.5; s.position.x = p0.x - Math.sin(Math.PI * u) * 0.35; s.rotation.z = r0.z + ease(u) * TAU; s.rotation.x = r0.x + Math.sin(Math.PI * u) * 0.6; ctx.dirtyShadows(1); }, () => { s.position.copy(p0); s.rotation.copy(r0); ctx.audio?.click(); }); say('Kickflip. Landed it. No one was filming.', 'skate'); };
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.035, 1), ctx.M.paper); ball.visible = false; ball.castShadow = true; ctx.room.add(ball);
  let drafts = 46;
  H.bin = () => {
    const bin = ctx.room.getObjectByName('bin'); if (!bin || ball.visible) return; drafts++;
    const a = ctx.anchors.man ? ctx.anchors.man.clone() : new THREE.Vector3(-0.75, 1.2, -1.8), b = bin.position.clone(); b.y = 0.3;
    ball.visible = true;
    anim(0.85, (u) => { ball.position.lerpVectors(a, b, u); ball.position.y += Math.sin(Math.PI * u) * 0.75; ball.rotation.x += 0.3; ball.rotation.y += 0.2; }, () => { ball.visible = false; ctx.audio?.click(); say(`Draft ${drafts}. Nothing but net.`, 'bin'); });
  };
  H.robot = () => { const r = ctx.parts.robot; if (r) r.excited = ctx.state.t; ctx.audio?.robot(); say('BEEP. (It says the agents are behaving.)', 'robot'); };
  H.popcorn = () => { const P = ctx.parts.popcorn; ctx.audio?.pop(); if (P?.tub) { const y0 = P.tub.position.y; anim(0.35, (u) => { P.tub.position.y = y0 + Math.sin(Math.PI * u) * 0.03; }, () => { P.tub.position.y = y0; }); } say('One handful. For quality control.', 'popcorn'); };
  H.onair = () => { const R = ctx.lights.rec; if (!R) return; R.on = !R.on; ctx.audio?.click(); if (ctx.parts.clapper) ctx.parts.clapper.snap = ctx.state.t; say(R.on ? 'On air. Quiet on set.' : "That's a wrap.", 'onair'); };
  H.keylight = () => { const L = ctx.parts.ledPanel; if (!L) return; L.on = !L.on; ctx.audio?.click(); say(L.on ? 'Key light on.' : 'Key light off.', null); };
  H.printer = () => { ctx.audio?.beep(1); say('Printing a vase. Forty minutes left, as it has been for an hour.', 'printer'); };
  H.cat = () => { const C = ctx.parts.cat; if (!C) return; C.awakeUntil = ctx.state.t + 7; ctx.audio?.meow(); say('Billi is awake. She would like it noted that she was sleeping.', 'cat'); };
  H.guide = () => { if (!E.found.has('guide')) { E.found.add('guide'); try { localStorage.setItem('kk-room-eggs', JSON.stringify([...E.found])); } catch (e) { /* */ } paint(); } };
  H.wave = () => { say("That's Karan. He turned round for you.", 'wave'); };
  H.mail = () => { ctx.audio?.tada(); };
  if (ctx.parts.lightSwitch) ctx.hit(ctx.parts.lightSwitch, { id: 'egg:lights', label: 'Light switch', cursor: 'pointer' });
  if (ctx.parts.mailSlot) ctx.hit(ctx.parts.door, { id: 'zone:contact', label: 'Say hello', cursor: 'pointer' });

  // contact: the wall phone rings when you walk up to it
  E.ring = () => { const P = ctx.parts.wallPhone; if (!P) return; ctx.audio?.ring(); anim(1.5, (u) => { P.handset.rotation.z = Math.sin(u * 90) * 0.06 * (1 - u); }); };

  // ---------- party (konami) ----------
  function party(sec = 12) {
    ctx.state.party = true; if (ctx.audio && ctx.audio.on && !ctx.audio.music) ctx.audio.setMusic(true);
    clearTimeout(party.t); party.t = setTimeout(() => { ctx.state.party = false; }, sec * 1000);
    if (ctx.parts.cat) ctx.parts.cat.awakeUntil = ctx.state.t + sec;
    if (ctx.parts.robot) ctx.parts.robot.excited = ctx.state.t;
  }
  H.konami = () => { party(14); ctx.audio?.tada(); say('Party mode. The cat disapproves.', 'konami'); };
  const KON = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']; let kp = 0;
  E.key = (e) => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; kp = k === KON[kp] ? kp + 1 : (k === KON[0] ? 1 : 0); if (kp === KON.length) { kp = 0; H.konami(); return true; } return kp > 0; };

  E.trigger = (id, hit) => { const h = H[id]; if (h) h(hit); else if (hit?.data?.label) say(hit.data.label, id); };
}

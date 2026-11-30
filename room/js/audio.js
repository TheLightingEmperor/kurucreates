// audio.js — a quiet room. Soft rain behind glass, slow warm chords, a few bell notes now and then.
// Everything is synthesised; nothing is loaded; nothing plays until the visitor asks for sound.
// Rules that keep it gentle: sines and triangles only, slow attacks, a low-pass over the whole mix,
// a long soft reverb, and no drums.
export function initAudio(ctx) {
  const A = { on: false, ac: null, music: false };
  let ac, master, tone0, musicBus, sfxBus, ambBus, wet, noiseBuf, timer = 0, nextBar = 0, bar = 0;
  const now = () => ac.currentTime;
  const LEVEL = 0.55;

  function setup() {
    ac = A.ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0;
    tone0 = ac.createBiquadFilter(); tone0.type = 'lowpass'; tone0.frequency.value = 4200; tone0.Q.value = 0.3; // nothing sharp gets out
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -22; comp.ratio.value = 2.5; comp.attack.value = 0.03; comp.release.value = 0.4;
    master.connect(tone0); tone0.connect(comp); comp.connect(ac.destination);
    // a long, dark room reverb from a generated impulse
    const len = Math.floor(ac.sampleRate * 3.4), ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const u = i / len; lp += ((Math.random() * 2 - 1) - lp) * 0.22; d[i] = lp * Math.pow(1 - u, 2.6) * (i < 400 ? i / 400 : 1); } }
    const verb = ac.createConvolver(); verb.buffer = ir;
    wet = ac.createGain(); wet.gain.value = 0.55; wet.connect(verb); verb.connect(master);
    musicBus = ac.createGain(); musicBus.gain.value = 0; musicBus.connect(master); musicBus.connect(wet);
    sfxBus = ac.createGain(); sfxBus.gain.value = 0.5; sfxBus.connect(master); const sfxWet = ac.createGain(); sfxWet.gain.value = 0.35; sfxBus.connect(sfxWet); sfxWet.connect(wet);
    ambBus = ac.createGain(); ambBus.gain.value = 0.3; ambBus.connect(master);
    // brown-ish noise for rain and breathy effects
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); let b = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = (b + 0.03 * w) / 1.03; d[i] = b * 3.2; }
    // rain heard through a closed window: a soft mid wash and a low hush, slowly breathing
    const layer = (type, freq, q, gain) => { const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = ac.createGain(); g.gain.value = gain; s.connect(f); f.connect(g); g.connect(ambBus); s.start(0, Math.random() * 3); return g; };
    const r1 = layer('bandpass', 1400, 0.35, 0.5), r2 = layer('lowpass', 420, 0.5, 0.55);
    const lfo = ac.createOscillator(); lfo.frequency.value = 0.05; const lg = ac.createGain(); lg.gain.value = 0.1; lfo.connect(lg); lg.connect(r1.gain); lg.connect(r2.gain); lfo.start();
  }

  // ---------- voices ----------
  // a soft note: sine (+ a quiet octave), slow in, slow out
  function soft(freq, t, dur, { peak = 0.1, a = 0.02, bus = sfxBus, tri = false, oct = 0.18 } = {}) {
    const g = ac.createGain(), o = ac.createOscillator(); o.type = tri ? 'triangle' : 'sine'; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(0.0001, t + a, dur / 3.5);
    o.connect(g);
    if (oct > 0) { const o2 = ac.createOscillator(), g2 = ac.createGain(); o2.type = 'sine'; o2.frequency.setValueAtTime(freq * 2, t); g2.gain.value = oct; o2.connect(g2); g2.connect(g); o2.start(t); o2.stop(t + dur + a + 0.3); }
    g.connect(bus); o.start(t); o.stop(t + dur + a + 0.3);
    return o;
  }
  function hush(t, dur, { peak = 0.1, freq = 500, sweep = 1, q = 0.6, a = 0.05, bus = sfxBus } = {}) {
    const s = ac.createBufferSource(); s.buffer = noiseBuf; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(freq, t); if (sweep !== 1) f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * sweep), t + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(0.0001, t + a, dur / 3.5);
    s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random() * 3); s.stop(t + dur + a + 0.4);
  }
  // pad: one chord tone that swells and fades over several seconds
  function pad(freq, t, dur, peak) {
    const g = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; f.Q.value = 0.2;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + dur * 0.38); g.gain.linearRampToValueAtTime(peak * 0.8, t + dur * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + dur * 1.25);
    for (const det of [-4, 3]) { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = freq; o.detune.value = det; o.connect(f); o.start(t); o.stop(t + dur * 1.3); }
    const o3 = ac.createOscillator(); o3.type = 'triangle'; o3.frequency.value = freq; const g3 = ac.createGain(); g3.gain.value = 0.22; o3.connect(g3); g3.connect(f); o3.start(t); o3.stop(t + dur * 1.3);
    f.connect(g); g.connect(musicBus);
  }

  // ---------- the room radio: four slow chords in D, with a few bell notes drifting over them ----------
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const BAR = 9.6; // seconds per chord
  const CH = [[38, 50, 57, 61, 64], [35, 47, 54, 57, 62], [43, 50, 54, 59, 64], [33, 45, 52, 57, 61]]; // Dmaj9 · Bm11 · Gmaj9 · A6/9
  const PENTA = [62, 64, 66, 69, 71, 74, 76, 78, 81];
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  function scheduleBar(t0, n) {
    const c = CH[n % 4];
    c.forEach((m, i) => pad(hz(m), t0 + i * 0.35, BAR, i === 0 ? 0.11 : 0.05));
    // two to four bell notes per chord, never on a grid
    const count = 2 + Math.floor(rnd() * 3); let last = -1;
    for (let k = 0; k < count; k++) {
      let i = Math.floor(rnd() * PENTA.length); if (i === last) i = (i + 2) % PENTA.length; last = i;
      const t = t0 + 0.8 + (k + rnd() * 0.7) * (BAR - 1.5) / count;
      soft(hz(PENTA[i]), t, 3.2, { peak: 0.045 + rnd() * 0.02, a: 0.012, bus: musicBus, oct: 0.1 });
      if (rnd() < 0.35) soft(hz(PENTA[i] + (rnd() < 0.5 ? 7 : 12)), t + 0.28, 2.6, { peak: 0.022, a: 0.02, bus: musicBus, oct: 0 });
    }
  }
  function pump() { if (!A.on || !A.music) return; while (nextBar < now() + 1.5) { scheduleBar(nextBar, bar++); nextBar += BAR; } }

  // ---------- public ----------
  A.set = (on) => {
    if (on && !ac) { try { setup(); } catch (e) { return; } }
    A.on = on;
    if (ac) { if (on) ac.resume(); master.gain.setTargetAtTime(on ? LEVEL : 0, now(), on ? 0.8 : 0.2); }
    const b = document.getElementById('sound'); if (b) { b.setAttribute('aria-pressed', on); b.textContent = on ? 'Sound on' : 'Sound off'; }
    ctx.state.music = on && A.music;
  };
  A.start = (withSound) => { A.set(!!withSound); if (withSound) A.setMusic(true); };
  A.toggle = () => A.set(!A.on);
  A.setMusic = (on) => {
    A.music = on; ctx.state.music = A.on && on;
    if (!ac) return;
    if (on) { nextBar = now() + 0.2; clearInterval(timer); timer = setInterval(pump, 400); pump(); }
    musicBus.gain.setTargetAtTime(on ? 0.75 : 0, now(), on ? 1.5 : 0.6);
  };
  A.duck = (d) => { if (ac) master.gain.setTargetAtTime(d ? 0 : (A.on ? LEVEL : 0), now(), 0.3); };
  const ok = () => A.on && ac && ac.state === 'running';
  let lastKey = 0;
  A.key = () => { if (!ok()) return; const t = now(); if (t - lastKey < 0.07) return; lastKey = t; hush(t, 0.03, { peak: 0.018 + Math.random() * 0.008, freq: 900 + Math.random() * 300, q: 1.2, a: 0.004 }); };
  A.chirp = () => { if (!ok()) return; const t = now(), n = [74, 78, 81, 86], a = Math.floor(Math.random() * 3); soft(hz(n[a]), t, 0.22, { peak: 0.03, oct: 0.08 }); soft(hz(n[a + 1]), t + 0.09, 0.3, { peak: 0.028, oct: 0.08 }); };
  A.blip = () => { if (ok()) soft(hz(81), now(), 0.5, { peak: 0.04 }); };
  A.click = () => { if (ok()) { soft(hz(62), now(), 0.12, { peak: 0.06, a: 0.004, oct: 0 }); hush(now(), 0.04, { peak: 0.03, freq: 700, a: 0.003 }); } };
  A.step = () => { if (ok()) hush(now(), 0.12, { peak: 0.035, freq: 260, q: 0.8, a: 0.01 }); };
  A.whoosh = (dur = 1.4) => { if (ok()) hush(now(), dur, { peak: 0.03, freq: 240, sweep: 2.2, q: 0.5, a: dur * 0.45 }); };
  A.meow = () => {
    if (!ok()) return; const t = now();
    const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(); o.type = 'triangle';
    o.frequency.setValueAtTime(480, t); o.frequency.linearRampToValueAtTime(720, t + 0.18); o.frequency.linearRampToValueAtTime(640, t + 0.42); o.frequency.linearRampToValueAtTime(430, t + 0.72);
    f.type = 'bandpass'; f.Q.value = 2.2; f.frequency.setValueAtTime(800, t); f.frequency.linearRampToValueAtTime(1500, t + 0.24); f.frequency.linearRampToValueAtTime(900, t + 0.7);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.22, t + 0.1); g.gain.setValueAtTime(0.22, t + 0.36); g.gain.linearRampToValueAtTime(0.0001, t + 0.78);
    o.connect(f); f.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + 0.85);
    // purr
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const pf = ac.createBiquadFilter(); pf.type = 'lowpass'; pf.frequency.value = 160; const pg = ac.createGain(); pg.gain.value = 0;
    const am = ac.createOscillator(); am.type = 'sine'; am.frequency.value = 23; const amg = ac.createGain(); amg.gain.value = 0.1; am.connect(amg); amg.connect(pg.gain);
    pg.gain.setValueAtTime(0, t + 0.9); pg.gain.linearRampToValueAtTime(0.16, t + 1.8); pg.gain.linearRampToValueAtTime(0, t + 6);
    s.connect(pf); pf.connect(pg); pg.connect(sfxBus); s.start(t + 0.9); am.start(t + 0.9); s.stop(t + 6.1); am.stop(t + 6.1);
  };
  A.strum = () => { if (!ok()) return; const t = now(); [50, 57, 62, 66, 69, 74].forEach((m, i) => soft(hz(m), t + i * 0.055, 2.6, { peak: 0.06, a: 0.006, tri: true, oct: 0.12 })); }; // D major, thumbed slowly
  A.dice = () => { if (!ok()) return; const t = now(); for (let i = 0; i < 5; i++) hush(t + i * 0.1 + Math.random() * 0.03, 0.04, { peak: 0.05 - i * 0.008, freq: 900, q: 2, a: 0.004 }); };
  A.beep = (n = 2) => { if (!ok()) return; for (let i = 0; i < n; i++) soft(hz(84), now() + i * 0.18, 0.25, { peak: 0.035 }); };
  A.robot = () => { if (!ok()) return; const t = now(); [76, 81, 88, 83].forEach((m, i) => soft(hz(m), t + i * 0.11, 0.3, { peak: 0.04 })); };
  A.thunder = () => { if (!ok()) return; const t = now() + 0.3; hush(t, 4.5, { peak: 0.2, freq: 90, sweep: 0.6, q: 0.4, a: 0.25 }); hush(t + 0.9, 3.5, { peak: 0.1, freq: 60, q: 0.4, a: 0.5 }); }; // far away
  A.ring = () => { if (!ok()) return; const t = now(); for (let k = 0; k < 2; k++) for (let i = 0; i < 4; i++) { soft(hz(86), t + k * 0.9 + i * 0.11, 0.3, { peak: 0.03 }); soft(hz(91), t + k * 0.9 + i * 0.11 + 0.05, 0.3, { peak: 0.022 }); } };
  A.buzz = () => { if (!ok()) return; const t = now(); for (let i = 0; i < 2; i++) soft(110, t + i * 0.3, 0.22, { peak: 0.06, a: 0.03, tri: true, oct: 0 }); };
  A.puff = () => { if (ok()) hush(now(), 0.3, { peak: 0.06, freq: 500, sweep: 0.5, q: 0.5, a: 0.03 }); };
  A.pop = () => { if (!ok()) return; const o = soft(330, now(), 0.18, { peak: 0.07, a: 0.006, oct: 0 }); o.frequency.exponentialRampToValueAtTime(560, now() + 0.12); };
  A.tada = () => { if (!ok()) return; const t = now(); [74, 78, 81, 86].forEach((m, i) => soft(hz(m), t + i * 0.12, 2.2, { peak: 0.05 })); };
  A.fridge = () => { if (!ok()) return; hush(now(), 0.18, { peak: 0.05, freq: 300, a: 0.02 }); soft(55, now() + 0.15, 1.6, { peak: 0.03, a: 0.4, tri: true, oct: 0 }); };

  document.getElementById('sound')?.addEventListener('click', () => { A.toggle(); if (A.on && !A.music) A.setMusic(true); });
  document.addEventListener('visibilitychange', () => { if (ac) master.gain.setTargetAtTime(document.hidden || !A.on ? 0 : LEVEL, now(), 0.3); });
  return A;
}

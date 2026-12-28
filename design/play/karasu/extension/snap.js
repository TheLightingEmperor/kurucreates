// KarasuCam snap listener.
// Opens its own raw mic stream (no noise suppression, which would swallow the
// click) and looks for a snap: a sudden, bright (high-pitched), very short burst.
// Audio is analysed in memory only; nothing is recorded or sent.
(() => {
  'use strict';
  const K = (globalThis.Karasu = globalThis.Karasu || {});
  if (K.Snap) return;

  const Snap = { sens: 6, handle: null, level: 0 };
  try {
    const v = parseFloat(localStorage.getItem('karasu.sens'));
    if (v >= 1 && v <= 10) Snap.sens = v;
  } catch (e) { /* ignore */ }
  Snap.setSens = (v) => { Snap.sens = v; try { localStorage.setItem('karasu.sens', String(v)); } catch (e) { /* ignore */ } };

  // sens 1..10 -> how many times louder than the room the burst must be
  const ratio = () => 26 - Snap.sens * 2.2;

  Snap.start = async (getUserMedia, onSnap) => {
    if (Snap.handle) return Snap.handle;
    const gum = getUserMedia || ((c) => navigator.mediaDevices.getUserMedia(c));
    const stream = await gum({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    const src = ac.createMediaStreamSource(stream);
    // ScriptProcessor is deprecated but needs no extra module file, so a
    // strict page (Meet, Teams) cannot block it with its security policy
    const proc = ac.createScriptProcessor(512, 1, 1);
    const sink = ac.createGain();
    sink.gain.value = 0;

    let floor = 1e-5;
    let mode = 'idle', peak = 0, start = 0, lastFire = 0, p1 = 0, p2 = 0, bright = 0;
    proc.onaudioprocess = (ev) => {
      const x = ev.inputBuffer.getChannelData(0);
      let hi = 0, all = 0, prev = x[0];
      for (let i = 0; i < x.length; i++) {
        const v = x[i], dv = v - prev;
        prev = v;
        hi += dv * dv;   // first difference = crude high-pass: snaps are bright
        all += v * v;
      }
      hi /= x.length; all /= x.length;
      const now = ac.currentTime * 1000;
      const trig = Math.max(floor * ratio(), 2e-5);
      Snap.level = Math.min(1, hi / trig);

      if (now - lastFire < 1200) { mode = 'idle'; }
      else if (mode === 'idle') {
        if (hi > trig) {
          // must come out of near-silence, not ride on speech
          if (p1 < trig * 0.3 && p2 < trig * 0.3) { mode = 'burst'; peak = hi; start = now; bright = hi / (all + 1e-9); }
          else mode = 'busy';
        } else floor = floor * 0.985 + hi * 0.015;
      } else if (mode === 'busy') {
        if (hi < trig * 0.4) mode = 'idle';
      } else {
        if (hi > peak) { peak = hi; bright = Math.max(bright, hi / (all + 1e-9)); }
        const len = now - start;
        if (len > 130) mode = 'busy';                 // too long for a snap
        else if (hi < peak * 0.12) {                   // died away fast
          mode = 'idle';
          if (bright > 0.35) {                         // and it was high-pitched (not a thump)
            lastFire = now;
            try { onSnap(); } catch (e) { console.warn('[karasu]', e); }
          }
        }
      }
      p2 = p1; p1 = hi;
    };
    src.connect(proc);
    proc.connect(sink);
    sink.connect(ac.destination);

    const wake = () => { if (ac.state !== 'running') ac.resume().catch(() => {}); };
    ['pointerdown', 'keydown'].forEach((e) => window.addEventListener(e, wake, true));
    wake();
    Snap.handle = { stream, ac, src, proc, sink, wake };
    return Snap.handle;
  };

  Snap.stop = () => {
    const h = Snap.handle;
    if (!h) return false;
    Snap.handle = null;
    try { h.stream.getTracks().forEach((t) => t.stop()); } catch (e) { /* ignore */ }
    try { h.src.disconnect(); h.proc.disconnect(); h.sink.disconnect(); } catch (e) { /* ignore */ }
    try { h.ac.close(); } catch (e) { /* ignore */ }
    ['pointerdown', 'keydown'].forEach((e) => window.removeEventListener(e, h.wake, true));
    return true;
  };

  K.Snap = Snap;
})();

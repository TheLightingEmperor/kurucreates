// KarasuCam for video-call sites: swaps the camera the call site asks for
// with our processed canvas, and adds a small control pill.
(() => {
  'use strict';
  const K = window.Karasu;
  const md = navigator.mediaDevices;
  if (!K || !md || !md.getUserMedia || K.hooked) return;
  K.hooked = true;

  const realGUM = md.getUserMedia.bind(md);
  let eng = null, micWanted = true, flashMsg = '', flashUntil = 0, refresh = () => {};
  try { micWanted = localStorage.getItem('karasu.mic') !== '0'; } catch (e) { /* ignore */ }
  const flash = (m, ms = 2400) => { flashMsg = m; flashUntil = performance.now() + ms; refresh(); };

  function toggle() {
    if (!eng) return flash('Turn your camera on first');
    const r = eng.toggle();
    if (r === 'noroom') flash('Capture the empty room first');
    if (r === 'busy') flash('Wait for the crows…', 900);
    refresh();
  }

  async function startMic() {
    if (!micWanted || K.Snap.handle) return;
    try { await K.Snap.start(realGUM, toggle); }
    catch (e) { flash('Mic blocked: use the button or Cmd/Ctrl+Shift+X'); }
  }

  md.getUserMedia = async function (constraints) {
    if (!constraints || !constraints.video) return realGUM(constraints);
    const real = await realGUM(constraints);
    try {
      const vt = real.getVideoTracks()[0];
      if (!vt) return real;
      if (eng) { eng.stop(); flash('Camera changed: recapture the room if it looks wrong', 3500); }
      const video = document.createElement('video');
      video.muted = true; video.playsInline = true;
      video.srcObject = new MediaStream([vt]);
      await new Promise((r) => { video.onloadedmetadata = r; setTimeout(r, 3000); });
      await video.play().catch(() => {});

      const e = new K.Engine(video);
      eng = e;
      e.onState = () => refresh();
      const saved = await K.loadRoom();
      if (saved && eng === e) e.setRoom(saved);
      e.start();

      const outTrack = e.canvas.captureStream(30).getVideoTracks()[0];
      const stopOut = outTrack.stop.bind(outTrack);
      const done = () => { e.stop(); try { vt.stop(); } catch (x) { /* ignore */ } if (eng === e) eng = null; refresh(); };
      outTrack.stop = () => { stopOut(); done(); };
      vt.addEventListener('ended', () => { done(); try { outTrack.dispatchEvent(new Event('ended')); } catch (x) { /* ignore */ } });
      const vs = vt.getSettings ? vt.getSettings() : {};
      outTrack.getSettings = () => Object.assign({}, vs, { width: e.W, height: e.H });
      outTrack.applyConstraints = async () => {};
      try { Object.defineProperty(outTrack, 'label', { value: vt.label }); } catch (x) { /* ignore */ }

      startMic();
      refresh();
      return new MediaStream([outTrack, ...real.getAudioTracks()]);
    } catch (err) {
      console.warn('[karasu] using the plain camera', err);
      return real;
    }
  };

  // ------------------------------------------------------------------ UI
  // built with DOM calls only: Meet/Teams enforce Trusted Types (no innerHTML)
  function mount() {
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;top:12px;left:12px;z-index:2147483647';
    const root = host.attachShadow({ mode: 'open' });
    const el = (tag, props, kids) => { const n = document.createElement(tag); Object.assign(n, props || {}); (kids || []).forEach((k) => n.appendChild(k)); return n; };
    root.appendChild(el('style', { textContent: `
      *{box-sizing:border-box;font-family:system-ui,-apple-system,sans-serif;font-size:12px}
      .pill{display:inline-flex;align-items:center;gap:8px;background:rgba(10,10,14,.88);color:#eee;border:1px solid rgba(255,255,255,.14);
        border-radius:999px;padding:6px 12px;cursor:pointer;user-select:none}
      .dot{width:8px;height:8px;border-radius:50%;background:#666}.ok{background:#7cf0b4}.gone{background:#a98bff}.warn{background:#ffb86b}
      .panel{display:none;flex-direction:column;gap:7px;margin-top:8px;width:230px;background:rgba(10,10,14,.93);color:#eee;
        border:1px solid rgba(255,255,255,.14);border-radius:12px;padding:10px}
      .panel.open{display:flex}
      button{background:#22222a;color:#eee;border:1px solid rgba(255,255,255,.15);border-radius:8px;padding:7px;cursor:pointer}
      button:hover{background:#2d2d37}
      label{display:flex;flex-direction:column;gap:3px;color:#9d9daa} input{width:100%}
      .row{display:flex;gap:6px}.row>*{flex:1}
    ` }));
    const dot = el('span', { className: 'dot' }), st = el('span', { textContent: 'karasu' });
    const pill = el('div', { className: 'pill' }, [dot, st]);
    const cap = el('button', { textContent: 'Capture empty room (3 s)' });
    const tg = el('button', { textContent: 'Vanish / return' });
    const mic = el('button'), fgt = el('button', { textContent: 'Forget room' });
    const slider = (title, min, max, step, val, set) => {
      const i = el('input', { type: 'range', min, max, step, value: val });
      i.addEventListener('input', () => set(parseFloat(i.value)));
      return el('label', {}, [document.createTextNode(title), i]);
    };
    const panel = el('div', { className: 'panel' }, [
      cap, tg, el('div', { className: 'row' }, [mic, fgt]),
      slider('Snap sensitivity', 1, 10, 0.5, K.Snap.sens, K.Snap.setSens),
      slider('Crows', 50, 700, 10, K.opts.crows, (v) => K.setOpt('crows', v)),
      slider('Speed', 800, 4000, 100, K.opts.dur, (v) => K.setOpt('dur', v)),
      slider('Cut-out strictness', 15, 90, 1, K.opts.thresh, (v) => K.setOpt('thresh', v)),
    ]);
    root.appendChild(pill);
    root.appendChild(panel);

    let countdown = 0;
    refresh = () => {
      let t, c = '';
      if (performance.now() < flashUntil) { t = flashMsg; c = 'warn'; }
      else if (countdown > 0) { t = 'Step out of frame… ' + countdown; c = 'warn'; }
      else if (countdown < 0) { t = 'Saving room…'; c = 'warn'; }
      else if (!eng) t = 'karasu: waiting for camera';
      else if (!eng.hasRoom) { t = 'Capture the empty room'; c = 'warn'; }
      else if (eng.state === 'gone') { t = 'Gone · snap to return'; c = 'gone'; }
      else if (eng.state === 'live') { t = 'Ready · snap to vanish'; c = 'ok'; }
      else t = eng.state === 'vanishing' ? 'Scattering…' : 'Gathering…';
      dot.className = 'dot ' + c;
      st.textContent = t;
      mic.textContent = 'Snap mic: ' + (micWanted ? 'on' : 'off');
    };

    pill.addEventListener('click', () => panel.classList.toggle('open'));
    tg.addEventListener('click', toggle);
    fgt.addEventListener('click', () => { K.forgetRoom(); if (eng) eng.hasRoom = false; flash('Room forgotten'); });
    mic.addEventListener('click', () => {
      micWanted = !micWanted;
      try { localStorage.setItem('karasu.mic', micWanted ? '1' : '0'); } catch (e) { /* ignore */ }
      if (micWanted) startMic(); else K.Snap.stop();
      refresh();
    });
    cap.addEventListener('click', () => {
      if (!eng) return flash('Turn your camera on first');
      if (countdown) return;
      countdown = 3; refresh();
      const iv = setInterval(() => {
        countdown--;
        if (countdown <= 0) {
          clearInterval(iv); countdown = -1; refresh();
          eng.captureRoom().then(() => { countdown = 0; panel.classList.remove('open'); flash('Room saved · sit down and snap', 3000); });
        }
        refresh();
      }, 1000);
    });
    window.addEventListener('keydown', (e) => {
      if (!(e.metaKey || e.ctrlKey) || !e.shiftKey) return;
      if (e.code === 'KeyX') { e.preventDefault(); toggle(); }
      if (e.code === 'KeyH') { e.preventDefault(); host.style.display = host.style.display === 'none' ? '' : 'none'; }
    }, true);

    (document.body || document.documentElement).appendChild(host);
    refresh();
    setInterval(refresh, 500);
  }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
})();

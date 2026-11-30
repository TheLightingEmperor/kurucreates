// reel.js — what the projector shows. First the code-rain intro, once. Then a rolling reel of the
// work (poster frames with titles), then the intro again. And when you are at the edit bay facing
// the screen, the real videos play on it: a muted Vimeo player laid exactly over the screen.
import * as THREE from 'three';
import { ITEMS } from './content.js';
import { FONT, BRAND } from './screens.js';
import { clamp, smooth } from './kit.js';

export async function buildReel(ctx) {
  const R = ctx.parts.reel; if (!R || !R.mesh) return;
  const cats = ['v-reel', 'v-edits', 'v-ugc', 'v-fun', 'v-avatars', 'v-fashion', 'v-brand'];
  const list = [];
  cats.forEach((id) => (ITEMS[id]?.videos || []).forEach((v) => list.push({ ...v, cat: ITEMS[id].title })));
  // deal the categories out in turn so the reel never sits on one kind of work
  const byCat = cats.map((id) => list.filter((v) => v.cat === ITEMS[id].title)), order = [];
  for (let k = 0; order.length < list.length; k++) byCat.forEach((c) => { if (c[k]) order.push(c[k]); });

  // ---------- poster frames (Vimeo and YouTube both allow cross-origin use of thumbnails) ----------
  const meta = new Map();
  const vimeo = (id) => { if (!meta.has(id)) meta.set(id, fetch(`https://vimeo.com/api/oembed.json?url=https://vimeo.com/${id}&width=960`).then((r) => r.json()).catch(() => ({}))); return meta.get(id); };
  function load(s) {
    if (s.img || s.loading) return; s.loading = true;
    const set = (url) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { s.img = im; }; im.onerror = () => { s.failed = true; }; im.src = url; };
    if (s.yt) set(`https://i.ytimg.com/vi/${s.yt}/hqdefault.jpg`);
    else vimeo(s.vimeo).then((d) => { if (d.thumbnail_url) set(d.thumbnail_url.replace(/_\d+x\d+|_\d+(?=\?|$)/, '_960')); else s.failed = true; if (d.duration) s.duration = d.duration; });
  }

  // ---------- the rolling reel, painted on a canvas ----------
  const D = 4.8, FADE = 0.8; let t0 = 0;
  function slide(g, s, u, w, h, alpha) {
    g.save(); g.globalAlpha = alpha;
    if (s && s.img) {
      const im = s.img, tall = im.height > im.width * 1.1, z = 1.05 + u * 0.07;
      if (tall) { // vertical work: a soft blown-up copy behind, the frame itself in the middle
        g.filter = 'blur(22px) brightness(0.45)'; const sc = Math.max(w / im.width, h / im.height) * 1.15; g.drawImage(im, (w - im.width * sc) / 2, (h - im.height * sc) / 2, im.width * sc, im.height * sc); g.filter = 'none';
        const sh = (h * 0.94 / im.height) * (1 + u * 0.03), dw = im.width * sh, dh = im.height * sh;
        g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 40; g.drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh); g.shadowBlur = 0;
      } else { const sc = Math.max(w / im.width, h / im.height) * z; g.drawImage(im, (w - im.width * sc) / 2 - (u - 0.5) * 18, (h - im.height * sc) / 2, im.width * sc, im.height * sc); }
    } else { g.fillStyle = '#0c0c10'; g.fillRect(0, 0, w, h); }
    g.restore();
  }
  const reel = ctx.screens.add('showreel', 960, 540, (g, t, w, h) => {
    const tau = Math.max(0, t - t0), i = Math.floor(tau / D) % order.length, u = (tau % D) / D, s = order[i], prev = order[(i - 1 + order.length) % order.length];
    load(s); load(order[(i + 1) % order.length]);
    g.fillStyle = '#060608'; g.fillRect(0, 0, w, h);
    const a = smooth(0, FADE / D, u);
    if (a < 1 && tau > D) slide(g, prev, 1, w, h, 1);
    slide(g, s, u, w, h, a);
    // lower third
    const gr = g.createLinearGradient(0, h * 0.5, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.85)'); g.fillStyle = gr; g.fillRect(0, h * 0.5, w, h * 0.5);
    const tx = smooth(0.04, 0.2, u) * (1 - smooth(0.9, 1, u));
    g.globalAlpha = tx; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.fillStyle = BRAND.film; g.fillRect(44, h - 118 + (1 - tx) * 10, 4, 74);
    g.font = `15px ${FONT.mono}`; g.fillText(`${s.cat.toUpperCase()}  ·  ${String(i + 1).padStart(2, '0')} / ${order.length}`, 62, h - 100 + (1 - tx) * 10);
    g.fillStyle = BRAND.white; g.font = `62px ${FONT.disp}`; g.fillText(s.title.toUpperCase(), 60, h - 48 + (1 - tx) * 10);
    g.globalAlpha = 0.75; g.font = `13px ${FONT.mono}`; g.textAlign = 'right'; g.fillStyle = BRAND.white; g.fillText('KARAN KOTHARI — SELECTED WORK', w - 44, 44);
    g.globalAlpha = 0.6 * tx; g.fillText('▶  COME CLOSER TO WATCH', w - 44, h - 52);
    g.globalAlpha = 1; g.fillStyle = 'rgba(240,237,230,0.18)'; g.fillRect(0, h - 5, w, 5); g.fillStyle = BRAND.film; g.fillRect(0, h - 5, w * u, 5);
  }, { fps: 24, gain: 1.08 });
  reel.on = false;

  // ---------- sequencing: intro video once -> the reel (one full pass) -> intro again ----------
  const v = R.video; let mode = 'intro';
  const toReel = () => { mode = 'reel'; R.hold = true; t0 = ctx.state.t; reel.on = true; reel.last = -1; R.mesh.material = reel.mat; try { v && v.pause(); } catch (e) { /* */ } };
  const toIntro = () => { if (!v) { t0 = ctx.state.t; return; } mode = 'intro'; R.hold = false; reel.on = false; if (R.videoMat) R.mesh.material = R.videoMat; try { v.currentTime = 0; const p = v.play(); p && p.catch && p.catch(() => toReel()); } catch (e) { toReel(); } };
  if (v) { v.loop = false; v.addEventListener('ended', () => { if (mode === 'intro') toReel(); }); v.addEventListener('error', () => toReel()); }
  order.slice(0, 3).forEach(load);
  ctx.tick((t) => {
    if (mode === 'intro' && (!v || (t > 14 && (v.paused || v.readyState < 2)))) toReel();           // no video, or it never started
    if (mode === 'reel' && t - t0 > D * order.length) toIntro();
  });
  ctx.parts.showreel = { reel, order, get mode() { return mode; } };

  // ---------- the real thing: a muted player over the screen while you stand at the edit bay ----------
  const W = 960, H = 540;
  const live = document.createElement('div'); live.id = 'liveScreen'; live.style.cssText = `position:fixed;left:0;top:0;width:${W}px;height:${H}px;transform-origin:0 0;pointer-events:none;opacity:0;transition:opacity .6s;background:#000;overflow:hidden;z-index:4;will-change:transform`;
  const frame = document.createElement('iframe'); frame.title = 'Now playing'; frame.allow = 'autoplay; fullscreen'; frame.style.cssText = 'width:100%;height:100%;border:0;pointer-events:none'; frame.tabIndex = -1;
  live.appendChild(frame); document.body.appendChild(live);
  const playlist = order.filter((s) => s.vimeo && !s.vertical);       // the widescreen pieces fill the screen
  const L = { on: false, i: 0, playing: false, loaded: false, offAt: 0, events: [] };
  ctx.parts.showreel.live = L;
  const post = (o) => { try { frame.contentWindow.postMessage(o, 'https://player.vimeo.com'); } catch (e) { /* */ } };
  const start = () => { const s = playlist[L.i % playlist.length]; L.playing = false; L.loaded = true; frame.src = `https://player.vimeo.com/video/${s.vimeo}?autoplay=1&muted=1&controls=0&title=0&byline=0&portrait=0&dnt=1&playsinline=1`; };
  const hello = () => { ['playing', 'timeupdate', 'ended', 'finish'].forEach((n) => post({ method: 'addEventListener', value: n })); post({ method: 'setVolume', value: 0 }); post({ method: 'play' }); };
  frame.addEventListener('load', () => {
    if (!L.loaded) return;
    setTimeout(hello, 400); setTimeout(hello, 1500);
  });
  window.addEventListener('message', (e) => {
    if (e.source !== frame.contentWindow || !/(^|\.)vimeo\.com$/.test((() => { try { return new URL(e.origin).hostname; } catch (x) { return ''; } })())) return;
    let d = e.data; if (typeof d === 'string') { try { d = JSON.parse(d); } catch (x) { return; } }
    if (!d) return;
    if (L.events.length < 12 && d.event !== 'timeupdate') L.events.push(d.event || d.method);
    if (d.event === 'ready') hello();
    // only ever uncover the player once it has proved it is really playing; otherwise the painted reel stays
    if (d.event === 'playing' || (d.event === 'timeupdate' && d.data && d.data.seconds > 0.15)) L.playing = true;
    if (d.event === 'finish' || d.event === 'ended') { L.i++; if (L.on) start(); }
  });
  const box = new THREE.Box3(), c = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], P = new Float32Array(8);
  R.mesh.geometry.computeBoundingBox(); box.copy(R.mesh.geometry.boundingBox);
  ctx.tick((t) => {
    const nav = ctx.nav;
    const want = !!(playlist.length && nav && nav.zone === 'videos' && nav.mode !== 'walk' && (!nav.item || nav.item === 'v-reel') && !ctx.ui?.frameOpen && navigator.onLine !== false);
    if (want && !L.on) { L.on = true; if (!L.loaded) start(); else post({ method: 'play' }); }
    if (!want && L.on) { L.on = false; L.offAt = t; post({ method: 'pause' }); }
    if (!L.on && L.loaded && t - L.offAt > 20) { frame.src = 'about:blank'; L.loaded = false; L.playing = false; } // let go of the player after a while
    ctx.state.liveScreen = L.on;
    let ok = L.on && L.playing;
    if (ok) {
      const b = box, z = (b.min.z + b.max.z) / 2, m = R.mesh.matrixWorld, cam = ctx.camera;
      c[0].set(b.min.x, b.max.y, z); c[1].set(b.max.x, b.max.y, z); c[2].set(b.max.x, b.min.y, z); c[3].set(b.min.x, b.min.y, z);
      for (let k = 0; k < 4; k++) { c[k].applyMatrix4(m).project(cam); if (c[k].z > 1 || c[k].z < -1) ok = false; P[k * 2] = (c[k].x * 0.5 + 0.5) * ctx.vw; P[k * 2 + 1] = (-c[k].y * 0.5 + 0.5) * ctx.vh; }
      if (ok) {
        // projective map from the W×H element to the four screen corners (TL, TR, BR, BL)
        const [x0, y0, x1, y1, x2, y2, x3, y3] = P;
        const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3, den = dx1 * dy2 - dx2 * dy1;
        if (Math.abs(den) < 1e-6) ok = false; else {
          const a13 = (dx3 * dy2 - dx2 * dy3) / den, a23 = (dx1 * dy3 - dx3 * dy1) / den;
          const a11 = x1 - x0 + a13 * x1, a21 = x3 - x0 + a23 * x3, a12 = y1 - y0 + a13 * y1, a22 = y3 - y0 + a23 * y3;
          live.style.transform = `matrix3d(${a11 / W},${a12 / W},0,${a13 / W},${a21 / H},${a22 / H},0,${a23 / H},0,0,1,0,${x0},${y0},0,1)`;
        }
      }
    }
    live.style.opacity = ok ? '1' : '0';
  });
  void clamp;
}

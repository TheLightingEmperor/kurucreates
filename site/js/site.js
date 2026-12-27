import { startSheet } from './sheet.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (/world|studio/.test(document.body.className) && !document.createElement('canvas').getContext('webgl2')) document.body.classList.add('failed');

// ---------- viewer: films, 3D models and games open over the page ----------
const dlg = $('#player'), frame = $('iframe', dlg);
function open({ src, title, out, vert }) { dlg.classList.toggle('vert', !!vert); $('b', dlg).textContent = title; $('a', dlg).href = out || src; frame.src = src; dlg.showModal(); document.documentElement.style.overflow = 'hidden'; }
dlg.addEventListener('close', () => { frame.src = 'about:blank'; document.documentElement.style.overflow = ''; });
$('button', dlg).onclick = () => dlg.close();
document.addEventListener('click', (e) => {
  const f = e.target.closest('[data-frame]'), v = e.target.closest('.vid');
  if (f && !e.metaKey && !e.ctrlKey) { e.preventDefault(); open({ src: f.getAttribute('href'), title: f.dataset.title }); }
  if (v) { const { yt, vimeo, title } = v.dataset; open(yt ? { src: `https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&rel=0`, out: `https://youtu.be/${yt}`, title } : { src: `https://player.vimeo.com/video/${vimeo}?autoplay=1&title=0&byline=0&portrait=0&dnt=1`, out: `https://vimeo.com/${vimeo}`, title, vert: v.classList.contains('tall') }); }
});

// ---------- things that wake up when they come into view ----------
const near = (els, fn, margin = '300px') => { const o = new IntersectionObserver((es) => es.forEach((e) => fn(e.target, e.isIntersecting, () => o.unobserve(e.target))), { rootMargin: margin }); els.forEach((x) => o.observe(x)); };
near($$('video[data-src]'), (v, on) => { if (calm) return; if (on) { if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); } else v.pause(); });
const thumbs = (root = document) => near($$('.vid:not([data-on])', root).map((v) => (v.dataset.on = 1, v)), (v, on, done) => { if (!on) return; done();
  const set = (u) => { v.style.backgroundImage = `url("${u}")`; };
  if (v.dataset.yt) return set(`https://i.ytimg.com/vi/${v.dataset.yt}/hqdefault.jpg`);
  fetch(`https://vimeo.com/api/oembed.json?url=https://vimeo.com/${v.dataset.vimeo}&width=960`).then((r) => r.json()).then((d) => { if (d.width && d.height) v.classList.toggle('tall', d.height > d.width); if (d.thumbnail_url) set(d.thumbnail_url.replace(/_\d+x\d+|_\d+(?=\?|$)/, '_960')); }).catch(() => {});
});

thumbs();
if (window.__world) window.__world.wireVids = thumbs; window.__thumbs = thumbs;

// ---------- the sheet and the postcard ----------
const hero = $('.hero'), links = $$('.static a'), card = $('.card');
const stamps = links.map((a) => ({ id: a.dataset.id, name: $('img', a).alt, href: a.getAttribute('href'), src: $('img', a).getAttribute('src'), video: a.dataset.video, tag: +a.dataset.tag || 0 }));
const go = (h) => { if (h[0] === '#') { const t = $(h); if (!t) return; if (t.tagName === 'DETAILS') t.open = true; t.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); history.replaceState(null, '', h); } else location.href = h; };
if (!stamps.length && card?.dataset.stamps) for (const [id, name] of JSON.parse(card.dataset.stamps)) stamps.push({ id, name, src: `/site/stamps/${id}.webp` });
let franked = 0;
function frank(s) { if (!card) return; const i = $('.frank img'); i.src = s.src; i.alt = `Stamp: ${s.name}`; $('[name=stamp]', card).value = s.name; franked = stamps.findIndex((x) => x.id === s.id); }
if (hero) {
  let toast; const torn = $('.torn');
  const note = (s) => { $('img', torn).src = s.src; $('b', torn).textContent = s.name; const a = $('a', torn); a.href = s.href; torn.classList.add('on'); clearTimeout(toast); toast = setTimeout(() => torn.classList.remove('on'), 7000); };
  $('a', torn).onclick = (e) => { const h = e.currentTarget.getAttribute('href'); if (h[0] === '#') { e.preventDefault(); torn.classList.remove('on'); go(h); } };
  if (!calm) try {
    const small = () => innerWidth <= 900;
    const layout = () => { const W = hero.clientWidth, H = hero.clientHeight;
      if (small()) { const w = Math.min(W * 0.86, 560), y = $('.space').offsetTop + 26; return { cols: 3, rows: 4, w, x: (W - w) / 2, y }; }
      const rows = 4, w = Math.min(W * 0.455, (H - 84 - 44) / (rows * 1.25) * 4); return { cols: 4, rows, w, x: W - w - Math.max(24, W * 0.045), y: 84 }; };
    const canvas = $('canvas', hero);
    const size = () => { if (small()) $('.space').style.height = Math.min(hero.clientWidth * 0.86, 560) / 3 * 1.25 * 4 + 74 + 'px'; else $('.space').style.height = ''; };
    size(); addEventListener('resize', size);
    hero.addEventListener('sheet:pins', (e) => { $$('.pin', hero).forEach((p) => p.remove()); for (const [x, y] of e.detail) { const p = document.createElement('i'); p.className = 'pin'; p.style.left = x + 'px'; p.style.top = y + 'px'; hero.append(p); } });
    let sheet; const reprint = document.createElement('button'); reprint.className = 'btn reprint'; reprint.textContent = 'Print a new sheet'; reprint.hidden = true; reprint.onclick = () => { reprint.hidden = true; sheet.reset(); };
    sheet = startSheet({ host: hero, canvas, stamps, layout, onOpen: (s) => go(s.href), onTear: (s) => { frank(s); note(s); }, onEmpty: () => { reprint.hidden = false; } });
    if (sheet) { hero.classList.add('live'); hero.append(reprint); window.__sheet = sheet; }
  } catch (e) { console.warn('The sheet could not start; showing it flat.', e); }
}
if (card) {
  $('.frank').onclick = () => { franked = (franked + 1) % stamps.length; frank(stamps[franked]); };
  franked = stamps.findIndex((s) => s.id === 'kuru');
  card.addEventListener('submit', async (e) => {
    e.preventDefault(); const st = $('.status', card), b = $('[type=submit]', card); b.disabled = true; st.textContent = 'Posting…';
    try {
      const r = await fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(new FormData(card)).toString() }); if (!r.ok) throw new Error(r.status);
      const d = new Date(); $('.d1', card).textContent = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }).toUpperCase(); $('.d2', card).textContent = d.getFullYear();
      card.classList.add('sent'); st.textContent = "It's in the post. I'll write back soon.";
    } catch (err) { b.disabled = false; st.textContent = "That didn't send. Your message is still here, so try again or email hmu@karankothari.com."; }
  });
}

// ---------- KarasuCam: the real engine, with the title standing in for the person ----------
const stage = $('.stage');
if (stage) {
  let eng, loading; const cv = $('canvas', stage), note = $('#micNote');
  const script = (s) => new Promise((ok, no) => { const x = document.createElement('script'); x.src = s; x.onload = ok; x.onerror = no; document.head.append(x); });
  const wake = () => loading ||= (async () => {
    for (const f of ['art', 'karasu', 'snap']) await script(`/design/play/karasu/extension/${f}.js`);
    await document.fonts.load('800 100px Anek'); const tall = innerWidth <= 900, W = tall ? 800 : 1280, H = tall ? 800 : 640, g0 = getComputedStyle(stage.parentElement).getPropertyValue('--g').trim();
    const src = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = src.getContext('2d'); g.fillStyle = g0; g.fillRect(0, 0, W, H);
    const room = Object.assign(document.createElement('canvas'), { width: W, height: H }); room.getContext('2d').drawImage(src, 0, 0);
    const K = window.Karasu; g.fillStyle = '#F7F2E4'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 100px Anek'; if ('letterSpacing' in g) g.letterSpacing = '-3px'; g.font = `800 ${100 * W * 0.9 / g.measureText('KarasuCam').width}px Anek`; g.fillText('KarasuCam', W / 2, H * 0.55);
    cv.width = W; cv.height = H; K.opts.crows = tall ? 260 : 460; K.opts.dur = 2100; eng = new K.Engine(src); cv.width = eng.W; cv.height = eng.H; const o = cv.getContext('2d'); eng.onFrame = () => o.drawImage(eng.canvas, 0, 0); eng.setRoom(room); eng.start(); await new Promise((r) => setTimeout(r, 120)); stage.classList.add('on');
  })().catch((e) => { console.warn('KarasuCam demo unavailable', e); });
  const snap = async () => { await wake(); if (!eng) return; eng.toggle(); };
  let auto; near([stage], async (_, on) => { if (on) { await wake(); eng?.start(); } else eng?.stop(); }, '100px');
  if (!calm) near([stage], (_, on, done) => { if (on) { done(); auto = setTimeout(async () => { await snap(); auto = setTimeout(snap, 5200); }, 1100); } }, '-30% 0px');
  const press = () => { clearTimeout(auto); snap(); }; stage.onclick = press; $('.snap').onclick = press;
  $('#mic').onclick = async (e) => { const b = e.currentTarget; clearTimeout(auto); await wake(); const S = window.Karasu?.Snap; if (!S) return; if (S.handle) { S.stop(); b.textContent = 'Use my real snap'; note.textContent = 'The microphone is off.'; return; } try { await S.start(null, snap); b.textContent = 'Stop listening'; note.textContent = 'Listening. Snap your fingers. The sound never leaves your browser.'; } catch (err) { note.textContent = 'The microphone is blocked, so use the Snap button.'; } };
}

// ---------- Minna Line ----------
const vista = $('.vista');
if (vista) {
  const bs = $$('.lines button'), ims = $$('img', vista), m = $('.mochi'), mi = $('img', m); let t;
  bs.forEach((b, i) => { b.onclick = () => { bs.forEach((x, j) => { x.setAttribute('aria-pressed', i === j); ims[j].classList.toggle('on', i === j); }); }; });
  const face = (f, ms = 900) => { mi.src = `/site/minna/mochi${f}.svg`; clearTimeout(t); t = setTimeout(() => { mi.src = '/site/minna/mochi.svg'; }, ms); };
  m.onclick = () => face(Math.random() < 0.3 ? '-wow' : '-happy');
}

// ---------- KABE: the clock, the calendar ----------
const slot = $('.tokei-slot');
if (slot) import('./clock.js').then(({ clockSVG, setClock }) => {
  slot.innerHTML = clockSVG(); const svg = $('svg', slot), bal = $('[data-w=balance]', svg); let id, raf, day;
  const tick = () => { const d = new Date(); setClock(svg, d); if (d.getDate() !== day) { day = d.getDate(); $('[data-day]').textContent = day; $('[data-month]').textContent = d.toLocaleDateString('en', { month: 'long' });
    const first = new Date(d.getFullYear(), d.getMonth(), 1).getDay(), n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); $('.cal').innerHTML = [...'日月火水木金土'].map((x) => `<span class="h">${x}</span>`).join('') + '<span></span>'.repeat(first) + [...Array(n)].map((_, i) => `<span${i + 1 === day ? ' class="t"' : ''}>${i + 1}</span>`).join(''); } };
  const swing = (t) => { bal.setAttribute('transform', `rotate(${Math.sin(t / 1000 * Math.PI * 2) * 130})`); raf = requestAnimationFrame(swing); };
  tick(); near([slot], (_, on) => { clearInterval(id); cancelAnimationFrame(raf); if (on) { tick(); id = setInterval(tick, 250); if (!calm) raf = requestAnimationFrame(swing); } });
});

window.__play = (v) => open(v.yt ? { src: `https://www.youtube-nocookie.com/embed/${v.yt}?autoplay=1&rel=0`, out: `https://youtu.be/${v.yt}`, title: v.title } : { src: `https://player.vimeo.com/video/${v.vimeo}?autoplay=1&title=0&byline=0&portrait=0&dnt=1`, out: `https://vimeo.com/${v.vimeo}`, title: v.title, vert: v.vertical });
window.__frank = (id) => { const s = stamps.find((x) => x.id === id); if (s) frank(s); };

// ---------- addresses from the earlier site ----------
const old = { videos: '#films', ai: '#agents', design: '#virat', about: '#home', contact: '#post', 'd-mjc': '#screens', 'd-star': '#screens', 'd-clone': '#screens', 'd-island': '#screens' };
const land = () => { const h = location.hash.slice(1); if (!h || !hero) { const t = h && document.getElementById(h); if (t?.tagName === 'DETAILS') t.open = true; return; } if (/^v-/.test(h)) location.replace('/production/#' + h); else { const to = old[h] || (/^d-/.test(h) ? '#' + h.slice(2) : '#' + h), t = document.getElementById(to.slice(1)); if (t) { if (t.tagName === 'DETAILS') t.open = true; t.scrollIntoView({ behavior: 'instant' }); } else if (/^a-/.test(h)) location.replace('/ai/#' + h); } };
land(); addEventListener('hashchange', land);
if (location.hash && document.readyState !== 'complete') addEventListener('load', () => { land(); }, { once: true });

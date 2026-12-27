// ui.js — the HTML layer over the room: panels, the viewer overlay, toasts, the contact form.
import { ZONES, ITEMS, CONTACT, byZone } from './content.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const $ = (s) => document.querySelector(s);

export function initUI(ctx) {
  const panel = $('#panel'), toastEl = $('#toast'), frame = $('#frame'), frameEl = $('#frameEl'), form = $('#contactForm');
  const ui = { panelOpen: false, frameOpen: false, current: null };
  const vimeoCache = new Map();
  const vimeoMeta = (id) => {
    if (!vimeoCache.has(id)) vimeoCache.set(id, fetch(`https://vimeo.com/api/oembed.json?url=https://vimeo.com/${id}&width=640`).then((r) => r.json()).catch(() => ({})));
    return vimeoCache.get(id);
  };

  // ---------- panel ----------
  function show(html, color) {
    if (form.parentElement !== document.body) { form.hidden = true; document.body.appendChild(form); }
    panel.style.setProperty('--c', color || 'var(--white)');
    panel.innerHTML = `<button class="x" data-act="close" aria-label="Close panel">✕</button><div class="scroll">${html}</div>`;
    panel.classList.add('open'); document.body.classList.add('panel'); ui.panelOpen = true;
    panel.querySelector('.scroll').scrollTop = 0;
  }
  ui.closePanel = () => { panel.classList.remove('open'); document.body.classList.remove('panel'); ui.panelOpen = false; ui.current = null; };

  const statsHTML = (st) => (st ? `<div class="stats">${st.map(([n, l]) => `<div><b>${esc(n)}</b><span>${esc(l)}</span></div>`).join('')}</div>` : '');
  const row = (it) => `<li><button data-item="${it.id}"><span class="n">${esc(it.n || '')}</span><span class="t">${esc(it.title)}</span><span class="s">${esc(it.status || it.kind || '')}</span></button></li>`;

  ui.showZone = (z) => {
    const Z = ZONES[z]; if (!Z) return;
    ui.current = { zone: z };
    if (z === 'contact') return showContact();
    if (z === 'about') return showAbout();
    const items = byZone(z);
    let list;
    if (z === 'ai') {
      list = `<li class="sep">Fresh off the bench</li>${items.filter((i) => i.n !== 'Shelf').map(row).join('')}<li class="sep">The shelf · earlier builds</li>${items.filter((i) => i.n === 'Shelf').map(row).join('')}`;
    } else if (z === 'design') {
      const grp = (label, ids) => `<li class="sep">${label}</li>${items.filter((i) => ids.includes(i.id)).map(row).join('')}`;
      list = grp('Just arrived', ['d-virat', 'd-karasu', 'd-minna', 'd-kabe']) + grp('Machines & objects · 3D', ['d-scrambler', 'd-gauntlet', 'd-flintlock', 'd-vanraj']) + grp('Worlds · Games', ['d-dakiya']) + grp('Screens · Interfaces', ['d-island', 'd-mjc', 'd-star', 'd-clone']);
    } else list = items.map(row).join('');
    show(`<div class="kick">${esc(Z.kicker)}</div><h2>${esc(Z.title)}</h2><p class="lead">${esc(Z.blurb)}</p>${statsHTML(Z.stats)}
      <ul class="idx">${list}</ul>
      <div class="btns"><button class="btn" data-go="contact">Start a project</button><a class="btn" href="${Z.classic}">Flat page ↗</a></div>`, Z.color);
  };

  ui.showItem = (id) => {
    const it = ITEMS[id]; if (!it) return;
    const Z = ZONES[it.zone];
    ui.current = { zone: it.zone, item: id };
    const parts = [];
    parts.push(`<button class="chip" data-go="${it.zone}" style="margin-bottom:14px">← ${esc(Z.title)}</button>`);
    parts.push(`<div class="kick">${esc(it.n || '')} · ${esc(it.kind || '')}${it.status ? `<span class="st">${esc(it.status)}</span>` : ''}</div>`);
    parts.push(`<h2>${esc(it.title)}</h2>`);
    if (it.kicker) parts.push(`<p class="hi">${esc(it.kicker)}</p>`);
    if (it.tagline) parts.push(`<p class="lead">${esc(it.tagline)}</p>`);
    if (it.body) parts.push(`<p>${esc(it.body)}</p>`);
    if (it.list) parts.push(`<ol class="craft">${it.list.map((l) => `<li>${esc(l)}</li>`).join('')}</ol>`);
    if (it.links) parts.push(`<div class="btns">${it.links.map((l, i) => {
      if (l.zone) return `<button class="btn ${i ? '' : 'primary'}" data-go="${l.zone}">${esc(l.label)}</button>`;
      if (l.item) return `<button class="btn ${i ? '' : 'primary'}" data-item="${l.item}">${esc(l.label)}</button>`;
      if (l.mode === 'frame') return `<button class="btn ${i ? '' : 'primary'}" data-frame="${esc(l.href)}" data-title="${esc(it.title)}">${esc(l.label)}</button>`;
      return `<a class="btn ${i ? '' : 'primary'}" href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)} ↗</a>`;
    }).join('')}</div>`);
    if (it.note) parts.push(`<p class="credit">${esc(it.note)}</p>`);
    if (it.videos) {
      const wide = it.videos.every((v) => !v.vertical);
      parts.push(`<div class="vids ${wide ? 'wide' : ''}">${it.videos.map((v, i) => `<button class="vid" data-vid="${i}" ${v.yt ? `style="background-image:url(https://img.youtube.com/vi/${v.yt}/hqdefault.jpg)"` : `data-vimeo="${v.vimeo}"`}><span class="play">▶</span><span class="cap">${esc(v.title)}</span></button>`).join('')}</div>`);
    }
    if (it.media) parts.push(`<div class="media">${it.media.map((m) => `<img src="${esc(m)}" alt="${esc(it.title)}" loading="lazy" />`).join('')}</div>`);
    if (it.specs) parts.push(`<div class="specs">${it.specs.map(([k, v]) => `<div><b>${esc(k)}</b><span>${esc(v)}</span></div>`).join('')}</div>`);
    if (it.tags) parts.push(`<div class="tags">${it.tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>`);
    if (it.quotes) parts.push(it.quotes.map(([q, who, role]) => `<div class="quote"><p>“${esc(q)}”</p><cite>${esc(who)} · ${esc(role)}</cite></div>`).join(''));
    if (it.credit) parts.push(`<p class="credit">${esc(it.credit)}</p>`);
    // previous / next within the zone
    const sib = byZone(it.zone), k = sib.findIndex((s) => s.id === id);
    parts.push(`<div class="btns" style="justify-content:space-between;margin-top:22px"><button class="chip" data-item="${sib[(k - 1 + sib.length) % sib.length].id}">← Prev</button><button class="chip" data-item="${sib[(k + 1) % sib.length].id}">Next →</button></div>`);
    show(parts.join(''), Z.color);
    panel.querySelectorAll('.vid[data-vimeo]').forEach((b) => vimeoMeta(b.dataset.vimeo).then((d) => {
      if (d.thumbnail_url) b.style.backgroundImage = `url(${d.thumbnail_url.replace(/_\d+x\d+/, '_640')})`;
      if (d.width && d.height && it.videos[+b.dataset.vid]) it.videos[+b.dataset.vid].vertical = d.height > d.width;
    }));
  };

  function showAbout() {
    const Z = ZONES.about, q = ITEMS['v-love'].quotes[2];
    show(`<div class="kick">${esc(Z.kicker)}</div><h2>${esc(Z.title)}</h2><p class="lead">${esc(Z.blurb)}</p>
      <p>That's me at the desk. The screen on the left is the edit, the middle one is Blender, the right one is a wall of agents doing the boring parts. Poke around: most things in this room do something.</p>
      <ul class="idx">
        <li><button data-go="videos" style="--c:var(--film)"><span class="n">01</span><span class="t">Videos</span><span class="s">100+ projects</span></button></li>
        <li><button data-go="design" style="--c:var(--design)"><span class="n">02</span><span class="t">Design &amp; 3D</span><span class="s">13 pieces</span></button></li>
        <li><button data-go="ai" style="--c:var(--lime)"><span class="n">03</span><span class="t">AI Agents</span><span class="s">15 builds</span></button></li>
      </ul>
      <div class="quote"><p>“${esc(q[0])}”</p><cite>${esc(q[1])} · ${esc(q[2])}</cite></div>
      <div class="btns"><button class="btn primary" data-go="contact" style="--c:var(--lime)">Say hello</button><button class="btn" data-act="wave">Say hi 👋</button></div>`, Z.color);
  }

  function showContact() {
    const Z = ZONES.contact;
    show(`<div class="kick">${esc(Z.kicker)}</div><h2>${esc(Z.title)}</h2><p class="lead">${esc(Z.blurb)}</p>
      <div class="links">${CONTACT.links.map(([a, b, h]) => `<a href="${esc(h)}" ${h.startsWith('mailto') ? '' : 'target="_blank" rel="noopener"'}>${esc(a)} <span>${esc(b)}</span></a>`).join('')}</div>
      <div id="formSlot"></div>`, 'var(--lime)');
    panel.querySelector('#formSlot').appendChild(form); form.hidden = false;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const status = $('#f-status'), btn = $('#f-submit');
    btn.disabled = true; status.textContent = 'Sending…';
    try {
      const r = await fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(new FormData(form)).toString() });
      if (!r.ok) throw new Error(r.status);
      status.textContent = "Sent. I'll get back to you soon."; form.reset(); ctx.eggs?.trigger?.('mail');
    } catch (err) { status.innerHTML = `Couldn't send from here. Email <a href="mailto:${CONTACT.email}">${CONTACT.email}</a> instead.`; }
    btn.disabled = false;
  });

  // ---------- viewer overlay ----------
  ui.openFrame = ({ src, title, out, video, vertical }) => {
    frame.className = video ? `video${vertical ? ' vertical' : ''}` : '';
    $('#frameTitle').textContent = title || '';
    const o = $('#frameOut'); o.href = out || src; o.hidden = false;
    frameEl.src = src; frame.hidden = false; ui.frameOpen = true;
    ctx.audio?.duck?.(true);
  };
  ui.closeFrame = () => { if (!ui.frameOpen) return; frameEl.src = 'about:blank'; frame.hidden = true; ui.frameOpen = false; ctx.audio?.duck?.(false); ctx.renderer.domElement.focus?.(); };
  ui.playVideo = (v) => {
    if (v.vimeo) ui.openFrame({ src: `https://player.vimeo.com/video/${v.vimeo}?title=0&byline=0&portrait=0&autoplay=1&dnt=1`, out: `https://vimeo.com/${v.vimeo}`, title: v.title, video: true, vertical: v.vertical });
    else ui.openFrame({ src: `https://www.youtube-nocookie.com/embed/${v.yt}?autoplay=1&rel=0`, out: `https://youtu.be/${v.yt}`, title: v.title, video: true, vertical: false });
  };
  $('#frameClose').addEventListener('click', ui.closeFrame);
  frame.addEventListener('click', (e) => { if (e.target === frame || e.target.classList.contains('stage')) ui.closeFrame(); });

  // ---------- toast ----------
  let toastT = 0;
  ui.toast = (msg, small) => {
    toastEl.innerHTML = `${small ? `<small>${esc(small)}</small>` : ''}${esc(msg)}`;
    toastEl.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), 3400);
  };

  // ---------- secrets list ----------
  ui.showEggs = () => {
    const E = ctx.eggs; if (!E) return;
    ui.current = { eggs: true };
    show(`<div class="kick">Secrets</div><h2>${E.found.size} of ${E.list.length} found</h2><p class="lead">Most things in this room do something if you click them. A few need a keyboard.</p>
      <ul class="idx">${E.list.map((e) => `<li><button ${E.found.has(e.id) ? '' : 'disabled'} style="${E.found.has(e.id) ? '' : 'opacity:.45;cursor:default'}"><span class="n">${E.found.has(e.id) ? '✓' : '?'}</span><span class="t">${E.found.has(e.id) ? esc(e.name) : esc(e.hint)}</span><span class="s"></span></button></li>`).join('')}</ul>
      <div class="btns"><button class="btn" data-act="resetEggs">Forget them all</button></div>`, 'var(--lime)');
  };
  $('#eggsBtn').addEventListener('click', () => (ui.current?.eggs ? ui.closePanel() : ui.showEggs()));

  // ---------- one click handler for everything in the panel + nav ----------
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-go],[data-item],[data-frame],[data-vid],[data-act]'); if (!t) return;
    if (t.dataset.go !== undefined) { e.preventDefault(); ctx.nav?.go(t.dataset.go); return; }
    if (t.dataset.item) { ctx.nav?.openItem(t.dataset.item); return; }
    if (t.dataset.frame) { ui.openFrame({ src: t.dataset.frame, title: t.dataset.title }); return; }
    if (t.dataset.vid !== undefined && ui.current?.item) { ui.playVideo(ITEMS[ui.current.item].videos[+t.dataset.vid]); return; }
    if (t.dataset.act === 'close') { ctx.nav ? ctx.nav.back() : ui.closePanel(); }
    if (t.dataset.act === 'wave') { ctx.man?.wave(); ctx.eggs?.trigger?.('wave'); }
    if (t.dataset.act === 'resetEggs') { ctx.eggs?.reset(); ui.showEggs(); }
  });
  return ui;
}

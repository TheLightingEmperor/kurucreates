// Writes every flat page of the site from one set of content.
//   node tools/site.mjs
// Project text, links and video ids come from room/js/content.js (shared with the 3D room);
// the longer page copy lives here. Commit the generated index.html files: Netlify serves them as they are.
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ITEMS, CONTACT, byZone } from '../room/js/content.js';
import VER from '../studio/js/ver.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ver = (f) => `/${f}?v=${createHash('sha256').update(readFileSync(join(root, f))).digest('hex').slice(0, 8)}`;
const esc = (s) => String(s ?? '').replace(/ → /g, ' to ').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const M = '/design/media/';

// ---------- the sheet: order matters (4 across on desktop, first 12 at 3 across on phones) ----------
const STAMPS = [
  ['scrambler', 'Wasteland Scrambler', '#scrambler'], ['film', 'Films', '#films'], ['karasu', 'KarasuCam', '#karasu', '/site/video/karasu-s.mp4', 52], ['virat', 'Virat Roop', '#virat', '/site/video/virat-s.mp4', 132],
  ['kabe', 'KABE', '#kabe'], ['vanraj', 'Vanraj', '#vanraj'], ['harness', 'AI Harness', '#a-harness'], ['dakiya', 'Dakiya', '#dakiya'],
  ['minna', 'Minna Line', '#minna'], ['gauntlet', 'Web-Shooter Gauntlet', '#gauntlet'], ['coach', 'Sales Call Coach', '#a-coach'], ['room', 'The Room', '#room'],
  ['kuru', 'Kuru', '/room/'], ['claims', 'Viral Claim Checker', '#a-claims'], ['flintlock', 'Flintlock', '#flintlock'], ['avatars', 'AI Avatars', '/production/#v-avatars'],
];

// ---------- shared pieces ----------
const link = (l, title, alt) => l.mode === 'frame'
  ? `<a class="btn${alt ? ' alt' : ''}" href="${esc(l.href)}" data-frame data-title="${esc(title)}">${esc(l.label)}</a>`
  : l.zone ? `<a class="btn${alt ? ' alt' : ''}" href="/#post">${esc(l.label)}</a>`
  : l.item ? `<a class="btn${alt ? ' alt' : ''}" href="/production/#${l.item}">${esc(l.label)}</a>`
  : `<a class="btn${alt ? ' alt' : ''}" href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)}</a>`;
const btns = (it) => (it.links ? `<div class="btns">${it.links.map((l, i) => link(l, it.title, i > 0)).join('')}</div>` : '');
const LABEL = { SUSP: 'Suspension' };
const facts = (rows) => `<dl class="facts">${rows.map(([a, b]) => `<div><dt>${esc(LABEL[a] || a.charAt(0) + a.slice(1).toLowerCase())}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>`;
const vid = (v, i, col) => `<button class="vid${v.vertical ? ' tall' : ''}" type="button" ${v.yt ? `data-yt="${v.yt}"` : `data-vimeo="${v.vimeo}"`} data-title="${esc(v.title)}" style="--vg:${['#1A1024', '#5b1410', '#2A1C5E', '#8a2b1f'][(i + col) % 4]}"><span>${esc(v.title)}</span></button>`;
const strip = (list, col = 0) => `<div class="strip" tabindex="0" role="group" aria-label="Videos">${list.map((v, i) => vid(v, i, col)).join('')}</div>`;
const pics = (it) => (it.media?.length > 1 ? `<div class="strip" tabindex="0" role="group" aria-label="Pictures of ${esc(it.title)}">${it.media.map((m, i) => `<img src="${m}" alt="${esc(it.title)}, view ${i + 1}" loading="lazy">`).join('')}</div>` : '');
const quotes = () => `<div class="quotes">${ITEMS['v-love'].quotes.map(([q, w, r]) => `<blockquote><p>“${esc(q)}”</p><footer><b>${esc(w)}</b>${esc(r)}</footer></blockquote>`).join('')}</div>`;
const native = (it) => (it.kicker || '').split(' · ')[0];

const ICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cpath fill='%23F6AE1C' d='M4 4h56v56H4z'/%3E%3Cg fill='%23fff'%3E%3Cpath d='M0 0h64v64H0zM8 8v48h48V8z' fill-rule='evenodd'/%3E%3C/g%3E%3Cpath d='M20 16h9v13l11-13h11L38 31l14 17H41L29 34v14h-9z' fill='%231A1024'/%3E%3C/svg%3E";
const top = (cur, tc) => `<a class="skip" href="#main">Skip to the work</a><header class="top"${tc ? ` style="color:${tc}"` : ''}><a class="me" href="/">Karan Kothari</a><nav aria-label="Main">${[['/production/', 'Films'], ['/design/', 'Design & 3D'], ['/ai/', 'AI agents'], ['/', 'The studio']].map(([h, t]) => `<a href="${h}"${cur === h ? ' aria-current="page"' : ''}>${esc(t)}</a>`).join('')}<a class="k" href="/#post">Write to me</a></nav></header>`;
const foot = `<footer class="foot"><span>© 2026 Karan Kothari</span><nav aria-label="Footer"><a href="/production/">Films</a><a href="/design/">Design &amp; 3D</a><a href="/ai/">AI agents</a><a href="/work/">All on one page</a><a href="/room/">The room</a><a href="/writings/">Writing</a></nav></footer>`;
const player = `<dialog id="player" aria-label="Viewer"><div class="h"><b></b><a target="_blank" rel="noopener">Open in a new tab</a><button type="button">Close</button></div><iframe title="Viewer" allow="autoplay; fullscreen; picture-in-picture; gamepad; microphone; camera"></iframe></dialog>`;
function page({ path, title, desc, body, g = '#F6AE1C', tc, cur, home, og = '/site/img/og.jpg' }) {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:image" content="https://karankothari.com${og}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="${g}">
<link rel="icon" href="${ICON}">
<link rel="preload" href="/site/fonts/anek-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${ver('site/site.css')}">
</head>
<body>
<!-- Generated by tools/site.mjs. Edit that file or room/js/content.js, not this one. -->
${home ? '' : top(cur, tc)}
${body}
${foot}
${player}
<script type="module" src="${ver('site/js/site.js')}"></script>
</body>
</html>
`;
  const f = join(root, path); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, html); console.log(path, (html.length / 1024).toFixed(0) + ' KB');
}

// ---------- home ----------
const I = ITEMS, ground = (g, c, b, bc) => `style="--g:${g};--c:${c}${b ? `;--btn:${b};--btn-c:${bc}` : ''}"`;
const ledger = (list, open) => `<div class="ledger">${list.map((it) => `<details id="${it.id}"${open ? ' open' : ''}><summary><h3>${esc(it.title)}</h3><span>${esc(it.kind)}</span><span class="${/daily/i.test(it.status) ? 'run' : ''}">${esc(it.status)}</span><i></i></summary><div class="bd"><div><p>${esc(it.body)}</p>${btns(it)}</div>${it.tags ? `<p class="tags">${it.tags.map(esc).join(', ')}</p>` : ''}</div></details>`).join('')}</div>`;

const post = `
<section class="work post" id="post">
  <h2>Write to me</h2>
  <p class="big" style="margin-top:26px">A film, a design, an agent, or something that needs all three. Tell me what you have in mind.</p>
  <form class="card" name="contact" method="POST" action="/thanks/" data-netlify="true" netlify-honeypot="company_url">
    <input type="hidden" name="form-name" value="contact"><input type="hidden" name="stamp" value="Kuru">
    <p class="hp" aria-hidden="true"><label>Leave this empty <input name="company_url" tabindex="-1" autocomplete="off"></label></p>
    <div class="l">
      <fieldset class="topics"><legend>This is about</legend>${['Production', 'Design', 'AI agents', 'Something else'].map((t, i) => `<label><input type="radio" name="topic" value="${t}"${i ? '' : ' checked'}><span>${t === 'Production' ? 'A film' : t === 'Design' ? 'Design or 3D' : t === 'AI agents' ? 'An agent' : t}</span></label>`).join('')}</fieldset>
      <div><label class="f sr" for="f-msg">Message</label><textarea id="f-msg" name="message" required placeholder="Dear Karan,"></textarea></div>
    </div>
    <div class="r">
      <button class="frank" type="button" aria-label="Change the stamp"><img src="/site/stamps/kuru.webp" alt="Stamp: Kuru" width="368" height="460"></button>
      <svg class="mark" viewBox="0 0 250 130" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3.500"><circle cx="65" cy="65" r="60"/><circle cx="65" cy="65" r="42"/><path d="M130 30q15-9 30 0t30 0 30 0 26 0M132 53q15-9 30 0t30 0 30 0 26 0M132 76q15-9 30 0t30 0 30 0 26 0M130 99q15-9 30 0t30 0 30 0 26 0"/><g fill="currentColor" stroke="none" font-weight="800" text-anchor="middle"><text class="d1" x="65" y="62" font-size="19"></text><text class="d2" x="65" y="82" font-size="19"></text></g></svg>
      <div><label class="f" for="f-name">Your name</label><input id="f-name" name="name" type="text" autocomplete="name" required></div>
      <div><label class="f" for="f-email">Your email</label><input id="f-email" name="email" type="email" autocomplete="email" required></div>
      <div class="btns" style="margin-top:10px"><button class="btn" type="submit">Post it</button></div>
      <p class="status" role="status" aria-live="polite"></p>
    </div>
  </form>
  <div class="reach">${CONTACT.links.map(([a, b, h]) => `<a href="${esc(h)}"${h.startsWith('mailto') ? '' : ' target="_blank" rel="noopener"'}>${esc(b === 'Email' || b === 'Calendly' ? a : b)}</a>`).join('')}</div>
</section>`;

const home = `
<section class="hero" id="home">
  ${top('/work/')}
  <div class="txt"><h1>Karan Kothari</h1>
    <p class="big">I make films for brands, build worlds in code, and put AI agents to work. Here is the whole sheet. Tear one off.</p></div>
  <div class="space"></div>
  <p class="txt fine">The number on each stamp is true: 84 seconds of film, 49 printable parts, 700 crows, 27 secrets in the room.</p>
  <canvas aria-hidden="true"></canvas>
  <nav class="static" aria-label="The sheet">${STAMPS.map(([id, t, h, v, tag]) => `<a href="${h}" data-id="${id}"${v ? ` data-video="${v}" data-tag="${tag}"` : ''}><img src="/site/stamps/${id}.webp" alt="${esc(t)}" width="368" height="460"></a>`).join('')}</nav>
  <div class="torn" role="status"><img alt=""><p><b></b><span>It is on your postcard at the end of the page.</span></p><a>See the work</a></div>
</section>
<main id="main">

<section class="work film" id="virat" ${ground('#1B1140', '#FFF1C9', '#FFD66B', '#1B1140')}>
  <video data-src="/site/video/virat.mp4" poster="/site/img/virat.webp" muted loop playsinline preload="none" aria-hidden="true"></video>
  <div class="in"><div><p class="deva">${native(I['d-virat'])}</p><h2>Virat Roop</h2></div>
  <div><p class="big">Krishna shows Arjuna his universal form: 84 seconds, one HTML file, and not a single image inside it. The enamel, the gold wire, the armies and the score are all drawn and played by code.</p>${btns(I['d-virat'])}</div></div>
</section>

<section class="work karasu" id="karasu" ${ground('#4B525C', '#F7F2E4', '#F7F2E4', '#1f2329')}>
  <div class="stage"><h2>KarasuCam</h2><canvas width="1280" height="640" aria-hidden="true"></canvas></div>
  <div class="in"><div><p class="big">${esc(I['d-karasu'].tagline)}</p>
    <div class="btns"><button class="btn snap" type="button">Snap</button><button class="btn alt" type="button" id="mic">Use my real snap</button></div><p id="micNote" role="status">That is the extension's own engine, running on the title.</p></div>
  <div>${facts(I['d-karasu'].specs.slice(1))}${btns(I['d-karasu'])}<p class="credit">Open source, early beta. The idea of snapping to vanish comes from VanishCam by JOJIN JOHN; the code is written from scratch.</p></div></div>
</section>

<section class="work minna" id="minna" ${ground('#EBD5A4', '#1f1b18', '#D7422A', '#fff')}>
  <div class="vista">${['spring', 'summer', 'autumn', 'winter', 'night'].map((s, i) => `<img src="/site/minna/line-${s}.svg" alt="${i ? '' : 'A train passing Mount Fuji, drawn as a Showa-era print'}"${i ? ' loading="lazy"' : ' class="on"'}>`).join('')}</div>
  <button class="mochi" type="button" aria-label="Pet Mochi the conductor"><img src="/site/minna/mochi.svg" alt=""></button>
  <h2>Minna Line</h2>
  <div class="lines" role="group" aria-label="Choose a line">${[['Spring', 'N5', '#c4321f'], ['Summer', 'N4', '#2a7d72'], ['Autumn', 'N3', '#bf5a1c'], ['Winter', 'N2', '#2c4a80'], ['Starlight', 'N1', '#5d3f86']].map(([n, l, c], i) => `<button type="button" aria-pressed="${!i}" style="--ln:${c}">${n} Line, ${l}</button>`).join('')}</div>
  <div class="nums">${[['6,658', 'words'], ['2,204', 'kanji'], ['460', 'grammar points'], ['256', 'readings']].map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('')}</div>
  <div class="two"><p class="big">${esc(I['d-minna'].tagline)} Every lesson is a station: ride with Mochi the cat conductor, beat the yokai, collect the stamp.</p>
  <div><p>The writing pad checks each stroke for shape, order and direction. Reviews return just before you would forget. Teachers get a desk with homework, tests and lessons on Google Meet. Every picture is drawn in code.</p>${btns(I['d-minna'])}</div></div>
  <div class="yokai">${['obake', 'oni', 'kappa', 'tanuki', 'kitsune', 'karakasa'].map((y) => `<img src="/site/minna/y-${y}.svg" alt="${y}" loading="lazy">`).join('')}</div>
</section>

<section class="work kabe" id="kabe" ${ground('#141312', '#EFE7D6', '#E23B2E', '#EFE7D6')}><div class="in">
  <div class="stamp clockst"><div style="--k:#E23B2E;--kc:#EFE7D6"><div class="bar"><b data-day></b><span class="jp">時計</span></div><div class="tokei-slot"></div><div class="bar"><span>TOKEI</span><span class="jp">手巻き</span></div></div></div>
  <div class="rest"><div class="say"><h2>KABE</h2><p class="big">${esc(I['d-kabe'].tagline)} This clock is keeping your time, and its gears turn in the movement's true ratios.</p>${facts(I['d-kabe'].specs)}</div>
  <div class="stamp"><div style="--k:#F2B22E;--kc:#151413"><div class="bar"><span data-month></span><span class="jp">暦</span></div><div class="cal"></div></div></div>
  <div class="stamp"><div style="--k:#2E4A6B;--kc:#EFE7D6"><div class="bar"><span>来る</span><span class="jp">漢字</span></div><div class="jp kan">来</div><div class="bar" style="font-size:18px;font-stretch:100%"><span>kuru: to arrive</span></div></div></div></div>
</div></section>

<section class="work dakiya" id="dakiya" ${ground('#7CC4BE', '#14272c', '#14272c', '#fff')}>
  <img class="planet" src="${M}dk-planet.jpg" alt="The whole town of Dakiya wrapped around a tiny round planet" width="1200" height="675">
  <div class="two"><div><p class="deva" style="font-size:clamp(28px,3.2vw,54px)">${native(I['d-dakiya'])}</p><h2 style="margin-top:12px">Dakiya</h2></div>
  <div><p class="big">A very small round town, and you are its postman. Five tales to deliver, 36 townsfolk with errands of their own, eight kittens to find, and tea under the banyan at dusk.</p>${btns(I['d-dakiya'])}<p class="credit">${esc(I['d-dakiya'].note.replace(/ · /g, ', '))}</p></div></div>
  <div class="strip" tabindex="0" role="group" aria-label="Pictures of Dakiya">${['bazaar', 'post-office', 'jetty', 'chai', 'dusk', 'shiva'].map((m) => `<img src="${M}dk-${m}.jpg" alt="Dakiya: the ${m.replace('-', ' ')}" loading="lazy" width="1200" height="675">`).join('')}</div>
</section>

<section class="work film" id="vanraj" ${ground('#17210f', '#FFEBC2', '#F6AE1C', '#17210f')}>
  <video data-src="/site/video/vanraj.mp4" poster="${M}vr-face.jpg" muted loop playsinline preload="none" aria-hidden="true"></video>
  <div class="in"><div><p class="deva">${native(I['d-vanraj'])}</p><h2>Vanraj</h2></div>
  <div><p class="big">A tiger swims a jungle lake at dawn, climbs a flooded ghat, roars, and looks into the lens. 72 seconds, rendered live in the browser, with a tanpura score synthesised as it plays.</p>${btns(I['d-vanraj'])}<p class="credit">${esc(I['d-vanraj'].credit)}</p></div></div>
</section>

<section class="work mach scr" id="scrambler" ${ground('#CDCECD', '#17211f', '#17211f', '#fff')}>
  <h2>Wasteland Scrambler</h2>
  <div class="bike"><img src="${M}sc-hero.jpg" alt="A teal post-apocalyptic motorcycle with rust, knobbly tyres and an air-cooled V-twin" width="1400" height="1260" loading="lazy"></div>
  <div class="two"><div><p class="big">A post-apocalyptic scrambler generated from Python and engineered to actually work: it steers, it rides its suspension, and an automated sweep proves nothing collides.</p>${btns(I['d-scrambler'])}<p class="credit">Concept by @nora.pragmatik, re-styled.</p></div>${facts(I['d-scrambler'].specs.slice(0, 4))}</div>
</section>
<div class="pair">
<section class="work" id="gauntlet" ${ground('#08080A', '#F3F1EA', '#D7301F', '#fff')}><div class="shot"><img src="${M}ws-01_hero.jpg" alt="A red and black armoured gauntlet" loading="lazy"><img class="b" src="${M}ws-06_exploded.jpg" alt="" loading="lazy"></div><h3>Web-Shooter Gauntlet</h3><p>${esc(I['d-gauntlet'].body)}</p>${btns(I['d-gauntlet'])}</section>
<section class="work" id="flintlock" ${ground('#FFFFFF', '#3A1D12', '#3A1D12', '#fff')}><div class="shot"><img src="${M}fl-hero.jpg" alt="An antique flintlock pistol with a walnut stock" loading="lazy"><img class="b" src="${M}fl-exploded.jpg" alt="" loading="lazy"></div><h3>Flintlock, Dismantled</h3><p>${esc(I['d-flintlock'].body)}</p>${btns(I['d-flintlock'])}</section>
</div>

<section class="work" id="screens" ${ground('#1F6B4A', '#FFF4DF', '#FFF4DF', '#143d2b')}><div class="screens">
  <a href="https://onislandhosting.com/" target="_blank" rel="noopener"><img class="pic" src="/site/img/onisland.webp" alt="The On Island Hosting home page: palms and surf in Kailua-Kona" width="1200" height="750" loading="lazy"></a>
  <ul class="sites">${['d-island', 'd-mjc', 'd-star', 'd-clone'].map((k) => `<li><h3><a href="${esc(I[k].links[0].href)}" target="_blank" rel="noopener">${esc(I[k].title)}</a></h3><p>${esc(I[k].body)}</p></li>`).join('')}</ul></div>
</section>

<section class="work reel" style="margin:0;--g:#D7301F;--c:#FFF4DF;--btn:#FFF4DF;--btn-c:#7d160c" id="films">
  <h2>Films for brands and creators</h2>
  <p class="big" style="margin-top:28px">Brand films, AI ads, digital twins and short-form, from raw concept to final cut. More than 100 projects so far.</p>
  ${strip(I['v-reel'].videos)}
  <div style="height:14px"></div>
  ${strip(['v-ugc', 'v-fashion', 'v-avatars', 'v-fun', 'v-edits'].flatMap((k) => I[k].videos.slice(0, 2)), 1)}
  <div class="btns"><a class="btn" href="/production/">All the films</a><a class="btn alt" href="https://calendly.com/karan-kathori" target="_blank" rel="noopener">Book a call</a></div>
  ${quotes()}
</section>

<section class="work" id="agents" ${ground('#FFFDF7', '#1A1024')}>
  <h2>Agents at work</h2>
  <p class="big" style="margin-top:28px">I'm not a traditional developer. I build with AI harnesses like Claude and Codex, and ship real systems that people use every day.</p>
  ${ledger(byZone('ai').filter((i) => i.n !== 'Shelf'))}
  <div class="btns"><a class="btn" href="/ai/">All fifteen builds</a></div>
</section>

<section class="work roomt" id="room" ${ground('#2a150b', '#FFF1D6', '#F6AE1C', '#1A1024')}>
  <img src="/site/img/og.jpg" alt="The studio: a desk by tall windows over a city at dusk, a motorcycle on a plinth and a wall of coloured niches" loading="lazy">
  <div class="in"><h2>Come inside</h2><p class="big" style="margin-top:24px">All of this also lives in my studio: the films on the big screen, the machines in their niches, the agents on the board, and me at the desk.</p><div class="btns"><a class="btn" href="/">Enter the studio</a></div></div>
</section>
${post}
</main>`;
page({ path: 'work/index.html', title: 'All the work: Karan Kothari', desc: 'Karan Kothari makes films for brands, builds worlds in code and puts AI agents to work. A sheet of stamps you can tear apart, and the work behind each one.', body: home, home: true });

// ---------- the world ----------
const card = post.slice(post.indexOf('<form'), post.indexOf('</form>') + 7).replace('<form class="card"', `<form class="card" data-stamps="${esc(JSON.stringify(STAMPS.map(([a, b]) => [a, b])))}"`);
writeFileSync(join(root, 'world/index.html'), `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, maximum-scale=1">
<title>Karan Kothari: films, worlds and AI agents</title>
<meta name="description" content="Walk through a world of Karan Kothari's work: sixteen stamps on a desk, each with a film, a machine, a game or an AI agent standing on it.">
<meta property="og:title" content="Karan Kothari: films, worlds and AI agents">
<meta property="og:description" content="Sixteen stamps on a desk. Walk, ride or take the tram between them.">
<meta property="og:type" content="website">
<meta property="og:image" content="https://karankothari.com/site/img/og.jpg">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#F6AE1C">
<link rel="icon" href="${ICON}">
<link rel="preload" href="/site/fonts/anek-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/world/models/karan.glb" as="fetch" crossorigin>
<link rel="modulepreload" href="/world/dist/world-0.js">
<link rel="stylesheet" href="${ver('site/site.css')}">
<link rel="stylesheet" href="${ver('world/world.css')}">
</head>
<body class="world">
<!-- Generated by tools/site.mjs, then pointed at the built script by tools/build.mjs. -->
<canvas id="gl" tabindex="0" role="application" aria-label="A 3D world you walk through as Karan. Use W A S D or the arrow keys to walk, E to open what is in front of you. Every piece is also listed under Everything."></canvas>
<main id="load">
  <h1>Karan Kothari</h1>
  <p class="big">I make films for brands, build worlds in code, and put AI agents to work. Sixteen stamps, and I live on them. Come for a walk.</p>
  <div class="bar" role="progressbar" aria-label="Loading"><i></i></div>
  <nav class="flatnav" aria-label="Read it as pages"><a href="/work/">All the work on one page</a><a href="/production/">Films</a><a href="/design/">Design &amp; 3D</a><a href="/ai/">AI agents</a></nav>
  <noscript><p>The world needs JavaScript. Everything in it is also on <a href="/work/">one page</a>.</p></noscript>
</main>
<div id="hud">
  <header><a class="me" href="/">Back to the studio</a><nav aria-label="Main"><button data-go="films">Films</button><button data-go="agents">AI agents</button><button data-open="index">Everything</button><button data-go="post">Write to me</button></nav></header>
  <p id="where" aria-live="polite"></p>
  <button id="prompt" type="button"><kbd>E</kbd><b></b><span></span></button>
  <div id="kuru" role="status"><p></p></div>
  <button id="mini" type="button" aria-label="See the whole sheet"><span class="wrap"><span class="g"></span><i class="dot"></i></span><em id="tally"></em></button>
  <p id="maphint" hidden>Pick a stamp</p>
  <p id="hint"><span class="k">Walk with <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or click the ground. <kbd>Shift</kbd> to run.</span><span class="t">Drag anywhere to walk, or tap a spot.</span></p>
  <div class="low"><button id="snd" type="button" aria-pressed="true">Sound on</button><button id="help" type="button">How to move</button></div>
  <button id="jump" type="button">Jump</button><div id="stick" aria-hidden="true"><i></i></div>
</div>
<aside id="panel" aria-label="Details" inert><button class="x" type="button">Close</button><div class="body"></div>
<div id="post-panel" hidden><h2>Write to me</h2><p class="big">A film, a design, an agent, or something that needs all three.</p>${card}<div class="reach">${CONTACT.links.map(([a, b, h]) => `<a href="${esc(h)}"${h.startsWith('mailto') ? '' : ' target="_blank" rel="noopener"'}>${esc(b === 'Email' || b === 'Calendly' ? a : b)}</a>`).join('')}</div></div></aside>
<div id="nogl"><p>This browser can't draw the world, but nothing is hidden in it.</p><a class="btn" href="/work/">See all the work on one page</a></div>
${player}
<script type="module" src="${ver('site/js/site.js')}"></script>
<!-- boot:start -->
<!-- boot:end -->
</body>
</html>
`); console.log('world/index.html (run tools/build.mjs next)');

// ---------- the studio: the home page ----------
writeFileSync(join(root, 'index.html'), `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Karan Kothari: films, design and AI agents</title>
<meta name="description" content="Step into Karan Kothari's studio: films for brands, 3D machines and worlds, and AI agents that run every day.">
<meta property="og:title" content="Karan Kothari: films, design and AI agents">
<meta property="og:description" content="Films for brands, 3D machines and worlds, and AI agents that run every day. Step into the studio.">
<meta property="og:type" content="website">
<meta property="og:image" content="https://karankothari.com/site/img/og.jpg">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#F6AE1C">
<link rel="icon" href="${ICON}">
<link rel="preload" href="/site/fonts/anek-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/studio/studio.glb?v=${VER}" as="fetch" crossorigin>
<link rel="modulepreload" href="/studio/dist/studio-0.js">
<link rel="stylesheet" href="${ver('site/site.css')}">
<link rel="stylesheet" href="${ver('studio/studio.css')}">
</head>
<body class="studio">
<!-- Generated by tools/site.mjs, then pointed at the built script by tools/build.mjs. -->
<canvas id="gl" tabindex="-1" aria-label="A 3D view of the studio. Everything in it can also be reached from the menu and the card."></canvas>
<header id="top"><button class="me" data-go="home">Karan Kothari</button><nav id="nav" aria-label="Main"><button data-go="films">Films</button><button data-go="design">Design<span> &amp; 3D</span></button><button data-go="agents">AI agents</button><button data-go="about">About</button><button class="k" data-go="contact">Write to me</button></nav></header>
<main id="card" aria-live="polite"><div class="in"></div>
<div id="mail" hidden><h2>Write to me</h2><p class="say">A film, a design, an agent, or something that needs all three.</p>${card}<div class="reach">${CONTACT.links.map(([a, b, h]) => `<a href="${esc(h)}"${h.startsWith('mailto') ? '' : ' target="_blank" rel="noopener"'}>${esc(b === 'Email' || b === 'Calendly' ? a : b)}</a>`).join('')}</div></div></main>
<div id="low"><button id="snd" type="button" aria-pressed="false">Sound off</button><button id="next" type="button" data-go="films"><span>Next:</span><b>Films</b></button></div>
<div id="tip" aria-hidden="true"></div><i id="ring"></i>
<div id="load"><h1>Karan Kothari</h1><p>I make films for brands, design in 3D, and build AI agents that run every day.</p><div role="progressbar" aria-label="Opening the studio"><i></i></div><a href="/work/">See all the work on one page</a></div>
${player}
<script type="module" src="${ver('site/js/site.js')}"></script>
<!-- boot:start -->
<!-- boot:end -->
</body>
</html>
`); console.log('index.html (run tools/build.mjs next)');

// ---------- films ----------
const reels = ['v-edits', 'v-ugc', 'v-fun', 'v-avatars', 'v-fashion', 'v-brand'];
page({ path: 'production/index.html', cur: '/production/', g: '#D7301F', tc: '#FFF4DF', title: 'Films by Karan Kothari', desc: 'Brand films, AI UGC ads, AI avatars, podcasts and short-form video by Karan Kothari, from raw concept to final cut.', body: `<main id="main">
<section class="work lead reel" style="margin:0;--g:#D7301F;--c:#FFF4DF;--btn:#FFF4DF;--btn-c:#7d160c"><h1>Films, start to finish</h1><p class="big">${esc(I['v-reel'].tagline)} Story first, built to stop the scroll.</p><div class="btns"><a class="btn" href="https://calendly.com/karan-kathori" target="_blank" rel="noopener">Book a free call</a><a class="btn alt" href="/#post">Write to me</a></div>
<div class="nums" style="margin-bottom:0">${[['100+', 'projects delivered'], ['40+', 'happy clients'], ['4.5/5', 'average rating'], ['5+', 'years creating']].map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('')}</div>
<h3 id="v-reel">Long-form, sizzles and intros</h3>${strip(I['v-reel'].videos)}
${reels.map((k, i) => `<h3 id="${k}">${esc(I[k].title)}<small>${esc(I[k].tagline)}</small></h3>${strip(I[k].videos, i)}`).join('')}</section>
<section class="work" ${ground('#FFFDF7', '#1A1024')}><h2 class="mid">What I do</h2><div class="cols">${[['Short-form video', 'Scroll-stopping content for Reels, TikTok and Shorts. Hook-first structure, punchy edits, platform-native delivery.'], ['AI-powered video', 'Generative video production: cinematic output at a fraction of traditional production cost.'], ['AI avatars', 'A lifelike digital twin that speaks for your brand and scales content without you on camera.'], ['Post-production', 'Colour grading, sound design, motion graphics, subtitles and final delivery for every platform.'], ['Podcast editing', 'Multicam edits, clean dialogue, show intros and outros, plus clips and sizzle reels.'], ['Content strategy', 'Scripts, hooks and a publishing cadence that grows an audience and turns viewers into clients.']].map(([a, b]) => `<div><h3>${a}</h3><p>${b}</p></div>`).join('')}</div>${quotes()}</section>
<section class="work" ${ground('#F6AE1C', '#1A1024')}><h2 class="mid">How it goes</h2><div class="cols" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr))">${[['1. We talk', 'Goals, audience and vision. I learn your brand before a single frame is planned.'], ['2. I write', 'Hooks and scripts, with a content calendar and a strategy for each platform.'], ['3. I make it', 'Avatar-based, cinematic or a precision edit, whichever the story needs.'], ['4. We refine', 'Finals for every platform. Revisions are part of the process, not a paywall.']].map(([a, b]) => `<div><h3>${a}</h3><p>${b}</p></div>`).join('')}</div>
<h2 class="mid" style="margin-top:clamp(60px,8vw,120px)">Questions people ask</h2><div class="faq">${[['How long does it take to deliver a video?', "It depends on the scope, but typically 5 to 7 days per batch. For a rush project, reach out and we'll make it happen."], ['Do you handle scripting too?', 'Yes, scripting is included. I write hook-first scripts designed to hold attention in the first three seconds and keep people watching to the end.'], ['What is an AI avatar, and do I need one?', 'A digital version of you that presents without you going on camera. It suits scaling output, consistency and multilingual content. It is not essential, but it helps growth.'], ['How many revisions are included?', "I don't stop until you're happy with every frame."], ['Can I start with a single project?', "Absolutely. A discovery call is always free, and we'll work out what makes sense for where you are."], ['Which platforms do you optimise for?', 'Instagram Reels, TikTok, YouTube Shorts, LinkedIn and full-length YouTube, each correctly formatted and sized.']].map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div><div class="btns"><a class="btn" href="/#post">Write to me</a></div></section></main>` });

// ---------- design & 3D ----------
const D = { 'd-virat': ['#1B1140', '#FFF1C9', '#FFD66B', '#1B1140'], 'd-karasu': ['#4B525C', '#F7F2E4', '#F7F2E4', '#1f2329'], 'd-minna': ['#EBD5A4', '#1f1b18', '#D7422A', '#fff'], 'd-kabe': ['#141312', '#EFE7D6', '#E23B2E', '#EFE7D6'], 'd-dakiya': ['#7CC4BE', '#14272c', '#14272c', '#fff'], 'd-vanraj': ['#24331a', '#FFEBC2', '#F6AE1C', '#17210f'], 'd-scrambler': ['#CDCECD', '#17211f', '#17211f', '#fff'], 'd-gauntlet': ['#08080A', '#F3F1EA', '#D7301F', '#fff'], 'd-flintlock': ['#FFFFFF', '#3A1D12', '#3A1D12', '#fff'], 'd-island': ['#1F6B4A', '#FFF4DF', '#FFF4DF', '#143d2b'], 'd-mjc': ['#1F6B4A', '#FFF4DF', '#FFF4DF', '#143d2b'], 'd-star': ['#1F6B4A', '#FFF4DF', '#FFF4DF', '#143d2b'], 'd-clone': ['#1F6B4A', '#FFF4DF', '#FFF4DF', '#143d2b'] };
page({ path: 'design/index.html', cur: '/design/', title: 'Design and 3D by Karan Kothari', desc: 'Films in one HTML file, a game about a postman, a Japanese study line, a desktop of stamps, and machines generated from Python.', body: `<main id="main"><section class="work lead" ${ground('#F6AE1C', '#1A1024')}><h1>Worlds, machines and screens</h1><p class="big">Machines modelled in Python, films that play from one HTML file, a town the size of a planet, and interfaces people use. Spin the models, play the game, open the apps.</p></section>
${Object.keys(D).map((k) => { const it = I[k], pic = k === 'd-kabe' ? '<div class="btns"><a class="btn" href="/#d-kabe">See the clock running</a></div>' : it.media?.length === 1 ? `<img src="${it.media[0]}" alt="${esc(it.title)}" loading="lazy" style="border-radius:4px;margin-top:36px;width:100%">` : ''; return `<section class="work item" id="${k}" ${ground(...D[k])}><p class="meta">${esc(it.kind.replace(' · ', ', '))}. ${esc(it.status.replace(' · ', ', '))}.</p><h2>${esc(it.title)}</h2><div class="two"><div><p class="big">${esc(it.tagline || it.body)}</p>${it.tagline && it.body ? `<p style="margin-top:18px">${esc(it.body)}</p>` : ''}${btns(it)}${it.credit ? `<p class="credit">${esc(it.credit)}</p>` : ''}${it.note ? `<p class="credit">${esc(it.note)}</p>` : ''}</div><div>${it.specs ? facts(it.specs) : it.tags ? `<p class="tags">${it.tags.map(esc).join(', ')}</p>` : ''}</div></div>${pics(it)}${pic}</section>`; }).join('\n')}</main>` });

// ---------- agents ----------
page({ path: 'ai/index.html', cur: '/ai/', g: '#2447D8', tc: '#FFFDF7', title: 'AI agents by Karan Kothari', desc: 'Fifteen agents, platforms and automations that people use: a multi-agent harness, a sales call coach, a browser agent, a claim checker and more.', body: `<main id="main"><section class="work lead" ${ground('#2447D8', '#FFFDF7', '#F6AE1C', '#1A1024')}><h1>Agents, platforms, automations</h1><p class="big">I'm not a traditional developer. I build with AI harnesses like Claude and Codex, and ship real systems without writing code the old way.</p><div class="btns"><a class="btn" href="/#post">Describe yours</a><a class="btn alt" href="https://calendly.com/karan-kathori" target="_blank" rel="noopener">Book a call</a></div></section>
<section class="work" ${ground('#FFFDF7', '#1A1024')}><h2 class="mid">The main bench</h2>${ledger(byZone('ai').filter((i) => i.n !== 'Shelf'), true)}<h2 class="mid" style="margin-top:clamp(60px,8vw,120px)">On the shelf</h2>${ledger(byZone('ai').filter((i) => i.n === 'Shelf'), true)}</section></main>` });

// ---------- small pages ----------
const small = (path, title, h, p, b, g) => page({ path, title, desc: p, g, body: `<main id="main" class="plain" style="--g:${g};background:${g}"><h1 class="mid" style="font-size:clamp(60px,12vw,200px);max-width:9ch">${h}</h1><p class="big" style="margin-top:28px">${p}</p><div class="btns">${b}</div></main>` });
small('writings/index.html', 'Writing by Karan Kothari', 'Nothing posted yet', 'This will be a personal journal, kept in public. Check back soon.', '<a class="btn" href="/">See the work</a>', '#F6AE1C');
small('thanks/index.html', 'Your card is in the post', 'It is in the post', "Your message arrived. I'll write back soon.", '<a class="btn" href="/">Back to the studio</a>', '#F6AE1C');
small('404.html', 'No such address', 'Return to sender', 'There is nothing at this address.', '<a class="btn" href="/">Back to the studio</a><a class="btn alt" href="/work/">All the work on one page</a>', '#F6AE1C');

// Draws the stamp artwork: site/stamps/<id>.webp (transparent, perforated) from one HTML page.
//   node serve.js 4329 &   then   node tools/stamps.mjs      (needs Playwright with Chromium)
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { clockSVG } from '../site/js/clock.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.BASE || 'http://localhost:4329', out = new URL('../site/stamps/', import.meta.url).pathname;

const M = '/design/media/', W = 368, H = 460, PITCH = 23, R = 7.4;
const img = (src, pos = '50% 50%', size = 'cover') => `<div class="im" style="background:url(${src}) ${pos}/${size} no-repeat"></div>`;
const svg = (body) => `<svg class="im" viewBox="0 0 320 412" preserveAspectRatio="xMidYMid slice">${body}</svg>`;
// id, ground, ink, value, unit, name, native title, art
export const STAMPS = [
  ['film', '#D7301F', '#FFF4DF', '100', '+', 'Films', '', svg(`<g transform="rotate(-14 160 200)"><rect x="70" y="-60" width="180" height="540" fill="#1A1024"/>${[...Array(13)].map((_, i) => `<rect x="80" y="${-50 + i * 42}" width="16" height="22" rx="4" fill="#D7301F"/><rect x="224" y="${-50 + i * 42}" width="16" height="22" rx="4" fill="#D7301F"/>`).join('')}<rect x="106" y="-28" width="108" height="122" fill="#F6AE1C"/><rect x="106" y="106" width="108" height="122" fill="#FFF4DF"/><rect x="106" y="240" width="108" height="122" fill="#F07A6A"/><path d="M138 132v70l52-35z" fill="#D7301F"/></g>`)],
  ['scrambler', '#C9CBC9', '#14312F', '50', '°', 'Scrambler', '', img(M + 'sc-hero.jpg', '58% 60%', 'auto 118%')],
  ['karasu', '#4B525C', '#F3F1EA', '700', '', 'KarasuCam', '烏', img('/site/img/karasu-still.webp', '50% 50%')],
  ['avatars', '#F07A6A', '#2A0F1E', '2', 'x', 'AI Avatars', '', svg(`<defs><path id="av" d="M160 78c46 0 70 34 70 82 0 36-16 66-38 80v26c60 10 100 44 108 150H20c8-106 48-140 108-150v-26c-22-14-38-44-38-80 0-48 24-82 70-82z"/></defs><use href="#av" x="62" y="-14" fill="#FFF4DF"/><use href="#av" x="-30" y="22" fill="#2A0F1E"/><g fill="#F07A6A"><rect x="92" y="170" width="18" height="26" rx="9"/><rect x="146" y="170" width="18" height="26" rx="9"/></g><path d="M106 226q22 18 44 0" fill="none" stroke="#F07A6A" stroke-width="8" stroke-linecap="round"/><g fill="none" stroke="#2A0F1E" stroke-width="6" stroke-linecap="round"><path d="M256 146v16M256 206q14-2 20-12"/></g>`)],
  ['virat', '#2A1C5E', '#FFE9A8', '84', 's', 'Virat Roop', 'विराट रूप', img('/site/img/virat.webp', '50% 42%', 'auto 112%')],
  ['dakiya', '#7CC4BE', '#1C2B33', '5', '', 'Dakiya', 'डाकिया', img(M + 'dk-post-office.jpg', '47% 50%')],
  ['kabe', '#E23B2E', '#EFE7D6', '6', '', 'KABE', '壁', `<div class="im" style="background:#E23B2E;display:grid;place-items:center;font-family:Anek">${clockSVG()}</div>`],
  ['vanraj', '#3A5230', '#FFE9A8', '72', 's', 'Vanraj', 'वनराज', img(M + 'vr-face.jpg', '56% 50%')],
  ['minna', '#EFDDB4', '#1f1b18', 'N1', '', 'Minna Line', 'みんなの線', `<div class="im" style="background:#e9d6ab">${'<div style="position:absolute;inset:0;background:url(/site/minna/line-spring.svg) 62% 0/auto 330px no-repeat"></div>'}<div style="position:absolute;inset:auto 0 0;height:98px;background:#a6b866;border-top:3px solid #1f1b18"></div><img src="/site/minna/mochi.svg" style="position:absolute;width:236px;left:38px;bottom:26px"></div>`],
  ['gauntlet', '#0B0B0D', '#F3F1EA', '49', '', 'Web-Shooter', '', img(M + 'ws-01_hero.jpg', '52% 50%', 'auto 100%')],
  ['harness', '#2447D8', '#F3F1EA', '6', '', 'AI Harness', '', svg(`<g transform="translate(160 206)"><g stroke="#F3F1EA" fill="none" stroke-width="7">${[...Array(6)].map((_, i) => `<path d="M0 0L${120 * Math.sin(i * Math.PI / 3)} ${-120 * Math.cos(i * Math.PI / 3)}"/>`).join('')}</g>${[...Array(6)].map((_, i) => `<circle cx="${120 * Math.sin(i * Math.PI / 3)}" cy="${-120 * Math.cos(i * Math.PI / 3)}" r="${i % 2 ? 26 : 34}" fill="${['#F6AE1C', '#F07A6A', '#F3F1EA'][i % 3]}"/>`).join('')}<circle r="62" fill="#F3F1EA"/><g stroke="#2447D8" stroke-width="9" stroke-linecap="round"><path d="M-32 -8v16M-16 -24v48M0 -36v72M16 -20v40M32 -9v18"/></g></g>`)],
  ['flintlock', '#F4F3F1', '#3A1D12', '40', '', 'Flintlock', '', img(M + 'fl-exploded.jpg', '46% 50%', 'auto 100%')],
  ['coach', '#1F6B4A', '#FFF4DF', '10', '', 'Call Coach', '', svg(`<g transform="translate(160 208) rotate(-38)"><path d="M-128 -34c0-22 18-34 40-34h22c16 0 22 12 22 28v14h88v-14c0-16 6-28 22-28h22c22 0 40 12 40 34v30c0 40-32 62-72 62H-56c-40 0-72-22-72-62z" fill="#FFF4DF"/></g><g fill="none" stroke="#F6AE1C" stroke-width="9" stroke-linecap="round"><path d="M214 92q42 18 48 62M226 56q66 26 74 96"/></g>`)],
  ['room', '#6B3A22', '#FFE9A8', '27', '', 'The Room', '', img('/room/poster-wide.jpg', '66% 60%', 'auto 135%')],
  ['claims', '#FFD84A', '#1A1024', '?', '', 'Claim Checker', '', svg(`<g transform="translate(150 196)"><path d="M58 62L132 140" stroke="#1A1024" stroke-width="34" stroke-linecap="round"/><circle r="94" fill="#F3F1EA" stroke="#1A1024" stroke-width="18"/><g transform="rotate(-32)"><rect x="-62" y="-27" width="124" height="54" rx="27" fill="#D7301F"/><path d="M0 -27h35a27 27 0 0 1 0 54h-35z" fill="#1A1024"/></g></g>`)],
  ['kuru', '#6A45C9', '#FFF4DF', '来', '', 'Kuru', '', svg(`<g transform="translate(160 214)"><ellipse cy="140" rx="70" ry="9" fill="#1A1024" opacity=".35"/><rect x="-126" y="-26" width="34" height="66" rx="17" fill="#C8FF47"/><rect x="92" y="-26" width="34" height="66" rx="17" fill="#C8FF47"/><rect x="-108" y="-92" width="216" height="186" rx="58" fill="#F3F1EA"/><rect x="-82" y="-62" width="164" height="118" rx="34" fill="#1A1024"/><g fill="#C8FF47"><rect x="-46" y="-26" width="24" height="38" rx="12"/><rect x="22" y="-26" width="24" height="38" rx="12"/></g><path d="M-14 26q14 14 28 0" fill="none" stroke="#C8FF47" stroke-width="6" stroke-linecap="round"/><path d="M-40 104h80l-14 24h-52z" fill="#F3F1EA"/></g>`)],
];
const holes = []; for (let i = 0; i < W / PITCH; i++) { const x = (i + 0.5) * PITCH; holes.push([x, 0], [x, H]); } for (let i = 0; i < H / PITCH; i++) { const y = (i + 0.5) * PITCH; holes.push([0, y], [W, y]); }
const mask = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><mask id="m"><rect width="${W}" height="${H}" fill="#fff"/>${holes.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${R}"/>`).join('')}</mask><rect width="${W}" height="${H}" mask="url(#m)"/></svg>`)}`;
const html = `<!doctype html><base href="${base}/"><style>
@font-face{font-family:Anek;src:url(/site/fonts/anek-latin.woff2);font-weight:100 800;font-stretch:75% 125%}@font-face{font-family:Deva;src:url(/site/fonts/anek-deva-subset.woff2)}@font-face{font-family:Dela;src:url(/site/fonts/dela-subset.woff2)}
*{font-synthesis:none}body{margin:0;background:transparent;display:grid;grid-template-columns:repeat(4,${W}px);gap:20px}
.s{width:${W}px;height:${H}px;background:#FFFDF7;-webkit-mask:url("${mask}");position:relative;font-family:Anek,Deva,Dela}
.p{position:absolute;inset:22px;background:var(--g);color:var(--c);display:grid;grid-template-rows:1fr 58px;overflow:hidden}
.a{position:relative;overflow:hidden}.im{position:absolute;inset:0;width:100%;height:100%}.im .tokei{width:296px}
.v{position:absolute;left:12px;top:10px;font-weight:800;font-stretch:78%;font-size:66px;line-height:.9;letter-spacing:-.02em}.v small{font-size:.5em;vertical-align:.42em;font-weight:700}
.v.tag{background:var(--g);left:0;top:0;padding:8px 12px 2px 12px}
.j{position:absolute;right:12px;top:12px;font-size:27px;line-height:1.05;font-family:Dela,Deva;font-weight:400;background:var(--g);padding:4px 7px 2px}
.b{display:flex;align-items:center;padding:4px 14px 0;font-weight:750;font-stretch:112%;font-size:27px;letter-spacing:-.01em;background:var(--g);white-space:nowrap}
</style>${STAMPS.map(([id, g, c, v, u, n, j, art]) => `<div class="s" id="${id}" style="--g:${g};--c:${c}"><div class="p"><div class="a">${art}<div class="v tag"${v === '来' ? ' style="font-family:Dela;font-weight:400;font-size:54px"' : ''}>${v}${u ? `<small>${u}</small>` : ''}</div>${j && j !== '来' ? `<div class="j">${j}</div>` : ''}</div><div class="b">${n}</div></div></div>`).join('')}`;
if (process.argv[1].endsWith('stamps.mjs')) {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  await p.goto(base + '/thanks/'); await p.setContent(html, { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(600);
  const c = await b.newPage();
  for (const [id] of STAMPS) {
    const png = await p.locator('#' + id).screenshot({ omitBackground: true });
    const url = await c.evaluate(async (d) => { const i = new Image(); i.src = d; await i.decode(); const k = document.createElement('canvas'); k.width = i.width; k.height = i.height; k.getContext('2d').drawImage(i, 0, 0); return k.toDataURL('image/webp', 0.86); }, 'data:image/png;base64,' + png.toString('base64'));
    writeFileSync(out + id + '.webp', Buffer.from(url.split(',')[1], 'base64'));
  }
  await p.screenshot({ path: process.env.SHEET || '/dev/null', type: 'png', fullPage: true }).catch(() => {});
  await b.close(); console.log(STAMPS.length + ' stamps');
}

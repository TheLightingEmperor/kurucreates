// clock.js: KABE's TOKEI clock face, redrawn for the browser from the app's own geometry.
// Dial space is 360 x 360, centred on 0,0. Every wheel turns in its true ratio:
//   barrel 36t (6 h/rev) > centre 30t (1 h) > third 32t (8 min) > fourth 24t (60 s) > escape 15t (15 s)
const PI = Math.PI, TAU = PI * 2;
const pt = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
const n2 = (v) => Math.round(v * 100) / 100;
const P = (p) => `${n2(p[0])} ${n2(p[1])}`;
const ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const polar = (r, deg) => [r * Math.sin(deg * PI / 180), -r * Math.cos(deg * PI / 180)];
const circle = (r, c = [0, 0]) => `M${n2(c[0] - r)} ${n2(c[1])}a${n2(r)} ${n2(r)} 0 1 0 ${n2(2 * r)} 0a${n2(r)} ${n2(r)} 0 1 0 ${n2(-2 * r)} 0z`;

const G = { barrelN: 36, cPin: 6, centreN: 30, tPin: 4, thirdN: 32, fPin: 4, fourthN: 24, ePin: 6, escapeN: 15, mB: 52.8 * 2 / 36, mC: 3.3, mT: 2.7, mF: 64 / 24, rE: 23, rBal: 38 };
G.rB = G.mB * G.barrelN / 2; G.rC = G.mC * G.centreN / 2; G.rT = G.mT * G.thirdN / 2; G.rF = G.mF * G.fourthN / 2;
const O = [0, 0], fourth = [0, 78], balance = [-86, 4], barrel = polar(G.rB + G.mB * G.cPin / 2, 10);
const third = (() => { const a = G.rC + G.mC * G.tPin / 2, b = G.rT + G.mT * G.fPin / 2, d = 78, al = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(a * a - al * al); return [h, al]; })();
const escape = (() => { const d = G.rF + G.mF * G.ePin / 2; return [fourth[0] - 0.9 * d, fourth[1] - 0.436 * d]; })();
const pallet = (() => { const l = Math.hypot(balance[0] - escape[0], balance[1] - escape[1]), k = G.rE * 1.4 / l; return [escape[0] + (balance[0] - escape[0]) * k, escape[1] + (balance[1] - escape[1]) * k]; })();

function gear(n, r, m, phase = 0, pin = false) {
  const st = TAU / n, ra = r + (pin ? 0.85 : 1) * m, rf = r - 1.2 * m, tip = pin ? 0.16 : 0.11, root = pin ? 0.25 : 0.29; let d = '';
  for (let i = 0; i < n; i++) {
    const a = phase + i * st;
    d += `${i ? 'L' : 'M'}${P(pt(rf, a - root * st))}Q${P(pt(r + 0.15 * m, a - (root - 0.02) * st))} ${P(pt(ra, a - tip * st))}`;
    d += pin ? `Q${P(pt(ra + 0.5 * m, a))} ${P(pt(ra, a + tip * st))}` : `L${P(pt(ra, a + tip * st))}`;
    d += `Q${P(pt(r + 0.15 * m, a + (root - 0.02) * st))} ${P(pt(rf, a + root * st))}A${n2(rf)} ${n2(rf)} 0 0 1 ${P(pt(rf, a + (1 - root) * st))}`;
  }
  return d + 'z';
}
function windows(k, rim, hub, spoke, curve = 0) {
  const st = TAU / k, dR = spoke / 2 / rim, dH = spoke / 2 / hub, mid = (hub + rim) / 2; let d = '';
  for (let i = 0; i < k; i++) {
    const a0 = i * st, a1 = a0 + st;
    d += `M${P(pt(hub, a0 + dH))}Q${P(pt(mid, a0 + dR * 1.2 + curve * 0.25))} ${P(pt(rim, a0 + dR + curve))}A${rim} ${rim} 0 0 1 ${P(pt(rim, a1 - dR + curve))}Q${P(pt(mid, a1 - dR * 1.2 + curve * 0.25))} ${P(pt(hub, a1 - dH))}A${hub} ${hub} 0 0 0 ${P(pt(hub, a0 + dH))}z`;
  }
  return d;
}
function escWheel(n, r) {
  const st = TAU / n, rf = r * 0.72; let d = '';
  for (let i = 0; i < n; i++) { const a = -i * st; d += `${i ? 'L' : 'M'}${P(pt(rf, a))}Q${P(pt(r * 0.9, a - 0.05 * st))} ${P(pt(r, a - 0.34 * st))}L${P(pt(r * 0.98, a - 0.52 * st))}Q${P(pt(r * 0.78, a - 0.62 * st))} ${P(pt(rf, a - st))}`; }
  return d + 'z';
}
const spiral = (r0, r1, turns) => { const s = turns * 24 | 0; let d = ''; for (let i = 0; i <= s; i++) { const f = i / s; d += (i ? 'L' : 'M') + P(pt(r0 + (r1 - r0) * f, f * turns * TAU)); } return d; };

const wheel = (n, r, m, spokes, curve, rimW, hub, phase, pn, pm, pp) => {
  const rim = n2(r - 1.2 * m - rimW), body = gear(n, r, m, phase) + windows(spokes, rim, hub, Math.max(3.2, r * 0.11), curve);
  return `<path d="${body}" fill="var(--k)" fill-rule="evenodd" stroke="var(--p)" stroke-width="2"/>` + (pn ? `<path d="${gear(pn, pm * pn / 2, pm, pp, true)}" fill="var(--p)"/><path d="${circle(pm * pn / 2 * 0.36)}" fill="none" stroke="var(--k)" stroke-width="1.4"/>` : '');
};
const at = (id, c, inner) => `<g transform="translate(${P(c)})"><g data-w="${id}">${inner}</g></g>`;
const hand = (L, tail, w, wide) => `<path d="M0 ${tail}L${-w * 0.2} ${tail * 0.6}L${-w * 0.16} 0L${-w / 2} ${-L * wide}L0 ${-L}L${w / 2} ${-L * wide}L${w * 0.16} 0L${w * 0.2} ${tail * 0.6}z" fill="var(--i)" stroke="var(--p)" stroke-width="2.4" stroke-linejoin="round"/>`;

export function clockSVG(cls = '') {
  const drum = G.rB - 1.2 * G.mB - 3.5, mid = 151, wn = 128; let ring = '', track = '', nums = '';
  for (let i = 0; i < 60; i++) {
    if (i % 5) ring += `<path d="M0 -166.500v5" stroke="var(--k)" stroke-width="1.6" transform="rotate(${i * 6})"/>`;
    track += `<path d="M0 ${-wn}v${i % 5 ? 5 : 9}" stroke="var(--p)" stroke-width="${i % 5 ? 1.6 : 3}" transform="rotate(${i * 6})"/>`;
  }
  for (let h = 1; h <= 12; h++) { const [x, y] = polar(mid, h * 30); nums += `<text x="${n2(x)}" y="${n2(y)}" dy=".36em" text-anchor="middle" font-size="${h % 3 ? 20 : 27}" font-weight="800" style="font-stretch:120%" fill="var(--k)">${h}</text>`; }
  const toBal = ang(pallet, balance), toEsc = toBal + PI, len = Math.hypot(balance[0] - pallet[0], balance[1] - pallet[1]) - 5, arm = G.rE * 1.18;
  const stones = [toEsc - 0.62, toEsc + 0.62].map((a) => { const b = pt(arm, a), t = ang(b, pt(G.rE * 1.4, toEsc)); return `M${P(b)}L${P([b[0] + 6 * Math.cos(t), b[1] + 6 * Math.sin(t)])}`; }).join('');
  const plates = [[third, [114, 22]], [barrel, [92, -82]], [balance, [-96, -76]]].map(([a, f]) => { const d = Math.hypot(f[0] - a[0], f[1] - a[1]), e = [a[0] + (f[0] - a[0]) / d * 24, a[1] + (f[1] - a[1]) / d * 24]; return `<path d="M${P(a)}L${P(e)}" stroke="var(--k)" stroke-width="25"/><path d="M${P(a)}L${P(e)}" stroke="var(--p)" stroke-width="20"/><circle cx="${n2(e[0])}" cy="${n2(e[1])}" r="5" fill="none" stroke="var(--k)" stroke-width="1.8"/>`; }).join('');
  const jewels = [third, escape, balance, pallet, barrel].map((c) => `<g transform="translate(${P(c)})"><circle r="6.500" fill="var(--p)"/><circle r="4" fill="var(--k)"/><circle r="2.500" fill="var(--m)"/></g>`).join('');
  return `<svg class="tokei ${cls}" viewBox="-180 -180 360 360" style="--k:#E23B2E;--p:#EFE7D6;--m:#F2B22E;--i:#151413" role="img" aria-label="A working mechanical clock">
  <clipPath id="tk-w"><circle r="${wn}"/></clipPath><circle r="180" fill="var(--k)"/>
  <g clip-path="url(#tk-w)">
  ${at('barrel', barrel, `<path d="${gear(36, G.rB, G.mB, ang(barrel, O))}" fill="var(--k)" stroke="var(--p)" stroke-width="2"/><path d="${circle(drum)}" fill="var(--p)"/><path d="${circle(drum - 4)}${circle(9)}" fill="none" stroke="var(--k)" stroke-width="1.4"/>`)}
  ${at('centre', O, wheel(30, G.rC, G.mC, 5, 0.38, 5, 11, ang(O, third), 6, G.mB, ang(O, barrel) + PI / 6))}
  ${at('third', third, wheel(32, G.rT, G.mT, 4, 0.34, 4, 8, ang(third, fourth), 4, G.mC, ang(third, O) + PI / 4))}
  ${at('fourth', fourth, wheel(24, G.rF, G.mF, 4, 0.34, 4, 7, ang(fourth, escape), 4, G.mT, ang(fourth, third) + PI / 4))}
  ${at('escape', escape, `<path d="${escWheel(15, G.rE)}${windows(5, 13.8, 4.5, 2.6)}" fill="var(--p)" fill-rule="evenodd"/>`)}
  ${at('pallet', pallet, `<path d="M0 0L${P(pt(len, toBal))}" stroke="var(--p)" stroke-width="5.500"/><path d="M${P(pt(arm, toEsc - 0.62))}Q${P(pt(-arm * 0.25, toEsc))} ${P(pt(arm, toEsc + 0.62))}" fill="none" stroke="var(--p)" stroke-width="5.500" stroke-linecap="round"/><path d="${stones}" stroke="var(--m)" stroke-width="3.600"/>`)}
  <circle r="${wn}" fill="var(--k)" opacity=".34"/>
  ${at('balance', balance, `<circle r="35.500" fill="var(--k)" stroke="var(--p)" stroke-width="5"/>${[...Array(10)].map((_, i) => `<circle cx="${n2(pt(39.5, i * PI / 5 + PI / 10)[0])}" cy="${n2(pt(39.5, i * PI / 5 + PI / 10)[1])}" r="2.300" fill="var(--p)"/>`).join('')}<path d="${spiral(6.5, 28, 5.5)}" fill="none" stroke="var(--p)" stroke-width="1.6"/><path d="M0 -35V35" stroke="var(--p)" stroke-width="4"/>`)}
  ${plates}${jewels}</g>
  <circle r="176" fill="none" stroke="var(--p)" stroke-width="3"/><circle r="151" fill="none" stroke="var(--p)" stroke-width="34"/>${ring}${nums}${track}
  <g transform="translate(0 78)"><circle r="22" fill="var(--k)" stroke="var(--p)" stroke-width="2.200"/>${[...Array(12)].map((_, i) => `<path d="M0 -19v${i % 3 ? 3.5 : 6}" stroke="var(--p)" stroke-width="${i % 3 ? 1.4 : 2.4}" transform="rotate(${i * 30})"/>`).join('')}<g data-w="sec"><path d="M0 6V-17" stroke="var(--m)" stroke-width="2.600" stroke-linecap="round"/><circle r="3" fill="var(--m)"/></g></g>
  <g data-w="hour">${hand(92, 20, 34, 0.62)}</g><g data-w="min">${hand(126, 26, 21, 0.8)}</g><circle r="12" fill="var(--i)" stroke="var(--p)" stroke-width="2"/><circle r="4" fill="var(--m)"/></svg>`;
}
export function setClock(svg, date) {
  const t = date.getHours() * 3600 + date.getMinutes() * 60 + date.getSeconds(), r = (id, d) => svg.querySelector(`[data-w=${id}]`).setAttribute('transform', `rotate(${n2(d)})`);
  r('barrel', -t / 60); r('centre', t * 0.1); r('third', -t * 0.75); r('fourth', t * 6); r('escape', -t * 24); r('pallet', t % 2 ? -4.5 : 4.5); r('sec', t * 6); r('hour', t / 120); r('min', t / 10);
}

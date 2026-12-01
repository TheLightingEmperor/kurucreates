// cat.js — Billi, the black cat asleep on the couch.
// Her coat is real geometry, not a texture: every furred part is drawn again in a stack of thin shells pushed out
// along the surface, and each shell keeps only the cross-sections of the hairs that reach that height. Seen
// together the shells read as a soft coat with a fuzzy outline, which is what a smooth dark blob can never do.
import * as THREE from 'three';
import { add, group, loft, merge, xf, sphere, cyl, lerp } from './kit.js';

const FUR_VERT_HEAD = /* glsl */`
uniform float furLen, furShells, furDroop;
varying float vFurH; varying vec3 vFurP;
`;
const FUR_VERT_BODY = /* glsl */`
vec3 transformed = vec3(position);
float furH = 0.0;
#ifdef USE_INSTANCING
  furH = (float(gl_InstanceID) + 1.0) / furShells;
#endif
vFurH = furH; vFurP = position;
transformed += normalize(objectNormal) * (furLen * furH) + vec3(0.0, -1.0, 0.0) * (furLen * furH * furH * furDroop);
`;
const FUR_FRAG_HEAD = /* glsl */`
uniform float furDensity; uniform vec3 furRoot, furTip, furRim;
varying float vFurH; varying vec3 vFurP;
float furHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
`;
const FUR_FRAG_COLOR = /* glsl */`
{
  vec3 fq = vFurP * furDensity;
  vec3 fc = floor(fq), ff = fract(fq) - 0.5;
  float fr = furHash(fc);
  if (vFurH > 0.0) {
    float reach = 1.0 - vFurH / (0.5 + 0.5 * fr);          // each hair has its own length and thins to its tip
    float px = max(max(fwidth(fq.x), fwidth(fq.y)), fwidth(fq.z));
    float far = smoothstep(0.45, 1.1, px);                 // too small to resolve hairs: a plain, shorter coat instead of noise
    float keep = mix(step(dot(ff, ff), 0.36 * reach * abs(reach)), step(vFurH, 0.45), far);
    if (keep < 0.5) discard;
  }
  diffuseColor.rgb = mix(furRoot, furTip, vFurH * vFurH) * (0.4 + 1.2 * fr * fr);
}
`;
const FUR_FRAG_RIM = /* glsl */`
{ float furEdge = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0); diffuseColor.rgb += furRim * furEdge * (0.15 + 0.85 * vFurH) * (0.5 + furHash(floor(vFurP * furDensity))); }
`;

function furMaterial({ len, shells, root, tip, rim, density = 620, droop = 0.35 }) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0 });
  m.envMapIntensity = 0.35;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, {
      furLen: { value: len }, furShells: { value: shells }, furDroop: { value: droop }, furDensity: { value: density },
      furRoot: { value: new THREE.Color(root) }, furTip: { value: new THREE.Color(tip) }, furRim: { value: new THREE.Color(rim) },
    });
    sh.vertexShader = sh.vertexShader.replace('void main() {', FUR_VERT_HEAD + 'void main() {').replace('#include <begin_vertex>', FUR_VERT_BODY);
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', FUR_FRAG_HEAD + 'void main() {')
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + FUR_FRAG_COLOR)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + FUR_FRAG_RIM);
  };
  m.customProgramCacheKey = () => 'fur-shells';
  return m;
}

export function buildCat(ctx, parent, place) {
  const { M } = ctx;
  const N = ctx.phone ? 10 : 18;                           // shells per part
  const COAT = { root: 0x020203, tip: 0x282a33, rim: 0x55586a };
  const cat = group(parent, { ...place, name: 'cat' });
  const _id = new THREE.Matrix4();
  // a furred part: the skin itself (casts the shadow), plus its stack of shells
  const furred = (to, geo, len, o = {}) => {
    const skin = add(to, geo, furMaterial({ ...COAT, len, shells: N }), o);
    const mat = furMaterial({ ...COAT, len, shells: N }); mat.userData.noAO = true;
    const coat = new THREE.InstancedMesh(geo, mat, N);
    for (let i = 0; i < N; i++) coat.setMatrixAt(i, _id);
    coat.castShadow = false; coat.receiveShadow = true; coat.raycast = () => {};
    skin.add(coat);
    return skin;
  };
  const ball = (r, p, s = [1, 1, 1], ws = 22, hs = 16) => xf(sphere(r, ws, hs), { p, s });

  // ---- body: curled nose to tail, shoulders by the head, the big round haunch at the far end ----
  const bodyG = group(cat);
  const R = 0.092, A0 = 0.5, A1 = 4.6;
  const V = [0.040, 0.056, 0.064, 0.068, 0.070, 0.072, 0.074, 0.062, 0.030];   // half-height along the spine
  const H = [0.040, 0.052, 0.058, 0.062, 0.064, 0.066, 0.068, 0.058, 0.030];   // half-width
  const arc = V.map((v, i) => { const a = lerp(A0, A1, i / 8); return { p: [Math.cos(a) * R, v - 0.012, Math.sin(a) * R], rx: v, rz: H[i], bz: 1.12 }; });
  const haunch = xf(sphere(0.052, 22, 16), { p: [Math.cos(3.95) * (R + 0.022), 0.046, Math.sin(3.95) * (R + 0.022)], s: [1.0, 0.92, 1.18], r: [0, -3.95, 0] });
  furred(bodyG, merge([loft(arc, { radial: 26, sub: 7, side: [0, 1, 0] }), haunch]), 0.009, { name: 'catBody' });

  // ---- tail: from the rump round the outside, past the paws, tip by the shoulder ----
  const tail = [];
  for (let i = 0; i <= 12; i++) {
    const a = 4.72 + (i / 12) * 2.25, rr = 0.1 + 0.058 * Math.sin(Math.min(1, i / 7) * Math.PI / 2);
    const r = i === 12 ? 0.004 : 0.0165 - i * 0.0006;
    tail.push({ p: [Math.cos(a) * rr, 0.017 + (i < 2 ? (2 - i) * 0.008 : 0), Math.sin(a) * rr], rx: r, rz: r });
  }
  const tailM = furred(cat, loft(tail, { radial: 12, sub: 5, side: [0, 1, 0] }), 0.011);

  // ---- paws: two fore paws under the chin, one hind paw beside them ----
  furred(cat, merge([
    ball(0.016, [0.064, 0.014, -0.078], [1.0, 0.8, 1.7], 14, 10),
    ball(0.016, [0.088, 0.014, -0.07], [1.0, 0.8, 1.7], 14, 10),
    ball(0.017, [0.024, 0.014, -0.106], [1.6, 0.8, 1.0], 14, 10),
  ]), 0.0035);

  // ---- head: resting on the fore paws, turned in toward her tail ----
  const head = group(cat, { p: [0.08, 0.05, -0.024], name: 'catHead' });
  head.rotation.order = 'YXZ'; head.rotation.set(0.3, -2.86, 0.16);
  furred(head, merge([
    ball(0.046, [0, 0, 0], [1.08, 0.9, 1.0], 26, 18),            // skull
    ball(0.024, [-0.027, -0.014, 0.02], [1, 0.85, 0.95], 16, 12), // cheeks
    ball(0.024, [0.027, -0.014, 0.02], [1, 0.85, 0.95], 16, 12),
    ball(0.019, [0, -0.016, 0.038], [1.25, 0.75, 0.9], 16, 12),   // muzzle
    ball(0.036, [0, -0.012, -0.034], [1, 0.95, 1], 16, 12),       // back of the neck, into the shoulders
  ]), 0.005);
  const ears = [];
  for (const sx of [-1, 1]) {
    const e = group(head, { p: [sx * 0.031, 0.029, -0.006], r: [-0.16, sx * 0.3, sx * -0.4] });
    furred(e, xf(new THREE.ConeGeometry(0.025, 0.035, 14, 5, true), { p: [0, 0.0155, 0], s: [1, 1, 0.6] }), 0.0026);
    add(e, xf(new THREE.ConeGeometry(0.012, 0.022, 10, 1, true), { p: [0, 0.012, 0.0088], s: [1, 1, 0.2] }), M.paint(0x1c1315, 0.9), { cast: false });
    e.userData.z = e.rotation.z; ears.push(e);
  }
  add(head, sphere(0.0052, 10, 8), M.paint(0x2e1c20, 0.4), { p: [0, -0.008, 0.06], s: [1.2, 0.8, 0.8], cast: false });   // nose
  const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xb7e83a).multiplyScalar(0.8) });
  const eyes = [];
  for (const sx of [-1, 1]) {
    const e = add(head, sphere(0.0078, 14, 10), eyeMat, { p: [sx * 0.021, 0.006, 0.0445], s: [1, 0.05, 0.6], cast: false }); eyes.push(e);
    add(e, sphere(0.0036, 8, 8), M.black, { p: [0, 0, 0.0062], s: [0.5, 1.75, 0.4], cast: false });   // the slit pupil, seen once she opens them
  }
  // shut eyes: two soft downward arcs, the only feature a sleeping black cat shows
  const lids = [];
  for (const sx of [-1, 1]) lids.push(add(head, new THREE.TorusGeometry(0.0085, 0.0008, 5, 14, 2.2), new THREE.MeshBasicMaterial({ color: 0x3a3833 }), { p: [sx * 0.021, 0.011, 0.047], r: [0.25, sx * 0.35, Math.PI + (Math.PI - 2.2) / 2], cast: false }));
  const wh = [];
  for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) wh.push(xf(cyl(0.00035, 0.00012, 0.062, 3), { p: [sx * 0.054, -0.016 + i * 0.0035, 0.044 - i * 0.002], r: [0, sx * -0.25, Math.PI / 2 + sx * (0.2 - i * 0.13)] }));
  add(head, merge(wh), new THREE.MeshBasicMaterial({ color: 0x8d8a84 }), { cast: false });

  ctx.parts.cat = { g: cat, body: bodyG, head, ears, eyes, tail: tailM, awake: 0, awakeUntil: -1 };
  ctx.hit(cat, { id: 'egg:cat', label: 'The cat', cursor: 'pointer' });
  const base = head.rotation.clone(), y0 = head.position.y;
  ctx.tick((t, dt) => {
    const C = ctx.parts.cat;
    const want = t < C.awakeUntil ? 1 : 0;
    C.awake += (want - C.awake) * Math.min(1, dt * 5);
    const br = Math.sin(t * 1.6);                                           // slow sleeping breath
    bodyG.scale.set(1 + br * 0.01, 1 + br * 0.03, 1 + br * 0.01);
    head.rotation.x = base.x - C.awake * 0.42; head.rotation.y = base.y + C.awake * 0.4; head.position.y = y0 + C.awake * 0.03 + br * 0.0015;
    const tw = Math.max(0, Math.sin(t * 0.7 + 1) - 0.93) * 14;              // an ear flick now and then
    ears[0].rotation.z = ears[0].userData.z + Math.sin(t * 40) * 0.12 * tw;
    for (const e of eyes) e.visible = C.awake > 0.04;
    for (const l of lids) l.visible = C.awake < 0.3;                        // asleep: shut, and on a black cat that means gone
    for (const e of eyes) e.scale.y = lerp(0.05, 0.85, C.awake) * (((t * 0.31) % 1 > 0.97 && C.awake > 0.5) ? 0.1 : 1);
    tailM.rotation.y = Math.sin(t * 1.1) * 0.025 + Math.max(0, Math.sin(t * 0.45)) * Math.sin(t * 5) * 0.035 * (1 + C.awake * 2);
  });
  return cat;
}

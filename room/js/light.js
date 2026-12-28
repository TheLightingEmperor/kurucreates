// light.js: the room's stored light. tools/room/bake.py ray-traces the room once; this puts the result back on the same meshes.
import * as THREE from 'three';

/** Every mesh of the finished room in build order, and how it is lit. The order is what ties the bake to the room. */
export function meshList(ctx) {
  const out = [];
  ctx.room.traverse((o) => {
    if (!o.isMesh) return; const m = Array.isArray(o.material) ? o.material[0] : o.material;
    let live = false; for (let q = o; q; q = q.parent) if (q.name === 'kuru' || q.name === 'man' || q.name === 'cat') live = true;
    out.push({ o, kind: live ? 'live' : m.isMeshBasicMaterial || m.isShaderMaterial ? 'glow' : m.transparent && !m.alphaTest ? 'glass' : 'bake' });
  });
  return out;
}

const files = (small) => { const x = small ? '-s' : ''; return ['A-warm', 'A-cool', 'B-warm', 'B-cool'].map((n) => `/room/light/${n}${x}.webp`); };
/** Starts every download at once; resolves to null if anything is missing, and the room then keeps its live lights. */
export function fetchLight(ver, small) {
  const q = `?v=${ver}`;
  const bin = fetch('/room/light/room.bin' + q).then((r) => { if (!r.ok) throw new Error('light ' + r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); });
  const tex = files(small).map((u) => new THREE.TextureLoader().loadAsync(u + q));
  return Promise.all([bin, ...tex]).catch((e) => { console.warn(e); return null; });
}
// how much of each layer shows right now: the wall switch, single lamps and the party fade between them
export const mix = { warm: { value: 1 }, cool: { value: 1 }, rW: { value: 4 }, rC: { value: 4 }, tint: { value: new THREE.Vector3(1, 1, 1) } };
const BOX = { min: { value: new THREE.Vector3(-3.6, 0, -3) }, max: { value: new THREE.Vector3(3.6, 2.9, 3) }, pos: { value: new THREE.Vector3(0.2, 1.45, 0.3) } };
let env = null;
/** mode: 'map' (two lightmaps), 'vertex' (two attributes), 'inst' (per copy) or null for what moves and is lit live. */
function wire(m, mode, maps) {
  const old = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    old?.call(m, s, r);
    Object.assign(s.uniforms, { uWarm: mix.warm, uCool: mix.cool, uRW: mix.rW, uRC: mix.rC, uTint: mix.tint, bMin: BOX.min, bMax: BOX.max, bPos: BOX.pos }); if (maps) Object.assign(s.uniforms, { tWarm: { value: maps[0] }, tCool: { value: maps[1] } });
    const attr = mode === 'map' ? 'attribute vec2 luv; varying vec2 vLuv;' : mode ? 'attribute vec3 lWarm, lCool; varying vec3 vW_, vC_;' : '';
    s.vertexShader = `varying vec3 vWP; ${attr}\n` + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 wp_ = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\n wp_ = instanceMatrix * wp_;\n#endif\n vWP = (modelMatrix * wp_).xyz; ${mode === 'map' ? 'vLuv = luv;' : mode ? 'vW_ = lWarm * lWarm; vC_ = lCool * lCool;' : ''}`);
    env ||= THREE.ShaderChunk.envmap_physical_pars_fragment.replace('reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );', (x) => x + `
      vec3 r_ = reflectVec, a_ = (bMax - vWP) / r_, b_ = (bMin - vWP) / r_, f_ = max(a_, b_); float d_ = min(min(f_.x, f_.y), f_.z); reflectVec = normalize(mix(reflectVec, vWP + r_ * d_ - bPos, step(0., d_)));`);
    let f = s.fragmentShader.replace('#include <envmap_physical_pars_fragment>', env);
    if (mode) f = f.replace('#include <lights_fragment_maps>', `
      ${mode === 'map' ? 'vec3 w_ = texture2D(tWarm, vLuv).rgb, c_ = texture2D(tCool, vLuv).rgb; w_ *= w_; c_ *= c_;' : 'vec3 w_ = vW_, c_ = vC_;'}
      vec3 e_ = (w_ * uRW * uWarm + c_ * uRC * uCool) * uTint;
      #include <lights_fragment_maps>
      irradiance = e_ * PI; iblIrradiance = vec3(0.); reflectedLight.directDiffuse *= 0.;
      float lit_ = clamp(dot(e_, vec3(.6)) + .10, 0., 1.); radiance *= mix(lit_, 1., metalnessFactor * .6);`);
    s.fragmentShader = `varying vec3 vWP; uniform vec3 bMin, bMax, bPos, uTint; uniform float uWarm, uCool, uRW, uRC; ${mode === 'map' ? 'varying vec2 vLuv; uniform sampler2D tWarm, tCool;' : mode ? 'varying vec3 vW_, vC_;' : ''}\n` + f;
  };
  const key = `room|${mode}`, k0 = m.customProgramCacheKey?.bind(m); m.customProgramCacheKey = () => key + (old && k0 ? k0() : ''); return m;
}
export const liveWire = (m) => { if (!m.userData.wired) { m.userData.wired = true; wire(m, null); } return m; };

/** Puts the stored light on the finished room. Returns false (and touches nothing) if the two do not match. */
export function applyLight(ctx, data) {
  if (!data) return false;
  const [buf, ...tx] = data, u8 = new Uint8Array(buf), hl = new Uint32Array(buf, 0, 1)[0], H = JSON.parse(new TextDecoder().decode(u8.subarray(4, 4 + hl))), list = meshList(ctx);
  for (const [id, n] of H.meshes) if (list[id]?.o.geometry.attributes.position.count !== n) { console.warn('stored light does not match the room at', id, list[id]?.o.name); return false; }
  let at = 4 + hl; const B = {}; for (const [k, n] of Object.entries(H.blocks)) { B[k] = u8.subarray(at, at + n); at += n; }
  mix.rW.value = H.range.warm; mix.rC.value = H.range.cool;
  tx.forEach((t) => { t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.anisotropy = 4; });
  const nb = B.back.length / 3, nl = B.light.length / 6, nv = B.vm.length / 3, ni = B.ix.length / 3, acc = [0, 0, 0, 0, 0, 0], light = new Uint8Array(nl * 6);
  for (let i = 0; i < nl; i++) for (let c = 0; c < 6; c++) light[i * 6 + c] = acc[c] = (acc[c] + B.light[c * nl + i]) & 255;
  const u24 = (b, n, i) => b[i] | (b[n + i] << 8) | (b[2 * n + i] << 16), unzig = (z) => (z & 1 ? -(z + 1) / 2 : z / 2);
  let pb = 0, pl = 0, pv = 0, pi = 0, ux = 0, uy = 0; const cache = new Map();
  const dress = (m, mode, set) => { const k = `${m.uuid}|${mode}|${set}`; if (!cache.has(k)) { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.lightMap = null; cache.set(k, wire(c, mode, set ? tx.slice(set * 2 - 2, set * 2) : null)); (ctx.dressed ||= new Map()).set(m, [...(ctx.dressed.get(m) || []), c]); } return cache.get(k); };
  const attr = (n) => [new Uint8Array(n * 4), new Uint8Array(n * 4)], put = (a, i, l) => { for (let c = 0; c < 3; c++) { a[0][i * 4 + c] = light[l * 6 + c]; a[1][i * 4 + c] = light[l * 6 + 3 + c]; } };
  for (const h of H.meshes) {
    const [id, n, kind] = h, o = list[id].o, g0 = o.geometry, g = new THREE.BufferGeometry(); let mode = 'vertex';
    for (const [k, a] of Object.entries(g0.attributes)) g.setAttribute(k, a); g.setIndex(g0.index); g.groups = g0.groups; g.boundingSphere = g0.boundingSphere; g.boundingBox = g0.boundingBox; g.drawRange = g0.drawRange; if (g0.morphAttributes) g.morphAttributes = g0.morphAttributes;
    if (kind === 3) { const a = attr(h[3]); for (let i = 0; i < h[3]; i++) put(a, i, pl++); mode = 'inst'; ['lWarm', 'lCool'].forEach((k, j) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(new THREE.InstancedInterleavedBuffer(a[j], 4), 3, 0, true))); }
    else if (kind === 0) { const a = attr(n); let rank = 0; for (let i = 0; i < n; i++) { const b = u24(B.back, nb, pb++); if (b) put(a, i, pl + rank - b); else put(a, i, pl + rank++); } pl += rank; ['lWarm', 'lCool'].forEach((k, j) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(a[j], 4), 3, 0, true))); }
    else {
      const m = h[3], k = h[4], map = new Uint32Array(m), idx = m > 65535 ? new Uint32Array(k) : new Uint16Array(k), uv = new Uint16Array(m * 2), nU = B.uv.length / 4; let v = 0;
      for (let i = 0; i < m; i++, pv++) { v += unzig(u24(B.vm, nv, pv)); map[i] = v; ux = (ux + (B.uv[pv] | (B.uv[nU + pv] << 8))) & 65535; uy = (uy + (B.uv[2 * nU + pv] | (B.uv[3 * nU + pv] << 8))) & 65535; uv[i * 2] = ux; uv[i * 2 + 1] = uy; } v = 0;
      for (let i = 0; i < k; i++) { v += unzig(u24(B.ix, ni, pi++)); idx[i] = v; }
      for (const [name, a] of Object.entries(g0.attributes)) { const s = a.itemSize, out = new Float32Array(m * s); for (let i = 0; i < m; i++) for (let c = 0; c < s; c++) out[i * s + c] = a.getComponent(map[i], c); g.setAttribute(name, new THREE.BufferAttribute(out, s)); }
      g.setAttribute('luv', new THREE.BufferAttribute(uv, 2, true)); g.setIndex(new THREE.BufferAttribute(idx, 1)); mode = 'map';
    }
    o.geometry = g; o.receiveShadow = false; o.castShadow = false;
    o.material = Array.isArray(o.material) ? o.material.map((m) => dress(m, mode, kind < 3 ? kind : 0)) : dress(o.material, mode, kind < 3 ? kind : 0);
  }
  return true;
}

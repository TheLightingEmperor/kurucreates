// mats.js: surfaces that carry baked light, and reflections that know the shape of the room.
import * as THREE from 'three';

export const U = { range: { value: 6 }, bMin: { value: new THREE.Vector3(-5.2, 0, -4.4) }, bMax: { value: new THREE.Vector3(5.2, 3.6, 5.8) }, bPos: { value: new THREE.Vector3(0, 1.5, 0.6) }, tint: { value: new THREE.Vector3(0.92, 1.0, 1.15) } };
const BOX = `
  vec3 r_ = reflectVec, a_ = (uMax - vWP) / r_, b_ = (uMin - vWP) / r_, f_ = max(a_, b_);
  float d_ = min(min(f_.x, f_.y), f_.z); reflectVec = normalize(mix(reflectVec, vWP + r_ * d_ - uPos, step(0., d_)));`;
let chunk = null;
/** light: 'map' (needs m.lightMap), 'vertex' (reads _light), or null for things that move and are lit live. */
export function wire(m, { light = null, orm = false, sq = false, dim = 1 } = {}) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uMin = U.bMin; s.uniforms.uMax = U.bMax; s.uniforms.uPos = U.bPos; s.uniforms.uRange = U.range; s.uniforms.uTint = U.tint;
    s.vertexShader = `varying vec3 vWP;\n${light === 'vertex' ? 'attribute vec3 _light; varying vec3 vL;\n' : ''}${orm ? 'attribute vec2 _orm; varying vec2 vOrm;\n' : ''}` + s.vertexShader
      .replace('#include <color_vertex>', `#include <color_vertex>\n${sq ? 'vColor.rgb *= color.rgb;' : ''}${light === 'vertex' ? 'vL = _light * _light;' : ''}${orm ? 'vOrm = _orm;' : ''}`)
      .replace('#include <project_vertex>', '#include <project_vertex>\n vec4 wp_ = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\n wp_ = instanceMatrix * wp_;\n#endif\n vWP = (modelMatrix * wp_).xyz;');
    chunk ||= THREE.ShaderChunk.envmap_physical_pars_fragment.replace('reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );', (x) => x + BOX);
    let f = s.fragmentShader.replace('#include <envmap_physical_pars_fragment>', chunk);
    if (orm) f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vOrm.x;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vOrm.y;');
    if (light) f = f.replace('#include <lights_fragment_maps>', `${light === 'vertex' ? 'irradiance += vL * uRange * PI;' : ''}\n#include <lights_fragment_maps>\niblIrradiance = vec3(0.); irradiance *= uTint;\nfloat lit_ = clamp(dot(irradiance, vec3(.25)) * 1.5 + .12, 0., 1.);\nradiance *= ${orm ? 'mix(lit_, 1., vOrm.y)' : 'lit_'} * ${dim.toFixed(2)};`);
    s.fragmentShader = `varying vec3 vWP; uniform vec3 uMin, uMax, uPos; uniform float uRange; uniform vec3 uTint;\n${light === 'vertex' ? 'varying vec3 vL;\n' : ''}${orm ? 'varying vec2 vOrm;\n' : ''}` + f;
  };
  m.customProgramCacheKey = () => `st|${light}|${orm}|${sq}|${dim}`; return m;
}
/** An ordinary live-lit material with room-true reflections. */
export const live = (o = {}, phys) => wire(new (phys ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)(o));
export const shine = (color, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), ...o });

/** Builds the baked studio's materials from the names the exporter gave its meshes. */
export function dress(root, L, tex, maps) {
  U.range.value = L.range; const cache = {};
  root.traverse((o) => {
    if (!o.isMesh) return; const [set, kind] = o.name.includes('|') ? o.name.split('|') : (o.parent?.name || '').split('|'); if (!kind) return;
    o.matrixAutoUpdate = false; o.updateMatrix(); o.userData.set = set;
    if (kind === 'glow') { const m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: true }); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= color.rgb * 7.;'); }; o.material = m; return; }
    const key = o.name; if (cache[key]) { o.material = cache[key]; return; } const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0 });
    if (kind.startsWith('tex_')) { const n = kind.slice(4), d = n === 'niche' ? { tex: 'plaster_c', nrm: 'plaster_n', ns: 0.35, rough: 0.75 } : L.mats[n]; if (d.tex) m.map = tex(d.tex, true); if (d.nrm) { m.normalMap = tex(d.nrm); m.normalScale.setScalar(d.ns); } if (d.rtex) { m.roughnessMap = tex(d.rtex); m.roughness = 1; } else m.roughness = d.rough; }
    if (set !== 'V') { m.lightMap = maps[set]; m.lightMap.channel = 1; m.lightMapIntensity = Math.PI * L.range; }
    m.envMapIntensity = kind === 'tex_oak' ? 1.0 : 0.7; o.receiveShadow = false; o.material = cache[key] = wire(m, { light: set === 'V' ? 'vertex' : 'map', orm: kind === 'plain', sq: true });
  });
}

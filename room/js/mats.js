// mats.js — the material library. One place decides how every surface answers light.
import * as THREE from 'three';
import { plankFloor, woodSlab, brick, buildDetailMaps, rugTexture } from './tex.js';

export function buildMaterials() {
  const D = buildDetailMaps();
  const M = { D };
  const S = (o) => new THREE.MeshStandardMaterial(o);
  const P = (o) => new THREE.MeshPhysicalMaterial(o);
  const rep = (t, x, y) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; };
  M.rep = rep;

  // --- architecture ---
  const fl = plankFloor({ base: [166, 116, 70], dark: [92, 56, 30] });
  M.floor = S({ map: fl.map, normalMap: fl.normalMap, roughnessMap: fl.roughnessMap, roughness: 0.92, normalScale: new THREE.Vector2(0.7, 0.7), envMapIntensity: 0.7 });
  const br = brick({ paint: [116, 72, 56] });
  M.brick = S({ map: br.map, normalMap: br.normalMap, roughnessMap: br.roughnessMap, roughness: 1.0, normalScale: new THREE.Vector2(1.3, 1.3), envMapIntensity: 0.5 });
  M.plaster = S({ color: 0xcbb99e, normalMap: rep(D.plasterN, 1, 1), roughnessMap: D.plasterR, roughness: 1.0, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 0.5 });
  M.plasterDark = S({ color: 0x4b4f55, normalMap: rep(D.plasterN, 1, 1), roughness: 0.92, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 0.5 });
  M.ceiling = S({ color: 0xc6b9a5, normalMap: rep(D.plasterN, 1, 1), roughness: 0.96, normalScale: new THREE.Vector2(0.3, 0.3), envMapIntensity: 0.4 });
  M.trim = S({ color: 0xe4dac6, roughness: 0.55, normalMap: rep(D.grainN, 2, 2), normalScale: new THREE.Vector2(0.15, 0.15) });
  M.cut = S({ color: 0x6f675c, roughness: 0.95, normalMap: rep(D.concreteN, 2, 2), normalScale: new THREE.Vector2(0.6, 0.6) });

  // --- wood ---
  const mkWood = (base, dark, seed, rough = 0.55, boards = 3) => { const w = woodSlab({ base, dark, seed, boards }); return S({ map: w.map, normalMap: w.normalMap, roughness: rough, normalScale: new THREE.Vector2(0.5, 0.5), envMapIntensity: 0.9 }); };
  M.walnut = mkWood([96, 60, 38], [38, 21, 12], 9, 0.42);
  M.oak = mkWood([176, 134, 88], [104, 70, 40], 14, 0.6);
  M.darkWood = mkWood([52, 34, 24], [18, 10, 6], 21, 0.5);
  M.plywood = mkWood([198, 164, 118], [140, 104, 66], 27, 0.7, 1);
  M.beam = mkWood([70, 46, 30], [26, 15, 8], 33, 0.8, 1);

  // --- hard surfaces ---
  M.black = S({ color: 0x0d0e10, roughness: 0.55, roughnessMap: D.smudgeR, normalMap: rep(D.grainN, 3, 3), normalScale: new THREE.Vector2(0.2, 0.2) });
  M.blackMatte = S({ color: 0x121315, roughness: 0.9, normalMap: rep(D.grainN, 4, 4), normalScale: new THREE.Vector2(0.3, 0.3) });
  M.blackGloss = P({ color: 0x08080a, roughness: 0.18, clearcoat: 0.6, clearcoatRoughness: 0.12, roughnessMap: D.smudgeR });
  M.steel = S({ color: 0x1c1d21, metalness: 0.85, roughness: 0.5, roughnessMap: D.brushedR });
  M.alu = S({ color: 0xb9bcc2, metalness: 1.0, roughness: 0.42, roughnessMap: D.brushedR, normalMap: D.brushedN, normalScale: new THREE.Vector2(0.25, 0.25) });
  M.chrome = S({ color: 0xe2e4e8, metalness: 1.0, roughness: 0.12 });
  M.brass = S({ color: 0xb08a48, metalness: 1.0, roughness: 0.32, roughnessMap: D.brushedR });
  M.copper = S({ color: 0xb46a44, metalness: 1.0, roughness: 0.35 });
  M.white = S({ color: 0xdedad2, roughness: 0.5, roughnessMap: D.smudgeR });
  M.whiteMatte = S({ color: 0xcfcac0, roughness: 0.9 });
  M.ceramic = P({ color: 0xe8e2d6, roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.1 });
  M.rubber = S({ color: 0x17181a, roughness: 0.95 });
  M.paper = S({ color: 0xe6dfcf, roughness: 0.95, side: THREE.DoubleSide });
  M.card = S({ color: 0xa98b64, roughness: 0.95 });
  M.cork = S({ color: 0x9a744c, roughness: 1.0, normalMap: rep(D.corkN, 3, 3), normalScale: new THREE.Vector2(0.8, 0.8) });
  M.glass = P({ color: 0xffffff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16, envMapIntensity: 0.55, depthWrite: false, side: THREE.DoubleSide });
  M.glassDark = P({ color: 0x0a0c10, roughness: 0.05, transparent: true, opacity: 0.55, envMapIntensity: 1.8, depthWrite: false });
  M.screenOff = P({ color: 0x050608, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08 });

  // --- soft surfaces ---
  M.fabric = (color, { rough = 0.95, sheen = 0.6, sheenColor = null, weave = 'weaveN', scale = 24, n = 0.6 } = {}) => P({
    color, roughness: rough, sheen, sheenRoughness: 0.6, sheenColor: new THREE.Color(sheenColor ?? color).multiplyScalar(1.6),
    normalMap: rep(D[weave], scale, scale), normalScale: new THREE.Vector2(n, n), envMapIntensity: 0.5,
  });
  M.leather = (color, scale = 5) => P({ color, roughness: 0.55, normalMap: rep(D.leatherN, scale, scale), normalScale: new THREE.Vector2(0.5, 0.5), clearcoat: 0.15, clearcoatRoughness: 0.5 });
  M.rug = S({ map: rugTexture({}), roughness: 1.0, normalMap: rep(D.pileN, 10, 7), normalScale: new THREE.Vector2(1.2, 1.2), envMapIntensity: 0.3 });
  M.foliage = (color = 0x2f5b2c) => S({ color, roughness: 0.55, side: THREE.DoubleSide, envMapIntensity: 0.6 });

  // --- light sources ---
  M.emit = (color, power = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), toneMapped: true });

  // cheap coloured plastics / paints, cached
  const cache = new Map();
  M.paint = (color, rough = 0.6, metal = 0) => {
    const k = `${color}|${rough}|${metal}`;
    if (!cache.has(k)) cache.set(k, S({ color, roughness: rough, metalness: metal, roughnessMap: metal ? null : D.smudgeR }));
    return cache.get(k);
  };
  return M;
}

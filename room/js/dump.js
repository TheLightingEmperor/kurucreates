// dump.js (dev only, /?bake): hands the finished room to tools/room/bake.py, exactly as the browser built it.
import * as THREE from 'three';
import { meshList } from './light.js';

function avg(tex) { // mean colour of a texture, in linear light
  const im = tex?.image; if (!im) return [1, 1, 1];
  if (im.data) return [0, 1, 2].map((i) => im.data[i] / 255);
  const c = document.createElement('canvas'); c.width = c.height = 24; const x = c.getContext('2d', { willReadFrequently: true });
  try { x.drawImage(im, 0, 0, 24, 24); } catch (e) { return [0.5, 0.5, 0.5]; }
  const d = x.getImageData(0, 0, 24, 24).data, o = [0, 0, 0]; let n = 0;
  for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; n += a; for (let k = 0; k < 3; k++) o[k] += a * (tex.colorSpace === THREE.SRGBColorSpace ? Math.pow(d[i + k] / 255, 2.2) : d[i + k] / 255); }
  return n ? o.map((v) => v / 576) : [0, 0, 0];
}
export function dump(ctx) {
  ctx.scene.updateMatrixWorld(true);
  const list = [], P = [], N = [], I = [], v = new THREE.Vector3(), mt = new THREE.Matrix4(), nm = new THREE.Matrix3(); let nv = 0, ni = 0;
  meshList(ctx).forEach(({ o, kind }, id) => {
    const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, m = Array.isArray(o.material) ? o.material[0] : o.material, cnt = o.isInstancedMesh ? o.count : 1, basic = m.isMeshBasicMaterial;
    if (!p || m.isShaderMaterial) { list.push({ id, kind: 'skip', n: p?.count || 0 }); return; }
    const a = avg(m.map), col = (m.color ? m.color.toArray() : [1, 1, 1]).map((c, i) => c * a[i]), em = basic ? col : m.emissive ? m.emissive.toArray().map((c, i) => c * m.emissiveIntensity * avg(m.emissiveMap)[i]) : [0, 0, 0];
    let path = o.name, q = o.parent; while (q && q !== ctx.scene) { if (q.name) path = q.name + '/' + path; q = q.parent; }
    let vis = true; for (q = o; q; q = q.parent) if (!q.visible) vis = false;
    if (g.attributes.color && m.vertexColors) { const c = g.attributes.color, s = [0, 0, 0]; for (let i = 0; i < c.count; i += 7) { s[0] += c.getX(i); s[1] += c.getY(i); s[2] += c.getZ(i); } const k = Math.ceil(c.count / 7); for (let i = 0; i < 3; i++) col[i] *= s[i] / k; }
    list.push({ id, kind, path, vis, n: p.count, inst: cnt > 1 || o.isInstancedMesh ? cnt : 0, v0: nv, i0: ni, col, em: basic ? em : em, basic, alpha: m.transparent ? m.opacity : 1, add: m.blending === THREE.AdditiveBlending, rough: m.roughness ?? 1, metal: m.metalness ?? 0, side: m.side });
    for (let k = 0; k < cnt; k++) {
      mt.copy(o.matrixWorld); if (o.isInstancedMesh) { const im = new THREE.Matrix4(); o.getMatrixAt(k, im); mt.multiply(im); } nm.getNormalMatrix(mt);
      for (let i = 0; i < p.count; i++) { if (o.isSkinnedMesh) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); } else v.fromBufferAttribute(p, i).applyMatrix4(mt); P.push(v.x, v.y, v.z); if (n) v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); else v.set(0, 1, 0); N.push(v.x, v.y, v.z); }
      const flip = mt.determinant() < 0; const c = g.index ? g.index.count : p.count; for (let i = 0; i < c; i += 3) { const A = [0, 1, 2].map((j) => nv + (g.index ? g.index.getX(i + j) : i + j)); I.push(A[0], flip ? A[2] : A[1], flip ? A[1] : A[2]); }
      nv += p.count; ni += c;
    }
    list[list.length - 1].v1 = nv; list[list.length - 1].i1 = ni;
  });
  const send = (name, a) => fetch(`/__shot?name=${name}`, { method: 'POST', body: a });
  Promise.all([send('room_P.bin', new Float32Array(P)), send('room_N.bin', new Float32Array(N)), send('room_I.bin', new Uint32Array(I)), send('room.json', JSON.stringify(list))]).then(() => { document.title = 'dumped'; });
}

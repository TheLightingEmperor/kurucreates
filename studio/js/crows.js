// crows.js: a few that perch, a few that cross the sky, and the flock that carries Karan about.
import * as THREE from 'three';
import { live } from './mats.js';
const TAU = Math.PI * 2, v = new THREE.Vector3(), o0 = new THREE.Vector3(), o1 = new THREE.Vector3(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), look = new THREE.Matrix4();
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); }, lerp = (a, b, k) => a + (b - a) * k;
export class Crows {
  constructor(scene, gltf, { n = 72, sky = 12 } = {}) {
    const P = gltf.scene.getObjectByName('perched').geometry, F = gltf.scene.getObjectByName('flying').geometry.clone(); const base = { color: 0x15131c, roughness: 0.5, side: THREE.DoubleSide, sheen: 0.6, sheenColor: new THREE.Color(0x2a3266), sheenRoughness: 0.5, envMapIntensity: 1.1 };
    this.pm = live(base, true); this.P = P; this.scene = scene; this.birds = []; this.n = n; this.sky = sky; const N = n + sky; this.flap = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); F.setAttribute('flap', this.flap);
    const fm = live(base, true), patch = fm.onBeforeCompile; fm.onBeforeCompile = (sh, r) => { patch(sh, r); sh.vertexShader = 'attribute float flap; attribute vec2 uv;\n'.replace('attribute vec2 uv;\n', '') + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position; { float w=uv.x, a=sin(flap)*.95, b=sin(flap-.9)*.75, x=abs(position.x)-.035; if(x>0.){ float in_=min(x,.17), out_=max(x-.17,0.); float X=.035+in_*cos(a)+out_*cos(a+b), Y=in_*sin(a)+out_*sin(a+b); transformed.x=sign(position.x)*X; transformed.y=position.y+Y; } }'); }; fm.customProgramCacheKey = () => 'crowfly';
    this.mesh = new THREE.InstancedMesh(F, fm, N); this.mesh.frustumCulled = false; this.mesh.count = N; scene.add(this.mesh);
    this.c = Array.from({ length: N }, (_, i) => ({ i, p: new THREE.Vector3(0, -9, 0), d: new THREE.Vector3(0, 0, 1), ph: Math.random() * TAU, k: Math.random(), sc: 0.8 + Math.random() * 0.45, st: i >= sky ? 'off' : 'sky', a: Math.random() * TAU, R: 9 + Math.random() * 16, h: 3 + Math.random() * 7, w: 0.10 + Math.random() * 0.12, z: -17 - Math.random() * 14, cx: -6 + Math.random() * 16 }));
  }
  perch(x, y, z, yaw, sc = 1) { const b = new THREE.Mesh(this.P, this.pm); b.position.set(x, y, z); b.rotation.y = yaw; b.scale.setScalar(sc); b.castShadow = true; this.scene.add(b); const o = { b, yaw, to: yaw, t: Math.random() * 4, hop: 0, y }; this.birds.push(o); return o; }
  get busy() { return !!this.job; }
  carry(A, B, gone, back, wide = 1) { const J = this.job = { A: A.clone(), B: B.clone(), t: 0, gone, back }; J.mid = A.clone().lerp(B, 0.5); J.mid.y += 0.7 + A.distanceTo(B) * 0.1; for (const c of this.c) if (c.i >= this.sky) { c.st = 'job'; c.h2 = Math.random(); c.ang = Math.random() * TAU; c.r = (0.35 + Math.random() * 1.1) * wide; c.rise = Math.random() * 0.9; c.lag = c.h2 * 0.32; } }
  burst(A) { this.carry(A, A.clone().add(new THREE.Vector3(0, 0.01, 0)), null, null, 0.7); }
  update(dt, t, eye) {
    const J = this.job; if (J) { J.t += dt; if (J.t > 0.5 && !J.g) { J.g = 1; J.gone?.(); } if (J.t > 1.95 && !J.b) { J.b = 1; J.back?.(); } if (J.t > 2.5) { for (const c of this.c) if (c.st === 'job') c.st = 'off'; this.job = null; } }
    this.mesh.count = this.job ? this.c.length : this.sky;
    for (const c of this.c) {
      let sc = c.sc; if (c.st === 'off') { m.makeScale(0, 0, 0); this.mesh.setMatrixAt(c.i, m); continue; } o0.copy(c.p); c.ph += dt * (c.st === 'sky' ? 8 + c.k * 4 : 17 + c.k * 9); let fl = c.ph;
      if (c.st === 'sky') { c.a += dt * c.w; c.p.set(c.cx + Math.cos(c.a) * c.R, c.h + Math.sin(c.a * 2.3 + c.k * 6) * 0.8, c.z + Math.sin(c.a) * c.R * 0.35); sc *= 2.1; if (Math.sin(t * 0.5 + c.k * 20) > 0.2) { fl = 0.18 + Math.sin(t * 2 + c.k * 9) * 0.05; } }
      else { const T = J.t, out = smooth(0, 0.8, T - c.lag), trip = smooth(0.35, 1.7, T - c.lag * 0.7), inn = smooth(1.25, 2.15, T - c.lag * 0.5), sp = out * (1 - inn), body = 0.12 + c.h2 * 1.4, a = c.ang + T * 2.6; const k = 1 - trip; v.set(0, 0, 0).addScaledVector(J.A, k * k).addScaledVector(J.mid, 2 * k * trip).addScaledVector(J.B, trip * trip); v.x += Math.cos(a) * (0.10 + c.r * sp); v.z += Math.sin(a) * (0.08 + c.r * sp); v.y += body + c.rise * sp; if (eye) { o1.copy(v).sub(eye); const d = o1.length(); if (d < 1.25) v.addScaledVector(o1.normalize(), (1.25 - d) * 0.9); } c.p.copy(v); sc *= smooth(0, 0.16, T - c.lag) * (1 - smooth(0.9, 1, inn)) * 0.8; }
      v.copy(c.p).sub(o0); if (v.lengthSq() > 1e-7) c.d.lerp(v.normalize(), 1 - Math.exp(-dt * 11)).normalize(); look.lookAt(c.d, o0.set(0, 0, 0), up); q.setFromRotationMatrix(look); s.setScalar(Math.max(1e-4, sc)); m.compose(c.p, q, s); this.mesh.setMatrixAt(c.i, m); this.flap.setX(c.i, fl);
    }
    this.mesh.instanceMatrix.needsUpdate = true; this.flap.needsUpdate = true;
    for (const b of this.birds) { b.t -= dt; if (b.t < 0) { b.t = 0.7 + Math.random() * 3.6; b.to = b.yaw + (Math.random() - 0.5) * 1.5; if (Math.random() < 0.25) b.hop = 1; } b.b.rotation.y += (b.to - b.b.rotation.y) * (1 - Math.exp(-dt * 13)); b.hop = Math.max(0, b.hop - dt * 3.4); b.b.position.y = b.y + Math.sin(b.hop * Math.PI) * 0.035; b.b.rotation.x = Math.sin(t * 1.7 + b.yaw) * 0.03 + Math.sin(b.hop * Math.PI) * 0.12; }
  }
}

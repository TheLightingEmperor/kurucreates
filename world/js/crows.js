// crows.js: one flock, drawn in a single call. They perch, scatter when you come close, and carry Karan from place to place.
import * as THREE from 'three';
import { ink } from './ink.js';
import { Build, TAU, lerp, clamp, smooth } from './kit.js';

const v = new THREE.Vector3(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), look = new THREE.Matrix4(), o0 = new THREE.Vector3();
export class Crows {
  constructor(scene, n = 150) {
    const b = new Build(null), K = '#171226';
    b.sph(0.13, 0, 0, 0, K, { s: [0.8, 0.75, 1.9], n: 8, m: 6 }).sph(0.085, 0, 0.09, 0.24, K, { n: 8, m: 6 }).cone(0.032, 0.17, 0, 0, 0, '#4b4358', { n: 5, rx: Math.PI / 2 });
    const beak = b.g[2]; beak.translate(0, 0.085, 0.30); b.box(0.15, 0.015, 0.24, 0, 0, -0.32, K);
    const body = b.g.length; for (const sg of [-1, 1]) b.geo(new THREE.ShapeGeometry(new THREE.Shape([[0.04, 0.15], [0.42, 0.17], [0.80, 0.02], [0.74, -0.05], [0.66, -0.03], [0.6, -0.10], [0.52, -0.07], [0.45, -0.15], [0.36, -0.1], [0.04, -0.13]].map(([x, y]) => new THREE.Vector2(x * sg, y)))), 0, 0.03, 0, '#211a33', { rx: Math.PI / 2 });
    const mesh = b.bake(), g = mesh.geometry, P = g.attributes.position, w = new Float32Array(P.count); for (let i = 0; i < P.count; i++) w[i] = Math.abs(P.getX(i)) > 0.2 || Math.abs(P.getY(i) - 0.03) < 1e-4 ? Math.max(0, Math.abs(P.getX(i)) - 0.04) : 0; g.setAttribute('wing', new THREE.BufferAttribute(w, 1));
    this.flap = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute('flap', this.flap);
    const mat = ink(0xffffff, { vertexColors: true, side: THREE.DoubleSide, fresh: true });
    mat.onBeforeCompile = (sh) => { sh.vertexShader = 'attribute float wing; attribute float flap;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position; if(wing>0.){ float a=flap>90.? 1.25 : sin(flap)*.95; transformed.y+=wing*sin(a); transformed.x=sign(position.x)*(.04+wing*(flap>90.? .22 : cos(a))); if(flap>90.) transformed.z-=wing*.25; }'); };
    this.mesh = new THREE.InstancedMesh(g, mat, n); this.mesh.castShadow = true; this.mesh.frustumCulled = false; scene.add(this.mesh); this.n = n;
    this.c = Array.from({ length: n }, (_, i) => ({ i, p: new THREE.Vector3(0, -50, 0), d: new THREE.Vector3(0, 0, 1), home: null, st: 'off', t: 0, ph: Math.random() * TAU, sc: 0.85 + Math.random() * 0.4, k: Math.random() }));
    this.burstT = -1; this.t = 0;
  }
  /** Give the flock places to sit. */
  perch(list) { this.perches = list; list.forEach((h, i) => { const c = this.c[i]; if (!c) return; c.home = new THREE.Vector3(...h); c.p.copy(c.home); c.st = 'sit'; c.yaw = Math.random() * TAU; }); }
  scare(at, r) { let any = false; for (const c of this.c) if (c.st === 'sit' && c.p.distanceTo(at) < r) { c.st = 'fly'; c.t = 0; c.a = Math.random() * TAU; any = true; } return any; }
  /** Karan comes apart into crows at A, and the crows put him back together at B. cb(k) fires at the switch. */
  carry(A, B, onGone, onBack) { this.job = { A: A.clone(), B: B.clone(), t: 0, onGone, onBack }; const pool = this.c.filter((c) => c.st !== 'sit').concat(this.c.filter((c) => c.st === 'sit')).slice(0, 96); pool.forEach((c, i) => { c.st = 'job'; c.j = i; c.h = Math.random(); c.ang = Math.random() * TAU; c.r = 0.9 + Math.random() * 3.2; c.rise = 0.8 + Math.random() * 4; c.lag = c.h * 0.28; }); this.pool = pool; }
  get busy() { return !!this.job; }
  update(dt, player) {
    this.t += dt; const j = this.job;
    if (j) { j.t += dt; if (j.t > 0.55 && !j.gone) { j.gone = true; j.onGone?.(); } if (j.t > 1.75 && !j.back) { j.back = true; j.onBack?.(); } if (j.t > 2.3) { for (const c of this.pool) { c.st = c.home ? 'fly' : 'leave'; c.t = c.home ? 2 : 0; c.a = c.ang; } this.job = null; } }
    const sc = this.scale || 1;
    for (const c of this.c) {
      let fl = 0, scale = c.sc, dir = null; const M = this.mesh;
      if (c.st === 'off') { m.makeScale(0, 0, 0); M.setMatrixAt(c.i, m); continue; }
      if (c.st === 'sit') { fl = 99; if (Math.random() < 0.003) c.yaw += (Math.random() - 0.5) * 1.6; c.d.set(Math.sin(c.yaw), -0.28, Math.cos(c.yaw)); if (player && c.p.distanceToSquared(player) < 14) { this.scare(c.p, 5); this.onScare?.(); } }
      else {
        c.ph += dt * (15 + c.k * 8); fl = c.ph; o0.copy(c.p);
        if (c.st === 'fly') { c.t += dt; const R = 5 + c.k * 5, a = c.a + c.t * (0.9 + c.k * 0.5); v.set(c.home.x + Math.cos(a) * R, c.home.y + 3 + c.k * 4 + Math.sin(c.t + c.k * 9), c.home.z + Math.sin(a) * R); const back = smooth(6 + c.k * 5, 9 + c.k * 5, c.t); v.lerp(c.home, back); c.p.lerp(v, 1 - Math.exp(-dt * (2 + back * 3))); if (c.t > 10 + c.k * 5 && c.p.distanceTo(c.home) < 0.12) { if (player && player.distanceTo(c.home) < 6) c.t = 1; else { c.st = 'sit'; c.p.copy(c.home); } } }
        if (c.st === 'leave') { c.t += dt; c.p.x += Math.cos(c.a) * dt * 9; c.p.z += Math.sin(c.a) * dt * 9; c.p.y += dt * (5 + c.k * 4); scale *= 1 - smooth(0.7, 1.5, c.t); if (c.t > 1.5) c.st = 'off'; }
        if (c.st === 'job' && j) {
          const t = j.t - c.lag, out = smooth(0, 0.85, t), trip = smooth(0.55, 1.25, j.t), inn = smooth(1.15, 1.95, j.t - c.lag * 0.6), body = 0.25 + c.h * 1.35;
          const spread = out * (1 - inn), a = c.ang + j.t * 3.2; v.lerpVectors(j.A, j.B, trip); v.x += Math.cos(a) * (0.16 + c.r * spread); v.z += Math.sin(a) * (0.12 + c.r * spread); v.y += lerp(body, body + c.rise, spread); c.p.copy(v); scale *= smooth(0, 0.18, t) * (1 - smooth(0.86, 1, inn)) * 0.95; }
        dir = v.copy(c.p).sub(o0); if (dir.lengthSq() > 1e-6) c.d.lerp(dir.normalize(), 1 - Math.exp(-dt * 10)).normalize();
      }
      look.lookAt(c.d, o0.set(0, 0, 0), up); q.setFromRotationMatrix(look); s.setScalar(Math.max(0.0001, scale * sc)); m.compose(c.p, q, s); M.setMatrixAt(c.i, m); this.flap.setX(c.i, fl);
    }
    this.mesh.instanceMatrix.needsUpdate = true; this.flap.needsUpdate = true;
  }
}

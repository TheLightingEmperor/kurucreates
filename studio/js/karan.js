// karan.js: Karan, rigged, as he appears in the studio (the world at /world/ has its own copy). Every movement here is worked out live: feet are planted by inverse kinematics,
// so they do not slide at any speed, and the poses blend into one another.
import * as THREE from 'three';
import { live } from './mats.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), E = new THREE.Euler();
const X = V(1), Y = V(0, 1), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (k) => k * k * (3 - 2 * k), TAU = Math.PI * 2;
export const damp = (a, b, l, dt) => a + (b - a) * (1 - Math.exp(-l * dt));
export const dampAngle = (a, b, l, dt) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * (1 - Math.exp(-l * dt)); };
const NAMES = ['pelvis', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];

export class Karan {
  constructor(gltf, { twin = false } = {}) {
    this.root = new THREE.Group(); this.root.name = twin ? 'twin' : 'karan';
    const src = gltf.scene; this.model = src; this.root.add(src); this.b = {}; this.rest = {};
    src.traverse((o) => {
      if (NAMES.includes(o.name) && !o.isMesh) { this.b[o.name] = o; this.rest[o.name] = o.position.clone(); }
      if (o.isMesh) {
        o.frustumCulled = false; const eyes = /eyes/.test(o.name) || o.material.name === 'eyes' || o.material.transparent;
        if (eyes) { this.eyes = o; o.material = new THREE.MeshBasicMaterial({ map: o.material.map, color: 0xf2e6dc, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); o.renderOrder = 3; }
        else { this.body = o; o.castShadow = true; const map = o.material.map; map.anisotropy = 8; o.material = live({ map, roughness: 0.72, metalness: 0, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.16, envMapIntensity: 1.15 }); }
      }
    });
    const r = this.rest; this.len = {}; // rest vectors, in the model's own frame (every bone rests unrotated)
    this.vec = { thighL: r.shinL.clone(), shinL: r.footL.clone(), thighR: r.shinR.clone(), shinR: r.footR.clone(), armL: r.foreL.clone(), foreL: r.handL.clone(), armR: r.foreR.clone(), foreR: r.handR.clone() };
    this.hipY = r.pelvis.y; this.ankle = this.hipY + r.thighL.y + r.shinL.y + r.footL.y;
    this.q = {}; for (const n of NAMES) this.q[n] = Q();
    this.phase = 0; this.speed = 0; this.lean = 0; this.turn = 0; this.air = 0; this.t = Math.random() * 9; this.blink = 2; this.act = null; this.look = { yaw: 0, pitch: 0 }; this.vy = 0; this.land = 0; this.ride = 0; this.idle = 0;
    this.pp = V(); this.w = {};
  }
  play(name, dur) { this.act = { name, t: 0, dur }; }
  euler(n, x, y = 0, z = 0) { this.q[n].setFromEuler(E.set(x, y, z, 'YXZ')); }

  /** Two-bone reach. H: the joint's position; T: where the end should be; pole: which way the middle bends. */
  reach(up, low, H, T, pole, parentQ) {
    const a = this.vec[up].length(), b = this.vec[low].length(), d = T.clone().sub(H), L = clamp(d.length(), Math.abs(a - b) + 0.01, a + b - 0.002); d.normalize();
    const p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), ca = clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1), sa = Math.sqrt(1 - ca * ca);
    const u = d.clone().multiplyScalar(ca).addScaledVector(p, sa), K = H.clone().addScaledVector(u, a), l = H.clone().addScaledVector(d, L).sub(K).normalize();
    const basis = (dir, rest) => { // rotate rest direction onto dir, keeping the joint's hinge square to the pole
      const q = Q().setFromUnitVectors(rest.clone().normalize(), dir); return q; };
    const qu = basis(u, this.vec[up]), ql = basis(l, this.vec[low]);
    this.q[up].copy(parentQ).invert().multiply(qu); this.q[low].copy(qu).invert().multiply(ql);
    return ql; // orientation of the lower bone
  }

  update(dt, s = {}) {
    // s: speed (m/s), turn (rad/s), grounded, vy, lookYaw, lookPitch, ride {hands, feet, lean}
    const q = this.q, r = this.rest; this.t += dt; const t = this.t;
    this.speed = damp(this.speed, s.speed || 0, 12, dt); const v = this.speed;
    this.turn = damp(this.turn, clamp(s.turn || 0, -5, 5), 8, dt); this.air = damp(this.air, s.grounded === false ? 1 : 0, 14, dt); this.vy = s.vy || 0;
    if (s.landed) this.land = Math.min(1, s.landed / 7); this.land = damp(this.land, 0, 9, dt);
    const go = clamp(v / 1.2, 0, 1), run = ease(clamp((v - 2.4) / 2.6, 0, 1)), still = 1 - go;
    const T = THREE.MathUtils.lerp(0.80, 0.50, run) * THREE.MathUtils.lerp(1.25, 1, go), duty = THREE.MathUtils.lerp(0.60, 0.36, run);
    this.phase = (this.phase + dt / T * Math.min(1, v / 0.25)) % 1; const ph = this.phase, w = ph * TAU;
    this.lean = damp(this.lean, clamp((s.accel || 0) * 0.02, -0.12, 0.16), 6, dt);

    // ---- body
    const bob = go * (THREE.MathUtils.lerp(-0.022 + 0.018 * Math.cos(2 * w - 0.6), -0.05 + 0.055 * Math.cos(2 * w - 2.3), run)), br = Math.sin(t * 1.7);
    const sway = Math.sin(w) * 0.022 * go * (1 - run * 0.6) + Math.sin(t * 0.55) * 0.012 * still;
    const drop = this.land * 0.17 + still * (0.012 + Math.sin(t * 1.7) * 0.0025);
    this.pp.set(sway, r.pelvis.y + bob - drop, r.pelvis.z);
    const fwd = 0.03 * go + 0.17 * run + this.lean + this.land * 0.25, bank = -this.turn * 0.035 * (0.4 + go);
    this.euler('pelvis', fwd * 0.45, Math.sin(w) * 0.13 * go, Math.cos(w) * 0.03 * go * (1 - run) + bank * 0.5 + Math.sin(t * 0.55) * 0.012 * still);
    this.euler('spine', fwd * 0.4 + br * 0.006, -Math.sin(w) * 0.10 * go, -Math.cos(w) * 0.02 * go + bank * 0.4 - Math.sin(t * 0.55) * 0.014 * still);
    this.euler('chest', fwd * 0.25 - br * 0.012 - 0.02 * still, -Math.sin(w) * (0.13 + run * 0.12) * go, 0);
    // ---- head keeps level and looks where it should
    const yaw = clamp(s.lookYaw || 0, -1.1, 1.1), pit = clamp(s.lookPitch || 0, -0.5, 0.5);
    this.look.yaw = damp(this.look.yaw, yaw + clamp(this.turn * 0.12, -0.4, 0.4), 6, dt); this.look.pitch = damp(this.look.pitch, pit, 6, dt);
    const nod = -fwd * 0.55 + Math.sin(2 * w + 0.8) * 0.02 * go;
    this.euler('neck', (nod + this.look.pitch) * 0.45, this.look.yaw * 0.4 + Math.sin(w) * 0.03 * go, -bank * 0.4); this.euler('head', (nod + this.look.pitch) * 0.55 - 0.03, this.look.yaw * 0.55, -bank * 0.3 + Math.sin(t * 0.43) * 0.018 * still);

    // ---- arms
    const out = 0.27, sw = go * THREE.MathUtils.lerp(0.42, 0.72, run), elbow = THREE.MathUtils.lerp(0.22, 1.05, run) * go + 0.16 * still;
    for (const [n, sg, p] of [['L', 1, 0], ['R', -1, Math.PI]]) {
      const a = Math.sin(w + p + 0.15), air = this.air;
      this.euler('arm' + n, a * sw + 0.05 * still - 0.1 * run - air * 0.5, 0, -sg * (out + Math.sin(t * 1.7 + 0.6) * 0.008 - run * 0.02 - air * 0.75 - Math.abs(a) * 0.04 * go));
      this.euler('fore' + n, -elbow - Math.max(0, -a) * 0.35 * go - air * 0.45, sg * -0.25 * run, -sg * 0.10);
      this.euler('hand' + n, 0.04, 0, sg * 0.05);
    }
    if (!s.pose) this.gesture(dt);

    // ---- legs
    const pq = q.pelvis, travel = clamp(v * T * duty, 0, 0.92);
    for (const [n, sg, p] of [['L', 1, 0], ['R', -1, 0.5]]) {
      const k = (ph + p + 0.25 - (duty - 0.5) * 0.5) % 1, H = r['thigh' + n].clone().applyQuaternion(pq).add(this.pp);
      let z, y, pitch;
      if (k < duty) { const f = k / duty; z = (0.5 - f) * travel; y = 0; pitch = f < 0.18 ? -(1 - f / 0.18) * 0.32 * (1 - run * 0.7) : f > 0.6 ? ease((f - 0.6) / 0.4) * THREE.MathUtils.lerp(0.55, 0.8, run) : 0; }
      else { const f = (k - duty) / (1 - duty), g = ease(f); z = (-0.5 + g) * travel; y = Math.sin(Math.PI * Math.pow(f, 0.8)) * THREE.MathUtils.lerp(0.09, 0.30, run); pitch = f < 0.5 ? THREE.MathUtils.lerp(0.6, 0.25, f * 2) * (1 + run * 0.6) : THREE.MathUtils.lerp(0.25, -0.3 * (1 - run * 0.7), (f - 0.5) * 2); }
      z *= go; y *= go; pitch *= go; if (pitch > 0) y += Math.sin(pitch) * 0.09 * go;
      const rx = sg * THREE.MathUtils.lerp(0.105 + still * 0.012, 0.06, run);
      const A = V(rx, this.ankle + y, r.pelvis.z + 0.02 + z + 0.05 * run - (n === 'R' ? 0.05 : -0.03) * still);
      if (this.air > 0.01) { const up = clamp(this.vy / 6, -1, 1); const aA = V(sg * 0.10, this.ankle + this.pp.y - r.pelvis.y + (n === 'L' ? 0.30 : 0.12) + up * 0.02, (n === 'L' ? 0.22 : -0.24)); A.lerp(aA, this.air); pitch = THREE.MathUtils.lerp(pitch, n === 'L' ? 0.15 : 0.75, this.air); }
      const toe = sg * THREE.MathUtils.lerp(0.10 + 0.08 * still, 0.02, run), ql = this.reach('thigh' + n, 'shin' + n, H, A, V(sg * 0.12 + Math.sin(toe) * 0.6, 0, 1), pq);
      const fq = Q().setFromEuler(E.set(pitch, toe, 0, 'YXZ')); q['foot' + n].copy(ql).invert().multiply(fq);
    }
    if (s.pose) { this.seat(s.pose, dt); this.gesture(dt); }
    for (const n of NAMES) this.b[n].quaternion.copy(q[n]); this.b.pelvis.position.copy(this.pp);

    this.blink -= dt; if (this.eyes) { this.eyes.visible = !(this.blink < 0 && this.blink > -0.12); if (this.blink < -0.12) this.blink = Math.random() < 0.2 ? 0.14 : 1.6 + Math.random() * 3.4; }
  }

  /** One-off gestures laid over whatever the arms were doing. */
  gesture(dt) {
    const g = this.act; if (!g) return; g.t += dt; const { t } = g, d = g.dur || 1, k = ease(clamp(t / 0.22, 0, 1)) * ease(clamp((d - t) / 0.3, 0, 1)), q = this.q, m = Q();
    const over = (n, x, y, z) => q[n].slerp(m.setFromEuler(E.set(x, y, z, 'YXZ')), k);
    if (g.name === 'wave') { const s = Math.sin(t * 11) * 0.38; over('armR', -0.35, 0, -1.75); over('foreR', -0.35, 0, -0.75 + s); over('handR', 0, 0, s * 0.5);  }
    if (g.name === 'snap') { const c = t < 0.42 ? ease(t / 0.42) : 1, hit = t > 0.42 ? Math.exp(-(t - 0.42) * 9) : 0; over('armR', -0.85 * c - hit * 0.12, 0, -0.25); over('foreR', -1.05 + hit * 0.3, 0, -0.15); over('handR', -0.2 + hit * 0.7, 0, 0); over('chest', -0.03, 0.18, 0); }
    if (g.name === 'show') { const b = Math.sin(t * 1.4) * 0.05; over('armR', -0.15, 0, -1.18 + b); over('foreR', -0.45, 0, -0.32 + b); over('handR', 0, 0, -0.25); }
    if (g.name === 'cheer') { const s = Math.sin(t * 9) * 0.12; over('armL', -0.15, 0, 2.2 + s); over('armR', -0.15, 0, -2.2 - s); over('foreL', -0.2, 0, 0.25); over('foreR', -0.2, 0, -0.25); }
    if (g.name === 'read') { over('armL', -0.7, 0, -0.25); over('armR', -0.7, 0, 0.25); over('foreL', -1.2, 0.3, 0); over('foreR', -1.2, -0.3, 0); over('head', 0.35, 0, 0); }
    if (t >= d) this.act = null;
  }

  /** A held pose: hips here, feet there, and hands if they rest on something. All points are in Karan's own frame. */
  seat(o, dt) {
    const q = this.q, t = this.t, br = Math.sin(t * 1.5), l = o.lean, tw = o.twist || 0; this.pp.copy(o.hip); this.pp.y += br * 0.002; this.euler('pelvis', l * 0.5, 0, 0); this.euler('spine', l * 0.35 + br * 0.008, tw * 0.5, 0); this.euler('chest', l * 0.2 - br * 0.014, tw * 0.5, 0); this.euler('neck', -l * 0.45 + this.look.pitch * 0.45, this.look.yaw * 0.4 - tw * 0.3, 0); this.euler('head', -l * 0.45 + this.look.pitch * 0.55, this.look.yaw * 0.55 - tw * 0.3, Math.sin(t * 0.5) * 0.02);
    const pq = q.pelvis; for (const [n, sg] of [['L', 1], ['R', -1]]) {
      const H = this.rest['thigh' + n].clone().applyQuaternion(pq).add(this.pp), f = o['foot' + n], ql = this.reach('thigh' + n, 'shin' + n, H, f, V(sg * (o.knee ?? 0.35), 0.35, 1), pq); q['foot' + n].copy(ql).invert().multiply(Q().setFromEuler(E.set(o['pitch' + n] || 0, sg * (o.toe ?? 0.14), 0, 'YXZ')));
      const h = o['hand' + n]; if (!h || (this.act && n === 'R')) continue;
      const sp = q.pelvis.clone().multiply(q.spine), cq = sp.clone().multiply(q.chest), S = this.rest['arm' + n].clone().applyQuaternion(cq).add(this.rest.chest.clone().applyQuaternion(sp)).add(this.rest.spine.clone().applyQuaternion(pq)).add(this.pp);
      const hq = this.reach('arm' + n, 'fore' + n, S, h, V(sg * 0.7, -0.25, o.elbow ?? -0.9), cq), w = o['wrist' + n] || [-0.9, 0, 0]; q['hand' + n].copy(hq).invert().multiply(Q().setFromEuler(E.set(w[0], sg * w[1], sg * w[2])));
    }
  }
}

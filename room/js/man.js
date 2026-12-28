// man.js — Karan at the desk: his own model (room/models/karan-avatar.glb), seated in the chair.
// The sculpt is one fused shell, so it moves only as a whole: the chair drifts between the screens,
// he leans back and breathes, and the chair turns so his face meets you when you say hi.
import * as THREE from 'three';
import { add, group, smooth, TAU } from './kit.js';

export async function buildMan(ctx) {
  const sw = ctx.parts.chairSwivel; if (!sw) return;
  const man = group(sw, { name: 'man' });
  let gltf;
  try { gltf = await (ctx.preload?.avatar || ctx.loadGLB('/room/models/karan-avatar.glb')); if (gltf instanceof Error) throw gltf; } catch (e) { console.warn('avatar', e); return; }
  const model = gltf.scene;
  // the model faces +Z and sits with its soles on y = 0; turn it to the desk and slide it onto the seat.
  // It hangs from a pivot at the hips so the whole figure can lean back in the chair as one rigid piece.
  const HIP = new THREE.Vector3(0, 0.56, 0.06);
  const lean = group(man, { p: [HIP.x, HIP.y, HIP.z], name: 'lean' });
  model.rotation.y = Math.PI; model.position.set(-HIP.x, -HIP.y, -0.11 - HIP.z);
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true;
    const m = o.material; if (!m) return;
    if (m.transparent) { o.castShadow = false; o.renderOrder = 4; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; m.emissive = new THREE.Color(0xffffff); m.emissiveMap = m.map; m.emissiveIntensity = 0.3; } // painted eyes, lifted a little so they read in lamp light
    else { m.envMapIntensity = 0.75; if (m.normalScale) m.normalScale.set(0.8, 0.8); }
  });
  lean.add(model);
  const head = model.getObjectByName('head');
  const rest = head ? head.quaternion.clone() : new THREE.Quaternion();

  // an invisible volume to click on (ray-testing 76k skinned triangles on every hover would stutter)
  const proxy = add(man, new THREE.BoxGeometry(0.62, 1.28, 0.74), new THREE.MeshBasicMaterial({ visible: false }), { p: [0, 0.68, -0.12], cast: false, recv: false });
  ctx.hit(proxy, { id: 'about', label: 'Karan', cursor: 'pointer' });
  ctx.anchors.man = new THREE.Vector3(ctx.parts.chair.position.x, 1.2, ctx.parts.chair.position.z - 0.05);

  const st = { hiAt: -99 };
  ctx.state.typed = 380; ctx.state.typing = false;
  ctx.man = {
    wave() { if (ctx.state.t - st.hiAt > 6) { st.hiAt = ctx.state.t; return true; } return false; }, // "say hi": he turns to you
    root: man, head,
  };

  // The sculpt is a fused shell: bending the neck opens cracks in the face. So the head keeps its sculpted pose and
  // every movement is of the whole figure: the chair swivels, he leans back, he breathes.
  const BASE = 0.62;            // the chair sits turned to his left; his head (sculpted looking right and down) then faces the screens
  const FACE = 0.89;            // how far to his right the sculpted face looks, in radians
  const _v = new THREE.Vector3();
  ctx.tick((t, dt) => {
    ctx.state.typed += dt * 6.5;  // the agents are doing the typing
    const hi = t - st.hiAt, greeting = hi >= 0 && hi < 5.6;
    // he stays turned toward you for as long as you are in his corner, and for a few seconds after a hello elsewhere
    const facing = (greeting && hi < 4.4) || (ctx.nav && (ctx.nav.mode === 'home' || (ctx.nav.zone === 'about' && ctx.nav.mode !== 'walk')));
    if (st.turn === undefined) st.turn = facing ? 1 : 0; st.turn += ((facing ? 1 : 0) - st.turn) * (1 - Math.exp(-dt * 2.4));
    const turnK = st.turn * st.turn * (3 - 2 * st.turn);
    // chair: a slow drift between the screens, or round so that his face meets the visitor
    _v.copy(ctx.camera.position).sub(ctx.parts.chair.position);
    const idle = BASE + Math.sin(t * 0.17) * 0.03;
    let d = Math.atan2(-_v.x, -_v.z) + FACE - idle; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
    sw.rotation.y = idle + d * turnK;
    if (st.turn > 0.01 && st.turn < 0.99 && (st.f = (st.f || 0) + 1) % 3 === 0) ctx.dirtyShadows(1); // his shadow follows the turn, a few times a second
    // lean: settled back a touch, further when he turns to you (it lifts his eyes to yours), a small nod of hello
    const hello = Math.sin((hi - 1.3) * 5.5) * 0.035 * smooth(1.3, 1.6, hi) * (1 - smooth(2.3, 2.9, hi));
    lean.rotation.x = 0.05 + Math.sin(t * 0.43) * 0.012 + turnK * 0.13 + (greeting ? hello : 0) + (ctx.state.music ? Math.sin(t * TAU * 0.21) * 0.006 : 0);
    lean.rotation.z = Math.sin(t * 0.29 + 2) * 0.008;
    const br = Math.sin(t * 1.2);
    model.scale.set(1 + br * 0.0025, 1 + br * 0.0035, 1 + br * 0.006);
  });
}

// shell.js — the room itself: slab, walls, window with rain, beams, door, base lighting.
import * as THREE from 'three';
import { rbox, box, cyl, add, group, boxUV, merge, xf, rng, glow, tube, lathe, TAU, sphere } from './kit.js';
import { rainNormal, cityBackdrop, canvas, tex } from './tex.js';

export const ROOM = { W: 7.2, D: 6.0, H: 2.9, T: 0.16, x0: -3.6, x1: 3.6, z0: -3.0, z1: 3.0, win: { x0: 1.2, x1: 3.2, y0: 0.95, y1: 2.4 } };

export function buildShell(ctx) {
  const { M, room, scene } = ctx;
  const { W, D, H, T, x0, x1, z0, z1, win } = ROOM;
  const R = rng(101);

  // a box given by its world bounds, with texture scale that carries across neighbouring boxes
  const slab = (ax, bx, ay, by, az, bz, mat, metres = 2, parent = room, opt = {}) => {
    const g = box(bx - ax, by - ay, bz - az); g.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    return add(parent, boxUV(g, metres), mat, opt);
  };

  // ---------- floor ----------
  {
    const g = new THREE.PlaneGeometry(W, D, 1, 1); g.rotateX(-Math.PI / 2);
    const uv = g.attributes.uv, p = g.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getZ(i) / 4, p.getX(i) / 4); // planks run toward the back wall
    add(room, g, M.floor, { cast: false, name: 'floor' });
    // the platform the room sits on
    slab(x0 - T - 0.06, x1 + T + 0.06, -0.34, -0.001, z0 - T - 0.06, z1 + T + 0.06, M.darkWood, 1.5);
    slab(x0 - T - 0.1, x1 + T + 0.1, -0.42, -0.34, z0 - T - 0.1, z1 + T + 0.1, M.steel, 1);
  }

  // ---------- walls ----------
  const wallsG = group(room, { name: 'walls' });
  // back wall (brick) around the window opening
  slab(x0 - T, win.x0, 0, H, z0 - T, z0, M.brick, 2, wallsG);
  slab(win.x1, x1 + T, 0, H, z0 - T, z0, M.brick, 2, wallsG);
  slab(win.x0, win.x1, 0, win.y0, z0 - T, z0, M.brick, 2, wallsG);
  slab(win.x0, win.x1, win.y1, H, z0 - T, z0, M.brick, 2, wallsG);
  // side walls (plaster)
  slab(x0 - T, x0, 0, H, z0, z1 + T, M.plaster, 2, wallsG);
  slab(x1, x1 + T, 0, H, z0, z1 + T, M.plaster, 2, wallsG);
  // cut tops, so the dollhouse section reads
  slab(x0 - T, x1 + T, H, H + 0.012, z0 - T, z0, M.cut, 1, wallsG, { cast: false });
  slab(x0 - T, x0, H, H + 0.012, z0, z1 + T, M.cut, 1, wallsG, { cast: false });
  slab(x1, x1 + T, H, H + 0.012, z0, z1 + T, M.cut, 1, wallsG, { cast: false });

  // front wall + ceiling: only drawn when the camera is inside the room (always present for shadows)
  const front = group(room, { name: 'frontWall' });
  slab(x0, x1, 0, H, z1, z1 + T, M.plaster, 2, front);
  const ceil = group(room, { name: 'ceiling' });
  slab(x0 - T, x1 + T, H, H + 0.14, z0 - T, z1 + T, M.ceiling, 2, ceil);
  ctx.hideFromOutside = { front, ceil };

  // skirting boards
  {
    const prof = (len) => { const g = rbox(len, 0.11, 0.018, 0.006, 2).clone(); return g; };
    const parts = [];
    parts.push(xf(prof(W), { p: [0, 0.055, z0 + 0.009] }));
    parts.push(xf(prof(D), { p: [x0 + 0.009, 0.055, 0], r: [0, Math.PI / 2, 0] }));
    parts.push(xf(prof(D), { p: [x1 - 0.009, 0.055, 0], r: [0, Math.PI / 2, 0] }));
    add(room, merge(parts), M.trim);
    add(front, xf(prof(W), { p: [0, 0.055, z1 - 0.009] }), M.trim);
  }

  // ---------- ceiling beams (stay visible from above: things hang from them) ----------
  const beamZ = [-1.55, 0.05, 1.65];
  for (const bz of beamZ) {
    const g = boxUV(xf(rbox(W + T * 2, 0.2, 0.14, 0.008, 2), { p: [0, H - 0.1, bz] }), 1.4);
    add(room, g, M.beam, { name: 'beam' });
    // iron straps
    for (const sx of [-2.2, 0, 2.2]) add(room, rbox(0.05, 0.21, 0.15, 0.003, 1), M.steel, { p: [sx, H - 0.1, bz] });
  }
  ctx.beamZ = beamZ;

  // ---------- window ----------
  const wg = group(room, { name: 'window', p: [(win.x0 + win.x1) / 2, (win.y0 + win.y1) / 2, z0 - T * 0.55] });
  const ww = win.x1 - win.x0, wh = win.y1 - win.y0;
  {
    // rainy glass with the city behind it, parallax faked in the shader
    const city = cityBackdrop();
    // what a wet pane really shows: the city melted into soft discs of light
    const [bc, bx] = canvas(512, 384);
    { const g0 = bx.createLinearGradient(0, 0, 0, 384); g0.addColorStop(0, '#070b18'); g0.addColorStop(0.6, '#0e1730'); g0.addColorStop(1, '#241c2c'); bx.fillStyle = g0; bx.fillRect(0, 0, 512, 384);
      bx.filter = 'blur(14px)'; bx.globalAlpha = 0.55; bx.drawImage(city.image, -16, -12, 544, 408); bx.filter = 'none'; bx.globalAlpha = 1;
      const br = rng(77); bx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 80; i++) {
        const px = br() * 512, py = 150 + Math.pow(br(), 0.8) * 230, pr = br.range(3, 10) * (0.6 + py / 384);
        const warm = br() < 0.85, a0 = br.range(0.07, 0.2);
        const col = warm ? [255, 170 + br() * 50, 90 + br() * 50] : [170, 205, 255];
        const g1 = bx.createRadialGradient(px, py, pr * 0.55, px, py, pr);
        g1.addColorStop(0, `rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},${a0})`); g1.addColorStop(0.8, `rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},${a0 * 1.25})`); g1.addColorStop(1, 'rgba(0,0,0,0)');
        bx.fillStyle = g1; bx.beginPath(); bx.arc(px, py, pr, 0, 7); bx.fill();
      }
      bx.globalCompositeOperation = 'source-over'; }
    const cityBlur = tex(bc, { wrap: false });
    const rn = rainNormal();
    const mat = new THREE.ShaderMaterial({
      uniforms: { city: { value: city }, cityBlur: { value: cityBlur }, rainN: { value: rn }, t: { value: 0 }, gain: { value: 1.25 }, flash: { value: 0 } },
      vertexShader: `varying vec2 vUv; varying vec3 vW;
        void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform sampler2D city, cityBlur, rainN; uniform float t, gain, flash; varying vec2 vUv; varying vec3 vW;
        void main(){
          vec3 v = normalize(vW - cameraPosition);
          vec2 par = v.xy / max(-v.z, 0.25) * 0.10;
          vec2 uv = vUv * vec2(1.4, 1.0);
          vec2 n1 = texture2D(rainN, uv * 1.1).xy * 2. - 1.;
          vec2 n2 = texture2D(rainN, uv * vec2(1.6, 0.55) + vec2(0.13, t * 0.045)).xy * 2. - 1.;
          vec2 n3 = texture2D(rainN, uv * vec2(2.3, 0.8) + vec2(0.57, t * 0.11)).xy * 2. - 1.;
          vec2 nn = n1 * 0.55 + n2 * 0.9 + n3 * 0.6;
          float wet = smoothstep(0.3, 0.8, length(nn));
          vec2 cu = clamp(vUv * 0.72 + 0.14 + par, 0.002, 0.998);
          // each drop is a tiny lens: it shows the scene upside-down and sharper
          vec3 lens = texture2D(cityBlur, clamp(cu + nn * 0.11, 0.002, 0.998)).rgb * 0.75 + texture2D(city, clamp(cu + nn * 0.07, 0.002, 0.998)).rgb * 0.35;
          vec3 soft = texture2D(cityBlur, cu + nn * 0.004).rgb * .75 + texture2D(city, cu + nn * 0.004).rgb * .36;
          vec3 col = mix(soft, lens * 1.15, wet);
          col += vec3(0.6, 0.7, 1.0) * smoothstep(0.75, 1.0, wet) * 0.05;
          col += vec3(0.7, 0.8, 1.0) * flash * (0.6 + 0.4 * soft.b);
          gl_FragColor = vec4(col * gain, 1.);
        }`,
    });
    add(wg, new THREE.PlaneGeometry(ww, wh), mat, { p: [0, 0, -0.012], cast: false, recv: false, name: 'rainGlass' });
    ctx.rainMat = mat;
    ctx.tick((t) => { mat.uniforms.t.value = t; });
    // a sheet of real glass in front for reflections of the room
    add(wg, new THREE.PlaneGeometry(ww, wh), M.glass, { p: [0, 0, 0.0], cast: false, recv: false, order: 5 });

    // steel frame + muntins (loft window)
    const fr = [];
    const bar = (w, h, x, y, d = 0.05) => fr.push(xf(rbox(w, h, d, 0.004, 1), { p: [x, y, 0.01] }));
    bar(ww + 0.04, 0.05, 0, wh / 2); bar(ww + 0.04, 0.05, 0, -wh / 2);
    bar(0.05, wh, -ww / 2, 0); bar(0.05, wh, ww / 2, 0);
    for (let i = 1; i < 4; i++) bar(0.028, wh, -ww / 2 + (ww / 4) * i, 0, 0.04);
    bar(ww, 0.028, 0, wh / 2 - 0.46, 0.04);
    // little latch + hinges
    fr.push(xf(rbox(0.02, 0.09, 0.03, 0.004, 1), { p: [-0.02, -0.2, 0.04] }));
    add(wg, merge(fr), M.steel, { name: 'windowFrame' });

    // deep reveal lining (brick return) + timber sill
    const sill = boxUV(xf(rbox(ww + 0.24, 0.045, 0.34, 0.012, 3), { p: [0, -wh / 2 - 0.022, T * 0.55 + 0.1] }), 1);
    add(wg, sill, M.oak, { name: 'sill' });
    ctx.anchors.sill = new THREE.Vector3((win.x0 + win.x1) / 2, win.y0, z0 + 0.1);

    // venetian blind, half raised
    const bl = group(wg, { p: [0, wh / 2 - 0.04, 0.085] });
    add(bl, rbox(ww - 0.02, 0.04, 0.05, 0.006, 2), M.white);
    const slats = [];
    const nSl = 17;
    for (let i = 0; i < nSl; i++) {
      const y = -0.045 - i * 0.03, tilt = 0.62 + Math.sin(i * 1.7) * 0.03;
      const s = rbox(ww - 0.05, 0.0025, 0.028, 0.001, 1);
      slats.push(xf(s, { p: [Math.sin(i * 2.3) * 0.002, y, 0], r: [tilt, 0, Math.sin(i * 3.1) * 0.004] }));
    }
    slats.push(xf(rbox(ww - 0.05, 0.016, 0.03, 0.004, 1), { p: [0, -0.045 - nSl * 0.03, 0] }));
    for (const cx of [-ww / 2 + 0.25, 0, ww / 2 - 0.25]) slats.push(xf(cyl(0.0012, 0.0012, nSl * 0.03 + 0.05, 5), { p: [cx, -0.02 - nSl * 0.015, 0.012] }));
    add(bl, merge(slats), M.whiteMatte);
    // pull cord
    add(bl, cyl(0.0015, 0.0015, 0.9, 5), M.whiteMatte, { p: [ww / 2 - 0.08, -0.47, 0.02] });
    add(bl, lathe([[0.001, 0], [0.008, 0.005], [0.006, 0.03], [0.001, 0.034]], 10), M.oak, { p: [ww / 2 - 0.08, -0.95, 0.02] });
  }

  // ---------- door (right wall, near the front) ----------
  {
    const dg = group(room, { name: 'door', p: [x1 - 0.001, 0, 2.15], r: [0, -Math.PI / 2, 0] }); // local +z faces into the room
    const dw = 0.86, dh = 2.04;
    // casing
    const cas = [];
    cas.push(xf(rbox(0.09, dh + 0.09, 0.03, 0.008, 2), { p: [-dw / 2 - 0.045, dh / 2 + 0.045, 0.015] }));
    cas.push(xf(rbox(0.09, dh + 0.09, 0.03, 0.008, 2), { p: [dw / 2 + 0.045, dh / 2 + 0.045, 0.015] }));
    cas.push(xf(rbox(dw + 0.22, 0.1, 0.035, 0.008, 2), { p: [0, dh + 0.05, 0.017] }));
    add(dg, merge(cas), M.trim);
    // slab with recessed panels
    const doorMat = M.paint(0x2b3d4a, 0.5);
    add(dg, rbox(dw, dh, 0.04, 0.004, 2), doorMat, { p: [0, dh / 2, 0.012] });
    const panels = [];
    const panel = (w, h, x, y) => {
      panels.push(xf(rbox(w, h, 0.012, 0.006, 2), { p: [x, y, 0.034] }));
    };
    panel(0.3, 0.72, -0.19, 1.52); panel(0.3, 0.72, 0.19, 1.52); panel(0.3, 0.62, -0.19, 0.72); panel(0.3, 0.62, 0.19, 0.72); panel(0.68, 0.22, 0, 0.22);
    add(dg, merge(panels), M.paint(0x324656, 0.5));
    // handle + lock plate
    add(dg, rbox(0.045, 0.2, 0.008, 0.003, 1), M.brass, { p: [dw / 2 - 0.075, 1.02, 0.036] });
    add(dg, cyl(0.011, 0.011, 0.05, 12), M.brass, { p: [dw / 2 - 0.075, 1.05, 0.062], r: [Math.PI / 2, 0, 0] });
    add(dg, rbox(0.12, 0.02, 0.02, 0.008, 2), M.brass, { p: [dw / 2 - 0.12, 1.05, 0.085] });
    // hinges
    for (const hy of [0.25, 1.02, 1.8]) add(dg, cyl(0.008, 0.008, 0.09, 8), M.brass, { p: [-dw / 2 - 0.004, hy, 0.036] });
    // mail slot (contact easter egg target)
    const slot = add(dg, rbox(0.26, 0.055, 0.01, 0.004, 1), M.brass, { p: [0, 1.12, 0.036], name: 'mailSlot' });
    add(dg, rbox(0.2, 0.018, 0.004, 0.002, 1), M.black, { p: [0, 1.12, 0.042] });
    ctx.anchors.door = new THREE.Vector3(x1 - 0.05, 1.2, 2.15);
    ctx.parts.door = dg; ctx.parts.mailSlot = slot;
    // door mat
    add(room, rbox(0.5, 0.012, 0.8, 0.005, 1), M.fabric(0x3a342c, { weave: 'pileN', scale: 6, n: 1.2 }), { p: [x1 - 0.42, 0.006, 2.15], cast: false });

    // light switch beside the door
    const sw = group(room, { p: [x1 - 0.001, 1.25, 1.52], r: [0, -Math.PI / 2, 0], name: 'lightSwitch' });
    add(sw, rbox(0.085, 0.125, 0.008, 0.006, 2), M.white, { p: [0, 0, 0.004] });
    const tog = add(sw, rbox(0.026, 0.05, 0.012, 0.004, 2), M.white, { p: [0, 0, 0.012], r: [0.25, 0, 0] });
    ctx.parts.lightSwitch = sw; ctx.parts.lightToggle = tog;
  }

  // ---------- rug ----------
  {
    const g = rbox(3.0, 0.014, 2.0, 0.006, 2).clone();
    // RoundedBox UVs are per face; remap the top to the whole pattern
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3.0 + 0.5, 0.5 - p.getZ(i) / 2.0);
    add(room, g, M.rug, { p: [0.75, 0.007, 0.55], r: [0, 0.035, 0], cast: false, name: 'rug' });
    // fringe
    const fr = [];
    for (let i = 0; i < 110; i++) {
      const z = -1.0 + (i / 109) * 2.0;
      for (const sx of [-1, 1]) fr.push(xf(box(0.06 + R() * 0.02, 0.003, 0.006), { p: [sx * (1.5 + 0.03), 0.004, z + R.range(-0.004, 0.004)], r: [0, R.range(-0.25, 0.25), 0] }));
    }
    add(room, merge(fr), M.paint(0xcdbf9f, 1), { p: [0.75, 0, 0.55], r: [0, 0.035, 0], cast: false });
  }

  // ---------- string lights along the back wall and round the corner ----------
  {
    const pegs = [[-3.55, 2.62, 1.3], [-3.55, 2.7, -0.4], [-3.55, 2.62, -2.2], [-3.5, 2.72, -2.95], [-2.2, 2.6, -2.95], [-0.6, 2.72, -2.95], [1.0, 2.6, -2.95], [2.2, 2.74, -2.95], [3.5, 2.62, -2.95], [3.55, 2.72, -1.6], [3.55, 2.6, -0.2]];
    const pts = [], bulbs = [];
    for (let i = 0; i < pegs.length - 1; i++) {
      const a = new THREE.Vector3(...pegs[i]), b = new THREE.Vector3(...pegs[i + 1]);
      const n = Math.round(a.distanceTo(b) / 0.085);
      for (let k = 0; k < n; k++) {
        const u = k / n, p = a.clone().lerp(b, u);
        p.y -= Math.sin(Math.PI * u) * 0.16 * (a.distanceTo(b) / 1.6);
        pts.push(p);
        if (k % 2 === 1) bulbs.push(p.clone());
      }
    }
    pts.push(new THREE.Vector3(...pegs[pegs.length - 1]));
    add(room, tube(pts, 0.0035, 5, pts.length * 2), M.rubber, { cast: false });
    const bulbGeo = lathe([[0.0001, -0.03], [0.011, -0.022], [0.014, -0.012], [0.009, 0], [0.006, 0.002]], 10, true, 3);
    const sockGeo = cyl(0.007, 0.007, 0.014, 8);
    const im = new THREE.InstancedMesh(bulbGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), bulbs.length);
    const is = new THREE.InstancedMesh(sockGeo, M.rubber, bulbs.length);
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    const phases = [];
    bulbs.forEach((b, i) => {
      m4.makeTranslation(b.x, b.y - 0.012, b.z); im.setMatrixAt(i, m4);
      m4.makeTranslation(b.x, b.y - 0.004, b.z); is.setMatrixAt(i, m4);
      phases.push(R() * TAU);
      im.setColorAt(i, col.setRGB(3.2, 1.9, 0.75));
    });
    im.castShadow = false; is.castShadow = false;
    room.add(im, is);
    // a halo on every third bulb
    const halos = [];
    bulbs.forEach((b, i) => { if (i % 2 === 0) halos.push(glow(room, 0xffb060, 0.22, [b.x, b.y - 0.015, b.z], 0.5)); });
    // three soft lights standing in for the whole string
    const sl = [];
    for (const p of [[-3.1, 2.45, -0.5], [-0.8, 2.5, -2.6], [2.9, 2.45, -1.6]]) {
      const l = new THREE.PointLight(0xffa85a, 3.2, 5.5, 1.8); l.position.set(...p); room.add(l); sl.push(l);
    }
    ctx.lights.string = { bulbs: im, halos, lights: sl, phases, on: true };
    ctx.tick((t) => {
      const S = ctx.lights.string, k = S.on ? 1 : 0;
      for (let i = 0; i < bulbs.length; i++) {
        const tw = 0.88 + 0.12 * Math.sin(t * 1.3 + S.phases[i]) * Math.sin(t * 0.37 + S.phases[i] * 2.1);
        const party = ctx.state.party ? 1 : 0;
        if (party) col.setHSL((i * 0.07 + t * 0.25) % 1, 1, 0.55).multiplyScalar(3.2 * k); else col.setRGB(3.2 * tw * k, 1.9 * tw * k, 0.75 * tw * k);
        im.setColorAt(i, col);
      }
      im.instanceColor.needsUpdate = true;
    });
  }

  // ---------- base lighting ----------
  {
    const hemi = new THREE.HemisphereLight(new THREE.Color(0.30, 0.38, 0.62), new THREE.Color(0.30, 0.2, 0.13), 0.42);
    scene.add(hemi);
    const moon = new THREE.DirectionalLight(new THREE.Color(0.62, 0.74, 1.0), 2.4);
    moon.position.set(4.6, 5.4, -8.2);
    moon.target.position.set(0.9, 0.0, 0.6);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    const sc = moon.shadow.camera; sc.left = -5.2; sc.right = 5.2; sc.top = 5.2; sc.bottom = -5.2; sc.near = 2; sc.far = 18;
    moon.shadow.bias = -0.0004; moon.shadow.normalBias = 0.03; moon.shadow.radius = 3.5;
    scene.add(moon, moon.target);
    ctx.lights.hemi = hemi; ctx.lights.moon = moon;
  }

  // ---------- the void outside ----------
  {
    const [c, x] = canvas(512, 512);
    const g = x.createRadialGradient(256, 256, 30, 256, 256, 256);
    g.addColorStop(0, 'rgba(46,58,92,0.9)'); g.addColorStop(0.35, 'rgba(24,30,52,0.55)'); g.addColorStop(0.7, 'rgba(10,12,22,0.2)'); g.addColorStop(1, 'rgba(6,7,12,0)');
    x.fillStyle = g; x.fillRect(0, 0, 512, 512);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), new THREE.MeshBasicMaterial({ map: tex(c, { wrap: false }), transparent: true, depthWrite: false, fog: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = -0.44; m.renderOrder = -5;
    scene.add(m);
  }
}

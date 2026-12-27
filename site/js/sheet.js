// sheet.js: a sheet of stamps you can tear apart. Raw WebGL2, no libraries.
// Every stamp is its own little cloth; neighbours are joined along the perforations by links that
// snap when pulled hard enough. World units are CSS pixels: x right, y down, z toward the viewer.
const NX = 5, NY = 6, VX = NX + 1, VY = NY + 1, NV = VX * VY;

export function startSheet({ host, canvas, stamps, layout, onTear, onOpen, onEmpty }) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, stencil: true, premultipliedAlpha: true, powerPreference: 'low-power' });
  if (!gl) return null;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, `#version 300 es
  in vec3 p; in vec3 n; in vec2 uv; uniform vec2 res; uniform float shadow; out vec2 u; out float l; out vec3 nn;
  void main(){ vec3 q=p; if(shadow>.5){ float h=max(p.z,0.)+7.; q.xy+=vec2(h*.45,h*.8); q.z=-60.; }
    float w=1.-q.z/1700.; vec2 c=res*vec2(.62,.45); vec2 s=(q.xy-c)/w+c; u=uv; nn=n;
    l=dot(normalize(n),normalize(vec3(-.42,-.55,.9))); gl_Position=vec4(s.x/res.x*2.-1.,1.-s.y/res.y*2.,-q.z/3000.,1.); }`));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `#version 300 es
  precision highp float; in vec2 u; in float l; in vec3 nn; uniform sampler2D t; uniform float shadow; out vec4 o;
  void main(){ vec4 c=texture(t,u); if(c.a<.45) discard; if(shadow>.5){ o=vec4(.16,.05,.02,1.)*.26; return; }
    float k=l; if(!gl_FrontFacing){ c=vec4(.93,.9,.83,1.); k=-l; }
    float d=clamp(.42+k*.74,.35,1.12); o=vec4(min(c.rgb*d,vec3(1.)),1.); }`));
  gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr)); gl.useProgram(pr);
  gl.frontFace(gl.CW); const U = (n) => gl.getUniformLocation(pr, n), uRes = U('res'), uSh = U('shadow');
  ['p', 'n', 'uv'].forEach((n) => gl.enableVertexAttribArray(gl.getAttribLocation(pr, n)));

  let L, S = [], P, Q, I, N, links = [], seams = [], pins = [], W = 0, H = 0, dpr = 1, born = 0, alive = 0;
  const vb = gl.createBuffer(), nb = gl.createBuffer(), ub = gl.createBuffer(), ib = gl.createBuffer(), texs = new Map(), lives = [];

  function texture(s) {
    if (texs.has(s.id)) return texs.get(s.id);
    const t = gl.createTexture(); texs.set(s.id, t); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 253, 247, 255]));
    const up = (src, first) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); if (first) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); } };
    const im = new Image(); im.onload = () => { up(im, true); if (s.video) goLive(s, im, up); }; im.src = s.src;
    return t;
  }
  // a stamp with a film playing in it: the clip is painted under the value and the native title
  function goLive(s, im, up) {
    const v = document.createElement('video'); Object.assign(v, { src: s.video, muted: true, loop: true, playsInline: true, preload: 'auto' });
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = im.width; c.height = im.height; const [aw, ah] = [324, 358];
    lives.push({ v, last: -1, draw() { if (v.readyState < 2 || v.currentTime === this.last) return; this.last = v.currentTime;
      g.clearRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0); const k = Math.max(aw / v.videoWidth, ah / v.videoHeight), w = aw / k, h = ah / k;
      g.drawImage(v, (v.videoWidth - w) / 2, (v.videoHeight - h) / 2, w, h, 22, 22, aw, ah);
      g.drawImage(im, 22, 22, 104, 76, 22, 22, 104, 76); if (s.tag) g.drawImage(im, 346 - s.tag, 34, s.tag - 12, 34, 346 - s.tag, 34, s.tag - 12, 34); up(c); } });
    v.play().catch(() => {});
  }

  const vid = (s, x, y) => s * NV + y * VX + x;
  function build() {
    L = layout(); const list = stamps.slice(0, L.cols * L.rows), n = list.length; alive = n;
    const sw = L.w / L.cols, st = sw * 1.25; L.sw = sw; L.sh = st;
    P = new Float32Array(n * NV * 3); Q = new Float32Array(n * NV * 3); N = new Float32Array(n * NV * 3);
    const uv = new Float32Array(n * NV * 2), idx = []; links = []; seams = []; pins = []; S = [];
    const dx = sw / NX, dy = st / NY;
    list.forEach((s, i) => {
      const c = i % L.cols, r = (i / L.cols) | 0;
      S.push({ ...s, i, c, r, tex: texture(s), free: false, gone: false, loose: 0 });
      for (let y = 0; y < VY; y++) for (let x = 0; x < VX; x++) {
        const v = vid(i, x, y), X = L.x + c * sw + x * dx, Y = L.y + r * st + y * dy, k = v * 3, f = (Y - L.y) / (st * L.rows);
        // it arrives folded up at the top and drops open
        P[k] = Q[k] = X; P[k + 1] = Q[k + 1] = L.settled ? Y : L.y + (Y - L.y) * 0.16; P[k + 2] = Q[k + 2] = L.settled ? 0 : Math.abs(((f * L.rows * 2) % 2) - 1) * 70 + f * 30;
        uv[v * 2] = x / NX; uv[v * 2 + 1] = y / NY;
        if (x < NX) links.push([v, v + 1, dx, 1]); if (y < NY) links.push([v, v + VX, dy, 1]);
        if (x < NX && y < NY) { const d = Math.hypot(dx, dy); links.push([v, v + VX + 1, d, 0.8], [v + 1, v + VX, d, 0.8]); idx.push(v, v + 1, v + VX, v + 1, v + VX + 1, v + VX); }
        if (x < NX - 1) links.push([v, v + 2, dx * 2, 0.32]); if (y < NY - 1) links.push([v, v + VX * 2, dy * 2, 0.32]);
      }
    });
    list.forEach((s, i) => { const c = i % L.cols, r = (i / L.cols) | 0;
      if (c < L.cols - 1 && i + 1 < n) for (let y = 0; y < VY; y++) seams.push({ a: vid(i, NX, y), b: vid(i + 1, 0, y), i, j: i + 1 });
      if (i + L.cols < n) for (let x = 0; x < VX; x++) seams.push({ a: vid(i, x, NY), b: vid(i + L.cols, x, 0), i, j: i + L.cols }); });
    for (let c = 0; c < L.cols; c++) [0, NX].forEach((x) => { const v = vid(c, x, 0); if (x === 0 || c === L.cols - 1) pins.push({ v, x: P[v * 3], y: P[v * 3 + 1], s: c }); });
    I = new Uint16Array(idx);
    gl.bindBuffer(gl.ARRAY_BUFFER, ub); gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'uv'), 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);
    born = 0; host.dispatchEvent(new CustomEvent('sheet:pins', { detail: pins.map((p) => [p.x, p.y]) }));
  }

  // ---------- physics ----------
  const drag = { s: -1, x: 0, y: 0, w: null, sx: 0, sy: 0, t: 0, moved: 0 }, ptr = { x: -1e4, y: -1e4, vx: 0, vy: 0 };
  const seamCount = (i) => seams.reduce((k, s) => k + (s.i === i || s.j === i ? 1 : 0), 0);
  function detach(i) {
    const s = S[i]; if (s.free) return; if (seamCount(i) || pins.some((p) => p.s === i)) return;
    s.free = true; onTear && onTear(s);
  }
  // A sharp pull snaps the perforations by strain (below). A slow one has little strain, because the sheet just
  // folds along with the hand, so past a point the holes part one by one, starting on the side being left behind.
  function unzip() {
    const mine = seams.filter((s) => s.i === drag.s || s.j === drag.s), keep = Math.ceil(drag.total * Math.max(0, 1 - (drag.moved - L.sw * 0.7) / (L.sw * 0.9)));
    if (mine.length > keep) { const ux = drag.x - drag.sx, uy = drag.y - drag.sy, at = (s) => { const v = (s.i === drag.s ? s.a : s.b) % NV; return (v % VX) / NX * L.sw * ux + ((v / VX) | 0) / NY * L.sh * uy; };
      const s = mine.reduce((a, b) => (at(b) < at(a) ? b : a)); seams.splice(seams.indexOf(s), 1); detach(s.i); detach(s.j); }
    if (!keep) { const k = pins.findIndex((p) => p.s === drag.s); if (k >= 0) { pins.splice(k, 1); detach(drag.s); } }
  }
  function step(dt) {
    born += dt; const n = S.length, g = 1500 * dt * dt, damp = born < 1.6 ? 0.965 : 0.982, T = born;
    for (let i = 0; i < n; i++) {
      const s = S[i]; if (s.gone) continue; const held = drag.s === i;
      let ax = 0, ay = 0, az = 0; if (s.free && !held) { const c = vid(i, 2, 3) * 3; const nx = N[c], ny = N[c + 1], nz = N[c + 2], vx = P[c] - Q[c], vy = P[c + 1] - Q[c + 1], vz = P[c + 2] - Q[c + 2], d = (vx * nx + vy * ny + vz * nz) * 0.11; ax = -nx * d; ay = -ny * d; az = -nz * d; }
      for (let v = i * NV; v < (i + 1) * NV; v++) {
        const k = v * 3, x = P[k], y = P[k + 1], z = P[k + 2];
        let fx = 0, fy = g * (s.free && !held ? 0.62 : 1), fz = 0;
        if (s.free && !held) { fx += ax; fy += ay; fz += az + Math.sin(T * 3 + i + y * 0.02) * 0.05; }
        else {
          fz += (Math.sin(T * 1.1 + x * 0.006 + y * 0.004) + Math.sin(T * 0.63 - x * 0.004)) * 0.035 - z * 0.0016;   // a slow draught
          const px = x - ptr.x, py = y - ptr.y, r2 = px * px + py * py; if (r2 < 26000 && !held && drag.s < 0) { const f = (1 - r2 / 26000); fz += f * 0.34; fx += ptr.vx * f * 0.012; fy += ptr.vy * f * 0.006; }
        }
        P[k] = x + (x - Q[k]) * damp + fx; P[k + 1] = y + (y - Q[k + 1]) * damp + fy; P[k + 2] = z + (z - Q[k + 2]) * damp + fz;
        Q[k] = x; Q[k + 1] = y; Q[k + 2] = z;
      }
    }
    if (drag.s >= 0 && drag.moved > L.sw * 0.7) unzip();
    for (let it = 0; it < 7; it++) {
      if (drag.s >= 0) { const b = drag.s * NV; for (let v = 0; v < NV; v++) { const w = drag.w[v].f * 0.5, k = (b + v) * 3; P[k] += (drag.x + drag.w[v].dx - P[k]) * w; P[k + 1] += (drag.y + drag.w[v].dy - P[k + 1]) * w; P[k + 2] += (46 - P[k + 2]) * w * 0.5; } }
      for (let l = 0; l < links.length; l++) {
        const [a, b, r, st] = links[l], i = a * 3, j = b * 3, dx = P[j] - P[i], dy = P[j + 1] - P[i + 1], dz = P[j + 2] - P[i + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, f = (d - r) / d * 0.5 * st;
        P[i] += dx * f; P[i + 1] += dy * f; P[i + 2] += dz * f; P[j] -= dx * f; P[j + 1] -= dy * f; P[j + 2] -= dz * f;
      }
      for (let l = seams.length - 1; l >= 0; l--) {
        const s = seams[l], i = s.a * 3, j = s.b * 3, dx = P[j] - P[i], dy = P[j + 1] - P[i + 1], dz = P[j + 2] - P[i + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (it === 0 && drag.s >= 0 && (s.i === drag.s || s.j === drag.s) && d > L.sw * 0.055) { seams.splice(l, 1); detach(s.i); detach(s.j); continue; }
        P[i] += dx * 0.5; P[i + 1] += dy * 0.5; P[i + 2] += dz * 0.5; P[j] -= dx * 0.5; P[j + 1] -= dy * 0.5; P[j + 2] -= dz * 0.5;
      }
      for (let l = pins.length - 1; l >= 0; l--) { const p = pins[l], k = p.v * 3;
        if (it === 0 && drag.s === p.s && Math.hypot(P[k] - p.x, P[k + 1] - p.y) > L.sw * 0.16) { pins.splice(l, 1); detach(p.s); continue; }
        P[k] = p.x; P[k + 1] = p.y; P[k + 2] = 0; }
    }
    for (const s of S) if (s.free && !s.gone && drag.s !== s.i) { let top = 1e9; for (let v = s.i * NV; v < (s.i + 1) * NV; v += 5) top = Math.min(top, P[v * 3 + 1]); if (top > H + 60) { s.gone = true; if (!--alive) onEmpty && onEmpty(); } }
    ptr.vx *= 0.86; ptr.vy *= 0.86;
  }
  function normals() {
    N.fill(0);
    for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const k of [a, b, c]) { N[k] += x; N[k + 1] += y; N[k + 2] += z; } }
    for (let k = 0; k < N.length; k += 3) { const l = Math.hypot(N[k], N[k + 1], N[k + 2]) || 1; N[k] /= l; N[k + 1] /= l; N[k + 2] /= l; }
  }
  function draw() {
    lives.forEach((v) => v.draw()); normals();
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.uniform2f(uRes, W, H);
    gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, P, gl.DYNAMIC_DRAW); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, nb); gl.bufferData(gl.ARRAY_BUFFER, N, gl.DYNAMIC_DRAW); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'n'), 3, gl.FLOAT, false, 0, 0);
    const per = NX * NY * 6, each = (f) => { for (const s of S) if (!s.gone && f(s)) { gl.bindTexture(gl.TEXTURE_2D, s.tex); gl.drawElements(gl.TRIANGLES, per, gl.UNSIGNED_SHORT, s.i * per * 2); } };
    // shadows once per pixel (stencil), then the paper
    gl.uniform1f(uSh, 1); gl.disable(gl.DEPTH_TEST); gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); gl.disable(gl.BLEND); each(() => true);
    gl.disable(gl.STENCIL_TEST); gl.uniform1f(uSh, 0); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); each((s) => !s.free);
    // a torn stamp casts its own shadow on the sheet and always sits above it
    for (const s of S) if (s.free && !s.gone) { gl.clear(gl.DEPTH_BUFFER_BIT); gl.bindTexture(gl.TEXTURE_2D, s.tex); gl.drawElements(gl.TRIANGLES, per, gl.UNSIGNED_SHORT, s.i * per * 2); }
  }

  // ---------- pointer ----------
  function hit(x, y) {
    const inT = (a, b, c) => { const s = (p, q) => (P[q * 3] - P[p * 3]) * (y - P[p * 3 + 1]) - (P[q * 3 + 1] - P[p * 3 + 1]) * (x - P[p * 3]); const d = s(a, b), e = s(b, c), f = s(c, a); return (d >= 0 && e >= 0 && f >= 0) || (d <= 0 && e <= 0 && f <= 0); };
    const order = [...S].sort((a, b) => b.free - a.free), per = NX * NY * 6;
    for (const s of order) if (!s.gone) for (let t = s.i * per; t < (s.i + 1) * per; t += 3) if (inT(I[t], I[t + 1], I[t + 2])) return s.i;
    return -1;
  }
  const loc = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const blocked = (e) => e.target.closest('a,button,input,textarea,label');
  host.addEventListener('pointerdown', (e) => {
    if (e.button || blocked(e) || !S.length) return; const [x, y] = loc(e), i = hit(x, y); if (i < 0) return;
    if (e.pointerType === 'mouse') e.preventDefault(); host.setPointerCapture(e.pointerId);
    const b = i * NV, R = L.sw * 0.62; drag.w = []; for (let v = 0; v < NV; v++) { const dx = P[(b + v) * 3] - x, dy = P[(b + v) * 3 + 1] - y; drag.w.push({ dx, dy, f: Math.max(0, 1 - Math.hypot(dx, dy) / R) ** 1.3 }); }
    Object.assign(drag, { s: i, total: seamCount(i), x, y, sx: x, sy: y, t: performance.now(), moved: 0 }); host.classList.add('grabbing');
  });
  host.addEventListener('pointermove', (e) => {
    const [x, y] = loc(e); ptr.vx = x - ptr.x; ptr.vy = y - ptr.y; if (Math.abs(ptr.vx) > 200) ptr.vx = ptr.vy = 0; ptr.x = x; ptr.y = y;
    if (drag.s >= 0) { drag.x = x; drag.y = y; drag.moved = Math.max(drag.moved, Math.hypot(x - drag.sx, y - drag.sy)); } else if (e.pointerType === 'mouse') host.classList.toggle('can-grab', !blocked(e) && hit(x, y) >= 0);
  });
  const up = (e) => { if (drag.s < 0) return; const s = S[drag.s], tap = e.type === 'pointerup' && drag.moved < 7 && performance.now() - drag.t < 450; drag.s = -1; host.classList.remove('grabbing'); if (tap && !s.free) onOpen && onOpen(s); };
  host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up); host.addEventListener('pointerleave', () => { ptr.x = ptr.y = -1e4; });

  // ---------- running ----------
  function resize(force) {
    const r = host.getBoundingClientRect(), w = Math.round(r.width), h = Math.round(r.height); if (!force && w === W && Math.abs(h - H) < 90) return;
    W = w; H = h; dpr = Math.min(devicePixelRatio || 1, 2); canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.width = W + 'px'; canvas.style.height = H + 'px'; build();
  }
  let run = false, last = 0, acc = 0, raf = 0;
  const tick = (t) => { if (!run) return; raf = requestAnimationFrame(tick); const d = Math.min(0.05, (t - last) / 1000 || 0.016); last = t; acc += d; let k = 0; while (acc >= 1 / 120 && k++ < 5) { step(1 / 120); acc -= 1 / 120; } if (k >= 5) acc = 0; draw(); };
  const play = (on) => { if (on === run) return; run = on; lives.forEach(({ v }) => (on ? v.play().catch(() => {}) : v.pause())); if (on) { last = performance.now(); raf = requestAnimationFrame(tick); } else cancelAnimationFrame(raf); };
  resize(true); new ResizeObserver(() => resize(false)).observe(host);
  let seen = true; const vis = () => play(seen && !document.hidden);
  new IntersectionObserver((e) => { seen = e[0].isIntersecting; vis(); }).observe(host); document.addEventListener('visibilitychange', vis); vis();
  return { reset() { build(); }, get left() { return alive; }, step, draw, debug: () => ({ seams: seams.length, pins: pins.length, free: S.filter((s) => s.free).map((s) => s.id), P, S, L }) };
}

// KarasuCam engine.
// Cuts the person out of a webcam frame by comparing it with a photo of the
// empty room, then breaks them apart into a flock of crows (and back again).
// Pure canvas 2D, no network, no libraries.
(() => {
  'use strict';
  const K = (globalThis.Karasu = globalThis.Karasu || {});
  if (K.Engine) return;

  const WORK = 256;            // width of the low-res mask
  const MAX_OUT = 1280;        // output never wider than this
  const MAX_CROWS = 900;

  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
  const sstep = (a, b, t) => { t = clamp01((t - a) / (b - a)); return t * t * (3 - 2 * t); };
  const rand = (a, b) => a + Math.random() * (b - a);
  const even = (v) => Math.max(2, Math.round(v / 2) * 2);

  // ---------------------------------------------------------------- settings
  K.opts = { dur: 1800, crows: 320, thresh: 38, v: 2 };
  try {
    const s = JSON.parse(localStorage.getItem('karasu.opts') || '{}');
    if (s.dur >= 800 && s.dur <= 4000) K.opts.dur = s.dur;
    // v2 raised the flock size a lot; ignore the small counts saved by v1
    if (s.v === 2 && s.crows >= 50 && s.crows <= 700) K.opts.crows = s.crows;
    if (s.thresh >= 15 && s.thresh <= 90) K.opts.thresh = s.thresh;
  } catch (e) { /* storage blocked */ }
  K.setOpt = (k, v) => {
    K.opts[k] = v;
    try { localStorage.setItem('karasu.opts', JSON.stringify(K.opts)); } catch (e) { /* ignore */ }
  };

  // ------------------------------------------------- empty room, kept locally
  K.saveRoom = (canvas) => {
    try {
      const w = Math.min(960, canvas.width), h = even((w * canvas.height) / canvas.width);
      const c = mk(w, h);
      c.getContext('2d').drawImage(canvas, 0, 0, w, h);
      localStorage.setItem('karasu.room', c.toDataURL('image/jpeg', 0.7));
    } catch (e) { /* too big or blocked: fine, it just will not survive a reload */ }
  };
  K.loadRoom = () => new Promise((res) => {
    let url = null;
    try { url = localStorage.getItem('karasu.room'); } catch (e) { /* ignore */ }
    if (!url) return res(null);
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = url;
  });
  K.forgetRoom = () => { try { localStorage.removeItem('karasu.room'); } catch (e) { /* ignore */ } };

  // artwork lives in art.js (loaded first)
  const A = () => K.Art.build();
  const ARTW = 256;   // sprite canvas size in art.js

  // ------------------------------------------------------------- mask helpers
  function boxBlur(a, tmp, w, h, r) {
    const k = 1 / (2 * r + 1);
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let s = 0;
      for (let x = -r; x <= r; x++) s += a[row + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x++) {
        tmp[row + x] = s * k;
        s += a[row + Math.min(w - 1, x + r + 1)] - a[row + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let y = -r; y <= r; y++) s += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y++) {
        a[y * w + x] = s * k;
        s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
      }
    }
  }

  // ------------------------------------------------------------------ engine
  class Engine {
    constructor(source) {
      this.src = source;
      const sw = source.videoWidth || source.width || 1280;
      const sh = source.videoHeight || source.height || 720;
      const sc = Math.min(1, MAX_OUT / sw);
      this.W = even(sw * sc);
      this.H = even(sh * sc);
      this.WW = Math.min(WORK, this.W);
      this.HH = even((this.WW * this.H) / this.W);
      const { W, H, WW, HH } = this;

      this.canvas = mk(W, H);
      this.ctx = this.canvas.getContext('2d');
      this.layer = mk(W, H);
      this.lctx = this.layer.getContext('2d');
      this.room = mk(W, H);
      this.hasRoom = false;
      this.small = mk(WW, HH);
      this.sctx = this.small.getContext('2d', { willReadFrequently: true });
      this.visC = mk(WW, HH);
      this.visImg = this.visC.getContext('2d').createImageData(WW, HH);
      this.darkC = mk(WW, HH);
      this.darkImg = this.darkC.getContext('2d').createImageData(WW, HH);
      for (let i = 0; i < WW * HH; i++) {
        this.visImg.data[i * 4] = this.visImg.data[i * 4 + 1] = this.visImg.data[i * 4 + 2] = 255;
        this.darkImg.data[i * 4] = 6; this.darkImg.data[i * 4 + 1] = 6; this.darkImg.data[i * 4 + 2] = 10;
      }

      const n = (this.n = WW * HH);
      this.bin = new Uint8Array(n);
      this.fa = new Float32Array(n);
      this.fb = new Float32Array(n);
      this.mask = new Float32Array(n);
      this.labels = new Int32Array(n);
      this.stack = new Int32Array(n);
      this.cellOf = new Int32Array(n);
      this.jit = new Float32Array(n);
      for (let i = 0; i < n; i++) this.jit[i] = Math.random() * 2 - 1;
      this.roomSmall = null;
      this.maskFrames = 0;

      this.state = 'live';     // live | vanishing | gone | returning
      this.t0 = 0;
      this.cells = null;
      this.crows = [];
      this.feathers = [];
      this.puffs = [];
      this.last = performance.now();
      this.timer = null;
      this.onFrame = null;
      this.onState = null;
    }

    start() {
      if (this.timer) return;
      this.timer = setInterval(() => this.frame(), 1000 / 30);
      this.frame();
    }
    stop() { clearInterval(this.timer); this.timer = null; }

    ready() {
      const s = this.src;
      return s.readyState === undefined || s.readyState >= 2;
    }

    setRoom(img) {
      this.room.getContext('2d').drawImage(img, 0, 0, this.W, this.H);
      this.sctx.drawImage(this.room, 0, 0, this.WW, this.HH);
      this.roomSmall = this.sctx.getImageData(0, 0, this.WW, this.HH).data.slice();
      this.hasRoom = true;
      this.maskFrames = 0;
    }

    // average a dozen frames so camera grain does not end up in the photo
    async captureRoom(frames = 12) {
      const { W, H } = this;
      const g = mk(W, H).getContext('2d', { willReadFrequently: true });
      const acc = new Float32Array(W * H * 3);
      for (let f = 0; f < frames; f++) {
        g.drawImage(this.src, 0, 0, W, H);
        const d = g.getImageData(0, 0, W, H).data;
        for (let i = 0, j = 0; i < d.length; i += 4, j += 3) { acc[j] += d[i]; acc[j + 1] += d[i + 1]; acc[j + 2] += d[i + 2]; }
        await new Promise((r) => setTimeout(r, 40));
      }
      const out = g.createImageData(W, H);
      for (let i = 0, j = 0; i < out.data.length; i += 4, j += 3) {
        out.data[i] = acc[j] / frames; out.data[i + 1] = acc[j + 1] / frames; out.data[i + 2] = acc[j + 2] / frames; out.data[i + 3] = 255;
      }
      g.putImageData(out, 0, 0);
      this.setRoom(g.canvas);
      K.saveRoom(this.room);
      this.setState('live');
    }

    setState(s) { this.state = s; if (this.onState) try { this.onState(s); } catch (e) { /* ignore */ } }

    // 'noroom' | 'busy' | 'vanishing' | 'returning'
    // heavy artwork is drawn once, on the first snap, not while the call starts
    prepare() {
      A();
      if (!this.plume) {
        this.plume = K.plumage(this.W, this.H);
        this.dk = mk(this.W, this.H);
        this.dkctx = this.dk.getContext('2d');
      }
    }

    toggle() {
      if (!this.hasRoom) return 'noroom';
      this.prepare();
      if (this.state === 'live') { this.t0 = performance.now(); this.cells = null; this.setState('vanishing'); return 'vanishing'; }
      if (this.state === 'gone') { this.t0 = performance.now(); this.cells = null; this.setState('returning'); return 'returning'; }
      return 'busy';
    }

    // ------------------------------------------------ who is the person?
    computeMask(d) {
      const { WW, HH, n, roomSmall: R, bin, fa, fb, labels, stack, mask } = this;

      // the camera's auto-exposure drifts: estimate a per-channel gain from
      // the pixels that still look like the room, and undo it
      let g0 = 1, g1 = 1, g2 = 1;
      for (let pass = 0; pass < 2; pass++) {
        let c0 = 0, c1 = 0, c2 = 0, r0 = 0, r1 = 0, r2 = 0;
        for (let i = 0; i < n; i += 2) {
          const j = i * 4;
          if (pass === 1 && Math.abs(d[j] - g0 * R[j]) + Math.abs(d[j + 1] - g1 * R[j + 1]) + Math.abs(d[j + 2] - g2 * R[j + 2]) > 60) continue;
          c0 += d[j]; c1 += d[j + 1]; c2 += d[j + 2];
          r0 += R[j]; r1 += R[j + 1]; r2 += R[j + 2];
        }
        const lim = (v) => Math.min(1.6, Math.max(0.6, v));
        if (r0 && r1 && r2) { g0 = lim(c0 / r0); g1 = lim(c1 / r1); g2 = lim(c2 / r2); }
      }

      // colour matters more than brightness: shadows change brightness only
      const T = K.opts.thresh;
      for (let i = 0; i < n; i++) {
        const j = i * 4;
        const r = d[j], gg = d[j + 1], b = d[j + 2];
        const R0 = R[j] * g0, G0 = R[j + 1] * g1, B0 = R[j + 2] * g2;
        const y = 0.299 * r + 0.587 * gg + 0.114 * b;
        const y0 = 0.299 * R0 + 0.587 * G0 + 0.114 * B0;
        const score = Math.abs(y - y0) * 0.55 + (Math.abs(b - y - (B0 - y0)) + Math.abs(r - y - (R0 - y0))) * 1.2;
        fa[i] = score > T ? 1 : 0;
      }

      // open (kill speckle) then close (join the pieces of the body)
      boxBlur(fa, fb, WW, HH, 2);
      for (let i = 0; i < n; i++) fa[i] = fa[i] > 0.6 ? 1 : 0;
      boxBlur(fa, fb, WW, HH, 4);
      for (let i = 0; i < n; i++) bin[i] = fa[i] > 0.22 ? 1 : 0;

      // keep only the big blobs
      labels.fill(0);
      const sizes = [0];
      let id = 0;
      for (let s = 0; s < n; s++) {
        if (!bin[s] || labels[s]) continue;
        id++;
        let sp = 0, size = 0;
        stack[sp++] = s; labels[s] = id;
        while (sp) {
          const p = stack[--sp]; size++;
          const x = p % WW;
          if (x > 0 && bin[p - 1] && !labels[p - 1]) { labels[p - 1] = id; stack[sp++] = p - 1; }
          if (x < WW - 1 && bin[p + 1] && !labels[p + 1]) { labels[p + 1] = id; stack[sp++] = p + 1; }
          if (p >= WW && bin[p - WW] && !labels[p - WW]) { labels[p - WW] = id; stack[sp++] = p - WW; }
          if (p < n - WW && bin[p + WW] && !labels[p + WW]) { labels[p + WW] = id; stack[sp++] = p + WW; }
        }
        sizes.push(size);
      }
      let big = 0;
      for (let k = 1; k < sizes.length; k++) big = Math.max(big, sizes[k]);
      const keep = Math.max(n * 0.012, big * 0.2);
      for (let i = 0; i < n; i++) bin[i] = labels[i] && sizes[labels[i]] >= keep ? 1 : 0;

      // fill holes: background that cannot reach the frame edge is body
      labels.fill(0);
      let sp = 0;
      const seed = (p) => { if (!bin[p] && !labels[p]) { labels[p] = 1; stack[sp++] = p; } };
      for (let x = 0; x < WW; x++) { seed(x); seed((HH - 1) * WW + x); }
      for (let y = 0; y < HH; y++) { seed(y * WW); seed(y * WW + WW - 1); }
      while (sp) {
        const p = stack[--sp];
        const x = p % WW;
        if (x > 0) seed(p - 1);
        if (x < WW - 1) seed(p + 1);
        if (p >= WW) seed(p - WW);
        if (p < n - WW) seed(p + WW);
      }
      for (let i = 0; i < n; i++) fa[i] = bin[i] || !labels[i] ? 1 : 0;

      // soft edge, steadied over time
      boxBlur(fa, fb, WW, HH, 1);
      const k = this.maskFrames === 0 ? 1 : 0.55;
      for (let i = 0; i < n; i++) mask[i] += (fa[i] - mask[i]) * k;
      this.maskFrames++;
    }

    // ------------------------------------------------ split the body into cells, one crow each
    setupCells(vanish) {
      const { WW, HH, n, mask, cellOf, W, H } = this;
      let area = 0, sx = 0, sy = 0;
      for (let i = 0; i < n; i++) if (mask[i] > 0.5) { area++; sx += i % WW; sy += (i / WW) | 0; }
      const c = Math.max(3, Math.min(40, Math.round(Math.sqrt(Math.max(area, n * 0.05) / K.opts.crows))));
      const cols = Math.ceil(WW / c) + 2, rows = Math.ceil(HH / c) + 2;
      const nc = cols * rows;
      for (let y = 0; y < HH; y++) {
        // wobble the grid so pieces tear off in ragged chunks, not squares
        const ox = (Math.sin(y * 0.21) + Math.sin(y * 0.057 + 1.3)) * c * 0.3;
        for (let x = 0; x < WW; x++) {
          const oy = (Math.sin(x * 0.19 + 2) + Math.sin(x * 0.05)) * c * 0.3;
          const cx = Math.max(0, Math.min(cols - 1, Math.floor((x + ox) / c) + 1));
          const cy = Math.max(0, Math.min(rows - 1, Math.floor((y + oy) / c) + 1));
          cellOf[y * WW + x] = cy * cols + cx;
        }
      }
      const cArea = new Float32Array(nc), cX = new Float32Array(nc), cY = new Float32Array(nc);
      for (let i = 0; i < n; i++) {
        const m = mask[i];
        if (m < 0.5) continue;
        const k = cellOf[i];
        cArea[k]++; cX[k] += i % WW; cY[k] += (i / WW) | 0;
      }
      const px = W / WW, py = H / HH;
      const pcx = area ? (sx / area) * px : W / 2, pcy = area ? (sy / area) * py : H / 2;
      let top = HH, bot = 0;
      for (let i = 0; i < n; i += 3) if (mask[i] > 0.5) { const y = (i / WW) | 0; if (y < top) top = y; if (y > bot) bot = y; }
      const span = Math.max(1, bot - top);
      const cT = new Float32Array(nc), popped = new Uint8Array(nc);
      const lo = vanish ? 0.16 : 0.32, hi = vanish ? 0.86 : 0.93;
      // a ragged wave: head-first on the way out, feet-first on the way back,
      // bent by smooth noise so the front is torn, never a checkerboard
      const r1 = Math.random() * 6, r2 = Math.random() * 6;
      for (let k = 0; k < nc; k++) {
        const yy = cArea[k] ? (cY[k] / cArea[k] - top) / span : Math.random();
        const gx = k % cols, gy = (k / cols) | 0;
        const nz = 0.5 + 0.25 * (Math.sin(gx * 0.55 + r1) + Math.sin(gy * 0.45 + gx * 0.2 + r2));
        const bias = vanish ? yy : 1 - yy;
        cT[k] = lo + (hi - lo) * clamp01(0.55 * bias + 0.3 * nz + 0.15 * Math.random());
      }
      const minA = c * c * 0.3;
      const crowSize = Math.max(18, Math.min(150, c * px * 2.7));
      this.cells = { c, nc, cArea, cX, cY, cT, popped, minA, pcx, pcy, crowSize };

      if (!vanish) {
        // the flock flies in from outside and lands where each piece belongs
        let made = 0;
        for (let k = 0; k < nc && made < MAX_CROWS; k++) {
          if (cArea[k] < minA) continue;
          const tx = (cX[k] / cArea[k]) * px, ty = (cY[k] / cArea[k]) * py;
          this.spawnInCrow(tx, ty, cT[k], crowSize);
          made++;
        }
      }
    }

    // pick how we see a crow from where it is going: head-on if it flies at
    // the camera, side profile if it travels sideways, from below otherwise
    static viewFor(dx, dy, toCam) {
      if (toCam) return 'front';
      const l = Math.hypot(dx, dy) || 1;
      return Math.abs(dx / l) > 0.62 ? 'side' : 'top';
    }

    newCrow(o) {
      const F = A().FRAMES;
      return Object.assign({
        age: 0, ph: Math.random() * F, flap: rand(17, 25), seed: rand(0, 100),
        gT: rand(0.3, 0.8), gliding: false, px: 0, py: 0,
      }, o);
    }

    spawnOutCrow(k) {
      if (this.crows.length >= MAX_CROWS) return;
      const C = this.cells;
      const px = this.W / this.WW, py = this.H / this.HH;
      const x = (C.cX[k] / C.cArea[k]) * px, y = (C.cY[k] / C.cArea[k]) * py;
      const dx = x - C.pcx + rand(-30, 30), dy = y - C.pcy - C.crowSize * 1.2;
      const l = Math.hypot(dx, dy) || 1;
      const sp = rand(70, 170) * (this.W / 1280);
      const toCam = Math.random() < 0.18;
      const vx = (dx / l) * sp, vy = (dy / l) * sp - rand(20, 60);
      this.crows.push(this.newCrow({
        out: true, x, y, px: x, py: y, vx, vy,
        view: Engine.viewFor(vx, vy, toCam),
        size: C.crowSize * rand(0.75, 1.3), life: rand(1.7, 2.8),
        turn: rand(-1.3, 1.3), zv: toCam ? rand(1.0, 1.7) : rand(-0.3, 0.35),
      }));
      const nf = Math.random() < 0.3 ? 1 : 0;
      for (let i = 0; i < nf; i++) this.spawnFeather(x, y, C.crowSize);
    }

    spawnInCrow(tx, ty, cT, size) {
      const { W, H } = this;
      const dur = K.opts.dur / 1000;
      const a = rand(-Math.PI, Math.PI);
      const R = Math.hypot(W, H) * rand(0.6, 0.85);
      const fromCam = Math.random() < 0.22;
      const sx = W / 2 + Math.cos(a) * R, sy = H / 2 + Math.sin(a) * R * 0.8 - H * 0.2;
      const startU = rand(0, Math.max(0.02, cT - 0.3));
      const mx = (sx + tx) / 2 + rand(-0.25, 0.25) * W, my = (sy + ty) / 2 - rand(0.05, 0.3) * H;
      this.crows.push(this.newCrow({
        out: false, sx, sy, tx, ty, mx, my, x: sx, y: sy, ang: 0,
        view: fromCam ? 'top' : Engine.viewFor(tx - sx, ty - sy, false),
        start: startU * dur, arrive: cT * dur,
        size: size * rand(0.75, 1.25), big: fromCam ? rand(3, 5) : rand(1.3, 2.2),
      }));
    }

    spawnFeather(x, y, s) {
      if (this.feathers.length > 260) return;
      this.feathers.push({
        x: x + rand(-s * 0.3, s * 0.3), y, vx: rand(-70, 70), vy: rand(-80, -10),
        rot: rand(0, 6.28), vr: rand(-3, 3), spin: rand(0, 6.28), vs: rand(2, 6),
        s: s * rand(0.3, 0.5), age: 0, life: rand(2.4, 3.8), ph: rand(0, 6.28), k: (Math.random() * 3) | 0,
      });
    }

    spawnPuff(x, y, s) {
      if (this.puffs.length > 140) return;
      for (let i = 0; i < 2; i++) {
        this.puffs.push({ x: x + rand(-s, s) * 0.3, y: y + rand(-s, s) * 0.3, r: s * rand(0.5, 0.9), vx: rand(-25, 25), vy: rand(-35, -5), age: 0, life: rand(0.7, 1.3) });
      }
    }

    updateParticles(dt) {
      const W = this.W, H = this.H;
      const F = A().FRAMES, G = A().GLIDE, perRad = F / (Math.PI * 2);
      let w = 0;
      const cs = this.crows;
      for (let i = 0; i < cs.length; i++) {
        const c = cs[i];
        c.age += dt;
        // wing beats with occasional short glides (wings held out)
        c.gT -= dt;
        if (c.gT <= 0) {
          c.gliding = !c.gliding && c.out && c.view !== 'front' && Math.random() < 0.55;
          c.gT = c.gliding ? rand(0.22, 0.45) : rand(0.35, 0.9);
        }
        if (c.gliding) {
          const d = (((G - c.ph) % F) + F) % F;
          if (d > 0.25) c.ph = (c.ph + Math.min(d, c.flap * dt * perRad * 1.3)) % F;
        } else {
          c.ph = (c.ph + c.flap * dt * perRad) % F;
        }
        if (c.out) {
          c.px = c.x; c.py = c.y;
          // pick up speed and curl away
          const sp = 1 + (c.gliding ? 0.6 : 1.8) * dt;
          const T = performance.now() / 1000;
          const swirl = 1.5 * Math.sin(c.x * 0.0045 + c.y * 0.0035 + T * 1.2) + 0.8 * Math.sin(c.y * 0.006 - T * 0.8);
          const a = (c.turn * 0.45 + swirl) * dt;
          const vx = c.vx * Math.cos(a) - c.vy * Math.sin(a), vy = c.vx * Math.sin(a) + c.vy * Math.cos(a);
          c.vx = vx * sp; c.vy = vy * sp - (c.gliding ? 4 : 22) * dt;
          c.x += c.vx * dt; c.y += c.vy * dt;
          const sc = Math.exp(c.zv * c.age);
          const m = c.size * sc * 0.5;
          const off = c.x < -m || c.x > W + m || c.y < -m || c.y > H + m;
          if (c.age >= c.life || off) continue;
        } else if (c.age >= c.arrive) {
          if (Math.random() < 0.3) this.spawnFeather(c.tx, c.ty, c.size);
          continue;
        }
        cs[w++] = c;
      }
      cs.length = w;

      let f = 0;
      const fs = this.feathers;
      for (let i = 0; i < fs.length; i++) {
        const p = fs[i];
        p.age += dt;
        if (p.age >= p.life || p.y > H + 60) continue;
        p.vx *= 1 - 1.6 * dt;
        p.vy = Math.min(p.vy + 55 * dt, 45);
        const sway = Math.sin(p.age * 2.4 + p.ph);
        p.x += (p.vx + sway * 30) * dt;
        p.y += p.vy * (0.75 + 0.25 * Math.abs(sway)) * dt;
        p.rot += (p.vr * 0.4 + sway * 1.4) * dt;
        p.spin += p.vs * dt;
        fs[f++] = p;
      }
      fs.length = f;

      let q = 0;
      const ps = this.puffs;
      for (let i = 0; i < ps.length; i++) {
        const p = ps[i];
        p.age += dt;
        if (p.age >= p.life) continue;
        p.x += p.vx * dt; p.y += p.vy * dt;
        ps[q++] = p;
      }
      ps.length = q;
    }

    drawCrow(ctx, c, x, y, h, scale, alpha) {
      const art = A();
      const px = c.size * scale;
      const lv = px > 150 ? 0 : px > 72 ? 1 : 2;
      const size = ARTW >> lv;
      const spr = art[c.view][lv][(c.ph | 0) % art.FRAMES];
      const s = px / size;
      let fy = 1;
      if (c.view === 'side') {
        const vx = Math.cos(h), vy = Math.sin(h);
        const p = Math.max(-0.55, Math.min(0.55, Math.atan2(vy, Math.abs(vx))));
        if (vx >= 0) h = p; else { h = Math.PI - p; fy = -1; }
      } else if (c.view === 'front') {
        h = Math.sin(c.age * 2.1 + c.seed) * 0.22;     // only a little roll
      } else {
        fy = 0.8 + 0.2 * Math.cos(c.age * 2.3 + c.seed); // banking
      }
      const co = Math.cos(h) * s, si = Math.sin(h) * s;
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.setTransform(co, si, -si * fy, co * fy, x, y);
      ctx.drawImage(spr, -size / 2, -size / 2);
    }

    drawParticles() {
      const ctx = this.ctx, art = A();
      for (const p of this.puffs) {
        const u = p.age / p.life;
        const sc = (p.r / 64) * (0.6 + u * 1.6);
        ctx.globalAlpha = 0.75 * (1 - u) * Math.min(1, p.age * 10);
        ctx.setTransform(sc, 0, 0, sc, p.x, p.y);
        ctx.drawImage(art.puff, -64, -64);
      }
      for (const p of this.feathers) {
        const u = p.age / p.life;
        ctx.globalAlpha = Math.min(1, p.age * 4) * (1 - sstep(0.7, 1, u));
        const sc = p.s / 110, co = Math.cos(p.rot), si = Math.sin(p.rot);
        const sx = sc, sy = sc * (0.25 + 0.75 * Math.abs(Math.cos(p.spin)));   // tumbling
        ctx.setTransform(co * sx, si * sx, -si * sy, co * sy, p.x, p.y);
        ctx.drawImage(art.feathers[p.k], -64, -64);
      }
      // work out each crow's place, then paint far (small) ones first
      const list = [];
      for (const c of this.crows) {
        let x, y, h, scale, alpha;
        if (c.out) {
          x = c.x; y = c.y; h = Math.atan2(c.vy, c.vx);
          const emerge = 0.65 + 0.35 * sstep(0, 0.15, c.age);
          scale = emerge * Math.exp(c.zv * c.age);
          alpha = 1 - sstep(c.life - 0.45, c.life, c.age);
          if (c.zv < 0) alpha *= 0.9;
        } else {
          if (c.age < c.start) continue;
          const u = clamp01((c.age - c.start) / (c.arrive - c.start || 1e-3));
          const e = u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u);
          const a = 1 - e;
          x = a * a * c.sx + 2 * a * e * c.mx + e * e * c.tx;
          y = a * a * c.sy + 2 * a * e * c.my + e * e * c.ty;
          const dx = 2 * a * (c.mx - c.sx) + 2 * e * (c.tx - c.mx), dy = 2 * a * (c.my - c.sy) + 2 * e * (c.ty - c.my);
          if (Math.abs(dx) + Math.abs(dy) > 1e-3) c.ang = Math.atan2(dy, dx);
          h = c.ang;
          scale = c.big + (0.35 - c.big) * e;
          alpha = Math.min(1, u * 5);
        }
        list.push({ c, x, y, h, scale, alpha });
      }
      list.sort((p, q) => p.c.size * p.scale - q.c.size * q.scale);
      for (const d of list) {
        const c = d.c;
        this.drawCrow(ctx, c, d.x, d.y, d.h, d.scale, d.alpha);
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
    }

    transition(now) {
      const { WW, HH, W, H, n, ctx, mask, cellOf, jit } = this;
      const vanish = this.state === 'vanishing';
      const t = clamp01((now - this.t0) / K.opts.dur);

      this.sctx.drawImage(this.src, 0, 0, WW, HH);
      this.computeMask(this.sctx.getImageData(0, 0, WW, HH).data);
      if (!this.cells) this.setupCells(vanish);
      const C = this.cells;

      if (vanish) {
        for (let k = 0; k < C.nc; k++) {
          if (!C.popped[k] && C.cT[k] <= t) {
            C.popped[k] = 1;
            if (C.cArea[k] >= C.minA) this.spawnOutCrow(k);
          }
        }
      }

      // whole body goes ink-dark first, then each piece blackens fully and bursts
      const allDark = 0;
      const va = this.visImg.data, da = this.darkImg.data;
      for (let i = 0; i < n; i++) {
        const m = mask[i];
        const o = i * 4 + 3;
        if (m < 0.01) { va[o] = 0; da[o] = 0; continue; }
        const ct = C.cT[cellOf[i]] + jit[i] * 0.035;
        let vis, dk;
        if (vanish) {
          vis = 1 - sstep(ct - 0.01, ct + 0.01, t);
          dk = Math.max(allDark, sstep(ct - 0.07, ct - 0.015, t));
        } else {
          vis = sstep(ct - 0.01, ct + 0.01, t);
          dk = Math.max(allDark, 1 - sstep(ct + 0.01, ct + 0.09, t));
        }
        va[o] = m * vis * 255;
        da[o] = m * vis * dk * 255;
      }
      this.visC.getContext('2d').putImageData(this.visImg, 0, 0);
      this.darkC.getContext('2d').putImageData(this.darkImg, 0, 0);

      ctx.drawImage(this.room, 0, 0, W, H);
      const l = this.lctx;
      l.globalCompositeOperation = 'source-over';
      l.clearRect(0, 0, W, H);
      l.drawImage(this.src, 0, 0, W, H);
      l.globalCompositeOperation = 'destination-in';
      l.drawImage(this.visC, 0, 0, W, H);
      // the darkening is real plumage, so the body looks like it is made of feathers
      const dc = this.dkctx;
      dc.globalCompositeOperation = 'source-over';
      dc.clearRect(0, 0, W, H);
      dc.drawImage(this.darkC, 0, 0, W, H);
      dc.globalCompositeOperation = 'source-in';
      dc.drawImage(this.plume, 0, 0);
      l.globalCompositeOperation = 'source-atop';
      l.drawImage(this.dk, 0, 0);
      l.globalCompositeOperation = 'source-over';
      ctx.drawImage(this.layer, 0, 0);

      if (t >= 1) { this.cells = null; this.setState(vanish ? 'gone' : 'live'); }
    }

    frame() {
      if (!this.ready()) return;
      const now = performance.now();
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      const { ctx, W, H } = this;
      if (this.state === 'live' || !this.hasRoom) ctx.drawImage(this.src, 0, 0, W, H);
      else if (this.state === 'gone') ctx.drawImage(this.room, 0, 0, W, H);
      else this.transition(now);
      this.updateParticles(dt);
      if (this.crows.length || this.feathers.length || this.puffs.length) this.drawParticles();
      if (this.onFrame) this.onFrame();
    }
  }

  K.Engine = Engine;
})();

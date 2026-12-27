// board.js: a split-flap departures board for the agents. One quad; every flap is worked out in the shader.
import * as THREE from 'three';
const SET = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-&.,/:?+', COLS = 34, ROWS = 17;
export function makeBoard(L, items) {
  const cw = 64, ch = 88, N = 8, c = document.createElement('canvas'); c.width = cw * N; c.height = ch * Math.ceil(SET.length / N); const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.font = '700 74px Anek'; g.textAlign = 'center'; g.textBaseline = 'middle';
  [...SET].forEach((x, i) => { g.save(); g.translate((i % N + 0.5) * cw, (Math.floor(i / N) + 0.56) * ch); const w = g.measureText(x).width; g.scale(Math.min(1, 50 / Math.max(1, w)) * 0.96, 1); g.fillText(x, 0, 0); g.restore(); });
  const at = new THREE.CanvasTexture(c); at.anisotropy = 8; at.generateMipmaps = true; const D = new Float32Array(COLS * ROWS * 4), dt = new THREE.DataTexture(D, COLS, ROWS, THREE.RGBAFormat, THREE.FloatType); dt.magFilter = dt.minFilter = THREE.NearestFilter; dt.needsUpdate = true;
  const u = { at: { value: at }, d: { value: dt }, t: { value: 0 }, hot: { value: -1 }, sel: { value: -1 }, an: { value: Math.ceil(SET.length / N) } };
  const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 v; varying vec3 e; void main(){ v=uv; vec4 p=modelViewMatrix*vec4(position,1.); e=p.xyz; gl_Position=projectionMatrix*p; }', fragmentShader: `
    precision highp float; varying vec2 v; varying vec3 e; uniform sampler2D at, d; uniform float t, hot, sel, an; const vec2 G=vec2(${COLS}.,${ROWS}.);
    float ink(float c, vec2 q){ vec2 i=vec2(mod(c,${N}.),floor(c/${N}.)); vec2 p=(i+vec2(q.x,1.-q.y))/vec2(${N}.,an); p.y=1.-p.y; return texture2D(at,p).r; }
    void main(){ vec2 g=v*G; g.y=G.y-g.y; vec2 c=floor(g), q=fract(g); q.y=1.-q.y; vec4 s=texture2D(d,(c+.5)/G); float age=t-s.z, steps=s.w, rate=17.; float k=clamp(age*rate,0.,steps); float n=floor(k), f=fract(k); if(age*rate>=steps){ n=steps; f=0.; }
      float a=mod(s.x+n,${SET.length}.), b=mod(a+1.,${SET.length}.); if(n>=steps){ a=s.y; b=s.y; }
      vec2 z=(q-.5)/vec2(.90,.93)+.5; float inside=step(0.,z.x)*step(z.x,1.)*step(0.,z.y)*step(z.y,1.); vec2 r=abs(z-.5)*vec2(1.,1.33); float corner=smoothstep(.0,.02,.665+.5-.075-(r.x+r.y)); 
      float top=step(.5,z.y), w; float shade=1.;
      if(f<.5){ float h=1.-f*2.; if(top>.5){ float y=(z.y-.5)/max(h,.02); if(y<=.5){ w=ink(a,vec2(z.x,.5+y)); shade=.62+.38*h; } else { w=ink(b,z); shade=.55+.45*(1.-h); } } else w=ink(a,z); }
      else { float h=(f-.5)*2.; if(top>.5) w=ink(b,z); else { float y=(.5-z.y)/max(h,.02); if(y<=.5){ w=ink(b,vec2(z.x,.5-y)); shade=.7+.5*(1.-h); } else { w=ink(a,z); shade=.6; } } }
      float gap=smoothstep(.006,.014,abs(z.y-.5)); vec3 base=vec3(.028,.025,.034)*(1.+.55*z.y); base*=mix(1.,.86,step(z.y,.5)); vec3 amber=vec3(1.,.70,.24), pap=vec3(.98,.95,.88); float hd=step(c.y,.5); bool st=c.x>=${COLS - 11}.;
      vec3 col=hd>.5?amber:(st?amber:pap); float row=c.y-1.; float lit=(abs(row-hot)<.5||abs(row-sel)<.5)?1.:0.; if(lit>.5&&hd<.5){ base=vec3(.95,.62,.12); col=vec3(.05,.03,.07); }
      vec3 o=mix(base,col*(lit>.5?1.:1.05),smoothstep(.35,.62,w))*shade; o*=mix(.25,1.,gap); o=mix(vec3(.006),o,inside*corner); gl_FragColor=vec4(o,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(L.board.w, L.board.h), m); mesh.position.set(L.board.x, L.board.z, -L.board.y + 0.03);
  const cur = new Uint8Array(COLS * ROWS); let now = 0;
  const line = (r, s, delay = 0) => { s = s.toUpperCase().padEnd(COLS).slice(0, COLS); for (let i = 0; i < COLS; i++) { const k = Math.max(0, SET.indexOf(s[i])), o = r * COLS + i, n = (k - cur[o] + SET.length) % SET.length; if (!n) continue; const p = o * 4; D[p] = cur[o]; D[p + 1] = k; D[p + 2] = now + delay + i * 0.022; D[p + 3] = n; cur[o] = k; } dt.needsUpdate = true; };
  const st = (s) => ({ 'In production': 'Live', 'Live · self-hosted': 'Live', 'Live · client': 'Live', 'Built · internal': 'In house', 'Runs daily': 'Runs daily', 'Shipped reels': 'Shipped', 'On-device': 'On device', 'Client build': 'Delivered', 'Live · private': 'Live', Internal: 'In house' }[s] || s);
  const rows = items.map((i) => ({ id: i.id, s: i.title.replace(' · ', ' ').replace(' → ', ' to ').slice(0, 23).padEnd(24) + st(i.status) }));
  return { mesh, u, rows, ROWS, tick(t) { now = t; u.t.value = t; }, clear() { for (let r = 0; r < ROWS; r++) line(r, ''); }, show() { line(0, 'Agent'.padEnd(24) + 'Status'); rows.forEach((r, i) => line(i + 1, r.s, 0.12 + i * 0.07)); line(ROWS - 1, ''); }, rowAt(uv) { const r = Math.floor((1 - uv.y) * ROWS) - 1; return r >= 0 && r < rows.length ? r : -1; }, flick() { const r = Math.floor(Math.random() * rows.length), o = (r + 1) * COLS; for (let i = COLS - 11; i < COLS; i++) if (cur[o + i]) { const p = (o + i) * 4; D[p] = cur[o + i]; D[p + 1] = cur[o + i]; D[p + 2] = now + (i - COLS + 11) * 0.03; D[p + 3] = SET.length; } dt.needsUpdate = true; } };
}

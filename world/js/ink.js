// ink.js: the look. Flat colour in two tones, violet shade, and an ink line drawn from depth in one pass.
import * as THREE from 'three';

const ramp = (() => { const t = new THREE.DataTexture(new Uint8Array([112, 112, 112, 255, 178, 178, 178, 255, 255, 255, 255, 255, 255, 255, 255, 255]), 4, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const cache = new Map();
/** A flat ink material. Same colour, same material. */
export function ink(color, o = {}) {
  const key = !o.map && !o.fresh ? `${color}|${o.side || 0}|${o.emissive || 0}|${o.vertexColors || 0}|${o.opacity || 1}` : null;
  if (key && cache.has(key)) return cache.get(key);
  const { fresh, opacity, ...rest } = o;
  const m = new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...rest });
  if (opacity && opacity < 1) { m.transparent = true; m.opacity = opacity; }
  if (key) cache.set(key, m);
  return m;
}
export const glow = (color, o = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...o });

/** The final picture: scene colour in, ink lines + print texture out. */
export class InkPass {
  constructor(renderer, phone) {
    this.r = renderer; this.phone = phone;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { samples: phone ? 2 : 4, type: THREE.UnsignedByteType, colorSpace: THREE.NoColorSpace });
    this.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene();
    this.u = { c: { value: this.rt.texture }, d: { value: this.rt.depthTexture }, px: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2(0.1, 400) }, th: { value: 1.25 }, ink: { value: new THREE.Color(0x1a1024) }, t: { value: 0 }, wipe: { value: 0 }, wipeC: { value: new THREE.Color(0xf6ae1c) }, asp: { value: 1 } };
    this.mat = new THREE.ShaderMaterial({
      uniforms: this.u, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `precision highp float; varying vec2 v; uniform sampler2D c; uniform highp sampler2D d; uniform vec2 px, nf; uniform vec3 ink, wipeC; uniform float th, t, wipe, asp;
      float z(vec2 u){ float k=texture2D(d,u).x; return nf.x*nf.y/(nf.y-k*(nf.y-nf.x)); }
      void main(){
        vec3 col=texture2D(c,v).rgb; vec2 e=px*th; float m=z(v);
        float l=z(v-vec2(e.x,0.)), r=z(v+vec2(e.x,0.)), u=z(v+vec2(0.,e.y)), b=z(v-vec2(0.,e.y));
        // second differences of 1/z are zero on any flat surface, so only creases and silhouettes draw a line
        float im=1./m, q=abs(1./l+1./r-2.*im)+abs(1./u+1./b-2.*im);
        float near=min(min(l,r),min(u,b)); near=min(near,m);
        float fade=smoothstep(95.,30.,near);
        float line=smoothstep(.010,.030,q*m)*fade;
        float sil=smoothstep(.05,.16,(max(max(l,r),max(u,b))-near)/near)*smoothstep(170.,60.,near);
        col=mix(col,ink,max(line*.82,sil));
        // a breath of paper grain, fixed to the screen like the tooth of the stock
        float g=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453); col*=1.+(g-.5)*.028;
        if(wipe>0.){ vec2 p=(v-.5)*vec2(asp,1.); float dd=length(p); float R=(1.-wipe)*1.25; float ho=.018*sin(atan(p.y,p.x)*38.); col=mix(col,wipeC,smoothstep(R-.002,R+.002,dd+ho)); }
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    const q = new THREE.Mesh(g, this.mat); q.frustumCulled = false; this.scene.add(q);
  }
  size(w, h, dpr) { const W = Math.round(w * dpr), H = Math.round(h * dpr); this.rt.setSize(W, H); this.u.px.value.set(1 / W, 1 / H); this.u.th.value = Math.max(1, dpr * 0.8); this.u.asp.value = w / h; }
  render(scene, camera, t) {
    this.u.nf.value.set(camera.near, camera.far); this.u.t.value = t;
    this.r.setRenderTarget(this.rt); this.r.render(scene, camera); this.r.setRenderTarget(null); this.r.render(this.scene, this.cam);
  }
}

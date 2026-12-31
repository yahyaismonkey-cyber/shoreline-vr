// Real three-dimensional clouds. A few thin slices of the whole sky are worked out every frame, stepping through a slab of noise
// between 1.3 and 3.6 km up and asking at each step how much sun gets that far in. The finished sky is then just a picture to look up,
// so it costs the same on a laptop and in a headset, and the sea can reflect it.
import * as THREE from 'three';
import { U, raw } from './core.js';
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const NOISE = /* glsl */`varying vec2 vUv;uniform float uZ;
vec3 h3(vec3 p){uvec3 q=uvec3(ivec3(p)+4096)*uvec3(1597334673u,3812015801u,2798796415u);uint n=q.x^q.y^q.z;uvec3 r=n*uvec3(1597334673u,3812015801u,2798796415u);return vec3(r)*(1./4294967295.);}
float worley(vec3 p,float f){p*=f;vec3 i=floor(p),g=p-i;float d=9.;for(int z=-1;z<2;z++)for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec3 o=vec3(x,y,z);vec3 r=o+h3(mod(i+o,f))-g;d=min(d,dot(r,r));}return 1.-clamp(sqrt(d),0.,1.);}
float perlin(vec3 p,float f){p*=f;vec3 i=floor(p),g=p-i,u=g*g*g*(g*(g*6.-15.)+10.);float s=0.;for(int n=0;n<8;n++){vec3 o=vec3(n&1,(n>>1)&1,(n>>2)&1);vec3 e=normalize(h3(mod(i+o,f)+vec3(37.,11.,5.))*2.-1.);vec3 w=mix(1.-u,u,o);s+=dot(e,g-o)*w.x*w.y*w.z;}return s;}
void main(){vec3 p=vec3(vUv,uZ);float a=0.,k=1.,f=4.;for(int i=0;i<5;i++){a+=perlin(p,f)*k;k*=.52;f*=2.;}a=clamp(a*.62+.5,0.,1.);
 float w=worley(p,4.)*.6+worley(p,9.)*.27+worley(p,18.)*.13;float pw=clamp((a-(w-1.)*-.62)/(1.-(1.-w)*.62)*.95+w*.18,0.,1.);
 float e=worley(p,6.)*.52+worley(p,13.)*.3+worley(p,27.)*.18;gl_FragColor=vec4(pw,e,w,a);}`;
const MARCH = /* glsl */`varying vec2 vUv;uniform highp sampler3D tC;uniform vec3 uL;uniform vec2 uOff;uniform float uSteps,uTurn;
//GLSL
const float LO=1300.,HI=3700.,RE=6360000.;
float rm(float v,float a,float b){return clamp((v-a)/(b-a),0.,1.);}
float den(vec3 p,float h,bool fine){vec2 q=p.xz+uOff;vec2 cv=cloudCover(q);float c=cv.x;if(c<.02)return 0.;float top=mix(.3,1.,cv.y);float prof=smoothstep(0.,.07,h)*smoothstep(top,top*.42,h);if(prof<=0.)return 0.;
 float b=texture(tC,vec3(q.x,p.y*1.25,q.y)/5600.).r;b=mix(b,texture(tC,vec3(q.y,p.y*1.4,q.x)/2350.+.37).b,.32);float d=rm(b*prof,1.-c,1.)*c;if(d<=0.||!fine)return d*1.6;
 vec3 s=vec3(q.x+h*260.,p.y,q.y);float e=texture(tC,s/980.).g*.68+texture(tC,s/265.+.21).g*.32;
#ifdef FINE
 e=mix(e,texture(tC,s.zxy/97.+.43).g,.2); // the last wisps, a few metres across
#endif
 e=mix(e,1.-e,smoothstep(.0,.35,h)*.75);return rm(d,e*.42*(1.-d*.7),1.)*1.9;}
void main(){float el=pow(vUv.y,1.6)*1.5707963,az=(vUv.x-.5)*6.2831853;vec3 d=vec3(cos(az)*cos(el),max(sin(el),.0035),sin(az)*cos(el));float b=RE*d.y;float t0=-b+sqrt(b*b+2.*RE*LO+LO*LO),t1=-b+sqrt(b*b+2.*RE*HI+HI*HI);t1=min(t1,t0+26000.);
 float n=uSteps,dt=(t1-t0)/n,t=t0+dt*fract(52.9829189*fract(dot(floor(gl_FragCoord.xy)+uTurn*5.588238,vec2(.06711056,.00583715))));float T=1.,s1=0.,s2=0.,am=0.;int gap=0;
 for(float i=0.;i<n;i++){vec3 p=d*t;float y=p.y+dot(p.xz,p.xz)/(2.*RE);float h=(y-LO)/(HI-LO);float e=den(vec3(p.x,y,p.z),h,true);if(e>.004){float od=0.,st=70.,q=0.;for(int k=0;k<LS;k++){q+=st*.5;vec3 l=p+uL*q;float ly=l.y+dot(l.xz,l.xz)/(2.*RE);float lh=(ly-LO)/(HI-LO);if(lh<1.&&lh>0.)od+=den(vec3(l.x,ly,l.z),lh,k<LS-3)*st;q+=st*.5;st*=LS>5?1.55:1.75;}
   float a=1.-exp(-e*.011*dt);s1+=T*a*exp(-od*.0105)*(LS>5?1.-.38*exp(-od*.021-e*1.4):1.);s2+=T*a*exp(-od*.0021);am+=T*a*(.3+.7*sqrt(clamp(h,0.,1.)))*mix(1.,.55,min(1.,e*.8));T*=1.-a;if(T<.012)break;}t+=dt;}
 float o=1.-T;gl_FragColor=vec4(sqrt(vec3(s1,s2,am)),o);}`;
export class Clouds {
  constructor(sky, q, still) {
    this.sky = sky; const S = q.low ? 64 : 128, r = sky.r; this.W = q.low ? 2048 : 4096; this.H = Math.round(this.W * 0.35); this.n = 128; this.i = 0; this.k = 1; this.first = true; this.dir = new THREE.Vector3(9, 9, 9);
    const c3 = new THREE.WebGL3DRenderTarget(S, S, S, { depthBuffer: false }); Object.assign(c3.texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); const nm = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uZ: { value: 0 } }, vertexShader: VS, fragmentShader: NOISE });
    const was = r.getRenderTarget(); for (let z = 0; z < S; z++) { nm.uniforms.uZ.value = (z + 0.5) / S; sky.fsq.material = nm; r.setRenderTarget(c3, z); r.render(sky.fsq, sky.cam); } r.setRenderTarget(was); nm.dispose(); this.c3 = c3; sky.dome.material.uniforms.tC.value = c3.texture;
    this.maps = [0, 1, 2].map(() => { const t = new THREE.WebGLRenderTarget(this.W, this.H, { depthBuffer: false, generateMipmaps: false }); t.texture.wrapS = THREE.RepeatWrapping; t.t = 0; return t; }); this.raw = new THREE.WebGLRenderTarget(this.W, this.H, { depthBuffer: false, generateMipmaps: false }); this.raw.texture.wrapS = THREE.RepeatWrapping; this.L = { value: new THREE.Vector3(0, 1, 0) };
    // the grain of the stepping, evened out
    this.b = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: this.raw.texture }, e: { value: new THREE.Vector2(1 / this.W, 1 / this.H) } }, vertexShader: VS, fragmentShader: 'varying vec2 vUv;uniform sampler2D t;uniform vec2 e;void main(){vec4 c=vec4(0.);float w=0.;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){float g=i==0&&j==0?1.3:1.;c+=texture2D(t,vec2(vUv.x+float(i)*e.x,clamp(vUv.y+float(j)*e.y,e.y*.5,1.-e.y*.5)))*g;w+=g;}gl_FragColor=c/w;}' }); this.off = { value: new THREE.Vector2() };
    this.m = raw({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tC: { value: c3.texture }, uL: this.L, uOff: this.off, uSteps: { value: q.low ? 40 : still ? 56 : 92 }, uTurn: (this.turn = { value: 0 }) }, vertexShader: VS, fragmentShader: (q.low ? '#define LS 5\n' : '#define LS 7\n#define FINE\n') + MARCH });
  }
  strip(t, a, b, m = this.m) { const w = this.W / this.n; t.scissorTest = true; t.scissor.set(a * w, 0, (b - a) * w, this.H); this.sky.pass(m, t); t.scissorTest = false; }
  begin(dir) { this.L.value.copy(dir); this.L.value.y = Math.max(this.L.value.y, 0.035); this.L.value.normalize(); this.at = U.uTime.value; this.off.value.set(this.at * 9, this.at * 4); this.i = 0; this.turn.value = (this.turn.value + 1) % 8; this.dir.copy(dir); }
  show() { const [a, b] = this.maps; U.tPano0.value = a.texture; U.tPano1.value = b.texture; U.uPano.value.set(this.k, U.uTime.value - a.t, U.uTime.value - b.t); }
  /** maps: [on screen before, on screen now, being drawn] */
  update(dir, dt, now) {
    if (this.first || now || this.dir.distanceTo(dir) > 0.16) { this.first = false; const t = this.maps[1], q = this.m.uniforms.uSteps, full = q.value; this.begin(dir); q.value = full > 60 ? full * 0.5 : full; for (let s = 0; s < this.n; s += 8) this.strip(this.raw, s, s + 8); q.value = full; // a whole sky at once: in half the steps, the fine one follows slice by slice
      this.strip(t, 0, this.n, this.b); t.t = this.at; this.k = 1; this.begin(dir); this.show(); return; }
    if (this.i < this.n) this.strip(this.raw, this.i, this.i + 1); if (this.i > 1) this.strip(this.maps[2], this.i - 2, this.i - 1, this.b); if (this.i === this.n) this.strip(this.maps[2], 0, 1, this.b); this.k = Math.min(1, this.k + 1 / this.n); if (++this.i > this.n + 1) { const [a, b, c] = this.maps; c.t = this.at; this.maps = [b, c, a]; this.k = 0; this.begin(dir); } this.show();
  }
}

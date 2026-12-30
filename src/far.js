// The far country: hills, coast, lakes and forests out to the horizon. Nothing here can be touched or walked on.
// It is a light backdrop drawn straight from the map; everything within 125 m of you is the real thing.
import * as THREE from 'three';
import { U, raw, OUT } from './core.js';
import { OZ } from './gen.js';
import { clamp, smooth, lerp } from './util.js';
import { SPRAY, skip } from './flora.js';
const M = 2048, KIN = ['jungle', 'forest', 'desert', 'snow', 'swamp', 'volcano', 'grass', 'shore'];
//                 four kinds of tree for each kind of country
const WOODS = [['JungleTree_A', 'JungleTree_B', 'JungleTree_C', 'JungleTree_D'], ['pineA', 'oakA', 'pineC', 'birch'], ['saguaroA', 'saguaroB', 'saguaroA', 'saguaroA'], ['pineA', 'pineC', 'pineC', 'pineB'], ['JungleTree_D', 'JungleTree_B', 'snag', 'Bamboo_Clump_A'], ['snag', 'snag', 'snag', 'snag'], ['oakA', 'oakB', 'ashtree', 'birch'], ['Palm_A', 'Palm_B', 'Palm_C', 'Palm_E']];
export const FARLAND = /* glsl */`uniform vec3 uAvg[10];
void farZones(vec2 p,out vec4 A,out vec4 B){vec2 w=(texture2D(tNoise,p*.0041).rg-.5)*64.+(texture2D(tNoise,p*.019).gr-.5)*22.;vec2 u=farUv(p+w);A=texture2D(tFarA,u);B=texture2D(tFarB,u);A*=A;B*=B;float s=max(dot(A,vec4(1.))+dot(B.xyz,vec3(1.)),1e-3);A/=s;B/=s;}
float farWood(vec2 p,float h,float ny,vec4 A,vec4 B,vec2 ft){float cl=texture2D(tNoise,p*.0052+.2).g*.7+texture2D(tNoise,p*.017).g*.3;float w=A.x+A.y*smoothstep(.2,.42,cl)+B.z*smoothstep(.55,.66,cl)*.8+A.w*smoothstep(.42,.6,cl)*smoothstep(146.,116.,h)*.7+B.x*smoothstep(.2,.5,cl)*.7;return w*smoothstep(.7,.84,ny)*smoothstep(2.,3.6,h)*(1.-ft.x)*(1.-ft.y);}
`;
export class Far {
  /** gen: the map. avg: mean colour of each kind of ground. */
  constructor(scene, sky, land, q) {
    this.scene = scene; this.sky = sky; this.land = land; this.q = q; this.low = !!q.low; this.maps(land.gen); this.group = new THREE.Group(); scene.add(this.group);
    this.u = { uAvg: { value: land.stack.avg.map((c) => new THREE.Vector3(...c)) }, tA: { value: land.stack[0] }, uCan: { value: new THREE.Vector2(...(this.low ? [240, 330] : [380, 520])) } }; this.shadow(); this.ground();
  }
  maps(G) {
    const H = G.H, A = new Float32Array(M * M), B = new Float32Array(M * M), T = (x) => x * 4 - 4094, TZ = (z) => z * 4 - 4094 + OZ; for (let j = 0, k = 0; j < M; j++) for (let i = 0; i < M; i++, k++) A[k] = (H[i ? k - 1 : k] + 4 * H[k] + H[i < M - 1 ? k + 1 : k]) / 6; for (let j = 0, k = 0; j < M; j++) for (let i = 0; i < M; i++, k++) B[k] = (A[j ? k - M : k] + 4 * A[k] + A[j < M - 1 ? k + M : k]) / 6;
    // the first island and the levelled ground under landmarks are finer than the big map, so take them from the real thing
    const patch = (x, z, r, f) => { for (let j = Math.max(0, Math.floor((z - r - OZ + 4094) / 4)); j <= Math.min(M - 1, Math.ceil((z + r - OZ + 4094) / 4)); j++) for (let i = Math.max(0, Math.floor((x - r + 4094) / 4)); i <= Math.min(M - 1, Math.ceil((x + r + 4094) / 4)); i++) { const a = T(i), b = TZ(j), v = f(a, b, B[j * M + i]); if (v !== undefined) B[j * M + i] = v; } };
    patch(0, 0, 284, (x, z, h) => { const is = smooth(282, 236, Math.hypot(x, z)); return is > 0 ? lerp(h, Math.max(G.isle.height(x, z), z < -140 && Math.abs(x + 30) < 95 ? h : -99), is) : undefined; }); for (const s of G.sites) if (s.k !== 'dock' && s.k !== 'hulk') patch(s.x, s.z, s.r * 1.9 + 4, (x, z) => G.height(x, z));
    // rivers, lakes, trails and clearings, painted once
    const cv = document.createElement('canvas'); cv.width = cv.height = M; const c = cv.getContext('2d', { willReadFrequently: true }), X = (x) => (x + 4096) / 4, Y = (z) => (z - OZ + 4096) / 4; c.fillStyle = '#000'; c.fillRect(0, 0, M, M); { const l = document.createElement('canvas'); l.width = l.height = 1024; const d = l.getContext('2d'), im = d.createImageData(1024, 1024); for (let k = 0; k < G.L.length; k++) { const n = G.L[k]; if (!n) continue; const i = k & 1023, j = k >> 10; if (B[(j * 2 + 1) * M + i * 2 + 1] > G.lakes[n - 1][2] + 0.4) continue; im.data[k * 4 + 2] = 255; im.data[k * 4 + 3] = 255; } d.putImageData(im, 0, 0); c.imageSmoothingQuality = 'high'; c.drawImage(l, 0, 0, M, M); }
    c.globalCompositeOperation = 'lighter'; c.lineCap = c.lineJoin = 'round'; const line = (L, col, w) => { c.strokeStyle = col; for (let i = 0; i < L.length - 1; i++) { c.lineWidth = w(L[i]); c.beginPath(); c.moveTo(X(L[i][0]), Y(L[i][1])); c.lineTo(X(L[i + 1][0]), Y(L[i + 1][1])); c.stroke(); } }; for (const r of G.rivers) line(r, '#0000ff', (p) => Math.max(1.4, p[3] / 4 + 0.7)); for (const t of G.trails) line(t, '#b00000', () => 1.1);
    for (const s of G.sites) { const g = c.createRadialGradient(X(s.x), Y(s.z), 0, X(s.x), Y(s.z), s.r / 4 * 1.25); g.addColorStop(0, '#ff0000'); g.addColorStop(0.7, '#d00000'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(X(s.x) - s.r, Y(s.z) - s.r, s.r * 2, s.r * 2); } const F = c.getImageData(0, 0, M, M).data;
    let n = M, h = B, f = null; const N = new Uint8Array(M * M * 4); for (let j = 0, k = 0; j < M; j++) for (let i = 0; i < M; i++, k++) { const dx = (B[i ? k - 1 : k] - B[i < M - 1 ? k + 1 : k]) / 8, dz = (B[j ? k - M : k] - B[j < M - 1 ? k + M : k]) / 8, l = 1 / Math.sqrt(dx * dx + dz * dz + 1), o = k * 4; N[o] = (dx * l * 0.5 + 0.5) * 255; N[o + 1] = (dz * l * 0.5 + 0.5) * 255; N[o + 2] = F[o + 2]; N[o + 3] = F[o]; } f = N;
    const half = (a, n, s) => { const m = n >> 1, o = new a.constructor(m * m * s); for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) for (let e = 0; e < s; e++) { const q = (j * 2 * n + i * 2) * s + e; o[(j * m + i) * s + e] = (a[q] + a[q + s] + a[q + n * s] + a[q + n * s + s]) / 4; } return o; }; if (this.low) { h = half(h, n, 1); f = half(f, n, 4); n >>= 1; }
    const lv = []; let a = h, m = n; while (m >= 32) { const o = new Uint16Array(m * m); for (let i = 0; i < o.length; i++) o[i] = THREE.DataUtils.toHalfFloat(a[i]); lv.push({ data: o, width: m, height: m }); a = half(a, m, 1); m >>= 1; }
    const th = new THREE.DataTexture(lv[0].data, n, n, THREE.RedFormat, THREE.HalfFloatType); th.mipmaps = lv; th.minFilter = THREE.LinearMipmapLinearFilter; th.magFilter = THREE.LinearFilter; th.generateMipmaps = false; th.needsUpdate = true; U.tFarH.value = th;
    const map = (d, n) => { const t = new THREE.DataTexture(d, n, n); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = this.low ? 2 : 8; t.needsUpdate = true; return t; }; U.tFarN.value = map(f, n);
    const Z = G.Z, za = new Uint8Array(512 * 512 * 4), zb = new Uint8Array(512 * 512 * 4); for (let k = 0; k < 512 * 512; k++) { for (let e = 0; e < 4; e++) za[k * 4 + e] = Z[k * 7 + e]; for (let e = 0; e < 3; e++) zb[k * 4 + e] = Z[k * 7 + 4 + e]; } for (let j = 0; j < 512; j++) for (let i = 0; i < 512; i++) { const x = i * 16 - 4088, z = j * 16 - 4088 + OZ; if (Math.hypot(x, z) > 290) continue; const b = G.isle.biome(x, z), k = (j * 512 + i) * 4; za.set([b[2] * 255, 0, 0, 0], k); zb.set([0, 0, Math.max(0.2, 1 - b[2]) * 255, 0], k); } U.tFarA.value = map(za, 512); U.tFarB.value = map(zb, 512); this.h = h; this.n = n;
  }
  /** height of the far country, good to a few metres */
  height(x, z) { const n = this.n, k = 8192 / n, i = clamp(Math.floor((x + 4096) / k), 0, n - 1), j = clamp(Math.floor((z - OZ + 4096) / k), 0, n - 1); return this.h[j * n + i]; }
  // sun and shade on every hill in the country, a strip at a time
  shadow() {
    const S = this.low ? 256 : 512, mk = () => new THREE.WebGLRenderTarget(S, S, { depthBuffer: false, generateMipmaps: false }); this.sh = [mk(), mk()]; this.S = S; this.strip = 99; this.dir = new THREE.Vector3(9, 9, 9); this.next = { value: new THREE.Vector3(0, 1, 0) };
    this.sm = raw({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uL: this.next }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 vUv;uniform vec3 uL;
//GLSL
float hh(vec2 u,float l){return textureLod(tFarH,u,l).r;}
void main(){float h=hh(vUv,1.)+1.5;vec2 d=normalize(uL.xz+1e-5)/8192.;float tn=max(uL.y,.015)/max(length(uL.xz),1e-3);float s=1.,t=14.;for(int i=0;i<44;i++){vec2 q=vUv+d*t;if(any(greaterThan(abs(q-.5),vec2(.5))))break;float y=h+t*tn;if(y>290.)break;s=min(s,.5+.5*(y-hh(q,clamp(log2(t/90.),0.,4.)))/(2.+t*.02));if(s<.01)break;t*=1.1;t+=5.;}
 float o=0.;for(int i=0;i<16;i++){float a=float(i)*2.399,r=20.+float(i*i)*2.6;float e=(hh(vUv+vec2(cos(a),sin(a))*r/8192.,1.5)-h)/r;o+=clamp(e,0.,1.6);}gl_FragColor=vec4(smoothstep(.0,1.,s),clamp(1.1-o/16.*1.25,.35,1.),0.,1.);}` });
  }
  shade(dir, now) {
    const r = this.sky.r; if (this.strip > 15) { if (!now && this.dir.distanceTo(dir) < 0.005) return; this.dir.copy(dir); this.next.value.copy(dir); this.strip = 0; }
    do { const t = this.sh[1], n = this.S / 16; t.scissorTest = !now; t.scissor.set(0, this.strip * n, this.S, n); this.sky.pass(this.sm, t); this.strip = now ? 16 : this.strip + 1; if (this.strip > 15) { t.scissorTest = false; this.sh.reverse(); U.tFarS.value = this.sh[0].texture; } } while (now && this.strip < 16); if (now) r.setRenderTarget(null);
  }
  ground() {
    const low = this.low, c0 = low ? 8 : 4, N = low ? 64 : 112, L = 6, p = [], I = []; for (let l = 0; l < L; l++) { const c = c0 * 2 ** l, base = p.length / 3, h = N / 2, q = N / 4, w = N + 1; for (let j = -h; j <= h; j++) for (let i = -h; i <= h; i++) p.push(i, c, j); for (let j = -h; j < h; j++) for (let i = -h; i < h; i++) { if (l ? i >= -q + 1 && i < q && j >= -q + 1 && j < q : Math.hypot(i + 0.5, j + 0.5) * c < 90) continue; const a = base + (j + h) * w + i + h; (i + j) & 1 ? I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1) : I.push(a, a + w, a + w + 1, a, a + w + 1, a + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(I);
    const m = raw({ uniforms: this.u, vertexShader: /* glsl */`varying vec3 vP;uniform vec2 uCan;
//GLSL
${FARLAND}void main(){float c=position.y;vec2 o=floor(uCam.xz/(c*2.))*c*2.,w=o+position.xz*c;float e=max(abs(w.x-uCam.x),abs(w.y-uCam.z))/(c*${(N / 2).toFixed(1)});float k=smoothstep(.74,.95,e);w-=abs(mod(position.xz,2.))*c*k;vec2 u=farUv(w);float y=textureLod(tFarH,u,max(0.,log2(c/${c0.toFixed(1)}))+k).r;float d=length(w-uCam.xz);
 float lift=smoothstep(uCan.x,uCan.y,d);if(lift>0.&&y>1.){vec4 A,B,f=texture2D(tFarN,u);farZones(w,A,B);vec2 n=f.rg*2.-1.;y+=lift*farWood(w,y,sqrt(max(0.,1.-dot(n,n))),A,B,f.ba)*(6.+3.*texture2D(tNoise,w*.021).r);}
 vP=vec3(w.x,y,w.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);if(uUnder>.5||any(greaterThan(abs(u-.5),vec2(.4995))))gl_Position=vec4(2.,2.,2.,1.);}`,
      fragmentShader: /* glsl */`varying vec3 vP;uniform vec2 uCan;uniform mediump sampler2DArray tA;
//GLSL
${FARLAND}// cliff faces: photographed rock at three sizes laid over one another, so no pattern repeats
vec3 wall(vec2 q,float ly,float d,vec3 av){vec3 r1=mix(texture(tA,vec3(q*.021,ly)).rgb,texture(tA,vec3(q.yx*vec2(.0157,-.0157)+.41,ly)).rgb,smoothstep(.4,.6,texture2D(tNoise,q*.0067+.13).g)),r2=texture(tA,vec3(q*.0047+.3,ly)).rgb;return mix(r1*mix(vec3(1.),r2/av,.55),r2,smoothstep(150.,900.,d));}
void main(){vec2 p=vP.xz;float d=length(p-uCam.xz);if(d<121.&&give(gl_FragCoord.xy)>=smoothstep(113.,121.,d))discard;float h=vP.y;if(h<-.3)discard;vec2 u=farUv(p);vec4 ft=texture2D(tFarN,u);vec3 N;N.xz=ft.rg*2.-1.;N.y=sqrt(max(.05,1.-dot(N.xz,N.xz)));
 vec4 A,B;farZones(p,A,B);float n1=texture2D(tNoise,p*.0052).r,n2=texture2D(tNoise,p*.021).g,n3=texture2D(tNoise,p*.09).g;float wood=farWood(p,h,N.y,A,B,ft.ba),lift=smoothstep(uCan.x,uCan.y,d);
 float hot=1.-smoothstep(130.,250.,length(p-vec2(2450.,-4950.))+(n2-.5)*60.);A*=1.-hot;B.z*=1.-hot;B.y=max(B.y,hot);float cold=saturate(A.w+smoothstep(120.,165.,h+(n2-.5)*28.))*(1.-hot),steep=smoothstep(.8,.66,N.y+(n2-.5)*.14)*(1.-B.x*.5);float bch=smoothstep(3.4,1.9,h+(n2-.5)*1.4)*(1.-cold)*(1.-B.y)*(1.-B.x*.75);
 vec3 grass=uAvg[0]*mix(vec3(.72,.92,.55),vec3(1.12,1.04,.66),smoothstep(.34,.7,n1+(n2-.5)*.5))*mix(.85,1.12,n3);vec3 col=grass*(B.z+.001)+uAvg[1]*vec3(.8,1.05,.62)*A.x+uAvg[6]*vec3(.86,.95,.68)*A.y+uAvg[5]*mix(vec3(.98,.74,.5),vec3(1.1,.84,.56),n1)*A.z+uAvg[6]*vec3(.46,.48,.32)*B.x+uAvg[9]*mix(vec3(.24,.22,.23),vec3(.44,.38,.36),n2)*B.y+grass*A.w;
 col=mix(col,uAvg[5]*vec3(1.34,1.28,1.16)*mix(1.,.86,n2),bch);col=mix(col,uAvg[2],ft.a*.7*(1.-bch));col=mix(col,vec3(.72,.8,.88)*mix(.9,1.05,n2),cold*smoothstep(.0,1.2,h)*(1.-steep*.6));
 if(steep>.01){bool red=A.z>.45;float ly=red?8.:3.;vec3 av=max(uAvg[red?8:3],vec3(.03));${low ? 'vec3 rk=wall(vec2(abs(N.x)>abs(N.z)?p.y:p.x,h*1.4),ly,d,av);' : 'vec3 rk=mix(wall(vec2(p.x,h*1.4),ly,d,av),wall(vec2(p.y,h*1.4),ly,d,av),smoothstep(.34,.66,N.x*N.x/(N.x*N.x+N.z*N.z+1e-5)));'}rk*=(red?vec3(1.1,.96,.86):mix(vec3(.94,.96,1.),vec3(.4,.36,.36),B.y));rk=mix(rk,vec3(.74,.82,.9),cold*smoothstep(.45,.75,N.y+(n3-.5)*.6)*.85);col=mix(col,rk,steep);}
 // under and between the trees it is dark; far off the crowns close over
 vec3 crown=(vec3(.03,.062,.014)*A.x+mix(vec3(.028,.05,.022),vec3(.055,.075,.022),n1)*A.y+vec3(.045,.08,.02)*B.z+mix(vec3(.03,.045,.035),vec3(.4,.46,.54),.34)*A.w+vec3(.035,.055,.02)*B.x)/max(A.x+A.y+B.z+A.w+B.x,.05);float bump=texture2D(tNoise,p*.034).g*.55+texture2D(tNoise,p*.079+.3).g*.45;col=mix(col,mix(col*.42,crown*(.35+1.35*bump),lift),wood*mix(.75,.95,lift));
 float rough=wood*lift;N=normalize(N+vec3(texture2D(tNoise,p*.034+.011).g-bump*.9-.05,0.,texture2D(tNoise,p*.034+vec2(0.,.011)).g-bump*.9-.05)*(.25+rough*1.6));
 vec2 sh=texture2D(tFarS,u).rg;float sv=sh.r*cloudShade(p);vec3 S=uSunCol*(1.-uStorm*.93)*sv;vec3 V=normalize(cameraPosition-vP);float nl=saturate(dot(N,uLit));vec3 o=col*.3183*(S*(nl+rough*(.12+.5*pow(saturate(dot(V,-uLit)*.5+.5),4.)))+ambient(N)*sh.g*(1.-rough*.25*(1.-bump)))+col*lavaGlow(vP,N);
 if(ft.b>.3){vec2 w=(texture2D(tNoise,p*.03+uTime*.004).rg-.5)*.05;vec3 W=normalize(vec3(w.x,1.,w.y)),R=reflect(-V,W);R.y=abs(R.y)+.02;float F=.02+.98*pow(1.-saturate(dot(W,V)),5.);vec3 wc=mix(vec3(.012,.035,.032)*(uSkyA*.5+S*.3),stormTint(skyLut(normalize(R)),R.y),F)+S*pow(saturate(dot(W,normalize(V+uLit))),900.)*3.;o=mix(o,wc,smoothstep(.35,.6,ft.b));}
 gl_FragColor=vec4(air(o,vP),1.);${OUT}}` });
    const o = (this.obj = new THREE.Mesh(g, m)); o.frustumCulled = false; o.renderOrder = 3; this.group.add(o);
  }
  /** woods: the same pre-drawn trees the middle distance uses, sown by the map in two rings */
  trees(flora) {
    const rows = new Array(8).fill(0).map((_, b) => new THREE.Vector4(...WOODS[b].map((n) => flora.rowOf.get(flora.byName[n]) ?? 0))), n = flora.big.length; this.rings = [];
    const ring = (S, r0, r1, big) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const m = Math.ceil(r1 / S) + 1, c = []; for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) { const d = Math.hypot(i, j) * S; if (d < r1 + S && d > r0 - S * 1.5) c.push([d, i, j]); } c.sort((a, b) => a[0] - b[0]); g.setAttribute('c', new THREE.InstancedBufferAttribute(new Float32Array(c.flatMap((q) => [q[1], q[2]])), 2)); g.instanceCount = c.length;
      const u = { ...flora.impU, ...this.u, uRing: { value: new THREE.Vector4(S, r0, r1, big) }, uKin: { value: rows } }; const mt = raw({ side: 2, uniforms: u, vertexShader: /* glsl */`attribute vec2 c;uniform vec4 uRing,uKin[8],uDims[${n}];varying vec2 vUv;varying vec4 vT;varying vec3 vP,vTint;varying float vK,vS;
//GLSL
${FARLAND}void main(){gl_Position=vec4(2.,2.,2.,1.);if(uUnder>.5)return;float S=uRing.x;vec2 g=floor(uCam.xz/S)+c;vec2 h=hash22(g),h2=hash22(g+vec2(71.3,19.7));vec2 xz=(g+h)*S;vec2 v=xz-uCam.xz;float d=length(v);if(d<uRing.y||d>uRing.z)return;vec3 fw=-vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);if(dot(v/d,fw.xz)<-.25)return;vec2 u=farUv(xz);if(any(greaterThan(abs(u-.5),vec2(.499))))return;float y=farH(xz);if(y<1.5)return;
 vec4 A,B,f=texture2D(tFarN,u);farZones(xz,A,B);vec2 nn=f.rg*2.-1.;float ny=sqrt(max(0.,1.-dot(nn,nn)));float D=farWood(xz,y,ny,A,B,f.ba);float shore=smoothstep(3.6,2.4,y)*(1.-A.w)*(1.-B.x)*(1.-B.y)*(1.-max(f.b,f.a));float fire=length(xz-vec2(2450.,-4950.));float dry=max(A.z*.05,B.y*.035)*step(130.,fire)*step(.8,ny);float odd=B.z*.025+shore*.42*smoothstep(.35,.6,texture2D(tNoise,xz*.013).g);D=max(max(D,odd),dry);if(h2.x>D)return;
 float b=6.,m=B.z-h2.y*.2;if(A.x-fract(h2.y*7.)*.25>m){m=A.x;b=0.;}if(A.y-fract(h2.y*13.)*.25>m){m=A.y;b=1.;}if(A.z>m){m=A.z;b=2.;}if(A.w>m){m=A.w;b=3.;}if(B.x>m){m=B.x;b=4.;}if(B.y>m){b=5.;}if(shore>.5&&h2.y<.85)b=7.;float pick=floor(fract(h2.x*91.7+h.x*3.)*3.999);if(b==1.&&y>75.+h.y*30.&&pick<3.)pick=mod(pick,2.)*2.;vec4 kr=uKin[int(b)];float row=pick<.5?kr.x:pick<1.5?kr.y:pick<2.5?kr.z:kr.w;
 float s=(.8+h2.y*.42)*uRing.w*(b==2.?.9:1.);vec4 dim=uDims[int(row+.5)];vec3 cc=vec3(xz.x,y-.25+dim.w*.5*s,xz.y);vec3 t=uCam-cc;float el=atan(t.y,length(t.xz));float e=step(.4,el);float ec=e>.5?.78:.1;vec2 hh=normalize(t.xz);vec3 dir=vec3(hh.x*cos(ec),sin(ec),hh.y*cos(ec));vec3 R=vec3(hh.y,0.,-hh.x),Up=cross(dir,R);float hy=e>.5?dim.z:dim.y;vec3 p=cc+(R*position.x*dim.x+Up*position.y*hy)*s;
 vUv=position.xy*.5+.5;float turn=h.x*6.283;float az=mod((atan(t.x,t.z)-turn)/6.2831853*6.,6.);vT=vec4(az,row,e,turn);vP=p;vS=vUv.y;bool sn=(A.w>.5||y>150.)&&fire>230.;vTint=sn?vec3(.9,1.,2.):vec3(.82+h.y*.42,.92+h2.y*.2,b==7.?1.:0.);float q0=fract(h.x*17.3+h2.x*5.1),e0=uRing.y*(1.+.09*q0),e1=uRing.z*(1.-.14*q0);vK=smoothstep(e0,e0+uRing.x*.05,d)*smoothstep(e1,e1-uRing.x*.05,d);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
        fragmentShader: /* glsl */`uniform sampler2D tAl,tNo;varying vec2 vUv;varying vec4 vT;varying vec3 vP,vTint;varying float vK,vS;
//GLSL
void main(){float dt=give(gl_FragCoord.xy);if(dt<1.-vK)discard;float col=mod(floor(vT.x)+step(.5,fract(vT.x)),6.);vec2 u=clamp(vUv,.012,.988),uv=vec2((vT.z*6.+col+u.x)/12.,(vT.y+u.y)/${n}.);vec2 dx=dFdx(vUv)/vec2(12.,${n}.),dy=dFdy(vUv)/vec2(12.,${n}.);vec4 c=textureGrad(tAl,uv,dx*.7,dy*.7);vec2 q=dx*vec2(textureSize(tAl,0));float l=max(0.,.5*log2(max(dot(q,q),1e-6)));float a=c.a*(1.+l*.26);if(a<.36+.18*dt)discard;c.rgb=min(c.rgb/max(c.a,.05),vec3(1.));
 vec3 al=c.rgb*c.rgb*vec3(vTint.x,vTint.y,.9);${skip(flora.big) && `${skip(flora.big)}{}else al*=vec3(.8,1.02,.84);`}if(vTint.z>1.5)al=mix(al,vec3(.76,.82,.9),smoothstep(.22,.62,c.g+texture2D(tNoise,vP.xz*.5+vP.y*.23).r*.3-.08)*.66);vec4 nt=textureGrad(tNo,uv,dx,dy);vec3 n=normalize(nt.xyz/max(nt.a,.05)*2.-1.);float cs=cos(vT.w),sn=sin(vT.w);n=vec3(n.x*cs+n.z*sn,n.y,-n.x*sn+n.z*cs);${skip(flora.big)}${SPRAY('vP', 'n', 'al', 0.9, 'vUv*11.+vec2(vT.w*5.3+floor(vT.x)*3.7,vT.w*9.1)')}
 vec3 V=normalize(cameraPosition-vP);float nl=dot(n,uLit);float w=saturate(nl*.7+.3);w*=w;float b=pow(saturate(dot(V,-uLit)),4.)*.6+.5*saturate(-nl*.85+.1);vec2 sh=texture2D(tFarS,farUv(vP.xz)).rg;float deep=mix(.42,1.,smoothstep(.12,.72,vS));vec3 o=al*.3183*(uSunCol*(1.-uStorm*.93)*sh.r*cloudShade(vP.xz)*deep*(w*1.2+b*vec3(1.42,1.24,.34))+ambient(n)*sh.g*deep*mix(vec3(.5,.58,.34),vec3(1.),smoothstep(.2,.8,vS)));gl_FragColor=vec4(air(o,vP),1.);${OUT}}` });
      const me = new THREE.Mesh(g, mt); me.frustumCulled = false; me.renderOrder = 2; this.group.add(me); this.rings.push({ me, u: u.uRing.value, n: c.length }); return me; };
    if (this.low) { ring(9.5, 104, 300, 1); ring(24, 270, 900, 1.35); } else { ring(7.6, 104, 460, 1); ring(17, 420, 1600, 1.3); }
  }
  /** k: how much of the far woods to draw, 1 for all */
  part(k) { for (const r of this.rings || []) r.me.geometry.instanceCount = Math.floor(r.n * k); }
  update(dir, now) { this.shade(dir, now); }
}

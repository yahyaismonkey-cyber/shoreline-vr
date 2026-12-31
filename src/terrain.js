// The ground: one height map that travels with you, drawn with more detail close by, and ten blended materials.
import * as THREE from 'three';
import { U, stack, wire, raw } from './core.js';
import { Gen, key, pn, CELL, WIN, TC, TILE, TILES, OZ } from './gen.js';
import { clamp, lerp, smooth } from './util.js';
const G = 32;
export const LAND = /* glsl */`
// r rock, g beach sand, b jungle floor, a grass
// the other kinds of ground: x leaf litter, y snow, z ash, w swamp mud
void groundAt(vec2 xz,out vec4 A,out vec4 Z,out float red){vec2 w=texture2D(tNoise,xz*.031).rg-.5;vec2 u=mapUv(xz+w*3.4);vec4 b=texture2D(tBiome,u),z=texture2D(tZone,u);A=vec4(b.rgb,max(0.,1.-b.r-b.g-b.b-b.a-z.r-z.b-z.a));Z=vec4(b.a,z.r,z.b,z.a);red=z.g;A*=A;Z*=Z;float s=max(dot(A,vec4(1.))+dot(Z,vec4(1.)),1e-4);A/=s;Z/=s;}
vec4 biomeAt(vec2 xz){vec4 A,Z;float r;groundAt(xz,A,Z,r);return A+vec4(0.,0.,Z.w*.5,Z.x*.12);}
vec3 meadow(vec2 xz){float a=texture2D(tNoise,xz*.0092+.37).r,b=texture2D(tNoise,xz*.041).g;vec3 c=mix(vec3(.8,1.02,.62),vec3(1.24,1.12,.66),smoothstep(.36,.7,a+(b-.5)*.5));return c*mix(.8,1.2,b);}
vec2 rip(vec2 p){return texture2D(tNoise,p).rg-.5;}
`;
// Fractal relief: the same shape at ever smaller sizes, each octave half as high as the last. x, y: which way it leans, z: how high. ft: metres one dot covers, so nothing finer than a dot is added
const FRACTAL = /* glsl */`vec3 crag(vec2 p,float ft){vec3 r=vec3(0.);float a=.5,f=.052;mat2 m=mat2(1.);const mat2 M=mat2(.8,.6,-.6,.8);for(int i=0;i<4;i++){float k=a*smoothstep(.55,.14,ft*f*9.);if(k>.002){vec2 q=m*p*f+float(i)*vec2(.37,.71);float h=texture2D(tNoise,q).g;vec2 g=vec2(texture2D(tNoise,q+vec2(.008,0.)).g,texture2D(tNoise,q+vec2(0.,.008)).g)-h;r.xy+=(g*m)*k*f*110.;r.z+=(h-.5)*k;}a*=.56;f*=2.13;m=M*m;}return r;}
// shine from the roughness map: microfacets (GGX), spread wider where the relief is finer than a dot. The sky's own shine is hardly there from above, a soft sheen along the ground
vec3 gleam(vec3 N,vec3 V,float ro,float sv,float ao,float wet){vec3 H=normalize(V+uLit);float nh=saturate(dot(N,H)),nl=saturate(dot(N,uLit)),nw=max(dot(N,V),.04),vh=saturate(dot(V,H));vec3 du=dFdx(N),dv=dFdy(N);float a2=ro*ro;a2=saturate(a2*a2+min((dot(du,du)+dot(dv,dv))*.5,.2));float dn=nh*nh*(a2-1.)+1.;
 vec3 o=uSunCol*sv*nl*min(a2/(3.14159*dn*dn),40.)*.5/max(mix(2.*nl*nw,nl+nw,sqrt(a2)),.05)*(.04+.96*pow(1.-vh,5.))*mix(1.,ao,.6);
#ifdef RINGS
 vec4 q=ro*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a4=min(q.x*q.x,exp2(-9.28*nw))*q.x+q.y;vec2 ab=vec2(-1.04,1.04)*a4+q.zw;vec3 rv=reflect(-V,N);rv.y=max(rv.y,.02);o+=mix(stormTint(skyLut(normalize(rv)),rv.y),uSkyA*.9,ro*.75)*(.04*ab.x+ab.y)*skyOpen(vWPos)*ao*ao*(1.-wet)*mix(.6,.08,smoothstep(.15,.42,ro)); // loose ground swallows most of it
#endif
 return o;}
`;
export const GROUND = /* glsl */`uniform mediump sampler2DArray tA,tB;uniform float uRich;vec3 aC,aN;float aW,aR,gRo,gWet,gGl,gAo,gPud,gRel;
${LAND}
void lay(float w,float id,vec2 uv,vec2 dx,vec2 dy,float far,vec3 tint,float bump){vec4 c=textureGrad(tA,vec3(uv,id),dx,dy);vec4 c2=textureGrad(tA,vec3(uv*.137+.31,id),dx*.137,dy*.137);vec4 n=textureGrad(tB,vec3(uv,id),dx,dy);c.rgb=mix(c.rgb,c2.rgb,far)*mix(1.,.6+c2.a*.8,.45*(1.-far));float k=w*exp((c.a-.5)*7.*(1.-w));aC+=c.rgb*tint*k;aN+=vec3(n.x*2.-1.,0.,1.-n.y*2.)*k*bump;aR+=n.a*k;aW+=k;}
void side(float w,float id,vec3 p,vec3 N,float s,float far,vec3 tint,float bump){vec3 a=pow(abs(N),vec3(5.));a/=a.x+a.y+a.z;vec4 c=vec4(0.);vec3 o=vec3(0.);float ro=0.;
 for(int i=0;i<3;i++){float q=i==0?a.x:i==1?a.y:a.z;if(q<.08)continue;vec2 uv=(i==0?p.zy:i==1?p.xz:p.xy)*s;vec2 dx=dFdx(uv)*uMipK,dy=dFdy(uv)*uMipK;vec4 t=textureGrad(tA,vec3(uv,id),dx,dy),t2=textureGrad(tA,vec3(uv*.19+.4,id),dx*.19,dy*.19);vec4 nq=textureGrad(tB,vec3(uv,id),dx,dy);vec3 n=nq.xyz*2.-1.;ro+=nq.a*q;vec3 n2=textureGrad(tB,vec3(uv*.19+.4,id),dx*.19,dy*.19).xyz*2.-1.;t.rgb=mix(t.rgb,t2.rgb,.16+.6*far)*(.62+.72*t2.a);n.xy=n.xy*(1.-far*.6)+n2.xy*1.1;
  // with your nose against it: the same stone again, seven times finer, once its own dots get bigger than those of the screen
  float ne=smoothstep(.95,.3,max(length(dx),length(dy))*float(textureSize(tA,0).x));if(ne>.01){vec2 w3=uv*6.7+vec2(.13,.71);vec4 t3=textureGrad(tA,vec3(w3,id),dx*6.7,dy*6.7);
#ifdef RINGS
  t.rgb*=mix(vec3(1.),clamp(t3.rgb/max(textureLod(tA,vec3(.5,.5,id),9.).rgb,vec3(.02)),.45,1.7),ne*.7);n.xy+=(textureGrad(tB,vec3(w3,id),dx*6.7,dy*6.7).xy*2.-1.)*ne*.9;
#else
  t.rgb*=1.+(t3.a-.5)*1.1*ne;
#endif
  }
  c+=t*q;o+=(i==0?vec3(0.,-n.y,n.x):i==1?vec3(n.x,0.,-n.y):vec3(n.x,-n.y,0.))*q;}
 float k=w*exp((c.a/max(.4,a.x+a.y+a.z)-.5)*5.*(1.-w));aC+=c.rgb*tint*k;aN+=o*k*bump;aR+=ro*k;aW+=k;}
${FRACTAL}`;
/** The ground that exists right now: 8 by 8 tiles of 36 m around you. Tiles wrap round the same store as you move, so nothing outside them is held or drawn. */
export class Terrain {
  async load(q) {
    this.gen = new Gen(); const [st] = await Promise.all([stack(['grass', 'jungle', 'trail', 'rock', 'seabed', 'sand', 'litter', 'snow', 'redrock', 'gravel'], q.ground, Math.max(4, q.aniso)), this.gen.load()]); this.stack = st; const n = WIN * WIN;
    this.H = new Float32Array(n).fill(-20); this.B = new Uint8Array(n * 4); this.Z = new Uint8Array(n * 4); this.D = new Uint8Array(n * 4); this.C = new Uint8Array(n * 4); this.S = new Float32Array(n); this.W = new Float32Array(n).fill(-99); this.nm = new Uint8Array(n * 4); this.F = new Float32Array(n * 2);
    this.own = new Int32Array(TILES * TILES).fill(-1); this.lo = new Float32Array(256).fill(1e9); this.hi = new Float32Array(256).fill(-1e9); this.org = [1e9, 1e9]; this.job = null; this.queue = []; this.on = { load: [], free: [] };
    const T = (d, o = {}) => { const t = new THREE.DataTexture(d, WIN, WIN, o.f || THREE.RGBAFormat, o.t || THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = o.f ? THREE.NearestFilter : THREE.LinearMipmapLinearFilter; t.magFilter = o.f ? THREE.NearestFilter : THREE.LinearFilter; t.generateMipmaps = !o.f; t.anisotropy = o.f ? 1 : q.aniso; t.needsUpdate = true; return t; };
    U.tHeight.value = T(this.H, { f: THREE.RedFormat, t: THREE.FloatType }); U.tNormal.value = T(this.nm); U.tBiome.value = T(this.B); U.tZone.value = T(this.Z); U.tDetail.value = T(this.D); this.cover = U.tCover.value = T(this.C);
    this.R = q.lod; this.mesh();
  }
  slot(i, j) { return (j & 7) * 8 + (i & 7); }
  has(i, j) { return this.own[this.slot(i, j)] === key(i, j); }
  /** Follow the eye. ms: how long this frame may spend on new ground. Returns true when everything around you is ready. */
  follow(x, z, ms = 3, now = false) {
    const oi = Math.round(x / TILE) - 4, oj = Math.round(z / TILE) - 4; if (oi !== this.org[0] || oj !== this.org[1]) { this.org = [oi, oj]; U.uWin.value.set(oi * TILE, oj * TILE); this.queue = []; for (let j = oj; j < oj + 8; j++) for (let i = oi; i < oi + 8; i++) if (!this.has(i, j)) this.queue.push([Math.hypot(i * TILE + 18 - x, j * TILE + 18 - z), i, j]); this.queue.sort((a, b) => a[0] - b[0]); if (this.job && !(this.job.i >= oi && this.job.i < oi + 8 && this.job.j >= oj && this.job.j < oj + 8)) this.job = null; this.queue = this.queue.filter((q) => !(this.job && this.job.i === q[1] && this.job.j === q[2])); for (let s = 0; s < 64; s++) { const k = this.own[s]; if (k < 0) continue; const i = Math.floor(k / 1024) - 512, j = (k & 1023) - 512; if (i < oi || i >= oi + 8 || j < oj || j >= oj + 8) { this.own[s] = -1; for (const f of this.on.free) f(i, j, k); } } }
    const t0 = performance.now(); let fresh = 0; while (now || performance.now() - t0 < ms) { if (!this.job) { const q = this.queue.shift(); if (!q) break; this.job = { i: q[1], j: q[2], g: this.tile(q[1], q[2]) }; } if (this.job.g.next().done) { const { i, j } = this.job; this.job = null; fresh++; for (const f of this.on.load) f(i, j, key(i, j)); if (!now) break; } }
    if (fresh) { this.push(); this.changed = true; } return !this.job && !this.queue.length;
  }
  push() { for (const n of ['tHeight', 'tNormal', 'tBiome', 'tZone', 'tDetail', 'tCover']) U[n].value.needsUpdate = true; }
  // works out one tile, a few rows at a time
  *tile(ci, cj) {
    const G0 = this.gen, S = G0.seg.get(key(ci, cj)), A = 3, n = TC + A * 2, h = (this.th ||= new Float32Array(n * n)), o = (this.to ||= { w: new Float32Array(7) }), I = G0.isle, bx = ci * TC, bz = cj * TC, { H, B, Z, D, C, S: Sl, W, nm, F } = this; const mid = [ci * TILE + 18, cj * TILE + 18], q = S;
    const tmpB = (this.tb ||= new Float32Array(TC * TC * 12));
    for (let j = 0; j < n; j++) { for (let i = 0; i < n; i++) { const gi = bx + i - A, gj = bz + j - A, x = (gi + 0.5) * CELL, z = (gj + 0.5) * CELL; o.w.fill(0); G0.spot(x, z, q, o); h[j * n + i] = o.h; if (i >= A && j >= A && i < n - A && j < n - A) { const k = ((j - A) * TC + i - A) * 12; tmpB.set(o.w, k); tmpB[k + 7] = o.is; tmpB[k + 8] = o.wet; tmpB[k + 9] = o.path; tmpB[k + 10] = o.bare; tmpB[k + 11] = o.isle || 0; const w = (gj & 511) * WIN + (gi & 511); W[w] = o.wl; F[w * 2] = o.fx; F[w * 2 + 1] = o.fz; } } if (j % 6 === 5) yield; }
    const s0 = this.slot(ci, cj), loA = new Float32Array(4).fill(1e9), hiA = new Float32Array(4).fill(-1e9);
    for (let j = 0; j < TC; j++) { for (let i = 0; i < TC; i++) {
      const k = (j + A) * n + i + A, w = ((bz + j) & 511) * WIN + ((bx + i) & 511), y = h[k], dx = h[k - 1] - h[k + 1], dz = h[k - n] - h[k + n], l = 1 / Math.hypot(dx, 2 * CELL, dz), sl = Math.hypot(dx, dz) / 2 / CELL, t = (j * TC + i) * 12, x = (bx + i + 0.5) * CELL, z = (bz + j + 0.5) * CELL, w4 = w * 4; H[w] = y; Sl[w] = sl; nm[w4] = (dx * l * 0.5 + 0.5) * 255; nm[w4 + 1] = (2 * CELL * l * 0.5 + 0.5) * 255; nm[w4 + 2] = (dz * l * 0.5 + 0.5) * 255; nm[w4 + 3] = 255; const qd = (j >> 5) * 2 + (i >> 5); if (y < loA[qd]) loA[qd] = y; if (y > hiA[qd]) hiA[qd] = y;
      const av = (h[k - 3] + h[k + 3] + h[k - 3 * n] + h[k + 3 * n]) / 4, av2 = (h[k - 1] + h[k + 1] + h[k - n] + h[k + n]) / 4; let ao = clamp(0.56 + (y - av) * 0.42 + (y - av2) * 0.5), rock = 0, sand = 0, ju = 0, lit = 0, snow = 0, red = 0, ash = 0, mud = 0; const is = tmpB[t + 7], path = tmpB[t + 9], wet = tmpB[t + 8];
      if (is < 1) { const [jg, fo, de, sn, sw, vo, gr] = [tmpB[t], tmpB[t + 1], tmpB[t + 2], tmpB[t + 3], tmpB[t + 4], tmpB[t + 5], tmpB[t + 6]], nn = pn(x * 0.09, z * 0.09), hot = smooth(250, 130, Math.hypot(x - 2450, z + 4950) + nn * 30), cold = clamp(sn + smooth(120, 165, y + nn * 14)) * (1 - hot); rock = smooth(0.78, 1.12, sl + nn * 0.12) * (1 - sw * 0.5); const veg = 1 - rock, bch = smooth(3.1, 1.9, y + nn * 0.8) * (1 - cold) * (1 - vo) * (1 - sw * 0.75) * (tmpB[t + 8] > 0.35 && y > 0.4 ? 0.25 : 1); red = de; snow = cold * veg * smooth(-0.1, 0.9, y); ash = Math.max(vo, hot) * veg * (1 - cold); sand = Math.max(bch, de) * veg * (1 - snow) * (1 - ash); mud = sw * veg * (1 - sand); const rest = Math.max(0, veg - snow - ash - sand - mud), tt = jg + fo + gr || 1; ju = rest * jg / tt; lit = rest * fo / tt * smooth(-0.55, 0.1, nn + 0.12); }
      if (is > 0) { const e = tmpB[t + 11] * 4, m = (a, b) => a * (1 - is) + b / 255 * is; rock = m(rock, I.B[e]); sand = m(sand, I.B[e + 1]); ju = m(ju, I.B[e + 2]); lit *= 1 - is; snow *= 1 - is; red *= 1 - is; ash *= 1 - is; mud *= 1 - is; ao = m(ao, I.D[e]); }
      B[w4] = rock * 255; B[w4 + 1] = sand * 255; B[w4 + 2] = ju * 255; B[w4 + 3] = lit * 255; Z[w4] = snow * 255; Z[w4 + 1] = red * 255; Z[w4 + 2] = ash * 255; Z[w4 + 3] = mud * 255; D[w4] = ao * 255; D[w4 + 1] = clamp(wet) * 255; D[w4 + 2] = clamp(path) * 255; D[w4 + 3] = 255 - clamp(Math.max(tmpB[t + 10], is > 0 ? Math.max(smooth(6.2, 4.6, Math.hypot(x - 6.5, z - 30.5)), smooth(5.7, 4.2, Math.hypot(x - 30, z - 16))) : 0)) * 255; C[w4] = C[w4 + 1] = C[w4 + 2] = 0; C[w4 + 3] = sand * 255;
    } if (j % 12 === 11) yield; }
    for (let e = 0; e < 4; e++) { this.lo[s0 * 4 + e] = loA[e]; this.hi[s0 * 4 + e] = hiA[e]; } this.own[s0] = key(ci, cj);
  }
  loaded(x, z) { return this.has(Math.floor(x / TILE), Math.floor(z / TILE)); }
  height(x, z) { const u = x / CELL - 0.5, v = z / CELL - 0.5, i = Math.floor(u), j = Math.floor(v), T = TC; if (!(this.has(Math.floor(i / T), Math.floor(j / T)) && this.has(Math.floor((i + 1) / T), Math.floor((j + 1) / T)))) return this.gen.height(x, z); const a = u - i, b = v - j, H = this.H, i0 = i & 511, i1 = (i + 1) & 511, j0 = (j & 511) * WIN, j1 = ((j + 1) & 511) * WIN; return lerp(lerp(H[j0 + i0], H[j0 + i1], a), lerp(H[j1 + i0], H[j1 + i1], a), b); }
  at(x, z) { return (Math.floor(z / CELL) & 511) * WIN + (Math.floor(x / CELL) & 511); }
  slope(x, z) { return this.S[this.at(x, z)]; }
  // rock, sand, jungle, grass, litter, snow, ash, mud
  biome(x, z) { const k = this.at(x, z) * 4, B = this.B, Z = this.Z, s = B[k] / 255, d = B[k + 1] / 255, j = B[k + 2] / 255, l = B[k + 3] / 255, n = Z[k] / 255, a = Z[k + 2] / 255, m = Z[k + 3] / 255; return [s, d, j, Math.max(0, 1 - s - d - j - l - n - a - m), l, n, a, m]; }
  /** surface of a lake or river here, or -99 */
  water(x, z) { return this.loaded(x, z) ? this.W[this.at(x, z)] : -99; }
  // within m metres of fresh water
  fresh(x, z, m = 0) { const k = this.at(x, z); return this.H[k] > 0 && this.D[k * 4 + 1] / 255 > (m > 2 ? 0.25 : m > 0 ? 0.55 : 0.8); }
  // how closed the canopy is round about: 0 open sky, 1 deep forest
  gloom(x, z) { let s = 0; for (const [i, j] of [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]]) s += this.C[this.at(x + i, z + j) * 4]; return clamp((s / 1275 - 0.15) / 0.6); }
  path(x, z) { return this.D[this.at(x, z) * 4 + 2] / 255; }
  // stamp a tree's crown into the cover map (shade on the ground, leaf litter, height of canopy). only: one tile, or every tile that exists
  stamp(x, z, r, h, dense, only) { x = x / CELL - 0.5; z = z / CELL - 0.5; r /= CELL; const C = this.C, R = r * 1.25, i0 = Math.ceil(x - R), i1 = Math.floor(x + R), j0 = Math.ceil(z - R), j1 = Math.floor(z + R); for (let cj = Math.floor(j0 / TC); cj <= Math.floor(j1 / TC); cj++) for (let ci = Math.floor(i0 / TC); ci <= Math.floor(i1 / TC); ci++) { if (!this.has(ci, cj) || (only !== undefined && only !== key(ci, cj))) continue; for (let j = Math.max(j0, cj * TC); j <= Math.min(j1, cj * TC + TC - 1); j++) for (let i = Math.max(i0, ci * TC); i <= Math.min(i1, ci * TC + TC - 1); i++) { const d = Math.hypot(i - x, j - z) / r, k = ((j & 511) * WIN + (i & 511)) * 4; if (d > 1.25) continue; const v = clamp(1.25 - d) * dense; C[k] = Math.min(235, C[k] + (255 - C[k]) * v * 0.62); C[k + 1] = Math.min(255, C[k + 1] + 255 * v * 0.7); C[k + 2] = Math.max(C[k + 2], h / 48 * 255 * clamp(1.5 - d)); } } }
  mesh() {
    const n = G + 3, p = [], idx = []; // a skirt hangs from the outer ring to hide any seam
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) p.push(clamp(i - 1, 0, G), i === 0 || j === 0 || i === n - 1 || j === n - 1 ? 1 : 0, clamp(j - 1, 0, G));
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; (i + j) & 1 ? idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1) : idx.push(a, a + n, a + n + 1, a, a + n + 1, a + 1); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx); this.nodes = new THREE.InstancedBufferAttribute(new Float32Array(600 * 3), 3); this.nodes.setUsage(THREE.DynamicDrawUsage); g.setAttribute('node', this.nodes); this.geo = g;
    this.u = { uR: { value: this.R }, uAlt: { value: 0 }, uRich: { value: 1 }, tA: { value: this.stack[0] }, tB: { value: this.stack[1] } };
    const mat = wire(new THREE.MeshLambertMaterial(), {
      key: 'terrain', vertGlsl: true, uniforms: this.u, vPars: 'attribute vec3 node;uniform float uR,uAlt;',
      vert: `vec2 g=position.xz;float cell=node.z/${G}.;vec2 w=node.xy+g*cell;float dd=max(length(w-uCam.xz),uAlt);float mk=smoothstep(1.5,1.92,dd/(uR*node.z));g-=fract(g*.5)*2.*mk;w=node.xy+g*cell;float fk=smoothstep(88.,112.,length(w-uCam.xz));transformed=vec3(w.x,mix(landAt(w),farH(w),fk)-position.y*cell*1.6,w.y);`,
      pars: GROUND,
      map: /* glsl */`
vec2 xz=vWPos.xz;float dist=length(vWPos-cameraPosition);vec3 gN=normalize(texture2D(tNormal,mapUv(xz)).xyz*2.-1.);vec4 det=texture2D(tDetail,mapUv(xz)),cov=texture2D(tCover,mapUv(xz));vec4 B,Zn;float red;groundAt(xz,B,Zn,red);float y=vWPos.y;
float dw=max(0.,-y);vec2 sx=xz;if(dw>0.&&uUnder<.5){sx+=(rip(xz*.09+uTime*vec2(.02,.013))+rip(xz.yx*.23-uTime*vec2(.03,.021))*.5)*min(dw,2.)*.22;}
float nA=texture2D(tNoise,xz*.031).r,nB=texture2D(tNoise,xz*.17).g,nC=texture2D(tNoise,xz*.0111).r;float sl=1.-gN.y;
float swash=.13+.12*sin(uTime*.55+nC*14.)+(nB-.5)*.12;float wet=smoothstep(.75+(nB-.5)*.3,.08,y)*.72;wet=max(wet,smoothstep(swash+.13,swash-.03,y));float land=smoothstep(-.4,.4,y);
float pond=land*smoothstep(.45,.95,det.g);wet=max(wet,pond*.75);float path=smoothstep(.22,.7,det.b+(nB-.5)*.5);
vec3 fr=vec3(0.);float ftx=max(length(dFdx(xz)),length(dFdy(xz)));
#ifdef RINGS
fr=crag(xz,ftx);
#endif
float cliff=max(smoothstep(.35,.62,B.x+(nB-.5)*.5+fr.z*.3),smoothstep(.24,.36,sl+(nB-.5)*.16+(nA-.5)*.1+fr.z*.1)*(1.-Zn.y*.55));cliff*=smoothstep(-9.,-2.,y);cliff=max(cliff,pond*smoothstep(.42,.6,nB+pond*.12)*.85);
float veg=1.-cliff;float bed=smoothstep(-.25,-1.1,y);float lit=saturate(cov.g*.9+(nB-.5)*.7)*B.w;
float w0=B.w*veg*(1.-lit)*(1.-path)*land,w1=(B.z+lit)*veg*(1.-path)*land,w2=path*veg*(1.-B.y*.72),w3=cliff,w4=veg*bed*(1.-path),w5=B.y*veg*(1.-path*(1.-B.y*.8))*(1.-bed)+.001;float snowy=saturate(Zn.y*1.6-.1);float sn=smoothstep(.34,.5,Zn.y+(nB-.5)*.62+(nA-.5)*.3)*step(.02,Zn.y);float w6=(Zn.x+Zn.w)*veg*(1.-path)*land,w7=sn*veg*(1.-path*.45*(1.-smoothstep(.6,.9,Zn.y)))*land,w9=Zn.z*veg*(1.-path)*smoothstep(-1.2,0.,y);w2*=1.-snowy*.8;{float q=1.-sn*.94;w0*=q;w1*=q;w6*=q;}
float far=smoothstep(7.,60.,dist);aC=aN=vec3(0.);aW=1e-4;aR=8e-5;float scree=0.;vec2 dx=dFdx(xz)*uMipK,dy=dFdy(xz)*uMipK;
// slopes: turf holds on the flat, breaks up into bare earth as it gets steeper, then loose stones, then rock (cliff)
{float st=sl+(nB-.5)*.09+(nA-.5)*.07+fr.z*.05,e=smoothstep(.075,.17,st)*land*(1.-snowy),g=smoothstep(.15,.25,st)*land*(1.-snowy);float q=(w0*.85+w1*.45+w6*.5)*e;w0*=1.-.85*e;w1*=1.-.45*e;w6*=1.-.5*e;w2+=q*(1.-g*.7);scree=q*g*.7;}
float peb=w5*(red*.95+land*.3*(1.-red))*smoothstep(.5,.62,nA*.45+nB*.55-.12*(1.-red))*smoothstep(.72,.95,gN.y);w5-=peb*.9;peb+=scree;
// the ground has depth: what stands up hides what lies behind it, seen a little differently by each eye
gRel=1.;float nearK=uRich*(1.-smoothstep(4.,12.,dist))*step(dw,.001)*(1.-w3),gH=.5;vec2 gx=xz;
if(nearK>.01){vec3 Vw=normalize(cameraPosition-vWPos);float id=0.,sc=.42,dp=.05,m=w0;if(w1>m){m=w1;id=1.;sc=.4;dp=.06;}if(w2>m){m=w2;id=2.;sc=.38;dp=.05;}if(w5>m){m=w5;id=5.;sc=.27;dp=.022;}if(w6>m){m=w6;id=6.;sc=.36;dp=.07;}if(w7>m){m=w7;id=7.;sc=.23;dp=.05;}if(w9>m){m=w9;id=9.;sc=.3;dp=.07;}if(peb>m){m=peb;id=9.;sc=.55;dp=.045;}
 vec2 pv=Vw.xz/max(Vw.y,.36)*dp*nearK*smoothstep(.2,.7,m);vec2 qx=dx*sc,qy=dy*sc;float h0=textureGrad(tA,vec3(xz*sc,id),qx,qy).a;gH=textureGrad(tA,vec3((xz+pv*(h0-.5))*sc,id),qx,qy).a;gH=mix(gH,h0,.4);gx=xz+pv*(gH-.5);
 vec2 sd=uLit.xz/max(uLit.y,.3)*.028;float hs=max(textureGrad(tA,vec3((gx+sd*.4)*sc,id),qx,qy).a-.09,textureGrad(tA,vec3((gx+sd)*sc,id),qx,qy).a-.2);gRel=1.-saturate((hs-gH)*3.2)*.75*nearK;}
if(w0>.02)lay(w0,0.,gx*.42,dx*.42,dy*.42,far,meadow(xz)*mix(vec3(.9,.95,.82),vec3(1.1,1.12,1.),smoothstep(12.,34.,dist)),1.);
if(w1>.02)lay(w1,1.,gx*.4,dx*.4,dy*.4,far*.6,mix(mix(vec3(.82,.86,.78),vec3(1.12,1.08,.94),nA),mix(vec3(.3,.5,.2),vec3(.52,.74,.3),nB),smoothstep(9.,30.,dist)*B.z*(1.-lit)*smoothstep(.2,.55,nA*.5+nB*.5)*.85),1.2);
if(w2>.02)lay(w2,2.,gx*.38,dx*.38,dy*.38,far,vec3(1.,.97,.92)*mix(.88,1.1,nA),1.1);
if(w3>.02){float up=smoothstep(.45,.8,gN.y+(nB-.5)*.5);float moss=up*(.35+B.z*.65)*land*smoothstep(1.5,4.,y);float bar=smoothstep(1.7,.5,y+(nB-.5)*1.2);vec3 rt=mix(vec3(1.),vec3(.36,.5,.2),moss*.85);rt=mix(rt,vec3(.5,.47,.4),bar*.8);rt*=mix(vec3(1.),vec3(.6,.72,.5),pond*.7);if(red>.5){rt=mix(vec3(.98,.9,.84),vec3(1.22,1.02,.88),nA)*mix(1.,.72,bar);side(w3,8.,vWPos,gN,.12,far,rt,1.2);}else{rt=mix(rt,vec3(.3,.27,.27)*(.75+nB*.6),saturate(Zn.z*1.5+texture2D(tZone,mapUv(xz)).b)*step(.004,Zn.z+texture2D(tZone,mapUv(xz)).b));side(w3,3.,vWPos,gN,.17,far,rt,1.15);float cap=smoothstep(.52,.74,gN.y+(nB-.5)*.45)*texture2D(tZone,mapUv(xz)).r;float zs=max(cap,0.);aC=mix(aC,vec3(.78,.84,.9)*aW,zs*step(.02,texture2D(tZone,mapUv(xz)).r)*saturate(w3*2.));}}
if(w4>.02){float gr=smoothstep(.25,.8,det.g+(nB-.5)*.5),wd=max(gr*(1.-.55*Zn.x)*smoothstep(.1,.5,det.g),smoothstep(.56,.66,nA*.55+texture2D(tNoise,xz*.031+.6).g*.45)*smoothstep(-1.6,-3.2,y)*.8);if(wd>.03)lay(w4*wd,4.,sx*.2,dx*.2,dy*.2,far*.7,mix(vec3(1.08,1.06,1.),vec3(.42,.52,.3),gr*.75),1.);if(wd<.97)lay(w4*(1.-wd),5.,xz*.2,dx*.2,dy*.2,far*.7,mix(vec3(1.1,1.02,.86),vec3(1.28,1.2,1.02),nA),1.);}
if(w5>.02)lay(w5,5.,gx*.27,dx*.27,dy*.27,far*.7,mix(mix(vec3(1.12,1.03,.88),vec3(1.32,1.22,1.06),nA)*mix(.86,1.06,smoothstep(.3,.62,nB)),mix(vec3(.98,.74,.5),vec3(1.1,.84,.56),nA),red),mix(.62,.5,red)*(1.-far*.45)*(1.-smoothstep(1.15,.5,y)*.8*land));
if(w6>.02){float mu=Zn.w/max(Zn.x+Zn.w,1e-3);lay(w6,6.,gx*.36,dx*.36,dy*.36,far,mix(mix(vec3(.86,.95,.68),vec3(1.05,1.,.8),nA),mix(vec3(.4,.5,.27),vec3(.62,.62,.4),nB),mu),1.1);wet=max(wet,mu*smoothstep(1.6,.5,y+nB*.8)*.7);}
if(w7>.02)lay(w7,7.,gx*.23,dx*.23,dy*.23,far*.6,mix(vec3(.86,.93,1.03),vec3(1.05,1.04,1.02),nA)*1.06,.9);
if(w9>.02)lay(w9,9.,gx*.3,dx*.3,dy*.3,far,mix(vec3(.24,.22,.23),vec3(.44,.38,.36),nB),1.2);
if(peb>.02)lay(peb,9.,gx*.55,dx*.55,dy*.55,far,mix(vec3(1.5,1.4,1.24),mix(vec3(1.25,.86,.6),vec3(1.5,1.02,.7),nA),red),1.3);
aC/=aW;aN/=aW;gRo=aR/aW;
#ifdef RINGS
{float kr=w3+.55*(w2+peb)+.3*(w0+w1+w6+w9)+.12*(w5+w7);float fk=kr*smoothstep(1.5,9.,dist)*land;aN-=vec3(fr.x,0.,fr.y)*fk*1.5;aC*=1.+clamp(fr.z,-.6,.6)*(.18+.34*w3)*land;}
#endif
if(nearK>.01){float sid=w5+w7>.5?5.:9.,ms=w5+w7>.5?3.1:1.63;vec2 u2=gx.yx*ms+.37;vec4 md=textureGrad(tA,vec3(u2,sid),dx.yx*ms,dy.yx*ms);vec3 mn=textureGrad(tB,vec3(u2,sid),dx.yx*ms,dy.yx*ms).xyz*2.-1.;float mk=nearK*smoothstep(9.,2.5,dist);aC*=mix(1.,.5+md.a,mk*.62);gRo=clamp(gRo+(.5-md.a)*.24*mk,.1,1.);aN+=vec3(-mn.y,0.,mn.x)*(w5+w7>.5?.34:.5)*mk;}
if(w5*(1.-red)*land>.05){float ph=xz.x*5.2-xz.y*13.+texture2D(tNoise,xz*.019).r*34.+texture2D(tNoise,xz*.083).g*6.;aN+=vec3(.36,0.,-.9)*(cos(ph)+.3*cos(ph*2.+.6))*.2*w5*(1.-red)*(1.-smoothstep(9.,30.,dist))*smoothstep(1.1,1.7,y)*smoothstep(.42,.66,texture2D(tNoise,xz*.027+.2).b);}
if(w5*red>.02){vec2 rw=texture2D(tNoise,xz*.013).rg*31.+texture2D(tNoise,xz*.061).rg*7.;float ph=xz.x*9.5+xz.y*3.2+rw.x+rw.y*.4;aN+=vec3(.95,0.,.32)*(cos(ph)+.35*cos(ph*2.+.6))*.3*red*w5*(1.-smoothstep(16.,48.,dist))*smoothstep(.3,.62,texture2D(tNoise,xz*.019+.4).b);}gWet=wet*(1.-bed);aC*=mix(.88,1.1,nC);float shine=1.-clamp(w3*1.4,0.,1.)*.78;float line=smoothstep(.035,.0,abs(y-.62-(nC-.5)*.5-(nB-.5)*.22))*B.y*smoothstep(.52,.72,texture2D(tNoise,xz*1.9).b*.6+texture2D(tNoise,xz*.23).r*.45);aC=mix(aC,vec3(.16,.12,.07),line*.5);aC*=1.-gWet*mix(.12,.46,smoothstep(-.35,.02,y));gWet*=shine;
float rwet=uWet*(1.-w5)*land*(1.-bed);gPud=0.;if(rwet>.01){float pn=texture2D(tNoise,xz*.041).r*.6+texture2D(tNoise,xz*.15+.3).g*.4+(nB-.5)*.12;gPud=smoothstep(0.,.07,pn+path*.07-(.8-.17*uWet))*smoothstep(.965,.995,gN.y)*(1.-far)*smoothstep(.3,.8,rwet);aC*=1.-rwet*.36*(1.-w3*.4);aC=mix(aC,aC*.55,gPud);gWet=max(gWet,max(rwet*.34*shine,gPud));}
vec3 wN=normalize(gN+aN*mix(1.,.35,far)*(1.-wet*.86));wN=normalize(mix(wN,gN,w7*.35));if(gPud>.01){vec2 rg=dist<30.?rings(xz)*uRain*.45:vec2(0.);wN=normalize(mix(wN,normalize(vec3(rg.x,1.,rg.y)),gPud));}gAo=clamp(.42+det.r*1.05,.3,1.12)*(1.-cov.r*.42*(1.-uFill))*mix(1.,.62+gH*.76,nearK);gGl=0.;diffuseColor.rgb=aC;`,
      normal: 'normal=normalize((viewMatrix*vec4(wN,0.)).xyz);',
      end: /* glsl */`outgoingLight=reflectedLight.directDiffuse*gRel+reflectedLight.indirectDiffuse*gAo;
outgoingLight+=diffuseColor.rgb*lavaGlow(vWPos,wN);
gWet*=smoothstep(-.07,.03,vWPos.y);
{vec3 V=normalize(cameraPosition-vWPos);float sv=directLight.color.g/max(uSunCol.g,.01);outgoingLight+=gleam(wN,V,mix(mix(gRo,min(gRo,.34),gWet*.85),.07,gPud),sv,gAo,gWet);

float fr=pow(1.-saturate(dot(normalize(mix(gN,wN,.3)),V)),5.);vec3 rr=reflect(-V,normalize(mix(gN,wN,mix(.3,1.,gPud))));rr.y=abs(rr.y);vec3 rs=stormTint(skyLut(rr),rr.y)*mix(vec3(1.),skyOpen(vWPos),.75);if(gWet>.03&&fr>.03&&vWPos.y<3.){float op=1.;for(int i=0;i<3;i++){float s=i==0?6.:i==1?17.:40.;vec3 q=vWPos+rr*s;vec4 cv=texture2D(tCover,mapUv(q.xz));op*=1.-smoothstep(-.4,.6+s*.05,landAt(q.xz)+cv.b*46.*smoothstep(.1,.45,cv.r)-q.y);}op*=mix(1.,smoothstep(.02,.4,rr.y),smoothstep(.5,2.5,landAt(vWPos.xz+rr.xz*45.)));rs=mix(uSkyA*vec3(.05,.066,.036)+uSunCol*vec3(.012,.017,.007),rs,op)*.7;}outgoingLight+=rs*mix(min(fr,mix(.3,1.,smoothstep(0.,.5,1.-uWet)))*.8*(1.-far*uWet*.7),.03+.97*fr,gPud)*gWet;}`,
    });
    this.obj = new THREE.Mesh(g, mat); this.obj.frustumCulled = false; this.obj.receiveShadow = true; this.obj.matrixAutoUpdate = false; this.fr = new THREE.Frustum(); this.box = new THREE.Box3(); this.pm = new THREE.Matrix4();
  }
  update(cams) {
    const c = U.uCam.value, alt = Math.max(0, c.y - Math.max(0, this.height(c.x, c.z))), A = this.nodes.array, R = this.R; this.u.uAlt.value = alt; this.u.uR.value = R; let n = 0;
    const fr = cams.map((cam) => { this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); return new THREE.Frustum().setFromProjectionMatrix(this.pm); }), seen = (x, z, s, lo, hi) => { this.box.min.set(x, lo - 3, z); this.box.max.set(x + s, hi + 1, z + s); if (fr.some((f) => f.intersectsBox(this.box))) return true; if (this.twin === null || this.twin === undefined) return false; this.box.min.y = 2 * this.twin - hi - 1; this.box.max.y = 2 * this.twin - lo + 3; /* its picture in the water */ return fr.some((f) => f.intersectsBox(this.box)); }, near = (x, z, s) => Math.hypot(Math.max(x - c.x, 0, c.x - x - s), Math.max(z - c.z, 0, c.z - z - s));
    const [oi, oj] = this.org; for (let j = oj; j < oj + 8; j++) for (let i = oi; i < oi + 8; i++) { if (!this.has(i, j)) continue; const x = i * TILE, z = j * TILE, e = this.slot(i, j) * 4; if (near(x, z, TILE) > 124) continue; const D = Math.max(alt, near(x, z, TILE)); if (D < R * TILE) { for (let q = 0; q < 4; q++) { const x2 = x + (q & 1) * 18, z2 = z + (q >> 1) * 18; if (near(x2, z2, 18) > 124 || !seen(x2, z2, 18, this.lo[e + q], this.hi[e + q])) continue; A[n * 3] = x2; A[n * 3 + 1] = z2; A[n * 3 + 2] = 18; n++; } } else { if (!seen(x, z, TILE, Math.min(...this.lo.subarray(e, e + 4)), Math.max(...this.hi.subarray(e, e + 4)))) continue; A[n * 3] = x; A[n * 3 + 1] = z; A[n * 3 + 2] = TILE; n++; } }
    this.geo.instanceCount = n; this.nodes.needsUpdate = true; this.count = n;
  }
}
/** Long shadows: marches from every patch of ground towards the light. R = hills, G = tree cover. */
export class Shade {
  constructor(sky, size = 512) {
    this.sky = sky; this.rt = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, type: THREE.UnsignedByteType, generateMipmaps: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }); U.tShade.value = this.rt.texture; const u = { ...U, tShade: { value: null } }; this.dir = { value: new THREE.Vector3(0, 1, 0) };
    const m = raw({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { ...u, uL: this.dir }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 vUv;uniform vec3 uL;
//GLSL
void main(){vec2 p=uWin+mod(vUv*288.-uWin,288.);float h=landAt(p)+.35;vec2 d=normalize(uL.xz+1e-5);float tn=uL.y/max(length(uL.xz),1e-3);float s=1.,t=1.5;for(int i=0;i<72;i++){vec2 q=p+d*t;if(!inWin(q))break;float y=h+t*tn;if(t>150.)break;s=min(s,.5+.5*(y-landAt(q))/(.35+t*.028));if(s<.01)break;t*=1.055;t+=.9;}
float g=0.;for(int i=0;i<14;i++){float k=(float(i)+hash12(gl_FragCoord.xy))*2.1;vec2 q=p+d*k;if(!inWin(q))break;vec4 c=texture2D(tCover,mapUv(q));float top=c.b*48.;float y=h+k*tn-landAt(q);g+=step(top*.22,y)*step(y,top)*c.r*.34;}
gl_FragColor=vec4(smoothstep(.02,.98,s),exp(-g*1.5),0.,1.);}` });
    m.uniforms.tShade = { value: null }; this.m = m; this.last = new THREE.Vector3();
  }
  update(dir, force) { if (!force && this.last.distanceTo(dir) < 0.0035) return false; this.last.copy(dir); this.dir.value.copy(dir); if (this.dir.value.y < 0.02) this.dir.value.y = 0.02; this.sky.pass(this.m, this.rt); return true; }
}

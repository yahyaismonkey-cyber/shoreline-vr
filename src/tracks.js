// Footprints. Everyone who walks on something soft leaves them: you, your friends, people and animals. Rain and time take them away again.
// Each print is a small patch laid on the ground that is lit like a hollow, so it reads as pressed in from every side.
import * as THREE from 'three';
import { raw } from './core.js';
import { clamp } from './util.js';
const N = 420, LIFE = 260, IDX = [0, 1, 2, 1, 3, 2];
//  how well each kind of ground takes a print: rock, sand, jungle, grass, litter, snow, ash, mud
const SOFT = [0, 0.95, 0.42, 0.2, 0.3, 1.1, 0.85, 1.05];
const PAW = 1, HOOF = 2, BIRD = 3, SHOE = 4;
const KIND = [[/horse|mount|donkey/, SHOE, 0.075], [/camel|bactrian/, HOOF, 0.11], [/deer|stag|boar|bison|goat|sheep|ox|moose|ibex|warthog|aurochs|cow/, HOOF, 0.05], [/crow|fowl|macaw|eagle|vulture|goose|duck|swan|pheasant|grouse|hen/, BIRD, 0.045], [/rabbit|hare/, PAW, 0.024], [/fox|coyote|dhole|dog/, PAW, 0.036], [/wolf/, PAW, 0.052], [/croc/, PAW, 0.08], [/./, PAW, 0.1]];
const sort = {}; const sortOf = (k) => (sort[k] ||= KIND.find(([r]) => r.test(k)));
export class Tracks {
  constructor(world, scene) {
    this.w = world; this.i = 0; this.t = 0; this.walkers = new WeakMap(); this.me = {}; const g = new THREE.BufferGeometry(), put = (k, n) => { const a = new THREE.BufferAttribute(new Float32Array(N * 4 * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; this.P = put('position', 3); this.A = put('a', 4); this.B = put('b', 3); this.B.array.fill(-1e4);
    const I = new Uint16Array(N * 6); for (let s = 0; s < N; s++) for (let k = 0; k < 6; k++) I[s * 6 + k] = s * 4 + IDX[k]; g.setIndex(new THREE.BufferAttribute(I, 1)); this.u = { uT: { value: 0 } };
    this.m = new THREE.Mesh(g, raw({ transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -1.5, uniforms: this.u, defines: { SUNMAP: 1 },
      vertexShader: `attribute vec4 a;attribute vec3 b;uniform float uT;varying vec4 q;varying vec3 k,vP;void main(){q=a;vP=position;vec4 v=viewMatrix*vec4(position,1.);float age=uT-b.x;k=vec3(b.y*(1.-smoothstep(${(LIFE * 0.45).toFixed(1)},${LIFE}.,age))*(1.-smoothstep(11.,17.,length(v.xyz))),cos(b.z),sin(b.z));gl_Position=k.x>.004?projectionMatrix*v:vec4(2.,2.,2.,1.);}`,
      fragmentShader: `varying vec4 q;varying vec3 k,vP;
//GLSL
float el(vec2 p,vec2 c,vec2 r){p=(p-c)/r;return smoothstep(1.3,.42,length(p));}
float bar(vec2 p,vec2 a,vec2 b,float r){vec2 d=b-a;float t=clamp(dot(p-a,d)/dot(d,d),0.,1.);return smoothstep(r*1.9,r*.3,length(p-a-d*t));}
float hollow(vec2 p){float id=q.z;if(id<.5){float s=max(el(p,vec2(-.02,.34),vec2(.34,.52)),max(el(p,vec2(.0,-.62),vec2(.27,.3)),el(p,vec2(.03,-.2),vec2(.2,.4))*.72));float tr=.5+.5*sin(p.y*21.);return s*(.93+.07*tr*smoothstep(.3,.12,abs(p.x)));}
 if(id<1.5){float s=el(p,vec2(0.,-.26),vec2(.5,.42));for(int i=0;i<4;i++){float x=(float(i)-1.5)*.36;s=max(s,el(p,vec2(x,.52-abs(x)*.42),vec2(.17,.25)));}return s;}
 if(id<2.5)return max(el(p,vec2(-.27,.05),vec2(.22,.72)),el(p,vec2(.27,.05),vec2(.22,.72)));
 if(id<3.5)return max(max(bar(p,vec2(0.,-.75),vec2(0.,.85),.09),bar(p,vec2(0.,-.3),vec2(-.6,.5),.08)),bar(p,vec2(0.,-.3),vec2(.6,.5),.08));
 float r=length(p*vec2(1.12,1.));return smoothstep(1.02,.7,r)*mix(1.,.45,smoothstep(.72,.36,length((p-vec2(0.,-.12))*vec2(1.2,1.))))*mix(1.,.3,smoothstep(.3,.1,abs(p.x))*smoothstep(-.35,-.8,p.y));}
void main(){vec2 p=q.xy;float h=hollow(p),e=.07;vec2 g=vec2(hollow(p+vec2(e,0.))-h,hollow(p+vec2(0.,e))-h)/e;float rim=smoothstep(1.,.5,length(p*vec2(.92,.8)))*(1.-h);float sw=fract(q.w);g.x*=q.w>1.5?-1.:1.;vec2 w=g.x*vec2(k.y,-k.z)-g.y*vec2(k.z,k.y);
 float sun=sunVis(vP)*sunMap(vP);vec2 L=uLit.xz/max(uLit.y,.28);float wob=.82+.36*fract(sin(dot(floor(vP.xz*90.),vec2(12.9898,78.233)))*43758.5453);float shoe=step(q.z,.5);float lit=(dot(w,L)*mix(.085,.13,shoe)*sun*(1.-uStorm)+dot(w,normalize(uLit.xz+1e-4))*.022)*wob;float s=1.+lit/(1.+abs(lit)*1.8)-h*(mix(.15,.21,shoe)+.1*sw)*wob+rim*.035;gl_FragColor=vec4(vec3(.5*mix(1.,max(s,.12),saturate(k.x))),1.);}` }));
    this.m.frustumCulled = false; this.m.renderOrder = -3; scene.add(this.m);
  }
  /** one print. id: kind of foot, l: half its length */
  put(id, x, z, yaw, l, y, side = 1) {
    const w = this.w, L = w.land, h = L.height(x, z); if (y > h + 0.12 || w.depth(x, z) > 0.03 || h < 0.12) return; const m = w.biome(x, z); let k = 0; m.forEach((v, i) => { k += v * SOFT[i]; }); k *= 1 - 0.55 * L.path(x, z); if (k < 0.12) return;
    const s = this.i, wide = l * (id === 0 ? 0.74 : 0.95), S = Math.sin(yaw), Co = Math.cos(yaw), P = this.P.array, A = this.A.array, B = this.B.array; this.i = (s + 1) % N;
    for (let i = 0; i < 4; i++) { const u = i & 1 ? 1 : -1, v = i & 2 ? 1 : -1, n = s * 4 + i, X = x + Co * u * wide - S * v * l * 1.1, Z = z - S * u * wide - Co * v * l * 1.1; P[n * 3] = X; P[n * 3 + 1] = L.height(X, Z) + 0.012; P[n * 3 + 2] = Z; A[n * 4] = u * side * 0.74 * 1.35; A[n * 4 + 1] = v * 1.1; A[n * 4 + 2] = id; A[n * 4 + 3] = m[5] * 0.99 + (side < 0 ? 2 : 0); B[n * 3] = this.t; B[n * 3 + 1] = clamp(k); B[n * 3 + 2] = yaw; }
    for (const a of [this.P, this.A, this.B]) { a.addUpdateRange(s * 4 * a.itemSize, 4 * a.itemSize); a.needsUpdate = true; }
  }
  /** someone moves on: a print for every half stride. gap: how far the feet stand apart */
  walk(o, x, z, yaw, stride, gap, id, l, y) {
    const q = o.trk ||= { x, z, n: 0 }; const d = Math.hypot(x - q.x, z - q.z); if (d > 6) { q.x = x; q.z = z; return; } if (d < stride) return; const a = Math.atan2(-(x - q.x), -(z - q.z)), s = (q.n = 1 - q.n) ? 1 : -1; q.x = x; q.z = z; const way = yaw === null || Math.abs(((a - yaw + 9.4248) % 6.2832) - 3.1416) < 0.7 ? a : yaw; this.put(id, x + Math.cos(way) * gap * s, z - Math.sin(way) * gap * s, way, l, y, s);
  }
  update(dt, eye, me, mates, folk) {
    if (!this.P.needsUpdate) for (const a of [this.P, this.A, this.B]) a.clearUpdateRanges(); const c = this.w.climate.now; this.t += dt * (1 + 9 * (c.rain || 0) + 7 * (c.snow || 0) + 9 * (c.sand || 0)); if (this.t > 5e4) { this.t -= 5e4; const B = this.B.array; for (let i = 0; i < B.length; i += 3) B[i] -= 5e4; this.B.clearUpdateRanges(); this.B.needsUpdate = true; } this.u.uT.value = this.t;
    if (me && !me.off) this.walk(this.me, me.x, me.z, me.yaw, 0.68, 0.11, 0, 0.15, me.y); else this.me.trk = null;
    for (const m of mates || []) if (m.x !== undefined && Math.abs(m.x - eye.x) + Math.abs(m.z - eye.z) < 60) this.walk(m, m.x, m.z, m.yaw || 0, 0.68, 0.11, 0, 0.15, m.y);
    for (const b of folk || []) if (b.x !== undefined && b.st !== 'dead') this.walk(b, b.x, b.z, null, 0.7 * (b.k || 1), 0.12, 0, 0.16 * (b.k || 1), b.y);
    for (const b of this.w.bears?.list || []) { if (b.st === 'dead' || b.air > 0.1 || Math.abs(b.x - eye.x) + Math.abs(b.z - eye.z) > 55) continue; const [, id, l] = sortOf(b.kind), k = b.k || 1; this.walk(b, b.x, b.z, null, id === BIRD ? 0.1 : l * 5.5 + 0.12, id === BIRD ? 0.05 : (b.B?.wd || 0.3) * 0.42 * k, id, l * k, b.y ?? 0); }
  }
}

// What flies off things: splinters and stone chips, dust that hangs for a moment, gun smoke, and the empty cases a gun throws out.
import * as THREE from 'three';
import { raw, THIN } from './core.js';
import { Build, ico, cyl, V, HP } from './build.js';
import { clamp } from './util.js';
const CHIPS = 72, DUST = 40, CASES = 10, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3();
// by colour: what comes off, how much of it is dust
const SORT = { '#d8b98c': 'wood', '#cfd08a': 'wood', '#6b1f16': 'blood', '#ff8a9a': 'soft', '#a8926c': 'dirt', '#d8c7a6': 'dirt' };
const rnd = (a, b) => a + Math.random() * (b - a);
export class Grit {
  constructor(world, scene) {
    this.w = world; this.L = []; this.D = []; this.C = [];
    const put = (g, n) => { const m = new THREE.InstancedMesh(g, world.prop, n); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); m.frustumCulled = false; m.receiveShadow = true; m.count = 0; m.visible = false; scene.add(m); return m; };
    this.chip = put(new Build(9).add(ico(0.5, 1), 'stone', '#ffffff', { jit: 0.16, freq: 3 }).geo(), CHIPS);
    this.case = put(new Build(3).add(cyl(0.5, 0.5, 0.88, 12), 'steel', '#ffffff', { p: [0, 0, 0] }).add(cyl(0.55, 0.55, 0.1, 12), 'steel', '#e8d9a8', { p: [0, -0.46, 0] }).geo(), CASES);
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.b = new THREE.InstancedBufferAttribute(new Float32Array(DUST * 4), 4); this.c = new THREE.InstancedBufferAttribute(new Float32Array(DUST * 4), 4); this.b.setUsage(THREE.DynamicDrawUsage); this.c.setUsage(THREE.DynamicDrawUsage); g.setAttribute('b', this.b); g.setAttribute('c', this.c); g.instanceCount = 0;
    this.dust = new THREE.Mesh(g, raw({ transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: `attribute vec4 b,c;varying vec2 q;varying vec4 vc;varying float s;
//GLSL
void main(){s=floor(c.a)*.7;q=mat2(cos(s),sin(s),-sin(s),cos(s))*position.xy;vc=vec4(c.rgb*(uSkyA*.62+uSunCol*.085),1.)*fract(c.a);vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),T=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vec3 p=b.xyz+(R*position.x+T*position.y)*b.w;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec2 q;varying vec4 vc;varying float s;void main(){float n=sin(q.x*4.3+s)*sin(q.y*3.7+s*1.7)*.5+sin(q.x*8.1-s*2.)*sin(q.y*9.3+s)*.25;float r=smoothstep(1.,.1,length(q)+n*.34);gl_FragColor=vc*r*r;${THIN}}` }));
    this.dust.frustumCulled = false; this.dust.renderOrder = 9; this.dust.layers.set(4); this.dust.visible = false; scene.add(this.dust);
  }
  puff(p, v, size, grow, life, c, a, rise = 0.15) { if (this.D.length >= DUST) this.D.shift(); this.D.push({ p: p.clone(), v, size, grow, life, t: 0, c, a, rise, seed: Math.floor(rnd(0, 9)) }); }
  /** something was hit. n: how hard, more or less */
  burst(p, color, n) {
    const k = SORT[color] || 'stone', c = new THREE.Color(color), chips = k === 'soft' ? 0 : k === 'blood' ? n : Math.round(n * (k === 'dirt' ? 0.9 : 0.75));
    for (let i = 0; i < chips; i++) {
      if (this.L.length >= CHIPS) this.L.shift(); const a = rnd(0, 6.283), s = rnd(0.5, 2.3), big = rnd(0.5, 1) ** 2;
      const size = k === 'wood' ? [0.007 + 0.01 * big, 0.004 + 0.004 * big, 0.022 + 0.055 * big] : k === 'blood' ? [0.008 * big, 0.008 * big, 0.012 * big] : k === 'dirt' ? [0.011 * big, 0.009 * big, 0.011 * big] : [0.03 * big, 0.014 * big, 0.022 * big];
      this.L.push({ p: p.clone(), v: V(Math.cos(a) * s, rnd(0.8, 3), Math.sin(a) * s), t: 0, life: rnd(0.8, 1.6), size, c: c.clone().multiplyScalar(rnd(0.65, 1.1)), a: rnd(0, 6), w: rnd(-14, 14), rest: 0 });
    }
    const d = k === 'soft' ? n : k === 'blood' ? 2 : Math.ceil(n * 0.3) + 1, tone = k === 'wood' ? [0.62, 0.5, 0.36] : k === 'blood' ? [0.2, 0.02, 0.015] : k === 'soft' ? [0.95, 0.45, 0.5] : [c.r * 0.85 + 0.08, c.g * 0.85 + 0.07, c.b * 0.85 + 0.06];
    for (let i = 0; i < d; i++) { const a = rnd(0, 6.283), s = rnd(0.2, 1.1); this.puff(p, V(Math.cos(a) * s, rnd(0.2, 1.2), Math.sin(a) * s), rnd(0.03, 0.08), k === 'blood' ? 0.16 : rnd(0.22, 0.5), rnd(0.5, 1.2), tone, k === 'blood' ? 0.5 : k === 'wood' ? 0.2 : 0.32); }
  }
  /** out of the muzzle. d: which way the gun points, k: how much powder */
  smoke(p, d, k = 1) { for (let i = 0; i < 3 + 3 * k; i++) { const s = rnd(0.6, 4.4) * k; this.puff(p.clone().addScaledVector(d, rnd(0, 0.12)), V(d.x * s + rnd(-0.25, 0.25), d.y * s + rnd(-0.1, 0.3), d.z * s + rnd(-0.25, 0.25)), rnd(0.02, 0.04), rnd(0.16, 0.34) * k, rnd(0.6, 1.5), [0.72, 0.72, 0.74], 0.2, 0.35); } }
  /** an empty case, thrown to the right. shape: [thickness, length, colour] */
  shell(p, x, shape) { if (this.C.length >= CASES) this.C.shift(); this.C.push({ p: p.clone(), v: x.clone().multiplyScalar(rnd(1.5, 2.3)).add(V(0, rnd(1.1, 1.7), 0)), t: 0, s: shape, c: new THREE.Color(shape[2]), a: rnd(0, 6), b: rnd(0, 6), w: rnd(14, 24), rest: 0 }); }
  fall(c, dt, up, bounce) {
    if (c.rest) return; c.v.y -= 9.8 * dt; c.p.addScaledVector(c.v, dt); c.a += c.w * dt; if (c.v.y > 0) return; const g = c.floor ??= this.w.ground(c.p.x, c.p.z, c.p.y + 0.5) + up; if (c.p.y < g) { c.p.y = g; if (c.v.y > -1.2) { c.rest = 1; c.flat = 1; } else { c.v.y *= -bounce; c.v.x *= 0.5; c.v.z *= 0.5; c.w *= 0.5; c.floor = undefined; } }
  }
  update(dt) {
    let n = 0; for (let i = this.L.length; i--;) { const c = this.L[i]; if ((c.t += dt) > c.life) { this.L.splice(i, 1); continue; } this.fall(c, dt, 0.004, 0.25); const k = clamp((c.life - c.t) * 5); this.chip.setMatrixAt(n, M.compose(c.p, Q.setFromEuler(E.set(c.rest ? 0 : c.a, c.a * 0.7, 0)), S.set(...c.size).multiplyScalar(k))); this.chip.instanceColor.setXYZ(n++, c.c.r, c.c.g, c.c.b); }
    this.show(this.chip, n); n = 0; for (let i = this.C.length; i--;) { const c = this.C[i]; if ((c.t += dt) > 7) { this.C.splice(i, 1); continue; } this.fall(c, dt, c.s[0] * 0.5, 0.42); this.case.setMatrixAt(n, M.compose(c.p, Q.setFromEuler(E.set(c.rest ? HP : c.a, c.b, 0, 'YXZ')), S.set(c.s[0], c.s[1], c.s[0]).multiplyScalar(clamp((7 - c.t) * 3)))); this.case.instanceColor.setXYZ(n++, c.c.r, c.c.g, c.c.b); }
    this.show(this.case, n); n = 0; for (let i = 0; i < this.D.length; i++) { const d = this.D[i], k = (d.t += dt) / d.life; if (k >= 1) { this.D.splice(i--, 1); continue; } const e = Math.exp(-4.5 * dt); d.v.multiplyScalar(e); d.v.y += d.rise * dt * 2; d.p.addScaledVector(d.v, dt); const a = d.a * clamp(k * 12) * (1 - k) ** 1.5; this.b.setXYZW(n, d.p.x, d.p.y, d.p.z, d.size + d.grow * (1 - (1 - k) ** 2)); this.c.setXYZW(n++, d.c[0], d.c[1], d.c[2], d.seed + Math.min(a, 0.98)); }
    this.dust.geometry.instanceCount = n; this.dust.visible = n > 0; if (n) this.b.needsUpdate = this.c.needsUpdate = true;
  }
  show(m, n) { m.count = n; m.visible = n > 0; if (n) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }
}

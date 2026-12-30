// The soft dark where something meets the ground: under animals, people, barrels, trunks and posts. One draw call.
// The full picture works this out for every pixel; a headset can't afford that, so there it is laid on the ground instead.
import * as THREE from 'three';
import { raw } from './core.js';
import { clamp } from './util.js';
const MOVE = 40, STILL = 90, N = MOVE + STILL, U = 3, W = 5, Q = U * W, FAR = 26;
const AT = [], IDX = []; for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) AT.push([i / (U - 1) * 2 - 1, j / (W - 1) * 2 - 1]); for (let j = 0; j < W - 1; j++) for (let i = 0; i < U - 1; i++) { const a = j * U + i; IDX.push(a, a + U, a + 1, a + 1, a + U, a + U + 1); }
export class Under {
  constructor(world, scene) {
    this.w = world; const g = new THREE.BufferGeometry(), put = (k, n) => { const a = new THREE.BufferAttribute(new Float32Array(N * Q * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; this.P = put('position', 3); this.A = put('a', 4); this.B = put('b', 2);
    const I = new Uint16Array(N * IDX.length); for (let s = 0; s < N; s++) for (let k = 0; k < IDX.length; k++) I[s * IDX.length + k] = s * Q + IDX[k]; g.setIndex(new THREE.BufferAttribute(I, 1));
    this.m = new THREE.Mesh(g, raw({ transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: 'attribute vec4 a;attribute vec2 b;varying vec4 q;varying vec2 k;void main(){q=a;k=b;vec4 v=viewMatrix*vec4(position,1.);k.y*=1.-smoothstep(' + (FAR - 9) + '.,' + FAR + '.,length(v.xyz));gl_Position=projectionMatrix*v;}',
      fragmentShader: 'varying vec4 q;varying vec2 k;void main(){float d=1.-min(1.,length(max(abs(q.xy)-q.zw,0.))/k.x);d*=d*(3.-2.*d);gl_FragColor=vec4(0.,0.,0.,d*k.y);}' }));
    this.m.frustumCulled = false; this.m.renderOrder = -2; this.m.visible = false; scene.add(this.m); this.mem = []; this.next = 0; this.at = new THREE.Vector3(1e9, 0, 0); this.used = 0;
  }
  /** patch s: at x, z, turned by yaw, hx by hz metres big, fading over m metres, k dark. y: how high its foot is */
  lay(s, x, z, yaw, hx, hz, m, k, y) {
    const w = this.w, L = w.land, h = L.height(x, z), f = y === undefined ? h : w.ground(x, z, y + 0.3), flat = f > h + 0.06, S = Math.sin(yaw), C = Math.cos(yaw), P = this.P.array, A = this.A.array, B = this.B.array;
    if (y !== undefined) k *= clamp(1 - (y - f) / 1.1);
    for (let i = 0; i < Q; i++) { const n = s * Q + i, u = AT[i][0] * (hx + m), v = AT[i][1] * (hz + m), X = x + C * u + S * v, Z = z - S * u + C * v; P[n * 3] = X; P[n * 3 + 1] = (flat ? f : L.height(X, Z)) + 0.022; P[n * 3 + 2] = Z; A[n * 4] = u; A[n * 4 + 1] = v; A[n * 4 + 2] = hx; A[n * 4 + 3] = hz; B[n * 2] = m; B[n * 2 + 1] = k; }
  }
  wipe(s) { const B = this.B.array; for (let i = 0; i < Q; i++) B[(s * Q + i) * 2 + 1] = 0; const P = this.P.array, a = s * Q * 3; for (let i = 0; i < Q * 3; i++) P[a + i] = 0; }
  send(from, n) { for (const a of [this.P, this.A, this.B]) { a.addUpdateRange(from * Q * a.itemSize, n * Q * a.itemSize); a.needsUpdate = true; } }
  update(dt, on, eye, play, mates) {
    this.m.visible = on; if (!on) return; const w = this.w; let s = 0, any = false; if (!this.P.needsUpdate) for (const a of [this.P, this.A, this.B]) a.clearUpdateRanges();
    const one = (id, x, z, yaw, hx, hz, m, k, y) => { if (s >= MOVE || Math.abs(x - eye.x) + Math.abs(z - eye.z) > FAR * 1.35) return; const o = (this.mem[s] ||= {}), n = s++; if (o.id === id && Math.abs(o.x - x) + Math.abs(o.z - z) + Math.abs(o.y - y) < 0.012 && Math.abs(o.yaw - yaw) < 0.03 && Math.abs(o.k - k) < 0.02) return; Object.assign(o, { id, x, z, y, yaw, k }); this.lay(n, x, z, yaw, hx, hz, m, k, y); any = true; };
    for (const b of w.bears?.list || []) { if (!b.root.visible || b.air > 0.3 || !b.B) continue; const z = b.beast?.size, len = (z ? z.z * 0.27 : b.B.wd * 1.6) * b.k, wd = b.B.wd * 0.7 * b.k, tall = (z ? z.y : 0.8) * b.k, dead = b.st === 'dead'; if (w.depth(b.x, b.z) > 0.3) continue; one(b, b.x, b.z, b.yaw, wd, len, clamp(tall * 0.3, 0.07, 0.5) * (dead ? 0.8 : 1), dead ? 0.75 : clamp(0.84 - tall * 0.09, 0.6, 0.8), b.y + (b.lift || 0)); }
    for (const b of play?.boss?.list || []) if (b.root?.visible !== false && b.x !== undefined) one(b, b.x, b.z, b.yaw || 0, 0.12, 0.08, 0.34, 0.75, b.y);
    for (const m of mates || []) if (m.x !== undefined) one(m, m.x, m.z, m.yaw || 0, 0.1, 0.07, 0.32, 0.75, m.y);
    for (const b of w.phys?.list || []) { if (b === w.phys.held || !b.p || b.kind === 'limp' || !(b.r > 0.05)) continue; const r = Math.min(b.r, 1.4), half = Math.min(r, b.half || r * 0.62); one(b, b.p.x, b.p.z, 0, r * 0.3, r * 0.3, r * 0.75, 0.78, b.p.y - half); }
    if (s < this.last) for (let i = s; i < this.last; i++) { this.wipe(i); this.mem[i] = {}; any = true; } this.last = s; if (any) this.send(0, MOVE);
    // what never moves: only now and then
    if ((this.next -= dt) < 0 || Math.hypot(eye.x - this.at.x, eye.z - this.at.z) > 5) {
      this.next = 1.4; this.at.copy(eye); const L = [], seen = new Set(), R = FAR - 3; for (let j = Math.floor(eye.z - R) >> 3; j <= Math.floor(eye.z + R) >> 3; j++) for (let i = Math.floor(eye.x - R) >> 3; i <= Math.floor(eye.x + R) >> 3; i++) for (const c of w.grid.get(w.cellKey(i, j)) || []) { if (c.off || c.r > 2.2 || seen.has(c)) continue; seen.add(c); const X = c.x2 === undefined ? c.x : (c.x + c.x2) / 2, Z = c.x2 === undefined ? c.z : (c.z + c.z2) / 2, d = Math.hypot(X - eye.x, Z - eye.z); if (d < R) L.push([d, c, X, Z]); }
      L.sort((a, b) => a[0] - b[0]); let n = 0; for (const [, c, X, Z] of L) { if (n >= STILL) break; const h = w.land.height(X, Z); if ((c.y0 ?? -1e9) > h + 0.5 || (c.y1 ?? 1e9) < h || w.level(X, Z) > h + 0.3) continue; const r = c.r; if (c.x2 === undefined) this.lay(MOVE + n++, X, Z, 0, r * 0.45, r * 0.45, r * 0.55 + clamp(r * 0.8, 0.1, 0.45), 0.76); else { const l = Math.hypot(c.x2 - c.x, c.z2 - c.z) / 2; if (l > 5) continue; this.lay(MOVE + n++, X, Z, Math.atan2(c.x2 - c.x, c.z2 - c.z), r * 0.6, l + r * 0.4, r * 0.4 + 0.28, c.soft ? 0.2 : 0.7); } }
      for (let i = n; i < (this.lastN || 0); i++) this.wipe(MOVE + i); this.lastN = n; this.send(MOVE, STILL);
    }
  }
}

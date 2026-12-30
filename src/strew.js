// Small things lying round your feet: stones, slabs, gravel, twigs, bark, shells and cones. Real shapes, so they hold up when two eyes come close.
// Worked out from the ground itself, two metres at a time, and only within a few steps of you.
import * as THREE from 'three';
import { Build, cyl, ico, pipe, HP } from './build.js';
import { rng, clamp, smooth } from './util.js';
const C = 2, MOST = 170, TAU = Math.PI * 2;
/** half a scallop: ribs that fan out from the hinge */
const fan = () => { const g = new THREE.BufferGeometry(), P = [], I = [], A = 11, B = 4; for (let j = 0; j <= B; j++) for (let i = 0; i < A; i++) { const t = j / B, a = (i / (A - 1) - 0.5) * 2.5, r = (0.08 + 0.92 * t) * (1 - Math.abs(a) * 0.06), rib = (i & 1 ? 0.035 : -0.02) * t; P.push(Math.sin(a) * r, (1 - (t - 0.42) ** 2 * 1.9) * 0.36 + rib - 0.2 * Math.abs(a / 1.25) ** 2.4, Math.cos(a) * r - 0.4); } for (let j = 0; j < B; j++) for (let i = 0; i < A - 1; i++) { const a = j * A + i; I.push(a, a + A, a + 1, a + 1, a + A, a + A + 1); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
const MAKE = {
  stone(b) { b.add(ico(0.5, 2), 'stone', '#ffffff', { s: [1.12, 0.74, 0.92], jit: 0.17, freq: 2.3, k: 0.9 }); },
  slab(b) { b.add(ico(0.5, 2), 'stone', '#ffffff', { s: [1.25, 0.3, 0.95], jit: 0.12, freq: 2.7, k: 0.9 }); },
  chips(b) { const r = b.r; for (let i = 0; i < 9; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 0.5, k = 0.05 + 0.1 * r() ** 2; b.add(ico(k, i < 3 ? 1 : 0), 'stone', ['#ffffff', '#d9d4cc', '#b9b1a6', '#f1e7da'][i & 3], { p: [Math.cos(a) * d, k * 0.3, Math.sin(a) * d], s: [1.2, 0.7, 0.95], r: [r(), r() * 6, 0], jit: k * 0.32, freq: 9, k: 0.6 }); } },
  twig(b) { b.add(pipe([[-0.5, 0.03, 0], [-0.2, 0.06, 0.05], [0.12, 0.035, 0.01], [0.5, 0.05, -0.1]], 0.02, 7, 5), 'log', '#ffffff', {}).add(pipe([[0.05, 0.04, 0.02], [0.18, 0.1, 0.12], [0.34, 0.07, 0.25]], 0.011, 4, 4), 'log', '#ffffff', {}).add(pipe([[-0.22, 0.05, 0.04], [-0.3, 0.09, -0.08], [-0.42, 0.05, -0.17]], 0.009, 3, 4), 'log', '#ffffff', {}); },
  bark(b) { b.add(new THREE.CylinderGeometry(0.34, 0.31, 1, 7, 2, true, -0.75, 1.5), 'log', '#ffffff', { p: [0, -0.22, 0], r: [0, 0, HP], jit: 0.05, freq: 3 }).add(new THREE.CylinderGeometry(0.33, 0.3, 0.98, 7, 2, true, -0.72, 1.44), 'wood', '#a5805c', { p: [0, -0.235, 0], r: [0, 0, HP], jit: 0.05, freq: 3, inside: true }); },
  shell(b) { b.add(fan(), 'cloth', '#ffffff', { k: 3 }); },
  cone(b) { const n = 26; b.add(ico(0.36, 1), 'husk', '#8a6648', { s: [0.8, 1.05, 0.8] }); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, y = 0.42 - t * 0.84, w = Math.sin(Math.acos(clamp(y / 0.5, -1, 1))) * 0.34 + 0.05, a = i * 2.39996; b.add(new THREE.ConeGeometry(0.12, 0.2, 4), 'husk', i & 1 ? '#ffffff' : '#d8bfa4', { p: [Math.cos(a) * w, y, Math.sin(a) * w], r: [0, -a, -1.05 - t * 0.5], s: [1, 1, 0.75], order: 'YXZ' }); } }
};
const SIZE = { stone: [0.05, 0.2], slab: [0.09, 0.3], chips: [0.45, 1], twig: [0.28, 0.75], bark: [0.1, 0.24], shell: [0.028, 0.07], cone: [0.07, 0.12] };
const LOG = ['#8d7a66', '#74604c', '#a18f7a'], SEA = ['#f4e9dc', '#f2cdb8', '#e8b9a4', '#fff6ea', '#d9a88f'], CONE = ['#8a5f3e', '#6f4a30', '#a47a52'];
//  what lies about on a patch two metres square: rock, sand, jungle, grass, litter, snow, ash, mud, red desert, tide line
const LIES = [['stone', 1.7, 'slab', 1.1, 'chips', 1.7], ['shell', 2.1, 'chips', 0.7, 'stone', 0.9, 'twig', 0.7, 'bark', 0.2], ['twig', 1.5, 'chips', 0.7, 'stone', 0.7, 'bark', 0.7], ['stone', 0.6, 'chips', 0.5, 'twig', 0.4], ['twig', 2.3, 'cone', 1.9, 'chips', 0.5, 'stone', 0.6, 'bark', 1], ['stone', 0.4, 'twig', 0.5, 'cone', 0.4], ['stone', 1.8, 'chips', 1.9, 'slab', 0.6], ['twig', 1.4, 'stone', 0.5, 'bark', 1], ['stone', 0.62, 'slab', 0.35, 'chips', 0.6, 'twig', 0.3], ['shell', 3.4, 'chips', 1.1, 'stone', 1, 'twig', 0.8]];
const ROCK = [['#a7a096', '#8b857c', '#c0b9ae'], ['#cfc4b1', '#b8ac9a', '#a19686'], ['#7c7968', '#8f8a78', '#65644f'], ['#a19a8c', '#8a8479', '#b5ae9f'], ['#8a8374', '#767061', '#9e9786'], ['#98a1a9', '#b7c0c8', '#7f878e'], ['#46403f', '#5a514f', '#352f30'], ['#5e5847', '#73694f', '#4b4738'], ['#b48a68', '#a07458', '#c7a484'], ['#d9cfbd', '#8d867b', '#b9a58e']];
export class Strew {
  constructor(world) {
    this.w = world; this.cells = new Map(); this.taken = new Set(); this.list = []; this.at = ''; this.f = 1; this.R = 11; this.mesh = {}; this.on = true;
    for (const k in MAKE) { const b = new Build(k.length * 31 + 7); MAKE[k](b); const m = (this.mesh[k] = new THREE.InstancedMesh(b.geo(), world.prop, MOST)); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3).fill(1), 3); m.count = 0; m.visible = false; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = k === 'stone' || k === 'slab'; world.scene.add(m); }
    world.land.on.free.push(() => { this.cells.clear(); this.at = ''; }); world.land.on.load.push(() => { this.at = ''; }); this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.T = new THREE.Quaternion(); this.P = new THREE.Vector3(); this.S = new THREE.Vector3(); this.N = new THREE.Vector3(); this.U = new THREE.Vector3(0, 1, 0); this.K = new THREE.Color();
  }
  cell(i, j) {
    const w = this.w, g = w.land, r = rng((i * 73856093) ^ (j * 19349663) ^ 77), L = [], x0 = i * C, z0 = j * C, m = w.biome(x0 + 1, z0 + 1), k = g.at(x0 + 1, z0 + 1) * 4, y0 = g.height(x0 + 1, z0 + 1); let b = 0; m.forEach((v, q) => { if (v > m[b]) b = q; }); const own = b; if (b === 1) { if (g.Z[k + 1] > 110) b = 8; else if (y0 < 1.35 && y0 > 0.1) b = 9; } const T = LIES[b];
    // stones lie in patches, not evenly
    const patch = 0.35 + 1.5 * smooth(0.35, 0.75, 0.5 + 0.5 * Math.sin(x0 * 0.21 + Math.sin(z0 * 0.13) * 2.1) * Math.cos(z0 * 0.19 - x0 * 0.07));
    for (let q = 0; q < T.length; q += 2) { let n = T[q + 1] * patch; while (r() < n) { n--; const kind = T[q], x = x0 + r() * C, z = z0 + r() * C, a = r() * TAU, h = r(), e = r(), c = r(); if (L.length > 17) break; const y = g.height(x, z), sl = g.slope(x, z); if (sl > 0.95 || y < -0.35 || (kind !== 'stone' && kind !== 'chips' && w.depth(x, z) > 0.02) || w.depth(x, z) > 0.45 || Math.hypot(x - 7, z - 30.5) < 2 || (g.path(x, z) > 0.5 && kind !== 'chips' && r() < 0.7)) continue; const [lo, hi] = SIZE[kind], s = lo + (hi - lo) * e ** (kind === 'stone' || kind === 'slab' ? 2.6 : 1.2), pal = kind === 'shell' ? SEA : kind === 'cone' ? CONE : kind === 'twig' || kind === 'bark' ? LOG : ROCK[own === 0 && g.Z[k + 1] > 110 ? 8 : b]; L.push({ id: `${i},${j},${q}${L.length}`, kind, x, z, y, a, s, h, t: e, c: pal[Math.floor(c * pal.length)], v: 0.82 + 0.3 * c }); } }
    return L;
  }
  part(f) { this.f = f; this.at = ''; }
  update(o) {
    const i0 = Math.floor(o.x / C), j0 = Math.floor(o.z / C), k = `${i0},${j0}`; if (k === this.at || !this.on) return; this.at = k; const g = this.w.land, n = {}, R = this.R, c = Math.ceil(R / C), M = this.mesh; for (const q in M) n[q] = 0; this.list = []; const high = o.y - g.height(o.x, o.z) > 12; if (this.cells.size > 900) this.cells.clear();
    if (!high) for (let j = j0 - c; j <= j0 + c; j++) for (let i = i0 - c; i <= i0 + c; i++) {
      const X = (i + 0.5) * C - o.x, Z = (j + 0.5) * C - o.z; if (X * X + Z * Z > (R + 1.4) ** 2) continue; if (!g.loaded(i * C, j * C) || !g.loaded(i * C + C, j * C + C)) { this.at = ''; continue; } const q = `${i},${j}`; let L = this.cells.get(q); if (!L) this.cells.set(q, (L = this.cell(i, j)));
      for (const t of L) {
        if (t.h > this.f || this.taken.has(t.id)) continue; const m = M[t.kind], e = n[t.kind]; if (e >= MOST) continue; const d = Math.hypot(t.x - o.x, t.z - o.z), far = R * (t.kind === 'shell' || t.kind === 'cone' ? 0.55 : t.kind === 'chips' ? 0.72 : t.s > 0.12 ? 1 : 0.75), z = clamp((far + 1.6 - d) / 1.6); if (z <= 0.02) continue; this.list.push(t);
        const u = g.at(t.x, t.z) * 4, nm = g.nm; this.N.set(nm[u] / 127.5 - 1, nm[u + 1] / 127.5 - 1, nm[u + 2] / 127.5 - 1).normalize(); const sink = t.kind === 'stone' ? 0.17 : t.kind === 'slab' ? 0.05 : t.kind === 'cone' ? -0.27 : 0; this.Q.setFromUnitVectors(this.U, this.N).multiply(this.T.setFromEuler(E.set(t.kind === 'cone' ? 1.35 : t.kind === 'stone' ? (t.t - 0.5) * 0.7 : 0, t.a, t.kind === 'shell' && t.t > 0.6 ? Math.PI : 0, 'YXZ')));
        this.S.setScalar(t.s * z); this.P.set(t.x, t.y - t.s * sink * z + (t.kind === 'shell' ? t.s * (t.t > 0.6 ? 0.34 : 0.1) : 0), t.z); m.setMatrixAt(e, this.M.compose(this.P, this.Q, this.S)); this.K.set(t.c).multiplyScalar(t.v * (t.kind === 'stone' || t.kind === 'slab' || t.kind === 'chips' ? 3 : 1.5)); m.instanceColor.setXYZ(e, this.K.r * 1.08, this.K.g, this.K.b * 0.86); n[t.kind]++;
      }
    }
    for (const q in M) { const m = M[q]; m.count = n[q]; m.visible = n[q] > 0; if (n[q]) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }
  }
  /** a stone or a twig within reach of a closing hand */
  near(p) { let b = null, bd = 0.12; for (const t of this.list) { if (t.kind !== 'stone' && t.kind !== 'slab' && t.kind !== 'twig') continue; const d = Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z) - (t.kind === 'twig' ? 0.1 : t.s * 0.4); if (d < bd) { bd = d; b = t; } } return b; }
  take(t) { this.taken.add(t.id); this.at = ''; return t.kind === 'twig' ? 'wood' : 'stone'; }
}
const E = new THREE.Euler();

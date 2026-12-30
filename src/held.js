// What is in your hands, seen from a hand's width away: finer pictures of its own, parts that move, and a bow that really bends.
import * as THREE from 'three';
import { Build, propMat } from './build.js';
import { ARMS, WORKS, arrow, FORK, HUB, pebble, PROD, quarrel } from './arms.js';
import { LAYER, nearOf } from './real.js';
import { clamp, lerp } from './util.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), D = Math.hypot;
const made = {}, shape = (f, seed) => { const b = new Build(seed); b.fine = true; f(b); return b.geo(); };
const worn = (g, S) => { const a = g.attributes.am.array; for (let i = 0; i < a.length; i += 4) if (a[i] > LAYER - 0.5) S.add(Math.round(a[i]) - LAYER); };
/** the shapes for one thing at their finest, and which scans dress them */
function build(k) {
  return (made[k] ||= (() => {
    const W = WORKS[k], s = k.length * 11 + 3, still = shape(k === 'arrow' ? arrow : k === 'bolt1' ? quarrel : k === 'cup' ? cup : k === 'stone1' ? pebble : W ? W.still : ARMS[k], s), move = {}, S = new Set(), near = nearOf(); for (const n in W?.move || {}) move[n] = shape(W.move[n], s); const all = [still, ...Object.values(move)]; for (const g of all) worn(g, S);
    const L = [...S].sort((a, b) => a - b), key = L.length && L.every((l) => near[l]) ? L.join('.') : ''; for (const g of all) { g.userData.far = g.attributes.am; if (!key) continue; const a = g.attributes.am.array.slice(); for (let i = 0; i < a.length; i += 4) if (a[i] > LAYER - 0.5) a[i] = LAYER + L.indexOf(Math.round(a[i]) - LAYER); g.userData.near = new THREE.BufferAttribute(a, 4); } return { still, move, L, key };
  })());
}
const rest = (ms) => new Promise((r) => setTimeout(r, ms));
// ---- the bow ----
// each limb turns about where it meets the wooden middle, the more the nearer its tip. The string keeps its length, and that says how far
export const NOCK = 0.05, BRACE = 0.1588, PULL = 0.42; const ROOT = 0.18, RZ = 0.003, LIMB = 0.474, TOUCH = [0.6055, BRACE], TIP = [0.647, 0.1435], HALF = TOUCH[0] + D(TIP[0] - TOUCH[0], TIP[1] - TOUCH[1]);
const turned = (y, z, a) => { const t = a * (y - ROOT) / LIMB, c = Math.cos(t), s = Math.sin(t), u = y - ROOT, w = z - RZ; return [ROOT + u * c - w * s, RZ + u * s + w * c]; };
const endOf = (k, a) => { const f = clamp(k / 0.3), A = turned(...TOUCH, a), B = turned(...TIP, a); return [lerp(A[0], B[0], f), lerp(A[1], B[1], f), D(B[0] - A[0], B[1] - A[1]) * (1 - f)]; };
const BEND = Array.from({ length: 33 }, (_, i) => { const k = i / 32, z = BRACE + k * PULL; let lo = 0, hi = 1.2; for (let n = 0; n < 26; n++) { const a = (lo + hi) / 2, [y, w, r] = endOf(k, a); if (D(y, w - z) + r > HALF) lo = a; else hi = a; } return (lo + hi) / 2; });
const angleAt = (k) => { const f = clamp(k) * 32, i = Math.min(31, f | 0); return lerp(BEND[i], BEND[i + 1], f - i); };
// the string: bare at the ends, wound with red thread where the arrow sits
const LINE = [[1, 0, 0.0013, 0], [1, 0.9, 0.0013, 0], [1, 0.9, 0.0019, 1], [0, 0, 0.0019, 1], [-1, 0.9, 0.0019, 1], [-1, 0.9, 0.0013, 0], [-1, 0, 0.0013, 0]], ROUND = 7;
function stringGeo() { const g = new THREE.BufferGeometry(), n = LINE.length * ROUND, I = [], N = [], C = [], M = [], U = [], c = [new THREE.Color('#e9e0cb'), new THREE.Color('#8d2f25')]; for (let r = 0; r < LINE.length; r++) for (let i = 0; i < ROUND; i++) { const a = i / ROUND * 6.2832; N.push(Math.cos(a), 0, Math.sin(a)); const q = c[LINE[r][3]]; C.push(q.r, q.g, q.b); M.push(6, 0.8, 0, 0); U.push(i / ROUND * 0.02, r * 0.1); if (r < LINE.length - 1) { const j = (i + 1) % ROUND, p = r * ROUND; I.push(p + i, p + i + ROUND, p + j, p + j, p + i + ROUND, p + j + ROUND); } } for (const [k, a, s] of [['position', new Float32Array(n * 3), 3], ['normal', N, 3], ['color', C, 3], ['am', M, 4], ['uv2', U, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(I); g.attributes.position.setUsage(THREE.DynamicDrawUsage); return g; }
// a line through any number of points, drawn again each time it moves: the string of the crossbow, the bands of the slingshot
function lineGeo(rows, kind, color, wide = 1) { const g = new THREE.BufferGeometry(), n = rows * ROUND, I = [], C = [], M = [], U = [], c = new THREE.Color(color); for (let r = 0; r < rows; r++) for (let i = 0; i < ROUND; i++) { C.push(c.r, c.g, c.b); M.push(kind, 0.8, 0, 0); U.push(i / ROUND * 0.06, r * 0.45); if (r < rows - 1) { const j = (i + 1) % ROUND, p = r * ROUND; I.push(p + i, p + j, p + i + ROUND, p + j, p + j + ROUND, p + i + ROUND); } } for (const [k, a, s] of [['position', new Float32Array(n * 3), 3], ['normal', new Float32Array(n * 3), 3], ['color', C, 3], ['am', M, 4], ['uv2', U, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(I); g.attributes.position.setUsage(THREE.DynamicDrawUsage); g.attributes.normal.setUsage(THREE.DynamicDrawUsage); g.wide = wide; return g; }
const L1 = V(), L2 = V(), L3 = V(), Y1 = V(0, 1, 0);
function lineTo(g, P, r) { const A = g.attributes.position, N = g.attributes.normal; P.forEach((p, i) => { L1.set(...P[Math.min(i + 1, P.length - 1)]).sub(L2.set(...P[Math.max(0, i - 1)])).normalize(); L3.crossVectors(L1, Y1).normalize(); L2.crossVectors(L3, L1); for (let j = 0; j < ROUND; j++) { const f = j / ROUND * 6.2832, c = Math.cos(f), s = Math.sin(f), o = i * ROUND + j; N.setXYZ(o, L3.x * c + L2.x * s, L3.y * c + L2.y * s, L3.z * c + L2.z * s); A.setXYZ(o, p[0] + L3.x * c * r + L2.x * s * r * g.wide, p[1] + L3.y * c * r + L2.y * s * r * g.wide, p[2] + L3.z * c * r + L2.z * s * r * g.wide); } }); A.needsUpdate = N.needsUpdate = true; }
// the leather the stone lies in, folded round it from behind
const cup = (b) => { for (const inside of [false, true]) b.add(new THREE.SphereGeometry(inside ? 0.0136 : 0.0148, 22, 12, 0, 6.2832, 0, 1.72).rotateX(Math.PI / 2), 'leather', '#7d5233', { s: [1.5, 0.92, 0.95], inside, jit: 0.0008, freq: 60, tone: 0 }); for (const s of [1, -1]) b.add(new THREE.TorusGeometry(0.0046, 0.0017, 7, 14), 'leather', '#5b3a22', { p: [s * 0.0235, 0, -0.003], r: [0, 1.57, 0], tone: 0 }); return b; };
export class Held {
  constructor(play) { this.g = play; this.w = play.world; this.r = play.renderer; this.low = !!play.app.q?.low; this.sets = new Map(); this.part = {}; this.id = null; this.bent = 0; this.spin = 0; }
  /** put a thing on the tool in your hand. Returns false for things that have no close-up of their own */
  wear(k) {
    const T = this.g.tool; for (const n in this.part) T.remove(this.part[n]); this.part = {}; this.id = k && ARMS[k] && k !== 'arrow' ? k : null; if (!this.id) { T.material = this.w.prop; return false; } const G = build(k), hang = (n, g) => { const m = (this.part[n] = new THREE.Mesh(g, this.w.prop)); m.frustumCulled = false; m.receiveShadow = true; T.add(m); }; T.geometry = G.still; for (const n in G.move) hang(n, G.move[n]);
    if (k === 'bow') { G.limb ||= (() => { const P = G.still.attributes.position, N = G.still.attributes.normal, I = []; P.setUsage(THREE.DynamicDrawUsage); N.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < P.count; i++) if (Math.abs(P.getY(i)) > ROOT) I.push(i); return { P, N, p: P.array.slice(), n: N.array.slice(), I }; })(); hang('string', (G.string ||= stringGeo())); hang('nock', build('arrow').still); this.bend(0); }
    if (k === 'xbow') { G.bent ||= [G.move.prod.attributes.position.array.slice(), shape((b) => WORKS.xbow.move.prod(b, 1), k.length * 11 + 3).attributes.position.array]; G.move.prod.attributes.position.setUsage(THREE.DynamicDrawUsage); for (const n in HUB) this.part[n].position.set(...HUB[n]); hang('string', (G.string ||= lineGeo(7, 4, '#ddd0b0'))); hang('bolt', build('bolt1').still); this.part.bolt.position.set(0, 0.0452, PROD.back); this.spanned = -1; this.span(0, false); }
    if (k === 'sling') { hang('bandR', (G.bandR ||= lineGeo(3, 17, '#4a3a30', 2.6))); hang('bandL', (G.bandL ||= lineGeo(3, 17, '#4a3a30', 2.6))); hang('cup', build('cup').still); hang('stone', build('stone1').still); this.bend(0); } this.paint(); return true;
  }
  /** dress what is held in its finer pictures as soon as they are here */
  paint() { const G = this.id && made[this.id]; if (!G) return; const S = G.key && this.want(G), on = !!S?.mat, T = this.g.tool; for (const m of [T, ...Object.values(this.part)]) { const d = m.geometry.userData; if (!d.far) { m.material = this.w.prop; continue; } const near = on && d.near; m.material = near ? S.mat : this.w.prop; m.geometry.setAttribute('am', near ? d.near : d.far); } }
  want(G) { let S = this.sets.get(G.key); if (S) { this.sets.delete(G.key); this.sets.set(G.key, S); return S; } S = { L: G.L }; this.sets.set(G.key, S); S.job = this.fetch(S).then(() => { this.trim(); this.paint(); }).catch(() => { S.bad = 1; }); return S; }
  /** fetch the pictures for things that are about to be held */
  async ready(ids) { for (const k of ids) { if (!ARMS[k]) continue; const G = build(k); if (G.key && this.sets.size < this.room) { const S = this.want(G); await S.job; } await rest(0); } }
  get room() { return this.low ? 5 : 8; }
  trim() { const now = this.id && made[this.id].key; for (const [k, S] of this.sets) { if (this.sets.size <= this.room) return; if (k === now || !S.mat) continue; S.a.dispose(); S.b.dispose(); S.mat.dispose(); this.sets.delete(k); } }
  async fetch(S) {
    const near = nearOf(), cap = this.low ? [1024, 768] : [1536, 1024], Z = Math.min(cap[0], Math.max(...S.L.map((l) => near[l][1]))), Y = Math.min(cap[1], Math.max(...S.L.map((l) => near[l][2]))), A = new Uint8Array(Z * Z * 4 * S.L.length), B = new Uint8Array(Y * Y * 4 * S.L.length), cut = (im, y, s, n) => { const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.globalCompositeOperation = 'copy'; x.drawImage(im, 0, y, s, s, 0, 0, n, n); return x.getImageData(0, 0, n, n).data; };
    for (let i = 0; i < S.L.length; i++) { const [name, z, y] = near[S.L[i]], r = await fetch(new URL(`../tex/near_${name}.webp`, import.meta.url)); if (!r.ok) throw new Error(name); const im = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); A.set(cut(im, 0, z, Z), i * Z * Z * 4); await rest(12); B.set(cut(im, z, y, Y), i * Y * Y * 4); im.close(); await rest(12); }
    const tex = (d, n, c) => { const t = new THREE.DataArrayTexture(d, n, n, S.L.length); t.format = THREE.RGBAFormat; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = this.low ? 4 : 8; if (c) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; this.r.initTexture(t); return t; };
    S.a = tex(A, Z, 1); await rest(12); S.b = tex(B, Y); S.mat = propMat('prop', { uniforms: { tRA: { value: S.a }, tRB: { value: S.b } } });
  }
  /** pull the bowstring: 0 at rest, 1 at full draw. Returns where the string is */
  bend(k) {
    if (this.id === 'sling') { const P = this.part, z = FORK.rest + k * FORK.pull, y = FORK.y - 0.004; for (const s of [1, -1]) { const l = D(FORK.x - 0.024, z); lineTo(P[s > 0 ? 'bandR' : 'bandL'].geometry, [[s * FORK.x, FORK.y, 0.008], [s * lerp(FORK.x, 0.024, 0.5), (FORK.y + y) / 2 - 0.006 * (1 - k) * (1 - k), z * 0.5], [s * 0.024, y, z - 0.004]], 0.0019 * Math.sqrt(0.09 / l) + 0.0002); } P.cup.position.set(0, y, z); P.stone.position.set(0, y, z - 0.001); return z; }
    const S = this.part.string, z = BRACE + k * PULL; if (!S || this.id !== 'bow') return z; const a = angleAt(k), L = made.bow.limb;
    if (Math.abs(a - this.bent) > 1e-4) { this.bent = a; const { P, N, p, n, I } = L, q = P.array, m = N.array; for (const i of I) { const j = i * 3, s = p[j + 1] < 0 ? -1 : 1, y = p[j + 1] * s, t = a * (y - ROOT) / LIMB, c = Math.cos(t), e = Math.sin(t), u = y - ROOT, w = p[j + 2] - RZ, ny = n[j + 1] * s, nz = n[j + 2]; q[j + 1] = s * (ROOT + u * c - w * e); q[j + 2] = RZ + u * e + w * c; m[j + 1] = s * (ny * c - nz * e); m[j + 2] = ny * e + nz * c; } P.needsUpdate = N.needsUpdate = true; }
    const [y, w] = endOf(k, a), P = S.geometry.attributes.position; LINE.forEach(([s, t, r], i) => { const Y = lerp(s * y, NOCK, s ? t : 1), Z = lerp(w, z, s ? t : 1); for (let j = 0; j < ROUND; j++) { const f = j / ROUND * 6.2832; P.setXYZ(i * ROUND + j, Math.cos(f) * r, Y, Z + Math.sin(f) * r); } }); P.needsUpdate = true; this.part.nock.position.set(0, NOCK, z); return z;
  }
  /** the crossbow. k: how far its string has been drawn. bolt: is one lying in it. trig: how far the trigger is pulled */
  span(k, bolt, trig = 0) {
    const P = this.part; if (this.id !== 'xbow') return; P.bolt.visible = bolt; P.trig.rotation.x = trig * 0.3; P.nut.rotation.x = k > 0.97 ? 0 : -1.15; if (Math.abs(k - this.spanned) < 1e-4) return; this.spanned = k; const G = made.xbow, [A, B] = G.bent, p = G.move.prod.attributes.position, q = p.array; for (let i = 0; i < q.length; i++) q[i] = A[i] + (B[i] - A[i]) * k; p.needsUpdate = true;
    const x = lerp(PROD.tip[0], PROD.cocked[0], k) - 0.002, e = lerp(PROD.tip[1], PROD.cocked[1], k) + 0.004, z = lerp(PROD.rest, PROD.back, k), y = PROD.sy, m = 0.007; lineTo(G.string, [[-x, y, e], [-x * 0.5, y, (e + z) / 2], [-m, y, z - 0.0006], [0, y, z], [m, y, z - 0.0006], [x * 0.5, y, (e + z) / 2], [x, y, e]], 0.0016);
  }
  /** wind the reel. fast: how hard it is being turned */
  reel(dt, fast) { const c = this.part.crank; if (!c) return; this.spin += dt * fast; c.rotation.x = -this.spin; const s = Math.sin(this.spin), k = Math.cos(this.spin); c.position.set(0, -0.006 - (-0.006 * k + -0.114 * s), -0.114 - (0.006 * s + -0.114 * k)); }
}

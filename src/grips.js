// How every tool is held. The palm is laid against the thing's own surface, then each finger closes until it touches it.
import * as THREE from 'three';
import { close, shadeAll, skinOf, pose } from './hand.js';
import { itemGeo } from './items.js';
import { pieceGeo } from './pieces.js';
import { bitmap, pixels } from './core.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), HP = Math.PI / 2, UP = [-HP, 0, 0];
/** how far any point near the hand is from a thing's surface. M: where the thing is; lo, hi: the box that matters; h: grid step */
export function field(geo, M, lo, hi, h = 0.004) {
  const n = lo.map((a, i) => Math.ceil((hi[i] - a) / h) + 1), N = n[0] * n[1] * n[2], D = new Float32Array(N).fill(1e3), S = new Float32Array(N * 3), P = geo.attributes.position, I = geo.index?.array, T = I ? I.length : P.count, q = [V(), V(), V()], u = V(), w = V();
  const tri = new THREE.Triangle(), r = 2; // exact near the surface, passed on outward from there
  for (let t = 0; t < T; t += 3) {
    for (let e = 0; e < 3; e++) q[e].fromBufferAttribute(P, I ? I[t + e] : t + e).applyMatrix4(M); tri.set(q[0], q[1], q[2]); if (tri.getArea() < 1e-10) continue; const a = [], b = []; let out = false; ['x', 'y', 'z'].forEach((x, i) => { a[i] = Math.max(0, Math.floor((Math.min(q[0][x], q[1][x], q[2][x]) - lo[i]) / h) - r); b[i] = Math.min(n[i] - 1, Math.ceil((Math.max(q[0][x], q[1][x], q[2][x]) - lo[i]) / h) + r); if (a[i] > b[i]) out = true; }); if (out) continue;
    for (let k = a[2]; k <= b[2]; k++) for (let j = a[1]; j <= b[1]; j++) for (let i = a[0]; i <= b[0]; i++) { u.set(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h); tri.closestPointToPoint(u, w); const d = u.distanceToSquared(w), c = i + n[0] * (j + n[1] * k); if (d < D[c]) { D[c] = d; S[c * 3] = w.x; S[c * 3 + 1] = w.y; S[c * 3 + 2] = w.z; } }
  }
  const nb = []; for (let z = -1; z <= 0; z++) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (z < 0 || y < 0 || (y === 0 && x < 0)) nb.push([x, y, z]);
  for (let pass = 0; pass < 4; pass++) { const f = pass % 2 ? -1 : 1; for (let k0 = 0; k0 < n[2]; k0++) for (let j0 = 0; j0 < n[1]; j0++) for (let i0 = 0; i0 < n[0]; i0++) { const i = f > 0 ? i0 : n[0] - 1 - i0, j = f > 0 ? j0 : n[1] - 1 - j0, k = f > 0 ? k0 : n[2] - 1 - k0, c = i + n[0] * (j + n[1] * k), x = lo[0] + i * h, y = lo[1] + j * h, z = lo[2] + k * h; for (const [a, b, e] of nb) { const i2 = i + a * f, j2 = j + b * f, k2 = k + e * f; if (i2 < 0 || j2 < 0 || k2 < 0 || i2 >= n[0] || j2 >= n[1] || k2 >= n[2]) continue; const c2 = i2 + n[0] * (j2 + n[1] * k2); if (D[c2] > 100) continue; const d = (S[c2 * 3] - x) ** 2 + (S[c2 * 3 + 1] - y) ** 2 + (S[c2 * 3 + 2] - z) ** 2; if (d < D[c]) { D[c] = d; S[c * 3] = S[c2 * 3]; S[c * 3 + 1] = S[c2 * 3 + 1]; S[c * 3 + 2] = S[c2 * 3 + 2]; } } } }
  for (let c = 0; c < N; c++) D[c] = Math.sqrt(D[c]); const cl = (v, m) => (v < 0 ? 0 : v > m ? m : v);
  return (x, y, z) => { const a = cl((x - lo[0]) / h, n[0] - 1.001), b = cl((y - lo[1]) / h, n[1] - 1.001), c = cl((z - lo[2]) / h, n[2] - 1.001), i = a | 0, j = b | 0, k = c | 0, fx = a - i, fy = b - j, fz = c - k, o = i + n[0] * (j + n[1] * k), r = n[0], s2 = n[0] * n[1], e = (p) => (D[p] * (1 - fx) + D[p + 1] * fx) * (1 - fy) + (D[p + r] * (1 - fx) + D[p + r + 1] * fx) * fy; const d = e(o) * (1 - fz) + e(o + s2) * fz, far = Math.hypot(x - lo[0] - a * h, y - lo[1] - b * h, z - lo[2] - c * h); return far > 0 ? Math.max(far, d - far) : d; };
}
// ---- the holds ----
// Where a thing sits is told in the hand's own frame, the way a headset reports a hand: the fist closes round Z with the thumb end at -Z, the arm leaves toward +Y,
// and the back of a right hand is at +X. Either p and r (place and turn of the thing), or o and b (for guns: where on the gun the hand goes, which way its thumb end and its arm point)
// hand: y, z, tilt: where on the palm it lies. from: the hand as it reaches. free: fingers left as they are
const REACH = pose([-0.14, 0.15, 0.2, 0.1], [0.02, 0.15, 0.2, 0.1], [0.14, 0.15, 0.2, 0.1], [0.24, 0.15, 0.2, 0.1], [-0.05, -0.85, 0.3, 0.05, 0.05], 0.06);
const WIDE = pose([-0.02, 0.1, 0.15, 0.1], [0.02, 0.1, 0.15, 0.1], [0.06, 0.1, 0.15, 0.1], [0.12, 0.1, 0.15, 0.1], [-0.35, -0.75, 0.3, 0, 0], 0.15);
const FORE = pose([-0.05, 0.05, 0.1, 0.1], [0.02, 0.05, 0.1, 0.1], [0.1, 0.05, 0.1, 0.1], [0.18, 0.05, 0.1, 0.1], [-0.3, -0.35, 0.2, 0, 0], 0.08);
export const KNUCKLES = pose([0.0, 1.36, 1.62, 0.86], [0, 1.4, 1.66, 0.9], [0, 1.42, 1.68, 0.92], [0, 1.42, 1.66, 0.94], [0.5, -0.62, 0.34, 0.4, 0.5], 0.16);
const SHEET = { x: 0, y: 0, z: 0, from: pose([-0.08, 0.1, 0.12, 0.06], [0, 0.15, 0.14, 0.06], [0.06, 0.25, 0.16, 0.08], [0.14, 0.35, 0.2, 0.1], [-0.05, -0.75, 0.3, 0.05, 0.05], 0.06), pace: [[1, 0.12, 0.05], [0, 1, 0.4], [0, 0, 1]], gap: 0.0008 };
const trigger = (sp, a, b, c) => pose([sp, a, b, c], [0.05, 0.5, 0.55, 0.1], [0.16, 0.5, 0.55, 0.1], [0.26, 0.5, 0.55, 0.1], [-0.1, -0.7, 0.2, 0, 0], 0.05);
const haft = { y: -0.031, z: 0.004, tilt: [0.26, 0, 0], from: REACH }, on = (z) => ({ p: [0, -0.012, z], r: UP, hand: haft }), edge = (z) => ({ p: [0, -0.012, z], r: [-HP, Math.PI, 0], hand: haft }), knife = (z) => ({ p: [0, -0.012, z], r: [-HP, HP, 0], hand: haft });
export const HOLD = {
  hands: { bare: KNUCKLES, p: [0, 0, 0], r: [0, 0, 0] }, handsL: { bare: KNUCKLES, side: -1, p: [0, 0, 0], r: [0, 0, 0] }, // nothing in them
  axeS: edge(0), axeC: edge(0), axeI: edge(0), pickS: edge(0), pickI: edge(0), hammer: { ...on(-0.05), geo: () => pieceGeo('hammer', 0) }, torch: on(-0.03), rod: { p: [0, -0.0245, -0.185], r: UP, hand: haft }, // held behind the reel, which hangs under the rod
  Knife_Stone: edge(0), Knife_Survival: edge(0), dagger: edge(0), Machete: edge(0), blade: edge(0), saber: edge(0), longsword: edge(0), katana: edge(0), Spear_Fishing: edge(0), spearI: edge(0),
  // the other hand on a handle long enough for two
  longswordF: { side: -1, item: 'longsword', o: [0.004, -0.104, -0.012], b: [[0, 1, 0], [0.42, -0.1, -1]], hand: haft }, katanaF: { side: -1, item: 'katana', o: [0.004, -0.128, -0.022], b: [[0, 1, -0.1], [0.42, -0.1, -1]], hand: haft },
  bow: { side: -1, p: [0, 0.018, -0.022], r: UP, hand: { y: -0.03, z: 0.004, tilt: [0.12, 0, 0], from: REACH } },
  // the web of the hand high behind the grip, three fingers round its front, the thumb along its side
  pistol: { o: [0, -0.006, 0.014], b: [[0, 1, -0.37], [-0.7, -0.3, 1]], hand: { y: -0.04, z: 0.0015, tilt: [0.1, 0, 0], from: pose([0.05, 0.36, 0.66, 0.42], [0.05, 1.12, 0.85, 0.6], [0.16, 0.7, 0.6, 0.3], [0.26, 0.7, 0.6, 0.2], [-0.1, -0.7, 0.2, 0, 0], 0.05), free: 'i' } },
  shotgun: { o: [0, -0.04, 0.08], b: [[0, 1, -0.42], [-0.6, -0.42, 1]], hand: { x: 0.029, y: -0.04, z: 0.0015, tilt: [0.1, 0, 0], from: pose([0.05, 0.36, 0.66, 0.42], [0.05, 1.12, 0.85, 0.6], [0.16, 0.7, 0.6, 0.3], [0.26, 0.7, 0.6, 0.2], [-0.1, -0.7, 0.2, 0, 0], 0.05), free: 'i' } },
  rifle: { o: [0, 0.005, 0.012], b: [[0, 0.42, -1], [0, 1, 0.42]], hand: { y: -0.026, z: 0.016, tilt: [0.78, 0, 0], from: trigger(-0.05, 0.42, 0.55, 0.4), free: 'i' } },
  burst: { o: [0, -0.012, 0.012], b: [[0, 1, -0.37], [-0.7, -0.3, 1]], hand: { y: -0.04, z: 0.0015, tilt: [0.1, 0, 0], from: pose([0.05, 0.36, 0.66, 0.42], [0.05, 1.12, 0.85, 0.6], [0.16, 0.7, 0.6, 0.3], [0.26, 0.7, 0.6, 0.2], [-0.1, -0.7, 0.2, 0, 0], 0.05), free: 'i' } }, burstF: { side: -1, item: 'burst', o: [0, 0.052, -0.34], b: [[0, 0, -1], [-0.75, -0.66, 0]], hand: { y: -0.018, z: 0, tilt: [0.55, 0, 0], from: FORE } },
  // the crossbow is held like the rifle; the slingshot by its handle, in the left hand
  xbow: { o: [0, 0.004, -0.02], b: [[0, 0.42, -1], [0, 1, 0.42]], hand: { y: -0.026, z: 0.016, tilt: [0.78, 0, 0], from: trigger(-0.05, 0.42, 0.55, 0.4), free: 'i' } }, xbowF: { side: -1, item: 'xbow', o: [0, 0.0168, -0.308], b: [[0, 0, -1], [-0.75, -0.66, 0]], hand: { y: -0.018, z: 0, tilt: [0.55, 0, 0], from: FORE } },
  sling: { side: -1, p: [0, -0.012, -0.014], r: UP, hand: haft },
  shotgunF: { side: -1, item: 'shotgun', o: [0, 0.01, -0.37], b: [[0, 0, -1], [-0.75, -0.66, 0]], hand: { y: -0.018, z: 0, tilt: [0.55, 0, 0], from: FORE } },
  rifleF: { side: -1, item: 'rifle', o: [0, 0.018, -0.36], b: [[0, 0, -1], [-0.75, -0.66, 0]], hand: { y: -0.018, z: 0, tilt: [0.55, 0, 0], from: FORE } },
  // the other hand folds over the fingers of the one that holds the pistol, its thumb lying forward along the frame
  pistolF: { side: -1, item: 'pistol', over: 'pistol', o: [0, -0.024, 0.003], b: [[0, 0.6, -0.8], [-0.45, 0.15, 0.85]], hand: { y: -0.03, z: 0.012, tilt: [0.1, 0, 0], press: 0.006, from: pose([-0.02, 0.05, 0.1, 0.05], [0.02, 0.05, 0.1, 0.05], [0.06, 0.05, 0.1, 0.05], [0.12, 0.05, 0.1, 0.05], [-0.3, 0.3, 0.2, 0, 0], 0.08) } },
  // the drawing hand: the string lies in the crook of three fingers, the arrow between the first two
  nock: { o: [0, 0, 0], b: [[0, 1, 0], [0.12, -0.1, 1]], sdf: (x, y) => Math.hypot(x, y) - 0.0015, hand: { x: 0.03, y: 0.036, z: 0.02, tilt: [0, 0, 0], from: pose([-0.1, 0.12, 0.5, 0.1], [0.03, 0.18, 0.5, 0.1], [0.08, 0.22, 0.5, 0.1], [0.12, 0.5, 1.15, 0.6], [0.45, -0.75, 0.3, 0.5, 0.4], 0.08), to: pose([0, 0.5, 1.5, 0.95], [0, 0.55, 1.55, 0.95], [0, 0.6, 1.55, 0.95], [0, 1, 1.6, 1], [0, 0, 0, 0, 0]), free: 'pt', pace: [[0, 1, 0.35], [0, 1, 0.35], [0, 0, 1]] } },
  // the building plan, held open by its two rollers: fingers behind it, thumbs in front
  plan: { geo: () => pieceGeo('plan', 0), o: [0.176, -0.04, 0.052], b: [[0.48, 0.58, -0.65], [0.35, 0.55, 0.75]], hand: SHEET }, planL: { side: -1, geo: () => pieceGeo('plan', 0), o: [-0.176, -0.04, 0.052], b: [[-0.48, 0.58, -0.65], [-0.35, 0.55, 0.75]], hand: SHEET },
};
const made = {}, M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), ONE = V(1, 1, 1), seats = {}, fists = {};
/** a hand's turn, from where its thumb end points and where its arm goes */
export const axes = (H, W, out = new THREE.Quaternion()) => { const h = V(...H).normalize(), w = V(...W); w.addScaledVector(h, -w.dot(h)).normalize(); const z = h.negate(); return out.setFromRotationMatrix(M4.makeBasis(V().crossVectors(w, z), w, z)); };
/** where the thing held sits, in the hand's frame. Shared: copy it before changing it */
export const seatOf = (k) => (seats[k] ||= (() => { const h = HOLD[k]; return h.b ? new THREE.Matrix4().compose(V(...h.o), axes(...h.b), ONE).invert() : new THREE.Matrix4().compose(V(...h.p), Q4.setFromEuler(new THREE.Euler(...h.r)), ONE); })());
/** where the hand sits on the thing held, in the thing's own frame */
export const fistOf = (k) => (fists[k] ||= seatOf(k).clone().invert());
/** the grip for one thing: worked out beforehand and read from a file, or worked out now. geoOf: finds shapes that come from the map file */
export function gripOf(k, geoOf) {
  if (made[k]) return made[k]; const h = HOLD[k], s = h.side || 1; if (h.bare) { const o = { p: h.bare, G: { at: V(), q: new THREE.Quaternion() } }; o.ao = shadeAll(o, () => 1); return (made[k] = o); } if (h.sdf) { const o = close({ ...h.hand, sdf: h.sdf }); o.ao = shadeAll(o, h.sdf); return (made[k] = o); } const g = h.geo ? h.geo() : geoOf ? geoOf(h.item || k) : itemGeo(h.item || k), F = field(g, seatOf(k), s > 0 ? [-0.13, -0.12, -0.13] : [-0.08, -0.12, -0.13], s > 0 ? [0.08, 0.1, 0.11] : [0.13, 0.1, 0.11]), skin = h.over && skinOf(gripOf(h.over, geoOf)), M = h.over && seatOf(h.over).clone().multiply(fistOf(k)), v = V(), sdf = skin ? (x, y, z) => { v.set(s * x, y, z).applyMatrix4(M); return Math.min(F(s * x, y, z), skin(v.x, v.y, v.z)); } : s > 0 ? F : (x, y, z) => F(-x, y, z), o = close({ ...h.hand, sdf }); o.ao = shadeAll(o, sdf); return (made[k] = o);
}
/** the holds saved by tools/bake.js, so that nothing has to be worked out while playing */
export async function loadGrips() {
  const [j, b] = await Promise.all([fetch(new URL('../data/grips.json', import.meta.url)).then((r) => r.json()), bitmap('data/grips.png')]), p = pixels(b), n = p.length / 4, a = new Uint8Array(n * 3); b.close(); for (let i = 0, e = 0; i < n; i++) { a[e++] = p[i * 4]; a[e++] = p[i * 4 + 1]; a[e++] = p[i * 4 + 2]; }
  for (const k in j.g) { const e = j.g[k]; made[k] = { p: Float32Array.from(e.p), G: { at: V(...e.at), q: new THREE.Quaternion(...e.q) }, ao: [a.subarray(e.o, e.o + j.n[0]), a.subarray(e.o + j.n[0], e.o + j.n[0] + j.n[1])] }; }
}

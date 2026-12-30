// Weapons and tools you hold: real models wherever there is one to be had, finished with the world's own wood, stone, cord and leather where there isn't.
// Everything with a handle stands along +Y, its cutting edge toward +Z, the middle of the hand at the origin. Guns and arrows point along -Z.
import * as THREE from 'three';
import { Build, rbox, cyl, ball, pipe, HP } from './build.js';
import { rng } from './util.js';
const pt = (...v) => v.map((q) => new THREE.Vector2(...q)), lathe = (p, n = 22) => new THREE.LatheGeometry(pt(...p), n), CORD = ['#cdb588', '#bfa678'], HIDE = ['#5b3b25', '#4d311e'];
export const wrap = (b, y, r, n = 5, d = 0.009) => { for (let i = 0; i < n; i++) b.add(new THREE.TorusGeometry(r, 0.0052, 5, 14), 'rope', '#d8c392', { p: [0, y + i * d, 0], r: [HP, i * 0.1, 0] }); return b; };
export const haft = (b, L, c = '#a97b4d', r = 0.0155) => b.add(cyl(r * 0.92, r * 1.12, L, 12, 5), 'wood', c, { p: [0, L / 2 - 0.13, 0], jit: 0.002 });
// a head knapped from stone: rings of flakes along Z. ring: [how far along, half height, half thickness]
const knap = (b, ring, y, z0, c, seed, bow = 0) => { const n = 12, P = [], I = [], r = rng(seed); ring.forEach(([z, h, w], k) => { for (let i = 0; i < n; i++) { const a = i / n * 6.2832 + (k % 2) * 0.28, f = 0.86 + r() * 0.26, C = Math.cos(a), S = Math.sin(a); P.push(Math.sign(C) * Math.abs(C) ** 1.25 * w * f, Math.sign(S) * Math.abs(S) ** 0.9 * h * f - bow * z * z, z + (r() - 0.5) * 0.004); } }); const e = ring.length - 1, a0 = P.length / 3; P.push(0, -bow * ring[0][0] ** 2, ring[0][0], 0, -bow * ring[e][0] ** 2, ring[e][0]); for (let k = 0; k < e; k++) for (let i = 0; i < n; i++) { const p = k * n + i, q = k * n + (i + 1) % n; I.push(p, q, p + n, q, q + n, p + n); } for (let i = 0; i < n; i++) I.push(a0, (i + 1) % n, i, a0 + 1, e * n + i, e * n + (i + 1) % n); return chip(b, P, I, 'stone', c, { p: [0, y, z0], k: 0.3, rough: 0.72 }, r); };
// every flake scar its own flat face, each a shade apart
const chip = (b, P, I, kind, c, o, r) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const f = g.toNonIndexed(), cs = [0, 1, 2, 3, 4].map((i) => new THREE.Color(c).offsetHSL(0, 0, (i - 2) * (o.shade ?? 0.022))); f.computeVertexNormals(); return b.add(f, kind, c, { ...o, face: () => cs[Math.floor(r() * 5)] }); };
/** a blade struck from stone or volcanic glass: a leaf covered in flake scars, thin at both edges. Stands from y to y + L with its edges at +Z and -Z */
const flaked = (b, y, L, W, T, kind, c, seed, o = {}) => {
  const r = rng(seed), n = 16, K = o.rings || 17, P = [], I = [], w = (t) => (t < 0.16 ? 0.5 + t / 0.16 * 0.42 : 0.92 + 0.08 * Math.sin((t - 0.16) * 7)) * (t < (o.full || 0.4) ? 1 : Math.sqrt(Math.max(0, 1 - ((t - (o.full || 0.4)) / (1.004 - (o.full || 0.4))) ** 2.1)));
  for (let k = 0; k < K; k++) { const t = k / K, h = w(t) * W / 2, d = T / 2 * (t < 0.1 ? 0.8 + t * 2 : 1 - 0.8 * ((t - 0.1) / 0.9) ** 1.5); for (let i = 0; i < n; i++) { const a = (i + (k % 2) * 0.5) / n * 6.28318, C = Math.cos(a), S = Math.sin(a), e = Math.abs(C) > 0.9 ? 1 + (r() - 0.6) * 0.13 : 1; P.push(Math.sign(S) * Math.abs(S) ** 1.15 * d * (0.7 + r() * 0.5), t * L + (r() - 0.5) * L / K * 0.75 * (k ? 1 : 0), Math.sign(C) * Math.abs(C) ** 0.85 * h * e); } }
  const a0 = P.length / 3; P.push(0, 0, 0, 0, L, 0); for (let k = 0; k < K - 1; k++) for (let i = 0; i < n; i++) { const p = k * n + i, q = k * n + (i + 1) % n, x = p + n, z = q + n; if (k % 2) I.push(p, x, z, p, z, q); else I.push(p, x, q, q, x, z); } for (let i = 0; i < n; i++) I.push(a0, i, (i + 1) % n, a0 + 1, (K - 1) * n + (i + 1) % n, (K - 1) * n + i);
  return chip(b, P, I, kind, c, { p: [0, y, 0], k: 0.3, shade: o.shade, rough: o.rough }, r);
};
// one turn of cord or leather round something oval
const turnOf = (b, y, z, rx, rz, d, kind, c, tilt = 0, ph = 0) => { const p = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * 6.28318 + ph; p.push([Math.cos(a) * rx, y + Math.sin(a + 0.6) * tilt, z + Math.sin(a) * rz]); } return b.add(pipe(p, d, 24, 6), kind, c); };
const binding = (b, y0, y1, rx, rz = rx, d = 0.0026, kind = 'rope', C = CORD, z = 0) => { const n = Math.max(1, Math.round((y1 - y0) / (d * 1.85))); for (let i = 0; i < n; i++) turnOf(b, y0 + (i + 0.5) / n * (y1 - y0), z, rx + (i % 3) * 0.00025, rz + (i % 2) * 0.0003, d, kind, C[i % 2], d * 0.7, i * 2.3); return b; };
// cord crossed over a stone head and wound round the haft above and below it
const lash = (b, y, z0, rx, rz, out, h) => { binding(b, y - h - 0.03, y - h + 0.002, rx, rz, 0.0027, 'rope', CORD, z0); binding(b, y + h - 0.002, y + h + 0.02, rx, rz, 0.0027, 'rope', CORD, z0); for (const s of [-1, 1]) for (const t of [-1, 1]) for (let i = 0; i < 5; i++) { const o = (i - 2) * 0.0053; b.add(pipe([[s * rx, y - h, z0 + t * (0.014 + o)], [s * out, y - h * 0.45, z0 + t * (0.006 + o * 0.7)], [s * (out + 0.001 + (t > 0 ? 0.0022 : 0)), y, z0 + o * 0.6], [s * out, y + h * 0.45, z0 - t * (0.006 - o * 0.7)], [s * rx, y + h, z0 - t * (0.014 - o)]], 0.0026, 18, 6), 'rope', CORD[i % 2]); } return b; };
// the bindings of a real stone-age spear, laid over the joint between shaft and head
const cords = (b, y, k = 1, o = {}) => b.real('spear_cord', { as: 'rope', k: [2.25, 2.8], c: '#c4ab7c', s: [k, k * (o.tall || 1), k], p: [0, y - 0.87 * k * (o.tall || 1), 0], r: [0, HP, 0] });
const shaft = (b, c) => b.real('spear_shaft', { as: 'wood', round: 1, c, r: [0, 0.6, 0] });
const STEEL = '#7c8084', DARK = '#2b2d30';
const handleS = (b) => b.real('haft2', { p: [0, 0.13, 0] });
// shifted so that the hand closes round the middle of the handle: curved ones run a little beside their own middle
const seat = (f, x, z) => (b) => { const n = b.p.length; f(b); for (let i = n; i < b.p.length; i += 3) { b.p[i] += x; b.p[i + 2] += z; } return b; };
export const ARMS = {
  // ---- knives ----
  Knife_Stone: (b) => { b.add(cyl(0.0118, 0.0146, 0.118, 16, 7), 'wood', '#8f6a42', { p: [0, -0.006, 0], jit: 0.0022, freq: 26 }).add(ball(0.0146, 16, 8), 'wood', '#7d5a36', { p: [0, -0.065, 0], s: [1, 0.55, 1] }); flaked(b, 0.04, 0.142, 0.046, 0.0145, 'stone', '#918d85', 5); cords(b, 0.05, 0.62); binding(b, -0.03, -0.006, 0.0142, 0.0142); },
  Knife_Survival: seat((b) => b.real('cknife'), 0, -0.006), dagger: (b) => b.real('dagger'), Machete: seat((b) => b.real('bush'), 0, -0.005),
  blade: (b) => { b.add(cyl(0.0112, 0.0125, 0.135, 16, 4), 'wood', '#3c2a1c', { p: [0, -0.008, 0] }).add(lathe([[0, -0.012], [0.013, -0.009], [0.0165, 0], [0.013, 0.009], [0, 0.012]]), 'stone', '#e4d9c1', { p: [0, -0.081, 0] }); binding(b, -0.068, 0.046, 0.0138, 0.0152, 0.0034, 'cloth', HIDE); flaked(b, 0.052, 0.285, 0.054, 0.0165, 'glass', '#17141d', 23, { rings: 13, full: 0.55, shade: 0.03, rough: 0.1 }); cords(b, 0.062, 0.7); },
  // ---- spears ----
  Spear_Fishing: (b) => { shaft(b, '#a07c52'); flaked(b, 0.848, 0.185, 0.062, 0.021, 'stone', '#8c8982', 9); cords(b, 0.87); binding(b, -0.075, 0.075, 0.0198, 0.0198, 0.0031, 'cloth', HIDE); for (const y of [-0.088, 0.088]) binding(b, y - 0.008, y + 0.008, 0.0202); },
  spearI: (b) => { shaft(b, '#6d4c30'); b.add(lathe([[0.021, 0], [0.0222, 0.004], [0.0205, 0.012], [0.0185, 0.07], [0.0125, 0.118], [0.0085, 0.15], [0, 0.152]], 26), 'steel', STEEL, { p: [0, 0.835, 0], rough: 0.4 }).add(cyl(0.0032, 0.0032, 0.046, 12), 'steel', '#a9a6a0', { p: [0, 0.862, 0], r: [0, 0, HP] }).real('spearhead', { s: [2.3, 1.36, 2.25], p: [0, 0.955, 0] }).add(lathe([[0, 0], [0.012, 0.004], [0.019, 0.06], [0.0205, 0.075], [0.0195, 0.078]], 22), 'steel', '#5d5f62', { p: [0, -0.77, 0], rough: 0.5 }); binding(b, 0.775, 0.83, 0.0199, 0.0199); binding(b, -0.085, 0.085, 0.0198, 0.0198, 0.0033, 'cloth', HIDE); for (const y of [-0.098, 0.098]) binding(b, y - 0.008, y + 0.008, 0.0202); },
  // ---- swords ----
  saber: (b) => b.real('saber'), longsword: (b) => b.real('longsword'), katana: (b) => b.real('katana'),
  // ---- axes and picks ----
  axeS: seat((b) => { handleS(b); knap(b, [[-0.05, 0.012, 0.013], [-0.034, 0.02, 0.018], [-0.008, 0.024, 0.0195], [0.022, 0.027, 0.019], [0.05, 0.034, 0.014], [0.075, 0.042, 0.0075], [0.088, 0.043, 0.0015]], 0.352, 0.028, '#7f7a74', 7); lash(b, 0.352, 0.024, 0.0178, 0.0295, 0.0215, 0.03); }, 0, 0.019),
  axeC: (b) => b.real('hatchet'), axeI: seat((b) => b.real('axe', { p: [0, 0.18, 0] }), 0, 0.073),
  pickS: seat((b) => { handleS(b); knap(b, [[-0.15, 0.003, 0.0025], [-0.115, 0.011, 0.009], [-0.07, 0.019, 0.016], [-0.02, 0.024, 0.0195], [0.03, 0.024, 0.0195], [0.08, 0.019, 0.016], [0.125, 0.011, 0.009], [0.16, 0.003, 0.0025]], 0.352, 0.02, '#7f7a74', 11, 1.5); lash(b, 0.352, 0.024, 0.0178, 0.0295, 0.0215, 0.03); }, 0, 0.019),
  pickI: seat((b) => b.real('pick2', { s: 0.62, p: [0, 0.2, 0], r: [0, HP, 0] }), 0.0085, -0.007),
};
// ---- things with parts that move. still: what stays put. move: what slides or turns, each a shape of its own while it is in your hands ----
// cut from bar stock: one outline per station along Z, every face flat and every edge crisp. sec: [z, [[x, y], ...]], all with the same number of corners
const milled = (b, sec, kind, c, o = {}) => { const n = sec[0][1].length, P = [], quad = (a, b2, d, e) => P.push(...a, ...b2, ...d, ...a, ...d, ...e); for (let k = 0; k < sec.length - 1; k++) { const [z0, A] = sec[k], [z1, B] = sec[k + 1]; for (let i = 0; i < n; i++) { const j = (i + 1) % n; quad([...A[i], z0], [...A[j], z0], [...B[j], z1], [...B[i], z1]); } } for (const [k, d] of [[0, 1], [sec.length - 1, 0]]) { const [z, A] = sec[k], T = THREE.ShapeUtils.triangulateShape(A.map((q) => new THREE.Vector2(...q)), []); for (const t of T) for (const i of d ? t : [t[0], t[2], t[1]]) P.push(...A[i], z); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return b.add(g, kind, c, { tone: 0, ...o }); };
// the pistol's slide: sides grooved for the fingers, corners bevelled, a window cut for the empty cases, two sights
const slide = (b) => {
  const Y0 = 0.0554, H = 0.0128, T = 0.0769, S = [], at = (z, o = {}) => { const w = H - (o.in || 0), t = T - (o.in || 0), g = o.g || 0, c = 0.0088 - (o.in || 0), L = [[-w, Y0], [-w, 0.0572], [-w + g, 0.0572 + g], [-w + g, 0.0716 - g], [-w, 0.0716], [-w + 0.0004, 0.0722], [-c - 0.0005, t - 0.0004], [-c, t]], R = L.map(([x, y]) => [-x, y]).reverse(); if (o.cut) R.splice(0, 5, [-0.0035, t], [-0.0035, 0.0655], [0.0085, 0.0655], [w - 0.0004, 0.0655], [w, 0.0652]); S.push([z, [...L, ...R]]); };
  const teeth = (a, e, p) => { for (let z = a; z > e; z -= p) { at(z); at(z - 0.00025, { g: 0.0007 }); at(z - 0.00115, { g: 0.0007 }); at(z - 0.0014); } };
  at(0.044, { in: 0.0009 }); at(0.0431); teeth(0.0385, 0.014, 0.0029); at(-0.0195); at(-0.0195, { cut: 1 }); at(-0.0605, { cut: 1 }); at(-0.0605); teeth(-0.112, -0.131, 0.0029); at(-0.1412); at(-0.145, { in: 0.0017 });
  // the bevels have been rubbed bright by years in a holster
  milled(b, S, 'paint', '#25262a', { k: 0.34, rough: 0.36, face: (x, z, y) => { const X = Math.abs(x); return (y > 0.0717 && y < 0.0723) || (y > 0.0764 && y < 0.07685 && X > 0.0085) ? '#6d6f73' : y > 0.0717 && X > 0.0086 ? '#303236' : z < -0.1412 && z > -0.1449 ? '#4b4d51' : '#25262a'; } });
  const steel = (g, c, o) => b.add(g, 'paint', c, { k: 0.3, tone: 0, ...o });
  steel(rbox(0.0155, 0.0008, 0.0008, 0.0002), '#0c0c0d', { p: [0, 0.0555, 0.0437] }).add(rbox(0.0172, 0.0186, 0.0014, 0.0005), 'cloth', '#17181a', { p: [0, 0.066, 0.0437], rough: 0.7, tone: 0 }); steel(cyl(0.0034, 0.0034, 0.0005, 24), '#0e0e10', { p: [0, 0.0625, 0.0444], r: [HP, 0, 0] });
  steel(rbox(0.0022, 0.0036, 0.017, 0.0005), '#4e5054', { p: [0.0124, 0.0672, -0.0102] }); // extractor
  // rear sight: a block with a notch and a white line round it; front sight: a blade with a white dot
  for (const s of [-1, 1]) { steel(rbox(0.0068, 0.0052, 0.0085, 0.0006), '#1a1b1d', { p: [s * 0.0056, 0.0792, 0.0355], rough: 0.6 }); b.add(rbox(0.0011, 0.0036, 0.0004, 0.0002), 'glow', '#f3f1e6', { p: [s * 0.0033, 0.0789, 0.0398], tone: 0 }); }
  steel(rbox(0.018, 0.0024, 0.0085, 0.0005), '#1a1b1d', { p: [0, 0.0775, 0.0355], rough: 0.6 }); b.add(rbox(0.0077, 0.0011, 0.0004, 0.0002), 'glow', '#f3f1e6', { p: [0, 0.0769, 0.0398], tone: 0 });
  steel(rbox(0.0038, 0.0052, 0.0072, 0.0007), '#1a1b1d', { p: [0, 0.0792, -0.1365], rough: 0.6 }); b.add(cyl(0.0012, 0.0012, 0.0004, 16), 'glow', '#f3f1e6', { p: [0, 0.0797, -0.1328], r: [HP, 0, 0], tone: 0 });
  // the two holes in its nose
  for (const [y, r] of [[0.0683, 0.0079], [0.0583, 0.0035]]) b.add(cyl(r, r, 0.0006, 26), 'cloth', '#070708', { p: [0, y, -0.1450], r: [HP, 0, 0], tone: 0 });
  return b;
};
const RIFLE = [0, 0, -0.33];
export const WORKS = {
  pistol: { still: (b) => { b.real('glk', { c: '#83858b' }); const steel = (g, c, o) => b.add(g, 'steel', c, { k: 0.3, tone: 0, rough: 0.3, ...o }); steel(lathe([[0.0046, -0.003], [0.0046, 0], [0.0062, 0.0004], [0.0068, 0.0012], [0.0068, 0.085]], 28), '#5b5e63', { p: [0, 0.0683, -0.1462], r: [HP, 0, 0] }); b.add(rbox(0.0155, 0.0098, 0.0385, 0.0012), 'paint', '#77797d', { p: [0.0032, 0.0706, -0.04], rough: 0.24, k: 0.3, tone: 0 }); b.add(cyl(0.0046, 0.0046, 0.0006, 20), 'cloth', '#050505', { p: [0, 0.0683, -0.144], r: [HP, 0, 0], tone: 0 }); steel(cyl(0.0029, 0.0029, 0.01, 18), '#2a2b2e', { p: [0, 0.0583, -0.1415], r: [HP, 0, 0] }); steel(rbox(0.0186, 0.0085, 0.16, 0.002), '#1c1d1f', { p: [0, 0.0535, -0.052], rough: 0.5 }); }, move: { slide } },
  shotgun: { still: (b) => b.real('pump').real('pump_stock').real('pump_sight', { as: 'steel', c: DARK, rough: 0.5 }).add(ball(0.0022, 12, 8), 'steel', '#e3c05c', { p: [0, 0.0866, -0.6245] }), move: { fore: (b) => b.real('pump_fore') } },
  rifle: { still: (b) => { b.real('rifle', { p: RIFLE }).real('rifle_scope', { p: RIFLE }); for (const z of [-0.0685, -0.1775]) b.add(cyl(0.0085, 0.0085, 0.002, 20), 'glass', '#1d3550', { p: [-0.007, 0.086, z], r: [HP, 0, 0] }); }, move: { bolt: (b) => b.real('rifle_bolt', { p: RIFLE }) } },
  burst: { still: (b) => b.real('burst').real('burst_stock').add(cyl(0.0052, 0.0052, 0.0006, 20), 'cloth', '#050505', { p: [0, 0.066, -0.5692], r: [HP, 0, 0], tone: 0 }), move: { mag: (b) => b.real('burst_mag'), carrier: (b) => b.real('burst_bolt') } },
  rod: { still: (b) => b.real('rodblank').real('rodspool').real('rodline', { as: 'cloth', c: '#dfe3df', rough: 0.4 }), move: { crank: (b) => b.real('rodcrank') } },
  // the bow without its string; the string is drawn on its own so that it can be pulled
  bow: { still: (b) => { b.real('longbow'); for (const s of [-1, 1]) b.add(pipe([[0, s * 0.6055, 0.1588], [0, s * 0.625, 0.1525], [0, s * 0.647, 0.1435]], 0.0013, 8, 6), 'cloth', '#e9e0cb'); }, move: {}, rest: (b) => b.add(cyl(0.0013, 0.0013, 1.211, 8), 'cloth', '#e9e0cb', { p: [0, 0, 0.1588] }) },
};
for (const k in WORKS) ARMS[k] = (b) => { const w = WORKS[k]; w.still(b); for (const m of Object.values(w.move)) m(b); w.rest?.(b); };
/** one arrow, its notch at the origin, flying along -Z */
export const arrow = (b, o = {}) => b.real('arrow1', o);
ARMS.arrow = (b) => { for (const [x, a, z] of [[-0.03, 0.1, 0], [0.034, -0.12, 0.012], [0.004, 0.02, 0.024]]) b.real('arrow1', { p: [x + Math.sin(a) * 0.36, -0.2, z], r: [HP, 0, a], order: 'ZXY', s: 0.85 }); };
// ---- more ways to reach something that would rather not be reached ----
/** a smooth body through ovals set along Z. S: [z, middle y, half width, half height, how square, middle x] */
const loft = (b, S, kind, c, o = {}) => {
  const n = o.n || 28, P = [], I = []; S.forEach(([z, y, w, h, e = 2.6, x = 0]) => { for (let i = 0; i < n; i++) { const a = i / n * 6.28318, C = Math.cos(a), N = Math.sin(a); P.push(x + Math.sign(C) * Math.abs(C) ** (2 / e) * w, y + Math.sign(N) * Math.abs(N) ** (2 / e) * h, z); } });
  const up = S[0][0] < S[S.length - 1][0]; for (let k = 0; k < S.length - 1; k++) for (let i = 0; i < n; i++) { const p = k * n + i, q = k * n + (i + 1) % n; if (up) I.push(p, q, p + n, q, q + n, p + n); else I.push(p, p + n, q, q, p + n, q + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); b.add(g, kind, c, o);
  for (const [k, d] of [[0, up ? -1 : 1], [S.length - 1, up ? 1 : -1]]) { const m = S[k], Q = [m[5] || 0, m[1], m[0]], J = []; for (let i = 0; i < n; i++) Q.push(...P.slice((k * n + i) * 3, (k * n + i) * 3 + 3)); for (let i = 0; i < n; i++) J.push(0, ...(d > 0 ? [i + 1, (i + 1) % n + 1] : [(i + 1) % n + 1, i + 1])); const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); f.setIndex(J); f.computeVertexNormals(); b.add(f, kind, o.end || c, o); } return b;
};
/** a grown branch: a tube whose thickness changes along it. P: [x, y, z, radius] */
const branch = (b, P, kind, c, o = {}) => {
  const K = o.seg || 26, n = o.n || 14, C = new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(p[0], p[1], p[2]))), R = new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(p[3], 0, 0))), F = C.computeFrenetFrames(K, false), A = [], I = [], v = new THREE.Vector3();
  for (let k = 0; k <= K; k++) { const t = k / K, u = C.getUtoTmapping(t), r = R.getPoint(u).x, p = C.getPoint(u); for (let i = 0; i < n; i++) { const a = i / n * 6.28318; v.copy(F.normals[k]).multiplyScalar(Math.cos(a) * r).addScaledVector(F.binormals[k], Math.sin(a) * r).add(p); A.push(v.x, v.y, v.z); } if (k < K) for (let i = 0; i < n; i++) { const p0 = k * n + i, q = k * n + (i + 1) % n; I.push(p0, q, p0 + n, q, q + n, p0 + n); } }
  for (const [k, d] of [[0, 0], [K, 1]]) { const e = A.length / 3, p = C.getPoint(k / K); A.push(p.x, p.y, p.z); for (let i = 0; i < n; i++) I.push(e, ...(d ? [k * n + i, k * n + (i + 1) % n] : [k * n + (i + 1) % n, k * n + i])); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(A, 3)); g.setIndex(I); g.computeVertexNormals(); return b.add(g, kind, c, o);
};
/** turns of cord or leather round something lying along Z (ax 'z') or X (ax 'x') */
const coil = (b, ax, from, to, cy, cz, rx, ry, d, kind, C) => { const n = Math.max(1, Math.round((to - from) / (d * 1.8))); for (let i = 0; i < n; i++) { const s = from + (i + 0.5) / n * (to - from), p = []; for (let k = 0; k <= 14; k++) { const a = k / 14 * 6.28318 + i * 2.1, c = Math.cos(a) * rx, e = Math.sin(a) * ry, w = Math.sin(a * 0.5) * d * 0.5; p.push(ax === 'z' ? [c, cy + e, s + w] : [s + w, cy + e, cz + c]); } b.add(pipe(p, d, 26, 6), kind, C[i % 2]); } return b; };
const WALNUT = '#a8845f', HORN = '#d3c19b';
export const PROD = { z: -0.452, y: 0.0365, root: 0.032, tip: [0.318, -0.402], sy: 0.0445, rest: -0.352, back: -0.151 };
PROD.cocked = [0.297, -0.312];
// one steel limb each way, thinner toward its tip, a hook at the end for the string. e: where the tips are
export const prod = (b, e = PROD.tip) => { for (const s of [1, -1]) { const S = [], K = 14; for (let i = 0; i <= K; i++) { const t = i / K, x = e[0] * t; S.push([x, PROD.y + (PROD.sy - PROD.y) * t * t, 0.0043 - 0.0018 * t, 0.0115 - 0.0052 * t, 3.4, PROD.z + (e[1] - PROD.z) * t ** 1.8]); } const m = new Build(5); loft(m, S, 'steel', '#8d9297', { n: 16, rough: 0.3, k: 0.5, tone: 0 }).add(ball(0.0062, 12, 8), 'steel', '#7a7f84', { p: [e[1], PROD.sy, e[0]], s: [0.8, 1.25, 0.8], tone: 0 }).add(new THREE.TorusGeometry(0.0062, 0.0014, 6, 16), 'rope', '#d9ccaa', { p: [e[1] + 0.0004, PROD.sy, e[0] - 0.008], r: [0, 0, 0] });
  // built along Z and laid along X
  for (let i = 0; i < m.p.length; i += 3) { b.p.push(s * m.p[i + 2], m.p[i + 1], m.p[i]); b.n.push(s * m.n[i + 2], m.n[i + 1], m.n[i]); } for (const k of ['c', 'm', 'u']) for (const x of m[k]) b[k].push(x); } return b; };
WORKS.xbow = { still: (b) => {
  const wood = { tone: 0, end: '#8a6a50' }, iron = (g, c, o) => b.add(g, 'steel', c, { k: 0.4, tone: 0, rough: 0.42, ...o });
  loft(b, [[0.342, -0.05, 0.0185, 0.0565, 3], [0.336, -0.05, 0.0205, 0.059, 3], [0.29, -0.0465, 0.0212, 0.056], [0.22, -0.037, 0.0212, 0.0485], [0.15, -0.024, 0.0205, 0.0385], [0.1, -0.0135, 0.019, 0.0295], [0.065, -0.007, 0.0174, 0.0238, 2.3], [0.03, -0.002, 0.0163, 0.0208, 2.2], [0, 0.001, 0.0161, 0.0205, 2.2], [-0.03, 0.005, 0.0167, 0.0215, 2.3], [-0.06, 0.0095, 0.0184, 0.0235, 2.7], [-0.09, 0.013, 0.0205, 0.0252, 3.2], [-0.13, 0.0145, 0.0216, 0.0252, 3.6], [-0.2, 0.0155, 0.0215, 0.0242, 3.6], [-0.235, 0.018, 0.0205, 0.0215, 3.2], [-0.27, 0.0195, 0.0196, 0.0198, 3], [-0.36, 0.0202, 0.0188, 0.0188, 3], [-0.44, 0.0205, 0.0182, 0.0182, 3], [-0.478, 0.0205, 0.0178, 0.0175, 3], [-0.484, 0.0205, 0.016, 0.0155, 3]], 'walnut', WALNUT, wood);
  // the way the bolt lies in: two strips of horn with a groove between them
  for (const s of [1, -1]) b.add(rbox(0.0052, 0.0022, 0.302, 0.0008), 'clay', HORN, { p: [s * 0.0048, 0.0397, -0.324], k: 0.5, tone: 0.05, rough: 0.42 }); b.add(rbox(0.0052, 0.0006, 0.302, 0.0002), 'wood', '#2e1b10', { p: [0, 0.0393, -0.324], tone: 0 });
  // lock plates, their pins, the trigger and its guard, the plate at the shoulder
  for (const s of [1, -1]) { iron(rbox(0.0022, 0.03, 0.094, 0.001), '#6d7277', { p: [s * 0.0219, 0.0165, -0.148] }); for (const [y, z] of [[0.026, -0.184], [0.0085, -0.186], [0.026, -0.112], [0.0085, -0.11]]) iron(cyl(0.0028, 0.0031, 0.0022, 14), '#a4a9ad', { p: [s * 0.0235, y, z], r: [0, 0, HP] }); iron(cyl(0.0048, 0.0048, 0.0022, 18), '#8b9095', { p: [s * 0.0234, 0.0295, -0.155], r: [0, 0, HP] }); }
  b.add(pipe([[0, -0.009, -0.118], [0, -0.028, -0.112], [0, -0.0385, -0.09], [0, -0.0385, -0.062], [0, -0.031, -0.04], [0, -0.0185, -0.026]], 0.0024, 26, 8), 'steel', '#5d6267', { k: 0.4, tone: 0 }); iron(rbox(0.0125, 0.0018, 0.03, 0.0008), '#5d6267', { p: [0, -0.0165, -0.02], r: [-0.16, 0, 0] }); iron(rbox(0.0125, 0.0018, 0.022, 0.0008), '#5d6267', { p: [0, -0.0112, -0.124] });
  iron(rbox(0.035, 0.112, 0.004, 0.0016), '#5b6065', { p: [0, -0.05, 0.3435] }); for (const y of [-0.014, -0.086]) iron(cyl(0.0032, 0.0032, 0.0016, 14), '#8f9499', { p: [0, y, 0.3458], r: [HP, 0, 0] });
  // what holds the bow on: cord over and under, crossing in front and behind; and a stirrup for the foot
  for (const s of [1, -1]) { coil(b, 'x', s > 0 ? 0.0195 : -0.0345, s > 0 ? 0.0345 : -0.0195, PROD.y, PROD.z + 0.001, 0.0062, 0.0135, 0.0017, 'rope', CORD); for (let i = 0; i < 4; i++) { const o = (i - 1.5) * 0.0036; for (const t of [1, -1]) b.add(pipe([[s * 0.0235, PROD.y + 0.012, PROD.z + t * 0.005 + o * 0.3], [s * 0.0212, 0.026, PROD.z + t * (0.009 + i * 0.003)], [s * 0.0195, 0.004, PROD.z + t * (0.012 + i * 0.0033)], [0, -0.0002 - (i % 2) * 0.001, PROD.z + t * (0.013 + i * 0.0034)]], 0.0018, 16, 6), 'rope', CORD[i % 2]); } }
  b.add(pipe([[0.0195, 0.0205, -0.462], [0.021, 0.0205, -0.482], [0.034, 0.0205, -0.52], [0.035, 0.0205, -0.565], [0.022, 0.0205, -0.592], [0, 0.0205, -0.6], [-0.022, 0.0205, -0.592], [-0.035, 0.0205, -0.565], [-0.034, 0.0205, -0.52], [-0.021, 0.0205, -0.482], [-0.0195, 0.0205, -0.462]], 0.0036, 60, 10), 'steel', '#565b60', { k: 0.4, tone: 0, rough: 0.45 });
  // leather where the other hand goes, worn smooth, and a sight to look along
  loft(b, [[-0.262, 0.0165, 0.0213, 0.0192, 3], [-0.264, 0.0165, 0.022, 0.0201, 3], [-0.352, 0.0172, 0.0212, 0.0193, 3], [-0.354, 0.0172, 0.0203, 0.0184, 3]], 'leather', '#7a4a2a', { tone: 0 }); for (const z of [-0.268, -0.348]) coil(b, 'z', z - 0.002, z + 0.002, 0.0168, 0, 0.0222, 0.0203, 0.0011, 'rope', ['#c9b182', '#c9b182']);
  for (const s of [1, -1]) iron(rbox(0.0052, 0.0125, 0.004, 0.0008), '#3a3d41', { p: [s * 0.005, 0.0545, -0.088] }); iron(rbox(0.0152, 0.0115, 0.004, 0.0008), '#3a3d41', { p: [0, 0.0438, -0.088] }); iron(rbox(0.0024, 0.0165, 0.0036, 0.0008), '#3a3d41', { p: [0, 0.0515, -0.452] }); b.add(ball(0.0019, 12, 8), 'glow', '#f2ede0', { p: [0, 0.0605, -0.4505], tone: 0 });
}, move: {
  // the nut that holds the string back, and the trigger that lets it go
  nut: (b) => { b.add(cyl(0.0128, 0.0128, 0.0155, 26), 'clay', HORN, { p: [0, 0, 0], r: [0, 0, HP], k: 0.4, tone: 0.04, rough: 0.4 }); for (const s of [1, -1]) b.add(rbox(0.0045, 0.0105, 0.0052, 0.0014), 'clay', HORN, { p: [s * 0.0052, 0.0142, -0.0035], k: 0.4, tone: 0.04, rough: 0.4 }); },
  trig: (b) => b.add(pipe([[0, 0.006, 0], [0, -0.006, -0.002], [0, -0.015, -0.0005], [0, -0.0225, 0.0045]], 0.0024, 16, 8), 'steel', '#9aa0a5', { k: 0.4, tone: 0 }),
  prod: (b, still) => prod(b, still ? PROD.cocked : PROD.tip),
}, rest: (b) => { quarrel(b, { p: [0, 0.0452, PROD.back] }); for (const s of [1, -1]) b.add(pipe([[0, PROD.sy, PROD.back], [s * (PROD.cocked[0] - 0.002), PROD.sy, PROD.cocked[1] + 0.004]], 0.0016, 4, 6), 'rope', '#ddd0b0'); } };
/** where each moving part turns */
export const HUB = { nut: [0, 0.0305, -0.155], trig: [0, -0.012, -0.074] };
/** a crossbow bolt: short, thick, two stiff vanes. Its notch at the origin, flying along -Z */
export function quarrel(b, o = {}) {
  const p = o.p || [0, 0, 0], q = (x, y, z) => [p[0] + x, p[1] + y, p[2] + z]; b.add(cyl(0.0046, 0.0043, 0.312, 14, 4), 'walnut', '#d9b380', { p: q(0, 0, -0.158), r: [HP, 0, 0], k: 0.4, tone: 0.06 }).add(cyl(0.0052, 0.0058, 0.026, 14), 'steel', '#70757a', { p: q(0, 0, -0.32), r: [HP, 0, 0], k: 0.4, tone: 0 }).add(new THREE.ConeGeometry(0.0074, 0.046, 4), 'steel', '#a3a8ac', { p: q(0, 0, -0.354), r: [-HP, 0, 0], k: 0.4, tone: 0, rough: 0.28 });
  for (const s of [1, -1]) { const g = new THREE.BufferGeometry(), A = [[0.004, -0.014], [0.0165, -0.02], [0.0165, -0.058], [0.004, -0.088]], t = 0.0004; g.setAttribute('position', new THREE.Float32BufferAttribute(A.flatMap(([x, z]) => [s * x, t, z]).concat(A.flatMap(([x, z]) => [s * x, -t, z])), 3)); g.setIndex(s > 0 ? [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7] : [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6]); g.computeVertexNormals(); b.add(g, 'cloth', '#d9cfba', { p, k: 0.12, tone: 0.1 }); }
  for (const z of [-0.008, -0.091]) b.add(cyl(0.0053, 0.0053, 0.008, 12), 'rope', '#8d2f25', { p: q(0, 0, z), r: [HP, 0, 0] }); return b;
}
export const FORK = { x: 0.0455, y: 0.128, z: 0, rest: 0.066, pull: 0.38 };
WORKS.sling = { still: (b) => {
  // one forked branch: bark left on the handle, the arms peeled
  branch(b, [[0, -0.082, 0.004, 0.0146], [0.0006, -0.05, 0.0012, 0.0138], [-0.0008, -0.01, -0.0012, 0.0133], [0.0004, 0.03, 0, 0.0142], [0, 0.058, 0, 0.0168]], 'log', '#8f7458', { k: 0.32, n: 18, jit: 0.0012, freq: 34, rough: 0.85 });
  for (const s of [1, -1]) branch(b, [[-s * 0.004, 0.036, 0, 0.0115], [s * 0.008, 0.058, 0, 0.0132], [s * 0.0265, 0.078, 0.0008, 0.0118], [s * 0.0405, 0.101, 0.0004, 0.0104], [s * 0.0452, 0.125, 0, 0.0098], [s * 0.0462, 0.144, 0, 0.0092]], 'walnut', '#d6b184', { n: 16, jit: 0.0007, freq: 40, tone: 0.05, rough: 0.72 });
  binding(b, -0.052, 0.024, 0.0147, 0.0147, 0.0021, 'leather', ['#6b4227', '#5e3820']); for (const y of [-0.0565, 0.0285]) binding(b, y - 0.0035, y + 0.0035, 0.0153, 0.0153, 0.0016); binding(b, 0.0365, 0.05, 0.0172, 0.0165, 0.0022);
  for (const s of [1, -1]) binding2(b, s * 0.0456, FORK.y - 0.006, FORK.y + 0.006, 0.0106);
}, move: {}, rest: (b) => { for (const s of [1, -1]) b.add(pipe([[s * FORK.x, FORK.y, 0.01], [s * 0.022, FORK.y - 0.03, 0.03], [s * 0.012, FORK.y - 0.062, 0.03]], 0.0022, 12, 6), 'leather', '#4a3a30', { rough: 0.7 }); b.add(ball(0.02, 14, 10), 'leather', '#7d5233', { p: [0, FORK.y - 0.075, 0.03], s: [1.25, 0.85, 0.4], jit: 0.0014, freq: 30 }); } };
const binding2 = (b, x, y0, y1, r) => { const n = 5; for (let i = 0; i < n; i++) { const p = [], y = y0 + (i + 0.5) / n * (y1 - y0); for (let k = 0; k <= 12; k++) { const a = k / 12 * 6.28318 + i * 2; p.push([x + Math.cos(a) * r, y + Math.sin(a) * 0.0008, Math.sin(a) * r]); } b.add(pipe(p, 0.0014, 22, 6), 'rope', CORD[i % 2]); } };
/** the stone in the pouch */
export const pebble = (b, o = {}) => b.add(ball(0.0115, 14, 10), 'stone', '#8c8780', { s: [1.08, 0.88, 1], jit: 0.0012, freq: 90, k: 0.2, ...o });
for (const k of ['xbow', 'sling']) ARMS[k] = (b) => { const w = WORKS[k]; w.still(b); for (const m in w.move) { const n = b.p.length; w.move[m](b, 1); const h = HUB[m]; if (h) for (let i = n; i < b.p.length; i += 3) for (let j = 0; j < 3; j++) b.p[i + j] += h[j]; } w.rest?.(b); };
ARMS.bolt = (b) => { for (const [x, a, z] of [[-0.022, 0.11, 0], [0.026, -0.13, 0.012], [0.002, 0.02, 0.022]]) { const m = new Build(3); quarrel(m); const M = new THREE.Matrix4().compose(new THREE.Vector3(x + Math.sin(a) * 0.17, -0.17, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(HP, 0, a, 'ZXY')), new THREE.Vector3(1, 1, 1)), v = new THREE.Vector3(); for (let i = 0; i < m.p.length; i += 3) { v.fromArray(m.p, i).applyMatrix4(M); b.p.push(v.x, v.y, v.z); v.fromArray(m.n, i).transformDirection(M); b.n.push(v.x, v.y, v.z); } for (const k of ['c', 'm', 'u']) for (const y of m[k]) b[k].push(y); } };

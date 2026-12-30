// Real objects (weapons, tools, crates, camp gear, stones): photo scans and hand-made models by the people named in the credits.
// They wear the same material as everything built here, so a whole cabin with its furniture is still one draw call.
import * as THREE from 'three';
import { bitmap, pixels } from './core.js';
let M = null, D = null, best = 0; const K = { tRA: { value: null }, tRB: { value: null } }; export const realTex = K, LAYER = 40;
export async function loadReal(q) {
  best = q.real ?? 0; const [m, b] = await Promise.all([fetch(new URL('../data/real.json', import.meta.url)).then((r) => r.json()), bitmap('data/real.png')]); M = m; const p = pixels(b), n = p.length / 4, o = new Uint8Array(n * 3); for (let i = 0, k = 0; i < n; i++) { o[k++] = p[i * 4]; o[k++] = p[i * 4 + 1]; o[k++] = p[i * 4 + 2]; } D = unpack(o, m); b.close();
  const N = q.realTex || 512, per = 8, mk = () => new Uint8Array(N * N * 4 * m.layers), A = mk(), B = mk(); const cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.globalCompositeOperation = 'copy';
  await Promise.all(Array.from({ length: m.sheets }, (_, s) => s).flatMap((s) => [['c', A], ['n', B]].map(async ([t, out]) => { const im = await bitmap(`tex/real_${t}${s}.webp`), z = im.height / 2; for (let k = 0; k < per && s * per + k < m.layers; k++) { x.drawImage(im, (k % 4) * z, Math.floor(k / 4) * z, z, z, 0, 0, N, N); out.set(x.getImageData(0, 0, N, N).data, (s * per + k) * N * N * 4); } im.close(); })));
  [A, B].forEach((d, i) => { const t = new THREE.DataArrayTexture(d, N, N, m.layers); t.format = THREE.RGBAFormat; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = q.aniso; if (!i) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; K[i ? 'tRB' : 'tRA'].value = t; });
}
// points are stored as small steps from one to the next, sorted into even streams (it packs far tighter); this puts them back
function unpack(b, m) {
  const D = new ArrayBuffer((m.size + 8) & ~7), B = new Uint8Array(D), S = new Int16Array(D), W = new Uint16Array(D), at = []; let s = 0; for (const n of m.st) { at.push(s); s += n; } const two = (k) => b[at[k]++] | (b[at[k + 1]++] << 8);
  for (const { l: L } of [...Object.values(m.g), ...m.rock]) for (const l of L) { const n = l.n * 3; for (let k = 0, j = l.p >> 1; k < n; k++, j++) { const z = two(0); S[j] = (k > 2 ? S[j - 3] : 0) + ((z >>> 1) ^ -(z & 1)); } for (let k = 0, j = l.r; k < n; k++, j++) B[j] = (k > 2 ? B[j - 3] : 0) + b[at[2]++]; for (let k = 0, j = l.i[0] >> 1, hi = 0; k < l.i[1]; k++, j++) { const c = two(3); W[j] = hi - c; if (!c) hi++; } if (l.u === undefined) continue; for (let k = 0, j = l.u >> 1; k < l.n * 2; k++, j++) { const z = two(5); W[j] = (k > 1 ? W[j - 2] : 0) + ((z >>> 1) ^ -(z & 1)); } for (let k = 0, j = l.y; k < l.n; k++, j++) B[j] = (k ? B[j - 1] : 0) + b[at[7]++]; }
  return D;
}
const raw = {}; // unpacked: { p, n, u, y, i }
export function parts(key, lod = 0, rock = false) {
  const id = `${rock ? 'r' : ''}${key}.${lod}`; if (raw[id]) return raw[id]; const g = rock ? M.rock[key] : M.g[key], l = g.l[lod], q = new Int16Array(D, l.p, l.n * 3), r = new Int8Array(D, l.r, l.n * 3), p = new Float32Array(l.n * 3), n = new Float32Array(l.n * 3); for (let k = 0; k < p.length; k++) { p[k] = q[k] / 32767 * g.s; n[k] = r[k] / 127; }
  const o = { p, n, i: new Uint16Array(D, l.i[0], l.i[1]) }; if (!rock) { const u = new Uint16Array(D, l.u, l.n * 2); o.u = new Float32Array(l.n * 2); for (let k = 0; k < u.length; k++) o.u[k] = u[k] / 65535; o.y = new Uint8Array(D, l.y, l.n); } return (raw[id] = o);
}
export const boxOf = (key) => { const b = M.g[key].b; return new THREE.Box3(new THREE.Vector3(b[0], b[1], b[2]), new THREE.Vector3(b[3], b[4], b[5])); };
/** scans that have a finer set of pictures for when they are in your hands: { layer: [name, colour size, surface size] } */
export const nearOf = () => M.near || {};
/** which detail suits this machine: 0 close-up, 1 middle, 2 far away */
export const level = (l) => Math.min(2, l ?? best);
export function rockGeo(k, lod) { const q = parts(k, lod, true), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(q.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q.n, 3)); g.setIndex(new THREE.BufferAttribute(q.i, 1)); return g; }
export const ROCKS = () => M.rock.length;

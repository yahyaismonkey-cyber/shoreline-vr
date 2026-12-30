// What people left lying about: scanned gear set down on open ground round each landmark, and the boxes worth walking there for.
import { Build, HP } from './build.js';
import { rng } from './util.js';
import { GUN_AT } from './items.js';
// which of a place's own boxes are something better than a crate: by kind, or by kind and number
export const SWAP = { cabin: { crate: 'cabinet' }, mine: { crate: 'tools' }, light: { crate: 'med' }, heli: { crate0: 'ammo', crate1: 'med' }, tail: { crate0: 'case', crate1: 'case' }, station: { crate: 'med' }, mast: { crate: 'med' }, farm: { crate: 'cabinet' }, dock: { crate: 'tools' }, stilts: { crate: 'carton' } };
// more boxes, set down where there is room
const MORE = { station: ['mil', 'ammo', 'tools', 'case'], mast: (n) => (n ? ['mil', 'ammo', 'tools'] : ['tools', 'ammo']), heli: ['mil', 'case', 'med'], hulk: (n) => (n === 1 || n === 2 ? ['mil', 'ammo', 'barrel'] : ['ammo', 'carton', 'barrel']), light: (n) => (n === 3 ? ['mil', 'tools'] : ['tools', 'barrel']), forge: ['mil', 'ammo'], vents: (n) => (n === 1 ? ['mil', 'barrel'] : ['barrel']), tower: ['ammo', 'med'], mine: ['barrel', 'crate'], farm: ['tools', 'carton'], cabin: ['tools', 'med'], tail: ['case', 'med', 'case'], dock: ['barrel', 'carton'], camp: ['carton'], igloo: ['case'], stilts: ['med'], oasis: ['case'], cave: ['tools'] };
// little still lifes: radius they need, then [model, x, y, z, turn, size, tilt]
const SETS = {
  fuel: [1.0, ['drumblue', 0, 0, -0.3, 0.4], ['jerry', 0.55, 0, 0.15, 0.7], ['jerrygreen', 0.2, 0, 0.42, -0.3], ['cankit', -0.45, 0, 0.35, 1.2]],
  drums: [1.1, ['drumrust', 0, 0, 0, 0], ['drum', 0.62, 0, 0.1, 1.4], ['drumblue', 0.28, 0, -0.58, 0.2], ['tyre', -0.5, 0.08, 0.4, 0.2, 1, HP]],
  power: [1.2, ['generator', 0, 0, 0, 0.2], ['jerry', 0.75, 0, 0.1, 0.5], ['cankit', -0.7, 0, 0.25, -0.6]],
  air: [1.3, ['compressor', 0, 0, 0, 0.3], ['wrench', 0.6, 0.04, 0.5, 0.8, 1, HP]],
  table: [1.3, ['picnic', 0, 0, 0, 0], ['storm', 0.4, 0.75, 0.1, 0.4], ['can', -0.3, 0.75, 0.05, 2], ['radio', -0.05, 0.75, -0.5, 0.2, 0.8]],
  sit: [1.0, ['table', 0, 0, 0, 0.1], ['stool', 0.2, 0, 0.75, 0.6], ['storm', 0.25, 0.8, 0.05, 0.4], ['can', -0.25, 0.8, 0.1, 1], ['basket', -0.1, 0.8, -0.15, 0.3]],
  cook: [0.9, ['foldstool', 0.1, 0, 0.35, 0.4], ['bucket', -0.5, 0, 0, 0.2], ['jerrygreen', 0.6, 0, -0.2, 0.9], ['can', -0.25, 0, 0.55, 0], ['can', -0.1, 0.06, 0.7, 1, 1, HP]],
  sea: [1.0, ['lifebuoy', 0, 0.06, 0, 0.4, 1, -HP], ['lifejacket', 0.75, 0.07, 0.35, 1.1, 1, -HP], ['bucket', -0.6, 0, 0.3, 0]],
  buoy: [1.0, ['buoy', 0, 0.42, 0, 0.4, 1, 1.25]], tools: [1.0, ['ladder', 0, 0, -0.2, 0.5], ['spade', 0.62, 0.06, 0.4, 0.5, 1, HP], ['bucket', -0.55, 0, 0.45, 0], ['sledge', 0.5, 0.06, -0.35, 1.2, 1, HP]],
  dig: [1.1, ['cask', 0, 0, 0, 0], ['pick2', 0.6, 0.05, 0.35, 0.7, 0.8, HP], ['spade', 0.35, 0.05, 0.75, 1.5, 1, HP], ['bucket', -0.62, 0, 0.25, 0]],
  yard: [1.1, ['cement', 0, 0, 0, 0.2], ['cement', 0.06, 0.17, 0.02, 0.35], ['cement', 0.75, 0, 0.05, 1.4], ['wateringcan', -0.5, 0, 0.45, 0.8], ['saw', 0.2, 0.36, 0, 1]],
  wreck: [1.1, ['tyre', 0, 0.08, 0, 0.2, 1, HP], ['tyre', 0.1, 0.24, 0.06, 0.9, 1, HP], ['rim', 0.75, 0.07, 0.2, 0.3, 1, HP], ['propane', -0.65, 0, 0.1, 0]],
  post: [1.4, ['barrier', 0, 0, 0, 0], ['utility', 1.1, 0, -0.1, 0.1], ['searchlight', -0.1, 0.83, 0.1, 0.4]], stores: [1.1, ['carton', 0, 0, 0, 0.2], ['carton', 0.48, 0, 0.08, 0.5], ['carton', 0.18, 0.34, 0.03, 0.9, 0.9], ['cask', -0.72, 0, -0.1, 0]],
  hut: [1.1, ['shelf', -0.4, 0, -0.1, 0.1], ['cask', 0.35, 0, 0, 0], ['lamp', 0.35, 0.92, 0, 0.6], ['basket', -0.1, 0, 0.6, 0.4]], bunk: [1.4, ['bed', 0, 0, 0, 0], ['suitcase', 0.75, 0, 0.4, 1.4], ['lamp', -0.7, 0, 0.6, 0.3]], fire: [1.0, ['firepit', 0, -0.04, 0, 0]], log: [1.9, ['log2', 0, -0.12, 0, 0.3]], stump: [1.0, ['stump1', 0, -0.06, 0, 0.3]], stump2: [1.0, ['stump2', 0, -0.06, 0, 1.3], ['axe', 0.1, 0.62, 0.05, 0.4, 1, 2.7]], pole: [1.7, ['log1', 0, -0.05, 0, 0.4]],
};
const LAY = { camp: ['cook', 'stump2', 'pole'], cabin: ['stump2', 'hut', 'log', 'tools'], mine: ['dig', 'air', 'drums'], tower: ['stores', 'stump'], hulk: ['sea', 'drums', 'buoy'], light: ['sea', 'power', 'buoy'], heli: ['fuel', 'wreck', 'post'], tail: ['sea', 'stores'], dock: ['sea', 'buoy', 'drums'], station: ['power', 'drums', 'fuel', 'post', 'wreck'], mast: ['power', 'post', 'fuel'], farm: ['yard', 'tools', 'wreck', 'table'], igloo: ['fuel', 'cook'], stilts: ['hut', 'log'], oasis: ['hut', 'cook'], ruins: ['dig', 'log'], temple: ['bunk', 'dig'], vents: ['drums'], forge: ['dig'], cave: ['cook'], stones: ['stump'], arch: ['cook'], cairn: ['pole'] };
const TALL = new Set(['buoy', 'utility', 'compressor', 'ladder', 'picnic', 'table', 'cask', 'drumblue', 'drumrust', 'drum', 'generator', 'barrier', 'log2', 'stump1', 'stump2', 'shelf', 'bed', 'cement', 'firepit']);
/** x: the world as this landmark sees it (see Sites.proxy) */
export function dress(x) {
  const p = x.p, r = rng(p.n * 97 + p.k.length * 13 + 5), b = new Build(p.n + 9), used = [], y0 = x.height(p.x, p.z);
  // open, dry, fairly level ground of this size
  const room = (R, from = 0.3, to = 0.86) => { for (let i = 0; i < 70; i++) { const a = r() * 6.283, d = p.r * (from + (to - from) * r()), px = p.x + Math.sin(a) * d, pz = p.z + Math.cos(a) * d, h = x.height(px, pz); if (h < 0.5 || x.depth(px, pz) > 0.02 || x.land.slope(px, pz) > 0.42 || x.ground(px, pz, 1e9) > h + 0.05 || x.land.path(px, pz) > 0.5) continue; if (used.some((u) => Math.hypot(u[0] - px, u[1] - pz) < u[2] + R)) continue; const q = { x: px, z: pz }; x.resolve(q, R, h); if (Math.hypot(q.x - px, q.z - pz) > 0.02) continue; let lo = h, hi = h; for (let k = 0; k < 6; k++) { const e = x.height(px + Math.sin(k) * R, pz + Math.cos(k) * R); lo = Math.min(lo, e); hi = Math.max(hi, e); } if (hi - lo > R * 0.55) continue; used.push([px, pz, R]); return [px, pz, h, Math.atan2(p.x - px, p.z - pz)]; } return null; };
  const more = MORE[p.k], list = typeof more === 'function' ? more(p.n) : more || []; for (const kind of list) { const q = room(kind === 'mil' ? 0.95 : 0.7, 0.25); if (q) x.box({ x: q[0], z: q[1] }, 0, 0, q[2] - 0.02, 0, q[3] + (r() - 0.5) * 0.7, kind); else if (GUN_AT[p.id] && kind === 'mil') x.box(p, p.a, 0, x.height(p.x, p.z), p.r * 0.7, 0, kind); }
  const sets = LAY[p.k] || [], low = x.q.low, n = low ? Math.min(3, sets.length) : sets.length;
  for (let i = 0; i < n; i++) { const S = SETS[sets[(i + (low ? p.n : 0)) % sets.length]], q = room(S[0]); if (!q) continue; const c = Math.cos(q[3]), s = Math.sin(q[3]); for (const [m, lx, ly, lz, a, k, tilt] of S.slice(1)) { const wx = q[0] + lx * c + lz * s, wz = q[1] - lx * s + lz * c, h = x.height(wx, wz); b.real(m, { p: [wx - p.x, h + ly - y0, wz - p.z], r: [tilt || 0, q[3] + a, 0], order: 'YXZ', s: k || 1 }); if (TALL.has(m)) x.colliders.push({ x: wx, z: wz, r: { picnic: 1.1, log2: 0.6, bed: 0.8, stump1: 0.62, stump2: 0.62, firepit: 0.7 }[m] || 0.38, y0: h - 1, y1: h + 1 }); } }
  if (b.p.length) { const m = x.mesh(b.geo()); m.position.set(p.x, y0, p.z); }
}

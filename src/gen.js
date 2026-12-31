// The big world: a baked shape at 4 m, sharpened on demand. Any 36 m tile can be worked out from here, always the same way.
import { bitmap, pixels } from './core.js';
import { clamp, lerp, smooth } from './util.js';
import { HOLD } from './hold.js';
export const CELL = 0.5625, WIN = 512, TC = 64, TILE = 36, TILES = 8; // cell, window in cells, cells in a tile, tile in metres, tiles across
export const OZ = -2700, WHALF = 4096, ZONES = ['jungle', 'forest', 'desert', 'snow', 'swamp', 'volcano', 'grass'];
const M = 2048, IN = 1024, PERM = new Uint8Array(512), GX = new Float32Array(256), GY = new Float32Array(256);
{ let s = 1234567; const r = () => (s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff, p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) PERM[i] = p[i & 255]; for (let i = 0; i < 256; i++) { const a = i / 256 * 6.2832; GX[i] = Math.cos(a); GY[i] = Math.sin(a); } }
/** smooth noise, about -1 to 1 */
export function pn(x, y) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, I = i & 255, J = j & 255, a = PERM[I + PERM[J]], b = PERM[I + 1 + PERM[J]], c = PERM[I + PERM[J + 1]], d = PERM[I + 1 + PERM[J + 1]], s = u * u * u * (u * (u * 6 - 15) + 10), t = v * v * v * (v * (v * 6 - 15) + 10), A = GX[a] * u + GY[a] * v, B = GX[b] * (u - 1) + GY[b] * v, C = GX[c] * u + GY[c] * (v - 1), D = GX[d] * (u - 1) + GY[d] * (v - 1); return 1.5 * (A + (B - A) * s + (C + (D - C) * s - A - (B - A) * s) * t); }
export const key = (i, j) => (i + 512) * 1024 + j + 512;
/** The first island, kept exactly as it was drawn: its own fine grids. */
export class Isle {
  async load() { const [hb, bb, db] = await Promise.all([bitmap('data/height.webp'), bitmap('data/biomes.webp'), bitmap('data/detail.webp')]); const hp = pixels(hb), H = this.H = new Float32Array(IN * IN); for (let i = 0; i < H.length; i++) H[i] = ((hp[i * 4] << 8) | hp[i * 4 + 1]) / 65535 * 90 - 26; this.B = pixels(bb); this.D = pixels(db); }
  height(x, z) { const u = clamp(x / CELL + 511.5, 0, 1022.999), v = clamp(z / CELL + 511.5, 0, 1022.999), i = u | 0, j = v | 0, a = u - i, b = v - j, H = this.H, k = j * IN + i; return lerp(lerp(H[k], H[k + 1], a), lerp(H[k + IN], H[k + IN + 1], a), b); }
  at(x, z) { return clamp(Math.floor(z / CELL + 512), 0, IN - 1) * IN + clamp(Math.floor(x / CELL + 512), 0, IN - 1); }
  slope(x, z) { return Math.hypot(this.height(x + CELL, z) - this.height(x - CELL, z), this.height(x, z + CELL) - this.height(x, z - CELL)) / 2 / CELL; }
  biome(x, z) { const k = this.at(x, z) * 4, B = this.B, s = B[k] / 255, d = B[k + 1] / 255, j = B[k + 2] / 255; return [s, d, j, Math.max(0, 1 - s - d - j)]; }
  fresh(x, z, m = 0) { const k = this.at(x, z); return this.H[k] > 0 && this.D[k * 4 + 1] / 255 > (m > 2 ? 0.25 : m > 0 ? 0.55 : 0.8); }
  path(x, z) { return this.D[this.at(x, z) * 4 + 2] / 255; }
}
const W7 = new Float32Array(7);
export class Gen {
  async load() {
    this.isle = new Isle(); const [lb, za, zb, lk, w] = await Promise.all([bitmap('data/land.webp'), bitmap('data/zonesA.webp'), bitmap('data/zonesB.webp'), bitmap('data/lakes.webp'), fetch(new URL('../data/world.json', import.meta.url)).then((r) => r.json()), this.isle.load()]);
    const p = pixels(lb), H = this.H = new Float32Array(M * M), v = new Int32Array(M * M); for (let j = 0, k = 0; j < M; j++) for (let i = 0; i < M; i++, k++) { const z = p[k * 4] | (p[k * 4 + 1] << 8), r = z & 1 ? -((z + 1) >> 1) : z >> 1; v[k] = r + (i ? v[k - 1] : 0) + (j ? v[k - M] : 0) - (i && j ? v[k - M - 1] : 0); H[k] = v[k] * 0.05 - 30; }
    const A = pixels(za), B = pixels(zb), Z = this.Z = new Uint8Array(512 * 512 * 7); for (let k = 0; k < 512 * 512; k++) { let s = 0; for (let c = 0; c < 3; c++) { s += Z[k * 7 + c] = A[k * 4 + c]; s += Z[k * 7 + 3 + c] = B[k * 4 + c]; } Z[k * 7 + 6] = Math.max(0, 255 - s); }
    let L = new Uint8Array(1024 * 1024); const lp = pixels(lk); for (let k = 0; k < L.length; k++) L[k] = lp[k * 4]; for (let n = 0; n < 3; n++) { const o = L.slice(); for (let j = 1; j < 1023; j++) for (let i = 1; i < 1023; i++) { const k = j * 1024 + i; if (!L[k]) o[k] = L[k - 1] || L[k + 1] || L[k - 1024] || L[k + 1024]; } L = o; } this.L = L;
    w.sites.push({ ...HOLD, y: this.macro(HOLD.x, HOLD.z) }); Object.assign(this, { sites: w.sites, lakes: w.lakes, rivers: w.rivers, trails: w.trails, bridges: w.bridges }); this.seg = new Map(); this.index(); this.marsh();
  }
  // the wetlands' own pools: shallow, one round every group of stilt huts, the rest scattered between the trees
  marsh() {
    const C = 80, M = (this.pools = new Map()), w = new Float32Array(7), all = [], near = (x, z, r) => all.some((q) => Math.hypot(q.x - x, q.z - z) < (q.r + r) * 1.25 + 30), dry = (x, z) => { const i = Math.floor((x + WHALF) / 8), j = Math.floor((z - OZ + WHALF) / 8); return !this.L[j * 1024 + i]; };
    const add = (x, z, r, l, huts) => { const q = { x, z, r, l, huts, e: r * 1.25 + 16 }; all.push(q); for (let j = Math.floor((z - q.e) / C); j <= Math.floor((z + q.e) / C); j++) for (let i = Math.floor((x - q.e) / C); i <= Math.floor((x + q.e) / C); i++) { const k = key(i, j); M.has(k) ? M.get(k).push(q) : M.set(k, [q]); } };
    for (const s of this.sites) if (s.k === 'stilts') add(s.x, s.z, 40, s.y - 0.62, 1);
    for (let j = 0; j * C < WHALF * 2; j++) for (let i = 0; i * C < WHALF * 2; i++) {
      const h = (n) => { const v = Math.sin(i * 127.1 + j * 311.7 + n * 74.7) * 43758.5453; return v - Math.floor(v); }, x = -WHALF + (i + 0.5) * C, z = OZ - WHALF + (j + 0.5) * C; if (Math.hypot(x, z) < 420 || h(0) < 0.18) continue; if (this.zones(x, z, w)[4] < 0.6) continue;
      const r = 15 + h(1) * 17, X = x + (h(2) - 0.5) * 30, Z = z + (h(3) - 0.5) * 30; if (near(X, Z, r)) continue; let lo = 1e9, hi = -1e9, ok = true; for (let k = 0; k < 13 && ok; k++) { const d = k ? r * (k % 2 ? 0.6 : 1.15) : 0, a = k * 1.047, u = X + Math.sin(a) * d, v = Z + Math.cos(a) * d, m = this.macro(u, v); lo = Math.min(lo, m); hi = Math.max(hi, m); if (!dry(u, v) || this.zones(u, v, w)[4] < 0.45) ok = false; }
      if (!ok || hi - lo > 1.7 || lo < 1.2) continue; for (const s of this.sites) if (Math.hypot(s.x - X, s.z - Z) < s.r + r * 1.25 + 14) { ok = false; break; } if (!ok) continue; const S = this.seg; for (let b = -1; b < 2 && ok; b++) for (let a = -1; a < 2; a++) if (S.get(key(Math.floor((X + a * r) / TILE), Math.floor((Z + b * r) / TILE)))?.r.length) { ok = false; break; } if (ok) add(X, Z, r, lo - 0.04);
    }
  }
  pool(x, z) { const L = this.pools?.get(key(Math.floor(x / 80), Math.floor(z / 80))); if (L) for (const q of L) if (Math.hypot(x - q.x, z - q.z) < q.e) return q; return null; }

  // which rivers, trails and clearings touch each tile
  index() {
    const put = (x0, z0, x1, z1, m, k, o) => { for (let j = Math.floor((Math.min(z0, z1) - m) / TILE); j <= Math.floor((Math.max(z0, z1) + m) / TILE); j++) for (let i = Math.floor((Math.min(x0, x1) - m) / TILE); i <= Math.floor((Math.max(x0, x1) + m) / TILE); i++) { const q = key(i, j); let s = this.seg.get(q); if (!s) this.seg.set(q, (s = { r: [], t: [], p: [] })); s[k].push(o); } };
    for (const r of this.rivers) for (let i = 0; i < r.length - 1; i++) { const a = r[i], b = r[i + 1]; put(a[0], a[1], b[0], b[1], 26, 'r', [a[0], a[1], b[0], b[1], a[2], b[2], a[3], b[3]]); }
    for (const t of this.trails) for (let i = 0; i < t.length - 1; i++) { const a = t[i], b = t[i + 1]; put(a[0], a[1], b[0], b[1], 10, 't', [a[0], a[1], b[0], b[1], a[2], b[2]]); }
    for (const s of this.sites) put(s.x, s.z, s.x, s.z, s.r * 1.9 + 4, 'p', s);
  }
  /** the 4 m shape, rounded off */
  macro(x, z) {
    const u = clamp((x + WHALF) / 4 - 0.5, 1, M - 3), v = clamp((z - OZ + WHALF) / 4 - 0.5, 1, M - 3), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, H = this.H, w0 = (1 - a) ** 3 / 6, w1 = (3 * a * a * a - 6 * a * a + 4) / 6, w3 = a * a * a / 6, w2 = 1 - w0 - w1 - w3; let k = (j - 1) * M + i, r = 0; const q0 = H[k - 1] * w0 + H[k] * w1 + H[k + 1] * w2 + H[k + 2] * w3; k += M; const q1 = H[k - 1] * w0 + H[k] * w1 + H[k + 1] * w2 + H[k + 2] * w3; k += M; const q2 = H[k - 1] * w0 + H[k] * w1 + H[k + 1] * w2 + H[k + 2] * w3; k += M; const q3 = H[k - 1] * w0 + H[k] * w1 + H[k + 1] * w2 + H[k + 2] * w3;
    const v0 = (1 - b) ** 3 / 6, v1 = (3 * b * b * b - 6 * b * b + 4) / 6, v3 = b * b * b / 6; r = q0 * v0 + q1 * v1 + q2 * (1 - v0 - v1 - v3) + q3 * v3; return r;
  }
  /** share of each kind of country here (jungle, forest, desert, snow, swamp, volcano, grass) */
  zones(x, z, out = W7) {
    const wx = pn(x * 0.021, z * 0.021) * 26 + pn(x * 0.07 + 9, z * 0.07) * 9, wz = pn(x * 0.021 + 40, z * 0.021 + 7) * 26 + pn(x * 0.07, z * 0.07 + 30) * 9, u = clamp((x + wx + WHALF) / 16 - 0.5, 0, 510.99), v = clamp((z + wz - OZ + WHALF) / 16 - 0.5, 0, 510.99), i = u | 0, j = v | 0, a = u - i, b = v - j, k = (j * 512 + i) * 7, Z = this.Z; let s = 0; for (let c = 0; c < 7; c++) { let q = (Z[k + c] * (1 - a) + Z[k + 7 + c] * a) * (1 - b) + (Z[k + 3584 + c] * (1 - a) + Z[k + 3591 + c] * a) * b; q = q * q; out[c] = q; s += q; } for (let c = 0; c < 7; c++) out[c] /= s || 1; return out;
  }
  zone(x, z) { const w = this.zones(x, z); let b = 0; for (let c = 1; c < 7; c++) if (w[c] > w[b]) b = c; return Math.hypot(x, z) < 280 ? 'island' : ZONES[b]; }
  lake(x, z) { const i = Math.floor((x + WHALF) / 8), j = Math.floor((z - OZ + WHALF) / 8); if (i < 0 || j < 0 || i > 1023 || j > 1023) return -99; const l = this.L[j * 1024 + i]; if (l) return this.lakes[l - 1][2]; const p = this.pool(x, z); return p && Math.hypot(x - p.x, z - p.z) < p.r * 1.25 + 2.5 ? p.l : -99; }
  /** Everything about one spot. o receives h, wl (water level), path, wet, fx, fz (flow), bare. S: features of the tile. */
  spot(x, z, S, o) {
    o.path = 0; o.wet = 0; o.wl = -99; o.fx = o.fz = 0; o.bare = 0; const R = Math.hypot(x, z), is = R < 282 ? smooth(282, 236, R) : 0; let h = 0, w = null;
    if (is < 1) {
      const m = this.macro(x, z), mx = this.macro(x + 3, z), mz = this.macro(x, z + 3), sl = Math.hypot(mx - m, mz - m) / 3; w = this.zones(x, z, o.w); let calm = smooth(0.4, 3.4, Math.abs(m - 0.2)); h = m;
      // rivers and lakes first: the ground gives way to them
      let rd = 1e9, rl = 0, rw = 0, rx = 0, rz = 0; if (S) for (const r of S.r) { const ax = r[2] - r[0], az = r[3] - r[1], L2 = ax * ax + az * az || 1, t = clamp(((x - r[0]) * ax + (z - r[1]) * az) / L2), dx = x - r[0] - ax * t, dz = z - r[1] - az * t, d = Math.sqrt(dx * dx + dz * dz), hw = (r[6] + (r[7] - r[6]) * t) / 2; if (d - hw < rd) { rd = d - hw; rw = hw; rl = r[4] + (r[5] - r[4]) * t; const l = Math.sqrt(L2), g = clamp(0.3 + (r[4] - r[5]) / l * 9, 0.3, 1.5); rx = ax / l * g; rz = az / l * g; } }
      const lk = this.lake(x, z), inLake = lk > -90 && m < lk + 2.5; if (inLake) calm *= smooth(0, 2.5, Math.abs(m - lk)); if (rd < 14) calm *= smooth(1, 14, rd);
      // detail that suits the country and the steepness
      const steep = smooth(0.55, 1.15, sl), dn = w[2], sn = w[3], sw = w[4], vo = w[5], n1 = pn(x * 0.071, z * 0.071), n2 = pn(x * 0.19 + 5, z * 0.19 + 11), n3 = pn(x * 0.47 + 3, z * 0.47 + 17);
      let d = n1 * 0.62 + n2 * 0.24 + n3 * 0.09; d *= 1 - dn * 0.62 - sn * 0.35; if (sw > 0.02) d += sw * (n2 * 0.5 + pn(x * 0.13, z * 0.13 + 50) * 0.75 - 0.1); if (vo > 0.02) d += vo * (Math.abs(n1) * 1.3 - 0.4 + n2 * 0.5 + Math.abs(n3) * 0.35); if (dn > 0.02) d += dn * Math.sin((x * 0.8 + z * 0.55 + n1 * 3) * 1.1) * 0.05;
      if (steep > 0.01) { const rg = 1 - Math.abs(pn(x * 0.11 + n2 * 0.6, z * 0.11 + n1 * 0.6)) * 2, st = h / 3.4 + n1 * 0.8, f = st - Math.floor(st); d += steep * ((rg - 0.3) * 1.9 + (smooth(0.5, 1, f) - f) * 2.4 + n3 * 0.35); }
      h += d * calm; if (h < 0 && m > 0.9 && sw < 0.3) h = 0.35; if (m < -0.6) h = m + (n1 * 0.6 + n2 * 0.25) * smooth(-0.6, -3, m); if (inLake && m > lk) h = Math.max(h, lk + 0.12 + (m - lk) * 0.4);
      const po = this.pool(x, z); if (po) { const q = Math.hypot(x - po.x, z - po.z), e = 1 - smooth(po.r * 0.7, po.r * 1.02, q + n1 * po.r * 0.34 + n2 * 2.4), hum = smooth(-0.34, 0.06, pn(x * 0.052 + 3, z * 0.052 + 8) + pn(x * 0.17, z * 0.17 + 60) * 0.25 + (po.huts ? 0.7 : 0.25) * smooth(po.r * 0.75, po.r * 0.35, q)); if (e > 0 && inLake) h = lerp(h, lk - lerp(-0.2, 0.62 + n1 * 0.25, hum) + n3 * 0.05, e); const rim = smooth(po.r * 0.98, po.r * 1.18, q), up = po.l + lerp(-0.9, 0.13, rim) + n3 * 0.03 - h; if (rim > 0 && up > 0) h += up * (1 - smooth(po.r * 1.25 + 3, po.e, q)); }
      if (inLake) { o.wl = lk; o.wet = Math.max(1 - smooth(lk - 0.05, lk + 0.3 + n2 * 0.15, h), 0.42 * (1 - smooth(lk + 0.3, lk + 2.2, h))); }
      if (rd < 24) { const dep = 0.35 + rw * 0.16, bed = rl - dep * (1 - smooth(-rw, 0.2, rd)) - 0.05; if (rd < 0) h = Math.min(inLake ? h : 1e9, bed); else if (!inLake || m > lk) { const t = smooth(0, h > rl ? 9 + (h - rl) * 0.9 : 7, rd); h = lerp(rl + 0.12 + rd * 0.1, h, t); } if (rd < 5 && !(inLake && m < lk)) { o.wl = Math.max(rl, 0.02); o.fx = rx; o.fz = rz; } o.wet = Math.max(o.wet, 1 - smooth(0.1, 1.7 + n2 * 1.3, rd), 0.42 * (1 - smooth(2, 9, rd))); }
      if (S) {
        for (const p of S.p) { const q = Math.hypot(x - p.x, z - p.z); if (q > p.r * 1.9 + 4 || p.k === 'dock') continue; if (p.k === 'hulk') { o.bare = Math.max(o.bare, 1 - smooth(p.r * 0.9, p.r * 1.25, q)); continue; } const t = smooth(p.r * 0.78, p.r * 1.8 + 3, q); h = lerp(Math.max(p.y, p.k === 'stilts' ? -9 : 0.9), h, p.k === 'stilts' ? 1 : t); o.bare = Math.max(o.bare, (1 - smooth(p.r * 0.35, p.r * 0.75, q + n2 * 2)) * (/temple|stones|cairn|arch|oasis|hulk|tail/.test(p.k) ? 0.35 : 1)); }
        let td = 1e9, ty = 0; for (const t of S.t) { const ax = t[2] - t[0], az = t[3] - t[1], k = clamp(((x - t[0]) * ax + (z - t[1]) * az) / (ax * ax + az * az || 1)), q = Math.hypot(x - t[0] - ax * k, z - t[1] - az * k); if (q < td) { td = q; ty = t[4] + (t[5] - t[4]) * k; } }
        if (td < 9) { const off = smooth(0.8, 3.2, rd) * (inLake ? smooth(lk + 0.1, lk + 0.6, ty) : 1) * (po?.huts ? smooth(14, 23, Math.hypot(x - po.x, z - po.z)) : 1); h = lerp(h, ty + n3 * 0.05, (1 - smooth(1.3, 7.5, td)) * off); o.path = (1 - smooth(0.7, 1.9, td + n2 * 0.5 + n3 * 0.4)) * off; }
      }
      // sheltered sea floor grows grass
      if (h < -0.6 && w[3] < 0.3) o.wet = smooth(0.1, 0.5, pn(x * 0.03 + 3, z * 0.03)) * smooth(-9, -4, h);
    }
    if (is > 0) { const I = this.isle, k = I.at(x, z), ih = I.H[k]; let v = ih; if (z < -140 && Math.abs(x + 30) < 95) v = Math.max(v, this.macro(x, z)); h = is < 1 ? lerp(h, v, is) : v; const D = I.D, g = D[k * 4 + 1] / 255; o.path = Math.max(o.path * (1 - is), D[k * 4 + 2] / 255); o.wet = lerp(o.wet, g, is); o.isle = k; o.is = is; } else o.is = 0;
    o.h = h; return o;
  }
  /** one height, anywhere in the world */
  height(x, z) { const S = this.seg.get(key(Math.floor(x / TILE), Math.floor(z / TILE))); this.tmp ||= { w: new Float32Array(7) }; return this.spot(x, z, S, this.tmp).h; }
}

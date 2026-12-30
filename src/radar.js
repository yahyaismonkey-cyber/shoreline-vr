// The live map in the corner: painted from the very ground, water, tree crowns and walls that are loaded around you.
import { clamp, damp } from './util.js';
import { CELL, WIN, TC, TILES } from './gen.js';
import { sunset, type } from './icons.js';
import { GLYPH, glyph } from './map.js';
const $ = (id) => document.getElementById(id), S = WIN * CELL;
//            rock          sand            jungle        grass          litter         snow            ash           mud
const TONE = [[112, 108, 102], [190, 170, 126], [70, 90, 56], [112, 122, 70], [104, 98, 68], [214, 220, 226], [74, 68, 66], [92, 86, 64]];
export class Radar {
  constructor(app) { this.app = app; this.cv = $('radarCv'); this.c = this.cv.getContext('2d'); this.pic = Object.assign(document.createElement('canvas'), { width: WIN, height: WIN }); this.p = this.pic.getContext('2d'); this.im = this.p.createImageData(TC, TC); this.age = new Map(); this.turn = 0; this.z = 1.55; this.n = 0; }
  // one tile of ground, 36 metres square
  tile(ci, cj) {
    const L = this.app.world.land, D = this.im.data, { H, B, Z, W, C, nm } = L, P = L.D, x0 = (ci * TC) & (WIN - 1), z0 = (cj * TC) & (WIN - 1);
    for (let j = 0; j < TC; j++) for (let i = 0; i < TC; i++) {
      const w = ((z0 + j) & 511) * WIN + ((x0 + i) & 511), k = w * 4, o = (j * TC + i) * 4, h = H[w], lv = h < 0 ? 0 : W[w]; let r, g, b;
      if (lv > h) { const d = lv - h, t = clamp(d / (h < 0 ? 7 : 3.5)), e = d < 0.14 && h > -0.6 ? 0.55 : 0; r = 104 - t * 62; g = 158 - t * 74; b = 166 - t * 58; r += (225 - r) * e; g += (232 - g) * e; b += (228 - b) * e; }
      else {
        const s = B[k], a = B[k + 1], ju = B[k + 2], li = B[k + 3], sn = Z[k], as = Z[k + 2], mu = Z[k + 3], gr = Math.max(0, 255 - s - a - ju - li - sn - as - mu), T = [s, a, ju, gr, li, sn, as, mu]; r = g = b = 0; for (let q = 0; q < 8; q++) { const f = T[q]; if (f) { r += TONE[q][0] * f; g += TONE[q][1] * f; b += TONE[q][2] * f; } } r /= 255; g /= 255; b /= 255; const red = Z[k + 1] / 255; if (red) { r += 6 * red; g -= 34 * red; b -= 48 * red; }
        const pa = clamp((P[k + 2] / 255 - 0.3) * 2.4); r += (216 - r) * pa * 0.7; g += (202 - g) * pa * 0.7; b += (170 - b) * pa * 0.7; const l = clamp(0.5 + (nm[k] - 128) / 127 * -0.62 + (nm[k + 2] - 128) / 127 * -0.62 + (nm[k + 1] - 200) / 127 * 0.5, 0.35, 1.25); let f = 0.55 + l * 0.52;
        const c = C[k + 2]; if (c > 24) { const sh = c - C[(((z0 + j + 1) & 511) * WIN + ((x0 + i + 1) & 511)) * 4 + 2], m = clamp((C[k] - 40) / 110) * 0.86, cold = sn / 255; r += (52 + cold * 60 - r) * m; g += (74 + cold * 48 - g) * m; b += (44 + cold * 74 - b) * m; f = f * (1 - m) + m * clamp(0.92 + sh * -0.022, 0.55, 1.5); } r *= f; g *= f; b *= f;
      }
      D[o] = r; D[o + 1] = g; D[o + 2] = b; D[o + 3] = 255;
    }
    this.p.putImageData(this.im, x0, z0);
  }
  // paint whatever has changed, a little at a time, nearest first
  keep(x, z) {
    const L = this.app.world.land, T = TC * CELL, ci = Math.floor(x / T), cj = Math.floor(z / T); let best = null, bs = 1e9; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const a = ci + i, b = cj + j; if (!L.has(a, b)) continue; const slot = ((b % TILES + TILES) % TILES) * TILES + (a % TILES + TILES) % TILES, q = this.age.get(slot), old = !q || q.k !== a + ',' + b ? 1e6 : this.n - q.n, s = Math.max(Math.abs(i), Math.abs(j)) * 60 - Math.min(old, 1e6); if (old > 400 && s < bs) { bs = s; best = [a, b, slot]; } }
    if (best) { this.tile(best[0], best[1]); this.age.set(best[2], { k: best[0] + ',' + best[1], n: this.n }); } return !!best;
  }
  draw(dt) {
    this.n++; const A = this.app, P = A.player, G = A.play, M = A.map, x = P.pos.x, z = P.pos.z, cv = this.cv, c = this.c, r = Math.min(devicePixelRatio || 1, 2); this.keep(x, z); if (this.n < 90) { this.keep(x, z); this.keep(x, z); } if (this.n % 2 && this.n > 4) return;
    const w = cv.clientWidth, h = cv.clientHeight; if (!w) return; if (cv.width !== Math.round(w * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); } this.z = damp(this.z, (P.flying || G.ride.on ? 0.95 : A.running ? 1.35 : 1.62) * w / 236, 2, dt * 2);
    const k = this.z * r, ox = cv.width / 2, oy = cv.height * 0.6, ya = P.yaw, cs = Math.cos(ya), sn = Math.sin(ya), at = (X, Z) => { const a = (X - x) * k, b = (Z - z) * k; return [ox + a * cs - b * sn, oy + a * sn + b * cs]; };
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#1b2023'; c.fillRect(0, 0, cv.width, cv.height); c.setTransform(k * cs, k * sn, -k * sn, k * cs, ox, oy); c.translate(-x, -z); const pt = c.createPattern(this.pic, 'repeat'), mt = new DOMMatrix([CELL, 0, 0, CELL, 0, 0]); pt.setTransform(mt); c.fillStyle = pt; const R = Math.hypot(w, h) / this.z * 0.62 + 6; c.fillRect(x - R, z - R, R * 2, R * 2);
    // walls you can bump into
    c.lineCap = 'round'; const g = A.world.grid, B = A.world.built.grid, seen = new Set(); for (const [grid, s] of [[g, 8], [B, 4]]) { const n = Math.ceil(R / s); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const L = grid.get(A.world.cellKey(Math.floor(x / s) + i, Math.floor(z / s) + j)); if (L) for (const q of L) if (q.x2 !== undefined && !q.off && !seen.has(q)) seen.add(q); } } if (seen.size) { for (const [col, add] of [['rgba(18,18,20,.55)', 1.1], ['#e9e2d4', 0]]) { c.strokeStyle = col; for (const q of seen) { if ((q.y1 ?? 1e9) < P.y - 1 || (q.y0 ?? -1e9) > P.y + 7) continue; c.lineWidth = clamp(q.r * 2, 0.45, 1) + add; c.beginPath(); c.moveTo(q.x, q.z); c.lineTo(q.x2, q.z2); c.stroke(); } } }
    c.setTransform(1, 0, 0, 1, 0, 0);
    // what you know about. pin: keep it on the edge when it is further off
    const m = 13 * r, put = (X, Z, f, pin) => { let [a, b] = at(X, Z), out = a < m || b < m || a > cv.width - m || b > cv.height - m; if (out && !pin) return; if (out) { const dx = a - ox, dy = b - oy, t = Math.min(dx > 0 ? (cv.width - m - ox) / dx : dx < 0 ? (m - ox) / dx : 1e9, dy > 0 ? (cv.height - m - oy) / dy : dy < 0 ? (m - oy) / dy : 1e9); a = ox + dx * t; b = oy + dy * t; } c.save(); c.translate(a, b); c.scale(r, r); f(out); c.restore(); }, disc = (R, col, gl, ink = '#fff', s = 0.62) => { c.beginPath(); c.arc(0, 0, R + 1.5, 0, 7); c.fillStyle = 'rgba(10,11,13,.75)'; c.fill(); c.beginPath(); c.arc(0, 0, R, 0, 7); c.fillStyle = col; c.fill(); if (gl) { c.scale(s, s); c.fillStyle = ink; glyph(c, gl); } };
    for (const p of M.all) if (M.found.has(p.id) && (p.isle ? p.id === 'camp' || p.id === 'hut' : 1)) put(p.x, p.z, () => disc(7.5, '#fff', p.isle ? (p.id === 'camp' ? 'fire' : 'home') : GLYPH[p.k], '#15171a')); const goals = G.kit.goals();
    for (const b of A.world.bases.list) if ([...b.parts.values()].some((q) => q.type === 'foundation')) put(b.x, b.z, () => disc(8, '#ff8a54', 'home', '#1b0906'), Math.hypot(b.x - x, b.z - z) < 400); if (G.ride.r && !G.ride.on) put(G.ride.r.x, G.ride.r.z, () => disc(7, '#8a5a34', 'ship')); if (G.pack) put(G.pack.x, G.pack.z, () => disc(7, '#ff5348', null), true); if (M.way) put(M.way.x, M.way.z, () => { c.fillStyle = 'rgba(10,11,13,.75)'; c.beginPath(); c.arc(0, 0, 7.5, 0, 7); c.fill(); c.fillStyle = '#fff'; c.fillRect(-3, -5, 1.6, 10); c.beginPath(); c.moveTo(-1.4, -5); c.lineTo(5, -2.2); c.lineTo(-1.4, 0.6); c.fill(); }, true);
    for (const id of goals) { const p = M.by[id]; if (p) put(p.x, p.z, () => { c.rotate(Math.PI / 4); c.fillStyle = 'rgba(10,11,13,.8)'; c.fillRect(-7.5, -7.5, 15, 15); c.fillStyle = sunset(c, -6, 0, 6, 6); c.fillRect(-5.5, -5.5, 11, 11); }, true); }
    for (const b of A.world.bears.list) if (b.st === 'charge' || b.st === 'stalk') put(b.x, b.z, () => { const t = (performance.now() / 700) % 1; c.beginPath(); c.arc(0, 0, 5 + t * 9, 0, 7); c.strokeStyle = `rgba(255,83,72,${1 - t})`; c.lineWidth = 2; c.stroke(); disc(4.5, '#ff5348'); }, true); const pet = A.world.bears.pet; if (pet) put(pet.x, pet.z, () => disc(4, '#7fd4ff')); if (A.net?.on) for (const o of A.net.all) put(o.x, o.z, () => disc(5, o.col), true);
    // north, and you
    { const a = -ya - Math.PI / 2 + 2 * ya, dx = Math.cos(a), dy = Math.sin(a), e = 11 * r, t = Math.min(dx > 0 ? (cv.width - e - ox) / dx : dx < 0 ? (e - ox) / dx : 1e9, dy > 0 ? (cv.height - e - oy) / dy : dy < 0 ? (e - oy) / dy : 1e9); c.save(); c.translate(ox + dx * t, oy + dy * t); c.scale(r, r); c.font = type(800, 13); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 3.5; c.lineJoin = 'round'; c.strokeStyle = 'rgba(10,11,13,.8)'; c.strokeText('N', 0, 0.5); c.fillStyle = '#fff'; c.fillText('N', 0, 0.5); c.restore(); }
    c.save(); c.translate(ox, oy); c.scale(r, r); const f = c.createLinearGradient(0, 0, 0, -44); f.addColorStop(0, 'rgba(255,255,255,.34)'); f.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = f; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 46, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); c.fill(); c.beginPath(); c.moveTo(0, -9); c.lineTo(6.5, 7); c.lineTo(0, 3.4); c.lineTo(-6.5, 7); c.closePath(); c.lineJoin = 'round'; c.lineWidth = 3.5; c.strokeStyle = 'rgba(10,11,13,.85)'; c.stroke(); c.fillStyle = '#fff'; c.fill(); c.restore();
  }
}

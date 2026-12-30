// Getting ill, and getting better. Each illness has a cause you can avoid, three stages you can feel, and its own cure.
import { clamp, damp } from './util.js';
export const ILLS = {
  gut: { name: ['Queasy', 'Food poisoning', 'Food poisoning'], help: 'Tonic settles it, or let it pass. Keep drinking', up: 1 / 50, down: 1 / 190, peak: 0.75 },
  wound: { name: ['Sore wound', 'Infected wound', 'Blood poisoning'], help: 'A leaf poultice early on. Later, only antibiotics', up: 1 / 420, peak: 1 },
  chill: { name: ['Sniffles', 'Chill', 'Fever'], help: 'Get warm and dry. Tonic or bark tea', up: 1 / 170, down: 1 / 150, peak: 0.9 },
  marsh: { name: ['Shivers', 'Swamp fever', 'Swamp fever'], help: 'Bark tea or antibiotics', up: 1 / 260, down: 1 / 900, peak: 1 },
};
export const stage = (k) => (k > 0.67 ? 2 : k > 0.33 ? 1 : 0);
export class Ills {
  constructor() { this.on = {}; this.clear(); }
  clear() { this.l = {}; this.t = { soak: 0, bite: 0, open: 0, heave: 40, cough: 20 }; this.fx = { weak: 0, sway: 0, hot: 0, heal: 1 }; }
  get any() { return Object.keys(this.l).length > 0; }
  get worst() { return Math.max(0, ...Object.values(this.l).map((q) => q.k)); }
  catch(id, k = 0.12) { const q = this.l[id]; if (q) { q.rise = 1; q.k = Math.min(1, q.k + k * 0.5); return false; } this.l[id] = { k, rise: 1 }; this.on.catch?.(id); return true; }
  /** what a medicine does: true if it did something. weak ones can’t turn a bad case */
  cure(ids, weak) { let any = false; for (const id of ids) { const q = this.l[id]; if (!q) continue; if (weak && q.k > 0.67) { q.k -= 0.1; continue; } q.rise = 0; q.cured = 1; q.k = Math.min(q.k, 0.6); any = true; } return any; }
  /** e: how things are (see Kit.tick). bleed: seconds left on an open wound. Returns health lost each second */
  tick(dt, e, v, bleed, luck) {
    const b = e.biome, T = this.t, L = this.l, hard = luck.need;
    // causes: staying wet and cold; an open bite left to itself; swamp and jungle flies after dark
    T.soak = clamp(T.soak + (v.wet > 45 && v.warm < 46 ? dt : v.warm < 24 ? dt * 0.8 : -dt * 1.5), 0, 200); if (T.soak > 75 / hard && !L.chill) { this.catch('chill'); T.soak = 0; }
    if (bleed > 0) { T.open += dt * (b[7] + b[2] * 0.6 + b[6] * 0.4 + (e.swim ? 1.5 : 0) + 0.55); if (T.open > 17 / hard && !L.wound) { this.catch('wound'); T.open = 0; } } else T.open = Math.max(0, T.open - dt * 0.4);
    const flies = (b[7] * 1.2 + b[2] * 0.35) * (0.3 + e.night) * (e.fire || e.torch || e.mask || !e.out || e.swim ? 0 : 1); T.bite += flies * dt; if (T.bite > 150 / hard) { T.bite = 0; if (!L.marsh && e.rnd() < 0.7) this.catch('marsh'); }
    // course
    let hp = 0; const fx = { weak: 0, sway: 0, hot: 0, heal: 1 };
    for (const id in L) {
      const q = L[id], I = ILLS[id]; let r = 0; if (q.cured) r = -1 / 55; else if (id === 'chill') r = v.warm > 58 && v.wet < 20 ? -I.down * (e.fire ? 2.4 : 1) : I.up * (v.warm < 40 ? 1.4 : 0.5); else if (q.rise) r = I.up * hard; else r = -(I.down || 0);
      q.k += r * dt; if (q.rise && q.k >= I.peak) { q.k = I.peak; if (I.down) q.rise = 0; } if (q.k <= 0) { delete L[id]; this.on.well?.(id); continue; } const s = stage(q.k); if (s > (q.s ?? 0) && !q.cured) this.on.worse?.(id, s); q.s = s; const k = q.k * (q.cured ? 0.5 : 1);
      if (id === 'gut') { fx.weak += k * 0.45; fx.sway += k * 0.5; if (s) { fx.heal = 0; T.heave -= dt; if (T.heave < 0) { T.heave = 38 + e.rnd() * 30; v.food = Math.max(0, v.food - 9); v.water = Math.max(0, v.water - 12); this.on.heave?.(); } } }
      if (id === 'wound') { fx.weak += k * 0.4; if (s) { fx.hot += (k - 0.3) * 0.9; fx.heal = 0; } if (s === 2) { hp += 0.42; fx.sway += 0.5; } }
      if (id === 'chill') { fx.weak += k * 0.55; T.cough -= dt; if (T.cough < 0) { T.cough = 34 - k * 20 + e.rnd() * 14; this.on.cough?.(s); } if (s === 2) { fx.hot += 0.6; fx.heal = 0; if (e.hp > 25) hp += 0.12; } }
      if (id === 'marsh') { const w = 0.5 + 0.5 * Math.sin(e.t * 0.09); fx.weak += k * 0.5 * (0.5 + w); fx.sway += k * w * 1.1; fx.hot += k * w; if (s) { fx.heal = 0; v.water = Math.max(0, v.water - dt * 0.05 * k); if (s === 2 && e.hp > 12) hp += 0.2 * w; } }
    }
    for (const k in fx) this.fx[k] = k === 'heal' ? fx[k] : damp(this.fx[k], Math.min(1, fx[k]), 1.5, dt); return hp;
  }
  /** a night’s rest */
  sleep() { for (const id in this.l) { const q = this.l[id]; if (id === 'gut' || id === 'chill' || q.cured) delete this.l[id]; else if (id === 'marsh') q.k = Math.max(0.1, q.k - 0.25); else q.k = Math.min(0.72, q.k + 0.25); } this.t.soak = this.t.open = this.t.bite = 0; }
  list() { return Object.entries(this.l).map(([id, q]) => ({ id, name: ILLS[id].name[stage(q.k)], help: q.cured ? 'On the mend' : ILLS[id].help, s: stage(q.k), k: q.k, cured: !!q.cured })).sort((a, b) => b.k - a.k); }
  save() { return Object.fromEntries(Object.entries(this.l).map(([id, q]) => [id, [Math.round(q.k * 1000) / 1000, q.rise ? 1 : 0, q.cured ? 1 : 0]])); }
  restore(d) { this.clear(); for (const id in d || {}) if (ILLS[id] && Array.isArray(d[id]) && d[id][0] > 0) this.l[id] = { k: Math.min(1, +d[id][0]), rise: d[id][1], cured: d[id][2] }; }
}

// Smart detail: watches how long each picture takes and trades detail for smoothness, one small step at a time.
// It always goes for a steady 60 pictures a second on a screen and the headset's own rate in VR, then adds detail back whenever there is time to spare.
import { clamp } from './util.js';
//                     best .......................... lightest
const FLAT = { scale: [1, 0.9, 0.82, 0.74, 0.67, 0.6, 0.54, 0.48], trees: [1, 1, 0.94, 0.87, 0.78, 0.69, 0.6, 0.5], plants: [1, 1, 0.95, 0.88, 0.8, 0.7, 0.6, 0.45], grass: [1, 0.95, 0.85, 0.74, 0.62, 0.5, 0.4, 0.28], shadow: [2, 2, 2, 2, 3, 3, 4, 5], reach: [1, 1, 1, 0.9, 0.85, 0.75, 0.7, 0.65], vol: [1, 1, 1, 1, 1, 0, 0, 0], ao: [1, 1, 1, 1, 1, 1, 0, 0], woods: [1, 1, 1, 0.9, 0.8, 0.65, 0.5, 0.4], mirror: [1, 1, 1, 1, 1, 1, 0, 0], sea: [1, 1, 1, 1, 1, 1, 1, 0], floor: [1, 1, 1, 0.9, 0.7, 0.5, 0.3, 0], rich: [1, 1, 1, 1, 1, 1, 0, 0], out: [2, 2, 2, 2, 1.75, 1.5, 1.5, 1.25] };
const HEAD = { trees: [1.45, 1.2, 1, 0.86, 0.74, 0.62], plants: [1.4, 1.2, 1, 0.82, 0.66, 0.5], grass: [1.5, 1.2, 1, 0.75, 0.5, 0.3], floor: [1, 1, 1, 0.6, 0.3, 0], rich: [1, 1, 1, 1, 0, 0], shadow: [3, 4, 4, 6, 8, 12], fov: [0.6, 0.8, 1, 1, 1, 1] };
export class Smart {
  constructor(o) { Object.assign(this, o); this.on = this.prefs.smart !== false; this.xr = false; this.step = this.on ? clamp(this.prefs.step ?? 1, 0, 7) : 0; this.xs = 2; this.t = []; this.fps = 60; this.good = 0; this.wait = 5; this.up = 1e9; this.rest = 1; this.scale = 1; this.out = 2; this.every = 2; this.apply(); }
  get table() { return this.xr ? HEAD : FLAT; }
  get at() { return this.xr ? this.xs : this.step; }
  get last() { return this.table.trees.length - 1; }
  /** how much of the full picture is on screen, out of 100 */
  get level() { return Math.round(100 - this.at / this.last * 62); }
  apply() {
    const T = this.table, i = this.at, g = (k, d) => T[k]?.[i] ?? d, w = this.world, P = this.post; w.flora.far = g('trees', 1); w.flora.low = g('plants', 1); w.flora.cellAt = [NaN, NaN]; w.grass.part(g('grass', 1)); w.strew?.part(g('floor', 1)); w.land.u.uRich.value = g('rich', 1); this.every = g('shadow', 2);
    if (this.xr) { this.renderer.xr.setFoveation?.(g('fov', 1)); return; } w.span(Math.round(this.Q.shadow * g('reach', 1))); if (!this.Q.low) { P.use.vol = !!g('vol', 1); P.use.ao = !!g('ao', 1); P.use.rays = i < 6; P.use.water = !!g('sea', 1); w.water.ssr.value = g('mirror', 1); w.far_?.part(g('woods', 1)); } const s = g('scale', 1), o = g('out', 2); if (s !== this.scale || o !== this.out) { this.scale = s; this.out = o; this.resize?.(); }
  }
  headset(on) { this.xr = on; this.t.length = 0; this.good = 0; this.up = 1e9; this.wait = 5; this.rest = 2; if (!on) this.renderer.xr.setFoveation?.(1); this.apply(); }
  toggle(v) { this.on = this.prefs.smart = v; if (!v) { this.step = 0; this.apply(); } this.t.length = 0; }
  move(d) { const n = clamp(this.at + d, 0, this.last); if (n === this.at) return false; if (this.xr) this.xs = n; else this.prefs.step = this.step = n; this.t.length = 0; this.rest = 0.8; this.apply(); this.save?.(); return true; }
  /** ms: time since the last picture */
  tick(ms) {
    if (ms > 250) { this.t.length = 0; return; } if (this.rest > 0) { this.rest -= ms / 1000; return; } const t = this.t; t.push(ms); this.up += ms / 1000; if (t.length < 45) return;
    // the middle value, so one hiccup while the land loads doesn't count
    const s = [...t].sort((a, b) => a - b), mid = s[22], slow = s[36]; t.splice(0, 15); this.fps = Math.round(1000 / mid); if (!this.on) return; const goal = 1000 / (this.xr ? this.renderer.xr.getSession?.()?.frameRate || 72 : 60);
    if (mid > goal * 1.22 || slow > goal * 1.75) { this.good = 0; if (this.up < 9) this.wait = Math.min(120, this.wait * 2.2); this.up = 1e9; this.move(mid > goal * 1.9 ? 2 : 1); }
    else if (mid < goal * 1.07 && slow < goal * 1.25) { this.good += 15 * mid / 1000; if (this.good > this.wait) { this.good = 0; if (this.move(-1)) this.up = 0; } } else this.good = 0;
  }
}

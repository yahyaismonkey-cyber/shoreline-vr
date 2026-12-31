// Your own two hands, in the headset: hold loose things and throw them, climb, swim, pull a grenade off your chest, draw what hangs on your back, eat, and whistle for your horse.
import { pad } from './pad.js';
import * as THREE from 'three';
import { clamp, damp } from './util.js';
import { WEAPON, TOOL, kindOf, nameOf } from './items.js';
import { GUN } from './guns.js';
import { nadeOf } from './loose.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), a1 = V(), a2 = V(), q1 = Q();
// places on your body, from the eyes: right, up, back. the last number is how near a hand has to be
const SPOT = { mouth: [0, -0.1, -0.1, 0.15], chest: [0, -0.4, -0.1, 0.17], back: [0.2, -0.06, 0.13, 0.2], hip: [0.22, -0.74, 0.07, 0.21] };
const PALM = V(0, -0.01, -0.035), LONG = (id) => GUN[id]?.two;

export class Reach {
  constructor(vr) { this.vr = vr; this.stroke = V(); this.body = V(); this.hang = null; this.pin = null; }
  get g() { return this.vr.play; }
  palm(h, out = V()) { h.grip.updateWorldMatrix(true, false); return out.copy(PALM).applyMatrix4(h.grip.matrixWorld); }
  /** where a hand is, seen from your eyes and the way your chest points */
  from(p, yaw) { const e = this.vr.head(a1), x = p.x - e.x, z = p.z - e.z, s = Math.sin(yaw), c = Math.cos(yaw); return a2.set(x * c - z * s, p.y - e.y, x * s + z * c); }
  at(k, p, yaw, side = 1) { const S = SPOT[k], o = this.from(p, yaw); return Math.hypot(o.x - S[0] * side, o.y - S[1], o.z - S[2]) < S[3]; }
  /** how fast a hand has been going: the best of its last few frames, as a throw lets go a moment too late */
  track(h, dt) {
    const p = this.palm(h), q = h.grip.getWorldQuaternion(Q()), T = (h.track ||= []); if (T.length && T[T.length - 1].p.distanceTo(p) > 0.6) T.length = 0; T.push({ p, q, dt }); if (T.length > 7) T.shift(); h.v = V(); h.w = V();
    for (let i = 2; i < T.length; i++) { const v = T[i].p.clone().sub(T[i - 2].p).divideScalar(Math.max(0.008, T[i].dt + T[i - 1].dt)); if (v.lengthSq() > h.v.lengthSq()) h.v.copy(v); }
    if (T.length > 2) { const a = T[T.length - 3], b = T[T.length - 1], d = b.q.clone().multiply(a.q.clone().invert()); if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w); const s = Math.sqrt(Math.max(1e-6, 1 - d.w * d.w)); h.w.set(d.x / s, d.y / s, d.z / s).multiplyScalar(2 * Math.acos(clamp(d.w)) / Math.max(0.008, a.dt + b.dt)).clampLength(0, 18); }
    return p;
  }
  // ---- each frame, before your legs and your tools ----
  update(dt, L, R, yaw) {
    const g = this.g, vr = this.vr, off = vr.bookOn || g.dead; this.busy = 0; const chest = vr.chest !== undefined ? vr.chest + vr.rig.rotation.y : yaw; this.yaw = chest; if (off) { for (const h of [L, R]) if (h?.hold) this.drop(h, true); this.hang = null; for (const h of [L, R]) if (h) h.sq0 = true; return; }
    for (const h of [L, R]) {
      if (!h) continue; const p = this.track(h, dt), B = pad(h.src)?.buttons, sq = !!B?.[1]?.pressed, tr = !!B?.[0]?.pressed; if (h.hold && h.hold.b && g.loose.p.held !== h.hold.b) h.hold = null;
      if (h.hold) { if (!h.hold.stay && !(h.hold.by ? tr : sq)) this.drop(h); else this.keep(h, p, dt, tr && !h.tr0); }
      else if (sq && !h.sq0) { if (!h.cup?.on) this.take(h, p, L, R); } else if (!sq) this.feel(h, p, dt, L);
      if (h.hold) this.busy |= h.side < 0 ? 1 : 2; h.sq0 = sq; h.tr0 = tr;
    }
    this.pull(dt); this.swim(dt, L, R);
  }
  /** a little tick in the hand where there is something to get */
  feel(h, p, dt, L) { const g = this.g; let k = '', real = this.vr.handy.on, o = this.vr.hand(-h.side); if (h.side > 0) k = this.at('back', p, this.yaw) && (this.next(this.long()) || g.kind === 'bow') ? 'back' : this.at('hip', p, this.yaw) && this.next(this.short()) ? 'hip' : real && this.at('hip', p, this.yaw, -1) && (this.blades().length || this.vr.handy.what(o)) ? 'pouch' : ''; else if (real && this.at('hip', p, this.yaw, -1) && (g.kind !== 'gun' || this.vr.loader.on)) k = 'pouch'; else if (real && g.bows.length && this.at('back', p, this.yaw, -1)) k = 'left'; else if (g.kit.has('frag') && this.at('chest', p, this.yaw)) k = 'chest'; else if (g.steeds.mine.length + (g.steeds.away?.length || 0) && this.at('mouth', p, this.yaw)) k = 'mouth'; if (k !== h.spot) { h.spot = k; if (k) this.vr.pulse(h, 0.22, 18); } }
  /** the grip closes: on what? */
  take(h, p, L, R) {
    const g = this.g, vr = this.vr, K = g.kit, H = vr.handy, real = H.on, o = h === L ? R : L, hl = real && this.at('hip', p, this.yaw, -1), hr = this.at('hip', p, this.yaw), up = this.at('back', p, this.yaw); if (h.side < 0 && g.kind === 'gun' && hl && vr.loader.take(h)) return; if (h.side < 0 && g.kind === 'gun' && GUN[g.guns.id] && R) { const G = GUN[g.guns.id], d = p.distanceTo(this.palm(R)); if (d < (G.two ? 0.75 : 0.17) && !this.at('chest', p, this.yaw)) return; }
    if (K.has('frag') && this.at('chest', p, this.yaw) && (h.side < 0 || g.what === 'hands')) { K.add('frag', -1); const m = (this.nade ||= g.loose.mesh(nadeOf())); m.visible = true; h.hold = { nade: m, size: 0.03 }; this.vr.world.scene.add(m); g.sound.click(0.8); vr.pulse(h, 0.5, 40); g.bar(); return; }
    if (real && H.what(o) && (hl || (hr && h.side > 0))) { vr.gripWas = true; H.pouch(h, o); return; } if (real && h.side < 0 && hl) { H.pouch(h, o); return; }
    if (real && h.side < 0 && g.bows.length && this.at('back', p, this.yaw, -1)) { if (g.kind === 'bow') this.bare(); else g.carry(g.bows.includes(g.strung) ? g.strung : g.bows[0]); g.sound.cloth(); vr.pulse(h, 0.6, 60); return; }
    if (h.side > 0 && up && g.kind === 'bow' && real && K.has(g.shots)) { vr.quill = 1; vr.gripWas = true; g.sound.cloth(0.6); vr.pulse(h, 0.4, 35); return; }
    if (h.side > 0) { const k = up ? this.long() : hr ? this.short() : hl && this.blades().length ? this.blades() : null; if (k) { const id = this.next(k); vr.gripWas = true; if (id) { if (id === 'hands') this.bare(); else g.carry(id); g.sound.cloth(); vr.pulse(h, 0.7, 60); vr.feed(id === 'hands' ? 'Put away' : nameOf(id)); } else { g.sound.no(); vr.feed(k === this.L ? 'No bow or long gun' : 'Nothing on your belt'); } return; } }
    if (g.player.swim && h.side < 0) return;
    const b = this.near(p); if (b) return this.grab(h, b, p);
    const s = g.world.strew?.near(p); if (s && g.loose.on) { const id = g.world.strew.take(s), n = g.loose.lay(id, 1, p.clone(), new THREE.Vector3()); if (n) { g.sound.step(id); return this.grab(h, n, p); } }
    const c = !(h.side > 0 && (g.kind === 'plan' || g.kind === 'hammer')) && !g.ride.on && !g.ride.up && this.solid(p); if (c) { h.hold = { climb: p.clone(), k: c }; this.hang = h; this.body.set(0, 0, 0); vr.gripWas = true; vr.pulse(h, 0.45, 35); g.sound.step(c); }
  }
  // what hangs on your back, and what hangs at your side
  long() { const g = this.g; return (this.L = [...g.guns.owned.filter(LONG), ...g.bows, ...g.arms.filter((k) => WEAPON[k].how === 'spear').slice(-1)]); }
  short() { const g = this.g; return [...g.guns.owned.filter((i) => !LONG(i)), g.best(), g.best('pick'), ...(this.vr.handy.on ? [] : this.blades())].filter((k, i, a) => k && k !== 'hands' && (WEAPON[k] || TOOL[k] || GUN[k]) && a.indexOf(k) === i); }
  blades() { const g = this.g; return g.arms.filter((k) => WEAPON[k].how !== 'spear').slice(-1); }
  /** the next thing on this part of you: what is in your hand goes back when there is nothing after it */
  next(L) { const g = this.g, i = L.findIndex((k) => g.inHand(k)); return i < 0 ? L[0] : L[i + 1] || 'hands'; }
  bare() { const g = this.g; g.empty = 1; g.using = 'hands'; if (g.slot === 0) { g.look(); g.bar(); } else g.select(0); }
  /** the loose thing this hand could close on */
  near(p) { let best = null, bd = 0.13; for (const b of this.g.loose.p.list) { if (!b.main?.isValid() || b === this.g.loose.p.held || !['drop', 'thing', 'part', 'nade'].includes(b.kind) || b.main.mass() > 90) continue; const d = b.p.distanceTo(p) - b.r * (b.kind === 'part' ? 0.9 : 0.8); if (d < bd) { bd = d; best = b; } } return best; }
  grab(h, b, p, by) {
    const L = this.g.loose, q = h.grip.getWorldQuaternion(Q()), inv = q.clone().invert(), r = b.main.rotation(), off = b.p.clone().sub(p); const most = Math.max(0.02, Math.min(b.r, off.length())); if (off.length() > most) off.setLength(most); let k = 1, size = b.thick || b.r * 0.5; off.applyQuaternion(inv); if (b.r < 0.3 && b.kind !== 'thing') { k = b.kind === 'nade' ? 1 : clamp(0.085 / b.r, 0.3, 1); size = b.r * k * 0.55; off.set(-h.side * size * 0.75, -0.012, -0.012); b.m?.scale.setScalar(k); } h.hold = { b, by, size, off, rel: inv.multiply(q1.set(r.x, r.y, r.z, r.w)) }; h.grab = { at: V(), q: Q() }; this.aim(h, p); L.grab(b, h.grab, true); this.vr.gripWas = true; this.vr.pulse(h, clamp(0.3 + b.main.mass() * 0.02), 50);
    this.vr.feed(b.kind === 'drop' ? `${nameOf(b.item || b.id)}${b.n > 1 ? `, ${b.n}` : ''}` : b.name || (b.kind === 'nade' ? 'Throw it back!' : 'Rubble'));
  }
  aim(h, p) { const H = h.hold, q = h.grip.getWorldQuaternion(Q()); h.grab.at.copy(H.off).applyQuaternion(q).add(p); h.grab.q.copy(q).multiply(H.rel); }
  keep(h, p, dt, pull) {
    const H = h.hold, g = this.g; if (H.climb || H.own) return; if (H.b) { this.aim(h, p); const b = H.b; if (b.kind === 'drop' && kindOf(b.item || b.id) === 'food' && this.at('mouth', p, this.yaw)) { const id = b.item || b.id; if (b.net && !b.net(1)) return; g.kit.n[id] = (g.kit.n[id] || 0) + 1; g.eat(id); this.vr.pulse(h, 0.4, 60); if (--b.n <= 0) { h.hold = null; g.loose.remove(b); } else { this.drop(h); } } return; }
    const m = H.nade; h.grip.getWorldQuaternion(m.quaternion); m.position.set(-h.side * 0.026, -0.012, -0.004).applyQuaternion(m.quaternion).add(p); if (pull && !H.fuse) { H.fuse = 4; g.sound.click(1.4); this.vr.pulse(h, 0.7, 50); this.vr.feed('Pin out. Throw it!'); } if (H.fuse) { const t = H.fuse; H.fuse -= dt; if (Math.floor(t * 3) !== Math.floor(H.fuse * 3)) { g.sound.click(0.35); this.vr.pulse(h, 0.3, 20); } if (H.fuse <= 0) { m.visible = false; h.hold = null; g.loose.explode(p.clone(), 7.5, 170, { mine: 1 }); } }
  }
  /** the fingers open */
  drop(h, soft) {
    const H = h.hold, g = this.g, vr = this.vr; if (H?.own) return H.own === 'feed' ? vr.loader.away(h) : vr.handy.let(h, soft, soft ? V() : h.v?.clone()); h.hold = null; if (!H) return;
    if (H.climb) { if (this.hang === h) this.hang = null; const o = [vr.hand(-1), vr.hand(1)].find((q) => q !== h && q?.hold?.climb); if (o) { o.hold.climb.copy(this.palm(o)); this.hang = o; } else { const p = g.player, b = this.body; p.vx = clamp(b.x, -3.4, 3.4); p.vz = clamp(b.z, -3.4, 3.4); p.fall = -clamp(b.y, -1.5, 4.3); if (p.fall < 0) p.y += 0.02; } return; }
    const v = soft ? V() : h.v.clone(), s = v.length(), arm = 1 + g.kit.s('arm') * 0.08; if (H.nade) { H.nade.visible = false; if (s > 1.4 || H.fuse) { g.loose.cast(H.nade.position.clone(), v.multiplyScalar(1.45 * arm).clampLength(0, 19), h.w, H.fuse || 3.6); vr.pulse(h, 0.6, 50); } else { g.kit.add('frag', 1); g.sound.click(0.5); vr.feed('Grenade put back'); g.bar(); } return; }
    const b = H.b, p = this.palm(h); b.m?.scale.setScalar(1); if (b.kind === 'drop' && !soft) { const o = this.from(p, this.yaw); if (o.z > 0.03 && o.y > -0.4 && Math.hypot(o.x, o.y, o.z) < 0.42) { g.loose.p.held = null; g.loose.groups(b, 0xffffffff); g.loose.take(b); vr.pulse(h, 0.6, 60); return; } }
    g.loose.free(b, v.multiplyScalar(s > 1.6 ? 1.35 * arm : 1), h.w); if (s > 2.5) vr.pulse(h, 0.5, 40);
  }
  // ---- climbing ----
  /** is there something here to hang on to? says what it sounds like */
  solid(p) {
    const w = this.vr.world, L = w.land, y = L.height(p.x, p.z), e = 0.25, s = Math.hypot(L.height(p.x + e, p.z) - L.height(p.x - e, p.z), L.height(p.x, p.z + e) - L.height(p.x, p.z - e)) / (2 * e), feet = this.g.player.y; if (Math.abs(p.y - y) / Math.sqrt(1 + s * s) < 0.17 && (s > 1.1 || y > feet + 0.75)) return 'stone';
    const g = w.ground(p.x, p.z, p.y - 0.55); if (g > y + 0.2 && Math.abs(p.y - g) < 0.17 && g > feet + 0.75) return 'wood'; return w.touch(p.x, p.y, p.z, 0.17) ? 'wood' : null;
  }
  /** the hand stays, and you move */
  pull(dt) {
    const h = this.hang, vr = this.vr, g = this.g, p = g.player; p.hang = !!h; if (!h) return; const K = g.kit, d = h.hold.climb.clone().sub(this.palm(h)).clampLength(0, 0.35), e = vr.head(V()), w = vr.world, x0 = e.x, z0 = e.z, y0 = p.y, q = { x: x0 + d.x, z: z0 + d.z }; w.resolve(q, 0.2, y0 + 1); let y = y0 + d.y, f = g.app.foot(q.x, q.z, y); if (f > y + 1.2) { q.x = x0; q.z = z0; f = g.app.foot(x0, z0, y); } if (f > y) y = Math.min(f, Math.max(y, y0 + 3 * dt)); y = Math.min(y, h.hold.climb.y + 0.5);
    vr.rig.position.x += q.x - x0; vr.rig.position.z += q.z - z0; p.y = y; vr.rig.position.y = y + vr.lift; p.pos.x = q.x; p.pos.z = q.z; p.fall = 0; p.vx = p.vz = 0; vr.rig.updateMatrixWorld(true); const k = 1 - Math.exp(-14 * dt); this.body.lerp(a1.set((q.x - x0) / dt, (y - y0) / dt, (q.z - z0) / dt), k); for (const o of [vr.hand(-1), vr.hand(1)]) if (o) o.track = [];
    if (y > f + 0.3) { K.v.puff = Math.max(0, K.v.puff - 23 * dt); if (K.v.puff < 22) vr.pulse(h, 0.15, 12); if (K.v.puff < 1) { vr.feed('Your arms give out'); for (const o of [vr.hand(-1), vr.hand(1)]) if (o?.hold?.climb) o.hold = null; this.hang = null; p.hang = false; } }
  }
  // ---- swimming: push the water back and you go forward ----
  swim(dt, L, R) {
    const p = this.g.player, S = this.stroke; if (!p.swim) { S.set(0, 0, 0); return; } S.multiplyScalar(Math.exp(-1.15 * dt)); const lv = this.vr.world.level(p.pos.x, p.pos.z);
    for (const h of [L, R]) { if (!h || h.hold || (h.track?.length || 0) < 3) continue; const T = h.track, a = T[T.length - 2], b = T[T.length - 1]; if (b.p.y > lv + 0.05) continue; const v = b.p.clone().sub(a.p).divideScalar(Math.max(0.008, b.dt)).sub(S); if (v.length() < 0.55 || v.length() > 9) continue; S.addScaledVector(v, -dt * 1.5); if ((h.wash = (h.wash || 0) - dt) < 0 && v.length() > 1.6) { h.wash = 0.5; this.vr.pulse(h, 0.2, 40); } } S.clampLength(0, 2.7);
  }
}

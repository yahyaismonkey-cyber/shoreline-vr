// Smoke by day, light by night, gunshots at any hour: sooner or later somebody comes to see who lives here.
// Scavengers gather out of sight after dark, walk in with torches, and take what they can carry.
import * as THREE from 'three';
import { fire } from './props.js';
import { LOOSE } from './pieces.js';
import { ITEM, nameOf } from './items.js';
import { clamp } from './util.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a), t1 = V(), t2 = V();
/** what they bring besides guns. seconds between blows, 0 rounds: it's swung; then the harm it does you, and what it does to a wall */
export const TOOLS = [['Machete', 1.05, 0, 0.4, 15, 9], ['axeS', 1.25, 0, 0.5, 17, 19], ['club', 1.15, 0, 0.5, 13, 13], ['torch', 1.0, 0, 0.4, 9, 8]];
const TOUGH = [0.45, 0.3, 0.16]; // what a blow does to bamboo, timber and stone
const RULE = { easy: { day: 5, heat: 52, n: -1, rest: 5, away: 0 }, normal: { day: 3, heat: 34, n: 0, rest: 3, away: 1 }, hard: { day: 2, heat: 24, n: 1, rest: 2, away: 1 } };
const NIGHT = 0.46, DAWN = 0.965;
export class Raids {
  constructor(play) {
    this.g = play; this.w = play.world; this.heat = 0; this.next = 0; this.plan = null; this.C = null; this.told = 0; this.lit = new Map(); const B = this.w.bears, n0 = B.noise.bind(B); B.noise = (x, z, R, k) => { this.heard(x, z, R); return n0(x, z, R, k); };
  }
  get rule() { return RULE[this.g.kit.level] || RULE.normal; }
  get on() { return !!this.C && !this.C.over; }
  /** your house: the building of yours that is closest to where you are */
  home(R = 1e9) { const p = this.g.player.pos; let best = null, bd = R; for (const b of this.g.bases.list) { if (b.peer) continue; let f = 0; for (const q of b.parts.values()) if (q.type === 'foundation') f++; if (!f || b.parts.size < 5) continue; const d = Math.hypot(b.x - p.x, b.z - p.z); if (d < bd) { bd = d; best = b; } } return best; }
  /** a noise somebody could follow */
  heard(x, z, R) { if (R < 60) return; const b = this.home(150); if (b && Math.hypot(b.x - x, b.z - z) < 150) this.heat += R / 22; }
  // ---- once a second ----
  tick() {
    const g = this.g, K = g.kit, h = g.app.hour(), b = this.home(140), now = g.clock, W = this.w.climate.now, dt = Math.min(5, Math.max(0, (now - (this.lastT ?? now)) * 1440)); this.lastT = now;
    if (b) { let s = 0; for (const o of g.bases.list) if (!o.peer && Math.hypot(o.x - b.x, o.z - b.z) < 60) for (const p of o.parts.values()) if (p.fire) s += p.type === 'furnace' ? 0.085 : p.type === 'campfire' ? 0.055 : h > 0.5 ? 0.018 : 0; this.heat += (s * (1 - clamp(W.rain * 1.4) * 0.6) * (h > 0.5 ? 1.35 : 1) - 0.022) * dt; if (this.heat > 42 && !this.told && K.day >= this.rule.day - 1 && !this.plan) { this.told = 1; g.say('Your smoke can be seen a long way off'); } } else this.heat -= 0.012 * dt;
    this.heat = clamp(this.heat, 0, 130); if (this.heat < 20) this.told = 0;
    this.stakes = this.C ? g.bases.loose().filter((p) => p.type === 'spikes') : null;
    // as it gets dark: will they come tonight
    if (h > NIGHT && h < 0.6 && this.asked !== K.day) { this.asked = K.day; if (b && !this.plan && K.day >= this.rule.day && now >= this.next && this.heat > this.rule.heat && Math.random() < clamp(this.heat / 85, 0.4, 0.95)) this.set(b, K.day + rnd(0.6, 0.8)); }
    const P = this.plan; if (P) { const o = g.bases.list.find((q) => !q.peer && Math.hypot(q.x - P.x, q.z - P.z) < 3); if (!o) this.plan = null; else if (now >= P.at) { const p = g.player.pos, d = Math.hypot(p.x - P.x, p.z - P.z), late = h > DAWN || h < NIGHT; if (d < 75 && !g.dead && !late && !g.folk.alarm) this.begin(o); else if (late) { this.plan = null; if (d > 90 && this.rule.away && now - P.at < 1) this.robbed(o); this.next = now + 1 + Math.random(); } } }
  }
  /** they have made up their minds */
  set(b, at) { this.plan = { at, x: b.x, z: b.z }; this.g.say('Somebody has been watching your smoke. Bar the door tonight'); this.g.app.voices?.me('people'); this.g.saveSoon = 1; }
  /** you lie down: does the night let you sleep? gives the hour you wake at */
  wakes() { const P = this.plan; if (!P || !this.home(75)) return null; const h = P.at % 1; return Math.floor(P.at) === this.g.kit.day && h > this.g.app.hour() ? h : null; }
  size() { const g = this.g, n = 2 + Math.floor(this.heat / 42) + (g.kit.day > 9 ? 1 : 0) + this.rule.n + Math.min(3, g.app.net?.all?.length || 0); return clamp(n, 2, 7); }
  /** a place out of sight to come from, that one can walk in from */
  from(b) { const w = this.w, L = w.land; let best = null, bs = 1e9; for (let i = 0; i < 26; i++) { const a = Math.random() * 6.283, r = rnd(58, 76), x = b.x + Math.sin(a) * r, z = b.z + Math.cos(a) * r; if (!L.loaded(x, z)) continue; let s = Math.random() * 4; for (let k = 0; k <= 12; k++) { const u = k / 12, q = b.x + (x - b.x) * u, e = b.z + (z - b.z) * u, h = L.height(q, e); if (w.depth(q, e) > 0.35) s += 14; if (k && Math.abs(h - s0) / (r / 12) > 0.9) s += 9; if (w.solid(q, h + 0.8, e)) s += 1.5; var s0 = h; } if (s < bs) { bs = s; best = { x, z, a }; } } return best; }
  begin(b) {
    const g = this.g, f = this.from(b); if (!f) { this.plan = null; return false; } this.plan = null; this.C = { id: `raid${Math.round(g.clock * 100)}.${(this.nth = (this.nth || 0) + 1) % 10}`, x: b.x, z: b.z, a: f.a, r: 14, site: null, scav: 1, raid: 1, n: this.size(), base: b, sx: f.x, sz: f.z, t: 0, dead: 0, got: {} }; g.folk.routed.delete(this.C.id); g.folk.campT = 0; g.kit.did.raids = (g.kit.did.raids || 0) + 1; g.saveSoon = 1; return true;
  }
  /** the camp the folk should be at: your raid, or the one at a friend's house */
  camp() {
    const C = this.C, F = this.g.folk, p = this.g.player.pos; if (C) { const live = F.C === C && F.list.length; if ((!C.over || live) && Math.hypot(p.x - C.x, p.z - C.z) < 165) return C; if (C.over && !live) this.C = null; }
    for (const m of this.g.app.net?.all || []) { const r = m.fight?.r; if (!Array.isArray(r) || typeof m.fight.c !== 'string' || !m.fight.c.startsWith('raid') || !r.every((v) => typeof v === 'number' && isFinite(v)) || Math.hypot(p.x - r[0], p.z - r[1]) > 150) continue; const id = m.fight.c.slice(0, 16); return F.C.id === id ? F.C : { id, x: r[0], z: r[1], a: 0, r: 14, site: null, scav: 1, raid: 1, far: 1, n: 0 }; }
    return null;
  }
  /** they come in one body: the ones with tools first, whoever has a gun behind */
  muster(C) {
    const F = this.g.folk, w = this.w, L = w.land; if (C.far) return; const guns = C.n > 5 ? 2 : C.n > 2 ? 1 : this.g.kit.day > 6 ? 1 : 0; for (let i = 0, k = 0; i < C.n && k < 90; k++) { const x = C.sx + rnd(-5, 5), z = C.sz + rnd(-5, 5); if (!L.loaded(x, z) || w.depth(x, z) > 0.4 || w.solid(x, L.height(x, z) + 0.8, z)) continue; const gun = i >= C.n - guns ? (i === C.n - 1 && C.n > 4 ? 1 : 0) : i === 0 ? 5 + 1 : i === 1 ? 4 : 3 + Math.floor(Math.random() * 4), b = F.put('guard', x, z, { y: L.height(x, z), yaw: Math.atan2(C.x - x, C.z - z), gun, id: 's' + i }); b.slot = [((i % 3) - 1) * 2.4 + rnd(-0.5, 0.5), Math.floor(i / 3) * 2.4 + rnd(-0.5, 0.5)]; b.mode = 'come'; i++; }
  }
  // ---- what one of them does next: gives where to go and how fast ----
  mind(b, dt, f, on) {
    const g = this.g, F = g.folk, C = F.C, w = this.w, h = g.app.hour(), melee = !b.gun[2], B = C.base; if (F.list.find((o) => o.st !== 'dead') === b) { C.t += dt; if ((h > DAWN || h < 0.4 || C.t > 420) && !C.off) { C.off = 1; for (const o of F.list) if (o.st !== 'dead') o.run = 1; g.say('They’re leaving'); } if (C.t > 5 && C.t < 60 && !C.hint && Math.hypot(b.x - g.player.pos.x, b.z - g.player.pos.z) < 62) { C.hint = 1; this.warn(b); } }
    if (!B || !g.bases.list.includes(B)) { b.run = 1; return [null, 0]; } b.dueT = (b.dueT || 0) - dt; if (b.hack && b.dueT <= 0) this.lands(b);
    // sharp stakes round a house do their work whether anybody is home or not
    if (this.stakes?.length && b.t > (b.spT || 0)) for (const p of this.stakes) if (b.fence !== p && Math.hypot(p.x - b.x, p.z - b.z) < 1.1) { b.spT = b.t + 1.7; b.fence = melee ? p : null; b.hp -= 28; b.stun = 0.8; b.flinch = 1; g.burst(V(b.x, b.y + 0.6, b.z), '#6b1f16', 7); F.cry(b, 'hit'); this.noise('fist', b, 0.9); if (b.hp <= 0) { F.fall(b, null, 1); return [null, 0]; } break; }
    // once bitten, they chop them away instead of walking in again
    if (b.fence) { const p = b.fence, o = this.stakes?.includes(p) && !b.run && g.bases.list.find((q) => [...q.parts.values()].includes(p)); if (!o || Math.hypot(p.x - b.x, p.z - b.z) > 2.2) b.fence = null; else if (!(on && b.last && Math.hypot(b.last[0] - b.x, b.last[2] - b.z) < 1.75)) { this.batter(b, { part: p, base: o }); return [null, 0]; } }
    // somebody to go for
    if (melee && b.last && b.spot && b.mode !== 'go' && Math.abs(b.last[1] - b.y) < 1.7) { const x = b.last[0], z = b.last[2], D = Math.hypot(x - b.x, z - b.z); if (on && D < 1.75) { if (b.cd <= 0) this.swing(b, { foe: f }); return [null, 0]; } if (D < 26 && (on || b.lostT < 5)) { if (b.stuck > 0.12 || (!on && D > 1.6)) { const p = this.blocked(b, x, z, 1.7); if (p) { this.batter(b, p); return [null, 0]; } } return [[x, 0, z], on ? 4.3 : 2.6]; } }
    if (!melee && b.spot && b.last) { if (!b.go || b.t > (b.move || 0)) { b.move = b.t + rnd(2.6, 6); b.go = F.hide(b); } return [b.go, on ? 2.4 : 3.2]; }
    if (b.mode === 'come') { // in the dark, close together, until the house is in front of them
      const L = F.list.filter((o) => o.st !== 'dead'), s = Math.sin(C.a), c = Math.cos(C.a), stand = 21, tx = C.x + s * (stand + b.slot[1]) + c * b.slot[0], tz = C.z + c * (stand + b.slot[1]) - s * b.slot[0], D = Math.hypot(tx - b.x, tz - b.z); b.here = D < 2.2; if (F.alarm > 0 || C.t > 85 || (L.length && L.every((o) => o.here || o.mode !== 'come'))) { C.goAt ??= C.t + 2.2; if (C.t > C.goAt || F.alarm > 0) for (const o of L) if (o.mode === 'come') { o.mode = o.gun[2] ? 'watch' : 'work'; o.go = null; } if (!C.cry) { C.cry = 1; F.cry(L[Math.floor(Math.random() * L.length)], 'spot'); } } return D > 0.6 ? [[tx, 0, tz], 1.75] : [null, 0]; }
    if (b.mode === 'watch') { if (melee && b.t > (b.again ??= b.t + 5)) { b.again = b.t + 5; b.aim2 = null; if (this.goal(b, B).box || this.wall(b, B.x, B.z, 40)?.part.type === 'door') { b.mode = 'work'; return [null, 0]; } if (C.t > 150) b.mode = 'go'; } if (!b.go || b.t > (b.move || 0)) { b.move = b.t + rnd(5, 11); const a = C.a + rnd(-0.9, 0.9), r = rnd(13, 20); b.go = [C.x + Math.sin(a) * r, 0, C.z + Math.cos(a) * r]; } if (Math.hypot(b.go[0] - b.x, b.go[2] - b.z) < 0.7) { b.yaw += clamp(((Math.atan2(C.x - b.x, C.z - b.z) - b.yaw + 9.4248) % 6.2832) - 3.1416, -1, 1) * dt * 2; return [null, 0]; } return [b.go, 1.6]; }
    if (b.mode === 'go') { b.run = 1; return [null, 0]; }
    // break in, and take what is worth taking
    const G = this.goal(b, B), D = Math.hypot(G.x - b.x, G.z - b.z); if (G.box && D < 1.35 && Math.abs(G.y - b.y) < 1.6) { b.take = (b.take || 0) + dt; if (b.take > 0.6 && !(b.rum > b.t)) { b.rum = b.t + 1.1; this.noise('cloth', b, 0.5); } if (b.take > 4.5) this.grab(b, G.box); return [null, 0]; }
    const p = this.blocked(b, G.x, G.z, 1.75, G.door); if (p) { this.batter(b, p); return [null, 0]; } if (!G.box && !G.door && !G.way && D < 1.8) { b.mode = 'watch'; b.go = null; return [null, 0]; } return [[G.x, 0, G.z], F.alarm > 0 ? 3.6 : 2.4];
  }
  /** where this one wants to be: at a door that is shut, or at a chest */
  goal(b, B) {
    if (b.aim2 && b.t < b.aimT && (!b.aim2.part || (B.parts.has(b.aim2.key) && !b.aim2.part.open))) return b.aim2; b.aimT = b.t + 5; const g = this.g, L = []; for (const q of [...g.bases.list]) if (!q.peer && Math.hypot(q.x - B.x, q.z - B.z) < 30) for (const p of q.parts.values()) if (p.type === 'chest' && Object.values(p.s?.box || {}).some((n) => n > 0) && !this.g.folk.list.some((o) => o !== b && o.st !== 'dead' && o.aim2?.box === p)) L.push(p);
    let G = { x: B.x, y: B.y, z: B.z }; if (L.length) { L.sort((p, q) => Math.hypot(p.x - b.x, p.z - b.z) - Math.hypot(q.x - b.x, q.z - b.z)); G = { x: L[0].x, y: L[0].y, z: L[0].z, box: L[0] }; }
    // straight in if one can, by the door if there is one, and through the wall if there isn't
    if (this.wall(b, G.x, G.z, 40)) { let bd = 1e9, door = null; for (const [k, p] of B.parts) if ((p.type === 'door' && !p.open) || (p.type === 'doorway' && !B.parts.has(k.replace(/^e/, 'd')))) { const D = Math.hypot(p.at.x - b.x, p.at.z - b.z) + (p.type === 'doorway' ? -4 : 0); if (D < bd && Math.abs(p.at.y - b.y) < 2) { bd = D; door = [k, p]; } } if (door && bd < Math.hypot(G.x - b.x, G.z - b.z) + 14) { const p = door[1], s = Math.sin(p.at.a), c = Math.cos(p.at.a), sd = (b.x - p.at.x) * s + (b.z - p.at.z) * c > 0 ? 1 : -1; if (p.type === 'door') G = { x: p.at.x + s * sd * 0.75, y: p.at.y, z: p.at.z + c * sd * 0.75, door: p, part: p, key: door[0] }; else if (Math.abs((b.x - p.at.x) * s + (b.z - p.at.z) * c) > 0.4 || Math.hypot(b.x - p.at.x, b.z - p.at.z) > 1) { const lat = Math.abs((b.x - p.at.x) * c - (b.z - p.at.z) * s), k = lat > 0.3 ? 1.0 : -0.75; G = { x: p.at.x + s * sd * k, y: p.at.y, z: p.at.z + c * sd * k, way: 1 }; b.aimT = b.t + (lat > 0.3 ? 0.5 : 1.2); } } } return (b.aim2 = G);
  }
  /** the first piece of a house between here and there */
  wall(b, x, z, R) { const dx = x - b.x, dz = z - b.z, l = Math.hypot(dx, dz); if (l < 0.05) return null; return this.g.bases.hitPart(t1.set(b.x, b.y + 0.95, b.z), t2.set(dx / l, 0, dz / l), Math.min(l, R), (p) => !LOOSE.has(p.type) && !['steps', 'stairs', 'foundation', 'floor', 'roof'].includes(p.type)); }
  blocked(b, x, z, R, door) { if (door && Math.hypot(door.at.x - b.x, door.at.z - b.z) < R) return { base: this.g.folk.C.base, part: door }; const h = this.wall(b, x, z, R); return h && !h.base.peer ? h : null; }
  batter(b, h) { const q = h.part.at || h.part, a = Math.atan2(q.x - b.x, q.z - b.z); b.yaw += clamp(((a - b.yaw + 9.4248) % 6.2832) - 3.1416, -1, 1) * 0.16; if (b.cd <= 0) this.swing(b, { part: h.part, base: h.base }); }
  swing(b, o) { b.cd = b.gun[1] * rnd(0.9, 1.25); b.swing = 1; b.swingT = 0.72; b.hack = o; b.dueT = 0.36; this.g.folk.tell({ k: 'hack', b: b.id, w: o.part ? 1 : 0, to: o.foe && !o.foe.me ? o.foe.id : 0 }); if (o.foe) this.noise('swish', b, 0.5); }
  lands(b) {
    const o = b.hack, g = this.g; b.hack = null; if (b.stun > 0) return; if (o.foe) { if (o.foe.me) this.cut(b); return; } const { part: p, base: B } = o; if (!B.parts.size || ![...B.parts.values()].includes(p)) return; this.knock(b, p.tier); const at = V(b.x + Math.sin(b.yaw) * 0.85, b.y + 1.25, b.z + Math.cos(b.yaw) * 0.85); if (Math.hypot(at.x - g.player.pos.x, at.z - g.player.pos.z) < 50) g.burst(at, p.tier > 1 ? '#b9b2a6' : '#d8b98c', 7); const k = b.gun[5] * TOUGH[p.tier] * (p.type === 'door' ? 1.25 : p.type === 'spikes' ? 2.2 : 1) * (g.kit.level === 'easy' ? 0.6 : 1); if (g.bases.damage(B, p, k)) { g.sound.crash(clamp(1.1 - Math.hypot(at.x - g.player.pos.x, at.z - g.player.pos.z) / 45, 0.2, 1)); if (p.type !== 'spikes') g.say(p.type === 'door' ? 'They’re through the door' : 'They’ve broken in'); b.aim2 = null; g.app.net?.dirty?.(); }
  }
  /** the blade meets you, if you're still there */
  cut(b) { const g = this.g, P = g.player, d = Math.hypot(P.pos.x - b.x, P.pos.z - b.z); if (g.dead || d > 2.15 || Math.abs(P.y - b.y) > 1.7) return; g.hurt(b.gun[4], 'raider', { x: b.x, z: b.z }); if (b.gun[0] !== 'torch' && b.gun[0] !== 'club' && Math.random() < 0.28 && !g.dead) { g.kit.bleed = Math.max(g.kit.bleed, 22); g.say('You’re bleeding'); } }
  noise(name, b, v) { const p = this.g.player.pos, d = Math.hypot(b.x - p.x, b.z - p.z); if (d < 80) this.g.sound.rec?.(name, clamp(1 - d / 80) ** 1.6 * v, this.g.app.pan(b.x, b.z), { cut: 16000 / (1 + d / 18) }); }
  knock(b, tier) { this.noise(tier > 1 ? 'pick' : 'axe', b, 1.15); if (tier < 2 && Math.random() < 0.4) this.noise('crack', b, 0.5); }
  /** the first sign of them, if you're listening */
  warn(b) { const g = this.g, F = g.folk; this.noise('crack', b, 1.3); setTimeout(() => F.list.includes(b) && F.cry(b, 'idle', { far: 80, v: 1.3 }), 1600); if (this.w.bears.pet) g.sound.call('dog', 'alarm', 0.6, 0); g.app.voices?.me('night', 1); if (!g.kit.did.raid || Math.random() < 0.5) setTimeout(() => !g.dead && g.say('Voices, out in the dark'), 5200); }
  /** off with an armful of whatever the chest had most of */
  grab(b, p) { const x = p.s?.box || {}, L = Object.entries(x).filter(([k, n]) => n > 0 && ITEM[k]).sort(() => Math.random() - 0.5).slice(0, 3); b.sack = {}; for (const [k, n] of L) { const m = Math.max(1, Math.ceil(n * rnd(0.25, 0.5))); b.sack[k] = m; x[k] = n - m; if (x[k] <= 0) delete x[k]; } b.mode = 'go'; b.take = 0; this.g.say('One of them is running off with your things'); this.g.app.net?.dirty?.(); this.g.saveSoon = 1; }
  /** one is gone, or down */
  lost(b, dead) {
    const g = this.g, C = g.folk.C; if (!C.raid || C.far) return; this.dark(b); if (dead) { C.dead++; if (b.sack) { for (const k in b.sack) g.loose.lay(k, b.sack[k], V(b.x + rnd(-0.4, 0.4), b.y + 1, b.z + rnd(-0.4, 0.4)), V(rnd(-1, 1), 1.5, rnd(-1, 1))); b.sack = null; } } else if (b.sack) { for (const k in b.sack) C.got[k] = (C.got[k] || 0) + b.sack[k]; b.sack = null; }
    const left = g.folk.list.filter((o) => o !== b && o.st !== 'dead' && !o.gone); if (left.length) { if (!left.some((o) => !o.gun[2])) for (const o of left) o.run = 1; if (dead && C.dead >= Math.ceil(C.n * 0.6)) for (const o of left) if (Math.random() < 0.6) o.run = 1; return; } if (C.over) return; C.over = 1; this.heat = Math.min(this.heat, 14); this.next = g.clock + this.rule.rest + Math.random() * 2; const L = Object.entries(C.got).map(([k, n]) => `${n} ${nameOf(k).toLowerCase()}`); g.kit.learn(20 + C.dead * 12); if (C.dead) g.kit.did.raid = (g.kit.did.raid || 0) + 1; setTimeout(() => { g.app.banner?.(L.length ? 'They’re gone' : 'You held the house', L.length ? `They got away with ${L.slice(0, 3).join(', ')}` : C.dead ? `${C.dead} of them won’t be back` : 'They found nothing worth taking'); g.sound.chime?.(); }, 2600); g.saveSoon = 1;
  }
  /** you weren't there to stop them */
  robbed(o) { const g = this.g; let n = 0; const L = []; for (const p of o.parts.values()) { if (p.type === 'door') p.open = true; if (p.type !== 'chest' || !p.s?.box) continue; for (const k in p.s.box) if (Math.random() < 0.35) { const m = Math.ceil(p.s.box[k] * 0.3); p.s.box[k] -= m; if (p.s.box[k] <= 0) delete p.s.box[k]; n += m; L.push(`${m} ${nameOf(k).toLowerCase()}`); } } this.heat = 10; this.next = g.clock + this.rule.rest; g.bases.solid(); if (n) g.app.banner?.('Somebody has been at your house', `They took ${L.slice(0, 3).join(', ')}${L.length > 3 ? ' and more' : ''}`); g.saveSoon = 1; }
  // ---- torches: a flame and a light each, for the ones closest to you ----
  flames(dt) {
    const F = this.g.folk, p = this.g.player.pos, w = this.w, max = w.q?.low ? 2 : 4, L = F.C.raid ? F.list.filter((b) => b.held === 'torch' && b.st !== 'dead' && b.tpos).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, max) : []; for (const [b, o] of this.lit) if (!L.includes(b)) { o.f(); w.lights.splice(w.lights.indexOf(o.l), 1); this.lit.delete(b); }
    for (const b of L) { let o = this.lit.get(b); if (!o) { o = { f: fire(w, 0, -99, 0, 0.26, true), l: { x: b.x, y: b.y + 2, z: b.z, color: '#ff9a3d', power: 26, dist: 17 } }; w.lights.push(o.l); this.lit.set(b, o); } t1.set(0, 0.36, 0).applyQuaternion(b.tq).add(b.tpos).applyMatrix4(b.root.matrixWorld); o.f.move(t1.x, t1.y, t1.z); o.l.x = t1.x; o.l.y = t1.y + 0.25; o.l.z = t1.z; o.l.power = 24 + Math.sin(w.t * 13 + b.x) * 3 + Math.sin(w.t * 7.3) * 2; }
  }
  dark(b) { const o = this.lit.get(b); if (!o) return; o.f(); this.w.lights.splice(this.w.lights.indexOf(o.l), 1); this.lit.delete(b); }
  update(dt) { this.flames(dt); }
  clear() { for (const b of [...this.lit.keys()]) this.dark(b); this.C = null; this.plan = null; this.heat = 0; this.next = 0; this.told = 0; this.asked = undefined; }
  save() { return { h: Math.round(this.heat), n: +this.next.toFixed(2), p: this.plan && { at: +this.plan.at.toFixed(3), x: this.plan.x, z: this.plan.z } }; }
  read(o) { this.clear(); if (!o) return; this.heat = clamp(+o.h || 0, 0, 130); this.next = +o.n || 0; const p = o.p; if (p && [p.at, p.x, p.z].every((v) => typeof v === 'number' && isFinite(v))) this.plan = { at: p.at, x: p.x, z: p.z }; this.asked = this.plan ? Math.floor(this.plan.at) : undefined; }
}

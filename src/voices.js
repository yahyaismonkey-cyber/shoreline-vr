// Everything that is said on the island: what your own character mutters, the scavengers' shouts, the Warden, and voices on the radio.
// 250 lines, and one more that almost nobody will ever hear.
import { clamp } from './util.js';
/** how often each kind of thing is worth a word: [chance, seconds before it can be said again, how much it matters] */
const WHEN = { wake: [1, 1e9, 3], again: [1, 5, 3], dawn: [0.75, 400, 1], dusk: [0.75, 400, 1], night: [0.6, 210, 0], hungry: [1, 150, 1], starve: [1, 80, 2], thirst: [1, 120, 1], cold: [1, 100, 1], hot: [1, 140, 1], rain: [0.6, 420, 0], storm: [0.5, 160, 1], snow: [0.7, 420, 0], sand: [1, 120, 2],
  desert: [0.8, 500, 0], jungle: [0.8, 500, 0], forest: [0.8, 500, 0], white: [0.8, 500, 0], swamp: [0.8, 500, 0], volcano: [0.8, 400, 0], cave: [0.8, 300, 0], bear: [1, 70, 2], wolf: [1, 70, 2], water: [1, 60, 2], croc: [1, 120, 2], game: [0.35, 150, 0], kill: [0.6, 25, 1], bigkill: [1, 40, 2], bleed: [1, 45, 2], hurt: [1, 55, 2], sick: [1, 130, 1],
  craft: [0.4, 60, 0], build: [0.35, 110, 0], tree: [0.4, 70, 0], loot: [0.45, 50, 1], gun: [1, 60, 3], empty: [0.7, 30, 2], horse: [1, 120, 1], fly: [1, 150, 2], fish: [1, 45, 1], cast: [0.5, 80, 0], fire: [0.7, 260, 0], boss: [1, 300, 3], bossfight: [0.8, 60, 2], bosswin: [1, 60, 3], plane: [1, 200, 3], crate: [1, 100, 1], people: [1, 200, 2], idle: [1, 330, 0] };
/** one in this many spoken lines is the other one */
export const ODDS = 2500; const NAME = { scav: 'Scavenger', warden: 'The Warden', radio: 'Radio' };
const LAND = { desert: 'desert', jungle: 'jungle', forest: 'forest', snow: 'white', swamp: 'swamp', volcano: 'volcano' };
export class Voices {
  constructor(app) { this.app = app; this.g = app.play; this.t = 0; this.free = 0; this.next = 3; this.last = {}; this.bags = {}; this.on = []; this.was = {}; this.quiet = 40; this.load().catch((e) => console.warn('voices', e)); }
  async load() { const at = (n) => fetch(new URL(`../data/voices.${n}`, import.meta.url)), [ix, bin] = await Promise.all([at('json').then((r) => r.json()), at('bin').then((r) => r.arrayBuffer())]); this.L = ix; this.bin = bin; this.by = {}; ix.forEach((l, i) => (this.by[`${l.w}.${l.k}`] ||= []).push(i)); }
  fresh() { this.last = {}; this.was = {}; this.t = 0; this.free = 0; this.quiet = 40; }
  /** 0 off, 1 a man's voice, 2 a woman's */
  get who() { const P = this.app.prefs; return P.voice ?? (P.girl ? 2 : 1); }
  /** the next line of its kind. All of them are used before any comes round again */
  draw(key, v) { const all = this.by?.[key]; if (!all) return -1; let L = v === undefined ? all : all.filter((i) => this.L[i].v === v); if (!L.length) L = all; const k = v === undefined ? key : `${key}.${v}`; let B = this.bags[k]; if (!B?.length) { B = this.bags[k] = [...L]; for (let i = B.length; i-- > 1;) { const j = Math.floor(Math.random() * (i + 1)); [B[i], B[j]] = [B[j], B[i]]; } } return B.pop(); }
  /** play line i. o: v loud, pan, cut: what distance leaves of it, at: () => [loud, pan] while it lasts */
  async play(i, o = {}) {
    const S = this.g.sound, a = S.ctx, l = this.L?.[i]; if (!a || !l || !this.bin) return 0; const [off, len] = (o.girl && l.f) || l.m; const slot = { o, end: 1e9, i }; this.on.push(slot); const drop = () => { const n = this.on.indexOf(slot); if (n >= 0) this.on.splice(n, 1); };
    try { const buf = await a.decodeAudioData(this.bin.slice(off, off + len)); const s = a.createBufferSource(), g = a.createGain(), p = a.createStereoPanner?.(), f = a.createBiquadFilter(); s.buffer = buf; f.type = 'lowpass'; f.frequency.value = o.cut || 18000; const [v, pan] = o.at ? o.at() : [o.v ?? 1, o.pan ?? 0]; g.gain.value = v; s.connect(f).connect(g); if (p) { p.pan.value = clamp(pan, -1, 1); g.connect(p).connect(S.out); } else g.connect(S.out);
      if (o.ring) { const d = a.createDelay(1), fb = a.createGain(), w = a.createGain(); d.delayTime.value = o.ring; fb.gain.value = 0.42; w.gain.value = 0.5; g.connect(d); d.connect(fb).connect(d); d.connect(w).connect(S.out); setTimeout(() => { fb.gain.value = 0; w.disconnect(); d.disconnect(); }, buf.duration * 1000 + 4500); }
      Object.assign(slot, { g, p, end: this.t + buf.duration }); s.onended = drop; s.start(); if (!o.mute) this.caption(l, buf.duration + 0.7, o.name); return buf.duration; } catch (e) { drop(); console.warn('voice', e); return 0; }
  }
  caption(l, secs, name) { if (this.app.prefs.subs === 0) return; const n = name || NAME[l.w], t = n ? `${n}: ${l.t}` : l.t; if (this.app.vr?.active) this.app.vr.caption?.(t, secs); else this.app.sub?.(t, secs); }
  /** your own voice. Says nothing when it has just spoken, or when the moment isn't worth it */
  me(when, sure) {
    const R = WHEN[when], who = this.who; if (!R || !who || !this.L || (this.g.dead && when !== 'again')) return false; const [p, gap, k] = R, t = this.t; if (t - (this.last[when] ?? -1e9) < gap && !sure) return false; if (t < this.free - (k >= 2 ? 11 : 0) || this.on.some((s) => s.o.me)) return false; if (!sure && Math.random() > p * (this.g.app.net?.on && k < 2 ? 0.45 : 1)) { this.last[when] = t - gap * 0.6; return false; }
    this.last[when] = t; this.free = t + 13 + Math.random() * 9; this.quiet = 100 + Math.random() * 160; const girl = who === 2; if (k < 2 && Math.random() * ODDS < 1) { this.other(); return true; } this.play(this.draw(`me.${when}`), { me: 1, girl, v: when === 'night' || when === 'game' || when === 'cave' ? 0.62 : 0.85 }); return true;
  }
  /** the one almost nobody hears: right behind you, and the island holds its breath */
  other() { const S = this.g.sound, i = this.by?.['rare.rare']?.[0]; if (i === undefined) return; S.muffle?.frequency.setTargetAtTime(900, S.ctx.currentTime, 0.5); setTimeout(() => this.play(i, { me: 1, v: 1.25, ring: 0.31 }).then((d) => setTimeout(() => S.muffle?.frequency.setTargetAtTime(20000, S.ctx.currentTime, 1.2), (d || 3) * 1000 + 900)), 1300); const D = this.g.kit.did; D.other = (D.other || 0) + 1; this.free = this.t + 40; this.g.saveSoon = 1; }
  /** somebody else, standing at b. n: which of the four voices they have */
  from(b, who, when, o = {}) {
    if (!this.L || (b.hushT || 0) > this.t || this.on.filter((s) => !s.o.me).length > (o.loud ? 3 : 1)) return false; const p = this.g.player.pos, far = o.far || 75, d0 = Math.hypot(b.x - p.x, b.z - p.z); if (d0 > far) return false; const i = this.draw(`${who}.${when}`, who === 'scav' ? o.n : undefined); if (i < 0) return false; b.hushT = this.t + 3.2 + Math.random() * 2.5; b.talk = 1;
    const at = () => { const d = Math.hypot(b.x - p.x, b.z - p.z); return [clamp(1 - d / far) ** 1.5 * (o.v || 1.15), this.app.pan(b.x, b.z)]; }; this.play(i, { at, name: o.name, cut: 14000 / (1 + d0 / 24), mute: d0 > far * 0.8 }); if (this.g.app.net?.on) this.g.folk.tell?.({ k: 'say', b: b.id, w: when }); return true;
  }
  /** over the air */
  radio(when) { if (!this.L || this.on.length > 1) return false; const i = this.draw(`radio.${when}`); if (i < 0) return false; this.play(i, { v: this.pack() ? 0.7 : 0.45 }); this.airT = 240 + Math.random() * 260; return true; }
  pack() { return this.g.kit.worn?.pack3 || this.g.kit.has('pack3'); }
  /** is there a set close enough to hear? */
  set() { if (this.pack()) return true; const p = this.g.player.pos; for (const o of this.g.sites.live.values()) if (['station', 'mast', 'heli', 'light', 'hold'].includes(o.p.k) && Math.hypot(o.p.x - p.x, o.p.z - p.z) < 26) return true; return false; }
  /** looks around twice a second for something to say */
  update(dt, env) {
    this.t += dt; for (const s of this.on) if (s.g && s.o.at) { const [v, pan] = s.o.at(), T = this.g.sound.ctx.currentTime; s.g.gain.setTargetAtTime(v, T, 0.1); s.p?.pan.setTargetAtTime(clamp(pan, -1, 1), T, 0.08); } this.on = this.on.filter((s) => this.t < s.end + 1); this.quiet -= dt; this.airT = (this.airT ?? 90) - dt; if ((this.next -= dt) > 0 || !this.L || !this.g.sound.ctx) return; this.next = 0.5;
    const g = this.g, K = g.kit, v = K.v, W = this.was, w = g.world, N = w.climate.now, p = g.player.pos, turn = (k, x) => { const o = W[k]; W[k] = x; return o !== undefined && o !== x && x; }; if (g.dead) { W.dead = 1; return; } if (W.dead) { W.dead = 0; W.again = this.t + 2.6; } if (W.again && this.t > W.again) { W.again = 0; if (this.me('again', 1)) return; }
    if (!K.did.spoke) { if (this.t > 4) { K.did.spoke = 1; this.me('wake', 1); } return; } const say = (k) => this.me(k);
    // danger first
    let near = null, nd = 1e9, prey = 0; for (const b of g.bears.list) { if (b.st === 'dead' || b.pet || b.owned) continue; const d = Math.hypot(b.x - p.x, b.z - p.z), k = b.K; if (k.prey) { if (d < 42 && d > 9 && !k.fly && b.st === 'roam') prey = 1; } else if (!k.mild && d < 34 && d < nd) { near = b; nd = d; } }
    if (near) { const B = near.K.body, k = near.kind; if (/shark/.test(k) ? env.swim && say('water') : B === 'croc' || /croc/.test(k) ? say('croc') : /wolf|coyote|dog/.test(k + B) ? say('wolf') : B === 'bear' || /bear/.test(k) ? say('bear') : false) return; }
    if (turn('hurt', g.hp < 34 ? 1 : 0) && say('hurt')) return; if (turn('bleed', K.bleed > 0 ? 1 : 0) && say('bleed')) return;
    const F = g.folk; if (F.near && F.list.length) { const boss = F.boss; if (boss && boss.st !== 'dead') { const d = Math.hypot(boss.x - p.x, boss.z - p.z); if (d < 70 && !W.boss) { W.boss = 1; if (say('boss')) return; } if (F.did > 500 && F.alarm > 20 && say('bossfight')) return; } else if (!boss && !W.folk) { const c = F.list.some((b) => b.st !== 'dead' && Math.hypot(b.x - p.x, b.z - p.z) < 52); if (c) { W.folk = 1; if (say('people')) return; } } } else W.boss = W.folk = 0;
    // the body
    if (v.food < 12 ? say('starve') : v.food < 32 && say('hungry')) return; if (v.water < 30 && say('thirst')) return; if (v.warm < 30 && say('cold')) return; if (K.is?.has?.('hot') && say('hot')) return; if (K.ill.list().some((q) => !q.cured) && say('sick')) return;
    // the sky and the clock
    const h = g.clock % 1, part = h > 0.95 || h < 0.03 ? 'dawn' : h > 0.485 && h < 0.56 ? 'dusk' : 'x', c = turn('part', part); if (c && c !== 'x' && say(c)) return; if (N.sand > 0.45 && say('sand')) return; const sky = N.snow > 0.3 ? 'snow' : N.rain * (1 - N.sand) > 0.32 ? 'rain' : 'x', s = turn('sky', sky); if (s && s !== 'x' && env.out && say(s)) return; if (N.bolt > 0.35 && env.out && Math.random() < 0.02 && say('storm')) return; const bad = N.sand > 0.45 ? 'sand' : N.bolt > 0.35 ? 'storm' : N.snow > 0.3 ? 'snow' : 'clear', B = turn('bad', bad); if (B && this.set() && this.radio(B)) return;
    // where you are, and what you are doing
    const R = g.ride, up = !!R.up, ho = !!R.m, line = !!R.line; if (turn('up', up ? 1 : 0) && say('fly')) return; if (turn('ho', ho ? 1 : 0) && say('horse')) return; if (turn('line', line ? 1 : 0) && say('cast')) return; if (turn('fire', env.fire ? 1 : 0) && (v.warm < 60 || env.night > 0.5) && say('fire')) return;
    const cave = [...g.sites.live.values()].some((o) => (o.p.k === 'cave' || o.p.k === 'mine') && Math.hypot(o.p.x - p.x, o.p.z - p.z) < 9); if (turn('cave', cave ? 1 : 0) && say('cave')) return; const land = LAND[w.land.gen.zone(p.x, p.z)] || 'x'; if (land !== W.land) { W.landT = (W.landT || 0) + 0.5; if (W.landT > 6) { const first = W.land === undefined; W.land = land; W.landT = 0; if (!first && land !== 'x' && say(land)) return; } } else W.landT = 0;
    if (prey && !near && env.still && say('game')) return; if (env.night > 0.7 && env.out && Math.random() < 0.012 && say('night')) return; if (this.airT < 0) { this.airT = 60; if (this.set() && this.radio('chat')) return; } if (this.quiet < 0 && !near && say('idle')) return;
  }
}

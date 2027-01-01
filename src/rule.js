// What the owner and the mods can do, and the check that it really is them. Everybody's game does this check for itself:
// an order counts only when the line it came over was proved to belong to the owner, or to somebody the owner made a mod.
import { Who } from './who.js';
import { ITEM, nameOf } from './items.js';
import { TAGS } from './tags.js';
const MAY = { owner: ['state', 'kick', 'hush', 'time', 'sky', 'give', 'heal', 'send'], mod: ['state', 'kick', 'hush'] }, AWAY = 30 * 60e3; // how long somebody who was taken out stays out
export const SKIES = { clear: ['Clear', 0, { cloud: 0.1, speed: 2.6 }], cloud: ['Cloudy', 0, { cloud: 0.86, speed: 5 }], rain: ['Rain', 0.62, { cloud: 0.92 }], storm: ['Storm', 1, { bolt: 1 }], fog: ['Fog', 0, { cloud: 0.6, fog: 0.95, speed: 1.2 }] };
const fine = (v, a, b) => typeof v === 'number' && isFinite(v) && v >= a && v <= b, uidOk = (u) => typeof u === 'string' && /^[0-9A-Za-z]{22}$/.test(u);

export class Rule {
  /** app is left out for the owner's page outside the game, where nothing happens to you yourself */
  constructor(app, who) { this.app = app; this.who = who || new Who(); this.room = null; this.out = new Map(); this.hush = new Set(); this.sky = null; this.safe = false; this.loud = false; this.shut = null; this.note = ''; this.noteT = 0; this.q = Promise.resolve(); this.n = new Map(); this.who.onChange((ids) => this.changed(ids)); this.who.ready.then(() => { this.was = this.who.tag(this.who.id); this.set = 1; }); }
  get g() { return this.app?.play; }
  get rank() { return this.who.tag(this.who.id); }
  may(k, rank = this.rank) { return !!MAY[rank]?.includes(k); }
  /** somebody may not be ordered about by everybody: the owner by nobody, a mod by the owner alone */
  over(u, rank = this.rank) { const t = this.who.tag(u); return rank === 'owner' ? t !== 'owner' : rank === 'mod' ? t !== 'owner' && t !== 'mod' : false; }
  hushed(u) { return this.hush.has(u); }
  gate(u) { return !this.who.banned(u) && !((this.out.get(u) || 0) > Date.now()); }
  say(t, bad) { this.note = t; this.bad = !!bad; this.noteT = Date.now() + 5000; this.onNote?.(); }
  // ---- coming in ----
  enter(room) { this.room = room; this.hush.clear(); this.out.clear(); this.n.clear(); room.start((id, uid, d) => this.hear(id, uid, d), (id, uid) => this.greet(id, uid)); }
  quit() { this.room = null; this.hush.clear(); this.loud = false; if (this.sky && !this.who.owner) this.weather(null); }
  /** a newcomer sees every slip you hold, and from the owner or a mod how things stand */
  greet(id) { const L = this.who.show(); for (let i = 0; i < L.length; i += 40) this.room.word({ k: 'slips', L: L.slice(i, i + 40) }, id); if (this.may('state')) this.room.word({ k: 'state', ...this.state() }, id); }
  state() { const now = Date.now(), o = { out: [...this.out].filter(([, t]) => t > now).slice(0, 60).map(([u, t]) => [u, t - now]), hush: [...this.hush].slice(0, 60) }; if (this.rank === 'owner') o.sky = this.sky; return o; }
  /** one thing after another, so that a slip is read before the order that rests on it */
  hear(id, uid, d) { if (!d || typeof d !== 'object' || typeof d.k !== 'string') return; const t = Date.now(), c = this.n.get(id); if (!c || t - c[0] > 1e4) this.n.set(id, [t, 1]); else if (++c[1] > 90) return; // nobody gets to flood the others
    this.q = this.q.then(() => this.read(id, uid, d)).catch((e) => console.warn('word', e)); }
  async read(id, uid, d) {
    if (!this.room) return; if (d.k === 'slips') return this.who.learn(d.L); const rank = this.who.tag(uid); if (!this.may(d.k, rank)) return;
    if (d.k === 'state') { for (const q of Array.isArray(d.out) ? d.out.slice(0, 60) : []) if (Array.isArray(q) && uidOk(q[0]) && fine(q[1], 0, AWAY) && q[0] !== this.who.id && this.over(q[0], rank)) this.expel(q[0], q[1], true); for (const u of Array.isArray(d.hush) ? d.hush.slice(0, 60) : []) if (uidOk(u) && this.over(u, rank)) this.hush.add(u); if (rank === 'owner' && (d.sky === null || Object.hasOwn(SKIES, d.sky)) && d.sky !== this.sky) this.weather(d.sky); return; }
    if (d.u !== undefined && d.u !== '*' && (!uidOk(d.u) || (rank !== 'owner' && !this.over(d.u, rank)))) return; this.obey(d.k, d, uid);
  }
  // ---- giving orders ----
  act(k, d = {}) { if (!this.app && !this.room) { this.say('Look into a game first', 1); return false; } if (!this.may(k) || (d.u && d.u !== '*' && !['give', 'heal', 'send'].includes(k) && !this.over(d.u))) return false; this.room?.word({ k, ...d }); this.obey(k, d, this.who.id); return true; }
  async tag(u, tag, name) { const e = await this.who.write(u, { tag, name }); if (e) { this.room?.word({ k: 'slips', L: [e] }); this.say(tag ? `${name} is now ${TAGS[tag].n}` : `${name} has no tag any more`); } return !!e; }
  async ban(u, on, name) { const e = await this.who.write(u, { ban: on ? 1 : 0, name }); if (e) { this.room?.word({ k: 'slips', L: [e] }); this.say(on ? `${name} is banned` : `${name} can play again`); setTimeout(() => this.sweep(), on ? 700 : 0); } return !!e; }
  // ---- carrying them out ----
  obey(k, d, by) {
    const me = this.who.id, g = this.g, mine = d.u === me || d.u === '*', own = by === me;
    if (k === 'kick') { if (d.u === me) { this.shut = Date.now() + AWAY; this.app?.net?.leave('You were taken out of this game'); } else this.expel(d.u, AWAY); }
    else if (k === 'hush') { if (d.on) this.hush.add(d.u); else this.hush.delete(d.u); if (d.u === me) this.app?.say?.(d.on ? 'You’re muted: nobody hears you now' : 'People can hear you again'); if (own) this.say(d.on ? `${this.nameOf(d.u)} is muted for everybody` : `${this.nameOf(d.u)} can be heard again`); }
    else if (k === 'sky') { if (d.w === null || Object.hasOwn(SKIES, d.w)) { this.weather(d.w); if (own) this.say(d.w ? `${SKIES[d.w][0]} weather for everybody` : 'The weather runs by itself again'); } }
    else if (k === 'time') { if (fine(d.h, 0, 1)) { if (this.live) { const a = this.app, x = (d.h - a.hour() + 1) % 1; if (x > 0.003 && x < 0.997) { a.pass(x); if (a.net) a.net.hold = performance.now() + 1500; const w = a.world; w.jump = Math.max(w.jump || 0, 3); if (a.post) a.post.cut = 1; } } if (own) this.say('Time changed for everybody'); } }
    else if (k === 'give') { const n = d.n | 0; if (!Object.hasOwn(ITEM, d.id) || !fine(n, 1, 999)) return; if (mine && this.live) { const got = g.gain(d.id, n); if (!own && got) this.app.say(`${this.nameOf(by)} gave you${n > 1 ? ' ' + n : ':'} ${nameOf(d.id).toLowerCase()}`); } if (own) this.say(`${n > 1 ? n + ' ' : ''}${nameOf(d.id)} for ${d.u === '*' ? 'everybody' : d.u === me ? 'you' : this.nameOf(d.u)}`); }
    else if (k === 'heal') { if (mine && this.live) { this.mend(); if (!own) this.app.say(`${this.nameOf(by)} healed you`); } if (own) this.say(d.u === '*' ? 'Everybody is healed' : d.u === me ? 'You’re healed' : `${this.nameOf(d.u)} is healed`); }
    else if (k === 'send') { const mineNow = d.u === me && this.live, ok = mineNow ? this.bring(d.w) : true, N = { plane: 'A supply plane', raid: 'Raiders', hunter: 'The night hunter' }; if (!Object.hasOwn(N, d.w)) return; if (own) this.say(ok === true ? `${N[d.w]} on the way to ${d.u === me ? 'you' : this.nameOf(d.u)}` : ok, ok !== true); }
  }
  get live() { const a = this.app; return !!a && !!this.g && !!a.active?.(); }
  mend() { const g = this.g, K = g.kit; if (g.dead) g.wake(); g.hp = 100; Object.assign(K.v, { food: 100, water: 100, warm: 74, puff: 100, air: 100, wet: 0 }); K.bleed = 0; K.ill.clear(); g.bar(); g.saveSoon = 1; }
  /** a supply plane needs clear ground. Just after arriving the land further out may still be loading, so it looks again for half a minute */
  plane(n) { for (let i = 0; i < 4; i++) if (this.g.drops.call()) return true; if (n > 0) setTimeout(() => { if (this.live) this.plane(n - 1); }, 2500); return false; }
  /** true, or why not */
  bring(w) { const g = this.g; if (w === 'plane') return this.plane(12) || 'No clear ground here yet. The plane keeps looking'; if (w === 'raid') { if (g.raids.on) return 'Raiders are already there'; const b = g.raids.home(150); return b ? g.raids.begin(b) || 'The raiders found no way in' : 'Raiders need a base: a foundation with walls'; } if (w === 'hunter') { if (g.prowler.on) return 'It’s already out there'; if (!(this.app.world.night > 0.6)) return 'The hunter only comes at night'; g.prowler.come(); return true; } return 'That can’t be sent'; }
  weather(w) { this.sky = w; const C = this.app?.world?.climate; if (!C) return; if (!w) C.force(null); else { const [, v, o] = SKIES[w]; C.force(v, o); } }
  // ---- who is in ----
  nameOf(u) { const q = this.people?.().find((p) => p.uid === u); return q?.name || this.who.slip(u)?.n || (this.who.tag(u) === 'owner' ? 'The owner' : 'Somebody'); }
  expel(u, ms, quiet) { const n = this.nameOf(u); this.out.set(u, Date.now() + ms); if (!quiet) { this.say(`${n} is out of this game`); this.app?.say?.(`${n} was taken out of this game`); } setTimeout(() => this.sweep(), quiet ? 0 : 700); } // a moment, so that they hear it too
  sweep() { const R = this.room; if (!R) return; for (const id of [...R.links.keys()]) if (!this.gate(R.uid(id))) R.shun(id); }
  changed(ids) {
    const me = this.who.id, a = this.app; this.onNote?.(); if (ids.some((u) => this.who.banned(u))) { if (this.who.banned(me)) { a?.net?.leave('You can’t play with others any more: the owner has banned you'); } else setTimeout(() => this.sweep(), 700); }
    if (this.set && ids.includes(me) && a?.say && !this.who.owner) { const t = this.who.tag(me); if (t && t !== this.was) { a.say(`You have a tag now: ${TAGS[t].t}`); a.sound?.chime?.(); } else if (!t && this.was && !this.who.banned(me)) a.say('Your tag is gone'); } this.was = this.who.tag(me); a?.net?.bars?.();
  }
}

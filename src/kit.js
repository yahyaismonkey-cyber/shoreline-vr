// The person: what they carry, how they are, what they have learned and what they are trying to do. No drawing in here.
import { ITEM, RECIPES, SKILLS, PARTS, CLOTHES, PLACE, GUARD, LEARN, POCKETS, BAG, placeOf, stackOfItem, eatOf, nameOf } from './items.js';
import { PIECE, price, deal } from './pieces.js';
import { clamp, damp, lerp, smooth } from './util.js';
import { Ills } from './ills.js';
export const HARD = {
  easy: { name: 'Relaxed', keep: 1, need: 0.5, harm: 0.5, calm: 0.6, tip: 'Hunger comes slowly, animals keep to themselves, and you keep everything when you die.' },
  normal: { name: 'Normal', need: 1, harm: 1, calm: 1, tip: 'As it was meant to be. When you die, your pack stays where you fell.' },
  hard: { name: 'Hard', need: 1.45, harm: 1.5, calm: 1.25, tip: 'Hungrier, colder, and animals smell you from further off.' },
};
export const STATE = { cold: ['Freezing', 'Find a fire, a roof or a warmer coat'], hot: ['Too hot', 'Find shade or water. A hat helps'], hungry: ['Starving', 'Eat something'], dry: ['Dying of thirst', 'Drink something'], bleed: ['Bleeding', 'Use a bandage'], over: ['Overloaded', 'You can’t run. Put something down, or make a bigger bag'], wet: ['Soaked', 'You lose heat faster until you dry off'], tired: ['Out of breath', ''], air: ['Out of air', 'Get to the surface'] };
const mast = 'mast0';
export const QUESTS = [
  { id: 'wood', t: 'Gather 40 wood', d: 'Pick up sticks and driftwood along the beach, or break branches off a tree with your bare hands.', num: (k) => [k.did.wood || 0, 40], xp: 25 },
  { id: 'meal', t: 'Eat and drink', d: 'Coconuts lie under the palms and do both. The falls inland have fresh water: scoop it up in your hand.', num: (k) => [(k.did.eat ? 1 : 0) + (k.did.drink ? 1 : 0), 2], xp: 25 },
  { id: 'axe', t: 'Get a stone axe', d: 'Someone left one near the camp. Or make one: take a stick and a stone from your left hip, hold them together and bind them. It’s in your pack under Craft, too.', num: (k) => [k.n.axeS || k.n.axeI || k.n.axeC ? 1 : 0, 1], xp: 30 },
  { id: 'hunt', t: 'Bring down your first game', d: 'Geese feed on the beach by the camp and deer graze the meadow above it. Crouch, go slowly, and keep the wind in your face. A thrown spear or an arrow will do it.', num: (k) => [k.did.game ? 1 : 0, 1], xp: 40 },
  { id: 'home', t: 'Build somewhere to sleep', d: 'Lay a foundation, put up walls and a roof, then craft a bed. If you die, you wake up in it.', num: (k) => [k.did.bed ? 1 : 0, 1], xp: 60 },
  { id: 'cook', t: 'Cook a meal', d: 'Make a campfire and strike two stones over it until it catches. Then hunt, fish or set a snare, and hold what you get over the flames on a stick.', num: (k) => [k.did.cook ? 1 : 0, 1], xp: 40 },
  { id: 'raft', t: 'Sail to the mainland', d: 'Craft a raft and launch it from the north beach. Land is four hundred metres away, straight ahead.', num: (k) => [k.did.mainland ? 1 : 0, 1], xp: 80, at: 'tail2' },
  { id: 'mast', t: 'Reach Signal Hill', d: 'There is a radio mast on a hill in the grassland, three kilometres north. Follow the trails and look for shelter on the way.', num: (k) => [k.did.mast ? 1 : 0, 1], xp: 100, at: mast },
  { id: 'parts', t: 'Find the four radio parts', d: 'A coil at White Station, a battery in the Iron Hulk, a crystal in Blue Hollow and an antenna on the Black Skid. Take a warm coat.', num: (k) => [PARTS.filter((p) => k.n[p]).length, 4], xp: 200, at: { coil: 'station0', battery: 'hulk0', crystal: 'cave0', antenna: 'heli2' } },
  { id: 'radio', t: 'Repair the radio', d: 'Bring all four parts to the hut at the foot of the mast on Signal Hill.', num: (k) => [k.did.radio ? 1 : 0, 1], xp: 150, at: mast },
  { id: 'dawn', t: 'Be on Signal Hill at dawn', d: 'Somebody answered. A plane will pass over at first light. Be there, and be seen.', num: (k) => [k.did.plane ? 1 : 0, 1], xp: 300, at: mast },
];
export class Kit {
  constructor() { this.on = {}; this.ill = new Ills(); this.fresh(); }
  fresh() { this.n = {}; this.slots = []; this.v = { food: 82, water: 74, warm: 70, puff: 100, air: 100, wet: 0 }; this.bleed = this.heal = this.sip = this.foul = 0; this.gun = {}; this.jaws = 0; this.ill.clear(); this.xp = 0; this.lvl = 1; this.pts = 0; this.sk = {}; this.worn = {}; this.day = 1; this.did = {}; this.q = 0; this.kills = 0; this.done = 0; this.is = new Set(); this.know = {}; deal.k = 1; }
  get sick() { return this.ill.any; }
  has(id, n = 1) { return (this.n[id] || 0) >= n; }
  s(id) { return this.sk[id] || 0; }
  get hard() { return HARD[this.level || 'normal']; }
  add(id, n = 1) { this.n[id] = (this.n[id] || 0) + n; if (this.n[id] <= 0) { delete this.n[id]; delete this.worn[id]; } if (n > 0) { this.did[id] = (this.did[id] || 0) + n; if (CLOTHES.includes(id)) this.wear(id, true); } }
  // ---- what you wear, one thing in each place, and what that lets you carry ----
  /** put it on. better: only if it beats what is there now */
  wear(id, better) { const p = placeOf(id); if (!p || !this.has(id)) return false; const L = PLACE[p][1], on = L.find((q) => this.worn[q]); if (better && on && L.indexOf(on) >= L.indexOf(id)) return false; for (const q of L) delete this.worn[q]; this.worn[id] = 1; return true; }
  at(p) { return PLACE[p][1].find((q) => this.worn[q]) || null; }
  /** how much of a blow gets through. i: 0 for teeth and claws, 1 for bullets and splinters */
  shield(i = 0) { let k = 1; for (const id in GUARD) if (this.worn[id]) k *= 1 - GUARD[id][i]; return k; }
  get cap() { return POCKETS + (BAG[this.at('back')] || 0); }
  /** places taken: things of a kind lie in stacks */
  get used() { let u = 0; for (const id in this.n) if (ITEM[id] && this.n[id] > 0) u += Math.ceil((this.n[id] - (this.worn[id] ? 1 : 0)) / stackOfItem(id)); return u; }
  /** how many more of these fit */
  room(id) { if (ITEM[id]?.[1] === 'part' || id === 'relic') return 1e6; const s = stackOfItem(id), n = (this.n[id] || 0) - (this.worn[id] ? 1 : 0), p = placeOf(id), free = this.cap - this.used, more = BAG[id] ? Math.max(0, BAG[id] - (BAG[this.at('back')] || 0)) : 0; return Math.max(0, free) * s + (n > 0 ? (s - n % s) % s : 0) + (p && !this.has(id) && (!this.at(p) || more) ? 1 : 0); }
  // ---- blueprints ----
  knows(id) { return !LEARN[id] || !!this.know[id]; }
  /** what you could learn next: everything that comes before it is known */
  next(id) { const L = LEARN[id]; return !!L && !this.know[id] && (!L.need || !!this.know[L.need]); }
  can(c) { return Object.entries(c).every(([k, v]) => this.has(k, v)); }
  pay(c) { for (const [k, v] of Object.entries(c)) this.add(k, -v); }
  cost(r) { return r.piece ? price(r.id, 0) : r.cost; }
  // ---- learning ----
  need(l = this.lvl) { return Math.round(70 * l ** 1.35 / 10) * 10; }
  learn(n) { this.xp += n; while (this.xp >= this.need()) { this.xp -= this.need(); this.lvl++; this.pts++; this.on.level?.(this.lvl); } }
  skill(id) { if (this.s(id) >= 3) return false; if (this.pts > 0) this.pts--; else if (this.has('relic')) this.add('relic', -1); else return false; this.sk[id] = this.s(id) + 1; if (id === 'craft') deal.k = 1 - this.s('craft') * 0.1; return true; }
  // ---- eating ----
  eat(id) { const e = eatOf(id); if (!e || !this.has(id)) return null; const v = this.v; this.add(id, -1); v.food = clamp(v.food + (e.food || 0), 0, 100); v.water = clamp(v.water + (e.water || 0), 0, 100); v.warm = clamp(v.warm + (e.warm || 0), 0, 100); this.heal += e.hp || 0; if (e.bleed) { this.bleed = 0; this.ill.t.open = 0; } let cured = false; if (e.cure) cured = this.ill.cure(e.cure, e.weak); if (e.food) this.did.eat = 1; if (e.water > 5) this.did.drink = 1; let ill = false; if (e.sick && this.s('gut') < 3 && Math.random() < e.sick) { this.ill.catch('gut', 0.2); ill = true; } return { ill, cured }; }
  /** foul: still water, straight from the swamp */
  drink(n = 34, foul = false, k = 1) { this.v.water = clamp(this.v.water + n, 0, 100); this.did.drink = 1; if (foul && this.s('gut') < 3 && Math.random() < 0.34 * k * this.hard.need ** 0.5) { this.ill.catch('gut', 0.15); return true; } return false; }
  best() { const v = this.v, L = ['stew', 'steak', 'fishc', 'beans', 'roast', 'jerky', 'coconut', 'corn', 'pear', 'berries', 'mushroom'].filter((i) => this.n[i]); if (!L.length) return null; const lack = 100 - v.food, dry = v.water < v.food; return L.sort((a, b) => { const f = (i) => { const e = eatOf(i); return -Math.abs(lack - (e.food || 0)) + (dry ? (e.water || 0) * 1.5 : 0); }; return f(b) - f(a); })[0]; }
  // ---- how it goes from one moment to the next. Returns health lost or won ----
  tick(dt, e) {
    const v = this.v, H = this.hard, gut = 1 - [0, 0.15, 0.3, 0.4][this.s('gut')], b = e.biome, IS = this.is; IS.clear();
    // warmth: 70 is comfortable
    let T = 72 - b[5] * 66 - e.night * 17 * (1 - b[2] * 0.5) + b[6] * 14 - (e.out ? e.storm * 9 + clamp(((e.sky?.speed ?? 3) - 5) / 12) * 9 : 0) - clamp((e.h - 110) / 90) * 14; const sun = b[1] * (1 - e.night) * (e.h > 3 ? 1 : 0) * (e.out ? 1 : 0.2) * (1 - e.storm); this.deg = e.sky ? e.sky.deg : 24 + (T - 72 + sun * 34 + b[2] * 9) * 0.45; /* the air itself, for a thermometer */ T += sun * 38 * (this.worn.hat ? 0.45 : 1); v.wet = clamp(v.wet + (e.swim ? 60 : e.storm > 0.15 && e.out && b[1] < 0.5 && (e.sky ? e.sky.snow < 0.5 : b[5] < 0.5) ? 0.8 + e.storm * 1.8 : e.fire ? -9 : -1.6) * dt, 0, 100); if (v.wet > 4) T -= v.wet * 0.3 * (1 - sun * 0.8) * (T < 80 ? 1 : 1.3); if (T < 60) { let up = (this.worn.coat ? 58 : 0) + (this.at('chest') ? 8 : 0) + (this.worn.helmet ? 3 : 0); T = Math.min(66, T + up); T = 66 - (66 - T) * (1 - this.s('warm') * 0.333); } if (e.torch) T += 9; if (!e.out) T += T < 60 ? 15 : 0; if (e.fire) T = Math.max(T, 78, Math.min(T + 45, 86)); if (e.lava) T += 60;
    v.warm = damp(v.warm, clamp(T, 0, 118), T > v.warm ? (e.fire ? 0.16 : 0.05) : 0.02 + clamp(40 - T, 0, 40) * 0.0007, dt * H.need ** 0.5); const cold = v.warm < 24, hot = v.warm > 92; if (cold) IS.add('cold'); if (hot) IS.add('hot'); if (v.wet > 45) IS.add('wet'); if ((this.heavy = this.used > this.cap)) IS.add('over');
    v.food = clamp(v.food - dt * 0.058 * H.need * gut * (e.run ? 1.7 : 1) * (cold ? 1.5 : 1) * (this.ill.l.gut ? 1.35 : 1), 0, 100); v.water = clamp(v.water - dt * 0.082 * H.need * gut * (e.run ? 1.7 : 1) * (hot ? 2.6 : 1 + sun * 0.5), 0, 100);
    const long = 1 + this.s('lung') * 0.34; v.puff = clamp(v.puff + (e.run ? -9.5 / long : e.still ? 19 : 13) * (v.food < 12 || v.water < 12 ? (e.run ? 1.5 : 0.6) : 1) * (e.run ? 1 + this.ill.fx.weak * 0.7 : 1 - this.ill.fx.weak * 0.6) * dt, 0, 100); if (v.puff < 1) this.blown = true; if (v.puff > 26) this.blown = false; if (this.blown) IS.add('tired');
    v.air = clamp(v.air + (e.under ? -dt * 3.6 / long : dt * 45), 0, 100);
    let hp = 0; if (v.food <= 0) { hp -= 0.5; IS.add('hungry'); } if (v.water <= 0) { hp -= 0.8; IS.add('dry'); } if (cold) hp -= 0.55 * (1 - v.warm / 24) + 0.15; if (hot && v.warm > 104) hp -= 0.7; if (e.lava) hp -= 4; if (v.air <= 0) { hp -= 14; IS.add('air'); } hp *= H.harm; if (this.bleed > 0) { this.bleed -= dt; hp -= 1.1 * H.harm; IS.add('bleed'); } const ail = this.ill.tick(dt, { rnd: Math.random, t: (this.age = (this.age || 0) + dt), ...e, mask: this.worn.mask }, v, this.bleed, H); hp -= ail * H.harm; if (ail > 0) IS.add('sick');
    if (this.heal > 0) { const q = Math.min(this.heal, dt * 5); this.heal -= q; return hp * dt + q; } if (e.calm > 7 && v.food > 18 && v.water > 18 && !cold && !this.bleed && this.ill.fx.heal) hp += e.fire ? 2.6 : 0.9; return hp * dt;
  }
  /** everything wrong with you, worst last to be dealt with: [name, what to do, how bad] */
  troubles() { return [...[...this.is].filter((s) => STATE[s]).map((s) => [...STATE[s], s === 'tired' || s === 'wet' ? 0 : s === 'over' ? 1 : 2]), ...this.ill.list().map((q) => [q.name, q.help, q.cured ? 0 : q.s + 1])]; }
  why() { const I = this.is; return I.has('air') ? 'drown' : I.has('dry') ? 'thirst' : I.has('cold') ? 'cold' : I.has('hungry') ? 'hunger' : I.has('bleed') ? 'bled' : I.has('hot') ? 'heat' : I.has('sick') ? 'sick' : null; }
  // ---- what next ----
  get quest() { return QUESTS[this.q]; }
  check() { let any = false; while (this.quest) { const [a, b] = this.quest.num(this); if (a < b) break; const q = this.quest; this.q++; any = true; this.learn(q.xp); this.on.quest?.(q); } return any; }
  goals() { const q = this.quest; if (!q?.at) return []; if (typeof q.at === 'string') return [q.at]; return Object.entries(q.at).filter(([p]) => !this.n[p]).map(([, s]) => s); }
  save() { const { n, v, bleed, sip, foul, gun, jaws, xp, lvl, pts, sk, worn, day, did, q, kills, done, level, slots, know, eggs, gnome, scored } = this, r = {}; for (const k in v) r[k] = Math.round(v[k] * 10) / 10; return { n, v: r, bleed, ill: this.ill.save(), sip, foul, gun, jaws, xp, lvl, pts, sk, worn, day, did, q, kills, done, level, slots, know, eggs, gnome, scored, qv: 3 }; }
  restore(d) { this.ill.restore(d.ill); if (d.sick > 0) this.ill.catch('gut', 0.3); for (const id in d.gun || {}) if (d.gun[id] && typeof d.gun[id].c === 'number') this.gun[id] = { c: clamp(d.gun[id].c, 0, 100), m: Math.max(0, d.gun[id].m | 0), ...(d.gun[id].open ? { open: 1 } : {}), ...(d.gun[id].out ? { out: 1 } : {}) }; for (const k of ['foul', 'jaws', 'bleed', 'sip', 'xp', 'lvl', 'pts', 'day', 'q', 'kills', 'done', 'gnome', 'scored']) if (typeof d[k] === 'number' && isFinite(d[k])) this[k] = d[k]; if (!d.qv && this.q > 2) this.q++; if (HARD[d.level]) this.level = d.level; for (const k of ['sk', 'worn', 'did']) Object.assign(this[k], d[k]); this.eggs = { ...(d.eggs || {}) }; for (const id in LEARN) if (d.know ? d.know[id] : this.did[id]) this.know[id] = 1; for (const k in d.n || {}) if (ITEM[k] && d.n[k] > 0) this.n[k] = +d.n[k]; for (const p in PLACE) { const L = PLACE[p][1].filter((q) => this.worn[q] && this.n[q] > 0); for (const q of PLACE[p][1]) delete this.worn[q]; if (L.length) this.worn[L.at(-1)] = 1; } this.slots = Array.isArray(d.slots) ? d.slots.slice(0, 120).map((x) => (ITEM[x] ? x : null)) : []; for (const k in this.v) if (typeof d.v?.[k] === 'number') this.v[k] = d.v[k]; deal.k = 1 - this.s('craft') * 0.1; }
}

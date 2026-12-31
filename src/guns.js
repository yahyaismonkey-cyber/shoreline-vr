// Guns: three of them. Most people who land here never hold one. They are loud, and only as good as the rounds you have managed to find.
import * as THREE from 'three';
import { fistOf } from './grips.js';
import { GUN_AT, nameOf } from './items.js';
import { clamp, damp, lerp, smooth } from './util.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), HP = Math.PI / 2, R1 = new THREE.Quaternion(), A2 = V(), ARM = [-0.5, -0.62, 0.6];
// at and eye: where the gun sits in view, held loosely and aimed. two: steadied by the other hand
export const GUN = {
  // not a gun at all, but it is loaded, aimed and fired like one. Quiet, and its bolt takes time to get there
  xbow: { name: 'Crossbow', ammo: 'bolt', mag: 1, dmg: 150, n: 1, rate: 0.45, load: 2.5, hip: 0.018, aim: 0.0025, far: 90, fade: [80, 90], kick: 0.3, heard: 9, wear: 0, head: 1.8, fov: 46, muzzle: [0, 0.0452, -0.5], at: [0.15, -0.185, -0.4], eye: [0, -0.0608, -0.37], two: 1, len: 1, port: [0, 0.05, -0.15], bow: 1, down: 0.55 },
  pistol: { name: 'Pistol', ammo: 'ammo9', mag: 15, dmg: 60, n: 1, rate: 0.2, load: 1.6, hip: 0.024, aim: 0.0045, far: 110, fade: [40, 110], kick: 0.5, heard: 95, wear: 0.6, head: 1.7, fov: 54, muzzle: [0, 0.068, -0.15], at: [0.11, -0.138, -0.36], eye: [0, -0.0822, -0.44], two: 0, port: [0.012, 0.075, -0.04] },
  // each: loaded one at a time, and you can stop halfway to shoot
  shotgun: { name: 'Pump shotgun', ammo: 'shell', mag: 5, dmg: 24, n: 9, rate: 0.72, load: 0.62, each: 1, hip: 0.05, aim: 0.034, far: 55, fade: [9, 38], kick: 1.25, heard: 140, wear: 1.3, head: 1.25, fov: 56, muzzle: [0, 0.057, -0.655], at: [0.16, -0.21, -0.36], eye: [0, -0.0885, -0.27], two: 1, len: 1, port: [0.016, 0.055, -0.08] },
  // what the Warden carries. Nothing else on the island comes close
  burst: { name: 'Firebreak', ammo: 'ammoA', mag: 40, dmg: 95, n: 1, rate: 0.075, auto: 1, load: 2.3, hip: 0.03, aim: 0.0032, far: 320, fade: [140, 320], kick: 0.34, heard: 190, wear: 0.12, head: 1.9, fov: 44, muzzle: [0, 0.066, -0.56], at: [0.165, -0.205, -0.45], eye: [0, -0.133, -0.4], two: 1, len: 1, port: [0.02, 0.075, -0.06] },
  rifle: { name: 'Hunting rifle', ammo: 'ammo7', mag: 5, dmg: 210, n: 1, rate: 1.25, load: 2.6, hip: 0.034, aim: 0.0004, far: 420, fade: [260, 420], kick: 1.05, heard: 210, wear: 1.6, head: 2.2, fov: 13, scope: 1, muzzle: [0, 0.051, -0.93], at: [0.16, -0.2, -0.36], eye: [0.007, -0.088, -0.24], two: 1, len: 1, port: [0.012, 0.06, -0.1] },
};
export const IDS = Object.keys(GUN), MEND = { iron: 4, scrap: 6, cloth: 1 }, AMMO = Object.fromEntries(IDS.map((i) => [GUN[i].ammo, i]));
// what has moved in round each gun: by the land it is in
const KEEP = [['bear', 1], ['coyote', 3], ['bear', 1], ['wolf', 3], ['black', 2], ['snow', 3], ['cinder', 2], ['black', 2]];
const TR = 28;
export class Guns {
  constructor(play) {
    this.g = play; this.id = null; this.a = this.k = this.cd = this.rl = this.sl = this.back = 0; this.ct = 9; this.ft = 0; this.want = false; this.jam = false; this.kept = new Map(); const w = play.world;
    // the flash: a ragged star, bright for a twentieth of a second
    const P = []; for (let k = 0; k < 3; k++) { const a = k * 1.05; for (let i = 0; i < 9; i++) { const q = i / 9 * 6.283 + a, l = 0.1 + ((i * 7 + k * 5) % 5) * 0.022, z = -0.05 * k; P.push(0, 0, -0.02 + z, Math.cos(q - 0.2) * 0.025, Math.sin(q - 0.2) * 0.025, z, Math.cos(q) * l, Math.sin(q) * l, -0.05 + z); } P.push(-0.022, 0, 0, 0.022, 0, 0, 0, 0, -0.34, 0, -0.022, 0, 0, 0.022, 0, 0, 0, -0.34); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    this.star = new THREE.Mesh(G, new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.6, 0.8), side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); this.star.visible = false; this.star.layers.set(4); this.star.frustumCulled = false; play.scene.add(this.star); this.lamp = { x: 0, y: 0, z: 0, color: '#ffb25a', power: 90, dist: 26 };
    // tracers and smoke
    this.tr = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 5).rotateX(HP).translate(0, 0, -0.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.5, 0.8), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), TR); this.air = []; this.tr.layers.set(4); this.tr.count = 0; this.tr.frustumCulled = false; play.scene.add(this.tr); this.tt = 0;
  }
  get K() { return this.g.kit; }
  /** loading by hand, in the headset: or nothing */
  get by() { const l = this.g.app.vr?.loader; return l?.on ? l : null; }
  /** throw out the empty case */
  eject(c = this.id === 'shotgun' ? [0.0205, 0.06, '#b0342a'] : [0.012, 0.052, '#d9aa4a']) { if (!this.spent || !this.id) return; this.spent = 0; this.g.grit.shell(V(...GUN[this.id].port).applyMatrix4(this.g.tool.matrixWorld), V(1, 0.25, 0.35).transformDirection(this.g.tool.matrixWorld), c); }
  get owned() { return IDS.filter((i) => this.K.has(i)); }
  /** the ones that go off with a bang */
  get real() { return this.owned.filter((i) => !GUN[i].bow); }
  st(id = this.id) { return (this.K.gun[id] ||= { c: 100, m: 0 }); }
  /** the gun in hand, or the next one along */
  hold(next, id) { const L = this.owned; if (!L.length) { this.id = null; return null; } if (id && L.includes(id)) this.id = id; else if (!L.includes(this.id)) this.id = L[L.length - 1]; else if (next) this.id = L[(L.indexOf(this.id) + 1) % L.length]; this.rl = this.a = 0; this.jam = false; this.cd = 0.25; return this.id; }
  /** metres a second out of the barrel. They drop, they slow, and the wind carries them */
  speed(id = this.id) { return { pistol: 360, shotgun: 390, rifle: 800, burst: 740 }[id] || 360; }
  rounds() { return this.id ? this.K.n[GUN[this.id].ammo] || 0 : 0; }
  /** what to show while a gun is out: rounds in it, rounds left, anything wrong */
  words() { const G = GUN[this.id], s = this.st(), left = this.rounds(), how = 'left trigger'; if (G.bow) return [s.m ? 'Loaded' : 'Not loaded', `${left} bolt${left === 1 ? '' : 's'} left`, this.rl ? 'Drawing the string' : this.by ? this.by.words() : !s.m ? (left ? `Load it: ${how}` : 'You need bolts') : '', !s.m]; return [`${s.m} of ${G.mag}`, `${left} more ${nameOf(G.ammo).toLowerCase()}`, s.c <= 0 ? 'Worn out. Mend it at a workbench' : this.jam && !this.by ? `Jammed: ${how}` : this.rl ? 'Loading' : this.by ? this.by.words() || (s.c < 35 ? 'Badly worn. It may jam' : '') : !s.m ? (left ? `Empty: ${how}` : 'Empty') : s.c < 35 ? 'Badly worn. It may jam' : '', !!(this.jam || !s.m || s.c <= 0)]; }
  load() { const G = GUN[this.id], s = this.st(), S = this.g.sound; if (!G || this.rl) return; if (s.c <= 0) { S.no(); return; } if (this.jam) { this.clearing = 1; this.rl = this.rt = 1; S.rack(); return; } if (s.m >= G.mag) return; if (!this.rounds()) { S.no(); this.g.say(`No ${nameOf(G.ammo).toLowerCase()} left`); return; } this.clearing = 0; this.rl = this.rt = G.load * (s.c < 35 ? 1.25 : 1); if (G.bow) S.creak(); else { S.rack(); S.click(0.8); } }
  loaded() { const G = GUN[this.id], s = this.st(); this.rl = 0; delete s.open; delete s.out; if (G.bow) this.g.sound.click(0.9); else if (!G.each) this.g.sound.rack(1); if (this.clearing) { this.jam = false; this.clearing = 0; return; } const n = Math.min(G.each || G.mag, G.mag - s.m, this.rounds()), dry = !s.m; s.m += n; this.K.add(G.ammo, -n); if (G.each) { this.dry ||= dry; if (s.m < G.mag && this.rounds()) { this.rl = this.rt = G.load; this.g.sound.click(0.7); } else if (this.dry) { this.dry = 0; this.ct = 0.1; } } else if (G.scope) this.ct = 0.4; this.g.bar(); this.g.saveSoon = 1; this.g.app.vr.pulse?.(this.g.app.vr.hand(1), 0.6, 60); }
  /** o: the eye, or the muzzle in a headset. d: where it points. steady: 0 to 1. Returns true if it went off */
  fire(o, d, steady = this.a) {
    const g = this.g, G = GUN[this.id], S = g.sound; if (!G || this.cd > 0 || g.dead) return false; if (this.rl) { if (G.len && this.st().m && !this.clearing) this.rl = 0; else return false; } const s = this.st(); if (s.c <= 0 || this.jam) { S.dry(); this.cd = 0.3; if (s.c <= 0) g.say('Worn out. Mend it at a workbench'); return false; } if (this.by && (!s.m || !this.by.ready())) { S.dry(); this.cd = 0.3; const w = this.by.words(); if (w) g.app.vr.feed(w); return false; } if (!s.m) { S.dry(); this.cd = 0.3; if (this.rounds()) this.load(); else g.app.voices?.me('empty'), g.say(`No ${nameOf(G.ammo).toLowerCase()} left`); return false; }
    if (s.c < 35 && Math.random() < (35 - s.c) / 35 * 0.22 + 0.02) { this.jam = true; S.dry(); S.rack(); this.cd = 0.4; g.say('Jammed'); return false; }
    s.m--; this.by?.shot(this.id); if (!G.bow) g.app.net?.did('sh'); s.c = Math.max(0, s.c - G.wear); this.cd = G.auto ? Math.max(this.cd, -0.017) + G.rate : G.rate; this.k = Math.min(1.4, this.k + G.kick); this.ft = 0.05; this.ct = 0; this.spent = 1; this.dry = 0; this.turn = Math.random() * 6; if (!G.bow) S.shot(this.id); const run = g.app.running ? 0.03 : 0, wob = this.K.ill.fx.sway * 0.012, sp = (G.hip * (1 - steady) + G.aim * steady + run + wob) * (g.player.low ? 0.7 : 1), up = V(0, 1, 0), X = V().crossVectors(d, up).normalize(), Y = V().crossVectors(X, d), mz = this.muzzle; if (G.bow) { this.ft = this.spent = 0; const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * sp, to = o.clone().addScaledVector(d, 45).addScaledVector(X, Math.cos(a) * r * 45).addScaledVector(Y, Math.sin(a) * r * 45 + 1.1), from = mz && mz.distanceTo(o) < 1.6 ? mz.clone() : o.clone(); g.ride.shoot(from, to.sub(from), 1, G.dmg * (1 + this.K.s('arm') * 0.05), 'bolt'); g.bears.noise(g.player.pos.x, g.player.pos.z, G.heard, 1); this.K.did.shot = 1; g.bar(); g.saveSoon = 2; return true; }
    const from = mz && mz.distanceTo(o) < 1.6 ? mz : o, sh = { n: 0 }; for (let i = 0; i < G.n; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * sp, e = d.clone().addScaledVector(X, Math.cos(a) * r).addScaledVector(Y, Math.sin(a) * r).normalize(); /* sights are set for a hundred metres */ const v = this.speed(), zero = G.scope ? 150 : G.auto ? 120 : 45; e.y += 4.905 * zero / (v * v); this.air.push({ G, id: this.id, p: o.clone(), v: e.normalize().multiplyScalar(v), from: from.clone(), gone: 0, sh }); }
    this.fly(1 / 50); if (mz) g.grit.smoke(mz, d, G.n > 1 ? 1.4 : this.id === 'rifle' ? 1.2 : 0.8);
    g.bears.noise(g.player.pos.x, g.player.pos.z, G.heard, g.player.low ? 0.8 : 1); g.bar(); g.saveSoon = 2; return true;
  }
  /** rounds in the air, a step at a time: gravity, drag and wind on every one */
  fly(dt) {
    if (!this.air.length) return; const g = this.g, w = g.world, S = g.sound, W = w.wind, hits = new Map(), M = new THREE.Matrix4(), q = new THREE.Quaternion(); let n = 0;
    for (let i = this.air.length; i--;) {
      const b = this.air[i], G = b.G, k = 0.42 * dt; b.v.x += ((W?.x || 0) - b.v.x) * k; b.v.y -= 9.81 * dt + b.v.y * k; b.v.z += ((W?.z || 0) - b.v.z) * k; const L = b.v.length() * dt, d = b.v.clone().normalize(), h = this.ray(b.p, d, L), lo = g.loose.p.ray(b.p, d, h.t), t = lo ? lo.t : h.t, at = b.p.clone().addScaledVector(d, t), far = b.gone + t, wet = w.level(at.x, at.z); let end = far > G.far;
      if (lo) { end = true; const j = { pistol: 5, shotgun: 7, rifle: 16, burst: 9 }[b.id] || 6; g.loose.hit(lo.b, at, d, G.dmg, j * 1.6); if (far < 45) S.thock(lo.b.sound === 'wood' ? 'wood' : 'stone', 1 - far / 50); }
      else if (h.bear) { end = true; const e = hits.get(h.bear) || { n: 0, at, head: false, d }; e.n += G.dmg * (1 - 0.82 * smooth(G.fade[0], G.fade[1], far)) * (h.head ? G.head : h.heart ? 1.25 : 1); e.head ||= h.head; e.at = at; hits.set(h.bear, e); }
      else if (h.t < L - 1e-3) { end = true; if (b.sh.n++ < 4) { g.burst(at, h.tree ? '#d8b98c' : h.rock || h.ore || h.solid ? '#c9c2b6' : '#a8926c', G.n > 1 ? 4 : 9); if (far < 45) S.thock(h.tree ? 'wood' : 'stone', 1 - far / 50); } }
      else if (wet > -1e8 && at.y < wet) { end = true; if (b.sh.n++ < 3) g.app.splash?.(V(at.x, wet, at.z), 0.3); }
      const c = at.clone().sub(b.from), l = c.length(); if (l > 3 && n < TR) { q.setFromUnitVectors(V(0, 0, -1), c.divideScalar(l)); this.tr.setMatrixAt(n++, M.compose(b.from.clone().addScaledVector(c, b.gone ? 0 : 0.8), q, V(1, 1, Math.max(0.1, Math.min(l, 130) - 0.8)))); } b.from.copy(at); b.p.copy(at); b.gone = far; if (end) this.air.splice(i, 1);
    }
    this.tr.count = n; this.tr.instanceMatrix.needsUpdate = true; this.tt = 0.05; for (const [b, h] of hits) { b.blow = { d: h.d, at: h.at, j: clamp(h.n * 0.45, 10, 160) }; g.wound(b, h.n, h.at, h.head); this.K.did.shot = 1; }
  }
  // the first thing a round would meet: something living, a tree, a rock, a wall or the ground
  ray(o, d, far) {
    const g = this.g, w = g.world; let h = g.target(o, d, far, true) || { t: far }; const p = g.bases.hitPart(o, d, Math.min(h.t, 60)); if (p && p.t < h.t) h = { t: p.t, solid: 1 };
    for (let t = 0.7; t < h.t; t += t < 60 ? 0.45 : 2) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (y < w.land.height(x, z)) return { t: t - 0.2, ground: 1 }; if (t < 90 && w.solid(x, y, z)) return { t, solid: 1 }; } return h;
  }
  /** the parts that work by themselves: the slide, the pump, the bolt. Leaves how far the pump has come back in this.back, for the hand that works it */
  cycle(dt) {
    const g = this.g, P = g.inhand.part, was = this.ct, t = (this.ct += dt), G = GUN[this.id], past = (x) => was < x && t >= x, out = (c) => { if (this.spent && this.id) { this.spent = 0; g.grit.shell(V(...G.port).applyMatrix4(g.tool.matrixWorld), V(1, 0.25, 0.35).transformDirection(g.tool.matrixWorld), c); } }, bump = (a, b, c, e) => smooth(a, b, t) * (1 - smooth(c, e, t)); this.back = 0; const L = this.by, lk = L ? L.k : 0, S0 = this.id ? this.st() : {};
    if (P.slide) { const shut = (S0.m > 0 || this.clearing) && !S0.open, to = t < 0.05 || !shut ? 0.027 : 0; this.sl = to > this.sl ? Math.min(to, this.sl + dt * 1.6) : Math.max(to, this.sl - dt * 0.6); P.slide.position.z = Math.max(this.sl, lk * 0.031); if (past(0.03)) out([0.0099, 0.019, '#d9aa4a']); }
    if (P.carrier) { P.carrier.position.z = Math.max(lk, (this.st().m > 0 && !S0.open) || this.rl ? smooth(0, 0.014, t) * (1 - smooth(0.024, 0.062, t)) : 1) * 0.05; if (past(0.016)) out([0.0095, 0.045, '#d9aa4a']); const r = this.rl && !this.clearing ? 1 - this.rl / this.rt : 0, d = smooth(0.12, 0.3, r) * (1 - smooth(0.55, 0.74, r)); P.mag.position.set(0, -0.26 * d, 0.07 * d); P.mag.rotation.x = -0.35 * d; P.mag.visible = d < 0.97 && !S0.out; }
    if (P.fore && L && !this.rl) { this.back = lk * 0.088; P.fore.position.z = this.back; } else if (P.fore) { this.back = bump(0.16, 0.29, 0.34, 0.47) * 0.088; P.fore.position.z = this.back; if (past(0.17)) g.sound.rack(); if (past(0.27)) out([0.0205, 0.06, '#b0342a']); if (past(0.44)) g.sound.click(0.9); }
    if (this.id === 'xbow') { const s = this.st(), p = this.rl ? 1 - this.rl / this.rt : 0; if (this.rl) { const k = smooth(0.2, 0.7, p); if (Math.floor(k * 5) > Math.floor((this.sp || 0) * 5)) g.sound.creak(); this.sp = k; } else this.sp = L ? (s.m || s.open ? 1 : Math.max(lk, (this.sp || 0) - dt * 45)) : s.m ? 1 : Math.max(0, (this.sp || 0) - dt * 45); g.inhand.span(this.sp, s.m > 0 || p > 0.86, this.cd > 0 && !this.rl ? 1 : 0); return; }
    if (P.bolt) { const hand = L && !this.rl, a = (hand ? smooth(0, 0.3, lk) : bump(0.3, 0.42, 0.84, 0.95)) * 1.15, z = (hand ? smooth(0.3, 1, lk) : bump(0.42, 0.56, 0.64, 0.8)) * 0.078, y = 0.0507; P.bolt.rotation.z = a; P.bolt.position.set(y * Math.sin(a), y - y * Math.cos(a), z); if (hand) return; if (past(0.33)) g.sound.rack(); if (past(0.55)) out([0.012, 0.052, '#d9aa4a']); if (past(0.8)) g.sound.click(0.9); }
  }
  /** the gun in view. h: the hand that holds it */
  pose(dt, bob, draw) {
    const g = this.g, G = GUN[this.id], h = g.held, T = g.tool; if (!G) return; const a = smooth(0, 1, this.a), r = this.rl ? Math.sin(Math.PI * clamp(1 - this.rl / this.rt)) ** 0.7 : 0, run = (this.run = damp(this.run || 0, g.app.running && !this.want ? 1 : 0, 8, dt)), k = this.k * (this.id === 'pistol' ? 1 : 0.8), t = g.world.t, sway = (1 - a * 0.75) * (1 + g.kit.ill.fx.sway * 2);
    const E = new THREE.Euler(k * 0.16 - r * (G.bow ? 0.3 : 0.42) - run * 0.28 + Math.sin(t * 0.9) * 0.004 * sway, run * 0.62 + r * 0.25 + Math.sin(t * 0.63) * 0.005 * sway, r * 0.42 - run * 0.2, 'YXZ'), Q = new THREE.Quaternion().setFromEuler(E), P = V(...G.at).lerp(V(...G.eye), a);
    P.x += Math.cos(bob * 0.5) * 0.007 * sway - run * 0.05; P.y += Math.sin(bob) * 0.008 * sway - (1 - draw) * 0.35 - r * (G.bow ? -0.055 : 0.07) - run * 0.02; P.z += k * 0.065; const tall = g.camera.aspect < 1; if (tall) { P.x *= 0.45 + 0.4 * a; P.z -= 0.12; }
    // the gun is put where it should be, and the hand that holds it goes along
    const F = fistOf(this.id); h.quaternion.copy(Q).multiply(R1.setFromRotationMatrix(F)); h.position.setFromMatrixPosition(F).applyQuaternion(Q).add(P); h.quaternion.premultiply(g.drag); h.position.x += g.lx * 0.03 * (1 - a * 0.7); h.position.y -= g.ly * 0.025 * (1 - a * 0.7); h.scale.setScalar(1);
    g.handR.pull = this.cd > G.rate - 0.09 ? 1 : this.want ? 0.35 : 0; if (G.bow && this.rl) { const p = 1 - this.rl / this.rt, z = p < 0.2 ? lerp(0, -0.045, smooth(0, 0.18, p)) : p < 0.72 ? lerp(-0.045, 0.155, smooth(0.2, 0.7, p)) : lerp(0.155, 0, smooth(0.9, 1, p)), y = 0.036 * smooth(0, 0.16, p) * (1 - smooth(0.92, 1, p)); g.reach(0.004, y, z); } else if (G.auto && this.rl) { const p = this.clearing ? 0.99 : 1 - this.rl / this.rt, m = smooth(0.12, 0.3, p) * (1 - smooth(0.55, 0.74, p)), k = smooth(0, 0.11, p) * (1 - smooth(0.78, 0.95, p)); g.reach(0, -0.16 * k - 0.26 * m, 0.235 * k + 0.07 * m); } else if (G.each) { const q = r * 0.6; g.reach(0, -q * 0.05, this.back + q * 0.26); } else g.reach(0, -r * 0.12, r * 0.16); g.elbows(h.quaternion, A2.set(0.42 + a * 0.06, -0.46 - a * (0.36 + (G.down || 0)), 0.78 - a * 0.3), ARM);
  }
  /** on: is a gun in hand and usable */
  update(dt, on, vr) {
    const g = this.g, G = GUN[this.id]; this.cd -= dt; this.k = damp(this.k, 0, this.id === 'pistol' ? 11 : 7, dt); if (on && G && !g.kit.has(this.id)) this.hold(); if (this.rl && on) { const was = this.rl; this.rl -= dt; if (was > this.rt * 0.5 && this.rl <= this.rt * 0.5) g.sound.click(1.4); if (this.rl <= 0) this.loaded(); } if (!on) this.rl = 0;
    this.a = damp(this.a, on && this.want && !this.rl && !vr ? 1 : 0, 13, dt); this.scoped = !!(G?.scope && this.a > 0.93 && on); if (G) this.cycle(dt); if (on && G) { g.tool.updateWorldMatrix(true, false); this.muzzle = V(...G.muzzle).applyMatrix4(g.tool.matrixWorld); }
    const lit = this.ft > 0 && this.muzzle; this.star.visible = !!lit && !this.scoped; if (lit) { this.ft -= dt; this.star.position.copy(this.muzzle); g.tool.getWorldQuaternion(this.star.quaternion); this.star.rotateZ(this.turn); this.star.scale.setScalar((this.id === 'pistol' ? 0.75 : 1.25) * (0.8 + Math.random() * 0.4)); if (!this.on) { this.on = 1; Object.assign(this.lamp, { x: this.muzzle.x, y: this.muzzle.y, z: this.muzzle.z }); g.world.lights.push(this.lamp); } } else if (this.on) { this.on = 0; const L = g.world.lights, i = L.indexOf(this.lamp); if (i >= 0) L.splice(i, 1); }
    if (this.air.length) this.fly(dt); else if (this.tr.count) { this.tt -= dt; if (this.tt <= 0) this.tr.count = 0; }
  }
  // something has made its home round every gun
  guard() { const g = this.g, p = g.player.pos, s = g.sites.here(p.x, p.z) || g.sites.list.find((q) => GUN_AT[q.id] && Math.hypot(q.x - p.x, q.z - p.z) < q.r + 34); if (!s || !GUN_AT[s.id]) return; const b = g.sites.boxes.find((q) => q.kind === 'mil' && q.site.id === s.id); if (!b || b.open || g.clock - (this.kept.get(s.id) ?? -9) < 1.5) return; const m = g.world.biome(b.x, b.z); let bi = 0; m.forEach((v, i) => { if (v > m[bi]) bi = i; }); const [kind, n] = KEEP[bi]; let done = 0; for (let i = 0; i < 40 && done < n; i++) { const a = Math.random() * 6.283, d = 9 + Math.random() * 12, x = b.x + Math.sin(a) * d, z = b.z + Math.cos(a) * d; if (Math.hypot(x - p.x, z - p.z) < 17 || !g.bears.ok(x, z)) continue; if (!g.bears.put(kind, x, z)) return; done++; } this.kept.set(s.id, g.clock); if (done) g.say(done > 1 ? 'Tracks everywhere. Something lives here' : 'Fresh tracks. Something big lives here'); }
  mend(id) { const g = this.g, s = this.st(id); if (s.c > 97 || !g.can(MEND) || !g.stations().has('bench')) { g.sound.no(); return; } g.pay(MEND); s.c = 100; if (id === this.id) this.jam = false; g.sound.place('stone'); g.saveSoon = 1; }
}

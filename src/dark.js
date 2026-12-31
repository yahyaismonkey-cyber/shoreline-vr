// Something in the dark. It comes on some nights only, one of a kind, and nobody has seen it by day.
// It calls from far off, the insects stop, it walks round you just outside the light, and it waits until you turn your back or your torch goes out.
import * as THREE from 'three';
import { raw } from './core.js';
import { angDiff, clamp, damp } from './util.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a), t1 = V(), t2 = V(), t3 = V();
const RULE = { easy: { day: 6, p: 0.14, nerve: 48 }, normal: { day: 4, p: 0.3, nerve: 32 }, hard: { day: 2, p: 0.42, nerve: 22 } };
export class Dark {
  constructor(play) { this.g = play; this.w = play.world; this.at = 0; this.hush = 0; this.call = 0; this.w.bears.prowl = (...a) => this.prowl(...a); this.w.bears.stung = (b) => this.stung(b); this.eyes = new Eyes(play); }
  get rule() { return RULE[this.g.kit.level] || RULE.normal; }
  get on() { return !!this.b || !!this.far; }
  // ---- once a second: is this one of those nights ----
  tick() {
    const g = this.g, K = g.kit, h = g.app.hour(), F = g.folk; if (h > 0.5 && h < 0.62 && this.asked !== K.day) { this.asked = K.day; const first = !K.did.dark && K.day >= this.rule.day; this.at = K.day >= this.rule.day && !g.raids.plan && !(g.app.net?.on && g.app.net.host) && (first || Math.random() < this.rule.p) ? K.day + rnd(0.62, 0.84) : 0; }
    if (this.at && g.clock >= this.at && !this.on) { if (h > 0.9 || h < 0.5) this.at = 0; else if (!g.dead && !g.raids.on && !F.near && !g.player.swim && !g.ride.on && !g.ride.up && this.w.night > 0.7) { this.at = 0; this.come(); } }
    if (this.on && (h > 0.945 || h < 0.5)) this.leave(1);
  }
  come() { const w = this.w; w.bears.want?.('wolf'); this.far = { a: Math.random() * 6.283, d: 170, t: 1.5, n: 0 }; this.g.kit.did.dark = (this.g.kit.did.dark || 0) + 1; }
  /** where a sound comes from, and how loud it still is */
  spot(x, z, R) { const p = this.g.player.pos, d = Math.hypot(x - p.x, z - p.z); return [clamp(1 - d / R) ** 1.4, this.g.app.pan(x, z), d]; }
  /** a long call that carries for miles, and what the hills send back */
  cry(x, z, k = 1) { const S = this.g.sound, [v, pan, d] = this.spot(x, z, 260), cut = 420 + 1500 * v; for (const [at, m, c] of [[0, 1, 1], [0.62, 0.32, 0.6], [1.35, 0.16, 0.45]]) { S.rec?.('cow', v * 1.5 * m * k, pan * (at ? -0.4 : 1), { at: at + d / 343, rate: 0.36, cut: cut * c, vary: 0.02 }); S.rec?.('roar', v * 0.8 * m * k, pan * (at ? -0.4 : 1), { at: at + d / 343 + 0.5, rate: 0.5, cut: cut * c * 0.8, vary: 0.02 }); } if (S.ctx) S.tone(74, 47, 2.6, 0.2 * v * k, 'sawtooth', d / 343 + 0.2, pan); }
  /** close by: breath, a growl low in the chest, a twig */
  near(what, b, v = 1) { const S = this.g.sound, [k, pan, d] = this.spot(b.x, b.z, what === 'roar' ? 90 : 34), cut = 9000 / (1 + d / 12); if (what === 'breath') S.rec?.('breath', k * 0.9 * v, pan, { rate: 0.5, cut }); else if (what === 'growl') S.rec?.('grunt', k * 1.1 * v, pan, { rate: 0.52, cut }); else if (what === 'step') S.rec?.('grass', k * 0.55 * v, pan, { rate: 0.62, cut }); else if (what === 'yelp') S.rec?.('dog', k * 1.1 * v, pan, { rate: 0.55, cut: 12000 }); else if (what === 'twig') S.rec?.('crack', k * 0.5 * v, pan, { rate: 1.5, cut }); else if (what === 'roar') { S.rec?.('roar', k * 1.5 * v, pan, { rate: 0.66, cut: 14000 }); S.rec?.('grunt', k * 1.1 * v, pan, { rate: 0.45, cut: 9000, at: 0.1 }); } }
  update(dt) {
    const g = this.g, w = this.w, p = g.player.pos, F = this.far; if (F) { // still a long way off
      if ((F.t -= dt) <= 0) { F.t = rnd(13, 20); F.n++; F.d = 172 - F.n * 27; F.a += rnd(-0.35, 0.35); this.cry(p.x + Math.sin(F.a) * F.d, p.z + Math.cos(F.a) * F.d); if (F.n === 1) setTimeout(() => !g.dead && (g.app.voices?.me('night', 1), g.kit.did.dark < 3 && g.say('What was that?')), 3800); }
      if (F.n >= 4 && F.t < 6) { const q = this.place(F.a, p); if (q && w.bears.M.wolf) { this.far = null; const b = (this.b = w.bears.put('stalker', q.x, q.z, { h: 98, own: 1 })); if (b) { b.home = { x: q.x, z: q.z }; b.gone = 0; b.back = 0; b.still = 0; b.nerve = 0; b.age = 0; b.turnT = 0; b.dir = Math.random() < 0.5 ? 1 : -1; b.ang = Math.atan2(q.x - p.x, q.z - p.z); b.yaw = b.ang + Math.PI; } } else F.a += 1; } }
    const b = this.b; if (b && !w.bears.list.includes(b)) this.b = null; const d = this.b ? Math.hypot(b.x - p.x, b.z - p.z) : F ? F.d : 999; this.hush = damp(this.hush, this.b && b.st !== 'dead' ? clamp((75 - d) / 25) : F && F.n >= 3 ? 0.7 : 0, 0.7, dt); g.sound.hush = w.bears.hush = this.hush; this.eyes.update(dt);
  }
  place(a, p) { const w = this.w; for (let k = 0; k < 18; k++) { const q = a + (k % 2 ? 1 : -1) * k * 0.17, r = rnd(46, 60), x = p.x + Math.sin(q) * r, z = p.z + Math.cos(q) * r; if (w.land.loaded(x, z) && w.bears.ok(x, z) && !w.bases?.close(x, z, 8) && !w.bears.fire(x, z, 6)) return { x, z }; } return null; }
  leave(day) { this.far = null; if (this.b && this.b.st !== 'dead') { this.b.gone = 1; if (day && !this.told) { this.told = 1; } } }
  /** how well you are lit: 2 by a fire, 1 with a torch in your hand, 0 in the dark */
  light(you) { let L = 0; for (const f of this.w.fires) { const d = Math.hypot(f.x - you.x, f.z - you.z); if (f.torch) { if (d < 1.5) L = Math.max(L, 1); } else if (d < f.r + 2.5) return 2; } return L; }
  // ---- what it does. Gives how fast, which way, and whether it has its nose to the ground ----
  prowl(b, dt, you, d, dx, dz) {
    const g = this.g, w = this.w, B = w.bears, at = Math.atan2(dx, dz), L = (b.lit = you.alive ? this.light(you) : 2); b.age += dt; b.turnT -= dt;
    if (b.gone || b.age > 260) { b.gone = 1; if (d > 78) { B.rid(b); this.b = null; return [0, b.yaw, 0]; } return [d < 30 ? b.K.run * 0.8 : 3, at + Math.PI + 0.25 * b.dir, 0]; }
    if (b.st === 'flee') { b.back = b.back || rnd(5, 8); if (b.t > b.back && d > 17) { b.st = 'roam'; b.t = 0; b.back = 0; b.ang = Math.atan2(-dx, -dz); if (b.hp < b.K.hp * 0.42) { b.gone = 1; g.say('It’s had enough. It’s going'); } } return [b.K.run * (b.t < 3 ? 0.95 : 0.6), at + Math.PI + 0.35 * b.dir, 0]; }
    b.st = 'roam'; const yaw = g.app.look?.() ?? g.player.yaw, looks = Math.abs(angDiff(Math.atan2(-Math.sin(yaw), -Math.cos(yaw)), Math.atan2(-dx, -dz))) < 0.5, home = w.inside?.(you.x, you.z, you.y) && B.walled(b, you);
    // its nerve grows in the dark, faster while your back is turned, and hardly at all by a fire
    b.nerve += dt * (L === 2 ? 0.05 : L ? 0.42 : 1.15) * (looks ? 0.55 : 1.5) * (g.hp < 45 ? 1.35 : 1) * (home ? 0.3 : 1); if (you.wet) b.nerve = Math.min(b.nerve, 10);
    if (b.nerve > this.rule.nerve && d < 24 && !home && you.alive && !you.wet && L < 2) { b.st = 'charge'; b.t = 0; b.nerve = this.rule.nerve * rnd(0.02, 0.25); b.mad = 8; this.near('roar', b); g.app.vr?.pulse?.(g.app.vr.hand?.(0), 0.5, 260); return [b.K.run, at, 0]; }
    if ((b.snd = (b.snd ?? 3) - dt) <= 0) { b.snd = rnd(3.2, 7); const r = Math.random(); this.near(d < 12 && looks ? 'growl' : r < 0.5 ? 'breath' : r < 0.75 ? 'twig' : 'growl', b); }
    // round and round, a little closer each time, and now and then it stands still and looks at you
    const far = (home ? 8 : L === 2 ? 15 : L ? 12.5 : 9) + 15 * Math.max(0, 1 - b.age / 60) + (looks && L ? 3 : 0); if (b.turnT <= 0) { b.turnT = rnd(4, 9); b.still = Math.random() < 0.5 ? rnd(1.8, 4) : 0; if (Math.random() < 0.3) b.dir = -b.dir; } if (b.still > 0) { b.still -= dt; return [0, at, 0]; }
    if (looks && L && d < far - 3.5) return [2.6, at + Math.PI * 0.8 * b.dir, 0]; const a = Math.atan2(-dx, -dz) + b.dir * (2.4 / Math.max(6, d) + 0.16), tx = you.x + Math.sin(a) * far, tz = you.z + Math.cos(a) * far; return [d > far + 14 ? 3.4 : d > far + 5 ? 1.9 : 1.25, Math.atan2(tx - b.x, tz - b.z), 0];
  }
  /** hit by something: a torch, or enough pain, and it is off */
  stung(b) { const g = this.g, burnt = g.using === 'torch', bad = b.hp < b.K.hp * 0.42; this.near(burnt || bad ? 'yelp' : 'roar', b); if (burnt || bad || Math.random() < 0.4) { b.st = 'flee'; b.t = 0; b.back = 0; b.nerve = 0; } else { b.st = 'charge'; b.t = 0; b.mad = 6; } }
  /** what the animal code reports about it: its own voice, and it never stays to fight after a bite */
  voice(what, b) { const d = Math.hypot(b.x - this.g.player.pos.x, b.z - this.g.player.pos.z); if (what === 'roar') this.near('roar', b); else if (what === 'step') { if (d < 24) this.near('step', b, b.sp > 3 ? 1 : 0.5); } else if (what === 'dies') { this.near('roar', b, 0.7); this.near('yelp', b); this.at = 0; this.g.kit.did.thing = 1; } else if (what === 'miss' || what === 'maul') { b.st = 'flee'; b.t = 0; b.back = 0; } }
  clear() { this.far = null; if (this.b) { if (this.w.bears.list.includes(this.b)) this.w.bears.rid(this.b); this.b = null; } this.at = 0; this.asked = undefined; }
  save() { return { a: +this.at.toFixed(3) }; }
  read(o) { this.clear(); this.at = o && typeof o.a === 'number' && isFinite(o.a) ? o.a : 0; if (this.at) this.asked = Math.floor(this.at); }
}
// ---- eyes that give your light back, as the eyes of most animals do at night ----
//        which way up the skull, how far apart: metres from the middle of the head, right, up, forward; and the colour that comes back
const SHINE = { wolf: [[0.036, 0.03, 0.03], [1.0, 0.92, 0.42]], dog: [[0.036, 0.03, 0.03], [0.8, 1.0, 0.5]], deer: [[0.06, 0.03, 0.02], [0.75, 0.95, 1.0]], stag: [[0.07, 0.03, 0.02], [0.75, 0.95, 1.0]], goat: [[0.055, 0.03, 0.02], [0.9, 0.95, 0.7]], sheep: [[0.055, 0.03, 0.02], [0.85, 1.0, 0.8]], boar: [[0.07, 0.04, 0.02], [1.0, 0.45, 0.3]], horse: [[0.1, 0.05, 0.02], [0.8, 0.95, 1.0]], bison: [[0.15, 0.04, 0.05], [0.9, 0.95, 0.8]], ox: [[0.12, 0.05, 0.05], [0.8, 1.0, 0.8]], donkey: [[0.09, 0.05, 0.02], [0.8, 0.95, 1.0]] };
const MAX = 24;
class Eyes {
  constructor(play) {
    this.g = play; const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', q.attributes.position); g.setIndex(q.index); this.at = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.col = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); g.setAttribute('a', this.at); g.setAttribute('c', this.col); g.instanceCount = 0;
    const m = raw({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {}, vertexShader: 'attribute vec4 a;attribute vec3 c;varying vec2 q;varying vec3 vC;void main(){q=position.xy*2.;vC=c;vec4 v=viewMatrix*vec4(a.xyz,1.);v.xy+=position.xy*a.w;v.z+=.02;gl_Position=projectionMatrix*v;}', fragmentShader: 'varying vec2 q;varying vec3 vC;void main(){float r=length(q);float k=smoothstep(.42,.1,r)+.16*smoothstep(1.,.2,r);gl_FragColor=vec4(vC*k,k);}' });
    this.me = new THREE.Mesh(g, m); this.me.frustumCulled = false; this.me.renderOrder = 8; this.me.layers.set(4); this.me.visible = false; play.scene.add(this.me);
  }
  spot(b) { const B = b.beast; if (B.eyes === undefined) { const f = B.flesh.find((q) => q.part === 'head'), S = SHINE[b.K.body]; if (!f || !S) B.eyes = null; else { const M = B.inv[f.b].clone().invert(), c = f.at.clone().applyMatrix4(M); const at = this.skin(B, f, c) || V(S[0][0], c.y + S[0][1], c.z + S[0][2]); B.eyes = [1, -1].map((s) => ({ k: f.b, p: V(c.x + s * at.x, at.y, at.z).applyMatrix4(B.inv[f.b]) })); const q = new THREE.Quaternion().setFromRotationMatrix(M).invert(); B.face = V(0, 0, 1).applyQuaternion(q); B.eyeC = S[1]; } } return B.eyes; }
  /** where the eye sits on its skin: a bit forward of the middle of the skull, high on the side */
  skin(B, f, c) { const G = B.geo?.[0], P = G?.attributes.position, I = G?.attributes.skinIndex, W = G?.attributes.skinWeight; if (!P || !I) return null; const H = []; let tip = -9; for (let i = 0; i < P.count; i++) if (I.getX(i) === f.b && W.getX(i) > 0.55 && P.getY(i) < c.y + f.r * 0.75) { H.push(i); tip = Math.max(tip, P.getZ(i)); } if (H.length < 30) return null; const z = c.z + (tip - c.z) * 0.36, d = (tip - c.z) * 0.13, N = H.filter((i) => Math.abs(P.getZ(i) - z) < d); if (N.length < 5) return null; let lo = 9, hi = -9, wide = 0; for (const i of N) { lo = Math.min(lo, P.getY(i)); hi = Math.max(hi, P.getY(i)); wide = Math.max(wide, Math.abs(P.getX(i) - c.x)); } let best = -1, bs = -9; for (const i of N) { const s = Math.abs(P.getX(i) - c.x) / wide - 1.6 * Math.abs((P.getY(i) - lo) / (hi - lo || 1) - 0.72); if (s > bs) { bs = s; best = i; } } return V(Math.abs(P.getX(best) - c.x) * 0.98, P.getY(best), P.getZ(best)); }
  update(dt) {
    const g = this.g, w = this.g.world, e = g.app.camera.getWorldPosition(t1); let n = 0; const night = clamp((w.night - 0.45) * 2.4); let L = 0; if (night > 0.02) { for (const f of w.fires) { const d = Math.hypot(f.x - e.x, f.z - e.z); L = Math.max(L, f.torch ? (d < 2 ? 1 : 0) : clamp(1.35 - d / (f.r * 1.6 + 1))); } L = Math.min(1, L + 0.1) * night; }
    if (L > 0.02) for (const b of w.bears.list) { if (n >= MAX - 1) break; if (!b.beast || !b.root.visible || b.st === 'dead' || !b.posed || b.K.fly || b.K.sea) continue; const D = Math.hypot(b.x - e.x, b.z - e.z); if (D > 46 || D < 2.2) continue; const E = this.spot(b); if (!E) continue; b.wink = (b.wink ?? rnd(1, 5)) - dt; if (b.wink < 0) { if (b.wink < -0.13) b.wink = rnd(1.5, 6); continue; } const i = E[0].k * 7, M = b.M, F = t2.copy(b.beast.face).applyQuaternion(Q1.set(M[i + 3], M[i + 4], M[i + 5], M[i + 6])).transformDirection(b.root.matrixWorld);
      for (const s of E) { const p = b.beast.where(b, s.k, s.p, t3), dx = e.x - p.x, dy = e.y - p.y, dz = e.z - p.z, l = Math.hypot(dx, dy, dz) || 1, face = (F.x * dx + F.y * dy + F.z * dz) / l, k = clamp((face - 0.45) * 2.6) * clamp(1.25 - l / 38) * clamp((l - 2.2) / 2) * L; if (k < 0.03) continue; const c = b.K.eyes || b.beast.eyeC, v = k * (b.K.dark ? 2.6 : 1.7); const o = (0.035 + 1.15 * (b.beast.o?.fur || 0.03) * (b.K.fur || 1)) * b.k; this.at.setXYZW(n, p.x + dx / l * o, p.y + dy / l * o, p.z + dz / l * o, 0.036 * b.k + l * 0.0045); this.col.setXYZ(n++, c[0] * v, c[1] * v, c[2] * v); } }
    this.me.visible = n > 0; this.me.geometry.instanceCount = n; if (n) { this.at.needsUpdate = true; this.col.needsUpdate = true; }
  }
}
const Q1 = new THREE.Quaternion();

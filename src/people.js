// People: the others who play with you, the soldiers at the stronghold and the Warden. One skeleton, recorded walks, arms that reach for what they hold.
import * as THREE from 'three';
import { bitmap, pixels, texture, wire } from './core.js';
import { Beast } from './fauna.js';
import { itemGeo } from './items.js';
import { clamp, lerp, damp, smooth } from './util.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = (x = 0, y = 0, z = 0, w = 1) => new THREE.Quaternion(x, y, z, w), ID = new THREE.Matrix4(), ONE = V(1, 1, 1), HP = Math.PI / 2;
class Skel extends THREE.Skeleton { update() {} }
let book = null, moves = null; const bodies = {};
const unpack = async (url) => { const px = pixels(await bitmap(url)), buf = new Uint8Array(px.length / 4 * 3); for (let i = 0, j = 0; i < px.length; i += 4) { buf[j++] = px[i]; buf[j++] = px[i + 1]; buf[j++] = px[i + 2]; } return buf; };
const read = (buf, [f, len, st, two], T) => { const n = len / st, out = new T(len); for (let c = 0; c < st; c++) { let was = 0; for (let i = 0; i < n; i++) { const e = f + c * n + i, z = two > 1 ? (buf[e] << 8) | buf[e + len] : buf[e], q = i * st + c; out[q] = was + (z & 1 ? -(z + 1) / 2 : z / 2); was = out[q]; } } return out; };
const pages = () => (book ||= fetch(new URL('../data/people.json', import.meta.url)).then((r) => r.json()));
async function clips() { return (moves ||= (async () => { const m = (await pages()).moves, buf = await unpack('data/hu_moves.png'), o = {}; for (const c in m.clips) { const T = read(buf, m.at['t_' + c], Int16Array); o[c] = { ...m.clips[c], q: Float32Array.from(read(buf, m.at['q_' + c], Int16Array), (x) => x / 32000), T: Float32Array.from(T, (x) => x / 10000) }; } return { core: m.core, clip: o }; })()); }
/** the shared part of one kind of person: shape, skin and movements. kind: man, woman, guard, boss */
export function body(kind, low) { return (bodies[kind] ||= Promise.all([pages(), clips(), unpack(`data/hu_${kind}.png`), texture(`tex/hu_${kind}_c.webp`, { srgb: true, clamp: true, aniso: low ? 4 : 8, size: low ? 768 : undefined }), texture(`tex/hu_${kind}_n.webp`, { clamp: true, aniso: 4, size: low ? 512 : undefined })]).then(([b, mv, buf, c, n]) => new Body(b[kind], buf, [c, n], mv, kind, low))); }
class Body extends Beast {
  constructor(m, buf, tex, mv, kind, low) {
    super(m, buf, tex, { fur: 0, neck: {} }, low); this.kind = kind; this.low = low; this.mv = mv; this.core = this.names.map((n) => mv.core.indexOf(n)); const hip = m.j[0][3]; this.tall = m.tall; this.hip = hip; this.girl = kind === 'woman';
    this.kids = (a) => { const s = [a]; for (let i = a + 1; i < this.n; i++) if (s.includes(this.up[i])) s.push(i); return s; }; this.arm = {}; for (const s of 'LR') { const [u, f, h] = ['UpperArm', 'Forearm', 'Hand'].map((n) => this.at[`${s}_${n}`]); this.arm[s] = { u, f, h, c: this.at[`${s}_Clavicle`], a: V(...this.p0[f]).length(), b: V(...this.p0[h]).length(), tail: this.kids(h).slice(1), rest: Q(...this.q0[h]), curl: this.kids(h).slice(1).map((k) => /Finger0/.test(this.names[k]) ? 0.45 : 1) }; }
    const L = low ? 1 : 0; this.tight = L; const hd = this.at.Head; this.crown = V().setFromMatrixPosition(this.inv[hd].clone().invert());
  }
  mats(tint = [1, 1, 1], glow = 0) {
    const un = { uDye: { value: new THREE.Vector4(...tint, glow) } };
    return wire(new THREE.MeshStandardMaterial({ map: this.tex[0], normalMap: this.tex[1], normalScale: new THREE.Vector2(1.1, 1.1), roughness: 0.82, envMapIntensity: 0.6, side: THREE.DoubleSide, alphaToCoverage: !this.low }), {
      key: 'folk', uniforms: un, vPars: 'attribute vec4 fx;varying vec4 vFx;varying vec2 vSkinUv;', vert: 'vFx=fx;vSkinUv=uv;', pars: 'varying vec4 vFx;varying vec2 vSkinUv;uniform vec4 uDye;',
      // hair is cut from cards; clothes take a dye, skin does not
      color: `if(vFx.y>.5){if(diffuseColor.a<.42)discard;}diffuseColor.a=1.;{vec3 c=diffuseColor.rgb;float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),skin=smoothstep(.12,.3,(c.r-c.b)/(mx+.02))*smoothstep(.1,.24,mx)*step(c.g,c.r*.86)*step(c.b,c.g);float cloth=vFx.y>.5||vSkinUv.y>.667?0.:1.-skin;float lu=dot(c,vec3(.3,.55,.15));diffuseColor.rgb=min(mix(c,mix(c,vec3(lu),.55)*uDye.rgb,cloth*step(.001,abs(uDye.r-1.)+abs(uDye.g-1.)+abs(uDye.b-1.)))*1.12,vec3(.85));}`,
      end: '{vec3 Vv=normalize(cameraPosition-vWPos);outgoingLight+=diffuseColor.rgb*uSunCol*(1.-uStorm*.9)*sunVis(vWPos)*pow(1.-saturate(dot(Vv,normal)),3.)*.12;}',
    });
  }
}
// ---- how arms are carried. Wrist places in metres: right of the middle, up from the shoulders, forward; then where the thing held points
const CARRY = {
  tool: { R: [0.2, -0.3, 0.3], up: [0.05, 0.86, 0.5], out: [0, -0.5, 0.86] }, big: { R: [0.17, -0.3, 0.32], up: [-0.42, 0.75, 0.42], out: [0.2, -0.4, 0.86], L: 'low' },
  spear: { R: [0.22, -0.28, 0.2], up: [0.02, 0.38, 0.92], out: [0, 0.92, -0.38] }, torch: { R: [0.24, -0.1, 0.34], up: [0.08, 0.96, 0.2], out: [0, -0.2, 0.96] },
  pistol: { R: [0.05, -0.05, 0.5], gun: 1, L: 'cup' }, long: { R: [0.1, -0.13, 0.27], gun: 1, L: 'fore' }, bow: { L: [-0.02, -0.02, 0.56], bow: 1 }, sling: { L: [0.0, 0, 0.5], bow: 1 },
};
export const HOW = { axeS: 'tool', axeC: 'tool', axeI: 'tool', pickS: 'big', pickI: 'big', hammer: 'tool', torch: 'torch', rod: 'spear', Knife_Stone: 'tool', Knife_Survival: 'tool', dagger: 'tool', Machete: 'tool', blade: 'tool', saber: 'tool', longsword: 'big', katana: 'big', club: 'tool', Spear_Fishing: 'spear', spearI: 'spear', pistol: 'pistol', shotgun: 'long', rifle: 'long', burst: 'long', xbow: 'long', bow: 'bow', sling: 'sling' };
const FORE = { shotgun: [0, 0.0, -0.36], rifle: [0, 0.005, -0.35], burst: [0, 0.0, -0.3], xbow: [0, 0, -0.29] };
/** one person */
export class Human {
  constructor(B, o = {}) {
    this.beast = B; this.k = o.k || 1; this.scene = o.scene; this.prop = o.prop; const root = (this.root = new THREE.Group()); root.rotation.order = 'YXZ'; root.scale.setScalar(this.k); const bones = Array.from({ length: B.n }, () => new THREE.Bone()), sk = (this.sk = new Skel(bones, B.inv)); sk.computeBoneTexture(); this.mat = B.mats(o.dye, 0);
    this.skins = [0, 1].map((l) => { const m = new THREE.SkinnedMesh(B.geo[l], this.mat); m.bindMode = THREE.DetachedBindMode; m.bind(sk, ID); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.visible = !l; root.add(m); return m; });
    this.M = new Float32Array(B.n * 7); this.L = new Float32Array(B.n * 4); this.P = new Float32Array(B.n * 3); this.T = { idle: Math.random() * 6, walk: 0, run: 0, sprint: 0, crouch: 0, sit: 0 }; this.w = { idle: 1, walk: 0, run: 0, sprint: 0, crouch: 0, sit: 0 }; this.phase = Math.random();
    this.pos = V(); this.yaw = 0; this.look = 0; this.pitch = 0; this.turn = 0; this.v = 0; this.held = null; this.gear = {}; this.grip = { L: 0.2, R: 0.2 }; this.swing = 0; this.kick = 0; this.draw = 0; this.talk = 0; this.act = {}; this.reach = { L: 0, R: 0 }; this.hand = { L: null, R: null }; o.scene?.add(root);
  }
  clear() { this.root.removeFromParent(); this.mat.dispose(); this.sk.dispose(); }
  /** put something in the hand: an item's name or null */
  hold(id) { if (id === this.held) return; this.held = id; if (this.tool) { this.tool.removeFromParent(); this.tool = null; } if (!id) return; let g; try { g = itemGeo(id); } catch { return; } const m = (this.tool = new THREE.Mesh(g, this.prop)); m.matrixAutoUpdate = false; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; this.root.add(m); }
  /** what is worn: a list of item names */
  wear(list) { for (const k in this.gear) if (!list.includes(k)) { this.gear[k].removeFromParent(); delete this.gear[k]; } for (const k of list) { if (this.gear[k] || !FIT[k]) continue; const m = (this.gear[k] = new THREE.Mesh(itemGeo(k), this.prop)); m.matrixAutoUpdate = false; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; this.root.add(m); } }
  /** S: { v: forward speed, side: sideways speed, crouch, sit, swim, air, aim: 0..1, down } dt: seconds */
  update(dt, S, far) {
    if (this.limp) { this.limp.rag.read(); this.fit(S); this.place(); return; } const B = this.beast, C = B.mv.clip, w = this.w, T = this.T, k = this.k, sp = Math.hypot(S.v || 0, S.side || 0) / k, back = (S.v || 0) < -0.15 * k, ease = 1 - Math.exp(-dt * 9);
    // which recorded movement, by speed; steps lengthen with it so the feet stay where they are put
    const g = B.girl, W0 = g ? 'fwalk' : 'walk', R0 = g ? 'frun' : 'run', I0 = g ? 'fidle' : 'idle', a = smooth(0.08, 0.7, sp), r = smooth(1.7, 2.7, sp), s = smooth(3.8, 5.2, sp), cr = S.crouch ? 1 : 0, st = S.sit ? 1 : 0, sw = S.swim ? 1 : 0;
    const want = { [I0]: (1 - a) * (1 - cr), [W0]: a * (1 - r) * (1 - cr * 0.45), [R0]: a * r * (1 - s) * (1 - cr * 0.45), sprint: a * s, crouch: cr * (1 - a) + cr * a * 0.45, sit: 0 }; if (st) { for (const c in want) want[c] = 0; want.sit = 1; } if (sw) { for (const c in want) want[c] = 0; want[W0] = 1; }
    let sum = 0; for (const c in C) { w[c] = (w[c] || 0) + ((want[c] || 0) - (w[c] || 0)) * ease; if (w[c] < 0.003) w[c] = 0; sum += w[c]; } for (const c in C) w[c] /= sum || 1;
    let cyc = 0, cw = 0; for (const c of [W0, R0, 'sprint']) if (w[c]) { cyc += w[c] / C[c].t * clamp(sp / Math.max(0.3, C[c].v), 0.45, 1.9); cw += w[c]; } if (sw) { cyc = 0.75 + sp * 0.2; cw = 1; } if (cw) this.phase += dt * cyc / cw * (back ? -1 : 1); if (this.phase < 0) this.phase += 1; this.phase %= 1; this.idle = (this.idle || Math.random() * 6) + dt;
    // legs turn towards where they are going, the chest stays with the eyes
    const way = sp > 0.25 && !sw ? Math.atan2((S.side || 0) * (back ? -1 : 1), Math.abs(S.v || 0)) : 0; this.turn = damp(this.turn, clamp(way, -1.1, 1.1), 7, dt); this.lean = damp(this.lean || 0, sw ? 1.25 : S.glide ? 0.9 : smooth(3, 6.5, sp) * 0.12, 5, dt); this.kick = damp(this.kick, 0, 11, dt); this.swing = Math.max(0, this.swing - dt / (this.swingT || 0.5));
    if (far && (this.skip = !this.skip)) return; this.pose(S); this.place();
  }
  pose(S) {
    const B = this.beast, C = B.mv.clip, n = B.n, core = B.core, CN = 22, w = this.w, L = [], M = this.M, LQ = this.L, LP = this.P; for (const c in w) if (w[c]) { const K = C[c], loops = K.v > 0, t = loops ? this.phase * K.n : ((this.idle / K.t) % 1) * K.n, f = Math.floor(t) % K.n; L.push([w[c], K, f, (f + 1) % K.n, t - Math.floor(t)]); }
    let hx = 0, hy = 0, hz = 0; for (const [W, K, f, e, u] of L) { const T = K.T; hx += (T[f * 3] * (1 - u) + T[e * 3] * u) * W; hy += (T[f * 3 + 1] * (1 - u) + T[e * 3 + 1] * u) * W; hz += (T[f * 3 + 2] * (1 - u) + T[e * 3 + 2] * u) * W; }
    for (let k = 0; k < n; k++) { const c = core[k], q0 = B.q0[k], p0 = B.p0[k], o = k * 4; let x, y, z, W = 0; if (c < 0) { [x, y, z, W] = q0; } else { x = y = z = 0; for (const [wt, K, f, e, u] of L) { const a = (f * CN + c) * 4, b = (e * CN + c) * 4, q = K.q; const near = q[a] * q[b] + q[a + 1] * q[b + 1] + q[a + 2] * q[b + 2] + q[a + 3] * q[b + 3] < 0 ? -u : u; const ax = q[a] * (1 - u) + q[b] * near, ay = q[a + 1] * (1 - u) + q[b + 1] * near, az = q[a + 2] * (1 - u) + q[b + 2] * near, aw = q[a + 3] * (1 - u) + q[b + 3] * near, sg = (ax * q0[0] + ay * q0[1] + az * q0[2] + aw * q0[3] < 0 ? -1 : 1) * wt; x += ax * sg; y += ay * sg; z += az * sg; W += aw * sg; } const l = 1 / Math.sqrt(x * x + y * y + z * z + W * W || 1); x *= l; y *= l; z *= l; W *= l; } LQ[o] = x; LQ[o + 1] = y; LQ[o + 2] = z; LQ[o + 3] = W; LP[k * 3] = p0[0]; LP[k * 3 + 1] = p0[1]; LP[k * 3 + 2] = p0[2]; }
    const drop = B.girl ? 0.92 / 0.923 : 1; LP[0] = hx; LP[1] = hy * drop - (S.sink || 0); LP[2] = hz;
    // fingers, jaw
    for (const s of 'LR') { const A = B.arm[s], cl = this.grip[s]; A.tail.forEach((k, i) => roll(LQ, k, 2, cl * 1.25 * A.curl[i])); } if (B.at.MJaw !== undefined && this.talk > 0.01) roll(LQ, B.at.MJaw, 2, -this.talk * 0.22);
    // riding: knees out, round the animal
    if (S.ride) { euler(LQ, B.at.L_Thigh, 0, 0.42, 0); euler(LQ, B.at.R_Thigh, 0, -0.42, 0); }
    // bends about the body's own axes, added on the way out from the hips: [bone]: [pitch, yaw, roll]
    const b = this.bend ||= {}, aim = this.aimed = damp(this.aimed || 0, S.aim || 0, 9, S.dt || 0.016), pt = clamp(this.pitch, -1.2, 1.2), lk = clamp(this.look, -1.2, 1.2), tn = this.turn; b.Pelvis = [this.lean, tn, 0]; b.Spine = [0.02 - pt * 0.1 * aim, -tn * 0.4 + lk * 0.15, 0]; b.Spine1 = [-pt * 0.2 * aim, -tn * 0.35 + lk * 0.15, 0]; b.Spine2 = [-pt * 0.25 * aim - this.kick * 0.05, -tn * 0.25 + lk * 0.1, 0]; b.Neck = [-pt * (0.42 - 0.25 * aim) - this.lean * 0.4, lk * 0.25, 0]; b.Head = [-pt * (0.5 - 0.3 * aim) - this.lean * 0.45, lk * 0.35, 0];
    if (B.at.L_Thigh !== undefined && Math.abs(this.lean) > 0.01 && !S.swim) for (const t of ['L_Thigh', 'R_Thigh']) b[t] = [-this.lean * (S.glide ? 0.1 : 1), 0, 0]; else { b.L_Thigh = null; b.R_Thigh = null; }
    for (let k = 0; k < n; k++) this.join(k, b[B.names[k]]); this.arms(S);
    for (let k = 0; k < n; k++) { const i = k * 7; m1.compose(a1.set(M[i], M[i + 1], M[i + 2]), q1.set(M[i + 3], M[i + 4], M[i + 5], M[i + 6]), ONE).multiply(B.inv[k]).toArray(this.sk.boneMatrices, k * 16); } this.sk.boneTexture.needsUpdate = true;
  }
  // one bone from the one above it. e: [pitch, yaw, roll] about the body's axes
  join(k, e) { const B = this.beast, M = this.M, L = this.L, P = this.P, i = k * 7, a = B.up[k] * 7; a1.set(P[k * 3], P[k * 3 + 1], P[k * 3 + 2]); q1.set(L[k * 4], L[k * 4 + 1], L[k * 4 + 2], L[k * 4 + 3]); if (a >= 0) { q2.set(M[a + 3], M[a + 4], M[a + 5], M[a + 6]); a1.applyQuaternion(q2); a1.x += M[a]; a1.y += M[a + 1]; a1.z += M[a + 2]; q1.premultiply(q2); } if (e) q1.premultiply(q3.setFromEuler(eu.set(e[0], e[1], e[2], 'YXZ'))); M[i] = a1.x; M[i + 1] = a1.y; M[i + 2] = a1.z; M[i + 3] = q1.x; M[i + 4] = q1.y; M[i + 5] = q1.z; M[i + 6] = q1.w; }
  bone(k, p, q) { const M = this.M, i = k * 7; p?.set(M[i], M[i + 1], M[i + 2]); q?.set(M[i + 3], M[i + 4], M[i + 5], M[i + 6]); return p; }
  /** bend one arm so that its wrist is at p (in the body's frame). hq: how the hand is turned, or null. t: 0..1 how far from the recorded swing */
  stretch(s, p, hq, t, pole) {
    const B = this.beast, A = B.arm[s], S0 = this.bone(A.u, V()), uq = Q(), fq = Q(), hk = Q(); this.bone(A.u, null, uq); this.bone(A.f, null, fq); this.bone(A.h, null, hk); const wr = this.bone(A.h, V()); const T = t < 1 ? wr.lerp(p, t) : wr.copy(p); let D = T.clone().sub(S0), d = D.length(); const far = (A.a + A.b) * 0.992; if (d > far) { D.multiplyScalar(far / d); d = far; } D.divideScalar(d || 1); const ca = clamp((A.a * A.a + d * d - A.b * A.b) / (2 * A.a * d), -1, 1), side = pole.clone().addScaledVector(D, -pole.dot(D)).normalize(), U = D.clone().multiplyScalar(ca).addScaledVector(side, Math.sqrt(1 - ca * ca)), F = D.clone().multiplyScalar(d).addScaledVector(U, -A.a).normalize(), z = D.clone().cross(side).normalize();
    const uw = Q().setFromRotationMatrix(m1.makeBasis(U, a1.crossVectors(z, U).clone(), z)), fw = Q().setFromRotationMatrix(m1.makeBasis(F, a1.crossVectors(z, F).clone(), z)); uq.slerp(uw, t); let hw = null; if (hq) { hw = hk.slerp(hq, t); // share the hand's twist with the forearm
      const rel = q2.copy(fw).multiply(A.rest).invert().premultiply(q3.copy(hw)); const loc = fw.clone().invert().multiply(rel).multiply(fw), tw = 2 * Math.atan2(loc.x, loc.w), half = (((tw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI) * 0.5; fw.multiply(q3.setFromAxisAngle(X, half)); } fq.slerp(fw, t); this.write(A.u, S0, uq); const E = V(A.a, 0, 0).applyQuaternion(uq).add(S0); this.write(A.f, E, fq); const H = V(A.b, 0, 0).applyQuaternion(fq).add(E); this.write(A.h, H, hw || fq.clone().multiply(A.rest)); for (const k of A.tail) this.join(k);
  }
  write(k, p, q) { const M = this.M, i = k * 7; M[i] = p.x; M[i + 1] = p.y; M[i + 2] = p.z; M[i + 3] = q.x; M[i + 4] = q.y; M[i + 5] = q.z; M[i + 6] = q.w; }
  arms(S) {
    const B = this.beast, id = this.held, how = HOW[id] || (id ? 'tool' : null), c = CARRY[how], R = this.reach, dt = S.dt || 0.016, k = this.k, ch = this.bone(B.at.Neck, V()), aim = this.aimed; const P = (x, y, z) => V(-x, y, z).applyEuler(eu.set(-this.pitch * (0.35 + 0.65 * aim), 0, 0)).add(ch), wantR = S.vr?.R || S.swim || (c?.R || c?.bow) ? 1 : 0, wantL = S.vr?.L || S.swim || S.glide || S.ride || (c?.L && c.L !== 'low') ? 1 : 0; R.R = damp(R.R, wantR, 9, dt); R.L = damp(R.L, wantL, 9, dt); const gr = this.grip; gr.R = damp(gr.R, id && !c?.bow ? 1 : c?.bow ? 0.75 : S.vr ? S.vr.gR ?? 0.3 : 0.22, 10, dt); gr.L = damp(gr.L, c?.bow || c?.L || S.ride || S.glide ? 0.95 : S.vr ? S.vr.gL ?? 0.3 : 0.22, 10, dt); const M0 = this.tool?.matrix; const out = (s) => (s === 'R' ? -1 : 1);
    const pole = (s) => a3.set(out(s) * 0.55, -1, -0.35).clone();
    if (S.swim) { const t = this.phase * Math.PI * 2; for (const s of 'LR') { const o = out(s); this.stretch(s, V(o * (0.2 + 0.28 * Math.max(0, Math.sin(t))), 0.05 - 0.1 * Math.max(0, Math.sin(t)), 0.45 * Math.cos(t) + 0.12).applyEuler(eu.set(this.lean - 1.25, 0, 0)).add(ch), null, R[s], V(o, 0.2, -0.2)); } return this.fit(S); }
    if (S.vr) { for (const s of 'LR') { const h = S.vr[s]; if (h) this.stretch(s, h.p, h.q, R[s], pole(s)); } return this.fit(S); }
    if (S.glide || S.ride) { for (const s of 'LR') { if (s === 'R' && c?.R && S.ride) continue; const o = out(s); this.stretch(s, S.glide ? V(o * 0.32, 0.18, 0.3).add(ch) : V(o * 0.1, -0.42, 0.36).add(ch), null, R[s] || 1, pole(s)); } if (S.glide || !c) return this.fit(S); }
    if (!c) { if (R.R > 0.01 && this.lastR) this.stretch('R', this.lastR.p.clone().add(ch), null, R.R, pole('R')); return this.fit(S); }
    if (c.gun) { const kb = this.kick, f = this.act.reload ? Math.sin(clamp(this.act.reload) * Math.PI) : 0, ready = lerp(0.35, 1, aim), p = P(c.R[0], c.R[1] - (1 - ready) * 0.16, c.R[2] - kb * 0.05), up = V(0, 1, 0), dir = V(0, Math.sin(this.pitch) * ready - (1 - ready) * 0.55 + kb * 0.08, Math.cos(this.pitch * ready)).normalize(); up.addScaledVector(dir, -up.dot(dir)).normalize(); // hand's x along the barrel, thumb side up
      const hq = Q().setFromRotationMatrix(m1.makeBasis(dir, a2.crossVectors(up, dir).clone(), up.clone())); const wr = p.clone().addScaledVector(dir, -0.07).addScaledVector(up, 0.01); this.stretch('R', wr, hq, R.R, pole('R')); const gq = Q().setFromRotationMatrix(m1.makeBasis(a2.crossVectors(up, dir).negate().clone(), up, dir.clone().negate())); this.tq = gq; const at = this.palm('R'); this.tp = at;
      if (c.L) { const fo = c.L === 'cup' ? V(0.025, -0.025, 0.0) : V(...(FORE[id] || [0, 0, -0.3])), q = fo.applyQuaternion(gq).add(at).addScaledVector(up, -0.02 - f * 0.12).addScaledVector(dir, -f * 0.12); const hx = dir.clone().multiplyScalar(0.55).add(V(-0.75, 0, 0)).addScaledVector(up, 0.25).normalize(), py = up.clone().addScaledVector(hx, -up.dot(hx)).normalize(), hz = hx.clone().cross(py); const lq = Q().setFromRotationMatrix(m1.makeBasis(hx, py, hz)); this.stretch('L', q.clone().addScaledVector(hx, -0.075).addScaledVector(py, -0.03), lq, R.L, V(0.5, -1, -0.1)); } return this.fit(S, 1); }
    if (c.bow) { const d = this.draw, dir = V(0, Math.sin(this.pitch) * aim - (1 - aim) * 0.35, 1).normalize(), up = V(0.25 * (1 - aim), 1, 0); up.addScaledVector(dir, -up.dot(dir)).normalize(); const lp = P(c.L[0], c.L[1] - (1 - aim) * 0.22, c.L[2] * (0.7 + 0.3 * aim)); const lq = Q().setFromRotationMatrix(m1.makeBasis(dir, a2.crossVectors(dir, up).clone(), up.clone().negate())); this.stretch('L', lp.clone().addScaledVector(dir, -0.06), lq, R.L, V(1, -0.5, -0.1)); const at = this.palm('L'); this.tp = at; this.tq = Q().setFromRotationMatrix(m1.makeBasis(a2.crossVectors(up, dir.clone().negate()).clone(), up.clone(), dir.clone().negate())); if (aim > 0.02 || d > 0) { const pull = at.clone().addScaledVector(dir, -(0.16 + d * 0.4)); const hx = dir.clone().add(V(0.35, 0, 0)).normalize(), hz = up.clone().addScaledVector(hx, -up.dot(hx)).normalize(); this.stretch('R', pull.addScaledVector(hx, -0.1), Q().setFromRotationMatrix(m1.makeBasis(hx, hz.clone().cross(hx), hz)), R.R * Math.max(aim, d), V(-1, 0.15, -0.3)); } return this.fit(S, 1); }
    // tools and blades: carried in front, swung over the shoulder and down
    const t = this.swing, sw = t > 0 ? 1 - t : 0, back = t > 0 ? smooth(0, 0.34, sw) * (1 - smooth(0.34, 0.55, sw)) : 0, hit = t > 0 ? smooth(0.34, 0.55, sw) * (1 - smooth(0.7, 1, sw)) : 0, stab = how === 'spear' || this.stab; const [x, y, z] = c.R, br = Math.sin(this.idle * 1.6) * 0.006, st = Math.sin(this.phase * Math.PI * 2) * 0.03 * Math.min(1, this.w.walk + this.w.run + this.w.sprint + (this.w.fwalk || 0) + (this.w.frun || 0)); const p = stab ? P(x + 0.02 * back, y + 0.18 * (back + hit) + br, z - 0.24 * back + 0.3 * hit + st) : P(x + 0.1 * back - 0.22 * hit, y + 0.42 * back - 0.02 * hit + br, z - 0.2 * back + 0.24 * hit + st);
    const up = V(-c.up[0], c.up[1], c.up[2]), ou = V(-c.out[0], c.out[1], c.out[2]); const tip = stab ? -this.pitch * (back + hit) : -0.95 * back + 1.25 * hit; q4.setFromAxisAngle(X, tip); up.applyQuaternion(q4); ou.applyQuaternion(q4); up.normalize(); ou.addScaledVector(up, -ou.dot(up)).normalize(); // hand: x where the edge faces, thumb side along the haft
    const hq = Q().setFromRotationMatrix(m1.makeBasis(ou, a2.crossVectors(up, ou).clone(), up)); this.stretch('R', p.addScaledVector(ou, -0.05), hq, R.R, pole('R')); this.lastR = { p: p.clone().sub(ch) }; if (c.L === 'low' && (t > 0)) { const at = this.palm('R').addScaledVector(up, -0.12); this.stretch('L', at.addScaledVector(ou, -0.07), hq, Math.min(1, (back + hit) * 1.4), V(0.7, -1, 0)); } this.fit(S);
  }
  /** the middle of a closed fist, in the body's frame */
  palm(s) { const A = this.beast.arm[s], q = Q(), p = V(); this.bone(A.h, p, q); return p.add(V(0.078, 0.032, 0).applyQuaternion(q)); }
  // the thing held, and what is worn
  fit(S, own) {
    const T = this.tool; if (T) { const c = CARRY[HOW[this.held]], s = c?.bow ? 'L' : 'R', at = this.palm(s); if (!own) { const q = Q(); this.bone(this.beast.arm[s].h, null, q); const gun = c?.gun; /* tool's y along the thumb side, its edge where the fingers point */ this.tq = q.multiply(s === 'R' ? (gun ? GQ : TQ) : c?.bow ? BQ : LQ_); } T.matrix.compose(this.tpos = at, this.tq, ONE); }
    for (const k in this.gear) { const [bn, m] = FIT[k], i = this.beast.at[bn]; this.bone(i, a1, q1); const g = bn === 'Spine2' ? GIRTH[this.beast.kind] : 1; this.gear[k].matrix.compose(a1, q1, a2.set(1, g, g)).multiply(m); }
  }
  place() { const r = this.root; r.position.copy(this.pos); r.rotation.y = this.yaw; r.updateMatrix(); r.matrixWorld.copy(r.matrix); }
  /** a point on the body in the world: by bone name, and an offset in that bone's frame */
  point(bn, o = V(), at) { this.bone(this.beast.at[bn], o); if (at) o.add(at.clone().applyQuaternion((this.bone(this.beast.at[bn], null, q1), q1))); return o.applyMatrix4(this.root.matrixWorld); }
  /** the end of the gun's barrel */
  muzzle(o = V(), len = 0.55) { if (!this.tq || !this.tpos) return this.point('Head', o); return o.set(0, 0.06, -len).applyQuaternion(this.tq).add(this.tpos).applyMatrix4(this.root.matrixWorld); }
}
const roll = (L, k, ax, a) => { const i = k * 4, s = Math.sin(a / 2), c = Math.cos(a / 2), x = L[i], y = L[i + 1], z = L[i + 2], w = L[i + 3]; L[i] = x * c + y * s; L[i + 1] = y * c - x * s; L[i + 2] = z * c + w * s; L[i + 3] = w * c - z * s; };
const euler = (L, k, x, y, z) => { const i = k * 4; q1.set(L[i], L[i + 1], L[i + 2], L[i + 3]).multiply(q2.setFromEuler(eu.set(x, y, z))); L[i] = q1.x; L[i + 1] = q1.y; L[i + 2] = q1.z; L[i + 3] = q1.w; };
const a1 = V(), a2 = V(), a3 = V(), q1 = Q(), q2 = Q(), q3 = Q(), q4 = Q(), eu = new THREE.Euler(), m1 = new THREE.Matrix4(), X = V(1, 0, 0);
const basis = (x, y, z) => Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(...x), V(...y), V(...z)));
const TQ = basis([0, 1, 0], [0, 0, 1], [1, 0, 0]), GQ = basis([0, -1, 0], [0, 0, 1], [-1, 0, 0]), LQ_ = basis([0, -1, 0], [0, 0, -1], [1, 0, 0]), BQ = basis([0, 1, 0], [0, 0, -1], [-1, 0, 0]);
// gear in the frame of its bone. Spine and head: x up the body, y forwards, z to the left hand. Items: y up, z forward
const seat = (up, fwd, turn, x, y = x, z = x) => new THREE.Matrix4().makeBasis(V(0, 0, 1), V(1, 0, 0), V(0, 1, 0)).multiply(new THREE.Matrix4().makeRotationY(turn)).scale(V(x, y, z)).setPosition(up, fwd, 0);
const GIRTH = { man: 1, guard: 0.96, boss: 1.05, woman: 0.84 };
export const FIT = { pvest: ['Spine2', seat(-0.29, 0.005, 0, 1.52, 1.38, 1.95)], hvest: ['Spine2', seat(-0.29, 0.005, 0, 1.44, 1.38, 1.95)], vest: ['Spine2', seat(-0.3, 0.005, 0, 1.6, 1.36, 2.05)], helmet: ['Head', seat(-0.03, 0.03, 0, 1.04, 1.08, 1.04)], hat: ['Head', seat(0.115, 0.02, 0, 0.95)], pack1: ['Spine2', seat(-0.3, -0.255, Math.PI, 0.95)], pack2: ['Spine2', seat(-0.36, -0.235, Math.PI, 0.84)], pack3: ['Spine2', seat(-0.33, -0.25, Math.PI, 0.86)] };

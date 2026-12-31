// Your own body, there when you look down: chest, belt, legs that walk when you walk. The head is left out, as you are looking out of it, and so are the arms, as your real hands have sleeves of their own.
import * as THREE from 'three';
import { body, Human, FIT } from './people.js';
import { clamp, damp } from './util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), a1 = V(), a2 = V(), q1 = new THREE.Quaternion(), cut = new Map();
/** the shape without the head, the neck and the arms, and how wide it is where a belt goes */
function trim(B) {
  if (cut.has(B)) return cut.get(B); const g = B.geo[0], J = g.attributes.skinIndex, W = g.attributes.skinWeight, P = g.attributes.position, off = new Uint8Array(B.n); for (const n of ['Neck', 'L_UpperArm', 'R_UpperArm']) for (const k of B.kids(B.at[n])) off[k] = 1;
  const gone = new Uint8Array(P.count); for (let i = 0; i < P.count; i++) { let s = 0; for (let c = 0; c < 4; c++) if (off[J.getComponent(i, c)]) s += W.getComponent(i, c); gone[i] = s > 0.5 ? 1 : 0; }
  const I = g.index.array, out = []; for (let i = 0; i < I.length; i += 3) if (!(gone[I[i]] && gone[I[i + 1]] && gone[I[i + 2]])) out.push(I[i], I[i + 1], I[i + 2]); const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(new THREE.BufferAttribute(I.constructor.from(out), 1));
  const hip = V().setFromMatrixPosition(B.inv[B.at.Pelvis].clone().invert()), y = hip.y + 0.07; let rx = 0, z0 = 9, z1 = -9; for (let i = 0; i < P.count; i++) if (!gone[i] && Math.abs(P.getY(i) - y) < 0.025 && Math.abs(P.getX(i)) < 0.26) { rx = Math.max(rx, Math.abs(P.getX(i))); z0 = Math.min(z0, P.getZ(i)); z1 = Math.max(z1, P.getZ(i)); }
  const r = { geo: o, rx, rz: (z1 - z0) / 2, dz: (z1 + z0) / 2 - hip.z, up: 0.07 }; cut.set(B, r); return r;
}
export class Me {
  constructor(vr) { this.vr = vr; this.man = null; this.top = 1.62; this.v = V(); this.was = V(); this.S = { v: 0, side: 0, aim: 0 }; this.on = false; this.off = V(); }
  get g() { return this.vr.play; }
  async load() { if (this.asked) return; this.asked = 1; const vr = this.vr, kind = vr.app.prefs.girl ? 'woman' : 'man2'; try { const B = await body(kind, !!vr.app.q?.low); const h = new Human(B, { scene: vr.scene, prop: vr.world.prop, k: 1 }), T = (this.T = trim(B)); h.skins[0].geometry = T.geo; h.skins[0].castShadow = false; h.skins[1].layers.set(6); h.skins[1].visible = true; h.root.visible = false; this.man = h; } catch (e) { console.warn('body', e); } }
  /** where a sleeve begins, in the play space. s: -1 left, 1 right */
  shoulder(s, out) { const h = this.man; if (!this.on || !h) return null; return this.vr.rig.worldToLocal(h.point(s < 0 ? 'L_UpperArm' : 'R_UpperArm', out)); }
  /** the middle of the belt, in the world */
  waist(out) { const h = this.man; if (!this.on || !h) return null; h.point('Pelvis', out); const y = h.yaw, d = this.T.dz * h.k; out.x += Math.sin(y) * d; out.z += Math.cos(y) * d; out.y += this.T.up * h.k; return out; }
  update(dt, yaw) {
    const vr = this.vr, g = this.g, p = g.player; if (!this.man) { this.load(); this.on = false; return; } const h = this.man, e = vr.head(a1), tall = e.y - p.y; if (tall > this.top) this.top = Math.min(1.92, tall); else if (tall > this.top * 0.86) this.top = damp(this.top, Math.max(1.35, tall), 0.05, dt);
    this.on = !(g.dead || p.swim || p.hang || g.ride.up || g.ride.m || tall < 0.72 || vr.app.prefs.body === 0); h.root.visible = this.on; if (!this.on) { this.was.copy(e); return; }
    const k = (h.k = clamp(this.top / (h.beast.tall - 0.115), 0.78, 1.12)); h.root.scale.setScalar(k); vr.camera.getWorldQuaternion(q1); const n = a2.set(0, -0.105, 0.085).applyQuaternion(q1).add(e); // the root of the neck stays put while the head nods
    if (this.was.distanceTo(n) > 1.2) { this.was.copy(n); this.v.set(0, 0, 0); } const dx = (n.x - this.was.x) / Math.max(dt, 0.004), dz = (n.z - this.was.z) / Math.max(dt, 0.004); this.was.copy(n); this.v.x = damp(this.v.x, dx, 10, dt); this.v.z = damp(this.v.z, dz, 10, dt); const S = this.S, y = yaw + Math.PI, s = Math.sin(y), c = Math.cos(y), ok = g.ride.on ? 0 : 1; S.v = (this.v.x * s + this.v.z * c) * ok; S.side = (this.v.x * c - this.v.z * s) * ok; if (Math.hypot(S.v, S.side) < 0.18) S.v = S.side = 0; S.dt = dt; S.crouch = clamp((0.93 - tall / this.top) / 0.27);
    h.yaw = y; h.look = 0; h.pitch = 0; const b = h.bone(h.beast.at.Neck, V()); if (b.y > 0.2) { const o = V(b.x * c + b.z * s, 0, -b.x * s + b.z * c).multiplyScalar(k); const f = 1 - Math.exp(-dt * 14); this.off.x += (o.x - this.off.x) * f; this.off.z += (o.z - this.off.z) * f; this.lift = damp(this.lift || 0, clamp(n.y - p.y - b.y * k - 0.02, -0.3, 0.06), 12, dt); }
    h.pos.set(n.x - this.off.x - s * 0.035, p.y + (this.lift || 0), n.z - this.off.z - c * 0.035); const L = vr.hand(-1), R = vr.hand(1), at = (q) => { const w = q.grip.getWorldPosition(V()).sub(h.pos).divideScalar(k); return { p: V(w.x * c - w.z * s, w.y, w.x * s + w.z * c) }; }; S.vr = L && R ? { L: at(L), R: at(R) } : null; const W = g.kit.worn; h.wear(Object.keys(FIT).filter((i) => W[i] && FIT[i][0] !== 'Head')); h.update(dt, S);
  }
}

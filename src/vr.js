// Headset play: your hands are where the controllers are, the left stick walks, the right one turns, and the book opens in front of you.
import * as THREE from 'three';
import { clamp, damp, angDiff } from './util.js';
import { BOARD, drawBoard } from './board.js';
import { Hand, Sleeve, FIST, N, mix, pose } from './hand.js';
import { fistOf, gripOf } from './grips.js';
import { type } from './icons.js';
import { Cuff, readings } from './cuff.js';
import { GUN } from './guns.js';
import { WEAPON } from './items.js';
import { NOCK } from './held.js';
import { U } from './core.js';
import { Reach } from './reach.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), v1 = V(), v2 = V(), v3 = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
// an empty hand round a controller: nothing touched, and everything held down. In between, each finger goes as far as its own button
const LOOSE = pose([0.04, 0.12, 0.16, 0.08], [0.02, 0.42, 0.5, 0.3], [-0.02, 0.5, 0.56, 0.32], [-0.06, 0.55, 0.6, 0.34], [-0.25, -0.1, 0.1, 0.02, 0], 0.05), SHUT = FIST, W = new Float32Array(N);

export class VR {
  // app: { renderer, scene, camera, rig, world, player, map, travel(place), skipTime(), toggleStorm(), sound }
  constructor(app) {
    for (const k of ['renderer', 'scene', 'camera', 'rig', 'world', 'player', 'sound', 'map']) this[k] = app[k]; this.app = app; this.hands = []; this.turned = false; this.aim = null; this.dim = 0;
    for (let i = 0; i < 2; i++) {
      const grip = this.renderer.xr.getControllerGrip(i), ray = this.renderer.xr.getController(i), h = { grip, ray, src: null, prev: {}, mitt: null };
      ray.addEventListener('connected', (e) => { h.src = e.data; this.dress(h); }); ray.addEventListener('disconnected', () => { h.src = null; if (h.mitt) h.mitt.visible = false; });
      this.rig.add(grip, ray); this.hands.push(h);
    }
    // the book: one big panel that stands still in front of you
    this.leaf = new THREE.Mesh(new THREE.PlaneGeometry(1.44, 0.954), new THREE.MeshBasicMaterial({ fog: false, toneMapped: false, transparent: true, side: THREE.DoubleSide })); this.leaf.visible = false; this.leaf.renderOrder = 30; this.scene.add(this.leaf); this.bookOn = false; this.black = 0; this.lineT = 0;
    // teleport arc and landing ring
    this.arc = new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff9a4d', fog: false }), 26); this.arc.frustumCulled = false;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.36, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff7a2f', side: THREE.DoubleSide })); this.arc.visible = this.ring.visible = false; this.scene.add(this.arc, this.ring);
    this.dot = new THREE.Mesh(new THREE.SphereGeometry(0.006, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff7a2f' })); this.dot.visible = false; this.scene.add(this.dot);
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0016, 1, 5).rotateX(Math.PI / 2).translate(0, 0, -0.5), new THREE.MeshBasicMaterial({ color: '#ffb27a' })); this.beam.visible = false; this.scene.add(this.beam);
    // what you're about to do, by the right hand; what you just got, floating up from it; and the piece wheel
    this.cuff = null; this.lit = false; this.pop = this.panel(0.2, 0.03, 640); this.hint = this.panel(0.13, 0.0165, 640); this.pop.renderOrder = this.hint.renderOrder = 31; this.note = this.panel(0.24, 0.086, 640); this.wheelP = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.44), new THREE.MeshBasicMaterial({ transparent: true, fog: false, toneMapped: false, depthTest: false })); this.wheelP.renderOrder = 40; this.wheelP.visible = false; this.rig.add(this.wheelP); this.tip = V(); this.was = V(); this.swingCd = 0;
    // comfort shade at the edge of view while walking
    this.shade = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, fog: false, uniforms: { k: { value: 0 }, r: { value: 0 }, f: { value: 0 }, b: { value: 0 }, s: { value: 0 } }, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform float k,r,f,b,s;void main(){float a=acos(clamp(-normalize(p).z,-1.,1.));gl_FragColor=vec4(mix(mix(mix(mix(vec3(.01,.03,.05),vec3(.2,.24,.02),s),vec3(.7,.85,.95),f),vec3(.42,.03,.01),r),vec3(.01,.03,.04),b),max(smoothstep(mix(1.5,.42,k),mix(1.7,.78,k),a)*step(.01,k),b));}' })); this.shade.renderOrder = 999; this.shade.frustumCulled = false; this.camera.add(this.shade);
    this.sign = null; this.signT = 0; this.reach = new Reach(this); this.boss = null;
    this.renderer.xr.addEventListener('sessionstart', () => this.begin()); this.renderer.xr.addEventListener('sessionend', () => this.end());
  }
  label(lines, w, h, size = 40) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const x = c.getContext('2d'), font = (i) => type(i ? 520 : 780, i === 0 ? size * 1.15 : size * 0.94, i ? 100 : 113); let wide = 0; lines.forEach((t, i) => { x.font = font(i); wide = Math.max(wide, x.measureText(t).width); }); wide = Math.min(1024, wide + 96); x.fillStyle = 'rgba(14,16,19,.86)'; x.beginPath(); x.roundRect((1024 - wide) / 2, 0, wide, c.height, 34); x.fill(); x.textAlign = 'center'; x.textBaseline = 'middle';
    lines.forEach((t, i) => { x.fillStyle = i ? 'rgba(255,255,255,.82)' : '#fff'; x.font = font(i); x.fillText(t, 512, c.height * (i + 0.5) / lines.length + (i ? -4 : 5), 950); });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, fog: false, toneMapped: false }));
  }
  dress(h) { h.side = h.src.handedness === 'left' ? -1 : 1; const P = (this.paws ||= {}); h.mitt = P[h.side] ||= new Hand(h.side, { short: true }); h.mitt.visible = true; h.grip.add(h.mitt.obj); (this.arms ||= {})[h.side] ||= new Sleeve(h.mitt); this.rig.add(this.arms[h.side].obj); h.does = null; if (h.side < 0) { this.cuff ||= new Cuff(this.world.prop, { low: true, big: 1.16 }); this.cuff.on(h.mitt); } }
  hand(side) { return this.hands.find((h) => h.src && h.side === side); }
  get active() { return this.renderer.xr.isPresenting; }
  /** sitting down, you still stand in the game */
  get lift() { return this.app.prefs.sit ? 0.45 : 0; }
  begin() {
    this.renderer.xr.setFoveation(1); this.settle = 4; this.bookOn = false;
this.teach();
  }
  end() { U.uClear.value = 0; this.play.held.add(this.play.tool); this.play.look(); this.lit = this.touching = this.note.visible = this.pop.visible = this.hint.visible = this.wheelP.visible = false; if (this.boss) this.boss.visible = false; this.player.hang = false; this.leaf.visible = this.bookOn = false; this.arc.visible = this.ring.visible = this.dot.visible = this.beam.visible = false; this.shade.material.uniforms.k.value = 0; this.shade.material.uniforms.b.value = 0; if (this.sign) this.sign.visible = false; if (this.board) this.board.visible = false; }
  /** the controls board: hangs ahead until a trigger is pulled, you walk off, or a minute goes by */
  teach() {
    if (!this.board) { const c = Object.assign(document.createElement('canvas'), { width: BOARD[0], height: BOARD[1] }), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; this.board = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.29), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false })); this.board.renderOrder = 29; this.scene.add(this.board); }
    drawBoard(this.board.material.map.image.getContext('2d')); this.board.material.map.needsUpdate = true; this.board.material.opacity = 0; this.boardT = 60; this.boardNew = true; this.board.visible = true;
  }
  lesson(dt, L, R, yaw) {
    const B = this.board; if (!B?.visible) return; this.head(v1); if (this.boardNew) { this.boardNew = false; const k = this.room(yaw, v1.y - 0.1, 1.8, 0.8); B.scale.setScalar(k); B.position.set(v1.x - Math.sin(yaw) * 1.8 * k, v1.y - 0.1, v1.z - Math.cos(yaw) * 1.8 * k); B.rotation.y = yaw; }
    this.boardT -= dt; if (this.bookOn || Math.hypot(B.position.x - v1.x, B.position.z - v1.z) > 5.5) this.boardT = Math.min(this.boardT, 0.3); if (this.boardT < 59.2 && this.boardT > 0.3) for (const h of [L, R]) if (h && this.hit(h, 0)) { this.boardT = 0.3; this.pulse(h, 0.4, 40); this.app.sound.click(); }
    B.material.opacity = clamp((60 - this.boardT) * 3) * clamp(this.boardT * 3.4); if (this.boardT <= 0) B.visible = false;
  }
  // A sign that floats ahead, standing still in the world rather than stuck to the eyes.
  say(lines, secs = 5) { if (this.sign) { this.scene.remove(this.sign); this.sign.material.map.dispose(); this.sign.material.dispose(); } this.sign = this.label(lines, 1.25, 0.03 + lines.length * 0.105, 46); this.sign.material.transparent = true; this.sign.material.depthWrite = false; this.sign.renderOrder = 27; this.scene.add(this.sign); this.signT = secs; this.signNew = true; }
  panel(w, h, px) { const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false })); m.renderOrder = 27; m.visible = false; m.cv = c; this.rig.add(m); return m; }
  face(m, at, up, ox = 0) { m.position.copy(at.position); m.position.y += up; const h = this.rig.worldToLocal(this.head(V())); m.lookAt(this.rig.localToWorld(h.clone())); m.translateX(ox); }
  feed(t) { this.line = t = t ? t[0].toUpperCase() + t.slice(1) : t; this.lineT = 2.4; this.popped = null; }
  /** the leather cuff on your left arm. It can be read once it is turned to your eyes and you look at it. A tap on the hide with the other hand, or the left trigger, turns the page */
  wristband(dt, L, R) {
    const w = this.cuff, g = this.play; if (!w || !L) return; w.look(); const eye = this.head(v1), d = v2.copy(w.mid).sub(eye), l = d.length(), face = -d.dot(w.nrm) / l, see = d.dot(v3.set(0, 0, -1).applyQuaternion(this.camera.getWorldQuaternion(q1))) / l, on = !this.bookOn && !g.dead && l < 0.85 && (this.lit ? face > 0.34 && see > 0.82 : face > 0.52 && see > 0.9);
    this.litT = on ? (this.litT || 0) + dt : 0; if (on !== this.lit && (!on || this.litT > 0.09)) { this.lit = on; if (on) { this.pulse(L, 0.25, 22); this.sound.click(0.3); if ((this.app.prefs.cuff || 0) < 2) { this.app.prefs.cuff = (this.app.prefs.cuff || 0) + 1; this.app.store?.(); this.hintT = 6; } } }
    let turn = 0, touch = false; if (this.lit && R?.mitt) { const near = Math.min(w.gap(R.mitt.tip(v1)), w.gap(R.grip.getWorldPosition(v2)) - 0.045); touch = near < (this.touching ? 0.14 : 0.1) && !g.flame; if (near > 0.05) this.ready = true; else if (near < 0.02 && this.ready && this.litT > 0.35) { this.ready = false; turn = 1; this.pulse(R, 0.35, 24); } } this.touching = touch;
    if (this.lit && this.litT > 0.25 && g.kind !== 'gun' && this.hit(L, 0)) turn = 1; if (turn) { w.flip(1); this.sound.click(0.45); this.pulse(L, 0.35, 30); this.hintT = Math.min(this.hintT || 0, 0.2); }
    w.update(dt, !!this.lit, this.camera, () => readings(this.app, this.lineT > 0 ? this.line : ''), 0.24);
    // the first times you look, a line beside it says how to turn the page
    this.hintT = Math.max(0, (this.hintT || 0) - dt); const H = this.hint; if (this.hintT > 0 && this.lit) { if (!H.done) { H.done = 1; this.write(H, 'Tap it for more'); } H.visible = true; H.material.opacity = clamp(this.hintT * 4) * clamp((6 - this.hintT) * 3); this.face(H, { position: this.rig.worldToLocal(v1.copy(w.mid)) }, 0.062); } else H.visible = false;
  }
  /** one line of words on a small panel */
  write(m, t, col = '#fff') { const c = m.cv, x = c.getContext('2d'), W = c.width, H = c.height; x.clearRect(0, 0, W, H); x.font = type(760, H * 0.52, 92); const w = Math.min(W, x.measureText(t).width + H * 0.8); x.fillStyle = 'rgba(12,13,16,.86)'; x.beginPath(); x.roundRect((W - w) / 2, 0, w, H, H / 2); x.fill(); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = col; x.fillText(t, W / 2, H * 0.54, W - H * 0.7); m.material.map.needsUpdate = true; }
  /** what you just picked up or did floats up from the hand that did it */
  float(R) { const P = this.pop, k = 2.4 - this.lineT; if (this.lineT <= 0 || !R || this.bookOn) { P.visible = false; return; } if (this.popped !== this.line) { this.popped = this.line; this.write(P, this.line); } P.visible = true; P.material.opacity = clamp(k * 7) * clamp(this.lineT * 2.2); this.face(P, R.grip, (this.note.visible ? 0.235 : 0.13) + 0.035 * (1 - Math.exp(-k * 2.2))); }
  // ---- the book ----
  /** how near a page has to hang so that no wall, trunk or bank cuts into it: 1 is where it likes to be. from v1, the eyes */
  room(yaw, y, far, half) { let d = far; for (const s of [-1, 0, 1]) { const a = s * Math.atan(half / far), h = this.play.guns.ray(V(v1.x, y, v1.z), V(-Math.sin(yaw - a), 0, -Math.cos(yaw - a)), far * 1.5); d = Math.min(d, h.t * Math.cos(a) - 0.08); } return clamp(d / far, 0.45, 1); }
  book(tab, arg) { const P = this.app.panel; this.bookOn = true; this.play.closeWheel(false); this.wheelP.visible = false; P.over = -1; P.show(tab || P.tab, arg); if (P.tab === 'map') this.map.centre(); this.head(v1); const yaw = this.player.yaw, y = Math.max(v1.y - 0.12, this.player.y + 0.95), k = this.room(yaw, y, 1.45, 0.72); this.leaf.scale.setScalar(k); this.leaf.position.set(v1.x - Math.sin(yaw) * 1.45 * k, y, v1.z - Math.cos(yaw) * 1.45 * k); this.leaf.rotation.set(0, yaw, 0); this.leaf.visible = true; P.dirty = true; this.sound.click(); }
  shut() { this.bookOn = false; this.leaf.visible = false; this.beam.visible = this.dot.visible = false; this.map.live = false; }
  read(dt, L, R) {
    const P = this.app.panel, h = R || L; this.beam.visible = this.dot.visible = false; this.dot.scale.setScalar(1); if (!h) return; this.leaf.updateMatrixWorld(true); const o = h.ray.getWorldPosition(V()), q = h.ray.getWorldQuaternion(new THREE.Quaternion()), d = V().set(0, 0, -1).applyQuaternion(q), inv = this.leaf.matrixWorld.clone().invert(), lo = o.clone().applyMatrix4(inv), ld = o.clone().add(d).applyMatrix4(inv).sub(lo), t = -lo.z / ld.z, x = (lo.x + ld.x * t) / 1.44 + 0.5, y = 0.5 - (lo.y + ld.y * t) / 0.954, on = t > 0 && x > 0 && x < 1 && y > 0 && y < 1; this.beam.visible = true; this.beam.position.copy(o); this.beam.quaternion.copy(q); this.beam.scale.z = on ? t : 0.5; let over = -1; const px = x * 1600, py = y * 1060;
    if (on) { this.dot.visible = true; this.dot.position.copy(o).addScaledVector(d, t - 0.006); (P.hits || []).forEach((b, i) => { if (px > b.x && px < b.x + b.w && py > b.y && py < b.y + b.h) over = i; }); } if (over !== P.over) { P.over = over; P.dirty = true; if (over >= 0) this.pulse(h, 0.12, 12); } if (this.hit(h, 0)) { if (over >= 0) { this.sound.click(0.6); this.pulse(h, 0.5, 40); P.hits[over].go(px, py); P.dirty = true; if (!this.bookOn) return; } }
    const sy = h.src?.gamepad?.axes[3] || 0; if (Math.abs(sy) > 0.3) { if (P.tab === 'map') this.map.zoom(1 - sy * dt * 1.6); else P.scroll = clamp(P.scroll + sy * dt * 1100, 0, P.max || 0); P.dirty = true; } if (P.dirty && (this.pt = (this.pt || 0) - dt) < 0) { this.pt = P.tab === 'map' ? 0.12 : 0.05; P.dirty = P.tab === 'map' && this.map.fresh; const cv = P.canvas(); if (!this.leafT) { this.leafT = new THREE.CanvasTexture(cv); this.leafT.colorSpace = THREE.SRGBColorSpace; this.leafT.anisotropy = 8; this.leaf.material.map = this.leafT; this.leaf.material.needsUpdate = true; } this.leafT.needsUpdate = true; }
  }
  drawNote(a, b, d, bad) { const k = [a, b, d, bad].join('|'); if (k === this.nk) return; this.nk = k; const c = this.note.cv, x = c.getContext('2d'), W = c.width, H = c.height; x.clearRect(0, 0, W, H); x.fillStyle = 'rgba(14,16,19,.86)'; x.beginPath(); x.roundRect(0, 0, W, H, 40); x.fill(); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.font = type(800, 66); const t = b || d; x.fillText(a, W / 2, H * (t ? 0.33 : 0.52), W - 44); if (t) { x.fillStyle = bad ? '#ff8578' : '#ffb27a'; x.font = type(600, 46); x.fillText(bad && d ? d : t, W / 2, H * 0.72, W - 44); } this.note.material.map.needsUpdate = true; }
  // ---- hands ----
  /** where the bow goes while its string is drawn: along the line from one hand to the other */
  nockTo(L, R) {
    const T = this.play.tool, a = L.grip.getWorldPosition(v1), b = R.grip.getWorldPosition(v2), z = b.sub(a).normalize(), up = v3.set(0, 0, -1).applyQuaternion(L.grip.getWorldQuaternion(q1)); up.addScaledVector(z, -up.dot(z)).normalize(); const x = V().crossVectors(up, z), F = fistOf(this.play.what); L.grip.updateWorldMatrix(true, false);
    q2.setFromRotationMatrix(m1.makeBasis(x, up, z)); T.quaternion.copy(q1.invert().multiply(q2)); T.position.setFromMatrixPosition(F).applyQuaternion(T.quaternion).negate(); T.updateMatrix(); T.updateWorldMatrix(false, false);
  }
  /** a hand on the thing held, not quite where the controller is. on: the thing. k: the hold. at: how far along the thing it has moved */
  lay(h, on, k, at) { const o = h.mitt.obj; h.grip.updateWorldMatrix(true, false); on.updateWorldMatrix(true, false); m1.copy(h.grip.matrixWorld).invert().multiply(on.matrixWorld); if (at) m1.multiply(m2.makeTranslation(at.x, at.y, at.z)); m1.multiply(fistOf(k)).decompose(o.position, o.quaternion, o.scale); h.laid = true; h.does = k; }
  /** where a wrist is, in the room */
  wrist(h, out) { const m = h.mitt.obj; return out.copy(h.mitt.bone[0].position).applyQuaternion(m.quaternion).add(m.position).applyQuaternion(h.grip.quaternion).add(h.grip.position); }
  /** where your hands are, seen from your own body: what the others draw */
  pose(yaw) { const O = [], p = this.player ?? this.play.player, inv = new THREE.Quaternion().setFromAxisAngle(UP, -(yaw + Math.PI)); for (const s of [-1, 1]) { const h = this.hand(s); if (!h?.mitt) return null; const w = this.wrist(h, V()); this.rig.localToWorld(w); w.x -= p.pos.x; w.y -= p.y; w.z -= p.pos.z; w.applyQuaternion(inv); const q = h.mitt.obj.getWorldQuaternion(new THREE.Quaternion()).premultiply(inv).multiply(s > 0 ? TO_R : TO_L); O.push(...w.toArray().map((n) => Math.round(n * 100) / 100), ...q.toArray().map((n) => Math.round(n * 100) / 100)); } return O; }
  /** the wrist bends the way yours must: toward an elbow worked out from your head, your hand and an arm of ordinary length */
  elbow(h, dt) {
    const m = h.mitt, s = h.side, w = this.wrist(h, v1), f = v2.set(0, 0, -1).applyQuaternion(this.camera.quaternion), y = Math.atan2(-f.x, -f.z), t = angDiff((this.chest ??= y), y); if (Math.abs(f.y) < 0.9 && Math.abs(t) > 0.3) this.chest += (t - Math.sign(t) * 0.3) * (1 - Math.exp(-5 * dt));
    const S = v2.set(s * 0.18, -0.25, 0.04).applyAxisAngle(UP, this.chest).add(this.camera.position).sub(w), D = clamp(S.length(), 0.08, 0.565); S.normalize(); const c = clamp((0.27 * 0.27 + D * D - 0.09) / (0.54 * D), -1, 1), P = v3.set(s * 0.5, -1, 0.35).applyAxisAngle(UP, this.chest); P.addScaledVector(S, -P.dot(S)).normalize(); S.multiplyScalar(c).addScaledVector(P, Math.sqrt(1 - c * c));
    (h.fore ||= S.clone()).lerp(S, 1 - Math.exp(-20 * dt)); m.arm(S.copy(h.fore).applyQuaternion(q1.copy(h.grip.quaternion).multiply(m.obj.quaternion).invert()), 0.5);
  }
  /** the rest of each arm, last of all: from the hand as it now is to the shoulder */
  sleeves() { for (const s of [-1, 1]) { const A = this.arms?.[s], h = this.hand(s); if (!A) continue; A.obj.visible = !!h?.mitt?.visible && h.grip.visible; if (!A.obj.visible) continue; h.grip.updateMatrix(); A.set(h.grip.matrix, v2.set(s * 0.19, -0.27, 0.05).applyAxisAngle(UP, this.chest ?? 0).add(this.camera.position)); } }
  /** every finger does what yours does: the trigger is the first finger, the grip is the other three, and the thumb comes down on a stick or a button */
  fingers(dt) {
    const find = (k) => this.play.shapeOf(k);
    for (const h of this.hands) {
      const m = h.mitt, B = h.src?.gamepad?.buttons; if (!m || !h.src) continue; const val = (i) => Math.max(B?.[i]?.value || 0, B?.[i]?.pressed ? 1 : 0), on = (i) => !!(B?.[i]?.touched || val(i) > 0.02);
      if (!h.laid) { const e = 1 - Math.exp(-22 * dt); m.obj.position.lerp(v1.set(0, 0, 0), e); m.obj.quaternion.slerp(q1.identity(), e); } h.laid = false; this.elbow(h, dt);
      if (h.does) { m.hold(gripOf(h.does, find)); m.pull = val(0); m.update(dt, 22); continue; }
      let a = on(0) ? 0.34 + 0.66 * val(0) : 0, b = on(1) ? 0.12 + 0.88 * val(1) : 0, c = [3, 4, 5].some(on) ? 0.82 : 0; if (this.touching && h.side > 0) { a = 0; b = 0.94; c = 0.86; } if (h.hold) { const s = h.hold.b ? clamp(1.02 - h.hold.size * 3.1, 0.34, 0.86) : h.hold.nade ? 0.72 : 0.6; a = Math.max(a, s * 0.92); b = s; c = s * 0.8; } W.fill(b); W.fill(a, 0, 4); W.fill(c, 16, 21); W.fill(0, 22); const f = (h.free ||= { p: new Float32Array(N), G: gripOf('axeS', find).G, ao: null }); mix(LOOSE, SHUT, W, f.p); m.pull = 0; m.hold(f); m.update(dt, 34);
    }
  }
  // tools in the right hand, and the bow in the left
  work(dt, L, R, yaw) {
    if (L) L.does = null; if (R) R.does = null;
    const g = this.play, k = g.kind, W = this.wheelP, busy = this.reach.busy; U.uClear.value = this.bookOn || this.board?.visible ? 2.4 : 0.45; this.swingCd -= dt; this.lineT -= dt; if (k !== 'gun') this.two = false; this.wristband(dt, L, R); if (this.touching) { g.closeWheel(false); W.visible = this.note.visible = g.tool.visible = g.bases.ghost.visible = g.bases.lit.visible = false; this.swingCd = 0.3; this.nocked = false; this.hit(R, 0); this.hit(R, 1); this.gripWas = true; return; } if (busy & 2) { g.closeWheel(false); W.visible = this.note.visible = g.tool.visible = g.bases.ghost.visible = g.bases.lit.visible = false; this.nocked = false; this.swingCd = 0.3; this.gripWas = true; this.hit(R, 0); this.hit(L, 0); this.was.copy(this.tip); return; } if (busy & 1) this.hit(L, 0); const sail = g.ride.on, live = R && !this.bookOn && !g.dead && !this.player.swim && !g.ride.up; this.note.visible = false; if (!live) { g.closeWheel(false); W.visible = false; g.tool.visible = false; g.bases.ghost.visible = g.bases.lit.visible = false; if (!this.bookOn) { if (R) { this.hit(R, 0); this.hit(R, 1); } if (L) this.hit(L, 0); } if (this.player.swim && R && !this.bookOn) { const n = g.reachFor(R.grip.getWorldPosition(V()), null, 1.6, 0.5); if (n && R.src.gamepad?.buttons[0]?.pressed && !this.sw0) g.take(n); this.sw0 = R.src.gamepad?.buttons[0]?.pressed; } return; }
    const bow = k === 'bow' && L, home = bow ? L.grip : R.grip; if (g.tool.parent !== home) { home.add(g.tool); g.look(); } g.tool.visible = true; (bow ? L : R).does = g.what === 'hands' || (bow && busy & 1) ? null : g.what; if (bow && busy & 1) g.tool.visible = false; const o = R.ray.getWorldPosition(V()), q = R.ray.getWorldQuaternion(new THREE.Quaternion()), d = V().set(0, 0, -1).applyQuaternion(q), trig = this.hit(R, 0), held = !!R.src.gamepad?.buttons[0]?.pressed, grip = !!R.src.gamepad?.buttons[1]?.pressed, ry = Math.atan2(-d.x, -d.z);
    if (g.flame) { const h = g.tool.localToWorld(V().set(0, 0.33, 0)); g.flame.move(h.x, h.y, h.z); g.glow.x = this.player.pos.x; g.glow.z = this.player.pos.z; }
    // the wheel, chosen with the right stick while the grip is held
    if (grip && !g.wheel && !this.gripWas && g.openWheel(false)) { this.wt ||= new THREE.CanvasTexture(document.getElementById('wheelCv')); this.wt.colorSpace = THREE.SRGBColorSpace; W.material.map = this.wt; W.material.needsUpdate = true; this.wt.needsUpdate = true; W.visible = true; this.pulse(R, 0.4, 40); }
    this.gripWas = grip; if (g.wheel) { this.face(W, R.grip, 0.2); const sx = R.src.gamepad.axes[2] || 0, sy = R.src.gamepad.axes[3] || 0; if (Math.hypot(sx, sy) > 0.5 && g.turnTo(Math.atan2(sy, sx))) { this.wt.needsUpdate = true; this.pulse(R, 0.2, 18); } if (!grip) { g.closeWheel(); W.visible = false; this.pulse(R, 0.5, 50); } return; }
    const note = (a, b, c, bad) => { this.drawNote(a, b, c, bad); this.note.visible = true; const G = k === 'gun'; this.note.scale.setScalar(G ? 0.62 : 1); this.face(this.note, R.grip, G ? -0.13 : 0.17); };
    if (k === 'gun') return this.shoot(dt, L, R, o, q, d, trig, sail, note);
    // draw the string back with the right hand, let go of the trigger to shoot
    if (bow) { const a = L.grip.getWorldPosition(V()), b = R.grip.getWorldPosition(V()), gap = a.distanceTo(b); if (trig && !g.wheel && g.kit.has(g.shots) && gap < 0.42) { this.nocked = true; this.pulse(R, 0.3, 30); } if (this.nocked) { g.pull = clamp((gap - 0.17) / 0.43); if (Math.abs(g.pull - (this.pw || 0)) > 0.12) { this.pw = g.pull; this.pulse(R, 0.1 + g.pull * 0.3, 14); } g.bend(g.pull); this.nockTo(L, R); this.lay(L, g.tool, g.what); this.lay(R, g.tool, 'nock', v3.set(0, g.nockY, g.draws)); if (!held) { this.nocked = false; g.look(); const v = a.clone().sub(b).normalize(); if (g.pull > 0.18) this.pulse(L, 0.9, 70); g.letGo(a.addScaledVector(v, 0.05), v, g.pull); g.bend(0); } return; } g.bend(0); }
    // reach out with either hand to pick up, open or close
    let near = null; for (const h of [R, L]) { if (!h || sail || (h === L && busy & 1)) continue; const p = h.grip.getWorldPosition(V()), n = g.reachFor(p, null, 1.3, 0.3); if (n) { near = n; if ((h === R ? trig : this.hit(h, 0))) { if (n.loose && n.loose.kind !== 'drop') this.reach.grab(h, n.loose, this.reach.palm(h), true); else g.take(n); this.pulse(h, 0.6, 60); return; } break; } }
    if (!near && !sail) { const n = g.reachFor(o, d, 2.4, 0.3); if (n && k !== 'plan' && k !== 'hammer') { near = n; if (trig && k !== 'rod') { if (n.loose && n.loose.kind !== 'drop') this.reach.grab(R, n.loose, this.reach.palm(R), true); else g.take(n); this.pulse(R, 0.6, 60); return; } } } if (L && !(busy & 1) && this.hit(L, 0) && this.reach.at('mouth', this.reach.palm(L), this.reach.yaw)) { g.steeds.call(); this.pulse(L, 0.5, 60); return; }
    if (sail && k !== 'bow' && k !== 'rod') { this.seat = Math.min(9, (this.seat || 0) + dt); if (this.seat < 5) note(g.ride.off(), 'Trigger'); if (trig) { g.ride.leave(); this.pulse(R, 0.5, 50); } return; }
    if (!sail) g.aim(o, d, ry); if (near) { const t = g.label(near).split(':'); note(t[0], (t[1] || '').trim(), '', false); } else if (k === 'plan' || k === 'hammer') { const c = (g.ck || '').split('|'); note(c[0], c[1], c[2], c[3] === 'true'); } else if (k === 'bow') note(`${g.inv[g.shots] || 0} ${g.shots}s`, 'Trigger by the string, pull back, let go');
    if (k === 'plan' || k === 'hammer') { if (trig) this.pulse(R, g.use() ? 0.8 : 0.2, 70); return; } if (k === 'rod') { if (g.ride.line) { if (g.ride.fish(dt, g.tool.localToWorld(V().set(0, 1.613, 0.017)))) this.pulse(R, 0.7, 40); note('Wait for the float to dip', 'Trigger to pull'); } if (trig) { g.angle(o, d); this.pulse(R, 0.5, 50); } return; } if (k === 'bow') return;
    // a real swing: the end of the tool moving fast enough to bite
    const S = g.stats(), long = k === 'arm' ? WEAPON[g.arm]?.long || 0.42 : k === 'hit' && g.using === 'hands' ? 0.06 : 0.42; R.grip.updateWorldMatrix(true, false); this.tip.set(0, 0, -long).applyMatrix4(R.grip.matrixWorld); const mv = v1.copy(this.tip).sub(this.was).sub(v2.copy(this.rig.position).sub(this.rigWas || this.rig.position)), sp = mv.length() / Math.max(dt, 0.005); (this.rigWas ||= V()).copy(this.rig.position); (this.speed ||= V()).lerp(v2.copy(mv).divideScalar(Math.max(dt, 0.005)), 0.5);
    // a spear or a knife: hold the trigger, throw, and let go of the trigger as your arm comes forward
    if (g.throws) { if (trig) { this.ready = this.world.t; this.pulse(R, 0.25, 30); } if (this.ready) { if (held) { note('Throw it', 'Let go of the trigger as your arm comes forward'); this.was.copy(this.tip); this.swingCd = 0.2; return; } const quick = this.world.t - this.ready < 0.25, s = this.speed.length(); this.ready = 0; if (s > 2.2) { const to = this.speed.clone().divideScalar(s), look = V().set(0, 0, -1).applyQuaternion(this.camera.getWorldQuaternion(q1)); if (to.dot(look) > 0.75) to.lerp(look, 0.45).normalize(); to.y += 0.03; if (g.hurl(this.tip.clone(), to.normalize(), clamp(s * 3.2, 9, 27))) { this.was.copy(this.tip); return; } } else if (quick) { this.swingCd = 0.62; g.sound.whoosh(); if (g.strike(this.head(V()), d, S.reach)) this.pulse(R, 0.9, 90); this.was.copy(this.tip); return; } } } else this.ready = 0;
    if (S && this.swingCd < 0) { if (sp > 2 && sp < 40) { const dir = mv.clone().normalize(), from = this.was.clone().addScaledVector(dir, -0.25); if (k === 'hit') this.match(from, dir, mv.length() + 0.45); if (g.strike(from, dir, mv.length() + 0.45)) { this.swingCd = 0.38; this.pulse(R, 0.9, 90); } } else if (trig) { this.swingCd = 0.62; g.sound.whoosh(); if (k === 'hit') this.match(this.head(V()), d, S.reach); if (g.strike(this.head(V()), d, S.reach)) this.pulse(R, 0.9, 90); } } this.was.copy(this.tip);
    // with nothing in them, both fists count
    if (k === 'hit' && g.using === 'hands' && L) { L.grip.updateWorldMatrix(true, false); const p = V(0, 0, -0.06).applyMatrix4(L.grip.matrixWorld), m = p.clone().sub(this.wasL ||= p.clone()).sub(v2), s = m.length() / Math.max(dt, 0.005); if (this.swingCd < 0 && s > 2 && s < 40) { const e = m.clone().normalize(), from = this.wasL.clone().addScaledVector(e, -0.25); this.match(from, e, m.length() + 0.45); if (g.strike(from, e, m.length() + 0.45)) { this.swingCd = 0.38; this.pulse(L, 0.9, 90); } } this.wasL.copy(p); }
  }
  // a gun: held in the right hand, steadied with the left. Left trigger loads it
  shoot(dt, L, R, o, q, d, trig, sail, note) {
    const g = this.play, busy = this.reach.busy, N = g.guns, G = GUN[N.id], T = g.tool; if (!G) return; R.grip.updateWorldMatrix(true, false); const at = R.grip.getWorldPosition(V()), gq = R.grip.getWorldQuaternion(new THREE.Quaternion()).invert(), up = V().set(0, 1, 0).applyQuaternion(q), dir = d.clone(); let two = false;
    if (G.two && L && !(busy & 1) && L.src.gamepad?.buttons[1]?.pressed) { const l = L.grip.getWorldPosition(V()).sub(at), m = l.length(); if (m > 0.14 && m < 0.75 && l.divideScalar(m).dot(d) > 0.55) { dir.copy(l); two = true; } } if (!G.two && L && !(busy & 1) && L.src.gamepad?.buttons[1]?.pressed && L.grip.getWorldPosition(v3).distanceTo(at) < 0.17) two = true; if (two !== this.two) { this.two = two; if (two) this.pulse(L, 0.4, 40); }
    const z = dir.clone().negate(), x = V().crossVectors(up, z).normalize(), y = V().crossVectors(z, x), w = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); w.multiply(q1.setFromAxisAngle(v2.set(1, 0, 0), N.k * (two ? 0.05 : 0.11))); T.quaternion.copy(gq).multiply(w); T.position.copy(v3.setFromMatrixPosition(fistOf(N.id)).applyQuaternion(w).negate()).add(at).addScaledVector(dir, -N.k * 0.03).applyMatrix4(m1.copy(R.grip.matrixWorld).invert()); T.updateMatrix(); T.updateWorldMatrix(false, false); this.lay(R, T, N.id); if (two) this.lay(L, T, N.id + 'F', N.back ? v3.set(0, 0, N.back) : null);
    let near = null; if (!sail) for (const h of [L, R]) { if (!h) continue; const n = g.reachFor(h.grip.getWorldPosition(V()), null, 1.3, 0.3); if (n) { near = n; if (h === R ? false : this.hit(L, 0)) { g.take(n); this.pulse(h, 0.6, 60); return; } break; } } const W = N.words(); if (near) { const t = g.label(near).split(':'); note(t[0], 'Left trigger', '', false); } else note(W[0], W[2] || W[1], '', W[3]);
    const m = V(...G.muzzle).applyMatrix4(T.matrixWorld), h = N.ray(m, dir, 90); this.dot.visible = true; this.dot.position.copy(m).addScaledVector(dir, h.t - 0.02); this.dot.scale.setScalar(clamp(h.t * 0.35, 0.8, 14)); if ((trig || (G.auto && N.st().m && R.src.gamepad?.buttons[0]?.pressed)) && N.fire(m, dir, two ? 1 : G.two ? 0.35 : 0.85)) { this.pulse(R, 1, 90 + G.kick * 60); if (two) this.pulse(L, 0.8, 70); } if (L && !near && !(busy & 1) && this.hit(L, 0)) { if (this.reach.at('mouth', this.reach.palm(L), this.reach.yaw)) g.steeds.call(); else N.load(); this.pulse(L, 0.5, 50); }
  }
  // rocks want a pick and trees want an axe: swap to the right one as it lands
  match(o, d, r) { const g = this.play, h = g.target(o, d, r), w = (h && (h.rock || h.ore) ? g.best('pick') || g.best() : g.best()) || 'hands'; if (h && w !== g.using) { g.using = w; g.look(); } }
  pulse(h, k, ms) { const a = h?.src?.gamepad?.hapticActuators?.[0]; if (a?.pulse) a.pulse(k, ms).catch?.(() => {}); }
  // rising edge of a button
  hit(h, i) { const now = !!h?.src?.gamepad?.buttons[i]?.pressed, was = h?.prev[i]; if (h) h.prev[i] = now; return now && !was; }
  head(o) { return this.camera.getWorldPosition(o); }
  /** how high your eyes are above the floor of your room */
  tall() { return this.head(v1).y - this.rig.position.y + this.lift; }

  update(dt) {
    const L = this.hand(-1), R = this.hand(1), p = this.player, cam = this.camera;
    this.head(v1); cam.getWorldQuaternion(q1); const f = v2.set(0, 0, -1).applyQuaternion(q1), yaw = Math.atan2(-f.x, -f.z), dive = f.y; p.yaw = yaw; p.eye = clamp(cam.position.y + this.lift, 0.7, 2.1);
    if (this.settle) { if (--this.settle) return; const w = p.spawnYaw ?? 0; this.turn(w - yaw); this.place(p.pos.x, p.pos.z); return; }
    // real steps in the room move the player too
    p.pos.x = v1.x; p.pos.z = v1.z; p.low = cam.position.y + this.lift < 1.15; this.reach.update(dt, L, R, yaw); this.head(v1);
    const g0 = this.play, ax = (h, i) => { const v = h?.src?.gamepad?.axes[i] || 0; return Math.abs(v) < 0.15 ? 0 : v; };
    const mx = ax(L, 2), mz = ax(L, 3), moving = Math.hypot(mx, mz); this.dim = damp(this.dim, moving && this.app.prefs.dim ? (0.35 + clamp(moving) * 0.45) * (this.play.ride.on ? 0.55 : 1) : 0, 9, dt); { const m = this.play.ride.m || null; if (!this.play.ride.on) this.seat = 0; if (m !== this.astride) { this.astride = m; if (m) { this.shade.material.uniforms.b.value = 1; this.turn(angDiff(yaw, m.yaw + Math.PI)); } } } { const g = this.play, bad = clamp(g.flash + clamp((40 - g.hp) / 50) * 0.7); this.shade.material.uniforms.k.value = Math.max(this.dim, bad * 0.85); this.shade.material.uniforms.r.value = clamp(bad * 1.6); const cold = clamp((34 - g.kit.v.warm) / 30); this.shade.material.uniforms.f.value = cold * (1 - clamp(bad * 2)); if (cold > 0.05) this.shade.material.uniforms.k.value = Math.max(this.shade.material.uniforms.k.value, cold * 0.6); const F = g.kit.ill.fx, ail = clamp(Math.max(F.sway, F.hot)); this.shade.material.uniforms.s.value = ail; if (ail > 0.05) this.shade.material.uniforms.k.value = Math.max(this.shade.material.uniforms.k.value, ail * (0.6 + 0.12 * Math.sin(this.world.t * 1.6))); const B = this.shade.material.uniforms.b; B.value = damp(B.value, this.black, 14, dt); }
    if (this.bookOn) { this.moving = this.running = false; } else { this.moving = moving > 0; if (L?.src?.gamepad?.buttons[3]?.pressed && !this.l3) this.dash = !this.dash; this.l3 = L?.src?.gamepad?.buttons[3]?.pressed; if (!moving) this.dash = false; this.running = this.app.running = !!this.dash && !g0.kit.blown && moving > 0.5; }
    const fly = !this.bookOn && g0.ride.glide(dt, yaw, f.y * 0.9, !!R?.src?.gamepad?.buttons[5]?.pressed); if (fly) { this.rig.position.x += g0.ride.moved[0]; this.rig.position.z += g0.ride.moved[1]; } else if (g0.ride.on) { const a = p.pos.x, b = p.pos.z; g0.ride.sailTo(dt, mx, mz, yaw, !!this.dash, !!R?.src?.gamepad?.buttons[5]?.pressed); this.rig.position.x += p.pos.x - a; this.rig.position.z += p.pos.z - b; } else if (!p.hang && !this.bookOn && !this.play.dead) {
      const s = Math.sin(yaw), c = Math.cos(yaw), run = this.running, m = Math.max(1, moving), K = g0.kit, wade = 1 - clamp(this.world.depth(p.pos.x, p.pos.z)) * 0.5, sp = p.swim ? (run ? 3.6 : 2.3) : (run ? 5.6 : K.blown ? 2 : 2.9) * wade * (1 - K.ill.fx.weak * 0.28) * (K.heavy ? 0.6 : 1) * (p.low ? 0.62 : 1), S = this.reach.stroke, x0 = p.pos.x, z0 = p.pos.z; if (p.swim) p.climb = clamp((moving ? -mz * dive * 1.3 : 0) + S.y * 0.6 + (R?.src?.gamepad?.buttons[5]?.pressed ? 1 : 0), -1.3, 1.3);
      p.push(dt, (mx * c + mz * s) / m, (-mx * s + mz * c) / m, moving ? sp : 0); if (p.swim && S.lengthSq() > 0.01) p.move(S.x * dt, S.z * dt); this.rig.position.x += p.pos.x - x0; this.rig.position.z += p.pos.z - z0; }
    if (!fly && !g0.ride.on) p.settle(dt); this.rig.position.y = p.y + this.lift;
    // the right stick turns you, in steps or smoothly. Teleport is an extra, off unless it is asked for
    const rx = ax(R, 2), rz = ax(R, 3), O = this.app.prefs;
    if (this.play.wheel || this.bookOn || fly) this.turned = true; else if (!this.aiming && Math.abs(rx) > 0.65 && Math.abs(rx) > Math.abs(rz)) { if (!O.snap) { this.turn(-Math.sign(rx) * (Math.abs(rx) - 0.5) * 3.2 * dt); this.turned = true; } else if (!this.turned) { this.turned = true; this.turn(-Math.sign(rx) * Math.PI / 6); this.pulse(R, 0.25, 25); } } else if (Math.abs(rx) < 0.35) this.turned = false;
    if (O.jump && R && rz < -0.6 && !this.bookOn && !g0.ride.on && !fly && !this.play.wheel && !this.play.dead && !this.turned) this.aiming = true;
    if (this.aiming) { this.cast(R); if (!R || rz > -0.3) { this.aiming = false; this.arc.visible = this.ring.visible = false; if (this.aim) { this.place(this.aim.x, this.aim.z, this.aim.y); this.pulse(R, 0.5, 60); this.sound.step(p.surface()); } } }
    if (this.hit(L, 4) && !g0.dead) { this.pulse(L, 0.4, 40); if (this.bookOn) this.shut(); else this.book(['chest', 'loot'].includes(this.app.panel.tab) ? 'pack' : this.app.panel.tab); }
    if (this.hit(L, 5) && !g0.dead && !this.bookOn) { g0.tend(); this.pulse(L, 0.4, 40); }
    { const A = this.hit(R, 4), B = this.hit(R, 5); if (!this.bookOn) { if (A && !g0.wheel) { g0.cycle(1); this.pulse(R, 0.3, 30); } if (B) g0.kind === 'plan' && !p.swim ? g0.rotate() : p.hang ? 0 : p.jump(); } else if (B) this.shut(); }
    this.crown(dt); this.dot.visible = this.beam.visible = false; this.lesson(dt, L, R, yaw); this.work(dt, L, R, yaw); this.float(R); this.fingers(dt); this.sleeves(); if (this.bookOn) this.read(dt, L, R); this.head(v1);
    if (this.sign) {
      if (this.signNew) { this.signNew = false; this.sign.position.set(v1.x - Math.sin(yaw) * 1.7, v1.y + -0.32, v1.z - Math.cos(yaw) * 1.7); this.sign.rotation.y = yaw; }
      if (!this.board?.visible) this.signT -= dt; this.sign.material.opacity = clamp(this.signT * 2); this.sign.visible = this.signT > 0 && !this.board?.visible;
    }
  }
  /** how much is left of the big one: a bar that hangs over its head, the same size however far away it is */
  foe(b, f) {
    const F = (this.boss ||= (() => { const m = this.panel(1, 0.15, 768); this.rig.remove(m); this.scene.add(m); m.material.depthTest = false; m.renderOrder = 28; return m; })()); this.bossT = 0.4; const k = Math.round(f * 400); if (F.k !== k) { F.k = k; const c = F.cv, x = c.getContext('2d'), W = c.width, H = c.height; x.clearRect(0, 0, W, H); x.fillStyle = 'rgba(12,13,16,.8)'; x.beginPath(); x.roundRect(0, 0, W, H, 26); x.fill(); x.font = type(800, 44, 100); x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.textAlign = 'left'; x.fillText(b.name || 'The Warden', 26, H * 0.35); x.textAlign = 'right'; x.fillStyle = 'rgba(255,255,255,.8)'; x.fillText(Math.ceil(this.play.folk.hp).toLocaleString('en'), W - 26, H * 0.35); x.fillStyle = 'rgba(255,255,255,.18)'; x.beginPath(); x.roundRect(24, H * 0.68, W - 48, 18, 9); x.fill(); x.fillStyle = '#e8452f'; x.beginPath(); x.roundRect(24, H * 0.68, Math.max(18, (W - 48) * f), 18, 9); x.fill(); F.material.map.needsUpdate = true; } this.bossAt = b;
  }
  crown(dt) { const F = this.boss; if (!F) return; this.bossT -= dt; const b = this.bossAt; F.visible = this.bossT > 0 && !this.bookOn; if (!F.visible) return; this.head(v1); F.position.set(b.x, b.y + 2.7, b.z); const d = F.position.distanceTo(v1); F.position.y += d * 0.03; F.scale.setScalar(clamp(d, 3, 95) * 0.3); F.lookAt(v1); }
  turn(a) { this.head(v1); const r = this.rig; r.position.sub(v1).applyAxisAngle(UP, a).add(v1); r.rotation.y += a; r.updateMatrixWorld(true); }
  place(x, z, y) { this.black && (this.shade.material.uniforms.b.value = 1); this.rig.updateMatrixWorld(true); this.head(v1); this.rig.position.x += x - v1.x; this.rig.position.z += z - v1.z; this.player.pos.x = x; this.player.pos.z = z; this.player.y = y ?? this.world.ground(x, z, this.player.y); this.rig.position.y = this.player.y + this.lift; this.rig.updateMatrixWorld(true); }
  cast(R) {
    this.aim = null; if (!R) return; const o = R.ray.getWorldPosition(V()), d = V().set(0, 0, -1).applyQuaternion(R.ray.getWorldQuaternion(new THREE.Quaternion())).multiplyScalar(8.2), m = new THREE.Matrix4(); let n = 0;
    for (let i = 0; i < 26; i++) { const t = i * 0.055, x = o.x + d.x * t, z = o.z + d.z * t, y = o.y + d.y * t - 4.9 * t * t, g = this.world.ground(x, z, y + 0.1); this.arc.setMatrixAt(i, m.makeTranslation(x, y, z)); n = i + 1; if (y <= g) { const q = { x, z }; this.world.resolve(q, 0.3, g + 0.5); const ok = this.world.depth(q.x, q.z) < 0.9 && this.world.open(q.x, q.z, g + 0.3) && Math.hypot(q.x - x, q.z - z) < 0.6 && Math.abs(this.world.ground(q.x, q.z, g + 0.3) - g) < 0.6; if (ok) this.aim = { ...q, y: this.world.ground(q.x, q.z, g + 0.3) }; break; } }
    this.arc.count = n; this.arc.instanceMatrix.needsUpdate = true; this.arc.visible = true; this.arc.material.color.set(this.aim ? '#ff9a4d' : '#7c8aa4'); this.ring.visible = !!this.aim; if (this.aim) this.ring.position.set(this.aim.x, this.aim.y + 0.06, this.aim.z);
  }
}

// from the hand's own axes to those of a body's hand bone
const TO_R = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, -1))), TO_L = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1)));

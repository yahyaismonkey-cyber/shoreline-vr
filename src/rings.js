// Sun shadows in four rings round you. The closest is sharp enough for a finger or a blade of grass, the widest reaches the last real tree.
// All four live in one picture, a quarter each, so a material reads no more pictures than before. The close two are drawn every other turn,
// the wide ones every fourth: each remembers from where and in which light it was drawn, so none of them has to wait for the others.
import * as THREE from 'three';
import { U } from './core.js';
const NEAR = 1, FAR = 420, BACK = 210, ALL = [0, 1, 2, 3], TURN = [[0, 1], [2], [0, 1], [3]], V = () => new THREE.Vector3();
export class Rings {
  constructor(sun, size) {
    this.s = sun.shadow; this.size(size); this.R = [5, 17, 56, 118]; this.o = V(); this.x = V(); this.y = V(); this.z = V(); this.c = this.R.map(() => [0, 0]); this.v = V(); this.was = V(); this.lit = V(); this.now = ALL; this.turn = 0; this.old = true; const s = this.s;
    s._frameExtents.set(2, 2); s._viewports = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => new THREE.Vector4(a, b, 1, 1)); s.bias = 0; s.normalBias = 0; for (const l of [3, 4, 6]) s.camera.layers.enable(l); // 6: things that only cast shadows
    this.cam = this.R.map((_, k) => Object.assign(new THREE.OrthographicCamera(), { ring: k })); this.fr = this.R.map(() => new THREE.Frustum()); this.m4 = new THREE.Matrix4();
    s.getViewportCount = () => this.pick().length; s.updateMatrices = () => this.aim(); s.getViewport = (f) => s._viewports[this.now[f]]; s.getCamera = (f) => this.cam[this.now[f]]; s.getFrustum = (f) => { const k = this.now[f]; this.before?.(k); return this.fr[k]; };
  }
  size(n) { const s = this.s; if (s.mapSize.x === n) return; s.mapSize.set(n, n); s.map?.depthTexture?.dispose(); s.map?.dispose(); s.map = null; this.old = true; }
  /** how far the widest one reaches */
  reach(r) { this.R[2] = Math.min(56, r * 0.6); this.R[3] = r; this.old = true; }
  /** which ones to draw this time. All of them after a leap, or when the sun has been moved */
  pick() { return (this.now = this.old || !this.s.map ? ALL : TURN[this.turn++ & 3]); }
  /** at: the eye. dir: where it looks, along the ground. L: towards the light. Every ring moves in whole dots, so edges do not crawl */
  place(at, dir, L, ahead = 1) {
    if (this.was.distanceToSquared(at) > 9 || this.lit.distanceToSquared(L) > 4e-4) this.old = true; this.was.copy(at);
    this.z.copy(L); this.x.set(L.z, 0, -L.x).normalize(); this.y.crossVectors(L, this.x); this.o.set(Math.round(at.x), Math.round(at.y), Math.round(at.z)); const n = this.s.mapSize.x;
    this.R.forEach((r, i) => { const f = [0.62, 0.55, 0.42, 0.08][i] * r * ahead, t = r * 2 / n; this.v.copy(at); this.v.x += dir.x * f; this.v.z += dir.z * f; const ox = this.o.dot(this.x), oy = this.o.dot(this.y); this.c[i][0] = Math.round(this.v.dot(this.x) / t) * t - ox; this.c[i][1] = Math.round(this.v.dot(this.y) / t) * t - oy; });
  }
  aim() {
    const s = this.s, n = s.mapSize.x, { x, y, z, o } = this, q = 1 / (FAR - NEAR); if (this.now === ALL) { this.old = false; this.turn = 0; } this.lit.copy(z);
    for (const k of this.now) {
      const r = this.R[k], c = this.cam[k], [a, b] = this.c[k]; c.left = c.bottom = -r; c.right = c.top = r; c.near = NEAR; c.far = FAR; c.updateProjectionMatrix(); c.position.copy(o).addScaledVector(x, a).addScaledVector(y, b).addScaledVector(z, BACK); c.up.set(0, 1, 0); c.lookAt(this.v.copy(c.position).sub(z)); c.updateMatrixWorld(); this.fr[k].setFromProjectionMatrix(this.m4.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
      // told to the materials only now, together with the picture it belongs to
      U.uRays4.value[k].set(a, b, 1 / r, r * 2 / n); U.uRaysO.value[k].copy(o); U.uRaysM.value[k].set(x.x, x.y, x.z, y.x, y.y, y.z, -z.x * q, -z.y * q, -z.z * q);
    }
    // wipe only the quarters that are drawn anew
    if (s.map) { const m = s.map, k = this.now[0]; m.scissorTest = this.now !== ALL; if (k < 2) m.scissor.set(0, 0, n * 2, n); else m.scissor.set((k & 1) * n, n, n, n); }
  }
}

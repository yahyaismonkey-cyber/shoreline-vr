// Water in the hollow of your hand: dip it in with the palm up and it fills, tip it and it runs out, lift it to your mouth and you drink.
import { pad } from './pad.js';
import * as THREE from 'three';
import { raw, U, THIN } from './core.js';
import { rest, pose } from './hand.js';
import { clamp, damp } from './util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(), a1 = V(), a2 = V(), DROPS = 48, SIP = 20;
/** the hand as a bowl: fingers side by side and a little bent, thumb laid against them */
export const BOWL = pose([-0.07, 0.5, 0.34, 0.22], [-0.02, 0.52, 0.38, 0.24], [0.05, 0.57, 0.42, 0.26], [0.13, 0.64, 0.46, 0.3], [0.3, 0.02, 0.2, 0.22, 0.14], 0.42);

const look = (foul) => raw({ transparent: true, depthWrite: false, side: 2, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uFoul: foul }, vertexShader: `varying vec3 vP,vN;varying vec2 vL;varying float vD;
//GLSL
void main(){vec4 p=vec4(position,1.);vec3 n=normal;vL=position.xz;vD=0.;
#ifdef USE_INSTANCING
 p=instanceMatrix*p;n=mat3(instanceMatrix)*n;vD=1.;
#endif
 p=modelMatrix*p;vP=p.xyz;vN=normalize(mat3(modelMatrix)*n);gl_Position=projectionMatrix*viewMatrix*p;}`, fragmentShader: `varying vec3 vP,vN;varying vec2 vL;varying float vD;uniform float uFoul;
//GLSL
void main(){float r=length(vL);if(vD<.5&&r>1.)discard;vec3 V=normalize(cameraPosition-vP),N=normalize(vN);float edge=1.;
 if(vD<.5){vec2 q=vL*.075;vec2 w=vec2(texture2D(tNoise,q+uTime*.03).r-texture2D(tNoise,q-uTime*.026+.37).r,texture2D(tNoise,q+uTime*.028+.71).g-texture2D(tNoise,q-uTime*.031+.13).g);N=normalize(N+vec3(w.x,0.,w.y)*.7+vec3(vL.x,0.,vL.y)*pow(r,7.)*.55);edge=smoothstep(1.,.93,r);}
 if(dot(N,V)<0.)N=-N;float nv=max(dot(N,V),.02),F=.03+.97*pow(1.-nv,4.6);vec3 R=reflect(-V,N);R.y=abs(R.y)+.02;vec3 sun=uSunCol*(1.-uStorm*.93)*sunVis(vP+vec3(0.,.3,0.));
 float glint=pow(saturate(dot(N,normalize(V+uLit))),240.)*2.6;vec3 sky=stormTint(skyLut(normalize(R)),R.y);
 // light gathered by the ripples dances on the palm
 float ca=vD<.5?smoothstep(.62,1.,1.-abs(texture2D(tNoise,vL*.085+uTime*.021).r-texture2D(tNoise,vL*.1-uTime*.017+.4).g)*3.2)*(1.-r*r):0.;float deep=vD<.5?1.-r*r:.4;
 vec3 tint=mix(vec3(.01,.062,.066),vec3(.085,.075,.026),uFoul);float body=mix(.05+.3*deep,.3+.34*deep,uFoul);vec3 c=tint*(sun*.3+uSkyA*.8)*body+sky*F*.85+sun*(glint+ca*.085*(1.-uFoul*.7));
 gl_FragColor=vec4(air(c,vP),saturate(body+F*.8))*edge;${THIN}}` });

export class Cup {
  constructor(vr) {
    this.vr = vr; const P = [0, 0, 0], I = [], K = 26, L = 5; for (let l = 1; l <= L; l++) for (let k = 0; k < K; k++) { const a = k / K * 6.2832, r = l / L; P.push(Math.cos(a) * r, -0.05 * r ** 6, Math.sin(a) * r); }
    for (let k = 0; k < K; k++) { I.push(0, 1 + (k + 1) % K, 1 + k); for (let l = 0; l < L - 1; l++) { const a = 1 + l * K + k, b = 1 + l * K + (k + 1) % K; I.push(a, b, a + K, b, b + K, a + K); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(I);
    this.pool = [1, -1].map(() => { const foul = { value: 0 }, m = new THREE.Mesh(g, look(foul)); m.frustumCulled = false; m.renderOrder = 6; m.scale.setScalar(1e-5); vr.scene.add(m); return { m, foul }; });
    this.dm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), look({ value: 0 }), DROPS); this.dm.frustumCulled = false; this.dm.renderOrder = 6; vr.scene.add(this.dm); for (let i = 0; i < DROPS; i++) this.dm.setMatrixAt(i, M.makeScale(0, 0, 0)); this.D = []; this.first = 4; this.plopT = 0;
  }
  state(h) { return (h.cup ||= { n: 0, on: false, foul: 0, salt: 0, rich: 1, drunk: 0, grace: 0, acc: 0, at: V(), was: null, v: V(), up: 0, t: V(), tv: V(), sip: 0 }); }
  /** the middle of the palm, and which way it faces */
  hollow(h, C) {
    const s = h.side, o = h.mitt.obj, b = h.mitt.bone[0].matrixWorld, H = rest().hand.at; o.updateWorldMatrix(true, false);
    C.at.set(-0.024 - 0.011 * C.n - H.x, 0.033 - H.y, 0.007 - H.z).multiply(a1.set(s, 1, 1)).applyMatrix4(b).applyMatrix4(o.matrixWorld); a1.set(-s, 0, 0).transformDirection(b).transformDirection(o.matrixWorld); C.up = a1.y; C.dir = a1.clone(); return C.at;
  }
  /** can this hand hold water at all just now? */
  free(h) { const vr = this.vr, g = vr.play; return !vr.bookOn && !vr.touching && !g.dead && !h.hold && !g.player.swim && !g.player.hang && (h.side > 0 ? g.what === 'hands' : g.kind !== 'bow' && !vr.two); }
  /** what is there to scoop from at p? */
  source(p) {
    const g = this.vr.play, w = this.vr.world, lv = w.level(p.x, p.z); if (lv > -90 && p.y < lv - 0.004) return { lv, salt: w.land.height(p.x, p.z) <= 0.02 || lv <= 0.02 ? 1 : 0 };
    for (const u of w.sites?.uses || g.sites?.uses || []) if (u.kind === 'well' && Math.hypot(u.x - p.x, u.z - p.z) < 0.5 && Math.abs(p.y - u.y) < 0.3) return { lv: p.y + 1, clean: 1 };
    for (const b of g.bases.loose()) if (b.type === 'barrel' && b.s?.w >= 0.5 && Math.hypot(b.x - p.x, b.z - p.z) < 0.34 && p.y > b.y + 0.35 && p.y < b.y + 0.92) return { lv: b.y + 0.92, clean: 1, barrel: b }; return null;
  }
  /** out of reach of the water: a trigger brings some up. Says whether a hand was free for it */
  scoop(clean) {
    const vr = this.vr, h = [vr.hand(1), vr.hand(-1)].find((q) => q?.mitt && this.free(q)); if (!h) return false; const C = this.state(h); C.n = 1; C.foul = clean ? 0 : 1; C.salt = 0; C.rich = 1.7; C.grace = 2.2; C.drunk = 0; vr.sound.plop(0.5); vr.pulse(h, 0.4, 50); vr.feed('Palm up, and lift it to your mouth'); return true;
  }
  swallow(h, C) {
    const vr = this.vr, g = vr.play, K = g.kit, k = C.drunk * C.rich; C.drunk = 0; C.rich = 1; if (k < 0.12) return; if (C.salt) { K.v.water = Math.max(0, K.v.water - 14 * k); g.bar(); vr.feed('Salt water! That makes you thirstier'); return; }
    const ill = K.drink(SIP * k, !!C.foul, 0.6 * Math.min(1, k)); g.bar(); vr.feed(ill ? 'That tasted foul. You feel queasy' : C.foul ? `Muddy, but wet. Water ${Math.round(K.v.water)}` : K.v.water > 97 ? 'You’re not thirsty any more' : `Water ${Math.round(K.v.water)}`);
  }
  update(dt, L, R) {
    const vr = this.vr, g = vr.play, w = vr.world, eye = vr.head(V()), mouth = V(0, -0.085, -0.085).applyQuaternion(vr.camera.getWorldQuaternion(Q)).add(eye); this.plopT -= dt;
    for (const h of [L, R]) {
      if (!h?.mitt) continue; const C = this.state(h), P = this.pool[h.side > 0 ? 0 : 1], p = this.hollow(h, C), free = this.free(h), sq = !!pad(h.src)?.buttons[1]?.pressed, src = free ? this.source(p) : null; C.grace -= dt;
      // how it has been moving, for the slop of it
      if (!C.was || C.was.distanceTo(p) > 0.6) { C.was = p.clone(); C.v.set(0, 0, 0); } const v = a2.copy(p).sub(C.was).divideScalar(Math.max(dt, 0.005)); C.was.copy(p); const ax = clamp((v.x - C.v.x) / Math.max(dt, 0.005), -25, 25), az = clamp((v.z - C.v.z) / Math.max(dt, 0.005), -25, 25), sp = v.length(); C.v.copy(v);
      const e = Math.min(dt, 0.03); C.tv.x += (-C.t.x * 130 - C.tv.x * 6 - ax * 3) * e; C.tv.z += (-C.t.z * 130 - C.tv.z * 6 - az * 3) * e; C.t.addScaledVector(C.tv, e).clampLength(0, 0.3);
      const dip = src && (C.up > 0.4 || sq);
      if (dip) {
        if (C.n < 0.05) { vr.sound.plop(0.32); vr.pulse(h, 0.3, 30); C.foul = C.salt = 0; C.rich = 1; } const was = C.n; C.n = Math.min(1, C.n + dt * 3); if (src.salt) { C.salt = 1; C.foul = 0; } else { C.salt = 0; C.foul = src.clean ? 0 : g.stale() ? 1 : 0; }
        if (was < 1 && C.n >= 1) { vr.pulse(h, 0.35, 40); if (src.barrel) { src.barrel.s.w -= 0.5; g.yardT = 0; } if (!C.salt) g.topUp?.(!C.foul); } C.drunk = 0;
      } else if (C.n > 0) {
        const d = Math.min(p.distanceTo(mouth), a1.copy(p).sub(eye).setY(p.y - eye.y + 0.1).length()), sips = free && d < 0.155;
        if (sips) { const k = Math.min(C.n, dt * 1.35); C.n -= k; C.drunk += k; if ((C.sip -= dt) < 0) { C.sip = 0.36; vr.sound.burst(480 + Math.random() * 150, 2, 0.2, 0.12, 'bandpass'); vr.pulse(h, 0.22, 45); } }
        else { if (C.drunk > 0.3) this.swallow(h, C); let run = 0.03; if (d > 0.19) { if (C.grace < 0) run += Math.max(0, 0.72 - C.up) * 4; run += Math.max(0, sp - 2.4) * 0.45; } if (!free) run = 7; run = Math.min(run * dt, C.n); C.n -= run; C.acc += run * 34 + dt * 0.7; while (C.acc > 1) { C.acc--; this.drip(p, C, v); } }
        if (C.n < 0.03) { C.n = 0; if (C.drunk) this.swallow(h, C); C.drunk = 0; C.sip = 0; }
      }
      C.on = !!dip || C.n > 0; if (C.on) { vr.reach.busy |= h.side < 0 ? 1 : 2; vr.swingCd = Math.max(vr.swingCd, 0.3); }
      const see = C.n > 0.02 && !(src && p.y < src.lv); P.m.visible = see || this.first > 0; if (see) { P.foul.value = damp(P.foul.value, C.foul ? 1 : 0, 12, dt); P.m.position.copy(p); P.m.quaternion.setFromUnitVectors(UP, a1.set(C.t.x, 1, C.t.z).normalize()); const r = 0.021 + 0.0125 * Math.sqrt(C.n); P.m.scale.set(r, r, r); }
    }
    if (this.first > 0) this.first--; this.fall(dt, w);
  }
  drip(p, C, v) { if (this.D.length >= DROPS) this.D.shift(); const s = 0.02 + Math.random() * 0.02, a = Math.random() * 6.283, k = C.up < 0.72 ? 1 : 0.3; this.D.push({ p: V(p.x + C.dir.x * s * k + Math.cos(a) * 0.009, p.y - 0.022, p.z + C.dir.z * s * k + Math.sin(a) * 0.009), v: V(v.x * 0.5 + C.dir.x * 0.25 * k, -0.15, v.z * 0.5 + C.dir.z * 0.25 * k), r: 0.0021 + Math.random() * 0.0026, t: 0 }); }
  fall(dt, w) {
    let n = 0; for (let i = this.D.length; i--;) { const d = this.D[i]; d.t += dt; d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt); const lv = w.level(d.p.x, d.p.z), f = Math.max(lv > -90 ? lv : -1e9, d.f ??= w.ground(d.p.x, d.p.z, d.p.y + 0.3)); if (d.p.y < f || d.t > 2) { this.D.splice(i, 1); if (this.plopT < 0 && d.t < 2) { this.plopT = 0.16; this.vr.sound.plop(0.1); } continue; } const q = 1 + clamp(-d.v.y * 0.35, 0, 1.6); this.dm.setMatrixAt(n++, M.compose(d.p, Q.identity(), S.set(d.r, d.r * q, d.r))); }
    this.dm.count = this.first > 0 ? DROPS : n; this.dm.visible = this.dm.count > 0; if (n || this.first > 0) this.dm.instanceMatrix.needsUpdate = true;
  }
  /** nothing is left in the hands, as when the headset comes off */
  clear() { for (const h of this.vr.hands) if (h.cup) { h.cup.n = 0; h.cup.on = false; h.cup.drunk = 0; } this.D.length = 0; for (const P of this.pool) P.m.visible = false; this.dm.visible = false; }
}

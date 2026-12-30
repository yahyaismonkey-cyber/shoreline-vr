// Man-made things, put together from shaped parts. Each part carries its own material from one texture stack,
// so a whole cabin is a single draw call.
import * as THREE from 'three';
import { stack, wire } from './core.js';
import { rng, noise } from './util.js';
import { parts, level, realTex, LAYER } from './real.js';
export const HP = Math.PI / 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
//               layer, metres per tile, roughness, metalness
const KIND = { board: [0, 1.4, 0.85, 0], wood: [0, 1.5, 0.85, 0], bamboo: [1, 1, 0.5, 0], thatch: [2, 1.5, 0.95, 0], stone: [3, 1.6, 0.9, 0], rope: [4, 0.16, 0.95, 0], steel: [5, 1.2, 0.36, 0.85], paint: [5, 2.2, 0.42, 0], cloth: [6, 1, 1, 0], glow: [6, 9, 1, 0], husk: [7, 0.4, 0.9, 0], blocks: [10, 3.2, 0.9, 0], ice: [11, 3, 0.14, 0], log: [12, 1, 0.9, 0], red: [13, 3, 0.95, 0], glass: [5, 3, 0.06, 0], clay: [3, 1.6, 0.6, 0], rust: [5, 1.4, 0.8, 0.12], sheet: [14, 1.3, 0.62, 0.35], concrete: [15, 2.4, 0.92, 0], leather: [17, 0.16, 0.66, 0], walnut: [18, 0.42, 0.52, 0] };
export const LAYERS = ['wood', 'bamboo', 'thatch', 'rock', 'rope', 'steel', 'sail', 'husk', 'coral', 'fish', 'blocks', 'ice', 'oakbark', 'redrock', 'sheet', 'concrete', 'skin', 'leather', 'walnut'];
export let stackOf = null; const NAMES = 'uniform mediump sampler2DArray tPA,tPB,tRA,tRB;vec4 rA,rB;uniform sampler2D tFrond;varying vec4 vM;varying vec2 vQ;vec4 pT;';
export async function propMaterial(q, frond) { const [A, B] = await stack(LAYERS, q.props, q.aniso); stackOf = { tPA: { value: A }, tPB: { value: B }, tFrond: { value: frond }, ...realTex }; return propMat('prop'); }
/** The one material behind every made thing. o.pars and o.vert let moving things (coconuts, fish) bend it. */
export function propMat(key, o = {}) {
  return wire(new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 0.55, side: THREE.DoubleSide }), {
    key, uniforms: { ...stackOf, ...(o.uniforms || {}) }, vertGlsl: !!o.vertGlsl, vPars: `attribute vec4 am;attribute vec2 uv2;varying vec4 vM;varying vec2 vQ;${o.vPars || ''}`, vNormal: o.vNormal, vert: `vM=am;vQ=uv2;${o.vert || ''}`, pars: NAMES,
    map: 'vec3 pc;if(vM.x>39.5){vec3 q=vec3(vQ,floor(vM.x-39.5));rA=texture(tRA,q);rB=texture(tRB,q);pT=vec4(.5);pc=rA.rgb;}else{pT=texture(tPA,vec3(vQ,floor(min(vM.x,18.)+.5)),uMip);pc=pT.rgb;}if(vM.x>39.5){}else if(vM.x>19.5){vec4 f=texture2D(tFrond,vec2(.5+clamp(vQ.x,.01,.99)*.5,clamp(vQ.y,.01,.99)));if(f.a<.45)discard;pc=f.rgb*1.15;}else if(vM.x>4.5&&vM.x<5.5&&vM.z<.05)pc=mix(vec3(.84),pc,.34);diffuseColor.rgb*=pc;if(vM.x<39.5&&vM.w<.5){float gl=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(vec3(gl)*vec3(1.03,1.,.94),diffuseColor.rgb,.76);}',
    rough: 'roughnessFactor=vM.x>39.5?clamp(rB.b*vM.y,.12,1.):clamp(vM.y+(.5-pT.a)*.25,.05,1.);if(vWPos.y<-.05)roughnessFactor=max(roughnessFactor,.4);', metal: 'metalnessFactor=vM.x>39.5?saturate((1.-rA.a)*2.)*vM.z:vM.z;',
    normal: `{bool re=vM.x>39.5;vec3 n=(re?vec3(rB.xy,.5):texture(tPB,vec3(vQ,floor(min(vM.x,18.)+.5)),uMip).xyz)*2.-1.;vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition);vec2 d1=dFdx(vQ),d2=dFdy(vQ);vec3 p2=cross(b,normal),p1=cross(normal,a);vec3 T=p2*d1.x+p1*d2.x,Bi=p2*d1.y+p1*d2.y;float iv=inversesqrt(max(max(dot(T,T),dot(Bi,Bi)),1e-12));float k=re?1.25:vM.x>8.5&&vM.x<9.5?.3:vM.x>5.5&&vM.x<6.5?.5:1.15;normal=normalize(normal+(T*n.x-Bi*n.y)*iv*k*faceDirection);}`,
    end: 'outgoingLight+=diffuse*vColor.rgb*vM.w;',
  });
}
export function rbox(x, y, z, r = 0.015) { r = Math.min(r, x * 0.45, y * 0.45, z * 0.45); const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, h = [x / 2, y / 2, z / 2], v = [0, 0, 0], q = [0, 0, 0]; for (let i = 0; i < p.count; i++) { let l = 0; for (let a = 0; a < 3; a++) { const s = p.array[i * 3 + a], w = Math.abs(s) > 0.4 ? Math.sign(s) * h[a] : Math.sign(s) * (h[a] - r); v[a] = w; q[a] = Math.max(-h[a] + r, Math.min(h[a] - r, w)); l += (w - q[a]) ** 2; } l = Math.sqrt(l) || 1; for (let a = 0; a < 3; a++) { const d = (v[a] - q[a]) / l; n.array[i * 3 + a] = d; p.array[i * 3 + a] = q[a] + d * r; } } return g; }
export const cyl = (a, b, h, n = 14, hs = 1, open = false) => new THREE.CylinderGeometry(a, b, h, n, hs, open);
export const ico = (r, d = 2) => new THREE.IcosahedronGeometry(r, d);
export const ball = (r, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h);
export function pipe(pts, r, seg = 24, rad = 8) { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), seg, r, rad); }
// round and thin scans fall to pieces when they are thinned out: these keep their finest shape on every machine
const WHOLE = new Set(['cask', 'lamp', 'storm', 'bucket', 'tyre', 'rim', 'lifebuoy', 'can', 'searchlight', 'propane']);
const MADE = {
  /** a coiled basket: grass rope wound round and round, open at the top */
  basket(b, o) {
    const fine = level() < 1, n = 8, H = 0.15, R = (t) => 0.115 + 0.062 * Math.sin(Math.min(1, t * 1.15) * HP) - 0.012 * t * t, P = [V(0.0001, 0.012)], step = fine ? 4 : 2, segs = fine ? 36 : 24, at = (t, d, y) => P.push(V(Math.max(0.0001, R(t) + d), Math.max(0, y)));
    for (let k = 0; k < n; k++) for (let j = 0; j <= step; j++) { const a = (j / step - 0.5) * Math.PI * 0.94, t = (k + 0.5) / n; at(t, Math.cos(a) * 0.0105, t * H + Math.sin(a) * H / n / 2); }
    at(1, -0.004, H + 0.006); for (let k = n - 0.5; k > 0; k -= fine ? 0.5 : 1) at(k / n, -0.012, k / n * H); P.push(V(0.0001, 0.01)); P[0].y = 0; P[1].y = 0;
    const g = new THREE.LatheGeometry(P.map((q) => new THREE.Vector2(q.x, q.y)), segs), T = { p: o.p, r: o.r, s: o.s, order: o.order };
    return b.add(g, 'rope', o.c || '#b48a4e', { ...T, k: 0.05, tone: 0.1, fn: (x, y, z) => { const s = Math.min(n - 0.01, y / (T.s && !Array.isArray(T.s) ? T.s : 1) / H * n), row = Math.floor(s), w = Math.abs((s % 1) - 0.5) * 2, r = Math.hypot(x, z), over = (Math.round(Math.atan2(z, x) / 6.28318 * segs) + row) & 1; return new THREE.Color(row === 5 ? '#7d5a38' : '#cdbb8e').multiplyScalar((over ? 1.12 : 0.5) * (1 - w * w * 0.5) * (r < 0.1 ? 0.6 : 1)); } });
  },
  /** a wall of filled sacks, laid across it, each row half a sack on from the one below */
  sandbags(b, o) {
    const fine = level() < 1, w = 0.4, h = 0.196, L = 0.66, T = { p: o.p, r: o.r, s: o.s, order: o.order }, f = (v, e) => Math.sign(v) * Math.abs(v) ** e;
    for (let row = 0; row < 5; row++) { const n = row % 2 ? 5 : 6; for (let i = 0; i < n; i++) {
      const g = new THREE.SphereGeometry(1, fine ? 14 : 9, fine ? 9 : 6), P = g.attributes.position, x0 = (i - (n - 1) / 2) * 0.382 + (b.r() - 0.5) * 0.03, y0 = row * 0.182 + 0.094, z0 = (b.r() - 0.5) * 0.06, tw = (b.r() - 0.5) * 0.12, tip = (b.r() - 0.5) * 0.07, fat = 0.94 + b.r() * 0.12, lx = Math.cos(tw), lz = Math.sin(tw);
      g.rotateX(HP); for (let k = 0; k < P.count; k++) { let x = f(P.getX(k), 0.62), y = f(P.getY(k), 0.7), z = f(P.getZ(k), 0.6); const end = Math.abs(z) ** 5; x *= w / 2 * (1 - end * 0.16) * 1.03; y *= h / 2 * fat * (1 - end * 0.34); if (y < 0) y *= 0.94; y -= (1 - (x / w * 2) ** 2) * end * 0.012; z *= L / 2; P.setXYZ(k, x0 + x * lx + z * lz, y0 + y + x * tip, z0 - x * lz + z * lx); }
      b.add(g, 'cloth', ['#b39a6c', '#a88f62', '#bba47a', '#9d8660'][Math.floor(b.r() * 4)], { ...T, k: 0.34, jit: 0.011, freq: 7, tone: 0.16 });
    } }
    return b;
  },
};
export class Build {
  constructor(seed = 1) { this.p = []; this.n = []; this.c = []; this.m = []; this.u = []; this.r = rng(seed); }
  // o: p place, r turn, s stretch, k tile size, jit roughness of shape, grow emissive, tone colour spread, fn(x,y,z)->colour, one: a single board
  add(geo, kind, color = '#fff', o = {}) {
    const K = KIND[kind], g = geo.clone(), P = g.attributes.position, s = Array.isArray(o.s) ? o.s : [o.s || 1, o.s || 1, o.s || 1], v = V();
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); v.set(v.x * s[0], v.y * s[1], v.z * s[2]); if (o.jit) { const f = o.freq || 3, k = (n) => (noise(v.x * f + n * 31 + 50, v.y * f * 0.9 + v.z * f * 1.2 + n * 17 + 50) - 0.5) * 2 * o.jit + (noise(v.x * f * 3 + n * 13 + 70, (v.y + v.z * 1.3) * f * 3 + 70) - 0.5) * 0.6 * o.jit; v.set(v.x + k(1), v.y + k(2), v.z + k(3)); } if (o.warp) o.warp(v); P.setXYZ(i, v.x, v.y, v.z); }
    if (o.jit || o.warp) { weldNormals(g); } else if (Array.isArray(o.s)) { const N = g.attributes.normal; for (let i = 0; i < N.count; i++) { v.fromBufferAttribute(N, i); v.set(v.x / s[0], v.y / s[1], v.z / s[2]).normalize(); N.setXYZ(i, v.x, v.y, v.z); } }
    g.computeBoundingBox(); const sz = g.boundingBox.getSize(V()), flip = (s[0] * s[1] * s[2] < 0) !== !!o.inside, sg = o.inside ? -1 : 1, tube = /Cylinder|Cone|Tube|Lathe/.test(geo.type), uv = g.attributes.uv, tile = o.k || K[1], off = [this.r(), this.r()], pr = geo.parameters || {}, circ = (pr.radiusBottom || pr.radius || 0.2) * 6.28 * Math.abs(s[0]), len = geo.type === 'TubeGeometry' ? pr.path.getLength() : Math.abs((pr.height || 1) * s[1]);
    const M = new THREE.Matrix4().compose(V(...(o.p || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r || [0, 0, 0]), o.order || 'XYZ')), V(1, 1, 1)), I = g.index ? g.index.array : [...Array(P.count).keys()], N = g.attributes.normal, col = new THREE.Color(color), t = 1 + (this.r() - 0.5) * (o.tone ?? 0.14), am = [K[0], o.rough ?? K[2], K[3], o.glow || 0], a = V(), b = V(), fc = new THREE.Color(); if (kind === 'thatch') { const l = col.r * 0.3 + col.g * 0.6 + col.b * 0.1; col.lerp(fc.setRGB(l, l, l * 1.1), 0.6).multiplyScalar(0.82); } // sun-bleached straw
    const one = kind === 'board' || o.one, plank = Math.floor(this.r() * 6);
    for (let i = 0; i < I.length; i += 3) {
      const ix = flip ? [I[i], I[i + 2], I[i + 1]] : [I[i], I[i + 1], I[i + 2]]; a.set(0, 0, 0); let cx = 0, cy = 0, cz = 0; for (const j of ix) { a.add(b.fromBufferAttribute(N, j)); cx += P.getX(j) / 3; cy += P.getY(j) / 3; cz += P.getZ(j) / 3; } const ax = [Math.abs(a.x), Math.abs(a.y), Math.abs(a.z)], d = ax[0] > ax[1] && ax[0] > ax[2] ? 0 : ax[1] > ax[2] ? 1 : 2; let [uA, vA] = d === 0 ? [2, 1] : d === 1 ? [0, 2] : [0, 1]; const S3 = [sz.x, sz.y, sz.z]; if ((kind === 'board' || kind === 'wood' || kind === 'bamboo' || kind === 'walnut') && S3[uA] > S3[vA] * 1.01) [uA, vA] = [vA, uA]; if (o.turn) [uA, vA] = [vA, uA];
      const side = tube && uv && !(geo.type !== 'TubeGeometry' && ax[1] > (ax[0] + ax[2]) * 1.6);
      for (const j of ix) {
        v.fromBufferAttribute(P, j); const q = [v.x, v.y, v.z], mn = [g.boundingBox.min.x, g.boundingBox.min.y, g.boundingBox.min.z]; let U, W; if (side) { if (geo.type === 'TubeGeometry') { U = uv.getY(j) * Math.max(1, Math.round((pr.radius * 6.28) / tile * 2)) / 2; W = uv.getX(j) * len / tile; } else { const w = Math.max(1, Math.round(circ / tile)); U = uv.getX(j) * w; W = uv.getY(j) * len / tile; } W += off[1]; if (one) U = (plank + 0.06 + 0.88 * (uv.getX(j) * 2 % 1)) / 6; else U += off[0]; }
        else if (one) { U = (plank + 0.07 + 0.86 * (q[uA] - mn[uA]) / (S3[uA] || 1)) / 6; W = q[vA] / tile + off[1]; } else { U = q[uA] / tile + off[0]; W = q[vA] / tile + off[1]; }
        this.u.push(U, W); v.applyMatrix4(M); this.p.push(v.x, v.y, v.z); b.fromBufferAttribute(N, j).transformDirection(M); this.n.push(b.x * sg, b.y * sg, b.z * sg); if (o.face) fc.set(o.face(cx, cz, cy)); else if (o.fn) { fc.set(o.fn(q[0], q[1], q[2])); } else fc.copy(col); this.c.push(fc.r * t, fc.g * t, fc.b * t); this.m.push(...am);
      }
    }
    return this;
  }
  /** a scanned object: o.p place, o.r turn, o.s size, o.c tint, o.lod detail. o.as: dress it in one of the surfaces above, for models that came without pictures.
      Then o.round lays the grain along Y, o.k is the tile size, or [across, along] in tiles for the model's own layout */
  real(key, o = {}) {
    if (MADE[key] && !o.scan) return MADE[key](this, o); const q = parts(key, WHOLE.has(key) && !(o.lod > 1) ? 0 : level(o.lod ?? (this.fine ? 0 : undefined))), s = Array.isArray(o.s) ? V(...o.s) : V(1, 1, 1).multiplyScalar(o.s || 1), M = new THREE.Matrix4().compose(V(...(o.p || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r || [0, 0, 0]), o.order || 'XYZ')), s), NM = new THREE.Matrix3().getNormalMatrix(M), v = V(), c = new THREE.Color(o.c || '#fff'), a = q.i.length, flip = M.determinant() < 0, K = o.as && KIND[o.as], tile = o.k || K?.[1] || 1, off = K ? this.r() : 0;
    for (let t = 0; t < a; t += 3) { let u0 = 0; for (let e = 0; e < 3; e++) { const j = q.i[t + (flip && e ? 3 - e : e)]; v.fromArray(q.p, j * 3); let U = q.u[j * 2], W = q.u[j * 2 + 1]; if (K) { if (o.round) { U = Math.atan2(v.z, v.x) / 6.28318; if (e && U - u0 > 0.5) U--; else if (e && U - u0 < -0.5) U++; else if (!e) u0 = U; W = v.y * s.y / tile + off; } else if (Array.isArray(tile)) { U *= tile[0]; W *= tile[1]; } else { U = v.z * s.z / tile + off; W = v.y * s.y / tile + off; } }
      v.applyMatrix4(M); this.p.push(v.x, v.y, v.z); v.fromArray(q.n, j * 3).applyMatrix3(NM).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(c.r, c.g, c.b); this.u.push(U, W); if (K) this.m.push(K[0], o.rough ?? K[2], o.metal ?? K[3], o.glow || 0); else this.m.push(LAYER + q.y[j], o.rough || 1, o.metal ?? 1, o.glow || 0); } } return this;
  }
  geo() { const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('am', f(this.m, 4)); g.setAttribute('uv2', f(this.u, 2)); g.computeBoundingSphere(); return g; }
}
// smooth normals across shared corners even where the geometry has been split
function weldNormals(g) { const P = g.attributes.position, I = g.index ? g.index.array : [...Array(P.count).keys()], m = new Map(), key = (i) => `${Math.round(P.getX(i) * 2e3)},${Math.round(P.getY(i) * 2e3)},${Math.round(P.getZ(i) * 2e3)}`, K = Array.from({ length: P.count }, (_, i) => key(i)), a = V(), b = V(), c = V(); for (let i = 0; i < I.length; i += 3) { a.fromBufferAttribute(P, I[i]); b.fromBufferAttribute(P, I[i + 1]).sub(a); c.fromBufferAttribute(P, I[i + 2]).sub(a); b.cross(c); for (const j of [I[i], I[i + 1], I[i + 2]]) { const q = m.get(K[j]); q ? q.add(b) : m.set(K[j], b.clone()); } } const N = g.attributes.normal || new THREE.BufferAttribute(new Float32Array(P.count * 3), 3); for (let i = 0; i < P.count; i++) { const q = m.get(K[i]); if (!q) continue; const l = q.length() || 1; N.setXYZ(i, q.x / l, q.y / l, q.z / l); } g.setAttribute('normal', N); }

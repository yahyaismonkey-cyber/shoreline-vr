// Puts the island together and answers the questions walking asks: how high, how deep, what is in the way.
import * as THREE from 'three';
import { U, texture, raw, OUT, RING } from './core.js';
import { Sky } from './sky.js';
import { Terrain, Shade } from './terrain.js';
import { Flora, Grass } from './flora.js';
import { Water } from './water.js';
import { Weather } from './weather.js';
import { Climate } from './climate.js';
import { propMaterial } from './build.js';
import { loadReal } from './real.js';
import { Props } from './props.js';
import { Life } from './life.js';
import { key, TILE } from './gen.js';
import { Bases } from './base.js';
import { Bears } from './bears.js';
import { Sites } from './sites.js';
import { pieceGeo } from './pieces.js';
import { Far } from './far.js';
import { Floor } from './floor.js';
import { loadHand } from './hand.js';
import { loadGrips } from './grips.js';
import { Phys } from './phys.js';
import { Strew } from './strew.js';
import { Rings } from './rings.js';
import { clamp, lerp, damp, smooth } from './util.js';
export const QUALITY = {
  high: { ground: 1024, props: 1024, leaf: 512, real: 0, realTex: 512, tile: 320, trees: [58, 113], grass: 230000, grassR: 27, grassFar: 190000, shadow: 54, smap: 4096, lod: 2.2, near: 46, cover: 1, flakes: 2600, aniso: 8, ratio: 1.75 },
  low: { low: true, ground: (globalThis.navigator?.deviceMemory ?? 4) >= 8 ? 1024 : 512, props: 512, leaf: 512, real: 1, realTex: 384, tile: 192, trees: [14, 42], grass: 42000, grassR: 15, shadow: 34, smap: 2048, lod: 1.5, near: 26, cover: 0.5, flakes: 1200, aniso: 2, ratio: 1.25 },
};
const gk = (i, j) => (i + 2048) * 8192 + j + 2048; // one number per square of the collision grid
export class World {
  constructor(renderer, scene, q) { Object.assign(this, { renderer, scene, q, colliders: [], surfaces: [], lights: [], fires: [], anim: [], shelters: [], night: 0, storm: 0, t: 0 }); this.grid = new Map(); }
  async load() {
    const { scene, renderer, q } = this; this.home = new THREE.Group(); scene.add(this.home); this.tileCols = new Map(); U.tNoise.value = await texture('tex/noise.png', { aniso: 1 }); this.land = new Terrain(); this.flora = new Flora(renderer, scene, this.land, q); this.water = new Water(scene, this.land, q); this.props = new Props(); this.life = new Life(this); this.bears = new Bears(this);
    const [isle, pics] = await Promise.all([fetch(new URL('../data/island.json', import.meta.url)).then((r) => r.json()), q.low ? null : Floor.load(q), this.land.load(q), this.flora.load(), this.water.load(), this.props.load(), this.life.load(), this.bears.load(), loadReal(q), loadHand(q), loadGrips()]); this.isle = isle; this.pics = pics; this.prop = await propMaterial(q, this.flora.tex.palmcard); scene.add(this.land.obj);
  }
  build() {
    const { scene, renderer, q } = this; this.sun = new THREE.DirectionalLight('#fff', 1); this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.set(q.smap, q.smap); s.bias = -0.0005; s.normalBias = 0.035; s.radius = 1.6; if (RING.on) { this.rings = new Rings(this.sun, q.smap / 2); this.rings.before = (k) => this.flora?.cast?.(k, this.rings); } this.span(q.shadow); scene.add(this.sun, this.sun.target); this.hemi = new THREE.HemisphereLight('#fff', '#888', 1); scene.add(this.hemi);
    this.lamps = [0, 1, 2].map(() => { const l = new THREE.PointLight('#fff', 0, 15, 1.8); scene.add(l); return l; });
    this.sky = new Sky(renderer, scene, q, this.quick); this.shade = new Shade(this.sky, q.low ? 256 : 512); this.water.build(this.isle); this.flora.shelters = this.shelters; this.flora.stumpGeo = pieceGeo('stump', 0); this.flora.stumpMat = this.prop; this.flora.plant(this.isle);
    this.scene = this.home; this.props.build(this, this.isle); this.scene = scene; this.flora.build(); this.far_ = new Far(scene, this.sky, this.land, q); this.far_.trees(this.flora); this.life.build(this.isle); this.grass = new Grass(scene, q, this.pics); this.climate = new Climate(this); this.weather = new Weather(scene, q); this.bases = new Bases(this); this.phys = this.flora.phys = new Phys(this); this.still = this.colliders.length; for (const c of this.colliders) this.put(c);
    const L = this.land; L.on.load.push((i, j, k) => this.tile(this.flora.spawn(i, j, k), i, j, k)); L.on.free.push((i, j, k) => { for (const [g, c] of this.tileCols.get(k) || []) { const a = this.grid.get(g); if (a) { const n = a.indexOf(c); if (n >= 0) a.splice(n, 1); if (!a.length) this.grid.delete(g); } } this.tileCols.delete(k); });
    // the crater lake: hot rock moving under a skin that keeps cracking
    { this.lavaY = 202.7; this.lavaR = 82; const g = new THREE.CircleGeometry(96, 64).rotateX(-Math.PI / 2), m = raw({ vertexShader: 'varying vec3 vP;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}', fragmentShader: `varying vec3 vP;
//GLSL
float ridge(vec2 p){return 1.-abs(texture2D(tNoise,p).r*2.-1.);}
// plates of crust: x: how far to the nearest crack, y: which plate
vec2 plate(vec2 p){vec2 i=floor(p),f=p-i;float a=9.,b=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),h=hash22(i+g);vec2 r=g+.5+.46*sin(uTime*.05+h*6.2831853)-f;float d=dot(r,r);if(d<a){b=a;a=d;id=h.x;}else b=min(b,d);}return vec2(sqrt(b)-sqrt(a),id);}
void main(){vec2 q=vP.xz-vec2(2450.,-4950.);float t=uTime,d=length(q);vec2 w=texture2D(tNoise,q*.0085+t*.0007).rg-.5,w2=texture2D(tNoise,q*.052-t*.0011).rg-.5;vec2 p=q+vec2(t*.11,-t*.06)+w*22.+w2*1.9;
 float n=texture2D(tNoise,p*.21).g,fine=texture2D(tNoise,p*.83).r;vec2 A=plate(p*.105),B=plate(p*.34+7.);float rim=smoothstep(64.,82.,d),wide=texture2D(tNoise,q*.0113+.4).g;
 // open pools where the crust has just gone under, wide seams between the big plates, hair cracks across them
 float open_=smoothstep(.74,.86,wide+w2.x*.3+rim*.13),wd=max(.02,mix(.02,.13,smoothstep(.42,.8,wide))+(n-.5)*.07+rim*.05);float k=smoothstep(wd,wd*.25,A.x)*.95;k=max(k,smoothstep(.05,.008,B.x+(fine-.5)*.03)*smoothstep(.5,.85,A.y+n*.3)*.5*smoothstep(80.,28.,length(vP-cameraPosition)));float sw=pow(ridge(p*.045+w2*.35),5.);k=max(k,open_*(.42+.62*sw));k*=.86+.14*sin(t*.7+A.y*17.);
 vec3 hot=mix(vec3(.85,.045,.004),vec3(2.9,.46,.03),smoothstep(.12,.55,k));hot=mix(hot,vec3(4.6,1.35,.17),smoothstep(.62,1.05,k));
 // the skin: folded like cloth, grey where it caught the light, red near a seam
 vec2 e=vec2(.35,0.);float h0=n*.7+fine*.3;vec2 sl=vec2(texture2D(tNoise,(p+e)*.21).g*.7+texture2D(tNoise,(p+e)*.83).r*.3-h0,texture2D(tNoise,(p+e.yx)*.21).g*.7+texture2D(tNoise,(p+e.yx)*.83).r*.3-h0);vec3 N=normalize(vec3(-sl.x*2.6,1.,-sl.y*2.6)),V=normalize(cameraPosition-vP);
 vec3 al=vec3(.036,.031,.032)*(.45+1.1*h0+.5*A.y);vec3 sg=mix(vec3(dot(uSkyA,vec3(.3,.6,.1)))*vec3(1.08,1.,.94),uSkyA,.12);vec3 skin=al*(uSunCol*max(dot(N,uLit),0.)*.6+sg*.55)+sg*.028*pow(1.-saturate(dot(N,V)),4.);skin+=vec3(.55,.07,.006)*(exp(-A.x*13.)*.42+open_*.35+.012+.2*rim)*(.35+h0)*saturate(.7+dot(N,normalize(vec3(w2.x,.4,w2.y))));
 vec3 c=mix(skin,hot,smoothstep(.1,.34,k));gl_FragColor=vec4(aerial(c,vP),1.);${OUT}}` }); this.lava = new THREE.Mesh(g, m); this.lava.position.set(2450, this.lavaY, -4950); scene.add(this.lava); this.lights.push({ x: 2450, y: this.lavaY + 9, z: -4950, color: '#ff5a1c', power: 900, dist: 130 }); }
    this.sites = new Sites(this); this.goTo(0, 34);
    this.strew = new Strew(this); this.bears.build();
  }
  // one new tile: trunks and boulders you can walk into, and its rivers and lakes
  tile(c, i, j, k) { const out = []; for (const t of c.t) if (t.sp.col) t.body = this.put({ x: t.x, z: t.z, r: t.sp.col * t.s * (t.sp.set ? 0.8 : 1), t, off: t.gone }, out); for (const r of c.r) { const S = r.s, top = r.y + S[1] * (r.k === 'cliff' ? 4.3 : 0.62); if (r.k === 'cliff') { const v = new THREE.Vector3(2.6 * S[0], 0, 0).applyQuaternion(new THREE.Quaternion().fromArray(r.q)); this.put({ x: r.x - v.x, z: r.z - v.z, x2: r.x + v.x, z2: r.z + v.z, r: 2.3 * S[2], y0: r.y - S[1] * 5, y1: top }, out); } else if (S[1] > 0.42) this.put({ x: r.x, z: r.z, r: Math.max(S[0], S[2]) * 0.86, y0: r.y - S[1] * 1.6, y1: top }, out); } this.tileCols.set(k, out); this.water.tile(i, j, k); this.bases.near?.(i, j); }
  put(c, out) { const x0 = Math.min(c.x, c.x2 ?? c.x) - c.r - 1, x1 = Math.max(c.x, c.x2 ?? c.x) + c.r + 1, z0 = Math.min(c.z, c.z2 ?? c.z) - c.r - 1, z1 = Math.max(c.z, c.z2 ?? c.z) + c.r + 1; for (let j = z0 >> 3; j <= z1 >> 3; j++) for (let i = x0 >> 3; i <= x1 >> 3; i++) { const k = gk(i, j); (this.grid.get(k) || this.grid.set(k, []).get(k)).push(c); out?.push([k, c]); } return c; }
  pull(c) { const x0 = Math.min(c.x, c.x2 ?? c.x) - c.r - 1, x1 = Math.max(c.x, c.x2 ?? c.x) + c.r + 1, z0 = Math.min(c.z, c.z2 ?? c.z) - c.r - 1, z1 = Math.max(c.z, c.z2 ?? c.z) + c.r + 1; for (let j = z0 >> 3; j <= z1 >> 3; j++) for (let i = x0 >> 3; i <= x1 >> 3; i++) { const a = this.grid.get(gk(i, j)), n = a ? a.indexOf(c) : -1; if (n >= 0) a.splice(n, 1); } }
  /** Stand somewhere new: make everything around it now rather than bit by bit. */
  goTo(x, z) { this.now = true; this.jump = 3; this.land.follow(x, z, 0, true); U.uCam.value.set(x, this.land.height(x, z) + 1.7, z); this.flora.update(true); this.sites.update(U.uCam.value, true); }
  get trees() { return this.flora.trees; }
  span(R) { if (this.R === R) return; this.R = R; if (this.rings) { this.rings.reach(R * 2.18); U.uNear.value = R * 1.95; return; } U.uNear.value = R; const c = this.sun.shadow.camera; c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = 420; c.updateProjectionMatrix(); }
  height(x, z) { return this.land.height(x, z); }
  ground(x, z, y = 1e9) { let h = this.height(x, z); for (const L of [this.surfaces, this.built.surfaces]) for (const s of L) { const dx = x - s.x, dz = z - s.z, u = dx * s.c - dz * s.s, v = dx * s.s + dz * s.c; if (Math.abs(u) > s.hw || Math.abs(v) > s.hd) continue; if (s.r1) { const q = Math.hypot(dx, dz); if (q < s.r0 || q > s.r1) continue; } const k = v / s.hd, sy = lerp(s.y0, s.y1, (k + 1) / 2); if (sy <= y + 0.75 && sy > h) h = sy; } return h; }
  addSurface(x, z, ry, hw, hd, y0, y1 = y0) { this.surfaces.push({ x, z, s: Math.sin(ry), c: Math.cos(ry), hw, hd, y0, y1 }); }
  addWall(x, z, x2, z2, r, y0 = -1e9, y1 = 1e9, soft = false) { this.colliders.push({ x, z, x2, z2, r, y0, y1, soft }); }
  /** which water a mirror should lie on: the nearest, or null when there is none in sight */
  pane(p) {
    if (this.pt > 0 && !(this.jump > 0)) { this.pt--; return this.py; } this.pt = 12; this.py = null;
    for (const r of [0, 2, 5, 9, 15, 24, 38, 60, 95]) for (let k = 0; k < (r ? 12 : 1); k++) { const a = k * 0.5236 + r, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if (!this.land.loaded(x, z)) continue; const y = this.level(x, z); if (y > -1e8) return (this.py = y < 0.03 ? 0 : y); }
    for (const r of [150, 260, 420, 700]) for (let k = 0; k < 12; k++) if (this.far_.height(p.x + Math.cos(k * 0.5236) * r, p.z + Math.sin(k * 0.5236) * r) < -1) return (this.py = 0); return null;
  }
  // surface of the water here, or a very low number on dry land
  level(x, z) { const h = this.land.height(x, z), f = this.water.fresh_(x, z); if (h < 0) return Math.max(0, f ?? 0); return f !== null && f > h ? f : -1e9; }
  depth(x, z) { return Math.max(0, this.level(x, z) - this.land.height(x, z)); }
  // can you be here: swim anywhere, walk anywhere that is not a cliff
  open(x, z, y) { const h = this.land.height(x, z), g = this.ground(x, z, y); return g > h + 0.1 || this.depth(x, z) > 0.8 || y > h + 0.8 || this.land.slope(x, z) < (this.land.path(x, z) > 0.15 || this.land.fresh(x, z, 1) || h < 1 ? 2.4 : 1.45); }
  /** is this point inside something solid? Trees are left out */
  solid(x, y, z) { const L = this.grid.get(gk(Math.floor(x) >> 3, Math.floor(z) >> 3)); if (L) for (const c of L) { if (c.t || c.off || y < (c.y0 ?? -1e9) || y > (c.y1 ?? 1e9)) continue; let cx = c.x, cz = c.z; if (c.x2 !== undefined) { const ax = c.x2 - c.x, az = c.z2 - c.z, t = clamp(((x - c.x) * ax + (z - c.z) * az) / (ax * ax + az * az || 1)); cx += ax * t; cz += az * t; } if ((x - cx) ** 2 + (z - cz) ** 2 < c.r * c.r) return c; } return null; }
  /** is there a trunk, a post or a wall within r of this spot? */
  touch(x, y, z, r) { for (const L of [this.grid.get(gk(Math.floor(x) >> 3, Math.floor(z) >> 3)), this.built.grid.get(gk(Math.floor(x) >> 2, Math.floor(z) >> 2))]) if (L) for (const c of L) { if (c.off || y < (c.y0 ?? -1e9) - 0.1 || y > (c.y1 ?? 1e9) + r) continue; let cx = c.x, cz = c.z; if (c.x2 !== undefined) { const ax = c.x2 - c.x, az = c.z2 - c.z, t = clamp(((x - c.x) * ax + (z - c.z) * az) / (ax * ax + az * az || 1)); cx += ax * t; cz += az * t; } if (Math.hypot(x - cx, z - cz) < c.r + r) return c; } return null; }
  nearby(x, z) { const S = new Set(); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) for (const c of this.grid.get(gk(Math.floor(x + i * 4) >> 3, Math.floor(z + j * 4) >> 3)) || []) S.add(c); return S; }
  cellKey(i, j) { return gk(i, j); }
  resolve(p, rad, y = 0) {
    for (const near of [this.grid.get(gk(Math.floor(p.x) >> 3, Math.floor(p.z) >> 3)), this.built.grid.get(gk(Math.floor(p.x) >> 2, Math.floor(p.z) >> 2))]) if (near) for (const c of near) { if (c.off) continue; let cx = c.x, cz = c.z; if (y < (c.y0 ?? -1e9) || y > (c.y1 ?? 1e9)) continue; if (c.x2 !== undefined) { const ax = c.x2 - c.x, az = c.z2 - c.z, t = clamp(((p.x - c.x) * ax + (p.z - c.z) * az) / (ax * ax + az * az || 1)); cx += ax * t; cz += az * t; } const dx = p.x - cx, dz = p.z - cz, m = c.r + rad, d2 = dx * dx + dz * dz; if (d2 < m * m && d2 > 1e-6) { const d = Math.sqrt(d2), k = (m - d) / d; p.x += dx * k; p.z += dz * k; } }
    p.x = clamp(p.x, -4050, 4050); p.z = clamp(p.z, -6750, 1340); return p;
  }
  /** One step of the world. focus: the eye. ahead: point the close shadows are centred on. */
  update(dt, hour, focus, ahead, storm, cams, sheltered) {
    this.t += dt; const far = Math.hypot(focus.x, focus.z); this.far = far; this.home.visible = far < 380; this.lava.visible = Math.hypot(focus.x - 2450, focus.z + 4950) < 240; this.water.near(far < 200); if (this.land.follow(focus.x, focus.z, this.q.low ? 2.2 : 3.5)) this.ready = true; if (this.land.changed) { this.land.changed = false; this.shaded = false; } U.uTime.value = this.t; U.uCam.value.copy(focus); this.climate.update(dt, this.clock || 1, focus, focus.y - 1.7, storm, this.quick); if (this.lull && !this.climate.fixed) U.uWind.value = (0.35 + 0.4 * (0.5 + 0.5 * Math.sin(this.t * 0.21) * Math.sin(this.t * 0.083 + 1))) * this.lull; this.water.weather(this.lull ? this.lull * 0.3 : U.uWind.value, U.uRain.value * (1 - this.climate.now.sand), !this.deep); this.water.mode(!!this.deep); { const b = this.biome(focus.x, focus.z), s = U.uSunDir.value.y, wet = 0.45 + b[2] * 0.75 + b[4] * 0.5 + b[7] * 0.9 + b[3] * 0.2 - b[1] * 0.2; const settle = this.jump > 0 ? 1e6 : dt; U.uMist.value = damp(U.uMist.value, (0.09 + 0.66 * smooth(0.5, 0.06, s)) * Math.max(0.15, wet) * (1 - U.uNight.value * 0.55), 0.6, settle); U.uHaze.value = damp(U.uHaze.value, (0.00012 + 0.0001 * clamp(wet)) * (1 + 1.3 * smooth(0.4, 0.04, s)), 0.6, settle); if (this.jump > 0) this.jump--; } U.uUnder.value = this.land.height(focus.x, focus.z) < 0 && focus.y < 0.015 + this.water.swell(focus.x, focus.z) ? 1 : 0; this.grass.show(focus.y - Math.max(0, this.land.height(focus.x, focus.z)) < 26); { const S = this.sun.shadow; U.tSunMap.value = S.map?.depthTexture || null; U.uSunM.value = S.matrix; U.uSunT.value.x = 1 / this.q.smap; } this.weather.u.uIn.value = sheltered ? 1 : 0; this.weather.update(this.land.height(focus.x, focus.z) < 2.2 && this.far < 420 ? [0, 0, 0, 0, 0, 0, 0, 0.5] : this.biome(focus.x, focus.z), dt, this.climate);
    this.sky.ground(this.biome(focus.x, focus.z), this.land.height(focus.x, focus.z) < -0.4, this.now || this.jump > 0 ? 1 : 1 - Math.exp(-dt * 0.8)); this.sky.update(hour, this.sun, this.hemi, this.day || 1, this.now); this.night = U.uNight.value; const d = this.sky.lightDir; if (this.shade.update(d, !this.shaded)) this.shaded = true; this.far_.update(d, this.now || !U.tFarS.value); this.now = false; const e = this.sky.environment(); if (e) this.scene.environment = e;
    // keep the close shadow map locked to whole texels so edges do not crawl
    const R = this.R, L = d.clone(); L.y = Math.max(L.y, 0.06); L.normalize(); if (this.rings) { this.v0 ||= new THREE.Vector3(); this.v0.copy(ahead).sub(focus).setY(0); if (this.v0.lengthSq() > 1e-6) this.v0.normalize(); this.rings.place(focus, this.v0, L, this.lead ?? 1); this.sun.target.position.copy(focus); this.sun.position.copy(focus).addScaledVector(L, 210); this.sun.target.updateMatrixWorld(); } else { const right = new THREE.Vector3(L.z, 0, -L.x).normalize(), up = new THREE.Vector3().crossVectors(L, right), tx = R * 2 / this.q.smap, a = Math.round(ahead.dot(right) / tx) * tx, b = Math.round(ahead.dot(up) / tx) * tx, c = ahead.dot(L), P = right.multiplyScalar(a).add(up.multiplyScalar(b)).addScaledVector(L, c); this.sun.target.position.copy(P); this.sun.position.copy(P).addScaledVector(L, 210); this.sun.target.updateMatrixWorld(); }
    this.land.update(cams); this.flora.update(); this.sites.update(focus); if (far < 420) this.props.update(focus, this.q.low ? 0.6 : 1); this.life.update(focus); for (const f of this.anim) f(dt, this.t, this.night); this.flora.topple(dt); this.strew?.update(focus); this.bases.update(dt);
    const near = this.lights.map((l) => [Math.hypot(l.x - focus.x, l.z - focus.z), l]).sort((x, y) => x[0] - y[0]); this.lamps.forEach((l, i) => { if (!near[i]) { l.intensity = 0; return; } const [dist, q] = near[i]; l.position.set(q.x, q.y, q.z); l.color.set(q.color); l.distance = q.dist; l.intensity = q.power * clamp((70 - dist) / 14); });
  }
  inside(x, z, y) { return this.bases.roofed(x, z, y) || this.shelters.some((s) => Math.hypot(x - s.x, z - s.z) < s.r && y > s.y - 0.5); }
  biome(x, z) { return this.land.biome(x, z); }
}

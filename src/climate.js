// The weather. Fronts drift across the country on the wind: first high cloud, then a grey lid, then rain, and the air clears behind them.
// It is all worked out from the clock and the place, so two people standing together are always under the same sky.
import * as THREE from 'three';
import { U, raw, OUT } from './core.js';
import { clamp, lerp, damp, smooth } from './util.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), h1 = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); }, n1 = (t) => { const i = Math.floor(t), f = t - i, u = f * f * f * (f * (f * 6 - 15) + 10); return lerp(h1(i), h1(i + 1), u); };
//             beach desert jungle grass forest snow  ash  marsh
const WARM = [26, 35, 29, 21, 17, -9, 33, 24], DAMP = [0.8, 0.12, 1.15, 0.9, 1, 0.95, 0.5, 1.1];
const sum = (b, L) => b.reduce((s, w, i) => s + w * (L[i] || 0), 0);
export class Climate {
  constructor(world) { this.w = world; this.seed = 0; this.now = { cloud: 0.4, rain: 0, bolt: 0, fog: 0, deg: 24, snow: 0, sand: 0, speed: 3, way: 0.6 }; this.fixed = null; this.wet = 0; this.bow = 0; this.flash = 0; this.wind = { x: 1.6, z: 2.4 }; world.wind = this.wind; this.gust = 1; this.t = 0; this.next_ = 3; this.word = ''; this.bolts = []; }
  /** the weather at clock T (in days) at x, z, h metres up. b: what kind of country it is there */
  at(T, x, z, h = 0, b = this.w.biome(x, z)) {
    const S = this.seed, hour = T - Math.floor(T), day = hour < 0.58 ? Math.sin(hour / 0.58 * Math.PI) : 0, way = 0.5 + (n1(T * 0.55 + S) - 0.5) * 2.6;
    // a front lies across the wind and moves with it
    const s = T * 1.9 + S * 3 - (x * 0.8 + z * 0.6) / 4200; let p = n1(s) * 0.66 + n1(s * 2.6 + 7) * 0.34; p -= 0.4 * smooth(1.42, 1.2, T); // the first morning is kind
    const dry = 1 - clamp(sum(b, DAMP), 0, 1), cloud = clamp(smooth(0.3, 0.68, p) * (1 - dry * 0.55)), wetR = smooth(0.57, 0.76, p) * smooth(0.95, 0.5, dry), storm = smooth(0.55, 0.85, p), coast = clamp(b[0] || 0);
    const speed = (1.4 + 5.2 * n1(s * 1.4 + 20) + 11.5 * storm) * (1 + clamp(h / 160) * 0.5 + coast * 0.12) * (1 - (b[2] || 0) * 0.3), sand = (b[1] || 0) * smooth(9, 14, speed);
    const deg = sum(b, WARM) + day * (4 + dry * 5) - (1 - Math.min(1, day * 2)) * (4 + dry * 13) - Math.max(0, h) * 0.04 - wetR * 6 - cloud * day * 3 + (n1(T * 0.8 + 40) - 0.5) * 8;
    const snow = smooth(2.2, -0.5, deg), early = Math.max(smooth(0.13, 0.03, hour), smooth(0.93, 1, hour)), fog = clamp((early * 0.95 + (b[7] || 0) * 0.25) * smooth(0.36, 0.62, n1(T * 1.13 + 60) + (b[7] || 0) * 0.2 + (b[4] || 0) * 0.08) * smooth(9, 3, speed) * (1 - wetR) * (1 - dry) * smooth(1.02, 1.3, T));
    return { cloud, rain: Math.max(wetR, sand, storm * (b[6] || 0) * 0.8), bolt: smooth(0.7, 0.86, p) * smooth(6, 14, deg) * (1 - dry * 0.6) * smooth(0.3, 0.55, n1(s * 5 + 3)), fog, deg, snow, sand, speed, way: way + (storm - 0.3) * 0.7 };
  }
  /** one word and a little picture for it */
  name(c, night, b) { if (c.sand > 0.35) return ['Sandstorm', 'wind', '#ffcf8a']; if (c.rain > 0.12) return (b?.[6] || 0) > 0.4 ? ['Falling ash', 'cloud', '#c9c4bd'] : c.snow > 0.5 ? [c.speed > 11 ? 'Snowstorm' : 'Snow', 'snow', '#cfe6ff'] : c.bolt > 0.25 ? ['Thunderstorm', 'bolt', '#ffe27a'] : [c.rain > 0.6 ? 'Heavy rain' : 'Rain', 'rain', '#7cc4ff']; if (c.fog > 0.3) return ['Fog', 'cloud', '#c9d2da']; if (c.speed > 11) return ['Strong wind', 'wind', '#cfe0ee']; return c.cloud > 0.8 ? ['Overcast', 'cloud', '#c2ccd6'] : c.cloud > 0.45 ? ['Cloudy', 'cloud', '#dde4ea'] : ['Clear', night ? 'moon' : 'sun', night ? '#cfd9ff' : '#ffd34d']; }
  /** what comes next where you are: [word, picture, colour, in how many game hours] or null when nothing changes for a while */
  ahead(T, x, z, h) { const b = this.w.biome(x, z), a = this.name(this.at(T, x, z, h, b), false, b)[0]; for (let k = 1; k <= 24; k++) { const c = this.name(this.at(T + k / 48, x, z, h, b), false, b); if (c[0] !== a) { const d = this.name(this.at(T + (k + 1) / 48, x, z, h, b), false, b); if (d[0] === c[0] || k > 20) return [...c, k / 2]; } } return null; }
  /** for pictures and tests: v from 0, calm, to 1, the worst there is. null lets it run again */
  force(v, o) { this.fixed = v === null ? null : { cloud: 0.4 + v * 0.6, rain: v, bolt: 0, fog: 0, speed: 3.4 + v * 12, way: 0.6, v, ...o }; }
  update(dt, T, p, h, live, still) {
    const w = this.w, N = this.now, b = w.biome(p.x, p.z); if (this.fixed) { const q = this.fixed, deg = q.deg ?? sum(b, WARM); this.fix = { snow: smooth(2, -1, deg), sand: q.v * (b[1] || 0), ...q, deg }; } const to = (this.fixed && this.fix) || (live ? this.at(T, p.x, p.z, h, b) : null) || { cloud: this.fair ?? 0.4, rain: 0, bolt: 0, fog: 0, deg: 24, snow: 0, sand: 0, speed: 3.6, way: 0.6 }, k = still || w.jump > 0 ? 1 : 1 - Math.exp(-dt * 0.4); for (const i in N) N[i] = lerp(N[i], to[i], k); this.t += dt;
    // gusts: they come in from upwind, minutes long and seconds long
    const t = this.t, g = 1 + 0.3 * Math.sin(t * 0.21 + 1) * Math.sin(t * 0.083) + 0.22 * Math.sin(t * 0.71 + 2) * Math.sin(t * 0.37) + 0.1 * Math.sin(t * 2.3); this.gust = damp(this.gust, g, 3, still ? 9 : dt); const sp = N.speed * this.gust, a = N.way + 0.16 * Math.sin(t * 0.17); this.wind.x = Math.sin(a) * sp; this.wind.z = Math.cos(a) * sp;
    U.uBlow.value.set(this.wind.x, this.wind.z); U.uDrift.value.x = (U.uDrift.value.x + this.wind.x * dt) % 5200; U.uDrift.value.y = (U.uDrift.value.y + this.wind.z * dt) % 5200;
    const lid = smooth(0.62, 0.97, Math.max(N.cloud, N.rain * 0.98)); w.storm = lid; U.uStorm.value = lid; U.uRain.value = N.rain; U.uFog.value = Math.max(N.fog, N.sand * N.rain * 1.5, N.snow * N.rain * smooth(8, 15, N.speed) * 0.8); if (w.sky) w.sky.cover = lerp(0.43, 0.78, smooth(0.05, 0.75, N.cloud)); U.uWind.value = clamp(0.24 + sp * 0.066, 0.26, 1.5);
    // wet ground takes a while, and dries in sun and wind
    const wetting = N.rain * (1 - N.snow) * (1 - N.sand) * (1 - (b[6] || 0)); this.wet = clamp(this.wet + (wetting > 0.05 ? wetting / 45 : -(0.4 + (1 - lid) * (1 - w.night) + sp * 0.05) / 240) * dt); if (this.fixed && still) this.wet = wetting; U.uWet.value = smooth(0, 1, this.wet); const s = U.uSunDir.value.y; this.bow = damp(this.bow, this.wet > 0.15 && N.rain < 0.35 && lid < 0.75 && s > 0.03 && s < 0.62 && !this.fixed ? 1 : 0, 0.25, dt); U.uBow.value = this.fixed?.bow ?? this.bow * smooth(0.02, 0.12, s);
    // lightning
    this.flash = Math.max(0, this.flash - dt * 5.5); if (N.bolt > 0.12 && live && !w.quick && (this.next_ -= dt * N.bolt) <= 0) { this.next_ = 3 + Math.random() * 9; this.strike(p, h); } for (const q of [...this.bolts]) { q.t += dt; const f = q.t < 0.07 ? 1 : q.t < 0.12 ? 0.15 : q.t < 0.2 ? 0.9 : Math.max(0, 0.7 - (q.t - 0.2) * 2.6); q.m.material.uniforms.k.value = f; if (q.t < 0.3) this.flash = Math.max(this.flash, f * q.p); if (q.t > 0.5) { w.scene.remove(q.m); q.m.geometry.dispose(); q.m.material.dispose(); this.bolts.splice(this.bolts.indexOf(q), 1); } } U.uFlash.value = this.flash;
    if (live && !this.fixed) { const n = this.name(to, w.night > 0.5, b)[0]; if (n !== this.word) { const was = this.word; this.word = n; if (was && this.t > 20) this.say?.({ 'Heavy rain': 'It’s pouring down', Rain: 'It’s starting to rain', Thunderstorm: 'Thunder. Stay away from tall trees', Snowstorm: 'Snowstorm coming. Find shelter', Snow: 'It’s starting to snow', Sandstorm: 'Sandstorm coming. Cover up', Fog: 'Fog is rolling in', 'Falling ash': 'Ash on the wind', 'Strong wind': 'The wind is getting up' }[n]); } }
  }
  /** a bolt out of the cloud. It likes what stands tallest */
  strike(p, h, at) {
    const w = this.w; let x, z, tree = null; if (at) ({ x, z } = at); else { const d = 90 + Math.random() ** 1.6 * 2400, a = Math.random() * 6.283; x = p.x + Math.sin(a) * d; z = p.z + Math.cos(a) * d; } let d = Math.hypot(x - p.x, z - p.z);
    if (d < 190 && w.trees) { let best = 0; for (const t of w.trees) { if (t.gone) continue; const e = Math.hypot(t.x - x, t.z - z); if (e < 22 && Math.hypot(t.x - p.x, t.z - p.z) > 9) { const q = (t.h || 8) - e * 0.3 + Math.random(); if (q > best) { best = q; tree = t; } } } if (tree) { x = tree.x; z = tree.z; } d = Math.hypot(x - p.x, z - p.z); }
    const y = Math.max(0, w.land.loaded(x, z) ? w.land.height(x, z) : h) + (tree ? (tree.h || 8) * 0.8 : 0); this.bolt(V(x, y, z), d); this.boom?.(d, x, z); if (tree) this.hit?.(tree); else if (d < 60) this.hit?.(null, x, y, z); return d;
  }
  bolt(e, d) {
    const top = V(e.x + (Math.random() - 0.5) * 500, e.y + 700 + Math.random() * 300, e.z + (Math.random() - 0.5) * 500), P = [], K = [], I = [], path = (a, b, n, amp, w0, w1) => { let L = [a, b]; while (L.length < n) { const o = [L[0]]; for (let i = 1; i < L.length; i++) { const m = L[i - 1].clone().lerp(L[i], 0.35 + Math.random() * 0.3); m.x += (Math.random() - 0.5) * amp; m.y += (Math.random() - 0.5) * amp * 0.4; m.z += (Math.random() - 0.5) * amp; o.push(m, L[i]); } amp *= 0.56; L = o; } L.forEach((q, i) => { const n0 = P.length / 3, r = L[Math.min(i + 1, L.length - 1)].clone().sub(L[Math.max(0, i - 1)]).normalize(), w = lerp(w0, w1, i / (L.length - 1)); for (const s of [-1, 1]) { P.push(q.x, q.y, q.z); K.push(r.x, r.y, r.z, s * w); } if (i) I.push(n0 - 2, n0 - 1, n0, n0 - 1, n0 + 1, n0); }); return L; };
    const L = path(top, e, 60, 190, 1, 0.8); for (let i = 0; i < 5; i++) { const q = L[8 + Math.floor(Math.random() * (L.length - 20))], r = q.clone().add(V((Math.random() - 0.5) * 420, -140 - Math.random() * 230, (Math.random() - 0.5) * 420)); path(q, r, 18, 90, 0.5, 0.06); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('k4', new THREE.Float32BufferAttribute(K, 4)); g.setIndex(I); const m = new THREE.Mesh(g, raw({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { k: { value: 1 } }, vertexShader: `attribute vec4 k4;varying float vS;
//GLSL
void main(){vec3 p=position,v=p-cameraPosition;float d=length(v);vec3 s=normalize(cross(k4.xyz,v/d));p+=s*k4.w*d*.011;vS=sign(k4.w);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, fragmentShader: `varying float vS;uniform float k;
void main(){float r=abs(vS);float c=smoothstep(.2,.06,r)*9.+exp(-r*r*9.)*.55*(1.-r);gl_FragColor=vec4(vec3(.72,.8,1.15)*c*k,1.);${OUT}}` })); m.frustumCulled = false; m.renderOrder = 21; m.layers.set(4); this.w.scene.add(m); this.bolts.push({ m, t: 0, p: lerp(2.6, 0.5, smooth(60, 2200, d)) });
  }
}

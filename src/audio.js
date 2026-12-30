// All sound is made in code: wind, waves, waterfall, birds, insects, fire and footsteps.
import { clamp } from './util.js';
export class Sound {
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const a = this.ctx = new C(), n = a.sampleRate * 3, b = this.buf = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.out = a.createGain(); this.out.gain.value = this.vol ?? 0.8; this.muffle = a.createBiquadFilter(); this.muffle.type = 'lowpass'; this.muffle.frequency.value = 20000; this.out.connect(this.muffle).connect(a.destination);
    const bed = (type, f, q) => { const s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl).connect(g).connect(this.out); s.start(0, Math.random() * 2); return { fl, g }; };
    this.wind = bed('bandpass', 380, 0.7); this.whistle = bed('bandpass', 950, 9); this.fire = bed('lowpass', 420, 0.5); this.sea = bed('lowpass', 520, 0.4); this.fall = bed('lowpass', 1500, 0.3); this.bugs = bed('bandpass', 5200, 14); this.rain = bed('highpass', 2600, 0.4);
  }
  burst(freq, q, vol, len, type = 'bandpass', delay = 0) {
    if (!this.ctx) return; const a = this.ctx, t = a.currentTime + delay, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = this.buf; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
    s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * 2, len + 0.05);
  }
  /** a voice with a place: noise or a tone through a pan. at: seconds from now */
  hiss(freq, q, vol, len, type = 'bandpass', at = 0, pan = 0, to) { if (!this.ctx || vol < 0.002) return; const a = this.ctx, t = a.currentTime + at, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), p = a.createStereoPanner?.(); s.buffer = this.buf; f.type = type; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + len); f.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0006, t + len); s.connect(f).connect(g); if (p) { p.pan.value = pan; g.connect(p).connect(this.out); } else g.connect(this.out); s.start(t, Math.random() * 2, len + 0.05); }
  /** two things knock together. what: what it is made of, big: its size, v: how loud */
  knock(what, big, v, pan = 0) {
    const r = 0.88 + Math.random() * 0.24, d = 1 / Math.max(0.3, big); if (what === 'metal') { for (const [f, l] of [[430, 0.5], [710, 0.38], [1130, 0.26], [1890, 0.14]]) this.tone(f * r * d ** 0.6, f * r * d ** 0.6 * 0.985, l * (0.5 + big * 0.5), 0.1 * v, 'sine', 0, pan); this.hiss(1500 * r, 2, 0.5 * v, 0.05, 'bandpass', 0, pan); this.hiss(220 * d, 1.4, 0.6 * v, 0.16, 'bandpass', 0, pan); }
    else if (what === 'wood') { this.hiss(420 * r * d ** 0.5, 5, 1.1 * v, 0.09, 'bandpass', 0, pan); this.tone(230 * r * d ** 0.6, 150 * r * d ** 0.6, 0.12, 0.3 * v, 'sine', 0, pan); if (big > 1.5) this.hiss(110, 0.9, 1.3 * v, 0.35, 'lowpass', 0, pan); }
    else if (what === 'stone') { this.hiss(1900 * r, 4, 0.6 * v, 0.06, 'bandpass', 0, pan); this.hiss(260 * d ** 0.4, 1.2, 0.8 * v, 0.14, 'bandpass', 0, pan); }
    else if (what === 'ball') { this.tone(210 * r * d ** 0.4, 95 * r, 0.11, 0.42 * v, 'sine', 0, pan); this.hiss(800 * r, 1, 0.24 * v, 0.05, 'bandpass', 0, pan); }
    else { this.hiss(150, 1.2, 0.9 * v, 0.17, 'bandpass', 0, pan); this.tone(92 * r, 50, 0.13, 0.3 * v, 'sine', 0, pan); this.hiss(900, 0.7, 0.16 * v, 0.12, 'bandpass', 0.01, pan); }
  }
  clang(v = 1, pan = 0) { this.knock('metal', 1.2, v, pan); this.knock('metal', 0.6, v * 0.6, pan); }
  /** something falls in the water */
  plop(v = 1, pan = 0) { this.hiss(700, 0.6, 0.5 * v, 0.55, 'bandpass', 0, pan, 1500); this.hiss(2400, 0.6, 0.24 * v, 0.7, 'bandpass', 0.05, pan); this.tone(190, 80, 0.16, 0.2 * v, 'sine', 0, pan); }
  /** a blast, d metres away: the crack comes first when it is near, and only the rumble when it is far. Sound takes its time */
  boom(v = 1, pan = 0, d = 0) { const at = Math.min(3.5, d / 340), n = Math.max(0, 1 - d / 120); this.hiss(2600, 0.3, 2.2 * v * n, 0.07, 'bandpass', at, pan); this.hiss(900, 0.4, 2.4 * v * n, 0.3, 'lowpass', at, pan, 120); this.hiss(190, 0.6, 2.8 * v, 1.5, 'lowpass', at, pan, 50); this.tone(96, 26, 0.9, 1.1 * v, 'sine', at, pan); this.hiss(120, 0.6, 0.9 * v, 3, 'lowpass', at + 0.25, pan * 0.5, 45); for (let i = 0; i < 6; i++) this.hiss(1200 + Math.random() * 1800, 3, 0.12 * v * n, 0.05, 'bandpass', at + 0.4 + Math.random() * 1.2, pan); }
  /** thunder, d metres off. The sound needs its three seconds a kilometre */
  thunder(d, pan = 0) { if (!this.ctx) return; const at = d / 343, n = Math.max(0, 1 - d / 700), f = clamp(1 - d / 5200, 0.12, 1); if (n > 0) { this.hiss(3200, 0.3, 2.6 * n, 0.09, 'bandpass', at, pan); this.hiss(1500, 0.4, 2.2 * n, 0.45, 'lowpass', at + 0.02, pan, 160); } let t = at + 0.05; for (let i = 0; i < 6; i++) { this.hiss(130 + Math.random() * 90, 0.7, (1.7 - i * 0.2) * f, 1.4 + Math.random() * 1.3, 'lowpass', t, pan * 0.6, 42); t += 0.28 + Math.random() * 0.75; } }
  splash() { this.burst(900, 0.7, 0.3, 0.6); this.burst(2400, 0.6, 0.16, 0.8, 'bandpass', 0.05); }
  step(kind) { // wood | stone | sand | grass | water
    const r = 0.85 + Math.random() * 0.3;
    if (kind === 'grass') { this.burst(900 * r, 0.7, 0.07, 0.13); this.burst(2600 * r, 0.6, 0.035, 0.16, 'bandpass', 0.03); return; }
    if (kind === 'sand') { this.burst(1900 * r, 0.5, 0.06, 0.2); this.burst(420 * r, 0.8, 0.06, 0.16); return; }
    if (kind === 'stone') { this.burst(1400 * r, 1.6, 0.07, 0.06); this.burst(260 * r, 2, 0.12, 0.08); return; }
    if (kind === 'water') { this.burst(700 * r, 1.2, 0.16, 0.24); this.burst(1800 * r, 1, 0.08, 0.3, 'bandpass', 0.06); return; }
    { this.burst(190 * r, 3, 0.5, 0.13); this.burst(900 * r, 2, 0.05, 0.05); }
  }
  // ---- hands and tools ----
  tone(f0, f1, len, vol, type = 'sine', delay = 0, pan = 0) { if (!this.ctx) return; const a = this.ctx, t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain(), p = a.createStereoPanner?.(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0006, t + len); o.connect(g); if (p) { p.pan.value = pan; g.connect(p).connect(this.out); } else g.connect(this.out); o.start(t); o.stop(t + len + 0.05); }
  click(v = 1) { this.burst(2600, 3, 0.09 * v, 0.035); }
  no() { this.tone(170, 120, 0.13, 0.13, 'triangle'); this.tone(150, 100, 0.14, 0.11, 'triangle', 0.1); }
  pick() { this.burst(1500, 1, 0.1, 0.08); this.tone(420, 640, 0.09, 0.06, 'triangle', 0.02); }
  /** a string let go. k: how hard. band: the softer slap of leather */
  twang(k = 1, band) { const v = 0.35 + 0.65 * Math.min(1, k); if (band) { this.burst(900, 1.4, 0.34 * v, 0.05); this.tone(420, 130, 0.09, 0.12 * v, 'triangle'); return; } const heavy = k > 1.2; this.tone(heavy ? 120 : 190, heavy ? 58 : 90, 0.17, 0.2 * v, 'triangle'); this.tone(heavy ? 247 : 390, heavy ? 160 : 250, 0.12, 0.06 * v, 'sawtooth'); this.burst(heavy ? 700 : 1300, 1.6, (heavy ? 0.9 : 0.4) * v, heavy ? 0.07 : 0.05); if (heavy) this.burst(260, 1.2, 0.7, 0.09, 'lowpass', 0.01); }
  whoosh(v = 1) { this.burst(700, 0.8, 0.09 * v, 0.24); this.burst(1500, 0.8, 0.05 * v, 0.16, 'bandpass', 0.05); }
  chop(k, v = 1) { const r = 0.9 + Math.random() * 0.2; if (k === 'stone') { this.burst(2700 * r, 5, 0.42 * v, 0.07); this.burst(900 * r, 3, 0.4 * v, 0.06); this.tone(1900 * r, 1500 * r, 0.06, 0.04 * v, 'square'); } else { this.burst(320 * r, 3, 0.8 * v, 0.12); this.burst(1200 * r, 2, 0.28 * v, 0.06); this.tone(150 * r, 85 * r, 0.12, 0.26 * v); } }
  /** two fingers in the mouth */
  fingers() { if (!this.ctx) return; const a = this.ctx, t = a.currentTime, g = a.createGain(), o = a.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(1500, t); o.frequency.linearRampToValueAtTime(2350, t + 0.16); o.frequency.setValueAtTime(1700, t + 0.26); o.frequency.linearRampToValueAtTime(2700, t + 0.5); o.frequency.linearRampToValueAtTime(1900, t + 0.72); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.03); g.gain.setValueAtTime(0.16, t + 0.17); g.gain.linearRampToValueAtTime(0, t + 0.21); g.gain.setValueAtTime(0, t + 0.26); g.gain.linearRampToValueAtTime(0.18, t + 0.3); g.gain.linearRampToValueAtTime(0, t + 0.74); o.connect(g).connect(this.out || this.master || a.destination); o.start(t); o.stop(t + 0.8); this.burst(2600, 3, 0.05, 0.6, 'bandpass'); }
  thud() { this.burst(170, 1.5, 0.7, 0.16); this.tone(110, 60, 0.15, 0.3); }
  place(k) { this.chop(k, 0.8); this.burst(240, 2, 0.5, 0.12, 'bandpass', 0.09); this.burst(1700, 2, 0.16, 0.05, 'bandpass', 0.16); }
  door(open) { for (let i = 0; i < 6; i++) this.burst(560 + i * (open ? 45 : -35), 14, 0.16, 0.07, 'bandpass', i * 0.045); if (!open) this.burst(210, 2, 0.5, 0.12, 'bandpass', 0.3); }
  creak() { for (let i = 0; i < 9; i++) this.burst(420 + Math.random() * 500, 9, 0.24, 0.06, 'bandpass', i * 0.09 + Math.random() * 0.05); }
  crash(v = 1) { this.burst(120, 0.8, 1.1 * v, 0.7, 'lowpass'); this.burst(900, 0.5, 0.35 * v, 0.6); for (let i = 0; i < 7; i++) this.burst(500 + Math.random() * 1500, 3, 0.2 * v, 0.07, 'bandpass', Math.random() * 0.5); }
  // ---- guns: a crack, a body and a long tail that comes back off the hills ----
  shot(id) { const k = { pistol: [1, 0.5, 1700], shotgun: [1.35, 0.95, 900], rifle: [1.5, 1.5, 1300], burst: [1.1, 0.42, 1250] }[id] || [1, 0.6, 1500]; this.burst(k[2] * 1.9, 0.4, 1.5 * k[0], 0.05); this.burst(k[2] * 0.35, 0.5, 2.2 * k[0], 0.16, 'lowpass'); this.tone(170, 38, 0.2, 0.9 * k[0]); this.burst(520, 0.4, 0.4 * k[0], k[1], 'lowpass', 0.03); this.burst(330, 0.5, 0.16 * k[0], k[1] * 1.3, 'lowpass', 0.34); this.burst(260, 0.5, 0.07 * k[0], k[1] * 1.6, 'lowpass', 0.72); }
  dry() { this.burst(3200, 5, 0.2, 0.03); this.burst(1500, 4, 0.12, 0.04, 'bandpass', 0.03); }
  rack(end) { this.burst(2300, 4, 0.22, 0.05); this.burst(1200, 5, 0.26, 0.06, 'bandpass', end ? 0.07 : 0.16); if (end) this.burst(3000, 6, 0.2, 0.04, 'bandpass', 0.13); }
  /** somebody else's gun, d metres off */
  shotAt(id, v, pan, d) { if (!this.ctx) return; const k = { pistol: [1, 0.4, 1700], shotgun: [1.35, 0.8, 900], rifle: [1.5, 1.2, 1300], burst: [1.15, 0.4, 1250] }[id] || [1, 0.5, 1500], at = d / 343, n = clamp(1 - d / 130); this.hiss(k[2] * 1.9, 0.4, 1.0 * k[0] * v * n, 0.05, 'bandpass', at, pan); this.hiss(k[2] * 0.35, 0.5, 1.5 * k[0] * v, 0.16, 'lowpass', at, pan); this.hiss(420, 0.4, 0.4 * k[0] * v, k[1], 'lowpass', at + 0.03, pan); this.tone(160, 40, 0.18, 0.5 * k[0] * v * n, 'sine', at, pan); }
  /** a round going past your ear */
  whiz(pan, v) { this.hiss(3400, 6, 0.9 * v, 0.07, 'bandpass', 0, pan, 1500); this.hiss(5200, 0.6, 0.5 * v, 0.02, 'highpass', 0, pan); }
  thock(k, v = 1) { if (k === 'wood') this.burst(700, 3, 0.3 * v, 0.08, 'bandpass', 0.06); else { this.burst(1900, 5, 0.22 * v, 0.06, 'bandpass', 0.06); this.tone(2600, 900, 0.22, 0.03 * v, 'triangle', 0.07); } }
  cough(v = 1) { for (let i = 0; i < 2 + (Math.random() < 0.5); i++) { this.burst(620, 1.4, 0.5 * v, 0.11, 'bandpass', i * 0.27); this.burst(240, 1.5, 0.4 * v, 0.1, 'bandpass', i * 0.27 + 0.015); this.tone(210, 120, 0.09, 0.12 * v, 'sawtooth', i * 0.27); } }
  heave() { this.tone(180, 90, 0.4, 0.2, 'sawtooth'); this.burst(420, 1.2, 0.5, 0.35, 'bandpass', 0.1); this.burst(900, 0.8, 0.3, 0.5, 'bandpass', 0.42); this.burst(300, 1, 0.4, 0.4, 'lowpass', 0.45); }
  rummage() { this.burst(900 + Math.random() * 1400, 2.5, 0.16, 0.09); this.burst(300 + Math.random() * 300, 2, 0.16, 0.1, 'bandpass', 0.06 + Math.random() * 0.08); }
  ouch() { this.burst(260, 1, 0.9, 0.14); this.tone(210, 120, 0.22, 0.2, 'sawtooth'); }
  // ---- bears: a rough throat made of a buzzing tone pushed through two mouth shapes ----
  throat(f, len, vol, pan, open) { if (!this.ctx || vol < 0.004) return; const a = this.ctx, t = a.currentTime, o = a.createOscillator(), o2 = a.createOscillator(), n = a.createBufferSource(), am = a.createOscillator(), ag = a.createGain(), mix = a.createGain(), g = a.createGain(), p = a.createStereoPanner?.(), sh = a.createWaveShaper(); const cv = new Float32Array(257); for (let i = 0; i < 257; i++) cv[i] = Math.tanh((i / 128 - 1) * 3.2); sh.curve = cv; o.type = o2.type = 'sawtooth'; for (const [q, k] of [[o, 1], [o2, 1.013]]) { q.frequency.setValueAtTime(f * 0.8 * k, t); q.frequency.linearRampToValueAtTime(f * 1.25 * k, t + len * 0.25); q.frequency.exponentialRampToValueAtTime(f * 0.6 * k, t + len); q.connect(mix); } n.buffer = this.buf; const ng = a.createGain(); ng.gain.value = 0.5; n.connect(ng).connect(mix); am.frequency.value = 27; ag.gain.value = 0.42; am.connect(ag); mix.gain.value = 0.6; ag.connect(mix.gain); mix.connect(sh);
    for (const [fr, q, k] of open ? [[430, 2.4, 1], [900, 3, 0.6], [180, 1, 0.9]] : [[260, 2, 1], [120, 1, 0.9]]) { const b = a.createBiquadFilter(), bg = a.createGain(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(fr * 0.7, t); b.frequency.linearRampToValueAtTime(fr * 1.2, t + len * 0.3); b.frequency.linearRampToValueAtTime(fr * 0.6, t + len); bg.gain.value = k; sh.connect(b).connect(bg).connect(g); } g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + len * 0.12); g.gain.setValueAtTime(vol, t + len * 0.55); g.gain.exponentialRampToValueAtTime(0.0008, t + len); if (p) { p.pan.value = pan; g.connect(p).connect(this.out); } else g.connect(this.out); for (const q of [o, o2, n, am]) { q.start(t); q.stop(t + len + 0.05); } }
  roar(v, pan, k = 1) { this.throat(88 * k, 1.75, v * 0.9, pan, true); }
  howl(v, pan) { if (v < 0.004) return; this.tone(330, 560, 0.5, v * 0.5, 'triangle', 0, pan); this.tone(560, 470, 1.5, v * 0.5, 'triangle', 0.45, pan); this.tone(335, 565, 0.6, v * 0.25, 'sine', 0.9, -pan); this.tone(565, 440, 1.6, v * 0.25, 'sine', 1.45, -pan); }
  /** the voice of a wild animal. how: 'low' at ease, 'alarm', 'hurt' */
  call(who, how, v, pan) {
    if (!this.ctx || v < 0.004) return; const bark = (f, len, k, d = 0) => { this.tone(f * 1.25, f * 0.62, len, v * k * 0.55, 'sawtooth', d, pan); this.burst(f * 2.6, 2.2, v * k * 0.6, len * 0.9, 'bandpass', d); }, snort = (f, k, d = 0) => { this.burst(f, 1.1, v * k, 0.2, 'bandpass', d); this.burst(f * 3.2, 0.9, v * k * 0.35, 0.13, 'bandpass', d + 0.02); };
    if (who === 'stag') { if (how === 'low') { this.throat(118, 1.7, v * 0.5, pan, true); this.throat(104, 0.9, v * 0.35, pan, true); } else if (how === 'alarm') { bark(210, 0.2, 0.7); snort(420, 0.5, 0.42); } else this.throat(150, 0.7, v * 0.5, pan, true); }
    else if (who === 'deer') { if (how === 'low') snort(620, 0.25); else if (how === 'alarm') for (let i = 0; i < 3; i++) bark(390 - i * 14, 0.15, 0.6 - i * 0.12, i * 0.62); else { this.tone(720, 480, 0.42, v * 0.3, 'sawtooth', 0, pan); } }
    else if (who === 'goat') { const n = how === 'low' ? 9 : how === 'alarm' ? 6 : 13; for (let i = 0; i < n; i++) this.tone(430 - i * 7, 400 - i * 7, 0.055, v * 0.2 * (1 - i / n * 0.6), 'sawtooth', i * 0.05, pan); if (how === 'alarm') snort(900, 0.5, 0.35); }
    else if (who === 'boar') { if (how === 'hurt') { this.tone(820, 1240, 0.18, v * 0.28, 'sawtooth', 0, pan); this.tone(1240, 640, 0.5, v * 0.3, 'sawtooth', 0.16, pan); } else for (let i = 0; i < (how === 'low' ? 3 : 5); i++) { this.throat(74 + Math.random() * 16, 0.17, v * 0.32, pan, false); this.tone(96, 58, 0.13, v * 0.4, 'sawtooth', i * (how === 'low' ? 0.31 : 0.16), pan); this.burst(300, 1.4, v * 0.3, 0.1, 'bandpass', i * (how === 'low' ? 0.31 : 0.16)); } }
    else if (who === 'bison') { snort(210, how === 'low' ? 0.5 : 1); if (how !== 'low') this.throat(58, 1.2, v * 0.8, pan, true); }
    else if (who === 'goose') { const n = how === 'low' ? 2 : how === 'alarm' ? 6 : 3; for (let i = 0; i < n; i++) { const d = i * 0.31 + Math.random() * 0.08, f = 1 + Math.random() * 0.12; this.tone(430 * f, 610 * f, 0.09, v * 0.26, 'sawtooth', d, pan); this.tone(640 * f, 470 * f, 0.15, v * 0.24, 'sawtooth', d + 0.08, pan); this.burst(1500 * f, 3, v * 0.2, 0.16, 'bandpass', d + 0.04); } }
    else if (who === 'fowl') { const n = how === 'low' ? 3 : how === 'alarm' ? 9 : 5; for (let i = 0; i < n; i++) { const d = i * (how === 'low' ? 0.24 : 0.12) + Math.random() * 0.03, f = how === 'low' ? 520 : 820 + Math.random() * 260; this.tone(f, f * (i % 3 === 2 ? 1.5 : 0.72), 0.07, v * 0.17, 'sawtooth', d, pan); this.burst(f * 2.4, 3, v * 0.16, 0.06, 'bandpass', d); } }
    else if (who === 'crow') { const n = how === 'low' ? 2 : 4; for (let i = 0; i < n; i++) { const d = i * 0.42 + Math.random() * 0.05; this.tone(760, 540, 0.24, v * 0.16, 'sawtooth', d, pan); this.tone(806, 560, 0.24, v * 0.13, 'square', d, pan); this.burst(1650, 1.6, v * 0.34, 0.24, 'bandpass', d); } }
    else if (who === 'rabbit' && how === 'hurt') this.tone(1500, 1050, 0.22, v * 0.12, 'triangle', 0, pan);
  }
  /** a flock going up */
  wings(v, pan, n = 1) { for (let i = 0; i < 7 + n; i++) this.burst(420 + Math.random() * 260, 0.8, v * 0.34 * (1 - i / (12 + n)), 0.07, 'bandpass', i * 0.085 + Math.random() * 0.03); }
  huff(v, pan) { for (let i = 0; i < 3; i++) this.burst(300, 1.2, 0.5 * v, 0.2, 'bandpass', i * 0.32); this.throat(62, 0.7, v * 0.35, pan, false); }
  paw(v, pan) { this.burst(110, 1.4, 0.9 * v, 0.12, 'lowpass'); }
  // a short bird phrase, somewhere to one side
  bird(kind, vol) {
    const a = this.ctx, o = a.createOscillator(), g = a.createGain(), p = a.createStereoPanner?.(), t = a.currentTime + 0.02; g.gain.value = 0; o.type = 'sine'; if (p) { p.pan.value = Math.random() * 1.6 - 0.8; o.connect(g).connect(p).connect(this.out); } else o.connect(g).connect(this.out);
    const f = kind === 'jungle' ? 900 + Math.random() * 1500 : kind === 'gull' ? 1100 + Math.random() * 200 : 2600 + Math.random() * 1900, n = kind === 'gull' ? 3 : 2 + Math.floor(Math.random() * 5), L = kind === 'gull' ? 0.24 : kind === 'jungle' ? 0.17 : 0.09; let q = t;
    for (let i = 0; i < n; i++) { const b = f * (1 + (Math.random() - 0.5) * 0.24); o.frequency.setValueAtTime(b * (kind === 'gull' ? 1.3 : 0.86), q); o.frequency.exponentialRampToValueAtTime(b * (kind === 'gull' ? 0.8 : 1.25), q + L * 0.8); g.gain.setValueAtTime(0, q); g.gain.linearRampToValueAtTime(vol, q + 0.015); g.gain.exponentialRampToValueAtTime(0.0004, q + L); q += L * (1.25 + Math.random() * 0.5); }
    o.start(t); o.stop(q + 0.1);
  }
  chime() { if (!this.ctx) return; const a = this.ctx; [392, 587.3, 784].forEach((f, i) => { const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + i * 0.13; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0008, t + 1.6); o.connect(g).connect(this.out); o.start(t); o.stop(t + 1.7); }); }
  setVol(v) { this.vol = v; if (this.ctx) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }
  mute(on) { if (this.ctx) this.out.gain.setTargetAtTime(on ? 0 : this.vol ?? 0.8, this.ctx.currentTime, 0.1); }
  update(dt, { time, storm, rain = storm, wind = 3 + storm * 12, snow = 0, shelter, height, fireDist, biome, sea, fall, night, under }) {
    if (!this.ctx) return; const now = this.ctx.currentTime, gust = 0.6 + 0.4 * Math.sin(time * 0.43) * Math.sin(time * 0.17 + 1), open = 1 - shelter * 0.75, [, sa, ju, fo] = biome, set = (b, v, k = 0.4) => b.g.gain.setTargetAtTime(v, now, k), high = clamp(height / 45); this.muffle.frequency.setTargetAtTime(under ? 480 : 20000, now, 0.12);
    const gale = clamp(wind / 15, 0, 1.3), pour = rain * (1 - snow * 0.92); set(this.wind, (0.012 + gale * gale * 0.36 + high * 0.05) * open); this.wind.fl.frequency.setTargetAtTime(250 + gale * 620, now, 0.4);
    set(this.whistle, Math.max(0, gale - 0.55) * 0.2 * open);
    set(this.sea, clamp(1 - sea / 90) ** 2 * ((under ? 0.3 : 0.1) + 0.13 * Math.max(0, Math.sin(time * 0.62)) ** 2)); set(this.fall, clamp(1 - fall / 75) ** 2.4 * 0.32); set(this.rain, pour * 0.085 * (shelter ? 0.55 : 1)); this.rain.fl.frequency.setTargetAtTime(shelter ? 900 : 2600 - pour * 900, now, 0.5); if (shelter && pour > 0.1 && Math.random() < dt * 30 * pour) this.burst(500 + Math.random() * 700, 4, 0.05 + Math.random() * 0.05, 0.05); else if (pour > 0.1 && Math.random() < dt * 16 * pour) this.burst(1800 + Math.random() * 2600, 5, 0.03, 0.04); set(this.bugs, (ju * (0.012 + night * 0.014) + fo * night * 0.014) * (0.6 + 0.4 * Math.sin(time * 23)) * (1 - storm) * open, 0.05); this.bugs.fl.frequency.setTargetAtTime(4300 + ju * 900, now, 0.5);
    const calm = (1 - Math.max(rain, storm * 0.6)) * open; if (Math.random() < dt * (fo * 0.42 * (1 - night) + ju * 0.6 * (1 - night * 0.6)) * calm) this.bird(ju > fo ? 'jungle' : 'wood', 0.012 + Math.random() * 0.022); if (Math.random() < dt * 0.16 * clamp(1 - sea / 70) * (1 - night) * calm) this.bird('gull', 0.02);
    const f = clamp(1 - fireDist / 11) ** 2; set(this.fire, f * 0.16, 0.2); if (Math.random() < dt * 9 * f) this.burst(1200 + Math.random() * 3000, 3, 0.25 * f * Math.random(), 0.04);
  }
}

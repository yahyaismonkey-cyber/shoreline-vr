// Talking to each other. The browser carries the sound from headset to headset; here it is played from where the other one stands:
// quieter with distance, dull behind a hill or a wall, thin over a radio.
import { clamp } from './util.js';
export const REACH = 45; // metres a voice carries
/** how loud it is right now, 0 to 1, looked up at most every 50 ms */
class Loud { constructor(a, src) { this.n = a.createAnalyser(); this.n.fftSize = 1024; this.d = new Float32Array(1024); src.connect(this.n); this.v = 0; this.t = 0; } get now() { const t = performance.now(); if (t - this.t > 50) { this.t = t; this.n.getFloatTimeDomainData(this.d); let s = 0; for (let i = 0; i < 1024; i += 2) s += this.d[i] * this.d[i]; this.v = Math.max(Math.sqrt(s / 512), this.v * 0.6); } return this.v; } stop() { this.n.disconnect(); } }
/** your own microphone */
export class Mic {
  constructor(sound) { this.s = sound; this.on = false; this.why = ''; this.wire = null; }
  get level() { return this.on && this.l ? this.l.now : 0; } get talking() { return this.level > 0.018; }
  /** ask for it. Only ever from something the player did */
  async start() {
    if (this.on || this.asking) return this.on; this.asking = true; this.why = '';
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error(), { name: 'NotAllowedError' }); this.s.start(); const st = (this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } })), a = this.s.ctx;
      if (a) { this.src = a.createMediaStreamSource(st); this.l = new Loud(a, this.src); } this.on = true; for (const t of st.getTracks()) t.onended = () => this.stop(); this.wire?.(st);
    } catch (e) { this.why = e?.name === 'NotFoundError' ? 'No microphone found' : 'The browser didn’t allow the microphone'; this.on = false; }
    this.asking = false; return this.on;
  }
  stop() { this.wire?.(null); for (const t of this.stream?.getTracks() || []) { t.onended = null; t.stop(); } this.src?.disconnect(); this.l?.stop(); this.stream = this.src = this.l = null; this.on = false; }
}
/** somebody else's voice */
export class Ear {
  constructor(sound) { this.s = sound; this.g = null; this.from = null; }
  /** the sound that comes in from them. It can change when they switch the microphone off and on */
  hear(st) {
    const a = this.s.ctx; if (!st || !a || st === this.from || !st.getAudioTracks().length) return; this.from = st;
    if (!this.g) { this.g = a.createGain(); this.g.gain.value = 0; this.f = a.createBiquadFilter(); this.f.type = 'lowpass'; this.f.frequency.value = 6000; this.h = a.createBiquadFilter(); this.h.type = 'highpass'; this.h.frequency.value = 60; this.p = a.createPanner(); this.p.panningModel = 'HRTF'; this.p.distanceModel = 'linear'; this.p.rolloffFactor = 0; this.g.connect(this.h).connect(this.f).connect(this.p).connect(this.s.out); }
    this.src?.disconnect(); this.l?.stop(); this.el ||= new Audio(); this.el.muted = true; this.el.srcObject = st; this.el.play().catch(() => {}); // the sound only starts to flow once something plays it, even silently
    this.src = a.createMediaStreamSource(st); this.src.connect(this.g); this.l = new Loud(a, this.src);
  }
  /** how loud they are at this moment, 0 to 1: moves the jaw and lights the sign */
  get now() { return this.l && this.from?.active ? clamp((this.l.now - 0.006) * 7) : 0; }
  /** x, z: to the right and behind you; d: metres; wall: something is in between; radio: both of you carry one; wet: under water */
  place(x, y, z, d, wall, radio, wet, off) {
    if (!this.g) return; const a = this.s.ctx, t = a.currentTime, near = clamp(1 - d / REACH) ** 1.7 * (wall ? 0.5 : 1), far = radio && near < 0.3 ? 0.42 : 0, v = off ? 0 : Math.max(near, far) * 1.5, l = Math.max(0.6, Math.hypot(x, y, z)); this.g.gain.setTargetAtTime(v, t, 0.06); const on = far > near; this.f.frequency.setTargetAtTime(on ? 2700 : wet ? 480 : wall ? 1100 : 11000 - 8000 * clamp(d / REACH), t, 0.08); this.h.frequency.setTargetAtTime(on ? 480 : 60, t, 0.08);
    const P = this.p, X = on ? 0 : x / l, Y = on ? 0 : y / l, Z = on ? -1 : z / l; if (P.positionX) { P.positionX.setTargetAtTime(X, t, 0.05); P.positionY.setTargetAtTime(Y, t, 0.05); P.positionZ.setTargetAtTime(Z, t, 0.05); } else P.setPosition(X, Y, Z);
  }
  stop() { this.src?.disconnect(); this.l?.stop(); this.g?.disconnect(); this.p?.disconnect(); if (this.el) this.el.srcObject = null; this.g = this.src = this.l = this.from = null; }
}

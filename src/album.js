// For a computer that can't draw the start page live at full quality: instead of taking trees, light and sharpness away,
// each scene is worked up once, picture on picture, until it is as good as it gets. The finished pictures then glide by, which costs nothing.
const MOVE = 10, REST = 26, STAY = 12500, FADE = 1600;
export class Album {
  constructor(o) { Object.assign(this, o); this.on = false; this.pics = []; this.at = -1; this.k = -1; this.job = -1; this.since = 0; this.next = 0; this.need = [MOVE, REST]; this.cost = 0; }
  /** from now on: pictures. The scene on screen stops where it is and sharpens */
  start(i) {
    if (this.on) return; this.on = true; const b = this.box = document.createElement('div'); b.id = 'album'; b.setAttribute('aria-hidden', 'true'); this.view.after(b);
    this.pics = Array.from({ length: this.count }, () => { const c = document.createElement('canvas'); b.append(c); return { c, ok: false, p: null }; }); this.first = true; this.want = i; this.make(i);
  }
  make(i) { this.job = i; this.k = 0; }
  /** the size of the window changed, so every picture has to be made again */
  stale() { if (!this.on) return; for (const p of this.pics) p.ok = false; this.want = Math.max(0, this.at); this.make(this.want); }
  pick(i) { this.want = i; this.label(i); if (this.pics[i].ok) this.show(i); else if (this.job !== i) this.make(i); }
  /** what this moment asks for: true when there is a picture to work on */
  turn(now) {
    if (this.job < 0) { const n = this.pics.length; for (let j = 1; j < n; j++) { const i = (this.at + j) % n; if (!this.pics[i].ok) { if (now - this.since > FADE + 400) this.make(i); break; } } }
    if (this.at >= 0 && this.want < 0 && now - this.since > STAY) { const i = (this.at + 1) % this.pics.length; if (this.pics[i].ok) this.show(i); }
    if (this.job < 0 || now < this.next) return false; return true;
  }
  get moving() { return this.k < this.need[0]; }
  /** one more layer has been drawn. Leave gaps, so the picture on screen keeps gliding */
  layer(now, focus) {
    this.next = now + (this.at < 0 ? 0 : Math.min(140, this.cost * 0.6)); this.cost = 0; if (++this.k < this.need[0] + this.need[1]) return;
    const i = this.job, p = this.pics[i], v = this.view; p.c.width = v.width; p.c.height = v.height; p.c.getContext('2d', { alpha: false }).drawImage(v, 0, 0); p.ok = true; p.p = focus.clone(); this.job = -1; this.k = -1; this.first = false; if (this.want === i || this.at < 0) this.show(i);
  }
  show(i) {
    this.want = -1; this.label(i); this.since = performance.now(); if (i === this.at) return; const old = this.pics[this.at]?.c, c = this.pics[i].c; this.at = i; clearTimeout(this.t); for (const p of this.pics) if (p.c !== old && p.c !== c) p.c.className = '';
    if (old) old.className = 'was'; c.className = ''; void c.offsetWidth; c.className = 'on'; this.t = setTimeout(() => { if (old) old.className = ''; }, FADE + 100);
  }
  /** out of the way while something else is on screen */
  hide(v) { if (this.box && this.box.hidden !== v) this.box.hidden = v; }
}

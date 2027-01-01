// The owner's page outside the headset: sign in with the owner code, look into a game by its secret word without being in it, and run it from there.
import { Rule } from './rule.js';
import { Desk } from './desk.js';
import { fair, DYE } from './net.js';
import { svg } from './icons.js';
const $ = (id) => document.getElementById(id), W = 1600, H = 960;
export class Office {
  constructor(app, word) {
    this.app = app; this.word = word; this.who = app.net.rule.who; this.rule = new Rule(null, this.who); this.view = { scroll: 0, max: 0 }; this.room = null; this.over = -1; this.hits = []; this.cols = new Map();
    this.rule.people = () => this.people(); this.desk = new Desk(this.rule, { on: () => !!this.room, me: () => null, people: () => this.people(), paint: (...a) => app.panel.paint(...a), when: () => '', night: () => true }, this.view); this.rule.onNote = () => this.draw();
    const c = $('deskCv'), at = (e) => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height; return this.hits.findIndex((b) => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h); };
    c.width = W; c.height = H; c.onpointermove = (e) => { const o = at(e); if (o !== this.over) { this.over = o; c.style.cursor = o >= 0 ? 'pointer' : ''; this.draw(); } }; c.onpointerleave = () => { this.over = -1; this.draw(); }; c.onclick = (e) => { const o = at(e); if (o >= 0) { app.sound.click?.(0.6); this.hits[o].go(); this.draw(); } }; c.onwheel = (e) => { if (!this.view.max) return; e.preventDefault(); this.view.scroll = Math.max(0, Math.min(this.view.max, this.view.scroll + e.deltaY * 1.4)); this.draw(); };
    $('boss').onclick = () => this.open(); $('officeNo').onclick = () => $('office').close(); $('office').onclose = () => this.shut(); $('bossOut').onclick = async () => { await this.part(); await this.who.lock(); this.face(); };
    $('bossIn').onsubmit = async (e) => { e.preventDefault(); const b = $('bossCode'), s = $('bossSay'); s.textContent = 'Checking'; const ok = await this.sign(b.value); s.textContent = ok ? '' : ok === null ? 'This browser can’t check the code on this page. Open the game in Chrome, or at its web address.' : 'That’s not the owner code.'; if (ok) b.value = ''; else b.select(); };
    $('bossGo').onsubmit = (e) => { e.preventDefault(); this.room ? this.part() : this.join($('bossWord').value); };
    this.who.onChange(() => this.face()); this.who.ready.then(() => { this.face(); this.link(); }); addEventListener('hashchange', () => this.link());
  }
  /** a private link that carries the code. It is taken out of the address at once */
  async link() { const m = location.hash.match(/^#owner=([0-9A-Za-z-]+)$/); if (!m) return; try { history.replaceState(null, '', location.pathname + location.search); } catch { location.hash = ''; } const ok = await this.sign(m[1]); this.open(); if (!ok) $('bossSay').textContent = 'The code in that link is not the owner code.'; }
  async sign(code) { if (this.app.net.on) this.app.net.leave(); return this.who.unlock(code); }
  open() { const D = $('office'); this.face(); if (!D.open) D.showModal(); if (this.who.owner) $('bossWord').value ||= this.app.prefs.code || ''; else $('bossCode').focus(); this.tick = setInterval(() => this.draw(), 500); this.draw(); }
  shut() { clearInterval(this.tick); this.part(); }
  face() { const on = this.who.owner, B = $('boss'); B.innerHTML = on ? `${svg('crown')}Owner panel` : 'Owner'; B.classList.toggle('on', on); $('bossIn').hidden = on; $('bossGo').hidden = $('deskCv').hidden = $('bossOut').hidden = $('bossTip').hidden = !on; $('bossTip').textContent = this.who.kept === false ? 'This browser can’t remember the code: you’ll have to type it again next time.' : 'In the headset: press X and open the last page, Owner.'; $('bossJoin').textContent = this.busy ? 'Looking in' : this.room ? 'Leave' : 'Look in'; $('bossWord').disabled = !!this.room || !!this.busy; this.app.panel && (this.app.panel.dirty = true); this.draw(); }
  people() { const R = this.room; return R ? R.peers().filter((p) => !p.sameTab && Array.isArray(p.presence?.s)).map((p) => { const uid = R.uid(p.peer); if (!this.cols.has(uid)) this.cols.set(uid, DYE[this.cols.size % DYE.length]); return { uid, name: fair(p.presence.n), col: this.cols.get(uid), tag: this.who.tag(uid), hp: +p.presence.s[7] || 0, dead: !(p.presence.s[7] > 0) }; }) : []; }
  async join(t) { const L = this.app.net.lobby; if (this.busy || !L) { this.rule.say(L ? 'One moment' : 'This browser can’t connect to other players'); return; } if (this.app.net.on) this.app.net.leave(); this.busy = true; this.face(); try { const room = await L.join('kindling.' + this.word(t), { who: this.who, gate: (u) => this.rule.gate(u) }); this.room = room; this.rule.enter(room); room.onPeers(() => this.draw()); if (!$('office').open) this.part(); } catch (e) { console.warn('office', e); this.rule.say('Couldn’t look in. Try again in a moment'); } this.busy = false; this.face(); }
  async part() { const R = this.room; this.room = null; this.rule.quit(); this.cols.clear(); this.face(); await R?.leave().catch(() => {}); }
  draw() { if (!this.who.owner || !$('office').open) return; const c = $('deskCv').getContext('2d'); this.hits = []; c.clearRect(0, 0, W, H); c.fillStyle = '#101215'; c.fillRect(0, 0, W, H); this.desk.paint(c, W, 0, H, this.hits, this.over); }
}

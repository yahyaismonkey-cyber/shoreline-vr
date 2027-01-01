// Headsets find each other by a secret word at public meeting points and then talk to each other directly: no game server in between.
// Everybody proves who they are when a line opens (see who.js), so whoever is shut out stays out, and nobody can speak for somebody else.
import { joinRoom } from '../vendor/link.js';
const APP = 'kw-7f3a91c25e', MOST = 16; // how many can share one game
const local = ['localhost', '127.0.0.1'].includes(location.hostname), post = local && new URLSearchParams(location.search).get('relay');
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** one game: everybody in it has a sheet of facts about themselves, and only what changed on it travels */
class Room {
  constructor(R, me, gate) {
    this.R = R; this.me = me; this.gate = gate; this.ids = new Map(); this.onWord = null; this.onCome = null; this.P = new Map([[me, { peer: me, sameTab: true, kind: 'viewer', presence: {} }]]); this.L = []; this.links = new Map(); this.streams = new Map(); this.S = {}; this.A = R.makeAction('s'); this.B = R.makeAction('w'); this.own = null;
    this.A.onMessage((d, { peerId }) => this.take(peerId, d)); this.B.onMessage((d, { peerId }) => { if (this.links.has(peerId)) this.onWord?.(peerId, this.ids.get(peerId), d); });
    R.onPeerJoin(({ peerId, userId }) => { this.ids.set(peerId, userId); if (this.gate && !this.gate(userId)) return; if (!this.P.has(peerId)) this.P.set(peerId, { peer: peerId, kind: 'viewer', presence: {} }); this.links.set(peerId, { due: new Set(Object.keys(this.S)), busy: 0 }); this.flush(peerId); if (this.own) R.addStream(this.own, { target: peerId }).catch(() => {}); this.fire([this.P.get(peerId)], []); this.onCome?.(peerId, userId); }, { replay: true });
    R.onPeerLeave(({ peerId }) => { const p = this.P.get(peerId); this.P.delete(peerId); this.links.delete(peerId); this.streams.delete(peerId); this.ids.delete(peerId); if (p) this.fire([], [p]); });
    R.onPeerStream((s, { peerId }) => { this.streams.set(peerId, s); }, { replay: true }); // somebody shut out is never in P or links, so nothing of theirs is looked at
  }
  peers() { return [...this.P.values()]; }
  onPeers(f) { this.L.push(f); queueMicrotask(() => f({ peers: this.peers(), left: [] })); }
  fire(joined, left) { const c = { peers: this.peers(), joined, left }; for (const f of this.L) f(c); }
  take(id, d) { const p = this.P.get(id); if (!p || !d || typeof d !== 'object' || Array.isArray(d)) return; const n = { ...p.presence }; for (const k of Object.keys(d).slice(0, 40)) { if (k.length > 8 || k === '__proto__') continue; if (d[k] === null) delete n[k]; else n[k] = d[k]; } this.P.set(id, { ...p, presence: n }); this.fire([], []); }
  /** say what is new. Someone on a slow line gets the newest only, never a queue of old news */
  async presence(patch) { for (const k in patch) { const v = patch[k]; if (v === undefined || same(this.S[k] ?? null, v)) continue; this.S[k] = v; for (const l of this.links.values()) l.due.add(k); } for (const id of this.links.keys()) this.flush(id); }
  flush(id) {
    const l = this.links.get(id); if (!l || !l.due.size || (l.busy && performance.now() - l.busy < 4000)) return; const d = {}; for (const k of l.due) d[k] = this.S[k] ?? null; l.due.clear(); const t = (l.busy = performance.now());
    this.A.send(d, { target: id }).catch(() => { for (const k in d) l.due.add(k); }).finally(() => { if (l.busy === t) l.busy = 0; });
  }
  /** from here on words are read, and newcomers greeted */
  start(word, come) { this.onWord = word; this.onCome = come; for (const id of this.links.keys()) come(id, this.ids.get(id)); }
  /** a word to one of them, or to everybody */
  word(d, to) { const L = (to ? [].concat(to) : [...this.links.keys()]).filter((id) => this.links.has(id)); for (const id of L) this.B.send(d, { target: id }).catch(() => {}); return L.length; }
  uid(id) { return this.ids.get(id) || ''; }
  /** close the door on somebody: they hear and see nothing more of you, nor you of them */
  shun(id) { const p = this.P.get(id); this.P.delete(id); this.links.delete(id); this.streams.delete(id); if (this.own) { try { this.R.removeStream(this.own, { target: id }); } catch { /* they had gone */ } } if (p) this.fire([], [p]); }
  /** your voice goes out as sound, not as data, and only to those you let in */
  voice(s) { const T = [...this.links.keys()]; if (this.own && this.own !== s) { try { this.R.removeStream(this.own); } catch { /* they had gone */ } } this.own = s; if (s && T.length) this.R.addStream(s, { target: T }).catch(() => {}); }
  heard(id) { return this.links.has(id) ? this.streams.get(id) || null : null; }
  async leave() { this.L = []; this.links.clear(); this.streams.clear(); await this.R.leave(); }
}

/** can this browser do it at all? */
export function open() {
  if (typeof RTCPeerConnection === 'undefined' || !globalThis.crypto?.subtle) return null;
  return {
    /** who: how you prove who you are. gate: who may come in */
    async join(name, { who, gate } = {}) {
      let full = false; const R = joinRoom({ appId: APP, identity: who ? () => who.identity() : 'none', maxUsers: MOST, relayConfig: post ? { urls: [post], warnOnRelayFailure: false } : { redundancy: 7, warnOnRelayFailure: false } }, name); R.onError((e) => { if (e?.code === 'room-full') full = true; else console.warn('link', e?.code || e); });
      const { peerId } = await R.getSelf(), room = new Room(R, peerId, gate); room.isFull = () => full; return room;
    },
  };
}

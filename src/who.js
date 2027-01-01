// Who is who when you play together. Every player has a key pair of their own, made on their own machine, and proves it with every connection.
// One key is the owner's. What the owner hands out, a tag or a ban, is a slip signed with that key: anybody can carry it round and show it, nobody can write one.
import { TAGS } from './tags.js';
const OWNER = { x: 'GorivX7D_m9ABMLtzF81HhHV-WJq6APtx95wzijw6dc', y: 'IMlGcliBpIWkmE67An0tiMPQYik2lgLm87RkM5veaIk', id: 'rig1rcF6bFFeNivk4SD7ov' }; // the half of the owner's key that only checks. The half that signs is not in the game
const LIST = 'shoreline-slips', ALGO = { name: 'ECDSA', namedCurve: 'P-256' }, HASH = { name: 'ECDSA', hash: 'SHA-256' }, utf = new TextEncoder(), MOST = 400;
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), un64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const ABC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', isId = (s) => typeof s === 'string' && /^[0-9A-Za-z]{22}$/.test(s);
/** the name a key goes by, worked out the same way as in vendor/link.js */
async function idOf(x, y) { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', utf.encode(`trystero:uid:v1:${x}.${y}`))); let n = 0n, s = ''; for (const b of h) n = (n << 8n) | BigInt(b); n %= 62n ** 22n; for (let i = 0; i < 22; i++) { s = ABC[Number(n % 62n)] + s; n /= 62n; } return s; }
/** a drawer in the browser that can hold a key without ever showing it again */
const drawer = (mode, f) => new Promise((yes, no) => { const q = indexedDB.open('shoreline-keys', 1); q.onupgradeneeded = () => q.result.createObjectStore('k'); q.onerror = () => no(q.error); q.onsuccess = () => { const db = q.result, t = db.transaction('k', mode), r = f(t.objectStore('k')); t.oncomplete = () => { db.close(); yes(r?.result); }; t.onerror = t.onabort = () => { db.close(); no(t.error); }; }; });
const text = (e) => utf.encode(`shoreline.slip.1|${e.u}|${e.k}|${e.b}|${e.t}|${e.n}`);

export class Who {
  constructor() { this.slips = new Map(); this.mine = null; this.boss = null; this.L = []; this.ready = this.wake().catch((e) => console.warn('who', e)); }
  get owner() { return !!this.boss; }
  /** the name others can be sure of */
  get id() { return (this.boss || this.mine)?.userId || ''; }
  onChange(f) { this.L.push(f); } tell(ids) { for (const f of this.L) f(ids); }
  async wake() {
    if (!globalThis.crypto?.subtle) return; let me = null, boss = null; try { [me, boss] = [await drawer('readonly', (s) => s.get('me')), await drawer('readonly', (s) => s.get('owner'))]; } catch { /* no drawer here: a name for today */ }
    if (!me?.key) me = await this.spare();
    if (!me) { const p = await crypto.subtle.generateKey(ALGO, false, ['sign', 'verify']), j = await crypto.subtle.exportKey('jwk', p.publicKey); me = { key: p.privateKey, x: j.x, y: j.y, id: await idOf(j.x, j.y) }; try { await drawer('readwrite', (s) => s.put(me, 'me')); } catch { me = (await this.spare(true)) || me; } }
    this.mine = this.card(me); if (boss?.key && boss.id === OWNER.id) this.boss = this.card(boss); this.check = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: OWNER.x, y: OWNER.y, ext: true }, ALGO, false, ['verify']);
    let L = []; try { L = JSON.parse(localStorage.getItem(LIST)) || []; } catch { /* none yet */ } await this.learn(L, true);
  }
  /** browsers without such a drawer keep the player's key as plain text instead, or the tag would be gone tomorrow */
  async spare(make) { try { let j = JSON.parse(localStorage.getItem('shoreline-key') || 'null'); if (!j && make) { const p = await crypto.subtle.generateKey(ALGO, true, ['sign', 'verify']); j = await crypto.subtle.exportKey('jwk', p.privateKey); localStorage.setItem('shoreline-key', JSON.stringify(j)); } return j ? { key: await crypto.subtle.importKey('jwk', j, ALGO, false, ['sign']), x: j.x, y: j.y, id: await idOf(j.x, j.y) } : null; } catch { return null; } }
  card(k) { return { userId: k.id, signPubJwk: { kty: 'EC', crv: 'P-256', x: k.x, y: k.y }, sign: async (b) => new Uint8Array(await crypto.subtle.sign(HASH, k.key, b)) }; }
  /** what the connection shows the others */
  async identity() { await this.ready; return this.boss || this.mine; }
  // ---- the owner's own code ----
  async unlock(code) {
    await this.ready; if (!this.check) return null; const s = String(code).toUpperCase().replace(/[^0-9A-Z]/g, ''); if (s.length !== 20) return false;
    try {
      const k = await crypto.subtle.importKey('raw', utf.encode(s), 'PBKDF2', false, ['deriveBits']), d = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: utf.encode('shoreline.owner.1'), iterations: 300000 }, k, 256), key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: OWNER.x, y: OWNER.y, d: b64(d) }, ALGO, false, ['sign']);
      const t = crypto.getRandomValues(new Uint8Array(32)); if (!(await crypto.subtle.verify(HASH, this.check, await crypto.subtle.sign(HASH, key, t), t))) return false; const o = { key, x: OWNER.x, y: OWNER.y, id: OWNER.id }; this.boss = this.card(o); this.kept = true; try { await drawer('readwrite', (q) => q.put(o, 'owner')); } catch { this.kept = false; } this.tell([OWNER.id]); return true;
    } catch { return false; }
  }
  async lock() { this.boss = null; try { await drawer('readwrite', (s) => s.delete('owner')); } catch { /* it was never kept */ } this.tell([OWNER.id]); }
  // ---- slips ----
  slip(u) { return this.slips.get(u) || null; }
  tag(u) { if (u === OWNER.id) return 'owner'; const s = this.slips.get(u); return s && !s.b && s.k !== 'owner' && Object.hasOwn(TAGS, s.k) ? s.k : null; }
  banned(u) { return u !== OWNER.id && !!this.slips.get(u)?.b; }
  /** write one: only the owner can. tag '' takes it away */
  async write(u, { tag = '', ban = 0, name = '' }) { if (!this.boss || !isId(u) || u === OWNER.id || (tag && (!TAGS[tag] || tag === 'owner'))) return null; const e = { u, k: ban ? '' : tag, b: ban ? 1 : 0, t: Math.max(Date.now(), (this.slips.get(u)?.t || 0) + 1), n: String(name).slice(0, 16) }; e.s = b64(await this.boss.sign(text(e))); this.slips.set(u, e); this.keep(); this.tell([u]); return e; }
  /** slips somebody showed you: the newest true one for each player counts */
  async learn(L, quiet) {
    const got = []; if (!Array.isArray(L) || !this.check) return got; for (const q of L.slice(0, MOST)) {
      if (!q || typeof q !== 'object' || !isId(q.u) || typeof q.k !== 'string' || q.k.length > 12 || (q.b !== 0 && q.b !== 1) || !Number.isSafeInteger(q.t) || typeof q.n !== 'string' || q.n.length > 16 || typeof q.s !== 'string' || q.s.length > 100 || q.t <= (this.slips.get(q.u)?.t || 0) || q.t > Date.now() + 864e5 * 2) continue;
      const e = { u: q.u, k: q.k, b: q.b, t: q.t, n: q.n, s: q.s }; let ok = false; try { ok = await crypto.subtle.verify(HASH, this.check, un64(e.s), text(e)); } catch { /* not a signature */ } if (ok && e.t > (this.slips.get(e.u)?.t || 0)) { this.slips.set(e.u, e); got.push(e.u); } }
    if (got.length) { if (!quiet) this.keep(); this.tell(got); } return got;
  }
  /** everything to show somebody new: your own first, then the newest */
  show() { return [...this.slips.values()].sort((a, b) => (b.u === this.id) - (a.u === this.id) || b.t - a.t).slice(0, MOST); }
  keep() { try { localStorage.setItem(LIST, JSON.stringify(this.show())); } catch { /* full: they are told again next time */ } }
}

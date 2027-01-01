// The tags players can wear: what they say, how they look, and the little sign that is drawn beside a name.
import { type, drawIcon } from './icons.js';
export const TAGS = {
  owner: { t: 'OWNER', n: 'Owner', icon: 'crown', a: '#ffe08a', b: '#ff9a3c', ink: '#2b1400', d: 'Made the game, and runs it' },
  mod: { t: 'MOD', n: 'Mod', icon: 'shield', a: '#7df0c4', b: '#1fa97c', ink: '#02241a', d: 'Can mute people and take them out of a game' },
  og: { t: 'OG', n: 'OG', icon: 'star', a: '#ff9d7a', b: '#e2374f', ink: '#fff', d: 'Here from the very start' },
  vip: { t: 'VIP', n: 'VIP', icon: 'gem', a: '#d9b3ff', b: '#8f4de8', ink: '#fff', d: 'A very important survivor' },
  builder: { t: 'BUILDER', n: 'Builder', icon: 'home', a: '#ffcf70', b: '#c98a1b', ink: '#2b1a00', d: 'Builds the best bases' },
  hunter: { t: 'HUNTER', n: 'Hunter', icon: 'bow', a: '#c3e07a', b: '#6f9a25', ink: '#142000', d: 'Never goes hungry' },
  tester: { t: 'TESTER', n: 'Tester', icon: 'aim', a: '#8fd6ff', b: '#2c83d6', ink: '#fff', d: 'Finds what is broken' },
  friend: { t: 'FRIEND', n: 'Friend', icon: 'heart', a: '#ffb0cb', b: '#e0508a', ink: '#fff', d: 'A friend of the owner' },
};
export const GIVEN = Object.keys(TAGS).filter((k) => k !== 'owner');
const font = (h) => type(850, h * 0.56, 100);
export function tagWidth(c, k, h) { const T = TAGS[k]; if (!T) return 0; c.save(); c.font = font(h); const w = c.measureText(T.t).width; c.restore(); return Math.round(h * 1.36 + w); }
/** draws it with its left edge at x and its middle at y, h high, and says how wide it came out */
export function drawTag(c, k, x, y, h, edge) {
  const T = TAGS[k]; if (!T) return 0; const w = tagWidth(c, k, h); c.save(); const g = c.createLinearGradient(0, y - h / 2, 0, y + h / 2); g.addColorStop(0, T.a); g.addColorStop(1, T.b); if (edge) { c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = edge; c.beginPath(); c.roundRect(x, y - h / 2, w, h, h * 0.28); c.stroke(); } c.fillStyle = g; c.beginPath(); c.roundRect(x, y - h / 2, w, h, h * 0.28); c.fill();
  drawIcon(c, T.icon, x + h * 0.56, y, h * 0.62, T.ink); c.font = font(h); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = T.ink; c.fillText(T.t, x + h * 1.0, y + h * 0.2); c.restore(); return w;
}

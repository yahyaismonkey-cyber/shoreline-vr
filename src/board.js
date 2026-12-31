// The controls board that hangs in the air when you enter VR: both controllers, and what every part of them does.
import { type, sunset } from './icons.js';
export const BOARD = [1600, 1530];
// part: what it does, how. Places on the controller are in millimetres from the middle of its face, for the left one
const PART = { trigger: [11, 27], stick: [-9, 9], y: [13, 1], x: [3, -9], grip: [22, -34] };
const LEFT = [['trigger', 'Pick up, reload', 'Hold it to reload in one go'], ['stick', 'Walk', 'Click the stick to run'], ['y', 'Eat, drink, bandage', 'Whatever you need most'], ['x', 'Pack, map, crafting', ''], ['grip', 'Grab and hold', 'It steadies a gun too']];
const RIGHT = [['trigger', 'Use, shoot, pick up', 'Or swing your arm'], ['stick', 'Turn', 'Push it sideways'], ['y', 'Jump', 'Hold it in the air to glide'], ['x', 'Next tool', ''], ['grip', 'All your tools', 'Hold, then pick with the stick']];
export function drawBoard(c) {
  const [W, H] = BOARD, K = 4.7, HANDS = [['Your gear', 'Grip it: right hip, left hip, over your shoulder'], ['Arrows', 'Over your right shoulder, then to the string'], ['Load a gun', 'Left trigger, then your left hip, then the slide'], ['Make an axe', 'Stick and stone from your left hip. Bind them'], ['Light a fire', 'Strike two stones over it, or use a torch'], ['Cook', 'Meat on a stick, over the flames. Turn it'], ['Skin an animal', 'Draw a blade across it'], ['Grab and throw', 'Grip it, swing your arm, let go'], ['Climb', 'Grip rock, a trunk or a wall and pull'], ['Drink and eat', 'Water in your palm, or food, to your mouth'], ['Swim', 'Pull the water back with your hands'], ['Grenade', 'Left grip on your chest, then throw'], ['Call your horse', 'Left hand to your mouth, trigger'], ['Your health', 'Look at the leather cuff on your left arm']], CY = 380, soft = 'rgba(255,255,255,.74)', hot = '#ff9d5c'; c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(13,14,17,.93)'; c.beginPath(); c.roundRect(0, 0, W, H, 40); c.fill(); c.textBaseline = 'alphabetic'; c.lineCap = 'round'; c.lineJoin = 'round';
  const one = (side, cx, list, names) => {
    const X = (x) => cx - side * x * K, Y = (y) => CY - y * K; // side -1: left hand
    const blob = (pts) => { c.beginPath(); pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], a = X((p[0] + q[0]) / 2), b = Y((p[1] + q[1]) / 2); i ? c.quadraticCurveTo(X(p[0]), Y(p[1]), a, b) : c.moveTo(a, b); }); const p = pts[0], q = pts[1]; c.quadraticCurveTo(X(p[0]), Y(p[1]), X((p[0] + q[0]) / 2), Y((p[1] + q[1]) / 2)); };
    const shell = c.createLinearGradient(X(-26), 0, X(30), 0); shell.addColorStop(0, '#8f959e'); shell.addColorStop(0.28, '#eef0f3'); shell.addColorStop(0.62, '#d3d7dd'); shell.addColorStop(1, '#858b95');
    // the trigger, behind the face, then the handle with the grip button on its inner edge
    blob([[-6, 14], [-5, 27], [2, 35], [16, 35], [26, 28], [27, 14]]); const tg = c.createLinearGradient(0, Y(36), 0, Y(16)); tg.addColorStop(0, '#6b717b'); tg.addColorStop(1, '#24272d'); c.fillStyle = tg; c.fill();
    blob([[17, -20], [26, -21], [28, -34], [25, -48], [16, -50]]); c.fillStyle = '#4a4f58'; c.fill();
    blob([[-20, -6], [-17, -34], [-15, -62], [-13, -84], [-4, -92], [8, -91], [15, -82], [17, -58], [21, -32], [25, -6]]); c.fillStyle = shell; c.fill();
    c.save(); c.clip(); const low = c.createLinearGradient(0, Y(-40), 0, Y(-94)); low.addColorStop(0, 'rgba(20,22,27,0)'); low.addColorStop(1, 'rgba(20,22,27,.55)'); c.fillStyle = low; c.fillRect(X(0) - 200, Y(-40), 400, 300); c.restore();
    c.beginPath(); c.ellipse(X(3), Y(0), 27 * K, 24.5 * K, 0, 0, 7); c.fillStyle = shell; c.fill(); c.beginPath(); c.ellipse(X(3), Y(0), 23.6 * K, 21 * K, 0, 0, 7); const face = c.createLinearGradient(0, Y(21), 0, Y(-21)); face.addColorStop(0, '#34383f'); face.addColorStop(1, '#17191d'); c.fillStyle = face; c.fill();
    // the stick
    const [sx, sy] = PART.stick; c.beginPath(); c.arc(X(sx), Y(sy), 10.4 * K, 0, 7); c.fillStyle = '#0c0d10'; c.fill(); const cap = c.createRadialGradient(X(sx) - 8, Y(sy) - 12, 4, X(sx), Y(sy), 8.6 * K); cap.addColorStop(0, '#6d737d'); cap.addColorStop(1, '#2a2d33'); c.beginPath(); c.arc(X(sx), Y(sy), 8.4 * K, 0, 7); c.fillStyle = cap; c.fill(); c.lineWidth = 5; c.strokeStyle = hot; c.stroke();
    c.fillStyle = hot; for (let k = 0; k < 4; k++) { if (side > 0 && !(k & 1)) continue; const a = k * Math.PI / 2 - Math.PI / 2, r = 5.4 * K, px = X(sx) + Math.cos(a) * r, py = Y(sy) + Math.sin(a) * r; c.beginPath(); c.moveTo(px + Math.cos(a) * 7, py + Math.sin(a) * 7); c.lineTo(px + Math.cos(a + 2.2) * 8, py + Math.sin(a + 2.2) * 8); c.lineTo(px + Math.cos(a - 2.2) * 8, py + Math.sin(a - 2.2) * 8); c.fill(); }
    for (const [k, t] of [['y', names[0]], ['x', names[1]]]) { const [x, y] = PART[k]; c.beginPath(); c.arc(X(x), Y(y), 5.2 * K, 0, 7); c.fillStyle = '#3f444d'; c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.3)'; c.stroke(); c.font = type(800, 28); c.textAlign = 'center'; c.fillStyle = '#fff'; c.fillText(t, X(x), Y(y) + 10); }
    // names, each joined to its part
    list.forEach(([k, a, b], i) => {
      const y = 226 + i * 113, tx = side < 0 ? 64 : W - 64, first = k === 'stick', [px, py] = PART[k]; c.textAlign = side < 0 ? 'left' : 'right'; c.font = type(780, 40); const w = c.measureText(a).width; c.fillStyle = first ? hot : '#fff'; c.fillText(a, tx, y + (b ? 0 : 14)); if (b) { c.font = type(500, 31); c.fillStyle = soft; c.fillText(b, tx, y + 42); }
      const x0 = tx - side * (w + 18), ly = y - 13 + (b ? 0 : 14), bend = cx + side * 152, r = first ? 8.4 * K + 3 : k === 'x' || k === 'y' ? 5.2 * K + 2 : 0, dx = bend - X(px), dy = ly - Y(py), l = Math.hypot(dx, dy), ex = X(px) + dx / l * r, ey = Y(py) + dy / l * r, line = (lw, col) => { c.lineWidth = lw; c.strokeStyle = col; c.beginPath(); c.moveTo(x0, ly); c.lineTo(bend, ly); c.lineTo(ex, ey); c.stroke(); };
      line(first ? 11 : 9, 'rgba(18,20,24,.62)'); line(first ? 5 : 3, first ? hot : '#dfe2e6'); if (!r) { c.beginPath(); c.arc(ex, ey, 10, 0, 7); c.fillStyle = 'rgba(18,20,24,.62)'; c.fill(); c.beginPath(); c.arc(ex, ey, 7, 0, 7); c.fillStyle = '#fff'; c.fill(); }
    });
  };
  one(-1, 646, LEFT, ['Y', 'X']); one(1, 954, RIGHT, ['B', 'A']);
  c.textAlign = 'left'; c.fillStyle = '#fff'; c.font = type(860, 58, 118); c.fillText('Controls', 64, 104); const g = sunset(c, 64, 122, 200, 126); c.fillStyle = g; c.beginPath(); c.roundRect(64, 126, 120, 7, 4); c.fill();
  c.textAlign = 'right'; c.font = type(560, 31); c.fillStyle = soft; c.fillText('Pull a trigger to put this away', W - 64, 100); c.textAlign = 'center'; c.font = type(500, 31); 
  c.fillStyle = 'rgba(255,255,255,.07)'; c.beginPath(); c.roundRect(40, 838, W - 80, H - 880, 28); c.fill(); c.textAlign = 'left'; HANDS.forEach(([a, t], i) => { const x = 84 + (i % 2) * 750, y = 898 + (i >> 1) * 88; c.font = type(780, 36); c.fillStyle = '#fff'; c.fillText(a, x, y); c.font = type(500, 29); c.fillStyle = soft; c.fillText(t, x, y + 35, 690); });
}

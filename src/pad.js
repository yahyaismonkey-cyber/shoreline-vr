// Controllers differ by maker: most have a stick and two buttons, some a stick, one button and a touchpad, some only a touchpad.
// pad(source) answers the same way for all of them. axes 2, 3: the stick. buttons 0 trigger, 1 grip, 3 run, 4 the lower button, 5 the upper one.
const OFF = { pressed: false, touched: false, value: 0 }, ON = { pressed: true, touched: true, value: 1 }, made = new WeakMap();
export function pad(src) {
  const g = src?.gamepad; if (!g) return null; const B = g.buttons, A = g.axes; if (B[4] && B[5] && A.length >= 4) return g;
  let o = made.get(src); if (!o) made.set(src, (o = { axes: [0, 0, 0, 0], buttons: [] }));
  const x = A[0] || 0, y = A[1] || 0, on = !!B[2]?.pressed, side = Math.abs(x) > Math.abs(y), b = (v) => (v ? ON : OFF); let run = B[3], low = B[4], up = B[5];
  if (A.length >= 4) { o.axes[2] = A[2]; o.axes[3] = A[3]; up ||= b(on && (low || y <= 0)); low ||= b(on && y > 0); } // a stick, and a pad that stands in for the missing buttons
  else if (src.handedness === 'left') { o.axes[2] = x; o.axes[3] = y; run = b(on && !side && y < 0); low = b(on && !side && y > 0); up = b(on && side); } // slide to walk, press the top to run
  else { const free = B[1]?.pressed || (on && side); o.axes[2] = free ? x : 0; o.axes[3] = free ? y : 0; run = OFF; low = b(on && !side && y > 0); up = b(on && !side && y < 0); } // press the sides to turn
  o.buttons[0] = B[0] || OFF; o.buttons[1] = B[1] || OFF; o.buttons[2] = B[2] || OFF; o.buttons[3] = run || OFF; o.buttons[4] = low; o.buttons[5] = up; return o;
}

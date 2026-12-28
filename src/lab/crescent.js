// The strength control: a curved band that hugs the chosen magnet and turns to the
// side where it hides the least. Geometry only; no DOM. Lengths are in layer units
// and angles in screen degrees (0 right, 90 down).
const RAD = Math.PI / 180;
export const REACH = 66; // The − and + sit this far to either side of the middle.
const EDGE = 8;

export const wrap = (a) => ((a % 360) + 540) % 360 - 180;
export const around = ({ x, y }, r, deg) => [x + r * Math.cos(deg * RAD), y + r * Math.sin(deg * RAD)];

// `unit` grows the parts on small and touch screens. `box` is the magnet on screen.
export function bandSize(box, unit, touch) {
  const band = 36 * unit, button = (touch ? 40 : 36) * unit, knob = { w: 74 * unit, h: (touch ? 38 : 32) * unit };
  const half = (box.right - box.left) / 2, radius = Math.max((touch ? 84 : 104) * unit, Math.min(half + knob.w / 2 + 4, 220));
  return {
    band, button, knob, radius,
    travel: REACH - ((button * 0.9 + knob.h) / 2 + 2 * unit) / radius / RAD, // The knob's way from 0 to 2 T.
    copy: { angle: 26, radius: radius + knob.w / 2 + button / 2 + 10 * unit }, // Beside the band, clear of the knob.
  };
}

// A phone has no room round a magnet for finger-sized buttons. There the band stands
// at the left edge of the screen, between `top` and `bottom`, and the table is drawn
// to the right of it. Returns its centre.
export const dockedAt = (size, top, bottom, edge = 0) => ({ x: edge + 8 + size.radius + size.knob.w / 2, y: (top + bottom) / 2 });
export const dockedWidth = (size) => 8 + size.knob.w / 2 + size.radius * (1 - Math.cos(REACH * RAD)) + size.button / 2;

// Where round a magnet one button of radius `r` hides the least: an angle, its
// preference given by the order of `angles`.
export function freeAngle({ at, radius, r, layer, boxes, angles = [0, -45, 45, -90, 90, -135, 135, 180] }) {
  let best = null;
  for (const angle of angles) {
    const [x, y] = around(at, radius, angle), m = r + EDGE;
    let cost = 100 * (Math.max(0, m - x) + Math.max(0, x + m - layer.w) + Math.max(0, m - y) + Math.max(0, y + m - layer.h));
    for (const b of boxes) cost += depth([x, y, r], b);
    if (!best || cost < best.cost) best = { angle, cost };
  }
  return best.angle;
}

// + is at the right end, or at the top end when the band stands upright. The sign
// says which way round the band the field grows.
export function plusSign(side) {
  const a = side - REACH, b = side + REACH, flat = Math.abs(Math.sin(side * RAD)) > 0.6;
  const first = flat ? Math.cos(a * RAD) > Math.cos(b * RAD) : Math.sin(a * RAD) < Math.sin(b * RAD);
  return first ? -1 : 1;
}

export const knobAngle = (side, size, B, max) => side + plusSign(side) * size.travel * B / max;
export function fieldAt(side, size, deg, max) {
  const v = plusSign(side) * wrap(deg - side) / size.travel * max;
  return Math.max(-max, Math.min(max, Math.round(v * 100) / 100));
}

// The circles that the control covers, as [x, y, radius].
export function footprint(at, size, side, { turn = false, copy = false } = {}) {
  const out = [];
  for (let i = -6; i <= 6; i++) {
    const [x, y] = around(at, size.radius, side + REACH * i / 6), wide = (size.knob.w - size.knob.h) / 2;
    out.push([x, y, size.band / 2 + 4]);
    if (Math.abs(i) < 5) out.push([x - wide, y, size.knob.h / 2 + 2], [x + wide, y, size.knob.h / 2 + 2]); // The knob, wherever it slides.
  }
  if (turn) out.push([...around(at, size.radius, side + 180), size.button / 2 + 3]);
  if (copy) out.push([...around(at, size.copy.radius, side - plusSign(side) * size.copy.angle), size.button / 2 + 3]);
  return out;
}
export const depth = ([x, y, r], b) => Math.max(0, r - Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h)));

// The band stays on the left of the magnet, so that it is always where the player
// expects it and clear of the target, which lies ahead. Only where a panel or the
// edge of the screen is in the way does it change to the right, or move in. It also
// changes to free a box in `spots`: the target, or a stand for the next magnet.
export function chooseSide({ at, size, layer, panels, spots = [], parts }) {
  const score = (spot, side) => {
    let hard = 0, soft = 0;
    for (const c of footprint(spot, size, side, parts)) {
      const [x, y, r] = c, m = r + EDGE;
      hard += Math.max(0, m - x) + Math.max(0, x + m - layer.w) + Math.max(0, m - y) + Math.max(0, y + m - layer.h);
      for (const b of panels) hard += depth(c, b);
      for (const b of spots) soft += depth(c, b);
    }
    return { at: spot, side, hard, cost: hard * 1000 + soft };
  };
  let best = null;
  const attempt = (spot) => {
    for (const side of [180, 0]) {
      const s = score(spot, side);
      if (!best || s.cost < best.cost) best = s;
    }
  };
  attempt(at);
  for (let far = 25; best.hard > 0 && far <= Math.hypot(layer.w, layer.h); far += 25) {
    for (let a = 0; a < 360; a += 30) {
      const [x, y] = around(at, far, a);
      if (x > 0 && y > 0 && x < layer.w && y < layer.h) attempt({ x, y });
    }
  }
  return best;
}

// The solid parts on the table, seen from above. A beam or light that meets one
// stops there, and two of them cannot stand in the same place.
import { insideBox, toLocal } from '../physics.js';

export const YOKE = 0.18;          // Thickness of the iron plate behind the gap.
export const YOKE_CLEARANCE = 0.02; // From the poles to that plate.
export const YOKE_TRIM = 0.12;      // How much shorter than the magnet it is.
const GUN = { length: 1.15, width: 0.55 };
const SIGN = { length: 0.3, width: 0.98 };

// A box moved sideways, `left` metres to the left of its own axis.
const beside = ({ x, z, angle }, left, length, width) => ({
  x: x - Math.sin(angle) * left, z: z - Math.cos(angle) * left, angle, length, width,
});

// Which side the yoke is on: 1 for the right (B > 0), -1 for the left. At B = 0
// the magnet stays the way it was last turned.
export const sideOf = ({ B, side }) => Math.sign(B) || side || 1;

export function yokeBox(m) {
  return beside(m, -sideOf(m) * (m.width / 2 + YOKE_CLEARANCE + YOKE / 2), m.length - YOKE_TRIM, YOKE);
}

export const hitsYoke = (yokes, x, z) => yokes.some((box) => insideBox(box, x, z));

// The room a magnet takes on the table, whichever way up it is.
const footprint = (m) => ({ ...m, width: m.width + 2 * YOKE + 0.04 });

// Two turned boxes are apart when the shadow of one misses the other on some axis.
export function boxesOverlap(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const axes = [a, b].flatMap(({ angle }) => [[Math.cos(angle), -Math.sin(angle)], [-Math.sin(angle), -Math.cos(angle)]]);
  const reach = (box, [ax, az]) => {
    const c = Math.cos(box.angle), s = Math.sin(box.angle);
    return Math.abs(ax * c - az * s) * box.length / 2 + Math.abs(-ax * s - az * c) * box.width / 2;
  };
  return axes.every((axis) => Math.abs(dx * axis[0] + dz * axis[1]) < reach(a, axis) + reach(b, axis) - 1e-6);
}

// Is this place for a magnet already taken by a wall, the gun, the target or another magnet?
export function placeTaken(level, m, others) {
  const { start, target, obstacles } = level, own = footprint(m);
  const fixed = [...obstacles];
  // Level 4 is shot from outside the ring; its magnets only go on their own stands.
  if (level.goalType !== 'ring') {
    fixed.push({ x: start.x - Math.cos(start.heading) * GUN.length / 2, z: start.z + Math.sin(start.heading) * GUN.length / 2, angle: start.heading, ...GUN });
  }
  if (target) fixed.push({ x: target.x, z: target.z, angle: target.heading ?? 0, ...SIGN });
  return [...fixed, ...others.map(footprint)].some((box) => boxesOverlap(own, box));
}

// How far a straight ray gets before it meets one of the boxes.
export function rayLength(x, z, ux, uz, boxes) {
  let nearest = Infinity;
  for (const box of boxes) {
    const [u, w] = toLocal(box, x, z), [u1, w1] = toLocal(box, x + ux, z + uz);
    let from = 0, to = Infinity;
    for (const [at, step, half] of [[u, u1 - u, box.length / 2], [w, w1 - w, box.width / 2]]) {
      if (Math.abs(step) < 1e-9) { if (Math.abs(at) > half) to = -1; continue; }
      const a = (-half - at) / step, b = (half - at) / step;
      from = Math.max(from, Math.min(a, b));
      to = Math.min(to, Math.max(a, b));
    }
    if (from <= to) nearest = Math.min(nearest, from);
  }
  return nearest;
}

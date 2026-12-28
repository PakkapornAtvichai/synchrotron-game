export const ATTEMPTS_KEY = 'beamline.m1.attempts.v1';

export function readAttempts(storage, levels) {
  try {
    const saved = JSON.parse(storage.getItem(ATTEMPTS_KEY));
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return new Set();
    return new Set(levels.filter(({ id }) => saved[id] === true).map(({ id }) => id));
  } catch {
    return new Set();
  }
}

export function recordAttempt(storage, levels, attempts, id) {
  for (const previous of readAttempts(storage, levels)) attempts.add(previous);
  attempts.add(id);
  try {
    storage.setItem(ATTEMPTS_KEY, JSON.stringify(Object.fromEntries([...attempts].map(id => [id, true]))));
  } catch { /* retain session attempts */ }
}

export function equipmentAvailability({ capacity, inventory, placing, active, freeSlot = true }) {
  if (placing) return 'cancel';
  if (capacity <= 0) return 'unavailable';
  if (inventory <= 0) return 'out-of-stock';
  if (active) return 'running';
  if (!freeSlot) return 'no-slot';
  return 'available';
}

export function equipmentPosition(anchor, size, viewport, pointer = false) {
  const inset = 8;
  const clamp = (value, max) => Math.max(inset, Math.min(value, max));
  const above = anchor.top - size.height - inset;
  const below = anchor.bottom + inset;
  const y = pointer && below + size.height + inset <= viewport.height ? below : above;
  return {
    left: clamp(anchor.left, viewport.width - size.width - inset),
    top: clamp(y, viewport.height - size.height - inset),
  };
}

export function pinchGeometry(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
}

// The finger pair is kept in pointer-down order for the whole gesture.
// Screen-space angles increase clockwise (screen y increases downwards).
export function twoFingerGeometry(a, b) {
  return { ...pinchGeometry(a,b), angle: Math.atan2(b.y-a.y,b.x-a.x) };
}
export function twoFingerDelta(previous, next) {
  // Nearly coincident contacts have no reliable angle; rebase without a jump.
  if (previous.distance < 12 || next.distance < 12) return null;
  const angle = next.angle - previous.angle;
  return { rotation: Math.atan2(Math.sin(angle),Math.cos(angle)),
    zoom: next.distance/previous.distance,
    dx: next.x-previous.x, dy: next.y-previous.y };
}

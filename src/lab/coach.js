// The teaching of levels 1-4: what the player should do next. No DOM. The step follows
// from what is on the table, so undo, restart or another order never leaves it stuck.
// Every level is taught with one rule: make the dashed line green, then fire.

// Level 2 is taught with its first magnet already set; the player adds the second one.
export const STARTERS = { 2: [{ x: -5, z: 0, B: 1.2 }] };
export const SPOT = { x: -1.5, z: -1.75 };

const step = (id, at, more = {}) => ({ id, at, ...more });

/**
 * `preview` is the shot as it would fly now (the dashed line). `at` names what to touch:
 * fire, band, tray, slot or magnet. `dir` is the way the bar has to go, `spot` where a
 * magnet should go, drawn as a frame on the table, and `mag` the magnet that is meant.
 */
export function coachStep(session, preview) {
  const { level, mags, shots, stage, phase } = session;
  if (phase !== 'ready' && phase !== 'miss') return null;
  if (level.id === 1 && !shots.length) return step('look', 'fire');
  if (level.id === 3 && !stage) return step('ready', 'fire');
  if (level.id === 4 && session.left) return step('stands', 'slot');
  if (preview?.kind === 'win') return step('go', 'fire');
  if (level.id === 2) {
    const own = mags.filter((m) => !m.given);
    if (!own.length) return step('place', 'tray', { spot: SPOT });
    if (own.length > 1) return null; // Left the lesson behind: the table is theirs.
    const [m] = own;
    if (Math.hypot(m.x - SPOT.x, m.z - SPOT.z) > 0.1) return step('onto', 'magnet', { spot: SPOT, mag: m.id });
    if (session.selected !== m.id) return step('pick', 'magnet', { mag: m.id });
  }
  // Compared with the reference solution; in level 4 with the middle of the widest green
  // range (1.542 to 1.572 T), as the reference sits in one only 0.003 T wide.
  const target = level.id === 2 ? -mags[0].B : level.id === 4 ? 1.557 : level.solution[stage].magnets[0].B;
  const now = level.id === 2 ? session.magnet.B : mags.reduce((sum, m) => sum + m.B, 0) / mags.length;
  const dir = now > target ? -1 : 1, started = now !== (stage ? level.solution[0].magnets[0].B : 0);
  const id = { 1: 'aim', 2: 'back', 3: 'raise', 4: 'together' }[level.id], over = started && (level.id === 2 ? dir > 0 : dir < 0);
  return step(over ? 'over' : id, 'band', { dir });
}

// Which controls the player has met. A level brings in only what it needs, so there is
// little to press by mistake and nothing to dim.
export const TOOLS_FROM = { undo: 2, reset: 2, line: 3, gev: 3, book: 3, speed: 4, view: 4, phys: 4, turn: 3 };
export function toolsFor(levelId, progress) {
  const done = [1, 2, 3, 4].filter((id) => progress.stars[id] || progress.coached[id]);
  const reached = Math.max(levelId, ...done.map((id) => id + 1));
  return Object.keys(TOOLS_FROM).filter((name) => TOOLS_FROM[name] <= reached);
}

// Settings that pass, for a player who asks for the answer. They leave stars to win.
export const ANSWERS = {
  1: [{ B: 0.95 }],
  2: [{ x: -5, z: 0, angle: 0, B: 1.2 }, { x: SPOT.x, z: SPOT.z, angle: 0, B: -1.1 }],
  3: [{ B: 1.6 }, { B: 1.6 }],
  4: Array(8).fill({ B: 1.55 }),
};

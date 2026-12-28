import { wrapAngle } from './physics.js';

export const BEST_STARS_KEY = 'beamline.m1.bestStars.v1';
const LEVEL_IDS = [1, 2, 3, 4];
const targetTiers = { 2: [20, 3], 3: [5, 1.5] };
const tiers = {
  1: { 2: [25], 3: [10] },
  2: targetTiers,
  3: targetTiers,
  4: { 2: [10, 1], 3: [5, 0.5] },
};

export function precisionTier(levelId, stars) {
  if (!LEVEL_IDS.includes(levelId) || (stars !== 2 && stars !== 3)) return null;
  const [cm, degrees = null] = tiers[levelId][stars];
  return { cm, degrees };
}

// Distance reference radii, not acceptance geometry or a new scoring rule.
export function precisionRingRadii(level) {
  return [level.goalType==='ring'?level.ringTol.posTol:level.target.r,
    precisionTier(level.id,2).cm/100,precisionTier(level.id,3).cm/100];
}

const validMetric = value => Number.isFinite(value) && value >= 0;
const validStars = value => Number.isInteger(value) && value >= 1 && value <= 3;

export function starsForMetrics(levelId, cm, degrees = null) {
  const goal = precisionTier(levelId, 3);
  if (!goal || !validMetric(cm) || (goal.degrees !== null && !validMetric(degrees))) return null;
  for (const stars of [3, 2]) {
    const limit = precisionTier(levelId, stars);
    if (cm <= limit.cm && (limit.degrees === null || degrees <= limit.degrees)) return stars;
  }
  return 1;
}

// Call at the live win, while the accepted position/velocity and first return are current.
export function capturePrecisionScore(level, stage, sim, closure) {
  const levelId = level?.id;
  if (!LEVEL_IDS.includes(levelId) || stage !== level.stages?.length - 1 || stage < 0 ||
      sim?.status !== 'win') return null;

  let cm, degrees = null;
  const goal = sim.cfg?.goal;
  if (levelId === 4) {
    if (goal?.type !== 'ring' || sim.laps !== 1 || !sim.closure || !closure ||
        !validMetric(sim.closure.lateral) || !validMetric(sim.closure.angle) ||
        closure.cm !== sim.closure.lateral * 100 ||
        closure.degrees !== sim.closure.angle * 180 / Math.PI) return null;
    ({ cm, degrees } = closure);
  } else {
    if (goal?.type !== 'target') return null;
    const x = sim.x?.[0], z = sim.x?.[2], vx = sim.v?.[0], vz = sim.v?.[2];
    if (![x, z, vx, vz, goal.x, goal.z].every(Number.isFinite)) return null;
    const speed = Math.hypot(vx, vz);
    if (!Number.isFinite(speed) || speed === 0) return null;
    cm = Math.abs((x - goal.x) * vz - (z - goal.z) * vx) / speed * 100;
    if (levelId !== 1) {
      const heading = sim.heading;
      if (![heading, goal.heading].every(Number.isFinite)) return null;
      degrees = Math.abs(wrapAngle(heading - goal.heading)) * 180 / Math.PI;
    }
  }

  const stars = starsForMetrics(levelId, cm, degrees);
  return stars === null ? null : Object.freeze({ levelId, stars, cm, degrees });
}

export function normalizeBestStars(value) {
  const best = {};
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return best;
  for (const id of LEVEL_IDS) {
    if (Object.hasOwn(value, id) && validStars(value[id])) best[id] = value[id];
  }
  return best;
}

export function parseBestStars(raw) {
  try { return normalizeBestStars(JSON.parse(raw)); } catch { return {}; }
}

export function updateBestStars(previous, score) {
  const best = normalizeBestStars(previous);
  const { levelId, stars } = score ?? {};
  const newBest = LEVEL_IDS.includes(levelId) && validStars(stars) && stars > (best[levelId] ?? 0);
  if (newBest) best[levelId] = stars;
  return { best, newBest };
}

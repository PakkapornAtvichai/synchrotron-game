// Fly one shot through the real physics core and describe what happened.
// The path is only ever known after the player fires; nothing here previews it.
import { createExperimentSimulation } from '../experiment-simulation.js';
import { simConfig } from '../levels.js';
import { wrapAngle } from '../physics.js';
import { capturePrecisionScore } from '../precision-score.js';
import { hitsYoke, sideOf, yokeBox } from './solids.js';

const DS = 0.002;           // The step size of the original game.
const SAMPLE_EVERY = 10;    // One stored point every 2 cm.
const deg = (radians) => radians * 180 / Math.PI;

export function flyShot(level, stage, magnets) {
  const snapshot = magnets.map((m) => ({ x: m.x, z: m.z, angle: m.angle, length: m.length, width: m.width, B: m.B, side: sideOf(m) }));
  const yokes = snapshot.map(yokeBox);
  const cfg = simConfig(level, stage, snapshot);
  const sim = createExperimentSimulation(cfg, DS);
  const ring = level.goalType === 'ring';
  const pts = [sim.x[0], sim.x[2]];
  const field = [0];
  const limit = cfg.maxPath / DS + 2;
  let heading = sim.heading, turned = 0;
  let best = Infinity, near = [sim.x[0], sim.x[2]], side = 0, blocked = false;

  for (let i = 1; i <= limit; i++) {
    const status = sim.step();
    turned += wrapAngle(sim.heading - heading);
    heading = sim.heading;
    const [x, , z] = sim.x;
    if (!ring) {
      const dx = cfg.goal.x - x, dz = cfg.goal.z - z, d = Math.hypot(dx, dz);
      if (d < best) {
        best = d;
        near = [x, z];
        // Positive when the target lies to the left of the direction of flight.
        side = Math.sign(-Math.sin(heading) * dx - Math.cos(heading) * dz);
      }
    }
    if (i % SAMPLE_EVERY === 0) { pts.push(x, z); field.push(sim.B[1]); }
    // The yoke is solid iron: whatever comes after it no longer counts.
    blocked = hitsYoke(yokes, x, z);
    if (blocked || status !== 'running' || (ring && sim.laps >= 1)) break;
  }
  const end = [sim.x[0], sim.x[2]];
  pts.push(...end);
  field.push(sim.B[1]);
  const kind = blocked ? 'yoke' : kindOf(sim, cfg, ring);

  const shot = { stage, magnets: snapshot, pts, field, end, turned: deg(turned), length: sim.s, kind };
  if (ring) {
    shot.near = end;
    if (sim.closure && !blocked) { shot.cm = sim.closure.lateral * 100; shot.degrees = deg(sim.closure.angle); }
  } else {
    shot.near = near;
    shot.cm = best * 100;
    if (kind === 'win' || kind === 'angle') reachSign(shot, cfg, yokes, sim.heading);
    shot.targetSide = side > 0 ? 'left' : 'right';
    if (cfg.goal.heading !== undefined) shot.degrees = Math.abs(deg(wrapAngle(sim.heading - cfg.goal.heading)));
  }
  if (shot.kind === 'win') {
    const closure = ring ? { cm: shot.cm, degrees: shot.degrees } : null;
    const score = capturePrecisionScore(level, stage, sim, closure);
    shot.stars = score?.stars ?? null;
    if (score) { shot.cm = score.cm; shot.degrees = score.degrees; }
  }
  return shot;
}

// The original game ends a shot at the edge of the target's reach, 40 cm before the
// sign. Draw the rest of the way so the beam is seen to touch it. Picture only: the
// result and the score come from the shot itself.
function reachSign(shot, cfg, yokes, heading) {
  const { goal, obstacles } = cfg, ux = Math.cos(heading), uz = -Math.sin(heading);
  const nx = Math.cos(goal.heading ?? 0), nz = -Math.sin(goal.heading ?? 0);
  const [x, z] = shot.end, facing = ux * nx + uz * nz;
  if (facing < 0.3) return; // Too far off to meet the front of the sign.
  const way = Math.min(2 * goal.r, ((goal.x - x) * nx + (goal.z - z) * nz) / facing), step = DS * SAMPLE_EVERY;
  for (let d = step; d < way + step; d += step) {
    const at = Math.min(d, way), px = x + ux * at, pz = z + uz * at;
    if (hitsYoke(yokes, px, pz) || hitsYoke(obstacles, px, pz)) return;
    shot.pts.push(px, pz);
    shot.field.push(0);
    shot.length += at - (d - step);
  }
}

function kindOf(sim, cfg, ring) {
  if (sim.status === 'win') return 'win';
  if (sim.status === 'out') return 'out';
  if (sim.status === 'timeout') return 'loop';
  if (sim.status === 'hit') {
    const g = cfg.goal;
    return !ring && Math.hypot(sim.x[0] - g.x, sim.x[2] - g.z) <= g.r ? 'angle' : 'wall';
  }
  return ring && sim.closure ? 'closure' : 'loop';
}

// Smaller is nearer to success. Reaching the goal badly beats not reaching it.
export function missSize(shot, level) {
  if (shot.kind === 'win') return 0;
  if (level.goalType === 'ring') {
    if (shot.kind === 'closure') return shot.cm / 100 + shot.degrees / 20;
    return 100 + Math.abs(360 - shot.turned);
  }
  return shot.kind === 'angle' ? shot.degrees / 1000 : 1 + shot.cm;
}

export function compareShots(previous, shot, level) {
  if (!previous || previous.stage !== shot.stage) return null;
  const change = missSize(shot, level) - missSize(previous, level);
  if (Math.abs(change) < 1e-3) return 'same';
  return change < 0 ? 'closer' : 'farther';
}

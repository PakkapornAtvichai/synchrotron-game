import { Simulation, predict } from './physics.js';

// Ring demonstration: start at the gun nozzle, retain cfg.start as the
// original first-return measurement plane. The core and its tolerances are
// untouched. A successfully measured bunch is collected, not circulated again.
export function createExperimentSimulation(cfg, ds = 0.002) {
  const sim = new Simulation(cfg, ds);
  if (cfg.goal.type === 'ring' && cfg.launch) {
    sim.x[0] = cfg.launch.x;
    sim.x[2] = cfg.launch.z;
  }
  return sim;
}

export function predictExperiment(cfg, { ds = 0.002, sampleEvery = 10, maxPath } = {}) {
  if (cfg.goal.type !== 'ring' || !cfg.launch) return predict(cfg, { ds, sampleEvery, maxPath });
  const sim = createExperimentSimulation({ ...cfg, maxPath: maxPath ?? cfg.maxPath }, ds);
  const pts = [sim.x[0], sim.x[2]];
  const limit = sim.cfg.maxPath / ds + 2;
  for (let i = 1; i <= limit; i++) {
    const status = sim.step();
    if (i % sampleEvery === 0) pts.push(sim.x[0], sim.x[2]);
    if (status !== 'running' || sim.laps >= 1) break;
  }
  pts.push(sim.x[0], sim.x[2]);
  return { pts, status: sim.status, reason: sim.reason, closure: sim.closure, sim };
}

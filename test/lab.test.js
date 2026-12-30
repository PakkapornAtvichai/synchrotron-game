import { describe, expect, it, test } from 'vitest';
import { LEVELS } from '../src/levels.js';
import { drawnArea } from '../src/lab/screens.js';
import { predictExperiment } from '../src/experiment-simulation.js';
import { simConfig } from '../src/levels.js';
import { flipEase, flipLift, flipTarget } from '../src/lab/flip.js';
import { compareShots, flyShot } from '../src/lab/shots.js';
import { sameSetting, trailsOf } from '../src/lab/board.js';
import { PlaySession } from '../src/lab/session.js';
import { ANSWERS, SPOT, STARTERS, coachStep, toolsFor } from '../src/lab/coach.js';
import { REACH, around, bandSize, chooseSide, depth, dockedAt, dockedWidth, fieldAt, footprint, freeAngle, knobAngle, plusSign } from '../src/lab/crescent.js';
import { boxesOverlap, hitsYoke, rayLength, yokeBox } from '../src/lab/solids.js';
import { bestShot, cleanProgress, cleanSettings, keepShots, loadStore, notebookEntry, saveStore } from '../src/lab/store.js';

const shoot = (s) => { s.fire(); return s.land(); };

describe('shots use the original physics', () => {
  test.each(LEVELS.map((l) => [l.id, l]))('level %i: the reference solution wins every stage', (id, level) => {
    level.stages.forEach((_, stage) => {
      const shot = flyShot(level, stage, level.solution[stage].magnets);
      expect(shot.kind).toBe('win');
      if (stage === level.stages.length - 1) expect(shot.stars).toBe(3);
    });
  });

  test('a shot ends where the original game says it ends', () => {
    const level = LEVELS[0];
    for (const B of [-1.4, 0, 0.6, 1.1]) {
      const mags = [{ ...level.preplaced[0], B }];
      const original = predictExperiment(simConfig(level, 0, mags));
      const shot = flyShot(level, 0, mags);
      expect(shot.end).toEqual(original.pts.slice(-2));
      expect(shot.kind === 'win').toBe(original.status === 'win');
    }
  });

  test('outcomes name what happened', () => {
    const [one, two, , four] = LEVELS;
    expect(flyShot(one, 0, [{ ...one.preplaced[0], B: 0 }]).kind).toBe('out');
    expect(flyShot(two, 0, []).kind).toBe('wall');
    const ring = flyShot(four, 0, four.girders.map((g) => ({ ...g, B: 1.54 })));
    expect(ring.kind).toBe('closure');
    expect(ring.turned).toBeGreaterThan(355);
  });
});

describe('play session', () => {
  test('level 1 compares each shot with the one before', () => {
    const s = new PlaySession(LEVELS[0]);
    shoot(s);
    expect(s.phase).toBe('miss');
    expect(s.verdict).toBeNull();
    s.setField(s.selected, 0.6); shoot(s);
    expect(s.verdict).toBe('closer');
    s.setField(s.selected, -1); shoot(s);
    expect(s.verdict).toBe('farther');
    s.setField(s.selected, 1); shoot(s);
    expect(s.phase).toBe('win');
    expect(s.shots.map((x) => x.no)).toEqual([1, 2, 3, 4]);
  });

  test('nothing can change while a shot is flying', () => {
    const s = new PlaySession(LEVELS[0]);
    s.fire();
    expect(s.setField(s.selected, 1)).toBe(false);
    expect(s.fire()).toBeNull();
    s.cancel();
    expect(s.setField(s.selected, 9)).toBe(true);
    expect(s.magnet.B).toBe(2);
  });

  test('level 2 allows three magnets on a 25 cm grid', () => {
    const s = new PlaySession(LEVELS[1]);
    const m = s.add(-4.72, 0.1);
    expect([m.x, m.z]).toEqual([-4.75, 0]);
    expect(s.add(...Object.values(s.openSpot()))).toBeTruthy();
    expect(s.add(...Object.values(s.openSpot()))).toBeTruthy();
    expect(s.add(0, 0)).toBeNull();
    expect(s.remove(m.id)).toBe(true);
    expect(s.left).toBe(1);
  });

  test('level 3 raises the energy and keeps positions locked', () => {
    const s = new PlaySession(LEVELS[2]);
    shoot(s);
    expect(s.phase).toBe('stage');
    s.nextStage();
    expect(s.energy).toBe(1.2);
    expect(s.move(s.selected, 0, 0)).toBe(false);
    expect(shoot(s).kind).not.toBe('win');
    s.setField(s.selected, 1.571); s.copyFieldToAll(); shoot(s);
    expect(s.phase).toBe('win');
  });

  test('level 4 seats magnets on free stands and closes the ring', () => {
    const s = new PlaySession(LEVELS[3]);
    const [first] = LEVELS[3].girders;
    expect(s.add(first.x + 0.4, first.z).seated).toBe(true);
    expect(s.add(0, 0).seated).toBe(false);
    s.remove(s.selected);
    while (s.left) { const g = s.openSpot(); s.add(g.x, g.z); }
    expect(s.freeSlots()).toHaveLength(0);
    s.setField(s.selected, 1.532); s.copyFieldToAll(); shoot(s);
    expect(s.phase).toBe('win');
  });

  test('a ring shot that turns the wrong way is farther than one that flies straight', () => {
    const at = (B) => flyShot(LEVELS[3], 0, LEVELS[3].girders.map((g) => ({ ...g, B })));
    expect(compareShots(at(0), at(-1), LEVELS[3])).toBe('farther');
    expect(compareShots(at(0), at(1), LEVELS[3])).toBe('closer');
  });

  test('equal shots are neither closer nor farther', () => {
    const shot = flyShot(LEVELS[0], 0, LEVELS[0].preplaced);
    expect(compareShots(shot, shot, LEVELS[0])).toBe('same');
  });
});

describe('undo and keep adjusting', () => {
  test('one slide of the bar is one step back', () => {
    const s = new PlaySession(LEVELS[0]), id = s.selected, B = s.magnet.B;
    s.setField(id, 0.2); s.setField(id, 0.5); s.settle();
    s.setField(id, 0.9);
    s.undo();
    expect(s.magnet.B).toBe(0.5);
    s.undo();
    expect(s.magnet.B).toBe(B);
    expect(s.canUndo).toBe(false);
    expect(s.undo()).toBe(false);
  });

  test('brings back a removed magnet and the values replaced by "use for all"', () => {
    const s = new PlaySession(LEVELS[3]);
    s.link(false);
    while (s.left) { const g = s.openSpot(); s.add(g.x, g.z); }
    s.setField(s.selected, 1.5);
    s.copyFieldToAll();
    expect(s.copyFieldToAll()).toBe(false);
    s.remove(s.selected);
    expect(s.mags).toHaveLength(7);
    s.undo();
    expect(s.mags).toHaveLength(8);
    expect(s.magnet.B).toBe(1.5);
    s.undo();
    expect(s.mags.filter((m) => m.B === 1.5)).toHaveLength(1);
  });

  test('a cancelled drag leaves no trace', () => {
    const s = new PlaySession(LEVELS[1]);
    const m = s.add(-2, 0), before = s.history.length;
    s.settle();
    s.move(m.id, 1, 1); s.move(m.id, 2, 1);
    s.rewind(before);
    expect(s.magnet).toMatchObject({ x: -2, z: 0 });
    expect(s.history).toHaveLength(before);
    s.move(m.id, -2, 0); s.settle();
    s.undo();
    expect(s.mags).toHaveLength(0);
  });

  test('not while a shot is flying', () => {
    const s = new PlaySession(LEVELS[0]);
    s.setField(s.selected, 1);
    s.fire();
    expect(s.canUndo).toBe(false);
  });

  test('keeps magnets, trails and the second stage of level 3 after a win', () => {
    const level = LEVELS[2], s = new PlaySession(level);
    const solve = () => level.solution[s.stage].magnets.forEach((m, i) => s.setField(s.mags[i].id, m.B));
    solve(); shoot(s); s.nextStage();
    solve(); shoot(s);
    expect(s.phase).toBe('win');
    const fields = s.mags.map((m) => m.B);
    s.keepAdjusting();
    expect(s.editable).toBe(true);
    expect(s.stage).toBe(1);
    expect(s.mags.map((m) => m.B)).toEqual(fields);
    expect(s.shots).toHaveLength(2);
    expect(shoot(s).no).toBe(3);
  });
});

describe('magnet flip', () => {
  test('starts slowly, ends fast and exactly turned over', () => {
    expect(flipEase(0)).toBe(0);
    expect(flipEase(1)).toBe(1);
    expect(flipEase(0.1)).toBeLessThan(0);
    expect(flipEase(1) - flipEase(0.9)).toBeGreaterThan(3 * (flipEase(0.5) - flipEase(0.4)));
  });
  test('follows the field direction and keeps its side at zero', () => {
    expect(flipTarget(0.01, 0)).toBe(0);
    expect(flipTarget(-0.01, 0)).toBe(Math.PI);
    expect(flipTarget(0, Math.PI)).toBe(Math.PI);
  });
  test('rests on the stand at both ends and clears it in between', () => {
    expect(flipLift(0, 0.5, 0.9)).toBe(0);
    expect(flipLift(Math.PI, 0.5, 0.9)).toBeCloseTo(0);
    expect(flipLift(Math.PI / 2, 0.5, 0.9)).toBeCloseTo(0.4);
  });
});

describe('saves', () => {
  test('damaged data falls back to defaults', () => {
    expect(cleanSettings({ theme: 'pink', music: 900, mute: 'yes' })).toMatchObject({ theme: 'light', music: 100, mute: false });
    expect(cleanProgress({ stars: { 1: 7, 2: 3 }, book: { 1: 'x' } })).toEqual({ stars: { 2: 3 }, book: {}, coached: {}, seenStory: false });
    expect(loadStore({ getItem: () => '{oops' }).progress.stars).toEqual({});
  });
  test('a shot survives saving', () => {
    const data = new Map(), storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
    const shot = { no: 1, ...flyShot(LEVELS[0], 0, LEVELS[0].preplaced) };
    saveStore(storage, { settings: cleanSettings(), progress: { stars: { 1: 2 }, book: { 1: [notebookEntry(shot)] }, seenStory: true } });
    const back = loadStore(storage).progress;
    expect(back.stars[1]).toBe(2);
    expect(back.book[1][0].kind).toBe('out');
    expect([...data.keys()].every((k) => k.startsWith('lightlab'))).toBe(true);
  });
});

describe('lab notebook keeps the best shot', () => {
  const level = LEVELS[1];
  const win = (no, cm, degrees) => ({ no, stage: 0, kind: 'win', cm, degrees, pts: [], magnets: [] });

  it('ranks by stars before distance', () => {
    const tilted = win(1, 0.7, 2), straight = win(2, 4, 1);
    expect(bestShot(level, [tilted, straight])).toBe(straight);
  });

  it('keeps an old best among the latest shots', () => {
    const shots = [win(1, 0.3, 0), ...[2, 3, 4, 5, 6, 7].map((no) => win(no, 10, 1))];
    const kept = keepShots(level, shots);
    expect(kept.map((s) => s.no)).toEqual([1, 3, 4, 5, 6, 7]);
  });
});

describe('solid parts', () => {
  const [one, two, , four] = LEVELS;
  const box = (x, z, angle = 0, length = 2, width = 1) => ({ x, z, angle, length, width });

  test('the yoke stands on the outside of the curve and changes side with B', () => {
    const m = { ...one.preplaced[0], angle: 0 };
    expect(yokeBox({ ...m, B: 1 }).z).toBeGreaterThan(m.z); // Beam turns to -z.
    expect(yokeBox({ ...m, B: -1 }).z).toBeLessThan(m.z);
    expect(yokeBox({ ...m, B: 0, side: -1 })).toEqual(yokeBox({ ...m, B: -1 }));
  });

  test('a beam that meets a yoke ends there', () => {
    const shot = flyShot(four, 0, four.girders.map((g) => ({ ...g, B: 0.1 })));
    expect(shot.kind).toBe('yoke');
    expect(hitsYoke(shot.magnets.map(yokeBox), ...shot.end)).toBe(true);
    expect(hitsYoke(shot.magnets.map(yokeBox), ...shot.pts.slice(-6, -4))).toBe(false);
  });

  test('a path through a yoke no longer wins', () => {
    const [a, b] = two.solution[0].magnets;
    const shot = flyShot(two, 0, [{ ...a, x: -4.75, z: 0.25, B: 1.4 }, { ...b, x: -1.25, z: -1.25, angle: 0, B: -1.4 }]);
    expect(shot.kind).toBe('yoke');
    expect(shot.stars).toBeUndefined();
  });

  test('at B = 0 the yoke stays on the side it was turned to, also after undo', () => {
    const s = new PlaySession(one);
    s.setField(s.selected, -1); s.settle();
    s.setField(s.selected, 0); s.settle();
    expect(s.magnet.side).toBe(-1);
    s.setField(s.selected, 1); s.settle();
    s.undo();
    expect([s.magnet.B, s.magnet.side]).toEqual([0, -1]);
  });

  test('turned boxes overlap only where they really touch', () => {
    expect(boxesOverlap(box(0, 0), box(1.9, 0))).toBe(true);
    expect(boxesOverlap(box(0, 0), box(2, 0))).toBe(false);
    expect(boxesOverlap(box(0, 0), box(0, 1.4, Math.PI / 2))).toBe(true);
    expect(boxesOverlap(box(0, 0, Math.PI / 4), box(1.5, 1.5, Math.PI / 4))).toBe(false); // Side by side.
    expect(boxesOverlap(box(0, 0, -Math.PI / 4), box(1.3, 1.3, -Math.PI / 4))).toBe(true); // End to end.
  });

  test('magnets cannot stand on each other, a wall, the gun or the target', () => {
    const s = new PlaySession(two);
    const first = s.add(-4.75, 0);
    expect(first.seated).toBe(true);
    for (const [x, z] of [[-4.75, 0], [1, 0.5], [-8, 0], [two.target.x, two.target.z]]) {
      const before = s.history.length;
      expect(s.add(x, z).seated).toBe(false);
      s.rewind(before);
    }
    expect(s.mags).toHaveLength(1);
  });

  test('a magnet does not turn into its neighbour', () => {
    const s = new PlaySession(two);
    const a = s.add(-5, 0), b = s.add(-3.25, 0);
    expect(b.seated).toBe(true);
    expect(s.rotate(a.id, Math.PI / 4)).toBe(false);
    expect(a.angle).toBe(0);
  });

  test('the reference magnets of every level have room', () => {
    for (const level of LEVELS) for (const { magnets } of level.solution) {
      const s = new PlaySession(level);
      s.mags = magnets.map((m, id) => ({ ...m, id }));
      expect(s.mags.some((m) => s.isTaken(m))).toBe(false);
    }
  });

  test('light stops at the first solid it meets', () => {
    expect(rayLength(0, 0, 1, 0, [box(6, 0), box(4, 0)])).toBeCloseTo(3);
    expect(rayLength(0, 0, -1, 0, [box(4, 0)])).toBe(Infinity);
    expect(rayLength(0, 2, 1, 0, [box(4, 0)])).toBe(Infinity);
    expect(rayLength(0, 0, 0, 1, [box(0, 3, Math.PI / 2)])).toBeCloseTo(2);
  });
});

describe('the picture of a shot and starting over', () => {
  test('a beam that arrives is drawn up to the sign, with the same result', () => {
    for (const level of LEVELS.slice(0, 3)) {
      const stage = level.stages.length - 1, shot = flyShot(level, stage, level.solution[stage].magnets);
      const [x, z] = shot.pts.slice(-2), { target } = level;
      expect(Math.hypot(x - target.x, z - target.z)).toBeLessThan(0.02);
      expect(shot.pts).toHaveLength(shot.field.length * 2);
      expect(Math.hypot(shot.end[0] - target.x, shot.end[1] - target.z)).toBeGreaterThan(target.r - 0.01);
    }
  });

  test('undo takes back a restart: magnets, shots and energy', () => {
    const level = LEVELS[2], s = new PlaySession(level);
    level.solution[0].magnets.forEach((m, i) => s.setField(s.mags[i].id, m.B));
    shoot(s); s.nextStage(); shoot(s);
    const { mags, shots } = s;
    s.restart();
    expect(s).toMatchObject({ stage: 0, phase: 'ready', shots: [] });
    s.setField(s.selected, 0.3);
    s.undo(); s.undo();
    expect(s).toMatchObject({ stage: 1, phase: 'miss', mags });
    expect(s.shots).toBe(shots);
    expect(s.canUndo).toBe(false);
  });

  test('a new magnet after a taken-back restart gets its own number', () => {
    const s = new PlaySession(LEVELS[1]);
    s.add(-2, 0); s.add(1, -2);
    s.restart();
    s.undo();
    s.add(3, 2);
    expect(new Set(s.mags.map((m) => m.id)).size).toBe(3);
  });
});

describe('the curved strength control', () => {
  const layer = { w: 1440, h: 810 }, box = { left: 640, right: 760, top: 340, bottom: 460, x: 700, y: 400 };
  const size = bandSize(box, 1, false);

  test('the knob and the field agree on every side', () => {
    for (let side = 0; side < 360; side += 15) {
      for (const B of [-2, -0.37, 0, 1.25, 2]) expect(fieldAt(side, size, knobAngle(side, size, B, 2), 2)).toBeCloseTo(B, 9);
    }
  });

  test('+ is at the right, or at the top of an upright band', () => {
    for (let side = 0; side < 360; side += 15) {
      const at = { x: 0, y: 0 }, plus = around(at, 100, side + plusSign(side) * REACH), minus = around(at, 100, side - plusSign(side) * REACH);
      if (Math.abs(Math.sin(side * Math.PI / 180)) > 0.6) expect(plus[0]).toBeGreaterThan(minus[0]);
      else expect(plus[1]).toBeLessThan(minus[1]);
    }
  });

  test('it stays on the left, and changes side or moves in only when it must', () => {
    const dock = { x: 330, y: 620, w: 780, h: 190 }, parts = { turn: true, copy: true };
    const free = chooseSide({ at: box, size, layer, panels: [dock], parts });
    expect(free).toMatchObject({ side: 180, hard: 0, at: box });
    const wall = { x: 480, y: 300, w: 100, h: 200 };
    expect(chooseSide({ at: box, size, layer, panels: [dock, wall], parts: { copy: true } })).toMatchObject({ side: 0, hard: 0, at: box });
    expect(chooseSide({ at: box, size, layer, panels: [dock], spots: [wall], parts: { copy: true } }).side).toBe(0);
    const low = chooseSide({ at: { x: 700, y: 600 }, size, layer, panels: [dock], parts });
    expect(low.hard).toBe(0);
    for (const c of footprint(low.at, size, low.side, parts)) expect(depth(c, dock)).toBe(0);
  });

  test('on a phone it stands at the left edge, and the grip finds a free side', () => {
    const phone = bandSize({ left: 0, right: 0, top: 0, bottom: 0 }, 1.8, true);
    const at = dockedAt(phone, 140, 540);
    for (const [x, , r] of footprint(at, phone, 180)) {
      expect(x - r).toBeGreaterThanOrEqual(0);
      expect(x + r).toBeLessThanOrEqual(dockedWidth(phone) + 12);
    }
    const onTheRight = { x: 760, y: 360, w: 80, h: 80 };
    expect(freeAngle({ at: box, radius: 100, r: 25, layer, boxes: [] })).toBe(0);
    expect(freeAngle({ at: box, radius: 100, r: 25, layer, boxes: [onTheRight] })).not.toBe(0);
  });

  test('turning with the grip is one undo step', () => {
    const s = new PlaySession(LEVELS[1]), spot = s.openSpot(), m = s.add(spot.x, spot.z), angle = m.angle;
    s.settle();
    for (let i = 0; i < 3; i++) expect(s.rotate(m.id, Math.PI / 180, 'turn')).toBe(true);
    s.settle();
    s.undo();
    expect(s.mags[0].angle).toBe(angle);
  });
});

describe('notebook drawing', () => {
  test('shows everything on the table and every trail, within the table', () => {
    for (const level of LEVELS) {
      const shot = flyShot(level, 0, level.preplaced), a = drawnArea(level, [shot]), b = level.bounds;
      expect([a.minX >= b.minX, a.maxX <= b.maxX, a.minZ >= b.minZ, a.maxZ <= b.maxZ]).toEqual([true, true, true, true]);
      for (const o of [level.start, level.target ?? level.start, ...level.obstacles, ...level.preplaced]) {
        expect(o.x).toBeGreaterThan(a.minX); expect(o.x).toBeLessThan(a.maxX);
        expect(o.z).toBeGreaterThan(a.minZ); expect(o.z).toBeLessThan(a.maxZ);
      }
    }
  });
  test('comes closer to the ring of level 4, which fills half of its table', () => {
    const [, , , four] = LEVELS, magnets = four.girders.map((g) => ({ ...g, B: 1.532 }));
    const a = drawnArea(four, [flyShot(four, 0, magnets)]);
    expect(a.maxX - a.minX).toBeLessThan(0.8 * (four.bounds.maxX - four.bounds.minX));
  });
});

describe('help for new players', () => {
  const fill = (s) => { while (s.left) { const g = s.openSpot(); s.add(g.x, g.z); } return s; };
  const step = (s) => coachStep(s, flyShot(s.level, s.stage, s.mags))?.id ?? null;

  test.each(LEVELS.map((l) => [l.id, l]))('level %i: "set it for me" passes, and is one undo step', (id, level) => {
    const s = new PlaySession(level);
    if (level.stages.length > 1) { shoot(s); s.nextStage(); }
    const before = s.mags.map((m) => m.B);
    expect(s.solve(ANSWERS[id])).toBe(true);
    s.undo();
    expect(s.mags.map((m) => m.B)).toEqual(before);
    s.solve(ANSWERS[id]);
    expect(shoot(s).kind).toBe('win');
  });

  test('the dashed line is the shot itself', () => {
    const s = new PlaySession(LEVELS[0]);
    for (const B of [0, 0.7, 1.6, 0.95]) {
      s.setField(s.selected, B);
      const line = flyShot(s.level, s.stage, s.mags), shot = shoot(s);
      expect(shot.kind).toBe(line.kind);
      expect(shot.pts).toEqual(line.pts);
    }
  });

  test('levels 3 and 4 set all magnets together until the player unlinks them', () => {
    expect(LEVELS.map((l) => new PlaySession(l).linked)).toEqual([false, false, true, true]);
    const s = fill(new PlaySession(LEVELS[3]));
    s.setField(s.selected, 1.55);
    expect(s.mags.map((m) => m.B)).toEqual(Array(8).fill(1.55));
    s.link(false);
    s.setField(s.selected, 1.2);
    expect(s.mags.filter((m) => m.B === 1.2)).toHaveLength(1);
  });

  test('a step is over once the player has done it', () => {
    const one = new PlaySession(LEVELS[0]);
    expect(step(one)).toBe('look');
    shoot(one);
    expect(step(one)).toBe('aim');
    one.setField(one.selected, 0.95);
    expect(step(one)).toBe('go');
    shoot(one);
    expect(step(one)).toBeNull();

    const three = new PlaySession(LEVELS[2]);
    expect(step(three)).toBe('ready');
    shoot(three); three.nextStage();
    expect(step(three)).toBe('raise');

    const four = new PlaySession(LEVELS[3]);
    expect(step(four)).toBe('stands');
    fill(four);
    expect(step(four)).toBe('together');
    four.setField(four.selected, 1.55);
    expect(step(four)).toBe('go');
  });

  // Played badly on purpose: whatever the strength is, following the sentence ends in green.
  test.each([1, 2, 3, 4])('level %i: following the sentence always gets to a green line', (id) => {
    for (let B = -2; B <= 2; B += id === 4 ? 0.8 : 0.4) {
      const s = new PlaySession(LEVELS[id - 1], STARTERS[id]);
      if (id === 1) shoot(s);
      if (id === 3) { shoot(s); s.nextStage(); s.select(s.mags[0].id); }
      if (id === 4) fill(s);
      if (id === 2) {
        expect(step(s)).toBe('place');
        s.add(-0.5, 2.5);
        expect(step(s)).toBe('onto');
        s.spot = SPOT; s.move(s.selected, -1.2, -1.2);
        expect(s.left).toBe(0);
      }
      s.setField(s.selected, B);
      for (let n = 0; n < 200 && step(s) !== 'go'; n++) {
        const c = coachStep(s, flyShot(s.level, s.stage, s.mags));
        expect(c.at).toBe('band');
        s.setField(s.selected, s.magnet.B + c.dir * 0.03);
      }
      expect(step(s)).toBe('go');
      expect(shoot(s).kind).toBe('win');
    }
  });

  test('the magnet that level 2 starts with stays as it is', () => {
    const s = new PlaySession(LEVELS[1], STARTERS[2]), [first] = s.mags;
    expect(s.setField(first.id, 0.5)).toBe(false);
    expect(s.move(first.id, 0, 0)).toBe(false);
    expect(s.remove(first.id)).toBe(false);
    expect(s.solve(ANSWERS[2])).toBe(true);
    expect(s.mags).toHaveLength(2);
    expect(shoot(s).kind).toBe('win');
  });

  test('controls come in level by level, and never go away again', () => {
    const none = { stars: {}, coached: {} };
    expect(toolsFor(1, none)).toEqual([]);
    expect(toolsFor(2, none)).toEqual(['undo', 'reset']);
    expect(toolsFor(1, { stars: { 4: 1 }, coached: {} })).toHaveLength(9);
  });
});

describe('earlier shots on the table', () => {
  const shots = [1, 2, 3, 4].map((no) => ({ no, magnets: [{ x: 0, z: 0, angle: 0, B: no / 10 }] }));
  const seen = (fresh, list = shots) => trailsOf(list, fresh).map(({ shot, age }) => [shot.no, age]);

  it('keeps the shot just fired and two shadows before it', () => {
    expect(seen(true)).toEqual([[2, 2], [3, 1], [4, 0]]);
    expect(seen(true, shots.slice(0, 1))).toEqual([[1, 0]]);
  });

  it('turns the last two shots into shadows once the magnets change', () => {
    expect(seen(false)).toEqual([[3, 2], [4, 1]]);
    expect(seen(false, [])).toEqual([]);
  });

  it('keeps only the shot just fired where shadows are left out', () => {
    expect(trailsOf(shots, true, 0).map((s) => s.shot.no)).toEqual([4]);
    expect(trailsOf(shots, false, 0)).toEqual([]);
  });

  it('counts a shot as just fired only while the magnets stand as they did', () => {
    const mags = [{ x: 0, z: 0, angle: 0, B: 0.4 }];
    expect(sameSetting(shots[3], mags)).toBe(true);
    expect(sameSetting(shots[3], [{ ...mags[0], B: 0.41 }])).toBe(false);
    expect(sameSetting(shots[3], [...mags, { x: 3, z: 0, angle: 0, B: 0, seated: false }])).toBe(true);
  });
});

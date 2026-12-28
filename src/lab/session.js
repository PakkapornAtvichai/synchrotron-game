// The state of one level being played. No rendering and no DOM.
import { flyShot, compareShots } from './shots.js';
import { placeTaken, sideOf } from './solids.js';

export const MAX_FIELD = 2;
const SLOT_REACH = 1.2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const layoutOf = (mags) => JSON.stringify(mags.map(({ id, x, z, angle, B }) => [id, x, z, angle, B]));

export class PlaySession {
  // `starter`: magnets that are already set while level 2 is being taught.
  constructor(level, starter = null) {
    this.level = level;
    this.starter = starter;
    this.linked = level.id === 3 || level.id === 4; // One slide sets every magnet.
    this.reset();
  }

  reset() {
    this.nextId = 1;
    this.stage = 0;
    this.shots = [];
    this.phase = 'ready'; // ready | fly | miss | stage | win
    this.current = null;
    this.verdict = null;
    this.mags = this.level.preplaced.map((m) => ({ ...m, side: sideOf(m), id: this.nextId++ }));
    this.selected = this.mags[0]?.id ?? null;
    if (this.starter) {
      const { length, width } = this.level.magnetSize;
      this.mags = this.starter.map((m) => ({ ...m, length, width, angle: 0, lockPos: true, given: true, side: sideOf(m), id: this.nextId++ }));
    }
    this.history = [];
    this.gesture = null;
  }

  // Start the level over as one step that undo takes back, shots and energy included.
  restart() {
    this.cancel();
    const { history, nextId, stage, shots, verdict } = this;
    const before = { mags: this.mags, selected: this.selected, nextId, stage, shots, verdict, phase: this.phase === 'miss' ? 'miss' : 'ready' };
    this.reset();
    this.history = [...history, before];
  }

  get energy() { return this.level.stages[this.stage].E; }
  get left() { return (this.starter ? 1 : this.level.inventory) - this.mags.filter((m) => !m.lockPos).length; }
  get editable() { return this.phase === 'ready' || this.phase === 'miss'; }
  get magnet() { return this.mags.find((m) => m.id === this.selected) ?? null; }
  get lastShot() { return this.shots.at(-1) ?? null; }

  select(id) { this.selected = this.mags.some((m) => m.id === id) ? id : null; }

  // Undo takes back one gesture: a whole slide of the bar or one drag, not each
  // small step of it. Steps with the same name belong together until settle().
  remember(gesture = null) {
    if (gesture && gesture === this.gesture) return;
    this.gesture = gesture;
    this.history.push({ mags: this.mags.map((m) => ({ ...m })), selected: this.selected });
  }
  settle() { this.gesture = null; }

  get canUndo() { return this.editable && this.history.length > 0; }
  undo() {
    this.gesture = null;
    while (this.canUndo) {
      const before = this.history.pop(), same = layoutOf(before.mags) === layoutOf(this.mags);
      Object.assign(this, before);
      if (before.shots || !same) return true; // A magnet dragged back to its own spot is no step.
    }
    return false;
  }
  // Take back everything since a moment in the history, as when a drag is dropped.
  rewind(length) {
    if (this.history.length <= length) return;
    Object.assign(this, this.history[length]);
    this.history.length = length;
    this.gesture = null;
  }

  setField(id, value) {
    const m = this.mags.find((item) => item.id === id);
    if (!m || m.given || !this.editable || !Number.isFinite(value)) return false;
    const next = clamp(Math.round(value * 1000) / 1000, -MAX_FIELD, MAX_FIELD) || 0;
    const all = this.linked ? this.mags : [m];
    if (all.every((o) => o.B === next)) return false;
    this.remember(`field ${id}`);
    for (const o of all) this.setB(o, next);
    return true;
  }

  // Linking again gives every magnet the strength of the chosen one.
  link(on) {
    this.linked = on;
    return on && this.copyFieldToAll();
  }

  // Put down settings that pass, as one step that undo takes back.
  solve(answer) {
    if (!this.editable) return false;
    this.remember();
    const { length, width } = this.level.magnetSize, spots = this.level.girders.length ? this.level.girders : answer;
    this.mags = answer.map((a, i) => {
      if (this.mags[i]?.given) return this.mags[i];
      const { x, z, angle } = this.level.inventory ? spots[i] : this.mags[i];
      const m = { length, width, lockPos: false, ...(this.level.inventory ? {} : this.mags[i]), id: this.mags[i]?.id ?? this.nextId++, x, z, angle, B: a.B, seated: true };
      return { ...m, side: sideOf({ B: a.B }) };
    });
    if (!this.magnet) this.selected = this.mags.at(-1).id;
    return true;
  }

  setB(m, value) {
    m.B = value;
    m.side = sideOf(m); // At zero the yoke stays where it was.
  }

  copyFieldToAll() {
    const source = this.magnet;
    if (!source || !this.editable || this.mags.every((m) => m.B === source.B)) return false;
    this.remember();
    for (const m of this.mags) this.setB(m, source.B);
    return true;
  }

  freeSlots(except = null) {
    return this.level.girders.filter((g) => !this.mags.some((m) => m !== except && Math.hypot(m.x - g.x, m.z - g.z) < 0.05));
  }

  isTaken(m) { return placeTaken(this.level, m, this.mags.filter((o) => o.id !== m.id)); }

  // Slots snap to position and angle; open boards snap to a 25 cm grid. Returns
  // whether the magnet can stay there.
  place(m, x, z) {
    const b = this.level.bounds;
    // The frame the guide points at takes a magnet that is let go near it.
    if (this.spot && Math.hypot(this.spot.x - x, this.spot.z - z) < 1) ({ x, z } = this.spot);
    if (this.level.girders.length) {
      const slot = this.freeSlots(m).map((g) => ({ g, d: Math.hypot(g.x - x, g.z - z) })).sort((p, q) => p.d - q.d)[0];
      if (slot && slot.d < SLOT_REACH) {
        const { x: sx, z: sz, angle } = slot.g;
        Object.assign(m, { x: sx, z: sz, angle });
        return true;
      }
      Object.assign(m, { x: clamp(x, b.minX, b.maxX), z: clamp(z, b.minZ, b.maxZ) });
      return false;
    }
    Object.assign(m, {
      x: clamp(Math.round(x * 4) / 4, b.minX, b.maxX),
      z: clamp(Math.round(z * 4) / 4, b.minZ, b.maxZ),
    });
    return !this.isTaken(m);
  }

  add(x, z) {
    if (!this.editable || this.left <= 0) return null;
    const { length, width } = this.level.magnetSize;
    this.remember(`move ${this.nextId}`);
    const m = { id: this.nextId++, x: 0, z: 0, angle: this.level.start.heading, length, width, B: this.linked && this.mags.length ? this.mags[0].B : 0, side: 1, lockPos: false };
    m.side = sideOf(m);
    m.seated = this.place(m, x, z);
    this.mags.push(m);
    this.selected = m.id;
    return m;
  }

  // A free spot for players who tap the tray instead of dragging from it.
  openSpot() {
    if (this.level.girders.length) return this.freeSlots()[0] ?? null;
    const { length, width } = this.level.magnetSize;
    const { minX, maxX } = this.level.bounds;
    for (const z of [0, -2, 2]) {
      for (let x = minX + 5.25; x <= maxX - 1.5; x += 0.5) {
        const near = this.mags.some((m) => Math.hypot(m.x - x, m.z - z) < length + 0.4);
        if (!near && !this.isTaken({ x, z, angle: this.level.start.heading, length, width })) return { x, z };
      }
    }
    return null;
  }

  move(id, x, z) {
    const m = this.mags.find((item) => item.id === id);
    if (!m || m.lockPos || !this.editable) return false;
    this.remember(`move ${id}`);
    m.seated = this.place(m, x, z);
    return true;
  }

  rotate(id, radians, gesture = null) {
    const m = this.mags.find((item) => item.id === id);
    if (!m || m.lockPos || this.level.girders.length || !this.editable) return false;
    if (this.isTaken({ ...m, angle: m.angle + radians })) return false;
    this.remember(gesture);
    m.angle += radians;
    return true;
  }

  remove(id) {
    const m = this.mags.find((item) => item.id === id);
    if (!m || m.lockPos || !this.editable) return false;
    this.remember();
    this.mags.splice(this.mags.indexOf(m), 1);
    if (this.selected === id) this.selected = this.mags.at(-1)?.id ?? null;
    return true;
  }

  fire() {
    if (!this.editable) return null;
    this.settle();
    this.current = flyShot(this.level, this.stage, this.mags);
    this.current.no = (this.lastShot?.no ?? 0) + 1;
    this.phase = 'fly';
    return this.current;
  }

  cancel() {
    if (this.phase !== 'fly') return;
    this.current = null;
    this.phase = 'ready';
  }

  land() {
    const shot = this.current;
    if (this.phase !== 'fly' || !shot) return null;
    this.verdict = compareShots(this.lastShot, shot, this.level);
    this.shots.push(shot);
    this.current = null;
    if (shot.kind !== 'win') this.phase = 'miss';
    else this.phase = this.stage < this.level.stages.length - 1 ? 'stage' : 'win';
    return shot;
  }

  // After a win: back to the same magnets, stage and trails to do even better.
  keepAdjusting() {
    if (this.phase === 'win') this.phase = 'ready';
  }

  nextStage() {
    if (this.phase !== 'stage') return;
    this.stage++;
    this.history = [];
    this.verdict = null;
    this.phase = 'ready';
  }
}

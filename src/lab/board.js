// The 3D test board: a toy table with magnets, walls, gun and target.
import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createMagnet3d, BEAM_Y, MAGNET_TOP } from './magnet3d.js';
import { Fx } from './fx.js';
import { FLIP_SECONDS } from './flip.js';
import { hitsYoke, yokeBox } from './solids.js';
import { createTitleRing } from './title-ring.js';
import { toon, toonMaterial, outlineWidth, disposeTree } from './toon.js';
import { precisionTier } from '../precision-score.js';

const SLAB = 0.4;
const VIEWS = { '3d': { az: 0.2, el: 0.76 }, '2d': { az: 0, el: Math.PI / 2 - 0.001 } };
// How high the 3D camera can be tilted.
const MAX_EL = 1.45;
// Levels whose beam arrives from the left start with the camera turned towards the
// gun, so that the face of the sign shows. In level 3 it shows anyway.
const START_SPIN = { 1: -0.7, 2: -0.7, 4: -0.7 };
// A phone's screen is wide and low: turned less, the path lies along it.
const START_SPIN_LOW = { 1: -0.5, 2: -0.5, 4: -0.5 };
export const SHOT_SPEED = { target: 6.5, ring: 11 }; // Metres of path per second on screen.
const SHADOWS = 2; // Earlier shots that stay on the table.

// Whether the magnets still stand as they did for this shot.
const setting = (mags) => JSON.stringify(mags.map((m) => [m.x, m.z, m.angle, m.B]));
export const sameSetting = (shot, mags) => setting(shot.magnets) === setting(mags.filter((m) => m.seated !== false));
// Oldest first. Age 0 is the shot just fired; 1 and 2 are the shadows before it.
export function trailsOf(shots, fresh, shadows = SHADOWS) {
  const newest = fresh ? 0 : 1, count = shadows + 1 - newest;
  return shots.slice(Math.max(0, shots.length - count)).map((shot, i, all) => ({ shot, age: all.length - 1 - i + newest }));
}
const RING_FRAME = { minX: -6.2, maxX: 6.2, minZ: -6, maxZ: 8.6 };
// The table of level 4 as drawn: it ends below the level's name.
const RING_TABLE = { minX: -7.5, maxX: 7.5, minZ: -6.3, maxZ: 8.9 };
const TITLE_RADIUS = 6.9; // The round table of the title page, the same size from every side.
const RING_FRAME_2D = { ...RING_FRAME, maxZ: 10.6 }; // Room for the gun above the fire button.
// Level 4 shoots from outside the ring, steeply enough to pass clear of the target.
// The kicker nudges the bunch onto the orbit.
// Only the picture does this: the shot starts on the orbit, as in the original game.
const INJECTION = { kicker: 0.75, angle: 1.15, distance: 3.7, seconds: 0.4 };
const TURN_SPEED = 0.12; // Radians per second on the title page.
// Drawn only where something stands in front, so a beam inside a magnet stays readable.
const SIGN = { face: '#14283A', mark: '#C4D600', cross: '#F4F9D0' };
const BEHIND = { depthFunc: THREE.GreaterDepth, depthWrite: false, transparent: true };

const line = (color, width, extra = {}) => {
  const l = new Line2(new LineGeometry(), new LineMaterial({ color, linewidth: width, ...extra }));
  l.frustumCulled = false;
  l.visible = false;
  return l;
};
const mix = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k);
// Stored points are 2 cm apart; every fourth one draws a smooth line.
const setLine = (l, pts, y, count = pts.length / 2, stride = 4) => {
  if (count < 2) { l.visible = false; return; }
  const xyz = [];
  for (let i = 0; i < count - 1; i += stride) xyz.push(pts[i * 2], y, pts[i * 2 + 1]);
  xyz.push(pts[count * 2 - 2], y, pts[count * 2 - 1]);
  l.geometry.dispose();
  l.geometry = new LineGeometry();
  l.geometry.setPositions(xyz);
  l.computeLineDistances();
  l.visible = true;
};

export class Board {
  constructor(canvas, { onThud, onTurn, onFrame }) {
    this.onThud = onThud;
    this.onTurn = onTurn;
    this.onFrame = onFrame;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -100, 200);
    this.hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 1.5);
    this.sun = new THREE.DirectionalLight('#ffffff', 2);
    this.sun.position.set(-7, 14, 6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.normalBias = 0.03;
    Object.assign(this.sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 40 });
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.fx = new Fx(this.scene);
    this.level = null;
    this.titleRing = null;
    this.magnets = new Map();
    this.trails = [];
    this.view = '3d';
    this.pose = { ...VIEWS['3d'], x: 0, z: 0, zoom: 50 };
    this.zoomBy = 1;
    this.spin = this.tilt = 0;
    this.pan = { x: 0, z: 0 };
    this.pads = { left: 40, right: 40, top: 120, bottom: 150 };
    this.close = false; // On phones: fill the screen with what is on the table, not the whole table.
    this.dragged = false; // The player is turning the view.
    this.running = false;
    this.last = 0;
    this.time = 0;
    this.shake = 0;
    this.ray = new THREE.Raycaster();
    this.tick = this.tick.bind(this);
  }

  setTheme(palette) {
    this.palette = palette;
    this.scene.background = new THREE.Color(palette.bg);
    this.day = { bg: new THREE.Color(palette.bg), grid: new THREE.Color(palette.tableGrid), sun: new THREE.Color('#FFFFFF') };
    this.night = { bg: new THREE.Color(palette.night.bg), grid: new THREE.Color(palette.night.grid), sun: new THREE.Color('#7FA8FF') };
    if (this.titleRing) {
      // New colours only: the ring goes on turning from where it is, and so does its light.
      const { spin } = this, { lap, emitted, heldFor } = this.fx, photons = [...this.fx.photons];
      this.showTitle(...this.titleRing.args);
      this.spin = spin;
      if (!this.calm) Object.assign(this.fx, { lap, emitted, heldFor, photons });
    } else if (this.level) {
      // New colours only: the view, a shot in the air and a won beam stay as they are.
      const { won, flight, spin, tilt, pan, zoomBy } = this, { heldFor, emitted, dim } = this.fx;
      this.setLevel(this.level);
      Object.assign(this, { spin, tilt, pan, zoomBy, flight });
      if (flight && !this.calm) {
        this.fx.begin(flight.shot, this.fxFor(flight.shot));
        this.fx.emitted = emitted;
      }
      if (won) { this.showWin(won, false); if (!this.calm) this.fx.heldFor = heldFor; }
      this.fx.dim = dim;
    }
  }

  // 0 is the lit lab, 1 the dimmed one while the beam runs.
  setLights(dim) {
    if (dim === this.lights) return;
    this.lights = dim;
    const { hemi, sun } = this.palette.light, { night } = this.palette, mix = THREE.MathUtils.lerp;
    this.hemi.intensity = mix(hemi, night.hemi, dim);
    this.sun.intensity = mix(sun, night.sun, dim);
    this.sun.color.lerpColors(this.day.sun, this.night.sun, dim);
    this.scene.background.lerpColors(this.day.bg, this.night.bg, dim);
    this.gridMat?.color.lerpColors(this.day.grid, this.night.grid, dim);
  }

  setLevel(level) {
    this.clearBoard(level);
    this.buildTable(level);
    this.buildEnds(level);
    this.buildWalls(level);
    this.buildSlots(level);
    this.buildBeam();
  }

  // The title page: a finished ring that turns slowly and can be dragged round.
  showTitle(level, session, shot) {
    this.clearBoard(level);
    this.titleRing = { ...createTitleRing(shot, this.palette, this.calm), args: [level, session, shot] };
    this.root.add(this.titleRing.group);
    this.syncMagnets(session, true);
    if (this.calm) return;
    this.fx.begin(shot, { speed: 5, soft: true, paint: !this.palette.dark, solids: this.solids(shot) });
    this.fx.hold({ x: 0, z: 0, ring: true, burst: false, forces: false });
  }

  clearBoard(level) {
    this.stopShot();
    this.fx.dim = 0;
    if (this.root) { this.root.removeFromParent(); disposeTree(this.root); }
    for (const m of this.magnets.values()) m.dispose();
    this.magnets.clear();
    this.trails = [];
    this.walls = [];
    this.slots = [];
    this.live = this.guide = this.gridMat = this.gun = this.goal = this.titleRing = null;
    this.lights = null;
    this.level = level;
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.resetView();
    this.snapCamera = true;
  }

  buildTable({ goalType, bounds }) {
    const b = goalType === 'ring' ? RING_TABLE : bounds;
    const p = this.palette, w = b.maxX - b.minX, d = b.maxZ - b.minZ;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    const slab = toon(new RoundedBoxGeometry(w + 0.5, SLAB, d + 0.5, 4, 0.18), toonMaterial(p.table));
    slab.position.set(cx, -SLAB / 2, cz);
    slab.castShadow = false;
    const xyz = [];
    for (let x = Math.ceil(b.minX); x <= b.maxX; x++) xyz.push(x, 0.004, b.minZ, x, 0.004, b.maxZ);
    for (let z = Math.ceil(b.minZ); z <= b.maxZ; z++) xyz.push(b.minX, 0.004, z, b.maxX, 0.004, z);
    this.gridMat = new THREE.LineBasicMaterial({ color: p.tableGrid });
    const grid = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3)), this.gridMat);
    this.sun.target.position.set(cx, 0, cz);
    this.sun.position.set(cx - 7, 14, cz + 6);
    this.root.add(slab, grid);
  }

  buildEnds(level) {
    const ring = level.goalType === 'ring', { start } = level;
    this.injection = null;
    if (ring) {
      const { kicker, angle, distance } = INJECTION, x = start.x + kicker;
      const gun = [x - Math.cos(angle) * distance, start.z + Math.sin(angle) * distance];
      this.injection = [gun, [x, start.z], [level.launch.x, level.launch.z]];
      this.buildGun(...gun, angle);
      this.buildKicker(x, start.z);
      const aim = line(this.palette.blue, 3, { dashed: true, dashSize: 0.16, gapSize: 0.12 });
      setLine(aim, [...gun, x, start.z], BEAM_Y, 2, 1);
      this.root.add(aim);
    } else this.buildGun(start.x, start.z, start.heading);
    // One upright sign for every level, with an arrow where the beam must arrive in a set direction.
    const at = ring ? start : level.target;
    this.goal = this.buildTarget(level.id, ring ? start.heading ?? 0 : level.target.heading);
    this.goal.position.set(at.x, 0, at.z);
    this.goal.rotation.y = at.heading ?? 0;
    this.root.add(this.goal);
  }

  buildGun(x, z, heading) {
    const p = this.palette, gun = new THREE.Group();
    const barrel = toon(new THREE.CapsuleGeometry(0.25, 0.5, 6, 20).rotateZ(Math.PI / 2), toonMaterial(p.gun));
    barrel.position.y = BEAM_Y;
    const nose = toon(new THREE.CylinderGeometry(0.15, 0.21, 0.22, 20).rotateZ(-Math.PI / 2), toonMaterial(p.lime));
    nose.position.set(-0.11, BEAM_Y, 0);
    const foot = toon(new RoundedBoxGeometry(0.6, BEAM_Y - 0.12, 0.34, 3, 0.05), toonMaterial(p.stand));
    foot.position.set(-0.6, (BEAM_Y - 0.12) / 2, 0);
    gun.add(barrel, nose, foot);
    gun.position.set(x, 0, z);
    gun.rotation.y = heading;
    this.gun = barrel;
    this.root.add(gun);
  }

  buildKicker(x, z) {
    const p = this.palette, purple = toonMaterial(p.kicker), kicker = new THREE.Group();
    const part = (w, h, d, y, dz, material = purple) => {
      const m = toon(new RoundedBoxGeometry(w, h, d, 3, 0.04), material);
      m.position.set(0, y, dz);
      kicker.add(m);
    };
    part(0.24, 0.12, 0.44, BEAM_Y - 0.3, 0);
    part(0.24, 0.12, 0.44, BEAM_Y + 0.3, 0);
    part(0.24, 0.7, 0.1, BEAM_Y, -0.25);
    part(0.2, BEAM_Y - 0.36, 0.3, (BEAM_Y - 0.36) / 2, 0, toonMaterial(p.stand));
    kicker.position.set(x, 0, z);
    this.root.add(kicker);
  }

  // The target as in version A16.20: a dark round sign with no stand, a ring for
  // each star and a cross on the exact centre.
  buildTarget(levelId, heading) {
    const R = 0.45, goal = new THREE.Group(), face = new THREE.Group();
    this.goalMat = toonMaterial(this.palette.lime);
    const disc = toon(new THREE.CylinderGeometry(R, R, 0.07, 56).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: SIGN.face }), { shadow: false });
    const rim = toon(new THREE.TorusGeometry(R, 0.045, 14, 56).rotateY(Math.PI / 2), this.goalMat, { shadow: false });
    face.add(disc, rim);
    // The front of the sign is its local -x side. faceSign turns the marks round to
    // whichever side the camera sees.
    const marks = new THREE.Group();
    face.add(marks);
    this.signMarks = marks;
    const flat = (geometry, color, order, onTop = false) => {
      const m = new THREE.Mesh(geometry.rotateY(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: !onTop, depthWrite: false }));
      m.position.x = -0.045;
      m.renderOrder = order;
      marks.add(m);
    };
    // One ring that is the same on every level, then one for each star at its real size.
    const stars = [2, 3].map((n) => precisionTier(levelId, n).cm / 100);
    for (const r of [0.33, ...stars]) flat(new THREE.RingGeometry(r - 0.016, r + 0.016, 64), SIGN.mark, 8);
    for (const [w, h] of [[0.26, 0.04], [0.04, 0.26]]) flat(new THREE.PlaneGeometry(w, h), SIGN.cross, 9, true);
    face.position.y = BEAM_Y;
    face.rotation.order = 'YZX';
    this.sign = face;
    goal.add(face);
    // A narrow shadow on the table: the sign floats upright above it.
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2).scale(R, 1, 0.1),
      new THREE.MeshBasicMaterial({ color: this.palette.shadow, transparent: true, opacity: 0.28, depthWrite: false }));
    shadow.position.y = 0.008;
    this.signShadow = shadow;
    goal.add(shadow);
    if (heading !== undefined) {
      const shape = new THREE.Shape([[-1.25, 0.06], [-0.93, 0.06], [-0.93, 0.2], [-0.58, 0], [-0.93, -0.2], [-0.93, -0.06], [-1.25, -0.06]].map(([x, z]) => new THREE.Vector2(x, z)));
      const arrow = toon(new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false }).rotateX(-Math.PI / 2), toonMaterial(this.palette.blue), { outline: false, shadow: false });
      arrow.add(new THREE.LineSegments(new THREE.EdgesGeometry(arrow.geometry), new THREE.LineBasicMaterial({ color: '#27251F' })));
      arrow.position.y = BEAM_Y - 0.08;
      goal.add(arrow);
    }
    return goal;
  }

  // The sign stands upright, square to the arriving beam. Only the 2D view, higher
  // than the 3D camera can tilt, lays it flat so it is not a line.
  faceSign() {
    const tip = THREE.MathUtils.clamp((this.pose.el - MAX_EL) / (VIEWS['2d'].el - MAX_EL), 0, 1);
    const lean = tip * Math.PI / 2;
    this.sign.rotation.set(0, 0, -lean);
    this.signShadow.rotation.y = -Math.PI / 2;
    this.goal.updateMatrixWorld();
    const front = new THREE.Vector3(-1, 0, 0).transformDirection(this.sign.matrixWorld);
    this.signMarks.rotation.y = front.dot(this.camera.getWorldDirection(new THREE.Vector3())) > 0 ? Math.PI : 0;
    this.signShadow.visible = tip < 0.5;
  }

  buildWalls(level) {
    this.walls = level.obstacles.map((o) => {
      const g = new THREE.Group();
      const body = toon(new RoundedBoxGeometry(o.length, 0.95, o.width, 4, 0.1).translate(0, 0.475, 0), toonMaterial(this.palette.wall));
      const cap = toon(new RoundedBoxGeometry(o.length - 0.24, 0.08, o.width - 0.24, 3, 0.04).translate(0, 0.97, 0), toonMaterial(this.palette.wallTop), { outline: false });
      g.add(body, cap);
      g.position.set(o.x, 0, o.z);
      g.rotation.y = o.angle;
      this.root.add(g);
      return { spec: o, g, hit: 0 };
    });
  }

  buildSlots(level) {
    this.slots = level.girders.map((s) => {
      const l = line(this.palette.blue, 3, { dashed: true, dashSize: 0.16, gapSize: 0.12 });
      const a = s.length / 2 + 0.1, b = s.width / 2 + 0.24;
      const g = new THREE.Group();
      g.position.set(s.x, 0, s.z);
      g.rotation.y = s.angle;
      setLine(l, [-a, -b, a, -b, a, b, -a, b, -a, -b], 0.02, 5, 1);
      g.add(l);
      this.root.add(g);
      return { spec: s, g };
    });
  }

  // Plain lines, for players who want no moving light.
  buildBeam() {
    const p = this.palette;
    this.beamGroup = new THREE.Group();
    this.live = {
      core: line(p.blue, 8),
      hidden: line(mix(p.blue, p.yoke, 0.45), 6, BEHIND),
      shadow: line(mix(p.shadow, p.table, 0.82), 8),
    };
    this.beamGroup.add(...Object.values(this.live));
    // Where the beam would go now: dashed, and green when it would pass.
    const dash = { dashed: true, dashSize: 0.26, gapSize: 0.17 };
    this.guide = { core: line(p.guide, 5, dash), hidden: line(p.guide, 4, { ...dash, ...BEHIND, opacity: 0.75 }) };
    this.beamGroup.add(...Object.values(this.guide));
    this.root.add(this.beamGroup);
  }

  setGuide(shot) {
    if (!this.guide) return;
    for (const [name, l] of Object.entries(this.guide)) {
      if (!shot) { l.visible = false; continue; }
      l.material.color.set(shot.kind === 'win' ? this.palette.pass : this.palette.guide);
      setLine(l, shot.pts, BEAM_Y + (name === 'hidden' ? 0.03 : 0.015));
    }
  }

  // Match the magnets on the board to the session.
  sync(session, { instant = false } = {}) {
    this.syncMagnets(session, instant);
    const free = new Set(session.freeSlots());
    for (const s of this.slots) s.g.visible = free.has(s.spec);
    this.setTrails(session);
  }

  syncMagnets(session, instant) {
    const live = new Set();
    let delay = 0;
    for (const m of session.mags) {
      live.add(m.id);
      let view = this.magnets.get(m.id);
      if (!view) {
        view = createMagnet3d(m, this.palette, () => this.landed());
        view.hit.userData.id = m.id;
        view.B = m.B;
        view.side = m.side;
        this.root.add(view.group);
        this.magnets.set(m.id, view);
      }
      view.group.position.set(m.x, 0, m.z);
      view.group.rotation.y = m.angle;
      view.setHalo(session.selected === m.id && session.editable, m.seated === false && !this.level.girders.length);
      if (view.B !== m.B || view.side !== m.side) {
        const crosses = view.side !== m.side;
        const turns = view.setField(m.B, { instant, delay: crosses ? delay : 0, side: m.side });
        if (turns) this.onTurn?.((crosses ? delay : 0) + FLIP_SECONDS);
        if (crosses) delay += 0.07;
        view.B = m.B;
        view.side = m.side;
      }
    }
    for (const [id, view] of this.magnets) if (!live.has(id)) { view.dispose(); this.magnets.delete(id); }
  }

  landed() {
    this.shake = 1;
    this.onThud();
  }

  finishFlips() { for (const m of this.magnets.values()) m.finish(); }

  // The shot just fired is drawn solid while the magnets still stand as they did for it.
  // Before it, only the last two fired shots stay, as faint shadows. They make way for
  // the beam while it flies. Round the ring every shot takes
  // nearly the same way, so shadows would only hide the guide line: level 4 has none.
  setTrails(session) {
    const flying = session.phase === 'fly', over = session.phase === 'win' || session.phase === 'stage';
    const shots = session.shots.filter((s) => s.stage === session.stage);
    const fresh = !flying && !!shots.length && sameSetting(shots.at(-1), session.mags);
    const key = `${session.stage}:${shots.at(-1)?.no ?? 0}:${fresh}:${session.phase}`;
    if (key === this.trailKey && this.trails.length) return;
    this.trailKey = key;
    for (const t of this.trails) for (const l of t.lines) { l.removeFromParent(); l.geometry.dispose(); l.material.dispose(); }
    this.trails = over || flying ? [] : trailsOf(shots, fresh, this.level.goalType === 'ring' ? 0 : SHADOWS).map(({ shot, age }) => {
      const current = age === 0;
      const color = current ? (shot.kind === 'win' ? this.palette.blue : this.palette.red) : mix(this.palette.guide, this.palette.table, age === 1 ? 0.5 : 0.76);
      const solid = line(color, current ? 6 : 8 - age), through = line(mix(color, this.palette.yoke, 0.5), current ? 5 : 4, BEHIND);
      const lines = [solid, through];
      for (const l of lines) { setLine(l, shot.pts, BEAM_Y - 0.01 * age + (l === through ? 0.03 : 0)); this.beamGroup.add(l); }
      if (current) {
        const shade = line(mix(this.palette.shadow, this.palette.table, 0.85), 7);
        setLine(shade, shot.pts, 0.012);
        this.beamGroup.add(shade);
        lines.push(shade);
      }
      return { shot, age, lines };
    });
    if (!flying && !over) this.hideLive();
  }

  hideLive() {
    for (const l of Object.values(this.live)) l.visible = false;
  }

  drawLive(shot) {
    setLine(this.live.core, shot.pts, BEAM_Y);
    setLine(this.live.hidden, shot.pts, BEAM_Y + 0.03);
    setLine(this.live.shadow, shot.pts, 0.012);
  }

  playShot(shot, { speed = 1, instant = false, onDone }) {
    this.finishFlips();
    this.won = null;
    const delay = instant ? 0 : this.injection ? INJECTION.seconds : 0.18;
    this.flight = { shot, at: instant ? shot.length : 0, speed, onDone, wait: delay, delay };
    if (!instant) this.fx.begin(shot, this.fxFor(shot));
    this.recoil = instant ? 0 : 1;
  }

  // What stops the light of a shot: walls and yokes.
  solids(shot) { return [...this.level.obstacles, ...shot.magnets.map(yokeBox)]; }
  fxFor(shot) { return { path: this.injection, speed: SHOT_SPEED[this.level.goalType], solids: this.solids(shot) }; }

  setSpeed(speed) { if (this.flight) this.flight.speed = speed; }

  stopShot() {
    this.flight = this.won = null;
    this.fx.clear();
    if (this.live) this.hideLive();
  }

  fly(dt) {
    const f = this.flight;
    if (!f) return;
    if (f.wait > 0) { f.wait -= dt * f.speed; return; }
    f.at = Math.min(f.shot.length, f.at + dt * f.speed * SHOT_SPEED[this.level.goalType]);
    if (f.at < f.shot.length) return;
    this.flight = null;
    this.arrive(f.shot);
    f.onDone();
  }

  arrive(shot) {
    if (shot.kind === 'win') { this.cheer = 1; this.showWin(shot, true); }
    const [x, z] = shot.end;
    if (shot.kind === 'yoke') {
      const i = shot.magnets.findIndex((m) => hitsYoke([yokeBox(m)], x, z)), { x: mx, z: mz } = shot.magnets[i];
      const view = [...this.magnets.values()].find(({ group: { position: p } }) => p.x === mx && p.z === mz);
      if (!this.calm) { view?.knock(); this.fx.addWave(x, z, 1.4, '#FF9A1F', this.fx.waveShape.ring); }
      this.shake = 0.6;
    }
    if (shot.kind === 'wall') {
      const wall = this.walls.toSorted((a, b) => Math.hypot(a.spec.x - x, a.spec.z - z) - Math.hypot(b.spec.x - x, b.spec.z - z))[0];
      if (wall) wall.hit = 1;
      this.shake = 0.6;
    }
  }

  // The winning beam stays on until the next step.
  showWin(shot, burst) {
    this.won = shot;
    if (this.calm) { // No moving light: the line and the forces only.
      this.drawLive(shot);
      this.fx.clear();
      this.fx.shot = shot;
      this.fx.buildForces(this.level.goalType === 'ring');
      this.fx.heldFor = 99;
      return;
    }
    if (this.fx.shot !== shot) this.fx.begin(shot, this.fxFor(shot));
    const { x, z } = this.level.target ?? this.level.start;
    this.fx.hold({ x, z, ring: this.level.goalType === 'ring', burst });
  }

  setView(view) {
    if (view === this.view) return;
    this.view = view;
    this.resetView();
  }
  get startSpin() { return this.view === '3d' && !this.titleRing ? (this.close ? START_SPIN_LOW : START_SPIN)[this.level?.id] ?? 0 : 0; }
  resetView() { this.zoomBy = 1; this.spin = this.startSpin; this.tilt = 0; this.pan = { x: 0, z: 0 }; }
  // Has the player moved the view away from where the level starts?
  get viewMoved() {
    return Math.abs(this.spin - this.startSpin) > 0.02 || Math.abs(this.tilt) > 0.02 || Math.abs(this.zoomBy - 1) > 0.02 || Math.hypot(this.pan.x, this.pan.z) > 0.05;
  }
  // Turn the view round the table, and tip it in 3D.
  orbit(dx, dy = 0) {
    this.spin -= dx * 0.006;
    if (this.view === '3d' && !this.titleRing) this.tilt = THREE.MathUtils.clamp(this.tilt + dy * 0.006, 0.3 - VIEWS['3d'].el, MAX_EL - VIEWS['3d'].el);
  }
  // Slide the table so that the point under the pointer stays under it.
  drag(fromX, fromY, toX, toY) {
    const a = this.ground(fromX, fromY, 0), b = this.ground(toX, toY, 0);
    if (!a || !b) return;
    const { minX, maxX, minZ, maxZ } = this.level.bounds;
    const w = (maxX - minX) * 0.6, d = (maxZ - minZ) * 0.6;
    this.pan.x = THREE.MathUtils.clamp(this.pan.x + a[0] - b[0], -w, w);
    this.pan.z = THREE.MathUtils.clamp(this.pan.z + a[1] - b[1], -d, d);
    this.updateCamera(0);
  }
  zoom(factor) { this.zoomBy = Math.max(0.7, Math.min(2.4, this.zoomBy * factor)); }

  resize(width, height, scale) {
    this.size = { width, height, scale };
    this.renderer.setSize(width, height, false);
    this.snapCamera = true;
  }

  // Everything the player has to see, as seen along the view: its middle and half its size.
  closeUp(ca, sa, se) {
    const { start, target, obstacles, girders, preplaced } = this.level, u = [], v = [];
    const add = (x, z, r) => { const a = x * ca - z * sa, b = (x * sa + z * ca) * se; u.push(a - r, a + r); v.push(b - r - 0.4, b + r); };
    add(start.x, start.z, 0.8);
    if (target) add(target.x, target.z, 0.9);
    if (this.injection) add(...this.injection[0], 0.8);
    for (const o of [...obstacles, ...girders, ...preplaced]) add(o.x, o.z, Math.max(o.length, o.width) / 2);
    const mid = (list) => (Math.min(...list) + Math.max(...list)) / 2, half = (list) => (Math.max(...list) - Math.min(...list)) / 2;
    const a = mid(u), b = mid(v) / se;
    return { cx: a * ca + b * sa, cz: b * ca - a * sa, w: half(u), h: half(v) };
  }

  // Fit the whole table into the free area between the panels.
  updateCamera(dt) {
    // The ring's table reaches far beyond the ring; it may run off the screen.
    const ring = this.level.goalType === 'ring', b = !ring ? this.level.bounds : this.view === '2d' && !this.titleRing ? RING_FRAME_2D : RING_FRAME;
    const { width, height, scale } = this.size, goal = VIEWS[this.titleRing ? '3d' : this.view];
    const p = this.pose, k = this.snapCamera || this.calm ? 1 : 1 - Math.exp(-dt * 7);
    this.snapCamera = false;
    p.az += (goal.az + (this.spin ?? 0) - p.az) * k;
    p.el += (goal.el + (this.titleRing ? 0 : this.tilt) - p.el) * k;
    const pads = Object.fromEntries(Object.entries(this.pads).map(([key, v]) => [key, v * scale]));
    const freeW = width - pads.left - pads.right, freeH = height - pads.top - pads.bottom;
    let cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    const ca = Math.cos(p.az), sa = Math.sin(p.az), se = Math.sin(p.el);
    let w = 0, h = 0;
    for (const x of [b.minX - 0.4, b.maxX + 0.4]) for (const z of [b.minZ - 0.4, b.maxZ + 0.4]) {
      w = Math.max(w, Math.abs((x - cx) * ca - (z - cz) * sa));
      h = Math.max(h, Math.abs(((x - cx) * sa + (z - cz) * ca) * se));
    }
    // A round table stays one size, in one place, while it turns.
    if (this.titleRing) { cx = cz = 0; w = TITLE_RADIUS; h = TITLE_RADIUS * se; }
    if (this.close && this.view === '3d' && !this.titleRing) ({ cx, cz, w, h } = this.closeUp(ca, sa, se));
    const zoom = Math.min(freeW / (2 * w), freeH / (2 * h + 0.7)) * this.zoomBy;
    p.zoom += (zoom - p.zoom) * k;
    this.moving = Math.abs(goal.el + this.tilt - p.el) > 0.004 || Math.abs(goal.az + this.spin - p.az) > 0.004 || Math.abs(zoom / p.zoom - 1) > 0.004;
    const ox = pads.left + freeW / 2 - width / 2, oy = pads.top + freeH / 2 - height / 2;
    p.ox = (p.ox ?? ox) + (ox - (p.ox ?? ox)) * k;
    p.oy = (p.oy ?? oy) + (oy - (p.oy ?? oy)) * k;
    const c = this.camera;
    c.left = (-width / 2 - p.ox) / p.zoom;
    c.right = (width / 2 - p.ox) / p.zoom;
    c.top = (height / 2 + p.oy) / p.zoom;
    c.bottom = (-height / 2 + p.oy) / p.zoom;
    const jolt = this.calm ? 0 : Math.sin(this.shake * 24) * this.shake * 0.04;
    const ce = Math.cos(p.el);
    const lx = cx + this.pan.x, lz = cz + this.pan.z;
    c.position.set(lx + 40 * ce * sa, 0.2 + jolt + 40 * se, lz + 40 * ce * ca);
    c.up.set(-sa, 0, -ca);
    if (p.el < 1.5) c.up.set(0, 1, 0);
    c.lookAt(lx, 0.2 + jolt, lz);
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    outlineWidth.value = (1.9 * Math.max(0.8, scale)) / p.zoom;
  }

  // World position to layout pixels of the interface layer.
  project(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera), { width, height, scale } = this.size;
    return [((v.x + 1) / 2) * width / scale, ((1 - v.y) / 2) * height / scale];
  }

  magnetBox(id) {
    const view = this.magnets.get(id);
    if (!view) return null;
    const { x, z } = view.group.position, { width, depth } = view.hit.geometry.parameters;
    return this.boxOnScreen({ x, z, angle: view.group.rotation.y, length: width, width: depth }, MAGNET_TOP);
  }

  // The rectangle that a box standing on the table covers on the screen.
  boxOnScreen({ x, z, angle: a, length, width }, height) {
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    for (const u of [-1, 1]) for (const w of [-1, 1]) for (const y of [0, height]) {
      const lx = u * length / 2, lz = w * width / 2;
      const [px, py] = this.project(x + lx * Math.cos(a) + lz * Math.sin(a), y, z - lx * Math.sin(a) + lz * Math.cos(a));
      left = Math.min(left, px); right = Math.max(right, px); top = Math.min(top, py); bottom = Math.max(bottom, py);
    }
    return { left, right, top, bottom, x: (left + right) / 2, y: (top + bottom) / 2 };
  }

  aim(clientX, clientY) {
    const { width, height } = this.size;
    this.ray.setFromCamera(new THREE.Vector2((clientX / width) * 2 - 1, 1 - (clientY / height) * 2), this.camera);
  }
  pick(clientX, clientY) {
    this.aim(clientX, clientY);
    return this.ray.intersectObjects([...this.magnets.values()].map((m) => m.hit), false)[0]?.object.userData.id ?? null;
  }
  ground(clientX, clientY, y = 0.3) {
    this.aim(clientX, clientY);
    const p = this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), new THREE.Vector3());
    return p && [p.x, p.z];
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this.tick);
  }
  stop() { this.running = false; }
  tick(now) {
    if (!this.running) return;
    this.frame(Math.max(0, Math.min(0.05, (now - this.last) / 1000)));
    this.last = now;
    requestAnimationFrame(this.tick);
  }

  frame(dt) {
    if (!this.level || !this.size) return;
    this.time += dt;
    const time = this.calm ? 0 : this.time;
    if (this.titleRing) this.turnTitle(dt);
    else this.playFrame(dt);
    this.updateCamera(dt);
    if (!this.titleRing) this.faceSign();
    for (const m of this.magnets.values()) m.update(dt, time, this.pose.az);
    this.fx.update(dt, this.calm ? null : this.flight, this.pose.zoom * this.renderer.getPixelRatio());
    this.setLights(this.titleRing ? 0 : this.fx.dim); // The title page stays bright.
    this.renderer.render(this.scene, this.camera);
    this.onFrame();
  }

  turnTitle(dt) {
    if (!this.calm && !this.dragged) this.spin += dt * TURN_SPEED;
  }

  playFrame(dt) {
    this.fly(dt);
    this.shake = Math.max(0, this.shake - dt * 3.5);
    this.recoil = Math.max(0, (this.recoil ?? 0) - dt * 3);
    this.gun.position.x = -0.6 - Math.sin(this.recoil * Math.PI) * 0.12;
    this.cheer = Math.max(0, (this.cheer ?? 0) - dt * 0.8);
    this.goal.scale.setScalar(1 + (this.calm ? 0 : Math.sin(this.cheer * Math.PI * 4) * this.cheer * 0.14));
    this.goalMat.emissive.set(this.palette.lime);
    this.goalMat.emissiveIntensity = this.won ? 0.8 * this.fx.dim : 0;
    for (const w of this.walls) {
      w.hit = Math.max(0, w.hit - dt * 3);
      w.g.position.x = w.spec.x + Math.sin(w.hit * 30) * w.hit * 0.06;
    }
  }
}

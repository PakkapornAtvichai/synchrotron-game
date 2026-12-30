// The light show of a shot: the lab lights go down, the beam glows and photons
// leave it along the tangent. Only for show; the shot itself comes from shots.js.
import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { BEAM_Y, MAGNET_TOP } from './magnet3d.js';
import { rayLength } from './solids.js';

const ADD = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
const MAX_DOTS = 2600;
const STRIDE = 4;          // Points of a shot per drawn line segment.
const EMIT = 0.16;         // Metres of curved path between two photons.
const PHOTON = { life: 0.95, tail: 5, gap: 0.13, size: 0.5 };
const WAVE_SECONDS = 0.9;
const PULSES = 4;          // Places that keep sending photons behind the win card.
const BUNCH = 0.8;         // Metres between two electron bunches on the beam.
const SEQUENCE = 1.6;      // Seconds of win burst before the forces are shown.

// colour, width, opacity
const BEAM = [
  ['#0A5CFF', 15, 0.07], ['#0A5CFF', 11, 0.08], ['#0F86FF', 8, 0.12], 
  ['#25B0FF', 4, 0.45], ['#9BE6FF', 2.2, 0.8], ['#FFFFFF', 1, 0.9],
];
const INJECTION = [['#19A8FF', 16, 0.4], ['#8FE0FF', 6, 0.9], ['#FFFFFF', 2.4, 1]];

function softDot() {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 64;
  const g = tile.getContext('2d'), glow = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [at, alpha] of [[0, 1], [0.22, 0.75], [0.5, 0.2], [1, 0]]) glow.addColorStop(at, `rgba(255,255,255,${alpha})`);
  g.fillStyle = glow;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(tile);
}

function forceBadge() {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 64;
  const g = tile.getContext('2d');
  g.fillStyle = '#14283A';
  g.strokeStyle = '#DCF796';
  g.lineWidth = 5;
  g.beginPath(); g.arc(32, 32, 28, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = '#DCF796';
  g.font = '700 40px Kanit, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('F', 32, 35);
  const texture = new THREE.CanvasTexture(tile);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Where the electrons are being turned, read from the flown path: the force
// points the way the direction of flight is changing.
export function forceSamples({ pts, field }, places) {
  const last = pts.length / 2 - 1, at = (i) => Math.max(0, Math.min(last, i));
  const heading = (i) => {
    const x = pts[at(i + 2) * 2] - pts[at(i - 2) * 2], z = pts[at(i + 2) * 2 + 1] - pts[at(i - 2) * 2 + 1], d = Math.hypot(x, z) || 1;
    return [x / d, z / d];
  };
  const samples = [];
  for (let i = 0; i <= last; i++) {
    if (!field[i]) continue;
    let end = i;
    while (end < last && field[end + 1]) end++;
    for (const place of end - i > 12 ? places : []) {
      const k = Math.round(i + (end - i) * place);
      const before = heading(k - 4), after = heading(k + 4), x = after[0] - before[0], z = after[1] - before[1], d = Math.hypot(x, z);
      if (d > 1e-4) samples.push({ x: pts[k * 2], z: pts[k * 2 + 1], fx: x / d, fz: z / d });
    }
    i = end;
  }
  return samples;
}

const emptyLine = () => new LineGeometry().setPositions([0, 0, 0, 0, 0, 0]);

export class Fx {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);
    const layer = ([color, linewidth, opacity]) => {
      const l = new Line2(emptyLine(), new LineMaterial({ color, linewidth, opacity, ...ADD }));
      l.frustumCulled = false;
      l.visible = false;
      this.group.add(l);
      return l;
    };
    this.beam = [...BEAM.map(layer), layer(['#0B5BFF', 60, 0.07])];
    this.beam.at(-1).position.y = 0.03 - BEAM_Y; // Light on the table.
    this.injection = INJECTION.map(layer);

    const geometry = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['color', 3], ['size', 1]]) {
      geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(MAX_DOTS * size), size).setUsage(THREE.DynamicDrawUsage));
    }
    this.dots = new THREE.Points(geometry, new THREE.ShaderMaterial({
      ...ADD, vertexColors: true, uniforms: { dot: { value: softDot() }, pixels: { value: 1 }, paint: { value: 0 } },
      vertexShader: `attribute float size; uniform float pixels; varying vec3 tint;
        void main() { tint = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * pixels; }`,
      fragmentShader: `uniform sampler2D dot; uniform float paint; varying vec3 tint;
        void main() {
          float a = texture2D(dot, gl_PointCoord).a;
          gl_FragColor = paint > 0.5 ? vec4(tint * a, a * max(tint.r, max(tint.g, tint.b)))
            : vec4(tint * a + vec3(1.0) * pow(a, 5.0) * max(tint.r, tint.b) * 0.8, a);
        }`,
    }));
    this.dots.frustumCulled = false;
    this.dots.renderOrder = 5;
    this.group.add(this.dots);
    // The beam seen faintly through a pole that hides it: one even line. "Max"
    // blending keeps the joints of its pieces from showing as beads.
    this.inside = new LineSegments2(new LineSegmentsGeometry().setPositions([0, 0, 0, 0, 0, 0]), new LineMaterial({
      color: '#7CCBF2', linewidth: 4, transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation,
    }));
    this.inside.frustumCulled = false;
    this.inside.renderOrder = 6;
    this.group.add(this.inside);
    this.forces = new THREE.Group();
    this.group.add(this.forces);
    this.badge = forceBadge();
    const shape = new THREE.Shape([[0, 0.035], [0.36, 0.035], [0.36, 0.11], [0.6, 0], [0.36, -0.11], [0.36, -0.035], [0, -0.035]].map(([x, y]) => new THREE.Vector2(x, y)));
    this.arrowShape = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
    this.arrowEdge = new THREE.BufferGeometry().setFromPoints(shape.getPoints().map(({ x, y }) => new THREE.Vector3(x, 0, -y)));
    this.tint = new THREE.Color();
    this.waveShape = { ring: new THREE.RingGeometry(0.82, 1, 96), thin: new THREE.RingGeometry(0.9, 1, 96) };
    this.waves = [];
    this.photons = [];
    this.dim = 0;
    this.clear();
  }

  // Forget the shot. The lights come back by themselves.
  clear() {
    this.shot = null;
    this.held = false;
    this.photons.length = 0;
    this.heldFor = 0;
    this.inside.visible = false;
    for (const arrow of this.forces.children) for (const part of arrow.children) part.material.dispose();
    this.forces.clear();
    for (const w of this.waves) this.removeWave(w);
    this.waves = [];
    for (const l of [...this.beam, ...this.injection]) l.visible = false;
  }

  begin(shot, { path = null, speed, soft = false, paint = false, solids = [] }) {
    this.clear();
    this.setPaint(paint);
    this.solids = solids;
    this.shot = shot;
    this.soft = soft; // The title page: a lighter beam, fewer photons, no table light.
    this.beam.forEach((l, i) => { l.material.linewidth = (i < BEAM.length ? BEAM[i][1] : 32) * (soft ? 1.1 : 1); });
    const xyz0 = [];
    this.insideAt = [];
    for (let i = 0; i + STRIDE < shot.pts.length / 2; i += STRIDE) {
      if (!shot.field[i] && !shot.field[i + STRIDE]) continue;
      for (const k of [i, i + STRIDE]) xyz0.push(shot.pts[k * 2], BEAM_Y, shot.pts[k * 2 + 1]);
      this.insideAt.push(i + STRIDE);
    }
    this.inside.geometry.dispose();
    this.inside.geometry = new LineSegmentsGeometry().setPositions(xyz0.length ? xyz0 : [0, 0, 0, 0, 0, 0]);
    this.speed = speed;
    this.path = path;
    this.emitted = 0;
    this.setBeam(shot.pts);
    if (path) {
      const xyz = [];
      for (let i = 0; i <= 24; i++) xyz.push(...this.onPath(i / 24));
      this.setGeometry(this.injection, xyz);
    }
  }

  // Added light turns white on a pale floor, so there the beam is painted over it.
  setPaint(paint) {
    for (const l of this.beam) l.material.blending = paint ? THREE.NormalBlending : THREE.AdditiveBlending;
    const { material } = this.dots;
    if (material.premultipliedAlpha === paint) return;
    Object.assign(material, { blending: paint ? THREE.NormalBlending : THREE.AdditiveBlending, premultipliedAlpha: paint, needsUpdate: true });
    material.uniforms.paint.value = paint ? 1 : 0;
  }

  setGeometry(layers, xyz) {
    layers[0].geometry.dispose();
    const geometry = new LineGeometry().setPositions(xyz);
    for (const l of layers) l.geometry = geometry;
  }

  setBeam(pts, close = false) {
    const xyz = [], n = pts.length / 2;
    for (let i = 0; i < n - 1; i += STRIDE) xyz.push(pts[i * 2], BEAM_Y, pts[i * 2 + 1]);
    xyz.push(pts[n * 2 - 2], BEAM_Y, pts[n * 2 - 1]);
    if (close) xyz.push(pts[0], BEAM_Y, pts[1]);
    this.setGeometry(this.beam, xyz);
    this.segments = xyz.length / 3 - 1;
  }

  // From the gun to the kicker, then onto the orbit.
  onPath(k) {
    const [gun, kicker, orbit] = this.path;
    const first = Math.hypot(kicker[0] - gun[0], kicker[1] - gun[1]), second = Math.hypot(orbit[0] - kicker[0], orbit[1] - kicker[1]);
    const d = k * (first + second), [a, b, f] = d < first ? [gun, kicker, d / first] : [kicker, orbit, (d - first) / second];
    return [a[0] + (b[0] - a[0]) * f, BEAM_Y, a[1] + (b[1] - a[1]) * f];
  }

  // Index of a stored point at a distance along the shot.
  indexAt(distance) {
    const last = this.shot.pts.length / 2 - 1;
    return Math.max(1, Math.min(last, Math.floor((distance / this.shot.length) * last)));
  }

  emit(i, speed) {
    const { pts, field } = this.shot;
    if (!field[i]) return;
    const x = pts[i * 2], z = pts[i * 2 + 1], dx = x - pts[i * 2 - 2], dz = z - pts[i * 2 - 1], d = Math.hypot(dx, dz) || 1;
    const ux = dx / d, uz = dz / d;
    this.photons.push({ x, z, ux, uz, speed, age: 0, stop: rayLength(x, z, ux, uz, this.solids) });
  }

  addWave(x, z, size, color, shape) {
    const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, ...ADD }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.05, z);
    this.group.add(mesh);
    this.waves.push({ mesh, size, age: 0 });
  }
  removeWave({ mesh }) { mesh.removeFromParent(); mesh.material.dispose(); }

  // Arrows on top of each magnet, clear of the pole letter in its middle.
  buildForces(ring) {
    const flat = (mesh, order) => { mesh.renderOrder = order; return mesh; };
    const look = (color) => ({ color, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
    for (const { x, z, fx, fz } of forceSamples(this.shot, ring ? [0.2] : [0.17, 0.83])) {
      const arrow = new THREE.Group();
      const badge = flat(new THREE.Sprite(new THREE.SpriteMaterial({ map: this.badge, transparent: true, depthTest: false, depthWrite: false })), 12);
      badge.scale.setScalar(0.32);
      badge.position.x = -0.12;
      arrow.add(flat(new THREE.Mesh(this.arrowShape, new THREE.MeshBasicMaterial(look('#14283A'))), 10),
        flat(new THREE.LineLoop(this.arrowEdge, new THREE.LineBasicMaterial(look('#DCF796'))), 11), badge);
      arrow.position.set(x, MAGNET_TOP + 0.14, z);
      arrow.rotation.y = Math.atan2(-fz, fx);
      this.forces.add(arrow);
    }
  }

  // The target is reached: a burst of light, then the beam keeps running.
  hold({ x, z, ring, burst = true, forces = true }) {
    if (forces) this.buildForces(ring);
    this.held = true;
    this.lap = 0;
    this.emitted = 0;
    this.setBeam(this.shot.pts, ring);
    if (!burst) return;
    this.addWave(x, z, 4, '#C4D600', this.waveShape.ring);
    if (ring) this.addWave(0, 0, 11, '#2F9BFF', this.waveShape.thin);
    for (let i = 4; i < this.shot.pts.length / 2; i += 12) this.emit(i, this.speed);
  }

  dot(x, y, z, size, color, strength) {
    if (this.count >= MAX_DOTS) return;
    const { position, color: tints, size: sizes } = this.dots.geometry.attributes;
    this.tint.set(color).multiplyScalar(strength);
    position.setXYZ(this.count, x, y, z);
    tints.setXYZ(this.count, this.tint.r, this.tint.g, this.tint.b);
    sizes.setX(this.count++, size);
  }

  // `flight` is the shot in the air, if any: { at, wait, delay, speed }.
  update(dt, flight, pixelsPerMetre) {
    const lit = !!flight || this.held;
    const goal = lit ? 1 : 0;
    this.dim += (goal - this.dim) * (1 - Math.exp(-dt * (lit ? 9 : 3)));
    if (Math.abs(goal - this.dim) < 0.002) this.dim = goal;
    this.count = 0;
    if (this.shot && lit) this.drawBeam(dt, flight);
    else for (const l of [...this.beam, ...this.injection]) l.visible = false;
    if (this.held) this.heldFor += dt;
    this.showForces();
    this.inside.visible = !!this.shot && lit && !(flight?.wait > 0);
    this.drawPhotons(dt * (flight?.speed ?? 1));
    for (const w of this.waves) {
      w.age += dt / WAVE_SECONDS;
      const k = Math.min(1, w.age);
      w.mesh.scale.setScalar(0.3 + w.size * (1 - (1 - k) ** 3));
      w.mesh.material.opacity = (1 - k) * 0.9;
      if (k >= 1) this.removeWave(w);
    }
    this.waves = this.waves.filter((w) => w.age < 1);
    const { geometry, material } = this.dots;
    this.dots.visible = this.count > 0;
    geometry.setDrawRange(0, this.count);
    for (const a of Object.values(geometry.attributes)) a.needsUpdate = true;
    material.uniforms.pixels.value = pixelsPerMetre;
  }

  // The forces appear once the burst of the win is over.
  showForces() {
    const k = Math.max(0, Math.min(1, (this.heldFor - SEQUENCE) * 2.5));
    this.forces.visible = k > 0;
    this.forces.children.forEach((arrow) => arrow.scale.setScalar(0.4 + 0.6 * k));
  }

  // Bunches of electrons along the beam, from `from` metres every BUNCH metres.
  drawBunches(from, to) {
    for (let d = from; d < to; d += BUNCH) {
      const i = this.indexAt(d), x = this.shot.pts[i * 2], z = this.shot.pts[i * 2 + 1];
      this.dot(x, BEAM_Y, z, 0.9, '#5CCBFF', 1);
      this.dot(x, BEAM_Y, z, 0.36, '#FFFFFF', 1);
    }
  }

  drawBeam(dt, flight) {
    const { pts, length } = this.shot, waiting = flight?.wait > 0;
    const shown = flight ? Math.floor((flight.at / length) * (pts.length / 2 - 1) / STRIDE) : this.segments;
    for (const l of this.beam) { l.visible = !waiting && shown > 0; }
    if (this.soft) this.beam.at(-1).visible = false;
    this.beam[0].geometry.instanceCount = Math.min(this.segments, shown);
    if (this.path) this.drawInjection(flight);
    if (waiting) return;
    const head = flight ? this.indexAt(flight.at) : pts.length / 2;
    this.inside.geometry.instanceCount = this.insideAt.filter((i) => i <= head).length;
    if (flight) {
      this.drawBunches(flight.at % BUNCH, flight.at);
      const i = this.indexAt(flight.at);
      this.dot(pts[i * 2], BEAM_Y, pts[i * 2 + 1], 1.9, '#5CCBFF', 1);
      this.dot(pts[i * 2], BEAM_Y, pts[i * 2 + 1], 0.7, '#FFFFFF', 1);
      for (; this.emitted < flight.at; this.emitted += EMIT) this.emit(this.indexAt(this.emitted), this.speed);
      return;
    }
    this.lap += dt * this.speed;
    this.drawBunches(this.lap % BUNCH, length);
    const due = this.lap - this.emitted > (this.soft ? 0.45 : EMIT);
    if (due) this.emitted = this.lap;
    for (let p = 0; p < PULSES; p++) {
      const i = this.indexAt((this.lap + (p / PULSES) * length) % length);
      if (due) this.emit(i, this.speed);
    }
  }

  drawInjection(flight) {
    const reached = flight ? Math.min(1, 1 - Math.max(0, flight.wait) / flight.delay) : 1;
    const strength = flight ? Math.max(0.25, 1 - flight.at / 6) : 0.25;
    this.injection.forEach((l, i) => { l.visible = reached > 0.02; l.material.opacity = INJECTION[i][2] * strength; });
    this.injection[0].geometry.instanceCount = Math.max(1, Math.round(reached * 24));
    if (!flight) return;
    const [gun, kicker] = this.path;
    if (flight.wait > 0) {
      this.dot(...this.onPath(reached), 1.5, '#4FC3FF', 1);
      this.dot(gun[0], BEAM_Y, gun[1], 2.2, '#4FC3FF', 1 - reached);
    } else if (flight.at < 3) this.dot(kicker[0], BEAM_Y, kicker[1], 2.6, '#A77BFF', 1 - flight.at / 3);
  }

  // A photon keeps the direction the electron had, at the speed of the beam, until
  // a yoke or a wall swallows it.
  drawPhotons(dt) {
    for (const p of this.photons) {
      p.age += dt;
      const strength = Math.min(1, Math.max(0, 1 - p.age / PHOTON.life) * 1.6), far = p.speed * p.age;
      for (let j = 0; j < PHOTON.tail && far >= j * PHOTON.gap; j++) {
        const d = far - j * PHOTON.gap;
        if (d > p.stop) continue;
        const after = this.heldFor > SEQUENCE && !this.soft; // Pale yellow light, as in the clip of A16.20.
        const color = j ? (after ? '#FFE27A' : '#FF9A1F') : after ? '#FFF7C4' : '#FFD75A';
        this.dot(p.x + p.ux * d, BEAM_Y, p.z + p.uz * d, PHOTON.size * (after ? 1.35 : 1) * (1 - j * 0.16), color, strength * (1 - j * 0.19));
      }
    }
    this.photons = this.photons.filter((p) => p.age < PHOTON.life && p.speed * p.age < p.stop + PHOTON.tail * PHOTON.gap);
  }
}

// The C-shaped dipole as Yoko drew it: navy yoke, a copper coil round the middle
// of each pole and coloured poles. The whole body turns over when the field
// changes direction, so the yoke is always on the outside of the curve.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { flipEase, flipLift, flipTarget, FLIP_SECONDS } from './flip.js';
import { YOKE, YOKE_CLEARANCE, YOKE_TRIM } from './solids.js';
import { toon, toonMaterial, disposeTree } from './toon.js';

export const BEAM_Y = 0.84;
const BASE = 0.08, GAP = 0.31, POLE = 0.45, COIL = 0.13;
const HALF = GAP + POLE; // Centre of the gap to the outer face.
export const MAGNET_TOP = BEAM_Y + HALF;
const COLORS = { N: '#E8434F', S: '#1D9AD0', off: '#A9B0A8', yoke: '#4C5F82', coil: '#E6BF7E' };
const ARROWS = 5;

const box = (w, h, d, x, y, z, r = 0.05) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, h / 2.01, w / 2.01, d / 2.01)).translate(x, y, z);

function letterTexture(letter) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 128;
  const g = tile.getContext('2d');
  g.font = '700 104px Kanit, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffffff';
  g.strokeStyle = '#27251F';
  g.lineWidth = 12;
  g.lineJoin = 'round';
  g.strokeText(letter, 64, 70);
  g.fillText(letter, 64, 70);
  const texture = new THREE.CanvasTexture(tile);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// A flat racetrack with rounded corners: one winding of the coil.
function coilGeometry(halfLength, halfWidth, band, height) {
  const outline = (path, l, w, r) => {
    path.moveTo(-l + r, -w);
    path.absarc(l - r, -w + r, r, -Math.PI / 2, 0);
    path.absarc(l - r, w - r, r, 0, Math.PI / 2);
    path.absarc(-l + r, w - r, r, Math.PI / 2, Math.PI);
    path.absarc(-l + r, -w + r, r, Math.PI, Math.PI * 1.5);
    return path;
  };
  const shape = outline(new THREE.Shape(), halfLength, halfWidth, 0.1);
  shape.holes.push(outline(new THREE.Path(), halfLength - band, halfWidth - band, 0.03));
  const bevel = 0.03;
  return new THREE.ExtrudeGeometry(shape, {
    depth: height - 2 * bevel, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 4, curveSegments: 8,
  }).translate(0, 0, bevel - height / 2).rotateX(-Math.PI / 2);
}

export function createMagnet3d({ length: L, width: W, B = 0, side = 1 }, palette, onLand = () => {}) {
  const reach = W / 2 + YOKE, footprint = W + 2 * YOKE;
  const group = new THREE.Group();
  const body = new THREE.Group();
  const base = toon(box(L - 0.06, BASE, footprint + 0.04, 0, BASE / 2, 0, 0.03), toonMaterial(COLORS.yoke));
  const halo = new THREE.Mesh(box(L + 0.44, 0.03, footprint + 0.38, 0, 0.016, 0, 0.014), new THREE.MeshBasicMaterial({ color: palette.blue }));
  halo.visible = false;
  group.add(halo, base, body);

  // A field up (B > 0) bends the beam towards -z, so the yoke stands at +z.
  // Seen from the outside it becomes a clear plate, or it would hide the poles.
  const wall = [L - YOKE_TRIM, 2 * HALF, YOKE], wallZ = W / 2 + YOKE_CLEARANCE + YOKE / 2;
  const wallGeo = box(...wall, 0, 0, wallZ, 0.03);
  const solid = toon(wallGeo, toonMaterial(COLORS.yoke));
  const clear = new THREE.Group();
  clear.add(
    new THREE.Mesh(wallGeo, new THREE.MeshBasicMaterial({ color: COLORS.yoke, transparent: true, opacity: 0.15, depthWrite: false })),
    new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(...wall).translate(0, 0, wallZ)),
      new THREE.LineBasicMaterial({ color: palette.dark ? '#9FB2D6' : COLORS.yoke }),
    ),
  );
  body.add(solid, clear);

  const coilMat = toonMaterial(COLORS.coil);
  for (const y of [-1, 1]) {
    body.add(toon(coilGeometry(L / 2 - 0.02, W / 2 + 0.06, 0.14, COIL).translate(0, y * (GAP + POLE / 2), 0), coilMat));
  }

  // Poles belong to the body. With current one way the upper face is S; turning
  // the body over brings N to the top, so no recolouring is needed. The sides are
  // darker than the faces, which makes the thickness visible.
  const poles = {};
  const letters = { N: letterTexture('N'), S: letterTexture('S') };
  for (const [name, y] of [['N', -1], ['S', 1]]) {
    const sides = toonMaterial(COLORS.off), face = toonMaterial(COLORS.off);
    body.add(
      toon(box(L - 0.2, POLE - 0.02, W, 0, y * (GAP + POLE / 2 - 0.01), 0, 0.03), sides),
      toon(box(L - 0.25, 0.03, W - 0.05, 0, y * (HALF - 0.015), 0, 0.014), face),
    );
    const ink = new THREE.MeshBasicMaterial({ map: letters[name], transparent: true, depthWrite: false });
    const letter = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), ink);
    letter.position.y = y * (HALF + 0.004);
    letter.rotation.x = -y * Math.PI / 2;
    letter.renderOrder = 2;
    body.add(letter);
    poles[name] = { sides, face, ink };
  }

  // The field in the gap: arrows in two staggered rows that grow with |B|.
  const arrows = new THREE.Group();
  const bar = (length, x, y, turn) => new RoundedBoxGeometry(0.042, length, 0.035, 3, 0.016).rotateZ(turn).translate(x, y, 0);
  const arrowGeo = mergeGeometries([bar(0.38, 0, 0, 0), bar(0.17, -0.048, 0.137, -Math.PI / 4), bar(0.17, 0.048, 0.137, Math.PI / 4)]);
  const arrowMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
  for (let i = 0; i < ARROWS; i++) {
    const a = toon(arrowGeo, arrowMat, { shadow: false });
    a.position.x = (L - 0.5) * (i / (ARROWS - 1) - 0.5);
    arrows.add(a);
  }
  body.add(arrows);

  const hit = new THREE.Mesh(new THREE.BoxGeometry(L + 0.2, MAGNET_TOP, footprint + 0.1), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = MAGNET_TOP / 2;
  group.add(hit);

  let size = 1;
  let from = 0, target = 0, clock = Infinity, wait = 0, bump = 0, knock = 0;
  function setAngle(a) {
    body.rotation.x = a;
    body.position.y = BEAM_Y + flipLift(a, HALF, reach);
  }
  function setField(value, { instant = false, delay = 0, side = 0 } = {}) {
    const strength = Math.min(1, Math.abs(value) / 2), on = Math.abs(value) > 1e-6;
    for (const name of ['N', 'S']) {
      const color = on ? COLORS[name] : COLORS.off;
      poles[name].face.color.set(color);
      poles[name].sides.color.set(color).multiplyScalar(0.85);
      poles[name].ink.opacity = on ? 1 : 0;
    }
    arrows.visible = on;
    size = 0.75 + 0.3 * strength;
    const next = flipTarget(value || side, target), turns = next !== target && !instant;
    if (next !== target) {
      target = next;
      from = body.rotation.x;
      clock = instant ? Infinity : 0;
      wait = delay;
    }
    if (instant) { clock = Infinity; setAngle(target); }
    return turns; // True when an animated turn starts, so that it can be heard.
  }
  function land() {
    clock = Infinity;
    setAngle(target);
    bump = 1;
    onLand();
  }
  // Keep the side that faces the camera readable: arrows in front, yoke clear.
  function faceCamera(azimuth, time) {
    const over = Math.cos(body.rotation.x) < 0, turn = group.rotation.y - azimuth;
    const near = (over ? -1 : 1) * Math.cos(turn);
    clear.visible = near > 0.25;
    solid.visible = !clear.visible;
    // They stream from the N pole to the S pole, growing in and shrinking away.
    arrows.children.forEach((a, i) => {
      const phase = (time * 0.8 + i * 0.37) % 1;
      a.rotation.y = over ? turn : -turn;
      a.position.z = Math.sign(near) * (W / 2 - (i % 2 ? 0.2 : 0.04));
      a.position.y = (phase * 2 - 1) * 0.17;
      a.scale.setScalar(size * 0.76 * Math.min(1, 0.55 + Math.sin(phase * Math.PI)));
    });
  }
  setField(B, { instant: true, side });

  return {
    group, hit, setField,
    // Red while it is held over a place that is taken.
    setHalo(on, blocked = false) {
      halo.visible = on;
      halo.material.color.set(blocked ? palette.red : palette.blue);
    },
    knock() { knock = 1; },
    finish() { if (clock < Infinity) land(); },
    update(dt, time, azimuth) {
      if (clock < Infinity) {
        if (wait > 0) wait -= dt;
        else {
          clock += dt;
          if (clock >= FLIP_SECONDS) land();
          else setAngle(from + (target - from) * flipEase(clock / FLIP_SECONDS));
        }
      }
      bump = Math.max(0, bump - dt / 0.26);
      knock = Math.max(0, knock - dt * 3);
      body.position.z = Math.sin(knock * 30) * knock * 0.05;
      const squash = Math.sin(bump * Math.PI * 1.5) * bump * 0.1;
      body.scale.set(1 + squash * 0.4, 1 - squash, 1 + squash * 0.4);
      faceCamera(azimuth, time);
    },
    dispose() { group.removeFromParent(); disposeTree(group); },
  };
}

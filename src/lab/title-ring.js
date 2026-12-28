// The slowly turning ring of the title page: the finished level 4 on a dark round
// table. The glowing beam on it is the same light as in a shot, only softer.
import * as THREE from 'three';
import { BEAM_Y } from './magnet3d.js';
import { toon, toonMaterial } from './toon.js';

export function createTitleRing(shot, palette, calm) {
  const group = new THREE.Group();
  const table = toon(new THREE.CylinderGeometry(6.7, 6.9, 0.35, 96).translate(0, -0.18, 0), toonMaterial('#2C3B57'));
  const middle = toon(new THREE.CylinderGeometry(3.7, 3.7, 0.1, 96).translate(0, 0.04, 0), toonMaterial('#3D5170'));
  group.add(table, middle);
  if (calm) { // A still beam for players who want no moving light.
    const points = [];
    for (let i = 0; i < shot.pts.length / 2 - 12; i += 12) points.push(new THREE.Vector3(shot.pts[i * 2], BEAM_Y, shot.pts[i * 2 + 1]));
    const orbit = new THREE.CatmullRomCurve3(points, true);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(orbit, 400, 0.06, 10, true), toonMaterial(palette.blue)));
  }
  return { group };
}

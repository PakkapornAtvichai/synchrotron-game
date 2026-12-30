// The slowly turning ring of the title page: the finished level 4 on a round
// floor. The beam on it is the same light as in a shot, only softer.
import * as THREE from 'three';
import { BEAM_Y } from './magnet3d.js';
import { toon, toonMaterial } from './toon.js';

export function createTitleRing(shot, palette, calm) {
  const group = new THREE.Group();
  // A bare floor: the ground and the walkway under the magnets, the same shapes in both themes.
  const { ground, walk } = palette.title;
  // The floor takes shadows but casts none: its own would streak its edge.
  const disc = (top, bottom, height, y, color) => {
    const mesh = toon(new THREE.CylinderGeometry(top, bottom, height, 160).translate(0, y, 0), toonMaterial(color));
    mesh.castShadow = false;
    return mesh;
  };
  group.add(disc(6.7, 6.9, 0.35, -0.18, ground), disc(5.8, 5.8, 0.1, 0.02, walk), disc(3.5, 3.5, 0.14, 0.05, ground));
  if (calm) { // A still beam for players who want no moving light.
    const points = [];
    for (let i = 0; i < shot.pts.length / 2 - 12; i += 12) points.push(new THREE.Vector3(shot.pts[i * 2], BEAM_Y, shot.pts[i * 2 + 1]));
    const orbit = new THREE.CatmullRomCurve3(points, true);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(orbit, 400, 0.06, 10, true), toonMaterial(palette.blue)));
  }
  return { group };
}

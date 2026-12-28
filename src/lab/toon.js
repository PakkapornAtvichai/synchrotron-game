// Toy-like look shared by everything on the board: flat steps of light and an
// ink outline of constant screen width.
import * as THREE from 'three';

const steps = new THREE.DataTexture(new Uint8Array([150, 205, 255, 255]), 4, 1, THREE.RedFormat);
steps.minFilter = steps.magFilter = THREE.NearestFilter;
steps.needsUpdate = true;

export const outlineWidth = { value: 0.03 }; // In metres; the board sets it from the zoom.
export const outlineMaterial = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  uniforms: { uWidth: outlineWidth, uInk: { value: new THREE.Color('#27251F') } },
  vertexShader: `uniform float uWidth;
    void main() {
      vec4 world = modelMatrix * vec4(position, 1.0);
      world.xyz += normalize(mat3(modelMatrix) * normal) * uWidth;
      gl_Position = projectionMatrix * viewMatrix * world;
    }`,
  fragmentShader: `uniform vec3 uInk;
    void main() { gl_FragColor = vec4(uInk, 1.0);
      #include <colorspace_fragment>
    }`,
});

export const toonMaterial = (color, extra = {}) => new THREE.MeshToonMaterial({ color, gradientMap: steps, ...extra });

export function toon(geometry, material, { outline = true, shadow = true } = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  if (outline) mesh.add(new THREE.Mesh(geometry, outlineMaterial));
  return mesh;
}

export function disposeTree(root) {
  root.traverse((o) => {
    o.geometry?.dispose();
    for (const m of [o.material].flat()) if (m && m !== outlineMaterial) { m.map?.dispose(); m.dispose(); }
  });
}

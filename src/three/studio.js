/* Lighting shared by the live stage and the food-picture renderer. */
import * as THREE from 'three';

export const Still = matchMedia('(prefers-reduced-motion: reduce)');

export function studio(renderer) {
  const s = new THREE.Scene(); s.background = new THREE.Color('#8d8a94');
  const box = (c, k, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  box('#ffffff', 3.8, -3, 5, 2, 5, 1.7); box('#fff3dd', 2.4, 5, 2, 2, 2, 4); box('#ffffff', 1.6, 0, 2, -6, 8, 2);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, .03).texture; p.dispose(); return t;
}
export function lights(scene, size) {
  scene.add(new THREE.HemisphereLight('#ffffff', '#e2d3c4', .55));
  const d = new THREE.DirectionalLight('#fff8ee', 1.32); d.position.set(-3.2, 7, 3.6); d.castShadow = true;
  d.shadow.mapSize.set(size, size); d.shadow.radius = 2.6; d.shadow.bias = -.0006; d.shadow.normalBias = .02;
  Object.assign(d.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 16 }); scene.add(d);
}


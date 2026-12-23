/* Renders the still food pictures in public/food. Used by scripts/render-food.mjs only. */
import * as THREE from 'three';
import { Food } from './models.js';
import { studio, lights } from './studio.js';

let R, scene, cam;
const init = () => {
  R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  R.setSize(288, 288, false); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene(); scene.environment = studio(R); lights(scene, 512);
  cam = new THREE.PerspectiveCamera(24, 1, .1, 30);
};
export const shoot = (id, recipe) => {
  if (!R) init();
  const isDish = !!recipe;
  const o = isDish ? Food.norm(Food.dish(recipe, true), 2, true) : Food.ingredient(id);
  if (!isDish) { o.scale.setScalar(1.69); o.rotation.y = -.35; }
  scene.add(o); cam.position.set(0, isDish ? 4.6 : 3, isDish ? 3.6 : 4.4); cam.lookAt(0, 0, 0);
  if (!isDish) { /* fit every ingredient to the same frame by its projected size */
    cam.updateMatrixWorld();
    for (let pass = 0; pass < 2; pass++) {
      o.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(o, true), v = new THREE.Vector3(); let ext = 0;
      for (let i = 0; i < 8; i++) { v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(cam); ext = Math.max(ext, Math.abs(v.x), Math.abs(v.y)); }
      o.scale.multiplyScalar(.86 / ext);
    }
  }
  R.render(scene, cam); const url = R.domElement.toDataURL('image/webp', .86);
  scene.remove(o); Food.release(o); return url;
};

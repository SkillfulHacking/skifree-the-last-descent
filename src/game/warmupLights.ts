import * as THREE from 'three';

/** (round 7, W-105) compile the scene once more with its point and spot lights hidden (the open-slope state) */
export function warmupWithoutLocalLights(renderer: { compile(s: THREE.Object3D, c: THREE.Camera): unknown }, scene: THREE.Object3D, camera: THREE.Camera): number {
  const hidden: THREE.Light[] = [];
  scene.traverseVisible((o) => {
    if ((o as THREE.PointLight).isPointLight || (o as THREE.SpotLight).isSpotLight) hidden.push(o as THREE.Light);
  });
  if (!hidden.length) return 0;
  for (const l of hidden) l.visible = false;
  try {
    renderer.compile(scene, camera);
  } finally {
    for (const l of hidden) l.visible = true;
  }
  return hidden.length;
}

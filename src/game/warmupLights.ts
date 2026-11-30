import * as THREE from "three";

/** (round 7, W-105) compile the scene once more with its point and spot lights hidden (the open-slope state) */
export function warmupWithoutLocalLights(
  renderer: { compile(s: THREE.Object3D, c: THREE.Camera): unknown },
  scene: THREE.Object3D,
  camera: THREE.Camera,
  keep: readonly THREE.Light[] = [],
  /** (round 8, D7-1) compile() builds no shadow-depth programs: a render in the same light state does */
  render?: () => void,
): number {
  const hidden: THREE.Light[] = [];
  scene.traverseVisible((o) => {
    if (
      ((o as THREE.PointLight).isPointLight ||
        (o as THREE.SpotLight).isSpotLight) &&
      !keep.includes(o as THREE.Light)
    )
      hidden.push(o as THREE.Light);
  });
  if (!hidden.length) return 0;
  for (const l of hidden) l.visible = false;
  try {
    renderer.compile(scene, camera);
    render?.();
  } finally {
    for (const l of hidden) l.visible = true;
  }
  return hidden.length;
}

const RIM_OFFSET = new THREE.Vector3(0, 3.2, -2.2);
/** (round 8, W-105) the rim light, a child of the scene, placed where it sat as the Yeti's child */
export function followYetiRim(
  rim: THREE.Object3D,
  yetiRoot: THREE.Object3D,
): void {
  yetiRoot.updateWorldMatrix(true, false);
  rim.position.copy(RIM_OFFSET).applyMatrix4(yetiRoot.matrixWorld);
}

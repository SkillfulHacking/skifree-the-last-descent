/**
 * (round 9, owner priority 6: the Low inset) what a camera sees, by scene group: visible meshes whose
 * bounds meet its frustum, their triangles (× instances) and the farthest one's distance. Meshes that
 * are never frustum-culled (sky, veils, lamp points) always count, at their own distance.
 * (Gitar, round 9: the sphere was only computed for frustum-culled meshes, so the others reported the
 * previous mesh's distance.)
 */
import * as THREE from 'three';

export interface InsetGroup {
  tris: number;
  meshes: number;
  far: number;
}

export function sceneBreakdown(scene: THREE.Object3D, cam: THREE.Camera): Record<string, InsetGroup> {
  cam.updateMatrixWorld();
  const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  const groups: Record<string, InsetGroup> = {};
  const sph = new THREE.Sphere();
  const camPos = cam.getWorldPosition(new THREE.Vector3());
  const top = (o: THREE.Object3D) => {
    let t = o;
    while (t.parent && t.parent !== scene) t = t.parent;
    return t.name || t.type;
  };
  scene.updateMatrixWorld();
  scene.traverseVisible((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.geometry) return;
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    sph.copy(m.geometry.boundingSphere!).applyMatrix4(m.matrixWorld);
    if (m.frustumCulled && !fr.intersectsSphere(sph)) return;
    const g = m.geometry;
    const tris = (g.index ? g.index.count : (g.getAttribute('position')?.count ?? 0)) / 3;
    const inst = (m as unknown as THREE.InstancedMesh).isInstancedMesh ? (m as unknown as THREE.InstancedMesh).count : 1;
    const e = (groups[top(m)] ??= { tris: 0, meshes: 0, far: 0 });
    e.tris += tris * inst;
    e.meshes++;
    e.far = Math.max(e.far, Math.round(sph.center.distanceTo(camPos)));
  });
  return groups;
}

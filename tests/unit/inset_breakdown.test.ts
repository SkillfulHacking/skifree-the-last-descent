// Gitar (round 9): insetBreakdown gave a never-culled mesh the previous mesh's distance.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { sceneBreakdown } from '../../src/debug/insetBreakdown';

describe('sceneBreakdown', () => {
  it('a mesh that is never frustum-culled reports its own distance, not the previous mesh\'s', () => {
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 5000);
    cam.position.set(0, 0, 0);
    cam.lookAt(0, 0, -1);
    const near = new THREE.Group();
    near.name = 'near';
    const a = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
    a.position.set(0, 0, -10);
    near.add(a);
    const sky = new THREE.Group();
    sky.name = 'sky';
    const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
    b.position.set(0, 0, 2000);
    b.frustumCulled = false; // behind the camera, never culled
    sky.add(b);
    scene.add(near, sky);
    const g = sceneBreakdown(scene, cam);
    expect(g.near!.far).toBe(10);
    expect(g.sky!.far).toBe(2000);
    expect(g.sky!.tris).toBe(12);
  });
  it('a frustum-culled mesh outside the view is left out', () => {
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 5000);
    cam.lookAt(0, 0, -1);
    const behind = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
    behind.name = 'behind';
    behind.position.set(0, 0, 50);
    scene.add(behind);
    expect(sceneBreakdown(scene, cam).behind).toBeUndefined();
  });
});

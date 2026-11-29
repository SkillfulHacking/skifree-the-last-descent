// Round 7 (W-105): the load-time compile saw the lodge's / rescue station's local lights, and a program's
// cache key includes the local-light count, so open slopes (no local lights) linked a second program for
// each material in play. The warm-up now also compiles the scene with its point and spot lights hidden.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { warmupWithoutLocalLights } from '../../src/game/warmupLights';

describe('warm-up without local lights', () => {
  it('compiles once with every point and spot light hidden, then restores them', () => {
    const scene = new THREE.Scene();
    const p = new THREE.PointLight();
    const s = new THREE.SpotLight();
    const d = new THREE.DirectionalLight();
    const hiddenAlready = new THREE.PointLight();
    hiddenAlready.visible = false;
    scene.add(p, s, d, hiddenAlready);
    const seen: boolean[][] = [];
    const n = warmupWithoutLocalLights({ compile: () => seen.push([p.visible, s.visible, d.visible]) }, scene, new THREE.PerspectiveCamera());
    expect(n).toBe(2);
    expect(seen).toEqual([[false, false, true]]);
    expect([p.visible, s.visible, d.visible, hiddenAlready.visible]).toEqual([true, true, true, false]);
  });
  it('does nothing extra in a scene without local lights', () => {
    let calls = 0;
    expect(warmupWithoutLocalLights({ compile: () => calls++ }, new THREE.Scene(), new THREE.PerspectiveCamera())).toBe(0);
    expect(calls).toBe(0);
  });
  it('restores the lights even if the compile throws', () => {
    const scene = new THREE.Scene();
    const p = new THREE.PointLight();
    scene.add(p);
    expect(() => warmupWithoutLocalLights({ compile: () => { throw new Error('x'); } }, scene, new THREE.PerspectiveCamera())).toThrow();
    expect(p.visible).toBe(true);
  });
});

// W-105 (round 8): the storm dome and the alternate-line markers linked their programs mid-run (0.22, 0.29
// and 1.42 km into a Whiteout run). Both now take part in the load warm-up and are hidden again afterwards.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Environment } from '../../src/world/Environment';
import { altMarkersWarmupProbe } from '../../src/world/Markers';

/** a real Environment's dome and weather methods, on only the state they read (no WebGL renderer) */
function envStub(): { env: Environment; scene: THREE.Scene } {
  const scene = new THREE.Scene();
  const env = Object.create(Environment.prototype) as Environment;
  Object.assign(env, { scene, fog: new THREE.FogExp2(0xdde4ec, 0.001), stormDome: null, domeWarm: false, weatherFog: 1, snowfall: 1, storm: 0 });
  return { env, scene };
}

describe('W-105 storm dome warm-up', () => {
  it('the warm-up makes the dome, in the scene and visible, for the load compile', () => {
    const { env, scene } = envStub();
    expect(env.stormDomeMesh).toBeNull();
    env.warmupStormDome();
    const dome = env.stormDomeMesh!;
    expect(dome).not.toBeNull();
    expect(dome.parent).toBe(scene);
    expect(dome.visible).toBe(true);
  });
  it('the first clear-weather update after the warm-up hides it again (no unchanged-storm leak)', () => {
    const { env } = envStub();
    env.warmupStormDome();
    env.applyWeather(1, 1, 0); // storm unchanged at 0: the storm branch does not run
    expect(env.stormDomeMesh!.visible).toBe(false);
    const again = env.stormDomeMesh;
    env.warmupStormDome(); // a second warm-up reuses the one dome
    expect(env.stormDomeMesh).toBe(again);
  });
});

describe('W-105 alternate-line marker probe', () => {
  it('shares the markers material with per-instance colour and casts a shadow (both programs warm)', () => {
    const p = altMarkersWarmupProbe();
    expect(p.isInstancedMesh).toBe(true);
    expect(p.count).toBe(1);
    expect(p.instanceColor).not.toBeNull();
    expect(p.castShadow).toBe(true);
    expect(p.frustumCulled).toBe(false);
    expect(altMarkersWarmupProbe().material).toBe(p.material);
  });
});

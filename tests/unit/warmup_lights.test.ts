// Round 7 (W-105): the load-time compile saw the lodge's / rescue station's local lights, and a program's
// cache key includes the local-light count, so open slopes (no local lights) linked a second program for
// each material in play. The warm-up now also compiles the scene with its point and spot lights hidden.
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { warmupWithoutLocalLights } from "../../src/game/warmupLights";

describe("warm-up without local lights", () => {
  it("compiles once with every point and spot light hidden, then restores them", () => {
    const scene = new THREE.Scene();
    const p = new THREE.PointLight();
    const s = new THREE.SpotLight();
    const d = new THREE.DirectionalLight();
    const hiddenAlready = new THREE.PointLight();
    hiddenAlready.visible = false;
    scene.add(p, s, d, hiddenAlready);
    const seen: boolean[][] = [];
    const n = warmupWithoutLocalLights(
      { compile: () => seen.push([p.visible, s.visible, d.visible]) },
      scene,
      new THREE.PerspectiveCamera(),
    );
    expect(n).toBe(2);
    expect(seen).toEqual([[false, false, true]]);
    expect([p.visible, s.visible, d.visible, hiddenAlready.visible]).toEqual([
      true,
      true,
      true,
      false,
    ]);
  });
  it("does nothing extra in a scene without local lights", () => {
    let calls = 0;
    expect(
      warmupWithoutLocalLights(
        { compile: () => calls++ },
        new THREE.Scene(),
        new THREE.PerspectiveCamera(),
      ),
    ).toBe(0);
    expect(calls).toBe(0);
  });
  it("restores the lights even if the compile throws", () => {
    const scene = new THREE.Scene();
    const p = new THREE.PointLight();
    scene.add(p);
    expect(() =>
      warmupWithoutLocalLights(
        {
          compile: () => {
            throw new Error("x");
          },
        },
        scene,
        new THREE.PerspectiveCamera(),
      ),
    ).toThrow();
    expect(p.visible).toBe(true);
  });
});

describe("(round 8, review D7-1) rim-light state and shadow programs", () => {
  it("keeps the listed lights on during the no-local-lights pass and renders in that state", () => {
    const scene = new THREE.Scene();
    const station = new THREE.PointLight();
    const rim = new THREE.PointLight();
    scene.add(station, rim);
    const log: string[] = [];
    warmupWithoutLocalLights(
      { compile: () => log.push(`compile ${station.visible} ${rim.visible}`) },
      scene,
      new THREE.PerspectiveCamera(),
      [rim],
      () => log.push(`render ${station.visible} ${rim.visible}`),
    );
    expect(log).toEqual(["compile false true", "render false true"]);
    expect(station.visible).toBe(true);
  });
  it("the rim light follows the Yeti from the scene (not as his child), where it sat before", async () => {
    const { followYetiRim } = await import("../../src/game/warmupLights");
    const scene = new THREE.Scene();
    const yeti = new THREE.Group();
    yeti.position.set(10, 2, 300);
    yeti.rotation.y = Math.PI;
    const rim = new THREE.PointLight();
    scene.add(yeti, rim);
    followYetiRim(rim, yeti);
    // the old child light at (0, 3.2, -2.2) in the Yeti's frame
    const old = new THREE.Vector3(0, 3.2, -2.2).applyMatrix4(yeti.matrixWorld);
    expect(rim.position.distanceTo(old)).toBeLessThan(1e-9);
    expect(rim.parent).toBe(scene);
  });
});

// Round 7 (review D6-3): the storm-cave brow scan, in slices, gives exactly the one-piece result, and no
// slice handles more than BROW_SCAN_CHUNK triangles (an operation-count budget: stable in CI, unlike wall time).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BROW_SCAN_CHUNK, browTriangles, browTrianglesSteps } from '../../src/world/biomes/whiteout/views/stormCave';

describe('brow scan in slices', () => {
  it('matches the one-piece scan and yields every BROW_SCAN_CHUNK triangles', () => {
    const geo = new THREE.IcosahedronGeometry(10, 40); // ~33k triangles, like the cave rock
    const rock = new THREE.Mesh(geo);
    rock.position.set(3, 2, -5);
    rock.updateWorldMatrix(true, false);
    const lip = new THREE.Vector3(3, 6, 5);
    const along = new THREE.Vector3(1, 0, 0);
    const out = new THREE.Vector3(0, 0, 1);
    const ref = browTriangles(rock, lip, along, out, 4, 8);
    const job = browTrianglesSteps(rock, lip, along, out, 4, 8);
    let r = job.next();
    let yields = 0;
    while (!r.done) {
      yields++;
      r = job.next();
    }
    expect(Array.from(r.value)).toEqual(Array.from(ref));
    const tris = (geo.getIndex() ? geo.getIndex()!.count : geo.getAttribute('position').count) / 3;
    expect(yields).toBeGreaterThanOrEqual(Math.floor(tris / BROW_SCAN_CHUNK));
  });
});

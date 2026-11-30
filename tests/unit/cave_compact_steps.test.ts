// Round 8 (W-105 frame stalls): the cave's triangle compaction runs in slices; the result is identical.
import { describe, expect, it } from 'vitest';
import { compactGeometry, compactGeometrySteps } from '../../src/world/Cave';
import { makeTick } from '../../src/world/cave/budget';

describe('compactGeometrySteps', () => {
  it('gives exactly compactGeometry, and yields under a tiny budget', () => {
    const n = 60000;
    const P = new Float32Array(n * 3).map((_, i) => Math.sin(i * 0.37) * 50);
    const idx: number[] = [];
    for (let t = 0; t < 90000; t++) idx.push((t * 7919) % n, (t * 104729 + 1) % n, (t * 1299709 + 2) % n);
    const a = compactGeometry(P, idx);
    const tk = makeTick(0.01);
    const g = compactGeometrySteps(P, idx, tk);
    let yields = 0;
    let r = g.next();
    while (!r.done) {
      yields++;
      tk.reset();
      r = g.next();
    }
    const b = r.value;
    expect(Array.from(b.getIndex()!.array)).toEqual(Array.from(a.getIndex()!.array));
    expect(Array.from(b.getAttribute('position').array)).toEqual(Array.from(a.getAttribute('position').array));
    expect(yields).toBeGreaterThan(3);
  });
});

describe('mergeTwoSteps', () => {
  it('equals BufferGeometryUtils.mergeGeometries for two indexed geometries', async () => {
    const THREE = await import('three');
    const { mergeGeometries } = await import('three/examples/jsm/utils/BufferGeometryUtils.js');
    const { mergeTwoSteps } = await import('../../src/world/Cave');
    const mk = (n: number, k: number) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => Math.cos(i * k)), 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => Math.sin(i * k)), 3));
      g.setAttribute('aBake', new THREE.Float32BufferAttribute(Array.from({ length: n * 2 }, (_, i) => (i * k) % 1), 2));
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(Array.from({ length: n * 6 }, (_, i) => (i * 31) % n)), 1));
      return g;
    };
    const a = mk(40000, 0.13);
    const b = mk(25000, 0.29);
    const want = mergeGeometries([a, b], false)!;
    const tk = makeTick(0.01);
    const g = mergeTwoSteps(a, b, tk);
    let r = g.next();
    while (!r.done) {
      tk.reset();
      r = g.next();
    }
    const got = r.value;
    expect(Array.from(got.getIndex()!.array)).toEqual(Array.from(want.getIndex()!.array));
    for (const n of ['position', 'normal', 'aBake']) expect(Array.from(got.getAttribute(n).array)).toEqual(Array.from(want.getAttribute(n).array));
  });
});

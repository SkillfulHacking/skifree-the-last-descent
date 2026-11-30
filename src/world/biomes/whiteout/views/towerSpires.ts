/**
 * Round 7 (owner priority 2, prototype F): purpose-built alpine rock towers rising out of the drop.
 * Round 6's spires were scanned boulders stretched at most 2.2× and read as "slabs" or "a fence of crags"
 * (review A6-3). These are tall faceted needles (height ≥ 4× their width) in irregular clusters, rooted on
 * the flank far below the rim, so their tops rise above the rim line: things standing up out of the void,
 * the way the eye reads depth. Presentation only: they are past the rim, where nothing can reach them,
 * and they have no collision.
 */
import * as THREE from 'three';
import type { Mountain } from '../../../course';
import { hash2 } from '../../../../core/rng';

/** off unless a prototype asks for it (`?debug&proto=F`) or production adopts it */
export const TOWER_SPIRES = {
  on: false,
  /** one cluster every `every` m of course (skipped at random by `skip`) */
  every: 260,
  skip: 0.2,
  /** towers per cluster */
  count: [3, 6] as [number, number],
  /** metres past the rim where the cluster stands */
  out: [45, 170] as [number, number],
  /** the tallest tower's top rises this far above the rim (m); the others are lower */
  rise: [25, 70] as [number, number],
  /** base radius (m) */
  radius: [5, 11] as [number, number],
};

/** a unit needle: radius 1 at the base, height 1, faceted and irregular, a jagged top */
export function needleGeometry(seed = 7): THREE.BufferGeometry {
  const RAD = 7;
  const SEG = 9;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= SEG; j++) {
    const v = j / SEG;
    // tapering, with a slight bulge and a narrowing neck near the top
    const r = (1 - 0.78 * Math.pow(v, 0.9)) * (1 + 0.08 * Math.sin(v * 9 + seed));
    for (let i = 0; i < RAD; i++) {
      const a = (i / RAD) * Math.PI * 2 + 0.35 * hash2(i, j, seed);
      const rr = r * (0.78 + 0.4 * hash2(i, j + 31, seed));
      const y = j === SEG ? 1 - 0.06 * hash2(i, 77, seed) : v;
      pos.push(Math.cos(a) * rr, y, Math.sin(a) * rr);
    }
  }
  for (let j = 0; j < SEG; j++)
    for (let i = 0; i < RAD; i++) {
      const a = j * RAD + i;
      const b = j * RAD + ((i + 1) % RAD);
      idx.push(a, a + RAD, b, b, a + RAD, b + RAD);
    }
  // cap
  const top = pos.length / 3;
  pos.push(0, 1.03, 0);
  for (let i = 0; i < RAD; i++) idx.push(SEG * RAD + i, top, SEG * RAD + ((i + 1) % RAD));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const ng = g.toNonIndexed();
  ng.computeVertexNormals();
  g.dispose();
  return ng;
}

export interface TowerPlacement {
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
  yaw: number;
  tilt: number;
}

/** the towers whose clusters start in [z0, z1) */
export function towerPlacements(m: Mountain, z0: number, z1: number, seed: number): TowerPlacement[] {
  const out: TowerPlacement[] = [];
  const T = TOWER_SPIRES;
  const R = (m as unknown as { kRidge?: { dropSide: 1 | -1 } }).kRidge;
  if (!R) return out;
  const first = Math.ceil(z0 / T.every);
  for (let k = first; k * T.every < z1; k++) {
    if (hash2(k, 5, seed) < T.skip) continue;
    const zc = k * T.every + (hash2(k, 6, seed) - 0.5) * T.every * 0.5;
    const rim = m.ridgeRimX(zc);
    if (!Number.isFinite(rim)) continue;
    const rimY = m.heightAt(rim - R.dropSide * 2, zc);
    const n = T.count[0] + Math.floor(hash2(k, 7, seed) * (T.count[1] - T.count[0] + 1));
    const out0 = T.out[0] + (T.out[1] - T.out[0]) * hash2(k, 8, seed);
    for (let i = 0; i < n; i++) {
      const x = rim + R.dropSide * (out0 + (hash2(k, 10 + i, seed) - 0.3) * 40);
      const z = zc + (hash2(k, 20 + i, seed) - 0.5) * 70;
      const base = m.heightAt(x, z) - 6;
      // the first tower is the tallest; the rest step down
      const top = rimY + (T.rise[0] + (T.rise[1] - T.rise[0]) * hash2(k, 30 + i, seed)) * (i === 0 ? 1 : 0.55 + 0.4 * hash2(k, 40 + i, seed));
      const height = top - base;
      const radius = T.radius[0] + (T.radius[1] - T.radius[0]) * hash2(k, 50 + i, seed);
      if (height < radius * 4) continue; // not a needle: leave it out
      out.push({ x, y: base, z, radius, height, yaw: hash2(k, 60 + i, seed) * Math.PI * 2, tilt: (hash2(k, 70 + i, seed) - 0.5) * 0.08 });
    }
  }
  return out;
}

let sharedGeo: THREE.BufferGeometry | null = null;
let sharedMat: THREE.MeshStandardMaterial | null = null;

/** an instanced mesh of the towers in [z0, z1), or null if there are none */
export function buildTowers(m: Mountain, z0: number, z1: number, seed: number): THREE.InstancedMesh | null {
  const p = towerPlacements(m, z0, z1, seed);
  if (!p.length) return null;
  sharedGeo ??= needleGeometry();
  sharedMat ??= new THREE.MeshStandardMaterial({ color: 0x2b3038, roughness: 0.95, metalness: 0, flatShading: true });
  const mesh = new THREE.InstancedMesh(sharedGeo, sharedMat, p.length);
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const E = new THREE.Euler();
  const S = new THREE.Vector3();
  const P = new THREE.Vector3();
  p.forEach((t, i) => {
    E.set(t.tilt, t.yaw, t.tilt * 0.5);
    Q.setFromEuler(E);
    M.compose(P.set(t.x, t.y, t.z), Q, S.set(t.radius, t.height, t.radius));
    mesh.setMatrixAt(i, M);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.name = 'tower-spires';
  return mesh;
}

// Round 7 (owner priority 2): the ridge prototypes change the silhouette, never the racing line or the
// safety margin. Bays only move the rim further from the piste; defaults are bit-identical.
import { describe, expect, it } from 'vitest';
import '../../src/world/biomes';
import { getBiome } from '../../src/world/biome';
import { buildMountain, makeCourse } from '../../src/game/CourseConfig';
import { needleGeometry, towerPlacements, TOWER_SPIRES } from '../../src/world/biomes/whiteout/views/towerSpires';

const course = makeCourse('classic', 'sprint', { biome: 'whiteout', difficulty: 'normal' });

describe('ridge prototypes', () => {
  it('bays never bring the rim closer than ridge.rim, and leave the line untouched', () => {
    const base = buildMountain(course);
    const ridge = (getBiome('whiteout') as unknown as { terrain: { ridge: Record<string, unknown> } }).terrain.ridge;
    ridge.bays = { every: 420, depth: 70, len: 300 };
    try {
      const bay = buildMountain(course);
      let deeper = 0;
      for (let z = 200; z < 3000; z += 7) {
        expect(bay.rimAt(z)).toBeGreaterThanOrEqual(ridge.rim as number);
        if (bay.rimAt(z) > (ridge.rim as number) + 30) deeper++;
        expect(bay.routeX(z)).toBe(base.routeX(z));
        expect(bay.centerX(z)).toBe(base.centerX(z));
        // the piste itself (centre ± half width) is unchanged
        const x = bay.centerX(z) + 0.8 * bay.halfWidth(z);
        expect(bay.heightAt(x, z)).toBeCloseTo(base.heightAt(x, z), 6);
      }
      expect(deeper).toBeGreaterThan(20);
    } finally {
      delete ridge.bays;
    }
    const again = buildMountain(course);
    for (let z = 200; z < 3000; z += 97) expect(again.ridgeRimX(z)).toBe(base.ridgeRimX(z));
  });
  it('tower needles are at least 4× taller than wide, stand past the rim and top out above it', () => {
    const m = buildMountain(course);
    const t = towerPlacements(m, 0, 4000, 977);
    expect(t.length).toBeGreaterThan(5);
    for (const p of t) {
      expect(p.height).toBeGreaterThanOrEqual(4 * p.radius);
      expect(m.beyondRidgeRim(p.x, p.z)).toBeGreaterThan(20);
      expect(p.y + p.height).toBeGreaterThan(m.heightAt(m.ridgeRimX(p.z) - 2, p.z));
    }
    expect(TOWER_SPIRES.on).toBe(false);
    const g = needleGeometry();
    g.computeBoundingBox();
    expect(g.boundingBox!.max.y).toBeGreaterThan(1);
  });
});

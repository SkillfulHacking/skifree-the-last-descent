/**
 * Round 8 (owner item 2): the candidate ridge layouts change the terrain outside the safe corridor only.
 * Applied to a fresh build of the Classic course they keep the racing line's plan, keep the rim at least
 * as far from the piste edge as production (10 m), lower the ground on both sides of the piste (the
 * crowned crest) and put a deep drop beyond the rim. (This file applies layouts, which mutate the biome:
 * it runs on its own.)
 */
import { describe, expect, it } from 'vitest';
import '../../src/world/biomes';
import { buildMountain, makeCourse } from '../../src/game/CourseConfig';
import { applyRidgeLayout, RIDGE_LAYOUTS, type RidgeLayout } from '../../src/world/biomes/whiteout/layouts';
import { getBiome } from '../../src/world/biome';

const course = () => makeCourse('classic', 'sprint', { biome: 'whiteout', difficulty: 'normal' });
const ridge = () => (getBiome('whiteout') as unknown as { terrain: { ridge: Record<string, unknown> } }).terrain.ridge;
const keep = JSON.parse(JSON.stringify(ridge()));
const restore = () => {
  const r = ridge();
  for (const k of Object.keys(r)) delete r[k];
  Object.assign(r, JSON.parse(JSON.stringify(keep)));
};

describe('round-8 ridge layouts', () => {
  const prod = buildMountain(course());
  const zs = Array.from({ length: 40 }, (_, i) => 300 + i * 65);
  it('lists production and two candidates', () => {
    expect(RIDGE_LAYOUTS).toEqual(['production', 'trough', 'gorge', 'gorge2']);
  });
  for (const id of ['trough', 'gorge', 'gorge2'] as RidgeLayout[])
    it(`${id}: same racing-line plan, rim ≥ 10 m past the piste edge, crowned corridor, a deep drop`, () => {
      try {
        applyRidgeLayout(id);
        const m = buildMountain(course());
        let dropEdge = 0;
        let crestEdge = 0;
        for (const z of zs) {
          expect(m.routeX(z)).toBe(prod.routeX(z));
          expect(m.halfWidth(z)).toBe(prod.halfWidth(z));
          expect(m.rimAt(z)).toBeGreaterThanOrEqual(10);
          const cx = m.centerX(z);
          const w = m.halfWidth(z);
          // the piste edges sit lower than its centre on average (a crest), unlike production's trough
          const side0 = Math.sign(m.ridgeRimX(z) - cx);
          dropEdge += (m.heightAt(cx + side0 * w, z) - m.heightAt(cx, z)) / zs.length;
          crestEdge += (m.heightAt(cx - side0 * w, z) - m.heightAt(cx, z)) / zs.length;
          // 300 m past the rim the ground is at least 300 m below it
          const rx = m.ridgeRimX(z);
          const side = Math.sign(rx - cx);
          expect(m.heightAt(rx, z) - m.heightAt(rx + side * 300, z)).toBeGreaterThan(300);
        }
        expect(dropEdge).toBeLessThan(-4);
        expect(crestEdge).toBeLessThan(-4);
      } finally {
        restore();
      }
    });
  it('production is untouched after a layout is restored (bit-identical heights)', () => {
    const m = buildMountain(course());
    for (const z of zs) for (const dx of [-200, -40, 0, 40, 200]) expect(m.heightAt(prod.centerX(z) + dx, z)).toBe(prod.heightAt(prod.centerX(z) + dx, z));
  });
});

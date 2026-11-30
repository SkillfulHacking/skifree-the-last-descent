/**
 * Round 9 (owner priority 3): going over the Whiteout ridge's edge is a visible fall, then the existing
 * relocation (SkierPhysics.relocate, BACK ON THE PISTE) puts the skier back on safe ground near where
 * they left the route, on every ridge layout and difficulty. Behavioural: a real SkierPhysics with the
 * location's environment, steered hard over the edge at several places along the course.
 * (This file applies layouts, which mutate the biome: it runs on its own.)
 */
import { describe, expect, it } from 'vitest';
import '../../src/world/biomes';
import { buildMountain, makeCourse, worldSeed } from '../../src/game/CourseConfig';
import { applyRidgeLayout, type RidgeLayout } from '../../src/world/biomes/whiteout/layouts';
import { getBiome } from '../../src/world/biome';
import { BiomeEnvironment, OVER_EDGE, RIDGE_GUARD, type EnvironmentEvent } from '../../src/world/capabilities/environment';
import { ObstacleField } from '../../src/physics/obstacles';
import { NO_INPUT, SkierPhysics } from '../../src/physics/SkierPhysics';

const ridge = () => (getBiome('whiteout') as unknown as { terrain: { ridge: Record<string, unknown> } }).terrain.ridge;
const keep = JSON.parse(JSON.stringify(ridge()));
const restore = () => {
  const r = ridge();
  for (const k of Object.keys(r)) delete r[k];
  Object.assign(r, JSON.parse(JSON.stringify(keep)));
};
const DT = 1 / 120;

/** start on the route at z, at speed, and ski at the drop until relocated (or 25 s) */
function goOver(layout: RidgeLayout, diff: 'relaxed' | 'normal' | 'hard', z0: number) {
  applyRidgeLayout(layout);
  try {
    const c = makeCourse('classic', 'sprint', { biome: 'whiteout', difficulty: diff });
    const m = buildMountain(c);
    const ws = worldSeed(c);
    const env = new BiomeEnvironment(m, ws, { difficulty: diff });
    const phys = new SkierPhysics(m, new ObstacleField(m, ws), undefined, env);
    const events: EnvironmentEvent[] = [];
    env.listen((e) => events.push(e));
    const side = Math.sign(m.ridgeRimX(z0) - m.centerX(z0));
    phys.reset(m.routeX(z0), z0, side * 0.5, 15);
    let t = 0;
    let overAt = -1;
    let reloc: { t: number; x: number; z: number } | null = null;
    let wasCrashedAfterReloc = false;
    let relocCount = 0;
    let maxBeyond = -Infinity;
    for (; t < 25; t += DT) {
      // hold a line about 50° off the fall line towards the drop (heading h runs along (sin h, cos h);
      // steer + lowers h), standing up; after the relocation, ski straight on
      const target = reloc ? 0 : side * 0.9;
      const steer = Math.max(-1, Math.min(1, (phys.s.heading - target) * 3));
      phys.step({ ...NO_INPUT, steer }, DT);
      for (const e of phys.drainEvents()) {
        if (e.type === 'relocate') {
          relocCount++;
          if (!reloc) reloc = { t, x: e.x, z: e.z };
        }
      }
      if (overAt < 0 && events.some((e) => e.type === 'over-edge')) overAt = t;
      if (!reloc) maxBeyond = Math.max(maxBeyond, m.beyondRidgeRim(phys.s.pos.x, phys.s.pos.z));
      if (reloc && t - reloc.t < 0.05) wasCrashedAfterReloc ||= phys.s.crashed;
      if (reloc && t - reloc.t > 3) break;
    }
    const s = phys.s;
    return { m, z0, overAt, reloc, relocCount, wasCrashedAfterReloc, maxBeyond, end: { x: s.pos.x, y: s.pos.y, z: s.pos.z, ground: m.heightAt(s.pos.x, s.pos.z), beyond: m.beyondRidgeRim(s.pos.x, s.pos.z) } };
  } finally {
    restore();
  }
}

describe('over the ridge edge: a visible fall, then back on the piste', () => {
  for (const layout of ['production', 'gorge', 'gorge2', 'trough'] as RidgeLayout[])
    for (const diff of ['relaxed', 'normal', 'hard'] as const)
      it(`${layout}, ${diff}`, () => {
        const went: number[] = [];
        const held: number[] = [];
        for (const z0 of [500, 1200, 2100]) {
          const r = goOver(layout, diff, z0);
          if (r.maxBeyond <= RIDGE_GUARD.over) {
            // the terrain held them short of the guard (production's banked piste, ~36 m short at 1.2 km):
            // never past the rim, no relocation, and not stuck there
            expect(layout, `z0 ${z0}: only production's bank holds a skier back`).toBe('production');
            expect(r.maxBeyond).toBeLessThan(0);
            expect(r.relocCount).toBe(0);
            held.push(z0);
            continue;
          }
          went.push(z0);
          // the skier really went past the guard, and the fall was announced
          expect(r.overAt, `z0 ${z0}: over-edge event`).toBeGreaterThanOrEqual(0);
          // the fall lasts OVER_EDGE.fall (seen, not cut away), then the relocation happens — never later
          expect(r.reloc, `z0 ${z0}: relocated`).not.toBeNull();
          const fall = r.reloc!.t - r.overAt;
          expect(fall).toBeGreaterThanOrEqual(OVER_EDGE.fall - 0.02);
          expect(fall).toBeLessThanOrEqual(OVER_EDGE.fall + 0.05);
          // put back on the piste, a little up the course from where they went over (progress kept)
          expect(r.reloc!.x).toBeCloseTo(r.m.routeX(r.reloc!.z), 6);
          expect(r.m.beyondRidgeRim(r.reloc!.x, r.reloc!.z), `z0 ${z0}: safe ground`).toBeLessThan(-10);
          expect(r.reloc!.z).toBeGreaterThan(r.z0 - RIDGE_GUARD.back - 1);
          // the penalty: a wipeout (crashed, stopped) where they reappear
          expect(r.wasCrashedAfterReloc).toBe(true);
          // once, and not again: 3 s later still on safe ground, on the snow (not inside the cliff)
          expect(r.relocCount).toBe(1);
          expect(r.end.beyond).toBeLessThan(-5);
          expect(Math.abs(r.end.y - r.end.ground)).toBeLessThan(0.5);
        }
        // every layout is actually exercised: most starts reach the edge
        expect(went.length).toBeGreaterThanOrEqual(2);
      });
});

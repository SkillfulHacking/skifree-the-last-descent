/**
 * Round 8 (owner item 2: no art that breaks W-078 edge safety): the W-078 edge probe (tests/unit/
 * w078_edge.test.ts) and its slope-break check, run on a candidate ridge layout (LAYOUT env). Prints one
 * EDGE line: cases, crashes, relocations (the rim guard returned the skier), airborne seconds near the
 * edge, and the slope break across the edge (median, max).
 */
import { it } from 'vitest';
import '../../src/world/biomes';
import { buildMountain, makeCourse, worldSeed } from '../../src/game/CourseConfig';
import { BiomeEnvironment } from '../../src/world/capabilities/environment';
import { SkierPhysics, PHYS_DT } from '../../src/physics/SkierPhysics';

const E = (globalThis as { process?: { env: Record<string, string | undefined> } }).process!.env;

it('edge probe on a layout', async () => {
  if (E.LAYOUT) (await import('../../src/world/biomes/whiteout/layouts')).applyRidgeLayout(E.LAYOUT as never);
  const courses = [
    makeCourse('classic', 'sprint', { biome: 'whiteout', difficulty: 'normal' }),
    makeCourse('custom', 'standard', { biome: 'whiteout', customText: 'W3H-06', difficulty: 'normal' } as never),
    makeCourse('custom', 'sprint', { biome: 'whiteout', customText: 'W3H-01', difficulty: 'normal' } as never),
  ];
  let cases = 0, crashed = 0, relocated = 0, air = 0;
  const breaks: number[] = [];
  for (const c of courses) {
    const m = buildMountain(c);
    const ws = worldSeed(c);
    const side = (m as unknown as { kRidge?: { dropSide: number } }).kRidge?.dropSide ?? 1;
    for (let z = 300; z < m.finishZ - 100; z += 20) {
      const edge = m.centerX(z) + side * m.halfWidth(z);
      const h = (dx: number) => m.heightAt(edge + side * dx, z);
      breaks.push(Math.abs((h(0) - h(-0.25)) / 0.25 - (h(0.25) - h(0)) / 0.25));
    }
    for (let z0 = 400; z0 < m.finishZ - 200; z0 += 180)
      for (const deg of [8, 15, 25])
        for (const react of [0.4, 0.8]) {
          const env = new BiomeEnvironment(m, ws, { difficulty: 'normal' });
          const p = new SkierPhysics(m, null, () => [], env);
          p.reset(m.centerX(z0) + side * (m.halfWidth(z0) - 2), z0, (side * deg * Math.PI) / 180, 18);
          let t = 0, crash = false, reloc = false;
          while (t < 6) {
            const back = t >= react;
            p.step({ steer: back ? side : 0, tuck: back ? 0 : 1, brake: 0, drift: false, pop: false, recover: false }, PHYS_DT);
            for (const e of p.drainEvents()) if ((e as { type: string }).type === 'relocate') reloc = true;
            if (p.s.crashed) crash = true;
            const b = side * (p.s.pos.x - m.centerX(p.s.pos.z)) - m.halfWidth(p.s.pos.z);
            if (!p.s.grounded && Math.abs(b) < 2 && p.s.speed <= 20) air += PHYS_DT;
            t += PHYS_DT;
            if (reloc) break;
          }
          cases++;
          if (crash) crashed++;
          if (reloc) relocated++;
        }
  }
  breaks.sort((a, b) => a - b);
  (globalThis as { process?: { stdout: { write(s: string): void } } }).process!.stdout.write(`EDGE ${JSON.stringify({ layout: E.LAYOUT ?? 'production', cases, crashed, crashRate: +(crashed / cases).toFixed(3), relocated, airborneNearEdgeS: +air.toFixed(2), breakMedian: +breaks[breaks.length >> 1]!.toFixed(4), breakMax: +breaks[breaks.length - 1]!.toFixed(4) })}\n`);
}, 1_800_000);

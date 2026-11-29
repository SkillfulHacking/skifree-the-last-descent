// Round 7 (owner ruling 1): measure the legacy pursuit's three distance-dependent terms and their sum, on a
// 15° slope at Normal pace, by settled speed at fixed gaps; writes OUT (JSON).
import { expect, it } from 'vitest';
import '../../src/world/biomes';
import { buildMountain, makeCourse } from '../../src/game/CourseConfig';
import { YETI } from '../../src/yeti/YetiAI';
import { settledSpeed, zAtSlope } from './pursuitProbe';

const P = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process;
const sm = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

it('legacy pursuit terms', async () => {
  const m = buildMountain(makeCourse('classic', 'standard', { biome: 'alpine', difficulty: 'normal' }));
  const z = zAtSlope(m, 15);
  const keep = YETI.pursuit.mode;
  YETI.pursuit.mode = 'legacy';
  const rows: Record<string, number>[] = [];
  for (const gap of [20, 40, 60, 80, 100, 120, 140, 160, 180, 200, 250, 300]) {
    const near = sm(YETI.catchUpGap, YETI.catchUpGap + YETI.pursuit.nearSpan, gap) * YETI.catchUpBoost;
    const far = sm(YETI.pursuit.farFrom, YETI.pursuit.farTo, gap);
    rows.push({ gap, own: YETI.baseSpeed, near: +near.toFixed(2), far: +(far * YETI.pursuit.farBoost).toFixed(2), capRise: +(far * YETI.pursuit.farCap).toFixed(2), predicted: +Math.min(YETI.baseSpeed + near + far * YETI.pursuit.farBoost, YETI.maxSpeed + far * YETI.pursuit.farCap).toFixed(2), measured: +settledSpeed(m, null, z, gap).toFixed(2) });
  }
  YETI.pursuit.mode = keep;
  ((await import('node:fs' as string)) as { writeFileSync(p: string, d: string): void }).writeFileSync(P.env.OUT ?? '/tmp/r7/legacy_terms.json', JSON.stringify(rows, null, 1));
  expect(rows.length).toBe(12);
});

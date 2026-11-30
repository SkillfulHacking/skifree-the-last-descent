/** Round 8 (W-105 frame stalls): the longest single slice of building each cave, and the phase it followed. */
import { it } from 'vitest';
import '../../src/world/biomes';
import { buildMountain, makeCourse } from '../../src/game/CourseConfig';
import { Cave } from '../../src/world/Cave';

it('cave slices', () => {
  const out: string[] = [];
  for (const biome of ['whiteout', 'alpine', 'whiteout', 'fjord', 'whiteout'] as const) {
    const m = buildMountain(makeCourse('classic', 'sprint', { biome, difficulty: 'normal' }));
    for (const e of (m as unknown as { profile: { encounters(a: number, b: number): { anchor: Parameters<typeof Cave.buildSteps>[1] }[] } }).profile.encounters(0, m.finishZ).slice(0, 2)) {
      const g = Cave.buildSteps(m, e.anchor, 'high');
      let r = g.next();
      while (!r.done) r = g.next();
      const c = r.value;
      out.push(`CAVE ${biome} z${Math.round(e.anchor.z)} steps ${c.stats.steps} total ${c.stats.ms.toFixed(0)} ms, longest step ${c.stats.maxStepMs.toFixed(1)} ms after '${c.stats.maxStepAfter}'; phases ${JSON.stringify(c.stats.phases)}`);
      c.dispose?.();
    }
  }
  (globalThis as { process?: { stdout: { write(s: string): void } } }).process!.stdout.write(out.join('\n') + '\n');
}, 600_000);

/** Round 8: Whiteout Classic Hard under a storm-profile candidate (STORM env JSON merged into STORM_HARD): clean expert and 8 human-reader seeds, with and without the lee. */
import { it } from 'vitest';
import '../../src/world/biomes';
import { measure, DODGE } from './balance';
import { EXPERT_TUCK } from './whiteoutDriver';
import { HUMAN_DODGE } from '../../src/game/simulate';
import { STORM_HARD } from '../../src/world/biomes/whiteout/storm';

const E = (globalThis as { process?: { env: Record<string, string | undefined> } }).process!.env;
it('classic under a storm profile', () => {
  Object.assign(STORM_HARD, { on: E.STORM !== undefined }, E.STORM ? JSON.parse(E.STORM) : {});
  Object.assign(EXPERT_TUCK, { on: true, band: 0.3 });
  const out: string[] = [];
  for (const len of ['sprint', 'standard'] as const)
    for (const policy of ['informed2NoLee', 'informed2']) {
      DODGE.model = null;
      const c = measure({ biome: 'whiteout', len, diff: 'hard', seed: 'CLASSIC', policy, pole: true });
      let wins = 0;
      for (let seed = 1; seed <= 8; seed++) {
        DODGE.model = { ...HUMAN_DODGE, seed };
        if (measure({ biome: 'whiteout', len, diff: 'hard', seed: 'CLASSIC', policy, pole: true }).outcome === 'victory') wins++;
      }
      out.push(`CP ${E.TAG ?? ''} ${len} ${policy}: clean ${c.outcome} (closest ${(c.minGap ?? NaN).toFixed(1)} m), human ${wins}/8`);
    }
  (globalThis as { process?: { stdout: { write(s: string): void } } }).process!.stdout.write(out.join('\n') + '\n');
}, 1_800_000);

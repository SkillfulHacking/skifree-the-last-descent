/**
 * Round 7, Priority 1 (review B6-1: Fjord and Whiteout Classic Hard Sprint were lost at pace 1.02).
 *
 * A permanent check that each location's Classic course — Sprint and Standard — stays winnable on Hard
 * by realistic skilled play: the balance harness's expert driver (progressive tuck, pole pushes, and
 * each location's weather reading — the Fjord squall reader, the Whiteout storm reader) with a HUMAN snowball reader — 0.6 s reaction, a quarter of the balls not
 * noticed, a 0.4-strength sidestep (simulate.ts HUMAN_DODGE) — not the perfect reader of rounds 4–6.
 * Each cell runs eight reader seeds and must be won at least three times; and (review B7-1/B7-3) the
 * same expert with the harness's prompt reader — a descent with no crash — must win every cell. The measured rates over 20 seeds
 * and the held-out validation are in docs/reviews/biomes/whiteout/balance/r7/README.md.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import '../../src/world/biomes';
import { measure, DODGE } from '../sim/balance';
import { EXPERT_TUCK } from '../sim/whiteoutDriver';
import { HUMAN_DODGE } from '../../src/game/simulate';
import type { BiomeId } from '../../src/world/biome';

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const NEED = 3;
const saved = { tuck: { ...EXPERT_TUCK }, dodge: DODGE.model };

beforeAll(() => Object.assign(EXPERT_TUCK, { on: true, band: 0.3 }));
afterAll(() => {
  Object.assign(EXPERT_TUCK, saved.tuck);
  DODGE.model = saved.dodge;
});

describe('a clean expert descent wins every Classic Hard course', () => {
  for (const biome of ['alpine', 'fjord', 'whiteout'] as BiomeId[])
    for (const len of ['sprint', 'standard'] as const)
      it(`${biome} ${len}`, () => {
        DODGE.model = null;
        const r = measure({ biome, len, diff: 'hard', seed: 'CLASSIC', policy: biome === 'whiteout' ? 'informed2NoLee' : 'blind', pole: true, fjordRead: biome === 'fjord' });
        expect(r.crashes, `${biome} ${len} crash log: ${r.crashLog.join('; ')}`).toBe(0);
        expect(r.outcome, `${biome} ${len}: closest gap ${r.minGap} m`).toBe('victory');
      }, 900_000);
});

describe('Classic Hard is winnable by realistic skilled play', () => {
  for (const biome of ['alpine', 'fjord', 'whiteout'] as BiomeId[])
    for (const len of ['sprint', 'standard'] as const)
      it(`${biome} ${len}`, () => {
        const outcomes: string[] = [];
        for (const seed of SEEDS) {
          DODGE.model = { ...HUMAN_DODGE, seed };
          const r = measure({ biome, len, diff: 'hard', seed: 'CLASSIC', policy: biome === 'whiteout' ? 'informed2NoLee' : 'blind', pole: true, fjordRead: biome === 'fjord' });
          outcomes.push(r.outcome);
        }
        const wins = outcomes.filter((o) => o === 'victory').length;
        expect(wins, `${biome} ${len}: ${outcomes.join(' ')}`).toBeGreaterThanOrEqual(NEED);
      }, 900_000);
});

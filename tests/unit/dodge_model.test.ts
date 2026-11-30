// Round 7 (review F6-5): the simulator's human-plausible snowball reader — deterministic, reacts late,
// misses some marks; the perfect reader is unchanged.
import { describe, expect, it } from 'vitest';
import { HUMAN_DODGE } from '../../src/game/simulate';

describe('human-plausible snowball reader', () => {
  it('has a reaction time, a miss rate and a softer correction than the perfect reader', () => {
    expect(HUMAN_DODGE.reaction).toBeGreaterThanOrEqual(0.4);
    expect(HUMAN_DODGE.miss).toBeGreaterThan(0);
    expect(HUMAN_DODGE.strength).toBeLessThan(0.5);
  });
  it('the simulator honours it: reaction gate, per-ball miss, strength', async () => {
    const src = ((await import('node:fs' as string)) as { readFileSync(p: string, e: string): string }).readFileSync('src/game/simulate.ts', 'utf8');
    expect(src).toMatch(/if \(model && \(b\.t < model\.reaction \|\| !ballNoticed\(b, model\)\)\) continue;/);
    expect(src).toMatch(/model \? model\.strength : 0\.5/);
  });
});

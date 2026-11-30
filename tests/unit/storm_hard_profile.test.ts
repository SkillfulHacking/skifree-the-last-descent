/**
 * Round 8 (owner item 1): Hard's extra challenge on the Whiteout comes from the weather, never the Yeti.
 * On Hard the storms last longer and the clear windows are shorter, the open crest takes a stronger
 * crosswind and the lee shelters more. The environment sets the profile for its difficulty; the
 * course's layout (hazards) is the same on every difficulty.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '../../src/world/biomes';
import { buildMountain, makeCourse, worldSeed } from '../../src/game/CourseConfig';
import { BiomeEnvironment } from '../../src/world/capabilities/environment';
import { frontAt, setStormDifficulty, stormHardActive, STORM_HARD, WHITEOUT_WEATHER } from '../../src/world/biomes/whiteout/storm';
import { yetiSpeedFor } from '../../src/game/CourseConfig';

const course = (difficulty: 'normal' | 'hard') => makeCourse('classic', 'standard', { biome: 'whiteout', difficulty });
const stormShare = (seed: number) => {
  let storm = 0;
  for (let t = 0; t < 1200; t += 0.5) if (frontAt(t, seed).phase === 'storm') storm++;
  return storm / 2400;
};

// the profile is a proposal, off in the game (balance/r8/README.md); these tests switch it on
beforeEach(() => {
  STORM_HARD.on = true;
});
afterEach(() => {
  setStormDifficulty('normal');
  STORM_HARD.on = false;
});

describe('the Whiteout Hard storm profile', () => {
  it('the environment sets the profile for its difficulty', () => {
    const m = buildMountain(course('hard'));
    new BiomeEnvironment(m, worldSeed(course('hard')), { difficulty: 'hard' });
    expect(stormHardActive()).toBe(true);
    new BiomeEnvironment(m, worldSeed(course('normal')), { difficulty: 'normal' });
    expect(stormHardActive()).toBe(false);
  });
  it('storms take a larger share of the time on Hard', () => {
    setStormDifficulty('normal');
    const n = stormShare(1234);
    setStormDifficulty('hard');
    const h = stormShare(1234);
    expect(h).toBeGreaterThan(n + 0.03);
  });
  it('the layout is the same on every difficulty (hazard instances identical)', () => {
    const mN = buildMountain(course('normal'));
    const mH = buildMountain(course('hard'));
    const eN = new BiomeEnvironment(mN, worldSeed(course('normal')), { difficulty: 'normal' });
    const eH = new BiomeEnvironment(mH, worldSeed(course('hard')), { difficulty: 'hard' });
    const strip = (h: { kind: string; x: number; z: number; r: number }) => [h.kind, h.x, h.z, h.r];
    expect(eH.hazards.peek(0, mH.finishZ).map(strip)).toEqual(eN.hazards.peek(0, mN.finishZ).map(strip));
  });
  it('is off in the game by default', () => {
    STORM_HARD.on = false;
    setStormDifficulty('hard');
    expect(stormHardActive()).toBe(false);
    expect(WHITEOUT_WEATHER.hardCoupling?.()).toBeNull();
  });
  it('Hard couples the crosswind more strongly; the Yeti is untouched by the profile', () => {
    expect(WHITEOUT_WEATHER.hardCoupling?.()?.groundSlip).toBe(STORM_HARD.groundSlip);
    expect(STORM_HARD.groundSlip).toBeGreaterThan(WHITEOUT_WEATHER.coupling.groundSlip!);
    const before = yetiSpeedFor('hard', 'whiteout');
    setStormDifficulty('hard');
    expect(yetiSpeedFor('hard', 'whiteout')).toBe(before);
  });
});

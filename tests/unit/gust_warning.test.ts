/**
 * Round 8, owner item 1: the Whiteout Classic Hard Sprint keyboard losses came from a blizzard gust that
 * knocks a skier still tucked when it reaches full strength (balance/r8/TUCK.md). Standing up in time
 * avoids it; the advice was a caption only. gustWarningDue drives the non-caption warning (the HUD stance
 * chip, a sound and a rumble): this test runs it against a real blizzard cell of the Classic course.
 */
import { describe, expect, it } from 'vitest';
import '../../src/world/biomes';
import { buildMountain, makeCourse, worldSeed } from '../../src/game/CourseConfig';
import { BiomeEnvironment } from '../../src/world/capabilities/environment';
import { BLIZZARD, BLIZZARD_KNOCK_R, blizzardStrength } from '../../src/world/biomes/whiteout/hazards';
import { getHazardKind, hazardPhase, type HazardInstance } from '../../src/world/hazards/hazard';
import { gustWarningDue } from '../../src/game/gustWarning';

const c = makeCourse('classic', 'sprint', { biome: 'whiteout', difficulty: 'hard' });
const m = buildMountain(c);
const env = new BiomeEnvironment(m, worldSeed(c), { difficulty: 'hard' });
const cell = env.hazards.peek(0, m.finishZ).find((h) => h.kind === 'blizzard')!;
const strength = (t: number) => {
  const p = hazardPhase(getHazardKind('blizzard'), cell, t);
  return blizzardStrength(p.phase, p.u);
};
// the first moment the cell reaches knock strength
let tKnock = 0;
for (let t = 0; t < 400; t += 0.05)
  if (strength(t) > BLIZZARD.knockAt) {
    tKnock = t;
    break;
  }
const only = { empty: false, near: (_x: number, _z: number, _r: number, out: HazardInstance[]) => ((out.length = 0), out.push(cell), out) };
const skier = (over: Partial<Parameters<typeof gustWarningDue>[1]> = {}) => ({ pos: { x: cell.x, z: cell.z - 10 }, vel: { x: 0, z: 19 }, tuck: 1, speed: 19, grounded: true, crashed: false, time: tKnock - 1, ...over });

describe('gust stance warning', () => {
  it('found a cell that reaches knock strength', () => {
    expect(cell).toBeTruthy();
    expect(tKnock).toBeGreaterThan(0);
  });
  it('warns a tucked, fast skier inside the knock radius before the gust reaches knock strength', () => {
    expect(gustWarningDue(only, skier(), 2.2)).toBe(true);
    expect(gustWarningDue(only, skier({ time: tKnock - 2 }), 2.2)).toBe(true);
  });
  it('a skier heading into the cell is warned before arriving (position in `lead` s)', () => {
    expect(gustWarningDue(only, skier({ pos: { x: cell.x, z: cell.z - BLIZZARD_KNOCK_R - 30 } }), 2.2)).toBe(true);
  });
  it('no warning when standing up, slow, airborne, crashed, far away, or long before the gust', () => {
    expect(gustWarningDue(only, skier({ tuck: 0.2 }), 2.2)).toBe(false);
    expect(gustWarningDue(only, skier({ speed: 10 }), 2.2)).toBe(false);
    expect(gustWarningDue(only, skier({ grounded: false }), 2.2)).toBe(false);
    expect(gustWarningDue(only, skier({ crashed: true }), 2.2)).toBe(false);
    expect(gustWarningDue(only, skier({ pos: { x: cell.x + 400, z: cell.z } }), 2.2)).toBe(false);
    expect(gustWarningDue(only, skier({ time: tKnock - 12 }), 2.2)).toBe(false);
  });
});

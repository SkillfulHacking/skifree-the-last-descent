/**
 * Round 9, W-110: a held-out Whiteout Hard Sprint course (R7V-24) was lost by every simulated skilled
 * player with no crash. The cause (balance/r9/W110.md): on long exposed ridge stretches the storm slows
 * the skier to the Yeti's pace, so each forced dodge costs ground that is never won back, and the
 * shortest throws left ~1.15 s from the mark to the danger window.
 *
 * The fix is on the projectiles: (a) every throw leaves at least SNOWBALL.minWarn s from the landing
 * mark to its danger window, and (d) a throw costs the Yeti a stride (YETI.throwSlow for throwHold s).
 * Both rules run the same in the game (GameSession.stepSnowballs) and the simulation.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import '../../src/world/biomes';
import { measure, DODGE } from '../sim/balance';
import { EXPERT_TUCK } from '../sim/whiteoutDriver';
import { HUMAN_DODGE } from '../../src/game/simulate';
import { SNOWBALL, SnowballBarrage, type SnowballEvent } from '../../src/yeti/Snowballs';
import { YETI, YetiAI } from '../../src/yeti/YetiAI';
import { buildMountain, makeCourse } from '../../src/game/CourseConfig';

const saved = { tuck: { ...EXPERT_TUCK }, dodge: DODGE.model };
beforeAll(() => Object.assign(EXPERT_TUCK, { on: true, band: 0.3 }));
afterAll(() => {
  Object.assign(EXPERT_TUCK, saved.tuck);
  DODGE.model = saved.dodge;
});

/** a barrage with the skier running straight downhill 60 m ahead of the Yeti: every throw it makes */
function throws(n = 400): SnowballEvent[] {
  const b = new SnowballBarrage(7, () => 0);
  const out: SnowballEvent[] = [];
  const yeti = { x: 0, y: 0, z: 0 };
  const skier = { pos: { x: 0, y: 0, z: 60 }, vel: { x: 0, y: 0, z: 18 } };
  for (let i = 0; i < n * 120; i++) {
    yeti.z += 18 / 120;
    skier.pos.z += 18 / 120;
    b.update(1 / 120, yeti, skier, true, out);
  }
  return out.filter((e) => e.type === 'throw');
}

describe('(a) every throw leaves time to react and move', () => {
  it('the landing mark always appears at least minWarn s before the danger window', () => {
    expect(SNOWBALL.minWarn).toBeGreaterThanOrEqual(1.6);
    const ts = throws();
    expect(ts.length).toBeGreaterThan(30);
    for (const e of ts) if (e.type === 'throw') expect(e.ball.flight - SNOWBALL.dangerBefore).toBeGreaterThanOrEqual(SNOWBALL.minWarn - 1e-9);
  });
});

describe('(d) a throw costs the Yeti a stride', () => {
  it('after a wind-up he wants to run throwSlow slower, for throwHold s, then as before', () => {
    expect(YETI.throwSlow).toBeGreaterThan(0);
    const m = buildMountain(makeCourse('classic', 'sprint', { biome: 'whiteout', difficulty: 'hard' }));
    const ai = new YetiAI(m, null);
    const z0 = 600;
    ai.pos.set(m.routeX(z0), m.heightAt(m.routeX(z0), z0), z0);
    ai.startChase(null);
    const target = { pos: new THREE.Vector3(m.routeX(z0 + 70), 0, z0 + 70), vel: new THREE.Vector3(0, 0, 17), airborne: false, down: false };
    const step = () => {
      target.pos.z += 17 / 120;
      target.pos.x = m.routeX(target.pos.z);
      ai.update(1 / 120, target);
      return ai.desired;
    };
    for (let i = 0; i < 6 * 120; i++) step();
    const before = step();
    ai.beginThrow();
    const during = step();
    expect(during).toBeCloseTo(before * (1 - YETI.throwSlow), 0);
    for (let i = 0; i < YETI.throwHold * 120 + 2; i++) step();
    expect(step()).toBeGreaterThan(during + 1);
  });
});

describe('W-110 regression: R7V-24 Whiteout Hard Sprint is winnable by skilled play', () => {
  it('a clean expert with a human snowball reader wins it (was lost for every reader seed)', () => {
    const outcomes: string[] = [];
    for (const seed of [1, 2, 3]) {
      DODGE.model = { ...HUMAN_DODGE, seed };
      const r = measure({ biome: 'whiteout', len: 'sprint', diff: 'hard', seed: 'R7V-24', policy: 'informed2NoLee', pole: true });
      outcomes.push(`${r.outcome}/${r.crashes}`);
    }
    // every reader seed wins, and without a crash
    expect(outcomes).toEqual(['victory/0', 'victory/0', 'victory/0']);
  }, 900_000);
});

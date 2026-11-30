// Round 7 (owner ruling 1, option A): the visible, bounded pursuit (YETI.pursuit.mode = 'states').
// Pins its guarantees: states with hysteresis, a stamina bound on the sprint, no speed discontinuity,
// the acceleration limits, the gentle-ground cap in every state, and no hidden near/far catch-up terms.
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '../../src/world/biomes';
import { buildMountain, makeCourse } from '../../src/game/CourseConfig';
import { YETI, YetiAI, tuckedTerminalSpeed, type PursuitState } from '../../src/yeti/YetiAI';
import { zAtSlope } from '../sim/pursuitProbe';

const m = buildMountain(makeCourse('classic', 'standard', { biome: 'alpine', difficulty: 'normal' }));
const DT = 1 / 60;

/** drive a Yeti on a 15° stretch with the skier held at gap(t) ahead; record state, speed, effort */
function run(gapAt: (t: number) => number, seconds: number, z0 = zAtSlope(m, 15)) {
  const y = new YetiAI(m, null);
  y.place(m.routeX(z0), z0, 0);
  y.startChase(null);
  const target = { pos: new THREE.Vector3(), vel: new THREE.Vector3(0, 0, 18), airborne: false };
  const out: { t: number; st: PursuitState; shown: PursuitState; v: number; e: number; desired: number }[] = [];
  for (let i = 0; i < seconds / DT; i++) {
    const t = i * DT;
    const x = m.routeX(z0);
    y.pos.set(x, m.heightAt(x, z0), z0);
    y.heading = 0;
    const g = gapAt(t);
    target.pos.set(x, m.heightAt(x, z0 + g), z0 + g);
    y.update(DT, target);
    out.push({ t, st: y.pursuitState, shown: y.shownState, v: y.speed, e: y.effort, desired: y.desired });
  }
  return out;
}

describe('visible pursuit states', () => {
  let keep: string;
  beforeEach(() => {
    keep = YETI.pursuit.mode;
    YETI.pursuit.mode = 'states';
  });
  afterEach(() => {
    YETI.pursuit.mode = keep as typeof YETI.pursuit.mode;
  });
  const S = YETI.states;

  it('tracking at a mid gap: his ordinary pace, no effort, no distance term', () => {
    const r = run(() => (S.huntExit + S.huntEnter) / 2, 12);
    const tail = r.slice(-60);
    expect(tail.every((p) => p.st === 'tracking' && p.e === 0)).toBe(true);
    // (round 8, B7-9) his ground pace on this 15° stretch, not a flat base speed
    const G = S.ground;
    const want = Math.min(G.base + G.perDeg * 15, Math.max(YETI.pursuit.runFloor, tuckedTerminalSpeed(15)));
    expect(tail.at(-1)!.v).toBeGreaterThan(want * 0.8);
    expect(tail.at(-1)!.v).toBeLessThan(want * 1.05);
    // and it does not depend on the gap while tracking
    const r2 = run(() => S.huntExit + 5, 12);
    expect(r2.at(-1)!.v).toBeCloseTo(tail.at(-1)!.v, 1);
  });

  it('(round 8, B7-9) his own pace follows the ground: faster on steeper ground, slower in deep powder', () => {
    const at = (deg: number) => run(() => (S.huntExit + S.huntEnter) / 2, 10, zAtSlope(m, deg)).at(-1)!.v;
    expect(at(18)).toBeGreaterThan(at(12) + 0.5);
    expect(S.ground.snow.powder!).toBeLessThan(1);
    expect(S.ground.snow.packed!).toBeGreaterThan(1);
  });

  it('(round 8, B7-10) a lunge does not stack on a sprint: extra speed is the larger of the two', () => {
    // a sprint from a large lead, then the skier is suddenly within lunge range
    const r = run((t) => (t < S.tell + 4 ? S.huntEnter + 60 : YETI.lungeRange - 3), S.tell + 6);
    // his own pace here (tracking), plus the larger extra, never both
    const own = run(() => (S.huntExit + S.huntEnter) / 2, 10).at(-1)!.v;
    for (const p of r) expect(p.desired).toBeLessThanOrEqual(own + Math.max(S.huntBoost, YETI.lungeBoost) + 0.05);
  });

  it('a large lead: roar (tell) first, then a sprint, bounded by stamina, then winded', () => {
    const r = run(() => S.huntEnter + 60, S.tell + S.huntMax + S.recover + 3);
    const seq = r.map((p) => p.st).filter((s, i, a) => i === 0 || s !== a[i - 1]);
    expect(seq.slice(0, 4)).toEqual(['tracking', 'tell', 'hunting', 'winded']);
    // every continuous sprint lasts at most huntMax s
    let run_ = 0;
    let longest = 0;
    for (const p of r) {
      run_ = p.st === 'hunting' ? run_ + DT : 0;
      longest = Math.max(longest, run_);
    }
    expect(longest).toBeLessThanOrEqual(S.huntMax + DT);
    const own = run(() => (S.huntExit + S.huntEnter) / 2, 10).at(-1)!.v;
    expect(Math.max(...r.map((p) => p.v))).toBeLessThanOrEqual(own + S.huntBoost + 0.05);
  });

  it('(review B7-7) a sprint cut short by the gap still earns the rest: no chained sprints', () => {
    // the gap far, then inside huntExit after 3 s of sprinting, then far again at once — every 4 s
    const r = run((t) => (t % 4 < 3 ? 200 : 40), 30);
    const starts = r.filter((p, i) => i > 0 && p.st === 'hunting' && r[i - 1]!.st !== 'hunting').map((p) => p.t);
    expect(starts.length).toBeGreaterThan(1);
    for (let i = 1; i < starts.length; i++) expect(starts[i]! - starts[i - 1]!).toBeGreaterThanOrEqual(S.rest);
  });

  it('(review B7-8) the HUD keeps saying sprinting while the sprint effort is still meaningful', () => {
    const r = run((t) => (t < 6 ? 200 : 40), 12);
    for (const p of r) if (p.e > 0.15) expect(p.shown === 'hunting' || p.st === 'winded' || p.st === 'lunging').toBe(true);
    expect(r.some((p) => p.st !== 'hunting' && p.shown === 'hunting')).toBe(true);
  });

  it('hysteresis: a gap hovering around the entry threshold does not flicker the state', () => {
    // ±8 m around huntEnter, every 0.5 s: once hunting, he stays until huntExit (or stamina)
    const r = run((t) => S.huntEnter + (Math.floor(t * 2) % 2 ? 8 : -8), 8);
    const changes = r.filter((p, i) => i > 0 && p.st !== r[i - 1]!.st).length;
    expect(changes).toBeLessThanOrEqual(3);
  });

  it('no discontinuity: effort and speed change within their rate limits', () => {
    const r = run((t) => (t < 3 ? 40 : t < 15 ? 200 : 40), 22);
    for (let i = 1; i < r.length; i++) {
      expect(Math.abs(r[i]!.e - r[i - 1]!.e)).toBeLessThanOrEqual(Math.max(S.effortUp, S.effortDown) * DT + 1e-9);
      expect(r[i]!.v - r[i - 1]!.v).toBeLessThanOrEqual(YETI.accel * DT + 1e-9);
      expect(r[i - 1]!.v - r[i]!.v).toBeLessThanOrEqual(12 * DT + 1e-9);
    }
  });

  it('the gentle-ground cap holds while hunting', () => {
    const z = zAtSlope(m, 8, 300, 9800);
    expect(Number.isFinite(z)).toBe(true);
    const r = run(() => S.huntEnter + 80, S.tell + 6, z);
    const cap = Math.max(YETI.pursuit.runFloor, tuckedTerminalSpeed(m.slopeDeg(z))) + YETI.pursuit.gentleMargin;
    expect(r.some((p) => p.st === 'hunting')).toBe(true);
    for (const p of r) expect(p.v).toBeLessThanOrEqual(cap + 0.05);
  });

  it('closing within striking distance; the lunge is reported as lunging', () => {
    const r = run(() => 10, 3);
    expect(r.some((p) => p.st === 'closing')).toBe(true);
    expect(r.some((p) => p.st === 'lunging')).toBe(true);
  });

  it('the legacy near/far terms play no part in states mode', () => {
    const near = run(() => 100, 10).at(-1)!.v;
    const keepB = YETI.catchUpBoost;
    const keepF = YETI.pursuit.farBoost;
    YETI.catchUpBoost = 50;
    YETI.pursuit.farBoost = 50;
    try {
      expect(run(() => 100, 10).at(-1)!.v).toBeCloseTo(near, 6);
    } finally {
      YETI.catchUpBoost = keepB;
      YETI.pursuit.farBoost = keepF;
    }
  });
});

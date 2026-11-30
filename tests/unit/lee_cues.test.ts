/**
 * Round 9 (owner priority 2: teach the lee). The HUD's shelter reading is the physics' own lee term:
 * the shoulder on the side the front's wind pushes the skier, only while a front is up; the wind meter
 * shows steady bars and names shelter.
 */
import '../support/fakeDom';
import { describe, expect, it } from 'vitest';
import '../../src/world/biomes';
import { buildMountain, makeCourse, worldSeed } from '../../src/game/CourseConfig';
import { frontAt, leeShelter, LEE, whiteoutExposure } from '../../src/world/biomes/whiteout/storm';
import { Hud } from '../../src/ui/Hud';

const c = makeCourse('classic', 'sprint', { biome: 'whiteout', difficulty: 'normal' });
const m = buildMountain(c);
const seed = worldSeed(c);

/** the first time a front is at full storm, and one in clear weather */
function times() {
  let storm = -1;
  let clear = -1;
  for (let t = 0; t < 900 && (storm < 0 || clear < 0); t += 0.5) {
    const f = frontAt(t, seed);
    if (storm < 0 && f.phase === 'storm' && f.s > 0.9) storm = t;
    if (clear < 0 && f.s === 0) clear = t;
  }
  return { storm, clear };
}

describe('lee shelter', () => {
  const { storm, clear } = times();
  it('there is a storm and a calm spell to test', () => {
    expect(storm).toBeGreaterThan(0);
    expect(clear).toBeGreaterThanOrEqual(0);
  });
  it('downwind shoulder in a storm: sheltered; upwind, on the line, or in calm: not', () => {
    const f = frontAt(storm, seed);
    for (const z of [600, 1400, 2200]) {
      const rx = m.routeX(z);
      expect(leeShelter(m, rx + f.dir * (LEE.to + 1), z, storm, seed)).toBeGreaterThan(0.4);
      expect(leeShelter(m, rx - f.dir * (LEE.to + 1), z, storm, seed)).toBe(0);
      expect(leeShelter(m, rx, z, storm, seed)).toBe(0);
      expect(leeShelter(m, rx + f.dir * (LEE.to + 1), z, clear, seed)).toBe(0);
    }
  });
  it('is exactly what the physics takes off the exposure', () => {
    const f = frontAt(storm, seed);
    for (const z of [600, 1400, 2200])
      for (const off of [0, 6, 13]) {
        const x = m.routeX(z) + f.dir * off;
        const open = whiteoutExposure(m, m.routeX(z), z, storm, seed);
        const here = whiteoutExposure(m, x, z, storm, seed);
        // same segment blend; the alternate-lane term only applies on the alt lines (not at these points)
        if (m.altLane(x, z) > 0) continue;
        expect(here).toBeCloseTo(open * (1 - leeShelter(m, x, z, storm, seed)), 6);
      }
  });
});

describe('wind meter', () => {
  const h = new Hud(document.createElement('div') as unknown as HTMLElement, {} as never);
  it('five steady bars, named shelter, hidden when null', () => {
    h.setWind(0.6, false);
    expect(h.windMeterText).toBe('WIND ▮▮▮▯▯');
    h.setWind(0.2, true);
    expect(h.windMeterText).toBe('WIND ▮▯▯▯▯  SHELTERED');
    h.setWind(null);
    expect(h.windMeterText).toBeNull();
  });
});

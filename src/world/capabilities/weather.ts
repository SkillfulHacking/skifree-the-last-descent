/**
 * Weather capability: wind, visibility and snowfall as a pure, deterministic function of
 * (position, time, seed). No three.js, no Math.random: the same course and run time always give
 * the same weather, so it can be tested and replayed.
 *
 * Rendering reads it every frame (Environment.applyWeather: fog density, flake drift/opacity).
 * Physics reads it through the environment hook with an explicit coupling (crosswind acceleration
 * while airborne, balance wobble from gusts while grounded). Alpine's coupling is zero, so its
 * physics are untouched; its sample reproduces the constants the renderer always used
 * (flake drift windX = 1, base fog, base flakes).
 */
import { clamp, fbm, gnoise, smoothstep } from '../../core/rng';

export interface WeatherSample {
  /** wind at the skier, m/s (+X = the skier's left when facing downhill, +Z = downhill) */
  windX: number;
  windZ: number;
  /** × the biome's base fog density (1 = biome default, > 1 = thicker / lower visibility) */
  visibility: number;
  /** × the biome's ambient flake opacity (1 = biome default, 0 = no falling snow) */
  snowfall: number;
  /** 0..1 gustiness right now (drives balance coupling and audio) */
  gust: number;
  /**
   * 0..1 storm intensity (Whiteout: dims the daylight, greys the fog, drives the storm audio and HUD).
   * Absent or 0 = fair weather; models that never storm leave it out.
   */
  storm?: number;
}

export interface WeatherCoupling {
  /** airborne crosswind: acceleration (m/s²) = airborne × wind (m/s). 0 = none. Keep ≤ ~0.15. */
  airborne: number;
  /** grounded balance: wobble = balance × gust (0..1). 0 = none. Keep ≤ ~0.5. */
  balance: number;
  /**
   * grounded headwind, per game difficulty: extra quadratic drag (TUNING.dragUpright units) =
   * headwind[difficulty] × gust factor (wind speed / its mean) × the location's long-course easing.
   * Slows a skier into a steady breeze without pushing them sideways. Absent/0 = none.
   * Keep ≤ ~0.003.
   */
  headwind?: Readonly<Record<'relaxed' | 'normal' | 'hard', number>>;
  /**
   * Optional (Whiteout, W-014): grounded crosswind side-slip (m/s per m/s of exposure-scaled
   * crosswind): the wind blows a skier on open, wind-scoured snow sideways — more on low-grip hard
   * pack (× (2 − grip)), resisted by the edges like any side-slip (SLIP_EDGE: a tuck gives it more,
   * pizza and edging less). Absent/0 = none. Keep the result ≤ ~2 m/s.
   */
  groundSlip?: number;
  /**
   * Optional (Whiteout, W-014): extra drag per m/s of that crosswind slip — holding a line against a
   * crosswind on hard pack means skidding the edges, which costs speed. With `groundSlip`: exposed
   * hard pack is fast in fair weather and slow in a storm (the sheltered line's case). 0 = none.
   */
  skidDrag?: number;

}

export interface WeatherModel {
  readonly id: string;
  /** true when `sample` never changes (lets the engine sample once) */
  readonly static?: boolean;
  readonly coupling: WeatherCoupling;
  sample(x: number, z: number, t: number, seed: number, out: WeatherSample): WeatherSample;
  /**
   * Optional 0..1 exposure of the ground at (x, z) to the wind (1 = fully exposed, the default):
   * BiomeEnvironment scales the airborne, balance and headwind couplings by it, so sheltered lines
   * (trees, gullies) ski calmer than exposed ones. Pure; given the course.
   */
  exposure?(m: ExposureQuery, x: number, z: number, t?: number, seed?: number): number;
  /**
   * Optional storm-front forecast at time t (Whiteout): what the HUD and the captions telegraph —
   * the phase, seconds until it changes, which side the wind blows from (+1 = from the skier's
   * right, toward +X) and the intensity. Null/absent: no fronts.
   */
  front?(t: number, seed: number): WeatherFront | null;
  /**
   * (round 9, owner priority 2) 0..1: how much of the front's wind the ground at (x, z) takes away
   * (the lee). With `front`; absent = no lee.
   */
  shelter?(m: ExposureQuery, x: number, z: number, t: number, seed: number): number;
  /**
   * Optional (round 8, owner item 1: Hard's extra challenge comes from the weather, not the Yeti): the
   * environment tells the weather which game difficulty it is built for, before any sample. The course's
   * layout never changes with difficulty; only how the weather behaves over time and how hard it blows.
   */
  setDifficulty?(d: 'relaxed' | 'normal' | 'hard'): void;
  /** (round 8) Hard's overrides of the crosswind side-slip and its skid drag, when a Hard weather profile is on */
  hardCoupling?(): { groundSlip?: number; skidDrag?: number } | null;
  /**
   * Optional: ground the obstacle field keeps free of rock and trees between z0 and z1 because the
   * weather asks the skier to ski there (Whiteout: the lee shoulders either side of the racing line).
   * Pure in (m, z0, z1).
   */
  clearZones?(m: ExposureQuery, z0: number, z1: number): ReadonlyArray<{ x: number; z: number; hx: number; hz: number }>;
}

export interface WeatherFront {
  phase: 'clear' | 'build' | 'storm' | 'ease';
  left: number;
  dir: number;
  s: number;
}

/** what an exposure model may read from the course (a Mountain satisfies it) */
export interface ExposureQuery {
  routeX(z: number): number;
  /** terrain height (a Mountain has it; optional so light test doubles need not) */
  heightAt?(x: number, z: number): number;
  centerX?(z: number): number;
  halfWidth(z: number): number;
  altLane(x: number, z: number): number;
  readonly profile: { segmentAt(z: number): string; finishZ: number; /** (W-080) an alternate line here (null: none) */ altRouteX?(z: number): number | null };
}

export function makeWeatherSample(): WeatherSample {
  return { windX: 1, windZ: 0, visibility: 1, snowfall: 1, gust: 0 };
}

export const CALM: Readonly<WeatherCoupling> = Object.freeze({ airborne: 0, balance: 0 });

/** Alpine: today's constants (flakes drift with windX = 1; base fog; base snowfall; no physics). */
export const ALPINE_WEATHER: WeatherModel = {
  id: 'alpine',
  static: true,
  coupling: CALM,
  sample(_x, _z, _t, _seed, out) {
    out.windX = 1;
    out.windZ = 0;
    out.visibility = 1;
    out.snowfall = 1;
    out.gust = 0;
    return out;
  },
};

export interface ParametricWeather {
  id: string;
  /** mean wind, m/s */
  wind: readonly [number, number];
  /** gust amplitude as a fraction of the mean (0..1.5) and gust timescale (s) */
  gustiness: number;
  gustPeriod: number;
  /** slow weather fronts: period (s) and how far visibility/snowfall swing over a front */
  frontPeriod: number;
  visibility: readonly [number, number];
  snowfall: readonly [number, number];
  /** local fog banks: probability-like coverage 0..1 and the visibility multiplier inside one */
  fogBanks?: { coverage: number; visibility: number; size: number };
  coupling: WeatherCoupling;
}

/**
 * A ready-made deterministic model: mean wind + gusts (time noise), slow "fronts" that move
 * visibility and snowfall between their ranges, and optional stationary fog banks (space noise).
 * Fjord: light steady crosswind, clear. Whiteout: strong gusts, fronts, fog banks.
 */
export function parametricWeather(p: ParametricWeather): WeatherModel {
  return {
    id: p.id,
    coupling: p.coupling,
    sample(x, z, t, seed, out) {
      const g = clamp(0.5 + 0.5 * gnoise(t / p.gustPeriod, 0.37, seed + 101), 0, 1);
      const k = 1 + p.gustiness * (2 * g - 1);
      // the gust direction wanders slightly
      const veer = 0.25 * gnoise(t / (p.gustPeriod * 3), 1.7, seed + 102);
      const c = Math.cos(veer);
      const s = Math.sin(veer);
      out.windX = (p.wind[0] * c - p.wind[1] * s) * k;
      out.windZ = (p.wind[0] * s + p.wind[1] * c) * k;
      out.gust = clamp(p.gustiness * g, 0, 1);
      const front = smoothstep(-0.4, 0.4, fbm(t / p.frontPeriod, 0.5, seed + 103, 2));
      out.visibility = p.visibility[0] + (p.visibility[1] - p.visibility[0]) * front;
      out.snowfall = p.snowfall[0] + (p.snowfall[1] - p.snowfall[0]) * front;
      if (p.fogBanks) {
        const n = 0.5 + 0.5 * fbm(x / p.fogBanks.size, z / p.fogBanks.size, seed + 104, 2);
        const inBank = smoothstep(1 - p.fogBanks.coverage, 1 - p.fogBanks.coverage + 0.12, n);
        out.visibility *= 1 + (p.fogBanks.visibility - 1) * inBank;
      }
      return out;
    },
  };
}

/** Problems with a model (empty = fine): sample it over a grid of space/time. */
export function validateWeather(m: WeatherModel, seed = 1): string[] {
  const out: string[] = [];
  const c = m.coupling;
  if (!(c.airborne >= 0 && c.airborne <= 0.3)) out.push(`coupling.airborne=${c.airborne} outside [0, 0.3]`);
  if (!(c.balance >= 0 && c.balance <= 1)) out.push(`coupling.balance=${c.balance} outside [0, 1]`);
  for (const [d, v] of Object.entries(c.headwind ?? {})) if (!(v >= 0 && v <= 0.004)) out.push(`coupling.headwind.${d}=${v} outside [0, 0.004]`);
  const s = makeWeatherSample();
  for (let t = 0; t < 600; t += 37)
    for (let z = 0; z < 6000; z += 1300) {
      m.sample(0, z, t, seed, s);
      if (![s.windX, s.windZ, s.visibility, s.snowfall, s.gust].every(Number.isFinite)) out.push(`non-finite sample at z=${z} t=${t}`);
      else if (s.visibility <= 0 || s.visibility > 24) out.push(`visibility=${s.visibility} outside (0, 24] at z=${z} t=${t}`);
      else if (s.snowfall < 0 || s.snowfall > 4) out.push(`snowfall=${s.snowfall} outside [0, 4]`);
      else if (Math.hypot(s.windX, s.windZ) > 40) out.push(`wind ${Math.hypot(s.windX, s.windZ).toFixed(1)} m/s > 40`);
      else if (s.storm !== undefined && !(s.storm >= 0 && s.storm <= 1)) out.push(`storm=${s.storm} outside [0, 1]`);
      if (out.length > 4) return out;
    }
  return out;
}

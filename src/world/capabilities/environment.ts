/**
 * BiomeEnvironment: a location's gameplay environment for one course — the surface model, the
 * weather model and the streamed hazard field — composed into the single PhysicsEnvironment hook
 * that SkierPhysics calls every fixed step. Pure (no three.js): the same object drives the game
 * (World owns it and streams it with the obstacles), headless simulations and unit tests.
 *
 * Gameplay moments are reported through `listen()` as typed EnvironmentEvents, so a gameplay
 * event bus (achievements, stats, audio cues) can subscribe without the environment knowing about
 * it. Alpine produces surface-change events only (it has no hazards and calm physics).
 */
import { smoothstep } from '../../core/rng';
import type { SurfaceType } from '../../core/types';
import type { Mountain } from '../course';
import { HEADWIND_STANCE, SLIP_EDGE, type EnvQuery, type EnvSample, type PhysicsEnvironment } from '../../physics/environment';
import { capabilitiesOf, type BiomeCapabilities, type GameDifficulty } from './index';
import { combineSurface, resetSurface, type SurfaceQuery, type SurfaceWeights } from './surface';
import { makeWeatherSample, type WeatherSample } from './weather';
import { HazardField } from '../hazards/field';
import { getHazardKind, hazardPhase, type HazardContact, type HazardEffect, type HazardInstance, type HazardKind, type HazardPhase } from '../hazards/hazard';

export type EnvironmentEvent =
  /** the skier's surface changed (grounded only). Fires on Alpine too. */
  | { type: 'surface-change'; from: SurfaceType; to: SurfaceType; x: number; z: number; t: number }
  /** a nearby periodic hazard started warning (play `cue`, flash the marker) */
  | { type: 'hazard-telegraph'; hazard: HazardInstance; kind: string; cue: string | null; t: number }
  /** a nearby periodic hazard became dangerous */
  | { type: 'hazard-active'; hazard: HazardInstance; kind: string; cue: string | null; t: number }
  /** the skier entered / left a hazard's footprint */
  | { type: 'hazard-enter'; hazard: HazardInstance; kind: string; phase: HazardPhase; t: number }
  | { type: 'hazard-exit'; hazard: HazardInstance; kind: string; t: number }
  /** the hazard knocked or crashed the skier */
  | { type: 'hazard-hit'; hazard: HazardInstance; kind: string; effect: 'knock' | 'crash'; cue: string | null; t: number }
  /**
   * The skier went past a hazard they came close to (within `closest` m of its footprint edge).
   * `hit` false = survived it — the natural source of a HazardSurvived gameplay event.
   */
  | { type: 'hazard-passed'; hazard: HazardInstance; kind: string; hit: boolean; entered: boolean; closest: number; t: number }
  /**
   * (round 9, owner priority 3) the skier went over the ridge's corniced rim: they fall for
   * OVER_EDGE.fall seconds (seen, not cut away), then are put back on the piste at (x, z)
   */
  | { type: 'over-edge'; x: number; z: number; airborne: boolean; t: number };

export type EnvironmentListener = (e: EnvironmentEvent) => void;

/**
 * Sea-cliff rim guard (coastal locations): the onshore updraft (m/s², airborne) over the last
 * `reach` metres before the crest; past the crest by `over` m (grounded, or `drop` m below the
 * crest in the air) the skier is out of bounds and goes back to the route `back` m upslope.
 */
export const RIM_GUARD = { reach: 16, updraft: 30, over: 1.5, drop: 10, back: 6 } as const;

/**
 * Cornice stall recovery (coastal locations): a grounded skier who spends more than `time` s (net of
 * time spent faster) slower than `speed` m/s within `zone` m of the crest (where the cornice is at
 * ≥ 84 % strength — the cairns stand 7 m in — or past the crest short of RIM_GUARD.over) is put back
 * on the piste like the out-of-bounds rule, with its own cue. The cornice snow does not resist
 * heading inland, so this is a backstop (an idle or floundering skier), not the way out.
 */
/**
 * The ridge rim (Whiteout): updraft (m/s², toward the ridge) within `reach` m of the rim for an
 * airborne skier; over by more than `over` m (grounded, or `drop` m below the rim in the air) → put
 * back on the piste `back` m uphill. The first metres past the rim are the cornice's gentle roll-over,
 * so a skier who slides onto it sees the edge before the guard acts.
 */
export const RIDGE_GUARD = { reach: 14, updraft: 12, over: 8, drop: 8, back: 6 } as const;

export const CORNICE_STALL = { zone: 18, speed: 1, time: 3 } as const;

/**
 * (round 9, owner priority 3) going over the ridge's rim is a visible fall, not a cut: the skier keeps
 * falling (airborne) or wipes out on the flank (grounded) for `fall` s, then the usual relocation puts
 * them back on the piste RIDGE_GUARD.back m up the course. The same on every difficulty for now (on Hard
 * an off-edge fall may later end the run, once the edge reads reliably).
 */
export const OVER_EDGE = { fall: 1.1 } as const;

/** how far ahead (m) a periodic hazard's telegraph/active transitions are reported */
export const HAZARD_ALERT_RANGE = 150;
/** how close (m, from the footprint edge) the skier must come for a 'hazard-passed' report */
export const HAZARD_PASS_RANGE = 25;

interface Track {
  h: HazardInstance;
  k: HazardKind;
  phase: HazardPhase | null;
  inside: boolean;
  entered: boolean;
  hit: boolean;
  /** knock/crash already applied during the current contact */
  struck: boolean;
  closest: number;
}

/** a hazard effect's continuous influence: surface, wind, side-slip, airborne push (not crash / knock) */
function applyContinuous(e: HazardEffect, out: EnvSample, hw: [number, number, number, number, number]): void {
  if (e.surface) combineSurface(out.surface, e.surface);
  if (e.windX) hw[0] += e.windX;
  if (e.windZ) hw[1] += e.windZ;
  if (e.slipX) hw[2] += e.slipX;
  if (e.slipZ) hw[3] += e.slipZ;
  if (e.airPushX) hw[4] += e.airPushX;
}

export class BiomeEnvironment implements PhysicsEnvironment {
  readonly caps: BiomeCapabilities;
  readonly hazards: HazardField;
  readonly kinds: readonly HazardKind[];
  /** true when sampling can never change physics (Alpine): identity surface, calm, no hazards */
  readonly physicsIdentity: boolean;
  /** physics time of the last sample (hazard views and weather visuals follow this clock) */
  clock = 0;
  private listeners = new Set<EnvironmentListener>();
  private tracks = new Map<number, Track>();
  /** hazards already reported as passed (id → z): never tracked or reported again this run */
  private passed = new Map<number, number>();
  private near: HazardInstance[] = [];
  private lastSurface: SurfaceType | null = null;
  private w = makeWeatherSample();
  private sq: SurfaceQuery & { kind: SurfaceType; x: number; z: number; vx: number; vz: number; cached: SurfaceWeights | null };
  /** seconds the skier has been stalled in the cornice band (CORNICE_STALL), and the last sample time */
  private stall = 0;
  private stallT = 0;
  /** (round 9) a fall over the ridge's rim in progress: when it ends and where the skier goes back */
  private overEdge: { at: number; x: number; z: number } | null = null;

  /** × hazard effect strength for the game difficulty (HazardSetup.intensity) */
  readonly intensity: number;
  /** (Round 5, W-094) the weather building down the mountain on this difficulty (HazardSetup.builds) */
  private readonly build: { from: number; to: number; amount: number } | null;
  /** the hazard intensity at a point of the course (the difficulty's, × the build-up by then) */
  intensityAt(z: number): number {
    return this.build ? this.intensity * (1 + this.build.amount * smoothstep(this.build.from, this.build.to, z)) : this.intensity;
  }
  /** the weather's mean wind speed over a run (m/s), the reference for the headwind's gust factor */
  private readonly meanWind: number;
  /** the wind exposure (0..1) at the last sampled point (1 when the model has none) */
  lastExposure = 1;
  /** (round 8) the weather coupling's Hard overrides, on Hard */
  private readonly hardWeather: { groundSlip?: number; skidDrag?: number } | null;
  /** this course's headwind drag coefficient (0 = none; WeatherCoupling.headwind) */
  readonly headwind: number;

  constructor(
    readonly mountain: Mountain,
    readonly seed: number,
    opts: { difficulty?: GameDifficulty; /** leave the headwind out (to measure the other mechanics alone) */ headwind?: boolean } = {},
  ) {
    this.caps = capabilitiesOf(mountain.biome);
    // (round 8) the weather's per-difficulty behaviour, set before anything samples it
    this.caps.weather.setDifficulty?.(opts.difficulty ?? 'normal');
    this.hardWeather = opts.difficulty === 'hard' ? (this.caps.weather.hardCoupling?.() ?? null) : null;
    const long = !Number.isFinite(mountain.finishZ) || mountain.finishZ >= 20000;
    this.intensity = (this.caps.hazards.intensity?.[opts.difficulty ?? 'normal'] ?? 1) * (long ? (this.caps.hazards.longCourse ?? 1) : 1);
    const b = this.caps.hazards.builds;
    this.build = b && b.amount[opts.difficulty ?? 'normal'] ? { from: b.from, to: b.to, amount: b.amount[opts.difficulty ?? 'normal']! } : null;
    this.kinds = this.caps.hazards.kinds.map(getHazardKind);
    this.hazards = new HazardField(mountain, seed, this.kinds, this.caps.hazards.density);
    const cpl = this.caps.weather.coupling;
    this.headwind = opts.headwind === false ? 0 : (cpl.headwind?.[opts.difficulty ?? 'normal'] ?? 0) * (long ? (this.caps.hazards.longCourse ?? 1) : 1);
    this.physicsIdentity = !!this.caps.surface.identity && cpl.airborne === 0 && cpl.balance === 0 && !this.headwind && this.hazards.empty;
    let mw = 0;
    if (this.headwind) {
      for (let t = 0; t < 600; t += 3) {
        const ws = this.caps.weather.sample(0, 0, t, seed, this.w);
        mw += Math.hypot(ws.windX, ws.windZ) / 200;
      }
    }
    this.meanWind = mw;
    const m = mountain;
    const sq = {
      biomeId: m.biome.id,
      mountain: m,
      x: 0,
      z: 0,
      kind: 'snow' as SurfaceType,
      vx: 0,
      vz: 0,
      cached: null as SurfaceWeights | null,
      weights(): SurfaceWeights {
        return (sq.cached ??= m.surfaceWeights(sq.x, sq.z));
      },
    };
    this.sq = sq;
  }

  /** Subscribe to gameplay moments. Returns an unsubscribe function. */
  listen(fn: EnvironmentListener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(e: EnvironmentEvent) {
    for (const l of this.listeners) l(e);
  }

  /** Physics-critical streaming window (World calls this with the obstacle window). */
  stream(z: number): void {
    this.hazards.ensure(z - 80, z + 400);
  }

  release(keep0: number, keep1: number): void {
    this.hazards.release(keep0, keep1);
  }

  /** Weather at a point/time (renderer, audio, tests). */
  weatherAt(x: number, z: number, t: number, out: WeatherSample = makeWeatherSample()): WeatherSample {
    return this.caps.weather.sample(x, z, t, this.seed, out);
  }

  reset(): void {
    this.clock = 0;
    this.tracks.clear();
    this.lastSurface = null;
    this.stall = 0;
    this.stallT = 0;
    this.overEdge = null;
    this.passed.clear();
  }

  sample(q: EnvQuery, out: EnvSample): void {
    this.clock = q.t;
    // surface-change events (cheap; only computed with listeners)
    if (this.listeners.size && q.grounded && !q.crashed) {
      if (this.lastSurface !== null && this.lastSurface !== q.surface) this.emit({ type: 'surface-change', from: this.lastSurface, to: q.surface, x: q.x, z: q.z, t: q.t });
      this.lastSurface = q.surface;
    }
    out.knock = null;
    out.crash = null;
    out.relocate = null;
    if (this.physicsIdentity) {
      // Alpine: leave the sample at identity (it never changes from makeEnvSample)
      return;
    }
    const caps = this.caps;
    const S = out.surface;
    // 1) surface
    if (caps.surface.identity) resetSurface(S);
    else {
      const sq = this.sq;
      sq.x = q.x;
      sq.z = q.z;
      sq.vx = q.vx;
      sq.vz = q.vz;
      sq.kind = q.surface;
      sq.cached = null;
      caps.surface.modifiers(sq, S);
    }
    // 2) weather coupling
    const cpl = caps.weather.coupling;
    let wx = 0;
    let wz = 0;
    let gust = 0;
    let gustK = 1;
    if (cpl.airborne !== 0 || cpl.balance !== 0 || this.headwind) {
      const w = caps.weather.sample(q.x, q.z, q.t, this.seed, this.w);
      wx = w.windX;
      wz = w.windZ;
      gust = w.gust;
      // the breeze's strength relative to its mean (gusts above 1, lulls below)
      gustK = this.meanWind > 0 ? Math.hypot(wx, wz) / this.meanWind : 1;
      // sheltered ground (trees, gullies) takes less of the wind (WeatherModel.exposure; default 1)
      const ex = caps.weather.exposure ? caps.weather.exposure(this.mountain, q.x, q.z, q.t, this.seed) : 1;
      this.lastExposure = ex;
      wx *= ex;
      wz *= ex;
      gust *= ex;
      gustK *= ex;
    }
    // the breeze costs a grounded skier speed whatever their heading (extra drag × its strength); like the
    // skier's own air drag it bites less on the tuck's smaller frontal area (W-080: HEADWIND_STANCE)
    if (this.headwind && q.grounded && !q.crashed) S.dragAdd += this.headwind * gustK * (1 - (1 - HEADWIND_STANCE.tuck) * (q.tuck ?? 0));
    // the weather's own wind at the skier (before any hazard's), for the ground crosswind slip
    const wwx = wx;
    const wwz = wz;
    // 3) hazards
    let px = 0;
    let pz = 0;
    let push = 0;
    if (!this.hazards.empty) {
      const hw = this.sampleHazards(q, out);
      wx += hw[0];
      wz += hw[1];
      px = hw[2];
      pz = hw[3];
      push = hw[4];
    }
    out.airAccelX = q.grounded ? 0 : cpl.airborne * wx + push;
    out.airAccelZ = q.grounded ? 0 : cpl.airborne * wz;
    // the crosswind on open, wind-scoured snow (W-014): exposure is already folded into wx/wz
    const gs = this.hardWeather?.groundSlip ?? cpl.groundSlip ?? 0;
    if (gs > 0 && q.grounded && !q.crashed) {
      const k = gs * (2 - S.grip);
      const sx = Math.max(-2.2, Math.min(2.2, k * wwx));
      px += sx;
      pz += Math.max(-1, Math.min(1, 0.3 * k * wwz));
      // (steeply with exposure: the fully open crest lines pay; part-sheltered ground hardly)
      // (scaled like the hazards by the game difficulty's environment intensity)
      // (W-035: the speed it costs follows how much of the slip takes hold — SkierPhysics.SLIP_EDGE —
      // so a skier who rises onto their edges in an exposed crosswind pays less than one still tucked;
      // normalised so a full tuck pays what it always did)
      const take = (1 + SLIP_EDGE.tuck * (q.tuck ?? 1)) / (1 + SLIP_EDGE.tuck);
      const skid = this.hardWeather?.skidDrag ?? cpl.skidDrag;
      if (skid) S.dragAdd += skid * Math.abs(sx) * smoothstep(0.86, 1, this.lastExposure) * this.intensityAt(q.z) * take;
    }
    out.groundSlipX = q.grounded && !q.crashed ? px : 0;
    out.groundSlipZ = q.grounded && !q.crashed ? pz : 0;
    out.balance = q.grounded ? cpl.balance * gust : 0;
    // 4) a sea coast's rim: the cornice (surface model) stops a grounded skier; in the air, the
    //    updraft off the cliff pushes back onshore, and anyone who still ends up over the crest is
    //    put back on the piste (crashed, with a cue) — never stranded on the cliff
    //    — and never stuck in it: a skier who stalls in the cornice band goes back too (CORNICE_STALL)
    const coast = this.mountain.coast;
    const dt = Math.min(0.1, Math.max(0, q.t - this.stallT));
    this.stallT = q.t;
    if (coast && !q.crashed) {
      const b = coast.beyondRim(q.x, q.z);
      if (!q.grounded && b > -RIM_GUARD.reach) out.airAccelX += RIM_GUARD.updraft * smoothstep(-RIM_GUARD.reach, 0, b);
      if (b > RIM_GUARD.over && (q.grounded || q.y < this.mountain.heightAt(coast.rimX(q.z), q.z) - RIM_GUARD.drop)) {
        const z = q.z - RIM_GUARD.back;
        out.relocate = { x: this.mountain.routeX(z), z, reason: 'over the cornice' };
        this.stall = 0;
      } else if (q.grounded && b > -CORNICE_STALL.zone) {
        // slow time counts up, faster time counts down at the same rate: dithering at a walking pace
        // (a little faster now and then) still adds up; skiing or skating out does not
        this.stall = Math.max(0, this.stall + (q.speed < CORNICE_STALL.speed ? dt : -dt));
        if (this.stall > CORNICE_STALL.time) {
          const z = q.z - RIM_GUARD.back;
          out.relocate = { x: this.mountain.routeX(z), z, reason: 'stuck in the cornice' };
          this.stall = 0;
        }
      } else this.stall = 0;
    } else this.stall = 0;
    // 5) a ridge's corniced rim (Whiteout, terrain.ridge): the wind lifting up the flank eases an
    //    airborne skier back over the ridge; a skier who goes over the rim anyway (grounded past it,
    //    or airborne and well below it) is put back on the piste, crashed, with a cue — the flank is a
    //    long fall into the valley, not a route
    //    (round 9) …after a fall the player sees (OVER_EDGE): crashed or not, the fall ends on time, so
    //    nothing on the flank can hold the skier there
    if (this.overEdge) {
      if (q.t >= this.overEdge.at && !out.relocate) {
        out.relocate = { x: this.overEdge.x, z: this.overEdge.z, reason: 'over the cornice' };
        this.overEdge = null;
      }
      return;
    }
    const rb = this.mountain.beyondRidgeRim(q.x, q.z);
    if (!Number.isNaN(rb) && !q.crashed && !out.relocate) {
      if (!q.grounded && rb > -RIDGE_GUARD.reach) out.airAccelX -= this.mountain.biome.terrain.ridge!.dropSide * RIDGE_GUARD.updraft * smoothstep(-RIDGE_GUARD.reach, 0, rb);
      const rimY = this.mountain.heightAt(this.mountain.ridgeRimX(q.z), q.z);
      if (rb > RIDGE_GUARD.over && (q.grounded || q.y < rimY - RIDGE_GUARD.drop)) {
        const z = q.z - RIDGE_GUARD.back;
        const x = this.mountain.routeX(z);
        if (OVER_EDGE.fall > 0) {
          // on the flank: a wipeout where they are; in the air: they keep falling (a crash in mid-air
          // would put them on the ground far below)
          if (q.grounded) out.crash = { reason: 'over the cornice', intensity: 1 };
          this.overEdge = { at: q.t + OVER_EDGE.fall, x, z };
          this.emit({ type: 'over-edge', x, z, airborne: !q.grounded, t: q.t });
        } else out.relocate = { x, z, reason: 'over the cornice' };
      }
    }
  }

  /** wind x/z (m/s, airborne coupling), grounded side-slip x/z (m/s) and airborne push x (m/s²) from hazards this step */
  private hw: [number, number, number, number, number] = [0, 0, 0, 0, 0];

  private sampleHazards(q: EnvQuery, out: EnvSample): [number, number, number, number, number] {
    const hw = this.hw;
    hw[0] = 0;
    hw[1] = 0;
    hw[2] = 0;
    hw[3] = 0;
    hw[4] = 0;
    // physics-critical band must exist even if the caller did not stream (simulations)
    this.hazards.ensure(q.z - 1, q.z + 1);
    const near = this.hazards.near(q.x, q.z + HAZARD_ALERT_RANGE * 0.5, HAZARD_ALERT_RANGE * 0.5 + HAZARD_PASS_RANGE, this.near);
    const contact: HazardContact = { dx: 0, dz: 0, dist: 0, inside: false, speed: q.speed, grounded: q.grounded, heightAbove: 0, t: q.t, intensity: this.intensityAt(q.z), seed: this.seed, tuck: q.tuck, clearance: 0 };
    // (airborne: the height over the ground right beneath the skier, measured once per step, only when needed)
    let clearance = Number.NaN;
    const clearanceNow = () => (q.grounded ? 0 : Number.isNaN(clearance) ? (clearance = Math.max(0, q.y - this.mountain.heightAt(q.x, q.z))) : clearance);
    for (const h of near) {
      let tr = this.tracks.get(h.id);
      const k = tr?.k ?? getHazardKind(h.kind);
      // markers (e.g. the poles at a gap jump) have no physics and no gameplay events
      if (k.severity === 'cosmetic') continue;
      const dx = q.x - h.x;
      const dz = q.z - h.z;
      const dist = Math.hypot(dx, dz);
      const ph = hazardPhase(k, h, q.t);
      // A hazard already reported passed is never tracked or reported again (the near window reaches
      // HAZARD_PASS_RANGE behind the skier: re-tracking it emitted a pass report every step, and a fresh
      // track's `struck` re-armed its knock). It is reported only once the skier is beyond its whole
      // reach (below), so this branch is reached only by backtracking into it: its continuous influence
      // (wind, slip, push, surface) applies as before; no events, and no second crash or knock.
      if (this.passed.has(h.id)) {
        if (dist > h.r + k.reach || q.crashed) continue;
        contact.dx = dx;
        contact.dz = dz;
        contact.dist = dist;
        contact.inside = dist < h.r;
        contact.heightAbove = q.grounded ? 0 : Math.max(0, q.y - h.y);
        contact.clearance = clearanceNow();
        const e = k.effect(h, ph, contact);
        if (e) applyContinuous(e, out, hw);
        continue;
      }
      if (!tr) {
        tr = { h, k, phase: null, inside: false, entered: false, hit: false, struck: false, closest: Infinity };
        this.tracks.set(h.id, tr);
      }
      // telegraph / active transitions ahead of the skier
      // (round 3, R2 B N1) the phase is only recorded once the hazard is within alert range: a cell
      // tracked further out (the near window reaches r + reach + 175 m) whose telegraph began there is
      // reported as it comes into range, not consumed silently
      const inAlert = h.z > q.z - h.r && h.z - q.z < HAZARD_ALERT_RANGE;
      if (k.timing.kind === 'periodic' && tr.phase !== ph.phase && inAlert) {
        if (ph.phase === 'telegraph') this.emit({ type: 'hazard-telegraph', hazard: h, kind: k.id, cue: k.audio?.telegraph ?? null, t: q.t });
        else if (ph.phase === 'active') this.emit({ type: 'hazard-active', hazard: h, kind: k.id, cue: k.audio?.active ?? null, t: q.t });
      }
      if (inAlert || k.timing.kind !== 'periodic') tr.phase = ph.phase;
      tr.closest = Math.min(tr.closest, dist - h.r);
      const inside = dist < h.r;
      if (inside !== tr.inside) {
        tr.inside = inside;
        if (inside) {
          tr.entered = true;
          this.emit({ type: 'hazard-enter', hazard: h, kind: k.id, phase: ph.phase, t: q.t });
        } else {
          tr.struck = false;
          this.emit({ type: 'hazard-exit', hazard: h, kind: k.id, t: q.t });
        }
      }
      if (dist > h.r + k.reach || q.crashed) continue;
      contact.dx = dx;
      contact.dz = dz;
      contact.dist = dist;
      contact.inside = inside;
      contact.heightAbove = q.grounded ? 0 : Math.max(0, q.y - h.y);
      contact.clearance = clearanceNow();
      const e = k.effect(h, ph, contact);
      if (!e) continue;
      applyContinuous(e, out, hw);
      if (!tr.struck && (e.crash || e.knock)) {
        tr.struck = true;
        tr.hit = true;
        if (e.crash && !out.crash) out.crash = e.crash;
        else if (e.knock && !out.knock) out.knock = e.knock;
        this.emit({ type: 'hazard-hit', hazard: h, kind: k.id, effect: e.crash ? 'crash' : 'knock', cue: k.audio?.hit ?? null, t: q.t });
      }
    }
    // hazards left behind: report and forget — once the skier is beyond the hazard's whole reach (its
    // effect still applies up to h.r + k.reach: a sea squall's 4 m), so the track, its `struck` and its
    // `hit` live through every step the hazard can still act, and the one report carries them
    for (const [id, tr] of this.tracks) {
      const h = tr.h;
      const beyond = q.z > h.z + h.r + Math.max(2, tr.k.reach);
      if (!beyond && this.hazards.hasBand(h.band)) continue;
      if (tr.closest <= HAZARD_PASS_RANGE) this.emit({ type: 'hazard-passed', hazard: h, kind: tr.k.id, hit: tr.hit, entered: tr.entered, closest: Math.max(0, tr.closest), t: q.t });
      this.tracks.delete(id);
      if (beyond) this.passed.set(id, h.z);
    }
    // forget passed ids far behind (bounded over any course length)
    if (this.passed.size > 256) for (const [id, z] of this.passed) if (z < q.z - 400) this.passed.delete(id);
    return hw;
  }

  /** Visibility multiplier from hazards near (x, z) at time t (steam, fog banks) — renderer. */
  hazardVisibility(x: number, z: number, t: number): number {
    if (this.hazards.empty) return 1;
    let v = 1;
    const contact: HazardContact = { dx: 0, dz: 0, dist: 0, inside: false, speed: 0, grounded: true, heightAbove: 0, t, intensity: this.intensityAt(z), seed: this.seed };
    for (const h of this.hazards.near(x, z, 60, [])) {
      const k = getHazardKind(h.kind);
      contact.dx = x - h.x;
      contact.dz = z - h.z;
      contact.dist = Math.hypot(contact.dx, contact.dz);
      contact.inside = contact.dist < h.r;
      if (contact.dist > h.r + k.reach) continue;
      const e = k.effect(h, hazardPhase(k, h, t), contact);
      if (e?.visibility) v *= e.visibility;
    }
    return v;
  }

  dispose(): void {
    this.hazards.clear();
    this.listeners.clear();
    this.tracks.clear();
  }
}

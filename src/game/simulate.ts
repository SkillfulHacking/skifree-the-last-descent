/**
 * Headless whole-run simulation (physics + Yeti AI + phase rules) used by tests and tuning.
 * Mirrors the rules in GameSession without any rendering. Works for any course: classic,
 * generated finite lengths, and Endless (bounded by `maxZ`).
 */
import { Mountain, SEED_DEFAULT, type Encounter } from '../world/course';
import { ObstacleField, generateObstacles } from '../physics/obstacles';
import { PHYS_DT, SkierPhysics, type SkierInput, type SkierState } from '../physics/SkierPhysics';
import { BiomeEnvironment } from '../world/capabilities/environment';
import { YetiAI } from '../yeti/YetiAI';
import { yetiSpawnAfterCinematic } from '../yeti/spawn';
import { SnowballBarrage, SNOWBALL, clampToPiste, type SnowballEvent } from '../yeti/Snowballs';
import { startCanonicalChase, type CaveSpawn } from '../cinematic/caveHandoff';

export interface SimResult {
  outcome: 'victory' | 'caught' | 'timeout' | 'distance';
  time: number;
  chaseTime: number;
  minGap: number;
  crashes: number;
  maxSpeed: number;
  avgChaseSpeed: number;
  finalGap: number;
  maxGap: number;
  /** distance travelled down the course */
  distance: number;
  encountersSurvived: number;
  /** peak number of obstacle bands resident at once (streaming check) */
  peakBands: number;
  /** snowballs thrown / direct hits / near misses (Hard) */
  snowballs?: { throws: number; hits: number; near: number };
}

let cached: { seed: number; m: Mountain; f: ObstacleField } | null = null;
/** Classic world for a seed (cached; fully generated obstacles). */
export function worldFor(seed = SEED_DEFAULT) {
  if (!cached || cached.seed !== seed) {
    const m = new Mountain(seed);
    cached = { seed, m, f: generateObstacles(m, seed) };
  }
  return cached;
}

/**
 * (round 7, F6-5) a human-plausible snowball reader: it notices a mark only after a reaction time, may
 * not notice it at all, and steers away less firmly. Decisions are deterministic per ball (hashed from
 * the landing point and the model's seed), so identical seeds give identical runs.
 */
export interface DodgeModel {
  /** seconds from the throw until the mark is acted on (perception + decision) */
  reaction: number;
  /** probability that a mark is not noticed at all */
  miss: number;
  /** steer correction applied while avoiding (the perfect reader uses 0.5) */
  strength: number;
  /** stirs the per-ball decisions */
  seed: number;
}
/** reaction ≈ 0.6 s and 25 % unnoticed: an attentive but ordinary player (see balance/r7/README.md) */
export const HUMAN_DODGE: DodgeModel = { reaction: 0.6, miss: 0.25, strength: 0.4, seed: 1 };

function ballNoticed(b: { to: { x: number; z: number } }, m: DodgeModel): boolean {
  let h = Math.imul(Math.round(b.to.x * 100) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(Math.round(b.to.z * 100), 0xc2b2ae35) ^ Math.imul(m.seed, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h ^= h >>> 12;
  return (h >>> 0) / 4294967296 >= m.miss;
}

export interface SimOptions {
  maxTime?: number;
  log?: string[] | null;
  crashAtChase?: number[];
  /** Endless/long runs: stop once this z is reached (outcome 'distance') */
  maxZ?: number;
  /** stream obstacles in a window instead of using a pre-generated field */
  streaming?: boolean;
  /** difficulty scale on the Yeti's speed (1 = normal) */
  yetiSpeed?: number;
  /** Hard: the Yeti throws snowballs (the driver does not dodge them) */
  snowballs?: boolean;
  /**
   * with snowballs: the driver reads the marked landing zones and changes line (a player who watches).
   * `true` is the perfect reader (sees every mark the instant it appears). A {@link DodgeModel} is a
   * human-plausible one (round 7: review F6-5 — Hard was measured only with the perfect reader).
   */
  dodge?: boolean | DodgeModel;
  /**
   * the location's physics environment (surface, weather, hazards). Default: a BiomeEnvironment
   * for the mountain's biome and the field's seed (identity on Alpine); null = none.
   */
  environment?: BiomeEnvironment | null;
  /** game difficulty for the default environment's hazard intensity (default normal) */
  difficulty?: 'relaxed' | 'normal' | 'hard';
  /**
   * analysis hook, called after every physics step while a chase is on (and once when it starts,
   * with `start` true): the encounter, the time into the chase, the skier and the Yeti
   */
  trace?: (e: Encounter, ct: number, s: SkierState, yeti: YetiAI, start: boolean) => void;
  /**
   * (round 9, W-110 analysis) every snowball event as it happens (wind-up, throw, landing, hit), with the
   * physics time and the skier. Analysis only.
   */
  onSnowball?: (e: SnowballEvent, t: number, s: SkierState) => void;
  /**
   * (round 9, W-110 analysis) replaces the input after the driver and the snowball reader have run (an
   * oracle branch's own steering); returning `inp` unchanged leaves the run as it was. Analysis only.
   */
  inputOverride?: (s: SkierState, t: number, inp: SkierInput) => SkierInput;
  /** start each chase (default: the canonical hand-off, caveHandoff.ts) — measurement of other hand-offs */
  handoff?: (yeti: YetiAI, spawn: CaveSpawn, e: Encounter) => void;
}

export function simulateCourse(m: Mountain, f: ObstacleField, driver: (s: SkierState, t: number) => SkierInput, opts: SimOptions = {}): SimResult {
  const maxTime = opts.maxTime ?? 400;
  const log = opts.log ?? null;
  const crashAtChase = opts.crashAtChase ?? [];
  const maxZ = opts.maxZ ?? Infinity;
  const finishZ = m.finishZ;
  const env = opts.environment === undefined ? new BiomeEnvironment(m, f.seed, { difficulty: opts.difficulty }) : opts.environment;
  const phys = new SkierPhysics(m, f, undefined, env);
  phys.reset(m.routeX(0), 0, 0, 0);
  const yeti = new YetiAI(m, f);
  const balls = opts.snowballs ? new SnowballBarrage(m.seed, (x, z) => m.heightAt(x, z), (x, z) => clampToPiste(m, x, z)) : null;
  const ballEv: SnowballEvent[] = [];
  let t = 0;
  let chaseStart = -1;
  let firstChase = -1;
  let chaseAccum = 0;
  let minGap = Infinity;
  let maxGap = 0;
  let chaseDist = 0;
  let survived = 0;
  let peakBands = 0;
  let active: Encounter | null = null;
  const done = new Set<number>();
  const target = { pos: phys.s.pos, vel: phys.s.vel, airborne: false, down: false };
  let nextEncCheck = -Infinity;
  let upcoming: Encounter[] = [];
  const result = (outcome: SimResult['outcome'], finalGap: number): SimResult => {
    const ct = chaseAccum + (chaseStart >= 0 ? t - chaseStart : 0);
    return {
      outcome,
      time: t,
      chaseTime: ct,
      minGap,
      crashes: phys.s.crashes,
      maxSpeed: phys.s.maxSpeed,
      avgChaseSpeed: ct > 0 ? chaseDist / ct : 0,
      finalGap,
      maxGap,
      distance: phys.s.pos.z,
      encountersSurvived: survived,
      peakBands,
      snowballs: balls ? { throws: balls.throws, hits: balls.hits, near: balls.nearMisses } : undefined,
    };
  };
  while (t < maxTime) {
    const s = phys.s;
    // (W-089) hazards stream ahead as in the game (World.stream → environment.stream: z − 80 … z + 400),
    // so a weather-reading driver and the alert logic see what a player would
    env?.stream(s.pos.z);
    if (opts.streaming) {
      f.ensure(s.pos.z - 300, s.pos.z + 700);
      f.release(s.pos.z - 400, s.pos.z + 800);
      env?.release(s.pos.z - 400, s.pos.z + 800);
      peakBands = Math.max(peakBands, f.bandCount);
    }
    const inp = driver(s, t);
    if (balls && opts.dodge && !s.crashed && s.grounded) {
      // read the marks: if the current line runs through a landing zone, steer out of it
      // (round 4: only on the snow — round 3's dodge also yanked the skis round in the air, and the
      // landing that followed was sideways: the expert's Alpine Classic Hard Standard crash at 215.6 s)
      const model = typeof opts.dodge === 'object' ? opts.dodge : null;
      for (const b of balls.balls) {
        if (b.landed) continue;
        if (model && (b.t < model.reaction || !ballNoticed(b, model))) continue;
        // the whole danger window (the end of the fall + the splash), not just the impact instant
        const rem = b.flight - b.t;
        let px = 0;
        let pz = 0;
        let d = Infinity;
        for (let k = 0; k <= 4; k++) {
          const tt = Math.max(0, rem - SNOWBALL.dangerBefore + ((SNOWBALL.dangerBefore + SNOWBALL.dangerAfter) * k) / 4);
          const qx = s.pos.x + s.vel.x * tt;
          const qz = s.pos.z + s.vel.z * tt;
          const dd = Math.hypot(qx - b.to.x, qz - b.to.z);
          if (dd < d) {
            d = dd;
            px = qx;
            pz = qz;
          }
        }
        void pz;
        if (d < SNOWBALL.hitRadius + 1.5) {
          const toCentre = m.centerX(b.to.z) - b.to.x;
          const dir = Math.abs(px - b.to.x) > 0.6 ? Math.sign(px - b.to.x) : Math.sign(toCentre) || 1;
          inp.steer = Math.max(-1, Math.min(1, inp.steer - dir * (model ? model.strength : 0.5)));
          break;
        }
      }
    }
    phys.step(opts.inputOverride ? opts.inputOverride(s, t, inp) : inp, PHYS_DT);
    for (const e of phys.drainEvents()) if (e.type === 'crash' && log) log.push(`${t.toFixed(1)}s z=${s.pos.z.toFixed(0)} ${e.reason}`);
    t += PHYS_DT;
    if (s.pos.z > nextEncCheck) {
      upcoming = m.profile.encounters(s.pos.z - 50, s.pos.z + 400);
      nextEncCheck = s.pos.z + 200;
    }
    if (!active) {
      for (const e of upcoming) {
        if (done.has(e.index) || s.pos.z < e.triggerZ || s.pos.z > e.chaseEndZ) continue;
        // cinematic happens here (simulation frozen) — then the yeti leaps out of the cave
        const sp = yetiSpawnAfterCinematic(m, e.anchor);
        yeti.speedMul = Math.min(1.33, e.speedMul * (opts.yetiSpeed ?? 1));
        if (opts.handoff) opts.handoff(yeti, sp, e);
        else startCanonicalChase(yeti, sp, (x, z) => m.heightAt(x, z));
        balls?.reset();
        chaseStart = t;
        if (firstChase < 0) firstChase = t;
        active = e;
        if (log) log.push(`${t.toFixed(1)}s encounter ${e.index} at z=${e.caveZ.toFixed(0)} (x${e.speedMul.toFixed(2)})`);
        opts.trace?.(e, 0, s, yeti, true);
        break;
      }
    }
    if (active) {
      const ct = t - chaseStart;
      for (let i = 0; i < crashAtChase.length; i++) {
        if (crashAtChase[i]! >= 0 && ct >= crashAtChase[i]!) {
          crashAtChase[i] = -1;
          phys.forceCrash('injected');
        }
      }
      target.airborne = !s.grounded;
      target.down = s.crashed || s.recoverTime > 0;
      yeti.update(PHYS_DT, target);
      opts.trace?.(active, ct, s, yeti, false);
      if (balls) {
        ballEv.length = 0;
        balls.update(PHYS_DT, yeti.pos, s, yeti.phase === 'chase' && !yeti.airborne, ballEv);
        for (const e of ballEv) {
          opts.onSnowball?.(e, t, s);
          if (e.type === 'windup') yeti.beginThrow();
          if (e.type !== 'hit' || e.hit === 'miss') continue;
          phys.knock(e.hit === 'direct' ? SNOWBALL.directKeep : SNOWBALL.nearKeep, e.hit === 'direct' ? SNOWBALL.directWobble : SNOWBALL.nearWobble);
          if (log) log.push(`${t.toFixed(1)}s snowball ${e.hit} (${e.distance.toFixed(1)} m)`);
        }
      }
      chaseDist += s.speed * PHYS_DT;
      if (yeti.phase === 'chase' && !yeti.airborne) {
        minGap = Math.min(minGap, yeti.distance);
        if (ct > 5) maxGap = Math.max(maxGap, yeti.distance);
      }
      if (yeti.canCatch(target)) return result('caught', 0);
      if (active.checkpointZ !== null && s.pos.z >= active.chaseEndZ) {
        // Endless: reached the lodge — the Yeti gives up until the next cave
        survived++;
        done.add(active.index);
        chaseAccum += t - chaseStart;
        chaseStart = -1;
        yeti.standDown();
        active = null;
      }
    }
    if (s.pos.z >= finishZ) {
      if (active) survived++;
      return result('victory', yeti.distance);
    }
    if (s.pos.z >= maxZ) return result('distance', yeti.distance);
  }
  return result('timeout', yeti.distance);
}

/** Classic-course run (back-compatible signature). */
export function simulateRun(driver: (s: SkierState, t: number) => SkierInput, seed = SEED_DEFAULT, maxTime = 400, log: string[] | null = null, crashAtChase: number[] = []): SimResult {
  const { m, f } = worldFor(seed);
  return simulateCourse(m, f, driver, { maxTime, log, crashAtChase });
}

/** Generated course run (streams obstacles; any length or Endless with maxZ). */
export function simulateGenerated(seed: number, length: number, driver: (m: Mountain) => (s: SkierState, t: number) => SkierInput, opts: SimOptions = {}): SimResult {
  const m = Mountain.generated(seed, length);
  const f = new ObstacleField(m, seed);
  return simulateCourse(m, f, driver(m), { streaming: true, ...opts });
}

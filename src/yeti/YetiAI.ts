/**
 * Yeti pursuit AI — pure, deterministic, renderer-independent.
 *
 * Pursuit model (documented in docs/DESIGN.md):
 *  - The Yeti runs on foot. Its ground speed is capped (YETI.maxSpeed) and acceleration-limited.
 *  - Terrain matters: it is relatively strong on gentle ground (where skis are slow) and weaker
 *    on steep pitches, deep powder and through forest canopy (where a good skier pulls away).
 *  - Pressure: when far behind it digs in (catch-up boost), but never above maxSpeed — a skier
 *    who keeps their average speed above that cap escapes. Crashes, braking and wide lines cost
 *    the seconds that let it close in.
 *  - Close range: a short lunge burst with cooldown, then capture at CATCH_DISTANCE.
 *  - Navigation: follows the route corridor when far, homes in on the skier (with lead) when near,
 *    and steers around tree trunks/boulders; it can plough through canopy (slowed) so it never
 *    gets permanently stuck.
 */
import * as THREE from 'three';
import { clamp, damp, smoothstep, wrapAngle } from '../core/rng';
import type { YetiMode } from '../core/types';
import { TUNING } from '../physics/SkierPhysics';
import type { Mountain } from '../world/course';
import type { ObstacleField } from '../physics/obstacles';

export const YETI = {
  baseSpeed: 16.5,
  maxSpeed: 27,
  accel: 6.5,
  catchUpGap: 60, // beyond this distance the yeti pushes harder
  catchUpBoost: 9,
  /**
   * Round 6 (owner ruling 2): every distance-dependent part of the pursuit, named so it can be measured
   * and switched off. Defaults reproduce rounds 1–5 exactly (see tests/unit/yeti_pursuit.test.ts).
   *  - near: + catchUpBoost m/s ramping in from catchUpGap to catchUpGap + nearSpan m behind;
   *  - far: + farBoost m/s ramping in from farFrom to farTo m behind;
   *  - farCap: his top-speed cap rises by up to farCap m/s over the same far range.
   * `distanceScale` multiplies all three (0 = no distance-dependent speed at all).
   * Round 6 experiment, a telegraphed sprint on a fixed clock (off while sprintEvery is 0): every
   * `sprintEvery` s of chase he rears and roars for `sprintTell` s (running at `tellPace` of his pace),
   * then sprints `sprintBoost` m/s faster for `sprintTime` s. It depends on the chase clock only, never
   * on the gap or on how the skier is doing.
   */
  pursuit: {
    nearSpan: 120,
    farBoost: 7,
    farFrom: 105,
    farTo: 170,
    farCap: 6,
    distanceScale: 1,
    sprintEvery: 0,
    sprintTell: 1.5,
    sprintTime: 4,
    sprintBoost: 6,
    tellPace: 0.85,
    /** his top speed on gentle ground (below 12°): base + perDeg × slope (rounds 1–5: 13 + 0.5°) */
    gentleBase: 13,
    gentlePerDeg: 0.5,
    /**
     * (Round 6, W-101/W-102) and, on that gentle ground, no faster than a tucked skier settles at there
     * (tuckedTerminalSpeed, never below runFloor) + gentleMargin: the rule's own intent ("not much faster
     * than a gliding skier"), which 13 + 0.5° broke on long basins (17.5 m/s at 9°, a tucked skier 15.4)
     * and on the finish run-outs (15.5 m/s at 5°, a skier ~8–9).
     */
    gentleTerminal: true as boolean,
    gentleMargin: 0,
    /**
     * (Round 7, W-101 / review B6-3: flawless Hard descents were lost on 8–14° stretches, where a straight
     * tuck's terminal speed is far above what a skier following the course's line can hold) the cap uses
     * the slope *along the line*: the grade times the cosine of the line's angle to the fall line over
     * the next `routeLook` m, and applies up to `capBelow`°. A property of the course, the same for every
     * player; it only ever lowers his speed. `routeLook` 0 = rounds 6's straight-line cap below 12°.
     */
    routeLook: 0,
    capBelow: 16,
    /**
     * Round 6 experiment, terrain-paced pursuit (mode 'terrain'): his own pace on the ground under him is
     * `terrainPace` × speedMul × min(paceBase + paceSlope × grade°, the speed a tucked skier settles at on
     * that grade (never below `runFloor`)). The line is fitted to measured skier speeds by grade
     * (balance/r6/data/speed_slope.json); the cap means that on gentle ground he is never faster than a
     * tucked skier can be. No distance term: the same for every player, wherever the skier is.
     */
    mode: 'legacy' as 'legacy' | 'terrain' | 'states',
    terrainPace: 1,
    paceBase: 12,
    paceSlope: 0.5,
    runFloor: 9,
  },
  /**
   * Round 7 (owner ruling 1, option A): a visible, bounded pursuit (mode 'states'). It replaces the
   * hidden near/far catch-up (which added up to +16 m/s, and raised the top-speed cap by 6, as a smooth
   * function of the gap) with states the player is told about:
   *  - tracking: his ordinary running pace (terrain, slope, trees and snow all matter);
   *  - hunting: when the skier is more than `huntEnter` m ahead he rears and roars for `tell` s (running
   *    at `tellPace`), then digs in: his effort rises to +`huntBoost` m/s (× the terrain factor) at
   *    `effortUp`/s. He can hold it for `huntMax` s at most, or until he is within `huntExit` m;
   *  - winded: after a full-length hunt he has to recover for `recover` s at `windedPace` of his pace
   *    before he can hunt again (stamina: a hunt is a bounded effort, never a permanent pace);
   *  - closing: within `closeEnter` m (left beyond `closeExit` m) he runs at his ordinary pace, and the
   *    existing lunge applies.
   * Effort falls at `effortDown`/s. His acceleration limits (accel, braking) are unchanged. The gentle-ground
   * cap applies in every state. Nothing depends on how well the skier is doing except the gap
   * thresholds, which are stated to the player (HUD state, roar, gait, breathing, rumble, captions).
   */
  states: {
    huntEnter: 110,
    huntExit: 70,
    closeEnter: 35,
    closeExit: 50,
    tell: 0.9,
    tellPace: 0.85,
    huntBoost: 9,
    effortUp: 0.9,
    effortDown: 0.6,
    huntMax: 11,
    recover: 6,
    windedPace: 0.94,
    /** (v2) after a winded spell, at least this long tracking before he can hunt again (fewer state changes) */
    rest: 8,
    /**
     * (round 8, review B7-9: his own pace in this mode was a flat 16.5 m/s, slower above 17°, with no snow
     * effect) his ordinary running pace follows the ground under him: `base` + `perDeg` × the grade, never
     * above the speed a tucked skier settles at on that grade (`runFloor` at least: on gentle ground a
     * running beast is not much faster than a gliding skier), × the snow (`snow`: deep powder slows him,
     * packed snow helps), then the existing steep, off-piste and tree factors. Calibrated so his mean
     * pace over the shipped courses matches the legacy base pace (balance/r8/PURSUIT_R8.md). No term
     * depends on the gap or on how the skier is doing.
     */
    ground: { base: 10.7, perDeg: 0.35, snow: { snow: 1, packed: 1.04, powder: 0.88, ice: 0.97 } as Record<string, number> },
    /**
     * (round 8, review B7-10: Hard sprints peaked at 30 m/s against legacy's 27.1 — a sprint's effort and
     * a lunge stacked) a lunge and a sprint do not add up: his extra speed is the larger of the two
     */
    noStack: true as boolean,
  },
  lungeRange: 13,
  lungeBoost: 7,
  lungeTime: 0.75,
  lungeCooldown: 3.2,
  catchDistance: 2.7,
  startDelay: 0.6,
  /**
   * Pass 6, a chase that starts slowly (the skier came into the cave slowly or stopped there):
   *  - his own pace is capped at the skier's speed when the chase began + `syncMargin` m/s, growing
   *    `syncAccel` m/s per second (about what a tucked skier gains on the gentle ground below a cave);
   *    the cap scales with speedMul and the catch-up pressure is untouched, so a chase that starts
   *    at speed is unchanged;
   *  - he stands and roars longer before the first stride: `slowDelay` × (1 − (v/syncSlow)²) s more,
   *    flat near a standstill so the gap still grows with the speed the chase starts at (review r2:
   *    a linear 2.5 s gave a standstill more lead than a 3–6 m/s start), none from `syncSlow` m/s.
   */
  syncMargin: 3,
  syncAccel: 1.1,
  syncSlow: 11,
  slowDelay: 1.6,
};

/**
 * (round 7) the grade (°) along the course's line at z: the line swings across the fall line, so a skier
 * following it descends at grade × cos(the line's angle), averaged over the next `look` m
 */
export function routeSlope(m: Mountain, z: number, slopeDeg: number, look: number): number {
  const n = 4;
  let c = 0;
  for (let i = 0; i < n; i++) {
    const z0 = z + (look * i) / n;
    const z1 = z + (look * (i + 1)) / n;
    const dx = m.routeX(z1) - m.routeX(z0);
    c += (z1 - z0) / Math.hypot(dx, z1 - z0);
  }
  const t = Math.tan((slopeDeg * Math.PI) / 180) * (c / n);
  return (Math.atan(t) * 180) / Math.PI;
}

/** the speed (m/s) a tucked skier settles at on a straight run down `slopeDeg` of packed snow */
export function tuckedTerminalSpeed(slopeDeg: number): number {
  const a = (slopeDeg * Math.PI) / 180;
  const net = 9.81 * (Math.sin(a) - TUNING.mu.snow * Math.cos(a));
  return net > 0 ? Math.sqrt(net / TUNING.dragTuck) : 0;
}

export type YetiPhase = 'dormant' | 'scripted' | 'chase' | 'caught' | 'stopped';
/** (round 7) the visible pursuit states (mode 'states'); 'lunging' is reported while the lunge runs */
export type PursuitState = 'tracking' | 'tell' | 'hunting' | 'winded' | 'closing' | 'lunging';

export interface YetiTarget {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  airborne: boolean;
  /** the skier is down (crashed or getting up): cancels the rest of the slow-start roar */
  down?: boolean;
}

const tmp = new THREE.Vector3();
const ids: number[] = [];

export class YetiAI {
  phase: YetiPhase = 'dormant';
  pos = new THREE.Vector3();
  vel = new THREE.Vector3();
  heading = 0;
  speed = 0;
  turn = 0;
  mode: YetiMode = 'hidden';
  modeTime = 0;
  chaseTime = 0;
  lungeTimer = 0;
  lungeCooldown = 0;
  delay = 0;
  /** what is left of the slow-start roar (YETI.slowDelay), included in `delay` */
  extraDelay = 0;
  airborne = false;
  vy = 0;
  /** distance to target (3D) */
  distance = Infinity;
  /** debug: last computed desired speed */
  desired = 0;
  /** per-encounter pursuit scaling (1 = classic; Endless escalates) */
  speedMul = 1;
  /** the skier's speed when the chase began (YETI.syncMargin); NaN until the first update */
  startSkierSpeed = NaN;
  /** the start cap's clock (s) */
  syncClock = 0;
  /** (round 7, mode 'states') the pursuit state the player is told about, and its bounded effort 0..1 */
  pursuitState: PursuitState = 'tracking';
  effort = 0;
  private stateTime = 0;
  private restLeft = 0;
  /** (round 7) the last state change, for the presentation layer (cleared when read) */
  stateChanged: PursuitState | null = null;
  /** the telegraphed sprint (YETI.pursuit.sprintEvery): 'tell' while he rears and roars, 'sprint' while it runs */
  sprintPhase: 'none' | 'tell' | 'sprint' = 'none';


  constructor(
    private mountain: Mountain,
    private obstacles: ObstacleField | null,
  ) {}

  setMode(m: YetiMode) {
    if (m !== this.mode) {
      this.mode = m;
      this.modeTime = 0;
    }
  }

  /** Place for a scripted moment (cinematic). */
  place(x: number, z: number, heading: number, yOffset = 0) {
    this.pos.set(x, this.mountain.heightAt(x, z) + yOffset, z);
    this.heading = heading;
  }

  /** Stand down: the Yeti gives up (Endless checkpoint reached) and vanishes until the next cave. */
  standDown() {
    this.phase = 'dormant';
    this.airborne = false;
    this.vy = 0;
    this.vel.set(0, 0, 0);
    this.speed = 0;
    this.setMode('hidden');
  }

  /** Begin the pursuit from the current position with a leap down onto the slope. */
  startChase(leapVelocity: THREE.Vector3 | null) {
    this.phase = 'chase';
    this.chaseTime = 0;
    this.startSkierSpeed = NaN;
    this.syncClock = 0;
    this.delay = YETI.startDelay;
    this.extraDelay = 0;
    // (round 4, W-092 / review B3-9) every chase starts with the lunge ready and none under way: round 3
    // carried the last chase's cooldown (and a lunge in progress) into the next one
    this.lungeTimer = 0;
    this.lungeCooldown = 0;
    this.pursuitState = 'tracking';
    this.effort = 0;
    this.huntExtra = 0;
    this.stateTime = 0;
    this.restLeft = 0;
    this.stateChanged = null;
    if (leapVelocity) {
      this.airborne = true;
      this.vel.copy(leapVelocity);
      this.vy = leapVelocity.y;
      this.setMode('leap');
    } else this.setMode('run');
  }

  update(dt: number, target: YetiTarget) {
    this.modeTime += dt;
    if (this.phase !== 'chase') {
      this.distance = this.pos.distanceTo(target.pos);
      return;
    }
    this.chaseTime += dt;
    const vs = Math.hypot(target.vel.x, target.vel.z);
    if (Number.isNaN(this.startSkierSpeed)) {
      this.startSkierSpeed = vs;
      // a slow start: he stands and roars a little longer before the first stride
      this.extraDelay = YETI.slowDelay * Math.max(0, 1 - (vs / YETI.syncSlow) ** 2);
      this.delay += this.extraDelay;
    }
    // the extra roar is for a skier getting going: one who falls during it loses what is left of it
    // (review r5: a fall in the first 1–2 s after a standstill cost nothing while he still stood)
    if (target.down && this.extraDelay > 0) {
      this.delay = Math.max(0, this.delay - this.extraDelay);
      this.extraDelay = 0;
    }
    if (this.extraDelay > 0) this.extraDelay = Math.max(0, Math.min(this.extraDelay, this.delay - dt));
    // (no allowance for a fall: reviews r2–r4 tried a restart, a window and a slower clock while the
    // skier is down; each made entering slowly pay after an early fall. A fall now costs what it costs
    // any chase that has not built a lead yet.)
    this.syncClock += dt;

    if (this.airborne) {
      this.vy -= 9.81 * dt;
      this.pos.x += this.vel.x * dt;
      this.pos.z += this.vel.z * dt;
      this.pos.y += this.vy * dt;
      const h = this.mountain.heightAt(this.pos.x, this.pos.z);
      if (this.pos.y <= h) {
        this.pos.y = h;
        this.airborne = false;
        this.speed = Math.hypot(this.vel.x, this.vel.z) * 0.6;
        this.setMode('run');
      }
      this.distance = this.pos.distanceTo(target.pos);
      return;
    }

    if (this.delay > 0) {
      this.delay -= dt;
    }

    // --- navigation target
    const toT = tmp.subVectors(target.pos, this.pos);
    const dist = Math.hypot(toT.x, toT.z);
    const near = smoothstep(70, 30, dist);
    const lead = clamp(dist / 30, 0, 0.8);
    const aheadZ = this.pos.z + clamp(dist, 15, 45);
    // far: follow the route corridor ahead; near: the skier (with lead)
    const routeTX = THREE.MathUtils.lerp(this.mountain.routeX(aheadZ), target.pos.x, 0.35);
    let tx = THREE.MathUtils.lerp(routeTX, target.pos.x + target.vel.x * lead, near);
    let tz = THREE.MathUtils.lerp(aheadZ, target.pos.z + target.vel.z * lead, near);
    // never target behind itself when the skier is ahead…
    if (target.pos.z > this.pos.z && tz < this.pos.z + 3) tz = this.pos.z + 3;
    // …but if the skier ends up uphill (overshoot, missed lunge) turn around and go straight for them
    if (target.pos.z < this.pos.z - 3) {
      tx = target.pos.x;
      tz = target.pos.z;
    }

    // --- local obstacle avoidance (trunks & boulders)
    let avoidX = 0;
    let canopy = 0;
    if (this.obstacles) {
      this.obstacles.grid.query(this.pos.x, this.pos.z + 4, 9, ids);
      for (const id of ids) {
        const o = this.obstacles.get(id);
        if (!o || o.kind === 'rock' || o.kind === 'stump' || o.kind === 'log') continue;
        const dx = this.pos.x - o.x;
        const dz = o.z - this.pos.z;
        if (dz < -2 || dz > 12) continue;
        const lat = Math.abs(dx);
        const clear = o.r + 1.3;
        if (lat < clear + 2.5) avoidX += Math.sign(dx || 1) * (clear + 2.5 - lat) * (1 - dz / 14) * 2.2;
        if (o.kind === 'tree' && Math.hypot(dx, dz) < o.softR) canopy = Math.max(canopy, 1 - Math.hypot(dx, dz) / o.softR);
      }
    }
    tx += avoidX * 3;

    const desiredHeading = Math.atan2(tx - this.pos.x, tz - this.pos.z);
    const dh = wrapAngle(desiredHeading - this.heading);
    const turnRate = 2.4;
    const step = clamp(dh, -turnRate * dt, turnRate * dt);
    this.heading = wrapAngle(this.heading + step);
    // heading increases toward +X = the yeti's left; the model expects + = turning right
    this.turn = damp(this.turn, clamp(-dh * 1.5, -1, 1), 6, dt);

    // --- speed model
    const slope = this.mountain.slopeDeg(this.pos.z);
    const steepPenalty = 1 - 0.12 * smoothstep(17, 26, slope);
    const d = Math.abs(this.pos.x - this.mountain.centerX(this.pos.z));
    const hw = this.mountain.halfWidth(this.pos.z);
    const offPiste = smoothstep(hw * 0.85, hw * 1.15, d);
    const terrain = steepPenalty * (1 - 0.22 * offPiste) * (1 - 0.35 * canopy);
    const gap = target.pos.z - this.pos.z;
    // pressure: digs in when behind, harder when far behind (keeps it within earshot/sight),
    // still capped so a clean, fast skier keeps their lead
    const P = YETI.pursuit;
    const far = smoothstep(P.farFrom, P.farTo, gap);
    const pressure = (smoothstep(YETI.catchUpGap, YETI.catchUpGap + P.nearSpan, gap) * YETI.catchUpBoost + far * P.farBoost) * P.distanceScale;
    // ramp in over the first seconds of the chase
    const warm = smoothstep(0, 4, this.chaseTime);
    const ramp = terrain * (0.55 + 0.45 * warm);
    // a slow start: his own pace comes up with the skier's, not at once (YETI.syncMargin). Only his
    // own pace: the catch-up pressure when far behind is untouched.
    const terrainMode = P.mode === 'terrain';
    const line = this.mountain.biome.terrain.pursuitLine ?? { base: P.paceBase, slope: P.paceSlope };
    const statesMode = P.mode === 'states';
    const G = YETI.states.ground;
    const pace = terrainMode
      ? P.terrainPace * Math.min(line.base + line.slope * slope, Math.max(P.runFloor, tuckedTerminalSpeed(slope)))
      : statesMode
        ? this.groundPace(slope) * this.groundNorm() * (G.snow[this.mountain.surfaceAt(this.pos.x, this.pos.z)] ?? 1)
        : YETI.baseSpeed;
    const own = Math.min(pace * this.speedMul * ramp, (this.startSkierSpeed + YETI.syncMargin + YETI.syncAccel * this.syncClock) * this.speedMul);
    let desired = own + (terrainMode || statesMode ? 0 : pressure * ramp);
    if (statesMode && this.delay <= 0) desired = this.stepStates(dt, gap, desired, terrain * (0.55 + 0.45 * warm));
    // on gentle ground a running beast is not much faster than a gliding skier
    if (!terrainMode && P.routeLook > 0 && slope < P.capBelow) {
      desired = Math.min(desired, Math.max(P.runFloor, tuckedTerminalSpeed(routeSlope(this.mountain, this.pos.z, slope, P.routeLook))) + P.gentleMargin);
    }
    if (!terrainMode && slope < 12) {
      // (states mode included: the gentle-ground cap is physical, so it holds in every state)
      desired = Math.min(desired, P.gentleBase + P.gentlePerDeg * slope);
      if (P.gentleTerminal) desired = Math.min(desired, Math.max(P.runFloor, tuckedTerminalSpeed(slope)) + P.gentleMargin);
    }
    // the telegraphed sprint: on the chase clock only (after the start delay), never on the gap
    this.sprintPhase = 'none';
    if (P.sprintEvery > 0 && this.delay <= 0) {
      const t = this.chaseTime % P.sprintEvery;
      if (t >= P.sprintEvery - P.sprintTime) this.sprintPhase = 'sprint';
      else if (t >= P.sprintEvery - P.sprintTime - P.sprintTell) this.sprintPhase = 'tell';
      if (this.sprintPhase === 'tell') desired *= P.tellPace;
      else if (this.sprintPhase === 'sprint') desired += P.sprintBoost * terrain;
    }

    // lunge
    this.lungeCooldown = Math.max(0, this.lungeCooldown - dt);
    if (this.lungeTimer > 0) this.lungeTimer -= dt;
    else if (dist < YETI.lungeRange && this.lungeCooldown <= 0 && gap > -2) {
      this.lungeTimer = YETI.lungeTime;
      this.lungeCooldown = YETI.lungeCooldown;
    }
    // (round 8, B7-10) in states mode a lunge tops up his extra speed to the lunge's, it does not add to a sprint's
    const lungeAdd = this.lungeTimer > 0 ? (statesMode && YETI.states.noStack ? Math.max(0, YETI.lungeBoost - this.huntExtra) : YETI.lungeBoost) : 0;
    desired += lungeAdd;
    desired = Math.min(desired, YETI.maxSpeed * this.speedMul + (terrainMode || statesMode ? 0 : far * P.farCap * P.distanceScale) + (statesMode ? this.huntExtra : 0) + lungeAdd);
    if (statesMode && this.lungeTimer > 0 && this.pursuitState !== 'lunging') this.setPursuitState('lunging');
    else if (statesMode && this.lungeTimer <= 0 && this.pursuitState === 'lunging') this.setPursuitState(dist < YETI.states.closeExit ? 'closing' : 'tracking');
    if (this.delay > 0) desired = 0;
    this.desired = desired;

    const a = desired > this.speed ? YETI.accel : 12;
    this.speed += clamp(desired - this.speed, -a * dt, a * dt);

    this.vel.set(Math.sin(this.heading) * this.speed, 0, Math.cos(this.heading) * this.speed);
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    this.pos.y = this.mountain.heightAt(this.pos.x, this.pos.z);

    this.setMode(this.lungeTimer > 0 && dist < 6 ? 'grab' : 'run');

    this.distance = this.pos.distanceTo(target.pos);
  }

  /**
   * (focused review B7-8) the state the player is told: the sprint's extra effort eases off over ~1.7 s
   * after a hunt ends, and while a meaningful part of it remains the HUD keeps saying so
   */
  get shownState(): PursuitState {
    const st = this.pursuitState;
    return (st === 'tracking' || st === 'closing') && this.effort > 0.15 ? 'hunting' : st;
  }

  /** (round 8, states mode) his running pace on a grade, before the course's normalisation */
  private groundPace(slope: number): number {
    const G = YETI.states.ground;
    return Math.min(G.base + G.perDeg * slope, Math.max(YETI.pursuit.runFloor, tuckedTerminalSpeed(slope)));
  }
  private norm = 0;
  /**
   * (round 8, v3b: v3a's ground pace made the steeper Whiteout ~1 m/s faster and Fjord slower, which moved
   * difficulty between locations) the ground pace is scaled per course so that its mean along the racing
   * line equals the legacy base pace there: the ground still decides where he is faster or slower on a
   * course, not how hard the location is. A property of the course, the same for every player.
   */
  private groundNorm(): number {
    if (this.norm > 0) return this.norm;
    const m = this.mountain;
    const z1 = Number.isFinite(m.finishZ) ? m.finishZ : 12000;
    let sum = 0;
    let n = 0;
    for (let z = 200; z < z1 - 100; z += 20) {
      const s = m.slopeDeg(z);
      if (s < 12) continue; // the gentle-ground cap governs there in both modes
      sum += this.groundPace(s);
      n++;
    }
    this.norm = n > 0 && sum > 0 ? YETI.baseSpeed / (sum / n) : 1;
    return this.norm;
  }

  /** (round 8) this frame's extra speed from the sprint's effort (m/s) */
  huntExtra = 0;

  private setPursuitState(st: PursuitState) {
    if (st === this.pursuitState) return;
    this.pursuitState = st;
    this.stateTime = 0;
    this.stateChanged = st;
  }

  /**
   * (round 7, mode 'states') advance the visible pursuit state and its bounded effort; returns the
   * desired speed. `own` is his ordinary pace this frame; `terr` scales the hunt's extra effort with the
   * ground (steep, off-piste, trees) exactly as it scales his own pace.
   */
  private stepStates(dt: number, gap: number, own: number, terr: number): number {
    const S = YETI.states;
    this.stateTime += dt;
    this.restLeft = Math.max(0, this.restLeft - dt);
    const st = this.pursuitState;
    if (st === 'lunging') {
      // the lunge is resolved by the caller; effort eases off meanwhile
    } else if (st === 'closing') {
      if (gap > S.closeExit) this.setPursuitState(gap > S.huntEnter ? 'tell' : 'tracking');
    } else if (st === 'tracking') {
      if (gap < S.closeEnter) this.setPursuitState('closing');
      else if (gap > S.huntEnter && this.restLeft <= 0) this.setPursuitState('tell');
    } else if (st === 'tell') {
      if (gap < S.huntExit) this.setPursuitState('tracking');
      else if (this.stateTime >= S.tell) this.setPursuitState('hunting');
    } else if (st === 'hunting') {
      // (focused review B7-7: a sprint cut short by the gap skipped the rest, so sprints could chain)
      // a sprint that ends early still earns the rest before the next one
      if (gap < S.huntExit) {
        this.restLeft = S.rest;
        this.setPursuitState(gap < S.closeEnter ? 'closing' : 'tracking');
      } else if (this.stateTime >= S.huntMax) this.setPursuitState('winded');
    } else if (st === 'winded') {
      if (this.stateTime >= S.recover) {
        this.restLeft = S.rest;
        this.setPursuitState(gap < S.closeEnter ? 'closing' : 'tracking');
      }
    }
    const target = this.pursuitState === 'hunting' ? 1 : 0;
    this.effort = target > this.effort ? Math.min(target, this.effort + S.effortUp * dt) : Math.max(target, this.effort - S.effortDown * dt);
    const pace = this.pursuitState === 'tell' ? S.tellPace : this.pursuitState === 'winded' ? S.windedPace : 1;
    this.huntExtra = this.effort * S.huntBoost * terr;
    return own * pace + this.huntExtra;
  }

  /** Capture condition: actual 3D proximity; a skier high in the air can escape a grab. */
  canCatch(target: YetiTarget): boolean {
    if (this.phase !== 'chase' || this.airborne) return false;
    const dx = target.pos.x - this.pos.x;
    const dz = target.pos.z - this.pos.z;
    const dy = target.pos.y - this.pos.y;
    return Math.hypot(dx, dz) < YETI.catchDistance && dy < 2.6 && dy > -2;
  }
}

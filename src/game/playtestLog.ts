/**
 * Round 6 (owner ruling 3): an opt-in log for structured human playtests (docs/playtest/WHITEOUT_PLAYTEST.md).
 *  - Off unless the page is opened with `?playtest`, which the facilitator does only for a participant who
 *    agreed to it; a visible "Playtest log on" tag stays on screen while it records.
 *  - Records gameplay events and a 1 Hz sample of the run (phase, position along the course, speed, the
 *    Yeti's distance, crashes, settings at run start). No names, no input text, nothing about the machine
 *    beyond what the facilitator writes on the session sheet. Kept in memory only, never sent anywhere.
 *  - The facilitator downloads it with Ctrl+Shift+L (a JSON file); reloading the page discards it.
 */
import type { EventBus, GameEvent } from './events';

export interface PlaytestSample {
  phase: string;
  z: number;
  speed: number;
  yetiDistance: number;
  crashes: number;
  course?: string;
  /** (round 8, pilot) the stance 0..1 and the steering input −1..1 */
  tuck?: number;
  steer?: number;
  /** (round 8, pilot) metres from the ridge rim (null without a ridge), the edge warning's level 0..1 and the storm's strength 0..1 */
  rimDist?: number | null;
  edge?: number;
  storm?: number;
  /** (round 8, pilot; written by the log) since the last sample: seconds turning hard, and of those with the full tuck */
  turnS?: number;
  tuckTurnS?: number;
}

export type PlaytestEntry =
  | { t: number; kind: 'event'; event: GameEvent }
  | { t: number; kind: 'sample'; sample: PlaytestSample }
  | { t: number; kind: 'run'; course: string; settings: Record<string, unknown>; assisted: boolean }
  | { t: number; kind: 'assisted'; reason: string }
  | { t: number; kind: 'note'; text: string };

export const PLAYTEST_SAMPLE_S = 1;
/** about 4 hours of 1 Hz samples plus events: plenty for one session, bounded */
export const PLAYTEST_MAX_ENTRIES = 20000;

/** the settings a playtest log may record: nothing the player types (no custom seed text, no bindings) */
export const PLAYTEST_SETTINGS = ['quality', 'renderScale', 'masterVolume', 'musicVolume', 'sfxVolume', 'cameraShake', 'reduceFlashes', 'vibration', 'reduceWeather', 'reduceCameraMotion', 'invertCameraY', 'invertCameraX', 'steerSensitivity', 'cameraSensitivity', 'deadzone', 'showTutorial', 'controlHints', 'uiScale', 'rearView', 'captions', 'course', 'courseLength', 'difficulty', 'biome'] as const;

export class PlaytestLog {
  readonly entries: PlaytestEntry[] = [];
  private t = 0;
  private sinceSample = Infinity;
  dropped = 0;

  constructor(readonly build: Record<string, unknown> = {}) {}

  private push(e: PlaytestEntry) {
    if (this.entries.length >= PLAYTEST_MAX_ENTRIES) {
      this.dropped++;
      return;
    }
    this.entries.push(e);
  }

  /** subscribe to a session's events; returns the detach function */
  attach(bus: EventBus): () => void {
    return bus.onAny((event) => this.push({ t: +this.t.toFixed(2), kind: 'event', event }));
  }

  /**
   * @param assisted (round 7, owner ruling 2) the run is a facilitator's demonstration (the ?debug
   *   harness or the autopilot): it is marked so it is never counted as a participant's win
   */
  runStarted(course: string, settings: Record<string, unknown>, assisted = false) {
    // (round 6, Gitar: the log held the player-typed custom seed text, though the kit promises no typed
    // text) only the allow-listed, non-identifying settings are kept; the course id carries the seed's
    // number, never its text
    const kept: Record<string, unknown> = {};
    for (const k of PLAYTEST_SETTINGS) if (k in settings) kept[k] = settings[k];
    this.push({ t: +this.t.toFixed(2), kind: 'run', course, settings: kept, assisted });
    // (Gitar, round 7: this reset had moved into assisted()) every run's first tick takes a sample
    this.sinceSample = Infinity;
  }

  /** (round 7) a demonstration aid was switched on during the run (e.g. the autopilot) */
  assisted(reason: string) {
    this.push({ t: +this.t.toFixed(2), kind: 'assisted', reason });
    this.sinceSample = Infinity;
  }

  /** advance the clock; takes a sample once per PLAYTEST_SAMPLE_S while a run is going */
  tick(dt: number, sample: PlaytestSample | null) {
    this.t += dt;
    this.sinceSample += dt;
    // (round 8, pilot) between samples: seconds spent turning hard (|steer| ≥ 0.5) and, of those, seconds
    // with the full tuck held (≥ 0.6) — whether a player holds the tuck through turns
    if (sample && sample.steer !== undefined && Math.abs(sample.steer) >= 0.5) {
      this.turnS += dt;
      if ((sample.tuck ?? 0) >= 0.6) this.tuckTurnS += dt;
    }
    if (!sample || this.sinceSample < PLAYTEST_SAMPLE_S) return;
    this.sinceSample = 0;
    const r = (v: number, d = 1) => (Number.isFinite(v) ? +v.toFixed(d) : null);
    const turns = sample.steer !== undefined ? { turnS: +this.turnS.toFixed(2), tuckTurnS: +this.tuckTurnS.toFixed(2) } : {};
    this.turnS = 0;
    this.tuckTurnS = 0;
    this.push({ t: +this.t.toFixed(2), kind: 'sample', sample: { ...sample, ...turns, z: r(sample.z) as number, speed: r(sample.speed) as number, yetiDistance: r(sample.yetiDistance) as number } });
  }
  private turnS = 0;
  private tuckTurnS = 0;

  toJSON() {
    return { format: 'skifree-playtest-log/1', build: this.build, seconds: +this.t.toFixed(1), dropped: this.dropped, entries: this.entries };
  }
}

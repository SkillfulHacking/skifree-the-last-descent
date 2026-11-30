/**
 * The mountain: a deterministic heightfield driven by a CourseProfile (see profile.ts).
 * Pure functions only — shared by rendering, physics, AI, simulation and tests.
 *
 * Convention: +Y up, the course descends toward +Z. Course progress is measured by Z,
 * which is monotonic along the route, so it is a reliable phase metric.
 */
import { clamp, fbm, gnoise, ridged, smoothstep } from '../core/rng';
import type { SurfaceType } from '../core/types';
import { caveTerrainHeight, CAVE_INFLUENCE_Z, type CaveAnchor } from './caveTerrain';
import { CLASSIC, foreshadowFor, ClassicProfile, GeneratedProfile, type CliffBand, type CourseProfile, type Kicker } from './profile';
import { getBiome, type Biome } from './biome';
import { Coast, FJORD_HEAD_Z } from './coast';
import { CliffModel } from './art/cliffModel';

/** (W-078) metres over which a rolled-down ridge bank eases from the piste's edge slope to level */
const EDGE_EASE = 8;

export type { Kicker, CliffBand, CourseProfile, Encounter, Sighting, SegmentType, AltRoute } from './profile';
import type { AltRoute } from './profile';
export { CAVE_D, CAVE_FLOOR_RAISE } from './caveTerrain';

export const SEED_DEFAULT = 20261106;
/** coastal locations: share of the valley-wall rise kept on the sea side (a low bank to the rim) */
const SEA_BANK = 0.22;
/** coastal locations: share of the valley cross-section's rise kept on the sea side of the piste */
const SEA_CROSS = 0.4;
/** a sea-side cave's hillside (Mountain.seaCaveK): full within this z distance, gone beyond the next */
export const SEA_CAVE_NEAR = 90;
export const SEA_CAVE_FAR = 170;

/** Classic-course constants (the original 3 km mountain). New code should ask the profile. */
export const COURSE = {
  startZ: 0,
  finishZ: CLASSIC.finishZ,
  caveZ: CLASSIC.caveZ,
  caveTriggerZ: CLASSIC.caveZ + 22,
  foreshadowZ: foreshadowFor(CLASSIC.caveZ),
  tutorialEndZ: CLASSIC.tutorialEndZ,
} as const;

export class Mountain {
  readonly seed: number;
  readonly profile: CourseProfile;
  /** the location this mountain is skied in (look + terrain knobs); see biome.ts */
  readonly biome: Biome;
  // terrain amplitudes from the biome (alpine: the original literals, so heights are bit-identical)
  private readonly kWall: number;
  private readonly kRelief: number;
  private readonly kDrop: { side: 1 | -1; depth: number; width: number } | null;
  private readonly kRidge: NonNullable<Biome['terrain']['ridge']> | null;
  private readonly kDriftWarp: number;
  private readonly kRanges: number;
  private readonly kUndulation: number;
  private readonly kDetail: number;
  private readonly kMoguls: number;
  private readonly kDrifts: number;
  private readonly kDriftsPowder: number;
  private readonly kRollers: number;
  private readonly kRangeSoft: number;
  private kTmp: Kicker[] = [];
  private cTmp: CliffBand[] = [];
  private caveCache: { z0: number; z1: number; list: CaveAnchor[] } = { z0: 1, z1: 0, list: [] };
  /**
   * The sea coast beside the course (biomes with `terrain.coast`, e.g. Fjord Coast): cliffs, fjord
   * water levels, islands, the harbour shore. null for inland locations (Alpine): heights unchanged.
   */
  readonly coast: Coast | null;
  /**
   * Round 4 (art pipeline, `terrain.coast.cliffKit`): the authored sea-cliff model. The cliffs are
   * meshes (art/cliffKit.ts, streamed by the location's scenery); the heightfield keeps every
   * land-side height and draws only a hidden backing under them. null without a coast or the flag.
   */
  readonly cliff: CliffModel | null = null;
  private readonly landAt = (x: number, z: number) => this.landHeight(x, z);

  /**
   * `new Mountain()` / `new Mountain(seed)` → the classic course; pass a profile for any other.
   * `biome` defaults to the default biome (alpine).
   */
  constructor(seedOrProfile: number | CourseProfile = SEED_DEFAULT, seed?: number, biome: Biome = getBiome()) {
    this.biome = biome;
    const t = biome.terrain;
    this.kWall = t.wallHeight;
    this.kRelief = t.wallRelief;
    this.kRanges = t.rangeHeight;
    this.kUndulation = t.undulation;
    this.kDetail = t.detail;
    this.kMoguls = t.moguls;
    this.kDrifts = t.drifts;
    this.kDriftsPowder = t.driftsPowder;
    this.kRollers = t.rollers;
    this.kRangeSoft = t.rangeSoft ?? 0;
    this.kDrop = t.shoulderDrop ?? null;
    this.kRidge = t.ridge ?? null;
    this.kDriftWarp = t.driftWarp ?? 0;
    if (typeof seedOrProfile === 'number') {
      this.seed = seedOrProfile;
      this.profile = new ClassicProfile(seedOrProfile, t.encounterPace ?? 1);
    } else {
      this.profile = seedOrProfile;
      this.seed = seed ?? SEED_DEFAULT;
    }
    this.coast = t.coast ? new Coast(this.profile, this.seed, t.coast) : null;
    if (this.coast) this.coast.terrain = (x, z) => this.heightAt(x, z);
    if (this.coast && t.coast?.cliffKit) {
      const coast = this.coast;
      this.cliff = new CliffModel({
        seed: this.seed,
        rimX: (z) => coast.rimX(z),
        landHeight: (x, z) => this.coastHeight(x, z),
        waterLevel: (z) => coast.seaLevelAt(z),
        strand: (z) => coast.strandMask(z),
      });
    }
  }

  static generated(seed: number, length: number, biome: Biome = getBiome()): Mountain {
    return new Mountain(new GeneratedProfile(seed, length, biome.terrain), seed, biome);
  }

  /** The classic hand-tuned 3 km course (its tracks ignore the biome's scale knobs). */
  static classic(seed: number = SEED_DEFAULT, biome: Biome = getBiome()): Mountain {
    return new Mountain(seed, undefined, biome);
  }

  // --- profile delegates ----------------------------------------------------------------------
  centerX(z: number) {
    return this.profile.centerX(z);
  }
  routeX(z: number) {
    return this.profile.routeX(z);
  }
  halfWidth(z: number) {
    return this.profile.halfWidth(z);
  }
  slopeDeg(z: number) {
    return this.profile.slopeDeg(z);
  }
  baseHeight(z: number) {
    return this.profile.baseHeight(z);
  }
  get finishZ() {
    return this.profile.finishZ;
  }

  private altCache: { z0: number; z1: number; list: AltRoute[] } = { z0: 1, z1: 0, list: [] };
  /** Alternate lines overlapping [z0, z1] (cached per 256 m window). */
  altsNear(z0: number, z1: number): AltRoute[] {
    const c = this.altCache;
    if (z0 >= c.z0 && z1 <= c.z1) return c.list;
    const w0 = Math.floor(z0 / 256) * 256 - 256;
    const w1 = Math.ceil(z1 / 256) * 256 + 256;
    this.altCache = { z0: w0, z1: w1, list: this.profile.altRoutes(w0, w1) };
    return this.altCache.list;
  }

  /**
   * Alternate-line shaping at (x, z): 0..1 lane weight (1 on the line, 0 beyond 7 m, faded in/out
   * over 40 m at the ends). The line is a hard-packed, slightly sunken chute: fast, low grip.
   */
  altLane(x: number, z: number): number {
    const list = this.altsNear(z, z);
    for (const a of list) {
      if (z < a.z0 || z > a.z1) continue;
      const dx = Math.abs(x - this.profile.altX(a, z));
      if (dx > 7) continue;
      const ends = smoothstep(a.z0, a.z0 + 40, z) * (1 - smoothstep(a.z1 - 40, a.z1, z));
      return (1 - smoothstep(3.5, 7, dx)) * ends;
    }
    return 0;
  }

  /** Cave anchors whose influence overlaps [z0, z1] (cached per 256 m window). */
  cavesNear(z0: number, z1: number): CaveAnchor[] {
    const c = this.caveCache;
    if (z0 >= c.z0 && z1 <= c.z1) return c.list;
    const w0 = Math.floor(z0 / 256) * 256 - 256;
    const w1 = Math.ceil(z1 / 256) * 256 + 256;
    const list = this.profile.encounters(w0 - CAVE_INFLUENCE_Z, w1 + CAVE_INFLUENCE_Z).map((e) => e.anchor).filter((a) => a.z + CAVE_INFLUENCE_Z >= w0 && a.z - CAVE_INFLUENCE_Z <= w1);
    this.caveCache = { z0: w0, z1: w1, list };
    return list;
  }

  /** All caves on a finite course / the first few on Endless (convenience for single-cave code). */
  get caves(): CaveAnchor[] {
    return this.profile.encounters(-Infinity, Number.isFinite(this.profile.finishZ) ? this.profile.finishZ : 30000).map((e) => e.anchor);
  }

  /**
   * 0..1: how much a Yeti cave cut into the SEA side (anchor.side −1 on a coast) shapes the ground
   * at z: the valley side there is the ordinary hillside the cave contract expects (1 within 90 m of
   * the cave, gone by 170 m).
   */
  seaCaveK(z: number): number {
    let k = 0;
    for (const c of this.cavesNear(z, z)) if (c.side < 0) k = Math.max(k, 1 - smoothstep(SEA_CAVE_NEAR, SEA_CAVE_FAR, Math.abs(z - c.z)));
    return k;
  }

  /** Terrain height at world (x, z). */
  heightAt(x: number, z: number): number {
    const h = this.landHeight(x, z);
    if (!this.coast) return h;
    const s = this.coast.shape(x, z, h, this.landAt);
    return this.cliff ? this.kitHeight(x, z, s) : s;
  }

  /** the coast's heightfield without the cliff kit (round 3); identical to heightAt on the land side */
  coastHeight(x: number, z: number): number {
    const h = this.landHeight(x, z);
    return this.coast ? this.coast.shape(x, z, h, this.landAt) : h;
  }

  /**
   * 0..1: how much of the cliff kit applies at z. None at the headland ridges between fjord arms, the fjord head
   * (the levels change there; the ridge stays heightfield) nor at the finish harbour. The scenery
   * builds cliff meshes only where this is 1.
   */
  cliffKitWeight(z: number): number {
    const c = this.coast;
    if (!c || !this.cliff) return 0;
    let k = 1;
    for (const cr of c.crestsIn(z - 600, z + 600)) k = Math.min(k, smoothstep(260, 520, Math.abs(z - cr)));
    if (c.finite) k *= 1 - smoothstep(c.finishZ - 520, c.finishZ - 300, z);
    // nor at the fjord head (the ridge closing the first arm)
    k *= smoothstep(FJORD_HEAD_Z + 260, FJORD_HEAD_Z + 520, z);
    return k;
  }

  /**
   * The sea side under the cliff kit: beyond the rim crest the heightfield becomes the hidden
   * backing (the face pushed inland and down, so it never pokes through the mesh), the strand flats
   * of the hamlets, the fjord bed and the round-3 islands (one island language in every frame).
   * The far shore, the headland ridges and the harbour are unchanged; the land side is untouched.
   */
  private kitHeight(x: number, z: number, h: number): number {
    const c = this.coast!;
    const t = c.beyondRim(x, z);
    if (t <= 0.5) return h;
    const k = this.cliffKitWeight(z);
    if (k <= 0) return h;
    const cliff = this.cliff!;
    let out = cliff.backingHeight(z, t, c.p.depth);
    const foot = cliff.footOffset(cliff.gridColumn(z));
    const wI = smoothstep(foot + 260, foot + 560, t);
    if (wI > 0) {
      const isl = c.islandHeight(x, z);
      if (isl > out) out += (isl - out) * wI;
    }
    // the far shore (across the fjord) is unchanged
    const ef = -x - c.farShore(z);
    if (ef > -760) {
      const f = smoothstep(-760, -620, ef);
      out = Math.max(out, h * f + out * (1 - f));
    }
    // continuous at the crest: the backing never drops faster than 20 m per m below the round-3 rim
    // (a step would be a crease for physics; the line stays inside the mesh's rounded lip)
    // (a 2:1 shoulder over the first 2 m — a skier stopped on the crest slides off and is put back
    // on the piste, fjord_cornice.test — then at most 20 m per m)
    out = Math.max(out, h - 2 * (t - 0.5) - 18 * Math.max(0, t - 2.5));
    return h + (out - h) * k;
  }

  /**
   * The far ranges with rounded summits (terrain.rangeSoft, Fjord): the same ridged field without its
   * two finest octaves (the 32–64 m far tiles sample those as single-vertex needles), its crest
   * compressed above 0.55 (broad shoulders, not knife edges) and a smooth fbm swell instead.
   */
  private softRange(x: number, z: number, s: number): number {
    const r = ridged(x / 900, z / 900, s + 11, 3);
    const k = this.kRangeSoft;
    const crest = r > 0.55 ? 0.55 + (r - 0.55) * (1 - 0.6 * k) : r;
    return crest + 0.12 * k * (0.5 + 0.5 * fbm(x / 520, z / 520, s + 12, 3));
  }

  /**
   * Whiteout ridge (terrain.ridge): the offset beyond the piste bank at `e` m out on `side`.
   * Drop side: a rounded lip up to the corniced rim, then the flank rolling over and falling into
   * the valley (ribs and couloirs run down it), then the far ranges. Crest side: a broken rocky
   * crest, then the ground falls away behind it.
   */
  private ridgeSide(x: number, z: number, e: number, es: number, side: 1 | -1, rough: number, s: number): number {
    const R = this.kRidge!;
    if (side === R.dropSide) {
      const rim = this.rimAt(z);
      const t = clamp((e - rim) / R.flank, 0, 1);
      // a convex roll-over: a short rounded shoulder at the rim, then straight into the steep upper face
      // (~54° at its steepest), easing out toward the valley. (A smoothstep fall started so gently —
      // 1.4 m down 20 m past the rim, 4.5 m at 40 m — that the edge never read as an edge: dev renders.)
      const ts = (t * t) / (t + 0.02);
      const fall = R.depth * (1 - Math.pow(1 - Math.min(1, ts), 1.8));
      // (W-065) with rollDown the bank falls to the rim instead of rising over a lip
      const lip = R.roll
        ? -R.roll.drop * Math.pow(clamp(e / rim, 0, 1), R.roll.shape)
        : R.rollDown !== undefined
          ? -R.rollDown * smoothstep(0, rim, e)
          : R.lip * smoothstep(0, rim, e) * (1 - smoothstep(rim, rim + 30, e));
      // ribs and couloirs down the flank (elongated across the course = down the fall line), strongest mid-flank
      const steep = 4 * t * (1 - t);
      const rib = (ridged(x / 130, z / 62, s + 41, 2) - 0.5) * 36 * steep;
      const ranges = (R.farRanges ?? 1) * this.kRanges * smoothstep(rim + R.flank + 500, rim + R.flank + 3200, e) * (0.35 + (this.kRangeSoft > 0 ? this.softRange(x, z, s) : ridged(x / 900, z / 900, s + 11, 5)));
      // (round 8) a glacial valley: the opposite wall rising beyond the floor
      const O = R.opposite;
      let opp = O ? O.height * smoothstep(rim + O.at, rim + O.at + O.width, e) : 0;
      // (round 9, gorge2) a broken far side: separate summits with deep notches between them, so the
      // valley reads as a valley opening onto distant ranges rather than a trench
      if (O?.broken && opp > 0) {
        const u = (((z / O.broken.every) % 1) + 1) % 1;
        const notch = Math.pow(Math.sin(Math.PI * u), 2) * (0.55 + 0.45 * fbm(z / 340, 9.1, s + 61, 2));
        opp *= 1 - O.broken.depth * notch;
      }
      // (round 8) buttresses: along each spur's crest line the fall is held back (falling from the rim's
      // height toward its tip), so rock ribs stand out of the face with couloirs between them
      let spur = 0;
      const SP = R.spurs;
      if (SP && e > rim) {
        const u = ((((z / SP.every) % 1) + 1) % 1) * SP.every - SP.every / 2;
        const across = 1 - smoothstep(SP.width * 0.25, SP.width * 0.5, Math.abs(u));
        const along = 1 - smoothstep(0, SP.len, e - rim);
        spur = fall * across * Math.sqrt(along) * 0.92;
      }
      return lip - fall + spur + rib + 0.35 * rough * smoothstep(rim, rim + 60, e) + ranges + opp;
    }
    // the crest varies along the course (higher buttresses, low saddles where the storms pour over)
    const ch = R.crest * (0.45 + 0.55 * (0.5 + 0.5 * fbm(z / 620, 3.7, s + 43, 2)));
    const up = ch * smoothstep(0, R.crestE, es);
    const back = R.backDrop * smoothstep(R.crestE + 30, R.crestE + 640, es);
    const ranges = this.kRanges * smoothstep(R.crestE + 900, R.crestE + 3400, e) * (0.35 + (this.kRangeSoft > 0 ? this.softRange(x, z, s) : ridged(x / 900, z / 900, s + 11, 5)));
    return up - back + 0.55 * rough * (1 - smoothstep(R.crestE + 60, R.crestE + 300, es)) + 0.02 * es + ranges;
  }

  /** world X of the ridge's corniced rim at z (terrain.ridge), or Number.NaN without one */
  ridgeRimX(z: number): number {
    const R = this.kRidge;
    if (!R) return Number.NaN;
    const P = this.profile;
    const w = P.halfWidth(z);
    return P.centerX(z) + R.dropSide * (Math.max(w, w * P.sideSetback(z, R.dropSide)) + this.rimAt(z));
  }

  /**
   * (round 7, prototype D) the rim's distance beyond the piste edge at z: `ridge.rim`, plus a bay where
   * `ridge.bays` asks for one (always ≥ rim: a bay only ever moves the edge further from the piste)
   */
  rimAt(z: number): number {
    const R = this.kRidge!;
    const T = R.teeth;
    if (T) {
      // (round 8) a sawtooth: recede steadily, return over the rest of the tooth
      const u = ((((z / T.every) % 1) + 1) % 1) * T.every;
      const k = u < T.len ? smoothstep(0, T.len, u) * 0.15 + (u / T.len) * 0.85 : 1 - smoothstep(T.len, T.every, u);
      return R.rim + T.recede * k;
    }
    const B = R.bays;
    if (!B) return R.rim;
    const u = ((((z / B.every) % 1) + 1) % 1) * B.every;
    // a bay: eases out over the first quarter of `len`, holds, and returns steeply at the headland
    const k = u < B.len ? smoothstep(0, B.len * 0.35, u) * (1 - smoothstep(B.len * 0.8, B.len, u)) : 0;
    return R.rim + B.depth * k;
  }

  /** metres beyond the ridge rim at (x, z) (negative = on the ridge side), Number.NaN without a ridge */
  beyondRidgeRim(x: number, z: number): number {
    const R = this.kRidge;
    if (!R) return Number.NaN;
    return (x - this.ridgeRimX(z)) * R.dropSide;
  }

  /** Height of the land (everything but a coast's cliffs and sea), at world (x, z). */
  private landHeight(x: number, z: number): number {
    const P = this.profile;
    const s = this.seed;
    const cx = P.centerX(z);
    const d = x - cx;
    const w = P.halfWidth(z);
    const ad = Math.abs(d);
    let h = P.baseHeight(z);

    // summit massif behind the start
    if (z < 0) {
      const b = -z;
      h += 0.00022 * b * b + 0.18 * b;
    }

    // valley cross-section (a coast: the sea side is flatter, so the rim and the sea beyond it sit
    // low in the gameplay view instead of behind a rising bank — art request R1 — except around a
    // sea-side cave, which is cut into an ordinary valley side: R4)
    let cross = 0.0016 * d * d * (ad < w ? 1 : w / ad);
    // (W-065) the drop side of a ridge: past the piste edge the bank stops rising and rolls down to the
    // rim (terrain.ridge.rollDown; the roll-down itself is in ridgeSide).
    // (W-078) It leaves the edge on the piste's own slope (0.0032·w) and eases over within ~EDGE_EASE m,
    // so there is no slope break at the edge: round 3 held the cross-section flat from the edge, a
    // convex crease that launched a skier coming back onto the piste (Review B3-1).
    const RR = this.kRidge;
    // (round 8, owner item 2) a crowned crest: on the drop side (both sides with `crown.both`) the snow
    // falls away from the centre, `crown.drop` m lower at the piste edge than the trough profile, instead
    // of rising to the edge — the corridor is a ridge top, and the gameplay camera sees past its own edge
    const CR = RR?.crown;
    const crownSide = CR && (CR.both || Math.sign(d) === RR!.dropSide);
    const kq = crownSide ? 0.0016 - CR!.drop / (w * w) : 0.0016;
    if (crownSide && ad <= w) cross = kq * d * d;
    if (RR?.rollDown !== undefined && ad > w && Math.sign(d) === RR.dropSide) cross = kq * w * w + 2 * kq * w * EDGE_EASE * (1 - Math.exp(-(ad - w) / EDGE_EASE));
    else if (crownSide && ad > w) cross = kq * w * w + 2 * kq * w * EDGE_EASE * (1 - Math.exp(-(ad - w) / EDGE_EASE));
    const seaCave = this.coast && d < 0 ? this.seaCaveK(z) : 0;
    h += this.coast && d < 0 ? cross * (SEA_CROSS + (1 - SEA_CROSS) * seaCave) : cross;
    // each side of the valley has its own character: banks set back further or closer, steeper or gentler
    const side: 1 | -1 = d >= 0 ? 1 : -1;
    const sideW = w * P.sideSetback(z, side);
    const e = Math.max(0, ad - Math.max(w, sideW));
    if (e > 0) {
      const es = e * P.sideSteep(z, side);
      // walls ease in from the piste (gentle banks, then steepening valley sides)
      const wall = this.kWall * (1 - Math.exp(-(es * es) / (2 * 230 * 230))) + 0.0025 * es * es * Math.exp(-es / 120) + 0.04 * es;
      // wall relief: ridged noise gives spurs and gullies, but on its own its sharp creases read as
      // "egg-crate" spikes (A30) — blend in smooth fbm and soften the finest octave
      // (round 4b, A r4 M1: on the Fjord the valley walls are seen whole in the summit-to-sea reveal,
      // where the 32–64 m far tiles turn the finest ridged octave into needle spikes: rangeSoft drops
      // that octave and compresses the crests into shoulders, like the far ranges)
      let rr = ridged(x / 160, z / 160, s + 7, this.kRangeSoft > 0 ? 2 : 3);
      if (this.kRangeSoft > 0 && rr > 0.5) rr = 0.5 + (rr - 0.5) * (1 - 0.6 * this.kRangeSoft);
      const rf = 0.5 + 0.5 * fbm(x / 210, z / 210, s + 17, 3);
      const rough = (0.55 * rr + 0.45 * rf) * this.kRelief * smoothstep(30, 220, e) * (0.6 + 0.4 * P.rockBias(z));
      if (this.kRidge) {
        h += this.ridgeSide(x, z, e, es, side, rough, s);
      } else if (this.kDrop && side === this.kDrop.side) {
        // a ridge's shoulder: the ground rolls over and falls away (broken by the relief), the far
        // ranges stand across the void
        const D = this.kDrop;
        h += -D.depth * smoothstep(0, D.width, e) + rough * 0.6 + 0.04 * es;
        h += this.kRanges * smoothstep(900, 3200, e) * (0.35 + (this.kRangeSoft > 0 ? this.softRange(x, z, s) : ridged(x / 900, z / 900, s + 11, 5)));
      } else if (side < 0 && this.coast) {
        // a coast: the sea side is only a low bank up to the cliff rim (open views over the fjord)
        h += (wall + rough) * (SEA_BANK + (1 - SEA_BANK) * seaCave);
      } else {
        h += wall + rough;
        // distant ranges
        h += this.kRanges * smoothstep(350, 2600, e) * (0.35 + (this.kRangeSoft > 0 ? this.softRange(x, z, s) : ridged(x / 900, z / 900, s + 11, 5)));
      }
    }

    // rolling large-scale undulation
    h += fbm(x / 210, z / 210, s + 1, 3) * this.kUndulation;
    // mid-scale terrain variation
    h += fbm(x / 46, z / 46, s + 2, 3) * this.kDetail;

    // moguls: in specific zones and along piste edges
    const mogulZone = P.mogulZone(z);
    const edge = smoothstep(w * 0.55, w * 0.9, ad) * (1 - smoothstep(w * 1.1, w * 1.6, ad));
    const mogulAmp = this.kMoguls * clamp(mogulZone * (1 - smoothstep(w * 0.25, w * 0.35, Math.abs(x - P.routeX(z)))) + edge * 0.6, 0, 1);
    if (mogulAmp > 0.001) h += mogulAmp * gnoise(x / 4.2, z / 5.1, s + 3);

    // wind-shaped drifts (anisotropic), mostly off the groomed line
    const driftMask = smoothstep(w * 0.4, w * 1.2, ad);
    if (driftMask > 0.001) {
      const amp = driftMask * (this.kDrifts + this.kDriftsPowder * P.powderBias(z));
      if (this.kDriftWarp > 0) {
        // (W-005) warped, patchy sastrugi fields: the crests wander and come and go
        const k = this.kDriftWarp;
        const wx = x + 22 * k * fbm(x / 95, z / 95, s + 51, 2);
        const wz = z + 14 * k * fbm(x / 70 + 3.3, z / 70, s + 52, 2);
        const patch = 0.35 + 0.65 * smoothstep(0.3, 0.7, 0.5 + 0.5 * fbm(x / 160, z / 160, s + 53, 2));
        h += amp * (1 - 0.5 * k + 0.5 * k * patch) * (0.7 * gnoise(wx / 26, wz / 7.5, s + 4) + 0.3 * gnoise(wx / 11, wz / 4.2, s + 54));
      } else h += amp * gnoise(x / 26, z / 7.5, s + 4);
    }

    // rollers across the piste
    const roller = P.rollerZone(z);
    if (roller > 0.001) h += this.kRollers * Math.sin(z / 37) * roller;

    // kickers
    for (const k of P.kickersNear(z - 4, z + 16, this.kTmp)) {
      const u = z - k.z;
      if (u < -k.run || u > 4) continue;
      const lat = Math.abs(d - k.d);
      if (lat > k.width * 0.5 + 3) continue;
      const lm = 1 - smoothstep(k.width * 0.5, k.width * 0.5 + 3, lat);
      let p: number;
      if (u <= 0) {
        const t = (u + k.run) / k.run;
        p = t * t * (1.6 - 0.6 * t); // concave-then-steep transition, lip at u=0
      } else {
        p = 1 - smoothstep(0, 4, u);
      }
      h += k.height * p * lm;
    }

    // cliff bands: raised plateau ending in a drop
    for (const c of P.cliffsNear(z - 6, z + 90, this.cTmp)) {
      const lm = smoothstep(c.dMin - 6, c.dMin, d) * (1 - smoothstep(c.dMax, c.dMax + 6, d));
      if (lm <= 0) continue;
      const plateau = smoothstep(c.z - 80, c.z - 20, z) * (1 - smoothstep(c.z, c.z + 2.2, z));
      h += c.drop * plateau * lm;
    }

    // caves cut into cliffs (terrain cut and cave mesh share src/world/caveTerrain.ts)
    for (const c of this.cavesNear(z, z)) if (Math.abs(z - c.z) < CAVE_INFLUENCE_Z) h = caveTerrainHeight(c, x, z, d, h, s);

    // alternate lines: a shallow sunken chute (reads as a line, channels the skier)
    if (P.kind === 'generated') {
      const al = this.altLane(x, z);
      if (al > 0) h -= 0.7 * al;
    }

    // resort / checkpoint run-outs: flatten
    const flat = P.flatten(z);
    if (flat > 0) {
      const f = flat * (1 - smoothstep(130, 260, ad));
      const target = P.baseHeight(z) + 0.0016 * d * d * 0.2;
      h += (target - h) * f * 0.85;
    }

    return h;
  }

  /** Surface normal by central differences. Writes into out [nx, ny, nz]. */
  normalAt(x: number, z: number, out: { x: number; y: number; z: number }, eps = 0.35): void {
    const hl = this.heightAt(x - eps, z);
    const hr = this.heightAt(x + eps, z);
    const hd = this.heightAt(x, z - eps);
    const hu = this.heightAt(x, z + eps);
    const nx = hl - hr;
    const nz = hd - hu;
    const ny = 2 * eps;
    const l = Math.hypot(nx, ny, nz);
    out.x = nx / l;
    out.y = ny / l;
    out.z = nz / l;
  }

  /** Surface type at a position (drives grip/drag). Must match the terrain shader's look. */
  surfaceAt(x: number, z: number): SurfaceType {
    const v = this.surfaceWeights(x, z);
    if (v.ice > 0.5) return 'ice';
    if (v.powder > 0.5) return 'powder';
    if (v.groomed > 0.5) return 'packed';
    return 'snow';
  }

  /** Continuous surface weights in 0..1 (also baked into terrain vertex attributes). */
  surfaceWeights(x: number, z: number): { ice: number; powder: number; groomed: number } {
    const P = this.profile;
    const s = this.seed;
    const d = x - P.centerX(z);
    const w = P.halfWidth(z);
    const ad = Math.abs(d);
    const iceNoise = fbm(x / 22, z / 30, s + 21, 2);
    const iceZone = 0.25 + 0.75 * P.iceZone(z);
    const ice = smoothstep(0.28, 0.4, iceNoise * iceZone) * (1 - smoothstep(w * 0.8, w, ad)) * smoothstep(120, 160, z);
    const powderNoise = fbm(x / 35, z / 35, s + 22, 2);
    const pb = P.powderBias(z);
    const powder = clamp(smoothstep(w * 0.78, w * 1.05, ad) + smoothstep(0.35 - 0.2 * pb, 0.5 - 0.2 * pb, powderNoise) * smoothstep(w * (0.45 - 0.25 * pb), w * (0.7 - 0.25 * pb), ad), 0, 1) * (1 - ice);
    const groomed = (1 - smoothstep(w * 0.3, w * 0.5, Math.abs(x - P.routeX(z)))) * (1 - ice) * (1 - powder);
    if (P.kind === 'generated') {
      // alternate lines are hard-packed, partly icy: faster, less grip (risk for the time saved)
      const al = this.altLane(x, z);
      if (al > 0) {
        const ice2 = Math.max(ice, 0.75 * al);
        return { ice: ice2, powder: powder * (1 - al), groomed: groomed * (1 - al) };
      }
    }
    return { ice, powder, groomed };
  }
}

/**
 * Round 6 (owner priority 2): three cheap art-direction prototypes for Whiteout's signature view, applied
 * before a world is built and only in the debug harness (`?debug&proto=A|B|C`). They change existing
 * terrain and scenery knobs, never the racing line (the rim's distance from the line, `ridge.rim`, and
 * the line itself are untouched), so they can be captured at the same gameplay-camera positions.
 *   A. an exposed corniced ridgeline above a deep valley: a deeper, dark valley floor in view past the lip,
 *      no cloud deck hiding it, a heavier cornice overhang;
 *   B. a dark, fractured glacier wall: a much steeper, darker drop face below the corridor, the cloud deck
 *      lower than the wall's top;
 *   C. a high-alpine saddle: a higher crest on the far side and close-set tall dark spires standing out of
 *      the drop along the rim, silhouetted against the void.
 * Nothing here is used unless a prototype is asked for. Round 6's blind read chose C, which is now the
 * production default (RIM_SPIRES, ridge.crest); the knobs stay for comparison captures.
 */
import { getBiome } from '../../biome';
import { CLOUD_SEA } from './views/cloudSea';
import { CORNICE } from './views/cornice';
import { RIM_SPIRES } from './views/ridgeRocks';
import { TOWER_SPIRES } from './views/towerSpires';
import { CAMERA_DROP } from '../../../camera/FollowCamera';

export type WhiteoutProto = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';

type Mut<T> = { -readonly [K in keyof T]: T[K] extends readonly unknown[] ? number[] : T[K] extends object ? Mut<T[K]> : T[K] };

export function applyWhiteoutProto(id: WhiteoutProto): void {
  const b = getBiome('whiteout') as unknown as { terrain: { ridge: Record<string, number> }; terrainLook: Record<string, unknown> };
  const ridge = b.terrain.ridge;
  const look = b.terrainLook as { valleyShade: { tint: number[]; amount: number; below: number[]; dist: number[] }; scouredFlank: { rock: number[]; slope: number[]; past: number[]; streak: number } };
  const sea = CLOUD_SEA as unknown as Mut<typeof CLOUD_SEA> & { hidden?: boolean };
  const cor = CORNICE as unknown as Mut<typeof CORNICE>;
  if (id === 'A') {
    ridge.depth = 1100;
    ridge.farRanges = 0.15;
    sea.hidden = true;
    Object.assign(look.valleyShade, { tint: [0.16, 0.2, 0.24], amount: 0.95, below: [60, 400], dist: [150, 600] });
    cor.height = [1.5, 3.2];
    cor.overhang = [3, 7];
  } else if (id === 'B') {
    ridge.flank = 260;
    ridge.depth = 700;
    sea.drop = 620;
    Object.assign(look.scouredFlank, { rock: [0.08, 0.1, 0.14], slope: [0.08, 0.16], past: [1, 6], streak: 0.25 });
    RIM_SPIRES.skip = 1;
  } else if (id === 'C') {
    ridge.crest = 160;
    Object.assign(RIM_SPIRES, { every: 45, rise: [14, 16], skip: 0 });
  } else if (id === 'D') {
    // Round 7 (owner priority 2): materially different silhouettes, not shader knobs.
    // D. the rim's PLAN changes: bays and headlands. Every 420 m the edge recedes up to 70 m into a bay
    //    and comes back at a headland, so from the line the next headland's flank is seen side-on as a rock
    //    face falling into a deep valley (a forested floor far below, no cloud deck: not Fjord's sea).
    (ridge as unknown as { bays: { every: number; depth: number; len: number } }).bays = { every: 420, depth: 70, len: 300 };
    ridge.depth = 800;
    ridge.flank = 520;
    ridge.farRanges = 0.2;
    sea.hidden = true;
    Object.assign(look.valleyShade, { tint: [0.2, 0.26, 0.22], amount: 0.9, below: [80, 500], dist: [200, 900] });
    Object.assign(look.scouredFlank, { rock: [0.12, 0.13, 0.16], slope: [0.12, 0.22], past: [1, 6], streak: 0.45 });
    RIM_SPIRES.skip = 1;
  } else if (id === 'E') {
    // E. the CAMERA's composition changes: near the drop the view leans toward it and the boom rises and
    //    steps to the safe side (FollowCamera CAMERA_DROP), over a deeper valley with a far, low opposite side
    //    and the rim set lower than the eye (rollDown 6 m): the void takes about a third of the frame.
    CAMERA_DROP.on = true;
    ridge.depth = 900;
    ridge.rollDown = 6;
    ridge.farRanges = 0.12;
    sea.hidden = true;
    Object.assign(look.valleyShade, { tint: [0.2, 0.26, 0.22], amount: 0.9, below: [80, 500], dist: [200, 900] });
    RIM_SPIRES.skip = 1;
  } else if (id === 'G') {
    // G (after the round-7 blind read: production C ranked first; F's needles were the first rock read as
    //    spires, but "small, isolated, pasted on"): production C, its cloud deck kept, with the slab spires
    //    replaced by large needle clusters rooted just below the rim and standing well above it
    Object.assign(TOWER_SPIRES, { on: true, every: 200, skip: 0.1, count: [4, 7], out: [26, 80], rise: [45, 110], radius: [7, 14] });
    RIM_SPIRES.skip = 1;
  } else {
    // F. the SKYLINE changes: the crest on the far side drops to a low parapet (sky on both sides: a ridge
    //    top, not a trough), and purpose-built rock needles (≥ 4× taller than wide, in clusters) rise out
    //    of the drop with their tops above the rim, replacing round 6's stretched boulders.
    ridge.crest = 30;
    ridge.backDrop = 520;
    ridge.depth = 750;
    ridge.farRanges = 0.2;
    sea.hidden = true;
    TOWER_SPIRES.on = true;
    RIM_SPIRES.skip = 1;
  }
}

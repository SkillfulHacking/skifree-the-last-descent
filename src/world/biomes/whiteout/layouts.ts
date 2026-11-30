/**
 * Round 8 (owner item 2): candidate ridge compositions for Whiteout, applied before a world is built and
 * only when asked for (`?debug&layout=<id>`, or the sight-line measurement's LAYOUT env). Each changes the
 * terrain silhouette OUTSIDE the safe corridor; none moves the racing line or the piste, and the rim is
 * never closer to the piste edge than in production (10 m). Nothing here is used unless asked for.
 *
 * Why the production ridge cannot show its drop (round-8 sight-line measurement, tests/sim/sightlines):
 * the gameplay camera is ~3 m above the snow, and the racing line runs 30–60 m from the drop-side piste
 * edge, with the piste's cross-section rising toward both edges (a trough). Rays steeper than ~5° below
 * the horizon hit the piste before they reach the rim, so the face below the rim and the valley floor
 * never enter the frame (0.3–1 % of it), whatever is beyond: lowering the rim 25–40 m, a sawtooth rim or
 * a 2 m higher camera each added < 1 %. The far-side crest and distant ranges above the eye on the other
 * side (6–21 % of the frame) complete the trough. The enabling change is to the corridor itself:
 *   - a crowned crest: the snow falls away from the piste's centre on both sides (`crown`), 14 m lower at
 *     the edges than the production trough, then rolls over 25 m to a cornice 24 m out (`roll`): the rim
 *     ~40 m below the eye, and no ground above the eye within 400 m on either side.
 * The racing line keeps its plan; its height changes slightly where it runs off the piste's centre, so
 * each layout must be re-measured for balance, W-056 fairness and W-078 edge safety before any adoption.
 *
 *  - 'trough'  — a crowned crest above a glacial trough: a near-vertical face (≈ 75°) falls 560 m to a
 *    broad, flat glacier; the valley's opposite wall rises 760 m face-on to the camera 700 m out, with
 *    layered ranges behind. The scale is read from the far wall, the depth from the floor and the face.
 *  - 'gorge'   — a crowned knife-edge above a narrow gorge: rock buttresses stand out of a 700 m face every
 *    300 m with couloirs between them, and the gorge's far side rises steeply 900 m only 450 m out, so
 *    the void is close, dark and vertical rather than broad and bright.
 */
import { getBiome } from '../../biome';
import { CLOUD_SEA } from './views/cloudSea';
import { STORM_FOG } from './storm';
import { RIM_SPIRES } from './views/ridgeRocks';
import { RIM_ROPE, STORM_BEACONS } from './views/scenery';

export type RidgeLayout = 'production' | 'trough' | 'gorge' | 'gorge2';
export const RIDGE_LAYOUTS: readonly RidgeLayout[] = ['production', 'trough', 'gorge', 'gorge2'];

type Look = { valleyShade: { tint: number[]; amount: number; below: number[]; dist: number[] }; scouredFlank: { rock: number[]; slope: number[]; past: number[]; streak: number } };

export function applyRidgeLayout(id: RidgeLayout): void {
  if (id === 'production') return;
  const b = getBiome('whiteout') as unknown as { terrain: { ridge: Record<string, unknown> }; terrainLook: Look };
  const ridge = b.terrain.ridge;
  const look = b.terrainLook;
  const sea = CLOUD_SEA as unknown as { hidden: boolean };
  const crest = { rollDown: 0, roll: { drop: 25, shape: 2 }, crown: { drop: 14, both: true }, rim: 24, crest: 10, crestE: 60 };
  if (id === 'trough') {
    Object.assign(ridge, crest, { depth: 560, flank: 230, opposite: { at: 700, height: 760, width: 600 }, farRanges: 0.55 });
    sea.hidden = true;
    RIM_SPIRES.skip = 1;
    // a glacier, not water or fog: pale blue-white ice on the floor, dark rock on the faces
    Object.assign(look.valleyShade, { tint: [0.78, 0.86, 0.96], amount: 0.5, below: [120, 520], dist: [300, 1200] });
    Object.assign(look.scouredFlank, { rock: [0.1, 0.105, 0.12], streak: 0.35 });
  } else if (id === 'gorge2') {
    // (round 9, owner priority 4) the gorge, revised after the round-8 blind reads (6.5/10): the far side
    // is lower (300 m, was 900), ~620 m out (450) and broken into separate summits, so the valley opens onto distant ranges
    // instead of closing like a trench; a pale valley floor shows below; the near face keeps its
    // buttresses, with layered rock in place of long streaks; no spires stand in front of it; storm
    // beacons mark the rim from the safe side, and the rope (read as "debug") is gone
    Object.assign(ridge, crest, {
      // (iteration 4: at the closest approach the 25 m roll-over tilted the whole frame like a camera roll)
      // a gentler roll that steepens only near the rim
      roll: { drop: 16, shape: 2.6 },
      depth: 700,
      flank: 300,
      spurs: { every: 300, len: 260, width: 70 },
      opposite: { at: 620, height: 300, width: 420, broken: { every: 460, depth: 0.75 } },
      farRanges: 0.9,
    });
    sea.hidden = true;
    RIM_SPIRES.skip = 1;
    STORM_BEACONS.on = true;
    RIM_ROPE.on = false;
    // (iteration 3: in clear spells the valley sat in Whiteout's fair-weather haze and fog banks — "white
    // haze" again) the clear windows open the view further; storms are as thick as ever
    Object.assign(STORM_FOG as unknown as Record<string, number>, { clear: 0.42, bank: 1.5 });
    // (iteration 2: a pale floor 900 m out merged with the fog — "white haze"; darker, so it reads through it)
    Object.assign(look.valleyShade, { tint: [0.3, 0.35, 0.43], amount: 0.82, below: [140, 620], dist: [260, 1300] });
    Object.assign(look.scouredFlank, { rock: [0.12, 0.12, 0.135], streak: 0.25, gully: [0.028, 0.022], strata: 0.4 });
  } else {
    Object.assign(ridge, crest, { depth: 700, flank: 300, spurs: { every: 300, len: 260, width: 70 }, opposite: { at: 450, height: 900, width: 400 }, farRanges: 0.35 });
    sea.hidden = true;
    RIM_SPIRES.skip = 1;
    Object.assign(look.valleyShade, { tint: [0.3, 0.36, 0.44], amount: 0.85, below: [120, 600], dist: [250, 1100] });
    Object.assign(look.scouredFlank, { rock: [0.09, 0.095, 0.11], streak: 0.3 });
  }
}

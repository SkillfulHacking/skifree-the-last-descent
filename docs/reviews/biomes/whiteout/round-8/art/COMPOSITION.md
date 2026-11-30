# Round 8, owner item 2: a new composition for the Whiteout ridge

**Status: two prototypes for comparison. Neither is adopted.** They run only in the debug harness, with `?debug&layout=trough` or `?debug&layout=gorge`. Production is bit-identical (`tests/unit/ridge_layouts.test.ts`).

## 1. Why the production ridge reads as a trough: measured, not guessed

`tests/sim/sightlines.measure.test.ts` casts the standard gameplay camera's rays against the terrain heightfield and classifies every pixel. The setup:
- the camera is FollowCamera's ideal pose at 20 m/s on the racing line, 64° vertical field of view, 16:9;
- it sees terrain only: no fog, cloud deck or scenery;
- there are three fixed positions on the Classic Sprint, the places where the rim comes nearest the line.

`tests/sim/crossSection.measure.test.ts` draws the terrain square to the course (`cross_sections.svg` / `.png`).

| Share of the frame (mean of the three places) | Production | trough | gorge |
|---|---|---|---|
| beyond the rim: rim zone, face, valley (R + F + V) | **1.4 %** | **9.6 %** | **10.5 %** |
| of which a steep face (> 40°) | 0.2 % | 4.6 % | 4.5 % |
| ground above the eye within 400 m on the crest side (the "wall") | **8.6 %** | **0 %** | **0 %** |
| sky | 28 % | 28 % | 29 % |
| the piste | 48 % | 41 % | 41 % |

**Finding 1: the near bank hides the drop.** In production the snow beside the line rises toward both piste edges, a trough profile: `0.0016·d²` from the piste's centre. The rim is 3 m *above* the snow under the skier, and the line runs 30–60 m from the drop-side edge.

- From an eye 2.9 m above the snow, the steepest sight line that clears the ground up to the rim points **2.9° above the horizon**. Nothing below the rim's height can be in view: not the face, and not the valley floor 500 m down.
- What shows past the rim is the far ranges, the sky and, in the game, the cloud deck. That is why every blind read said "the drop is implied" and "the valley is fog".

**Finding 2: these do not fix it.** Each of these adds less than 1 % of the frame:
- lowering the rim alone by 25 m or 40 m (`roll`);
- a sawtooth rim that turns the face toward the camera;
- a camera 2 m higher and 2 m further back.

The near piste edge, not the rim, is what limits the view (sweeps in `round-8/art/sweeps.txt`).

**Finding 3: the far-side crest makes the trough.** The crest side's ground above the eye within 400 m fills 2–17 % of the frame. Together with the rising bank on the drop side, the corridor reads as a valley floor between two walls.

## 2. The architectural constraint and the minimum extension

The terrain is one heightfield, built from a cross-section of the distance from the piste's centre, so the piste itself was always a trough. No composition beyond the rim could change what the camera sees past the piste's own edge.

**The minimum extension is a crowned corridor (`ridge.crown`).** The racing line's plan is unchanged and the piste keeps its width, but the snow falls away from the piste's centre on both sides instead of rising. Two further knobs complete it:
- `ridge.roll`: a convex roll from the eased piste edge (W-078's 8 m ease is kept) to a cornice 24 m beyond the edge;
- the rim sits about 35 m below the snow under the skier.

The steepest clear sight line then points **17.9° below the horizon**, and the valley's far side enters the frame. A heightfield cannot overhang, so the cornice lip remains the existing separate mesh (`views/cornice`). Faces up to about 75° are representable: the corridor chunks resolve them at 1–16 m within ±512 m, and the far wall beyond is on 64 m far-field tiles.

**Not yet solved: the racing line's height changes.** Where the line runs off the piste's centre, its height changes by up to a few metres. Each layout must therefore be measured for balance, W-056 fairness and W-078 edge safety before any adoption (§4).

**Other new terrain knobs** (all optional; absent = bit-identical):
- `teeth`: a sawtooth rim;
- `opposite`: a glacial opposite wall;
- `spurs`: buttresses.

## 3. The two prototypes (materially different layouts, not shader values)

| | trough | gorge |
|---|---|---|
| Corridor | crowned on both sides; roll 25 m down to a cornice 24 m out | same |
| Face below the rim | near-vertical (~75°), 560 m to the floor | 700 m, with rock buttresses every 300 m and couloirs between |
| Valley | broad and flat-floored (a glacier, pale ice) | narrow and V-shaped (dark) |
| Far side | the opposite wall rises 760 m, face-on, starting 700 m beyond the rim; layered ranges behind | the far side rises 900 m only 450 m beyond the rim |
| Crest side | a 10 m parapet; the ground falls away within 60 m (sky on both sides) | same |
| Cloud deck | hidden (the valley must not read as Fjord's sea or as fog) | hidden |

Captures for each, at the same places and weather times (`round-8/art/<layout>/`, manifest with the served build):
- three gameplay views in clear weather;
- one in a storm;
- the closest approach (the skier 6 m inside the rim);
- a terrain view from out over the drop, looking back at the face and the skier.

## 4. Safety and fairness of the prototypes (measured)

| | Production | trough | gorge | W-078 limit |
|---|---|---|---|---|
| Edge probe: crashes of 486 strays | 5 (1.0 %) | 12 (2.5 %) | 14 (2.9 %) | ≤ 11 % |
| Rim-guard returns | 2 | 1 | 4 | — |
| Airborne near the edge (s) | 1.2 | 4.7 | 4.7 | < 4.9 |
| Slope break at the edge (median / max) | 0.011 / 0.096 | 0.010 / 0.109 | 0.010 / 0.109 | < 0.03 / < 0.15 |

The prototypes stay within the W-078 limits. However, the airborne time near the edge is close to its limit, and edge crashes are 2.5–3 times production's.

Balance with the crowned corridor (the racing line's height changes slightly) and the W-056 placement rules are **not yet measured**. That has to happen before integration (section 6).

## 5. Blind evaluation

See `BLIND_R8.md`. Fresh reviewers were not told what the scene is meant to show.

## 6. Before either layout could be adopted

1. A blind evaluation preferring it clearly over production. It must not read as a trough, a fog field or a backdrop.
2. Balance on Classic and held-out courses (Sprint and Standard; Normal and Hard; every technique), with the crowned line.
3. W-056: the course-matrix placement rules pass.
4. W-078: the edge-probe unit test passes, and the airborne time near the edge has margin.
5. The storm cave on the lowered crest side looks right. The caves are cut into the crest side, which these layouts lower.
6. A performance comparison (`round-8/perf/`).

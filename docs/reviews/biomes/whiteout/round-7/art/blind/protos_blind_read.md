# Round 7: blind read of the ridge prototypes

## Method
- **Reader:** one fresh model reader with no context, not a human player. It saw only the 26 frames in `/tmp/blind7`.
- **Versions:** four, labelled P, Q, R and S (the key is in `protos_key.txt`). Each was captured at three fixed positions (z 1740, 2660 and 770), in clear and storm, from the gameplay camera.
- **Build:** the dist on `13fdb86` plus the prototype code (`2278a5d`). This is *before* the rope, edge HUD and edge sound were added, so the storm frames show the round-6 boundary.
- **References:** one Alpine frame and one Fjord frame.

## Key
- **P** is D: bays and headlands.
- **Q** is E: camera composition.
- **R** is F: a low crest and rock needles.
- **S** is the current production build (round-6 C).

## Result

| Version | Ridge | Drop side (sure) | Corridor | Deep valley | Spires | Storm edge | Distinct |
|---|---|---|---|---|---|---|---|
| S (production) | 5 | left (6) | 6 | 5 | crags / slabs | 3 | 7 |
| P (D, bays) | 3 | left (4) | 6 | 3 | none | 2 | 6 |
| R (F, needles) | 3 | left (4) | 6 | 3 | **yes**, small, "pasted on" | 2 | 5 |
| Q (E, camera) | 2 | unclear (2) | 4 | 3 | none | 2 | 5 |

**Ranking:** S > P > R > Q.

**None of the three new prototypes improved on production.**
- **Q (camera composition):** the framing put the camera on the cross-slope, which reads as a roll and a trough. The reader called it disorienting.
- **P (bays):** it produces a cliff lip in one frame. Without the cloud deck, the valley became a flat pale haze, and that lost depth.
- **R (needles):** the needles are recognised as spires, the first time a reader has done so, but as small, isolated and pasted on.
- **All versions:**
  - In storm the edge rates 2–3. Only the poles and the caption carry it.
  - The haze below the drop is too bright and flat to read as depth.

## Decision
No production direction is chosen. Production stays on round-6 C. **The ridge redesign remains a release blocker** (owner priority 2).

What this read teaches the next attempt:
- **Depth needs a darker, structured mid-ground below the rim** (a cloud deck or valley floor in shadow). Removing the cloud deck made the drop worse.
- **Needles read as spires**, so they are worth keeping, but they need to be larger, clustered against the sky, and rooted in visible rock below the rim.
- **Camera re-framing must not use lateral boom offsets** on cross-slopes.
- **The storm boundary must not depend on the scenery.** It is now carried by the rim rope, the HUD edge marker, the updraft sound and rumble (commit `807d2a5`), which this capture predates. See the candidate storm capture.

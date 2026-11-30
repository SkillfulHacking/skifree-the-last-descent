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

## Second read: G against production (same method, a new fresh reader; key in `protos2_key.txt`)

**The two versions:**
- **G:** production C with large needle clusters.
- **M:** production, built with the round-7 rope, edge HUD and caption placement.

| | Ridge | Drop (sure) | Corridor | Deep valley | Spires | Storm edge | Distinct |
|---|---|---|---|---|---|---|---|
| M (production) | 5 | left (7) | 6 | 4 | crags, "part of the mountain" | 3 | 6 |
| G (needles) | 4 | left (6) | 6 | 3 | **spires**, but "pasted on, floating in fog", with hidden bases | 3 | 7 |

**Verdict:** production, narrowly.
- **The right-hand crest wall.** Both versions "look like a side-hill traverse" because of the big wall on the right.
- **The dark band.** It still reads as a fog bank or flat water.
- **The storm frames.** These show the same edge rating as before. The rim is about 40 m from the line at these positions, so the new rope (a 1-pixel line at that range) and the edge HUD (which starts at 22 m in a full storm) are not in view or not triggered. Both cues act only when the player is near the edge.
- **Stray item.** The "AIR 0.7s" label shown while the skier is on the snow comes from the capture tool's scripted frames.

**Conclusion for round 8:**
- The silhouette problem is the **crest wall on the safe side**, plus the **cloud band** below the rim.
- Needles are now recognised as spires, but they need bases rooted in visible rock.
- A crest lower than the eye, rather than a wall, needs a prototype that keeps the cloud deck but moves it down and gives it form. F lowered the crest but removed the deck and lost the depth.

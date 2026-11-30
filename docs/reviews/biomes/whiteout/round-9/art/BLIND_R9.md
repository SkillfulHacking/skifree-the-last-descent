# Round 9: blind reads of the gorge revision (gorge2)

**Method.** The same six views were captured for each layout: three gameplay views in clear weather, the closest approach, a terrain view from out over the drop, and a gameplay view in a storm. The files were renamed `shot_1` … `shot_6` (key: `key_a.txt` is gorge2 at iteration 4, `key_b.txt` is round 8's gorge).

Three fresh model evaluators took part:
- two evaluators read set A (gorge2);
- one read set B (round-8 gorge) under the same prompt, as a comparison.

None was told what the place was meant to be, nor that it had a cliff, a ridge or a valley, nor any expected score. They are model reviewers, not human playtesters.

## Did they find the exposed ridge, the cliff edge and the valley unprompted?

| Evaluator | Ridge or shoulder | Cliff edge | Valley below | Score /10 |
|---|---|---|---|---|
| gorge2 #1 | yes ("broad, gently rounded ridge or shoulder") | yes: shot 2 "a cornice lip or cliff band"; shot 4 "most clearly dangerous spot" | yes ("a deep valley filled with cloud and layered hazy ridges") | 5 |
| gorge2 #2 | yes ("a broad, high shoulder or plateau") | yes: shot 2 "a cliff or cornice drop just off the slope" | yes ("a deep valley filled with cloud and more ranges") | 4 |
| round-8 gorge | yes ("a plateau run along the rim of huge cliffs") | yes | partly ("a grey void with no visible bottom") | 5 |

**The owner's minimum is met:** both gorge2 evaluators named the cliff edge and the valley below without being told.

**The score did not improve:**
- gorge2 scored 4 and 5, against 5 for round 8's gorge under the same prompt.
- Round 8's different prompt gave the gorge 6.5, so the two rounds' numbers are not directly comparable.

**gorge2 is not approved.**

## What both gorge2 evaluators raised

1. **The terrain view (shot 5) reads as the camera clipping into the terrain.** It is a free camera out over the drop, used as evidence, not a game view. For future blind sets, either drop it or frame it so it reads as a view from the valley.
2. **The cliff faces read as smooth, extruded grey slabs**, and look translucent at the closest approach. The strata help in the terrain view only. In gameplay views the face is far-LOD terrain with large triangles, so it needs real rock geometry (scanned faces or buttress meshes), not more shader work.
3. **The distant ranges look procedural**: uniform sawtooth silhouettes with no rock or couloirs.
4. **The scale is unclear**: tiny trees and boulders scattered "like confetti".
5. **Orange glows near the rim are unexplained.** These are the new storm beacons. In clear weather they read as unidentified objects, so they need a recognisable shape (a mast with a lamp housing, larger) or should only be lit in storms.
6. **Ruler-straight ski tracks** while turning (one evaluator).

**What improved, by their own descriptions:**
- the valley now opens onto "layered hazy ridges" rather than a white void;
- the closest approach reads as "a steep exposed traverse above a cliff edge, with a cloud-filled valley far below".

## Next step for the composition

The remaining failures are geometry, not parameters: the rock faces, the far ranges, and the scale cues. Further parameter iterations are unlikely to move the score.

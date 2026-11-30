# Round 8: fresh blind reads of the ridge compositions

Two fresh, independent model reviewers read the same captures under different labels.
- Neither was told what the scene is meant to depict, or that a cliff or valley was intended.
- The images were taken from the same places and weather times for every layout.
- These are model reviews, not human playtests.

Their reports are filed unchanged in `blind/`. The label keys (`blind/*_key.json`) were written before the reads and opened only afterwards.

| Layout | Reviewer 1 | Reviewer 2 | Verdicts |
|---|---|---|---|
| production | J: **4/10**, last, *reject*: "a fog field" | U: **4/10**, last, *reject*: "fog or open water, very close to the fjord reference" | rejected by both |
| trough | K: **5.5/10**, second: "borderline, leaning reject"; reads as "a channel between two walls" in 1 and 3 | S: **5/10**, second: "borderline: reads as a trough" | borderline / trough |
| gorge | L: **6.5/10**, first: "the only one whose drop has a visible far rim … reads as a real gorge" | T: **6.5/10**, first: "the drop is the most believable"; "the canyon floor is never visible … the gap is implied rather than seen" | passes as a gorge; far below 9 |

## What both reviewers found (independently)

**Better than production:**
- The cornice cliff in image 2 (both prototypes).
- The gorge's visible far rim at about the course's height, which turns the void into a gap rather than a wall.

**Still wrong:**
1. **The trough's broad valley.** Its opposite wall reads as the second wall of a channel. The far side has to be lower than the eye, or broken.
2. **The canyon floor is never seen.** The depth is implied by the far rim, not shown.
3. **The storm edge has no in-world cue.** In image 4 neither prototype marks the edge in the world, only the HUD pill and the caption. Production keeps its red rim beacons, which both reviewers credited. The prototypes must carry production's beacons and wands.
4. **Floating rocks** in front of the cliff face, and **vertically stretched cliff textures**. Scenery rocks are placed on the face, and the snow shader stretches on near-vertical triangles.
5. **The closest-approach frame (5) looks rolled about 45°.** The crowned crest's roll steepens toward the cornice, so a skier 6 m from the rim stands on a steep side slope. The camera does not roll; the ground does. It is a real readability (and safety) problem of the roll's shape.
6. **The rim rope** looks like a debug overlay (reviewer 1).

## Outcome

- **No layout is approved.** The best, gorge, scores 6.5/10 against a 9/10 gate.
- **Production, as built, is rejected by both reviewers.** That confirms the owner's call that the round-7 direction must be replaced.

**The next iteration of the gorge direction**, before another blind read:
- a lower, broken far side and a floor that comes into view;
- in-world storm beacons along the cornice;
- no scenery rocks on faces steeper than 50°;
- triplanar or slope-aware rock texturing on the faces;
- a gentler upper roll so the closest approach is not a steep side slope (it must also keep the edge probe's margin).

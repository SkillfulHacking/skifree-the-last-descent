# Whiteout Ridge, round 6: Reviewer A (Visual Art Direction & Environmental Uniqueness)

- **Role:** Reviewer A, art director. I own category 1 (visual art direction) and category 2 (environmental uniqueness: is Whiteout Ridge distinct from Alpine and Fjord?). My scores in other categories are low-confidence (lc).
- **Nature:** a model reviewer judging still SwiftShader renders and source code. I am not a human playtester. I saw no motion and no GPU output, and I heard no audio. Studying a still for as long as I like is far easier than glancing at the scene at 60–80 km/h, so "not readable in a still" counts as a strong negative.
- **Build:** the frozen candidate is `adc28b1`. All the renders I judged come from `610de8e` (srcHash `6a45bf81fc0c7a6a`, `matchesWorkingTree: true` in every candidate manifest). `git diff 610de8e adc28b1 --stat -- src` touches only `CourseConfig.ts` (one menu string) and `playtestLog.ts`. Neither affects rendering, so the renders stand for the candidate. The prototype captures are from `7c9f10e`; the A, B and C manifests show `matchesWorkingTree: false`, which is expected for the debug `?proto=` harness.
- **Order of work:**
  1. **Images first, before any claim.**
     - `candidate/evidence/whiteout/` shots 01–11, 16–19 and 27–29, at full resolution.
     - `whiteout_rcm/`: the same shots, as luminance diffs plus a full view of 29.
     - `art/candidate/C3` (all six).
     - `art/protos/{base,A,B,C}` as same-camera grids with C3 (`/tmp/a6/grid_*`).
     - `strip_high` contact sheets for Alpine, Fjord and Whiteout, and an `_06` side-by-side of the three.
  2. Then the blind reads: `art/blind/protos_blind_read.md` with its key, and `candidate_C3_blind_read.md` with its key.
  3. Then `CANDIDATE.md`, `OWNER_DECISIONS.md`, the brief, `DEFECTS.md` (W-056, W-064, W-065, W-093, W-100) and my round-5 report.
  4. Code: `snowMaterial.ts` (the flank block), `TerrainRenderer.ts` (`aRim`), `biomes/whiteout/protos.ts`, `views/ridgeRocks.ts` (`RIM_SPIRES`), `views/cloudSea.ts` and `tests/unit/w100_flank.test.ts`.
  5. Round 5 vs round 6 comparisons at identical cameras: manifest camera positions, pixel samples, and crop mean-absolute-difference.
- **What I did not do:** no browser, no sims. Nothing in the repo was modified except this file.

---

## Verdict

| # | Category | Score |
|---|---|---|
| 1 | **Visual art direction** | **6.5** |
| 2 | **Environmental uniqueness** | **7.0** |

Neither category reaches 9. The candidate fixes the round-5 wrong-wall shading (W-100) in code and in the frames. It removes the "light-shaft" plumes, and it adds a rim-spire row and storm rim lamps. Those are real gains. But on the owner's art tests the candidate passes only the route and W-100 tests, plus the line and W-056 checks. The drop passes weakly, and only in clear weather. The storm, cloud and spire tests fail. The developer's own blind read reaches the same conclusion, and CANDIDATE.md says so honestly.

### The owner's art tests, judged from the frames

| Test (brief, priority 2) | Verdict | Basis |
|---|---|---|
| **Drop side immediately recognisable?** | **Clear weather: weak pass. Storm: FAIL.** | **Clear:** the left is the open side, because the right wall is massive and dark. The spire row now sits on the left rim (`07` x 0–620, y 320–430; `C3/sprint_2_clear` x 190–500, y 185–260). But no lip line, flank face or fall is visible from the line in any gameplay frame (`01`, `02`, `03`, `06`, `07`, `27`), so the drop is still *inferred*. **Storm:** the only drop-side cue is a row of small red rim lamps (`29` (67,404), (254,404), (355,407), peak (206,118,101) against sky (186,200,212); `28` (433,328); `05` (152,372)). C3 blind read: edge 5–6/10 clear and 1–3/10 storm. The red lamps were read as "unexplained … could be a hazard light". |
| **Navigable route visible?** | **Pass in clear weather; marginal in storm.** | Orange gap paddles and wands carry it (`02` (580,410), (815,437); `07` (577,440), (800,442); `29` (497,415), (625,415)). The snowball marker beam in `18` reads well. In storm the drifts themselves are almost invisible ahead (`29` shows no mound silhouettes between the paddles), so the route is "follow the paddles", not "see the gap". Blind read: route 5–7/10 clear, 3–6/10 storm. |
| **Distinct from Alpine?** | **Pass.** | `strip_high` `_06` side-by-side: Alpine is a sunny V-valley walled with dense pines on both sides. Whiteout is one-sided, slate and overcast, nearly treeless, with orange paddles, a spire-lined open left and a dark rock wall on the right. Nobody would confuse the two. |
| **Distinct from Fjord?** | **Partly.** | Fjord `_06` also frames the run as a slope on one side with a flat plane on the horizon (real water with islands). Whiteout's deck is a flat dark plane on the same side of the frame, and both blind reads call it "dark water" or "frozen sea". The one thing meant to be uniquely Whiteout, the sea of cloud, is read as Fjord's motif. |
| **Storm readable?** | **The weather: yes. The place: no.** | The storm itself is very readable: the HUD tag, captions, the whitened scene and the lamp glows (blind: "weather very readable"). But in storm the ridge identity disappears. `04`, `05`, `16`, `19`, `28`, `29` and the three storm prototype grids are interchangeable: a pale hill on the right and a flat white plain on the left. Blind distinctiveness in storm is 2/10. Storm is the location's signature weather, so this is where its identity has to survive. |
| **Clouds read as clouds, not water?** | **FAIL.** | `01` x 0–650, y 250–380; `02` x 170–700, y 200–330; `07` x 0–580, y 270–400; `27` x 0–560, y 265–330; `09` the whole band; `11` x 0–540, y 150–320. In each the deck is a hard-edged horizontal band of dark grey smears, darkest at its lower edge (`27` p5 luminance 101) with a lit top. It reads as smoke, a motion-blurred streak or a dark lake (C3 blind: "smoke, motion blur or dark water"). The round-5 ripple-water look has been replaced by a smoke or oil-slick look. The deck region changed a lot (crop mean |Δ| 31–34/255 vs round 5), but it still does not read as cloud. In `09` the deck shows a smooth curved disc edge (x 0–260, y 230–330). |
| **Spires identifiable as major formations?** | **FAIL.** | They are now visible, which is an improvement. But they read as crags, fins or slabs, not towers. They are scanned boulders stretched up to 2.2× (`ridgeRocks.ts:176–184`), so they stay wide wedges (`07` x 140–250 and 300–480, y 315–430), and in `09` they are blunt standing stones. `RIM_SPIRES = { every: 45, rise: [10,20] }` (`ridgeRocks.ts:33`) gives a near-regular row of similar slabs: `11` x 190–580, y 300–470 looks like a fence of tombstones. They also carry a dotted dither fringe on their edges (`07` x 140–250, y 320–430; `08` x 160–230, y 310–600). Blind read: "crags/outcrops, not towers … too low and wide". |
| **Flank shading on the correct side (W-100)?** | **Pass (code and frames).** | `snowMaterial.ts:400–415`: `flank = smoothstep(slope) * smoothstep(past, vRim)`, with no camera term. `vRim` comes from the per-vertex `aRim` (`TerrainRenderer.ts:498, 580`). `w100_flank.test.ts` checks the crest side and the line. In the frames the drop flank is scoured only in off-line `08` (x 330–700, y 380–768), as intended. See A6-4 for the remaining hierarchy problem on the right wall, which is not caused by the flank shading. |
| **Racing line and W-056 preserved?** | **Pass.** | Every gameplay shot shared by round 5 and round 6 has an identical camera position (max |Δ| 0 for 23 shots; only the victory beats 20 and 21 moved, by design). The frozen-tree balance is row-identical to validation (CANDIDATE.md). The prototype knobs leave `ridge.rim` and the line alone (`protos.ts` header and body). |

---

## Findings

### A6-1. MAJOR (W-065, open): the drop is inferred in clear weather and invisible in storm
- **Evidence:**
  - From the line, no lip edge or flank face is visible in any clear gameplay frame (`01`, `02`, `03`, `06`, `07`, `27`, all three C3 clear). The snow simply meets haze.
  - In storm, the only cue is the red rim lamps: 10–20 px glows that read as generic "hazard lights", not as an edge.
  - C3 blind read: 5–6/10 clear, 1–3/10 storm.
  - Prototype blind read: the best clear frame was 8/10 (prototype C, spot 2), and every variant scored 2–3/10 in storm.
- **Root cause (my reading):**
  - The round-3 diagnosis still holds: the sight line over the rim falls 1–3°, so from the line the flank can never be seen.
  - All three prototypes are parameter changes to the same scene (`protos.ts`: depth, crest, sea hidden or dropped, spire spacing). None of them changes the geometry the camera sees.
  - So none of them is the "materially different approach" the owner asked for. The same-camera grids are nearly indistinguishable (`/tmp/a6/grid_classic_sprint_{0,1,2}_{clear,storm}.png`), and the blind reader opened with "All four variants share the same base".
- **What would fix it:** something that puts the edge *above* the sight line, with a silhouette the eye reads as a lip.
  - Option 1: a continuous corniced lip or a raised windlip with a hard dark underside, at the line's closest approach.
  - Option 2: framing beats where the course itself swings to the lip, without changing W-056 rows.
  - In storm, an edge tell that is shaped like an edge, not a dot. For example, a continuous line of rim wands with a rope or cornice line between them, or a darker storm-lit band along the lip, with local contrast Δluma ≥ 50 and a hue distinct from the course lamps.
- **Verify:**
  - Clear and storm frames at the closest rim approach on Sprint and Standard, at 1366×768 and 1920×1080.
  - A fresh blind reader names the drop side at ≥ 8/10 in every clear frame and ≥ 6/10 in at least 3 of 4 storm frames, *and* says "edge", "cliff" or "drop", not "lights".

### A6-2. MAJOR (W-093 / A5-4, open): the cloud deck reads as smoke or dark water, which also blurs the Fjord distinction
- **Evidence:**
  - Frames as in the table above. The deck is a horizontal band of dark grey smears with hard top and bottom edges, darkest at its base.
  - It sits on the same side of the frame and at the same height as Fjord's sea (`strip_high/fjord_06` vs `whiteout_06`).
  - C3 blind: "smoke, motion blur or dark water"; the trough "could read as water".
  - Prototype blind (W, X, Z): "frozen sea", "sheet of ice".
- **Player impact:** the signature "above the clouds" vista reads as a dark lake or a rendering smear. It is the weakest element in every clear frame, and it pulls Whiteout toward Fjord's identity.
- **What would fix it:** clouds are brightest where they face the sun and soft-edged, and are seen as *masses*, not as a ribbon.
  - Give the deck large lit billow tops (brighter than the haze), soft self-shadowed undersides and visible gaps showing a darker floor far below.
  - Remove the dark lower edge, which reads as a shoreline.
  - Use no horizontally stretched noise (the smear streaks look like anisotropic sampling or low-frequency noise stretched along x).
- **Verify:**
  - At identical cameras, the deck's mean luminance is ≥ the haze above it in clear frames, with no hard horizontal edge.
  - A blind reader's first word is "cloud(s)" in every clear frame, and "water", "lake", "smoke" and "sea" appear in none.

### A6-3. MAJOR (W-093, partly improved): the spires read as a fence of slabs, not as major formations
- **Evidence:**
  - `07` x 0–620, y 320–430; `11` x 190–580, y 300–470; `09` near field; `27` x 250–390, y 245–355 (a single slab).
  - Code: scanned boulders (`RIDGE_ROCK_IDS`) stretched ≤ 2.2× vertically, placed every 45 m ± 25 m, with tops 10–30 m above the rim (`ridgeRocks.ts:33, 163–184`).
  - Blind read: "crags … too low and wide to be towers"; in the prototype read, "they repeat in size and shape … risk reading as copied props".
- **What would fix it:**
  - A few (3–6 per course) authored or procedurally built tall spires: aspect ≥ 3:1, a tapering summit, 40–80 m above the rim, clustered rather than evenly spaced.
  - Small rim rocks fill the gaps.
  - The rime fringe needs to be coherent, with no dither stipple at the silhouette.
- **Verify:**
  - In the gameplay frames at least one spire is ≥ 150 px tall at 1366×768, and silhouette aspect is measured.
  - A blind reader uses "spire", "tower", "pinnacle" or "needle" unprompted.

### A6-4. minor (new hierarchy issue; not W-100): the darkest, most contrasty mass in every clear frame is the uphill wall
- **Evidence:**
  - Prototype C's raised crest (`ridge.crest = 160`, now the default) makes the right wall bigger. Its steep-slope rock and cloud shadows render it dark navy with a blotchy camouflage pattern:
    - `06` (1100,300) is (36,45,58) vs round 5's (64,75,92);
    - `27` (1100,200) is (86,102,123) vs round 5's sky (189,201,219);
    - `10_crest` shows the whole wall in blotches.
  - The flank mask is correct (A6 table, W-100). This darkness is the ordinary steep-rock rule plus cloud shadows on a taller wall.
  - As a result, the eye goes right, to the safe side, while the drop side is pale and hazy.
- **What would fix it:**
  - Keep the crest wall mid-value and aerially fade it toward the horizon.
  - Give the darkest values and hardest edges to the rim and its spires on the drop side.
  - Break the camouflage blotches into fall-line structure.
- **Verify:** in the clear gameplay frames, the luminance p5 of the drop-side rim band is below the right wall's p5, and the blotch pattern is gone from `10`.

### A6-5. minor (A5-3, persisting): the bright white sheet at the vanishing point is unchanged
- **Evidence:**
  - Crop mean |Δ| vs round 5 at identical cameras: `01` (450–800, 200–420) 7.3/255; `07` (560–760, 230–420) 4.9; `27` (560–760, 230–380) 5.7.
  - It is still the brightest mass at the centre of `01`, `03`, `07` and `27`, with a dark diagonal channel (`07` x 600–700, y 260–400).
  - The source has still not been isolated, and CANDIDATE.md does not mention it.
- **What would fix it:** isolate it by toggling layers, record the cause, and fix it.
- **Verify:** no blind reader describes a wall, card or cliff at the vanishing point.

### A6-6. minor (A5-8, A5-9, persisting): the sawtooth range card and the kerb cornice
- **Evidence:**
  - `01`, `02`, `03` and `07` top right (x 850–1366, y 40–200): the pale sawtooth card.
  - `08` x 650–1366, y 430–540: a stepped slab cornice with flat vertical faces.
  - C3 blind, frame 6: "the serrated top of the wall … looks cut-out".
- **What would fix it:** as in round 5.

### A6-7. minor (process): the prototypes were not "materially different", so the selection did not test the composition
- **Evidence:**
  - `protos.ts` lines 31–45 change 2–6 numbers each.
  - Prototype A hides the deck, but the valley still cannot be seen from the line, so its left becomes haze (blind Y: "the haze erases the edge").
  - The owner asked for three materially different approaches, to stop iterating on the same shaders. The blind read therefore chose between near-identical frames.
- **What would fix it:**
  - For round 7, at least one prototype that changes what the camera can physically see at the closest approach: lip geometry above the sight line, or a near-side lowered bank on the drop side within W-078's smoothness limits.
  - Blind-read the prototypes at the closest approach in storm.
- **Verify:** same-camera grids in which the variants differ visibly at a thumbnail.

### A6-8. POSITIVE (verified)
- **W-100 fixed** in code and frames (A5-2 closed).
- **Spindrift light-shafts removed** (A5-5 closed). No vertical streaks remain on the left rim in `01`, `02`, `07` or `27`.
- **A first storm rim cue exists.** The red rim lamps are visible in `04`, `05`, `18`, `28` and `29`, and with Reduce Flashes in `whiteout_rcm/29`. This is better than round 5's zero cues, even though the cue does not read as an edge.
- **The spires are now on screen** along the rim in most clear gameplay frames. In round 5 they were invisible from the line.
- **The line and the gameplay cameras are bit-identical to round 5**, so W-056 is not touched by the art work.
- **CANDIDATE.md honestly reports** that the storm, cloud and spire tests fail. I agree with it on every point.

---

## Verified fixed since round 5

| Round-5 item | Status |
|---|---|
| A5-2 / W-100: flank shading on the uphill wall | **VERIFIED FIXED** (code, test, frames). See A6-4 for the separate value-hierarchy issue. |
| A5-5: plumes read as light shafts | **VERIFIED FIXED** (removed). |
| A5-6: blunted tors | **Partly.** The rim formations are bigger now, but they still read as slabs, and the dither fringe remains (A6-3). |
| A5-4: the deck reads as water | **Not fixed.** It now reads as smoke or dark water (A6-2). |
| A5-1 / W-065: the drop | **Not fixed.** There is a first storm cue, but no edge (A6-1). |
| A5-3: the vanishing-point sheet | **Not fixed** (A6-5). |
| A5-8 / A5-9: the card and the cornice | **Not fixed** (A6-6). |
| A5-11: documentation | `05_storm`'s note no longer claims wands. The manifests now carry factual `observed` lines. **Fixed.** |

## What is needed for 9

**Category 1 (art direction):**
- A6-1: the drop is recognised from the line, in clear weather and in storm.
- A6-2: the deck reads as cloud.
- A6-3: real spires.
- A6-4: the value hierarchy puts the drop side first.
- A6-5 and A6-6 cleaned up.
- All of it verified with fresh blind reads at the closest rim approach, at 1366 and 1920, in clear and storm.

**Category 2 (uniqueness):**
- A6-2, so the vista stops borrowing Fjord's water motif.
- A6-3, so Whiteout has a silhouette no other location has.
- A6-1 in storm, so the location remains itself in its signature weather.
- Blind distinctiveness ≥ 8/10 in clear weather and ≥ 6/10 in storm.

## Low-confidence scores, other categories

| # | Category | lc score | Note |
|---|---|---|---|
| 3 | Skiing and hazard mechanics | 6 | Art side only: drifts are barely visible ahead in storm (`29`); the paddles carry the route. Defer to B. |
| 4 | Difficulty and fairness | — | Not examined. |
| 5 | Cinematics | — | Victory beats were not examined in depth this round. Defer to C. |
| 6 | Performance | — | Not examined (SwiftShader; GPU time unmeasured). |
| 7 | Accessibility | 6.5 | Reduce Flashes keeps the rim lamps steady (`whiteout_rcm/29`). The storm edge still relies on captions. |
| 8 | Overall experience | 6 | The chase and the weather read strongly. The ridge fantasy is still carried by HUD and captions more than by the view. No human playtest has been run. |

## Limits
- I judged stills only: no motion (deck animation, lamp behaviour, wall parallax), no GPU output (SwiftShader tone mapping and haze may differ), and no audio.
- The source of the vanishing-point sheet was not isolated by render (no browser, per the round rules).

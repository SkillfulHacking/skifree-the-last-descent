# Review D (technical: performance, stability, code health, CI): round 7, focused

Branch `pass5-whiteout`, `adc28b1..cfac2cd` (25 commits). A model review, not a human playtest. I wrote nothing in the repository.

**Score: 8 / 10** for technical quality, performance and stability. The code is sound, CI is green and the shader-link diagnosis is real progress (7 → 4 links). But none of the four W-105 targets is met. The remaining links have a cause that can be found from the recorded keys and has not been fixed. And the round-7 frame-time data is unusable as gate evidence: the median step is about 8× round 6, nothing explains it, and the files do not say so.

## What I verified myself, and what I only read

**Verified myself:**
- Read the diffs of `warmupLights.ts`, `App.ts`, `scenery.ts`, `stormCave.ts`, `prod_frames.mjs`, `whiteout_evidence.mjs`, `handoff_strip.mjs`, `GameSession.ts`, `Hud.ts`, `YetiAI.ts`, `Snowballs.ts` and `playtestLog.ts`.
- Read three r0.187's `WebGLRenderer.compile` and `getProgramCacheKey`, and decoded the light-count fields in every recorded link key.
- Recomputed statistics from the raw `step` arrays in all five round-7 JSONs and the two round-6 Whiteout-high JSONs.
- Ran 7 unit files: `brow_scan_steps`, `warmup_lights`, `w106_evidence_subjects`, `edge_warning`, `caption_place`, `playtest_log`, `cornice_roots`. 31/31 pass.
- Checked GitHub check runs for `cfac2cd`, and the PR #9 Sonar and Gitar comments.
- Waited for the Low inset comparison to finish and analysed both files.

**Read only:** `DEFECTS.md` round-7 statuses, commit messages, round-6 REVIEW_D and the work order. I ran no browser runs.

## Findings

### D7-1 (major; W-105 target 1 unmet). 4 gross links after the fix. Two of them have an identifiable cause that the fix does not cover: the Yeti's rim light

**The diagnosis is correct and the fix works as far as it goes.** Three's program key includes the visible light counts, and `compile()` collects lights with `traverseVisible` (WebGLRenderer.js:1412).

**Data, decoded from the `programLinks[].key` light fields** (numDirLights 1 / numPointLights / numSpotLights):

| Run | Build | Links after start |
|---|---|---|
| `diag_whiteout_high_cine.json` | 4f39de7 | 7 |
| `before_lights_whiteout_high_6km_cine.json` | 057c48f, after the lamp probe | 7. The lamp `points` program still links at 0.29 km, so **the probe alone did nothing**: it was compiled under the lodge-light count |
| `whiteout_high_6km_cine.json` | 9ca21ba | 4: physical 0.22 km (0 point lights), basic 0.29 km (0 point lights, fog on, so not the rope, which has `fog:false`), physical 0.98 km (**1 point light**), depth 1.42 km (**1 point light**) |
| `low_inset_*_2km.json` | cfac2cd | the same four, at 0.21, 0.27, 0.99 and 1.41 km |

**The cause of the two links with one point light** (inferred from the keys and the code; not confirmed with a debugger):
- `App.ts:242-245` parents the Yeti's cold rim `PointLight` to `yeti.root`, under the comment "always in the scene: no recompiles".
- `YetiModel.setVisible` toggles `root.visible`, so the rim light drops out of `traverseVisible` whenever the Yeti is hidden.
- That gives three light states in play:
  - lodge lamps + rim (the load compile);
  - none (the new compile; `warmupWithoutLocalLights` also hides the rim);
  - **rim only**: the Yeti on an open slope. Nothing warms this one. It is the 0.98 km / 1.42 km pair (a physical material and its shadow-depth program).

**Fix (either one):**
- (a) Add the rim light to the scene, not to `yeti.root`, and move it each frame. The comment's premise then holds, and the second warm-up's no-local-lights state is the open-slope state in every case.
- (b) Warm a third variant with only the rim visible.

Either should take the run to 2 links. The other two (physical and basic at 0 lights, 0.22 and 0.29 km) are materials absent from the scene at load. Name them: the tool has the key but not the material name or type. Add `material.type` or `name` from `renderer.properties`, or tag materials.

**Side effects of the extra compile.** I checked these. They are acceptable.
- Lights are restored in `finally` (`warmupLights.ts:11-15`), and the unit test covers a throw.
- After the second compile the next lit render finds both programs in the material's program map, so nothing re-links.
- **Cost:**
  - programs at km 0 go from 95 to 119: 24 extra links at load, of which the 6 km run used about 3;
  - the load-time cost is not measured. `buildWorld` logs "built in X ms" to the console but no JSON records it;
  - on a real GPU, 24 synchronous links could add a few hundred ms per world build, including every quality or course change from the menu.
- **Not covered:** `renderer.compile` does not compile shadow-depth programs (only `render` does), so the no-local-lights compile cannot warm depth variants. That is why the 1.42 km depth link would survive fix (b) unless a shadow render is also done in that state. Fix (a) avoids this.

**Labelling.** "7 → 4 (target ≤ 2)" and "PARTLY FIXED" in DEFECTS.md:138 are honest. But item 15 asked for **12 km**, and every run is 6 km, or 2 km on Low.

### D7-2 (major; W-105 target 2, and labelling). The round-7 frame data is about 8× round 6 at the median, and nothing says so

Medians recomputed from `step` (20 equal blocks per run):

| Run | Median step | Over 16 ms per 10k | Max |
|---|---|---|---|
| Round 6 candidate, Whiteout high | 0.9 ms; blocks 0.6–1.1 | 6.8 | 29.6 ms |
| Round 7 diag | 5.1 ms | 84 | 223 ms |
| Round 7 before_lights | 7.2 ms | 176 | 734 ms |
| Round 7 after the fix | 6.9 ms | 109 | 852 ms (also 695 and 580) |

- Most blocks sit at 6–8 ms, and some fall back to 1.2–1.5 ms. That on/off pattern fits CPU contention starting and stopping.
- The Low runs at cfac2cd show median 0.7 ms, which is round-6 level.
- So contention is the likeliest explanation. But no round-7 run shows it, and the per-frame code did change this round:
  - `placeCaption` now runs in every controlled phase (GameSession.ts:1416). It calls `getComputedStyle` and `getBoundingClientRect` (Hud.ts:228-231) after `setEdge` has written the DOM earlier in the same frame (GameSession.ts:384, Hud.ts:215), which forces a style and layout pass every frame. That is likely small, but nothing has measured it.
- **Labelling:** DEFECTS.md says only the cave slice was "measured on a contended 2-CPU machine". The JSONs have no note field, and there is no `round-7/perf/README.md`. Someone reading `whiteout_high_6km_cine.json` sees 193 frames over 16 ms and an 852 ms frame, with nothing to say these are not comparable.
- **Fix:**
  - an uncontended 12 km Whiteout-high run (with and without CINE) before any gate claim;
  - a `contended: true` and `note` field in the tool output;
  - a README for round-7/perf.

### D7-3 (minor; W-105 target 3). Brow scan sliced correctly, but its effect is not measured, the largest slice moved elsewhere, and the budget test is weak

- **The generator is correct.** It gives the identical result (the test compares against the one-piece scan, and I ran it). It yields every 6,000 triangles and every 12,000 vertices (stormCave.ts:314-351).
- **No before/after measurement.** All three W-105 JSONs postdate 72d0143. Their `caveSlice.dressing` reads 7.2, 24.4 and 9.0 ms for nearly the same code. That 3× spread only shows how noisy the machine was.
- **The largest slice is now the cave builder:** `caveSlice.cave` 55.3, 69.5 and 36.9 ms in round 7, against 11.7 and 12.6 ms in round 6. Contention again, most likely, but it is the number DEFECTS quotes as the slice max.
- **The budget test is weak** (`brow_scan_steps.test.ts:27`):
  - it asserts only `yields >= floor(tris/CHUNK)`, a lower bound on yield count, so a version that yielded several times in a row at the end would pass;
  - `IcosahedronGeometry` is non-indexed, so the indexed path that a merged cave rock would take is not exercised.
- **The rest of the dressing is still one slice:** the column rays plus the cornice geometry, stormCave.ts:450-470.
- **Code health:** `browTriangles` (stormCave.ts:271) is now production-dead. Only tests use it, and the generator duplicates it line for line. Make `browTriangles` drain the generator.

### D7-4 (minor; W-105 target 4). What the Low inset comparison can and cannot show

Both files exist: `low_inset_on_2km.json` and `low_inset_off_2km.json`, at cfac2cd, Q=low, 2 km, render every 60 steps, CINE off.

| | step median / p95 / >16 ms | `softwareRenderMs` median (n=100) |
|---|---|---|
| inset on | 0.7 / 8.6 / 6 | 2215 ms |
| inset off | 0.7 / 8.4 / 5 | 2129 ms (−4 %) |

**What it cannot show:**
- `step` times only the simulation. The inset is a render pass, so identical step numbers are expected and say nothing.
- `softwareRenderMs` is the time to the next `requestAnimationFrame` under SwiftShader at 640×360. The inset is visible only in chase frames with k > 0.02, and the median mixes those with every other frame.
- So the 4 % says nothing about GPU cost on a low-end device, which is what the Low preset is for.
- At most it bounds CPU-side traversal and submission plus software raster time, diluted.

**What it does show, incidentally:**
- `renderer.info` auto-resets on every `render()`, and nothing in `src` sets `autoReset = false`. The km-1 sample with the inset on is therefore the **inset pass alone**: 144 calls and 0.91 M triangles, against 479 calls and 1.67 M for the main pass with the inset off.
- On those (single-sample, different) frames, the inset adds about 30 % draw calls and about 55 % triangles. That contradicts App.ts:940's "the telephoto inset culls most of the scene, so it is cheap", at least for triangles.

**It also exposes a tool bug:** every `perKm.calls`/`triangles` and `maxCalls` taken during a chase reports the inset pass, not the frame. The round-6 and round-7 km-1 values of 145/144 calls are this artefact.

**Fix:**
- sum `info.render` across both passes (`autoReset = false` with a manual `reset()` per frame), and record inset-only render time on chase frames;
- or measure on real low-end hardware.

### D7-5 (minor; W-106). The evidence harness enforces declaration, but `scene` declares nothing measurable, and the test only reads source text

- `shot()` refuses a call with no subject (whiteout_evidence.mjs:59-62). Every direct call and every tabled row now carries one.
- **But** 13 shots use `{ scene: '…' }` (cornice, valley, crest, overview, cave mouth or brow 12/13/14, 25 and 26, strip, diagnostics), and the harness measures nothing for `scene`. It is a label.
- `16_storm_chase`'s note promises "the Yeti 18–34 m behind" but declares only `skier`. The gap is pre-asserted, but nothing checks that the Yeti is in the frame.
- `handoff_strip.mjs:44-53` now measures the skier and Yeti in view per frame and sets `exitCode = 1` on a chase frame without the skier. That is real and sound. The `p.z < 1` test is a reasonable in-front check for NDC.
- `w106_evidence_subjects.test.ts` is entirely regex over the tool sources. It cannot detect a harness that declares a subject and then fails to measure it. No fresh evidence run exists this round, so "FIXED" (DEFECTS.md:139) is a claim about the code, not about evidence.

### D7-6 (minor; D6-5 carried). Test strength is still mixed

**Behavioural tests (good):**
- `warmup_lights.test.ts`: visibility during the compile, restore, throw path;
- `caption_place.test.ts`: the drawn box at six viewport and scale pairs;
- `playtest_log.test.ts` (the Gitar regressions);
- `brow_scan_steps.test.ts` (identity).

**Source regex only:**
- `edge_warning.test.ts`: four of five cases slice `GameSession.ts` text between method names and match strings; the side-keeping fix is "tested" by matching `let side: -1 | 1 = this.edgeSide;`;
- `w106_evidence_subjects.test.ts`;
- `w105_warmup.test.ts`: unchanged. It does not mention the new lamp probe at all, and nothing tests that the probe or the second compile actually produce the programs used in play;
- parts of `playtest_log`, `storm_build_cue`, `dodge_model`, `w103_a11y` and `playtest_privacy_guard`.

**Suggestion:** a headless program-key test. Build a whiteout chunk material and a probe, and compare `renderer.programs.getProgramCacheKey` under each light state, with a mock-renderer parameters call. Or move the light-state assertion into the perf tool as a pass/fail.

### D7-7 (minor; code health)

- **Orphaned JSDoc in two places:**
  - GameSession.ts:14-19: the `EDGE_WARN` doc block now sits above `BUILD_PILL_S`, and `EDGE_WARN` itself (line 24) has none;
  - Hud.ts:205-214: `fitRun`'s round-6 doc block is stacked directly above `setEdge`'s, so IDE hovers show the wrong text for both.
- **`Hud.setEdge` writes every frame** (Hud.ts:215-221): `style.opacity`, two `classList.toggle` calls and `textContent`, even when nothing changed. Replacing `textContent` every frame creates a node and invalidates style. Write only on change. Together with `placeCaption`'s per-frame forced layout (D7-2), this is the HUD's per-frame DOM cost. It is small, but it runs every play frame.
- **`YetiAI` `routeLook`:** off by default (`routeLook: 0`, YetiAI.ts:71), and the guarded branch is inert at 0. Fine as an experiment. `routeSlope` is pure, and I found no unit test of it; it matters only if enabled.
- **`Snowballs.directKeep` 0.55 → 0.7:** a balance constant with its rationale in the comment, backed by `classic_hard_winnable` (I did not run it: a sim test).
- **`playtestLog`:** `assisted` is recorded on run start (debug harness) and on autopilot. The Gitar first-sample regression is fixed in `runStarted`, with a test. Sound.
- **`prod_frames` CINE loop:**
  - it watches programs every 15 frames; ids persist, so nothing is missed unless a program is released within 15 frames;
  - the 2,400-frame cap then `continue` re-enters the loop instead of failing. It should report a stuck cinematic as an error, not spin;
  - cinematic frames are correctly excluded from `step`.

### D7-8 (info; CI)

All four checks on `cfac2cd` (the pushed head) completed **success**:
- `test` ×2;
- Gitar: approved, 13/13 findings closed, comment updated 21:49Z;
- SonarCloud Quality Gate: passed, 0 new issues, 0 hotspots, 0.3 % duplication.

Sonar shows **0.0 % coverage on new code**, so coverage is not uploaded and the gate is not judging coverage. The intermediate commits 9ca21ba, 8a52fb9 and e898b98 have no check runs (pushed together), and c78d661 was green.

## What would raise this to 9
1. Rim light out of `yeti.root`, or a rim-only warm-up variant with a shadow render. Name the two remaining materials. Show ≤ 2 links in a **12 km** run with CINE.
2. An uncontended Whiteout-high frame run that explains the 0.9 → 7 ms median, or shows it was contention. Report frames over 16 ms per 10k. Add a `round-7/perf/README.md`, and put a contention note in the tool output.
3. `info.render` summed across the inset pass, and an inset-only render time on chase frames (or an owner-accepted Low budget).
4. A per-slice budget assertion (maximum triangles per resumption), plus an indexed-geometry case. Split the column-ray slice.
5. At least one behavioural program-key test in place of `w105_warmup`'s regexes.

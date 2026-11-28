# Review D: Performance and Stability (with security and code health), Whiteout Ridge, round 6

- **Role:** Reviewer D, technical lead. **Category owned:** 6, Performance and stability, including the security gate and code health.
- **Nature:** model reviewer, not a human playtester. I did not play in real time, and I cannot judge feel, audio or rumble. **GPU time is unmeasured:** the machine renders with SwiftShader, so `softwareRenderMs` is CPU-emulated rasterisation. It ranks scene cost between builds; it is not GPU time.
- **Build:** frozen candidate `adc28b1` (PR #9 head on GitHub is `adc28b13…`, draft, open). Perf ran on `e0066df`; evidence ran on `610de8e`. `git diff e0066df adc28b1 -- . ':!docs'` touches only `src/game/playtestLog.ts`, `tests/unit/playtest_log.test.ts` and `tools/lib/build_info.mjs`, so the perf data stand for the candidate.
- **What I read, in order:**
  1. `/tmp/r6rev_common.md`;
  2. `round-6/CANDIDATE.md`, then `/tmp/round6_brief.md`;
  3. my round-5 report;
  4. `round-6/candidate/perf/README.md` and all JSON and logs, recomputed from the raw `step` and `perKm` arrays (`/tmp/d6/stats.py`), plus `round-6/perf/whiteout_high_6km_446c7ab.json` and round 5's perf JSON for comparison;
  5. `DEFECTS.md` rows W-016, W-017, W-038, W-086, W-087, W-096, W-099, W-105 and W-106;
  6. `git diff 729e226 adc28b1 -- src tools tests vite.config.ts`, read in full for tools, warm-up, cave slicing, YetiAI, playtest log, App and Hud;
  7. the evidence manifests (`whiteout/`, `whiteout_rcm/`, `strip_high/`);
  8. the `e2e/` logs and `gate_summary.log`;
  9. GitHub check runs and the Gitar comment, REST only and read-only.
- **What I ran, all in `/tmp/r6rev` at `nice -n 19`:**
  - targeted Vitest: `playtest_log`, `no_shell_tools`, `w105_warmup`, `rescue_dispose` and `yeti_pursuit`, 18/18 passed;
  - `tests/sim/caveSlices.measure.test.ts` (REPS=3). The load average was 6–7 from the other job, so these timings are inflated and low-confidence.
  - No browser was started and no perf run was made.

## Verdict

**Category 6: 8.5 / 10. FAIL against the 9 gate.** Scores so far: R1 6, R2 7, R3 8, R4 7.5, R5 8.

**What moved it up (verified):**
- **The SonarCloud gate is green on the candidate, by real fixes.** Check run 141117765314 on `adc28b1`:
  - "Quality Gate passed": 0 new issues, 0 accepted issues, 0 security hotspots;
  - 0 annotations.
  - No `NOSONAR`, no properties file and no exclusions in the diff. The only non-docs, non-src/tools/tests change is the `vite.config.ts` build-info plugin.
  - The four `execSync('git …')` PATH lookups that I named in D5-1 are gone. `build_info.mjs` reads `.git` with `fs` and imports no `child_process`.
- **Gitar: Approved, 11 closed / 11 findings, check success.** Both late fixes are real:
  - the playtest log keeps an allow-list of settings, so `customSeed` is never recorded;
  - `ROOT` is built with `fileURLToPath`.
- **Endless memory is measured over 60 km** (round 5 had 12 km; W-016 asks for 40):
  - geometries 492–610, textures 28–33, chunks 264–272, 0 errors.
- **The cave builder's slice dropped from 24.7–31 ms to 11–12 ms** (Whiteout high 11.7, low 10.8).
- **The perf tool now counts gross links, names them and flags re-links.**
- **The gloom reset (D5-4) is in** (`GameSession.ts:1571`).
- **Stability is clean:**
  - unit 579/579 on `e0066df`, and CI `npm test` green on `adc28b1`;
  - browser 40/40 across 12 specs on `e0066df`, with `retries: 0`;
  - 0 page errors in six perf runs and two strict evidence runs.

**What keeps it below 9:**
1. **None of the W-105 targets is met, and two are worse than they look.**
   - Gross links are 7 against a target of ≤ 2.
   - Frames over 16 ms per frame on Whiteout high are worse than round 5: 6.8 per 10k frames against 4.7.
   - The largest Whiteout slice is now the untouched dressing slice, at 17.2 ms. It is over 16 ms on its own.
   - There is no absolute slice test, and the Low inset is not measured.
2. **The perf evidence has holes:**
   - the 6 km window ends before the point where round 5 saw the per-cave re-link;
   - caves are skipped, so cave and cinematic programs are never exercised;
   - the README's "before warm-up: 10 links, 1 re-link" cites a file that shows 7 and 0 and was recorded after the warm-up.
3. **Several green results come from tests that grep source text** rather than exercise behaviour: W-105 warm-up, the gloom reset, the playtest "off" switch and `build_info`.
4. **W-106 is partial:**
   - 22 of 32 shots still declare no subject;
   - the strip manifests have no checks and no `observed` line;
   - the Endless memory JSON has no build binding or preset.

## Findings

### D6-1 (minor, release-blocking for 9: W-105 target 1). Gross program links: 7 against ≤ 2, and the measurement window cannot see per-cave re-links

**Data** (`whiteout_high.json` `summary.programLinks`; `whiteout_low.json` is identical):

| km | three.js program key |
|---|---|
| 0.22 | physical,STANDARD |
| 0.29 | points (uv) |
| 0.29 | basic |
| 0.59 | points (uv) |
| 0.67 | custom ShaderMaterial (12,13) |
| 0.99 | physical,STANDARD |
| 1.42 | depth |

- **Other locations:** Alpine 3, Fjord 2.
- **Releases are happening.** Whiteout `perKm` programs are `94, 100, 101, 99, 99, 99, 99`. The drop of 2 at km 3 is 2 programs released when the first cave is disposed. That is the same pattern as round 5's −3 at km 3.
- **The window stops too early.**
  - In round 5 the matching +3 re-link came at km 7, at the second cave.
  - The Endless memory run shows the second cave resident only at km 6 (`caves: 2` at km 6, 12, 18, …).
  - So a 6 km run ends just as the second cave arrives. **"0 re-links" is therefore not shown for a full cave cycle.**
- **Caves are not rendered in the perf run.**
  - `prod_frames.mjs:79` calls `s.skipCave()` as soon as `phase === 'caveCinematic'`.
  - Programs that link only inside the cave cinematic, or in the cave interior, are never counted.
  - A real player watches the first cinematic, so the count is a lower bound for play.
- **The warm-up does not probe the trail lamps.**
  - The warm-up comment (`scenery.ts`, `warmup()`) says it probes "the trail lamps' and the rim lights' point sprites".
  - The only Points probe uses `this.rimLampMat`, which has no `vertexColors` and no `onBeforeCompile`.
  - The trail lamps use a per-chunk `PointsMaterial` with `vertexColors` and `onBeforeCompile` (`scenery.ts:200-201`), which gives a different program key.
  - The two `points (uv)` links at 0.29 and 0.59 km fit trail-lamp and plume variants. Because the names are cut to 48 characters, I cannot attribute them for certain.
- **README claim contradicted by its own data file.**
  - The README says the warm-up "brought it from 10 links and 1 re-link (pre-warm-up, same tool, `../../perf/whiteout_high_6km_446c7ab.json`) to 7 and 0".
  - That file's build is `446c7ab`, which comes after the warm-up commit `8855304`. It shows **7 links, 0 re-links**, and the same 7 keys as the candidate.
  - It was committed in `c8a3f84`, titled "Whiteout perf after warm-up (7 gross links, 0 relinks)".
  - The 10/1 figure has no data file. DEFECTS W-105 repeats it.

**Fix:**
- Probe a trail-lamp material (same `onBeforeCompile` and `vertexColors`), the plume `PointsMaterial`, the depth/shadow variant of the streamed rocks, and the second STANDARD variant.
- Log the full `cacheKey`, or `program.name`, not 48 characters.

**Verify:**
- Run a **12 km** Whiteout Endless `prod_frames`, so two cave cycles are covered, with gross links ≤ 2 and re-links 0.
- Run a separate pass with the first cave cinematic **not** skipped, with links counted.
- Correct the README and W-105, or commit the pre-warm-up file.

### D6-2 (minor, release-blocking for 9: W-105 target 2). Frames over 16 ms: not met, and Whiteout high is worse per frame than round 5

**Recomputed from the raw `step` arrays:**

| Run | Frames | > 12 ms | > 16 ms | per 10k frames | max (ms) | over-16 frames by decile |
|---|---|---|---|---|---|---|
| Whiteout high R6 (6 km) | 17,691 | 41 | 12 | **6.8** | 29.6 | 1 1 3 2 1 0 0 1 3 0 |
| Whiteout high R5 (12 km) | 35,813 | 58 | 17 | 4.7 | 30.0 | — |
| Whiteout low R6 | 17,691 | 13 | 2 | 1.1 | 24.6 | — |
| Whiteout low R5 | 35,813 | 36 | 9 | 2.5 | 32.2 | — |
| Fjord high / low R6 | 17,477 | 189 / 98 | 14 / 16 | 8.0 / 9.2 | 29.2 / 32.4 | — |
| Alpine high / low R6 | 16,699 | 11 / 3 | 2 / 1 | 1.2 / 0.6 | 22.0 / 21.4 | — |

- **Low is better than round 5. High is worse per frame**, though at these counts the difference is within noise.
- **Not a cinematic artefact.** The perf tool skips cinematics, so every frame counted is "outside cinematics".
- **Scene cost on high also crept up:**
  - software render 6,000 against Alpine 4,882 ms, **1.23×** (round 5: 1.10×);
  - median per-km triangles 1.51× Alpine (round 5: 1.44×);
  - peak 5.14 M against 2.47 M triangles.
  - The likeliest cause is the denser and taller rim spires: `RIM_SPIRES.every` went from 100 to 45 m (`ridgeRocks.ts`).
  - This is still inside the W-086 "≤ 1.5× Alpine" target by render time. By median triangles it is borderline.

**Fix:** remove the slices behind the spikes (D6-3), then re-measure.

**Verify:** 12 km Whiteout high shows 0 frames over 16 ms, or the owner records an accepted budget. Report frames over 16 ms per 10k frames, so the counts compare across run lengths.

### D6-3 (minor, release-blocking for 9: W-105 target 3, D4-4 open for three rounds). The storm-cave dressing slice is untouched at 17.2 ms, and there is still no absolute slice test

- **What was done.** The cave builder gained yields (`Cave.ts:188-269`):
  - a cull loop that yields every 1,024 vertices;
  - separate slices for compaction, normals, orientation and key points.
  - The browser figure for the "cave" job fell to 11.7 ms on high.
- **What was not done.** `dressStormCaveSteps` (`stormCave.ts:118`) is **not in the round-6 diff.**
  - `browTriangles` still runs with the material set-up before the first yield (`stormCave.ts:404-405`).
  - That is the slice D4-4 and D5-3 asked to split.
  - The perf JSON names it: `caveSlice: { dressing: 17.2, cave: 11.7 }` on Whiteout high. Fjord's dressing is 16.6 ms.
- **The README misreads its own table.**
  - The README's "Largest cave time slice 17.2" is the *dressing*, not the cave builder.
  - Its "each step of the cave build is budgeted 4 ms" is not true of the single-call steps, which cannot yield: `compactGeometry`, `computeVertexNormals`, `orientOutward` and the `keep` loop.
- **My loaded node run** of `caveSlices.measure.test.ts` (low-confidence: load average about 6.5 at nice 19):
  - cave builds of 101–155 slices, with warm maxima of 143–152 ms;
  - **the dressing has only 7 slices, its second slice 26–67 ms.**
  - The absolute values are inflated by the load. The shape agrees with the browser data: the dressing has one dominant slice.
- **The test is not a gate.** `caveSlices.measure.test.ts` asserts only `warmMax > 0`, and it runs in the sim config, not in CI.

**Fix:**
- Make `browTriangles` a generator that yields every N triangles, and move the material set-up to its own slice.
- Add a unit test that drives both generators on a fixed encounter and asserts that the slowest warm step is under a generous bound, for example 12 ms in node, with three reps taking the minimum per slice to absorb noise.

**Verify:**
- The test fails on `adc28b1`'s dressing and passes after the fix.
- The browser `caveSlice.dressing` is under 8 ms.

### D6-4 (minor: W-105 target 4, D5-5). The Low rear-inset second pass is still unmeasured

- The README says "Not measured". `App.ts` still renders the inset for the whole chase on Low.
- The Low preset is meant for the weakest devices, and the inset is a second scene pass.

**Fix and verify:** compare Low software-render time and draw calls during a chase with the inset on and off, using a short `prod_frames` variant with `rearView` false. If the inset costs more than about 15 %, give Low a reduced inset pass: no shadows and a shorter far plane.

### D6-5 (minor, code health and test strength). The new regression tests mostly grep source text

These tests pass if a string is present, not if the behaviour holds:
- **`w105_warmup.test.ts`** regex-matches `this.rocks.warmupProbes()`, `new THREE.Points(dot, this.rimLampMat)` and `curtainPool.pop() ?? M.curtain.clone()`. It would pass even if the probes compiled the wrong program, as D6-1 suggests they do for the trail lamps.
- **`w104_staging.test.ts:60-61`**, the gloom reset that D5-4 asked to have a behaviour test: `expect(src).toMatch(/setGloom\(0\)/)`.
- **`playtest_log.test.ts`:**
  - "off without ?playtest" is a regex on `App.ts`;
  - the `build_info` root check is a regex on its own source.
  - The privacy test *is* behavioural and good: it injects `customSeed: 'Jane Doe'` and checks the JSON.
- **`no_shell_tools.test.ts`:**
  - it scans `tools/*.mjs` only at the top level, not `tools/lib`, `tools/assets` or `tools/pages`;
  - `tools/assets/pipeline.mjs:32` still has `execFileSync(cmd, …)` from `main`. It predates the PR, is not new code, and is not flagged by Sonar.

**Fix:**
- **W-105:** a behaviour test that renders the warm-up scene against a mock renderer, or that collects `material.customProgramCacheKey()` and the defines. Assert that every streamed material class has a warmed twin.
- **Gloom:** create an `Environment`, call `setGloom(1)`, dispose a session stub, and assert the fog colour.

**Verify:** each new test fails when its fix is reverted, for a semantic reason rather than a missing export or regex.

### D6-6 (minor: W-106 partial). Manifests bind to the build, but subject coverage and the other tools lag

**What was done (verified):**
- `whiteout/` and `whiteout_rcm/` manifests carry:
  - `build.gitHead 610de8e…`, `srcHash 6a45bf81fc0c7a6a`, `matchesWorkingTree: true`;
  - `preset: high` and the stored `settings` (RCM and Reduce Flashes visible in the RCM run);
  - a `runs[]` array that verifies the course ID (`SEED-3403625622-SPR@WHITE`, and `-H` for the Hard run) against the built world.
- `observed` lines are generated only from measured values: Yeti px, distance, skier in frame, letterbox, weather phase. They are factual.
- The harness throws on a failed check unless `LENIENT` is set (`whiteout_evidence.mjs`, `shot()`).

**What is open:**
- **22 of 32 shots in each run declare no subject** (`expect: {}`). Among them:
  - 12–14, the cave shots, which show the Yeti;
  - 16, the storm chase: the intent says "Yeti 18–34 m behind, rear view", the observed line says "Yeti drawn but outside the frame", and the inset is not checked;
  - 18, the Hard snowball.
  - So for most shots, "stops on a missing subject" cannot trigger.
- **`strip_high/manifest.json`** has build binding but **no checks, no `observed` line, no settings record and no course ID at the manifest level.** Each frame has only its own `course`.
- **`whiteout_endless_memory.json`** has only `rows` and `errors`:
  - no build, no preset;
  - `tools/endless_memory.mjs:12` runs at `quality: 'medium'`, which the README does not state.
- **Shots do not record the difficulty of the run they belong to.** You can only infer it from `course`.
- **The source hash has a narrow scope.** `srcHash` covers `src/**` and `index.html` only. A change to `public/` assets, `package-lock.json` (the three.js version) or `vite.config.ts` would leave `matchesWorkingTree: true`. This is acceptable for its purpose, but say so.

**Fix:**
- Declare a subject for every gameplay and cinematic shot, with an inset check for 16 and 17.
- Add checks and `observed` to `handoff_strip`.
- Add `servedBuild` and the preset to `endless_memory.mjs` and to the perf README.

### D6-7 (minor, evidence accuracy). Claims the logs do not bear out

- **`CANDIDATE.md` line 5 says "The unit, tsc, build and browser suites are re-run on `adc28b1`".**
  - `gate_summary.log`'s "final candidate" section contains only `tsc 0` and `build 0`.
  - `unit.txt` is the `e0066df` run, started at 08:53. No browser spec ran on `adc28b1`.
  - The CI `test` job (`npm test` = `vitest run`) did pass on `adc28b1`, so unit tests are covered by CI.
  - Browser coverage of `adc28b1` is inferred from the 3-file diff, which is reasonable but is not a re-run.
- **"Largest cave slice 11–17 ms"** mixes the dressing and the cave builder (D6-3).
- **"Pre-warm-up 10 links, 1 re-link"** has no data file (D6-1).
- **"Endless memory … no growth trend":**
  - by decile, mean heap after a forced GC goes 83.8, 84.3, 86.2, 87.3, 87.9, 90.2 MB;
  - the regression slope is +0.13 MB/km, about +7.6 MB over 60 km;
  - geometries slope +0.35 per km (largely warm-up in decile 1).
  - This is small and possibly GC noise, but it rises monotonically. Report it as "≤ 0.13 MB/km", not "no growth".
- **W-038 still reads "CLAIMED — awaiting reviewer D".** I verified it in round 2. This is the fifth round I have raised it. Mark it VERIFIED.

### Code notes on the round-6 diff (no action required for 9)

- **`hazardViews.ts:25` `curtainPool`.**
  - It is module-level and never disposed. Its size is bounded by the peak number of concurrent blizzards, and the clones share `shared.flake`, which is also page-lifetime.
  - That is acceptable, but a comment should say the pool is page-lifetime, like the other shared materials.
  - The released `cm` keeps its old cell's uniforms apart from `uOpacity`. Check that the next blizzard resets every per-cell uniform. I saw only `uOpacity` reset.
- **`YetiAI.ts`.**
  - `YETI.pursuit` is a mutable exported singleton.
  - The dormant experiment modes (`mode: 'terrain'`, `sprintEvery`) ship in the production chase step.
  - The defaults reproduce rounds 1–5 (`yeti_pursuit.test`), and `gentleTerminal` is the only live change.
  - Sims that mutate `YETI.pursuit` can leak between tests in a shared worker. Freeze it in production, or pass a config per session.
  - `gentleTerminal: true as boolean` is a type workaround; a typed config interface would avoid it.
- **`GameSession.ts:1339-1342` with `Hud.fitRun`.**
  - For the first 2 s of every chase, each frame does `removeProperty` ×3, `getComputedStyle` ×2 and `getBoundingClientRect`, a forced layout every frame at the hand-off.
  - It is cheap in absolute terms, but it lands exactly where frame budget matters, and the perf harness hides the HUD, so it is unmeasured.
  - Fit once per UI-scale change and per camera cut, or throttle it to every 4th frame.
- **`ridgeRocks.loadScans()` / `World.create`.** The scan loads are `void`ed. If `loadScan` rejects, the rejection is unhandled. That was already so before this round; add a `.catch`.
- **`whiteout_evidence.mjs`.** The mechanical rewrite that removed string-built code (`P((a) => { … ((w, m, k, a) => …)(w, m, k, a) })`) is correct and removes the `eval` S1523 hotspots. It is verbose. A helper `withWorld(fn, arg)` would make it readable.
- **`playtestLog.ts` (security and privacy).**
  - Allow-list, not deny-list: correct.
  - In memory only. There is no `fetch`, beacon or `localStorage` for the log; only `build-info.json` is fetched.
  - A visible tag shows while it records. The download uses a Blob URL that is revoked.
  - The `keydown` listener is never removed, which is fine for a page lifetime.
  - Courses record the seed number, which is a hash of the typed text. That is not reversible for practical purposes.
  - **No issues.**
- **`build_info.mjs` (security).**
  - No process is spawned. `gitdir:` is resolved relative to the repo root, a local trusted input.
  - `servedBuild` fetches only from the harness's own `base`.
  - `fileURLToPath` is correct for paths with spaces.
  - **No issues.**

## Verified fixed since round 5

| R5 finding | Status on `adc28b1` | Evidence |
|---|---|---|
| D5-1 Sonar B security | **FIXED**: gate passed, 0 new issues, 0 hotspots, no suppression | check run 141117765314; diff has no NOSONAR/properties; `build_info.mjs` with no `child_process` |
| D5-2 compiles understated | **Measurement fixed** (gross, named, re-link flag); **target not met** (7); 6 km window and skipped caves leave gaps (D6-1) | `prod_frames.mjs` diff; JSON |
| D5-3 frames and slices | Cave builder slice 24.7 → 11.7 ms; **dressing not split** (17.2 ms); no absolute test; frames over 16 ms not met (D6-2, D6-3) | `Cave.ts` diff; `stormCave.ts` unchanged |
| D5-4 gloom leak | **Fixed in code**; the test is a source regex (D6-5) | `GameSession.ts:1571`; `w104_staging.test.ts:60` |
| D5-5 Low inset | **Not measured** (D6-4) | README |
| D5-6 doc accuracy | Partly: 60 km memory run added. New inaccuracies (D6-7). W-038 still unclosed | README, DEFECTS |
| D5-7 test strength | Unchanged pattern (D6-5) | — |
| Gitar | **11/11 closed**, approved; privacy and `fileURLToPath` fixes verified, with a behavioural privacy test | PR comment, `playtest_log.test.ts` |

**Defect rows:**
- **W-087:** can move to VERIFIED. The gate is green on the candidate by real fixes.
- **W-105:** PARTIAL is correct.
- **W-106:** PARTIAL, not CLAIMED complete.
- **W-016:** the 60 km memory part is met; the other items in W-016 are not mine.
- **W-038:** VERIFIED (mine, round 2).

## What is needed for 9

1. **D6-3.** Split `browTriangles` and the dressing set-up, and add an absolute, failing-first slice test. The browser dressing slice should be under 8 ms.
2. **D6-1.** Warm the remaining program variants (trail lamps, plume, depth, the second STANDARD). Prove ≤ 2 gross links and 0 re-links over **12 km**, plus one pass that plays the first cave cinematic. Correct the 10/1 claim.
3. **D6-2.** Whiteout high: 0 frames over 16 ms outside cinematics over 12 km, **or** an owner-accepted budget written into W-105, for example "≤ 1 per 10k frames, none over 33 ms".
4. **D6-4.** Measure the Low inset.
5. **D6-5.** Replace the source-regex tests for the warm-up and the gloom with behaviour tests.
6. **D6-6 and D6-7.** Subjects declared on every gameplay and cinematic shot; build and preset in the strip and memory manifests; correct `CANDIDATE.md` on the `adc28b1` re-runs; W-038 closed.

With items 1–3 done and measured, category 6 is a 9. Items 4–6 are needed to keep it there.

## Low-confidence scores for other categories

| # | Category | Score (lc) | Basis |
|---|---|---|---|
| 3 | Skiing and hazard mechanics | 7.5 (lc) | The gentle-ground cap (`tuckedTerminalSpeed`) is a principled, physics-derived bound, with parity unchanged. I did not assess feel. |
| 4 | Difficulty and fairness | — | B owns it. Code note: the dormant experiment modes are cleanly isolated behind defaults that reproduce round 5. |
| 7 | Accessibility and controls | 8 (lc) | The RUN. fit is tested at UI 1 and 1.5 in the browser (log: glyphs y 242–347 and 284–356, helmet 362). The per-frame layout during the fit is a small perf cost (code notes). |
| — | Code quality / architecture | 8.5 | Clear, defect-cited comments; sound security hardening. Weak tests (D6-5) and a mutable global pursuit config. |

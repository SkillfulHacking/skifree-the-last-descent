# Round-6 candidate

**Frozen source:** `adc28b1` (branch `pass5-whiteout`, draft PR #9).
- It differs from `e0066df` only in `src/game/playtestLog.ts` (the Gitar privacy fix: allow-listed settings, active only with `?playtest`) and in `tools/lib/build_info.mjs`.
- tsc, build and unit (581/581) passed on `adc28b1`. The browser suites were started on it and restarted once after an environment restart, and were still running when the reviews were written. Their result is recorded in `candidate/e2e/gate_summary.log` ("final candidate" and "resume") and at the end of `CONSOLIDATED.md`. (Corrected after reviews C, D, E and F: an earlier draft stated the re-run before the log showed it.)

**Two source states appear in the evidence:**
- **`610de8e`** (srcHash `6a45bf81fc0c7a6a`): the strict evidence runs, the hand-off strips, the art captures (C3) and the frozen-tree balance.
  - `git diff 610de8e e0066df -- src` changes one string: the Normal difficulty note in the menu, from "The standard pursuit and weather for this location" to "The standard pursuit and weather".
  - None of these renders shows the menu, and the balance simulator never reads the note.
- **`e0066df`**: the perf runs. A complete browser-suite pass (12 specs, 40 tests) also ran on it.
- **`adc28b1`**: the final unit, tsc, build and browser runs.

**Why the SHA moved twice during the gate:**
- **1st move.** The gate's browser run on `0561134`/`02b1cb0` found that `menu.spec` matched two rows for "Mountain". The new Normal difficulty note said "for this mountain". The note was changed (`610de8e`).
- **2nd move.** The run on `610de8e` then matched two rows for "Location". The note was cut back to "The standard pursuit and weather" (`e0066df`).
- **The fix that stops it recurring:** a unit test now checks that no difficulty note contains any main-menu row label.
- The whole browser suite was re-run from scratch on `e0066df`.

**Round 5:** `729e226`. `git diff 729e226 e0066df -- src` shows every source change since then.

## What changed since round 5
Work order: `../round-5/CONSOLIDATED.md`, plus the owner's round-6 brief (`OWNER_DECISIONS.md`). Tracker: `../DEFECTS.md`. CLAIMED means fixed by the developer and not yet verified by a reviewer.

### Ruling 1: difficulty labels (commit `570b5da`)
- The menu row is now "Difficulty". Under it, `difficultySummary()` gives a note for each location and level, built from the real numbers:
  - the hazard strength;
  - whether storms build;
  - snowballs;
  - the Yeti's pace relative to Normal. A difference under 3% is written as "about Normal pace".
- Whiteout Hard now reads: "38% stronger hazards · storms build over long courses · the Yeti throws snowballs · the Yeti at about Normal pace". Its Hard Yeti is 2.96% faster than its Normal Yeti.
- No physics was changed to fit a label.

### Ruling 2: pursuit investigation (`../balance/r6/README.md`)
- **The shipped curve, measured:**
  - 16.5 m/s within 60 m;
  - rising to 32.5 m/s from about 180 m behind.
- **Controlled comparisons on R6T seeds (three locations, Normal and Hard, Endless, several policies and mistakes):**
  - **distance terms off:** the expert's lead grows to 0.3–2.3 km, so Hard is won 100%;
  - **a telegraphed sprint:** it is only dangerous when the Yeti is already close;
  - **terrain-paced pursuit:** a knife edge. 4% of pace flips expert wins from 100% to 25%, and every crash becomes fatal.
- **Recommendation: keep the shipped pursuit for now. This is not a silent restore.** The two candidates are written up for the owner's decision after the human playtest:
  - (a) a visible gap-holding term;
  - (b) terrain pacing.
- **What was fixed: the gentle-ground cap (W-101/W-102).** On ground under 12° the Yeti can no longer go faster than a tucked skier's terminal speed + margin (`gentleTerminal`, `yeti_pursuit.test`). This removed:
  - the basin trap, where flawless Hard descents were lost;
  - the run-out trap, where Normal catches clustered at the finish.
  - Watch/skip parity is identical (`catchup/skip_gterm.json`). Endless is compared in the README.
- **Hard pace:**
  - Alpine 1.09 → 1.135;
  - Fjord and Whiteout 1.00 → 1.02 (tuned on R6T, validated on R6V).
- **Keyboard (W-101):** a keyboard player who holds the full tuck through moderate turns wins Alpine Hard Standard 58–88%. So the cautious keyboard driver's 8–21% is a technique gap, not an unwinnable course. Nothing was changed for it.
- **Storm build-up cue (B5-1):** Whiteout Hard captions where the storms start to build and where they peak (`storm_build_cue.test`).

### Ruling 3: human playtest
- The kit is ready: `docs/playtest/WHITEOUT_PLAYTEST.md` gives the protocol, consent, no-coaching rules, tasks T1–T7, the questionnaire and the analysis plan.
- The opt-in, in-memory log is turned on with `?playtest` (`src/game/playtestLog.ts`).
- **No session has been run. Real players are needed, and the owner has to run them.**

### Ruling 4: SonarCloud
- **The owner's 26 issues are fixed in code, with nothing suppressed:**
  - the PATH issues: the tools no longer start a process. They read `.git` files (`tools/lib/build_info.mjs`, `no_shell_tools.test`);
  - the async constructors;
  - `Number.NaN` / `Number.isNaN`;
  - assertions added to the sim runners (`tests/sim/checkRows.ts`).
- **Gate status:** the quality gate passed with 0 new issues and 0 hotspots on `7c9f10e`, `02b1cb0` and `0561134`. It is re-checked on the candidate below.
- W-087 is FIXED pending verification. See the tracker.

### Art (W-065, W-093, W-100)
- **Three prototypes** (A corniced ridgeline, B fractured glacier wall, C high-alpine saddle):
  - captured at the gameplay camera, clear and storm;
  - blind-read (`art/blind/protos_blind_read.md`);
  - C was ranked first and is the default.
- **C has:**
  - rim spires;
  - a higher crest;
  - a reworked cloud deck (billows, lit tops, gaps, far fade);
  - no rim spindrift;
  - red rim lamps on the wands that grow with the storm.
- **W-100:** flank shading now follows metres past the rim (a per-vertex `aRim`), on the drop side only, with no camera term (`w100_flank.test`).
- **A second blind read of the final candidate** (`art/blind/candidate_C3_blind_read.md`):
  - **edge** on the left, 5–6/10 in clear weather and **1–3/10 in storm**;
  - **cloud deck** reads as "smoke or dark water";
  - **spires** read as crags.
  - **The ruling's storm, cloud and spire tests fail.**

### Victory staging (W-104, commit `e5dd7e3`)
- **Positions:** the skier's mark is 4.6 m from the door, and the welcome camera sits 12–13.5 m out (`w104_staging.test`).
- **The lantern and the lit doorway:** the lantern hangs from the fist by its bail; the doorway is lit.
- **The beam:** its edge fades out, and the spot swells in instead of snapping on.
- **Clean-up:** the gloom is reset on dispose.
- **Set-up shot:** `LEAP_SETUP` toSkier 0.75 at fov 46. `handoff_camera` checks the knees and boots.
- **Strict evidence:** the welcome beat (21) now passes with and without RCM (below).

### Accessibility (W-103)
- **RUN. sits between the inset and the projected skier at every UI scale.**
  - During the gate, both RUN. browser tests failed. Two causes:
    - `fitRun` read the inset's stale pre-chase DOM box. It now uses the shared `rearInsetRect`;
    - the stylesheet's `!important` size beat the fitted size. The fitted size is now `!important` too.
  - They now pass. At UI 1.5 the glyphs span y 284–356, and the helmet is at 362.
- **Reduce settings:**
  - Reduce Weather scales the spindrift;
  - RCM holds the inset lens;
  - controller Start pauses a first cave cinematic (`a11y.spec`);
  - the beacon holds steady under Reduce Flashes.

### Performance (W-105)
- Warm-up probes for rocks, spires, rim lamps and the wand, plus a blizzard curtain pool.
- The perf tool names every gross link and re-link.
- Cave build cull, normals, orientation, merge and key points are now separate slices.

### Evidence harness (W-106)
- Manifests bind to the served build: commit, source hash and `matchesWorkingTree`.
- They record the stored settings and preset.
- Each shot has an `observed` line from measurements only.
- The harness stops on a missing subject unless `LENIENT=1`.

## Evidence (`candidate/`)

**Typecheck, build, unit**
- tsc and build: exit 0 on `e0066df`.
- Unit: 78 files, 579/579 on `610de8e`. `e0066df`: see `gate_summary.log`.

**Browser suites:** see the table at the end. They are re-run from scratch on `e0066df`.

**Balance re-measured on the frozen tree (`candidate/balance/`, on `610de8e`; the simulator's inputs are identical on `e0066df`)**
- Files: expert 400 rows, binary 300, kbhold 150, sloppy 300, tension.
- Seeds: Classic plus held-out R6V-01…24.
- Row for row, they equal the validation runs (`balance/r6/data/validate*`): 0 differences.

| Normal (R6V) | Sprint | Standard |
|---|---|---|
| Alpine, Fjord: expert and keyboard | 100% | 100% |
| Whiteout: weather reader, both techniques | 100% | 100% |
| Whiteout: does not read the weather | 71% | 58% |
| Sloppy (Alpine / Fjord / Whiteout) | 96 / 67 / 92% | 71 / 17 / 71% |

For Hard, see `../balance/r6/README.md` §5. In short:
- Fjord is inside both bands.
- Whiteout Standard is inside its band.
- **Whiteout Hard Sprint is 83–92% on R6V, above its band.**
- Classic Hard Standard is won everywhere by the progressive tuck.

**Renders (`candidate/evidence/`, SwiftShader, no GPU timing).** Course WO-R1 (`SEED-3403625622-SPR@WHITE`), 1366×768.
- **`whiteout/`: strict.** All 32 shots pass their checks, with 0 page errors.
  - Set-up shot 15: the Yeti is in frame, 49 px tall.
  - Welcome beat 21: the skier is in frame.
- **`whiteout_rcm/`: strict, with Reduce Camera Motion and Reduce Flashes.** All 32 shots pass, with 0 page errors.
- **`strip_high/`:** hand-off strips for the three locations.
- **`../art/candidate/C3/`:** the rim stretches in clear and storm weather.

**Performance (`candidate/perf/README.md`, 6 km per run):**
- Whiteout: 7 gross program links in play, 0 re-links.
- 12 CPU frames over 16 ms on high, 2 on low.
- Largest cave slice 11–17 ms.
- Endless memory is flat over 60 km.
- The ≤ 2-link and no-frame-over-16-ms targets are not met.

**CI on `adc28b1`:**
- SonarCloud Quality Gate passed: 0 new issues, 0 hotspots.
- `test` passed.
- Gitar: Approved, 11/11 findings closed.
  - The last two were fixed in code, each with a regression test in `playtest_log.test`:
    - the playtest log recorded the custom seed text;
    - `build_info` used `URL.pathname`.
  - Nothing was dismissed or unblocked.

## Not done and known open
- **The human playtest (ruling 3): not run.** The owner needs real players.
- **Whiteout Hard Sprint is above its band on held-out seeds.** It was not re-tuned on the validation seeds.
- **Storm readability, the cloud deck as water, and spires read as crags** (blind read).
- **Shader links: 7 gross in 6 km against a target of ≤ 2.** The Low inset pass is not measured.
- **Pursuit:** the owner's choice between a visible gap-holding term and terrain pacing is pending.

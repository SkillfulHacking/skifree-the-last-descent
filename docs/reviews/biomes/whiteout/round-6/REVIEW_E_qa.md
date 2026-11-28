# Whiteout Ridge, round 6: Reviewer E (QA, accessibility and controls)

- **Role:** Reviewer E. I own category 7, accessibility and controls, which includes test strength and evidence integrity. My scores for other categories are low confidence (lc).
- **Nature:** a model review, not a human playtest. I did not play in real time, listen to audio, use a screen reader, hold a controller, feel rumble or judge motion comfort. GPU timing is not measured (SwiftShader). I started no browser.
- **Build:** frozen candidate `adc28b1`, read-only tree at `/tmp/r6rev`. `git diff 729e226 adc28b1 -- src` has 31 files. The evidence frames come from `610de8e`, and the browser logs from `e0066df`. Per `CANDIDATE.md`, both differ from `adc28b1` only in a menu note string, `playtestLog.ts` and `build_info.mjs`.
- **What I read, in this order:**
  1. `/tmp/r6rev_common.md`, `/tmp/round6_brief.md`, `round-6/CANDIDATE.md`, `round-6/OWNER_DECISIONS.md`, `DEFECTS.md` (W-074…W-106), and my own `round-5/REVIEW_E_qa.md`.
  2. `candidate/e2e/gate_summary.log`, `e2e_a11y.log`, `e2e_cave_history.log`, `e2e_cave_skip.log`, `e2e_menu.log`, `unit.txt`, `build.txt`.
  3. Code: `tests/e2e/a11y.spec.ts`, `src/ui/Hud.ts` (`fitRun`, captions), `src/ui/scale.ts`, `src/ui/styles.css`, `src/game/GameSession.ts` (pause/skip, `updateHud`, storm build-up captions, `envCaption`), `src/game/App.ts` (`heldInsetFov`, `skierScreen`, rumble, settings menu, Difficulty row), `src/player/SkierModel.ts`, `src/game/CourseConfig.ts` (`difficultySummary`), `views/scenery.ts`, `hazardViews.ts`, `look/weatherFx.ts`, `playtestLog.ts`.
  4. Unit tests: `w103_a11y`, `rear_inset`, `rescue_dispose`, `storm_build_cue`, `difficulty_summary`; `tests/e2e/cave_history.spec.ts`.
  5. `docs/playtest/WHITEOUT_PLAYTEST.md`.
  6. Evidence: `strip_high/whiteout_07…15` with their manifest (the RUN. sequence, measured with PIL); `whiteout/` and `whiteout_rcm/` frames 05, 16 and 29, and both manifests (all 32 shots' `expect` and `observed`).
- **What I ran (`/tmp/e6`):**
  - one vitest dump of `difficultySummary` and `yetiSpeedFor` for every location and difficulty;
  - pixel measurements of the RUN. glyphs and the skier's jacket in `strip_high/whiteout_07…15`.
- **State of the final-candidate gate when I read it (16:50):** in the "final candidate" section (`adc28b1`), only `tsc 0` (16:42:23) and `build 0` (16:42:25) had finished. **No unit or browser spec had finished on `adc28b1`.** The browser results below come from the complete `e0066df` pass: 12 specs, all exit 0, including `a11y` 4/4, `cave_history` 2/2, `cave_skip` 6/6 and `menu` 8/8.

## Verdict

**Category 7, accessibility and controls: 8.7/10. FAIL against the 9/10 bar.** Up from 8.5 in round 5.

**What improved, and is real:**
- At the measured frame, RUN. no longer sits on the skier at UI 150 %. The test now projects the skier and measures the glyphs (E5-1 part 1, E5-2).
- Under Reduce Camera Motion, the inset now holds fixed lenses and cuts between them. A unit test covers it (E5-5).
- The beacon and light bar are behaviour-tested under Reduce Flashes.
- Controller Start pausing a first cave cinematic is tested in the browser.

**What holds it under 9.** No finding is Critical or Major; all are minor:
- **The RUN. fix created a new artefact.** In the first second of control, the banner shrinks by about 28 %, then jumps to the left half of the screen. The browser test samples one frame, so it cannot see this (E6-1).
- **Unaddressed from round 5:**
  - half of E5-1's acceptance (the caption over the skier's legs at UI 150 %);
  - `FRONT_QUIET` and a mid-cinematic RCM toggle, both still untested;
  - most evidence shots still declare no subject;
  - no UI-150 % or Reduce Weather captures this round.
- **The new storm build-up cue appears only as a caption** and can be lost entirely (E6-2).
- **The playtest kit is good**, but it has consent and protocol gaps to close before it is used (E6-5).
- **The gate on `adc28b1` had not run its browser suite** when I read it.

## Findings

### E6-1 (minor; accessibility and test strength): RUN. avoids the skier by shrinking, then jumping; the test sees one frame

**What the code does:**
- `GameSession.updateHud` calls `Hud.fitRun(headY)` on every frame while `sinceControl < 2` (`GameSession.ts:1339-1343`). The banner lasts 1.6 s (`GameSession.ts:396`).
- `fitRun` (`Hud.ts:207-238`) places the banner under the inset and works out the room above the helmet: `room = headY − 14 − top`.
  - If the room is smaller than the natural height, it shrinks the font to fit.
  - If the shrunk size would be under 44 px, it moves the banner to `right: 50%` at full size.
- The skier's head rises on screen as the follow camera settles, so the banner is refitted on every frame.

**What the frames show** (`strip_high/whiteout_07…12`: 960×540, UI 1.0, `610de8e`; measured by PIL, white glyph pixels and red jacket):

| Frame (chase time) | RUN. glyph rows | RUN. columns | Jacket top |
|---|---|---|---|
| 07 (0.07 s) | 220–267 (47 px) | 365–575 | 312 |
| 08 (0.33 s) | 219–260 | 379–563 | 285 |
| 10 (0.87 s) | 219–253 (34 px) | 391–553 | 279 |
| 11 (1.13 s) | 220–267 (47 px) | **125–335** | 270 |

- At no point does the banner overlap the skier. That part is fixed.
- But in the most critical 1.6 s of the game, at the **default** UI scale:
  - the title visibly shrinks by 28 %;
  - it then jumps about 240 px to the left at full size (crops in `/tmp/e6/crops.png`).
- A moving, resizing title is the kind of on-screen motion the "Reduce camera motion" and "Reduce flashes & pulsing" users are trying to avoid. It is also simply untidy.

**At UI 150 %, the large-text setting makes RUN. smaller than the default** (`e2e_a11y.log`, the one measured frame, 1280×720):

| UI scale | RUN. glyph box |
|---|---|
| 1.0 | 304 × 105 px (488–792 × 242–347) |
| 1.5 | 208 × 72 px (536–744 × 284–356) |

- The helmet is at y 362 in both runs, so the margin at UI 1.5 is 6 px. Round 5 asked for at least 8 px. This is in the content box, and the ink is clear in practice.
- By the strip's evidence, the head rises about 30–40 px (at 540 p) within 0.3–0.9 s. At 720 p, then, `room` drops under 44 px almost at once, and for most of its 1.6 s the banner is shown in the fallback (left-half) position.
- The browser test never sees that position.

**The test can only partly see what it claims:**
- `a11y.spec.ts:68-94` checks one frame (`skipCave(); frames(2)`).
- It compares the glyph range with `skierScreen().headY`. That is the same projection `fitRun` itself uses (`App.ts:1352-1358`, `SkierModel.getHeadTopWorldPosition` = head bone + 0.16 m). So it checks the code against its own input, not against the image.
- It does not cover:
  - the shrink across frames;
  - the fallback branch;
  - 1366×768;
  - any aspect ratio other than 16:9.

**What would fix it:**
- Place RUN. once for the hand-off. Use the head's highest screen position over the first 1.6 s, which is predictable because the follow camera's settle is deterministic. Or anchor RUN. beside the inset at its full UI-scaled size from the first frame.
- In any case, do not shrink below the UI-1.0 size when the player asks for 150 %.

**How to verify:**
- `a11y.spec` samples every 3rd frame for 1.6 s at UI 1.0 and 1.5, at 1280×720 and 1366×768.
- At every sample it asserts:
  - the glyph box clears the inset and the helmet by ≥ 8 px;
  - the box's centre moves by ≤ 4 px;
  - the font size changes by ≤ 2 %.
- Commit hand-off strips at UI 1.0 and 1.5.

### E6-2 (minor; accessibility, the new B5-1 cue): the storm build-up is told only by a caption, and the caption can be lost for good

**Evidence (`GameSession.ts:487-497`):**
- `this.buildCaptioned = step` is set **before** `envCaption(...)` is called, and its result is ignored.

**Two ways the cue disappears:**
- **Captions off.** `Hud.caption` returns `false` at once when captions are off (`Hud.ts:271`). The build-up cue then never reaches the player in any form. No sound, pill or HUD element carries it.
  - This is not the caption of a sound. It is information that exists only as caption text.
  - Captions are on by default (`settings.ts`), but a player who turns them off, for example a hearing player who finds them cluttered, loses the only cue B5-1 asked for.
  - `Hud.hint()` exists precisely for "not a sound caption, so it shows with captions off" (`Hud.ts` hint doc). It is not used here.
- **A busy caption line.** The caption is queued as a warning with `ttl 4 s`. On Whiteout Hard past 3 km, blizzard and front warnings of the same priority compete for the soft line. If the queue drops it as stale, `buildCaptioned` is already 1 or 2, so it is never retried.

**Readability itself is fine:**
- The texts are 54 and 36 characters; at 15 px × the UI scale they take one line.
- `readSeconds` gives 4.6 s and 3.4 → 3.5 s, which is enough reading time.
- White on 62 % black. In `whiteout/05` and `29`, captions of the same style are legible, and their direction agrees with the STORM pill (← and → respectively).

**The test (`storm_build_cue.test.ts`):**
- It checks the intensity curve, which is good.
- For the session, it only regex-matches the two strings in `GameSession.ts`. It would pass if the captions were never shown.

**What would fix it:**
- Deliver the cue through `hint()` or a HUD pill state ("STORMS BUILDING"), so it appears with captions on or off.
- Set `buildCaptioned` only when the cue was shown, or keep it pending until it can be shown.

**How to verify:** a session-level unit test drives a Whiteout Hard Standard course past 3 km with the soft line held busy, and with captions off. In both cases it asserts that the cue reaches the screen.

### E6-3 (minor; carried from E5-1, part 2): the caption still lies across the skier at UI 150 %

- Round 5 measured the caption box at y ≈ 457–505 against the skier's thighs at UI 1.5 (`/tmp/eR5/out/handoff_ui1.5_f0.png`).
- `.hud-caption` is unchanged (`styles.css:169`, `bottom: calc(11vh + 64px)`). `git diff 729e226 adc28b1 -- src/ui/styles.css` adds only `.playtest-tag`.
- In the `a11y.spec` RUN. log, the helmet is at 362, close to round 5's 350, so the geometry is essentially the same.
- No test or capture checks it. W-103's resolution text does not mention it.

**What would fix it:** at UI ≥ 1.25, put the caption below the skier's projected feet or in the bottom band.

**How to verify:** in `a11y.spec`, assert that the caption's box clears `skierScreen()` (head to feet) at UI 1.5 during the hand-off caption.

### E6-4 (minor; test strength and evidence, carried from E5-3 and E5-6): the remaining untested settings and undeclared shots

**Still untested:**
- `FRONT_QUIET`: there is no reference in `tests/`.
- A mid-cinematic Reduce Camera Motion toggle in the browser.

**Lamps under Reduce Flashes:** `w103_a11y.test.ts` regex-matches `LAMP_CALM.value = A11Y.reduceFlashes ? 1 : 0` and the `mix(…uLampCalm)`. That is a source check, not behaviour. It is acceptable for a shader, but the tracker should say "source-checked".

**Reduce Weather on the spindrift:**
- `scenery.ts:280` multiplies `uK` by `weatherFx.scale`, which is correct.
- But `RIM_SPINDRIFT_ON = false` (`scenery.ts:92`): the rim spindrift is not built in the candidate.
- So the fix is real code for a feature that is not drawn. W-103's claim "Reduce Weather scales the spindrift" is true but moot.
- The live weather layers (blizzard curtains, now pooled) still read `weatherFx` with the telegraph floor (`hazardViews.ts:334`).

**Evidence (`whiteout/manifest.json`, `whiteout_rcm/manifest.json`):**
- Good this round:
  - the build is bound (`gitHead`, `srcHash`, `matchesWorkingTree: true`);
  - `preset: "high"` and the stored settings are recorded;
  - every shot has an `observed` line from measurements. This fixes E5-6 items 1, 3 and 4.
- But 22 of the 32 shots still declare `expect: {}`. That includes `16_storm_chase`, whose intent names "the Yeti 18–34 m behind, rear view, distance bar, caption". Its `observed` line reports only the main view ("Yeti drawn but outside the frame"). The harness does not measure the inset's Yeti or the caption.
- The round-6 evidence has **no UI-150 % and no Reduce Weather captures**; round 5 had `a11y_ui150` and `a11y_reduce_weather`. The new cloud deck, rim lamps and curtain pool were never captured under Reduce Weather.

**What would fix it:**
- `FRONT_QUIET` and mid-cinematic RCM tests, written so they fail when the line is removed.
- `16` declares `yetiInset` and `caption`, and the harness measures them.
- A strict run at UI 1.5 and one with Reduce Weather on, committed with their manifests.

### E6-5 (minor; protocol): the playtest kit is sound in structure, with gaps in consent and in matching the brief

**What is good:**
- The kit follows the brief's seven tasks in order. T1 to T7 map one-to-one to: start Normal without coaching, identify the weather hazard, a drift-row route, the cave-to-chase transition, recovery, Hard, and the ending.
- The six measures the owner asked for are each a questionnaire item:
  - fairness: Q1;
  - frustration: Q2;
  - weather: Q3;
  - camera: Q5;
  - tension: Q6;
  - enjoyment: Q10.
- The consent is opt-in per item: (a) screen and audio, (b) voice, (c) event log. It is read aloud, and "Do not record anything a participant did not agree to" is explicit.
- The log runs only with `?playtest`, shows a visible red tag and stays in memory. I checked `App.ts:89` and `:341-356`: there is no network send, apart from fetching `build-info.json`. The settings are allow-listed (`playtestLog.ts:32`).
- The no-coaching rules are concrete:
  - three permitted neutral prompts;
  - one logged controls-screen prompt;
  - hazards are not named;
  - the developer and AI reviewers are excluded from running sessions or seeing answers early.
- Players start from a clean profile, so the first cave viewing is the real, unskippable one.

**Gaps to close before use:**
1. **Publication versus consent.**
   - The consent says recordings are "not published, and deleted within 90 days".
   - §8 then puts `docs/playtest/RESULTS_<date>.md` "with session sheets attached" into the repository. That repository has a public GitHub Pages deploy.
   - The sheets contain verbatim "why" answers and machine details.
   - Either say in the consent that anonymised notes and quotes will be published in the project repository, or keep the sheets out of git. Deleting data on request is hard once it is in git history.
2. **No participant screening:**
   - age, or guardian consent for minors;
   - photosensitivity and motion sickness. The game has storm lighting, red lamps, a searchlight beat and camera moves.
   - Add a pre-session question, and offer Reduce Flashes and RCM to anyone who answers yes.
3. **The brief asks for audio and responsiveness to be observed.** No questionnaire item asks about control responsiveness ("the controls did what I wanted, when I wanted") or about audio ("I could hear where the danger was"). Add both.
4. **The T2 timing cues the player.** The facilitator asks "What do you think is going to happen next?" *when the weather starts to change*. That tells the player that something is happening.
   - Ask at fixed course points (for example every 500 m, including calm stretches), so that the prompt carries no information.
5. **T7 has no route for a player who never wins.** "Use a Normal win if they did not win" fails for a novice who wins nothing.
   - Allow Relaxed for T7 and record it. Do not use `?debug`, because it changes cinematic history.
6. **Small inconsistencies:**
   - "At least two players on each input device at each experience level" needs 12 players; the table has 8.
   - The course (Classic? which length?) is not fixed for T1–T5, so the §8 comparison with the simulator has nothing to compare against. Fix it to Classic Sprint.
   - "Anyone the owner chooses may write the summary" conflicts with §8's "independent of the developer".
   - Q4 and Q8 are double-barrelled. All items except Q2 are keyed in the agree direction (acquiescence bias). This is minor, and the "Why?" follow-ups mitigate it.

### E6-6 (minor; Difficulty row): honest and derived from data, but the long note is small and untested in the menu

**Notes as generated (my dump, `adc28b1`):**

| Location | Hard note | Relaxed note |
|---|---|---|
| Whiteout | "38% stronger hazards · storms build over long courses · the Yeti throws snowballs · the Yeti at about Normal pace" (113 characters; pace ×1.0296) | "38% gentler hazards · a 12% slower Yeti" |
| Alpine | "The Yeti throws snowballs · a 21% faster Yeti" | "A 7% slower Yeti" |
| Fjord | "…a 9% faster Yeti" | — |

- **This meets ruling 1.**
  - The notes are computed from the live configuration (`CourseConfig.ts:289-306`).
  - Whiteout Hard does not claim a faster Yeti.
  - The unit test ties the wording to the 3 % threshold.
  - Normal says only "The standard pursuit and weather". That is honest, though it gives the player little.
- **The threshold is close.** Whiteout's 2.96 % sits just under the 3 % cut. If Hard's pace is tuned again (Whiteout Hard Sprint is above its band), the label flips automatically. That is the right design.
- **The note is small:**
  - It renders as `.menu-row .label small`, 11 px × the UI scale, at 72 % white (`styles.css:56`).
  - That is the same as the other row notes, but this one is 113 characters and carries the owner's ruling.
  - `menu.spec` checks fit at UI 150 % and 125 % zoom only with the default Normal note. No test selects Hard on Whiteout and checks that the row still fits without clipping.
- **What would fix it:** a `menu.spec` case with Whiteout Hard at UI 1.5 and 1366×768, asserting that the note is fully visible and the menu fits. Consider 12–13 px for this note.

### Observations (no defect)

- **The inset under RCM:**
  - `heldInsetFov` steps among 48 / 30 / 18 / 11° with ±35 % hysteresis. The band 22.2–24.3° between 30 and 18 prevents chatter.
  - `rear_inset.test` drives a 120 → 15 m approach and asserts ≤ 4 changes, all on the held set.
  - `whiteout_rcm/16` against `whiteout/16` (Yeti at 28 m, the continuous lens ≈ 16.5°, held at 18°): the inset framing is nearly identical, as expected.
- **First-time Escape and controller Start:**
  - `GameSession.ts:283-286`: `cavePausable = caveCinematic && !recordsSeenCave`. On a first viewing, pause wins before any skip is read.
  - Keyboard Escape is browser-tested in `cave_history.spec` (Whiteout and Fjord first viewings pause, not counted while paused).
  - Pad Start is browser-tested in the new `a11y.spec:147-176`. It asserts `mode === 'paused'` and `phase === 'caveCinematic'` after press and release. A skip would have ended the cinematic in that frame, so the test can see a skip.
  - Not covered: Start pressed again resumes, rather than being swallowed or read as a skip. This is low risk.
  - Skips of seen viewings keep W-076 parity (`cave_skip` 6/6, alignment ≥ 0.996).
- **Vibration:** there is one gated path (`App.ts:599-600`, read at call time, so a pause-menu change applies at once). The two `rumble?.()` call sites go through it. The e2e proves 0 rumbles when off and > 0 when on, with a fake pad. Real hardware is unverified.
- **Reduce Flashes:**
  - `rescue_dispose.test` steps `RescueStation.update` with the flag on and off. The beacon and light-bar opacity spread is < 1e-6 when calm and > 0.3 when live. That is a real behaviour test.
  - The new red rim lamps are steady; they grow with the storm and do not pulse (`scenery.ts:298`).
  - I found no new flashing effect this round. The searchlight spot now swells in rather than snapping, which helps.
- **Captions and the HUD agree in the evidence:** `whiteout/05` shows "STORM ←" with "…pushes you left…"; `29` shows "STORM →" with "…pushes you right…".
- **The skier helper is an approximation:** `skierScreen` uses the helmet top (head bone + 0.16 m in bone space) and a ±40 px x span. That is adequate for these checks. The span comes from the head and root only, so the skis and poles may exceed it in a wide stance.

## Round 5 → round 6 (my items)

| R5 | Tracker | Round-6 status |
|---|---|---|
| E5-1, RUN. over the skier at UI 1.5 | W-103 | **Overlap fixed** (log and strip). It has been replaced by a shrinking and jumping banner, and by a smaller-than-default RUN. at 150 % → E6-1. The caption half is **not addressed** → E6-3. |
| E5-2, the test cannot see the skier | W-103 | **Mostly fixed.** It projects the helmet and measures the glyph range, and it would fail on `729e226`. It is one frame, and it uses the same projection as the code → E6-1. |
| E5-3, untested behaviours | W-103 | **Partly fixed.** Beacon and light bar (behaviour), RCM inset (unit), pad Start (browser). Lamps: source regex only. `FRONT_QUIET` and the mid-cinematic RCM toggle: still untested → E6-4. |
| E5-4, spindrift ignores Reduce Weather | W-103 | **Fixed in code; moot.** The spindrift is disabled (`RIM_SPINDRIFT_ON = false`). |
| E5-5, inset zoom under RCM | W-103 | **Fixed and unit-tested** (`heldInsetFov`). |
| E5-6, evidence integrity | W-106 | **Mostly fixed.** Build binding, preset, settings and measured `observed` lines are in. 22/32 shots declare nothing; `16` does not measure the inset or the caption; no UI-150 or Reduce Weather set → E6-4. |

## What is needed for 9

1. **E6-1:** RUN. placed once, at least its UI-1.0 size at UI 1.5, clear of the inset and the helmet for its whole 1.6 s. A multi-frame `a11y.spec` at two resolutions, and committed hand-off strips at UI 1.0 and 1.5.
2. **E6-3:** the caption clear of the skier at UI 1.5, with a test.
3. **E6-2:** the storm build-up cue shown with captions off and never lost to the queue, with a session-level test.
4. **E6-4:** `FRONT_QUIET` and mid-cinematic RCM tests; shot `16` declares and measures the inset Yeti and the caption; strict UI-150 % and Reduce Weather evidence runs on the candidate.
5. **E6-5:** the kit's consent text matches where the sheets go; a screening question; audio and responsiveness items; T2 asked at neutral fixed points; a T7 fallback.
6. **Gate:** the `adc28b1` "final candidate" section completes its unit and all 12 browser specs (at the time of reading, only tsc and build had finished).

## Low-confidence scores for the other categories

| # | Category | lc score | Basis |
|---|---|---|---|
| 1 | Visual art direction | 7 | The developer's own blind read fails the storm, cloud and spire tests. Storm frames `05`, `16` and `29` show strong concentric banding rings in the vignette or fog toward the frame edges (e.g. `whiteout/16`, the upper-left and right quadrants). |
| 2 | Environmental uniqueness | 7 | Not judged blind. In storm, the edge reads 1–3/10 in the candidate's blind read. |
| 3 | Skiing and hazard mechanics | 8 | The pill and the caption sides agree in the frames I saw. |
| 4 | Difficulty and fairness | 8 | The labels are now honest (E6-6). Whiteout Hard Sprint is above its band on R6V (the developer's data; I did not re-run it). |
| 5 | Cinematics | 8 | Beat 21 passes strict with and without RCM. I did not review it in depth. |
| 6 | Performance and stability | 7.5 | 7 gross links against a target of ≤ 2; frames over 16 ms remain (the developer's table). The browser suites are green on `e0066df`. |
| 8 | Overall player experience | — | It cannot be scored to the owner's standard until the human playtest has run (ruling 3). |

## What I could not verify

- Motion comfort of the RUN. shrink and jump at frame rate; audio; rumble on real hardware; screen-reader announcement.
- The final `adc28b1` unit and browser runs (in progress at the time of reading).
- The caption-over-skier geometry at UI 1.5 on this build. I inferred it from the unchanged CSS and the near-identical helmet position; I ran no browser.
- Whether the build-up caption is in practice dropped by the queue on a real Whiteout Hard course. I found this by reading the code; I ran no sim.

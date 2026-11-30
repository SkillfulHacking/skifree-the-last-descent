# Whiteout Ridge, round 7 (focused): Reviewer E (QA, accessibility and research ethics)

- **Role:** Reviewer E, category 7 (QA and accessibility, including test strength), plus the ethics and privacy of the human playtest kit.
- **Nature:** a model review, not a human playtest. I did not play in real time, listen to audio, hold a controller, feel rumble or judge motion comfort. Browser runs use SwiftShader, so no timing claims are made.
- **Build:** `pass5-whiteout` at `68f200a` (`dist/build-info.json`: gitHead `68f200a…`, srcHash `283cfb416ff4e52e`). Working tree clean apart from one untracked perf log. Commits reviewed: `adc28b1..68f200a`. The a11y-relevant ones are `13fdb86` (playtest kit), `807d2a5` (edge warning), `c0f301b` (W-102 build-up cue) and `93d12d8` (W-103 RUN. and captions).
- **What I read:** round-6 `REVIEW_E_qa.md`, `ROUND7_WORK_ORDER.md`, `DEFECTS.md` (W-102…W-104), and the full diff `adc28b1..HEAD` of `src/game/GameSession.ts`, `src/ui/Hud.ts`, `src/ui/styles.css`, `src/audio/storm.ts`, `src/game/App.ts`, `src/game/playtestLog.ts`, `src/world/biomes/whiteout/views/scenery.ts`, `src/camera/FollowCamera.ts`, `src/world/biomes/whiteout/views/stormCave.ts`. Tests: `storm_build_cue`, `edge_warning`, `w103_a11y`, `playtest_log`, `playtest_privacy_guard`, `tests/e2e/a11y.spec.ts`. All five playtest documents, `.gitignore` and `.github/workflows/ci.yml`.
- **What I ran** (all scratch files are in `/tmp/r7`; nothing in the repository was changed):
  1. `npx vitest run` on the five unit files above: **5 files, 20 tests, all pass**.
  2. A scratch vitest (`/tmp/r7/vt/edge_dist.test.ts`) that measures how far the racing line runs from the ridge rim on Whiteout Classic Sprint and Standard, Normal and Hard.
  3. A scratch Chrome check (`/tmp/r7/e2e/zoom.mjs`, the same Chrome 153 that Playwright uses) of how `style.top` behaves inside the HUD's CSS `zoom`.
  4. Scratch in-game Playwright runs at UI 150 %, 1280×720 (`/tmp/r7/e2e/cap2.spec.ts`), which measure the caption's drawn box against `skierScreen()`:
     - the `learn` and `foreshadow` measurements were made on the `68f200a` build;
     - the `chase` measurement was made on a later build, `9ca21ba`, which already contains a fix for E7-1. See the addendum.
  - **The tree moved during this review.** While I was working, commit `e898b98` ("Focused review E7-1 …") changed `src/ui/Hud.ts`, added `tests/unit/caption_place.test.ts` and filed a copy of this report under `docs/reviews/biomes/whiteout/round-7/reviews/REVIEW_E_focused.md`. **That copy is an interim draft**: it still contains two placeholder markers and lacks the measurements below. This file, `/tmp/r7/reviews/REVIEW_E_focused.md`, is the final report. The findings and the score are for `68f200a`, as briefed; the addendum covers `e898b98`.
  - I did **not** run the repository's `a11y.spec.ts`. With the machine loaded (load average 4–10 on 2 CPUs), one SwiftShader hand-off takes over 15 minutes, and my own hand-off run timed out at Playwright's 15-minute limit inside the ride to the cave.

## Verdict

**QA and accessibility: 8.0/10. FAIL against the 9/10 bar.** Down from 8.7 in round 6.

- **What is real and good this round:**
  - The storm build-up and the ridge edge now reach a player with captions off: through sound, rumble (when vibration is on) and a steady visual (the weather pill; the EDGE chevrons). E6-2 is fixed in substance.
  - RUN. no longer shrinks and then jumps sideways (E6-1, part 1). Its mode is now chosen once per showing.
  - The playtest kit is much stronger. Every one of the owner's ethics requirements is present in the text (table below), and nothing in the kit claims that a session has happened.
- **What pulls the score down:**
  - **E7-1 (major): the new caption placement ignores the HUD's CSS zoom.** At any UI scale other than 1.0, the caption box is placed `scale ×` lower than intended. That is the 150 % "large text" setting, and also default settings on 1440p and 4K displays, where `autoUiScale` is 1.33–1.6. The caption is pushed partly or wholly below the bottom of the screen, or (in the other branch) onto the skier's body. The E6-3 fix makes the problem it was meant to solve worse, and only for the players who most need captions. No test sees it. In the `learn` and `foreshadow` phases, no placement is applied at all, and the caption still lies across the skier at UI 1.5 (measured). The zoom part was fixed in `e898b98` after this review began (addendum).
  - At UI 150 %, RUN. is still smaller than at UI 1.0, and can now shrink to a 44 px floor (E7-2).
  - Every new a11y test this round is a source-text regex or a constant check. None observes behaviour (E7-3). That is how E7-1 passed.
  - Round-6 items 22 and 23 (FRONT_QUIET, mid-cinematic RCM toggle, the Difficulty note at UI 1.5) were not touched.

## Findings: Part 1 (accessibility changes)

### E7-1 (major; accessibility, regression): `placeCaption` writes screen pixels into a zoomed element, so at UI ≠ 1.0 the caption lands below the screen or on the skier

**The code.**
- The HUD is a child of `.ui`, which has `zoom: var(--ui-scale, 1)` (`src/ui/styles.css:160`; `App.ts:118-127`; `--ui-scale` = player size × `autoUiScale`, `App.ts:181`).
- `fitRun` knows this: it writes `top / scale` (`Hud.ts:268-284`).
- `placeCaption` (`Hud.ts:228-240`) does not:
  - It computes `feetY`, `headY` and `innerHeight` in screen px. It reads `h` with `getBoundingClientRect()`, which Chrome returns in screen (zoomed) px.
  - It then writes `el.style.top = feetY + 14 px`, or `headY − 14 − h px`, unscaled. Inside the zoom, that is multiplied by the scale.
- `GameSession.updateHud` calls it on every frame of the `chase` and `free` phases (`GameSession.ts:1400-1408`).

**Measured.** In Chrome 153 (`/tmp/r7/e2e/zoom.mjs`), inside `zoom: 1.5` at 1280×720, an element given `style.top = 464px` lands at screen y **696–740**, partly below the 720 px viewport. Its `getBoundingClientRect().height` is 44, already zoomed. This is exactly the arithmetic `placeCaption` performs. (The in-game chase run I started for this ran on the fixed build. See the addendum.)

**What it means for players** (from the code; the skier's feet sit at about 0.62–0.67 of the screen height in the hand-off logs):
- **UI 150 % at 720p.** Feet ≈ 450–480 px, so the "below the skis" branch is taken (464 + 14 + 60 ≤ 662). The box is written at 478 and drawn at about 717: **off the bottom of the screen.**
- **Default settings at 4K** (scale 1.6). Feet ≈ 1,430 px, so the box is written at 1,444 and drawn at about 2,310 of 2,160: **the caption is invisible.**
- **1440p** (scale 1.33). It is drawn about 300 px lower than intended, into the bottom HUD band.
- **The "above the helmet" branch.** For example, head at 362 with h = 60 gives a written top of 288, drawn at 432 at UI 1.5. That is **between the helmet and the skis, on the skier**: exactly what E6-3 asked to prevent.
- **Hints are affected too.** `.hud-caption.hint` is the channel meant to show *with captions off* (W-102's own rationale in round 6), and it goes through the same element.

**Part of the play still gets no placement at all.**
- `placeCaption` runs only in `chase` and `free` (`GameSession.ts:1400`, `playingView`). In the other two play phases, `learn` (the tutorial stretch) and `foreshadow` (the run-in to the cave), `resetCaptionPlace` keeps the stylesheet position.
- Measured in the game at UI 1.5, 1280×720 (`/tmp/r7/e2e/cap2.spec.ts`, production build `68f200a`):
  - `learn`: caption box y **457–505**, skier helmet 351–364, skis 517–524;
  - `foreshadow`: a two-line caption, box y **416–505**, helmet 399–435, skis 519–526.
- So in both phases the caption lies **across the skier's body**, exactly the round-5/6 geometry of E6-3. (The box is measured whether or not text is showing; the stylesheet position is what any caption gets there.)

**Why no test caught it:**
- `w103_a11y.test.ts:41-50` only regex-matches that `placeCaption(headY: number, feetY: number)` exists and is called.
- `a11y.spec.ts` never measures the caption's box. The commit message says "a11y.spec samples the whole 2 s RUN. window", which is true, but it says nothing about captions.

**What would fix it:**
- Write `top / scale`, as `fitRun` does.
- Apply the placement in every controllable phase (`learn`, `free`, `foreshadow`, `chase`).
- Clamp the box to `[8, floor − h]` in screen px.

**How to verify:** in `a11y.spec`, at UI 1.0 and 1.5 (and one 2560×1440 viewport, scale 1.33), show a caption during play and assert two things: its glyph box lies inside the viewport, and it does not overlap `skierScreen()` from head to feet.

### E7-2 (minor; accessibility): at UI 150 %, RUN. is still about half the size of UI 1.0, and can shrink to a 44 px floor that does not guarantee clearance

**Fixed:**
- The shrink-then-jump is gone. `runFit` is decided once per showing (`Hud.ts:249-277`), reset on each hand-off (`GameSession.ts:834`), and afterwards the size only falls (`Hud.ts:287`).
- The e2e now samples 12 points across 2 s (`a11y.spec.ts:72-104`), with assertions on a non-growing height and a sideways step under 40 px. That would have caught round 6's jump.

**Remaining:**
- **RUN. is smaller at UI 150 %.** At 1280×720 and UI 1.5, by the stylesheet and `rearInsetRect`: inset bottom ≈ 281, so `top` ≈ 289. With helmet ≈ 362, room ≈ 59 px against a natural glyph box of ≈ 134 px. So `fit × scale` ≈ 59 px, just over the 57.2 px threshold for "top" mode, and the starting size is 0.92 × fit ≈ 54 px on screen. At UI 1.0 it is about 82 px.
  - The player who asks for larger text still gets a RUN. about two-thirds the size, now smaller than round 6's 72 px.
  - E6-1 explicitly asked not to shrink below the UI-1.0 size at 150 %.
- **The floor.** `Math.max(44 / scale, …)` (`Hud.ts:287`) holds the size at 44 px even when `need` is smaller. If the camera settles more than the 30 % margin allows, RUN. then overlaps the helmet. The decision rests on a margin, not on the known settled head position.
- **A permanent shrink.** In "top" mode, `Math.min(fs, fit * 0.92)` makes RUN. 8 % smaller even when there is plenty of room (`Hud.ts:277`). This is cosmetic.
- **The test is weaker than the round-6 acceptance:**
  - it requires `bottom ≤ headY`, with no 8 px margin;
  - it requires a glyph height above 40 px, with no "not smaller than at UI 1.0";
  - it uses a single viewport (1280×720), with no 1366×768 or other aspect;
  - the "beside" branch is never forced.

### E7-3 (minor, but it is why E7-1 shipped; test strength): every new a11y test is a source regex or a constant check

| Test | What it asserts | Would it fail if the behaviour broke? |
|---|---|---|
| `storm_build_cue.test.ts:30-38` | The strings `this.audio.playCue('blizzard-build'`, `this.rumble?.(`, `STORMS STRONGER` and `const bt = …` occur in the source | No. They could be unreachable, mis-ordered, or rumble with 0 intensity. Round 6's E6-2 "verify" asked for a session-level test with captions off and the soft line busy. None exists. |
| `edge_warning.test.ts:15-23` | The method body contains `setEdge(`, `playCue('edge-updraft'`, `rumble?.(` and `envCaption(` | No. The comment "the sound and rumble fire at a lower level than the caption" is not asserted. |
| `edge_warning.test.ts:30-34` | `setEdge` contains no `sin(` or `performance.now` | Barely. It does not cover the opacity driven by lateral velocity (below). |
| `w103_a11y.test.ts:41-50` | `placeCaption` and `resetRunFit` exist and are called | No. E7-1 passes. |

- A behavioural test is cheap here. `GameSession` already runs headless in unit tests: for example, step a Whiteout Hard Standard session past the build step with `settings.captions = false` and a stub `rumble` and `audio`, then assert the pill text, the cue and the rumble call. For the edge, place the skier 6 m from `ridgeRimX` and assert `setEdge` level > 0.5, the cue and the rumble.

### E7-4 (minor; accessibility design): the edge and build-up warnings: what works, and the rough edges

**Works:**
- **Without captions:**
  - The edge has HUD chevrons. They are steady text (`‹‹ EDGE` / `EDGE ››`), in `#ff5a3c` with a dark shadow, at the screen edge, `aria-hidden`, with a 0.25 s opacity transition (`styles.css:256-258`; `Hud.ts:215-221`).
  - The edge also has a positional updraft cue from the rim (`storm.ts:47-58`).
  - The build-up has the orange pill `STORMS STRONGER ▲` / `STORMS FIERCEST ▲▲` for 6 s, and `▲` appended to front pills for the rest of the run (`GameSession.ts:1305-1309`).
  - The rumble goes through `App.ts:599-600`, so the **Controller vibration** setting is respected.
- **Captions:** the edge caption is throttled to one every 20 s (`EDGE_WARN.captionEvery`). The sound and rumble come every 2.2 s at most. Nothing flashes, so Reduce Flashes needs nothing.
- **Clutter.** On every shipped Whiteout Classic course (Sprint and Standard, Normal and Hard), the racing line never comes within 22 m of the rim: the minimum is **43.2 m** on Sprint and **32.4 m** on Standard (`/tmp/r7/vt/edge_dist.test.ts`). The warning therefore fires only when a player leaves the line toward the drop. It will not nag on a normal descent.
  - The flip side: a playtest participant on the line may never trigger it, so the playtest cannot be expected to validate it.
- **Reduce Weather.** The edge's reach grows with `weatherAudio().storm` (`GameSession.ts:1364-1365`). The warning is not a weather effect, so it is right that Reduce Weather does not weaken it.

**Rough edges:**
1. **The chevron's opacity follows lateral velocity**: `0.55 + 0.45 × toward` (`GameSession.ts:1367`), smoothed at `dt × 6`. A skier carving near the rim sees the marker swell and fade on each turn. That is a slow pulse (about a 1–2 s period), not a flash, but it is motion in the periphery for Reduce Flashes users. Under `A11Y.reduceFlashes`, hold it at the distance term.
2. **The build-up sound is the same `blizzard-build` cue as an incoming storm front** (`GameSession.ts:510` vs `1317`). It also comes from straight ahead and above, rather than from a side. A player who has learned "this sound = a storm cell is coming" hears it with no cell arriving. The pill text disambiguates, but only for a player who looks. A distinct cue, or a caption-independent HUD word, would be cleaner.
3. **The edge rumble is weak-motor only, 70 ms at 0.35** (`GameSession.ts:1376`). That is close to the drift-plough rumble (`0, 0.25 × effect, 45`, `GameSession.ts:706`), so by touch alone the two are hard to tell apart. Not testable by me.
4. **The rim rope is a `THREE.Line`** (`scenery.ts`, `RIM_ROPE`). WebGL draws it 1 device pixel wide on every platform, so at 4K it is a hairline. Treat it as decoration, not as an accessibility channel.
5. **`setEdge` rewrites `textContent` and toggles classes on every frame**, even at level 0 (`Hud.ts:215-221`). Harmless, but it is DOM churn on the HUD.

### E7-5 (minor; carried): round-6 items 22–23 untouched

- There is no test referencing `FRONT_QUIET`.
- There is no mid-cinematic Reduce Camera Motion toggle test.
- There is no Difficulty-note fit test at UI 1.5 (work order items 22–23; `git diff --stat adc28b1 HEAD -- tests`).

### Cinematic accessibility stability: no regression found

- `adc28b1..HEAD` changes no cinematic camera, flash or caption path.
- `stormCave.ts` changes only the brow-scan slicing.
- `FollowCamera.ts` adds `CAMERA_DROP`, which is off by default, enabled only by the debug prototype E, and gated by `!this.reduceMotion`.
- `GameSession.ts:1392` still reads `reduceCameraMotion` live.
- Lamps keep `LAMP_CALM` under Reduce Flashes, because `makeLampMat` is the same shader moved into a method.
- I did not re-run the cinematic e2e suites.

### Addendum: the E7-1 fix in `e898b98` (seen after this review began)

**What the fix does:**
- `placeCaption` now passes the scale to a pure `captionTop(headY, feetY, h, viewH, scale)` (`Hud.ts:525-531`).
- `captionTop` divides by the scale and clamps the box to the viewport.
- `tests/unit/caption_place.test.ts` checks the drawn box (the written top × the zoom) against the viewport and the skier at six viewport/scale pairs. It fails on the old formula. **7/7 tests pass** (I ran it).

**Measured in the game on build `9ca21ba`** (UI 1.5, 1280×720, chase after the hand-off), four samples:

| Sample | Written top | Drawn box (y) | Skier helmet → skis (y) |
|---|---|---|---|
| 1 | 341.7 px | 513–601 | 373–499 |
| 2 | 344.8 px | 517–606 | 371–503 |
| 3 | 340.2 px | 510–599 | 363–496 |
| 4 | 330.3 px | 495–584 | 348–481 |

- In every sample the box is below the skis and inside the screen. **The zoom part of E7-1 is fixed.**

**Still open at `9ca21ba`:**
- `playingView` is still `chase || free` (`GameSession.ts:1404`), so in `learn` and `foreshadow` the caption is still drawn across the skier at UI 1.5. These are the measurements above.
- The new test exercises the pure function with the zoom modelled. No browser test measures the DOM box.
- The fallback branch, where neither below nor above fits and the clamp may then land on the skier, is not covered.

## Findings: Part 2 (human playtest kit)

### E7-6 (minor; protocol and data integrity): the assisted demonstration can discard the participant's consented log

- §6 says "Open the build with `?debug` added" (`WHITEOUT_PLAYTEST.md:93`). The facilitator packet downloads the log only at the Close step, 0:44, which is *after* T7 at 0:35 (`FACILITATOR_PACKET.md:28-30`).
- The log lives only in page memory (`playtestLog.ts:7-8`; `App.ts:341-358`). Editing the address bar therefore discards the participant's whole log.
- This falls systematically on the participants who did not win, who are mostly novices. The demo's own log (`?debug&playtest`) could then be the only file saved as `P<n>.json`.
- **Fix:** "Press Ctrl+Shift+L *before* T7; open the demo in a new tab; save its log as `P<n>-demo.json`." Add that name to the ignore rules and the guard (`P\d{1,2}\.json` does not match it).

### E7-7 (minor; consent consistency): the retention and access wording differ between the consent statement and `PRIVACY.md`

- **Retention.**
  - The consent says recordings are "deleted within 90 days" (`WHITEOUT_PLAYTEST.md:61`).
  - `PRIVACY.md:7-12` says "until 90 days after the last session".
  - For the first participant of a series run over several weeks, these differ. State one rule, in the participant's terms ("within 90 days of the last session, and no later than <date>").
- **Access.**
  - The consent says material is "kept privately by the project owner".
  - `PRIVACY.md` gives access to "the analyst" and to "anyone the owner authorises".
  - Name the analyst role in the consent.

### E7-8 (minor; leakage safeguards): the ignore rules and guard miss recordings and are tree-based, not index-based

- **Recordings.** `.gitignore:14-24` covers JSON logs, `*.session.md`, `*.consent.*` and three private folders. It does **not** cover the most identifying material, recordings (`*.mp4`, `*.webm`, `*.mov`, `*.mkv`, `*.wav`, `*.m4a`, `*.mp3`), anywhere under `docs/playtest/`.
- **The guard** (`playtest_privacy_guard.test.ts:14-29`):
  - walks only `docs/`;
  - skips any folder named `private` or `sessions` under a path containing `playtest`. So a file force-added there (`git add -f`) is tracked **and** skipped.
  - Its header claims "no such file is tracked", but it never consults the git index. `git ls-files docs/playtest` against an allow-list of the five public files plus `RESULTS_*.md` would be both stricter and simpler.
- CI does run it: `ci.yml:18` runs `npm test`, which is `vitest run` (`package.json:10`).

### E7-9 (minor; code): `runStarted` no longer resets the sample clock

- In `adc28b1`, `runStarted` ended with `this.sinceSample = Infinity`, so each run's first sample was taken at once.
- `13fdb86` inserted `assisted()` above that line. The reset now belongs to `assisted()` (`playtestLog.ts:69-73`), and `runStarted` (`:60-67`) no longer has it.
- A run's first 1 Hz sample can now be up to 1 s late. That loses the start-of-run state the analyst compares with the simulator.
- `playtest_log.test.ts` does not check it.

### E7-10 (minor; bias in wording): mild priming in T2 and two questionnaire construct mismatches

- **T2.** "Was there anything about the conditions … you noticed?" On a ski slope, "conditions" means snow and weather. "Did anything warn you before it happened?" presupposes an event that needed a warning (`WHITEOUT_PLAYTEST.md:80`; `FACILITATOR_PACKET.md:24`).
  - The kit is otherwise careful not to mention weather.
  - Prefer "Tell me about the run. What did you notice?" followed by "Was there anything you saw coming, or anything that surprised you?"
- **Q6** asks how the pressure *varied*, but its scale (none at all … constant) measures *amount*. A participant cannot express "it rose and fell". Ask about the amount, or ask an open question about when it peaked.
- **Q2** ("things outside your control decided the outcome") is labelled "frustration". It measures perceived control or luck. Relabel it.
- **Q1** has no "skip if never caught or close" note, unlike Q8 and Q9.
- **Reduce Weather Effects** offered at screening changes exactly the cues T2 and Q3 study. The results template does not ask for T2/Q3 to be reported separately for participants who had it on. Add a line.

## Part 2: requirement-by-requirement

| # | Requirement | Where | Status |
|---|---|---|---|
| 1 | Only anonymised summaries in the public repo | `PRIVACY.md:5-14,32-43`; protocol §9 (`:129-135`); `RESULTS_TEMPLATE.md:3` | Met |
| 2 | Consent records, participant IDs, raw sheets, recordings, telemetry exports and unredacted quotes kept outside the repo, in a private, access-controlled store | `PRIVACY.md:5-16`; protocol §3 `:64`, §8 `:124-127` | Met in policy. Safeguards partial: recordings not ignored, guard not index-based (E7-8) |
| 3 | Consent says aggregate de-identified results may be published | protocol `:54`; `PRIVACY.md:29` | Met |
| 4 | Separate opt-ins for video, audio, telemetry | protocol `:56-59,63`; sheet `:10-13` | Met. A = screen + game audio, B = voice, C = log; each recorded separately |
| 5 | Deletion period and right to withdraw | protocol `:61,65`; `PRIVACY.md:26-30` | Met. Wording inconsistency (E7-7) |
| 6 | Session exports never committed automatically | `PRIVACY.md:24`; `App.ts:341-358` (Blob download only; the only network call is `fetch('build-info.json')`) | Met |
| 7 | Adults 18+ | protocol `:28-29`; packet `:17` | Met. Age itself not recorded |
| 8 | Non-diagnostic screening | protocol `:44-48` | Met |
| 9 | Reduced motion / flash / weather options | protocol `:46,88`; packet `:18` | Met. Analysis split missing (E7-10) |
| 10 | Stop or skip without penalty | protocol `:52,75`; packet `:46` | Met |
| 11 | No medical histories | protocol `:47`; packet `:42`; sheet `:14` | Met |
| 12 | 6–8 participants | protocol `:27,33-42` | Met (P1–P7 plus optional P8) |
| 13 | Weather features not prompted | protocol `:68-69,80`; packet `:23,39` | Largely met. "Conditions" and "warn you" are mild primes (E7-10) |
| 14 | Victory task optional; assisted demo labelled and never counted as a win | protocol `:85,90-97`; sheet `:37`; results `:50-52`; `playtestLog.ts:24-25,60-73`; `App.ts:366,1102` | Met. Log-loss risk (E7-6); sample-clock regression (E7-9) |
| 15 | Real GPU and audio | protocol `:21-24`; packet `:8`; results `:12` | Met |
| 16 | Build SHA and srcHash recorded | protocol `:20`; packet `:7`; sheet `:15`; results `:8`; the log's `build` field (`App.ts:344`) | Met |
| 17 | Neutral questionnaire | protocol §7 `:99-116` | Largely met (bipolar, anchored). Q6/Q2 construct mismatches (E7-10) |
| 18 | Observations separated from interpretations | sheet `:27-29`; results `:17,47`; protocol `:136` | Met. The results "Notes" column under Observations is ambiguous; say "observed only" |
| 19 | Individual scores not presented as statistically representative | protocol `:133`; results `:15` | Met |
| 20 | Facilitator packet and private session-sheet template | `FACILITATOR_PACKET.md`; `SESSION_SHEET_TEMPLATE.md:3` | Met |
| 21 | No results populated; no claim that sessions occurred | protocol `:3`; `RESULTS_TEMPLATE.md:1,3` (blank); no `RESULTS_<date>.md`; grep of `docs/` and `README.md` finds no such claim | Met |

**Other leak or bias checks:**
- **The log's contents.** Settings are allow-listed (`playtestLog.ts:33`: no seed text, no bindings), and no machine data is collected. The download name is `playtest_<ISO time>.json`, which the ignore rules cover; Chrome's duplicate suffix `(1)` still matches.
- **The visible "Playtest log on" tag** (`App.ts:345-348`) is good practice.
- **Raw material is barred from AI conversations** (`PRIVACY.md:16`; `FACILITATOR_PACKET.md:43`).
- **The facilitator role** excludes the developer and the AI reviewers from raw material (protocol `:5,72,138`).
- **Small residual risk:** publishing exact session dates with n = 6–8 in `RESULTS_TEMPLATE.md:7`. A month is enough.

## Score

**QA and accessibility: 8.0/10** for `68f200a`, the round-7 tree as briefed.
- **What earns it:**
  - Both storm warnings now reach a player with captions off, through sound, rumble and steady HUD text. Nothing new flashes. The cinematic Reduce Motion and Flashes paths are unchanged.
  - The playtest kit meets all 21 ethics requirements in substance.
- **What withholds 9:**
  - The new caption placement ignores the HUD zoom. It pushes captions off-screen or onto the skier at UI 150 % and on 1440p/4K displays (E7-1, major).
  - RUN. is still smaller at 150 % than at 100 %.
  - Every new a11y test reads source text rather than observing behaviour, so these defects pass the suite.

**At `e898b98`/`9ca21ba` I would put it at about 8.5:**
- The off-screen caption is fixed, and fixed with a test that would catch it.
- Still open: the caption across the skier in the `learn` and `foreshadow` phases at UI 150 %, RUN. at 150 % smaller than at 100 %, the source-regex tests for both storm warnings, and round-6 items 22–23.

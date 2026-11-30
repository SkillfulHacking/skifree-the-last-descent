# Whiteout Ridge, round 6 consolidation (frozen source `adc28b1`)

**Result: FAIL.** Seven of the eight owned categories are below 9. Only Cinematics reached 9.

| Owner | Category | R5 | **R6** |
|---|---|---|---|
| A | 1 Visual art direction | 6 | **6.5** |
| A | 2 Environmental uniqueness | 6.5 | **7.0** |
| B | 3 Skiing and hazard mechanics | 8 | **8.5** |
| B | 4 Difficulty and fairness | 8 | **7.5** |
| C | 5 Cinematics | 8.5 | **9.0** |
| D | 6 Performance and stability | 8 | **8.5** |
| E | 7 Accessibility and controls | 8.5 | **8.7** |
| F | 8 Overall player experience | 8 | **8.4** |

PR #9 stays a draft. It is not merged or deployed. Release needs all eight at 9 or above, plus the owner's explicit final approval.

**How the reviews were run:**
- Six reviewers wrote six reports (`REVIEW_{A_art,B_physics,C_cinematics,D_tech,E_qa,F_critic}.md`). Every score above is as written by its owner. Nothing was adjusted, averaged or re-asked.
- No reviewer was given an expected score.
- F did not read the other round-6 reports or the blind reads.
- All six reviewed `adc28b1` from a copy of the tree in `/tmp/r6rev`.
- An environment restart interrupted the run.
  - Reviewer B's first run finished and wrote its report.
  - A second B launched as a replacement was stopped before it had written anything.
  - The report kept is the first, complete one.
- They are model reviewers, not human playtesters. Nobody judged motion at frame rate, audio or rumble. GPU time is unmeasured.
- **The human playtest required by ruling 3 has not been run.** F and E state that category 8 cannot reach 9 without it.

**Security:** D verified the SonarCloud Quality Gate on `adc28b1` read-only. It passes with 0 new issues and 0 hotspots, and nothing was suppressed or excluded. W-087 → VERIFIED. Gitar shows 11 of 11 findings closed, and none was dismissed.

**Gate state when the reviews were written:**
- **On `adc28b1`:** tsc, build and unit (581/581) were done. The browser suites were still running after an environment restart. Their results are appended to `candidate/e2e/gate_summary.log` and to the end of this file.
- **On `e0066df`:** the full browser suite passed 40/40. It differs only in the playtest-log allow-list.
- **The reviewers (C6-7, D6-7, E, F6-7) correctly noted** that `CANDIDATE.md` described the `adc28b1` suite re-run before the log showed it.

## Scores in context (owner in bold, others low confidence)

| Category | Owner | Others (lc) | Main reason it is not 9 |
|---|---|---|---|
| 1 Art | **6.5** | 7, 7.5, 6.5 | The drop is inferred in clear weather and invisible in storm (A6-1). The cloud deck reads as smoke or water (A6-2). The spires read as slabs (A6-3). The prototypes were not materially different (A6-7). |
| 2 Uniqueness | **7.0** | 7, 7.5, 6.5 | Every frame is a trough between a wall and a lip. The cloud deck pulls it toward Fjord's identity. |
| 3 Mechanics | **8.5** | 6, 7.5, 8, 7.5 | The build-up cue is caption-only (B6-6, E6-2). The drift rows are hard to see in storm (F6-3). W-059 is open. |
| 4 Difficulty | **7.5** | 8, 8 | Classic Hard Sprint is now lost in Fjord and Whiteout, and the README misreported it (B6-1). Flawless runs are lost by every technique (B6-3). Whiteout Hard Sprint is above its band. Hard rates rest on a perfect-foresight snowball dodge (F6-5). |
| 5 Cinematics | **9.0** | 8, 8 | Gate met. Minor: no capture of the lighting-pop transition, a faint and faceted beam, the lantern hang axis. |
| 6 Performance | **8.5** | 8, 7, 7.5, 7.5 | 7 gross links against ≤ 2. Frames over 16 ms. The storm-cave dressing slice is 17 ms with no absolute test. The Low inset pass is unmeasured. The window misses per-cave re-links (D6-1..4). |
| 7 Accessibility | **8.7** | 7.5, 8, 8, 6.5, 8.5 | RUN. fits by shrinking and then jumping, and the test sees one frame (E6-1). The build-up cue is lost with captions off (E6-2). The caption covers the skier at UI 150% (E6-3). Playtest consent and repository publication conflict (E6-5). |
| 8 Overall | **8.4** | 6, 8, — | The view does not say "ridge" (F6-1). In storm the player navigates by signs alone (F6-3). The ending's storm-to-shelter contrast does not read (F6-4). Hard is not shown to be honest for humans (F6-5). The hidden catch-up still ships (F6-6). No playtest (F6-8). |

## What round 6 verifiably fixed
- **W-100:** flank shading is on the drop side only (A verified it in code and frames).
- **W-104 / C5-1, C5-2, C5-3:** the welcome beat frames the skier; the set-up frames the tucked skier above the bar; the beam has falloff. Strict evidence passes with and without RCM (C).
- **W-102 Normal:** catches no longer cluster at the finish (B: 0 of 8 near the line; F: a clean expert is caught 0/26 on Normal, and the median regain after a crash is about 97 m).
- **The gentle-ground cap is sound and within ruling 2** (B, D). Watch/skip parity holds.
- **W-087 / SonarCloud:** green by real fixes (D). The Gitar findings are closed in code with tests.
- **Ruling 1:** the labels are numerically honest (B, E, F). Wording nit: "about Normal pace" for +2.96% (B6-5).
- **Settings:** RCM on the inset lens, the controller-Start pause and first-time Escape (E).

## Themes (merged Major findings)
1. **Classic Hard Sprint regression (B6-1).** The 1.00 → 1.02 pace change loses Classic Hard Sprint in Fjord and Whiteout with 0 crashes. B measured it as won at 1.01. The README claim was wrong; it has been corrected.
2. **Clean losses on Hard (B6-3).** Alpine Hard Standard is lost on 6/24 held-out courses by all four techniques with no crash. Two of them are on 8–11° basins, where a turning skier can't match the Yeti's straight-line tucked terminal speed. Whiteout Hard Standard is lost on 8/11 B-retried courses by all techniques.
3. **Hard measured with superhuman drivers (F6-5).** The model drivers dodge snowballs with perfect foresight. A weather-reader driver without that foresight wins 7/13 Sprint and 3/13 Standard on Hard.
4. **The ridge does not read (A6-1, A6-2, A6-3, F6-1, F6-3).** In clear weather the edge rates 5–6/10 and is only inferred. In storm it rates 1–3/10, and there is no feedback before the crash. The cloud deck reads as smoke or water. The spires read as slabs.
5. **Ending contrast (F6-4).** The searchlight beat plays under a clear dusk sky, and the "storm breaks" shot is hazier than the one before it.
6. **Performance targets (D6-1..D6-4).** Links, frames over 16 ms, the dressing slice and the Low inset are all unmet or unmeasured.
7. **Owner-gated (B6-2, F6-6).** The rejected hidden catch-up still ships, pending the owner's choice of replacement after the playtest.
8. **No human playtest (F6-8).**

**Process lesson:** the gate moved the SHA three times:
- once for a menu-copy collision (twice in succession);
- once for the Gitar findings, which were read only after the first browser pass.

Round 7 should read Gitar and Sonar before freezing, and should keep `CANDIDATE.md` claims behind the logs.

## Gate log on `adc28b1` (completed after the reviews)
All results are in `candidate/e2e/gate_summary.log`:
- tsc and build exit 0;
- unit 581/581;
- **browser: all 12 specs, 40 tests, pass on their first run.**

The suite ran in three segments:
1. menu, a11y, cave_history and cave_skip;
2. game, migration, poles, progression, release, scenic and whiteout;
3. whiteout_rerun.

The breaks between segments were environment and session interruptions. Each spec ran once, in full, on the same build (`dist/build-info.json` gitHead `adc28b1`, srcHash `82feb4eef8561bcf`).

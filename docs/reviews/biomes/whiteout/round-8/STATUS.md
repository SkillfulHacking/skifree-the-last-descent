# Round 8: status (no candidate SHA, no freeze)

**Branch:** `pass5-whiteout`. Draft PR #9, **not merged, not deployed.**
- No six-reviewer round was run (owner instruction).
- Previous reviewer scores are unchanged and are not restated as new results.
- Every figure below comes from simulations, measurements or model reviewers. **None comes from a human player.**

## Owner items

### 1. Hard: fair, achievable victory

**Keyboard full tuck in Whiteout** (`balance/r8/TUCK.md`):
- The round-7 loss came from one blizzard gust at about 650 m on the Classic Sprint. It knocks anyone more than half
  tucked above 17 m/s.
- The round-7 keyboard drivers lacked the 0.45 s gust anticipation that the expert driver had.
- With keyboard-style steering (pulse taps through the game's ramp) and that anticipation:
  - the tuck-holder wins 12/12;
  - the tapper wins 10/12 at 0.25 s reaction and 5/12 at 0.5 s.
- Removing the turn penalty or the tuck wind-slip changes nothing, so turning and steering are not the cause.
- The tradeoff is now communicated before the gust: a **stance warning** (icon, sound, caption; `gustWarning.ts`,
  test `gust_warning`).
- Full tuck is not universally optimal: in Alpine and Fjord no technique dominates.

**Whiteout Hard proposal** (`balance/r8/README.md`):
- The only lever that moves Hard without touching Yeti speed is longer storms, which make exposed ground cost speed.
- On held-out courses this lowers skilled Standard from 79–91 % to 58–66 %. Sprint barely moves.
- It also makes Classic Hard Sprint unwinnable for a clean skier who doesn't take the lee, so the profile
  (`STORM_HARD`) stays **off**. Whether to teach the lee as the expected strategy is an owner decision.

**W-110 (new, production defect):**
- One held-out Whiteout Hard Sprint course (R7V-24) is lost by every simulated skilled policy with zero crashes.
- That includes a near-perfect snowball reader.
- Cause: a short Yeti start gap, no pace margin, and snowball hits deciding the chase.
- Diagnosed, not fixed. Three remedies are listed for evaluation.

### 2. Ridge: new composition (`art/COMPOSITION.md`, `art/BLIND_R8.md`)

**Composition:**
- Cross-sections with camera sight lines show the production piste hides the drop: the limiting line is 2.9°
  *above* the horizon.
- The minimum extension is a crowned corridor (`ridge.crown`), which brings the limiting line to 17.9° below.

**Layouts:**
- Two new layouts, trough and gorge, are selectable in isolation with `?debug&layout=`.
- Each has captures for: clear, storm, closest approach, terrain view, and a 3 km performance run.
- Edge-probe crash rate: 1.0 % (production), 2.5 % (trough), 2.9 % (gorge). Gorge's airborne time near the edge
  is 4.7 s against a 4.9 s limit.

**Blind reads** (two fresh reviewers, not told about the cliff):

| layout | score | reading |
|---|---|---|
| gorge | 6.5/10 | — |
| trough | 5.5/10 and 5/10 | still reads as a trough |
| production | 4/10 (both) | rejected as "a fog field" |

**No layout is approved.** The next gorge iteration is listed in `BLIND_R8.md`:
- a lower, broken far side and a floor that comes into view;
- in-world storm beacons;
- no rocks on steep faces;
- slope-aware texturing;
- a gentler roll at the closest approach.

### 3. Pursuit (branch `r7-pursuit`, `balance/r8/PURSUIT_R8.md` there)

Fixed on the branch:
- terrain-paced ground speed, with a per-course mean equal to the legacy base;
- no stacking of speed boosts;
- quiet-cue state consistency.

Fresh A/B against current legacy:

| check | result |
|---|---|
| normal skilled play | unchanged |
| early crash on Normal: caught | 9 → 25 of 54 (worse recovery) |
| Whiteout Hard Standard expert win rate | 100 → 67 % |
| Hard peak Yeti speed | 25.5–28.7 m/s |

**Verdict: do not merge.** Reviewer B has not verified the branch.

### 4. Pilot playtest (`docs/playtest/PILOT.md`)

- **Status:** ready to run, with two people (one keyboard, one controller), facilitated by the owner.
- The in-game playtest log now records tuck, steering, rim distance, edge warnings, storm state and turn timing.
- **No pilot session has been run. No responses or ratings exist.**

### 5. Engineering

**W-105 shader links:**
- Mid-run links: **3 → 0** over 12 km of Whiteout High with both cinematics, and 0 over 1.6 km on Alpine and Fjord
  (`perf/README.md`).
- The same 12 km run still has 9 frames over 16 ms and one at 36.8 ms, so the frame target is not met.

**Frames** (12 km Whiteout High, 2 cinematics, before the link fix, for comparison):
- p99 8.6 ms;
- 8 frames over 16 ms out of 35,813;
- largest cave slice 15.3 ms.

**Low inset:** measured per pass. It is 27.5 % of frame time; High is 27.2 %.

**RUN.** is fitted once per showing (`runLayout`, test `run_layout`).
- The end-to-end check first **failed**: the shared title entry scale (0.96 → 1 over 1.2 s) grew RUN. by 4–6 px while it
  showed.
- RUN. now fades in at its fitted size. On the fixed build all 4 a11y e2e tests pass (`a11y/e2e_a11y.txt`).
- RUN. is steady through the window: 109 px tall at UI 100 % and 162 px at 150 %, below the inset and beside the
  skier at 150 %.
- Captions, the vibration setting and the controller Start behaviour pass in the same run.

**Timing tests:** stabilised (best of N, explicit timeouts).

**SonarCloud:** the quality gate fails on "Security Rating C on new code" (since 70a32a2). The issue list could
not be read from this environment, so the cause is **unidentified**. It needs someone to open the SonarCloud link
on PR #9.

**Gitar:** approved at 70a32a2.

## Blockers to a release candidate

1. The ridge composition (W-107): best layout 6.5/10, none approved.
2. The pilot and then the human playtest have not been run.
3. W-110: a held-out Whiteout Hard Sprint course is lost by every skilled policy.
4. Whiteout Hard is easier than the guideline, and the environment proposal breaks Classic for a clean, lee-ignoring
   skier.
5. The SonarCloud security rating, cause unidentified.
6. The pursuit redesign is not mergeable.

There is no credible path to 9/10 this round, so there is **no freeze and no candidate**.

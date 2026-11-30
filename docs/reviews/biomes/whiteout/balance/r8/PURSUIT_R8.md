# Round 8: the visible pursuit (states mode), fixes and a fresh A/B on current balance

**Branch:** `r7-pursuit`, kept separate from `pass5-whiteout`.
**Default:** `legacy`. Nothing here is in the release candidate. These are simulations of model drivers, not human players.

## Changes this round (after focused review B)

| Finding | Change |
|---|---|
| B7-9: own pace a flat 16.5 m/s; terrain and snow barely mattered | His running pace follows the ground: base + 0.35 m/s per degree of grade, capped by a tucked skier's terminal speed. Snow matters: powder ×0.88, packed ×1.04, ice ×0.97. The steep, off-piste and tree factors still apply. v3b scales the ground pace per course so that its mean along the line equals the legacy base pace, so the ground decides where he is faster on a course, not how hard a location is. (v3a, unnormalised, made the steeper Whiteout faster and Fjord slower; its expert data is kept as `states_v3a_expert.jsonl`.) |
| B7-10: Hard sprint peaks of 30 m/s (a sprint's effort and a lunge stacked) | A lunge tops up his extra speed to the lunge's own; it does not add to a sprint's. Hard peaks are now 25.5–28.7 m/s (the vmax column in `data/ab/SUMMARY.txt`). |
| B7-7: sprints chained | (round 7) A sprint cut short by the gap still earns the rest. |
| B7-8: the HUD dropped SPRINTING early | (round 7) The HUD shows the state while the sprint effort remains. |
| B7 minor: words and rumble on every sprint for a skier far ahead | The sprint caption and rumble come at most once a minute. The roar, gait, breathing and HUD come on every sprint. |
| B7-13: A/B on outdated balance | The branch is merged with `pass5-whiteout` (round-7 balance plus round 8), and the A/B is re-run on identical seeds. |

## A/B against current legacy

Setup:
- identical seeds (`CLASSIC` plus 12 R7A courses) on all three locations;
- Normal and Hard; Sprint and Standard;
- human snowball reactions.

Drivers:
- the expert;
- a keyboard player holding the tuck, and one tapping it (keyboard steering with a shared 0.45 s gust read, `balance/r8/TUCK.md`);
- a sloppy skier;
- the first-chase behaviours (tension: skilled, competent, slow arrival, cautious, poor route, early and late crash);
- Endless (CLASSIC plus 5 courses, 12 km);
- watch/skip parity.

Data is in `data/ab/`, with the table in `SUMMARY.txt`.

**Escapes, legacy → states:**

| Cell | Expert | Keyboard hold | Keyboard tap | Sloppy |
|---|---|---|---|---|
| Normal, every location and length | unchanged (100 %) | unchanged | unchanged | Whiteout Standard 75 → **42 %** |
| Alpine Hard Sprint / Standard | 75 → 75 / 42 → 25 % | 75 → 67 / 17 → 17 % | 58 → 58 / 17 → 17 % | ≈ 0 both |
| Fjord Hard Sprint / Standard | 67 → 75 / 42 → **67 %** | 67 → 83 / 33 → **83 %** | same as hold* | 0 both |
| Whiteout Hard Sprint / Standard | 100 → 83 / 100 → **67 %** | 100 → 83 / 100 → **58 %** | 83 → 83 / 83 → **58 %** | 17 → 17 / 0 → 0 |

\* The Fjord driver steers with its own squall reader, so the two keyboard techniques coincide there.

**First chase** (54 runs per behaviour; caught, legacy → states):

| Behaviour | Normal | Hard |
|---|---|---|
| skilled | 0 → 0 | 14 → 11 |
| competent | 6 → 5 | 38 → 44 |
| **early crash** | **9 → 25** (closest after the crash: 19 → 5 m) | 45 → 51 |
| late crash | 15 → 12 | 41 → 49 |
| poor route | 32 → 38 | 52 → 54 |
| slow arrival | 0 → 0 | 16 → 25 |
| cautious | 54 → 54 | 54 → 54 |

**Endless, 12 km, expert, caught of 6:**
- Normal: 0 → 0 everywhere;
- Hard: Alpine 5 → 5, Fjord 2 → 1, Whiteout 2 → **4**.

**Watch/skip parity:** identical in both modes (72 rows each, no differing groups).

## Verdict for this round: not a gameplay improvement yet; do not merge

- **No hidden catch-up.** No term depends on the gap except the stated state thresholds. The ground pace is a property of the course, the same for every player.
- **Recovery after mistakes is worse.** A crash early in the chase on Normal is caught 25 times in 54, against 9 under legacy. In states mode he is tracking at full pace when the skier falls, while legacy's gap terms happened to be low there. Before any merge, recovery has to be at least as good as legacy's. One option is to tie the state thresholds to what the player is told: a crash announced as giving him the chance to close, with a bounded closing state that cannot catch a skier who is back up within a stated time.
- **Difficulty shifts between locations and lengths.** Whiteout Hard Standard is harder (67 % and 58 % against 100 %), Fjord Hard Standard is easier (67–83 % against 33–42 %), and sloppy Whiteout Normal Standard is harder. The per-course normalisation fixed v3a's location bias for the mean pace, but not for sprint frequency: steeper, longer courses spend more time above the hunting threshold.
- **Reviewer B** has not yet re-verified this round. The owner's ruling needs that verification before any merge.

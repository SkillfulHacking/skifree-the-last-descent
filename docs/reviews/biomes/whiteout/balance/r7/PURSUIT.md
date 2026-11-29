# Round 7: a visible, bounded pursuit (owner ruling 1, option A)

**Branch:** `r7-pursuit`, experimental. **Not merged into the Whiteout release candidate.** The game's default stays `YETI.pursuit.mode = 'legacy'`. The new mode is `'states'`.

## 1. What the legacy pursuit does (measured)
These figures are the Yeti's settled speed on a 15° slope at Normal pace, holding a fixed gap (`data/legacy_terms.json`, `tests/sim/pursuitTerms.measure.test.ts`).

| Gap (m) | Own pace | + near term | + far term | Top-speed cap raised by | Speed (m/s) |
|---|---|---|---|---|---|
| ≤ 60 | 16.5 | 0 | 0 | 0 | 16.5 |
| 80 | 16.5 | 0.67 | 0 | 0 | 17.2 |
| 100 | 16.5 | 2.33 | 0 | 0 | 18.8 |
| 120 | 16.5 | 4.5 | 0.95 | 0.81 | 22.0 |
| 140 | 16.5 | 6.67 | 3.9 | 3.35 | 27.1 |
| 160 | 16.5 | 8.33 | 6.55 | 5.62 | 31.4 |
| ≥ 180 | 16.5 | 9 | 7 | 6 | **32.5** |

Two smooth functions of the gap add up to 16 m/s. A third term raises the top-speed cap by 6 m/s, from 27 to 33 m/s. Nothing tells the player, and there is no limit on how long it lasts: a skier 180 m ahead faces a Yeti running at nearly twice his ordinary pace, for as long as the gap holds.

## 2. The replacement: pursuit states

Here is how it reads to the player:

> The Yeti runs at his own pace: slower in deep snow, trees and off the piste, faster on steep ground. If you get far ahead of him (more than about 110 m) he **roars and breaks into a sprint**. You hear it and see him dig in, the HUD says **SPRINTING**, and a pad rumbles. He can only keep a sprint up for about 11 seconds. Then he is **WINDED**, slowing and panting for 6 seconds, and he needs another 8 seconds before he can sprint again. Once he is within about 35 m he is **closing**: back to his own pace, but close enough to **lunge**.

| State | Enters when | Speed | Leaves when |
|---|---|---|---|
| tracking | default | own pace (terrain, slope, trees, snow; × difficulty and location) | gap < 35 m → closing; gap > 110 m (and rested) → tell |
| tell (roar) | from tracking | own pace × 0.85 for 0.9 s | → hunting; gap < 70 m → tracking |
| hunting | after the tell | own pace + effort × 9 m/s × terrain. Effort ramps 0 → 1 at 0.9/s, so +9 m/s is reached after ~1.1 s | gap < 70 m → tracking / closing; after 11 s → winded |
| winded | after a full sprint | own pace × 0.94 for 6 s; effort falls at 0.6/s | → tracking (then 8 s rest before the next tell) |
| closing | gap < 35 m | own pace | gap > 50 m |
| lunging | the existing lunge (≤ 13 m, 0.75 s, cooldown 3.2 s) | + 7 m/s | lunge over |

**What is bounded:**
- The thresholds have hysteresis: in at 110 m and out at 70 m; in at 35 m and out at 50 m.
- The sprint has a stamina limit of 11 s, followed by 6 s winded and 8 s of rest.
- Effort changes at a limited rate, and the existing acceleration and braking limits apply unchanged.
- The gentle-ground cap (a tucked skier's terminal speed below 12°) applies in every state.
- The near and far terms and the cap rise play no part in this mode; a unit test pins this.

**Not used:** no teleport, no speed jump, no guaranteed near-catch, and no penalty or bonus based on how the player is doing. The only input is the gap, and the player is told about it.

**Tests:** `tests/unit/pursuit_states.test.ts` checks:
- tracking holds the ordinary pace;
- the tell → hunt → winded sequence, with the stamina limit;
- the hysteresis;
- the rate limits (no discontinuity);
- the gentle-ground cap while hunting;
- closing and lunging;
- that the legacy terms do not matter.

### Cues (presentation)

| Channel | What happens | Setting respected |
|---|---|---|
| Body | Hunting lowers the chest, pushes the head forward and opens the mouth. Winded raises the head, heaves the chest and pants. Both ease in over about 0.3–0.5 s (`animation.ts` effort and winded). | — |
| Sound | A roar at the tell. Breathing is faster, louder and heard from up to 176 m while hunting, and slow and heavy when winded (`yetiBreathTargets`). | volume |
| HUD | `YETI 140 m ▲▲ SPRINTING` in amber, `▽ WINDED` in cool blue. Colours are steady, with no flashing. | Reduce Flashes (nothing flashes) |
| Pad | A short rumble at the tell. | vibration |
| Words | "[the Yeti roars and breaks into a sprint]" and "[the Yeti slows, panting]" | captions |

Captions and rumble come **at most once every 25 s**. The roar, the body and the HUD always show the state. This keeps a long chase from filling up with notifications.

## 3. A/B against the round-6 baseline (identical seeds, the same harness)

**Setup:**
- 13 courses: Classic plus R7A-01…12.
- 3 locations × Normal/Hard × Sprint/Standard.
- Snowball dodging uses the human-plausible reader (0.6 s reaction, 25 % of marks unnoticed).
- Data: `data/ab_v1/` (v1 has no rest between sprints) and `data/ab_v2/` (with the 8 s rest).

**Whole runs** (`ab_v1/SUMMARY.txt`; wins and the same-seed flips between legacy and states):
- **Normal:** a clean expert, the keyboard tuck holder and the cautious keyboard driver win every course in both modes. The sloppy driver has the same results in both modes, apart from one flip each way on Whiteout.
- **Hard:** the two modes are within one or two courses of each other per cell (n = 12). States loses 1–2 more courses than legacy in Fjord and Whiteout Standard for the expert, and wins 1–2 more in Alpine Sprint. On 12 courses, neither difference is significant.
- **Peak Yeti speed:**
  - in legacy, up to **30.5 m/s** (the hidden 32.5 cap) on Alpine Normal Standard;
  - in states, never above own pace + 9: **26–28 m/s**, and always announced.

**First chase, by kind of player** (tension, 9 courses × 6 cells; `legacy_tension.jsonl` and `states_tension.jsonl`):

| Normal: caught / 54 | legacy | states |
|---|---|---|
| skilled | 0 | 0 |
| competent (sloppy turn every 12 s) | 6 | 6 |
| crash 5 s into the chase | 9 | 9 |
| crash 20 s in | 15 | 14 |
| poor route | 32 | 31 |
| cautious (brakes above 13 m/s) | 54 | 54 |

| Normal: median gap regained after a crash (m) | legacy | states |
|---|---|---|
| early crash | 91 | 83 |
| late crash | 49 | 64 |

- **Hard:** the same pattern in both modes. Skilled players are caught 18 (legacy) and 20 (states) times of 54. Mistakes are caught 43–54 times.
- **Endless** (whole runs to 12 km, expert, 6 courses per cell; `*_endless_ladder.jsonl`):
  - Normal: every run reaches 12 km in both modes.
  - Hard: caught at similar distances, with states slightly further on average.
- **Watch / skip parity** (`skip_*.json`): every skip moment gives the same chase state as watching the cinematic, in both modes.

## 4. Assessment and recommendation
- **What the measurements show.** The states pursuit reproduces the legacy chase's outcomes: who escapes, who is caught, and how much a recovery wins back. It does so while replacing a hidden curve of up to +16 m/s with a bounded sprint that the player is told about. A clean expert still escapes Normal, mistakes are still dangerous, and recovery still works. The late-crash regain is better.
- **What it has not shown.** Whether people find the sprint/winded rhythm satisfying, readable and fair. That is a human question. The simulator cannot answer it, and neither can a model reviewer.
- **Recommendation.** Keep the states mode on this branch and **do not integrate it into the release candidate yet**. Next:
  1. Reviewer B's focused check of this design and data.
  2. The human playtest. The cleanest test is to run the sessions on a build with `pursuit.mode = 'states'`, since the owner has chosen option A. The facilitator records which build was played (gitHead and srcHash).
  3. Only if both are positive, merge it and re-tune.
- **Known open points:**
  - On Normal, an expert who is far ahead sees the Yeti sprint in a cycle. The share of the chase he spends sprinting:
  - v1: 36–65 %;
  - v2 (8 s rest, the branch default): 33–46 % (`ab_v2c/SUMMARY.txt`, the same seeds against legacy).

  The v2 win rates match v1 within one or two courses per cell. The v2 first-chase numbers (`ab_v2/states_tension.jsonl`) match the table above. Normal: skilled 0, competent 6, early crash 9, late crash 14, poor route 31 and cautious 54 caught of 54. The median gap regained is 93 m after an early crash and 71 m after a late one.
  - The thresholds (110/70/35/50 m) and the sprint length are first choices, not tuned.

## After focused review B (round 7)

Focused review B recommended **not merging** this mode. Its report is filed on the main branch at `round-7/reviews/REVIEW_B_focused.md`.

Fixed on this branch, with tests that fail on the earlier code (`pursuit_states.test`):
- **B7-7:** a sprint cut short because the gap fell below `huntExit` skipped the rest, so sprints could chain (21.7 s of sprinting in 22.4 s). Any sprint that ends now earns the 8 s rest.
- **B7-8:** the HUD dropped SPRINTING while about 1.7 s of sprint effort remained. The HUD now shows the state the player feels (`shownState`): SPRINTING while more than 15 % of the effort remains.

Still open:
- **B7-9:** in this mode his "own pace" is a flat 16.5 m/s, slower on steep ground, and snow type plays no part. The owner's ruling requires terrain and snow to matter.
- **B7-10:** Hard sprints peak at 30.0 m/s (legacy 27.1). The 26–28 m/s quoted above is wrong for Hard.
- **B7-12 / B7-13:** the A/B data predate these fixes. They were run on the round-6 balance, not round 7's (keep 0.7, Fjord and Whiteout Hard ×1.00), and do not cover the keyboard drivers, Endless or skip/watch parity for v2. Both the A/B and the Classic test need re-running before any merge decision.
- The caption and rumble limit (25 s) is shorter than a full sprint cycle, so a far-ahead player on Normal is told every sprint.
- Whiteout Normal is closer under this mode: the competent driver's median closest gap is 18 m, against 32 m under legacy.

The mode stays experimental. The default remains `legacy`, and nothing here is in the release candidate.

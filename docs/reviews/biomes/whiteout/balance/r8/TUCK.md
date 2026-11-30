# Round 8, owner item 1: why the full-tuck keyboard player lost Whiteout Classic Hard Sprint

**The round-7 finding:**
- A keyboard player who holds the full tuck through turns won the Whiteout Classic Hard Sprint 1/20 times.
- A keyboard player who taps the tuck won it 19/20 times.

**Short answer: the cause is not the tuck's turning or its steering.** The Classic Sprint's first chase is decided by **one blizzard gust at about 650 m (t ≈ 44.6 s)**.

- **The gust rule.** A gust at 70 % or more of its strength knocks any skier who is still more than half tucked and faster than 17 m/s. The skier keeps 58 % of their speed, losing about 7 m/s (`hazards.ts`, W-014).
- **What the knock costs.** On this course the knock costs about 45 m of the first chase's lead, and the skier is caught at about 1.2 km.
- **Why the result depended on technique.** The round-7 harness gave the gust-reading anticipation (rise 0.45 s before the gust) **only to the progressive "expert" driver**. The keyboard drivers used an older, late rule: they rose only once the cell was already blowing at knock strength. The stance takes about 0.1 s to fall below half, so with that rule the knock check still sees a tuck of 0.51 at this gust, and every keyboard driver is knocked.
- **Why tapping did better.** With human snowball reactions adding randomness, the tapper had often already dropped the tuck for a steering correction at that instant. The holder never had.

These are simulations of model drivers, not human players. The pilot playtest (`docs/playtest/PILOT.md`) is where human behaviour is observed.

## What was measured

Every run is the Whiteout Classic course on Hard, with 12 human-reaction snowball seeds per cell unless noted. "Wins" means escapes. The data is in `data/tuck/`, summarised in `data/tuck/SUMMARY.txt`.

### 1. Traces at the deciding gust

These runs use the harness's prompt snowball reader, so they are deterministic.

| Technique | Outcome | Knocks | Where | Stance at the gust |
|---|---|---|---|---|
| progressive expert | won (closest 20 m) | 0 | — | the tuck eased through the preceding turn, then up before the gust |
| keyboard tap (old rule) | caught at 1.18 km | 1 | 647 m, t 44.64 | tuck 0.51, rising |
| keyboard hold 0.30 / 0.45 / 0.60 (old rule) | caught at 1.20–1.25 km | 1 each | 658 m, t 44.64 | tuck 0.51, rising |

The knock happens at the same moment (t = 44.64 s) for every keyboard technique. Before it, their speed, line and side-slip are almost identical to the expert's (`data/tuck/trace_knock_window.json`).

### 2. Turning and steering are not the cause (counterfactuals)

| Change (analysis only) | Holder's outcome at the gust |
|---|---|
| none | knocked at 658 m, caught |
| the tuck does not reduce steering authority (`tuckTurnPenalty` 0.5 → 0) | knocked at 649 m, caught |
| the tuck adds no crosswind side-slip (`SLIP_EDGE.tuck` 0.6 → 0) | knocked at 663 m, caught |
| the tuck has no drag advantage (control) | too slow to reach the gust; caught at 543 m |

There were no drift-row knocks. Corner visibility and drift-gap response play no part at this point of the course. Each technique's mean lateral error from the line is 3.3–3.7 m.

### 3. Real keyboard input and human reaction models

The keyboard driver (`whiteoutDriver` KEYS) works like this:
- Steering is a key. At each decision the player presses left or right for a tap whose length is the heading error divided by about 1.2 rad/s, then lets go.
- The key's value ramps as the game's own keyboard steering does (`Input.ts`: 9/s attack, 12/s release, 22/s reverse).
- The tuck is a key too: tap = drop it for any correction over 0.16 rad; hold = keep it through corrections up to 0.45 rad.
- "lead" is how early the player rises for a gust that can knock. It applies to every technique. "old" is round 7's late rule.
- "react" is the re-aim interval.

**Classic Hard Sprint, wins out of 12:**

| Technique | lead old, react 0.25 | lead old, react 0.5 | lead 0.2 s, react 0.25 | lead 0.2 s, react 0.5 | lead 0.45 s, react 0.25 | lead 0.45 s, react 0.5 | lead 0.8 s, react 0.25 | lead 0.8 s, react 0.5 |
|---|---|---|---|---|---|---|---|---|
| keys, hold the tuck | 0 | 1 | 11 | 11 | **12** | **12** | 12 | 12 |
| keys, tap the tuck | 0 | 0 | 2 | 0 | 10 | 5 | 11 | 5 |
| progressive expert (stick) | — | — | — | — | 12 | 12 | — | — |

**Classic Hard Standard, lead 0.45 s:**
- holder: 12/12 at react 0.25 and 9/12 at react 0.5;
- tapper: 11/12 and 4/12;
- expert: 11/12 and 5/12.

**Findings:**
- **Rising in time is the skill that decides this course.** With the late rule every keyboard technique loses. With 0.45 s or more of anticipation, holding the full tuck wins every Sprint run.
- **Holding the tuck is not the wrong technique on the Whiteout.** It is the stronger keyboard technique here, as long as the player rises for the gust.
- **Tapping has a cost:** every correction leaves the tuck, and that cost grows with a slower re-aim (5/12 at react 0.5).
- **Removing the tuck's steering penalty does not help the holder.** It made the holder slightly worse at react 0.5 (6/12 against 12/12): the penalty damps the keyboard's over-correction.

**Other locations** (`data/tuck/E_keys_alpine_fjord.jsonl`, lead 0.45; wins out of 12 at react 0.25 / 0.5):

| | Holder | Tapper | Expert |
|---|---|---|---|
| Alpine Sprint | 6 / 5 | 7 / 4 | 8 / 8 |
| Alpine Standard | 2 / 6 | 2 / 0 | 7 / 0 |
| Fjord Sprint | 6 | 6 | 11 |
| Fjord Standard | 7 | 7 | 6 |

Holding the tuck is not universally optimal: on Alpine and Fjord neither keyboard technique dominates. The stick-like progressive tuck is ahead on Alpine and on the Fjord Sprint.

## What changes in the game

The game already says "stand up out of the tuck" in the blizzard caption, so a player with captions off had no warning. Round 8 adds the advice through other channels, with no change to the gust or the physics:
- **HUD stance chip.** "▲ STAND UP" appears, steady, while a gust that can knock will reach knock strength within 2.2 s and the skier is tucked, fast and inside its reach (now, or in 2.2 s at this velocity).
- **Sound.** A two-whistle cue, distinct from the roars and the edge updraft.
- **Rumble.** A tick, if vibration is on.

The logic is `src/game/gustWarning.ts`, tested against a real cell of the Classic course (`tests/unit/gust_warning.test.ts`).

**Not changed:**
- full tuck is not made easier or harder;
- the gust, the tuck's turning and the steering are untouched.

**Whether players learn to rise in time** is the pilot's question A/B. The simulator cannot answer it.

## Effect on the round-7 numbers

- **Round 7's line "kbhold 1/20 on Whiteout Classic Sprint" (B7-2)** measured the harness's late gust rule, not the technique. With a shared 0.45 s gust read and keyboard steering, the holder wins 12/12.
- **The progressive expert's numbers are unchanged:** it always had the anticipation.
- **The held-out tables in `balance/r7/README.md`** used round 7's drivers. Round 8's balance work (`README.md`, next to this file) uses the keyboard techniques with the shared gust read.

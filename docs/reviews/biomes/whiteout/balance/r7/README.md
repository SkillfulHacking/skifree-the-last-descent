# Round 7 balance — Priority 1: Classic Hard winnable again

**Defect:** review B6-1 found Fjord and Whiteout Classic Hard Sprint lost at the round-6 pace (×1.02).
**Change (commit 754bd50):**
- a direct snowball hit now keeps 70 % of the skier's speed (`SNOWBALL.directKeep` 0.55 → 0.7);
- Fjord Hard pace ×1.02 → ×1.00;
- Whiteout Hard stays ×1.02, and Alpine is unchanged.

Normal is untouched: snowballs and these paces apply to Hard only (`difficulty_pace.test`).

All numbers here are headless simulations of model drivers. They are not human playtests.

## What changed in the measurement

Rounds 4–6 measured Hard with a **perfect snowball reader**: the driver saw every ball and dodged it at once. This round uses a human-plausible reader instead, `HUMAN_DODGE` in `src/game/simulate.ts`:

- a 0.6 s reaction;
- a quarter of the balls go unnoticed (hashed per ball, so runs are repeatable);
- a 0.4-strength sidestep.

With it, a Hard run takes about four direct hits. At 0.55 each hit cost so much ground that every Classic course was close to a coin-flip, or worse, for an expert.

Variants were also tested:
- attentive: 0.45 s reaction, 15 % unnoticed;
- intermediate: 0.8 s reaction, 35 % unnoticed.

## Drivers

| Driver | What it does |
|---|---|
| expert | progressive tuck (band 0.3), pole pushes, the location's weather reading (Fjord squall reader, Whiteout storm reader `informed2NoLee`) |
| kbhold | a keyboard player who holds the full tuck through moderate turns (tolerance 0.45) |
| binary | an on/off tuck |
| sloppy | a competent but unoptimised skier: a sloppy turn every 12 s |

## Classic Hard (20 reader seeds per cell, expert unless noted)

| Config | Alpine Sprint | Alpine Standard | Fjord Sprint | Fjord Standard | Whiteout Sprint | Whiteout Standard |
|---|---|---|---|---|---|---|
| C0 — round 6 (keep 0.55, Fjord/Whiteout 1.02) | 7 | 2 | 3 | 2 | 8 | 7 |
| C0 kbhold | 8 | 4 | 8 | 2 | 0 | 7 |
| C1 — paces 1.00, keep 0.55 | 7 | 2 | 4 | 5 | 20 | 13 |
| C2 — Fjord 1.00, keep 0.7 | **13** | **10** | **15** | **10** | (1.00) 20 | (1.00) 19 |
| C2 kbhold | 15 | 11 | 11 | 12 | — | — |
| C2 binary | 7 | 5 | 11 | 12 | — | — |

**Whiteout Hard pace with keep 0.7.** Classic Hard was run on 20 reader seeds; R7T is 24 tuning courses per cell:

| Pace | Classic expert, Sprint / Standard | Classic binary, Sprint / Standard | R7T expert, Sprint / Standard |
|---|---|---|---|
| 1.00 | 20 / 19 | — | — |
| 1.01 | 19 / 17 | 18 / 9 | 92 % / 79 % |
| **1.02 (kept)** | **12 / 13** | **11 / 8** | 83 % / 67 % |
| 1.03 | 7 / 9 | 0 / 7 | 83 % / 54 % |
| 1.05 | 0 / 3 | 0 / 0 | 71 % / 25 % |

- The Classic Whiteout course loses winnability much faster than the average course as the pace rises. Above ×1.02 the Classic Sprint can no longer be won reliably by the binary tuck.
- At ×1.02, about 60 % of Classic runs are won by an expert, and 40–55 % by a binary-tuck player.
- At ×1.00 or ×1.01 the Whiteout would become easier still on fresh courses. That is why ×1.02 is kept.

## Held-out validation (R7V, 24 fresh courses per cell, final settings)

| Driver | Alpine Sprint | Alpine Standard | Fjord Sprint | Fjord Standard | Whiteout Sprint | Whiteout Standard |
|---|---|---|---|---|---|---|
| expert | 54 % | 33 % | 83 % | 42 % | 83 % | 67 % |
| expert, attentive reader | 67 % | 42 % | 83 % | 62 % | (1.00) 92 % | (1.00) 75 % |
| expert, intermediate reader | 42 % | 17 % | 79 % | 38 % | (1.00) 96 % | (1.00) 71 % |
| kbhold | 67 % | 42 % | 83 % | 54 % | 92 % | 58 % |
| binary | 46 % | 21 % | 83 % | 54 % | 62 % | 38 % |
| sloppy | 0 % | 0 % | 4 % | 0 % | 8 % | 0 % |

Notes on the table:
- Alpine and Fjord come from `data/validate/`. The Whiteout rows at ×1.02 come from `data/validate_wo102/`.
- The Whiteout sloppy driver in `validate_wo102` also used pole pushes and the progressive tuck. The other locations' sloppy runs did not.
- The two Whiteout rows marked (1.00) were measured at the ×1.00 candidate and were not re-run at ×1.02.

Against the owner's provisional Hard ranges (Sprint 50–75 %, Standard 25–50 %):
- **Alpine:** inside for the expert and kbhold.
- **Fjord:** Sprint above (83 %); Standard inside or at the top edge.
- **Whiteout:** Sprint and Standard above for the expert and kbhold; binary inside.

**Open trade-off for the owner:** Fjord and Whiteout cannot be brought into the provisional Sprint range by the Yeti's pace alone without the Classic course becoming unwinnable for a binary-tuck player. The Classic course is harder than the average course at the same pace. Closing the gap would take a course-specific change to the Classic layout, or Hard-only weather, rather than more pace. Neither was attempted this round.

## Permanent regression test

`tests/unit/classic_hard_winnable.test.ts` runs in the unit suite (CI). For each location's Classic Sprint and Standard on Hard, it runs eight human-reader seeds with the expert driver and requires at least two wins.

On the round-6 settings it fails: Alpine Standard, Fjord Sprint and Fjord Standard each win once in eight. On the new settings it passes in all six cells.

## Not changed

- Normal pace and snowballs: Hard only.
- Course identity: no course or terrain change.
- Watch/skip parity: re-measured on Hard after the change, in `data/skip_hard.json`: every skip moment gives the same chase state, gaps, outcome and time as watching.
- The pursuit redesign (states mode) lives on the `r7-pursuit` branch and is not part of these settings.

## Data

| Folder | Contents |
|---|---|
| `data/classic/` | C0, C1 and C2 at 20 reader seeds per Classic cell; the Whiteout pace sweep `WO1.0x_{expert,binary}` |
| `data/tuning/`, `data/tuning_wo/` | R7T tuning sweeps |
| `data/validate/`, `data/validate_wo102/` | R7V held-out runs |
| `data/cap/` | the route-look cap experiment (V1/V2, not adopted) |

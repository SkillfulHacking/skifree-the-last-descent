# Round 7 balance — Priority 1: Classic Hard winnable again

**Defect:** review B6-1 found Fjord and Whiteout Classic Hard Sprint lost at the round-6 pace (×1.02).
**Change (commits 754bd50 and the follow-up after focused review B):**
- a direct snowball hit now keeps 70 % of the skier's speed (`SNOWBALL.directKeep` 0.55 → 0.7);
- Fjord Hard pace ×1.02 → ×1.00;
- Whiteout Hard pace ×1.02 → ×1.00. An earlier draft kept ×1.02. Focused review B (B7-3) showed that the Whiteout Classic Sprint losses at ×1.02 were not snowball damage. With the prompt reader, a clean expert descent (no crash, no hit) is caught at ×1.02 (closest gap 2.8 m), wins by 4.6 m at ×1.01 and wins by 20 m at ×1.00;
- Alpine is unchanged.

Normal is untouched: snowballs and these paces apply to Hard only (`difficulty_pace.test`).

All numbers here are headless simulations of model drivers. They are not human playtests.

## What changed in the measurement

Rounds 4–6 measured Hard with a **perfect snowball reader**: the driver saw every ball and dodged it at once. This round uses a human-plausible reader instead, `HUMAN_DODGE` in `src/game/simulate.ts`:

- a 0.6 s reaction;
- a quarter of the balls go unnoticed (hashed per ball, so runs are repeatable);
- a 0.4-strength sidestep.

With it, a Hard run takes about four direct hits on average. Fjord Standard takes more, about ten (review B7 minor). At 0.55 each hit cost so much ground that every Classic course was close to a coin-flip, or worse, for an expert.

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
| C2 kbhold | 15 | 11 | 11 | 12 | **1** | 16 |
| C2 binary | 7 | 5 | 11 | 12 | 19 | 16 |

**Keyboard tuck-holder on the Whiteout Classic Sprint (review B7-2): 1/20 at ×1.00, 0/20 at ×1.02.** A keyboard player who holds the full tuck through turns loses this course. A keyboard player who taps the tuck on and off (binary) wins 19/20. Holding the full tuck through the Whiteout Sprint's turns is the losing technique. This is recorded as an open finding, not hidden.

**Whiteout Hard pace with keep 0.7.** Classic Hard was run on 20 reader seeds; R7T is 24 tuning courses per cell:

| Pace | Classic expert, Sprint / Standard | Classic binary, Sprint / Standard | R7T expert, Sprint / Standard |
|---|---|---|---|
| **1.00 (adopted)** | **20 / 19** | 19 / 16 | (R7V below) |
| 1.01 | 19 / 17 | 18 / 9 | 92 % / 79 % |
| 1.02 (round 6, rejected) | 12 / 13 | 11 / 8 | 83 % / 67 % |
| 1.03 | 7 / 9 | 0 / 7 | 83 % / 54 % |
| 1.05 | 0 / 3 | 0 / 0 | 71 % / 25 % |

- The Classic Whiteout course loses winnability much faster than the average course as the pace rises. Above ×1.02 the Classic Sprint can no longer be won reliably by the binary tuck.
- At ×1.02 a clean expert descent of the Classic Sprint is caught. That rules out ×1.02, whatever the fresh-course rates.
- The cost of ×1.00 is that the Whiteout is easier on fresh courses (table below).

## Held-out validation (R7V, 24 fresh courses per cell, final settings)

| Driver | Alpine Sprint | Alpine Standard | Fjord Sprint | Fjord Standard | Whiteout Sprint | Whiteout Standard |
|---|---|---|---|---|---|---|
| expert | 54 % | 33 % | 83 % | 42 % | 92 % | 83 % |
| expert, attentive reader | 67 % | 42 % | 83 % | 62 % | 92 % | 75 % |
| expert, intermediate reader | 42 % | 17 % | 79 % | 38 % | 96 % | 71 % |
| kbhold | 67 % | 42 % | 83 % | 54 % | 92 % | 83 % |
| binary | 46 % | 21 % | 83 % | 54 % | 92 % | 71 % |
| sloppy | 0 % | 0 % | 4 % | 0 % | 29 % | 4 % |

Notes on the table:
- All rows come from `data/validate/`, which was run at exactly the adopted settings (Fjord and Whiteout ×1.00, keep 0.7).
- `data/validate_wo102/` holds the rejected ×1.02 Whiteout runs, for comparison.
- Each cell has 24 courses. Wilson 95 % intervals are in the data summaries. The work order asked for 32 or more per cell, and that is not met (review B7 minor).

Against the owner's provisional Hard ranges (Sprint 50–75 %, Standard 25–50 %):
- **Alpine:** inside for the expert and kbhold.
- **Fjord:** Sprint above (83 %); Standard inside or at the top edge.
- **Whiteout:** above in both lengths for every skilled driver (Sprint 92–96 %, Standard 71–83 %).

**Open trade-off for the owner:** Fjord and Whiteout cannot be brought into the provisional ranges by the Yeti's pace alone without a clean descent of the Classic course being caught. The Classic course is harder than the average course at the same pace. Closing the gap would take a course-specific change to the Classic layout, or Hard-only weather, rather than more pace. Neither was attempted this round.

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

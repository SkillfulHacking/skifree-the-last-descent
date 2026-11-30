# Round 8 — Whiteout Hard: environment-led challenge proposal

Status: **proposal only. Nothing ships.** The candidate profile (`STORM_HARD`, `src/world/biomes/whiteout/storm.ts`)
is in the code with `on: false`. Production Hard play is unchanged by this round. This round also turned up
**one production fairness defect** (W-110, below) that needs an owner decision.

Owner constraints (Round 8 brief):
- The 50–75 % Sprint and 25–50 % Standard targets are guidelines, not quotas.
- Global and biome Yeti speed stay unchanged.
- Classic Hard Sprint and Standard must stay winnable, and Classic gets no special exception.
- A reasonably skilful route must not end in a mathematically unavoidable loss.
- The extra challenge comes from weather, terrain and hazards.

All figures below are simulated drivers, **not human playtesters**.

## Method

- Runner: `tests/sim/ladder.measure.test.ts`, with `DODGE=human` (0.6 s reaction, 25 % of balls missed, strength 0.4).
- Skilled policies:
  - `expert`: line-reading, pole push, 0.3 s tuck tolerance, ignores the lee.
  - `expertLee`: the same, and takes the lee when a front is up.
  - `kbhold`: keyboard steering (pulse taps through the game's ramp), held full tuck, 0.45 s gust anticipation.
  - `kbholdLee`: `kbhold` that also takes the lee.
  - `kbtap`: keyboard tapper, no tuck tolerance.
- Below-skill reference: `sloppy`.
- Course sets:
  - Tuning set: R7T (24 courses).
  - Held-out set: R7V (24 courses), never used while tuning.
  - Classic.

## Candidates (tuning set R7T, Whiteout Hard expert, Sprint / Standard win rate)

| id | change | Sprint | Standard |
|---|---|---|---|
| B0 | production | 88 % | 75 % |
| B1 | hazard intensity ×1.3 on Hard | ≈ B0 | ≈ B0 |
| B2 | hazards build up with distance on Hard | ≈ B0 | ≈ B0 |
| B3 | B1 + B2, milder | ≈ B0 | ≈ B0 |
| B4 | longer storms, shorter clear spells | — | 58 % |
| B5 | B4 + stronger crosswind slip and skid + stronger lee shelter | 71 % | 25 % |
| B6 (`STORM_HARD`) | B5 coupling only on Hard, slightly milder | see below | see below |

What the tuning set shows:
- Intensity and build-up barely move the outcome.
- Storm *duration* is what changes it. Exposed ground then costs speed, and the lee pays: under B5 the lee
  reader wins 79/33 against the expert's 71/25.

Raw results: `data/hard/`.

## Held-out validation (R7V, 24 courses per row): B0 vs B6

| policy | len | B0 | B6 |
|---|---|---|---|
| expert | Sprint | 22/24 (91 %) | 20/24 (83 %) |
| expert | Standard | 20/24 (83 %) | 15/24 (62 %) |
| expertLee | Sprint | 20/24 (83 %) | 19/24 (79 %) |
| expertLee | Standard | 16/24 (66 %) | 16/24 (66 %) |
| kbhold | Sprint | 22/24 (91 %) | 22/24 (91 %) |
| kbhold | Standard | 21/24 (87 %) | 16/24 (66 %) |
| kbholdLee | Sprint | 21/24 (87 %) | 21/24 (87 %) |
| kbholdLee | Standard | 19/24 (79 %) | 16/24 (66 %) |
| kbtap | Sprint | 22/24 (91 %) | 21/24 (87 %) |
| kbtap | Standard | 22/24 (91 %) | 14/24 (58 %) |
| sloppy | Sprint | 7/24 | 4/24 |
| sloppy | Standard | 1/24 | 1/24 |
| expert, **Normal** | both | 24/24, 24/24 | 24/24, 24/24 |

Raw results: `data/validate/`.

On held-out courses:
- B6 lowers skilled Standard by 17–33 points, into the low 60s.
- Sprint barely moves (79–91 %).
- Normal is untouched.
- The lee does **not** reliably pay on the held-out set (expertLee is not better than expert), unlike on R7T.

Per-course winnability (any of the five skilled policies winning):
- B0 Sprint: 23/24 winnable (R7V-24 lost by all, see W-110).
- B0 Standard: 24/24.
- B6 Sprint: 23/24 (R7V-05 lost by all).
- B6 Standard: 24/24, but 2 courses are won by only one policy.

## Classic (deterministic, `tests/sim/classicProfile.measure.test.ts`)

- **B0:** the clean expert who ignores the lee wins both lengths. The lee reader loses Classic Standard clean.
- **B5 / B6:** the clean expert who ignores the lee is caught on Classic Hard Sprint. Only the lee reader wins
  the Sprint (by 31 m, and only 5 of 8 seeded human readers). Classic Hard Standard is caught for both policies.

That breaks the "Classic Hard winnable" constraint. This is why `STORM_HARD` stays off.

## Verdict

**No candidate is acceptable yet.**
- The environment direction (longer storms that make exposure cost speed) is the only lever that moves Hard.
  It does so without touching Yeti speed.
- Every version strong enough to matter breaks Classic Hard for a clean skier who doesn't take the lee.
- The lee advantage it relies on doesn't carry over to held-out courses.

Possible next steps, all owner decisions:
1. Keep production Hard as it is, and accept that Whiteout Hard is easier than the guideline.
2. Make the lee a taught, signposted strategy (a HUD/world cue when shelter is near during a front). Then
   re-validate with the lee reader as the reference policy for "reasonably skilful".
3. Couple storm length to course shape, so a course with long exposed stretches gets shorter fronts. This
   targets fairness per course rather than per difficulty.

## W-110 (production defect): one held-out Hard Sprint course can't be won by any simulated skilled policy

R7V-24, Whiteout Hard Sprint, **production rules (B0)**:
- Every skilled policy is caught at 1.03–1.12 km with **zero crashes**.
- That includes a near-perfect reader (`DODGE=0.25,0,1`: 0.25 s reaction, no misses, full strength).
- Normal on the same course is won.

Diagnosis (`data/r7v24/`):
- **Grade is not the cause.** The grade along the line is about 16.4°, where a tucked skier would settle at about
  23 m/s. R7V-01, gentler at about 15°, is won.
- **The start is short.** The skier enters the cave at 13.9 m/s (other courses: 15.6–16.6 m/s), so the
  Yeti starts **39 m** behind instead of 50–59 m.
- **There is no margin.** The skier's settled Whiteout pace on the line (about 17.7 m/s) is level with the Yeti's
  mean pace (17.2 m/s). One or two direct snowball hits then decide the chase.
- **Counterfactuals** (expert, human reader):
  - Route-slope cap on (`pursuit.routeLook` 30 or 60): still caught. It does not apply here.
  - No far-distance boost: still caught.
  - A direct hit costs almost nothing (`directKeep` 0.97): **won**, finishing 3000 m.
  - Near-perfect reader: caught, after one direct hit.

Whether a human could dodge that hit is unverified: the simulated dodge is a heuristic steering nudge.
Remedies to evaluate (none applied):
- a minimum Yeti start gap on Hard;
- extend the existing slow-start sync to fast-but-short starts;
- no throws while the gap is below a floor in the first ~30 s.

Each needs a full held-out and Classic re-run before it can ship.

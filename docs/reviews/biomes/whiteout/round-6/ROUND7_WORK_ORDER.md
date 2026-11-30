# Whiteout Ridge: Round 7 work order (from the round-6 reviews)

The goal is the real player experience, not reviewer scores. Every item cites the finding behind it and says how to verify the fix. Owner rulings 1–4 still apply.

## P0: owner actions (cannot be done by the developer)
1. **Run the human playtest** (ruling 3; F6-8). Use `docs/playtest/WHITEOUT_PLAYTEST.md`, after the E6-5 fixes below.
   - 6–8 players: novice, intermediate and experienced, on keyboard and controller.
   - Its findings decide items 2, 6 and 9.
2. **Choose the pursuit model** (ruling 2; B6-2, F6-6). The round-6 research is in `balance/r6/README.md`. The options:
   - (a) a visible gap-holding term, shown in the HUD;
   - (b) terrain pacing, tuned after the playtest;
   - (c) keep the current behaviour, telegraphed.
   - Until the owner decides, the hidden catch-up stays as shipped and is documented, not renamed.

## P1: difficulty and fairness (category 4)
3. **Classic Hard Sprint must be winnable in every location** (B6-1).
   - Re-tune Fjord and Whiteout `difficultyPace.hard` between 1.00 and 1.02. B measured 1.01 as won by 4.6–6 m: too thin a margin to ship without checking.
   - Add a unit or sim test that fails if any location's Classic Hard Sprint or Standard is lost by the shipped expert with 0 crashes.
   - Report Sprint and Standard separately.
4. **Flawless descents lost by every technique** (B6-3; W-101).
   - Take the 6 Alpine and 8 Whiteout Hard Standard courses B lists and check each. On basins of 8–11°, the cap lets the Yeti hold a straight-line tucked terminal speed that a turning skier cannot match.
   - Fix the cap's speed reference: use the skier's own speed along the route rather than straight-line terminal speed, or add a turning allowance.
   - Do not add any hidden boost to the skier.
   - Verify: every such course is won by at least one clean technique, on fresh held-out seeds, n ≥ 32, with Wilson intervals.
5. **Measure Hard with human-plausible drivers** (F6-5).
   - Give the drivers a snowball-dodge model with reaction latency and imperfect foresight. Choose its parameters from the playtest if possible.
   - Re-measure the Hard bands (Sprint 50–75%, Standard 25–50%) with it, across all three locations. Report the full matrix, including Alpine held-out (B6-4).
6. **The keyboard tuck** (B6-1/B6-4, round-6 README). Ask the playtest whether players discover "hold the tuck through gentle turns" without being told. If they do not, consider a tutorial hint. A control change needs owner approval.
7. **Labels** (B6-5). State the Yeti difference as a number when it is at least 2% ("Yeti 3% faster"), or argue the threshold in the README.

## P1: the ridge and the storm (categories 1, 2, 3, 8)
8. **Make the drop visible from the gameplay camera** (A6-1, F6-1).
   - Prototype at least two compositions that are *materially* different. The round-6 prototypes changed only 2–6 numbers each (A6-7). Candidates:
     - a line that periodically runs close to a cornice with a sightline down;
     - a lowered far-side valley floor with a visible cliff face;
     - a camera that leans toward the drop on rim stretches, within W-056.
   - Blind-read them before choosing. Pass bar: edge ≥ 7/10 in clear weather, from a reader with no context.
9. **Storm readability** (A6-1, F6-3, E6-2, B6-6).
   - The edge must be readable without captions:
     - a continuous low-contrast rim treatment (wind-scoured lip, cornice shadow line) that survives the fog;
     - lamps large and frequent enough to read as a line, not "hazard lights";
     - an audible cue (wind roar on the drop side).
   - The build-up cue also needs a non-caption form: a HUD tag or sound. Its "shown" flag must be set only once the caption has displayed (E6-2).
   - Verify: a blind storm edge read of ≥ 6/10, plus a test with captions off.
10. **The cloud deck reads as smoke or water** (A6-2, F6-1).
    - Remove the dark streaks.
    - Give the cloud tops form lit from above, with a fluffy silhouette against the far range. Keep it distinct from Fjord's sea placement.
    - Verify with a blind read.
11. **Spires read as slabs** (A6-3). Use purpose-built tower geometry with a height-to-width ratio of at least 4, placed in clusters rather than a fence. Verify with a blind read.
12. **Minor art:** the uphill-wall value hierarchy (A6-4), the vanishing-point sheet (A6-5), the range card and cornice (A6-6).

## P2: cinematics (category 5 held at 9)
13. **Storm-to-shelter contrast** (F6-4). The searchlight beat should play in storm, and the storm-break shot should be clearer than the one before it. Re-check strict evidence, and get C's sign-off that 9 still holds.
14. **Minor items:**
    - capture the lighting-pop window at about 10.85 s (C6-1);
    - beam strength and facets (C6-2);
    - the welcome gesture (C6-3);
    - a hand-off with the letterbox and an RCM strip (C6-4);
    - the lantern hang axis (C6-5);
    - behavioural tests (C6-6).

## P2: performance (category 6)
15. **Gross links ≤ 2 over 12 km, including a run that plays a cave cinematic** (D6-1). Warm the remaining physical/points/basic/custom/depth variants. Extend `prod_frames` to 12 km and to cinematics.
16. **Zero CPU frames over 16 ms outside cinematics** (D6-2), or an owner-accepted budget.
17. **Split the storm-cave dressing step and add an absolute slice test** (D6-3). Use a deterministic operation-count budget rather than wall time, so CI is stable.
18. **Measure the Low inset pass** (D6-4).
19. **Behavioural tests in place of source-text regexes** for warm-up, gloom and lamps (D6-5).

## P2: accessibility (category 7)
20. **RUN. fit** (E6-1). Make it monotonic, with no shrink-then-jump. Test several frames across the 2 s window, at UI 1.0 and 1.5.
21. **Caption over the skier at UI 150%** (E6-3). Place it with the same projection as `fitRun`.
22. **Untested settings** (E6-4): `FRONT_QUIET`, the mid-cinematic RCM toggle, and a behavioural test for the lamps.
23. **The Difficulty note at UI 1.5** (E6-6): a menu test for fit and size.
24. **The playtest kit** (E6-5):
    - consent versus a public repository: keep the session sheets out of the repo, or anonymise them and say so;
    - screening for age, photosensitivity and motion sickness;
    - an audio/controls item;
    - T2 must not be prompted at the weather change;
    - T7 needs a fallback.

## P3: evidence and process
25. **Every shot declares its required subject** (D6-6, E6-4). Strip manifests get checks. The Endless memory run records build and preset.
26. **Read Gitar and Sonar before freezing.** Keep `CANDIDATE.md` claims behind the logs (C6-7, D6-7, F6-7).
27. **Show the chase players actually see in the evidence** (F6-7).

## Release
- The location ships only when all eight categories score ≥ 9, the human playtest has run and its findings are addressed, and the owner gives explicit final approval for PR #9.

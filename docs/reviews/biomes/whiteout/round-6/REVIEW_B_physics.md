# Whiteout Ridge, round 6: Review B (Skiing and hazard mechanics; Difficulty and fairness)

- **Role:** Reviewer B. I own category 3 (Skiing and hazard mechanics) and category 4 (Difficulty and fairness).
- **Nature:** a model reviewer, **not a human playtester**. I did not play in real time, see motion, hear audio or feel rumble. Every judgement comes from code, the headless game (`src/game/simulate.ts` through the `tests/sim` runners) and committed data. I cannot judge how the pursuit *feels*. Ruling 3's human playtest is the right instrument for that, and it has not been run.
- **Build:** frozen candidate `adc28b1`, read-only tree at `/tmp/r6rev`. Source diff read: `git diff 729e226 adc28b1 -- src` (the YetiAI, CourseConfig, GameSession, biome and environment hunks in full).
- **Order of reading:** `/tmp/r6rev_common.md` → `/tmp/round6_brief.md` → `round-6/CANDIDATE.md` → `round-6/OWNER_DECISIONS.md` → `balance/r6/README.md` → my `round-5/REVIEW_B_physics.md` → `DEFECTS.md` (W-059, W-094, W-095, W-101, W-102) → `src/yeti/YetiAI.ts` → `CourseConfig.difficultySummary` → `GameSession` build-cue hunk, `Hud.caption` → unit tests `yeti_pursuit`, `storm_build_cue`, `difficulty_summary` → candidate and r6 balance data → my own sims. I did not read the other round-6 reviews.
- **My experiments:** all in `/tmp/b6/` (rows `*.jsonl`, scripts `s1…s7.sh`). About 330 headless runs, at most 2 at a time under `nice -n 19`, about 20 minutes in total. Fresh seeds **`B6X-01…16`** have never been used before. **[B]** = a number I produced; **[dev]** = the developer's data, recomputed by me from the committed rows.
- **Determinism:** I re-ran 12 candidate rows (Whiteout Hard, Sprint and Standard, expert, Classic + R6V-01…05). All 12 match `candidate/balance/expert.jsonl` exactly in outcome, minimum gap and time [B]. Four unit files (`yeti_pursuit`, `storm_build_cue`, `difficulty_summary`, `difficulty_pace`) pass, 13/13.

## Verdict: FAIL against the 9/10 gate. Cat. 3 = **8.5**, cat. 4 = **7.5**

**What is good this round:**
- **The shared-engine change (the gentle-ground terminal cap) is sound and within ruling 2.** It can only *lower* the Yeti's speed. It depends on the slope under him, not the gap. It is continuous at the 12° boundary, and it is pinned by a test. On fresh seeds it flips two of the competent Whiteout Normal player's finish-line catches into wins and turns no win into a loss [B].
- **The W-102 finish trap is gone:**
  - R5V: 5 of 9 competent Sprint catches fell within 65 m of the line [dev].
  - R6V: 0 of 2 [dev].
  - B6X: 0 of 1 Sprint and 0 of 7 Standard [B].
- **A clean expert escapes Whiteout Normal** 32/32 on fresh seeds [B].
- **Watch/skip parity holds on Whiteout Standard** too [B].
- **The difficulty labels are numerically honest.**

**What blocks a 9 in category 4:**
1. **B6-1 (Major): Classic Hard Sprint is no longer won in Fjord or Whiteout by the shipped expert, either keyboard driver, or most technique variants.** Round 5 won it. The cause is the Hard pace change 1.00 → 1.02 alone. The README presents 1.02 as "the largest value that keeps Classic Hard winnable", but it tracked only Classic *Standard*.
2. **B6-2 (Major, owner-gated):** the hidden distance-dependent catch-up the owner rejected still ships unchanged. It was investigated well and is documented honestly, but nothing is visible to the player yet.
3. **B6-3 (Major):** flawless descents lost by every technique remain. On Alpine Hard Standard that is 6 of 24 R6V courses with four techniques, two of them on 8–11° basins, which is exactly the zone the cap was meant to fix. On Whiteout Hard Standard it is 8 of 11 tested courses with five techniques.
4. **B6-4 (minor):** the Hard bands. Whiteout Hard Sprint is 81% pooled, and Alpine's technique spread is 14–56% on Standard. Both are reported selectively.

**Category 3** gains half a point for the build-up cue and for a physically motivated, well-tested pursuit fix. It stays below 9 because:
- the cue is caption-only;
- B4-3/W-059 (the stance barely pays) is still open;
- the knock-saturation semantics (B5-7) are unchanged;
- the stale comments (B4-4) are unchanged.

| # | Category | R5 | R6 | Confidence | One line |
|---|---|---|---|---|---|
| 1 | Visual art direction | — | — | none | Not reviewed. |
| 2 | Environmental uniqueness | — | — | none | Not reviewed. |
| **3** | **Skiing and hazard mechanics** | 8 | **8.5** | owned | Terminal cap correct and tested. Build-up now cued, but by a caption only (B6-6). W-059 and B5-7 open; B4-4 comments still false (B6-7). |
| **4** | **Difficulty and fairness** | 8 | **7.5** | owned | W-102 fixed; Normal ladder good; labels honest. But a Classic Hard Sprint regression in two locations is misreported (B6-1); the catch-up is unchanged (B6-2); clean all-technique losses (B6-3); bands (B6-4). |
| 5 | Cinematics | — | — | none | Not reviewed. |
| 6 | Performance and stability | — | 8 (lc) | low | Sims deterministic over about 330 runs; 4 unit files pass. GPU not measurable here. |
| 7 | Accessibility and controls | 8 (lc) | 7.5 (lc) | low | The keyboard tuck is binary. No keyboard tolerance from 0.16 to 1.2 rad wins Classic Fjord or Whiteout Hard Sprint (B6-1). The build-up cue disappears when "Sound captions" is off (B6-6). |
| 8 | Overall player experience | 8 (lc) | — | none | Requires the human playtest (ruling 3), not run. |

---

## Ruling 2: the shared-engine change, reviewed independently

### What the code does (`src/yeti/YetiAI.ts`, `adc28b1`)

```ts
// YetiAI.ts:312-316
if (!terrainMode && slope < 12) {
  desired = Math.min(desired, P.gentleBase + P.gentlePerDeg * slope);
  if (P.gentleTerminal) desired = Math.min(desired, Math.max(P.runFloor, tuckedTerminalSpeed(slope)) + P.gentleMargin);
}
```

`tuckedTerminalSpeed` (`:100`) is √(g(sin θ − 0.06 cos θ) / 0.0040): the straight-line tucked terminal speed on `snow` friction, using the skier's own `TUNING` constants.

Computed cap against the old cap [B]:

| Grade | 0–4° | 5° | 6° | 7° | 8° | 9° | 10° | 11° | 11.9° | ≥ 12° |
|---|---|---|---|---|---|---|---|---|---|---|
| tucked terminal (m/s) | 0–4.9 | 8.2 | 10.5 | 12.4 | 14.0 | 15.4 | 16.8 | 18.0 | 19.0 | n/a |
| old cap, 13 + 0.5° | 13–15 | 15.5 | 16.0 | 16.5 | 17.0 | 17.5 | 18.0 | 18.5 | 18.95 | none |
| **new cap** | **9 (floor)** | **9** | **10.5** | **12.4** | **14.0** | **15.4** | **16.8** | **18.0** | **18.95** | none |

### Checked against each clause of the ruling

| Clause | Verdict | Evidence |
|---|---|---|
| No global speed increase | **Met** | The new term is a `Math.min`, so it can only lower `desired`. `max(9, terminal)` never exceeds 13 + 0.5° below 12° (table). No constant in `YETI` rose. |
| No invisible boosts | **Met** | A speed cap, not a boost. The lunge (+7 m/s inside 13 m, animated) is still added after the cap (`:330`), as before. |
| No teleports | **Met** | Position integrates from velocity (`:340-342`). The hand-off is unchanged (`caveHandoff.ts` changes only a lens). |
| No guaranteed near-catches | **Met** | Nothing reads the skier's state, except the existing gap terms. |
| Not the old catch-up under another name | **Met** | The cap reads only `slope` at the Yeti's own z. On gentle ground it *overrides* the near/far boosts, so it reduces distance-dependence there. |
| Continuity | **Met** | At 11.9° the new and old caps agree (18.95 against 19.02 m/s), so there is no speed step at 12°. |
| Pinned by test | **Met, weakly** | `yeti_pursuit.test.ts:47-66` checks the settled speed ≤ terminal at 4–11°, gaps 40/150, Hard × 1.13, Alpine and Whiteout. |
| Doc accuracy | minor | `YetiAI.ts:31` still says "Defaults reproduce rounds 1–5 exactly", but the default `gentleTerminal: true` does not (B6-7). |

**Side effects I checked:**
- **The cap ignores `speedMul`, like the old 13 + 0.5° cap.** So below 12° every difficulty and every Endless encounter shares one Yeti speed. This is not a fairness problem. But "a 21% faster Yeti" (Alpine Hard label) is untrue on that ground (B6-5).
- **The cap is the straight-line terminal speed with `gentleMargin: 0`.** A skier who must turn (gates, trees, the line) settles below it. So on long basins the Yeti still gains slowly; see B6-3. Alpine R6V-01 loses 64 m over a 1 km basin of 8.2–11° [dev trace + B slope probe].
- **The experiment code ships inert:**
  - `mode: 'terrain'`, `sprintEvery`, `pursuitLine` in three biomes;
  - with the defaults (`legacy`, `sprintEvery: 0`) none of it executes;
  - it is still dead code in the production pursuit path (B6-7).

### Outcomes the owner wants

| Requirement | Verdict | Evidence |
|---|---|---|
| A clean expert ordinarily escapes Normal | **Met** | Whiteout Normal expert, B6X-01…16: Sprint 16/16 (median minimum gap 48.7 m), Standard 16/16 (42.5 m) [B]. R6V: 100% in all three locations [dev]. |
| Mistakes create danger | **Met** | First 1.5 km, Whiteout Normal: early crash caught 9/18, late crash 5/18, competent 3/18, clean 0/18 [dev `tension_gterm`]. The cap changes none of these, because chase starts are on steep ground (identical to `tension_legacy`). Competent full course, B6X: Standard 9/16 wins, median minimum gap 11.8 m [B]. |
| A skilful recovery can rebuild the lead | **Met** | Escaped crash runs regain a median 97 m after their closest point (Whiteout early crash) and 81 m (late crash) [dev, my recomputation from `traj`]. The README's "gap won back after the closest point, median 0 → 33 m" is misleading (see below). |
| Normal catches no longer cluster at the finish | **Met** | Competent Whiteout Normal, catch distance before the line: R5V Sprint 24, 26, 32, 32, 65 m in 5 of 9 catches [dev] → R6V Sprint 1784, 2001 m [dev] → B6X Sprint 1071 m; Standard 1.5–8.1 km [B]. Paired B6X, cap off → on: Standard B6X-06 and B6X-09 go caught → victory (they were caught 0 and 36 m before the line); 0 flips the other way [B]. |

**The README's "closest point 1.0 → 0.5/0.8" (W-102):**
- Among winners it is a median of a bimodal distribution. With the cap on, R6T Whiteout Normal competent Sprint winners split as follows [dev, recomputed]:
  - 6 of 11 have their closest point at the **hand-off** (position 0.01), which is the start gap and not a recovered mistake;
  - 5 of 11 still have it at the finish (0.99–1.0).
- What changed is the size of the late squeeze: final gaps are 20–35 m instead of 5–28 m.
- So the trap is defused, not removed. It is acceptable, but the summary statistic overstates it (B6-8).

### The investigation itself
- **I accept the developer's finding** that switching off the distance terms removes the pursuit, with expert leads of 0.3–2.3 km (`catchup/off_*`) [dev, checked against the rows]. I also accept that terrain pacing is a knife edge.
- **Not doing the replacement in an un-playtested round is defensible.** It is not a silent restore: `YETI.pursuit` names every term, and the README §1 states the near-doubling of speed plainly.
- **But it remains true that the shipped pursuit is the secret rubber band the owner ruled unacceptable long-term.** Nothing visible or audible was added, even partially, toward option (a). See B6-2.

---

## Ruling 1: difficulty labels (`CourseConfig.difficultySummary`)

Live output on the candidate [B, `/tmp/b6/sum.txt`]:

| Location | Relaxed | Normal | Hard |
|---|---|---|---|
| Alpine | A 7% slower Yeti | The standard pursuit and weather | The Yeti throws snowballs · a 21% faster Yeti |
| Fjord | 50% gentler hazards · a 7% slower Yeti | " | The Yeti throws snowballs · a 9% faster Yeti |
| Whiteout | 38% gentler hazards · a 12% slower Yeti | " | 38% stronger hazards · storms build over long courses · the Yeti throws snowballs · the Yeti at about Normal pace |

**Every figure matches the configuration:**
- 1.1 / 0.8 = 1.375;
- 0.5 / 0.8 = 0.625;
- 1.0914 / 1.06 = 1.0296;
- 0.93 / 1.06 = 0.877.

No physics was changed to fit a label. Ruling 1 is **substantially met**. Three wording issues (B6-5, minor):
- **"About Normal pace" for +2.96%, against a 3.0% threshold.** The developer's own sweep shows that 2% of pace moves Whiteout Hard Standard keyboard wins from 33% to 4%. My runs show 1.00 → 1.02 decides Classic Hard Sprint (B6-1). Calling a pace step of that size "about Normal" understates it. "A slightly (3%) faster Yeti" would be equally honest about size and truer about effect.
- **"38% stronger hazards"** while a knock's speed loss saturates at intensity 0.8 (`hazards.ts:218`, `:368`, `Math.min(1, I / 0.8)`). On Hard, knocks cost no more speed than on Normal; wobble, slip and drift drag scale.
- **"x% faster Yeti"** does not hold below 12°, where every difficulty shares the gentle-ground cap.

---

## Hard targets (owner: Sprint about 50–75%, Standard about 25–50%, Classic Hard winnable in every location)

Pooled over R6T (tuning, `tuning/*102*`, `alpH1135*`), R6V (`candidate/balance`) and my B6X. Wilson 95%.

| Location | Technique | Hard Sprint | Hard Standard |
|---|---|---|---|
| Whiteout | progressive tuck, reader | R6T 16/24 · R6V 22/24 · **B6X 14/16** → **52/64 = 81% [70–89]** | R6T 13/24 · R6V 9/24 · **B6X 7/16** → 29/64 = 45% [34–58] |
| Whiteout | keyboard, tuck held to 0.45 rad | R6V 21/24 · **B6X 14/16** → 35/40 = 88% | R6V 9/24 · **B6X 6/16** → 15/40 = 38% |
| Whiteout | cautious keyboard (0.16) | R6T 14/24 · R6V 20/24 → 71% | R6T 8/24 · R6V 10/24 → 38% |
| Fjord | progressive | R6T 19/24 · R6V 17/24 → 75% | R6T 12/24 · R6V 10/24 → 46% |
| Fjord | cautious keyboard | R6T 15/24 · R6V 18/24 → 69% | R6T 8/24 · R6V 7/24 → 31% |
| Alpine | progressive | R6T 21/24 · R6V 19/24 · **B6X 12/16** → **52/64 = 81% [70–89]** | R6T 15/24 · R6V 15/24 · **B6X 6/16** → 36/64 = 56% [44–68] |
| Alpine | cautious keyboard (binary) | R6T 15/24 · R6V 14/24 · **B6X 8/16** → 37/64 = 58% | R6T 5/24 · R6V 2/24 · **B6X 2/16** → **9/64 = 14% [8–25]** |
| Alpine | keyboard, held to 0.45 | R6V 22/24 (92%) | R6V 14/24 (58%) |

**Reading:**
- **Fjord:** inside both bands.
- **Whiteout Standard:** inside.
- **Whiteout Sprint:** above, for every technique. My fresh seeds confirm the README's R6V caveat. R6T's 67% was the low draw.
- **Alpine:**
  - Sprint is above for the progressive tuck;
  - Standard spans 14% (binary) to 58% (held tuck);
  - so the band is met only "on average over techniques".
- **The CANDIDATE and README §5 omit** the Alpine progressive (79% / 62%) and binary (58% / 8%) R6V rows. The tables show only the keyboard-held driver (B6-4).

### Classic Hard (closest gap in m, or caught)

At the shipped 1.02 [dev rows + B]:

| Technique | Fjord Sprint | Whiteout Sprint | Fjord Standard | Whiteout Standard | Alpine Sprint / Standard |
|---|---|---|---|---|---|
| progressive, band 0.30 (the shipped "expert") | **caught** (2.8) | **caught** (2.8) | won 20.3 | won 18.7 | won 16.7 / won 33.9 |
| cautious keyboard 0.16 | **caught** | **caught** | won 16.4 | **caught** | caught / caught |
| keyboard 0.30 / 0.45 / 0.70 / 1.20 [B / dev] | **caught** ×4 | **caught** ×4 | won (0.45) | caught (0.45) | caught (crash) / won 46.8 (0.45) |
| progressive, band 0.10 / 0.15 / 0.20 / 0.50 / 0.80 [B] | won 22.3 / 29.4 / 22.6 / 22.9 / caught | won 15.3 / 9.3 / caught / caught / caught | won 23.1 (0.15) | won 26.8 (0.15) | won 20.3 / 47.1 (0.15) |
| Whiteout policies, band 0.30: `informed2` (lee) / `informed` / `exposed` [B] | — | won 18.9 / caught / caught | — | — | — |
| progressive 0.30, **gentle cap off** [B] | caught | caught | — | — | — |
| progressive 0.30, **Hard pace 1.00** [B] | won 14.1 | won 20.2 | — | — | — |
| progressive 0.30, **Hard pace 1.01** [B] | won 6.0 | won 4.6 | — | — | — |

Every loss in this table has 0 crashes. See B6-1.

### The keyboard-tuck claim
- **"Holding the full tuck through moderate turns wins Alpine Hard Standard 58–88%": verified** for Alpine (R6T 58–88% [dev]; R6V 58%).
- **It does not generalise:**
  - On Fjord, the held tuck gives *exactly* the cautious driver's results on R6V (75% / 29%, identical rows).
  - On Whiteout it gives about the same.
  - On Classic Fjord and Whiteout Hard Sprint, and on Classic Whiteout Hard Standard, **no keyboard tolerance I tried (0.16, 0.30, 0.45, 0.70, 1.20 rad) wins** [B].
- **So "a technique gap, not an unwinnable course"** holds on Alpine's generated seeds. It is false for a keyboard player on the default Classic Hard Sprint in two of the three locations.

### Storm build-up cue (B5-1)
- `GameSession.ts:487-497` captions `[the storms grow stronger from here down the mountain]` when `intensityAt/intensity − 1 ≥ 0.05`, at about 3.98 km, and `[the storms are at their fiercest now]` at ≥ 0.45, about 7.0 km. It fires once each, Whiteout Hard only (Standard and longer).
- That is a real, correctly placed cue. **Partly verified.** Limits (B6-6):
  - **It is a caption only.** `Hud.caption` returns `false` when `captionsOn` is off (`Hud.ts:271`), and `buildCaptioned` has already advanced. So with "Sound captions" off, the player gets no cue at all.
  - **It is styled as a sound caption**, in brackets, though no sound plays.
  - **Nothing in the presentation scales with `intensityAt`.** The drift rows and blizzard look the same at 2 km and 9 km.
  - **The unit test's second case is a source-text grep** (`storm_build_cue.test.ts:22-26`). It does not check that the session emits the captions.

### Watch/skip parity
- **Developer:** `catchup/skip_gterm.json`, 72 rows, all three locations, Normal and Hard, Sprint, skilled and cautious arrivals, six skip moments. Each group of six is identical in Yeti position, separation, gaps at 3 s and 10 s, outcome and minimum gap (1 distinct tuple per group) [recomputed].
- **My extension:** Whiteout **Standard**, Normal and Hard (`/tmp/b6/skip_wo.json`, 24 rows). Each group of six is identical (1 distinct tuple), e.g. hand-off z 961, separation 60.38 m, gap at 10 s 94.12 m (Normal) [B]. **Verified.**

### Endless
`catchup/endless_{legacy,gterm}.jsonl` recomputed [dev]:
- **Normal:** unchanged to within 1 run (competent enc 1: 5/12 → 4/12).
- **Hard skilled:** encounter 1 caught 10/12 → 5/12; encounters 2 and 3 caught 11/12 and 11/12 (legacy 11, 12).
- **The README's description is accurate.** Two notes:
  - Because the cap ignores `speedMul`, Endless escalation has no effect below 12° (B5-8, minor, unchanged).
  - A Hard skilled skier is caught at 11–12/12 from the third encounter on, which is design intent but steep.
- I did not re-run Endless.

---

## Findings

### B6-1 (Major, cat. 4, release-blocking for 9): Classic Hard Sprint is lost in Fjord and Whiteout; the README misreports it

- **The owner's benchmark:**
  - Round-4 decision A: "a clean expert must be able to win Classic Hard Sprint and Classic Hard Standard in Alpine, Fjord and Whiteout".
  - Rounds 5 and 6: "Classic Hard defaults: winnable in all locations".
- **Round 5 (pace 1.00):** both Sprints won by the expert, Fjord 6.6 m and Whiteout 20.2 m (`r5/data/validate/expert.jsonl`).
- **Round 6 (pace 1.02):**
  - The shipped expert (progressive 0.30), the cautious keyboard driver and the held-tuck keyboard driver are all **caught with 0 crashes**, at Whiteout 82.8 s and Fjord 135.3 s (`candidate/balance/expert.jsonl`, `binary.jsonl`, `kbhold.jsonl`; my re-run is identical).
  - The developer's own `tuning/wfH102_expert.jsonl` already shows both Classic Sprints caught.
- **Cause:**
  - It is the pace step, not the cap. With the cap off, still caught; at 1.01, won by 4.6–6 m; at 1.00, won by 14–20 m [B].
  - Whiteout's catch happens on a 15° stretch at z 950–1250 (slope probe [B]). There the storm-slowed reader runs about 15 m/s against an 18.0 m/s Hard Yeti, with no knocks.
- **Is it "winnable with skill"?**
  - Only by specific analog-trigger techniques: a sharper progressive band (0.10–0.15) on both, or the lee-using policy on Whiteout.
  - **No keyboard technique wins either Sprint** (5 tolerances tried).
  - The margins of the winning variants on Whiteout are 9–19 m.
- **The README §4 table and the CANDIDATE** report only "Classic Hard **Standard**, expert: won, won" and choose 1.02 as "the largest value that keeps Classic Hard winnable".
- **Fix:** either of these:
  - Restore Classic Hard Sprint winnability for at least the shipped expert and one keyboard technique in all three locations, with margin ≥ 10 m. Options: Hard pace ≤ 1.00–1.01 in Fjord and Whiteout, then bring Whiteout Hard Sprint into band with the storm (Sprint has no build-up today) rather than the Yeti. Or ease the Classic 15° storm stretch.
  - Or get an explicit owner ruling that Classic Hard Sprint need only be winnable with an analog trigger.
- **Verify:** the `ladder` runner on `SEEDS=CLASSIC`, `DIFFS=hard`, `LENS=sprint,standard`, with `XTUCK=0.3` and `TTOL=0.16, 0.45`: every cell won. Report the Classic rows for *both* lengths in the README.

### B6-2 (Major, cat. 4, owner-gated): the rejected hidden catch-up still ships

- **The shipped curve is unchanged** (`YetiAI.ts:299-301`, `:335`): near +9, far +7, far cap +6. The Yeti goes from 16.5 to 32.5 m/s as the gap grows from 60 to 180 m (`pursuit_curve.jsonl`).
- **Nothing tells the player**: no HUD, audio or animation change was added for the far-back state.
- **The investigation is good**, and the decision to wait for playtest data is reasonable. It is not a silent restore. But the owner's standard is "hidden catch-up is not an acceptable long-term design".
- **Category 4 cannot reach 9** while the core pursuit is the mechanism the owner rejected, with no step toward legibility.
- **Fix:** the owner chooses (a) or (b) from README §3. As a minimum this round, option (a)'s legibility half: the inset, HUD or audio tells "hunting, far back" apart from "close". Make it deterministic and test it against the `far` term.
- **Verify:** a test that the cue's strength follows `smoothstep(farFrom, farTo, gap)`; then the playtest's "pursuit tension" and "fairness" items.

### B6-3 (Major, cat. 4): flawless descents still lost by every technique (W-101 not closed)

- **Alpine Hard Standard, R6V:** 6 of 24 courses (R6V-01, 02, 03, 05, 16, 18) are lost by the progressive 0.30, progressive 0.15 [B], cautious keyboard and held-tuck keyboard drivers. Each loss has 0 crashes, 0 knocks and 0 snowball hits. Round 5: 12 of 32 with three techniques.
  - **R6V-01:** caught on an 8.2–11.6° basin from z 3850 to 4577. The gap falls 69 → 5 m over 48 s.
  - **R6V-16:** caught on a 10.6–11.4° stretch.
  - Both are inside the cap's zone. The skier's line averages about 14.5 m/s there, below the straight-line terminal (14.7–16.8 m/s) that the Yeti is allowed to run (`gentleMargin: 0`). The remaining loss also needs the catch-up to have capped the lead at about 70 m beforehand.
- **Whiteout Hard Standard:**
  - 9 of 24 R6V and 7 of 16 B6X courses are lost by every technique tried there with 0 crashes.
  - Of 11 I re-tried with progressive 0.15 and with the lee-using policy, **8 are still lost by all five techniques.** R6V-08, B6X-07 and B6X-08 are won by the lee policy [B].
  - The traces (R6V-13 z 2430–2530, R6V-21 z 3110–3190) show 30–50 m lost in 6–8 s on 15–19° ground with no knock, which looks like drift-row drag.
- **Two limits:**
  - At a 25–50% Standard band some clean losses are expected.
  - My drivers vary less than people do.
- But W-101's acceptance, "every flawless descent has a plausible path to victory", is not shown for these 14 courses.
- **Fix:**
  - Set the cap a little below the straight-line terminal (e.g. `gentleMargin` −0.5 to −1 m/s, or a fraction of terminal, to allow for a turning line). Measure it.
  - For Whiteout, show the winning line on each remaining clean-loss course, or bound the drift-row cost per km on Hard Standard at generation.
- **Verify:** the clean-loss matrix (≥ 32 fresh seeds per location × length, ≥ 3 techniques) reports 0 courses lost by all techniques. Otherwise list each one with its winning line.

### B6-4 (minor, cat. 4): Hard bands: Whiteout Sprint above; Alpine spread; selective reporting

- **Whiteout Hard Sprint:**
  - Reader 81% [70–89] over 64 seeds; held-tuck keyboard 88% over 40 [B + dev].
  - It is above band, and the interval only touches it. The README calls it "uncertain, slightly above"; it is consistently above on two of three seed sets.
- **Alpine Hard Standard:** binary 14% [8–25] against held-tuck 58% and progressive 56%. **Alpine Hard Sprint:** progressive 81%.
- **The R6V Alpine progressive and binary rows** exist in `candidate/balance` but are absent from the README §5 and CANDIDATE tables.
- **Fix:** publish every technique × location × length cell with pooled intervals. Bring Whiteout Sprint down with the storm rather than the Yeti (see B6-1).

### B6-5 (minor, cat. 4): label wording
- "about Normal pace" for +2.96%;
- "38% stronger hazards" while the knock speed cost saturates at 0.8;
- the "faster Yeti" percentages do not apply below 12°.

Details are under Ruling 1.
- **Fix:** state 3% as "slightly faster". Either make the knock scale with intensity or reword the hazard line.
- **Verify:** `difficulty_summary.test` with an updated threshold or text.

### B6-6 (minor, cat. 3 and 7): the build-up cue is caption-only
- It is invisible when "Sound captions" is off (`Hud.ts:271`).
- It is styled as a sound caption.
- No presentation scales with intensity.
- Its test is a source grep.
- **Fix:**
  - Show it as a HUD hint, which shows regardless of the caption setting (as the control hints do, `GameSession.ts:1192`), or tie it to an actual audio change;
  - scale one cue (gust gain, flake density, or drift plume) by `intensityAt`;
  - test emission through a `GameSession` step.

### B6-7 (minor, docs and code hygiene)
- `YetiAI.ts:31` says "Defaults reproduce rounds 1–5 exactly", but `gentleTerminal: true` does not.
- The inert terrain-mode and sprint branches, and `pursuitLine` data, ship in the production pursuit.
- B4-4 is unchanged:
  - `whiteout/hazards.ts:13` still says the blizzard "never knocks", while `:368` knocks;
  - `obstacles.ts:302` says "per-row seed" for a per-cell seed.

### B6-8 (minor, cat. 4): the W-102 summary statistic
"Closest point 1.0 → 0.5/0.8" is a median over hand-off minima and finish minima. 5 of 11 R6T Sprint winners still have their closest point at the line, now with 20–35 m to spare. The summary should state this plainly.

---

## Verified fixed since round 5

| Round-5 item | Status | Evidence |
|---|---|---|
| B5-2 basin trap (the 13 + 0.5° cap beats a tuck) | **Partly fixed** | The cause is correctly identified; the cap is now terminal-bound. Alpine R6T 58% → 100% [dev]. Still 6/24 R6V clean all-technique losses (B6-3). |
| B5-6 (2) / W-102 finish clustering | **Verified fixed** | Catches near the line: R5V 5/9 → R6V 0/2, B6X 0/8. Paired fresh flips are 2 to victory, 0 to caught [B]. |
| B5-1 build-up has no cue | **Partly fixed** | Two captions at about 4 km and 7 km. Caption-only (B6-6). |
| B5-7 no test pins the build-up | **Fixed (the curve)** | `storm_build_cue.test` case 1 pins k(2500) = 0, k(4000) > 0.05, k(8500) = 0.5, and Normal = 0. Knock saturation unchanged. |
| B5-3 Alpine outside ranges | **Not fixed** | Sprint 81% progressive; Standard 14% binary (B6-4). |
| B5-4 publish pooled intervals | **Partly** | Intervals are given for R6V only, with Alpine rows omitted. |
| B5-8 `difficultyPace` scales Endless | Unchanged | Endless measured by the developer, Normal and Hard. |
| B5-10 Classic Hard depends on technique | **Worse** | Now lost by the shipped expert too, in 2 locations (B6-1). |
| W-095 Normal pressure (Whiteout) | **Holds** | Competent B6X Standard 9/16 wins, median minimum 11.8 m. Sprint 15/16 (35.7 m), so Sprint pressure is light again. |
| W-059 / B4-3 stance barely pays | **Open** | No change. |
| Determinism | **Verified** | 12/12 identical rows; skip parity 1 distinct tuple per group. |

## What is needed for 9

**Category 4:**
1. B6-1 resolved. Classic Hard Sprint and Standard won in all three locations by the shipped expert **and** by a keyboard technique, with margin ≥ 10 m. Both lengths reported.
2. B6-2: the owner's choice of pursuit design, and at minimum a deterministic, tested cue that makes the far-back hunting state legible.
3. B6-3: clean all-technique losses reduced to 0 on ≥ 32 fresh seeds per cell, or each remaining one shown to have a winning line.
4. B6-4: Whiteout Hard Sprint inside or touching 50–75%, and an Alpine technique spread the owner accepts, with all cells published.
5. Human playtest data on fairness and pursuit tension (ruling 3). The model numbers above cannot stand in for it.

**Category 3:**
1. B6-6: the cue is visible without sound captions, and one presentation channel scales with intensity.
2. W-059: the stance resolved or the advice withdrawn.
3. B5-7: the knock speed cost scales with intensity, or the docs and label say it does not.
4. B6-7 / B4-4 comments corrected.

## Reproduction
- **Runs:** `/tmp/b6/s1.sh` … `s7.sh`, rows `/tmp/b6/*.jsonl`, `skip_wo.json`; summary helper `/tmp/b6/tab.py`.
- **Seeds:** fresh `B6X-01…16`, plus Classic and R6V-01…05 for the determinism check.
- **Env, following the developer's scripts:**
  - expert: `XTUCK=0.3 POLE=1 FJORD_READ=1`;
  - cautious keyboard: `XTUCK=0`;
  - held tuck: `TTOL=0.45`;
  - competent: `SLOPPY=1`;
  - Whiteout drivers: `POLS_WHITEOUT=informed2NoLee`;
  - cap off: `TUNE='{"yeti:YETI":{"pursuit":{"gentleTerminal":false}}}'`;
  - pace: `TUNE='{"biome:whiteout":{"terrain":{"difficultyPace":{"hard":1}}}}'`.

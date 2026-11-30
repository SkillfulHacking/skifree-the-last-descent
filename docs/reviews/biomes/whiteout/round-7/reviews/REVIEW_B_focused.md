# Round 7, focused review B: physics, pursuit and balance

Reviewer B, independent model reviewer. I judged only from code, committed data and my own headless re-runs. **I am a model, not a human playtester.** Nothing here says whether a person finds the chase satisfying. Every win rate below is a simulated driver on the game's own engine.

Scope:
- `/home/claude/sf-wo` @ `68f200a` (pass5-whiteout: P1 commits `754bd50`, `651c646`);
- `/home/claude/sf-r7p` @ `e79e7bf` (r7-pursuit).

I modified no file in either repository. My scratch harness and outputs are in `/tmp/r7/b` and `/tmp/r7/c`.

---

## Summary

| | Verdict |
|---|---|
| (a) Merge the pursuit redesign (`states`) into the RC | **No.** I agree with PURSUIT.md: keep it experimental. On top of the missing human playtest there are code-level gaps: the stamina bound can be bypassed, the HUD drops SPRINTING while the sprint speed is still being carried, and the "own pace" does not do what the player-facing text says. The A/B has coverage holes for v2, the branch default, and was run on round-6 balance, not on the P1 settings. |
| (b) P1 balance change (`directKeep` 0.7, Fjord Hard ×1.00) | **Keep it; it does what it claims.** Classic Hard Sprint and Standard are winnable by the expert driver with a human snowball reader in all six cells, and I reproduced this on held-out reader seeds. It does **not** fully meet the work order. The regression test is weak: it passes on the round-6 Whiteout settings, which were the defect. The README leaves out a Classic result that contradicts the keyboard strategy. Held-out n = 24 with no intervals. W-101 flawless losses remain widespread on Alpine Hard Standard. |
| Score: physics, pursuit and balance | **7.5 / 10** (see the end) |

---

## Part 1: P1, Classic Hard winnable (release-candidate branch)

### What changed (verified in code)
- `src/yeti/Snowballs.ts:64`: `directKeep` 0.55 → 0.7.
- `src/world/biomes/fjord/biome.ts:196`: Fjord `difficultyPace.hard` 1.02 → 1.00. Whiteout stays 1.02; Alpine is unchanged.
- Snowballs exist only on Hard (`GameSession.ts:166`). The game and the simulator use the same constants (`GameSession.ts:794`, `simulate.ts:233`). **Normal is untouched (confirmed).**
- The human reader `HUMAN_DODGE` (`src/game/simulate.ts:60`, used at line 166) works like this:
  - it ignores a mark until 0.6 s after the throw;
  - 25 % of marks are never noticed, decided by a deterministic per-ball hash;
  - it sidesteps at 0.4 strength.

  This is a reasonable model of limited human reaction, not superhuman dodging. Its parameters are still a model's choice: the work order asked for playtest-derived values where possible, and there are none yet.

### My reproductions

The harness is `/tmp/r7/b/p1.probe.test.ts`. It calls the repository's own `measure()` with the same arguments as `classic_hard_winnable.test.ts`.

Run commands:
```
cd /home/claude/sf-wo
OUT=/tmp/r7/b/p1a.jsonl JOBS="$(cat /tmp/r7/b/j1.json)" npx vitest run --config /tmp/r7/b/vitest.config.mjs
OUT=/tmp/r7/b/p1b.jsonl JOBS="$(cat /tmp/r7/b/j2.json)" npx vitest run --config /tmp/r7/b/vitest.config.mjs
npx vitest run tests/unit/classic_hard_winnable.test.ts -t "whiteout sprint"   # passed, 38 s
```

Classic Hard, expert driver (progressive tuck, poles, weather reader), human reader:

| Cell | Settings | Reader seeds | Result | Wins |
|---|---|---|---|---|
| Alpine Sprint | final | 101–110 (held-out) | `cvccvvcvcv` | 5/10 |
| Alpine Standard | final | 101–110 | `cvcccvvvcc` | 4/10 |
| Fjord Sprint | final | 101–110 | `vvcvvcvvvv` | 8/10 |
| Fjord Standard | final | 101–110 | `cvvvvvvvvv` | 9/10 |
| Whiteout Sprint | final (×1.02) | 101–110 | `vvvvcvvvcc` | 7/10 |
| Whiteout Standard | final | 101–110 | `vvvvvvvvvv` | 10/10 |
| **Whiteout Sprint, kbhold** | final | 1–10 | `cccccccccc` | **0/10** |
| Whiteout Sprint | round 6 (0.55, ×1.02) | 1–8 (the test's seeds) | `vccccccv` | **2/8** |
| Whiteout Standard | round 6 | 1–8 | `cccvcvcc` | **2/8** |

- The README's Classic rates reproduce within noise on reader seeds it did not tune on.
- All six cells are winnable with the shipped expert.
- My round-6 Whiteout Sprint string matches the committed `classic/C0_expert.jsonl` seeds d1–d8 exactly. The harness is deterministic, as claimed.

### Findings

**B7-1 (major): the permanent regression test would not have caught the Whiteout half of the defect it exists for.**
- `tests/unit/classic_hard_winnable.test.ts:18-19` runs 8 reader seeds and needs 2 wins.
- On the round-6 settings, Whiteout Classic Hard Sprint and Standard each score exactly 2/8, so they **pass**. That is my run above, and it matches `C0_expert.jsonl` d1–d8.
- B6-1 named Fjord **and Whiteout** Classic Hard Sprint. The README (lines 88–90) truthfully lists the three cells that fail on round 6 but does not say that the Whiteout cells pass.
- A 2/8 floor is a 25 % bar (Wilson 95 % interval 7–59 %). It cannot tell a 25 % cell from a 60 % one.
- The final settings clear it only narrowly: Alpine Standard and Fjord Standard win 3 of the 8 test seeds (`C2_expert.jsonl`).
- The work order (`ROUND7_WORK_ORDER.md` item 3) asked for a test that "fails if any location's Classic Hard Sprint or Standard is lost by the shipped expert with 0 crashes". The test tolerates 6/8 clean losses.

Suggested fix: raise the bar. For example, at least 4 of 8, or at least 50 % over 12 seeds, plus at least one win with the perfect reader. Add a second technique (binary) for Whiteout. Pin the round-6 settings as a negative control that must fail.

**B7-2 (major): the README leaves out a Classic result that contradicts the keyboard strategy.**
- README line 44 shows "—" for C2 kbhold on Whiteout. The committed data has the run:
  - `classic/C2_kbhold.jsonl`, Whiteout Sprint at ×1.00: **1/20**;
  - `C0_kbhold`, Whiteout Sprint at ×1.02: **0/20**.
- At the shipped ×1.02 with keep 0.7 there is no kbhold row at all. I measured **0/10** (Wilson 0–28 %).
- "Hold the full tuck through moderate turns" is the keyboard strategy that round 6 (W-101 status) offered as the alternative keyboard technique. On Whiteout Classic Hard Sprint it essentially never wins, even at ×1.00.
- The binary tuck does win there (11/20), so the course is still winnable by a non-expert technique. Even so, a known keyboard-strategy failure on the flagship course was left out of the table the owner reads.
- It also matters for work-order item 6, the keyboard-tuck hint.

**B7-3 (major): the Whiteout Classic Sprint losses are a pace knife-edge, not snowball damage, so the `directKeep` change does not address them.**
- In `classic/WO1.02_expert.jsonl`, **7 of the 8 Sprint losses took zero snowball hits**. All of them are caught at 81–95 s, in the first chase.
- My held-out run shows the same pattern (seed 109: caught, 0 hits). So does my round-6 run (3 of 6 losses with 0 hits).
- The reader seed changes the outcome only through small path perturbations: dodges of marks that would have missed anyway. The cell is about 60 % (Wilson 39–78 %) because the first chase is decided on a margin of a few metres.
- The README's account ("each hit cost so much ground") is right for Alpine and Fjord Standard. It is not the mechanism on Whiteout Sprint.
- The round-6 work order asked for Fjord and Whiteout to be re-tuned between ×1.00 and ×1.02 because B had measured a 4.6–6 m margin. Whiteout was kept at ×1.02 for range reasons that are stated, and the thin margin is untouched.

**B7-4 (major, carried over from W-101/B6-3 and still open): many fresh Hard courses are lost by every modelled clean technique.**
- I pooled R7V `expert`, `expert_attentive`, `kbhold` and `binary` (Whiteout: `validate_wo102`). These are courses lost by **every** technique with **0 crashes**:

  | Location | Sprint | Standard |
  |---|---|---|
  | Alpine | 6/24 | 12/24 |
  | Fjord | 4/24 | 5/24 |
  | Whiteout | 2/24 | 2/24 |

- Many Alpine Standard losses happen at 15–30 % of the course. Five of them (R7V-01, -02, -12, -16, -18) are lost by the *attentive* expert with **0 snowball hits and 0 crashes**.
- That is the "flawless descent lost on Hard" defect W-101. It is still OPEN in `DEFECTS.md:121`. The route-look cap experiment (`75df7ab`, `data/cap/`) was not adopted.
- The README reports Alpine as "inside the range for expert and kbhold" without this per-course view.
- This is outside ruling 2's literal wording, which is Classic only. It is inside the work order (item 4) and inside the release gate for this category.

**B7-5 (minor): held-out validation is below the work order's standard and mixes configurations in one table.**
- R7V uses n = 24 per cell, with no Wilson intervals. Work-order item 4 asks for n ≥ 32 with intervals. For example, expert Alpine Standard 8/24 = 33 % has an interval of 18–53 %; Fjord Sprint 20/24 has 64–93 %.
- In the README's held-out table (lines 63–70), the Whiteout "attentive" and "intermediate" rows were measured at ×1.00, not the shipped ×1.02. The README says so in a footnote.
- The Whiteout sloppy driver had poles and progressive tuck while the other locations' sloppy drivers did not. Also footnoted.
- This disclosure is honest, but those rows are not evidence for the shipped setting.
- Data rows do not record `directKeep` or the difficulty pace. The `pace` field is the encounter pace. Provenance rests on file names alone (`classic/*.jsonl`, `skip_hard.json`).

**B7-6 (minor): with keep 0.7, Fjord Standard runs absorb about 10 direct hits.**
- Mean hits are 10.2 (C2 expert) and 12.2 (intermediate reader) in `classic/C2_*.jsonl`; held-out Fjord Standard is 9–12.
- The README's "about four direct hits" per Hard run holds for Alpine and Whiteout Sprint, not for Fjord Standard.
- No change is needed for winnability. The concern is that snowballs become a slow drain rather than a decision; that is for the playtest.

**Confirmed (no finding):**
- Normal is untouched.
- Course identity is unchanged: no course or terrain edits in `754bd50`.
- Watch/skip parity: `data/skip_hard.json` has one identical state per location × style across all skip moments. It covers Sprint only, which is sufficient for the hand-off.
- The README states the Fjord/Whiteout Sprint range overshoot and the "Classic is harder than average" trade-off openly. That is the honest part.

---

## Part 2: the pursuit redesign (r7-pursuit, mode `states`)

### Does it hide the legacy curve?
No.
- In states mode both the near/far `pressure` term and the far cap rise are zeroed (`YetiAI.ts:358-359, 384`). A unit test pins this: `pursuit_states.test.ts`, "legacy near/far terms play no part". It passes; I ran the file and got 7/7.
- What remains is a **gap-triggered** boost: hunt above 110 m, +9 m/s. That is the same 9 m/s as `catchUpBoost`. It is now a step that is announced, time-limited and rate-limited instead of a hidden smooth function, which fits "openly communicated, gap-holding".

### Do the bounds and hysteresis hold?

My reproduction (`/tmp/r7/c/states.probe.test.ts`; run with `cd /home/claude/sf-r7p && npx vitest run --config /tmp/r7/c/vitest.config.mjs --reporter=verbose`) drives the real `YetiAI` on a 15° stretch with a scripted gap:

| Scenario | State sequence | Sprinting (s) |
|---|---|---|
| steady 200 m lead | tell 0.6 → hunt 1.5 → winded 12.5 → tracking 18.5 → tell 26.5 | 22.0 over 40 s, as designed |
| **lead 200 m, dip to 60 m for 1 s at 11 s, then 200 m** | hunt 1.5 → tracking 11.0 → **tell 12.0 → hunt 12.9 → winded 23.9** | **21.7 s of sprint in 22.4 s, never winded in between** |
| hunt, then gap falls to 30 m | hunt → closing 6.0 | 1.47 s in "closing" faster than own pace + 1 m/s |
| winded, close (30 m), then far | winded 12.5 → tracking 18.5 → closing 19.0 → **tell 22.0** (rest should block until 26.5) | — |

**B7-7 (major): the stamina bound can be bypassed.**
- A hunt that ends early because the gap fell below 70 m goes straight to `tracking` (`YetiAI.ts:431`). It sets no rest and no winded spell, so the next hunt starts with full stamina once the gap passes 110 m again.
- In the committed v2 data (`ab_v2c/states_{expert,sloppy}.jsonl`), **46 of 1,626 hunts** start less than 14 s after the previous one ended. Example: SEED-542553945-SPR-H Alpine Hard, a hunt from 88 to 96 s, tracking for 8 s, then another hunt at 108 s reaching 29.9 m/s.
- This contradicts the player-facing promise in `PURSUIT.md:24`: "He can only keep a sprint up for about 11 seconds. Then he is WINDED … needs another 8 seconds before he can sprint again."
- A related path: `closing` → `tell` ignores `restLeft` (`YetiAI.ts:423`). It needs a gap jump from under 50 m to over 110 m, so it is unlikely in play (minor).
- Fix: model stamina as a draining and refilling budget, or apply winded/rest after any hunt longer than a few seconds.

**B7-8 (major): the HUD says the sprint has ended while the sprint speed is still being carried.**
- Effort decays at 0.6/s (`YetiAI.ts:440`). When the state leaves `hunting`, he keeps up to +9 m/s for about 1.7 s, and the HUD drops SPRINTING at once (`Hud.ts:434-435`).
- In v2 data, 1 % of `tracking` samples (102 + 76) and 13 Hard `closing` samples show Yeti speeds above 22 m/s. Own pace at most is 16.5 × 1.33 = 21.9. In winded, the first ~1.7 s is also above own pace.
- The body pose and breathing use `effort`, so they do show it.
- But `PURSUIT.md:24` says "closing: back to his own pace". In code, a Yeti that sprints into the 35 m zone carries sprint speed into lunge range, labelled CLOSING/MOVE! rather than SPRINTING. That is exactly the "invisible" effort the ruling forbids, if a small one.
- Fix: derive the HUD tag from `effort > ε` as well as the state, or keep the state `hunting` until effort has decayed.

**B7-9 (major): "own pace" is not terrain- or snow-based as described.**
- In states mode `pace = YETI.baseSpeed` (16.5), not the terrain line (`YetiAI.ts:355`; the terrain line is used only in `terrain` mode).
- Slope enters only through the steep penalty, which makes him *slower* above 17°, and through the gentle cap below 12°.
- So "faster on steep ground" (`PURSUIT.md:24`) is false beyond 17°. Between 12° and 17° he is flat.
- Snow type plays no part in the Yeti's speed in any mode. Off-piste and canopy do (`YetiAI.ts:345-347`).
- The ruling says "terrain, obstacles, snow and biome still matter". Terrain, obstacles and biome (through `speedMul`) do; snow does not. The player-facing text over-claims.

**B7-10 (major): on Hard, states is faster than legacy at its peaks, and the doc understates the peak.**
- `PURSUIT.md:78` says states is "never above own pace + 9: 26–28 m/s". In the committed data, Hard hunting reaches **30.0 m/s** (`ab_v1`/`ab_v2c` `states_*`). That is within own + 9 because Hard `speedMul` is higher, but outside the stated 26–28.
- Legacy's Hard peak in the same seeds is **27.1** (`ab_v2c/legacy_*`; SUMMARY L vmax 21–24 against S vmax 24–28 on Hard).
- The "replaces a hidden +16 m/s" argument is a Normal-mode argument. On Hard, states adds faster peaks than legacy had. Outcomes are about equal (see below), but the narrative should say so.

**B7-11 (minor): the caption and rumble throttle does not reduce clutter in the common case.**
- A full cycle is tell 0.9 + hunt 11 + winded 6 + rest 8 = 25.9 s, which is longer than the 25 s quiet window (`GameSession.ts:15, 1342-1355`).
- So an expert far ahead on Normal gets a caption and a rumble on **every** sprint, about 2.2 sprints per minute on Alpine Normal (my count from v2 traces), plus a "winded" caption each cycle.
- The throttle only suppresses re-sprints after early exits. "Without clutter" is a playtest question, but the stated mechanism does not do what the doc implies (`PURSUIT.md:63`).

### Cues: present?

| Requirement | Where | Status |
|---|---|---|
| Animation | `animation.ts` gallop adds the effort/winded pose, eased in `YetiModel.ts` (×3/s, ×2/s); gallop is fully blended above 10 m/s, so it is visible at chase speeds | present |
| Audio | roar at every tell (`GameSession` announcePursuitState); `yetiBreathTargets` faster/louder/longer reach with effort, slow panting when winded | present |
| HUD state | SPRINTING (amber) / WINDED (blue), steady colour classes, no flashing | present (but see B7-8) |
| Non-visual accessible cue | roar every tell; breathing; rumble (throttled); caption in the `aria-live=polite` region (throttled) | present. A screen-reader user gets the text announcement at most once per 25 s; the HUD label itself is not live. Acceptable. |

### Does the A/B support a merge?
Strengths:
- The tension table and the whole-run win rates recompute exactly from the committed data.
- Normal: skilled 0/54, competent 6/54, early crash 9/54, late crash 14–15/54, poor route 31–32/54, cautious 54/54 in both modes.
- Hard whole-run outcomes are within 1–2 of 12 per cell. The expert's Hard total is 35/72 for legacy against 33/72 for states (v2c).
- Late-crash regain improves (median 49 m → 64–71 m).
- Legacy terms are measured (`legacy_terms.json`).

Gaps against ruling 1's A/B list:
- **B7-12 (major): v2, the branch default, is only partly measured.** `ab_v2`/`ab_v2c` contain states runs for the expert, sloppy and tension drivers only. There are **no v2 states runs for kbhold or binary, Endless, or skip/watch parity**: `states_endless*` and `skip_*.json` exist only in `ab_v1`. "Keyboard/controller" is covered only by kbhold/binary in v1. No analog-controller driver is labelled as such.
- **B7-13 (major): the A/B was run on round-6 balance.** r7-pursuit branches from `13fdb86`: `directKeep` 0.55 and Fjord ×1.02 (`Snowballs.ts:62`, `fjord/biome.ts:195` on that branch). A merge would combine states with the P1 settings untested. It would also have to re-pass the new Classic regression test, which was never run with states.
- **B7-14 (minor): states brings closer calls on Whiteout Normal.** Median closest gap for sloppy on Whiteout Normal Standard is 32 → 18 m, and kbhold 70 → 57 m (`ab_v1/SUMMARY.txt`). Not a guaranteed near-catch, but a measurable tension shift on one location that the prose does not name.
- **Human question: unanswered.** The sim shows states reproduces legacy *outcomes*. Whether a sprint every ~26 s for 33–46 % of a Normal chase reads as fair and satisfying cannot be judged by me or by the simulator. The ruling makes satisfaction a merge condition.

**Recommendation (a):** do not merge. Before a playtest build:
- fix B7-7, B7-8 and B7-9 (text or code);
- re-run the v2 A/B on top of the P1 settings, including kbhold/binary, Endless, parity and the Classic regression test.

---

## Recommendation (b): P1
Keep `754bd50` in the release candidate. It is minimal, Hard-only and measured, and it reproduces. Before calling P1 closed:
1. Strengthen the regression test (B7-1) so that it fails on the round-6 settings in **all** six cells.
2. Put the kbhold Whiteout Classic Sprint result (0–1/20) in the README table (B7-2), and route it to the keyboard-tuck hint question (item 6).
3. State that Whiteout Classic Sprint at ×1.02 is a first-chase knife-edge unrelated to snowballs (B7-3), or re-tune it within ×1.00–1.02 as the work order asked.
4. Bring held-out validation to n ≥ 32 with Wilson intervals, at the shipped settings only (B7-5).
5. Keep W-101 (B7-4) visibly open. It is the larger fairness problem in this category.

## Score: physics, pursuit and balance: **7.5 / 10**
- **For it:** P1 makes every Classic Hard cell winnable by realistic, reaction-limited play, and I reproduced that on held-out reader seeds. Normal and parity are intact. The pursuit redesign is honest in intent, removes the hidden curve and is correctly held back.
- **Against it:**
  - the permanent regression test would not catch the Whiteout half of B6-1;
  - a contradicting keyboard result is left out of the README;
  - half of fresh Alpine Hard Standard courses are still lost by every clean technique (W-101);
  - the pursuit's stated stamina and "own pace" guarantees do not hold in code.

That is below the 9/10 gate.

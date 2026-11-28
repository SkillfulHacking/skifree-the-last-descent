# Whiteout Ridge, round 6: Reviewer F (hostile critic, overall player experience)

- **Role:** Reviewer F. I own category 8, overall player experience. My scores in the other categories are low confidence (lc).
- **Nature:** I am a **model reviewer, not a human playtester.** I looked at still renders, data, my own simulator runs and the source. I did not play at frame rate, hear the audio or feel the rumble. GPU time is unmeasured (SwiftShader).
- **Build:** frozen candidate `adc28b1`.
  - My experiments ran on a copy of `/tmp/r6rev` at `/tmp/f6z`, with `node_modules` symlinked. Outputs are in `/tmp/f6/`.
  - The evidence renders are from `610de8e`. Its `src` differs from `adc28b1` only in the Normal menu note and `playtestLog.ts`, so the renders stand for the candidate.
  - The only file I wrote in the repository is this report.
- **Independence:** I opened no other round-6 `REVIEW_*` file and nothing under `round-6/art/blind/`. I read my own round-5 report and round-5 `CONSOLIDATED.md`. I know what the blind read says only from the three lines of it quoted in `CANDIDATE.md`.
- **Order of work:**
  1. **Images, before any developer document:**
     - all 32 shots in `candidate/evidence/whiteout/`, at full size;
     - `whiteout_rcm/`: a pixel diff against the default set, then full views of the shots that differ most (14, 15b, 22, 25);
     - the 16 `strip_high/whiteout_*` frames, as two contact sheets;
     - all six `art/candidate/C3` frames, as a contact sheet;
     - each manifest's `intent`, `observed` and `front` fields.
  2. **Then the developer documents:** `CANDIDATE.md`, `OWNER_DECISIONS.md`, `DEFECTS.md`, `balance/r6/README.md`, `candidate/perf/README.md`, `candidate/e2e/gate_summary.log` and the owner's brief.
  3. **Then source, data and my own runs:**
     - source: `CourseConfig.difficultySummary`, `environment.ts` (rim guard), `rescueVictory.ts`, `simulate.ts` (snowball dodge), `tension.measure.test.ts`;
     - data: `balance/r6/data/catchup/{legacy,gterm}_sloppy.jsonl` and `candidate/balance/*.jsonl`;
     - my runs: 156 whole-chase simulator runs on fresh seeds (§F6-2).

---

## Verdict: category 8 = **8.4 / 10**. FAIL against the 9/10 gate. Would I ship this location? **No.**

This round fixed the round-5 problems that hurt a player most in the game itself:
- **On Normal, a clean expert is never caught** on my 13 fresh seeds (0/26 runs).
- **A mid-chase crash is now recoverable.** After the low point the lead comes back by a median ~97 m.
- **Catches no longer pile up at the hut door** the way they did in round 5.
- **The welcome beat has the skier in it, and the lantern has a hand.**
- **The Hard menu note is honest about what Hard changes.**

The weaker part of the experience is still what the player sees most:
- **The clear-weather opening still reads as a valley under a smoky smear, not a ridge.** The developer's own blind read says the same.
- **In a storm the edge and the drift rows disappear.** Only the orange poles and amber lamps are left.
- **The ending loses its storm-to-shelter contrast.** The searchlight beat plays under a clear dusk sky, and the "storm breaks" shot that follows is *hazier* than the one before it.

The owner's release rule also requires a human playtest, and none has been run. The questions that decide category 8 can only be answered at frame rate by people:
- Is the late-chase squeeze a thrill or a grievance?
- Can a human read the drift flags in a whiteout?
- Can a human dodge ~25 snowballs a run on Hard?
- Does the hidden catch-up feel unfair?

**Without that playtest I cannot award 9, whatever the stills show.**

### Plain answers to the three questions
- **Is Whiteout Normal fair, tense, readable and enjoyable?**
  - **Fair: yes, in the model.** No clean run is lost. A crash costs ground and can be won back.
  - **Tense: yes.** The competent reader spends a median 89% of a Sprint chase with the Yeti inside 110 m, and sees CLOSING for a median 12 s.
  - **Readable: in a storm, only partly.** Captions, the wind arrow, the lamps and the poles carry it. The drift mound, the edge and the drop do not read.
  - **Enjoyable:** I cannot judge it from stills (F6-8).
- **Is Hard honest?**
  - **The label is.** "38% stronger hazards · storms build over long courses · the Yeti throws snowballs · the Yeti at about Normal pace" matches the code.
  - **The win-rate claims are not.** The model driver that produced them dodges snowballs with perfect foresight (F6-5). Human Hard is likely much harder than the reported 83–92% on Sprint.
- **Does the rescue ending land?** Mostly.
  - The arrival, welcome, lantern, recoil and RESCUED title read in order, and they are charming.
  - The storm-to-shelter contrast, the emotional engine of the sequence, is lost on screen (F6-4).

---

## (a) Scores

| # | Category | R5 | R6 | Justification (evidence) |
|---|---|---|---|---|
| 1 | Visual art direction (lc) | 7 | **6.5** | **Better:** the station, rescuers and lantern (`20`–`22`); the storm frames (`05`, `28`, `29`). **Worse or unchanged:** a dark, floating, smoky smear across the left half of every clear frame (`01` x 100–640 y 250–390; `02`, `03`, `06`, `07`, `11`, `27`); rim "spires" that read as speckled tombstones or shark fins (`07` x 140–460 y 320–430, with noisy dotted edges); `08`, a stepped kerb with a seam; `10`, a blotchy grey slope against a flat grey sky; cave shards still reading as paper birds (`13`, `14`). The developer's own blind read: the cloud deck reads as "smoke or dark water" and the spires as crags. |
| 2 | Environmental uniqueness (lc) | 7 | **6.5** | Every gameplay frame is a trough: a big snow wall on the right, a low rocky lip on the left (`01`–`07`, `27`, C3 all three clear frames). `09` ("over the edge, 500 m into the valley") shows a tor filling the frame, not a drop. The edge reads at 5–6/10 in clear weather and 1–3/10 in storm (`CANDIDATE.md` l.82–85). The rescue station is the location's one unmistakable identity. |
| 3 | Skiing and hazard mechanics (lc) | 7.5 | **7.5** | Caption, arrow and push agree (`04`/`05` ←, `28`/`29` →). The drift rows are still almost invisible as shapes (`29`): the way through is carried only by the two orange signs (x 497 and 626, y ≈ 415). Two different storm systems have different captions on screen at once (front: `29`; blizzard cell: `28`), plus snowball and Yeti lines (`18`). |
| 4 | Difficulty and fairness (lc) | 7.5 | **8** | Normal is fixed in the ways that matter (§F6-2). Hard is honestly labelled, but its rates rest on a perfect-foresight dodge (F6-5) and on drivers: my weather reader wins Hard Sprint 7/13 and Standard 3/13, against the developer's expert at 83–92% and 38–42%. |
| 5 | Cinematics (lc) | 7.5 | **8** | **Fixed:** the welcome beat has the skier (`21`); a gloved hand holds the lantern (`22`); the beam edge is soft (`24`). **Open:** the storm reads as clear dusk in `23`/`24` and thickens again in `25` (F6-4); the leap happens only in the inset (strip 07–14); the reveal (`26`) is a hut on a flat white plain with no ridge. |
| 6 | Performance and stability (lc) | 7.5 | **7.5** | 7 gross shader links in play against a target of ≤ 2; 12 CPU frames over 16 ms in 6 km on high; largest cave slice 17 ms (perf README). GPU time unmeasured. |
| 7 | Accessibility and controls (lc) | 8.5 | **8.5** | RCM holds the cave turn (`whiteout_rcm/15b` is identical to `15`) and makes the crane a static wide (`rcm/25`). RUN. is fitted between the inset and the skier (strip frames 07–12). I did not test UI 150%. |
| **8** | **Overall player experience (owned)** | **8** | **8.4** | Up: a fair, recoverable Normal chase, the payoff beats fixed and an honest Hard label. Held below 9 by F6-1, F6-3, F6-4 and F6-5, and by the missing human playtest (F6-8), which the owner's rules make a precondition. |

---

## (b) Findings

### F6-1. Major (categories 1, 2 and 8; W-065 and W-093 carried, F5-2 carried): the clear-weather view still does not say "ridge"
**Evidence (images):**
- **The smear.** In every clear third-person frame a dark, soft-edged horizontal smear hangs in mid-air over the left (drop) side:
  - `01` x 100–640, y 250–390;
  - `02` x 170–700, y 200–330;
  - `06` x 0–560, y 280–400;
  - `07`, `11`, `27`, and the C3 clear frames.
  - It is meant as cloud-deck shadow and billows. It reads as smoke from a fire, or an oil streak. The blind read in `CANDIDATE.md` l.84 says "smoke or dark water".
- **The composition.** The piste sits in a trough:
  - a high wall on the right fills 40% of the frame (`01`–`07`, `27`);
  - on the left, a row of slanted, speckled slabs (`07` x 140–460, `11` x 190–560).
  - Nothing tells the player there is a 500 m drop beyond the slabs.
  - The vista shots meant to prove it fail their own intents. `09` ("the flank falling ~500 m into the valley") is a tor in close-up. `10` ("the rocky crest and its tors, sky behind it") is a blotchy slope against flat grey, with no tors.
- **The storm wall** is softer than in round 5, but a pale, serrated paper-cut silhouette still stands behind the right crest in `01` (x 850–1200, y 90–170), `06` and `07` (x 780–1000, y 120–220).

**Player impact:**
- The first 30–60 s of every run, the trailer frames and the store screenshots all show a valley with a smudge.
- The name "Whiteout Ridge" is not earned until the hut appears.

**What would fix it:**
- Either remove the smear or make it read as cloud (lit tops and gaps, and no dark core darker than the rock).
- Give at least one stretch of the course a visible drop from the gameplay camera: a point where the line passes within ~20 m of the lip on a convex roll, or a camera framing at a scenic point.

**How to verify:** a fresh blind read on the candidate SHA names a drop or ridge edge on the left in clear weather at ≥ 8/10, and names the smear as cloud.

### F6-2. Positive, with a minor residue (categories 4 and 8; F5-3): the Normal chase is now fair and recoverable, but the Sprint lead still bleeds toward the finish
**My run:**
- `tension.measure.test.ts`, patched in `/tmp/f6z` only: chase to the finish (`CHASE_M=20000`), and record skier z, skier speed and Yeti speed every 2 s.
- Whiteout, Classic + F6Z-01…12 (never used by the developer), Sprint and Standard.
- Behaviours: skilled (the weather reader), competent (one sloppy turn every 12 s) and lateCrash.
- 78 Normal rows and 78 Hard rows.

| Whiteout Normal, 13 seeds | Caught Sprint | Caught Standard | Median min gap S / St | Peak lead, median (max) S | CLOSING median (s) S / St |
|---|---|---|---|---|---|
| Skilled (clean expert) | **0/13** | **0/13** | 45 / 49 m | 129 (149) m | 0 / 0 |
| Competent | **3/13** | **3/13** | 37 / 28 m | 115 (139) m | 12 / 22 |
| Late crash (20 s) | 2/13 | 1/13 | 26 / 44 m | — | 9 / 6 |

**What is better than round 5:**
- **Clean expert:** caught 0/26, against 1/13 Sprint in round 5. On these seeds no blizzard pair catches a clean run.
- **Recovery is real:**
  - After a 20 s crash the gap falls by a median 78 m (Sprint) or 62 m (Standard).
  - The escapes then **regain a median 97 m / 96 m** after the low point.
  - The competent Standard escapes also regain a median 96 m after their deepest dip.
  - The owner's "a skilful recovery has a measurable chance to rebuild the lead" is met.
- **Finish clustering is down:**
  - In the developer's catch-up data (`gterm_sloppy.jsonl`) no Whiteout Normal catch is within 1.6 km of the finish.
  - On my seeds, the competent Sprint escapes end a median 55 m clear.

**What remains:**
- **The Sprint lead still bleeds toward the finish.** For the competent player, the deepest dip after the early peak is at the finish in **11/13** Sprint runs, with a median regain of **0 m** after it. The developer's own `gterm_sloppy.jsonl` shows the same: 10/11 escapes, unchanged from `legacy_sloppy.jsonl`.
- **The developer's "closest point moved from 1.0 to 0.5" does not hold on my metric.** The absolute minimum moved to the hand-off, because the final gap is now larger than the start gap. The shape did not change.
- **Where the 3 Sprint catches happened:** z 2,668, 2,795 and 2,965 of 3,000, i.e. 332, 205 and 35 m from the hut.
- **Why:** on the last ~500 m the competent skier runs 14–17 m/s and the Yeti holds 17.5 m/s (F6Z-01 trace).

**Player impact:**
- A closing chase into the hut can be good drama. It also sets up "a deep growl, much closer" (`20`).
- In 3 runs out of 13, the closing ends in a catch within sight of the finish, decided by a gentler run-out rather than a mistake.
- Whether that feels like a photo finish or a robbery is a playtest question.

**Severity:** minor (it was Major in round 5). It does not block a 9 by itself.

**What would fix it, if the playtest calls it unfair:** a slightly steeper or sheltered last 500 m on Whiteout. Not a Yeti change.

### F6-3. Major (categories 3, 4 and 8; W-008, W-065 and W-062 carried): in a storm the player navigates by signs alone, and the edge is a penalty they cannot see
**Evidence:**
- **The drift row in `29`** (intent: "a drift row ~1201 m, its gap 15 m off the line, marked by the orange poles"):
  - the mound itself is not distinguishable from the snow anywhere in the frame;
  - the only information is two orange signs at x 497 and 626, y ≈ 415;
  - the "drifts" visible near the skier (x 530–720, y 540–720) look like translucent lumps under the skis.
- **The rim in storm** (`28`, C3 `*_storm`): white on white. The rim is 43–63 m from the line (C3 manifest `rimFromLine`), and the developer's blind read gives the edge 1–3/10 in storm.
- **Going over the rim** relocates and crashes the skier (`environment.ts:316-324`, "put back on the piste, crashed").
  - On Normal, with the Yeti at 30–60 m, a crash is a likely catch: a 20 s crash with ~100 m in hand already costs a median 78 m.
  - The model drivers never go near the rim (0 cornice relocations in 910 Whiteout rows of `candidate/balance`), so the simulator measures nothing here.

**Player impact:**
- The location is called Whiteout, and the storm is ~half the run.
- A human who cannot see the mound or the edge is choosing between poles they can see and a penalty they cannot.
- That may play fine. A human who loses the line in a blizzard cell and drifts 40 m may also hit a "you went over the edge" crash they never saw coming.

**What would fix it:**
- Make the drift mound read in storm: a darker lee shadow, a wind-scoured crest line, and a plume that reads at 60 m.
- Add one more storm cue for the edge: the existing red rim lamps closer to the line, or a ground-level line of lamps.

**How to verify:** in the human playtest, the T3 drift-row success rate, the number of rim relocations, and players' answers to "did you know where the edge was?".

### F6-4. Major (categories 5 and 8; new framing of W-042, W-083 and W-104): the ending's storm-to-shelter contrast does not read
**Evidence:**
- `rescueVictory.ts:43` holds `RESCUE_STORM = { visibility: 20, … storm: 1 }` until the break at 13.6 s. The manifests confirm a storm of 0.80–0.94 for every beat from `20` to `26`. The frames do not show it:
  - **`20`:** the hut, the tower and the snowcat are crisp at ~20–30 m, and there are no driving streaks.
  - **`23`:** the hillside and trees on the far skyline (x 1250–1300, y 210–320) are visible, and the sky is clear pale blue (y 90–260).
  - **`24` (the hit):** a clear, cloudless dusk sky over a dark plain, with a few flakes.
  - **`25` (the storm breaking):** *more* haze than `24`, with a brown haze band across x 0–900, y 180–330. The "break" visually runs backwards.
  - **`26`:** clear sky with pink clouds. Fine on its own, but it is the third weather state in four shots.
- The searchlight hit in `24` is a faint yellow haze (x 650–870, y 330–420). The lit pool at the Yeti's feet does the work. `24c` and `24b` contain no light source at all, so the recoil reads as the Yeti shading his eyes from nothing.
- **What does work:**
  - `21`: rescuers waving, the skier arriving;
  - `22`: the lantern in a gloved fist;
  - `24c`: the recoil pose;
  - `26`: the RESCUED title;
  - the beat order.
- The two rescuers in `22` hold both hands at their ears (x 260–420, y 360–450). That reads as alarm or "I can't hear you" rather than welcome (minor).

**Player impact:**
- The ending's emotional engine is "out of the white, into the light, and the storm lets go". On screen, the white has already gone before the light arrives, and it comes back after the Yeti leaves.
- The sequence is still pleasant, but the payoff is softer than the design.

**What would fix it:**
- During 0–13.6 s, keep driving snow streaks and a visibility at which the hut emerges from the white in `20`.
- During the gloom beat, keep the sky storm-dark, not clear dusk.
- Make `25` visibly clearer than `24`.
- Keep the lamp or beam in frame in `24c`, or rim-light the Yeti from the lamp's side.

**How to verify:** a frame sequence `20`→`26` in which mean sky luminance and visibility rise monotonically from `24` onward, and Reviewer C does not list it.

### F6-5. Major (categories 4 and 8; new): Hard's win rates rest on a perfect-foresight snowball dodge, so "Hard is honest" is not established for humans
**Evidence:**
- **How the model dodges** (`simulate.ts:130-158`): with `dodge`, the driver reads every live snowball's exact landing point and flight time, predicts its own position across the whole danger window, and steers out. It has no reaction time, no perception range and no fog limit. The drift rows have a 60 m read cap; snowballs have none.
- **What that produces** (`candidate/balance/expert.jsonl`, Whiteout Hard):
  - 22 throws per run;
  - 0.07 direct hits per run;
  - about 6 "snowball near" log entries per run;
  - binary and kbhold: 30 throws, about 0.06–0.1 hits.
- A snowball's marker is readable (`18`: a red light pillar). Even so, a human dodging 99.7% of 22–30 throws per run while racing a Yeti is implausible.

**What follows:**
- Whiteout Hard Sprint "83–92% for the reader" (`balance/r6/README.md` §5) is an upper bound.
- My own weather-reader runs, with the same dodge, already win only **7/13 Sprint** and **3/13 Standard** on Hard (late crash: 2/13, 1/13). The rates depend heavily on the driver.

**Is the label honest?** Yes.
- `difficultySummary()` (`CourseConfig.ts:289-304`) lists the real changes.
- Its "the Yeti at about Normal pace" sits at 2.96% against a 3% threshold. The developer's own sweep shows that 2% of pace moves Whiteout Hard Standard keyboard wins from 33% to 4%. "About Normal pace" is literally true, but the pace is not a small factor in the outcome (minor).

**What would fix it:**
- Give the dodge a reaction delay (~0.3–0.5 s) and a visibility limit like the drift reader's, and re-report Hard.
- Then let the playtest's "Try Hard" task set the band.

**How to verify:** Hard ladder rows with the human-limited dodge; the playtest's Hard hit rate.

### F6-6. Major (owner policy, category 8; ruling 2): the build still ships the hidden catch-up the owner called unacceptable
**Evidence:**
- `balance/r6/README.md` §1–3 measures the rubber band honestly: 16.5 m/s within 60 m, rising to 32.5 m/s from ~180 m. The recommendation is to keep it for now.
- In my traces the Yeti runs 19–22 m/s whenever the gap is above ~100 m (F6Z-06 skilled: 20.0–22.5 m/s at 106–129 m).
- So a clean expert's lead peaks at a median **129 m (max 151)** on Sprint, however well they ski.

**Player impact:**
- A strong player's excellence stops being rewarded at ~130 m, and nothing on screen tells them why.
- The investigation was done well, and the developer is right that removing the band in this round would swap it for a knife edge.
- But the owner's ruling makes this an open decision, not a closed defect.

**Severity:** Major for release, because it needs an owner ruling or one of options (a)/(b). It is not a fault in this round's work.

**What would fix it:** option (a), the "hunting at full pace" tell in the HUD, inset and audio, so that the band becomes a visible behaviour; or an explicit owner exemption for this release.

**How to verify:** the playtest question "did the Yeti's speed feel fair and predictable?", with players who reach a 100 m+ lead.

### F6-7. Minor (category 8 and QA; F5-6 carried, W-106): the evidence still shows a chase players never see, and one gate claim is ahead of the log
**Evidence:**
- **Unrealistic gaps:** 14 of 32 shots have the Yeti 224–267 m back (`01`–`11`, `27`–`29`, C3), and `19` has him at 2,609 m.
  - On my Normal runs the largest gap in any whole chase is 151 m.
  - A competent player spends a median 89% of a Sprint chase within 110 m, i.e. with the 408 × 170 px inset on screen.
  - So the evidence understates the screen clutter in the very storm frames where readability matters (`28`, `29`).
- **The gate claim:** `CANDIDATE.md` l.5 says the unit and browser suites are re-run on `adc28b1`. When I read `gate_summary.log`, its "final candidate" section listed only `tsc 0` and `build 0` (16:42). The browser re-run appears to be in progress.

**What would fix it:**
- Storm gameplay shots at 40–110 m gaps, with the inset up.
- Report the final-candidate suite results when they finish.

### F6-8. Major (process; owner ruling 3, F5-7 carried): no human playtest, which is a precondition for category 8
`OWNER_DECISIONS.md` l.71: release is blocked until "the human playtest has informed the overall-experience evaluation". The kit is ready (`docs/playtest/WHITEOUT_PLAYTEST.md`), but no session has been run.

**What I cannot judge without it:**
- Real-time feel at 60 fps: steering response, the tuck, how fast the storm closes, and whether the wind push feels like weather or like a bug.
- Audio: Yeti footsteps, the growl, wind panning and the storm bed. Rumble.
- Whether a moving human eye reads the drift flags, the amber lamps and the red rim lamps in a storm (F6-3).
- Whether humans go over the rim, and how that feels.
- Human snowball dodging on Hard (F6-5).
- Whether the late Sprint squeeze reads as drama or as unfair (F6-2).
- Whether the hidden catch-up feels fair (F6-6).
- Whether players find the captions useful or crowded, with up to two caption lines plus the RUN. word, the inset, the storm pill and the HUD bars (`18`).
- Whether the ending's beats land in motion (F6-4).
- Enjoyment itself.

**How to verify:** the 6–8-player protocol, with the recorded fairness, frustration, weather comprehension, camera clarity, tension and enjoyment scores.

---

## (c) Verified fixed since round 5 (from images, data or code on this candidate)
- **F5-4, welcome beat:** the skier is in frame, arriving, with both rescuers waving (`21`, default and RCM). The strict harness passes (manifest `failed: []`).
- **F5-4, lantern hand:** a gloved fist holds the lantern by its bail (`22`, `rcm/22`).
- **F5-4, beam edge:** no hard vertical plane in `24c`. The beam in `24` is soft, though faint (F6-4).
- **F5-3, the clean expert caught by blizzard placement:** 0/26 on my fresh seeds.
- **F5-3, recovery after a crash:** a median ~97 m regained (§F6-2).
- **F5-3, finish clustering:** much reduced. The bleed shape remains (minor, §F6-2).
- **F5-5, labels:** the row is "Difficulty". The Whiteout Hard note matches the code (`CourseConfig.ts:289-304`). The owner has ruled on the catch-up (ruling 2). It is still pending a final choice (F6-6).
- **Storm build-up cue (Hard):** claimed with a unit test. Not seen in any capture.
- **RCM:** the cave turn is held (`rcm/15b` = `15`), and the crane is replaced by a static wide (`rcm/25`).

**Not fixed:**
- F5-2: the smear replaced the "lake", and the composition is unchanged (F6-1).
- The cave brow shards still read as paper birds (`13`, `14` x 20–300, y 60–130).
- The leap is still visible only in the inset (strip frames 07–14).

## (d) What is needed for a 9 in category 8
1. **F6-8:** run the human playtest. This is the owner's precondition. My 9 depends on it.
2. **F6-1:** a clear-weather view that reads as a ridge, with no smoke smear, confirmed by a fresh blind read.
3. **F6-3:** drift mounds and the edge readable in storm, confirmed by the playtest's drift-row task and rim-relocation count.
4. **F6-4:** a storm that stays a storm until the light, and a break that clears.
5. **F6-5:** Hard re-measured with a human-limited dodge, and the band set from the playtest.
6. **F6-6:** an owner ruling on the catch-up, or the visible "hunting" tell.

## (e) What I could not verify
- Everything in F6-8.
- GPU frame time.
- UI 150% and 1920/2560 layouts this round.
- The Hard storm build-up caption in a render.
- Browser–simulator parity.

## Reproduction (my runs; nothing in the repository was changed)
```
mkdir -p /tmp/f6z && (cd /tmp/r6rev && tar --exclude=node_modules -cf - .) | tar -x -C /tmp/f6z
ln -s /home/claude/sf-wo/node_modules /tmp/f6z/node_modules
# /tmp copy only: tests/sim/tension.measure.test.ts maxZ = triggerZ + CHASE_M (default 1500);
# every 2 s also records skier z (zs), skier speed (sp), Yeti speed (ys), finishZ, triggerZ
S=CLASSIC,F6Z-01,…,F6Z-12
OUT=/tmp/f6/out/t_wo_normal.jsonl BIOMES=whiteout SEEDS=$S LENS=sprint,standard DIFFS=normal \
  BEHAVIOURS=skilled,competent,lateCrash CHASE_M=20000 nice -n 19 npx vitest run --config vitest.sim.config.ts tests/sim/tension.measure.test.ts   # 78 rows
# the same with DIFFS=hard → /tmp/f6/out/t_wo_hard.jsonl (78 rows)
# analysis: /tmp/f6/an.py; "deepest dip after the first peak (first 40 s)" and "regain after it" per row;
# the same metric on balance/r6/data/catchup/{legacy,gterm}_sloppy.jsonl (Whiteout Normal)
```

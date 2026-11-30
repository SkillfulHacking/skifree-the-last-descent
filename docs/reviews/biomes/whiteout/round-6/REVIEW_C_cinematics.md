# Whiteout Ridge, round 6: Review C (Cinematics)

- **Reviewer:** C, cinematics director. I own category 5 (Cinematics). My other scores are low confidence (lc).
- **What kind of review this is:** I am a model reviewer, not a human playtester. I judged still frames, manifests, logs and source. I saw no motion at frame rate and heard no audio. Where a judgement depends on motion or sound, I mark it as inference.
- **Build:** the frozen candidate is `adc28b1`. All the renders I judged come from `610de8e` (srcHash `6a45bf81fc0c7a6a`, `matchesWorkingTree: true` in every manifest). `CANDIDATE.md` says the source differences after that are one menu string, `playtestLog.ts` and `build_info.mjs`, and none of them touches cinematics. The review tree is not a git checkout, so I could not run that diff myself.
- **Reading order:**
  1. `/tmp/r6rev_common.md` and `/tmp/round6_brief.md`.
  2. `round-6/CANDIDATE.md`, `round-6/OWNER_DECISIONS.md`, and the `DEFECTS.md` rows W-063, W-083 and W-104.
  3. My own round-5 report.
  4. **Frames first, before any notes:** `candidate/evidence/whiteout/` and `whiteout_rcm/`, shots 12–26 (each full size, then contact sheets). Then `strip_high/` frames 00–15 for Whiteout, Fjord and Alpine (contact sheets, 2× and 3× nearest-neighbour crops of the inset and of the set-up skier against the bottom bar).
  5. Pixel measurements with PIL: the letterbox rows, the skier's extent, luminance of the Yeti, scene, doorway, beam and pool, and column-step seam detection.
  6. Manifests (`whiteout`, `whiteout_rcm`, `strip_high`) and logs (`whiteout*.log`, `e2e/gate_summary.log`, `e2e/e2e_cave_skip.log`).
  7. **Code at the review tree:**
     - `src/world/biomes/whiteout/views/rescueVictory.ts` (all of it);
     - `src/world/biomes/whiteout/views/rescue.ts`: `rescueLayout`, `STOP_OUT`, `searchBeam`, `doorwayMaterial`, the lantern, `update()`;
     - `src/cinematic/victory/trophy.ts`;
     - `src/cinematic/caveHandoff.ts`;
     - the tests `w104_staging.test.ts`, `handoff_camera.test.ts` and `searchlight_beam.test.ts`.
- **Not done:** no browser and no simulation. The rules forbid a browser, and nothing I needed called for a simulation.

---

## Verdict

**Cinematics: 9.0 / 10. This meets the 9 gate.**

Every item the owner listed under priority 3 is visible in the frames, with and without Reduce Camera Motion. There is one exception: the Yeti lighting pop. I can only partly verify that fix, because the frame that would prove it does not exist. The code makes the lighting change motivated and on screen.

The round-5 Major (C5-1, the empty welcome beat) is fixed, and so is the set-up crop (C5-2). No Critical or Major cinematics finding remains. The open items are minor, and most of them are about evidence. Three things hold the score at 9.0 rather than higher:
- the missing transition frame;
- faint, faceted banding in the beam;
- motion, audio and real-player reading, which I cannot judge. The owner's human playtest (task T7, "watch the rescue-station ending") is still the real test of this sequence.

## The owner's priority-3 items

| Item | Result | Evidence |
|---|---|---|
| **The rescuers welcome the skier, not an empty porch** | **Yes, in both runs.** | `21_v_welcome` (5.23 s): the skier is lower right at x 740–930, y 430–650, in front of the porch. Both rescuers wave, the door is open, and the warm interior is behind them. RCM 21 shows the same staging from the held camera. The manifests record `skier.inMainView:true` and `failed: []`. Code: `STOP_OUT` 8 → 4.6 (`rescue.ts:62`); the welcome camera is now 12.2–13.5 m out, 1.8–1.9 m up and 2.4–2.8 m to the side (`rescueVictory.ts:30-36`), so the mark sits between the lens and the door. `w104_staging.test` projects the mark at 0.2, 1.0 and 1.7 m inside the letterbox for both poses. |
| **The lantern is held by a hand** | **Yes.** | In `22` and `23` (both runs), the lantern's cap meets the raised right fist and its bail ring is hidden inside the fist. In 23 (crop x 0–300, y 400–690) the fist's lit underside shows the ring. In `25` and `26` it is held overhead with its halo. The pole is out of that hand (`setPoleVisible(1,false)`). Small artefact: C6-5. |
| **The beam has falloff** | **Yes.** | In `24` the shaft runs from the lamp (x 636, y 360) toward the Yeti's head and fades along its length. It is +15–24 levels above the sky beside it: beam (169,177,178) against sky (145,165,185) at x 700–860. It has no hard edge. Seam detection over 23, 24, 24b and 24c finds no straight vertical step from the beam: the one column cluster in 24c, x 755–763, is the Yeti's fur edge. Round 5's seam at x≈1014 in 23 and 24c is gone. Shader (`rescue.ts:207`): `face²` edge falloff, base and tip fades. C5-3 is closed. Residual: C6-2. |
| **No Yeti lighting pop** | **Fixed in code; only partly verified in pixels.** | The Yeti body is about 97 (charcoal storm silhouette) in `23` at 10.2 s, 157 (back, rim-lit) in `24` at 11.6 s, and 187 (front, lit) in `24c` at 12.7 s. The target is set at 10.4 s (`rescueVictory.ts:148`). The spot now eases 220 → 1400 at a rate of 4.5/s, about 0.7 s to 95 % (`rescue.ts:783`), and the aim swings in at the same rate. So the brightening happens **inside shot 4 (10.4–11.0 s)**, on screen, while he walks the last 4 m into the light. He no longer jumps from grey to white at the cut. **No frame between 10.4 and 11.0 s was captured** (C6-1). The scene change between 24 and 24c is motivated: the 24c background (157,158,163) is the slope behind him in the spot, and the sky matches 24's (143,163,183 against 145,165,185). |
| **The doorway is lit** | **Yes.** | In `21` the doorway is (238,155,70) (R−B 168, against round 5's flat (196,174,141)), with warm spill on the deck (181,125,92). A bench and a coat silhouette read in 21 and 22. In 25 the door glow reads from the crane. C4-4 is closed. |
| **The reveal is readable** | **Yes.** | `26` at 1366×768: the station is about 300 px wide in the right-centre, the title and subtitle are clear of the subjects, and the skier is about 34 px tall (y≈426–460). He is marked by the lantern halo beside the porch, with the beam still sweeping. The skier is small, but the shot reads as "he made it to the station" at a glance. C4-6 is closed as acceptable. |
| **The set-up frames the tucked skier above the letterbox** | **Yes, on all three locations.** | `strip_high/*_01` and `*_02` (14.30 and 14.57 s, natural autopilot arrival, HUD and letterbox on, bar at row 480). The tucked skier is entire: helmet, back, knees, boots and skis. The red extent ends at y 454/459 on Whiteout; at 3× the ski tails sit about 6–10 px above the bar on Whiteout, Fjord and Alpine. The Yeti stands on his ledge in the same frame on all three. `LEAP_SETUP` is `toSkier 0.75, fov 46` (`caveHandoff.ts:39`), and `handoff_camera.test` checks knees and boots above −0.7 NDC. C5-2 is closed. Note: frame 00 (14.03 s) is the reaction shot before the cut, not the set-up shot; there the bar crops at the boots (Whiteout) or shins (Alpine). That is ordinary medium-shot framing, not a defect. |
| **Strict evidence passes with and without RCM** | **Yes.** | `whiteout.log` and `whiteout_rcm.log` both reach `done; page errors: 0`, and neither has a failure line. Every victory shot 20–26 has `failed: []` in both manifests. The RCM manifest records `reduceCameraMotion: true, reduceFlashes: true`. RCM differs from default motion only where the camera is held: 21 (mean absolute difference 17.4), 22 (33.3) and 25 (16.6). Staging and subjects are the same. I checked the observed lines against the images for 20–26: every "in frame" is visible and every "not in frame" is absent. |

## The cave-to-chase hand-off

- **Skip parity.** `e2e_cave_skip.log` passes 6/6 on `e0066df`. Alignment of the first controllable frame with the run is 0.996–1.000, across:
  - Escape at 1 s;
  - pad Start at 9 s;
  - during the swing;
  - just before the leap.

  The runs cover Alpine (including a slow arrival), Whiteout Normal and Hard, and Fjord Hard with RCM. Parity holds.
- **Strips 03–15, all three locations:**
  - The letterbox clears as the turn begins: frames 02 → 03, 14.57 → 14.83 s.
  - The camera swings behind the skier (fov 46 → 63).
  - At 07 the HUD arrives together with "RUN.". The text sits between the inset and the skier at every frame I checked, and it slides out to the left in 11–12.
  - The inset Yeti is 35–45 px through the leap on every location: standing in the mouth (07), on the ledge (08–10), in the air (11–13) and landing (14–15).
  - The "heavy landing" caption appears on 15.
- **Still weak (minor, carried as C5-5):** on Whiteout 14–15 the fur is close to the snow's value. He reads by shape and his dark face, not by value contrast. On Alpine 09–12 he is white against pale limestone, but the dark face carries it.
- **RCM:** the strict RCM run's 15 and 15b are the same set-up pose (mean absolute difference 2.7; 15b is held instead of turning). No RCM hand-off strip was captured this round (C6-4).

---

## Findings

### C6-1: minor (evidence). The transition that removes the lighting pop is not captured.
- **Evidence:**
  - The victory shots are 23 at 10.2 s, before the spot is retargeted at 10.4 s, and 24 at 11.6 s, after the cut at 11.0 s.
  - The swell happens in 10.4–11.0 s, and nothing records it.
  - `w104_staging.test` only checks that the old snapping line `this.search.intensity = this.searchTarget ? 1400 : 220;` is absent from the source.
- **Why it blocks more than a 9:** the round-5 acceptance for C5-4 was "a frame at 11.0–11.3 s shows the transition on screen, not at a cut". The code argument is sound, but it is not pixels.
- **Fix:** add strict shot `23b_v_light_swell` at about 10.85 s to the evidence harness, in both runs.
- **How to verify:** the Yeti's body median sits between 23's (about 97) and his lit level, and the warm pool shows at his feet. A second frame at 10.55 s would show the ramp.

### C6-2: minor. The beam is faint, and its facets show as radial bands.
- **Evidence:** in `24` (crop x 560–1000, y 260–520 at 2×), the shaft crosses the dark gable as 5–7 straight radial stripes. These come from the 18-segment cone (`ConeGeometry(3.0, BEAM_LEN, 18, 1, true)`) under the per-fragment `face²` term. There is also a pale ring near the lamp at about (685, 375). Against the sky the shaft is only about +15–24 levels; the pool (211,196,171) does most of the work.
- **Fix:** 48 radial segments, or derive the face term from the analytic cone normal rather than the interpolated one. Optionally lift `uK` on target from 0.6 to about 0.8.
- **How to verify:** no stripe with a step above 4 levels across the gable in 24, and the shaft at least +25 levels over the sky beside it.

### C6-3: minor (observation; motion needed). In 22 the rescuers are caught with both fists at their ears.
- **Evidence:** `22` (both runs): the left rescuer, and the right one behind the skier, have both hands up beside the head. At a still this reads as dismay or "covering ears", not a cheer. It is probably a frame from the `armsUp`/`pump` cycle.
- **Fix:** none required if the cycle reads as a cheer in motion. If it does not, bias the hold pose to the top of the cycle, with arms extended.
- **How to verify:** a playtest observer's note, or a 3-frame strip over 7.6–8.4 s.

### C6-4: minor (evidence, carried C5-6). The strict cave shots are still taken at a teleport arrival with no letterbox, and there is no RCM hand-off strip.
- **Evidence:**
  - `whiteout/15_cave_setup`: `letterboxPx: 0`, the skier upright and fully in frame.
  - The real (tucked, barred) set-up is verified only in the non-strict `strip_high`, in default motion.
- **Fix:** capture the strict cave shots on the natural arrival, with the HUD and letterbox on, or add `strip_rcm` back to the evidence set.
- **How to verify:** `15_cave_setup` records `letterboxPx` > 0 with `skier: true`, in both runs.

### C6-5: minor (code). The lantern's hang offset is applied in the hand socket's axes, not straight down.
- **Evidence:** `trophy.ts:61` sets `position (0, −hang·0.7, 0)` in the socket's local frame, then turns the lantern plumb about its base.
  - With the arm raised, the socket's −y runs down the forearm, so the lantern hangs beside the forearm with its cap at the fist. It is not plumb under the fist.
  - In `22` its axis is about 20 px right of the fist's centre at 1366×768.
  - It reads as held, but a lantern hanging from its bail would sit directly below the fist and clear of the sleeve.
- **Fix:** after setting the plumb quaternion, place the bail at the socket origin with a world-down offset: `position = socketInverse·(0, −hang·0.7·s, 0)` in world terms.
- **How to verify:** in 22 and 23 the bail ring is visible under the fist and the lantern is clear of the sleeve. Optionally, a unit test that the bail's world position is within 3 cm of the socket.

### C6-6: minor (tests). Four of the W-104 checks are source-text regexes.
- **Evidence:** `w104_staging.test.ts` checks `hangFrom`, `toneMapped: false`, `* face * face;` and the absence of the old intensity line. These guard against regressions in wording, not in output. The staging test, a real projection, is the exception and is good.
- **Fix:** test the behaviour instead. Two examples:
  - the spot intensity after 0.3 s of targeting lies in 400–1200;
  - the beam's alpha at the silhouette normal is below 0.05 of the alpha at the centre.

### C6-7: minor (process; mainly for Reviewer E). The final-candidate gate does not show the runs `CANDIDATE.md` claims.
- **Evidence:** the "final candidate" section of `gate_summary.log` lists only tsc and build on `adc28b1`. The unit log (`unit.txt`, 579/579) and the browser logs are from `e0066df`.
- **Effect on cinematics:** none. The `adc28b1` differences are outside cinematics. But the document's claim is not supported by the file it cites.

### C5-5 (carried, observation). The inset Yeti at the Whiteout landing has little value contrast.
- **Status:** unchanged from round 5. The landing reads by shape and face. Optional.

---

## Verified fixed since round 5

| ID | Round 5 | Round 6 | Evidence |
|---|---|---|---|
| C5-1 empty welcome beat (Major) | open | **Closed** | 21, both runs; `STOP_OUT 4.6`; `welcomePoses`; strict runs pass |
| C5-2 set-up crops the tucked skier (minor) | open | **Closed** | `strip_high/*_01–02`, three locations; bar row 480, skier above it |
| C5-3 beam hard edge (minor) | open | **Closed** | no seam in 23 or 24c; face² falloff (facet banding is new, C6-2) |
| C5-4 Yeti lighting pop (minor) | open | **Fixed in code, partly verified** | spot swells over about 0.7 s inside shot 4; frame missing (C6-1) |
| C4-4 flat doorway (minor) | open | **Closed** | 21 doorway (238,155,70), deck spill |
| C4-6 small reveal subjects (minor) | open | **Closed (acceptable)** | 26: skier at the porch, about 34 px with the halo; station and title read |
| C4-5 pole in the lantern hand | closed | still closed | 22 and 23 |
| W-083 searchlight beat | verified | **preserved** | 24, 24c, 24b: beam, pool, recoil, leaving |
| W-082 inset leap readable | verified | **preserved** | inset 35–45 px, three locations |
| Skip parity | holds | **holds** | `e2e_cave_skip.log`, 6/6 |

## What is needed for more than 9 (none of it blocks 9)
1. **C6-1:** the 23b transition frame, in both strict runs.
2. **C6-2:** remove the beam's facet banding and give the shaft a little more strength.
3. **C6-4:** strict cave shots with the letterbox on, plus an RCM hand-off strip.
4. **The human playtest (ruling 3), task T7.** Real players watching the ending is the test I cannot make. In particular:
   - the pace of the light swing and the recoil;
   - whether the rescuers' cheer reads as a cheer (C6-3);
   - the comfort of the crane;
   - the audio cues (growl, fanfare, landing thud).

## What I could not verify
- Motion at frame rate: the glide-in during 3.4–5.0 s, the swell, the crane, and the leap's arc in the inset.
- Audio and rumble.
- Lamp steadiness under Reduce Flashes: stills cannot show flicker. The RCM run has Reduce Flashes on, and the frames look the same.
- GPU cost: the renders are SwiftShader.

## Low-confidence scores for other categories

| # | Category | lc score | Note |
|---|---|---|---|
| 1 | Visual art direction | 7.5 | The victory set is now warm and coherent (doorway, halo, pool). The blind read's storm, cloud-deck and spire failures are A's call. |
| 2 | Environmental uniqueness | 7.5 | Not re-examined beyond the cinematic frames. |
| 3 | Skiing and hazard mechanics | — | Not examined. |
| 4 | Difficulty and fairness | — | Not examined. |
| 6 | Performance and stability | 7 | No page errors in either strict run. `CANDIDATE.md` reports 7 gross links and 12 CPU frames over 16 ms on high. |
| 7 | Accessibility and controls | 8 | RCM holds the camera in 21, 22 and 25 with the same staging. RUN. clears the inset and the skier in the hand-off strips (UI 1.0 only in my frames). |
| 8 | Overall player experience | 8 | The ending now has a complete arc: arrival, welcome, lantern, the Yeti driven off, the reveal. Release still needs the human playtest the owner requires. |

## Summary
- **Cinematics: 9.0.**
- **Fixed:** the welcome beat now shows the skier, and the rescuers welcome him. The lantern hangs from his fist, the doorway glows, the beam has soft edges and no seam, the reveal reads, and the tucked skier is fully above the bar in the set-up shot on all three locations. Strict evidence passes with and without RCM. Skip parity holds.
- **Open (all minor):**
  - the frame proving the lighting swell is missing (C6-1);
  - faint, faceted beam banding (C6-2);
  - an ambiguous rescuer pose at a still (C6-3);
  - the strict cave shots still lack the letterbox (C6-4);
  - the lantern is offset beside the forearm (C6-5);
  - the W-104 tests are source regexes (C6-6);
  - the final-candidate gate log does not show the unit and browser runs `CANDIDATE.md` claims (C6-7).

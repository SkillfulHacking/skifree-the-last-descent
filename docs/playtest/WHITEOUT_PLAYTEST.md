# Whiteout Ridge: human playtest protocol (owner ruling 2, round 7)

**Status:** ready to run **after the two-person pilot** (`PILOT.md`) and any amendments it leads to. **No session has been run yet.** No result may be reported until real, completed session records exist.

**Who runs it.** The owner arranges and facilitates the sessions. The developer and the AI reviewers do not run, script or coach them. They do not see raw session material, and they read only the anonymised summary (§9).

**Companion documents:**

| Document | Purpose | Where it lives |
|---|---|---|
| `FACILITATOR_PACKET.md` | Checklist, scripts and timings for the session day | public, here |
| `PRIVACY.md` | What is stored where, retention, withdrawal | public, here |
| `SESSION_SHEET_TEMPLATE.md` | Blank sheet: **copy it into the private store before filling it in** | template public, filled copies private |
| `RESULTS_TEMPLATE.md` | Format of the anonymised, aggregate summary | public, filled by the owner after the sessions |
| `PILOT.md` | Round 8: the two-person pilot (one keyboard, one controller) to run first, and how to amend this protocol afterwards | public, here |

## 1. Build under test
- **The build.**
  - Serve the production build, either with `npm ci && npm run build && npx vite preview --port 4471` or from a private static host serving `dist/`.
  - Open `http://<host>/?playtest` only for participants who opted in to telemetry (§3, consent item C). Otherwise use the plain address.
- **Identify the build.** `dist/build-info.json` gives `gitHead` (the commit) and `srcHash` (a hash of the sources). Write both on every session sheet; the playtest log also records them. If two sessions used different builds, report them separately.
- **Hardware.**
  - Use a real GPU, not software rendering. Check that the menu's quality setting is not forced to Low by a missing GPU.
  - Audio must work, through headphones or speakers. Check it with the menu sounds before the participant arrives.
  - Record CPU, GPU, display resolution and refresh rate, browser and version, and the input device.
- **Clean state.** Start every session from a fresh browser profile or a private window, so cinematic history, unlocks and settings do not carry over between participants.

## 2. Participants (6–8, adults only)
- **Eligibility:** adults aged **18 or older** who consent.
  - Ask only "Are you 18 or older?" Do not record the age itself.
  - Exclude anyone who has worked on the game, read its review documents or watched earlier sessions.
- **Mix:** aim for the following. It is a target, not a quota.

| Slot | Experience (self-described) | Input |
|---|---|---|
| P1 | Rarely plays action games | Keyboard |
| P2 | Rarely plays action games | Controller |
| P3 | Plays casually | Keyboard |
| P4 | Plays casually | Controller |
| P5 | Plays casually | Either; offer the accessibility options (§5) |
| P6 | Plays skill or racing games regularly | Controller |
| P7 | Plays skill or racing games regularly | Keyboard |
| P8 (optional) | Any | Either |

- **Screening (brief, non-diagnostic, before consent is finalised).** Read it as written:
  > "This game has fast camera movement, falling snow, flashing lights in places and a pursuing creature. Some people find effects like these uncomfortable. Is there anything like that you'd like us to adjust before we start? You can also stop or skip anything at any time."
  - If the participant mentions sensitivity to flashing, motion or busy effects, offer **Reduce Flashes**, **Reduce Camera Motion** and **Reduce Weather Effects** (Settings) before play. Record only which options were switched on.
  - **Do not ask for, or record, any medical history or diagnosis.** If a participant volunteers medical detail, do not write it down.
  - If photosensitivity to flashing is mentioned, recommend Reduce Flashes. If the participant prefers not to continue, thank them and end the session; that is not a failure.

## 3. Consent (read aloud; record each answer in the private store)

> We are testing a ski game that is still being developed. We are testing the game, not you. There are no wrong answers. You can skip any task, take a break, or stop at any time without giving a reason, and there is no penalty for doing so. The session takes about 45 minutes.
>
> I'll take written notes. Your notes are kept privately, under a participant number, never under your name. After the sessions, we may publish an **anonymised summary** of everyone's results together: for example, how many people finished a task, average ratings, and short quotes with anything identifying removed. Your name, recordings and individual records will not be published.
>
> There are three optional extras. You can say yes or no to each one separately:
> - **A. Screen and game-audio recording.**
> - **B. Voice recording** while you think aloud.
> - **C. A game log:** an automatic record of in-game events such as your speed, crashes, the distance to the pursuer and your game settings. It contains no name and nothing you type.
>
> Anything recorded is kept privately by the project owner (and, if the owner asks for help, one named analyst who sees the same private records), used only to improve the game, and **deleted no later than 90 days after the last session of this study**. You can withdraw at any time, during the session or afterwards, by contacting the owner with your participant number. We will then delete your records and leave you out of any summary not yet published.

- **Recording the answers.** Record **separate** yes/no answers for A, B and C. Never record anything that was declined.
- **Where the record goes.** The consent record, including the participant's name and contact details if needed for withdrawal, goes **only** into the private store (`PRIVACY.md`). It is never written on the session sheet.
- **Withdrawal card.** Give the participant a card with their participant number and a contact route for withdrawal.

## 4. Facilitator rules (no coaching)
- **Opening line.** Say only this: "Please think aloud: say what you're noticing, what you expect, and what surprises you." Do not explain the controls, the weather, the pursuer or the location's design beyond what the game shows.
- **Never** point at things, name hazards before the participant does, say whether they are doing well, or hint at strategy.
- **Neutral prompts only:** "What are you trying to do?", "What do you think is happening?", "What would you try next?"
  - If someone is stuck on a menu or control for 2 minutes, you may say "There's a controls screen in the menu." Record that you did.
- **No outside guidance.** The developer and the AI never see a session before its sheet is complete.

## 5. Tasks
Every task is optional. Record skipped tasks as "skipped", which is not a failure. Record time, outcome (done / done after a neutral prompt / not done / skipped) and observations.

| # | Task (what you say) | When | What to observe (do not say these aloud) |
|---|---|---|---|
| T1 | "Please start a Whiteout Ridge course on Normal." | Start | Finding the location, difficulty and start; time to first run; whether they find the controls |
| T2 | (Nothing during the run.) **After the first run:** "Tell me about the run." Follow-up, only if needed: "Was there anything you noticed along the way?" then "Did anything change during the run? How did you find out?" | After run 1 | Did they notice weather changes, and through what: sky, sound, HUD, captions? Did they anticipate any, or only react? **Do not mention weather, storms or wind first.** |
| T3 | (Nothing before.) When the participant meets a barrier row with gaps and gets past it or not: after the run, "What happened at the snow barriers?" Only ask if they reached one. | After a run | Did they see the gaps or flags, choose a gap on purpose, understand a miss? |
| T4 | Play through the cave and the start of the chase. No prompt. | Run | Was the cinematic understood? Do they know when control returns? Do they see the pursuer in the rear view? Was the camera confusing? |
| T5 | Recovery. Usually it happens naturally. If no mistake has happened after two runs, say once: "Try taking one turn wider than you need to." | Run | After a mistake, do they understand the pursuer is closer? Do they believe they can recover, and do they? |
| T6 | After at least two Normal runs: "Now please try Hard." | Run | What do they say differs: weather, hazards, pursuer, terrain? Fairness and frustration |
| T7 | **Optional.** The ending. Watched after a **participant's own win** if they reach one. If not, the facilitator may show a **clearly labelled assisted demonstration** (§6). | End | Do they understand who is who and what happens? Confusion, awe, skipping |

- **Free play (optional):** up to 5 minutes, any location or difficulty. Note what they choose.
- **Accessibility:** for participants who use them normally, or who asked during screening, offer UI scale 150%, Reduce Camera Motion, Reduce Weather Effects, Reduce Flashes, captions on and off, and vibration (controller). Note anything unreadable, covered or uncomfortable.

## 6. The assisted demonstration (T7 only)
- **When to use it.** If the participant has not won, the facilitator may say: "I'll show you how a run can end. This is a demonstration, not your run."
- **How to run it.**
  1. Open the build with `?debug` added; with telemetry consent, use `?debug&playtest`.
  2. Choose Relaxed, Sprint.
  3. In the browser console, run `__skifree.autopilot('skilled')`.
- **What it does to the records.** The `?debug` harness never saves progress. The playtest log marks the run `assisted: true` and records the autopilot switch.
- **How to record it.** On the sheet, mark T7 as "assisted demonstration". **An assisted demonstration is never counted as a participant's win, run or completion.** Use it only for feedback on the cinematic.

## 7. Questionnaire (after the tasks; neutral, bipolar scales)
Read each item as written. The participant answers on a 1–7 scale whose two ends are described; 4 is "neither". Then ask "What makes you say that?" and note the answer.

| # | Item | 1 = … | 7 = … | Measures |
|---|---|---|---|---|
| Q1 | When the pursuer caught you or came close, how did that feel? | completely unfair | completely fair | fairness (skip if never caught or close) |
| Q2 | How much did things outside your control decide the outcome? | not at all | entirely | perceived control |
| Q3 | How well could you anticipate changes in the conditions? | not at all | very well | weather comprehension |
| Q4 | How clear was it where you could safely ski and where you could not? | very unclear | very clear | hazard readability (including any drop) |
| Q5 | How well did the camera let you see what you needed? | very poorly | very well | camera clarity |
| Q6 | How much did the pressure from the pursuer change over a run? | stayed the same | changed a great deal | pursuit tension |
| Q7 | After a mistake, how possible did it feel to recover? | impossible | always possible | recovery |
| Q8 | How would you describe the difference between Normal and Hard? (open answer first, then) How clearly did you understand it? | not at all | completely | difficulty honesty (skip if Hard not played) |
| Q9 | How did the ending land for you? (skip if not seen; note if assisted) | very poorly | very well | cinematic |
| Q10 | Overall, how would you rate playing it? | very unenjoyable | very enjoyable | enjoyment |
| Q11 | How likely would you be to play this location again? | very unlikely | very likely | retention |
| Q12 | How well could you hear what was happening (sounds, pursuer, weather)? | very poorly | very well | audio |
| Q13 | How responsive did the controls feel? | very unresponsive | very responsive | controls |

**Open questions:**
- What moment stood out most, and why?
- Was anything confusing? What?
- If you could change one thing, what would it be?
- How would you describe this place to someone who hasn't played it?

## 8. Recording (private)
- **Session sheets:** fill in a copy of `SESSION_SHEET_TEMPLATE.md` **in the private store**, never in the repository.
- **Playtest log** (only with consent C): press Ctrl+Shift+L at the end to download `playtest_<time>.json`. Rename it `P<n>.json` and move it into the private store. The repository ignores these file names, and a unit test fails if one appears under `docs/`.
- **Recordings** (A and B): store them in the private store only, named by participant number.

## 9. Analysis and the public summary
- **Who analyses.** The owner, or someone independent of the developer, analyses the private records.
- **What gets published.** Only `docs/playtest/RESULTS_<date>.md`, an anonymised, aggregate summary in the format of `RESULTS_TEMPLATE.md`. It contains:
  - per task, counts such as "5 of 7 completed", split by self-described experience and input only where a group has 3 or more people;
  - per questionnaire item, the median and range. With 6–8 people these describe *this group*, not players in general, and must not be presented as statistically representative;
  - grouped issues with counts and severity;
  - short quotes only after redaction: nothing identifying, and no participant number linking a quote to other answers.
- **Observations and interpretations stay separate.** Report what people did and said under "Observations". Report what the analyst thinks it means under "Interpretation".
- **Comparison with the simulator.** Put the observed chase outcomes beside the simulator's predictions for the same difficulty, and flag where they disagree.
- **Use by the reviewers.** The six reviewers read the summary before they score. They never receive raw records.

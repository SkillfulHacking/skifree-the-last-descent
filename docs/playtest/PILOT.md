# Whiteout Ridge: two-person pilot (owner item 4, round 8; updated round 9)

**Status:** ready to run on the round-9 preview build. **No pilot session has been run.** Nothing here is a result.

## Setting up (round 9: as simple as opening a page)

1. **Build to use.** The Whiteout preview: the build badge in the bottom-right corner reads `preview <commit> · <sources>`. Write it on the session sheet.
2. **Where to open it.** For sessions that record the consented log (consent C), serve the preview locally (`docs/playtest/PREVIEW.md`, option 2 or 3) and open `http://localhost:4173/?playtest`. A red "Playtest log on" tag shows; Ctrl+Shift+L saves the log at the end. Without consent C, open `http://localhost:4173` or the hosted preview link: same game, no log.
3. **What the participant does.** Nothing to install or configure. A first visit opens on Classic · Whiteout Ridge · Normal · Sprint, with the tutorial and sound on. They press **Start** (Enter, or A on a controller) and play.
4. **Between participants.** Use a fresh browser profile, so the second participant sees the tutorial and first-visit defaults too (main protocol: clean profile).

**Purpose.** Try the protocol on two people before the full 6–8-person study (`WHITEOUT_PLAYTEST.md`). Then fix the protocol where the pilot shows it does not work.

The pilot also gives the owner first human answers to six questions. The simulator cannot answer them:

| # | Question | Observed through |
|---|---|---|
| A | Do players understand what holding the tuck through turns costs? | What they say after a run (PQ1); the log's seconds of tucked turning (`tuckTurnS`) against turning (`turnS`) |
| B | Do they find a useful steering and tuck strategy? | Whether their stance changes between runs (log); what they say they changed (PQ2) |
| C | Do they recognise the ridge edge before the HUD warns them? (Round 9: and does going over it read as a fall, then BACK ON THE PISTE?) | What they say about danger and where (T2, PQ3); the log's distance from the rim (`rimDist`) and edge level (`edge`) at the moment they first mention it |
| D | Do they understand the weather changes? (Round 9: the wind meter, "SHELTER LEFT/RIGHT" and the lee captions) | T2 and Q3 of the main protocol; PQ4 |
| E | Do they feel threatened by the Yeti? | Q6, and what they say in the chase (think-aloud) |
| F | Do they believe mistakes are recoverable? | T5 and Q7 of the main protocol |

## Who and how
- **Facilitator.** The owner, or a human the owner appoints, runs the sessions. The developer and the AI do not run them, attend them, or see raw material.
- **Participants: two adults (18+).**
  - **Pilot A** uses the **keyboard**.
  - **Pilot B** uses a **controller**.
  - Use the main protocol's eligibility, screening and consent exactly (§2 and §3). The consent text already allows an anonymised summary.
- **Everything else follows the main protocol.** That covers the build identity, a real GPU and audio, a clean profile, privacy, and the assisted demonstration rules. Pilot records are private in exactly the same way: copy `SESSION_SHEET_TEMPLATE.md` into the private store and add the pilot questions below.

## Session plan (about 50 minutes)

| Time | Step | Notes for the facilitator |
|---|---|---|
| 0:00 | Screening, consent A/B/C, withdrawal card | Main protocol §2–3 |
| 0:05 | T1: start a Whiteout Ridge course on Normal | No explanation of controls beyond the game's own |
| 0:08 | Runs 1–2, Normal, Sprint | Think-aloud. Note the first time the participant mentions any danger at the side of the course, and what they call it, in their words. **Do not name the edge, the drop, cliffs or the tuck.** |
| 0:18 | T2 after run 1, as written in the main protocol | |
| 0:20 | **PQ1** after run 2 (below) | |
| 0:22 | Run 3: "Ski this one however you like; go anywhere you want." | Same course, Normal. This is the only run that invites leaving the line. Observe where they go and whether they turn back before the edge warning appears |
| 0:28 | **PQ3** (below) | |
| 0:30 | T6: two Hard runs | Main protocol |
| 0:38 | **PQ2** (below) | |
| 0:40 | T5 if it has not happened; T7 (optional) | Main protocol |
| 0:45 | Questionnaire Q1–Q13 and the open questions | Main protocol §7 |
| 0:50 | Download the log (consent C only); thank the participant | Main protocol §8 |

## Pilot questions (read as written, after the run named)

| # | When | Question | Then |
|---|---|---|---|
| PQ1 | After run 2 | "How did you go about going fast? What happened when you turned at speed?" | Note their words. Do not confirm or correct |
| PQ2 | After the Hard runs | "Did you change how you skied between your first run and now? How?" | Note whether they mention the stance or turning |
| PQ3 | After run 3 | "Describe the place you were skiing to someone who hasn't seen it." Then: "Was anywhere dangerous to ski? Where, and how could you tell?" | Note whether they name the drop side, and what told them (terrain, poles, rope, sound, the HUD chevrons, the caption) |

| PQ4 | After the first run with a storm (round 9) | "What happened when the weather changed? Did you do anything about it?" | Note whether they mention the wind meter, a side of the piste, slowing or standing up. Do not name the lee, shelter or the beacons |

**Do not ask leading questions.** In particular, never ask "Did you notice the cliff?" or "Did the tuck slow your turns?".

## The log fields used by the pilot (consent C only)

The log samples once a second. Since round 8 each sample also has:
- `tuck` and `steer`: the stance and steering input at the sample;
- `turnS` and `tuckTurnS`: since the last sample, the seconds spent turning hard, and of those, the seconds with the full tuck held;
- `rimDist`: metres from the ridge rim;
- `edge`: the edge warning's level, where 0 means no warning shown;
- `storm`: the storm's strength.

All of these are gameplay values only, with no names and nothing typed. `tests/unit/playtest_log.test.ts` checks this.

## After the pilot: review and amend

The owner, or the analyst, answers these from the private records. Only the answers go into a public `PILOT_REVIEW_<month>.md`: no raw notes, no participant numbers linked to quotes.

1. **Timing.** Did the session fit in about 50 minutes? Which steps overran?
2. **Prompts.** Did any prompt lead the participant (named a feature before they did)? Rewrite it.
3. **Run 3.** Did run 3 invite unsafe or confusing behaviour, or did it work as intended?
4. **Log.** Was the log downloaded and complete? Were `rimDist`, `edge` and `tuckTurnS` usable for questions A–C?
5. **Gaps.** Did any of questions A–F get no usable observation? Add a task or a question for the full study, without leading.
6. **Accessibility and comfort.** Any issues? Did screening work?
7. **Amendments.** List the changes to `WHITEOUT_PLAYTEST.md` before the full 6–8-person study, with a one-line reason each.

Two people do not show what players in general think, so the pilot review states this. Its findings are used to fix the protocol, never to score the game.

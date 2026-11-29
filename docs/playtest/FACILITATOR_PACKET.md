# Facilitator packet: Whiteout Ridge playtest

Print this, or keep it open on a second screen. The full protocol is in `WHITEOUT_PLAYTEST.md`, and data handling is in `PRIVACY.md`.

## Before the day
- [ ] Private store ready, access-controlled and outside the repository (`PRIVACY.md`).
- [ ] Production build served. Record `gitHead` and `srcHash` from `/build-info.json`.
- [ ] Test machine: real GPU, audio working, controller paired, browser updated.
- [ ] A fresh browser profile, or a private window, prepared for each participant.
- [ ] Withdrawal cards printed, with the participant number and a contact route.
- [ ] Copies of `SESSION_SHEET_TEMPLATE.md` placed in the private store, one per participant.

## Each session (about 45 minutes)

| Time | Step | Say / do |
|---|---|---|
| 0:00 | Welcome | "Thanks for coming. Are you 18 or older?" If not, thank them and end. |
| 0:02 | Screening | Read the screening paragraph (protocol §2). Offer the Reduce options if wanted. Record only which options were switched on. |
| 0:04 | Consent | Read the consent statement (protocol §3). Ask about A, B and C separately. Record the answers in the private consent record. Give the withdrawal card. |
| 0:07 | Set-up | Fresh profile. Address: plain, or `?playtest` if C = yes. Start recording only if A or B = yes. |
| 0:08 | Opening line | "Please think aloud: say what you're noticing, what you expect, and what surprises you." |
| 0:09 | T1 | "Please start a Whiteout Ridge course on Normal." |
| — | Run 1 | Say nothing about weather or hazards. Observe. |
| — | T2 | After run 1: "Tell me about the run. Was there anything about the conditions or the course you noticed?" Then: "Did anything warn you before it happened?" |
| — | T3 | Only if they reached a barrier row: "What happened at the snow barriers?" |
| — | T4, T5 | Observe. For T5, if no mistake has happened by run 3, say once: "Try taking one turn wider than you need to." |
| ~0:25 | T6 | "Now please try Hard." |
| ~0:35 | T7 (optional) | After their own win, let it play. Otherwise, if time allows: "I'll show you how a run can end. This is a demonstration, not your run." **First download the participant's playtest log** (if they opted in to C): opening the `?debug` demo page in the same tab discards the unsaved log. Then follow §6 of the protocol, and mark it as **assisted**. |
| ~0:37 | Questionnaire | Read Q1–Q13 as written, with "What makes you say that?" after each. Then the open questions. |
| ~0:44 | Close | If C = yes: press Ctrl+Shift+L, rename the file `P<n>.json` and move it to the private store. Stop the recordings. Thank them. Remind them of the withdrawal card. |

## Allowed prompts (only these)
- "What are you trying to do?"
- "What do you think is happening?"
- "What would you try next?"
- After 2 minutes stuck on a menu or control: "There's a controls screen in the menu." (Record that you said it.)

## Never
- Name a hazard, a weather effect or the pursuer's behaviour before the participant does.
- Say "good", "well done" or "nearly".
- Coach strategy: tucking, routes, dodging.
- Record medical details, or anything the participant declined.
- Put raw material in the repository, an issue, a pull request or an AI conversation.

## If something goes wrong
- **Participant uncomfortable or wants to stop:** stop at once, without asking why. Offer to end the session. Nothing is lost.
- **Crash or bug:** note the time and what happened. Reload only if the game is stuck. Reloading discards the playtest log, so download it first (Ctrl+Shift+L).
- **Build mismatch:** if `build-info.json` changes between sessions, note it, and report those sessions separately.

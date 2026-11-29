# Playtest data handling (owner ruling 2, round 7)

## What lives where

| Material | Location | Who can see it | Retention |
|---|---|---|---|
| Consent records (answers to A, B and C; name or contact details only if needed for withdrawal) | **Private store** | Owner, plus anyone the owner authorises | Until 90 days after the last session, then deleted |
| Participant number ↔ identity key | **Private store**, kept apart from the sheets | Owner | As above |
| Filled-in session sheets | **Private store** | Owner, plus the analyst | As above |
| Screen and game-audio recordings (A), voice recordings (B) | **Private store** | Owner, plus the analyst | Deleted within 90 days |
| Playtest logs (C), `P<n>.json` | **Private store** | Owner, plus the analyst | Deleted within 90 days |
| Unredacted quotations | **Private store** | Owner, plus the analyst | As above |
| Anonymised aggregate summary, `docs/playtest/RESULTS_<date>.md` | Public repository | Anyone | Permanent |
| This protocol and its templates (blank) | Public repository | Anyone | Permanent |

**The private store** is an access-controlled location the owner chooses, such as a private drive folder or an encrypted disk, outside this repository and outside any public host. Raw material is never committed, pushed, attached to an issue or pull request, or pasted into an AI conversation.

## Safeguards in the repository
- **Ignore rules.** `.gitignore` excludes the raw forms:
  - `playtest_*.json` and `P<n>.json`;
  - `*.session.md` and `*.consent.*`;
  - the folders `playtest-private/`, `docs/playtest/private/` and `docs/playtest/sessions/`.
- **CI check.** `tests/unit/playtest_privacy_guard.test.ts` fails CI if a raw playtest file appears under `docs/`.
- **No automatic export.** The game never uploads or commits anything. The log stays in the page's memory until the facilitator presses Ctrl+Shift+L, and reloading discards it.

## Withdrawal and deletion
- **How to withdraw.** A participant can withdraw at any time by giving their participant number to the owner, using the contact route on their card.
- **What happens on withdrawal.** The owner deletes that participant's consent record, sheet, recordings and log from the private store, and leaves them out of any summary that is not yet published.
- **After publication.** A summary that has already been published is aggregate and de-identified, so no individual can be removed from it. The consent statement says so.
- **The deletion deadline.** All raw material is deleted no later than 90 days after the last session. The owner records the deletion date privately.

## What the published summary may contain
- **Allowed:**
  - counts;
  - medians and ranges;
  - grouped issues;
  - redacted short quotes with no participant number attached.
- **Grouping by experience or input:** only for groups of 3 or more people.
- **Never:**
  - names, ages or contact details;
  - machine serial numbers;
  - faces or voices;
  - per-participant rows that could be linked across items.

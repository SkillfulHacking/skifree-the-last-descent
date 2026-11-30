# Round 7: status (no candidate SHA)

**Branch:** `pass5-whiteout`. Draft PR #9, **not merged, not deployed.** No six-reviewer round was run this round. Owner approval has not been sought, because the blockers below remain.

## Focused checks

These are model reviews, not human playtests. Each is filed unchanged in `reviews/`.

| Reviewer | Scope | Build reviewed | Score (gate 9) |
|---|---|---|---|
| A, blind and fresh-labelled | Ridge prototypes D/E/F/G against production | images | best candidate (production) **4/10**; none delivers the brief |
| B | P1 balance, regression test, pursuit branch | 057c48f / r7-pursuit e79e7bf | **7.5/10**: keep P1; do not merge the pursuit redesign |
| E | Accessibility and the playtest kit | 68f200a | **8.0/10** (the reviewer's estimate at e898b98 was about 8.5) |
| D | Performance, stability, code health, CI | cfac2cd | **8.0/10** |

Findings acted on after the reviews:
- **B7-1 / B7-3:** Whiteout Hard ×1.00, and a stricter Classic test.
- **B7-7 / B7-8:** fixed on the pursuit branch.
- **E7-1:** the caption placement, its remainder, E7-4, E7-6, E7-7, E7-8 and E7-10.
- **Gitar:** both findings fixed with regression tests.

Open findings are listed in `../DEFECTS.md` under "Round 7 status".

## Blockers to a release candidate

1. **The ridge visual identity (W-107)** has no adopted direction. Three blind reads found no prototype better than production, which scored 4/10.
2. **The human playtest has not been run.** The kit is ready, and no results exist.
3. **The pursuit redesign** is experimental and not validated (review B). The release candidate keeps the legacy curve.
4. **Difficulty open items:**
   - Alpine Hard Standard is lost on 12 of 24 held-out courses without a crash (B7-4).
   - The keyboard tuck-holder loses the Whiteout Classic Sprint (B7-2).
   - Fjord and Whiteout sit above the provisional Hard ranges.
5. **Performance:**
   - 4 shader links against a target of ≤ 2;
   - no uncontended frame-time run;
   - the Low inset cost is not measured.
6. **Accessibility:**
   - RUN. is small at UI 150 % (E7-2);
   - most a11y tests read source text rather than observing behaviour.

## CI at cfac2cd

All checks passed: test ×2, SonarCloud Quality Gate (0 new issues, 0 hotspots, nothing accepted) and Gitar (approved, 13/13 findings closed). Later commits are docs only.

Unit suite on 9ca21ba: 604/606 locally. Two timing-sensitive tests failed under CPU contention and passed when re-run alone. CI passed in full.

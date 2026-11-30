/**
 * Round 8 (review E7-2): RUN. at the hand-off must be legible at UI 150 % without moving or overlapping.
 * Round 7 squeezed it between the (UI-scaled) rear-view inset and the helmet: ~54 px tall at 150 %
 * against ~82 px at 100 %, shrinking to a 44 px floor. runLayout decides the place and size once per
 * showing (Hud.fitRun applies it and never changes it); this test checks the decision's geometry on
 * common screens and UI scales, with the skier where the gameplay camera puts him.
 */
import { describe, expect, it } from 'vitest';
import { runLayout } from '../../src/ui/Hud';
import { autoUiScale, rearInsetRect } from '../../src/ui/scale';

const SCREENS = [
  [1280, 720],
  [1366, 768],
  [1920, 1080],
  [2560, 1440],
  [3840, 2160],
] as const;

function layout(W: number, H: number, user: number) {
  const scale = user * autoUiScale(W, H);
  const inset = rearInsetRect(W, scale);
  // the skier as the follow camera frames him (helmet ~50 %, skis ~64 % of the height), ±40 px
  const headY = H * 0.5;
  const feetY = H * 0.64;
  const skierX0 = W / 2 - H * 0.05 - 40;
  const skierX1 = W / 2 + H * 0.05 + 40;
  // the stylesheet: clamp(44px, 7vw, 96px) in the zoomed HUD; line-height 1; "RUN." with 0.25em spacing ≈ 3.6 em wide
  const fs = Math.min(96, Math.max(44, (0.07 * W) / scale));
  const L = runLayout({ W, H, scale, inset, headY, feetY, skierX0, skierX1, lineH: scale, textW: 3.6 * scale, fs });
  // back to screen px
  const top = L.top * scale;
  const h = L.size * scale;
  const w = L.size * 3.6 * scale;
  const right = L.mode === 'beside' ? W - L.right * scale : W / 2 + w / 2;
  const left = right - w;
  return { L, scale, box: { left, right, top, bottom: top + h }, glyphH: h, inset, head: { headY, feetY, skierX0, skierX1 } };
}

const overlap = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0) > 0.5;

describe('RUN. layout at the hand-off', () => {
  for (const [W, H] of SCREENS)
    for (const user of [1, 1.25, 1.5])
      it(`${W}×${H} at UI ${user * 100} %: on screen, clear of the inset and the skier`, () => {
        const { box, inset, head } = layout(W, H, user);
        expect(box.left).toBeGreaterThanOrEqual(0);
        expect(box.right).toBeLessThanOrEqual(W);
        expect(box.top).toBeGreaterThanOrEqual(0);
        expect(box.bottom).toBeLessThanOrEqual(H);
        const insetHit = overlap(box.left, box.right, inset.x, inset.x + inset.w) && overlap(box.top, box.bottom, inset.top, inset.top + inset.h + 4);
        expect(insetHit, 'over the rear-view inset').toBe(false);
        const skierHit = overlap(box.left, box.right, head.skierX0, head.skierX1) && overlap(box.top, box.bottom, head.headY - 14, head.feetY);
        expect(skierHit, 'over the skier').toBe(false);
      });

  for (const [W, H] of SCREENS)
    it(`${W}×${H}: RUN. at UI 150 % is at least as tall on screen as at 100 %`, () => {
      const a = layout(W, H, 1);
      const b = layout(W, H, 1.5);
      expect(b.glyphH).toBeGreaterThanOrEqual(a.glyphH - 0.5);
      expect(b.glyphH).toBeGreaterThanOrEqual(60);
    });

  it('the round-7 squeeze would have failed at 1280×720, UI 150 % (regression)', () => {
    const scale = 1.5;
    const inset = rearInsetRect(1280, scale);
    const top = Math.max(inset.top + inset.h + 12, 720 * 0.12);
    const room = 720 * 0.5 - 14 - top;
    expect(room).toBeLessThan(60); // the old layout had at most this much height for the glyphs
  });

  it('is a pure decision: the same inputs give the same place (no per-frame movement source)', () => {
    expect(layout(1280, 720, 1.5).L).toEqual(layout(1280, 720, 1.5).L);
  });
});

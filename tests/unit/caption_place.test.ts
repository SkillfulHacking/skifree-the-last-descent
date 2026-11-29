/**
 * Round 7, focused review E7-1: the caption box is placed inside the HUD's CSS zoom (--ui-scale). The
 * old placement wrote screen px into the zoomed element, so at UI 150 % (and on 1440p/4K defaults,
 * autoUiScale 1.33–1.6) the caption landed `scale ×` lower: off the screen, or on the skier. This test
 * observes where the box is DRAWN (the written top × the zoom) against the viewport and the skier.
 */
import { describe, expect, it } from 'vitest';
import { captionTop } from '../../src/ui/Hud';

/** the old placement, for the regression check */
function oldTop(headY: number, feetY: number, h: number, viewH: number) {
  const floor = viewH - Math.max(56, viewH * 0.08);
  return feetY + 14 + h <= floor ? feetY + 14 : Math.max(8, headY - 14 - h);
}

const CASES: { viewH: number; scale: number }[] = [
  { viewH: 720, scale: 1 },
  { viewH: 720, scale: 1.5 },
  { viewH: 1080, scale: 1 },
  { viewH: 1440, scale: 1.33 },
  { viewH: 2160, scale: 1.6 },
  { viewH: 2160, scale: 2.4 },
];

describe('caption placement inside the zoomed HUD', () => {
  for (const { viewH, scale } of CASES)
    it(`${viewH}p at UI ×${scale}: drawn inside the viewport and clear of the skier`, () => {
      // the skier as the gameplay camera projects him (helmet ~0.50, skis 0.60–0.67 of the height)
      for (const feetF of [0.6, 0.64, 0.67])
        for (const lines of [1, 2]) {
          const headY = viewH * 0.5;
          const feetY = viewH * feetF;
          const h = (14 + 26 * lines) * scale; // the box's zoomed height
          const drawnTop = captionTop(headY, feetY, h, viewH, scale) * scale;
          const drawnBottom = drawnTop + h;
          expect(drawnTop, 'top inside the screen').toBeGreaterThanOrEqual(8 - 1e-9);
          expect(drawnBottom, 'bottom inside the screen').toBeLessThanOrEqual(viewH - 8 + 1e-9);
          const overlap = Math.min(drawnBottom, feetY) - Math.max(drawnTop, headY);
          expect(overlap, `clear of the skier (${headY}–${feetY})`).toBeLessThanOrEqual(0);
        }
    });

  it('the old placement failed at UI 150 % (regression: drawn below the 720 px screen)', () => {
    const h = 40 * 1.5;
    const drawn = oldTop(360, 464, h, 720) * 1.5;
    expect(drawn + h).toBeGreaterThan(720);
  });
});

describe('(E7-1 remainder) the caption follows the skier in every controlled phase', () => {
  it('learn, free, foreshadow and chase; not the cinematics', async () => {
    const { CAPTION_FOLLOW_PHASES } = await import('../../src/game/GameSession');
    for (const p of ['learn', 'free', 'foreshadow', 'chase']) expect(CAPTION_FOLLOW_PHASES.has(p)).toBe(true);
    for (const p of ['intro', 'caveCinematic', 'caught', 'victory', 'results']) expect(CAPTION_FOLLOW_PHASES.has(p)).toBe(false);
  });
});

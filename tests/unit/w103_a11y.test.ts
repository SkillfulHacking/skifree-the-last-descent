// W-103 (round-5 review E5-3/E5-4): the Whiteout scenery follows Reduce flashes (trail lamps steady) and
// Reduce weather effects (the rim spindrift thins with the rest of the weather).
import { describe, expect, it } from 'vitest';

type Fs = { readFileSync(p: string, e: string): string };
const src = async (p: string) => ((await import('node:fs' as string)) as Fs).readFileSync(p, 'utf8');

describe('W-103 Whiteout scenery accessibility', () => {
  it('trail lamps: the flicker is multiplied out when LAMP_CALM is on, and LAMP_CALM follows Reduce flashes', async () => {
    const s = await src('src/world/biomes/whiteout/views/scenery.ts');
    expect(s).toMatch(/LAMP_CALM\.value = A11Y\.reduceFlashes \? 1 : 0;/);
    // the lamp shader blends its flicker toward a constant by uCalm
    expect(s).toMatch(/uniform float uLampCalm/);
    expect(s).toMatch(/mix\([^;]*uLampCalm\)/);
  });
  it('rim spindrift strength is scaled by the weather-effects setting', async () => {
    const s = await src('src/world/biomes/whiteout/views/scenery.ts');
    expect(s).toMatch(/vm\.uniforms\.uK!\.value = \([^;]*\) \* weatherFx\.scale;/);
  });
});

describe('RUN. below the rear-view inset (round 6, W-103)', () => {
  it('Hud.fitRun takes the inset box from the shared layout, not the DOM', async () => {
    const { rearInsetRect } = await import('../../src/ui/scale');
    const r = rearInsetRect(1280, 1.5);
    expect(r.top + r.h).toBe(117 + 160);
    const src = ((await import('node:fs' as string)) as { readFileSync(p: string, e: string): string }).readFileSync('src/ui/Hud.ts', 'utf8');
    expect(src).toMatch(/inset: rearInsetRect\(innerWidth, scale\)/);
    expect(src).not.toMatch(/querySelector\('\.rear-view'\)/);
  });
});

describe('RUN. shrink wins over the stylesheet (round 6, W-103)', () => {
  it('the fitted font size is set !important, like the stylesheet rule it overrides', async () => {
    const fs = (await import('node:fs' as string)) as { readFileSync(p: string, e: string): string };
    expect(fs.readFileSync('src/ui/styles.css', 'utf8')).toMatch(/\.hud-center\.run \{[^}]*font-size:[^;]*!important/);
    expect(fs.readFileSync('src/ui/Hud.ts', 'utf8')).toMatch(/setProperty\('font-size', `\$\{L\.size\}px`, 'important'\)/);
  });
});

describe('RUN. and the caption (round 7, E6-1 / E6-3)', () => {
  it('RUN. chooses its place and size once per showing (round 8: never changed after, see run_layout.test); the caption is placed off the skier', async () => {
    const fs = (await import('node:fs' as string)) as { readFileSync(p: string, e: string): string };
    const hud = fs.readFileSync('src/ui/Hud.ts', 'utf8');
    const fit = hud.slice(hud.indexOf('  fitRun('), hud.indexOf('  clearTitle()'));
    // every style write is inside the once-per-showing branch
    expect(fit.indexOf('if (!this.runFit) {')).toBeGreaterThan(0);
    expect(fit.slice(0, fit.indexOf('if (!this.runFit) {'))).not.toMatch(/el\.style\./);
    expect(hud).toMatch(/placeCaption\(headY: number, feetY: number\)/);
    const gs = fs.readFileSync('src/game/GameSession.ts', 'utf8');
    expect(gs).toMatch(/this\.hud\.resetRunFit\(\);/);
    expect(gs).toMatch(/this\.hud\.placeCaption\(headY,/);
  });
});

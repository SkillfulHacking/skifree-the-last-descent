/**
 * Round 7 (W-106, review D6-6 / E6-4): 22 of 32 evidence shots declared no subject, and the hand-off
 * strips recorded frames without checking what was in them. Every shot now names its subject (an
 * entity the harness measures, or `scene` for a view with no entity) and shot() refuses one that
 * does not; the strip records the skier and the Yeti in view per frame and fails a chase frame without
 * the skier.
 */
import { beforeAll, describe, expect, it } from 'vitest';

type Fs = { readFileSync(p: string, e: string): string };
let ev = '';
let strip = '';
beforeAll(async () => {
  const fs = (await import('node:fs' as string)) as Fs;
  ev = fs.readFileSync('tools/whiteout_evidence.mjs', 'utf8');
  strip = fs.readFileSync('tools/handoff_strip.mjs', 'utf8');
});

describe('W-106 evidence subjects', () => {
  it('shot() refuses a shot with no declared subject (no default expect)', () => {
    expect(ev).toMatch(/async function shot\(name, note, expect\) \{/);
    expect(ev).toMatch(/no subject declared/);
  });
  it('every direct shot call passes a subject', () => {
    const calls = [...ev.matchAll(/await shot\(('[^']+'|name)/g)];
    expect(calls.length).toBeGreaterThan(15);
    // the call's argument list runs to the closing `);` of the line
    for (const line of ev.split('\n').filter((l: string) => /await shot\('/.test(l))) expect(line, line.trim()).toMatch(/\{ (skier|yeti|letterbox|scene)[:,]/);
  });
  it('every tabled shot (cave and victory beats) carries a fourth element naming its subject', () => {
    const rows = ev.split('\n').filter((l: string) => /^\s*\[\d+(\.\d+)?, '\d+[a-z]?_[a-z_]+',/.test(l));
    expect(rows.length).toBeGreaterThanOrEqual(14);
    for (const r of rows) expect(r, r.trim()).toMatch(/\{ (skier|yeti|letterbox|scene)[:,][^}]*\}\],?$/);
  });
  it('the continuity strip and the diagnostics declare scene', () => {
    expect(ev).toMatch(/Victory \$\{t\.toFixed\(1\)\} s`, \{ scene: 'continuity strip' \}/);
    expect((ev.match(/'diagnostic', \{ scene: 'diagnostic' \}/g) ?? []).length).toBe(2);
  });
  it('hand-off strips record who is in view and fail a chase frame without the skier', () => {
    expect(strip).toMatch(/skierInView: seen\.skier, yetiInView: seen\.yeti/);
    expect(strip).toMatch(/chase frame without the skier in view/);
    expect(strip).toMatch(/process\.exitCode = 1/);
  });
});

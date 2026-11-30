/**
 * Round 8 (owner item 2): the terrain cross-section square to the course at a position, for each ridge
 * layout, with the gameplay camera's eye and its limiting sight line past the drop-side piste edge.
 * Writes OUT (json): per layout, x offsets from the racing line (drop side positive), heights relative to
 * the snow under the skier, the piste edges, the rim, the eye, and the steepest-down ray that clears
 * all ground on the drop side. tools/cross_section_svg.py draws it.
 */
import { it } from 'vitest';
import '../../src/world/biomes';
import { buildMountain, makeCourse } from '../../src/game/CourseConfig';
import { getBiome } from '../../src/world/biome';

const E = (globalThis as { process?: { env: Record<string, string | undefined> } }).process!.env;
type Fs = { writeFileSync(p: string, d: string): void };

it('cross sections', async () => {
  const { applyRidgeLayout } = await import('../../src/world/biomes/whiteout/layouts');
  const ridge = (getBiome('whiteout') as unknown as { terrain: { ridge: Record<string, unknown> } }).terrain.ridge;
  const keep = JSON.parse(JSON.stringify(ridge));
  const z = Number(E.Z ?? 1740);
  const out: Record<string, unknown> = {};
  for (const id of ['production', 'trough', 'gorge'] as const) {
    for (const k of Object.keys(ridge)) delete ridge[k];
    Object.assign(ridge, JSON.parse(JSON.stringify(keep)));
    applyRidgeLayout(id);
    const m = buildMountain(makeCourse('classic', 'sprint', { biome: 'whiteout', difficulty: 'normal' }));
    const rx = m.routeX(z);
    const side = Math.sign(m.ridgeRimX(z) - rx) || 1;
    const y0 = m.heightAt(rx, z);
    const xs: number[] = [];
    const hs: number[] = [];
    for (let d = -700; d <= 1500; d += d > -120 && d < 260 ? 1 : 5) {
      xs.push(d);
      hs.push(+(m.heightAt(rx + side * d, z) - y0).toFixed(2));
    }
    const cx = (m as unknown as { profile: { centerX(z: number): number } }).profile.centerX(z);
    const w = m.halfWidth(z);
    const eye = 2.9;
    // the steepest-down ray toward the drop side that clears all ground (lateral plane)
    let tan = Infinity;
    for (let i = 0; i < xs.length; i++) if (xs[i]! > 1) tan = Math.min(tan, (eye - hs[i]!) / xs[i]!);
    out[id] = { z, xs, hs, edgeDrop: +((cx + side * w - rx) * side).toFixed(1), edgeCrest: +((cx - side * w - rx) * side).toFixed(1), rim: +((m.ridgeRimX(z) - rx) * side).toFixed(1), eye, clearTan: +tan.toFixed(4) };
  }
  for (const k of Object.keys(ridge)) delete ridge[k];
  Object.assign(ridge, keep);
  ((await import('node:fs' as string)) as Fs).writeFileSync(E.OUT ?? '/tmp/r8/xsec.json', JSON.stringify(out));
}, 600_000);

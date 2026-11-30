// Round 7 (owner priority 2): the ridge edge is told through several channels in a storm, not captions
// alone — HUD chevrons, an updraft sound, a rumble tick, a caption; a rope over the fog along the rim.
import { describe, expect, it } from 'vitest';
import { EDGE_WARN } from '../../src/game/GameSession';
import { RIM_ROPE } from '../../src/world/biomes/whiteout/views/scenery';
import { STORM_CUES } from '../../src/audio/storm';

type Fs = { readFileSync(p: string, e: string): string };

describe('ridge edge warning', () => {
  it('reaches further in a storm than in clear weather, and is full near the rim', () => {
    expect(EDGE_WARN.far).toBeGreaterThan(EDGE_WARN.clearFar);
    expect(EDGE_WARN.near).toBeLessThan(EDGE_WARN.clearFar);
  });
  it('uses four channels: HUD, sound, rumble and caption (the caption is not the only one)', async () => {
    const src = ((await import('node:fs' as string)) as Fs).readFileSync('src/game/GameSession.ts', 'utf8');
    const body = src.slice(src.indexOf('private updateEdgeWarning'), src.indexOf('private updateHud'));
    expect(body).toMatch(/this\.hud\.setEdge\(/);
    expect(body).toMatch(/this\.audio\.playCue\('edge-updraft'/);
    expect(body).toMatch(/this\.rumble\?\.\(/);
    expect(body).toMatch(/this\.envCaption\(/);
    // the sound and rumble fire at a lower level than the caption: they come first
    expect(STORM_CUES).toContain('edge-updraft');
  });
  it('(Gitar, round 7) the fading marker keeps the last drop side (no flip after a crash at a left rim)', async () => {
    const src = ((await import('node:fs' as string)) as Fs).readFileSync('src/game/GameSession.ts', 'utf8');
    const body = src.slice(src.indexOf('private updateEdgeWarning'), src.indexOf('private updateHud'));
    expect(body).toMatch(/let side: -1 \| 1 = this\.edgeSide;/);
    expect(body).toMatch(/this\.edgeSide = side;/);
    expect(body).not.toMatch(/let side: -1 \| 1 = 1;/);
  });
  it('the rope along the rim is drawn over the fog', async () => {
    expect(RIM_ROPE.on).toBe(true);
    const src = ((await import('node:fs' as string)) as Fs).readFileSync('src/world/biomes/whiteout/views/scenery.ts', 'utf8');
    expect(src).toMatch(/new THREE\.LineBasicMaterial\(\{ color: RIM_ROPE\.color[^}]*fog: false/);
  });
  it('the HUD marker is steady (no pulse: nothing for Reduce Flashes to suppress)', async () => {
    const src = ((await import('node:fs' as string)) as Fs).readFileSync('src/ui/Hud.ts', 'utf8');
    const body = src.slice(src.indexOf('setEdge('), src.indexOf('fitRun('));
    expect(body).not.toMatch(/sin\(|performance\.now/);
  });
});

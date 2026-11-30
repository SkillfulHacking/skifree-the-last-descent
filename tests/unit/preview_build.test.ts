// Round 9 (owner priority 0): the preview build's first-visit defaults and build badge.
import { describe, expect, it } from 'vitest';
import '../../src/world/biomes';
import { DEFAULT_SETTINGS, loadSettings, previewDefaults, type KV } from '../../src/core/settings';
import { buildLabel } from '../../src/core/buildFlags';

const store = (v: Record<string, string> = {}): KV => ({ getItem: (k) => v[k] ?? null, setItem: (k, x) => void (v[k] = x) });

describe('preview defaults', () => {
  it('a first visit to a preview build starts at Classic Whiteout, Normal, Sprint, tutorial and sound on', () => {
    const s = loadSettings(store(), true);
    expect([s.course, s.biome, s.difficulty, s.courseLength, s.showTutorial]).toEqual(['classic', 'whiteout', 'normal', 'sprint', true]);
    expect(s.masterVolume).toBeGreaterThan(0);
    expect(s.sfxVolume).toBeGreaterThan(0);
  });
  it('a production build is unchanged', () => {
    const s = loadSettings(store(), false);
    expect([s.biome, s.courseLength]).toEqual([DEFAULT_SETTINGS.biome, DEFAULT_SETTINGS.courseLength]);
  });
  it("the player's saved choices still win in a preview (same save key)", () => {
    const kv = store({ 'skifree-tld.settings.v1': JSON.stringify({ biome: 'alpine', courseLength: 'standard', difficulty: 'hard' }) });
    const s = loadSettings(kv, true);
    expect([s.biome, s.courseLength, s.difficulty]).toEqual(['alpine', 'standard', 'hard']);
  });
  it('does not mutate the production defaults', () => {
    previewDefaults();
    expect(DEFAULT_SETTINGS.courseLength).toBe('standard');
  });
});

describe('build badge', () => {
  it('names the short commit and source hash', () => {
    expect(buildLabel({ gitHead: '3c102c3a6a71f2598210aa5ec44b30e220855ed1', srcHash: '78e50b48f0906c34', builtAt: 'x' }, true)).toBe('preview 3c102c3 · 78e50b48');
  });
  it('never shows a malformed head as a commit', () => {
    expect(buildLabel({ gitHead: 'unknown', srcHash: 'abcdef0123456789', builtAt: 'x' }, true)).toBe('preview unknown · abcdef01');
    expect(buildLabel(null, true)).toBe('preview (unknown build)');
  });
});

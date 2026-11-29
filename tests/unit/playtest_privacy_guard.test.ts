// Round 7 (owner ruling 2): raw playtest material must never reach the public repository. The ignore rules
// cover every raw form, and no such file is tracked. (A test, so a careless `git add -A` fails CI.)
import { describe, expect, it } from 'vitest';

type Fs = { readFileSync(p: string, e: string): string; readdirSync(p: string, o: { withFileTypes: true }): { name: string; isDirectory(): boolean }[] };
const RAW = [/(^|\/)docs\/playtest\/.*\.(mp4|webm|mov|mkv|wav|m4a|mp3|ogg)$/i, /(^|\/)playtest_[^/]*\.json$/, /(^|\/)P\d{1,2}\.json$/, /\.session\.md$/, /\.consent\./, /(^|\/)playtest-private\//, /(^|\/)docs\/playtest\/(private|sessions)\//];

describe('playtest privacy guard', () => {
  it('the ignore file covers every raw form', async () => {
    const fs = (await import('node:fs' as string)) as Fs;
    const gi = fs.readFileSync('.gitignore', 'utf8');
    for (const pat of ['playtest_*.json', 'playtest-private/', 'docs/playtest/private/', 'docs/playtest/sessions/', '**/P[0-9].json', '*.session.md', '*.consent.*', 'docs/playtest/**/*.mp4', 'docs/playtest/**/*.wav', 'docs/playtest/**/*.webm']) expect(gi).toContain(pat);
  });
  it('no raw playtest file exists in the working tree outside ignored folders', async () => {
    const fs = (await import('node:fs' as string)) as Fs;
    const bad: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (['node_modules', '.git', 'dist', 'test-results', 'playwright-report', '.measure'].includes(e.name)) continue;
        const p = dir === '.' ? e.name : `${dir}/${e.name}`;
        if (e.isDirectory()) {
          if (/^(playtest-private|private|sessions)$/.test(e.name) && /playtest/.test(p)) continue; // ignored stores
          walk(p);
        } else if (RAW.some((r) => r.test(p))) bad.push(p);
      }
    };
    // (round 7, review E7-8: only docs/ was walked) the whole working tree
    walk('.');
    expect(bad).toEqual([]);
  });
});

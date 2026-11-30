// Round 6 (owner ruling 3): the opt-in playtest log records events and 1 Hz samples, bounded, no personal data.
import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/game/events';
import { PLAYTEST_MAX_ENTRIES, PlaytestLog } from '../../src/game/playtestLog';

describe('PlaytestLog', () => {
  it('records events, run starts and one sample per second', () => {
    const log = new PlaytestLog({ gitHead: 'abc' });
    const bus = new EventBus();
    const detach = log.attach(bus);
    log.runStarted('CLASSIC-SPR@WHITE', { uiScale: 1.5 });
    for (let i = 0; i < 180; i++) log.tick(1 / 60, { phase: 'chase', z: i, speed: 15.234, yetiDistance: 40.55, crashes: 0 });
    bus.emit({ type: 'Crashed', reason: 'tree' });
    detach();
    bus.emit({ type: 'Crashed', reason: 'rock' });
    const j = log.toJSON();
    expect(j.format).toBe('skifree-playtest-log/1');
    expect(j.build).toEqual({ gitHead: 'abc' });
    expect(j.entries.filter((e) => e.kind === 'sample')).toHaveLength(3);
    expect(j.entries.filter((e) => e.kind === 'event')).toHaveLength(1);
    expect(j.entries[0]).toMatchObject({ kind: 'run', course: 'CLASSIC-SPR@WHITE', settings: { uiScale: 1.5 } });
    const s = j.entries.find((e) => e.kind === 'sample');
    expect(s && s.kind === 'sample' && s.sample.speed).toBe(15.2);
  });

  it('(Gitar, round 7) every run, not only the first, is sampled on its first tick', () => {
    const log = new PlaytestLog();
    log.runStarted('A', {});
    log.tick(1 / 60, { phase: 'chase', z: 1, speed: 10, yetiDistance: 40, crashes: 0 });
    // part of a second later the run ends and another starts: its first tick must sample at once
    for (let i = 0; i < 20; i++) log.tick(1 / 60, null);
    log.runStarted('B', {});
    log.tick(1 / 60, { phase: 'chase', z: 2, speed: 11, yetiDistance: 39, crashes: 0 });
    const kinds = log.entries.map((e) => e.kind);
    expect(kinds).toEqual(['run', 'sample', 'run', 'sample']);
  });

  it('takes no samples outside a run and stays bounded', () => {
    const log = new PlaytestLog();
    for (let i = 0; i < 10; i++) log.tick(2, null);
    expect(log.entries).toHaveLength(0);
    for (let i = 0; i < PLAYTEST_MAX_ENTRIES + 5; i++) log.tick(1, { phase: 'free', z: 0, speed: 0, yetiDistance: Infinity, crashes: 0 });
    expect(log.entries).toHaveLength(PLAYTEST_MAX_ENTRIES);
    expect(log.dropped).toBe(5);
  });

  it('is off without ?playtest and visibly tagged when on', async () => {
    const fs = (await import('node:fs' as string)) as { readFileSync(p: string, e: string): string };
    const app = fs.readFileSync('src/game/App.ts', 'utf8');
    expect(app).toMatch(/has\('playtest'\) \? new PlaytestLog\(\) : null/);
    expect(app).toMatch(/Playtest log on/);
    const src = fs.readFileSync('src/game/playtestLog.ts', 'utf8');
    expect(src).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon|localStorage/);
  });
});

describe('playtest log privacy (round 6, Gitar)', () => {
  it('never records the custom seed text or the bindings, only allow-listed settings', async () => {
    const { PlaytestLog } = await import('../../src/game/playtestLog');
    const { DEFAULT_SETTINGS } = await import('../../src/core/settings');
    const log = new PlaytestLog();
    log.runStarted('SEED-1234-SPR@WHITE', { ...DEFAULT_SETTINGS, customSeed: 'Jane Doe' } as unknown as Record<string, unknown>);
    const json = JSON.stringify(log.toJSON());
    expect(json).not.toContain('Jane Doe');
    expect(json).not.toContain('customSeed');
    expect(json).not.toContain('bindings');
    expect(json).toContain('"difficulty"');
  });
});

describe('build_info root (round 6, Gitar)', () => {
  it('turns the module URL into a file path (a path with spaces is not left %20-encoded)', async () => {
    const fs = (await import('node:fs' as string)) as { readFileSync(p: string, e: string): string };
    const src = fs.readFileSync('tools/lib/build_info.mjs', 'utf8');
    expect(src).toMatch(/fileURLToPath\(new URL\('\.\.\/\.\.', import\.meta\.url\)\)/);
    expect(src).not.toMatch(/import\.meta\.url\)\.pathname/);
  });
});

describe('assisted demonstrations are marked (round 7, owner ruling 2)', () => {
  it('a run started under the harness and an autopilot switch are both recorded as assisted', async () => {
    const { PlaytestLog } = await import('../../src/game/playtestLog');
    const log = new PlaytestLog();
    log.runStarted('SEED-1-SPR@WHITE', { difficulty: 'relaxed' }, true);
    log.assisted('autopilot:skilled');
    const e = log.toJSON().entries;
    expect(e[0]).toMatchObject({ kind: 'run', assisted: true });
    expect(e[1]).toMatchObject({ kind: 'assisted', reason: 'autopilot:skilled' });
    const plain = new PlaytestLog();
    plain.runStarted('SEED-1-SPR@WHITE', {});
    expect(plain.toJSON().entries[0]).toMatchObject({ assisted: false });
  });
});

describe('(round 8, pilot) stance fields', () => {
  it('records the stance, rim distance, edge level and storm, and seconds of tucked turning per sample', () => {
    const log = new PlaytestLog();
    log.runStarted('A', {});
    const base = { phase: 'chase', z: 1, speed: 15, yetiDistance: 60, crashes: 0, rimDist: 31.2, edge: 0, storm: 0.4 };
    // first tick samples at once; then 1 s of hard turning, the first half tucked
    log.tick(1 / 60, { ...base, tuck: 0, steer: 0 });
    for (let i = 0; i < 60; i++) log.tick(1 / 60, { ...base, tuck: i < 30 ? 1 : 0, steer: 1 });
    const samples = log.entries.filter((e) => e.kind === 'sample').map((e) => (e as unknown as { sample: Record<string, unknown> }).sample);
    expect(samples.length).toBe(2);
    expect(samples[0]).toMatchObject({ rimDist: 31.2, edge: 0, storm: 0.4, turnS: 0, tuckTurnS: 0 });
    expect(samples[1]!.turnS as number).toBeCloseTo(1, 1);
    expect(samples[1]!.tuckTurnS as number).toBeCloseTo(0.5, 1);
  });
  it('the fields are gameplay only (no free text)', () => {
    const log = new PlaytestLog();
    log.runStarted('A', {});
    log.tick(1, { phase: 'chase', z: 1, speed: 1, yetiDistance: 1, crashes: 0, tuck: 1, steer: -1, rimDist: null, edge: 0.5, storm: 1 });
    const s = (log.entries[1] as unknown as { sample: Record<string, unknown> }).sample;
    for (const v of Object.values(s)) expect(['number', 'string', 'object']).toContain(typeof v);
    expect(Object.keys(s).sort()).toEqual(['crashes', 'edge', 'phase', 'rimDist', 'speed', 'steer', 'storm', 'tuck', 'tuckTurnS', 'turnS', 'yetiDistance', 'z']);
  });
});

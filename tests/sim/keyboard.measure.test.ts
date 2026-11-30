/**
 * Round 8, owner item 1: keyboard techniques on the Classic Hard courses, measured with keyboard-style
 * input (whiteoutDriver KEYS: steering is a key) and a hazard read shared by every technique
 * (BLIZ_READ.lead), with human-plausible snowball reactions (HUMAN_DODGE, one seed per run) and two
 * re-aim intervals (react). One JSON line per run to OUT.
 * Env: OUT, BIOMES (default whiteout), LENS (sprint,standard), SEEDS (count, default 12), TECHS
 * (expert,tap,hold45,hold60), LEADS (comma list; 'old' = the original keyboard rule), REACTS (0.25,0.5),
 * DIFF (hard), TUNE (json).
 */
import { it } from 'vitest';
import '../../src/world/biomes';
import { measure, DODGE } from './balance';
import { EXPERT_TUCK, BINARY_TUCK, KEYS, BLIZ_READ } from './whiteoutDriver';
import { HUMAN_DODGE } from '../../src/game/simulate';
import { applyTune } from './tune';
import { TUNING } from '../../src/physics/SkierPhysics';
import type { BiomeId } from '../../src/world/biome';

const E = (globalThis as { process?: { env: Record<string, string | undefined> } }).process!.env;
type Fs = { appendFileSync(p: string, d: string): void };

it('keyboard techniques', async () => {
  const fs = (await import('node:fs' as string)) as Fs;
  if (E.TUNE) applyTune(JSON.parse(E.TUNE));
  if (E.KGAIN) KEYS.gain = Number(E.KGAIN);
  if (E.KDEAD) KEYS.deadband = Number(E.KDEAD);
  // counterfactuals (analysis only): NOPEN=1 the tuck does not reduce steering authority
  const savePen = TUNING.tuckTurnPenalty;
  if (E.NOPEN === '1') TUNING.tuckTurnPenalty = 0;
  const OUT = E.OUT ?? '/tmp/r8/keyboard.jsonl';
  const biomes = (E.BIOMES ?? 'whiteout').split(',') as BiomeId[];
  const lens = (E.LENS ?? 'sprint,standard').split(',') as ('sprint' | 'standard')[];
  const nSeeds = Number(E.SEEDS ?? 12);
  const techs = (E.TECHS ?? 'expert,tap,hold45,hold60').split(',');
  const leads = (E.LEADS ?? 'old,0.45').split(',');
  const reacts = (E.REACTS ?? '0.25,0.5').split(',').map(Number);
  const diff = (E.DIFF ?? 'hard') as 'hard' | 'normal';
  const setTech = (t: string) => {
    if (t === 'expert') {
      Object.assign(EXPERT_TUCK, { on: true, band: 0.3 });
      KEYS.on = false;
      BINARY_TUCK.tol = 0.16;
    } else {
      Object.assign(EXPERT_TUCK, { on: false });
      KEYS.on = true;
      BINARY_TUCK.tol = t === 'tap' ? 0.16 : t === 'hold45' ? 0.45 : 0.6;
    }
  };
  for (const biome of biomes)
    for (const len of lens)
      for (const tech of techs)
        for (const lead of leads)
          for (const react of reacts)
            for (let seed = 1; seed <= nSeeds; seed++) {
              setTech(tech);
              BLIZ_READ.lead = lead === 'old' ? null : Number(lead);
              DODGE.model = { ...HUMAN_DODGE, seed };
              const r = measure({ biome, len, diff, seed: 'CLASSIC', policy: biome === 'whiteout' ? 'informed2NoLee' : 'blind', pole: true, fjordRead: biome === 'fjord', react });
              fs.appendFileSync(OUT, JSON.stringify({ biome, len, diff, tech, lead, react, seed, kgain: KEYS.gain, nopen: E.NOPEN === '1', outcome: r.outcome, time: r.time, minGap: r.minGap, crashes: r.crashes, knocks: r.knocks, snowballHits: r.snowballHits, distance: r.distance, speedMean: r.speedMean }) + '\n');
            }
  BLIZ_READ.lead = null;
  KEYS.on = false;
  TUNING.tuckTurnPenalty = savePen;
}, 14_400_000);

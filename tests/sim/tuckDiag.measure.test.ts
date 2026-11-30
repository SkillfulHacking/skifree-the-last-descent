/**
 * Round 8, owner item 1 (review B7-2): why does the keyboard player who holds the full tuck through turns
 * lose the Whiteout Classic Hard Sprint (1/20) while the tap-tuck player wins it (19/20)?
 *
 * Part 1 — traces. The same course with each technique (prompt snowball reader, so runs are
 * deterministic), one row per environment sample (balance.ts DIAG). Written to OUT/<tag>.json.
 * Part 2 — attribution. The full-tuck holder again with one tuck mechanism switched off at a time:
 *   - turnPenalty: steering authority is not reduced by the tuck (TUNING.tuckTurnPenalty 0.5 → 0)
 *   - windSlip:    a tuck does not add to the crosswind's side-slip (SLIP_EDGE.tuck 0.6 → 0)
 *   - drag:        the tuck's lower drag is the upright drag (no speed advantage; a control)
 * Part 3 — reaction. The full-tuck holder and the tap-tuck player at reaction intervals 0.25 / 0.4 /
 * 0.6 s (the driver re-reads and re-aims this often).
 * Env: OUT (dir), PARTS (1,2,3), LEN (sprint|standard), TOLS (comma list, default 0.45), DIFF (hard).
 */
import { it } from 'vitest';
import '../../src/world/biomes';
import { measure, DIAG, DODGE } from './balance';
import { EXPERT_TUCK, BINARY_TUCK } from './whiteoutDriver';
import { TUNING } from '../../src/physics/SkierPhysics';
import { SLIP_EDGE } from '../../src/physics/environment';

const E = (globalThis as { process?: { env: Record<string, string | undefined> } }).process!.env;
type Fs = { writeFileSync(p: string, d: string): void; mkdirSync(p: string, o: object): void };

it('tuck diagnosis', async () => {
  const fs = (await import('node:fs' as string)) as Fs;
  const OUT = E.OUT ?? '/tmp/r8/tuck';
  fs.mkdirSync(OUT, { recursive: true });
  const parts = (E.PARTS ?? '1,2,3').split(',');
  const len = (E.LEN ?? 'sprint') as 'sprint' | 'standard';
  const diff = (E.DIFF ?? 'hard') as 'hard' | 'normal';
  DODGE.model = null;
  const tech = {
    expert: () => { Object.assign(EXPERT_TUCK, { on: true, band: 0.3 }); BINARY_TUCK.tol = 0.16; },
    tap: () => { Object.assign(EXPERT_TUCK, { on: false }); BINARY_TUCK.tol = 0.16; },
    hold: (tol = 0.45) => () => { Object.assign(EXPERT_TUCK, { on: false }); BINARY_TUCK.tol = tol; },
  };
  const run = (tag: string, setup: () => void, react = 0.25, keepRows = true) => {
    setup();
    DIAG.rows = keepRows ? [] : null;
    const r = measure({ biome: 'whiteout', len, diff, seed: 'CLASSIC', policy: 'informed2NoLee', pole: true, react });
    const line = { tag, react, outcome: r.outcome, time: r.time, minGap: r.minGap, crashes: r.crashes, knocks: r.knocks, speedMean: r.speedMean, slip: r.slipDisplacement, distance: r.distance, crashLog: r.crashLog, gapAt: r.gapAt };
    (globalThis as { process?: { stdout: { write(s: string): void } } }).process!.stdout.write(`TUCK ${JSON.stringify(line)}\n`);
    if (keepRows) fs.writeFileSync(`${OUT}/${tag}.json`, JSON.stringify({ ...line, gapTrace: r.gapTrace, rows: DIAG.rows }));
    DIAG.rows = null;
  };
  const tols = (E.TOLS ?? '0.45').split(',').map(Number);
  if (parts.includes('1')) {
    run('expert', tech.expert);
    run('tap', tech.tap);
    for (const tol of tols) run(`hold${tol}`, tech.hold(tol));
  }
  if (parts.includes('2')) {
    const save = { pen: TUNING.tuckTurnPenalty, slip: SLIP_EDGE.tuck, dragTuck: TUNING.dragTuck };
    const mut = SLIP_EDGE as { tuck: number };
    try {
      TUNING.tuckTurnPenalty = 0;
      run('hold_noTurnPenalty', tech.hold(0.45));
      TUNING.tuckTurnPenalty = save.pen;
      mut.tuck = 0;
      run('hold_noWindSlip', tech.hold(0.45));
      mut.tuck = save.slip;
      TUNING.dragTuck = TUNING.dragUpright;
      run('hold_noDragGain', tech.hold(0.45));
      run('tap_noDragGain', tech.tap);
    } finally {
      TUNING.tuckTurnPenalty = save.pen;
      mut.tuck = save.slip;
      TUNING.dragTuck = save.dragTuck;
    }
  }
  if (parts.includes('3')) for (const react of [0.25, 0.4, 0.6]) {
    run(`hold_r${react}`, tech.hold(0.45), react, false);
    run(`tap_r${react}`, tech.tap, react, false);
    run(`expert_r${react}`, tech.expert, react, false);
  }
}, 7_200_000);

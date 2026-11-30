/**
 * Round 9, W-110: is each snowball that hits actually dodgeable?
 *
 * For every throw that ends in a direct hit or near miss in the reference run, rerun the identical course
 * (the simulation is deterministic) and, from `reaction` seconds after the release (when the landing mark
 * appears), hold full steer left or right, keeping or releasing the tuck, until the danger window ends.
 * A throw is dodgeable at that reaction if any branch keeps the skier outside the hit radius through the
 * window without crashing. Also records the timing the player gets: wind-up → release → danger window.
 *
 *   SEEDS=R7V-24 BIOMES=whiteout LENS=sprint POLICY=informed2NoLee XTUCK=0.3 POLE=1 DODGE=human \
 *   REACTS=0.25,0.6 OUT=... npx vitest run --config vitest.sim.config.ts tests/sim/dodgeOracle.measure.test.ts
 */
import { it } from 'vitest';
import '../../src/world/biomes';
import { measure, ORACLE, CHASE_SAMPLER, DODGE, type RunSpec } from './balance';
import { applyTune } from './tune';
import { EXPERT_TUCK } from './whiteoutDriver';
import { SNOWBALL, type Snowball } from '../../src/yeti/Snowballs';
import { outPath } from './outPath';

const P = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process;
const E = P.env;
const list = (v: string | undefined, d: string) => (v ?? d).split(',').map((s) => s.trim()).filter(Boolean);
const seeds = list(E.SEEDS, 'R7V-24').flatMap((s) => (/^[A-Z0-9]+:\d+$/.test(s) ? Array.from({ length: Number(s.split(':')[1]) }, (_, i) => `${s.split(':')[0]}-${String(i + 1).padStart(2, '0')}`) : [s]));

interface Throw {
  id: number;
  windupT: number;
  releaseT: number;
  flight: number;
  to: { x: number; z: number };
  ct: number;
  gap: number;
  speed: number;
  tuck: number;
  outcome?: string;
  distance?: number;
}

it('dodge oracle', async () => {
  const fs = (await import('node:fs' as string)) as { appendFileSync(p: string, d: string): void };
  if (E.TUNE) applyTune(JSON.parse(E.TUNE));
  if (E.XTUCK) Object.assign(EXPERT_TUCK, { on: true, band: Number(E.XTUCK) });
  if (E.DODGE) {
    const { HUMAN_DODGE } = await import('../../src/game/simulate');
    if (E.DODGE === 'human') DODGE.model = HUMAN_DODGE;
    else {
      const [reaction, miss, strength, seed] = E.DODGE.split(',').map(Number);
      DODGE.model = { reaction: reaction!, miss: miss!, strength: strength!, seed: seed ?? 1 };
    }
  }
  const reacts = list(E.REACTS, '0.25,0.6').map(Number);
  const out = await outPath(E.OUT, '.measure/dodge_oracle.jsonl');
  for (const biome of list(E.BIOMES, 'whiteout'))
    for (const len of list(E.LENS, 'sprint'))
      for (const seed of seeds) {
        const spec: RunSpec = { biome: biome as RunSpec['biome'], len: len as RunSpec['len'], diff: 'hard', seed, policy: E.POLICY ?? 'informed2NoLee', pole: E.POLE === '1' };
        // ---- reference run: every throw, with the chase clock and gap at the wind-up ----
        let ct = 0;
        let gap = 0;
        CHASE_SAMPLER.fn = (_m, _s, yeti, c) => {
          ct = c;
          gap = yeti.distance;
        };
        const throws = new Map<number, Throw>();
        let pendingWindup = -1;
        ORACLE.onBall = (e, t, s) => {
          if (e.type === 'windup') pendingWindup = t;
          else if (e.type === 'throw') {
            const b = e.ball as Snowball;
            throws.set(b.id, { id: b.id, windupT: pendingWindup, releaseT: t, flight: b.flight, to: { x: b.to.x, z: b.to.z }, ct, gap, speed: s.speed, tuck: s.tuck });
          } else if (e.type === 'hit') {
            const th = throws.get(e.ball.id);
            if (th) Object.assign(th, { outcome: e.hit, distance: e.distance });
          }
        };
        const ref = measure(spec);
        CHASE_SAMPLER.fn = null;
        const bad = [...throws.values()].filter((th) => th.outcome === 'direct' || th.outcome === 'near');
        // ---- one branch: the reference inputs until release + reaction, then a held escape ----
        const branch = (th: Throw, react: number, dir: -1 | 1, release: boolean) => {
          const t0 = th.releaseT + react;
          const t1 = th.releaseT + th.flight + SNOWBALL.dangerAfter;
          let dist: number | null = null;
          let crashed = false;
          ORACLE.override = (s, t, inp) => {
            if (t < t0 || t > t1) return inp;
            if (s.crashed) crashed = true;
            // steer on the snow only (in the air the skis are held straight, as a player would: a held
            // steer through a lip lands sideways)
            return { ...inp, steer: s.grounded ? dir : 0, tuck: release ? 0 : inp.tuck, brake: 0, pole: false };
          };
          ORACLE.onBall = (e) => {
            if (e.type === 'hit' && e.ball.id === th.id) dist = e.distance;
          };
          ORACLE.stopAt = t1 + 0.3;
          const br = measure(spec);
          if (E.DEBUG) (globalThis as any).process.stdout.write(`branch id ${th.id} r ${react} ${dir} ${release ? 'untuck' : 'tuck'}: dist ${dist} crashed ${crashed} outcome ${br.outcome} crashLog ${JSON.stringify(br.crashLog.slice(-2))}\n`);
          ORACLE.override = null;
          ORACLE.stopAt = null;
          return { dist, crashed };
        };
        const rows = [];
        for (const th of bad) {
          const byReact: Record<string, { best: number; dodged: boolean; how: string }> = {};
          for (const r of reacts) {
            let best = -1;
            let how = '';
            for (const dir of [-1, 1] as const)
              for (const release of [false, true]) {
                const b = branch(th, r, dir, release);
                const d = b.crashed || b.dist === null ? -1 : b.dist;
                if (d > best) {
                  best = d;
                  how = `${dir < 0 ? 'L' : 'R'}${release ? '-untuck' : ''}`;
                }
              }
            byReact[String(r)] = { best: +best.toFixed(2), dodged: best >= SNOWBALL.hitRadius, how };
          }
          rows.push({
            id: th.id,
            ct: +th.ct.toFixed(1),
            gap: +th.gap.toFixed(1),
            speed: +th.speed.toFixed(1),
            tuck: +th.tuck.toFixed(2),
            windupToRelease: +(th.releaseT - th.windupT).toFixed(2),
            releaseToDanger: +(th.flight - SNOWBALL.dangerBefore).toFixed(2),
            outcome: th.outcome,
            distance: +(th.distance ?? -1).toFixed(2),
            oracle: byReact,
          });
        }
        ORACLE.onBall = null;
        fs.appendFileSync(out, JSON.stringify({ seed, biome, len, policy: spec.policy, dodge: E.DODGE ?? 'perfect', outcome: ref.outcome, distance: ref.distance, throws: throws.size, bad: rows }) + '\n');
      }
});

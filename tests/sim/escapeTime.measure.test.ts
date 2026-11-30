/**
 * Round 9, W-110: how long a skier needs, from the moment they start to move, to get D m sideways off a
 * straight tucked line, at each speed (full steer, tuck released; the real physics on the course).
 */
import { it } from 'vitest';
import '../../src/world/biomes';
import { buildMountain, makeCourse, worldSeed } from '../../src/game/CourseConfig';
import { BiomeEnvironment } from '../../src/world/capabilities/environment';
import { NO_INPUT, SkierPhysics } from '../../src/physics/SkierPhysics';

it('escape time', async () => {
  const fs = (await import('node:fs' as string)) as { writeFileSync(p: string, d: string): void };
  const rows: string[] = [];
  for (const biome of ['whiteout', 'alpine', 'fjord']) {
    const c = makeCourse('classic', 'sprint', { biome, difficulty: 'hard' });
    const m = buildMountain(c);
    const ws = worldSeed(c);
    for (const v of [10, 14, 17, 20, 23, 26])
      for (const keepTuck of [false, true])
        for (const z0 of [400, 900, 1600, 2300]) {
          const env = new BiomeEnvironment(m, ws, { difficulty: 'hard' });
          const p = new SkierPhysics(m, null, undefined, env);
          const h0 = Math.atan2(m.routeX(z0 + 5) - m.routeX(z0 - 5), 10);
          p.reset(m.routeX(z0), z0, h0, v);
          // settle tucked for 0.5 s on the line
          for (let t = 0; t < 0.5; t += 1 / 120) p.step({ ...NO_INPUT, tuck: 1 }, 1 / 120);
          const o = p.s.pos.clone();
          const d = { x: Math.sin(p.s.heading), z: Math.cos(p.s.heading) };
          const sp = p.s.speed;
          const times: Record<string, number> = {};
          for (const dir of [-1, 1]) {
            const q = new SkierPhysics(m, null, undefined, new BiomeEnvironment(m, ws, { difficulty: 'hard' }));
            q.reset(o.x, o.z, p.s.heading, sp);
            for (let t = 0; t < 3; t += 1 / 120) {
              q.step({ ...NO_INPUT, steer: dir, tuck: keepTuck ? 1 : 0 }, 1 / 120);
              const lat = Math.abs((q.s.pos.x - o.x) * d.z - (q.s.pos.z - o.z) * d.x);
              for (const D of [2.2, 3, 4]) if (times[`${dir}:${D}`] === undefined && lat >= D) times[`${dir}:${D}`] = +t.toFixed(3);
            }
          }
          const best = (D: number) => Math.min(times[`-1:${D}`] ?? 9, times[`1:${D}`] ?? 9);
          rows.push(JSON.stringify({ biome, v, sp: +sp.toFixed(1), keepTuck, z0, t22: best(2.2), t3: best(3), t4: best(4) }));
        }
  }
  fs.writeFileSync((globalThis as any).process.env.OUT ?? '/tmp/escape_time.jsonl', rows.join('\n') + '\n');
});

/**
 * Round 8, owner item 2 (ridge composition): what does the standard gameplay camera actually see on the
 * Whiteout? Rays are cast from the follow camera's ideal pose (FollowCamera.idealPose at 20 m/s on the
 * racing line, 64° vertical FOV, 16:9) against the terrain heightfield (Mountain.heightAt) — terrain only,
 * no scenery, cloud deck or fog — and every pixel is classified:
 *   C corridor (the piste)            b drop-side bank (piste edge → rim)
 *   R rim zone (beyond the rim, < 25 m below it)   F cliff face (beyond the rim, slope > 40°)
 *   V valley flank/floor (beyond the rim, gentler)  M far ranges (beyond the rim, > 1.2 km out)
 *   W crest-side ground above the eye within 400 m of the piste (the "wall")
 *   K crest-side ground beyond 400 m (distant mountains)   w crest-side ground below the eye
 *   . sky
 * At each position it reports the share of the frame per class, the deepest visible point below the
 * rim, and the height of the eye above the rim. Env: LAYOUT (a ridge-layout id, see
 * src/world/biomes/whiteout/layouts.ts; default production), LEN, OUT (json), N (positions, default 3),
 * W/H (ray grid, default 96×54).
 */
import { it } from 'vitest';
import * as THREE from 'three';
import '../../src/world/biomes';
import { buildMountain, makeCourse } from '../../src/game/CourseConfig';

const E = (globalThis as { process?: { env: Record<string, string | undefined> } }).process!.env;
type Fs = { writeFileSync(p: string, d: string): void };
const out = (s: string) => (globalThis as { process?: { stdout: { write(s: string): void } } }).process!.stdout.write(s);

it('gameplay-camera sight lines', async () => {
  if (E.LAYOUT) {
    const { applyRidgeLayout } = await import('../../src/world/biomes/whiteout/layouts');
    applyRidgeLayout(E.LAYOUT as never);
  }
  // exploration: RIDGE (json) overrides ridge knobs after the layout; CAMH / CAMD add to the camera's height / boom
  if (E.RIDGE) {
    const { getBiome } = await import('../../src/world/biome');
    Object.assign((getBiome('whiteout') as unknown as { terrain: { ridge: object } }).terrain.ridge, JSON.parse(E.RIDGE));
  }
  const len = (E.LEN ?? 'sprint') as 'sprint' | 'standard';
  const m = buildMountain(makeCourse('classic', len, { biome: 'whiteout', difficulty: 'normal' }));
  const W = Number(E.W ?? 96);
  const H = Number(E.H ?? 54);
  // the positions where the rim comes nearest the racing line (as tools/rim_view.mjs), ≥ 300 m apart
  const mins: [number, number][] = [];
  const dist = (q: number) => Math.abs(m.ridgeRimX(q) - m.routeX(q));
  for (let z = 300; z < m.finishZ - 200; z += 10) if (dist(z) <= dist(z - 10) && dist(z) <= dist(z + 10)) mins.push([dist(z), z]);
  mins.sort((a, b) => a[0] - b[0]);
  const zs: number[] = [];
  for (const [, z] of mins) if (zs.every((q) => Math.abs(q - z) > 300)) zs.push(z);
  const N = Number(E.N ?? 3);
  // the same positions for every layout (default: production's nearest-rim places on Classic Sprint)
  if (E.ZS) zs.splice(0, zs.length, ...E.ZS.split(',').map(Number));
  const cam = new THREE.PerspectiveCamera(64, 16 / 9, 0.1, 9000);
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const results: unknown[] = [];
  const dropSide = Math.sign(m.ridgeRimX(zs[0]!) - m.routeX(zs[0]!)) || 1;
  for (const z of zs.slice(0, N)) {
    const x = m.routeX(z);
    const y = m.heightAt(x, z);
    const yaw = Math.atan2(m.routeX(z + 1) - m.routeX(z - 1), 2);
    const sp = 20;
    const sm = (a: number, b: number, v: number) => THREE.MathUtils.smoothstep(v, a, b);
    const d = THREE.MathUtils.lerp(5.4, 7.6, sm(0, 32, sp)) + Number(E.CAMD ?? 0);
    const h = THREE.MathUtils.lerp(2.3, 2.9, sm(0, 30, sp)) + Number(E.CAMH ?? 0);
    cam.position.set(x - Math.sin(yaw) * d, y + h, z - Math.cos(yaw) * d);
    const ahead = THREE.MathUtils.lerp(4, 15, sm(0, 30, sp));
    const look = new THREE.Vector3(x + Math.sin(yaw) * ahead, y + 0.6, z + Math.cos(yaw) * ahead);
    look.y = Math.min(look.y, m.heightAt(look.x, look.z) + 1.2);
    look.y = THREE.MathUtils.lerp(look.y, y + 1.0, 0.5);
    cam.lookAt(look);
    cam.updateMatrixWorld();
    const rimX = m.ridgeRimX(z);
    const rimY = m.heightAt(rimX, z);
    const eyeAboveRim = cam.position.y - rimY;
    const counts: Record<string, number> = {};
    let deepest = 0;
    const rows: string[] = [];
    for (let j = 0; j < H; j++) {
      let row = '';
      for (let i = 0; i < W; i++) {
        ndc.set(((i + 0.5) / W) * 2 - 1, 1 - ((j + 0.5) / H) * 2);
        ray.setFromCamera(ndc, cam);
        const o = ray.ray.origin;
        const v = ray.ray.direction;
        // march: fine near, coarse far; bisect the crossing
        let t = 0.5;
        let prev = 0;
        let hit = -1;
        while (t < 8000) {
          const px = o.x + v.x * t;
          const pz = o.z + v.z * t;
          if (o.y + v.y * t < m.heightAt(px, pz)) {
            let a = prev;
            let b = t;
            for (let k = 0; k < 18; k++) {
              const c = (a + b) / 2;
              if (o.y + v.y * c < m.heightAt(o.x + v.x * c, o.z + v.z * c)) b = c;
              else a = c;
            }
            hit = b;
            break;
          }
          prev = t;
          t += Math.max(0.5, t * 0.012);
        }
        let ch = '.';
        if (hit > 0) {
          const hx = o.x + v.x * hit;
          const hz = o.z + v.z * hit;
          const hy = o.y + v.y * hit;
          const beyond = m.beyondRidgeRim(hx, hz);
          const lat = (hx - m.routeX(hz)) * dropSide;
          const half = m.halfWidth(hz);
          const cxOff = (hx - (m as unknown as { profile: { centerX(z: number): number } }).profile.centerX(hz)) * dropSide;
          if (beyond > 0) {
            const localRimY = m.heightAt(m.ridgeRimX(hz), hz);
            const below = localRimY - hy;
            const e = 2;
            const gx = (m.heightAt(hx + e, hz) - m.heightAt(hx - e, hz)) / (2 * e);
            const gz = (m.heightAt(hx, hz + e) - m.heightAt(hx, hz - e)) / (2 * e);
            const slope = (Math.atan(Math.hypot(gx, gz)) * 180) / Math.PI;
            if (beyond > 1200) ch = 'M';
            else if (below < 25) ch = 'R';
            else if (slope > 40) ch = 'F';
            else ch = 'V';
            if (ch !== 'M') deepest = Math.max(deepest, below);
          } else if (Math.abs(cxOff) <= half) ch = 'C';
          else if (cxOff > 0) ch = 'b';
          else if (-cxOff - half > 400) ch = 'K';
          else ch = hy > cam.position.y ? 'W' : 'w';
          void lat;
        }
        counts[ch] = (counts[ch] ?? 0) + 1;
        row += ch;
      }
      rows.push(row);
    }
    const share = Object.fromEntries(Object.entries(counts).map(([k, n]) => [k, +(n / (W * H)).toFixed(3)]));
    const r = { layout: E.LAYOUT ?? 'production', z, rimFromLine: +dist(z).toFixed(1), eyeAboveRim: +eyeAboveRim.toFixed(1), deepestVisibleBelowRim: Math.round(deepest), share, map: rows };
    results.push(r);
    out(`SIGHT ${JSON.stringify({ ...r, map: undefined })}\n`);
    if (E.MAPS !== '0') out(rows.filter((_, k) => k % 2 === 0).map((l) => '  ' + l).join('\n') + '\n');
  }
  if (E.OUT) ((await import('node:fs' as string)) as Fs).writeFileSync(E.OUT, JSON.stringify(results, null, 1));
}, 3_600_000);

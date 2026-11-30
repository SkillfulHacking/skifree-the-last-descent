// Round 8 (owner item 2): captures for each candidate ridge layout, at the same places and times.
//   - gameplay camera, clear window, at each z in ZAT (default 1740,2660,770: the production course's
//     nearest-rim places on Classic Sprint);
//   - gameplay camera, in a storm, at the first z;
//   - closest approach: the skier 6 m inside the rim at the first z, clear;
//   - terrain view: a free camera out over the drop, looking back at the face and the corridor with the
//     skier on it (the drop is terrain geometry, not a backdrop).
// Production build, SwiftShader, the debug harness (`?debug&layout=<id>`). manifest.json records the
// served build, the layout, the positions and the weather at each frame.
//   BASE=http://127.0.0.1:4471 node tools/layout_capture.mjs <outDir> <layout> [WxH=960x540]
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { servedBuild } from './lib/build_info.mjs';

const [outDir, layout = 'production', size = '960x540'] = process.argv.slice(2);
const base = process.env.BASE ?? 'http://127.0.0.1:4471';
const [W, H] = size.split('x').map(Number);
const ZAT = (process.env.ZAT ?? '1740,2660,770').split(',').map(Number);
mkdirSync(outDir, { recursive: true });
const build = await servedBuild(base);
const manifest = { build, layout, viewport: size, renderer: 'SwiftShader (software)', quality: process.env.Q ?? 'high', date: new Date().toISOString(), frames: [], errors: [] };
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME ?? '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on('pageerror', (e) => manifest.errors.push(String(e).slice(0, 300)));
await page.addInitScript((q) => {
  if (!sessionStorage.getItem('s')) {
    sessionStorage.setItem('s', '1');
    localStorage.setItem('skifree-tld.settings.v1', JSON.stringify({ quality: q, biome: 'whiteout', course: 'classic', courseLength: 'sprint', difficulty: 'normal', showTutorial: false, seenPoleHint: true }));
  }
}, process.env.Q ?? 'high');
await page.goto(`${base}/?debug&layout=${layout}`);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 900_000, polling: 1000 });
await page.evaluate(async () => {
  const k = window.__skifree;
  await k.startRun(true);
  k.hold(true);
});

/** a clear window or a storm on the physics clock */
const timeFor = (wx) =>
  page.evaluate((w) => {
    const k = window.__skifree;
    for (let t = 30; t < 900; t += 1) {
      const f = k.front(t);
      if (!f) return 30;
      if (w === 'clear' ? f.phase === 'clear' && f.left > 8 : f.phase === 'storm' && f.s > 0.85 && f.left > 8) return t;
    }
    return 30;
  }, wx);

/** ski into z on the racing line (or `inset` m inside the rim), at the weather time t */
async function arrive(z, t, inset) {
  await page.evaluate(
    ([z, tt, inset]) => {
      const k = window.__skifree;
      const m = k.world().mountain;
      const xAt = (q) => (inset == null ? m.routeX(q) : m.ridgeRimX(q) - Math.sign(m.ridgeRimX(q) - m.routeX(q)) * inset);
      const go = () => {
        k.teleport(z - 40, 18, xAt(z - 40), Math.atan2(xAt(z - 39) - xAt(z - 40), 1));
        k.setTime(tt - 3);
        k.settleWeather();
        k.autopilot(inset == null ? 'skilled' : null);
        if (k.placeYeti) k.placeYeti(260);
        k.frames(inset == null ? 75 : 40, 1 / 30);
      };
      go();
      if (k.state().session.phase === 'caveCinematic') {
        for (let i = 0; i < 900 && k.state().session.phase === 'caveCinematic'; i++) k.frames(1, 1 / 30);
        go();
      }
      k.autopilot(null);
      k.world().particles?.clear?.();
      k.frames(12, 1 / 30);
    },
    [z, t, inset ?? null],
  );
}

async function shot(name, extra) {
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.screenshot({ path: `${outDir}/${name}.png`, timeout: 1_200_000 });
  const st = await page.evaluate(() => {
    const k = window.__skifree;
    const s = k.state().session;
    const m = k.world().mountain;
    return { z: Math.round(s.z), x: +s.x.toFixed(1), rimFromSkier: +Math.abs(m.ridgeRimX(s.z) - s.x).toFixed(1), front: k.front(s.time) };
  });
  manifest.frames.push({ name, ...st, ...extra });
}

const tClear = await timeFor('clear');
const tStorm = await timeFor('storm');
for (const [i, z] of ZAT.entries()) {
  await arrive(z, tClear);
  await shot(`gameplay_${i}_clear`, { camera: 'gameplay', weather: 'clear' });
}
await arrive(ZAT[0], tStorm);
await shot('gameplay_0_storm', { camera: 'gameplay', weather: 'storm' });
await arrive(ZAT[0], tClear, 6);
await shot('closest_approach_clear', { camera: 'gameplay', weather: 'clear', note: 'skier 6 m inside the rim' });
// terrain view: out over the drop, 220 m beyond the rim and 120 m below it, looking back up at the face
await page.evaluate(() => {
  const k = window.__skifree;
  const s = k.state().session;
  const m = k.world().mountain;
  const rim = m.ridgeRimX(s.z);
  const side = Math.sign(rim - s.x) || 1;
  const ry = m.heightAt(rim, s.z);
  k.freeCam([rim + side * 220, ry - 120, s.z + 160], [s.x, s.y - 10, s.z], 55);
  k.frames(2, 1 / 30);
});
await shot('terrain_view_clear', { camera: 'free: 220 m out over the drop, 120 m below the rim, looking back at the face and the skier' });
await page.evaluate(() => window.__skifree.freeCam(null));
writeFileSync(`${outDir}/manifest.json`, JSON.stringify(manifest, null, 1));
await browser.close();
if (manifest.errors.length) {
  console.error(manifest.errors.join('\n'));
  process.exitCode = 1;
}

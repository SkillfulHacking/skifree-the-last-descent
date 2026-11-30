#!/usr/bin/env node
// Round 9: smoke-test a served preview the way a player meets it: no ?debug, keyboard only.
//   node tools/preview/smoke.mjs http://127.0.0.1:4173 out/dir
// Loads the page, records the menu text and the build badge, presses Enter to play, then holds
// steering keys in a simple pattern for ~40 s of real time, screenshotting as it goes. Fails on any
// page error or console error.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [base = 'http://127.0.0.1:4173', out = 'smoke-out'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.PW_CHROME ?? '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
p.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
p.on('console', (m) => (m.type() === 'error' || /failed to load/.test(m.text())) && errors.push(`console ${m.type()}: ${m.text()}`));
await p.goto(base + '/');
await p.waitForSelector('.menu-root:not(.hidden)', { timeout: 600_000 });
await p.waitForTimeout(1500);
const menu = await p.evaluate(() => document.querySelector('.menu-root')?.innerText ?? '');
const badge = await p.evaluate(() => document.querySelector('.build-badge')?.textContent ?? null);
await p.screenshot({ path: join(out, '01_menu.png'), timeout: 300_000 });
await p.keyboard.press('Enter');
const shots = [];
const t0 = Date.now();
let i = 2;
const keys = ['ArrowLeft', 'ArrowRight'];
while (Date.now() - t0 < Number(process.env.SMOKE_MS ?? 40_000)) {
  const k = keys[i % 2];
  await p.keyboard.down(k);
  await p.waitForTimeout(350);
  await p.keyboard.up(k);
  await p.waitForTimeout(1600);
  if (i % 3 === 0) {
    const f = `${String(i).padStart(2, '0')}_play.png`;
    await p.screenshot({ path: join(out, f), timeout: 300_000 });
    shots.push(f);
  }
  i++;
}
const hud = await p.evaluate(() => ({ center: document.querySelector('.hud-center')?.textContent ?? '', title: document.title, canvas: !!document.querySelector('canvas') }));
await b.close();
const report = { base, badge, menu: menu.split('\n').filter(Boolean).slice(0, 30), hud, shots, errors };
writeFileSync(join(out, 'smoke.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ badge, menuHead: report.menu.slice(0, 14), errors }, null, 1));
process.exit(errors.length ? 1 : 0);

// Whiteout Ridge evidence capture (Pass 5 full production, brief §10–11): real browser renders of the
// production build (SwiftShader — software rendering; no GPU timing) through the ?debug harness.
//
//   npm run build && npx vite preview --port 4471 &
//   node tools/whiteout_evidence.mjs <outDir> [WxH=1920x1080] [seed=WO-R1] [shots=all|weather,vista,cave,chase,hard,victory] [length=sprint]
//
// Weather phases are reached by setting the run's physics clock (debug setTime): the fronts, the
// storm wall, the cloud deck, the fog and the wind all follow that clock, exactly as in play.
// manifest.json records the build SHA, viewport, course, every shot's time/phase/camera and page errors.
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { servedBuild } from './lib/build_info.mjs';

const [outDir = 'docs/reviews/biomes/whiteout/round-1', size = '1920x1080', seed = 'WO-R1', only = 'all', length = 'sprint'] = process.argv.slice(2);
const base = process.env.BASE ?? 'http://127.0.0.1:4471';
const [W, H] = size.split('x').map(Number);
const want = (k) => only === 'all' || only.split(',').includes(k);
mkdirSync(outDir, { recursive: true });
const build = await servedBuild(base);
const sha = build.sha;
const manifest = { biome: 'whiteout', seed, length, viewport: size, sha, build, settingsOverride: process.env.SETTINGS ? JSON.parse(process.env.SETTINGS) : null, renderer: 'SwiftShader (software)', date: new Date().toISOString(), shots: [], errors: [] };
const t0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)}s]`, ...a);

const browser = await chromium.launch({ executablePath: process.env.PW_CHROME ?? '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on('pageerror', (e) => manifest.errors.push(String(e).slice(0, 400)));
page.on('console', (m) => m.type() === 'error' && manifest.errors.push(m.text().slice(0, 400)));
// (round 4, W-084/W-088 accessibility captures) SETTINGS='{"reduceWeather":true}' etc. overrides the
// capture's settings; recorded in the manifest
const extra = process.env.SETTINGS ? JSON.parse(process.env.SETTINGS) : {};
const settings = (difficulty) => ({ quality: 'high', biome: 'whiteout', course: 'custom', courseLength: length, difficulty, rearView: true, showTutorial: false, seenPoleHint: true, ...extra });
await page.addInitScript((s) => {
  if (!sessionStorage.getItem('evidence')) {
    sessionStorage.setItem('evidence', '1');
    localStorage.setItem('skifree-tld.settings.v1', JSON.stringify(s));
  }
}, settings('normal'));
await page.goto(`${base}/?debug`);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 900_000, polling: 1000 });
// (round 6, W-106) the settings the page actually runs with (preset, accessibility), as stored
manifest.settings = await page.evaluate(() => JSON.parse(localStorage.getItem('skifree-tld.settings.v1') ?? 'null'));
manifest.preset = manifest.settings?.quality ?? null;

const ev = (fn, arg) => page.evaluate(fn, arg);
/** evaluate `(w, m, k) => …` source with the world, mountain and debug API */
// world queries: real functions passed to Playwright (round 6: no code built from strings)
const P = (fn, arg) => page.evaluate(fn, arg);
const settle = (ms) => page.waitForTimeout(ms);
/**
 * (Round 5, W-097) what a frame must show, checked from the game's own state before the image is kept:
 *   yeti: 'main' — the Yeti drawn inside the main view and at least `yetiPx` tall (default 12 px)
 *   skier: 'main' — the skier's feet and head inside the main view
 *   letterbox: true — the cinematic bars on screen
 * A failed check stops the capture (LENIENT=1 records it instead, for probing timings). The manifest
 * records every check and its measured value, so a note can be held to it.
 */
const LENIENT = !!process.env.LENIENT;
async function shot(name, note, expect) {
  // (round 7, W-106: 22 of 32 shots declared nothing) every shot names its subject: an entity that must
  // be in frame (skier / yeti / letterbox, measured below) or, for a view with no entity, `scene`
  if (!expect || !['skier', 'yeti', 'letterbox', 'scene'].some((k) => k in expect)) throw new Error(`${name}: no subject declared`);
  await ev(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  await settle(400);
  await page.screenshot({ path: `${outDir}/${name}.png`, timeout: 1_200_000 });
  const st = await ev(() => ({ cam: window.__skifree.cameraPose(), s: window.__skifree.state().session }));
  const f = st.s ? await ev((t) => window.__skifree.front(t), st.s.time ?? 0) : null;
  // (round 4, W-084) where the Yeti is in this frame, measured, not assumed: his distance, whether he is
  // drawn, and his on-screen box (projected feet and head) — so a note can be checked against the image
  const yeti = st.s
    ? await ev(([H]) => {
        const k = window.__skifree;
        const s = k.state().session;
        const r = s.yetiRoot;
        const a = k.projectToScreen({ x: r[0], y: r[1], z: r[2] });
        const b = k.projectToScreen({ x: r[0], y: r[1] + 2.6, z: r[2] });
        const inFrame = s.yetiVisible && a.z < 1 && b.z < 1 && Math.abs(a.x) < 1 && Math.abs(b.y) < 1 && Math.abs(a.y) < 1.2;
        return { distance: +s.yetiDistance.toFixed(1), phase: s.yetiPhase, drawn: s.yetiVisible, inMainView: inFrame, heightPx: inFrame ? Math.round(((b.y - a.y) / 2) * H) : 0 };
      }, [Number(size.split('x')[1])])
    : null;
  const course = await ev(() => window.__skifree.state().course?.id ?? null);
  // the Yeti's distance from the camera (the AI's chase distance is stale outside a chase)
  if (yeti && st.cam) {
    const r = st.s.yetiRoot;
    yeti.fromCamera = +Math.hypot(r[0] - st.cam.pos[0], r[1] - st.cam.pos[1], r[2] - st.cam.pos[2]).toFixed(1);
    if (!/chase|cave/i.test(st.s.phase ?? '')) delete yeti.distance;
  }
  const skier = st.s
    ? await ev(() => {
        const k = window.__skifree;
        const s = k.state().session;
        // the skier's chest or head (a framing may crop the feet under the letterbox, or frame him over
        // the shoulder)
        const inV = (p) => p.z < 1 && Math.abs(p.x) < 0.98 && Math.abs(p.y) < 0.85;
        const chest = k.projectToScreen({ x: s.x, y: s.y + 1.25, z: s.z });
        const head = k.projectToScreen({ x: s.x, y: s.y + 1.7, z: s.z });
        return { inMainView: inV(chest) || inV(head) };
      })
    : null;
  const bars = await ev(() => {
    const t = document.querySelector('.letterbox.top');
    if (!t) return 0;
    const r = t.getBoundingClientRect();
    const cs = getComputedStyle(t);
    return cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.5 ? 0 : Math.round(r.height);
  });
  const checks = {};
  if (expect.yeti === 'main') checks.yeti = !!(yeti && yeti.inMainView && yeti.heightPx >= (expect.yetiPx ?? 12));
  if (expect.skier === 'main') checks.skier = !!skier?.inMainView;
  if (expect.letterbox) checks.letterbox = bars > 0;
  const failed = Object.entries(checks).filter(([, v]) => !v).map(([k]) => k);
  // (round 6, W-106 / review E5-6: notes were template text) `intent` is what the shot was set up to
  // show; `observed` is written only from what was measured in this frame
  const seen = [];
  if (yeti) seen.push(yeti.inMainView ? `Yeti in frame, ${yeti.heightPx} px tall, ${yeti.fromCamera ?? '?'} m from the camera` : yeti.drawn ? 'Yeti drawn but outside the frame' : 'Yeti not drawn');
  if (skier) seen.push(skier.inMainView ? 'skier in frame' : 'skier not in frame');
  seen.push(bars > 0 ? `letterbox ${bars} px` : 'no letterbox');
  if (f) seen.push(`weather ${f.phase} (${f.s.toFixed(2)})`);
  manifest.shots.push({ name, intent: note, observed: seen.join('; '), expect, checks, failed, course, yeti, skier, letterboxPx: bars, camera: st.cam, phase: st.s?.phase ?? 'menu', z: st.s?.z ?? null, time: st.s?.time ?? null, front: f, cinematicTime: st.s?.cinematicTime ?? null });
  writeFileSync(`${outDir}/manifest.json`, JSON.stringify(manifest, null, 2));
  log('shot', name, f ? `${f.phase} s=${f.s.toFixed(2)}` : '', failed.length ? `FAILED ${failed.join(',')}` : '');
  if (failed.length && !LENIENT) throw new Error(`${name}: the frame does not show ${failed.join(', ')} (${note})`);
}
/**
 * step deterministic frames until a condition on the session state holds (round 6: a declarative condition,
 * not code built from a string). cond: { phase: [..] } | { atLeast: [field, v] } | { above: [field, v] }
 * | { between: [field, lo, hi] } | { truthy: field } | { never: true }
 */
async function framesUntil(cond, max, dt = 1 / 30) {
  return ev(([c, n, d]) => {
    const f = (s) =>
      c.phase ? c.phase.includes(s.phase)
      : c.atLeast ? s[c.atLeast[0]] >= c.atLeast[1]
      : c.above ? s[c.above[0]] > c.above[1]
      : c.between ? s[c.between[0]] > c.between[1] && s[c.between[0]] < c.between[2]
      : c.truthy ? !!s[c.truthy]
      : false;
    for (let i = 0; i < n; i++) {
      const s = window.__skifree.state().session;
      if (s && f(s)) return { ok: true, i };
      window.__skifree.frames(1, d);
    }
    return { ok: false, i: n };
  }, [cond, max, dt]);
}
/** the first time ≥ from (s) where the front is in `phase` with `left` (s) to go, or `into` s into it */
async function findPhase(phase, from, into = null, left = null) {
  return ev(([ph, t0, inn, lft]) => {
    for (let t = t0; t < t0 + 1200; t += 0.25) {
      const f = window.__skifree.front(t);
      if (!f || f.phase !== ph) continue;
      if (lft !== null && Math.abs(f.left - lft) > 0.2) continue;
      if (inn !== null) {
        const g = window.__skifree.front(t - inn);
        if (!g || g.phase !== ph) continue;
        const h = window.__skifree.front(t - inn - 0.25);
        if (h && h.phase === ph) continue;
      }
      return t;
    }
    return null;
  }, [phase, from, into, left]);
}

async function startRun(difficulty) {
  await ev(() => { window.__skifree.hold(false); window.__skifree.freeCam(null); window.__skifree.toMenu(); });
  await settle(1500);
  manifest.courseId = await ev(([l, d, sd]) => window.__skifree.setCourse('custom', l, { difficulty: d, biome: 'whiteout', custom: sd }), [length, difficulty, seed]);
  await ev(() => window.__skifree.startRun(true));
  await settle(2500);
  await ev(() => window.__skifree.hold(true));
  // seed verification (W-032): the course the world actually built must be the requested one
  const built = await ev(() => ({ world: window.__skifree.world().id, course: window.__skifree.currentCourse() }));
  const ok = built.world === manifest.courseId && built.course.mode === 'custom' && built.course.difficulty === difficulty && built.course.biome === 'whiteout' && /@WHITE/.test(built.world);
  (manifest.runs ??= []).push({ difficulty, requestedSeed: seed, courseId: manifest.courseId, builtWorldId: built.world, seed: built.course.seed, verified: ok });
  if (!ok) throw new Error(`course verification failed: requested ${seed}/${difficulty} → ${JSON.stringify(built)}`);
  log('course verified', built.world, difficulty);
}
const G = await (async () => {
  await startRun('normal');
  const g = await P((a) => { const k = window.__skifree; const w = k.world(); const m = w.mountain; return ((w, m, k, a) => ({ L: m.finishZ, cave: m.profile.encounters(0, m.finishZ)[0] ?? null, rimSide: m.biome.terrain.ridge.dropSide }))(w, m, k, a); });
  log('course', JSON.stringify(g));
  manifest.course = g;
  return g;
})();

/** put the skier at z skiing (autopilot), clock at t, and run a few frames so the weather settles */
async function skiAt(z, t, speed = 16) {
  await ev(([zz, sp]) => { window.__skifree.hold(true); window.__skifree.freeCam(null); window.__skifree.teleport(zz, sp); window.__skifree.autopilot('skilled'); window.__skifree.placeYeti(260); }, [z, speed]);
  await ev((tt) => window.__skifree.setTime(tt), t);
  await framesUntil({ never: true }, 45);
  await ev(() => window.__skifree.placeYeti(260));
}

// ---- weather phases from the normal third-person camera (HUD on)
if (want('weather')) {
  await ev(() => window.__skifree.hud(true));
  // past the encounter (teleporting over its trigger would start the cave cinematic): the chase is
  // on, the Yeti held 260 m back so the weather shots are not chase shots
  await ev(() => window.__skifree.toChase());
  await framesUntil({ phase: ['chase'] }, 300);
  await framesUntil({ never: true }, 240); // the RUN. banner clears
  const z = Math.min((G.cave?.triggerZ ?? 0) + 120, G.L * 0.4);
  await skiAt(z, 8);
  await shot('01_clear_window', 'Third-person, clear window (start): broken cloud deck, cloud shadows on the snow, the ridge in sun', { skier: 'main' });
  const tb = await findPhase('build', 20);
  if (tb !== null) {
    await skiAt(z + 200, tb - 24);
    await shot('02_wall_far', `Third-person, ${24} s before a front: the storm wall on the windward horizon`, { skier: 'main' });
    await skiAt(z + 260, tb - 9);
    await shot('03_wall_near', '9 s before the front: the wall crossing the ridges, the deck thickening and lowering, spindrift rising', { skier: 'main' });
    await skiAt(z + 320, tb + 5);
    await shot('04_build', 'Building (5 s in): the wall over the course, wind and blowing snow up, light flattening', { skier: 'main' });
  }
  const ts = await findPhase('storm', 20, 14);
  if (ts !== null) {
    await skiAt(z + 400, ts);
    await shot('05_storm', 'Storm (14 s in): visibility ~80 m, driving snow streaks, trail-marker lamps and rim wands the way through', { skier: 'main' });
  }
  const te = await findPhase('ease', 20, 5);
  if (te !== null) {
    await skiAt(z + 480, te);
    await shot('06_easing', 'Easing (5 s in): the trailing edge tearing open', { skier: 'main' });
    await skiAt(z + 520, te + 9);
    await shot('07_clearing', 'Clearing (~2 s after the storm): sun back through the gaps, cloud shadows breaking up over the ridge', { skier: 'main' });
  }
}

// ---- vistas (free camera; clear window)
if (want('vista')) {
  await ev(() => window.__skifree.hud(false));
  await ev(() => window.__skifree.toChase());
  await framesUntil({ phase: ['chase'] }, 300);
  const zr = Math.round(G.L * 0.55);
  await skiAt(zr, 6, 0);
  await ev(() => window.__skifree.autopilot(null));
  // the corniced rim: from just inside it, along the edge, the flank falling away
  // (from the inside the raised lip hides the drop: the cornice is framed from just off the edge,
  // looking back along the rim — the overhang, its break-offs, the wands behind it on the piste side)
  await P((a) => { const k = window.__skifree; const w = k.world(); const m = w.mountain; return ((w, m, k, a) => { const z = a; const s = m.biome.terrain.ridge.dropSide; const rx = m.ridgeRimX(z); const cz = z - 45; const rxc = m.ridgeRimX(cz); const cx = rxc + s * 12; const ry = m.heightAt(rx, z); k.freeCam([cx, Math.max(m.heightAt(cx, cz), m.heightAt(rxc, cz)) + 3, cz], [rx, ry + 0.5, z + 20], 58); })(w, m, k, a); }, zr);
  await settle(2500);
  await shot('08_cornice_edge', 'The corniced rim (drop side), from just off the edge: the lip curling over the flank, rim wands set back from it', { scene: 'rim' });
  await P((a) => { const k = window.__skifree; const w = k.world(); const m = w.mountain; return ((w, m, k, a) => { const z = a + 60; const s = m.biome.terrain.ridge.dropSide; const rx = m.ridgeRimX(z); const cx = rx + s * 8, cz = z; k.freeCam([cx, Math.max(m.heightAt(cx, cz), m.heightAt(rx, cz)) + 6, cz], [rx + s * 900, m.heightAt(rx, z) - 420, z + 380], 60); })(w, m, k, a); }, zr);
  await settle(2500);
  await shot('09_valley_view', 'Over the edge: the flank falling ~500 m into the valley, far ranges across it', { scene: 'valley' });
  await P((a) => { const k = window.__skifree; const w = k.world(); const m = w.mountain; return ((w, m, k, a) => { const z = a + 120; const s = m.biome.terrain.ridge.dropSide; const cx = m.routeX(z) + s * 12, cz = z - 30; const tx = m.profile.centerX(z) - s * (m.profile.halfWidth(z) + 140); k.freeCam([cx, m.heightAt(cx, cz) + 2.6, cz], [tx, m.heightAt(tx, z + 40) + 20, z + 40], 58); })(w, m, k, a); }, zr);
  await settle(2500);
  await shot('10_crest', 'Across the piste to the crest side: the rocky crest and its tors, sky behind it', { scene: 'crest' });
  await P((a) => { const k = window.__skifree; const w = k.world(); const m = w.mountain; return ((w, m, k, a) => { const z = a; const cz = z - 160; const cx = m.routeX(cz); k.freeCam([cx, m.heightAt(cx, cz) + 45, cz], [m.routeX(z + 250), m.heightAt(m.routeX(z + 250), z + 250) - 20, z + 250], 62); })(w, m, k, a); }, zr);
  await settle(2500);
  await shot('11_ridge_overview', 'The ridge from above the piste: the course along the top, the drop on one side, the crest on the other', { scene: 'ridge overview' });
}

// ---- (round 2) the gameplay camera itself on the ridge: the real follow camera and HUD, the run
// held only between shots — what a player sees where the course runs along the rim, clear and in a
// storm, and a marked drift row coming up in a storm
if (want('play')) {
  await ev(() => { window.__skifree.hud(true); window.__skifree.freeCam(null); window.__skifree.toChase(); });
  await framesUntil({ phase: ['chase'] }, 300);
  // where the racing line runs closest to the rim (the drop in view), in the middle of the course
  const zRim = await P((a) => { const k = window.__skifree; const w = k.world(); const m = w.mountain; return ((w, m, k, a) => { let best = null, bd = 1e9; for (let z = 300; z < m.finishZ - 300; z += 20) { const d = Math.abs(m.routeX(z) - m.ridgeRimX(z)); if (d < bd) { bd = d; best = z; } } return { z: best, d: bd }; })(w, m, k, a); });
  log('rim', JSON.stringify(zRim));
  const clearT = await findPhase('clear', 30, 4);
  await skiAt(zRim.z - 60, clearT ?? 8);
  await framesUntil({ never: true }, 90);
  await shot('27_play_rim_clear', `Gameplay camera, clear window, where the line runs ${zRim.d.toFixed(0)} m from the rim`, { skier: 'main' });
  const stormT = await findPhase('storm', 40, 8);
  await skiAt(zRim.z - 60, stormT ?? 60);
  await ev(() => window.__skifree.settleWeather());
  await framesUntil({ never: true }, 90);
  await shot('28_play_rim_storm', 'Gameplay camera, full storm, same stretch of rim', { skier: 'main' });
  // a drift row whose gap is off the line, approached in a storm (its gap markers)
  const row = await P((a) => { const k = window.__skifree; const w = k.world(); const m = w.mountain; return ((w, m, k, a) => { const H = w.environment.hazards; H.ensure(300, m.finishZ - 200); for (const h of H.peek(300, m.finishZ - 200)) { const p = h.params; if (h.kind === 'wind-drift' && p.lead && Math.abs(p.gapX - m.routeX(p.rowZ)) > 10) return { z: p.rowZ, gap: p.gapX, line: m.routeX(p.rowZ) }; } return null; })(w, m, k, a); });
  log('row', JSON.stringify(row));
  if (row) {
    await skiAt(row.z - 95, stormT ?? 60);
    await ev(() => window.__skifree.settleWeather());
    await framesUntil({ never: true }, 30);
    await shot('29_play_drift_row_storm', `Gameplay camera, storm: a drift row ~${(row.z).toFixed(0)} m, its gap ${(row.gap - row.line).toFixed(0)} m off the line, marked by the orange poles`, { skier: 'main' });
  }
}

// ---- the cave encounter (squall, emergence, roar burst, leap)
if (want('cave') && G.cave) {
  // a fresh run: an earlier section may already have started the chase (the encounter is then over)
  await startRun('normal');
  await ev(() => { window.__skifree.freeCam(null); window.__skifree.hud(false); window.__skifree.autopilot('skilled'); });
  // the run is held (frozen) between shots: put the skier just over the trigger, which starts the encounter
  await ev((tz) => window.__skifree.teleport(tz + 0.5, 16), G.cave.triggerZ);
  const r = await framesUntil({ phase: ['caveCinematic'] }, 900);
  log('cinematic', r.ok);
  for (const [t, name, note, expect] of [
    [3.0, '12_cave_mouth', 'Cave encounter 3 s: the rimed mouth, snow curtain off the brow', { scene: 'cave mouth' }],
    [8.6, '13_cave_emerge', 'Emergence (8.6 s): the squall rolling in, spindrift across the mouth', { scene: 'cave mouth' }],
    [11.3, '14_cave_roar', 'The roar (11.3 s): snow blasted off the brow', { scene: 'cave brow' }],
    // the set-up shot (CAVE_GATHER_AT 14.2 → CAVE_TURN_AT 14.7): the Yeti on the ledge past the skier's shoulder
    [14.45, '15_cave_setup', "Set-up (14.45 s): the Yeti on the ledge past the skier's shoulder", { yeti: 'main', skier: 'main' }],
    // the turn to the chase camera (14.7 → 15.8). The leap itself plays after control returns, as the chase's
    // first second (caveHandoff.ts), so it is in the hand-off strips (tools/handoff_strip.mjs), not here.
    [15.2, '15b_cave_turn', 'The turn to the chase camera (15.2 s); the leap follows once control returns', { skier: 'main' }],
  ]) {
    await framesUntil({ atLeast: ['cinematicTime', t] }, 900);
    await settle(1200);
    await shot(name, note, expect);
    if (process.env.DIAG && name === '15b_cave_turn') {
      log('weather', JSON.stringify(await P((a) => { const k = window.__skifree; const w = k.world(); const m = w.mountain; return ((w, m, k, a) => ({ weather: w.weather, density: w.env.fog.density, override: w.weatherOverride }))(w, m, k, a); })));
      await ev(() => window.__skifree.setVisible('whiteout-blowing-snow', false));
      await shot('15b_no_blowing_snow', 'diagnostic', { scene: 'diagnostic' });
      await ev(() => window.__skifree.setVisible('storm-dome', false));
      await shot('15c_no_snow_no_dome', 'diagnostic', { scene: 'diagnostic' });
    }
  }
}

// ---- the chase in a storm: third-person with the rear view, and the Yeti's silhouette
if (want('chase')) {
  await ev(() => { window.__skifree.freeCam(null); window.__skifree.hud(true); window.__skifree.autopilot('skilled'); window.__skifree.toChase(); });
  const ts = await findPhase('storm', 40, 10);
  if (ts !== null) await ev((tt) => window.__skifree.setTime(tt), ts);
  // (round 1 captured these mid-blend: the cave's weather hand-back still showing a clear sky) — end it
  await ev(() => window.__skifree.settleWeather());
  // (round 4, W-084) round 3 logged `gap false` and shot anyway (the Yeti at 117 m with no inset under a
  // note saying 18–34 m): the gap is now set (debug placeYeti) and checked, and the harness stops if it
  // is not what the note says
  let r = await framesUntil({ between: ['yetiDistance', 18, 34] }, 300);
  if (!r.ok) {
    await ev(() => window.__skifree.placeYeti(26));
    r = await framesUntil({ between: ['yetiDistance', 18, 34] }, 30);
  }
  log('gap', r.ok);
  if (!r.ok) throw new Error('chase gap could not be set to 18–34 m: refusing to shoot 16/17 under that note');
  await shot('16_storm_chase', 'Chase in a storm (third-person): the Yeti 18–34 m behind, rear view, distance bar, captions', { skier: 'main' });
  await ev(() => window.__skifree.hud(false));
  await ev(() => {
    const k = window.__skifree;
    const s = k.state().session;
    const yp = s.yetiPos;
    k.freeCam([s.x + 1.2, s.y + 2.2, s.z - 3], [yp[0], yp[1] + 1.6, yp[2]], 50);
  });
  await settle(2000);
  await shot('17_yeti_silhouette', 'Looking back from the skier in the storm: the Yeti silhouette in the snow', { yeti: 'main' });
}

// ---- Hard: a snowball landing marker in fog
if (want('hard')) {
  await startRun('hard');
  await ev(() => { window.__skifree.hud(true); window.__skifree.autopilot('skilled'); window.__skifree.toChase(); });
  const ts = await findPhase('storm', 40, 8);
  if (ts !== null) await ev((tt) => window.__skifree.setTime(tt), ts);
  const r = await framesUntil({ truthy: 'snowballMarker' }, 3000);
  log('throw', r.ok);
  await framesUntil({ never: true }, 8);
  await shot('18_hard_snowball_fog', `Hard, in a storm: a snowball's landing ring drawn over the fog (${r.ok ? 'marker up' : 'no throw seen'})`, { skier: 'main' });
}

// ---- the rescue station and the victory (each beat frame-accurate on the cinematic clock)
if (want('victory')) {
  await startRun('normal');
  // (round 5, W-097) the HUD stays on: the cinematic's letterbox and captions are part of what is judged
  await ev(() => { window.__skifree.hud(true); window.__skifree.autopilot('skilled'); });
  await ev((L) => window.__skifree.teleport(L - 260, 16), G.L);
  // the arrival in a storm
  const ts = await findPhase('storm', 30, 6);
  if (ts !== null) await ev((tt) => window.__skifree.setTime(tt), ts);
  await framesUntil({ above: ['z', G.L - 120] }, 900);
  await shot('19_station_approach', 'Approaching the rescue station through the storm (gameplay camera)', { skier: 'main' });
  const r = await framesUntil({ phase: ['victory', 'finish'] }, 1200);
  log('finish', r.ok);
  // (round 2) one frame per beat at the beat's mid-point, plus the beat changes that matter; the
  // notes say what each frame was framed to show — check every one against the image
  const beats = [
    [1.8, '20_v_arrive', 'Victory 1.8 s (beat 1, into the light): behind the skier toward the hut through the storm; letterbox on', { skier: 'main', letterbox: true }],
    [5.2, '21_v_welcome', 'Victory 5.2 s (beat 2, welcome): in front of the porch looking at the door as it opens, skier arriving', { skier: 'main' }],
    [8.2, '22_v_lantern', 'Victory 8.2 s (beat 3, the lantern raised in the doorway: halo + light)', { skier: 'main' }],
    [10.2, '23_v_yeti_white', 'Victory 10.2 s (beat 4): past the skier and lantern, the Yeti coming in from the white', { yeti: 'main', skier: 'main' }],
    [11.6, '24_v_yeti_light', 'Victory 11.6 s (beat 5a, the hit): from behind the Yeti toward the station — the lamp on its mast, the shaft reaching him, the pool of light at his feet', { yeti: 'main', yetiPx: 60 }],
    [12.7, '24c_v_yeti_recoil', 'Victory 12.7 s (beat 5b): close on the Yeti in the light, recoiling behind a raised forearm', { yeti: 'main', yetiPx: 120 }],
    [13.4, '24b_v_yeti_leaves', 'Victory 13.4 s (beat 5 end): turning back into the storm', { yeti: 'main' }],
    [16.0, '25_v_break', 'Victory 16.0 s (beat 6): the storm breaking, the camera rising off the station', { letterbox: true, scene: 'station' }],
    [20.5, '26_v_reveal', 'Victory 20.5 s (beat 7): settled reveal — station, ridge behind, title', { scene: 'station reveal' }],
  ];
  const onlyBeats = process.env.BEATS ? process.env.BEATS.split(',') : null;
  // STRIP=1: the whole cinematic, one frame a second (a continuity strip, at the run's viewport)
  if (process.env.STRIP) {
    beats.length = 0;
    for (let t = 0.5; t <= 23.5; t += 1) beats.push([t, `strip_${String(t.toFixed(1)).padStart(4, '0')}`, `Victory ${t.toFixed(1)} s`, { scene: 'continuity strip' }]);
  }
  for (const [t, name, note, expect] of beats) {
    await framesUntil({ atLeast: ['cinematicTime', t] }, 900);
    if (onlyBeats && !onlyBeats.includes(name)) continue;
    await settle(1200);
    await shot(name, note, expect);
  }
}

writeFileSync(`${outDir}/manifest.json`, JSON.stringify(manifest, null, 2));
log('done; page errors:', manifest.errors.length);
await browser.close();

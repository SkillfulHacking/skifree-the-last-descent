// Production-build frame cost (CPU, main thread): drives the built bundle (vite preview) in Chrome
// down an Endless run with the skilled autopilot and times every simulated frame — session, physics,
// Yeti, hazards, World.update (all streaming under the shipped 6 ms budget) — as the browser's V8
// runs it. The ?debug harness only starts the run and steps frames; nothing is re-implemented.
//
//   node tools/prod_frames.mjs <baseUrl> <biome> <out.json> [km=12] [renderEvery=240]
//
// NOT measured: GPU work, draw submission cost, uploads and shader compiles inside renderer.render
// (the machine renders with SwiftShader, a software rasteriser; its timings say nothing about a GPU).
// A frame is rendered every `renderEvery` steps so resources are uploaded and the scene stays live;
// those render calls are timed separately and reported as software-renderer numbers only.
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { servedBuild } from './lib/build_info.mjs';
// (round 4, W-084) the build and the settings a result belongs to are part of the result
const QUALITY = process.env.Q ?? 'high';

const [base = 'http://127.0.0.1:4471', biome = 'fjord', out = `/tmp/prod_frames_${biome}.json`, kmArg = '12', reArg = '240'] = process.argv.slice(2);
const build = await servedBuild(base);
const sha = build.sha;
const KM = Number(kmArg);
const RENDER_EVERY = Number(reArg);
const b = await chromium.launch({ executablePath: process.env.PW_CHROME ?? '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc'] });
const p = await b.newPage({ viewport: { width: 640, height: 360 } });
const errors = [];
p.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
p.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
await p.addInitScript((a) => {
  if (!sessionStorage.getItem('pf')) {
    sessionStorage.setItem('pf', '1');
    // (round 7) SETTINGS (JSON) merges extra settings, e.g. {"rearView":false} for the Low inset comparison
    localStorage.setItem('skifree-tld.settings.v1', JSON.stringify({ quality: a.q, biome: a.biome, course: 'classic', courseLength: 'endless', difficulty: 'relaxed', showTutorial: false, ...a.extra }));
  }
}, { biome, q: QUALITY, extra: process.env.SETTINGS ? JSON.parse(process.env.SETTINGS) : {} });
// (round 7, review D6-1: the cave cinematics were skipped, so their programs were never counted) CINE=1
// plays every cave cinematic through, rendering every 15th of its frames
const CINE = process.env.CINE === '1';
await p.goto(base + '/?debug' + (process.env.LAYOUT ? `&layout=${process.env.LAYOUT}` : ''));
await p.waitForFunction(() => window.__ready === true, null, { timeout: 900_000, polling: 1000 });
await p.evaluate(() => window.__skifree.startRun(true));
await p.waitForTimeout(1500);
const t0 = Date.now();
const res = await p.evaluate(
  async ([KM, RE, CINE]) => {
    const s = window.__skifree;
    s.hud?.(false);
    s.autopilot('skilled');
    const step = [];
    const slow = [];
    const render = [];
    let restarts = 0;
    let cinematics = 0;
    let lastZ = 0;
    let i = 0;
    const z = () => s.state().session.z ?? 0;
    // (round 5, W-096) per km: heap (after a GC where exposed), shader programs, geometries and textures
    // (Endless memory: does anything grow without bound?), and the frame's draw calls and triangles
    const perKm = [];
    let nextKm = 0;
    const sample = () => {
      s.gc?.();
      const pf = s.perf();
      perKm.push({ km: +(z() / 1000).toFixed(1), heapMB: s.heap?.() ? +(s.heap() / 1048576).toFixed(1) : null, programs: pf.programs, geometries: pf.geometries, textures: pf.textures, calls: pf.calls, triangles: pf.triangles });
    };
    const programs0 = s.perf().programs;
    // (round 6, W-105 / review D5-2: the net count hid programs released and re-linked) every program that
    // links after the run began, by id (gross), its name, and whether one with the same cache key had
    // linked before (a re-link)
    const seenIds = new Set();
    const seenKeys = new Set();
    for (const p of s.renderer.info.programs ?? []) {
      seenIds.add(p.id);
      seenKeys.add(p.cacheKey);
    }
    const links = [];
    const watchPrograms = () => {
      for (const p of s.renderer.info.programs ?? []) {
        if (seenIds.has(p.id)) continue;
        seenIds.add(p.id);
        // (round 8) which scene objects use the new program (material type, object and parent names)
        const users = [];
        s.world?.()?.scene?.traverse?.((o) => {
          const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
          for (const mt of mats) {
            const pr = s.renderer.properties?.get?.(mt)?.currentProgram;
            if (pr && pr.id === p.id && users.length < 6) users.push(`${mt.type}${mt.name ? "(" + mt.name + ")" : ""}:${o.name || o.type}[${o.geometry?.type ?? ""} ${o.geometry?.attributes?.position?.count ?? ""}v${o.isInstancedMesh ? " inst" + o.count : ""}${mt.vertexColors ? " vc" : ""}${mt.flatShading ? " flat" : ""}${o.receiveShadow ? " rs" : ""}${o.castShadow ? " cs" : ""}${mt.transparent ? " tr" : ""}]<${o.parent?.name || o.parent?.type || ""}`);
          }
        });
        links.push({ km: +(z() / 1000).toFixed(2), name: p.name || String(p.cacheKey).slice(0, 48).replace(/\s+/g, ' '), relink: seenKeys.has(p.cacheKey), key: String(p.cacheKey).slice(0, 400), users });
        seenKeys.add(p.cacheKey);
      }
    };
    while (true) {
      if (z() >= nextKm * 1000) {
        await new Promise((r) => requestAnimationFrame(() => r()));
        sample();
        watchPrograms();
        nextKm++;
      }
      const st = s.state().session;
      if (st.phase === 'caveCinematic') {
        if (!CINE) s.skipCave();
        else {
          let k = 0;
          while (s.state().session.phase === 'caveCinematic' && k < 60 * 40) {
            s.frames(1, 1 / 60);
            if (++k % 15 === 0) {
              await new Promise((r) => requestAnimationFrame(() => r()));
              watchPrograms();
            }
          }
          cinematics++;
          continue;
        }
      }
      if (st.outcome && st.outcome !== 'none') {
        // caught or crashed out: carry on from where the run ended (the stream is what is measured)
        restarts++;
        const zz = st.z ?? lastZ;
        s.startRun(true);
        s.autopilot('skilled');
        s.teleport(zz, 22);
      }
      const a = performance.now();
      s.frames(1, 1 / 60);
      const ms = performance.now() - a;
      step.push(ms);
      // (round 9, owner priority 6) a slow step is logged with what it was spent on and where the run was
      if (ms > 16 && slow.length < 400) slow.push({ ...(s.frameContext?.() ?? {}), ms: +ms.toFixed(1) });
      lastZ = z();
      if (lastZ >= KM * 1000) break;
      if (++i % RE === 0) {
        const r0 = performance.now();
        await new Promise((r) => requestAnimationFrame(() => r()));
        render.push(performance.now() - r0);
        watchPrograms();
      }
      if (i > KM * 1000 * 6) break; // safety: < ~10 m/s average
    }
    sample();
    watchPrograms();
    return { cinematics, step, render, restarts, z: lastZ, heapMB: s.heap?.() ? s.heap() / 1048576 : null, perf: s.perf(), perKm, programs0, links, slow };
  },
  [KM, RENDER_EVERY, CINE],
);
const st = [...res.step].sort((a, c) => a - c);
const q = (f) => +st[Math.min(st.length - 1, Math.floor(f * st.length))].toFixed(2);
const summary = {
  biome,
  km: +(res.z / 1000).toFixed(2),
  frames: st.length,
  median: q(0.5),
  p95: q(0.95),
  p99: q(0.99),
  max: +st[st.length - 1].toFixed(2),
  over8: st.filter((x) => x > 8).length,
  over16: st.filter((x) => x > 16).length,
  over33: st.filter((x) => x > 33).length,
  restarts: res.restarts,
  cinematicsPlayed: res.cinematics,
  settingsExtra: process.env.SETTINGS ?? null,
  softwareRenderMs: { n: res.render.length, median: res.render.length ? +res.render.sort((a, c) => a - c)[Math.floor(res.render.length / 2)].toFixed(0) : null },
  heapMB: res.heapMB && +res.heapMB.toFixed(1),
  renderer: res.perf,
  // shader programs linked after the run began (compiles during play; the warm-up happens before)
  programsCompiledInPlay: res.perf.programs - res.programs0,
  // (round 6) gross: every link after the run began (named), and how many re-linked a program seen before
  programLinksInPlay: res.links.length,
  programRelinks: res.links.filter((l) => l.relink).length,
  programLinks: res.links,
  slowSteps: res.slow,
  caveSliceMaxMs: res.perf.caveSliceMaxMs,
  caveSlice: res.perf.caveSlice,
  maxCalls: Math.max(...res.perKm.map((k) => k.calls)),
  maxTriangles: Math.max(...res.perKm.map((k) => k.triangles)),
  perKm: res.perKm,
  errors,
  seconds: Math.round((Date.now() - t0) / 1000),
};
const course = await p.evaluate(() => window.__skifree.state().course?.id ?? null).catch(() => null);
writeFileSync(out, JSON.stringify({ sha, build, quality: QUALITY, biome, course, summary, step: res.step.map((x) => +x.toFixed(2)) }));
console.log(JSON.stringify(summary));
await b.close();

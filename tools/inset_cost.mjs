// (round 8, review D7-4 / W-105) the rear-view inset's cost, measured properly: during a chase (the only
// time the inset draws), each rendered frame's main pass and inset pass are timed separately to
// gl.finish() and their draw calls and triangles recorded (renderer.info resets per render()).
// SwiftShader is a CPU rasteriser: the milliseconds are relative (inset vs main pass on the same machine),
// not a GPU prediction. Draw calls and triangles are exact.
//   node tools/inset_cost.mjs <baseUrl> <biome> <quality> <out.json> [frames=150]
import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";

const [base, biome, quality, out, framesArg] = process.argv.slice(2);
const FRAMES = Number(framesArg ?? 150);
const b = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: [
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
  ],
});
const [VW, VH] = (process.env.VIEW ?? '1280x720').split('x').map(Number);
const p = await b.newPage({ viewport: { width: VW, height: VH } });
await p.addInitScript(
  ([biome, quality]) => {
    localStorage.setItem(
      "skifree-tld.settings.v1",
      JSON.stringify({
        quality,
        biome,
        course: "classic",
        courseLength: "standard",
        difficulty: "normal",
        showTutorial: false,
        rearView: true,
      }),
    );
  },
  [biome, quality],
);
await p.goto(base + "/?debug");
await p.waitForFunction(() => window.__ready === true, null, {
  timeout: 900_000,
  polling: 1000,
});
const info = await p.evaluate(() =>
  fetch("/build-info.json")
    .then((r) => r.json())
    .catch(() => null),
);
await p.evaluate(() => window.__skifree.startRun(true));
const res = await p.evaluate(async (FRAMES) => {
  const s = window.__skifree;
  s.autopilot("skilled");
  const raf = () => new Promise((r) => requestAnimationFrame(() => r()));
  // to the chase: ski on, skipping the cave cinematic
  for (let k = 0; k < 60 * 400 && s.state().session.phase !== "chase"; k++) {
    if (s.state().session.phase === "caveCinematic") s.skipCave();
    s.frames(1, 1 / 60);
  }
  const phase0 = s.state().session.phase;
  s.frames(60 * 4, 1 / 60); // past the leap
  s.timePasses(true);
  const rows = [];
  for (let k = 0; k < FRAMES; k++) {
    const st = s.state().session;
    if (st.outcome && st.outcome !== "none") break;
    s.frames(3, 1 / 60);
    await raf();
    const pf = s.perf();
    rows.push({
      z: Math.round(st.z ?? 0),
      phase: st.phase,
      main: pf.passes.main,
      inset: pf.passes.inset,
      // (round 9) what the inset camera sees, by scene group, every 25th sample
      breakdown: k % 25 === 0 ? (s.insetBreakdown?.() ?? null) : undefined,
    });
  }
  s.timePasses(false);
  return { phase0, rows };
}, FRAMES);
await b.close();
const withInset = res.rows.filter((r) => r.inset);
const med = (a) =>
  a.length
    ? +[...a].sort((x, y) => x - y)[Math.floor(a.length / 2)].toFixed(2)
    : null;
const summary = {
  biome,
  quality,
  build: info,
  reachedChase: res.phase0 === "chase",
  frames: res.rows.length,
  framesWithInset: withInset.length,
  main: {
    msMedian: med(res.rows.map((r) => r.main.ms)),
    callsMedian: med(res.rows.map((r) => r.main.calls)),
    trianglesMedian: med(res.rows.map((r) => r.main.triangles)),
  },
  inset: withInset.length
    ? {
        msMedian: med(withInset.map((r) => r.inset.ms)),
        callsMedian: med(withInset.map((r) => r.inset.calls)),
        trianglesMedian: med(withInset.map((r) => r.inset.triangles)),
      }
    : null,
};
if (summary.inset)
  summary.insetShareOfFrameMs = +(
    summary.inset.msMedian /
    (summary.inset.msMedian + summary.main.msMedian)
  ).toFixed(3);
writeFileSync(out, JSON.stringify({ summary, rows: res.rows }, null, 1));
console.log(JSON.stringify(summary, null, 1));

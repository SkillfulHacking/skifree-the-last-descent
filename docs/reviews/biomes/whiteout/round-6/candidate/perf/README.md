# Round 6 performance (W-105; W-086 targets)

## Build and method
- **Build:** `e0066df` (srcHash `88c0fb19fb3a40dc`), recorded in every JSON.
  - The frozen candidate `adc28b1` differs from it only in `src/game/playtestLog.ts`: the allow-list of settings, which runs only with `?playtest`.
  - Tools changed too: `tools/lib/build_info.mjs`.
  - Neither change touches a rendered or simulated path.
- **Tool:** `tools/prod_frames.mjs` against the production build (`npm run build`, `vite preview`).
  - Course: Classic, Endless, Relaxed, with the skilled autopilot.
  - **6 km per run.** Round 5 used 12 km, so frame counts over a threshold are about half as many frames. Compare those counts per frame, not raw.
- **Order:** the six runs ran one after another after the browser suites finished. Nothing else was running on the 2-CPU machine.
- **What is measured:**
  - **CPU step time:** the per-frame session, physics, streaming and scene update, timed in the browser.
  - **Software render time:** SwiftShader, which is CPU emulation of a GPU. It only ranks scene cost between builds. **GPU time was not measured.**
- **Endless memory:** `tools/endless_memory.mjs`, Whiteout, 60 km (`whiteout_endless_memory.json`).

## Results (6 km)

| | Whiteout high | Alpine high | Fjord high | Whiteout low | Alpine low | Fjord low |
|---|---|---|---|---|---|---|
| CPU step median / p95 / p99 (ms) | 0.9 / 8.1 / 9.4 | 0.5 / 7.4 / 8.1 | 5.0 / 10.2 / 12.1 | 0.6 / 7.4 / 8.4 | 0.3 / 6.8 / 7.5 | 0.5 / 8.7 / 11.4 |
| CPU frames > 16 ms | 12 | 2 | 14 | 2 | 1 | 16 |
| CPU frames > 33 ms | 0 | 0 | 0 | 0 | 0 | 0 |
| CPU max (ms) | 29.6 | 22.0 | 29.2 | 24.6 | 21.4 | 32.4 |
| Software render median (ms) | 6,000 | 4,882 | 7,006 | 1,613 | n/a | n/a |
| Max draw calls | 707 | 510 | 654 | 568 | | |
| Max triangles | 5.14 M | 2.47 M | 2.10 M | 1.27 M | | |
| **Gross program links in play** | **7** | 3 | 2 | **7** | 3 | 2 |
| Re-links | 0 | 0 | 0 | 0 | 0 | 0 |
| Largest cave time slice (ms) | 17.2 | 11.4 | 16.6 | 11.6 | 11.2 | 15.4 |
| Heap at 6 km (MB) | 123 | 109 | 122 | 59 | 46 | 88 |

**Whiteout's seven gross links in play** (km, three.js program cache key):
- 0.22 physical/STANDARD
- 0.29 points
- 0.29 basic
- 0.59 points
- 0.67 custom ShaderMaterial (12,13…)
- 0.99 physical/STANDARD
- 1.42 depth

Round 6 added warm-up probes for the rocks, spires, rim-lamp points and the wand, plus a blizzard-curtain pool. The link counts, before and after:
- **Before the probes:** an earlier run of the same tool, whose output was not kept in the repository, showed 10 links and 1 re-link.
- **After the probes:** `../../perf/whiteout_high_6km_446c7ab.json` shows 7 and 0.
- (Corrected after review D: an earlier draft cited that file as the "before" figure.)

**Against the targets (round-5 review D):**

| Target | Result |
|---|---|
| ≤ 2 links after the start | **Not met in Whiteout (7) or Alpine (3).** Fjord meets it (2) |
| No Endless frame > 16 ms outside cinematics | **Not met:** Whiteout high has 12 in 6 km |
| Absolute cave-slice test | Largest slices 11–17 ms, against 24.7–31 ms in round 5. Each step of the cave build is budgeted 4 ms, and the cull, normals, orientation, merge and key points are now separate slices. There is no absolute test in CI: node timings were too noisy on the shared box (`tests/sim/caveSlices.measure.test.ts` measures them) |
| Low inset second pass | **Not measured** |

**Endless memory (Whiteout, 60 km):**
- heap 73 → 96 MB;
- geometries 519–610, flat around 560;
- textures 28–33;
- terrain chunks 264–272;
- no growth trend.

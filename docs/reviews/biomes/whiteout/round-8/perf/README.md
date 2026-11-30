# Round 8 — performance evidence (W-105)

**Environment.** Headless Chrome, SwiftShader (CPU rasteriser), on a 2-CPU box.
- No simulation or test jobs were running during these passes.
- The load average of about 2.4 (`load_uncontended.log`) is the browser and the preview server themselves.
- Frame times are the game's own CPU frame cost under SwiftShader. They are **not** a GPU measurement, and the
  absolute values do not transfer to real hardware. Use them for comparison between builds and options.
- Every JSON records the served build (`build-info.json`: git head and source hash).

## Mid-run shader program links (target: ≤ 2 after start, gross, named)

| build | run | links in play | re-links | where |
|---|---|---|---|---|
| 70a32a2 | Whiteout High, 12 km, 2 cinematics | 3 | 0 | 0.22 km MeshStandard (alt-line markers, instanced + instance colour); 0.29 km MeshBasic (storm dome, made at the first storm); 1.42 km shadow depth (the markers' instanced depth variant) |
| 792e6f3 | Whiteout High, 1.6 km | **0** | 0 | — |
| 792e6f3 | Alpine High, 1.6 km | **0** | 0 | — |
| 792e6f3 | Fjord High, 1.6 km | **0** | 0 | — |
| 792e6f3 | Whiteout High, 12 km, 2 cinematics | **0** | 0 | — (`whiteout_high_12km_cine_68d2ee4.json`) |

The 792e6f3 rows were served from a build made just before that commit. Its `build-info.json` therefore shows git
head 70a32a2 with source hash `ca3965b52b0f4747`, which is the source tree committed as 792e6f3 (the commit
changed no `src/` file after the build). The 12 km file name carries an intermediate hash of the same tree.

Fixes (792e6f3):
- The storm dome is made at load where the weather has fronts, shown for the warm-up compile only, and hidden on
  the first weather update after it.
- The alternate-line markers get a one-instance warm-up probe: same geometry and material, instance colour,
  casts a shadow.

Tests: `tests/unit/w105_storm_dome_warmup.test.ts` (behavioural, 3).

## Frame time (Whiteout High, 70a32a2, 12 km with both cinematics; `whiteout_high_12km_cine.json`)

- 35,813 frames: median 0.7 ms, p95 7.9 ms, p99 8.6 ms, max 28 ms.
- 8 frames over 16 ms, none over 33 ms.
- Largest cave-build slice 15.3 ms (dressing 4.6 ms). Round 7 measured 37–70 ms under contention, so that is not
  a like-for-like comparison.
- Heap 79–130 MB per km, 64 programs at steady state.

1.6 km at 792e6f3:
- Whiteout: p99 8.6 ms, 0 frames over 16 ms.
- Alpine: p99 7.7 ms, 0 frames over 16 ms.
- Fjord: p99 9.9 ms, 1 frame over 16 ms (max 21.7 ms).

The 12 km run at 792e6f3 (35,813 frames) had:
- median 0.7 ms, p95 7.9 ms, p99 8.6 ms;
- 9 frames over 16 ms, and **1 over 33 ms** (max 36.8 ms);
- largest cave slice 14.7 ms.

The tool keeps no per-frame positions, so the 36.8 ms frame can't be attributed. It is not a shader link, since
the link count is 0. The W-105 frame target ("no Endless frame > 16 ms outside cinematics") is **still not met**.

## Pursuit inset (picture-in-picture second pass), measured per pass

`tools/inset_cost.mjs` sums the renderer stats per pass, because `renderer.info` resets on every render.

| quality | frames (with inset) | main ms / calls / tris | inset ms / calls / tris | inset share of frame |
|---|---|---|---|---|
| Low | 150 (113) | 9.5 / 686 / 1.56 M | 3.6 / 182 / 1.04 M | **27.5 %** |
| High (960×540) | 40 (40) | 12.6 / 845 / 4.67 M | 4.7 / 198 / 2.90 M | **27.2 %** |

At Low, the inset costs about the same share of the frame as at High. Its triangle count is 67 % of the main pass,
because the inset camera sees the slope behind the skier at full LOD. Reducing it (inset-only LOD bias, or a
lower inset resolution on Low) is an open option and has not been done.

## Ridge layouts (Whiteout High, 3 km, 70a32a2)

| layout | p99 ms | max ms | > 16 ms |
|---|---|---|---|
| production | 9.0 | 24.2 | 3 |
| trough | 8.6 | 19.4 | 4 |
| gorge | 8.7 | 21.9 | 3 |

There is no meaningful performance difference between the layouts.

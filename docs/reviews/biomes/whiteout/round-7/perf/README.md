# Round 7 performance measurements (W-105)

**All frame timings in this folder were measured while other CPU-heavy jobs ran on the same 2-CPU machine.** These were balance simulations and a reviewer's browser runs. The timings are contaminated and are not gate evidence:
- the median step is 5–7 ms here, against 0.9 ms in round 6;
- frames over 16 ms and the cave-slice maxima are upper bounds at best.

An uncontended run is still owed (review D7-2).

The program-link counts do not depend on CPU load. They come from new program ids in `renderer.info.programs` after the run starts, with each program's cache key recorded.

| File | Build | What changed | Gross links after start |
|---|---|---|---|
| `diag_whiteout_high_cine.json` | early round 7 | diagnosis run | 7 |
| `before_lights_whiteout_high_6km_cine.json` | 057c48f | trail-lamp warm-up probe | 7 (the probe alone changed nothing) |
| `whiteout_high_6km_cine.json` | 9ca21ba | warm-up also compiles with point and spot lights hidden | **4** (target ≤ 2) |
| `low_inset_{on,off}_2km.json` | cfac2cd | Low preset, rear view on or off | inconclusive, see below |

**Cause found:** a program's cache key includes the number of visible local lights. The load-time compile saw the lodge or rescue-station lamps, so open slopes (no local lights) needed new programs.

**Still open:**
- **D7-1:** two of the remaining four links carry one point light. The likely source is the Yeti's rim light, which is a child of the Yeti. "Rim light only" is a light state that no warm-up covers. `compile()` also does not build shadow-depth programs.
- The runs cover 6 km. The work order asked for 12 km.
- **Low inset (D7-4):** step times are identical, because rendering is not part of the step. Renderer stats reset on every `render()`, so the per-km calls and triangles show only the last pass. At km 1 with the rear view on, that last pass was the inset alone: 144 calls and 0.91 M triangles, against 479 calls and 1.67 M for the main pass. The tool must sum both passes before the inset's cost can be judged.

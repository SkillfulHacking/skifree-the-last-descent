# Round 9: performance evidence (owner priority 6)

**Environment.** Headless Chrome with SwiftShader (a CPU rasteriser) on a 2-CPU box. This run had the machine to itself:
- one browser, one preview server, no simulations or tests;
- load average about 1.0 before and 2.6 during, which is the browser itself (`load_before.txt`, `load_after.txt`).

The figures are the game's own CPU frame cost under SwiftShader. Compare builds with them; they are not real-GPU timings.

An earlier attempt overlapped with a second capture by mistake (111 frames over 16 ms, max 333 ms). It was discarded, not reported.

**Build** 05cae07 (source hash f6dfa5a7), the round's gameplay and gorge2 commits. Its `build-info.json` is inside each JSON.

## 12 km Whiteout High, both cinematics (`whiteout_high_12km_cine.json`)

| | Round 8 (before the link fix) | Round 9 |
|---|---|---|
| Mid-run shader links / re-links | 3 / 0 | **0 / 0** (held) |
| Median / p95 / p99 ms | 0.7 / 7.9 / 8.6 | 0.9 / 8.2 / 9.2 |
| Frames over 16 ms | 8 (one over 33 ms, max 36.8) | 16 (one over 33 ms, max 34.2) |
| Largest cave-build slice | 15.3 ms | 33 ms |

Both rows are out of 35,813 frames.

### Where the slow frames come from (new this round)

Every step over 16 ms is now logged (`slowSteps`) with:
- the session's CPU breakdown: physics, world streaming, visuals, cinematics, cues/HUD/audio;
- the phase, km, course segment, terrain backlog, cave slicing in that frame, and particles.

| Slow frames | Dominant cost |
|---|---|
| 14 of 16 | **world streaming** (`worldMs` 15–34 ms) |
| 1 | physics + visuals (11 + 15 ms, 1.6 km, ridgeline) |
| 1 | cues/HUD/audio (16 ms, 11.2 km) |

By phase and place:
- 15 are in the chase and 1 in the foreshadow;
- by segment: alpine 6, ridgeline 5, basin 2, and one each in encounter, beginner and forest.

The single frame over 33 ms (34.2 ms at 5.28 km) is **one cave-building slice of 33 ms**: the next cave's mesh built during the chase. Fixing it means slicing that cave build further (`World.stepCaves`). The other streaming frames are terrain bands, with a backlog of 0–7.

The frame target ("no Endless frame over 16 ms outside cinematics") is **not met**, but every remaining slow frame is now attributable.

## Low rear-view inset (`inset_low.json`, Whiteout, Low, 150 frames)

| | Main pass | Inset pass |
|---|---|---|
| ms (median) | 10.0 | 3.6 |
| Draw calls | 685 | 182 |
| Triangles | 1.56 M | 1.04 M |

**Inset share of frame time: 26.5 %** (Round 8: 27.5 %). It has not been reduced this round.

**What the inset draws** (`insetBreakdown`, every 25th sample):

| Scene group | Share of the inset's triangles |
|---|---|
| Terrain (unnamed `Group`, out to ~5 km) | 56 % (185k) |
| **The Yeti model** | **37 % (123k)** |
| Distant ranges | 4 % |
| Scenery | 3 % |

These measurements used build 05cae07, which predates the fix for Gitar's `insetBreakdown` finding. That bug only affected the reported distance of never-culled meshes; triangle counts are correct.

**Next step, not done:** give the inset its own lower Yeti LOD on Low (decimated, same silhouette), and bias the terrain LOD in the inset pass. The Yeti alone is about a third of the inset's triangles, so this should cut the Low inset cost without hiding him.

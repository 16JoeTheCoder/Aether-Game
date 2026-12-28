# F1 (World) build log

| Time | Step | Result |
| :--- | :--- | :--- |
| 12:27 | Read gate MODEL_TEAM / decision / libs, MegaKit + Fantasy Props inventories | planned: shrine + props → outposts → (church, village) |
| 12:50 | `build_props.mjs` fixed (`pick(P.stone, rnd())`) + shrine budget raised 12k → 15k (actual 13 115) | PASS: dwarf_shrine 13 115/3 113, lantern 600/90, banner 254/80, well 1 788/524, barricade 570/96; verify-glb 10/10 vcol; commit `b3b35aa` |
| 12:52 | `build_outposts.mjs` (3 outposts × broken/rebuilt) first build | PASS build, 6 states; commit `c2fec59` |
| 12:56 | Validator `validate_f1.mjs` first run | FAIL 193/197: outpost geometry overhung the lot (watchpost broken roof heap to x=-3.72/z=-3.96, rebuilt ladder foot z=3.33; depot rebuilt roof slab SD_LEN too long + banner post, broken collapsed slab reached x=4.18) |
| 12:58 | Fixes: SD_LEN +0.06, banner post to (2.3, 2.45), watchpost slab sizes/centres, fallen plank, ladder foot z 3.18, depot slabs/battens, rubble tile scale; lot defined as 6.6×6.6 (±3.3) | FAIL 196/197 (watchpost broken x -2.81..3.34, z ..3.44) |
| 13:01 | Shrink watchpost roof slab 2 `[0.7,0.5,0.9] [3.7,0.16,2.4] [-12,-28,10]`; rebuild props + outposts | **F1 VALIDATION PASS 197/197**, verify-glb 16/16 vcol files pass |
| 13:04 | HANDOFF.md + decision.md written | church + village deferred to afternoon pass (time box) |

## Qwen visual takeover (Wave 1, Q5) — render → fix → rebuild → re-validate → re-render

| Step | Result |
| :--- | :--- |
| Headless import (first in this worktree) + baseline quad renders of all 11 states | 11/11 captured, all inspected |
| Baseline defect list | FATAL: watchpost rebuilt + depot rebuilt roofs inverted (funnel/warped); banner cloth single-sided (invisible from +Z) on prop_banner_post AND signal post; signal broken floating gold spike (y 3.55) + floating rune cap; watch/depot broken roof heaps = giant paper slabs; depot breach = 2 plain boxes; depot broken stray free-leaning pole. WEAK: orange roof, flat cream kit walls w/ diagonal facets, pale stone/wood, flat moss, pale chamfers on thin planks |
| Round 1 fixes | roof slope signs flipped (wpRoof, sdRoofSide, kitLodSwap); banner/pennant/rune double-sided winding + ripple + layered emblem; rune cap follows lean; floaters removed; heaps → leaning section + shards + tiles + splinters; breach → jagged stubs; repair scars/patches added for continuity; palette deepened; gradeKit per-vertex repaint |
| Round 2-3 fixes | repaint wood-skip threshold tightened (warm plaster was mis-skipped); mortar courses; batten ridge/eave trim; straw/soot grading; top-face + chamfer grading; well shingle rows + fascia + moss; shrine back-gable framing + brick patches |
| Rebuilds + imports + validator each round | **F1 VALIDATION PASS 197/197** every round; verify-glb **22/22** vcol |
| Final renders (12 PNGs incl. shrine side diag) | all inspected; pixel-sampled stone #70655b / roof #ab5f4e confirm weathered matte read |
| Continuity check (broken vs rebuilt quads side by side) | watchpost PASS, depot PASS, signal PASS (same lot/pivot/colliders; scars + repair patches match; story in QWEN_NOTES.md) |

Per-asset peak-bar verdicts: dwarf_shrine PASS; prop_lantern_post PASS; prop_banner_post PASS; prop_well PASS;
prop_barricade PASS; outpost_watchpost broken PASS / rebuilt PASS; outpost_supply_depot broken PASS / rebuilt PASS;
outpost_signal_post broken PASS / rebuilt PASS. Remaining weak spots listed in QWEN_NOTES.md.

## Numbers (LOD0 / LOD1 tris, budget)
- dwarf_shrine 13 115 / 3 113 (≤15 000) · h 9.62 m · 7 colliders
- prop_lantern_post 600 / 90 · prop_banner_post 254 / 80 · prop_well 1 788 / 524 · prop_barricade 570 / 96
- outpost_watchpost broken 3 436 / 584, rebuilt 8 068 / 878 (≤12 000/state, rebuilt target 20–40k) · 6 colliders both
- outpost_supply_depot broken 3 830 / 780, rebuilt 11 762 / 1 006 · 7 colliders both
- outpost_signal_post broken 3 014 / 702, rebuilt 2 994 / 886 · 5 colliders both
- materials: 1 per GLB (white vcol PBR, roughness 0.82, metallic 0, 0 textures); pivot min y = 0.000 on every GLB
- Not built: ruined_church, village_dwarf layout (HANDOFF.md spec).

## DeepSeek W4 optional polish pass (2026-12-28) — PASS
- **dwarf_shrine** (14857/15000 LOD0, LOD1 3141): bell-cote rebuilt — timber frame with stone shoe blocks, gable tie beams + king-post braces, yoke beam + bell rope, aether bell lathe (10-sided, graded), tile-coursed roof slabs (thicker 0.15, 2 raised tile courses/slope, eave lip, front/back bargeboards, ridge cap, iron end caps + twin gold finials, gable louvre block). LOD1 keeps thick slabs + ridge cap. Roof moss pads enlarged to 6 irregular cushions (0.46-0.86 m) with offset satellite lobes (lit top/dark fringe), replacing the 4 tiny pads. LOD1 unchanged 3141 tris.
- **outpost_watchpost_rebuilt LOD1** 878 → 1022 tris (packed): X-braces on front/back + 2 tile bands per roof slope; LOD0 unchanged 8948.
- **outpost_supply_depot_rebuilt** LOD0 11968 → 11924 (removed one redundant tarp rope → 76 tris headroom; added 3 batten bands/slope in LOD1 1056 → 1128).
- **outpost_signal_post_rebuilt LOD1** 924 → 984: 4 cardinal buttress blocks at pillar foot + cyan ward band.
- **Glow palette** (lib_f1.mjs P): lamp #e08720→#c8741b, lampCore #f4b040→#e09a34, aether #7fe0ee→#5ec6de, rune #9fe9ff→#7dd4ea — reduces studio-key clipping to white while keeping amber/cyan read (vcol contract, still 1 material).
- All 12 renders re-rendered (--vcol; shrine side_diag via iso yaw 20) + inspected; rebuilt LOD1 quads spot-checked in /tmp. Validator 197/197 PASS, verify-glb 22/22 PASS. Colliders/lots/state names/writers untouched.

## DeepSeek W4 afternoon pass — ruined_church + village_dwarf — PASS
- **ruined_church** (landmark, region_tag DWARF_VILLAGE): `build_church.mjs` → `ruined_church_ruined.tscn`, LOD0 **29933** / LOD1 **4483** tris (budget 30000), height 14.42 m, bounds x[-5.37,5.33] y[0,14.42] z[-7.88,12.05], 8 colliders, 1 vcol material rough 0.82. Nave 6×14 m on 2 m grid: left wall 4 intact bays (thin/wide/straight/thin windows, shutters closed), right wall 2 intact + 5 cut stubs; apse (-Z) 3 intact bays + Roof_Front_Brick6 gable; +Z nave front 1 intact bay + 2 stubs + broken gable wedge left over surviving bay; +Z tower stump 4×4 m 4 bays high with Y-filtered jagged wall tops, shuttered lancets, arched plank portal + stone surround/steps, broken timber bell jib with cult bell hanging over the collapsed right half; roof: filtered `Roof_RoundTiles_6x14` with ragged broken edge covering apse, plus one custom sagging roof bay (z 1.95..4.45) hinged from left wall top, ridge dropped 3.4 m, steep collapsed plane resting on broken right stubs + support post, exposed charred rafters/ridge stub/fallen beams; 10 buttresses; apse dais + 3 rune stones + 4 aether crystals (visible through low +X wall breach) + offering bench/jars; rubble heaps (30 tiles main, soot 0.5) + 4 extra heaps, scorch gradient (tower/front + nave collapse), moss cushions, lantern post + crates/barrels/sacks. LOD1: kit walls w/ same filters, stepped 6-box tower, apse roof slabs + ridge, sagging bay slabs, bell, no overlay garnish. Renders `renders/ruined_church_quad.png` + `ruined_church_lod1_quad.png` (`--camera quad --vcol`) inspected; verify-png VALID.
- **village_dwarf** (layout, region_tag DWARF_VILLAGE): `build_village.mjs` → `village_dwarf.tscn` + `village_dwarf.json` + baked proof `village_dwarf_lod0.glb` (109 711 tris after baker skips 7 degenerate depot tris) / `village_dwarf_lod1.glb` (36 396) + `VILLAGE_LAYOUTS.md`. 22 instances: gate house_01 3×intact + 1 damaged + 1 destroyed; f1 dwarf_shrine ruined_stone, watchpost rebuilt (+Z entrance), supply_depot rebuilt (inner ring SE); 4 lantern posts + well on the green; 3 banner posts (road + NW/SE corners); 6 barricades perimeter chain with +Z main-road gap and -X west-road gap. Lot 48×44 m; 60 merged transformed box colliders in StaticBody3D. Tri total incl. LODs **146 114 / 150 000** (headroom 3 886). 3 swap-in plots (A civic elder_hall/tavern/storehouse, B forge/refinery, C chapel/walls). Renders `village_dwarf_quad.png` + `village_dwarf_lod1_quad.png` inspected; verify-png VALID.
- **validate_f1.mjs** extended: landmark budget/style checks (ruined_church ≤30k, 5–8 colliders, door +Z, region tag), village checks (instance refs/tris vs source GLBs, rotated AABB, 60 transformed colliders vs merged list, no overlaps, roads/green clearance, 5 door clearances, tri budget ≤150k, baked proof counts/vcol, scene nodes/transforms/colliders, swap plots, VILLAGE_LAYOUTS.md). **F1 VALIDATION PASS 259/259**, verify-glb **26/26** vcol.

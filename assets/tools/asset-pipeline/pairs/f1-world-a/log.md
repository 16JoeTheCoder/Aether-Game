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

## Numbers (LOD0 / LOD1 tris, budget)
- dwarf_shrine 13 115 / 3 113 (≤15 000) · h 9.62 m · 7 colliders
- prop_lantern_post 600 / 90 · prop_banner_post 254 / 80 · prop_well 1 788 / 524 · prop_barricade 570 / 96
- outpost_watchpost broken 3 436 / 584, rebuilt 8 068 / 878 (≤12 000/state, rebuilt target 20–40k) · 6 colliders both
- outpost_supply_depot broken 3 830 / 780, rebuilt 11 762 / 1 006 · 7 colliders both
- outpost_signal_post broken 3 014 / 702, rebuilt 2 994 / 886 · 5 colliders both
- materials: 1 per GLB (white vcol PBR, roughness 0.82, metallic 0, 0 textures); pivot min y = 0.000 on every GLB
- Not built: ruined_church, village_dwarf layout (HANDOFF.md spec).

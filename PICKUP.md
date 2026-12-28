# PICKUP — c2-defence (branch `pass2/c2-defence`)

**State: DONE (Wave 1 visual finish for watchtower, wall_straight, wall_corner, gate_house, gate_leaf, AND barricades).**
DeepSeek W3, 2026-12-28. All work committed + pushed; tree clean except untracked reference `deepseek.md` / `qwen.md`.

## Result

| Asset | Budget | UC | Intact | Damaged | Destroyed | LOD1 range |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| watchtower | 18 000 | 10 888 | 16 938 | 17 956 | 11 312 | 1 560–2 784 |
| wall_straight | 15 000 | 2 700 | 5 206 | 4 690 | 3 990 | 476–844 |
| wall_corner | 15 000 | 3 450 | 8 038 | 7 752 | 5 856 | 766–1 564 |
| gate_house | 15 000 | 3 708 | 9 660 | 11 028 | 6 506 | 1 020–2 020 |
| gate_leaf | 6 000 | 924 | 2 348 | 1 440 | 604 | 108–264 |

- `validate_c2.mjs` → **484/484 PASS** (exit 0); `verify-glb.mjs --profile vcol` → **12/12 GLBs per asset PASS**.
- Godot `--headless --path aether --import` run clean in this worktree.
- 40 renders in `assets/tools/asset-pipeline/pairs/c2-defence/renders/` — every state LOD0 (`<asset>_<state>_quad.png`) and LOD1 (`<asset>_<state>_lod1_quad.png`), all inspected, all `verify-png.mjs` VALID.
- Continuity audit + collapse story + change list + remaining weaknesses: `assets/tools/asset-pipeline/pairs/c2-defence/QWEN_NOTES.md`.
- Log/decision appended: `log.md` §8, `decision.md` §5.

## Key fixes
- Shared palette/stone/roof regrade (`lib_def.mjs`): grey-varied stone + dark joints + moss/weathering + 3-tone faces; weathered red-brown/grey roof tiles (kit `MI_RoundTiles`, `MI_RockTrim` upper spire, `MI_MetalOrnaments` lead cap); rubble anchor chunks + chips; new `addRuinWall`/`addTileHeap`.
- watchtower: richer gallery (plank rows, joists, caps, balusters, plank ends), banner clear of rail, eave trim + attic shade + rafters in damaged hole, ring-purlin roof frame in UC, destroyed rebuilt (stump + corner fragment, ash pit/boards, tile heaps + rafters + flat fallen panel, rubble).
- wall_straight: tighter joints/moss merlons with plinths/caps, end quoins closing side view, UC core balanced, jagged destroyed stubs + chunks.
- wall_corner: shingled 7-row grey-brown bastion cap + cornice + snapped finial, bastion arrow loops, inner corbels, end quoins; fixed local→world breach masks (damaged/destroyed breaches now real); fixed floating baseline arrow slits; richer destroyed rim stones/tiles/rubble.
- gate_house: relieving voussoir arches + raised keystone both faces (broken on damaged), flagstone passage + ceiling joists, stronger portcullis, stone pier plugs + capstones, split fallen lintel + fallen voussoirs in destroyed.
- gate_leaf: plank tones + grain streaks, rust-segmented straps with hooks/rivets, hinge knuckles, 12-segment knocker ring; damaged jagged snapped plank + bent hanging strap; destroyed flat broken planks + shards + hinge stub (no bright diamonds).

## Remaining weaknesses
- Flat-shaded pack tile banding; smooth bastion stump; watchtower destroyed ash pit slightly boxy; gatehouse plugs still block-grid silhouette; facet beams for knocker; LOD1 boxes/colour patches as expected.

## Scope note
Barricades (`barricade_stakes`, `barricade_cheval`, `barricade_cart`) were explicitly out of scope and are not built.


---

## Barricades (W3 follow-up) — DONE

Built `build_barricades.mjs` → `barricade_stakes` (budget 3 000), `barricade_cheval` (2 500), `barricade_cart`
(5 000): 4 states each × LOD0/LOD1 + `.tscn` + metadata + validation JSON + `.import`s.

| Asset | Budget | UC | Intact | Damaged | Destroyed (LOD0/LOD1) |
| :--- | ---: | ---: | ---: | ---: | ---: |
| barricade_stakes | 3 000 | 1 380 / 451 | 1 668 / 448 | 1 344 / 472 | 1 360 / 524 |
| barricade_cheval | 2 500 | 1 208 / 443 | 1 292 / 400 | 1 204 / 460 | 1 392 / 532 |
| barricade_cart | 5 000 | 2 448 / 180 | 2 842 / 180 | 2 688 / 192 | 3 862 / 180 |

- `validate_c2.mjs` extended with 3 SPECS incl. destroyed clear bands → **769/769 PASS**, exit 0.
- `verify-glb.mjs --profile vcol` → 8/8 GLBs per barricade asset PASS.
- Godot headless import clean; 24 renders (`renders/barricade_<kind>_<state>_quad.png` / `_lod1_quad.png`)
  opened/inspected, all `verify-png.mjs` VALID.
- Colliders / pivot / collapse story for barricades: `QWEN_NOTES.md` §5; `log.md` §9; `decision.md` §6.
- Remaining weaknesses: stylised mid-poly budgets; cart LOD1 box stand-in; destroyed stones lighter than
  charcoal; squashed cart slightly plank-bed-like from above; faceted wheel/rope collars.

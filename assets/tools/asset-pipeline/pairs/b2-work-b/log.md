# Pair B (Work) Wave 1 - log (PASS/FAIL numbers)

Branch `pass2/b2-work-b`, base gate commit `191f17e`. All numbers measured by `validate_b.mjs`
(reads the written GLBs, `.tscn` and metadata JSON; 445 checks total, 0 failed).

## Build runs

| Step | Command | Result |
| :--- | :--- | :--- |
| workshop | `node .../build_workshop.mjs` | PASS (after 2 budget trims: UC 15120 -> 11240 by 1-course plinth + fewer battens/scaffold planks; intact 17291 -> 13535 by 1-course plinth, plain crate battens, fewer ridge caps/tool-wall bits) |
| market_stalls | `node .../build_market_stalls.mjs` | PASS first run; UC later raised 2772 -> 4094 tris with site dressing (bales, cloth stack, sawhorse cloth, sacks, lantern) |
| granary | `node .../build_granary.mjs` | PASS after fixing `addSheafBoard` -> `buildSheafBoard` typo; damaged 15159 -> 14823 by dropping eave brackets on the damaged state |
| validator | `node .../validate_b.mjs` | **PASS 445 / FAIL 0** (exit 0) |

## Final numbers (LOD0 / LOD1 tris, budget 15000 per state)

| Asset | State | Tris LOD0 | Tris LOD1 | Colliders | Height | Bounds XZ (m) |
| :--- | :--- | ---: | ---: | ---: | ---: | :--- |
| workshop | under_construction | 11240 | 2972 | 6 | 7.06 | x -4.00..4.40, z -2.76..3.59 |
| workshop | intact | 13535 | 3861 | 6 | 8.05 | x -4.42..4.16, z -2.76..4.30 |
| workshop | damaged | 13855 | 4075 | 6 | 7.62 | x -4.42..4.50, z -2.76..4.30 |
| workshop | destroyed | 6634 | 1337 | 4 | 6.59 | x -4.29..3.98, z -3.12..4.49 |
| market_stalls | under_construction | 4094 | 1172 | 4 | 2.96 | x -4.73..4.74, z -1.09..1.81 |
| market_stalls | intact | 10848 | 2414 | 6 | 2.96 | x -5.23..5.06, z -1.09..1.47 |
| market_stalls | damaged | 11860 | 2492 | 6 | 2.96 | x -5.23..5.06, z -1.11..1.70 |
| market_stalls | destroyed | 5304 | 1324 | 4 | 1.85 | x -5.15..5.02, z -1.35..1.90 |
| granary | under_construction | 9734 | 2736 | 6 | 8.80 | x -3.07..3.69, z -2.94..2.72 |
| granary | intact | 14599 | 3937 | 7 | 9.08 | x -2.92..3.28, z -2.79..4.31 |
| granary | damaged | 14823 | 3975 | 6 | 9.08 | x -2.77..3.32, z -2.79..4.32 |
| granary | destroyed | 7123 | 1378 | 4 | 7.05 | x -3.00..3.63, z -3.04..3.76 |

## Check groups (per asset, all PASS)

- GLB contract: 24 GLBs (12 states x LOD0/LOD1) pass `verify-glb --profile vcol` (validateGlb requireColor0 +
  validateVcolProfile), zero glTF extensions, layer-1 copies exist.
- Mesh/material: 1 mesh + 1 primitive per GLB, 1 material per state, white baseColorFactor, roughness 0.8, metallic 0.
- Budgets: max LOD0 14823 / 15000 (granary damaged), min LOD0 4094; LOD1 = 21-30% of LOD0, all < 45%.
- Pivot: all LOD0 min y in -0.02..0.06, LOD1 min y in -0.05..0.08; heights match metadata (< 0.011 m).
- Swap-in-place: all 4 states per asset overlap intact XZ footprint >= 60% and share centre within 0.5-0.6 m;
  intact bounds match declared footprint within 15%.
- Scenes: all 12 `.tscn` reference LOD0 + LOD1 GLBs, `visibility_range_begin = 45.0`, StaticBody3D with 4-7
  BoxShape3D colliders matching metadata, door/customer opening free of colliders (intact + damaged).
- Metadata: required fields (asset_id, kind, footprint, door_direction, region_tag, material, lod, states,
  top-level colliders + per-state colliders/heights/triangles/paths) present; counts match GLBs.
- First validator run: 437/445 -> fixes: metadata top-level `colliders` added, `material` check corrected,
  GLB-read back triangle counts used in metadata (granary 14631 mesh vs 14599 GLB), workshop door box narrowed
  to the gap between posts (x ±2.78), footprints re-declared from intact bounds, market UC raised to 4094 tris.

## Godot import / spot-check renders

- `godot --headless --path aether --import` run twice: generated `.import` for all 24 GLBs (8 workshop after
  first import, 16 market/granary after second); no errors reported.
- DeepSeek spot-check quad renders (one per asset, intact LOD0, `%TEMP%\opencode\b2_*_intact_quad.png`):
  - workshop: shed reads clearly (striped orange/cream/green awning, tile roof, chimney + pots, cog sign,
    grindstone, log pile, crates, open front with bench) - no fatal defect found.
  - market_stalls: 3 colour-separated stalls read strongly from distance (green / red-gold / blue), hanging
    cloths, counters with goods, sacks/barrels at the sides - no fatal defect found.
  - granary: raised storehouse on piers, stairs + rail, cupola roof vent, sheaf board, sack pallet, grain spill,
    barrels - no fatal defect found.
- Not rendered by DeepSeek: all `damaged` / `destroyed` / `under_construction` states and all LOD1s (Qwen pass).

## DeepSeek finish pass (Wave 1 completion) — 445/445 PASS, 24/24 renders inspected

| Step | Command | Result |
| :--- | :--- | :--- |
| workshop | `node .../build_workshop.mjs` | PASS: UC 10788/2764, intact 14919/4101, damaged 13835/3867, destroyed 8975/1715 |
| market_stalls | `node .../build_market_stalls.mjs` | PASS: UC 4594/1268, intact 11612/2414, damaged 12520/2492, destroyed 5866/1522 |
| granary | `node .../build_granary.mjs` | PASS: UC 10534/2976, intact 14743/4013, damaged 14483/3939, destroyed 10105/1962 |
| validator | `node .../validate_b.mjs` | **PASS 445 / FAIL 0** (exit 0) |
| contract | `verify-glb.mjs --profile vcol workshop market_stalls granary` | 24/24 GLBs PASS (`--profile vcol`, white factor, roughness 0.8, no extensions) |
| renders | `verify-png.mjs renders/*.png` | 24/24 PNGs VALID (12 LOD0 + 12 LOD1 quads, all opened and inspected) |

What changed: granary bell cupola + 2-course split ashlar piers (was 4-face pyramid/box piers) + wired
`roofFilter` so the damaged roof hole is actually cut + destroyed rebuilt with grounded brick stubs +
auto-grounded fallen roof panels (no floating sail) + hidden interior deck planks/under-floor barrels
removed for budget; market cloth folds (12×4 awning wave + valley shading, 3-column folded banners,
lifted crumpled destroyed rags clear of ash, second-layer flaps + hem ridges) + UC pad stones/diagonal
brace/half counter trestle; workshop 2-course ashlar plinth (duplicate plinth removed in damaged/UC),
applied half-timber gable trim, deeper awning folds, destroyed rebuilt with grounded brick stubs +
fallen roof panels + fallen sign lying flat (no mid-air roof/sign); shared roof palette/grade
(weathered red-brown), darker size-graded sooty rubble, fixed LOD1 roof slabs (previously missing on
intact) + granary LOD1 slab tilt sign + removed misplaced cream gable wedges.

### Render inspection — PASS/FAIL (all 24 opened)

| Asset | LOD0 quads (UC / intact / damaged / destroyed) | LOD1 quads (UC / intact / damaged / destroyed) |
| :--- | :--- | :--- |
| workshop | PASS / PASS / PASS / PASS | PASS / PASS / PASS / PASS |
| market_stalls | PASS / PASS / PASS / PASS | PASS / PASS / PASS / PASS |
| granary | PASS / PASS / PASS / PASS | PASS / PASS / PASS / PASS |

### Continuity + peak-bar verdicts (details + collapse stories in QWEN_NOTES.md)

- **workshop — peak-bar PASS.** UC→intact→damaged→destroyed continuity holds (plinth/posts/roof
  ridge/chimney/workbench/sign all on the same planes; roof hole on +X half carries into the two
  grounded fallen roof panels). Destroyed no longer has a mid-air roof sail or floating sign:
  grounded brick stubs + near-horizontal charred roof panels + rafters + graded rubble. Weakness:
  key-lit roof slope still warm terracotta, intact at 14919 tris.
- **market_stalls — peak-bar PASS.** Folded drape reads on awnings/banners; destroyed rags lifted
  clear of ash (no z-fight), layered folds/ridges, graded darker rubble; UC no longer sparse. Weakness:
  fold detail is geometric cells (no normal maps).
- **granary — peak-bar PASS.** Bell cupola (8-sided lathe) replaces pyramid; piers are 2-course
  split bevelled ashlar with mortar core; damaged roof hole + rafters now visible; destroyed rebuilt
  with grounded brick stubs + two near-horizontal charred roof panels + toppled cupola parts + graded
  rubble (no floating sail/wall panels). Weakness: caveat on peer says plinth; roof still warm on
  key-lit slope; damaged intact roofs share one tile grade.

Remaining risks: none blocking. LOD1 coarse boxes by design (recognizable silhouettes in all 12
LOD1 renders); granary pier detail small at 60 m; market destroyed cloth still stylised sheets.
QWEN_NOTES.md has full collapse-story coordinates for the runtime transition pass.

## Remaining risks

- Damaged/destroyed states were only checked numerically (bounds, tri count, collider overlap, overlaps of
  filtered kit parts inferred from bounds) - they need Qwen's first visual pass.
- `market_stalls` destroyed cloth rags sit on the ground (`addClothAwning` y 0.05-0.09) - check for z-fighting with
  ash mounds in render.
- Granary cupola pyramid is an `addSpike` 4-sided pyramid - stylised, could be tiled/hipped in polish.

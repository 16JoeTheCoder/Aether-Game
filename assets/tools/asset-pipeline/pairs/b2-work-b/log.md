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

## Remaining risks

- Damaged/destroyed states were only checked numerically (bounds, tri count, collider overlap, overlaps of
  filtered kit parts inferred from bounds) - they need Qwen's first visual pass.
- `market_stalls` destroyed cloth rags sit on the ground (`addClothAwning` y 0.05-0.09) - check for z-fighting with
  ash mounds in render.
- Granary cupola pyramid is an `addSpike` 4-sided pyramid - stylised, could be tiled/hipped in polish.

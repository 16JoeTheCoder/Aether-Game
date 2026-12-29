# Pair F1 (World) — HANDOFF (Wave 1 part 1, DeepSeek backbone pass)

Branch `pass2/f1-world-a`, worktree `C:\Users\Josef\Documents\Aether-Game-worktrees\f1-world-a`.
Validator: **`node assets/tools/asset-pipeline/pairs/f1-world-a/validate_f1.mjs` → F1 VALIDATION PASS 197/197**
(`verify-glb.mjs --profile vcol`: 16/16 GLBs pass, one white PBR vertex-colour material each, roughness 0.82, metallic 0).

## DONE and committed

| Asset | Kind | LOD0 / LOD1 tris | Height | Notes |
| :--- | :--- | ---: | ---: | :--- |
| `dwarf_shrine` | building (chapel/shrine) | 13 115 / 3 113 | 9.62 m | 4×6 m stone chapel, door on **+Z** (bay centre x=+1.0, opening x 0.42..1.58), closed shutters, bronze bell-cote, rune stones, aether crystals, lanterns. 7 box colliders. State key `ruined_stone`. |
| `prop_lantern_post` | prop | 600 / 90 | 3.44 m | lantern arm faces **+X**, red pennant, 1 collider. |
| `prop_banner_post` | prop | 254 / 80 | 4.85 m | banner faces **+Z/-Z**, red cloth + cyan aether emblem, 1 collider. |
| `prop_well` | prop | 1 788 / 524 | 3.63 m | stone ring, winch, bucket, tiled mini-roof, 2 colliders. |
| `prop_barricade` | prop | 570 / 96 | 1.47 m | 2.6 m pointed-stake barricade, faces **+Z**, 1 collider. |
| `outpost_watchpost` | outpost | broken 3 436 / 584 · rebuilt 8 068 / 878 | 4.8 / 9.9 m | 6.6×6.6 m lot (±3.3), ladder + railing gap on **+Z**, 6 identical colliders. |
| `outpost_supply_depot` | outpost | broken 3 830 / 780 · rebuilt 11 762 / 1 006 | 3.71 / 4.95 m | open front **+Z**, 7 identical colliders. |
| `outpost_signal_post` | outpost | broken 3 014 / 702 · rebuilt 2 994 / 886 | 3.91 / 5.26 m | stone brazier + aether flame + 3 rune stones, steps **+Z**, 5 identical colliders. |

Folders: scripts `assets/tools/asset-pipeline/pairs/f1-world-a/`; layer-1 `assets/models/pairs/f1-world-a/<id>/`; Godot-ready `aether/assets/models/pairs/f1-world-a/<id>/` (GLBs, `.tscn`, `<id>.json`, `<id>_validation.json`). `.import` files are NOT generated yet — run `godot --headless --path aether --import` once (headless only) before opening/rendering.
Region tags: props/shrine `DWARF_VILLAGE`; outposts `FRONTIER_OUTPOST`. Neither is a `game_config.json` biome id: the dwarf village site belongs in the **SUNLIT_WILDS** ring (order 0, 45–250 m) or its edge; outposts sit on biome borders. Documented in `decision.md`.

## FOR THE AFTERNOON PASS (not started — time box hit)

1. **`build_church.mjs` → `ruined_church` landmark** (budget 30k LOD0, far LOD, metadata, validator):
   - Nave 6 m wide (x) × 14 m long (z), walls 3.12 m pack panels on a 2 m grid: 3 bays per end (use `Roof_Front_Brick6`, 328 tris) + 7 bays per side (`Wall_UnevenBrick_*`, 56–136 tris each). Roof `Roof_RoundTiles_6x14` (5 372 tris at LOD0, swap in `kitLodSwap` already handles it) or `Roof_RoundTiles_6x8` for the surviving half.
   - Ruin recipe: keep 3–4 side bays, cut the others to stub height with `addStoneRun`/`addStone` + `gap(t, c)`; keep one roof bay sagging, remove the rest (use `kit(mesh, name, place, { filter: (c) => c[1] < cutY(c[0], c[2]) })`); tower stump at the +Z front (4×4 m, 4 bays high, `Roof_Tower_RoundTiles` omitted or a broken half via filter on Y), `addRubble({ tiles: 30, soot: 0.5 })`, scorch via `kitColor(scorchAt(point, radius, strength))`, `addStoneRun` buttresses, `addRuneStone` + `addCrystal` (aether) in the apse, `addLanternPost` + `prop` clutter. Colliders: 5–8 boxes around surviving walls; pivot ground centre of nave; door/apse axis on **+Z**; `region_tag: "DWARF_VILLAGE"` (or `SUNLIT_WILDS`), states `{ ruined: … }` (optionally `restored` later). Use `emitVariant` + `writeMeta` from `lib_f1.mjs` exactly like `build_outposts.mjs`.
2. **`build_village.mjs` → `village_dwarf` layout + scene** (≤150k tris incl. LODs):
   - Helper already in `lib_f1.mjs`: `readVcolTriangles(file)` reads any of our vcol GLBs (and gate `house_01` GLBs) as `{p:[p0,p1,p2], c:[c0,c1,c2]}` triangles for baking a single village GLB; `xfPoint`, `xfBox` transform points/colliders; `tscn()` is the single-asset scene template; village scene = `[node name="…" parent="." instance=ExtResource("…")]` with `transform = Transform3D(c,0,s, 0,1,0, -s,0,c, x,0,z)` (rows = `yawBasis(rotY)`; matches gate/godot serialisation).
   - Suggested budget (all within 150k incl. LOD1): 3 × gate `house_01_intact` (13 351 + 6 340 each) + 1 × `house_01_damaged` (14 668 + 8 039) + 1 × `house_01_destroyed` (9 864 + 2 188) = 93 832; 1 × `dwarf_shrine` (16 228); 1 × `outpost_watchpost_rebuilt` (8 946); props (4 lantern posts, 3 banner posts, 1 well, 6 barricades ≈ 9k incl. LOD1) → ≈ 140k. Instances reference `res://assets/models/pairs/gate/house_01/house_01_<state>.tscn` and `res://assets/models/pairs/f1-world-a/<id>/<suffix>.tscn`.
   - Narrative (friendly, lived in, scared): houses face a central well/lantern-green; lanterns lit; shutters closed; barricade chain on the perimeter with gaps at the two roads; watchpost at the +Z entrance; depot and shrine on the inner ring; banners on corners; swap-in plots for future pairs (A elder hall/tavern, B forge/refinery, C chapel/walls) marked in layout JSON.
   - Emit `village_dwarf.json` (instances: asset, scene, pos, rotY, footprint, door_direction, colliders transformed; region tag; tri accounting), `village_dwarf.tscn` (instances + merged StaticBody colliders optional), `village_dwarf_lod0.glb` / `_lod1.glb` (baked proof for viewer), and `aether/assets/models/pairs/f1-world-a/VILLAGE_LAYOUTS.md` (how pair A–E buildings plug into the 8 layouts; placed now vs swapped later). Validator: extend `validate_f1.mjs` with village budget ≤150 000 and collider/placement checks.
3. **Qwen visual pass** (see `decision.md` §Qwen): one smoke render per asset exists? **No renders were taken** (per instruction: numeric checks only). Do a quad render of each asset first to catch placement bugs before restyling.

## Rebuild / validate commands (from worktree root)

```powershell
node assets/tools/asset-pipeline/pairs/f1-world-a/build_props.mjs      # shrine + 4 props
node assets/tools/asset-pipeline/pairs/f1-world-a/build_outposts.mjs    # 3 outposts x broken/rebuilt
node assets/tools/asset-pipeline/pairs/f1-world-a/validate_f1.mjs      # 197 checks + verify-glb vcol
node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol aether/assets/models/pairs/f1-world-a
godot --headless --path aether --import                                 # once, generates .import
```

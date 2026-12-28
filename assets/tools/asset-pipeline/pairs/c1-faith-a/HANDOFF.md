# HANDOFF — Pair C (Faith & defence) Wave 1 first half

Branch `pass1/c1-faith-a` · base `191f17e` · DeepSeek done (base), Qwen next (looks pass).

## Delivered (Godot-ready, all four states each)

| Asset | Godot scene folder | LOD0 tris (uc / intact / dmg / dest) | Budget | Height intact |
| :--- | :--- | :--- | ---: | ---: |
| church | `aether/assets/models/pairs/c1-faith-a/church/` | 18 949 / 28 604 / 29 090 / 12 065 | 30 000 | 22.56 m |
| chapel | `aether/assets/models/pairs/c1-faith-a/chapel/` | 8 434 / 13 675 / 14 163 / 5 623 | 15 000 | 9.26 m |
| bell_tower | `aether/assets/models/pairs/c1-faith-a/bell_tower/` | 11 398 / 14 596 / 14 190 / 8 598 | 15 000 | 21.91 m |

Per state: `<asset>_<state>_lod0.glb` + `_lod1.glb` + `.import` + `<asset>_<state>.tscn` (LOD1 visibility range 60 / 55 / 45 m, StaticBody3D with 4–14 box colliders, door openings on +Z walkable on intact + damaged). Per asset: `<asset>.json` metadata (footprint, height, door_direction +Z, door_clearance, colliders, region_tag `temperate_village`, states, lod, landmark, silhouette), `<asset>_validation.json`. Layer-1 copies under `assets/models/pairs/c1-faith-a/<asset>/`. Clips: none (static buildings).

Validator: `node tools/asset-pipeline/pairs/c1-faith-a/validate_faith.mjs` → **PASS 440/440, exit 0**. `verify-glb.mjs --profile vcol` passes on all 24 GLBs. Godot `--headless --import` done; no errors.

## Rebuild (from `assets/`)

```powershell
node tools/asset-pipeline/pairs/c1-faith-a/build_church.mjs
node tools/asset-pipeline/pairs/c1-faith-a/build_chapel.mjs
node tools/asset-pipeline/pairs/c1-faith-a/build_bell_tower.mjs
node tools/asset-pipeline/pairs/c1-faith-a/validate_faith.mjs
```

## For Qwen

Read `decision.md` §6 first. Edit only the palette/helpers in `lib_faith.mjs` (`P`, `STAINED`, `faithKitColor`, `addSpire`, `addLancet`, `addMasonryCourse`, `addBelfry`, `addBell`, `addCross`, `addGallery`, `addTowerTop`) and the `build*` functions in the three builders. Never touch layout constants, collider arrays, LOD1 branches, `tscnStr`, `runBuilding`, metadata blocks, validator thresholds or gltfpack flags. Budgets are tight on church damaged (29 090), chapel damaged (14 163), bell tower intact (14 596) — free tris before adding. Spot renders exist for the three intact states in `renders/`; all other states and LOD1s are unrendered — render and check them, especially the destroyed states' fallen spire segments.

## Still weak (full list in `decision.md` §6)

Roof slate still pale lavender, tower masonry too clean, belfry arches rectangular, destroyed states unrendered, rubble uniform, stained glass flat per pane, chapel bargeboard/bell-cote junction.

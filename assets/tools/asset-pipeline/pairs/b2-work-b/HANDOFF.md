# HANDOFF - Pair B (Work) Wave 1, second half (`pass2/b2-work-b`)

Status: **complete** - workshop, market_stalls, granary built, validated (445/445 checks, exit 0), imported, committed and pushed.
Nothing in scope was left unstarted.

## Deliverables (all in `aether/assets/models/pairs/b2-work-b/<asset_id>/`, layer-1 copies in `assets/models/pairs/b2-work-b/<asset_id>/`)

| Asset | States (`<id>_<state>.tscn` + `_lod0.glb` + `_lod1.glb`) | Max LOD0 tris | Clips |
| :--- | :--- | ---: | :--- |
| `workshop` | under_construction 11240, intact 13535, damaged 13855, destroyed 6634 (LOD1 1337-4075) | 13855 / 15000 | none (static building) |
| `market_stalls` (combined 3-stall row) | under_construction 4094, intact 10848, damaged 11860, destroyed 5304 (LOD1 1172-2492) | 11860 / 15000 | none |
| `granary` | under_construction 9734, intact 14599, damaged 14823, destroyed 7123 (LOD1 1378-3975) | 14823 / 15000 | none |

Metadata: `aether/assets/models/pairs/b2-work-b/<asset_id>/<asset_id>.json` (footprint, height per state,
door direction `+Z`, door clearance, colliders, region tag `temperate_village`, states, lod). Validation:
`<asset_id>_validation.json` + `assets/tools/asset-pipeline/pairs/b2-work-b/validation_report.json`.

## Exact rebuild commands (from worktree root `C:\Users\Josef\Documents\Aether-Game-worktrees\b2-work-b`)

```powershell
node assets/tools/asset-pipeline/pairs/b2-work-b/build_workshop.mjs
node assets/tools/asset-pipeline/pairs/b2-work-b/build_market_stalls.mjs
node assets/tools/asset-pipeline/pairs/b2-work-b/build_granary.mjs
node assets/tools/asset-pipeline/pairs/b2-work-b/validate_b.mjs        # exits non-zero on failure; rewrites validation JSONs
godot --headless --path aether --import                                # only when GLB set changes (new state/asset)
# Qwen spot render (one per asset/state as needed):
godot --path aether res://tools/viewer.tscn -- --model res://assets/models/pairs/b2-work-b/workshop/workshop_intact_lod0.glb --camera quad --out C:\Users\Josef\AppData\Local\Temp\opencode\qwen_workshop_intact.png
```

`--no-lod` on a builder skips gltfpack for fast shape/colour iteration (re-run without it before committing;
LOD1 .glb files are only rewritten when gltfpack runs).

## Where to edit (Qwen)

- Palette + shared shape helpers + kit grading + LOD stand-ins + pipeline writer: `assets/tools/asset-pipeline/pairs/b2-work-b/lib_work.mjs`
  (`P`, `makeKitColor`, `addClothAwning`, `addValance`, `addSack`, `addBarrel`, `addCrate`, `addBasket`, `addRubblePile`, `addRoofSlabLod`, `addKitLod`, `writeAsset`).
- Per asset: `build_workshop.mjs` (`STRIPES`, `AWN`, `buildAwning`, `buildSign`, `buildWorkbench`, `buildClutter`),
  `build_market_stalls.mjs` (`STALLS`, `stallAwning`, `stallCounter`, `clothierHang`, `stallSign`),
  `build_granary.mjs` (`buildCupola`, `buildStairs`, `buildStock`, `buildSheafBoard`, `buildFrameTrim`).
- Do NOT touch: `LAYOUT`/`STAIR`/`PIERS` constants, collider arrays + `door_clearance`, 15000-tri checks,
  `writeAsset`/`tscnFor`, material count (1) and roughness 0.68-0.85. Full notes: `decision.md`.

## Weak points / next (afternoon pass)

- No DeepSeek renders of damaged/destroyed/under_construction states or any LOD1 (only 3 intact quad spot-checks) - visual pass pending.
- `market_stalls` under_construction is the thinnest state (4094 tris) - more site dressing welcome.
- Granary cupola pyramid (`addSpike`) and cloth folding/tool-wall detail can be pushed by Qwen. Wave 2 (windmill, watermill,
  sawmill, lumber yard, fishing dock, crane, mine carts/rails) not started - reuse `lib_work.mjs` helpers.

## Git

Branch `pass2/b2-work-b`, pushed to `origin`; commits: workshop, market_stalls, granary, validator+metadata fixes, docs.

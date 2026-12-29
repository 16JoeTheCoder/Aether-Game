# HANDOFF — Pair C2 "Faith & defence" Wave 1 second half (DeepSeek pass, 2026-12-28)

Worktree: `C:\Users\Josef\Documents\Aether-Game-worktrees\c2-defence` · branch `pass2/c2-defence` (pushed to origin).
Status at hard stop 13:00: **5 of 6 planned assets built, validated (484/484 checks), committed**
(`watchtower`, `wall_straight`, `wall_corner`, `gate_house`, `gate_leaf`). **`barricades` (3 variants) NOT started** — spec below for the afternoon pass.

## What exists (all in `assets/tools/asset-pipeline/pairs/c2-defence/` unless noted)
- `lib_c2.mjs` — copy of `gate/lib_gate.mjs` with fixed roots (`ASSETS` up 4 levels, `GATE_MODELS = assets/models/pairs/c2-defence`, `GODOT_MODELS = aether/assets/models/pairs/c2-defence`) and configurable material name (`materialName`, default `aether_vcol`).
- `lib_kit.mjs` — copy of `gate/lib_megakit.mjs` (MegaKit loader; KIT_ROOT up 5 levels). Do not edit `gate/`.
- `lib_def.mjs` — shared palette `P`, `addStoneRing` (supports per-side `offset`), `kitColor/scorchAt`, `addLadder`, `addBanner`, `addLantern`, `addShield`, `addBarrel`, `addCrate`, `addSack`, `addRubblePile`, `addFallenBeam`, `addDiamond`, `addLathe`, `tscnText`, `finalizeAsset`.
- `build_watchtower.mjs`, `build_walls.mjs` (`--only straight|corner`), `build_gate.mjs` (`--only house|leaf`).
- `validate_c2.mjs` → 484/484 PASS; writes `validation_report.json` + per-asset `<id>_validation.json` (aether + layer-1).
- Outputs: `assets/models/pairs/c2-defence/<id>/` (layer-1: lod0, lod1, lod1_raw, tscn, json, validation) and `aether/assets/models/pairs/c2-defence/<id>/` (lod0, lod1, tscn, `<id>.json`, `<id>_validation.json`).
- **`.import` files are NOT generated yet** — run `godot --headless --path aether --import` once (allowed, quick). No renders were made; one quad spot-check render per asset type is recommended before Qwen starts.

## Numbers (LOD0 / LOD1 triangles, budget per state)
| Asset | under_construction | intact | damaged | destroyed | Budget | Height (intact) | Colliders (uc/int/dmg/des) |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | :--- |
| watchtower | 9832 / 2534 | 14616 / 2776 | 15946 / 2808 | 7718 / 1604 | 18000 | 13.40 m | 5 / 5 / 5 / 2 |
| wall_straight | 2260 / 660 | 4362 / 736 | 4076 / 668 | 3460 / 504 | 15000 | 3.37 m | 2 / 1 / 2 / 1 |
| wall_corner | 3058 / 970 | 5850 / 1360 | 7078 / 1576 | 4948 / 874 | 15000 | 6.48 m | 3 / 3 / 4 / 3 |
| gate_house | 3792 / 1044 | 8296 / 1692 | 10106 / 1880 | 5008 / 968 | 15000 | 4.97 m | 6 / 3 / 3 / 3 |
| gate_leaf | 660 / 180 | 1210 / 192 | 768 / 168 | 336 / 72 | 6000 | 3.00 m | 1 / 1 / 1 / 1 |

Every state: one mesh, one primitive, one shared white PBR vertex-colour material (roughness 0.8, metallic 0), pivot at ground (min y = 0), LOD1 authored + `gltfpack -noq -kn -km -si 1.0`.
Tile dims (also in each `<id>.json → tile`):
- `wall_straight`: x −2..2, z −0.42..0.42; centre-to-centre 4.0 m along X.
- `wall_corner`: pivot at OUTER corner (0,0,0), arms +X and +Z to 4.0 (thickness 0.84); straight A centre (6.0, 0, 0.42) rot 0; straight B (rotY 90) centre (0.42, 0, 6.0).
- `gate_house`: x −3..3, z −1.5..1.5; passage x −1.2..1.2 along Z, clear height 2.95 (colliders clear x −1.26..1.26, lintel collider from y 3.155). `gate_leaf` 2.4×3.0, hinge at local x = −1.2; closed centre (0, 0, 0.55).
- `watchtower`: 4.0×4.0 wall planes; door on +Z (x −0.56..0.56, h 2.0), ladder right of door at x 1.35; gallery overhang ±2.40, roof eave radius 2.83.

## Still weak / not done (Qwen + afternoon pass)
1. **Barricades: not started.** Spec: one builder `build_barricades.mjs` producing 3 assets via `finalizeAsset` (pack from `lib_def.mjs`; `addStone`, `addBox/addBeam/addSpike/addBlob`, `addSack`, `addCrate`, `addRubblePile`; kit `Prop_Wagon`/`Prop_Crate` if useful):
   - `barricade_stakes`: palisade of sharpened stakes, footprint 3.0 × 0.6 m, height ~1.6 m, budget ≤ 3000/state.
   - `barricade_cheval`: cheval de frise (X-frame, crossed sharpened beams on a spine), 3.0 × 1.0 m, height ~1.4 m, budget ≤ 2500/state.
   - `barricade_cart`: overturned wagon/cart + crates + sacks (kit `Prop_Wagon` 1672 tris rotated on its side), 3.2 × 1.8 m, height ~1.7 m, budget ≤ 5000/state.
   - 4 states each (under_construction / intact / damaged / destroyed), 1–2 box colliders (low blocker; destroyed = 1 low box or none), same pivot (ground centre) per state, 4 entries in `validate_c2.mjs` SPECS (`clear` band above the debris for destroyed).
2. **No renders / no visual inspection yet** (hard stop). Fatal-bug risks to check first in a quad render: watchtower roof/banner/gallery interplay, gate_house lintel/portcullis, gate_leaf knob and the ring knocker (the placeholder lathe at origin is filtered out — verify), wall_corner bastion cap profile.
3. `watchtower_destroyed` bounds spill to 9.1 × 6.2 m (roof quarter + rubble); validator allows spill 5.2 m on the tower only.
4. `gate_leaf_damaged` collider keeps the full leaf footprint (documented in metadata).
5. Palette/details are a first pass (stone body + 2–3 trims + one banner/shield): Qwen should push wear, colour variation and silhouette layering; budgets have lots of headroom on walls/gate/leaf.
6. Godot import + `.import` files not run; no shared files touched (`asset_catalog.json`, `warmup.gd`, `aether/tools/*`, `gate/*`, other pairs untouched).

## Rebuild / validate (from worktree root)
```powershell
node assets\tools\asset-pipeline\pairs\c2-defence\build_watchtower.mjs
node assets\tools\asset-pipeline\pairs\c2-defence\build_walls.mjs
node assets\tools\asset-pipeline\pairs\c2-defence\build_gate.mjs
node assets\tools\asset-pipeline\pairs\c2-defence\validate_c2.mjs      # exits non-zero on failure
godot --headless --path aether --import                                 # once, writes .import beside the GLBs
```

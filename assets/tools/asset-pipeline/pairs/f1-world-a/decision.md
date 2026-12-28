# F1 (World) Wave 1 part 1 — decisions, budgets, Qwen hand-off

## 1. What was built (committed on `pass2/f1-world-a`)

- **Village kit** (`build_props.mjs`): `dwarf_shrine` (13 115 / 3 113 tris, 4×6 m stone chapel, door +Z, 7 colliders), `prop_lantern_post` (600/90), `prop_banner_post` (254/80), `prop_well` (1 788/524), `prop_barricade` (570/96).
- **3 outposts** (`build_outposts.mjs`): `outpost_watchpost`, `outpost_supply_depot`, `outpost_signal_post`, each with `broken` + `rebuilt` states sharing one 6.6×6.6 m lot (pivot ground centre), one collider table, one LOD1 distance (45 m). Tri counts (LOD0/LOD1): watchpost 3 436/584 + 8 068/878; depot 3 830/780 + 11 762/1 006; signal post 3 014/702 + 2 994/886. All well below the 20–40k rebuilt target.
- **Not started due to time box** (spec + helpers in `HANDOFF.md`): `ruined_church` landmark (30k budget), `village_dwarf` assembly + `VILLAGE_LAYOUTS.md`.
- **Library** `lib_f1.mjs`: re-exports gate `lib_gate.mjs` / `lib_megakit.mjs` read-only; adds world palette `P`, `kitColor()` (mirrors house_01 grading so materials stay shared), **Fantasy Props MegaKit loader** `fpTris`/`fp`/`addFP` (samples the pack's BaseColor PNGs in `Exports/glTF/`), far-LOD kit swaps `kitLodSwap` (roofs → 2 sloped slabs, tower roof → 8-sided cone, windows/doors/chimney → boxes, FP props → boxes/glow blobs), geometry helpers (`addLathe, addStone, addBarrel, addCrate, addSack, addLadder, addLantern, addLanternPost, addBannerPost, addStake, addBarricade, addRubble, addStoneRun, addRuneStone, addTarp`), `readVcolTriangles` (village bake), `tscn`, `emitVariant`, `writeMeta`.

## 2. Contract choices

- **Material:** every asset is one vertex-colour GLB (`--profile vcol`), ONE white PBR material, `roughnessFactor 0.82`, `metallicFactor 0`, zero textures. Shared palette `P` in `lib_f1.mjs` = gate house_01 palette + lamp/aether/rune/cloth colours, so shrine, props, outposts and (later) the village share one look.
- **Far LOD:** authored in the builder under `W.lod1` (`setLod1`), then packed `gltfpack -noq -kn -km -si 1.0`. Scenes show LOD1 from 45 m (`visibility_range_begin = 45.0`). LOD1 ends up ~6–15% of LOD0 (bevelled boxes → boxes, blobs halved, detail braces/rungs/tiles dropped, heavy kit roof parts swapped).
- **Kit sources:** Medieval Village MegaKit (`Wall_*`, `Roof_RoundTiles_4x6`, `Roof_Front_Brick4`, `DoorFrame_Round_WoodDark`, `Window_Wide_Round1`, `WindowShutters_Wide_Round_Closed`) + Fantasy Props MegaKit (Workbench, Anvil, Crate_Wooden, Cauldron, Torch_Metal, Shield_Wooden) + custom bevelled geometry on top. `Roof_Tower_RoundTiles` (4 024 tris) was avoided; `Door_4_Round` (1 228 tris) replaced by an iron-banded plank door (~80 tris).
- **Regions:** `region_tag: "DWARF_VILLAGE"` for shrine + props (site belongs in the **SUNLIT_WILDS** ring, `game_config.json → world.biome_rings[0]`, 45–250 m; `DWARF_VILLAGE` is not a config biome id — use it as a POI/site tag), `region_tag: "FRONTIER_OUTPOST"` for outposts (place at biome borders: SUNLIT_WILDS/BASALT_CANYONS etc.).
- **Outpost swap contract:** `broken` and `rebuilt` share pivot (ground centre of lot), lot (±3.3 m incl. roof/ladder overhang), collider table (checked by validator), LOD1 distance (45 m). Geometry bounds: watchpost rebuilt `[-2.82..3.00, 0..9.90, -2.80..3.18]`, broken `[-2.81..3.05, 0..4.80, -2.58..3.2]`; depot rebuilt `[-3.1..3.1, 0..4.95, -2.70..2.80]`, broken similar; signal post within ±2.95.
- **Validator** `validate_f1.mjs`: metadata presence, LOD0/LOD1 tri counts vs metadata, single material/zero textures, roughness range, pivot at ground (`|min y| ≤ 0.01`), bounds/height vs metadata, colliders, scene references LOD0+LOD1+colliders, outpost parity, then `verify-glb --profile vcol` on the whole folder. Writes `validation_report.json` + per-asset `<id>_validation.json`. Currently **197/197 pass**.

## 3. Qwen — where to edit (shape + material steps only)

Edit `lib_f1.mjs` (`P` palette, `kitColor`, `addLantern`, `addBannerPost`, `addRuneStone`, `addStoneRun`, `kitLodSwap`) and the `build*` composition functions in `build_props.mjs` / `build_outposts.mjs`. Re-run builders + validator: splits, LODs, scenes, colliders, metadata and budgets regenerate.
**Do NOT touch:** `emitVariant`, `writeMeta`, `tscn`, `readVcolTriangles`, the `*_COLS` collider tables, `WO_*` lot bounds, the `broken/rebuilt` state names, `verify-glb`/gltfpack calls.

### What to focus on (weak points right now)
1. **No renders yet** — render each asset from quad/iso first; watch the bell-cote slabs on `dwarf_shrine` (rotated ±38° about Z; check they meet cleanly at the ridge and the bell hangs below them) and the broken outpost heaps (collapsed roof slabs on watchpost/depot are rough stacked boxes — restyle as broken rafters + tile shards).
2. **Palette/lighting:** stone blocks are `P.stone[]` grey-beige; push warm lichen/moss on north faces, grime at the base; lantern glass `P.lamp`/`P.wallCore` warm amber, aether crystals `P.aether`/`P.rune` cyan — check they read in studio light (currently vertex colour only, no emissive; an emissive second material for lantern/crystal primitives like gate `wolf_mutated`'s glow primitive is a possible upgrade if Josef approves, but keep `--profile vcol`).
3. **Dwarf-short proportions:** watchpost platform is at 4.9 m — fine for humans; dwarf village may want the ladder/platform slightly lower and chunkier handrails. Shrine door 2.12 m tall could go to ~1.9 m for dwarf scale.
4. **Banner cloth** is a flat quad with two faces — add ripple triangles or a centre fold; emblem diamonds are simple tris.
5. **Broken states:** add more story — charred beam ends, scattered tiles, torn cloth, a snapped wheel on the depot; the depot's back wall breach is currently two plain boxes.

## 4. For the afternoon pass
See `HANDOFF.md` → "FOR THE AFTERNOON PASS" (ruined church recipe, village assembly + swap-in plots, `VILLAGE_LAYOUTS.md`). Helpers ready: `readVcolTriangles`, `kitLodSwap`, `addStoneRun`, `addRubble`, `addRuneStone`, `xfPoint`, `xfBox`, `tscn`, `emitVariant`.

## 5. Qwen visual pass (Wave 1) — what changed
See `QWEN_NOTES.md` (palette hexes, fatal fixes, per-outpost collapse/repair story + continuity PASS, remaining weak spots) and `log.md` (round log).
Summary: inverted watchpost/depot roofs and kitLodSwap roof slabs re-signed; banner/pennant/rune faces made double-sided with ripple + layered emblem; rune caps follow lean; signal-broken floaters removed; broken roof heaps restyled as structural debris (leaning section + battens + shards + splinters); depot breach jagged; repair scars/patches added so broken↔rebuilt reads as one structure; palette deepened to weathered stone/wood/brick-red with per-vertex kit repaint (mortar courses, grime, mottle, desaturated moss); top-face/chamfer grading kills studio-light wash; well shingles sit on slopes + fascia + moss; shrine back gable framed + proud bricks. New helpers `gradeKit`, `xfMerge` in lib_f1.mjs. Contracts (colliders, lots, LOD distances, budgets, writers, gltfpack) unchanged; validator 197/197, verify-glb 22/22.

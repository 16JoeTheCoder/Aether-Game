# PICKUP — f2-world-b (DeepSeek W4 Wave 1 + DeepSeek V4.1 Flash Wave 2 — COMPLETE)

Branch `pass2/f2-world-b`, worktree `/home/main/Documents/Aether-Game-worktrees/f2-world-b`.
Validator **PASS 707/707** (432 Wave 1 baseline checks preserved + 275 Wave 2 checks), `verify-glb --profile vcol` **36/36 PASS**.

## Wave 2 (CURRENT) — static world objects + dwarf props & beast nests — ALL 7 DONE
Each has builder (`build_<id>.mjs`), layer-1 dir `assets/models/pairs/f2-world-b/<id>/`, Godot dir
`aether/assets/models/pairs/f2-world-b/<id>/` (`_lod0.glb`, `_lod1.glb`, `.import`, `.tscn`, `<id>.json`,
`<id>_validation.json`), LOD0 + LOD1 quad renders in `renders/`, entry in `log.md`, full table + weaknesses in
`QWEN_NOTES.md`, contract addendum in `decision.md` §7. Shared helper: `lib_props.mjs` (additive; Wave 1 untouched).

| Asset | Kind / Region | LOD0 tris | Budget | LOD1 | Height | Bounds X×Z | Colliders | Mats (glow) | Renders | Commit |
| :--- | :--- | ---: | ---: | ---: | ---: | :--- | ---: | :--- | :--- | :--- |
| rock_arch | world_object / SUNLIT_WILDS | 10456 | 12000 | 1424 | 9.50 m | 13.7 × 6.2 m | 4 | vcol | `rock_arch_quad.png`, `rock_arch_lod1_quad.png` (--vcol) | see git log |
| giant_roots | world_object / SUNLIT_WILDS | 5645 | 8000 | 679 | 4.47 m | 9.3 × 8.7 m | 3 | vcol | `giant_roots_quad.png`, `giant_roots_lod1_quad.png` (--vcol) | see git log |
| crystal_field | world_object / CRYSTAL_HIGHLANDS | 4644 | 5000 | 752 | 4.29 m | 5.8 × 5.3 m | 2 | vcol+glow [0.45,0.86,1.0] | `crystal_field_quad.png`, `crystal_field_lod1_quad.png` (no --vcol) | see git log |
| campsite | world_object / any | 5873 | 6000 | 1028 | 2.50 m | 6.2 × 6.7 m | 4 | vcol+glow [1.0,0.62,0.28] | `campsite_quad.png`, `campsite_lod1_quad.png` (no --vcol) | see git log |
| beast_nest | world_object / SUNLIT_WILDS | 3782 | 4000 | 1029 | 0.76 m | 4.6 × 4.5 m | 1 | vcol | `beast_nest_quad.png`, `beast_nest_lod1_quad.png` (--vcol) | see git log |
| bone_pile | world_object / BASALT_CANYONS | 2393 | 2500 | 631 | 1.27 m | 3.8 × 2.8 m | 1 | vcol | `bone_pile_quad.png`, `bone_pile_lod1_quad.png` (--vcol) | see git log |
| dwarf_workbench | prop / BASALT_CANYONS | 3327 | 3500 | 667 | 1.91 m | 4.0 × 2.0 m | 2 | vcol+glow [0.45,0.86,1.0] | `dwarf_workbench_quad.png`, `dwarf_workbench_lod1_quad.png` (no --vcol) | see git log |

- All 14 renders inspected (verify-png 14/14 VALID, 1280×800 truecolor). Colliders/metadata in each `<id>.json`; placement
  notes + remaining weaknesses in `QWEN_NOTES.md` (Wave 2 section).
- Rebuild: `node assets/tools/asset-pipeline/pairs/f2-world-b/build_<id>.mjs` (all 7 have a working Linux+Windows CLI
  guard — no importer needed). Then `godot --headless --path aether --import`, `node .../validate_world.mjs` (707/707),
  `node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol aether/assets/models/pairs/f2-world-b` (36/36).
- Not wired into `asset_catalog.json` / `warmup.gd` / world scatter (out of scope for this pair; merge agent to register 7 ids).
- Tree clean except untracked reference `deepseek.md` / `qwen.md` (never commit).

---

# PICKUP — f2-world-b (DeepSeek W4 visual wrap-up, Wave 1 — COMPLETE)

Branch `pass2/f2-world-b`, HEAD after this doc commit (pushed). Worktree `/home/main/Documents/Aether-Game-worktrees/f2-world-b`.
STATUS: **ALL 12 scope items DONE + committed + pushed + visually inspected.** Validator 432/432 PASS, verify-glb 22/22 PASS.

## Completed (each with fresh committed render in `renders/` + PASS entry in `log.md`)
| Item | LOD0 tris | LOD1 | Render | Commit |
| :--- | ---: | ---: | :--- | :--- |
| lair_easy (Qwen, kept) | 7210/15000 | 672 | `lair_easy_quad.png` | `a14cd6f` |
| lair_hard | 29254/30000 | 3840 | `lair_hard_quad.png` | `6fbb156` |
| lair_deadly | 20597/60000 | 2860 | `lair_deadly_quad.png` | `08a73f2` |
| lm_basalt_canyons | 9323/22000 | 1203 | `lm_basalt_canyons_quad.png` | `354bbe7` |
| lm_crystal_highlands | 5664/16000 | 699 | `lm_crystal_highlands_quad.png` | `369abea` |
| lm_sunlit_wilds | 15148/30000 | 1322 | `lm_sunlit_wilds_quad.png` | `159f81e` |
| lm_ash_rift | 8056/22000 | 1457 | `lm_ash_rift_quad.png` | `7d910d3` |
| waypoint_light_pillar | 5790/9000 | 1108 | `waypoint_light_pillar_quad.png` | `bad6b35` |
| bridge_stone_arch | 19896/20000 | 1976 | `bridge_stone_arch_quad.png` | `d63f413` |
| bridge_timber_rope | 13424/14000 | 632 | `bridge_timber_rope_quad.png` | `6bc4f92` |
| well | 8893/9000 | 808 | `well_quad.png` | `f563ef4` |
| icons + boss_portraits | — | — | `icons_sheet.png`, `icon_*.png`, `boss_portrait_*_card.png` | `594f0e6` |

All colliders unchanged (25/20/6/5/8/5/6/21/12/4), deck profiles untouched, ids/region tags/boss slots untouched, vcol contract intact (2-material cap, no textures, gltfpack `-noq -kn -km -si R`). Render notes: lairs/landmarks/pillar rendered WITHOUT `--vcol`; bridges + well WITH `--vcol`.

## Key fixes / continuity notes
- lm_ash_rift: glow rune bars were never tilted with the 7° blade (floating in side view) — all local glow now tilt-locked; chains clearance-checked against the blade cross-section.
- well: DeepSeek roof slopes used the inverted addBox basis sign (V-shaped roof + mismatched shingles) and the ridge beam ran along X across the gable; rebuilt as a proper gable with Z ridge beam, rafters, flush lapped shingle rows, ridge cap + finials. Shingle float bug gone.
- lm_basalt_canyons: fallen-drums rotate-hack replaced with an exact flush lying-drum transform (hex vertex down, 4% embed).
- lair_hard / lair_deadly: full shape regeneration (fractured split basalt masonry, cracked-edged walls; violet obsidian teeth + glow seams/fissures/veins/beaded chains).
- waypoint: opaque emissive rod → vcol graded tapered light sheath (white-cyan → cyan → deep blue → pale) around thin emissive filament core + star rays/motes.
- icons: layered SVG pictograms, church opacity-0.001 rect deleted. portraits: real composed emblem PNG + matched vector SVG cards; manifest keeps `placeholder: true` (validator-enforced field, do not remove).

## Remaining weaknesses (acceptable, future polish only)
- lair_easy berms still blobby from 250 m; moss caps flat top-down.
- lair_hard wall is dense at 29.2k/30k (no headroom for more).
- bridge_stone_arch at 19.9k/20k budget; LOD1 is coarse for the arch ring.
- bridge_timber_rope / well LOD1 are simplified (no shingles/rope braid).
- portraits SVG `<text>` not rendered by Godot's SVG loader (renders in browsers/Inkscape); PNG cards are font-free by design.
- No gameplay wiring / catalog / warmup changes (out of scope for this pair).

## Rebuild / validate commands (cwd = worktree root)
```
node assets/tools/asset-pipeline/pairs/f2-world-b/build_lairs.mjs all|easy|hard|deadly
node assets/tools/asset-pipeline/pairs/f2-world-b/build_landmarks.mjs all|wilds|canyons|crystal|ash|waypoint
node assets/tools/asset-pipeline/pairs/f2-world-b/build_structures.mjs all|stone|timber|well
node assets/tools/asset-pipeline/pairs/f2-world-b/build_icons.mjs
godot --headless --path aether --import
node assets/tools/asset-pipeline/pairs/f2-world-b/validate_world.mjs      # PASS 432/432
node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol aether/assets/models/pairs/f2-world-b
```
Note: on Linux the builders' CLI guard (`import.meta.url === file:///...`) does not fire due to the extra slash; run via a tiny importer script calling exported `run(which)` / `buildIcons()` / `buildPortraits()` (see /tmp/run_f2.mjs pattern) or use the Node API.
Tree clean except untracked reference `deepseek.md` / `qwen.md` (never commit).

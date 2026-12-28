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

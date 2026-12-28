# PICKUP — f1-world-a (Qwen Q5 visual pass + DeepSeek W4 polish + afternoon F pieces)

Branch `pass2/f1-world-a`, HEAD after this commit (pushed). Worktree `/home/main/Documents/Aether-Game-worktrees/f1-world-a`.
STATUS: **COMPLETE** — 8 Wave-1 assets polished + deferred F pieces (`ruined_church`, `village_dwarf`) delivered, inspected, pushed.
Validator `node assets/tools/asset-pipeline/pairs/f1-world-a/validate_f1.mjs` = **259/259 PASS**; verify-glb `--profile vcol aether/assets/models/pairs/f1-world-a` = **26/26 PASS**.

## Scripts (cwd = worktree root)
```
node assets/tools/asset-pipeline/pairs/f1-world-a/build_props.mjs      # dwarf_shrine + 4 props
node assets/tools/asset-pipeline/pairs/f1-world-a/build_outposts.mjs    # 3 outposts x broken/rebuilt
node assets/tools/asset-pipeline/pairs/f1-world-a/build_church.mjs     # ruined_church landmark (30k budget)
node assets/tools/asset-pipeline/pairs/f1-world-a/build_village.mjs    # village_dwarf layout + baked proof + VILLAGE_LAYOUTS.md
godot --headless --path aether --import
node assets/tools/asset-pipeline/pairs/f1-world-a/validate_f1.mjs
node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol aether/assets/models/pairs/f1-world-a
```

## Assets (LOD0 / LOD1 tris)
- `dwarf_shrine` 14857/3141 (K=bell-cote rebuilt frame/braces/tile courses/bargeboards/twin finials; 6 larger moss cushions)
- `prop_lantern_post` 708/110 · `prop_banner_post` 284/106 · `prop_well` 2300/524 · `prop_barricade` 570/96
- `outpost_watchpost` broken 4324/602 · rebuilt 8948/1022; `outpost_supply_depot` broken 4314/840 · rebuilt 11924/1128 (76 headroom); `outpost_signal_post` broken 3286/736 · rebuilt 3124/984
- `ruined_church` (landmark, DWARF_VILLAGE, state `ruined`) **29933/4483**, h 14.42 m, 8 colliders — `renders/ruined_church_quad.png`, `renders/ruined_church_lod1_quad.png` inspected.
- `village_dwarf` (layout, DWARF_VILLAGE): 22 instances, 60 merged colliders, **146 114/150 000 tris incl. LODs** — `aether/assets/models/pairs/f1-world-a/village_dwarf/village_dwarf.{tscn,json}` + baked proof GLBs + `aether/assets/models/pairs/f1-world-a/VILLAGE_LAYOUTS.md`; renders `village_dwarf_quad.png`, `village_dwarf_lod1_quad.png` inspected.

## Renders (all `--vcol --camera quad`)
`renders/`: 12 Wave-1 PNGs (shrine quad + side_diag, 4 props, 6 outpost states) + `ruined_church_quad.png`, `ruined_church_lod1_quad.png`, `village_dwarf_quad.png`, `village_dwarf_lod1_quad.png` — all inspected; verify-png VALID on the 4 new ones.

## Notes / accepted weaknesses
- `ruined_church` budget 29933/30000 (tight); tower/nave walls still read smooth kit panels between brick-patch clusters (kit panel geometry is low-tri); sagging roof bay is a simplified two-plane wedge; aether crystals visible only from the +X collapsed side / inside apse.
- `village_dwarf`: layout intentionally has no terrain/road mesh (ground plane cleared by coordinates); baked proof GLB has 146 107 tris vs 146 114 instance sum because ColourMesh skips 7 degenerate tris in depot_rebuilt LOD0; gate house_01 checkpoint GLBs are referenced by stable `res://` paths (Qwen/gate branch may regenerate them later; rebuild village only if scene paths or tri budgets change). Swap-in plots A/B/C are reserved only — pairs a2/b1/b2/c1/c2 assets not present in this worktree.
- All 8 Wave-1 assets: earlier accepted weaknesses remain (no emissive material; LOD1 simplified by design; glow palette lowered to stop studio-key clipping).
- `deepseek.md` / `qwen.md` untracked reference files — never commit.

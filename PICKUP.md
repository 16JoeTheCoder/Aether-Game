# PICKUP — f1-world-a (Qwen Q5 visual pass, Wave 1)

Branch `pass2/f1-world-a`, HEAD `aef3fde` (pushed). Worktree `C:\Users\Josef\Documents\Aether-Game-worktrees\f1-world-a`.
DONE (committed + pushed, per asset): dwarf_shrine, prop_lantern_post, prop_banner_post, prop_well,
prop_barricade, outpost_watchpost / outpost_supply_depot / outpost_signal_post (broken+rebuilt each).
All 11 states rendered (`--vcol` quad) + shrine side diag = 12 PNGs in `assets/tools/asset-pipeline/pairs/f1-world-a/renders/`, all inspected.
Validator `node assets/tools/asset-pipeline/pairs/f1-world-a/validate_f1.mjs` = 197/197 PASS.
`node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol aether/assets/models/pairs/f1-world-a` = 22/22 PASS.
Rebuild: `node assets/tools/asset-pipeline/pairs/f1-world-a/build_props.mjs` then `build_outposts.mjs` (cwd = worktree root), then `godot --headless --path aether --import`.
Fixes: inverted watchpost/depot roofs + kitLodSwap signs; single-sided banners/pennants/runes; signal-broken floaters;
paper-slab collapse heaps → structural debris; jagged depot breach; repair scars/patches for broken↔rebuilt continuity
(story + continuity PASS per outpost in `pairs/f1-world-a/QWEN_NOTES.md`); weathered palette + per-vertex kit repaint
(`gradeKit`), top-face/chamfer grading; well shingles seated + fascia + moss; shrine back-gable framing + proud bricks.
Tri counts LOD0/LOD1: shrine 13759/3141; lantern 708/110; banner 284/106; well 2300/524; barricade 570/96;
watchpost 4324/602 + 8948/878; depot 4314/804 + 11968/1056; signal 3286/736 + 3124/924. All under budget.
UNCOMMITTED WIP: none (tree clean except `qwen.md`, which must NEVER be committed).
NEXT ACTIONS (afternoon pass, not mine): `ruined_church` + `village_dwarf` layout per HANDOFF.md "FOR THE AFTERNOON PASS";
do NOT build them in this wave. If polishing f1 further: depot_rebuilt has only 32 tris headroom (11968/12000) — remove before adding.
FORBIDDEN SYMBOLS: `emitVariant`, `writeMeta`, `tscn`, `readVcolTriangles`, `*_COLS`, `WO_*`/lot bounds, state names,
verify-glb/gltfpack calls (decision.md §3). Shape/material steps only.
POLISH PASS DONE (DeepSeek W4): bell-cote rebuilt (timber frame/braces/bell rope/tile courses/eave lips/bargeboards/ridge cap/twin finials;
LOD1 keeps slabs+ridge); shrine moss pads 6 larger irregular cushions + satellite lobes; rebuilt LOD1 upgraded
(watchpost 878→1022, depot 1056→1128, signal 924→984; LOD1 quads spot-checked); depot rebuilt 3→2 tarp ropes
(11924/12000, 76 tris headroom); glow palette toned down to stop studio-key white clipping (lamp/lampCore/aether/rune).
All 12 renders re-inspected, validator 197/197, verify-glb 22/22.
REMAINING DEFECTS (accepted): bell-cote is small at far distance; LOD1 still simplified vs LOD0 by design; no emissive material
(vcol contract); broken-state LOD1 mirrors rebuilt LOD1 counts except simple base swaps.
Viewer note: studio key 2.2 + rim 0.7 + ambient 0.55 filmic lifts lit faces ~2.5-3x; judge matte tones from pixel samples, not thumbnails.
If import seems stale: touch the pair GLBs (`LastWriteTime = Get-Date`) then re-run headless import.

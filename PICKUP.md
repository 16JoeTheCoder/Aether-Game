# PICKUP — f2-world-b (Qwen Q5 visual pass, Wave 1 — PARTIAL, wrap-up order)

Branch `pass2/f2-world-b`, HEAD `9c19370` (pushed). Worktree `C:\Users\Josef\Documents\Aether-Game-worktrees\f2-world-b`.
DONE + committed: `lair_easy` visual pass (seated trilithon lintels — were floating at y 4.25; berm rock
outcrops + terrace steps; moss graded moss→earth; den wedge arch + hide awning; skull totems + socket eyes;
teepee bonfire logs + bigger ember glow; grass tufts; desaturated gold-green/warm-grey palette).
Tris 7210/15000 LOD0, 672 LOD1, 16 colliders unchanged. Validator 432/432 PASS; verify-glb 2/2 (lair_easy).
Render `renders/lair_easy_quad.png` (no --vcol) inspected. Details + palette hexes: `pairs/f2-world-b/QWEN_NOTES.md`.
Also committed: baseline quad renders of the other 10 assets (capture evidence ONLY, not visually finished).
UNCOMMITTED WIP: none (tree clean except `qwen.md`, never commit it).
NEXT ACTIONS (in order, per decision.md §5 weak list):
1 lair_hard boxy wall blocks → fractured/angled basalt + chips (18k tris headroom);
2 lair_deadly obsidian purple/edge highlights + wilder asymmetric teeth + glow contrast in cracks;
3 lm_basalt_canyons chips/fractures/terracing + check fallen drums sit flush;
4 lm_crystal_highlands secondary facets/base clusters + glow-vs-vcol brightness contrast;
5 lm_sunlit_wilds leaf plates/bark tiers; 6 lm_ash_rift fuller geometry/edge wear/chain-clip check;
7 waypoint_light_pillar taper + vertical gradation (beam reads opaque rod; no alpha in this pipeline);
8 bridge_stone_arch per-stone variation/mortar/walkway wear; 9 bridge_timber_rope lean check + rope sag/thickness + plank grain;
10 well shingle float check up close; 11 icons layered pictograms (delete church opacity-0.001 rect);
12 boss_portraits placeholder cards → real emblem art via build_icons.mjs BOSSES[].draw + SVG template (keep manifest ids).
COMMANDS (cwd = worktree root): node assets/tools/asset-pipeline/pairs/f2-world-b/build_lairs.mjs all|easy|hard|deadly;
build_landmarks.mjs all|wilds|canyons|crystal|ash|waypoint; build_structures.mjs all|stone|timber|well; build_icons.mjs;
then godot --headless --path aether --import; node .../validate_world.mjs (must print PASS 432/432);
node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol aether/assets/models/pairs/f2-world-b;
renders: godot --path aether res://tools/viewer.tscn -- --model res://assets/models/pairs/f2-world-b/<id>/<id>_lod0.glb --camera quad --out <abs>.png
(add --vcol ONLY for bridge_stone_arch, bridge_timber_rope, well; lairs/landmarks/pillar keep native emissive).
FORBIDDEN SYMBOLS: decision.md §5 — return shape {vcol,glow,colliders}, collider arrays/labels, STONE_ARCH/TIMBER_BRIDGE
deck profiles, emitAsset wiring, world_vcol roughness 0.8/white factor/metallic 0, 2-material cap, gltfpack flags,
validator thresholds, asset ids/region tags/boss slots. Edit palettes + build*/lib_world helpers (keep signatures) only.
REMAINING DEFECTS: all §5 weak-list items above untouched; lair_easy berms still blobby at 250 m, moss caps flat from top.
If import seems stale: touch pair GLBs (LastWriteTime = Get-Date) then re-run headless import. Never delete aether\.godot.

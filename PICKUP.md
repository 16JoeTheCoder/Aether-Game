# PICKUP — e1-dwarves worktree (branch pass1/e1-dwarves)

Read ONLY: this file + `assets/tools/asset-pipeline/pairs/e1-dwarves/decision.md` +
`QWEN_NOTES.md` (same dir). Everything else is here.

## State (Qwen visual pass, 2026-12-28)
- Round-1 baselines (quad + LOD2 + 12 strips/look) rendered and inspected for all 6 looks.
- Fixed pre-inspection: `mirror(0)` whole-bolt duplication (miner/guard slivers), ground-contact
  `CLIP_LIFT` pose deltas (idle −5 cm … cower −35 cm dips → ≤2 cm loops, ≤8 cm stride worst frame).
- Fixed round 2 (built, 522/522 PASS, renders PENDING): clavicle-skinned shoulder wraps moved to
  upperarm (floating pauldron shards at head height in idle), miner tunic paint de-bleached
  (k 5.2→3.0, base 0.44→0.34), elder/matron/farmer shawls reshaped to sloped-hem drapes, smith
  goggles lowered to brow, guard crest moved to a crown ridge, elder beard braid grooves, farmer
  apron halter straps + hem band.
- `probe_pose.mjs` (numeric ground-contact audit) + `render_dwarves.mjs` (quad/LOD2/strips) added.

## NEXT
1. After the gate worktree's creature render chain finishes (one Godot at a time globally):
   `godot --headless --path aether --import` here, then
   `node assets/tools/asset-pipeline/pairs/e1-dwarves/render_dwarves.mjs all` (round-2 renders).
2. Inspect EVERY PNG (6 quads + 6 LOD2 quads + 72 strips). Round-3 fixes if needed (≤3 rounds/look):
   watch smith mudiness, elder beard/shawl read, matron collar, 60 m silhouettes on LOD2 quads.
3. `validate_dwarves.mjs` (522/522) + `verify-glb.mjs --profile vcol aether/assets/models/pairs/e1-dwarves`
   after any rebuild; re-render changed looks; log.md PASS/FAIL per look; QWEN_NOTES update.
4. Commit+push PER LOOK (build_dwarves.mjs/lib_dwarves.mjs ride with the first look commit; then
   GLBs/scenes/metadata/.import/renders/notes per look). Keep this file current; tree clean
   (only untracked deepseek.md/qwen.md).

## Commands (cwd = worktree root)
node assets/tools/asset-pipeline/pairs/e1-dwarves/build_dwarves.mjs [--only <look>]
godot --headless --path aether --import
node assets/tools/asset-pipeline/pairs/e1-dwarves/validate_dwarves.mjs
node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol aether/assets/models/pairs/e1-dwarves
node assets/tools/asset-pipeline/pairs/e1-dwarves/render_dwarves.mjs all [--looks a,b] [--only clip]
node assets/tools/asset-pipeline/pairs/e1-dwarves/probe_pose.mjs dwarf_<look> idle,cower,...

## Forbidden
Layout/footprints, colliders, CUTS/REGIONS/splits, skinning/LBS math, LOD logic, metadata/scene
writers, validator thresholds, budgets (12k/look), gltfpack flags, sync/emit. Shape/material/
pose-delta steps only (PROFILES warp untouched). Never commit qwen.md/deepseek.md; never run
Godot in the main checkout.

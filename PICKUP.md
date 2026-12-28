# PICKUP — gate worktree (branch gate/house-wolf)

Read ONLY: this file + `assets/tools/asset-pipeline/gate/decision.md` §5 + `gate/LEAD_REVIEW.md`
+ `gate/QWEN_NOTES.md` + `pairs/d-creatures/log.md`. Everything else is here.

## State (Qwen visual pass, 2026-12-28)
- **gate pair DONE + PUSHED**: house_01 `3eaf838`, wolf_mutated `330226a`. All 24 final renders
  inspected, PASS at peak bar; validate_gate 190/190, verify-glb vcol 12/12.
- d-creatures: fix iteration 3 built (caps v3 hidden in body mass, crystal ramps v3 saturated).
  748/748 + 48/48 vcol PASS. Final renders (`creatures_render4.log`) in background chain, then
  e1 import + round-2 dwarf renders. Inspection + per-species commits still to do.
- e1-dwarves (other worktree): round-2 fixes built, 522/522; renders pending in same chain.

## NEXT (in order)
1. When the background chain finishes: inspect EVERY final creature PNG (12 stages × quad/lod1/
   dismembered + 9 strips) and every dwarf PNG (6 × quad/lod2 + 12 strips). Fix only if a fatal
   remains (creature fix iterations already 3/3 — anything left is a documented weakness).
2. Fill pairs/d-creatures/log.md PASS/FAIL per stage; commit+push per species (bull, stag, fox,
   husky — script rides with bull) including GLBs/scenes/metadata/.import/renders/notes; keep this
   file current.
3. e1-dwarves worktree: its PICKUP.md; inspect round-2 renders, ≤3 fix iterations/look, commit per
   look, push.
4. Final report: per worktree assets/changes/tris/validators/render lists/weaknesses/HEAD hashes.

## Commands (cwd = worktree root)
node assets/tools/asset-pipeline/gate/build_house_01.mjs
node assets/tools/asset-pipeline/gate/build_wolf_mutated.mjs
node assets/tools/asset-pipeline/pairs/d-creatures/build_creature.mjs --species all
godot --headless --path aether --import
node assets/tools/asset-pipeline/gate/validate_gate.mjs
node assets/tools/asset-pipeline/pairs/d-creatures/validate_creatures.mjs
node assets/tools/asset-pipeline/gate/render_gate.mjs all
node assets/tools/asset-pipeline/pairs/d-creatures/render_creatures.mjs all

## Forbidden (decision.md §5 authoritative)
Layout/footprints/pivot math, colliders/clearance, CUTS/REGIONS/split tables, skinning/LBS, LOD
logic (content composition per wolf precedent only), metadata/scene writers, validator thresholds,
budgets (house 15k / animal 15k), gltfpack flags, sync/emit. Shape/material/pose-delta steps only.
vcol contract except documented emissive (wolf + creatures render WITHOUT --vcol).
Never commit qwen.md/deepseek.md; push per asset; tree clean. Never run Godot in the main checkout.

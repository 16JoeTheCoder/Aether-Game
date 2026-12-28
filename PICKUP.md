# PICKUP — gate worktree (branch gate/house-wolf)

Read ONLY: this file + `assets/tools/asset-pipeline/gate/decision.md` §5 + `gate/LEAD_REVIEW.md`
+ `gate/QWEN_NOTES.md` + `pairs/d-creatures/log.md`. Everything else is here.

## State (Qwen visual pass, 2026-12-28)
- house_01: rounds 2–3 fixes built (destroyed chimney stump, lower dressed stubs, second fallen
  roof plane on props, ash bed + sooty rubble, streaks/brick cores). 12 508/15 000 tris destroyed.
- wolf_mutated: stalk tail low (Tail1–8 deltas), flank rust push. 5048 tris.
- d-creatures: round-3 fixes built (caps v2 hidden, stag antlers welded at 70%, saturated crystal
  ramps + trimmed emissive, fur 3-tone, LOD1 keeps glow+antlers). All 12 stages rebuilt.
- Validators last run: gate 190/190, creatures 748/748, verify-glb vcol 12/12 (gate).
- Renders: gate round-3 + creatures round-3 + e1 baseline pending in background chain
  (`render_gate.mjs all && render_creatures.mjs all && e1 import && render_dwarves.mjs all`).
  Round-2 gate renders inspected; round-3 inspection + PASS/FAIL + commits still to do.

## NEXT (in order)
1. When chain finishes: gate import already done pre-chain? NO — re-run
   `godot --headless --path aether --import` (gate) AFTER chain (round-3 GLBs rebuilt mid-chain),
   then `validate_gate.mjs` (190/190) + `validate_creatures.mjs` (748/748) + verify-glb vcol gate dirs.
2. Re-render gate (`render_gate.mjs all`) + creatures (`render_creatures.mjs all`) from final GLBs;
   inspect EVERY PNG (house 4 states quad/iso + lod1 iso; wolf quad/iso/side/lod1/dismembered/limbs +
   9 strips; creatures 12 × quad/lod1/dismembered + 9 strips).
3. Fill log.md PASS/FAIL per asset (gate/log.md addendum, pairs/d-creatures/log.md), QWEN_NOTES,
   continuity notes; commit+push per asset (house, wolf, then 12 creature stages or per species);
   keep this file current.
4. Then e1-dwarves worktree: its PICKUP.md; baseline renders land from the chain; fix weak list
   (bolts authored-not-bolted, palettes, silhouettes), ≤3 rounds/look, commit per look.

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

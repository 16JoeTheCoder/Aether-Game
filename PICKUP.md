# PICKUP — gate worktree (branch gate/house-wolf)

Read ONLY: this file + `assets/tools/asset-pipeline/gate/decision.md` §5 + `gate/LEAD_REVIEW.md`
+ `gate/QWEN_NOTES.md` + `pairs/d-creatures/log.md`. Everything else is here.

## State (DeepSeek V4.1 Flash takeover pass, 2026-12-28)

- **house_01 destroyed rebuilt (FATAL fixed)** — commit `e7a5af5`. Route: grounded collapsed
  tile planes (`addGroundedRoofPlane`, 3 planes leaning 25–27° on stubs/rubble, red-brown tile
  rows + charred underside/rafters), wall height-field `stubH` frozen with kit triangles clipped
  and banded (no tombstone slabs), door laid flat, pointed upright posts removed for fallen
  timbers, chimney grounded + clipped, burnt rubble/plinth palettes (`burn: 1`), ash bed raised.
  `validate_gate.mjs` **190/190 PASS**, `verify-glb --profile vcol` house **9/9 PASS**;
  destroyed 14 136 / 4 542 tris; all 9 house renders re-rendered + inspected PASS.
- **d-creatures round 6 (DeepSeek takeover)** — built + validated: `validate_creatures.mjs`
  **748/748 PASS**, `verify-glb --profile vcol` crops **48/48 PASS**. Cut faces are now conformal
  gore/fur-rim caps (loop-projected head/tail, stump-sized leg ellipses), proof trunk grounded
  and rotated sideways with limbs lying flat; bull belly band/eyes/facets, deeper stag/fox
  crystal ramps + trimmed emissive, larger s1 crystals. Full `render_creatures.mjs all` re-render
  in progress (quads/LOD1/dismembered + 9 clip strips × 12 stages); quads/LOD1/dismembered
  inspected PASS, strips being inspected as they finish, then commit per species + push.

## NEXT (in order)
1. Wait for the running `render_creatures.mjs all` to finish; verify-png all renders; inspect
   clip strips (key clips at minimum: idle, stalk, howl, charge/knockdown) — strips geometry
   unchanged except re-render.
2. Stage by name (never `git add -A`, never `deepseek.md`/`qwen.md`) and commit per species
   (bull, stag, fox, husky — build_creature.mjs + validation_report.json ride with bull), then
   docs/PICKUP commit; `git push` origin gate/house-wolf; tree clean except those two files.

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

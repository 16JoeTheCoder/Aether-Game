# PICKUP — gate worktree (branch gate/house-wolf) · HEAD 792c66b

Read ONLY: this file + `assets/tools/asset-pipeline/gate/decision.md` §5 + `gate/LEAD_REVIEW.md`
+ `gate/QWEN_NOTES.md` + `pairs/d-creatures/decision.md` §5. Everything else is here.

## DONE (committed, validated)
- house_01 4 states + wolf_mutated rebuilt; destroyed pivot drift FIXED; `validate_gate.mjs`
  **190/190 PASS** (`792c66b`). Scripts: `gate/build_house_01.mjs`, `gate/build_wolf_mutated.mjs`.
- d-creatures: all 12 stage GLBs + limbs/dismembered + .import, `validate_creatures.mjs`
  **748/748 PASS** (`87c653e`). Script: `pairs/d-creatures/build_creature.mjs --species all`.
- Notes: QWEN_NOTES.md (palette/changes), LEAD_REVIEW.md (peak-bar orders).

## NOT DONE (your scope, in order)
1. List `assets/tools/asset-pipeline/gate/renders/` — only DeepSeek checkpoint renders exist.
   Render house_01 ×4 states quad `--vcol`; wolf quad + 9-clip frame strips (idle, stalk, run,
   howl, charge, pounce, hit, knockdown, death) **WITHOUT --vcol** (native emissive). Inspect ALL.
2. house_01 peak bar per LEAD_REVIEW: destroyed = collapsed roof planes leaning on stubs/rubble
   (NO triangular sails), graded sooty rubble, weathered red-brown roof, graded moss, real
   side-window frames. Wolf: mutation flush-placement at clip extremes, shaped gore caps.
3. d-creatures: quad per stage + 9-clip strips WITHOUT --vcol; fix floating/intersecting mutation
   pieces (horns/antlers/ears/tails), fur contrast, stage escalation s1→s2→s3 = same individual.
4. Continuity audits (states/stages as causal sequence) + collapse/mutation-story notes; log.md
   PASS/FAIL per asset; commit+push per asset; keep this PICKUP.md current.

## Commands (cwd = worktree root)
node assets\tools\asset-pipeline\gate\build_house_01.mjs
node assets\tools\asset-pipeline\gate\build_wolf_mutated.mjs
node assets\tools\asset-pipeline\pairs\d-creatures\build_creature.mjs --species all
godot --headless --path aether --import
node assets\tools\asset-pipeline\gate\validate_gate.mjs
node assets\tools\asset-pipeline\pairs\d-creatures\validate_creatures.mjs
godot --path aether res://tools/viewer.tscn -- --model res://assets/models/pairs/gate/house_01/house_01_intact_lod0.glb --camera quad --vcol --out <abs>.png
(wolf/creatures: same without --vcol; --clip <name> --time <sec> for strips)

## Forbidden (decision.md §5 is authoritative)
Layout/footprints/pivot math, colliders/clearance, CUTS/REGIONS/split tables, skinning/LBS, LOD
logic, metadata/scene writers, validator thresholds, budgets (house 15k / animal 15k), gltfpack
flags, sync/emit. Shape/material/pose-delta steps only. vcol contract except documented emissive.
Git by name via `& 'C:\Program Files\Git\cmd\git.exe'`; never commit qwen.md/deepseek.md; push per
asset; tree clean. Never run Godot in the main checkout. Then proceed to e1-dwarves (its PICKUP.md).

# PICKUP — e1-dwarves (for DeepSeek V4.1 Flash 1214 / next worker)

Read this file + `assets/tools/asset-pipeline/pairs/e1-dwarves/decision.md` (+ HANDOFF.md) only;
everything else you need is here. Branch `pass1/e1-dwarves`, HEAD `b92235c` (clean tree, pushed).
Work ONLY in this worktree: `C:\Users\Josef\Documents\Aether-Game-worktrees\e1-dwarves`.
Never run Godot in the main checkout `C:\Users\Josef\Documents\Aether-Game` (Josef's editor is open).

## DONE (committed)
- 6 looks built + numerically validated 522/522 (`validate_dwarves.mjs`): dwarf_miner, dwarf_smith,
  dwarf_elder, dwarf_guard, dwarf_farmer, dwarf_matron. LOD0 ~11.3k / LOD1 ~7.0k / LOD2 3.2–6.6k tris,
  65-joint UAL rig, 12 clips each, vcol 1 material roughness 0.8, `.import` sidecars present.
- NO visual pass has been done: only 2 temp spot-check quads (miner/guard idle), never committed.

## UNCOMMITTED
- Nothing. Tree clean (only untracked `qwen.md` — never commit it).

## NEXT actions (in order, per look)
1. `godot --headless --path aether --import` (once; from worktree root).
2. Baseline renders: quad per look + frame strips for all 12 clips (`idle walk run mine carry cower
   cheer repair talk attack hit death`; at least idle/walk/mine/cheer/cower/carry/repair full strips,
   4–6 samples each). Viewer: `godot --path aether res://tools/viewer.tscn -- --model
   res://assets/models/pairs/e1-dwarves/<id>/<id>_lod0.glb --clip <name> --time <sec> --camera quad
   --vcol --out <ABS png under pairs/e1-dwarves/renders/>`. USE `--vcol` (dwarves are vcol-only).
   Run captures SEQUENTIALLY. Open and LOOK at every PNG; log PASS/FAIL in pairs/e1-dwarves/log.md.
3. Fix defects in `pairs/e1-dwarves/build_dwarves.mjs` ONLY in: `PROFILES`, `PALETTES`, `LOOKS`
   (k/base cloth tones), `BOLTS.*` shapes/helpers (ring/panel/pouch/boss), pose/clip delta curves.
   Known weak list (qwen.md §5 + HANDOFF): stray slivers behind head/shoulder on miner+guard idle
   (ARM/HEAD wrap u-range or shoulder-guard second layer); colours picked blind — validate every
   look; beard cones/shawls/circlet/aprons/hats/pauldrons never rendered (check fit, shape them
   properly, not cones-bolted-on); guard pauldrons/breastplate may intersect Ranger collar (lift/t);
   idle crouch dips AABB ~7 cm (fix via pose delta, feet must stay grounded); pack texture softening
   21k→11k (recover crispness with shape/colour detail, NOT budget raises). Peak bar: each look
   distinct in silhouette AND palette; ≥3 tones per material family; worn bright metal edges;
   cloth fold shading; "passable" = FAIL, iterate ≤3 rounds per look.
4. Rebuild: `node tools/asset-pipeline/pairs/e1-dwarves/build_dwarves.mjs [--only <look>]`
   **cwd = `assets/`** (not worktree root). Then `godot --headless --path ../aether --import`
   (cwd assets/) or `--path aether` from root. Then `node tools/asset-pipeline/pairs/e1-dwarves/validate_dwarves.mjs`
   (cwd assets/, 522 checks) + `node tools/asset-pipeline/verify-glb.mjs --profile vcol
   ../aether/assets/models/pairs/e1-dwarves/<id>`. Re-render changed views, inspect, commit per look
   BY NAME (scripts, GLBs, .tscn, .json, .import, renders, log.md), push. Never `git add -A`.
5. Clip strips must show clean deformation, no parts drifting between clips (on-model check).

## FORBIDDEN (decision.md / HANDOFF.md)
`lib_dwarves.mjs` rig/clip writer (joint names, rest rotations, translation remap), the 65-joint rig,
clip table `CLIPS`, LOD ratios, budget target (12000), metadata schema, `validate_dwarves.mjs`,
`aether/scripts|scenes|tools`, `aether/data/asset_catalog.json`, other pairs' folders,
`assets/fresh untouched assets` (READ-ONLY). No gameplay code. Never merge to main.
Git: `& 'C:\Program Files\Git\cmd\git.exe'` (not on PATH). File-lock: wait 5 s, retry once.

## Render budget note
6 quads + 6×12 strips×4 frames ≈ 294 captures ≈ 50 min sequential. Plan time accordingly.

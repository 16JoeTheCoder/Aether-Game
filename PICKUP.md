# PICKUP — e1-dwarves worktree (branch pass1/e1-dwarves) · HEAD b92235c

Read ONLY: this file + `assets/tools/asset-pipeline/pairs/e1-dwarves/decision.md` §5 (+ §6
commands). Everything else is here. Untouched by Qwen — you do the full visual pass.

## DONE (DeepSeek backbone)
6 dwarf looks built, 12 clips each, LODs, colliders, metadata; `validate_dwarves.mjs` 522/522.

## NEXT (per look: miner, smith, elder, guard, farmer, matron)
1. Headless import once: `godot --headless --path aether --import`.
2. Baseline quad per look `--vcol` + frame strips for 12 clips (idle, walk, run, mine, carry,
   cower, cheer, repair, talk, attack, hit, death); at least idle/walk/mine/cheer/cower/carry/
   repair full strips (4–6 samples each). Inspect EVERY PNG.
3. Fix fatals: stray slivers behind head/shoulder (miner, guard idle); idle crouch dips AABB
   ~7 cm (pose delta curves are allowed edits); then weak list: beard cones/shawls/circlet/
   aprons/hats/pauldrons look authored not bolted-on; colours picked blind — validate every look;
   distinct silhouette + palette per look; pack texture softening 21k→11k recover via shape/colour.
4. Peak bar: ≥3-tone vcol grading (fur/hide/cloth/metal), silhouette at 60 m, no flat surfaces,
   "passable" = FAIL, ≤3 rounds per look. Budget 12k tris/look — delete hidden tris to make room.
5. Rebuild → import → validate → verify-glb --profile vcol → re-render → inspect → log.md
   PASS/FAIL → commit+push per look (scripts, GLBs, scenes, metadata, .import, renders, notes).
   Keep this PICKUP.md current; update decision.md or add QWEN_NOTES/DEEPSEEK_NOTES.md.

## Commands (cwd per decision.md §6; typically worktree root)
node assets\tools\asset-pipeline\pairs\e1-dwarves\build_dwarves.mjs [--only miner|smith|elder|guard|farmer|matron]
godot --headless --path aether --import
node assets\tools\asset-pipeline\pairs\e1-dwarves\validate_dwarves.mjs
node assets\tools\asset-pipeline\verify-glb.mjs --profile vcol aether\assets\models\pairs\e1-dwarves
godot --path aether res://tools/viewer.tscn -- --model res://assets/models/pairs/e1-dwarves/dwarf_miner/dwarf_miner_lod0.glb --camera quad --vcol --out <abs>.png
(--clip <name> --time <sec> for strips; verify exact GLB names in the asset folder)

## Forbidden (decision.md §5 authoritative)
Layout/footprints, colliders, CUTS/REGIONS/splits, skinning/LBS math, LOD logic, metadata/scene
writers, validator thresholds, budgets, gltfpack flags (`-noq -kn -km -si R`), sync/emit.
Shape/material/pose-delta steps only. Git by name via `& 'C:\Program Files\Git\cmd\git.exe'`;
never commit qwen.md/deepseek.md; push per asset; tree clean; never run Godot in main checkout.

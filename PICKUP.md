# PICKUP — e1-dwarves worktree (branch pass1/e1-dwarves)

Read ONLY: this file + `assets/tools/asset-pipeline/pairs/e1-dwarves/decision.md` +
`QWEN_NOTES.md` (same dir). Everything else is here.

## State (DeepSeek round-3 final visual pass, 2026-12-28) — COMPLETE, all 6 looks PASS
- Branch `pass1/e1-dwarves`; tree clean except untracked reference files `deepseek.md` / `qwen.md`.
- **All gates green:** `validate_dwarves.mjs` **522/522 PASS**, `verify-glb.mjs --profile vcol` **18/18 PASS**,
  84 renders regenerated (`renders/`: 6 quads + 6 LOD2 quads + 72 clip strips), all `verify-png.mjs` VALID.
- **Round-3 fixes:**
  - Fixed `qToM3` sign typo in `probe_pose.mjs` / `probe_shards.mjs` (old CLIP_LIFT had been tuned on bogus
    poses → idle/cower hovered, repair start dipped 23 cm). Replaced `CLIP_LIFT` with sampled per-clip lift
    tables + per-look repair/death scale; loops now sit on the floor (probe minY 0.000–0.018 m), run keeps
    stance/flight, repair/death ±0.005 m. Corrected shard probe reports no floating pieces.
  - Shoulder guards confirmed seated on shoulder caps (clavicle-skinned); stale round-2 renders replaced.
  - `dwarf_miner`: authored leather apron/vest front+back panels, straps + brass rivets, slate tunic,
    glove-painted hands + forearm cuffs, larger brass headlamp, leather/iron shoulder guards.
  - `dwarf_guard`: helm raised above the eye line + side/back skirt + red crest, shortened nasal bar,
    auburn beard, eyes/brows/mouth readable, two-tone warm-grey/cream breastplate (dark lower third,
    ridge, brass crest), warm-steel pauldrons.
  - `dwarf_smith`: charcoal shirt/trousers/gloves + buff-tan apron + brass buckles, gunmetal pauldrons.
  - `dwarf_matron`: two-tone warm off-white/darker-lower bodice, apron toned to warm cream, gold beard
    rings compact and flush inside the beard profile.
  - `dwarf_farmer` / `dwarf_elder`: geometry + palettes untouched (PASS preserved), only lift tables updated.
- Tris (lod0/lod1/lod2): miner 11300/7005/4503, smith 11296/7003/3842, elder 11295/7002/4033,
  guard 11297/7004/4730, farmer 11298/7003/3312, matron 11298/7003/4017.

## Remaining weaknesses (minor, non-blocking)
- Miner back apron panel reads as a flat rectangle in rear view.
- Guard/smith pauldrons are compact layered boxes rather than sculpted plates.
- Matron shawl collar wrap corners are slightly jagged; elder shoulder capelets still boxy up close.
- Death clip mid-fall samples can read ±2–5 cm from the floor (body in the air).

## Commands (cwd = worktree root)
node assets/tools/asset-pipeline/pairs/e1-dwarves/build_dwarves.mjs [--only <look>]
godot --headless --path aether --import
node assets/tools/asset-pipeline/pairs/e1-dwarves/validate_dwarves.mjs
node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol aether/assets/models/pairs/e1-dwarves
node assets/tools/asset-pipeline/pairs/e1-dwarves/render_dwarves.mjs all [--looks a,b] [--only clip]
node assets/tools/asset-pipeline/pairs/e1-dwarves/probe_pose.mjs dwarf_<look> idle,cower,...
node assets/tools/asset-pipeline/pairs/e1-dwarves/probe_shards.mjs dwarf_<look>

## Forbidden
Layout/footprints, colliders, CUTS/REGIONS/splits, skinning/LBS math, LOD logic, metadata/scene
writers, validator thresholds, budgets (12k/look), gltfpack flags, sync/emit. Shape/material/
pose-delta steps only (PROFILES warp untouched). Never commit qwen.md/deepseek.md; never run
Godot in the main checkout.

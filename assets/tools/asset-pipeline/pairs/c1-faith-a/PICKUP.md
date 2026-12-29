# PICKUP — Pair C (c1-faith-a) Wave 2

Branch `pass1/c1-faith-a`, worktree `Aether-Game-worktrees/c1-faith-a` (never touch the main checkout).

## State at hand-off
- Wave 1 (church, chapel, bell_tower): unchanged, validator still 440/440 on those three. `lib_faith.mjs` untouched in Wave 2.
- Wave 2 builders (run from `assets/`):
  ```
  node tools/asset-pipeline/pairs/c1-faith-a/build_crypt.mjs
  node tools/asset-pipeline/pairs/c1-faith-a/build_graveyard.mjs
  node tools/asset-pipeline/pairs/c1-faith-a/build_ruined_castle.mjs   # if present
  node tools/asset-pipeline/pairs/c1-faith-a/validate_faith.mjs
  ```
- Godot import after any geometry change: `godot --headless --path aether --import` (new `.glb.import` sidecars are committed by name).
- Renders: `renders/<id>_<state>_quad.png` (+ `_lod1_quad.png`), continuity strips `crypt_continuity_strip.png` (and `ruined_castle_continuity.png` if present). Renders are made sequentially with the non-headless viewer (`--camera quad --vcol`).

## Deliverables
- `crypt`: 4 states, LOD0 8 928–14 010, LOD1 336–1 382, 5–6 colliders, door +Z walkable.
- `graveyard`: single `ruined` state, 5 992 tris, LOD1 546, 3 wall colliders, gate path clear.
- `ruined_castle`: single `ruined` landmark ruin, 29 722 tris / LOD1 396, 8 colliders, renders + `ruined_castle_continuity_strip.png` (see `log.md` §8.3).
- Docs: `log.md` §8, `decision.md` §10, `COLLAPSE_STORY.md` §5–§7, `QWEN_NOTES.md`, this file.
- Validator: **676/676 checks PASS** (old Wave 1 440 unchanged; crypt + graveyard + ruined_castle added).

## Next
Optional looks pass (see `QWEN_NOTES.md`), or wire crypt/graveyard/ruined_castle into the world placement pass (out of scope here: no gameplay code, no catalog, no build pack touched).

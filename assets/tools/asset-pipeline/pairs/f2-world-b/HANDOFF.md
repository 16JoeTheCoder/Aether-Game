# HANDOFF — Pair F (World) Wave 1 part 2 (DeepSeek → Qwen / next worker)

Branch `pass2/f2-world-b` · worktree `C:\Users\Josef\Documents\Aether-Game-worktrees\f2-world-b` · base `191f17e`.
State: **complete first slice + all scope items built, imported once, validated (432/432) and committed.** No
uncommitted work is required to resume. Details, palettes-to-edit map and exact rebuild commands are in
`decision.md`; numbers are in `log.md` and `validation_report.json`.

## What exists (all validated by `validate_world.mjs`, exit 0)

- 3 boss lairs: `lair_easy` (SUNLIT_WILDS, HIVE_LORD), `lair_hard` (BASALT_CANYONS, ASHEN_COLOSSUS),
  `lair_deadly` (ASH_RIFT, RIFT_ARCHON) — LOD0/LOD1 GLB + `.tscn` + JSON metadata + validation JSON +
  `.glb.import`.
- 4 region landmarks: `lm_sunlit_wilds`, `lm_basalt_canyons`, `lm_crystal_highlands`, `lm_ash_rift` — same
  deliverable shape.
- `waypoint_light_pillar` (cyan emissive 34.5 m beam, region_tag `any`).
- `bridge_stone_arch` (walkable stepped deck, 15 deck boxes, max step 0.43 m), `bridge_timber_rope` (8 deck
  boxes + 4 posts), `well` (4 colliders).
- 2D: `icons/` 6 SVG map icons + `icons.json`; `boss_portraits/` 3 placeholder cards (SVG labelled + PNG
  emblem, 512×512) + `boss_portraits.json`. Both folders have `.import` files from the single import run.
- Tools: `lib_world.mjs`, `build_lairs.mjs`, `build_landmarks.mjs`, `build_structures.mjs`, `build_icons.mjs`,
  `validate_world.mjs` (all in `assets/tools/asset-pipeline/pairs/f2-world-b/`).
- 2 spot-check renders in `renders/` (fatal-bug check only): `lair_deadly_quad.png`, `bridge_stone_arch_quad.png`.

## Commands

```powershell
# from worktree root
node assets\tools\asset-pipeline\pairs\f2-world-b\build_lairs.mjs all        # or easy|hard|deadly
node assets\tools\asset-pipeline\pairs\f2-world-b\build_landmarks.mjs all    # or wilds|canyons|crystal|ash|waypoint
node assets\tools\asset-pipeline\pairs\f2-world-b\build_structures.mjs all   # or stone|timber|well
node assets\tools\asset-pipeline\pairs\f2-world-b\build_icons.mjs
godot --headless --path aether --import
node assets\tools\asset-pipeline\pairs\f2-world-b\validate_world.mjs
node assets\tools\asset-pipeline\verify-glb.mjs --profile vcol aether\assets\models\pairs\f2-world-b
```

Note: `godot --headless --path aether --import` has already been run once after the last GLB/SVG/PNG write, so
`.import` files are in the repo. Re-run it only after changing any GLB/SVG/PNG.

## If interrupted / next steps

1. **Qwen visual pass** — edit palettes + shape functions only (see `decision.md` §5 for the exact list and
   the "do NOT touch" list), rebuild, import, render, validate. Highest-value fixes: `lair_easy` organic berm
   and den frame; obsidian lighten/edge highlights on `lair_deadly`; landmarks are under their tri budgets
   (add layered detail); crystal glow contrast; boss portrait art (currently placeholders).
2. **Merge agent** — register the 11 assets in `asset_catalog.json` (they are `res://assets/models/pairs/f2-world-b/<id>/<id>.tscn`),
   add lair/landmark/bridge/well/pillar/warmup entries to `warmup.gd` / world placement, and copy the 2D
   manifests (`icons/icons.json`, `boss_portraits/boss_portraits.json`) into any UI guide-board lookup.
   Shared files were deliberately not touched by this pair.
3. **Known limits (documented, intentional):** bridge decks are horizontal-box steps (stone max step 0.43 m —
   a `CharacterBody3D` walks them, a rigid-body cart would bump); rope rails and the waypoint beam do not
   collide; glow colour in engine is the per-asset `emissiveFactor` (not `COLOR_0`); well bucket/winch are
   decorative; portraits are procedural placeholders.
4. **Tidy-ups if touching builders:** copy `colliderNote` from bridge builders into metadata if desired;
   delete the invisible `opacity="0.001"` rect in the `church` icon SVG; `lair_hard` has 18k tris head-room and
   `lair_deadly` ~50k — use it for detail rather than raising budgets.

## Contract reminders for whoever edits next

- Stage files BY NAME, commit, push: `& 'C:\Program Files\Git\cmd\git.exe' add <paths>; commit -m ...; push`.
- Never edit `assets/fresh untouched assets`, `gate/`, `aether/tools/*`, `asset_catalog.json`, `warmup.gd`,
  gameplay scripts or other pairs' folders from this branch.
- gltfpack stays `-noq -kn -km -si 1.0`; GLBs stay vcol (white factor, no textures, roughness 0.68–0.85,
  metallic 0, ≤2 materials); trigger `godot --headless --path aether --import` after any asset change, run
  `validate_world.mjs` (must print PASS and exit 0), and add the per-asset validation JSON + `.import` files
  to the commit.


## Wave 2 hand-off (DeepSeek V4.1 Flash)

7 new single-state placeables are built, imported, validated (707/707) and committed on `pass2/f2-world-b`:
`rock_arch`, `giant_roots`, `crystal_field`, `campsite`, `beast_nest`, `bone_pile`, `dwarf_workbench`.
Builders are `build_<id>.mjs` (CLI works directly on Linux + Windows), shared helpers in `lib_props.mjs`.
For the merge agent: register the 7 ids in `asset_catalog.json` (`.tscn` at `res://assets/models/pairs/f2-world-b/<id>/<id>.tscn`),
add them to `warmup.gd` if placed in the open world, and use the region tags / placement notes in `QWEN_NOTES.md`
(Wave 2 section). Glow assets: `crystal_field`, `campsite`, `dwarf_workbench` (world_glow factor documented); the other
four are pure vcol. No occupancy/swap states (all `states: ['intact']`); no interaction scripts.

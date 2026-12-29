# PICKUP — Pair A (a1-homes), Wave 2 static buildings

Branch `pass1/a1-homes` · worktree `/home/main/Documents/Aether-Game-worktrees/a1-homes` · run everything from the worktree root.

## Status

| Asset | Status | LOD0 tris (u / i / d / x) | LOD1 tris | Validator | Renders |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 6 Wave 1 houses | done (frozen) | see `log.md` | — | 576/576 PASS | 49 Wave 1 PNGs |
| `stable` (12×6 m livery stable) | **DONE, verified, pushed** | 8670 / 14740 / 14728 / 11170 | 3682 / 9180 / 9176 / 2338 | 96/96 PASS (suite 864/864) | 8 quads + strip, all inspected PASS |
| `bathhouse` (8×7 m stone-and-timber bathhouse) | **DONE, verified, pushed** | 8426 / 14208 / 13647 / 11077 | 2934 / 6906 / 6897 / 1798 | 96/96 PASS (suite 864/864) | 8 quads + strip, all inspected PASS |
| `library` (optional 7×6 m two-storey atheneum) | **DONE, verified, pushed** | 7499 / 14460 / 14577 / 9233 | 2941 / 8358 / 8341 / 1626 | 96/96 PASS (suite 864/864) | 8 quads + strip, all inspected PASS |

## Files (Wave 2)

- Tools (`assets/tools/asset-pipeline/pairs/a1-homes/`): `wave2_lib.mjs` (helpers + `emitAsset`),
  `wave2_registry.mjs` (`WAVE2_SPECS` = validator-enabled assets; `BATHHOUSE_SPEC` ready to append),
  `build_stable.mjs`, `build_bathhouse.mjs`, `build_library.mjs`, `validate_homes.mjs` (Wave 1 + Wave 2),
  `build_houses.mjs` (Wave 1, unchanged).
- `homes_lib.mjs`: additive exports only (`setEnv`, `setTint`, `setBlockContext`).
- Layer-1: `assets/models/pairs/a1-homes/{stable,bathhouse,library}/` (lod0/lod1/raw/tscn/json).
- Godot: `aether/assets/models/pairs/a1-homes/{stable,bathhouse,library}/` (glb, glb.import, tscn, json, validation json).
- Renders: `assets/tools/asset-pipeline/pairs/a1-homes/renders/{stable,bathhouse,library}_*_quad.png` (8 each) +
  `{stable,bathhouse,library}_continuity_strip.png`.
- Docs: `log.md` (Wave 2 section), `QWEN_NOTES.md` (Wave 2 addendum: palette, tri table, collapse
  story, weaknesses), `decision.md` (Wave 2 addendum).

## Commands

```bash
node assets/tools/asset-pipeline/pairs/a1-homes/build_stable.mjs            # add --no-lod / --stats / --quiet
godot --headless --path aether --import
node assets/tools/asset-pipeline/pairs/a1-homes/build_bathhouse.mjs
node assets/tools/asset-pipeline/pairs/a1-homes/build_library.mjs
node assets/tools/asset-pipeline/pairs/a1-homes/validate_homes.mjs          # 864/864 (Wave 1 576 + 3 Wave 2 x 96)
node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol aether/assets/models/pairs/a1-homes/stable
node assets/tools/asset-pipeline/verify-png.mjs assets/tools/asset-pipeline/pairs/a1-homes/renders/stable_*.png

# render one state / LOD (sequential, one Godot at a time):
godot --path aether res://tools/viewer.tscn -- --model res://assets/models/pairs/a1-homes/stable/stable_intact_lod0.glb --camera quad --vcol --out $PWD/assets/tools/asset-pipeline/pairs/a1-homes/renders/stable_intact_lod0_quad.png
# continuity strip (2560x400):
ffmpeg -y -i stable_under_construction_lod0_quad.png -i stable_intact_lod0_quad.png -i stable_damaged_lod0_quad.png -i stable_destroyed_lod0_quad.png -filter_complex "[0:v]scale=640:400[a];[1:v]scale=640:400[b];[2:v]scale=640:400[c];[3:v]scale=640:400[d];[a][b][c][d]hstack=inputs=4" -frames:v 1 stable_continuity_strip.png
```

## Notes for next worker

- Work ONLY inside this worktree; never touch the main checkout, gameplay code, `asset_catalog.json`
  or the build pack. Stage files by name (never `git add -A`), leave `deepseek.md` / `qwen.md` untracked.
- `WAVE2_SPECS` holds `stable`, `bathhouse`, `library` (`WAVE2_SPECS.push(BATHHOUSE_SPEC, LIBRARY_SPEC)` at
the end of `wave2_registry.mjs`). All three Wave 2 assets are complete; nothing pending except the
integrator's shared-file work (catalog/warmup entries for the new assets).
- Viewer/import quirks learned on `stable`: dark vertex colours below ~0.02 linear lift toward the
  bluish studio floor under `--vcol` (default glossy specular + blue ambient); author "sooty" custom
  colours with a warm hue around 0.02–0.05 linear or scale kit `makeTint` output instead of going near
  black. Quad "side" view is from +X (shows the right gable), iso is from (+X, +Y, +Z) (front-right).

# PICKUP — b2-work-b (branch `pass2/b2-work-b`, Wave 1 finish + Wave 2 Pair B)

## Status: COMPLETE — Wave 2 built & verified (on top of Wave 1 finish)

Six assets total: **workshop**, **market_stalls**, **granary** (Wave 1, 4 states each) +
**windmill** (4 states + LOD1), **sawmill** (4 states + LOD1), **mine_cart** (static prop, single
`intact` state + LOD1 + `mine_cart.tscn` alias). All built, imported in Godot, validated, rendered and
inspected.

## Verification (current)

- `node assets/tools/asset-pipeline/pairs/b2-work-b/validate_b.mjs` → **788 / 788 PASS** (445 Wave 1 +
  146 windmill + 149 sawmill + 48 mine_cart), exit 0.
- `node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol aether/assets/models/pairs/b2-work-b/{windmill,sawmill,mine_cart}`
  → **18 / 18 GLBs PASS** (Wave 1 24/24 still PASS).
- `verify-png.mjs` on the 18 new quad PNGs + 2 continuity strips → **20 / 20 VALID**; all opened and
  inspected PASS.
- Godot import ran (`godot --headless --path aether --import`); `.import` sidecars exist for all 18 new
  GLBs (8 windmill + 8 sawmill + 2 mine_cart).
- Collapse-story coordinates + tri tables + weaknesses: `QWEN_NOTES.md` (Wave 2 section) and
  `decision.md` §6.

## Wave 2 final tri counts (LOD0 / LOD1) and budgets

| Asset | UC | intact | damaged | destroyed | budget |
| :--- | ---: | ---: | ---: | ---: | ---: |
| windmill | 10654 / 3392 | 12284 / 4224 | 13506 / 4080 | 11654 / 2752 | 15000 |
| sawmill | 8290 / 2068 | 12284 / 3152 | 10930 / 2682 | 10936 / 2866 | 15000 |
| mine_cart | - | 2510 / 794 | - | - | 3000 |

Wave 1 counts unchanged: workshop 10788/2764 · 14919/4101 · 13835/3867 · 8975/1715;
market_stalls 4594/1268 · 11612/2414 · 12520/2492 · 5866/1522;
granary 10534/2976 · 14743/4013 · 14483/3939 · 10105/1962.

## New files (Wave 2)

- Builders: `build_windmill.mjs`, `build_sawmill.mjs`, `build_mine_cart.mjs`, `make_strips.mjs`
  (continuity strips); shared additions in `lib_work.mjs` (`addLog`, `addDisc`, `addGear`, `addGrounded`).
- Validator: `validate_b.mjs` extended (windmill/sawmill specs + `prop` branch for mine_cart);
  `validation_report.json` regenerated (788 checks).
- Models: `assets/models/pairs/b2-work-b/{windmill,sawmill,mine_cart}/` (layer-1) and
  `aether/assets/models/pairs/b2-work-b/{windmill,sawmill,mine_cart}/` (GLBs + `.import`, per-state
  `.tscn`, json, validation json; mine_cart also `mine_cart.tscn`).
- Renders (`renders/`): `windmill_*_quad.png` (8), `sawmill_*_quad.png` (8),
  `mine_cart_intact{, _lod1}_quad.png` (2), `windmill_continuity_strip.png`,
  `sawmill_continuity_strip.png`.

## Build / verify commands

```
node assets/tools/asset-pipeline/pairs/b2-work-b/build_windmill.mjs
node assets/tools/asset-pipeline/pairs/b2-work-b/build_sawmill.mjs
node assets/tools/asset-pipeline/pairs/b2-work-b/build_mine_cart.mjs
node assets/tools/asset-pipeline/pairs/b2-work-b/validate_b.mjs
node assets/tools/asset-pipeline/verify-glb.mjs --profile vcol \
  aether/assets/models/pairs/b2-work-b/{windmill,sawmill,mine_cart}
godot --headless --path aether --import
# render (cwd = worktree root, sequential):
godot --path aether res://tools/viewer.tscn -- --model res://assets/models/pairs/b2-work-b/<id>/<id>_<state>_lod0.glb \
  --camera quad --vcol --out $PWD/assets/tools/asset-pipeline/pairs/b2-work-b/renders/<id>_<state>_quad.png
node assets/tools/asset-pipeline/pairs/b2-work-b/make_strips.mjs
```

## Remaining weaknesses (honest, non-blocking)

- Vertex-colour only: windmill sail cloth / sawmill pale cut boards read bright on the key-lit side;
  mine_cart crystal load is bright cyan/violet albedo but cannot self-illuminate.
- Windmill: static X-pose sails overhang the base (7.62 m sweep vs 5.3 m tower base; height 13.86 m) —
  documented in `windmill.json` footprint note; destroyed cap shells lie low (no standing wing) but their
  inner faces still catch light in back view.
- Sawmill: LOD1 does not show the damaged roof notch (silhouette kept by post/frame changes); destroyed
  roof panels readable but stylised flat planes.
- LOD1s are coarse plain-box stand-ins by design (23-35% of LOD0 tris).

## Chain next

Nothing left in this worktree. Wave 2 optional follow-ups for the pairing pair: watermill, lumber yard,
fishing dock, crane, mine rails segments (reuse `addLog`, `addDisc`, `addGear`, `addGrounded`).

# HANDOFF — Pair A (Homes) Wave 1, first half

**State: DONE for DeepSeek's half.** Six houses × four states (`under_construction`, `intact`,
`damaged`, `destroyed`) built, LOD1 packed, Godot `.import` sidecars generated, **validator 576/576
PASS**, pushed on `pass1/a1-homes` (latest commit contains docs + 2 spot renders).

| id | footprint (main block) | intact / damaged / under / destroyed tris | LOD1 |
| :--- | :--- | :--- | :---: |
| `house_cottage_small` | 4 × 4 m + garden | 12121 / 12126 / 8784 / 7765 | 1311–5574 |
| `house_longhouse` | 4 × 8 m | 11850 / 11982 / 9083 / 7428 | 1204–6697 |
| `house_townhouse` | 4 × 6 m, 2 storeys | 12731 / 12941 / 7504 / 7149 | 1135–7438 |
| `house_farmhouse_l` | 6 × 8 m + 4 × 4 m wing (L) | 14820 / 14870 / 12770 / 12593 | 2255–10384 |
| `house_gabled_town` | 6 × 10 m | 14741 / 14590 / 9144 / 8575 | 1519–8614 |
| `house_timber_hall` | 8 × 10 m | 14701 / 14297 / 9386 / 9760 | 1710–8993 |

Where: tools `assets/tools/asset-pipeline/pairs/a1-homes/` (`homes_lib.mjs`, `recipes.mjs`,
`build_houses.mjs`, `validate_homes.mjs`, `decision.md`, `log.md`, `renders/spot_*.png`);
layer-1 `assets/models/pairs/a1-homes/<id>/`; Godot `aether/assets/models/pairs/a1-homes/<id>/`.

Next (Qwen): read `decision.md` §5–6. Edit only palettes/`extras` in `recipes.mjs` and the named
shape/material helpers in `homes_lib.mjs`; then

```powershell
node assets\tools\asset-pipeline\pairs\a1-homes\build_houses.mjs
godot --headless --path aether --import
node assets\tools\asset-pipeline\pairs\a1-homes\validate_homes.mjs
```

Renders: `godot --path aether res://tools/viewer.tscn -- --model res://assets/models/pairs/a1-homes/<id>/<id>_<state>_lod0.glb --camera quad --vcol --out <abs>.png`.
Note: validator exits non-zero if any state exceeds 15 000 tris, footprint centre drifts > 0.75 m,
or a door opening is blocked. Budget headroom is tight (~100–700 tris) on farmhouse_l, gabled_town
and timber_hall intact/damaged. Uncommitted merge work for the integrator: add these 6 assets to
catalog/warmup (shared files untouched by this pair).

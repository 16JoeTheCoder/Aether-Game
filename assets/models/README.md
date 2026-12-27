# models/ — built assets

One folder per asset id (lowercase `snake_case`, e.g. `shambler_a`). Each folder is self-contained.

```text
models/<asset_id>/
├── raw.glb                              # builder output (skinned, COLOR_0, no textures)   [intermediate]
├── <asset_id>_baked.glb                 # raw + baked clips from anim.mjs                  [intermediate]
├── <asset_id>_lod0.glb                  # gltfpack -noq -kn -km -si 1.0                    [final]
├── <asset_id>_lod1.glb                  # gltfpack -noq -kn -km -si 0.5                    [final]
├── <asset_id>_lod2.glb                  # gltfpack -noq -kn -km -si 0.25                   [final]
├── preview_<angle>_<clip>_t<time>.png   # Godot viewer screenshots for critique
├── build-<asset_id>.mjs                 # optional per-asset Node flesh builder
├── parts/                               # optional Sculta hard-part GLBs (not shipped)
└── notes.md                             # optional per-asset notes (tri counts, palette, issues)
```

- Final deliverables are the three `_lod*.glb` files; intermediates (`raw`, `_baked`) may stay for
  reproducibility.
- Every `.glb` here must pass `node tools/asset-pipeline/verify-glb.mjs models/<asset_id>` — vertex
  colors only (`COLOR_0`), white material, zero textures, no `EXT_meshopt_compression` /
  `KHR_mesh_quantization`.
- Skeleton node names must match `rig-ref/rig-manifest.json`; `_lod0.glb` keeps the clips `idle`,
  `lurch`, `hold_then_snap` (plus any pre-existing target clips you chose to keep).

## Preview naming

`preview_<angle>_<clip>_t<time>.png`, where `<angle>` is `front|side|iso|back|quad` and `<time>` is the
frozen clip time with two decimals, e.g.:

```text
preview_iso_idle_t0.60.png
preview_front_hold_then_snap_t1.00.png
preview_quad_hold_then_snap_t1.80.png
```

## Commands (from the repo root)

```bash
node tools/asset-pipeline/anim.mjs --in models/<id>/raw.glb --out models/<id>/<id>_baked.glb
node tools/asset-pipeline/lod.mjs --in models/<id>/<id>_baked.glb --id <id>
node tools/asset-pipeline/verify-glb.mjs models/<id>
node tools/asset-pipeline/sync-to-godot.mjs --id <id>     # copies verified <id>_lod*.glb -> game/assets/models/
node tools/asset-pipeline/verify-png.mjs models/<id>/preview_*.png

# Primary Godot 4.8 studio viewer (real viewport PNG, then exits 0):
godot --path game res://tools/viewer.tscn -- --model res://assets/models/<id>_lod0.glb \
  --clip idle --time 0.5 --camera iso --out C:/Users/Josef/Documents/assets/models/<id>/preview_iso_idle_t0.50.png
```

`sync-to-godot.mjs` copies the verified GLBs into `game/assets/models/` (no symlinks) for Godot's
native import; the Godot viewer can then load them via `res://assets/models/...`. The optional Bevy
viewer in `engines/bevy-viewer/` auto-selects the first `models/**/*_lod0.glb` when `--model` is
omitted; it is not part of the primary loop.

The detailed contract (vertex colors, linear vs sRGB values, weighting, Sculta merge rules, grounding
math, gltfpack flags) lives in `tools/asset-pipeline/README.md`; the agent rules live in `AGENTS.md`.

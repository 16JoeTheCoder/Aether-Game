# tools/generated-pipeline — Aether procedural asset contract & tooling

Dependency-free **Node.js >= 20** ES modules (`.mjs`), `gltfpack 1.3` and **Godot 4.8-stable**.
Adapted from `open-world/tools/asset-pipeline` for Aether. This folder is the only pipeline copy the
generated super-waves use; never overwrite `assets/tools/asset-pipeline/` (Aether's own pack tooling).

- **Repo root:** `/home/main/Documents/Aether-Game` (run every command from here).
- **Godot project:** `aether/` (`res://`). Do not touch `aether/.godot/`, never open the GUI editor.
- **Generated output root:** `aether/assets/models/generated/<folder>/<name>/` with
  `<name>_lod0.glb`, `<name>_lod1.glb`, `<name>.json` (same layout as the 241 imported assets).
- **Generators (tracked):** `assets/tools/generated-pipeline/generators/<folder>/build_<batch>.mjs`.
- **Scratch (untracked, git-ignored):** `_work/generated_assets/<folder>/` for raw GLBs, QC PNGs, logs.
- **QC runtime scenes:** `aether/tools/generated_qc/qc_turntable.tscn` / `qc_anim.tscn` (copies here
  are for reference; run the `res://tools/generated_qc/...` paths).

Full style contract: `ART_STYLE.md` (repo root). Shared builder context:
`assets/tools/generated-pipeline/WAVE_CONTEXT.md`. Wave lane briefs: `waves/waveN/<lane>.md`.

## Per-asset folder layout

```text
aether/assets/models/generated/<folder>/<name>/
├── <name>_lod0.glb     # authored LOD0 packed through lod.mjs (gltfpack -noq -kn -km -si 1.0)
├── <name>_lod1.glb     # authored LOD1 (35–60% of LOD0 tris, same node names/silhouette)
└── <name>.json         # sidecar (id, size_m, place, solid, tris_lod0, tris_lod1 + wave fields)
```

## GLB contract (`verify-glb.mjs --profile vcol`)

- Self-contained binary `.glb`, exactly one embedded buffer, no external `uri`s.
- **No compression / quantization extensions** (`EXT_meshopt_compression`, `KHR_mesh_quantization`).
  `gltfpack` always uses `-noq -kn -km -si R`; never `-c`, `-cc` or `-cz`.
- Custom parts are **vertex-colour only (`COLOR_0`)**, zero textures/images/samplers, neutral white
  `baseColorFactor` `[1,1,1,1]`, roughness ~0.75.
- `POSITION`, `NORMAL`, `TANGENT` must be `FLOAT` (5126).
- Every primitive closed-solid/triangulated; `COLO_0` linear (generators convert sRGB hex → linear via
  `props.mjs` / `meshkit`).
- Humanoid wearables are static props whose sidecar records `attach_bone` (a 65-joint UAL name from
  `assets/rig-ref/rig-manifest.json`) + `attach_offset_m`; no new skeleton is created unless a lane
  brief explicitly asks for skinned cloth.

## Sidecar schema

Core (all assets): `id`, `size_m` `[w,h,d]`, `place` (`floor|wall|ceiling|table_top|wearable`),
`solid` (bool), `tris_lod0`, `tris_lod1`, optional pivot declarations `emissive_slot` / `spin_pivot` /
`sway_pivot` (boolean `true` when the LOD0 root has a node named exactly `emissive_slot` /
`spin_pivot` / `sway_pivot`, or the node name as string).

New-wave fields (required unless marked optional):
`aether_use` (one sentence), `wave` (1|2|3), `lane` (short id), `tags` (optional string[]),
`biome` / `theme` / `boss` (optional), `break_pair` (optional: partner asset id in the same folder),
`socket_role` (optional: `chakram`, `halo`, `staff_head`, ...), `attach_bone` + `attach_offset_m`
(required for `place: "wearable"`; `attach_offset_m` is the offset in metres from the bone bind
position to the asset origin in rest-pose world axes, Y up, front -Z; asset origin = socket point).

`check_asset.mjs` enforces the core schema, both GLB contracts, tri counts vs GLBs, LOD1 ratio
34–61% (target 35–60%), node names for declared pivots, UAL bone names, hero/world tri budgets,
palette limits, grounded `min_y ≈ 0` for floor props and `size_m` matching the GLB within tolerance.

## Commands (from repo root)

```bash
# build (example)
node assets/tools/generated-pipeline/generators/<folder>/build_<batch>.mjs

# per-asset / lane gates
node assets/tools/generated-pipeline/check_asset.mjs aether/assets/models/generated/<folder>
node assets/tools/generated-pipeline/verify-glb.mjs aether/assets/models/generated/<folder> --profile vcol

# QC sheet — BATCHED (recommended): one Godot launch renders a whole TSV list through the shared gdq queue
#   jobs.tsv lines: <glb_res_or_abs>\t<out_png_abs>\t<label>
assets/tools/generated-pipeline/qc_batch.sh --final   jobs.tsv   # Vulkan 1280x960 (640x480 cells, final proof)
assets/tools/generated-pipeline/qc_batch.sh --preview jobs.tsv   # OpenGL 960x720 (480x360 cells, fast iteration)

# QC sheet — single asset (routed through the machine-wide gdq queue; start many renders together — no slot cap)
QC_GLB=res://assets/models/generated/<folder>/<name>/<name>_lod0.glb \
QC_OUT=/home/main/Documents/Aether-Game/_work/generated_assets/<folder>/<name>_qc.png \
QC_LABEL=<name> \
assets/tools/generated-pipeline/qc_run.sh --path aether --rendering-driver vulkan --resolution 1280x960 \
  res://tools/generated_qc/qc_turntable.tscn
# preview driver for quick iteration: --rendering-driver opengl3 --resolution 960x720 (or qc_batch --preview).
# Animated assets: qc_anim.tscn (one frame_post_draw per frame; QC_LAYOUT=8x1 renders a cheap 8x1 preview strip).
# Re-render only what changed after tiny edits: inspect 2 static assets + 1 strip first, render the full set
# once final. gdq starts each job as soon as there is real GPU/VRAM/RAM/CPU room (no fixed caps; 95 % GPU target handled by the daemon)
# and the QC wrappers set GDQ_FPS=0 + --disable-vsync (a 12-job final Vulkan batch takes ~4 s). Launch independent
# batches at once and check `gdq status` — no project slot locks.

# pipeline self-test (run once by the lead)
node assets/tools/generated-pipeline/smoke-test.mjs

# index + catalog (LEAD ONLY, after a wave gate passes)
node assets/tools/generated-pipeline/build-waves-index.mjs
node assets/tools/asset-pipeline/check-catalog.mjs

# locked import + parse check (LEAD ONLY; imports are serialized, renders may keep running via gdq)
node assets/tools/generated-pipeline/godot-import.mjs --parse
```

`qc_turntable.tscn` renders a 2×2 sheet: top-left front (-Z), top-right 3/4 hero, bottom-left side
(+X), bottom-right back (+Z), and prints
`QC_TURNTABLE ok label=<name> glb=<path> out=<png> size_m=W,H,D min_y=Y` to stdout.
`qc_anim.tscn` exists for animated assets only (not needed by the current static waves).

## Hard rules for builders

- Never run `godot --import`, never edit `aether/data/generated_assets.json` or
  `aether/data/asset_catalog.json`, never edit game code or Stage 3 files, never `git` commit.
- Never write outside your lane's folders: `assets/tools/generated-pipeline/generators/<folder>/`,
  `_work/generated_assets/<folder>/`, `aether/assets/models/generated/<folder>/`.
- Never touch the existing 241 asset folders or `assets/fresh untouched assets/`.
- No downloads, no third-party assets, no textures — original procedural meshes only.
- QC renders only through `qc_run.sh`/`qc_batch.sh` (or `gdq --path aether ...` directly); start independent renders together — there is no fixed slot cap, gdq admits them by real room. `VIP=1` only for timing runs.

# tools/asset-pipeline — frozen asset contract & tooling

Dependency-free **Node.js >= 20** ES modules (`.mjs`). Run every command from the repo root
(this `assets/` folder). This folder is **engine-agnostic (Layer 1)**: it never imports Godot or Bevy.
Its outputs are previewed by the primary **Godot 4.8-stable** project in `game/` (sync with
`sync-to-godot.mjs`); the isolated optional Bevy viewer lives in `engines/bevy-viewer/`.

| File | Purpose |
| --- | --- |
| `extract-rig.mjs` | Read the target skeleton GLB in `rig-ref/` (read-only) → `rig-ref/rig-manifest.json` |
| `anim.mjs` | Bake `idle`, `lurch`, `hold_then_snap` clips (foot-grounded) into a GLB |
| `lod.mjs` / `lod.sh` | Run `gltfpack` with Bevy-safe flags → `<id>_lod0/1/2.glb` + validate each output |
| `verify-glb.mjs` | Enforce the GLB contract (extensions, colors, no textures, skins, animations) |
| `verify-png.mjs` | Structural PNG check for viewer screenshots (signature, chunks, dimensions) |
| `sync-to-godot.mjs` | Validate final `<id>_lod*.glb` files and copy them into `game/assets/models/` |
| `smoke-test.mjs` | End-to-end self-test on a throwaway synthetic 20-joint rig (never touches `rig-ref/` or `models/`) |
| `lib/glb.mjs` | GLB reader/writer, summaries, contract validator |
| `lib/rig.mjs` | Quaternion/matrix math, node rest transforms, humanoid bone-role resolution |

The optional BRP helper moved to `engines/bevy-viewer/tools/brp-shot.mjs` (not needed for the Godot
loop).

---

## 1. Per-asset layout

```text
models/<asset_id>/
├── raw.glb                    # Node.js flesh builder + Sculta hard parts (intermediate)
├── <asset_id>_baked.glb       # raw.glb + baked clips from anim.mjs (intermediate)
├── <asset_id>_lod0.glb        # gltfpack -si 1.0  (preview + highest detail)
├── <asset_id>_lod1.glb        # gltfpack -si 0.5
├── <asset_id>_lod2.glb        # gltfpack -si 0.25
├── preview_<angle>_<clip>_t<time>.png   # viewer screenshots for critique (Godot viewer; optional Bevy)
└── notes.md                   # optional: builder notes, palette, per-LOD stats
```

`<asset_id>` is lowercase `snake_case` (e.g. `shambler_a`). `lod.mjs --in models/<id>/<id>_baked.glb --id <id>`
then writes `<id>_lod0.glb …` into the same folder.

---

## 2. GLB contract (what `verify-glb.mjs` enforces)

### Container

- Binary `.glb`, **self-contained**: exactly one embedded buffer, no external `uri`s.
- **No compression / quantization extensions.** `bevy_gltf 0.20.1` cannot load
  `EXT_meshopt_compression` or `KHR_mesh_quantization`. Never emit them:
  - gltfpack: always `-noq`, never `-c`, `-cc`, `-cz` (see §6).
  - Do not hand-author quantized accessors. `POSITION`, `NORMAL`, `TANGENT` must be `FLOAT` (5126).
- Animation tracks are uncompressed and named exactly as the clip (`idle`, `lurch`, `hold_then_snap`,
  plus any extra clips from the source asset, e.g. the target's original clips).

### Vertex colors only (`COLOR_0`)

- **Every primitive must have `COLOR_0`.** It is the only albedo source.
- **Zero textures:** no `images`, `textures`, `samplers`, no `baseColorTexture`. The validator fails on any.
- Keep the material neutral so vertex colors are not tinted or washed out:
  - `pbrMetallicRoughness.baseColorFactor` = `[1, 1, 1, 1]` (white). A non-white factor is flagged.
  - Omit `baseColorTexture` entirely.
  - `KHR_materials_unlit` is allowed (useful for pure palette checks); lit white PBR works too.
  - Each primitive needs a material, or the loader's white default material is used.
- glTF `COLOR_0` is interpreted as **linear** lighting values. If your palette is authored in sRGB
  (e.g. `#b33a3a`), convert each channel to linear (`c <= 0.04045 ? c/12.92 : ((c+0.055)/1.055)^2.4`)
  before writing `COLOR_0`, otherwise colors render too bright/washed. Bevy multiplies
  `base_color * COLOR_0`; white base color keeps the palette true.
- `COLOR_0` may be `VEC3` or `VEC4` (FLOAT, or normalized UNSIGNED_BYTE/UNSIGNED_SHORT — core glTF).
  FLOAT `VEC4` with alpha `1.0` is the simplest and is what the smoke test uses.

### Geometry & skinning

- Triangulated primitives (`mode` omitted or `4`), with `POSITION`, `NORMAL`, `COLOR_0`.
  `TEXCOORD_0`/`TANGENT` are optional and unused (no textures).
- Skinned meshes: `JOINTS_0` + `WEIGHTS_0` together, **max 4 influences**, weights normalized to 1.0,
  unsigned byte/short joints. Keep rigid hard parts rigid by assigning weight `1.0` to one joint.
- `skins[].joints` must use the **exact joint node names from `rig-ref/rig-manifest.json`**.
  `anim.mjs` and `lod.mjs` both verify the joint-name set.
- Cheap extra primitives (eye glints, grime decals) are allowed if vertex-colored; no texture atlases.

### Animations

- Clip names are the API: the Godot viewer (`game/tools/viewer.gd --clip <name>`) and the optional
  Bevy viewer resolve clips by name from the imported `AnimationPlayer` / `Gltf.named_animations`.
- Clip durations must match the last keyframe; LINEAR interpolation is the norm (`STEP` also valid).
- Animation targets are glTF nodes (joints) by index; only animate joints present in the rig.

---

## 3. Node.js flesh builder (rounded shapes)

The per-asset flesh builder lives in this folder (e.g. `build-<asset_id>.mjs`) and is plain Node ESM.
Use `lib/glb.mjs` / `lib/rig.mjs` for output and math, or generate glTF JSON yourself and call
`writeGlb(file, json, bin)`. Rules that keep assets Bevy-safe:

1. **Read the rig, never invent it.** Load `rig-ref/rig-manifest.json`, map bone names to the joint
   nodes you emit. Node names must match the manifest; rest transforms should come from the manifest
   (or the reference GLB) so skinning lines up with `rig-ref/`.
2. **Rounded, organic shapes**: capsule/ellipsoid/loft rings with smooth vertex normals; avoid hard
   faceted primitive look on flesh. Suggested: 10–16 radial segments, 6–12 rings per limb, taper
   limbs at joints, overlap joint caps into sockets so bending does not open gaps.
3. **Vertex colors carry the look**: bake palette + grime/dirt gradient + AO-ish darkening
   (e.g. darker toward ground contact, creases) into `COLOR_0`; keep base color white.
4. **Skin weights**: 1–2 influences per vertex for flesh transitions (blend near the joint, e.g.
   by axial distance to the joint midpoint); 1 influence for hard parts. Normalize; fill unused
   weights with 0, unused joints with 0.
5. **Materials**: one `StandardMaterial`-compatible white PBR material (or unlit) per primitive set;
   never add images or textures.
6. **No meshopt / quantization flags anywhere**; no Draco, no meshopt encoder, no KTX2.
7. **Deterministic output**: no timestamps, seeded RNG only; the same builder input must produce the
   same GLB so diffs and screenshots are comparable.
8. **Validate before animation**: `node tools/asset-pipeline/verify-glb.mjs models/<id>/raw.glb`
   must pass before `anim.mjs`.

## 4. Sculta 3D hard parts

Sculta 3D is wired as the `sculta` MCP server in the repo-root `opencode.jsonc`
(`npx -y -p sculta-3d sculta-mcp --root .`). Use it for non-deforming hard parts (buckles, tools,
plates, collars, props) and export each part as `.glb`:

- **Always pass `scene: true` (MCP) / `--scene` (CLI) for multi-part exports** so assemblies stay a
  single scene.
- Export one GLB per hard part into a scratch folder (e.g. `models/<id>/parts/`), run it through
  `verify-glb.mjs --allow-missing-color0` for geometry sanity, then have the Node builder:
  1. transform parts into rig space using joint rest **global** transforms derived from
     `rig-manifest.json` (`world = parentWorld * restTRS`),
  2. assign each part's vertices rigidly (`weight 1.0`) to its attachment joint,
  3. add a `COLOR_0` attribute (palette) to every part primitive, white material, and merge into the raw GLB.
- Do **not** use Blender MCP, and do not round-trip through Blender for export.

## 5. Reference rig contract (`rig-ref/`)

`rig-ref/` is **read-only** except for the generated `rig-ref/rig-manifest.json`:

- Put exactly one target GLB (the skeleton you are matching, e.g. the 53-joint Quaternius rig plus
  whatever meshes/clips you want agents to reference) in `rig-ref/`. Never edit, rename, re-export
  over, or delete it.
- `node tools/asset-pipeline/extract-rig.mjs` auto-selects the single `.glb` in `rig-ref/` and writes
  `rig-ref/rig-manifest.json` (use `--skin` if the GLB has multiple skins, or pass the GLB path
  explicitly when several exist).
- `rig-manifest.json` schema (`rig-manifest/1`):

```jsonc
{
  "schema": "rig-manifest/1",
  "source": "rig-ref/<target>.glb",
  "unit": "glTF native (meters, +Y up, right-handed)",
  "skeleton": {
    "skinIndex": 0, "skinName": "…", "skinCount": 1, "jointCount": 53,
    "rootJoints": [0], "skeletonNode": 0, "jointIndexOrder": "skin.joints order"
  },
  "joints": [
    { "index": 0, "name": "Root", "node": 0, "parent": null,
      "rest": { "translation": [0,0,0], "rotation": [0,0,0,1], "scale": [1,1,1] } }
    // parent = nearest ancestor joint index, local rest = glTF node TRS
  ],
  "boneIndexByName": { "Root": 0 },
  "clips": [ { "index": 0, "name": "Idle", "duration": 1.5, "channels": 18 } ],
  "warnings": []
}
```

- `rest.rotation` is `[x, y, z, w]`. `joints[].node` is the glTF node index.
- Clip names already in the target GLB can be previewed directly with `--clip <name>` (primary:
  `game/tools/viewer.gd`; optional: `engines/bevy-viewer` `asset_viewer`);
  `anim.mjs` keeps existing clips unless `--only` is passed or a baked preset has the same name.

## 6. Animation baking (`anim.mjs`)

**Decision: clips are baked into the GLB as glTF animations; there is no procedural Rust head/spine
override.** Baked clips are deterministic, inspectable, work with Bevy's normal
`AnimationGraph`/`AnimationPlayer`, and avoid Bevy 0.20 core having no IK. Both the procedural
playback path and the baked path use the same Bevy 0.20 types (`AnimationPlayer`, `AnimationGraphHandle`).

Built-in presets (`node tools/asset-pipeline/anim.mjs --list`):

| Preset | Length | Loop | What it does |
| --- | --- | --- | --- |
| `idle` | 2.4 s | yes | Subtle spine/chest/neck/head/arm sway; feet planted |
| `lurch` | 1.2 s | yes | Alternating thigh/knee shamble, forward lean, arm counter-swing; **hips height baked per key** so the lowest foot/toe joint stays at its rest ground Y |
| `hold_then_snap` | 2.2 s | no | Ramps into an off-axis twist by 0.22 s, holds through 1.58 s, snaps to the opposite twist + forward jolt in 0.12 s (LINEAR keys), holds to 2.2 s; hips grounded per key |

How it works:

- **Bone resolution** uses `rig-manifest.json` joint names + heuristics in `lib/rig.mjs`
  (`Hips/Pelvis`, `Spine…`, `Chest/UpperChest`, `Neck`, `Head`, `Left/Right UpperArm`, `Thigh/UpLeg`,
  `Shin/Leg/Calf`, `Foot`, `Toe`). Quaternius and Mixamo naming both resolve. Unresolved roles are
  listed on every run.
- **Pose values** are `[degX, degY, degZ]` about the bone's **own rest-pose local axes**, applied as
  `restRotation * delta(X then Y then Z)`. Axis meaning depends on the rig's bone orientation: after
  the first bake, freeze frames in the Godot viewer (`godot --path game res://tools/viewer.tscn -- ...
  --time <sec> --out <png>`) or the optional Bevy viewer, and flip signs/axes in `PRESETS` if a
  motion bends sideways instead of forward.
- **Foot-grounding**: for each key, `Hips` local translation is shifted (solved through the parent's
  inverse rotation, so rotated armature roots work) until `min(worldY of foot/toe joints)` equals its
  rest-pose value. Residual is < 1e-4 on the smoke rig. This is joint-based, not mesh-skin IK; if the
  soles visibly sink on an angled pose, adjust the keys or add a small constant offset in the preset.
- **Snap timing**: `hold_then_snap` uses a key gap of 0.12 s (1.58 → 1.70 s) with LINEAR interpolation;
  do not add extra keys inside the snap or it becomes a smooth turn.
- **Input vs output**: `--in raw.glb` → default output `raw_baked.glb` (or `--out`). Same-named clips
  are replaced; other clips are kept. `--only` drops all existing clips first.
- **Validation**: the baked file must still pass `verify-glb.mjs`; `anim.mjs` exits non-zero if not.
- **Re-bake** after every builder change; do not hand-edit GLB JSON.

```bash
node tools/asset-pipeline/anim.mjs --in models/<id>/raw.glb --out models/<id>/<id>_baked.glb
node tools/asset-pipeline/anim.mjs --in models/<id>/raw.glb --out models/<id>/<id>_baked.glb --clips idle,hold_then_snap --no-ground
```

## 7. LODs (`lod.mjs` / `lod.sh`)

`gltfpack` is used **only for triangle simplification**, never for compression. Exact flags per LOD:

```bash
gltfpack -i <id>_baked.glb -o <id>_lod0.glb -noq -kn -km -si 1.0
gltfpack -i <id>_baked.glb -o <id>_lod1.glb -noq -kn -km -si 0.5
gltfpack -i <id>_baked.glb -o <id>_lod2.glb -noq -kn -km -si 0.25
```

- `-noq` disables the **default** `KHR_mesh_quantization` output. Without it, gltfpack quantizes
  positions/normals and Bevy 0.20.1 will refuse or mis-render the file.
- No `-c`, `-cc`, or `-cz`: those emit `EXT_meshopt_compression`, unsupported by `bevy_gltf 0.20.1`.
- `-kn` keeps named nodes/joints (needed for the skin contract), `-km` keeps named materials.
- `lod.mjs` adds the input/output paths and `-si <ratio>`, never any other flag. It then validates each
  output (`verify-glb.mjs` rules), requires the skin joint-name set to match the input, requires LOD0
  to keep every clip (LOD1+ clip loss is a warning), and fails on any contract error.

```bash
node tools/asset-pipeline/lod.mjs --in models/<id>/<id>_baked.glb --id <id>
# or: bash tools/asset-pipeline/lod.sh --in models/<id>/<id>_baked.glb --id <id>
node tools/asset-pipeline/verify-glb.mjs models/<id>
```

## 8. Self-test

```bash
node tools/asset-pipeline/smoke-test.mjs
```

Builds a synthetic 20-joint skinned GLB in the OS temp directory, then checks: validator accepts the
rig, `extract-rig` emits 20 joints with hierarchy, `anim` bakes all three presets and keeps existing
clips, foot-grounding residual is < 1e-4 at every key, the validator rejects
`KHR_mesh_quantization`, and (when `gltfpack` is on PATH) `lod.mjs` produces three validated LODs.
It never reads or writes `rig-ref/`, `models/`, or `target/`.

### Demo asset (placeholder 53-joint rig)

`examples/placeholder/` contains a generated 53-joint skeleton plus a builder for a rounded,
rigidly-skinned, vertex-colored mannequin; `models/demo_mannequin/` holds the produced files
(`raw.glb`, `demo_mannequin_baked.glb`, `demo_mannequin_lod{0,1,2}.glb`, previews). See
`examples/placeholder/README.md` for the exact commands. It is independent of `rig-ref/` and exists
so the whole pipeline and viewer can be tested before the real reference art arrives.

## 9. Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| `forbidden extension KHR_mesh_quantization` | gltfpack ran without `-noq` (or another exporter quantized). Re-run via `lod.mjs`. |
| `forbidden extension EXT_meshopt_compression` | `-c`/`-cc`/`-cz` was used. Remove it. |
| `input skeleton does not match rig-ref manifest` | Mesh skin uses different bone names. Regenerate weights against the target rig; never rename `rig-ref`. |
| `missing COLOR_0` | A primitive has no vertex colors. Add `COLOR_0`/use white material; no textures. |
| Bevy log `COLOR_0 audit FAIL` | Viewer found a mesh without vertex colors or a textured base color. Check `verify-glb.mjs` output. |
| Colors look washed out | `baseColorFactor` not white, sRGB values written directly into linear `COLOR_0`, or over-bright lighting. Keep factor white and convert sRGB → linear. |
| Model fails to load / a LOD renders wrong in Bevy | A stale `_lod*.glb` from before `-noq` (or with `-c`) is being previewed. Re-run `lod.mjs` and `verify-glb.mjs`. |

## Pass 1A tools (game project `aether/`)

Run from `assets/`.

| Tool | Purpose |
| :--- | :--- |
| `asset-ledger.mjs status\|next\|set\|verify` | Disposition of all 9,393 downloaded files. Note: `set --batch N` reassigns the batch, it does not filter. |
| `sync-packs.mjs [--apply\|--verify]` | Copies the 411 audited pack files into `aether/assets/packs/` (flat per category), seeds `.import` files with the style normalizer, writes licenses and `aether/data/asset_catalog.json` (keeps `custom`, `vfx`, `vfx_extra`). |
| `sync-vfx.mjs [--apply]` | Recreates the optional VFX drop-in from `vfx-manifest.json`. |
| `check-catalog.mjs` | Catalog schema, `res://` prefixes and files on disk -> `CATALOG OK <n> roles`. |
| `verify-kit-extras.mjs` | Checks glTF URIs, images and buffers of ledger batches 2 and 3. |
| `godot-import.mjs [--parse]` | `--import` under a machine-wide lock, prints only error lines; `--parse` adds the script sweep. |
| `verify-glb.mjs --profile vcol\|pack` | `vcol`: custom GLBs (COLOR_0, no textures, white factor, valid skins; skins optional). `pack`: third-party GLBs (textures allowed, must be self-contained). |
| `build_iron_man.mjs`, `build_jarvis.mjs`, `build_custom_props.mjs --all` | Procedural builders. The two character builders write their own LOD0/1/2 through `lod.mjs`: do not run `lod.mjs` on their `raw.glb` by hand. |

**Style normalizer:** each `.gltf`/`.glb.import` under `aether/assets/packs/` carries
`import_script/path="res://tools/style_normalizer.gd"`. `imp.glb` and `puglin.glb` are tagged `ABOVE_QUATERNIUS`, everything
else `MIDPOINT_QUATERNIUS`. Custom vertex-color GLBs never use it.

**Viewer:** `godot --path aether res://tools/viewer.tscn -- --model res://... [--clip c] [--time s] [--camera front|side|iso|quad] [--yaw deg] [--hide Node,Node] [--vcol] --out <abs>.png`.
Without `--vcol` native materials are kept. Import first.

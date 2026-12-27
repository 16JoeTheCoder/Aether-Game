# examples/placeholder — generated 53-joint rig + demo mannequin

This folder exists so the whole pipeline can be developed and verified **before** the real
reference art is supplied. Nothing here is the project's target rig.

| File | What it is |
| --- | --- |
| `build-rig.mjs` | Generates `rig.glb`: a 53-joint humanoid skeleton (T-pose, identity rest rotations) with a skin + inverse bind matrices, no meshes |
| `rig.glb` | Generated placeholder skeleton (read-only once generated) |
| `rig-manifest.json` | Output of `extract-rig.mjs` for `rig.glb` |
| `build-mannequin.mjs` | Reads `rig-manifest.json`, builds rounded, rigidly-skinned, vertex-colored geometry → `models/demo_mannequin/raw.glb` |

The placeholder skeleton has 53 joints: `Root`, `Hips`, `Spine`, `Spine1`, `Spine2`, `Neck`, `Head`;
per side `Shoulder`, `UpperArm`, `LowerArm`, `Hand`, 5 fingers × 3 segments
(`Thumb1..3`, `Index1..3`, `Middle1..3`, `Ring1..3`, `Pinky1..3`); per side
`UpperLeg`, `LowerLeg`, `Foot`, `ToeBase`.

## Reproduce the demo asset (from repo root)

```bash
node examples/placeholder/build-rig.mjs
node tools/asset-pipeline/extract-rig.mjs examples/placeholder/rig.glb -o examples/placeholder/rig-manifest.json
node examples/placeholder/build-mannequin.mjs
node tools/asset-pipeline/verify-glb.mjs models/demo_mannequin/raw.glb
node tools/asset-pipeline/anim.mjs --in models/demo_mannequin/raw.glb \
  --out models/demo_mannequin/demo_mannequin_baked.glb --manifest examples/placeholder/rig-manifest.json
node tools/asset-pipeline/lod.mjs --in models/demo_mannequin/demo_mannequin_baked.glb --id demo_mannequin
node tools/asset-pipeline/verify-glb.mjs models/demo_mannequin

# primary Godot 4.8 loop (real viewport PNG, exit 0):
node tools/asset-pipeline/sync-to-godot.mjs --file models/demo_mannequin/demo_mannequin_lod0.glb
godot --path game res://tools/viewer.tscn -- --model res://assets/models/demo_mannequin_lod0.glb \
  --clip idle --time 0.5 --camera iso \
  --out C:/Users/Josef/Documents/assets/models/demo_mannequin/preview_iso_idle_t0.50.png
node tools/asset-pipeline/verify-png.mjs models/demo_mannequin/preview_iso_idle_t0.50.png
```

**Known demo-only issue:** in Godot 4.8, runtime `GLTFDocument` import of the generated mannequin
keeps only 2,284 of 6,884 vertices (torso, head, +X upper arm render; legs/right arm/forearm/hand are
dropped by the importer). `verify-glb.mjs` passes on the same GLB, and `raw`, `_baked` and gltfpack
`_lod0` all behave identically in Godot. This is a fixture limitation, not a pipeline blocker: the
studio, `COLOR_0` rendering, clip freeze and PNG capture all work, and the user does not need the demo
art. Real assets come from the user's own rig/meshes.

## Using the real target rig instead

1. Put the real reference `.glb` in `rig-ref/` (see `rig-ref/README.md`).
2. Run `node tools/asset-pipeline/extract-rig.mjs` with no arguments so `rig-ref/rig-manifest.json`
   is generated.
3. Author `models/<real_id>/build-<real_id>.mjs` against `rig-ref/rig-manifest.json`; follow
   `tools/asset-pipeline/README.md`. Do not reuse `build-mannequin.mjs` unchanged — it assumes the
   placeholder rig's identity rest rotations and names.
4. Keep or delete `examples/placeholder/` and `models/demo_mannequin/` as you prefer; they are not
   referenced by `rig-ref/` or by any config.

The demo mannequin is regenerable: its palette (sRGB → linear `COLOR_0`), shapes, and QA checks live
entirely in `build-mannequin.mjs`.

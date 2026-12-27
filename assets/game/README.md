# game/ — primary Godot 4.8-stable project

The primary game/viewer engine for this repo. **Godot `4.8-stable` (Windows x86_64 Standard,
portable)** — currently installed at `C:\Users\Josef\tools\godot-4.8\` with a `godot.cmd` console
shim on PATH (`godot --version` → `4.8.stable.official.6b1d9928d`). No admin rights required.

```text
game/
├── project.godot          # config/features=PackedStringArray("4.8", "Forward Plus")
├── scenes/                # game scenes (placeholder for now)
├── scripts/               # typed GDScript only
├── tools/
│   ├── viewer.tscn        # studio viewer scene (root Node3D + viewer.gd)
│   └── viewer.gd          # typed GDScript studio: GLTFDocument load, studio, clips, PNG capture
└── assets/
    └── models/            # synced, verified GLBs from tools/asset-pipeline/sync-to-godot.mjs
```

## Verifying an asset (primary loop)

```bash
# 1) copy verified GLB(s) from models/ into game/assets/models/ (never symlinks)
node tools/asset-pipeline/sync-to-godot.mjs --file models/demo_mannequin/demo_mannequin_lod0.glb

# 2) run the studio viewer, freeze a clip time, save a real viewport PNG, exit 0
godot --path game res://tools/viewer.tscn -- \
  --model res://assets/models/demo_mannequin_lod0.glb \
  --clip idle --time 0.5 --camera iso \
  --out C:/Users/Josef/Documents/assets/models/demo_mannequin/preview_iso_idle_t0.50.png

# 3) structural PNG check, then inspect the image visually
node tools/asset-pipeline/verify-png.mjs models/demo_mannequin/preview_iso_idle_t0.50.png
```

Run from the repo root (the folder that contains `game/`, `models/`, `tools/`). `--model` and `--out`
accept `res://...` paths or absolute filesystem paths.

## `viewer.gd` CLI (arguments after `--`)

| Flag | Meaning |
| --- | --- |
| `--model <res://... \| abs path>` | GLB loaded at runtime with `GLTFDocument.new()` + `GLTFState.new()` (required for rendering) |
| `--clip <name\|index>` | Clip to play; default first clip. Unknown names fail with the available list |
| `--time <seconds>` | Freeze the clip at this time (clamped to clip length) via `AnimationPlayer.play` → `seek(t, true)` → `pause()` |
| `--camera front\|side\|iso\|quad` | Camera set (default `iso`). `quad` shows 4 SubViewport tiles: front, side, iso, back |
| `--out <file.png>` | Wait for `RenderingServer.frame_post_draw`, save `get_viewport().get_texture().get_image()` as PNG, print summary, `quit(0)` |
| `-h`, `--help` | Usage |

Without `--out` the viewer stays open (interactive).

## Stdout contract (used by the verification gate)

```text
VIEWER model=<abs path>
VIEWER meshes=<n> surfaces=<n> color0_surfaces=<n> textured_materials=<n>
VIEWER color0_check=PASS|FAIL
VIEWER skin_joints=<n>
VIEWER skin_bones=<b0>, <b1>, ...
VIEWER camera=<front|side|iso|quad>
VIEWER clips=<c0>, <c1>, ...
VIEWER animation_clip=<name> time=<sec> length=<sec> paused=true
VIEWER screenshot=<abs png> size=<w>x<h> bytes=<n>
VIEWER done
```

The viewer enables `vertex_color_use_as_albedo` with a clean white, texture-free
`StandardMaterial3D` override per surface, so `COLOR_0` always drives albedo.

## Studio

- Lighting: `WorldEnvironment` (neutral dark background, cool ambient color, Filmic tonemap) +
  `DirectionalLight3D` key (warm, shadows, 30 m shadow distance) + cool rim `DirectionalLight3D`.
- Floor: 48×48 m dark matte plane at Y = -0.002; flat 0.5 m grid (2 m major lines) built from thin
  boxes; +X red strip and +Z blue strip mark viewer side/front.
- Cameras: `ViewerCameraMain` (single view) and four `SubViewport` cameras for `quad`
  (top-left front, top-right side, bottom-left iso, bottom-right back), shared World3D.
- Window: 1280×800, `Forward Plus`.

## Rules

- Typed GDScript only (`game/tools/viewer.gd`, `game/scripts/`). No C#/.NET, no GDExtension.
- Do not edit `rig-ref/`; never import textures into asset GLBs; never use Blender MCP.
- Do not put engine code in `tools/asset-pipeline/`, `models/`, `rig-ref/`, or `examples/`.
- The optional Bevy viewer lives in `engines/bevy-viewer/` and is unrelated to this project.

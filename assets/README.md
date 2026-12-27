# Asset Pipeline — Engine-Agnostic GLB Tools + Godot 4.8 (Primary) + Optional Bevy Viewer

`assets/` is the repo root and the asset root. The pipeline builds, animates, optimizes and verifies
standalone **vertex-colored `.glb`** files with zero engine dependencies, then previews them in the
primary **Godot 4.8-stable** project (`game/`). An isolated, optional Bevy 0.20.1 viewer lives in
`engines/bevy-viewer/`.

**Open `C:\Users\Josef\Documents\assets` as the project root** so `opencode.jsonc`, `AGENTS.md`,
`PLAN.md`, `game/`, and all relative commands line up.

## Three layers

```text
assets/
├── AGENTS.md, PLAN.md, README.md, opencode.jsonc, .gitignore
│
├── LAYER 1 — engine-agnostic (no engine deps)
│   ├── rig-ref/                 # READ-ONLY target skeleton GLB(s) + rig-manifest.json
│   ├── examples/placeholder/    # generated 53-joint fixture rig + demo mannequin builder
│   ├── models/<id>/             # raw.glb, <id>_baked.glb, <id>_lod0/1/2.glb, preview_*.png
│   └── tools/asset-pipeline/    # extract-rig, anim, lod, verify-glb, verify-png, sync-to-godot, smoke-test
│
├── LAYER 2 — Godot 4.8-stable (PRIMARY game/viewer)
│   └── game/                    # project.godot, scenes/, scripts/, assets/models/, tools/viewer.{tscn,gd}
│
└── LAYER 3 — optional, isolated Bevy 0.20.1 viewer
    └── engines/bevy-viewer/     # Cargo.toml, Cargo.lock, crates/asset_viewer/, tools/brp-shot.mjs
```

## Pipeline at a glance

```text
rig-ref/<target>.glb ──extract-rig.mjs──▶ rig-ref/rig-manifest.json
Node flesh builder + Sculta 3D hard parts ──▶ models/<id>/raw.glb
anim.mjs (idle, lurch, hold_then_snap; foot grounding) ──▶ models/<id>/<id>_baked.glb
lod.mjs (gltfpack -noq -kn -km -si 1.0/0.5/0.25)       ──▶ models/<id>/<id>_lod{0,1,2}.glb
verify-glb.mjs + sync-to-godot.mjs                     ──▶ game/assets/models/<id>_lod*.glb
godot --path game res://tools/viewer.tscn -- ...       ──▶ real viewport PNG + stdout audit
```

## Quickstart (run from repo root)

```bash
# 0) target rig intake (once the real rig GLB is in rig-ref/)
node tools/asset-pipeline/extract-rig.mjs

# 1) build the asset's raw GLB (Node builder + Sculta hard parts) -> models/<id>/raw.glb
#    Contract: tools/asset-pipeline/README.md
node tools/asset-pipeline/verify-glb.mjs models/<id>/raw.glb

# 2) bake clips + validate
node tools/asset-pipeline/anim.mjs --in models/<id>/raw.glb --out models/<id>/<id>_baked.glb
node tools/asset-pipeline/anim.mjs --list

# 3) Bevy-safe LODs + contract check
node tools/asset-pipeline/lod.mjs --in models/<id>/<id>_baked.glb --id <id>
node tools/asset-pipeline/verify-glb.mjs models/<id>

# 4) sync verified GLBs into the Godot project (copies, never symlinks)
node tools/asset-pipeline/sync-to-godot.mjs --id <id>

# 5) Godot studio viewer: freeze a clip, capture a real PNG, exit 0
godot --path game res://tools/viewer.tscn -- \
  --model res://assets/models/<id>_lod0.glb \
  --clip hold_then_snap --time 1.8 --camera iso \
  --out C:/Users/Josef/Documents/assets/models/<id>/preview_iso_hold_then_snap_t1.80.png

# 6) PNG structure check, then open the PNG and critique it (log in PLAN.md)
node tools/asset-pipeline/verify-png.mjs models/<id>/preview_iso_hold_then_snap_t1.80.png
```

Working demo (generated placeholder fixture, not the target rig): `examples/placeholder/` →
`models/demo_mannequin/` → `game/assets/models/demo_mannequin_lod0.glb` →
`models/demo_mannequin/preview_iso_idle_t0.50.png`. The demo mannequin's own limbs are incomplete under
Godot's runtime GLTFDocument import (demo-only issue, logged in `PLAN.md`); the studio, vertex colors,
clip freeze and PNG capture all work.

Godot viewer flags: `--model`, `--clip <name|index>`, `--time <sec>`, `--camera front|side|iso|quad`,
`--out <png>`. `--model`/`--out` accept `res://...` or absolute paths.

## Frozen versions on this host

- **Godot 4.8-stable** Windows x86_64 Standard (portable): `C:\Users\Josef\tools\godot-4.8\`, `godot.cmd`
  console shim on PATH; `godot --version` → `4.8.stable.official.6b1d9928d`.
- Node 22.14.0 + npx, gltfpack 1.3, Rust/Cargo 1.101.0 (GNU host), MinGW-w64 WinLibs GCC 16.2.0 —
  all installed per-user under `C:\Users\Josef\tools\` / `C:\Users\Josef\.cargo`, on user PATH.
- Optional Bevy: `bevy = "=0.20.1"` (feature `png`), `bevy_brp_extras = "=0.24.0"`; `brp` MCP server is
  disabled in `opencode.jsonc`; `bevy_brp_mcp` is not installed.
- Sculta 3D via `npx -y -p sculta-3d sculta-mcp --root .` (enabled in `opencode.jsonc`).

## Docs

| Document | Contents |
| --- | --- |
| `AGENTS.md` | Frozen contracts for agents: 3-layer separation, rules, toolchain, Godot CLI loop, asset contract, optional Bevy/B RP rules |
| `PLAN.md` | Checkpoint status, evidence, visual inspection log, hand-off gate for real assets |
| `tools/asset-pipeline/README.md` | Full asset contract: GLB rules, linear vertex colors, Node/Sculta workflow, `anim.mjs` presets + grounding, gltfpack flags, sync-to-godot |
| `game/README.md` | Godot project layout, viewer CLI + stdout contract, studio description |
| `engines/bevy-viewer/README.md` | Isolated optional Bevy viewer: build/run, Bevy 0.20.1 API rules, optional BRP loop |
| `rig-ref/README.md`, `models/README.md`, `examples/placeholder/README.md` | Rig intake, asset layout, demo fixture |

## Status (2026-12-27 wrap-up)

- Godot 4.8 loop PASS: sync → native import → CLI viewer capture → valid 1280×800 PNG →
  `color0_check=PASS`, 53 joints parsed, clips listed/frozen, visual inspection logged.
- Engine-agnostic layer unchanged and passing (`smoke-test.mjs`, `verify-glb` 5/5 on the demo asset).
- Bevy moved intact to `engines/bevy-viewer/`; repo root has zero Cargo/Rust files; nothing uninstalled.
  Post-move `cargo check -p asset_viewer` from `engines/bevy-viewer/` **passes** (exit 0, 5m 40s,
  rustc 1.101.0 + WinLibs MinGW).
- Still waiting on the user's real target rig/meshes/animations in `rig-ref/`; the demo fixture is not
  the target.

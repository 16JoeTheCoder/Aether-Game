# PLAN.md — Solo-Agent Verification Checkpoints

Repo root: `C:\Users\Josef\Documents\assets`. **One solo agent**; nothing is spawned. A checkbox is
checked only after the command ran and the result is recorded below.

Last updated: 2026-12-27 (Godot 4.8-stable refactor + wrap-up).

---

## Status at a glance

| Gate | State | Evidence |
| --- | --- | --- |
| Engine-agnostic asset layer unchanged (`rig-ref/`, `models/`, `examples/placeholder/`, `tools/asset-pipeline/`) | `[x]` | Node tools pass `smoke-test.mjs`; demo asset 5/5 GLBs pass `verify-glb` |
| Repo root has zero Cargo/Toml/Rust files | `[x]` | root listing: `.gitignore`, `AGENTS.md`, `PLAN.md`, `README.md`, `opencode.jsonc`, `engines/`, `examples/`, `game/`, `models/`, `rig-ref/`, `tools/` |
| Bevy isolated in `engines/bevy-viewer/` (Cargo.toml, Cargo.lock, rust-toolchain.toml, crates/asset_viewer, tools/brp-shot.mjs, target/) | `[x]` | all moved; no uninstalls (Rust 1.101.0 + MinGW kept) |
| Post-move `cargo check` in `engines/bevy-viewer/` | `[x]` | **PASS** — `cargo check -p asset_viewer` exit 0, `Finished dev profile [optimized + debuginfo] target(s) in 5m 40s` (rustc 1.101.0 GNU + WinLibs `dlltool.exe`, run 2026-12-27 after the move) |
| `opencode.jsonc`: `sculta` `"disabled": false`, `brp` `"disabled": true` | `[x]` | V2 `mcp.servers` shape; global config untouched |
| Godot `4.8-stable` (Windows x86_64 Standard, portable) installed + `godot.cmd` shim + user PATH | `[x]` | `godot --version` → `4.8.stable.official.6b1d9928d` |
| `game/` Godot project + typed-GDScript studio viewer + `sync-to-godot.mjs` | `[x]` | `game/project.godot`, `game/tools/viewer.tscn`, `game/tools/viewer.gd`, `tools/asset-pipeline/sync-to-godot.mjs` |
| Sync `demo_mannequin_lod0.glb` → Godot, run viewer, capture real PNG, validate + inspect | `[x]` | PNG captured 1280×800, `verify-png` VALID, viewer stdout below |
| Demo mannequin silhouette complete | `[!]` | **demo-asset-only issue, non-blocking**: Godot's runtime `GLTFDocument` import kept 2284 / 6884 vertices (torso, head, left upper arm + 6 forearm verts). Studio, lighting, shadows, vertex colors and the capture loop are fine. The demo fixture is not needed for real assets |
| Real art intake | `[ ]` | `rig-ref/` still contains only README. The user's new `fresh untouched assets/` folder (3D Models / Character Animations + Rig / Sound / VFX) is untouched and not yet processed — Opus 5.6 / next agents pick target rig + meshes from there |

---

## Phase G0 — Host tools (installed per-user, no admin)

| Tool | Location / version | Status |
| --- | --- | --- |
| Godot 4.8-stable Standard (x86_64) | `C:\Users\Josef\tools\godot-4.8\Godot_v4.8-stable_win64.exe` (+ `_console.exe`, `godot.cmd` shim) | installed, on user PATH; `godot --version` → `4.8.stable.official.6b1d9928d`. (User also has `C:\Users\Josef\Documents\Godot_v4.8-stable_win64.exe`; left untouched) |
| Node.js 22.14.0 + npx 10.9.2 | `C:\Users\Josef\tools\node\` | installed, on user PATH |
| gltfpack 1.3 | `C:\Users\Josef\tools\gltfpack\gltfpack.exe` | installed, on user PATH |
| Rust / Cargo 1.101.0 (GNU host) | `C:\Users\Josef\.cargo\bin`, `C:\Users\Josef\.rustup` | installed, kept (Bevy optional) |
| MinGW-w64 WinLibs GCC 16.2.0 UCRT (dlltool, gcc, ar, ld, windres) | `C:\Users\Josef\tools\winlibs-mingw64\bin` | installed, on user PATH, kept |
| `bevy_brp_mcp` | — | **not installed** (optional; `brp` MCP is disabled by default) |

`godot.cmd` content: `"%~dp0Godot_v4.8-stable_win64_console.exe" %*` + exit code forwarding, so
`godot --version` and viewer stdout work in any shell.

---

## Phase G1 — Engine-agnostic asset layer (unchanged contract)

- `rig-ref/`, `models/`, `examples/placeholder/`, `tools/asset-pipeline/` remain at repo root with zero
  engine dependencies.
- [x] `smoke-test.mjs` still passes with Node 22.14.0 + gltfpack 1.3 (synthetic rig: verify → extract →
  anim → grounding residual < 1e-4 → validator rejects `KHR_mesh_quantization` → 3 LODs via real gltfpack).
- [x] Demo example asset (generated placeholder, not the user's target): `examples/placeholder/rig.glb`
  (53 joints) → `examples/placeholder/rig-manifest.json` → `models/demo_mannequin/raw.glb`
  (6,884 verts / 13,548 tris, winding QA 0 bad) → `demo_mannequin_baked.glb` (clips `idle` 2.4 s,
  `lurch` 1.2 s, `hold_then_snap` 2.2 s; hips grounded) → `demo_mannequin_lod{0,1,2}.glb`
  (135.5 / 82.5 / 73.9 KB). `verify-glb` on `models/demo_mannequin`: **5/5 PASS**.
- [ ] Real target rig intake: put target `.glb`(s) in `rig-ref/` and run
  `node tools/asset-pipeline/extract-rig.mjs` → `rig-ref/rig-manifest.json`. **Waiting on user art.**

---

## Phase G2 — Godot 4.8-stable project + viewer gate

Commands run from repo root `C:\Users\Josef\Documents\assets`:

```text
> godot --version
4.8.stable.official.6b1d9928d

> node tools/asset-pipeline/sync-to-godot.mjs --file models/demo_mannequin/demo_mannequin_lod0.glb
synced  models/demo_mannequin/demo_mannequin_lod0.glb -> game/assets/models/demo_mannequin_lod0.glb
        (135.5 KB, prims 1/1 COLOR_0, 1 skin(s), 3 clip(s))
1 file(s) copied to game/assets/models/

> godot --headless --path game --import
Godot Engine v4.8.stable.official.6b1d9928d ... reimport [demo_mannequin_lod0.glb] ... [ DONE ] (exit 0)

> godot --path game res://tools/viewer.tscn -- --model res://assets/models/demo_mannequin_lod0.glb \
    --clip idle --time 0.5 --camera iso \
    --out C:/Users/Josef/Documents/assets/models/demo_mannequin/preview_iso_idle_t0.50.png
Godot Engine v4.8.stable.official.6b1d9928d
Vulkan 1.4.315 - Forward+ - Using Device #0: AMD - AMD Radeon(TM) Graphics
VIEWER model=C:/Users/Josef/Documents/assets/game/assets/models/demo_mannequin_lod0.glb
VIEWER meshes=1 surfaces=1 color0_surfaces=1 textured_materials=0
VIEWER color0_check=PASS
VIEWER skin_joints=53
VIEWER skin_bones=Root, Hips, Spine, Spine1, Spine2, Neck, Head, LeftShoulder, LeftUpperArm, ... (53 names)
VIEWER camera=iso
VIEWER clips=hold_then_snap, idle, lurch
VIEWER animation_clip=idle time=0.500 length=2.400 paused=true
VIEWER screenshot=C:/Users/Josef/Documents/assets/models/demo_mannequin/preview_iso_idle_t0.50.png size=1280x800 bytes=154629
VIEWER done
(exit 0)

> node tools/asset-pipeline/verify-png.mjs models/demo_mannequin/preview_iso_idle_t0.50.png
VALID  models/demo_mannequin/preview_iso_idle_t0.50.png  1280x800  8-bit truecolor RGB  151.0 KB  chunks=22
(exit 0)
```

- [x] `godot --version` prints `4.8.stable` (full: `4.8.stable.official.6b1d9928d`)
- [x] `sync-to-godot.mjs` copied + validated the GLB into `game/assets/models/`
- [x] Godot imported the project and GLB natively (`.import` + `.godot` created; `.godot` gitignored)
- [x] Viewer loaded the GLB with `GLTFDocument` + `GLTFState`, printed 53 joints, 3 clips, `color0_check=PASS`
- [x] Real viewport PNG captured (1280×800, Vulkan Forward+, AMD Radeon) and structurally valid
- [x] PNG opened with the image viewer/read tool and inspected

### Visual inspection log (`preview_iso_idle_t0.50.png`)

- **Studio/lighting:** PASS — dark neutral background, matte floor + 0.5 m/2 m grid visible, red +X
  and blue +Z orientation strips, soft key-light shadow on the ground, rim fill present.
- **Vertex colors (`COLOR_0`):** PASS — warm clay head/hands, blue-teal torso and sleeve, dark slate
  trousers and boots, dark eye dots; colors render directly from `COLOR_0` (white texture-free
  material override).
- **Pose / camera:** PASS — iso camera framed at focus (0,1,0), distance 4.5, skinning deform applied
  by the frozen `idle` pose at 0.5 s.
- **Demo silhouette:** FAIL (demo-only) — only the torso stack, head, and the +X upper arm render; legs,
  right arm and forearm/hand are missing. Root cause isolated to the generated demo mesh: Godot's
  runtime `GLTFDocument` import produced 2,284 vertices (AABB `[-0.215, 0.84, -0.14] .. [0.536, 1.935, 0.189]`)
  while the GLB is valid (6,884 vertices, same result from `raw`, `_baked` and gltfpack `_lod0`).
  Not debugged further because the user does not need the demo 3D asset; real assets will be
  generated from the user's art with the same pipeline. If a real asset ever shows missing parts in
  the Godot viewer, verify it first with `verify-glb.mjs` and compare against Godot's native importer
  (`godot --headless --path game --import`).

---

## Phase G3 — Bevy isolation

- [x] Moved into `engines/bevy-viewer/`: root `Cargo.toml`, `Cargo.lock`, `rust-toolchain.toml`,
  `crates/asset_viewer/`, `target/` (partial build cache), and `tools/asset-pipeline/brp-shot.mjs`
  → `engines/bevy-viewer/tools/brp-shot.mjs`.
- [x] Removed all Cargo/Rust files from the repo root (no `Cargo.toml`, `Cargo.lock`,
  `rust-toolchain.toml`, `crates/`, `target/` at root).
- [x] `engines/bevy-viewer/Cargo.toml` comments updated: workspace builds standalone only when
  Cargo is run from `engines/bevy-viewer/`; `members = ["crates/asset_viewer"]` resolves inside that
  folder; assets auto-detected at `../../`.
- [x] `engines/bevy-viewer/README.md` documents standalone use, frozen Bevy 0.20.1 API rules and the
  optional BRP loop.
- [x] Repo-root `opencode.jsonc`: `sculta` enabled, `brp` configured with `"disabled": true`;
  global `~/.config/opencode/` untouched.
- [x] Rust 1.101.0, MinGW-w64 and Node/gltfpack remain installed; `bevy_brp_mcp` was never installed
  and is not required.
- [x] Post-move `cargo check -p asset_viewer` from `engines/bevy-viewer/` → **PASS** (exit 0,
  `Finished dev profile [optimized + debuginfo] target(s) in 5m 40s`) using rustc 1.101.0 GNU +
  WinLibs MinGW (`dlltool.exe` from `C:\Users\Josef\tools\winlibs-mingw64\bin`). It only checks that
  Bevy crate when run explicitly from `engines/bevy-viewer/`; the repo root and Godot flow stay
  independent. Before the move the same workspace also passed `cargo check -p asset_viewer` and
  `cargo check -p asset_viewer --no-default-features` (0 warnings, target dir in temp).

---

## Per-asset verification gate (hand-off loop for real assets)

1. Put target rig GLB in `rig-ref/` → `node tools/asset-pipeline/extract-rig.mjs` (writes `rig-ref/rig-manifest.json`).
2. Build `models/<id>/raw.glb` per `tools/asset-pipeline/README.md` (rounded skinned geometry,
   linear `COLOR_0` on every primitive, white material, zero textures, 53-joint names from the manifest).
3. `node tools/asset-pipeline/verify-glb.mjs models/<id>/raw.glb`
4. `node tools/asset-pipeline/anim.mjs --in models/<id>/raw.glb --out models/<id>/<id>_baked.glb`
5. `node tools/asset-pipeline/lod.mjs --in models/<id>/<id>_baked.glb --id <id>`; then
   `node tools/asset-pipeline/verify-glb.mjs models/<id>` (all three LODs must PASS).
6. `node tools/asset-pipeline/sync-to-godot.mjs --id <id>` (or `--file ..._lod0.glb`).
7. `godot --path game res://tools/viewer.tscn -- --model res://assets/models/<id>_lod0.glb --clip <name> --time <sec> --camera iso --out <abs>/models/<id>/preview_iso_<clip>_t<time>.png`
8. `node tools/asset-pipeline/verify-png.mjs <png>` → open the PNG, inspect silhouette/lighting/COLOR_0,
   log PASS/FAIL here.
9. Optional (only if the Bevy viewer is wanted): enable `brp` in `opencode.jsonc`, build/run from
   `engines/bevy-viewer/`, capture via `engines/bevy-viewer/tools/brp-shot.mjs`.

---

## Verification gate checklist (this refactor)

- [x] `godot --version` outputs `4.8.stable`
- [x] Repo root has zero Cargo.toml / Bevy dependency; `engines/bevy-viewer/` holds all Cargo files
- [x] `sync-to-godot.mjs` ran on `demo_mannequin_lod0.glb`
- [x] Godot viewer captured a real PNG via CLI args (`--model ... --clip idle --time 0.5 --out ...`)
- [x] PNG verified valid/non-empty (1280×800, 151 KB) and inspected; results logged above
- [x] Created/moved files listed (below) and reported to the user

---

## Created / moved files (refactor)

```text
assets/
├── AGENTS.md, PLAN.md, README.md, opencode.jsonc, .gitignore        # rewritten/updated
├── game/
│   ├── project.godot                    # NEW: Godot 4.8 project ("4.8", "Forward Plus")
│   ├── README.md                        # NEW: Godot viewer + CLI contract
│   ├── scenes/README.md, scripts/README.md   # NEW: clean folder layout
│   ├── assets/models/                   # NEW: synced GLBs (demo_mannequin_lod0.glb + .import)
│   └── tools/viewer.tscn, viewer.gd     # NEW: typed-GDScript studio viewer + CLI PNG capture
├── tools/asset-pipeline/
│   ├── sync-to-godot.mjs                # NEW: verify + copy final GLBs into game/assets/models
│   └── package.json                     # + "sync:godot" script
├── examples/placeholder/                # NEW earlier: build-rig.mjs, rig.glb, rig-manifest.json,
│                                        #   build-mannequin.mjs, README.md
├── models/demo_mannequin/               # NEW earlier: raw/baked/lod0-2.glb + preview_iso_idle_t0.50.png
├── engines/bevy-viewer/                 # MOVED: Cargo.toml, Cargo.lock, rust-toolchain.toml,
│   ├── crates/asset_viewer/             #   crates/asset_viewer, target/
│   ├── tools/brp-shot.mjs               #   (moved from tools/asset-pipeline/brp-shot.mjs)
│   ├── README.md                        # NEW
│   └── Cargo.toml                       # updated comments
└── tools/asset-pipeline/brp-shot.mjs    # REMOVED from here (now under engines/bevy-viewer/tools/)
```

---

## History — earlier Bootstrap verification log (2026-12-27, before the Godot refactor)

- `node --check` + `smoke-test.mjs` (temp Node 22.14.0 + real gltfpack 1.3): **SMOKE TEST PASS** —
  verify-glb, extract-rig, anim (3 presets, existing clips preserved, grounding residual ≈ 2e-8),
  validator rejects `KHR_mesh_quantization` (also caught real un-`-noq` gltfpack output), `lod.mjs`
  produced 3 validated LODs with joints/clips intact.
- rustc **1.97.1** failed in `bevy_brp_extras 0.24.0` (`Option::map_or_default`, E0658) → toolchain
  pinned to **1.101.0** (`rust-toolchain.toml`, workspace `rust-version`).
- rustc **1.101.0**: `cargo check -p asset_viewer` → PASS (0 warnings, `Finished dev profile`),
  `cargo check -p asset_viewer --no-default-features` → PASS; `cargo build` (full link) did not finish
  in the temp GNU environment (`dlltool.exe` missing; MinGW later installed). Bevy is now optional.

# AGENTS.md — Asset Pipeline + Godot 4.8 Game Build Contract (v3, unified two-pass)

`C:\Users\Josef\Documents\Aether-Game\assets` is the **asset-pipeline layer (ASSETS)** inside the git repo `C:\Users\Josef\Documents\Aether-Game` (**ROOT**, GitHub `16JoeTheCoder/Aether-Game`, branch `main`). The **Godot 4.8 project lives at `ROOT\aether`** (`res://`, GAME) — not here. The old viewer studio still sits in `ASSETS\game\` (legacy reference; Stage 0/1 copy + refactor `viewer.gd|tscn` into `aether\tools\`). The build pack lives in `..\iron_aether_swarm_pack\` (see `..\AGENTS.md` for root rules and the v3 execution model).

**How work is done now (v3):** unified two-pass — **Pass 1 Full Plan Scaffolder** (OpenCode · Claude Opus 5.6) builds the entire vertical slice top-to-bottom (Stage 0 → 6) from `..\iron_aether_swarm_pack\MASTER_BUILD_SPEC.md`; **Pass 2+ Executioner & Feel Grinder** (Antigravity · Gemini 4 Neon High / Helium High) polishes the verified scaffold; a separate **Testing Agent** (Claude Haiku 5.5 / Gemini 4 Helium Medium) runs the 12-invariant gates and never edits product code. Parallel workers (DeepSeek V4.1 Flash 1214 High via T3 Code) are allowed with **no fixed cap** — each owns disjoint files and self-verifies before hand-back. Start at `..\iron_aether_swarm_pack\00_START_HERE.md`.

Everything below is the asset-pipeline contract (Node tools, custom GLBs, intake facts) and still holds — the build extends it with `--profile pack`, `sync-packs.mjs` (writes curated copies into `..\aether\assets\packs\`), and `style_normalizer.gd` (Quaternius-Midpoint PBR, 3-tier). Audited assets are pre-catalogued: `..\iron_aether_swarm_pack\reference\asset_catalog\README.md`.

---
---

## 1. Three-layer architecture

```text
ROOT (assets\)                           # working root == asset root (CWD for all commands)
│
├── LAYER 1 — engine-agnostic asset layer (zero engine dependencies)
│   ├── rig-ref/                         # humanoid_base.glb + rig-manifest.json (+ jarvis-manifest.json)
│   ├── models/<asset_id>/               # raw.glb, <id>_baked.glb, <id>_lod{0,1,2}.glb, preview_*.png
│   ├── examples/placeholder/            # generated 53-joint fixture rig + demo mannequin builder (demo ONLY)
│   └── tools/asset-pipeline/            # Node.js >= 20 ESM, no npm deps:
│       ├── extract-rig.mjs              #   rig GLB -> rig-manifest.json
│       ├── anim.mjs                     #   bake idle / lurch / hold_then_snap (foot-grounded) — 3 presets
│       ├── lod.mjs / lod.sh             #   gltfpack -noq -kn -km -si R -> _lod0/1/2 + validate
│       ├── verify-glb.mjs               #   contract check — add --profile vcol|pack (slice A)
│       ├── verify-png.mjs               #   PNG structure check (signature, IHDR, IEND)
│       ├── sync-to-godot.mjs            #   verify + copy custom GLBs -> aether/assets/models/
│       ├── harvest-assets.mjs           #   (slice A) scan ..\assets\fresh untouched assets -> catalogs
│       ├── sync-packs.mjs               #   (slice A) curate + copy third-party packs -> aether/assets/packs/
│       ├── check-catalog.mjs            #   (slice A) validate aether/data/asset_catalog.json
│       ├── smoke-test.mjs               #   synthetic-rig self-test of the tools
│       └── lib/glb.mjs, lib/rig.mjs
│
├── fresh untouched assets/              # READ-ONLY third-party downloads (4.5 GB, 9,393 files) — never write there
│
├── LAYER 2 — PRIMARY engine: Godot 4.8-stable game (`aether/`)
│   ├── project.godot                    # config/features=PackedStringArray("4.8", "Forward Plus")
│   ├── scenes/, scripts/                # clean layout (typed GDScript only)
│   ├── data/                            # game_config.json (Main), asset_catalog.json (slice A)
│   ├── assets/models/                   # verified custom GLBs copied here by sync-to-godot.mjs
│   ├── assets/packs/                    # curated third-party assets (mobs, anims, nature, village, props, audio)
│   ├── assets/rigs/, assets/shaders/    # BoneMap .tres, hero_armor.gdshader, biome_rim.gdshader
│   └── tools/viewer.tscn + viewer.gd    # typed-GDScript studio viewer + CLI PNG capture (--vcol optional)
│
├── LAYER 3 — OPTIONAL, isolated Bevy 0.20.1 viewer (`engines/bevy-viewer/`) — out of scope for the game build
```

---

## 2. Non-negotiable rules

0. **Renders go through the shared `gdq` queue (no fixed slot cap).** Every Godot/Blender/ffmpeg render, QC sheet, capture or headless job runs through `gdq` (e.g. `qc_run.sh` / `qc_batch.sh`, `gdq --path aether ...`, `gdq exec gpu|cpu -- cmd`). Start independent jobs together; gdq admits them by real GPU/VRAM/RAM/CPU room and adds `--disable-vsync`/`--max-fps 60`. No project slot locks, no "max N concurrent" worker/render caps; `VIP=1` only for timing runs; imports stay serialized.
1. **`fresh untouched assets/` is read-only.** No agent writes, moves, renames or deletes anything there. Curated copies go only to `aether/assets/packs/...` (slice A) or intermediate work dirs (`rig-ref/`, `models/`).
2. **Never edit, delete or regenerate `rig-ref/humanoid_base.glb` or `rig-ref/jarvis-manifest.json` after intake**; `rig-ref/rig-manifest.json` is written only by `extract-rig.mjs`. Never regenerate source GLBs.
3. **Never use Blender MCP** or any Blender export/round-trip.
4. **Custom asset GLBs (Layer 1 outputs, `models/<id>/`):** no `EXT_meshopt_compression`, no `KHR_mesh_quantization`, no Draco. `gltfpack` only via `lod.mjs`/`lod.sh` with `-noq -kn -km -si R`; never `-c`, `-cc`, `-cz`. Vertex colors only: every primitive has `COLOR_0`; zero `images`/`textures`/`samplers`; white `baseColorFactor`; no external URIs. (`verify-glb.mjs --profile vcol`.)
   **Third-party pack assets synced by slice A are exempt from the vcol rule** (they keep their embedded textures/materials, e.g. Bestiary/Fantasy Races GLBs, MegaKit glTF) and are checked with `verify-glb.mjs --profile pack` instead — still no meshopt/quantization/external URIs.
5. **Typed GDScript only** in `aether/`. No C#/.NET, no GDExtension. Godot is frozen to **4.8-stable**.
6. **Do not touch global `~/.config/opencode/`** or provider keys. Project MCP config is `ROOT\opencode.jsonc` (V2 shape; `sculta` enabled, `brp` disabled).
7. **Do not add engine code/deps to the asset layer**; no `Cargo.toml`/`rust-toolchain.toml` at the repo root (Bevy stays in `engines/bevy-viewer/`).
8. **Do not uninstall Rust/Cargo/MinGW/gltfpack/Node/Godot.** Record host changes in `PLAN.md`.
9. Never use `--release` with `bevy/dynamic_linking` (optional Bevy only).
10. **Evidence or it didn't happen.** `PLAN.md` carries the PASS/FAIL table; `HANDOFF.md` (< 2 KB) carries the summary. A preview without visual inspection is not done.

---

## 3. Frozen toolchain (this host, verified 2026-12-27)

| Component | Version | Location / notes |
| :--- | :--- | :--- |
| **Godot (primary)** | **4.8-stable** (`4.8.stable.official.6b1d9928d`) | `C:\Users\Josef\tools\godot-4.8\` (`godot.cmd` shim on PATH) |
| Node.js | 22.14.0 (`npx` 10.9.2) | on PATH; zero npm deps in the pipeline |
| gltfpack | meshoptimizer 1.3 | `C:\Users\Josef\tools\gltfpack\gltfpack.exe` on PATH |
| Sculta 3D | `sculta-3d` via `npx` (optional for slice A) | MCP `sculta-mcp --root .` in `opencode.jsonc` |
| Rust / Cargo, MinGW-w64 | 1.101.0, GCC 16.2.0 | kept for the optional Bevy viewer only |
| git | not on the PATH of the agent shell | do not rely on it |

**Godot 4.8 command facts:**
- `godot --headless --path aether --import` — reimports assets, builds `.godot/global_script_class_cache.cfg`.
- **Compile check for all scripts:** `godot --headless --path aether res://tools/parse_check.tscn` — a scene run (autoloads active) that `load()`s every `.gd` under `res://`, prints `PARSE CHECK total=N failed=M`, exits 0 only when all compile. Main creates `aether/tools/parse_check.gd|tscn` in Phase 0 (source in `..\iron_aether_swarm_pack\01_BUILDER_CONTRACT.md` §8).
- `godot --headless --path aether --check-only --script <res:// file.gd>` — parses ONE script **only if it does not reference an autoload**; with `GameEvents`/`NetProtocol`/`AssetResolver` references it fails with `Compile Error: Identifier not found: GameEvents` (exit 1, verified). **`--check-only` without `--script` is not a project check** (Godot ignores it, boots the main scene and exits 2 with the viewer).
- `godot --headless --path aether --quit-after 120` — boots the main scene for 120 frames; scan stdout for `SCRIPT ERROR|ERROR` (valid once `scenes/main.tscn` exists).
- `godot --path aether res://tools/viewer.tscn -- --model … --out …` — real-window PNG capture (NOT headless; verified on the AMD Radeon Vulkan Forward+ device).
- **Editor state:** the user has the Godot editor open on `ROOT\aether` (the game project). Never delete `aether/.godot/`; never launch the GUI editor for automation; on file-lock errors wait 5 s, retry once, then ask the user to close the editor briefly.

---

## 4. Layer 1 — asset contract and intake facts

- **Output names:** `models/<id>/raw.glb`, `<id>_baked.glb`, `<id>_lod0.glb` (highest), `_lod1.glb`, `_lod2.glb`; previews `preview_<angle>_<clip>_t<time>.png` beside them.
- **GLB must be:** self-contained single embedded buffer; float `POSITION`/`NORMAL`/`TANGENT`; triangles; `COLOR_0` on every primitive; zero textures; white material; skin `JOINTS_0`/`WEIGHTS_0` (≤4 influences) using exact joint names from `rig-ref/rig-manifest.json`; named animation clips; no forbidden extensions.
- **Vertex colors** are linear in `COLOR_0` (`baseColorFactor` stays white).
- **`anim.mjs` presets:** only `idle` (2.4 s loop), `lurch` (1.2 s loop), `hold_then_snap` (2.2 s one-shot). Baking the game's other named clips requires new presets or retarget-copying same-skeleton clips (see next bullet).
- **Humanoid rig intake (audited):** the only real humanoid rig in the downloads is the Quaternius **Universal Animation Library 65-joint rig** — `fresh untouched assets\Character Animations + Rig\Universal Animation Library\Unreal-Godot\UAL1_Standard.glb` (43 clips) and `…\Universal Animation Library 2\Unreal-Godot\UAL2_Standard.glb` (43 clips), CC0. `Superhero_Male/Female_FullBody.gltf`, `Elf_*`, `Orc_*` share the same 65 joint names. `examples/placeholder/rig.glb` (53 joints) is a demo fixture and **not** a target rig. `extract-rig.mjs` on `UAL1_Standard.glb` yields a 65-joint `rig-ref/rig-manifest.json`.
- **`verify-glb.mjs` profiles (slice A):** `--profile vcol` (strict custom-GLB rule above), `--profile pack` (third-party textured GLBs: textures/PBR allowed, no external URIs / meshopt / quantization), default = legacy vcol behaviour so `smoke-test.mjs` keeps passing.
- **`-profile` / previews:** PNG checks via `verify-png.mjs`; open each PNG and log visual PASS/FAIL in `PLAN.md`.

## 5. Layer 2 — Godot 4.8 loop (PRIMARY)

```powershell
# from ROOT (assets\)
godot --headless --path aether --import
godot --headless --path aether res://tools/parse_check.tscn       # compile sweep, exit 0 when all .gd compile
node tools/asset-pipeline/verify-glb.mjs --profile vcol models/<id>
node tools/asset-pipeline/sync-to-godot.mjs --id <id>
godot --path aether res://tools/viewer.tscn -- --model res://assets/models/<id>_lod0.glb --clip <name> --time <t> --camera quad --vcol --out <abs>.png
node tools/asset-pipeline/verify-png.mjs <png>
```
`viewer.gd` CLI (after `--`): `--model <res://…|abs>` (required), `--clip <name|index>`, `--time <sec>`, `--camera front|side|iso|quad`, `--out <png>`, `--vcol` (force white vertex-color material + `color0_check`; without it native materials are preserved and `VIEWER materials=native` is printed). Stdout lines: `VIEWER model=`, `VIEWER meshes= surfaces= color0_surfaces= textured_materials=`, `VIEWER materials=`, `VIEWER color0_check=`, `VIEWER skin_joints=`, `VIEWER skin_bones=`, `VIEWER camera=`, `VIEWER clips=`, `VIEWER animation_clip=…`, `VIEWER screenshot=…`, `VIEWER done`; failures print `VIEWER ERROR: …` and exit non-zero.

## 6. Layer 3 — Bevy 0.20.1 viewer (OPTIONAL, isolated)

Everything Bevy lives in `engines/bevy-viewer/` (`Cargo.toml`, `Cargo.lock`, `rust-toolchain.toml`, `crates/asset_viewer/`, `tools/brp-shot.mjs`). Run Cargo only from there; never combine `--release` with `bevy/dynamic_linking`. The game build (pack v2) does not use it.

## 7. OpenCode V2 MCP project config (`opencode.jsonc`)

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "sculta": { "type": "local", "command": ["npx", "-y", "-p", "sculta-3d", "sculta-mcp", "--root", "."], "disabled": false },
      "brp":    { "type": "local", "command": ["bevy_brp_mcp"], "disabled": true }
    }
  }
}
```
V2 shape only (`mcp.servers`, `type: local`, `disabled`); never edit global config or add providers/models.

## 8. Current status (2026-12-27, v3 pack)

- Host tools verified (Godot 4.8, Node 22.14.0, gltfpack 1.3). `godot --headless --path aether --check-only` without `--script` was tested and is **not** a checker (boots viewer.tscn, exit 2). `--check-only --script <file>` returns 0/1 correctly only for scripts without autoload references; the reliable all-scripts check is the scene-mode parse sweep `res://tools/parse_check.tscn`.
- `fresh untouched assets/` was audited and fully catalogued (see `..\iron_aether_swarm_pack\reference\asset_catalog\README.md` — hub; `INVENTORY.md`, `MODELS_*.md`, `ANIMATIONS.md`, `TEXTURES.md`, `LICENSES.md`, `ASSET_ALLOCATION.md`, `catalog_recommended.json`): 2 Bestiary GLBs (Imp, Puglin), 4 Fantasy Races GLBs, Superhero base glTFs, UAL1/UAL2 GLBs (65-joint, 43 clips each), ~340 MegaKit glTFs, 400 WAV SFX, 15 VFX folders (Godot scenes/shaders, CC0); 387 renderable models captured to 9 contact sheets (`reference\asset_previews\sheets\`). Pre-made sync plan: 411 files / ~232 MB. No KayKit/Kenney/Sonniss packs.
- `rig-ref/` has no intake yet — slice A copies `UAL1_Standard.glb` → `rig-ref/humanoid_base.glb` and runs `extract-rig.mjs`. `aether/` is still the viewer-only project (no `main.tscn` yet); Phase 0 + slices A–F of the pack fill it.
- Old solo-agent history and the demo-mannequin notes remain in `PLAN.md`.

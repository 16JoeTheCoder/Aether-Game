---
trigger: glob
globs: "aether/**, assets/tools/asset-pipeline/**, assets/models/**, assets/rig-ref/**, iron_aether_swarm_pack/**"
description: "Iron Aether Swarm (Godot 4.8) build rules: two-pass execution (Opus 5.6 Scaffolder -> Antigravity Executioner), paths, verified Godot commands, audited asset facts, v2.1 registry."
---

# Iron Aether Swarm build rules (glob-scoped)

- Pack: `iron_aether_swarm_pack\` — read `MASTER_BUILD_SPEC.md`, `00_START_HERE.md` (roles + kickoff prompts), `01_BUILDER_CONTRACT.md` (Stage 0, registry §6 + §10 v2.1), then the stage checklist `tall\<A–F>.md` you are working on.
- Paths: ROOT = `C:\Users\Josef\Documents\Aether-Game` (git root) · GAME = `ROOT\aether` (Godot 4.8 project = `res://`, open in the Godot editor) · ASSETS = `ROOT\assets` (tools, models, rig-ref, legacy viewer `game\`, SRC = `fresh untouched assets\` READ-ONLY). Never write in SRC.
- Roles (v3, unified two-pass): **Pass 1 Scaffolder** = OpenCode · Claude Opus 5.6 (whole Pass 1 top-to-bottom, Stage 0→6; dynamic helpers only where they genuinely help) → **Pass 2+ Executioner** = Antigravity · Gemini 4 Neon (High) / Helium (High) (feel & polish passes, logs in `PLAN.md`) → **Testing Agent** = Haiku 5.5 / Helium 4 Medium (never edits product code). No isolated worker specs, no 5-worker fan-out.
- Typed GDScript only. Tuning from `aether\data\game_config.json`. No compile-time `preload()` of files another agent may still be writing — use `AssetResolver` / `PhysicsImpactBus` / guarded runtime `load()`.
- Compile check: `godot --headless --path aether --import` first, then `godot --headless --path aether res://tools/parse_check.tscn` (`PARSE CHECK total=N failed=0`, exit 0). `--check-only` WITHOUT `--script` boots the main scene and is NOT a check; `--check-only --script <file>` fails with `Identifier not found: GameEvents` on autoload-referencing scripts (standalone scripts like `viewer.gd` only).
- Editor is open on `aether\`: automate headless only, never delete `aether\.godot\`, never launch the GUI editor; only `viewer.tscn` PNG capture runs non-headless. Never edit `~/.config/opencode/` or provider keys. git is at `C:\Program Files\Git\cmd\git.exe` (not on PATH); never commit `assets/fresh untouched assets/` or `assets/engines/`.
- Godot 4.8 guardrails: native `Trail3D` for trails; Jolt Physics + non-allocating space queries; no GDScript file may inherit its own inner class (GameTypes structs stay flat composed classes).
- Assets are pre-catalogued/priced: never scan SRC — use `reference\asset_catalog\README.md` → `ASSET_ALLOCATION.md` + `catalog_recommended.json` (411-file sync manifest + ready catalog). Audio: `reference\AUDIO_ALLOCATION.md`; VFX: `reference\VFX_ALLOCATION.md`; sheets: `reference\asset_previews\sheets\`. Audited facts: 65-joint UAL rig (not 53), JARVIS 8 sockets, WAV SFX only (synth stems), Binbun VFX = Godot scenes (optional; procedural primary), no KayKit/Kenney/Sonniss. Custom-GLB rule stays: vertex colors only, no textures, `gltfpack -noq -kn -km -si R`, no Blender. `style_normalizer.gd` (EditorScenePostImport) normalizes synced pack materials to the Quaternius midpoint.
- Hard cuts: playable Heroes #2–#5 (only HeroKitResource slots + lobby holographic silhouettes), persistent open-world save, Blender MCP, Rust/Bevy work, wood/stone/scrap chopping, +% passive stat chests.

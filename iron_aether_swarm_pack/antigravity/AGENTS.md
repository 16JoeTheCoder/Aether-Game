# AGENTS.md — Iron Aether Swarm (repo root: `C:\Users\Josef\Documents\Aether-Game`)

Godot **4.8-stable** (Forward+, Jolt Physics 5.6.0, strictly typed GDScript) stylized superhero open-world survival game — Iron Man archetype hero + JARVIS companion, 1–5P co-op, 4 biomes, Ashen Colossus boss. GitHub `16JoeTheCoder/Aether-Game`, branch `main`. Built from the pack in `iron_aether_swarm_pack\`.

## Layout

| Path | What it is |
| :--- | :--- |
| `iron_aether_swarm_pack\` | **The build pack.** Start at `MASTER_BUILD_SPEC.md` → `00_START_HERE.md` → `01_BUILDER_CONTRACT.md` → `02_MASTER_GDD.md` → stage checklists `tall\<A–F>.md` |
| `aether\` | **The Godot 4.8 project (`res://`, GAME).** Open in the user's Godot editor. Scaffold creates `scenes/`, `scripts/`, `data/`, `tools/`, `assets/` here |
| `assets\` | Asset-pipeline layer (ASSETS): `tools\asset-pipeline\` (Node ESM tools), `models\`, `rig-ref\`, legacy viewer studio `game\`, `engines\bevy-viewer\` (git-ignored, out of scope) |
| `assets\fresh untouched assets\` | **READ-ONLY** third-party downloads (SRC, 4.5 GB, git-ignored). Never write, move or delete anything inside; never copy it wholesale |
| `.agents\` | Antigravity customizations: `rules\iron-aether.md`, `agents\iron-super-builder.md` (Pass 1 Scaffolder), `agents\iron-executioner.md` (Pass 2+ Feel Grinder), `agents\iron-testing-agent.md`, `skills\iron-aether-build\SKILL.md` |

## Execution model (v3 — Unified Two-Pass)

| Role | Tool / model | Count | Job |
| :--- | :--- | :--- | :--- |
| **Pass 1 — Full Plan Scaffolder** | OpenCode · Claude Opus 5.6 | 1 run | Reads `MASTER_BUILD_SPEC.md` + contract + config + catalog hub. Builds the entire Pass 1 slice top-to-bottom, **Stage 0 → Stage 6**. No isolated worker specs; dynamic helper subagents only where parallel work genuinely helps (e.g. Testing Agent). |
| **Pass 2+ — Executioner & Feel Grinder** | Antigravity · Gemini 4 Neon (High) / Helium (High) | 1+ passes | Iterative polish on the verified scaffold: flight/camera feel, boss choreography + climbable Colossus anchors, VFX/audio timing, ENet sync, `--quick-test` playtests. Logs `PLAN.md → ## Execution Pass Log`. |
| **Testing Agent** | Claude Haiku 5.5 / Gemini 4 Helium (Medium) | 1 per round | Gates + 12-invariant `smoke_test` + `PLAN.md` evidence + `HANDOFF.md`. Never edits product code. |

Kickoff prompts for all three are in `iron_aether_swarm_pack\00_START_HERE.md` §6 / §6b / §6c.

## Non-negotiables

- **Never write** in `assets\fresh untouched assets\`. Curated copies only → `aether\assets\packs\…` / `aether\assets\models\…`.
- **Strictly typed GDScript.** All tuning from `aether\data\game_config.json`. No compile-time `preload()` of assets/scripts another agent may still be writing — use `AssetResolver` / `PhysicsImpactBus` / guarded runtime `load()`.
- **Compile check:** `godot --headless --path aether --import` first, then the scene-mode sweep `godot --headless --path aether res://tools/parse_check.tscn` (`PARSE CHECK total=N failed=0`, exit 0). `--check-only` **without** `--script` boots the main scene and proves nothing; `--check-only --script <file>` fails with `Identifier not found: GameEvents` on autoload-referencing scripts (standalone scripts like `viewer.gd` only).
- **Godot editor is open on `aether\`.** Automate with `--headless` only; never delete `aether\.godot\`; never launch the GUI editor. Only `viewer.tscn` PNG captures run non-headless (short-lived window). On file-lock errors wait 5 s, retry once, else ask the user to close the editor briefly.
- **Godot 4.8 guardrails:** native `Trail3D` for thruster/visor/missile trails; Jolt Physics (already set in `aether\project.godot`) + non-allocating `PhysicsDirectSpaceState3D` queries; a GDScript file can never inherit its own inner class (`GameTypes` structs stay flat composed classes); texture streaming on.
- **Tools:** `godot` 4.8, `node` 22, `gltfpack` 1.3 are on PATH. `git` is **not** on PATH → use `C:\Program Files\Git\cmd\git.exe`. Two-PC flow: `git checkout main && git pull` / `git push origin main`. `ROOT\.gitignore` excludes `assets/fresh untouched assets/` and `assets/engines/`.
- **Assets are pre-catalogued and pre-allocated** (387 models rendered to 9 contact sheets): read `iron_aether_swarm_pack\reference\asset_catalog\README.md` → `ASSET_ALLOCATION.md` + `catalog_recommended.json` (411-file sync manifest + ready `aether\data\asset_catalog.json`). Audio → `reference\AUDIO_ALLOCATION.md`; VFX → `reference\VFX_ALLOCATION.md`. Never scan `fresh untouched assets\`.
- **Audited asset facts (the brainstorm log is stale here):** humanoid rig = 65-joint Quaternius UAL rig (`ual1_standard.glb` / `ual2_standard.glb`, 43 clips each, CC0) — not 53 joints; JARVIS has **8** sockets; audio = 400 WAV SFX only (synth the adaptive stems; no ogg/mp3); Binbun VFX = Godot scenes with `res://assets/BinbunVFX*` refs (optional; procedural VFX primary); no KayKit, Kenney, Sonniss, Shapeforms, Leohpaz or "Ultimate Monsters" packs exist.
- **Hard cuts:** playable Heroes #2–#5 (only `HeroKitResource` slots + lobby holographic silhouettes), persistent open-world save mode, Blender MCP, Rust/Bevy work, wood/stone/scrap chopping, +% passive stat chests, isolated worker swarms.
- The asset-pipeline contract in `assets\AGENTS.md` (Node tools, custom-GLB vcol rules, `gltfpack -noq -kn -km -si R`, no Blender, no meshopt/quantization, dual `--profile vcol|pack`, style normalizer) applies to `assets\tools\asset-pipeline\` and custom models.

## Quick commands

```powershell
# Godot — run from ROOT (C:\Users\Josef\Documents\Aether-Game)
godot --headless --path aether --import
godot --headless --path aether res://tools/parse_check.tscn                               # PARSE CHECK total=N failed=0
godot --headless --path aether --quit-after 120 2>&1 | Select-String 'SCRIPT ERROR|ERROR|Parse Error'   # boot smoke (after Stage 6)
godot --headless --path aether res://tools/smoke_test.tscn                                 # 12-invariant smoke
godot --path aether res://tools/viewer.tscn -- --model res://assets/models/iron_man_lod0.glb --clip flight_boost --time 0.4 --camera quad --vcol --out <abs>.png
godot --path aether -- --quick-test                                                        # 10-min compressed playtest loop

# Asset tools — run from ASSETS (ROOT\assets)
node tools/asset-pipeline/smoke-test.mjs
node tools/asset-pipeline/check-catalog.mjs
node tools/asset-pipeline/verify-glb.mjs --profile vcol models/iron_man models/jarvis_companion

# Git (not on PATH)
& 'C:\Program Files\Git\cmd\git.exe' status --short
& 'C:\Program Files\Git\cmd\git.exe' add -A; & 'C:\Program Files\Git\cmd\git.exe' commit -m "Stage N: ..."; & 'C:\Program Files\Git\cmd\git.exe' push origin main
```

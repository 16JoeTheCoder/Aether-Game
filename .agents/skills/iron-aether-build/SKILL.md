---
name: iron-aether-build
description: Builds, continues, polishes or verifies the Iron Aether Swarm Godot 4.8 game (Iron Man hero, JARVIS, 4-biome worldgen, climbable Colossus boss, building, co-op, HUD, VFX, audio) from the unified pack in iron_aether_swarm_pack. Use when asked to scaffold (Pass 1, Opus 5.6), feel-grind/polish (Pass 2+, Antigravity executioner), or verify Iron Aether Swarm / the Godot project in aether/. Don't use for unrelated asset-pipeline maintenance.
---

# Iron Aether Swarm — build skill (v3 unified two-pass)

**Pack:** `iron_aether_swarm_pack\` · **ROOT (git):** `C:\Users\Josef\Documents\Aether-Game` · **GAME (Godot 4.8 project = `res://`):** `ROOT\aether` (open in the Godot editor) · **ASSETS:** `ROOT\assets` (Node asset tools, models, rig-ref, legacy viewer `game\`) · **SRC (read-only downloads):** `ROOT\assets\fresh untouched assets\`

## 1. Pick your role
- **Pass 1 — Full Plan Scaffolder** (OpenCode · Claude Opus 5.6): read `MASTER_BUILD_SPEC.md` + `01_BUILDER_CONTRACT.md` + `game_config.json` + `reference\asset_catalog\README.md`, then paste/execute the Kickoff Prompt in `00_START_HERE.md` §6. Build **Stage 0 → Stage 6** top-to-bottom. Parallel helper/worker subagents are allowed with **no fixed cap** (DeepSeek V4.1 Flash 1214 High via T3 Code `delegate_task` on `opencode-go/deepseek-v4.1-flash` or `vercel/deepseek/deepseek-v4.1-flash-1214`, `variant: high`; e.g. `iron-testing-agent`); give each disjoint files + self-verification + evidence.
- **Pass 2+ — Executioner & Feel Grinder** (Antigravity · Gemini 4 Neon High / Helium High): follow `00_START_HERE.md` §6b. Polish the verified scaffold (flight/camera feel, boss choreography + climbable anchors, VFX/audio timing, ENet sync), playtest with `godot --path aether -- --quick-test`, log `PLAN.md → ## Execution Pass Log`.
- **Testing Agent** (Haiku 5.5 / Helium Medium): follow `testing\TESTING_AGENT_BRIEF.md`; write only `aether\tools\smoke_test.*`, append `PLAN.md`, write `HANDOFF.md`. 12 invariants.

## 2. Read only what your role needs
| Role | Read |
| :--- | :--- |
| Scaffolder | `MASTER_BUILD_SPEC.md`, `01_BUILDER_CONTRACT.md`, `game_config.json`, `reference\asset_catalog\README.md` (+ `ASSET_ALLOCATION.md`, `catalog_recommended.json`), then each `tall\<stage>.md` when reaching that stage |
| Executioner | `PLAN.md`, `HANDOFF.md`, `MASTER_BUILD_SPEC.md` §1/§6, `01_BUILDER_CONTRACT.md` §10, the `tall\` brief of the system being polished |
| Tester | `testing\TESTING_AGENT_BRIEF.md`, `VERIFIER_GATE.md`, `01_BUILDER_CONTRACT.md` §2 & §6–§10, `PLAN.md` |

Never scan `SRC`. Assets are pre-catalogued and pre-allocated (387 models rendered to 9 contact sheets, `catalog_recommended.json` = 411-file sync manifest + ready catalog). Audio: `reference\AUDIO_ALLOCATION.md`; VFX: `reference\VFX_ALLOCATION.md`. Audited facts: 65-joint UAL rig (not 53), JARVIS 8 sockets, WAV SFX only (synth stems), Binbun VFX = Godot scenes (optional, procedural primary), no KayKit/Kenney/Sonniss.

## 3. Things that never bend
- Typed GDScript; tuning from `aether\data\game_config.json`; no `preload()` across in-flight work — `AssetResolver` / `PhysicsImpactBus` / guarded runtime `load()`.
- Native `Trail3D` for trails; Jolt Physics + non-allocating space queries; **no GDScript file may inherit its own inner class** (`GameTypes` structs stay flat composed classes).
- Compile check: `godot --headless --path aether --import` → `godot --headless --path aether res://tools/parse_check.tscn` (`PARSE CHECK total=N failed=0`). `--check-only` without `--script` is NOT a check; `--check-only --script` fails on autoload-referencing scripts.
- Godot editor is open on `aether\`: automate gates/checks headless; never delete `aether\.godot\`; never launch the GUI editor; offline renders/reels/captures run non-headless through the machine-wide `gdq` queue (`gdq --path aether ...` or `qc_run.sh`/`qc_batch.sh`; adds `--disable-vsync`/`--max-fps 60` by default, QC wrappers set `GDQ_FPS=0` for frame-stepped batches; start independent jobs together, no fixed caps/slot locks, 95 % GPU target handled by the daemon, `VIP=1 gdq` only for timing runs). Host: RTX 3060 12 GB, i5-10400F 6c/12t, 32 GB RAM — no fixed cap on parallel workers/renders; imports stay serialized.
- git = `C:\Program Files\Git\cmd\git.exe` (not on PATH); commit + push `origin main`; never commit `assets\fresh untouched assets\` or `assets\engines\`.
- Hard cuts: playable Heroes #2–#5 (only `HeroKitResource` stubs + lobby holographic silhouettes), persistent open-world save, Blender MCP, Rust/Bevy work, wood/stone/scrap chopping, +% passive stat chests.

## 4. Commands (from ROOT unless noted)
```powershell
godot --headless --path aether --import
godot --headless --path aether res://tools/parse_check.tscn
godot --headless --path aether --quit-after 120 2>&1 | Select-String 'SCRIPT ERROR|ERROR|Parse Error'
godot --headless --path aether res://tools/smoke_test.tscn
godot --path aether -- --quick-test                     # 10-min compressed playtest loop
godot --path aether res://tools/viewer.tscn -- --model res://assets/models/iron_man_lod0.glb --clip flight_boost --time 0.4 --camera quad --vcol --out <abs>.png
# from ASSETS (ROOT\assets):
node tools/asset-pipeline/verify-glb.mjs --profile vcol models/iron_man models/jarvis_companion
node tools/asset-pipeline/sync-packs.mjs --apply
```

## 5. Frozen contract in one breath (v2.1)
Autoloads `GameEvents` · `NetProtocol` · `AssetResolver` · `PhysicsImpactBus`. Hits flow `PhysicsImpactBus.apply_impact(target, payload)` → `NetProtocol.request_apply_damage` → NetManager (friendly fire 0.2 HP / 1.8 impulse, ×2 under PINBALL_CHAOS) → `target.apply_damage(payload)`; ragdolls via `request_ragdoll` → `RagdollPool` (cap 16); gore via `request_gore` → `GorePool` (32 gibs / 64 decals); friendly launches via `report_friendly_launch` → Wall of Shame record in `ProfileStore.last_wall_of_shame`. Heroes: `HeroKitResource` (`aether\data\heroes\iron_man_kit.tres`). JARVIS: `PrismRelayInterface.refract_ability(...)`, manual pilot for Overlord Mode. Physics layers 1 terrain, 2 structures/compound/built + Colossus anchors, 3 players, 4 enemies/boss, 5 projectiles, 6 ragdolls/gibs, 7 zones/pickups; camera mask `3`. Registry: `01_BUILDER_CONTRACT.md` §6 + §10.

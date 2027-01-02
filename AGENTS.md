# AGENTS.md — Iron Aether Swarm

Two machines: Linux (`~/Documents/Aether-Game`, everything on PATH, current work) and Windows (`C:\Users\Josef\Documents\Aether-Game`).
Paths below are written the Windows way; on Linux read `/` for `\`.

Godot **4.8-stable** (Forward+, Jolt Physics 5.6.0, strictly typed GDScript) stylized superhero open-world survival game — Iron Man archetype hero + JARVIS companion, 1–5P co-op, 4 biomes, Ashen Colossus boss. GitHub `16JoeTheCoder/Aether-Game`. Built from the pack in `iron_aether_swarm_pack\`.

## Start here — current docs

`README.md` is the doc map. For the active pass read `CONTINUE_NEXT_PASS.md`, `NEXT_PASS_PROMPT.md` +
`NEXT_PASS_REVISION.md` (revision wins), `COOKED_ARMOR_DESIGN.md` (Stage 6d), and
`assets/tools/generated-pipeline/waves/ASSET_BIBLE_AND_HANDOFF.md` + `waves/wave*/WIRING_MAP.md`.
`PLAN.md` / `HANDOFF.md` / `log.md` / `decision.md` / `SERVER.md` carry evidence, summary, history,
choices and deployment. **`docs/archive/` is history only — do not follow its instructions**;
per-pair build logs under `assets/tools/asset-pipeline/pairs/` and `.../gate/` are historical evidence.
State of play: `log.md`; choices: `decision.md`; server: `SERVER.md`.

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
| **Pass 1 — Full Plan Scaffolder** | OpenCode · Claude Opus 5.6 | 1 run | Reads `MASTER_BUILD_SPEC.md` + contract + config + catalog hub. Builds the entire Pass 1 slice top-to-bottom, **Stage 0 → Stage 6**. May delegate parallel owned-file slices to helper/worker subagents (no fixed cap; e.g. Testing Agent), each self-verifying with evidence. |
| **Pass 2+ — Executioner & Feel Grinder** | Antigravity · Gemini 4 Neon (High) / Helium (High) | 1+ passes | Iterative polish on the verified scaffold: flight/camera feel, boss choreography + climbable Colossus anchors, VFX/audio timing, ENet sync, `--quick-test` playtests. Logs `PLAN.md → ## Execution Pass Log`. |
| **Testing Agent** | Claude Haiku 5.5 / Gemini 4 Helium (Medium) | 1 per round | Gates + 12-invariant `smoke_test` + `PLAN.md` evidence + `HANDOFF.md`. Never edits product code. |

Kickoff prompts for all three are in `iron_aether_swarm_pack\00_START_HERE.md` §6 / §6b / §6c.

**Workers & host (no caps; set 2026-12-30):** Feel/fix/cleanup passes use **as many concurrent workers as there
are independent file slices** — no fixed count (old "4 max" / "5 ceiling" rules are lifted). Workers are
**DeepSeek V4.1 Flash 1214 High** via T3 Code `delegate_task` with either
`{ providerInstanceId: "opencode", model: "opencode-go/deepseek-v4.1-flash", options: { variant: "high" } }`
or `{ providerInstanceId: "opencode", model: "vercel/deepseek/deepseek-v4.1-flash-1214", options: { variant: "high" } }`,
`runtimeMode: "full-access"`. Give each worker disjoint files, self-verification commands (parse/tool/reel with a
throwaway `XDG_DATA_HOME`/`APPDATA`, inspect own captures + diff) and require evidence before hand-back. Host:
**RTX 3060 12 GB, i5-10400F (6 cores/12 threads), 32 GB RAM** on Linux. Launch every render, reel, QC sheet,
capture, headless test or other heavy job through the machine-wide `gdq` queue (`gdq --path aether ...`,
`gdq exec gpu|cpu -- cmd`, or `qc_run.sh`/`qc_batch.sh`); it adds `--disable-vsync` + `--max-fps 60` for GPU
windows (QC wrappers set `GDQ_FPS=0` for frame-stepped batches) and admits jobs by real GPU/VRAM/RAM/CPU room.
Start independent jobs together and let `gdq` fill the card — **no project slot locks, no fixed "max N
concurrent"**: no job-count/burst caps, the 95 % GPU target is handled by the daemon (freeze only opt-in
pausable batches), with small VRAM/RAM safety reserves and CPU % gating for CPU jobs. `VIP=1 gdq ...` is only
for a timing run that must be alone. Imports stay serialized (gdq/project import lock — correctness, not a cap).
Interactive `npm run game` / `npm run sandbox` stay direct. The QC wrappers export `GDQ_PROJECT=aether-game`,
`GDQ_CLASS=gpu-light` and `GDQ_PAUSABLE=1`; headless tests and `--import` set `GDQ_CLASS=cpu`.

## Non-negotiables

- **Never write** in `assets\fresh untouched assets\`. Curated copies only → `aether\assets\packs\…` / `aether\assets\models\…`.
- **Strictly typed GDScript.** All tuning from `aether\data\game_config.json`. No compile-time `preload()` of assets/scripts another agent may still be writing — use `AssetResolver` / `PhysicsImpactBus` / guarded runtime `load()`.
- **Compile check:** `godot --headless --path aether --import` first, then the scene-mode sweep `godot --headless --path aether res://tools/parse_check.tscn` (`PARSE CHECK total=N failed=0`, exit 0). `--check-only` **without** `--script` boots the main scene and proves nothing; `--check-only --script <file>` fails with `Identifier not found: GameEvents` on autoload-referencing scripts (standalone scripts like `viewer.gd` only).
- **Godot editor is open on `aether\`.** Automate gates/checks with `--headless`; never delete `aether\.godot\`; never launch the GUI editor. Offline renders/reels/captures (`viewer`, `hero_reel`, `creature_reel`, `boss_reel`, `people_reel`, `ui_reel`, `shot`, `plane_reel`, `cutscene_reel`, `hitch` etc.) run non-headless through `gdq` as short-lived windows (many in parallel; timing runs use `VIP=1 gdq`). On file-lock errors wait 5 s, retry once, else ask the user to close the editor briefly.
- **Godot 4.8 guardrails:** native `Trail3D` for thruster/visor/missile trails; Jolt Physics (already set in `aether\project.godot`) + non-allocating `PhysicsDirectSpaceState3D` queries; a GDScript file can never inherit its own inner class (`GameTypes` structs stay flat composed classes); texture streaming on.
- **Tools:** `godot` 4.8, `node` 22, `gltfpack` 1.3 are on PATH. On Windows `git` is **not** on PATH → use `C:\Program Files\Git\cmd\git.exe`. Two-PC flow: `git checkout main && git pull` / `git push origin main`. `ROOT\.gitignore` excludes `assets/fresh untouched assets/` and `assets/engines/`.
- **Assets are pre-catalogued and pre-allocated** (387 models rendered to 9 contact sheets): read `iron_aether_swarm_pack\reference\asset_catalog\README.md` → `ASSET_ALLOCATION.md` + `catalog_recommended.json` (411-file sync manifest + ready `aether\data\asset_catalog.json`). Audio → `reference\AUDIO_ALLOCATION.md`; VFX → `reference\VFX_ALLOCATION.md`. Never scan `fresh untouched assets\`.
- **Audited asset facts (the brainstorm log is stale here):** humanoid rig = 65-joint Quaternius UAL rig (`ual1_standard.glb` / `ual2_standard.glb`, 43 clips each, CC0) — not 53 joints; JARVIS has **8** sockets; audio = 400 WAV SFX only (synth the adaptive stems; no ogg/mp3); Binbun VFX = Godot scenes with `res://assets/BinbunVFX*` refs (optional; procedural VFX primary); no KayKit, Kenney, Sonniss, Shapeforms, Leohpaz or "Ultimate Monsters" packs exist.
- **Hard cuts:** Blender MCP, Rust/Bevy work, wood/stone/scrap chopping, +% passive stat chests. (No longer cut: six heroes, eight bosses, one saved run per host or server, isolated/parallel worker swarms.)
- The asset-pipeline contract in `assets\AGENTS.md` (Node tools, custom-GLB vcol rules, `gltfpack -noq -kn -km -si R`, no Blender, no meshopt/quantization, dual `--profile vcol|pack`, style normalizer) applies to `assets\tools\asset-pipeline\` and custom models.

## Character rules (set 2026-12-27; they apply to every new hero, boss and creature)

1. **Never start from zero.** First look in `ASSET_REUSE_PLAN.md`. A new character = existing body + existing clips + shader reskin + small bolt-on parts. Do not model a full body. (The Colossus and Petrel are finished originals; do not repeat that route.)
2. **Sources stay untouched.** Copy from `assets\fresh untouched assets\` into `aether\assets\packs\`; never move, edit or delete there. Never touch `~/.config/opencode`.
3. **gltfpack is always `-noq -kn -km -si R`.** Never `-c`, `-cc` or `-cz`. Custom parts are vertex colour only and must pass `verify-glb.mjs --profile vcol`.
4. **Material range:** roughness 0.68–0.85, specular at most 0.25, normal scale at most 0.35. Pack models go through `tools/style_normalizer.gd`; custom metal uses `hero_armor.gdshader` through `SurfaceKit`; creatures get `biome_rim.gdshader` as overlay.
5. **One skeleton.** Everything humanoid uses the 65-joint Quaternius bone names in `rig-ref/rig-manifest.json` (older briefs say 53; the file has 65). `CreatureAnims.attach()` puts any Universal Animation Library clip on it, whatever the proportions.
6. **Data first.** A hero is a `HeroKitResource` in `data/heroes` plus a scene extending `PetrelHero`; a boss is a `BossKitResource` in `data/bosses` plus a scene extending `BossBase`. Add the kit to `scripts/core/roster.gd` (append only: the order is the network id). HUD, lobby, director, companion and cutscene read the kit and must not learn character names.
7. **Damage and knockback only through `PhysicsImpactBus`** (or `Fx.blast`). The host decides, every peer shows. Tuning lives in `data/game_config.json` or the kit.
8. **GDScript:** strict types, never inherit an inner class of the same script, native `Trail3D`, no Blender MCP.
9. **Names the player sees** are our own originals from `Identity` or the kit. Contract ids such as `STORM_BREAKER` stay internal.
10. **One key contract for all six heroes (Grit Pass unified):** movement (`WASD`, `Space` [context: jump / double-tap flight, and out of it: superhero landing, for Petrel a guided fall that rolls out / Petrel relights his jets in a mid-air tumble or icing stall / Skein mid-air pendulum swing / wall-kick], `Ctrl` [down / Petrel in the air: superhero landing smash, no flight descent], `Shift`, `Alt` [air-brake / Ringwright Ring Step / Hexhand Arcane Vault / **nothing for Petrel**]), mouse, **`LMB`** (primary attack), **`RMB`** (heavy / contextual attack), **`Q`** (`special_q` signature special), **`E`** (`special_e` utility / mobility special), **`X`** (`ultimate_x` tap only, with visual+audio ready alert), **`F`** (contextual interact/revive/grab/finisher), **`M`** (map), **`Esc`** (pause in singleplayer + field commands). Number weapon slots (`1`, `2`, `3`), `R` refresh, and `Z` stance/command menu are removed from normal play for ALL six heroes; build/support/orders live in the Esc pause menu. Petrel: `LMB` held = pulses from alternating palms, `RMB` held = lock up to 4 and release the shoulder salvo (a tap fires at once), `Q` Repulsor Nova, `E` Unibooster (super flight, fights on; the hard-light point forms only right before a titan; `E` again ends it), `X` Unibeam; all five draw on one energy bar (`petrel_*` in `data/grit.json`, code in `PetrelCombat`). Every hero overrides `HeroCombat` methods (`_use_weapon`, `ability_q`, `ability_e`, `start_beam`, `is_ultimate_ready`, `get_ultimate_name`) and never reads its own keys outside `HeroCombat` / movement hooks.
11. **Smooth motion:** physics interpolation is off at `Main` and on only for bodies handed to `Fx.smooth()`. Call `reset_physics_interpolation()` after every teleport.
12. **No loading during play:** scenes used in a fight go through `AssetResolver`, `Identity.model` or `CreatureAnims`, which keep them, and new creatures, bosses or effects are added to `scripts/core/warmup.gd`. Check with `tools/hitch.tscn`: no event may cost more than about 80 ms.
13. **Titans must stand out:** every `BossKitResource` sets a body colour far from its biome; `BossBase` adds the rim, the key light on visual layer 16 and the halo behind it.
14. **Shared parts first:** look in `assets/models/shared_attachments/` before making a new prop. `lib/bodykit.mjs` dresses a Quaternius body, `lib/skinned.mjs` writes the skinned GLB.
15. **`sync-to-godot.mjs` always with `--file` (and `--out-dir`).** Without arguments it flattens every model into `aether/assets/models/`.
16. **Peers:** a dedicated server is peer 1 without a hero: never assume `get_local_hero()` exists, that peer 1 is a player, or that a hero's multiplayer authority is its owner (use `get_peer_id()` / `is_local()`). Peers get heroes only through `NetManager._rpc_enter`.
17. **State that must survive:** a node that changes during a run joins the group `late_sync` and has `sync_peer(peer)` for late joiners, `get_save() -> Dictionary` (empty = untouched) and `load_save(data)`. Its name must be the same on every machine.

## Quick commands

```powershell
# Godot — run from ROOT
godot --headless --path aether --import
godot --headless --path aether res://tools/parse_check.tscn                               # PARSE CHECK total=N failed=0
godot --headless --path aether --quit-after 120 2>&1 | Select-String 'SCRIPT ERROR|ERROR|Parse Error'   # boot smoke (after Stage 6)
godot --headless --path aether res://tools/smoke_test.tscn                                 # every rule in the running game; `--part=lobby|world|fight|ends` for one part; keeps the profile and the saved run
gdq --path aether res://tools/viewer.tscn -- --model res://assets/models/iron_man_lod0.glb --clip flight_boost --time 0.4 --camera quad --vcol --out <abs>.png
# ^ offline renders/reels/QC: use `gdq --path aether ...` (system queue, many jobs in parallel; `gdq status`). Timing runs: `VIP=1 gdq ...`.
godot --path aether -- --quick-test                                                        # 10-min compressed playtest loop

npm run dev                                                                                # single-player test world (F1-F12), from ROOT
npm run check                                                                              # parse check, pacing simulation, smoke test: about 45 s
node run.mjs islands                                                                       # 504 seeds against every rule of the island
npm run server:build; npm run server:test                                                  # Linux: export the server, then play on it with bots (or: -- crew victory fall listen load)
VIP=1 gdq --path aether --resolution 1600x900 res://tools/hitch.tscn -- --quality 0       # worst frame per event (timing: alone, uncapped)

# Asset tools — run from ASSETS (ROOT\assets)
node tools/asset-pipeline/smoke-test.mjs
node tools/asset-pipeline/check-catalog.mjs
node tools/asset-pipeline/verify-glb.mjs --profile vcol models/iron_man models/jarvis_companion

# Git (not on PATH)
& 'C:\Program Files\Git\cmd\git.exe' status --short
& 'C:\Program Files\Git\cmd\git.exe' add <files by name>; & 'C:\Program Files\Git\cmd\git.exe' commit -m "Stage N: ..."; & 'C:\Program Files\Git\cmd\git.exe' push origin main
```

<!-- gdq:begin -->
## Heavy jobs: use gdq

- Every heavy job in every project goes through the machine-wide `gdq` queue: `gdq --path <project> <godot args>` for Godot, `gdq exec gpu|cpu -- <command>` for Blender, ffmpeg, Chromium/Playwright and Node/Python/Rust builds and tests. Never launch `godot`, `blender`, `ffmpeg` or Chromium/Playwright directly from a script.
- Wrappers export `GDQ_PROJECT`; set `GDQ_CLASS` (`gpu-light` | `gpu-heavy` | `webgl` | `cpu`) and `GDQ_PAUSABLE=1` only for frame-stepped batch stills. Set `GDQ_TEAM` and `GDQ_ROLE=lead|worker|batch` when known.
- Start independent jobs together and let gdq admit by real room: the 95 % GPU target is handled by the daemon, with no fixed job/worker caps and no project slot locks or private lock files. Imports are serialised per project.
- `--pausable` only for frame-stepped batch stills (never reels, Chromium/Playwright, Cycles/OptiX, imports, tests or timing runs).
- `VIP=1` only for a timing run that must be alone. Cache and warm workers stay off unless enabled for this project. Interactive runs (`npm run game`, `sandbox`, editors) stay direct; `gdq status` shows the queue.

### Engine rules
- Godot 4.8: renders, captures and reels use `gdq --path <project> ...` (GPU, `GDQ_CLASS=gpu-light`); headless tests and `--headless --import` use `GDQ_CLASS=cpu`; imports are serialised per project.
- Three.js/WebGL: Playwright/Chromium runs go through the project's `gdq-render.mjs` (`GDQ_CLASS=webgl`, non-pausable) with `--use-gl=angle --use-angle=gl-egl --ignore-gpu-blocklist`; abort on SwiftShader/llvmpipe via `WEBGL_debug_renderer_info`.
- Blender: scene/GLB assembly uses `gdq exec cpu -- blender -b ...`; Cycles/OptiX renders use `gdq exec gpu --class gpu-heavy --vram-estimate-mb <N> -- blender -b ...` (declared VRAM, never frozen or pausable).
- CPU: Node/Python/Rust builds, tests and asset scripts go through `gdq exec cpu -- <cmd>` (`GDQ_CLASS=cpu`).
<!-- gdq:end -->

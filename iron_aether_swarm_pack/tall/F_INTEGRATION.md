# TALL SLICE F — Integration: `main.tscn`, `main.gd`, Boot Checks (Main Super Builder only)

**Owner:** Main Super Builder. **Reads:** `01_BUILDER_CONTRACT.md` (§6, §7, §8), this file, and only the slices' *reports* (not their briefs). Open slice files only where a diagnostic points.
**Owns (write):** `aether/scenes/main.tscn`, `aether/scripts/main.gd`, `aether/project.godot` (main scene line), `PLAN.md`, `HANDOFF.md`. Do not rewrite slice code here; if a slice breaks the registry, make the smallest fix in that slice, log it in `PLAN.md` under "Integration fixes".

---

## F1. Pre-flight
- Verify every frozen path from `01_BUILDER_CONTRACT.md` §6.1 exists on disk (`Test-Path`). Missing file → that slice is not done: build the missing piece yourself (you are the super builder) or ping the helper; do not stub over it silently.
- `godot --headless --path aether --import` (class cache refresh) then the compile sweep `godot --headless --path aether res://tools/parse_check.tscn` (fix every `PARSE FAIL` before wiring; the sweep exists from Phase 0).

## F2. `aether/scripts/main.gd` (`extends Node3D`)
Typed GDScript, no `class_name` needed. Structure:
```gdscript
extends Node3D
# @onready refs by node path (get_node_or_null so a missing node logs once instead of crashing)
var current_phase: int = GameTypes.GamePhase.LOBBY_DANGER_ROOM
var _jarvis: Node3D = null
var _hud: Node = null

func _ready() -> void:
    # 1) connect GameEvents signals (guard with is_connected)
    #    world_seed_ready, desperate_last_stand_triggered, victory_cutscene_started, run_completed
    # 2) net_manager.ensure_solo_host()
    # 3) starter_compound.close_blast_doors()
    # 4) _ensure_jarvis()  (instantiate res://scenes/enemies/jarvis_companion.tscn under CompanionRoot; jarvis.setup(1))
    # 5) _ensure_hud()     (instantiate res://scenes/ui/hud_root.tscn under HudLayer)
    # 6) _set_phase(GameTypes.GamePhase.LOBBY_DANGER_ROOM)

func _process(_delta: float) -> void:
    # squad-wipe detector, throttled to every 0.25 s:
    # if current_phase in [ACTIVE_RUN, DESPERATE_LAST_STAND]:
    #     heroes = get_tree().get_nodes_in_group("heroes")
    #     if not heroes.is_empty() and every hero has_method("is_eliminated") and hero.is_eliminated():
    #         GameEvents.run_completed.emit(false, {"reason": "squad_wipe"})
```
Event handlers:
- `_on_world_seed_ready(world_seed: int, mutators: Array) -> void` (signal typed `Array[int]`; connect via a matching typed method or a lambda — typed method with `Array[int]` works):
  `world_gen.generate(world_seed, mutators)` → `run_director.apply_mutators(mutators)` → `run_director.start_run()` → `starter_compound.open_blast_doors()` → `_set_phase(GameTypes.GamePhase.ACTIVE_RUN)`. Guard `_run_started` so a second seed in the same scene is ignored.
- `_on_desperate_last_stand() -> void`: only if `current_phase == ACTIVE_RUN` or `DESPERATE_LAST_STAND` → `_set_phase(DESPERATE_LAST_STAND)`.
- `_on_victory_cutscene_started(_pos: Vector3, _states: Array) -> void`: `_set_phase(VICTORY_CUTSCENE)`.
- `_on_run_completed(victory: bool, _summary: Dictionary) -> void`: `_set_phase(POST_RUN_SUMMARY if victory else SQUAD_WIPE)`.
- `_set_phase(p: int) -> void`: if changed → `current_phase = p`; `GameEvents.game_phase_changed.emit(p)`.
- `_ensure_jarvis()`: only under `CompanionRoot`; guard `ResourceLoader.exists("res://scenes/enemies/jarvis_companion.tscn")`; if solo (`net_manager.get_peer_count() < 2` or no peer) instantiate and call `setup(1)`; do not respawn if already present (`get_node_or_null("Entities/CompanionRoot/JarvisCompanion")`).
- `_ensure_hud()`: instantiate `res://scenes/ui/hud_root.tscn` into `HudLayer` (skip if missing, log once).
- Do not `preload` slice scenes; use `load()` at runtime inside guards so `main.tscn` still parses if one slice is late — but by the end all must be present and wired.

## F3. `aether/scenes/main.tscn` — exact tree (contract §7)
Root `Main` (`Node3D`, script `res://scripts/main.gd`):
- `NetManager` — Node + `res://scripts/net/net_manager.gd`
- `WorldEnvironmentRig` — instance of `res://scenes/world/environment_rig.tscn`
- `WorldRoot` (Node3D)
  - `WorldGenerator` — Node3D + `res://scripts/world/world_gen.gd`
  - `StarterCompound` — instance of `res://scenes/compound/starter_compound.tscn`
  - `BuildingManager` — Node3D + `res://scripts/building/build_manager.gd`
- `Entities` (Node3D)
  - `Players` (Node3D)
  - `CompanionRoot` (Node3D)
  - `Enemies` (Node3D)
  - `BossRoot` (Node3D)
- `Systems` (Node3D)
  - `RunDirector` — Node3D + `res://scripts/world/run_director.gd`
  - `RagdollPool` — Node3D + `res://scripts/ai/ragdoll_pool.gd`
  - `GorePool` — Node3D + `res://scripts/vfx/gore_pool.gd`
  - `VfxManager` — Node3D + `res://scripts/vfx/vfx_manager.gd`
  - `AudioMixer` — Node + `res://scripts/audio/audio_mixer.gd`
  - `VictoryCutsceneController` — Node3D + `res://scripts/cinematics/victory_cutscene_controller.gd`
- `HudLayer` (CanvasLayer)
Author the `.tscn` as text or build it with a small headless Godot editor script — either way verify by loading it. Keep `WorldEnvironmentRig` and `StarterCompound` as real instanced scenes (ext_resource), other nodes as scripted nodes with matching names. Set `owner` properly if you write text by hand (root `Main` owns everything).

## F4. `aether/project.godot`
- Change `run/main_scene="res://scenes/main.tscn"` (only now that it exists). Keep `config/name="Iron Aether Swarm"`, `config/features=PackedStringArray("4.8", "Forward Plus")`, 1280×800, Forward+.

## F5. Boot & integration checks (all from `ROOT`)
```powershell
godot --headless --path aether --import                                   # exit 0, zero SCRIPT ERROR
godot --headless --path aether res://tools/parse_check.tscn               # PARSE CHECK total=N failed=0, exit 0
godot --headless --path aether --quit-after 120 2>&1 | Select-String -Pattern 'SCRIPT ERROR|ERROR|Parse Error'   # expect no lines
```
- If the boot prints `SCRIPT ERROR`/`ERROR`, fix the root cause in the owning slice (smallest change) and re-run. Typical suspects: missing autoload name (`GameTypes` requires `class_name` cache — rerun `--import`), typed signal connect mismatch (`Array[int]` vs `Array`), `get_node` returning null at `@onready`, a slice reading `game_config.json` with a wrong key path.
- Sanity-run the solo flow headless if feasible: in a throwaway **scene** probe (autoloads active) that loads `main.tscn`, call `world_gen.generate(1337, [])` and confirm no errors (or let the Testing Agent's smoke test do it).
- Record in `PLAN.md`: slice status table filled (A–E owner + done), integration fixes list, boot check outputs.

## F6. Hand off to the Testing Agent
- Tell the user: "Run the Testing Agent (Claude Haiku 5.5 / Gemini 4 Helium Medium) with the prompt in `00_START_HERE.md` §6b."
- When the Testing Agent reports failures: fix product bugs only, re-run the exact failing command, update `PLAN.md`, then ask it to re-verify. Do not edit `smoke_test.*` to make it pass.

## F7. Final Main duties after Gates pass
- Read the Testing Agent's PASS table; copy the essential lines into `HANDOFF.md` (< 2 KB) at `ROOT\HANDOFF.md`:
  1. Gate table PASS/FAIL (`--import`, per-script parse, boot, 3+ viewer captures, `smoke_test.gd`).
  2. Scene entry paths (`res://scenes/main.tscn`, hero, jarvis, boss, compound, hud) + exported `class_name`s.
  3. Catalog coverage (packs synced / custom GLBs / audio WAVs / optional VFX).
  4. Next polish targets (open gaps).
- Final reply to the user: what was built, gate results, how to run (`godot --path aether` or the open editor: press F5), known gaps.


---

# v2.1 ADDITIONS — Slice F (Stage 6 integration; authoritative over earlier text where they differ)

- **Stage 0 items to verify before wiring:** 8 shared scripts in `aether/scripts/shared/`, `aether/tools/style_normalizer.gd`, `aether/data/heroes/iron_man_kit.tres` (+ 4 stub kits), autoloads `GameEvents`, `NetProtocol`, `AssetResolver`, **`PhysicsImpactBus`**, `aether/tools/parse_check.gd|tscn`, `ROOT\.gitignore` excludes `assets/fresh untouched assets/` + `assets/engines/`.
- **main.gd additions:** on `_ready`, if `"--quick-test"` in `OS.get_cmdline_user_args()` → `net_manager.set_quick_test(true)`; relay `GameEvents.run_telemetry_ready` is already consumed by E/ProfileStore; no new main.tscn nodes required for Overlord/Wall of Shame (HUD overlay + compound child). Keep phase state machine unchanged.
- **aether/project.godot final:** `run/main_scene="res://scenes/main.tscn"`, `config/name="Iron Aether Swarm"`, keep Jolt + d3d12 + Forward+ features; ensure `[autoload]` has the 4 autoloads and `[input]`/`[layer_names]` complete.
- **Gate commands (from ROOT):** `godot --headless --path aether --import` → `godot --headless --path aether res://tools/parse_check.tscn` → `godot --headless --path aether --quit-after 120` (no error lines) → viewer PNGs → Testing Agent runs the 12-invariant smoke test. Asset Node checks run from `ASSETS`.
- **Finish:** commit + push `origin main` via `C:\Program Files\Git\cmd\git.exe` (never stage SRC/engines); `HANDOFF.md` < 2 KB at `ROOT\HANDOFF.md` with gate table, entry paths, exported classes, catalog coverage, quick-test usage, and the open polish list for the Antigravity Executioner.

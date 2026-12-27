# 01_BUILDER_CONTRACT — Roles, Paths, Stage 0, Ownership & Frozen Integration Registry (v3)

This file is the single source of truth for **who may write where**, **what is frozen**, and **how the systems plug together**.
Read §3 (Stage 0 / foundation), §4 (ownership), §6 (registry), §8 (commands) and §10 (v2.1 delta) before writing any code. The unified build plan is `MASTER_BUILD_SPEC.md`.

---

## 1. Roles (Unified Two-Pass Architecture — no isolated worker specs)

| Role | Models | Instances | Mandate |
| :--- | :--- | :--- | :--- |
| **Pass 1 — Full Plan Scaffolder** | OpenCode · Claude Opus 5.6 | 1 run | Builds the whole Pass 1 slice top-to-bottom (Stage 0 → Stage 6). May use focused helper subagents dynamically (e.g. the Testing Agent) but never splits work into isolated worker prompts. |
| **Pass 2+ — Executioner & Feel Grinder** | Antigravity · Gemini 4 Neon (High) / Helium (High) | 1+ passes | Iterative polish/playtest passes on the verified scaffold (feel, choreography, VFX/audio timing, ENet sync). Logged under `PLAN.md → ## Execution Pass Log`. |
| **Testing Agent** | Claude Haiku 5.5 / Gemini 4 Helium (Medium) | 1 per verification round | Writes/runs gates + 12-invariant smoke test; owns `aether/tools/smoke_test.gd`, `aether/tools/smoke_test.tscn` (optional), `PLAN.md` evidence, `HANDOFF.md`. Never edits product code. |

**TALL-SLICE LAW (still applies to any dynamic helper):** no helper is ever given a fragment — hand over one complete checklist (`tall/*.md`) and let it run its whole list, self-check, then report. No nesting. The Scaffolder owns integration and the final gates.

**Source rule:** `SRC` (`C:\Users\Josef\Documents\Aether-Game\assets\fresh untouched assets`) is **read-only** forever. Nobody writes, moves, renames or deletes anything inside it. Curated copies go to `GAME\assets\packs\...` and `GAME\assets\models\...`.

---

## 2. Ground-truth paths & tools

```text
ROOT   = C:\Users\Josef\Documents\Aether-Game                  (git repo root; GitHub 16JoeTheCoder/Aether-Game, branch main)
GAME   = ROOT\aether                                           (Godot 4.8 project = res:// ; open in the user's Godot editor)
ASSETS = ROOT\assets                                           (asset-pipeline layer: tools/asset-pipeline, models, rig-ref, legacy viewer studio game/, SRC)
SRC    = ROOT\assets\fresh untouched assets                    (read-only; 9,393 files, 4.5 GB; spaces in the name - always quote)
PACK   = ROOT\iron_aether_swarm_pack
GIT    = C:\Program Files\Git\cmd\git.exe                     (git is NOT on PATH)
```

- `godot` = 4.8.stable.official.6b1d9928d · `node` = 22.14.0 · `gltfpack` = 1.3 · `npx` present.
- **Where to run commands:** Godot commands from `ROOT` → `godot --headless --path aether …` (or from `GAME` with `--path .`). Asset-pipeline Node commands from `ASSETS` → `node tools/asset-pipeline/…`; they write curated copies to `..\aether\assets\…`.
- **Editor state:** the user has `ROOT\aether` open in the Godot editor (window `Aether - Godot Engine`). Follow §8 "Editor etiquette" (headless only, never delete `aether/.godot`, never launch the GUI editor for automation).
- **Current `GAME` (`aether/`) content:** fresh Godot 4.8 default project — `project.godot` (config/name "Aether", Forward Plus, `rendering_device/driver.windows="d3d12"`, `physics/3d/physics_engine="Jolt Physics"`, stretch canvas_items/expand), `icon.svg`, `.godot/`. **No scenes/scripts/data yet.** The legacy viewer project ("Asset Pipeline Studio": `project.godot`, `tools/viewer.gd|tscn`, `assets/models/demo_mannequin_lod0.glb`) lives in `ASSETS\game\`; Stage 0/1 copy + refactor the viewer into `GAME\tools\viewer.gd|tscn`.
- **Existing asset tools (`ASSETS\tools\asset-pipeline\`):** `extract-rig.mjs`, `anim.mjs` (**3 presets only**: `idle`, `lurch`, `hold_then_snap`), `lod.mjs`, `verify-glb.mjs` (**no `--profile` yet**), `verify-png.mjs`, `sync-to-godot.mjs` (vcol-only, default output dir currently `assets\game\assets\models` → must be repointed to `..\aether\assets\models`), `smoke-test.mjs`, `lib/glb.mjs`, `lib/rig.mjs`.
- **`ASSETS\engines\bevy-viewer`** still exists on disk (`ROOT\.gitignore` excludes it) — out of scope, never build on it.
- **Assets are pre-catalogued:** `PACK\reference\asset_catalog\README.md` → `ASSET_ALLOCATION.md`, `catalog_recommended.json`, `INVENTORY.md`, `MODELS_*.md`, `ANIMATIONS.md`, `TEXTURES.md`, `LICENSES.md`; audio `reference\AUDIO_ALLOCATION.md`, VFX `reference\VFX_ALLOCATION.md`, sheets `reference\asset_previews\sheets\`.

---

## 3. Stage 0 — Foundation (Scaffolder only, before any feature code)

1. **Paths:** adopt §2. Delete nothing in `SRC`.
2. **Shared contracts:** copy ALL of `PACK\contracts_reference\*.gd` → `GAME\scripts\shared\` (`game_types.gd`, `game_events.gd`, `net_protocol.gd`, `asset_resolver.gd`, `hero_kit_resource.gd`, `physics_impact_bus.gd`, `prism_relay_interface.gd`, `style_normalizer.gd`) and copy `style_normalizer.gd` → `GAME\tools\style_normalizer.gd`. Do not rename or reformat.
3. **Config + hero kit:** copy `PACK\game_config.json` → `GAME\data\game_config.json` (exact bytes). Create `GAME\data\heroes\iron_man_kit.tres` (`HeroKitResource`; values from config: ground 8.5, hover 16, boost 62, bank 40; socket_map = 9 HERO_SOCKETS; mark_submeshes = 3 Mark names) + stub kits `storm_breaker_kit.tres`, `rift_weaver_kit.tres`, `mach_blink_kit.tres`, `aegis_titan_kit.tres` (display names/subtitles/colors only, for lobby plaques).
4. **`GAME\project.godot`:**
   - `[application]` `config/name="Iron Aether Swarm"`; keep `config/features=PackedStringArray("4.8", "Forward Plus")`; keep existing `[physics]` Jolt + `[rendering]` d3d12 settings; enable texture streaming (`rendering/textures/default_filters/use_nearest_mipmap_filter`/streaming option per 4.8 docs, log what you set).
   - `run/main_scene` — leave unset (or empty) during Stages 0–5; `tall/F_INTEGRATION.md` sets `run/main_scene="res://scenes/main.tscn"` in Stage 6 once that scene exists.
   - `[autoload]` `GameEvents="*res://scripts/shared/game_events.gd"`, `NetProtocol="*res://scripts/shared/net_protocol.gd"`, `AssetResolver="*res://scripts/shared/asset_resolver.gd"`, `PhysicsImpactBus="*res://scripts/shared/physics_impact_bus.gd"`.
   - `[layer_names]` `3d_physics/layer_1="WorldTerrain"` … `layer_7="InteractivePickupsAndZones"` (§6.3).
   - `[input]` every canonical action in §6.5 with the listed keys (`InputEventKey` `physical_keycode`, `InputEventMouseButton` for mouse buttons).
5. **`ROOT\.gitignore`** must exclude `assets/fresh untouched assets/`, `assets/engines/`, `.godot/`, `**/.godot/`, `node_modules/`, `*.log`, `*.tmp`, `_scratch/`, `Thumbs.db`, `.DS_Store` (shipped with this pack — verify with `git check-ignore`). Never stage `SRC` or `engines`.
6. **Compile tools:** create `GAME\tools\parse_check.gd` + `parse_check.tscn` (§8). Run `godot --headless --path aether --import` then `godot --headless --path aether res://tools/parse_check.tscn` → `PARSE CHECK total=8 failed=0`, exit 0.
7. **Plan:** `ROOT\PLAN.md` gets a `## Build v3` section: Stage 0–6 status table, `## Gate table` (to be filled by the Testing Agent), `## Execution Pass Log` (empty placeholder for Antigravity). Keep old history below.
8. **Git:** commit + push `origin main` (use `GIT`; never force-push).

Stage 0 must not create gameplay code.

---

## 4. Ownership matrix (single scaffold builder + executioner)

| Owner | Owned paths (write) |
| :--- | :--- |
| **Scaffolder (Opus 5.6, Pass 1)** | Everything under `GAME\` (`project.godot`, `data/`, `scripts/`, `scenes/`, `tools/`, `assets/`), `ASSETS\tools\asset-pipeline/*`, `ASSETS\rig-ref/*`, `ASSETS\models\*`, `ROOT\PLAN.md`, `ROOT\HANDOFF.md`, `ROOT\AGENTS.md`, `ROOT\.gitignore` |
| **Executioner (Antigravity, Pass 2+)** | Same `GAME\` paths for polish passes + `PLAN.md` (`## Execution Pass Log` only) + `HANDOFF.md`. Does not rewrite the scaffold architecture; must keep the gate commands green. |
| **Testing Agent** | `GAME\tools\smoke_test.gd`, `GAME\tools\smoke_test.tscn` (optional), `PLAN.md` (append `## Testing Agent Report (v3)` only), `HANDOFF.md` |
| **Read-only for everyone** | `SRC`, `PACK`, `ASSETS\engines`, `~/.config/opencode` |

Notes
- `aether/data/game_config.json` is Main-only; `aether/data/asset_catalog.json` is A-only. Nobody else edits either.
- `aether/scripts/world/*` (C) and `aether/scenes/world/environment_*` (E) and `aether/scenes/world/poi/*` (C) never collide (different prefixes).
- Do not regenerate `.uid` files by hand; Godot creates them on import.
- Outside your owned paths you may **read** anything you need, but never write. `PACK`, `SRC`, `engines/`, `examples/` are read-only for everyone.
- Nobody edits `aether/scripts/shared/*.gd` after Phase 0. If a contract is genuinely broken, Main fixes it in `shared/` and records the change in `PLAN.md`.

---

## 5. Asset binding contract (parallel-safe)

1. Gameplay slices **never** `preload()`/`load()` a compile-time path under `aether/assets/models/`, `aether/assets/packs/`, `aether/assets/rigs/` or `aether/assets/shaders/` that belongs to A or E while those slices may still be building. Use `AssetResolver` (autoload) or a runtime `load()` guarded by `ResourceLoader.exists()`.
2. `AssetResolver` API (frozen, in `contracts_reference/asset_resolver.gd`):
   - `get_path_for_role(role_path: String, fallback_path := "") -> String` — `"audio.repulsor"`, `"mobs.SUNLIT_WILDS"`. Dotted path into the catalog; a JSON array resolves to its first string.
   - `get_paths_for_role(role_path: String) -> Array[String]` — all strings (string → 1-element array).
   - `has_role(role_path: String) -> bool`
   - `load_scene(role_path: String) -> PackedScene` (null when absent/unloadable)
   - `load_scene_or_fallback(role_key: String, fallback_fn: Callable) -> Node3D` — loads+instantiates the catalog scene; if missing/unloadable calls `fallback_fn` and returns its `Node3D` result; if that is not a `Node3D` returns `instantiate_or_placeholder(role_key)`.
   - `instantiate_or_placeholder(role_path: String, placeholder_size := Vector3.ONE, placeholder_color := Color(0.8, 0.25, 0.2)) -> Node3D` — always returns a `Node3D` (tagged placeholder `Placeholder_<role>` when absent).
   - `load_audio(sfx_key: String) -> AudioStream` — null when the key is absent (callers must handle null = synthesize/skip).
   - `load_texture(role_path: String) -> Texture2D` — null when absent. `reload_catalog()` re-reads the JSON.
3. Catalog file `aether/data/asset_catalog.json` is produced by slice A. **Frozen schema** (values are `res://` path strings, or arrays of strings, or nested objects of the same):

```jsonc
{
  "schema_version": 2,
  "hero_iron_man": "res://assets/models/iron_man_lod0.glb",
  "jarvis_companion": "res://assets/models/jarvis_companion_lod0.glb",
  "mobs": {
    "SUNLIT_WILDS":       ["res://assets/packs/mobs/..."],
    "BASALT_CANYONS":     ["..."],
    "CRYSTAL_HIGHLANDS":  ["..."],
    "ASH_RIFT":           ["..."],
    "gimmicks": { "BILE_TICK": "…", "HOOK_HARPY": "…", "MIRROR_SENTINEL": "…",
                  "RIFT_LEECH_JUGGERNAUT": "…", "SIEGE_BREACHER": "…", "VOID_HUNTER": "…" }
  },
  "boss_colossus": ["res://assets/packs/mobs/..."],
  "poi": { "SUNLIT_WILDS": ["…"], "BASALT_CANYONS": ["…"], "CRYSTAL_HIGHLANDS": ["…"], "ASH_RIFT": ["…"] },
  "building": { "REINFORCED_WALL": "…", "CATWALK_FLOOR": "…", "RAMP_45": "…", "KINETIC_JUMP_PAD": "…",
                "ARC_AUTO_TURRET": "…", "AETHER_CAPACITOR": "…", "REPULSOR_BUMPER": "…", "TARGETING_PYLON": "…" },
  "compound": ["res://assets/packs/..."],
  "world_props": { "SUNLIT_WILDS": ["…"], "BASALT_CANYONS": ["…"], "CRYSTAL_HIGHLANDS": ["…"], "ASH_RIFT": ["…"] },
  "animations": { "humanoid_base": "res://assets/packs/anims/ual1_standard.glb", "…": "…" },
  "vfx": { "tag": "res://… (optional; omit or null when procedural)" },
  "audio": { "repulsor": "…", "missile": "…", "unibeam": "…", "slam": "…", "sonic_boom": "…", "gore_splat": "…",
             "wall_splat": "…", "build_snap": "…", "alarm_klaxon": "…", "boss_roar": "…",
             "stem_calm": null, "stem_combat": null, "stem_cataclysm": null }
}
```
   - Role keys used by gameplay slices: `mobs.<BIOME>`, `mobs.gimmicks.<GIMMICK>`, `boss_colossus`, `poi.<BIOME>`, `building.<MODULE>`, `world_props.<BIOME>`, `compound`, `hero_iron_man`, `jarvis_companion`, `audio.<tag>` (tags listed above). `vfx.*`, `animations.*` are optional lookups.
   - **Pre-made catalog + copy manifest (audited, visually verified):** `PACK\reference\asset_catalog\catalog_recommended.json` contains the `sync[]` list (411 source→dest copies, ~232 MB, 0 unresolved URIs; `fixups[]` for two Superhero normal-map typos) and the ready `catalog` block (exactly this schema, all role keys populated, audio tags included, `vfx` empty = procedural). Slice A uses it as the starting point instead of re-deciding picks. Navigation hub: `PACK\reference\asset_catalog\README.md`; rationale + visual notes: `ASSET_ALLOCATION.md`; full catalogs: same folder. Optional Binbun VFX drop-in mapping (not in `sync[]`): `PACK\reference\VFX_ALLOCATION.md` §4.
   - A catalog entry is only valid if the file exists under `aether/` and `ResourceLoader.exists()` is true after `--import`. Missing art must degrade gracefully through the resolver — placeholders/procedural fallbacks are always acceptable, crashes are not.
4. Every gameplay scene/node that needs art must therefore work **with an empty/partial catalog** (placeholder box/mesh + procedural VFX/audio) and light up automatically when A's assets arrive. Do not hard-fail on missing art.

---

## 6. Frozen cross-slice registry

Everything in this section is a contract. Slices code against these names; Main wires them in `tall/F_INTEGRATION.md`.

### 6.1 Scenes, scripts, `class_name` and required public API

| Node in `main.tscn` | Scene / script | `class_name` | Required public API (besides `apply_damage` if damageable) |
| :--- | :--- | :--- | :--- |
| `Main` | `res://scripts/main.gd` | — | owned by Main (`tall/F_INTEGRATION.md`) |
| `NetManager` | `res://scripts/net/net_manager.gd` | `NetManager` | `ensure_solo_host() -> void`, `host_game(port := 7777, max_players := 5) -> void`, `join_game(address: String, port := 7777) -> void`, `is_host() -> bool`, `get_peer_count() -> int`, `get_local_peer_id() -> int`, `get_shared_aether() -> int`, `add_aether(amount: int) -> void`, `spend_aether(amount: int) -> bool`, `get_profile_store() -> ProfileStore` |
| `WorldEnvironmentRig` | `res://scenes/world/environment_rig.tscn` | `EnvironmentController` | self-contained; listens to `GameEvents` |
| `WorldGenerator` | `res://scripts/world/world_gen.gd` | `WorldGenerator` | `generate(world_seed: int, active_mutators: Array[int] = []) -> void`, `clear_world() -> void`, `is_generated() -> bool`, `get_biome_at(world_pos: Vector3) -> int` (`GameTypes.BiomeType`), `get_compound_center() -> Vector3`, `get_terrain_height_at(world_pos: Vector3) -> float`, `get_poi_positions() -> Array[Vector3]` |
| `StarterCompound` | `res://scenes/compound/starter_compound.tscn` (root script `aether/scripts/net/lobby_controller.gd`) | `LobbyController` | `open_blast_doors() -> void`, `close_blast_doors() -> void`, `get_launch_ring_center() -> Vector3`, `get_compound_core() -> CompoundCore` |
| `BuildingManager` | `res://scripts/building/build_manager.gd` | `BuildManager` | `place_module(module_type: int, grid_pos: Vector3i, yaw_steps: int) -> int` (module id, `-1` on failure), `get_shared_aether() -> int`, `get_module_count() -> int` |
| `CompanionRoot` | plain `Node3D` | — | Main instantiates `res://scenes/enemies/jarvis_companion.tscn` here (`JarvisWingman`) |
| `RunDirector` | `res://scripts/world/run_director.gd` | `RunDirector` | `start_run() -> void`, `set_stability(pct: float) -> void`, `get_stability() -> float`, `drain_stability(amount: float) -> void`, `apply_mutators(mutators: Array[int]) -> void`, `is_boss_awakened() -> bool`, `is_maxed_run() -> bool` (in group `"run_director"`) |
| `RagdollPool` | `res://scripts/ai/ragdoll_pool.gd` | `RagdollPool` | `get_active_count() -> int` |
| `GorePool` | `res://scripts/vfx/gore_pool.gd` | `GorePool` | `get_active_gib_count() -> int`, `get_active_decal_count() -> int`, `set_gore_level(level: int) -> void`, `get_gore_level() -> int` |
| `VfxManager` | `res://scripts/vfx/vfx_manager.gd` | `VfxManager` | self-contained; listens to `GameEvents` |
| `AudioMixer` | `res://scripts/audio/audio_mixer.gd` | `AudioMixer` | self-contained; listens to `GameEvents` |
| `VictoryCutsceneController` | `res://scripts/cinematics/victory_cutscene_controller.gd` | `VictoryCutsceneController` | listens `GameEvents.victory_cutscene_started`; emits `GameEvents.run_completed.emit(true, summary)` when finished |
| `HudLayer` → `HudRoot` | `res://scenes/ui/hud_root.tscn` (root `Control`, script `aether/scripts/ui/hud_root.gd`) | `HudRoot` | Main adds an instance under `HudLayer` |
| — | `res://scenes/player/iron_man_hero.tscn` (root `CharacterBody3D`, script `aether/scripts/player/iron_man_controller.gd`) | `IronManHero` | `setup(peer_id: int) -> void`, `get_peer_id() -> int`, `get_movement_state() -> int` (`MovementState`), `get_hp() -> float`, `get_max_hp() -> float`, `get_energy() -> float`, `get_heat() -> float`, `get_suit_mode() -> int` (`SuitMode`), `is_eliminated() -> bool`, `is_mortal_respawn_enabled() -> bool`, `get_power_core_node() -> Node3D` (null if none), `get_camera_rig() -> HeroCamera`, `get_visual_state() -> Dictionary` (keys of `PlayerVisualState.to_dict()`) |
| — | `aether/scripts/player/hero_camera.gd` | `HeroCamera` | `get_spring_arm() -> SpringArm3D` |
| — | `res://scenes/enemies/jarvis_companion.tscn` (script `aether/scripts/ai/jarvis_wingman.gd`) | `JarvisWingman` | `setup(owner_peer_id: int = 1) -> void`, `get_tier() -> int`, `is_active() -> bool`, `get_visual_state() -> Dictionary` |
| — | `res://scenes/boss/ashen_colossus.tscn` (script `aether/scripts/ai/ashen_colossus.gd`) | `AshenColossus` | `is_ascended() -> bool`, `get_boss_phase() -> int` (`BossPhase`), `get_hp() -> float`, `get_max_hp() -> float`, `get_plates_remaining() -> int`, `receive_hurled_core(core: Node3D) -> void` |
| — | `aether/scripts/building/compound_core.gd` | `CompoundCore` | `get_hp() -> float`, `get_max_hp() -> float`, `is_destroyed() -> bool` |
| — | `aether/scripts/net/profile_store.gd` | `ProfileStore` | `unlock_badge(badge_id: int) -> void`, `has_badge(badge_id: int) -> bool`, `unlock_cosmetic(preset_id: int) -> void`, `save() -> void`, `load_profile() -> void`, `get_profile_path() -> String` (`user://iron_aether_profile.json`) |
| — | `aether/scripts/world/destructible_scatter.gd` | `DestructibleScatter` | owned by C, internal |

Every row above is a **required** file at that exact path with that exact `class_name` (GDScript `class_name` names must be unique project-wide; do not invent others that collide).

### 6.2 Combat contract (all slices)

- Damageable nodes are in group `"damageable"` and implement `func apply_damage(payload: Dictionary) -> void`.
- `payload` keys = `GameTypes.DamagePayload.to_dict()`: `source_peer_id:int`, `amount:float`, `impulse:Vector3`, `hit_position:Vector3`, `hit_normal:Vector3`, `is_overkill_gore:bool`, `is_friendly_allowed:bool`, `source_tag:String`.
- Attackers never call `apply_damage` directly. They build a `GameTypes.DamagePayload`, call `payload.to_dict()` and send `NetProtocol.request_apply_damage(target.get_path(), payload_dict)`. D's `NetManager` receives `NetProtocol.rpc_damage_received`, resolves the target with `get_node_or_null(target_path)` and calls `target.apply_damage(payload)`. This single path works solo (call_local) and in co-op.
- Friendly fire: when source and target are both in group `"heroes"` (or a hero hits a hero-built structure) and `is_friendly_allowed` is true, `NetManager` multiplies `amount` by `match.friendly_fire_hp_multiplier` (0.2) and `impulse` by `match.friendly_fire_impulse_multiplier` (1.8) before dispatch. Self-hits (`source_peer_id == target peer_id`) are ignored.
- Explosive gore: emit `GameEvents.explosive_gore_requested.emit(payload)` with keys = `GameTypes.GorePayload` fields (`position`, `direction`, `intensity`, `is_arcane_ichor`, `is_boss_magma`, `spawn_gibs`, `gib_count`). In multiplayer the server replicates through `NetProtocol.spawn_explosive_gore(payload)`; solo just emits.
- Groups: `"heroes"` (player heroes), `"enemies"`, `"boss"`, `"damageable"`, `"pickups"` (Power Cores, Super-Charge Cores, Launch Ring, thermal updrafts, ley-streams, sky-drop pods; each carries `get_meta("pickup_kind")` or `get_meta("zone_kind")` where relevant), `"tractorable"` (boulders, ragdolled mobs, Super-Charge Cores), `"run_director"` (`RunDirector`), `"ragdoll_pool"` (`RagdollPool`), `"jarvis_wingman"` (`JarvisWingman`), `"compound_core"` (`CompoundCore`), `"destructible_props"` (scatter proxies / volatile crystals), `"hero_projectiles"` (hero missiles/bolts).

### 6.2b Additional frozen hooks (optional-capability style: call only if `has_method`)

| Provider | Hook | Consumer |
| :--- | :--- | :--- |
| `RunDirector` (C) | in group `"run_director"`; `drain_stability(amount: float) -> void` | B (Unibeam drain) |
| `RagdollPool` (C) | in group `"ragdoll_pool"`; `request_ragdoll(target: Node3D, impulse: Vector3, hit_pos: Vector3) -> bool` | B, D |
| `JarvisWingman` (C) | in group `"jarvis_wingman"`; `absorb_with_aegis(amount: float) -> float` | B (hero damage) |
| `IronManHero` (B) | `set_origin_tier(tier: int)`, `get_origin_tier() -> int`, `repair_full()`, `grant_augment(augment_id: int)`, `get_augments() -> Array[int]`, `set_heat(value: float)`, `apply_knockback(impulse: Vector3)`, `apply_harpoon_tether(anchor_pos: Vector3, duration_s: float)`, `apply_external_impulse(v: Vector3)`, `debug_set_heat(value: float)`, `debug_set_hp(value: float)` | D (Armory Pad, core), C (harpy, ascended pulse), tests |
| `EnemyBase` (C) | `apply_knockback(impulse: Vector3)`, `apply_stasis(duration_s: float)`, `on_ragdoll_finished()`, `on_repulsor_hit(payload: Dictionary) -> bool`, `is_staggered_executable() -> bool`, `get_hp() -> float`, `get_max_hp() -> float` | B, C, E |
| `DestructibleScatter` / props (C) | in group `"destructible_props"`; `shatter(impulse: Vector3, origin: Vector3)` | B (slam), C |
| Zones (C world) | `Area3D` in group `"pickups"` with `get_meta("zone_kind")` ∈ `{"steam","water","ley_stream","updraft"}` | B (heat/splatter/energy) |
| `AshenColossus` (C) | `receive_hurled_core(core: Node3D)`, `setup(is_ascended: bool = false)` | B/C, RunDirector |

### 6.3 Hit-scan / AoE convention (physics layers read from `game_config.json`)

| Layer | Name | Put here |
| :--- | :--- | :--- |
| 1 | `WorldTerrain` | terrain `StaticBody3D`/`ConcavePolygonShape3D`, cliffs, big rocks |
| 2 | `CompoundAndBuiltStructures` | Starter Compound parts, blast doors, every player-built module (`StaticBody3D` + primitive colliders) |
| 3 | `Players` | `IronManHero` `CharacterBody3D` |
| 4 | `EnemiesAndBoss` | mobs, gimmick monsters, Heralds, `AshenColossus` |
| 5 | `ProjectilesAndBeams` | projectile `Area3D`/hit-scan helpers |
| 6 | `RagdollsAndGibs` | `PhysicalBoneSimulator3D` ragdolls, flying gib `RigidBody3D` |
| 7 | `InteractivePickupsAndZones` | Power Cores, Super-Charge Cores, Launch Ring, updrafts, ley-streams, drop-pod zones |

Bit values: layer N = `1 << (N-1)` (L1=1, L2=2, L3=4, L4=8, L5=16, L6=32, L7=64).
- Offensive hit-scan masks: `1 | 2 | 4` (terrain, structures, enemies/boss). Never include layer 3 (friendly fire only happens through AoE slams, bumpers, protocols and sky-drops).
- Standard hero camera: `SpringArm3D.collision_mask == 1 | 2 == 3` **only**.
- Hero `CharacterBody3D`: `collision_layer = 4` (layer 3), `collision_mask = 1 | 2 | 8` (terrain, structures, enemies) — keep it simple; enemies use their own mask.

### 6.4 Shader contract (E provides, B/D consume by path when present)

- `res://assets/shaders/hero_armor.gdshader` (spatial): uniforms `paint_primary: vec3`, `paint_accent: vec3`, `emissive_core: vec3`, `damage_wear: float` (0..1), `blood_splatter: float` (0..1), `roughness_base: float = 0.72`. Applies to Iron Man and JARVIS meshes. Consumers set parameters via `material.set_shader_parameter("paint_primary", color)`; if the shader file is absent (parallel build) fall back to a `StandardMaterial3D` and retry at runtime when the file exists.
- `res://assets/shaders/biome_rim.gdshader` (spatial): at least `rim_color: vec3` and `hit_flash: float`.

### 6.5 Canonical InputMap actions (Phase 0 writes these into `project.godot`)

| Action | Binding(s) |
| :--- | :--- |
| `move_forward` / `move_back` / `move_left` / `move_right` | W / S / A / D |
| `jump_ascend` | Space |
| `descend_crouch` | Ctrl **and** C |
| `jet_boost` | Shift |
| `fire_repulsor` | LMB |
| `fire_missiles` | RMB |
| `unibeam_ult` | Q |
| `superhero_slam` | E (airborne) **and** F |
| `tractor_grab` | G |
| `air_brake_roll` | Alt **and** V |
| `suit_mode_thrusters` / `suit_mode_weapons` / `suit_mode_shields` | 1 / 2 / 3 |
| `build_mode_toggle` | B |
| `build_rotate` | R |
| `build_place` | LMB (shared with `fire_repulsor`; build mode consumes it) |
| `squad_ping` | MMB |
| `assemble_ping` | X (hold) |
| `recall_beacon` | H |
| `protocol_shock_fence` | Z |
| `protocol_orbital_barrage` | T |
| `call_sky_drop` | U |

### 6.6 Signal flow ownership (who emits → who listens)

| Signal | Emitter | Listener(s) |
| :--- | :--- | :--- |
| `world_seed_ready(seed, mutators)` | D (`LobbyController`, host only) | Main → runs world gen + `RunDirector.start_run()` + `_set_phase(ACTIVE_RUN)` |
| `game_phase_changed(phase)` | **Main only** | E (HUD/audio/cutscene), B (input gating), D |
| `desperate_last_stand_triggered` | D (`CompoundCore`/`NetManager`) | Main, B (disable mortal respawn + overclock), E (audio/HUD), C |
| `boss_collapsed(pos, ascended)` | C (`AshenColossus`) | D (`NetManager` → gather `PlayerVisualState` → `NetProtocol.start_victory_cutscene`) |
| `victory_cutscene_started(pos, states)` | D via `NetProtocol.start_victory_cutscene` | E (`VictoryCutsceneController`), Main (`_set_phase(VICTORY_CUTSCENE)`) |
| `run_completed(victory, summary)` | E cutscene (true) / Main squad-wipe detector (false) | Main (`_set_phase(POST_RUN_SUMMARY / SQUAD_WIPE)`), E (awards UI) |
| `jarvis_tier_upgraded(tier)` | D (`NetManager`, after spending aether) | C (`JarvisWingman` upgrades itself), E (HUD) |
| `jarvis_toast_emitted(line, category)` | C (`JarvisWingman`) | E (toast panel) |
| `boss_hp_changed`, `boss_awakened`, `boss_armor_plate_dropped`, `boss_roar_interrupted` | C | E (HUD/VFX/audio), D (ticker) |
| `hero_telemetry_updated`, `hero_visual_state_changed`, `hero_battle_damage_state`, `hero_missile_locks_updated`, etc. | B | E (HUD), D (net sync) |
| `explosive_gore_requested`, `wall_splat_occurred`, `ragdoll_impulse_requested` | B/C/D | E (`GorePool`), C (`RagdollPool`) |
| `sonic_boom_triggered`, `beam_convergence_triggered`, `assemble_window_triggered`, `aerial_execution_triggered`, `emergency_protocol_triggered`, `sky_drop_pod_called`, `mission_started/completed`, `weather_anomaly_changed`, `stability_changed`, `herald_spawned` | B/C/D | E (`VfxManager`, `AudioMixer`, HUD), Main (where relevant) |
| `prop_destroyed`, `build_module_placed/destroyed`, `shared_aether_changed`, `compound_core_hp_changed` | C/D | E (HUD/VFX), C |

---

## 7. Integration scene tree, boot flow & phase state machine (`tall/F_INTEGRATION.md` builds this)

```text
Main (Node3D, aether/scripts/main.gd)
├── NetManager (Node, net_manager.gd)
├── WorldEnvironmentRig (instance res://scenes/world/environment_rig.tscn)
├── WorldRoot (Node3D)
│   ├── WorldGenerator (Node3D, world_gen.gd)
│   ├── StarterCompound (instance res://scenes/compound/starter_compound.tscn)
│   └── BuildingManager (Node3D, build_manager.gd)
├── Entities (Node3D)
│   ├── Players (Node3D; NetManager spawns each peer's iron_man_hero.tscn here)
│   ├── CompanionRoot (Node3D; Main instantiates jarvis_companion.tscn here when solo)
│   ├── Enemies (Node3D; C/RunDirector spawn mobs here)
│   └── BossRoot (Node3D; C/RunDirector spawns ashen_colossus.tscn here)
├── Systems (Node3D)
│   ├── RunDirector (Node3D, run_director.gd)
│   ├── RagdollPool (Node3D, ragdoll_pool.gd)
│   ├── GorePool (Node3D, gore_pool.gd)
│   ├── VfxManager (Node3D, vfx_manager.gd)
│   ├── AudioMixer (Node, audio_mixer.gd)
│   └── VictoryCutsceneController (Node3D, victory_cutscene_controller.gd)
└── HudLayer (CanvasLayer; Main adds res://scenes/ui/hud_root.tscn instance at runtime)
```

**Phase state machine (owned by `main.gd`, the only emitter of `game_phase_changed`):**
1. Boot → `LOBBY_DANGER_ROOM`. `main.gd._ready`: `net_manager.ensure_solo_host()`; spawn JARVIS into `CompanionRoot` (always at boot; `JarvisWingman` self-suspends whenever `peer_count >= 2`); ensure blast doors closed; add HUD instance under `HudLayer`; `_set_phase(LOBBY_DANGER_ROOM)`.
2. `world_seed_ready(seed, mutators)` (from D's lobby when all peers stand on the Launch Ring, or solo launch) → `world_gen.generate(seed, mutators)` → `run_director.apply_mutators(mutators)` → `run_director.start_run()` → `starter_compound.open_blast_doors()` → `_set_phase(ACTIVE_RUN)`.
3. `desperate_last_stand_triggered` while phase is `ACTIVE_RUN` or `DESPERATE_LAST_STAND` → `_set_phase(DESPERATE_LAST_STAND)` (run continues, no match end).
4. `victory_cutscene_started` → `_set_phase(VICTORY_CUTSCENE)`.
5. `run_completed(victory, summary)` → `_set_phase(POST_RUN_SUMMARY)` if `victory` else `_set_phase(SQUAD_WIPE)`.
6. Squad-wipe detector in `main.gd._process` (or a 0.25 s timer): while phase is `ACTIVE_RUN`/`DESPERATE_LAST_STAND`, if every node in group `"heroes"` reports `is_eliminated() == true` → `GameEvents.run_completed.emit(false, {"reason": "squad_wipe"})`.

Solo launch note: in solo (peer count 1) the local hero standing on the Launch Ring for ~1.5 s is "all peers in the ring"; `LobbyController` then generates the 64-bit `world_seed` and emits `world_seed_ready` locally (host authority). In co-op, only the host emits `world_seed_ready`, then replicates it via `NetProtocol` (D adds a helper RPC inside `net_manager.gd`/`net_protocol` usage if needed — without editing `net_protocol.gd`; e.g. an RPC defined on `net_manager.gd` itself).

---

## 8. Command cookbook & editor etiquette (verified on this host, Godot 4.8)

Run Godot commands from `ROOT` (`C:\Users\Josef\Documents\Aether-Game`) with `--path aether`; run asset-pipeline Node commands from `ASSETS` (`C:\Users\Josef\Documents\Aether-Game\assets`); `git` is `C:\Program Files\Git\cmd\git.exe`.

```powershell
# versions
godot --version                         # 4.8.stable.official.6b1d9928d
node --version                          # v22.14.0

# import / refresh .godot, class cache, .import files  (ALWAYS run first after adding class_name scripts/assets)
godot --headless --path aether --import

# canonical compile check for ALL project scripts (autoloads active because this is a real scene run)
godot --headless --path aether res://tools/parse_check.tscn
#   prints lines "PARSE FAIL res://..." for failures, then "PARSE CHECK total=N failed=M"
#   exit 0 = every .gd compiles, exit 1 = at least one failed

# boot the real main scene headless for 120 frames (catches missing nodes / _ready runtime errors) - valid from slice F on
godot --headless --path aether --quit-after 120 2>&1 | Select-String -Pattern 'SCRIPT ERROR|ERROR|Parse Error'
#   PASS = no output lines. (Exit code may still be 0 on script errors, so ALWAYS scan the text.)

# runtime tests: scene run keeps autoloads (recommended) ...
godot --headless --path aether res://tools/smoke_test.tscn
# ... whereas `--script` replaces the main loop: NO autoloads are instantiated there
godot --headless --path aether --script res://tools/smoke_test.gd

# viewer capture (NOT headless - needs a real window/Vulkan; verified working on this host)
godot --path aether res://tools/viewer.tscn -- --model res://assets/models/iron_man_lod0.glb --clip flight_boost --time 0.4 --camera quad --vcol --out <abs path>.png

# node asset tools
node tools/asset-pipeline/verify-glb.mjs --profile vcol models/iron_man
node tools/asset-pipeline/verify-glb.mjs --profile pack aether/assets/packs/mobs/imp.glb
node tools/asset-pipeline/verify-png.mjs models/iron_man/preview_quad_flight_boost_t0.40.png
```

**Parse-sweep checker (Main creates these two files in Phase 0, exact content):**

`aether/tools/parse_check.gd`
```gdscript
extends Node
## Scene-mode compile sweep: autoloads are active here, so scripts that reference
## GameEvents / NetProtocol / AssetResolver compile correctly. Run:
##   godot --headless --path aether res://tools/parse_check.tscn

const SELF_PATH: String = "res://tools/parse_check.gd"


func _ready() -> void:
	var files: Array[String] = []
	_collect("res://", files)
	files.sort()
	var failed: Array[String] = []
	var checked: int = 0
	for path: String in files:
		if path == SELF_PATH:
			continue
		checked += 1
		var res: Resource = ResourceLoader.load(path, "GDScript", ResourceLoader.CACHE_MODE_IGNORE)
		var ok: bool = res is GDScript and (res as GDScript).can_instantiate()
		if not ok:
			failed.append(path)
			print("PARSE FAIL ", path)
	print("PARSE CHECK total=%d failed=%d" % [checked, failed.size()])
	get_tree().quit(0 if failed.is_empty() else 1)


func _collect(dir_path: String, out: Array[String]) -> void:
	var dir: DirAccess = DirAccess.open(dir_path)
	if dir == null:
		return
	dir.list_dir_begin()
	var entry: String = dir.get_next()
	while entry != "":
		if not entry.begins_with("."):
			var full: String = ("res://" + entry) if dir_path == "res://" else dir_path.path_join(entry)
			if dir.current_is_dir():
				_collect(full, out)
			elif entry.ends_with(".gd"):
				out.append(full)
		entry = dir.get_next()
	dir.list_dir_end()
```
`aether/tools/parse_check.tscn`
```ini
[gd_scene load_steps=2 format=3]

[ext_resource type="Script" path="res://tools/parse_check.gd" id="1"]

[node name="ParseCheck" type="Node"]
script = ExtResource("1")
```

**Facts that break naive gates (all verified on Godot 4.8.0 on this host — do not re-learn them):**
- `godot --headless --path aether --check-only` **without** `--script` is not a checker. Godot ignores `--check-only`, boots the main scene and (with the viewer as main scene) exits 2 with `VIEWER ERROR: --model ... is required`.
- `godot --headless --path aether --check-only --script res://foo.gd` parses one script **only if that script does not reference an autoload singleton**. With `GameEvents` / `NetProtocol` / `AssetResolver` references it fails with `Compile Error: Identifier not found: GameEvents` (exit 1), because `--script` replaces the main loop and no autoloads exist. Use it only for standalone scripts (e.g. `res://tools/viewer.gd`).
- The canonical all-scripts check is the scene-mode parse sweep above (verified: compiles autoload-referencing scripts, flags broken ones, exit 0/1). It needs a fresh class cache, so run `--import` first.
- `--import` is what builds `.godot/global_script_class_cache.cfg`; run it after adding `class_name` scripts or new assets.
- `--script res://tools/smoke_test.gd` with `extends SceneTree` has **no autoloads**. Either instantiate stand-ins yourself at `/root` (`GameEvents`, `NetProtocol`, `AssetResolver` names) before loading gameplay scenes, or (recommended) run a scene (`smoke_test.tscn`).
- `--quit-after N` needs a main scene; until `tall/F_INTEGRATION.md` (Stage 6) sets `run/main_scene="res://scenes/main.tscn"`, it only proves the project boots without a scene — use the parse sweep + `--import` in the meantime.
- Passing a `.tscn` path on the command line (`godot --headless --path aether res://tools/parse_check.tscn`) runs that scene as the current scene with the project's autoloads active.

**Editor etiquette (the user has `ROOT\aether` open in the Godot editor):**
- Never delete or rewrite `aether/.godot/` while the editor has the project open. Godot regenerates it; deleting mid-session causes "resource busy"/reimport storms.
- Git: `GIT = C:\Program Files\Git\cmd\git.exe` (not on PATH). Two-PC flow: `git checkout main && git pull`; push with `git push origin main`. `ROOT\.gitignore` excludes `assets/fresh untouched assets/` and `assets/engines/` — never stage them.
- Never launch the GUI editor (`godot --editor --path aether`, `godot --path aether` without a scene) for automation. The only non-headless command we run is the `viewer.tscn` PNG capture (a separate short-lived window).
- If `--import` reports file-lock/busy errors or the editor shows stale scripts, wait 5 s and retry once; if it persists, ask the user to save & close the editor, rerun the gate, then reopen.
- Changes to `project.godot` (autoloads, input map, main scene) make an editor with the project open ask to reload — expected; never undo them.
- Creating/copying files under `aether/` while the editor is open triggers reimport in the editor too; avoid writing half-finished `.tscn`/`.tres` files that the editor might grab (write to a temp name then rename, or write atomically).

---

## 9. Definition of done & reporting

- **Per slice:** every deliverable in the slice brief exists at its frozen path/class_name; `godot --headless --path aether --import` exits 0 with zero `SCRIPT ERROR`; the compile sweep `godot --headless --path aether res://tools/parse_check.tscn` exits 0 with `failed=0`; the slice's own self-test list is green; the project still boots.
- **Helper report (short, < 40 lines):** files created (paths), exported `class_name`s + public methods/signals beyond the registry, self-check commands + results, known gaps/placeholders.
- **Main final report + `HANDOFF.md` (< 2 KB):** gate table PASS/FAIL, scene entry paths, exported symbols, catalog coverage (packs synced vs custom GLBs), next polish targets.
- **Never** claim a gate passed without the command + output line that proves it. A blocked gate is reported as FAIL with the exact error.

---

## 10. v2.1 POST_ZIP_DELTA registry (supersedes/extents §6 where names differ)

**Execution model:** see `MASTER_BUILD_SPEC.md` §1 — Pass 1 Scaffolder (Opus 5.6) → Pass 2+ Executioner (Antigravity). The tall briefs (`tall/A…F`) are the stage checklists; the frozen files in `contracts_reference/` already contain every §10 addition.

### 10.1 New shared files (copied in Stage 0 → `aether/scripts/shared/`)
| File | Autoload / class | Key API |
| :--- | :--- | :--- |
| `hero_kit_resource.gd` | `class_name HeroKitResource extends Resource` | `hero_id, display_name, subtitle, glb_role_key, hero_scene_path, socket_map, mark_submeshes, ground_speed, hover_speed, boost_speed, max_roll_bank_deg, ability_tags, movement_states, origin_beats, augment_pool, primary_color, accent_color, emissive_color, ultimate_id, default_origin_tier, max_augments, prism_relay_compatible, passive_marker` · `static load_kit(path) -> HeroKitResource` |
| `physics_impact_bus.gd` | autoload **`PhysicsImpactBus`** | `make_payload(...) -> GameTypes.DamagePayload` · **`apply_impact(target: Node, payload) -> bool`** (single entry: routes through `NetProtocol.request_apply_damage`; NetManager applies friendly-fire 0.2 HP / 1.8 impulse; bus applies `PINBALL_CHAOS` ×2 impulse when active) · `apply_damage` (alias) · `apply_impact_dict(target, dict)` · `request_ragdoll(target: Node3D, impulse, hit_pos) -> bool` · `request_gore(gore: GameTypes.GorePayload)` · `report_friendly_launch(culprit_peer_id, victim_peer_id, distance_m, impact_speed_mps)` · `impact(target, source_peer_id, amount, source_tag, impulse, hit_pos, hit_normal, is_friendly_allowed, is_overkill_gore, ragdoll_threshold) -> bool` · `set_active_mutators(mutators: Array[int])` · `get_impulse_multiplier() -> float` · `friendly_fire_hp_multiplier`, `friendly_fire_impulse_multiplier`, `pinball_chaos_impulse_mult` |
| `prism_relay_interface.gd` | `class_name PrismRelayInterface` | `static get_active_relay(tree)`, `is_relay_active(tree)`, `get_relay_position(tree)`, `ray_hits_active_relay(tree, origin, direction, max_distance := 60.0, tolerance_m := 3.0) -> {hit, position, relay}`, **`refract_ability(tree, ability_tag: StringName, origin: Vector3, dir: Vector3, power: float) -> {accepted, multiplier, impact_position, kind}`** (forwards to JARVIS `refract_ability`; group `"jarvis_wingman"`) |
| `style_normalizer.gd` | `@tool extends EditorScenePostImport` → `aether/tools/style_normalizer.gd` | tiers `BELOW_QUATERNIUS` / `MIDPOINT_QUATERNIUS` / `ABOVE_QUATERNIUS`; `get_source_file()` heuristic (kaykit/kenney → BELOW; bestiary/highpoly/synty → ABOVE; else MID); clamps metallic ≤ 0.15, specular ≤ 0.25, roughness band, normal_scale ≤ 0.35 (ABOVE), rim (BELOW); sets meta `style_tier` |

### 10.2 `GameTypes` additions
`enum HeroId { IRON_MAN, STORM_BREAKER, RIFT_WEAVER, MACH_BLINK, AEGIS_TITAN }` · `enum OverlordMode { NONE, TURRET, PYLON_PAINT, BARRAGE, PILOT_JARVIS }` · `enum OverlordAction { FIRE_TURRET, PAINT_PYLON_LOCK, CALL_ORBITAL_BARRAGE, PILOT_JARVIS }` · `enum BossPhase` + `EARLY_RISING` · `class WallOfShameRecord extends RefCounted { culprit_name, victim_name, launch_distance_m, impact_speed_mps, trajectory_points: PackedVector3Array, jarvis_roast; to_dict(); static from_dict(d) }`. (Never inherit a file from its own inner class — structs stay flat composed classes here.)

### 10.3 `GameEvents` additions
`overlord_mode_entered(peer_id: int)` · `overlord_mode_exited(peer_id: int)` · `overlord_action_issued(peer_id: int, action: int, target_pos: Vector3, target_path: NodePath)` · `colossus_rising_started(world_pos: Vector3, duration_s: float)` · `colossus_early_risen(world_pos: Vector3)` · `friendly_launch_recorded(culprit_peer_id: int, victim_peer_id: int, distance_m: float, impact_speed_mps: float)` · `wall_of_shame_recorded(record: Dictionary)` · `wall_of_shame_updated(entries: Array)` · `telemetry_spike_logged(tag: String, elapsed_s: float)` · `run_telemetry_ready(trace: Dictionary)`

### 10.4 `NetProtocol` additions
Signals: `rpc_overlord_action_received(peer_id, action, target_pos, target_path)` · `rpc_jarvis_manual_input_received(peer_id, move_vec, fire_primary, fire_stasis, deploy_prism)` · `rpc_overlord_mode_changed(peer_id, active)` · `rpc_wall_of_shame_synced(record)`.
RPCs: `request_overlord_action(action: int, target_pos: Vector3, target_path := NodePath())` (any_peer reliable; host validates) · `request_jarvis_manual_input(move_vec, fire_primary, fire_stasis, deploy_prism)` (any_peer unreliable_ordered) · `set_overlord_mode(peer_id: int, active: bool)` (authority reliable) · `sync_wall_of_shame(record: Dictionary)` (authority reliable) · `request_apply_damage` (unchanged, used by `PhysicsImpactBus.apply_impact`).

### 10.5 Class API additions (beyond §6.1)
| Class | New / changed |
| :--- | :--- |
| `NetManager` (D) | `record_wall_of_shame(record: GameTypes.WallOfShameRecord)` (host, at run end: keep worst ≥ `lobby.wall_of_shame_min_distance_m` in ProfileStore as `last_wall_of_shame`; emit `wall_of_shame_recorded` + `wall_of_shame_updated`; `sync_wall_of_shame`), `enter_overlord_mode(peer_id)` / `_on_overlord_action(peer_id, action, target_pos, target_path)` / `_on_jarvis_manual_input(...)`, `is_peer_overlord(peer_id) -> bool`, `set_quick_test(enabled: bool)` (host toggle, forwards to RunDirector), calls `PhysicsImpactBus.set_active_mutators(mutators)` when mutators are applied, friendly-fire scaling also multiplies by `PhysicsImpactBus.get_impulse_multiplier()` |
| `ProfileStore` (D) | fields `last_wall_of_shame: Dictionary` (WallOfShameRecord.to_dict()), `last_telemetry_trace: Dictionary`; `record_wall_of_shame(record: Dictionary)`, `get_last_wall_of_shame() -> Dictionary`, `set_last_telemetry_trace(trace: Dictionary)`, `get_last_telemetry_trace() -> Dictionary` (all persisted in `user://iron_aether_profile.json`) |
| `LobbyController` / `StarterCompound` (D) | `get_armory_bay_count() -> int` (5), Bay 1 live armor stand + Bays 2–5 holographic silhouettes from kits; `refresh_wall_of_shame(record: Dictionary)` (hologram replay in lobby centre); `get_launch_ring_center()`, `open_blast_doors()`, `close_blast_doors()` unchanged |
| `BuildManager` / `BuildModule` (D) | Arc Auto-Turret module: `manual_fire(target_pos: Vector3) -> bool` (Overlord command; cooldown `tactical_overlord.turret_manual_fire_cooldown_s` 0.35, respects `range_m`/`dps`); Targeting Pylon: `paint_lock_marker(target_pos: Vector3) -> Node3D` (max `tactical_overlord.pylon_paint_max_targets` 3 live markers in group `"painted_lock_target"`, visible beacon mesh; heroes' micro-missiles may lock painted markers), `get_painted_locks() -> Array[Node3D]`; `get_pylon_lock_speed_mult()`/`get_painted_locks()` exposed via `BuildManager` too |
| `RunDirector` (C) | `set_quick_test(enabled: bool)` (applies `quick_test_pacing`: run_duration_s 600, time_scale_pacing 6.0, stability_drain_mult 3.0, colossus_early_rise_s 240, meteor 90–130 s, rift_weather_interval_s 75), `is_quick_test() -> bool`, `spawn_early_rising_colossus()` (EARLY_RISING at `colossus_early_rise.standard_rise_time_s` 1500 or quick-test 240), `get_spectacle_trace() -> Dictionary`, `record_spike(tag: String)` (also emits `telemetry_spike_logged`), `write_telemetry_trace() -> String` (path `user://telemetry/run_<timestamp>.json` + `latest.json`; emits `run_telemetry_ready`; stores in ProfileStore when available). Tier/weather effects per `stability_and_director.tier_effects` / `weather_effects` |
| `AshenColossus` (C) | `setup(is_ascended: bool = false)`; `begin_early_rise()` (phase `EARLY_RISING`, rises `colossus_early_rise.rise_duration_s` 8 s, emits `colossus_rising_started` / `colossus_early_risen`; dormant: no attacks, plates damageable, stays in Biome 4 outer ring); climbable surface anchors = kinematic collision bodies (`AnimatableBody3D`/`StaticBody3D`, layer `climbable_anchor_layer` 2, group `"boss_surface"`) attached to shoulder/chest/arm bones, updated each physics frame while rising/marching; `is_early_risen() -> bool`, `get_surface_anchors() -> Array[Node3D]`; after 0% → normal `SKY_TEAR_INTRO` → P1 enraged march |
| `JarvisWingman` (C) | `is_prism_relay_active() -> bool`, `get_prism_relay_position() -> Vector3`, **`refract_ability(ability_tag: StringName, origin: Vector3, dir: Vector3, power: float) -> Dictionary`**, `set_manual_pilot(peer_id: int, enabled: bool)` / `is_manual_piloted() -> bool` / `apply_pilot_input(move_vec: Vector3, fire_primary: bool, fire_stasis: bool, deploy_prism: bool)` (Overlord pilot; speed × `jarvis_pilot_speed_mult`, fire rate × `jarvis_pilot_fire_rate_mult`) |
| `EnemyBase` / `RagdollPool` (C) | report launches: when a hero is launched by a friendly source and travels ≥ `lobby.wall_of_shame_min_distance_m` before impact, call `PhysicsImpactBus.report_friendly_launch(culprit_peer_id, victim_peer_id, distance_m, impact_speed_mps)`; register telemetry spikes (`wall_splat`, `aerial_execution`, `plate_break`) via `RunDirector.record_spike` when available |
| `IronManHero` (B) | loads `HeroKitResource.load_kit("res://data/heroes/iron_man_kit.tres")`; uses `PhysicsImpactBus` for every hit/gore/ragdoll; `Trail3D` boot jets + visor wake trail; when `is_eliminated()` and `overlord_mode_entered(peer_id)` for local peer → input stops, `is_overlord_active() -> bool` |
| `HudRoot` (E) | Tactical Overlord overlay (`overlord_mode_entered/exited`, actions via `NetProtocol.request_overlord_action`, pilot input stream via `NetProtocol.request_jarvis_manual_input`, aim reticle, aether cost); Wall of Shame hologram helper (`WallOfShameHologram` node/class reading `last_wall_of_shame`); post-run telemetry panel from `run_telemetry_ready` / `last_telemetry_trace` |

### 10.6 Groups added
`"boss_surface"` (Colossus climbable anchors) · `"painted_lock_target"` (Overlord-painted pylon lock markers) · `"overlord_terminal"` optional.

### 10.7 `game_config.json` keys added (v2.1 — see file)
`colossus_early_rise` · `tactical_overlord` · `quick_test_pacing` · `style_normalizer` · `lobby` · `stability_and_director.tier_effects` · `stability_and_director.weather_effects` · `stability_and_director.spectacle_trace_enabled` · `stability_and_director.telemetry_dir` · `boss_colossus.ascended_regen_plates_pct_per_s` · `schema_version: 2`.

### 10.8 `--quick-test` flag
`godot --path aether -- --quick-test` (user args after `--`) or host toggle in the lobby → `NetManager.set_quick_test(true)` → `RunDirector.set_quick_test(true)`. `quick_test_pacing.enabled_default` is `false` in shipped config (standard 60-min constants remain canonical); Pass 1 QA + Antigravity playtests should use `--quick-test` so Heralds / weather / early-rising Colossus / boss / cutscene all occur within ~10 minutes. `--quick-test` must not alter any config constants on disk (in-memory overrides only) and the smoke test checks both modes compute the expected durations.

# 01 — Wiring Surface & Asset Pipeline

Snapshot: **2026-12-28 ~21:05 UTC** · main checkout `/home/main/Documents/Aether-Game` at **`b152340`** (`Pass 1B: playable game, heroes Tempest and Skein, titans Hive-Lord and Rift-Archon, smoke test`) plus 15 worktrees under `/home/main/Documents/Aether-Game-worktrees/` (13 asset/audio branches + `asset-bible` + `asset-viewer`).

> **Moving-target caveat:** at snapshot time two fix passes were still writing into the `gate` and `e1-dwarves` worktrees (their HEADs below are the last committed state; dirty counts were growing while this was written), and `f3-water` was committed + pushed at `3f4bd8c` moments before the snapshot. Re-run the survey command in `00_INDEX.md` before acting on any merge decision.

All paths below are relative to the repo root (`/home/main/Documents/Aether-Game`, or a worktree of it which has the same layout) unless prefixed with `/home/main/...`. The Godot project root is `aether/` (`res://` = `aether/`). Nothing in any pair branch touches `aether/scripts`, `aether/scenes`, `aether/tools`, `aether/data` or `aether/project.godot` — verified with `git diff --name-only main..<branch>` on every branch at snapshot. **All wiring described in §1 belongs to the post-merge integration + runtime transition pass.**

---

## 1. Current game wiring surface (main branch, concrete)

### 1.1 Autoloads and project settings (`aether/project.godot`)

| Autoload | Script | Role |
| :--- | :--- | :--- |
| `GameEvents` | `res://scripts/shared/game_events.gd` | Typed signal bus (match, world, building, hero, boss, gore, telemetry) |
| `NetProtocol` | `res://scripts/shared/net_protocol.gd` | Server-authoritative RPC contract (`is_server_authority()`, `@rpc` handlers) |
| `AssetResolver` | `res://scripts/shared/asset_resolver.gd` | Catalog-driven asset bridge |
| `PhysicsImpactBus` | `res://scripts/shared/physics_impact_bus.gd` | Single damage/knockback/ragdoll/gore router |

Key settings:
- `config/features=PackedStringArray("4.8", "Forward Plus")`; `run/main_scene="res://scenes/main.tscn"`.
- Physics: `3d/physics_engine="Jolt Physics"`; `common/physics_interpolation=true` at project level, but `main.gd::_enter_tree()` sets the `Main` root to `PHYSICS_INTERPOLATION_MODE_OFF`; only bodies handed to `Fx.smooth()` (and their listed `still` children) interpolate. Call `reset_physics_interpolation()` after every teleport.
- Physics layers (`layer_names`): 1 `WorldTerrain`, 2 `CompoundAndBuiltStructures`, 3 `Players`, 4 `EnemiesAndBoss`, 5 `ProjectilesAndBeams`, 6 `RagdollsAndGibs`, 7 `InteractivePickupsAndZones`. Pair `*.tscn` `StaticBody3D` nodes currently carry **no `collision_layer` override** (Godot default = 1); the transition pass should set layer 2 on instanced structure bodies where gameplay expects built structures.
- Rendering: `textures/streaming/enabled=true`; `lights_and_shadows/multi_bounce_occlusion/enabled=true`; window stretch `canvas_items` / `expand`.
- 25 input actions including the shared hero key contract (`weapon_slot_1..3`, `ability_q/e`, `ultimate_x`, `interact_f`, `refresh_r`, `finisher_v`, `stance_z`, `air_brake_roll`) and build keys (`build_mode_toggle` B, `build_rotate` R, `build_place` LMB).
- `main.tscn` nodes: `NetManager`, `WorldEnvironmentRig`, `WorldRoot/{WorldGenerator, StarterCompound, BuildingManager}`, `Entities/{Players, CompanionRoot, Enemies, BossRoot}`, `Systems/{RunDirector, RagdollPool, GorePool, VfxManager, AudioMixer, VictoryCutsceneController, EmergencyProtocols}`, `HudLayer`.

### 1.2 `AssetResolver` — `aether/scripts/shared/asset_resolver.gd` (autoload `AssetResolver`)

Catalog file: `res://data/asset_catalog.json` (`const CATALOG_PATH`). Dotted role paths are split on `"."` and walked through nested dictionaries. A catalog value may be:
- `String` path → returned as-is (stripped),
- `Array` of `String` → **first non-empty string wins** (intended for fallback chains; `get_paths_for_role` returns all),
- nested `Dictionary` → traversed by dotted key,
- `null` → role exists but has no path (documented in `check-catalog.mjs` as "synthesized / intentionally absent").

| API | Behaviour |
| :--- | :--- |
| `reload_catalog()` | Re-reads `res://data/asset_catalog.json` into `_catalog` (called in `_ready`). |
| `get_path_for_role(role_path, fallback_path = "") -> String` | First usable string; does **not** check file existence. |
| `get_paths_for_role(role_path) -> Array[String]` | All non-empty strings at the role. |
| `has_role(role_path) -> bool` | True when `get_paths_for_role` is non-empty. |
| `load_scene(role_path) -> PackedScene` | Checks `ResourceLoader.exists`, loads the first path that is a `PackedScene`. **Caches by role key in `_scenes`** ("scenes stay referenced" — prevents 0.2 s disk stalls). |
| `load_texture(role_path) -> Texture2D` | First loadable `Texture2D` (not cached). |
| `load_scene_or_fallback(role_key, fallback_fn: Callable) -> Node3D` | Instantiate cached scene or call fallback; last resort `instantiate_or_placeholder`. |
| `instantiate_or_placeholder(role_path, placeholder_size = Vector3.ONE, placeholder_color = Color(0.8, 0.25, 0.2)) -> Node3D` | Scene instance or a red `BoxMesh` placeholder tagged with meta `asset_resolver_placeholder` (`PLACEHOLDER_META_KEY`). |
| `is_placeholder(node) -> bool` | Checks that meta. |
| `load_audio(sfx_key) -> AudioStream` | Looks up `"audio." + sfx_key` and returns the first loadable `AudioStream` (not cached here — `AudioMixer._streams` caches). |

Callers on main (the entire real wiring surface — grep-verified):
- `warmup.gd` → `get_paths_for_role("mobs." + biome)`
- `enemy_base.gd` → `get_paths_for_role("mobs.<biome>")` / gimmick role; sprites use `CreatureAnims.attach`
- `world_gen.gd` → `get_paths_for_role("world_props." + BIOMES[b])`
- `vfx_manager.gd` → `load_scene("vfx." + tag)`
- `audio_mixer.gd` → `load_audio(tag)` gated by `has_role("audio." + tag)`
- `smoke_test.gd` → `get_path_for_role` over required roles (`hero_iron_man`, `jarvis_companion`, `boss_colossus`, `audio.gore_splat`, `mobs/poi` per biome, 6 gimmicks, 8 build modules)

Note: `poi.<biome>`, `building.<module>`, `compound`, `custom.*`, `vfx_extra.*`, `animations.*`, `boss_colossus`, `mobs.gimmicks.*` are currently validated by `check-catalog.mjs`/`smoke_test.gd` but **not read by runtime code** (PoiBuilder, BuildModule, LobbyController and bosses hard-code their paths/packs). `Identity.model(path, size, color)` (`scripts/core/identity.gd`) is the real mesh instancer for custom props: static `_scenes` cache, placeholder box fallback, `SurfaceKit.dress_prop()` for paths containing `/models/custom/` or `/models/shared_attachments/`.

### 1.3 `aether/data/asset_catalog.json` — schema and registration rules

Top-level keys (schema v2, exact list):

| Key | Type | Content at snapshot |
| :--- | :--- | :--- |
| `schema_version` | int | `2` |
| `hero_iron_man` | string | `res://assets/models/iron_man_lod0.glb` (legacy Pass-1A model; heroes now use kit `model_path`) |
| `jarvis_companion` | string | `res://assets/models/jarvis_companion_lod0.glb` |
| `mobs` | dict | `SUNLIT_WILDS` / `BASALT_CANYONS` / `CRYSTAL_HIGHLANDS` / `ASH_RIFT` (3 pack GLBs each) + `gimmicks` (6 keys: `BILE_TICK`, `HOOK_HARPY`, `MIRROR_SENTINEL`, `RIFT_LEECH_JUGGERNAUT`, `SIEGE_BREACHER`, `VOID_HUNTER`) |
| `boss_colossus` | array | 1 path (`res://assets/packs/mobs/orc_male.glb`, legacy placeholder; live titan uses `data/bosses/ashen_colossus_kit.tres`) |
| `poi` | dict | 4 biome arrays (8 / 8 / 7 / 7 `res://assets/packs/village/*.gltf`) |
| `building` | dict | 8 build-module roles `REINFORCED_WALL`, `CATWALK_FLOOR`, `RAMP_45`, `KINETIC_JUMP_PAD`, `ARC_AUTO_TURRET`, `AETHER_CAPACITOR`, `REPULSOR_BUMPER`, `TARGETING_PYLON` |
| `compound` | array | 20 village/props glTF paths (lobby yard; not read by runtime — `LobbyController` builds from primitives) |
| `world_props` | dict | 4 biome arrays (25 / 13 / 13 / 11 nature glTF paths) |
| `animations` | dict | `humanoid_base`, `ual1`, `ual2`, `hero_base` |
| `vfx` | dict | 50 BinbunVFX / BinbunVFX_Vol2 `.tscn` roles |
| `audio` | dict | 56 tags: 49 path strings + 7 `null` (`boss_roar`, `stem_calm`, `stem_combat`, `stem_cataclysm`, `shock_fence`, `embers_loop`, `hitstop_bass`) |
| `vfx_extra` | dict | 14 Particle_FX / `res://fire_rain/fire_rain.tscn` roles |
| `custom` | dict | 16 keys → `res://assets/models/custom/<name>_lod0.glb` |

`node assets/tools/asset-pipeline/check-catalog.mjs` (run from `assets/`) prints **`CATALOG OK 170 roles (274 paths)`** at snapshot (exit 0) and enforces:
1. `schema_version === 2`.
2. Required roles: `hero_iron_man`, `jarvis_companion`, `boss_colossus`, `compound`, `animations.humanoid_base`; for each of the 4 biomes `mobs.<b>`, `poi.<b>`, `world_props.<b>`; all 6 `mobs.gimmicks.<g>`; all 8 `building.<module>`. (String or non-empty array.)
3. 13 required audio tags must be **defined** (value may be `null`): `repulsor`, `missile`, `unibeam`, `slam`, `sonic_boom`, `gore_splat`, `wall_splat`, `build_snap`, `alarm_klaxon`, `boss_roar`, `stem_calm`, `stem_combat`, `stem_cataclysm`.
4. `vfx` must be an object.
5. Every leaf string in the whole tree (excluding `schema_version`) must start with `res://assets/` — except keys under `vfx_extra.` which may also start with `res://fire_rain/` — and **must exist on disk** at `aether/<path-without-res://>`. `null` leaves count as a role and skip path checks. Arrays are checked element-wise.

Real examples (abridged):

```json
{
  "schema_version": 2,
  "custom": { "aether_capacitor": "res://assets/models/custom/aether_capacitor_lod0.glb" },
  "audio": { "repulsor": "res://assets/packs/audio/repulsor.wav", "boss_roar": null },
  "vfx": { "explosion_ground": "res://assets/BinbunVFX_Vol2/ExplosionFX/effects/ground/vfx_ground_explosion_01.tscn" },
  "vfx_extra": { "fire_rain": "res://fire_rain/fire_rain.tscn", "fx_dust": "res://assets/Particle_FX/Prefabs/FX/FX_Dust_01.tscn" },
  "world_props": { "SUNLIT_WILDS": ["res://assets/packs/nature/CommonTree_1.gltf", "..."] },
  "poi": { "SUNLIT_WILDS": ["res://assets/packs/village/Wall_Arch.gltf", "..."] },
  "building": { "KINETIC_JUMP_PAD": "res://assets/packs/village/Floor_Brick.gltf" },
  "mobs": { "SUNLIT_WILDS": ["res://assets/packs/mobs/imp.glb", "..."], "gimmicks": { "SIEGE_BREACHER": "res://assets/packs/mobs/orc_male.glb" } }
}
```

**How to register a new asset / audio tag**
- *Audio tag*: add `"audio": { "<tag>": "res://assets/packs/audio/<file>.wav" }` → `AudioMixer.play_at("<tag>", pos)` / `play_ui("<tag>")` resolves it on first call via `AssetResolver.load_audio`. Catalog + file existence + Godot import is the whole change (plus warmup prewarm, §1.5).
- *Structure states, world objects, sky/water props, creatures, dwarves, villages*: catalog edits alone are **not** consumed by any current runtime code. The wiring agent must add the catalog block **and** the consumer code (§3 gives the proposed key scheme; §4 gives the structure controller).
- Never add a catalog path before the file exists (in the merged main tree) — `check-catalog.mjs` fails hard.
- `check-catalog.mjs` has no allow-list of extra keys: any new nested role is accepted as long as every path exists under `aether/assets/`.

### 1.4 `AudioMixer` — `aether/scripts/audio/audio_mixer.gd` (node `Systems/AudioMixer` in `main.tscn`, `class_name AudioMixer`)

Not an autoload: a `Node` with static `_instance` pointer. API:
- `static play_at(tag: String, at: Vector3)` → `_voice(tag, at)`: `AudioStreamPlayer3D` voice from a fixed pool of **`VOICES = 14`**, round-robin; `unit_size = 14.0`, `max_distance = 260.0`, `attenuation_filter_cutoff_hz = 9000.0`; throttle **45 ms per tag** (`_throttled(tag, 45)`); `pitch_scale = 0.32` for `boss_roar`, else `randf_range(0.92, 1.09)`; `volume_db = 6.0` for tags starting with `"boss"`, else `-3.0`; `unit_size = 60.0` for `boss*`.
- `static play_ui(tag: String)` → `_ui_voice(tag)`: pool of **5** non-positional `AudioStreamPlayer` (`volume_db = -8.0`), throttle **90 ms per key `"ui_" + tag`**, pitch `0.35` for `boss_roar` else `1.0`.
- `_stream(tag)` caches in `_streams`; resolves `AssetResolver.load_audio(tag)` only when `AssetResolver.has_role("audio." + tag)`, else `null`; special fallback `boss_roar` → `unibeam_hiss`.
- Music: `LAYERS = ["calm", "drive", "wind", "dread"]`, `RATE = 22050`, `LOOP_S = 8.0`; there are **no music files** — layers are synthesized on `WorkerThreadPool` in `_bake(layer)` (skipped on `DisplayServer.get_name() == "headless"`), collected in `_collect_loops()`, and mixed in `_process(delta)` from `stability_changed` tier, `game_phase_changed`, flight boost (`hero_telemetry_updated`), `boss_awakened` / `boss_collapsed`.
- Event hooks wired in `_ready()`: `build_module_placed` → `play_at("build_snap", at)`; `sky_drop_pod_called` → `play_at("pod_incoming", at)`; `emergency_protocol_triggered`, `desperate_last_stand_triggered`, `overlord_mode_entered` → `play_ui("alarm_klaxon")`; `jarvis_toast_emitted` → `play_ui("jarvis_chime")`; `mission_completed` / `profile_badge_unlocked` → `play_ui("badge_unlock")`; missile lock → `play_ui("missile_lock")`; `shared_aether_changed` → `aether_pickup` / `aether_spend`.

Existing audio pack files: `aether/assets/packs/audio/` holds **55 WAVs** (+ `README_source.txt`, each with `.wav.import`), all mapped by the 49 non-null catalog `audio.*` roles. They are third-party ("400 Sounds Pack", no license) and therefore **git-ignored** (`aether/assets/packs/audio/*.wav` in root `.gitignore`); recreated with `node tools/asset-pipeline/sync-packs.mjs --apply`. The one tracked exception after the transition-audio merge is `aether/assets/packs/audio/structure_*.wav` (`!aether/assets/packs/audio/structure_*.wav`).

**Adding new tags** (e.g. the 11 structure SFX): catalog entry `audio.<tag>` + WAV on disk + `godot --headless --path aether --import` + warmup preload. `play_at` / `play_ui` then work with no code change. If the recipe needs per-track gain/offset/pitch beyond the built-in `-3 dB` and ±8 % pitch randomisation, add a tuned voice path (§4.5) — the existing `_voice` ignores manifest gains and delays.

### 1.5 `Warmup` — `aether/scripts/core/warmup.gd` (`class_name Warmup extends Node3D`)

Spawned by `main.gd::_on_world_seed_ready()` as `add_child(Warmup.new())` immediately **before** `_world.generate(world_seed, mutators)`. Rule 12 ("no loading during play") + `tools/hitch.tscn` budget ≈ **80 ms** per first-time event.

Exact structure:
- `static var _kept: Array[Resource]` holds every loaded resource; `static func release()` clears it (called from `main.gd::_exit_tree()`).
- `_ready()` returns immediately (and frees itself) if `_kept` is already non-empty (i.e. a second run in the same process).
- Collects unique species paths from `AssetResolver.get_paths_for_role("mobs." + biome)` for every `EnemyBase.BIOME_KEYS` entry; for each: `_place(path)`, then `CreatureAnims.attach(body, path.get_file(), EnemyBase.CLIPS)` (bakes UAL clips; `EnemyBase.CLIPS` = 14 clip names), then `_place("res://assets/models/raider_gear/%s_gear_lod0.glb" % basename)`.
- For every `BossKitResource` in `Roster.boss_kits()`: `_place(kit.model_path)` and `_kept.append(load(kit.boss_scene_path))`.
- Places 5 shared attachments from `BossBase.SHARED` (`res://assets/models/shared_attachments/`): `storm_hammer`, `storm_axe`, `prism_obelisk_shield`, `rift_crystal_cluster`, `glowing_armor_plate` (`_lod0.glb`).
- `_place(path)`: `load(path) as PackedScene` if `ResourceLoader.exists`, append to `_kept`, instantiate, `add_child`.
- `_process`: keeps the warmup rig in front of/below the camera (`camera.global_position - camera.global_basis.z * 14.0 + Vector3.DOWN * 9.0`); on frame 2 calls `VfxManager.explosion(global_position, 2.0)` and `VfxManager.spark(...)` (compiles effect pipelines); frees after frame 4.

**Not preloaded today** (known lazy paths that the transition pass must not add to): audio streams (first `AudioMixer._voice` call does `ResourceLoader.load`), `vfx.*` pack scenes (loaded once through `AssetResolver.load_scene` cache on first `_pack`), particles built fresh per effect (`Fx.burst`, `VfxManager._puffs`), pair assets (none on main yet), sky/water objects, dwarves.

**What the wiring agent must add to `Warmup._ready()`** for pair assets:
1. Every structure state `PackedScene` that can appear during a run (load via `AssetResolver.load_scene("structures.<id>.<state>")` and `_kept.append(scene)`; instantiate one hidden/placeholder-sized copy under the camera or rely on `StructureController` pre-instantiation + one warm instance placement to compile the vcol shader pipeline).
2. `_kept.append(load(meta_path))` only if the controller reads metadata at spawn — prefer parsing metadata at warmup time into a static dictionary to avoid first-break file I/O.
3. The `CollapseFx` pooled emitters and their materials (`CollapseFx.prewarm()` once; 2–4 dust + debris emitters).
4. All 11 `structure_*.wav` streams: `_kept.append(AssetResolver.load_audio(tag))`.
5. Sky/water/village `.tscn`s that will be spawned during a run plus the dwarf/creature `.glb`s (dwarves need `CreatureAnims`-style clip ownership — they ship 12 embedded clips, so plain `load`+instantiate is enough to compile; the animated mesh warmup needs one visible frame).
6. Then run `godot --path aether --resolution 1600x900 res://tools/hitch.tscn -- --quality 0` and confirm every event ≤ ~80 ms (and add an event label for the new transition path in `hitch.gd`).

### 1.6 Heroes, bosses, roster

- `aether/scripts/core/roster.gd` (`class_name Roster`): **the order is the network hero/boss id — append only, never reorder.**
  - `HERO_KITS = ["res://data/heroes/petrel_kit.tres", "res://data/heroes/storm_breaker_kit.tres", "res://data/heroes/web_slinger_kit.tres"]` (3 ready heroes).
  - `BOSS_KITS = ["res://data/bosses/ashen_colossus_kit.tres", "res://data/bosses/hive_lord_kit.tres", "res://data/bosses/rift_archon_kit.tres"]` (3 ready titans).
  - Helpers: `hero_count()`, `hero_kit(index)`, `hero_scene(index)` (falls back to Petrel when `hero_scene_path` missing), `is_hero_ready(index)`, `boss_kits()` (only kits whose `boss_scene_path` exists — "unfinished bosses never enter the bounty draw"), `boss_index(id)`.
- `HeroKitResource` (`scripts/shared/hero_kit_resource.gd`): `hero_id`, `display_name`, `subtitle`, `glb_role_key`, `hero_scene_path`, `socket_map`, `mark_submeshes`, movement stats, ability tags, origin beats, colours, `model_path`, `controls_hint`, `weapon_names/modes`, `stance_names`, `ability_names`, `liveries`; `static load_kit(path)` never returns null.
- `BossKitResource` (`scripts/core/boss_kit_resource.gd`): `boss_id`, `display_name`, `ascended_name`, `arrival_line`, `salvage_name`, `boss_scene_path` (default `res://scenes/boss/ashen_colossus.tscn`), `model_path` (default `res://assets/models/colossus_lod0.glb`), body scale/HP/plate fields, animation clips, climbable-hide surface bones.
- `data/heroes/` files at snapshot: `petrel_kit.tres` (Petrel, scene `scenes/player/petrel_hero.tscn`, model `assets/models/petrel_lod0.glb`), `storm_breaker_kit.tres` (display "Tempest", `scenes/player/storm_breaker_hero.tscn`, `storm_breaker_lod0.glb`), `web_slinger_kit.tres` (display "Skein", `scenes/player/web_slinger_hero.tscn`, `web_slinger_lod0.glb`), `iron_man_kit.tres` (legacy Pass-1A kit, scene path `res://scenes/player/iron_man_hero.tscn` does not exist — not in `Roster`), and the three **gap** kits with empty `hero_scene_path` / no model: `rift_weaver_kit.tres` (`RIFT_WEAVER`), `mach_blink_kit.tres` (`MACH_BLINK`), `aegis_titan_kit.tres` (`AEGIS_TITAN`).
- `GameTypes.HeroId` order: `IRON_MAN, STORM_BREAKER, RIFT_WEAVER, MACH_BLINK, AEGIS_TITAN, WEB_SLINGER`. `Identity.ROSTER` has 5 lobby plaques: **Petrel, Tempest, Skein, Mach-Blink, Aegis Titan** (slots 4–5 show "COMING SOON" holographic silhouettes in `lobby_controller.gd` when `is_hero_ready(i)` is false).
- **Built**: heroes Petrel, Tempest (`STORM_BREAKER`), Skein (`WEB_SLINGER`); bosses Ashen Colossus, Hive-Lord, Rift-Archon; companion Halyard (`Identity.COMPANION_MODEL = jarvis_companion_lod0.glb`).
- **Hard cuts (AGENTS, do not implement)**: playable Heroes #4–#5 (slots + lobby silhouettes only), persistent open-world save mode, wood/stone/scrap chopping, `+%` passive stat chests, isolated worker swarms. **Boss #4 Siege Chieftain is not built and not on any branch** (a `SIEGE_BREACHER` mob gimmick exists, but no boss kit/scene).
- Boss `hive_lord` (model `res://assets/packs/bosses/hive_lord.glb`, species `hive_lord`) and `rift_archon` (`res://assets/packs/bosses/rift_archon.glb`, species `rift_archon`) override `model_path`/`clip_species`; Ashen Colossus uses the script defaults (`colossus_lod0.glb`, `ashen_colossus.tscn`). Colossus has 4 climbable breakable plates, super-charge core, early-rise ramp at minute 25 (`colossus_early_rise`).

### 1.7 World — `scripts/world/*`, `scripts/vfx/environment_controller.gd`, shaders

**`world_gen.gd` (`class_name WorldGenerator`)**
- Constants: `HALF_EXTENT_M = 800.0`, `PLATEAU_FLAT_M = 48.0`, `PLATEAU_BLEND_M = 74.0`, **`WATER_Y = -2.0`**, `POI_FLATTEN_M = 26.0`, `GRASS_PATCH_M = 96.0`, `GRASS_SIDE = 210`, `PROP_CELL_M = 400.0`, `DECOR_CELL_M = 130.0`, `DECOR_REACH_M = 190.0`.
- `BIOMES = ["SUNLIT_WILDS", "BASALT_CANYONS", "CRYSTAL_HIGHLANDS", "ASH_RIFT"]` (rings from `game_config.json → world.biome_rings`: 45–250, 250–440, 440–610, 610–750 m; `poi_count_per_biome = 4` → **16 POIs**, terrain resolution 257 over 1600 m).
- `generate(world_seed, active_mutators)`: clear → `_load_rings()` → noise rng seeded by `world_seed` → `_place_pois` → `_build_heights` → `_flatten_pois` → `_build_terrain` (ShaderMaterial `terrain.gdshader`, `ConcavePolygonShape3D` on layer 1) → `_build_water` → for each POI `PoiBuilder.build(_content, poi, kind, biome-1, rng)` → `_build_scatter` → `_build_hazards`.
- Sea: `PlaneMesh` **6000 × 6000** at `y = WATER_Y (-2.0)`, `ShaderMaterial` `res://assets/shaders/water.gdshader` (`ripple` normal noise); a `WorldZone` box `"water"` 1920×14×1920 centred at `y = WATER_Y - 7.0`; a `StaticBody3D` floor 6000×2×6000 at y = -18 on layer 1. `is_in_water(pos)` is `world_pos.y < WATER_Y`.
- `get_biome_at(pos)`, `get_terrain_height_at(pos)`, `get_poi_positions()`, `get_poi_biome(i)`, `get_poi_kind(i)`, `get_pois_in(biome)`, `get_spawn_points(biome, count)` (dry, `y > WATER_Y + 0.5`), `set_weather_look(wetness, gust, rift_heat)`.
- `_place_pois`: 4 per ring; `i == 0` is always `PoiBuilder.KINDS[0]` (`siphon_shrine`), the rest cycle `KINDS[1..4]` using `(b + i) % 4`; POI heights ≥ 2.0 and flattened within 26 m (full blend 15→26 m).
- `_build_scatter(rng)` per biome reads `AssetResolver.get_paths_for_role("world_props." + BIOMES[b])`, `_pack_mesh(path)` instantiates the scene once and grabs the first `MeshInstance3D.mesh`; classification is **by file-name substring**: `Tree` or `Pine` → trees; `Rock_` → rocks; anything else except `Pebble` / `RockPath` → decor. Trees/rocks become `DestructibleScatter` MultiMesh chunks (breakable, network-synced via `prop_destroyed`); decor becomes `MultiMeshInstance3D` with `visibility_range_end = DECOR_REACH_M (190)`. There is also a procedural 6-sided basalt pillar chunk per biome (14 per biome, `domino = true`).
- `_build_hazards(rng)`: one beacon per biome: `Identity.model("res://assets/models/custom/skyline_beacon_monolith_lod0.glb", Vector3(3,13,3), BEACON[b])`, scale 2.6, plus a 420 m glow column; `7` `steam` zones in ring 1 (`r 7, h 70`), `7` `ley_stream` zones in ring 2 (`r 9, h 46`), `10` `magma_vent` zones in rings 1/3 (`r 6, h 6`); `10` clusters × 4 `VolatileCrystal`s in ring 2 (each uses `custom/crystal_cluster_lod0.glb`, chain-explodes via `NetProtocol.replicate_prop_destroy`).

**`poi_builder.gd` (`class_name PoiBuilder`)** — `KINDS = ["siphon_shrine", "ruin_arches", "titan_ribcage", "sunken_citadel", "basalt_bridge"]`, `VILLAGE = "res://assets/packs/village/"`, `STONE[4]` per ring. `build(parent, at, kind, ring, rng)` creates `Poi_<kind>_<n>` with `rotation.y = rng * TAU` and meta `poi_kind`; all colliders are `StaticBody3D` on layer 1. Pack pieces via `Identity.model`. `siphon_shrine` uses `custom/siphon_spire_lod0.glb` + 8-column broken colonnade + cyan OmniLight; `ruin_arches` 8 wall arches; `titan_ribcage` bone drums; `sunken_citadel` 3-storey ruin; `basalt_bridge` solid deck + piers + ramps. Each POI is ~26–30 m across.

**`world_zone.gd` (`class_name WorldZone extends Area3D`)** — `setup_box(kind, size)` / `setup_column(kind, radius, height, color)`; `_ready`: `collision_layer = 64`, `collision_mask = 4 | 8 | 32`, group `"pickups"`, meta `zone_kind`. Kinds in use: `"water"` (box, no physics process), `"steam"` (updraft `world.hazards.thermal_updraft_lift_mps = 28`), `"ley_stream"` (read by hero controllers as a speed bonus `1.65`), `"magma_vent"` (`VENT_PERIOD_S = 8.0`, warning 1.3 s, launch impulse 36, ground slams can trigger early), `"low_gravity"` (radius 14, height 40, spawned by `run_director._rpc_low_gravity()` at every POI during `LOW_GRAVITY_SHATTER` weather).

**`environment_controller.gd` (`class_name EnvironmentController`)** — mood keys `MOODS`: `golden`, `fractured`, `storm`, `cataclysm`, `blood`, `lowg`, `arcane`, `ash`; `TIER_MOODS = ["golden", "fractured", "storm", "cataclysm"]`; `WEATHER_MOODS = ["", "blood", "lowg", "arcane", "ash"]`; `get_mood()`, `snap_to(mood)` (render tool), lerp `RATE = 0.7`; sky is `ShaderMaterial` `res://assets/shaders/rift_sky.gdshader` (uniforms `zenith, horizon, ground, cloud_lit, cloud_dark, cloud_cover, rift, stars` + `noise_tex`, `PROCESS_MODE_REALTIME`), AgX tonemap, SSAO/SSIL/glow/volumetric fog, Sun + Fill lights, camera-following motes (`Fx.burst` 220 specks). `apply_quality()` via `Quality`.

**Where f1 / f2 / f3 / village assets hook in (proposals, all require code):**
- `f1-world-a village_dwarf` is a complete 48×44 m layout scene (`village_dwarf.tscn`, 22 instances, references `res://assets/models/pairs/gate/house_01/house_01_{intact,damaged,destroyed}.tscn` and f1's own assets; **requires gate merged first**). Best hook: replace one POI's `PoiBuilder.build` with the village scene with the gate houses lifted into `StructureController`s; the layout JSON has `swap_in_plots` A/B/C for a2/b1/b2/c1/c2 buildings.
- `f1 props` (`dwarf_shrine` single state `ruined_stone`, `prop_lantern_post`, `prop_banner_post`, `prop_well`, `prop_barricade`) and `f1 outposts` (`broken`/`rebuilt` two-state swap) are 45 m-LOD instances; outposts map to `StructureController`-style two-state swap or a simpler visibility swap.
- `f2-world-b` single-state objects: lairs (`lair_easy/hard/deadly`, metadata `boss_slot` Hive-Lord etc., `gate_direction +Z`) → boss arena POIs; region landmarks `lm_*`; `waypoint_light_pillar`; `bridge_stone_arch` / `bridge_timber_rope` (walkable, colliders present); `well`; Wave-2 `rock_arch`, `giant_roots`, `crystal_field`, `campsite`, `beast_nest`, `bone_pile`, `dwarf_workbench`. Icons (`icons/*.svg`, 6) and boss portraits (`boss_portraits/*.png|svg`, 3) feed HUD/map/lobby — manifest JSONs carry ids and `placeholder: true` (validator-enforced) on portraits.
- `f3-sky` (9 objects, collider-free, shadowless): `SKY_OBJECTS.md` is the placement spec — `rift_moon`, `moon_eclipse`, `sky_rift_tear`, `sky_aurora_arc`, `sky_constellation_shards` as sky-anchored backdrop (camera-following XZ or far markers, +Z toward play area); `sky_cloud_*` world-placed or camera-following; `sky_floating_isle` fixed world prop. Moods line up 1:1 with `EnvironmentController.MOODS`; glow is a second emissive material (`sky_glow`) picked up by environment bloom. Hook point: `EnvironmentController` (mood → optional moon/eclipse/cloud set) or `WorldGenerator._build_hazards`.
- `f3-water` (10 water props, pivot at waterline `y = 0`, geometry extends below): place at `y = WATER_Y (-2.0)` near the coast / POIs (`drowned_statue_head` metadata mentions `sunken_citadel` POI and `WATER_Y = -2.0`), or use as shoreline dressing in `WorldGenerator` (biome ring edge, where `_raw_height` drops below `WATER_Y`).
- `e1-dwarves` (6 looks, 65-joint UAL, 12 embedded clips) and `d-creatures` (12 stages, own 38–51-joint skeletons + 9 embedded clips) hook into NPC/critter spawns at village/camp sites; they carry their own `AnimationPlayer` clips in the GLB (no `CreatureAnims` bake needed) and each ships an `*_validation.json`.

### 1.8 Buildings & gameplay — `scripts/building/*`, `GameEvents`, `PhysicsImpactBus`, `Fx`, `VfxManager`

- **`build_manager.gd` (`BuildManager`)**: 2 m grid (`building.grid_size_m`), `BUILD_RADIUS_M = 60`, `REACH_M = 14`, `FOOTPRINT (1.6,1.5,1.6)`; `place_module(type, grid_pos, yaw_steps)` host-only → `_rpc_spawn.rpc(id, type, grid_pos, yaw)` (`@rpc("authority","call_local","reliable")`) → creates `BuildModule.new()`, `setup(id, type)`, adds child, emits `GameEvents.build_module_placed`. `remove_module(id)` host-only → `_rpc_remove.rpc(id)` → erase, emit `GameEvents.build_module_destroyed(id, pos)`, `Fx.pulse(...)`, `queue_free()`. Late joiners replay via `_on_peer_connected` → `_rpc_spawn.rpc_id`. Build mode (B) ghost + `can_place` shape query mask `2 | 4 | 8`; queries `get_arc_turrets()`, `get_pylon_lock_speed_mult()`, `paint_lock_marker()`.
- **`build_module.gd` (`BuildModule extends StaticBody3D`)**: `NAMES` (8 types, index = network type id), `PROPS = "res://assets/models/custom/"`; `collision_layer = 2`, group `damageable` + `built_module`, meta `player_built = true`; visuals are primitive slabs (`Fx.hull`) plus `Identity.model(PROPS + ...)` props (`kinetic_jump_pad_lod0.glb`, `arc_turret_lod0.glb`, `aether_capacitor_lod0.glb`, `repulsor_bumper_lod0.glb`, `targeting_pylon_top_lod0.glb`); `_hp/_max_hp` from `game_config.json → building.modules.<NAME>`.
  - **Destruction path today**: `apply_damage(payload)` subtracts `amount`; when `_hp <= 0` calls `build_manager.remove_module(module_id)` (host). No damaged/intermediate visual state; the module is deleted instantly and `VfxManager` plays `_explode(at, 2.5)` on `build_module_destroyed` (plus `AudioMixer` treats destruction only through `VfxManager._explode` → `play_at("slam" if radius < 8 else "sonic_boom", at)`). `repair(amount)` raises HP (used by `AETHER_CAPACITOR._repair_pulse`). Modules `ARC_AUTO_TURRET` and `AETHER_CAPACITOR` tick every 0.4 s (`_auto_fire` uses `PhysicsImpactBus.impact`; `_repair_pulse` heals heroes + modules in radius).
  - **Pair buildings have no runtime states yet**: none of the 4-state pair assets (`under_construction`/`intact`/`damaged`/`destroyed`) are referenced by any script, scene, catalog role or warmup entry. They are pure assets + metadata + scenes.
- **`compound_core.gd` (`CompoundCore extends StaticBody3D`)**: respawn beacon, `building.compound_core_max_hp = 1500`; `apply_damage` → `_rpc_hp.rpc(max(0, hp - amount))` (`@rpc("authority","call_local","reliable")`, i.e. host-only), emits `compound_core_hp_changed`; at 0 HP sets `_destroyed`, darkens the lamp, host calls `NetProtocol.trigger_desperate_last_stand.rpc()`. Meta `compound_damaged` on damage. Uses `custom/aether_capacitor_lod0.glb`.
- **`GameEvents` signals relevant to structures/props** (exact signatures):
  - `build_module_placed(module_id: int, module_type: int, world_pos: Vector3, yaw_deg: float)`
  - `build_module_destroyed(module_id: int, world_pos: Vector3)`
  - `prop_destroyed(chunk_id: int, instance_idx: int, world_pos: Vector3, impulse: Vector3)`
  - `compound_core_hp_changed(current_hp: float, max_hp: float)`
  - `sky_drop_pod_called(peer_id: int, target_pos: Vector3, target_tier: int)`
  - `emergency_protocol_triggered(protocol: int, origin: Vector3)`
  - `stability_changed(current_pct: float, tier: int)`, `weather_anomaly_changed(weather: int, duration_s: float)`, `game_phase_changed(new_phase: int)`.
- **`PhysicsImpactBus`** (autoload): `apply_impact(target: Node, payload: GameTypes.DamagePayload) -> bool` (checks `target.has_method("apply_damage")`; routes through `NetProtocol.request_apply_damage` — server calls it directly, clients `rpc_id(1, ...)`; `NetManager._on_damage_received` resolves `target_path` via `get_node_or_null` and calls `target.apply_damage(payload)`; friendly-fire scaling applies only if `target.is_in_group("heroes")` or `target.has_meta("player_built")`), `apply_damage` alias, `apply_impact_dict`, `impact(...)` convenience, `request_ragdoll`, `request_gore`, `report_friendly_launch`, `make_payload(...)`, `get_impulse_multiplier()` (×2 under `PINBALL_CHAOS`). A future `StructureController` should expose `apply_damage(payload: Dictionary)` + `get_hp()` and optionally `set_meta("player_built", true)` to participate in friendly-fire rules; add group `damageable`. **Damage/knockback only through `PhysicsImpactBus` or `Fx.blast`** (rule 7).
- **`Fx` (`scripts/core/fx.gd`)**: `smooth(body, still = [])`, `matte(color, roughness = 0.75)`, `hull(color, cell)` / `stone(color, moss, cell)` (procedural `structure.gdshader` materials), `glow(color, energy, alpha)`, primitive builders `box/ball/tube/ring/mesh/collider/box_collider/sphere_collider`, `pulse(parent, at, radius, color, seconds, solid)`, `beam(parent, from, to, width, color, seconds)`, `stretch`, `trail(color, width, lifetime)` (native `Trail3D`), `burst(color, amount, speed, seconds, size)` (new `GPUParticles3D` each call), `sign_font()`, `sign3d(...)`, `center(n)`, `near(tree, group, at, radius)`, `nearest(...)`, `blast(tree, groups, at, radius, damage, impulse, source, tag, friendly = false, gore = false) -> int`, `spike(tree, tag)`, `ticker(message)`.
- **`VfxManager` (`scripts/vfx/vfx_manager.gd`, node `Systems/VfxManager`)**: `MAX_LIVE = 48`; static `sound`, `explosion(at, radius)`, `dust(at, radius)`, `spark(at, normal, color, amount)`, `lightning(from, to)`, `shake_at(at, strength, reach)`; internal `_pack(tag, at, size, seconds)` loads `vfx.<tag>` through `AssetResolver.load_scene`, `_flash`, `_puffs` (ring dust `GPUParticles3D`), `_explode(at, radius)` = `_pack("explosion_ground")` + flash + `Fx.pulse` + dust puffs + sparks + `AudioMixer.play_at("slam"/"sonic_boom")`; event listeners include `build_module_placed` → `_dust_at(at, 1.4)`, `build_module_destroyed` → `_explode(at, 2.5)`, `prop_destroyed` → `_dust_at(at, 2.2)`. `_drop()` enforces `MAX_LIVE` and frees via `queue_free` after a timer.
- **Sky drop pod** (`scripts/building/sky_drop_pod.gd`): `custom/sky_drop_pod_lod0.glb` falls 45 m in 1.2 s, `Fx.blast` radius 10, 350 dmg, 90 s lifetime, refits origin tier. `emergency_protocols.gd` listens for protocols (`SHOCK_FENCE_PULSE`, `ORBITAL_REPULSOR_BARRAGE`).

### 1.9 Tools

| Tool | Path | Use / expected output |
| :--- | :--- | :--- |
| Viewer | `aether/tools/viewer.tscn` + `viewer.gd` | Real-window PNG capture (NOT headless). After `--`: `--model <res://…\|abs>` (required), `--clip <name\|index>`, `--time <sec>`, `--camera front\|side\|iso\|quad` (default iso; quad = front, side/iso, back), `--yaw <deg>`, `--hide <Node[,Node…]>`, `--vcol` (white vcol override + `COLOR_0` audit), `--out <abs.png>` (must be absolute). Without `--vcol` native materials are kept (required for `d-creatures`, `wolf_mutated`, some `f2-world-b` glow assets, `f3-sky` glow assets). Stdout: `VIEWER model=…`, `VIEWER materials=…`, `VIEWER color0_check=…`, `VIEWER screenshot=…`; failures `VIEWER ERROR: …` non-zero. |
| Parse check | `aether/tools/parse_check.tscn` | Scene-mode compile sweep of every `.gd` under `res://`; prints `PARSE CHECK total=N failed=M`, exit 0 only when failed=0. Expected on main: `total=102 failed=0` (Pass 1B handoff). |
| Smoke test | `aether/tools/smoke_test.tscn` | Plays the real game headless; **23 verdicts**, ~74–75 s; prints `SMOKE nn PASS/FAIL …` and `SMOKE TEST passed=23 failed=0 seconds=…`; restores the user profile. |
| Hitch | `aether/tools/hitch.tscn` | `godot --path aether --resolution 1600x900 res://tools/hitch.tscn -- --quality 0`; prints `HITCH loading N ms` and `HITCH <label> worst frame X ms` for walking, raiders per biome, explosion, mass death, three bosses, archon phases. Budget ≤ ~80 ms per event (AGENTS rule 12). |
| Perf / shot | `aether/tools/perf.tscn`, `shot.tscn` | Extra dev capture tools. |
| Launchers | root `package.json` / `run.mjs` | `npm run dev` (`--test-world`, F1–F12 test world), `npm run game`, `npm run quick` (`--quick-test`), `npm run check` = headless `parse_check.tscn` then `smoke_test.tscn`. Locates Godot via `$GODOT`, `~/tools/godot-4.8/...`, then PATH; auto-runs `--headless --import` if `.godot/imported` is missing. |
| Style normalizer | `aether/tools/style_normalizer.gd` | `@tool EditorScenePostImport` for curated third-party pack scenes only (never custom vcol GLBs). |
| GLB verifier | `assets/tools/asset-pipeline/verify-glb.mjs` | `--profile vcol <file\|dir…>` or `--profile pack`; enforces no meshopt/quantization, self-contained, texture-free vcol, float POSITION/NORMAL/TANGENT, COLOR_0, white base factor; prints `<n>/<n> file(s) passed the asset contract`. Read-only. |
| PNG verifier | `assets/tools/asset-pipeline/verify-png.mjs` | Structural PNG check (`VALID` / exit 0). |
| Catalog check | `assets/tools/asset-pipeline/check-catalog.mjs` | See §1.3. `CATALOG OK 170 roles (274 paths)`. |
| Sync to Godot | `assets/tools/asset-pipeline/sync-to-godot.mjs` | **AGENTS rule 15: always pass `--file <glb>` (repeatable) or `--id <id>` together with `--out-dir <dir>`.** With no args it treats every `models/**/*_lod*.glb` as the target and copies into `../aether/assets/models/`, flattening directories. Pair builders do not use it (their emit libs write both mirrors). |
| Import lock | `assets/tools/asset-pipeline/godot-import.mjs` | Runs `godot --headless --path aether --import` under a machine-wide lock; `--parse` also runs parse check. |
| Build / verify helpers | `build_custom_props.mjs`, `build_iron_man.mjs`, `build_jarvis.mjs`, `build_petrel.mjs`, `build_storm_breaker.mjs`, `build_web_slinger.mjs`, `build_colossus.mjs`, `build_raider_gear.mjs`, `extract-rig.mjs`, `lod.mjs`, `sync-packs.mjs`, `sync-vfx.mjs`, `smoke-test.mjs`, `verify-kit-extras.mjs`, `asset-ledger.mjs` | Pass 1A/1B generators and utilities. |
| World `.godot` | — | `aether/.godot/` is pre-imported and must never be deleted. Main checkout: the user's Godot **editor is open** on `aether/`; automate with `--headless` only, never launch the GUI editor, on file-lock errors wait 5 s, retry once, else ask the user to close the editor. Worktree workers had the stricter rule "never run Godot in the main checkout" — the wiring agent runs commands in the merged main tree per AGENTS quick commands. |

---

## 2. Base Pass 1A/1B asset inventory (already on main)

### 2.1 Characters & equipment (`aether/assets/models/`)

| Asset | Files | Notes |
| :--- | :--- | :--- |
| Iron Man (legacy Pass-1A kit) | `iron_man_lod0/1/2.glb` | 23,202 / 11,644 / 8,258 tris; 65-joint UAL, 3 mark meshes, 9 sockets, 14 clips; unused by `Roster` (handoff: "retire") |
| JARVIS companion → in-game "Halyard" | `jarvis_companion_lod0/1/2.glb` | 15,216 / 9,534 / 6,090 tris; 20 joints, 8 sockets, 6 clips |
| Petrel (Hero 1, live) | `petrel_lod0/1/2.glb` | `data/heroes/petrel_kit.tres`, `scenes/player/petrel_hero.tscn` |
| Tempest (`STORM_BREAKER`, Hero 2) | `storm_breaker_lod0/1/2.glb` | `storm_breaker_kit.tres`, `scenes/player/storm_breaker_hero.tscn` |
| Skein (`WEB_SLINGER`, Hero 3) | `web_slinger_lod0/1/2.glb` + `web_slinger/{chest_emblem,loom_leg,wrist_spinneret}_lod0.glb` | `web_slinger_kit.tres`, `scenes/player/web_slinger_hero.tscn` |
| Colossus | `colossus_lod0/1.glb` | `data/bosses/ashen_colossus_kit.tres` (defaults), `scenes/boss/ashen_colossus.tscn` |
| Halyard / Titan bosses packs | `packs/bosses/{hive_lord,rift_archon}.glb` (+ textures) | Quaternius-license, **git-ignored**; recreated per `.gitignore` notes |
| Raider pack gear | `raider_gear/{elf_female,elf_male,orc_female,orc_male}_gear_lod0.glb` (4) | used by `Warmup._place` |
| Shared attachments | `shared_attachments/` (10): `archon_mantle`, `archon_robe`, `archon_sleeve`, `glowing_armor_plate`, `prism_obelisk_shield`, `rift_crystal_cluster`, `storm_axe`, `storm_crown`, `storm_hammer`, `storm_mantle_halo` (`_lod0.glb`) | 5 boss parts preloaded in `Warmup` |

### 2.2 `aether/assets/models/custom/` — 16 Pass-1A gap props (20 GLBs)

`aether_capacitor`, `aether_meteor`, `arc_turret`, `colossus_armor_plate`, `crystal_cluster`, `harpy_wing`, `kinetic_jump_pad`, `mirror_shield_disc`, `power_core`, `repulsor_bumper`, `siphon_spire`, `skyline_beacon_monolith`, `sky_drop_pod`, `super_charge_core`, `targeting_pylon_top`, `unstable_relic` — each `_lod0.glb`, catalog keys `custom.<name>`. `sky_drop_pod` and `skyline_beacon_monolith` also have `_lod1.glb` and `_lod2.glb`. Built by `assets/tools/asset-pipeline/build_custom_props.mjs`, layer-1 at `assets/models/custom/<id>/`, front = `-Z` (viewer `--yaw 180`). Uses: build modules (turret, jump pad, capacitor, bumper, pylon top), POI siphon spire, volatile crystals, beacon monoliths, sky drop pod, boss plates/cores.

### 2.3 Packs (`aether/assets/packs/`)

| Dir | Count (files, incl. imports) | Contents |
| :--- | :--- | :--- |
| `mobs/` | 88 entries (6 GLB species + textures) | `imp`, `elf_female`, `elf_male`, `orc_male`, `orc_female`, `puglin`; **GLBs/PNGs git-ignored** (Quaternius licence) |
| `hero_base/` | 17 entries | `Superhero_Male_FullBody.gltf` + textures (`animations.hero_base`) |
| `anims/` | 4 entries (2 GLB) | `ual1_standard.glb`, `ual2_standard.glb` — UAL 65-joint rig, 43 clips each (`animations.humanoid_base/ual1/ual2`) |
| `nature/` | 159 entries | trees, bushes, ferns, flowers, grass, rocks, pebbles, mushrooms (glTF + textures); source of `world_props.<biome>` |
| `props/` | 170 entries | `Anvil`, `Barrel`, `Bench`, `Cauldron`, `Candle*`, `Banner_*`, `Cage_Small`, … (glTF + textures) |
| `village/` | 204 entries | MegaKit walls/floors/roofs/stairs/doors/props (glTF + textures); source of `poi.<biome>`, `building.*`, `compound`, `PoiBuilder` |
| `bosses/` | 28 entries | `hive_lord.glb`, `rift_archon.glb` + textures; **git-ignored** |
| `audio/` | 111 entries = 55 WAV + 55 `.import` + `README_source.txt` | 400 Sounds Pack selection; **git-ignored**; mapped by 49 catalog `audio.*` roles |
| Licences | `LICENSE_binbun_cc0.txt`, `LICENSE_quaternius_cc0.txt`, `LICENSE_quaternius_qal.txt`, `LICENSE_ual_cc0.txt` | |

Other asset trees in `aether/assets/`:
- `BinbunVFX/` (beam, loot, magic_projectiles, portal, shared), `BinbunVFX_Vol2/` (BattleFX, DarkMagicFX, ElectricFX, ElementalMagicFX, ExplosionFX, FlameFX, StatusFX, StylizedHitFX, shared) — BinbunVFX_Vol2 tracked CC0; `BinbunVFX/` git-ignored (recreate with `sync-vfx.mjs --apply`).
- `Particle_FX/` (Materials, Prefabs/FX, Textures) — git-ignored; `fire_rain/` at project root — git-ignored. `vfx.*` has 50 roles, `vfx_extra.*` 14.
- `shaders/`: `biome_rim`, `boss_halo`, `grass`, `hero_armor`, `rift_sky`, `structure`, `surface_detail` (`.gdshaderinc`), `terrain`, `titan_stone`, `water` + `.uid` files.
- `rigs/humanoid_bonemap.tres`.
- Layer-1 side in `assets/models/`: `colossus`, `custom`, `demo_mannequin`, `iron_man`, `jarvis_companion`, `petrel`, `raider_gear`, `shared_attachments`, `storm_breaker`, `web_slinger`, `_reports`, `README.md` (plus `assets/models/gate/` only in branches).
- `iron_aether_swarm_pack/reference/`: `ASSET_AUDIT.md`, `AUDIO_ALLOCATION.md`, `MCP_SETUP.md`, `VFX_ALLOCATION.md`, `asset_catalog/` (`ASSET_ALLOCATION.md`, `INVENTORY.json/md`, `ANIMATIONS.md`, `MODELS_*.md`, `LICENSES.md`, `TEXTURES.md`, `catalog_recommended.json`, `gltf_details.json`, `README.md`), `asset_previews/`.

`game_config.json` sections (read via `GameConfig.num/section/list/value`): `schema_version`, `engine`, `renderer`, `match`, `world`, `hero_iron_man` (also reused by every hero for base movement/reactor tuning), `jarvis_companion`, `building`, `stability_and_director`, `boss_colossus`, `physics_and_gore`, `mutators`, `cosmetics`, `lobby`, `colossus_early_rise`, `tactical_overlord`, `quick_test_pacing`, `style_normalizer`, `hero_tempest`, `hero_skein`, `boss_hive_lord`, `boss_rift_archon`.

---

## 3. Asset Bible → new asset families

### 3.1 Branch / worktree → family map

| Worktree | Branch | HEAD | Family | Assets (count) | Status at snapshot |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `gate` | `gate/house-wolf` | `6021b39` | gate + d-creatures | `house_01` (4 states), `wolf_mutated`; d-creatures: `bull/stag/fox/husky_mutated_s1..s3` (12) | **Dirty — fix pass writing at snapshot** (10 modified tracked: `build_house_01.mjs`, both `house_01.json`, destroyed `_lod0/_lod1/_lod1_raw` GLBs, `house_01_validation.json`, `validation_report.json`; + untracked `tmp_plane_lod0.glb` in the Godot folder). Committed HEAD is clean at 190/190 / 12/12 |
| `a1-homes` | `pass1/a1-homes` | `809ada7` | buildings (homes) | 9 × 4 states: `house_cottage_small`, `house_longhouse`, `house_townhouse`, `house_farmhouse_l`, `house_gabled_town`, `house_timber_hall`, `stable`, `bathhouse`, `library` | clean |
| `a2-civic` | `pass2/a2-civic` | `c2e7a96` | buildings (civic) | 4 × 4 states: `elder_hall`, `tavern`, `healer_hut`, `storehouse` (`refinery` not here — built in b1) | clean |
| `b1-work-a` | `pass1/b1-work-a` | `8258b10` | buildings (work) | 3 × 4 states: `forge`, `aether_mine`, `refinery` | clean |
| `b2-work-b` | `pass2/b2-work-b` | `2add959` | buildings/props (work) | `workshop`, `market_stalls`, `granary`, `windmill`, `sawmill` × 4 states; `mine_cart` single `intact` + alias `mine_cart.tscn` | clean |
| `c1-faith-a` | `pass1/c1-faith-a` | `4932151` | buildings (faith) | `church`, `chapel`, `bell_tower`, `crypt` × 4 states; `ruined_castle` single `ruined`; `graveyard` single state | clean |
| `c2-defence` | `pass2/c2-defence` | `16c0b95` | buildings (defence) | `watchtower`, `wall_straight`, `wall_corner`, `gate_house`, `gate_leaf`, `barricade_stakes`, `barricade_cheval`, `barricade_cart` × 4 states | clean |
| `f1-world-a` | `pass2/f1-world-a` | `e9a1140` | world | `dwarf_shrine` (`ruined_stone`), `prop_lantern_post`, `prop_banner_post`, `prop_well`, `prop_barricade`; `outpost_watchpost`, `outpost_supply_depot`, `outpost_signal_post` (`broken` / `rebuilt`); `ruined_church` (`ruined`); **`village_dwarf` layout** (22 instances, 146,114 tris incl. LODs) | clean |
| `f2-world-b` | `pass2/f2-world-b` | `51610f7` | world | `lair_easy`, `lair_hard`, `lair_deadly`; `lm_sunlit_wilds`, `lm_basalt_canyons`, `lm_crystal_highlands`, `lm_ash_rift`; `waypoint_light_pillar`; `bridge_stone_arch`, `bridge_timber_rope`; `well`; Wave 2: `rock_arch`, `giant_roots`, `crystal_field`, `campsite`, `beast_nest`, `bone_pile`, `dwarf_workbench`; 2D: `icons/` (6 SVG), `boss_portraits/` (3 SVG+PNG) | clean |
| `f3-sky` | `pass2/f3-sky` | `b33af83` | sky | 9: `rift_moon`, `moon_eclipse`, `sky_rift_tear`, `sky_cloud_bank`, `sky_cloud_storm`, `sky_cloud_lenticular`, `sky_floating_isle`, `sky_aurora_arc`, `sky_constellation_shards` | clean; forked from f2 at `0229d79` |
| `f3-water` | `pass2/f3-water` | `3f4bd8c` | water | 10: `shipwreck_boat`, `sunken_arch_ruin`, `sea_stack_cluster`, `dock_ruin`, `lily_reed_cluster`, `drowned_statue_head`, `driftwood_debris`, `tide_lantern_buoy`, `sunken_obelisk`, `coral_crystal_garden` | **Committed + pushed (11 commits since `0229d79`), clean**; docs `decision.md`, `log.md`, `WATER_OBJECTS.md`; 524/524, 20/20, 31 renders inspected per log; still unaudited in `06_QA_AUDIT_REGISTER.md`; **not merged to main** |
| `e1-dwarves` | `pass1/e1-dwarves` | `a7b93d7` | characters | 6: `dwarf_miner`, `dwarf_smith`, `dwarf_elder`, `dwarf_guard`, `dwarf_farmer`, `dwarf_matron` | **Dirty — fix pass rebuilding at snapshot** (76 modified tracked: `build_dwarves.mjs`, probe scripts, GLBs, metadata, validation JSONs, renders); committed HEAD 522/522 / 18/18 |
| `transition-audio` | `pass2/transition-audio` | `9ddb733` | audio | 11 WAVs + generator + manifest + README + 11 previews | clean; **not imported, not wired** |
| `asset-bible` | `pass2/asset-bible` | `b152340` | docs | this directory (uncommitted by design) | — |
| `asset-viewer` | `pass2/asset-viewer` | `b152340` | tooling | separate viewer/tooling worktree created alongside this snapshot; clean, no asset pair | — |

### 3.2 Directory convention (three mirrors)

For a pair `<pair>` and asset `<id>` (all verified on the branches):
1. **Tools/notes/renders**: `assets/tools/asset-pipeline/pairs/<pair>/` — `build_*.mjs`, `lib_*.mjs`, `validate_*.mjs`, `validation_report.json`, `decision.md`, `log.md`, `HANDOFF.md` (some), `PICKUP.md` (a1), `QWEN_NOTES.md`, `COLLAPSE_STORY.md` (c1), `renders/`. Gate pair tools live at `assets/tools/asset-pipeline/gate/` (not under `pairs/`), while d-creatures lives at `assets/tools/asset-pipeline/pairs/d-creatures/`. Worktree roots also carry the workers' `PICKUP.md` and untracked `deepseek.md`/`qwen.md` (never commit).
2. **Layer-1 intermediates**: `assets/models/pairs/<pair>/<id>/` (gate is `assets/models/gate/house_01/`) — `<id>_<state>_lod0.glb`, `<id>_<state>_lod1.glb`, `<id>_<state>_lod1_raw.glb` (pre-gltfpack where applicable), `<id>_<state>.tscn`, `<id>.json`; for characters also `raw.glb`, `dwarf_rig.glb`, `opt.glb` (e1) / `build_manifest.json` (d-creatures).
3. **Godot deliverables**: `aether/assets/models/pairs/<pair>/<id>/` — e.g. for `house_cottage_small`:
   - `house_cottage_small_under_construction.{tscn,_lod0.glb,_lod1.glb}` + `.glb.import` sidecars, same for `_intact`, `_damaged`, `_destroyed`;
   - `house_cottage_small.json` (metadata), `house_cottage_small_validation.json`;
   - single-state assets use `<id>.tscn` + `<id>_lod0.glb` + `<id>_lod1.glb` (f2, f3-sky, f3-water, f1 props); `mine_cart` also ships an alias `mine_cart.tscn`;
   - f1 `village_dwarf/`: `village_dwarf.tscn`, `village_dwarf.json`, baked proof GLBs `village_dwarf_lod0.glb`/`_lod1.glb`, and `VILLAGE_LAYOUTS.md` one level up (`aether/assets/models/pairs/f1-world-a/VILLAGE_LAYOUTS.md`);
   - d-creatures: `<id>.tscn`, `_lod0.glb`, `_lod1.glb`, `_limbs.glb`, `_dismembered.glb`, `<id>.json`, `<id>_validation.json`;
   - e1-dwarves: `dwarf_<look>.tscn`, `_lod0/1/2.glb`, `<id>.json`, `<id>_validation.json` (LOD1 22 m, LOD2 45 m);
   - f2 `icons/` (6 SVG + `icons.json`), `boss_portraits/` (3 SVG + 3 PNG + `boss_portraits.json`).

**Scene structure** (all pairs, read from real `.tscn`s): root `Node3D` named `<Asset>[_<State>]`; children `LOD0` (instance of `_lod0.glb`), `LOD1` (instance of `_lod1.glb`, `visibility_range_begin = <45–90 m>`, sometimes `visibility_range_end` on e1 LOD1=45), `StaticBody3D` with `Collider0..N` `CollisionShape3D` (BoxShape3D). f3-sky adds `cast_shadow = 0` on both LODs and has **no** StaticBody3D. `f3-water` scenes have StaticBody3D colliders. **Quirk found:** LOD0 has no `visibility_range_end`, so engine-side LOD swapping requires setting `LOD0.visibility_range_end = LOD1.visibility_range_begin` (or accept both LODs rendering past the threshold); the transition pass skeleton does this at instantiate time.

### 3.3 Metadata JSON schema (two conventions)

**A. Multi-state structures** (`a1-homes`, `a2-civic`, `b1-work-a`, `b2-work-b` 4-state assets, `c1-faith-a`, `c2-defence`, `gate/house_01`, `f1-world-a` shrine/outposts, `c1` crypt) — example: `house_cottage_small.json`:

| Field | Type | Meaning |
| :--- | :--- | :--- |
| `asset_id`, `name`, `kind` | string | e.g. `house_cottage_small`, "Croft cottage", `building` (also `outpost`, `prop`, `landmark`) |
| `style` / `description` / `source_pack` | string | optional |
| `units` | string | `"metres, +Y up, +Z = door side"` (or entrance/approach side) |
| `pivot` | string | e.g. "ground centre of the main block wall rectangle" |
| `door_direction` | string\|null | `"+Z"` |
| `region_tag` | string | e.g. `temperate_village`, `DWARF_VILLAGE`, `FRONTIER_OUTPOST`, `SUNLIT_WILDS` |
| `material` | string | "one shared white PBR vertex-colour material (roughness 0.8, metallic 0)" |
| `door_clearance` | dict | `{x_min, x_max, z, height, note}` walkable opening rect on the +Z face |
| `extra_doors` | array | usually `[]` |
| `blocks` | array | wall block layout `{halfW, halfD, offset, storeys, roof, gable}` (a1/a2) |
| `footprint` | dict | `width`, `depth` (bounds incl. overhang/clutter), optional `wall_w`, `wall_d`, `note` |
| `lod` | dict | `far_lod`, `begin_distance_m` (45–55) |
| `states` | **dict** `<state>` → | `scene` (`res://…_<state>.tscn`), `glb_lod0`, `glb_lod1`, `lod1_begin_distance_m`, `triangles_lod0`, `triangles_lod1`, `bounds_min[3]`, `bounds_max[3]`, `size[3]`, `height`, **`colliders`**: array of `{type:"box", center:[x,y,z], size:[x,y,z]}` (some add `label`) |
| `notes` / `budget_tris_lod0` | optional | per-state totals, caveats |

State naming: `under_construction`, `intact`, `damaged`, `destroyed` (f1 outposts: `broken`, `rebuilt`; f1 `dwarf_shrine`: only `ruined_stone`; c1 `ruined_castle`: only `ruined`; `graveyard`, `prop_*`: single state). The gate `house_01.json` predates LOD1 emission: `triangles_lod1` is `null` in the WIP file (was 3313/6460/8092/2999 at HEAD). `dwarf_shrine`/outpost metadata has `states.<state>.suffix` plus `swap` info.

**B. Single-state world / sky / water objects** (`f2-world-b`, `f3-sky`, `f3-water`) — example `rock_arch.json`:
- common: `asset_id`, `name`, `kind` (`world_object`, `boss_lair`, `landmark`, `bridge`, `prop`, `sky_object`, `water_prop`), `units`, `pivot`, `scene`, `glb_lod0`, `glb_lod1`, `lod1_begin_distance_m`, `lod0_triangles`, `lod1_triangles`, `triangle_budget_lod0`, `bounds_min`, `bounds_max`, `size`, `region_tag`, `silhouette_note`, `footprint` (dict incl. `note`), `colliders` (array of box dicts, often `label`ed), optional `placement_note`, `difficulty_tag`, `boss_slot`, `gate_direction`.
- f3-sky adds: `sky_role` (`moon`, `eclipse`, `rift`, `cloud`, `island`, `aurora`, `star`), `materials` / glow colour, `placement` (distance/height/scale ranges), `lod_switch_m`. `SKY_OBJECTS.md` repeats the master table and per-asset placement.
- f3-water adds: `kind: "water_prop"`, `waterline_y: 0`, `submerged_depth_m`, `height_above_water_m`, `placement`, `silhouette_note`, `waterline_story`, `colliders_note`, `swim_through[]`, `lod_note`; geometry extends below `y = 0` (validator-enforced).
- f2 `lair_easy.json`: `difficulty_tag` (`easy`/`hard`/`deadly`), `boss_slot`, `gate_direction`.

**Characters**: `gate/wolf_mutated.json` / `d-creatures/<id>.json`: `asset_id`, `name`, `kind: "creature"`, `species`, `stage`, `source`, `scale_applied`, `units`, `pivot`, `footprint`, `bounds_min/max`, `region_tag`, `material{path,materials,note}` (vcol + one emissive accent), `scene`, `glb_lod0/1`, `lod1_begin_distance_m` (38), `triangles_lod0/body/glow/attachments/lod1`, `bones`, `colliders`, **`clips`** (`{idle, stalk, run, howl, charge, pounce, hit, knockdown, death}` with source/kind/loop/duration/keys), `dismemberment` (cut table, limbs, dismembered GLB). `e1-dwarves/<id>.json`: `rig` (65 joints, 12 clips), `proportions`, `footprint`, `pivot`, `facing +Z`, `region_tag: dwarf_village`, `colliders` (capsule contract, not embedded), `materials`, `triangles {lod0,lod1,lod2,budget}`, `lod_begin_distance_m`, `bounds`, `clips` (`idle, walk, run, mine, carry, cower, cheer, repair, talk, attack, hit, death`).
**Village layout** `village_dwarf.json`: `schema`, `asset_id`, `kind: village_layout`, `region_tag: DWARF_VILLAGE`, `biome_ring`, `lot`, `narrative`, `green`, `roads`, `perimeter`, `instances` (22 with asset/state/transform), `merged_colliders` (60), `tri_accounting`, `swap_in_plots`, `proofs`, `source_meta`.

**Per-asset validation JSON**: `<id>_validation.json` written by each pair validator (numbers per check); `assets/tools/asset-pipeline/pairs/<pair>/validation_report.json` is the pair roll-up used in §08.

### 3.4 Proposed catalog registration (concrete key scheme)

Everything below is **additive**; `check-catalog.mjs` will only check that every path exists. Keys are chosen so `AssetResolver.get_path_for_role("structures.<id>.destroyed")` and `AssetResolver.load_scene(...)` work unchanged.

```json
{
  "structures": {
    "house_cottage_small": {
      "meta": "res://assets/models/pairs/a1-homes/house_cottage_small/house_cottage_small.json",
      "under_construction": "res://assets/models/pairs/a1-homes/house_cottage_small/house_cottage_small_under_construction.tscn",
      "intact": "res://assets/models/pairs/a1-homes/house_cottage_small/house_cottage_small_intact.tscn",
      "damaged": "res://assets/models/pairs/a1-homes/house_cottage_small/house_cottage_small_damaged.tscn",
      "destroyed": "res://assets/models/pairs/a1-homes/house_cottage_small/house_cottage_small_destroyed.tscn"
    }
  },
  "structure_props": {
    "outpost_watchpost": {
      "meta": "res://assets/models/pairs/f1-world-a/outpost_watchpost/outpost_watchpost.json",
      "broken": "res://assets/models/pairs/f1-world-a/outpost_watchpost/outpost_watchpost_broken.tscn",
      "rebuilt": "res://assets/models/pairs/f1-world-a/outpost_watchpost/outpost_watchpost_rebuilt.tscn"
    }
  },
  "world_objects": { "lair_easy": "res://assets/models/pairs/f2-world-b/lair_easy/lair_easy.tscn", "rock_arch": "res://assets/models/pairs/f2-world-b/rock_arch/rock_arch.tscn" },
  "water_props": { "shipwreck_boat": "res://assets/models/pairs/f3-water/shipwreck_boat/shipwreck_boat.tscn" },
  "sky_objects": { "rift_moon": "res://assets/models/pairs/f3-sky/rift_moon/rift_moon.tscn" },
  "creatures": { "wolf_mutated": "res://assets/models/pairs/gate/wolf_mutated/wolf_mutated.tscn", "bull_mutated_s1": "res://assets/models/pairs/d-creatures/bull_mutated_s1/bull_mutated_s1.tscn" },
  "dwarves": { "dwarf_miner": "res://assets/models/pairs/e1-dwarves/dwarf_miner/dwarf_miner.tscn" },
  "village": { "village_dwarf": "res://assets/models/pairs/f1-world-a/village_dwarf/village_dwarf.tscn" },
  "icons": { "house": "res://assets/models/pairs/f2-world-b/icons/house.svg" },
  "boss_portraits": { "ashen_colossus": "res://assets/models/pairs/f2-world-b/boss_portraits/ashen_colossus.png" },
  "audio": {
    "structure_collapse_burst_01": "res://assets/packs/audio/structure_collapse_burst_01.wav",
    "structure_collapse_burst_02": "res://assets/packs/audio/structure_collapse_burst_02.wav",
    "structure_collapse_burst_03": "res://assets/packs/audio/structure_collapse_burst_03.wav",
    "structure_collapse_rumble_01": "res://assets/packs/audio/structure_collapse_rumble_01.wav",
    "structure_collapse_rumble_02": "res://assets/packs/audio/structure_collapse_rumble_02.wav",
    "structure_debris_01": "res://assets/packs/audio/structure_debris_01.wav",
    "structure_debris_02": "res://assets/packs/audio/structure_debris_02.wav",
    "structure_damage_01": "res://assets/packs/audio/structure_damage_01.wav",
    "structure_damage_02": "res://assets/packs/audio/structure_damage_02.wav",
    "structure_build_complete": "res://assets/packs/audio/structure_build_complete.wav",
    "structure_repair": "res://assets/packs/audio/structure_repair.wav"
  }
}
```

- `structures.<id>` should include only states that have a scene (4-state buildings: a1 ×9, a2 ×4, b1 ×3, b2 ×5 (`workshop`, `market_stalls`, `granary`, `windmill`, `sawmill`; `mine_cart` → `structure_props`/`world_objects`), c1 ×4 (`church`, `chapel`, `bell_tower`, `crypt`), c2 ×8, gate `house_01` = **34 entries**; `ruined_castle`, `ruined_church`, `dwarf_shrine`, `graveyard`, f1 props are single-state → `world_objects`/`structure_props`).
- **Catalog-only** (no new logic): the 11 `audio.structure_*` tags (playable through existing `AudioMixer.play_at`), paths looked up by pre-existing `AssetResolver.load_scene` / `Identity.model` callers if any future caller uses the new role.
- **Catalog + new consumer code required**: `structures.*` (needs `StructureController`, §4; spawn function; warmup), `structure_props.*` (two-state swap or static scene; `broken`/`rebuilt` outposts, barricades are 4-state so already in `structures`), `world_objects.*` (POI/lair scatter placement; walkable bridges/arch need colliders on layer 1/2), `water_props.*` (placement at `y = WATER_Y`), `sky_objects.*` (sky anchor in `EnvironmentController` + mood mapping), `creatures.*`/`dwarves.*` (spawns + AI/NPC loops; their GLBs embed clips), `village.*` (layout instancing; gate dependency), `icons.*`/`boss_portraits.*` (HUD/map/lobby textures).
- Keep `asset_id` values unique across pairs (verified unique at snapshot: `well` (f2) vs `prop_well` (f1); `house_01` (gate) vs a1 `house_*`; no collisions).
- The proposed 4-state collapse story should not go into `<id>.json` (validators check those files' schema and would need updating) — use a separate `aether/data/structure_collapse.json` (§4.3), generated from the existing `QWEN_NOTES.md`/`COLLAPSE_STORY.md` docs.

---

## 4. Runtime transition pass — design (NEXT workstream, NOT implemented)

Inputs that already exist: 4-state scenes with identical pivot/footprint/colliders per state (`validators` enforce pivot + footprint consistency), `metadata.states[*].colliders`, and collapse-story coordinates in each pair's docs:
- `a1-homes`: `assets/tools/asset-pipeline/pairs/a1-homes/QWEN_NOTES.md` — "Collapse-story doc" table (roof hole block-local x,y,z + radii; breach face/bay/level → world along; scorch centres; roof fall zone; chimney stump) + R3 addendum with collapsed roof plane coordinates (world coords from pivot, +Z = door) + Wave 2 `stable`/`bathhouse`/`library`.
- `a2-civic`: `QWEN_NOTES.md` (storehouse collapse story, elder/tavern/healer sections).
- `b1-work-a`: `QWEN_NOTES.md` (forge, aether_mine, refinery in metres from pivot).
- `b2-work-b`: `QWEN_NOTES.md` "Collapse story — metres from pivot" (workshop, market_stalls, granary, windmill, sawmill; mine_cart static).
- `c1-faith-a`: `COLLAPSE_STORY.md` (church, chapel, bell_tower + Wave 2 ruined_castle/crypt/graveyard).
- `c2-defence`: `QWEN_NOTES.md` §2.1–2.6 + §5.1–5.4 (watchtower, walls, gatehouse/leaf, barricades).
- `gate`: `assets/tools/asset-pipeline/gate/QWEN_NOTES.md` "Collapse story (for the runtime VFX pass)" (house_01 breach face/roof hole/scorch centres/door story; wolf mutation story).
- `f1-world-a`, `f2-world-b`: `QWEN_NOTES.md` (outpost swap-in-place story; f2 static objects have no states).
- `f3-sky`: `SKY_OBJECTS.md` placement + mood table. `f3-water`: `WATER_OBJECTS.md` + `decision.md` + `log.md` (waterline convention: every scene's origin `y = 0` is the water surface → place at `WorldGenerator.WATER_Y = -2.0`; single-state props, so no collapse story).
- `transition-audio`: `sfx_structure_manifest.json → transition_mix_guide` (offsets/gains/pitch ranges) and `README.md` "Mapping to the transition pass".

### 4.1 Architecture — one `StructureController` per placed building instance

1. **Instantiate once, never at break time.** At spawn the controller loads all state scenes through `AssetResolver.load_scene("structures.<id>.<state>")` and instantiates each exactly once as children `State_<state>`. Inactive states are `visible = false`, `process_mode = Node.PROCESS_MODE_DISABLED`, every `CollisionShape3D.disabled = true` (set deferred). No `instantiate()`/`queue_free()` at transition time; no runtime `load()` (rule 12).
2. **Swap = visibility/process/collider toggle** (`_apply_state`). Colliders are collected per state with `find_children("*", "CollisionShape3D", true, false)` on the state root; toggle via `shape.set_deferred("disabled", on)` so physics queries in the same frame don't error. Set `StaticBody3D.collision_layer = 2` (`CompoundAndBuiltStructures`), `collision_mask = 0` on every state at setup (the pair `.tscn`s leave Godot's default layer 1). For `damaged`/`destroyed` states the metadata `colliders` arrays already account for missing walls/added footprint — no manual collider editing is needed beyond enabling the target state's authored colliders.
3. **LOD via engine `visibility_range_begin/end`.** Pair scenes already set `LOD1.visibility_range_begin` (45–55 m structures, 45–90 m world). At setup set `LOD0.visibility_range_end = LOD1.visibility_range_begin` (and `LOD0.visibility_range_end_margin = 0`) so LOD0 actually hides when LOD1 appears; hidden states' LOD nodes are culled by `visible = false` on the state root. No LOD logic in GDScript beyond that.
4. **State driven by HP / construction** (host):
   - `under_construction` → `intact` when construction progress reaches 1.0 (build complete cue),
   - `intact` → `damaged` when `hp/max_hp <= damaged_ratio` (default 0.6),
   - `damaged` → `destroyed` when `hp <= 0` (default `destroyed_ratio = 0.0`),
   - optional repair: `damaged` → `intact` when repaired above `heal_ratio` (default 0.95) — `repair` cue,
   - destruction/repair are one-way per call; only the host mutates HP (`NetProtocol.is_server_authority()`), clients receive the resulting state via RPC.
   - `apply_damage(payload: Dictionary)` routes through `PhysicsImpactBus` (or `NetManager`'s `request_apply_damage` path) like `BuildModule`: add to groups `damageable`, optional meta `player_built = true`; `get_hp()` / `repair()` for compatibility with `AETHER_CAPACITOR._repair_pulse` (`Fx.near(..., &"built_module", ...)` — add `built_module` to the group list if capacitors should heal pair structures).
5. **Collapse VFX masked timing** (default recipe, tunable in one place):

   | Transition | t = 0 | t ≈ 0.05–0.16 s | swap | debris / tail | settle |
   | :--- | :--- | :--- | :--- | :--- | :--- |
   | `intact → damaged` | `structure_damage_0x` cue + dust puff at breach | swap window ≈ 0.03–0.08 s (use **0.05 s**) | `_apply_state("damaged")` | light dust settle ≈ 0.6 s | — |
   | `damaged → destroyed` | `structure_collapse_burst_0x` (burst VFX + burst sound) + `structure_collapse_rumble_0x` (−8 dB) | dust swell peaks 0.135–0.185 s (burst_01 0.16 s, burst_02 0.185 s, burst_03 0.135 s) | **swap at 0.16 s** (window 0.10–0.20 s) | `structure_debris_0x` at t ≈ 0.12 s (−4 dB) + pooled debris particles at breach/roof-fall zone | 2.0–3.0 s (particles stop ~2.4 s; state swap already done) |
   | `under_construction → intact` | `structure_build_complete` (−1 dB) + dust puff | third hammer ≈ 0.455 s, latch ≈ 0.89 s | swap at **0.45 s** (or 0.89 s — pick one and keep it as a constant) | small settling dust 0.6 s | 1.5 s |
   | `damaged → intact` (repair) | `structure_repair` (−2 dB) | ratchet accelerates, final clack | swap at **0.12 s** (early, before the chime) | small spark/dust 0.4 s | 1.0 s |

   VFX are **pooled `GPUParticles3D`, pre-warmed**, created once at startup (`CollapseFx.prewarm()`), repositioned per play, re-triggered with `restart()` / `emitting = true`; `use_fixed_seed = true` + `seed = fx_seed` (Godot 4.4+; 4.8 target) makes the pattern deterministic per instance. **No `RigidBody3D` spawns** and no new nodes per collapse. Optional camera shake via `VfxManager.shake_at(at, strength, reach)` (existing static helper, no allocation). VFX origins come from collapse-story data: breach face/bay/height, roof-hole centre, roof-fall zone, scorch centres (§4.3).
6. **Audio recipe from `sfx_structure_manifest.json`** (copy into `aether/data/` — `assets/` is outside `res://`): layer choices by size — `burst_02`+`rumble_02` for large multi-tile collapses, `burst_01`/`burst_03` for houses/outbuildings, `debris` offset 0.10–0.15 s, gains −8/−4/0 dB, pitch randomisation ±4–7 %. Uses a new tuned voice path in `AudioMixer` (§4.5) because `_voice` ignores gain/offset and randomises pitch ±8 %.
7. **Host-authoritative network sync.** Host decides the state → one reliable RPC per transition carrying `(state_index, server_time_ms, fx_seed)`; `@rpc("authority", "call_local", "reliable")` node-local on the `StructureController` (same pattern as `BuildManager._rpc_spawn`, path-identical nodes because spawn is already replicated). Clients call `begin_remote_transition(state_index, server_time_ms, seed)`; deterministic seed = `hash(asset_id) ^ instance_id ^ state_index ^ server_time_ms` generated on host. No per-frame traffic. Client-side damage requests keep using the existing `PhysicsImpactBus` → `NetProtocol.request_apply_damage` path; `NetManager._on_damage_received` invokes `apply_damage` on the host, which then broadcasts the state RPC. Late joiners get the current state from whatever replicates structure spawn (new spawn RPC should include `state_index`).
8. **Warmup + hitch.** `Warmup._ready()` preloads: every structure/state PackedScene used at spawn (kept in `_kept`), one placed `StructureController` template drawn for the warmup frames so LOD0/LOD1 materials compile, `CollapseFx.prewarm()` (emitters + materials), the 11 structure `AudioStream`s, the metadata JSONs, and any newly wired sky/water/village assets. Add `await _event("structure collapse", ...)` to `tools/hitch.gd` and keep every label ≤ ~80 ms.
9. **Collapse-story docs → data.** The prose tables must become machine-readable before the controller can place VFX precisely: `aether/data/structure_collapse.json` (schema below) generated once (script or hand-curated) from `QWEN_NOTES.md` / `COLLAPSE_STORY.md`. Until then the controller can fall back to a single "breach = metadata.destroyed bounds change" heuristic, but that loses the authored epicentres.
10. **Under-construction / repair cues** use the same pipeline (`begin_transition("under_construction"→"intact")` with `SWAP_DELAY_BUILD_S` and the `build_complete` tag; `damaged`→`intact` repair with `structure_repair`).

### 4.2 Proposed collapse data schema (`aether/data/structure_collapse.json`, to be generated)

```json
{
  "schema": 1,
  "assets": {
    "house_cottage_small": {
      "source": "a1-homes/QWEN_NOTES.md collapse story + R3 addendum",
      "breach":  { "face": "right", "bay": 0, "centre": [2.0, 1.4, -1.0], "radius": 1.2 },
      "roof_hole": { "centre": [1.22, 5.52, -1.15], "radii": [1.05, 0.95, 1.15] },
      "roof_fall": { "centre": [2.0, 0.6, -1.4], "half_extents": [1.2, 0.5, 1.4] },
      "scorch": [ [1.22, 5.52, -1.15, 1.9], [2.0, 1.7, -1.0, 2.0] ],
      "rubble_mound": [0.4, 0.3],
      "door_fall": [-0.28, 0.14, 2.44],
      "suggested_burst": "burst_01",
      "effect_scale": 1.0
    },
    "church": {
      "source": "c1-faith-a/COLLAPSE_STORY.md §1",
      "breach": { "face": "left", "centre": [-3.05, 1.72, 0.0], "radius": 1.6 },
      "roof_hole": { "centre": [1.70, 5.84, -1.70], "radii": [1.35, 1.15, 1.75] },
      "secondary": [{ "kind": "tower_strike", "centre": [1.95, 9.40, 4.55], "radius": 1.8 }],
      "roof_fall": { "centre": [-0.45, 0.9, -2.15], "half_extents": [1.5, 0.6, 1.8] },
      "spire_fall": { "from": [2.15, 0.0, 5.5], "to": [7.6, 0.0, 6.2] },
      "suggested_burst": "burst_02",
      "effect_scale": 1.8
    }
  }
}
```
(Values above are illustrative transcriptions of the real docs: `house_cottage_small` table row "b0 (1.22, 5.52, −1.15) r(1.05,0.95,1.15)" + breach "right bay0 L0 → z=−1" + chimney stump `(1.02,−0.92)`; `church` damaged epicentres roof hole `(1.70, 5.84, −1.70)`, left breach `(−3.05, 1.72, 0.00)`, tower strike `(+1.95, 9.40, +4.55)`, destroyed slate heaps `(−0.45, −2.15)` / `(1.60, 0.45)`, spire spans x≈2.15–7.6 / z≈4.13–7.57.) Each entry must be filled from its pair doc; `f2`/`f3-sky`/`f3-water` single-state assets need no collapse entry; f1 outposts use `broken`/`rebuilt` swap notes; `mine_cart` none.

### 4.3 GDScript skeleton — `aether/scripts/building/structure_controller.gd` (new file, proposed)

Typed GDScript 4.8, flat class (no inner-class inheritance), no compile-time `preload()` of pair assets (uses `AssetResolver`), all tuning constants at top. `StructureController` itself hosts the authoritative state RPC (node-path-identical on peers, `"authority"` = server).

```gdscript
class_name StructureController
extends Node3D

## One placed building instance. All state scenes (under_construction / intact / damaged / destroyed) are
## instantiated once at spawn; a state change only flips visibility, process_mode and colliders.
## Host decides (apply_damage / set_construction / repair); rpc_set_state relays (state, time, seed) once.
##
## Catalog contract (role keys):
##   structures.<asset_id>.meta                  -> res://…/<asset_id>.json
##   structures.<asset_id>.<state>               -> res://…/<asset_id>_<state>.tscn
## Collapse placements (optional): res://data/structure_collapse.json -> assets.<asset_id>

const STATES: Array[String] = ["under_construction", "intact", "damaged", "destroyed"]
const STATE_INDEX: Dictionary = {"under_construction": 0, "intact": 1, "damaged": 2, "destroyed": 3}
const COLLAPSE_PATH: String = "res://data/structure_collapse.json"
const COLLISION_LAYER_BUILT: int = 2
const SWAP_DELAY_S: Dictionary = {
	"to_under_construction": 0.0,
	"to_intact_build": 0.45,
	"to_intact_repair": 0.12,
	"to_damaged": 0.05,
	"to_destroyed": 0.16,
}
const DEFAULT_DAMAGED_RATIO: float = 0.6
const DEFAULT_HEAL_RATIO: float = 0.95

var asset_id: String = ""
var max_hp: float = 1000.0
var hp: float = 1000.0
var damaged_ratio: float = DEFAULT_DAMAGED_RATIO
var heal_ratio: float = DEFAULT_HEAL_RATIO
var current_state: String = "intact"
var instance_seed: int = 0

var _state_roots: Dictionary = {}      # String -> Node3D
var _state_shapes: Dictionary = {}     # String -> Array[CollisionShape3D]
var _collapse: Dictionary = {}         # collapse-story entry (may be empty)
var _transition_left: float = 0.0
var _pending_state: String = ""
var _pending_kind: String = ""
var _transition_seed: int = 0
var _swapped: bool = true
var _collapse_fx: CollapseFx


## Call before add_child(): asset_id is the catalog id (e.g. "house_cottage_small"),
## initial_state is "under_construction" for a build site or "intact" for a ready building.
func setup(p_asset_id: String, initial_state: String = "intact", p_max_hp: float = 1000.0, p_seed: int = 0) -> void:
	asset_id = p_asset_id
	max_hp = p_max_hp
	hp = p_max_hp
	instance_seed = p_seed if p_seed != 0 else int(Time.get_ticks_msec() ^ hash(p_asset_id))
	if STATES.has(initial_state):
		current_state = initial_state


func _ready() -> void:
	add_to_group("damageable")
	add_to_group("built_structure")
	_load_collapse_story()
	_load_states()
	_collapse_fx = CollapseFx.new()
	_collapse_fx.name = "CollapseFx"
	add_child(_collapse_fx)
	_apply_state(current_state, true)


func _load_states() -> void:
	for st: String in STATES:
		var role: String = "structures.%s.%s" % [asset_id, st]
		var scene: PackedScene = AssetResolver.load_scene(role)
		if scene == null:
			continue
		var root: Node3D = scene.instantiate() as Node3D
		if root == null:
			continue
		root.name = "State_" + st
		add_child(root)
		_state_roots[st] = root
		var body: StaticBody3D = root.find_child("StaticBody3D", true, false) as StaticBody3D
		if body != null:
			body.collision_layer = COLLISION_LAYER_BUILT
			body.collision_mask = 0
		var shapes: Array[CollisionShape3D] = []
		for found: Node in root.find_children("*", "CollisionShape3D", true, false):
			shapes.append(found as CollisionShape3D)
		_state_shapes[st] = shapes
		# LOD0 hides exactly when LOD1 begins (pair scenes only set LOD1.visibility_range_begin).
		var lod0: GeometryInstance3D = root.find_child("LOD0", true, false) as GeometryInstance3D
		var lod1: GeometryInstance3D = root.find_child("LOD1", true, false) as GeometryInstance3D
		if lod0 != null and lod1 != null and lod1.visibility_range_begin > 0.0:
			lod0.visibility_range_end = lod1.visibility_range_begin
		root.visible = false
		root.process_mode = Node.PROCESS_MODE_DISABLED


func _load_collapse_story() -> void:
	if not FileAccess.file_exists(COLLAPSE_PATH):
		return
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(COLLAPSE_PATH))
	if parsed is Dictionary:
		var all_assets: Variant = (parsed as Dictionary).get("assets", {})
		if all_assets is Dictionary:
			var entry: Variant = (all_assets as Dictionary).get(asset_id, {})
			if entry is Dictionary:
				_collapse = entry as Dictionary


## Visibility / process / collider swap. Collider toggles are deferred so physics queries are safe.
func _apply_state(next_state: String, instant: bool = false) -> void:
	if not _state_roots.has(next_state):
		return
	for st: String in _state_roots.keys():
		var root: Node3D = _state_roots[st] as Node3D
		var active: bool = st == next_state
		root.visible = active
		root.process_mode = Node.PROCESS_MODE_INHERIT if active else Node.PROCESS_MODE_DISABLED
		var shapes: Array[CollisionShape3D] = _state_shapes[st] as Array[CollisionShape3D]
		for shape: CollisionShape3D in shapes:
			if shape != null:
				shape.set_deferred("disabled", not active)
	current_state = next_state
	_swapped = true


# --- Host economy: damage / construction / repair ------------------------------------------------

func get_hp() -> float:
	return hp


func apply_damage(payload: Dictionary) -> void:
	if not NetProtocol.is_server_authority() or current_state == "destroyed" or current_state == "under_construction":
		return
	var amount: float = float(payload.get("amount", 0.0))
	if amount <= 0.0:
		return
	set_hp(maxf(0.0, hp - amount))


func repair(amount: float) -> void:
	if not NetProtocol.is_server_authority() or amount <= 0.0:
		return
	set_hp(minf(max_hp, hp + amount))


## Host-only: asks for a state transition through the thresholds (no-op when the state does not change).
func set_hp(value: float) -> void:
	hp = clampf(value, 0.0, max_hp)
	if current_state == "intact" and hp <= max_hp * damaged_ratio:
		_host_transition("damaged" if hp > 0.0 else "destroyed")
	elif current_state == "damaged":
		if hp <= 0.0:
			_host_transition("destroyed")
		elif hp >= max_hp * heal_ratio:
			_host_transition("intact", "repair")


## Host-only: 0.0..1.0 build progress. Swaps to intact at >= 1.0 with the build_complete cue.
func set_construction(progress: float) -> void:
	if current_state == "under_construction" and progress >= 1.0:
		hp = max_hp
		_host_transition("intact", "build")


func _host_transition(target: String, kind: String = "") -> void:
	if not _state_roots.has(target) or target == current_state:
		return
	var k: String = kind if not kind.is_empty() else ("damaged" if target == "damaged" else target)
	instance_seed = int(instance_seed + 1) & 0x7fffffff
	var fx_seed: int = hash([asset_id, instance_seed, STATE_INDEX[target], Time.get_ticks_msec()])
	rpc_set_state.rpc(STATE_INDEX[target], Time.get_ticks_msec(), fx_seed, k)


@rpc("authority", "call_local", "reliable")
func rpc_set_state(state_index: int, server_time_ms: int, fx_seed: int, kind: String) -> void:
	var target: String = STATES[clampi(state_index, 0, STATES.size() - 1)]
	begin_transition(target, server_time_ms, fx_seed, kind)


## Called on host (via RPC call_local) and on every client. Starts VFX + audio now, swaps after the masked delay.
func begin_transition(target: String, server_time_ms: int, fx_seed: int, kind: String) -> void:
	if not _state_roots.has(target) or target == current_state:
		return
	_transition_seed = fx_seed
	_pending_state = target
	_pending_kind = kind
	_swapped = false
	_transition_left = _delay_for(target, kind)
	var origin: Vector3 = global_position + _breach_offset()
	var scale_hint: float = float(_collapse.get("effect_scale", 1.0))
	_collapse_fx.play_collapse(global_position, origin, _transition_seed, target, kind, scale_hint)
	AudioMixer.play_structure_transition(kind, target, origin, _transition_seed)
	if _transition_left <= 0.0:
		_finish_transition()


func _delay_for(target: String, kind: String) -> float:
	if target == "destroyed":
		return float(SWAP_DELAY_S["to_destroyed"])
	if target == "damaged":
		return float(SWAP_DELAY_S["to_damaged"])
	if target == "intact":
		return float(SWAP_DELAY_S["to_intact_repair"]) if kind == "repair" else float(SWAP_DELAY_S["to_intact_build"])
	return float(SWAP_DELAY_S["to_under_construction"])


func _finish_transition() -> void:
	if _swapped or _pending_state.is_empty():
		return
	_apply_state(_pending_state, false)
	_pending_state = ""


func _process(delta: float) -> void:
	if _swapped:
		return
	_transition_left -= delta
	if _transition_left <= 0.0:
		_finish_transition()


func _breach_offset() -> Vector3:
	var breach: Variant = _collapse.get("breach", null)
	if breach is Dictionary:
		var centre: Variant = (breach as Dictionary).get("centre", [])
		if centre is Array and (centre as Array).size() == 3:
			return Vector3(float(centre[0]), float(centre[1]), float(centre[2]))
	var roof: Variant = _collapse.get("roof_hole", null)
	if roof is Dictionary:
		var c2: Variant = (roof as Dictionary).get("centre", [])
		if c2 is Array and (c2 as Array).size() == 3:
			return Vector3(float(c2[0]), float(c2[1]), float(c2[2]))
	return Vector3(0.0, 1.5, 0.0)
```

Notes on the skeleton: `rpc_set_state` uses `"authority"`, which requires the state RPC to be sent by the multiplayer authority (server); `BuildManager._rpc_spawn` uses the same decorator. `_load_collapse_story()` is optional — if you also want `states[*].colliders`/`height` in code, read `AssetResolver.get_path_for_role("structures.%s.meta" % asset_id)` and parse that JSON once in `_ready()` (better: cache all metadata in a static dictionary during `Warmup`). `_apply_state()` deliberately does **not** emit `GameEvents.build_module_destroyed`: on main that signal triggers `VfxManager._explode(at, 2.5)` (`explosion_ground` + flash + `slam`/`sonic_boom`) which would double up with the collapse recipe. If other systems need to know about a structure transition (HUD, director, telemetry), add a dedicated `GameEvents` signal (e.g. `structure_state_changed(node_path, state_index)`) rather than reusing `build_module_destroyed`. `NetManager._on_damage_received` resolves targets with `get_node_or_null(target_path)` and calls `apply_damage(payload)` on the host, so the structure node must have a stable `NodePath` (it does once spawned under `BuildManager` or a `Structures` root with replicated paths). If `_process` runs only while a transition is pending, gate it with `set_process(false)` at rest to keep the per-frame cost at zero.

### 4.4 GDScript skeleton — `aether/scripts/vfx/collapse_fx.gd` (new file, proposed)

```gdscript
class_name CollapseFx
extends Node3D

## Pooled dust/debris emitters for structure state transitions. Everything is created once in prewarm();
## play_collapse() only moves, re-seeds and restarts existing GPUParticles3D nodes. No RigidBody3D spawns.

const DUST_POOL: int = 6
const DEBRIS_POOL: int = 6
const DUST_LIFETIME_S: float = 2.4
const DEBRIS_LIFETIME_S: float = 1.8

static var _dust_mesh: QuadMesh

var _dust: Array[GPUParticles3D] = []
var _debris: Array[GPUParticles3D] = []
var _next_dust: int = 0
var _next_debris: int = 0
var _warmed: bool = false


func _ready() -> void:
	prewarm()


func prewarm() -> void:
	if _warmed:
		return
	_warmed = true
	if _dust_mesh == null:
		_dust_mesh = _make_soft_quad()
	for i: int in DUST_POOL:
		var p: GPUParticles3D = _make_dust()
		p.name = "Dust%d" % i
		add_child(p)
		_dust.append(p)
	for i: int in DEBRIS_POOL:
		var d: GPUParticles3D = _make_debris()
		d.name = "Debris%d" % i
		add_child(d)
		_debris.append(d)


func _make_soft_quad() -> QuadMesh:
	var q: QuadMesh = QuadMesh.new()
	q.size = Vector2(1.6, 1.6)
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	m.vertex_color_use_as_albedo = true
	m.albedo_color = Color(0.62, 0.56, 0.48, 0.75)
	m.roughness = 1.0
	var gradient: Gradient = Gradient.new()
	gradient.set_color(0, Color(1, 1, 1, 1))
	gradient.set_color(1, Color(1, 1, 1, 0))
	var tex: GradientTexture2D = GradientTexture2D.new()
	tex.gradient = gradient
	tex.fill = GradientTexture2D.FILL_RADIAL
	tex.fill_from = Vector2(0.5, 0.5)
	tex.fill_to = Vector2(0.5, 0.0)
	tex.width = 64
	tex.height = 64
	m.albedo_texture = tex
	q.material = m
	return q


func _make_dust() -> GPUParticles3D:
	var p: GPUParticles3D = GPUParticles3D.new()
	var pm: ParticleProcessMaterial = ParticleProcessMaterial.new()
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_SPHERE
	pm.emission_sphere_radius = 1.2
	pm.direction = Vector3.UP
	pm.spread = 85.0
	pm.initial_velocity_min = 2.0
	pm.initial_velocity_max = 7.5
	pm.damping_min = 2.0
	pm.damping_max = 4.0
	pm.gravity = Vector3(0.0, 0.8, 0.0)
	pm.scale_min = 1.0
	pm.scale_max = 3.2
	pm.angle_max = 360.0
	var fade: Gradient = Gradient.new()
	fade.set_color(0, Color(1, 1, 1, 0.0))
	fade.add_point(0.12, Color(1, 1, 1, 0.85))
	fade.add_point(0.55, Color(1, 1, 1, 0.45))
	fade.set_color(1, Color(1, 1, 1, 0.0))
	var ramp: GradientTexture1D = GradientTexture1D.new()
	ramp.gradient = fade
	pm.color_ramp = ramp
	p.process_material = pm
	p.draw_pass_1 = _dust_mesh
	p.amount = 28
	p.lifetime = DUST_LIFETIME_S
	p.one_shot = true
	p.explosiveness = 0.92
	p.emitting = false
	p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	p.visibility_aabb = AABB(Vector3(-14, -4, -14), Vector3(28, 20, 28))
	p.use_fixed_seed = true
	return p


func _make_debris() -> GPUParticles3D:
	var p: GPUParticles3D = GPUParticles3D.new()
	var pm: ParticleProcessMaterial = ParticleProcessMaterial.new()
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	pm.emission_box_extents = Vector3(1.4, 0.6, 1.4)
	pm.direction = Vector3.UP
	pm.spread = 65.0
	pm.initial_velocity_min = 3.0
	pm.initial_velocity_max = 9.0
	pm.gravity = Vector3(0.0, -18.0, 0.0)
	pm.scale_min = 0.06
	pm.scale_max = 0.22
	pm.angular_velocity_min = -360.0
	pm.angular_velocity_max = 360.0
	pm.angle_max = 360.0
	p.process_material = pm
	var chunk: BoxMesh = BoxMesh.new()
	chunk.size = Vector3(1.0, 1.0, 1.0)
	chunk.material = Fx.matte(Color(0.42, 0.36, 0.3), 0.85)
	p.draw_pass_1 = chunk
	p.amount = 40
	p.lifetime = DEBRIS_LIFETIME_S
	p.one_shot = true
	p.explosiveness = 1.0
	p.emitting = false
	p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	p.visibility_aabb = AABB(Vector3(-16, -2, -16), Vector3(32, 16, 32))
	p.use_fixed_seed = true
	return p


## Plays the pooled burst for one transition. `origin` is the breach/roof-hole point in world space.
func play_collapse(base: Vector3, origin: Vector3, fx_seed: int, target: String, kind: String, scale_hint: float = 1.0) -> void:
	if target == "under_construction" or kind == "repair":
		return
	var dust: GPUParticles3D = _dust[_next_dust % _dust.size()]
	_next_dust += 1
	dust.global_position = origin
	dust.seed = fx_seed
	dust.amount = 28 if target == "damaged" else 44
	dust.lifetime = 0.9 if target == "damaged" else DUST_LIFETIME_S
	dust.scale = Vector3.ONE * clampf(scale_hint, 0.7, 2.2)
	dust.restart()
	dust.emitting = true
	if target != "destroyed":
		return
	var debris: GPUParticles3D = _debris[_next_debris % _debris.size()]
	_next_debris += 1
	debris.global_position = origin + Vector3(0.0, 0.4, 0.0)
	debris.seed = fx_seed ^ 0x5f3759df
	debris.amount = 40
	debris.scale = Vector3.ONE * clampf(scale_hint, 0.7, 2.2)
	debris.restart()
	debris.emitting = true
	VfxManager.shake_at(base + Vector3.UP * 1.5, 0.55 * clampf(scale_hint, 0.8, 2.0), 90.0)
```

Notes: `GPUParticles3D.use_fixed_seed`/`seed` exist in Godot 4.4+ (this project targets 4.8). If the property is ever missing, guard with `if "use_fixed_seed" in p:` / `p.set("seed", fx_seed)`. `dust.lifetime`/`amount` are changed per play (they are properties, no reallocation). Dust materials are shared between the pooled emitters so only one pipeline is compiled. A debris variant that uses the real collapsed roof geometry (no new nodes) can be added later by swapping `draw_pass_1` to a small cached `ArrayMesh` per asset family — still pooled.

### 4.5 Audio wiring additions (snippets adapted to real `AudioMixer` code)

In `aether/scripts/audio/audio_mixer.gd` add a tuned voice path and a structure recipe (do not reuse `_voice`, which forces −3 dB and ±8 % pitch and has no delay):

```gdscript
const STRUCTURE_BURSTS: Array[String] = ["structure_collapse_burst_01", "structure_collapse_burst_02", "structure_collapse_burst_03"]
const STRUCTURE_RUMBLES: Array[String] = ["structure_collapse_rumble_01", "structure_collapse_rumble_02"]
const STRUCTURE_DEBRIS: Array[String] = ["structure_debris_01", "structure_debris_02"]
const STRUCTURE_DAMAGE: Array[String] = ["structure_damage_01", "structure_damage_02"]


static func play_at_tuned(tag: String, at: Vector3, gain_db: float, pitch: float, delay_s: float = 0.0, unit: float = 14.0) -> void:
	if not is_instance_valid(_instance):
		return
	if delay_s > 0.0:
		_instance.get_tree().create_timer(delay_s).timeout.connect(func() -> void: _instance._voice_tuned(tag, at, gain_db, pitch, unit))
		return
	_instance._voice_tuned(tag, at, gain_db, pitch, unit)


func _voice_tuned(tag: String, at: Vector3, gain_db: float, pitch: float, unit: float) -> void:
	var stream: AudioStream = _stream(tag)
	if stream == null or _throttled("tuned_" + tag, 45):
		return
	var voice: AudioStreamPlayer3D = _voices[_next_voice]
	_next_voice = (_next_voice + 1) % VOICES
	voice.stream = stream
	voice.pitch_scale = pitch
	voice.volume_db = gain_db
	voice.unit_size = unit
	voice.max_distance = maxf(260.0, unit * 18.0)
	voice.global_position = at
	voice.play()


## Recipe from assets/tools/asset-pipeline/sfx/sfx_structure_manifest.json -> transition_mix_guide.
static func play_structure_transition(kind: String, target: String, at: Vector3, seed_value: int) -> void:
	if not is_instance_valid(_instance):
		return
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = seed_value
	if target == "under_construction":
		return
	if target == "destroyed":
		var large: bool = float(seed_value % 5) < 2.0
		var burst: String = STRUCTURE_BURSTS[1 if large else (0 if rng.randf() < 0.5 else 2)]
		var rumble: String = STRUCTURE_RUMBLES[1 if large else 0]
		var debris: String = STRUCTURE_DEBRIS[0 if rng.randf() < 0.5 else 1]
		play_at_tuned(burst, at, 0.0, 1.0 + rng.randf_range(-0.06, 0.06), 0.0, 24.0)
		play_at_tuned(rumble, at, -8.0, 1.0 + rng.randf_range(-0.05, 0.05), 0.0, 30.0)
		play_at_tuned(debris, at, -4.0, 1.0 + rng.randf_range(-0.07, 0.07), 0.12, 20.0)
		return
	if target == "damaged":
		var dmg: String = STRUCTURE_DAMAGE[0 if rng.randf() < 0.5 else 1]
		play_at_tuned(dmg, at, 0.0, 1.0 + rng.randf_range(-0.07, 0.07), 0.0, 18.0)
		return
	if target == "intact":
		if kind == "repair":
			play_at_tuned("structure_repair", at, -2.0, 1.0 + rng.randf_range(-0.04, 0.04), 0.0, 16.0)
		else:
			play_at_tuned("structure_build_complete", at, -1.0, 1.0 + rng.randf_range(-0.04, 0.04), 0.0, 18.0)
```

(Offset 0.12 s for debris matches the manifest: `offset_s: 0.12`, `offset_range_s: [0.1, 0.15]`. The `large` heuristic is a placeholder — better pass a size class from the collapse JSON, e.g. `suggested_burst`.) Also consider: raise `VOICES` from 14 to ~20 or add a dedicated 6-voice structure pool, since one collapse consumes 3 voices for ~2.4 s and `VOICES` is shared with every other `play_at` sound. `Warmup` must append the 11 streams so `_stream`'s first `ResourceLoader.load` does not hitch.

### 4.6 Step-by-step implementation plan (with test gates)

| Step | Work | Gate |
| :---: | :--- | :--- |
| 1 | Merge all asset branches in the order of `08_MERGE_AND_INTEGRATION_CHECKLIST.md`; run import + parse check + smoke in merged main | `parse_check failed=0`, smoke 23/23 |
| 2 | Copy `sfx_structure_manifest.json` → `aether/data/sfx_structure_manifest.json` (or bake the recipe table as constants); add the 11 `audio.structure_*` catalog tags; run import (creates `.wav.import`) | `check-catalog.mjs` `CATALOG OK`, `node …/build_structure_sfx.mjs --verify-only` `SFX QC PASS: 11/11` |
| 3 | Generate `aether/data/structure_collapse.json` from the pair docs (start with a1/a2/b1/b2/c1/c2/gate; f1 outposts optional) | JSON parses; every `assets.<id>` exists in metadata; spot-check 4 entries against docs |
| 4 | Add `structures.*` (+ `structure_props.*`) catalog blocks for the 34 four-state buildings (gate `house_01` included) and the f1 two-state outposts | `check-catalog.mjs` `CATALOG OK <n> roles` |
| 5 | Add `CollapseFx` (`scripts/vfx/collapse_fx.gd`) + `StructureController` (`scripts/building/structure_controller.gd`); register a `Structures` root or reuse `BuildManager` | `parse_check failed=0`; viewer/hitch smoke with one structure placed in test world |
| 6 | Extend `AudioMixer` with `play_at_tuned` + `play_structure_transition`; extend `Warmup` (all state PackedScenes, one template StructureController, `CollapseFx` prewarm, 11 streams, `structure_collapse.json` parse cache) | `tools/hitch.tscn`: all labels ≤ ~80 ms; add "structure collapse" event |
| 7 | Spawn integration: place one `StructureController` house (`house_cottage_small`) + one gate `house_01` in the test world (`scripts/dev/test_world.gd`), add a smoke-test verdict that scripts HP → damaged → destroyed and checks state/visibility/collider toggles, `apply_damage` host path, RPC path (single-player `call_local`) | `smoke_test.tscn` 24/24 (new verdict); test-world manual check F-key |
| 8 | Wire village/POI world placement (f1 `village_dwarf`, f2 lairs/landmarks, f3-sky anchors, f3-water shoreline props, e1/d-creature spawns) one family at a time | `hitch.tscn` ≤ 80 ms per family; viewer spot renders; smoke still green |
| 9 | Co-op: two-instance ENet run (`npm run game` on two peers or local two-process), host breaks a structure → client plays identical seed/timing; late join shows current state | state matches on both peers; no per-frame RPC (packet/monitor sanity) |
| 10 | Visual polish: swap timings per size class, VFX scale from `effect_scale`, LOD0/1 range check past 45 m, audio balance vs. `sonic_boom`/`slam`; document final values in `game_config.json` new section `structures` | all gates green; numbers logged |

---

## 5. Transition SFX bank — branch `pass2/transition-audio`

- Worktree `/home/main/Documents/Aether-Game-worktrees/transition-audio`, branch `pass2/transition-audio`, HEAD **`9ddb733`** (`Pass 2 transition-audio: procedural structure state-transition SFX bank + generator`), tree clean, 1 commit ahead of `b152340`.
- **11 WAVs** in `aether/assets/packs/audio/structure_*.wav` (tracked via root `.gitignore` exception `!aether/assets/packs/audio/structure_*.wav`, comment: project-owned procedural synthesis CC0), mono, 48 kHz, 16-bit PCM, canonical 44-byte header, deterministic per-track seeds.
  - **Not imported yet**: no `structure_*.wav.import` in the worktree (Godot was never run there).
  - **Not wired**: no catalog tags, no `AudioMixer` changes, no warmup, no gameplay code.
- Generator: `assets/tools/asset-pipeline/sfx/build_structure_sfx.mjs` (1182 lines, zero deps, rewrites RBJ biquad/envelope/noise helpers from `/home/main/Documents/Deadweight/tools/assets/sfx.mjs`; `npm run sfx:structure` added to `assets/tools/asset-pipeline/package.json`). Flags: default = generate + QC + manifest + previews; `--no-previews`; `--verify-only`. Writes WAVs + manifest + `previews/*.png` (11 PNGs, ffmpeg-only). Built-in QC gates: canonical header, family durations, peak ≤ −1 dBFS target, zero clipped samples, DC ≤ 5e-4, onset ≤ 5 ms, ending at zero, loudness sanity, burst peak ≤ 50 ms & dust-mask RMS 0.10–0.50 s ≥ −14 dBFS; **`SFX QC PASS: 11/11 tracks`**.
- Manifest: `assets/tools/asset-pipeline/sfx/sfx_structure_manifest.json` (schema 1; keys: `schema`, `generator`, `regenerate`, `sample_rate`, `channels`, `bit_depth`, `encoding`, `license`, `dsp_template`, `output_dir`, `duration_bounds_s`, `transition_mix_guide`, `tracks[]` with `file`, `path`, `group`, `seed`, `duration_s`, `peak_dbfs`, `rms_dbfs`, `crest_db`, `size_bytes`, `purpose`, `layer_recipe`, `transition{role, offset_s, gain_db, pitch_variants_pct/pitch_range_pct, notes, peak_target_dbfs}`, mask RMS fields). README: `assets/tools/asset-pipeline/sfx/README.md` (usage, QC table, mapping to the transition pass).

| File | Group | Dur (s) | Peak (dBFS) | Offset | Gain (dB) | Pitch | Role |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | :--- |
| `structure_collapse_burst_01.wav` | burst | 2.100 | −1.50 | 0 s | 0 | ±6 % | primary dust-mask burst (baseline; dust swell peak ≈ 0.16 s) |
| `structure_collapse_burst_02.wav` | burst | 2.350 | −1.50 | 0 s | 0 | ±6 % | heavy variant (large collapses; swell peak ≈ 0.185 s) |
| `structure_collapse_burst_03.wav` | burst | 1.920 | −1.50 | 0 s | 0 | ±6 % | short/bright variant (small outbuildings; peak ≈ 0.135 s) |
| `structure_collapse_rumble_01.wav` | rumble | 2.800 | −3.00 | 0 s | −8 | ±5 % | collapse low bed (slow build 0.68 s) |
| `structure_collapse_rumble_02.wav` | rumble | 2.950 | −3.00 | 0 s | −8 | ±5 % | deep variant (build 0.88 s; pair with burst_02) |
| `structure_debris_01.wav` | debris | 1.550 | −1.50 | 0.12 s | −4 | ±7 % | rubble clatter tail |
| `structure_debris_02.wav` | debris | 1.340 | −1.50 | 0.12 s | −4 | ±7 % | rubble variant (plank-first) |
| `structure_damage_01.wav` | damage | 0.680 | −1.50 | 0 s | 0 | ±7 % | `intact → damaged` mask (swap ≈ 0.03–0.08 s) |
| `structure_damage_02.wav` | damage | 0.600 | −1.50 | 0 s | 0 | ±7 % | damage variant |
| `structure_build_complete.wav` | build_complete | 1.450 | −1.50 | 0 s | −1 | ±4 % | `under_construction → intact` cue (hammers 0/0.235/0.455 s, latch 0.89 s) |
| `structure_repair.wav` | repair | 1.060 | −1.50 | 0 s | −2 | ±4 % | optional `damaged → intact` repair cue (ratchet + fifth chime) |

**Wiring needed**: merge branch → `godot --headless --path aether --import` (creates `.wav.import`; verify `structure_*.wav.import` are then staged by the lead) → add 11 `audio.structure_*` catalog tags → `Warmup` preload → tuned AudioMixer path (§4.5) → `StructureController` calls `AudioMixer.play_structure_transition(kind, target, origin, seed)`. Because `res://` is `aether/`, the manifest must be copied into `aether/data/` for runtime reads (or the few constants inlined).

---

## 6. Known gaps & risks

1. **Unfixed visual-audit findings** — see `06_QA_AUDIT_REGISTER.md` for the consolidated FATAL/weakness register. Status at snapshot:
   - **gate** (`house_01`, `wolf_mutated`): committed state `6021b39` is PASS (190/190, 12/12, all renders inspected, d-creatures 748/748 + 48/48 + 144 renders PASS). **A fix pass was still writing at snapshot** on the destroyed state: 10 modified tracked files (`build_house_01.mjs`, both `house_01.json`, destroyed `_lod0/_lod1/_lod1_raw` GLBs, `house_01_validation.json`, `validation_report.json`) plus an untracked `tmp_plane_lod0.glb` in the Godot folder. The working tree is **not** a validated snapshot — do not merge it dirty; either let the fix worker finish + re-validate + commit, or merge committed `6021b39` and discard the WIP.
   - **e1-dwarves**: committed state `a7b93d7` is Qwen's round-2 visual pass (522/522, 18/18, 84 PNGs regenerated; worker died on quota before final inspection/log). **A second fix pass was mid-rebuild at snapshot** (76 modified tracked files: `build_dwarves.mjs`, `probe_pose.mjs`, `probe_shards.mjs`, `dwarf_guard/matron/miner/smith` metadata, GLBs and validation JSONs for all 6 looks, renders). Same rule: merge committed `a7b93d7` or wait for a clean, validated commit — never a dirty worktree.
   - **f3-water**: 10 assets, 524/524 checks, 20/20 GLBs, 31 renders — committed + pushed at `3f4bd8c` (11 commits since `0229d79`) with `decision.md`, `log.md`, `WATER_OBJECTS.md`; the pair's `log.md` records every render inspected OK and all 31 PNGs VALID. It is **not yet covered by the independent QA audit register** (`06_QA_AUDIT_REGISTER.md`) and is not merged to main; known accepted weaknesses are listed in `WATER_OBJECTS.md` §7 (statue sculpt simplicity, light limestone under the studio key, tight budgets on shipwreck/dock/lily/buoy, opaque flood water, static vegetation, no engine lighting for glow).
   - **Buildings (a1/a2/b1/b2/c1/c2)**: visual passes complete per PICKUP; remaining weaknesses are documented and accepted (LOD1 roofs as plain slabs / lighter-pink from gltfpack vertex-colour averaging, broad destroyed wall stubs, tight tri headroom on several intact/damaged states — e.g. refinery damaged 14,904/15,000, elder_hall intact 17,957/18,000, granary 14,743/15,000, watchtower damaged 17,956/18,000). No active fix worker is running at snapshot.
   - **f1/f2/f3-sky**: visual passes complete; accepted weaknesses in PICKUP/QWEN_NOTES (f1: LOD1 coarse 878–1,056 tris on rebuilt outposts, ruined_church at 29,933/30,000; f2: lair_easy blobby berms, lair_hard dense 29.2k/30k, bridge_stone_arch at 19.9k with a coarse LOD1; f3-sky: clouds clip toward white under the 2.2 studio key, planar sky objects need front-on placement, static geometry only, isle not walkable).
   - **Hard cuts untouched**: Heroes #4/#5, Boss #4 Siege Chieftain, etc. — do not scaffold.
2. **No gameplay/catalog/warmup edits on any pair branch** — verified. The only non-asset changes on any branch: transition-audio's `.gitignore` exception + `assets/tools/asset-pipeline/package.json` script. All registration and runtime work sits in the merged main tree.
3. **`.gitignore` / `.import` quirks**:
   - `aether/assets/packs/audio/*.wav` ignored except `structure_*.wav`; `packs/mobs/*.glb|png`, `packs/bosses/*.glb|png`, `Particle_FX/`, `BinbunVFX/`, `fire_rain/` ignored (recreate via `sync-packs.mjs --apply` / `sync-vfx.mjs --apply` per `.gitignore` comments). `BinbunVFX_Vol2` is tracked.
   - Every pair branch commits `.glb.import` sidecars for its GLBs; after merging into main, run `godot --headless --path aether --import` once to rebuild `.godot/imported` and generate `.wav.import` for the 11 structure WAVs. Do not commit anything from `.godot/`.
   - Validators write `validation_report.json` and `<id>_validation.json` **in place** — running them in the merged tree dirties those files; expect that and commit or restore deliberately.
   - Worktree roots contain untracked `deepseek.md` / `qwen.md` reference files — never `git add -A`, never commit them.
4. **LOD / scene quirks**: pair state scenes set only `LOD1.visibility_range_begin`; `LOD0` has no `visibility_range_end` (set it at runtime in `StructureController` or regenerate the scene writers, otherwise both LODs draw past the switch distance). Quirk: `f3-sky` scenes set `cast_shadow = 0`; `e1-dwarves` is the only pair with `visibility_range_end` on LOD1 (22–45 m). LOD1 fidelity is deliberately coarse (colour blocks, dropped shingles/cracks) — fine at 45–90 m, never inspect LOD1 up close as a regression.
5. **`sync-to-godot.mjs` foot-gun** (AGENTS rule 15): a bare run syncs every `models/**/*_lod*.glb` into `aether/assets/models/` flattened. Always pass `--file <glb>` (and `--out-dir`); pair builders already write the Godot mirror directly, so the sync tool is not needed for pair assets.
6. **Editor-open constraint**: the user's Godot editor is open on main `aether/`. Never delete `aether/.godot/`, never launch the GUI editor, use `--headless` only (except viewer PNG captures, which need a short-lived window). On file-lock errors wait 5 s, retry once, else ask the user to close the editor briefly. Workers never run Godot in the main checkout; the wiring agent runs headless imports/checks in the merged main tree per AGENTS quick commands.
7. **`f1-world-a` village hard-depends on `gate/house_01`** paths (`res://assets/models/pairs/gate/house_01/house_01_{intact,damaged,destroyed}.tscn`) — gate must merge before f1 (or at least before the village is instanced). `village_dwarf.tscn` references them by stable `res://` path, not copies.
8. **fork topology**: `pass2/f3-sky` (`b33af83`, 33 commits ahead of main) and `pass2/f3-water` (`3f4bd8c`, 11 commits since the fork) both branched from `pass2/f2-world-b` at `0229d79`; their merge-base with `main` is still `b152340` (because f2 itself forked at main). Their branches carry f2 history only up to `0229d79` — f2 later added Wave 2 up to `51610f7`. Merge **f2 first, then f3-sky, then f3-water**; both f3 branches then apply cleanly (only their own `pairs/f3-*` paths; f3-water also docs under `pairs/f3-water`). Merging either f3 branch before f2 would drag the older pre-Wave-2 f2 snapshot into main.
9. **Manifest location**: `sfx_structure_manifest.json` lives under `assets/` (outside the Godot project `aether/`); the runtime cannot read it at `res://`. Copy into `aether/data/`.
10. **AudioMixer voice budget**: 14 shared 3D voices, 45 ms per-tag throttle, ±8 % forced pitch randomisation, fixed −3 dB and no offset support in `_voice`; the recipe (§4.5) needs the tuned path and possibly a larger pool.
11. **Catalog `poi.*`, `building.*`, `compound`, `custom.*`, `vfx_extra.*` are not consumed by runtime code** — they are required by `check-catalog.mjs`/`smoke_test.gd` only. Do not assume adding a catalog role makes an asset appear in the world.
12. **`boss_colossus` catalog role** still points at `res://assets/packs/mobs/orc_male.glb` (legacy placeholder); the live titan comes from `data/bosses/ashen_colossus_kit.tres` defaults (`colossus_lod0.glb`, `scenes/boss/ashen_colossus.tscn`).

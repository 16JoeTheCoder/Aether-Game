# Execution Log — Aether-Game Code Passes

- **2026-12-29 Pass 1 + Wiring Phase A:**
  - Created `aether/scripts/player/hero_pose_bank.gd`, `aether/scripts/building/structure_controller.gd`, `aether/scripts/vfx/collapse_fx.gd`, `aether/data/sfx_structure_manifest.json`, `aether/data/structure_collapse.json`.
  - Updated `hero_rig_animator.gd`, `hero_flight_modifier.gd`, `petrel_controller.gd`, `hero_combat.gd`, `tempest_hero.gd`, `skein_hero.gd`, `net_manager.gd`, `audio_mixer.gd`, `asset_catalog.json`, `game_config.json`, `build_petrel.mjs` + rebuilt `petrel_lod{0,1,2}.glb`.
  - Verification pending via `helium-tester`.
- **2026-12-29 Passes 2–4 + Optimization/Dismember Foundation:**
  - Updated `game_types.gd`, `game_config.json`, `hero_pose_bank.gd`, `hero_camera.gd`, `hero_rig_animator.gd`, `petrel_controller.gd`, `skein_animator.gd`, `skein_hero.gd`, `audio_mixer.gd`, `visor_overlay.gd`, `main.gd`, `net_manager.gd`, `gore_pool.gd`, `vfx_manager.gd`, `ragdoll_pool.gd`, `quality.gd`.
  - Created `aether/data/beast_dismember.json`, `aether/scripts/ai/dismember_modifier.gd`, `aether/scripts/ai/dismember_pool.gd`.
  - Fixed `_phase` inheritance in `NetManager._spawn_hero()`.
- **2026-12-29 Passes 5–6:**
  - Updated `project.godot`, `AGENTS.md`, `game_config.json`, `hero_combat.gd`, `petrel_controller.gd`, `mortal_respawn.gd`, `build_manager.gd`, `lobby_controller.gd`, `hud_root.gd`, `visor_overlay.gd`, `environment_controller.gd`, `boss_base.gd`, `run_director.gd`.
  - Curated Pass 9 source copies `aether/assets/packs/bosses/trex_boss.fbx` & `mech_george.gltf` + `asset_catalog.json` (437 roles / 541 paths).
  - Created `aether/tools/survival_sim.gd` & `.tscn` (6/6 PASS).
- **2026-12-29 Passes 7–8:**
  - Created `aether/scripts/world/dwarf_ally.gd`, `aether/scripts/world/outpost_controller.gd`, `aether/scripts/ui/world_map_overlay.gd`.
  - Updated `enemy_base.gd`, `world_gen.gd`, `run_director.gd`, `environment_controller.gd`, `hud_root.gd`, `warmup.gd`, `game_config.json`.

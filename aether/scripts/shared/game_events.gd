extends Node

## Autoload: GameEvents (Frozen Phase-0 Typed Signal Bus)
## Connects Hero, JARVIS, WorldGen, Director, Boss, Compound/Building, Gore/VFX, Audio, HUD & Cutscene
## with zero circular file dependencies.

# --- Match & Phase Lifecycle ---
signal game_phase_changed(new_phase: int)
signal world_seed_ready(world_seed: int, active_mutators: Array[int])
signal run_clock_updated(elapsed_s: float, remaining_s: float)
signal desperate_last_stand_triggered()
signal victory_cutscene_started(colossus_pos: Vector3, squad_states: Array)
signal run_completed(victory: bool, summary: Dictionary)

# --- World Stability, Biomes & Weather ---
signal stability_changed(current_pct: float, tier: int)
signal herald_spawned(biome: int, world_pos: Vector3)
signal weather_anomaly_changed(weather: int, duration_s: float)
signal mission_started(mission_type: int, target_pos: Vector3, title: String)
signal mission_completed(mission_type: int, stability_restored: float, aether_reward: int)

# --- Economy, Compound & Building ---
signal shared_aether_changed(current_aether: int, delta: int)
signal compound_core_hp_changed(current_hp: float, max_hp: float)
signal build_module_placed(module_id: int, module_type: int, world_pos: Vector3, yaw_deg: float)
signal build_module_destroyed(module_id: int, world_pos: Vector3)
signal sky_drop_pod_called(peer_id: int, target_pos: Vector3, target_tier: int)
signal emergency_protocol_triggered(protocol: int, origin: Vector3)

# --- Hero, Combat, Combos & Respawn ---
signal hero_telemetry_updated(peer_id: int, hp: float, max_hp: float, energy: float, heat: float, speed_mps: float, altitude_m: float, suit_mode: int, move_state: int)
signal hero_visual_state_changed(peer_id: int, state_dict: Dictionary)
signal hero_origin_upgraded(peer_id: int, new_tier: int)
signal hero_augment_offer_opened(peer_id: int, choices: Array[int])
signal hero_augment_equipped(peer_id: int, augment_id: int)
signal hero_mortal_respawned(peer_id: int, crater_pos: Vector3)
signal hero_power_core_reclaimed(peer_id: int)
signal hero_missile_locks_updated(targets: Array[Node3D])
signal hero_battle_damage_state(peer_id: int, is_critical: bool)
signal hero_ultimate_ready_changed(peer_id: int, ready: bool, ult_name: String)
## Host only: what a hero's blow was worth, and who felled whom.
signal hero_damage_dealt(peer_id: int, amount: float, source_tag: String)
signal hero_hit_confirmed(peer_id: int, kind: int)
signal hero_knocked_out(peer_id: int, strength: float, seconds: float)
signal hero_kill_scored(peer_id: int, source_tag: String)
## A short personal surge with a clock (Odinforce). `left` 0 ends it.
signal hero_empowered_changed(peer_id: int, title: String, left: float, full: float)
signal sonic_boom_triggered(world_pos: Vector3, velocity: Vector3)
signal beam_convergence_triggered(impact_pos: Vector3, participant_count: int)
signal assemble_window_triggered(duration_s: float, peer_ids: Array[int])
signal aerial_execution_triggered(peer_id: int, victim_pos: Vector3)

# --- JARVIS Companion ---
signal jarvis_tier_upgraded(new_tier: int)
signal jarvis_toast_emitted(line: String, category: String)
signal jarvis_prism_relay_active(active: bool, world_pos: Vector3)

# --- Boss & Trauma ---
signal boss_awakened(is_ascended: bool, world_pos: Vector3)
signal boss_hp_changed(current_hp: float, max_hp: float, phase: int, plates_remaining: int)
signal boss_armor_plate_dropped(plate_id: int, world_pos: Vector3)
signal boss_roar_interrupted(world_pos: Vector3)
signal boss_collapsed(world_pos: Vector3, is_ascended: bool)

# --- Physics, Gore, Highlights, Pings & Telemetry ---
signal ragdoll_impulse_requested(target_path: NodePath, impulse: Vector3, hit_pos: Vector3)
signal wall_splat_occurred(victim_name: String, impact_pos: Vector3, impact_normal: Vector3, speed_mps: float)
signal explosive_gore_requested(payload: Dictionary)
signal prop_destroyed(chunk_id: int, instance_idx: int, world_pos: Vector3, impulse: Vector3)
signal squad_ping_received(peer_id: int, ping_type: int, world_pos: Vector3)
signal black_box_highlight_triggered(title: String, subtitle: String, hit_stop_ms: int)
signal chaos_ticker_logged(message: String)
signal profile_badge_unlocked(peer_id: int, badge_id: int)

# --- v2.1 (POST_ZIP_DELTA): Tactical Overlord Mode, Early-Rising Colossus, Wall of Shame, Telemetry ---
# Tactical Overlord Mode (D emits -> E HUD overlay, C JarvisWingman/buildings obey, B ignores eliminated peers).
signal overlord_mode_entered(peer_id: int)                       # peer is now a Tactical Overlord (eliminated during DESPERATE_LAST_STAND)
signal overlord_mode_exited(peer_id: int)
signal overlord_action_issued(peer_id: int, action: int, target_pos: Vector3, target_path: NodePath)  # action = GameTypes.OverlordAction
# Early-Rising Climbable Colossus (C RunDirector/AshenColossus -> E VFX, Main, D):
# dormant Colossus visibly rises on the Biome 4 (ASH_RIFT) horizon at colossus_early_rise.standard_rise_time_s (minute 25) — or quick_test_rise_time_s under --quick-test.
signal colossus_rising_started(world_pos: Vector3, duration_s: float)
signal colossus_early_risen(world_pos: Vector3)                  # rise finished: climbable surface anchors + sabotage-able plates active (still passive until 0% Stability)
# Friendly-fire launch tracking (C/D -> ProfileStore + E ticker): worst launch per run feeds the lobby Wall of Shame.
signal friendly_launch_recorded(culprit_peer_id: int, victim_peer_id: int, distance_m: float, impact_speed_mps: float)
signal wall_of_shame_recorded(record: Dictionary)                # GameTypes.WallOfShameRecord.to_dict(); ProfileStore stores it as `last_wall_of_shame`
signal wall_of_shame_updated(entries: Array)                     # Array[Dictionary] list after a new record is persisted
# Spectacle-Per-Minute telemetry trace (C RunDirector -> E post-run panel + user://telemetry/run_<timestamp>.json).
signal telemetry_spike_logged(tag: String, elapsed_s: float)     # run-time spectacle spike (unibeam, wall_splat, aerial_execution, plate_break, meteor, crossed_unibeam, colossus_collapse, ...)
signal run_telemetry_ready(trace: Dictionary)                    # full trace at run end (also written to disk by RunDirector)

signal terminal_requested()                                        # F at the armory pad or compound terminal: HudRoot opens the locker
signal grit_config_reloaded()                                      # GritConfig hot-reloaded res://data/grit.json

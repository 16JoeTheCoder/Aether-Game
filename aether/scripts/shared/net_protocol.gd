extends Node

## Autoload: NetProtocol (Frozen Phase-0 Server-Authoritative RPC Contract)
## Worker O3 implements authoritative handlers inside game/scripts/net/net_manager.gd
## and binds them here on startup; O1/O2/S2 call these methods directly.

signal rpc_damage_received(target_path: NodePath, payload: Dictionary)
signal rpc_build_request_received(peer_id: int, module_type: int, grid_pos: Vector3i, yaw_steps: int)
signal rpc_jarvis_upgrade_requested(peer_id: int, target_tier: int)
signal rpc_protocol_requested(peer_id: int, protocol: int, target_pos: Vector3)
signal rpc_sky_drop_requested(peer_id: int, target_pos: Vector3, target_tier: int)
signal rpc_augment_selected(peer_id: int, augment_id: int)
signal rpc_tractor_grab_requested(peer_id: int, target_path: NodePath, is_hurl: bool, velocity: Vector3)
signal rpc_super_charge_pickup_requested(peer_id: int, plate_id: int)
signal rpc_aerial_finisher_requested(peer_id: int, victim_path: NodePath)
signal rpc_assemble_requested(peer_id: int)
signal rpc_lobby_mutators_updated(mutators: Array[int])
signal rpc_cosmetic_preset_updated(peer_id: int, preset_id: int)

func is_server_authority() -> bool:
	return not multiplayer.has_multiplayer_peer() or multiplayer.is_server()

@rpc("any_peer", "call_local", "reliable")
func request_apply_damage(target_path: NodePath, payload: Dictionary) -> void:
	if not is_server_authority():
		return
	rpc_damage_received.emit(target_path, payload)

@rpc("any_peer", "call_local", "reliable")
func request_place_build_module(module_type: int, grid_pos: Vector3i, yaw_steps: int) -> void:
	if not is_server_authority():
		return
	rpc_build_request_received.emit(multiplayer.get_remote_sender_id(), module_type, grid_pos, yaw_steps)

@rpc("any_peer", "call_local", "reliable")
func upgrade_jarvis_tier(target_tier: int) -> void:
	if not is_server_authority():
		return
	rpc_jarvis_upgrade_requested.emit(multiplayer.get_remote_sender_id(), target_tier)

@rpc("any_peer", "call_local", "reliable")
func trigger_compound_protocol(protocol: int, target_pos: Vector3) -> void:
	if not is_server_authority():
		return
	rpc_protocol_requested.emit(multiplayer.get_remote_sender_id(), protocol, target_pos)

@rpc("any_peer", "call_local", "reliable")
func throw_orbital_barrage(target_pos: Vector3) -> void:
	trigger_compound_protocol(GameTypes.ProtocolType.ORBITAL_REPULSOR_BARRAGE, target_pos)

@rpc("any_peer", "call_local", "reliable")
func request_sky_drop_pod(target_pos: Vector3, target_tier: int) -> void:
	if not is_server_authority():
		return
	rpc_sky_drop_requested.emit(multiplayer.get_remote_sender_id(), target_pos, target_tier)

@rpc("authority", "call_local", "reliable")
func replicate_prop_destroy(chunk_id: int, instance_idx: int, world_pos: Vector3, impulse: Vector3) -> void:
	GameEvents.prop_destroyed.emit(chunk_id, instance_idx, world_pos, impulse)

@rpc("authority", "call_local", "reliable")
func trigger_beam_convergence(impact_pos: Vector3, participant_count: int) -> void:
	GameEvents.beam_convergence_triggered.emit(impact_pos, participant_count)

@rpc("authority", "call_local", "reliable")
func trigger_desperate_last_stand() -> void:
	GameEvents.desperate_last_stand_triggered.emit()

@rpc("any_peer", "call_local", "reliable")
func select_suit_augment(augment_id: int) -> void:
	if not is_server_authority():
		return
	rpc_augment_selected.emit(multiplayer.get_remote_sender_id(), augment_id)

@rpc("any_peer", "call_local", "unreliable_ordered")
func broadcast_squad_ping(ping_type: int, world_pos: Vector3) -> void:
	var sender_id: int = multiplayer.get_remote_sender_id()
	if sender_id == 0:
		sender_id = multiplayer.get_unique_id()
	GameEvents.squad_ping_received.emit(sender_id, ping_type, world_pos)

@rpc("any_peer", "call_local", "reliable")
func request_tractor_grab(target_path: NodePath, is_hurl: bool, velocity: Vector3) -> void:
	if not is_server_authority():
		return
	rpc_tractor_grab_requested.emit(multiplayer.get_remote_sender_id(), target_path, is_hurl, velocity)

@rpc("any_peer", "call_local", "reliable")
func pickup_super_charge_core(plate_id: int) -> void:
	if not is_server_authority():
		return
	rpc_super_charge_pickup_requested.emit(multiplayer.get_remote_sender_id(), plate_id)

@rpc("authority", "call_local", "unreliable")
func apply_ragdoll_impulse(target_path: NodePath, impulse: Vector3, hit_pos: Vector3) -> void:
	GameEvents.ragdoll_impulse_requested.emit(target_path, impulse, hit_pos)

@rpc("authority", "call_local", "unreliable")
func spawn_explosive_gore(payload: Dictionary) -> void:
	GameEvents.explosive_gore_requested.emit(payload)

@rpc("authority", "call_local", "reliable")
func unlock_profile_badge(peer_id: int, badge_id: int) -> void:
	GameEvents.profile_badge_unlocked.emit(peer_id, badge_id)

@rpc("authority", "call_local", "reliable")
func set_lobby_mutators(mutators: Array[int]) -> void:
	rpc_lobby_mutators_updated.emit(mutators)

@rpc("any_peer", "call_local", "reliable")
func set_cosmetic_preset(preset_id: int) -> void:
	var sender_id: int = multiplayer.get_remote_sender_id()
	if sender_id == 0:
		sender_id = multiplayer.get_unique_id()
	rpc_cosmetic_preset_updated.emit(sender_id, preset_id)

@rpc("any_peer", "call_local", "reliable")
func execute_aerial_finisher(victim_path: NodePath) -> void:
	if not is_server_authority():
		return
	rpc_aerial_finisher_requested.emit(multiplayer.get_remote_sender_id(), victim_path)

@rpc("any_peer", "call_local", "reliable")
func trigger_assemble_window() -> void:
	if not is_server_authority():
		return
	rpc_assemble_requested.emit(multiplayer.get_remote_sender_id())

@rpc("authority", "call_local", "unreliable_ordered")
func broadcast_chaos_ticker(message: String) -> void:
	GameEvents.chaos_ticker_logged.emit(message)

@rpc("authority", "call_local", "reliable")
func sync_player_visual_state(peer_id: int, state_dict: Dictionary) -> void:
	GameEvents.hero_visual_state_changed.emit(peer_id, state_dict)

@rpc("authority", "call_local", "reliable")
func start_victory_cutscene(colossus_pos: Vector3, squad_states: Array) -> void:
	GameEvents.victory_cutscene_started.emit(colossus_pos, squad_states)

## The host ends a lost run on every peer at once.
@rpc("authority", "call_local", "reliable")
func end_run(reason: String) -> void:
	GameEvents.run_completed.emit(false, {"reason": reason})

# --- v2.1 (POST_ZIP_DELTA): Tactical Overlord Mode & Wall of Shame ---

signal rpc_overlord_action_received(peer_id: int, action: int, target_pos: Vector3, target_path: NodePath)
signal rpc_jarvis_manual_input_received(peer_id: int, move_vec: Vector3, fire_primary: bool, fire_stasis: bool, deploy_prism: bool)
signal rpc_overlord_mode_changed(peer_id: int, active: bool)
signal rpc_wall_of_shame_synced(record: Dictionary)

@rpc("any_peer", "call_local", "reliable")
func request_overlord_action(action: int, target_pos: Vector3, target_path: NodePath = NodePath()) -> void:
	## Eliminated peer in Tactical Overlord Mode asks the host to act (GameTypes.OverlordAction:
	## FIRE_TURRET | PAINT_PYLON_LOCK | CALL_ORBITAL_BARRAGE | PILOT_JARVIS). Host validates:
	## sender is eliminated, phase is DESPERATE_LAST_STAND, tactical_overlord.* flag enabled -> emits to all peers.
	if not is_server_authority():
		return
	var sender: int = multiplayer.get_remote_sender_id()
	if sender == 0:
		sender = multiplayer.get_unique_id()
	rpc_overlord_action_received.emit(sender, action, target_pos, target_path)

@rpc("any_peer", "call_local", "unreliable_ordered")
func request_jarvis_manual_input(move_vec: Vector3, fire_primary: bool, fire_stasis: bool, deploy_prism: bool) -> void:
	## While a peer pilots JARVIS (OverlordAction.PILOT_JARVIS) it streams its input; host relays via authority replication.
	if not is_server_authority():
		return
	var sender: int = multiplayer.get_remote_sender_id()
	if sender == 0:
		sender = multiplayer.get_unique_id()
	rpc_jarvis_manual_input_received.emit(sender, move_vec, fire_primary, fire_stasis, deploy_prism)

@rpc("authority", "call_local", "reliable")
func set_overlord_mode(peer_id: int, active: bool) -> void:
	## Host-authoritative: puts peer_id into / out of Tactical Overlord Mode (emits GameEvents on every peer).
	rpc_overlord_mode_changed.emit(peer_id, active)

@rpc("authority", "call_local", "reliable")
func sync_wall_of_shame(record: Dictionary) -> void:
	## Host/distributor shares the latest Wall of Shame record (GameTypes.WallOfShameRecord.to_dict()).
	rpc_wall_of_shame_synced.emit(record)

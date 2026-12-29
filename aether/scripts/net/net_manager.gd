class_name NetManager
extends Node

## Host-authoritative spine: transport, hero spawning, damage dispatch, shared aether, upgrades,
## Tactical Overlord routing and run results. Solo play is "host with no peer".

const PORT: int = 7777
const MAX_PLAYERS: int = 5
const MOTION_INTERVAL_S: float = 0.05
const OVERLORD_CHECK_S: float = 0.25
const TURRET_PICK_RADIUS_M: float = 60.0

var _profile: ProfileStore = ProfileStore.new()
var _aether: int = 0
var _companion_tier: int = 1
var _heroes: Dictionary = {}
var _cosmetics: Dictionary = {}
var _hero_picks: Dictionary = {}
var _peer_tokens: Dictionary = {}
var _saved_leavers: Dictionary = {}
var _mutators: Array[int] = []
var _phase: int = GameTypes.GamePhase.LOBBY_DANGER_ROOM
var _overlords: Dictionary = {}
var _quick_test: bool = false
var _launched_seed: int = 0
var _victory_sent: bool = false
var _run_closed: bool = false
var _last_stand_seen: bool = false
var _core_damaged: bool = false
var _friendly_incidents: int = 0
var _stalls: int = 0
var _was_stalled: Dictionary = {}
var _carry_seconds: float = 0.0
var _throw_kills: int = 0
var _worst_launch: GameTypes.WallOfShameRecord = null
var _launch_paths: Dictionary = {}
var _motion_timer: float = 0.0
var _overlord_timer: float = 0.0


func _ready() -> void:
	add_to_group("net_manager")
	_profile.load_profile()
	_aether = int(GameConfig.num("match.starting_shared_aether", 250.0))
	NetProtocol.rpc_damage_received.connect(_on_damage_received)
	NetProtocol.rpc_build_request_received.connect(_on_build_request)
	NetProtocol.rpc_jarvis_upgrade_requested.connect(_on_companion_upgrade)
	NetProtocol.rpc_protocol_requested.connect(_on_protocol_requested)
	NetProtocol.rpc_sky_drop_requested.connect(_on_sky_drop_requested)
	NetProtocol.rpc_tractor_grab_requested.connect(_on_tractor_requested)
	NetProtocol.rpc_super_charge_pickup_requested.connect(_on_super_charge_requested)
	NetProtocol.rpc_aerial_finisher_requested.connect(_on_finisher_requested)
	NetProtocol.rpc_assemble_requested.connect(_on_assemble_requested)
	NetProtocol.rpc_augment_selected.connect(_on_augment_selected)
	NetProtocol.rpc_lobby_mutators_updated.connect(_on_mutators_updated)
	NetProtocol.rpc_cosmetic_preset_updated.connect(_on_cosmetic_updated)
	NetProtocol.rpc_overlord_action_received.connect(_on_overlord_action)
	NetProtocol.rpc_jarvis_manual_input_received.connect(_on_jarvis_manual_input)
	NetProtocol.rpc_overlord_mode_changed.connect(_on_overlord_mode_changed)
	NetProtocol.rpc_wall_of_shame_synced.connect(_on_wall_of_shame_synced)
	GameEvents.game_phase_changed.connect(_on_phase_changed)
	GameEvents.boss_collapsed.connect(_on_boss_collapsed)
	GameEvents.run_completed.connect(func(_victory: bool, _summary: Dictionary) -> void: _close_run())
	GameEvents.desperate_last_stand_triggered.connect(func() -> void: _last_stand_seen = true)
	GameEvents.compound_core_hp_changed.connect(func(hp: float, max_hp: float) -> void: _core_damaged = _core_damaged or hp < max_hp)
	GameEvents.friendly_launch_recorded.connect(_on_friendly_launch)
	GameEvents.black_box_highlight_triggered.connect(func(title: String, subtitle: String, _ms: int) -> void: _profile.add_highlight(title, subtitle))
	GameEvents.hero_telemetry_updated.connect(_on_telemetry)
	multiplayer.peer_connected.connect(_on_peer_connected)
	multiplayer.peer_disconnected.connect(_on_peer_disconnected)
	multiplayer.connected_to_server.connect(_on_connected_to_server)
	multiplayer.server_disconnected.connect(_on_server_disconnected)


func _exit_tree() -> void:
	if is_networked():
		multiplayer.multiplayer_peer.close()
		multiplayer.multiplayer_peer = OfflineMultiplayerPeer.new()


# --- Transport -----------------------------------------------------------------------------------

func ensure_solo_host() -> void:
	_profile.ensure_player_token()
	if _heroes.is_empty():
		var local_id: int = get_local_peer_id()
		_peer_tokens[local_id] = _profile.ensure_player_token()
		_spawn_hero(local_id)


func host_game(port: int = PORT, max_players: int = 5) -> void:
	var peer: ENetMultiplayerPeer = ENetMultiplayerPeer.new()
	var err: Error = peer.create_server(port, max_players - 1)
	if err != OK:
		GameEvents.chaos_ticker_logged.emit("Could not host on port %d: %s" % [port, error_string(err)])
		return
	multiplayer.multiplayer_peer = peer
	GameEvents.chaos_ticker_logged.emit("Hosting on port %d. Crew can join from their lobby." % port)


func join_game(address: String, port: int = PORT) -> void:
	var peer: ENetMultiplayerPeer = ENetMultiplayerPeer.new()
	var err: Error = peer.create_client(address, port)
	if err != OK:
		GameEvents.chaos_ticker_logged.emit("Could not join %s: %s" % [address, error_string(err)])
		return
	multiplayer.multiplayer_peer = peer


func is_networked() -> bool:
	return multiplayer.multiplayer_peer is ENetMultiplayerPeer


func is_host() -> bool:
	return NetProtocol.is_server_authority()


func get_peer_count() -> int:
	return 1 + (multiplayer.get_peers().size() if is_networked() else 0)


func get_local_peer_id() -> int:
	return multiplayer.get_unique_id() if is_networked() else 1


func get_profile_store() -> ProfileStore:
	return _profile


func _on_peer_connected(peer_id: int) -> void:
	if is_host():
		if _phase == GameTypes.GamePhase.LOBBY_DANGER_ROOM:
			_spawn_hero(peer_id)
		_rpc_hero_pick.rpc_id(peer_id, get_hero_pick(get_local_peer_id()))
		NetProtocol.set_cosmetic_preset.rpc_id(peer_id, _profile.active_cosmetic)
		_rpc_catch_up.rpc_id(peer_id, _aether, _companion_tier, _launched_seed, _mutators, _world().get_plan().to_dict() if _launched_seed != 0 else {})
		# After the seed: the joining peer has built its island by the time these arrive.
		var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
		if _launched_seed != 0 and director != null:
			director.sync_peer(peer_id)
	else:
		_spawn_hero(peer_id)


func _on_peer_disconnected(peer_id: int) -> void:
	handle_peer_leave(peer_id)


func _on_connected_to_server() -> void:
	for hero: Variant in _heroes.values():
		if is_instance_valid(hero):
			(hero as Node).free()
	_heroes.clear()
	_spawn_hero(multiplayer.get_unique_id())
	for id: int in multiplayer.get_peers():
		_spawn_hero(id)
	_rpc_register_token.rpc_id(1, _profile.ensure_player_token(), get_hero_pick(get_local_peer_id()))


func _on_server_disconnected() -> void:
	GameEvents.chaos_ticker_logged.emit("Host left the session. Run ended.")
	if _phase != GameTypes.GamePhase.LOBBY_DANGER_ROOM:
		GameEvents.run_completed.emit(false, {"reason": "host_disconnected"})
	multiplayer.multiplayer_peer = OfflineMultiplayerPeer.new()
	get_tree().reload_current_scene.call_deferred()


# --- Pass 11 Co-op: Token Leave, Rejoin, Sub-in & Post-Village-Fall Rules ------------------------

@rpc("any_peer", "call_remote", "reliable")
func _rpc_register_token(token: String, preferred_hero: int = -1) -> void:
	if not is_host():
		return
	var peer_id: int = multiplayer.get_remote_sender_id()
	var res: Dictionary = register_peer_token(peer_id, token, preferred_hero)
	if not bool(res.get("accepted", false)):
		_rpc_join_rejected.rpc_id(peer_id, str(res.get("reason", "rejected")))
		if is_networked():
			(multiplayer.multiplayer_peer as ENetMultiplayerPeer).disconnect_peer(peer_id)


@rpc("authority", "call_remote", "reliable")
func _rpc_join_rejected(reason: String) -> void:
	GameEvents.chaos_ticker_logged.emit("Could not join run: %s" % reason)


## Host-authoritative leave handler: saves hero, Mark level, position & augments against token.
## Leaving while downed counts as a death.
func handle_peer_leave(peer_id: int) -> Dictionary:
	var hero: Node3D = get_hero(peer_id)
	var token: String = str(_peer_tokens.get(peer_id, ""))
	var saved: Dictionary = {}
	if is_host() and hero != null and not token.is_empty() and _phase != GameTypes.GamePhase.LOBBY_DANGER_ROOM:
		var was_downed: bool = int(hero.call("get_movement_state")) == GameTypes.MovementState.DOWNED
		if was_downed:
			var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
			if director != null:
				director.report_hero_death(peer_id)
		var was_eliminated: bool = bool(hero.call("is_eliminated"))
		var dead_after_fall: bool = was_eliminated or (was_downed and _phase == GameTypes.GamePhase.DESPERATE_LAST_STAND)
		var augs: Array[int] = []
		if hero.has_method("get_augments"):
			augs = (hero.call("get_augments") as Array[int]).duplicate()
		saved = {
			"hero_pick": get_hero_pick(peer_id),
			"origin_tier": int(hero.call("get_origin_tier")),
			"position": hero.global_position,
			"hp": float(hero.call("get_hp")) if hero.has_method("get_hp") else 100.0,
			"augments": augs,
			"dead_after_fall": dead_after_fall,
			"slot_taken": false,
		}
		_saved_leavers[token] = saved
		Fx.ticker("%s disconnected. Their hero and gear are saved for rejoin." % get_display_name(peer_id))
	if hero != null:
		if hero.get_parent() != null:
			hero.get_parent().remove_child(hero)
		hero.queue_free()
	_heroes.erase(peer_id)
	_hero_picks.erase(peer_id)
	_peer_tokens.erase(peer_id)
	_overlords.erase(peer_id)
	return saved


## Host-authoritative join/rejoin/sub-in handler. Returns {accepted, mode, hero_pick, origin_tier, reason, dead}.
func register_peer_token(peer_id: int, token: String, preferred_hero: int = -1) -> Dictionary:
	if not is_host():
		return {"accepted": false, "reason": "not_host"}
	if _heroes.has(peer_id) and str(_peer_tokens.get(peer_id, "")) == token:
		return {"accepted": true, "mode": "already_joined", "hero_pick": get_hero_pick(peer_id), "origin_tier": int(get_hero(peer_id).call("get_origin_tier"))}
	var active_count: int = _heroes.size() - (1 if _heroes.has(peer_id) else 0)
	if active_count >= MAX_PLAYERS:
		return {"accepted": false, "reason": "room_full"}
	var village_fallen: bool = _phase == GameTypes.GamePhase.DESPERATE_LAST_STAND

	# 1. Returning leaver with matching token
	if _saved_leavers.has(token):
		var saved: Dictionary = _saved_leavers[token] as Dictionary
		var slot_taken: bool = bool(saved.get("slot_taken", false))
		var stay_dead: bool = village_fallen and bool(saved.get("dead_after_fall", false))
		if not slot_taken:
			var pick: int = int(saved.get("hero_pick", 0))
			var tier: int = int(saved.get("origin_tier", 0))
			var pos: Vector3 = saved.get("position", Vector3(5, 0.5, 3)) as Vector3
			var hp: float = float(saved.get("hp", 100.0))
			var augs: Array = saved.get("augments", []) as Array
			_saved_leavers.erase(token)
			_peer_tokens[peer_id] = token
			_hero_picks[peer_id] = pick
			_spawn_or_replace_hero(peer_id)
			var h: Node3D = get_hero(peer_id)
			if h != null:
				h.call("set_origin_tier", tier)
				h.global_position = pos
				h.reset_physics_interpolation()
				if h.has_method("debug_set_hp") and hp > 0.0:
					h.call("debug_set_hp", hp)
				for a: Variant in augs:
					h.call("grant_augment", int(a))
				if stay_dead:
					if h.has_method("vanish"):
						h.call("vanish")
					if h.has_method("get_mortal_respawn"):
						var mr: Node = h.call("get_mortal_respawn") as Node
						if mr != null:
							mr.set("_eliminated", true)
					enter_overlord_mode(peer_id)
			_rpc_apply_join_state.rpc(peer_id, pick, tier, pos, stay_dead)
			return {"accepted": true, "mode": "rejoin_restored", "hero_pick": pick, "origin_tier": tier, "position": pos, "dead": stay_dead}
		# Place was taken: treat as new player sub-in if village still stands.
		_saved_leavers.erase(token)

	# 2. New player sub-in (blocked after home village falls!)
	if village_fallen:
		return {"accepted": false, "reason": "village_fallen"}
	var chosen_pick: int = pick_available_hero(preferred_hero)
	var avg_tier: int = get_team_average_tier()
	# If this sub-in takes a leaver's hero or fills a reserved slot, mark that leaver's place taken.
	for ltok: String in _saved_leavers.keys():
		var rec: Dictionary = _saved_leavers[ltok] as Dictionary
		if not bool(rec.get("slot_taken", false)):
			var took_hero: bool = int(rec.get("hero_pick", -1)) == chosen_pick
			var slots_full: bool = active_count + 1 + _count_open_leavers() > MAX_PLAYERS
			if took_hero or slots_full:
				rec["slot_taken"] = true
				_saved_leavers[ltok] = rec
				break
	_peer_tokens[peer_id] = token
	_hero_picks[peer_id] = chosen_pick
	_spawn_or_replace_hero(peer_id)
	var sub_hero: Node3D = get_hero(peer_id)
	var spawn_pos: Vector3 = Vector3(5.0, 0.5, 3.0)
	var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
	if director != null:
		spawn_pos = director.get_nearest_respawn_point(Vector3.ZERO)
	if sub_hero != null:
		sub_hero.call("set_origin_tier", avg_tier)
		sub_hero.global_position = spawn_pos
		sub_hero.reset_physics_interpolation()
	_rpc_apply_join_state.rpc(peer_id, chosen_pick, avg_tier, spawn_pos, false)
	return {"accepted": true, "mode": "sub_in", "hero_pick": chosen_pick, "origin_tier": avg_tier, "position": spawn_pos, "dead": false}


@rpc("authority", "call_remote", "reliable")
func _rpc_apply_join_state(peer_id: int, hero_pick: int, origin_tier: int, pos: Vector3, dead: bool) -> void:
	_hero_picks[peer_id] = hero_pick
	_spawn_or_replace_hero(peer_id)
	var h: Node3D = get_hero(peer_id)
	if h != null:
		h.call("set_origin_tier", origin_tier)
		h.global_position = pos
		h.reset_physics_interpolation()
		if dead and h.has_method("vanish"):
			h.call("vanish")


func _spawn_or_replace_hero(peer_id: int) -> void:
	var old: Node3D = get_hero(peer_id)
	if old != null and old.is_inside_tree():
		old.get_parent().remove_child(old)
		old.queue_free()
	_heroes.erase(peer_id)
	_spawn_hero(peer_id)


func pick_available_hero(preferred: int = -1) -> int:
	var used: Dictionary = {}
	for id: int in _heroes.keys():
		if is_instance_valid(_heroes[id]):
			used[get_hero_pick(id)] = true
	if preferred >= 0 and preferred < Roster.hero_count() and Roster.is_hero_ready(preferred) and not used.has(preferred):
		return preferred
	for i: int in Roster.hero_count():
		if Roster.is_hero_ready(i) and not used.has(i):
			return i
	return clampi(preferred if preferred >= 0 else 0, 0, Roster.hero_count() - 1)


func get_team_average_tier() -> int:
	var total: int = 0
	var count: int = 0
	for id: int in _heroes.keys():
		var h: Node3D = get_hero(id)
		if h != null and h.has_method("get_origin_tier"):
			total += int(h.call("get_origin_tier"))
			count += 1
	return int(round(float(total) / float(maxi(1, count)))) if count > 0 else 0


func _count_open_leavers() -> int:
	var n: int = 0
	for rec: Variant in _saved_leavers.values():
		if rec is Dictionary and not bool((rec as Dictionary).get("slot_taken", false)):
			n += 1
	return n


func get_saved_leaver(token: String) -> Dictionary:
	return (_saved_leavers.get(token, {}) as Dictionary).duplicate(true)


func clear_saved_leavers() -> void:
	_saved_leavers.clear()


@rpc("authority", "call_remote", "reliable")
func _rpc_catch_up(aether: int, tier: int, launched_seed: int, mutators: Array[int], plan: Dictionary) -> void:
	_sync_aether(aether, 0)
	_mutators = mutators
	if tier > 1:
		_rpc_companion_tier(tier)
	if launched_seed != 0:
		_rpc_world(launched_seed, mutators, plan)


# --- Heroes --------------------------------------------------------------------------------------

func get_hero(peer_id: int) -> Node3D:
	var hero: Variant = _heroes.get(peer_id)
	return hero as Node3D if is_instance_valid(hero) else null


func get_local_hero() -> Node3D:
	return get_hero(get_local_peer_id())


func _spawn_hero(peer_id: int) -> void:
	if get_hero(peer_id) != null or not ResourceLoader.exists(Identity.HERO_SCENE):
		return
	var players: Node = get_node_or_null("../Entities/Players")
	if players == null:
		players = get_parent()
	var hero: Node3D = Roster.hero_scene(get_hero_pick(peer_id)).instantiate() as Node3D
	hero.name = "Hero_%d" % peer_id
	hero.call("setup", peer_id)
	hero.position = Vector3(fmod(_heroes.size() * 1.6, 6.4) - 3.0, 0.2, 7.0)
	players.add_child(hero)
	_heroes[peer_id] = hero
	if hero.has_method("set_phase"):
		hero.call("set_phase", _phase)
	hero.call("apply_cosmetic", int(_cosmetics.get(peer_id, _profile.active_cosmetic if peer_id == get_local_peer_id() else 0)))


func get_hero_pick(peer_id: int) -> int:
	return int(_hero_picks.get(peer_id, _profile.active_hero if peer_id == get_local_peer_id() else 0))


## Swaps the local player's hero. Only in the lobby, so nobody trades bodies mid-fight.
func choose_hero(index: int) -> bool:
	if _phase != GameTypes.GamePhase.LOBBY_DANGER_ROOM or not Roster.is_hero_ready(index) or index == get_hero_pick(get_local_peer_id()):
		return false
	if _profile.unlock_hero(index):
		GameEvents.black_box_highlight_triggered.emit("%s JOINS THE CREW" % Roster.hero_kit(index).display_name.to_upper(), Roster.hero_kit(index).subtitle, 0)
	_profile.active_hero = index
	_profile.save()
	_rpc_hero_pick.rpc(index)
	return true


@rpc("any_peer", "call_local", "reliable")
func _rpc_hero_pick(index: int) -> void:
	var peer_id: int = _peer(multiplayer.get_remote_sender_id())
	var before: int = get_hero_pick(peer_id) if _hero_picks.has(peer_id) else -1
	_hero_picks[peer_id] = index if Roster.is_hero_ready(index) else 0
	if before != _hero_picks[peer_id]:
		_swap_hero.call_deferred(peer_id)


func _swap_hero(peer_id: int) -> void:
	var old: Node3D = get_hero(peer_id)
	if old == null or not old.is_inside_tree():
		return
	var at: Vector3 = old.global_position
	old.get_parent().remove_child(old)
	old.queue_free()
	_heroes.erase(peer_id)
	_spawn_hero(peer_id)
	var hero: Node3D = get_hero(peer_id)
	if hero != null:
		hero.global_position = at
		hero.reset_physics_interpolation()
		Fx.pulse(hero.get_parent(), at + Vector3.UP, 2.4, Roster.hero_kit(get_hero_pick(peer_id)).emissive_color, 0.5, true)


func _physics_process(delta: float) -> void:
	_motion_timer += delta
	if _motion_timer >= MOTION_INTERVAL_S:
		_motion_timer = 0.0
		var hero: Node3D = get_local_hero()
		if is_networked() and get_peer_count() > 1 and hero != null:
			_rpc_motion.rpc(hero.call("get_motion_snapshot"))
	_overlord_timer += delta
	if _overlord_timer >= OVERLORD_CHECK_S:
		_overlord_timer = 0.0
		_check_overlords()
	var pilot: Node3D = get_local_hero()
	if pilot != null and bool(pilot.call("is_carrying_ally")):
		_carry_seconds += delta


@rpc("any_peer", "call_remote", "unreliable_ordered")
func _rpc_motion(snapshot: Array) -> void:
	var hero: Node3D = get_hero(multiplayer.get_remote_sender_id())
	if hero != null and snapshot.size() >= 7:
		hero.call("apply_motion_snapshot", snapshot)


# --- Damage --------------------------------------------------------------------------------------

func _on_damage_received(target_path: NodePath, raw: Dictionary) -> void:
	var target: Node = get_node_or_null(target_path)
	if target == null or target.is_queued_for_deletion() or not target.has_method("apply_damage"):
		return
	var payload: Dictionary = GameTypes.DamagePayload.dict_from_damage(raw)
	var source: int = int(payload["source_peer_id"])
	var is_hero: bool = target.is_in_group("heroes")
	if source > 0 and (is_hero or target.has_meta("player_built")):
		if not bool(payload["is_friendly_allowed"]):
			return
		if is_hero and int(target.call("get_peer_id")) == source:
			return
		payload["amount"] = float(payload["amount"]) * PhysicsImpactBus.friendly_fire_hp_multiplier
		# PINBALL_CHAOS is already in the impulse: PhysicsImpactBus.apply_impact doubles it before sending.
		payload["impulse"] = (payload["impulse"] as Vector3) * PhysicsImpactBus.friendly_fire_impulse_multiplier
		if is_hero:
			_friendly_incidents += 1
			_profile.record_stat("friendly_fire_incidents")
	elif source > 0 and _mutators.has(GameTypes.MutatorId.GLASS_CANNON):
		payload["amount"] = float(payload["amount"]) * GameConfig.num("mutators.GLASS_CANNON.damage_dealt_mult", 1.4)
	if is_hero and _mutators.has(GameTypes.MutatorId.GLASS_CANNON):
		payload["amount"] = float(payload["amount"]) * GameConfig.num("mutators.GLASS_CANNON.damage_taken_mult", 1.4)
	if is_hero and int(target.call("get_peer_id")) != get_local_peer_id():
		_rpc_hero_damage.rpc_id(int(target.call("get_peer_id")), payload)
		return
	target.call("apply_damage", payload)


@rpc("authority", "call_remote", "reliable")
func _rpc_hero_damage(payload: Dictionary) -> void:
	var hero: Node3D = get_local_hero()
	if hero != null:
		hero.call("apply_damage", payload)


## Called by enemies as they die.
func on_enemy_killed(tag: String) -> void:
	_profile.record_stat("kills")
	if tag == "tractor_hurl" or tag == "wall_splat":
		_throw_kills += 1


# --- Shared aether -------------------------------------------------------------------------------

func get_shared_aether() -> int:
	return _aether


func add_aether(amount: int) -> void:
	if is_host() and amount != 0:
		_push_aether(amount)


func spend_aether(amount: int) -> bool:
	if not is_host() or amount < 0 or amount > _aether:
		return false
	_push_aether(-amount)
	return true


func _push_aether(delta: int) -> void:
	_sync_aether.rpc(_aether + delta, delta)


@rpc("authority", "call_local", "reliable")
func _sync_aether(total: int, delta: int) -> void:
	_aether = total
	GameEvents.shared_aether_changed.emit(_aether, delta)


# --- Requests ------------------------------------------------------------------------------------

func _peer(peer_id: int) -> int:
	return peer_id if peer_id > 0 else get_local_peer_id()


func _on_build_request(peer_id: int, module_type: int, grid_pos: Vector3i, yaw_steps: int) -> void:
	var builder: BuildManager = _build_manager()
	var hero: Node3D = get_hero(_peer(peer_id))
	if builder == null or hero == null:
		return
	if hero.global_position.distance_to(builder.cell_to_world(grid_pos)) > 18.0:
		return
	builder.place_module(module_type, grid_pos, yaw_steps)


func _on_companion_upgrade(_peer_id: int, target_tier: int) -> void:
	if target_tier != _companion_tier + 1 or target_tier > 3:
		return
	if spend_aether(int(GameConfig.num("jarvis_companion.tier_upgrade_costs.%d" % target_tier, 9999.0))):
		_rpc_companion_tier.rpc(target_tier)


@rpc("authority", "call_local", "reliable")
func _rpc_companion_tier(tier: int) -> void:
	_companion_tier = tier
	GameEvents.jarvis_tier_upgraded.emit(tier)


func get_companion_tier() -> int:
	return _companion_tier


func _on_protocol_requested(_peer_id: int, protocol: int, target_pos: Vector3) -> void:
	var protocols: EmergencyProtocols = _protocols()
	if protocols != null:
		protocols.trigger(protocol, target_pos)


func _on_sky_drop_requested(peer_id: int, target_pos: Vector3, target_tier: int) -> void:
	if spend_aether(int(GameConfig.num("building.sky_drop_pod_cost", 180.0))):
		_rpc_spawn_sky_drop.rpc(_peer(peer_id), target_pos, clampi(target_tier, 0, 2))


@rpc("authority", "call_local", "reliable")
func _rpc_spawn_sky_drop(peer_id: int, target_pos: Vector3, tier: int) -> void:
	var pod: SkyDropPod = SkyDropPod.new()
	pod.setup(peer_id, target_pos, tier)
	_world_parent().add_child(pod)
	GameEvents.sky_drop_pod_called.emit(peer_id, target_pos, tier)


func _on_tractor_requested(peer_id: int, target_path: NodePath, is_hurl: bool, velocity: Vector3) -> void:
	var target: Node3D = get_node_or_null(target_path) as Node3D
	var hero: Node3D = get_hero(_peer(peer_id))
	if target == null or hero == null or not is_hurl or hero.global_position.distance_to(target.global_position) > 48.0:
		return
	target.set_meta("hurled_by", _peer(peer_id))
	target.set_meta("hurled_at", Time.get_ticks_msec())
	if target is RigidBody3D:
		(target as RigidBody3D).freeze = false
		(target as RigidBody3D).linear_velocity = velocity
	elif target.is_in_group("heroes"):
		var payload: GameTypes.DamagePayload = PhysicsImpactBus.make_payload(_peer(peer_id), 5.0, "fastball_toss", velocity / PhysicsImpactBus.friendly_fire_impulse_multiplier, target.global_position, Vector3.UP, true)
		PhysicsImpactBus.apply_impact(target, payload)
	else:
		PhysicsImpactBus.request_ragdoll(target, velocity, target.global_position)


func _on_super_charge_requested(peer_id: int, plate_id: int) -> void:
	_rpc_super_charge_granted.rpc(_peer(peer_id), plate_id)


@rpc("authority", "call_local", "reliable")
func _rpc_super_charge_granted(peer_id: int, plate_id: int) -> void:
	for core: Node in get_tree().get_nodes_in_group("pickups"):
		if core.get_meta("pickup_kind", "") == "super_charge_core" and int(core.get_meta("plate_id", -1)) == plate_id:
			core.queue_free()
	var hero: Node3D = get_hero(peer_id)
	if hero != null:
		hero.call("apply_super_charge")


func _on_finisher_requested(peer_id: int, victim_path: NodePath) -> void:
	var victim: Node3D = get_node_or_null(victim_path) as Node3D
	if victim == null or not victim.has_method("is_finishable") or not bool(victim.call("is_finishable")):
		return
	var payload: GameTypes.DamagePayload = PhysicsImpactBus.make_payload(_peer(peer_id), float(victim.call("get_max_hp")), "aerial_execution", Vector3.DOWN * 40.0, victim.global_position + Vector3.UP, Vector3.UP, false, true)
	PhysicsImpactBus.apply_impact(victim, payload)
	add_aether(25)


func _on_assemble_requested(_peer_id: int) -> void:
	var ids: Array[int] = []
	for id: int in _heroes.keys():
		var hero: Node3D = get_hero(id)
		if hero != null and not bool(hero.call("is_eliminated")):
			ids.append(id)
	_rpc_assemble.rpc(ids)


@rpc("authority", "call_local", "reliable")
func _rpc_assemble(ids: Array[int]) -> void:
	GameEvents.assemble_window_triggered.emit(GameConfig.num("hero_iron_man.combat.assemble_duration_s", 10.0), ids)


## NetProtocol only tells the host about a pick; remote owners need it too.
func _on_augment_selected(peer_id: int, augment_id: int) -> void:
	if is_host() and _peer(peer_id) != get_local_peer_id():
		_rpc_augment.rpc_id(_peer(peer_id), augment_id)


@rpc("authority", "call_remote", "reliable")
func _rpc_augment(augment_id: int) -> void:
	var hero: Node3D = get_local_hero()
	if hero != null:
		hero.call("grant_augment", augment_id)


func _on_mutators_updated(mutators: Array[int]) -> void:
	_mutators = mutators.duplicate()
	PhysicsImpactBus.set_active_mutators(_mutators)


func get_lobby_mutators() -> Array[int]:
	return _mutators


func _on_cosmetic_updated(peer_id: int, preset_id: int) -> void:
	var id: int = _peer(peer_id)
	_cosmetics[id] = preset_id
	if id == get_local_peer_id():
		_profile.active_cosmetic = preset_id
		_profile.save()
	var hero: Node3D = get_hero(id)
	if hero != null:
		hero.call("apply_cosmetic", preset_id)


func _world() -> WorldGenerator:
	return get_tree().get_first_node_in_group("world_generator") as WorldGenerator


# --- Run lifecycle -------------------------------------------------------------------------------

## Host only: picks the 64-bit seed, plans the island and starts the run on every peer.
func launch_run() -> void:
	if not is_host() or _launched_seed != 0:
		return
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.randomize()
	var world_seed: int = (rng.randi() << 31) | rng.randi() | 1
	_rpc_world.rpc(world_seed, _mutators, IslandPlan.make(world_seed).to_dict())


@rpc("authority", "call_local", "reliable")
func _rpc_world(world_seed: int, mutators: Array[int], plan: Dictionary) -> void:
	_launched_seed = world_seed
	_mutators = mutators.duplicate()
	PhysicsImpactBus.set_active_mutators(_mutators)
	_profile.record_stat("runs")
	_world().next_plan = IslandPlan.from_dict(plan)
	GameEvents.world_seed_ready.emit(world_seed, _mutators)


func set_quick_test(enabled: bool) -> void:
	if is_host():
		_rpc_quick_test.rpc(enabled)


@rpc("authority", "call_local", "reliable")
func _rpc_quick_test(enabled: bool) -> void:
	_quick_test = enabled
	var director: Node = get_tree().get_first_node_in_group("run_director")
	if director != null:
		director.call("set_quick_test", enabled)


func get_quick_test_armed() -> bool:
	return _quick_test


func _on_phase_changed(phase: int) -> void:
	_phase = phase
	if phase != GameTypes.GamePhase.DESPERATE_LAST_STAND and is_host():
		for id: int in _overlords.keys():
			NetProtocol.set_overlord_mode.rpc(id, false)


func _on_telemetry(peer_id: int, _hp: float, _mhp: float, _en: float, _heat: float, _spd: float, _alt: float, _mode: int, state: int) -> void:
	var stalled: bool = state == GameTypes.MovementState.ICING_STALL
	if stalled and not bool(_was_stalled.get(peer_id, false)) and peer_id == get_local_peer_id():
		_stalls += 1
		_profile.record_stat("iced_stalls")
	_was_stalled[peer_id] = stalled


func _on_boss_collapsed(world_pos: Vector3, is_ascended: bool) -> void:
	if _victory_sent or not is_host():
		return
	var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
	if director != null and (director.is_sandbox() or not director.is_won()):
		return
	_victory_sent = true
	var states: Array = []
	var alive: int = 0
	for id: int in _heroes.keys():
		var hero: Node3D = get_hero(id)
		if hero == null:
			continue
		states.append(hero.call("get_visual_state"))
		alive += 0 if bool(hero.call("is_eliminated")) else 1
	var companion: Node = get_tree().get_first_node_in_group("jarvis_wingman")
	if companion != null and bool(companion.call("is_active")):
		states.append(companion.call("get_visual_state"))
	_award_badges(is_ascended, alive)
	NetProtocol.start_victory_cutscene.rpc(world_pos, states)


func _award_badges(is_ascended: bool, alive: int) -> void:
	var earned: Array[int] = []
	if is_ascended:
		earned.append(GameTypes.BadgeId.ASCENDED_SLAYER)
	if _last_stand_seen:
		earned.append(GameTypes.BadgeId.LAST_STAND_CLUTCH)
	if not _core_damaged:
		earned.append(GameTypes.BadgeId.UNTOUCHED_COMPOUND)
	if _throw_kills >= 3:
		earned.append(GameTypes.BadgeId.FASTBALL_SPECIAL)
	if _friendly_incidents >= 10:
		earned.append(GameTypes.BadgeId.FRIENDLY_FIRE_MENACE)
	if _stalls >= 3:
		earned.append(GameTypes.BadgeId.ICED_OUT)
	if _carry_seconds >= 60.0:
		earned.append(GameTypes.BadgeId.SKY_CARRIER)
	if alive == 1 and _heroes.size() > 1:
		earned.append(GameTypes.BadgeId.LAST_HERO_STANDING)
	if _mutators.size() >= 3:
		earned.append(GameTypes.BadgeId.OVERCLOCK_MASTER)
	_rpc_badges.rpc(earned)


@rpc("authority", "call_local", "reliable")
func _rpc_badges(earned: Array[int]) -> void:
	_profile.record_stat("victories")
	for badge: int in earned:
		if not _profile.has_badge(badge):
			_profile.unlock_badge(badge)
			GameEvents.profile_badge_unlocked.emit(get_local_peer_id(), badge)


# --- Wall of Shame -------------------------------------------------------------------------------

func get_display_name(peer_id: int) -> String:
	if peer_id == Identity.COMPANION_PEER_ID:
		return Identity.COMPANION_NAME
	var title: String = Roster.hero_kit(get_hero_pick(peer_id)).display_name
	for other: int in _heroes.keys():
		if other != peer_id and get_hero_pick(other) == get_hero_pick(peer_id):
			return "%s %d" % [title, _heroes.keys().find(peer_id) + 1]
	return title


## Heroes report where a friendly hit sent them. The host keeps the worst one for the Wall of Shame.
func report_launch(culprit: int, victim: int, distance_m: float, speed: float, points: PackedVector3Array) -> void:
	if is_host():
		_rpc_launch_report(culprit, victim, distance_m, speed, points)
	else:
		_rpc_launch_report.rpc_id(1, culprit, victim, distance_m, speed, points)


@rpc("any_peer", "call_remote", "reliable")
func _rpc_launch_report(culprit: int, victim: int, distance_m: float, speed: float, points: PackedVector3Array) -> void:
	_launch_paths[victim] = points
	PhysicsImpactBus.report_friendly_launch(culprit, victim, distance_m, speed)


func _on_friendly_launch(culprit: int, victim: int, distance_m: float, speed: float) -> void:
	if distance_m < GameConfig.num("lobby.wall_of_shame_min_distance_m", 12.0):
		return
	if _worst_launch != null and _worst_launch.launch_distance_m >= distance_m:
		return
	var rec: GameTypes.WallOfShameRecord = GameTypes.WallOfShameRecord.new()
	rec.culprit_name = get_display_name(culprit)
	rec.victim_name = get_display_name(victim)
	rec.launch_distance_m = distance_m
	rec.impact_speed_mps = speed
	rec.trajectory_points = _launch_paths.get(victim, PackedVector3Array())
	if rec.trajectory_points.size() < 8:
		for i: int in 12:
			var t: float = i / 11.0
			rec.trajectory_points.append(Vector3(distance_m * t, distance_m * 1.2 * t * (1.0 - t), 0.0))
	rec.jarvis_roast = Identity.ROASTS[int(distance_m) % Identity.ROASTS.size()] % [rec.culprit_name, rec.victim_name, distance_m]
	_worst_launch = rec


func record_wall_of_shame(record: GameTypes.WallOfShameRecord) -> void:
	if is_host() and record.launch_distance_m >= GameConfig.num("lobby.wall_of_shame_min_distance_m", 12.0):
		NetProtocol.sync_wall_of_shame.rpc(record.to_dict())


func _on_wall_of_shame_synced(record: Dictionary) -> void:
	_profile.replace_wall_of_shame(record)
	GameEvents.wall_of_shame_recorded.emit(record)
	GameEvents.wall_of_shame_updated.emit([record])


func _close_run() -> void:
	if _run_closed:
		return
	_run_closed = true
	if _worst_launch != null:
		record_wall_of_shame(_worst_launch)
	_profile.save()


# --- Tactical Overlord ---------------------------------------------------------------------------

func is_peer_overlord(peer_id: int) -> bool:
	return _overlords.has(peer_id)


func enter_overlord_mode(peer_id: int) -> void:
	if is_host() and not _overlords.has(peer_id):
		NetProtocol.set_overlord_mode.rpc(peer_id, true)


func _check_overlords() -> void:
	if not is_host() or _phase != GameTypes.GamePhase.DESPERATE_LAST_STAND or not bool(GameConfig.value("tactical_overlord.enabled_in_last_stand", true)):
		return
	for id: int in _heroes.keys():
		var hero: Node3D = get_hero(id)
		if hero != null and bool(hero.call("is_eliminated")):
			enter_overlord_mode(id)


func _on_overlord_mode_changed(peer_id: int, active: bool) -> void:
	if active:
		_overlords[peer_id] = true
		GameEvents.overlord_mode_entered.emit(peer_id)
	else:
		_overlords.erase(peer_id)
		GameEvents.overlord_mode_exited.emit(peer_id)


func _on_overlord_action(peer_id: int, action: int, target_pos: Vector3, target_path: NodePath) -> void:
	if _phase != GameTypes.GamePhase.DESPERATE_LAST_STAND or not _overlords.has(peer_id):
		return
	var done: bool = false
	match action:
		GameTypes.OverlordAction.FIRE_TURRET:
			done = _allowed("can_manual_fire_turrets") and _fire_turret(target_pos, target_path)
		GameTypes.OverlordAction.PAINT_PYLON_LOCK:
			var builder: BuildManager = _build_manager()
			done = _allowed("can_paint_pylon_locks") and builder != null and builder.paint_lock_marker(target_pos) != null
		GameTypes.OverlordAction.CALL_ORBITAL_BARRAGE:
			var protocols: EmergencyProtocols = _protocols()
			done = _allowed("can_call_orbital_barrage") and protocols != null and protocols.trigger(GameTypes.ProtocolType.ORBITAL_REPULSOR_BARRAGE, target_pos)
		GameTypes.OverlordAction.PILOT_JARVIS:
			var companion: Node = get_tree().get_first_node_in_group("jarvis_wingman")
			if _allowed("can_assume_jarvis_control") and companion != null:
				companion.call("set_manual_pilot", peer_id, not bool(companion.call("is_manual_piloted")))
				done = true
	if done:
		GameEvents.overlord_action_issued.emit(peer_id, action, target_pos, target_path)


func _allowed(flag: String) -> bool:
	return bool(GameConfig.value("tactical_overlord." + flag, true))


func _fire_turret(target_pos: Vector3, target_path: NodePath) -> bool:
	var chosen: BuildModule = get_node_or_null(target_path) as BuildModule if not target_path.is_empty() else null
	var builder: BuildManager = _build_manager()
	if chosen == null and builder != null:
		var best: float = TURRET_PICK_RADIUS_M
		for turret: Node3D in builder.get_arc_turrets():
			var d: float = turret.global_position.distance_to(target_pos)
			if d < best:
				best = d
				chosen = turret as BuildModule
	return chosen != null and chosen.manual_fire(target_pos)


func _on_jarvis_manual_input(peer_id: int, move_vec: Vector3, fire: bool, stasis: bool, prism: bool) -> void:
	var companion: Node = get_tree().get_first_node_in_group("jarvis_wingman")
	if companion != null and _overlords.has(peer_id) and int(companion.call("get_pilot_peer")) == peer_id:
		companion.call("apply_pilot_input", move_vec, fire, stasis, prism)


# --- Lookups -------------------------------------------------------------------------------------

func _build_manager() -> BuildManager:
	return get_tree().get_first_node_in_group("build_manager") as BuildManager


func _protocols() -> EmergencyProtocols:
	return get_tree().get_first_node_in_group("emergency_protocols") as EmergencyProtocols


func _world_parent() -> Node:
	var world: Node = get_node_or_null("../WorldRoot")
	return world if world != null else get_parent()

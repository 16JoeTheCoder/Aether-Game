class_name NetManager
extends Node

## Host-authoritative spine: transport, hero spawning, damage dispatch, shared aether, upgrades,
## Tactical Overlord routing, run results and the saved run. Solo play is "host with no peer", a dedicated server is a
## host without a hero.

signal saved_run_found(loads: bool, about: String)
signal squad_state_changed(slots: Array[Dictionary])

const PORT: int = 7777
const MAX_PLAYERS: int = 5
## Raise it whenever peers of different builds can no longer play together.
const NET_VERSION: int = 1
const AUTOSAVE_S: float = 60.0
const REFUSALS: Dictionary = {
	"version": "your game and the server have different versions", "password": "wrong password", "room_full": "the room is full (5 players)",
	"already_in": "you are already in this game", "village_fallen": "the village has fallen, this run is nearly over", "token": "your player id is not valid",
}

## These four outlive the scene, so a new run starts with everyone still connected.
## peer -> {token, hero, cosmetic} of everyone let in, in the order they came.
static var _claims: Dictionary = {}
## Dedicated server: who has the island in front of them.
var _arrived: Dictionary = {}
static var _captain: int = 1
static var _password: String = ""
## Shown once the lobby stands again.
static var notice: String = ""
## So a player who lost the line only presses Join.
static var last_address: String = ""
const MOTION_INTERVAL_S: float = 0.05
const OVERLORD_CHECK_S: float = 0.25
const TURRET_PICK_RADIUS_M: float = 60.0

var _profile: ProfileStore = ProfileStore.new()
var _aether: int = 0
var _companion_tier: int = 1
var _heroes: Dictionary = {}
var _cosmetics: Dictionary = {}
var _hero_picks: Dictionary = {}
var _player_names: Dictionary = {}
var _ready_peers: Dictionary = {}
var _squad_snapshot: Array[Dictionary] = []
## token -> what is kept of a player: hero, Mark, refits, health, place.
var _characters: Dictionary[String, Dictionary] = {}
var _keep_line: bool = false
var _save_clock: float = 0.0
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
	if is_dedicated():
		add_child(ServerStats.new())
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
	multiplayer.connection_failed.connect(_on_connection_failed)
	(multiplayer as SceneMultiplayer).peer_authenticating.connect(_on_peer_authenticating)
	(multiplayer as SceneMultiplayer).peer_authentication_failed.connect(func(peer_id: int) -> void: _claims.erase(peer_id))
	if is_networked():
		(multiplayer as SceneMultiplayer).auth_callback = _on_auth


## Closing the window keeps the run. In _exit_tree half of the island would already be gone.
func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_CLOSE_REQUEST:
		save_run()


func _exit_tree() -> void:
	if is_networked() and not _keep_line:
		multiplayer.multiplayer_peer.close()
		multiplayer.multiplayer_peer = OfflineMultiplayerPeer.new()


# --- Transport -----------------------------------------------------------------------------------
# A peer first proves itself (password, room, version) through SceneMultiplayer's authentication: until then the engine
# drops every RPC it sends. Then it says _rpc_ready, and the host sends it the run and everyone its hero.

## Command line value: `--port=7777` or `--port 7777`.
static func option(name: String, fallback: String = "") -> String:
	var args: PackedStringArray = OS.get_cmdline_user_args() + OS.get_cmdline_args()
	for i: int in args.size():
		if args[i].begins_with(name + "="):
			return args[i].trim_prefix(name + "=")
		if args[i] == name and i + 1 < args.size() and not args[i + 1].begins_with("--"):
			return args[i + 1]
	return fallback


## `--server`: this process only hosts. It has no hero, camera or HUD, and peer 1 is not a player.
static func is_dedicated() -> bool:
	return OS.has_feature("dedicated_server") or (OS.get_cmdline_user_args() + OS.get_cmdline_args()).has("--server")


## Called by Main once the scene stands: at the start, and again after every new run with the connection still open.
func ensure_solo_host() -> void:
	if not notice.is_empty():
		GameEvents.chaos_ticker_logged.emit(notice)
		notice = ""
	if is_networked():
		if is_host():
			_set_timeouts()
			if not is_dedicated():
				_enter(1)
			_rpc_captain.rpc(_captain)
			_sleep_if_empty()
		else:
			_rpc_ready.rpc_id(1)
		return
	if is_dedicated():
		_start_server()
		return
	_captain = 1
	if _heroes.is_empty():
		var local_name: String = get_local_player_name()
		_claims = {1: {"token": _token(), "hero": _profile.active_hero, "cosmetic": _profile.active_cosmetic, "name": local_name}}
		_player_names[1] = local_name
		_ready_peers[1] = true
		_enter(1)
		_broadcast_squad_state()


func _token() -> String:
	return option("--token", _profile.ensure_player_token())


func _start_server() -> void:
	_captain = 0
	_claims = {}
	if not host_game(int(option("--port", str(PORT))), OS.get_environment("AETHER_PASSWORD") if option("--password").is_empty() else option("--password")):
		get_tree().quit(1)
		return
	var saved: Dictionary = RunSave.read()
	if not str(saved["message"]).is_empty():
		print("SERVER ", saved["message"])
	if saved["status"] == "ok":
		resume_run()
		print("SERVER resumed: ", RunSave.describe(saved["data"]))
	print("SERVER ready on UDP port %s, %s" % [option("--port", str(PORT)), "password set" if not _password.is_empty() else "NO PASSWORD"])
	_sleep_if_empty()


func host_game(port: int = PORT, password: String = "") -> bool:
	var peer: ENetMultiplayerPeer = ENetMultiplayerPeer.new()
	# A few more connections than seats, so a sixth player hears why instead of timing out.
	var err: Error = peer.create_server(port, MAX_PLAYERS + 4)
	if err != OK:
		GameEvents.chaos_ticker_logged.emit("Could not host on port %d: %s" % [port, error_string(err)])
		push_warning("Could not host on port %d: %s" % [port, error_string(err)])
		return false
	_password = password
	_use_peer(peer)
	if not is_dedicated():
		var local_name: String = get_local_player_name()
		_player_names[1] = local_name
		_ready_peers[1] = false
		if _claims.has(1):
			_claims[1]["name"] = local_name
		_broadcast_squad_state()
	GameEvents.chaos_ticker_logged.emit("Hosting on port %d. Crew can join from their lobby." % port)
	return true


func join_game(address: String, port: int = PORT, password: String = "") -> void:
	var peer: ENetMultiplayerPeer = ENetMultiplayerPeer.new()
	var parts: PackedStringArray = address.split(":")
	var err: Error = peer.create_client(parts[0], int(parts[1]) if parts.size() == 2 else port)
	if err != OK:
		GameEvents.chaos_ticker_logged.emit("Could not join %s: %s" % [address, error_string(err)])
		return
	_password = password
	last_address = address
	_use_peer(peer)
	GameEvents.chaos_ticker_logged.emit("Joining %s ..." % address)


func _use_peer(peer: ENetMultiplayerPeer) -> void:
	var api: SceneMultiplayer = multiplayer as SceneMultiplayer
	api.auth_callback = _on_auth
	api.auth_timeout = 10.0
	multiplayer.multiplayer_peer = peer


## Building the island keeps a player's game busy for seconds. That must not look like a lost connection.
func _set_timeouts() -> void:
	for id: int in multiplayer.get_peers():
		var link: ENetPacketPeer = (multiplayer.multiplayer_peer as ENetMultiplayerPeer).get_peer(id) if is_host() or id == 1 else null
		if link != null:
			link.set_timeout(64, 20000, 60000)


func is_networked() -> bool:
	return multiplayer.multiplayer_peer is ENetMultiplayerPeer


func is_host() -> bool:
	return NetProtocol.is_server_authority()


## Players in the run. A dedicated server is not one of them.
func get_peer_count() -> int:
	return maxi(1, _heroes.size())


func get_local_peer_id() -> int:
	return multiplayer.get_unique_id() if is_networked() else 1


func get_profile_store() -> ProfileStore:
	return _profile


func _on_peer_authenticating(peer_id: int) -> void:
	if peer_id == 1:
		var api: SceneMultiplayer = multiplayer as SceneMultiplayer
		var claim: Dictionary = {
			"version": NET_VERSION,
			"password": _password.sha256_text(),
			"token": _token(),
			"hero": int(option("--hero", str(_profile.active_hero))),
			"cosmetic": _profile.active_cosmetic,
			"name": get_local_player_name(),
			"squad_proto": 1,
		}
		api.send_auth(1, var_to_bytes(claim))
		api.complete_auth(1)


## Host: judges a claim. Client: the only thing a host answers here is why it said no.
func _on_auth(peer_id: int, bytes: PackedByteArray) -> void:
	var raw: Variant = bytes_to_var(bytes)
	var claim: Dictionary = raw as Dictionary if raw is Dictionary else {}
	if not is_host():
		notice = "Could not join: %s." % REFUSALS.get(claim.get("refused", ""), "the server refused")
		return
	var reason: String = judge_claim(claim)
	if reason.is_empty():
		var cname: String = _sanitize_name(str(claim.get("name", "")), peer_id)
		_claims[peer_id] = {"token": str(claim["token"]), "hero": int(claim.get("hero", 0)), "cosmetic": int(claim.get("cosmetic", 0)), "name": cname}
		_player_names[peer_id] = cname
		_ready_peers[peer_id] = false
		(multiplayer as SceneMultiplayer).complete_auth(peer_id)
		return
	_log("refused a player: %s" % reason)
	(multiplayer as SceneMultiplayer).send_auth(peer_id, var_to_bytes({"refused": reason}))
	# A moment for the answer to arrive before the line goes dead.
	await get_tree().create_timer(0.5, true).timeout
	if is_networked() and is_host():
		(multiplayer as SceneMultiplayer).disconnect_peer(peer_id)


## Why this player may not come in, or nothing.
func judge_claim(claim: Dictionary) -> String:
	var token: Variant = claim.get("token", "")
	if int(claim.get("version", 0)) != NET_VERSION:
		return "version"
	if str(claim.get("password", "")) != _password.sha256_text():
		return "password"
	if not (token is String) or (token as String).length() < 4 or (token as String).length() > 80:
		return "token"
	if _claims.values().any(func(c: Dictionary) -> bool: return c["token"] == token):
		return "already_in"
	if _claims.size() >= MAX_PLAYERS:
		return "room_full"
	if _is_fallen() and not _characters.has(token):
		return "village_fallen"
	return ""


func _on_peer_connected(_peer_id: int) -> void:
	_set_timeouts()


func _on_peer_disconnected(peer_id: int) -> void:
	handle_peer_leave(peer_id)
	if not is_host():
		return
	_claims.erase(peer_id)
	_arrived.erase(peer_id)
	_player_names.erase(peer_id)
	_ready_peers.erase(peer_id)
	if _captain == peer_id:
		_rpc_captain.rpc(1 if not is_dedicated() else (_claims.keys()[0] if not _claims.is_empty() else 0))
	_broadcast_squad_state()
	_log("player %d left, %d here" % [peer_id, _claims.size()])
	if is_dedicated() and _heroes.is_empty():
		save_run()
		# Nobody is left to see the end of a finished run: back to an empty lobby.
		if _run_closed or _is_fallen():
			start_over()
		else:
			_sleep_if_empty()


## The clock stands still while nobody is connected, and until the first one has built the island on their side. Joining
## still works: the network runs in a paused tree.
func _sleep_if_empty() -> void:
	if is_dedicated() and is_inside_tree():
		var asleep: bool = _arrived.is_empty()
		if asleep != get_tree().paused and _director() != null:
			print("SERVER %s, run clock %.1f s" % ["asleep" if asleep else "awake", _director().get_elapsed_s()])
		get_tree().paused = asleep
		Engine.max_fps = 10 if get_tree().paused else 60


func _on_connected_to_server() -> void:
	for hero: Variant in _heroes.values():
		if is_instance_valid(hero):
			(hero as Node).free()
	_heroes.clear()
	_claims = {}
	_characters.clear()
	_player_names.clear()
	_ready_peers.clear()
	_squad_snapshot.clear()
	_set_timeouts()
	_rpc_ready.rpc_id(1)


func _on_connection_failed() -> void:
	if notice.is_empty():
		notice = "Could not reach the server."
	_leave_session()


func _on_server_disconnected() -> void:
	if notice.is_empty():
		notice = "Connection to the server lost. Your hero is saved there."
	_leave_session()


func _leave_session() -> void:
	_keep_line = false
	print("NET ", notice)
	(multiplayer as SceneMultiplayer).auth_callback = Callable()
	multiplayer.multiplayer_peer = OfflineMultiplayerPeer.new()
	get_tree().paused = false
	get_tree().reload_current_scene.call_deferred()


func _log(line: String) -> void:
	if is_dedicated():
		print("SERVER ", line)


# --- Crew: join, leave, come back ----------------------------------------------------------------

## A player's game stands (first connection, or after a new run): send it everything, then show its hero to all.
@rpc("any_peer", "call_remote", "reliable")
func _rpc_ready() -> void:
	var peer_id: int = multiplayer.get_remote_sender_id()
	if not is_host() or not _claims.has(peer_id) or _heroes.has(peer_id):
		return
	if is_dedicated():
		_sleep_if_empty()
	if _captain == 0:
		_captain = peer_id
	_rpc_captain.rpc(_captain)
	_rpc_catch_up.rpc_id(peer_id, _aether, _companion_tier, _quick_test, _launched_seed, _mutators, _world().get_plan().to_dict() if _launched_seed != 0 else {})
	for id: int in _heroes:
		_rpc_enter.rpc_id(peer_id, id, _describe(id))
	_enter(peer_id)
	_broadcast_squad_state()
	# After the seed: the joining peer has built its island by the time these arrive.
	if _launched_seed != 0:
		_director().sync_peer(peer_id)
	_log("player %d is in as %s, %d here" % [peer_id, get_display_name(peer_id), _claims.size()])


## Host: gives a peer its character: its own if it was here before, else a free hero at the crew's average Mark.
func _enter(peer_id: int) -> Dictionary:
	var claim: Dictionary = _claims[peer_id]
	var who: Dictionary = (_characters.get(claim["token"], {}) as Dictionary).duplicate(true)
	var mode: String = "returned"
	if who.is_empty():
		mode = "new"
		who = {"hero": pick_available_hero(int(claim["hero"])), "tier": get_team_average_tier(), "augments": [], "hp": -1.0, "position": Vector3.INF, "dead": false}
	elif pick_available_hero(int(who["hero"])) != int(who["hero"]):
		# Somebody plays that hero now: another body, the same Mark. Refits only where the new hero can wear them.
		mode = "other_hero"
		who["hero"] = pick_available_hero(int(claim["hero"]))
		who["augments"] = (who["augments"] as Array).filter(func(id: int) -> bool: return Roster.hero_kit(int(who["hero"])).augment_pool.has(id))
		who["hp"] = -1.0
	who["dead"] = bool(who["dead"]) and _is_fallen()
	if _launched_seed != 0 and who["position"] == Vector3.INF:
		who["position"] = _director().get_nearest_respawn_point(Vector3.ZERO)
	who["cosmetic"] = int(claim["cosmetic"])
	_rpc_enter.rpc(peer_id, who)
	if who["dead"]:
		enter_overlord_mode(peer_id)
	who["mode"] = mode
	return who


@rpc("authority", "call_local", "reliable")
func _rpc_enter(peer_id: int, who: Dictionary) -> void:
	_hero_picks[peer_id] = int(who["hero"])
	_cosmetics[peer_id] = int(who["cosmetic"])
	_drop_hero(peer_id)
	_spawn_hero(peer_id)
	var hero: PetrelHero = get_hero(peer_id) as PetrelHero
	hero.set_origin_tier(int(who["tier"]))
	for id: int in who["augments"]:
		hero.grant_augment(id)
	if float(who["hp"]) > 0.0:
		hero.debug_set_hp(float(who["hp"]))
	if who["position"] != Vector3.INF:
		hero.recall_to(who["position"])
	CookedLedger.restore(peer_id, who.get("cooked", {}))
	if who["dead"]:
		hero.get_mortal_respawn().eliminate()


## What there is to keep about a player who is here.
func _describe(peer_id: int) -> Dictionary:
	var hero: PetrelHero = get_hero(peer_id) as PetrelHero
	var down: bool = hero.get_movement_state() == GameTypes.MovementState.DOWNED or hero.is_eliminated()
	return {
		"hero": get_hero_pick(peer_id), "tier": hero.get_origin_tier(), "augments": hero.get_augments().duplicate(),
		"hp": -1.0 if down else hero.get_hp(), "position": hero.global_position, "cosmetic": int(_cosmetics.get(peer_id, 0)),
		"dead": _is_fallen() and down, "cooked": CookedLedger.describe(peer_id),
	}


## The host keeps the character under the player's token. Leaving while downed counts as a death.
func handle_peer_leave(peer_id: int) -> void:
	var hero: PetrelHero = get_hero(peer_id) as PetrelHero
	if is_host() and hero != null and _claims.has(peer_id) and _launched_seed != 0:
		_characters[_claims[peer_id]["token"]] = _describe(peer_id)
		if hero.get_movement_state() == GameTypes.MovementState.DOWNED and not hero.is_eliminated():
			_director().report_hero_death(peer_id)
		Fx.ticker("%s left. Their hero is kept for their return." % get_display_name(peer_id))
	_drop_hero(peer_id)
	_hero_picks.erase(peer_id)
	_overlords.erase(peer_id)


func _drop_hero(peer_id: int) -> void:
	var hero: Node3D = get_hero(peer_id)
	_heroes.erase(peer_id)
	if hero != null:
		if hero.get_parent() != null:
			hero.get_parent().remove_child(hero)
		hero.queue_free()


func pick_available_hero(preferred: int = -1) -> int:
	var used: Array = _heroes.keys().map(func(id: int) -> int: return get_hero_pick(id))
	var free: Array = range(Roster.hero_count()).filter(func(i: int) -> bool: return Roster.is_hero_ready(i) and not used.has(i))
	return preferred if free.has(preferred) or free.is_empty() else int(free[0])


func get_team_average_tier() -> int:
	var total: float = 0.0
	for id: int in _heroes:
		total += float((get_hero(id) as PetrelHero).get_origin_tier())
	return int(round(total / maxf(1.0, _heroes.size())))


func _is_fallen() -> bool:
	return _phase == GameTypes.GamePhase.DESPERATE_LAST_STAND


func _director() -> RunDirector:
	return get_tree().get_first_node_in_group("run_director") as RunDirector


@rpc("authority", "call_remote", "reliable")
func _rpc_catch_up(aether: int, tier: int, quick: bool, launched_seed: int, mutators: Array[int], plan: Dictionary) -> void:
	_sync_aether(aether, 0)
	_mutators = mutators
	_rpc_quick_test(quick)
	if tier > 1:
		_rpc_companion_tier(tier)
	if launched_seed != 0:
		_rpc_world(launched_seed, mutators, plan)
	_rpc_arrived.rpc_id(1)


@rpc("any_peer", "call_remote", "reliable")
func _rpc_arrived() -> void:
	var peer_id: int = multiplayer.get_remote_sender_id()
	if is_host() and _claims.has(peer_id):
		_arrived[peer_id] = true
		_sleep_if_empty()


# --- Captain -------------------------------------------------------------------------------------
# The host, or on a dedicated server whoever has been here longest: picks contracts, starts, resumes and starts over.

func is_captain() -> bool:
	return _captain == get_local_peer_id()


func get_captain() -> int:
	return _captain


@rpc("authority", "call_local", "reliable")
func _rpc_captain(peer_id: int) -> void:
	if peer_id != _captain and peer_id == get_local_peer_id() and is_networked():
		GameEvents.chaos_ticker_logged.emit("You are the captain: you pick contracts and start the run.")
	_captain = peer_id


## "contracts" (Array), "quick" (bool), "launch", "launch_new", "resume" or "new_run".
func order(what: String, value: Variant = null) -> void:
	_ask_order.rpc_id(1, what, value)


@rpc("any_peer", "call_local", "reliable")
func _ask_order(what: String, value: Variant) -> void:
	if not is_host() or _peer(multiplayer.get_remote_sender_id()) != _captain:
		return
	var lobby: bool = _phase == GameTypes.GamePhase.LOBBY_DANGER_ROOM
	match what:
		"contracts":
			if lobby and value is Array:
				var picks: Array[int] = []
				for id: Variant in value:
					if id is int and id >= 0 and id < GameTypes.MutatorId.size() and not picks.has(id):
						picks.append(id)
				NetProtocol.set_lobby_mutators.rpc(picks)
		"quick":
			if lobby and value is bool:
				set_quick_test(value)
		"launch":
			request_launch()
		"launch_new":
			if lobby:
				RunSave.clear()
				launch_run()
		"resume":
			resume_run()
		"new_run":
			RunSave.clear()
			start_over()


## Host: starts, unless a saved run waits. Then the captain decides first.
func request_launch() -> void:
	if _launched_seed != 0 or _phase != GameTypes.GamePhase.LOBBY_DANGER_ROOM:
		return
	var saved: Dictionary = RunSave.read() if not _quick_test else {"status": "none"}
	if saved["status"] == "none":
		launch_run()
	else:
		_rpc_save_found.rpc_id(_captain, saved["status"] == "ok", RunSave.describe(saved["data"]) if saved["status"] == "ok" else str(saved["message"]))


@rpc("authority", "call_local", "reliable")
func _rpc_save_found(loads: bool, about: String) -> void:
	saved_run_found.emit(loads, about)


# --- Saved run -----------------------------------------------------------------------------------

func _can_save() -> bool:
	return is_host() and _launched_seed != 0 and not _run_closed and not _is_fallen() and not _quick_test and _director() != null and _director().is_running() and not _director().is_sandbox()


func _build_save_payload() -> Dictionary:
	for id: int in _heroes:
		if _claims.has(id):
			_characters[_claims[id]["token"]] = _describe(id)
	var nodes: Dictionary = {}
	for node: Node in get_tree().get_nodes_in_group("late_sync"):
		if node.has_method("get_save"):
			var state: Dictionary = node.call("get_save")
			if not state.is_empty():
				nodes[str(get_parent().get_path_to(node))] = state
	var data: Dictionary = _director().get_save()
	data.merge({"seed": _launched_seed, "plan": _world().get_plan().to_dict(), "mutators": _mutators, "aether": _aether, "companion_tier": _companion_tier, "characters": _characters, "nodes": nodes})
	return data


func save_run() -> bool:
	if not _can_save():
		return false
	return RunSave.write(_build_save_payload())


## True only in solo offline play (never co-op, never dedicated server).
func is_singleplayer_session() -> bool:
	return not is_networked() and not is_dedicated() and _heroes.size() <= 1


## Esc pause in singleplayer only: freezes clock, world sim, enemies, bosses and stability. Never pauses co-op.
func set_singleplayer_paused(paused: bool) -> bool:
	if not is_singleplayer_session():
		return false
	get_tree().paused = paused
	return true


func is_singleplayer_paused() -> bool:
	return is_singleplayer_session() and get_tree().paused


## Saves current singleplayer run to one of 10 local slots (independent of host/server `run_save`).
func save_local_slot(slot: int, slot_name: String = "") -> bool:
	if not is_singleplayer_session() or not _can_save():
		return false
	var hero_label: String = get_display_name(get_local_peer_id())
	return RunSave.write_local_slot(slot, _build_save_payload(), slot_name, hero_label)


## Loads one of the 10 singleplayer local slots (works from lobby or mid-run in singleplayer).
func load_local_slot(slot: int) -> bool:
	if not is_singleplayer_session():
		return false
	var saved: Dictionary = RunSave.read_local_slot(slot)
	if saved["status"] != "ok":
		return false
	get_tree().paused = false
	return _apply_save_payload(saved["data"] as Dictionary)


func delete_local_slot(slot: int) -> void:
	RunSave.delete_local_slot(slot)


## Host: the saved run, for everyone in the lobby.
func resume_run() -> bool:
	var saved: Dictionary = RunSave.read()
	if _launched_seed != 0 or saved["status"] != "ok":
		return false
	return _apply_save_payload(saved["data"] as Dictionary)


func _apply_save_payload(data: Dictionary) -> bool:
	_characters.clear()
	_characters.assign(data["characters"])
	var picked: Array[int] = []
	picked.assign(data["mutators"])
	var crew: Array = _heroes.keys()
	for id: int in crew:
		_drop_hero(id)
	_launched_seed = 0
	var main: Node = get_parent()
	if main != null and "_run_started" in main:
		main.set("_run_started", false)
	# An older island is brought up to date here, once, so every peer gets the same numbers.
	_rpc_world.rpc(int(data["seed"]), picked, IslandPlan.from_dict(data["plan"]).to_dict())
	_sync_aether.rpc(int(data["aether"]), 0)
	_rpc_companion_tier.rpc(int(data["companion_tier"]))
	_director().load_save(data)
	for path: String in data["nodes"]:
		var node: Node = get_parent().get_node_or_null(path)
		if node != null:
			node.call("load_save", data["nodes"][path])
		else:
			push_warning("The save names %s, which is not on this island." % path)
	for id: int in crew:
		_enter(id)
		if id != get_local_peer_id():
			_director().sync_peer(id)
	return true


## Back to the lobby with everyone still connected.
func start_over() -> void:
	if is_host():
		_run_closed = true
		_rpc_start_over.rpc()


@rpc("authority", "call_local", "reliable")
func _rpc_start_over() -> void:
	_keep_line = true
	_run_closed = true
	get_tree().paused = false
	Engine.time_scale = 1.0
	get_tree().reload_current_scene.call_deferred()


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
	var spawn_pos: Vector3 = Vector3(fmod(_heroes.size() * 1.6, 8.0) - 3.2, 0.35, 7.0)
	var world: WorldGenerator = _world()
	if world != null and world.is_generated():
		spawn_pos.y = maxf(spawn_pos.y, world.get_terrain_height_at(spawn_pos) + 0.35)
	hero.position = spawn_pos
	players.add_child(hero)
	_heroes[peer_id] = hero
	if hero.has_method("set_phase"):
		hero.call("set_phase", _phase)
	if hero.has_method("settle_on_ground"):
		hero.call("settle_on_ground", 2, false)
	else:
		hero.reset_physics_interpolation()
	hero.call("apply_cosmetic", int(_cosmetics.get(peer_id, _profile.active_cosmetic if peer_id == get_local_peer_id() else 0)))


func get_hero_pick(peer_id: int) -> int:
	return int(_hero_picks.get(peer_id, _profile.active_hero if peer_id == get_local_peer_id() else 0))


## Swaps the local player's hero. Only in the lobby, so nobody trades bodies mid-fight, and never for one in use.
func choose_hero(index: int) -> bool:
	if _phase != GameTypes.GamePhase.LOBBY_DANGER_ROOM or not Roster.is_hero_ready(index) or index == get_hero_pick(get_local_peer_id()) or pick_available_hero(index) != index:
		return false
	if _profile.unlock_hero(index):
		GameEvents.black_box_highlight_triggered.emit("%s JOINS THE CREW" % Roster.hero_kit(index).display_name.to_upper(), Roster.hero_kit(index).subtitle, 0)
	_profile.active_hero = index
	_profile.save()
	_ask_hero.rpc_id(1, index)
	return true


## Instant hero switch for Sandbox mode: works during ACTIVE_RUN, keeps position and Mark tier, never saves profile.
func sandbox_switch_hero(index: int) -> bool:
	if _director() == null or not _director().is_sandbox():
		return false
	if not Roster.is_hero_ready(index):
		return false
	var peer_id: int = get_local_peer_id()
	if index == get_hero_pick(peer_id):
		return true
	_hero_picks[peer_id] = index
	_swap_hero(peer_id)
	return true


@rpc("any_peer", "call_local", "reliable")
func _ask_hero(index: int) -> void:
	if is_host() and _phase == GameTypes.GamePhase.LOBBY_DANGER_ROOM and Roster.is_hero_ready(index) and pick_available_hero(index) == index:
		var peer_id: int = _peer(multiplayer.get_remote_sender_id())
		if _claims.has(peer_id):
			_claims[peer_id]["hero"] = index
		_rpc_hero_pick.rpc(index, peer_id)
		_broadcast_squad_state()


@rpc("authority", "call_local", "reliable")
func _rpc_hero_pick(index: int, peer_id: int = 1) -> void:
	var changed: bool = index != get_hero_pick(peer_id)
	_hero_picks[peer_id] = index
	if changed:
		_swap_hero.call_deferred(peer_id)


func _swap_hero(peer_id: int) -> void:
	var old: Node3D = get_hero(peer_id)
	if old == null or not old.is_inside_tree():
		return
	var at: Vector3 = old.global_position
	var old_tier: int = int(old.call("get_origin_tier")) if old.has_method("get_origin_tier") else 0
	_drop_hero(peer_id)
	_spawn_hero(peer_id)
	var hero: Node3D = get_hero(peer_id)
	if hero != null:
		if hero.has_method("recall_to"):
			hero.call("recall_to", at)
		else:
			hero.global_position = at
			hero.reset_physics_interpolation()
		if _director() != null and _director().is_sandbox() and hero.has_method("set_origin_tier"):
			hero.call("set_origin_tier", old_tier)
		Fx.pulse(hero.get_parent(), hero.global_position + Vector3.UP, 2.4, Roster.hero_kit(get_hero_pick(peer_id)).emissive_color, 0.5, true)


func _physics_process(delta: float) -> void:
	_save_clock += delta
	if _save_clock >= AUTOSAVE_S:
		_save_clock = 0.0
		save_run()
	_motion_timer += delta
	if _motion_timer >= MOTION_INTERVAL_S:
		_motion_timer = 0.0
		var hero: Node3D = get_local_hero()
		if is_networked() and hero != null and not multiplayer.get_peers().is_empty():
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
	# During a scene its watchers cannot be hurt, and nothing but the crew itself does damage to what they defend.
	if CutsceneDirector.is_shielded(int(target.call("get_peer_id"))) if is_hero else (source <= 0 and CutsceneDirector.is_holding() and not target.is_in_group("enemies") and not target.is_in_group("boss")):
		return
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
	elif source > 0:
		# Stage 3 "helplessness that scales": larger squads deal progressively less damage per hero.
		payload["amount"] = float(payload["amount"]) * EnemyBase._player_scaling("hero_damage_mult")
		if _mutators.has(GameTypes.MutatorId.GLASS_CANNON):
			payload["amount"] = float(payload["amount"]) * GameConfig.num("mutators.GLASS_CANNON.damage_dealt_mult", 1.4)
	if is_hero and source <= 0:
		payload["amount"] = float(payload["amount"]) * EnemyBase._player_scaling("hero_damage_taken_mult")
	if is_hero and _mutators.has(GameTypes.MutatorId.GLASS_CANNON):
		payload["amount"] = float(payload["amount"]) * GameConfig.num("mutators.GLASS_CANNON.damage_taken_mult", 1.4)
	if source > 0 and not is_hero and CookedLedger.lacks(source, CookedLedger.Plate.PAULDRON):
		payload["amount"] = float(payload["amount"]) * GameConfig.num("cooked.no_pauldron_damage", 0.85)
	var striker: PetrelHero = _heroes.get(source) as PetrelHero if source > 0 and not is_hero else null
	if striker != null:
		payload["amount"] = float(payload["amount"]) * striker.get_combat().damage_dealt_mult()
	if is_hero:
		payload["amount"] = float(payload["amount"]) * (target as PetrelHero).get_combat().damage_taken_mult()
	if is_hero and CookedLedger.me() != null:
		CookedLedger.me().host_hit(target as PetrelHero, payload)
	if is_hero and int(target.call("get_peer_id")) != get_local_peer_id():
		_rpc_hero_damage.rpc_id(int(target.call("get_peer_id")), payload)
		return
	target.call("apply_damage", payload)
	if striker != null and (target.is_in_group("enemies") or target.is_in_group("boss")):
		GameEvents.hero_damage_dealt.emit(source, float(payload["amount"]), str(payload["source_tag"]))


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
		CookedLedger.count(_peer(peer_id), "fastballs")
		CookedLedger.count((target as PetrelHero).get_peer_id(), "missile")
		VoicePlayer.hero(_peer(peer_id), "fastball_throw")
		VoicePlayer.hero((target as PetrelHero).get_peer_id(), "fastball_ride")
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
	if is_host():
		_broadcast_squad_state()


# --- Squad Lobby State (Stage 2) -----------------------------------------------------------------

static func _sanitize_name(raw: String, peer_id: int) -> String:
	var cleaned: String = raw.strip_edges().left(20)
	return cleaned if not cleaned.is_empty() else "Pilot %d" % peer_id


func get_local_player_name() -> String:
	var cli: String = option("--name", "").strip_edges().left(20)
	if not cli.is_empty():
		return cli
	if not _profile.player_name.is_empty():
		return _profile.player_name
	return "Pilot"


func set_player_name(raw_name: String) -> void:
	var cleaned: String = _sanitize_name(raw_name, get_local_peer_id())
	_profile.player_name = cleaned
	_profile.save()
	if is_networked():
		_ask_squad_name.rpc_id(1, cleaned)
	else:
		_player_names[1] = cleaned
		if _claims.has(1):
			_claims[1]["name"] = cleaned
		_broadcast_squad_state()


func set_squad_ready(ready: bool) -> void:
	if is_networked():
		_ask_squad_ready.rpc_id(1, ready)
	else:
		_ready_peers[1] = ready
		_broadcast_squad_state()


func is_peer_ready(peer_id: int) -> bool:
	for slot: Dictionary in get_squad_slots():
		if bool(slot.get("occupied", false)) and int(slot.get("peer_id", 0)) == peer_id:
			return bool(slot.get("ready", false))
	return bool(_ready_peers.get(peer_id, false))


func get_ready_counts() -> Dictionary:
	var total: int = 0
	var ready_n: int = 0
	for slot: Dictionary in get_squad_slots():
		if bool(slot.get("occupied", false)):
			total += 1
			if bool(slot.get("ready", false)):
				ready_n += 1
	return {"ready": ready_n, "total": total}


func are_all_ready() -> bool:
	var counts: Dictionary = get_ready_counts()
	return int(counts["total"]) > 0 and int(counts["ready"]) == int(counts["total"])


func deploy_squad() -> bool:
	if _phase != GameTypes.GamePhase.LOBBY_DANGER_ROOM or _launched_seed != 0:
		return false
	if is_networked():
		if not is_captain():
			return false
		order("launch")
		return true
	launch_run()
	return true


## Always returns 5 ordered slots. Dedicated server peer 1 is never placed in a slot.
## Falls back cleanly to _heroes/_hero_picks/_captain when connected to an older server build.
func get_squad_slots() -> Array[Dictionary]:
	if not _squad_snapshot.is_empty():
		var local_id: int = get_local_peer_id()
		var out: Array[Dictionary] = []
		for item: Dictionary in _squad_snapshot:
			var copy: Dictionary = item.duplicate(true)
			copy["is_local"] = bool(copy.get("occupied", false)) and int(copy.get("peer_id", 0)) == local_id
			out.append(copy)
		return out
	return _build_squad_slots()


func _build_squad_slots() -> Array[Dictionary]:
	var peer_ids: Array[int] = []
	for raw_id: Variant in _claims.keys():
		var pid: int = int(raw_id)
		if is_dedicated() and pid == 1:
			continue
		if not peer_ids.has(pid):
			peer_ids.append(pid)
	for raw_id: Variant in _heroes.keys():
		var pid: int = int(raw_id)
		if is_dedicated() and pid == 1:
			continue
		if not peer_ids.has(pid):
			peer_ids.append(pid)
	if peer_ids.is_empty() and not is_dedicated() and not is_networked():
		peer_ids.append(1)
	var local_id: int = get_local_peer_id()
	var slots: Array[Dictionary] = []
	for i: int in MAX_PLAYERS:
		if i < peer_ids.size():
			var pid: int = peer_ids[i]
			var hero_idx: int = clampi(get_hero_pick(pid), 0, maxi(0, Roster.hero_count() - 1))
			var default_name: String = Roster.hero_kit(hero_idx).display_name
			var pname: String = str(_player_names.get(pid, ""))
			if pname.is_empty() and _claims.has(pid):
				pname = str((_claims[pid] as Dictionary).get("name", ""))
			if pname.is_empty():
				pname = get_local_player_name() if pid == local_id else default_name
			var is_ready_val: bool = bool(_ready_peers.get(pid, not is_networked()))
			slots.append({
				"slot_index": i,
				"occupied": true,
				"peer_id": pid,
				"name": pname,
				"hero": hero_idx,
				"hero_name": default_name,
				"color_idx": i,
				"is_host": pid == _captain,
				"ready": is_ready_val,
				"is_local": pid == local_id,
			})
		else:
			slots.append({
				"slot_index": i,
				"occupied": false,
				"peer_id": 0,
				"name": "",
				"hero": -1,
				"hero_name": "",
				"color_idx": i,
				"is_host": false,
				"ready": false,
				"is_local": false,
			})
	return slots


func _broadcast_squad_state() -> void:
	var slots: Array[Dictionary] = _build_squad_slots()
	if is_networked() and is_host():
		_rpc_squad_state.rpc(slots)
	else:
		_squad_snapshot = slots
		squad_state_changed.emit(get_squad_slots())


@rpc("any_peer", "call_local", "reliable")
func _ask_squad_ready(ready: bool) -> void:
	if not is_host():
		return
	var peer_id: int = _peer(multiplayer.get_remote_sender_id())
	if is_dedicated() and peer_id == 1:
		return
	_ready_peers[peer_id] = ready
	_broadcast_squad_state()


@rpc("any_peer", "call_local", "reliable")
func _ask_squad_name(raw_name: String) -> void:
	if not is_host():
		return
	var peer_id: int = _peer(multiplayer.get_remote_sender_id())
	if is_dedicated() and peer_id == 1:
		return
	var cleaned: String = _sanitize_name(raw_name, peer_id)
	_player_names[peer_id] = cleaned
	if _claims.has(peer_id):
		_claims[peer_id]["name"] = cleaned
	_broadcast_squad_state()


@rpc("authority", "call_local", "reliable")
func _rpc_squad_state(slots: Array) -> void:
	_squad_snapshot.clear()
	for entry: Variant in slots:
		if entry is Dictionary:
			_squad_snapshot.append((entry as Dictionary).duplicate(true))
	squad_state_changed.emit(get_squad_slots())


func get_lobby_mutators() -> Array[int]:
	return _mutators


func _on_cosmetic_updated(peer_id: int, preset_id: int) -> void:
	var id: int = _peer(peer_id)
	_cosmetics[id] = preset_id
	if _claims.has(id):
		_claims[id]["cosmetic"] = preset_id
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
	var plan: IslandPlan = IslandPlan.make(world_seed)
	_rpc_world.rpc(world_seed, _mutators, plan.to_dict())
	if not _quick_test:
		_director().show_scene("opening", {"island": "Island %s" % String.num_uint64(world_seed, 36).right(5).to_upper(), "about": plan.describe()})


@rpc("authority", "call_local", "reliable")
func _rpc_world(world_seed: int, mutators: Array[int], plan: Dictionary) -> void:
	_launched_seed = world_seed
	_mutators = mutators.duplicate()
	PhysicsImpactBus.set_active_mutators(_mutators)
	_profile.record_stat("runs")
	_log("run started, island %d" % world_seed)
	_world().next_plan = IslandPlan.from_dict(plan)
	GameEvents.world_seed_ready.emit(world_seed, _mutators)
	_log("layout hash %d" % _world().layout_hash())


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
	# Once the village has fallen there is no way back into this run.
	if _is_fallen() and _launched_seed != 0 and is_host() and not _quick_test:
		RunSave.clear()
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
	_log("run over")
	if _launched_seed != 0 and is_host() and not _quick_test:
		RunSave.clear()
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

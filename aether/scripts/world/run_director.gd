class_name RunDirector
extends Node3D

## Paces a run: the clock, world stability, mobs, heralds, missions, weather, raids and the Colossus.
## The host decides; spawns, clock and mission markers are mirrored to every peer.

## A saved (or joined) run's ledger has arrived.
signal run_restored

const SPAWN_INTERVAL_S: float = 4.8
const MOB_CAP: int = 12
const DESPAWN_M: float = 170.0
const SYNC_S: float = 0.1
const MISSION_SECONDS: Array[float] = [90.0, 150.0, 120.0, 90.0, 120.0]
const MISSION_TITLES: Array[String] = ["Siphon Spire: hold the shrine", "Unstable Relic: bring it home", "Colossus Hunt: break the pack", "Siege: defend the beacon", "Aether Meteor: harvest the crater"]
const MISSION_AETHER: Array[int] = [80, 120, 110, 130, 160]
const STANDARD: int = GameTypes.EnemyGimmickType.STANDARD

var _running: bool = false
var _quick: bool = false
## Clock, stability, beast stage and beaten bosses live here; the director only acts on them.
var rules: RunRules = RunRules.new()
var _clock_emit: float = 0.0
var _discover_clock: float = 0.0
var _tier: int = GameTypes.StabilityTier.GOLDEN_MYTHIC
var _sent_stability: float = 100.0
var _mutators: Array[int] = []
var _phase: int = GameTypes.GamePhase.LOBBY_DANGER_ROOM
var _heralds_called: Dictionary = {}
var _heralds_slain: int = 0
var _catalysts: Dictionary = {}
var _force_maxed: bool = false
var _bosses: Array[BossBase] = []
var _sandbox: bool = false
var _enemies: Dictionary = {}
var _next_id: int = 1
var _spawn_clock: float = 0.0
var _sync_clock: float = 0.0
var _weather: int = GameTypes.RiftWeatherType.CLEAR
var _weather_left: float = 0.0
var _weather_clock: float = 0.0
var _bolt_clock: float = 0.0
var _hunter_clock: float = 0.0
var _raid_cd: float = 90.0
var _high_time: float = 0.0
var _mission: int = -1
var _mission_left: float = 0.0
var _mission_next: float = 40.0
var _mission_at: Vector3 = Vector3.ZERO
var _mission_progress: float = 0.0
var _mission_foes: int = 0
var _mission_marker: Node3D
var _relic: RigidBody3D
var _meteor_clock: float = 0.0
var _meteor_due: float = 540.0
var _converge_ready_ms: int = 0
var _low_pockets: bool = false
var _introduced: Dictionary[StringName, bool] = {}

var _spikes: Array[Dictionary] = []
var _gaps: Array[float] = []
var _flight_frames: int = 0
var _frames: int = 0
var _splats: Array[Dictionary] = []
var _multi_splats: int = 0
var _launches: int = 0
var _slope: Array[float] = []
var _slope_clock: float = 0.0
var _trace_written: bool = false
var _reclaimed_outposts: Dictionary = {}
var _respawn_points: Array[Vector3] = [Vector3(5.0, 0.3, 3.0)]
var _last_threat_kill_s: float = 0.0
var _mine_clock: float = 0.0
var _active_raid: bool = false
var _raid_warning_left: float = 0.0
var _raid_target_pos: Vector3 = Vector3.ZERO
## Addendum 2D: exactly one red vertical beacon in the sky for the single active/marching boss.
var _boss_beacon: Node3D
var _boss_beacon_pos: Vector3 = Vector3.INF


func _ready() -> void:
	add_to_group("run_director")
	GameEvents.game_phase_changed.connect(func(phase: int) -> void: _phase = phase)
	GameEvents.hero_telemetry_updated.connect(_on_telemetry)
	GameEvents.wall_splat_occurred.connect(_on_wall_splat)
	GameEvents.friendly_launch_recorded.connect(_on_friendly_launch)
	GameEvents.run_completed.connect(func(_v: bool, _s: Dictionary) -> void: _finish())


# --- API -----------------------------------------------------------------------------------------

func _timing(quick_key: String, standard_path: String, fallback: float) -> float:
	return GameConfig.num("quick_test_pacing." + quick_key, fallback) if _quick else GameConfig.num(standard_path, fallback)


func set_quick_test(enabled: bool) -> void:
	_quick = enabled
	rules.quick = enabled


func is_quick_test() -> bool:
	return _quick


## Test world: nothing spawns, drains or ends on its own.
func set_sandbox(enabled: bool) -> void:
	_sandbox = enabled


func is_sandbox() -> bool:
	return _sandbox


func get_run_duration_s() -> float:
	return rules.duration_s()


func get_contract_multiplier() -> float:
	return RunRules.contract_multiplier(_mutators)


func get_beast_stage() -> int:
	return rules.beast_stage


func _safe_respawn_pos(at: Vector3) -> Vector3:
	var world: WorldGenerator = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
	var min_y: float = 0.35
	if world != null and world.is_generated():
		min_y = world.get_terrain_height_at(at) + 0.35
	return Vector3(at.x, maxf(at.y, min_y), at.z)


func get_nearest_respawn_point(from_pos: Vector3) -> Vector3:
	var best: Vector3 = Vector3(5.0, 0.35, 3.0)
	var best_d: float = from_pos.distance_squared_to(best)
	for p: Vector3 in _respawn_points:
		var d: float = from_pos.distance_squared_to(p)
		if d < best_d:
			best_d = d
			best = p
	return _safe_respawn_pos(best)


func register_respawn_point(at: Vector3) -> void:
	var safe: Vector3 = _safe_respawn_pos(at)
	for p: Vector3 in _respawn_points:
		if p.distance_to(safe) < 4.0:
			return
	_respawn_points.append(safe)


func unregister_respawn_point(at: Vector3) -> void:
	_respawn_points = _respawn_points.filter(func(p: Vector3) -> bool: return p.distance_to(at) >= 4.0)
	if _respawn_points.is_empty():
		_respawn_points.append(Vector3(5.0, 0.3, 3.0))


func apply_mutators(mutators: Array[int]) -> void:
	_mutators = mutators.duplicate()
	PhysicsImpactBus.set_active_mutators(_mutators)


func get_active_mutators() -> Array[int]:
	return _mutators


func start_run() -> void:
	_running = true
	rules = RunRules.new()
	rules.start(_quick, _mutators)
	_roll_meteor()
	if NetProtocol.is_server_authority():
		_apply_stability(rules.stability, true)


func is_running() -> bool:
	return _running


func get_elapsed_s() -> float:
	return rules.elapsed_s


func get_stability() -> float:
	return rules.stability


## Without the ones already removed: a freed boss cannot even be handed to a typed function.
func _standing() -> Array[BossBase]:
	_bosses = _bosses.filter(func(b: Variant) -> bool: return is_instance_valid(b))
	return _bosses


## True while a boss is up. Missions, meteors and void hunters wait until it is over.
func is_boss_alive() -> bool:
	return _standing().any(func(b: BossBase) -> bool: return b.is_fighting())


func get_boss() -> BossBase:
	for boss: BossBase in _bosses:
		if is_instance_valid(boss) and not boss.is_down():
			return boss
	return get_newest_boss()


func get_newest_boss() -> BossBase:
	return _bosses[-1] if not _bosses.is_empty() and is_instance_valid(_bosses[-1]) else null


## World position of the single active/marching boss red beacon, or Vector3.INF when no boss is awake.
func get_active_boss_beacon_pos() -> Vector3:
	return _boss_beacon_pos


func _pick_beacon_boss() -> BossBase:
	var best: BossBase = null
	var best_d2: float = INF
	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	var ref_pos: Vector3 = net.get_local_hero().global_position if (net != null and net.get_local_hero() != null) else Vector3.ZERO
	for boss: BossBase in _standing():
		if boss.is_down() or not boss.is_fighting():
			continue
		var d2: float = boss.global_position.distance_squared_to(ref_pos)
		if d2 < best_d2:
			best_d2 = d2
			best = boss
	return best


func _ensure_boss_beacon() -> void:
	if _boss_beacon != null or NetManager.is_dedicated() or DisplayServer.get_name() == "headless":
		return
	var root: Node3D = Node3D.new()
	root.name = "ActiveBossRedBeacon"
	var beam_mat: ShaderMaterial = ShaderMaterial.new()
	var sh: Shader = load("res://assets/shaders/ping_beam.gdshader") as Shader
	if sh != null:
		beam_mat.shader = sh
		beam_mat.set_shader_parameter("tint", Color(1.0, 0.14, 0.1))
		beam_mat.set_shader_parameter("strength", 0.92)
	var tube: CylinderMesh = CylinderMesh.new()
	tube.top_radius = 1.6
	tube.bottom_radius = 2.4
	tube.height = 680.0
	tube.cap_top = false
	tube.cap_bottom = false
	var beam: MeshInstance3D = Fx.mesh(tube, beam_mat if sh != null else Fx.glow(Color(1.0, 0.14, 0.1), 3.0, 0.5))
	beam.name = "Beam"
	beam.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	beam.position.y = 340.0
	root.add_child(beam)
	var ring: MeshInstance3D = Fx.mesh(Fx.ring(14.0, 0.65), Fx.glow(Color(1.0, 0.14, 0.1), 3.5, 0.7))
	ring.name = "Ring"
	ring.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	ring.position.y = 0.6
	root.add_child(ring)
	root.visible = false
	add_child(root)
	_boss_beacon = root


func _update_boss_beacon() -> void:
	var active: BossBase = _pick_beacon_boss()
	if active == null:
		_boss_beacon_pos = Vector3.INF
		if _boss_beacon != null:
			_boss_beacon.visible = false
		return
	_boss_beacon_pos = active.global_position
	_ensure_boss_beacon()
	if _boss_beacon == null:
		return
	_boss_beacon.visible = not CutsceneDirector.is_playing()
	_boss_beacon.global_position = _boss_beacon_pos
	var cam: Camera3D = get_viewport().get_camera_3d()
	if cam != null:
		var far: float = Vector2(cam.global_position.x - _boss_beacon_pos.x, cam.global_position.z - _boss_beacon_pos.z).length()
		var pillar: MeshInstance3D = _boss_beacon.get_node_or_null("Beam") as MeshInstance3D
		if pillar != null:
			var wide: float = clampf(far / 75.0, 1.0, 6.0)
			pillar.scale = Vector3(wide, 1.0, wide)


func _process(_delta: float) -> void:
	_update_boss_beacon()


## [name, health ratio] of a second titan that is up at the same time, or empty.
func get_second_boss_line() -> Array:
	var up: Array[BossBase] = _standing().filter(func(b: BossBase) -> bool: return not b.is_down())
	return [up[1].get_display_name(), up[1].get_hp() / maxf(1.0, up[1].get_max_hp())] if up.size() > 1 else []


# --- Beaten bosses -------------------------------------------------------------------------------

func is_won() -> bool:
	return rules.is_won()


func is_boss_beaten(id: StringName) -> bool:
	return rules.is_beaten(id)


func is_boss_locked(id: StringName) -> bool:
	return rules.is_locked(id)


func get_boss_by_id(id: StringName) -> BossBase:
	for boss: BossBase in _bosses:
		if is_instance_valid(boss) and not boss.is_queued_for_deletion() and boss.get_kit().boss_id == id:
			return boss
	return null


## Host: the boss that fell reports itself, so two bosses at once can never swap their credit.
func on_boss_beaten(boss: BossBase) -> void:
	var id: StringName = boss.get_kit().boss_id
	if not NetProtocol.is_server_authority() or not rules.mark_beaten(id):
		return
	_rpc_ledger.rpc(rules.beaten, rules.found)
	var tool_id: String = _tool_for_boss(id)
	if not tool_id.is_empty():
		_rpc_boss_tool.rpc(tool_id, boss.get_display_name())
	restore_stability(GameConfig.num("survival.boss_kill_stability", 20.0), "boss")
	if _world() != null:
		_world().rebuild_ruins()
	var net: NetManager = _net()
	if net != null:
		net.add_aether(int(round(GameConfig.num("survival.boss_kill_aether", 350.0) * get_contract_multiplier())))
	_last_threat_kill_s = rules.elapsed_s
	show_scene("boss_death_final" if is_won() else "boss_death", {"boss": id, "at": boss.global_position, "name": boss.get_display_name()})
	if is_won():
		_running = _sandbox
	elif rules.unbeaten().is_empty():
		show_scene("final_lair", {"name": _boss_name(RunRules.FINAL_BOSS)})
		Fx.ticker("Seven down. The %s stirs in its lair: challenge it to end this." % _boss_name(RunRules.FINAL_BOSS))
	else:
		Fx.ticker("%s is beaten. %d more before the last lair opens." % [boss.get_display_name(), rules.unbeaten().size()])


@rpc("authority", "call_local", "reliable")
func _rpc_ledger(ids: Array[StringName], met: Array[StringName]) -> void:
	rules.beaten = ids.duplicate()
	rules.found = met.duplicate()
	_grow_island(false)


## The settlements get bigger with every boss that falls.
func _grow_island(instant: bool) -> void:
	var world: WorldGenerator = _world()
	if world != null and world.is_generated():
		world.grow(rules.beaten.size(), instant)
		world.raise_trophies(rules.beaten)


func is_boss_found(id: StringName) -> bool:
	return rules.found.has(id) or rules.is_beaten(id) or get_boss_by_id(id) != null


## Host, once a second: a lair somebody comes near, or a boss that is up, is known to the whole crew from then on.
func _watch_discovery() -> void:
	var reach: float = GameConfig.num("world.lair_discover_m", 110.0)
	for lair: Dictionary in _world().get_lairs():
		var id: StringName = lair["id"]
		if rules.found.has(id):
			continue
		if get_boss_by_id(id) != null or _heroes().any(func(h: Node3D) -> bool: return h.global_position.distance_to(lair["pos"]) < reach):
			rules.found.append(id)
			_rpc_ledger.rpc(rules.beaten, rules.found)
			_rpc_found.rpc(_boss_name(id))


@rpc("authority", "call_local", "reliable")
func _rpc_found(boss_name: String) -> void:
	Fx.ticker("Lair found: %s" % boss_name)


static func _boss_name(id: StringName) -> String:
	return Roster.boss_kits()[Roster.boss_index(id)].display_name


static func _tool_for_boss(boss_id: StringName) -> String:
	match boss_id:
		&"HIVE_LORD":
			return "storm_grapple"
		&"RIFT_ARCHON":
			return "prism_lens"
		&"ASHEN_COLOSSUS":
			return "titan_core"
	return ""


## Tools earned so far, for heroes that join or come back later.
func get_boss_tools() -> Array[String]:
	var out: Array[String] = []
	for id: StringName in rules.beaten:
		if not _tool_for_boss(id).is_empty():
			out.append(_tool_for_boss(id))
	return out


@rpc("authority", "call_local", "reliable")
func _rpc_boss_tool(tool_id: String, boss_name: String) -> void:
	for node: Node in get_tree().get_nodes_in_group("heroes"):
		(node as PetrelHero).get_combat().grant_boss_tool(tool_id)
	var label: String = {"storm_grapple": "Storm-Core Grapple (+35% melee lunge reach)", "prism_lens": "Prism Anti-Armor Lens (+35% plate break)", "titan_core": "Titan Core Overcharge (+25% reactor)"}.get(tool_id, tool_id)
	Fx.ticker("%s defeated! Unlocked %s." % [boss_name, label])


func get_marching_bosses() -> Array[BossBase]:
	return _standing().filter(func(b: BossBase) -> bool: return b.is_marching_on_settlement())


# --- Neglect -------------------------------------------------------------------------------------

## A quarter of an hour without a boss fight and one of them comes to the village by itself.
func _watch_neglect() -> void:
	if is_boss_alive() or not rules.is_neglect_due():
		return
	var pool: Array[StringName] = rules.unbeaten()
	pool.shuffle()
	var count: int = rules.neglect_count()
	rules.quiet_s = 0.0
	for id: StringName in pool.slice(0, count):
		var boss: BossBase = _wake(id, get_lair_position(id), is_maxed_run(), GameConfig.num("mutators.DOUBLE_FEATURE.boss_hp_mult", 0.7) if count > 1 else 1.0)
		_introduce(boss)
		boss.begin_settlement_march(Vector3.ZERO)
		Fx.ticker("%s grew tired of waiting. It is walking to the village: cut it off!" % boss.get_display_name())


## All four biome catalysts, or four heralds down: the ascended ending.
func is_maxed_run() -> bool:
	return _force_maxed or _catalysts.size() >= 4 or _heralds_slain >= 4


func set_maxed_run(maxed: bool) -> void:
	_force_maxed = maxed


func get_enemy_count() -> int:
	return _enemies.size()


func get_weather() -> int:
	return _weather


func get_lock_range_mult() -> float:
	return GameConfig.num("stability_and_director.weather_effects.DENSE_ASH_FOG.long_range_lock_mult", 0.55) if _weather == GameTypes.RiftWeatherType.DENSE_ASH_FOG else 1.0


# --- Stability -----------------------------------------------------------------------------------

func drain_stability(amount: float) -> void:
	if not NetProtocol.is_server_authority():
		_rpc_drain.rpc_id(1, amount)
		return
	if _running and not is_won():
		_change_stability(func() -> void: rules.drain(amount))


## Returns what was really gained (see RunRules.restore).
func restore_stability(amount: float, source: String = "generic") -> float:
	if not NetProtocol.is_server_authority():
		return 0.0
	var gained: Array[float] = [0.0]
	_change_stability(func() -> void: gained[0] = rules.restore(amount, source))
	return gained[0]


## Death costs stability and part of the shared stash, at most once a minute.
func report_hero_death(_peer_id: int) -> void:
	if not NetProtocol.is_server_authority():
		_rpc_report_death.rpc_id(1, _peer_id)
		return
	CookedLedger.count(_peer_id, "deaths")
	var net: NetManager = _net()
	var players: int = net.get_peer_count() if net != null else 1
	var share: Array[float] = [0.0]
	_change_stability(func() -> void: share[0] = rules.on_death(players))
	if net != null and share[0] > 0.0:
		var loss: int = mini(rules.death_stash_cap(), int(round(net.get_shared_aether() * share[0])))
		if loss > 0:
			net.spend_aether(loss)


@rpc("any_peer", "call_remote", "reliable")
func _rpc_report_death(_peer_id: int) -> void:
	report_hero_death(multiplayer.get_remote_sender_id())


func on_outpost_reclaimed(outpost_id: String, respawn_pos: Vector3) -> void:
	if not NetProtocol.is_server_authority():
		return
	register_respawn_point(respawn_pos)
	if not _reclaimed_outposts.has(outpost_id):
		_reclaimed_outposts[outpost_id] = true
		restore_stability(GameConfig.num("survival.outpost_reclaim_stability", 10.0), "outpost")
		var net: NetManager = _net()
		if net != null:
			var gain: int = int(round(GameConfig.num("survival.outpost_reclaim_aether", 120.0) * get_contract_multiplier()))
			net.add_aether(gain)
		_last_threat_kill_s = rules.elapsed_s


@rpc("authority", "call_local", "reliable")
func _rpc_beast_stage(stage: int) -> void:
	rules.beast_stage = stage
	for id: int in _enemies:
		if is_instance_valid(_enemies[id]) and _enemies[id].has_method("set_beast_stage"):
			_enemies[id].call("set_beast_stage", stage)


@rpc("any_peer", "call_remote", "unreliable")
func _rpc_drain(amount: float) -> void:
	drain_stability(clampf(amount, 0.0, 2.0))


func set_stability(pct: float) -> void:
	if NetProtocol.is_server_authority():
		_apply_stability(pct, false)


func _apply_stability(pct: float, fresh: bool) -> void:
	_change_stability(func() -> void: rules.set_stability(pct), fresh)


## Lets the rules change stability, then tells every peer and sets off whatever the change crossed.
func _change_stability(change: Callable, fresh: bool = false) -> void:
	var before: float = rules.stability
	var stage: int = rules.beast_stage
	change.call()
	var tier: int = _tier_for(rules.stability)
	if fresh or tier != _tier or absf(_sent_stability - rules.stability) >= 0.05:
		_sent_stability = rules.stability
		_rpc_stability.rpc(rules.stability, tier)
	if fresh or rules.beast_stage != stage:
		_rpc_beast_stage.rpc(rules.beast_stage)
	if fresh:
		return
	for trigger: float in GameConfig.list("stability_and_director.herald_triggers"):
		if rules.stability <= trigger and before > trigger and not _heralds_called.has(trigger):
			_heralds_called[trigger] = true
			_call_herald(trigger >= 50.0)
	if rules.stability <= 0.0 and before > 0.0:
		Fx.ticker("CATACLYSM: stability hit 0%! Raids are marching on the village!")
		_send_breachers()


@rpc("authority", "call_local", "reliable")
func _rpc_stability(pct: float, tier: int) -> void:
	rules.stability = pct
	_tier = tier
	GameEvents.stability_changed.emit(pct, tier)


func _tier_for(pct: float) -> int:
	if pct >= GameConfig.num("stability_and_director.tiers.GOLDEN_MYTHIC", 75.0):
		return GameTypes.StabilityTier.GOLDEN_MYTHIC
	if pct >= GameConfig.num("stability_and_director.tiers.FRACTURED_SKY", 50.0):
		return GameTypes.StabilityTier.FRACTURED_SKY
	if pct > 0.0:
		return GameTypes.StabilityTier.RIFT_STORM
	return GameTypes.StabilityTier.CATACLYSM


# --- Boss ----------------------------------------------------------------------------------------

func _boss_root() -> Node:
	var root: Node = get_node_or_null("../../Entities/BossRoot")
	return root if root != null else get_parent()


## Where this boss sleeps. The host never takes a position from a client.
func get_lair_position(id: StringName) -> Vector3:
	var world: WorldGenerator = _world()
	if world != null:
		for lair: Dictionary in world.get_lairs():
			if lair["id"] == id:
				return lair["pos"]
	return Vector3(0, 0, 120)


func clear_bosses() -> void:
	for boss: BossBase in _bosses:
		if is_instance_valid(boss):
			_drop_boss(boss)
	_bosses.clear()


func _drop_boss(boss: BossBase) -> void:
	if boss.get_parent() != null:
		boss.get_parent().remove_child(boss)
	boss.queue_free()


## F at a lair. The host checks the rules and stands the boss in its own lair.
func request_challenge_lair(boss_id: StringName) -> void:
	if NetProtocol.is_server_authority():
		_answer_challenge(_net().get_local_peer_id(), boss_id)
	else:
		_rpc_request_challenge.rpc_id(1, boss_id)


@rpc("any_peer", "call_remote", "reliable")
func _rpc_request_challenge(boss_id: StringName) -> void:
	if NetProtocol.is_server_authority():
		_answer_challenge(multiplayer.get_remote_sender_id(), boss_id)


func _answer_challenge(peer_id: int, boss_id: StringName) -> void:
	var hero: Node3D = _net().get_hero(peer_id) if _net() != null else null
	if hero == null or hero.global_position.distance_to(get_lair_position(boss_id)) > GameConfig.num("survival.challenge_reach_m", 40.0):
		return
	if challenge_lair(boss_id) == null:
		Fx.ticker("The last lair is sealed until the other seven have fallen." if rules.is_locked(boss_id) else "That lair is empty.")


## Host. Returns null when this boss is beaten, locked or not on the roster.
func challenge_lair(boss_id: StringName) -> BossBase:
	if not NetProtocol.is_server_authority() or not Roster.has_boss(boss_id) or rules.is_beaten(boss_id) or rules.is_locked(boss_id):
		return null
	var up: BossBase = get_boss_by_id(boss_id)
	if up != null:
		return up
	rules.quiet_s = 0.0
	# The finale always comes ascended: by then the team has seven bosses' worth of upgrades.
	var boss: BossBase = _wake(boss_id, get_lair_position(boss_id), boss_id == RunRules.FINAL_BOSS or is_maxed_run(), 1.0)
	Fx.ticker("Lair challenged: %s awakens!" % boss.get_display_name())
	_introduce(boss)
	return boss


## Host: a scene for everybody, unless this is the test world.
func show_scene(id: String, facts: Dictionary) -> void:
	var scenes: CutsceneDirector = get_tree().get_first_node_in_group("cutscenes") as CutsceneDirector
	if scenes != null and not _sandbox:
		scenes.play(id, facts)


## The first time a boss comes, everyone sees it come. After that the crew knows it.
func _introduce(boss: BossBase) -> void:
	var id: StringName = boss.get_kit().boss_id
	if not _introduced.has(id):
		_introduced[id] = true
		show_scene("boss_entrance", {"boss": id, "at": boss.global_position, "name": boss.get_display_name(), "card": CutsceneDirector.card_of(id)})


## Test world and smoke test: clears any titan and brings this one in at `at`, whatever the ledger says.
func summon_boss(id: StringName, at: Vector3, ascended: bool = false) -> BossBase:
	clear_bosses()
	return _wake(id, at, ascended, 1.0)


func _wake(id: StringName, at: Vector3, ascended: bool, hp_mult: float) -> BossBase:
	_rpc_awaken.rpc(id, at, ascended, hp_mult, {})
	return get_boss_by_id(id)


## `state` is empty for a fresh arrival, or BossBase.get_join_state() for a peer that joins mid-fight.
@rpc("authority", "call_local", "reliable")
func _rpc_awaken(id: StringName, at: Vector3, ascended: bool, hp_mult: float, state: Dictionary) -> void:
	_bosses = _standing().filter(func(b: BossBase) -> bool: return not b.is_queued_for_deletion())
	var old: BossBase = get_boss_by_id(id)
	if old != null:
		_bosses.erase(old)
		_drop_boss(old)
	var index: int = Roster.boss_index(id)
	var boss: BossBase = (load(Roster.boss_kits()[index].boss_scene_path) as PackedScene).instantiate() as BossBase
	boss.name = "Boss_%s" % id
	boss.slot = index
	boss.hp_mult = hp_mult
	boss.position = at
	_boss_root().add_child(boss)
	boss.set_home_lair(get_lair_position(id) if state.is_empty() and not _sandbox else at)
	_bosses.append(boss)
	if state.is_empty():
		boss.awaken(ascended)
	else:
		boss.join_in_progress(ascended, state)


## Host: a boss that walked home with nobody in sight lies down again, at full strength for the next challenge.
func put_boss_to_sleep(boss: BossBase) -> void:
	Fx.ticker("%s went back to sleep in its lair." % boss.get_display_name())
	_rpc_sleep.rpc(boss.get_kit().boss_id)


@rpc("authority", "call_local", "reliable")
func _rpc_sleep(id: StringName) -> void:
	var boss: BossBase = get_boss_by_id(id)
	if boss != null:
		_bosses.erase(boss)
		_drop_boss(boss)


func clear_enemies() -> void:
	for id: int in _enemies.keys():
		_rpc_despawn.rpc(id)


# --- Frame ---------------------------------------------------------------------------------------

func _physics_process(delta: float) -> void:
	if not _running:
		return
	_clock_emit += delta
	_discover_clock += delta
	if _discover_clock >= 1.0 and NetProtocol.is_server_authority():
		_discover_clock = 0.0
		_watch_discovery()
	if _clock_emit >= 0.25:
		_clock_emit = 0.0
		GameEvents.run_clock_updated.emit(rules.elapsed_s, maxf(0.0, get_run_duration_s() - rules.elapsed_s))
	_slope_clock += delta
	if _slope_clock >= 15.0:
		_slope_clock = 0.0
		_slope.append(rules.stability)
	if not NetProtocol.is_server_authority():
		rules.elapsed_s += delta
		return
	if _sandbox:
		rules.elapsed_s += delta
		_check_beams()
		return
	var held: bool = CutsceneDirector.is_holding()
	_change_stability(func() -> void: rules.tick(delta, is_boss_alive(), held))
	if rules.is_time_up() and not held:
		_running = false
		NetProtocol.end_run.rpc("time_cap_expired")
		return
	_watch_neglect()
	_spawn_clock += delta
	if _spawn_clock >= SPAWN_INTERVAL_S:
		_spawn_clock = 0.0
		_populate()
	_run_weather(delta)
	_run_missions(delta)
	if not held:
		_run_raids(delta)
	_run_dwarf_mining(delta)
	_check_beams()
	_sync_clock += delta
	if _sync_clock >= SYNC_S:
		_sync_clock = 0.0
		_sync_enemies()


# --- Enemies -------------------------------------------------------------------------------------

func _world() -> WorldGenerator:
	return get_tree().get_first_node_in_group("world_generator") as WorldGenerator


func _heroes() -> Array[Node3D]:
	var out: Array[Node3D] = []
	for hero: Node in get_tree().get_nodes_in_group("heroes"):
		if not bool(hero.call("is_eliminated")):
			out.append(hero as Node3D)
	return out


func _populate() -> void:
	for id: int in _enemies.keys():
		var enemy: EnemyBase = _enemies[id] as EnemyBase if is_instance_valid(_enemies[id]) else null
		if enemy == null:
			_enemies.erase(id)
		elif not enemy.is_elite() and Fx.nearest(get_tree(), &"heroes", enemy.global_position, DESPAWN_M) == null and enemy.get_gimmick() != GameTypes.EnemyGimmickType.SIEGE_BREACHER and not enemy.raiding:
			_rpc_despawn.rpc(id)
	var heroes: Array[Node3D] = _heroes()
	var world: WorldGenerator = _world()
	if heroes.is_empty() or world == null or not world.is_generated():
		return
	var cap: int = int(MOB_CAP * EnemyBase._player_scaling("mob_density"))
	if _enemies.size() >= cap:
		return
	var hero: Node3D = heroes[randi() % heroes.size()]
	for attempt: int in 6:
		var angle: float = randf() * TAU
		var at: Vector3 = hero.global_position + Vector3(cos(angle), 0, sin(angle)) * randf_range(26.0, 62.0)
		var biome: int = world.get_biome_at(at)
		if biome == GameTypes.BiomeType.COMPOUND_PLATEAU or Vector2(at.x, at.z).length() < 72.0 or world.is_settled(at) or world.get_terrain_height_at(at) < 0.0:
			continue
		var signature: int = GameTypes.EnemyGimmickType[String(GameConfig.list("world.biomes")[biome - 1]["signature_gimmick"])]
		var pack: int = randi_range(1, 3)
		var grazers: int = 0
		for other: Variant in _enemies.values():
			if is_instance_valid(other) and EnemyBase.is_grazer_species((other as EnemyBase).get_beast_species()):
				grazers += 1
		for i: int in pack:
			var spot: Vector3 = at + Vector3(randf_range(-9, 9), 0, randf_range(-9, 9))
			var special: bool = i == 0 or (signature == GameTypes.EnemyGimmickType.BILE_TICK and i == 1)
			if signature == GameTypes.EnemyGimmickType.RIFT_LEECH_JUGGERNAUT and randf() < 0.6:
				special = false
			if not special and randf() < 0.7:
				var species: String = EnemyBase.pick_beast_species(biome, _next_id + i)
				if EnemyBase.is_grazer_species(species):
					if grazers >= int(GameConfig.num("beasts.grazer_cap", 8)):
						species = EnemyBase.pick_beast_species(biome, _next_id + i, true)
					else:
						grazers += 1
				spawn_beast(spot, biome, species, rules.beast_stage)
			else:
				spawn_enemy(spot, biome, signature if special else STANDARD)
		return


## Host only. Spawns a beast or dinosaur at the run's stage; only the mutated five can lose limbs.
func spawn_beast(at: Vector3, biome: int, species: String = "", stage: int = -1, elite: bool = false) -> EnemyBase:
	var use_species: String = species if not species.is_empty() else EnemyBase.pick_beast_species(biome, _next_id)
	var use_stage: int = rules.beast_stage if stage < 1 else clampi(stage, 1, 3)
	return spawn_enemy(at, biome, STANDARD, elite, 1.0, use_species, use_stage)


## Host only. `scale_mult` >= 2 replaces the biome scale instead of multiplying it.
func spawn_enemy(at: Vector3, biome: int, gimmick: int, elite: bool = false, scale_mult: float = 1.0, beast_species: String = "", beast_stage: int = 1) -> EnemyBase:
	var world: WorldGenerator = _world()
	if world != null:
		at.y = maxf(at.y, world.get_terrain_height_at(at) + 0.2)
	if gimmick == GameTypes.EnemyGimmickType.HOOK_HARPY or gimmick == GameTypes.EnemyGimmickType.VOID_HUNTER:
		at.y += 10.0
	var charged: bool = _tier != GameTypes.StabilityTier.GOLDEN_MYTHIC and randf() < GameConfig.num("stability_and_director.tier_effects.FRACTURED_SKY.aether_charged_chance", 0.35)
	var id: int = _next_id
	_next_id += 1
	_rpc_spawn.rpc(id, at, biome, gimmick, elite, scale_mult, charged, beast_species, beast_stage)
	return _enemies[id] as EnemyBase


@rpc("authority", "call_local", "reliable")
func _rpc_spawn(id: int, at: Vector3, biome: int, gimmick: int, elite: bool, scale_mult: float, charged: bool, beast_species: String = "", beast_stage: int = 1) -> void:
	var enemy: EnemyBase = (load("res://scenes/enemies/enemy_base.tscn") as PackedScene).instantiate() as EnemyBase
	enemy.name = "Enemy_%d" % id
	enemy.net_id = id
	enemy.setup(biome, gimmick, elite, scale_mult, beast_species, beast_stage)
	if charged:
		enemy.set_charged()
	enemy.position = at
	var root: Node = get_node_or_null("../../Entities/Enemies")
	(root if root != null else get_parent()).add_child(enemy)
	_enemies[id] = enemy
	_modify(enemy)


@rpc("authority", "call_local", "reliable")
func _rpc_despawn(id: int) -> void:
	if is_instance_valid(_enemies.get(id)):
		(_enemies[id] as Node).queue_free()
	_enemies.erase(id)


func _modify(enemy: EnemyBase) -> void:
	var blood: bool = _weather == GameTypes.RiftWeatherType.BLOOD_MOON_FRENZY
	var fog: bool = _weather == GameTypes.RiftWeatherType.DENSE_ASH_FOG
	enemy.set_modifiers(
		GameConfig.num("stability_and_director.weather_effects.BLOOD_MOON_FRENZY.mob_damage_mult", 1.3) if blood else 1.0,
		GameConfig.num("stability_and_director.weather_effects.BLOOD_MOON_FRENZY.mob_speed_mult", 1.2) if blood else 1.0,
		GameConfig.num("stability_and_director.weather_effects.DENSE_ASH_FOG.mob_aggro_radius_mult", 0.55) if fog else 1.0)


func _sync_enemies() -> void:
	if not multiplayer.has_multiplayer_peer() or multiplayer.get_peers().is_empty():
		return
	var ids: PackedInt32Array = PackedInt32Array()
	var spots: PackedVector3Array = PackedVector3Array()
	var yaws: PackedFloat32Array = PackedFloat32Array()
	for id: int in _enemies:
		if is_instance_valid(_enemies[id]):
			ids.append(id)
			spots.append((_enemies[id] as EnemyBase).global_position)
			yaws.append((_enemies[id] as EnemyBase).get_yaw())
	_rpc_motion.rpc(ids, spots, yaws)


@rpc("authority", "call_remote", "unreliable_ordered")
func _rpc_motion(ids: PackedInt32Array, spots: PackedVector3Array, yaws: PackedFloat32Array) -> void:
	for i: int in ids.size():
		if is_instance_valid(_enemies.get(ids[i])):
			(_enemies[ids[i]] as EnemyBase).apply_remote(spots[i], yaws[i])


## Everything a peer that joins mid-run needs from the director.
func sync_peer(peer_id: int) -> void:
	if not NetProtocol.is_server_authority() or not _running:
		return
	_rpc_rules.rpc_id(peer_id, rules.to_dict())
	get_tree().call_group("late_sync", "sync_peer", peer_id)
	for id: int in _enemies:
		var enemy: EnemyBase = _enemies[id] as EnemyBase if is_instance_valid(_enemies[id]) else null
		if enemy != null:
			_rpc_spawn.rpc_id(peer_id, id, enemy.global_position, enemy.get_biome(), enemy.get_gimmick(), enemy.is_elite(), 1.0, enemy.is_charged(), enemy.get_beast_species(), enemy.get_beast_stage())
	for boss: BossBase in _bosses:
		if is_instance_valid(boss) and boss.is_fighting():
			_rpc_awaken.rpc_id(peer_id, boss.get_kit().boss_id, boss.global_position, boss.is_ascended(), boss.hp_mult, boss.get_join_state())
	if _weather != GameTypes.RiftWeatherType.CLEAR:
		_rpc_weather.rpc_id(peer_id, _weather, _weather_left)
	if _mission >= 0:
		_rpc_mission.rpc_id(peer_id, _mission, _mission_at)


## What the director adds to a save. Spawned beasts, weather and the current mission are not part of it: they come back
## by themselves, and a boss that was up sleeps in its lair again at full health.
func get_save() -> Dictionary:
	return {"rules": rules.to_dict(), "heralds_called": _heralds_called.keys(), "heralds_slain": _heralds_slain, "catalysts": _catalysts.keys(), "outposts": _reclaimed_outposts.keys(), "quiet_since": rules.elapsed_s - _last_threat_kill_s}


func load_save(data: Dictionary) -> void:
	_rpc_rules(data["rules"])
	_sent_stability = rules.stability
	for key: Variant in data["heralds_called"]:
		_heralds_called[key] = true
	_heralds_slain = int(data["heralds_slain"])
	for key: Variant in data["catalysts"]:
		_catalysts[key] = true
	for key: Variant in data["outposts"]:
		_reclaimed_outposts[key] = true
	_last_threat_kill_s = rules.elapsed_s - float(data["quiet_since"])


@rpc("authority", "call_remote", "reliable")
func _rpc_rules(data: Dictionary) -> void:
	rules.from_dict(data)
	_quick = rules.quick
	_rpc_stability(rules.stability, _tier_for(rules.stability))
	_rpc_beast_stage(rules.beast_stage)
	_grow_island(true)
	run_restored.emit()


func on_enemy_died(enemy: EnemyBase, source: int, tag: String) -> void:
	if source > 0:
		GameEvents.hero_kill_scored.emit(source, tag)
	_enemies.erase(enemy.net_id)
	_last_threat_kill_s = rules.elapsed_s
	var net: NetManager = _net()
	if net != null:
		net.on_enemy_killed(tag)
		# Contracts NEVER multiply regular pack drops (Pass 6 rule).
		var reward: float = (GameConfig.num("survival.alpha_kill_aether", 90.0) if enemy.is_elite() else 5.0) * EnemyBase._player_scaling("aether_gain")
		if enemy.is_charged():
			reward *= GameConfig.num("stability_and_director.tier_effects.FRACTURED_SKY.aether_charged_aether_mult", 2.0)
		if _weather == GameTypes.RiftWeatherType.BLOOD_MOON_FRENZY:
			reward *= GameConfig.num("stability_and_director.weather_effects.BLOOD_MOON_FRENZY.aether_mult", 2.0)
		net.add_aether(int(reward))
	if enemy.has_meta("herald") or enemy.has_meta("alpha_beast"):
		restore_stability(GameConfig.num("survival.alpha_kill_stability", 5.0), "alpha")
		if enemy.has_meta("herald"):
			_herald_slain(enemy)
	else:
		_change_stability(func() -> void: rules.on_pack_kill())
	if enemy.has_meta("mission_foe"):
		_mission_foes -= 1


func _net() -> NetManager:
	return get_tree().get_first_node_in_group("net_manager") as NetManager


# --- Heralds -------------------------------------------------------------------------------------

func _call_herald(first: bool) -> void:
	var world: WorldGenerator = _world()
	var biome: int = GameTypes.BiomeType.BASALT_CANYONS if first else GameTypes.BiomeType.CRYSTAL_HIGHLANDS
	var at: Vector3 = Vector3(110, 4, 0)
	var heroes: Array[Node3D] = _heroes()
	if world != null and world.is_generated():
		var best: float = INF
		for poi: Vector3 in world.get_poi_positions():
			var d: float = poi.distance_to(heroes[0].global_position) if not heroes.is_empty() else poi.length()
			if d < best:
				best = d
				at = poi + Vector3(0, 0.5, 14)
	var herald: EnemyBase = spawn_enemy(at, biome, GameTypes.EnemyGimmickType.MIRROR_SENTINEL if first else GameTypes.EnemyGimmickType.VOID_HUNTER, true, 3.2 if first else 3.0)
	herald.set_max_hp(2500.0 * EnemyBase._player_scaling("mob_hp"))
	herald.set_meta("herald", GameTypes.OriginTier.MK2_AERIAL if first else GameTypes.OriginTier.OMEGA_SUIT)
	herald.set_meta("alpha_beast", true)
	_rpc_herald.rpc(biome, at)
	Fx.ticker("An Alpha Beast prowls the %s!" % ("canyons" if first else "highlands"))


@rpc("authority", "call_local", "reliable")
func _rpc_herald(biome: int, at: Vector3) -> void:
	GameEvents.herald_spawned.emit(biome, at)


func _herald_slain(herald: EnemyBase) -> void:
	_heralds_slain += 1
	_catalysts[herald.get_biome()] = true
	if _heralds_slain >= 2:
		_catalysts[GameTypes.BiomeType.ASH_RIFT] = true
	_rpc_upgrade.rpc(int(herald.get_meta("herald")))
	Fx.ticker("Herald down. Suits upgraded.")


@rpc("authority", "call_local", "reliable")
func _rpc_upgrade(tier: int) -> void:
	var net: NetManager = _net()
	for hero: Node in get_tree().get_nodes_in_group("heroes"):
		if int(hero.call("get_origin_tier")) < tier:
			hero.call("set_origin_tier", tier)
	if net != null:
		GameEvents.hero_augment_offer_opened.emit(net.get_local_peer_id(), _roll_augments(net.get_local_hero() as PetrelHero))


## Three refits from the hero's own pool that it does not wear yet.
func _roll_augments(hero: PetrelHero) -> Array[int]:
	var pool: Array[int] = []
	if hero != null:
		pool = hero.get_kit().augment_pool.filter(func(id: int) -> bool: return not hero.get_augments().has(id))
	pool.shuffle()
	return pool.slice(0, 3)


# --- Weather and hazards -------------------------------------------------------------------------

func _run_weather(delta: float) -> void:
	if _weather == GameTypes.RiftWeatherType.CLEAR:
		_weather_clock += delta
		if _weather_clock >= _timing("rift_weather_interval_s", "stability_and_director.rift_weather_interval_s", 240.0):
			_weather_clock = 0.0
			set_weather(randi_range(1, 4), GameConfig.num("stability_and_director.rift_weather_duration_s", 90.0) / (3.0 if _quick else 1.0))
	else:
		_weather_left -= delta
		if _weather_left <= 0.0:
			set_weather(GameTypes.RiftWeatherType.CLEAR, 0.0)
	if _weather == GameTypes.RiftWeatherType.ARCANE_LIGHTNING_STORM:
		_bolt_clock += delta
		if _bolt_clock >= GameConfig.num("stability_and_director.weather_effects.ARCANE_LIGHTNING_STORM.bolt_interval_s", 5.0):
			_bolt_clock = 0.0
			_strike_bolt()
	if _tier == GameTypes.StabilityTier.RIFT_STORM and not is_boss_alive():
		_hunter_clock += delta
		if _hunter_clock >= GameConfig.num("stability_and_director.tier_effects.RIFT_STORM.void_hunter_interval_s", 30.0):
			_hunter_clock = 0.0
			for hero: Node3D in _heroes():
				spawn_enemy(hero.global_position + Vector3(40, 12, 0).rotated(Vector3.UP, randf() * TAU), GameTypes.BiomeType.ASH_RIFT, GameTypes.EnemyGimmickType.VOID_HUNTER, false, GameConfig.num("stability_and_director.tier_effects.RIFT_STORM.void_hunter_scale", 2.5))
		if not _low_pockets:
			_low_pockets = true
			_rpc_low_gravity.rpc()


func set_weather(weather: int, seconds: float) -> void:
	_weather_left = seconds
	_rpc_weather.rpc(weather, seconds)


@rpc("authority", "call_local", "reliable")
func _rpc_weather(weather: int, seconds: float) -> void:
	_weather = weather
	for id: int in _enemies:
		if is_instance_valid(_enemies[id]):
			_modify(_enemies[id] as EnemyBase)
	GameEvents.weather_anomaly_changed.emit(weather, seconds)


## Floating pockets of light gravity open around the island once the storm tier starts.
@rpc("authority", "call_local", "reliable")
func _rpc_low_gravity() -> void:
	var world: WorldGenerator = _world()
	if world == null or not world.is_generated():
		return
	for poi: Vector3 in world.get_poi_positions():
		var pocket: WorldZone = WorldZone.new()
		pocket.setup_column("low_gravity", 14.0, 40.0, Color(0.65, 0.45, 1.0))
		pocket.position = poi
		add_child(pocket)


func _strike_bolt() -> void:
	var heroes: Array[Node3D] = _heroes()
	if heroes.is_empty():
		return
	var hero: Node3D = heroes[randi() % heroes.size()]
	var at: Vector3 = hero.global_position + Vector3(randf_range(-14, 14), 0, randf_range(-14, 14))
	var world: WorldGenerator = _world()
	at.y = world.get_terrain_height_at(at) if world != null else 0.0
	_rpc_bolt.rpc(at)


@rpc("authority", "call_local", "reliable")
func _rpc_bolt(at: Vector3) -> void:
	Fx.pulse(self, at + Vector3.UP * 0.4, 5.0, Color(0.6, 0.75, 1.0), 0.8)
	get_tree().create_timer(0.8).timeout.connect(func() -> void:
		VfxManager.lightning(at + Vector3.UP * 130.0, at)
		var hero: PetrelHero = _net().get_local_hero() as PetrelHero if _net() != null else null
		if hero != null and hero.is_flying() and Vector2(hero.global_position.x - at.x, hero.global_position.z - at.z).length() < 6.0:
			hero.get_combat().start_overdrive(GameConfig.num("stability_and_director.weather_effects.ARCANE_LIGHTNING_STORM.fly_through_overcharge_s", 6.0))
		if NetProtocol.is_server_authority():
			var groups: Array[StringName] = [&"heroes", &"enemies"]
			Fx.blast(get_tree(), groups, at, 4.5, GameConfig.num("stability_and_director.weather_effects.ARCANE_LIGHTNING_STORM.ground_strike_damage", 60.0), 18.0, 0, "lightning"))


# --- Dwarves Mining & Pass 8 Raids ---------------------------------------------------------------

func _run_dwarf_mining(delta: float) -> void:
	if _active_raid:
		return
	_mine_clock += delta
	var interval: float = GameConfig.num("dwarves.mine_interval_s", 5.0)
	if _mine_clock < interval:
		return
	_mine_clock = 0.0
	var reclaimed: int = 0
	for node: Node in get_tree().get_nodes_in_group("outposts"):
		if node.has_method("is_reclaimed") and bool(node.call("is_reclaimed")):
			reclaimed += 1
	var gain: float = GameConfig.num("dwarves.base_aether_per_tick", 6.0) + float(reclaimed) * GameConfig.num("dwarves.outpost_bonus_per_tick", 4.0)
	if rules.stability < 50.0:
		gain *= GameConfig.num("dwarves.low_stability_mult", 0.5)
	var net: NetManager = _net()
	if net != null and gain >= 1.0:
		net.add_aether(int(round(gain)))


func _run_raids(delta: float) -> void:
	_raid_cd -= delta
	if _raid_warning_left > 0.0:
		_raid_warning_left -= delta
		if _raid_warning_left <= 0.0:
			_launch_raid_at(_raid_target_pos)
		return
	# Pass 8: No threat beaten for 5 minutes -> raid nearest standing outpost with 90 s map warning.
	var no_kill_s: float = GameConfig.num("dwarves.raid_no_kill_s", 300.0) / (3.0 if _quick else 1.0)
	if rules.elapsed_s - _last_threat_kill_s >= no_kill_s and not _active_raid:
		_last_threat_kill_s = rules.elapsed_s
		var target_spot: Vector3 = _pick_raid_target()
		if target_spot != Vector3.INF:
			_raid_target_pos = target_spot
			_raid_warning_left = GameConfig.num("dwarves.raid_warning_s", 90.0) / (3.0 if _quick else 1.0)
			_rpc_raid_warning.rpc(true, _raid_target_pos)
			Fx.ticker("RAID WARNING: beasts massing! 90 s to defend.")
			return
	var heroes: Array[Node3D] = _heroes()
	if heroes.is_empty():
		return
	var world: WorldGenerator = _world()
	var height: float = 0.0
	for hero: Node3D in heroes:
		height += hero.global_position.y - (world.get_terrain_height_at(hero.global_position) if world != null else 0.0)
	_high_time = _high_time + delta if height / heroes.size() > 25.0 else maxf(0.0, _high_time - delta)
	if _raid_cd > 0.0:
		return
	var builder: BuildManager = get_tree().get_first_node_in_group("build_manager") as BuildManager
	if _high_time > 20.0:
		_high_time = 0.0
		for i: int in 3:
			spawn_enemy(heroes[0].global_position + Vector3(30, 6, 0).rotated(Vector3.UP, i * TAU / 3.0), GameTypes.BiomeType.BASALT_CANYONS, GameTypes.EnemyGimmickType.HOOK_HARPY)
		Fx.ticker("The harpies noticed someone hogging the sky.")
	elif builder != null and builder.get_module_count() >= 8:
		_send_breachers()
		Fx.ticker("Siege Breachers smell fresh walls.")
	else:
		return
	var rush: float = 1.0
	if _tier == GameTypes.StabilityTier.RIFT_STORM:
		rush = GameConfig.num("stability_and_director.tier_effects.RIFT_STORM.raid_frequency_mult", 1.5)
	elif _tier == GameTypes.StabilityTier.CATACLYSM:
		rush = GameConfig.num("stability_and_director.tier_effects.CATACLYSM.raid_frequency_mult", 2.0)
	_raid_cd = maxf(45.0, 110.0 / rush / (2.0 if _quick else 1.0))


func _pick_raid_target() -> Vector3:
	# Outposts fall first; home village targeted only when no outpost stands and after minute 30 (or Cataclysm).
	var best: Vector3 = Vector3.INF
	var best_d: float = INF
	for node: Node in get_tree().get_nodes_in_group("outposts"):
		if node is Node3D and node.has_method("is_reclaimed") and bool(node.call("is_reclaimed")):
			var p: Vector3 = (node as Node3D).global_position
			var d: float = p.length_squared()
			if d < best_d:
				best_d = d
				best = p
	if best != Vector3.INF:
		return best
	var min_s: float = GameConfig.num("dwarves.village_raid_min_elapsed_s", 1800.0) / (6.0 if _quick else 1.0)
	if rules.elapsed_s >= min_s or rules.stability <= 0.0:
		return Vector3.ZERO
	return Vector3.INF


func _launch_raid_at(at: Vector3) -> void:
	_active_raid = true
	get_tree().call_group("dwarves", "set_raid_alert", true)
	var biome: int = _world().get_biome_at(at) if _world() != null else GameTypes.BiomeType.SUNLIT_WILDS
	if biome == GameTypes.BiomeType.COMPOUND_PLATEAU:
		biome = GameTypes.BiomeType.SUNLIT_WILDS
	for i: int in 4:
		var offset: Vector3 = Vector3(cos(i * TAU / 4.0), 0.0, sin(i * TAU / 4.0)) * 32.0
		spawn_beast(at + offset, biome, EnemyBase.pick_beast_species(biome, _next_id + i), rules.beast_stage, i == 0).raiding = true
	get_tree().create_timer(GameConfig.num("dwarves.raid_duration_s", 75.0)).timeout.connect(func() -> void:
		_active_raid = false
		for enemy: Variant in _enemies.values():
			if is_instance_valid(enemy):
				(enemy as EnemyBase).raiding = false
		_rpc_raid_warning.rpc(false, Vector3.ZERO)
		get_tree().call_group("dwarves", "set_raid_alert", false))


@rpc("authority", "call_local", "reliable")
func _rpc_raid_warning(active: bool, at: Vector3) -> void:
	AudioMixer.raid = active
	for node: Node in get_tree().get_nodes_in_group("world_map"):
		if node.has_method("set_raid_warning"):
			node.call("set_raid_warning", active, at)


func _send_breachers() -> Array[EnemyBase]:
	var angle: float = randf() * TAU
	var out: Array[EnemyBase] = []
	for i: int in 3:
		var a: float = angle + i * 0.12
		out.append(spawn_enemy(Vector3(cos(a), 0, sin(a)) * 105.0, GameTypes.BiomeType.SUNLIT_WILDS, GameTypes.EnemyGimmickType.SIEGE_BREACHER))
	return out


# --- Missions ------------------------------------------------------------------------------------

func _roll_meteor() -> void:
	_meteor_clock = 0.0
	_meteor_due = randf_range(_timing("meteor_interval_min_s", "stability_and_director.meteor_interval_min_s", 480.0), _timing("meteor_interval_max_s", "stability_and_director.meteor_interval_max_s", 600.0))


func _run_missions(delta: float) -> void:
	_meteor_clock += delta
	if _mission < 0:
		_mission_next -= delta
		if is_boss_alive():
			return
		if _meteor_clock >= _meteor_due:
			_roll_meteor()
			start_mission(GameTypes.MissionType.AETHER_METEOR)
		elif _mission_next <= 0.0:
			start_mission(randi_range(0, 3))
		return
	_mission_left -= delta
	var done: bool = false
	match _mission:
		GameTypes.MissionType.AETHER_SIPHON_SPIRE:
			var held: bool = Fx.nearest(get_tree(), &"heroes", _mission_at, 9.0) != null
			_mission_progress = clampf(_mission_progress + (delta if held else -delta * 0.5), 0.0, 6.0)
			done = _mission_progress >= 6.0
		GameTypes.MissionType.UNSTABLE_RELIC_ESCORT:
			done = is_instance_valid(_relic) and Vector2(_relic.global_position.x, _relic.global_position.z).length() < 16.0
			_burn_carrier(delta)
		GameTypes.MissionType.AETHER_METEOR:
			_mission_progress += delta
			done = _mission_progress > 2.0 and Fx.nearest(get_tree(), &"heroes", _mission_at, 5.0) != null
		_:
			done = _mission_foes <= 0
	if done:
		_end_mission(true)
	elif _mission_left <= 0.0:
		_end_mission(false)


func start_mission(type: int) -> void:
	var world: WorldGenerator = _world()
	var pois: Array[Vector3] = world.get_poi_positions() if world != null else [] as Array[Vector3]
	var heroes: Array[Node3D] = _heroes()
	var at: Vector3 = Vector3(100, 2, 0)
	if type == GameTypes.MissionType.EMERGENCY_COMPOUND_SIEGE:
		at = Vector3.ZERO
	elif not pois.is_empty():
		var options: Array[Vector3] = pois.duplicate()
		var from: Vector3 = heroes[0].global_position if not heroes.is_empty() else Vector3.ZERO
		options.sort_custom(func(a: Vector3, b: Vector3) -> bool: return a.distance_squared_to(from) < b.distance_squared_to(from))
		at = options[randi_range(0, mini(3, options.size() - 1))]
	_mission_foes = 0
	_rpc_mission.rpc(type, at)
	if type == GameTypes.MissionType.COLOSSUS_HUNT:
		for i: int in 3:
			_tag_foe(spawn_enemy(at + Vector3(8, 1, 0).rotated(Vector3.UP, i * TAU / 3.0), GameTypes.BiomeType.BASALT_CANYONS, STANDARD, true))
	elif type == GameTypes.MissionType.EMERGENCY_COMPOUND_SIEGE:
		for breacher: EnemyBase in _send_breachers():
			_tag_foe(breacher)


func _tag_foe(enemy: EnemyBase) -> void:
	enemy.set_meta("mission_foe", true)
	_mission_foes += 1


@rpc("authority", "call_local", "reliable")
func _rpc_mission(type: int, at: Vector3) -> void:
	_mission = type
	_mission_at = at
	_mission_left = MISSION_SECONDS[type]
	_mission_progress = 0.0
	_mission_marker = Node3D.new()
	add_child(_mission_marker)
	_mission_marker.global_position = at
	var column: MeshInstance3D = Fx.mesh(Fx.tube(1.6, 260.0), Fx.glow(Color(0.4, 1.0, 0.8), 1.6, 0.2))
	column.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	column.position.y = 130.0
	_mission_marker.add_child(column)
	if type == GameTypes.MissionType.UNSTABLE_RELIC_ESCORT:
		_spawn_relic(at)
	elif type == GameTypes.MissionType.AETHER_METEOR:
		_drop_meteor(at)
	GameEvents.mission_started.emit(type, at, MISSION_TITLES[type])


func _spawn_relic(at: Vector3) -> void:
	_relic = RigidBody3D.new()
	_relic.name = "UnstableRelic"
	_relic.collision_layer = 0
	_relic.collision_mask = 1 | 2
	_relic.mass = 10.0
	_relic.add_to_group("tractorable")
	_relic.set_meta("aim_height", 0.0)
	_relic.add_child(Fx.sphere_collider(0.8))
	var model: Node3D = Identity.model("res://assets/models/custom/unstable_relic_lod0.glb", Vector3.ONE * 1.4, Color(0.7, 0.4, 1.0))
	model.scale = Vector3.ONE * 1.6
	SurfaceKit.dress_prop(model)
	_relic.add_child(model)
	add_child(_relic)
	_relic.global_position = at + Vector3(0, 3, 9)


## The relic bites whoever holds it, so crews should pass it around.
func _burn_carrier(delta: float) -> void:
	if not is_instance_valid(_relic):
		return
	_mission_progress += delta
	if _mission_progress < 2.0:
		return
	_mission_progress = 0.0
	var carrier: Node3D = Fx.nearest(get_tree(), &"heroes", _relic.global_position, 7.0)
	if carrier != null:
		PhysicsImpactBus.impact(carrier, 0, 9.0, "relic_burn", Vector3.ZERO, Fx.center(carrier))


func _drop_meteor(at: Vector3) -> void:
	var rock: Node3D = Identity.model("res://assets/models/custom/aether_meteor_lod0.glb", Vector3.ONE * 2.0, Color(0.5, 0.8, 1.0))
	rock.scale = Vector3.ONE * 2.4
	SurfaceKit.dress_prop(rock)
	rock.add_child(Fx.trail(Color(0.6, 0.85, 1.0, 0.8), 4.0, 1.2))
	_mission_marker.add_child(rock)
	rock.position = Vector3(120, 190, 60)
	VfxManager.sound("meteor_streak", at)
	var tw: Tween = rock.create_tween()
	tw.tween_property(rock, "position", Vector3(0, 0.6, 0), 1.6).set_ease(Tween.EASE_IN).set_trans(Tween.TRANS_QUAD)
	tw.tween_callback(func() -> void:
		VfxManager.explosion(at, 10.0)
		VfxManager.shake_at(at, 0.8, 200.0)
		Fx.spike(get_tree(), "meteor"))


func _end_mission(won: bool) -> void:
	var type: int = _mission
	_rpc_mission_over.rpc(won)
	_mission_next = randf_range(75.0, 120.0) / (2.0 if _quick else 1.0)
	if won:
		set_stability(rules.stability + GameConfig.num("stability_and_director.spire_restore_amount", 15.0) * (1.0 if type == GameTypes.MissionType.AETHER_SIPHON_SPIRE else 0.4))
		var net: NetManager = _net()
		if net != null:
			net.add_aether(int(MISSION_AETHER[type] * EnemyBase._player_scaling("aether_gain")))


@rpc("authority", "call_local", "reliable")
func _rpc_mission_over(won: bool) -> void:
	var type: int = _mission
	_mission = -1
	if is_instance_valid(_mission_marker):
		_mission_marker.queue_free()
	if is_instance_valid(_relic):
		_relic.queue_free()
	if won and type >= 0:
		var restored: float = GameConfig.num("stability_and_director.spire_restore_amount", 15.0) * (1.0 if type == GameTypes.MissionType.AETHER_SIPHON_SPIRE else 0.4)
		GameEvents.mission_completed.emit(type, restored, MISSION_AETHER[type])


func get_mission_status() -> Dictionary:
	return {"type": _mission, "title": MISSION_TITLES[_mission] if _mission >= 0 else "", "left_s": _mission_left, "at": _mission_at}


# --- Crossed beams -------------------------------------------------------------------------------

## Two beams that meet, or one beam through Halyard's prism, burst for three times the damage.
func _check_beams() -> void:
	if Time.get_ticks_msec() < _converge_ready_ms:
		return
	var beams: Array[Array] = []
	for hero: Node in get_tree().get_nodes_in_group("heroes"):
		var combat: HeroCombat = (hero as PetrelHero).get_combat()
		if combat.get_beam_end() != Vector3.INF:
			beams.append([Fx.center(hero as Node3D), combat.get_beam_end()])
	for i: int in beams.size():
		for j: int in range(i + 1, beams.size()):
			var pts: PackedVector3Array = Geometry3D.get_closest_points_between_segments(beams[i][0], beams[i][1], beams[j][0], beams[j][1])
			if pts[0].distance_to(pts[1]) < 3.0:
				_converge(pts[0], 2, 1.0)
				return
		var from: Vector3 = beams[i][0]
		var refracted: Dictionary = PrismRelayInterface.refract_ability(get_tree(), &"unibeam", from, ((beams[i][1] as Vector3) - from).normalized(), 1.0)
		if bool(refracted.get("accepted", false)):
			_converge(beams[i][1], 1, float(refracted["multiplier"]) / 3.0)
			return


func _converge(at: Vector3, count: int, power: float) -> void:
	_converge_ready_ms = Time.get_ticks_msec() + 900
	NetProtocol.trigger_beam_convergence.rpc(at, count)
	Fx.spike(get_tree(), "crossed_unibeam")
	var groups: Array[StringName] = [&"enemies", &"boss"]
	Fx.blast(get_tree(), groups, at, 14.0, GameConfig.num("hero_iron_man.combat.unibeam_dps", 220.0) * 3.0 * power, 30.0, 1, "crossed_unibeam", false, true)


# --- Telemetry -----------------------------------------------------------------------------------

func _on_telemetry(_peer: int, _hp: float, _mhp: float, _e: float, _h: float, _s: float, _a: float, _m: int, state: int) -> void:
	if not _running:
		return
	_frames += 1
	if PetrelHero.AIR_STATES.has(state):
		_flight_frames += 1


func _on_wall_splat(_name: String, at: Vector3, _normal: Vector3, _speed: float) -> void:
	_splats = _splats.filter(func(s: Dictionary) -> bool: return rules.elapsed_s - float(s["t"]) < 5.0)
	for s: Dictionary in _splats:
		if (s["at"] as Vector3).distance_to(at) < 15.0:
			_multi_splats += 1
			break
	_splats.append({"t": rules.elapsed_s, "at": at})


func _on_friendly_launch(_culprit: int, _victim: int, _distance: float, _speed: float) -> void:
	_launches += 1
	record_spike("friendly_launch")


func record_spike(tag: String) -> void:
	if not _spikes.is_empty():
		_gaps.append(rules.elapsed_s - float(_spikes[-1]["elapsed_s"]))
	_spikes.append({"tag": tag, "elapsed_s": rules.elapsed_s})
	GameEvents.telemetry_spike_logged.emit(tag, rules.elapsed_s)


func get_spectacle_trace() -> Dictionary:
	return {
		"quick_test": _quick,
		"elapsed_s": rules.elapsed_s,
		"final_stability": rules.stability,
		"spikes": _spikes.duplicate(true),
		"spikes_per_minute": _spikes.size() / maxf(1.0, rules.elapsed_s / 60.0),
		"seconds_between_spectacle_spikes": _gaps.duplicate(),
		"flight_vs_ground_uptime_ratio": float(_flight_frames) / maxf(1.0, _frames),
		"multi_mob_wall_splat_count": _multi_splats,
		"friendly_fire_launch_count": _launches,
		"stability_slope_samples": _slope.duplicate(),
	}


func write_telemetry_trace() -> String:
	var folder: String = str(GameConfig.value("stability_and_director.telemetry_dir", "user://telemetry"))
	DirAccess.make_dir_recursive_absolute(folder)
	var trace: Dictionary = get_spectacle_trace()
	var path: String = "%s/run_%d.json" % [folder, int(Time.get_unix_time_from_system())]
	for target: String in [path, folder + "/latest.json"]:
		var file: FileAccess = FileAccess.open(target, FileAccess.WRITE)
		if file == null:
			return ""
		file.store_string(JSON.stringify(trace, "\t"))
		file.close()
	var net: NetManager = _net()
	if net != null:
		net.get_profile_store().set_last_telemetry_trace(trace)
	GameEvents.run_telemetry_ready.emit(trace)
	return path


func _finish() -> void:
	_running = false
	if not _trace_written:
		_trace_written = true
		write_telemetry_trace()

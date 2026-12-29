class_name RunDirector
extends Node3D

## Paces a run: the clock, world stability, mobs, heralds, missions, weather, raids and the Colossus.
## The host decides; spawns, clock and mission markers are mirrored to every peer.

const SPAWN_INTERVAL_S: float = 3.0
const MOB_CAP: int = 34
const DESPAWN_M: float = 170.0
const SYNC_S: float = 0.1
const MISSION_SECONDS: Array[float] = [90.0, 150.0, 120.0, 90.0, 120.0]
const MISSION_TITLES: Array[String] = ["Siphon Spire: hold the shrine", "Unstable Relic: bring it home", "Colossus Hunt: break the pack", "Siege: defend the beacon", "Aether Meteor: harvest the crater"]
const MISSION_AETHER: Array[int] = [80, 120, 110, 130, 160]
const STANDARD: int = GameTypes.EnemyGimmickType.STANDARD

var _running: bool = false
var _quick: bool = false
var _elapsed: float = 0.0
var _clock_emit: float = 0.0
var _stability: float = 100.0
var _tier: int = GameTypes.StabilityTier.GOLDEN_MYTHIC
var _mutators: Array[int] = []
var _phase: int = GameTypes.GamePhase.LOBBY_DANGER_ROOM
var _heralds_called: Dictionary = {}
var _heralds_slain: int = 0
var _catalysts: Dictionary = {}
var _force_maxed: bool = false
var _bosses: Array[BossBase] = []
var _boss_kits_picked: Array[StringName] = []
var _bounty: StringName = &""
var _second_due: bool = false
var _awakened: bool = false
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
var _beast_stage: int = 1
var _last_death_cost_s: float = -1000.0
var _pack_stab_earned: float = 0.0
var _pack_kill_counter: int = 0
var _reclaimed_outposts: Dictionary = {}
var _respawn_points: Array[Vector3] = [Vector3(5.0, 0.3, 3.0)]
var _bosses_slain_ids: Dictionary = {}
var _last_threat_kill_s: float = 0.0
var _mine_clock: float = 0.0
var _active_raid: bool = false
var _raid_warning_left: float = 0.0
var _raid_target_pos: Vector3 = Vector3.ZERO


func _ready() -> void:
	add_to_group("run_director")
	GameEvents.game_phase_changed.connect(func(phase: int) -> void: _phase = phase)
	GameEvents.hero_telemetry_updated.connect(_on_telemetry)
	GameEvents.wall_splat_occurred.connect(_on_wall_splat)
	GameEvents.friendly_launch_recorded.connect(_on_friendly_launch)
	GameEvents.boss_collapsed.connect(_on_boss_collapsed)
	GameEvents.run_completed.connect(func(_v: bool, _s: Dictionary) -> void: _finish())
	multiplayer.peer_connected.connect(_on_peer_connected)


# --- API -----------------------------------------------------------------------------------------

func _pace() -> float:
	return GameConfig.num("quick_test_pacing.time_scale_pacing", 6.0) if _quick else 1.0


func _timing(quick_key: String, standard_path: String, fallback: float) -> float:
	return GameConfig.num("quick_test_pacing." + quick_key, fallback) if _quick else GameConfig.num(standard_path, fallback)


func set_quick_test(enabled: bool) -> void:
	_quick = enabled


func is_quick_test() -> bool:
	return _quick


## Test world: nothing spawns, drains or ends on its own.
func set_sandbox(enabled: bool) -> void:
	_sandbox = enabled


func is_sandbox() -> bool:
	return _sandbox


func get_run_duration_s() -> float:
	return _timing("run_duration_s", "match.run_duration_s", 7200.0)


func get_early_rise_time_s() -> float:
	return _timing("colossus_early_rise_s", "colossus_early_rise.standard_rise_time_s", 1500.0)


## Additive contract multiplier capped at 2.5x (applies to boss rewards, outpost rewards & score, never pack drops).
static func compute_contract_multiplier(mutators: Array[int]) -> float:
	var bonuses: Dictionary = GameConfig.section("survival.contract_bonuses")
	var mult: float = 1.0
	var names: Array = GameTypes.MutatorId.keys()
	for id: int in mutators:
		if id >= 0 and id < names.size():
			var key: String = str(names[id])
			mult += float(bonuses.get(key, 0.0))
	return minf(mult, GameConfig.num("survival.contract_max_multiplier", 2.5))


func get_contract_multiplier() -> float:
	return compute_contract_multiplier(_mutators)


func get_beast_stage() -> int:
	return _beast_stage


func get_nearest_respawn_point(from_pos: Vector3) -> Vector3:
	var best: Vector3 = Vector3(5.0, 0.3, 3.0)
	var best_d: float = from_pos.distance_squared_to(best)
	for p: Vector3 in _respawn_points:
		var d: float = from_pos.distance_squared_to(p)
		if d < best_d:
			best_d = d
			best = p
	return best


func register_respawn_point(at: Vector3) -> void:
	for p: Vector3 in _respawn_points:
		if p.distance_to(at) < 4.0:
			return
	_respawn_points.append(at)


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
	_elapsed = 0.0
	if NetProtocol.is_server_authority():
		_post_bounty()
	_roll_meteor()
	_apply_stability(GameConfig.num("mutators.RAPID_COLLAPSE.start_stability", 50.0) if _mutators.has(GameTypes.MutatorId.RAPID_COLLAPSE) else GameConfig.num("stability_and_director.start_stability", 100.0), true)


func is_running() -> bool:
	return _running


func get_elapsed_s() -> float:
	return _elapsed


func get_stability() -> float:
	return _stability


func is_boss_awakened() -> bool:
	return _awakened


func get_boss() -> BossBase:
	for boss: BossBase in _bosses:
		if is_instance_valid(boss) and not boss.is_down():
			return boss
	return get_newest_boss()


func get_newest_boss() -> BossBase:
	return _bosses[-1] if not _bosses.is_empty() and is_instance_valid(_bosses[-1]) else null


## [name, health ratio] of a second titan that is up at the same time, or empty.
func get_second_boss_line() -> Array:
	var up: Array[BossBase] = _bosses.filter(func(b: BossBase) -> bool: return is_instance_valid(b) and not b.is_down())
	return [up[1].get_display_name(), up[1].get_hp() / maxf(1.0, up[1].get_max_hp())] if up.size() > 1 else []


## True once every titan on the bounty has risen and fallen.
func are_bosses_down() -> bool:
	return _bosses.size() >= maxi(1, _boss_kits_picked.size()) and _bosses.all(func(b: BossBase) -> bool: return is_instance_valid(b) and b.is_down())


# --- Bounty --------------------------------------------------------------------------------------

## Names the titan for the next run. An empty id lets the director draw one.
func set_bounty(id: StringName) -> void:
	_bounty = id


func get_bounty() -> Array[StringName]:
	return _boss_kits_picked


func get_bounty_text() -> String:
	var names: PackedStringArray = PackedStringArray()
	for id: StringName in _boss_kits_picked:
		names.append(Roster.boss_kits()[Roster.boss_index(id)].display_name)
	return " and ".join(names)


func _post_bounty() -> void:
	var picked: Array[StringName] = _boss_kits_picked.duplicate()
	if picked.is_empty():
		var pool: Array[StringName] = []
		for kit: BossKitResource in Roster.boss_kits():
			if Roster.is_core_boss(kit.boss_id):
				pool.append(kit.boss_id)
		pool.shuffle()
		if pool.has(_bounty):
			pool.erase(_bounty)
			pool.push_front(_bounty)
		picked = pool.slice(0, 2 if _mutators.has(GameTypes.MutatorId.DOUBLE_FEATURE) else 1)
	_rpc_bounty.rpc(picked)


@rpc("authority", "call_local", "reliable")
func _rpc_bounty(picked: Array[StringName]) -> void:
	_boss_kits_picked = picked


func _on_boss_collapsed(_at: Vector3, _ascended: bool) -> void:
	if NetProtocol.is_server_authority():
		var latest: BossBase = get_newest_boss()
		if latest != null and latest.get_kit() != null:
			var bid: StringName = latest.get_kit().boss_id
			_bosses_slain_ids[bid] = true
			var tool_id: String = _tool_for_boss(bid)
			if not tool_id.is_empty():
				_rpc_boss_tool.rpc(tool_id, latest.get_display_name())
		restore_stability(GameConfig.num("survival.boss_kill_stability", 20.0), "boss")
		var net: NetManager = _net()
		if net != null:
			var aether_gain: int = int(round(GameConfig.num("survival.boss_kill_aether", 350.0) * get_contract_multiplier()))
			net.add_aether(aether_gain)
		_last_threat_kill_s = _elapsed
	if are_bosses_down():
		_running = _sandbox
	elif NetProtocol.is_server_authority():
		_call_second_boss()


static func _tool_for_boss(boss_id: StringName) -> String:
	match boss_id:
		&"HIVE_LORD":
			return "storm_grapple"
		&"RIFT_ARCHON":
			return "prism_lens"
		&"ASHEN_COLOSSUS":
			return "titan_core"
	return ""


@rpc("authority", "call_local", "reliable")
func _rpc_boss_tool(tool_id: String, boss_name: String) -> void:
	for node: Node in get_tree().get_nodes_in_group("heroes"):
		if node.has_method("get_combat"):
			var c: Node = node.call("get_combat") as Node
			if c != null and c.has_method("grant_boss_tool"):
				c.call("grant_boss_tool", tool_id)
	var label: String = {"storm_grapple": "Storm-Core Grapple (+35% melee lunge reach)", "prism_lens": "Prism Anti-Armor Lens (+35% plate break)", "titan_core": "Titan Core Overcharge (+25% reactor)"}.get(tool_id, tool_id)
	Fx.ticker("%s defeated! Unlocked %s." % [boss_name, label])


func get_marching_bosses() -> Array[BossBase]:
	var out: Array[BossBase] = []
	for boss: BossBase in _bosses:
		if is_instance_valid(boss) and boss.is_marching_on_settlement():
			out.append(boss)
	return out


func are_core_bosses_down() -> bool:
	for cid: StringName in Roster.CORE_BOSS_IDS:
		if not _bosses_slain_ids.has(cid):
			return false
	return true


## Double Feature: the second titan walks in when the first is half beaten, or falls.
func _watch_double_feature() -> void:
	if not _awakened or _bosses.size() >= _boss_kits_picked.size():
		return
	var first: BossBase = _bosses[0]
	if first.get_hp() < first.get_max_hp() * GameConfig.num("mutators.DOUBLE_FEATURE.second_arrival_hp_ratio", 0.5):
		_call_second_boss()


func _call_second_boss() -> void:
	if _second_due or _bosses.size() >= _boss_kits_picked.size():
		return
	_second_due = true
	var at: Vector3 = _spawn_spot_for_boss()
	at = Vector3(-at.x, at.y, -at.z) * 0.35
	var world: WorldGenerator = _world()
	at.y = world.get_terrain_height_at(at) if world != null else at.y
	_rpc_awaken.rpc(_bosses.size(), at, is_maxed_run())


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
	if _running and not are_bosses_down():
		set_stability(_stability - amount * (GameConfig.num("quick_test_pacing.stability_drain_mult", 3.0) if _quick else 1.0))


## Restores stability with Pass 6 anti-spiral rules (<25% restores are 1.5x; pack kills capped at +0.25/min avg).
func restore_stability(amount: float, source: String = "generic") -> float:
	if not NetProtocol.is_server_authority() or amount <= 0.0:
		return 0.0
	var gain: float = amount
	if _stability < GameConfig.num("survival.low_stability_threshold", 25.0):
		gain *= GameConfig.num("survival.low_stability_restore_mult", 1.5)
	if source == "pack":
		var minutes: float = maxf(4.0, _elapsed / 60.0)
		var cap_total: float = minutes * GameConfig.num("survival.pack_kill_max_per_min", 0.25)
		gain = minf(gain, maxf(0.0, cap_total - _pack_stab_earned))
		_pack_stab_earned += gain
	if gain > 0.0:
		set_stability(_stability + gain)
	return gain


## Applies Pass 6 death cost: -6 solo / -3 full team, 15% stash (max 150), max once per 60 s (anti-spiral), 2x Brutality.
func report_hero_death(_peer_id: int) -> void:
	if not NetProtocol.is_server_authority():
		_rpc_report_death.rpc_id(1, _peer_id)
		return
	var cd: float = GameConfig.num("survival.death_cost_cooldown_s", 60.0)
	if _elapsed - _last_death_cost_s < cd and _last_death_cost_s >= 0.0:
		return
	_last_death_cost_s = _elapsed
	var net: NetManager = _net()
	var players: int = clampi(net.get_peer_count() if net != null else 1, 1, 5)
	var solo_cost: float = GameConfig.num("survival.death_stability_solo", 6.0)
	var team_cost: float = GameConfig.num("survival.death_stability_full_team", 3.0)
	var stab_loss: float = lerpf(solo_cost, team_cost, float(players - 1) / 4.0)
	var mult: float = 2.0 if _mutators.has(GameTypes.MutatorId.IRONMAN_BRUTALITY) else 1.0
	set_stability(_stability - stab_loss * mult)
	if net != null:
		var pct: float = GameConfig.num("survival.death_stash_loss_pct", 0.15)
		var cap: int = int(GameConfig.num("survival.death_stash_loss_cap", 150.0) * mult)
		var loss: int = mini(cap, int(round(float(net.get_shared_aether()) * pct * mult)))
		if loss > 0:
			net.spend_aether(loss)


@rpc("any_peer", "call_remote", "reliable")
func _rpc_report_death(peer_id: int) -> void:
	report_hero_death(peer_id)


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
		_last_threat_kill_s = _elapsed


func _drain_rate_per_min() -> float:
	var mins: float = _elapsed / 60.0
	if mins < GameConfig.num("survival.drain_tier1_end_min", 40.0):
		return GameConfig.num("survival.drain_tier1_per_min", 0.5)
	if mins < GameConfig.num("survival.drain_tier2_end_min", 80.0):
		return GameConfig.num("survival.drain_tier2_per_min", 1.0)
	return GameConfig.num("survival.drain_tier3_per_min", 1.5)


func _update_beast_stage() -> void:
	var hyst: float = GameConfig.num("survival.stage_recovery_hysteresis", 15.0)
	var before: int = _beast_stage
	if _stability <= 25.0:
		_beast_stage = 3
	elif _stability <= 50.0:
		if _beast_stage < 2:
			_beast_stage = 2
		elif _beast_stage == 3 and _stability > 25.0 + hyst:
			_beast_stage = 2
	else:
		if _beast_stage == 3 and _stability > 25.0 + hyst:
			_beast_stage = 2
		if _beast_stage == 2 and _stability > 50.0 + hyst:
			_beast_stage = 1
	if _beast_stage != before:
		_rpc_beast_stage.rpc(_beast_stage)


@rpc("authority", "call_local", "reliable")
func _rpc_beast_stage(stage: int) -> void:
	_beast_stage = stage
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
	var before: float = _stability
	_stability = clampf(pct, 0.0, 100.0)
	var tier: int = _tier_for(_stability)
	if fresh or tier != _tier or absf(before - _stability) >= 0.01:
		_rpc_stability.rpc(_stability, tier)
	_update_beast_stage()
	if fresh:
		return
	for trigger: float in GameConfig.list("stability_and_director.herald_triggers"):
		if _stability <= trigger and before > trigger and not _heralds_called.has(trigger):
			_heralds_called[trigger] = true
			_call_herald(trigger >= 50.0)
	# Pass 6: Bosses appear ONLY when challenged at their lair. At 0%, Cataclysm & raids begin instead.
	if _stability <= 0.0 and before > 0.0:
		Fx.ticker("CATACLYSM: stability hit 0%! Raids are marching on the village!")
		_send_breachers()


@rpc("authority", "call_local", "reliable")
func _rpc_stability(pct: float, tier: int) -> void:
	_stability = pct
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


func _spawn_spot_for_boss() -> Vector3:
	var world: WorldGenerator = _world()
	var angle: float = 0.9
	var at: Vector3 = Vector3(cos(angle), 0, sin(angle)) * 670.0
	if world != null and world.is_generated():
		for i: int in 16:
			var a: float = angle + i * TAU / 16.0
			var spot: Vector3 = Vector3(cos(a), 0, sin(a)) * 670.0
			spot.y = world.get_terrain_height_at(spot)
			if spot.y > 6.0:
				return spot
		at.y = world.get_terrain_height_at(at)
	return at


func _place_boss(slot: int, at: Vector3, override_id: StringName = &"") -> BossBase:
	_bosses = _bosses.filter(func(b: BossBase) -> bool: return is_instance_valid(b) and not b.is_queued_for_deletion())
	if override_id == &"" and slot < _bosses.size() and is_instance_valid(_bosses[slot]):
		return _bosses[slot]
	var kits: Array[BossKitResource] = Roster.boss_kits()
	var wanted_id: StringName = override_id if override_id != &"" else (_boss_kits_picked[slot] if slot < _boss_kits_picked.size() else &"")
	var kit: BossKitResource = kits[Roster.boss_index(wanted_id) if wanted_id != &"" else 0]
	var boss: BossBase = (load(kit.boss_scene_path) as PackedScene).instantiate() as BossBase
	boss.name = "Boss_%d" % _bosses.size()
	boss.slot = slot
	if _boss_kits_picked.size() > 1:
		boss.hp_mult = GameConfig.num("mutators.DOUBLE_FEATURE.boss_hp_mult", 0.7)
	boss.position = at
	_boss_root().add_child(boss)
	_bosses.append(boss)
	return boss


func clear_bosses() -> void:
	for boss: BossBase in _bosses:
		if is_instance_valid(boss):
			if boss.get_parent() != null:
				boss.get_parent().remove_child(boss)
			boss.queue_free()
	_bosses.clear()
	_second_due = false
	_awakened = false
	if _bounty != &"":
		_boss_kits_picked = [_bounty]


## Challenge a boss at its lair (Pass 9): bosses appear ONLY when challenged!
func request_challenge_lair(boss_id: StringName, at: Vector3) -> void:
	if NetProtocol.is_server_authority():
		challenge_lair(boss_id, at)
	else:
		_rpc_request_challenge.rpc_id(1, boss_id, at)


@rpc("any_peer", "call_remote", "reliable")
func _rpc_request_challenge(boss_id: StringName, at: Vector3) -> void:
	if NetProtocol.is_server_authority():
		challenge_lair(boss_id, at)


func challenge_lair(boss_id: StringName, at: Vector3) -> BossBase:
	if not NetProtocol.is_server_authority():
		return null
	for b: BossBase in _bosses:
		if is_instance_valid(b) and not b.is_down() and b.get_kit() != null and b.get_kit().boss_id == boss_id:
			return b
	var world: WorldGenerator = _world()
	var spot: Vector3 = at
	if world != null and world.is_generated():
		spot.y = world.get_terrain_height_at(spot)
	var new_slot: int = _bosses.size()
	_rpc_awaken.rpc(new_slot, spot, is_maxed_run(), boss_id)
	var spawned: BossBase = get_newest_boss()
	if spawned != null:
		spawned.set_home_lair(spot)
		Fx.ticker("Lair challenged: %s awakens!" % spawned.get_display_name())
	return spawned


## Test world and smoke test: clears any titan and brings this one in at `at`.
func summon_boss(id: StringName, at: Vector3, ascended: bool = false) -> BossBase:
	for boss: BossBase in _bosses:
		if is_instance_valid(boss):
			boss.get_parent().remove_child(boss)
			boss.queue_free()
	_bosses.clear()
	_boss_kits_picked = [id]
	_second_due = false
	_awakened = true
	_rpc_awaken.rpc(0, at, ascended)
	return get_newest_boss()


func clear_enemies() -> void:
	for id: int in _enemies.keys():
		_rpc_despawn.rpc(id)


func spawn_early_rising_colossus() -> void:
	if get_boss() == null and NetProtocol.is_server_authority():
		_rpc_early_rise.rpc(_spawn_spot_for_boss())


@rpc("authority", "call_local", "reliable")
func _rpc_early_rise(at: Vector3) -> void:
	_place_boss(0, at).begin_early_rise()


@rpc("authority", "call_local", "reliable")
func _rpc_awaken(slot: int, at: Vector3, ascended: bool, override_id: StringName = &"") -> void:
	_awakened = true
	_place_boss(slot, at, override_id).awaken(ascended)


# --- Frame ---------------------------------------------------------------------------------------

func _physics_process(delta: float) -> void:
	if not _running:
		return
	_elapsed += delta
	_clock_emit += delta
	if _clock_emit >= 0.25:
		_clock_emit = 0.0
		GameEvents.run_clock_updated.emit(_elapsed, maxf(0.0, get_run_duration_s() - _elapsed))
	_slope_clock += delta
	if _slope_clock >= 15.0:
		_slope_clock = 0.0
		_slope.append(_stability)
	if not NetProtocol.is_server_authority():
		return
	if _sandbox:
		_check_beams()
		return
	# Pass 6: Stability keeps draining while bosses are unbeaten; no timed early rise or auto-boss at 0%.
	if not are_bosses_down():
		drain_stability((_drain_rate_per_min() / 60.0) * delta)
	if _elapsed >= get_run_duration_s() and not are_bosses_down():
		_running = false
		GameEvents.run_completed.emit(false, {"reason": "time_cap_expired"})
		return
	_spawn_clock += delta
	if _spawn_clock >= SPAWN_INTERVAL_S:
		_spawn_clock = 0.0
		_populate()
	_run_weather(delta)
	_run_missions(delta)
	_run_raids(delta)
	_run_dwarf_mining(delta)
	_check_beams()
	_watch_double_feature()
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
		elif not enemy.is_elite() and Fx.nearest(get_tree(), &"heroes", enemy.global_position, DESPAWN_M) == null and enemy.get_gimmick() != GameTypes.EnemyGimmickType.SIEGE_BREACHER:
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
		if biome == GameTypes.BiomeType.COMPOUND_PLATEAU or Vector2(at.x, at.z).length() < 72.0 or world.get_terrain_height_at(at) < 0.0:
			continue
		var signature: int = GameTypes.EnemyGimmickType[String(GameConfig.list("world.biome_rings")[biome - 1]["signature_gimmick"])]
		var pack: int = randi_range(3, 5)
		for i: int in pack:
			var spot: Vector3 = at + Vector3(randf_range(-6, 6), 0, randf_range(-6, 6))
			var special: bool = i == 0 or (signature == GameTypes.EnemyGimmickType.BILE_TICK and i == 1)
			if signature == GameTypes.EnemyGimmickType.RIFT_LEECH_JUGGERNAUT and randf() < 0.6:
				special = false
			if not special and randf() < 0.7:
				spawn_beast(spot, biome, EnemyBase.pick_beast_species(biome, _next_id + i), _beast_stage)
			else:
				spawn_enemy(spot, biome, signature if special else STANDARD)
		return


## Host only. Spawns a mutated quadruped beast with 3-stage evolution & animal dismemberment.
func spawn_beast(at: Vector3, biome: int, species: String = "", stage: int = -1, elite: bool = false) -> EnemyBase:
	var use_species: String = species if not species.is_empty() else EnemyBase.pick_beast_species(biome, _next_id)
	var use_stage: int = _beast_stage if stage < 1 else clampi(stage, 1, 3)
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


func _on_peer_connected(peer_id: int) -> void:
	if not NetProtocol.is_server_authority() or not _running:
		return
	for id: int in _enemies:
		var enemy: EnemyBase = _enemies[id] as EnemyBase if is_instance_valid(_enemies[id]) else null
		if enemy != null:
			_rpc_spawn.rpc_id(peer_id, id, enemy.global_position, enemy.get_biome(), enemy.get_gimmick(), enemy.is_elite(), 1.0, enemy.is_charged(), enemy.get_beast_species(), enemy.get_beast_stage())
	_rpc_stability.rpc_id(peer_id, _stability, _tier)
	_rpc_beast_stage.rpc_id(peer_id, _beast_stage)
	_rpc_bounty.rpc_id(peer_id, _boss_kits_picked)


func on_enemy_died(enemy: EnemyBase, _source: int, tag: String) -> void:
	_enemies.erase(enemy.net_id)
	_last_threat_kill_s = _elapsed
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
		_pack_kill_counter += 1
		if _pack_kill_counter >= 3:
			_pack_kill_counter = 0
			restore_stability(GameConfig.num("survival.pack_kill_stability", 1.0), "pack")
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
	if _tier == GameTypes.StabilityTier.RIFT_STORM and not _awakened:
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
	if _stability < 50.0:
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
	if _elapsed - _last_threat_kill_s >= no_kill_s and not _active_raid:
		_last_threat_kill_s = _elapsed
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
	if _elapsed >= min_s or _stability <= 0.0:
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
		spawn_beast(at + offset, biome, EnemyBase.pick_beast_species(biome, _next_id + i), _beast_stage, i == 0)
	get_tree().create_timer(45.0).timeout.connect(func() -> void:
		_active_raid = false
		_rpc_raid_warning.rpc(false, Vector3.ZERO)
		get_tree().call_group("dwarves", "set_raid_alert", false))


@rpc("authority", "call_local", "reliable")
func _rpc_raid_warning(active: bool, at: Vector3) -> void:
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
		if _awakened:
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
		set_stability(_stability + GameConfig.num("stability_and_director.spire_restore_amount", 15.0) * (1.0 if type == GameTypes.MissionType.AETHER_SIPHON_SPIRE else 0.4))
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
	_splats = _splats.filter(func(s: Dictionary) -> bool: return _elapsed - float(s["t"]) < 5.0)
	for s: Dictionary in _splats:
		if (s["at"] as Vector3).distance_to(at) < 15.0:
			_multi_splats += 1
			break
	_splats.append({"t": _elapsed, "at": at})


func _on_friendly_launch(_culprit: int, _victim: int, _distance: float, _speed: float) -> void:
	_launches += 1
	record_spike("friendly_launch")


func record_spike(tag: String) -> void:
	if not _spikes.is_empty():
		_gaps.append(_elapsed - float(_spikes[-1]["elapsed_s"]))
	_spikes.append({"tag": tag, "elapsed_s": _elapsed})
	GameEvents.telemetry_spike_logged.emit(tag, _elapsed)


func get_spectacle_trace() -> Dictionary:
	return {
		"quick_test": _quick,
		"elapsed_s": _elapsed,
		"final_stability": _stability,
		"spikes": _spikes.duplicate(true),
		"spikes_per_minute": _spikes.size() / maxf(1.0, _elapsed / 60.0),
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

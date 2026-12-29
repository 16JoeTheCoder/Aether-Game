extends Node

## Dev check: no titan may teleport, every travelling move ends on its mark and every hit is signalled.
## godot --headless --path aether res://tools/boss_motion.tscn [-- --part=0..3]

const SEED: int = 1337
const MAX_STEP_M: float = 1.6
const ARRIVE_M: float = 1.5
const SIGNAL_S: float = 0.8
const HERO_HP: float = 100000.0
const BOSSES: Array[StringName] = [&"SIEGE_CHIEFTAIN", &"AEGIS_TITAN", &"DINO_TYRANT", &"IMP_SWARM_CAPTAIN", &"MECH_OVERLORD", &"HIVE_LORD", &"RIFT_ARCHON", &"ASHEN_COLOSSUS"]
## Attack name -> metres between titan and hero when it starts.
const ATTACKS: Dictionary = {
	&"SIEGE_CHIEFTAIN": {"swat": 7.0, "slam": 9.0, "throw": 30.0, "missiles": 30.0, "charge": 25.0, "siege": 7.0},
	&"AEGIS_TITAN": {"brace": 20.0, "swat": 7.0, "slam": 9.0, "dash": 23.0, "missiles": 30.0, "siege": 7.0},
	&"DINO_TYRANT": {"swat": 7.0, "bite": 8.0, "sweep": 10.0, "missiles": 30.0, "charge": 26.0, "siege": 7.0},
	&"IMP_SWARM_CAPTAIN": {"swat": 6.0, "summon": 20.0, "flurry": 6.0, "pounce": 20.0, "missiles": 28.0, "siege": 6.0},
	&"MECH_OVERLORD": {"punch": 8.0, "slash": 9.0, "kick": 12.0, "salvo": 30.0, "siege": 7.0},
	&"HIVE_LORD": {"swat": 7.0, "missiles": 30.0, "brood": 25.0, "sweep": 8.0, "shards": 22.0, "rush": 45.0, "lattice": 15.0, "wells": 22.0, "rings": 14.0, "siege": 7.0},
	&"RIFT_ARCHON": {"swat": 7.0, "missiles": 30.0, "blink": 50.0, "orbs": 22.0, "lances": 22.0, "nova": 10.0, "raise": 25.0, "siege": 7.0},
	&"ASHEN_COLOSSUS": {"swat": 8.0, "missiles": 35.0, "sweep": 9.0, "barrage": 30.0, "roar": 25.0, "beam": 35.0, "twin": 14.0, "fissures": 14.0, "invert": 12.0, "siege": 8.0},
}
const TRAVEL: Array[String] = ["charge", "dash", "pounce", "rush", "blink"]

var _failed: int = 0
var _director: RunDirector
var _world: WorldGenerator
var _hero: PetrelHero

var _boss: BossBase
var _at: Vector3
var _last: Vector3
var _t: float = 0.0
var _max_step: float = 0.0
var _hit_at: float = -1.0
var _miss: float = -1.0
var _was_travelling: bool = false
var _slid: bool = false
var _clips: PackedStringArray = PackedStringArray()


func _ready() -> void:
	process_physics_priority = 100
	_run.call_deferred()


func _physics_process(delta: float) -> void:
	if _boss == null:
		return
	_t += delta
	_max_step = maxf(_max_step, _boss.global_position.distance_to(_last))
	_last = _boss.global_position
	if _hit_at < 0.0 and _hero._hp < HERO_HP - 0.5:
		_hit_at = _t
	var clip: String = _boss._player.current_animation if _boss._player != null else ""
	if not clip.is_empty() and (_clips.is_empty() or _clips[-1] != clip):
		_clips.append(clip)
	if _boss.is_travelling():
		_was_travelling = true
		if clip.is_empty() or clip == str(_boss.kit.clip_map.get("idle", "idle")):
			_slid = true
	elif _was_travelling and _miss < 0.0:
		_miss = Vector2(_at.x - _boss.global_position.x, _at.z - _boss.global_position.z).length()


## Level, dry ground with 55 m of the same ahead of it (+Z), as close to a spawn point as there is.
static func dry_spot(world: WorldGenerator) -> Vector3:
	var from: Vector3 = world.get_spawn_points(1, 6)[2]
	var best: Vector3 = from
	var best_cost: float = INF
	for x: int in range(-10, 11):
		for z: int in range(-10, 11):
			var spot: Vector3 = from + Vector3(x * 20.0, 0.0, z * 20.0)
			var low: float = INF
			var high: float = -INF
			for step: int in 12:
				var height: float = world.get_terrain_height_at(spot + Vector3(0, 0, step * 5.0))
				low = minf(low, height)
				high = maxf(high, height)
			var cost: float = high - low + Vector2(x, z).length() * 0.05
			if low > 2.0 and cost < best_cost:
				best_cost = cost
				best = Vector3(spot.x, world.get_terrain_height_at(spot), spot.z)
	return best


func _ground(at: Vector3) -> Vector3:
	return Vector3(at.x, _world.get_terrain_height_at(at), at.z)


func _verdict(boss: String, kind: String, faults: PackedStringArray, detail: String) -> void:
	if faults.is_empty():
		print("MOTION %s %s PASS %s" % [boss, kind, detail])
	else:
		_failed += 1
		print("MOTION %s %s FAIL %s | %s" % [boss, kind, "; ".join(faults), detail])


func _run() -> void:
	add_child((load("res://scenes/main.tscn") as PackedScene).instantiate())
	await get_tree().create_timer(1.0).timeout
	_director = get_tree().get_first_node_in_group("run_director") as RunDirector
	_director.set_sandbox(true)
	GameEvents.world_seed_ready.emit(SEED, [] as Array[int])
	_world = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
	_hero = get_tree().get_first_node_in_group("heroes") as PetrelHero
	var home: Vector3 = dry_spot(_world)
	var part: int = -1
	for arg: String in OS.get_cmdline_user_args():
		if arg.begins_with("--part="):
			part = int(arg.get_slice("=", 1))
	for i: int in BOSSES.size():
		if part < 0 or i % 4 == part:
			await _check(BOSSES[i], home)
	print("BOSS MOTION %s failed=%d" % ["PASS" if _failed == 0 else "FAIL", _failed])
	get_tree().quit(0 if _failed == 0 else 1)


func _check(id: StringName, home: Vector3) -> void:
	var boss: BossBase = _director.summon_boss(id, home + Vector3.UP * 0.5)
	boss.begin_fight_now()
	await get_tree().create_timer(0.6).timeout
	var missing: PackedStringArray = PackedStringArray()
	for key: String in boss.kit.clip_map:
		if not boss._has_clip(key):
			missing.append("%s=%s" % [key, boss.kit.clip_map[key]])
	_verdict(id, "clips", PackedStringArray(["no such clip " + ", ".join(missing)]) if not missing.is_empty() else PackedStringArray(), "")
	for kind: String in ATTACKS[id]:
		await _attack(boss, id, kind, float(ATTACKS[id][kind]), home)


func _attack(boss: BossBase, id: StringName, kind: String, gap: float, home: Vector3) -> void:
	_director.clear_enemies()
	for key: String in boss._cooldowns:
		boss._cooldowns[key] = 999.0
	boss._action = ""
	boss._cancel_attacks()
	boss._busy = 1.2
	boss.global_position = home
	boss.velocity = Vector3.ZERO
	boss.reset_physics_interpolation()
	var spot: Vector3 = _ground(home + Vector3(0, 0, gap))
	_hero._max_hp = HERO_HP
	_hero.recall_to(spot + Vector3.UP * 0.2)
	_hero._invulnerable_until_ms = 0
	await get_tree().create_timer(0.8).timeout
	boss._busy = 0.0
	await get_tree().physics_frame
	_hero.debug_set_hp(HERO_HP)
	_hero._invulnerable_until_ms = 0
	var at: Vector3 = Fx.center(_hero)
	if kind == "blink" or kind == "rush" or kind == "pounce":
		at = boss._reachable(spot, 110.0, true)
	elif kind == "charge" or kind == "dash":
		at = boss._reachable(spot, 28.0)
	elif kind == "slam" or kind == "kick" or kind == "invert":
		at = boss.global_position
	_at = at
	_t = 0.0
	_max_step = 0.0
	_hit_at = -1.0
	_miss = -1.0
	_was_travelling = false
	_slid = false
	_clips = PackedStringArray()
	_last = boss.global_position
	_boss = boss
	if kind == "barrage":
		boss.call("_barrage")
	else:
		boss._rpc_attack.rpc(kind, at)
	while _t < 7.5 and (_t < 1.6 or boss._busy > 0.0 or boss.is_travelling()):
		await get_tree().physics_frame
	_boss = null
	var faults: PackedStringArray = PackedStringArray()
	if _max_step > MAX_STEP_M:
		faults.append("jumped %.2f m in one tick" % _max_step)
	if TRAVEL.has(kind):
		if not _was_travelling:
			faults.append("never travelled")
		elif _miss < 0.0 or _miss > ARRIVE_M:
			faults.append("ended %.1f m off its mark" % _miss)
		if _slid:
			faults.append("slid without a travel clip")
	if _hit_at >= 0.0 and _hit_at < SIGNAL_S:
		faults.append("hero hurt after %.2f s" % _hit_at)
	var ground: float = _world.get_terrain_height_at(boss.global_position)
	if boss.global_position.y < ground - 1.0 or ground < 0.0:
		faults.append("ended under ground or in water (y %.1f, ground %.1f)" % [boss.global_position.y, ground])
	_verdict(id, kind, faults, "step %.2f hit %s%s clips %s" % [_max_step, "%.2f" % _hit_at if _hit_at >= 0.0 else "-",
		" miss %.2f" % _miss if _miss >= 0.0 else "", " > ".join(_clips).replace("Armature|", "")])

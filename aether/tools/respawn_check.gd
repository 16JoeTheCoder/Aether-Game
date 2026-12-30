extends Node

## Stage 0 ground-safety regression check: boot the real game, start seed 1337 in sandbox, then prove the hero
## stays on terrain through load-in, fatal respawn, below-ground recall and hero swap.
## godot --headless --path aether res://tools/respawn_check.tscn

const SEED: int = 1337
const SETTLE_FRAMES: int = 25
const RESPAWN_FRAMES: int = 30
const SWAP_FRAMES: int = 20

var _main: Node
var _net: NetManager
var _director: RunDirector
var _world: WorldGenerator
var _failed: int = 0
var _passed: int = 0
var _faults: PackedStringArray = PackedStringArray()


func _ready() -> void:
	_run.call_deferred()


func _want(ok: bool, what: String) -> bool:
	if not ok:
		_faults.append(what)
	return ok


func _verdict(number: String, title: String, evidence: String = "") -> void:
	if _faults.is_empty():
		_passed += 1
		print("RESPAWN %s PASS %s%s" % [number, title, "  [" + evidence + "]" if not evidence.is_empty() else ""])
	else:
		_failed += 1
		print("RESPAWN %s FAIL %s: %s" % [number, title, "; ".join(_faults)])
	_faults.clear()


func _wait(seconds: float) -> void:
	await get_tree().create_timer(seconds).timeout


func _frames(count: int) -> void:
	for i: int in count:
		await get_tree().physics_frame


func _hero() -> PetrelHero:
	return _net.get_local_hero() as PetrelHero


func _terrain_y(at: Vector3) -> float:
	return _world.get_terrain_height_at(at)


func _open_game() -> void:
	_main = (load("res://scenes/main.tscn") as PackedScene).instantiate()
	add_child(_main)
	await _wait(0.6)
	_net = get_tree().get_first_node_in_group("net_manager") as NetManager
	_director = get_tree().get_first_node_in_group("run_director") as RunDirector
	_world = get_tree().get_first_node_in_group("world_generator") as WorldGenerator


func _run() -> void:
	await _open_game()
	_net.get_profile_store().reset_for_tests()
	_director.set_sandbox(true)
	var no_mutators: Array[int] = []
	GameEvents.world_seed_ready.emit(SEED, no_mutators)
	await _frames(SETTLE_FRAMES)
	await _check_load_in()
	await _check_fatal_respawn()
	await _check_below_ground_recall()
	await _check_hero_swap()
	print("RESPAWN CHECK passed=%d failed=%d" % [_passed, _failed])
	get_tree().quit(0 if _failed == 0 else 1)


## 1. Load-in: after world generation and 25 physics frames the hero is still on or above the island.
func _check_load_in() -> void:
	var hero: PetrelHero = _hero()
	if not _want(hero != null and is_instance_valid(hero), "no local hero after start"):
		_verdict("01", "Load-in stays on terrain")
		return
	_want(_world.is_generated(), "world was not generated")
	var y: float = hero.global_position.y
	var terrain_y: float = _terrain_y(hero.global_position)
	_want(y >= terrain_y - 0.5, "hero below terrain on load-in: y=%.3f terrain=%.3f" % [y, terrain_y])
	_want(y > -20.0, "hero fell into void on load-in: y=%.3f" % y)
	_verdict("01", "Load-in stays on terrain", "y=%.2f terrain=%.2f at=%s" % [y, terrain_y, str(hero.global_position)])


## 2. Fatal death + respawn: respawn keeps collision off while dead, then returns the hero onto solid ground.
func _check_fatal_respawn() -> void:
	var hero: PetrelHero = _hero()
	if not _want(hero != null and is_instance_valid(hero), "no local hero before fatal damage"):
		_verdict("02", "Fatal death respawns on ground")
		return
	var spots: Array[Vector3] = _world.get_spawn_points(GameTypes.BiomeType.SUNLIT_WILDS, 1)
	var spot: Vector3 = spots[0] if not spots.is_empty() else Vector3(120.0, _terrain_y(Vector3(120.0, 0.0, 120.0)), 120.0)
	spot.y = _terrain_y(spot)
	hero.recall_to(spot + Vector3.UP * 0.5)
	await _frames(12)
	hero.apply_damage({
		"amount": 1.0e9,
		"source_peer_id": 0,
		"source_tag": "test_fatal",
		"impulse": Vector3.ZERO,
		"hit_position": hero.global_position + Vector3.UP,
	})
	var respawn: MortalRespawn = hero.get_mortal_respawn()
	_want(respawn.is_respawning(), "hero did not enter respawning after fatal damage (hp=%.1f)" % hero.get_hp())
	var min_y: float = hero.global_position.y
	var stayed_respawning: bool = respawn.is_respawning()
	for i: int in RESPAWN_FRAMES:
		await get_tree().physics_frame
		if is_instance_valid(hero):
			min_y = minf(min_y, hero.global_position.y)
		if not respawn.is_respawning():
			stayed_respawning = false
	_want(stayed_respawning, "respawn finished before the fast-forward")
	_want(min_y >= -20.0, "hero fell below -20 while respawning: min_y=%.3f" % min_y)
	respawn.set("_respawn_left", 0.05)
	for i: int in 60:
		if not respawn.is_respawning():
			break
		await get_tree().physics_frame
	_want(not respawn.is_respawning(), "respawn did not finish after fast-forward")
	await _frames(RESPAWN_FRAMES)
	var after: PetrelHero = _hero()
	if not _want(after != null and is_instance_valid(after), "no local hero after respawn"):
		_verdict("02", "Fatal death respawns on ground")
		return
	_want(after.is_armored(), "hero is not armored after respawn")
	var shape: CollisionShape3D = after.get("_shape") as CollisionShape3D
	_want(shape != null and not shape.disabled, "hero collision shape is still disabled after respawn")
	var y: float = after.global_position.y
	var terrain_y: float = _terrain_y(after.global_position)
	_want(y >= terrain_y - 0.2, "hero fell through floor after respawn: y=%.3f terrain=%.3f" % [y, terrain_y])
	_want(y < terrain_y + 5.0, "hero too far above terrain after respawn: y=%.3f terrain=%.3f" % [y, terrain_y])
	_verdict("02", "Fatal death respawns on ground", "y=%.2f terrain=%.2f min_y=%.2f" % [y, terrain_y, min_y])


## 3. Below-ground recall: recalling to an underground point lifts the hero back onto terrain.
func _check_below_ground_recall() -> void:
	var hero: PetrelHero = _hero()
	if not _want(hero != null and is_instance_valid(hero), "no local hero before recall"):
		_verdict("03", "Below-ground recall recovers")
		return
	hero.recall_to(Vector3(60.0, -15.0, 60.0))
	await _frames(SETTLE_FRAMES)
	var y: float = hero.global_position.y
	var terrain_y: float = _terrain_y(hero.global_position)
	_want(y >= terrain_y - 0.2, "below-ground recall left hero in terrain: y=%.3f terrain=%.3f" % [y, terrain_y])
	_want(y > -20.0, "below-ground recall left hero in void: y=%.3f" % y)
	_verdict("03", "Below-ground recall recovers", "y=%.2f terrain=%.2f" % [y, terrain_y])


## 4. Hero swap: swapping to another hero and back keeps the new body on terrain.
func _check_hero_swap() -> void:
	var before: float = 0.0
	for step: int in 2:
		var index: int = 1 if step == 0 else 0
		_net.rpc("_rpc_hero_pick", index)
		await _wait(0.25)
		await _frames(SWAP_FRAMES)
		var hero: PetrelHero = _hero()
		if not _want(hero != null and is_instance_valid(hero), "no local hero after swap to %d" % index):
			continue
		_want(_net.get_hero_pick(1) == index, "hero pick is %d, expected %d" % [_net.get_hero_pick(1), index])
		var y: float = hero.global_position.y
		var terrain_y: float = _terrain_y(hero.global_position)
		_want(y >= terrain_y - 0.2, "hero %d fell through floor after swap: y=%.3f terrain=%.3f" % [index, y, terrain_y])
		_want(y < terrain_y + 5.0, "hero %d too far above terrain after swap: y=%.3f terrain=%.3f" % [index, y, terrain_y])
		before = y - terrain_y
	_verdict("04", "Hero swap stays on terrain", "height_over_terrain=%.2f" % before)

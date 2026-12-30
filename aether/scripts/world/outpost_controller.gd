class_name OutpostController
extends Node3D

## Reclaimable frontier outpost (Pass 8). Pre-instantiates both `broken` and `rebuilt` scenes once;
## swaps via visibility/process_mode/deferred collider toggle (zero runtime instantiate/free on swap).
## Host checks reclaim condition every 0.5 s (hero <= 18 m, 0 enemies <= 26 m).

const CHECK_INTERVAL_S: float = 0.5
const RECLAIM_HERO_RADIUS_M: float = 18.0
const RECLAIM_ENEMY_CLEAR_M: float = 26.0
const COLLISION_LAYER_BUILT: int = 2
const DEFAULT_MAX_HP: float = 650.0
const RESPAWN_OFFSET: Vector3 = Vector3(4.0, 0.5, 4.0)

var outpost_id: String = ""
var asset_key: String = "outpost_watchpost"
var reclaimed: bool = false
var max_hp: float = DEFAULT_MAX_HP
var hp: float = DEFAULT_MAX_HP

var _broken_root: Node3D
var _rebuilt_root: Node3D
var _broken_shapes: Array[CollisionShape3D] = []
var _rebuilt_shapes: Array[CollisionShape3D] = []
var _beacon: Node3D
var _allies: Array[Node3D] = []
var _check_left: float = CHECK_INTERVAL_S
var _ever_reclaimed: bool = false


## Call before or after add_child(). `p_asset_key` is one of:
## outpost_watchpost, outpost_supply_depot, outpost_signal_post.
func setup(p_outpost_id: String, p_asset_key: String, world_pos: Vector3) -> void:
	outpost_id = p_outpost_id
	asset_key = p_asset_key
	global_position = world_pos


func _ready() -> void:
	add_to_group("outposts")
	add_to_group("late_sync")
	set_meta("reach", 4.0)
	_build_states()
	_build_beacon()
	_apply_visual_state(reclaimed)


func _build_states() -> void:
	_broken_root = _instantiate_state("broken")
	_rebuilt_root = _instantiate_state("rebuilt")
	_broken_shapes = _collect_shapes(_broken_root)
	_rebuilt_shapes = _collect_shapes(_rebuilt_root)


func _instantiate_state(state_name: String) -> Node3D:
	var role: String = "structure_props.%s.%s" % [asset_key, state_name]
	var scene: PackedScene = AssetResolver.load_scene(role)
	var root: Node3D
	if scene != null:
		root = scene.instantiate() as Node3D
	if root == null:
		var path: String = "res://assets/models/pairs/f1-world-a/%s/%s_%s.tscn" % [asset_key, asset_key, state_name]
		root = Identity.model(path, Vector3(6.0, 4.0, 6.0), Color(0.5, 0.45, 0.4) if state_name == "rebuilt" else Color(0.28, 0.25, 0.22))
	root.name = "State_" + state_name
	ArtStyle.dress(root, state_name == "rebuilt")
	add_child(root)
	for body_node: Node in root.find_children("*", "StaticBody3D", true, false):
		var body: StaticBody3D = body_node as StaticBody3D
		if body != null:
			body.collision_layer = COLLISION_LAYER_BUILT
			body.collision_mask = 0
	var lod0: GeometryInstance3D = root.find_child("LOD0", true, false) as GeometryInstance3D
	var lod1: GeometryInstance3D = root.find_child("LOD1", true, false) as GeometryInstance3D
	if lod0 != null and lod1 != null and lod1.visibility_range_begin > 0.0:
		lod0.visibility_range_end = lod1.visibility_range_begin
		lod0.visibility_range_end_margin = 0.0
	return root


func _collect_shapes(root: Node3D) -> Array[CollisionShape3D]:
	var out: Array[CollisionShape3D] = []
	if root == null:
		return out
	for found: Node in root.find_children("*", "CollisionShape3D", true, false):
		var shape: CollisionShape3D = found as CollisionShape3D
		if shape != null:
			out.append(shape)
	return out


func _build_beacon() -> void:
	_beacon = Node3D.new()
	_beacon.name = "ReclaimedBeacon"
	var light: OmniLight3D = OmniLight3D.new()
	light.light_color = Color(0.42, 0.85, 1.0)
	light.light_energy = 4.0
	light.omni_range = 24.0
	light.position = Vector3(0.0, 6.5, 0.0)
	_beacon.add_child(light)
	var orb: MeshInstance3D = MeshInstance3D.new()
	var sph: SphereMesh = SphereMesh.new()
	sph.radius = 0.35
	sph.height = 0.7
	orb.mesh = sph
	orb.position = Vector3(0.0, 6.5, 0.0)
	orb.material_override = Fx.glow(Color(0.55, 0.9, 1.0), 4.0)
	orb.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_beacon.add_child(orb)
	_beacon.visible = false
	add_child(_beacon)


func _apply_visual_state(is_rebuilt: bool) -> void:
	reclaimed = is_rebuilt
	if _broken_root != null:
		_broken_root.visible = not is_rebuilt
		_broken_root.process_mode = Node.PROCESS_MODE_DISABLED if is_rebuilt else Node.PROCESS_MODE_INHERIT
	for shape: CollisionShape3D in _broken_shapes:
		if shape != null:
			shape.set_deferred("disabled", is_rebuilt)
	if _rebuilt_root != null:
		_rebuilt_root.visible = is_rebuilt
		_rebuilt_root.process_mode = Node.PROCESS_MODE_INHERIT if is_rebuilt else Node.PROCESS_MODE_DISABLED
	for shape: CollisionShape3D in _rebuilt_shapes:
		if shape != null:
			shape.set_deferred("disabled", not is_rebuilt)
	if _beacon != null:
		_beacon.visible = is_rebuilt
	if is_rebuilt:
		add_to_group("damageable")
	elif is_in_group("damageable"):
		remove_from_group("damageable")


func _physics_process(delta: float) -> void:
	if reclaimed or not NetProtocol.is_server_authority():
		return
	_check_left -= delta
	if _check_left > 0.0:
		return
	_check_left = CHECK_INTERVAL_S
	if _hero_nearby() and _area_clear_of_enemies():
		reclaim()


func _hero_nearby() -> bool:
	var r2: float = RECLAIM_HERO_RADIUS_M * RECLAIM_HERO_RADIUS_M
	for node: Node in get_tree().get_nodes_in_group("heroes"):
		var hero: Node3D = node as Node3D
		if hero != null and global_position.distance_squared_to(hero.global_position) <= r2:
			return true
	return false


func _area_clear_of_enemies() -> bool:
	var r2: float = RECLAIM_ENEMY_CLEAR_M * RECLAIM_ENEMY_CLEAR_M
	for node: Node in get_tree().get_nodes_in_group("enemies"):
		var enemy: Node3D = node as Node3D
		if enemy != null and not (enemy is EnemyBase and (enemy as EnemyBase).is_calm()) and global_position.distance_squared_to(enemy.global_position) <= r2:
			return false
	return true


func is_reclaimed() -> bool:
	return reclaimed


func get_outpost_id() -> String:
	return outpost_id


func get_respawn_position() -> Vector3:
	return global_position + RESPAWN_OFFSET


func get_hp() -> float:
	return hp


func sync_peer(peer_id: int) -> void:
	if reclaimed:
		_rpc_join_state.rpc_id(peer_id)


@rpc("authority", "call_remote", "reliable")
func _rpc_join_state() -> void:
	_apply_visual_state(true)
	_ever_reclaimed = true
	_spawn_allies()


func get_save() -> Dictionary:
	return {"reclaimed": reclaimed, "hp": hp} if _ever_reclaimed else {}


func load_save(data: Dictionary) -> void:
	_ever_reclaimed = true
	hp = float(data["hp"])
	if bool(data["reclaimed"]):
		_rpc_join_state()
		(_find_run_director() as RunDirector).register_respawn_point(get_respawn_position())


func apply_damage(payload: Dictionary) -> void:
	if not reclaimed or not NetProtocol.is_server_authority():
		return
	var amount: float = float(payload.get("amount", 0.0))
	if amount <= 0.0:
		return
	hp = maxf(0.0, hp - amount)
	if hp <= 0.0:
		overrun()


func reclaim() -> void:
	if reclaimed or not NetProtocol.is_server_authority():
		return
	hp = max_hp
	rpc_set_reclaimed.rpc(true)


func overrun() -> void:
	if not reclaimed or not NetProtocol.is_server_authority():
		return
	rpc_set_reclaimed.rpc(false)


@rpc("authority", "call_local", "reliable")
func rpc_set_reclaimed(state: bool) -> void:
	if state == reclaimed:
		return
	_apply_visual_state(state)
	var fx_seed: int = hash([outpost_id, state])
	if state:
		hp = max_hp
		AudioMixer.play_structure_transition(asset_key, "build_complete", global_position, fx_seed)
		_spawn_allies()
		var dir: Node = _find_run_director()
		if dir != null and dir.has_method("on_outpost_reclaimed"):
			dir.call("on_outpost_reclaimed", outpost_id, get_respawn_position())
		if not _ever_reclaimed:
			_ever_reclaimed = true
			Fx.ticker("Outpost reclaimed: dwarves mining & respawn active.")
		else:
			Fx.ticker("Outpost rebuilt.")
	else:
		AudioMixer.play_structure_transition(asset_key, "destroyed", global_position, fx_seed)
		_clear_allies()
		var dir2: Node = _find_run_director()
		if dir2 != null and dir2.has_method("unregister_respawn_point"):
			dir2.call("unregister_respawn_point", get_respawn_position())
		Fx.ticker("Outpost overrun!")


func _spawn_allies() -> void:
	if not _allies.is_empty():
		return
	var roles: Array[String] = ["dwarf_miner", "dwarf_guard"]
	var offsets: Array[Vector3] = [Vector3(-3.0, 0.2, 4.5), Vector3(3.0, 0.2, -4.5)]
	for i: int in roles.size():
		var dwarf_script: GDScript = load("res://scripts/world/dwarf_ally.gd") as GDScript
		if dwarf_script == null:
			break
		var dwarf: Node3D = dwarf_script.new() as Node3D
		if dwarf == null:
			continue
		dwarf.name = "Outpost_%s_%s" % [outpost_id, roles[i]]
		if dwarf.has_method("setup"):
			dwarf.call("setup", roles[i], global_position + offsets[i])
		get_parent().add_child(dwarf)
		_allies.append(dwarf)


func _clear_allies() -> void:
	for ally: Node3D in _allies:
		if is_instance_valid(ally):
			ally.queue_free()
	_allies.clear()


func _find_run_director() -> Node:
	if not is_inside_tree():
		return null
	return get_tree().root.find_child("RunDirector", true, false)

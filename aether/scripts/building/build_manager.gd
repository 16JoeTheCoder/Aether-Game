class_name BuildManager
extends Node3D

## 2 m grid building. The host validates, charges shared aether and spawns; peers mirror the result.
## Build mode (B): mouse wheel or 1-8 picks a module, R rotates, LMB places.

const BUILD_RADIUS_M: float = 60.0
const REACH_M: float = 14.0
const FOOTPRINT: Vector3 = Vector3(1.6, 1.5, 1.6)

var _modules: Dictionary = {}
var _cells: Dictionary = {}
var _next_id: int = 1
var _painted: Array[Node3D] = []
var _build_mode: bool = false
var _selected: int = 0
var _yaw: int = 0
var _ghost_cell: Vector3i = Vector3i.ZERO
var _ghost_valid: bool = false
var _ghost: MeshInstance3D
var _ghost_mat: StandardMaterial3D


func _ready() -> void:
	add_to_group("build_manager")
	_ghost_mat = Fx.glow(Color(0.3, 1.0, 0.5), 1.0, 0.35)
	_ghost = Fx.mesh(Fx.box(Vector3(1.96, 1.96, 1.96)), _ghost_mat)
	_ghost.visible = false
	add_child(_ghost)
	add_to_group("late_sync")


func _net() -> NetManager:
	return get_tree().get_first_node_in_group("net_manager") as NetManager


# --- Placement -----------------------------------------------------------------------------------

func cell_to_world(grid_pos: Vector3i) -> Vector3:
	return Vector3(grid_pos) * GameConfig.num("building.grid_size_m", 2.0)


func world_to_cell(at: Vector3) -> Vector3i:
	return Vector3i((at / GameConfig.num("building.grid_size_m", 2.0)).round())


func can_place(module_type: int, grid_pos: Vector3i) -> bool:
	if module_type < 0 or module_type >= BuildModule.NAMES.size() or _cells.has(grid_pos):
		return false
	var at: Vector3 = cell_to_world(grid_pos)
	if Vector2(at.x, at.z).length() > BUILD_RADIUS_M:
		return false
	var query: PhysicsShapeQueryParameters3D = PhysicsShapeQueryParameters3D.new()
	var shape: BoxShape3D = BoxShape3D.new()
	shape.size = FOOTPRINT
	query.shape = shape
	query.transform = Transform3D(Basis.IDENTITY, at + Vector3.UP * 1.1)
	query.collision_mask = 2 | 4 | 8
	return get_world_3d().direct_space_state.intersect_shape(query, 1).is_empty()


func get_cost(module_type: int) -> int:
	return int(GameConfig.num("building.modules.%s.cost" % BuildModule.NAMES[module_type], 0.0))


func place_module(module_type: int, grid_pos: Vector3i, yaw_steps: int) -> int:
	if not NetProtocol.is_server_authority() or not can_place(module_type, grid_pos):
		return -1
	var net: NetManager = _net()
	if net == null or not net.spend_aether(get_cost(module_type)):
		return -1
	var id: int = _next_id
	_next_id += 1
	_rpc_spawn.rpc(id, module_type, grid_pos, posmod(yaw_steps, 4))
	return id


@rpc("authority", "call_local", "reliable")
func _rpc_spawn(id: int, module_type: int, grid_pos: Vector3i, yaw_steps: int) -> void:
	var module: BuildModule = BuildModule.new()
	module.setup(id, module_type)
	module.position = cell_to_world(grid_pos)
	module.rotation.y = yaw_steps * PI * 0.5
	module.set_meta("cell", grid_pos)
	module.set_meta("yaw_steps", yaw_steps)
	add_child(module)
	_modules[id] = module
	_cells[grid_pos] = id
	GameEvents.build_module_placed.emit(id, module_type, module.global_position, yaw_steps * 90.0)


func get_save() -> Dictionary:
	var out: Array = []
	for module: BuildModule in _modules.values():
		out.append([module.module_type, module.get_meta("cell"), module.get_meta("yaw_steps"), module.get_hp()])
	return {"modules": out} if not out.is_empty() else {}


func load_save(data: Dictionary) -> void:
	for entry: Array in data["modules"]:
		_rpc_spawn(_next_id, int(entry[0]), entry[1], int(entry[2]))
		(_modules[_next_id] as BuildModule).set_hp(float(entry[3]))
		_next_id += 1


func sync_peer(peer_id: int) -> void:
	for id: int in _modules.keys():
		var module: BuildModule = _modules[id] as BuildModule
		_rpc_spawn.rpc_id(peer_id, id, module.module_type, module.get_meta("cell"), int(module.get_meta("yaw_steps")))


func remove_module(id: int) -> void:
	if NetProtocol.is_server_authority() and _modules.has(id):
		_rpc_remove.rpc(id)


@rpc("authority", "call_local", "reliable")
func _rpc_remove(id: int) -> void:
	var module: BuildModule = _modules.get(id) as BuildModule
	if module == null:
		return
	_modules.erase(id)
	_cells.erase(module.get_meta("cell"))
	GameEvents.build_module_destroyed.emit(id, module.global_position)
	Fx.pulse(self, module.global_position + Vector3.UP, 2.5, Color(1.0, 0.45, 0.2), 0.4)
	module.queue_free()


# --- Queries -------------------------------------------------------------------------------------

func get_shared_aether() -> int:
	var net: NetManager = _net()
	return net.get_shared_aether() if net != null else 0


func get_module_count() -> int:
	return _modules.size()


func get_module(module_id: int) -> Node3D:
	return _modules.get(module_id) as Node3D


func is_cell_occupied(grid_pos: Vector3i) -> bool:
	return _cells.has(grid_pos)


func get_module_type_at(grid_pos: Vector3i) -> int:
	return (_modules[_cells[grid_pos]] as BuildModule).module_type if _cells.has(grid_pos) else -1


func get_arc_turrets() -> Array[Node3D]:
	return _of_type(GameTypes.BuildModuleType.ARC_AUTO_TURRET)


func _of_type(module_type: int) -> Array[Node3D]:
	var out: Array[Node3D] = []
	for module: BuildModule in _modules.values():
		if module.module_type == module_type:
			out.append(module)
	return out


func get_pylon_lock_speed_mult() -> float:
	var pylons: Array[Node3D] = _of_type(GameTypes.BuildModuleType.TARGETING_PYLON)
	return (pylons[0] as BuildModule).lock_speed_mult if not pylons.is_empty() else 1.0


# --- Painted locks -------------------------------------------------------------------------------

func paint_lock_marker(target_pos: Vector3) -> Node3D:
	if _of_type(GameTypes.BuildModuleType.TARGETING_PYLON).is_empty():
		return null
	_rpc_paint.rpc(target_pos)
	return _painted.back() as Node3D


@rpc("authority", "call_local", "reliable")
func _rpc_paint(target_pos: Vector3) -> void:
	while _painted.size() >= int(GameConfig.num("tactical_overlord.pylon_paint_max_targets", 3.0)):
		(_painted.pop_front() as Node3D).queue_free()
	var marker: MeshInstance3D = Fx.mesh(Fx.ring(1.4, 0.15), Fx.glow(Color(1.0, 0.75, 0.2), 4.0))
	marker.add_to_group("painted_lock_target")
	add_child(marker)
	marker.global_position = target_pos + Vector3.UP * 0.4
	_painted.append(marker)


func get_painted_locks() -> Array[Node3D]:
	return _painted


# --- Local build mode ----------------------------------------------------------------------------

func is_build_mode() -> bool:
	return _build_mode


func get_selected_module() -> int:
	return _selected


func set_build_mode(enabled: bool) -> void:
	_build_mode = enabled
	_ghost.visible = enabled


func toggle_build_mode() -> void:
	set_build_mode(not _build_mode)


func _unhandled_input(event: InputEvent) -> void:
	if not _build_mode:
		return
	var count: int = BuildModule.NAMES.size()
	if event.is_action_pressed("build_rotate"):
		_yaw = (_yaw + 1) % 4
	elif event.is_action_pressed("build_place"):
		if _ghost_valid:
			NetProtocol.request_place_build_module.rpc_id(1, _selected, _ghost_cell, _yaw)
	elif event.is_action_pressed("fire_missiles"):
		set_build_mode(false)
	elif event is InputEventMouseButton and event.is_pressed():
		var button: MouseButton = (event as InputEventMouseButton).button_index
		if button == MOUSE_BUTTON_WHEEL_UP:
			_selected = posmod(_selected - 1, count)
		elif button == MOUSE_BUTTON_WHEEL_DOWN:
			_selected = (_selected + 1) % count
	elif event is InputEventKey and event.is_pressed():
		var index: int = (event as InputEventKey).physical_keycode - KEY_1
		if index >= 0 and index < count:
			_selected = index


func _physics_process(_delta: float) -> void:
	if not _build_mode:
		return
	var camera: Camera3D = get_viewport().get_camera_3d()
	if camera == null:
		return
	var from: Vector3 = camera.global_position
	var aim: Vector3 = -camera.global_basis.z
	var query: PhysicsRayQueryParameters3D = PhysicsRayQueryParameters3D.create(from, from + aim * REACH_M, 1 | 2)
	var hit: Dictionary = get_world_3d().direct_space_state.intersect_ray(query)
	var at: Vector3 = from + aim * REACH_M * 0.7
	if not hit.is_empty():
		at = (hit["position"] as Vector3) + (hit["normal"] as Vector3) * 0.9 - Vector3.UP * 0.9
	_ghost_cell = world_to_cell(at)
	_ghost_valid = can_place(_selected, _ghost_cell) and get_shared_aether() >= get_cost(_selected)
	_ghost.global_position = cell_to_world(_ghost_cell) + Vector3.UP
	_ghost.rotation.y = _yaw * PI * 0.5
	_ghost_mat.albedo_color = Color(0.3, 1.0, 0.5, 0.35) if _ghost_valid else Color(1.0, 0.25, 0.2, 0.35)
	_ghost_mat.emission = _ghost_mat.albedo_color

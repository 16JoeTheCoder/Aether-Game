class_name DismemberPool
extends Node3D

## Zero-allocation ring pool of up to 32 RigidBody3D severed-limb carriers.
## Auto-freezes settled limbs (speed_sq < 0.12 for 0.4 s) to save Jolt CPU, respects
## Quality.limb_budget() (Low=12, Med=24, High=32) and GorePool.get_gore_level() (0 = disabled),
## and recycles after RECYCLE_S (6.0 s) or when the active cap is reached.

const MAX_POOL: int = 32
const RECYCLE_S: float = 6.0
const SETTLE_SPEED_SQ: float = 0.12
const SETTLE_HOLD_S: float = 0.4
const LIMB_LAYER: int = 32
const LIMB_MASK: int = 1 | 2
const FALLBACK_COLOR: Color = Color(0.45, 0.08, 0.08)

static var _instance: DismemberPool
static var _mesh_cache: Dictionary = {}   # "path#node" -> Mesh
static var _fallback_mesh: CapsuleMesh
static var _shared_mat: StandardMaterial3D
static var _fallback_mats: Dictionary = {}   # Color -> StandardMaterial3D


class LimbSlot:
	extends RefCounted

	var body: RigidBody3D
	var visual: MeshInstance3D
	var col: CollisionShape3D
	var shape: BoxShape3D
	var active: bool = false
	var age: float = 0.0
	var still_time: float = 0.0
	var settled: bool = false


var _slots: Array[LimbSlot] = []
var _next_idx: int = 0
var _cap: int = MAX_POOL
var _active_count: int = 0
var _pool_ready: bool = false


func _enter_tree() -> void:
	_instance = self


func _exit_tree() -> void:
	if _instance == self:
		_instance = null


func _ready() -> void:
	add_to_group("dismember_pool")
	_cap = mini(MAX_POOL, Quality.limb_budget())
	_preallocate()


func _preallocate() -> void:
	if _pool_ready:
		return
	_pool_ready = true
	if _fallback_mesh == null:
		_fallback_mesh = CapsuleMesh.new()
		_fallback_mesh.radius = 0.09
		_fallback_mesh.height = 0.48
		_fallback_mesh.radial_segments = 6
		_fallback_mesh.rings = 2
	if _shared_mat == null:
		_shared_mat = StandardMaterial3D.new()
		_shared_mat.albedo_color = Color.WHITE
		_shared_mat.roughness = 0.72
		_shared_mat.metallic_specular = 0.2
		_shared_mat.vertex_color_use_as_albedo = true
	for i: int in MAX_POOL:
		var slot: LimbSlot = LimbSlot.new()
		var body: RigidBody3D = RigidBody3D.new()
		body.name = "LimbSlot%d" % i
		body.collision_layer = LIMB_LAYER
		body.collision_mask = LIMB_MASK
		body.mass = 4.5
		body.freeze = true
		body.visible = false
		body.process_mode = Node.PROCESS_MODE_DISABLED
		var vis: MeshInstance3D = MeshInstance3D.new()
		vis.mesh = _fallback_mesh
		vis.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		body.add_child(vis)
		var shp: BoxShape3D = BoxShape3D.new()
		shp.size = Vector3(0.22, 0.42, 0.22)
		var col: CollisionShape3D = CollisionShape3D.new()
		col.shape = shp
		col.disabled = true
		body.add_child(col)
		add_child(body)
		slot.body = body
		slot.visual = vis
		slot.col = col
		slot.shape = shp
		_slots.append(slot)


## Static entry point: throws a pooled severed limb with zero runtime node allocations.
## Optionally pass `limb_node_name` (e.g. "limb_leg_front_l") to pick one sub-mesh from a *_limbs.glb.
static func throw_limb(at: Vector3, impulse: Vector3, limb_glb_path: String, color: Color, scale_mult: float = 1.0, limb_node_name: String = "") -> bool:
	if not is_instance_valid(_instance):
		return false
	return _instance._spawn(at, impulse, limb_glb_path, color, scale_mult, limb_node_name)


static func clear_mesh_cache() -> void:
	_mesh_cache.clear()


func get_active_count() -> int:
	return _active_count


func apply_quality() -> void:
	_cap = mini(MAX_POOL, Quality.limb_budget())
	if _active_count <= _cap:
		return
	var excess: int = _active_count - _cap
	var order: Array[LimbSlot] = []
	for slot: LimbSlot in _slots:
		if slot.active:
			order.append(slot)
	order.sort_custom(func(a: LimbSlot, b: LimbSlot) -> bool: return a.age > b.age)
	for i: int in mini(excess, order.size()):
		_release_slot(order[i])


func _gore_enabled() -> bool:
	if not is_inside_tree():
		return true
	var gore: Node = get_tree().get_first_node_in_group("gore_pool")
	if gore != null and gore.has_method("get_gore_level"):
		return int(gore.call("get_gore_level")) > 0
	return true


func _resolve_limb_mesh(limb_glb_path: String, limb_node_name: String) -> Mesh:
	if limb_glb_path.is_empty():
		return _fallback_mesh
	var cache_key: String = "%s#%s" % [limb_glb_path, limb_node_name]
	if _mesh_cache.has(cache_key):
		var cached: Variant = _mesh_cache[cache_key]
		return (cached as Mesh) if cached is Mesh else _fallback_mesh
	if not ResourceLoader.exists(limb_glb_path):
		_mesh_cache[cache_key] = _fallback_mesh
		return _fallback_mesh
	var scene: PackedScene = load(limb_glb_path) as PackedScene
	if scene == null:
		_mesh_cache[cache_key] = _fallback_mesh
		return _fallback_mesh
	var inst: Node = scene.instantiate()
	var picked_mesh: Mesh = null
	if not limb_node_name.is_empty():
		var target: Node = inst.find_child(limb_node_name, true, false)
		if target is MeshInstance3D:
			picked_mesh = (target as MeshInstance3D).mesh
		elif target != null:
			for child: Node in target.find_children("*", "MeshInstance3D", true, false):
				picked_mesh = (child as MeshInstance3D).mesh
				break
	if picked_mesh == null:
		if inst is MeshInstance3D:
			picked_mesh = (inst as MeshInstance3D).mesh
		else:
			for child: Node in inst.find_children("*", "MeshInstance3D", true, false):
				picked_mesh = (child as MeshInstance3D).mesh
				break
	inst.free()
	var final_mesh: Mesh = picked_mesh if picked_mesh != null else _fallback_mesh
	_mesh_cache[cache_key] = final_mesh
	return final_mesh


func _acquire_slot() -> LimbSlot:
	if _slots.is_empty():
		_preallocate()
	if _cap <= 0:
		return null
	# 1. Try to find an inactive slot within the quality cap window.
	for step: int in _cap:
		var idx: int = (_next_idx + step) % _slots.size()
		var candidate: LimbSlot = _slots[idx]
		if not candidate.active:
			_next_idx = (idx + 1) % _slots.size()
			return candidate
	# 2. Recycle oldest active slot (ring fallback).
	var oldest: LimbSlot = null
	for slot: LimbSlot in _slots:
		if slot.active and (oldest == null or slot.age > oldest.age):
			oldest = slot
	if oldest != null:
		_release_slot(oldest)
		return oldest
	var fallback: LimbSlot = _slots[_next_idx % _slots.size()]
	_next_idx = (_next_idx + 1) % _slots.size()
	return fallback


func _spawn(at: Vector3, impulse: Vector3, limb_glb_path: String, color: Color, scale_mult: float, limb_node_name: String) -> bool:
	if not _gore_enabled() or _cap <= 0:
		return false
	var slot: LimbSlot = _acquire_slot()
	if slot == null:
		return false
	var sm: float = clampf(scale_mult, 0.3, 3.0)
	var mesh: Mesh = _resolve_limb_mesh(limb_glb_path, limb_node_name)
	slot.visual.mesh = mesh
	slot.visual.scale = Vector3.ONE * sm
	if mesh == _fallback_mesh:
		var use_color: Color = color if color.a > 0.0 else FALLBACK_COLOR
		if not _fallback_mats.has(use_color):
			var fallback_mat: StandardMaterial3D = StandardMaterial3D.new()
			fallback_mat.albedo_color = use_color
			fallback_mat.roughness = 0.7
			fallback_mat.metallic_specular = 0.2
			_fallback_mats[use_color] = fallback_mat
		slot.visual.material_override = _fallback_mats[use_color] as StandardMaterial3D
	else:
		slot.visual.material_override = null
	var bounds: AABB = mesh.get_aabb()
	slot.shape.size = Vector3(
		maxf(0.14, bounds.size.x * sm * 0.7),
		maxf(0.14, bounds.size.y * sm * 0.7),
		maxf(0.14, bounds.size.z * sm * 0.7)
	)
	slot.body.global_position = at
	slot.body.global_basis = Basis.IDENTITY
	slot.body.reset_physics_interpolation()
	slot.col.set_deferred("disabled", false)
	slot.body.collision_layer = LIMB_LAYER
	slot.body.collision_mask = LIMB_MASK
	slot.body.process_mode = Node.PROCESS_MODE_INHERIT
	slot.body.visible = true
	slot.body.freeze = false
	slot.body.linear_velocity = impulse + Vector3.UP * 2.5
	var spin: Vector3 = impulse.cross(Vector3.UP)
	slot.body.angular_velocity = (spin.normalized() * minf(12.0, impulse.length() * 0.6)) if spin.length_squared() > 0.01 else Vector3(3.0, 2.0, -4.0)
	slot.age = 0.0
	slot.still_time = 0.0
	slot.settled = false
	slot.active = true
	_active_count += 1
	return true


func _release_slot(slot: LimbSlot) -> void:
	if not slot.active:
		return
	slot.active = false
	slot.age = 0.0
	slot.still_time = 0.0
	slot.settled = false
	slot.body.linear_velocity = Vector3.ZERO
	slot.body.angular_velocity = Vector3.ZERO
	slot.body.freeze = true
	slot.body.visible = false
	slot.body.process_mode = Node.PROCESS_MODE_DISABLED
	slot.col.set_deferred("disabled", true)
	_active_count = maxi(0, _active_count - 1)


func _physics_process(delta: float) -> void:
	if _active_count <= 0:
		return
	for slot: LimbSlot in _slots:
		if not slot.active:
			continue
		slot.age += delta
		if slot.age >= RECYCLE_S:
			_release_slot(slot)
			continue
		if not slot.settled:
			if slot.body.linear_velocity.length_squared() < SETTLE_SPEED_SQ:
				slot.still_time += delta
				if slot.still_time >= SETTLE_HOLD_S:
					slot.settled = true
					slot.body.linear_velocity = Vector3.ZERO
					slot.body.angular_velocity = Vector3.ZERO
					slot.body.freeze = true
			else:
				slot.still_time = 0.0

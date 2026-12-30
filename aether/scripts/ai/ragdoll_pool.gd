class_name RagdollPool
extends Node3D

## Pre-allocated ring pool of up to 16 tumbling capsule bodies (scaled by Quality.ragdoll_budget()).
## Zero RigidBody3D / CollisionShape3D allocations or queue_free() during combat; bodies are reset,
## frozen, and hidden in place on release.

const DUMMY_SECONDS: float = 3.5
const MAX_POOL: int = 16
const RAGDOLL_LAYER: int = 32
const RAGDOLL_MASK: int = 1 | 2


class Tumble:
	extends RigidBody3D

	var victim: Node3D
	var col: CollisionShape3D
	var shape: CapsuleShape3D
	var age: float = 0.0
	var still: float = 0.0
	var speed: float = 0.0
	var splatted: bool = false
	var height: float = 1.0
	var in_use: bool = false
	var bowled_ids: Dictionary = {}


var _pool: Array[Tumble] = []
var _active: Array[Tumble] = []
var _cap: int = MAX_POOL
var _pool_ready: bool = false


func _ready() -> void:
	add_to_group("ragdoll_pool")
	_cap = _effective_cap()
	_preallocate()
	GameEvents.ragdoll_impulse_requested.connect(_on_impulse_requested)


func _effective_cap() -> int:
	var cfg_cap: int = int(GameConfig.num("physics_and_gore.max_active_ragdolls", float(MAX_POOL)))
	return mini(MAX_POOL, mini(cfg_cap, Quality.ragdoll_budget()))


func _preallocate() -> void:
	if _pool_ready:
		return
	_pool_ready = true
	for i: int in MAX_POOL:
		var body: Tumble = Tumble.new()
		body.name = "RagdollSlot%d" % i
		body.collision_layer = RAGDOLL_LAYER
		body.collision_mask = RAGDOLL_MASK
		body.mass = 60.0
		body.contact_monitor = true
		body.max_contacts_reported = 2
		body.continuous_cd = true
		body.freeze = true
		body.visible = false
		body.process_mode = Node.PROCESS_MODE_DISABLED
		var shape: CapsuleShape3D = CapsuleShape3D.new()
		shape.radius = 0.34
		shape.height = 1.5
		var col: CollisionShape3D = CollisionShape3D.new()
		col.shape = shape
		col.disabled = true
		body.add_child(col)
		body.shape = shape
		body.col = col
		body.set_meta("tumbling", true)
		body.body_entered.connect(_on_contact.bind(body))
		add_child(body)
		_pool.append(body)


func apply_quality() -> void:
	_cap = _effective_cap()
	while _active.size() > _cap:
		_release(_active[0])


func get_active_count() -> int:
	return _active.size()


func _on_impulse_requested(path: NodePath, impulse: Vector3, hit_pos: Vector3) -> void:
	request_ragdoll(get_node_or_null(path) as Node3D, impulse, hit_pos)


func _acquire_body() -> Tumble:
	if not _pool_ready:
		_preallocate()
	for body: Tumble in _pool:
		if not body.in_use:
			return body
	if not _active.is_empty():
		var recycled: Tumble = _active[0]
		_release(recycled)
		return recycled
	return null


func request_ragdoll(target: Node3D, impulse: Vector3, _hit_pos: Vector3) -> bool:
	if target == null or not target.is_inside_tree():
		return false
	if target.is_in_group("heroes"):
		target.call("apply_external_impulse", impulse)
		return true
	for body: Tumble in _active:
		if body.victim == target:
			body.linear_velocity += impulse
			body.age = 0.0
			body.still = 0.0
			return true
	_cap = _effective_cap()
	if _cap <= 0:
		return false
	while _active.size() >= _cap:
		_release(_active[0])
	var body: Tumble = _acquire_body()
	if body == null:
		return false
	var size: float = maxf(0.3, float(target.get_meta("aim_height", 1.0)))
	body.victim = target
	body.height = size
	body.age = 0.0
	body.still = 0.0
	body.speed = 0.0
	body.splatted = false
	body.in_use = true
	body.collision_layer = RAGDOLL_LAYER
	body.collision_mask = RAGDOLL_MASK
	body.mass = 60.0
	body.shape.radius = 0.34 * size
	body.shape.height = maxf(1.5 * size, body.shape.radius * 2.1)
	body.global_position = target.global_position + Vector3.UP * size
	body.global_basis = Basis.IDENTITY
	body.reset_physics_interpolation()
	body.col.set_deferred("disabled", false)
	body.process_mode = Node.PROCESS_MODE_INHERIT
	body.visible = true
	body.freeze = false
	body.linear_velocity = impulse + Vector3.UP * 4.0
	body.angular_velocity = impulse.cross(Vector3.UP).normalized() * -minf(9.0, impulse.length() * 0.35) if impulse.length() > 0.5 else Vector3.ZERO
	_active.append(body)
	if target.has_method("on_ragdoll_started"):
		target.call("on_ragdoll_started")
	return true


func _physics_process(delta: float) -> void:
	for i: int in range(_active.size() - 1, -1, -1):
		var body: Tumble = _active[i]
		if not is_instance_valid(body.victim) or not body.victim.is_inside_tree() or body.victim.is_queued_for_deletion():
			_deactivate_body(body, i)
			continue
		body.age += delta
		_carry(body)
		_bowl(body)
		body.speed = body.linear_velocity.length()
		body.still = body.still + delta if body.speed < 1.2 else 0.0
		if body.still > 0.5 or body.age > GameConfig.num("physics_and_gore.ragdoll_sleep_freeze_s", DUMMY_SECONDS):
			_release(body)


func _carry(body: Tumble) -> void:
	var victim: Node3D = body.victim
	victim.global_position = body.global_position - Vector3.UP * body.height
	var visual: Node3D = victim.call("get_visual") as Node3D if victim.has_method("get_visual") else null
	if visual != null:
		var grow: float = visual.scale.x
		visual.global_transform = Transform3D(body.global_basis.orthonormalized().scaled(Vector3.ONE * grow), body.global_position - body.global_basis.y.normalized() * body.height)


func _bowl(body: Tumble) -> void:
	if body.speed < 6.0 or not NetProtocol.is_server_authority():
		return
	for other: Node3D in Fx.near(get_tree(), &"enemies", body.global_position - Vector3.UP * body.height, 1.2):
		if other != body.victim and not body.bowled_ids.has(other.get_instance_id()):
			body.bowled_ids[other.get_instance_id()] = true
			other.call("apply_knockback", body.linear_velocity * 0.6)
			if CookedLedger.me() != null and int(body.victim.get_meta("hurled_by", 0)) > 0:
				CookedLedger.me().host_pin(int(body.victim.get_meta("hurled_by", 0)), body.bowled_ids.size(), other.global_position + Vector3.UP * 2.0)


func _on_contact(other: Node, body: Tumble) -> void:
	if not body.in_use or body.splatted or not is_instance_valid(body.victim) or body.speed < GameConfig.num("physics_and_gore.wall_splat_min_speed", 18.0):
		return
	body.splatted = true
	var normal: Vector3 = -body.linear_velocity.normalized() if body.linear_velocity.length() > 0.5 else Vector3.UP
	var title: String = str(body.victim.call("get_display_name")) if body.victim.has_method("get_display_name") else "Dummy"
	GameEvents.wall_splat_occurred.emit(title, body.global_position, normal, body.speed)
	Fx.spike(get_tree(), "wall_splat")
	if not NetProtocol.is_server_authority():
		return
	Fx.ticker("%s met %s at %.0f m/s." % [title, "a wall" if other is StaticBody3D and (other as StaticBody3D).collision_layer != 1 else "the island", body.speed])
	if body.victim.has_method("on_hard_impact"):
		body.victim.call("on_hard_impact")
	if body.victim.has_method("apply_damage") and not body.victim.is_queued_for_deletion():
		var source: int = int(body.victim.get_meta("hurled_by", 0))
		VoicePlayer.hero(source, "super_splat")
		PhysicsImpactBus.impact(body.victim, source, GameConfig.num("physics_and_gore.wall_splat_bonus_damage", 95.0), "wall_splat", Vector3.ZERO, body.global_position, normal, false, true)


func _deactivate_body(body: Tumble, active_idx: int) -> void:
	if active_idx >= 0 and active_idx < _active.size():
		_active.remove_at(active_idx)
	body.victim = null
	body.in_use = false
	body.age = 0.0
	body.still = 0.0
	body.speed = 0.0
	body.splatted = false
	body.bowled_ids.clear()
	body.linear_velocity = Vector3.ZERO
	body.angular_velocity = Vector3.ZERO
	body.freeze = true
	body.visible = false
	body.process_mode = Node.PROCESS_MODE_DISABLED
	body.col.set_deferred("disabled", true)


func _release(body: Tumble) -> void:
	var victim: Node3D = body.victim
	var height: float = body.height
	var pos: Vector3 = body.global_position
	var idx: int = _active.find(body)
	_deactivate_body(body, idx)
	if is_instance_valid(victim) and victim.has_method("on_ragdoll_finished"):
		victim.global_position = pos - Vector3.UP * minf(height, 0.4)
		victim.call("on_ragdoll_finished")

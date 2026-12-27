class_name RagdollPool
extends Node3D

## At most 16 flying bodies. Each one is a tumbling capsule that carries the creature's own model,
## bowls over whatever it meets and splats when it hits something solid at speed.

const DUMMY_SECONDS: float = 3.5


class Tumble:
	extends RigidBody3D

	var victim: Node3D
	var age: float = 0.0
	var still: float = 0.0
	var speed: float = 0.0
	var splatted: bool = false
	var height: float = 1.0


var _active: Array[Tumble] = []


func _ready() -> void:
	add_to_group("ragdoll_pool")
	GameEvents.ragdoll_impulse_requested.connect(_on_impulse_requested)


func get_active_count() -> int:
	return _active.size()


func _on_impulse_requested(path: NodePath, impulse: Vector3, hit_pos: Vector3) -> void:
	request_ragdoll(get_node_or_null(path) as Node3D, impulse, hit_pos)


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
			return true
	while _active.size() >= int(GameConfig.num("physics_and_gore.max_active_ragdolls", 16.0)):
		_release(_active[0])
	var size: float = float(target.get_meta("aim_height", 1.0))
	var body: Tumble = Tumble.new()
	body.victim = target
	body.height = size
	body.collision_layer = 32
	body.collision_mask = 1 | 2
	body.mass = 60.0
	body.contact_monitor = true
	body.max_contacts_reported = 2
	body.continuous_cd = true
	var shape: CapsuleShape3D = CapsuleShape3D.new()
	shape.radius = 0.34 * size
	shape.height = maxf(1.5 * size, shape.radius * 2.1)
	body.add_child(Fx.collider(shape))
	body.set_meta("tumbling", true)
	add_child(body)
	body.global_position = target.global_position + Vector3.UP * size
	body.linear_velocity = impulse + Vector3.UP * 4.0
	body.angular_velocity = impulse.cross(Vector3.UP).normalized() * -minf(9.0, impulse.length() * 0.35) if impulse.length() > 0.5 else Vector3.ZERO
	body.body_entered.connect(_on_contact.bind(body))
	_active.append(body)
	if target.has_method("on_ragdoll_started"):
		target.call("on_ragdoll_started")
	return true


func _physics_process(delta: float) -> void:
	for i: int in range(_active.size() - 1, -1, -1):
		var body: Tumble = _active[i]
		if not is_instance_valid(body.victim) or not body.victim.is_inside_tree() or body.victim.is_queued_for_deletion():
			_active.remove_at(i)
			body.queue_free()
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
		if other != body.victim and not other.has_meta("bowled_%d" % body.get_instance_id()):
			other.set_meta("bowled_%d" % body.get_instance_id(), true)
			other.call("apply_knockback", body.linear_velocity * 0.6)


func _on_contact(other: Node, body: Tumble) -> void:
	if body.splatted or not is_instance_valid(body.victim) or body.speed < GameConfig.num("physics_and_gore.wall_splat_min_speed", 18.0):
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
		PhysicsImpactBus.impact(body.victim, source, GameConfig.num("physics_and_gore.wall_splat_bonus_damage", 95.0), "wall_splat", Vector3.ZERO, body.global_position, normal, false, true)


func _release(body: Tumble) -> void:
	_active.erase(body)
	if is_instance_valid(body.victim) and body.victim.has_method("on_ragdoll_finished"):
		body.victim.global_position = body.global_position - Vector3.UP * minf(body.height, 0.4)
		body.victim.call("on_ragdoll_finished")
	body.queue_free()

class_name DestructibleScatter
extends Node3D

## One MultiMesh of breakable props. The host decides what breaks; every peer hides the instance and throws debris.
## Domino chunks topple along the impulse and crush whatever they land on.

const MAX_DEBRIS: int = 24

static var _debris: Array[RigidBody3D] = []

var chunk_id: int = 0
## Keyed by the number of the prop, which is the same on every peer. `_seat` is its place in this cell's MultiMesh.
var _spots: Dictionary[int, Transform3D] = {}
var _proxies: Dictionary[int, ScatterProp] = {}
var _seat: Dictionary[int, int] = {}
var _multimesh: MultiMesh
var _size: Vector3 = Vector3.ONE
var _domino: bool = false


func build(id: int, shape: Mesh, spots: Dictionary, collider: Vector3, domino: bool) -> void:
	chunk_id = id
	name = "Scatter_%d_%d" % [id, spots.keys()[0]]
	_spots.assign(spots)
	_size = collider
	_domino = domino
	_multimesh = MultiMesh.new()
	_multimesh.transform_format = MultiMesh.TRANSFORM_3D
	_multimesh.mesh = shape
	_multimesh.instance_count = spots.size()
	for i: int in _spots:
		_seat[i] = _seat.size()
		var spot: Transform3D = spots[i]
		if domino:
			spot.origin.y += collider.y * 0.5 * spot.basis.y.length() - 0.6
		_multimesh.set_instance_transform(_seat[i], spot)
		var proxy: ScatterProp = ScatterProp.new()
		proxy.setup(self, i, collider * spot.basis.y.length())
		proxy.position = spots[i].origin
		add_child(proxy)
		_proxies[i] = proxy
	var holder: MultiMeshInstance3D = MultiMeshInstance3D.new()
	holder.multimesh = _multimesh
	add_child(holder)
	GameEvents.prop_destroyed.connect(_on_prop_destroyed)
	add_to_group("late_sync")


func _gone() -> PackedInt32Array:
	var out: PackedInt32Array = PackedInt32Array()
	for i: int in _spots:
		if not is_alive(i):
			out.append(i)
	return out


func sync_peer(peer_id: int) -> void:
	if _proxies.size() < _spots.size():
		_rpc_gone.rpc_id(peer_id, _gone())


func get_save() -> Dictionary:
	return {"gone": _gone()} if _proxies.size() < _spots.size() else {}


func load_save(data: Dictionary) -> void:
	_rpc_gone(data["gone"])


## Props that broke before this peer was here, without the debris.
@rpc("authority", "call_remote", "reliable")
func _rpc_gone(list: PackedInt32Array) -> void:
	for i: int in list:
		if is_alive(i):
			_proxies[i].queue_free()
			_proxies.erase(i)
			_multimesh.set_instance_transform(_seat[i], Transform3D(Basis.IDENTITY.scaled(Vector3.ONE * 0.001), _spots[i].origin))


func is_alive(index: int) -> bool:
	return _proxies.has(index)


func destroy(index: int, impulse: Vector3) -> void:
	if is_alive(index) and NetProtocol.is_server_authority():
		NetProtocol.replicate_prop_destroy.rpc(chunk_id, index, _spots[index].origin, impulse)


func shatter_region(center: Vector3, radius: float, impulse: Vector3) -> void:
	for i: int in _spots:
		if is_alive(i) and _spots[i].origin.distance_to(center) <= radius:
			destroy(i, impulse)


func _on_prop_destroyed(chunk: int, index: int, at: Vector3, impulse: Vector3) -> void:
	if chunk != chunk_id or not is_alive(index):
		return
	_proxies[index].queue_free()
	_proxies.erase(index)
	if _domino:
		_topple(index, impulse)
	else:
		_multimesh.set_instance_transform(_seat[index], Transform3D(Basis.IDENTITY.scaled(Vector3.ONE * 0.001), at))
		_throw_debris(at + Vector3.UP * _size.y * 0.4, impulse)


func _topple(index: int, impulse: Vector3) -> void:
	var stretch: float = _spots[index].basis.y.length()
	var length: float = _size.y * stretch
	var direction: Vector3 = Vector3(impulse.x, 0, impulse.z)
	direction = direction.normalized() if direction.length() > 0.1 else Vector3.RIGHT.rotated(Vector3.UP, index * 2.4)
	var foot: Vector3 = _spots[index].origin
	var axis: Vector3 = Vector3.UP.cross(direction)
	var tw: Tween = create_tween()
	tw.tween_method(_lean.bind(index, foot, axis, stretch, length), 0.0, PI * 0.5, 0.9).set_ease(Tween.EASE_IN).set_trans(Tween.TRANS_QUAD)
	tw.tween_callback(_crush.bind(foot, direction, length))


func _lean(angle: float, index: int, foot: Vector3, axis: Vector3, stretch: float, length: float) -> void:
	var tilt: Basis = Basis(axis, angle)
	_multimesh.set_instance_transform(_seat[index], Transform3D(tilt * Basis.IDENTITY.scaled(Vector3.ONE * stretch), foot + tilt.y * length * 0.5))


func _crush(foot: Vector3, direction: Vector3, length: float) -> void:
	Fx.pulse(get_parent(), foot + direction * length * 0.6, 5.0, Color(0.8, 0.7, 0.5), 0.5)
	if not NetProtocol.is_server_authority():
		return
	var damage: float = GameConfig.num("world.hazards.kinetic_domino_crush_damage", 450.0)
	for group: StringName in [&"enemies", &"boss"]:
		for victim: Node3D in Fx.near(get_tree(), group, foot, length + 3.0):
			var offset: Vector3 = victim.global_position - foot
			var along: float = offset.dot(direction)
			if along > -1.0 and (offset - direction * along).length() < 3.0:
				PhysicsImpactBus.impact(victim, 0, damage, "kinetic_domino", direction * 12.0, victim.global_position + Vector3.UP, Vector3.UP, false, true)
	for prop: Node3D in Fx.near(get_tree(), &"destructible_props", foot + direction * length * 0.7, length * 0.45):
		prop.call("shatter", direction * 14.0, foot)


func _throw_debris(at: Vector3, impulse: Vector3) -> void:
	for i: int in 3:
		if _debris.size() >= MAX_DEBRIS:
			var oldest: Variant = _debris.pop_front()
			if is_instance_valid(oldest):
				(oldest as Node).queue_free()
		var chunk: RigidBody3D = RigidBody3D.new()
		chunk.collision_layer = 32
		chunk.collision_mask = 1 | 2
		chunk.mass = 4.0
		var size: Vector3 = Vector3(0.5, 0.35, 0.6) * (1.0 + 0.3 * i)
		chunk.add_child(Fx.mesh(Fx.box(size), Fx.matte(Color(0.4, 0.32, 0.24))))
		chunk.add_child(Fx.box_collider(size))
		Fx.smooth(chunk)
		get_parent().add_child(chunk)
		chunk.global_position = at + Vector3(i * 0.7 - 0.7, i * 0.5, 0)
		chunk.linear_velocity = impulse.limit_length(24.0) + Vector3((i - 1) * 4.0, 6.0, 2.0 - i * 2.0)
		chunk.angular_velocity = Vector3(3.0 + i, 2.0, i * 3.0)
		_debris.append(chunk)

class_name WorldZone
extends Area3D

## Traversal and hazard volumes: steam updrafts, ley-streams, magma vents, water. Heroes read `zone_kind`.

const VENT_PERIOD_S: float = 8.0
const VENT_WARNING_S: float = 1.3
const ACTIVE_RANGE_M: float = 140.0

var _kind: String = ""
var _radius: float = 0.0
var _height: float = 0.0
var _size: Vector3 = Vector3.ZERO
var _color: Color = Color.WHITE
var _clock: float = 0.0
var _warned: bool = false


func setup_box(kind: String, size: Vector3) -> void:
	_kind = kind
	_size = size


func setup_column(kind: String, radius: float, height: float, color: Color) -> void:
	_kind = kind
	_radius = radius
	_height = height
	_color = color


func _ready() -> void:
	collision_layer = 64
	collision_mask = 4 | 8 | 32
	add_to_group("pickups")
	set_meta("zone_kind", _kind)
	if _radius <= 0.0:
		add_child(Fx.box_collider(_size))
		set_physics_process(false)
		return
	var shape: CylinderShape3D = CylinderShape3D.new()
	shape.radius = _radius
	shape.height = _height
	add_child(Fx.collider(shape, Vector3(0, _height * 0.5, 0)))
	_clock = fmod(absf(position.x), VENT_PERIOD_S)
	var rim: MeshInstance3D = Fx.mesh(Fx.ring(_radius, 0.4), Fx.glow(_color, 2.0))
	rim.position.y = 0.3
	add_child(rim)
	if _kind == "magma_vent":
		return
	var column: MeshInstance3D = Fx.mesh(Fx.tube(_radius, _height, _radius * 0.8), Fx.glow(_color, 0.6, 0.09))
	column.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	column.position.y = _height * 0.5
	add_child(column)


func _physics_process(delta: float) -> void:
	if _kind == "magma_vent":
		_run_vent(delta)
		return
	if _kind != "steam":
		set_physics_process(false)
		return
	var lift: float = GameConfig.num("world.hazards.thermal_updraft_lift_mps", 28.0)
	for body: Node3D in get_overlapping_bodies():
		if body is CharacterBody3D:
			var mover: CharacterBody3D = body as CharacterBody3D
			mover.velocity.y = move_toward(mover.velocity.y, lift, 90.0 * delta)
		elif body is RigidBody3D:
			(body as RigidBody3D).apply_central_force(Vector3.UP * lift * (body as RigidBody3D).mass)


func _run_vent(delta: float) -> void:
	_clock += delta
	if not _warned and _clock > VENT_PERIOD_S - VENT_WARNING_S:
		_warned = true
		if Fx.nearest(get_tree(), &"heroes", global_position, ACTIVE_RANGE_M) != null:
			Fx.pulse(self, global_position + Vector3.UP * 0.4, _radius, _color, VENT_WARNING_S)
	if _clock >= VENT_PERIOD_S:
		_clock = 0.0
		_warned = false
		erupt()


## Launches everything standing on the vent. Ground slams nearby set it off early.
func erupt() -> void:
	if Fx.nearest(get_tree(), &"heroes", global_position, ACTIVE_RANGE_M) == null:
		return
	Fx.beam(self, global_position, global_position + Vector3.UP * 24.0, _radius * 0.45, _color, 0.7)
	var push: Vector3 = Vector3.UP * GameConfig.num("world.hazards.magma_vent_launch_impulse", 36.0)
	for body: Node3D in get_overlapping_bodies():
		if body.has_method("apply_external_impulse"):
			body.call("apply_external_impulse", push)
		elif body.has_method("apply_knockback"):
			body.call("apply_knockback", push)

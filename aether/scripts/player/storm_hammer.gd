class_name StormHammer
extends RigidBody3D

## The thrown maul. Act 1 is a short boomerang; from Act 2 it runs foes through, carries them into the scenery and
## sticks there for a moment. Every peer flies its own copy, only the thrower's copy deals damage.

enum Leg { OUT, STUCK, BACK }

const BREADTH_M: float = 1.7
const RETURN_SPEED: float = 74.0
const STUCK_S: float = 0.9
const LIFE_S: float = 6.0
const HOP_M: float = 18.0

var _thrower: PetrelHero
var _pins: bool = false
var _hops: int = 0
var _leg: int = Leg.OUT
var _course: Vector3 = Vector3.FORWARD
var _speed: float = 46.0
var _left_m: float = 24.0
var _age: float = 0.0
var _stuck: float = 0.0
var _struck: Array[Node3D] = []
var _model: Node3D
## Set when R called it home: it runs foes through on the way and claps when caught.
var clap_on_catch: bool = false


func setup(thrower: PetrelHero, course: Vector3, pins: bool, hops: int) -> void:
	_thrower = thrower
	_course = course.normalized()
	_pins = pins
	_hops = hops
	_speed = _num("pin_speed", 78.0) if pins else _num("throw_speed", 46.0)
	_left_m = _num("pin_range_m", 75.0) if pins else _num("throw_range_m", 24.0)


static func _num(key: String, fallback: float) -> float:
	return GameConfig.num("hero_tempest." + key, fallback)


func _ready() -> void:
	add_to_group("hero_projectiles")
	collision_layer = 16
	collision_mask = 0
	gravity_scale = 0.0
	freeze_mode = RigidBody3D.FREEZE_MODE_KINEMATIC
	freeze = true
	add_child(Fx.sphere_collider(0.4))
	Fx.smooth(self)
	_model = Identity.model((_thrower.get_animator() as TempestAnimator).weapon_path(), Vector3(0.6, 0.4, 0.4), Color(0.3, 0.34, 0.4))
	_model.scale = Vector3.ONE * 1.25
	add_child(_model)
	add_child(Fx.trail(Color(0.45, 0.85, 1.0, 0.85), 0.4, 0.35))


func get_leg() -> int:
	return _leg


func call_back() -> void:
	_leg = Leg.BACK
	_struck.clear()


func _physics_process(delta: float) -> void:
	_age += delta
	if not is_instance_valid(_thrower):
		queue_free()
		return
	var hand: Vector3 = _thrower.global_position + Vector3.UP * 1.2
	if _age > LIFE_S:
		_caught()
		return
	match _leg:
		Leg.OUT:
			_model.rotate_object_local(Vector3.BACK, delta * 24.0)
			_advance(delta)
		Leg.STUCK:
			_stuck -= delta
			if _stuck <= 0.0:
				call_back()
		Leg.BACK:
			_model.rotate_object_local(Vector3.BACK, delta * 24.0)
			var to: Vector3 = hand - global_position
			if to.length() < RETURN_SPEED * delta + 0.8:
				_caught()
				return
			var before: Vector3 = global_position
			global_position += to.normalized() * RETURN_SPEED * delta
			if clap_on_catch:
				_cut_through(before, global_position)


func _cut_through(from: Vector3, to: Vector3) -> void:
	if not _thrower.is_local():
		return
	for group: StringName in [&"enemies", &"boss", &"mirror_prisms"]:
		for victim: Node3D in Fx.near(get_tree(), group, to, 6.0):
			var at: Vector3 = Fx.center(victim)
			if not _struck.has(victim) and Geometry3D.get_closest_point_to_segment(at, from, to).distance_to(at) < BREADTH_M + float(victim.get_meta("reach", 0.0)):
				_struck.append(victim)
				PhysicsImpactBus.impact(victim, _thrower.get_peer_id(), _num("pin_damage", 105.0) * _forge(), "hammer_recall", (to - from).normalized() * 26.0 + Vector3.UP * 6.0, at)


func _forge() -> float:
	return (_thrower.get_combat() as TempestCombat).forge()


func _advance(delta: float) -> void:
	# Pass 9 aim assist: gently curve thrown hammer toward nearest ahead target with limited turn rate.
	var turn_rate: float = GameConfig.num("combat_pass9.hammer_curve_turn_rad_s", 2.6)
	var curve_target: Node3D = null
	var best_dot: float = 0.86
	for grp: StringName in [&"enemies", &"boss"]:
		for cand: Node3D in Fx.near(get_tree(), grp, global_position, 28.0):
			if _struck.has(cand):
				continue
			var to_c: Vector3 = Fx.center(cand) - global_position
			if to_c.length_squared() < 1.5:
				continue
			var d: float = _course.dot(to_c.normalized())
			if d > best_dot:
				best_dot = d
				curve_target = cand
	if curve_target != null and global_position.distance_to(Fx.center(curve_target)) > 3.5:
		var desired: Vector3 = (Fx.center(curve_target) - global_position).normalized()
		# Preserve horizontal throw plane so point-blank curve never dips victims into the floor instead of walls.
		desired.y = lerpf(_course.y, desired.y, 0.35)
		desired = desired.normalized()
		var ang: float = _course.angle_to(desired)
		if ang > 0.001:
			_course = _course.slerp(desired, minf(1.0, (turn_rate * delta) / ang)).normalized()
	var from: Vector3 = global_position
	var to: Vector3 = from + _course * _speed * delta
	var hit: Dictionary = get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(from, to, 1 | 2 | 8))
	var wall: Node3D = hit.get("collider") as Node3D
	if wall != null:
		to = hit["position"]
	global_position = to
	_left_m -= from.distance_to(to)
	for victim: Node3D in Fx.near(get_tree(), &"enemies", to, _speed * delta + 4.0):
		var at: Vector3 = Fx.center(victim)
		if not _struck.has(victim) and Geometry3D.get_closest_point_to_segment(at, from, to).distance_to(at) < BREADTH_M + float(victim.get_meta("reach", 0.0)):
			_strike(victim, at)
			if _leg != Leg.OUT:
				return
	if wall != null and not wall.is_in_group("enemies"):
		_land(wall, to, hit["normal"])
	elif _left_m <= 0.0:
		call_back()


func _strike(victim: Node3D, at: Vector3) -> void:
	_struck.append(victim)
	VfxManager.spark(at, -_course, Color(0.5, 0.9, 1.0), 20)
	if _thrower.is_local():
		var damage: float = _num("pin_damage", 105.0) if _pins else _num("throw_damage", 70.0)
		damage *= _forge()
		var push: Vector3 = _course * (_num("pin_impulse", 46.0) if _pins else 20.0) + Vector3.UP * 2.0
		PhysicsImpactBus.impact(victim, _thrower.get_peer_id(), damage, "storm_hammer", push, at)
	if _hops > 0:
		_hop(at)
	elif not _pins:
		call_back()


## Ricochet Storm-Hammer: on to the closest foe it has not met yet.
func _hop(from: Vector3) -> void:
	var next: Node3D = null
	var best: float = HOP_M
	for other: Node3D in Fx.near(get_tree(), &"enemies", from, HOP_M):
		var d: float = Fx.center(other).distance_to(from)
		if not _struck.has(other) and d < best:
			best = d
			next = other
	if next == null:
		if not _pins:
			call_back()
		return
	_hops -= 1
	VfxManager.lightning(from, Fx.center(next))
	_course = (Fx.center(next) - from).normalized()
	_left_m = HOP_M + 6.0


func _land(wall: Node3D, at: Vector3, normal: Vector3) -> void:
	VfxManager.spark(at, normal, Color(0.5, 0.9, 1.0), 26)
	VfxManager.sound("wall_splat", at)
	if wall.has_method("apply_damage") and _thrower.is_local():
		PhysicsImpactBus.impact(wall, _thrower.get_peer_id(), (_num("pin_damage", 105.0) if _pins else _num("throw_damage", 70.0)) * _forge(), "storm_hammer", _course * 20.0, at)
	if not _pins:
		call_back()
		return
	_leg = Leg.STUCK
	_stuck = STUCK_S
	VfxManager.lightning(at + Vector3.UP * 40.0, at)
	if _thrower.is_local():
		var groups: Array[StringName] = [&"enemies"]
		Fx.blast(get_tree(), groups, at, 5.0, 40.0, 14.0, _thrower.get_peer_id(), "storm_hammer")


func _caught() -> void:
	(_thrower.get_combat() as TempestCombat).catch_hammer(self)
	queue_free()

class_name StormHammer
extends RigidBody3D

## The thrown maul. It hunts the foe it was given, ricochets to the next ones and comes home by itself. From Act 2 it
## carries its victims into the scenery and sticks there for a moment. Hauled home it runs through whoever is in between.
## Every peer flies its own copy, only the thrower's copy deals damage.

enum Leg { OUT, STUCK, BACK }

const BREADTH_M: float = 1.7
const LIFE_S: float = 8.0

var _thrower: PetrelHero
var _quarry: Node3D
var _pins: bool = false
var _hops: int = 0
var _leg: int = Leg.OUT
var _course: Vector3 = Vector3.FORWARD
var _speed: float = 68.0
var _pace: float = 0.0
var _left_m: float = 24.0
var _age: float = 0.0
var _stuck: float = 0.0
var _struck: Array[Node3D] = []
var _model: Node3D
var _hauled: bool = false
var _bloodied: bool = false


func setup(thrower: PetrelHero, course: Vector3, pins: bool, hops: int, quarry: Node3D = null) -> void:
	_thrower = thrower
	_quarry = quarry
	_course = course.normalized()
	_pins = pins
	_hops = hops
	_speed = _grit("throw_speed_mps", 68.0)
	_left_m = _grit("throw_range_m", 60.0)


static func _grit(key: String, fallback: float) -> float:
	return GritConfig.tempest_num("tempest_" + key, fallback)


## A thin charged wake that narrows and dies out behind the hammer.
static func wake() -> Trail3D:
	var ribbon: Trail3D = Fx.trail(Color(0.62, 0.78, 1.0, 0.5), 0.16, 0.2)
	var taper: Curve = Curve.new()
	taper.add_point(Vector2(0.0, 1.0))
	taper.add_point(Vector2(1.0, 0.0))
	ribbon.width_curve = taper
	var fade: Gradient = Gradient.new()
	fade.set_color(0, Color(0.8, 0.9, 1.0, 0.55))
	fade.set_color(1, Color(0.3, 0.45, 1.0, 0.0))
	ribbon.color_gradient = fade
	return ribbon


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
	(_thrower.get_animator() as TempestAnimator).dress_weapon(_model)
	add_child(wake())
	StormFx.crackle(self, 0.6, LIFE_S, 0.6)


func get_leg() -> int:
	return _leg


func is_hauled() -> bool:
	return _hauled


## True once it has struck someone on the way home.
func has_drawn_blood() -> bool:
	return _bloodied


func call_back(hauled: bool = false) -> void:
	_hauled = _hauled or hauled
	if _leg == Leg.BACK:
		return
	_leg = Leg.BACK
	_pace = _speed * 0.35
	_struck.clear()


func _physics_process(delta: float) -> void:
	_age += delta
	if not is_instance_valid(_thrower):
		queue_free()
		return
	if _age > LIFE_S:
		_caught()
		return
	match _leg:
		Leg.OUT:
			_model.rotate_object_local(Vector3.BACK, delta * 24.0)
			_advance(delta)
			if _leg == Leg.OUT and _age > _grit("throw_auto_return_s", 1.35):
				call_back()
		Leg.STUCK:
			_stuck -= delta
			if _stuck <= 0.0:
				call_back()
		Leg.BACK:
			_come_home(delta)


## It turns around, gathers pace and meets the hand. Hauled it gathers pace much faster.
func _come_home(delta: float) -> void:
	var top: float = _grit("recall_speed_mps", 105.0) if _hauled else _grit("return_speed_mps", 62.0)
	_pace = move_toward(_pace, top + _thrower.velocity.length() * 0.5, (_grit("recall_accel", 420.0) if _hauled else 150.0) * delta)
	_model.rotate_object_local(Vector3.BACK, delta * (34.0 if _hauled else 24.0))
	var to: Vector3 = _thrower.global_position + Vector3.UP * 1.2 - global_position
	if to.length() < _pace * delta + 0.8:
		_caught()
		return
	var before: Vector3 = global_position
	global_position += to.normalized() * _pace * delta
	_cut_through(before, global_position)


func _cut_through(from: Vector3, to: Vector3) -> void:
	if not _thrower.is_local():
		return
	for group: StringName in [&"enemies", &"boss", &"mirror_prisms"]:
		for victim: Node3D in Fx.near(get_tree(), group, to, 6.0):
			var at: Vector3 = Fx.center(victim)
			if _struck.has(victim) or Geometry3D.get_closest_point_to_segment(at, from, to).distance_to(at) > BREADTH_M + float(victim.get_meta("reach", 0.0)):
				continue
			_struck.append(victim)
			_bloodied = true
			var damage: float = _grit("throw_return_damage", 95.0) * _forge() * (_grit("recall_damage_mult", 1.6) if _hauled else 1.0)
			PhysicsImpactBus.impact(victim, _thrower.get_peer_id(), damage, "hammer_recall", (to - from).normalized() * (26.0 if _hauled else 13.0) + Vector3.UP * 6.0, at)
			if _hauled:
				_thrower.get_combat().afflict(victim, "stun", _grit("recall_stun_s", 0.8))


func _forge() -> float:
	return (_thrower.get_combat() as TempestCombat).forge()


func _steer(delta: float) -> void:
	if not is_instance_valid(_quarry) or not _quarry.is_inside_tree() or _quarry.is_queued_for_deletion() or _struck.has(_quarry):
		return
	var to: Vector3 = Fx.center(_quarry) - global_position
	# Point-blank it flies on as it is: a late correction would only drive the victim into the floor.
	if to.length() < 3.0:
		return
	var off: float = _course.angle_to(to)
	if off > 0.001:
		_course = _course.slerp(to.normalized(), minf(1.0, _grit("throw_turn_rad_s", 7.0) * delta / off)).normalized()


func _advance(delta: float) -> void:
	_steer(delta)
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
	StormFx.impact(get_parent(), at, 1.0)
	StormAudio.hammer_hit(at, true)
	if _thrower.is_local():
		var damage: float = _grit("throw_damage", 120.0) * _forge()
		var push: Vector3 = _course * _grit("throw_impulse", 34.0) * (1.35 if _pins else 1.0) + Vector3.UP * 2.0
		PhysicsImpactBus.impact(victim, _thrower.get_peer_id(), damage, "storm_hammer", push, at)
	if _hops > 0:
		_hop(at)
	elif not _pins:
		call_back()


## On to the closest foe it has not met yet.
func _hop(from: Vector3) -> void:
	var next: Node3D = null
	var best: float = _grit("throw_ricochet_m", 18.0)
	for other: Node3D in Fx.near(get_tree(), &"enemies", from, best):
		var d: float = Fx.center(other).distance_to(from)
		if not _struck.has(other) and d < best:
			best = d
			next = other
	if next == null:
		if not _pins:
			call_back()
		return
	_hops -= 1
	_quarry = next
	StormFx.bolt(get_parent(), from, Fx.center(next), 1.0)
	StormAudio.arc(from)
	_course = (Fx.center(next) - from).normalized()
	_left_m = best + 8.0


func _land(wall: Node3D, at: Vector3, normal: Vector3) -> void:
	StormFx.impact(get_parent(), at, 1.3)
	VfxManager.debris(at, normal, "stone", 8, 12)
	StormAudio.hammer_hit(at, true)
	if wall.has_method("apply_damage") and _thrower.is_local():
		PhysicsImpactBus.impact(wall, _thrower.get_peer_id(), _grit("throw_damage", 120.0) * _forge(), "storm_hammer", _course * 20.0, at)
	if not _pins:
		call_back()
		return
	_leg = Leg.STUCK
	_stuck = _grit("throw_pin_s", 0.45)
	StormFx.sky_strike(get_parent(), at, 0.8)
	StormAudio.thunder(at, 0.7)
	if _thrower.is_local():
		var groups: Array[StringName] = [&"enemies"]
		Fx.blast(get_tree(), groups, at, 5.0, 40.0, 14.0, _thrower.get_peer_id(), "storm_hammer")


func _caught() -> void:
	(_thrower.get_combat() as TempestCombat).catch_hammer(self)
	queue_free()

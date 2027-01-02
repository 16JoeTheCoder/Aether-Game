class_name PetrelMissile
extends HeroMissile

## A missile out of Petrel's shoulder hatch: tossed out cold, lit after a moment, then it hunts. It turns only so fast,
## so a foe that dodges, or a rock in between, beats it. It always ends in a bang. Every machine flies its own copy and
## only the shooter's counts.

const MUZZLE_SPEED: float = 15.0
const FALL: float = 16.0
const PROXIMITY_M: float = 1.5

var _way: Vector3 = Vector3.FORWARD
## Where it goes without a foe.
var _mark: Vector3 = Vector3.INF
var _real: bool = true
var _lit: bool = false
var _lost: bool = false
var _flame: MeshInstance3D
var _smoke: Trail3D
var _fx: PetrelFx

static var _shell: CapsuleMesh
static var _shell_mat: StandardMaterial3D


static func release() -> void:
	_shell = null
	_shell_mat = null


func aim(target: Node3D, mark: Vector3, toss: Vector3, damage: float, source: int, carried: float, real: bool, fx: PetrelFx) -> void:
	setup(target, toss, damage, source, carried)
	_mark = mark
	_real = real
	_fx = fx


func _ready() -> void:
	add_to_group("hero_projectiles")
	if _shell == null:
		_shell = CapsuleMesh.new()
		_shell.radius = 0.04
		_shell.height = 0.32
		_shell.radial_segments = 8
		_shell.rings = 2
		_shell_mat = Fx.matte(Color(0.16, 0.19, 0.24))
	var body: MeshInstance3D = Fx.mesh(_shell, _shell_mat)
	body.rotation.x = PI * 0.5
	add_child(body)
	var cone: CylinderMesh = CylinderMesh.new()
	cone.top_radius = 0.07
	cone.bottom_radius = 0.01
	cone.height = 1.0
	cone.radial_segments = 8
	cone.cap_top = false
	_flame = PetrelAnimator.glowing(cone, PetrelAnimator.light(PetrelFx.AMBER, 5.0, 1.0, {"fade_low": 1.0, "rod": true}))
	_flame.rotation.x = PI * 0.5
	_flame.scale = Vector3(0.7, 0.28, 0.7)
	_flame.position.z = -0.28
	_flame.rotation.x = PI * 0.5
	add_child(_flame)
	_smoke = Fx.trail(Color(1.0, 0.62, 0.3, 0.75), 0.11, 0.42)
	_smoke.emitting = false
	add_child(_smoke)


static func _num(key: String, fallback: float) -> float:
	return GritConfig.petrel_num("petrel_missile_" + key, fallback)


func _physics_process(delta: float) -> void:
	_age += delta
	var from: Vector3 = global_position
	var pop_s: float = _num("pop_s", 0.18)
	if _age < pop_s:
		_velocity += Vector3.DOWN * FALL * delta
	else:
		if not _lit:
			_ignite()
		_hunt(delta, _age - pop_s)
	var to: Vector3 = from + _velocity * delta
	var hit: Dictionary = {}
	if _age > 0.06:
		hit = get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(from, to, 1 | 2 | 8))
	global_position = to
	if _velocity.length_squared() > 1.0:
		var face: Vector3 = _velocity.normalized() if _lit else _way
		look_at(to - face, Vector3.UP if absf(face.y) < 0.98 else Vector3.RIGHT)
	var near: bool = _lit and _has_target() and to.distance_to(Fx.center(_target)) < PROXIMITY_M + float(_target.get_meta("reach", 0.0)) * 0.3
	if not hit.is_empty() or near or _age > _num("life_s", 3.4):
		_explode(hit.get("position", to), hit.get("collider") as Node)


func _has_target() -> bool:
	return is_instance_valid(_target) and _target.is_inside_tree() and not _target.is_queued_for_deletion()


func _ignite() -> void:
	_lit = true
	_flame.scale = Vector3(1.0, 0.8, 1.0)
	_flame.position.z = -0.6
	_smoke.emitting = true
	_way = _velocity.normalized()
	# It lights up already leaning towards its prey, whatever the toss was. A close one leaves no room for a curve.
	var goal: Vector3 = _goal() - global_position
	var lean: float = lerpf(0.9, 0.35, smoothstep(10.0, 42.0, goal.length()))
	goal = goal.normalized()
	_way = _way.slerp(goal, lean).normalized() if _way.dot(goal) > -0.99 else goal
	AudioMixer.play_at_tuned("missile", global_position, -9.0, randf_range(1.15, 1.4))


func _goal() -> Vector3:
	if _has_target():
		var at: Vector3 = Fx.center(_target)
		var drift: Variant = _target.get("velocity")
		if drift is Vector3:
			at += (drift as Vector3) * clampf(at.distance_to(global_position) / 90.0, 0.0, 0.5)
		return at
	return _mark


func _hunt(delta: float, lit_s: float) -> void:
	var speed: float = lerpf(26.0, _num("speed", 78.0), smoothstep(0.0, 0.45, lit_s)) + _carried
	if not _lost:
		var goal: Vector3 = _goal() - global_position
		var wanted: Vector3 = goal.normalized()
		# Flown past: it does not come round again.
		_lost = lit_s > 0.3 and goal.length() < 14.0 and _way.dot(wanted) < -0.1
		if not _has_target() and goal.length() < 6.0:
			_lost = true
		var angle: float = _way.angle_to(wanted)
		if angle > 0.001 and not _lost:
			_way = _way.slerp(wanted, minf(1.0, _num("turn_rad_s", 6.8) * smoothstep(0.0, 0.25, lit_s) * delta / angle)).normalized()
	_velocity = _way * speed


func _explode(at: Vector3, struck: Node) -> void:
	var splash: float = _num("splash_m", 3.6)
	var blast_scale: float = _num("blast_scale", 1.35)
	if is_instance_valid(_fx):
		_fx.burst(at, splash, blast_scale)
	VfxManager.spark(at, -_way, PetrelFx.AMBER, 15)
	AudioMixer.play_at_tuned("build_destroy", at, -6.0, randf_range(1.15, 1.4))
	AudioMixer.play_at_tuned("petrel_nova_boom", at, -16.0, randf_range(1.35, 1.6))
	if _real:
		_hurt(at, struck)
	queue_free()


func _hurt(at: Vector3, struck: Node) -> void:
	if struck == null and _has_target() and _target.is_in_group("boss"):
		struck = _target
	if struck != null and (struck.is_in_group("boss") or struck.is_in_group("boss_surface") or struck.is_in_group("mirror_prisms") or "boss" in struck):
		PhysicsImpactBus.impact(struck, _source, _damage, "micro_missile", Vector3.ZERO, at)
		return
	var groups: Array[StringName] = [&"enemies"]
	Fx.blast(get_tree(), groups, at - Vector3.UP, _num("splash_m", 3.6), _damage, 12.0, _source, "micro_missile")
	if struck != null and struck.is_in_group("destructible_props"):
		PhysicsImpactBus.impact(struck, _source, _damage, "micro_missile", _way * 6.0, at)

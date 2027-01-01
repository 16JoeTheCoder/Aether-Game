class_name HeroMissile
extends Node3D

## Homing micro-missile. Only the shooter's copy deals damage.

const SPEED: float = 58.0
const TURN: float = 7.0
const LIFE_S: float = 4.0
const SPLASH_M: float = 3.0

var _target: Node3D
var _velocity: Vector3 = Vector3.ZERO
var _damage: float = 0.0
var _source: int = 1
var _age: float = 0.0
## What the shooter's own speed adds, so that no suit outruns its missiles.
var _carried: float = 0.0


func setup(target: Node3D, launch: Vector3, damage: float, source: int, carried: float = 0.0) -> void:
	_target = target
	_velocity = launch
	_damage = damage
	_source = source
	_carried = carried


func _ready() -> void:
	add_to_group("hero_projectiles")
	add_child(Fx.mesh(Fx.ball(0.11), Fx.glow(Color(1.0, 0.7, 0.3), 5.0)))
	add_child(Fx.trail(Color(1.0, 0.6, 0.25, 0.8), 0.12, 0.35))


func _enter_tree() -> void:
	Fx.smooth(self)


func _physics_process(delta: float) -> void:
	_age += delta
	var from: Vector3 = global_position
	if is_instance_valid(_target) and _target.is_inside_tree():
		var aim: Vector3 = (Fx.center(_target) - from).normalized() * (SPEED + _carried)
		_velocity = _velocity.lerp(aim, minf(1.0, TURN * delta * (0.4 + _age * 2.0)))
	var to: Vector3 = from + _velocity * delta
	var hit: Dictionary = get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(from, to, 1 | 2 | 8))
	global_position = to
	var arrived: bool = is_instance_valid(_target) and to.distance_to(Fx.center(_target)) < 1.4
	if not hit.is_empty() or arrived:
		_explode(hit.get("position", to), hit.get("collider") as Node)
	elif _age > LIFE_S:
		queue_free()


func _explode(at: Vector3, struck: Node) -> void:
	Fx.pulse(get_parent(), at, SPLASH_M, Color(1.0, 0.55, 0.2), 0.3, true)
	if struck != null and (struck.is_in_group("boss") or struck.is_in_group("boss_surface") or struck.is_in_group("mirror_prisms")):
		PhysicsImpactBus.impact(struck, _source, _damage, "micro_missile", Vector3.ZERO, at)
	else:
		var groups: Array[StringName] = [&"enemies"]
		Fx.blast(get_tree(), groups, at - Vector3.UP, SPLASH_M, _damage, 9.0, _source, "micro_missile")
	queue_free()

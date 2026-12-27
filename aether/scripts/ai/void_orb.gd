class_name VoidOrb
extends Node3D

## Slow homing orb. A parry, a flare dome or a fast roll throws it back at the Archon, where it hurts a lot more.

const LIFE_S: float = 9.0
const TURN: float = 1.7

var _boss: BossBase
var _velocity: Vector3 = Vector3.ZERO
var _speed: float = 17.0
var _age: float = 0.0
var _returned_by: int = 0


func setup(boss: BossBase, launch: Vector3, id: int) -> void:
	_boss = boss
	_speed = GameConfig.num("boss_rift_archon.orb_speed", 17.0)
	_velocity = launch.normalized() * _speed
	name = "VoidOrb_%d" % id


func _ready() -> void:
	add_to_group("enemy_projectiles")
	add_child(Fx.mesh(Fx.ball(0.55), Fx.matte(Color(0.06, 0.02, 0.1), 0.7)))
	add_child(Fx.mesh(Fx.ball(0.8), Fx.glow(Color(0.75, 0.3, 1.0), 3.0, 0.35)))
	add_child(Fx.trail(Color(0.7, 0.3, 1.0, 0.7), 0.6, 0.45))
	Fx.smooth(self)


func is_returned() -> bool:
	return _returned_by != 0


func reflect(peer: int) -> void:
	if not is_returned():
		_rpc_reflect.rpc(peer)


@rpc("any_peer", "call_local", "reliable")
func _rpc_reflect(peer: int) -> void:
	_returned_by = peer
	_age = 0.0
	_velocity = -_velocity.normalized() * _speed * 3.0
	remove_from_group("enemy_projectiles")
	Fx.pulse(get_parent(), global_position, 1.6, Color(0.6, 0.9, 1.0), 0.25, true)


func _physics_process(delta: float) -> void:
	_age += delta
	var from: Vector3 = global_position
	var target: Node3D = _boss if is_returned() else Fx.nearest(get_tree(), &"heroes", from, 120.0)
	if _age > LIFE_S or not is_instance_valid(_boss) or (is_returned() and _boss.is_down()):
		_burst(null)
		return
	if target != null:
		var speed: float = _velocity.length()
		_velocity = _velocity.lerp((Fx.center(target) - from).normalized() * speed, minf(1.0, TURN * (4.0 if is_returned() else 1.0) * delta)).normalized() * speed
	global_position = from + _velocity * delta
	if is_returned():
		if _boss.touches(global_position, 1.5):
			_burst(_boss)
		return
	if target != null and Fx.center(target).distance_to(global_position) < 1.7:
		_burst(target)
		return
	var wall: Dictionary = get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(from, global_position, 1 | 2))
	if not wall.is_empty() and not (wall["collider"] as Node).is_in_group("boss_surface"):
		_burst(null)


func _burst(struck: Node3D) -> void:
	Fx.pulse(get_parent(), global_position, 2.6, Color(0.75, 0.3, 1.0), 0.3, true)
	if struck != null and NetProtocol.is_server_authority():
		var damage: float = GameConfig.num("boss_rift_archon.orb_damage", 42.0)
		if is_returned():
			PhysicsImpactBus.impact(struck, _returned_by, damage * 5.0, "returned_orb", Vector3.ZERO, global_position)
		else:
			PhysicsImpactBus.impact(struck, 0, damage, "void_orb", _velocity.normalized() * 9.0, global_position)
	queue_free()

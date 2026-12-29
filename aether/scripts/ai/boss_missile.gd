class_name BossMissile
extends Node3D

## Boss homing missile that can be dodged by boosting/hard turns, breaking line of sight,
## shot down by player fire (HitProxy on collision_layer 8), or reflected back at the boss.

const MAX_LIFE_S: float = 7.5
const LOS_CHECK_INTERVAL_S: float = 0.25
const LOS_BREAK_S: float = 0.65
const HIT_HERO_RADIUS_M: float = 1.8
const HIT_BOSS_RADIUS_M: float = 5.5
const WORLD_MASK: int = 1 | 2
const HIT_PROXY_LAYER: int = 8


class HitProxy:
	extends StaticBody3D

	var missile: BossMissile

	func apply_damage(payload: Dictionary) -> void:
		if is_instance_valid(missile):
			missile.apply_damage(payload)

	func get_hp() -> float:
		return 1.0


var _boss: BossBase
var _target: Node3D
var _vel: Vector3 = Vector3.ZERO
var _speed: float = 34.0
var _turn_rate: float = 2.1
var _damage: float = 48.0
var _age: float = 0.0
var _los_timer: float = 0.0
var _los_blocked_s: float = 0.0
var _reflected: bool = false
var _reflect_peer: int = 0
var _dead: bool = false


func setup(boss: BossBase, target: Node3D, launch_vel: Vector3, speed: float = 34.0, turn_rate: float = 2.1, damage: float = 48.0) -> void:
	_boss = boss
	_target = target
	_speed = speed
	_turn_rate = turn_rate
	_damage = damage
	_vel = launch_vel.normalized() * _speed if launch_vel.length_squared() > 0.01 else Vector3.FORWARD * _speed


func _ready() -> void:
	add_to_group("enemy_projectiles")
	add_to_group("damageable")
	var body: MeshInstance3D = MeshInstance3D.new()
	var sph: SphereMesh = SphereMesh.new()
	sph.radius = 0.36
	sph.height = 0.72
	sph.radial_segments = 8
	sph.rings = 4
	body.mesh = sph
	body.material_override = Fx.glow(Color(1.0, 0.38, 0.12), 5.0)
	body.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(body)
	var trail: Node3D = Fx.trail(Color(1.0, 0.55, 0.18), 0.32, 0.45)
	if trail != null:
		add_child(trail)
	var proxy: HitProxy = HitProxy.new()
	proxy.name = "HitProxy"
	proxy.missile = self
	proxy.collision_layer = HIT_PROXY_LAYER
	proxy.collision_mask = 0
	proxy.add_to_group("damageable")
	var col_shape: SphereShape3D = SphereShape3D.new()
	col_shape.radius = 0.75
	proxy.add_child(Fx.collider(col_shape))
	add_child(proxy)


func get_hp() -> float:
	return 0.0 if _dead else 1.0


func apply_damage(payload: Dictionary) -> void:
	if _dead:
		return
	var amount: float = float(payload.get("amount", 0.0))
	if amount <= 0.0:
		return
	_detonate(Color(1.0, 0.75, 0.3), false)


func reflect(peer_id: int) -> void:
	if _dead or _reflected:
		return
	_reflected = true
	_reflect_peer = peer_id
	_target = _boss
	_speed *= 2.2
	_turn_rate *= 2.5
	_age = 0.0
	_los_blocked_s = 0.0
	if is_in_group("enemy_projectiles"):
		remove_from_group("enemy_projectiles")
	if _vel.length_squared() > 0.01:
		_vel = -_vel.normalized() * _speed
	VfxManager.spark(global_position, Vector3.UP, Color(0.4, 0.95, 1.0), 14)
	Fx.pulse(get_parent(), global_position, 2.2, Color(0.4, 0.95, 1.0), 0.25)


func _physics_process(delta: float) -> void:
	if _dead:
		return
	_age += delta
	if _age >= MAX_LIFE_S:
		_detonate(Color(1.0, 0.45, 0.15), false)
		return

	# Periodically check line of sight to target; if broken >0.65 s, lose lock.
	if is_instance_valid(_target) and not _reflected:
		_los_timer += delta
		if _los_timer >= LOS_CHECK_INTERVAL_S:
			_los_timer = 0.0
			if _is_los_blocked(_target):
				_los_blocked_s += LOS_CHECK_INTERVAL_S
				if _los_blocked_s > LOS_BREAK_S:
					_target = null
			else:
				_los_blocked_s = 0.0

	# Steer with limited turn rate so boosting heroes can out-turn it.
	if is_instance_valid(_target):
		var aim_pos: Vector3 = Fx.center(_target)
		var to_target: Vector3 = aim_pos - global_position
		if to_target.length_squared() > 0.01:
			var desired_dir: Vector3 = to_target.normalized()
			var cur_dir: Vector3 = _vel.normalized() if _vel.length_squared() > 0.01 else desired_dir
			var angle: float = cur_dir.angle_to(desired_dir)
			var max_step: float = _turn_rate * delta
			var next_dir: Vector3 = desired_dir if angle <= max_step or angle <= 0.0001 else cur_dir.slerp(desired_dir, max_step / angle).normalized()
			_vel = next_dir * _speed

	var next_pos: Vector3 = global_position + _vel * delta
	# World collision sweep
	var space: PhysicsDirectSpaceState3D = get_world_3d().direct_space_state if get_world_3d() != null else null
	if space != null:
		var q: PhysicsRayQueryParameters3D = PhysicsRayQueryParameters3D.create(global_position, next_pos, WORLD_MASK)
		var hit: Dictionary = space.intersect_ray(q)
		if not hit.is_empty():
			global_position = hit["position"] as Vector3
			_detonate(Color(1.0, 0.42, 0.14), false)
			return

	global_position = next_pos
	if _vel.length_squared() > 0.01:
		look_at(global_position + _vel, Vector3.UP)

	# Hit check
	if _reflected and is_instance_valid(_boss):
		if global_position.distance_to(Fx.center(_boss)) <= HIT_BOSS_RADIUS_M:
			if NetProtocol.is_server_authority():
				PhysicsImpactBus.impact(_boss, _reflect_peer, _damage * 4.0, "boss_missile_reflect", _vel.normalized() * 14.0, global_position)
			_detonate(Color(0.4, 0.95, 1.0), true)
			return
	elif not _reflected:
		for node: Node in get_tree().get_nodes_in_group("heroes"):
			var hero: Node3D = node as Node3D
			if hero == null or not hero.is_inside_tree():
				continue
			if global_position.distance_to(Fx.center(hero)) <= HIT_HERO_RADIUS_M:
				if NetProtocol.is_server_authority():
					PhysicsImpactBus.impact(hero, 0, _damage, "boss_missile", _vel.normalized() * 16.0 + Vector3.UP * 8.0, global_position)
				_detonate(Color(1.0, 0.35, 0.1), true)
				return


func _is_los_blocked(target: Node3D) -> bool:
	var space: PhysicsDirectSpaceState3D = get_world_3d().direct_space_state if get_world_3d() != null else null
	if space == null:
		return false
	var q: PhysicsRayQueryParameters3D = PhysicsRayQueryParameters3D.create(global_position, Fx.center(target), WORLD_MASK)
	var hit: Dictionary = space.intersect_ray(q)
	return not hit.is_empty()


func _detonate(color: Color, big: bool) -> void:
	if _dead:
		return
	_dead = true
	VfxManager.spark(global_position, Vector3.UP, color, 20 if big else 12)
	Fx.pulse(get_parent(), global_position, 4.5 if big else 2.6, color, 0.35)
	VfxManager.sound("slam" if big else "repulsor", global_position)
	queue_free()

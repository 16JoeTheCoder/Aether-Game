class_name BuildModule
extends StaticBody3D

## One placed 2 m module. Visuals are cheap primitives plus the custom prop models; colliders are boxes only.

const TICK_S: float = 0.4
const NAMES: Array[String] = ["REINFORCED_WALL", "CATWALK_FLOOR", "RAMP_45", "KINETIC_JUMP_PAD", "ARC_AUTO_TURRET", "AETHER_CAPACITOR", "REPULSOR_BUMPER", "TARGETING_PYLON"]
const PROPS: String = "res://assets/models/custom/"

var module_id: int = 0
var module_type: int = 0
var bumper_launch_impulse: float = 0.0
var lock_speed_mult: float = 1.0
var _hp: float = 1.0
var _max_hp: float = 1.0
var _stats: Dictionary = {}
var _tick: float = 0.0
var _manual_ready_ms: int = 0
var _last_launch: Dictionary = {}
var _cooldowns: Dictionary = {}
var _zone: Area3D
var _spinner: Node3D


func setup(id: int, type: int) -> void:
	module_id = id
	module_type = type
	name = "Module_%d" % id
	_stats = GameConfig.section("building.modules." + NAMES[type])
	_max_hp = float(_stats.get("hp", 100.0))
	_hp = _max_hp


func _ready() -> void:
	collision_layer = 2
	collision_mask = 0
	set_meta("player_built", true)
	add_to_group("damageable")
	add_to_group("built_module")
	var obstacle: NavigationObstacle3D = NavigationObstacle3D.new()
	obstacle.radius = 1.2
	add_child(obstacle)
	match module_type:
		GameTypes.BuildModuleType.REINFORCED_WALL:
			_slab(Vector3(2.0, 2.0, 0.4), Vector3(0, 1, 0), Color(0.34, 0.4, 0.47))
			for y: float in [0.45, 1.55]:
				_trim(Vector3(1.9, 0.12, 0.46), Vector3(0, y, 0))
		GameTypes.BuildModuleType.CATWALK_FLOOR:
			_slab(Vector3(2.0, 0.25, 2.0), Vector3(0, 0.125, 0), Color(0.42, 0.45, 0.48))
			_trim(Vector3(2.0, 0.06, 0.1), Vector3(0, 0.24, 0.92))
			_trim(Vector3(2.0, 0.06, 0.1), Vector3(0, 0.24, -0.92))
		GameTypes.BuildModuleType.RAMP_45:
			_ramp()
		GameTypes.BuildModuleType.KINETIC_JUMP_PAD:
			_prop("kinetic_jump_pad_lod0.glb", Vector3(2.0, 0.22, 2.0))
			_zone = _sensor(Vector3(1.8, 0.8, 1.8), Vector3(0, 0.6, 0))
		GameTypes.BuildModuleType.ARC_AUTO_TURRET:
			_slab(Vector3(0.9, 1.0, 0.9), Vector3(0, 0.5, 0), Color(0.3, 0.34, 0.4))
			_spinner = Identity.model(PROPS + "arc_turret_lod0.glb", Vector3(0.9, 1.0, 0.9), Color(0.5, 0.5, 0.6))
			_spinner.position.y = 1.0
			add_child(_spinner)
			add_child(Fx.box_collider(Vector3(0.8, 1.0, 0.8), Vector3(0, 1.5, 0)))
		GameTypes.BuildModuleType.AETHER_CAPACITOR:
			_prop("aether_capacitor_lod0.glb", Vector3(0.85, 2.2, 0.85))
			var halo: MeshInstance3D = Fx.mesh(Fx.ring(1.2, 0.08), Fx.glow(Color(0.35, 0.95, 0.75), 2.5))
			halo.position.y = 0.1
			add_child(halo)
		GameTypes.BuildModuleType.REPULSOR_BUMPER:
			bumper_launch_impulse = float(_stats.get("bumper_launch_impulse", 42.0))
			_prop("repulsor_bumper_lod0.glb", Vector3(2.0, 2.0, 0.28))
			_zone = _sensor(Vector3(2.0, 2.0, 1.0), Vector3(0, 1, -0.65))
		GameTypes.BuildModuleType.TARGETING_PYLON:
			lock_speed_mult = float(_stats.get("lock_speed_mult", 2.0))
			add_to_group("targeting_pylon")
			_slab(Vector3(0.4, 3.2, 0.4), Vector3(0, 1.6, 0), Color(0.3, 0.34, 0.4))
			_spinner = Identity.model(PROPS + "targeting_pylon_top_lod0.glb", Vector3(0.7, 0.9, 0.6), Color(0.5, 0.6, 0.7))
			_spinner.position.y = 3.2
			add_child(_spinner)


func _slab(size: Vector3, at: Vector3, color: Color) -> void:
	var mi: MeshInstance3D = Fx.mesh(Fx.box(size), Fx.hull(color, Vector2(1.0, 1.0)))
	mi.position = at
	add_child(mi)
	add_child(Fx.box_collider(size, at))


func _trim(size: Vector3, at: Vector3) -> void:
	var mi: MeshInstance3D = Fx.mesh(Fx.box(size), Fx.glow(Color(1.0, 0.58, 0.22), 1.2))
	mi.position = at
	add_child(mi)


func _ramp() -> void:
	var size: Vector3 = Vector3(2.0, 0.2, 2.83)
	var tilt: Basis = Basis(Vector3.RIGHT, deg_to_rad(45.0))
	var at: Vector3 = Vector3(0, 0.93, 0.07)
	var mi: MeshInstance3D = Fx.mesh(Fx.box(size), Fx.hull(Color(0.42, 0.45, 0.48), Vector2(1.0, 1.0)))
	mi.transform = Transform3D(tilt, at)
	add_child(mi)
	var shape: CollisionShape3D = Fx.box_collider(size)
	shape.transform = Transform3D(tilt, at)
	add_child(shape)


func _prop(file: String, size: Vector3) -> void:
	add_child(Identity.model(PROPS + file, size, Color(0.4, 0.45, 0.5)))
	add_child(Fx.box_collider(size, Vector3(0, size.y * 0.5, 0)))


func _sensor(size: Vector3, at: Vector3) -> Area3D:
	var area: Area3D = Area3D.new()
	area.collision_layer = 0
	area.collision_mask = 4 | 8 | 32
	area.add_child(Fx.box_collider(size, at))
	add_child(area)
	area.body_entered.connect(_on_body_entered)
	return area


func get_hp() -> float:
	return _hp


func set_hp(value: float) -> void:
	_hp = clampf(value, 1.0, _max_hp)


func get_last_bumper_launch() -> Dictionary:
	return _last_launch


func has_bumper_launch_impulse() -> bool:
	return bumper_launch_impulse > 0.0


func repair(amount: float) -> void:
	_hp = minf(_max_hp, _hp + amount)


func apply_damage(payload: Dictionary) -> void:
	_hp -= float(payload.get("amount", 0.0))
	if _hp <= 0.0 and not is_queued_for_deletion():
		var builder: BuildManager = get_tree().get_first_node_in_group("build_manager") as BuildManager
		if builder != null:
			builder.remove_module(module_id)
		else:
			queue_free()


func _on_body_entered(body: Node3D) -> void:
	if module_type == GameTypes.BuildModuleType.KINETIC_JUMP_PAD:
		_push(body, Vector3.UP * float(_stats.get("launch_impulse", 30.0)))
	elif module_type == GameTypes.BuildModuleType.REPULSOR_BUMPER:
		launch_from_bumper(body)


## Throws a body out of the bumper's face (local -Z). Returns false while that body is on cooldown.
func launch_from_bumper(body: Node3D) -> bool:
	var now: int = Time.get_ticks_msec()
	if now < int(_cooldowns.get(body.get_instance_id(), 0)):
		return false
	_cooldowns[body.get_instance_id()] = now + int(float(_stats.get("cooldown_s", 1.2)) * 1000.0)
	var impulse: Vector3 = -global_basis.z.normalized() * bumper_launch_impulse
	_last_launch = {"body": body, "impulse": impulse, "time": now}
	_push(body, impulse)
	Fx.pulse(get_parent(), global_position + Vector3.UP, 3.0, Color(1.0, 0.6, 0.25), 0.35)
	return true


func _push(body: Node3D, impulse: Vector3) -> void:
	if body.has_method("apply_external_impulse"):
		body.call("apply_external_impulse", impulse)
	elif body.has_method("apply_knockback"):
		body.call("apply_knockback", impulse)
	elif body is RigidBody3D:
		(body as RigidBody3D).apply_central_impulse(impulse * (body as RigidBody3D).mass)


func _physics_process(delta: float) -> void:
	if _spinner != null and module_type == GameTypes.BuildModuleType.TARGETING_PYLON:
		_spinner.rotate_y(delta)
	_tick += delta
	if _tick < TICK_S:
		return
	_tick = 0.0
	match module_type:
		GameTypes.BuildModuleType.ARC_AUTO_TURRET:
			_auto_fire()
		GameTypes.BuildModuleType.AETHER_CAPACITOR:
			_repair_pulse()


func _auto_fire() -> void:
	var target: Node3D = Fx.nearest(get_tree(), &"enemies", global_position, float(_stats.get("range_m", 45.0)))
	if target == null:
		target = Fx.nearest(get_tree(), &"boss", global_position, float(_stats.get("range_m", 45.0)))
	if target != null and Time.get_ticks_msec() >= _manual_ready_ms:
		_shoot(target, "arc_turret")


func _shoot(target: Node3D, tag: String) -> void:
	var muzzle: Vector3 = global_position + Vector3.UP * 1.6
	var at: Vector3 = target.global_position + Vector3.UP
	var flat: Vector3 = Vector3(at.x, _spinner.global_position.y, at.z)
	if flat.distance_to(_spinner.global_position) > 0.2:
		_spinner.look_at(flat)
	Fx.beam(get_parent(), muzzle, at, 0.05, Color(0.5, 0.9, 1.0))
	if NetProtocol.is_server_authority():
		PhysicsImpactBus.impact(target, Identity.COMPANION_PEER_ID, float(_stats.get("dps", 38.0)) * TICK_S, tag, (at - muzzle).normalized() * 3.0, at)


## Overlord command: shoots whatever stands closest to the designated point.
func manual_fire(target_pos: Vector3) -> bool:
	if module_type != GameTypes.BuildModuleType.ARC_AUTO_TURRET or Time.get_ticks_msec() < _manual_ready_ms:
		return false
	if global_position.distance_to(target_pos) > float(_stats.get("range_m", 45.0)):
		return false
	_manual_ready_ms = Time.get_ticks_msec() + int(GameConfig.num("tactical_overlord.turret_manual_fire_cooldown_s", 0.35) * 1000.0)
	var target: Node3D = Fx.nearest(get_tree(), &"enemies", target_pos, 6.0)
	if target == null:
		target = Fx.nearest(get_tree(), &"boss", target_pos, 16.0)
	if target != null:
		_shoot(target, "arc_turret_manual")
	else:
		Fx.beam(get_parent(), global_position + Vector3.UP * 1.6, target_pos, 0.06, Color(0.5, 0.9, 1.0))
	return true


func _repair_pulse() -> void:
	var radius: float = float(_stats.get("radius_m", 16.0))
	var amount: float = float(_stats.get("repair_per_s", 25.0)) * TICK_S
	for hero: Node3D in Fx.near(get_tree(), &"heroes", global_position, radius):
		hero.call("heal", amount)
	for module: Node3D in Fx.near(get_tree(), &"built_module", global_position, radius):
		(module as BuildModule).repair(amount)

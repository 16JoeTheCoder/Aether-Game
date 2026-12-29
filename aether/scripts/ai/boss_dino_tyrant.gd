class_name BossDinoTyrant
extends BossBase

## Canyon Tyrant (Pass 9 optional boss, Trex.fbx base):
## Jaw-chomp lunge, tail-sweep shockwave for ground heroes, roaring magma missiles for airborne,
## bull-charge sprint, and timed swat against melee lunges.

const AMBER: Color = Color(0.95, 0.72, 0.15)
const PLATE_OFFSETS: Array[Vector3] = [
	Vector3(0.0, 2.2, 0.8),
	Vector3(-0.7, 1.9, 0.0),
	Vector3(0.7, 1.9, 0.0),
]

var _rim: ShaderMaterial


func _dress_model() -> Array[ShaderMaterial]:
	_rim = ShaderMaterial.new()
	_rim.shader = load("res://assets/shaders/biome_rim.gdshader") as Shader
	_rim.set_shader_parameter("rim_color", AMBER)
	_rim.set_shader_parameter("rim_strength", 0.82)
	for found: Node in _model.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = found as MeshInstance3D
		mi.material_overlay = _rim
	return [_rim]


func _set_heat(value: float) -> void:
	if _rim != null:
		_rim.set_shader_parameter("rim_strength", 0.45 + value * 0.45)
		_rim.set_shader_parameter("charge", value * 0.08)


func _build_extras() -> void:
	_cooldowns = {"bite": 4.5, "sweep": 6.0, "missiles": 7.0, "charge": 9.0, "swat": 4.0}
	for i: int in PLATE_OFFSETS.size():
		var plate: Node3D = Identity.model(SHARED + "glowing_armor_plate_lod0.glb", Vector3(0.55, 0.55, 0.16), AMBER)
		plate.name = "Plate_%d" % i
		plate.position = PLATE_OFFSETS[i]
		plate.scale = Vector3.ONE * 0.75
		_model.add_child(plate)
		var socket: Node3D = Node3D.new()
		socket.name = "Socket_Plate%d" % i
		socket.transform = plate.transform
		_model.add_child(socket)


func _choose_attack() -> void:
	if is_staggered():
		return
	var hero: Node3D = Fx.nearest(get_tree(), &"heroes", global_position, 140.0)
	if hero == null:
		return
	var dist: float = global_position.distance_to(hero.global_position)
	if has_nearby_melee_lunge() and _ready_for("swat", 4.2):
		_rpc_attack.rpc("swat", hero.global_position)
	elif is_target_airborne(hero) and _ready_for("missiles", 7.0 if _ascended else 9.0):
		_rpc_attack.rpc("missiles", predict_target_pos(hero, 35.0, 1.5))
	elif dist < 13.0 and _ready_for("bite", 5.0):
		_rpc_attack.rpc("bite", hero.global_position)
	elif dist < 18.0 and _ready_for("sweep", 6.8):
		_rpc_attack.rpc("sweep", global_position)
	elif _ready_for("charge", 9.5):
		_rpc_attack.rpc("charge", predict_target_pos(hero, 25.0, 1.4))


func _perform(kind: String, at: Vector3) -> void:
	match kind:
		"swat":
			_busy = 1.9
			_play("bite", 1.1, true)
			warn_ground(global_position, 11.5, 0.85)
			_later(0.85, kind, func() -> void:
				VfxManager.shake_at(global_position, 0.7, 75.0)
				_strike(global_position, 12.0, 95.0, 34.0, "tyrant_swat"))
		"bite":
			_busy = 2.0
			_play("bite", 1.0, true)
			var fwd: Vector3 = (at - global_position) * Vector3(1, 0, 1)
			var hit_at: Vector3 = global_position + (fwd.normalized() * minf(9.0, fwd.length()) if fwd.length_squared() > 0.1 else Vector3.FORWARD * 6.0)
			hit_at.y = _height_at(hit_at)
			warn_ground(hit_at, 8.5, 0.85)
			_later(0.85, kind, func() -> void:
				VfxManager.shake_at(hit_at, 0.75, 80.0)
				_strike(hit_at, 9.0, 125.0, 32.0, "tyrant_bite"))
		"sweep":
			_busy = 2.5
			_play("roar", 1.0, true)
			warn_ground(global_position, 17.0, 1.0)
			_later(1.0, kind, func() -> void:
				VfxManager.explosion(global_position, 8.0)
				VfxManager.shake_at(global_position, 0.9, 105.0)
				_strike(global_position, 17.0, 115.0, 34.0, "tyrant_tail_sweep"))
		"missiles":
			_busy = 2.1
			_play("roar", 0.9, true)
			VfxManager.sound("boss_roar", Fx.center(self))
			var target: Node3D = Fx.nearest(get_tree(), &"heroes", global_position, 145.0)
			_later(0.85, kind, func() -> void:
				if target != null:
					var origin: Vector3 = Fx.center(self) + Vector3.UP * 3.0
					fire_homing_missile(origin + Vector3.LEFT * 1.4, target, 35.0, 2.1, 52.0)
					fire_homing_missile(origin + Vector3.RIGHT * 1.4, target, 35.0, 2.1, 52.0))
		"charge":
			_busy = 2.7
			_play("charge", 1.2, true)
			var dest: Vector3 = Vector3(at.x, _height_at(at), at.z)
			warn_ground(dest, 10.0, 0.95)
			_later(0.95, kind, func() -> void:
				var dir: Vector3 = (dest - global_position) * Vector3(1, 0, 1)
				if dir.length_squared() > 0.1:
					var step: Vector3 = global_position + dir.normalized() * minf(28.0, dir.length())
					step.y = _height_at(step)
					global_position = step
					reset_physics_interpolation()
				VfxManager.explosion(global_position, 7.0)
				VfxManager.shake_at(global_position, 0.85, 95.0)
				_strike(global_position, 10.5, 130.0, 36.0, "tyrant_charge"))

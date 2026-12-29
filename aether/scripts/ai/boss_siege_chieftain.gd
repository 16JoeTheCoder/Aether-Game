class_name BossSiegeChieftain
extends BossBase

## Siege Chieftain (Pass 9 optional boss, orc_male base):
## Heavy boulder throw with 3D lead, war-slam shockwave for ground heroes,
## anti-air homing boulder-shards for flyers, timed swat against melee lunges, and bull-charge dash.

const EMBER: Color = Color(1.0, 0.45, 0.12)
const SEALS: Array[Array] = [
	["spine_03", Vector3(0.0, 0.04, 0.22), Vector3(0, 180, 0), 0.45],
	["upperarm_l", Vector3(0.04, 0.1, 0.0), Vector3(90, 0, 0), 0.38],
	["upperarm_r", Vector3(-0.04, 0.1, 0.0), Vector3(90, 0, 0), 0.38],
]

var _rim: ShaderMaterial


func _dress_model() -> Array[ShaderMaterial]:
	_rim = ShaderMaterial.new()
	_rim.shader = load("res://assets/shaders/biome_rim.gdshader") as Shader
	_rim.set_shader_parameter("rim_color", EMBER)
	_rim.set_shader_parameter("rim_strength", 0.75)
	for found: Node in _model.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = found as MeshInstance3D
		mi.material_overlay = _rim
	return [_rim]


func _set_heat(value: float) -> void:
	if _rim != null:
		_rim.set_shader_parameter("rim_strength", 0.45 + value * 0.4)
		_rim.set_shader_parameter("charge", value * 0.08)


func _build_extras() -> void:
	_cooldowns = {"throw": 5.0, "slam": 4.0, "missiles": 6.0, "swat": 3.5, "charge": 8.0}
	for i: int in SEALS.size():
		var seal: Node3D = _mount(SEALS[i], "glowing_armor_plate")
		seal.name = "Plate_%d" % i
		var socket: Node3D = Node3D.new()
		socket.name = "Socket_Plate%d" % i
		seal.get_parent().add_child(socket)
		socket.transform = seal.transform


func _choose_attack() -> void:
	if is_staggered():
		return
	var hero: Node3D = Fx.nearest(get_tree(), &"heroes", global_position, 130.0)
	if hero == null:
		return
	var dist: float = global_position.distance_to(hero.global_position)
	if has_nearby_melee_lunge() and _ready_for("swat", 4.5):
		_rpc_attack.rpc("swat", hero.global_position)
	elif is_target_airborne(hero) and _ready_for("missiles", 7.0 if _ascended else 9.0):
		_rpc_attack.rpc("missiles", predict_target_pos(hero, 34.0, 1.4))
	elif dist < 14.0 and _ready_for("slam", 6.5):
		_rpc_attack.rpc("slam", global_position)
	elif dist > 22.0 and dist < 55.0 and _ready_for("charge", 10.5):
		_rpc_attack.rpc("charge", predict_target_pos(hero, 22.0, 1.2))
	elif _ready_for("throw", 6.0):
		_rpc_attack.rpc("throw", predict_target_pos(hero, 28.0, 1.8))


func _perform(kind: String, at: Vector3) -> void:
	match kind:
		"swat":
			_busy = 1.9
			_play("smash", 1.2, true)
			warn_ground(global_position, 10.0, 0.85)
			_later(0.85, kind, func() -> void:
				VfxManager.shake_at(global_position, 0.65, 65.0)
				_strike(global_position, 10.5, 90.0, 32.0, "siege_swat"))
		"slam":
			_busy = 2.6
			_play("smash", 1.1, true)
			warn_ground(at, 14.0, 1.0)
			_later(1.0, kind, func() -> void:
				VfxManager.explosion(at, 8.0)
				VfxManager.shake_at(at, 0.9, 100.0)
				_strike(at, 14.0, 120.0, 30.0, "siege_slam"))
		"throw":
			_busy = 2.1
			_play("throw", 0.9, true)
			var land: Vector3 = Vector3(at.x, _height_at(at), at.z)
			warn_ground(land, 6.5, 0.95)
			_later(0.95, kind, func() -> void:
				VfxManager.explosion(land, 6.0)
				VfxManager.shake_at(land, 0.65, 75.0)
				_strike(land, 6.8, 105.0, 26.0, "siege_boulder"))
		"missiles":
			_busy = 2.0
			_play("throw", 0.8, true)
			var target: Node3D = Fx.nearest(get_tree(), &"heroes", global_position, 140.0)
			_later(0.85, kind, func() -> void:
				if target != null:
					var origin: Vector3 = Fx.center(self) + Vector3.UP * 2.5
					fire_homing_missile(origin + Vector3.LEFT * 1.4, target, 34.0, 2.0, 48.0)
					fire_homing_missile(origin + Vector3.RIGHT * 1.4, target, 34.0, 2.0, 48.0))
		"charge":
			_busy = 2.8
			_play("charge", 1.2, true)
			var dest: Vector3 = Vector3(at.x, _height_at(at), at.z)
			warn_ground(dest, 8.0, 0.9)
			_later(0.9, kind, func() -> void:
				var dir: Vector3 = (dest - global_position) * Vector3(1, 0, 1)
				if dir.length_squared() > 0.1:
					var step: Vector3 = global_position + dir.normalized() * minf(26.0, dir.length())
					step.y = _height_at(step)
					global_position = step
					reset_physics_interpolation()
				VfxManager.explosion(global_position, 6.5)
				VfxManager.shake_at(global_position, 0.8, 85.0)
				_strike(global_position, 8.5, 115.0, 34.0, "siege_charge"))

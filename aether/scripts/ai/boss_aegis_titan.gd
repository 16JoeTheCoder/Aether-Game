class_name BossAegisTitan
extends BossBase

## Aegis Titan (Pass 9 optional boss, orc_male reskinned to dark bronze/teal + mirror_shield_disc):
## Shield-brace reduces incoming damage to 45% (broken by stagger/kneel), shield-bash dash,
## concussive ground shockwave, anti-air seeker missiles, and timed melee swat.

const TEAL: Color = Color(0.25, 0.95, 0.85)
const SEALS: Array[Array] = [
	["spine_03", Vector3(0.0, 0.04, 0.22), Vector3(0, 180, 0), 0.44],
	["upperarm_l", Vector3(0.04, 0.1, 0.0), Vector3(90, 0, 0), 0.38],
	["upperarm_r", Vector3(-0.04, 0.1, 0.0), Vector3(90, 0, 0), 0.38],
	["spine_02", Vector3(0.0, 0.04, -0.22), Vector3.ZERO, 0.42],
]

var _rim: ShaderMaterial
var _brace_left: float = 0.0


func _dress_model() -> Array[ShaderMaterial]:
	_rim = ShaderMaterial.new()
	_rim.shader = load("res://assets/shaders/biome_rim.gdshader") as Shader
	_rim.set_shader_parameter("rim_color", TEAL)
	_rim.set_shader_parameter("rim_strength", 0.78)
	for found: Node in _model.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = found as MeshInstance3D
		mi.material_overlay = _rim
		for s: int in mi.mesh.get_surface_count():
			var source: StandardMaterial3D = mi.mesh.surface_get_material(s) as StandardMaterial3D
			if source != null:
				var skin: StandardMaterial3D = source.duplicate() as StandardMaterial3D
				skin.albedo_color = Color(0.45, 0.58, 0.62)
				skin.roughness = 0.72
				skin.metallic_specular = 0.24
				mi.set_surface_override_material(s, skin)
	return [_rim]


func _set_heat(value: float) -> void:
	if _rim != null:
		_rim.set_shader_parameter("rim_strength", 0.45 + value * 0.4)
		_rim.set_shader_parameter("charge", value * 0.08)


func _build_extras() -> void:
	_cooldowns = {"brace": 10.0, "dash": 7.0, "slam": 5.5, "missiles": 6.5, "swat": 4.0}
	for i: int in SEALS.size():
		var seal: Node3D = _mount(SEALS[i], "glowing_armor_plate")
		seal.name = "Plate_%d" % i
		var socket: Node3D = Node3D.new()
		socket.name = "Socket_Plate%d" % i
		seal.get_parent().add_child(socket)
		socket.transform = seal.transform
	# Strapped to the back of the forearm: in the shield poses that side faces the enemy.
	_mount(["lowerarm_l", Vector3(0.12, 0.11, 0.0), Vector3(90, 0, 0), 0.85], "res://assets/models/custom/mirror_shield_disc_lod0.glb")


func _damage_mult() -> float:
	if is_staggered():
		return 1.8
	return 0.45 if _brace_left > 0.0 else 1.0


func _tick_attacks(delta: float) -> void:
	if _brace_left > 0.0:
		if is_staggered():
			_brace_left = 0.0
		else:
			_brace_left = maxf(0.0, _brace_left - delta)


func _choose_attack() -> void:
	if is_staggered():
		return
	var hero: Node3D = Fx.nearest(get_tree(), &"heroes", global_position, 130.0)
	if hero == null:
		return
	var dist: float = global_position.distance_to(hero.global_position)
	if has_nearby_melee_lunge() and _ready_for("swat", 4.5):
		_rpc_attack.rpc("swat", hero.global_position)
	elif is_target_airborne(hero) and _ready_for("missiles", 7.5 if _ascended else 9.0):
		_rpc_attack.rpc("missiles", predict_target_pos(hero, 35.0, 1.5))
	elif _brace_left <= 0.0 and _ready_for("brace", 16.0):
		_rpc_attack.rpc("brace", global_position)
	elif dist < 15.0 and _ready_for("slam", 7.0):
		_rpc_attack.rpc("slam", global_position)
	elif dist > 18.0 and _ready_for("dash", 9.5):
		_rpc_attack.rpc("dash", _reachable(predict_target_pos(hero, 24.0, 1.3), 24.0))


func _perform_siege(at: Vector3) -> void:
	super(at)
	swing("slam", 0.4, 1.0)


func _perform(kind: String, at: Vector3) -> void:
	match kind:
		"brace":
			_busy = 4.2
			_brace_left = 4.0
			_play("brace", 0.8, true)
			Fx.pulse(get_parent(), Fx.center(self), 7.5, TEAL, 0.8)
		"swat":
			_busy = 1.9
			swing("swat", 0.28, 0.85)
			warn_ground(global_position, 10.5, 0.85)
			_later(0.85, kind, func() -> void:
				VfxManager.shake_at(global_position, 0.65, 70.0)
				_strike(global_position, 11.0, 88.0, 32.0, "aegis_swat"))
		"slam":
			_busy = 2.6
			swing("slam", 0.4, 1.0)
			warn_ground(at, 15.0, 1.0)
			_later(1.0, kind, func() -> void:
				VfxManager.explosion(at, 8.5)
				VfxManager.shake_at(at, 0.9, 105.0)
				_strike(at, 15.0, 125.0, 30.0, "aegis_slam"))
		"dash":
			var seconds: float = maxf(0.4, _flat_distance(at) / 30.0)
			_busy = 0.9 + seconds + 0.9
			_play("brace", 1.0, true)
			warn_ground(at, 9.0, 0.9 + seconds)
			_later(0.9, kind, func() -> void:
				_play("dash", 1.0, true)
				_travel(kind, at, seconds, 0.0, trample.bind(9.2, 110.0, 36.0, "aegis_dash"),
					{"radius": 9.2, "damage": 110.0, "push": 36.0, "tag": "aegis_dash"}))
			_later(0.9 + seconds - 0.22, kind, swing.bind("ram", 0.15, 0.22, 0.5))
		"missiles":
			_busy = 2.1
			swing("throw", 0.38, 0.85)
			var target: Node3D = Fx.nearest(get_tree(), &"heroes", global_position, 140.0)
			_later(0.85, kind, func() -> void:
				if target != null:
					var origin: Vector3 = Fx.center(self) + Vector3.UP * 2.8
					fire_homing_missile(origin + Vector3.LEFT * 1.5, target, 35.0, 2.2, 50.0)
					fire_homing_missile(origin + Vector3.RIGHT * 1.5, target, 35.0, 2.2, 50.0))

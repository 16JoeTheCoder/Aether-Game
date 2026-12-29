class_name BossImpCaptain
extends BossBase

## Imp Swarm Captain (Pass 9 optional elite boss, puglin base at 3x):
## Summons packs of 3 imps/beasts, pounce-slam shockwaves, rapid unarmed flurry,
## anti-air spike missiles, and timed melee swat.

const MAGENTA: Color = Color(0.95, 0.22, 0.55)
const SEALS: Array[Array] = [
	["spine_03", Vector3(0.0, 0.04, 0.18), Vector3(0, 180, 0), 0.36],
	["spine_02", Vector3(0.0, 0.04, -0.18), Vector3.ZERO, 0.36],
]
const HORNS: Array[Array] = [
	["Head", Vector3(0.08, 0.16, 0.02), Vector3(-15, 0, -25), 0.28],
	["Head", Vector3(-0.08, 0.16, 0.02), Vector3(-15, 0, 25), 0.28],
]

var _rim: ShaderMaterial


func _dress_model() -> Array[ShaderMaterial]:
	_rim = ShaderMaterial.new()
	_rim.shader = load("res://assets/shaders/biome_rim.gdshader") as Shader
	_rim.set_shader_parameter("rim_color", MAGENTA)
	_rim.set_shader_parameter("rim_strength", 0.8)
	for found: Node in _model.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = found as MeshInstance3D
		mi.material_overlay = _rim
	return [_rim]


func _set_heat(value: float) -> void:
	if _rim != null:
		_rim.set_shader_parameter("rim_strength", 0.45 + value * 0.4)
		_rim.set_shader_parameter("charge", value * 0.08)


func _build_extras() -> void:
	_cooldowns = {"summon": 9.0, "pounce": 5.0, "flurry": 4.0, "missiles": 6.0, "swat": 3.5}
	for i: int in SEALS.size():
		var seal: Node3D = _mount(SEALS[i], "glowing_armor_plate")
		seal.name = "Plate_%d" % i
		var socket: Node3D = Node3D.new()
		socket.name = "Socket_Plate%d" % i
		seal.get_parent().add_child(socket)
		socket.transform = seal.transform
	for horn: Array in HORNS:
		_mount(horn, "rift_crystal_cluster")


func _choose_attack() -> void:
	if is_staggered():
		return
	var hero: Node3D = Fx.nearest(get_tree(), &"heroes", global_position, 130.0)
	if hero == null:
		return
	var dist: float = global_position.distance_to(hero.global_position)
	if has_nearby_melee_lunge() and _ready_for("swat", 4.0):
		_rpc_attack.rpc("swat", hero.global_position)
	elif _ready_for("summon", 20.0 if _ascended else 24.0):
		_rpc_attack.rpc("summon", global_position)
	elif is_target_airborne(hero) and _ready_for("missiles", 6.5 if _ascended else 8.0):
		_rpc_attack.rpc("missiles", predict_target_pos(hero, 36.0, 1.3))
	elif dist < 11.0 and _ready_for("flurry", 4.5):
		_rpc_attack.rpc("flurry", hero.global_position)
	elif _ready_for("pounce", 7.0):
		_rpc_attack.rpc("pounce", _reachable(predict_target_pos(hero, 24.0, 1.4), 22.0, true))


func _perform_siege(at: Vector3) -> void:
	super(at)
	swing("flurry", 0.18, 1.0)


func _perform(kind: String, at: Vector3) -> void:
	match kind:
		"swat":
			_busy = 1.6
			swing("swat", 0.6, 0.85)
			warn_ground(global_position, 8.5, 0.85)
			_later(0.85, kind, func() -> void:
				VfxManager.shake_at(global_position, 0.55, 55.0)
				_strike(global_position, 8.8, 78.0, 28.0, "imp_swat"))
		"summon":
			_busy = 2.0
			swing("roar", 0.6, 0.9)
			warn_ground(global_position, 9.0, 0.9)
			VfxManager.sound("boss_roar", Fx.center(self))
			_later(0.9, kind, _spawn_pack)
		"flurry":
			_busy = 2.2
			warn_ground(at, 7.0, 0.85)
			# Jab, cross, jab: each fist is out on its own beat.
			swing("flurry", 0.18, 0.85, 2.0)
			_later(0.93, kind, swing.bind("cross", 0.22, 0.17, 2.0))
			_later(1.18, kind, swing.bind("flurry", 0.18, 0.17))
			for i: int in 3:
				_later(0.85 + i * 0.25, kind, func() -> void:
					VfxManager.spark(Fx.center(self), Vector3.UP, MAGENTA, 10)
					_strike(global_position, 9.0, 38.0, 16.0, "imp_flurry"))
		"pounce":
			var seconds: float = clampf(0.6 + _flat_distance(at) / 60.0, 0.7, 1.0)
			_busy = 0.95 + seconds + 0.8
			_play("windup", 1.0, true)
			warn_ground(at, 9.2, 0.95 + seconds)
			_later(0.95, kind, func() -> void:
				_play("leap", 1.2, true)
				_travel(kind, at, seconds, clampf(8.0 + _flat_distance(at) * 0.18, 8.0, 12.0), func() -> void:
					VfxManager.explosion(global_position, 5.5)
					VfxManager.shake_at(global_position, 0.7, 70.0)
					_strike(global_position, 9.2, 92.0, 28.0, "imp_pounce")))
			_later(0.95 + 0.3, kind, _play.bind("air", 1.0))
			_later(0.95 + seconds - 0.1, kind, swing.bind("land", 0.1, 0.1, 0.6))
		"missiles":
			_busy = 1.9
			swing("throw", 0.38, 0.85)
			var target: Node3D = Fx.nearest(get_tree(), &"heroes", global_position, 140.0)
			_later(0.85, kind, func() -> void:
				if target != null:
					var origin: Vector3 = Fx.center(self) + Vector3.UP * 1.8
					fire_homing_missile(origin + Vector3.LEFT * 1.0, target, 36.0, 2.3, 42.0)
					fire_homing_missile(origin + Vector3.RIGHT * 1.0, target, 36.0, 2.3, 42.0))


func _spawn_pack() -> void:
	VfxManager.dust(global_position, 7.0)
	var director: Node = get_tree().get_first_node_in_group("run_director")
	if director == null or not NetProtocol.is_server_authority():
		return
	if director.has_method("get_enemy_count") and int(director.call("get_enemy_count")) > 36:
		return
	for i: int in 3:
		var spot: Vector3 = global_position + Vector3(7.0, 0.5, 0.0).rotated(Vector3.UP, i * TAU / 3.0)
		if director.has_method("spawn_enemy"):
			director.call("spawn_enemy", spot, GameTypes.BiomeType.SUNLIT_WILDS, GameTypes.EnemyGimmickType.STANDARD)

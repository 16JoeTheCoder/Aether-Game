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

## The pack T-rex is 13 m to the head at scale 1; this brings it to the 2.3 units the capsule and plates expect.
const SHRINK: float = 0.18

var _rim: ShaderMaterial
var _spin_s: float = -1.0
var _spin_from: float = 0.0


func _dress_model() -> Array[ShaderMaterial]:
	for part: Node in _model.get_children():
		if part is Node3D:
			(part as Node3D).scale *= SHRINK
			(part as Node3D).position *= SHRINK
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
	BeastPoseBank.patch_boss_tyrant(_player)
	_cooldowns = {"bite": 4.5, "sweep": 6.0, "missiles": 7.0, "charge": 9.0, "swat": 4.0}
	for i: int in PLATE_OFFSETS.size():
		var plate: Node3D = Identity.model(SHARED + "glowing_armor_plate_lod0.glb", Vector3(0.55, 0.55, 0.16), AMBER)
		plate.name = "Plate_%d" % i
		plate.position = PLATE_OFFSETS[i]
		plate.scale = Vector3.ONE * 0.42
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
		_rpc_attack.rpc("charge", _reachable(predict_target_pos(hero, 25.0, 1.4), 28.0))


## There is no tail clip: the whole beast hops and whips round once, tail out.
func _tick_attacks(delta: float) -> void:
	hold_kneel(1.0)
	if _spin_s < 0.0:
		return
	_spin_s += delta
	var t: float = clampf((_spin_s - 0.55) / 0.65, 0.0, 1.0)
	_model.rotation.y = _spin_from + TAU * t * t * (3.0 - 2.0 * t)
	if t >= 1.0 or _action != "sweep":
		_spin_s = -1.0


func _perform_siege(at: Vector3) -> void:
	super(at)
	swing("bite", 0.45, 1.0)


func _perform(kind: String, at: Vector3) -> void:
	match kind:
		"swat":
			_busy = 1.9
			swing("bite", 0.45, 0.85)
			warn_ground(global_position, 11.5, 0.85)
			_later(0.85, kind, func() -> void:
				VfxManager.shake_at(global_position, 0.7, 75.0)
				_strike(global_position, 12.0, 95.0, 34.0, "tyrant_swat"))
		"bite":
			_busy = 2.0
			swing("bite", 0.45, 0.85)
			var fwd: Vector3 = (at - global_position) * Vector3(1, 0, 1)
			var hit_at: Vector3 = global_position + (fwd.normalized() * minf(9.0, fwd.length()) if fwd.length_squared() > 0.1 else Vector3.FORWARD * 6.0)
			hit_at.y = _height_at(hit_at)
			warn_ground(hit_at, 8.5, 0.85)
			_later(0.85, kind, func() -> void:
				VfxManager.shake_at(hit_at, 0.75, 80.0)
				_strike(hit_at, 9.0, 125.0, 32.0, "tyrant_bite"))
		"sweep":
			_busy = 2.5
			if _has_clip("tail_swipe"):
				swing("tail_swipe", 0.82, 1.0, 0.6)
			else:
				swing("roar", 0.95, 1.0)
			_spin_s = 0.0
			_spin_from = _model.rotation.y
			warn_ground(global_position, 17.0, 1.0)
			_later(1.0, kind, func() -> void:
				VfxManager.explosion(global_position, 8.0)
				VfxManager.shake_at(global_position, 0.9, 105.0)
				_strike(global_position, 17.0, 115.0, 34.0, "tyrant_tail_sweep"))
		"missiles":
			_busy = 2.1
			swing("roar", 0.4, 0.85)
			VfxManager.sound("boss_roar", Fx.center(self))
			var target: Node3D = Fx.nearest(get_tree(), &"heroes", global_position, 145.0)
			_later(0.85, kind, func() -> void:
				if target != null:
					var origin: Vector3 = Fx.center(self) + Vector3.UP * 3.0
					fire_homing_missile(origin + Vector3.LEFT * 1.4, target, 35.0, 2.1, 52.0)
					fire_homing_missile(origin + Vector3.RIGHT * 1.4, target, 35.0, 2.1, 52.0))
		"charge":
			var seconds: float = maxf(0.4, _flat_distance(at) / 34.0)
			_busy = 0.95 + seconds + 0.9
			_play("bite", 0.25, true)
			warn_ground(at, 10.5, 0.95 + seconds)
			_later(0.95, kind, func() -> void:
				_play("charge", 1.6, true)
				_travel(kind, at, seconds, 0.0, trample.bind(10.5, 130.0, 36.0, "tyrant_charge"),
					{"radius": 10.5, "damage": 130.0, "push": 36.0, "tag": "tyrant_charge"}))
			_later(0.95 + seconds - 0.22, kind, swing.bind("bite", 0.45, 0.22, 0.6))

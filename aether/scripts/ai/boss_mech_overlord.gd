class_name BossMechOverlord
extends BossBase

## Mech Overlord (Pass 9 optional boss, George.gltf base):
## Overrides KHR_materials_unlit to per-pixel PBR preserving albedo texture + biome_rim overlay.
## Moves: 3x shoulder homing missile salvo, sweeping SwordSlash, seismic Kick shockwave, anti-melee Punch swat.

const CYAN: Color = Color(0.25, 0.85, 1.0)
const PLATE_OFFSETS: Array[Vector3] = [
	Vector3(0.0, 4.2, 1.1),
	Vector3(-1.8, 4.4, 0.2),
	Vector3(1.8, 4.4, 0.2),
	Vector3(0.0, 3.8, -1.0),
]

## The pack mech is 5 units to the head at scale 1; titans are built for about 2.3.
const SHRINK: float = 0.46

var _rim: ShaderMaterial


func _dress_model() -> Array[ShaderMaterial]:
	for part: Node in _model.get_children():
		if part is Node3D:
			(part as Node3D).scale *= SHRINK
			(part as Node3D).position *= SHRINK
	_rim = ShaderMaterial.new()
	_rim.shader = load("res://assets/shaders/biome_rim.gdshader") as Shader
	_rim.set_shader_parameter("rim_color", CYAN)
	_rim.set_shader_parameter("rim_strength", 0.8)
	for found: Node in _model.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = found as MeshInstance3D
		mi.material_overlay = _rim
		if mi.mesh == null:
			continue
		for s: int in mi.mesh.get_surface_count():
			var source: BaseMaterial3D = mi.mesh.surface_get_material(s) as BaseMaterial3D
			var pbr: StandardMaterial3D = StandardMaterial3D.new()
			pbr.shading_mode = BaseMaterial3D.SHADING_MODE_PER_PIXEL
			pbr.roughness = 0.74
			pbr.metallic_specular = 0.22
			pbr.metallic = 0.15
			if source != null:
				pbr.albedo_texture = source.albedo_texture
				pbr.albedo_color = source.albedo_color
			mi.set_surface_override_material(s, pbr)
	return [_rim]


func _set_heat(value: float) -> void:
	if _rim != null:
		_rim.set_shader_parameter("rim_strength", 0.45 + value * 0.45)
		_rim.set_shader_parameter("charge", value * 0.08)


func _build_extras() -> void:
	_cooldowns = {"salvo": 6.5, "slash": 5.0, "kick": 7.0, "punch": 4.0}
	for i: int in PLATE_OFFSETS.size():
		var plate: Node3D = Identity.model(SHARED + "glowing_armor_plate_lod0.glb", Vector3(0.65, 0.65, 0.18), CYAN)
		plate.name = "Plate_%d" % i
		plate.position = PLATE_OFFSETS[i] * SHRINK
		plate.scale = Vector3.ONE * 0.42
		_model.add_child(plate)
		var socket: Node3D = Node3D.new()
		socket.name = "Socket_Plate%d" % i
		socket.transform = plate.transform
		_model.add_child(socket)


func _tick_attacks(_delta: float) -> void:
	hold_kneel(0.55)


func _perform_siege(at: Vector3) -> void:
	super(at)
	swing("slash", 0.28, 1.0)


func _choose_attack() -> void:
	if is_staggered():
		return
	var hero: Node3D = Fx.nearest(get_tree(), &"heroes", global_position, 150.0)
	if hero == null:
		return
	var dist: float = global_position.distance_to(hero.global_position)
	if has_nearby_melee_lunge() and _ready_for("punch", 4.0):
		_rpc_attack.rpc("punch", hero.global_position)
	elif is_target_airborne(hero) and _ready_for("salvo", 7.0 if _ascended else 9.0):
		_rpc_attack.rpc("salvo", predict_target_pos(hero, 36.0, 1.4))
	elif dist < 14.0 and _ready_for("slash", 5.5):
		_rpc_attack.rpc("slash", hero.global_position)
	elif dist < 18.0 and _ready_for("kick", 7.5):
		_rpc_attack.rpc("kick", global_position)
	elif _ready_for("salvo", 8.5):
		_rpc_attack.rpc("salvo", predict_target_pos(hero, 36.0, 1.6))


func _perform(kind: String, at: Vector3) -> void:
	match kind:
		"punch":
			_busy = 1.9
			swing("punch", 0.28, 0.85)
			warn_ground(global_position, 12.0, 0.85)
			_later(0.85, kind, func() -> void:
				VfxManager.shake_at(global_position, 0.75, 80.0)
				_strike(global_position, 12.5, 105.0, 36.0, "mech_punch"))
		"slash":
			_busy = 2.3
			swing("slash", 0.28, 0.9)
			var fwd: Vector3 = (at - global_position) * Vector3(1, 0, 1)
			var hit_at: Vector3 = global_position + (fwd.normalized() * minf(11.0, fwd.length()) if fwd.length_squared() > 0.1 else Vector3.FORWARD * 8.0)
			hit_at.y = _height_at(hit_at)
			warn_ground(hit_at, 12.0, 0.9)
			_later(0.9, kind, func() -> void:
				VfxManager.explosion(hit_at, 7.0)
				VfxManager.shake_at(hit_at, 0.85, 95.0)
				_strike(hit_at, 12.0, 130.0, 34.0, "mech_slash"))
		"kick":
			_busy = 2.7
			swing("kick", 0.32, 1.05)
			warn_ground(global_position, 18.0, 1.05)
			_later(1.05, kind, func() -> void:
				VfxManager.explosion(global_position, 9.0)
				VfxManager.shake_at(global_position, 0.95, 115.0)
				_strike(global_position, 18.0, 125.0, 36.0, "mech_kick"))
		"salvo":
			_busy = 2.4
			swing("shoot", 0.08, 0.85, 1.2)
			var target: Node3D = Fx.nearest(get_tree(), &"heroes", global_position, 155.0)
			for i: int in 3:
				var off_x: float = (float(i) - 1.0) * 2.2
				if i > 0:
					_later(0.85 + i * 0.22 - 0.08, kind, _play.bind("shoot", 1.0, true))
				_later(0.85 + i * 0.22, kind, func() -> void:
					if target != null:
						var origin: Vector3 = Fx.center(self) + Vector3(off_x, 3.6, 0.0)
						fire_homing_missile(origin, target, 36.0, 2.2, 50.0))

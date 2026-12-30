class_name GorePool
extends Node3D

## Pooled gibs, splatter decals and mist. Hard caps: 32 gibs, 64 decals, whatever happens.

const GIB_LIFE_S: float = 4.0
const MISTS: int = 10
const MAX_GORE_BURSTS_PER_FRAME: int = 4
const MAX_GIBS_PER_FRAME: int = 10
const BLOOD: Color = Color(0.36, 0.012, 0.01)
const ICHOR: Color = Color(0.3, 0.08, 0.62)
const MAGMA: Color = Color(1.0, 0.36, 0.06)

var _level: int = 2
var _max_gibs: int = 32
var _max_decals: int = 64
var _gibs: Array[RigidBody3D] = []
var _gib_left: Array[float] = []
var _next_gib: int = 0
var _decals: Array[Decal] = []
var _next_decal: int = 0
var _mists: Array[GPUParticles3D] = []
var _next_mist: int = 0
var _splats: Array[ImageTexture] = []
var _shapes: Array[Mesh] = []
var _materials: Dictionary = {}
var _frame_id: int = -1
var _frame_bursts: int = 0
var _frame_gibs: int = 0


func _ready() -> void:
	add_to_group("gore_pool")
	_level = int(GameConfig.num("physics_and_gore.default_gore_level", 2.0))
	_max_gibs = int(GameConfig.num("physics_and_gore.max_active_gibs", 32.0))
	_max_decals = int(GameConfig.num("physics_and_gore.max_splatter_decals", 64.0))
	for i: int in 4:
		_splats.append(_paint_splat(i + 1))
		_shapes.append(_chunk_mesh(i + 1))
	for color: Color in [BLOOD, ICHOR, MAGMA]:
		var mat: StandardMaterial3D = Fx.glow(color, 3.0) if color == MAGMA else Fx.matte(color, 0.25)
		mat.metallic_specular = 0.6
		_materials[color] = mat
	if not NetManager.is_dedicated():
		_prewarm_pools()
	GameEvents.explosive_gore_requested.connect(_on_gore)
	GameEvents.wall_splat_occurred.connect(func(_who: String, at: Vector3, normal: Vector3, speed: float) -> void: _splat(at, normal, clampf(speed * 0.09, 1.5, 4.0), BLOOD))


func _prewarm_pools() -> void:
	var pre_gibs: int = mini(_max_gibs, 16)
	for i: int in pre_gibs:
		var gib: RigidBody3D = RigidBody3D.new()
		gib.collision_layer = 32
		gib.collision_mask = 1 | 2
		gib.mass = 0.6
		gib.freeze = true
		gib.visible = false
		gib.add_child(Fx.mesh(_shapes[i % _shapes.size()], _materials[BLOOD]))
		gib.add_child(Fx.sphere_collider(0.13))
		Fx.smooth(gib)
		add_child(gib)
		_gibs.append(gib)
		_gib_left.append(0.0)
	for i: int in MISTS:
		var p: GPUParticles3D = Fx.burst(BLOOD, 26, 8.0, 0.7, 0.16)
		p.emitting = false
		add_child(p)
		_mists.append(p)


func set_gore_level(level: int) -> void:
	_level = clampi(level, 0, 2)


func apply_quality() -> void:
	var cfg_gibs: int = int(GameConfig.num("physics_and_gore.max_active_gibs", 32.0))
	_max_gibs = mini(cfg_gibs, Quality.limb_budget())


func get_gore_level() -> int:
	return _level


func get_active_gib_count() -> int:
	var live: int = 0
	for left: float in _gib_left:
		live += 1 if left > 0.0 else 0
	return live


func get_active_decal_count() -> int:
	return _decals.size()


## A lumpy blot with satellite drops, drawn once at start.
func _paint_splat(splat_seed: int) -> ImageTexture:
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = splat_seed
	var size: int = 128
	var image: Image = Image.create(size, size, false, Image.FORMAT_RGBA8)
	var drops: Array[Vector3] = [Vector3(64, 64, 25)]
	for i: int in 26:
		var angle: float = rng.randf() * TAU
		var far: float = rng.randf_range(16.0, 56.0)
		drops.append(Vector3(64 + cos(angle) * far, 64 + sin(angle) * far, rng.randf_range(2.0, 13.0) * (1.0 - far / 90.0)))
	for y: int in size:
		for x: int in size:
			var field: float = 0.0
			for d: Vector3 in drops:
				field += d.z * d.z / maxf(1.0, (x - d.x) * (x - d.x) + (y - d.y) * (y - d.y))
			image.set_pixel(x, y, Color(1, 1, 1, smoothstep(0.85, 1.25, field)))
	image.generate_mipmaps()
	return ImageTexture.create_from_image(image)


func _chunk_mesh(chunk_seed: int) -> Mesh:
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = chunk_seed * 31
	var source: SphereMesh = SphereMesh.new()
	source.radius = 0.15
	source.height = 0.3
	source.radial_segments = 7
	source.rings = 4
	var arrays: Array = source.get_mesh_arrays()
	var verts: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
	var lumps: Dictionary = {}
	for i: int in verts.size():
		var key: Vector3i = Vector3i(verts[i] * 1000.0)
		if not lumps.has(key):
			lumps[key] = rng.randf_range(0.6, 1.5)
		verts[i] *= float(lumps[key])
	arrays[Mesh.ARRAY_VERTEX] = verts
	var out: ArrayMesh = ArrayMesh.new()
	out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	return out


func _on_gore(payload: Dictionary) -> void:
	if _level <= 0:
		return
	var cur_frame: int = Engine.get_process_frames()
	if cur_frame != _frame_id:
		_frame_id = cur_frame
		_frame_bursts = 0
		_frame_gibs = 0
	if _frame_bursts >= MAX_GORE_BURSTS_PER_FRAME:
		return
	_frame_bursts += 1
	var color: Color = MAGMA if bool(payload.get("is_boss_magma", false)) else (ICHOR if bool(payload.get("is_arcane_ichor", false)) else BLOOD)
	var at: Vector3 = payload.get("position", Vector3.ZERO)
	var direction: Vector3 = payload.get("direction", Vector3.UP)
	var power: float = float(payload.get("intensity", 1.0))
	_mist(at, direction, power, color)
	_splat(at, Vector3.UP, 1.6 + power, color)
	if bool(payload.get("spawn_gibs", false)):
		var count: int = int(payload.get("gib_count", 6))
		var wanted: int = mini(count if _level == 2 else count / 2, MAX_GIBS_PER_FRAME - _frame_gibs)
		for i: int in wanted:
			_frame_gibs += 1
			_throw_gib(at, direction, power, color)
	AudioMixer.play_at("gore_splat", at)


func _splat(at: Vector3, normal: Vector3, size: float, color: Color) -> void:
	if _level <= 0:
		return
	var query: PhysicsRayQueryParameters3D = PhysicsRayQueryParameters3D.create(at + normal * 1.5, at - normal * 9.0, 1 | 2)
	var hit: Dictionary = get_world_3d().direct_space_state.intersect_ray(query) if get_world_3d() != null else {}
	var spot: Vector3 = hit.get("position", at)
	var up: Vector3 = hit.get("normal", normal)
	var decal: Decal
	if _decals.size() < _max_decals:
		decal = Decal.new()
		decal.cull_mask = 1
		add_child(decal)
		_decals.append(decal)
	else:
		decal = _decals[_next_decal]
		_next_decal = (_next_decal + 1) % _max_decals
	decal.texture_albedo = _splats[randi() % _splats.size()]
	decal.modulate = color
	decal.texture_emission = decal.texture_albedo if color == MAGMA else null
	decal.emission_energy = 2.0 if color == MAGMA else 0.0
	decal.size = Vector3(size, 1.6, size)
	decal.normal_fade = 0.4
	decal.distance_fade_enabled = true
	decal.distance_fade_begin = 60.0
	var side: Vector3 = up.cross(Vector3.RIGHT if absf(up.x) < 0.9 else Vector3.BACK).normalized()
	decal.global_transform = Transform3D(Basis(side, up, side.cross(up)).rotated(up, randf() * TAU), spot)


func _mist(at: Vector3, direction: Vector3, power: float, color: Color) -> void:
	var p: GPUParticles3D
	if _mists.size() < MISTS:
		p = Fx.burst(color, 26, 8.0, 0.7, 0.16)
		add_child(p)
		_mists.append(p)
	else:
		p = _mists[_next_mist]
		_next_mist = (_next_mist + 1) % MISTS
	var mat: StandardMaterial3D = (p.draw_pass_1 as QuadMesh).material as StandardMaterial3D
	mat.albedo_color = Color(color, 0.9)
	mat.emission = color
	mat.emission_energy_multiplier = 4.0 if color == MAGMA else 0.25
	var pm: ParticleProcessMaterial = p.process_material as ParticleProcessMaterial
	pm.direction = direction + Vector3.UP * 0.4
	pm.initial_velocity_max = 7.0 + power * 5.0
	p.global_position = at
	p.scale = Vector3.ONE * (0.8 + power * 0.5)
	p.restart()


func _throw_gib(at: Vector3, direction: Vector3, power: float, color: Color) -> void:
	var gib: RigidBody3D
	if _gibs.size() < _max_gibs:
		gib = RigidBody3D.new()
		gib.collision_layer = 32
		gib.collision_mask = 1 | 2
		gib.mass = 0.6
		gib.add_child(Fx.mesh(_shapes[0], null))
		gib.add_child(Fx.sphere_collider(0.13))
		Fx.smooth(gib)
		add_child(gib)
		_gibs.append(gib)
		_gib_left.append(0.0)
		_next_gib = _gibs.size() - 1
	else:
		_next_gib = (_next_gib + 1) % _max_gibs
		gib = _gibs[_next_gib]
	_gib_left[_next_gib] = GIB_LIFE_S
	var body: MeshInstance3D = gib.get_child(0) as MeshInstance3D
	body.mesh = _shapes[randi() % _shapes.size()]
	body.material_override = _materials[color]
	body.scale = Vector3.ONE * randf_range(0.7, 1.6) * (0.7 + power * 0.4)
	gib.freeze = false
	gib.visible = true
	gib.global_position = at + Vector3(randf_range(-0.4, 0.4), randf_range(0, 0.6), randf_range(-0.4, 0.4))
	gib.linear_velocity = (direction + Vector3(randf_range(-0.8, 0.8), randf_range(0.3, 1.2), randf_range(-0.8, 0.8))) * randf_range(5.0, 12.0)
	gib.angular_velocity = Vector3(randf_range(-12, 12), randf_range(-12, 12), randf_range(-12, 12))


func _physics_process(delta: float) -> void:
	for i: int in _gibs.size():
		if _gib_left[i] <= 0.0:
			continue
		_gib_left[i] -= delta
		if _gib_left[i] <= 0.0:
			_gibs[i].freeze = true
			_gibs[i].visible = false

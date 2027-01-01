class_name MotionFx
extends Node3D

## The feel of speed and weight: sonic boom, water spray, cracked ground and the singing web line.
## Picture and sound only, read from what this peer already sees; nothing is sent and the server has none of it.
## Everything is built once, in pools, so a fight allocates nothing here.

const SLOTS: int = 5
const VAPOUR_SHADER: String = "res://assets/shaders/vapour.gdshader"
const CONE_S: float = 0.7
const RING_S: float = 0.8

static var _instance: MotionFx

var _cones: Array[MeshInstance3D] = []
var _rings: Array[MeshInstance3D] = []
var _boom_left: PackedFloat32Array = PackedFloat32Array()
var _boom_hero: Array[Node3D] = []
var _booms: int = 0
var _sides: Array[Array] = []
var _wakes: Array[GPUParticles3D] = []
var _hums: Array[AudioStreamPlayer3D] = []
var _decals: Array[Decal] = []
var _decal_age: PackedFloat32Array = PackedFloat32Array()
var _next_decal: int = 0
## Per hero instance id: {armed: bool, fall: float}.
var _seen: Dictionary = {}
var _warm: int = 0


func _enter_tree() -> void:
	_instance = self


func _exit_tree() -> void:
	if _instance == self:
		_instance = null


func _ready() -> void:
	name = "MotionFx"
	add_to_group("motion_fx")
	if NetManager.is_dedicated():
		set_process(false)
		set_physics_process(false)
		return
	add_child(PlateDebris.new())
	_build_boom()
	_build_water()
	_build_cracks()
	for i: int in SLOTS:
		var hum: AudioStreamPlayer3D = AudioStreamPlayer3D.new()
		hum.unit_size = 10.0
		hum.max_distance = 80.0
		add_child(hum)
		_hums.append(hum)


## Broken ground where something heavy came down. `radius` in metres.
static func crack(at: Vector3, normal: Vector3, radius: float) -> void:
	if is_instance_valid(_instance) and not _instance._decals.is_empty():
		_instance._crack(at, normal, radius)


static func boom_count() -> int:
	return _instance._booms if is_instance_valid(_instance) else 0


static func crack_count() -> int:
	var n: int = 0
	if is_instance_valid(_instance):
		for decal: Decal in _instance._decals:
			n += int(decal.visible)
	return n


static func crack_pool_size() -> int:
	return _instance._decals.size() if is_instance_valid(_instance) else 0


# --- Building ------------------------------------------------------------------------------------

func _build_boom() -> void:
	var mat: ShaderMaterial = ShaderMaterial.new()
	mat.shader = load(VAPOUR_SHADER) as Shader
	var cone: CylinderMesh = CylinderMesh.new()
	cone.top_radius = 0.2
	cone.bottom_radius = 1.0
	cone.height = 1.6
	cone.cap_top = false
	cone.cap_bottom = false
	var ring: TorusMesh = Fx.ring(1.0, 0.18)
	_boom_left.resize(SLOTS)
	for i: int in SLOTS:
		for shape: Mesh in [cone, ring]:
			var mi: MeshInstance3D = Fx.mesh(shape, mat)
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			mi.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
			mi.visible = false
			add_child(mi)
			(_cones if shape == cone else _rings).append(mi)
		_boom_hero.append(null)


func _build_water() -> void:
	var soft: GradientTexture2D = GradientTexture2D.new()
	soft.gradient = Gradient.new()
	soft.gradient.set_color(0, Color.WHITE)
	soft.gradient.set_color(1, Color(1, 1, 1, 0))
	soft.fill = GradientTexture2D.FILL_RADIAL
	soft.fill_from = Vector2(0.5, 0.5)
	soft.fill_to = Vector2(0.5, 0.0)
	var drop_mesh: QuadMesh = QuadMesh.new()
	drop_mesh.material = _foam(soft, true)
	var flat: PlaneMesh = PlaneMesh.new()
	flat.size = Vector2.ONE
	flat.material = _foam(soft, false)
	var share: float = [0.4, 0.7, 1.0][Quality.get_level()]
	var spray: ParticleProcessMaterial = _motion(Vector3(1.0, 1.1, 0.0), 6.0, 11.0, -14.0, 0.2, 0.7, 24.0)
	var wake: ParticleProcessMaterial = _motion(Vector3(0, 0, 0), 0.0, 0.0, 0.0, 1.2, 2.4, 0.0)
	var grow: CurveTexture = CurveTexture.new()
	grow.curve = Curve.new()
	grow.curve.add_point(Vector2(0, 0.4))
	grow.curve.add_point(Vector2(1, 1.0))
	wake.scale_curve = grow
	for i: int in SLOTS:
		var pair: Array[GPUParticles3D] = []
		for side: int in 2:
			pair.append(_emitter(spray, drop_mesh, int(140 * share), 0.8))
		_sides.append(pair)
		_wakes.append(_emitter(wake, flat, int(90 * share), 2.6))


func _foam(soft: Texture2D, faces_camera: bool) -> StandardMaterial3D:
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_PER_PIXEL
	mat.albedo_texture = soft
	mat.albedo_color = Color(0.9, 0.96, 1.0, 0.8 if faces_camera else 0.55)
	mat.vertex_color_use_as_albedo = true
	if faces_camera:
		mat.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
		mat.billboard_keep_scale = true
	return mat


func _motion(way: Vector3, slow: float, fast: float, gravity: float, small: float, big: float, spread: float) -> ParticleProcessMaterial:
	var m: ParticleProcessMaterial = ParticleProcessMaterial.new()
	m.direction = way
	m.spread = spread
	m.initial_velocity_min = slow
	m.initial_velocity_max = fast
	m.gravity = Vector3(0, gravity, 0)
	m.scale_min = small
	m.scale_max = big
	var fade: Gradient = Gradient.new()
	fade.set_color(0, Color.WHITE)
	fade.set_color(1, Color(1, 1, 1, 0))
	var ramp: GradientTexture1D = GradientTexture1D.new()
	ramp.gradient = fade
	m.color_ramp = ramp
	return m


func _emitter(motion: ParticleProcessMaterial, mesh: Mesh, amount: int, life: float) -> GPUParticles3D:
	var p: GPUParticles3D = GPUParticles3D.new()
	p.process_material = motion
	p.draw_pass_1 = mesh
	p.amount = maxi(8, amount)
	p.lifetime = life
	p.local_coords = false
	p.emitting = false
	p.fixed_fps = 0
	p.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	p.visibility_aabb = AABB(Vector3(-60, -10, -60), Vector3(120, 30, 120))
	add_child(p)
	return p


## A star of broken lines, drawn once.
func _crack_texture() -> ImageTexture:
	const SIZE: int = 256
	var image: Image = Image.create(SIZE, SIZE, true, Image.FORMAT_RGBA8)
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = 7
	var half: Vector2 = Vector2.ONE * SIZE * 0.5
	for arm: int in 11:
		var at: Vector2 = half
		var heading: float = TAU * arm / 11.0 + rng.randf_range(-0.2, 0.2)
		var length: float = rng.randf_range(0.55, 0.97) * SIZE * 0.5
		var gone: float = 0.0
		while gone < length:
			heading += rng.randf_range(-0.16, 0.16)
			at += Vector2.from_angle(heading)
			gone += 1.0
			var wide: int = int(lerpf(4.0, 1.0, gone / length))
			image.fill_rect(Rect2i(Vector2i(at) - Vector2i.ONE * (wide / 2), Vector2i.ONE * maxi(1, wide)), Color(0.03, 0.02, 0.02, 0.95))
			if rng.randf() < 0.025:
				var twig: Vector2 = at
				var side: float = heading + (1.0 if rng.randf() < 0.5 else -1.0)
				for step: int in rng.randi_range(12, 34):
					side += rng.randf_range(-0.2, 0.2)
					twig += Vector2.from_angle(side)
					image.fill_rect(Rect2i(Vector2i(twig), Vector2i(2, 2)), Color(0.04, 0.03, 0.02, 0.8))
	for y: int in SIZE:
		for x: int in SIZE:
			var bruise: float = clampf(1.0 - Vector2(x, y).distance_to(half) / (SIZE * 0.3), 0.0, 1.0) * 0.55
			var had: Color = image.get_pixel(x, y)
			if had.a < bruise:
				image.set_pixel(x, y, Color(0.08, 0.06, 0.04, bruise))
	image.generate_mipmaps()
	return ImageTexture.create_from_image(image)


func _build_cracks() -> void:
	var texture: ImageTexture = _crack_texture()
	var count: int = int(GameConfig.list("feel.landing.decals")[Quality.get_level()])
	_decal_age.resize(count)
	for i: int in count:
		var decal: Decal = Decal.new()
		decal.texture_albedo = texture
		decal.cull_mask = 1
		decal.upper_fade = 0.2
		decal.lower_fade = 0.2
		decal.visible = false
		add_child(decal)
		_decals.append(decal)


func _crack(at: Vector3, normal: Vector3, radius: float) -> void:
	var i: int = _next_decal
	_next_decal = (_next_decal + 1) % _decals.size()
	var up: Vector3 = normal.normalized() if normal.length_squared() > 0.01 else Vector3.UP
	var turn: float = fposmod(at.x * 1.7 + at.z * 2.3, TAU)
	var across: Vector3 = up.cross(Vector3.FORWARD if absf(up.z) < 0.9 else Vector3.RIGHT).normalized().rotated(up, turn)
	var decal: Decal = _decals[i]
	decal.global_transform = Transform3D(Basis(across, up, across.cross(up)), at)
	decal.size = Vector3(radius * 2.0, maxf(1.5, radius * 0.6), radius * 2.0)
	decal.modulate = Color.WHITE
	decal.visible = true
	_decal_age[i] = 0.0
	VfxManager.dust(at + up * 0.3, radius * 0.8)


# --- Frame ---------------------------------------------------------------------------------------

func _process(delta: float) -> void:
	_prewarm()
	_fade_cracks(delta)
	_run_booms(delta)
	var world: WorldGenerator = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
	var slot: int = 0
	for node: Node in get_tree().get_nodes_in_group("heroes"):
		if slot >= SLOTS:
			break
		var hero: PetrelHero = node as PetrelHero
		if hero == null:
			continue
		if not _seen.has(hero.get_instance_id()):
			_seen[hero.get_instance_id()] = {"armed": true, "fall": 0.0}
		var memory: Dictionary = _seen[hero.get_instance_id()]
		var shown: bool = hero.visible and not hero.is_eliminated()
		_sonic(hero, memory, slot, shown)
		_landing(hero, memory, shown)
		_spray(hero, world, slot, shown)
		_hum(hero, slot, shown)
		slot += 1
	for i: int in range(slot, SLOTS):
		_quiet(i)


func _sonic(hero: PetrelHero, memory: Dictionary, slot: int, shown: bool) -> void:
	var speed: float = hero.velocity.length()
	var top: float = maxf(GameConfig.num("feel.sonic.min_mps", 36.0), hero.get_kit().boost_speed * GameConfig.num("feel.sonic.of_boost", 0.95))
	if speed < top * GameConfig.num("feel.sonic.rearm", 0.7):
		memory["armed"] = true
	if not shown or not memory["armed"] or speed < top or not hero.is_flying() or hero.is_acrobat():
		return
	memory["armed"] = false
	_booms += 1
	_boom_hero[slot] = hero
	_boom_left[slot] = maxf(CONE_S, RING_S)
	var way: Vector3 = hero.velocity / speed
	var basis: Basis = Basis(Quaternion(Vector3.UP, way))
	_rings[slot].global_transform = Transform3D(basis, hero.global_position + Vector3.UP * 1.1)
	_cones[slot].global_basis = basis
	var camera: Camera3D = get_viewport().get_camera_3d()
	var away: float = camera.global_position.distance_to(hero.global_position) if camera != null else 0.0
	if hero.is_local() and camera != null:
		var rig: HeroCamera = camera.get_parent().get_parent() as HeroCamera
		if rig != null:
			rig.kick(-way, GameConfig.num("feel.sonic.kick", 0.9))
	else:
		VfxManager.shake_at(hero.global_position, 0.4, 90.0)
	var lag: float = 0.0 if hero.is_local() else away / GameConfig.num("feel.sonic.sound_mps", 340.0)
	AudioMixer.play_at_tuned("sonic_crack", hero.global_position, 4.0, 1.0, lag, 60.0)
	AudioMixer.play_at_tuned("thunder", hero.global_position, -4.0, 1.15, lag + 0.12, 60.0)


func _run_booms(delta: float) -> void:
	for i: int in SLOTS:
		if _boom_left[i] <= 0.0:
			continue
		_boom_left[i] -= delta
		var age: float = maxf(CONE_S, RING_S) - _boom_left[i]
		var cone: MeshInstance3D = _cones[i]
		var ring: MeshInstance3D = _rings[i]
		# The cone rides with the flyer; the ring stays where the barrier broke.
		cone.visible = age < CONE_S and is_instance_valid(_boom_hero[i]) and Quality.get_level() > 0
		if cone.visible:
			var grown: float = 0.9 + 1.8 * sqrt(age / CONE_S)
			cone.global_position = _boom_hero[i].global_position + Vector3.UP * 1.1 - cone.global_basis.y.normalized() * 0.4
			cone.scale = Vector3(grown, 1.0 + 0.5 * age, grown)
			cone.set_instance_shader_parameter("fade", sin(PI * clampf(age / CONE_S, 0.02, 1.0)))
		ring.visible = age < RING_S
		if ring.visible:
			var k: float = age / RING_S
			ring.scale = Vector3.ONE * lerpf(1.5, 12.0, 1.0 - pow(1.0 - k, 3.0))
			ring.set_instance_shader_parameter("fade", 1.0 - k)


func _landing(hero: PetrelHero, memory: Dictionary, shown: bool) -> void:
	var falling: float = -hero.velocity.y
	var least: float = GameConfig.num("feel.landing.min_fall_mps", 16.0)
	if falling > least:
		memory["fall"] = maxf(float(memory["fall"]), falling)
		return
	var worst: float = memory["fall"]
	if worst <= 0.0 or falling > 3.0:
		return
	memory["fall"] = 0.0
	if not shown:
		return
	var query: PhysicsRayQueryParameters3D = PhysicsRayQueryParameters3D.create(hero.global_position + Vector3.UP, hero.global_position + Vector3.DOWN * 1.5, 1)
	var hit: Dictionary = hero.get_world_3d().direct_space_state.intersect_ray(query)
	# A dive pulled up in mid-air leaves the ground whole.
	if hit.is_empty() or (hit["position"] as Vector3).y < WorldGenerator.WATER_Y:
		return
	var weight: float = clampf(inverse_lerp(least, GameConfig.num("feel.landing.max_fall_mps", 45.0), worst), 0.0, 1.0)
	var span: Array = GameConfig.list("feel.landing.radius_m")
	_crack(hit["position"], hit["normal"], lerpf(float(span[0]), float(span[1]), weight))


func _spray(hero: PetrelHero, world: WorldGenerator, slot: int, shown: bool) -> void:
	var flat: Vector3 = Vector3(hero.velocity.x, 0, hero.velocity.z)
	var least: float = GameConfig.num("feel.spray.min_mps", 12.0)
	var over: float = hero.global_position.y - WorldGenerator.WATER_Y
	var on: bool = shown and world != null and flat.length() > least and over > -0.8 and over < GameConfig.num("feel.spray.skim_m", 5.0) \
		and world.get_terrain_height_at(hero.global_position) < WorldGenerator.WATER_Y
	var pair: Array = _sides[slot]
	var wake: GPUParticles3D = _wakes[slot]
	wake.emitting = on
	for p: GPUParticles3D in pair:
		p.emitting = on
	if not on:
		return
	var force: float = clampf(inverse_lerp(least, GameConfig.num("feel.spray.full_mps", 45.0), flat.length()), 0.15, 1.0) \
		* clampf(1.2 - over / GameConfig.num("feel.spray.skim_m", 5.0), 0.2, 1.0)
	var ahead: Vector3 = flat.normalized()
	var right: Vector3 = ahead.cross(Vector3.UP)
	var at: Vector3 = Vector3(hero.global_position.x, WorldGenerator.WATER_Y + 0.1, hero.global_position.z)
	for i: int in 2:
		var p: GPUParticles3D = pair[i]
		var out: Vector3 = right if i == 0 else -right
		p.global_transform = Transform3D(Basis(out, Vector3.UP, out.cross(Vector3.UP)), at + out * 0.8)
		p.amount_ratio = force
	wake.global_position = at - ahead * 1.0
	wake.amount_ratio = clampf(force + 0.3, 0.0, 1.0)


func _hum(hero: PetrelHero, slot: int, shown: bool) -> void:
	var player: AudioStreamPlayer3D = _hums[slot]
	var skein: SkeinHero = hero as SkeinHero
	if not shown or skein == null or not skein.is_swinging() or not skein.is_armored():
		player.stop()
		return
	if player.stream == null:
		var mixer: AudioMixer = get_parent().get_node_or_null("AudioMixer") as AudioMixer
		player.stream = mixer._stream("web_hum") if mixer != null else null
		if player.stream == null:
			return
	# Pull on the line: the swing's own centripetal load, plus plain speed.
	var reach: float = maxf(4.0, hero.global_position.distance_to(skein.get_anchor()))
	var speed: float = hero.velocity.length()
	var tension: float = clampf(speed * speed / reach / 45.0 * 0.6 + speed / 45.0 * 0.5, 0.0, 1.0)
	player.global_position = hero.global_position + Vector3.UP * 1.4
	player.pitch_scale = lerpf(0.75, 1.9, tension)
	player.volume_db = GameConfig.num("feel.web.local_db" if hero.is_local() else "feel.web.other_db", -8.0) + lerpf(-9.0, 0.0, tension)
	if not player.playing:
		player.play()


func _quiet(slot: int) -> void:
	_wakes[slot].emitting = false
	for p: GPUParticles3D in _sides[slot]:
		p.emitting = false
	_hums[slot].stop()


func _fade_cracks(delta: float) -> void:
	var life: float = GameConfig.num("feel.landing.fade_s", 16.0)
	for i: int in _decals.size():
		if not _decals[i].visible:
			continue
		_decal_age[i] += delta
		_decals[i].modulate.a = clampf((life - _decal_age[i]) / (life * 0.3), 0.0, 1.0)
		if _decal_age[i] >= life:
			_decals[i].visible = false


## One hidden showing under the camera, so no pipeline is built in the middle of the first dive.
func _prewarm() -> void:
	var camera: Camera3D = get_viewport().get_camera_3d()
	if _warm >= 4 or camera == null:
		return
	_warm += 1
	var below: Vector3 = camera.global_position - camera.global_basis.z * 14.0 + Vector3.DOWN * 9.0
	var on: bool = _warm < 4
	for mi: MeshInstance3D in [_cones[0], _rings[0]]:
		mi.visible = on
		mi.global_position = below
		mi.set_instance_shader_parameter("fade", 0.01)
	_wakes[0].global_position = below
	_wakes[0].restart()
	_wakes[0].emitting = on

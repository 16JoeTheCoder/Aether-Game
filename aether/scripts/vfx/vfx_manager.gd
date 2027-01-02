class_name VfxManager
extends Node3D

## Layered one-shot effects: pack flipbooks and shaders for the core, plus light, debris, dust and camera shake.
## The static helpers are safe to call from anywhere, also when no manager exists.

const FIRE: Color = Color(1.0, 0.5, 0.16)
const GOLD: Color = Color(1.0, 0.82, 0.4)
const ZAP: Color = Color(0.55, 0.78, 1.0)
const MAX_LIVE: int = 48

static var _instance: VfxManager

var _dust_mesh: QuadMesh
var _live: int = 0
var _chip_meshes: Dictionary = {}
var _tethers: Array[MeshInstance3D] = []
var _tether_left: float = 0.0
var _rise_left: float = 0.0
var _rise_at: Vector3 = Vector3.ZERO
var _rise_tick: float = 0.0


func _enter_tree() -> void:
	_instance = self


func _exit_tree() -> void:
	if _instance == self:
		_instance = null


func _ready() -> void:
	_dust_mesh = QuadMesh.new()
	_dust_mesh.material = _soft_material()
	GameEvents.sonic_boom_triggered.connect(_on_sonic_boom)
	GameEvents.beam_convergence_triggered.connect(_on_convergence)
	GameEvents.assemble_window_triggered.connect(_on_assemble)
	GameEvents.aerial_execution_triggered.connect(_on_execution)
	GameEvents.boss_armor_plate_dropped.connect(_on_plate_dropped)
	GameEvents.boss_awakened.connect(_on_boss_awakened)
	GameEvents.emergency_protocol_triggered.connect(_on_protocol)
	GameEvents.sky_drop_pod_called.connect(func(_p: int, at: Vector3, _t: int) -> void: Fx.beam(self, at, at + Vector3.UP * 160.0, 0.5, GOLD, 1.4))
	GameEvents.wall_splat_occurred.connect(_on_wall_splat)
	GameEvents.colossus_rising_started.connect(_on_rising)
	GameEvents.build_module_placed.connect(func(_id: int, _t: int, at: Vector3, _y: float) -> void: _dust_at(at, 1.4))
	GameEvents.build_module_destroyed.connect(func(_id: int, at: Vector3) -> void: _explode(at, 2.5))
	GameEvents.herald_spawned.connect(func(_b: int, at: Vector3) -> void: _explode(at, 9.0))
	GameEvents.prop_destroyed.connect(func(_c: int, _i: int, at: Vector3, _imp: Vector3) -> void: _dust_at(at, 2.2))


# --- Static helpers ------------------------------------------------------------------------------

static func sound(tag: String, at: Vector3) -> void:
	AudioMixer.play_at(tag, at)


static func explosion(at: Vector3, radius: float) -> void:
	if is_instance_valid(_instance):
		_instance._explode(at, radius)


## Loads and draws the pack's impact effects before a fight does. The first body against a wall used to cost 180 ms.
static func warm(at: Vector3) -> void:
	if is_instance_valid(_instance):
		for tag: String in ["impact_01", "big_impact_01", "big_impact_02"]:
			_instance._pack(tag, at, 1.0, 0.5)


## Warms the whole finisher beat once: the pooled pulse + big_impact_02 pack are instantiated and played, the gore
## pool draws a real gib/splat burst, and every finisher sound is played through the pooled voices.
## Call from Warmup._process next to VfxManager.warm(global_position): `VfxManager.warm_finisher(global_position)`.
## The position is optional: with no argument it uses a visible point just ahead of and below the active camera.
static func warm_finisher(at: Vector3 = Vector3.INF) -> void:
	if is_instance_valid(_instance):
		_instance._warm_finisher(at)


func _warm_finisher(at: Vector3) -> void:
	var spot: Vector3 = at
	if not spot.is_finite():
		var camera: Camera3D = get_viewport().get_camera_3d()
		if camera != null:
			spot = camera.global_position - camera.global_basis.z * 14.0 - Vector3.UP * 9.0
		else:
			spot = global_position + Vector3.UP
	# Pooled FX + pack exactly as _on_execution: pulse ring/ball shaders and the big_impact_02 scene drawn once.
	Fx.pulse(self, spot, 2.4, Color(0.9, 0.05, 0.03), 0.3)
	_pack("big_impact_02", spot, 1.3, 2.0)
	# Finisher sounds through the pooled voices: loads and plays each stream once (hit flesh, wet crunch, thump, gore).
	AudioMixer.play_at("hit_flesh", spot)
	AudioMixer.play_at_tuned("hit_flesh_wet", spot, -7.0, 1.0)
	AudioMixer.play_at_tuned("thump", spot, 3.0, 1.0, 0.0, 28.0)
	AudioMixer.play_at("gore_splat", spot)
	# A real pooled gore burst (mist, first decal, gibs) fills the lazily-created parts of GorePool and draws them once.
	_warm_finisher_gore(spot)
	var tree: SceneTree = get_tree()
	if tree != null:
		tree.create_timer(0.06, true, false, true).timeout.connect(_warm_finisher_gore.bind(spot))
	# Comic-word config read + pool already built by the HUD; make sure its first flag check happens now.
	ComicWords.is_enabled()


func _warm_finisher_gore(spot: Vector3) -> void:
	if not is_inside_tree():
		return
	GameEvents.explosive_gore_requested.emit({
		"position": spot,
		"direction": Vector3.UP,
		"intensity": 1.6,
		"is_arcane_ichor": false,
		"is_boss_magma": false,
		"spawn_gibs": true,
		"gib_count": 10,
	})


static func dust(at: Vector3, radius: float) -> void:
	if is_instance_valid(_instance):
		_instance._dust_at(at, radius)


static func spark(at: Vector3, normal: Vector3, color: Color, amount: int = 14) -> void:
	if is_instance_valid(_instance):
		_instance._sparks(at, normal, color, amount)


## What flies off a surface when it is struck: sparks from metal, chips and dust from stone, splinters, shards, blood.
static func debris(at: Vector3, normal: Vector3, surface: String, sparks: int, chips: int) -> void:
	if not is_instance_valid(_instance):
		return
	var color: Color = HitFeel.SURFACE_COLORS[surface]
	if surface in ["metal", "crystal"]:
		_instance._sparks(at, normal, color, sparks)
	else:
		_instance._sparks(at, normal, GOLD, maxi(3, sparks / 3))
	if surface == "stone" and chips > 6:
		_instance._dust_at(at, 0.9)
	if chips > 0:
		_instance._chips(at, normal, color, chips)


static func lightning(from: Vector3, to: Vector3) -> void:
	if not is_instance_valid(_instance):
		return
	_instance._bolt(from, to, 0.35)
	StormFx.impact(_instance, to, 0.8 if from.distance_to(to) < 24.0 else 1.5)
	AudioMixer.play_at("zap", to)


static func shake_at(at: Vector3, strength: float, reach: float) -> void:
	if not is_instance_valid(_instance):
		return
	var camera: Camera3D = _instance.get_viewport().get_camera_3d()
	if camera == null:
		return
	var amount: float = strength * clampf(1.0 - camera.global_position.distance_to(at) / reach, 0.0, 1.0)
	var rig: HeroCamera = camera.get_parent().get_parent() as HeroCamera
	if rig != null and amount > 0.02:
		rig.add_shake(amount)


# --- Building blocks -----------------------------------------------------------------------------

func _soft_material() -> StandardMaterial3D:
	var gradient: Gradient = Gradient.new()
	gradient.set_color(0, Color.WHITE)
	gradient.set_color(1, Color(1, 1, 1, 0))
	gradient.add_point(0.45, Color(1, 1, 1, 0.55))
	var blob: GradientTexture2D = GradientTexture2D.new()
	blob.gradient = gradient
	blob.fill = GradientTexture2D.FILL_RADIAL
	blob.fill_from = Vector2(0.5, 0.5)
	blob.fill_to = Vector2(0.5, 0.0)
	blob.width = 128
	blob.height = 128
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.albedo_texture = blob
	mat.vertex_color_use_as_albedo = true
	mat.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	mat.billboard_keep_scale = true
	mat.proximity_fade_enabled = true
	mat.proximity_fade_distance = 1.2
	mat.roughness = 1.0
	return mat


## Puts a node in the world and frees it again after `seconds`.
func _drop(node: Node3D, at: Vector3, seconds: float) -> bool:
	if _live >= mini(MAX_LIVE, Quality.vfx_budget()):
		node.free()
		return false
	_live += 1
	add_child(node)
	node.global_position = at
	node.tree_exited.connect(func() -> void: _live -= 1)
	get_tree().create_timer(seconds).timeout.connect(node.queue_free)
	return true


func _pack(tag: String, at: Vector3, size: float, seconds: float) -> void:
	var scene: PackedScene = AssetResolver.load_scene("vfx." + tag)
	if scene == null:
		return
	var effect: Node3D = scene.instantiate() as Node3D
	effect.set("one_shot", true)
	effect.set("autoplay", false)
	effect.scale = Vector3.ONE * size
	if _drop(effect, at, seconds) and effect.has_method("play"):
		effect.call("play")


func _flash(at: Vector3, color: Color, energy: float, reach: float, seconds: float) -> void:
	var light: OmniLight3D = OmniLight3D.new()
	light.light_color = color
	light.light_energy = energy
	light.omni_range = reach
	if _drop(light, at, seconds + 0.05):
		light.create_tween().tween_property(light, "light_energy", 0.0, seconds).set_ease(Tween.EASE_OUT)


func _puffs(color: Color, amount: int, radius: float, seconds: float) -> GPUParticles3D:
	var p: GPUParticles3D = GPUParticles3D.new()
	var pm: ParticleProcessMaterial = ParticleProcessMaterial.new()
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_RING
	pm.emission_ring_axis = Vector3.UP
	pm.emission_ring_radius = radius * 0.4
	pm.emission_ring_inner_radius = 0.0
	pm.emission_ring_height = 0.2
	pm.direction = Vector3.UP
	pm.spread = 70.0
	pm.radial_velocity_min = radius * 0.7
	pm.radial_velocity_max = radius * 1.6
	pm.initial_velocity_min = radius * 0.1
	pm.initial_velocity_max = radius * 0.45
	pm.damping_min = radius * 0.8
	pm.damping_max = radius * 1.4
	pm.gravity = Vector3(0, 0.6, 0)
	pm.scale_min = radius * 0.35
	pm.scale_max = radius * 0.85
	pm.angle_max = 360.0
	var fade: Gradient = Gradient.new()
	fade.set_color(0, Color(color, 0.0))
	fade.set_color(1, Color(color.lightened(0.15), 0.0))
	fade.add_point(0.08, Color(color, 0.55))
	fade.add_point(0.5, Color(color, 0.28))
	var ramp: GradientTexture1D = GradientTexture1D.new()
	ramp.gradient = fade
	pm.color_ramp = ramp
	p.process_material = pm
	p.draw_pass_1 = _dust_mesh
	p.amount = amount
	p.lifetime = seconds
	p.one_shot = true
	p.explosiveness = 0.95
	p.visibility_aabb = AABB(Vector3.ONE * -radius * 3.0, Vector3.ONE * radius * 6.0)
	return p


func _dust_at(at: Vector3, radius: float) -> void:
	_drop(_puffs(Color(0.46, 0.41, 0.35), 18, radius, 1.8), at + Vector3.UP * 0.2, 2.0)


func _sparks(at: Vector3, normal: Vector3, color: Color, amount: int) -> void:
	var p: GPUParticles3D = Fx.burst(color, amount, 14.0, 0.45, 0.07)
	(p.process_material as ParticleProcessMaterial).direction = normal
	(p.process_material as ParticleProcessMaterial).spread = 48.0
	p.emitting = true
	_drop(p, at, 0.6)


## Small solid pieces that fall.
func _chips(at: Vector3, normal: Vector3, color: Color, amount: int) -> void:
	if not _chip_meshes.has(color):
		var chip: BoxMesh = BoxMesh.new()
		chip.size = Vector3(0.09, 0.05, 0.12)
		chip.material = Fx.matte(color, 0.8)
		_chip_meshes[color] = chip
	var p: GPUParticles3D = Fx.burst(color, amount, 7.5, 0.9)
	var pm: ParticleProcessMaterial = p.process_material as ParticleProcessMaterial
	pm.direction = (normal + Vector3.UP * 0.7).normalized()
	pm.spread = 40.0
	pm.gravity = Vector3(0, -19.0, 0)
	pm.angular_velocity_min = -600.0
	pm.angular_velocity_max = 600.0
	pm.particle_flag_rotate_y = true
	p.draw_pass_1 = _chip_meshes[color]
	p.emitting = true
	_drop(p, at, 1.0)


func _explode(at: Vector3, radius: float) -> void:
	var grit: bool = GritConfig.flag("grit_palette.enabled", false)
	var flash_col: Color = Color(0.95, 0.52, 0.22) if grit else FIRE
	var spark_col: Color = Color(0.95, 0.72, 0.34) if grit else GOLD
	var smoke_col: Color = Color(0.14, 0.14, 0.15) if grit else Color(0.2, 0.18, 0.17)
	_pack("explosion_ground", at, radius * (0.26 if grit else 0.32), 2.5)
	_flash(at + Vector3.UP * radius * 0.4, flash_col, 6.2 if grit else 9.0, radius * 4.0, 0.40)
	Fx.pulse(self, at + Vector3.UP * 0.4, radius * (1.1 if grit else 1.3), flash_col, 0.32)
	_drop(_puffs(smoke_col, 20 if grit else 16, radius * 0.95, 2.6), at + Vector3.UP * 0.4, 2.8)
	_sparks(at + Vector3.UP * 0.5, Vector3.UP, spark_col, 26)
	AudioMixer.play_at("slam" if radius < 8.0 else "sonic_boom", at)


func _bolt(from: Vector3, to: Vector3, seconds: float) -> void:
	var reach: float = from.distance_to(to)
	if reach < 0.05:
		return
	var sky: bool = reach > 24.0
	StormFx.bolt(self, from, to, clampf(reach / 32.0, 1.0, 3.0) if sky else 1.0, seconds, 6 if sky else 3)
	_flash(to + Vector3.UP * 2.5, ZAP, 3.0, 26.0, minf(seconds, 0.3))


# --- Events --------------------------------------------------------------------------------------

func _on_sonic_boom(at: Vector3, velocity: Vector3) -> void:
	var dir: Vector3 = velocity.normalized()
	for i: int in 3:
		var ring: MeshInstance3D = Fx.mesh(Fx.ring(1.0, 0.07), Fx.glow(Color(0.85, 0.93, 1.0), 1.4, 0.5))
		ring.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		if not _drop(ring, at - dir * i * 1.6, 0.7):
			return
		ring.global_basis = Basis(Quaternion(Vector3.UP, dir)) if absf(dir.y) < 0.999 else Basis.IDENTITY
		var full: Vector3 = ring.scale * (7.0 - i * 1.7)
		ring.scale *= 0.3
		var tw: Tween = ring.create_tween()
		tw.tween_property(ring, "scale", full, 0.5).set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_CUBIC)
		tw.parallel().tween_property(ring.material_override, "albedo_color:a", 0.0, 0.5)
	shake_at(at, 0.45, 60.0)
	AudioMixer.play_at("jet_boost", at)


func _on_convergence(at: Vector3, _count: int) -> void:
	_pack("big_impact_01", at, 4.0, 2.5)
	for i: int in 3:
		Fx.pulse(self, at, 6.0 + i * 5.0, GOLD, 0.5 + i * 0.2, i == 0)
	_flash(at, GOLD, 18.0, 70.0, 0.8)
	_sparks(at, Vector3.UP, GOLD, 60)
	shake_at(at, 0.9, 160.0)
	AudioMixer.play_at("sonic_boom", at)


func _on_assemble(seconds: float, _peers: Array[int]) -> void:
	_tether_left = seconds
	for hero: Node in get_tree().get_nodes_in_group("heroes"):
		Fx.pulse(self, (hero as Node3D).global_position + Vector3.UP * 0.2, 6.0, GOLD, 0.8)


func _on_execution(_peer: int, at: Vector3) -> void:
	# Small enough to stay in front of the camera, which stands three metres away: a wide ring paints the screen red.
	Fx.pulse(self, at, 2.4, Color(0.9, 0.05, 0.03), 0.3)
	_pack("big_impact_02", at, 1.3, 2.0)
	shake_at(at, 0.7 * (0.3 if HudPrefs.reduce_motion() else 1.0), 50.0)


func _on_plate_dropped(_id: int, at: Vector3) -> void:
	_explode(at, 7.0)
	shake_at(at, 0.7, 120.0)


func _on_boss_awakened(ascended: bool, at: Vector3) -> void:
	var color: Color = Color(0.75, 0.3, 1.0) if ascended else Color(1.0, 0.22, 0.08)
	Fx.pulse(self, at + Vector3.UP * 4.0, 180.0, color, 2.2)
	Fx.beam(self, at, at + Vector3.UP * 600.0, 1.8, color, 1.6)
	_flash(at + Vector3.UP * 30.0, color, 16.0, 260.0, 3.5)
	_explode(at, 20.0)
	for camera_kick: int in 4:
		get_tree().create_timer(camera_kick * 0.8).timeout.connect(func() -> void: shake_at(at, 0.8, 1400.0))
	AudioMixer.play_ui("boss_roar")


func _on_protocol(protocol: int, origin: Vector3) -> void:
	if protocol == GameTypes.ProtocolType.SHOCK_FENCE_PULSE:
		for i: int in 14:
			var angle: float = i * TAU / 14.0
			var rim: Vector3 = origin + Vector3(cos(angle), 0.02, sin(angle)) * 38.0
			_bolt(origin + Vector3.UP * 5.0, rim, 0.5)
	shake_at(origin, 0.6, 120.0)


func _on_wall_splat(_who: String, at: Vector3, normal: Vector3, _speed: float) -> void:
	_pack("impact_01", at, 1.6, 1.6)
	_sparks(at, normal, Color(1.0, 0.75, 0.5), 18)
	_dust_at(at, 1.8)
	shake_at(at, 0.35, 40.0)
	AudioMixer.play_at("wall_splat", at)


func _on_rising(at: Vector3, seconds: float) -> void:
	_rise_left = seconds
	_rise_at = at
	shake_at(at, 0.6, 1500.0)


func _process(delta: float) -> void:
	if _rise_left > 0.0:
		_rise_left -= delta
		_rise_tick -= delta
		if _rise_tick <= 0.0:
			_rise_tick = 0.45
			var angle: float = randf() * TAU
			_dust_at(_rise_at + Vector3(cos(angle), 0, sin(angle)) * 9.0, 11.0)
			shake_at(_rise_at, 0.3, 900.0)
	if _tether_left > 0.0:
		_tether_left -= delta
		_update_tethers()
	elif not _tethers.is_empty():
		for line: MeshInstance3D in _tethers:
			line.queue_free()
		_tethers.clear()


func _update_tethers() -> void:
	var points: Array[Vector3] = []
	for hero: Node in get_tree().get_nodes_in_group("heroes"):
		points.append(Fx.center(hero as Node3D))
	var companion: Node3D = get_tree().get_first_node_in_group("jarvis_wingman") as Node3D
	if companion != null and companion.visible:
		points.append(companion.global_position)
	while _tethers.size() < points.size() - 1:
		var line: MeshInstance3D = Fx.mesh(Fx.tube(0.05, 1.0), Fx.glow(ZAP, 5.0, 0.8))
		add_child(line)
		_tethers.append(line)
	for i: int in _tethers.size():
		_tethers[i].visible = i + 1 < points.size() and points[i].distance_to(points[i + 1]) < 80.0
		if _tethers[i].visible:
			Fx.stretch(_tethers[i], points[i], points[i + 1], randf_range(0.6, 1.6))

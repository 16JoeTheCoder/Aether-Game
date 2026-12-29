class_name EnvironmentController
extends Node3D

## Sun, sky, fog and grading. Stability sets the mood; rift weather pushes it further for a while.

const RATE: float = 0.7

## sun colour, sun energy, zenith, horizon, cloud lit, cloud dark, cover, rift, stars, fog colour, fog density, ambient, exposure, saturation
const MOODS: Dictionary = {
	"golden": [Color(1.0, 0.86, 0.66), 2.1, Color(0.06, 0.3, 0.8), Color(0.72, 0.82, 0.92), Color(1.0, 0.97, 0.92), Color(0.52, 0.6, 0.76), 0.42, 0.0, 0.0, Color(0.6, 0.74, 0.9), 0.0007, 1.0, 1.15, 1.25],
	"fractured": [Color(1.0, 0.68, 0.42), 1.9, Color(0.12, 0.16, 0.5), Color(0.95, 0.56, 0.34), Color(1.0, 0.74, 0.55), Color(0.32, 0.24, 0.42), 0.55, 0.28, 0.1, Color(0.6, 0.46, 0.5), 0.001, 1.0, 1.15, 1.08],
	"storm": [Color(0.6, 0.68, 0.9), 0.85, Color(0.035, 0.05, 0.1), Color(0.24, 0.24, 0.34), Color(0.46, 0.48, 0.6), Color(0.07, 0.08, 0.13), 0.85, 0.55, 0.0, Color(0.2, 0.23, 0.31), 0.0026, 0.85, 1.12, 0.96],
	"cataclysm": [Color(1.0, 0.55, 0.36), 1.6, Color(0.05, 0.012, 0.035), Color(0.55, 0.15, 0.08), Color(0.7, 0.3, 0.2), Color(0.09, 0.03, 0.05), 0.7, 1.0, 0.25, Color(0.32, 0.13, 0.12), 0.0015, 1.1, 1.25, 1.0],
	"blood": [Color(1.0, 0.18, 0.12), 1.2, Color(0.1, 0.0, 0.012), Color(0.5, 0.05, 0.04), Color(0.7, 0.13, 0.1), Color(0.1, 0.01, 0.02), 0.5, 0.35, 0.5, Color(0.34, 0.05, 0.05), 0.0024, 0.8, 1.1, 1.05],
	"lowg": [Color(0.75, 0.9, 1.0), 1.4, Color(0.08, 0.2, 0.34), Color(0.5, 0.75, 0.78), Color(0.85, 0.96, 1.0), Color(0.3, 0.42, 0.55), 0.3, 0.3, 0.8, Color(0.5, 0.68, 0.72), 0.001, 1.0, 1.0, 0.9],
	"arcane": [Color(0.55, 0.6, 1.0), 0.65, Color(0.02, 0.02, 0.09), Color(0.16, 0.15, 0.36), Color(0.36, 0.36, 0.66), Color(0.04, 0.04, 0.12), 0.95, 0.4, 0.0, Color(0.14, 0.14, 0.3), 0.003, 0.85, 1.2, 1.05],
	"ash": [Color(0.85, 0.72, 0.6), 0.55, Color(0.2, 0.18, 0.17), Color(0.36, 0.32, 0.29), Color(0.5, 0.45, 0.42), Color(0.2, 0.18, 0.17), 1.0, 0.0, 0.0, Color(0.33, 0.29, 0.26), 0.017, 0.9, 1.1, 0.75],
}
## Sky model -> [place around the camera, scale, moods it shows in (empty: always)].
const SKY_PROPS: Dictionary = {
	"rift_moon": [Vector3(-180.0, 170.0, -240.0), 1.6, ["golden", "fractured"]],
	"moon_eclipse": [Vector3(-180.0, 170.0, -240.0), 2.2, ["storm", "cataclysm", "blood"]],
	"sky_rift_tear": [Vector3(140.0, 135.0, -190.0), 1.4, []],
	"sky_aurora_arc": [Vector3(0.0, 185.0, -260.0), 1.6, []],
	"sky_cloud_bank": [Vector3(-160.0, 95.0, 120.0), 1.5, []],
	"sky_cloud_lenticular": [Vector3(210.0, 120.0, 90.0), 2.4, ["golden", "fractured"]],
	"sky_cloud_storm": [Vector3(190.0, 110.0, 110.0), 2.2, ["storm", "cataclysm"]],
	"sky_floating_isle": [Vector3(-230.0, 120.0, -30.0), 2.2, []],
	"sky_constellation_shards": [Vector3(60.0, 215.0, 190.0), 2.4, []],
}
const TIER_MOODS: Array[String] = ["golden", "fractured", "storm", "cataclysm"]
const WEATHER_MOODS: Array[String] = ["", "blood", "lowg", "arcane", "ash"]

var _sun: DirectionalLight3D
var _fill: DirectionalLight3D
var _environment: Environment
var _sky: ShaderMaterial
var _attributes: CameraAttributesPractical
var _current: Array = []
var _tier: int = 0
var _weather: int = 0
var _weather_left: float = 0.0
var _calm: bool = true
var _flash: float = 0.0
var _flash_wait: float = 3.0
var _motes: GPUParticles3D
var _sky_anchor: Node3D
var _sky_mood: String = ""
var _boss_fight_active: bool = false
var _boss_focus: float = 0.0


func _ready() -> void:
	add_to_group("environment_controller")
	_build()
	_current = (MOODS["golden"] as Array).duplicate()
	_apply()
	GameEvents.stability_changed.connect(func(_pct: float, tier: int) -> void: _tier = tier)
	GameEvents.weather_anomaly_changed.connect(_on_weather)
	GameEvents.game_phase_changed.connect(_on_phase)
	GameEvents.boss_awakened.connect(func(_a: bool, _at: Vector3) -> void:
		_flash = 1.0
		_boss_fight_active = true)
	GameEvents.boss_collapsed.connect(func(_at: Vector3, _a: bool) -> void:
		_boss_fight_active = false)


func _build() -> void:
	_sun = DirectionalLight3D.new()
	_sun.name = "Sun"
	_sun.rotation_degrees = Vector3(-34.0, -52.0, 0.0)
	_sun.shadow_enabled = true
	_sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
	_sun.directional_shadow_max_distance = 210.0
	_sun.directional_shadow_split_1 = 0.06
	_sun.directional_shadow_split_2 = 0.17
	_sun.directional_shadow_split_3 = 0.42
	_sun.directional_shadow_blend_splits = true
	_sun.shadow_bias = 0.04
	_sun.shadow_normal_bias = 1.4
	_sun.light_angular_distance = 0.6
	_sun.light_volumetric_fog_energy = 1.6
	add_child(_sun)
	# A cool bounce from the opposite side keeps shadowed armour readable.
	_fill = DirectionalLight3D.new()
	_fill.name = "Fill"
	_fill.rotation_degrees = Vector3(-18.0, 128.0, 0.0)
	_fill.light_energy = 0.22
	_fill.light_color = Color(0.55, 0.7, 1.0)
	_fill.light_specular = 0.3
	_fill.sky_mode = DirectionalLight3D.SKY_MODE_LIGHT_ONLY
	add_child(_fill)

	_sky = ShaderMaterial.new()
	_sky.shader = load("res://assets/shaders/rift_sky.gdshader") as Shader
	var noise: FastNoiseLite = FastNoiseLite.new()
	noise.frequency = 0.012
	noise.fractal_octaves = 5
	var tex: NoiseTexture2D = NoiseTexture2D.new()
	tex.seamless = true
	tex.width = 512
	tex.height = 512
	tex.generate_mipmaps = true
	tex.noise = noise
	_sky.set_shader_parameter("noise_tex", tex)
	var sky: Sky = Sky.new()
	sky.sky_material = _sky
	sky.process_mode = Sky.PROCESS_MODE_REALTIME
	sky.radiance_size = Sky.RADIANCE_SIZE_256
	_environment = Environment.new()
	_environment.background_mode = Environment.BG_SKY
	_environment.sky = sky
	_environment.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	_environment.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	_environment.tonemap_mode = Environment.TONE_MAPPER_AGX
	_environment.tonemap_white = 6.0
	_environment.ssao_enabled = true
	_environment.ssao_radius = 1.6
	_environment.ssao_intensity = 2.6
	_environment.ssao_power = 1.5
	_environment.ssil_enabled = true
	_environment.ssil_radius = 4.0
	_environment.ssil_intensity = 0.9
	_environment.glow_enabled = true
	_environment.glow_intensity = 0.7
	_environment.glow_strength = 1.05
	_environment.glow_bloom = 0.04
	_environment.glow_hdr_threshold = 1.1
	_environment.glow_blend_mode = Environment.GLOW_BLEND_MODE_SCREEN
	for level: int in 7:
		_environment.set_glow_level(level, [0.0, 0.6, 1.0, 0.9, 0.7, 0.4, 0.2][level])
	_environment.fog_enabled = true
	_environment.fog_aerial_perspective = 0.55
	_environment.fog_sun_scatter = 0.25
	_environment.fog_sky_affect = 0.12
	_environment.volumetric_fog_sky_affect = 0.0
	_environment.fog_height = 4.0
	_environment.fog_height_density = 0.006
	_environment.volumetric_fog_enabled = true
	_environment.volumetric_fog_density = 0.004
	_environment.volumetric_fog_length = 110.0
	_environment.volumetric_fog_anisotropy = 0.55
	_environment.volumetric_fog_ambient_inject = 0.15
	_environment.adjustment_enabled = true
	_environment.adjustment_contrast = 1.06
	var world: WorldEnvironment = WorldEnvironment.new()
	world.name = "WorldEnvironment"
	world.environment = _environment
	_attributes = CameraAttributesPractical.new()
	world.camera_attributes = _attributes
	add_child(world)
	_build_motes()
	_build_sky_props()
	apply_quality()


func _build_sky_props() -> void:
	_sky_anchor = Node3D.new()
	_sky_anchor.name = "SkyPropAnchor"
	add_child(_sky_anchor)
	for id: String in SKY_PROPS:
		var s: Array = SKY_PROPS[id]
		var path: String = AssetResolver.get_path_for_role("sky_objects." + id)
		if path.is_empty() or not ResourceLoader.exists(path):
			continue
		var prop: Node3D = Identity.model(path, Vector3.ONE * 10.0, Color(0.5, 0.7, 0.9))
		prop.name = id
		prop.position = s[0]
		prop.scale = Vector3.ONE * float(s[1])
		for mi: Node in prop.find_children("*", "GeometryInstance3D", true, false):
			(mi as GeometryInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		_sky_anchor.add_child(prop)


func apply_quality() -> void:
	Quality.apply_to(get_viewport(), _environment, _sun)


## Pollen by day, ash and embers later: tiny lit specks around the camera give the air depth.
func _build_motes() -> void:
	_motes = Fx.burst(Color(1.0, 0.95, 0.8), 220, 0.6, 7.0, 0.045)
	_motes.one_shot = false
	_motes.explosiveness = 0.0
	_motes.preprocess = 6.0
	_motes.local_coords = false
	_motes.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var pm: ParticleProcessMaterial = _motes.process_material as ParticleProcessMaterial
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	pm.emission_box_extents = Vector3(26, 11, 26)
	pm.gravity = Vector3(0.25, 0.05, 0.1)
	pm.spread = 180.0
	pm.turbulence_enabled = true
	pm.turbulence_noise_strength = 0.6
	_motes.visibility_aabb = AABB(Vector3(-40, -20, -40), Vector3(80, 40, 80))
	_motes.emitting = true
	add_child(_motes)


## Shows what belongs to the mood of the sky.
func _dress_sky(mood: String) -> void:
	_sky_mood = mood
	for prop: Node in _sky_anchor.get_children():
		var moods: Array = SKY_PROPS[String(prop.name)][2]
		(prop as Node3D).visible = moods.is_empty() or moods.has(mood)


func get_mood() -> String:
	if _weather > 0 and _weather_left > 0.0:
		return WEATHER_MOODS[_weather]
	return "golden" if _calm else TIER_MOODS[clampi(_tier, 0, 3)]


## Jumps straight to a mood (used by the render tool).
func snap_to(mood: String) -> void:
	_calm = mood == "golden"
	_tier = maxi(0, TIER_MOODS.find(mood))
	_weather = maxi(0, WEATHER_MOODS.find(mood))
	_weather_left = 9999.0 if _weather > 0 else 0.0
	_current = (MOODS[mood] as Array).duplicate()
	_apply()


func _on_weather(weather: int, seconds: float) -> void:
	_weather = weather
	_weather_left = seconds


func _on_phase(phase: int) -> void:
	_calm = phase == GameTypes.GamePhase.LOBBY_DANGER_ROOM or phase == GameTypes.GamePhase.POST_RUN_SUMMARY


func _process(delta: float) -> void:
	_weather_left = maxf(0.0, _weather_left - delta)
	var goal: Array = MOODS[get_mood()]
	if get_mood() != _sky_mood:
		_dress_sky(get_mood())
	var t: float = 1.0 - exp(-RATE * delta)
	for i: int in goal.size():
		_current[i] = lerp(_current[i], goal[i], t)
	if _weather == GameTypes.RiftWeatherType.ARCANE_LIGHTNING_STORM and _weather_left > 0.0:
		_flash_wait -= delta
		if _flash_wait <= 0.0:
			_flash_wait = randf_range(1.2, 4.5)
			_flash = 1.0
	_flash = maxf(0.0, _flash - delta * 3.5)
	_boss_focus = move_toward(_boss_focus, 1.0 if _boss_fight_active else 0.0, delta * 0.8)
	_apply()
	var camera: Camera3D = get_viewport().get_camera_3d()
	if camera != null:
		_motes.global_position = camera.global_position - camera.global_basis.z * 14.0
		if _sky_anchor != null:
			_sky_anchor.global_position = Vector3(camera.global_position.x, 0.0, camera.global_position.z)


func _apply() -> void:
	_sun.light_color = _current[0]
	_sun.light_energy = float(_current[1]) + _flash * 2.5
	var names: Array[String] = ["zenith", "horizon", "cloud_lit", "cloud_dark", "cloud_cover", "rift", "stars"]
	for i: int in names.size():
		_sky.set_shader_parameter(names[i], _current[i + 2])
	_sky.set_shader_parameter("ground", (_current[3] as Color).darkened(0.65))
	var focus: float = _boss_focus
	_environment.fog_light_color = _current[9]
	_environment.fog_density = float(_current[10]) * lerpf(1.0, 0.45, focus)
	_environment.volumetric_fog_albedo = (_current[9] as Color).lightened(0.35)
	_environment.volumetric_fog_density = 0.004 * lerpf(1.0, 0.4, focus)
	_environment.ambient_light_energy = (float(_current[11]) + _flash * 0.8) * lerpf(1.0, 0.78, focus)
	_environment.tonemap_exposure = float(_current[12]) * lerpf(1.0, 0.84, focus)
	_environment.adjustment_saturation = float(_current[13]) * lerpf(1.0, 0.72, focus)
	_environment.glow_intensity = 0.7 * lerpf(1.0, 0.48, focus)
	_environment.glow_bloom = 0.04 * lerpf(1.0, 0.35, focus)
	if is_inside_tree():
		var world: WorldGenerator = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
		if world != null:
			var storm: float = smoothstep(0.7, 0.95, float(_current[6])) * (1.0 - smoothstep(0.004, 0.012, float(_current[10])))
			world.set_weather_look(storm * 0.8, 1.0 + storm * 1.6, 0.8 + float(_current[7]) * 1.2)
	var mote: StandardMaterial3D = (_motes.draw_pass_1 as QuadMesh).material as StandardMaterial3D
	var hot: float = float(_current[7])
	var mote_alpha: float = lerpf(0.35, 0.9, hot) * lerpf(1.0, 0.35, focus)
	mote.albedo_color = Color(1.0, 0.95, 0.8, mote_alpha).lerp(Color(1.0, 0.35, 0.1, mote_alpha), hot)
	mote.emission = mote.albedo_color
	mote.emission_energy_multiplier = (0.6 + hot * 5.0) * lerpf(1.0, 0.45, focus)

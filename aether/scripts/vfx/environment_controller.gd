class_name EnvironmentController
extends Node3D

## Sun, moon, sky, fog, everyday weather and grading. The hour sets the light (DayClock), the region tints it, stability
## sets the mood and rift weather pushes it further for a while.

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
## The same columns through a day: [hour, look]. In between they blend.
const HOURS: Array[Array] = [[0.0, "night"], [4.7, "night"], [6.2, "dawn"], [8.6, "golden"], [16.4, "golden"], [18.7, "dusk"], [20.6, "night"], [24.0, "night"]]
const LIGHTS: Dictionary = {
	"night": [Color(0.66, 0.78, 1.0), 0.95, Color(0.016, 0.045, 0.15), Color(0.13, 0.24, 0.42), Color(0.46, 0.56, 0.8), Color(0.07, 0.1, 0.2), 0.34, 0.0, 1.0, Color(0.13, 0.21, 0.35), 0.0008, 1.0, 1.35, 1.0],
	"dawn": [Color(1.0, 0.8, 0.64), 1.7, Color(0.2, 0.36, 0.72), Color(0.98, 0.76, 0.66), Color(1.0, 0.87, 0.82), Color(0.56, 0.52, 0.72), 0.42, 0.0, 0.2, Color(0.72, 0.68, 0.76), 0.0008, 1.0, 1.05, 1.14],
	"dusk": [Color(1.0, 0.7, 0.46), 1.9, Color(0.17, 0.2, 0.52), Color(0.95, 0.62, 0.46), Color(1.0, 0.77, 0.66), Color(0.46, 0.4, 0.62), 0.46, 0.0, 0.25, Color(0.62, 0.53, 0.62), 0.0008, 1.05, 1.16, 1.08],
}
## Region -> [light tint, fog tint, saturation, exposure]
const REGIONS: Array[Array] = [
	[Color(1, 1, 1), Color(1, 1, 1), 1.0, 1.0],
	[Color(1.0, 0.99, 0.94), Color(0.96, 1.03, 0.98), 1.04, 1.0],
	[Color(1.05, 0.95, 0.86), Color(1.12, 0.96, 0.84), 1.0, 1.0],
	[Color(0.92, 0.98, 1.08), Color(0.92, 1.0, 1.12), 1.0, 1.03],
	[Color(1.08, 0.88, 0.78), Color(1.15, 0.78, 0.68), 0.94, 0.97],
]
## Sky model -> [place around the camera, scale, moods it shows in (empty: always)].
const SKY_PROPS: Dictionary = {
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
var _elapsed: float = 0.0
var _hour: float = 17.6
var _fixed_hour: float = -1.0
var _seed: int = 0
var _region: Array = (REGIONS[0] as Array).duplicate()
var _biome: int = 0
var _scan: float = 0.0
var _weather_kind: String = "clear"
var _falling: Dictionary = {}
var _mist: float = 0.0
var _wet: float = 0.0
var _aurora: float = 0.0


func _ready() -> void:
	add_to_group("environment_controller")
	_build()
	_current = (MOODS["golden"] as Array).duplicate()
	_apply()
	GameEvents.stability_changed.connect(func(_pct: float, tier: int) -> void: _tier = tier)
	GameEvents.weather_anomaly_changed.connect(_on_weather)
	GameEvents.run_clock_updated.connect(func(elapsed_s: float, _left: float) -> void: _elapsed = elapsed_s)
	GameEvents.world_seed_ready.connect(func(world_seed: int, _mutators: Array[int]) -> void: _seed = world_seed)
	GameEvents.game_phase_changed.connect(_on_phase)
	GameEvents.boss_awakened.connect(func(_a: bool, _at: Vector3) -> void:
		_flash = 1.0
		_boss_fight_active = true)
	GameEvents.boss_collapsed.connect(func(_at: Vector3, _a: bool) -> void:
		_boss_fight_active = false)
	GameEvents.grit_config_reloaded.connect(_apply)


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
	_build_weather()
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


## Rain, petals, snow and embers around the camera; one of them falls at a time.
func _build_weather() -> void:
	var looks: Dictionary = {
		"drizzle": [Color(0.75, 0.85, 1.0, 0.34), Vector2(0.012, 0.6), 900, 1.1, Vector3(1.2, -17.0, 0.6)],
		"petals": [Color(1.0, 0.72, 0.8, 0.95), Vector2(0.09, 0.07), 260, 9.0, Vector3(1.1, -1.0, 0.5)],
		"snowfall": [Color(0.95, 0.98, 1.0, 0.9), Vector2(0.055, 0.055), 700, 8.0, Vector3(0.7, -1.8, 0.4)],
		"embers": [Color(1.0, 0.42, 0.12, 1.0), Vector2(0.05, 0.05), 200, 6.0, Vector3(0.6, 1.1, 0.3)],
	}
	for kind: String in looks:
		var look: Array = looks[kind]
		var p: GPUParticles3D = Fx.burst(look[0], look[2], 0.5, look[3])
		p.one_shot = false
		p.explosiveness = 0.0
		p.local_coords = false
		p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		p.visibility_aabb = AABB(Vector3(-40, -30, -40), Vector3(80, 60, 80))
		var pm: ParticleProcessMaterial = p.process_material as ParticleProcessMaterial
		pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
		pm.emission_box_extents = Vector3(24, 2 if kind == "drizzle" else 12, 24)
		pm.gravity = Vector3.ZERO
		pm.direction = (look[4] as Vector3).normalized()
		pm.spread = 2.0 if kind == "drizzle" else 25.0
		pm.initial_velocity_min = (look[4] as Vector3).length() * 0.8
		pm.initial_velocity_max = (look[4] as Vector3).length() * 1.2
		if kind != "drizzle":
			pm.turbulence_enabled = true
			pm.turbulence_noise_strength = 0.8
			pm.angle_max = 360.0
			pm.angular_velocity_max = 160.0
		var quad: QuadMesh = p.draw_pass_1 as QuadMesh
		quad.size = look[1]
		var mat: StandardMaterial3D = quad.material as StandardMaterial3D
		if kind == "petals" or kind == "snowfall":
			# Lit, so petals and flakes darken with the night instead of glowing.
			mat.emission_enabled = false
			mat.shading_mode = BaseMaterial3D.SHADING_MODE_PER_VERTEX
		mat.billboard_mode = BaseMaterial3D.BILLBOARD_FIXED_Y if kind == "drizzle" else BaseMaterial3D.BILLBOARD_PARTICLES
		p.emitting = false
		add_child(p)
		_falling[kind] = p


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


## Holds the sky at an hour, for pictures and scenes. Negative lets it run again.
func hold_hour(hour: float) -> void:
	_fixed_hour = hour
	if hour >= 0.0:
		_hour = hour
		_current = _look_at_hour()
		_apply()


func get_hour() -> float:
	return _hour


## What the light should be: the hour, bent by the state of the world.
func _look_at_hour() -> Array:
	var from: Array = HOURS[0]
	var to: Array = HOURS[1]
	for i: int in HOURS.size() - 1:
		if _hour >= float(HOURS[i][0]):
			from = HOURS[i]
			to = HOURS[i + 1]
	var t: float = smoothstep(float(from[0]), float(to[0]), _hour)
	var a: Array = LIGHTS.get(from[1], MOODS["golden"])
	var b: Array = LIGHTS.get(to[1], MOODS["golden"])
	var out: Array = []
	for i: int in a.size():
		out.append(lerp(a[i], b[i], t))
	var mood: String = get_mood()
	if mood == "golden":
		return out
	# A broken sky keeps some of the hour in it, and its nights are dark blue-black under the moon.
	var bent: Array = MOODS[mood]
	var night: float = DayClock.night(_hour)
	var share: float = 0.6 if mood == "fractured" else 0.85
	for i: int in out.size():
		var goal: Variant = bent[i]
		if goal is Color and i in [2, 3, 4, 5, 9]:
			goal = (goal as Color).darkened(night * 0.55)
		elif i == 1:
			goal = float(goal) * lerpf(1.0, 0.5, night)
		out[i] = lerp(out[i], goal, share)
	out[8] = maxf(float(out[8]), float(bent[8]))
	return out


func _on_weather(weather: int, seconds: float) -> void:
	_weather = weather
	_weather_left = seconds


func _on_phase(phase: int) -> void:
	_calm = phase == GameTypes.GamePhase.LOBBY_DANGER_ROOM or phase == GameTypes.GamePhase.POST_RUN_SUMMARY


func _process(delta: float) -> void:
	_weather_left = maxf(0.0, _weather_left - delta)
	_elapsed += delta
	if _fixed_hour < 0.0:
		_hour = GameConfig.num("sky.lobby_hour", 17.6) if _calm else DayClock.hour(_elapsed)
	var goal: Array = _look_at_hour()
	_scan_region(delta)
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


## Region under the camera and its weather, twice a second; the change itself is slow.
func _scan_region(delta: float) -> void:
	_scan -= delta
	var camera: Camera3D = get_viewport().get_camera_3d()
	if _scan <= 0.0 and camera != null:
		_scan = 0.5
		var world: WorldGenerator = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
		_biome = world.get_biome_at(camera.global_position) if world != null and not _calm else 0
		_weather_kind = "clear" if _calm else DayClock.weather(_seed, _elapsed, _biome)
	for i: int in 4:
		_region[i] = lerp(_region[i], REGIONS[_biome][i], 1.0 - exp(-0.8 * delta))
	var wet: bool = _weather_kind == "drizzle"
	_wet = move_toward(_wet, 1.0 if wet else 0.0, delta * 0.12)
	_mist = move_toward(_mist, 1.0 if _weather_kind == "mist" else (0.35 if wet else 0.0), delta * 0.08)
	var night: float = DayClock.night(_hour)
	_aurora = move_toward(_aurora, night if DayClock.has_aurora(_seed, _elapsed) and _tier < 2 else 0.0, delta * 0.1)
	AudioMixer.night = night
	AudioMixer.rain = _wet
	for kind: String in _falling:
		var fall: GPUParticles3D = _falling[kind]
		fall.emitting = kind == _weather_kind
		if camera != null:
			fall.global_position = camera.global_position - camera.global_basis.z * 10.0 + Vector3.UP * (9.0 if kind == "drizzle" else 3.0)


func _apply() -> void:
	var sun_way: Vector3 = DayClock.sun_way(_hour)
	var moon_way: Vector3 = DayClock.moon_way(_hour)
	var by_sun: bool = sun_way.y > 0.0
	var night: float = DayClock.night(_hour)
	# One light, handed over between sun and moon while both are at the horizon and it is out.
	var lamp: Vector3 = sun_way if by_sun else moon_way
	lamp.y = maxf(lamp.y, 0.1)
	_sun.look_at_from_position(Vector3.ZERO, -lamp.normalized(), Vector3.UP)
	var handover: float = smoothstep(0.0, 0.1, sun_way.y if by_sun else minf(moon_way.y, -sun_way.y))
	_sun.light_color = (_current[0] as Color) * (_region[0] as Color)
	_sun.light_energy = float(_current[1]) * handover + _flash * 2.5
	_sun.light_angular_distance = lerpf(0.6, 2.0, night)
	_sun.light_specular = lerpf(1.0, 0.35, night)
	RenderingServer.global_shader_parameter_set(&"night_share", night)
	_fill.light_energy = lerpf(0.22, 0.12, night)
	_sky.set_shader_parameter("sun_way", sun_way)
	_sky.set_shader_parameter("sun_color", _current[0])
	_sky.set_shader_parameter("moon_way", moon_way)
	_sky.set_shader_parameter("moon_glow", lerpf(0.12, 1.0, night))
	_sky.set_shader_parameter("moon_size", GameConfig.num("sky.moon_radius_rad", 0.12))
	_sky.set_shader_parameter("moon_color", Color(1.0, 0.3, 0.22) if get_mood() == "blood" else Color(0.88, 0.93, 1.0).lerp(Color(1.0, 0.8, 0.62), 1.0 - smoothstep(0.05, 0.4, moon_way.y)))
	_sky.set_shader_parameter("aurora", _aurora)
	var names: Array[String] = ["zenith", "horizon", "cloud_lit", "cloud_dark", "cloud_cover", "rift", "stars"]
	for i: int in names.size():
		_sky.set_shader_parameter(names[i], _current[i + 2])
	_sky.set_shader_parameter("ground", (_current[3] as Color).darkened(0.65))
	var focus: float = _boss_focus
	var haze: Color = (_current[9] as Color) * (_region[1] as Color)
	_environment.fog_light_color = haze
	_environment.fog_density = (float(_current[10]) + _mist * 0.0035) * lerpf(1.0, 0.45, focus)
	_environment.volumetric_fog_albedo = haze.lightened(0.35)
	_environment.volumetric_fog_density = (0.004 + _mist * 0.012) * lerpf(1.0, 0.4, focus)
	# Nights stay readable: part of the ambient light comes from a blue floor instead of the dark sky.
	_environment.ambient_light_color = Color(0.36, 0.45, 0.66)
	_environment.ambient_light_sky_contribution = lerpf(1.0, 0.3, night)
	_environment.ambient_light_energy = (maxf(float(_current[11]), GameConfig.num("sky.night_ambient", 1.0) * night) + _flash * 0.8) * lerpf(1.0, 0.78, focus)
	var grit: bool = GritConfig.flag("grit_palette.enabled", false)
	var grit_exp: float = GritConfig.num("grit_palette.exposure", 0.92) if grit else 1.0
	var grit_sat: float = GritConfig.num("grit_palette.saturation", 0.80) if grit else 1.0
	var grit_con: float = GritConfig.num("grit_palette.contrast", 1.10) if grit else 1.06
	if grit:
		_sun.light_color = _sun.light_color.lerp(Color(0.95, 0.88, 0.78), 0.18)
		_fill.light_color = Color(0.50, 0.58, 0.70)
		_environment.tonemap_white = 4.6
		_environment.glow_strength = GritConfig.num("grit_palette.bloom_strength", 0.52)
		_environment.glow_hdr_threshold = 1.38
		_environment.glow_intensity = GritConfig.num("grit_palette.bloom_intensity", 0.16) * lerpf(1.0, 0.65, focus)
		_environment.glow_bloom = 0.014 * lerpf(1.0, 0.5, focus)
	else:
		_fill.light_color = Color(0.55, 0.7, 1.0)
		_environment.tonemap_white = 6.0
		_environment.glow_strength = 1.05
		_environment.glow_hdr_threshold = 1.1
		_environment.glow_intensity = 0.7 * lerpf(1.0, 0.48, focus)
		_environment.glow_bloom = 0.04 * lerpf(1.0, 0.35, focus)
	_environment.tonemap_exposure = float(_current[12]) * float(_region[3]) * lerpf(1.0, 0.84, focus) * grit_exp
	_environment.adjustment_saturation = float(_current[13]) * float(_region[2]) * lerpf(1.0, 0.72, focus) * grit_sat
	_environment.adjustment_contrast = grit_con
	if is_inside_tree():
		var world: WorldGenerator = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
		if world != null:
			var storm: float = smoothstep(0.7, 0.95, float(_current[6])) * (1.0 - smoothstep(0.004, 0.012, float(_current[10])))
			world.set_weather_look(maxf(storm * 0.8, _wet * 0.7), 1.0 + storm * 1.6, 0.8 + float(_current[7]) * 1.2)
	var mote: StandardMaterial3D = (_motes.draw_pass_1 as QuadMesh).material as StandardMaterial3D
	var hot: float = float(_current[7])
	var mote_alpha: float = lerpf(0.35, 0.9, hot) * lerpf(1.0, 0.35, focus)
	mote.albedo_color = Color(1.0, 0.95, 0.8, mote_alpha).lerp(Color(1.0, 0.35, 0.1, mote_alpha), hot)
	mote.emission = mote.albedo_color
	mote.emission_energy_multiplier = (0.6 + hot * 5.0) * lerpf(1.0, 0.45, focus)

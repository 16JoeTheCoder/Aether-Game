class_name Quality
extends RefCounted

## Three graphics presets. The first start picks one from the graphics card; the locker menu changes it.

enum Level { LOW, MEDIUM, HIGH }

const NAMES: Array[String] = ["Low", "Medium", "High"]
const PATH: String = "user://graphics.cfg"

static var _level: int = -1


static func get_level() -> int:
	if _level < 0:
		var file: ConfigFile = ConfigFile.new()
		if file.load(PATH) == OK:
			_level = clampi(int(file.get_value("graphics", "level", 1)), 0, 2)
		else:
			_level = Level.HIGH if RenderingServer.get_video_adapter_type() == RenderingDevice.DEVICE_TYPE_DISCRETE_GPU else Level.LOW
	return _level


static func set_level(level: int, tree: SceneTree) -> void:
	_level = clampi(level, 0, 2)
	var file: ConfigFile = ConfigFile.new()
	file.set_value("graphics", "level", _level)
	file.save(PATH)
	tree.call_group("environment_controller", "apply_quality")
	tree.call_group("world_generator", "apply_quality")
	tree.call_group("ragdoll_pool", "apply_quality")
	tree.call_group("dismember_pool", "apply_quality")
	tree.call_group("gore_pool", "apply_quality")


## For tools: sets the level for this run without saving it.
static func override_level(level: int) -> void:
	_level = level


static func grass_share() -> float:
	return [0.35, 0.7, 1.0][get_level()]


static func ragdoll_budget() -> int:
	return [8, 12, 16][get_level()]


static func limb_budget() -> int:
	return [12, 24, 32][get_level()]


static func vfx_budget() -> int:
	return [24, 36, 48][get_level()]


static func ai_far_tick_s() -> float:
	return [0.25, 0.16, 0.10][get_level()]


static func scatter_distance_scale() -> float:
	return [0.65, 0.85, 1.0][get_level()]


static func apply_to(viewport: Viewport, env: Environment, sun: DirectionalLight3D) -> void:
	var level: int = get_level()
	viewport.scaling_3d_mode = Viewport.SCALING_3D_MODE_FSR if level < Level.HIGH else Viewport.SCALING_3D_MODE_BILINEAR
	viewport.scaling_3d_scale = [0.62, 0.8, 1.0][level]
	viewport.msaa_3d = Viewport.MSAA_DISABLED if level < Level.HIGH else Viewport.MSAA_2X
	viewport.screen_space_aa = Viewport.SCREEN_SPACE_AA_FXAA
	viewport.mesh_lod_threshold = [3.0, 1.6, 1.0][level]
	env.ssao_enabled = level > Level.LOW
	env.ssil_enabled = level == Level.HIGH
	env.volumetric_fog_enabled = level > Level.LOW
	env.sky.process_mode = Sky.PROCESS_MODE_INCREMENTAL if level < Level.HIGH else Sky.PROCESS_MODE_REALTIME
	env.sky.radiance_size = Sky.RADIANCE_SIZE_128 if level < Level.HIGH else Sky.RADIANCE_SIZE_256
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS if level == Level.LOW else DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
	sun.directional_shadow_max_distance = [90.0, 150.0, 210.0][level]
	RenderingServer.directional_shadow_atlas_set_size([2048, 4096, 4096][level], true)
	RenderingServer.directional_soft_shadow_filter_set_quality([RenderingServer.SHADOW_QUALITY_SOFT_VERY_LOW, RenderingServer.SHADOW_QUALITY_SOFT_LOW, RenderingServer.SHADOW_QUALITY_SOFT_MEDIUM][level])

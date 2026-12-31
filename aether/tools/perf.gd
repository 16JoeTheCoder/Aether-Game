extends Node

## Dev tool: frame cost of the running game with parts switched off one at a time.
## godot --path aether --resolution 1600x900 res://tools/perf.tscn -- --quality 0

var _main: Node


func _ready() -> void:
	_run.call_deferred()


func _run() -> void:
	var args: PackedStringArray = OS.get_cmdline_user_args()
	if args.has("--quality"):
		Quality.override_level(int(args[args.find("--quality") + 1]))
	DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_DISABLED)
	_main = (load("res://scenes/main.tscn") as PackedScene).instantiate()
	add_child(_main)
	await get_tree().create_timer(1.0).timeout
	var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
	director.set_sandbox(true)
	var world: WorldGenerator = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
	GameEvents.world_seed_ready.emit(1337, [] as Array[int])
	while world != null and not world.is_generated():
		await get_tree().process_frame
	var hero: PetrelHero = get_tree().get_first_node_in_group("heroes") as PetrelHero
	var at: Vector3 = world.get_spawn_points(1, 6)[2]
	hero.recall_to(at + Vector3.UP)
	var view: RID = get_viewport().get_viewport_rid()
	RenderingServer.viewport_set_measure_render_time(view, true)
	await get_tree().create_timer(2.0).timeout
	await _measure("empty wilds")
	await _smoothness(hero)
	for i: int in 16:
		director.spawn_enemy(at + Vector3(12, 1, 0).rotated(Vector3.UP, i * TAU / 16.0), 1 + i % 4, 0)
	await get_tree().create_timer(1.0).timeout
	hero.debug_set_hp(99999.0)
	await _measure("16 raiders")
	director.clear_enemies()
	await get_tree().create_timer(1.0).timeout
	await _measure("cleared")
	var sun: DirectionalLight3D = _main.find_children("*", "DirectionalLight3D", true, false)[0] as DirectionalLight3D
	sun.shadow_enabled = false
	await _measure("- sun shadow")
	sun.shadow_enabled = true
	for kind: String in ["MultiMeshInstance3D", "CanvasLayer", "GPUParticles3D", "OmniLight3D"]:
		var found: Array[Node] = _main.find_children("*", kind, true, false)
		found = found.filter(func(n: Node) -> bool: return bool(n.get("visible")))
		for node: Node in found:
			node.set("visible", false)
		await _measure("- %d %s" % [found.size(), kind])
		for node: Node in found:
			node.set("visible", true)
	var env: Environment = (_main.find_children("*", "WorldEnvironment", true, false)[0] as WorldEnvironment).environment
	var mode: int = env.background_mode
	env.background_mode = Environment.BG_COLOR
	await _measure("- sky")
	env.background_mode = mode as Environment.BGMode
	for flag: String in ["glow_enabled", "fog_enabled", "volumetric_fog_enabled", "ssao_enabled", "adjustment_enabled"]:
		if bool(env.get(flag)):
			env.set(flag, false)
			await _measure("- " + flag)
			env.set(flag, true)
	var share: float = get_viewport().scaling_3d_scale
	get_viewport().scaling_3d_scale = share * 0.5
	await _measure("half resolution")
	get_tree().quit()


## How evenly the picture moves: the hero runs straight and every drawn frame should cover speed x time.
func _smoothness(hero: PetrelHero) -> void:
	Engine.max_fps = 87
	Input.action_press("move_forward")
	await get_tree().create_timer(0.8).timeout
	var drawn: float = 0.0
	var raw: float = 0.0
	var camera: Camera3D = get_viewport().get_camera_3d()
	var was: Vector3 = camera.global_position
	var was_raw: Vector3 = hero.global_position
	var top: float = hero.get_kit().ground_speed
	for i: int in 90:
		await get_tree().process_frame
		var step: float = get_process_delta_time() * top
		drawn += absf(Vector2(camera.global_position.x - was.x, camera.global_position.z - was.z).length() - step) / step
		raw += absf(Vector2(hero.global_position.x - was_raw.x, hero.global_position.z - was_raw.z).length() - step) / step
		was = camera.global_position
		was_raw = hero.global_position
	Input.action_release("move_forward")
	Engine.max_fps = 0
	print("PERF smoothness: camera uneven by %.0f%% per frame, physics body by %.0f%%" % [drawn / 0.9, raw / 0.9])


func _measure(label: String) -> void:
	for i: int in 12:
		await get_tree().process_frame
	var view: RID = get_viewport().get_viewport_rid()
	var gpu: float = 0.0
	var cpu: float = 0.0
	var script: float = 0.0
	var physics: float = 0.0
	var worst: int = 0
	var began: int = Time.get_ticks_usec()
	var last: int = began
	for i: int in 60:
		await get_tree().process_frame
		var now: int = Time.get_ticks_usec()
		worst = maxi(worst, now - last)
		last = now
		gpu += RenderingServer.viewport_get_measured_render_time_gpu(view)
		cpu += RenderingServer.viewport_get_measured_render_time_cpu(view)
		script += Performance.get_monitor(Performance.TIME_PROCESS) * 1000.0
		physics += Performance.get_monitor(Performance.TIME_PHYSICS_PROCESS) * 1000.0
	print("PERF %-28s frame %5.1f ms  worst %5.1f  gpu %5.1f  render cpu %4.1f  process %4.1f  physics %4.1f  draws %d  prims %dk" % [label, (last - began) / 60000.0, worst / 1000.0, gpu / 60.0, cpu / 60.0, script / 60.0, physics / 60.0, RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME), RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME) / 1000])

extends Node

## Pictures of the presentation screens: title, menu, lobby, chart and recap.
## godot --path aether --resolution 1600x900 res://tools/ui_reel.tscn -- --out <dir>

var _out: String = "user://ui"


func _ready() -> void:
	var args: PackedStringArray = OS.get_cmdline_user_args()
	for i: int in args.size():
		if args[i] == "--out":
			_out = args[i + 1]
	RunSave.stem = "user://reel_run_save"
	DirAccess.make_dir_recursive_absolute(_out)
	_run.call_deferred()


func _wait(seconds: float) -> void:
	await get_tree().create_timer(seconds).timeout


func _shot(named: String) -> void:
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png("%s/%s.png" % [_out, named])
	print("REEL ", named)


func _run() -> void:
	var main: Node = (load("res://scenes/main.tscn") as PackedScene).instantiate()
	add_child(main)
	await _wait(1.0)
	var hud: HudRoot = main.find_children("*", "HudRoot", true, false)[0] as HudRoot
	var title: TitleScreen = hud.show_title()
	await _wait(2.0)
	await _shot("title")
	title.proceed()
	await _wait(2.0)
	await _shot("lobby")
	hud.call("_show_menu", true)
	await _wait(0.5)
	await _shot("menu")
	hud.call("_show_menu", false)
	var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
	director.set_sandbox(true)
	GameEvents.world_seed_ready.emit(1337, [] as Array[int])
	await _wait(6.0)
	director.rules.elapsed_s = 5400.0
	director.rules.stability = 63.0
	director.rules.beaten.append(&"HIVE_LORD")
	director.rules.found = [&"HIVE_LORD", &"SIEGE_CHIEFTAIN", &"RIFT_ARCHON"] as Array[StringName]
	(get_tree().get_first_node_in_group("outposts") as OutpostController).reclaim()
	var map: WorldMapOverlay = hud.get_map_overlay()
	for i: int in 300:
		if map.is_inked():
			break
		await _wait(0.1)
	var worst: float = 0.0
	var calm: float = 0.0
	var tick: int = Time.get_ticks_usec()
	for i: int in 20:
		await get_tree().process_frame
		calm = maxf(calm, (Time.get_ticks_usec() - tick) / 1000.0)
		tick = Time.get_ticks_usec()
	print("MAP worst frame before opening %.1f ms" % calm)
	var before: int = Time.get_ticks_usec()
	map.toggle()
	worst = (Time.get_ticks_usec() - before) / 1000.0
	var last: int = Time.get_ticks_usec()
	for i: int in 20:
		await get_tree().process_frame
		worst = maxf(worst, (Time.get_ticks_usec() - last) / 1000.0)
		last = Time.get_ticks_usec()
	print("MAP worst frame on first opening %.1f ms, ink took %d ms" % [worst, map.bake_ms])
	map.toggle()
	await _wait(0.5)
	last = Time.get_ticks_usec()
	map.toggle()
	worst = (Time.get_ticks_usec() - last) / 1000.0
	for i: int in 20:
		await get_tree().process_frame
		worst = maxf(worst, (Time.get_ticks_usec() - last) / 1000.0)
		last = Time.get_ticks_usec()
	print("MAP worst frame on second opening %.1f ms" % worst)
	await _wait(0.5)
	await _shot("map")
	map.set("_span", 520.0)
	map.set("_centre", Vector2(40, 0))
	await _wait(0.3)
	await _shot("map_zoom")
	map.toggle()
	await _wait(0.5)
	(hud.find_child("RecapCard", false, false) as RecapCard).show_now()
	await _wait(0.6)
	await _shot("recap")
	get_tree().quit()

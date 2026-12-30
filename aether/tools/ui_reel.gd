extends Node

## Pictures of the presentation screens: title, menu, lobby, chart and recap.
## godot --path aether --resolution 1600x900 res://tools/ui_reel.tscn -- --out <dir>
## Add `--cooked` for only the report cards, plate figure, helmet static and comic words.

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
	if OS.get_cmdline_user_args().has("--cooked"):
		await _cooked(main, hud)
		get_tree().quit()
		return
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


func _cooked(main: Node, hud: HudRoot) -> void:
	var smoke: GDScript = load("res://tools/smoke_test.gd") as GDScript
	var ledger: CookedLedger = CookedLedger.me()
	if ledger == null:
		ledger = CookedLedger.new()
		main.add_child(ledger)
	var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
	director.set_sandbox(true)
	GameEvents.world_seed_ready.emit(1337, [] as Array[int])
	await _wait(5.0)
	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	var me: int = net.get_local_peer_id()
	var cards_ui: ReportCards = hud.get("_reports") as ReportCards
	var summary: Control = hud.get("_summary") as Control
	cards_ui.show_strip(smoke.call("fake_cards", 5) as Array, me)
	await _wait(2.6)
	await _shot("strip")
	cards_ui.drop_strip()
	for count: int in [1, 3, 5]:
		hud.set("_victory", true)
		hud.call("_write_summary")
		hud.call("_open_modal", summary, true)
		hud.set("_last_cards", smoke.call("fake_cards", count))
		hud.call("_show_summary_cards")
		await _wait(2.8)
		await _shot("cards_%d" % count)
		hud.call("_open_modal", summary, false)
		cards_ui.clear_full()
		hud.call("_fit_summary", false)
		await _wait(0.4)
	# A second hero in front of the camera, for the nameplate and the badge on the chart.
	net.call("_rpc_enter", 2, {"hero": 1, "cosmetic": 0, "tier": 2, "augments": [], "hp": -1.0, "position": Vector3.INF, "dead": false})
	var own: PetrelHero = net.get_local_hero() as PetrelHero
	var mate: PetrelHero = net.get_hero(2) as PetrelHero
	var view: Camera3D = get_viewport().get_camera_3d()
	mate.recall_to(own.global_position - view.global_basis.z * Vector3(1, 0, 1) * 8.0 + view.global_basis.x * 3.0)
	hud.get("_visor").call("set_tier", 2, 3)
	await _wait(1.0)
	await _shot("nameplate")
	ledger.call("_rpc_plates", me, (1 << CookedLedger.Plate.PAULDRON) | (1 << CookedLedger.Plate.GREAVES), 63)
	await _wait(0.4)
	await _shot("plates")
	ledger.call("_rpc_plates", me, 1 << CookedLedger.Plate.HELMET, 1 << CookedLedger.Plate.CHEST)
	var visor: VisorOverlay = hud.get("_visor") as VisorOverlay
	GameEvents.jarvis_toast_emitted.emit("Helmet is gone, Captain. I can barely hear myself think out here.", "test")
	visor.set("_until_burst", 0.0)
	await _wait(0.35)
	await _shot("glitch")
	ledger.call("_rpc_plates", me, 0, 0)
	var camera: Camera3D = get_viewport().get_camera_3d()
	var ahead: Vector3 = -camera.global_basis.z
	var right: Vector3 = camera.global_basis.x
	for spec: Array in [["BONK", 6.0, -2.6, 0.6, Color(1.0, 0.82, 0.2)], ["PUNT!", 12.0, 3.0, 2.0, Color(0.4, 0.85, 1.0)], ["STRIKE!", 24.0, -5.0, 4.0, Color(1.0, 0.45, 0.25)], ["SPLAT", 40.0, 8.0, 4.0, Color(0.6, 1.0, 0.4)]]:
		ComicWords.pop(spec[0], camera.global_position + ahead * float(spec[1]) + right * float(spec[2]) + Vector3.UP * float(spec[3]) * 0.6, spec[4])
	await _wait(0.3)
	await _shot("comic_words")
	hud.call("_show_menu", true)
	await _wait(0.5)
	await _shot("menu_toggle")

extends Node

## Pictures of the presentation screens: title, save browser, stats, settings, loading, lobby,
## armory menu, pause, HUD, chart and recap.
## godot --path aether --resolution 1600x900 res://tools/ui_reel.tscn -- --out <dir>   (or --out=<dir>)
## Add `--cooked` for only the report cards, plate figure, helmet static and comic words.

const REEL_SLOT_STEM: String = "user://reel_slots_"

var _out: String = "user://ui"
var _orig_slot_stem: String = "user://sp_slot_"
var _slots_swapped: bool = false


func _ready() -> void:
	_out = _resolve_out(ProjectSettings.globalize_path("user://ui"))
	RunSave.stem = "user://reel_run_save"
	var made: int = DirAccess.make_dir_recursive_absolute(_out)
	if made != OK and made != ERR_ALREADY_EXISTS:
		push_warning("ui_reel: could not make output folder %s (%s)" % [_out, error_string(made)])
	_run.call_deferred()


func _resolve_out(fallback: String) -> String:
	var args: PackedStringArray = OS.get_cmdline_user_args()
	for i: int in args.size():
		if args[i].begins_with("--out="):
			var value: String = args[i].trim_prefix("--out=")
			if not value.is_empty():
				return value
		elif args[i] == "--out" and i + 1 < args.size() and not args[i + 1].begins_with("--"):
			return args[i + 1]
	return fallback


func _exit_tree() -> void:
	_restore_slots()


func _wait(seconds: float) -> void:
	await get_tree().create_timer(seconds).timeout


func _shot(named: String) -> void:
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png("%s/%s.png" % [_out, named])
	print("REEL ", named)


func _finish() -> void:
	_restore_slots()
	Engine.time_scale = 1.0
	get_tree().paused = false
	get_tree().quit()


## UiMotion slides the full-rect centred container by its `position`; after the slide finishes, re-anchor it
## so the panel is centred in the viewport instead of pushed off-screen by its own minimum height.
func _settle_modal(hud: HudRoot, key: String) -> void:
	var shade: Control = hud.get(key) as Control
	if shade == null or shade.get_child_count() == 0:
		return
	var middle: Control = shade.get_child(0) as Control
	if middle == null:
		return
	middle.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	await get_tree().process_frame
	if middle.get_child_count() == 0:
		return
	var panel: Control = middle.get_child(0) as Control
	if panel == null:
		return
	# Fit the panel inside the capture window if it is taller/wider than the shade.
	var avail: Vector2 = shade.size - Vector2(16.0, 16.0)
	if panel.size.x > avail.x or panel.size.y > avail.y:
		var factor: float = minf(1.0, minf(avail.x / maxf(1.0, panel.size.x), avail.y / maxf(1.0, panel.size.y)))
		panel.pivot_offset = panel.size * 0.5
		panel.scale = Vector2(factor, factor)
	await get_tree().process_frame


func _await_world(world: WorldGenerator, director: RunDirector) -> void:
	var deadline: int = Time.get_ticks_msec() + 30000
	while Time.get_ticks_msec() < deadline:
		if world != null and world.is_generated() and director != null and director.is_running():
			return
		await _wait(0.1)
	push_warning("ui_reel: world generation timed out")


# --- Temporary local save slots for the 10-slot browser shot -------------------------------------

func _use_reel_slots() -> void:
	_orig_slot_stem = RunSave.local_slot_stem
	RunSave.local_slot_stem = REEL_SLOT_STEM
	_slots_swapped = true
	for slot: int in range(1, RunSave.MAX_LOCAL_SLOTS + 1):
		RunSave.delete_local_slot(slot)
	var samples: Array[Dictionary] = [
		{
			"slot": 1, "name": "Home Front", "hero": "Petrel", "elapsed": 3725.0, "stability": 74.0,
			"beaten": [&"HIVE_LORD", &"SIEGE_CHIEFTAIN"] as Array[StringName],
			"party": {"1": {"hero": 0, "cosmetic": 0}, "2": {"hero": 1, "cosmetic": 0}},
		},
		{
			"slot": 3, "name": "Highland Push", "hero": "Tempest", "elapsed": 9010.0, "stability": 52.0,
			"beaten": [&"HIVE_LORD"] as Array[StringName],
			"party": {"1": {"hero": 1, "cosmetic": 0}},
		},
	]
	for sample: Dictionary in samples:
		var data: Dictionary = {
			"rules": {
				"elapsed_s": float(sample["elapsed"]),
				"stability": float(sample["stability"]),
				"beaten": (sample["beaten"] as Array[StringName]).duplicate(),
			},
			"characters": (sample["party"] as Dictionary).duplicate(true),
		}
		RunSave.write_local_slot(int(sample["slot"]), data, str(sample["name"]), str(sample["hero"]))


func _restore_slots() -> void:
	if not _slots_swapped:
		return
	for slot: int in range(1, RunSave.MAX_LOCAL_SLOTS + 1):
		RunSave.delete_local_slot(slot)
	RunSave.local_slot_stem = _orig_slot_stem
	_slots_swapped = false


# --- Screens -------------------------------------------------------------------------------------

func _run() -> void:
	var main: Node = (load("res://scenes/main.tscn") as PackedScene).instantiate()
	add_child(main)
	await _wait(1.0)
	var hud: HudRoot = main.find_children("*", "HudRoot", true, false)[0] as HudRoot
	if OS.get_cmdline_user_args().has("--cooked"):
		await _cooked(main, hud)
		_finish()
		return
	_use_reel_slots()
	var title: TitleScreen = hud.show_title()
	await _wait(2.4)
	await _shot("title")

	# Save browser overlay (10 local slots) opened from the title screen.
	title.call("_open_load_game")
	await _wait(0.6)
	await _shot("saves")
	title.call("_on_save_panel_closed")
	await _wait(0.3)

	# Profile and settings overlays. Sample lifetime data is in-memory only and restored right after.
	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	var profile: ProfileStore = net.get_profile_store() if net != null else null
	var saved_stats: Dictionary = {}
	var saved_badges: Array[int] = []
	var saved_wall: Dictionary = {}
	var injected_stats: bool = false
	var injected_badges: bool = false
	var injected_wall: bool = false
	if profile != null:
		saved_stats = profile.lifetime_stats.duplicate(true)
		saved_badges.assign(profile.get_unlocked_badges())
		saved_wall = profile.last_wall_of_shame.duplicate(true)
		if saved_stats.is_empty():
			profile.lifetime_stats = {"victories": 4.0, "kills": 128.0, "friendly_launches": 9.0, "runs": 11.0}
			injected_stats = true
		if saved_badges.is_empty():
			profile.unlocked_badges.append_array([0, 1, 3, 6] as Array[int])
			injected_badges = true
		if saved_wall.is_empty():
			profile.last_wall_of_shame = {
				"culprit_name": "Petrel", "victim_name": "Tempest",
				"launch_distance_m": 41.5, "impact_speed_mps": 33.0,
				"jarvis_roast": "Captain, I have logged that under 'team building'.",
			}
			injected_wall = true
	title.call("_toggle_stats")
	await _wait(0.5)
	await _shot("stats")
	title.call("_dismiss_stats")
	if profile != null:
		if injected_stats:
			profile.lifetime_stats = saved_stats
		if injected_badges:
			profile.unlocked_badges = saved_badges
		if injected_wall:
			profile.last_wall_of_shame = saved_wall
	await _wait(0.25)
	title.call("_toggle_settings")
	await _wait(0.5)
	await _shot("settings")
	title.call("_dismiss_settings")
	await _wait(0.25)

	# Stage 6 loading screen, shown over the title just before the hand-over.
	var loader: LoadingScreen = LoadingScreen.new()
	loader.name = "ReelLoading"
	add_child(loader)
	await get_tree().process_frame
	loader.set_progress(0.62, "SHAPING TERRAIN & BIOMES...")
	await _wait(0.6)
	await _shot("loading")
	loader.finish_loading()
	await _wait(0.6)
	if is_instance_valid(loader):
		loader.queue_free()
	await get_tree().process_frame

	# Hand the camera to the local hero in the open-air village square.
	title.proceed()
	await _wait(2.0)
	await _shot("lobby")
	hud.call("_show_menu", true)
	await _wait(0.6)
	await _settle_modal(hud, "_menu")
	await _shot("menu")
	hud.call("_show_menu", false)
	await _wait(0.4)

	# Generate the island and enter the active run.
	var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
	var world: WorldGenerator = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
	director.set_sandbox(true)
	GameEvents.world_seed_ready.emit(1337, [] as Array[int])
	await _await_world(world, director)
	await _wait(1.5)
	director.rules.elapsed_s = 5400.0
	director.rules.stability = 63.0
	director.rules.beaten.append(&"HIVE_LORD")
	director.rules.found = [&"HIVE_LORD", &"SIEGE_CHIEFTAIN", &"RIFT_ARCHON"] as Array[StringName]
	await _wait(0.8)
	await _shot("hud")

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

	var recap: RecapCard = hud.find_child("RecapCard", false, false) as RecapCard
	if recap != null:
		recap.show_now()
		await _wait(0.6)
		await _shot("recap")
		recap.close()
		await _wait(0.35)

	# Singleplayer pause menu and the in-run save/load slots.
	hud.call("_open_pause")
	await _wait(0.5)
	await _settle_modal(hud, "_pause_menu")
	await _shot("pause")
	hud.call("_open_slots_from_pause")
	await _wait(0.6)
	await _settle_modal(hud, "_slots_box")
	await _shot("saves_run")
	hud.call("_close_slots")
	await _wait(0.3)
	hud.call("_close_pause")
	await _wait(0.3)
	_finish()


func _cooked(main: Node, hud: HudRoot) -> void:
	var smoke: GDScript = load("res://tools/smoke_test.gd") as GDScript
	var ledger: CookedLedger = CookedLedger.me()
	if ledger == null:
		ledger = CookedLedger.new()
		main.add_child(ledger)
	var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
	var world: WorldGenerator = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
	director.set_sandbox(true)
	GameEvents.world_seed_ready.emit(1337, [] as Array[int])
	await _await_world(world, director)
	await _wait(1.2)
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
		await _settle_modal(hud, "_summary")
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
	if own != null and mate != null and view != null:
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
	if camera != null:
		var ahead: Vector3 = -camera.global_basis.z
		var right: Vector3 = camera.global_basis.x
		for spec: Array in [["BONK", 6.0, -2.6, 0.6, Color(1.0, 0.82, 0.2)], ["PUNT!", 12.0, 3.0, 2.0, Color(0.4, 0.85, 1.0)], ["STRIKE!", 24.0, -5.0, 4.0, Color(1.0, 0.45, 0.25)], ["SPLAT", 40.0, 8.0, 4.0, Color(0.6, 1.0, 0.4)]]:
			ComicWords.pop(spec[0], camera.global_position + ahead * float(spec[1]) + right * float(spec[2]) + Vector3.UP * float(spec[3]) * 0.6, spec[4])
		await _wait(0.3)
		await _shot("comic_words")
	hud.call("_show_menu", true)
	await _wait(0.5)
	await _settle_modal(hud, "_menu")
	await _shot("menu_toggle")

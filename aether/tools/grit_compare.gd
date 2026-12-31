extends Node

## Grit Pass Stage 5 before/after reference capture tool.
## Boots the real game scenes (`res://scenes/main.tscn`) with `grit_palette.enabled` forced off (BEFORE)
## or on (AFTER), captures 7 paired scenes at the current window resolution (run 1280x720), and stitches
## high-clarity side-by-side comparison contact sheets (2 columns: BEFORE left, AFTER right).
##
## Usage (never headless for rendering):
##   gdq --path aether --resolution 1280x720 res://tools/grit_compare.tscn -- --mode=before --out <dir>
##   gdq --path aether --resolution 1280x720 res://tools/grit_compare.tscn -- --mode=after  --out <dir>
##   gdq --path aether --resolution 1280x720 res://tools/grit_compare.tscn -- --mode=both   --out <dir>
##   gdq --path aether --resolution 1280x720 res://tools/grit_compare.tscn -- --mode=stitch --out <dir>
##
## `--mode=both` runs BEFORE then AFTER in one invocation (fresh main scene + overrides reset between passes).
## `--mode=after` auto-stitches when the `before/` folder is complete. `--out` defaults to
## `/home/main/Documents/Aether-Game/build/review/grit_compare`.
##
## Outputs:
##   <out>/before/01_home_hub.png .. 07_village_night.png
##   <out>/after/01_home_hub.png .. 07_village_night.png
##   <out>/grit_before_after_sheet.png   (2x7 full grid, 640x360 tiles -> 1280x2520)
##   <out>/grit_compare_ui.png           (rows 1-4, 960x540 tiles + row titles)
##   <out>/grit_compare_world.png        (rows 5-7, 960x540 tiles + row titles)

const DEFAULT_OUT: String = "/home/main/Documents/Aether-Game/build/review/grit_compare"
const SHOT_FILES: Array[String] = [
	"01_home_hub.png",
	"02_squad_screen.png",
	"03_tweak_world.png",
	"04_hud_gameplay.png",
	"05_petrel_flight_combat.png",
	"06_village_day.png",
	"07_village_night.png",
]
const SHOT_TITLES: Array[String] = [
	"01 · HOME HUB",
	"02 · SQUAD CO-OP SCREEN",
	"03 · TWEAK WORLD GRID ARENA",
	"04 · GAMEPLAY HUD (WILDS)",
	"05 · PETREL FLIGHT / REPULSOR COMBAT",
	"06 · VILLAGE DAY (14:30)",
	"07 · VILLAGE NIGHT (22:30)",
]
const SHEET_FULL: String = "grit_before_after_sheet.png"
const SHEET_UI: String = "grit_compare_ui.png"
const SHEET_WORLD: String = "grit_compare_world.png"
const TILE_FULL: Vector2i = Vector2i(640, 360)
const TILE_SPLIT: Vector2i = Vector2i(960, 540)
const VILLAGE_CAM_POS: Vector3 = Vector3(3.5, 11.5, 27.5)
const VILLAGE_CAM_LOOK: Vector3 = Vector3(-0.5, 1.4, -2.5)
const DAY_HOUR: float = 14.5
const NIGHT_HOUR: float = 22.5
const GAMEPLAY_HOUR: float = 14.0

var _out: String = DEFAULT_OUT
var _main: Node
var _hud_layer: CanvasLayer
var _hud: HudRoot
var _net: NetManager
var _director: RunDirector
var _world: WorldGenerator
var _env: EnvironmentController
var _hero: PetrelHero
var _cam: Camera3D
var _failed: bool = false


func _ready() -> void:
	_out = _arg("--out", DEFAULT_OUT)
	_run.call_deferred()


func _arg(key: String, fallback: String) -> String:
	var args: PackedStringArray = OS.get_cmdline_user_args()
	for i: int in args.size():
		if args[i].begins_with(key + "="):
			var value: String = args[i].trim_prefix(key + "=")
			if not value.is_empty():
				return value
		elif args[i] == key and i + 1 < args.size() and not args[i + 1].begins_with("--"):
			return args[i + 1]
	return fallback


func _wait(seconds: float) -> void:
	await get_tree().create_timer(seconds).timeout


func _shot(dir_path: String, stem: String) -> void:
	await RenderingServer.frame_post_draw
	var shot: Image = get_viewport().get_texture().get_image()
	if shot == null:
		_failed = true
		push_error("GRIT_COMPARE: viewport image was null for %s" % stem)
		return
	var path: String = dir_path.path_join(stem + ".png")
	var err: Error = shot.save_png(path)
	if err != OK:
		_failed = true
		push_error("GRIT_COMPARE: could not save %s (%s)" % [path, error_string(err)])
	print("GRIT_COMPARE SHOT %s path=%s size=%dx%d err=%d bytes=%d" % [stem, path, shot.get_width(), shot.get_height(), int(err), shot.get_data().size()])


# --- Entry ----------------------------------------------------------------------------------------

func _run() -> void:
	var mode: String = _arg("--mode", "both").strip_edges().to_lower()
	var made: int = DirAccess.make_dir_recursive_absolute(_out)
	if made != OK and made != ERR_ALREADY_EXISTS:
		push_warning("grit_compare: could not make output folder %s (%s)" % [_out, error_string(made)])
	print("GRIT_COMPARE start mode=%s out=%s" % [mode, _out])
	match mode:
		"before":
			await _capture_pass(false, "before")
		"after":
			await _capture_pass(true, "after")
			if _pair_complete("before") and _pair_complete("after"):
				await _stitch()
			else:
				push_warning("grit_compare: before/ frames incomplete; run --mode=before first to build comparison sheets")
		"both":
			await _capture_pass(false, "before")
			await _teardown_main()
			await _capture_pass(true, "after")
			if _pair_complete("before") and _pair_complete("after"):
				await _stitch()
			else:
				_failed = true
				push_error("grit_compare: missing frames after both passes; sheets not stitched")
		"stitch":
			if not (_pair_complete("before") and _pair_complete("after")):
				_failed = true
				push_error("grit_compare: cannot stitch, missing before/ or after/ frames under %s" % _out)
			else:
				await _stitch()
		_:
			_failed = true
			push_error("grit_compare: unknown --mode=%s (expected before|after|both|stitch)" % mode)
	await _teardown_main()
	await _wait(0.1)
	Engine.time_scale = 1.0
	get_tree().paused = false
	print("GRIT_COMPARE done mode=%s failed=%s" % [mode, str(_failed)])
	get_tree().quit(1 if _failed else 0)


func _teardown_main() -> void:
	if _cam != null and is_instance_valid(_cam):
		_cam.queue_free()
	_cam = null
	if _main != null and is_instance_valid(_main):
		if _main.get_parent() == self:
			remove_child(_main)
		_main.queue_free()
	_main = null
	_hud_layer = null
	_hud = null
	_net = null
	_director = null
	_world = null
	_env = null
	_hero = null
	await get_tree().process_frame
	await get_tree().process_frame


# --- One full capture pass (BEFORE or AFTER) ------------------------------------------------------

func _capture_pass(grit_enabled: bool, subdir: String) -> void:
	GritConfig.clear_overrides()
	GritConfig.set_override("grit_palette.enabled", grit_enabled)
	GameEvents.grit_config_reloaded.emit()
	TitleScreen.reset_for_home()
	var dir_path: String = _out.path_join(subdir)
	var made: int = DirAccess.make_dir_recursive_absolute(dir_path)
	if made != OK and made != ERR_ALREADY_EXISTS:
		push_warning("grit_compare: could not make folder %s (%s)" % [dir_path, error_string(made)])
	print("GRIT_COMPARE PASS %s grit_palette.enabled=%s" % [subdir, str(GritConfig.flag("grit_palette.enabled", false))])

	var packed: PackedScene = load("res://scenes/main.tscn") as PackedScene
	if packed == null:
		_failed = true
		push_error("grit_compare: could not load res://scenes/main.tscn")
		return
	_main = packed.instantiate()
	add_child(_main)
	await _wait(1.3)

	_hud_layer = _main.get_node_or_null("HudLayer") as CanvasLayer
	var huds: Array[Node] = _main.find_children("*", "HudRoot", true, false)
	if not huds.is_empty():
		_hud = huds[0] as HudRoot
	_net = get_tree().get_first_node_in_group("net_manager") as NetManager
	_director = get_tree().get_first_node_in_group("run_director") as RunDirector
	_world = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
	_env = get_tree().get_first_node_in_group("environment_controller") as EnvironmentController

	var deadline: int = Time.get_ticks_msec() + 10000
	while Time.get_ticks_msec() < deadline:
		if _net != null:
			_hero = _net.get_local_hero() as PetrelHero
		if _hero != null and _hud != null and _director != null and _world != null and _env != null:
			break
		await _wait(0.1)
	if _hero == null or _hud == null or _hud_layer == null:
		_failed = true
		push_error("grit_compare: main scene did not boot (hero=%s hud=%s layer=%s)" % [str(_hero != null), str(_hud != null), str(_hud_layer != null)])
		return

	# 01 HOME HUB + 02 SQUAD CO-OP — TitleScreen is constructed AFTER the override is set so `_flat()` reads it.
	TitleScreen.reset_for_home()
	var title: TitleScreen = _hud.show_title()
	await _wait(2.4)
	await _shot(dir_path, "01_home_hub")
	title.open_squad_coop()
	await _wait(0.6)
	await _shot(dir_path, "02_squad_screen")

	# Dismiss the title: camera glides to the local hero, HUD fades back in.
	title.proceed()
	deadline = Time.get_ticks_msec() + 5000
	while is_instance_valid(title) and Time.get_ticks_msec() < deadline:
		await _wait(0.1)
	await _wait(0.8)
	_hud_layer.visible = true

	# Generate the real island first: the village square houses come from the generated world, so the
	# village day/night overviews and the gameplay HUD shot are all staged on the real run world.
	_hud_layer.visible = false
	_director.set_sandbox(true)
	GameEvents.world_seed_ready.emit(1337, [] as Array[int])
	deadline = Time.get_ticks_msec() + 45000
	while Time.get_ticks_msec() < deadline:
		if _world.is_generated() and _director.is_running():
			break
		await _wait(0.1)
	await _wait(2.6)
	if _env != null:
		_env.snap_to("golden")
		_env.hold_hour(DAY_HOUR)

	# 06 VILLAGE DAY + 07 VILLAGE NIGHT — clean overview camera, HUD hidden, hero parked out of frame so
	# proximity-only zone rings stay hidden.
	_cam = Camera3D.new()
	_cam.name = "GritCompareCamera"
	_cam.fov = 62.0
	_cam.near = 0.1
	_cam.far = 2600.0
	_cam.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	_main.add_child(_cam)
	_cam.make_current()
	_cam.look_at_from_position(VILLAGE_CAM_POS, VILLAGE_CAM_LOOK, Vector3.UP)
	_hero.recall_to(Vector3(-34.0, 28.0, 34.0))
	_hero.set_physics_process(false)
	await _wait(1.1)
	await _shot(dir_path, "06_village_day")
	if _env != null:
		_env.hold_hour(NIGHT_HOUR)
	await _wait(1.1)
	await _shot(dir_path, "07_village_night")
	if _env != null:
		_env.hold_hour(GAMEPLAY_HOUR)
	_hero.set_physics_process(true)

	# 04 GAMEPLAY HUD — minimal HUD (health / shield / energy / compass), Petrel hovering above the wilds.
	_hud_layer.visible = true
	if _cam != null and is_instance_valid(_cam):
		_cam.queue_free()
	_cam = null
	var spots: Array[Vector3] = _world.get_spawn_points(1, 6)
	var at: Vector3 = spots[0] if not spots.is_empty() else Vector3(70.0, 0.0, 50.0)
	var ground_y: float = _world.get_terrain_height_at(at)
	_hero.recall_to(Vector3(at.x, ground_y + 8.5, at.z))
	_hero.repair_full()
	_fill_bars(_hero)
	_hero.set_state(GameTypes.MovementState.HOVER)
	# Clear the stale on-floor flag left by ground movement so HOVER survives the next physics tick.
	_hero.velocity = Vector3(0.0, 4.0, 0.0)
	_hero.get_camera_rig().set_yaw(0.35)
	_hero.get_camera_rig().activate()
	await _wait(1.6)
	_fill_bars(_hero)
	_hide_ult_alert()
	await _wait(0.1)
	_hide_ult_alert()
	print("GRIT_COMPARE hud hero_pos=%s cam=%s state=%d" % [str(_hero.global_position), str(get_viewport().get_camera_3d().global_position if get_viewport().get_camera_3d() != null else Vector3.INF), _hero.get_movement_state()])
	await _shot(dir_path, "04_hud_gameplay")

	# 03 TWEAK WORLD + 05 PETREL FLIGHT/COMBAT — enter Tweak World (flat grid arena) and frame clean shots.
	_main.call("enter_sandbox")
	deadline = Time.get_ticks_msec() + 12000
	while Time.get_ticks_msec() < deadline:
		if get_tree().get_first_node_in_group("sandbox_mode") != null and _world.is_sandbox_flat() and _director.is_sandbox():
			break
		await _wait(0.1)
	await _wait(1.2)
	if _env != null:
		_env.snap_to("golden")
		_env.hold_hour(GAMEPLAY_HOUR)
	_hero = _net.get_local_hero() as PetrelHero if _net != null else _hero

	# 03: clean flat grid arena, Petrel standing on the architectural grid floor, panel collapsed (TWEAK edge button).
	if _hero != null:
		_hero.recall_to(Vector3(0.0, 0.25, 0.0))
		_hero.repair_full()
		_fill_bars(_hero)
		_hero.set("_facing", PI)
		_hero.set_state(GameTypes.MovementState.GROUNDED)
	await _wait(0.7)
	_make_cam(Vector3(3.4, 2.55, -5.6), Vector3(0.0, 1.0, 0.1), 52.0)
	await _wait(0.3)
	_fill_bars(_hero)
	_hide_ult_alert()
	await _shot(dir_path, "03_tweak_world")

	# 05: Petrel HOVER firing the continuous palm Repulsor blast (boot thruster cones + muzzle glow + layered beam).
	if _hero != null:
		var hover_at: Vector3 = Vector3(0.0, 5.8, 6.0)
		_hero.recall_to(hover_at)
		_hero.repair_full()
		_fill_bars(_hero)
		_hero.set_state(GameTypes.MovementState.HOVER)
		_hero.velocity = Vector3(0.0, 4.0, 0.0)
		_hero.get_camera_rig().set_yaw(0.0)
		_hero.get_camera_rig().activate()
		await _wait(0.6)
		_fill_bars(_hero)
		_make_cam(hover_at + Vector3(4.6, 1.25, -3.6), hover_at + Vector3(-0.2, 0.95, -1.3), 44.0)
		await _wait(0.35)
		_hide_ult_alert()
		var combat: HeroCombat = _hero.get_combat()
		if combat != null:
			combat.fire_repulsor()
		await _wait(0.3)
		var state_name: String = str(_hero.get_movement_state())
		var channelling: bool = combat != null and combat.is_repulsor_channelling()
		var view: Camera3D = get_viewport().get_camera_3d()
		print("GRIT_COMPARE petrel state=%s repulsor_channelling=%s tier=%d hero_pos=%s cam=%s" % [state_name, str(channelling), _hero.get_origin_tier(), str(_hero.global_position), str(view.global_position if view != null else Vector3.INF)])
		_hide_ult_alert()
		await _shot(dir_path, "05_petrel_flight_combat")
		await _wait(0.15)
	print("GRIT_COMPARE PASS %s complete" % subdir)


func _hide_ult_alert() -> void:
	if _hud == null:
		return
	var alert: Variant = _hud.get("_ult_alert")
	if alert is Control:
		(alert as Control).visible = false


func _make_cam(pos: Vector3, look_at: Vector3, fov: float) -> void:
	if _cam == null or not is_instance_valid(_cam):
		_cam = Camera3D.new()
		_cam.name = "GritCompareCamera"
		_cam.near = 0.1
		_cam.far = 2600.0
		_cam.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
		_main.add_child(_cam)
	_cam.fov = fov
	_cam.make_current()
	_cam.look_at_from_position(pos, look_at, Vector3.UP)


func _fill_bars(hero: PetrelHero) -> void:
	if hero == null or not is_instance_valid(hero):
		return
	var combat: HeroCombat = hero.get_combat()
	if combat == null:
		return
	combat.shield = HeroCombat.SHIELD_MAX
	combat.energy = combat.energy_cap()
	combat.heat = 0.0


# --- Comparison contact sheets --------------------------------------------------------------------

func _pair_complete(subdir: String) -> bool:
	for stem: String in SHOT_FILES:
		if not FileAccess.file_exists(_out.path_join(subdir).path_join(stem)):
			return false
	return true


func _load_frame(subdir: String, index: int) -> Image:
	var path: String = _out.path_join(subdir).path_join(SHOT_FILES[index])
	if not FileAccess.file_exists(path):
		return null
	return Image.load_from_file(path)


func _tile_image(src: Image, tile: Vector2i) -> Image:
	var sw: int = src.get_width()
	var sh: int = src.get_height()
	var target_aspect: float = float(tile.x) / float(tile.y)
	var crop_w: int = sw
	var crop_h: int = sh
	if float(sw) / float(sh) > target_aspect:
		crop_w = int(round(float(sh) * target_aspect))
	elif float(sw) / float(sh) < target_aspect:
		crop_h = int(round(float(sw) / target_aspect))
	var ox: int = int((sw - crop_w) * 0.5)
	var oy: int = int((sh - crop_h) * 0.5)
	var out: Image = src.get_region(Rect2i(ox, oy, crop_w, crop_h))
	out.resize(tile.x, tile.y, Image.INTERPOLATE_LANCZOS)
	return out


func _label(parent: Control, text: String, pos: Vector2, box: Vector2, points: int, color: Color, align: HorizontalAlignment = HORIZONTAL_ALIGNMENT_LEFT) -> Label:
	var lbl: Label = Label.new()
	lbl.text = text
	lbl.position = pos
	lbl.size = box
	lbl.horizontal_alignment = align
	lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	lbl.mouse_filter = Control.MOUSE_FILTER_IGNORE
	lbl.add_theme_font_size_override("font_size", points)
	lbl.add_theme_color_override("font_color", color)
	lbl.clip_text = true
	parent.add_child(lbl)
	return lbl


func _stitch() -> void:
	print("GRIT_COMPARE stitch start out=%s" % _out)
	var full_rows: Array[int] = [0, 1, 2, 3, 4, 5, 6]
	var ui_rows: Array[int] = [0, 1, 2, 3]
	var world_rows: Array[int] = [4, 5, 6]
	await _compose_sheet(full_rows, TILE_FULL, false, SHEET_FULL)
	await _compose_sheet(ui_rows, TILE_SPLIT, true, SHEET_UI)
	await _compose_sheet(world_rows, TILE_SPLIT, true, SHEET_WORLD)


func _compose_sheet(indices: Array[int], tile: Vector2i, with_titles: bool, file_name: String) -> void:
	var before_cols: Color = Color(0.96, 0.72, 0.36)
	var after_cols: Color = Color(0.56, 0.80, 0.90)
	var header_h: int = 34 if with_titles else 0
	var row_title_h: int = 26 if with_titles else 0
	var width: int = tile.x * 2
	var height: int = header_h + indices.size() * (row_title_h + tile.y)

	var vp: SubViewport = SubViewport.new()
	vp.name = "SheetViewport"
	vp.size = Vector2i(width, height)
	vp.transparent_bg = false
	vp.disable_3d = true
	vp.gui_disable_input = true
	vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	add_child(vp)
	var root: Control = Control.new()
	root.position = Vector2.ZERO
	root.size = Vector2(float(width), float(height))
	vp.add_child(root)
	var bg: ColorRect = ColorRect.new()
	bg.position = Vector2.ZERO
	bg.size = Vector2(float(width), float(height))
	bg.color = Color(0.045, 0.055, 0.068)
	root.add_child(bg)

	if with_titles:
		_label(root, "BEFORE  ·  grit_palette.enabled = false", Vector2(0, 0), Vector2(float(tile.x), float(header_h)), 16, before_cols, HORIZONTAL_ALIGNMENT_CENTER)
		_label(root, "AFTER  ·  grit_palette.enabled = true", Vector2(float(tile.x), 0), Vector2(float(tile.x), float(header_h)), 16, after_cols, HORIZONTAL_ALIGNMENT_CENTER)
		var mid: ColorRect = ColorRect.new()
		mid.position = Vector2(float(tile.x) - 1.0, 4.0)
		mid.size = Vector2(2.0, float(header_h) - 8.0)
		mid.color = Color(1, 1, 1, 0.16)
		root.add_child(mid)

	for row: int in indices.size():
		var idx: int = indices[row]
		var y: int = header_h + row * (row_title_h + tile.y)
		if with_titles:
			var strip: ColorRect = ColorRect.new()
			strip.position = Vector2(0.0, float(y))
			strip.size = Vector2(float(width), float(row_title_h))
			strip.color = Color(0.085, 0.098, 0.118)
			root.add_child(strip)
			_label(root, SHOT_TITLES[idx], Vector2(10.0, float(y)), Vector2(float(width) - 20.0, float(row_title_h)), 15, Color(0.88, 0.86, 0.80))
		var tile_y: int = y + row_title_h
		for col: int in 2:
			var subdir: String = "before" if col == 0 else "after"
			var src: Image = _load_frame(subdir, idx)
			if src == null:
				_failed = true
				push_error("grit_compare: missing %s/%s" % [subdir, SHOT_FILES[idx]])
				continue
			var fitted: Image = _tile_image(src, tile)
			var tex: ImageTexture = ImageTexture.create_from_image(fitted)
			var rect: TextureRect = TextureRect.new()
			rect.texture = tex
			rect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
			rect.stretch_mode = TextureRect.STRETCH_SCALE
			rect.position = Vector2(float(col * tile.x), float(tile_y))
			rect.size = Vector2(float(tile.x), float(tile.y))
			rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
			root.add_child(rect)
			if not with_titles:
				var badge: ColorRect = ColorRect.new()
				badge.position = Vector2(float(col * tile.x) + 8.0, float(tile_y) + 8.0)
				badge.size = Vector2(74.0, 22.0)
				badge.color = Color(0.02, 0.025, 0.035, 0.72)
				root.add_child(badge)
				_label(root, "BEFORE" if col == 0 else "AFTER", badge.position, badge.size, 12, before_cols if col == 0 else after_cols, HORIZONTAL_ALIGNMENT_CENTER)
			# Hairline divider between BEFORE and AFTER columns.
			if col == 1 and not with_titles:
				var line: ColorRect = ColorRect.new()
				line.position = Vector2(float(tile.x) - 1.0, float(tile_y))
				line.size = Vector2(2.0, float(tile.y))
				line.color = Color(1, 1, 1, 0.14)
				root.add_child(line)

	await get_tree().process_frame
	await get_tree().process_frame
	await RenderingServer.frame_post_draw
	var sheet: Image = vp.get_texture().get_image()
	if sheet == null:
		_failed = true
		push_error("grit_compare: sheet viewport image was null for %s" % file_name)
	else:
		var path: String = _out.path_join(file_name)
		var err: Error = sheet.save_png(path)
		if err != OK:
			_failed = true
			push_error("grit_compare: could not save %s (%s)" % [path, error_string(err)])
		print("GRIT_COMPARE SHEET %s path=%s size=%dx%d err=%d bytes=%d" % [file_name, path, sheet.get_width(), sheet.get_height(), int(err), sheet.get_data().size()])
	remove_child(vp)
	vp.queue_free()

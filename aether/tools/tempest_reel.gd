extends Node3D

## Dev tool for the Tempest pass: boots the real flat Sandbox arena with Tempest and a real enemy pack, drives the
## hero only through the unified input actions (LMB / RMB / Q / E / X / jump / movement), and saves PNG frames plus
## a per-shot contact strip (640x360 cells, up to 4 per row) built in-engine with Image.blit_rect.
##
## Usage (never headless for renders):
##   XDG_DATA_HOME=$(mktemp -d) GDQ_CLASS=gpu-light GDQ_PAUSABLE=1 gdq --path aether --resolution 1280x720 \
##     res://tools/tempest_reel.tscn -- [--shots a,b] [--out build/review/tempest]
##     [--cam game|side|front|close|flight_close|flight_rear|flight_side]
##     [--hour 17.6 | --dusk] [--tier 0|1|2] [--grit] [--hud]
##
## Shots (default all, run in this order):
##   gear_idle_front, gear_idle_back, face_close, run_back,
##   flight_hover, flight_strafe, flight_bank, flight_climb_dive, flight_cruise, flight_boost, flight_brake,
##   lmb_1, lmb_2, lmb_3, rmb_out, rmb_hit, rmb_return, rmb_recall,
##   q_windup, q_chain, e_leap, e_crater, x_windup, x_slam, x_active, odin_close, x_expire, lobby_stand
##
## Single-frame shots save <shot>.png; sequence shots save <shot>_00.png ..; every shot gets <shot>_strip.png.

const ALL_SHOTS: Array[String] = [
	"gear_idle_front", "gear_idle_back", "face_close", "run_back",
	"flight_hover", "flight_strafe", "flight_bank", "flight_climb_dive", "flight_cruise", "flight_boost", "flight_brake",
	"lmb_1", "lmb_2", "lmb_3", "rmb_out", "rmb_hit", "rmb_return", "rmb_recall",
	"q_windup", "q_chain", "e_leap", "e_crater", "x_windup", "x_slam", "x_active", "odin_close", "x_expire",
	"lobby_stand",
]
const CAM_MODES: Array[String] = [
	"game", "side", "front", "close", "flight_close", "flight_rear", "flight_side",
]
const HERO_INDEX: int = 1
const HOME: Vector3 = Vector3(0.0, 0.25, 0.0)
const CELL: Vector2i = Vector2i(640, 360)
const PACK_INFLATED_HP: float = 20000.0
## [gimmick, biome, x, z] relative to the hero on the flat arena floor (hero faces -Z).
const PACK: Array[Dictionary] = [
	{"gimmick": GameTypes.EnemyGimmickType.STANDARD, "biome": GameTypes.BiomeType.SUNLIT_WILDS, "x": -0.35, "z": -3.45},
	{"gimmick": GameTypes.EnemyGimmickType.STANDARD, "biome": GameTypes.BiomeType.SUNLIT_WILDS, "x": 0.55, "z": -4.15},
	{"gimmick": GameTypes.EnemyGimmickType.STANDARD, "biome": GameTypes.BiomeType.SUNLIT_WILDS, "x": -1.25, "z": -4.35},
	{"gimmick": GameTypes.EnemyGimmickType.BILE_TICK, "biome": GameTypes.BiomeType.BASALT_CANYONS, "x": -2.55, "z": -5.25},
	{"gimmick": GameTypes.EnemyGimmickType.RIFT_LEECH_JUGGERNAUT, "biome": GameTypes.BiomeType.ASH_RIFT, "x": -0.45, "z": -6.15},
	{"gimmick": GameTypes.EnemyGimmickType.SIEGE_BREACHER, "biome": GameTypes.BiomeType.BASALT_CANYONS, "x": -2.20, "z": -6.85},
]
const ACTION_NAMES: Array[String] = [
	"move_forward", "move_back", "move_left", "move_right", "jump_ascend", "jet_boost", "descend_crouch",
	"air_brake_roll", "fire_repulsor", "fire_missiles", "special_q", "special_e", "ultimate_x", "interact_f", "squad_ping",
]

var _out: String = ""
var _cam_arg: String = "game"
var _tier: int = 2
var _grit: bool = false
var _show_hud: bool = false
var _hour: float = -1.0
var _verbose: bool = false
var _wanted: Array[String] = []

var _main: Node
var _sandbox: Node
var _net: NetManager
var _director: RunDirector
var _world: WorldGenerator
var _env: EnvironmentController
var _hero: TempestHero
var _combat: HeroCombat
var _free_cam: Camera3D
var _cam_mode: String = "game"
var _stage_fwd: Vector3 = Vector3(0.0, 0.0, -1.0)
var _stage_right: Vector3 = Vector3(1.0, 0.0, 0.0)

var _pack: Array[EnemyBase] = []
var _pack_base_hp: Dictionary = {}
var _pack_inflated: bool = false
var _saved: int = 0
var _failed: int = 0
var _mesh_baseline: Array[String] = []
var _x_slam_time: float = -1.0
var _x_press_time: float = -1.0
var _q_done_time: float = 0.0
var _odinforce_seen: bool = false
var _last_attack: float = -100.0
var _last_rmb_throw: float = -100.0
var _fx_cleared: bool = false


func _ready() -> void:
	_parse_args()
	var mk: Error = DirAccess.make_dir_recursive_absolute(_out)
	if mk != OK and mk != ERR_ALREADY_EXISTS:
		push_error("TEMPEST REEL: cannot create out dir %s (err %d)" % [_out, int(mk)])
	_run.call_deferred()


func _parse_args() -> void:
	var args: PackedStringArray = OS.get_cmdline_user_args()
	var out_arg: String = "build/review/tempest"
	var shots_arg: String = ""
	for i: int in args.size():
		var a: String = args[i]
		var nxt: String = args[i + 1] if i + 1 < args.size() else ""
		if a == "--out" and not nxt.is_empty():
			out_arg = nxt
		elif a.begins_with("--out="):
			out_arg = a.substr(6)
		elif a == "--shots" and not nxt.is_empty():
			shots_arg = nxt
		elif a.begins_with("--shots="):
			shots_arg = a.substr(8)
		elif a == "--cam" and not nxt.is_empty():
			_cam_arg = nxt
		elif a.begins_with("--cam="):
			_cam_arg = a.substr(6)
		elif a == "--hour" and not nxt.is_empty():
			_hour = float(nxt)
		elif a.begins_with("--hour="):
			_hour = float(a.substr(7))
		elif a == "--tier" and not nxt.is_empty():
			_tier = clampi(int(nxt), 0, 2)
		elif a.begins_with("--tier="):
			_tier = clampi(int(a.substr(7)), 0, 2)
		elif a == "--grit":
			_grit = true
		elif a == "--hud":
			_show_hud = true
		elif a == "--dusk":
			_hour = 18.7
		elif a == "--verbose":
			_verbose = true
	if not CAM_MODES.has(_cam_arg):
		_cam_arg = "game"
	if not out_arg.is_absolute_path():
		var root: String = ProjectSettings.globalize_path("res://")
		if not root.ends_with("/"):
			root += "/"
		out_arg = root.path_join("..").path_join(out_arg).simplify_path()
	_out = out_arg
	if shots_arg.is_empty():
		_wanted = ALL_SHOTS.duplicate()
	else:
		for raw: String in shots_arg.split(","):
			var name: String = raw.strip_edges()
			if not name.is_empty() and ALL_SHOTS.has(name) and not _wanted.has(name):
				_wanted.append(name)
	# Always stage in canonical order, so gear shots come before any combat leaves decals behind.
	var ordered: Array[String] = []
	for canonical: String in ALL_SHOTS:
		if _wanted.has(canonical):
			ordered.append(canonical)
	_wanted = ordered


func _has_shot(name: String) -> bool:
	return _wanted.has(name)


func _now() -> float:
	return float(Time.get_ticks_msec()) / 1000.0


func _wait(seconds: float) -> void:
	await get_tree().create_timer(seconds).timeout


func _wait_until(cond: Callable, timeout_s: float, use_physics: bool = false) -> bool:
	var deadline: float = _now() + timeout_s
	while _now() < deadline:
		if bool(cond.call()):
			return true
		if use_physics:
			await get_tree().physics_frame
		else:
			await get_tree().process_frame
	return bool(cond.call())


func _wait_elapsed(t0: float, target: float, timeout_s: float = 12.0) -> void:
	var end: float = t0 + maxf(target, timeout_s if target > timeout_s else target + 0.5)
	while _now() - t0 < target and _now() < end:
		await get_tree().process_frame


# --- Boot & staging ------------------------------------------------------------------------------

func _run() -> void:
	if DisplayServer.get_name() == "headless":
		print("TEMPEST REEL needs a window (not headless)")
		get_tree().quit(1)
		return
	if _grit:
		GritConfig.set_override("grit_palette.enabled", true)
	var packed: PackedScene = load("res://scenes/main.tscn") as PackedScene
	if packed == null:
		print("TEMPEST REEL boot failed: no main scene")
		_finish(1)
		return
	_main = packed.instantiate()
	add_child(_main)
	await _wait(0.55)
	_free_cam = Camera3D.new()
	_free_cam.name = "TempestReelCamera"
	_free_cam.near = 0.05
	_free_cam.far = 2600.0
	_free_cam.fov = 40.0
	_free_cam.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	add_child(_free_cam)
	if not _main.has_method("enter_sandbox"):
		print("TEMPEST REEL boot failed: main has no enter_sandbox()")
		_finish(1)
		return
	_net = get_tree().get_first_node_in_group("net_manager") as NetManager
	_director = get_tree().get_first_node_in_group("run_director") as RunDirector
	_world = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
	_env = get_tree().get_first_node_in_group("environment_controller") as EnvironmentController
	if _has_shot("lobby_stand"):
		await _capture_lobby_stand()
	if _wanted.size() == 1 and _has_shot("lobby_stand"):
		_finish(0)
		return
	_main.call("enter_sandbox")
	var lobby: LobbyController = get_tree().get_first_node_in_group("lobby_controller") as LobbyController
	var booted: bool = await _wait_until(func() -> bool:
		return get_tree().get_first_node_in_group("sandbox_mode") != null \
			and _net != null and _net.get_local_hero() != null \
			and _world != null and _world.is_sandbox_flat() \
			and _director != null and _director.is_sandbox() \
			and lobby != null and not lobby.visible
	, 10.0)
	if not booted:
		print("TEMPEST REEL boot failed: sandbox never came up")
		_finish(1)
		return
	_sandbox = get_tree().get_first_node_in_group("sandbox_mode") as Node
	await get_tree().process_frame
	# Tempest is hero 1. Switch instantly through the sandbox the way the panel does.
	_sandbox.call("switch_hero", HERO_INDEX)
	var hero_ok: bool = await _wait_until(func() -> bool:
		return _net.get_local_hero() is TempestHero
	, 3.0)
	if not hero_ok:
		print("TEMPEST REEL boot failed: Tempest never spawned")
		_finish(1)
		return
	_hero = _net.get_local_hero() as TempestHero
	_combat = _hero.get_combat()
	print("TEMPEST REEL sandbox up t=%.2f" % _now())
	_hero.set_origin_tier(_tier)
	_sandbox.call("set_god_mode", true)
	_sandbox.call("set_auto_level", false)
	_sandbox.call("set_damage_numbers", false)
	_hide_dev_ui()
	await get_tree().process_frame
	_hide_dev_ui()
	if _env != null:
		# Clear weather (no rain on stills) while keeping the hour, or the requested one.
		var use_hour: float = _hour if _hour >= 0.0 else _env.get_hour()
		_env.snap_to("golden")
		if use_hour >= 0.0:
			_env.hold_hour(use_hour)
		# Weather off: hide the rain/snow emitters now (the ambient motes carry preprocess 6 and stay).
		for c: Node in _env.get_children():
			if c is GPUParticles3D:
				var gp: GPUParticles3D = c as GPUParticles3D
				if gp.preprocess <= 1.0:
					gp.emitting = false
					gp.visible = false
		await _wait(0.12)
	else:
		await _wait(0.15)
	await _reset_hero()
	_mesh_baseline = _visible_hero_meshes()
	# Warm StormFx once so the first combat hit does not pay the shader compile hitch inside a strip.
	StormFx.warm(self)
	await _wait(0.12)
	print("TEMPEST REEL boot ok hero=%s tier=%d energy_cap=%.0f shots=%d out=%s cam=%s grit=%s hour=%.2f" % [
		_hero.get_kit().display_name, _hero.get_origin_tier(), _combat.energy_cap(), _wanted.size(), _out, _cam_arg, str(_grit), _env.get_hour() if _env != null else -1.0])
	print("TEMPEST REEL hero socket head=%s height_check=%.2f" % [str(_head_pos(_hero.global_position)), _head_pos(_hero.global_position).y - _hero.global_position.y])
	await _run_shots()
	_release_all()
	await _wait(0.1)
	_finish(0 if _failed == 0 else 1)


func _capture_lobby_stand() -> void:
	# The real front-end lobby (StarterCompound) is already built at boot: frame Tempest's armory bay stand the
	# same way TitleScreen's Home Hub camera does, with the UI layers hidden.
	print("TEMPEST REEL shot lobby_stand t=%.2f" % _now())
	_hide_dev_ui()
	var lobby: LobbyController = get_tree().get_first_node_in_group("lobby_controller") as LobbyController
	if lobby == null or lobby.get_armory_bay_count() <= HERO_INDEX:
		print("TEMPEST REEL FAIL lobby_stand: lobby controller or bay missing")
		_failed += 1
		return
	await get_tree().process_frame
	_hide_dev_ui()
	if _env != null and _hour >= 0.0:
		_env.hold_hour(_hour)
	var bay: Vector3 = lobby.get_armory_bay_position(HERO_INDEX)
	_cam_mode = "game"
	_free_cam.current = false
	_free_cam.fov = 44.0
	_free_cam.make_current()
	_free_cam.look_at_from_position(bay + Vector3(-0.95, 1.86, 3.95), bay + Vector3(0.0, 0.86, 0.0), Vector3.UP)
	await _wait(0.5)
	await _save_single("lobby_stand")


func _finish(code: int) -> void:
	_release_all()
	print("TEMPEST REEL saved=%d failed=%d" % [_saved, _failed])
	get_tree().quit(code)


func _hide_dev_ui() -> void:
	if not _show_hud:
		var layers: Array[Node] = get_tree().root.find_children("*", "CanvasLayer", true, false)
		for node: Node in layers:
			if node is CanvasLayer:
				(node as CanvasLayer).visible = false
	for node2: Node in get_tree().get_nodes_in_group("jarvis_wingman"):
		if node2 is Node3D:
			(node2 as Node3D).set_process(false)
			(node2 as Node3D).set_physics_process(false)
			(node2 as Node3D).visible = false
			for sub: Node in node2.find_children("*", "MeshInstance3D", true, false):
				(sub as MeshInstance3D).visible = false
			for sub2: Node in node2.find_children("*", "Trail3D", true, false):
				(sub2 as Node3D).visible = false
	if _sandbox != null and _sandbox.has_method("get_panel"):
		var panel: Variant = _sandbox.call("get_panel")
		if panel is CanvasLayer:
			(panel as CanvasLayer).visible = false
		elif panel is CanvasItem:
			(panel as CanvasItem).visible = false


func _run_shots() -> void:
	var lmb_done: bool = false
	var q_done: bool = false
	var e_done: bool = false
	var x_done: bool = false
	for name: String in _wanted:
		if name == "lobby_stand":
			continue
		print("TEMPEST REEL shot %s t=%.2f" % [name, _now()])
		match name:
			"lmb_1", "lmb_2", "lmb_3":
				if not lmb_done:
					lmb_done = true
					await _run_lmb_group()
			"q_windup", "q_chain":
				if not q_done:
					q_done = true
					await _run_q_group()
			"e_leap", "e_crater":
				if not e_done:
					e_done = true
					await _run_e_group()
			"x_windup", "x_slam", "x_active", "odin_close", "x_expire":
				if not x_done:
					x_done = true
					await _run_x_group()
			"gear_idle_front":
				await _shot_gear("gear_idle_front", "front_clean")
			"gear_idle_back":
				await _shot_gear("gear_idle_back", "back_clean")
			"face_close":
				await _shot_gear("face_close", "face")
			"run_back":
				await _shot_run_back()
			"flight_hover":
				await _shot_flight_hover()
			"flight_strafe":
				await _shot_flight_strafe()
			"flight_bank":
				await _shot_flight_bank()
			"flight_climb_dive":
				await _shot_flight_climb_dive()
			"flight_cruise":
				await _shot_flight_cruise()
			"flight_boost":
				await _shot_flight_boost()
			"flight_brake":
				await _shot_flight_brake()
			"rmb_out":
				await _shot_rmb("rmb_out")
			"rmb_hit":
				await _shot_rmb("rmb_hit")
			"rmb_return":
				await _shot_rmb("rmb_return")
			"rmb_recall":
				await _shot_rmb("rmb_recall")


# --- Camera --------------------------------------------------------------------------------------

func _apply_cam(mode: String) -> void:
	_cam_mode = mode
	if _free_cam == null or _hero == null:
		return
	if mode == "game":
		_free_cam.current = false
		_hero.get_camera_rig().activate()
	else:
		var fov: float = 40.0
		if mode == "face":
			fov = 33.0
		elif mode == "odin_close":
			fov = 34.0
		elif mode == "close":
			fov = 50.0
		_free_cam.fov = fov
		_free_cam.make_current()
		_update_free_cam()


func _set_cam(mode: String) -> void:
	_apply_cam(mode)
	await get_tree().process_frame


func _head_pos(p: Vector3) -> Vector3:
	if _hero != null and is_instance_valid(_hero):
		var anim: HeroRigAnimator = _hero.get_animator()
		if anim != null and anim.has_method("get_socket"):
			var sock: Node3D = anim.get_socket("head_visor") as Node3D
			if sock != null and is_instance_valid(sock):
				return sock.global_position + Vector3.UP * 0.08
	return p + Vector3.UP * 1.62


func _process(_delta: float) -> void:
	if _free_cam == null or _hero == null or not is_instance_valid(_hero):
		return
	if _cam_mode == "game" or not _free_cam.current:
		return
	_update_free_cam()


func _update_free_cam() -> void:
	if _hero == null or not is_instance_valid(_hero):
		return
	var p: Vector3 = _hero.get_global_transform_interpolated().origin
	var f: Vector3 = _stage_fwd
	var r: Vector3 = _stage_right
	if _cam_mode.begins_with("flight_"):
		# Flight modes orbit relative to where Tempest is actually facing (his flight yaw is the camera rig yaw:
		# forward = (-sin yaw, 0, -cos yaw), right = (cos yaw, 0, -sin yaw)), so banks and turns stay framed.
		var flight_yaw: float = _hero.get_camera_rig().get_yaw()
		f = Vector3(-sin(flight_yaw), 0.0, -cos(flight_yaw))
		r = Vector3(cos(flight_yaw), 0.0, -sin(flight_yaw))
	var up: Vector3 = Vector3.UP
	var pos: Vector3
	var tgt: Vector3
	match _cam_mode:
		"front_clean":
			pos = p + f * 3.55 + r * 1.0 + up * 1.50
			tgt = p + up * 1.02
		"back_clean":
			pos = p - f * 3.55 + r * 1.05 + up * 1.55
			tgt = p + up * 1.02
		"front":
			pos = p + f * 3.6 + r * 4.8 + up * 1.68
			tgt = p + up * 1.02
		"side":
			pos = p + r * 6.3 - f * 0.5 + up * 1.58
			tgt = p + f * 1.2 + up * 1.02
		"side_tight":
			pos = p + r * 4.15 - f * 0.35 + up * 1.64
			tgt = p + f * 0.25 + up * 1.55
		"close":
			pos = p + f * 2.80 + r * 1.05 + up * 1.55
			tgt = p + up * 1.15
		"face":
			var head: Vector3 = _head_pos(p)
			pos = head + f * 2.05 - r * 0.90 + up * 0.10
			tgt = head + up * 0.05
		"odin_close":
			var head2: Vector3 = _head_pos(p)
			pos = head2 + f * 1.65 - r * 0.92 + up * 0.08
			tgt = head2 + up * 0.02
		"run_back":
			pos = p - f * 3.6 + r * 0.9 + up * 1.60
			tgt = p + up * 1.02
		"flight_close":
			# Close 3/4 front-side tracking camera (~4.1 m) from Tempest's left so the huge axe in his right hand
			# sits on the far side of his torso instead of blocking it; hero + axe + cape stay readable.
			pos = p + f * 3.75 - r * 1.65 + up * 1.45
			tgt = p + up * 1.04
		"flight_rear":
			# Rear-3/4 tracking camera for cruise banking.
			pos = p - f * 3.95 + r * 1.75 + up * 1.70
			tgt = p + f * 0.45 + up * 1.05
		"flight_side":
			# Side-3/4 tracking camera for climb/dive silhouettes.
			pos = p + r * 4.05 - f * 0.95 + up * 1.45
			tgt = p + f * 0.10 + up * 1.04
		_:
			return
	_free_cam.global_position = pos
	_free_cam.look_at(tgt, up)


# --- Capture & strips ----------------------------------------------------------------------------

func _grab() -> Image:
	await RenderingServer.frame_post_draw
	var img: Image = get_viewport().get_texture().get_image()
	if img != null and _free_cam != null and _free_cam.current and _hero != null and _cam_mode != "game":
		# Re-apply after the frame in case the hero moved during it.
		_update_free_cam()
	return img


func _fit_cell(src: Image) -> Image:
	var sw: int = src.get_width()
	var sh: int = src.get_height()
	var cw: int = sw
	var ch: int = sh
	if float(sw) / float(sh) > 16.0 / 9.0:
		cw = int(round(float(sh) * 16.0 / 9.0))
	elif float(sw) / float(sh) < 16.0 / 9.0:
		ch = int(round(float(sw) * 9.0 / 16.0))
	var tile: Image = src.get_region(Rect2i((sw - cw) / 2, (sh - ch) / 2, cw, ch))
	tile.resize(CELL.x, CELL.y, Image.INTERPOLATE_LANCZOS)
	return tile


func _save_strip(shot: String, images: Array[Image]) -> void:
	if images.is_empty():
		return
	var cols: int = mini(4, images.size())
	var rows: int = int(ceil(float(images.size()) / 4.0))
	var sheet: Image = Image.create(CELL.x * cols, CELL.y * rows, false, images[0].get_format())
	for i: int in images.size():
		var tile: Image = _fit_cell(images[i])
		var at: Vector2i = Vector2i((i % 4) * CELL.x, int(floor(float(i) / 4.0)) * CELL.y)
		sheet.blit_rect(tile, Rect2i(Vector2i.ZERO, CELL), at)
	var path: String = _out.path_join("%s_strip.png" % shot)
	var err: Error = sheet.save_png(path)
	if err != OK:
		push_error("TEMPEST REEL: strip save failed %s (%s)" % [path, error_string(err)])
	print("TEMPEST REEL strip %s frames=%d size=%dx%d err=%d" % [path, images.size(), sheet.get_width(), sheet.get_height(), int(err)])


func _save_single(shot: String) -> bool:
	var img: Image = await _grab()
	if img == null:
		print("TEMPEST REEL FAIL %s (empty viewport image)" % shot)
		_failed += 1
		return false
	var path: String = _out.path_join("%s.png" % shot)
	var err: Error = img.save_png(path)
	if err != OK:
		print("TEMPEST REEL FAIL %s (%s)" % [path, error_string(err)])
		_failed += 1
		return false
	_save_strip(shot, [img])
	_saved += 1
	print("TEMPEST REEL image %s size=%dx%d" % [path, img.get_width(), img.get_height()])
	return true


func _save_frames(shot: String, images: Array[Image], times: Array[float]) -> bool:
	if images.is_empty():
		print("TEMPEST REEL FAIL %s (no frames)" % shot)
		_failed += 1
		return false
	var ok: bool = true
	for i: int in images.size():
		var path: String = _out.path_join("%s_%02d.png" % [shot, i])
		var err: Error = images[i].save_png(path)
		if err != OK:
			print("TEMPEST REEL FAIL %s (%s)" % [path, error_string(err)])
			ok = false
		else:
			var t: float = times[i] if i < times.size() else 0.0
			print("TEMPEST REEL image %s t=%.2f" % [path, t])
	_save_strip(shot, images)
	if ok:
		_saved += 1
	else:
		_failed += 1
	return ok


# --- Input & combat helpers ----------------------------------------------------------------------

func _release_all() -> void:
	for a: String in ACTION_NAMES:
		if Input.is_action_pressed(a):
			Input.action_release(a)


func _auto_release(action: String, delay: float) -> void:
	await _wait(delay)
	Input.action_release(action)


func _tap(action: String, hold: float = 0.05) -> void:
	Input.action_press(action)
	_auto_release(action, hold)
	await _wait(hold + 0.01)


func _cooldown(key: String) -> float:
	return float(_combat.cooldowns.get(key, 0.0)) if _combat != null else 0.0


func _zero_cooldowns() -> void:
	if _combat == null:
		return
	_combat.energy = _combat.energy_cap()
	_combat.heat = 0.0
	for key: String in _combat.cooldowns.keys():
		_combat.cooldowns[key] = 0.0


func _reset_hero() -> void:
	_release_all()
	if _hero == null or not is_instance_valid(_hero):
		return
	var p: Vector3 = _hero.global_position
	var at_home: bool = Vector2(p.x - HOME.x, p.z - HOME.z).length() < 0.5 and absf(p.y) < 0.7 and _hero.is_on_floor() and not _hero.is_flying()
	if at_home:
		_hero.get_camera_rig().set_yaw(0.0)
		_hero.face_aim(0.15)
		await _wait(0.035)
	else:
		await get_tree().physics_frame
		_hero.recall_to(HOME)
		_hero.get_camera_rig().set_yaw(0.0)
		_hero.face_aim(0.25)
		await _wait(0.05)
		await get_tree().physics_frame
	_hero.repair_full()
	_zero_cooldowns()


func _visible_hero_meshes() -> Array[String]:
	var out: Array[String] = []
	if _hero == null:
		return out
	for node: Node in _hero.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = node as MeshInstance3D
		if mi != null and mi.is_visible_in_tree():
			out.append(str(mi.get_path()))
	return out


func _new_hero_mesh_visible() -> bool:
	for n: String in _visible_hero_meshes():
		if not _mesh_baseline.has(n):
			return true
	return false


func _odinforce_left() -> Variant:
	if _combat == null:
		return null
	for m: String in ["get_odinforce_left", "get_odinforce_time", "get_odinforce_remaining", "odinforce_left_s"]:
		if _combat.has_method(m):
			var v: Variant = _combat.call(m)
			if v is float or v is int:
				return float(v)
	for p: String in ["odinforce_left", "_odinforce_left", "odinforce_time_left", "_odinforce_time_left", "odinforce_left_s", "_odinforce_left_s", "_odinforce_time", "odinforce_remaining", "_odinforce_remaining"]:
		var v2: Variant = _combat.get(p)
		if v2 is float or v2 is int:
			return float(v2)
	return null


func _odinforce_has_bool_api() -> bool:
	for m: String in ["is_odinforcing", "is_odinforce_active", "in_odinforce", "is_odinforce", "has_odinforce", "odinforce_active"]:
		if _combat != null and _combat.has_method(m):
			return true
	return false


func _odinforce_active() -> bool:
	if _combat == null:
		return false
	for m: String in ["is_odinforcing", "is_odinforce_active", "in_odinforce", "is_odinforce", "has_odinforce", "odinforce_active"]:
		if _combat.has_method(m):
			var v: Variant = _combat.call(m)
			if v is bool:
				return bool(v)
	var left: Variant = _odinforce_left()
	if left != null:
		return float(left) > 0.0
	if _new_hero_mesh_visible():
		return true
	if _combat.has_method("is_raging"):
		var r: Variant = _combat.call("is_raging")
		if r is bool and bool(r):
			return true
	return false


func _find_hammer() -> StormHammer:
	if _combat != null and _combat.has_method("get_hammer"):
		var h: Variant = _combat.call("get_hammer")
		if h is StormHammer and is_instance_valid(h):
			return h as StormHammer
	if _hero != null and is_instance_valid(_hero) and _hero.get_parent() != null:
		for c: Node in _hero.get_parent().get_children():
			if c is StormHammer and not c.is_queued_for_deletion():
				return c as StormHammer
	return null


func _dismiss_hammer() -> void:
	if _find_hammer() == null:
		return
	Input.action_press("fire_missiles")
	await _wait(0.2)
	Input.action_release("fire_missiles")
	await _wait_until(func() -> bool: return _find_hammer() == null, 0.8)
	var left: StormHammer = _find_hammer()
	if left != null and is_instance_valid(left):
		left.queue_free()
		var anim: HeroRigAnimator = _hero.get_animator()
		if anim != null and anim.has_method("set_hammer_in_hand"):
			anim.call("set_hammer_in_hand", true)
		await get_tree().process_frame


# --- Enemy pack ----------------------------------------------------------------------------------

func _pack_alive_count() -> int:
	var n: int = 0
	for foe: EnemyBase in _pack:
		if is_instance_valid(foe) and not foe.is_queued_for_deletion() and not foe.is_dead():
			n += 1
	return n


func _pack_hp() -> float:
	var total: float = 0.0
	for foe: EnemyBase in _pack:
		if is_instance_valid(foe) and not foe.is_queued_for_deletion() and not foe.is_dead():
			total += maxf(0.0, foe.get_hp())
	return total


func _clear_pack_now() -> void:
	if _pack.is_empty() and (_director == null or get_tree().get_nodes_in_group("enemies").is_empty()):
		_pack_inflated = false
		return
	if _director != null:
		_director.clear_enemies()
	for foe: EnemyBase in _pack:
		if is_instance_valid(foe) and not foe.is_queued_for_deletion():
			foe.queue_free()
	_pack.clear()
	_pack_base_hp.clear()
	_pack_inflated = false
	await get_tree().process_frame
	await get_tree().process_frame


func _spawn_pack() -> void:
	await _clear_pack_now()
	if _director == null:
		return
	for entry: Dictionary in PACK:
		var at: Vector3 = Vector3(float(entry["x"]), 0.05, float(entry["z"])) + Vector3(HOME.x, 0.0, HOME.z)
		var foe: EnemyBase = _director.spawn_enemy(at, int(entry["biome"]), int(entry["gimmick"]))
		if foe == null:
			continue
		foe.set_physics_process(false)
		_pack.append(foe)
	await get_tree().process_frame
	await get_tree().physics_frame
	for foe: EnemyBase in _pack:
		if is_instance_valid(foe):
			foe.reset_physics_interpolation()
	_place_pack(Vector3.ZERO)
	_set_pack_hp_inflated(true)


func _place_pack(offset: Vector3) -> void:
	for i: int in _pack.size():
		var foe: EnemyBase = _pack[i]
		if not is_instance_valid(foe) or foe.is_queued_for_deletion():
			continue
		var entry: Dictionary = PACK[mini(i, PACK.size() - 1)]
		var at: Vector3 = Vector3(HOME.x + float(entry["x"]) + offset.x, 0.05 + offset.y, HOME.z + float(entry["z"]) + offset.z)
		foe.global_position = at
		foe.velocity = Vector3.ZERO
		foe.reset_physics_interpolation()
		var vis: Node3D = foe.get("_visual") as Node3D
		if vis != null:
			var to: Vector3 = Vector3(HOME.x, 1.0, HOME.z) - at
			vis.rotation.y = atan2(to.x, to.z)


func _set_pack_hp_inflated(on: bool) -> void:
	if _pack_inflated == on:
		return
	for foe: EnemyBase in _pack:
		if not is_instance_valid(foe) or foe.is_queued_for_deletion():
			continue
		if on:
			if not _pack_base_hp.has(foe):
				_pack_base_hp[foe] = foe.get_max_hp()
			foe.set_max_hp(PACK_INFLATED_HP)
		else:
			var base: float = float(_pack_base_hp.get(foe, 120.0))
			foe.set_max_hp(base)
	_pack_inflated = on


func _ensure_pack(inflated: bool) -> void:
	if _pack_alive_count() < PACK.size():
		await _spawn_pack()
		_place_pack(Vector3.ZERO)
		_set_pack_hp_inflated(inflated)
		await get_tree().process_frame
		return
	_place_pack(Vector3.ZERO)
	_set_pack_hp_inflated(inflated)


func _park_pack() -> void:
	if _pack.is_empty():
		return
	_place_pack(Vector3(46.0, 0.0, 46.0))
	await get_tree().process_frame


# --- Burst capture around a hit ------------------------------------------------------------------

func _burst_until_hit(shot: String, action: String, max_span: float, tail_after_hit: int, rmb_retry: bool = false) -> bool:
	var images: Array[Image] = []
	var times: Array[float] = []
	if rmb_retry and _now() - _last_rmb_throw < 0.95:
		await _wait_until(func() -> bool: return _now() - _last_rmb_throw >= 0.95, 1.1)
	var hp0: float = _pack_hp()
	var t0: float = _now()
	var t_press: float = _now()
	Input.action_press(action)
	_auto_release(action, 0.05)
	if action == "fire_repulsor" or action == "fire_missiles":
		_last_attack = _now()
	if rmb_retry:
		_last_rmb_throw = _now()
	var hit_idx: int = -1
	while true:
		await RenderingServer.frame_post_draw
		var img: Image = get_viewport().get_texture().get_image()
		if img == null:
			break
		var t: float = _now() - t0
		images.append(img)
		times.append(t)
		if hit_idx < 0 and _pack_hp() < hp0 - 0.001:
			hit_idx = images.size() - 1
		if _verbose:
			print("TEMPEST REEL burst %s t=%.2f hp=%.0f hammer=%s hit=%d" % [shot, t, _pack_hp(), str(_find_hammer() != null), hit_idx])
		if hit_idx >= 0 and images.size() - 1 - hit_idx >= tail_after_hit:
			break
		if rmb_retry and hit_idx < 0 and _find_hammer() == null and _now() - t_press > 0.3 and _now() - t0 < max_span - 0.7:
			# The throw was swallowed by a cooldown: try the tap again.
			Input.action_press(action)
			_auto_release(action, 0.05)
			_last_attack = _now()
			_last_rmb_throw = _now()
			t_press = _now()
		if t >= max_span:
			break
	Input.action_release(action)
	if images.is_empty():
		print("TEMPEST REEL FAIL %s (no frames captured)" % shot)
		_failed += 1
		return false
	var chosen: Array[Image] = []
	var chosen_t: Array[float] = []
	if hit_idx >= 0:
		var picks: Array[int] = [maxi(0, hit_idx - 1), hit_idx, mini(images.size() - 1, hit_idx + 1), mini(images.size() - 1, hit_idx + 3)]
		for idx: int in picks:
			if not chosen.has(images[idx]):
				chosen.append(images[idx])
				chosen_t.append(times[idx])
	else:
		print("TEMPEST REEL WARN %s: no hit inside %.2fs, using spread frames" % [shot, max_span])
		var n: int = images.size()
		for f: float in [0.0, 0.33, 0.66, 1.0]:
			var idx2: int = clampi(int(round(f * float(n - 1))), 0, n - 1)
			if not chosen.has(images[idx2]):
				chosen.append(images[idx2])
				chosen_t.append(times[idx2])
	return _save_frames(shot, chosen, chosen_t)


func _rmb_press_and_wait() -> float:
	# Taps RMB for a throw and waits for a real reaction (hammer away or enemy hurt); retries if a cooldown ate it.
	if _now() - _last_rmb_throw < 0.95:
		await _wait_until(func() -> bool: return _now() - _last_rmb_throw >= 0.95, 1.1)
	var t0: float = _now()
	while _now() - t0 < 1.5:
		var hp0: float = _pack_hp()
		var had_hammer: bool = _find_hammer() != null
		Input.action_press("fire_missiles")
		_auto_release("fire_missiles", 0.05)
		_last_attack = _now()
		_last_rmb_throw = _now()
		var ok: bool = await _wait_until(func() -> bool:
			return (not had_hammer and _find_hammer() != null) or _pack_hp() < hp0 - 0.001
		, 0.25, true)
		if ok:
			return _now() - t0
		await _wait(0.08)
	return -1.0


# --- Shots ---------------------------------------------------------------------------------------

func _wait_attack_gap() -> void:
	if _now() - _last_attack < 0.95:
		await _wait_until(func() -> bool: return _now() - _last_attack >= 0.95, 1.1)


func _clear_ground_fx() -> void:
	if _fx_cleared:
		return
	_fx_cleared = true
	var removed: int = 0
	var spots: Array[Vector3] = []
	for node: Node in get_tree().root.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = node as MeshInstance3D
		if mi == null or mi.is_queued_for_deletion():
			continue
		if _hero != null and (_hero == mi or _hero.is_ancestor_of(mi)):
			continue
		var mat: Material = mi.material_override
		if mat is ShaderMaterial:
			var sh: Shader = (mat as ShaderMaterial).shader
			if sh != null and sh.resource_path.ends_with("storm_scorch.gdshader"):
				var box: AABB = mi.global_transform * mi.get_aabb()
				spots.append(box.get_center())
				mi.queue_free()
				removed += 1
	for node2: Node in get_tree().root.find_children("*", "GPUParticles3D", true, false):
		var p: GPUParticles3D = node2 as GPUParticles3D
		if p == null or p.is_queued_for_deletion():
			continue
		if str(p.name).contains("StormSmoke"):
			p.queue_free()
			removed += 1
			continue
		for at: Vector3 in spots:
			if Vector2(p.global_position.x - at.x, p.global_position.z - at.z).length() < 1.6 and p.emitting:
				p.queue_free()
				removed += 1
				break
	# MotionFx keeps a pool of landing crack decals; hide them without freeing the pool.
	for node3: Node in get_tree().root.find_children("*", "Decal", true, false):
		var d: Decal = node3 as Decal
		if d != null and d.visible:
			d.visible = false
			d.modulate = Color(0.0, 0.0, 0.0, 0.0)
			removed += 1
	if _verbose and removed > 0:
		print("TEMPEST REEL cleared ground fx entries=%d" % removed)
	await get_tree().process_frame


func _dump_near_floor() -> void:
	for node: Node in get_tree().root.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = node as MeshInstance3D
		if mi == null or not mi.is_visible_in_tree():
			continue
		var box: AABB = mi.global_transform * mi.get_aabb()
		var c: Vector3 = box.get_center()
		if Vector2(c.x - HOME.x, c.z - HOME.z).length() > 3.5 or c.y > 1.6 or c.y < -0.5:
			continue
		if box.size.x > 400.0:
			continue
		var mat_s: String = ""
		var mat: Material = mi.material_override
		if mat == null and mi.mesh != null:
			mat = mi.mesh.surface_get_material(0) if mi.mesh.get_surface_count() > 0 else null
		if mat != null:
			mat_s = str(mat.get("shader").resource_path) if mat is ShaderMaterial and (mat as ShaderMaterial).shader != null else str(mat.resource_name)
		print("TEMPEST REEL near-mesh %s size=%s center=%s mat=%s shader=%s" % [mi.get_path(), str(box.size), str(c), mat.resource_path if mat != null else "none", mat_s])
	for node2: Node in get_tree().root.find_children("*", "GPUParticles3D", true, false):
		var gp: GPUParticles3D = node2 as GPUParticles3D
		if gp != null and gp.is_visible_in_tree() and gp.emitting:
			print("TEMPEST REEL near-particles %s pos=%s" % [gp.get_path(), str(gp.global_position)])
	for node3: Node in get_tree().root.find_children("*", "Decal", true, false):
		var d: Decal = node3 as Decal
		if d != null and d.visible:
			print("TEMPEST REEL near-decal %s pos=%s" % [d.get_path(), str(d.global_position)])


func _shot_gear(shot: String, mode: String) -> void:
	await _clear_pack_now()
	await _clear_ground_fx()
	await _reset_hero()
	_hero.face_aim(0.4)
	await _set_cam(mode)
	await _wait(0.12)
	if _verbose:
		_dump_near_floor()
	await _save_single(shot)


func _shot_run_back() -> void:
	await _clear_pack_now()
	await _clear_ground_fx()
	await _reset_hero()
	await _set_cam("run_back")
	_hero.face_aim(0.25)
	await _wait(0.08)
	var t0: float = _now()
	Input.action_press("move_forward")
	await _wait_until(func() -> bool:
		return Vector3(_hero.velocity.x, 0.0, _hero.velocity.z).length() > 3.0
	, 1.0, true)
	await _wait_until(func() -> bool: return _now() - t0 >= 1.42, 1.6)
	var images: Array[Image] = []
	var times: Array[float] = []
	for i: int in 5:
		if i > 0:
			await _wait_until(func() -> bool: return _now() - t0 >= 1.42 + float(i) * 0.1, 3.0)
		var img: Image = await _grab()
		if img != null:
			images.append(img)
			times.append(_now() - t0)
	Input.action_release("move_forward")
	_save_frames("run_back", images, times)
	await _wait(0.05)


func _takeoff(at: Vector3) -> bool:
	_hero.recall_to(at)
	await get_tree().physics_frame
	Input.action_press("jump_ascend")
	_auto_release("jump_ascend", 0.05)
	await _wait(0.1)
	Input.action_press("jump_ascend")
	_auto_release("jump_ascend", 0.05)
	var ok: bool = await _wait_until(func() -> bool: return _hero.is_flying(), 0.9, true)
	if not ok:
		print("TEMPEST REEL WARN flight: double tap did not take off (y=%.2f state=%d)" % [_hero.global_position.y, _hero.get_movement_state()])
	return ok


func _flight_cam() -> String:
	match _cam_arg:
		"side":
			return "side_tight"
		"close":
			return "close"
		"front":
			return "front_clean"
		"flight_close", "flight_rear", "flight_side":
			return _cam_arg
	# "game" (the default) now tracks Tempest closely instead of letting him shrink into a dot.
	return "flight_close"


## Stages Tempest cleanly (grounded at HOME, no pack/fx), sets the rig yaw and free-cam mode, then double-taps Space.
func _stage_flight(at: Vector3, cam_mode: String, yaw_deg: float) -> bool:
	await _clear_pack_now()
	await _clear_ground_fx()
	await _reset_hero()
	_hero.get_camera_rig().set_yaw(deg_to_rad(yaw_deg))
	await _set_cam(cam_mode)
	var ok: bool = await _takeoff(at)
	if not ok:
		_failed += 1
	return ok


func _wait_hover_settle(timeout_s: float = 1.4) -> bool:
	var ok: bool = await _wait_until(func() -> bool:
		return _hero.is_flying() \
			and _hero.get_movement_state() == GameTypes.MovementState.HOVER \
			and _hero.velocity.length() < 0.8
	, timeout_s, true)
	return ok


func _grab_into(images: Array[Image], times: Array[float], t0: float) -> void:
	var img: Image = await _grab()
	if img != null:
		images.append(img)
		times.append(_now() - t0)


## Hover idle: double-tap Space, settle to zero input (HOVER), 4 frames across the hover idle cycle, close 3/4 front.
func _shot_flight_hover() -> void:
	if not await _stage_flight(Vector3(0.0, 14.0, 0.0), "flight_close", 0.0):
		return
	var hover_ok: bool = await _wait_hover_settle()
	if not hover_ok:
		print("TEMPEST REEL WARN flight_hover: did not settle to HOVER (state=%d speed=%.2f)" % [_hero.get_movement_state(), _hero.velocity.length()])
	await _wait(0.35)
	var t0: float = _now()
	var images: Array[Image] = []
	var times: Array[float] = []
	for off: float in [0.0, 0.55, 1.10, 1.65]:
		await _wait_elapsed(t0, off, 2.5)
		await _grab_into(images, times, t0)
	print("TEMPEST REEL info flight_hover state=%d hover_ok=%s speed=%.2f y=%.2f" % [
		_hero.get_movement_state(), str(hover_ok), _hero.velocity.length(), _hero.global_position.y])
	_save_frames("flight_hover", images, times)
	await _wait(0.05)


## Hover strafe/drift: move_left, move_right, move_back for 2 frames each, close 3/4 front camera.
func _shot_flight_strafe() -> void:
	if not await _stage_flight(Vector3(0.0, 14.0, 0.0), "flight_close", 0.0):
		return
	if not await _wait_hover_settle():
		print("TEMPEST REEL WARN flight_strafe: did not settle to HOVER (state=%d speed=%.2f)" % [_hero.get_movement_state(), _hero.velocity.length()])
	await _wait(0.25)
	var images: Array[Image] = []
	var times: Array[float] = []
	var t_shot: float = _now()
	for act: String in ["move_left", "move_right", "move_back"]:
		Input.action_press(act)
		var t_dir: float = _now()
		await _wait_elapsed(t_dir, 0.32, 1.5)
		await _grab_into(images, times, t_shot)
		await _wait_elapsed(t_dir, 0.46, 1.5)
		await _grab_into(images, times, t_shot)
		var tele: Dictionary = _hero.get_flight_telemetry()
		print("TEMPEST REEL info flight_strafe %s strafe=%.2f forward=%.2f speed=%.2f state=%d" % [
			act, float(tele.get("strafe", 0.0)), float(tele.get("forward", 0.0)), _hero.velocity.length(), _hero.get_movement_state()])
		Input.action_release(act)
		await _wait_until(func() -> bool:
			return _hero.get_movement_state() == GameTypes.MovementState.HOVER and _hero.velocity.length() < 1.6
		, 1.2, true)
		await _wait(0.10)
	_save_frames("flight_strafe", images, times)
	await _wait(0.05)


## Turns the camera-rig yaw (and with it Tempest's flight yaw) at `rate` rad/s while grabbing `grabs` timestamps.
## Positive rate turns left, so move_left + positive rate blends into tempest_cruise_bank_l.
func _sweep_bank(act: String, rate: float, base_yaw: float, duration: float, grabs: Array[float], images: Array[Image], times: Array[float], t_shot: float) -> float:
	var rig: HeroCamera = _hero.get_camera_rig()
	Input.action_press(act)
	var t0: float = _now()
	var next_grab: int = 0
	while true:
		var el: float = _now() - t0
		if el >= duration:
			break
		rig.set_yaw(wrapf(base_yaw + rate * el, -PI, PI))
		if next_grab < grabs.size() and el >= grabs[next_grab]:
			next_grab += 1
			await _grab_into(images, times, t_shot)
		else:
			await get_tree().process_frame
	var end_yaw: float = wrapf(base_yaw + rate * duration, -PI, PI)
	rig.set_yaw(end_yaw)
	return end_yaw


## Cruise banking: forward flight, steer left (2 frames) then right (2 frames), rear-3/4 tracking camera.
func _shot_flight_bank() -> void:
	# 22.5 deg diagonal clears the arena's r=48 m swing pylons (one sits dead ahead on -Z).
	if not await _stage_flight(Vector3(0.0, 18.0, 0.0), "flight_rear", 22.5):
		return
	await _wait(0.40)
	Input.action_press("move_forward")
	var t_fwd: float = _now()
	var cruise_ok: bool = await _wait_until(func() -> bool:
		return _hero.get_movement_state() == GameTypes.MovementState.FLIGHT_CRUISE and _hero.velocity.length() > 19.0
	, 1.6, true)
	if not cruise_ok:
		print("TEMPEST REEL WARN flight_bank: cruise speed not reached (state=%d speed=%.2f)" % [_hero.get_movement_state(), _hero.velocity.length()])
	await _wait_elapsed(t_fwd, 1.15, 2.0)
	var images: Array[Image] = []
	var times: Array[float] = []
	var t_shot: float = _now()
	var grabs: Array[float] = [0.36, 0.52]
	var yaw_now: float = _hero.get_camera_rig().get_yaw()
	for side: int in [1, -1]:
		var act: String = "move_left" if side > 0 else "move_right"
		var label: String = "bank_l" if side > 0 else "bank_r"
		yaw_now = await _sweep_bank(act, 0.85 * float(side), yaw_now, 0.62, grabs, images, times, t_shot)
		var tele: Dictionary = _hero.get_flight_telemetry()
		print("TEMPEST REEL info flight_bank %s turn_rate=%.2f strafe=%.2f speed=%.2f state=%d yaw=%.2f" % [
			label, float(tele.get("turn_rate", 0.0)), float(tele.get("strafe", 0.0)), _hero.velocity.length(), _hero.get_movement_state(), yaw_now])
		Input.action_release(act)
		await _wait(0.18)
	Input.action_release("move_forward")
	_save_frames("flight_bank", images, times)
	await _wait(0.05)


## Cruise climb then dive: jump_ascend + forward (2 frames), descend_crouch + forward (2 frames), side-3/4 camera.
func _shot_flight_climb_dive() -> void:
	if not await _stage_flight(Vector3(0.0, 16.0, 0.0), "flight_side", 22.5):
		return
	# Past the 0.28 s double-tap window after takeoff so holding Space only climbs (never toggles flight off).
	await _wait(0.55)
	Input.action_press("move_forward")
	var t_fwd: float = _now()
	var cruise_ok: bool = await _wait_until(func() -> bool:
		return _hero.get_movement_state() == GameTypes.MovementState.FLIGHT_CRUISE and _hero.velocity.length() > 19.0
	, 1.6, true)
	if not cruise_ok:
		print("TEMPEST REEL WARN flight_climb_dive: cruise speed not reached (state=%d speed=%.2f)" % [_hero.get_movement_state(), _hero.velocity.length()])
	await _wait_elapsed(t_fwd, 1.15, 2.0)
	var images: Array[Image] = []
	var times: Array[float] = []
	var t_shot: float = _now()
	Input.action_press("jump_ascend")
	var t_climb: float = _now()
	await _wait_elapsed(t_climb, 0.32, 1.2)
	await _grab_into(images, times, t_shot)
	await _wait_elapsed(t_climb, 0.46, 1.2)
	await _grab_into(images, times, t_shot)
	print("TEMPEST REEL info flight_climb_dive climb vy=%.2f speed=%.2f flying=%s state=%d y=%.2f" % [
		_hero.velocity.y, _hero.velocity.length(), str(_hero.is_flying()), _hero.get_movement_state(), _hero.global_position.y])
	Input.action_release("jump_ascend")
	await _wait_until(func() -> bool: return absf(_hero.velocity.y) < 2.0, 1.2, true)
	await _wait(0.12)
	Input.action_press("descend_crouch")
	var t_dive: float = _now()
	await _wait_elapsed(t_dive, 0.32, 1.2)
	await _grab_into(images, times, t_shot)
	await _wait_elapsed(t_dive, 0.46, 1.2)
	await _grab_into(images, times, t_shot)
	print("TEMPEST REEL info flight_climb_dive dive vy=%.2f speed=%.2f flying=%s state=%d y=%.2f" % [
		_hero.velocity.y, _hero.velocity.length(), str(_hero.is_flying()), _hero.get_movement_state(), _hero.global_position.y])
	Input.action_release("descend_crouch")
	Input.action_release("move_forward")
	_save_frames("flight_climb_dive", images, times)
	await _wait(0.05)


## Boost S-brake: boost forward, back stick while still in FLIGHT_BOOST triggers tempest_boost_brake; 4 frames across
## the flare from the close front-side camera.
func _shot_flight_brake() -> void:
	if not await _stage_flight(Vector3(0.0, 18.0, 0.0), "flight_close", 22.5):
		return
	await _wait(0.40)
	Input.action_press("jet_boost")
	Input.action_press("move_forward")
	var t_boost: float = _now()
	var boost_ok: bool = await _wait_until(func() -> bool:
		return _hero.get_movement_state() == GameTypes.MovementState.FLIGHT_BOOST and _hero.velocity.length() > 38.0
	, 1.7, true)
	if not boost_ok:
		print("TEMPEST REEL WARN flight_brake: boost not reached (state=%d speed=%.2f)" % [_hero.get_movement_state(), _hero.velocity.length()])
	# Hold boost long enough for the MotionFx sonic-barrier ring (0.8 s, spawned near top speed) to clear the frame.
	await _wait_elapsed(t_boost, 1.45, 2.2)
	print("TEMPEST REEL info flight_brake boost speed=%.2f state=%d" % [_hero.velocity.length(), _hero.get_movement_state()])
	# Release forward (opposite sticks cancel out) and press back while jet_boost is still held: the first tick enters
	# the braking branch and paces tempest_boost_brake. Let go of boost right after so the throttle does not re-open.
	Input.action_release("move_forward")
	var t_brake: float = _now()
	Input.action_press("move_back")
	await get_tree().physics_frame
	await get_tree().physics_frame
	Input.action_release("jet_boost")
	var images: Array[Image] = []
	var times: Array[float] = []
	for off: float in [0.06, 0.15, 0.24, 0.34]:
		await _wait_elapsed(t_brake, off, 1.0)
		await _grab_into(images, times, t_brake)
	print("TEMPEST REEL info flight_brake flare speed=%.2f state=%d" % [_hero.velocity.length(), _hero.get_movement_state()])
	Input.action_release("move_back")
	_save_frames("flight_brake", images, times)
	await _wait(0.05)


func _shot_flight_cruise() -> void:
	await _clear_pack_now()
	await _clear_ground_fx()
	await _reset_hero()
	await _set_cam(_flight_cam())
	_hero.get_camera_rig().set_yaw(deg_to_rad(22.5))
	var ok: bool = await _takeoff(Vector3(0.0, 16.0, 0.0))
	if not ok:
		_failed += 1
		return
	var t0: float = _now()
	Input.action_press("move_forward")
	await _wait_until(func() -> bool:
		return _hero.velocity.length() > 10.0
	, 1.2, true)
	await _wait_until(func() -> bool: return _now() - t0 >= 1.5, 1.8)
	var images: Array[Image] = []
	var times: Array[float] = []
	for i: int in 5:
		if i > 0:
			await _wait_until(func() -> bool: return _now() - t0 >= 1.5 + float(i) * 0.1, 3.0)
		var img: Image = await _grab()
		if img != null:
			images.append(img)
			times.append(_now() - t0)
	Input.action_release("move_forward")
	_save_frames("flight_cruise", images, times)
	await _wait(0.05)


func _shot_flight_boost() -> void:
	if not _hero.is_flying():
		await _clear_pack_now()
		await _clear_ground_fx()
		await _reset_hero()
		await _set_cam(_flight_cam())
		_hero.get_camera_rig().set_yaw(deg_to_rad(22.5))
		var ok: bool = await _takeoff(Vector3(0.0, 20.0, 0.0))
		if not ok:
			_failed += 1
			return
	else:
		await _set_cam(_flight_cam())
		_hero.get_camera_rig().set_yaw(deg_to_rad(22.5))
		_hero.global_position = Vector3(0.0, 20.0, 0.0)
		_hero.velocity = Vector3.ZERO
		_hero.reset_physics_interpolation()
		await _wait(0.12)
	await _wait(0.08)
	var t0: float = _now()
	Input.action_press("jet_boost")
	await _wait_until(func() -> bool:
		return _hero.get_movement_state() == GameTypes.MovementState.FLIGHT_BOOST or _hero.velocity.length() > 28.0
	, 1.0, true)
	await _wait_until(func() -> bool: return _now() - t0 >= 1.38, 1.7)
	var images: Array[Image] = []
	var times: Array[float] = []
	for i: int in 5:
		if i > 0:
			await _wait_until(func() -> bool: return _now() - t0 >= 1.38 + float(i) * 0.1, 3.0)
		var img: Image = await _grab()
		if img != null:
			images.append(img)
			times.append(_now() - t0)
	Input.action_release("jet_boost")
	_save_frames("flight_boost", images, times)
	await _wait(0.05)


func _run_lmb_group() -> void:
	var shots: Array[int] = []
	for b: int in [1, 2, 3]:
		if _has_shot("lmb_%d" % b):
			shots.append(b)
	if shots.is_empty():
		return
	var max_beat: int = shots[shots.size() - 1]
	await _reset_hero()
	await _wait_attack_gap()
	await _ensure_pack(true)
	await _set_cam(_cam_arg)
	_hero.face_aim(0.5)
	await _wait(0.06)
	var gap_a: float = GritConfig.tempest_num("tempest_lmb_gap_a_s", 0.46)
	var gap_b: float = GritConfig.tempest_num("tempest_lmb_gap_b_s", 0.5)
	for b: int in range(1, max_beat + 1):
		var t_press: float = _now()
		var shot: String = "lmb_%d" % b
		if _has_shot(shot):
			await _burst_until_hit(shot, "fire_repulsor", 2.4 if b == 3 else 1.6, 2)
		else:
			await _wait_until(func() -> bool: return _now() - _last_attack >= 0.95, 1.2)
			var hp0: float = _pack_hp()
			Input.action_press("fire_repulsor")
			_auto_release("fire_repulsor", 0.05)
			_last_attack = _now()
			await _wait_until(func() -> bool: return _pack_hp() < hp0 - 0.001, 0.7, true)
		if b < max_beat:
			var gap: float = gap_a if b == 1 else gap_b
			await _wait_until(func() -> bool: return _now() - t_press >= gap + 0.03, gap + 0.7)
	await _wait(0.08)


func _shot_rmb(shot: String) -> void:
	await _reset_hero()
	await _ensure_pack(true)
	await _set_cam(_cam_arg)
	_hero.face_aim(0.5)
	await _wait(0.06)
	match shot:
		"rmb_out":
			var react_t: float = await _rmb_press_and_wait()
			var t_press: float = _now() - maxf(0.0, react_t)
			var images: Array[Image] = []
			var times: Array[float] = []
			for i: int in 4:
				var img: Image = await _grab()
				if img != null:
					images.append(img)
					times.append(_now() - t_press)
				await _wait(0.035)
			_save_frames("rmb_out", images, times)
			await _dismiss_hammer()
		"rmb_hit":
			await _burst_until_hit("rmb_hit", "fire_missiles", 2.4, 2, true)
			await _dismiss_hammer()
		"rmb_return":
			var ret_s: float = GritConfig.tempest_num("tempest_throw_auto_return_s", 1.35)
			var t_throw: float = _now()
			var react: float = await _rmb_press_and_wait()
			t_throw = _now() - maxf(0.0, react)
			var hammer: StormHammer = _find_hammer()
			if hammer != null:
				await _wait_until(func() -> bool:
					var h: StormHammer = _find_hammer()
					if h == null:
						return true
					if h.get_leg() != StormHammer.Leg.BACK:
						return _now() - t_throw > ret_s + 1.0
					return h.global_position.distance_to(_hero.global_position + Vector3.UP) < 9.0 or _now() - t_throw > ret_s + 1.2
				, ret_s + 1.5)
			else:
				await _wait(0.35)
			var images2: Array[Image] = []
			var times2: Array[float] = []
			for i: int in 4:
				var img2: Image = await _grab()
				if img2 != null:
					images2.append(img2)
					times2.append(_now() - t_throw)
				await _wait(0.045)
			_save_frames("rmb_return", images2, times2)
			await _dismiss_hammer()
		"rmb_recall":
			var react2: float = await _rmb_press_and_wait()
			await _wait(0.26)
			Input.action_press("fire_missiles")
			var hold_s: float = GritConfig.tempest_num("tempest_recall_hold_s", 0.18)
			var t_hold: float = _now()
			var images3: Array[Image] = []
			var times3: Array[float] = []
			for i: int in 5:
				var img3: Image = await _grab()
				if img3 != null:
					images3.append(img3)
					times3.append(_now() - t_hold)
				await _wait(0.024)
			await _wait_until(func() -> bool: return _now() - t_hold >= hold_s + 0.03, 0.4)
			Input.action_release("fire_missiles")
			_save_frames("rmb_recall", images3, times3)
			await _dismiss_hammer()
	await _wait(0.05)


func _run_q_group() -> void:
	var want_windup: bool = _has_shot("q_windup")
	var want_chain: bool = _has_shot("q_chain")
	await _reset_hero()
	await _ensure_pack(true)
	await _set_cam(_cam_arg)
	_hero.face_aim(0.6)
	await _wait(0.06)
	var windup_s: float = GritConfig.tempest_num("tempest_storm_windup_s", 0.5)
	var hop_s: float = GritConfig.tempest_num("tempest_storm_hop_s", 0.07)
	var chains: int = int(GritConfig.tempest_num("tempest_storm_chains", 8.0))
	var hp0: float = _pack_hp()
	var t_press: float = _now()
	Input.action_press("special_q")
	_auto_release("special_q", 0.05)
	var started: bool = await _wait_until(func() -> bool:
		return _cooldown("q") > 0.0 or _pack_hp() < hp0 - 0.001
	, 0.4, true)
	if not started:
		print("TEMPEST REEL WARN q: ability did not start (energy=%.0f cd_q=%.2f)" % [_combat.energy, _cooldown("q")])
	if want_windup:
		var images: Array[Image] = []
		var times: Array[float] = []
		for f: float in [0.18, 0.42, 0.66, 0.9]:
			await _wait_elapsed(t_press, windup_s * f, 2.0)
			var img: Image = await _grab()
			if img != null:
				images.append(img)
				times.append(_now() - t_press)
		_save_frames("q_windup", images, times)
	if want_chain:
		var hit_ok: bool = await _wait_until(func() -> bool: return _pack_hp() < hp0 - 0.001, windup_s + 1.6)
		var t_hit: float = _now()
		if not hit_ok:
			print("TEMPEST REEL WARN q_chain: no enemy hit detected")
		var images2: Array[Image] = []
		var times2: Array[float] = []
		for off: float in [0.0, hop_s * 1.5, hop_s * 3.0, hop_s * 5.0, hop_s * 7.5, hop_s * 10.0]:
			await _wait_elapsed(t_hit, off, 3.0)
			var img2: Image = await _grab()
			if img2 != null:
				images2.append(img2)
				times2.append(_now() - t_hit)
		_save_frames("q_chain", images2, times2)
	_q_done_time = t_press + windup_s + hop_s * float(chains) + 0.14
	# Let the storm/dome finish before other shots so nothing bleeds into the next strip.
	var old_done: float = t_press + 1.7
	await _wait_until(func() -> bool: return _now() >= maxf(_q_done_time, old_done) or (_now() > _q_done_time and _now() > t_press + 0.9), 2.2)
	await _wait(0.08)


func _run_e_group() -> void:
	var want_leap: bool = _has_shot("e_leap")
	var want_crater: bool = _has_shot("e_crater")
	var frontish: bool = _cam_arg == "front" or _cam_arg == "close"
	await _reset_hero()
	await _ensure_pack(true)
	if frontish:
		await _park_pack()
	await _set_cam(_cam_arg)
	_hero.face_aim(0.6)
	await _wait(0.06)
	var start_y: float = _hero.global_position.y
	var hold_s: float = 0.24
	var t_press: float = _now()
	Input.action_press("special_e")
	var leap_imgs: Array[Image] = []
	var leap_times: Array[float] = []
	if want_leap:
		await _wait_elapsed(t_press, 0.14, 0.5)
		var img0: Image = await _grab()
		if img0 != null:
			leap_imgs.append(img0)
			leap_times.append(_now() - t_press)
	await _wait_until(func() -> bool: return _now() - t_press >= hold_s, 0.8)
	Input.action_release("special_e")
	var air_ok: bool = await _wait_until(func() -> bool:
		return not _hero.is_on_floor() or _hero.global_position.y - start_y > 0.45 or _hero.velocity.y > 3.0
	, 0.8, true)
	var t_air: float = _now()
	if not air_ok:
		print("TEMPEST REEL WARN e: leap did not leave the ground")
	if want_leap:
		for off: float in [0.06, 0.26, 0.50]:
			await _wait_elapsed(t_air, off, 2.5)
			var img: Image = await _grab()
			if img != null:
				leap_imgs.append(img)
				leap_times.append(_now() - t_press)
		_save_frames("e_leap", leap_imgs, leap_times)
	if want_crater:
		var landed: bool = await _wait_until(func() -> bool:
			return _hero.is_on_floor() and _hero.velocity.y <= 1.0 and _hero.global_position.y - start_y < 1.8
		, 7.0, true)
		var t_land: float = _now()
		if not landed:
			print("TEMPEST REEL WARN e_crater: landing not detected")
		var imgs: Array[Image] = []
		var ts: Array[float] = []
		for off: float in [0.0, 0.09, 0.22, 0.42]:
			await _wait_elapsed(t_land, off, 2.0)
			var img2: Image = await _grab()
			if img2 != null:
				imgs.append(img2)
				ts.append(_now() - t_land)
		_save_frames("e_crater", imgs, ts)
	await _wait(0.05)


func _wait_x_slam(t_press: float, hp_before: float, windup_s: float) -> float:
	var saw_raise: bool = false
	var deadline: float = _now() + windup_s + 2.5
	while _now() < deadline:
		if _combat.has_method("is_raising_odin"):
			var raising: bool = bool(_combat.call("is_raising_odin"))
			if raising:
				saw_raise = true
			elif saw_raise:
				return _now()
		if (_pack.size() > 0 and _pack_hp() < hp_before - 0.001) or _odinforce_active():
			return _now()
		await get_tree().process_frame
	return -1.0


func _run_x_group() -> void:
	var want_windup: bool = _has_shot("x_windup")
	var want_slam: bool = _has_shot("x_slam")
	var want_active: bool = _has_shot("x_active")
	var want_odin_close: bool = _has_shot("odin_close")
	var want_expire: bool = _has_shot("x_expire")
	await _reset_hero()
	await _ensure_pack(false)
	_mesh_baseline = _visible_hero_meshes()
	await _set_cam(_cam_arg)
	_hero.face_aim(0.7)
	await _wait(0.06)
	var wp: float = GritConfig.tempest_num("tempest_odinforce_windup_s", 0.75)
	var dur_s: float = GritConfig.tempest_num("tempest_odinforce_duration_s", 11.0)
	var mat_s: float = GritConfig.tempest_num("tempest_helmet_materialise_s", 0.55)
	var shatter_s: float = GritConfig.tempest_num("tempest_helmet_shatter_s", 0.45)
	var hp_before: float = _pack_hp()
	var t_press: float = _now()
	_x_press_time = t_press
	Input.action_press("ultimate_x")
	_auto_release("ultimate_x", 0.05)
	if want_windup:
		var imgs: Array[Image] = []
		var ts: Array[float] = []
		for f: float in [0.15, 0.4, 0.64, 0.88]:
			await _wait_elapsed(t_press, wp * f, 2.0)
			var img: Image = await _grab()
			if img != null:
				imgs.append(img)
				ts.append(_now() - t_press)
		_save_frames("x_windup", imgs, ts)
	var slam_t: float = await _wait_x_slam(t_press, hp_before, wp)
	if slam_t < 0.0:
		slam_t = t_press + wp
		print("TEMPEST REEL WARN x: slam impact not detected, using windup end (t=%.2f)" % slam_t)
	_x_slam_time = slam_t
	if _odinforce_active():
		_odinforce_seen = true
	print("TEMPEST REEL info x slam t_press=%.2f t_slam=%.2f dt=%.2f odinforce=%s" % [t_press, slam_t, slam_t - t_press, str(_odinforce_active())])
	if want_slam:
		var imgs2: Array[Image] = []
		var ts2: Array[float] = []
		for off: float in [0.05, 0.20, 0.45, 0.80]:
			await _wait_elapsed(slam_t, off, 2.0)
			var img2: Image = await _grab()
			if img2 != null:
				imgs2.append(img2)
				ts2.append(_now() - slam_t)
		_save_frames("x_slam", imgs2, ts2)
	if want_active or want_odin_close:
		await _park_pack()
		await _wait_until(func() -> bool: return _now() - slam_t >= mat_s + 0.20, 4.0)
		await _wait(0.06)
		if want_active:
			await _wait(0.06)
			await _set_cam("front_clean")
			await _wait(0.08)
			var front_img: Image = await _grab()
			var t_front: float = _now() - slam_t
			await _set_cam("back_clean")
			await _wait(0.08)
			var back_img: Image = await _grab()
			var imgs3: Array[Image] = []
			var ts3: Array[float] = []
			if front_img != null:
				imgs3.append(front_img)
				ts3.append(t_front)
			if back_img != null:
				imgs3.append(back_img)
				ts3.append(_now() - slam_t)
			_save_frames("x_active", imgs3, ts3)
		if want_odin_close:
			await _set_cam("odin_close")
			await _wait(0.10)
			await _save_single("odin_close")
	if want_expire:
		await _park_pack()
		await _set_cam("front_clean")
		if _odinforce_active():
			_odinforce_seen = true
		if not _odinforce_seen:
			await _wait_until(func() -> bool: return _odinforce_active(), minf(1.2, mat_s + 0.55))
		if _odinforce_active():
			_odinforce_seen = true
		if _odinforce_seen:
			await _wait_x_expire_state(dur_s, shatter_s, slam_t)
		else:
			print("TEMPEST REEL info x_expire: no Odinforce state detected (old kit), short wait after slam")
			await _wait_elapsed(slam_t, 1.4, 2.0)
		var t_exp: float = _now()
		var imgs4: Array[Image] = []
		var ts4: Array[float] = []
		for off: float in [0.0, 0.15, 0.30, 0.46, 0.62, 0.78]:
			await _wait_elapsed(t_exp, off, 2.5)
			var img4: Image = await _grab()
			if img4 != null:
				imgs4.append(img4)
				ts4.append(_now() - t_exp)
		_save_frames("x_expire", imgs4, ts4)
	await _wait(0.05)


func _wait_x_expire_state(dur_s: float, shatter_s: float, slam_t: float) -> void:
	var max_s: float = GritConfig.tempest_num("tempest_odinforce_max_duration_s", 28.0)
	var has_api: bool = _odinforce_has_bool_api() or _odinforce_left() != null
	if has_api:
		# Wait until the last instant of the buff, then capture the shatter.
		await _wait_until(func() -> bool:
			var l: Variant = _odinforce_left()
			if l != null and float(l) <= shatter_s * 1.15:
				return true
			if not _odinforce_active():
				return true
			return _now() - slam_t > max_s + 2.0
		, max_s + 4.0)
	else:
		# Mesh-only detection: wait until the helmet/effect meshes go away.
		await _wait_until(func() -> bool:
			return not _new_hero_mesh_visible() or _now() - slam_t > max_s + 2.0
		, max_s + 4.0)

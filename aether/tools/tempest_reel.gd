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
##   lmb_1, lmb_2, lmb_3, rmb_out, rmb_hit, rmb_embed, rmb_tug, rmb_recall,
##   q_windup, q_lance, q_lance_odin, e_jump, e_stormfall, e_stormfall_odin,
##   x_windup, x_slam, x_active, odin_close, x_expire, lobby_stand
##
## Single-frame shots save <shot>.png; sequence shots save <shot>_00.png ..; every shot gets <shot>_strip.png.

const ALL_SHOTS: Array[String] = [
	"gear_idle_front", "gear_idle_back", "face_close", "run_back",
	"flight_hover", "flight_strafe", "flight_bank", "flight_climb_dive", "flight_cruise", "flight_boost", "flight_brake",
	"lmb_1", "lmb_2", "lmb_3", "rmb_out", "rmb_hit", "rmb_embed", "rmb_tug", "rmb_recall",
	"q_windup", "q_lance", "q_lance_odin", "e_jump", "e_stormfall", "e_stormfall_odin",
	"x_windup", "x_slam", "x_active", "odin_close", "x_expire",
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
			"q_windup", "q_lance", "q_lance_odin":
				await _shot_q(name)
			"e_jump", "e_stormfall", "e_stormfall_odin":
				await _shot_e(name)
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
			"rmb_embed":
				await _shot_rmb("rmb_embed")
			"rmb_tug":
				await _shot_rmb("rmb_tug")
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
		elif mode == "rmb_tug" or mode == "rmb_recall":
			fov = 46.0
		elif mode == "rmb_out" or mode == "rmb_hit":
			fov = 48.0
		elif mode == "q_windup":
			fov = 50.0
		elif mode == "q_lance":
			fov = 52.0
		elif mode == "e_jump":
			fov = 60.0
		elif mode == "e_stormfall":
			fov = 52.0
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
		"rmb_out":
			# Close 3/4 chase on the accelerating axe: release + hero in frame 0, then the widening wake and far pylon.
			var h_out: StormHammer = _find_hammer()
			if h_out != null and is_instance_valid(h_out):
				var hp_out: Vector3 = h_out.global_position
				pos = hp_out - f * 7.2 + r * 2.4 + up * 0.8
				tgt = hp_out + f * 0.9 + up * 0.1
			else:
				pos = p - f * 7.2 + r * 2.4 + up * 0.8
				tgt = p + f * 0.9 + up * 0.1
		"rmb_hit":
			# 3/4 chase one step wider than rmb_out so the foe line, the pierce bursts and the far embed all read.
			var h_hit: StormHammer = _find_hammer()
			if h_hit != null and is_instance_valid(h_hit):
				var hp_hit: Vector3 = h_hit.global_position
				pos = hp_hit - f * 7.8 + r * 2.8 + up * 1.1
				tgt = hp_hit + f * 0.6 + up * 0.25
			else:
				pos = p - f * 7.8 + r * 2.8 + up * 1.1
				tgt = p + f * 0.6 + up * 0.25
		"rmb_embed":
			# Close 3/4 front-side inspection of the embedded axe + crackle, wherever it bit in.
			var h_embed: StormHammer = _find_hammer()
			var at_embed: Vector3 = h_embed.global_position if h_embed != null else p + f * 13.0 + Vector3.DOWN * 0.8
			pos = at_embed + r * 2.2 - f * 2.2 + up * 1.15
			tgt = at_embed + up * 0.32
		"rmb_tug":
			# Wide side-front framing that keeps Tempest, the embedded axe and the tension bolt in one picture.
			var h_tug: StormHammer = _find_hammer()
			var at_tug: Vector3 = h_tug.global_position if h_tug != null else p + f * 13.5 + Vector3.DOWN * 0.8
			var mid_tug: Vector3 = (p + at_tug) * 0.5
			pos = mid_tug + r * 11.5 - f * 2.2 + up * 3.0
			tgt = mid_tug + up * 0.45
		"rmb_recall":
			# Fixed wide side-front framing of the whole throw/return lane so the haul home crosses the frame.
			var mid_recall: Vector3 = p + f * 6.8
			pos = mid_recall + r * 12.5 - f * 2.0 + up * 3.2
			tgt = mid_recall + up * 0.35
		"q_windup":
			# Elevated 3/4 from his right-front: Tempest's full windup pose + crackling axe, darkening sky and the ~12 m cluster.
			pos = p + f * 2.0 + r * 9.5 + up * 3.2
			tgt = p + f * 5.6 + up * 1.1
		"q_lance":
			# Elevated 3/4 from behind-right: Tempest near-left, the full lance lane (to ~26 m) and the 5-foe cluster.
			pos = p - f * 7.2 + r * 9.8 + up * 5.2
			tgt = p + f * 8.2 + up * 1.05
		"e_jump":
			# Fixed 3/4 front-side frame covering the floor, the 5.5 m vault apex and the axe-down dive with headroom.
			var jump_base: Vector3 = Vector3(HOME.x, 0.25, HOME.z)
			pos = jump_base + f * 6.8 + r * 8.4 + up * 3.4
			tgt = jump_base + f * 1.2 + up * 3.35
		"e_stormfall":
			# Elevated 3/4 from behind-right: Tempest mid-frame, radial crater at his landing point + 3 forward waves.
			pos = p - f * 6.8 + r * 10.4 + up * 5.6
			tgt = p + f * 6.6 + up * 0.85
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


func _pack_hit_count() -> int:
	var n: int = 0
	for foe: EnemyBase in _pack:
		if is_instance_valid(foe) and not foe.is_queued_for_deletion() and not foe.is_dead() and foe.get_hp() < PACK_INFLATED_HP - 0.5:
			n += 1
	return n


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


## Places one foe per relative spot (x, y, z from HOME, hero faces -Z); extra pack members are parked far away.
func _place_pack_spots(spots: Array[Vector3]) -> void:
	for i: int in _pack.size():
		var foe: EnemyBase = _pack[i]
		if not is_instance_valid(foe) or foe.is_queued_for_deletion():
			continue
		var at: Vector3
		if i < spots.size():
			at = Vector3(HOME.x + spots[i].x, 0.05 + spots[i].y, HOME.z + spots[i].z)
		else:
			at = Vector3(HOME.x + 70.0 + float(i) * 2.2, 0.05, HOME.z + 70.0)
		foe.global_position = at
		foe.velocity = Vector3.ZERO
		foe.reset_physics_interpolation()
		var vis: Node3D = foe.get("_visual") as Node3D
		if vis != null:
			vis.rotation.y = atan2(HOME.x - at.x, HOME.z - at.z)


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


# --- Stage 4 RMB helpers -------------------------------------------------------------------------

func _wait_throw_ready() -> void:
	if _now() - _last_rmb_throw < 0.95:
		await _wait_until(func() -> bool: return _now() - _last_rmb_throw >= 0.95, 1.1)


## Taps RMB for a clean throw (short enough to never trip the recall hold) and returns the time the axe appeared.
func _throw_hammer_tap() -> float:
	await _wait_throw_ready()
	var before: StormHammer = _find_hammer()
	for _attempt: int in 3:
		Input.action_press("fire_missiles")
		_auto_release("fire_missiles", 0.05)
		_last_attack = _now()
		_last_rmb_throw = _now()
		var ok: bool = await _wait_until(func() -> bool:
			var h: StormHammer = _find_hammer()
			return h != null and h != before
		, 0.28, true)
		if ok:
			return _now()
		Input.action_release("fire_missiles")
		await _wait(0.12)
	return -1.0


## Sets the look pitch directly through the rig's public nudge (negative looks down), independent of prior shots.
func _set_aim_pitch(pitch: float) -> void:
	if _hero == null or not is_instance_valid(_hero):
		return
	var rig: HeroCamera = _hero.get_camera_rig()
	if rig == null:
		return
	var cur_v: Variant = rig.get("_pitch")
	var cur: float = float(cur_v) if (cur_v is float or cur_v is int) else -0.12
	rig.nudge_look(0.0, pitch - cur)


## Bisects the look pitch (with the real game camera live) until the aim ray meets the arena floor `target_m`
## ahead of Tempest — exactly the point throw_hammer() aims at when no enemy is targeted.
func _aim_floor_distance(target_m: float) -> void:
	var lo: float = -0.55
	var hi: float = 0.08
	for _i: int in 10:
		var mid: float = (lo + hi) * 0.5
		_set_aim_pitch(mid)
		await get_tree().process_frame
		await get_tree().process_frame
		var pt: Vector3 = _hero.get_aim_point(120.0)
		var d: float = Vector2(pt.x - _hero.global_position.x, pt.z - _hero.global_position.z).length()
		var on_floor: bool = pt.y <= _hero.global_position.y + 0.35
		if on_floor and d < target_m:
			lo = mid
		else:
			hi = mid
	_set_aim_pitch((lo + hi) * 0.5)
	await get_tree().process_frame
	await get_tree().process_frame


## Lines the pack straight down the throw lane (-Z) so the accelerating axe pierces every light foe in turn.
func _place_pack_line() -> void:
	for i: int in _pack.size():
		var foe: EnemyBase = _pack[i]
		if not is_instance_valid(foe) or foe.is_queued_for_deletion():
			continue
		var at: Vector3 = Vector3(HOME.x, 0.05, HOME.z - 4.0 - 1.5 * float(i))
		foe.global_position = at
		foe.velocity = Vector3.ZERO
		foe.reset_physics_interpolation()
		var vis: Node3D = foe.get("_visual") as Node3D
		if vis != null:
			vis.rotation.y = atan2(HOME.x - at.x, HOME.z - at.z)


func _nearest_frame(times: Array[float], target: float, from_idx: int = 0, to_idx: int = -1) -> int:
	if times.is_empty():
		return -1
	var lo: int = clampi(from_idx, 0, times.size() - 1)
	var hi: int = times.size() - 1 if to_idx < 0 else clampi(to_idx, lo, times.size() - 1)
	var best: int = lo
	var best_d: float = INF
	for i: int in range(lo, hi + 1):
		var d: float = absf(times[i] - target)
		if d < best_d:
			best_d = d
			best = i
	return best


## Keeps chosen frame indices unique and chronological, padding to `want` from an evenly spread fallback.
func _finalize_indices(picked: Array[int], count: int, want: int) -> Array[int]:
	var out: Array[int] = []
	for idx: int in picked:
		if idx >= 0 and idx < count and not out.has(idx):
			out.append(idx)
	if out.size() < want and count > 0:
		for k: int in want:
			var sp: int = clampi(int(round(float(k) * float(count - 1) / float(maxi(1, want - 1)))), 0, count - 1)
			if not out.has(sp) and out.size() < want:
				out.append(sp)
		for k2: int in range(count - 1, -1, -1):
			if out.size() >= want:
				break
			if not out.has(k2):
				out.append(k2)
	out.sort()
	return out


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


## Repeatable between-shot cleanup: removes StormFx scorch meshes and StormSmoke particles (unlike the one-time
## _clear_ground_fx), so an Odinforce slam crater never lingers under a later comparison shot.
func _clear_storm_residue() -> void:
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
				mi.queue_free()
	for node2: Node in get_tree().root.find_children("*", "GPUParticles3D", true, false):
		var p: GPUParticles3D = node2 as GPUParticles3D
		if p != null and not p.is_queued_for_deletion() and str(p.name).contains("StormSmoke"):
			p.queue_free()
	await get_tree().process_frame


## Clears Odinforce cleanly (drops the remaining timer so the host ends the buff) and waits for it to turn off.
func _end_odinforce() -> void:
	if _combat == null:
		return
	var active: bool = bool(_combat.call("is_odinforce")) if _combat.has_method("is_odinforce") else _odinforce_active()
	if not active:
		return
	_combat.set("_odin_left", 0.02)
	var off: bool = await _wait_until(func() -> bool:
		return not (bool(_combat.call("is_odinforce")) if _combat.has_method("is_odinforce") else _odinforce_active())
	, 1.2, true)
	if not off:
		if _combat.has_method("_rpc_odinforce"):
			_combat.call("_rpc_odinforce", false, 0.0, 0.0)
		else:
			_combat.set("_odin_on", false)
		await _wait_until(func() -> bool:
			return not (bool(_combat.call("is_odinforce")) if _combat.has_method("is_odinforce") else _odinforce_active())
		, 0.5, true)
	await get_tree().process_frame


## Grants a super charge and taps X until Odinforce is actually ON (windup + slam included).
func _activate_odinforce() -> bool:
	if _hero == null or _combat == null:
		return false
	if _combat.has_method("is_odinforce") and bool(_combat.call("is_odinforce")):
		return true
	_hero.apply_super_charge()
	await get_tree().process_frame
	Input.action_press("ultimate_x")
	_auto_release("ultimate_x", 0.055)
	var on: bool = await _wait_until(func() -> bool:
		if _combat.has_method("is_odinforce"):
			return bool(_combat.call("is_odinforce"))
		return _odinforce_active()
	, 4.5)
	if not on:
		# One retry in case the tap landed during an animation lock.
		await _wait(0.15)
		_hero.apply_super_charge()
		Input.action_press("ultimate_x")
		_auto_release("ultimate_x", 0.055)
		on = await _wait_until(func() -> bool:
			if _combat.has_method("is_odinforce"):
				return bool(_combat.call("is_odinforce"))
			return _odinforce_active()
		, 4.5)
	if on:
		_odinforce_seen = true
		await get_tree().physics_frame
	return on


## Faces the staged lane (-Z) with level aim so the lance / wave fan goes straight down the arena.
func _face_stage_front() -> void:
	if _hero == null or not is_instance_valid(_hero):
		return
	_hero.get_camera_rig().set_yaw(0.0)
	_set_aim_pitch(0.0)
	_hero.face_aim(0.6)


## Fresh pack for the shot, placed on `spots` (relative to HOME, hero facing -Z) with inflated HP so every foe survives.
func _spawn_cluster(spots: Array[Vector3]) -> void:
	await _clear_pack_now()
	await _spawn_pack()
	_place_pack_spots(spots)
	_set_pack_hp_inflated(true)
	await get_tree().physics_frame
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
	match shot:
		"rmb_out":
			# Stage on the real game camera so the aim ray is live, then throw level at the far SwingPylon (~47 m).
			await _clear_pack_now()
			await _clear_ground_fx()
			await _reset_hero()
			await _set_cam("game")
			_set_aim_pitch(0.0)
			_hero.face_aim(0.5)
			await _wait(0.12)
			var t_out: float = await _throw_hammer_tap()
			if t_out < 0.0:
				print("TEMPEST REEL FAIL rmb_out: throw never started")
				_failed += 1
			else:
				if _cam_arg == "game":
					await _set_cam("rmb_out")
				else:
					await _set_cam(_cam_arg)
				var f_out: Array[Image] = []
				var t_out_l: Array[float] = []
				var spd_out: Array[float] = []
				var leg_out: Array[int] = []
				var dist_out: Array[float] = []
				while true:
					var img: Image = await _grab()
					var t: float = _now() - t_out
					var h: StormHammer = _find_hammer()
					var leg: int = h.get_leg() if h != null else -1
					var spd: float = h.get_speed() if h != null else -1.0
					var dist: float = h.global_position.distance_to(_hero.global_position) if h != null else -1.0
					if img != null:
						f_out.append(img)
						t_out_l.append(t)
						spd_out.append(spd)
						leg_out.append(leg)
						dist_out.append(dist)
					if t >= 1.02:
						break
				var picked_out: Array[int] = []
				for target: float in [0.06, 0.25, 0.55, 0.90]:
					var idx: int = _nearest_frame(t_out_l, target)
					if idx >= 0 and not picked_out.has(idx):
						picked_out.append(idx)
				picked_out = _finalize_indices(picked_out, f_out.size(), 4)
				var chosen_out: Array[Image] = []
				var chosen_t_out: Array[float] = []
				for i: int in picked_out:
					chosen_out.append(f_out[i])
					chosen_t_out.append(t_out_l[i])
					print("TEMPEST REEL info rmb_out_speed t=%.2f speed=%.1f" % [t_out_l[i], spd_out[i]])
					print("TEMPEST REEL info rmb_out_frame t=%.2f leg=%d dist=%.1f" % [t_out_l[i], leg_out[i], dist_out[i]])
				_save_frames("rmb_out", chosen_out, chosen_t_out)
				await _dismiss_hammer()
		"rmb_hit":
			# Pack lined up down -Z: the accelerating axe pierces all six light foes and buries itself in the floor beyond.
			await _reset_hero()
			await _ensure_pack(true)
			await _set_cam("game")
			_set_aim_pitch(0.0)
			_hero.face_aim(0.5)
			_place_pack_line()
			await get_tree().physics_frame
			await get_tree().physics_frame
			await _wait(0.08)
			var hp_prev: float = _pack_hp()
			var t_hit: float = await _throw_hammer_tap()
			if t_hit < 0.0:
				print("TEMPEST REEL FAIL rmb_hit: throw never started")
				_failed += 1
				await _dismiss_hammer()
			else:
				if _cam_arg == "game":
					await _set_cam("rmb_hit")
				else:
					await _set_cam(_cam_arg)
				var f_hit: Array[Image] = []
				var t_hit_l: Array[float] = []
				var hp_hit: Array[float] = []
				var leg_hit: Array[int] = []
				var pierce_frames: Array[int] = []
				var embed_idx: int = -1
				var embed_jam: float = 0.0
				while true:
					var img2: Image = await _grab()
					var t2: float = _now() - t_hit
					var hp_now: float = _pack_hp()
					var h2: StormHammer = _find_hammer()
					var leg2: int = h2.get_leg() if h2 != null else -1
					var embedded_now: bool = h2 != null and h2.is_embedded()
					if img2 != null:
						f_hit.append(img2)
						t_hit_l.append(t2)
						hp_hit.append(hp_now)
						leg_hit.append(leg2)
						var idx2: int = f_hit.size() - 1
						if embed_idx < 0 and not embedded_now and hp_now < hp_prev - 0.001:
							pierce_frames.append(idx2)
						if embed_idx < 0 and embedded_now:
							embed_idx = idx2
							embed_jam = h2.get_jam()
					hp_prev = hp_now
					if embed_idx >= 0 and f_hit.size() - 1 - embed_idx >= 6:
						break
					if t2 >= 2.0:
						break
				var p_first: int = pierce_frames[0] if not pierce_frames.is_empty() else _nearest_frame(t_hit_l, 0.30)
				var p_mid: int = pierce_frames[pierce_frames.size() / 2] if not pierce_frames.is_empty() else _nearest_frame(t_hit_l, 0.50)
				var e_idx: int = embed_idx if embed_idx >= 0 else _nearest_frame(t_hit_l, 0.86)
				var e_post: int = mini(f_hit.size() - 1, e_idx + 6)
				var seeds_hit: Array[int] = [p_first, p_mid, e_idx, e_post]
				var picked_hit: Array[int] = _finalize_indices(seeds_hit, f_hit.size(), 4)
				var last_pierce_t: float = t_hit_l[pierce_frames[pierce_frames.size() - 1]] if not pierce_frames.is_empty() else -1.0
				var embed_t: float = t_hit_l[e_idx] if e_idx >= 0 else -1.0
				var h_emb2: StormHammer = _find_hammer()
				var embed_dist2: float = h_emb2.global_position.distance_to(_hero.global_position) if h_emb2 != null else -1.0
				print("TEMPEST REEL info rmb_hit hp_drop_frames=%d foes_hit=%d pierce_last_t=%.2f embed_t=%.2f embed_dist=%.1f jam=%.2f leg=%d" % [
					pierce_frames.size(), _pack_hit_count(), last_pierce_t, embed_t, embed_dist2, embed_jam, StormHammer.Leg.EMBEDDED])
				var chosen_hit: Array[Image] = []
				var chosen_t_hit: Array[float] = []
				for i: int in picked_hit:
					chosen_hit.append(f_hit[i])
					chosen_t_hit.append(t_hit_l[i])
					print("TEMPEST REEL info rmb_hit_frame t=%.2f hp=%.0f leg=%d" % [t_hit_l[i], hp_hit[i], leg_hit[i]])
				_save_frames("rmb_hit", chosen_hit, chosen_t_hit)
				await _dismiss_hammer()
		"rmb_embed":
			# Clear lane, aim ~13 m down into the floor so the axe bites in with real jam and stays embedded.
			await _clear_pack_now()
			await _clear_ground_fx()
			await _reset_hero()
			await _set_cam("game")
			await _aim_floor_distance(13.0)
			_hero.face_aim(0.5)
			var aim_pt: Vector3 = _hero.get_aim_point(120.0)
			print("TEMPEST REEL info rmb_embed aim dist=%.2f hit=%s" % [
				Vector2(aim_pt.x - _hero.global_position.x, aim_pt.z - _hero.global_position.z).length(), str(aim_pt)])
			var t_emb: float = await _throw_hammer_tap()
			if t_emb < 0.0:
				print("TEMPEST REEL FAIL rmb_embed: throw never started")
				_failed += 1
				await _dismiss_hammer()
			else:
				var ok_embed: bool = await _wait_until(func() -> bool:
					var h3: StormHammer = _find_hammer()
					return h3 != null and h3.is_embedded()
				, 1.8, true)
				var h3b: StormHammer = _find_hammer()
				if not ok_embed or h3b == null:
					print("TEMPEST REEL FAIL rmb_embed: hammer never embedded")
					_failed += 1
					await _dismiss_hammer()
				else:
					var jam3: float = h3b.get_jam()
					var leg3: int = h3b.get_leg()
					print("TEMPEST REEL info rmb_embed jam=%.2f leg=%d" % [jam3, leg3])
					var embed_dist: float = h3b.global_position.distance_to(_hero.global_position)
					await _set_cam("rmb_embed")
					var t_stay: float = _now()
					var f_emb: Array[Image] = []
					var t_emb_l: Array[float] = []
					for off: float in [0.10, 0.22, 0.34]:
						await _wait_elapsed(t_stay, off, 1.0)
						var img3: Image = await _grab()
						if img3 != null:
							f_emb.append(img3)
							t_emb_l.append(_now() - t_stay)
					var h3c: StormHammer = _find_hammer()
					var still_emb: bool = h3c != null and h3c.is_embedded()
					var jam3c: float = h3c.get_jam() if h3c != null else -1.0
					var leg3c: int = h3c.get_leg() if h3c != null else -1
					var last_stay_t: float = t_emb_l[t_emb_l.size() - 1] if not t_emb_l.is_empty() else -1.0
					print("TEMPEST REEL info rmb_embed_hold t=%.2f dist=%.2f still_embedded=%s jam=%.2f leg=%d" % [
						last_stay_t, embed_dist, str(still_emb), jam3c, leg3c])
					_save_frames("rmb_embed", f_emb, t_emb_l)
					await _dismiss_hammer()
		"rmb_tug":
			# Embed ~13.5 m ahead (jam >= 0.25), then tap RMB to wrench: tempest_recall_tug + bolt, sparks, rip-out pop.
			await _clear_pack_now()
			await _clear_ground_fx()
			await _reset_hero()
			await _set_cam("game")
			await _aim_floor_distance(13.5)
			_hero.face_aim(0.5)
			var aim_pt2: Vector3 = _hero.get_aim_point(120.0)
			print("TEMPEST REEL info rmb_tug aim dist=%.2f" % Vector2(aim_pt2.x - _hero.global_position.x, aim_pt2.z - _hero.global_position.z).length())
			var t_emb4: float = await _throw_hammer_tap()
			if t_emb4 < 0.0:
				print("TEMPEST REEL FAIL rmb_tug: throw never started")
				_failed += 1
				await _dismiss_hammer()
			else:
				var ok_embed4: bool = await _wait_until(func() -> bool:
					var h4: StormHammer = _find_hammer()
					return h4 != null and h4.is_embedded()
				, 1.8, true)
				var h4b: StormHammer = _find_hammer()
				if not ok_embed4 or h4b == null:
					print("TEMPEST REEL FAIL rmb_tug: hammer never embedded")
					_failed += 1
					await _dismiss_hammer()
				else:
					var jam4: float = h4b.get_jam()
					print("TEMPEST REEL info rmb_tug jam=%.2f leg=%d" % [jam4, h4b.get_leg()])
					if jam4 < 0.25:
						print("TEMPEST REEL WARN rmb_tug jam=%.2f below 0.25" % jam4)
					await _set_cam("rmb_tug")
					await _wait(0.10)
					var t_tug: float = _now()
					Input.action_press("fire_missiles")
					_auto_release("fire_missiles", 0.05)
					_last_attack = _now()
					var f_tug: Array[Image] = []
					var t_tug_l: Array[float] = []
					var leg_tug: Array[int] = []
					var jam_tug: Array[float] = []
					var first_wrench_idx: int = -1
					var last_wrench_idx: int = -1
					var pop_idx: int = -1
					var back_after: int = 0
					var wrench_est: float = GritConfig.tempest_num("tempest_embed_tug_base_s", 0.18) + jam4 * GritConfig.tempest_num("tempest_embed_tug_max_s", 1.35)
					while true:
						var img4: Image = await _grab()
						var t4: float = _now() - t_tug
						var h4c: StormHammer = _find_hammer()
						var leg4: int = h4c.get_leg() if h4c != null else -1
						var jam_now: float = h4c.get_jam() if h4c != null else -1.0
						if img4 != null:
							f_tug.append(img4)
							t_tug_l.append(t4)
							leg_tug.append(leg4)
							jam_tug.append(jam_now)
							var idx4: int = f_tug.size() - 1
							if leg4 == StormHammer.Leg.WRENCHING:
								if first_wrench_idx < 0:
									first_wrench_idx = idx4
								last_wrench_idx = idx4
							elif leg4 == StormHammer.Leg.BACK:
								if pop_idx < 0:
									pop_idx = idx4
								back_after += 1
						if pop_idx >= 0 and (back_after >= 5 or h4c == null):
							break
						if t4 >= wrench_est + 1.8:
							break
					var idx_a: int = first_wrench_idx
					var idx_b: int = last_wrench_idx
					var idx_c: int = last_wrench_idx
					if first_wrench_idx >= 0 and last_wrench_idx >= first_wrench_idx:
						var wt0: float = t_tug_l[first_wrench_idx]
						var wt1: float = t_tug_l[last_wrench_idx]
						var wsp: float = maxf(0.0, wt1 - wt0)
						idx_a = _nearest_frame(t_tug_l, wt0 + minf(0.06, wsp * 0.2), first_wrench_idx, last_wrench_idx)
						idx_b = _nearest_frame(t_tug_l, wt0 + wsp * 0.5, first_wrench_idx, last_wrench_idx)
						idx_c = last_wrench_idx
					else:
						idx_a = _nearest_frame(t_tug_l, 0.10)
						idx_b = _nearest_frame(t_tug_l, 0.30)
						idx_c = _nearest_frame(t_tug_l, 0.50)
					var idx_d: int = mini(f_tug.size() - 1, pop_idx + 1) if pop_idx >= 0 else f_tug.size() - 1
					var seeds_tug: Array[int] = [idx_a, idx_b, idx_c, idx_d]
					var picked_tug: Array[int] = _finalize_indices(seeds_tug, f_tug.size(), 4)
					var wrench_span: float = t_tug_l[last_wrench_idx] - t_tug_l[first_wrench_idx] if (first_wrench_idx >= 0 and last_wrench_idx >= first_wrench_idx) else -1.0
					var pop_t: float = t_tug_l[pop_idx] if pop_idx >= 0 else -1.0
					print("TEMPEST REEL info rmb_tug wrench_s=%.2f pop_t=%.2f wrench_span=%.2f frames=%d" % [wrench_est, pop_t, wrench_span, f_tug.size()])
					var chosen_tug: Array[Image] = []
					var chosen_t_tug: Array[float] = []
					for i: int in picked_tug:
						chosen_tug.append(f_tug[i])
						chosen_t_tug.append(t_tug_l[i])
						print("TEMPEST REEL info rmb_tug_frame t=%.2f leg=%d jam=%.2f" % [t_tug_l[i], leg_tug[i], jam_tug[i]])
					_save_frames("rmb_tug", chosen_tug, chosen_t_tug)
					await _wait_until(func() -> bool: return _find_hammer() == null, 1.2)
					await _dismiss_hammer()
		"rmb_recall":
			# Embed ~13.5 m ahead, then HOLD RMB: wrench speedup -> rip-out -> accelerating haul home -> tempest_recall_catch.
			await _clear_pack_now()
			await _clear_ground_fx()
			await _reset_hero()
			await _set_cam("game")
			await _aim_floor_distance(13.5)
			_hero.face_aim(0.5)
			var t_emb5: float = await _throw_hammer_tap()
			if t_emb5 < 0.0:
				print("TEMPEST REEL FAIL rmb_recall: throw never started")
				_failed += 1
				await _dismiss_hammer()
			else:
				var ok_embed5: bool = await _wait_until(func() -> bool:
					var h5: StormHammer = _find_hammer()
					return h5 != null and h5.is_embedded()
				, 1.8, true)
				var h5b: StormHammer = _find_hammer()
				if not ok_embed5 or h5b == null:
					print("TEMPEST REEL FAIL rmb_recall: hammer never embedded")
					_failed += 1
					await _dismiss_hammer()
				else:
					var jam5: float = h5b.get_jam()
					var leg5: int = h5b.get_leg()
					var dist_embed5: float = h5b.global_position.distance_to(_hero.global_position + Vector3.UP * 1.2)
					print("TEMPEST REEL info rmb_recall jam=%.2f leg=%d dist=%.2f" % [jam5, leg5, dist_embed5])
					await _set_cam("rmb_recall")
					await _wait(0.10)
					var t_hold: float = _now()
					Input.action_press("fire_missiles")
					_last_attack = _now()
					var f_rec: Array[Image] = []
					var t_rec_l: Array[float] = []
					var leg_rec: Array[int] = []
					var spd_rec: Array[float] = []
					var dist_rec: Array[float] = []
					var caught_idx: int = -1
					var t_catch: float = -1.0
					while true:
						var img5: Image = await _grab()
						var t5: float = _now() - t_hold
						var h5c: StormHammer = _find_hammer()
						var leg_now: int = h5c.get_leg() if h5c != null else -1
						var spd_now: float = h5c.get_speed() if h5c != null else 0.0
						var dist_now: float = h5c.global_position.distance_to(_hero.global_position + Vector3.UP * 1.2) if h5c != null else -1.0
						if img5 != null:
							f_rec.append(img5)
							t_rec_l.append(t5)
							leg_rec.append(leg_now)
							spd_rec.append(spd_now)
							dist_rec.append(dist_now)
							if h5c == null and caught_idx < 0:
								caught_idx = f_rec.size() - 1
								t_catch = t5
						if caught_idx >= 0 and t5 - t_catch >= 0.22:
							break
						if t5 >= 2.8:
							break
					Input.action_release("fire_missiles")
					var idx_early: int = -1
					var idx_late: int = -1
					var best_e: float = INF
					var best_l: float = INF
					for i: int in f_rec.size():
						if leg_rec[i] != StormHammer.Leg.BACK:
							continue
						var de: float = absf(dist_rec[i] - dist_embed5 * 0.72)
						if de < best_e:
							best_e = de
							idx_early = i
						var dl: float = absf(dist_rec[i] - 3.2)
						if dl < best_l:
							best_l = dl
							idx_late = i
					if idx_early < 0:
						idx_early = _nearest_frame(t_rec_l, maxf(0.0, (t_catch if t_catch >= 0.0 else t_rec_l[t_rec_l.size() - 1]) - 0.16))
					if idx_late < 0:
						idx_late = _nearest_frame(t_rec_l, maxf(0.0, (t_catch if t_catch >= 0.0 else t_rec_l[t_rec_l.size() - 1]) - 0.05))
					var idx_catch1: int = _nearest_frame(t_rec_l, t_catch + 0.03, caught_idx if caught_idx >= 0 else 0) if caught_idx >= 0 else _nearest_frame(t_rec_l, t_rec_l[t_rec_l.size() - 1] * 0.85)
					var idx_catch2: int = _nearest_frame(t_rec_l, t_catch + 0.16, caught_idx if caught_idx >= 0 else 0) if caught_idx >= 0 else _nearest_frame(t_rec_l, t_rec_l[t_rec_l.size() - 1] * 0.97)
					var seeds_rec: Array[int] = [idx_early, idx_late, idx_catch1, idx_catch2]
					var picked_rec: Array[int] = _finalize_indices(seeds_rec, f_rec.size(), 4)
					print("TEMPEST REEL info rmb_recall_catch caught=%s catch_t=%.2f frames=%d" % [str(caught_idx >= 0), t_catch, f_rec.size()])
					var chosen_rec: Array[Image] = []
					var chosen_t_rec: Array[float] = []
					for i: int in picked_rec:
						chosen_rec.append(f_rec[i])
						chosen_t_rec.append(t_rec_l[i])
						print("TEMPEST REEL info rmb_recall_frame t=%.2f leg=%d dist=%.1f speed=%.1f" % [t_rec_l[i], leg_rec[i], dist_rec[i], spd_rec[i]])
					_save_frames("rmb_recall", chosen_rec, chosen_t_rec)
					await _dismiss_hammer()
	await _wait(0.05)


## Q: q_windup (0.50 s Storm Lance charge, 4-foe cluster ~12 m), q_lance (Odinforce OFF release, 5 foes 8-20 m)
## and q_lance_odin (same release while Odinforce is ON: gold/white-hot lance).
func _shot_q(name: String) -> void:
	var odin: bool = name == "q_lance_odin"
	var want_windup: bool = name == "q_windup"
	await _end_odinforce()
	await _reset_hero()
	if odin:
		await _clear_pack_now()
		if not await _activate_odinforce():
			print("TEMPEST REEL FAIL %s: Odinforce never activated" % name)
			_failed += 1
			return
		await _wait(0.85)
		await _clear_storm_residue()
	var spots: Array[Vector3]
	if want_windup:
		spots = [
			Vector3(-2.4, 0.0, -10.9), Vector3(0.0, 0.0, -11.0),
			Vector3(2.4, 0.0, -11.0), Vector3(0.2, 0.0, -13.6),
		]
	else:
		spots = [
			Vector3(0.0, 0.0, -9.0), Vector3(1.4, 0.0, -12.5), Vector3(-1.5, 0.0, -17.0),
			Vector3(6.2, 0.0, -13.0), Vector3(-6.2, 0.0, -16.0),
		]
	await _spawn_cluster(spots)
	_zero_cooldowns()
	_face_stage_front()
	await _set_cam("q_windup" if want_windup else "q_lance")
	await _wait(0.14)
	var hp0: float = _pack_hp()
	var t_press: float = _now()
	Input.action_press("special_q")
	_auto_release("special_q", 0.05)
	var started: bool = await _wait_until(func() -> bool:
		if _combat.has_method("is_storm_calling"):
			return bool(_combat.call("is_storm_calling")) or _cooldown("q") > 0.0
		return _cooldown("q") > 0.0
	, 0.35, true)
	if not started:
		print("TEMPEST REEL FAIL %s: Storm Lance did not start (energy=%.0f cd_q=%.2f)" % [name, _combat.energy, _cooldown("q")])
		_failed += 1
		await _end_odinforce()
		return
	if want_windup:
		var w_imgs: Array[Image] = []
		var w_ts: Array[float] = []
		for off: float in [0.12, 0.27, 0.42]:
			await _wait_elapsed(t_press, off, 1.5)
			await _grab_into(w_imgs, w_ts, t_press)
		print("TEMPEST REEL info q_windup foes_hit=%d odin=%s frames=%d" % [
			_pack_hit_count(), str(odin), w_imgs.size()])
		_save_frames("q_windup", w_imgs, w_ts)
		await _wait_until(func() -> bool:
			if _combat.has_method("is_storm_calling"):
				return not bool(_combat.call("is_storm_calling"))
			return _pack_hp() < hp0 - 0.001
		, 1.5)
		await _wait(0.95)
	else:
		var released: bool = await _wait_until(func() -> bool:
			if _combat.has_method("is_storm_calling"):
				return not bool(_combat.call("is_storm_calling"))
			return _pack_hp() < hp0 - 0.001
		, 1.5, true)
		var t_rel: float = _now()
		if not released:
			print("TEMPEST REEL FAIL %s: Storm Lance never released" % name)
			_failed += 1
		else:
			var l_imgs: Array[Image] = []
			var l_ts: Array[float] = []
			for off: float in [0.0, 0.055, 0.125, 0.21]:
				await _wait_elapsed(t_rel, off, 1.5)
				await _grab_into(l_imgs, l_ts, t_press)
			var odin_now: bool = bool(_combat.call("is_odinforce")) if _combat.has_method("is_odinforce") else _odinforce_active()
			print("TEMPEST REEL info %s foes_hit=%d odin=%s windup_s=%.2f first_frame_t=%.2f frames=%d" % [
				name, _pack_hit_count(), str(odin_now), t_rel - t_press, l_ts[0] if not l_ts.is_empty() else -1.0, l_imgs.size()])
			_save_frames(name, l_imgs, l_ts)
		await _wait(0.95)
	if odin:
		await _end_odinforce()
		_hero.apply_super_charge()
		await _wait(0.5)
	await _clear_storm_residue()


## E: e_jump (5.5 m Stormfall vault + axe-down transition), e_stormfall (Odinforce OFF impact) and
## e_stormfall_odin (same impact while Odinforce is ON: gold/white-hot crater + 3 gold ground waves).
func _shot_e(name: String) -> void:
	var odin: bool = name == "e_stormfall_odin"
	var want_jump: bool = name == "e_jump"
	await _end_odinforce()
	await _reset_hero()
	if odin:
		await _clear_pack_now()
		if not await _activate_odinforce():
			print("TEMPEST REEL FAIL %s: Odinforce never activated" % name)
			_failed += 1
			return
		await _wait(0.85)
		await _clear_storm_residue()
	if want_jump:
		await _clear_pack_now()
	else:
		var spots: Array[Vector3] = [
			Vector3(0.0, 0.0, -11.0), Vector3(-4.8, 0.0, -10.5), Vector3(4.8, 0.0, -10.5),
			Vector3(0.0, 0.0, -15.5), Vector3(5.8, 0.0, -15.0),
		]
		await _spawn_cluster(spots)
	_zero_cooldowns()
	_face_stage_front()
	await _set_cam("e_jump" if want_jump else "e_stormfall")
	await _wait(0.14)
	var start_y: float = _hero.global_position.y
	var t_press: float = _now()
	Input.action_press("special_e")
	_auto_release("special_e", 0.055)
	var started: bool = await _wait_until(func() -> bool:
		return _cooldown("e") > 0.0 or not _hero.is_on_floor() \
			or (bool(_combat.call("is_stormfalling")) if _combat.has_method("is_stormfalling") else false)
	, 0.35, true)
	if not started:
		# Fallback for hold-to-leap semantics: hold briefly, then release.
		Input.action_press("special_e")
		await _wait(0.22)
		Input.action_release("special_e")
		started = await _wait_until(func() -> bool:
			return _cooldown("e") > 0.0 or not _hero.is_on_floor() \
				or (bool(_combat.call("is_stormfalling")) if _combat.has_method("is_stormfalling") else false)
		, 0.5, true)
	if not started:
		print("TEMPEST REEL FAIL %s: Stormfall did not start (energy=%.0f cd_e=%.2f)" % [name, _combat.energy, _cooldown("e")])
		_failed += 1
		await _end_odinforce()
		return
	var was_air: bool = await _wait_until(func() -> bool:
		return not _hero.is_on_floor() or _hero.global_position.y - start_y > 0.4 or _hero.velocity.y > 3.0
	, 0.5, true)
	if not was_air:
		print("TEMPEST REEL WARN %s: leap did not leave the ground (dy=%.2f)" % [name, _hero.global_position.y - start_y])
	if want_jump:
		var j_imgs: Array[Image] = []
		var j_ts: Array[float] = []
		var apex_dy: float = 0.0
		var deadline: float = _now() + 0.6
		while _now() < deadline and _hero.global_position.y - start_y < 1.6:
			apex_dy = maxf(apex_dy, _hero.global_position.y - start_y)
			await get_tree().physics_frame
		await _grab_into(j_imgs, j_ts, t_press)
		deadline = _now() + 0.7
		while _now() < deadline:
			var dy: float = _hero.global_position.y - start_y
			apex_dy = maxf(apex_dy, dy)
			if dy >= 4.4 or _hero.velocity.y <= -8.0:
				break
			await get_tree().physics_frame
		await _grab_into(j_imgs, j_ts, t_press)
		deadline = _now() + 0.7
		while _now() < deadline and _hero.velocity.y > -18.0 and not _hero.is_on_floor():
			await get_tree().physics_frame
		apex_dy = maxf(apex_dy, _hero.global_position.y - start_y)
		await _grab_into(j_imgs, j_ts, t_press)
		print("TEMPEST REEL info e_jump foes_hit=%d odin=%s apex_dy=%.2f frames=%d" % [
			_pack_hit_count(), str(odin), apex_dy, j_imgs.size()])
		_save_frames("e_jump", j_imgs, j_ts)
		await _wait_until(func() -> bool:
			var falling: bool = bool(_combat.call("is_stormfalling")) if _combat.has_method("is_stormfalling") else false
			return _hero.is_on_floor() and not falling
		, 3.0, true)
		await _wait(0.95)
	else:
		var landed: bool = await _wait_until(func() -> bool:
			var falling: bool = bool(_combat.call("is_stormfalling")) if _combat.has_method("is_stormfalling") else false
			return _hero.is_on_floor() and not falling and _hero.velocity.y <= 1.0
		, 4.0, true)
		var t_land: float = _now()
		if not landed:
			print("TEMPEST REEL FAIL %s: Stormfall landing not detected" % name)
			_failed += 1
		else:
			var e_imgs: Array[Image] = []
			var e_ts: Array[float] = []
			for off: float in [0.0, 0.11, 0.27, 0.5]:
				await _wait_elapsed(t_land, off, 1.5)
				await _grab_into(e_imgs, e_ts, t_land)
			var odin_now: bool = bool(_combat.call("is_odinforce")) if _combat.has_method("is_odinforce") else _odinforce_active()
			print("TEMPEST REEL info %s foes_hit=%d odin=%s land_p=%s frames=%d" % [
				name, _pack_hit_count(), str(odin_now), str(_hero.global_position), e_imgs.size()])
			_save_frames(name, e_imgs, e_ts)
		await _wait(0.95)
	if odin:
		await _end_odinforce()
		_hero.apply_super_charge()
		await _wait(0.5)
	await _clear_storm_residue()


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

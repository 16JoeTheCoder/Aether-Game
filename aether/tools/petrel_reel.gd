extends Node3D

## Dev tool: what Petrel looks like in the air and under arms. Two modes:
##   Contact sheets (old): gdq --path aether --resolution 640x360 res://tools/petrel_reel.tscn -- --part hover|fly|pace|arms --out <dir> [--side]
##   Single shots in the live test world (Part B): -- --shot=<name> --out=<dir> [--resolution 1280x720]
##     shots: refocuser_cast, refocuser_deploy, refocuser_loop, refocuser_pulse, refocuser_retract,
##            refocuser_back, refocuser_side, refocuser_front,
##            suit_front, suit_back, suit_side, helmet, plate_loss,
##            finisher_windup, finisher_strike, finisher_hold, finisher_settle
##     `--shot=all` runs every shot in one session.

const SHOTS: Array[String] = [
	"refocuser_cast", "refocuser_deploy", "refocuser_loop", "refocuser_pulse", "refocuser_retract",
	"refocuser_back", "refocuser_side", "refocuser_front",
	"suit_front", "suit_back", "suit_side", "helmet", "plate_loss",
	"finisher_windup", "finisher_strike", "finisher_hold", "finisher_settle",
]
const DECK: Vector3 = Vector3(0, 40, 120)

var _world: TestWorld
var _net: NetManager
var _hero: PetrelHero
var _eye: Camera3D

const ACTIONS: Array[String] = ["move_forward", "move_back", "move_left", "move_right", "jump_ascend", "jet_boost", "descend_crouch", "air_brake_roll", "fire_repulsor", "fire_missiles", "special_q", "special_e", "ultimate_x"]

const TILE: Vector2i = Vector2i(300, 300)
const S: Dictionary = {"hang": GameTypes.MovementState.HOVER, "cruise": GameTypes.MovementState.FLIGHT_CRUISE, "boost": GameTypes.MovementState.FLIGHT_BOOST, "ground": GameTypes.MovementState.GROUNDED}

## [label, seconds to get into it, seconds filmed, steps]. Step: [from second, state, velocity (his left, up, ahead), turn rad/s, action].
var _parts: Dictionary = {
	"hover": [
		["hover (three idles)", 0.8, 13.0, [[0.0, "hang", Vector3.ZERO, 0.0, ""]]],
		["drift ahead", 0.6, 1.4, [[0.0, "hang", Vector3(0, 0, 11), 0.0, ""]]],
		["drift back", 0.6, 1.4, [[0.0, "hang", Vector3(0, 0, -11), 0.0, ""]]],
		["strafe left", 0.6, 1.4, [[0.0, "hang", Vector3(11, 0, 0), 0.0, ""]]],
		["strafe right", 0.6, 1.4, [[0.0, "hang", Vector3(-11, 0, 0), 0.0, ""]]],
		["rise, sink", 0.5, 2.0, [[0.0, "hang", Vector3(0, 10, 0), 0.0, ""], [1.4, "hang", Vector3(0, -10, 0), 0.0, ""]]],
	],
	"fly": [
		["cruise", 0.8, 1.6, [[0.0, "cruise", Vector3(0, 0, 30), 0.0, ""]]],
		["cruise, left turn", 0.8, 1.6, [[0.0, "cruise", Vector3(0, 0, 30), 1.6, ""]]],
		["cruise, right turn", 0.8, 1.6, [[0.0, "cruise", Vector3(0, 0, 30), -1.6, ""]]],
		["climb, dive", 0.6, 2.2, [[0.0, "cruise", Vector3(0, 20, 22), 0.0, ""], [1.5, "cruise", Vector3(0, -22, 22), 0.0, ""]]],
		["boost, left turn", 0.8, 1.6, [[0.0, "boost", Vector3(0, 0, 62), 1.4, ""]]],
		["boost climb, dive", 0.6, 2.2, [[0.0, "boost", Vector3(0, 42, 45), 0.0, ""], [1.5, "boost", Vector3(0, -42, 45), 0.0, ""]]],
	],
	"pace": [
		["takeoff", 0.4, 0.8, [[0.0, "ground", Vector3.ZERO, 0.0, ""], [0.4, "cruise", Vector3(0, 9, 0), 0.0, ""], [0.75, "cruise", Vector3.ZERO, 0.0, ""]]],
		["hover to cruise", 0.4, 1.0, [[0.0, "cruise", Vector3.ZERO, 0.0, ""], [0.45, "cruise", Vector3(0, 0, 30), 0.0, ""]]],
		["surge into boost", 0.5, 0.8, [[0.0, "cruise", Vector3(0, 0, 30), 0.0, ""], [0.5, "boost", Vector3(0, 0, 62), 0.0, ""]]],
		["brake and catch", 0.5, 1.3, [[0.0, "cruise", Vector3(0, 0, 30), 0.0, ""], [0.55, "cruise", Vector3.ZERO, 0.0, ""]]],
		["guided fall", 0.4, 1.2, [[0.0, "cruise", Vector3(0, 0, 26), 0.0, ""], [0.45, "ground", Vector3(0, -9, 18), 0.0, "guide"]]],
		["left to right", 0.6, 1.2, [[0.0, "hang", Vector3(13, 0, 0), 0.0, ""], [0.7, "hang", Vector3(-13, 0, 0), 0.0, ""]]],
	],
	"arms": [
		["pulses, hovering", 0.3, 0.7, [[0.0, "hang", Vector3.ZERO, 0.0, ""], [0.3, "hang", Vector3.ZERO, 0.0, "pulse"]]],
		["pulses, cruising", 0.5, 0.7, [[0.0, "cruise", Vector3(0, 0, 30), 0.0, ""], [0.5, "cruise", Vector3(0, 0, 30), 0.0, "pulse"]]],
		["pulses, standing", 0.3, 0.7, [[0.0, "ground", Vector3.ZERO, 0.0, ""], [0.3, "ground", Vector3.ZERO, 0.0, "pulse"]]],
		["salvo", 0.3, 0.9, [[0.0, "hang", Vector3.ZERO, 0.0, ""], [0.3, "hang", Vector3.ZERO, 0.0, "salvo"]]],
		["nova, air", 0.3, 0.95, [[0.0, "hang", Vector3.ZERO, 0.0, ""], [0.3, "hang", Vector3.ZERO, 0.0, "petrel_nova_air"]]],
		["nova, ground", 0.3, 0.95, [[0.0, "ground", Vector3.ZERO, 0.0, ""], [0.3, "ground", Vector3.ZERO, 0.0, "petrel_nova_ground"]]],
		["unibooster: ring, ride, ring off", 0.3, 1.7, [[0.0, "cruise", Vector3(0, 0, 20), 0.0, ""], [0.3, "cruise", Vector3(0, 0, 20), 0.0, "ram"], [0.6, "boost", Vector3(0, 0, 82), 0.0, ""], [1.5, "cruise", Vector3(0, 0, 50), 0.0, "ram_fold"]]],
		["unibooster: turns, guns", 1.0, 2.0, [[0.0, "cruise", Vector3(0, 0, 20), 0.0, "ram"], [0.35, "boost", Vector3(0, 0, 82), 1.5, ""], [1.6, "boost", Vector3(0, 0, 82), -1.5, ""], [2.2, "boost", Vector3(0, 0, 82), 0.0, "pulse"]]],
		["unibooster: point, strike, out", 1.0, 1.9, [[0.0, "cruise", Vector3(0, 0, 20), 0.0, "ram"], [0.35, "boost", Vector3(0, 0, 82), 0.0, ""], [1.2, "boost", Vector3(0, 0, 104), 0.0, "point"], [2.1, "cruise", Vector3(0, 7, -18), 0.0, "ram_out"]]],
		["unibeam, air", 0.3, 1.5, [[0.0, "hang", Vector3.ZERO, 0.0, ""], [0.3, "hang", Vector3.ZERO, 0.0, "petrel_unibeam_charge"], [0.9, "hang", Vector3.ZERO, 0.0, "petrel_unibeam"]]],
		["unibeam, ground", 0.3, 1.5, [[0.0, "ground", Vector3.ZERO, 0.0, ""], [0.3, "ground", Vector3.ZERO, 0.0, "petrel_unibeam_charge_ground"], [0.9, "ground", Vector3.ZERO, 0.0, "petrel_unibeam_ground"]]],
	],
}
var _animator: PetrelAnimator
var _view: SubViewport
var _camera: Camera3D
var _yaw: float = 0.0
var _speed: Vector3 = Vector3.ZERO
var _shots: float = 0.0
var _right: bool = false


func _ready() -> void:
	_run.call_deferred()


func _arg(key: String, fallback: String) -> String:
	var args: PackedStringArray = OS.get_cmdline_user_args()
	for i: int in args.size():
		if args[i] == key and i + 1 < args.size():
			return args[i + 1]
		if args[i].begins_with(key + "="):
			return args[i].trim_prefix(key + "=")
	return fallback


func _stage() -> void:
	_view = SubViewport.new()
	_view.size = TILE
	_view.own_world_3d = true
	_view.msaa_3d = Viewport.MSAA_4X
	_view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	add_child(_view)
	var env: Environment = Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.17, 0.2, 0.25)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.75, 0.82, 0.95)
	env.ambient_light_energy = 0.75
	env.glow_enabled = true
	env.glow_intensity = 0.5
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	var world: WorldEnvironment = WorldEnvironment.new()
	world.environment = env
	_view.add_child(world)
	var sun: DirectionalLight3D = DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-42, 30, 0)
	sun.light_energy = 1.5
	_view.add_child(sun)
	_camera = Camera3D.new()
	_camera.fov = 40.0
	_view.add_child(_camera)
	_animator = PetrelAnimator.new()
	_animator.configure(Roster.hero_kit(0))
	_view.add_child(_animator)


func _run() -> void:
	var shot_name: String = _arg("--shot", "")
	if not shot_name.is_empty():
		await _run_shots(shot_name)
		return
	var part: String = _arg("--part", "hover")
	var out: String = _arg("--out", "/tmp/petrel_reel")
	var cols: int = 8
	DirAccess.make_dir_recursive_absolute(out)
	_stage()
	await get_tree().create_timer(0.6).timeout
	_animator.set_origin_tier(2)
	var rows: Array = _parts[part]
	var sheet: Image = Image.create(TILE.x * cols, TILE.y * rows.size(), false, Image.FORMAT_RGB8)
	for r: int in rows.size():
		var row: Array = rows[r]
		_yaw = 0.0
		_speed = (row[3][0] as Array)[2]
		_animator.set_guided_fall(false)
		_animator.play_once("", 0.0)
		_animator.play_upper("", 0.0)
		_animator.set_ram(false)
		_animator.set_lance(false)
		var clock: float = 0.0
		var step: int = -1
		var shot: int = 0
		_shots = -1.0
		while shot < cols:
			var delta: float = get_process_delta_time()
			var steps: Array = row[3]
			if step + 1 < steps.size() and clock >= float((steps[step + 1] as Array)[0]):
				step += 1
				_act(str((steps[step] as Array)[4]))
			var now: Array = steps[maxi(step, 0)]
			_yaw = wrapf(_yaw + float(now[3]) * delta, -PI, PI)
			_speed = _speed.move_toward(now[2], 90.0 * delta if not ["ram_out"].has(str(now[4])) else 900.0 * delta)
			var world_speed: Vector3 = Basis(Vector3.UP, _yaw) * _speed
			if _shots >= 0.0:
				_shots -= delta
				if _shots < 0.0:
					_shots = 0.2
					_right = not _right
					_animator.pulse(_right, Basis(Vector3.UP, _yaw) * Vector3(0.05, 0.1, 1.0))
			_animator.set_look(Basis(Vector3.UP, _yaw) * Vector3(0, 0, 1))
			_animator.update_pose(int(S[now[1]]), world_speed, _yaw, str(now[1]) == "ground" and str(now[4]) != "guide", deg_to_rad(40.0), delta)
			_look()
			clock += delta
			await get_tree().process_frame
			if clock >= float(row[1]) + float(row[2]) * shot / cols:
				await RenderingServer.frame_post_draw
				var image: Image = _view.get_texture().get_image()
				image.convert(Image.FORMAT_RGB8)
				sheet.blit_rect(image, Rect2i(Vector2i.ZERO, TILE), Vector2i(shot * TILE.x, r * TILE.y))
				shot += 1
		print("REEL %s row %d: %s" % [part, r, row[0]])
	sheet.save_png("%s/petrel_%s_%s.png" % [out, part, _arg("--side", "back")])
	print("REEL saved %s/petrel_%s_%s.png" % [out, part, _arg("--side", "back")])
	get_tree().quit()


func _act(what: String) -> void:
	_animator.set_guided_fall(what == "guide")
	match what:
		"", "guide":
			pass
		"pulse":
			_shots = 0.0
		"salvo":
			_animator.open_hatches(0.55)
			_animator.play_upper("petrel_salvo", 0.62)
		"ram":
			_animator.set_ram(true)
			_animator.play_once("petrel_ram_in", 0.34, true)
		"ram_fold":
			_animator.set_ram(false)
			_animator.play_once("", 0.0)
		"point":
			_animator.set_lance(true)
			_animator.play_once("petrel_ram", 2.0, true)
		"ram_out":
			_animator.set_ram(false)
			_animator.set_lance(false)
			_animator.play_once("petrel_ram_out", 0.62, true)
		_:
			_animator.play_once(what, 1.0, not what.ends_with("_ground"))


## Behind his shoulder as in the game, or from the front side.
func _look() -> void:
	var from: Vector3 = {"back": Vector3(1.9, 1.1, -3.6), "front": Vector3(2.3, 0.8, 3.4), "side": Vector3(4.0, 0.3, 0.2)}[_arg("--side", "back")]
	_camera.global_position = Vector3(0, 0.95, 0) + Basis(Vector3.UP, _yaw) * from
	_camera.look_at(Vector3(0, 0.95, 0))


# --- Single shots in the live test world (Part B) -------------------------------------------------

var _out_dir: String = ""


func _combat() -> PetrelCombat:
	return _hero.get_combat() as PetrelCombat


func _frames(count: int) -> void:
	for i: int in count:
		await get_tree().physics_frame


func _until(done: Callable, seconds: float) -> bool:
	for i: int in int(seconds * 60.0):
		if bool(done.call()):
			return true
		await get_tree().physics_frame
	return bool(done.call())


func _tap(action: String) -> void:
	Input.action_press(action)
	await _frames(2)
	Input.action_release(action)
	await _frames(2)


func _aim_at(at: Vector3) -> void:
	var rig: HeroCamera = _hero.get_camera_rig()
	var way: Vector3 = (at - rig.get_camera().global_position).normalized()
	rig.set("_yaw", atan2(-way.x, -way.z))
	rig.set("_pitch", asin(clampf(way.y, -1.0, 1.0)))


func _ready_arms() -> void:
	var combat: PetrelCombat = _combat()
	combat.cancel_ram()
	combat.cancel_channel()
	for cooling: String in ["_salvo_cd", "_fire_cd", "_ult_cd", "_nova_left", "_nova_peak", "_rest"]:
		combat.set(cooling, 0.0)
	combat.set("_point_cd", 0.0)
	combat.set("_spent", false)
	combat.cooldowns["q"] = 0.0
	combat.cooldowns["e"] = 0.0
	combat.energy = combat.energy_cap()
	combat.set_beam_charge(1.0)


func _reset(at: Vector3, state: int = GameTypes.MovementState.GROUNDED) -> void:
	for action: String in ACTIONS:
		Input.action_release(action)
	_hero.recall_to(at)
	_hero.set("_hit_phase", GameTypes.HitPhase.NONE)
	_hero.set("_hit_immunity_until_ms", 0)
	_hero.set("_invulnerable_until_ms", 0)
	_hero.set("_spawn_settle_ticks", 0)
	var combat: PetrelCombat = _combat()
	combat.cancel_slam()
	combat.set("_slam_cd", 0.0)
	if combat.has_method("is_refocuser_active") and bool(combat.call("is_refocuser_active")):
		combat.ability_q()
	await _frames(2)
	_ready_arms()
	_hero.repair_full()
	_hero.get_camera_rig().set("_yaw", 0.0)
	_hero.get_camera_rig().set("_pitch", 0.0)
	await _frames(2)
	_hero.velocity = Vector3.ZERO
	_hero.global_position = at
	_hero.reset_physics_interpolation()
	_hero.set_state(state, 2.4)
	_hero.velocity = Vector3.ZERO
	await _frames(1)


## `turn_deg`: 0 front, 180 back, +/-90 side. `dist` metres out, aiming at `look_h` above his feet.
func _pose_camera(turn_deg: float, dist: float, look_h: float, cam_dy: float = 0.15, fov: float = 35.0) -> void:
	_pose_around(_hero.global_position, turn_deg, dist, look_h, cam_dy, fov)


func _pose_around(center: Vector3, turn_deg: float, dist: float, look_h: float, cam_dy: float, fov: float) -> void:
	_eye.fov = fov
	var turn: Basis = Basis(Vector3.UP, _hero.get_facing() + deg_to_rad(turn_deg))
	_eye.global_position = center + Vector3.UP * (look_h + cam_dy) + turn * Vector3(0, 0, dist)
	_eye.look_at(center + Vector3.UP * look_h)
	_eye.make_current()


func _grab() -> Image:
	await RenderingServer.frame_post_draw
	return get_viewport().get_texture().get_image()


func _capture(title: String) -> void:
	var image: Image = await _grab()
	image.save_png(_out_dir.path_join(title + ".png"))


func _foe(offset: Vector3, hp: float = 1000.0) -> EnemyBase:
	var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
	var foe: EnemyBase = director.spawn_enemy(DECK + offset, GameTypes.BiomeType.SUNLIT_WILDS, GameTypes.EnemyGimmickType.STANDARD)
	foe.set_physics_process(false)
	foe.global_position = DECK + offset
	foe.reset_physics_interpolation()
	foe.set_max_hp(hp)
	foe.set_modifiers(0.0, 0.0, 0.0)
	return foe


func _stage_world() -> void:
	var main: Node = (load("res://scenes/main.tscn") as PackedScene).instantiate()
	add_child(main)
	await get_tree().create_timer(0.8).timeout
	_world = TestWorld.new()
	main.add_child(_world)
	await get_tree().create_timer(1.0).timeout
	_world.start_with_hero(0)
	_net = get_tree().get_first_node_in_group("net_manager") as NetManager
	await _frames(20)
	_hero = _net.get_local_hero() as PetrelHero
	(_world.get("_help") as Label).visible = false
	# Clean captures: no HUD, tickers or test panels over the subject.
	for layer: Node in main.find_children("*", "CanvasLayer", true, false):
		if layer is CanvasLayer:
			(layer as CanvasLayer).visible = false
	_eye = Camera3D.new()
	_eye.fov = 30.0
	add_child(_eye)
	_eye.make_current()


func _run_shots(names: String) -> void:
	_out_dir = _arg("--out", "/tmp/petrel_reel")
	DirAccess.make_dir_recursive_absolute(_out_dir)
	var list: Array[String] = []
	if names == "all":
		list = SHOTS.duplicate()
	else:
		for n: String in names.split(",", false):
			list.append(n.strip_edges())
	await _stage_world()
	for n: String in list:
		await _do_shot(n)
		print("REEL SHOT %s -> %s" % [n, _out_dir.path_join(n + ".png")])
	get_tree().quit()


func _do_shot(shot: String) -> void:
	match shot:
		"suit_front":
			await _suit(0.0)
			await _capture(shot)
		"suit_back":
			await _suit(180.0)
			await _capture(shot)
		"suit_side":
			await _suit(90.0)
			await _capture(shot)
		"helmet":
			await _suit(-18.0)
			_pose_camera(-18.0, 1.15, 1.62, 0.02, 30.0)
			await _frames(2)
			await _capture(shot)
		"refocuser_cast":
			await _reset(Vector3(0, 0.3, 0))
			_pose_camera(-145.0, 6.8, 1.05, 0.35, 44.0)
			await _frames(4)
			await _tap("special_q")
			await _until(func() -> bool: return not _combat().is_charging_nova(), 1.0)
			await _frames(10)
			_pose_camera(-145.0, 6.8, 1.05, 0.35, 44.0)
			await _frames(1)
			await _capture(shot)
		"refocuser_deploy":
			await _reset(Vector3(0, 0.3, 0))
			_pose_camera(180.0, 3.0, 1.25, 0.15, 35.0)
			await _frames(4)
			await _tap("special_q")
			await _until(func() -> bool: return _combat().is_refocuser_active(), 1.5)
			await _frames(4)
			await _capture(shot)
		"refocuser_back":
			await _refocuser_loop_ground()
			_pose_camera(180.0, 3.0, 1.25, 0.15, 35.0)
			await _frames(3)
			await _capture(shot)
		"refocuser_side":
			await _refocuser_loop_ground()
			_pose_camera(90.0, 3.1, 1.25, 0.15, 35.0)
			await _frames(3)
			await _capture(shot)
		"refocuser_front":
			await _refocuser_loop_ground()
			_pose_camera(0.0, 3.0, 1.25, 0.15, 35.0)
			await _frames(3)
			await _capture(shot)
		"refocuser_retract":
			await _refocuser_loop_ground()
			_pose_camera(180.0, 3.0, 1.25, 0.15, 35.0)
			await _frames(3)
			await _tap("special_q")
			await _frames(1)
			await _capture(shot)
		"refocuser_loop":
			_world.clear_all_enemies()
			await _reset(DECK, GameTypes.MovementState.HOVER)
			await _frames(10)
			_pose_camera(-140.0, 3.5, 1.35, 0.15, 38.0)
			await _frames(3)
			await _tap("special_q")
			await _until(func() -> bool: return _combat().is_refocuser_active(), 1.5)
			await _frames(45)
			_pose_camera(-140.0, 3.5, 1.35, 0.15, 38.0)
			await _frames(2)
			await _capture(shot)
		"refocuser_pulse":
			_world.clear_all_enemies()
			await _reset(Vector3(0, 0.3, 0))
			await _frames(10)
			var fwd: Vector3 = Vector3(sin(_hero.get_facing()), 0.0, cos(_hero.get_facing()))
			var right: Vector3 = fwd.cross(Vector3.UP).normalized()
			var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
			var spot: Vector3 = _hero.global_position + fwd * 14.0
			var foe: EnemyBase = director.spawn_enemy(spot, GameTypes.BiomeType.SUNLIT_WILDS, GameTypes.EnemyGimmickType.STANDARD)
			foe.set_physics_process(false)
			foe.global_position = spot
			foe.reset_physics_interpolation()
			foe.set_max_hp(6000.0)
			foe.set_modifiers(0.0, 0.0, 0.0)
			await _frames(3)
			_aim_at(Fx.center(foe))
			await _frames(3)
			await _tap("special_q")
			await _until(func() -> bool: return _combat().is_refocuser_active(), 1.5)
			await _frames(25)
			_aim_at(Fx.center(foe))
			await _frames(3)
			_eye.fov = 55.0
			var focus: Vector3 = _hero.global_position + fwd * 5.0 + Vector3.UP * 1.2
			_eye.global_position = _hero.global_position + Vector3.UP * 2.2 - fwd * 4.5 + right * 2.2
			_eye.look_at(focus)
			_eye.make_current()
			await _frames(2)
			Input.action_press("fire_repulsor")
			await _frames(2)
			await _capture(shot)
			Input.action_release("fire_repulsor")
			_world.clear_all_enemies()
		"plate_loss":
			await _plate_loss()
		"finisher_windup", "finisher_strike", "finisher_hold", "finisher_settle":
			await _finisher_shot(shot)
		_:
			print("REEL unknown shot %s" % shot)


func _suit(turn_deg: float) -> void:
	_world.clear_all_enemies()
	await _reset(Vector3(0, 0.3, 0))
	await _frames(18)
	_pose_camera(turn_deg, 3.9, 0.95, 0.08, 30.0)
	await _frames(3)


func _refocuser_loop_ground() -> void:
	_world.clear_all_enemies()
	await _reset(Vector3(0, 0.3, 0))
	await _frames(6)
	await _tap("special_q")
	await _until(func() -> bool: return _combat().is_refocuser_active(), 1.5)
	await _frames(46)


func _plate_loss() -> void:
	_world.clear_all_enemies()
	await _reset(Vector3(0, 0.3, 0))
	await _frames(16)
	_pose_camera(-35.0, 3.6, 0.98, 0.1, 32.0)
	await _frames(3)
	var ledger: CookedLedger = CookedLedger.me()
	var peer: int = _hero.get_peer_id()
	var cracked: int = (1 << CookedLedger.Plate.HELMET) | (1 << CookedLedger.Plate.CHEST) | (1 << CookedLedger.Plate.PAULDRON)
	var shots: Array[Image] = []
	ledger.call("_rpc_plates", peer, 0, 0)
	await _frames(6)
	shots.append(await _grab())
	ledger.call("_rpc_plates", peer, 0, cracked)
	await _frames(4)
	shots.append(await _grab())
	var gone: int = 1 << CookedLedger.Plate.CHEST
	ledger.call("_rpc_plates", peer, gone, cracked)
	ledger.call("_rpc_lost", peer, CookedLedger.Plate.CHEST, Vector3(1.5, 4.0, -3.5))
	await _frames(7)
	shots.append(await _grab())
	gone |= (1 << CookedLedger.Plate.PAULDRON) | (1 << CookedLedger.Plate.HELMET) | (1 << CookedLedger.Plate.GAUNTLET)
	ledger.call("_rpc_plates", peer, gone, cracked & ~gone)
	ledger.call("_rpc_lost", peer, CookedLedger.Plate.PAULDRON, Vector3(-3.0, 4.5, -1.0))
	ledger.call("_rpc_lost", peer, CookedLedger.Plate.HELMET, Vector3(2.0, 5.0, 0.5))
	ledger.call("_rpc_lost", peer, CookedLedger.Plate.GAUNTLET, Vector3(-1.2, 3.6, -2.5))
	await _frames(7)
	shots.append(await _grab())
	var w: int = shots[0].get_width() / 2
	var h: int = shots[0].get_height() / 2
	var sheet: Image = Image.create(w * 2, h * 2, false, Image.FORMAT_RGB8)
	for i: int in shots.size():
		var tile: Image = shots[i]
		tile.convert(Image.FORMAT_RGB8)
		tile.resize(w, h, Image.INTERPOLATE_LANCZOS)
		sheet.blit_rect(tile, Rect2i(0, 0, w, h), Vector2i((i % 2) * w, (i / 2) * h))
	sheet.save_png(_out_dir.path_join("plate_loss.png"))
	ledger.call("_rpc_plates", peer, 0, 0)
	await _frames(4)


func _finisher_shot(shot: String) -> void:
	_world.clear_all_enemies()
	await _reset(Vector3(0, 0.3, 0))
	await _frames(12)
	var aim: Vector3 = Vector3(sin(_hero.get_facing()), 0.0, cos(_hero.get_facing()))
	var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
	var spot: Vector3 = _hero.global_position + aim * 2.7
	var victim: EnemyBase = director.spawn_enemy(spot, GameTypes.BiomeType.SUNLIT_WILDS, GameTypes.EnemyGimmickType.STANDARD)
	victim.set_physics_process(false)
	victim.global_position = spot
	victim.reset_physics_interpolation()
	victim.set_max_hp(1000.0)
	victim.set_modifiers(0.0, 0.0, 0.0)
	victim.apply_damage({"amount": 930.0, "source_peer_id": 1, "source_tag": "test"})
	await _frames(3)
	_hero.face_aim(0.2)
	_aim_at(Fx.center(victim))
	await _frames(3)
	var fin_fwd: Vector3 = Vector3(sin(_hero.get_facing()), 0.0, cos(_hero.get_facing()))
	var fin_center: Vector3 = _hero.global_position + fin_fwd * 1.35
	_pose_around(fin_center, 72.0, 8.2, 1.3, 0.6, 46.0)
	await _frames(2)
	var stages: Dictionary = {}
	if _combat().has_method("get_finisher_stage_seconds"):
		stages = _combat().call("get_finisher_stage_seconds")
	if stages.is_empty():
		stages = {
			"windup": GameConfig.num("hero_iron_man.combat.execution_windup_s", 0.25),
			"impact": GameConfig.num("hero_iron_man.combat.execution_impact_s", 0.15),
			"hold": GameConfig.num("hero_iron_man.combat.execution_hold_s", 0.5),
			"settle": GameConfig.num("hero_iron_man.combat.execution_settle_s", 0.3),
			"total": GameConfig.num("hero_iron_man.combat.execution_duration_s", 1.2),
		}
	var wind: float = float(stages.get("windup", 0.25))
	var impact: float = float(stages.get("impact", 0.15))
	var hold: float = float(stages.get("hold", 0.5))
	var settle: float = float(stages.get("settle", 0.3))
	var total: float = float(stages.get("total", 1.2))
	var beat: float = 0.0
	match shot:
		"finisher_windup":
			beat = wind * 0.55
		"finisher_strike":
			beat = wind + impact + hold * 0.18
		"finisher_hold":
			beat = wind + impact + hold * 0.55
		"finisher_settle":
			beat = maxf(0.0, total - settle * 0.35)
	_combat().finish()
	await _frames(maxi(1, int(round(beat * 60.0))))
	_pose_around(fin_center, 72.0, 8.2, 1.3, 0.6, 46.0)
	await _frames(1)
	await _capture(shot)
	for i: int in 90:
		if not _combat().has_method("is_finishing") or not bool(_combat().call("is_finishing")):
			break
		await get_tree().physics_frame
	_world.clear_all_enemies()

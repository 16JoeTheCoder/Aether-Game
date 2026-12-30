extends Node

## Dev tool: the plane in the real game, one PNG sheet (2 columns) showing parked, cabin, takeoff run,
## climb, bank-to-turn, autopilot rear door, rear-door jump and crash rebuild.
## godot --path aether res://tools/plane_reel.tscn -- --out=<folder>   (or --out <folder>)

const FRAME_W: int = 800
const FRAME_H: int = 450

var _frames: Array[Image] = []
var _folder: String = "user://"


func _ready() -> void:
	_folder = _resolve_out(ProjectSettings.globalize_path("user://"))
	RunSave.stem = "user://reel_run_save"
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


func _wait(seconds: float) -> void:
	await get_tree().create_timer(seconds).timeout


func _release_inputs() -> void:
	for action: String in ["move_forward", "move_back", "move_left", "move_right", "jump_ascend", "descend_crouch"]:
		Input.action_release(action)


func _snap() -> void:
	await RenderingServer.frame_post_draw
	var picture: Image = get_viewport().get_texture().get_image()
	picture.resize(FRAME_W, FRAME_H)
	_frames.append(picture)


func _await_world(world: WorldGenerator, director: RunDirector) -> void:
	var deadline: int = Time.get_ticks_msec() + 30000
	while Time.get_ticks_msec() < deadline:
		if world != null and world.is_generated() and director != null and director.is_running():
			return
		await _wait(0.1)
	push_warning("plane_reel: world generation timed out")


func _run() -> void:
	add_child((load("res://scenes/main.tscn") as PackedScene).instantiate())
	await _wait(0.8)
	CutsceneDirector.auto_skip = true
	var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
	var world: WorldGenerator = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
	director.set_sandbox(true)
	GameEvents.world_seed_ready.emit(1337, [] as Array[int])
	await _await_world(world, director)
	var sky: EnvironmentController = get_tree().get_first_node_in_group("environment_controller") as EnvironmentController
	if sky != null:
		sky.hold_hour(10.0)
	await _wait(2.0)
	var plane: DwarfPlane = get_tree().get_first_node_in_group("planes") as DwarfPlane
	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	var hero: PetrelHero = null
	var hero_deadline: int = Time.get_ticks_msec() + 5000
	while hero == null and Time.get_ticks_msec() < hero_deadline:
		hero = net.get_local_hero() as PetrelHero
		if hero == null:
			await get_tree().physics_frame
	if plane == null or hero == null:
		push_error("plane_reel: plane=%s hero=%s" % [str(plane != null), str(hero != null)])
		get_tree().quit(1)
		return
	print("PLANE start pos=%s yaw=%.2f mode=%d" % [str(plane.global_position), plane.global_rotation.y, plane.get_mode()])
	var eye: Camera3D = Camera3D.new()
	eye.far = 2600.0
	eye.fov = 62.0
	add_child(eye)

	# 1. Parked on the front airfield, hangar/tower around it.
	hero.recall_to(plane.to_global(Vector3(3.4, 0.3, -8.6)))
	eye.look_at_from_position(plane.to_global(Vector3(17, 7.5, 17)), plane.to_global(Vector3(0, 2, 0)))
	eye.make_current()
	await _wait(1.0)
	await _snap()

	# 2. Hero inside the open cabin looking forward toward the cockpit.
	hero.get_camera_rig().activate()
	hero.recall_to(plane.to_global(Vector3(0.0, 0.3, -6.6)))
	await _wait(0.4)
	hero.get_camera_rig().set_yaw(plane.global_rotation.y + PI)
	hero.set("_place", Vector3(0.3, 1.1, 0.5))
	await _wait(0.5)
	await _snap()

	# 3. Seat the hero and run the throttle up along the paved runway.
	plane.ask_seat.rpc_id(1, true)
	await _wait(0.4)
	hero.get_camera_rig().set_yaw(plane.global_rotation.y + PI)
	Input.action_press("move_forward")
	var deadline: int = Time.get_ticks_msec() + 9000
	while Time.get_ticks_msec() < deadline:
		var inst: Dictionary = plane.get_instruments()
		if float(inst["speed"]) >= 13.0:
			break
		await get_tree().physics_frame
	var run_inst: Dictionary = plane.get_instruments()
	print("PLANE takeoff_run thr=%.2f spd=%.1f alt=%.1f gear=%s" % [float(run_inst["throttle"]), float(run_inst["speed"]), float(run_inst["altitude"]), str(run_inst["on_ground"])])
	await _snap()

	# 4. Lift off and climb with throttle + nose-up; snapshot with instruments visible.
	Input.action_press("jump_ascend")
	deadline = Time.get_ticks_msec() + 9000
	while Time.get_ticks_msec() < deadline and not plane.is_airborne():
		await get_tree().physics_frame
	deadline = Time.get_ticks_msec() + 7000
	while Time.get_ticks_msec() < deadline:
		var climb_inst: Dictionary = plane.get_instruments()
		if float(climb_inst["altitude"]) >= 16.0:
			break
		await get_tree().physics_frame
	Input.action_release("jump_ascend")
	var air_inst: Dictionary = plane.get_instruments()
	print("PLANE climb thr=%.2f spd=%.1f alt=%.1f stall=%s" % [float(air_inst["throttle"]), float(air_inst["speed"]), float(air_inst["altitude"]), str(air_inst["stalling"])])
	await _wait(0.15)
	await _snap()

	# 5. Coordinated bank-to-turn with the right key, leveling back out afterwards.
	# Throttle stays at 100% (the lever is persistent), so release W for a clean full-deflection bank.
	Input.action_release("move_forward")
	Input.action_press("move_right")
	deadline = Time.get_ticks_msec() + 3000
	var bank_inst: Dictionary = plane.get_instruments()
	while Time.get_ticks_msec() < deadline:
		await get_tree().physics_frame
		bank_inst = plane.get_instruments()
		if absf(float(bank_inst["roll_deg"])) >= 30.0:
			break
	print("PLANE bank roll=%.1f pitch=%.1f spd=%.1f alt=%.1f stall=%s" % [float(bank_inst["roll_deg"]), float(bank_inst["pitch_deg"]), float(bank_inst["speed"]), float(bank_inst["altitude"]), str(bank_inst["stalling"])])
	await _snap()
	Input.action_release("move_right")
	await _wait(0.45)

	# 6. Release the seat, open the rear ramp and let the autopilot hold the plane in the air.
	plane.ask_seat.rpc_id(1, false)
	await _wait(0.25)
	if not plane.is_door_open():
		plane.ask_door.rpc_id(1)
	Input.action_release("move_forward")
	await _wait(0.95)
	hero.set("_place", Vector3(0.0, 1.1, -3.8))
	hero.get_camera_rig().set_yaw(plane.global_rotation.y + PI)
	await _wait(0.35)
	print("PLANE autopilot mode=%d door_open=%s empty_hold spd=%.1f alt=%.1f" % [plane.get_mode(), str(plane.is_door_open()), plane.get_speed(), float(plane.get_instruments()["altitude"])])
	await _snap()

	# 7. Step out through the open rear door while the plane flies on.
	hero.set("_place", Vector3(0.0, 1.1, -6.35))
	await _wait(0.2)
	print("PLANE jump ride=%s sky_drop_ready plane_mode=%d" % [str(hero.get_ride() != null), plane.get_mode()])
	var plane_pos: Vector3 = plane.global_position
	var fwd: Vector3 = plane.global_basis.z.normalized()
	var side: Vector3 = plane.global_basis.x.normalized()
	eye.look_at_from_position(plane_pos - fwd * 8.0 + side * 7.0 + Vector3.UP * 3.0, (plane_pos + hero.global_position) * 0.5 + Vector3.UP * 0.5)
	eye.make_current()
	await _wait(0.05)
	await _snap()

	# 8. Crash and partial rebuild on the airfield.
	hero.recall_to(Vector3(0.0, 1.0, 0.0))
	plane.call("_rpc_crash", plane.global_position)
	await _wait(0.5)
	plane.set("_progress", 0.6)
	plane.call("_show_parts")
	eye.look_at_from_position(plane.to_global(Vector3(14, 6, 14)), plane.to_global(Vector3(0, 2, 0)))
	eye.make_current()
	await _wait(1.5)
	await _snap()

	var rows: int = int(ceil(float(_frames.size()) / 2.0))
	var sheet: Image = Image.create(FRAME_W * 2, FRAME_H * rows, false, _frames[0].get_format())
	for i: int in _frames.size():
		sheet.blit_rect(_frames[i], Rect2i(0, 0, FRAME_W, FRAME_H), Vector2i(FRAME_W * (i % 2), FRAME_H * (i / 2)))
	var made: int = DirAccess.make_dir_recursive_absolute(_folder)
	if made != OK and made != ERR_ALREADY_EXISTS:
		push_warning("plane_reel: could not make output folder %s (%s)" % [_folder, error_string(made)])
	sheet.save_png(_folder.path_join("plane.png"))
	print("REEL plane frames=%d path=%s" % [_frames.size(), _folder.path_join("plane.png")])
	_release_inputs()
	get_tree().quit()

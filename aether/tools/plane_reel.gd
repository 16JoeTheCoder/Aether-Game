extends Node

## Dev tool: the plane in the real game, one PNG with six views.
## godot --path aether res://tools/plane_reel.tscn -- --out=<folder>

var _frames: Array[Image] = []


func _ready() -> void:
	RunSave.stem = "user://reel_run_save"
	_run.call_deferred()


func _wait(seconds: float) -> void:
	await get_tree().create_timer(seconds).timeout


func _snap() -> void:
	await RenderingServer.frame_post_draw
	var picture: Image = get_viewport().get_texture().get_image()
	picture.resize(800, 450)
	_frames.append(picture)


func _run() -> void:
	add_child((load("res://scenes/main.tscn") as PackedScene).instantiate())
	await _wait(0.8)
	CutsceneDirector.auto_skip = true
	(get_tree().get_first_node_in_group("run_director") as RunDirector).set_sandbox(true)
	GameEvents.world_seed_ready.emit(1337, [] as Array[int])
	var sky: EnvironmentController = get_tree().get_first_node_in_group("environment_controller") as EnvironmentController
	sky.hold_hour(10.0)
	await _wait(2.0)
	var plane: DwarfPlane = get_tree().get_first_node_in_group("planes") as DwarfPlane
	var hero: PetrelHero = (get_tree().get_first_node_in_group("net_manager") as NetManager).get_local_hero() as PetrelHero
	var eye: Camera3D = Camera3D.new()
	eye.far = 2600.0
	add_child(eye)
	hero.recall_to(plane.to_global(Vector3(3.5, 0.3, -9.0)))
	eye.look_at_from_position(plane.to_global(Vector3(17, 8, 17)), plane.to_global(Vector3(0, 2, 0)))
	eye.make_current()
	await _wait(1.0)
	await _snap()
	hero.get_camera_rig().activate()
	hero.recall_to(plane.to_global(Vector3(0, 0.3, -6.6)))
	hero.get_camera_rig().set_yaw(plane.global_rotation.y + PI)
	await _wait(0.4)
	hero.set("_place", Vector3(0.3, 1.1, 0.5))
	await _wait(0.5)
	await _snap()
	plane.ask_seat.rpc_id(1, true)
	Input.action_press("move_forward")
	Input.action_press("jump_ascend")
	await _wait(8.0)
	Input.action_release("jump_ascend")
	Input.action_press("move_right")
	await _wait(1.5)
	await _snap()
	Input.action_release("move_right")
	Input.action_release("move_forward")
	var ahead: Vector3 = plane.global_position + plane.get_plane_velocity() * 1.0
	eye.global_position = ahead + plane.global_basis.x * 22.0 + Vector3.UP * 3.0
	eye.make_current()
	for i: int in 45:
		eye.look_at(plane.get_global_transform_interpolated().origin + Vector3.UP * 2.0)
		await get_tree().process_frame
	await _snap()
	plane.ask_seat.rpc_id(1, false)
	plane.ask_door.rpc_id(1)
	hero.get_camera_rig().activate()
	hero.get_camera_rig().set_yaw(plane.global_rotation.y)
	await _wait(0.3)
	hero.set("_place", Vector3(0, 1.1, -3.2))
	await _wait(1.0)
	await _snap()
	hero.recall_to(Vector3(0, 1, 0))
	plane.call("_rpc_crash", plane.global_position)
	await _wait(0.5)
	plane.set("_progress", 0.6)
	plane.call("_show_parts")
	eye.look_at_from_position(plane.to_global(Vector3(14, 6, 14)), plane.to_global(Vector3(0, 2, 0)))
	eye.make_current()
	await _wait(1.5)
	await _snap()
	var sheet: Image = Image.create(1600, 1350, false, _frames[0].get_format())
	for i: int in _frames.size():
		sheet.blit_rect(_frames[i], Rect2i(0, 0, 800, 450), Vector2i(800 * (i % 2), 450 * (i / 2)))
	var folder: String = NetManager.option("--out", ProjectSettings.globalize_path("user://"))
	DirAccess.make_dir_recursive_absolute(folder)
	sheet.save_png(folder + "/plane.png")
	print("REEL plane")
	get_tree().quit()

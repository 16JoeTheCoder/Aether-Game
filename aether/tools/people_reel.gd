extends Node3D

## Dev tool: the villagers on an empty stage, numbered sheets.
## godot --path aether --disable-vsync --resolution 1280x720 res://tools/people_reel.tscn -- --out=<dir>
## 01-03: a people at work by day. 04-06: the same asleep, sitting, knocked down, cowering, walking. 07: a dwarf asleep.

var _camera: Camera3D
var _out: String = "user://people"


func _ready() -> void:
	_out = NetManager.option("--out", _out)
	var uargs: PackedStringArray = OS.get_cmdline_user_args()
	var out_idx: int = uargs.find("--out")
	if out_idx >= 0 and out_idx + 1 < uargs.size() and not uargs[out_idx + 1].begins_with("--"):
		_out = uargs[out_idx + 1]
	DirAccess.make_dir_recursive_absolute(_out)
	_stage()
	_run.call_deferred()


func _stage() -> void:
	var world: WorldEnvironment = WorldEnvironment.new()
	world.environment = Environment.new()
	world.environment.background_mode = Environment.BG_COLOR
	world.environment.background_color = Color(0.5, 0.56, 0.62)
	world.environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	world.environment.ambient_light_color = Color(0.75, 0.8, 0.9)
	world.environment.ambient_light_energy = 0.7
	add_child(world)
	var sun: DirectionalLight3D = DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-42, 30, 0)
	add_child(sun)
	var ground: StaticBody3D = StaticBody3D.new()
	var shape: CollisionShape3D = CollisionShape3D.new()
	shape.shape = WorldBoundaryShape3D.new()
	ground.add_child(shape)
	ground.add_child(Fx.mesh(Fx.box(Vector3(200, 0.02, 200)), Fx.matte(Color(0.25, 0.32, 0.2))))
	(ground.get_child(1) as Node3D).position.y = -0.01
	add_child(ground)
	_camera = Camera3D.new()
	_camera.fov = 30.0
	_camera.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	add_child(_camera)


func _run() -> void:
	var all: Array = Villager.ids()
	for group: int in 3:
		var five: Array[Villager] = []
		for i: int in 5:
			var v: Villager = Villager.new()
			add_child(v)
			v.hour_override = 9.5
			v.setup(str(all[group * 5 + i]), Vector3(i * 4.0 * 3.0, 0.0, group * 40.0))
			five.append(v)
		await _sheet(five, "%02d_work" % (group + 1), ["work"])
		await _sheet(five, "%02d_day" % (group + 4), ["sleep", "sit", "down", "cower", "walk"])
		for v: Villager in five:
			v.queue_free()
	await _dwarf()
	CreatureAnims.release()
	get_tree().quit()


## The dwarves' night pose (DwarfAlly.SLEEP_CLIP).
func _dwarf() -> void:
	var dwarf: DwarfAlly = DwarfAlly.new()
	dwarf.setup("dwarf_miner", Vector3(0, 0, -40))
	add_child(dwarf)
	dwarf.set_physics_process(false)
	dwarf._play_clip("ual/" + DwarfAlly.SLEEP_CLIP)
	var player: AnimationPlayer = dwarf.find_child("AnimationPlayer", true, false) as AnimationPlayer
	player.speed_scale = 0.0
	player.seek(0.0, true)
	_camera.global_position = dwarf.global_position + Vector3(6.0, 0.7, -0.5)
	_camera.look_at(dwarf.global_position + Vector3(0, 0.5, -0.5))
	await get_tree().create_timer(0.3).timeout
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_jpg(_out + "/07_dwarf_asleep.jpg", 0.88)
	dwarf.free()


## One row per activity, one cell per role.
func _sheet(five: Array[Villager], name: String, rows: Array) -> void:
	var sheet: Image
	for r: int in rows.size():
		for i: int in five.size():
			var v: Villager = five[i]
			_set_up(v, str(rows[r]))
		await get_tree().create_timer(2.6 if rows[r] == "down" else 0.9).timeout
		for i: int in five.size():
			var v: Villager = five[i]
			var at: Vector3 = v.global_position
			var front: Vector3 = v.global_basis.z
			var lying: bool = rows[r] == "sleep" or rows[r] == "down"
			var side: Vector3 = v.global_basis.x
			_camera.global_position = at + (front * 0.9 + side * 0.55).normalized() * 5.2 + Vector3.UP * (3.4 if lying else 1.9)
			_camera.look_at(at + Vector3.UP * (0.3 if lying else 1.0))
			await get_tree().process_frame
			await get_tree().process_frame
			await RenderingServer.frame_post_draw
			var shot: Image = get_viewport().get_texture().get_image()
			shot = shot.get_region(Rect2i(shot.get_width() / 2 - 240, 0, 480, shot.get_height()))
			shot.resize(320, 480)
			if sheet == null:
				sheet = Image.create(320 * 5, 480 * rows.size(), false, shot.get_format())
			sheet.blit_rect(shot, Rect2i(0, 0, 320, 480), Vector2i(320 * i, 480 * r))
	sheet.save_jpg("%s/%s.jpg" % [_out, name], 0.88)
	print("REEL ", name)


func _set_up(v: Villager, what: String) -> void:
	v.load_save({"down": 8.0 if what == "down" else 0.0})
	v.set_raid_alert(what == "cower")
	# 2 asleep, 18.5 sitting for most days, 16.5 carrying or walking.
	var hours: Dictionary = {"work": 9.5, "sleep": 2.0, "sit": _hour_of(v, "sit"), "walk": _hour_of(v, "wander"), "down": 9.5, "cower": 9.5}
	v.hour_override = hours[what]
	# Walking is seen on the way from where the last row left them.
	if what != "walk":
		v.setup(v.role_id, v.home_pos)


func _hour_of(v: Villager, plan: String) -> float:
	for h: int in 48:
		if v.planned(h * 0.5 + 0.4) == plan:
			return h * 0.5 + 0.4
	return 16.5

extends Node

## Renders the round boss pictures of the map into assets/ui/boss_portraits. Run again when a boss changes its look:
## godot --path aether --disable-vsync --resolution 512x512 res://tools/portraits.tscn
## With `-- --heroes` it renders the six heroes for the report cards instead, into assets/ui/hero_portraits.

const SIDE: int = 256
## Camera distance in body heights, where the usual one does not fit.
const CLOSE: Dictionary = {&"DINO_TYRANT": 2.6, &"ASHEN_COLOSSUS": 2.0, &"IMP_SWARM_CAPTAIN": 2.2, &"MECH_OVERLORD": 1.1}


func _ready() -> void:
	_run.call_deferred()


func _run() -> void:
	var out: String = "res://assets/ui/boss_portraits"
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(out))
	var main: Node = (load("res://scenes/main.tscn") as PackedScene).instantiate()
	add_child(main)
	await get_tree().create_timer(1.0).timeout
	var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
	director.set_sandbox(true)
	var room: SubViewport = SubViewport.new()
	room.size = Vector2i(SIDE * 2, SIDE * 2)
	room.own_world_3d = true
	room.msaa_3d = Viewport.MSAA_4X
	room.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	add_child(room)
	var sky: WorldEnvironment = WorldEnvironment.new()
	sky.environment = Environment.new()
	sky.environment.background_mode = Environment.BG_COLOR
	sky.environment.background_color = Color(0.09, 0.1, 0.15)
	sky.environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	sky.environment.ambient_light_color = Color(0.6, 0.65, 0.8)
	sky.environment.ambient_light_energy = 0.7
	sky.environment.tonemap_mode = Environment.TONE_MAPPER_ACES
	room.add_child(sky)
	for spec: Array in [[Vector3(-35, 40, 0), Color(1.0, 0.9, 0.75), 2.2], [Vector3(-10, -140, 0), Color(0.4, 0.6, 1.0), 2.4]]:
		var sun: DirectionalLight3D = DirectionalLight3D.new()
		sun.rotation_degrees = spec[0]
		sun.light_color = spec[1]
		sun.light_energy = spec[2]
		room.add_child(sun)
	var camera: Camera3D = Camera3D.new()
	camera.fov = 28.0
	room.add_child(camera)
	if OS.get_cmdline_user_args().has("--heroes"):
		await _heroes(room, camera)
		get_tree().quit()
		return
	for kit: BossKitResource in Roster.boss_kits():
		var boss: BossBase = director.summon_boss(kit.boss_id, Vector3(0, 0, 30))
		await get_tree().create_timer(0.4).timeout
		boss.set_physics_process(false)
		var model: Node3D = boss.get("_model") as Node3D
		var skeleton: Skeleton3D = model.find_child("Skeleton3D", true, false) as Skeleton3D
		var size: Vector3 = model.global_basis.get_scale()
		model.reparent(room)
		model.global_transform = Transform3D(Basis.IDENTITY.scaled(size), Vector3.ZERO)
		await get_tree().process_frame
		for plate: Node in model.find_children("Plate*", "", true, false) + model.find_children("Ward*", "", true, false):
			if plate is Node3D:
				(plate as Node3D).visible = false
		var box: AABB = AABB()
		for mesh: Node in model.find_children("*", "MeshInstance3D", true, false):
			if (mesh as MeshInstance3D).skeleton != NodePath("") and (mesh as MeshInstance3D).skin != null:
				var part: AABB = (mesh as MeshInstance3D).global_transform * (mesh as MeshInstance3D).get_aabb()
				box = part if box.size == Vector3.ZERO else box.merge(part)
		var head: Vector3 = skeleton.global_transform * skeleton.get_bone_global_pose(skeleton.find_bone("Head")).origin
		var tall: float = head.y - box.position.y if kit.boss_id != &"DINO_TYRANT" else 9.0
		var close: float = float(CLOSE.get(kit.boss_id, 0.95))
		var way: Vector3 = Vector3(0.22, 0.04, 1.0).normalized()
		print(kit.boss_id, " head=", head, " box=", box)
		camera.far = 500.0
		camera.look_at_from_position(head + way * tall * close * 0.68, head + Vector3.UP * tall * (0.05 if kit.boss_id != &"DINO_TYRANT" else -0.01))
		await get_tree().create_timer(0.4).timeout
		await RenderingServer.frame_post_draw
		var image: Image = room.get_texture().get_image()
		image.convert(Image.FORMAT_RGBA8)
		image.resize(SIDE, SIDE, Image.INTERPOLATE_LANCZOS)
		for y: int in SIDE:
			for x: int in SIDE:
				var c: Color = image.get_pixel(x, y)
				c.a = clampf(SIDE * 0.5 - Vector2(x + 0.5 - SIDE * 0.5, y + 0.5 - SIDE * 0.5).length(), 0.0, 1.0)
				image.set_pixel(x, y, c)
		image.save_png(ProjectSettings.globalize_path("%s/%s.png" % [out, String(kit.boss_id).to_lower()]))
		print("PORTRAIT ", kit.boss_id)
		model.queue_free()
		director.clear_bosses()
		await get_tree().process_frame
	get_tree().quit()


## Head and shoulders of every hero as they stand on the deck.
func _heroes(room: SubViewport, camera: Camera3D) -> void:
	var out: String = "res://assets/ui/hero_portraits"
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(out))
	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	net.get_profile_store().reset_for_tests()
	for i: int in Roster.hero_count():
		net.choose_hero(i)
		await get_tree().create_timer(1.0).timeout
		var hero: PetrelHero = net.get_local_hero() as PetrelHero
		var source: Node3D = hero.get_animator().get("_model") as Node3D
		var model: Node3D = source.duplicate() as Node3D
		room.add_child(model)
		model.global_transform = Transform3D.IDENTITY
		await get_tree().create_timer(0.3).timeout
		var skeleton: Skeleton3D = model.find_child("Skeleton3D", true, false) as Skeleton3D
		var head: Vector3 = skeleton.global_transform * skeleton.get_bone_global_pose(skeleton.find_bone("Head")).origin
		camera.look_at_from_position(head + Vector3(0.45, 0.08, 1.7), head + Vector3(0, -0.08, 0))
		await get_tree().create_timer(0.3).timeout
		await RenderingServer.frame_post_draw
		var image: Image = room.get_texture().get_image()
		image.resize(SIDE, SIDE, Image.INTERPOLATE_LANCZOS)
		image.save_png(ProjectSettings.globalize_path("%s/%s.png" % [out, Roster.hero_kit(i).hero_id]))
		print("PORTRAIT ", Roster.hero_kit(i).hero_id)
		model.queue_free()
		await get_tree().process_frame

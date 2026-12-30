extends Node3D

## Pictures of the reacting props: each at rest and reacting, then three places on the island.
## godot --path aether --resolution 1280x720 res://tools/slapstick_reel.tscn -- --out <folder> [--part=studio|island]

const IDS: Array[String] = ["slap_bounce_pad", "giant_mushroom", "awning_stall", "slap_spring_glove", "break_barrel_intact",
	"break_crate_intact", "break_pot_intact", "break_sign_intact", "chicken_coop", "hay_stack", "dwarf_rune_anvil"]
const CELL: Vector2i = Vector2i(400, 300)

var _out: String = "user://"
var _camera: Camera3D


func _ready() -> void:
	_run.call_deferred()


func _run() -> void:
	var args: PackedStringArray = OS.get_cmdline_user_args()
	if args.has("--out"):
		_out = args[args.find("--out") + 1]
	if not args.has("--part=island"):
		await _studio()
	if not args.has("--part=studio"):
		await _island()
	get_tree().quit()


func _wait(seconds: float) -> void:
	await get_tree().create_timer(seconds).timeout


func _grab() -> Image:
	await RenderingServer.frame_post_draw
	return get_viewport().get_texture().get_image()


func _look(from: Vector3, at: Vector3) -> void:
	_camera.global_position = from
	_camera.look_at(at)
	_camera.make_current()


func _studio() -> void:
	var stage: Node3D = Node3D.new()
	add_child(stage)
	var world: WorldEnvironment = WorldEnvironment.new()
	world.environment = Environment.new()
	world.environment.background_mode = Environment.BG_COLOR
	world.environment.background_color = Color(0.45, 0.6, 0.75)
	world.environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	world.environment.ambient_light_color = Color(0.7, 0.72, 0.8)
	world.environment.ambient_light_energy = 0.7
	stage.add_child(world)
	var sun: DirectionalLight3D = DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48, 30, 0)
	sun.shadow_enabled = true
	stage.add_child(sun)
	var floor_mesh: MeshInstance3D = Fx.mesh(Fx.box(Vector3(40, 0.2, 40)), Fx.matte(Color(0.35, 0.45, 0.28)))
	floor_mesh.position.y = -0.1
	stage.add_child(floor_mesh)
	_camera = Camera3D.new()
	_camera.fov = 45.0
	stage.add_child(_camera)
	var sheet: Image = Image.create_empty(CELL.x * 4, CELL.y * IDS.size(), false, Image.FORMAT_RGBA8)
	for row: int in IDS.size():
		var node: Node3D = Dressing.make_prop(IDS[row], true, true)
		stage.add_child(node)
		var prop: SlapstickProp = node.get_node("Body") as SlapstickProp
		var tall: float = maxf(2.0, prop.size.y)
		var far: float = maxf(prop.size.x, tall) * 2.1 + 1.2
		_look(Vector3(far * 0.45, tall * 0.9, far), Vector3(0, tall * 0.45, 0))
		await _wait(0.5)
		var shots: Array[float] = []
		var times: Array[float] = [0.07, 0.12, 0.5]
		match prop.kind:
			"glove":
				prop._rpc_punch(Vector3.RIGHT)
				times = [0.42, 0.18, 0.3]
			"break", "coop":
				prop._rpc_break(Vector3(3, 0, 1))
				times = [0.1, 0.3, 1.0]
			"anvil":
				prop._rpc_ring()
			_:
				prop._boing()
		var frames: Array[Image] = []
		_paste(sheet, await _rest(IDS[row], stage, node), 0, row)
		for i: int in times.size():
			if i == 0:
				pass
			await _wait(times[i])
			_paste(sheet, await _grab(), i + 1, row)
		print(IDS[row], " ", prop.kind, " broken=", prop.broken)
		node.free()
	sheet.save_png(_out + "/studio.png")
	sheet.get_region(Rect2i(0, 0, sheet.get_width(), CELL.y * 6)).save_png(_out + "/studio_a.png")
	sheet.get_region(Rect2i(0, CELL.y * 5, sheet.get_width(), CELL.y * 6)).save_png(_out + "/studio_b.png")
	stage.queue_free()
	await _wait(0.2)


## A second copy shows the prop at rest, so the first can go on reacting unobserved for a frame.
func _rest(id: String, stage: Node3D, busy: Node3D) -> Image:
	var still: Node3D = Dressing.make_prop(id, true, true)
	busy.visible = false
	stage.add_child(still)
	var image: Image = await _grab()
	still.free()
	busy.visible = true
	return image


func _paste(sheet: Image, shot: Image, column: int, row: int) -> void:
	shot.convert(Image.FORMAT_RGBA8)
	var crop: Image = shot.get_region(Rect2i((shot.get_width() - shot.get_height() * 4 / 3) / 2, 0, shot.get_height() * 4 / 3, shot.get_height()))
	crop.resize(CELL.x, CELL.y, Image.INTERPOLATE_LANCZOS)
	sheet.blit_rect(crop, Rect2i(Vector2i.ZERO, CELL), Vector2i(column * CELL.x, row * CELL.y))


func _island() -> void:
	var main: Node = (load("res://scenes/main.tscn") as PackedScene).instantiate()
	add_child(main)
	await _wait(0.6)
	var world: WorldGenerator = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
	(get_tree().get_first_node_in_group("run_director") as RunDirector).set_sandbox(true)
	GameEvents.world_seed_ready.emit(1337, [] as Array[int])
	await _wait(1.0)
	# Generation time with and without the reacting props.
	var spec: Variant = Dressing._pools.get("slapstick", {})
	for round_no: int in 2:
		for with: bool in [false, true]:
			Dressing._pools["slapstick"] = spec if with else {}
			await _wait(0.1)
			var start: int = Time.get_ticks_msec()
			world.generate(1337)
			print("generate with slapstick=", with, " ", Time.get_ticks_msec() - start, " ms")
	await _wait(1.5)
	var props: Array[Node] = get_tree().get_nodes_in_group(SlapstickProp.GROUP)
	var sites: Dictionary = {}
	for node: Node in props:
		var site: String = String(node.get_parent().get_parent().name)
		sites[site] = int(sites.get(site, 0)) + 1
	print(props.size(), " reacting props: ", sites)
	for layer: Node in main.find_children("*", "CanvasLayer", true, false):
		(layer as CanvasLayer).visible = false
	_camera = Camera3D.new()
	_camera.fov = 60.0
	_camera.far = 900.0
	add_child(_camera)
	var shown: Array[String] = []
	var places: int = 0
	for wanted: String in ["glove", "bounce", "break", "coop"]:
		var order: Array[Node] = props.duplicate()
		if wanted == "glove":
			order.reverse()
		for node: Node in order:
			var prop: SlapstickProp = node as SlapstickProp
			var site: String = String(prop.get_parent().get_parent().name)
			if prop.kind != wanted or shown.has(site) or places >= 3:
				continue
			shown.append(site)
			places += 1
			var at: Vector3 = prop.global_position
			var centre: Vector3 = (prop.get_parent().get_parent() as Node3D).global_position
			var out: Vector3 = ((at - centre) * Vector3(1, 0, 1)).normalized()
			# The first side from which nothing stands in the way.
			var from: Vector3 = at
			for turn: int in 16:
				from = at + out.rotated(Vector3.UP, turn * TAU / 16.0) * 6.0 + Vector3.UP * 4.0
				var ray: PhysicsRayQueryParameters3D = PhysicsRayQueryParameters3D.create(from, at + Vector3.UP * (prop.top() + 0.3), 1 | 2)
				if get_world_3d().direct_space_state.intersect_ray(ray).is_empty():
					break
			_look(from, at + Vector3.UP)
			await _wait(1.0)
			(await _grab()).save_png("%s/island%d_%s.png" % [_out, places, wanted])
			match wanted:
				"glove":
					prop._rpc_punch((_camera.global_basis.x * Vector3(1, 0, 1)).normalized())
					await _wait(0.6)
				"break", "coop":
					prop._rpc_break(-out * 4.0)
					await _wait(0.25)
				_:
					prop._boing()
					await _wait(0.07)
			(await _grab()).save_png("%s/island%d_%s_react.png" % [_out, places, wanted])
			print("island", places, " ", site, " ", prop.prop_id)
			break

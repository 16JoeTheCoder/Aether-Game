extends Node

## Pictures of Skein travelling, taken in the real game: a bot holds the keys, a side camera or her own camera looks on,
## and every shot becomes one contact sheet. Frame-stepped: run it with --fixed-fps 60.
##   GDQ_CLASS=gpu-light gdq --path aether --fixed-fps 60 --resolution 960x540 res://tools/skein_reel.tscn -- \
##     [--shots=skip,swing,glide,dive,slide,wall,cling,zip,stop] [--cam=side|game|front] [--out=<abs dir>] [--island=<seed>]

const HOME: Vector3 = Vector3(190.0, 0.2, 200.0)
const CELL: Vector2i = Vector2i(640, 360)
const COLS: int = 4
const KEYS: Array[String] = ["move_forward", "move_back", "move_left", "move_right", "jump_ascend", "jet_boost", "descend_crouch", "fire_repulsor", "fire_missiles", "special_q", "special_e", "ultimate_x"]

var _hero: SkeinHero
var _main: Node
var _cam: Camera3D
var _mode: String = "side"
var _out: String = ""
var _tiles: Array[Image] = []
var _label: Label


func _ready() -> void:
	_mode = NetManager.option("--cam", "side")
	_out = NetManager.option("--out", ProjectSettings.globalize_path("res://").path_join("../build/review/skein/reel"))
	DirAccess.make_dir_recursive_absolute(_out)
	_run.call_deferred()


func _run() -> void:
	CutsceneDirector.auto_skip = true
	_main = (load("res://scenes/main.tscn") as PackedScene).instantiate()
	add_child(_main)
	await _s(0.6)
	_main.call("enter_sandbox")
	await _s(1.2)
	var sandbox: Node = get_tree().get_first_node_in_group("sandbox_mode")
	sandbox.call("switch_hero", 2)
	await _s(0.6)
	_hero = (get_tree().get_first_node_in_group("net_manager") as NetManager).get_local_hero() as SkeinHero
	sandbox.call("set_god_mode", true)
	var env: EnvironmentController = get_tree().get_first_node_in_group("environment_controller") as EnvironmentController
	if env != null:
		env.hold_hour(float(NetManager.option("--hour", "15.5")))
	_cam = Camera3D.new()
	_cam.fov = 42.0
	_cam.far = 2600.0
	_cam.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	add_child(_cam)
	var island: String = NetManager.option("--island", "")
	if not island.is_empty():
		var world: WorldGenerator = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
		world.generate(int(island))
		await _s(1.5)
	for layer: Node in get_tree().root.find_children("*", "CanvasLayer", true, false):
		(layer as CanvasLayer).visible = false
	var over: CanvasLayer = CanvasLayer.new()
	over.layer = 120
	add_child(over)
	_label = Label.new()
	_label.position = Vector2(12, 8)
	_label.add_theme_font_size_override("font_size", 26)
	_label.add_theme_color_override("font_outline_color", Color.BLACK)
	_label.add_theme_constant_override("outline_size", 8)
	over.add_child(_label)
	for shot: String in NetManager.option("--shots", "skip,swing,glide,dive,slide,wall,cling,zip,stop").split(","):
		_tiles.clear()
		await call("_shot_" + shot)
		_keys_up()
		_sheet("%s_%s" % [shot, _mode])
	print("SKEIN REEL DONE")
	get_tree().quit(0)


func _s(seconds: float) -> void:
	for i: int in maxi(1, roundi(seconds * 60.0)):
		await get_tree().physics_frame


func _keys_up() -> void:
	for key: String in KEYS:
		Input.action_release(key)


func _place(at: Vector3, yaw: float = 0.0, pitch: float = -0.05, speed: Vector3 = Vector3.ZERO) -> void:
	_keys_up()
	_hero.recall_to(at)
	_hero.get_camera_rig().set_yaw(yaw)
	_hero.get_camera_rig().set("_pitch", pitch)
	await _s(0.25)
	if speed != Vector3.ZERO:
		_hero.velocity = speed


func _process(_delta: float) -> void:
	if _hero == null or _cam == null:
		return
	if _mode == "game":
		_hero.get_camera_rig().activate()
		return
	_cam.make_current()
	var at: Vector3 = _hero.get_global_transform_interpolated().origin + Vector3.UP * 1.1
	var way: Vector3 = Vector3(_hero.velocity.x, 0, _hero.velocity.z)
	way = way.normalized() if way.length() > 3.0 else Vector3(0, 0, -1)
	var off: Vector3 = way.cross(Vector3.UP) * 7.5 + Vector3.UP * 0.9
	if _mode == "front":
		off = way * 6.0 + way.cross(Vector3.UP) * 3.5 + Vector3.UP * 1.2
	elif _mode == "top":
		off = way * -3.0 + Vector3.UP * 7.0
	elif _mode == "wide":
		off = way.cross(Vector3.UP) * 30.0 + Vector3.UP * 5.0
	_cam.look_at_from_position(at + off, at, Vector3.UP)


## `count` pictures, `every` seconds apart.
func _take(count: int, every: float) -> void:
	for i: int in count:
		await _s(every)
		_label.text = "%s  %.0f m/s  %.0f m up  %s" % [str(SkeinMotor.State.keys()[_hero.get_mode()]).to_lower(), _hero.velocity.length(), _hero.global_position.y, _hero.get_animator().get_base_clip()]
		await RenderingServer.frame_post_draw
		var tile: Image = get_viewport().get_texture().get_image()
		tile.resize(CELL.x, CELL.y, Image.INTERPOLATE_BILINEAR)
		_tiles.append(tile)


func _sheet(shot: String) -> void:
	if _tiles.is_empty():
		return
	var rows: int = ceili(_tiles.size() / float(COLS))
	var sheet: Image = Image.create(CELL.x * COLS, CELL.y * rows, false, _tiles[0].get_format())
	for i: int in _tiles.size():
		sheet.blit_rect(_tiles[i], Rect2i(Vector2i.ZERO, CELL), Vector2i((i % COLS) * CELL.x, (i / COLS) * CELL.y))
	sheet.save_png(_out.path_join(shot + ".png"))
	print("SKEIN REEL %s" % _out.path_join(shot + ".png"))


func _shot_skip() -> void:
	await _place(HOME)
	Input.action_press("move_forward")
	Input.action_press("fire_repulsor")
	await _s(1.0)
	await _take(8, 0.12)


func _shot_swing() -> void:
	await _place(Vector3(0, 6, 60), 0.0, 0.15, Vector3(0, 4, -24))
	Input.action_press("move_forward")
	Input.action_press("fire_repulsor")
	await _take(12, 0.22)


## Tweak World's course with the developer readout on.
func _shot_lane() -> void:
	var sandbox: Node = get_tree().get_first_node_in_group("sandbox_mode")
	sandbox.call("set_skein_readout", true)
	await _place(Vector3(-235, 12, -160), -PI * 0.5, 0.1, Vector3(26, 2, 0))
	Input.action_press("move_forward")
	Input.action_press("fire_repulsor")
	await _take(12, 0.3)
	sandbox.call("set_skein_readout", false)


func _shot_canyon() -> void:
	await _place(Vector3(-185, 8, 110), 0.0, 0.1, Vector3(0, 2, -28))
	Input.action_press("move_forward")
	Input.action_press("fire_repulsor")
	await _take(12, 0.3)


func _shot_glide() -> void:
	await _place(HOME + Vector3.UP * 40.0, 0.0, -0.08, Vector3(0, 0, -30))
	Input.action_press("fire_missiles")
	Input.action_press("move_forward")
	await _take(4, 0.12)
	Input.action_press("move_left")
	await _take(4, 0.2)


func _shot_dive() -> void:
	await _place(HOME + Vector3.UP * 60.0, 0.0, -0.6, Vector3(0, -12, -25))
	Input.action_press("fire_missiles")
	Input.action_press("jet_boost")
	Input.action_press("move_forward")
	await _take(4, 0.2)
	Input.action_release("fire_missiles")
	await _take(4, 0.2)


func _shot_slide() -> void:
	await _place(HOME + Vector3.UP * 7.0, 0.0, -0.1, Vector3(0, -12, -32))
	Input.action_press("move_forward")
	await _take(12, 0.09)


func _shot_stop() -> void:
	await _place(HOME + Vector3.UP * 3.0, 0.0, -0.1, Vector3(0, -4, -36))
	await _take(8, 0.25)


func _tower() -> Vector3:
	var at: Vector3 = Vector3.INF
	for node: Node in get_tree().root.find_children("SwingPylon*", "StaticBody3D", true, false):
		if (node as Node3D).global_position.distance_to(_hero.global_position) < at.distance_to(_hero.global_position) or at == Vector3.INF:
			at = (node as Node3D).global_position
	return at


func _shot_wall() -> void:
	var at: Vector3 = _tower()
	await _place(at + Vector3(0.6, 2.0, 9.0), 0.0, 0.2, Vector3(0, 8, -24))
	Input.action_press("move_forward")
	await _take(8, 0.12)


func _shot_cling() -> void:
	var at: Vector3 = _tower()
	await _place(at + Vector3(0.3, 9.0, 4.0), 0.0, 0.0, Vector3(0, 0, -9))
	Input.action_press("move_forward")
	await _s(0.4)
	Input.action_release("move_forward")
	await _take(4, 0.25)


func _shot_zip() -> void:
	await _place(Vector3(190, 0.2, 120))
	get_tree().get_first_node_in_group("sandbox_mode").call("spawn_training_dummy")
	await _s(0.4)
	var foe: Node3D = Fx.nearest(get_tree(), &"enemies", _hero.global_position, 200.0)
	if foe == null:
		print("SKEIN REEL no foe")
		return
	await _place(foe.global_position + Vector3(0, 6, 26))
	var to: Vector3 = Fx.center(foe) - _hero.get_camera_rig().get_camera().global_position
	_hero.get_camera_rig().set_yaw(atan2(-to.x, -to.z))
	_hero.get_camera_rig().set("_pitch", atan2(to.y, Vector2(to.x, to.z).length()))
	Input.action_press("fire_repulsor")
	await _take(8, 0.08)

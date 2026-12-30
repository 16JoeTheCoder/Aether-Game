extends Node3D

## Dev tool: cooked armour on every hero, as sheets.
## godot --path aether --resolution 1280x720 res://tools/plates_reel.tscn -- --out=<dir> [--hero=0] [--pose=idle|sprint|fly]
## Row one: intact, three plates gone, all gone (front, then back). Row two: tiers 0 to 4.

const ANIMATORS: Array[String] = ["hero_rig_animator", "tempest_animator", "skein_animator", "ringwright_animator", "rootcaller_animator", "hexhand_animator"]
const NAMES: Array[String] = ["petrel", "tempest", "skein", "ringwright", "rootcaller", "hexhand"]
const CELL: Vector2i = Vector2i(320, 440)
## [label, missing mask, cracked mask, tier, seen from behind]
const SHOTS: Array[Array] = [
	["intact", 0, 0, 0, false], ["3 gone, 1 cracked", 21, 2, 0, false], ["all gone", 63, 0, 0, false], ["intact back", 0, 0, 0, true], ["3 gone back", 21, 0, 0, true], ["all gone back", 63, 0, 0, true],
	["raw", 0, 0, 0, false], ["medium", 0, 0, 1, false], ["well done", 0, 0, 2, false], ["charred", 0, 0, 3, false], ["crispy", 0, 0, 4, false], ["crispy cooked", 63, 0, 4, false],
]

var _camera: Camera3D
var _label: Label
var _animator: HeroRigAnimator
var _body: Node3D
var _velocity: Vector3 = Vector3.ZERO
var _state: int = GameTypes.MovementState.GROUNDED
var _on_floor: bool = true
var _spin: float = 0.0


func _ready() -> void:
	var out: String = NetManager.option("--out", "user://plates")
	DirAccess.make_dir_recursive_absolute(out)
	var world: WorldEnvironment = WorldEnvironment.new()
	world.environment = Environment.new()
	world.environment.background_mode = Environment.BG_COLOR
	world.environment.background_color = Color(0.5, 0.56, 0.62)
	world.environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	world.environment.ambient_light_color = Color(0.75, 0.8, 0.9)
	world.environment.ambient_light_energy = 0.7
	add_child(world)
	var sun: DirectionalLight3D = DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-40, 25, 0)
	sun.shadow_enabled = true
	add_child(sun)
	add_child(Fx.mesh(Fx.box(Vector3(20, 0.1, 20)), Fx.matte(Color(0.34, 0.36, 0.38))))
	(get_child(-1) as Node3D).position.y = -0.05
	_camera = Camera3D.new()
	_camera.fov = 30.0
	add_child(_camera)
	_label = Label.new()
	_label.add_theme_font_size_override("font_size", 30)
	_label.add_theme_color_override("font_outline_color", Color.BLACK)
	_label.add_theme_constant_override("outline_size", 8)
	var layer: CanvasLayer = CanvasLayer.new()
	layer.add_child(_label)
	add_child(layer)
	match NetManager.option("--pose", "idle"):
		"sprint":
			_velocity.z = 14.5
		"fly":
			_velocity = Vector3(0, 0, 30)
			_state = GameTypes.MovementState.FLIGHT_CRUISE
			_on_floor = false
	var only: String = NetManager.option("--hero")
	for hero: int in ANIMATORS.size():
		if only.is_empty() or int(only) == hero:
			await _sheet(hero, out)
	get_tree().quit()


func _sheet(hero: int, out: String) -> void:
	if _body != null:
		_body.queue_free()
	_body = Node3D.new()
	add_child(_body)
	_animator = (load("res://scripts/player/%s.gd" % ANIMATORS[hero]) as Script).new() as HeroRigAnimator
	_animator.configure(Roster.hero_kit(hero))
	_body.add_child(_animator)
	_animator.apply_palette.call_deferred(0)
	await get_tree().create_timer(0.8).timeout
	var plates: HeroPlates = _animator.get_node("HeroPlates") as HeroPlates
	var sheet: Image = null
	for i: int in SHOTS.size():
		var shot: Array = SHOTS[i]
		_spin = PI if shot[4] else 0.0
		plates.show_state(shot[1], shot[2], shot[3])
		_label.text = String(shot[0])
		print("SHOT %d %d ms" % [i, Time.get_ticks_msec()])
		await get_tree().create_timer(1.0 if i == 0 else 0.6).timeout
		await RenderingServer.frame_post_draw
		var image: Image = get_viewport().get_texture().get_image()
		if sheet == null:
			sheet = Image.create(CELL.x * 6, CELL.y * 2, false, image.get_format())
		image.resize(CELL.y * image.get_width() / image.get_height(), CELL.y)
		sheet.blit_rect(image, Rect2i(Vector2i((image.get_width() - CELL.x) / 2, 0), CELL), Vector2i(CELL.x * (i % 6), CELL.y * (i / 6)))
	var pose: String = NetManager.option("--pose", "idle")
	sheet.save_png("%s/%s_%s.png" % [out, NAMES[hero], pose])
	print("PLATES %s %s" % [NAMES[hero], pose])


func _physics_process(delta: float) -> void:
	if _animator != null:
		_animator.update_pose(_state, _velocity, 0.0, _on_floor, 0.6, delta)


func _process(_delta: float) -> void:
	var at: Vector3 = Vector3(0, 0.98, 0)
	var from: Vector3 = Vector3(1.6, 0.35, 3.7) if NetManager.option("--pose", "idle") == "idle" else Vector3(3.6, 0.5, 2.0)
	_camera.global_position = at + from.rotated(Vector3.UP, _spin)
	_camera.look_at(at)
	# The label sits inside the cropped cell.
	_label.position = Vector2(get_viewport().get_visible_rect().size.x * 0.5 - 140.0, 8.0)

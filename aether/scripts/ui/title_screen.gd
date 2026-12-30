class_name TitleScreen
extends Control

## The name of the game over the live compound, a slow drift of the camera, "Press any key", then the camera glides
## into the hero's own view and the lobby is as before. Shown once, on a normal start only.

signal finished

const TOOL_ARGS: Array[String] = ["--quick-test", "--join", "--host", "--server", "--test-world"]
const AMBER: Color = VisorOverlay.AMBER
const BONE: Color = VisorOverlay.BONE

static var _shown: bool = false

var _camera: Camera3D
var _card: Control
var _press: Label
var _time: float = 0.0
var _leaving: bool = false
var _leave_t: float = 0.0
var _from: Transform3D
var _from_fov: float = 60.0


static func should_show(args: PackedStringArray, headless: bool, game_is_scene: bool) -> bool:
	if headless or not game_is_scene:
		return false
	for arg: String in args:
		if TOOL_ARGS.has(arg.get_slice("=", 0)):
			return false
	return true


## True the first time only, so a new run does not bring the title back.
static func wanted(tree: SceneTree) -> bool:
	if _shown or NetManager.is_dedicated():
		return false
	var scene: Node = tree.current_scene
	var game: bool = scene != null and scene.scene_file_path == "res://scenes/main.tscn"
	if not should_show(OS.get_cmdline_user_args() + OS.get_cmdline_args(), DisplayServer.get_name() == "headless", game):
		return false
	_shown = true
	return true


func is_holding_screen() -> bool:
	return not is_queued_for_deletion()


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_STOP
	_camera = Camera3D.new()
	_camera.fov = UiMotion.num("title_fov", 62.0)
	_camera.far = 2600.0
	_camera.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	add_child(_camera)
	_drift()
	_camera.make_current()
	_card = Control.new()
	_card.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_card.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_card)
	var shade: TextureRect = TextureRect.new()
	var fade: Gradient = Gradient.new()
	fade.set_color(0, Color(0.01, 0.02, 0.035, 0.0))
	fade.set_color(1, Color(0.01, 0.02, 0.035, 0.82))
	var picture: GradientTexture2D = GradientTexture2D.new()
	picture.gradient = fade
	picture.fill_from = Vector2(0, 0.35)
	picture.fill_to = Vector2(0, 1)
	shade.texture = picture
	shade.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	shade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_card.add_child(shade)
	var words: VBoxContainer = VBoxContainer.new()
	words.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	words.alignment = BoxContainer.ALIGNMENT_END
	words.add_theme_constant_override("separation", 14)
	words.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_card.add_child(words)
	words.add_child(_line(str(ProjectSettings.get_setting("application/config/name")).to_upper(), 76, BONE))
	_press = _line("Press any key", 22, AMBER)
	words.add_child(_press)
	var gap: Control = Control.new()
	gap.custom_minimum_size.y = 70.0
	words.add_child(gap)
	_card.modulate.a = 0.0
	_card.create_tween().tween_property(_card, "modulate:a", 1.0, 0.8)


func _line(text: String, points: int, color: Color) -> Label:
	var l: Label = Label.new()
	l.text = text
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.add_theme_font_size_override("font_size", points)
	l.add_theme_color_override("font_color", color)
	l.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.7))
	l.add_theme_constant_override("shadow_offset_y", 3)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l


## A slow swing around the middle of the deck, well inside the walls.
func _drift() -> void:
	var angle: float = UiMotion.num("title_start_rad", 0.5) + sin(_time * UiMotion.num("title_drift_speed", 0.07)) * UiMotion.num("title_drift_rad", 0.7)
	var radius: float = UiMotion.num("title_radius_m", 10.5)
	var target: Vector3 = Vector3(0, 1.6, -1.0)
	var at: Vector3 = Vector3(sin(angle) * radius, UiMotion.num("title_height_m", 4.6), cos(angle) * radius)
	var hit: Dictionary = {}
	if is_inside_tree() and _camera.is_inside_tree():
		var space: PhysicsDirectSpaceState3D = _camera.get_world_3d().direct_space_state
		if space != null:
			hit = space.intersect_ray(PhysicsRayQueryParameters3D.create(target + Vector3.UP * 1.5, at, 2))
	if not hit.is_empty():
		at = (hit["position"] as Vector3).lerp(target, 0.12)
	_camera.look_at_from_position(at, target)


func _process(delta: float) -> void:
	_time += delta
	if not _leaving:
		_press.modulate.a = 0.55 + 0.45 * sin(_time * 3.0)
		_drift()
		return
	var total: float = UiMotion.num("title_handover_s", 1.1)
	_leave_t = minf(1.0, _leave_t + delta / maxf(0.05, total))
	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	var hero: PetrelHero = net.get_local_hero() as PetrelHero if net != null else null
	var there: Camera3D = hero.get_camera_rig().get_camera() if hero != null else null
	if there != null:
		var eased: float = smoothstep(0.0, 1.0, _leave_t)
		_camera.global_transform = _from.interpolate_with(there.global_transform, eased)
		_camera.fov = lerpf(_from_fov, there.fov, eased)
	if _leave_t >= 1.0:
		if there != null:
			there.make_current()
		queue_free()
		finished.emit()


## Any key or click moves on.
func proceed() -> void:
	if _leaving:
		return
	_leaving = true
	_from = _camera.global_transform
	_from_fov = _camera.fov
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_card.create_tween().tween_property(_card, "modulate:a", 0.0, 0.3)


func _input(event: InputEvent) -> void:
	var pressed: bool = (event is InputEventKey or event is InputEventMouseButton or event is InputEventJoypadButton) and event.is_pressed() and not event.is_echo()
	if not pressed:
		return
	get_viewport().set_input_as_handled()
	if _time > 0.4:
		proceed()

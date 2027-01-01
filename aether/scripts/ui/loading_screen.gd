class_name LoadingScreen
extends CanvasLayer

## Stage 6 designed loading screen: dark-slate backdrop with amber and cyan glow, active hero emblem,
## smooth progress bar + phase status via `set_progress(ratio, status)`, rotating feel/combat tips and a
## clean 0.35 s fade-out in `finish_loading()`.

const AMBER: Color = Color(1.0, 0.62, 0.24)
const CYAN: Color = Color(0.35, 0.85, 1.0)
const BONE: Color = Color(0.93, 0.9, 0.82)
const SLATE: Color = Color(0.025, 0.04, 0.065)
const TIP_INTERVAL_S: float = 3.6
const FADE_OUT_S: float = 0.35

const TIPS: Array[String] = [
	"PETREL: SPACE twice in flight glides down into a roll; CTRL slams down with a Superhero Landing.",
	"PETREL: E is super flight. You can keep shooting, and near a titan the ring forms a point that drills in.",
	"SKEIN: press SPACE mid-air to swing on a real web pendulum.",
	"TEMPEST: double-tap SPACE for Storm-God Flight; RMB throws the hammer, hold it to haul it home.",
	"LMB is your primary attack. RMB is your heavy or control move.",
	"Q triggers your signature special. E triggers your utility or mobility special.",
	"X unleashes your Ultimate the moment it is ready.",
	"F interacts, revives allies, grabs and finishes foes.",
	"M opens the island map. ESC pauses the game in singleplayer only.",
]


## Low-alpha blueprint grid drawn behind the UI.
class GridOverlay extends Control:
	func _ready() -> void:
		mouse_filter = Control.MOUSE_FILTER_IGNORE
		set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		resized.connect(queue_redraw)

	func _draw() -> void:
		var line_col: Color = Color(0.93, 0.9, 0.82, 0.035)
		var step: float = 64.0
		var x: float = 0.0
		while x <= size.x:
			draw_line(Vector2(x, 0.0), Vector2(x, size.y), line_col, 1.0)
			x += step
		var y: float = 0.0
		while y <= size.y:
			draw_line(Vector2(0.0, y), Vector2(size.x, y), line_col, 1.0)
			y += step
		var glow: Color = Color(1.0, 0.62, 0.24, 0.05)
		draw_line(Vector2(0.0, size.y * 0.72), Vector2(size.x * 0.42, size.y), glow, 2.0)
		draw_line(Vector2(size.x * 0.58, 0.0), Vector2(size.x, size.y * 0.28), Color(0.35, 0.85, 1.0, 0.06), 2.0)


var _root: Control
var _bar: ProgressBar
var _status: Label
var _percent: Label
var _tip: Label
var _hero_label: Label
var _emblem_panel: Panel
var _emblem_label: Label
var _accent: Color = AMBER
var _target_ratio: float = 0.0
var _pending_status: String = ""
var _pending_ratio: float = 0.0
var _bar_tween: Tween
var _tip_tween: Tween
var _tip_index: int = 0
var _tip_clock: float = 0.0
var _time: float = 0.0
var _finishing: bool = false


func _init() -> void:
	layer = 100
	process_mode = Node.PROCESS_MODE_ALWAYS


func _ready() -> void:
	_root = Control.new()
	_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_root.mouse_filter = Control.MOUSE_FILTER_STOP
	add_child(_root)
	_build_backdrop()
	_build_header()
	_build_progress()
	_build_tips()
	if _pending_ratio > 0.0 or not _pending_status.is_empty():
		set_progress(_pending_ratio, _pending_status)


# --- Helpers -------------------------------------------------------------------------------------

func _flat(bg: Color, border: Color, border_w: int = 1, radius: int = 8, pad: int = 10) -> StyleBoxFlat:
	var box: StyleBoxFlat = StyleBoxFlat.new()
	box.bg_color = bg
	box.border_color = border
	box.set_border_width_all(border_w)
	box.set_corner_radius_all(radius)
	box.set_content_margin_all(float(pad))
	return box


func _label(text: String, points: int, color: Color, align: HorizontalAlignment = HORIZONTAL_ALIGNMENT_LEFT) -> Label:
	var l: Label = Label.new()
	l.text = text
	l.horizontal_alignment = align
	l.add_theme_font_size_override("font_size", points)
	l.add_theme_color_override("font_color", color)
	l.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.55))
	l.add_theme_constant_override("shadow_offset_y", 2)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l


func _region(parent: Control, anchors: Vector4, offsets: Vector4) -> Control:
	var c: Control = Control.new()
	c.anchor_left = anchors.x
	c.anchor_top = anchors.y
	c.anchor_right = anchors.z
	c.anchor_bottom = anchors.w
	c.offset_left = offsets.x
	c.offset_top = offsets.y
	c.offset_right = offsets.z
	c.offset_bottom = offsets.w
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	parent.add_child(c)
	return c


func _glow_texture(color: Color, center: Vector2, edge: Vector2) -> GradientTexture2D:
	var grad: Gradient = Gradient.new()
	grad.set_color(0, Color(color, 0.30))
	grad.set_color(1, Color(color, 0.0))
	grad.set_offset(0, 0.0)
	grad.set_offset(1, 1.0)
	var tex: GradientTexture2D = GradientTexture2D.new()
	tex.gradient = grad
	tex.width = 256
	tex.height = 256
	tex.fill = GradientTexture2D.FILL_RADIAL
	tex.fill_from = center
	tex.fill_to = edge
	return tex


# --- UI construction -----------------------------------------------------------------------------

func _build_backdrop() -> void:
	var base: ColorRect = ColorRect.new()
	base.color = SLATE
	base.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	base.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(base)
	var grad: Gradient = Gradient.new()
	grad.set_color(0, Color(0.075, 0.115, 0.175, 1.0))
	grad.set_color(1, Color(0.012, 0.022, 0.04, 1.0))
	grad.set_offset(0, 0.0)
	grad.set_offset(1, 1.0)
	grad.add_point(0.55, Color(0.03, 0.05, 0.085, 1.0))
	var sky: GradientTexture2D = GradientTexture2D.new()
	sky.gradient = grad
	sky.width = 256
	sky.height = 256
	sky.fill = GradientTexture2D.FILL_LINEAR
	sky.fill_from = Vector2(0.0, 0.0)
	sky.fill_to = Vector2(0.85, 1.0)
	var sky_rect: TextureRect = TextureRect.new()
	sky_rect.texture = sky
	sky_rect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	sky_rect.stretch_mode = TextureRect.STRETCH_SCALE
	sky_rect.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	sky_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(sky_rect)
	var amber_rect: TextureRect = TextureRect.new()
	amber_rect.texture = _glow_texture(AMBER, Vector2(0.12, 0.92), Vector2(0.62, 0.92))
	amber_rect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	amber_rect.stretch_mode = TextureRect.STRETCH_SCALE
	amber_rect.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	amber_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(amber_rect)
	var cyan_rect: TextureRect = TextureRect.new()
	cyan_rect.texture = _glow_texture(CYAN, Vector2(0.9, 0.08), Vector2(0.4, 0.08))
	cyan_rect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	cyan_rect.stretch_mode = TextureRect.STRETCH_SCALE
	cyan_rect.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	cyan_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(cyan_rect)
	var grid: GridOverlay = GridOverlay.new()
	_root.add_child(grid)


func _read_hero() -> Dictionary:
	var index: int = 0
	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	if net != null:
		index = net.get_hero_pick(net.get_local_peer_id())
	var kit: HeroKitResource = Roster.hero_kit(clampi(index, 0, maxi(0, Roster.hero_count() - 1)))
	var accent: Color = kit.emissive_color
	if accent.a <= 0.01:
		accent = AMBER
	return {"name": kit.display_name, "accent": accent}


func _build_header() -> void:
	var info: Dictionary = _read_hero()
	_accent = info["accent"] as Color
	var hero_name: String = str(info["name"])
	var hero_block: Control = _region(_root, Vector4(0, 0, 0, 0), Vector4(72, 52, 980, 168))
	var title_row: VBoxContainer = VBoxContainer.new()
	title_row.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	title_row.add_theme_constant_override("separation", 2)
	title_row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hero_block.add_child(title_row)
	var game_name: String = str(ProjectSettings.get_setting("application/config/name")).to_upper()
	if game_name.is_empty():
		game_name = "IRON AETHER SWARM"
	title_row.add_child(_label(game_name, 46, BONE))
	var line_row: HBoxContainer = HBoxContainer.new()
	line_row.add_theme_constant_override("separation", 10)
	line_row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	title_row.add_child(line_row)
	var bar: ColorRect = ColorRect.new()
	bar.color = _accent
	bar.custom_minimum_size = Vector2(42, 4)
	bar.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	line_row.add_child(bar)
	line_row.add_child(_label("DANGER ROOM PROTOCOL  ·  ISLAND DEPLOYMENT", 13, AMBER))
	var hero_region: Control = _region(_root, Vector4(1, 0, 1, 0), Vector4(-480, 46, -64, 166))
	var hero_row: HBoxContainer = HBoxContainer.new()
	hero_row.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	hero_row.alignment = BoxContainer.ALIGNMENT_END
	hero_row.add_theme_constant_override("separation", 14)
	hero_row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hero_region.add_child(hero_row)
	var names: VBoxContainer = VBoxContainer.new()
	names.alignment = BoxContainer.ALIGNMENT_CENTER
	names.add_theme_constant_override("separation", 0)
	names.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hero_row.add_child(names)
	names.add_child(_label("ACTIVE HERO", 11, Color(BONE, 0.55), HORIZONTAL_ALIGNMENT_RIGHT))
	_hero_label = _label(hero_name.to_upper(), 26, _accent, HORIZONTAL_ALIGNMENT_RIGHT)
	names.add_child(_hero_label)
	_emblem_panel = Panel.new()
	_emblem_panel.custom_minimum_size = Vector2(82, 82)
	_emblem_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_emblem_panel.add_theme_stylebox_override("panel", _flat(Color(_accent, 0.14), Color(_accent, 0.95), 2, 41, 0))
	hero_row.add_child(_emblem_panel)
	_emblem_label = _label(hero_name.substr(0, 1).to_upper(), 38, _accent, HORIZONTAL_ALIGNMENT_CENTER)
	_emblem_label.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_emblem_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_emblem_panel.add_child(_emblem_label)


func _build_progress() -> void:
	var region: Control = _region(_root, Vector4(0, 1, 1, 1), Vector4(140, -164, -140, -92))
	var col: VBoxContainer = VBoxContainer.new()
	col.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	col.add_theme_constant_override("separation", 8)
	col.mouse_filter = Control.MOUSE_FILTER_IGNORE
	region.add_child(col)
	var head: HBoxContainer = HBoxContainer.new()
	head.mouse_filter = Control.MOUSE_FILTER_IGNORE
	col.add_child(head)
	_status = _label("PREPARING LOBBY...", 16, BONE)
	_status.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	head.add_child(_status)
	_percent = _label("0%", 16, _accent, HORIZONTAL_ALIGNMENT_RIGHT)
	head.add_child(_percent)
	_bar = ProgressBar.new()
	_bar.min_value = 0.0
	_bar.max_value = 1.0
	_bar.step = 0.001
	_bar.value = 0.0
	_bar.show_percentage = false
	_bar.custom_minimum_size = Vector2(0, 20)
	_bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_bar.add_theme_stylebox_override("background", _flat(Color(0.07, 0.095, 0.135, 0.95), Color(BONE, 0.16), 1, 10, 0))
	_bar.add_theme_stylebox_override("fill", _flat(AMBER, Color(1.0, 0.82, 0.55, 0.9), 1, 10, 0))
	col.add_child(_bar)


func _build_tips() -> void:
	var region: Control = _region(_root, Vector4(0, 1, 1, 1), Vector4(140, -300, -140, -188))
	var col: VBoxContainer = VBoxContainer.new()
	col.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	col.add_theme_constant_override("separation", 6)
	col.mouse_filter = Control.MOUSE_FILTER_IGNORE
	region.add_child(col)
	col.add_child(_label("FIELD MANUAL", 11, CYAN))
	_tip = _label(TIPS[0], 20, BONE)
	_tip.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_tip.custom_minimum_size = Vector2(0, 58)
	_tip.size_flags_vertical = Control.SIZE_EXPAND_FILL
	col.add_child(_tip)


# --- API -----------------------------------------------------------------------------------------

## ratio 0..1 drives the bar (smoothed); status is the phase line under the title bar.
func set_progress(ratio: float, status: String = "") -> void:
	_pending_ratio = clampf(ratio, 0.0, 1.0)
	_target_ratio = _pending_ratio
	if not status.is_empty():
		_pending_status = status
	if _bar == null:
		return
	if not status.is_empty():
		_status.text = status
	if _bar_tween != null and _bar_tween.is_valid():
		_bar_tween.kill()
	_bar_tween = create_tween()
	_bar_tween.set_ignore_time_scale(true)
	_bar_tween.tween_property(_bar, "value", _target_ratio, 0.35).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)


## Fades the whole screen out over 0.35 s and frees itself.
func finish_loading() -> void:
	if _finishing:
		return
	_finishing = true
	if _bar != null:
		if _bar_tween != null and _bar_tween.is_valid():
			_bar_tween.kill()
		_bar.value = 1.0
	if _status != null:
		_status.text = "DEPLOYMENT READY"
	if _root == null:
		queue_free()
		return
	var tween: Tween = create_tween()
	tween.set_ignore_time_scale(true)
	tween.tween_property(_root, "modulate:a", 0.0, FADE_OUT_S)
	tween.tween_callback(func() -> void: queue_free())


func _next_tip() -> void:
	_tip_clock = 0.0
	if _tip == null:
		return
	_tip_index = (_tip_index + 1) % TIPS.size()
	if _tip_tween != null and _tip_tween.is_valid():
		_tip_tween.kill()
	_tip_tween = create_tween()
	_tip_tween.set_ignore_time_scale(true)
	_tip_tween.tween_property(_tip, "modulate:a", 0.0, 0.22)
	_tip_tween.tween_callback(func() -> void: _tip.text = TIPS[_tip_index])
	_tip_tween.tween_property(_tip, "modulate:a", 1.0, 0.32)


func _process(delta: float) -> void:
	if _finishing:
		return
	_time += delta
	if _bar != null and _percent != null:
		_percent.text = "%d%%" % int(round(_bar.value * 100.0))
	if _emblem_panel != null:
		var pulse: float = 0.5 + 0.5 * sin(_time * 2.4)
		_emblem_panel.modulate = Color(1, 1, 1, 0.86 + 0.14 * pulse)
	_tip_clock += delta
	if _tip_clock >= TIP_INTERVAL_S:
		_next_tip()

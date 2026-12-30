class_name SandboxPanel
extends CanvasLayer

## Compact control card for the flat-plane Sandbox arena. Tab (or F1 while closed) toggles the card and the mouse
## cursor, and releases the hero's input while it is open. Built in code so no scene or preload is needed.

const PRIMARY_HERO_COUNT: int = 3
const DIFF_MIN: float = 0.25
const DIFF_MAX: float = 3.0
const DIFF_STEP: float = 0.25
const ACCENT: Color = Color(0.96, 0.72, 0.32)
const TEAL: Color = Color(0.36, 0.82, 0.9)
const BONE: Color = Color(0.9, 0.88, 0.82)
const MUTED: Color = Color(0.62, 0.68, 0.74)
const DANGER: Color = Color(0.9, 0.38, 0.32)
const BUTTON_BG: Color = Color(0.1, 0.14, 0.18, 0.92)
const BUTTON_BORDER: Color = Color(0.55, 0.65, 0.75, 0.24)
const MARK_LABELS: Array[String] = ["Mark I", "Mark II", "Omega"]

var _sandbox: Node
var _open: bool = false
var _syncing: bool = false
var _poll: float = 0.0

var _root: Control
var _panel: PanelContainer
var _hint: Label
var _hero_buttons: Array[Button] = []
var _mark_buttons: Array[Button] = []
var _auto_level: CheckBox
var _boss_picker: OptionButton
var _spawn_boss_button: Button
var _boss_ids: Array[StringName] = []
var _counts_label: Label
var _god_mode: CheckBox
var _difficulty_slider: HSlider
var _difficulty_label: Label
var _dummy_stats_label: Label
var _damage_numbers: CheckBox


func _ready() -> void:
	layer = 50
	_build_ui()
	_refresh()


func bind(sandbox: Node) -> void:
	if _sandbox == sandbox:
		_refresh()
		return
	if _sandbox != null and is_instance_valid(_sandbox) and _sandbox.is_connected("sandbox_state_changed", _refresh):
		_sandbox.disconnect("sandbox_state_changed", _refresh)
	_sandbox = sandbox
	if _sandbox != null and not _sandbox.is_connected("sandbox_state_changed", _refresh):
		_sandbox.connect("sandbox_state_changed", _refresh)
	_refresh()


func _process(delta: float) -> void:
	if not _open or _sandbox == null:
		return
	_poll += delta
	if _poll < 0.2:
		return
	_poll = 0.0
	_apply_gate()
	_refresh_counts()


func _input(event: InputEvent) -> void:
	var key: InputEventKey = event as InputEventKey
	if key == null or not key.pressed or key.echo:
		return
	var code: int = key.physical_keycode
	if code == 0:
		code = key.keycode
	if code == KEY_TAB or (not _open and code == KEY_F1):
		_set_open(not _open)
		get_viewport().set_input_as_handled()


# --- Construction --------------------------------------------------------------------------------

func _build_ui() -> void:
	_root = Control.new()
	_root.name = "PanelRoot"
	_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_root)

	_hint = Label.new()
	_hint.name = "CollapsedHint"
	_hint.text = "[TAB] Sandbox Controls"
	_hint.position = Vector2(14.0, 12.0)
	_hint.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_hint.add_theme_font_size_override("font_size", 11)
	_hint.add_theme_color_override("font_color", Color(BONE, 0.7))
	_hint.add_theme_color_override("font_shadow_color", Color(0.0, 0.0, 0.0, 0.7))
	_hint.add_theme_constant_override("shadow_offset_x", 1)
	_hint.add_theme_constant_override("shadow_offset_y", 1)
	_root.add_child(_hint)

	_panel = PanelContainer.new()
	_panel.name = "Card"
	_panel.position = Vector2(14.0, 14.0)
	_panel.custom_minimum_size = Vector2(304.0, 0.0)
	_panel.theme = _make_theme()
	_panel.mouse_filter = Control.MOUSE_FILTER_STOP
	_panel.visible = false
	_root.add_child(_panel)

	var body: VBoxContainer = VBoxContainer.new()
	body.name = "Body"
	body.add_theme_constant_override("separation", 10)
	_panel.add_child(body)

	# Header
	var header: HBoxContainer = HBoxContainer.new()
	header.add_theme_constant_override("separation", 8)
	body.add_child(header)
	var title: Label = _label("SANDBOX", 15, BONE)
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	header.add_child(title)
	header.add_child(_label("[TAB] CLOSE", 10, MUTED))

	_add_heroes_section(body)
	_add_progression_section(body)
	_add_targets_section(body)
	_add_arena_section(body)
	_add_tuning_section(body)
	_add_exit_section(body)


func _add_heroes_section(body: VBoxContainer) -> void:
	body.add_child(_section("\u2500 HEROES \u2500"))
	var primary: HBoxContainer = HBoxContainer.new()
	primary.add_theme_constant_override("separation", 6)
	body.add_child(primary)
	var compact: HBoxContainer = HBoxContainer.new()
	compact.add_theme_constant_override("separation", 6)
	body.add_child(compact)
	var count: int = Roster.hero_count()
	for i: int in count:
		var kit: HeroKitResource = Roster.hero_kit(i)
		var button: Button = Button.new()
		button.text = kit.display_name
		button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		button.custom_minimum_size = Vector2(0.0, 32.0 if i < PRIMARY_HERO_COUNT else 26.0)
		button.disabled = not Roster.is_hero_ready(i)
		if i >= PRIMARY_HERO_COUNT:
			button.add_theme_font_size_override("font_size", 11)
		button.pressed.connect(_on_hero_pressed.bind(i))
		_hero_buttons.append(button)
		(primary if i < PRIMARY_HERO_COUNT else compact).add_child(button)


func _add_progression_section(body: VBoxContainer) -> void:
	body.add_child(_section("\u2500 PROGRESSION \u2500"))
	var marks: HBoxContainer = HBoxContainer.new()
	marks.add_theme_constant_override("separation", 6)
	body.add_child(marks)
	for tier: int in MARK_LABELS.size():
		var button: Button = Button.new()
		button.text = MARK_LABELS[tier]
		button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		button.custom_minimum_size = Vector2(0.0, 30.0)
		button.pressed.connect(_on_mark_pressed.bind(tier))
		_mark_buttons.append(button)
		marks.add_child(button)
	var row: HBoxContainer = HBoxContainer.new()
	row.add_theme_constant_override("separation", 8)
	body.add_child(row)
	_auto_level = CheckBox.new()
	_auto_level.text = "Auto-Level"
	_auto_level.tooltip_text = "Advance one Mark every 10 seconds"
	_auto_level.toggled.connect(_on_auto_level_toggled)
	row.add_child(_auto_level)
	var augment_button: Button = Button.new()
	augment_button.text = "All Augments"
	augment_button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	augment_button.custom_minimum_size = Vector2(0.0, 28.0)
	augment_button.pressed.connect(_on_all_augments_pressed)
	row.add_child(augment_button)


func _add_targets_section(body: VBoxContainer) -> void:
	body.add_child(_section("\u2500 TARGETS \u2500"))
	var grid: GridContainer = GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 6)
	grid.add_theme_constant_override("v_separation", 6)
	body.add_child(grid)
	var small_button: Button = _action_button("1 Enemy", 28.0)
	small_button.pressed.connect(_on_spawn_small_pressed)
	grid.add_child(small_button)
	var pack_button: Button = _action_button("Enemy Pack", 28.0)
	pack_button.pressed.connect(_on_spawn_pack_pressed)
	grid.add_child(pack_button)
	var colossus_button: Button = _action_button("Ashen Colossus", 28.0)
	colossus_button.pressed.connect(_on_spawn_colossus_pressed)
	grid.add_child(colossus_button)
	var clear_button: Button = _action_button("Clear All", 28.0)
	clear_button.add_theme_color_override("font_color", DANGER)
	clear_button.pressed.connect(_on_clear_pressed)
	grid.add_child(clear_button)

	var boss_row: HBoxContainer = HBoxContainer.new()
	boss_row.add_theme_constant_override("separation", 6)
	body.add_child(boss_row)
	_boss_picker = OptionButton.new()
	_boss_picker.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_boss_picker.custom_minimum_size = Vector2(0.0, 28.0)
	_boss_picker.add_theme_font_size_override("font_size", 12)
	_populate_bosses()
	boss_row.add_child(_boss_picker)
	_spawn_boss_button = _action_button("Spawn Boss", 28.0)
	_spawn_boss_button.pressed.connect(_on_spawn_boss_pressed)
	_spawn_boss_button.disabled = _boss_ids.is_empty()
	boss_row.add_child(_spawn_boss_button)

	_counts_label = _label("Enemies: 0 | Bosses: 0", 11, MUTED)
	body.add_child(_counts_label)


func _add_arena_section(body: VBoxContainer) -> void:
	body.add_child(_section("\u2500 ARENA / FEEL \u2500"))
	var row: HBoxContainer = HBoxContainer.new()
	row.add_theme_constant_override("separation", 8)
	body.add_child(row)
	var reset_button: Button = _action_button("Reset Position", 28.0)
	reset_button.pressed.connect(_on_reset_position_pressed)
	row.add_child(reset_button)
	_god_mode = CheckBox.new()
	_god_mode.text = "God Mode"
	_god_mode.tooltip_text = "Keep the hero at full HP"
	_god_mode.toggled.connect(_on_god_mode_toggled)
	row.add_child(_god_mode)

	var diff_head: HBoxContainer = HBoxContainer.new()
	body.add_child(diff_head)
	var diff_title: Label = _label("Difficulty / HP", 12, BONE)
	diff_title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	diff_head.add_child(diff_title)
	_difficulty_label = _label("1.00x", 12, ACCENT)
	diff_head.add_child(_difficulty_label)

	_difficulty_slider = HSlider.new()
	_difficulty_slider.min_value = DIFF_MIN
	_difficulty_slider.max_value = DIFF_MAX
	_difficulty_slider.step = DIFF_STEP
	_difficulty_slider.value = 1.0
	_difficulty_slider.custom_minimum_size = Vector2(0.0, 20.0)
	_difficulty_slider.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_difficulty_slider.value_changed.connect(_on_difficulty_changed)
	body.add_child(_difficulty_slider)


func _add_tuning_section(body: VBoxContainer) -> void:
	body.add_child(_section("\u2500 TUNING LAB \u2500"))
	var grid: GridContainer = GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 6)
	grid.add_theme_constant_override("v_separation", 6)
	body.add_child(grid)
	var dummy_button: Button = _action_button("Training Dummy", 28.0)
	dummy_button.pressed.connect(_on_training_dummy_pressed)
	grid.add_child(dummy_button)
	var cooldown_button: Button = _action_button("Reset Cooldowns", 28.0)
	cooldown_button.pressed.connect(_on_reset_cooldowns_pressed)
	grid.add_child(cooldown_button)
	var sky_button: Button = _action_button("Cycle Sky", 28.0)
	sky_button.pressed.connect(_on_cycle_sky_pressed)
	grid.add_child(sky_button)
	_damage_numbers = CheckBox.new()
	_damage_numbers.text = "Damage Numbers"
	_damage_numbers.tooltip_text = "Show floating damage numbers on the training dummy"
	_damage_numbers.toggled.connect(_on_damage_numbers_toggled)
	grid.add_child(_damage_numbers)
	_dummy_stats_label = _label("Hits: 0 | DPS: 0.0", 11, MUTED)
	body.add_child(_dummy_stats_label)


func _add_exit_section(body: VBoxContainer) -> void:
	body.add_child(_section("\u2500 EXIT \u2500"))
	var exit_button: Button = _action_button("Return to Lobby", 30.0)
	exit_button.add_theme_color_override("font_color", BONE)
	exit_button.pressed.connect(_on_return_to_lobby_pressed)
	body.add_child(exit_button)


func _populate_bosses() -> void:
	_boss_ids.clear()
	_boss_picker.clear()
	for kit: BossKitResource in Roster.boss_kits():
		_boss_ids.append(kit.boss_id)
		_boss_picker.add_item(kit.display_name)
	var default_index: int = _boss_ids.find(&"ASHEN_COLOSSUS")
	if default_index >= 0:
		_boss_picker.select(default_index)


func _section(title: String) -> Label:
	var label: Label = _label(title, 10, TEAL)
	label.modulate.a = 0.88
	return label


func _label(text: String, size: int, color: Color) -> Label:
	var label: Label = Label.new()
	label.text = text
	label.add_theme_font_size_override("font_size", size)
	label.add_theme_color_override("font_color", color)
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return label


func _action_button(text: String, height: float) -> Button:
	var button: Button = Button.new()
	button.text = text
	button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	button.custom_minimum_size = Vector2(0.0, height)
	button.add_theme_font_size_override("font_size", 12)
	return button


func _box(color: Color, border: Color, radius: float = 6.0, border_width: int = 1) -> StyleBoxFlat:
	var box: StyleBoxFlat = StyleBoxFlat.new()
	box.bg_color = color
	box.border_color = border
	box.set_border_width_all(border_width)
	box.set_corner_radius_all(int(radius))
	box.content_margin_left = 8.0
	box.content_margin_right = 8.0
	box.content_margin_top = 5.0
	box.content_margin_bottom = 5.0
	return box


func _make_theme() -> Theme:
	var theme: Theme = Theme.new()
	theme.default_font_size = 13
	var card: StyleBoxFlat = _box(Color(0.03, 0.055, 0.08, 0.86), Color(BONE, 0.16), 10.0, 1)
	card.content_margin_left = 14.0
	card.content_margin_right = 14.0
	card.content_margin_top = 12.0
	card.content_margin_bottom = 12.0
	theme.set_stylebox("panel", "PanelContainer", card)
	theme.set_stylebox("normal", "Button", _box(BUTTON_BG, BUTTON_BORDER))
	theme.set_stylebox("hover", "Button", _box(Color(0.16, 0.22, 0.28, 0.96), Color(ACCENT, 0.55)))
	theme.set_stylebox("pressed", "Button", _box(Color(0.22, 0.18, 0.1, 0.96), ACCENT))
	theme.set_stylebox("disabled", "Button", _box(Color(0.08, 0.1, 0.12, 0.5), Color(0.4, 0.45, 0.5, 0.15)))
	theme.set_stylebox("focus", "Button", StyleBoxEmpty.new())
	theme.set_color("font_color", "Button", BONE)
	theme.set_color("font_hover_color", "Button", Color.WHITE)
	theme.set_color("font_pressed_color", "Button", ACCENT)
	theme.set_color("font_disabled_color", "Button", Color(MUTED, 0.45))
	theme.set_font_size("font_size", "Button", 13)
	for state: String in ["normal", "hover", "pressed", "disabled", "focus"]:
		theme.set_stylebox(state, "CheckBox", StyleBoxEmpty.new())
	theme.set_color("font_color", "CheckBox", BONE)
	theme.set_color("font_hover_color", "CheckBox", Color.WHITE)
	theme.set_color("font_pressed_color", "CheckBox", BONE)
	theme.set_color("font_hover_pressed_color", "CheckBox", Color.WHITE)
	theme.set_color("font_focus_color", "CheckBox", BONE)
	theme.set_font_size("font_size", "CheckBox", 12)
	theme.set_stylebox("normal", "OptionButton", _box(BUTTON_BG, BUTTON_BORDER))
	theme.set_stylebox("hover", "OptionButton", _box(Color(0.16, 0.22, 0.28, 0.96), Color(ACCENT, 0.55)))
	theme.set_stylebox("pressed", "OptionButton", _box(Color(0.22, 0.18, 0.1, 0.96), ACCENT))
	theme.set_stylebox("focus", "OptionButton", StyleBoxEmpty.new())
	theme.set_color("font_color", "OptionButton", BONE)
	theme.set_color("font_hover_color", "OptionButton", Color.WHITE)
	theme.set_color("font_pressed_color", "OptionButton", ACCENT)
	theme.set_color("font_color", "Label", BONE)
	theme.set_color("font_color", "PopupMenu", BONE)
	theme.set_stylebox("panel", "PopupMenu", _box(Color(0.04, 0.065, 0.09, 0.97), Color(BONE, 0.2), 6.0, 1))
	return theme


# --- State ---------------------------------------------------------------------------------------

func _local_hero() -> PetrelHero:
	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	if net == null:
		return null
	return net.get_local_hero() as PetrelHero


func _set_open(open: bool) -> void:
	if _open == open:
		return
	_open = open
	if _panel != null:
		_panel.visible = _open
	if _hint != null:
		_hint.visible = not _open
	if not _open:
		var viewport: Viewport = get_viewport()
		if viewport != null:
			viewport.gui_release_focus()
	_apply_gate()
	if _open:
		_refresh()


func _apply_gate() -> void:
	var hero: PetrelHero = _local_hero()
	if hero != null:
		hero.set_input_enabled(not _open)
	if DisplayServer.get_name() != "headless":
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE if _open else Input.MOUSE_MODE_CAPTURED


func _refresh() -> void:
	if _panel == null or _sandbox == null:
		return
	var active_hero: int = int(_sandbox.call("get_hero_index"))
	for i: int in _hero_buttons.size():
		_paint_toggle(_hero_buttons[i], i == active_hero, ACCENT, i < PRIMARY_HERO_COUNT)
	var mark: int = int(_sandbox.call("get_mark_level"))
	for tier: int in _mark_buttons.size():
		_paint_toggle(_mark_buttons[tier], tier == mark, TEAL)
	if _auto_level != null:
		_auto_level.set_pressed_no_signal(bool(_sandbox.call("is_auto_level")))
	if _god_mode != null:
		_god_mode.set_pressed_no_signal(bool(_sandbox.call("is_god_mode")))
	if _difficulty_slider != null:
		_syncing = true
		_difficulty_slider.set_value_no_signal(float(_sandbox.call("get_difficulty_mult")))
		_syncing = false
	if _difficulty_label != null:
		_difficulty_label.text = "%.2fx" % float(_sandbox.call("get_difficulty_mult"))
	if _damage_numbers != null:
		if _sandbox.has_method("is_damage_numbers"):
			_damage_numbers.set_pressed_no_signal(bool(_sandbox.call("is_damage_numbers")))
		else:
			_damage_numbers.disabled = true
	_refresh_counts()
	if _open:
		_apply_gate()


func _refresh_counts() -> void:
	if _counts_label == null or _sandbox == null:
		return
	var counts: Dictionary = _sandbox.call("get_live_counts") as Dictionary
	_counts_label.text = "Enemies: %d | Bosses: %d" % [int(counts.get("enemies", 0)), int(counts.get("bosses", 0))]
	if _dummy_stats_label != null and _sandbox.has_method("get_dummy_stats"):
		var stats: Dictionary = _sandbox.call("get_dummy_stats") as Dictionary
		_dummy_stats_label.text = "Hits: %d | DPS: %.1f" % [int(stats.get("hits", 0)), float(stats.get("dps", 0.0))]


func _paint_toggle(button: Button, active: bool, accent: Color, emphasis: bool = false) -> void:
	if button == null:
		return
	var normal: StyleBoxFlat = _box(BUTTON_BG, BUTTON_BORDER)
	if active:
		normal.bg_color = Color(accent, 0.24)
		normal.border_color = accent
	elif emphasis:
		normal.border_color = Color(accent, 0.42)
	button.add_theme_stylebox_override("normal", normal)
	button.add_theme_stylebox_override("hover", _box(Color(accent, 0.34), accent) if active else _box(Color(0.16, 0.22, 0.28, 0.96), Color(accent, 0.55)))
	button.add_theme_stylebox_override("pressed", _box(Color(accent, 0.4), accent))
	button.add_theme_color_override("font_color", accent if active else BONE)
	button.add_theme_color_override("font_hover_color", Color.WHITE if not active else accent.lightened(0.25))
	button.add_theme_color_override("font_pressed_color", accent)


# --- Handlers ------------------------------------------------------------------------------------

func _on_hero_pressed(index: int) -> void:
	if _sandbox == null:
		return
	_sandbox.call("switch_hero", index)
	_refresh()


func _on_mark_pressed(tier: int) -> void:
	if _sandbox == null:
		return
	_sandbox.call("set_mark_level", tier)


func _on_auto_level_toggled(pressed: bool) -> void:
	if _syncing or _sandbox == null:
		return
	_sandbox.call("set_auto_level", pressed)


func _on_all_augments_pressed() -> void:
	if _sandbox == null:
		return
	_sandbox.call("grant_all_augments")


func _on_spawn_small_pressed() -> void:
	if _sandbox == null:
		return
	_sandbox.call("spawn_small_enemy")


func _on_spawn_pack_pressed() -> void:
	if _sandbox == null:
		return
	_sandbox.call("spawn_enemy_pack", 4)


func _on_spawn_colossus_pressed() -> void:
	if _sandbox == null:
		return
	_sandbox.call("spawn_boss", &"ASHEN_COLOSSUS")


func _on_spawn_boss_pressed() -> void:
	if _sandbox == null or _boss_ids.is_empty():
		return
	var index: int = clampi(_boss_picker.selected, 0, _boss_ids.size() - 1)
	_sandbox.call("spawn_boss", _boss_ids[index])


func _on_clear_pressed() -> void:
	if _sandbox == null:
		return
	_sandbox.call("clear_all_enemies")


func _on_reset_position_pressed() -> void:
	if _sandbox == null:
		return
	_sandbox.call("reset_position")


func _on_god_mode_toggled(pressed: bool) -> void:
	if _syncing or _sandbox == null:
		return
	_sandbox.call("set_god_mode", pressed)


func _on_difficulty_changed(value: float) -> void:
	if _difficulty_label != null:
		_difficulty_label.text = "%.2fx" % value
	if _syncing or _sandbox == null:
		return
	_sandbox.call("set_difficulty_mult", value)


func _on_training_dummy_pressed() -> void:
	if _sandbox == null or not _sandbox.has_method("spawn_training_dummy"):
		return
	_sandbox.call("spawn_training_dummy")
	_refresh_counts()


func _on_damage_numbers_toggled(pressed: bool) -> void:
	if _syncing or _sandbox == null or not _sandbox.has_method("set_damage_numbers"):
		return
	_sandbox.call("set_damage_numbers", pressed)


func _on_reset_cooldowns_pressed() -> void:
	if _sandbox == null or not _sandbox.has_method("reset_cooldowns"):
		return
	_sandbox.call("reset_cooldowns")


func _on_cycle_sky_pressed() -> void:
	if _sandbox == null or not _sandbox.has_method("cycle_sky"):
		return
	_sandbox.call("cycle_sky")


func _on_return_to_lobby_pressed() -> void:
	if DisplayServer.get_name() != "headless":
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	get_tree().reload_current_scene()

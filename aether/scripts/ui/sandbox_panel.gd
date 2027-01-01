class_name SandboxPanel
extends CanvasLayer

## Tweak World drawer — visual icon cards for all 6 heroes, all 7 enemy types + packs + training dummy,
## all 8 bosses, and arena/tunables controls. Starts collapsed to a compact left-edge toggle button.
## Opened via Tab or clicking the edge button; zero F-key shortcuts and zero dropdowns.

const DIFF_MIN: float = 0.25
const DIFF_MAX: float = 3.0
const DIFF_STEP: float = 0.25
const MARK_LABELS: Array[String] = ["Mark I", "Mark II", "Omega"]
const TAB_NAMES: Array[String] = ["SPAWN", "BOSSES", "ARENA & TUNING"]

var _sandbox: Node
var _open: bool = false
var _tab: int = 0
var _syncing: bool = false
var _poll: float = 0.0

var _root: Control
var _edge_button: Button
var _drawer: PanelContainer
var _tab_buttons: Array[Button] = []
var _tab_pages: Array[Control] = []
var _hero_cards: Array[Button] = []
var _enemy_cards: Array[Button] = []
var _boss_cards: Array[Button] = []
var _mark_buttons: Array[Button] = []
var _auto_level: CheckBox
var _counts_label: Label
var _god_mode: CheckBox
var _difficulty_slider: HSlider
var _difficulty_label: Label
var _dummy_stats_label: Label
var _damage_numbers: CheckBox
var _reload_status: Label


func _accent() -> Color:
	return GritConfig.color("ui_theme.accent_amber", Color(0.78, 0.53, 0.21))


func _steel() -> Color:
	return GritConfig.color("ui_theme.accent_steel", Color(0.42, 0.49, 0.56))


func _bone() -> Color:
	return GritConfig.color("ui_theme.text_primary", Color(0.89, 0.87, 0.82))


func _muted() -> Color:
	return GritConfig.color("ui_theme.text_muted", Color(0.55, 0.59, 0.63))


func _danger() -> Color:
	return GritConfig.color("ui_theme.accent_danger", Color(0.72, 0.22, 0.17))


func _panel_bg() -> Color:
	return GritConfig.color("ui_theme.panel_bg", Color(0.09, 0.11, 0.135, 0.92))


func _ready() -> void:
	layer = 50
	_build_ui()
	_refresh()


func _exit_tree() -> void:
	if _sandbox != null and is_instance_valid(_sandbox) and _sandbox.is_connected("sandbox_state_changed", _refresh):
		_sandbox.disconnect("sandbox_state_changed", _refresh)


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


func is_open() -> bool:
	return _open


func set_open(open: bool) -> void:
	_set_open(open)


func get_card_counts() -> Dictionary:
	return {
		"heroes": _hero_cards.size(),
		"enemies": _enemy_cards.size(),
		"bosses": _boss_cards.size(),
	}


func _process(delta: float) -> void:
	if not _open or _sandbox == null:
		return
	_poll += delta
	if _poll < 0.2:
		return
	_poll = 0.0
	_apply_gate()
	_refresh_counts()


## Tab toggles the drawer; no F-key bindings anywhere in Tweak World.
func _input(event: InputEvent) -> void:
	var key: InputEventKey = event as InputEventKey
	if key == null or not key.pressed or key.echo:
		return
	var code: int = key.physical_keycode if key.physical_keycode != 0 else key.keycode
	if code == KEY_TAB:
		_set_open(not _open)
		get_viewport().set_input_as_handled()


# --- Construction --------------------------------------------------------------------------------

func _build_ui() -> void:
	_root = Control.new()
	_root.name = "TweakWorldRoot"
	_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_root)

	# Compact edge toggle button (collapsed default — no "[TAB] Sandbox Controls" clutter).
	_edge_button = Button.new()
	_edge_button.name = "EdgeToggleButton"
	_edge_button.text = "TWEAK"
	_edge_button.position = Vector2(0.0, 88.0)
	_edge_button.custom_minimum_size = Vector2(72.0, 32.0)
	_edge_button.focus_mode = Control.FOCUS_NONE
	_edge_button.tooltip_text = "Open Tweak World drawer (Tab)"
	_edge_button.add_theme_font_size_override("font_size", 11)
	_edge_button.add_theme_color_override("font_color", _bone())
	_edge_button.add_theme_color_override("font_hover_color", Color.WHITE)
	var edge_norm: StyleBoxFlat = _box(Color(0.09, 0.11, 0.135, 0.85), Color(_accent(), 0.65), 4.0, 1)
	edge_norm.corner_radius_top_left = 0
	edge_norm.corner_radius_bottom_left = 0
	var edge_hov: StyleBoxFlat = edge_norm.duplicate() as StyleBoxFlat
	edge_hov.bg_color = Color(0.15, 0.19, 0.23, 0.96)
	edge_hov.border_color = _accent()
	_edge_button.add_theme_stylebox_override("normal", edge_norm)
	_edge_button.add_theme_stylebox_override("hover", edge_hov)
	_edge_button.add_theme_stylebox_override("pressed", edge_hov)
	_edge_button.pressed.connect(func() -> void: _set_open(true))
	_root.add_child(_edge_button)

	_drawer = PanelContainer.new()
	_drawer.name = "TweakWorldDrawer"
	_drawer.anchor_left = 0.0
	_drawer.anchor_top = 0.0
	_drawer.anchor_right = 0.0
	_drawer.anchor_bottom = 1.0
	_drawer.offset_left = 12.0
	_drawer.offset_top = 12.0
	_drawer.offset_right = 432.0
	_drawer.offset_bottom = -12.0
	_drawer.theme = _make_theme()
	_drawer.mouse_filter = Control.MOUSE_FILTER_STOP
	_drawer.visible = false
	_root.add_child(_drawer)

	var outer: VBoxContainer = VBoxContainer.new()
	outer.name = "Body"
	outer.add_theme_constant_override("separation", 8)
	_drawer.add_child(outer)

	# Header
	var header: HBoxContainer = HBoxContainer.new()
	header.add_theme_constant_override("separation", 8)
	outer.add_child(header)
	var title: Label = _label("TWEAK WORLD", 15, _bone())
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	header.add_child(title)
	_counts_label = _label("0 foes · 0 bosses", 11, _muted())
	header.add_child(_counts_label)
	var close_btn: Button = _action_button("CLOSE", 26.0)
	close_btn.size_flags_horizontal = Control.SIZE_SHRINK_END
	close_btn.custom_minimum_size = Vector2(62.0, 26.0)
	close_btn.pressed.connect(func() -> void: _set_open(false))
	header.add_child(close_btn)

	# Pinned quick strip
	var quick: HBoxContainer = HBoxContainer.new()
	quick.add_theme_constant_override("separation", 6)
	outer.add_child(quick)
	var clear_btn: Button = _action_button("Clear All", 28.0)
	clear_btn.add_theme_color_override("font_color", _danger())
	clear_btn.pressed.connect(_on_clear_pressed)
	quick.add_child(clear_btn)
	var reset_btn: Button = _action_button("Reset Pos", 28.0)
	reset_btn.pressed.connect(_on_reset_position_pressed)
	quick.add_child(reset_btn)
	var cd_btn: Button = _action_button("Cooldowns", 28.0)
	cd_btn.pressed.connect(_on_reset_cooldowns_pressed)
	quick.add_child(cd_btn)
	var home_btn: Button = _action_button("Home", 28.0)
	home_btn.pressed.connect(_on_return_home_pressed)
	quick.add_child(home_btn)

	# Tabs
	var tab_bar: HBoxContainer = HBoxContainer.new()
	tab_bar.add_theme_constant_override("separation", 6)
	outer.add_child(tab_bar)
	for i: int in TAB_NAMES.size():
		var tb: Button = _action_button(TAB_NAMES[i], 28.0)
		tb.pressed.connect(_select_tab.bind(i))
		_tab_buttons.append(tb)
		tab_bar.add_child(tb)

	# Scrollable tab body
	var scroll: ScrollContainer = ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	outer.add_child(scroll)

	var pages_host: VBoxContainer = VBoxContainer.new()
	pages_host.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	pages_host.add_theme_constant_override("separation", 8)
	scroll.add_child(pages_host)

	var spawn_page: VBoxContainer = VBoxContainer.new()
	spawn_page.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	spawn_page.add_theme_constant_override("separation", 8)
	_build_spawn_page(spawn_page)
	pages_host.add_child(spawn_page)

	var boss_page: VBoxContainer = VBoxContainer.new()
	boss_page.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	boss_page.add_theme_constant_override("separation", 8)
	_build_boss_page(boss_page)
	pages_host.add_child(boss_page)

	var arena_page: VBoxContainer = VBoxContainer.new()
	arena_page.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	arena_page.add_theme_constant_override("separation", 8)
	_build_arena_page(arena_page)
	pages_host.add_child(arena_page)

	_tab_pages = [spawn_page, boss_page, arena_page]
	_select_tab(0)


func _build_spawn_page(page: VBoxContainer) -> void:
	page.add_child(_section("HEROES (CLICK TO SWITCH)"))
	var hero_grid: GridContainer = GridContainer.new()
	hero_grid.columns = 3
	hero_grid.add_theme_constant_override("h_separation", 6)
	hero_grid.add_theme_constant_override("v_separation", 6)
	page.add_child(hero_grid)
	var card_defs: Array[Dictionary] = IconKit.load_hero_cards()
	var count: int = Roster.hero_count()
	for i: int in count:
		var kit: HeroKitResource = Roster.hero_kit(i)
		var card_info: Dictionary = card_defs[i] if i < card_defs.size() else {}
		var icon_id: String = "ui_play"
		var ab_arr: Variant = card_info.get("abilities", [])
		if ab_arr is Array and not (ab_arr as Array).is_empty():
			icon_id = str(((ab_arr as Array)[0] as Dictionary).get("icon", "ui_play"))
		var accent: Color = Color.html(str(card_info.get("accent_hex", "#c88636")))
		var role: String = str(card_info.get("role", "Hero"))
		var card: Button = _visual_card(kit.display_name, role, icon_id, accent, 72.0)
		card.disabled = not Roster.is_hero_ready(i)
		card.pressed.connect(_on_hero_pressed.bind(i))
		_hero_cards.append(card)
		hero_grid.add_child(card)

	page.add_child(_section("SPAWN ENEMIES & TARGETS (AT AIM)"))
	var enemy_grid: GridContainer = GridContainer.new()
	enemy_grid.columns = 3
	enemy_grid.add_theme_constant_override("h_separation", 6)
	enemy_grid.add_theme_constant_override("v_separation", 6)
	page.add_child(enemy_grid)
	for entry: Dictionary in SandboxMode.ENEMY_CATALOG:
		var gimmick: int = int(entry["gimmick"])
		var col: Color = Color.html(str(entry["color"]))
		var ecard: Button = _visual_card(str(entry["name"]), str(entry["tag"]), str(entry["icon"]), col, 68.0)
		ecard.pressed.connect(_on_spawn_enemy_type.bind(gimmick))
		_enemy_cards.append(ecard)
		enemy_grid.add_child(ecard)
	var pack_card: Button = _visual_card("Raider Pack", "x4 Mixed", "ui_party", _accent(), 68.0)
	pack_card.pressed.connect(_on_spawn_pack_pressed)
	_enemy_cards.append(pack_card)
	enemy_grid.add_child(pack_card)
	var dummy_card: Button = _visual_card("Dummy", "DPS Target", "ui_stability", _steel(), 68.0)
	dummy_card.pressed.connect(_on_training_dummy_pressed)
	_enemy_cards.append(dummy_card)
	enemy_grid.add_child(dummy_card)

	_dummy_stats_label = _label("Dummy · Hits: 0 | DPS: 0.0", 11, _muted())
	page.add_child(_dummy_stats_label)


func _build_boss_page(page: VBoxContainer) -> void:
	page.add_child(_section("ALL 8 BOSSES (CLICK TO SPAWN)"))
	var grid: GridContainer = GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 6)
	grid.add_theme_constant_override("v_separation", 6)
	page.add_child(grid)
	for kit: BossKitResource in Roster.boss_kits():
		var is_finale: bool = kit.boss_id == &"ASHEN_COLOSSUS"
		var accent: Color = _danger() if is_finale else kit.glow_color.lightened(0.2)
		var tag: String = "FINALE TITAN" if is_finale else "TITAN BOSS"
		var icon_id: String = "map_boss_active" if is_finale else "ui_skull"
		var card: Button = _visual_card(kit.display_name, tag, icon_id, accent, 66.0)
		card.pressed.connect(_on_spawn_boss_id.bind(kit.boss_id))
		_boss_cards.append(card)
		grid.add_child(card)


func _build_arena_page(page: VBoxContainer) -> void:
	page.add_child(_section("PROGRESSION & MARK"))
	var marks: HBoxContainer = HBoxContainer.new()
	marks.add_theme_constant_override("separation", 6)
	page.add_child(marks)
	for tier: int in MARK_LABELS.size():
		var b: Button = _action_button(MARK_LABELS[tier], 30.0)
		b.pressed.connect(_on_mark_pressed.bind(tier))
		_mark_buttons.append(b)
		marks.add_child(b)
	var prog_row: HBoxContainer = HBoxContainer.new()
	prog_row.add_theme_constant_override("separation", 8)
	page.add_child(prog_row)
	_auto_level = CheckBox.new()
	_auto_level.text = "Auto-Level (10s)"
	_auto_level.toggled.connect(_on_auto_level_toggled)
	prog_row.add_child(_auto_level)
	var aug_btn: Button = _action_button("All Augments", 28.0)
	aug_btn.pressed.connect(_on_all_augments_pressed)
	prog_row.add_child(aug_btn)

	page.add_child(_section("COMBAT & ARENA"))
	var toggles: HBoxContainer = HBoxContainer.new()
	toggles.add_theme_constant_override("separation", 10)
	page.add_child(toggles)
	_god_mode = CheckBox.new()
	_god_mode.text = "God Mode"
	_god_mode.toggled.connect(_on_god_mode_toggled)
	toggles.add_child(_god_mode)
	_damage_numbers = CheckBox.new()
	_damage_numbers.text = "Damage Numbers"
	_damage_numbers.toggled.connect(_on_damage_numbers_toggled)
	toggles.add_child(_damage_numbers)
	var readout: CheckBox = CheckBox.new()
	readout.text = "Skein Readout"
	readout.tooltip_text = "Her motor state, speed, anchor, target and the promised against the flown arc"
	readout.toggled.connect(_on_readout_toggled)
	toggles.add_child(readout)

	var diff_head: HBoxContainer = HBoxContainer.new()
	page.add_child(diff_head)
	var diff_title: Label = _label("Difficulty / Enemy HP", 12, _bone())
	diff_title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	diff_head.add_child(diff_title)
	_difficulty_label = _label("1.00x", 12, _accent())
	diff_head.add_child(_difficulty_label)
	_difficulty_slider = HSlider.new()
	_difficulty_slider.min_value = DIFF_MIN
	_difficulty_slider.max_value = DIFF_MAX
	_difficulty_slider.step = DIFF_STEP
	_difficulty_slider.value = 1.0
	_difficulty_slider.custom_minimum_size = Vector2(0.0, 22.0)
	_difficulty_slider.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_difficulty_slider.value_changed.connect(_on_difficulty_changed)
	page.add_child(_difficulty_slider)

	var sky_btn: Button = _action_button("Cycle Sky / Time", 30.0)
	sky_btn.pressed.connect(_on_cycle_sky_pressed)
	page.add_child(sky_btn)

	page.add_child(_section("TUNABLES HOT-RELOAD (GRIT.JSON)"))
	var tune_row: HBoxContainer = HBoxContainer.new()
	tune_row.add_theme_constant_override("separation", 6)
	page.add_child(tune_row)
	var reload_btn: Button = _action_button("Reload grit.json", 28.0)
	reload_btn.pressed.connect(_on_reload_tunables_pressed)
	tune_row.add_child(reload_btn)
	var clear_ov_btn: Button = _action_button("Reset Overrides", 28.0)
	clear_ov_btn.pressed.connect(func() -> void:
		GritConfig.clear_overrides()
		_refresh())
	tune_row.add_child(clear_ov_btn)
	_reload_status = _label("Auto-reloads on edit · reloads: 0", 11, _muted())
	page.add_child(_reload_status)

	page.add_child(_section("NAVIGATION"))
	var exit_btn: Button = _action_button("Return to Home", 32.0)
	exit_btn.pressed.connect(_on_return_home_pressed)
	page.add_child(exit_btn)


func _visual_card(title_text: String, sub_text: String, icon_id: String, accent: Color, min_h: float) -> Button:
	var btn: Button = Button.new()
	btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	btn.custom_minimum_size = Vector2(0.0, min_h)
	btn.focus_mode = Control.FOCUS_NONE
	btn.clip_contents = true

	var col: VBoxContainer = VBoxContainer.new()
	col.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	col.offset_left = 6.0
	col.offset_top = 4.0
	col.offset_right = -6.0
	col.offset_bottom = -4.0
	col.add_theme_constant_override("separation", 2)
	col.mouse_filter = Control.MOUSE_FILTER_IGNORE
	btn.add_child(col)

	var strip: ColorRect = ColorRect.new()
	strip.color = accent
	strip.custom_minimum_size = Vector2(0.0, 2.0)
	strip.mouse_filter = Control.MOUSE_FILTER_IGNORE
	col.add_child(strip)

	var row: HBoxContainer = HBoxContainer.new()
	row.add_theme_constant_override("separation", 6)
	row.size_flags_vertical = Control.SIZE_EXPAND_FILL
	row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	col.add_child(row)

	var icon_rect: TextureRect = TextureRect.new()
	icon_rect.texture = IconKit.get_icon(icon_id, accent, 28)
	icon_rect.custom_minimum_size = Vector2(26.0, 26.0)
	icon_rect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	icon_rect.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	icon_rect.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	icon_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	row.add_child(icon_rect)

	var text_col: VBoxContainer = VBoxContainer.new()
	text_col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	text_col.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	text_col.add_theme_constant_override("separation", 0)
	text_col.mouse_filter = Control.MOUSE_FILTER_IGNORE
	row.add_child(text_col)

	var name_lbl: Label = _label(title_text, 11, _bone())
	name_lbl.clip_text = true
	text_col.add_child(name_lbl)
	var sub_lbl: Label = _label(sub_text, 9, _muted())
	sub_lbl.clip_text = true
	text_col.add_child(sub_lbl)
	return btn


func _select_tab(index: int) -> void:
	_tab = clampi(index, 0, maxi(0, _tab_pages.size() - 1))
	for i: int in _tab_pages.size():
		_tab_pages[i].visible = (i == _tab)
	for i: int in _tab_buttons.size():
		_paint_toggle(_tab_buttons[i], i == _tab, _accent())


func _section(title: String) -> Label:
	var label: Label = _label(title, 10, _accent())
	label.modulate.a = 0.9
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
	button.focus_mode = Control.FOCUS_NONE
	button.add_theme_font_size_override("font_size", 11)
	return button


func _box(color: Color, border: Color, radius: float = 5.0, border_width: int = 1) -> StyleBoxFlat:
	var box: StyleBoxFlat = StyleBoxFlat.new()
	box.bg_color = color
	box.border_color = border
	box.set_border_width_all(border_width)
	box.set_corner_radius_all(int(radius))
	box.content_margin_left = 7.0
	box.content_margin_right = 7.0
	box.content_margin_top = 4.0
	box.content_margin_bottom = 4.0
	return box


func _make_theme() -> Theme:
	var theme: Theme = Theme.new()
	theme.default_font_size = 12
	var card: StyleBoxFlat = _box(_panel_bg(), Color(_steel(), 0.42), 8.0, 1)
	card.content_margin_left = 12.0
	card.content_margin_right = 12.0
	card.content_margin_top = 10.0
	card.content_margin_bottom = 10.0
	theme.set_stylebox("panel", "PanelContainer", card)
	var btn_bg: Color = Color(0.11, 0.14, 0.175, 0.94)
	var btn_border: Color = Color(_steel(), 0.34)
	theme.set_stylebox("normal", "Button", _box(btn_bg, btn_border))
	theme.set_stylebox("hover", "Button", _box(Color(0.16, 0.2, 0.25, 0.98), Color(_accent(), 0.72)))
	theme.set_stylebox("pressed", "Button", _box(Color(0.22, 0.17, 0.1, 0.98), _accent()))
	theme.set_stylebox("disabled", "Button", _box(Color(0.08, 0.1, 0.12, 0.5), Color(0.4, 0.45, 0.5, 0.15)))
	theme.set_stylebox("focus", "Button", StyleBoxEmpty.new())
	theme.set_color("font_color", "Button", _bone())
	theme.set_color("font_hover_color", "Button", Color.WHITE)
	theme.set_color("font_pressed_color", "Button", _accent())
	theme.set_color("font_disabled_color", "Button", Color(_muted(), 0.45))
	for state: String in ["normal", "hover", "pressed", "disabled", "focus"]:
		theme.set_stylebox(state, "CheckBox", StyleBoxEmpty.new())
	theme.set_color("font_color", "CheckBox", _bone())
	theme.set_color("font_hover_color", "CheckBox", Color.WHITE)
	theme.set_color("font_pressed_color", "CheckBox", _bone())
	theme.set_color("font_hover_pressed_color", "CheckBox", Color.WHITE)
	theme.set_color("font_focus_color", "CheckBox", _bone())
	theme.set_font_size("font_size", "CheckBox", 12)
	theme.set_color("font_color", "Label", _bone())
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
	if _drawer != null:
		_drawer.visible = _open
	if _edge_button != null:
		_edge_button.visible = not _open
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
	if _drawer == null or _sandbox == null:
		return
	var active_hero: int = int(_sandbox.call("get_hero_index"))
	for i: int in _hero_cards.size():
		_paint_toggle(_hero_cards[i], i == active_hero, _accent())
	var mark: int = int(_sandbox.call("get_mark_level"))
	for tier: int in _mark_buttons.size():
		_paint_toggle(_mark_buttons[tier], tier == mark, _steel())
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
		_damage_numbers.set_pressed_no_signal(bool(_sandbox.call("is_damage_numbers")))
	if _reload_status != null:
		_reload_status.text = "grit.json live · reloads: %d" % GritConfig.get_reload_count()
	_refresh_counts()
	if _open:
		_apply_gate()


func _refresh_counts() -> void:
	if _counts_label == null or _sandbox == null:
		return
	var counts: Dictionary = _sandbox.call("get_live_counts") as Dictionary
	_counts_label.text = "%d foes · %d bosses" % [int(counts.get("enemies", 0)), int(counts.get("bosses", 0))]
	if _dummy_stats_label != null and _sandbox.has_method("get_dummy_stats"):
		var stats: Dictionary = _sandbox.call("get_dummy_stats") as Dictionary
		_dummy_stats_label.text = "Dummy · Hits: %d | DPS: %.1f" % [int(stats.get("hits", 0)), float(stats.get("dps", 0.0))]


func _paint_toggle(button: Button, active: bool, accent: Color) -> void:
	if button == null:
		return
	var normal: StyleBoxFlat = _box(Color(0.11, 0.14, 0.175, 0.94), Color(_steel(), 0.34))
	if active:
		normal.bg_color = Color(accent, 0.22)
		normal.border_color = accent
	button.add_theme_stylebox_override("normal", normal)
	button.add_theme_stylebox_override("hover", _box(Color(accent, 0.32), accent) if active else _box(Color(0.16, 0.2, 0.25, 0.98), Color(accent, 0.65)))
	button.add_theme_stylebox_override("pressed", _box(Color(accent, 0.4), accent))
	button.add_theme_color_override("font_color", accent if active else _bone())


# --- Handlers ------------------------------------------------------------------------------------

func _on_hero_pressed(index: int) -> void:
	if _sandbox != null:
		_sandbox.call("switch_hero", index)
		_refresh()


func _on_spawn_enemy_type(gimmick: int) -> void:
	if _sandbox != null:
		_sandbox.call("spawn_enemy_type", gimmick, 1)


func _on_spawn_pack_pressed() -> void:
	if _sandbox != null:
		_sandbox.call("spawn_enemy_pack", 0)


func _on_spawn_boss_id(boss_id: StringName) -> void:
	if _sandbox != null:
		_sandbox.call("spawn_boss", boss_id)


func _on_mark_pressed(tier: int) -> void:
	if _sandbox != null:
		_sandbox.call("set_mark_level", tier)


func _on_auto_level_toggled(pressed: bool) -> void:
	if not _syncing and _sandbox != null:
		_sandbox.call("set_auto_level", pressed)


func _on_all_augments_pressed() -> void:
	if _sandbox != null:
		_sandbox.call("grant_all_augments")


func _on_clear_pressed() -> void:
	if _sandbox != null:
		_sandbox.call("clear_all_enemies")


func _on_reset_position_pressed() -> void:
	if _sandbox != null:
		_sandbox.call("reset_position")


func _on_god_mode_toggled(pressed: bool) -> void:
	if not _syncing and _sandbox != null:
		_sandbox.call("set_god_mode", pressed)


func _on_difficulty_changed(value: float) -> void:
	if _difficulty_label != null:
		_difficulty_label.text = "%.2fx" % value
	if not _syncing and _sandbox != null:
		_sandbox.call("set_difficulty_mult", value)


func _on_training_dummy_pressed() -> void:
	if _sandbox != null:
		_sandbox.call("spawn_training_dummy")
		_refresh_counts()


func _on_readout_toggled(pressed: bool) -> void:
	if _sandbox != null:
		_sandbox.call("set_skein_readout", pressed)


func _on_damage_numbers_toggled(pressed: bool) -> void:
	if not _syncing and _sandbox != null:
		_sandbox.call("set_damage_numbers", pressed)


func _on_reset_cooldowns_pressed() -> void:
	if _sandbox != null:
		_sandbox.call("reset_cooldowns")


func _on_cycle_sky_pressed() -> void:
	if _sandbox != null:
		_sandbox.call("cycle_sky")


func _on_reload_tunables_pressed() -> void:
	if _sandbox != null:
		_sandbox.call("reload_tunables")
		_refresh()


func _on_return_home_pressed() -> void:
	if _sandbox != null and _sandbox.has_method("return_to_home"):
		_sandbox.call("return_to_home")
	else:
		Main.return_to_home(get_tree())

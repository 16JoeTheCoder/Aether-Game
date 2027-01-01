class_name TestWorldPanel
extends Control

## Test World overlays: a quick hero pick when the world opens, and the Esc cards menu.
## The cards menu pauses the world (the host handles the pause) and lets you switch hero, spawn every
## enemy / pack / dummy, spawn any boss, trigger the 1-9 waves and bosses, or tidy the arena.

const MARK_LABELS: Array[String] = ["Mark I", "Mark II", "Omega"]

var _host: Node
var _start_shade: ColorRect
var _cards_shade: ColorRect
var _start_buttons: Array[Button] = []
var _hero_buttons: Array[Button] = []
var _enemy_buttons: Array[Button] = []
var _boss_buttons: Array[Button] = []
var _hotkey_buttons: Array[Button] = []
var _mark_buttons: Array[Button] = []
var _counts_label: Label
var _dummy_label: Label
var _god_check: CheckBox
var _start_open: bool = false
var _cards_open: bool = false
var _syncing: bool = false
var _poll: float = 0.0


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_build_start_menu()
	_build_cards_menu()


func _process(delta: float) -> void:
	if not _start_open and not _cards_open:
		return
	_poll += delta
	if _poll < 0.2:
		return
	_poll = 0.0
	_refresh()


func refresh() -> void:
	_refresh()


func bind(host: Node) -> void:
	_host = host
	if _host != null and _host.has_method("get_hotkey_labels"):
		var labels: Array = _host.call("get_hotkey_labels") as Array
		for i: int in mini(labels.size(), _hotkey_buttons.size()):
			_hotkey_buttons[i].text = str(labels[i])
	_refresh()


func is_start_open() -> bool:
	return _start_open


func is_cards_open() -> bool:
	return _cards_open


func open_start_menu(active_hero: int) -> void:
	_start_open = true
	_cards_open = false
	_start_shade.visible = true
	_cards_shade.visible = false
	_poll = 0.0
	_refresh()
	_highlight_start(active_hero)


func close_start_menu() -> void:
	_start_open = false
	_start_shade.visible = false


func open_cards() -> void:
	_start_open = false
	_start_shade.visible = false
	_cards_open = true
	_cards_shade.visible = true
	_poll = 0.0
	_refresh()


func close_cards() -> void:
	_cards_open = false
	_cards_shade.visible = false


func get_card_counts() -> Dictionary:
	return {
		"start_heroes": _start_buttons.size(),
		"heroes": _hero_buttons.size(),
		"enemies": _enemy_buttons.size(),
		"bosses": _boss_buttons.size(),
		"hotkeys": _hotkey_buttons.size(),
	}


# --- Construction --------------------------------------------------------------------------------

func _build_start_menu() -> void:
	_start_shade = ColorRect.new()
	_start_shade.name = "StartMenuShade"
	_start_shade.color = Color(0.055, 0.06, 0.07, 0.9)
	_start_shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_start_shade.mouse_filter = Control.MOUSE_FILTER_STOP
	_start_shade.visible = false
	add_child(_start_shade)

	var center: CenterContainer = CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_start_shade.add_child(center)
	var panel: PanelContainer = PanelContainer.new()
	panel.name = "StartMenuPanel"
	panel.custom_minimum_size = Vector2(820.0, 0.0)
	panel.theme = _make_theme()
	center.add_child(panel)
	var col: VBoxContainer = VBoxContainer.new()
	col.add_theme_constant_override("separation", 12)
	panel.add_child(col)

	var title: Label = _label("TEST WORLD", 34, _bone())
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	col.add_child(title)
	var sub: Label = _label("Grey movement ground. Pick your hero to start — change any time with Esc.", 13, _muted())
	sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	col.add_child(sub)

	var grid: GridContainer = GridContainer.new()
	grid.name = "StartHeroGrid"
	grid.columns = 3
	grid.add_theme_constant_override("h_separation", 10)
	grid.add_theme_constant_override("v_separation", 10)
	col.add_child(grid)
	for i: int in Roster.hero_count():
		var card: Button = _hero_card(i, true)
		card.pressed.connect(_on_start_hero_pressed.bind(i))
		_start_buttons.append(card)
		grid.add_child(card)

	var hint: Label = _label("WASD move · Space jump · Shift sprint/boost · LMB / RMB / Q / E / X / F", 12, _muted())
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	col.add_child(hint)
	var keys: Label = _label("In play: 1–6 enemy waves · 7–9 bosses · Esc pauses and opens the card menu.", 12, _accent())
	keys.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	col.add_child(keys)


func _build_cards_menu() -> void:
	_cards_shade = ColorRect.new()
	_cards_shade.name = "CardsShade"
	_cards_shade.color = Color(0.025, 0.03, 0.035, 0.72)
	_cards_shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_cards_shade.mouse_filter = Control.MOUSE_FILTER_STOP
	_cards_shade.visible = false
	add_child(_cards_shade)

	var center: CenterContainer = CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_cards_shade.add_child(center)
	var panel: PanelContainer = PanelContainer.new()
	panel.name = "CardsPanel"
	panel.custom_minimum_size = Vector2(940.0, 620.0)
	panel.theme = _make_theme()
	center.add_child(panel)
	var outer: VBoxContainer = VBoxContainer.new()
	outer.add_theme_constant_override("separation", 8)
	panel.add_child(outer)

	var header: HBoxContainer = HBoxContainer.new()
	header.add_theme_constant_override("separation", 10)
	outer.add_child(header)
	var title: Label = _label("TEST WORLD · CARDS", 22, _bone())
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	header.add_child(title)
	_counts_label = _label("0 foes · 0 bosses", 11, _muted())
	header.add_child(_counts_label)
	var resume_btn: Button = _action_button("RESUME [ESC]", 30.0)
	resume_btn.size_flags_horizontal = Control.SIZE_SHRINK_END
	resume_btn.custom_minimum_size = Vector2(118.0, 30.0)
	resume_btn.pressed.connect(_on_close_pressed)
	header.add_child(resume_btn)

	var scroll: ScrollContainer = ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	outer.add_child(scroll)
	var pages: VBoxContainer = VBoxContainer.new()
	pages.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	pages.add_theme_constant_override("separation", 8)
	scroll.add_child(pages)

	# Heroes
	pages.add_child(_section("HERO — CLICK TO SWITCH MID-BATTLE"))
	var hero_grid: GridContainer = GridContainer.new()
	hero_grid.columns = 3
	hero_grid.add_theme_constant_override("h_separation", 6)
	hero_grid.add_theme_constant_override("v_separation", 6)
	pages.add_child(hero_grid)
	for i: int in Roster.hero_count():
		var card: Button = _hero_card(i, false)
		card.pressed.connect(_on_hero_pressed.bind(i))
		_hero_buttons.append(card)
		hero_grid.add_child(card)

	# Enemies
	pages.add_child(_section("SPAWN ENEMIES (AT AIM)"))
	var enemy_grid: GridContainer = GridContainer.new()
	enemy_grid.columns = 3
	enemy_grid.add_theme_constant_override("h_separation", 6)
	enemy_grid.add_theme_constant_override("v_separation", 6)
	pages.add_child(enemy_grid)
	for entry: Dictionary in SandboxMode.ENEMY_CATALOG:
		var gimmick: int = int(entry["gimmick"])
		var ecard: Button = _visual_card(str(entry["name"]), str(entry["tag"]), str(entry["icon"]), Color.html(str(entry["color"])), 56.0)
		ecard.pressed.connect(_on_enemy_pressed.bind(gimmick))
		_enemy_buttons.append(ecard)
		enemy_grid.add_child(ecard)
	var pack_card: Button = _visual_card("Raider Pack", "x4 Mixed", "ui_party", _accent(), 56.0)
	pack_card.pressed.connect(_on_pack_pressed)
	_enemy_buttons.append(pack_card)
	enemy_grid.add_child(pack_card)
	var dummy_card: Button = _visual_card("Dummy", "DPS Target", "ui_stability", _steel(), 56.0)
	dummy_card.pressed.connect(_on_dummy_pressed)
	_enemy_buttons.append(dummy_card)
	enemy_grid.add_child(dummy_card)
	_dummy_label = _label("Dummy · Hits: 0 | DPS: 0.0", 11, _muted())
	pages.add_child(_dummy_label)

	# Waves and bosses on 1-9
	pages.add_child(_section("WAVES & BOSSES — KEYS 1–9 IN PLAY"))
	var wave_grid: GridContainer = GridContainer.new()
	wave_grid.columns = 3
	wave_grid.add_theme_constant_override("h_separation", 6)
	wave_grid.add_theme_constant_override("v_separation", 6)
	pages.add_child(wave_grid)
	for n: int in range(1, 10):
		var wb: Button = _action_button(str(n), 36.0)
		wb.pressed.connect(_on_hotkey_pressed.bind(n))
		_hotkey_buttons.append(wb)
		wave_grid.add_child(wb)

	# Bosses
	pages.add_child(_section("ALL BOSSES — CLICK TO SPAWN"))
	var boss_grid: GridContainer = GridContainer.new()
	boss_grid.columns = 2
	boss_grid.add_theme_constant_override("h_separation", 6)
	boss_grid.add_theme_constant_override("v_separation", 6)
	pages.add_child(boss_grid)
	for kit: BossKitResource in Roster.boss_kits():
		var is_finale: bool = kit.boss_id == &"ASHEN_COLOSSUS"
		var accent: Color = _danger() if is_finale else kit.glow_color.lightened(0.2)
		var tag: String = "FINALE TITAN" if is_finale else "TITAN BOSS"
		var icon_id: String = "map_boss_active" if is_finale else "ui_skull"
		var bcard: Button = _visual_card(kit.display_name, tag, icon_id, accent, 54.0)
		bcard.pressed.connect(_on_boss_pressed.bind(kit.boss_id))
		_boss_buttons.append(bcard)
		boss_grid.add_child(bcard)

	# Arena controls
	pages.add_child(_section("ARENA & SETTINGS"))
	var quick: HBoxContainer = HBoxContainer.new()
	quick.add_theme_constant_override("separation", 6)
	pages.add_child(quick)
	var clear_btn: Button = _action_button("Clear Enemies", 30.0)
	clear_btn.add_theme_color_override("font_color", _danger())
	clear_btn.pressed.connect(_on_clear_pressed)
	quick.add_child(clear_btn)
	var reset_btn: Button = _action_button("Reset Pos", 30.0)
	reset_btn.pressed.connect(_on_reset_pressed)
	quick.add_child(reset_btn)
	var cd_btn: Button = _action_button("Cooldowns", 30.0)
	cd_btn.pressed.connect(_on_cooldowns_pressed)
	quick.add_child(cd_btn)
	var aug_btn: Button = _action_button("All Augments", 30.0)
	aug_btn.pressed.connect(_on_all_augments_pressed)
	quick.add_child(aug_btn)

	var toggles: HBoxContainer = HBoxContainer.new()
	toggles.add_theme_constant_override("separation", 10)
	pages.add_child(toggles)
	_god_check = CheckBox.new()
	_god_check.text = "God Mode"
	_god_check.toggled.connect(_on_god_toggled)
	toggles.add_child(_god_check)
	var marks: HBoxContainer = HBoxContainer.new()
	marks.add_theme_constant_override("separation", 6)
	toggles.add_child(marks)
	for tier: int in MARK_LABELS.size():
		var mb: Button = _action_button(MARK_LABELS[tier], 28.0)
		mb.pressed.connect(_on_mark_pressed.bind(tier))
		_mark_buttons.append(mb)
		marks.add_child(mb)

	var footer: Label = _label("Esc resumes. Clicks work while the world is paused. 1–9 still spawn in play.", 11, _muted())
	outer.add_child(footer)


func _hero_card(index: int, large: bool) -> Button:
	var kit: HeroKitResource = Roster.hero_kit(index)
	var info: Dictionary = IconKit.get_hero_card(index)
	var fallback: Color = kit.emissive_color
	if fallback.a <= 0.01:
		fallback = _accent()
	var accent: Color = Color.from_string(str(info.get("accent_hex", "")), fallback)
	var role: String = str(info.get("role", kit.subtitle))
	var icon_id: String = "ui_play"
	var raw: Variant = info.get("abilities", [])
	if raw is Array and not (raw as Array).is_empty():
		var first: Variant = (raw as Array)[0]
		if first is Dictionary:
			icon_id = str((first as Dictionary).get("icon", "ui_play"))
	var btn: Button = Button.new()
	btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	btn.custom_minimum_size = Vector2(0.0, 112.0 if large else 58.0)
	btn.focus_mode = Control.FOCUS_NONE
	btn.clip_contents = true
	btn.disabled = not Roster.is_hero_ready(index)

	var col: VBoxContainer = VBoxContainer.new()
	col.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	col.offset_left = 8.0
	col.offset_top = 5.0
	col.offset_right = -8.0
	col.offset_bottom = -5.0
	col.add_theme_constant_override("separation", 2)
	col.mouse_filter = Control.MOUSE_FILTER_IGNORE
	btn.add_child(col)
	var strip: ColorRect = ColorRect.new()
	strip.color = accent
	strip.custom_minimum_size = Vector2(0.0, 3.0)
	strip.mouse_filter = Control.MOUSE_FILTER_IGNORE
	col.add_child(strip)
	var row: HBoxContainer = HBoxContainer.new()
	row.add_theme_constant_override("separation", 8)
	row.size_flags_vertical = Control.SIZE_EXPAND_FILL
	row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	col.add_child(row)
	var icon_rect: TextureRect = TextureRect.new()
	icon_rect.texture = IconKit.get_icon(icon_id, accent, 44 if large else 26)
	icon_rect.custom_minimum_size = Vector2(40.0, 40.0) if large else Vector2(24.0, 24.0)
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
	var name_lbl: Label = _label(kit.display_name, 17 if large else 12, _bone())
	name_lbl.clip_text = true
	text_col.add_child(name_lbl)
	var role_lbl: Label = _label(role, 11 if large else 9, _muted())
	role_lbl.clip_text = true
	text_col.add_child(role_lbl)
	return btn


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
	icon_rect.texture = IconKit.get_icon(icon_id, accent, 24)
	icon_rect.custom_minimum_size = Vector2(24.0, 24.0)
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
	var card: StyleBoxFlat = _box(_panel_bg(), Color(_steel(), 0.45), 8.0, 1)
	card.content_margin_left = 14.0
	card.content_margin_right = 14.0
	card.content_margin_top = 12.0
	card.content_margin_bottom = 12.0
	theme.set_stylebox("panel", "PanelContainer", card)
	var btn_bg: Color = Color(0.11, 0.12, 0.14, 0.95)
	var btn_border: Color = Color(_steel(), 0.34)
	theme.set_stylebox("normal", "Button", _box(btn_bg, btn_border))
	theme.set_stylebox("hover", "Button", _box(Color(0.17, 0.19, 0.22, 0.98), Color(_accent(), 0.72)))
	theme.set_stylebox("pressed", "Button", _box(Color(0.24, 0.25, 0.27, 0.98), _accent()))
	theme.set_stylebox("disabled", "Button", _box(Color(0.08, 0.09, 0.10, 0.5), Color(0.4, 0.43, 0.46, 0.15)))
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


# --- Colors --------------------------------------------------------------------------------------

func _accent() -> Color:
	return Color(0.82, 0.85, 0.88)


func _steel() -> Color:
	return Color(0.48, 0.52, 0.56)


func _bone() -> Color:
	return Color(0.93, 0.94, 0.95)


func _muted() -> Color:
	return Color(0.62, 0.65, 0.68)


func _danger() -> Color:
	return Color(0.80, 0.45, 0.41)


func _panel_bg() -> Color:
	return Color(0.085, 0.09, 0.10, 0.97)


# --- State ---------------------------------------------------------------------------------------

func _highlight_start(active_hero: int) -> void:
	for i: int in _start_buttons.size():
		_paint_toggle(_start_buttons[i], i == active_hero, _accent())


func _refresh() -> void:
	if _host == null:
		return
	if _host.has_method("get_hero_index"):
		var active: int = int(_host.call("get_hero_index"))
		for i: int in _hero_buttons.size():
			_paint_toggle(_hero_buttons[i], i == active, _accent())
		_highlight_start(active)
	if _counts_label != null and _host.has_method("get_live_counts"):
		var counts: Dictionary = _host.call("get_live_counts") as Dictionary
		_counts_label.text = "%d foes · %d bosses" % [int(counts.get("enemies", 0)), int(counts.get("bosses", 0))]
	if _dummy_label != null and _host.has_method("get_dummy_stats"):
		var stats: Dictionary = _host.call("get_dummy_stats") as Dictionary
		_dummy_label.text = "Dummy · Hits: %d | DPS: %.1f" % [int(stats.get("hits", 0)), float(stats.get("dps", 0.0))]
	if _god_check != null and _host.has_method("is_god_mode"):
		_god_check.set_pressed_no_signal(bool(_host.call("is_god_mode")))
	if _host.has_method("get_mark_level"):
		var mark: int = int(_host.call("get_mark_level"))
		for tier: int in _mark_buttons.size():
			_paint_toggle(_mark_buttons[tier], tier == mark, _steel())


func _paint_toggle(button: Button, active: bool, accent: Color) -> void:
	if button == null:
		return
	var normal: StyleBoxFlat = _box(Color(0.11, 0.12, 0.14, 0.95), Color(_steel(), 0.34))
	if active:
		normal.bg_color = Color(accent, 0.18)
		normal.border_color = accent
	button.add_theme_stylebox_override("normal", normal)
	button.add_theme_stylebox_override("hover", _box(Color(accent, 0.26), accent) if active else _box(Color(0.17, 0.19, 0.22, 0.98), Color(accent, 0.62)))
	button.add_theme_stylebox_override("pressed", _box(Color(accent, 0.34), accent))
	button.add_theme_color_override("font_color", accent if active else _bone())


# --- Handlers ------------------------------------------------------------------------------------

func _on_start_hero_pressed(index: int) -> void:
	if _host != null and _start_open:
		_host.call("start_with_hero", index)


func _on_close_pressed() -> void:
	if _host != null:
		_host.call("close_cards_menu")


func _on_hero_pressed(index: int) -> void:
	if _host != null:
		_host.call("switch_hero", index)
		_refresh()


func _on_enemy_pressed(gimmick: int) -> void:
	if _host != null:
		_host.call("spawn_enemy_type", gimmick, 1)
		_refresh()


func _on_pack_pressed() -> void:
	if _host != null:
		_host.call("spawn_enemy_pack", 0)
		_refresh()


func _on_dummy_pressed() -> void:
	if _host != null:
		_host.call("spawn_training_dummy")
		_refresh()


func _on_boss_pressed(boss_id: StringName) -> void:
	if _host != null:
		_host.call("spawn_boss", boss_id)
		_refresh()


func _on_hotkey_pressed(n: int) -> void:
	if _host != null:
		_host.call("spawn_hotkey", n)
		_refresh()


func _on_clear_pressed() -> void:
	if _host != null:
		_host.call("clear_all_enemies")
		_refresh()


func _on_reset_pressed() -> void:
	if _host != null:
		_host.call("reset_position")
		_refresh()


func _on_cooldowns_pressed() -> void:
	if _host != null:
		_host.call("reset_cooldowns")


func _on_all_augments_pressed() -> void:
	if _host != null:
		_host.call("grant_all_augments")
		_refresh()


func _on_god_toggled(pressed: bool) -> void:
	if not _syncing and _host != null:
		_host.call("set_god_mode", pressed)


func _on_mark_pressed(tier: int) -> void:
	if _host != null:
		_host.call("set_mark_level", tier)
		_refresh()

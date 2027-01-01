class_name TitleScreen
extends Control

## Front-end village lobby: a cinematic 3D camera framing the live hero stands in the village square,
## Smash-style hero cards wired to hero_cards.json + IconKit, a crisp start menu, save browser hook-up,
## profile/stats and settings overlays. Shown once on a normal start; `proceed()` hands the camera over
## to the local hero and closes the screen.

signal finished

const TOOL_ARGS: Array[String] = ["--quick-test", "--join", "--host", "--server", "--test-world", "--sandbox"]
const AMBER: Color = VisorOverlay.AMBER
const BONE: Color = VisorOverlay.BONE
const TEAL: Color = VisorOverlay.TEAL
const CYAN: Color = Color(0.35, 0.85, 1.0)
const DANGER: Color = Color(1.0, 0.45, 0.35)
const SLATE_DARK: Color = Color(0.025, 0.04, 0.062, 0.94)
const SAVE_PANEL_PATH: String = "res://scripts/ui/save_slot_panel.gd"
const ICON_KIT_PATH: String = "res://scripts/ui/icon_kit.gd"
const BAY_Z: float = -11.2
const PEER_COLORS: Array[Color] = [
	Color(1.0, 0.62, 0.24),
	Color(0.35, 0.85, 1.0),
	Color(0.45, 0.93, 0.86),
	Color(1.0, 0.42, 0.68),
	Color(0.66, 0.9, 0.4),
]
const BADGE_NAMES: Array[String] = [
	"Ascended Slayer",
	"Last Stand Clutch",
	"Untouched Village",
	"Fastball Special",
	"Friendly Fire Menace",
	"Iced Out",
	"Sky Carrier",
	"Last Hero Standing",
	"Overclock Master",
]

enum ViewMode { HOME_HUB, SQUAD_SOLO, SQUAD_COOP }

const CONTRACT_CHOICES: Array[Array] = [
	[GameTypes.MutatorId.PINBALL_CHAOS, "Pinball Chaos"],
	[GameTypes.MutatorId.ORBITAL_LOW_G, "Orbital Low-G"],
	[GameTypes.MutatorId.GLASS_CANNON, "Glass Cannon"],
	[GameTypes.MutatorId.DOUBLE_FEATURE, "Double Feature"],
]

static var _shown: bool = false

var _camera: Camera3D
var _ui: Control
var _home_view: Control
var _squad_view: Control
var _view_mode: int = ViewMode.HOME_HUB
var _home_hero_label: Label
var _home_continue_btn: Button
var _squad_title_label: Label
var _squad_status_label: Label
var _slot_panels: Array[PanelContainer] = []
var _slot_strips: Array[ColorRect] = []
var _slot_names: Array[Label] = []
var _slot_heroes: Array[Label] = []
var _slot_badges: Array[Label] = []
var _slot_ready_labels: Array[Label] = []
var _slot_icons: Array[TextureRect] = []
var _coop_box: Control
var _callsign_input: LineEdit
var _addr_input: LineEdit
var _pass_input: LineEdit
var _ready_btn: Button
var _deploy_btn: Button
var _contract_buttons: Array[Button] = []
var _preview_abilities: VBoxContainer
var _preview_panel: PanelContainer
var _accent_strip: ColorRect
var _p_name: Label
var _p_sub: Label
var _p_role: Label
var _p_stars: Label
var _p_sig: Label
var _p_hint: Label
var _cards: Array[Button] = []
var _card_strips: Array[ColorRect] = []
var _card_accents: Array[Color] = []
var _card_names: Array[String] = []
var _card_occ_dots: Array[ColorRect] = []
var _card_occ_labels: Array[Label] = []
var _strip_party_label: Label
var _chip_dots: Array[ColorRect] = []
var _chip_labels: Array[Label] = []
var _hint: Label
var _continue_btn: Button
var _selected: int = 0
var _time: float = 0.0
var _occ_clock: float = 0.0
var _leaving: bool = false
var _leave_t: float = 0.0
var _from: Transform3D
var _from_fov: float = 60.0
var _cam_pos: Vector3 = Vector3.ZERO
var _cam_look: Vector3 = Vector3.ZERO
var _cam_ready: bool = false
var _hero_cards: Array[Dictionary] = []
var _kit_script: Script
var _stats_overlay: Control
var _settings_overlay: Control
var _saves_overlay: Control
var _quality_buttons: Array[Button] = []
var _comic_btn: Button
var _hud_btn: Button
var _still_btn: Button
var _fullscreen_btn: Button
var _audio_label: Label
var _audio_slider: HSlider


static func should_show(args: PackedStringArray, headless: bool, game_is_scene: bool) -> bool:
	if headless or not game_is_scene:
		return false
	for arg: String in args:
		if TOOL_ARGS.has(arg.get_slice("=", 0)):
			return false
	return true


static func reset_for_home() -> void:
	_shown = false


## True the first time only, so a new run does not bring the title back.
static func wanted(tree: SceneTree) -> bool:
	if _shown or NetManager.is_dedicated():
		return false
	var scene: Node = tree.current_scene
	var game: bool = scene != null and scene.scene_file_path == "res://scenes/main.tscn"
	var args: PackedStringArray = OS.get_cmdline_user_args() + OS.get_cmdline_args()
	if Main.skip_direct_sandbox_once:
		var filtered: PackedStringArray = PackedStringArray()
		for a: String in args:
			if a != "--sandbox":
				filtered.append(a)
		args = filtered
	if not should_show(args, DisplayServer.get_name() == "headless", game):
		return false
	_shown = true
	return true


func is_holding_screen() -> bool:
	return not is_queued_for_deletion()


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_STOP
	_selected = _initial_hero()
	_load_hero_cards()
	_camera = Camera3D.new()
	_camera.fov = 46.0
	_camera.near = 0.08
	_camera.far = 2600.0
	_camera.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	add_child(_camera)
	_snap_camera()
	_camera.make_current()
	_ui = Control.new()
	_ui.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_ui.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_ui)
	_build_backdrop()
	_build_home_hub()
	_build_squad_screen()
	var net: NetManager = _net()
	if net != null and not net.squad_state_changed.is_connected(_on_squad_state_changed):
		net.squad_state_changed.connect(_on_squad_state_changed)
	if not GameEvents.world_seed_ready.is_connected(_on_world_seed_ready):
		GameEvents.world_seed_ready.connect(_on_world_seed_ready)
	_set_view_mode(ViewMode.HOME_HUB)
	_refresh_selection()
	_refresh_menu_buttons()
	_refresh_squad_ui()
	_ensure_cursor()
	_ui.modulate.a = 0.0
	_ui.create_tween().tween_property(_ui, "modulate:a", 1.0, 0.55)


func _exit_tree() -> void:
	var net: NetManager = _net()
	if net != null and net.squad_state_changed.is_connected(_on_squad_state_changed):
		net.squad_state_changed.disconnect(_on_squad_state_changed)
	if GameEvents.world_seed_ready.is_connected(_on_world_seed_ready):
		GameEvents.world_seed_ready.disconnect(_on_world_seed_ready)


func get_view_mode() -> int:
	return _view_mode


func open_home_hub() -> void:
	_set_view_mode(ViewMode.HOME_HUB)


func open_squad_solo() -> void:
	_set_view_mode(ViewMode.SQUAD_SOLO)


func open_squad_coop() -> void:
	_set_view_mode(ViewMode.SQUAD_COOP)


func _on_world_seed_ready(_seed: int, _mutators: Array[int]) -> void:
	if not _leaving:
		proceed()


func _set_view_mode(mode: int) -> void:
	_view_mode = mode
	if _home_view != null:
		_home_view.visible = (mode == ViewMode.HOME_HUB)
	if _squad_view != null:
		_squad_view.visible = (mode != ViewMode.HOME_HUB)
	if _coop_box != null:
		_coop_box.visible = (mode == ViewMode.SQUAD_COOP)
	if _ready_btn != null:
		_ready_btn.visible = (mode == ViewMode.SQUAD_COOP)
	if _squad_title_label != null:
		_squad_title_label.text = "SOLO DEPLOYMENT" if mode == ViewMode.SQUAD_SOLO else "SQUAD CO-OP"
	_refresh_menu_buttons()
	_refresh_selection()
	_refresh_squad_ui()


# --- Data helpers --------------------------------------------------------------------------------

func _net() -> NetManager:
	return get_tree().get_first_node_in_group("net_manager") as NetManager


func _initial_hero() -> int:
	var net: NetManager = _net()
	var index: int = 0
	if net != null:
		index = net.get_hero_pick(net.get_local_peer_id())
		if index < 0:
			index = net.get_profile_store().active_hero
	return clampi(index, 0, maxi(0, Roster.hero_count() - 1))


func _kit() -> Script:
	if _kit_script == null and ResourceLoader.exists(ICON_KIT_PATH):
		_kit_script = load(ICON_KIT_PATH) as Script
	return _kit_script


func _load_hero_cards() -> void:
	_hero_cards.clear()
	var kit: Script = _kit()
	if kit == null:
		return
	var loaded: Variant = kit.call("load_hero_cards")
	if loaded is Array:
		for item: Variant in (loaded as Array):
			if item is Dictionary:
				_hero_cards.append(item as Dictionary)


func _icon(icon_id: String, tint: Color, size: int) -> Texture2D:
	var kit: Script = _kit()
	if kit == null or icon_id.is_empty():
		return null
	var result: Variant = kit.call("get_icon", icon_id, tint, size)
	if result is Texture2D:
		return result as Texture2D
	return null


func _icon_rect(icon_id: String, tint: Color, size: int) -> TextureRect:
	var rect: TextureRect = TextureRect.new()
	rect.texture = _icon(icon_id, tint, size)
	rect.custom_minimum_size = Vector2(size, size)
	rect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	rect.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	rect.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	return rect


func _card_data(index: int) -> Dictionary:
	if index >= 0 and index < _hero_cards.size():
		return _hero_cards[index]
	var kit: HeroKitResource = Roster.hero_kit(index)
	return {
		"hero_id": String(kit.hero_id),
		"name": kit.display_name,
		"subtitle": kit.subtitle,
		"role": "HERO",
		"difficulty": 2,
		"accent_hex": "#ff8024",
		"stats": {"damage": 3, "aoe": 3, "mobility": 3, "toughness": 3},
		"signature": "",
		"abilities": [],
	}


func _hero_accent(index: int) -> Color:
	var card: Dictionary = _card_data(index)
	var fallback: Color = Roster.hero_kit(index).emissive_color
	if fallback.a <= 0.01:
		fallback = CYAN
	var parsed: Color = Color.from_string(str(card.get("accent_hex", "")), fallback)
	return parsed


func _hero_name(index: int) -> String:
	if index >= 0 and index < _hero_cards.size():
		var card_name: String = str(_hero_cards[index].get("name", ""))
		if not card_name.is_empty():
			return card_name
	return Roster.hero_kit(index).display_name


func _stars_text(difficulty: int) -> String:
	var d: int = clampi(difficulty, 1, 5)
	return "★".repeat(d) + "☆".repeat(5 - d)


# --- Camera --------------------------------------------------------------------------------------

func _bay_center(index: int) -> Vector3:
	var lobby: LobbyController = get_tree().get_first_node_in_group("lobby_controller") as LobbyController
	if lobby != null and index >= 0 and index < lobby.get_armory_bay_count():
		return lobby.get_armory_bay_position(index)
	var count: int = int(GameConfig.num("lobby.armory_bay_count", float(Roster.hero_count())))
	var spacing: float = 3.8 if count >= 6 else 4.6
	return Vector3((index - (count - 1) * 0.5) * spacing, 0.05, BAY_Z)


## Camera stands in front of the selected bay, framing the hero in the upper showcase area clear of the cards.
func _desired_camera(index: int) -> Array[Vector3]:
	var bay: Vector3 = _bay_center(index)
	var breathe_y: float = sin(_time * 0.85) * 0.06
	var sway_x: float = sin(_time * 0.47) * 0.14
	var sway_z: float = cos(_time * 0.38) * 0.08
	var look: Vector3 = bay + Vector3(0.0, 0.72, 0.0)
	var pos: Vector3 = bay + Vector3(-1.15 + sway_x, 1.98 + breathe_y, 4.75 + sway_z)
	return [pos, look]


func _snap_camera() -> void:
	var want: Array[Vector3] = _desired_camera(_selected)
	_cam_pos = want[0]
	_cam_look = want[1]
	_cam_ready = true
	_aim_camera()


func _aim_camera() -> void:
	if _cam_pos.distance_to(_cam_look) > 0.05:
		_camera.look_at_from_position(_cam_pos, _cam_look)


func _follow_camera(delta: float) -> void:
	var want: Array[Vector3] = _desired_camera(_selected)
	if not _cam_ready:
		_cam_ready = true
		_cam_pos = want[0]
		_cam_look = want[1]
	else:
		var k: float = 1.0 - exp(-3.4 * delta)
		_cam_pos = _cam_pos.lerp(want[0], k)
		_cam_look = _cam_look.lerp(want[1], k)
	_aim_camera()


# --- UI construction -----------------------------------------------------------------------------

func _flat(bg: Color, border: Color, border_w: int = 1, radius: int = 8, pad: int = 12) -> StyleBoxFlat:
	var box: StyleBoxFlat = StyleBoxFlat.new()
	if GritConfig.flag("grit_palette.enabled", false):
		var steel_bg: Color = GritConfig.color("ui_theme.panel_bg", Color(0.09, 0.11, 0.13, 0.92))
		var steel_border: Color = GritConfig.color("ui_theme.panel_border", Color(0.29, 0.34, 0.39, 0.55))
		var grit_amber: Color = GritConfig.color("ui_theme.accent_amber", Color(0.78, 0.53, 0.21, 1.0))
		if bg.get_luminance() < 0.14:
			box.bg_color = bg.lerp(Color(steel_bg.r, steel_bg.g, steel_bg.b, bg.a), 0.72)
		else:
			box.bg_color = bg
		var is_warm: bool = border.r > border.b + 0.15
		var target_border: Color = Color(grit_amber.r, grit_amber.g, grit_amber.b, border.a) if is_warm else Color(steel_border.r, steel_border.g, steel_border.b, maxf(border.a, 0.45))
		box.border_color = border.lerp(target_border, 0.68)
		box.set_corner_radius_all(mini(radius, 4))
	else:
		box.bg_color = bg
		box.border_color = border
		box.set_corner_radius_all(radius)
	box.set_border_width_all(border_w)
	box.set_content_margin_all(float(pad))
	return box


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


func _label(text: String, points: int, color: Color, align: HorizontalAlignment = HORIZONTAL_ALIGNMENT_LEFT) -> Label:
	var l: Label = Label.new()
	l.text = text
	l.horizontal_alignment = align
	l.add_theme_font_size_override("font_size", points)
	l.add_theme_color_override("font_color", color)
	l.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.65))
	l.add_theme_constant_override("shadow_offset_y", 2)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l


func _build_backdrop() -> void:
	# Soft left-side and bottom vignette so the preview card and cards stay readable over the 3D stage.
	var shade: TextureRect = TextureRect.new()
	var fade: Gradient = Gradient.new()
	fade.set_color(0, Color(0.01, 0.018, 0.03, 0.78))
	fade.set_color(1, Color(0.01, 0.018, 0.03, 0.0))
	fade.set_offset(0, 0.0)
	fade.set_offset(1, 0.42)
	var picture: GradientTexture2D = GradientTexture2D.new()
	picture.gradient = fade
	picture.width = 256
	picture.height = 8
	picture.fill_from = Vector2(0, 0)
	picture.fill_to = Vector2(1, 0)
	shade.texture = picture
	shade.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	shade.stretch_mode = TextureRect.STRETCH_SCALE
	shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	shade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_ui.add_child(shade)
	var bottom: TextureRect = TextureRect.new()
	var fade2: Gradient = Gradient.new()
	fade2.set_color(0, Color(0.01, 0.018, 0.03, 0.0))
	fade2.set_color(1, Color(0.01, 0.018, 0.03, 0.86))
	fade2.set_offset(0, 0.52)
	fade2.set_offset(1, 1.0)
	var picture2: GradientTexture2D = GradientTexture2D.new()
	picture2.gradient = fade2
	picture2.width = 8
	picture2.height = 256
	picture2.fill_from = Vector2(0, 0)
	picture2.fill_to = Vector2(0, 1)
	bottom.texture = picture2
	bottom.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	bottom.stretch_mode = TextureRect.STRETCH_SCALE
	bottom.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	bottom.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_ui.add_child(bottom)


func _build_home_hub() -> void:
	_home_view = Control.new()
	_home_view.name = "HomeHubView"
	_home_view.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_home_view.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_ui.add_child(_home_view)

	# Brand lockup top-left
	var head: Control = _region(_home_view, Vector4(0, 0, 0, 0), Vector4(48, 42, 760, 140))
	var hcol: VBoxContainer = VBoxContainer.new()
	hcol.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	hcol.add_theme_constant_override("separation", 4)
	hcol.mouse_filter = Control.MOUSE_FILTER_IGNORE
	head.add_child(hcol)
	var game_name: String = str(ProjectSettings.get_setting("application/config/name")).to_upper()
	if game_name.is_empty():
		game_name = "IRON AETHER SWARM"
	hcol.add_child(_label(game_name, 42, BONE))
	var tag_row: HBoxContainer = HBoxContainer.new()
	tag_row.add_theme_constant_override("separation", 10)
	tag_row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hcol.add_child(tag_row)
	var bar: ColorRect = ColorRect.new()
	bar.color = AMBER
	bar.custom_minimum_size = Vector2(38, 4)
	bar.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	tag_row.add_child(bar)
	tag_row.add_child(_label("OPERATIONS HUB", 13, AMBER))

	# Left vertical menu rail (Home hub main menu)
	var rail: Control = _region(_home_view, Vector4(0, 0, 0, 1), Vector4(48, 176, 390, -48))
	var col: VBoxContainer = VBoxContainer.new()
	col.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	col.alignment = BoxContainer.ALIGNMENT_CENTER
	col.add_theme_constant_override("separation", 10)
	col.mouse_filter = Control.MOUSE_FILTER_IGNORE
	rail.add_child(col)
	col.add_child(_primary_button("PLAY SOLO", "PlaySoloButton", func() -> void:
		_click_sound()
		open_squad_solo()))
	col.add_child(_secondary_button("SQUAD CO-OP", "SquadCoopButton", func() -> void:
		_click_sound()
		open_squad_coop(), 48, 16))
	col.add_child(_secondary_button("TWEAK WORLD", "SandboxButton", _enter_sandbox, 44, 15))
	_home_continue_btn = _secondary_button("CONTINUE", "ContinueButton", _on_continue, 56, 13)
	_home_continue_btn.visible = false
	col.add_child(_home_continue_btn)
	_continue_btn = _home_continue_btn
	col.add_child(_secondary_button("LOAD GAME", "LoadGameButton", _open_load_game, 42, 14))
	col.add_child(_secondary_button("STATS", "StatsButton", _toggle_stats, 40, 14))
	col.add_child(_secondary_button("SETTINGS", "SettingsButton", _toggle_settings, 40, 14))
	col.add_child(_secondary_button("QUIT", "QuitButton", _on_quit, 40, 14))

	# Subtle active unit badge bottom-right
	var badge_region: Control = _region(_home_view, Vector4(1, 1, 1, 1), Vector4(-360, -96, -40, -34))
	var badge_panel: PanelContainer = PanelContainer.new()
	badge_panel.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	badge_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	badge_panel.add_theme_stylebox_override("panel", _flat(Color(0.03, 0.045, 0.068, 0.84), Color(BONE, 0.16), 1, 8, 10))
	badge_region.add_child(badge_panel)
	_home_hero_label = _label("ACTIVE HERO  ·  PETREL", 13, BONE, HORIZONTAL_ALIGNMENT_RIGHT)
	_home_hero_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	badge_panel.add_child(_home_hero_label)


func _build_squad_screen() -> void:
	_squad_view = Control.new()
	_squad_view.name = "SquadScreenView"
	_squad_view.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_squad_view.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_squad_view.visible = false
	_ui.add_child(_squad_view)

	# Top bar: Back to Home + Mode Title + Connection Status
	var top_bar: Control = _region(_squad_view, Vector4(0, 0, 1, 0), Vector4(28, 18, -28, 62))
	var top_row: HBoxContainer = HBoxContainer.new()
	top_row.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	top_row.add_theme_constant_override("separation", 14)
	top_row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	top_bar.add_child(top_row)
	var back_btn: Button = _secondary_button("← HOME", "BackToHomeButton", func() -> void:
		_click_sound()
		open_home_hub(), 36, 13)
	back_btn.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	back_btn.custom_minimum_size = Vector2(118, 36)
	top_row.add_child(back_btn)
	_squad_title_label = _label("SQUAD CO-OP", 26, BONE)
	_squad_title_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_squad_title_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	top_row.add_child(_squad_title_label)
	_squad_status_label = _label("SOLO READY", 12, AMBER, HORIZONTAL_ALIGNMENT_RIGHT)
	_squad_status_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	top_row.add_child(_squad_status_label)

	# 5 COD/Fortnite-style Party Slots Strip
	var slots_region: Control = _region(_squad_view, Vector4(0, 0, 1, 0), Vector4(28, 70, -28, 152))
	var slots_row: HBoxContainer = HBoxContainer.new()
	slots_row.name = "PartySlotsStrip"
	slots_row.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	slots_row.add_theme_constant_override("separation", 8)
	slots_row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	slots_region.add_child(slots_row)
	for i: int in NetManager.MAX_PLAYERS:
		var sp: PanelContainer = PanelContainer.new()
		sp.name = "SquadSlot%d" % i
		sp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		sp.mouse_filter = Control.MOUSE_FILTER_IGNORE
		sp.add_theme_stylebox_override("panel", _flat(Color(0.03, 0.045, 0.068, 0.88), Color(BONE, 0.14), 1, 8, 8))
		slots_row.add_child(sp)
		var scol: VBoxContainer = VBoxContainer.new()
		scol.add_theme_constant_override("separation", 3)
		scol.mouse_filter = Control.MOUSE_FILTER_IGNORE
		sp.add_child(scol)
		var sstrip: ColorRect = ColorRect.new()
		sstrip.color = Color(PEER_COLORS[i % PEER_COLORS.size()], 0.25)
		sstrip.custom_minimum_size = Vector2(0, 3)
		sstrip.mouse_filter = Control.MOUSE_FILTER_IGNORE
		scol.add_child(sstrip)
		var head_row: HBoxContainer = HBoxContainer.new()
		head_row.add_theme_constant_override("separation", 6)
		head_row.mouse_filter = Control.MOUSE_FILTER_IGNORE
		scol.add_child(head_row)
		var sicon: TextureRect = _icon_rect("ui_party", Color(BONE, 0.35), 20)
		head_row.add_child(sicon)
		var sname: Label = _label("SLOT %d" % (i + 1), 12, Color(BONE, 0.45))
		sname.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		sname.clip_text = true
		head_row.add_child(sname)
		var sbadge: Label = _label("", 9, AMBER, HORIZONTAL_ALIGNMENT_RIGHT)
		head_row.add_child(sbadge)
		var foot_row: HBoxContainer = HBoxContainer.new()
		foot_row.add_theme_constant_override("separation", 6)
		foot_row.mouse_filter = Control.MOUSE_FILTER_IGNORE
		scol.add_child(foot_row)
		var shero: Label = _label("OPEN SLOT", 11, Color(BONE, 0.4))
		shero.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		shero.clip_text = true
		foot_row.add_child(shero)
		var sready: Label = _label("", 10, TEAL, HORIZONTAL_ALIGNMENT_RIGHT)
		foot_row.add_child(sready)
		_slot_panels.append(sp)
		_slot_strips.append(sstrip)
		_slot_icons.append(sicon)
		_slot_names.append(sname)
		_slot_badges.append(sbadge)
		_slot_heroes.append(shero)
		_slot_ready_labels.append(sready)

	_build_preview()
	_build_cards()
	_build_actions()


func _build_preview() -> void:
	var anchor: Control = _region(_squad_view, Vector4(0, 0, 0, 0), Vector4(28, 158, 412, 422))
	_preview_panel = PanelContainer.new()
	_preview_panel.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_preview_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_preview_panel.add_theme_stylebox_override("panel", _flat(SLATE_DARK, Color(AMBER, 0.7), 2, 10, 10))
	anchor.add_child(_preview_panel)
	var col: VBoxContainer = VBoxContainer.new()
	col.add_theme_constant_override("separation", 2)
	col.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_preview_panel.add_child(col)
	var head: HBoxContainer = HBoxContainer.new()
	head.add_theme_constant_override("separation", 8)
	head.mouse_filter = Control.MOUSE_FILTER_IGNORE
	col.add_child(head)
	_accent_strip = ColorRect.new()
	_accent_strip.color = AMBER
	_accent_strip.custom_minimum_size = Vector2(4, 42)
	_accent_strip.mouse_filter = Control.MOUSE_FILTER_IGNORE
	head.add_child(_accent_strip)
	var names: VBoxContainer = VBoxContainer.new()
	names.add_theme_constant_override("separation", 0)
	names.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	names.mouse_filter = Control.MOUSE_FILTER_IGNORE
	head.add_child(names)
	_p_role = _label("ROLE", 9, AMBER)
	names.add_child(_p_role)
	_p_name = _label("HERO", 21, BONE)
	names.add_child(_p_name)
	_p_sub = _label("Subtitle", 10, Color(BONE, 0.72))
	names.add_child(_p_sub)
	var stars_row: HBoxContainer = HBoxContainer.new()
	stars_row.add_theme_constant_override("separation", 8)
	stars_row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	col.add_child(stars_row)
	_p_stars = _label("★★☆☆☆", 11, AMBER)
	stars_row.add_child(_p_stars)
	_p_hint = _label("DIFFICULTY", 9, Color(BONE, 0.5))
	_p_hint.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	stars_row.add_child(_p_hint)
	_p_sig = _label("", 10, Color(BONE, 0.82))
	_p_sig.clip_text = true
	col.add_child(_p_sig)
	_preview_abilities = VBoxContainer.new()
	_preview_abilities.add_theme_constant_override("separation", 1)
	_preview_abilities.mouse_filter = Control.MOUSE_FILTER_IGNORE
	col.add_child(_preview_abilities)


func _build_cards() -> void:
	var area: Control = _region(_squad_view, Vector4(0, 1, 1, 1), Vector4(28, -290, -396, -24))
	var grid: GridContainer = GridContainer.new()
	grid.columns = 3
	grid.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	grid.add_theme_constant_override("h_separation", 8)
	grid.add_theme_constant_override("v_separation", 8)
	grid.mouse_filter = Control.MOUSE_FILTER_IGNORE
	area.add_child(grid)
	var count: int = Roster.hero_count()
	for i: int in count:
		var card: Button = _make_hero_card(i, true)
		card.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		card.size_flags_vertical = Control.SIZE_EXPAND_FILL
		grid.add_child(card)
		_cards.append(card)


func _make_hero_card(index: int, compact: bool) -> Button:
	var data: Dictionary = _card_data(index)
	var accent: Color = _hero_accent(index)
	var hero_name: String = str(data.get("name", Roster.hero_kit(index).display_name))
	var role: String = str(data.get("role", "Hero")).to_upper()
	var difficulty: int = int(data.get("difficulty", 2))
	var subtitle: String = str(data.get("subtitle", Roster.hero_kit(index).subtitle))
	var signature: String = str(data.get("signature", ""))
	var card: Button = Button.new()
	card.name = "HeroCard%d" % index
	card.focus_mode = Control.FOCUS_NONE
	card.mouse_filter = Control.MOUSE_FILTER_STOP
	card.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	card.tooltip_text = "%s — %s  ·  %s" % [hero_name, role, subtitle]
	card.custom_minimum_size = Vector2(0, 0)
	card.pressed.connect(func() -> void: _on_card_pressed(index))
	var strip: ColorRect = ColorRect.new()
	strip.color = Color(accent, 0.4)
	strip.anchor_left = 0.0
	strip.anchor_right = 1.0
	strip.anchor_top = 0.0
	strip.anchor_bottom = 0.0
	strip.offset_left = 10
	strip.offset_right = -10
	strip.offset_top = 7 if compact else 9
	strip.offset_bottom = 11 if compact else 15
	strip.mouse_filter = Control.MOUSE_FILTER_IGNORE
	card.add_child(strip)
	_card_strips.append(strip)
	_card_accents.append(accent)
	_card_names.append(hero_name)
	var col: VBoxContainer = VBoxContainer.new()
	col.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	if compact:
		col.offset_left = 8
		col.offset_right = -8
		col.offset_top = 14
		col.offset_bottom = -6
		col.add_theme_constant_override("separation", 2)
	else:
		col.offset_left = 12
		col.offset_right = -12
		col.offset_top = 19
		col.offset_bottom = -9
		col.add_theme_constant_override("separation", 4)
	col.mouse_filter = Control.MOUSE_FILTER_IGNORE
	card.add_child(col)

	# Header: hero name, role badge, occupancy badge.
	var head: HBoxContainer = HBoxContainer.new()
	head.add_theme_constant_override("separation", 6)
	head.mouse_filter = Control.MOUSE_FILTER_IGNORE
	col.add_child(head)
	var name_lbl: Label = _label(hero_name, 13 if compact else 20, BONE)
	name_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	name_lbl.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	if compact:
		name_lbl.clip_text = true
	head.add_child(name_lbl)
	var role_panel: PanelContainer = PanelContainer.new()
	role_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	role_panel.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	role_panel.add_theme_stylebox_override("panel", _flat(Color(accent, 0.14), Color(accent, 0.55), 1, 4, 3))
	var role_lbl: Label = _label(role, 8 if compact else 9, accent, HORIZONTAL_ALIGNMENT_CENTER)
	role_panel.add_child(role_lbl)
	head.add_child(role_panel)
	var occ_panel: PanelContainer = PanelContainer.new()
	occ_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	occ_panel.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	occ_panel.add_theme_stylebox_override("panel", _flat(Color(0, 0, 0, 0.35), Color(BONE, 0.14), 1, 4, 3))
	var occ_row: HBoxContainer = HBoxContainer.new()
	occ_row.add_theme_constant_override("separation", 4)
	occ_row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	occ_panel.add_child(occ_row)
	var dot: ColorRect = ColorRect.new()
	dot.color = Color(BONE, 0.25)
	dot.custom_minimum_size = Vector2(7, 7)
	dot.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	dot.mouse_filter = Control.MOUSE_FILTER_IGNORE
	occ_row.add_child(dot)
	var occ_lbl: Label = _label("AVAILABLE", 8, Color(BONE, 0.55))
	occ_lbl.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	occ_row.add_child(occ_lbl)
	head.add_child(occ_panel)
	_card_occ_dots.append(dot)
	_card_occ_labels.append(occ_lbl)

	# Stars + subtitle.
	var meta: HBoxContainer = HBoxContainer.new()
	meta.add_theme_constant_override("separation", 8)
	meta.mouse_filter = Control.MOUSE_FILTER_IGNORE
	col.add_child(meta)
	var stars_lbl: Label = _label(_stars_text(difficulty), 10 if compact else 13, accent)
	stars_lbl.tooltip_text = "Difficulty %d / 5" % clampi(difficulty, 1, 5)
	meta.add_child(stars_lbl)
	if not compact:
		var sub_lbl: Label = _label(subtitle, 11, Color(BONE, 0.58))
		sub_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		sub_lbl.clip_text = true
		meta.add_child(sub_lbl)

	# Stats.
	var stats: Dictionary = data.get("stats", {}) as Dictionary
	if compact:
		var stat_row: HBoxContainer = HBoxContainer.new()
		stat_row.add_theme_constant_override("separation", 8)
		stat_row.mouse_filter = Control.MOUSE_FILTER_IGNORE
		col.add_child(stat_row)
		for stat_def: Array in [
			["damage", "stat_damage", "Damage"],
			["aoe", "stat_aoe", "AOE"],
			["mobility", "stat_mobility", "Mobility"],
			["toughness", "stat_toughness", "Toughness"],
		]:
			var stat_item: HBoxContainer = HBoxContainer.new()
			stat_item.add_theme_constant_override("separation", 4)
			stat_item.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			stat_item.tooltip_text = "%s: %d / 5" % [str(stat_def[2]), int(stats.get(str(stat_def[0]), 3))]
			stat_item.mouse_filter = Control.MOUSE_FILTER_IGNORE
			stat_item.add_child(_icon_rect(str(stat_def[1]), accent, 13))
			stat_item.add_child(_stat_bar(int(stats.get(str(stat_def[0]), 3)), accent, 4))
			stat_row.add_child(stat_item)
	else:
		var stat_col: VBoxContainer = VBoxContainer.new()
		stat_col.add_theme_constant_override("separation", 2)
		stat_col.mouse_filter = Control.MOUSE_FILTER_IGNORE
		col.add_child(stat_col)
		for stat_def: Array in [
			["damage", "stat_damage", "Damage"],
			["aoe", "stat_aoe", "AOE"],
			["mobility", "stat_mobility", "Mobility"],
			["toughness", "stat_toughness", "Toughness"],
		]:
			var stat_line: HBoxContainer = HBoxContainer.new()
			stat_line.add_theme_constant_override("separation", 5)
			stat_line.tooltip_text = "%s: %d / 5" % [str(stat_def[2]), int(stats.get(str(stat_def[0]), 3))]
			stat_line.mouse_filter = Control.MOUSE_FILTER_IGNORE
			stat_line.add_child(_icon_rect(str(stat_def[1]), accent, 15))
			var stat_lbl: Label = _label(str(stat_def[2]), 9, Color(BONE, 0.62))
			stat_lbl.custom_minimum_size.x = 56
			stat_line.add_child(stat_lbl)
			stat_line.add_child(_stat_bar(int(stats.get(str(stat_def[0]), 3)), accent, 5))
			stat_col.add_child(stat_line)

	var sep: ColorRect = ColorRect.new()
	sep.color = Color(BONE, 0.1)
	sep.custom_minimum_size = Vector2(0, 1)
	sep.mouse_filter = Control.MOUSE_FILTER_IGNORE
	col.add_child(sep)

	# Compact ability preview (first 2 keys on card; full 5-ability loadout in selected hero panel)
	var abilities: Variant = data.get("abilities", [])
	if abilities is Array:
		var shown: int = 0
		for ability: Variant in (abilities as Array):
			if ability is Dictionary:
				if compact and shown >= 2:
					break
				col.add_child(_ability_row(ability as Dictionary, accent, compact))
				shown += 1

	# Signature move line.
	var sig_prefix: String = "SIG" if compact else "SIGNATURE"
	var sig_lbl: Label = _label("%s  ·  %s" % [sig_prefix, signature], 9 if compact else 10, accent)
	sig_lbl.clip_text = true
	sig_lbl.tooltip_text = signature
	col.add_child(sig_lbl)
	return card


func _stat_bar(value: int, accent: Color, min_height: int) -> HBoxContainer:
	var row: HBoxContainer = HBoxContainer.new()
	row.add_theme_constant_override("separation", 2)
	row.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var filled: int = clampi(value, 0, 5)
	for i: int in 5:
		var seg: ColorRect = ColorRect.new()
		seg.color = accent if i < filled else Color(accent, 0.16)
		seg.custom_minimum_size = Vector2(4, min_height)
		seg.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		seg.mouse_filter = Control.MOUSE_FILTER_IGNORE
		row.add_child(seg)
	return row


func _ability_row(ability: Dictionary, accent: Color, compact: bool) -> HBoxContainer:
	var row: HBoxContainer = HBoxContainer.new()
	row.add_theme_constant_override("separation", 5 if compact else 8)
	row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var icon_id: String = str(ability.get("icon", ""))
	row.add_child(_icon_rect(icon_id, accent, 18 if compact else 24))
	var key_lbl: Label = Label.new()
	key_lbl.text = str(ability.get("key", ""))
	key_lbl.custom_minimum_size = Vector2(44, 18) if compact else Vector2(60, 22)
	key_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	key_lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	key_lbl.add_theme_font_size_override("font_size", 8 if compact else 9)
	key_lbl.add_theme_color_override("font_color", accent)
	key_lbl.add_theme_stylebox_override("normal", _flat(Color(accent, 0.12), Color(accent, 0.5), 1, 4, 2))
	key_lbl.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	key_lbl.mouse_filter = Control.MOUSE_FILTER_IGNORE
	row.add_child(key_lbl)
	if compact:
		var ab_name: Label = _label(str(ability.get("name", "")), 10, BONE)
		ab_name.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		ab_name.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		ab_name.clip_text = true
		row.tooltip_text = str(ability.get("desc", ""))
		row.add_child(ab_name)
	else:
		var text_col: VBoxContainer = VBoxContainer.new()
		text_col.add_theme_constant_override("separation", 0)
		text_col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		text_col.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var ab_name: Label = _label(str(ability.get("name", "")), 12, BONE)
		text_col.add_child(ab_name)
		var ab_desc: Label = _label(str(ability.get("desc", "")), 9, Color(BONE, 0.58))
		ab_desc.clip_text = true
		text_col.add_child(ab_desc)
		row.add_child(text_col)
	return row


func _build_actions() -> void:
	var bar: Control = _region(_squad_view, Vector4(1, 0, 1, 1), Vector4(-376, 162, -28, -24))
	var panel: PanelContainer = PanelContainer.new()
	panel.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	panel.add_theme_stylebox_override("panel", _flat(SLATE_DARK, Color(BONE, 0.16), 1, 10, 12))
	bar.add_child(panel)
	var col: VBoxContainer = VBoxContainer.new()
	col.add_theme_constant_override("separation", 8)
	panel.add_child(col)

	# Co-op Host / Join & Callsign section (visible in SQUAD_COOP)
	_coop_box = VBoxContainer.new()
	(_coop_box as VBoxContainer).add_theme_constant_override("separation", 6)
	col.add_child(_coop_box)
	_coop_box.add_child(_label("SQUAD CONNECTION", 10, AMBER))
	var name_row: HBoxContainer = HBoxContainer.new()
	name_row.add_theme_constant_override("separation", 6)
	_coop_box.add_child(name_row)
	_callsign_input = LineEdit.new()
	_callsign_input.placeholder_text = "Callsign"
	var net: NetManager = _net()
	_callsign_input.text = net.get_local_player_name() if net != null else "Pilot"
	_callsign_input.max_length = 20
	_callsign_input.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_callsign_input.text_submitted.connect(func(txt: String) -> void:
		if _net() != null:
			_net().set_player_name(txt))
	name_row.add_child(_callsign_input)
	var set_name_btn: Button = _small_button("SET", func() -> void:
		if _net() != null:
			_net().set_player_name(_callsign_input.text))
	set_name_btn.custom_minimum_size = Vector2(54, 30)
	name_row.add_child(set_name_btn)

	_addr_input = LineEdit.new()
	_addr_input.placeholder_text = "Address (127.0.0.1:7777)"
	_addr_input.text = NetManager.last_address if not NetManager.last_address.is_empty() else "127.0.0.1:7777"
	_coop_box.add_child(_addr_input)
	_pass_input = LineEdit.new()
	_pass_input.placeholder_text = "Room Password (optional)"
	_pass_input.secret = true
	_coop_box.add_child(_pass_input)

	var hj_row: HBoxContainer = HBoxContainer.new()
	hj_row.add_theme_constant_override("separation", 6)
	_coop_box.add_child(hj_row)
	var host_btn: Button = _secondary_button("HOST SQUAD", "HostSquadButton", _on_host_squad, 36, 12)
	var join_btn: Button = _secondary_button("JOIN SQUAD", "JoinSquadButton", _on_join_squad, 36, 12)
	hj_row.add_child(host_btn)
	hj_row.add_child(join_btn)
	_coop_box.add_child(_secondary_button("WALK VILLAGE", "WalkVillageButton", _on_walk_village, 32, 12))

	# Mode / Contracts
	col.add_child(_label("MODE & CONTRACTS", 10, AMBER))
	var contract_grid: GridContainer = GridContainer.new()
	contract_grid.columns = 2
	contract_grid.add_theme_constant_override("h_separation", 6)
	contract_grid.add_theme_constant_override("v_separation", 6)
	col.add_child(contract_grid)
	_contract_buttons.clear()
	for entry: Array in CONTRACT_CHOICES:
		var cid: int = int(entry[0])
		var cname: String = str(entry[1])
		var cb: Button = _small_button(cname, _on_contract_toggled.bind(cid))
		cb.custom_minimum_size = Vector2(0, 30)
		cb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		cb.set_meta("contract_id", cid)
		contract_grid.add_child(cb)
		_contract_buttons.append(cb)

	var spacer: Control = Control.new()
	spacer.size_flags_vertical = Control.SIZE_EXPAND_FILL
	spacer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	col.add_child(spacer)

	_ready_btn = _secondary_button("READY UP", "ReadyButton", _on_toggle_ready, 40, 14)
	col.add_child(_ready_btn)
	_deploy_btn = _primary_button("DEPLOY", "DeployButton", _on_deploy)
	col.add_child(_deploy_btn)
	_hint = _label("READY TO DEPLOY AS PETREL", 11, AMBER, HORIZONTAL_ALIGNMENT_CENTER)
	col.add_child(_hint)


func _on_host_squad() -> void:
	var net: NetManager = _net()
	if net == null:
		return
	_click_sound()
	if _callsign_input != null:
		net.set_player_name(_callsign_input.text)
	var pw: String = _pass_input.text if _pass_input != null else ""
	if net.host_game(NetManager.PORT, pw):
		_set_hint("HOSTING ON PORT %d" % NetManager.PORT, TEAL)
	else:
		_set_hint("COULD NOT HOST ON PORT %d" % NetManager.PORT, DANGER)
	_refresh_squad_ui()


func _on_join_squad() -> void:
	var net: NetManager = _net()
	if net == null:
		return
	_click_sound()
	if _callsign_input != null:
		net.set_player_name(_callsign_input.text)
	var addr: String = _addr_input.text.strip_edges() if _addr_input != null else "127.0.0.1:7777"
	if addr.is_empty():
		addr = "127.0.0.1:7777"
	var pw: String = _pass_input.text if _pass_input != null else ""
	net.join_game(addr, NetManager.PORT, pw)
	_set_hint("CONNECTING TO %s ..." % addr, TEAL)
	_refresh_squad_ui()


func _on_toggle_ready() -> void:
	var net: NetManager = _net()
	if net == null:
		return
	_click_sound()
	var now_ready: bool = not net.is_peer_ready(net.get_local_peer_id())
	net.set_squad_ready(now_ready)
	_refresh_squad_ui()


func _on_contract_toggled(contract_id: int) -> void:
	var net: NetManager = _net()
	if net == null or not net.is_captain():
		return
	_click_sound()
	var current: Array[int] = net.get_lobby_mutators().duplicate()
	if current.has(contract_id):
		current.erase(contract_id)
	else:
		current.append(contract_id)
	net.order("contracts", current)
	_refresh_squad_ui()


func _on_deploy() -> void:
	if _leaving or _any_overlay_open():
		return
	if not _commit_hero():
		return
	var net: NetManager = _net()
	if net != null and net.is_networked() and not net.is_captain():
		_set_hint("ONLY HOST / CAPTAIN CAN DEPLOY", DANGER)
		return
	_click_sound()
	proceed()
	if net != null:
		net.deploy_squad()


func _on_squad_state_changed(_slots: Array[Dictionary]) -> void:
	_refresh_squad_ui()


func _refresh_squad_ui() -> void:
	var net: NetManager = _net()
	var slots: Array[Dictionary] = net.get_squad_slots() if net != null else []
	var occupied_count: int = 0
	var taken_heroes: Dictionary = {}
	var local_peer: int = net.get_local_peer_id() if net != null else 1
	for i: int in _slot_panels.size():
		var slot: Dictionary = slots[i] if i < slots.size() else {"occupied": false}
		var occ: bool = bool(slot.get("occupied", false))
		var col: Color = PEER_COLORS[i % PEER_COLORS.size()]
		if occ:
			occupied_count += 1
			var h_idx: int = int(slot.get("hero", 0))
			taken_heroes[h_idx] = int(slot.get("peer_id", 0))
			var is_host_slot: bool = bool(slot.get("is_host", false))
			var is_ready_slot: bool = bool(slot.get("ready", false))
			var h_accent: Color = _hero_accent(h_idx)
			_slot_panels[i].add_theme_stylebox_override("panel", _flat(Color(0.045, 0.065, 0.095, 0.94), Color(col, 0.78), 2 if bool(slot.get("is_local", false)) else 1, 8, 8))
			_slot_strips[i].color = col
			_slot_names[i].text = str(slot.get("name", "Pilot"))
			_slot_names[i].add_theme_color_override("font_color", BONE)
			_slot_badges[i].text = "HOST" if is_host_slot else ""
			_slot_heroes[i].text = str(slot.get("hero_name", _hero_name(h_idx))).to_upper()
			_slot_heroes[i].add_theme_color_override("font_color", h_accent)
			_slot_ready_labels[i].text = "READY" if is_ready_slot else "STANDBY"
			_slot_ready_labels[i].add_theme_color_override("font_color", TEAL if is_ready_slot else Color(BONE, 0.45))
			_slot_icons[i].texture = _icon("ui_party", col, 20)
		else:
			_slot_panels[i].add_theme_stylebox_override("panel", _flat(Color(0.024, 0.035, 0.052, 0.68), Color(BONE, 0.1), 1, 8, 8))
			_slot_strips[i].color = Color(BONE, 0.12)
			_slot_names[i].text = "SLOT %d" % (i + 1)
			_slot_names[i].add_theme_color_override("font_color", Color(BONE, 0.35))
			_slot_badges[i].text = ""
			_slot_heroes[i].text = "SOLO" if _view_mode == ViewMode.SQUAD_SOLO else "OPEN SLOT"
			_slot_heroes[i].add_theme_color_override("font_color", Color(BONE, 0.28))
			_slot_ready_labels[i].text = ""
			_slot_icons[i].texture = _icon("ui_party", Color(BONE, 0.2), 20)

	# Hero picker Taken / Selected / Available states
	for i: int in _card_occ_labels.size():
		var owner_peer: int = int(taken_heroes.get(i, -1))
		var lbl: Label = _card_occ_labels[i]
		var dot: ColorRect = _card_occ_dots[i]
		if owner_peer == local_peer:
			lbl.text = "SELECTED"
			lbl.add_theme_color_override("font_color", TEAL)
			dot.color = TEAL
		elif owner_peer >= 0:
			lbl.text = "TAKEN"
			lbl.add_theme_color_override("font_color", DANGER)
			dot.color = DANGER
		else:
			var avail: bool = i < Roster.hero_count() and Roster.is_hero_ready(i)
			lbl.text = "AVAILABLE" if avail else "LOCKED"
			lbl.add_theme_color_override("font_color", Color(BONE, 0.55))
			dot.color = Color(BONE, 0.25)

	# Status, Ready, Contracts & Deploy button
	if _squad_status_label != null:
		if net != null and net.is_networked():
			var role_tag: String = "HOSTING" if net.is_host() else "CONNECTED"
			_squad_status_label.text = "%s  ·  %d / %d SQUAD" % [role_tag, occupied_count, NetManager.MAX_PLAYERS]
		else:
			_squad_status_label.text = "SOLO LOADOUT" if _view_mode == ViewMode.SQUAD_SOLO else "LOCAL SQUAD (HOST OR JOIN)"
	if _ready_btn != null and net != null:
		var local_ready: bool = net.is_peer_ready(local_peer)
		_ready_btn.text = "READY ✓" if local_ready else "READY UP"
		_paint_choice_button(_ready_btn, local_ready, TEAL)
	if _deploy_btn != null and net != null:
		var can_deploy: bool = (not net.is_networked()) or net.is_captain()
		_deploy_btn.disabled = not can_deploy
		if not can_deploy:
			_deploy_btn.text = "WAITING FOR HOST"
		elif net.is_networked():
			var rc: Dictionary = net.get_ready_counts()
			_deploy_btn.text = "DEPLOY (%d/%d READY)" % [int(rc["ready"]), int(rc["total"])]
		else:
			_deploy_btn.text = "DEPLOY"
	var active_muts: Array[int] = net.get_lobby_mutators() if net != null else []
	for cb: Button in _contract_buttons:
		var cid: int = int(cb.get_meta("contract_id", -1))
		_paint_choice_button(cb, active_muts.has(cid), AMBER)


func _primary_button(text: String, node_name: String, action: Callable) -> Button:
	var b: Button = Button.new()
	b.name = node_name
	b.text = text
	b.focus_mode = Control.FOCUS_NONE
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	b.custom_minimum_size = Vector2(0, 58)
	b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b.add_theme_font_size_override("font_size", 25)
	if GritConfig.flag("grit_palette.enabled", false):
		var accent_a: Color = GritConfig.color("ui_theme.accent_amber", Color(0.78, 0.53, 0.21))
		var txt_col: Color = GritConfig.color("ui_theme.text_primary", Color(0.92, 0.90, 0.84))
		b.add_theme_color_override("font_color", txt_col)
		b.add_theme_color_override("font_hover_color", Color.WHITE)
		b.add_theme_color_override("font_pressed_color", Color(0.95, 0.93, 0.88))
		b.add_theme_stylebox_override("normal", _flat(accent_a.darkened(0.28), accent_a.lightened(0.18), 2, 4, 10))
		b.add_theme_stylebox_override("hover", _flat(accent_a.darkened(0.14), accent_a.lightened(0.32), 2, 4, 10))
		b.add_theme_stylebox_override("pressed", _flat(accent_a.darkened(0.38), accent_a, 2, 4, 10))
	else:
		b.add_theme_color_override("font_color", Color(0.04, 0.05, 0.07))
		b.add_theme_color_override("font_hover_color", Color(0.02, 0.03, 0.04))
		b.add_theme_color_override("font_pressed_color", Color(0.02, 0.03, 0.04))
		b.add_theme_stylebox_override("normal", _flat(AMBER, Color(1.0, 0.8, 0.55), 2, 10, 10))
		b.add_theme_stylebox_override("hover", _flat(Color(1.0, 0.74, 0.4), Color(1.0, 0.9, 0.72), 2, 10, 10))
		b.add_theme_stylebox_override("pressed", _flat(Color(0.88, 0.52, 0.18), Color(1.0, 0.8, 0.55), 2, 10, 10))
	b.add_theme_stylebox_override("focus", StyleBoxEmpty.new())
	b.pressed.connect(action)
	return b


func _secondary_button(text: String, node_name: String, action: Callable, min_height: int = 42, font_size: int = 14) -> Button:
	var b: Button = Button.new()
	b.name = node_name
	b.text = text
	b.focus_mode = Control.FOCUS_NONE
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	b.custom_minimum_size = Vector2(0, min_height)
	b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b.add_theme_font_size_override("font_size", font_size)
	b.add_theme_color_override("font_color", BONE)
	b.add_theme_color_override("font_hover_color", Color.WHITE)
	b.add_theme_stylebox_override("normal", _flat(Color(0.04, 0.055, 0.08, 0.88), Color(BONE, 0.2), 1, 7, 8))
	b.add_theme_stylebox_override("hover", _flat(Color(AMBER, 0.24), AMBER, 1, 7, 8))
	b.add_theme_stylebox_override("pressed", _flat(Color(AMBER, 0.45), AMBER, 1, 7, 8))
	b.add_theme_stylebox_override("focus", StyleBoxEmpty.new())
	b.pressed.connect(action)
	return b


# --- Selection -----------------------------------------------------------------------------------

func _on_card_pressed(index: int) -> void:
	if _leaving or _any_overlay_open():
		return
	_click_sound()
	_select_hero(index, true)


func _select_hero(index: int, notify_net: bool) -> void:
	index = clampi(index, 0, maxi(0, Roster.hero_count() - 1))
	var changed: bool = index != _selected
	_selected = index
	_refresh_selection()
	if notify_net and changed:
		var net: NetManager = _net()
		if net != null and net.get_hero_pick(net.get_local_peer_id()) != index:
			if not net.choose_hero(index):
				if not Roster.is_hero_ready(index):
					_set_hint("%s IS COMING SOON" % _hero_name(index).to_upper(), Color(BONE, 0.7))
				else:
					_set_hint("%s IS IN USE BY CREW" % _hero_name(index).to_upper(), DANGER)
		_refresh_occupancy.call_deferred()


func _cycle(dir: int) -> void:
	if _any_overlay_open():
		return
	_click_sound()
	var count: int = maxi(1, Roster.hero_count())
	_select_hero((_selected + dir + count) % count, true)


func _set_hint(text: String, color: Color) -> void:
	if _hint == null:
		return
	_hint.text = text
	_hint.add_theme_color_override("font_color", color)


func _refresh_selection() -> void:
	var accent: Color = _hero_accent(_selected)
	var data: Dictionary = _card_data(_selected)
	# Cards
	for i: int in _cards.size():
		var card: Button = _cards[i]
		var card_accent: Color = _card_accents[i] if i < _card_accents.size() else _hero_accent(i)
		var selected: bool = i == _selected
		card.add_theme_stylebox_override("normal", _card_style(card_accent, selected, false))
		card.add_theme_stylebox_override("hover", _card_style(card_accent, selected, true))
		card.add_theme_stylebox_override("pressed", _card_style(card_accent, true, true))
		card.add_theme_stylebox_override("focus", StyleBoxEmpty.new())
		if i < _card_strips.size():
			_card_strips[i].color = card_accent if selected else Color(card_accent, 0.38)
		card.modulate = Color(1, 1, 1, 1.0 if selected else 0.88)
	# Preview card
	_preview_panel.add_theme_stylebox_override("panel", _flat(SLATE_DARK, Color(accent, 0.85), 2, 10, 10))
	_accent_strip.color = accent
	var name_text: String = str(data.get("name", _hero_name(_selected)))
	_p_name.text = name_text
	_p_sub.text = str(data.get("subtitle", ""))
	_p_role.text = str(data.get("role", "HERO")).to_upper()
	_p_role.add_theme_color_override("font_color", accent)
	_p_stars.text = _stars_text(int(data.get("difficulty", 2)))
	_p_stars.add_theme_color_override("font_color", accent)
	_p_hint.text = "DIFFICULTY %d / 5" % clampi(int(data.get("difficulty", 2)), 1, 5)
	_p_sig.text = "SIGNATURE  ·  %s" % str(data.get("signature", ""))
	_p_sig.tooltip_text = str(data.get("signature", ""))
	if _preview_abilities != null:
		for child: Node in _preview_abilities.get_children():
			child.queue_free()
		var abilities: Variant = data.get("abilities", [])
		if abilities is Array:
			for ab: Variant in (abilities as Array):
				if ab is Dictionary:
					_preview_abilities.add_child(_ability_row(ab as Dictionary, accent, true))
	if _home_hero_label != null:
		_home_hero_label.text = "ACTIVE UNIT  ·  %s  (%s)" % [name_text.to_upper(), str(data.get("role", "HERO")).to_upper()]
	_set_hint("READY TO DEPLOY AS %s" % name_text.to_upper(), accent)
	_refresh_squad_ui()


## Bold lead + dim descriptor on one line.
func _rich_line(text: String) -> String:
	var dim_hex: String = Color(BONE, 0.68).to_html(false)
	var dash: PackedStringArray = text.split("—")
	if dash.size() >= 2:
		return "[b]%s[/b]  [color=#%s]— %s[/color]" % [dash[0].strip_edges(), dim_hex, dash[1].strip_edges()]
	var colon_at: int = text.find(": ")
	if colon_at > 0:
		return "[b]%s[/b]  [color=#%s]%s[/color]" % [text.substr(0, colon_at), dim_hex, text.substr(colon_at + 1).strip_edges()]
	return "[b]%s[/b]" % text


func _card_style(accent: Color, selected: bool, hover: bool) -> StyleBoxFlat:
	var bg: Color = Color(0.045, 0.062, 0.09, 0.92)
	var border: Color = Color(BONE, 0.2)
	var width: int = 1
	if selected:
		bg = Color(0.075, 0.1, 0.14, 0.97)
		border = accent
		width = 3
	elif hover:
		bg = Color(0.06, 0.08, 0.115, 0.95)
		border = Color(accent, 0.75)
		width = 2
	var box: StyleBoxFlat = _flat(bg, border, width, 10, 6)
	if selected:
		box.shadow_color = Color(accent, 0.35)
		box.shadow_size = 10
	return box


# --- Party roster / occupancy --------------------------------------------------------------------

func _party_state() -> Dictionary:
	var net: NetManager = _net()
	var peers: Array[int] = []
	if net != null:
		var raw: Variant = net.get("_heroes")
		if raw is Dictionary:
			for key: Variant in (raw as Dictionary).keys():
				peers.append(int(key))
	var local: int = net.get_local_peer_id() if net != null else 1
	if peers.is_empty() and net != null and not NetManager.is_dedicated():
		peers.append(local)
	peers.sort()
	var colors: Dictionary = {}
	for i: int in peers.size():
		colors[peers[i]] = PEER_COLORS[i % PEER_COLORS.size()]
	var occupants: Dictionary = {}
	for peer_id: int in peers:
		var pick: int = net.get_hero_pick(peer_id) if net != null else 0
		if not occupants.has(pick):
			occupants[pick] = peer_id
	var count: int = maxi(1, net.get_peer_count()) if net != null else 1
	count = maxi(count, peers.size())
	return {"count": count, "occupants": occupants, "colors": colors, "local": local}


func _refresh_occupancy() -> void:
	_refresh_squad_ui()


# --- Continue / save summary ---------------------------------------------------------------------

func _beaten_count(rules: Dictionary) -> int:
	var beaten: Variant = rules.get("beaten", [])
	if beaten is Array:
		return (beaten as Array).size()
	return 0


func _hero_from_data(data: Dictionary) -> String:
	var chars_variant: Variant = data.get("characters", {})
	if chars_variant is Dictionary:
		var chars: Dictionary = chars_variant as Dictionary
		for token: Variant in chars.keys():
			var who: Variant = chars[token]
			if who is Dictionary:
				var idx: int = clampi(int((who as Dictionary).get("hero", 0)), 0, maxi(0, Roster.hero_count() - 1))
				return Roster.hero_kit(idx).display_name
	return ""


func _short_time(elapsed_s: float) -> String:
	var mins: int = int(elapsed_s / 60.0)
	if mins >= 60:
		return "%dh %02dm" % [mins / 60, mins % 60]
	return "%dm" % mins


func _continue_info() -> Dictionary:
	var best_slot: Dictionary = {}
	for entry: Dictionary in RunSave.list_local_slots():
		if bool(entry.get("exists", false)) and str(entry.get("status", "")) == "ok":
			if best_slot.is_empty() or int(entry.get("saved_at", 0)) >= int(best_slot.get("saved_at", 0)):
				best_slot = entry
	var legacy: Dictionary = {}
	var legacy_saved: Dictionary = RunSave.read()
	if str(legacy_saved.get("status", "")) == "ok":
		var ldata: Dictionary = legacy_saved.get("data", {}) as Dictionary
		legacy = {"saved_at": int(ldata.get("saved_at", 0)), "data": ldata}
	var slot_time: int = int(best_slot.get("saved_at", 0)) if not best_slot.is_empty() else -1
	var legacy_time: int = int(legacy.get("saved_at", 0)) if not legacy.is_empty() else -1
	if not best_slot.is_empty() and slot_time >= legacy_time:
		var slot: int = int(best_slot.get("slot", 1))
		var slot_saved: Dictionary = RunSave.read_local_slot(slot)
		var sdata: Dictionary = slot_saved.get("data", {}) as Dictionary if str(slot_saved.get("status", "")) == "ok" else {}
		var rules: Dictionary = sdata.get("rules", {}) as Dictionary
		var hero: String = str(best_slot.get("hero", ""))
		if hero.is_empty():
			hero = _hero_from_data(sdata)
		return {
			"kind": "slot",
			"slot": slot,
			"hero": hero if not hero.is_empty() else "Solo",
			"bosses": _beaten_count(rules),
			"time": _short_time(float(rules.get("elapsed_s", 0.0))),
			"saved_at": slot_time,
		}
	if not legacy.is_empty():
		var ldata2: Dictionary = legacy.get("data", {}) as Dictionary
		var lrules: Dictionary = ldata2.get("rules", {}) as Dictionary
		var lhero: String = str(ldata2.get("hero_name", ""))
		if lhero.is_empty():
			lhero = _hero_from_data(ldata2)
		return {
			"kind": "legacy",
			"slot": 0,
			"hero": lhero if not lhero.is_empty() else "Host",
			"bosses": _beaten_count(lrules),
			"time": _short_time(float(lrules.get("elapsed_s", 0.0))),
			"saved_at": legacy_time,
		}
	return {}


func _refresh_menu_buttons() -> void:
	if _continue_btn == null:
		return
	var info: Dictionary = _continue_info()
	_continue_btn.visible = not info.is_empty()
	if not info.is_empty():
		_continue_btn.text = "CONTINUE\n%s  ·  %d / 8 BOSSES  ·  %s" % [str(info.get("hero", "")).to_upper(), int(info.get("bosses", 0)), str(info.get("time", ""))]


# --- Actions -------------------------------------------------------------------------------------

func _click_sound() -> void:
	if DisplayServer.get_name() == "headless":
		return
	VfxManager.sound("build_snap", Vector3.ZERO)


func _any_overlay_open() -> bool:
	if _saves_overlay != null and is_instance_valid(_saves_overlay) and _saves_overlay.visible:
		return true
	if _stats_overlay != null and is_instance_valid(_stats_overlay) and _stats_overlay.visible:
		return true
	if _settings_overlay != null and is_instance_valid(_settings_overlay) and _settings_overlay.visible:
		return true
	return false


func _commit_hero() -> bool:
	var net: NetManager = _net()
	if net == null:
		return true
	var pick: int = net.get_hero_pick(net.get_local_peer_id())
	if pick == _selected:
		return true
	if net.choose_hero(_selected):
		return true
	if not Roster.is_hero_ready(_selected):
		_set_hint("%s IS COMING SOON" % _hero_name(_selected).to_upper(), Color(BONE, 0.7))
	else:
		_set_hint("%s IS IN USE BY CREW — PICK ANOTHER" % _hero_name(_selected).to_upper(), DANGER)
	return false


func _on_continue() -> void:
	if _leaving or _any_overlay_open():
		return
	var info: Dictionary = _continue_info()
	if info.is_empty():
		_refresh_menu_buttons()
		return
	_click_sound()
	var net: NetManager = _net()
	if net == null:
		return
	if str(info.get("kind", "")) == "slot":
		var slot: int = int(info.get("slot", 1))
		if net.load_local_slot(slot):
			proceed()
		else:
			_set_hint("COULD NOT LOAD SLOT %d" % slot, DANGER)
	else:
		if net.resume_run():
			proceed()
		else:
			_set_hint("COULD NOT LOAD HOST SAVE", DANGER)


func _on_new_run() -> void:
	if _leaving or _any_overlay_open():
		return
	if not _commit_hero():
		return
	_click_sound()
	var net: NetManager = _net()
	proceed()
	if net != null:
		net.launch_run()


func _on_walk_village() -> void:
	if _leaving or _any_overlay_open():
		return
	_click_sound()
	proceed()


func _enter_sandbox() -> void:
	if _leaving or _any_overlay_open():
		return
	_click_sound()
	var main: Node = get_tree().current_scene
	if main != null and main.has_method("enter_sandbox"):
		main.call("enter_sandbox")
	proceed()


func _on_quit() -> void:
	if _leaving or _any_overlay_open():
		return
	_click_sound()
	get_tree().quit()


# --- Save browser overlay ------------------------------------------------------------------------

func _open_load_game() -> void:
	if _leaving or _any_overlay_open():
		return
	_click_sound()
	_dismiss_stats()
	_dismiss_settings()
	if not ResourceLoader.exists(SAVE_PANEL_PATH):
		_set_hint("SAVE BROWSER UNAVAILABLE", DANGER)
		return
	var script: Script = load(SAVE_PANEL_PATH) as Script
	if script == null:
		return
	var panel: Control = script.new() as Control
	if panel == null:
		return
	_saves_overlay = Control.new()
	_saves_overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_saves_overlay.mouse_filter = Control.MOUSE_FILTER_STOP
	_ui.add_child(_saves_overlay)
	var dim: ColorRect = ColorRect.new()
	dim.color = Color(0.008, 0.015, 0.026, 0.82)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	dim.mouse_filter = Control.MOUSE_FILTER_STOP
	_saves_overlay.add_child(dim)
	var middle: CenterContainer = CenterContainer.new()
	middle.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	middle.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_saves_overlay.add_child(middle)
	panel.custom_minimum_size = Vector2(1080, 700)
	middle.add_child(panel)
	panel.connect("closed", _on_save_panel_closed)
	panel.connect("slot_loaded", _on_save_panel_loaded)
	if panel.has_method("open_for_lobby"):
		panel.call("open_for_lobby")


func _dismiss_saves() -> void:
	if _saves_overlay != null and is_instance_valid(_saves_overlay):
		_saves_overlay.visible = false
		_saves_overlay.queue_free()
	_saves_overlay = null


func _on_save_panel_closed() -> void:
	_dismiss_saves()
	_refresh_menu_buttons()


func _on_save_panel_loaded(_slot: int) -> void:
	_dismiss_saves()
	_refresh_menu_buttons()
	if not _leaving:
		proceed()


# --- Stats overlay -------------------------------------------------------------------------------

func _make_overlay(title: String, width: float, close_action: Callable) -> Array:
	var overlay: Control = Control.new()
	overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	overlay.mouse_filter = Control.MOUSE_FILTER_STOP
	_ui.add_child(overlay)
	var dim: ColorRect = ColorRect.new()
	dim.color = Color(0.008, 0.015, 0.026, 0.84)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	dim.mouse_filter = Control.MOUSE_FILTER_STOP
	overlay.add_child(dim)
	var middle: CenterContainer = CenterContainer.new()
	middle.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	middle.mouse_filter = Control.MOUSE_FILTER_IGNORE
	overlay.add_child(middle)
	var panel: PanelContainer = PanelContainer.new()
	panel.custom_minimum_size = Vector2(width, 0)
	panel.add_theme_stylebox_override("panel", _flat(SLATE_DARK, Color(AMBER, 0.65), 2, 10, 20))
	middle.add_child(panel)
	var col: VBoxContainer = VBoxContainer.new()
	col.add_theme_constant_override("separation", 12)
	panel.add_child(col)
	var head: HBoxContainer = HBoxContainer.new()
	head.add_theme_constant_override("separation", 12)
	col.add_child(head)
	var title_lbl: Label = _label(title, 23, BONE)
	title_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	head.add_child(title_lbl)
	var close_btn: Button = _small_button("CLOSE", close_action)
	head.add_child(close_btn)
	return [overlay, col]


func _small_button(text: String, action: Callable) -> Button:
	var b: Button = Button.new()
	b.text = text
	b.focus_mode = Control.FOCUS_NONE
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	b.custom_minimum_size = Vector2(96, 32)
	b.add_theme_font_size_override("font_size", 12)
	b.add_theme_color_override("font_color", BONE)
	b.add_theme_color_override("font_hover_color", Color.WHITE)
	b.add_theme_color_override("font_disabled_color", Color(BONE, 0.3))
	b.add_theme_stylebox_override("normal", _flat(Color(0.05, 0.07, 0.1, 0.9), Color(BONE, 0.22), 1, 6, 6))
	b.add_theme_stylebox_override("hover", _flat(Color(AMBER, 0.24), AMBER, 1, 6, 6))
	b.add_theme_stylebox_override("pressed", _flat(Color(AMBER, 0.45), AMBER, 1, 6, 6))
	b.add_theme_stylebox_override("disabled", _flat(Color(0.04, 0.05, 0.07, 0.7), Color(BONE, 0.08), 1, 6, 6))
	b.add_theme_stylebox_override("focus", StyleBoxEmpty.new())
	b.pressed.connect(action)
	return b


func _toggle_stats() -> void:
	if _leaving:
		return
	if _stats_overlay != null and is_instance_valid(_stats_overlay) and _stats_overlay.visible:
		_close_stats_pressed()
		return
	_click_sound()
	_dismiss_settings()
	_build_stats_overlay()


func _close_stats_pressed() -> void:
	_click_sound()
	_dismiss_stats()


func _dismiss_stats() -> void:
	if _stats_overlay != null and is_instance_valid(_stats_overlay):
		_stats_overlay.visible = false
		_stats_overlay.queue_free()
	_stats_overlay = null


func _num_text(value: float) -> String:
	if absf(value - roundf(value)) < 0.05:
		return str(int(roundf(value)))
	return "%.1f" % value


func _stat_tile(icon_id: String, label_text: String, value_text: String, tint: Color) -> PanelContainer:
	var tile: PanelContainer = PanelContainer.new()
	tile.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	tile.mouse_filter = Control.MOUSE_FILTER_IGNORE
	tile.add_theme_stylebox_override("panel", _flat(Color(1, 1, 1, 0.045), Color(BONE, 0.12), 1, 8, 10))
	var row: HBoxContainer = HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	tile.add_child(row)
	row.add_child(_icon_rect(icon_id, tint, 32))
	var col: VBoxContainer = VBoxContainer.new()
	col.add_theme_constant_override("separation", 0)
	col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	col.mouse_filter = Control.MOUSE_FILTER_IGNORE
	row.add_child(col)
	col.add_child(_label(label_text.to_upper(), 9, Color(BONE, 0.56)))
	col.add_child(_label(value_text, 20, BONE))
	return tile


func _build_stats_overlay() -> void:
	var made: Array = _make_overlay("PROFILE & LIFETIME STATS", 760, _close_stats_pressed)
	_stats_overlay = made[0] as Control
	var col: VBoxContainer = made[1] as VBoxContainer
	var net: NetManager = _net()
	var profile: ProfileStore = net.get_profile_store() if net != null else null
	var stats: Dictionary = profile.lifetime_stats if profile != null else {}
	var victories: float = float(stats.get("victories", 0.0))
	var kills: float = float(stats.get("kills", 0.0))
	var launches: float = float(stats.get("friendly_launches", stats.get("friendly_fire_incidents", 0.0)))
	var runs: float = float(stats.get("runs", 0.0))
	var badges: Array[int] = []
	if profile != null:
		badges = profile.get_unlocked_badges()
	var grid: GridContainer = GridContainer.new()
	grid.columns = 3
	grid.add_theme_constant_override("h_separation", 8)
	grid.add_theme_constant_override("v_separation", 8)
	col.add_child(grid)
	grid.add_child(_stat_tile("map_boss_beaten", "Victories", _num_text(victories), TEAL))
	grid.add_child(_stat_tile("ui_skull", "Kills", _num_text(kills), AMBER))
	grid.add_child(_stat_tile("map_plane", "Friendly Launches", _num_text(launches), CYAN))
	grid.add_child(_stat_tile("ui_play", "Runs Started", _num_text(runs), AMBER))
	grid.add_child(_stat_tile("ui_aether", "Badges Unlocked", "%d / %d" % [badges.size(), BADGE_NAMES.size()], TEAL))
	var sep: ColorRect = ColorRect.new()
	sep.color = Color(BONE, 0.12)
	sep.custom_minimum_size = Vector2(0, 1)
	sep.mouse_filter = Control.MOUSE_FILTER_IGNORE
	col.add_child(sep)
	col.add_child(_label("BADGES  ·  %d UNLOCKED" % badges.size(), 11, AMBER))
	if badges.is_empty():
		col.add_child(_label("No badges unlocked yet. The village is watching.", 12, Color(BONE, 0.55)))
	else:
		var badge_names: PackedStringArray = PackedStringArray()
		for id: int in badges:
			if id >= 0 and id < BADGE_NAMES.size():
				badge_names.append(BADGE_NAMES[id])
			else:
				badge_names.append("Badge %d" % id)
		var badge_lbl: Label = _label(", ".join(badge_names), 12, Color(BONE, 0.82))
		badge_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		col.add_child(badge_lbl)
	col.add_child(_label("WALL OF SHAME", 11, AMBER))
	var wall: Dictionary = profile.get_last_wall_of_shame() if profile != null else {}
	if wall.is_empty():
		col.add_child(_label("No friendly launches recorded yet.", 12, Color(BONE, 0.55)))
	else:
		var culprit: String = str(wall.get("culprit_name", "?"))
		var victim: String = str(wall.get("victim_name", "?"))
		var dist: float = float(wall.get("launch_distance_m", 0.0))
		var speed: float = float(wall.get("impact_speed_mps", 0.0))
		var line: String = "%s  >  %s    %.1f m at %.0f m/s" % [culprit, victim, dist, speed]
		col.add_child(_label(line, 15, BONE))
		var roast: String = str(wall.get("jarvis_roast", ""))
		if not roast.is_empty():
			var roast_lbl: Label = _label(roast, 11, Color(BONE, 0.66))
			roast_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			col.add_child(roast_lbl)


# --- Settings overlay ----------------------------------------------------------------------------

func _toggle_settings() -> void:
	if _leaving:
		return
	if _settings_overlay != null and is_instance_valid(_settings_overlay) and _settings_overlay.visible:
		_close_settings_pressed()
		return
	_click_sound()
	_dismiss_stats()
	_build_settings_overlay()


func _close_settings_pressed() -> void:
	_click_sound()
	_dismiss_settings()


func _dismiss_settings() -> void:
	if _settings_overlay != null and is_instance_valid(_settings_overlay):
		_settings_overlay.visible = false
		_settings_overlay.queue_free()
	_settings_overlay = null
	_quality_buttons.clear()
	_comic_btn = null
	_hud_btn = null
	_still_btn = null
	_fullscreen_btn = null
	_audio_label = null
	_audio_slider = null


func _paint_choice_button(button: Button, active: bool, accent: Color) -> void:
	if button == null:
		return
	var normal: StyleBoxFlat = _flat(Color(accent, 0.26) if active else Color(0.05, 0.07, 0.1, 0.9), accent if active else Color(BONE, 0.22), 1, 6, 6)
	button.add_theme_stylebox_override("normal", normal)
	button.add_theme_stylebox_override("hover", _flat(Color(accent, 0.34) if active else Color(AMBER, 0.2), accent if active else AMBER, 1, 6, 6))
	button.add_theme_stylebox_override("pressed", _flat(Color(accent, 0.45), accent, 1, 6, 6))
	button.add_theme_color_override("font_color", accent if active else BONE)
	button.add_theme_color_override("font_hover_color", Color.WHITE if not active else accent.lightened(0.25))


func _refresh_quality_buttons() -> void:
	var level: int = Quality.get_level()
	for i: int in _quality_buttons.size():
		_paint_choice_button(_quality_buttons[i], i == level, AMBER)


func _on_quality_pressed(level: int) -> void:
	_click_sound()
	Quality.set_level(level, get_tree())
	_refresh_quality_buttons()


func _on_comic_pressed() -> void:
	_click_sound()
	ComicWords.set_enabled(not ComicWords.is_enabled())
	if _comic_btn != null:
		_comic_btn.text = "COMIC WORDS: %s" % ("ON" if ComicWords.is_enabled() else "OFF")
		_paint_choice_button(_comic_btn, ComicWords.is_enabled(), TEAL)


func _on_hud_pressed() -> void:
	_click_sound()
	HudPrefs.set_hud_intensity((HudPrefs.hud_intensity() + 1) % HudPrefs.LEVEL_NAMES.size())
	if _hud_btn != null:
		_hud_btn.text = "VISOR: %s" % HudPrefs.LEVEL_NAMES[HudPrefs.hud_intensity()]


func _on_still_pressed() -> void:
	_click_sound()
	HudPrefs.set_reduce_motion(not HudPrefs.reduce_motion())
	if _still_btn != null:
		_still_btn.text = "REDUCE MOTION: %s" % ("ON" if HudPrefs.reduce_motion() else "OFF")
		_paint_choice_button(_still_btn, HudPrefs.reduce_motion(), TEAL)


func _is_fullscreen() -> bool:
	if DisplayServer.get_name() == "headless":
		return false
	var mode: int = DisplayServer.window_get_mode()
	return mode == DisplayServer.WINDOW_MODE_FULLSCREEN or mode == DisplayServer.WINDOW_MODE_EXCLUSIVE_FULLSCREEN


func _on_fullscreen_pressed() -> void:
	_click_sound()
	if DisplayServer.get_name() == "headless":
		return
	var on: bool = not _is_fullscreen()
	DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_FULLSCREEN if on else DisplayServer.WINDOW_MODE_WINDOWED)
	if _fullscreen_btn != null:
		_fullscreen_btn.text = "FULLSCREEN: %s" % ("ON" if on else "OFF")
		_paint_choice_button(_fullscreen_btn, on, TEAL)


func _master_bus() -> int:
	return AudioServer.get_bus_index("Master")


func _master_db() -> float:
	var bus: int = _master_bus()
	if bus < 0:
		return 0.0
	return AudioServer.get_bus_volume_db(bus)


func _on_master_changed(value: float) -> void:
	var bus: int = _master_bus()
	if bus >= 0:
		AudioServer.set_bus_volume_db(bus, value)
	if _audio_label != null:
		_audio_label.text = "%d dB" % roundi(value)


func _build_settings_overlay() -> void:
	var made: Array = _make_overlay("SETTINGS", 620, _close_settings_pressed)
	_settings_overlay = made[0] as Control
	var col: VBoxContainer = made[1] as VBoxContainer
	col.add_child(_label("GRAPHICS QUALITY", 11, AMBER))
	var qrow: HBoxContainer = HBoxContainer.new()
	qrow.add_theme_constant_override("separation", 8)
	col.add_child(qrow)
	_quality_buttons.clear()
	for level: int in Quality.NAMES.size():
		var qb: Button = _small_button(Quality.NAMES[level].to_upper(), _on_quality_pressed.bind(level))
		qb.custom_minimum_size = Vector2(0, 36)
		qb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		qrow.add_child(qb)
		_quality_buttons.append(qb)
	_refresh_quality_buttons()
	var sep1: ColorRect = ColorRect.new()
	sep1.color = Color(BONE, 0.12)
	sep1.custom_minimum_size = Vector2(0, 1)
	sep1.mouse_filter = Control.MOUSE_FILTER_IGNORE
	col.add_child(sep1)
	_comic_btn = _small_button("COMIC WORDS: %s" % ("ON" if ComicWords.is_enabled() else "OFF"), _on_comic_pressed)
	_comic_btn.custom_minimum_size = Vector2(0, 38)
	_comic_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_paint_choice_button(_comic_btn, ComicWords.is_enabled(), TEAL)
	col.add_child(_comic_btn)
	_hud_btn = _small_button("VISOR: %s" % HudPrefs.LEVEL_NAMES[HudPrefs.hud_intensity()], _on_hud_pressed)
	_still_btn = _small_button("REDUCE MOTION: %s" % ("ON" if HudPrefs.reduce_motion() else "OFF"), _on_still_pressed)
	for button: Button in [_hud_btn, _still_btn]:
		button.custom_minimum_size = Vector2(0, 38)
		button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		col.add_child(button)
	_paint_choice_button(_hud_btn, true, TEAL)
	_paint_choice_button(_still_btn, HudPrefs.reduce_motion(), TEAL)
	_fullscreen_btn = _small_button("FULLSCREEN: %s" % ("ON" if _is_fullscreen() else "OFF"), _on_fullscreen_pressed)
	_fullscreen_btn.custom_minimum_size = Vector2(0, 38)
	_fullscreen_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_paint_choice_button(_fullscreen_btn, _is_fullscreen(), TEAL)
	col.add_child(_fullscreen_btn)
	var sep2: ColorRect = ColorRect.new()
	sep2.color = Color(BONE, 0.12)
	sep2.custom_minimum_size = Vector2(0, 1)
	sep2.mouse_filter = Control.MOUSE_FILTER_IGNORE
	col.add_child(sep2)
	var audio_head: HBoxContainer = HBoxContainer.new()
	audio_head.add_theme_constant_override("separation", 8)
	col.add_child(audio_head)
	var audio_title: Label = _label("MASTER AUDIO", 11, AMBER)
	audio_title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	audio_head.add_child(audio_title)
	var current_db: float = clampf(_master_db(), -40.0, 0.0)
	_audio_label = _label("%d dB" % roundi(current_db), 12, TEAL)
	audio_head.add_child(_audio_label)
	_audio_slider = HSlider.new()
	_audio_slider.min_value = -40.0
	_audio_slider.max_value = 0.0
	_audio_slider.step = 1.0
	_audio_slider.value = current_db
	_audio_slider.custom_minimum_size = Vector2(0, 22)
	_audio_slider.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_audio_slider.value_changed.connect(_on_master_changed)
	col.add_child(_audio_slider)


# --- Process & handover --------------------------------------------------------------------------

func _ensure_cursor() -> void:
	if DisplayServer.get_name() != "headless" and Input.mouse_mode != Input.MOUSE_MODE_VISIBLE:
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE


func _process(delta: float) -> void:
	_time += delta
	if not _leaving:
		_ensure_cursor()
		_follow_camera(delta)
		_occ_clock += delta
		if _occ_clock >= 0.4:
			_occ_clock = 0.0
			_refresh_occupancy()
		return
	var total: float = UiMotion.num("title_handover_s", 1.1)
	_leave_t = minf(1.0, _leave_t + delta / maxf(0.05, total))
	var net: NetManager = _net()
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


## Start the camera hand-over to the local hero; the HUD and the stage stay up until the glide ends.
func proceed() -> void:
	if _leaving:
		return
	_leaving = true
	_from = _camera.global_transform
	_from_fov = _camera.fov
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	if _ui != null:
		_ui.create_tween().tween_property(_ui, "modulate:a", 0.0, 0.3)


func _input(event: InputEvent) -> void:
	if _leaving:
		return
	var key: InputEventKey = event as InputEventKey
	if key == null or not key.pressed or key.echo:
		return
	if _saves_overlay != null and is_instance_valid(_saves_overlay) and _saves_overlay.visible:
		if key.keycode == KEY_ESCAPE:
			get_viewport().set_input_as_handled()
			_dismiss_saves()
			_refresh_menu_buttons()
		return
	if _stats_overlay != null and is_instance_valid(_stats_overlay) and _stats_overlay.visible:
		if key.keycode == KEY_ESCAPE:
			get_viewport().set_input_as_handled()
			_close_stats_pressed()
		return
	if _settings_overlay != null and is_instance_valid(_settings_overlay) and _settings_overlay.visible:
		if key.keycode == KEY_ESCAPE:
			get_viewport().set_input_as_handled()
			_close_settings_pressed()
		return
	match key.keycode:
		KEY_ENTER, KEY_KP_ENTER:
			get_viewport().set_input_as_handled()
			_on_new_run()
		KEY_LEFT, KEY_A:
			get_viewport().set_input_as_handled()
			_cycle(-1)
		KEY_RIGHT, KEY_D:
			get_viewport().set_input_as_handled()
			_cycle(1)
		KEY_1, KEY_2, KEY_3, KEY_4, KEY_5, KEY_6:
			var slot: int = int(key.keycode) - int(KEY_1)
			if slot < Roster.hero_count():
				get_viewport().set_input_as_handled()
				_click_sound()
				_select_hero(slot, true)
		KEY_ESCAPE:
			get_viewport().set_input_as_handled()
		_:
			pass

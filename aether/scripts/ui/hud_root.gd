class_name HudRoot
extends Control

## Everything on screen except the hand-drawn visor: prompts, companion lines, ticker, banner, the village locker
## menu, augment cards, the command uplink and the summary. Also owns the mouse mode.

const BONE: Color = VisorOverlay.BONE
const AMBER: Color = VisorOverlay.AMBER
const TEAL: Color = VisorOverlay.TEAL
const AUGMENTS: Array[Array] = [
	["Twin-Linked Missiles", "Twelve locks instead of six."],
	["Deep Magazine", "Petrel's salvo carries two more missiles; slams pull foes in."],
	["Napalm Wake", "Boosting leaves fire behind you."],
	["Kinetic Absorber", "Hits you soak come back as charge."],
	["Meteor Thrusters", "Slams land wider and harder."],
	["Drone Swarm", "Small friends that shoot."],
	["Ricochet Storm-Hammer", "A thrown maul hops to four more foes."],
	["Static Vortex", "Gliding drags foes in and shocks them."],
	["Meteor Anvil", "Crater slams double, then hit again."],
	["Symbiote Webs", "Impact webs spread and feed you."],
	["Triple Tether", "The slingshot lands like a wrecking ball."],
	["Rescue Slingshot", "Yanks downed crew from any angle and helps them up."],
]
const CONTRACTS: Array[String] = [
	"Pinball Chaos (+10%): double knockback",
	"Orbital Low-G (+10%): light gravity",
	"Rapid Collapse (+30%): start at 50% stability",
	"Glass Cannon (+30%): all damage up",
	"Brutality (+40%): half village HP, double death cost",
	"Double Feature (+40%): two titans"
]
const BADGES: Array[String] = ["Ascended Slayer", "Last Stand Clutch", "Untouched Village", "Fastball Special", "Friendly Fire Menace", "Iced Out", "Sky Carrier", "Last Hero Standing", "Overclock Master"]
const ORDERS: Array[String] = ["Fire turret", "Paint target", "Orbital barrage", "Pilot Halyard"]
const IMPORTANT_TOAST_CATS: Array[String] = ["alert", "boss", "critical", "downed"]

var _visor: VisorOverlay
var _font: SystemFont
var _phase: int = GameTypes.GamePhase.LOBBY_DANGER_ROOM
var _toasts: VBoxContainer
var _ticker: VBoxContainer
var _prompt: Label
var _banner: Control
var _banner_title: Label
var _banner_sub: Label
var _menu: Control
var _augments: Control
var _augment_row: HBoxContainer
var _uplink: Control
var _uplink_info: Label
var _uplink_buttons: Array[Button] = []
var _summary: Control
var _summary_text: RichTextLabel
var _order: int = -1
var _piloting: bool = false
var _stop_id: int = 0
var _trace: Dictionary = {}
var _run_badges: Array[String] = []
var _highlights: Array[String] = []
var _victory: bool = false
var _mutator_picks: Array[int] = []
var _aether_earned: int = 0
var _address: LineEdit
var _password: LineEdit
var _save_box: Control
var _save_about: Label
var _save_resume: Button
var _menu_aether: Label
var _contract_mult_label: Label
var _boss_active: bool = false
var _map: WorldMapOverlay
var _recap: RecapCard
var _title_screen: TitleScreen
var _reports: ReportCards
var _ledger: CookedLedger
var _pause_menu: Control
var _pause_title: Label
var _pause_sub: Label
var _pause_slots_btn: Button
var _pause_quit_btn: Button
var _slots_box: Control
var _slots_panel: PanelContainer
var _ult_alert: PanelContainer
var _ult_alert_label: Label
var _ult_ready: bool = false
## A thin draining bar for a short personal surge (Odinforce). Hidden the rest of the time.
var _surge: VBoxContainer
var _surge_bar: ProgressBar
var _surge_label: Label
var _hud_time: float = 0.0
var _last_cards: Array = []
## Seconds until the cards go up on the summary: long enough for the final ones to arrive.
var _cards_in: float = -1.0
var _static: RandomNumberGenerator = RandomNumberGenerator.new()


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_font = SystemFont.new()
	_font.font_names = PackedStringArray(["Bahnschrift", "DIN Alternate", "Barlow", "Segoe UI", "sans-serif"])
	theme = _make_theme()
	_visor = VisorOverlay.new()
	_visor.font = _font
	add_child(_visor)
	_build_feed()
	_build_banner()
	_build_menu()
	_build_augments()
	_build_save_box()
	_build_uplink()
	_build_summary()
	_build_ultimate_alert()
	_build_surge()
	_build_pause()
	_build_slots()
	_map = WorldMapOverlay.new()
	_map.name = "WorldMapOverlay"
	_map.add_to_group("world_map")
	add_child(_map)
	_recap = RecapCard.new()
	_recap.name = "RecapCard"
	add_child(_recap)
	var words: ComicWords = ComicWords.new()
	words.name = "ComicWords"
	add_child(words)
	_connect_events()
	UiMotion.buttons(self)
	if TitleScreen.wanted(get_tree()):
		show_title()
	_refresh_mouse()


## The title over the village; the rest of the HUD waits until it is gone.
func show_title() -> TitleScreen:
	var hidden: Array[CanvasItem] = []
	for child: Node in get_children():
		if child is CanvasItem and child != _map:
			hidden.append(child as CanvasItem)
			(child as CanvasItem).modulate.a = 0.0
	_title_screen = TitleScreen.new()
	_title_screen.finished.connect(func() -> void:
		_title_screen = null
		for item: CanvasItem in hidden:
			if is_instance_valid(item) and item != _banner:
				create_tween().tween_property(item, "modulate:a", 1.0, 0.3)
		_refresh_mouse())
	add_child(_title_screen)
	_refresh_mouse()
	return _title_screen


# --- Widgets -------------------------------------------------------------------------------------

func _flat(color: Color, border: Color = Color.TRANSPARENT, pad: float = 12.0) -> StyleBoxFlat:
	var box: StyleBoxFlat = StyleBoxFlat.new()
	box.bg_color = color
	box.border_color = border
	box.set_border_width_all(1 if border.a > 0.0 else 0)
	box.set_corner_radius_all(3)
	box.set_content_margin_all(pad)
	return box


func _make_theme() -> Theme:
	var t: Theme = Theme.new()
	t.default_font = _font
	t.default_font_size = 16
	t.set_color("font_color", "Label", BONE)
	t.set_color("default_color", "RichTextLabel", BONE)
	t.set_stylebox("panel", "PanelContainer", _flat(Color(0.025, 0.045, 0.07, 0.92), Color(BONE, 0.14), 26.0))
	t.set_stylebox("normal", "Button", _flat(Color(BONE, 0.07), Color.TRANSPARENT, 9.0))
	t.set_stylebox("hover", "Button", _flat(Color(AMBER, 0.24), Color.TRANSPARENT, 9.0))
	t.set_stylebox("pressed", "Button", _flat(Color(AMBER, 0.5), Color.TRANSPARENT, 9.0))
	t.set_stylebox("disabled", "Button", _flat(Color(BONE, 0.03), Color.TRANSPARENT, 9.0))
	t.set_stylebox("focus", "Button", _flat(Color.TRANSPARENT, AMBER, 9.0))
	t.set_stylebox("normal", "LineEdit", _flat(Color(0, 0, 0, 0.4), Color(BONE, 0.2), 9.0))
	t.set_color("font_color", "Button", BONE)
	t.set_color("font_hover_color", "Button", Color.WHITE)
	t.set_color("font_disabled_color", "Button", Color(BONE, 0.35))
	return t


func _label(text: String, points: int, color: Color = BONE) -> Label:
	var l: Label = Label.new()
	l.text = text
	l.add_theme_font_size_override("font_size", points)
	l.add_theme_color_override("font_color", color)
	l.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.6))
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l


func _button(text: String, action: Callable) -> Button:
	var b: Button = Button.new()
	b.text = text
	b.alignment = HORIZONTAL_ALIGNMENT_LEFT
	b.pressed.connect(action)
	return b


func _column(gap: int = 8) -> VBoxContainer:
	var v: VBoxContainer = VBoxContainer.new()
	v.add_theme_constant_override("separation", gap)
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return v


## A dimmed full-screen layer with a centred panel; returns the column inside.
func _modal(width: float) -> Array:
	var shade: ColorRect = ColorRect.new()
	shade.color = Color(0.01, 0.02, 0.035, 0.6)
	shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	shade.visible = false
	add_child(shade)
	var middle: CenterContainer = CenterContainer.new()
	middle.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	shade.add_child(middle)
	var panel: PanelContainer = PanelContainer.new()
	panel.custom_minimum_size.x = width
	middle.add_child(panel)
	var column: VBoxContainer = _column()
	panel.add_child(column)
	return [shade, column]


func _place(node: Control, preset: Control.LayoutPreset, offset: Vector2, node_size: Vector2) -> void:
	add_child(node)
	node.set_anchors_preset(preset)
	node.offset_left = offset.x
	node.offset_top = offset.y
	node.offset_right = offset.x + node_size.x
	node.offset_bottom = offset.y + node_size.y


func _build_feed() -> void:
	_ticker = _column(3)
	_place(_ticker, Control.PRESET_TOP_LEFT, Vector2(40, 30), Vector2(520, 120))
	_toasts = _column(6)
	_toasts.alignment = BoxContainer.ALIGNMENT_END
	_place(_toasts, Control.PRESET_BOTTOM_LEFT, Vector2(40, -330), Vector2(520, 160))
	_prompt = _label("", 17, AMBER)
	_prompt.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_prompt.visible = false
	_place(_prompt, Control.PRESET_CENTER_BOTTOM, Vector2(-360, -140), Vector2(720, 30))


func _build_banner() -> void:
	_banner = _column(0)
	_place(_banner, Control.PRESET_CENTER_TOP, Vector2(-500, 92), Vector2(1000, 76))
	_banner_title = _label("", 30)
	_banner_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_banner_sub = _label("", 15, AMBER)
	_banner_sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_banner.add_child(_banner_title)
	_banner.add_child(_banner_sub)
	_banner.modulate.a = 0.0


func _build_menu() -> void:
	var made: Array = _modal(860)
	_menu = made[0]
	var root: VBoxContainer = made[1]
	var head: HBoxContainer = HBoxContainer.new()
	var name_label: Label = _label("Village Wardrobe & Armory", 30)
	name_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	head.add_child(name_label)
	_menu_aether = _label("", 20, TEAL)
	head.add_child(_menu_aether)
	root.add_child(head)
	var columns: HBoxContainer = HBoxContainer.new()
	columns.add_theme_constant_override("separation", 34)
	root.add_child(columns)
	var left: VBoxContainer = _column(6)
	left.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	columns.add_child(left)
	var right: VBoxContainer = _column(6)
	right.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	columns.add_child(right)

	var contract_head: HBoxContainer = HBoxContainer.new()
	var contract_title: Label = _label("Overclock contracts", 18, AMBER)
	contract_title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	contract_head.add_child(contract_title)
	_contract_mult_label = _label("REWARD x1.00", 24, TEAL)
	contract_head.add_child(_contract_mult_label)
	left.add_child(contract_head)
	for i: int in CONTRACTS.size():
		var toggle: Button = _button(CONTRACTS[i], func() -> void: pass)
		toggle.toggle_mode = true
		toggle.set_meta("lobby_host", true)
		toggle.toggled.connect(_on_contract.bind(i))
		left.add_child(toggle)
	var quick: Button = _button("Quick test run: ten minutes", func() -> void: pass)
	quick.toggle_mode = true
	quick.set_meta("lobby_host", true)
	quick.toggled.connect(func(on: bool) -> void:
		if _net() != null:
			_net().order("quick", on))
	left.add_child(quick)

	right.add_child(_label("Hero", 18, AMBER))
	var crew_row: GridContainer = GridContainer.new()
	crew_row.columns = 3
	right.add_child(crew_row)
	for i: int in Roster.hero_count():
		if Roster.is_hero_ready(i):
			var pick: Button = _button("%s\n%s" % [Roster.hero_kit(i).display_name, Roster.hero_kit(i).subtitle], func() -> void: if _net() != null: _net().choose_hero(i))
			pick.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			pick.set_meta("lobby_only", true)
			crew_row.add_child(pick)
	right.add_child(_label("Livery", 18, AMBER))
	var swatches: HBoxContainer = HBoxContainer.new()
	right.add_child(swatches)
	for i: int in Identity.PALETTE_NAMES.size():
		var paint: Dictionary = Identity.palette(i)
		var swatch: Button = Button.new()
		swatch.custom_minimum_size = Vector2(62, 44)
		swatch.tooltip_text = Identity.PALETTE_NAMES[i]
		var box: StyleBoxFlat = _flat(paint["primary"], paint["emissive"])
		box.border_width_bottom = 8
		swatch.add_theme_stylebox_override("normal", box)
		swatch.add_theme_stylebox_override("hover", box)
		swatch.add_theme_stylebox_override("pressed", box)
		swatch.pressed.connect(func() -> void: NetProtocol.set_cosmetic_preset.rpc(i))
		swatches.add_child(swatch)
	right.add_child(_label("Companion and supplies", 18, AMBER))
	for level: int in [2, 3]:
		var cost: int = int(GameConfig.num("jarvis_companion.tier_upgrade_costs.%d" % level))
		var upgrade: Button = _button("Halyard Mk %d   %d aether" % [level, cost], func() -> void: NetProtocol.upgrade_jarvis_tier.rpc_id(1, level))
		upgrade.set_meta("cost", cost)
		right.add_child(upgrade)
	var pod_cost: int = int(GameConfig.num("building.sky_drop_pod_cost"))
	var pod: Button = _button("Sky-drop pod   %d aether" % pod_cost, _call_pod)
	pod.set_meta("cost", pod_cost)
	right.add_child(pod)
	right.add_child(_label("Crew", 18, AMBER))
	var crew: HBoxContainer = HBoxContainer.new()
	right.add_child(crew)
	var host: Button = _button("Host", func() -> void: if _net() != null: _net().host_game(NetManager.PORT, _password.text))
	host.set_meta("lobby_only", true)
	crew.add_child(host)
	_address = LineEdit.new()
	_address.placeholder_text = "Address, or address:port"
	_address.text = NetManager.last_address
	_address.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	crew.add_child(_address)
	_password = LineEdit.new()
	_password.placeholder_text = "Room password"
	_password.secret = true
	_password.text = NetManager._password
	_password.custom_minimum_size.x = 150.0
	crew.add_child(_password)
	var join: Button = _button("Join", func() -> void: if _net() != null and not _address.text.strip_edges().is_empty(): _net().join_game(_address.text.strip_edges(), NetManager.PORT, _password.text))
	join.set_meta("lobby_only", true)
	crew.add_child(join)
	var foot: HBoxContainer = HBoxContainer.new()
	foot.add_child(_button("Back to Village", func() -> void: _show_menu(false)))
	foot.add_child(_button("Save / Load slots", _open_slots_from_lobby))
	var graphics: Button = _button("Graphics: %s" % Quality.NAMES[Quality.get_level()], func() -> void: pass)
	graphics.pressed.connect(func() -> void:
		Quality.set_level((Quality.get_level() + 1) % 3, get_tree())
		graphics.text = "Graphics: %s" % Quality.NAMES[Quality.get_level()])
	foot.add_child(graphics)
	var comics: Button = _button("Comic words: %s" % ("On" if ComicWords.is_enabled() else "Off"), func() -> void: pass)
	comics.name = "ComicToggle"
	comics.pressed.connect(func() -> void:
		ComicWords.set_enabled(not ComicWords.is_enabled())
		comics.text = "Comic words: %s" % ("On" if ComicWords.is_enabled() else "Off"))
	foot.add_child(comics)
	var again: Button = _button("New run", func() -> void: pass)
	again.set_meta("captain", true)
	again.pressed.connect(func() -> void:
		if again.text == "New run":
			again.text = "End this run for everyone? Press again"
		else:
			_net().order("new_run"))
	foot.add_child(again)
	foot.add_child(_button("Quit game", func() -> void:
		_net().save_run()
		get_tree().quit()))
	root.add_child(foot)


func _build_augments() -> void:
	var made: Array = _modal(900)
	_augments = made[0]
	var root: VBoxContainer = made[1]
	root.add_child(_label("Herald salvage: pick one refit", 28))
	_augment_row = HBoxContainer.new()
	_augment_row.add_theme_constant_override("separation", 14)
	root.add_child(_augment_row)


func _build_uplink() -> void:
	_uplink = PanelContainer.new()
	_uplink.visible = false
	_place(_uplink, Control.PRESET_CENTER_BOTTOM, Vector2(-430, -210), Vector2(860, 170))
	var root: VBoxContainer = _column()
	_uplink.add_child(root)
	root.add_child(_label("Tactical Overlord: command uplink", 24, TEAL))
	_uplink_info = _label("", 15, Color(BONE, 0.75))
	root.add_child(_uplink_info)
	var row: HBoxContainer = HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	root.add_child(row)
	for i: int in ORDERS.size():
		var b: Button = _button(ORDERS[i], _on_order.bind(i))
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.alignment = HORIZONTAL_ALIGNMENT_CENTER
		row.add_child(b)
		_uplink_buttons.append(b)


func _build_summary() -> void:
	var made: Array = _modal(820)
	_summary = made[0]
	var root: VBoxContainer = made[1]
	_reports = ReportCards.new()
	_reports.name = "ReportCards"
	_reports.setup(_font)
	_summary_text = RichTextLabel.new()
	_summary_text.bbcode_enabled = true
	_summary_text.fit_content = true
	_summary_text.custom_minimum_size = Vector2(760, 200)
	root.add_child(_summary_text)
	root.add_child(_reports.full_row)
	root.add_child(_button("Return to Village", _restart))
	# Above the game, below the menus.
	add_child(_reports)
	move_child(_reports, _summary.get_index())


## A saved run is waiting: go on, or start a new one. Only the captain sees this.
func _build_pause() -> void:
	var made: Array = _modal(560)
	_pause_menu = made[0]
	_pause_menu.name = "PauseMenu"
	var root: VBoxContainer = made[1]
	_pause_title = _label("PAUSED", 32, AMBER)
	root.add_child(_pause_title)
	_pause_sub = _label("", 14, Color(BONE, 0.72))
	_pause_sub.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	root.add_child(_pause_sub)
	root.add_child(_button("RESUME", _close_pause))
	_pause_slots_btn = _button("SAVE / LOAD SLOTS (10 LOCAL)", _open_slots_from_pause)
	root.add_child(_pause_slots_btn)
	root.add_child(_button("VILLAGE ARMORY & WARDROBE", _open_locker_from_pause))
	root.add_child(_label("FIELD COMMANDS (BUILD / SUPPORT)", 13, Color(BONE, 0.7)))
	var cmd_grid: GridContainer = GridContainer.new()
	cmd_grid.columns = 3
	cmd_grid.add_theme_constant_override("h_separation", 8)
	cmd_grid.add_theme_constant_override("v_separation", 6)
	cmd_grid.add_child(_button("Build Mode", func() -> void: _run_field_cmd("build")))
	cmd_grid.add_child(_button("Sky-Drop Pod", func() -> void: _run_field_cmd("drop")))
	cmd_grid.add_child(_button("Orbital Barrage", func() -> void: _run_field_cmd("barrage")))
	cmd_grid.add_child(_button("Recall Village", func() -> void: _run_field_cmd("recall")))
	cmd_grid.add_child(_button("Shock Fence", func() -> void: _run_field_cmd("fence")))
	cmd_grid.add_child(_button("Halyard Prism", func() -> void: _run_field_cmd("prism")))
	root.add_child(cmd_grid)
	_pause_quit_btn = _button("QUIT TO LOBBY", _quit_to_lobby)
	root.add_child(_pause_quit_btn)


func _run_field_cmd(cmd: String) -> void:
	_close_pause()
	var hero: PetrelHero = _hero()
	if hero == null:
		return
	var combat: HeroCombat = hero.get_combat()
	match cmd:
		"build":
			var builder: BuildManager = get_tree().get_first_node_in_group("build_manager") as BuildManager
			if builder != null:
				builder.toggle_build_mode()
		"drop":
			if combat != null:
				combat.call("_call_sky_drop")
		"barrage":
			NetProtocol.throw_orbital_barrage.rpc_id(1, hero.get_aim_point(220.0))
		"recall":
			var lobby: LobbyController = get_tree().get_first_node_in_group("lobby_controller") as LobbyController
			if lobby != null:
				lobby.start_recall()
		"fence":
			NetProtocol.trigger_compound_protocol.rpc_id(1, GameTypes.ProtocolType.SHOCK_FENCE_PULSE, hero.global_position)
		"prism":
			if combat != null:
				combat.rpc_id(1, "_rpc_call_prism")


func _build_slots() -> void:
	var shade: ColorRect = ColorRect.new()
	shade.color = Color(0.01, 0.02, 0.035, 0.72)
	shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	shade.visible = false
	add_child(shade)
	var middle: CenterContainer = CenterContainer.new()
	middle.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	shade.add_child(middle)
	var script: Script = load("res://scripts/ui/save_slot_panel.gd") as Script
	if script == null:
		_slots_box = shade
		return
	var panel: PanelContainer = script.new() as PanelContainer
	panel.name = "SaveSlotPanel"
	panel.custom_minimum_size = Vector2(980, 620)
	middle.add_child(panel)
	_slots_panel = panel
	panel.connect("closed", _close_slots)
	panel.connect("slot_loaded", _on_local_slot_loaded)
	panel.connect("slot_saved", _on_local_slot_saved)
	_slots_box = shade


func _build_surge() -> void:
	_surge = VBoxContainer.new()
	_surge.visible = false
	_surge.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_surge.add_theme_constant_override("separation", 3)
	_surge_label = _label("", 13, Color(0.82, 0.9, 1.0))
	_surge_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_surge.add_child(_surge_label)
	_surge_bar = ProgressBar.new()
	_surge_bar.show_percentage = false
	_surge_bar.max_value = 1.0
	_surge_bar.custom_minimum_size = Vector2(220, 4)
	_surge_bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	for part: Array in [["background", Color(0.05, 0.07, 0.1, 0.6)], ["fill", Color(0.78, 0.89, 1.0)]]:
		var flat: StyleBoxFlat = StyleBoxFlat.new()
		flat.bg_color = part[1]
		_surge_bar.add_theme_stylebox_override(str(part[0]), flat)
	_surge.add_child(_surge_bar)
	_place(_surge, Control.PRESET_CENTER_BOTTOM, Vector2(-110, -232), Vector2(220, 24))


func _on_empowered(peer: int, title: String, left: float, full: float) -> void:
	if not _is_local(peer):
		return
	_surge.visible = left > 0.0
	_surge_label.text = title
	_surge_bar.value = left / maxf(0.1, full)
	# The last three seconds blink, so the end never comes as a surprise.
	_surge.modulate.a = 1.0 if left > 3.0 else 0.55 + 0.45 * absf(sin(left * 7.0))


func _build_ultimate_alert() -> void:
	# Small, quiet reminder in the top-right corner; never a screen-wide banner.
	_ult_alert = PanelContainer.new()
	_ult_alert.name = "UltimateReadyAlert"
	_ult_alert.visible = false
	_ult_alert.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var style: StyleBoxFlat = _flat(Color(0.07, 0.085, 0.1, 0.78), Color(AMBER, 0.55), 4.0)
	style.set_corner_radius_all(4)
	style.content_margin_left = 7.0
	style.content_margin_right = 7.0
	style.content_margin_top = 2.0
	style.content_margin_bottom = 2.0
	_ult_alert.add_theme_stylebox_override("panel", style)
	_ult_alert_label = _label("", 10, Color(AMBER, 0.95))
	_ult_alert_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	_ult_alert_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_ult_alert_label.clip_text = true
	_ult_alert.add_child(_ult_alert_label)
	_place(_ult_alert, Control.PRESET_TOP_RIGHT, Vector2(-296, 10), Vector2(284, 22))


func _build_save_box() -> void:
	var made: Array = _modal(620)
	_save_box = made[0]
	var root: VBoxContainer = made[1]
	root.add_child(_label("A saved run is waiting", 28))
	_save_about = _label("", 16, Color(BONE, 0.8))
	_save_about.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	root.add_child(_save_about)
	_save_resume = _button("Continue the saved run", _answer_save.bind("resume"))
	root.add_child(_save_resume)
	root.add_child(_button("Start a new run and give up the saved one", _answer_save.bind("launch_new")))
	root.add_child(_button("Not now", _answer_save.bind("")))


func _on_save_found(loads: bool, about: String) -> void:
	_save_about.text = about
	_save_resume.visible = loads
	_open_modal(_save_box, true)
	_refresh_mouse()


func _answer_save(what: String) -> void:
	_open_modal(_save_box, false)
	_refresh_mouse()
	if not what.is_empty():
		_net().order(what)


# --- Events --------------------------------------------------------------------------------------

func _connect_events() -> void:
	GameEvents.game_phase_changed.connect(_on_phase)
	GameEvents.run_clock_updated.connect(func(elapsed: float, left: float) -> void:
		_visor.elapsed = elapsed
		_visor.remaining = left)
	GameEvents.stability_changed.connect(_on_stability)
	GameEvents.weather_anomaly_changed.connect(func(weather: int, _s: float) -> void: _visor.weather = weather)
	GameEvents.shared_aether_changed.connect(func(total: int, delta: int) -> void:
		_visor.aether = total
		_aether_earned += maxi(0, delta))
	GameEvents.compound_core_hp_changed.connect(func(hp: float, max_hp: float) -> void: _visor.core_hp = hp / maxf(1.0, max_hp))
	GameEvents.hero_telemetry_updated.connect(_on_telemetry)
	GameEvents.hero_battle_damage_state.connect(func(peer: int, critical: bool) -> void: if _is_local(peer): _visor.critical = critical)
	GameEvents.hero_ultimate_ready_changed.connect(_on_ultimate_ready)
	GameEvents.hero_empowered_changed.connect(_on_empowered)
	GameEvents.boss_hp_changed.connect(_on_boss_hp)
	GameEvents.boss_collapsed.connect(func(_at: Vector3, _a: bool) -> void:
		_visor.boss_phase = 0
		_boss_active = false
		_ticker.visible = _visor.in_run)
	GameEvents.squad_ping_received.connect(func(_peer: int, kind: int, at: Vector3) -> void: _visor.add_ping(kind, at))
	GameEvents.jarvis_toast_emitted.connect(func(line: String, cat: String) -> void:
		if not IMPORTANT_TOAST_CATS.has(cat):
			return
		var said: String = "%s:  %s" % [Identity.COMPANION_NAME, line]
		if _visor.is_glitching() and _static.randf() < 0.65:
			said = VisorOverlay.garble(said, _static)
		_feed(_toasts, said, 13, TEAL, 4.0, 1))
	GameEvents.chaos_ticker_logged.connect(func(line: String) -> void:
		if not _boss_active and _is_important_ticker(line):
			_feed(_ticker, line, 12, Color(BONE, 0.8), 4.5, 2))
	GameEvents.black_box_highlight_triggered.connect(_on_highlight)
	GameEvents.herald_spawned.connect(func(_b: int, at: Vector3) -> void:
		_visor.add_ping(GameTypes.PingType.BOSS_WEAKPOINT, at)
		show_banner("HERALD", "Bring it down for a suit upgrade"))
	GameEvents.boss_awakened.connect(_on_boss_awakened)
	_net().saved_run_found.connect(_on_save_found)
	if _director() != null:
		_director().run_restored.connect(_recap.queue)
	GameEvents.terminal_requested.connect(func() -> void: _show_menu(true))
	GameEvents.desperate_last_stand_triggered.connect(func() -> void: show_banner("LAST STAND", "The beacon is gone. No more respawns"))
	GameEvents.mission_completed.connect(func(_t: int, stability: float, aether: int) -> void: _feed(_ticker, "Mission done. +%d aether, +%d%% stability" % [aether, int(stability)], 15, TEAL, 7.0, 5))
	GameEvents.hero_origin_upgraded.connect(func(peer: int, tier: int) -> void: if _is_local(peer): show_banner("SUIT MK %d" % (tier + 1), "Refit complete"))
	GameEvents.hero_augment_offer_opened.connect(_on_augment_offer)
	GameEvents.profile_badge_unlocked.connect(_on_badge)
	GameEvents.overlord_mode_entered.connect(func(peer: int) -> void: if _is_local(peer): _set_uplink(true))
	GameEvents.overlord_mode_exited.connect(func(peer: int) -> void: if _is_local(peer): _set_uplink(false))
	GameEvents.run_telemetry_ready.connect(func(trace: Dictionary) -> void:
		_trace = trace
		_write_summary())
	GameEvents.run_completed.connect(func(victory: bool, _s: Dictionary) -> void:
		_victory = victory
		_write_summary())


func _is_important_ticker(line: String) -> bool:
	var low: String = line.to_lower()
	return low.contains("downed") or low.contains("revive") or low.contains("recall") or low.contains("boss") or low.contains("village") or low.contains("host") or low.contains("join") or low.contains("captain") or low.contains("connection") or low.contains("refused") or low.contains("left")


func _is_local(peer: int) -> bool:
	return _net() == null or peer == _net().get_local_peer_id()


func _net() -> NetManager:
	return get_tree().get_first_node_in_group("net_manager") as NetManager


func _hero() -> PetrelHero:
	return _net().get_local_hero() as PetrelHero if _net() != null else null


func _on_phase(phase: int) -> void:
	_phase = phase
	var run: bool = phase == GameTypes.GamePhase.ACTIVE_RUN or phase == GameTypes.GamePhase.DESPERATE_LAST_STAND
	var over: bool = phase == GameTypes.GamePhase.POST_RUN_SUMMARY or phase == GameTypes.GamePhase.SQUAD_WIPE
	if UiMotion.is_open(_slots_box) or UiMotion.is_open(_pause_menu):
		_close_slots()
		_close_pause()
	_visor.in_run = run
	_visor.visible = run or phase == GameTypes.GamePhase.LOBBY_DANGER_ROOM
	if not run:
		_ult_ready = false
		if _ult_alert != null:
			_ult_alert.visible = false
	_ticker.visible = run and not _boss_active
	_open_modal(_summary, over)
	if over:
		_reports.drop_strip()
		_cards_in = GameConfig.num("cooked_ui.summary_cards_wait_s", 0.3)
	else:
		_cards_in = -1.0
		_reports.clear_full()
		_fit_summary(false)
	if phase == GameTypes.GamePhase.VICTORY_CUTSCENE:
		_reports.drop_strip()
	if over or phase == GameTypes.GamePhase.VICTORY_CUTSCENE:
		_recap.close()
		_open_modal(_menu, false)
		_open_modal(_augments, false)
		_set_uplink(false)
	if phase == GameTypes.GamePhase.ACTIVE_RUN:
		show_banner("DOORS OPEN", "Reclaim outposts, hunt alphas, beat seven bosses, then the last")
	_refresh_mouse()


func _on_ultimate_ready(peer: int, ready: bool, ult_name: String) -> void:
	if not _is_local(peer):
		return
	_ult_ready = ready
	if not ready:
		_ult_alert.visible = false
		return
	_ult_alert_label.text = "ULTIMATE [X] · %s" % ult_name.to_upper()
	_ult_alert.modulate.a = 1.0
	_ult_alert.scale = Vector2.ONE
	_ult_alert.visible = true


func _on_stability(pct: float, tier: int) -> void:
	if tier > _visor.tier and tier > 0 and _visor.in_run:
		show_banner(VisorOverlay.TIER_NAMES[tier], "Stability is falling")
	_visor.stability = pct
	_visor.tier = tier


func _on_telemetry(peer: int, hp: float, _mhp: float, _e: float, _h: float, speed: float, altitude: float, _m: int, _s: int) -> void:
	if not _is_local(peer):
		return
	var last: float = get_meta("last_hp", hp)
	if hp < last - 0.5:
		_visor.hit_flash = minf(1.0, _visor.hit_flash + (last - hp) * 0.025)
	set_meta("last_hp", hp)
	_visor.speed = speed
	_visor.altitude = altitude


func _on_boss_hp(hp: float, max_hp: float, phase: int, plates: int) -> void:
	_visor.boss_hp = hp
	_visor.boss_max = max_hp
	_visor.boss_phase = phase
	_visor.boss_plates = plates


func _on_boss_awakened(_ascended: bool, _at: Vector3) -> void:
	_boss_active = true
	_ticker.visible = false
	var boss: BossBase = _director().get_newest_boss() if _director() != null else null
	if boss != null:
		show_banner(boss.get_display_name().to_upper(), boss.get_kit().arrival_line)


func _director() -> RunDirector:
	return get_tree().get_first_node_in_group("run_director") as RunDirector


func _on_badge(peer: int, badge: int) -> void:
	if _is_local(peer) and badge >= 0 and badge < BADGES.size():
		_run_badges.append(BADGES[badge])
		show_banner(BADGES[badge].to_upper(), "Badge earned")


## A short line that slides in, waits and fades.
func _feed(box: VBoxContainer, text: String, points: int, color: Color, seconds: float, limit: int) -> void:
	while box.get_child_count() >= limit:
		var oldest: Node = box.get_child(0)
		box.remove_child(oldest)
		oldest.queue_free()
	var l: Label = _label(text, points, color)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.custom_minimum_size.x = 500
	l.modulate.a = 0.0
	box.add_child(l)
	var tw: Tween = l.create_tween()
	tw.tween_property(l, "modulate:a", 1.0, 0.18)
	tw.tween_interval(seconds)
	tw.tween_property(l, "modulate:a", 0.0, 0.6)
	tw.tween_callback(l.queue_free)


func show_banner(title: String, subtitle: String) -> void:
	_banner_title.text = title
	_banner_sub.text = subtitle
	_banner.pivot_offset = _banner.size * 0.5
	_banner.scale = Vector2(1.12, 1.12)
	_banner.modulate.a = 0.0
	var tw: Tween = _banner.create_tween()
	tw.set_ignore_time_scale(true)
	tw.tween_property(_banner, "modulate:a", 1.0, 0.1)
	tw.parallel().tween_property(_banner, "scale", Vector2.ONE, 0.22).set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_EXPO)
	tw.tween_interval(1.7)
	tw.tween_property(_banner, "modulate:a", 0.0, 0.5)


## Black-box moment: the world almost stops for a blink, then the title card lands. With a crew the world never stops.
func _on_highlight(title: String, subtitle: String, hit_stop_ms: int) -> void:
	_highlights.append(title)
	_visor.banner = 1.0
	show_banner(title, subtitle)
	if hit_stop_ms <= 0 or not multiplayer.get_peers().is_empty():
		return
	_stop_id += 1
	var id: int = _stop_id
	Engine.time_scale = 0.08
	get_tree().create_timer(hit_stop_ms * 0.001, true, false, true).timeout.connect(func() -> void:
		if id == _stop_id:
			Engine.time_scale = 1.0)


func _exit_tree() -> void:
	Engine.time_scale = 1.0
	var tree: SceneTree = get_tree()
	if tree != null and tree.paused:
		tree.paused = false


# --- Menus and mouse -----------------------------------------------------------------------------

## A dimmed layer from _modal: the shade fades, the middle rises into place.
func _open_modal(shade: Control, open: bool) -> void:
	UiMotion.set_open(shade, open, shade.get_child(0) as Control, true)


func _wants_cursor() -> bool:
	return _title_screen != null or UiMotion.is_open(_menu) or UiMotion.is_open(_augments) or UiMotion.is_open(_summary) or UiMotion.is_open(_save_box) or UiMotion.is_open(_pause_menu) or UiMotion.is_open(_slots_box) or is_overlord_overlay_visible() or (_map != null and _map.is_open())


func get_map_overlay() -> WorldMapOverlay:
	return _map


func _refresh_mouse() -> void:
	var cursor: bool = _wants_cursor()
	if DisplayServer.get_name() != "headless":
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE if cursor or _phase == GameTypes.GamePhase.VICTORY_CUTSCENE else Input.MOUSE_MODE_CAPTURED
	var hero: PetrelHero = _hero()
	if hero != null:
		hero.set_input_enabled(not cursor)


func _show_menu(open: bool) -> void:
	_open_modal(_menu, open)
	if open:
		var host: bool = _net().is_captain()
		var lobby: bool = _phase == GameTypes.GamePhase.LOBBY_DANGER_ROOM
		_menu_aether.text = "%d aether" % _visor.aether
		for found: Node in _menu.find_children("*", "Button", true, false):
			var b: Button = found as Button
			if b.has_meta("cost"):
				b.disabled = _visor.aether < int(b.get_meta("cost"))
			elif b.has_meta("lobby_host"):
				b.disabled = not (host and lobby)
			elif b.has_meta("captain"):
				b.disabled = not host or lobby
				b.text = "New run"
			elif b.has_meta("lobby_only"):
				b.disabled = not lobby
	_refresh_mouse()


func is_menu_open() -> bool:
	return UiMotion.is_open(_menu)


func is_pause_menu_open() -> bool:
	return UiMotion.is_open(_pause_menu)


func _in_run_phase() -> bool:
	return _phase == GameTypes.GamePhase.ACTIVE_RUN or _phase == GameTypes.GamePhase.DESPERATE_LAST_STAND


func _open_pause() -> void:
	if _map != null and _map.is_open():
		_map.toggle()
	var net: NetManager = _net()
	var single: bool = net != null and net.is_singleplayer_session()
	if single:
		net.set_singleplayer_paused(true)
	if DisplayServer.get_name() != "headless":
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	_pause_title.text = "PAUSED" if single else "MENU"
	_pause_sub.text = "The world is frozen." if single else "Co-op: the world keeps running."
	_pause_slots_btn.disabled = not single
	var host: bool = single or (net != null and net.is_host())
	_pause_quit_btn.disabled = not host
	_pause_quit_btn.text = "QUIT TO LOBBY" if host else "QUIT TO LOBBY (HOST ONLY)"
	_open_modal(_pause_menu, true)
	_refresh_mouse()


func _close_pause() -> void:
	if UiMotion.is_open(_slots_box):
		_open_modal(_slots_box, false)
	if UiMotion.is_open(_pause_menu):
		_open_modal(_pause_menu, false)
	var net: NetManager = _net()
	if net != null:
		net.set_singleplayer_paused(false)
	_refresh_mouse()


func _open_slots_from_pause() -> void:
	if _slots_panel == null:
		return
	_slots_panel.call("open_for_pause")
	_open_modal(_slots_box, true)
	_refresh_mouse()


func _open_slots_from_lobby() -> void:
	if _slots_panel == null:
		return
	_slots_panel.call("open_for_lobby")
	_open_modal(_slots_box, true)
	_refresh_mouse()


func _close_slots() -> void:
	if UiMotion.is_open(_slots_box):
		_open_modal(_slots_box, false)
	_refresh_mouse()


func _on_local_slot_loaded(_slot: int) -> void:
	_close_slots()
	_close_pause()
	_refresh_mouse()


func _on_local_slot_saved(_slot: int) -> void:
	_refresh_mouse()


func _open_locker_from_pause() -> void:
	_close_pause()
	_show_menu(true)


func _quit_to_lobby() -> void:
	_close_pause()
	var net: NetManager = _net()
	if net != null and net.is_host():
		net.start_over()
	else:
		get_tree().reload_current_scene()


func _unhandled_key_input(event: InputEvent) -> void:
	var key: InputEventKey = event as InputEventKey
	if key == null or not key.pressed or key.echo or _title_screen != null or UiMotion.is_open(_summary) or _phase == GameTypes.GamePhase.VICTORY_CUTSCENE:
		return
	var esc: bool = key.physical_keycode == KEY_ESCAPE
	var tab: bool = key.physical_keycode == KEY_TAB
	if esc or tab:
		if UiMotion.is_open(_slots_box):
			_close_slots()
			get_viewport().set_input_as_handled()
			return
		if _map != null and _map.is_open():
			_map.toggle()
			_refresh_mouse()
			get_viewport().set_input_as_handled()
			return
		if esc and _in_run_phase() and not is_menu_open():
			if UiMotion.is_open(_pause_menu):
				_close_pause()
			else:
				_open_pause()
			get_viewport().set_input_as_handled()
			return
		if UiMotion.is_open(_pause_menu):
			if esc:
				_close_pause()
			get_viewport().set_input_as_handled()
			return
		_show_menu(not is_menu_open())
		get_viewport().set_input_as_handled()
	elif event.is_action_pressed("map_toggle") and not is_menu_open() and not UiMotion.is_open(_pause_menu) and not UiMotion.is_open(_slots_box):
		if _map != null:
			_map.toggle()
			_refresh_mouse()
		get_viewport().set_input_as_handled()


func _on_contract(on: bool, id: int) -> void:
	if on and not _mutator_picks.has(id):
		_mutator_picks.append(id)
	elif not on:
		_mutator_picks.erase(id)
	_update_contract_multiplier_label()
	if _net() != null:
		_net().order("contracts", _mutator_picks)


func _update_contract_multiplier_label() -> void:
	if _contract_mult_label == null:
		return
	var mult: float = RunRules.contract_multiplier(_mutator_picks)
	_contract_mult_label.text = "REWARD x%.2f" % mult
	_contract_mult_label.add_theme_color_override("font_color", AMBER if mult >= 2.0 else TEAL)


func _call_pod() -> void:
	var hero: PetrelHero = _hero()
	if hero != null:
		NetProtocol.request_sky_drop_pod.rpc_id(1, hero.ground_point(hero.get_aim_point(60.0)), hero.get_origin_tier())
	_show_menu(false)


func _on_augment_offer(peer: int, choices: Array[int]) -> void:
	if not _is_local(peer):
		return
	for old: Node in _augment_row.get_children():
		old.queue_free()
	for id: int in choices:
		var card: Button = Button.new()
		card.custom_minimum_size = Vector2(270, 190)
		card.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var face: VBoxContainer = _column(12)
		face.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		face.alignment = BoxContainer.ALIGNMENT_CENTER
		card.add_child(face)
		for line: Label in [_label(AUGMENTS[id][0], 22, AMBER), _label(AUGMENTS[id][1], 16)]:
			line.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			line.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			face.add_child(line)
		card.pressed.connect(func() -> void:
			NetProtocol.select_suit_augment.rpc_id(1, id)
			_open_modal(_augments, false)
			_refresh_mouse())
		UiMotion.button(card)
		_augment_row.add_child(card)
	_open_modal(_augments, true)
	_refresh_mouse()


# --- Command uplink ------------------------------------------------------------------------------

func is_overlord_overlay_visible() -> bool:
	return UiMotion.is_open(_uplink)


func _set_uplink(open: bool) -> void:
	if UiMotion.is_open(_uplink) == open:
		return
	UiMotion.set_open(_uplink, open)
	_order = -1
	_piloting = false
	_refresh_mouse()


func _on_order(order: int) -> void:
	_order = order
	if order == GameTypes.OverlordAction.PILOT_JARVIS:
		_piloting = not _piloting
		NetProtocol.request_overlord_action.rpc_id(1, order, Vector3.ZERO, NodePath())
	elif _piloting:
		_piloting = false
		NetProtocol.request_overlord_action.rpc_id(1, GameTypes.OverlordAction.PILOT_JARVIS, Vector3.ZERO, NodePath())


func _unhandled_input(event: InputEvent) -> void:
	var click: InputEventMouseButton = event as InputEventMouseButton
	if click == null or not click.pressed or click.button_index != MOUSE_BUTTON_LEFT or not is_overlord_overlay_visible():
		return
	if _order < 0 or _order == GameTypes.OverlordAction.PILOT_JARVIS:
		return
	var camera: Camera3D = get_viewport().get_camera_3d()
	if camera == null:
		return
	var from: Vector3 = camera.project_ray_origin(click.position)
	var query: PhysicsRayQueryParameters3D = PhysicsRayQueryParameters3D.create(from, from + camera.project_ray_normal(click.position) * 900.0, 1 | 2 | 8)
	var hit: Dictionary = camera.get_world_3d().direct_space_state.intersect_ray(query)
	if not hit.is_empty():
		_visor.add_ping(GameTypes.PingType.ORBITAL_DROP_ZONE, hit["position"])
		NetProtocol.request_overlord_action.rpc_id(1, _order, hit["position"], NodePath())


func _physics_process(_delta: float) -> void:
	if not _piloting or not is_overlord_overlay_visible():
		return
	var stick: Vector2 = Input.get_vector("move_left", "move_right", "move_forward", "move_back")
	var lift: float = Input.get_axis("descend_crouch", "jump_ascend")
	var camera: Camera3D = get_viewport().get_camera_3d()
	var yaw: Basis = Basis(Vector3.UP, camera.global_rotation.y) if camera != null else Basis.IDENTITY
	NetProtocol.request_jarvis_manual_input.rpc_id(1, yaw * Vector3(stick.x, 0, stick.y) + Vector3.UP * lift, Input.is_action_pressed("fire_repulsor"), Input.is_action_pressed("fire_missiles"), Input.is_action_just_pressed("interact_f"))


# --- Frame ---------------------------------------------------------------------------------------

func _process(delta: float) -> void:
	_tick_cards(delta)
	_hud_time += delta
	if _ult_alert != null and _ult_alert.visible:
		var wave: float = sin(_hud_time * 4.5)
		_ult_alert.modulate.a = 0.86 + 0.14 * wave
		_ult_alert.pivot_offset = _ult_alert.size * 0.5
		_ult_alert.scale = Vector2.ONE * (1.0 + 0.012 * wave)
	var hero: PetrelHero = _hero()
	if hero != _visor.hero:
		_visor.hero = hero
		_ult_ready = false
		_ult_alert.visible = false
		_refresh_mouse()
	var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
	if director != null:
		_visor.mission = director.get_mission_status()
		var boss: BossBase = director.get_boss()
		if boss != null:
			_visor.boss_name = boss.get_display_name()
			_visor.boss_hp = boss.get_hp()
			_visor.boss_max = boss.get_max_hp()
			_visor.boss_plates = boss.get_plates_remaining()
			_visor.boss_phase = 0 if boss.is_down() else boss.get_boss_phase()
			_visor.second_boss = director.get_second_boss_line()
			_visor.meltdown = boss.get_meltdown_left()
	if hero != null and Input.is_action_just_pressed("fire_repulsor"):
		_visor.kick = 1.0
	_update_prompt(hero)
	if is_overlord_overlay_visible():
		var cost: int = int(GameConfig.num("building.emergency_protocols.ORBITAL_REPULSOR_BARRAGE.cost", 220.0))
		_uplink_buttons[GameTypes.OverlordAction.CALL_ORBITAL_BARRAGE].disabled = _visor.aether < cost
		_uplink_buttons[GameTypes.OverlordAction.CALL_ORBITAL_BARRAGE].text = "Orbital barrage (%d)" % cost
		_uplink_buttons[GameTypes.OverlordAction.PILOT_JARVIS].text = "Release Halyard" if _piloting else ORDERS[3]
		_uplink_info.text = "WASD, Space and Ctrl to fly. LMB blaster, RMB net, F prism" if _piloting else ("Pick an order" if _order < 0 else "Click the battlefield to target: %s" % ORDERS[_order])


func _update_prompt(hero: PetrelHero) -> void:
	var text: String = ""
	var builder: BuildManager = get_tree().get_first_node_in_group("build_manager") as BuildManager
	if builder != null and builder.is_build_mode():
		var id: int = builder.get_selected_module()
		text = "%s (%d) · LMB Place · R Rotate · RMB Exit" % [BuildModule.NAMES[id].capitalize(), builder.get_cost(id)]
	elif _phase == GameTypes.GamePhase.LOBBY_DANGER_ROOM and hero != null and hero.is_in_zone("armory_pad"):
		text = "[F] Smithy"
	elif _phase == GameTypes.GamePhase.LOBBY_DANGER_ROOM and hero != null and hero.is_in_zone("armory_bay"):
		text = "[F] Suit Up"
	elif hero != null:
		text = hero.get_interact_hint()
	_prompt.text = text
	_prompt.visible = not text.is_empty()


# --- Report cards --------------------------------------------------------------------------------

func _tick_cards(delta: float) -> void:
	var ledger: CookedLedger = CookedLedger.me()
	if ledger != _ledger:
		_ledger = ledger
		_visor.forget_tiers()
		if ledger != null:
			ledger.tier_changed.connect(_visor.set_tier)
			ledger.cards_ready.connect(_on_cards)
	if _cards_in >= 0.0:
		_cards_in -= delta
		if _cards_in < 0.0:
			_show_summary_cards()


func _on_cards(cards: Array) -> void:
	_last_cards = cards.duplicate()
	var over: bool = _phase == GameTypes.GamePhase.POST_RUN_SUMMARY or _phase == GameTypes.GamePhase.SQUAD_WIPE
	if over:
		_reports.drop_strip()
		if _cards_in < 0.0:
			_cards_in = 0.05
	elif _phase != GameTypes.GamePhase.VICTORY_CUTSCENE:
		_reports.queue_strip(cards)


func _show_summary_cards() -> void:
	if _last_cards.is_empty() or not UiMotion.is_open(_summary):
		return
	_fit_summary(true)
	_reports.show_full(_last_cards)


## With cards under it the text gives up height and scrolls, so cards and button stay on screen.
func _fit_summary(with_cards: bool) -> void:
	_summary_text.fit_content = not with_cards
	var tall: float = clampf(_summary_text.get_content_height(), 90.0, 180.0)
	_summary_text.custom_minimum_size = Vector2(1090, tall) if with_cards else Vector2(760, 200)
	var panel: PanelContainer = _summary_text.get_parent().get_parent() as PanelContainer
	panel.add_theme_stylebox_override("panel", _flat(Color(0.025, 0.045, 0.07, 0.94), Color(BONE, 0.14), 16.0 if with_cards else 26.0))
	panel.reset_size()


# --- Summary -------------------------------------------------------------------------------------

func _write_summary() -> void:
	var out: String = "[font_size=40]%s[/font_size]\n" % ("The island is saved" if _victory else "The island is lost")
	out += "[color=#ffffff80]Stability %d%%, %d aether earned[/color]\n\n" % [int(_visor.stability), _aether_earned]
	if not _highlights.is_empty():
		out += "[color=#ff9e3d]Black box[/color]\n%s\n\n" % ", ".join(_highlights.slice(-6))
	if not _run_badges.is_empty():
		out += "[color=#ff9e3d]Badges[/color]\n%s\n\n" % ", ".join(_run_badges)
	if not _trace.is_empty():
		var gaps: Array = _trace.get("seconds_between_spectacle_spikes", [])
		var total: float = 0.0
		var worst: float = 0.0
		for gap: float in gaps:
			total += gap
			worst = maxf(worst, gap)
		var slope: Array = _trace.get("stability_slope_samples", [])
		out += "[color=#ff9e3d]Spectacle%s[/color]\n" % ("  (quick test run)" if bool(_trace.get("quick_test", false)) else "")
		out += "%.1f big moments a minute, %.0f s apart on average, longest lull %.0f s\n" % [float(_trace.get("spikes_per_minute", 0.0)), total / maxf(1.0, gaps.size()), worst]
		out += "%d%% of the run in the air, %d group wall splats, %d crewmates launched\n" % [int(float(_trace.get("flight_vs_ground_uptime_ratio", 0.0)) * 100.0), int(_trace.get("multi_mob_wall_splat_count", 0)), int(_trace.get("friendly_fire_launch_count", 0))]
		if not slope.is_empty():
			out += "Stability %d%% at first, %d%% at the lowest, %d%% at the end\n" % [int(slope[0]), int(slope.min()), int(slope[-1])]
	_summary_text.text = out


func _restart() -> void:
	Engine.time_scale = 1.0
	if _net().is_networked() and _net().is_captain():
		_net().order("new_run")
	elif _net().is_networked():
		_summary_text.text += "\n[color=#ffffff80]Waiting for the captain to start over.[/color]"
	else:
		get_tree().reload_current_scene()

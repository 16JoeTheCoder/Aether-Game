class_name RecapCard
extends Control

## "Previously on this island": shown after a saved run is taken up again, from what the run already knows.
## Waits for cutscenes, takes no mouse, and goes by itself, on a click or on F.

const BONE: Color = VisorOverlay.BONE
const AMBER: Color = VisorOverlay.AMBER
const TEAL: Color = VisorOverlay.TEAL
const INK: Color = Color(0.025, 0.045, 0.07, 0.94)

var _panel: PanelContainer
var _rows: VBoxContainer
var _bar: ColorRect
var _waiting: bool = false
var _settle: float = 0.0
var _left: float = 0.0


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_panel = PanelContainer.new()
	_panel.set_anchors_preset(Control.PRESET_CENTER_RIGHT)
	_panel.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	_panel.grow_vertical = Control.GROW_DIRECTION_BOTH
	_panel.offset_right = -40.0
	_panel.offset_left = -500.0
	_panel.custom_minimum_size.x = 460.0
	_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_panel.visible = false
	add_child(_panel)
	_rows = VBoxContainer.new()
	_rows.add_theme_constant_override("separation", 12)
	_rows.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_panel.add_child(_rows)


## Call when a saved run has been loaded.
func queue() -> void:
	var director: RunDirector = _director()
	if director != null and director.get_elapsed_s() >= UiMotion.num("recap_min_played_s", 120.0):
		_waiting = true
		_settle = 1.5


func is_showing() -> bool:
	return UiMotion.is_open(_panel)


func close() -> void:
	_waiting = false
	UiMotion.set_open(_panel, false)


func _director() -> RunDirector:
	return get_tree().get_first_node_in_group("run_director") as RunDirector


func _process(delta: float) -> void:
	if CutsceneDirector.is_playing():
		if is_showing():
			UiMotion.drop(_panel)
			_waiting = true
		_settle = maxf(_settle, 0.6)
		return
	if _waiting:
		_settle -= delta
		if _settle <= 0.0:
			_waiting = false
			show_now()
	elif is_showing():
		_left -= delta
		_bar.scale.x = clampf(_left / maxf(0.1, UiMotion.num("recap_s", 8.0)), 0.0, 1.0)
		if _left <= 0.0:
			close()


func _input(event: InputEvent) -> void:
	if not is_showing():
		return
	var click: InputEventMouseButton = event as InputEventMouseButton
	if (click != null and click.pressed and click.button_index == MOUSE_BUTTON_LEFT) or event.is_action_pressed("interact_f"):
		close()


func show_now() -> void:
	var director: RunDirector = _director()
	if director == null:
		return
	for old: Node in _rows.get_children():
		_rows.remove_child(old)
		old.queue_free()
	var title: Label = _label("Previously on this island", 26, BONE)
	_rows.add_child(title)
	for row: Array in facts(director):
		var line: HBoxContainer = HBoxContainer.new()
		line.add_theme_constant_override("separation", 14)
		line.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var icon: Control = Control.new()
		icon.custom_minimum_size = Vector2(26, 26)
		icon.mouse_filter = Control.MOUSE_FILTER_IGNORE
		icon.draw.connect(_draw_icon.bind(icon, str(row[0]), row[2] as Color))
		line.add_child(icon)
		var text: Label = _label(str(row[1]), 17, BONE)
		text.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		text.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		text.custom_minimum_size.x = 340.0
		line.add_child(text)
		_rows.add_child(line)
	_rows.add_child(_label("Click or F to close", 12, Color(BONE, 0.55)))
	_bar = ColorRect.new()
	_bar.color = Color(AMBER, 0.8)
	_bar.custom_minimum_size.y = 3.0
	_bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_rows.add_child(_bar)
	_left = UiMotion.num("recap_s", 8.0)
	UiMotion.set_open(_panel, true)
	# Wrapped lines know their height only after a layout pass; then the card can close up around them.
	get_tree().process_frame.connect(_panel.reset_size, CONNECT_ONE_SHOT)


## [icon, words, colour] per row.
static func facts(director: RunDirector) -> Array[Array]:
	var rules: RunRules = director.rules
	var day: int = int((GameConfig.num("sky.start_hour", 8.0) + rules.elapsed_s / maxf(60.0, GameConfig.num("sky.day_length_s", 1800.0)) * 24.0) / 24.0) + 1
	var out: Array[Array] = [["sun", "Day %d on the island" % day, AMBER]]
	var pct: int = int(round(rules.stability))
	var mood: String = "holding well" if pct >= 70 else ("shaken" if pct >= 40 else "close to falling apart")
	out.append(["heart", "Stability %d%%, %s" % [pct, mood], TEAL if pct >= 40 else VisorOverlay.RED])
	var fallen: PackedStringArray = PackedStringArray()
	var next: String = ""
	for kit: BossKitResource in Roster.boss_kits():
		if rules.is_beaten(kit.boss_id):
			fallen.append(kit.display_name)
		elif next.is_empty() and rules.found.has(kit.boss_id) and not rules.is_locked(kit.boss_id):
			next = kit.display_name
	var total: int = Roster.boss_kits().size()
	var beaten: String = "No titan beaten yet" if fallen.is_empty() else "Beaten: %s" % ", ".join(fallen)
	out.append(["skull", "%s. %d of %d left." % [beaten, total - fallen.size(), total], BONE])
	var held: int = 0
	var posts: Array[Node] = director.get_tree().get_nodes_in_group("outposts")
	for node: Node in posts:
		held += 1 if (node as OutpostController).is_reclaimed() else 0
	var lost: int = 0
	for node: Node in director.get_tree().get_nodes_in_group("built_structure"):
		var house: StructureController = node as StructureController
		lost += 1 if house != null and house.current_state == "destroyed" else 0
	out.append(["house", "Outposts retaken: %d of %d. %s" % [held, posts.size(), "No buildings lost." if lost == 0 else ("1 building lies in ruins." if lost == 1 else "%d buildings lie in ruins." % lost)], AMBER])
	var goal: String = "Find the next titan lair. The map is on M."
	if rules.unbeaten().is_empty() and not rules.is_won():
		goal = "The last lair is open. Challenge it to end this."
	elif not next.is_empty():
		goal = "Next: %s. Its lair is on your map (M)." % next
	out.append(["arrow", goal, TEAL])
	return out


func _label(text: String, points: int, color: Color) -> Label:
	var l: Label = Label.new()
	l.text = text
	l.add_theme_font_size_override("font_size", points)
	l.add_theme_color_override("font_color", color)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l


func _draw_icon(on: Control, kind: String, color: Color) -> void:
	var c: Vector2 = Vector2(13, 13)
	match kind:
		"sun":
			on.draw_circle(c, 5.5, color)
			for i: int in 8:
				var way: Vector2 = Vector2.from_angle(i * TAU / 8.0)
				on.draw_line(c + way * 8.0, c + way * 12.0, color, 2.0, true)
		"heart":
			on.draw_polyline(PackedVector2Array([Vector2(1, 14), Vector2(7, 14), Vector2(10, 5), Vector2(15, 22), Vector2(18, 14), Vector2(25, 14)]), color, 2.2, true)
		"skull":
			on.draw_circle(Vector2(13, 11), 9.0, color)
			on.draw_rect(Rect2(8, 16, 10, 7), color)
			for x: float in [9.5, 16.5]:
				on.draw_circle(Vector2(x, 11), 2.6, INK)
			on.draw_line(Vector2(13, 18), Vector2(13, 23), INK, 1.6)
		"house":
			on.draw_colored_polygon(PackedVector2Array([Vector2(13, 2), Vector2(25, 13), Vector2(1, 13)]), color)
			on.draw_rect(Rect2(5, 13, 16, 11), color)
			on.draw_rect(Rect2(11, 17, 5, 7), INK)
		"arrow":
			on.draw_colored_polygon(PackedVector2Array([Vector2(2, 9), Vector2(13, 9), Vector2(13, 3), Vector2(25, 13), Vector2(13, 23), Vector2(13, 17), Vector2(2, 17)]), color)

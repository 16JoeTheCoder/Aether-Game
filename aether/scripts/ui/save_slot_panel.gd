class_name SaveSlotPanel
extends PanelContainer

## Reusable 10-slot singleplayer save browser. `open_for_pause()` enables saving from an active run;
## `open_for_lobby()` shows load/delete only so it can be used from the village armory before a run.
## Each slot is a rich card with IconKit badges and structured save metadata.

signal closed
signal slot_loaded(slot: int)
signal slot_saved(slot: int)

const BONE: Color = VisorOverlay.BONE
const AMBER: Color = VisorOverlay.AMBER
const TEAL: Color = VisorOverlay.TEAL
const MUTED: Color = Color(0.93, 0.9, 0.82, 0.66)
const DANGER: Color = Color(1.0, 0.45, 0.35)
const ICON_KIT_PATH: String = "res://scripts/ui/icon_kit.gd"

var _font: SystemFont
var _built: bool = false
var _lobby_mode: bool = false
var _title: Label
var _subtitle: Label
var _status: Label
var _rows: VBoxContainer
var _kit_script: Script
var _confirm_delete_slot: int = -1
var _confirm_delete_button: Button


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_ensure_built()
	refresh()


func _ensure_built() -> void:
	if _built:
		return
	_built = true
	mouse_filter = Control.MOUSE_FILTER_STOP
	_font = SystemFont.new()
	_font.font_names = PackedStringArray(["Bahnschrift", "DIN Alternate", "Barlow", "Segoe UI", "sans-serif"])
	theme = _make_theme()
	add_theme_stylebox_override("panel", _flat(Color(0.025, 0.045, 0.07, 0.97), Color(BONE, 0.16), 20.0))
	var root: VBoxContainer = VBoxContainer.new()
	root.add_theme_constant_override("separation", 10)
	add_child(root)
	var head: HBoxContainer = HBoxContainer.new()
	root.add_child(head)
	_title = _label("SAVE / LOAD", 28, AMBER)
	_title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	head.add_child(_title)
	var close_btn: Button = _button("CLOSE", _on_close)
	close_btn.name = "CloseButton"
	head.add_child(close_btn)
	_subtitle = _label("10 local singleplayer slots.", 13, MUTED)
	root.add_child(_subtitle)
	_status = _label("", 13, TEAL)
	root.add_child(_status)
	var scroll: ScrollContainer = ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.custom_minimum_size = Vector2(0, 470)
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	root.add_child(scroll)
	_rows = VBoxContainer.new()
	_rows.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_rows.add_theme_constant_override("separation", 6)
	scroll.add_child(_rows)
	var foot: Label = _label("SAVE writes the current singleplayer run. LOAD restores a slot and closes the menu. DELETE asks for a second press.", 12, MUTED)
	foot.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	root.add_child(foot)


func open_for_pause() -> void:
	_ensure_built()
	_lobby_mode = false
	_title.text = "SAVE / LOAD — 10 LOCAL SLOTS"
	_subtitle.text = "Save the current singleplayer run to a slot, or load one."
	_status.text = ""
	visible = true
	refresh()


func open_for_lobby() -> void:
	_ensure_built()
	_lobby_mode = true
	_title.text = "LOAD A SAVED RUN"
	_subtitle.text = "Load or delete one of your 10 local singleplayer slots."
	_status.text = ""
	visible = true
	refresh()


func refresh() -> void:
	_ensure_built()
	_clear_confirm()
	for child: Node in _rows.get_children():
		_rows.remove_child(child)
		child.queue_free()
	var net: NetManager = _net()
	var single: bool = net != null and net.is_singleplayer_session()
	var can_save: bool = not _lobby_mode and single and net != null and net._can_save()
	if _lobby_mode:
		var legacy: Control = _maybe_build_legacy_row()
		if legacy != null:
			_rows.add_child(legacy)
	var slots: Array[Dictionary] = RunSave.list_local_slots()
	for entry: Dictionary in slots:
		_rows.add_child(_build_row(entry, single, can_save))


func _kit() -> Script:
	if _kit_script == null and ResourceLoader.exists(ICON_KIT_PATH):
		_kit_script = load(ICON_KIT_PATH) as Script
	return _kit_script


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


func _meta_chip(icon_id: String, text: String, tint: Color) -> HBoxContainer:
	var chip: HBoxContainer = HBoxContainer.new()
	chip.add_theme_constant_override("separation", 4)
	chip.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if not icon_id.is_empty():
		chip.add_child(_icon_rect(icon_id, tint, 16))
	var lbl: Label = _label(text, 11, Color(BONE, 0.78))
	lbl.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	chip.add_child(lbl)
	return chip


func _maybe_build_legacy_row() -> Control:
	var saved: Dictionary = RunSave.read()
	if str(saved.get("status", "")) != "ok":
		return null
	var data: Dictionary = saved.get("data", {}) as Dictionary
	var row: PanelContainer = PanelContainer.new()
	var style: StyleBoxFlat = _flat(Color(AMBER, 0.08), Color(AMBER, 0.3), 8.0)
	style.border_width_left = 3
	row.add_theme_stylebox_override("panel", style)
	var line: HBoxContainer = HBoxContainer.new()
	line.add_theme_constant_override("separation", 12)
	row.add_child(line)
	line.add_child(_icon_rect("ui_save", AMBER, 32))
	var info: VBoxContainer = VBoxContainer.new()
	info.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	info.add_theme_constant_override("separation", 2)
	line.add_child(info)
	var title: Label = _label("Legacy Host Save — %s" % RunSave.describe(data), 14, BONE)
	title.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	info.add_child(title)
	var note: Label = _label("Saved before slot saves: keep playing it or load it into a local slot from the pause menu.", 11, MUTED)
	note.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	info.add_child(note)
	var load_legacy: Button = _button("LOAD LEGACY", _on_load_legacy)
	load_legacy.custom_minimum_size = Vector2(132, 34)
	load_legacy.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	line.add_child(load_legacy)
	return row


func _slot_data(slot: int) -> Dictionary:
	var saved: Dictionary = RunSave.read_local_slot(slot)
	if str(saved.get("status", "")) != "ok":
		return {}
	var data: Variant = saved.get("data", {})
	if data is Dictionary:
		return data as Dictionary
	return {}


func _first_hero_name(data: Dictionary) -> String:
	var raw: Variant = data.get("characters", {})
	if raw is Dictionary:
		var chars: Dictionary = raw as Dictionary
		for token: Variant in chars.keys():
			var who: Variant = chars[token]
			if who is Dictionary:
				var idx: int = clampi(int((who as Dictionary).get("hero", 0)), 0, maxi(0, Roster.hero_count() - 1))
				return Roster.hero_kit(idx).display_name
	return ""


func _party_summary(data: Dictionary, fallback_hero: String) -> Dictionary:
	var names: Array[String] = []
	var count: int = 0
	var raw: Variant = data.get("characters", {})
	if raw is Dictionary:
		var chars: Dictionary = raw as Dictionary
		count = chars.size()
		for token: Variant in chars.keys():
			var who: Variant = chars[token]
			if who is Dictionary:
				var idx: int = clampi(int((who as Dictionary).get("hero", 0)), 0, maxi(0, Roster.hero_count() - 1))
				var hero_name: String = Roster.hero_kit(idx).display_name
				if not names.has(hero_name):
					names.append(hero_name)
	if count <= 0 and not fallback_hero.is_empty():
		count = 1
		names.append(fallback_hero)
	return {"count": count, "names": names}


func _build_row(entry: Dictionary, single: bool, can_save: bool) -> PanelContainer:
	var slot: int = int(entry.get("slot", 1))
	var exists: bool = bool(entry.get("exists", false))
	var status: String = str(entry.get("status", "none"))
	var ok: bool = status == "ok"
	var row: PanelContainer = PanelContainer.new()
	var style: StyleBoxFlat = _flat(Color(1, 1, 1, 0.05) if ok else Color(0, 0, 0, 0.22), Color(BONE, 0.12), 8.0)
	if ok:
		style.border_color = Color(TEAL, 0.42)
		style.border_width_left = 3
	row.add_theme_stylebox_override("panel", style)
	var line: HBoxContainer = HBoxContainer.new()
	line.add_theme_constant_override("separation", 12)
	row.add_child(line)
	var left: VBoxContainer = VBoxContainer.new()
	left.add_theme_constant_override("separation", 2)
	left.alignment = BoxContainer.ALIGNMENT_CENTER
	left.custom_minimum_size.x = 64
	line.add_child(left)
	var save_icon: TextureRect = _icon_rect("ui_save", AMBER if ok else Color(BONE, 0.3), 30)
	save_icon.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	left.add_child(save_icon)
	var number: Label = _label("SLOT %02d" % slot, 10, AMBER if ok else MUTED, HORIZONTAL_ALIGNMENT_CENTER)
	left.add_child(number)

	var info: VBoxContainer = VBoxContainer.new()
	info.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	info.add_theme_constant_override("separation", 5)
	line.add_child(info)
	var top: HBoxContainer = HBoxContainer.new()
	top.add_theme_constant_override("separation", 8)
	info.add_child(top)
	var name_edit: LineEdit = LineEdit.new()
	name_edit.placeholder_text = "Slot %d" % slot
	name_edit.editable = can_save
	name_edit.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	name_edit.custom_minimum_size.x = 180
	if ok:
		var data: Dictionary = _slot_data(slot)
		var hero: String = str(entry.get("hero", ""))
		var party: Dictionary = _party_summary(data, hero)
		var party_names: Array = party.get("names", []) as Array
		if hero.is_empty() and not party_names.is_empty():
			hero = str(party_names[0])
		name_edit.text = str(entry.get("label", "Slot %d" % slot))
		top.add_child(name_edit)
		var hero_lbl: Label = _label("Hero: %s" % (hero if not hero.is_empty() else "—"), 12, TEAL)
		hero_lbl.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		top.add_child(hero_lbl)
		var saved_at: int = int(entry.get("saved_at", 0))
		var stamp: Label = _label(_format_time(saved_at), 11, MUTED)
		stamp.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		top.add_child(stamp)
		var rules: Dictionary = data.get("rules", {}) as Dictionary
		var beaten_raw: Variant = rules.get("beaten", [])
		var bosses: int = (beaten_raw as Array).size() if beaten_raw is Array else 0
		var total_bosses: int = maxi(1, Roster.boss_kits().size())
		var elapsed: float = float(rules.get("elapsed_s", 0.0))
		var stability: float = float(rules.get("stability", 100.0))
		var flow: HFlowContainer = HFlowContainer.new()
		flow.add_theme_constant_override("h_separation", 14)
		flow.add_theme_constant_override("v_separation", 4)
		info.add_child(flow)
		var joined: String = ", ".join(PackedStringArray(party_names)) if not party_names.is_empty() else "—"
		flow.add_child(_meta_chip("ui_party", "Party %d of %d  ·  %s" % [int(party.get("count", 0)), NetManager.MAX_PLAYERS, joined], TEAL))
		flow.add_child(_meta_chip("ui_skull", "%d of %d bosses beaten" % [bosses, total_bosses], AMBER))
		flow.add_child(_meta_chip("ui_stability", "%d%% stability" % roundi(stability), TEAL if stability >= 50.0 else DANGER))
		flow.add_child(_meta_chip("", "%s played" % _format_duration(elapsed), MUTED))
	else:
		var empty_text: String = ""
		if status == "none":
			empty_text = "Slot %d — Empty (New Save)" % slot
		else:
			var msg: String = str(entry.get("summary", ""))
			if msg.is_empty():
				msg = "Unreadable save"
			empty_text = "Slot %d — %s" % [slot, msg]
		var empty_label: Label = _label(empty_text, 15, Color(BONE, 0.5))
		empty_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		empty_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		top.add_child(empty_label)

	var buttons: HBoxContainer = HBoxContainer.new()
	buttons.add_theme_constant_override("separation", 6)
	buttons.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	line.add_child(buttons)
	var save_btn: Button = _button("OVERWRITE" if ok else "SAVE", func() -> void: _on_save(slot, name_edit))
	save_btn.disabled = not can_save
	save_btn.tooltip_text = "Save the active singleplayer run to this slot" if can_save else "Only available during an active singleplayer run"
	buttons.add_child(save_btn)
	var load_btn: Button = _button("LOAD", func() -> void: _on_load(slot))
	load_btn.disabled = not (ok and single)
	load_btn.tooltip_text = "Load this slot" if (ok and single) else "Only a valid slot in singleplayer can be loaded"
	buttons.add_child(load_btn)
	var delete_btn: Button = _button("DELETE", Callable())
	delete_btn.disabled = not exists
	delete_btn.tooltip_text = "Delete this slot"
	delete_btn.pressed.connect(func() -> void: _on_delete_pressed(slot, delete_btn))
	buttons.add_child(delete_btn)
	return row


func _format_duration(seconds: float) -> String:
	var total: int = int(maxf(0.0, seconds))
	if total < 60:
		return "%ds" % total
	var mins: int = total / 60
	if mins >= 60:
		return "%dh %02dmin" % [mins / 60, mins % 60]
	return "%d min" % mins


func _clear_confirm() -> void:
	if _confirm_delete_button != null and is_instance_valid(_confirm_delete_button):
		_confirm_delete_button.text = "DELETE"
	_confirm_delete_slot = -1
	_confirm_delete_button = null


func _on_delete_pressed(slot: int, button: Button) -> void:
	if _confirm_delete_slot != slot:
		if _confirm_delete_button != null and is_instance_valid(_confirm_delete_button):
			_confirm_delete_button.text = "DELETE"
		_confirm_delete_slot = slot
		_confirm_delete_button = button
		button.text = "CONFIRM?"
		_set_status("Press CONFIRM? again to delete slot %d." % slot)
		return
	_confirm_delete_slot = -1
	_confirm_delete_button = null
	_on_delete(slot)


func _on_save(slot: int, name_edit: LineEdit) -> void:
	var net: NetManager = _net()
	if net == null:
		_set_status("Saving is unavailable right now.")
		return
	var custom: String = ""
	if name_edit != null:
		custom = name_edit.text.strip_edges()
	if custom.is_empty():
		custom = "Slot %d" % slot
	if net.save_local_slot(slot, custom):
		_set_status("Saved to slot %d." % slot)
		refresh()
		slot_saved.emit(slot)
	else:
		_set_status("Could not save: only an active singleplayer run can be saved.")
		refresh()


func _on_load(slot: int) -> void:
	var net: NetManager = _net()
	if net == null or not net.is_singleplayer_session():
		_set_status("Loading slots is singleplayer only.")
		return
	if net.load_local_slot(slot):
		_set_status("Loaded slot %d." % slot)
		slot_loaded.emit(slot)
	else:
		_set_status("Slot %d could not be loaded." % slot)
		refresh()


func _on_load_legacy() -> void:
	var net: NetManager = _net()
	if net == null or not net.is_singleplayer_session():
		_set_status("Loading slots is singleplayer only.")
		return
	if net.resume_run():
		_set_status("Loaded the legacy host save.")
		slot_loaded.emit(0)
	else:
		_set_status("The legacy host save could not be loaded.")
		refresh()


func _on_delete(slot: int) -> void:
	var net: NetManager = _net()
	if net != null:
		net.delete_local_slot(slot)
	else:
		RunSave.delete_local_slot(slot)
	_set_status("Deleted slot %d." % slot)
	refresh()


func _on_close() -> void:
	closed.emit()


func _set_status(text: String) -> void:
	if _status != null:
		_status.text = text


func _format_time(unix: int) -> String:
	if unix <= 0:
		return "—"
	return Time.get_datetime_string_from_unix_time(unix, true)


func _net() -> NetManager:
	if not is_inside_tree():
		return null
	return get_tree().get_first_node_in_group("net_manager") as NetManager


func _flat(color: Color, border: Color = Color.TRANSPARENT, pad: float = 10.0) -> StyleBoxFlat:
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
	t.default_font_size = 15
	t.set_color("font_color", "Label", BONE)
	t.set_stylebox("normal", "Button", _flat(Color(BONE, 0.07), Color.TRANSPARENT, 7.0))
	t.set_stylebox("hover", "Button", _flat(Color(AMBER, 0.24), Color.TRANSPARENT, 7.0))
	t.set_stylebox("pressed", "Button", _flat(Color(AMBER, 0.5), Color.TRANSPARENT, 7.0))
	t.set_stylebox("disabled", "Button", _flat(Color(BONE, 0.03), Color.TRANSPARENT, 7.0))
	t.set_stylebox("focus", "Button", _flat(Color.TRANSPARENT, AMBER, 7.0))
	t.set_stylebox("normal", "LineEdit", _flat(Color(0, 0, 0, 0.4), Color(BONE, 0.2), 6.0))
	t.set_stylebox("read_only", "LineEdit", _flat(Color(0, 0, 0, 0.2), Color(BONE, 0.08), 6.0))
	t.set_color("font_color", "Button", BONE)
	t.set_color("font_hover_color", "Button", Color.WHITE)
	t.set_color("font_disabled_color", "Button", Color(BONE, 0.35))
	t.set_color("font_color", "LineEdit", BONE)
	t.set_color("font_uneditable_color", "LineEdit", Color(BONE, 0.6))
	return t


func _label(text: String, points: int, color: Color = BONE, align: HorizontalAlignment = HORIZONTAL_ALIGNMENT_LEFT) -> Label:
	var l: Label = Label.new()
	l.text = text
	l.horizontal_alignment = align
	l.add_theme_font_size_override("font_size", points)
	l.add_theme_color_override("font_color", color)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l


func _button(text: String, action: Callable) -> Button:
	var b: Button = Button.new()
	b.text = text
	b.custom_minimum_size = Vector2(0, 30)
	b.focus_mode = Control.FOCUS_NONE
	if action.is_valid():
		b.pressed.connect(action)
	UiMotion.button(b)
	return b

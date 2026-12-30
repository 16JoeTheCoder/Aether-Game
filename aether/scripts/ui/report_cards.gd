class_name ReportCards
extends Control

## The report cards: a small strip after a titan falls, and full cards on the end-of-run summary. All cards are made
## with the HUD and only filled later. Takes no mouse, waits for cutscenes, and leaves by itself.

const MAX: int = 5
const PAPER: Color = Color(0.94, 0.89, 0.76)
const INK: Color = Color(0.17, 0.11, 0.08)
const FADED: Color = Color(0.17, 0.11, 0.08, 0.62)
const RED: Color = Color(0.68, 0.1, 0.06)
const GOLD: Color = Color(0.93, 0.68, 0.14)
const FULL: Vector2 = Vector2(214, 366)
const OWN: Vector2 = Vector2(250, 134)
const SMALL: Vector2 = Vector2(166, 114)
const PORTRAITS: String = "res://assets/ui/hero_portraits/%s.png"

enum Style { FULL_CARD, STRIP_OWN, STRIP_SMALL }


## One sheet of paper, drawn whole, so its size never depends on a layout pass.
class Card:
	extends Control

	var data: Dictionary = {}
	var style: int = Style.FULL_CARD
	var player: String = ""
	var portrait: Texture2D
	var font: Font
	## 0 no stamp yet, 1 stamped. Above 1 the stamp is still coming down.
	var stamp: float = 1.0:
		set(value):
			stamp = value
			queue_redraw()

	func _init() -> void:
		mouse_filter = Control.MOUSE_FILTER_IGNORE

	func _line(at: Vector2, text: String, points: int, color: Color, width: float, align: HorizontalAlignment = HORIZONTAL_ALIGNMENT_CENTER) -> void:
		var fitted: int = points
		while fitted > 8 and font.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, fitted).x > width:
			fitted -= 1
		draw_string(font, at, text, align, width, fitted, color)

	## Returns the height used.
	func _wrapped(at: Vector2, text: String, points: int, color: Color, width: float, rows: int, align: HorizontalAlignment = HORIZONTAL_ALIGNMENT_CENTER) -> float:
		var fitted: int = points
		while fitted > 9 and font.get_multiline_string_size(text, align, width, fitted).y > font.get_height(fitted) * rows + 1.0:
			fitted -= 1
		draw_multiline_string(font, at + Vector2(0, font.get_ascent(fitted)), text, align, width, fitted, rows, color)
		return minf(font.get_multiline_string_size(text, align, width, fitted).y, font.get_height(fitted) * rows)

	## Paper with a torn lower edge, like a receipt.
	func _paper() -> void:
		var edge: PackedVector2Array = PackedVector2Array([Vector2.ZERO, Vector2(size.x, 0), Vector2(size.x, size.y - 5.0)])
		var teeth: int = int(size.x / 12.0)
		for i: int in teeth:
			edge.append(Vector2(size.x - (i + 0.5) * size.x / teeth, size.y))
			edge.append(Vector2(size.x - (i + 1.0) * size.x / teeth, size.y - 5.0))
		var shadow: PackedVector2Array = PackedVector2Array()
		for p: Vector2 in edge:
			shadow.append(p + Vector2(4, 4))
		draw_colored_polygon(shadow, Color(0, 0, 0, 0.35))
		draw_colored_polygon(edge, PAPER)

	func _portrait(at: Rect2) -> void:
		draw_rect(at, Color(0.11, 0.14, 0.2))
		if portrait != null:
			draw_texture_rect(portrait, at, false)
		else:
			_line(at.position + Vector2(0, at.size.y * 0.68), str(data.get("name", "?")).left(1), int(at.size.y * 0.55), PAPER, at.size.x)
		draw_rect(at, INK, false, 2.0)

	func _dashes(y: float) -> void:
		draw_dashed_line(Vector2(10, y), Vector2(size.x - 10, y), FADED, 1.0, 4.0)

	func _stamp(centre: Vector2, points: int) -> void:
		if stamp <= 0.0:
			return
		var tier: int = int(data.get("tier", 0))
		var ink: Color = Color(CookedBadge.INKS[clampi(tier, 0, 4)], clampf(2.0 - stamp, 0.0, 0.9))
		var text: String = CookedBadge.word(tier).to_upper()
		var wide: float = font.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, points).x + 18.0
		var tall: float = points * 1.5
		draw_set_transform(centre, -0.16, Vector2.ONE * maxf(1.0, stamp))
		draw_rect(Rect2(-wide * 0.5, -tall * 0.5, wide, tall), ink, false, 3.0)
		draw_rect(Rect2(-wide * 0.5 + 4.0, -tall * 0.5 + 4.0, wide - 8.0, tall - 8.0), ink, false, 1.0)
		draw_string(font, Vector2(-wide * 0.5, points * 0.36), text, HORIZONTAL_ALIGNMENT_CENTER, wide, points, ink)
		draw_set_transform(Vector2.ZERO)

	func _crown(centre: Vector2, wide: float) -> void:
		var h: float = wide * 0.55
		var at: Vector2 = centre - Vector2(wide, h) * 0.5
		var shape: PackedVector2Array = PackedVector2Array([at + Vector2(0, h), at + Vector2(0, h * 0.15), at + Vector2(wide * 0.26, h * 0.55),
			at + Vector2(wide * 0.5, 0), at + Vector2(wide * 0.74, h * 0.55), at + Vector2(wide, h * 0.15), at + Vector2(wide, h)])
		draw_colored_polygon(shape, GOLD)
		shape.append(shape[0])
		draw_polyline(shape, INK, 1.6, true)

	func _draw() -> void:
		if data.is_empty() or font == null:
			return
		_paper()
		var most: bool = bool(data.get("most_cooked", false))
		if most:
			draw_rect(Rect2(1, 1, size.x - 2, size.y - 8), GOLD, false, 4.0)
		if style == Style.FULL_CARD:
			_draw_full(most)
		else:
			_draw_strip(most)

	func _draw_full(most: bool) -> void:
		var w: float = size.x
		if most:
			draw_rect(Rect2(0, 0, w, 24), GOLD)
			_line(Vector2(0, 17), "MOST COOKED", 15, INK, w)
			_crown(Vector2(22, 12), 22)
			_crown(Vector2(w - 22, 12), 22)
		else:
			_line(Vector2(0, 17), "REPORT CARD", 12, FADED, w)
		_portrait(Rect2(w * 0.5 - 40, 29, 80, 80))
		_line(Vector2(8, 128), str(data.get("name", "")), 18, INK, w - 16)
		if not player.is_empty():
			_line(Vector2(8, 142), player, 11, FADED, w - 16)
		_dashes(149)
		_wrapped(Vector2(8, 153), str(data.get("title", "")), 17, RED, w - 16, 2)
		_wrapped(Vector2(12, 197), str(data.get("roast", "")), 13, INK, w - 24, 3)
		_dashes(250)
		var y: float = 254.0
		var lines: Array = data.get("lines", [])
		for text: String in lines.slice(0, 5 if lines.size() > 5 else 6):
			_line(Vector2(10, y + 11), text, 11, INK, w - 20, HORIZONTAL_ALIGNMENT_LEFT)
			y += 14.0
		_stamp(Vector2(w * 0.5, size.y - 26.0), 21)

	func _draw_strip(most: bool) -> void:
		var w: float = size.x
		var big: bool = style == Style.STRIP_OWN
		var face: float = 56.0 if big else 38.0
		_portrait(Rect2(8, 8, face, face))
		var x: float = face + 16.0
		_line(Vector2(x, 21 if big else 20), str(data.get("name", "")), 16 if big else 13, INK, w - x - (26 if most else 8), HORIZONTAL_ALIGNMENT_LEFT)
		_wrapped(Vector2(x, 25 if big else 23), str(data.get("title", "")), 14 if big else 12, RED, w - x - 8, 2, HORIZONTAL_ALIGNMENT_LEFT)
		if most:
			_crown(Vector2(w - 16, 14), 22)
		if big:
			_wrapped(Vector2(10, 67), str(data.get("roast", "")), 12, INK, w - 20, 2)
		else:
			_line(Vector2(8, 66), "MOST COOKED" if most else "", 12, RED, w - 16)
		_stamp(Vector2(w * 0.5, size.y - 22.0), 17 if big else 14)


## Put into the summary panel by the HUD.
var full_row: HBoxContainer
var _strip: HBoxContainer
var _full: Array[Card] = []
var _small: Array[Card] = []
var _font: Font
var _faces: Dictionary = {}
var _waiting: Array = []
var _left: float = 0.0
var _shown: Tween


func setup(font: Font) -> void:
	_font = font
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	full_row = _row(8)
	full_row.visible = false
	_strip = _row(8)
	_strip.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	_strip.offset_top = -274.0
	_strip.offset_bottom = -140.0
	_strip.visible = false
	add_child(_strip)
	for i: int in MAX:
		_full.append(_card(full_row))
		_small.append(_card(_strip))
	for i: int in Roster.hero_count():
		var id: StringName = Roster.hero_kit(i).hero_id
		if ResourceLoader.exists(PORTRAITS % id):
			_faces[id] = load(PORTRAITS % id) as Texture2D


func _row(gap: int) -> HBoxContainer:
	var row: HBoxContainer = HBoxContainer.new()
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	row.add_theme_constant_override("separation", gap)
	return row


func _card(into: Control) -> Card:
	var card: Card = Card.new()
	card.font = _font
	card.size_flags_vertical = Control.SIZE_SHRINK_END
	card.visible = false
	into.add_child(card)
	return card


func _fill(card: Card, data: Dictionary, style: int, size_now: Vector2) -> void:
	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	var peer: int = int(data.get("peer", 0))
	card.data = data
	card.style = style
	card.player = net.get_display_name(peer) if net != null else ""
	if card.player == str(data.get("name", "")):
		card.player = ""
	card.portrait = _faces.get(data.get("hero", &""))
	card.custom_minimum_size = size_now
	card.visible = true
	card.queue_redraw()


## The strip waits here until no cutscene is playing.
func queue_strip(cards: Array) -> void:
	_waiting = cards.duplicate()


func is_strip_showing() -> bool:
	return _strip.visible


func is_strip_waiting() -> bool:
	return not _waiting.is_empty()


func drop_strip() -> void:
	_waiting = []
	_strip.visible = false


func show_strip(cards: Array, local_peer: int) -> void:
	_waiting = []
	for i: int in MAX:
		_small[i].visible = false
		if i < cards.size():
			var own: bool = int((cards[i] as Dictionary).get("peer", 0)) == local_peer
			_fill(_small[i], cards[i], Style.STRIP_OWN if own else Style.STRIP_SMALL, OWN if own else SMALL)
	_strip.visible = not cards.is_empty()
	_left = GameConfig.num("cooked_ui.strip_s", 9.0)
	_strip.modulate.a = 0.0
	_strip.position.x = -60.0
	_present(_small, cards.size(), _strip)
	if cards.any(func(c: Dictionary) -> bool: return int(c.get("peer", 0)) == local_peer):
		VoicePlayer.hero(local_peer, "report_roast")


## Full cards side by side, stamped one after another.
func show_full(cards: Array) -> void:
	for i: int in MAX:
		_full[i].visible = false
		if i < cards.size():
			_fill(_full[i], cards[i], Style.FULL_CARD, FULL)
	full_row.visible = not cards.is_empty()
	_present(_full, cards.size(), null)


func clear_full() -> void:
	full_row.visible = false


func full_cards() -> Array[Card]:
	return _full.filter(func(c: Card) -> bool: return c.visible)


func _present(cards: Array[Card], count: int, slide: Control) -> void:
	if _shown != null and _shown.is_valid():
		_shown.kill()
	var n: int = mini(count, MAX)
	if n == 0:
		return
	_shown = create_tween().set_parallel(true)
	_shown.set_ignore_time_scale(true)
	if slide != null:
		_shown.tween_property(slide, "modulate:a", 1.0, 0.25)
		_shown.tween_property(slide, "position:x", 0.0, 0.3).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	var gap: float = GameConfig.num("cooked_ui.stamp_gap_s", 0.3)
	for i: int in n:
		var card: Card = cards[i]
		card.stamp = 0.0
		card.modulate.a = 0.0
		var at: float = 0.15 + i * gap
		_shown.tween_property(card, "modulate:a", 1.0, 0.15).set_delay(at)
		_shown.tween_property(card, "stamp", 1.0, 0.16).from(1.9).set_delay(at + 0.2).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN)
		_shown.tween_callback(AudioMixer.play_ui.bind("hitstop_bass")).set_delay(at + 0.34)


func _process(delta: float) -> void:
	if CutsceneDirector.is_playing():
		if _strip.visible:
			# Come back after the scene.
			_waiting = _small.filter(func(c: Card) -> bool: return c.visible).map(func(c: Card) -> Dictionary: return c.data)
			_strip.visible = false
		return
	if not _waiting.is_empty():
		var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
		show_strip(_waiting, net.get_local_peer_id() if net != null else 1)
	elif _strip.visible:
		_left -= delta
		_strip.modulate.a = minf(_strip.modulate.a, clampf(_left / 0.5, 0.0, 1.0))
		if _left <= 0.0:
			_strip.visible = false

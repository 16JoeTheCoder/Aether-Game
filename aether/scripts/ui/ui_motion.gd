class_name UiMotion
extends RefCounted

## The one place panels and buttons move. Only looks are animated: a panel takes input the moment it opens, a closing
## one takes none, and is_open() is what the game asks instead of `visible`. Numbers: game_config.json "ui_motion".

const CLOSING: StringName = &"ui_closing"
const TWEEN: StringName = &"ui_tween"


static func num(key: String, fallback: float) -> float:
	return GameConfig.num("ui_motion." + key, fallback)


static func is_open(node: Control) -> bool:
	return node != null and node.visible and not node.has_meta(CLOSING)


## `node` fades, `body` (itself when left out) grows a little into place. `slide` also lifts the body from below;
## only for bodies no container places.
static func set_open(node: Control, open: bool, body: Control = null, slide: bool = false) -> void:
	if open == is_open(node):
		return
	var part: Control = body if body != null else node
	_stop(node)
	var tween: Tween = node.create_tween().set_parallel(true)
	tween.set_ignore_time_scale(true)
	node.set_meta(TWEEN, tween)
	var small: Vector2 = Vector2.ONE * num("scale_from", 0.95)
	if open:
		var fresh: bool = not node.visible
		node.remove_meta(CLOSING)
		node.visible = true
		node.mouse_behavior_recursive = Control.MOUSE_BEHAVIOR_INHERITED
		if fresh:
			node.modulate.a = 0.0
			part.scale = small
		part.pivot_offset = part.size * 0.5
		var time: float = num("open_s", 0.2)
		tween.tween_property(node, "modulate:a", 1.0, time)
		tween.tween_property(part, "scale", Vector2.ONE, time).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
		if slide:
			if fresh:
				part.position.y = num("slide_px", 18.0)
			tween.tween_property(part, "position:y", 0.0, time).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	else:
		node.set_meta(CLOSING, true)
		node.mouse_behavior_recursive = Control.MOUSE_BEHAVIOR_DISABLED
		part.pivot_offset = part.size * 0.5
		var time: float = num("close_s", 0.14)
		tween.tween_property(node, "modulate:a", 0.0, time)
		tween.tween_property(part, "scale", small, time)
		if slide:
			tween.tween_property(part, "position:y", num("slide_px", 18.0), time)
		tween.chain().tween_callback(func() -> void:
			node.visible = false
			node.remove_meta(CLOSING))


## Gone at once, for scene changes.
static func drop(node: Control) -> void:
	_stop(node)
	node.visible = false
	node.remove_meta(CLOSING)


static func _stop(node: Control) -> void:
	if node.has_meta(TWEEN):
		var old: Tween = node.get_meta(TWEEN) as Tween
		if old != null and old.is_valid():
			old.kill()


## Every button under `root` swells under the pointer and dips when pressed.
static func buttons(root: Node) -> void:
	for found: Node in root.find_children("*", "Button", true, false):
		button(found as Button)


static func button(b: Button) -> void:
	var to: Callable = func(amount: float) -> void:
		b.pivot_offset = b.size * 0.5
		var tween: Tween = b.create_tween()
		tween.set_ignore_time_scale(true)
		tween.tween_property(b, "scale", Vector2.ONE * amount, num("button_s", 0.12)).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	b.mouse_entered.connect(func() -> void: to.call(1.0 if b.disabled else num("hover_scale", 1.025)))
	b.mouse_exited.connect(func() -> void: to.call(1.0))
	b.button_down.connect(func() -> void: to.call(num("press_scale", 0.97)))
	b.button_up.connect(func() -> void: to.call(num("hover_scale", 1.025) if b.is_hovered() else 1.0))

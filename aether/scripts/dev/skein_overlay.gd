class_name SkeinOverlay
extends CanvasLayer

## Tweak World readout of Skein's motor: what state she is in, how fast, what she holds and whom she has in her sights.
## In the world: the arc the motor promised when the line caught (violet) against the one she really flew (amber),
## her anchor, and the foe a fresh click would kick.

const AHEAD_S: float = 1.6
const TRAIL: int = 150
const PROMISED: Color = Color(0.72, 0.6, 1.0)
const FLOWN: Color = Color(1.0, 0.72, 0.28)
const LOCKED: Color = Color(1.0, 0.3, 0.24)

var _text: Label
var _lines: ImmediateMesh = ImmediateMesh.new()
var _drawing: MeshInstance3D
var _promised: PackedVector3Array = PackedVector3Array()
var _flown: PackedVector3Array = PackedVector3Array()
var _state: int = -1
var _lock: Node3D
var _caught_at: float = 0.0
var _off: float = 0.0
## When states and locks changed, in the last three seconds.
var _turns: Array[int] = []
var _locks: Array[int] = []
var _casts: int = 0


func _ready() -> void:
	name = "SkeinOverlay"
	layer = 60
	process_physics_priority = 50
	_text = Label.new()
	_text.position = Vector2(24.0, 210.0)
	_text.add_theme_font_size_override("font_size", 15)
	_text.add_theme_color_override("font_outline_color", Color(0.02, 0.02, 0.04))
	_text.add_theme_constant_override("outline_size", 5)
	_text.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_text)
	var paint: StandardMaterial3D = StandardMaterial3D.new()
	paint.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	paint.vertex_color_use_as_albedo = true
	paint.no_depth_test = true
	_drawing = MeshInstance3D.new()
	_drawing.mesh = _lines
	_drawing.material_override = paint
	_drawing.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_drawing.top_level = true
	add_child(_drawing)


func _skein() -> SkeinHero:
	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	return net.get_local_hero() as SkeinHero if net != null else null


func _physics_process(_delta: float) -> void:
	_lines.clear_surfaces()
	var hero: SkeinHero = _skein()
	if hero == null or not hero.has_motor():
		_text.text = "Play Skein to see her motor here"
		return
	var motor: SkeinMotor = hero.get_motor()
	var now: int = Time.get_ticks_msec()
	if motor.state != _state:
		_state = motor.state
		_turns.append(now)
		if _state == SkeinMotor.State.SWING:
			_promised = promise(hero)
			_flown.clear()
	if motor.probe.lock != _lock:
		_lock = motor.probe.lock
		_locks.append(now)
	for list: Array[int] in [_turns, _locks]:
		while not list.is_empty() and list[0] < now - 3000:
			list.pop_front()
	if _flown.size() < TRAIL:
		_flown.append(hero.global_position)
		var i: int = _flown.size() - 1
		if _state == SkeinMotor.State.SWING and i < _promised.size():
			_off = _flown[i].distance_to(_promised[i])
	_draw_world(motor)
	_write(hero, motor)


## Runs a copy of the motor ahead with the keys as they are now and nothing in the way.
static func promise(hero: SkeinHero) -> PackedVector3Array:
	var path: PackedVector3Array = PackedVector3Array()
	var motor: SkeinMotor = hero.get_motor()
	var twin: SkeinMotor = SkeinMotor.new()
	for entry: Dictionary in motor.get_property_list():
		if int(entry["usage"]) & PROPERTY_USAGE_SCRIPT_VARIABLE:
			var value: Variant = motor.get(entry["name"])
			twin.set(entry["name"], value.duplicate() if value is Array or value is Dictionary else value)
	var want: SkeinMotor.Intent = SkeinMotor.Intent.new()
	for entry: Dictionary in hero.get_intent().get_property_list():
		if int(entry["usage"]) & PROPERTY_USAGE_SCRIPT_VARIABLE:
			want.set(entry["name"], hero.get_intent().get(entry["name"]))
	want.line_pressed = false
	want.jump_pressed = false
	var at: Vector3 = hero.global_position
	var step: float = 1.0 / float(Engine.physics_ticks_per_second)
	for i: int in int(AHEAD_S / step):
		path.append(at)
		at += twin.step(want, at, step) * step
		twin.events.clear()
		if twin.state != SkeinMotor.State.SWING:
			break
	return path


func _draw_world(motor: SkeinMotor) -> void:
	_strip(_promised, PROMISED)
	_strip(_flown, FLOWN)
	var hold: Vector3 = motor.anchor() if motor.is_on_line() else Vector3.INF
	if hold != Vector3.INF:
		_cross(hold, 0.8, PROMISED)
	var foe: Vector3 = motor.probe.lock_point()
	if foe != Vector3.INF:
		_cross(foe, 1.1, LOCKED)


func _strip(points: PackedVector3Array, tint: Color) -> void:
	if points.size() < 2:
		return
	_lines.surface_begin(Mesh.PRIMITIVE_LINE_STRIP)
	for point: Vector3 in points:
		_lines.surface_set_color(tint)
		_lines.surface_add_vertex(point + SkeinMotor.GRIP)
	_lines.surface_end()


func _cross(at: Vector3, size: float, tint: Color) -> void:
	_lines.surface_begin(Mesh.PRIMITIVE_LINES)
	for axis: Vector3 in [Vector3.RIGHT, Vector3.UP, Vector3.BACK]:
		for way: float in [-size, size]:
			_lines.surface_set_color(tint)
			_lines.surface_add_vertex(at + axis * way)
	_lines.surface_end()


func _write(hero: SkeinHero, motor: SkeinMotor) -> void:
	var speed: Vector3 = hero.velocity
	var hold: Vector3 = motor.anchor() if motor.is_on_line() else Vector3.INF
	var foe: Node3D = motor.probe.lock
	var casts: int = motor.probe.casts - _casts
	_casts = motor.probe.casts
	_text.text = "%s  %.2f s\n%.1f m/s   along %.1f   up %.1f\nline: %s\nsights: %s\narc off by %.2f m   (violet promised, amber flown)\n%.1f states/s   %.1f locks/s   %d rays this tick" % [
		SkeinMotor.State.keys()[motor.state], motor.state_age(),
		speed.length(), SkeinMotor.flat(speed).length(), speed.y,
		"none" if hold == Vector3.INF else "%.0f m long, %.0f m above" % [motor.length, hold.y - hero.global_position.y],
		"nobody" if not is_instance_valid(foe) else "%s, %.0f m" % [foe.name, foe.global_position.distance_to(hero.global_position)],
		_off, _turns.size() / 3.0, _locks.size() / 3.0, casts]

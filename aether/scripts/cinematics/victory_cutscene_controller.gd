class_name VictoryCutsceneController
extends Node3D

## Eight seconds around the fallen titan. Runs on wall-clock time, so hit-stop cannot stretch it.

const BAR: float = 0.11

var _playing: bool = false
var _started_ms: int = 0
var _length_s: float = 8.0
var _focus: Vector3 = Vector3.ZERO
var _states: Array = []
var _camera: Camera3D
var _previous: Camera3D
var _bars: CanvasLayer


func _ready() -> void:
	GameEvents.victory_cutscene_started.connect(play)


func is_playing() -> bool:
	return _playing


func play(at: Vector3, states: Array) -> void:
	if _playing:
		return
	_playing = true
	_started_ms = Time.get_ticks_msec()
	_length_s = GameConfig.num("boss_colossus.victory_cutscene_duration_s", 8.0)
	_focus = at
	_states = states
	_previous = get_viewport().get_camera_3d()
	_camera = Camera3D.new()
	_camera.fov = 50.0
	_camera.far = 2600.0
	var lens: CameraAttributesPractical = CameraAttributesPractical.new()
	lens.dof_blur_far_enabled = true
	lens.dof_blur_far_distance = 60.0
	lens.dof_blur_far_transition = 40.0
	lens.dof_blur_amount = 0.05
	_camera.attributes = lens
	add_child(_camera)
	_camera.make_current()
	_build_bars()
	_place()


func _build_bars() -> void:
	_bars = CanvasLayer.new()
	_bars.layer = 50
	add_child(_bars)
	for top: bool in [true, false]:
		var bar: ColorRect = ColorRect.new()
		bar.color = Color.BLACK
		bar.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		if top:
			bar.anchor_bottom = BAR
		else:
			bar.anchor_top = 1.0 - BAR
		_bars.add_child(bar)


func _process(_delta: float) -> void:
	if _playing:
		_place()
		if Time.get_ticks_msec() - _started_ms >= int(_length_s * 1000.0):
			_finish()


func _ground(at: Vector3) -> float:
	var world: WorldGenerator = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
	return world.get_terrain_height_at(at) if world != null else _focus.y


## Two shots: a wide orbit of the titan, then a low push in on the crew.
func _place() -> void:
	var t: float = clampf((Time.get_ticks_msec() - _started_ms) / (_length_s * 1000.0), 0.0, 1.0)
	var target: Vector3 = _focus + Vector3.UP * 3.0
	var hero: Node3D = null
	for node: Node in get_tree().get_nodes_in_group("heroes"):
		if not bool(node.call("is_eliminated")):
			hero = node as Node3D
			break
	var spot: Vector3
	if t < 0.62 or hero == null:
		var k: float = smoothstep(0.0, 0.62, t)
		var angle: float = lerpf(0.4, 2.1, k)
		spot = _focus + Vector3(cos(angle) * lerpf(46.0, 30.0, k), lerpf(20.0, 8.0, k), sin(angle) * lerpf(46.0, 30.0, k))
	else:
		var k: float = smoothstep(0.62, 1.0, t)
		var away: Vector3 = hero.global_position - _focus
		away.y = 0.0
		away = away.normalized() if away.length() > 1.0 else Vector3.BACK
		spot = hero.global_position + away * lerpf(7.0, 3.6, k) + away.cross(Vector3.UP) * lerpf(2.6, 1.1, k) + Vector3.UP * 0.9
		target = hero.global_position + Vector3.UP * 1.3
	spot.y = maxf(spot.y, _ground(spot) + 0.8)
	if spot.distance_to(target) > 0.5:
		_camera.look_at_from_position(spot, target)


func _finish() -> void:
	_playing = false
	if is_instance_valid(_previous):
		_previous.make_current()
	_camera.queue_free()
	_bars.queue_free()
	GameEvents.run_completed.emit(true, {"victory": true, "colossus_pos": _focus, "squad_states": _states, "duration_s": _length_s})

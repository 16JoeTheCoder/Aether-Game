class_name CutsceneDirector
extends Node3D

## Plays every scene in data/cutscenes.json: a scene is a list of shots, a shot is a camera move around something plus
## what is said, heard and shown. The host starts a scene for everybody; each player can end their own (hold F).
## Nothing pauses. While a scene runs the host shields whoever still watches and holds boss attacks, raids and the
## clocks that can lose the run, for `max_hold_s` at most. A peer that joins meanwhile simply does not see it.
## All timing comes from the data, so the dedicated server keeps time without a camera or a model.

const DATA_PATH: String = "res://data/cutscenes.json"
const BAR: float = 0.12
const SKIP_HOLD_S: float = 0.45
## A camera path is checked in this many pieces.
const VIEW_STEPS: int = 8

## Bots and tests watch nothing.
static var auto_skip: bool = false

static var _data: Dictionary = {}
static var _local_playing: bool = false
## Host: who still watches, and until when that protects anybody.
static var _watching: Dictionary[int, bool] = {}
static var _hold_until_ms: int = 0

var _scene_id: String = ""
var _shots: Array = []
var _facts: Dictionary = {}
var _shot: int = -1
var _shot_ms: int = 0
var _look_at: Vector3 = Vector3.ZERO
## Turned this far, the shot has nothing in its way.
var _swing: float = 0.0
var _rise: float = 0.0
var _skip_s: float = 0.0
var _skip_armed: bool = false
var _camera: Camera3D
var _previous: Camera3D
var _overlay: CanvasLayer
var _title: Label
var _subtitle: Label
var _caption: Label
var _hint: Label
## Host: scenes that wait for the running one.
var _queue: Array[Array] = []


func _ready() -> void:
	add_to_group("cutscenes")
	_reset()
	GameEvents.victory_cutscene_started.connect(_on_victory)
	GameEvents.desperate_last_stand_triggered.connect(func() -> void: play("village_falls", {}))
	multiplayer.peer_disconnected.connect(func(peer_id: int) -> void: _watching.erase(peer_id))


func _exit_tree() -> void:
	_reset()


static func _reset() -> void:
	_local_playing = false
	_watching.clear()
	_hold_until_ms = 0


# --- Questions others ask ------------------------------------------------------------------------

## On this machine, right now.
static func is_playing() -> bool:
	return _local_playing


## Host: bosses, raids and losing clocks wait.
static func is_holding() -> bool:
	return Time.get_ticks_msec() < _hold_until_ms and not _watching.is_empty()


## Host: this player watches and cannot be hurt.
static func is_shielded(peer_id: int) -> bool:
	return is_holding() and _watching.has(peer_id)


static func data() -> Dictionary:
	if _data.is_empty():
		_data = JSON.parse_string(FileAccess.get_file_as_string(DATA_PATH)) as Dictionary
	return _data


static func length_of(id: String) -> float:
	var sum: float = 0.0
	for shot: Dictionary in data()["scenes"][id]["shots"]:
		sum += float(shot["s"])
	return sum


## A dying boss takes this long to fall, so that its scene is slow motion without touching the engine's clock.
static func boss_fall_s() -> float:
	return float(data()["boss_fall_s"])


static func card_of(boss_id: StringName) -> String:
	return str((data()["cards"] as Dictionary).get(String(boss_id), ""))


# --- Starting and ending -------------------------------------------------------------------------

## Host: `facts` fills the {words} in the texts and names the place or the boss. Waits when another scene runs.
func play(id: String, facts: Dictionary) -> void:
	if not NetProtocol.is_server_authority() or not (data()["scenes"] as Dictionary).has(id):
		return
	if is_holding():
		_queue.append([id, facts])
	else:
		_start(id, facts)


## Host: ends what runs and drops what waits, for a scene that cannot wait.
func cut_to(id: String, facts: Dictionary) -> void:
	if NetProtocol.is_server_authority():
		_queue.clear()
		_start(id, facts)


func _start(id: String, facts: Dictionary) -> void:
	_watching.clear()
	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	for hero: Node in get_tree().get_nodes_in_group("heroes"):
		_watching[int(hero.call("get_peer_id"))] = true
	_hold_until_ms = Time.get_ticks_msec() + int(minf(length_of(id) + 0.6, float(data()["max_hold_s"])) * 1000.0)
	if net == null or not net.is_networked():
		_rpc_play(id, facts)
	else:
		_rpc_play.rpc(id, facts)


@rpc("authority", "call_local", "reliable")
func _rpc_play(id: String, facts: Dictionary) -> void:
	_open(id, facts)


func _on_victory(at: Vector3, states: Array) -> void:
	_queue.clear()
	var world: WorldGenerator = _world()
	_open("victory", {"at": at, "states": states, "about": world.get_plan().describe() if world != null and world.get_plan() != null else ""})


func _open(id: String, facts: Dictionary) -> void:
	if _local_playing:
		_close()
	_scene_id = id
	_facts = facts
	_shots = data()["scenes"][id]["shots"]
	_local_playing = true
	_skip_s = 0.0
	_skip_armed = false
	_shot = -1
	if not NetManager.is_dedicated():
		_build()
	_next_shot()
	# The victory scene always runs its length: the summary behind it is what players skip to, not past.
	if auto_skip and id != "victory":
		skip()


func skip() -> void:
	if not _local_playing:
		return
	_close()
	if NetProtocol.is_server_authority():
		_stopped_watching(1)
	else:
		_rpc_stopped.rpc_id(1)


@rpc("any_peer", "call_remote", "reliable")
func _rpc_stopped() -> void:
	if NetProtocol.is_server_authority():
		_stopped_watching(multiplayer.get_remote_sender_id())


func _stopped_watching(peer_id: int) -> void:
	_watching.erase(peer_id)


func _close() -> void:
	_local_playing = false
	var ended: String = _scene_id
	_scene_id = ""
	if _camera != null:
		var hud: CanvasLayer = get_node_or_null("../../HudLayer") as CanvasLayer
		if hud != null:
			hud.visible = true
		if is_instance_valid(_previous):
			_previous.make_current()
		_camera.queue_free()
		_overlay.queue_free()
		_camera = null
		_overlay = null
	if ended == "victory":
		GameEvents.run_completed.emit(true, {"victory": true, "colossus_pos": _facts["at"], "squad_states": _facts["states"], "duration_s": length_of("victory")})


# --- Frame ---------------------------------------------------------------------------------------

func _process(delta: float) -> void:
	if not _queue.is_empty() and not is_holding() and not _local_playing and NetProtocol.is_server_authority():
		var next: Array = _queue.pop_front()
		_start(next[0], next[1])
	if not _local_playing:
		return
	var shot: Dictionary = _shots[_shot]
	var t: float = (Time.get_ticks_msec() - _shot_ms) / (float(shot["s"]) * 1000.0)
	if t >= 1.0:
		_next_shot()
		return
	if _camera == null:
		return
	_place(shot, t)
	# A key that was already down when the scene began does not end it.
	var down: bool = Input.is_action_pressed("interact_f")
	_skip_armed = _skip_armed or not down
	_skip_s = _skip_s + delta if down and _skip_armed else 0.0
	_hint.modulate.a = 0.55 + 0.45 * _skip_s / SKIP_HOLD_S
	if _skip_s >= SKIP_HOLD_S:
		skip()


func _next_shot() -> void:
	_shot += 1
	_shot_ms = Time.get_ticks_msec()
	if _shot >= _shots.size():
		skip()
		return
	if _camera == null:
		return
	var shot: Dictionary = _shots[_shot]
	_look_at = Vector3.INF
	_find_clear_view(shot)
	_place(shot, 0.0)
	_camera.reset_physics_interpolation()
	_say(_title, shot.get("title", ""))
	_say(_subtitle, shot.get("subtitle", ""))
	_say(_caption, shot.get("caption", ""))
	var focus: Dictionary = _focus_of(str(shot["focus"]))
	var at: Vector3 = focus["at"]
	var size: float = float(focus["height"]) if bool(shot.get("scaled", false)) else 6.0
	if shot.has("clip") and focus["actor"] is BossBase:
		(focus["actor"] as BossBase).act(str(shot["clip"]))
	if shot.has("sound"):
		if str(shot["sound"]) == "boss_roar":
			VfxManager.sound("boss_roar", _camera.global_position)
		else:
			AudioMixer.play_ui(str(shot["sound"]))
	match str(shot.get("effect", "")):
		"dust":
			VfxManager.dust(at, size * 0.6)
		"explosion":
			VfxManager.explosion(at + Vector3.UP * 3.0, 9.0)
		"spark":
			VfxManager.spark(at + Vector3.UP, Vector3.UP, Color(1.0, 0.85, 0.5), 30)


## What a shot turns around: {at, yaw, height, actor}.
func _focus_of(what: String) -> Dictionary:
	var world: WorldGenerator = _world()
	var out: Dictionary = {"at": _facts.get("at", Vector3.ZERO), "yaw": 0.0, "height": 2.0, "actor": null}
	match what.get_slice(":", 0):
		"boss":
			var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
			var boss: BossBase = director.get_boss_by_id(StringName(str(_facts.get("boss", "")))) if director != null else null
			if boss != null:
				out = {"at": boss.global_position, "yaw": boss.get_facing(), "height": boss.get_body_size(), "actor": boss}
			else:
				out["height"] = 10.0
		"lair":
			for lair: Dictionary in world.get_lairs() if world != null else [] as Array[Dictionary]:
				if String(lair["id"]) == what.get_slice(":", 1):
					out["at"] = lair["pos"]
					out["yaw"] = (lair["node"] as Node3D).global_rotation.y
		"settlement":
			var places: Array[Dictionary] = world.get_sites("settlement") if world != null else [] as Array[Dictionary]
			if not places.is_empty():
				out["at"] = places[world.get_seed() % places.size()]["pos"]
				out["yaw"] = float(places[world.get_seed() % places.size()]["yaw"])
		"village":
			out["at"] = Vector3.ZERO
		"trophy":
			out["at"] = world.get_trophy_spot(StringName(str(_facts.get("boss", "")))) if world != null else Vector3.ZERO
		"hero":
			for node: Node in get_tree().get_nodes_in_group("heroes"):
				if not bool(node.call("is_eliminated")):
					var hero: Node3D = node as Node3D
					var away: Vector3 = hero.global_position - (out["at"] as Vector3)
					out = {"at": hero.global_position, "yaw": atan2(-away.x, -away.z), "height": 1.8, "actor": hero}
					break
	return out


## Tries the shot as written, then turned to either side and raised, and keeps the first whose whole camera path is
## free and always sees the subject, or else the best one.
func _find_clear_view(shot: Dictionary) -> void:
	var focus: Dictionary = _focus_of(str(shot["focus"]))
	var unit: float = float(focus["height"]) if bool(shot.get("scaled", false)) else 1.0
	var target: Vector3 = (focus["at"] as Vector3) + Vector3.UP * float(shot["look"]) * unit
	var space: PhysicsDirectSpaceState3D = get_world_3d().direct_space_state
	var probe: SphereShape3D = SphereShape3D.new()
	probe.radius = 0.8
	var near: PhysicsShapeQueryParameters3D = PhysicsShapeQueryParameters3D.new()
	near.shape = probe
	near.collision_mask = 1 | 2
	var best: float = INF
	var best_view: Vector2 = Vector2.ZERO
	for rise: float in [0.0, 0.12, 0.3]:
		for turn: float in [0.0, 25.0, -25.0, 50.0, -50.0, 80.0, -80.0, 120.0, -120.0, 180.0]:
			_swing = deg_to_rad(turn)
			_rise = rise
			var blocked: float = 0.0
			var last: Vector3 = Vector3.INF
			for step: int in VIEW_STEPS + 1:
				var spot: Vector3 = _above_ground(_spot_of(shot, focus, unit, float(step) / VIEW_STEPS), target)
				near.transform.origin = spot
				near.motion = Vector3.ZERO
				if not space.intersect_shape(near, 1).is_empty():
					blocked += 1.5
				elif last.is_finite():
					# A thin wall between two steps.
					near.transform.origin = last
					near.motion = spot - last
					if space.cast_motion(near)[0] < 1.0:
						blocked += 1.5
				blocked += minf(_things_between(spot, spot.lerp(target, 0.8), focus["actor"] as Node) * 0.25, 0.75)
				last = spot
				# The last stretch belongs to the subject itself.
				var ray: PhysicsRayQueryParameters3D = PhysicsRayQueryParameters3D.create(spot, spot.lerp(target, 0.72), 1 | 2)
				if not space.intersect_ray(ray).is_empty():
					blocked += 1.0
			blocked += absf(turn) * 0.002 + rise
			if blocked < best:
				best = blocked
				best_view = Vector2(_swing, rise)
			if blocked < 0.6:
				break
		if best < 0.6:
			break
	_swing = best_view.x
	_rise = best_view.y


## Visible things on a line, for props that have no collider. Ground tiles and whole forests are too big to count.
func _things_between(from: Vector3, to: Vector3, subject: Node) -> int:
	var found: int = 0
	for id: int in RenderingServer.instances_cull_ray(from, to, get_world_3d().scenario):
		var thing: MeshInstance3D = instance_from_id(id) as MeshInstance3D
		if thing == null or not thing.is_visible_in_tree() or (subject != null and subject.is_ancestor_of(thing)):
			continue
		var size: float = (thing.global_transform * thing.get_aabb()).get_longest_axis_size()
		if size > 1.0 and size < 30.0:
			found += 1
	return found


func _spot_of(shot: Dictionary, focus: Dictionary, unit: float, k: float) -> Vector3:
	var from: Array = shot["from"]
	var to: Array = shot["to"]
	var turn: float = float(focus["yaw"]) + _swing + deg_to_rad(lerpf(float(from[0]), float(to[0]), k))
	var dist: float = lerpf(float(from[1]), float(to[1]), k) * unit
	return (focus["at"] as Vector3) + Vector3(sin(turn) * dist, lerpf(float(from[2]), float(to[2]), k) * unit + dist * _rise, cos(turn) * dist)


func _place(shot: Dictionary, t: float) -> void:
	var focus: Dictionary = _focus_of(str(shot["focus"]))
	var unit: float = float(focus["height"]) if bool(shot.get("scaled", false)) else 1.0
	var k: float = smoothstep(0.0, 1.0, t) * 0.7 + t * 0.3
	var at: Vector3 = focus["at"]
	var target: Vector3 = at + Vector3.UP * float(shot["look"]) * unit
	# What moves is followed softly.
	_look_at = target if _look_at == Vector3.INF else _look_at.lerp(target, 1.0 - exp(-6.0 * get_process_delta_time()))
	var spot: Vector3 = _spot_of(shot, focus, unit, k)
	_camera.fov = lerpf(float(shot["fov"][0]), float(shot["fov"][1]), k)
	spot = _above_ground(spot, _look_at)
	var shake: float = float(shot.get("shake", 0.0)) * (1.0 - t) * 0.25
	var ms: float = Time.get_ticks_msec() * 0.001
	spot += Vector3(sin(ms * 41.0), sin(ms * 53.0), sin(ms * 37.0)) * shake
	if spot.distance_to(_look_at) > 0.5:
		_camera.look_at_from_position(spot, _look_at)


## Lifts the camera until no hill stands between it and what it shows.
func _above_ground(spot: Vector3, target: Vector3) -> Vector3:
	var world: WorldGenerator = _world()
	if world == null:
		return spot
	var lift: float = 0.0
	for i: int in 7:
		var share: float = i / 8.0
		var on_line: Vector3 = spot.lerp(target, share)
		lift = maxf(lift, (maxf(world.get_terrain_height_at(on_line), WorldGenerator.WATER_Y) + 0.9 * (1.0 - share) - on_line.y) / (1.0 - share))
	return spot + Vector3.UP * lift


func _world() -> WorldGenerator:
	return get_tree().get_first_node_in_group("world_generator") as WorldGenerator


# --- Bars and words ------------------------------------------------------------------------------

func _build() -> void:
	var hud: CanvasLayer = get_node_or_null("../../HudLayer") as CanvasLayer
	if hud != null:
		hud.visible = false
	_previous = get_viewport().get_camera_3d()
	_camera = Camera3D.new()
	_camera.far = 2600.0
	_camera.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	add_child(_camera)
	_camera.make_current()
	_overlay = CanvasLayer.new()
	_overlay.layer = 50
	add_child(_overlay)
	for top: bool in [true, false]:
		var bar: ColorRect = ColorRect.new()
		bar.color = Color.BLACK
		bar.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		_overlay.add_child(bar)
		var edge: String = "anchor_bottom" if top else "anchor_top"
		bar.set(edge, 0.0 if top else 1.0)
		bar.create_tween().tween_property(bar, edge, BAR if top else 1.0 - BAR, 0.35).set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_CUBIC)
	# Words live in the letterbox bands so they never cover the subject in the picture.
	_title = _words(46, 0.004, BAR - 0.004, HORIZONTAL_ALIGNMENT_LEFT, Color(1.0, 0.95, 0.85))
	_subtitle = _words(22, 1.0 - BAR + 0.004, 0.996, HORIZONTAL_ALIGNMENT_LEFT, Color(1.0, 0.78, 0.42))
	_caption = _words(24, 1.0 - BAR + 0.004, 0.996, HORIZONTAL_ALIGNMENT_CENTER, Color(1.0, 0.97, 0.9))
	_hint = _words(16, 0.935, 0.995, HORIZONTAL_ALIGNMENT_RIGHT, Color(1, 1, 1))
	_hint.text = "hold F to skip"


func _words(size: int, top: float, bottom: float, align: HorizontalAlignment, color: Color) -> Label:
	var label: Label = Label.new()
	label.anchor_left = 0.06
	label.anchor_right = 0.94
	label.anchor_top = top
	label.anchor_bottom = bottom
	label.horizontal_alignment = align
	label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	label.add_theme_font_override("font", Fx.sign_font())
	label.add_theme_font_size_override("font_size", size)
	label.add_theme_color_override("font_color", color)
	label.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.8))
	label.add_theme_constant_override("shadow_offset_y", 3)
	_overlay.add_child(label)
	return label


func _say(label: Label, words: String) -> void:
	label.text = words.format(_facts)
	label.modulate.a = 0.0
	if not label.text.is_empty():
		var tw: Tween = label.create_tween()
		tw.tween_interval(0.15)
		tw.tween_property(label, "modulate:a", 1.0, 0.35)

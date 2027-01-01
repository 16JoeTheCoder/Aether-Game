class_name SkeinAnimator
extends HeroRigAnimator

## Skein's attachments & Pass 3 swinging/wall-run pose controller:
## spinnerets on both wrists, chest knot, four loom legs, alternating-hand grip IK,
## body alignment to swing line, backswing/bottom swing clips, freefall, and tilted wall-run.

const PARTS: String = "res://assets/models/web_slinger/"
## Hip position, tilt outwards and knee bend of each leg.
const LEGS: Array[Array] = [
	[Vector3(-0.08, 0.1, -0.05), 0.75, 1.35], [Vector3(0.08, 0.1, -0.05), -0.75, 1.35],
	[Vector3(-0.08, -0.04, -0.05), 1.75, 1.0], [Vector3(0.08, -0.04, -0.05), -1.75, 1.0],
]

var _legs: Array[Node3D] = []
var _shins: Array[Node3D] = []
var _open: float = 0.0
var _flurry_until_ms: int = 0
var _sense: bool = false
var _swing_anchor: Vector3 = Vector3.INF
var _swing_right: bool = true
var _swing_phase_clip: String = ""
var _wall_side: int = 0
## SkeinMotor.State, or -1 for the old controller.
var _mode: int = -1
var _sail: SkeinSail


func _ready() -> void:
	super()
	for side: String in ["l", "r"]:
		get_socket("wrist_" + side).add_child(Identity.model(PARTS + "wrist_spinneret_lod0.glb", Vector3(0.1, 0.1, 0.1), _kit.accent_color))
	get_socket("chest_core").add_child(Identity.model(PARTS + "chest_emblem_lod0.glb", Vector3(0.15, 0.15, 0.03), _kit.accent_color))
	for spec: Array in LEGS:
		var leg: Node3D = Identity.model(PARTS + "loom_leg_lod0.glb", Vector3(0.05, 1.2, 0.05), _kit.accent_color)
		leg.position = spec[0]
		get_socket("back_flaps").add_child(leg)
		var shin: Node3D = leg.find_child("Shin", true, false) as Node3D
		var claw: Node3D = leg.find_child("Claw", true, false) as Node3D
		if shin != null and claw != null:
			claw.reparent(shin)
		_legs.append(leg)
		_shins.append(shin)
	for part: Node in _model.find_children("*", "GeometryInstance3D", true, false):
		(part as GeometryInstance3D).physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	for key: String in ["wrist_l", "wrist_r", "chest_core", "back_flaps"]:
		_materials.append_array(SurfaceKit.dress(get_socket(key), SHADER))
	_pose_legs(0.0)
	_sail = SkeinSail.new()
	_model.find_child("Skeleton3D", true, false).add_child(_sail)


func set_mode(mode: int) -> void:
	# A flourish is for the free air: a line, a wall or the sail has its own pose, at once.
	if mode != _mode and _override.begins_with("trick_") and mode in [SkeinMotor.State.SWING, SkeinMotor.State.WALLRUN, SkeinMotor.State.CLING, SkeinMotor.State.GLIDE, SkeinMotor.State.ZIP]:
		_override_until_ms = 0
	_mode = mode


func set_grip(at: Vector3, right_hand: bool = true) -> void:
	_swing_anchor = at
	_swing_right = right_hand
	if _modifier == null:
		return
	if at == Vector3.INF:
		_modifier.grip = Vector3.INF
		_modifier.grip_l = Vector3.INF
	elif right_hand:
		_modifier.grip = at
		_modifier.grip_l = Vector3.INF
	else:
		_modifier.grip = Vector3.INF
		_modifier.grip_l = at


func set_wall_side(side: int) -> void:
	_wall_side = side


func set_sense(active: bool) -> void:
	_sense = active


## The legs stab in turns for a moment.
func flurry(seconds: float) -> void:
	_flurry_until_ms = Time.get_ticks_msec() + int(seconds * 1000.0)


func _has_jets() -> bool:
	return false


func _uses_authored_flight() -> bool:
	return false


func get_leg_count() -> int:
	return _legs.size() if _open > 0.02 else 0


func update_pose(state: int, velocity: Vector3, yaw: float, on_floor: bool, max_bank: float, delta: float) -> void:
	# Align body tilt to the swing line (pendulum tension) or lean away from wall during wall-run.
	if _swing_anchor != Vector3.INF:
		var rope_up: Vector3 = (_swing_anchor - (global_position + Vector3.UP * WAIST)).normalized()
		var fwd: Vector3 = Vector3(sin(yaw), 0.0, cos(yaw))
		var right_vec: Vector3 = Vector3(cos(yaw), 0.0, -sin(yaw))
		var rope_pitch: float = clampf(rope_up.dot(fwd) * 0.95, -0.75, 0.75)
		var rope_roll: float = clampf(-rope_up.dot(right_vec) * 0.85, -0.65, 0.65)
		set_extra_tilt(rope_pitch, rope_roll)
		var behind: bool = rope_up.dot(fwd) > 0.18 and velocity.y < 1.5
		_swing_phase_clip = "swing_back" if behind else "swing_bottom"
	elif _wall_side != 0:
		set_extra_tilt(0.18, float(_wall_side) * -0.42)
		_swing_phase_clip = ""
	elif _mode == SkeinMotor.State.AIRBORNE and velocity.y < -19.0:
		# Head first along the way she falls.
		set_extra_tilt(clampf(atan2(-velocity.y, Vector2(velocity.x, velocity.z).length()) - 0.38, 0.0, 1.0), 0.0)
		_swing_phase_clip = ""
	else:
		set_extra_tilt(0.0, 0.0)
		_swing_phase_clip = ""
	super(state, velocity, yaw, on_floor, max_bank, delta)
	_sail.set_open(_mode == SkeinMotor.State.GLIDE, velocity.length(), delta)
	var wanted: bool = _sense or get_origin_tier() == GameTypes.OriginTier.OMEGA_SUIT
	_open = move_toward(_open, 1.0 if wanted else 0.0, delta * 2.6)
	_pose_legs(Time.get_ticks_msec() * 0.001)


## Fast landings roll into the slide; she only stands them out when she has all but stopped.
func trigger_landing(heavy: bool, horizontal_speed: float = 0.0) -> void:
	super(heavy and horizontal_speed < 10.5, horizontal_speed)
	if horizontal_speed >= 10.5:
		_loco_until_ms = mini(_loco_until_ms, Time.get_ticks_msec() + 430)


func _clip_for(state: int, velocity: Vector3, on_floor: bool) -> String:
	var now: int = Time.get_ticks_msec()
	if now < _override_until_ms and not _override.is_empty() and not (_override_standing and (_moving or not on_floor)):
		return _override
	match _mode:
		SkeinMotor.State.GLIDE:
			return "skein_glide" if velocity.y > -20.0 else "skein_dive"
		SkeinMotor.State.SKIP:
			return "skein_skip_r" if _swing_right else "skein_skip_l"
		SkeinMotor.State.ZIP:
			return "skein_skip_r" if _swing_right else "skein_skip_l"
		SkeinMotor.State.SLIDE_ROLL:
			if now >= _loco_until_ms:
				return "skein_slide"
		SkeinMotor.State.CLING:
			return "skein_cling"
		SkeinMotor.State.AIRBORNE:
			if velocity.y < -19.0:
				return "skein_dive"
			if velocity.length() > 15.0 and not (now < _loco_until_ms and not _loco_clip.is_empty()):
				return "skein_soar"
	if _swing_anchor != Vector3.INF and state == GameTypes.MovementState.FLIGHT_CRUISE:
		if not _swing_phase_clip.is_empty() and _has_clip(_swing_phase_clip):
			return _swing_phase_clip
		return "swing_bottom"
	if _wall_side != 0 and not on_floor:
		var wall_clip: String = "wall_run_r" if _wall_side > 0 else "wall_run_l"
		if _has_clip(wall_clip):
			return wall_clip
	return super(state, velocity, on_floor)


func _pose_legs(t: float) -> void:
	var stabbing: bool = Time.get_ticks_msec() < _flurry_until_ms
	for i: int in _legs.size():
		_legs[i].visible = _open > 0.02
		var sway: float = sin(t * 1.7 + i * 1.9) * 0.07
		var stab: float = maxf(0.0, sin(t * 26.0 + i * 1.6)) if stabbing else 0.0
		var tilt: float = float(LEGS[i][1]) * lerpf(0.15, 1.0, _open) * (1.0 - 0.35 * stab) + sway
		_legs[i].basis = Basis(Vector3.BACK, tilt) * Basis(Vector3.RIGHT, 0.7 * stab) * Basis(Vector3.UP, PI)
		_legs[i].scale = Vector3.ONE * lerpf(0.4, 1.0, _open)
		if _shins[i] != null:
			_shins[i].rotation.x = -lerpf(2.7, float(LEGS[i][2]) * (1.0 - 0.7 * stab), _open) + sway

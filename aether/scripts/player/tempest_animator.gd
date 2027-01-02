class_name TempestAnimator
extends HeroRigAnimator

## Tempest's extras on the shared rig: the weapon in the right fist, the full storm-god flight/hover
## state machine (TempestPoses + BlendSpace2D + HeroFlightModifier), the cape and the Odinforce regalia.

const AXE: String = "res://assets/models/shared_attachments/storm_axe_lod0.glb"
const GRIP_BASIS: Basis = Basis.IDENTITY
const HOVER_IDLES: Array[String] = ["tempest_hover_a", "tempest_hover_b", "tempest_hover_c"]
const MOVES: Dictionary = {
	"idle_grounded": {"loop": true, "in": 0.30},
	"idle_var_a": {"loop": true, "in": 0.50},
	"idle_var_b": {"loop": true, "in": 0.50},
	"slope_stance": {"loop": true, "in": 0.30},
	"freefall": {"loop": true, "in": 0.30},
	"tempest_hover": {"loop": true, "in": 0.42},
	"tempest_hover_a": {"loop": true, "in": 0.48},
	"tempest_hover_b": {"loop": true, "in": 0.48},
	"tempest_hover_c": {"loop": true, "in": 0.48},
	"tempest_hover_fwd": {"loop": true, "in": 0.36},
	"tempest_hover_back": {"loop": true, "in": 0.36},
	"tempest_hover_strafe_l": {"loop": true, "in": 0.36},
	"tempest_hover_strafe_r": {"loop": true, "in": 0.36},
	"tempest_hover_rise": {"loop": true, "in": 0.36},
	"tempest_hover_sink": {"loop": true, "in": 0.36},
	"tempest_drift": {"loop": true, "in": 0.36},
	"tempest_cruise": {"loop": true, "in": 0.36},
	"tempest_cruise_fwd": {"loop": true, "in": 0.36},
	"tempest_cruise_bank_l": {"loop": true, "in": 0.32},
	"tempest_cruise_bank_r": {"loop": true, "in": 0.32},
	"tempest_cruise_climb": {"loop": true, "in": 0.34},
	"tempest_cruise_dive": {"loop": true, "in": 0.34},
	"tempest_cruise_strafe_l": {"loop": true, "in": 0.34},
	"tempest_cruise_strafe_r": {"loop": true, "in": 0.34},
	"tempest_boost": {"loop": true, "in": 0.28},
	"tempest_boost_charge": {"loop": true, "in": 0.28},
	"tempest_boost_bank_l": {"loop": true, "in": 0.28},
	"tempest_boost_bank_r": {"loop": true, "in": 0.28},
	"tempest_boost_up": {"loop": true, "in": 0.28},
	"tempest_boost_down": {"loop": true, "in": 0.28},
	"tempest_flight_cruise": {"loop": true, "in": 0.36},
	"tempest_flight_boost": {"loop": true, "in": 0.28},
	"tempest_boost_surge": {"in": 0.14, "out": 0.22},
	"tempest_boost_brake": {"in": 0.16, "out": 0.26},
	"tempest_takeoff_launch": {"in": 0.12, "out": 0.24},
	"tempest_hover_to_cruise": {"in": 0.16, "out": 0.22},
	"tempest_cruise_to_boost": {"in": 0.14, "out": 0.20},
	"tempest_land_recover": {"in": 0.10, "out": 0.24},
	"tempest_crash_recover": {"in": 0.12, "out": 0.26},
	"tempest_drive_a": {"in": 0.04, "out": 0.16, "body": "auto"},
	"tempest_drive_b": {"in": 0.04, "out": 0.16, "body": "auto"},
	"tempest_drive_heavy": {"in": 0.04, "out": 0.18, "body": "full"},
	"tempest_throw_windup_release": {"in": 0.04, "out": 0.16, "body": "auto"},
	"hammer_throw": {"in": 0.04, "out": 0.16, "body": "auto"},
	"tempest_recall_tug": {"loop": true, "in": 0.08, "out": 0.14, "body": "auto"},
	"tempest_recall_wait": {"loop": true, "in": 0.06, "out": 0.10, "body": "auto"},
	"tempest_recall_catch": {"in": 0.02, "out": 0.16, "body": "auto"},
	"tempest_q_windup": {"in": 0.06, "out": 0.10, "body": "auto"},
	"tempest_q_blast": {"in": 0.03, "out": 0.16, "body": "auto"},
	"tempest_e_jump": {"in": 0.04, "out": 0.12, "body": "full"},
	"tempest_e_slam": {"in": 0.03, "out": 0.18, "body": "full"},
	"call_strike": {"in": 0.08, "out": 0.16, "body": "full"},
	"slam_impact_pose": {"in": 0.03, "out": 0.18, "body": "full"},
}

enum Lane { HANG, DRIFT, CRUISE, BOOST }

var _grip_pivot: Node3D
var _hammer: Node3D
var _held: bool = true
var _cape: TempestCape
var _regalia: TempestRegalia

var _lane: int = Lane.HANG
var _lane_state: int = GameTypes.MovementState.GROUNDED
var _vert_drift: int = 0
var _steer: Vector2 = Vector2.ZERO
var _hover_pick: int = 0
var _hover_time: float = 0.0
var _peak: float = 0.0
var _pace_clip: String = ""
var _pace_until_ms: int = 0
var _brake_ready_ms: int = 0
var _past: Vector3 = Vector3.ZERO
var _sway: Vector3 = Vector3.ZERO
var _sway_speed: Vector3 = Vector3.ZERO
var _look: Vector3 = Vector3.ZERO


func _ready() -> void:
	super()
	var skeleton: Skeleton3D = find_child("Skeleton3D", true, false) as Skeleton3D
	_regalia = TempestRegalia.new()
	add_child(_regalia)
	_regalia.setup(self, skeleton)
	_cape = TempestCape.new()
	add_child(_cape)
	_cape.setup(self, skeleton)
	_arm()


func _author_own(skeleton: Skeleton3D) -> void:
	TempestPoses.fill(_player, skeleton)
	_moves = _moves.duplicate()
	_moves.merge(MOVES, true)


func _space_count() -> int:
	return 3


func _add_spaces(tree: AnimationNodeBlendTree, into: AnimationNodeTransition, first: int) -> void:
	# Key each BlendSpace2D under a clip name present in AnimationPlayer so _has_clip() passes in _set_base_clip().
	# Drift: x to his left, y ahead. Cruise/Boost: x into a left bank, y into a climb.
	var spaces: Dictionary = {
		"tempest_hover": {
			"node": "tempest_drift",
			"center": "tempest_hover_a",
			"pts": {
				"tempest_hover_strafe_l": Vector2.RIGHT,
				"tempest_hover_strafe_r": Vector2.LEFT,
				"tempest_hover_fwd": Vector2.DOWN,
				"tempest_hover_back": Vector2.UP,
			},
		},
		"tempest_flight_cruise": {
			"node": "tempest_cruise",
			"center": "tempest_cruise_fwd",
			"pts": {
				"tempest_cruise_bank_l": Vector2.RIGHT,
				"tempest_cruise_bank_r": Vector2.LEFT,
				"tempest_cruise_climb": Vector2.DOWN,
				"tempest_cruise_dive": Vector2.UP,
			},
		},
		"tempest_flight_boost": {
			"node": "tempest_boost",
			"center": "tempest_boost_charge",
			"pts": {
				"tempest_boost_bank_l": Vector2.RIGHT,
				"tempest_boost_bank_r": Vector2.LEFT,
				"tempest_boost_up": Vector2.DOWN,
				"tempest_boost_down": Vector2.UP,
			},
		},
	}
	var input: int = first
	for clip_key: String in spaces:
		var spec: Dictionary = spaces[clip_key]
		var node_name: String = str(spec["node"])
		var space: AnimationNodeBlendSpace2D = AnimationNodeBlendSpace2D.new()
		space.sync = true
		_add_point(space, str(spec["center"]), Vector2.ZERO)
		var pts: Dictionary = spec["pts"] as Dictionary
		for clip: String in pts:
			_add_point(space, clip, pts[clip] as Vector2)
		tree.add_node(StringName(node_name), space, Vector2(-520, 120 * input))
		into.set_input_name(input, "s_" + node_name)
		tree.connect_node(&"base_trans", input, StringName(node_name))
		_clip_slots[clip_key] = StringName("s_" + node_name)
		input += 1


func _add_point(space: AnimationNodeBlendSpace2D, clip: String, at: Vector2) -> void:
	var node: AnimationNodeAnimation = AnimationNodeAnimation.new()
	node.animation = StringName(clip)
	space.add_blend_point(node, at, -1, StringName(clip))


func weapon_path() -> String:
	return AXE


static func crown(weapon: Node3D, crowned: bool) -> void:
	for part: Node in weapon.find_children("Crown*", "Node3D", true, false):
		(part as Node3D).visible = crowned


func _arm() -> void:
	if _grip_pivot == null:
		_grip_pivot = Node3D.new()
		_grip_pivot.name = "AxeGripPivot"
		get_socket("hand_r").add_child(_grip_pivot)
	if _hammer != null:
		_hammer.queue_free()
	var tier: int = get_origin_tier()
	_hammer = Identity.model(weapon_path(), Vector3(0.6, 0.4, 0.4), Color(0.3, 0.34, 0.4))
	var size_scale: float = 0.92 if tier == GameTypes.OriginTier.MK1_SCRAP else (1.12 if tier == GameTypes.OriginTier.OMEGA_SUIT else 1.0)
	_hammer.transform = Transform3D(GRIP_BASIS.scaled(Vector3.ONE * size_scale), Vector3.ZERO)
	_hammer.visible = _held
	crown(_hammer, tier == GameTypes.OriginTier.OMEGA_SUIT)
	_grip_pivot.add_child(_hammer)
	dress_weapon(_hammer)


## A new Mark reforges the weapon in a flash of lightning.
func set_origin_tier(tier: int) -> void:
	var changed: bool = tier != get_origin_tier()
	super(tier)
	if not changed or _hammer == null:
		return
	_arm()
	# The lobby's display stand changes quietly.
	if get_parent() is PetrelHero and get_parent().is_node_ready():
		var at: Vector3 = get_socket("hand_r").global_position
		VfxManager.lightning(at + Vector3.UP * 50.0, at)
		Fx.pulse(get_parent().get_parent(), at, 2.4, _kit.emissive_color, 0.5, true)


func set_hammer_in_hand(held: bool) -> void:
	_held = held
	_hammer.visible = held


func is_hammer_in_hand() -> bool:
	return _hammer.visible


func get_weapon() -> Node3D:
	return _hammer


## Exact world transform of the held axe inside hand_r (works even while hidden during a throw),
## so the returning StormHammer aligns seamlessly into Tempest's palm with zero pop.
func get_weapon_world_transform() -> Transform3D:
	if is_instance_valid(_hammer) and _hammer.is_inside_tree():
		return _hammer.global_transform
	if is_instance_valid(_grip_pivot) and _grip_pivot.is_inside_tree():
		return _grip_pivot.global_transform
	return get_socket("hand_r").global_transform


func get_cape() -> TempestCape:
	return _cape


func get_regalia() -> TempestRegalia:
	return _regalia


## Forged steel, worn edges and lit runes, for the weapon in the fist and the one in the air.
func dress_weapon(weapon: Node3D) -> void:
	crown(weapon, get_origin_tier() == GameTypes.OriginTier.OMEGA_SUIT)
	_regalia.dress_weapon(weapon, get_origin_tier())


## Odin's helmet, burning eyes and a live weapon, for as long as the Odinforce lasts.
func set_odinforce(active: bool) -> void:
	_regalia.show_helmet(active)
	_regalia.set_blaze(1.0 if active else 0.0)
	_regalia.set_weapon_charge(1.0 if active else 0.0)
	_cape.set_storm(1.0 if active else 0.0)
	_cape.gust(global_position + global_basis.z * 2.0, 1.0)


func set_look(way: Vector3) -> void:
	_look = way


func trigger_takeoff() -> void:
	_takeoff_count += 1
	_pace("tempest_takeoff_launch")


func trigger_flight_brake() -> void:
	var now: int = Time.get_ticks_msec()
	if now > _brake_ready_ms:
		_brake_ready_ms = now + 700
		_pace("tempest_boost_brake")


func _pace(clip: String) -> void:
	if not _has_clip(clip):
		return
	_pace_clip = clip
	_pace_until_ms = Time.get_ticks_msec() + int(maxf(0.05, _player.get_animation(clip).length - _blend(clip, "out", 0.14)) * 1000.0)


func _has_jets() -> bool:
	return false


func _read_flight(state: int, velocity: Vector3, yaw: float, flying: bool, delta: float) -> void:
	var step: float = maxf(delta, 0.001)
	var speed: float = velocity.length()
	var ahead: Vector3 = Vector3(sin(yaw), 0.0, cos(yaw))
	var left: Vector3 = Vector3(cos(yaw), 0.0, -sin(yaw))
	var accel: Vector3 = ((velocity - _past) / step).limit_length(75.0)
	_past = velocity
	# Critically-damped heavy storm-god inertia spring (smooth, zero jitter).
	_sway_speed += ((-accel / 165.0).limit_length(0.48) - _sway) * 65.0 * step - _sway_speed * 13.0 * step
	_sway = (_sway + _sway_speed * step).limit_length(0.60)
	_peak = maxf(speed, _peak - 42.0 * step)
	if not flying:
		_lane = Lane.HANG
		_vert_drift = 0
		if _pace_clip != "tempest_takeoff_launch":
			_pace_until_ms = 0
		_lane_state = state
		return
	if state == GameTypes.MovementState.FLIGHT_BOOST and _lane_state != state:
		_pace("tempest_boost_surge")
	_lane_state = state
	var turn: float = clampf(angle_difference(_last_yaw, yaw) / step, -3.5, 3.5)
	var course: float = velocity.dot(ahead) / maxf(speed, 0.1)
	var climb: float = velocity.y / maxf(speed, 0.1)
	if state == GameTypes.MovementState.FLIGHT_BOOST:
		_lane = Lane.BOOST
	elif speed > (6.5 if _lane == Lane.CRUISE else 10.0) and course > (0.30 if _lane == Lane.CRUISE else 0.50):
		_lane = Lane.CRUISE
	elif speed > (1.4 if _lane == Lane.DRIFT else 2.8):
		_lane = Lane.DRIFT
	else:
		_lane = Lane.HANG
	# Hysteresis for vertical hover rise/sink so diagonal hovering never flickers clips.
	if _lane == Lane.DRIFT:
		var vert_ratio: float = absf(velocity.y) / maxf(speed, 0.1)
		if _vert_drift == 0 and vert_ratio > 0.84:
			_vert_drift = 1 if velocity.y > 0.0 else -1
		elif _vert_drift != 0 and (vert_ratio < 0.62 or signf(velocity.y) != float(_vert_drift)):
			_vert_drift = 0
	else:
		_vert_drift = 0
	var goal: Vector2
	if _lane == Lane.DRIFT or _lane == Lane.HANG:
		goal = Vector2(velocity.dot(left), velocity.dot(ahead)) / 12.0
	else:
		goal = Vector2(turn / 2.0 + velocity.dot(left) / maxf(speed, 1.0) * 0.85, climb * 1.2)
	_steer = _steer.lerp(goal.limit_length(1.0), 1.0 - exp(-4.5 * step))
	if _tree != null:
		_tree.set(&"parameters/tempest_drift/blend_position", _steer)
		_tree.set(&"parameters/tempest_cruise/blend_position", _steer)
		_tree.set(&"parameters/tempest_boost/blend_position", _steer)
	var now: int = Time.get_ticks_msec()
	if state != GameTypes.MovementState.FLIGHT_BOOST and speed < 18.0 and _peak > 42.0 and accel.dot(velocity) < -32.0 * speed and now > _brake_ready_ms:
		_brake_ready_ms = now + 900
		_pace("tempest_boost_brake")
	_hover_time += delta
	if _has_clip(HOVER_IDLES[_hover_pick]) and _hover_time > _player.get_animation(HOVER_IDLES[_hover_pick]).length:
		_hover_time = 0.0
		_hover_pick = (_hover_pick + 1) % HOVER_IDLES.size()


func _flight_clip_for(state: int, velocity: Vector3) -> String:
	if state == GameTypes.MovementState.FLIGHT_BOOST or _lane == Lane.BOOST:
		return _prefer("tempest_flight_boost", "tempest_boost_charge")
	if _lane == Lane.CRUISE or (state == GameTypes.MovementState.FLIGHT_CRUISE and velocity.length() > 7.0):
		return _prefer("tempest_flight_cruise", "tempest_cruise_fwd")
	if _lane == Lane.DRIFT:
		if _vert_drift > 0:
			return _prefer("tempest_hover_rise", "tempest_hover")
		if _vert_drift < 0:
			return _prefer("tempest_hover_sink", "tempest_hover")
		return _prefer("tempest_hover", "tempest_hover_a")
	return _prefer(HOVER_IDLES[_hover_pick], "tempest_hover")


func _clip_for(state: int, velocity: Vector3, on_floor: bool) -> String:
	var now: int = Time.get_ticks_msec()
	if now < _pace_until_ms and (now >= _override_until_ms or _override.is_empty()) and PetrelHero.AIR_STATES.has(state):
		return _pace_clip
	return super._clip_for(state, velocity, on_floor)


func _flight_pitch_scale(_state: int) -> float:
	return 0.22 if (_lane == Lane.CRUISE or _lane == Lane.BOOST) else 0.08


func update_pose(state: int, velocity: Vector3, yaw: float, on_floor: bool, max_bank: float, delta: float) -> void:
	var flying: bool = PetrelHero.AIR_STATES.has(state)
	_read_flight(state, velocity, yaw, flying, delta)
	super(state, velocity, yaw, on_floor, max_bank, delta)
	if _modifier != null:
		_modifier.drag = _sway if flying else Vector3.ZERO
		_modifier.look_way = _look
		var watch: float = (0.55 if _lane != Lane.BOOST else 0.35) if flying else 0.0
		_modifier.look_weight = move_toward(_modifier.look_weight, watch, delta * 5.0)
	var gliding: bool = PetrelHero.AIR_STATES.has(state)
	# Pitch the grip pivot gently in flight without ever clobbering the weapon's own GRIP_BASIS/scale.
	if _grip_pivot != null:
		var target_rot: Vector3 = Vector3(-0.18, 0.0, 0.0) if gliding else Vector3.ZERO
		_grip_pivot.rotation = _grip_pivot.rotation.lerp(target_rot, 1.0 - exp(-12.0 * delta))

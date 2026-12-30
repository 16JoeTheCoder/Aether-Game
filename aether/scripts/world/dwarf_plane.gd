class_name DwarfPlane
extends AnimatableBody3D

## The village's plane. The host flies it: a pilot only sends what the hands do. Everybody aboard lives in the plane's
## own space (PetrelHero keeps a place in the cabin), so nobody slides off on a bad connection.
## Forward is +Z, +X is the left wing.

enum Mode { PARKED, PILOTED, HOLD, HOME, LANDING, WRECKED }

const MODEL: String = "res://assets/models/custom/dwarf_plane_lod0.glb"
const FLOOR_Y: float = 1.1
const HALF_W: float = 1.4
const FRONT_Z: float = 3.9
const HINGE_Z: float = -4.5
const RAMP_Z: float = -7.3
const ROOF_Y: float = 3.95
const SEAT: Vector3 = Vector3(0, 1.1, 3.5)
const PARK: Vector3 = Vector3(0, 0, 24)
const TOUCH: Vector3 = Vector3(0, 0, -26)
const SEND_S: float = 0.066
const CEILING_M: float = 230.0
const SIT: String = "Sitting_Idle"
## Which part stands again at what share of the work.
const PARTS: Dictionary = {"Gear": 0.08, "Hull": 0.2, "Tail": 0.42, "Wing_L": 0.55, "Wing_R": 0.68, "Engine_L": 0.78, "Engine_R": 0.84, "Prop_L": 0.9, "Prop_R": 0.94, "Ramp": 0.98}

static var _engine_loop: AudioStreamWAV

var _mode: int = Mode.PARKED
var _pilot: int = 0
var _door_open: bool = true
var _door: float = 1.0
var _yaw: float = 0.0
var _pitch: float = 0.0
var _roll: float = 0.0
var _speed: float = 0.0
var _throttle: float = 0.0
var _stalling: bool = false
var _sink: float = 0.0
var _on_ground: bool = true
var _hud_layer: CanvasLayer
var _hud_label: Label
var _hp: float = 1.0
var _progress: float = 1.0
var _field: Transform3D
var _hands: Array = [0.0, 0.0, 0.0, 0.0, 0.0]
var _hold_y: float = 0.0
var _empty_s: float = 0.0
var _path: PackedVector3Array = PackedVector3Array()
var _path_t: float = 0.0
var _path_m: float = 1.0
var _send_clock: float = 0.0
var _seen: Array = []
var _seated: PetrelHero
var _model: Node3D
var _parts: Dictionary = {}
var _wreck: Node3D
var _smoke: GPUParticles3D
var _voice: AudioStreamPlayer3D
var _spark_clock: float = 0.0
var _turn_in_place: float = 0.0
var _was: Transform3D


## `field` is the airfield: the runway runs along its z axis.
func setup(field: Transform3D) -> void:
	_field = field
	_hp = _num("max_hp", 1400.0)
	_place_home()


func _ready() -> void:
	sync_to_physics = false
	collision_layer = 2
	collision_mask = 0
	process_physics_priority = -10
	for group: StringName in [&"planes", &"late_sync", &"damageable"]:
		add_to_group(group)
	add_child(Fx.box_collider(Vector3(3.4, 0.3, 9.2), Vector3(0, FLOOR_Y - 0.15, 0.05)))
	add_child(Fx.box_collider(Vector3(3.0, 1.5, 2.6), Vector3(0, 1.8, 5.9)))
	add_child(Fx.box_collider(Vector3(17.6, 0.35, 2.5), Vector3(0, 4.35, 0.8)))
	add_child(Fx.box_collider(Vector3(0.15, 0.9, 9.0), Vector3(1.7, 1.55, 0.0)))
	add_child(Fx.box_collider(Vector3(0.15, 0.9, 9.0), Vector3(-1.7, 1.55, 0.0)))
	add_child(Fx.box_collider(Vector3(0.8, 1.0, 6.0), Vector3(0, 4.4, -7.4)))
	var ramp: CollisionShape3D = Fx.box_collider(Vector3(3.0, 0.12, 3.0), Vector3(0, 0.5, -5.9))
	ramp.rotation.x = -atan2(FLOOR_Y, HINGE_Z - RAMP_Z)
	add_child(ramp)
	_was = global_transform
	if NetManager.is_dedicated():
		return
	if ResourceLoader.exists(MODEL):
		_model = (load(MODEL) as PackedScene).instantiate() as Node3D
		add_child(_model)
		for part: String in PARTS:
			var node: Node3D = _model.find_child(part, true, false) as Node3D
			if node != null:
				_parts[part] = node
	_smoke = Fx.burst(Color(0.12, 0.11, 0.1), 40, 3.0, 2.2, 0.9)
	_smoke.one_shot = false
	_smoke.explosiveness = 0.0
	_smoke.emitting = false
	_smoke.position = Vector3(4.3, 3.9, 0.5)
	add_child(_smoke)
	_voice = AudioStreamPlayer3D.new()
	_voice.stream = _engine_sound()
	_voice.unit_size = 14.0
	_voice.max_distance = 420.0
	_voice.volume_db = -8.0
	_voice.position = Vector3(0, 3.6, 2.0)
	add_child(_voice)
	Fx.smooth(self)
	_show_parts()


func _exit_tree() -> void:
	_pose_pilot(null)


static func _num(key: String, fallback: float) -> float:
	return GameConfig.num("plane." + key, fallback)


# --- What others ask -----------------------------------------------------------------------------

func get_mode() -> int:
	return _mode


func get_pilot() -> int:
	return _pilot


func get_speed() -> float:
	return _speed


func get_throttle() -> float:
	return _throttle


func is_stalling() -> bool:
	return _stalling


## Simple pilot instrument readout (speed, altitude AGL, throttle %, stall state, pitch/roll).
func get_instruments() -> Dictionary:
	return {
		"speed": _speed,
		"altitude": maxf(0.0, global_position.y - _ground_at(global_position)),
		"throttle": _throttle,
		"stalling": _stalling,
		"pitch_deg": rad_to_deg(_pitch),
		"roll_deg": rad_to_deg(_roll),
		"on_ground": _on_ground,
	}


func get_hp() -> float:
	return _hp


func get_progress() -> float:
	return _progress


func is_flyable() -> bool:
	return _mode != Mode.WRECKED


func is_airborne() -> bool:
	return is_flyable() and not _on_ground


func is_door_open() -> bool:
	return _door_open


func get_plane_velocity() -> Vector3:
	return _forward() * _speed + Vector3.DOWN * _sink


## The turn since the last tick, for everybody who stands inside.
func get_turn() -> float:
	return _turn_in_place


func get_crew() -> Array[PetrelHero]:
	var out: Array[PetrelHero] = []
	for node: Node in get_tree().get_nodes_in_group("heroes"):
		var hero: PetrelHero = node as PetrelHero
		if hero != null and hero.get_ride() == self and not hero.is_eliminated():
			out.append(hero)
	return out


# --- The cabin, in plane space -------------------------------------------------------------------

## Whether someone at this place steps aboard: up the ramp, or straight in through the open sides in mid-air.
func takes_aboard(at: Vector3, flying: bool) -> bool:
	if not is_flyable():
		return false
	var p: Vector3 = to_local(at)
	if absf(p.x) > HALF_W + 0.15 or p.y < -0.4 or p.y > 3.2:
		return false
	if p.z > HINGE_Z + 0.1 and p.z < 3.0:
		return p.y > FLOOR_Y - 0.4
	return not flying and _door_open and p.z > RAMP_Z + 0.3 and p.z <= HINGE_Z + 0.1 and absf(p.y - _floor_at(p.z)) < 0.9


func _floor_at(z: float) -> float:
	return FLOOR_Y if z >= HINGE_Z else lerpf(0.02, FLOOR_Y, clampf((z - RAMP_Z) / (HINGE_Z - RAMP_Z), 0.0, 1.0))


## Moves a place in the cabin. Returns [place, vertical speed, on the floor, still aboard].
func walk(place: Vector3, step: Vector3, fall: float, delta: float) -> Array:
	var next: Vector3 = place + step * delta
	next.x = clampf(next.x, -HALF_W, HALF_W)
	next.z = minf(next.z, FRONT_Z)
	if not _door_open:
		next.z = maxf(next.z, HINGE_Z + 0.35)
	fall -= 24.0 * delta
	next.y = minf(place.y + fall * delta, ROOF_Y - 1.8)
	var ground: float = _floor_at(next.z)
	var stands: bool = next.y <= ground + 0.02 or (fall <= 0.0 and place.y - ground < 0.25)
	if stands:
		next.y = ground
		fall = 0.0
	return [next, fall, stands, next.z > (RAMP_Z + 0.15 if _on_ground else HINGE_Z - 1.6)]


func near_seat(place: Vector3) -> bool:
	return _pilot == 0 and place.distance_to(SEAT) < 2.2


func near_lever(place: Vector3) -> bool:
	return place.z < HINGE_Z + 2.4


# --- Requests ------------------------------------------------------------------------------------

@rpc("any_peer", "call_local", "reliable")
func ask_seat(take: bool) -> void:
	if not NetProtocol.is_server_authority() or not is_flyable():
		return
	var peer: int = _sender()
	if take and _pilot == 0 and _mode != Mode.LANDING and _rides(peer):
		_pilot = peer
		_mode = Mode.PILOTED
		_hands = [0.0, 0.0, 0.0, _yaw, 0.0]
		_tell()
		VoicePlayer.hero(peer, "plane")
	elif not take and _pilot == peer:
		_leave_seat()


@rpc("any_peer", "call_local", "reliable")
func ask_door() -> void:
	if NetProtocol.is_server_authority() and is_flyable() and _rides(_sender()):
		_door_open = not _door_open
		_tell()


## [throttle, turn, lift, look yaw, look pitch]
@rpc("any_peer", "call_local", "unreliable_ordered")
func hands(throttle: float, turn: float, lift: float, look_yaw: float, look_pitch: float) -> void:
	if NetProtocol.is_server_authority() and _sender() == _pilot and is_finite(throttle + turn + lift + look_yaw + look_pitch):
		_hands = [clampf(throttle, -1.0, 1.0), clampf(turn, -1.0, 1.0), clampf(lift, -1.0, 1.0), look_yaw, clampf(look_pitch, -1.3, 1.3)]


func _sender() -> int:
	var id: int = multiplayer.get_remote_sender_id()
	return id if id != 0 else multiplayer.get_unique_id()


func _rides(peer: int) -> bool:
	return get_crew().any(func(h: PetrelHero) -> bool: return h.get_peer_id() == peer)


func _leave_seat() -> void:
	_pilot = 0
	_mode = Mode.PARKED if _on_ground else Mode.HOLD
	_hold_y = global_position.y
	_tell()


# --- Flying --------------------------------------------------------------------------------------

func _physics_process(delta: float) -> void:
	var before: float = _yaw
	if NetProtocol.is_server_authority():
		_command(delta)
		_send_clock += delta
		if _send_clock >= SEND_S:
			_send_clock = 0.0
			if _mode != Mode.PARKED and _mode != Mode.WRECKED and not multiplayer.get_peers().is_empty():
				_rpc_motion.rpc(global_position, _yaw, _pitch, _roll, _speed, _sink, _on_ground)
	else:
		_follow(delta)
	_turn_in_place = angle_difference(before, _yaw)
	_was = global_transform
	_dress(delta)


func _forward() -> Vector3:
	return Vector3(sin(_yaw) * cos(_pitch), sin(_pitch), cos(_yaw) * cos(_pitch))


func _apply(at: Vector3) -> void:
	global_transform = Transform3D(Basis(Vector3.UP, _yaw) * Basis(Vector3.RIGHT, -_pitch) * Basis(Vector3.BACK, -_roll), at)


func _command(delta: float) -> void:
	if _mode == Mode.WRECKED:
		_rebuild(delta)
		return
	var crew: Array[PetrelHero] = get_crew()
	if _pilot != 0 and not crew.any(func(h: PetrelHero) -> bool: return h.get_peer_id() == _pilot and h.get_movement_state() != GameTypes.MovementState.DOWNED and h.get_movement_state() != GameTypes.MovementState.RAGDOLL):
		_leave_seat()
	_empty_s = 0.0 if not crew.is_empty() else _empty_s + delta
	match _mode:
		Mode.PARKED:
			_speed = 0.0
			var away: bool = global_position.distance_to(_field * PARK) > 6.0
			if away and _empty_s > _num("fetch_after_s", 45.0):
				_go_home()
		Mode.PILOTED:
			_fly(float(_hands[0]), float(_hands[1]), float(_hands[2]), float(_hands[3]), float(_hands[4]) + 0.12, delta, true)
		Mode.HOLD:
			if _empty_s > 1.5:
				_go_home()
			else:
				_cruise(_yaw if _inside(120.0) else _toward(_field.origin), delta)
		Mode.HOME:
			if not crew.is_empty() and _pilot == 0 and not _on_ground:
				_mode = Mode.HOLD
				_hold_y = global_position.y
				_tell()
				return
			var gate: Vector3 = _field * Vector3(0, 48, -190)
			_hold_y = gate.y
			_cruise(_toward(gate), delta)
			if Vector2(global_position.x - gate.x, global_position.z - gate.z).length() < 45.0:
				_begin_landing()
		Mode.LANDING:
			_glide(delta)


func _inside(margin: float) -> bool:
	return Vector2(global_position.x, global_position.z).length() < _island_radius() + margin


func _toward(at: Vector3) -> float:
	return atan2(at.x - global_position.x, at.z - global_position.z)


func _go_home() -> void:
	_mode = Mode.HOME
	_door_open = false
	_tell()


## Level, a safe height over whatever lies ahead.
func _cruise(yaw: float, delta: float) -> void:
	var need: float = _hold_y
	for i: int in 7:
		need = maxf(need, _ground_at(global_position + Vector3(sin(_yaw), 0, cos(_yaw)) * (i * 28.0)) + 32.0)
	var climb: float = clampf((need - global_position.y) * 0.02, -0.18, 0.5)
	_fly(signf(_num("cruise_speed", 30.0) - _speed) * minf(1.0, absf(_num("cruise_speed", 30.0) - _speed)), 0.0, 0.0, yaw, climb, delta, false)


func _fly(throttle_input: float, turn: float, lift: float, look_yaw: float, look_pitch: float, delta: float, can_crash: bool) -> void:
	var top: float = _num("top_speed", 52.0)
	var lift_off: float = _num("lift_off_speed", 19.0)
	var stall_speed: float = _num("stall_speed", 15.0)
	# Persistent throttle lever when piloted: W increases, S decreases/brakes, release holds cruise throttle.
	if can_crash:
		if absf(throttle_input) > 0.05:
			var ramp: float = (1.35 if _on_ground else 0.85) if throttle_input > 0.0 else 0.9
			_throttle = clampf(_throttle + throttle_input * ramp * delta, 0.0, 1.0)
		var target_spd: float = top * _throttle
		var thrust_accel: float = _num("acceleration", 14.0)
		if _on_ground:
			if _throttle <= 0.04 and throttle_input < -0.1:
				_speed = move_toward(_speed, 0.0, 18.0 * delta)
			else:
				_speed = move_toward(_speed, target_spd, (thrust_accel if target_spd > _speed else 6.0) * delta)
		else:
			# Real energy coupling: nose-up bleeds airspeed, nose-down builds speed, aerodynamic drag pulls toward throttle speed.
			var drag: float = (_speed - target_spd) * 0.45
			var gravity_energy: float = -sin(_pitch) * 14.0
			_speed = clampf(_speed + (gravity_energy - drag) * delta, 6.0, top * 1.18)
	else:
		_throttle = clampf(0.55 + throttle_input * 0.45, 0.0, 1.0)
		_speed = clampf(_speed + throttle_input * _num("acceleration", 11.0) * delta, 0.0 if _on_ground else 14.0, top)
		if _on_ground and throttle_input <= 0.0:
			_speed = move_toward(_speed, 0.0, 5.0 * delta)
	var grip: float = clampf(_speed / lift_off, 0.0, 1.0)
	var limit: float = _num("turn_rate", 0.92)
	if can_crash and not _inside(260.0):
		look_yaw = _toward(Vector3.ZERO)
		turn = 0.0
	var at: Vector3 = global_position
	if _on_ground:
		_stalling = false
		_sink = 0.0
		var steer_rate: float = turn * -limit * 1.15 if absf(turn) > 0.05 else 0.0
		_yaw = wrapf(_yaw + steer_rate * clampf(_speed / 8.0, 0.25, 1.0) * delta, -PI, PI)
		_roll = lerp_angle(_roll, 0.0, 1.0 - exp(-6.0 * delta))
		at += Vector3(sin(_yaw), 0, cos(_yaw)) * _speed * delta
		var nose: float = _ground_at(at + Vector3(sin(_yaw), 0, cos(_yaw)) * 4.0)
		var tail: float = _ground_at(at - Vector3(sin(_yaw), 0, cos(_yaw)) * 4.0)
		_pitch = lerp_angle(_pitch, clampf(atan2(nose - tail, 8.0), -0.42, 0.42), 1.0 - exp(-8.0 * delta))
		at.y = _ground_at(at)
		if _speed >= lift_off and (lift >= 0.0 or not can_crash):
			_on_ground = false
			_pitch = maxf(_pitch, 0.16)
			at.y += 0.35
			_door_open = false
			_tell()
		elif _blocked(at, delta):
			if _speed > 17.0 and can_crash:
				_crash()
				return
			_speed = 0.0
			at = global_position
		_apply(at)
		return
	# Airborne: coordinated bank-to-turn with A/D (roll drives yaw smoothly, gentle auto-level when stick centered).
	var max_bank: float = 0.72
	if can_crash:
		var bank_goal: float = clampf(-turn * max_bank, -max_bank, max_bank) if absf(turn) > 0.05 else clampf(angle_difference(_yaw, look_yaw) * 0.65, -0.42, 0.42)
		_roll = lerp_angle(_roll, bank_goal, 1.0 - exp(-4.2 * delta))
		var bank_turn_rate: float = clampf(sin(_roll) * limit * 1.45, -limit * 1.25, limit * 1.25)
		_yaw = wrapf(_yaw + bank_turn_rate * clampf(_speed / lift_off, 0.35, 1.15) * delta, -PI, PI)
	else:
		var auto_rate: float = clampf(angle_difference(_yaw, look_yaw) * 1.5, -limit, limit)
		_yaw = wrapf(_yaw + auto_rate * grip * delta, -PI, PI)
		_roll = lerp_angle(_roll, auto_rate * 0.58, 1.0 - exp(-3.5 * delta))
	# Pitch & stall physics: below stall speed, nose drops naturally and sink increases until airspeed recovers.
	_stalling = can_crash and _speed < stall_speed
	var nose_up: float = clampf(look_pitch + lift * 0.48, -0.62, 0.52)
	if _stalling:
		nose_up = minf(nose_up, -0.32)
	if at.y > CEILING_M:
		nose_up = minf(nose_up, -0.06)
	_pitch = lerpf(_pitch, nose_up, 1.0 - exp((-3.2 if _stalling else -2.5) * delta))
	var lift_ratio: float = clampf((_speed / lift_off) * (_speed / lift_off), 0.0, 1.0)
	var target_sink: float = (1.0 - lift_ratio) * (14.5 if _stalling else 8.5)
	_sink = move_toward(_sink, target_sink, 8.0 * delta)
	var way: Vector3 = _forward() * _speed + Vector3.DOWN * _sink
	if can_crash and _blocked(at, delta):
		_crash()
		return
	at += way * delta
	var ground: float = _ground_at(at)
	if not can_crash:
		at.y = maxf(at.y, ground + 3.0)
	elif at.y <= ground:
		var slope: float = _ground_at(at + way.normalized() * 6.0) - ground
		var bad_bank: bool = absf(_roll) > 0.52
		if ground < 0.4 or way.y < -_num("hard_landing", 9.5) or slope > 3.2 or bad_bank:
			_crash()
			return
		at.y = ground
		_on_ground = true
		_stalling = false
		_sink = 0.0
		_throttle = minf(_throttle, 0.25)
		_door_open = false
		_touch_fx.rpc(at)
		_tell()
	_apply(at)


func _blocked(at: Vector3, delta: float) -> bool:
	if _speed < 2.0:
		return false
	var probe: SphereShape3D = SphereShape3D.new()
	probe.radius = 1.3
	var query: PhysicsShapeQueryParameters3D = PhysicsShapeQueryParameters3D.new()
	query.shape = probe
	query.collision_mask = 2 if _on_ground else 1 | 2
	query.exclude = [get_rid()]
	query.transform.origin = at + Vector3.UP * 3.0 + _forward() * 5.6
	query.motion = _forward() * _speed * delta
	return get_world_3d().direct_space_state.cast_motion(query)[1] < 1.0


func _begin_landing() -> void:
	_mode = Mode.LANDING
	var touch: Vector3 = _field * TOUCH
	var along: Vector3 = _field.basis.z
	_path = PackedVector3Array([global_position, global_position + _forward() * 70.0, touch - along * 80.0 + Vector3.UP * 16.0, touch])
	_path_t = 0.0
	_path_m = maxf(60.0, global_position.distance_to(_path[1]) * 0.4 + _path[1].distance_to(_path[2]) + _path[2].distance_to(touch))
	_tell()


## Down the last curve, along the runway, about face, and still.
func _glide(delta: float) -> void:
	if _path_t < 1.0:
		_speed = move_toward(_speed, 24.0, 6.0 * delta)
		_path_t = minf(1.0, _path_t + _speed * delta / _path_m)
		var at: Vector3 = _path[0].bezier_interpolate(_path[1], _path[2], _path[3], _path_t)
		var way: Vector3 = _path[0].bezier_derivative(_path[1], _path[2], _path[3], _path_t)
		at.y = maxf(at.y, _ground_at(at) + 7.0 * (1.0 - _path_t))
		if way.length_squared() > 0.01 and _path_t < 0.98:
			var goal: float = atan2(way.x, way.z)
			_roll = lerp_angle(_roll, clampf(angle_difference(_yaw, goal) * 6.0, -0.5, 0.5), 1.0 - exp(-4.0 * delta))
			_yaw = lerp_angle(_yaw, goal, 1.0 - exp(-5.0 * delta))
			_pitch = lerpf(_pitch, clampf(atan2(way.y, Vector2(way.x, way.z).length()), -0.4, 0.3) * (1.0 - _path_t) + 0.05, 1.0 - exp(-4.0 * delta))
		if _path_t >= 1.0:
			_on_ground = true
			_sink = 0.0
			_touch_fx.rpc(at)
		_apply(at)
		return
	_pitch = lerpf(_pitch, 0.0, 1.0 - exp(-5.0 * delta))
	_roll = lerpf(_roll, 0.0, 1.0 - exp(-5.0 * delta))
	var spot: Vector3 = _field * PARK
	var left: float = spot.distance_to(global_position)
	var parked_yaw: float = _park_yaw()
	if left > 0.2:
		_yaw = lerp_angle(_yaw, _toward(spot) if left > 4.0 else _yaw, 1.0 - exp(-4.0 * delta))
		_speed = clampf(left * 0.7, 1.5, maxf(1.5, _speed))
		_apply(global_position.move_toward(spot, _speed * delta))
	elif absf(angle_difference(_yaw, parked_yaw)) > 0.01:
		_speed = 0.0
		_yaw = rotate_toward(_yaw, parked_yaw, 0.7 * delta)
		_apply(spot)
	else:
		_mode = Mode.PARKED
		_door_open = true
		_tell()


func _park_yaw() -> float:
	return atan2(-_field.basis.z.x, -_field.basis.z.z)


func _place_home() -> void:
	_yaw = _park_yaw()
	_pitch = 0.0
	_roll = 0.0
	_speed = 0.0
	_sink = 0.0
	_on_ground = true
	_mode = Mode.PARKED if _progress >= 1.0 else Mode.WRECKED
	_apply(_field * PARK)
	_seen.clear()
	reset_physics_interpolation()


func _world() -> WorldGenerator:
	return get_tree().get_first_node_in_group("world_generator") as WorldGenerator


func _ground_at(at: Vector3) -> float:
	var world: WorldGenerator = _world()
	return maxf(world.get_terrain_height_at(at), WorldGenerator.WATER_Y) if world != null else _field.origin.y


func _island_radius() -> float:
	var world: WorldGenerator = _world()
	return world.get_plan().radius if world != null and world.get_plan() != null else 600.0


# --- Harm and repair -----------------------------------------------------------------------------

func apply_damage(payload: Dictionary) -> void:
	if not NetProtocol.is_server_authority() or not is_flyable() or int(payload.get("source_peer_id", 0)) > 0:
		return
	_hp -= float(payload.get("amount", 0.0))
	if _hp <= 0.0:
		_crash()
	else:
		_tell()


func _crash() -> void:
	var at: Vector3 = global_position
	for hero: PetrelHero in get_crew():
		VoicePlayer.hero(hero.get_peer_id(), "crash")
		break
	_rpc_crash.rpc(at)
	var foes: Array[StringName] = [&"enemies", &"boss"]
	Fx.blast(get_tree(), foes, at, 16.0, 260.0, 30.0, 0, "plane_crash")
	Fx.ticker("The plane is down. The dwarves are already carrying the pieces home.")


@rpc("authority", "call_local", "reliable")
func _rpc_crash(at: Vector3) -> void:
	for hero: PetrelHero in get_crew():
		hero.survive_crash(at)
	VfxManager.explosion(at + Vector3.UP * 2.0, 13.0)
	VfxManager.dust(at, 10.0)
	VfxManager.sound("explosion", at)
	_leave_wreck(at)
	_pilot = 0
	_pose_pilot(null)
	_progress = 0.0
	_hp = 0.0
	_door_open = true
	_place_home()
	_show_parts()


## What is left lies about for a while.
func _leave_wreck(at: Vector3) -> void:
	if NetManager.is_dedicated() or get_parent() == null:
		return
	var heap: Node3D = Node3D.new()
	get_parent().add_child(heap)
	heap.global_position = Vector3(at.x, _ground_at(at), at.z)
	_wreck_parts(heap, 3.0)
	get_tree().create_timer(60.0).timeout.connect(heap.queue_free)


func _wreck_parts(heap: Node3D, spread: float) -> void:
	for i: int in 2:
		var part: Node3D = Dressing.make_prop(["plane_wreck_tail", "plane_wreck_wing"][i], false)
		if part != null:
			part.position = Vector3(spread * (i * 2 - 1), 0, spread * 0.4)
			part.rotation.y = 0.8 + i * 2.1
			heap.add_child(part)


func _rebuild(delta: float) -> void:
	var before: float = _progress
	_progress = minf(1.0, _progress + delta / maxf(1.0, _num("rebuild_s", 480.0)))
	if _progress >= 1.0:
		_hp = _num("max_hp", 1400.0)
		_mode = Mode.PARKED
		_door_open = true
		_tell()
		Fx.ticker("The plane is whole again. It is waiting on the airfield.")
	elif floori(before * 50.0) != floori(_progress * 50.0):
		_tell()


func _show_parts() -> void:
	for part: String in _parts:
		(_parts[part] as Node3D).visible = _progress >= float(PARTS[part])
	for child: Node in get_children():
		if child is CollisionShape3D:
			(child as CollisionShape3D).set_deferred("disabled", _progress < 1.0)
	var in_pieces: bool = _progress < 0.68 and not NetManager.is_dedicated()
	if in_pieces and _wreck == null:
		_wreck = Node3D.new()
		add_child(_wreck)
		_wreck_parts(_wreck, 5.0)
	elif not in_pieces and _wreck != null:
		_wreck.queue_free()
		_wreck = null


# --- Sync ----------------------------------------------------------------------------------------

func _facts() -> Array:
	return [_mode, _pilot, _door_open, _hp, _progress, _on_ground]


func _tell() -> void:
	_heard(_facts())
	if not multiplayer.get_peers().is_empty():
		_rpc_facts.rpc(_facts())


@rpc("authority", "call_remote", "reliable")
func _rpc_facts(facts: Array) -> void:
	_heard(facts)


func _heard(facts: Array) -> void:
	_mode = int(facts[0])
	_pilot = int(facts[1])
	_door_open = bool(facts[2])
	_hp = float(facts[3])
	_progress = float(facts[4])
	_on_ground = bool(facts[5])
	_show_parts()


@rpc("authority", "call_remote", "unreliable_ordered")
func _rpc_motion(at: Vector3, yaw: float, pitch: float, roll: float, speed: float, sink: float, on_ground: bool) -> void:
	if _mode == Mode.WRECKED:
		return
	_seen = [at, yaw, pitch, roll, speed, sink]
	_on_ground = on_ground


## Flies on by itself between two messages and drifts to where the host has it.
func _follow(delta: float) -> void:
	if _seen.is_empty() or _mode == Mode.WRECKED:
		return
	_speed = _seen[4]
	_sink = _seen[5]
	var ease_in: float = 1.0 - exp(-7.0 * delta)
	_yaw = lerp_angle(_yaw, _seen[1], ease_in)
	_pitch = lerp_angle(_pitch, _seen[2], ease_in)
	_roll = lerp_angle(_roll, _seen[3], ease_in)
	var moving: Vector3 = Vector3(sin(_seen[1]) * cos(_seen[2]), sin(_seen[2]), cos(_seen[1]) * cos(_seen[2])) * _speed + Vector3.DOWN * _sink
	if _mode == Mode.PARKED:
		moving = Vector3.ZERO
	_seen[0] = (_seen[0] as Vector3) + moving * delta
	var at: Vector3 = global_position + moving * delta
	var jump: bool = at.distance_to(_seen[0]) > 40.0
	_apply(_seen[0] if jump else at.lerp(_seen[0], 1.0 - exp(-5.0 * delta)))
	if jump:
		reset_physics_interpolation()


func sync_peer(peer_id: int) -> void:
	_rpc_join.rpc_id(peer_id, _facts(), global_position, [_yaw, _pitch, _roll, _speed])


@rpc("authority", "call_remote", "reliable")
func _rpc_join(facts: Array, at: Vector3, turn: Array) -> void:
	_yaw = turn[0]
	_pitch = turn[1]
	_roll = turn[2]
	_speed = turn[3]
	_seen = [at, _yaw, _pitch, _roll, _speed, 0.0]
	_apply(at)
	reset_physics_interpolation()
	_heard(facts)


## Only the work on it is kept: a plane in the air is back on its field after a break.
func get_save() -> Dictionary:
	if _progress >= 1.0 and _hp >= _num("max_hp", 1400.0):
		return {}
	return {"progress": _progress, "hp": _hp}


func load_save(data: Dictionary) -> void:
	_progress = clampf(float(data.get("progress", 1.0)), 0.0, 1.0)
	_hp = float(data.get("hp", _num("max_hp", 1400.0)))
	_place_home()
	_tell()


# --- Looks ---------------------------------------------------------------------------------------

@rpc("authority", "call_local", "unreliable")
func _touch_fx(at: Vector3) -> void:
	VfxManager.dust(at, 5.0)
	VfxManager.sound("slam", at)


func _dress(delta: float) -> void:
	var pilot: PetrelHero = null
	if _pilot != 0:
		for hero: PetrelHero in get_crew():
			if hero.get_peer_id() == _pilot:
				pilot = hero
	if pilot != _seated:
		_pose_pilot(pilot)
	if NetManager.is_dedicated() or _model == null:
		return
	var runs: bool = is_flyable() and (_pilot != 0 or _mode != Mode.PARKED)
	var spin: float = (14.0 + _speed * 0.7) if runs else 0.0
	for part: String in ["Prop_L", "Prop_R"]:
		if _parts.has(part):
			(_parts[part] as Node3D).rotate_z(spin * delta * (1.0 if part == "Prop_L" else -1.0))
	_door = move_toward(_door, 1.0 if _door_open else 0.0, delta * 1.3)
	if _parts.has("Ramp"):
		(_parts["Ramp"] as Node3D).rotation.x = (1.0 - _door) * deg_to_rad(110.0)
	_smoke.emitting = is_flyable() and _hp < _num("max_hp", 1400.0) * 0.45
	if runs != _voice.playing:
		_voice.playing = runs
	_voice.pitch_scale = 0.72 + clampf(_throttle * 0.35 + _speed / 52.0 * 0.55, 0.0, 1.0)
	_update_pilot_instruments(pilot)
	if _mode == Mode.WRECKED:
		_spark_clock -= delta
		if _spark_clock <= 0.0:
			_spark_clock = randf_range(0.7, 1.6)
			var at: Vector3 = to_global(Vector3(randf_range(-2.5, 2.5), randf_range(0.8, 2.4), randf_range(-3.5, 5.0)))
			VfxManager.spark(at, Vector3.UP, Color(1.0, 0.72, 0.35), 8)


func _update_pilot_instruments(pilot: PetrelHero) -> void:
	var show_hud: bool = pilot != null and pilot.is_local() and DisplayServer.get_name() != "headless"
	if not show_hud:
		if _hud_layer != null:
			_hud_layer.visible = false
		return
	if _hud_layer == null:
		_hud_layer = CanvasLayer.new()
		_hud_layer.layer = 12
		var panel: PanelContainer = PanelContainer.new()
		panel.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
		panel.offset_left = -210.0
		panel.offset_right = 210.0
		panel.offset_top = -96.0
		panel.offset_bottom = -58.0
		var style: StyleBoxFlat = StyleBoxFlat.new()
		style.bg_color = Color(0.06, 0.08, 0.11, 0.76)
		style.border_color = Color(0.95, 0.72, 0.32, 0.8)
		style.set_border_width_all(1)
		style.set_corner_radius_all(6)
		panel.add_theme_stylebox_override("panel", style)
		_hud_label = Label.new()
		_hud_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		_hud_label.add_theme_font_size_override("font_size", 15)
		panel.add_child(_hud_label)
		_hud_layer.add_child(panel)
		add_child(_hud_layer)
	_hud_layer.visible = true
	var inst: Dictionary = get_instruments()
	var warn: String = "  !! STALL !!" if bool(inst["stalling"]) else ("  [GEAR]" if bool(inst["on_ground"]) else "")
	_hud_label.text = "THR %d%%   SPD %d m/s   ALT %d m%s" % [roundi(float(inst["throttle"]) * 100.0), roundi(float(inst["speed"])), roundi(float(inst["altitude"])), warn]
	_hud_label.add_theme_color_override("font_color", Color(1.0, 0.3, 0.22) if bool(inst["stalling"]) else Color(0.96, 0.9, 0.76))


func _pose_pilot(hero: PetrelHero) -> void:
	if is_instance_valid(_seated):
		_seated.get_animator().play_once(SIT, 0.0)
	_seated = hero
	if hero != null:
		hero.get_animator().play_once(SIT, 36000.0, true)


## Two radials, a little out of step.
static func _engine_sound() -> AudioStreamWAV:
	if _engine_loop != null:
		return _engine_loop
	var rate: int = 22050
	var bytes: PackedByteArray = PackedByteArray()
	bytes.resize(rate * 2)
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = 7
	var rough: float = 0.0
	for i: int in rate:
		var t: float = float(i) / rate
		rough = lerpf(rough, rng.randf_range(-1.0, 1.0), 0.12)
		var a: float = pow(maxf(0.0, sin(TAU * 48.0 * t)), 3.0) + 0.6 * pow(maxf(0.0, sin(TAU * 51.0 * t + 0.7)), 3.0)
		var fade: float = clampf(minf(t, 1.0 - t) * 40.0, 0.0, 1.0)
		var v: float = (a - 0.55) * 0.5 + sin(TAU * 96.0 * t) * 0.16 + rough * (0.25 + 0.3 * a) * fade
		bytes.encode_s16(i * 2, int(clampf(v, -1.0, 1.0) * 21000.0))
	_engine_loop = AudioStreamWAV.new()
	_engine_loop.format = AudioStreamWAV.FORMAT_16_BITS
	_engine_loop.mix_rate = rate
	_engine_loop.data = bytes
	_engine_loop.loop_mode = AudioStreamWAV.LOOP_FORWARD
	_engine_loop.loop_end = rate
	return _engine_loop

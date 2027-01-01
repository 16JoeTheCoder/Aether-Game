class_name SkeinHero
extends PetrelHero

## Skein, the Loom-Line Slinger. No jets: real lines on real things, silk to glide on, walls to run up, and speed that is
## never thrown away. The mouse only moves her. SkeinMotor decides the velocity; this reads the keys, moves the body
## and shows the result. The old controller below stays behind `hero_skein.motor_enabled` until the first playtest.

const AIR_DELAY_S: float = 0.16
## A line is not simply there: it shoots out.
const LINE_FLIGHT_S: float = 0.06
const REFIRE_S: float = 0.22
const LINE_COLOR: Color = Color(0.92, 0.96, 1.0)
const RELEASE_TRICKS: Array[String] = ["trick_frontflip", "trick_twist", "trick_dive"]

var _anchor: Vector3 = Vector3.INF
var _anchor_body: Node3D
var _anchor_local: Vector3 = Vector3.ZERO
var _length: float = 20.0
var _by_boost: bool = false
var _refire: float = 0.0
var _air: float = 0.0
var _side: float = 1.0
var _swing_right: bool = true
var _trick_index: int = 0
var _wall_left: float = 0.0
var _on_wall: bool = false
var _wall_side: int = 0
var _line: MeshInstance3D
var _motor: SkeinMotor = SkeinMotor.new()
var _probe: SkeinProbe
## What one tick of her movement costs, sights and sliding included: the running mean and the worst so far.
var cost_ms: float = 0.0
var cost_peak_ms: float = 0.0
var _want: SkeinMotor.Intent = SkeinMotor.Intent.new()
## What the motor last said. Any other velocity on the body came from outside.
var _handed: Vector3 = Vector3.INF
var _mode: int = SkeinMotor.State.GROUNDED
var _halt: bool = false
## The mode the last sound was for, and how long the line has been out.
var _heard: int = SkeinMotor.State.GROUNDED
var _line_age: float = 0.0
var _line_struck: bool = false
var _silk_wind: AudioStreamPlayer3D
var _last_way: Vector3 = Vector3.ZERO
var _turn_rate: float = 0.0
var _scan_clock: float = 0.0
var _line_clock: float = 0.0
var _seen_from: Vector3 = Vector3.INF
var _seen_ms: int = 0
var _seen_speed: float = 0.0


func _ready() -> void:
	super()
	_probe = SkeinProbe.new(self)
	_motor.probe = _probe
	_line = Fx.mesh(Fx.tube(0.025, 1.0), Fx.glow(LINE_COLOR, 1.4))
	_line.top_level = true
	_line.visible = false
	_line.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_line.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	add_child(_line)


func _kit_path() -> String:
	return "res://data/heroes/web_slinger_kit.tres"


func _make_animator() -> HeroRigAnimator:
	return SkeinAnimator.new()


func _make_combat() -> HeroCombat:
	return SkeinCombat.new()


func _suit_hp() -> float:
	return _num("max_hp", 170.0)


func _air_state() -> int:
	return GameTypes.MovementState.GROUNDED


func _num(key: String, fallback: float) -> float:
	return GameConfig.num("hero_skein." + key, fallback)


func is_swinging() -> bool:
	return _anchor != Vector3.INF and (not has_motor() or _mode == SkeinMotor.State.SWING)


## On a line of any kind: swing, skip or zip.
func is_on_line() -> bool:
	return _anchor != Vector3.INF


func has_motor() -> bool:
	return GritConfig.skein_num("motor_enabled") > 0.5


func get_motor() -> SkeinMotor:
	return _motor


## What the keys asked for this tick.
func get_intent() -> SkeinMotor.Intent:
	return _want


func get_probe() -> SkeinProbe:
	return _probe


## Motor state, also of somebody else's Skein.
func get_mode() -> int:
	return _mode


func is_acrobat() -> bool:
	return has_motor()


func is_gliding() -> bool:
	return _mode == SkeinMotor.State.GLIDE


func is_on_wall_run() -> bool:
	return _on_wall


func is_swinging_right_hand() -> bool:
	return _swing_right


func get_wall_side() -> int:
	return _wall_side


func get_anchor() -> Vector3:
	if is_instance_valid(_anchor_body) and _anchor_body.is_inside_tree():
		return _anchor_body.to_global(_anchor_local)
	return _anchor


func _physics_process(delta: float) -> void:
	if has_motor():
		super(delta)
		return
	if is_local() and is_swinging():
		var flat_v: Vector3 = Vector3(velocity.x, 0.0, velocity.z)
		if flat_v.length() > 3.0 and _face_aim_left <= 0.0:
			_facing = atan2(flat_v.x, flat_v.z)
	(_animator as SkeinAnimator).set_wall_side(_wall_side if _on_wall else 0)
	super(delta)
	if not is_local():
		return
	_refire -= delta
	_air = 0.0 if is_on_floor() else _air + delta
	if is_on_floor():
		_wall_left = _num("wall_run_s", 3.5)
		_wall_side = 0
	if is_swinging() and (_state != GameTypes.MovementState.FLIGHT_CRUISE or _combat.is_slamming()):
		_drop_line()


func _process(delta: float) -> void:
	_line.visible = is_on_line() and is_armored()
	(_animator as SkeinAnimator).set_grip(get_anchor() if _line.visible else Vector3.INF, _swing_right)
	if _mode != _heard:
		_hear(_heard, _mode)
		_heard = _mode
	_blow(delta)
	if not _line.visible:
		_line_age = 0.0
		_line_struck = false
		return
	_line_age += delta
	var palm: String = "palm_r" if _swing_right else "palm_l"
	# The drawn body trails the real one by up to a tick; the line has to start at the drawn hand.
	var hand: Vector3 = get_global_transform_interpolated() * (global_transform.affine_inverse() * _animator.get_socket(palm).global_position)
	var out: float = minf(1.0, _line_age / LINE_FLIGHT_S)
	Fx.stretch(_line, hand, hand.lerp(get_anchor(), out))
	if out >= 1.0 and not _line_struck:
		_line_struck = true
		if _mode == SkeinMotor.State.SWING:
			SkeinAudio.play("line_hit", get_anchor())
			SkeinAudio.play("line_taut", global_position)


## What a change of state sounds like, the same for her player and for everybody who watches.
func _hear(from: int, to: int) -> void:
	var at: Vector3 = global_position + Vector3.UP
	match from:
		SkeinMotor.State.SWING:
			SkeinAudio.play("line_release", at)
		SkeinMotor.State.GLIDE:
			SkeinAudio.play("glide_close", at)
		SkeinMotor.State.ZIP:
			if to == SkeinMotor.State.AIRBORNE:
				SkeinAudio.play("zip_hit", at)
	_line_age = 0.0
	_line_struck = false
	match to:
		SkeinMotor.State.SWING, SkeinMotor.State.ZIP:
			SkeinAudio.play("line_fire", at)
		SkeinMotor.State.SKIP:
			SkeinAudio.play("skip", at)
		SkeinMotor.State.GLIDE:
			SkeinAudio.play("glide_open", at)
		SkeinMotor.State.SLIDE_ROLL:
			if from != SkeinMotor.State.SPRINT and from != SkeinMotor.State.GROUNDED:
				SkeinAudio.play("land_roll", at)


## Wind in the silk, louder and higher with speed.
func _blow(delta: float) -> void:
	if _silk_wind == null:
		if _mode != SkeinMotor.State.GLIDE:
			return
		_silk_wind = SkeinAudio.loop(self, "glide_loop")
		_silk_wind.set_meta("level", _silk_wind.volume_db)
		_silk_wind.volume_db = -50.0
	var gliding: bool = _mode == SkeinMotor.State.GLIDE
	if gliding and not _silk_wind.playing and _silk_wind.stream != null and DisplayServer.get_name() != "headless":
		_silk_wind.play()
	var speed: float = get_seen_speed()
	var level: float = float(_silk_wind.get_meta("level")) + lerpf(-8.0, 4.0, clampf(speed / 50.0, 0.0, 1.0)) if gliding else -50.0
	_silk_wind.volume_db = lerpf(_silk_wind.volume_db, level, 1.0 - exp(-7.0 * delta))
	_silk_wind.pitch_scale = lerpf(0.85, 1.25, clampf(speed / 55.0, 0.0, 1.0))
	if not gliding and _silk_wind.playing and _silk_wind.volume_db < -45.0:
		_silk_wind.stop()


# --- Input ---------------------------------------------------------------------------------------

func _update_throttle() -> void:
	pass


func _handle_jump(_delta: float) -> void:
	if has_motor():
		return
	var tapped: bool = Input.is_action_just_pressed("jump_ascend")
	if is_swinging():
		if tapped or Input.is_action_just_pressed("descend_crouch") or (_by_boost and not Input.is_action_pressed("jet_boost")):
			release_line()
		elif _by_boost and _past_the_top():
			release_line()
			_refire = REFIRE_S
		return
	if tapped and is_on_floor():
		_double_tapped()
		velocity.y = GameConfig.num("hero_iron_man.jump_velocity", 11.5)
		broadcast_anim("leap_launch", 0.25, false)
	elif tapped and _on_wall:
		_kick_off()
	elif tapped and (_double_tapped() or _air > 0.1):
		start_swing(false)
	elif Input.is_action_pressed("jet_boost") and _air > AIR_DELAY_S and _refire <= 0.0 and not _on_wall and velocity.y < 8.0:
		start_swing(true)


## The useful half of the arc is over: rising, and well ahead of the anchor.
func _past_the_top() -> bool:
	var rope: Vector3 = global_position - get_anchor()
	var flat: Vector3 = velocity * Vector3(1, 0, 1)
	return velocity.y > 2.0 and rope.dot(flat.normalized()) > absf(rope.y) * 1.1


# --- Motor ---------------------------------------------------------------------------------------

## Tumbles, slams, falls without a suit and the like belong to the base class.
func _is_out_of_hand() -> bool:
	return _mortal or _combat.is_slamming() or _combat.is_dashing() or _state in [
		GameTypes.MovementState.RAGDOLL, GameTypes.MovementState.DOWNED, GameTypes.MovementState.ICING_STALL,
		GameTypes.MovementState.AERIAL_EXECUTION, GameTypes.MovementState.MORTAL_DEPOWERED]


func _move(delta: float, can_act: bool) -> void:
	if not has_motor():
		super(delta, can_act)
		return
	if _is_out_of_hand():
		_motor.suspend(SkeinMotor.State.DOWNED if _state == GameTypes.MovementState.DOWNED else SkeinMotor.State.STAGGER)
		_handed = Vector3.INF
		_motor.events.clear()
		_mode = _motor.state
		(_animator as SkeinAnimator).set_mode(_mode)
		_camera.look_ahead = Vector3.ZERO
		_camera.lean = 0.0
		_show_line()
		super(delta, can_act)
		return
	var began: int = Time.get_ticks_usec()
	if velocity != _handed:
		_motor.resume(velocity, is_on_floor())
	_read_keys(can_act)
	_scan_clock -= delta
	if _want.line_pressed or _scan_clock <= 0.0:
		_scan_clock = 1.0 / maxf(1.0, GritConfig.skein_num("anchor_rate_hz"))
		_probe.lock = _foe_in_sight()
	_motor.pace = _combat.get_speed_mult() * (GameConfig.num("world.hazards.ley_stream_speed_bonus", 1.65) if is_in_zone("ley_stream") else 1.0)
	_motor.gravity_scale = _gravity_mult()
	velocity = _motor.step(_want, global_position, delta)
	_pull_tether(delta)
	# Over bumps at speed the feet stay down; a jump or a line still lifts off.
	floor_snap_length = 0.7 if velocity.length() > 16.0 else 0.35
	var fall: float = -velocity.y
	var before: Vector3 = velocity
	move_and_slide()
	_enforce_ground_floor()
	if _sky_drop:
		_check_sky_drop(fall)
	if is_on_wall() and is_on_floor():
		_vault(before)
	_motor.moved(velocity, is_on_floor(), is_on_wall(), get_wall_normal() if is_on_wall() else Vector3.ZERO, _want, global_position)
	velocity = _motor.velocity
	_handed = velocity
	_turn_body()
	_follow_motor()
	_aim_camera(delta)
	var took: float = (Time.get_ticks_usec() - began) / 1000.0
	cost_ms = lerpf(cost_ms, took, 0.02)
	cost_peak_ms = maxf(cost_peak_ms, took)


## Looks a little where she is going, leans into the turn and opens up with speed. `cam_motion` 0 is a still picture.
func _aim_camera(delta: float) -> void:
	var calm: float = clampf(GritConfig.skein_num("cam_motion"), 0.0, 1.0)
	var flat_v: Vector3 = SkeinMotor.flat(velocity)
	var pull: float = smoothstep(8.0, 40.0, flat_v.length())
	_camera.look_ahead = flat_v.normalized() * GritConfig.skein_num("cam_look_ahead_m") * pull * calm
	_camera.shoulder_side = -1.0 if _motor.wall_side > 0 and _mode in [SkeinMotor.State.WALLRUN, SkeinMotor.State.CLING] else 1.0
	_camera.fov_extra = GritConfig.skein_num("cam_fov_extra") * calm
	_camera.rise_rate = 5.0 if calm > 0.0 and _mode in [SkeinMotor.State.SKIP, SkeinMotor.State.SLIDE_ROLL] else (9.0 if _mode in [SkeinMotor.State.AIRBORNE, SkeinMotor.State.SWING] else 13.5)
	var turn: float = 0.0
	if flat_v.length() > 6.0 and SkeinMotor.flat(_last_way).length() > 6.0:
		turn = SkeinMotor.flat(_last_way).signed_angle_to(flat_v, Vector3.UP) / maxf(delta, 0.001)
	_last_way = velocity
	_turn_rate = lerpf(_turn_rate, clampf(turn, -2.5, 2.5), 1.0 - exp(-4.0 * delta))
	_camera.lean = clampf(_turn_rate / 1.6, -1.0, 1.0) * deg_to_rad(GritConfig.skein_num("cam_roll_deg")) * pull * calm


## The only place that reads the mouse, Space, Shift, Ctrl and Alt for her.
func _read_keys(can_act: bool) -> void:
	var stick: Vector2 = Input.get_vector("move_left", "move_right", "move_forward", "move_back") if can_act else Vector2.ZERO
	var line: bool = can_act and not is_building()
	_want.stick = stick
	_want.wish = _camera.get_yaw_basis() * Vector3(stick.x, 0.0, stick.y)
	_want.aim = get_aim_direction()
	_want.line_pressed = line and Input.is_action_just_pressed("fire_repulsor")
	_want.line_held = line and Input.is_action_pressed("fire_repulsor")
	_want.glide_held = line and Input.is_action_pressed("fire_missiles")
	_want.jump_pressed = can_act and Input.is_action_just_pressed("jump_ascend")
	_want.shift = can_act and Input.is_action_pressed("jet_boost")
	_want.drop = can_act and Input.is_action_just_pressed("descend_crouch")
	_want.brake = can_act and _brake_cd <= 0.0 and Input.is_action_just_pressed("air_brake_roll")
	_want.halt = _halt
	_halt = false
	if _want.brake:
		_brake_cd = BRAKE_COOLDOWN_S
		_invulnerable_until_ms = maxi(_invulnerable_until_ms, Time.get_ticks_msec() + 500)
		broadcast_anim("air_brake_flip", 0.5, false)
		VfxManager.sound("air_brake", global_position)


func _air_brake() -> void:
	if not has_motor() or _state == GameTypes.MovementState.ICING_STALL:
		super()


## F on something she has to stand at: off the line, roll to a stop.
func interact() -> void:
	_halt = _interaction()[0] in ["revive", "reclaim", "bay", "launch", "terminal", "challenge_lair", "punt", "plane_fly", "plane_door"]
	super()


## The foe under the crosshair that a fresh press would fly at.
func _foe_in_sight() -> Node3D:
	var from: Vector3 = _camera.get_camera().global_position
	var aim: Vector3 = get_aim_direction()
	var reach: float = GritConfig.skein_num("zip_range_m")
	var best: Node3D = null
	var best_sight: float = cos(deg_to_rad(GritConfig.skein_num("zip_lock_deg")))
	for group: StringName in [&"enemies", &"boss"]:
		for foe: Node3D in Fx.near(get_tree(), group, global_position, reach):
			var at: Vector3 = Fx.center(foe)
			var sight: float = aim.dot((at - from).normalized())
			if sight > best_sight and _probe.sees(at):
				best_sight = sight
				best = foe
	return best


## A low ledge at speed: over it, without losing a step.
func _vault(before: Vector3) -> void:
	var flat_v: Vector3 = SkeinMotor.flat(before)
	var into: float = -get_wall_normal().dot(flat_v)
	if into < 1.0:
		return
	var way: Vector3 = flat_v.normalized()
	var ledge: float = GritConfig.skein_num("vault_m") if flat_v.length() > GritConfig.skein_num("vault_min_speed") else 0.45
	for height: float in [0.45, ledge]:
		if test_move(global_transform, Vector3.UP * height) or test_move(global_transform.translated(Vector3.UP * height), way * 0.6):
			continue
		if height < 0.5:
			global_position += Vector3.UP * height + way * 0.05
			velocity = Vector3(flat_v.x, 0.0, flat_v.z)
		else:
			velocity = Vector3(flat_v.x, sqrt(2.0 * GritConfig.skein_num("gravity") * height) + 1.5, flat_v.z)
			broadcast_anim("leap_launch", 0.3, false)
		return


func _turn_body() -> void:
	var flat_v: Vector3 = SkeinMotor.flat(velocity)
	if _motor.state in [SkeinMotor.State.WALLRUN, SkeinMotor.State.CLING]:
		var n: Vector3 = _motor.wall_normal
		_facing = atan2(flat_v.x, flat_v.z) if flat_v.length() > 6.0 else atan2(-n.x, -n.z)
	elif _face_aim_left > 0.0:
		_facing = _camera.get_yaw() + MODEL_YAW_TO_AIM
	elif flat_v.length() > 3.0:
		_facing = atan2(flat_v.x, flat_v.z)
	elif _want.wish.length() > 0.1:
		_facing = atan2(_want.wish.x, _want.wish.z)


## Tells the rest of the game what the motor did: movement state, line, poses, sounds, blows.
func _follow_motor() -> void:
	_mode = _motor.state
	var flying: bool = _motor.is_on_line() or _mode == SkeinMotor.State.GLIDE
	var state: int = GameTypes.MovementState.FLIGHT_CRUISE if flying else GameTypes.MovementState.GROUNDED
	if _state != state:
		set_state(state)
	_on_wall = _mode == SkeinMotor.State.WALLRUN
	_wall_side = _motor.wall_side
	(_animator as SkeinAnimator).set_wall_side(_wall_side if _on_wall else 0)
	(_animator as SkeinAnimator).set_mode(_mode)
	_show_line()
	for event: StringName in _motor.events:
		_on_motor_event(event)
	_motor.events.clear()


func _show_line() -> void:
	var at: Vector3 = _motor.anchor()
	_line_clock += get_physics_process_delta_time()
	if at == Vector3.INF:
		if _anchor != Vector3.INF:
			_drop_line()
		return
	_swing_right = _motor.right_hand
	# Said once when it is thrown, and again now and then for whoever has only just arrived.
	var fresh: bool = _motor.events.has(&"line") or _motor.events.has(&"skip") or _motor.events.has(&"zip")
	if fresh or _anchor == Vector3.INF or _line_clock > 0.5:
		_line_clock = 0.0
		var body: Node3D = _motor.hold.get("body") as Node3D
		_rpc_line.rpc(at, body.get_path() if body != null else NodePath(), _swing_right)
	else:
		_anchor = at


func _on_motor_event(event: StringName) -> void:
	match event:
		&"jump":
			broadcast_anim("leap_launch", 0.25, false)
		&"zip":
			broadcast_anim("slam_dive", 0.6, false)
		&"release":
			var clip: String = "swing_release"
			if velocity.length() > 20.0 or velocity.y > 7.0:
				clip = RELEASE_TRICKS[_trick_index % RELEASE_TRICKS.size()]
				_trick_index += 1
			broadcast_anim(clip, 0.54, false)
		&"kick":
			broadcast_anim("air_brake_flip", 0.4, false)
			VfxManager.dust(global_position, 1.5)
		&"land":
			if _motor.fall_speed > 9.0 or velocity.length() > 20.0:
				VfxManager.dust(global_position, clampf(_motor.fall_speed * 0.08, 0.8, 2.4))
		&"zip_hit":
			_camera.add_shake(0.3)
			(_combat as SkeinCombat).claim(_probe.lock, "zip_kick", _motor.hit_velocity)


## Shoves go through the motor; only a real blow takes the body away from it.
func apply_external_impulse(v: Vector3, tag: String = "") -> void:
	if not has_motor() or _is_out_of_hand():
		super(v, tag)
		return
	var own: Vector3 = velocity
	super(v, tag)
	if _state != GameTypes.MovementState.RAGDOLL:
		_motor.push(velocity - own)
		velocity = own
		if _stagger_left > 0.0:
			_motor.let_go()


func get_motion_snapshot() -> Array:
	var snapshot: Array = super()
	snapshot[7] = int(snapshot[7]) | ((_mode & 15) << 19) | ((_wall_side + 1) << 23)
	return snapshot


func apply_motion_snapshot(snapshot: Array) -> void:
	super(snapshot)
	if snapshot.size() >= 8:
		_mode = (int(snapshot[7]) >> 19) & 15
		_wall_side = ((int(snapshot[7]) >> 23) & 3) - 1
		_on_wall = _mode == SkeinMotor.State.WALLRUN
		(_animator as SkeinAnimator).set_wall_side(_wall_side if _on_wall else 0)
		(_animator as SkeinAnimator).set_mode(_mode if has_motor() else -1)
	# How fast she really goes, seen from here: the host believes this, not what a client says. Packets come in bunches,
	# so it is measured over a fifth of a second; a longer way than she could ever travel in that was a teleport.
	var now: int = Time.get_ticks_msec()
	var at: Vector3 = snapshot[0]
	if _seen_from == Vector3.INF:
		_seen_from = at
		_seen_ms = now
	elif now - _seen_ms >= 200:
		var speed: float = at.distance_to(_seen_from) * 1000.0 / (now - _seen_ms)
		var most: float = GritConfig.skein_num("max_speed") * 1.1
		_seen_speed = maxf(speed, _seen_speed * 0.6) if speed < most * 1.6 else 0.0
		_seen_speed = minf(_seen_speed, most)
		_seen_from = at
		_seen_ms = now


func get_seen_speed() -> float:
	return velocity.length() if is_local() else _seen_speed


func recall_to(at: Vector3) -> void:
	_motor.let_go()
	super(at)


# --- The line ------------------------------------------------------------------------------------

func start_swing(by_boost: bool) -> void:
	if has_motor():
		_read_keys(true)
		if _motor.hang(_want, global_position):
			_follow_motor()
		return
	_by_boost = by_boost
	var hold: Dictionary = find_anchor()
	var body: Node3D = hold.get("body") as Node3D
	var at: Vector3 = hold["at"]
	_side = -_side
	_swing_right = not _swing_right
	_rpc_line.rpc(at, body.get_path() if body != null else NodePath(), _swing_right)
	_length = clampf((at - _grip()).length() * 0.9, 7.0, 48.0)
	if is_on_floor():
		velocity.y = maxf(velocity.y, 11.0)
	set_state(GameTypes.MovementState.FLIGHT_CRUISE)
	var fwd: Vector3 = (get_aim_direction() * Vector3(1, 0, 1)).normalized()
	var flat_speed: float = Vector2(velocity.x, velocity.z).length()
	if flat_speed < 22.0:
		velocity += fwd * (22.0 - flat_speed)
	VfxManager.sound("harpoon_fire", global_position)


func release_line() -> void:
	if has_motor():
		_motor.release()
		velocity = _motor.velocity
		_handed = velocity
		_follow_motor()
		return
	var fwd: Vector3 = Vector3(velocity.x, 0.0, velocity.z).normalized()
	velocity = velocity * 1.12 + Vector3.UP * 7.5 + fwd * 3.5
	set_state(GameTypes.MovementState.GROUNDED)
	_drop_line()
	var clip: String = "swing_release"
	if velocity.length() > 20.0 or velocity.y > 7.0:
		clip = RELEASE_TRICKS[_trick_index % RELEASE_TRICKS.size()]
		_trick_index += 1
	broadcast_anim(clip, 0.54, false)


func _drop_line() -> void:
	_rpc_line.rpc(Vector3.INF, NodePath(), _swing_right)


@rpc("any_peer", "call_local", "reliable")
func _rpc_line(at: Vector3, body: NodePath, right_hand: bool = true) -> void:
	_anchor = at
	_swing_right = right_hand
	_anchor_body = get_node_or_null(body) as Node3D if not body.is_empty() else null
	if _anchor_body != null:
		_anchor_local = _anchor_body.to_local(at)


func _grip() -> Vector3:
	return global_position + Vector3.UP * 1.4


## Something real to hang from: pylons, rock, trees, compound, titan hide, flying friend. Smooth high forward arc if open sky.
func find_anchor() -> Dictionary:
	var from: Vector3 = _grip()
	var yaw: Basis = _camera.get_yaw_basis()
	var reach: float = maxf(72.0, _num("line_max_m", 62.0))
	var space: PhysicsDirectSpaceState3D = get_world_3d().direct_space_state
	var best: Dictionary = {}
	var best_score: float = 0.0
	for pitch: float in [0.38, 0.62, 0.88, 1.15]:
		for turn: float in [0.0, 0.25, -0.25, 0.55, -0.55]:
			var ray: Vector3 = yaw * Vector3(0, 0, -1).rotated(Vector3.RIGHT, pitch).rotated(Vector3.UP, turn)
			var hit: Dictionary = space.intersect_ray(PhysicsRayQueryParameters3D.create(from, from + ray * reach, 1 | 2 | 8, [get_rid()]))
			if hit.is_empty() or (hit["collider"] as Node).is_in_group("enemies"):
				continue
			var at: Vector3 = hit["position"]
			var score: float = minf(at.y - from.y, 34.0) - absf(turn) * 7.0
			if at.y - from.y > 5.0 and score > best_score:
				best_score = score
				var solid: Node3D = hit["collider"] as Node3D
				best = {"at": at, "body": solid if solid is AnimatableBody3D or solid is CharacterBody3D else null}
	if not best.is_empty():
		return best
	for group: StringName in [&"heroes", &"jarvis_wingman"]:
		for friend: Node3D in Fx.near(get_tree(), group, from, reach):
			var to: Vector3 = friend.global_position - from
			if friend != self and to.y > 5.0 and to.normalized().dot(-yaw.z) > -0.2:
				return {"at": friend.global_position, "body": friend}
	return {"at": from - yaw.z * 26.0 + yaw.x * _side * 4.5 + Vector3.UP * 28.0, "body": null}


## Pendulum: gravity pulls, the line only ever pulls back. Steering bends the arc, jump releases with momentum.
func _fly(stick: Vector2, lift: float, delta: float) -> void:
	var yaw: Basis = _camera.get_yaw_basis()
	var top: float = _speed(maxf(50.0, _num("swing_speed", 46.0)))
	velocity.y -= GRAVITY * 1.18 * _gravity_mult() * delta
	var push: Vector3 = yaw.x * stick.x * 20.0
	if velocity.length() < top:
		push += yaw * Vector3(0, 0, -1) * (20.0 if stick.y < -0.1 or _by_boost else 9.0)
	velocity += push * delta
	_length = maxf(6.0, _length - (lift * 1.0 + 0.25) * _num("reel_mps", 7.0) * delta)
	var rope: Vector3 = _grip() - get_anchor()
	var out: Vector3 = rope.normalized()
	if rope.length() > _length:
		var before: float = velocity.length()
		var away: float = velocity.dot(out)
		if away > 0.0:
			velocity -= out * away
			# Preserve and amplify swing momentum through the arc.
			velocity = velocity.normalized() * lerpf(velocity.length(), before, 0.85)
		velocity -= out * minf(18.0, rope.length() - _length) * 2.6 * delta * 10.0
	velocity = velocity.limit_length(top * 1.35)
	if global_position.y > get_anchor().y - 1.0:
		release_line()


# --- Walls and momentum --------------------------------------------------------------------------

func _walk(wish: Vector3, can_act: bool, delta: float) -> void:
	_on_wall = can_act and not _mortal and not is_on_floor() and is_on_wall() and _wall_left > 0.0 and wish.dot(-get_wall_normal()) > 0.2
	if _on_wall:
		_run_on_wall(wish, delta)
		return
	var flat: Vector3 = Vector3(velocity.x, 0, velocity.z)
	if is_on_floor() or _mortal or flat.length() < _kit.ground_speed * 1.3:
		super(wish, can_act, delta)
		return
	flat = flat.move_toward(wish * flat.length() if wish.length() > 0.1 else flat * 0.8, 20.0 * delta)
	velocity = Vector3(flat.x, velocity.y - GRAVITY * _gravity_mult() * delta, flat.z)


func _run_on_wall(wish: Vector3, delta: float) -> void:
	_wall_left -= delta
	var normal: Vector3 = get_wall_normal()
	var along: Vector3 = wish - normal * wish.dot(normal)
	var into: float = -wish.dot(normal)
	var speed: float = _num("wall_run_speed", 15.0)
	var wanted: Vector3 = along * speed + Vector3.UP * into * speed * (0.9 if along.length() < 0.6 else 0.35)
	velocity = velocity.move_toward(wanted, 90.0 * delta) - normal * 1.5
	if along.length() > 0.15:
		_facing = atan2(along.x, along.z)
		var right_of_run: Vector3 = along.normalized().cross(Vector3.UP)
		_wall_side = 1 if (-normal).dot(right_of_run) >= 0.0 else -1
	else:
		_facing = atan2(-normal.x, -normal.z)
		_wall_side = 1
	(_animator as SkeinAnimator).set_wall_side(_wall_side)


func _kick_off() -> void:
	velocity = get_wall_normal() * 11.0 + Vector3.UP * 12.0 + get_aim_direction() * 6.0
	_on_wall = false
	_wall_left = maxf(0.0, _wall_left - 0.5)
	broadcast_anim("air_brake_flip", 0.4, false)
	VfxManager.dust(global_position, 1.5)


# --- Reflexes ------------------------------------------------------------------------------------

## In Reflex Overdrive nothing lands: she is already somewhere else.
func apply_damage(payload: Dictionary) -> void:
	if is_local() and (_combat as SkeinCombat).is_sensing():
		if Time.get_ticks_msec() - _last_hit_ms > 350:
			_last_hit_ms = Time.get_ticks_msec()
			_side = -_side
			velocity += _camera.get_yaw_basis().x * _side * 13.0
			broadcast_anim("air_brake_flip", 0.35, false)
			Fx.pulse(get_parent(), global_position + Vector3.UP, 1.8, _kit.emissive_color, 0.25)
		return
	super(payload)

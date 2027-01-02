class_name HeroCamera
extends Node3D

## Over-the-shoulder camera with velocity-reactive lag, continuous speed FOV and roll banking.
## The spring arm only ever collides with terrain and structures (mask 3).

const MOUSE_SENSITIVITY: float = 0.0024
const PITCH_LIMIT: float = 1.22

var _arm: SpringArm3D
var _camera: Camera3D
var _yaw: float = 0.0
var _pitch: float = -0.12
var _trauma: float = 0.0
var _roll: float = 0.0
var _length: float = 3.8
## Behind the yoke the whole plane has to fit in the picture.
var extra_length: float = 0.0
## Above zero the camera chases harder the faster he is, so that speed alone does not turn him into a dot.
var chase: float = 0.0
## 1 without a helmet: the view swims a little.
var wobble: float = 0.0
## Set by heroes who travel fast without jets (Skein). Untouched, the picture is the same as ever.
var look_ahead: Vector3 = Vector3.ZERO
## Widest the picture may open at full speed, in degrees over the base. Below 0: the usual boost range.
var fov_extra: float = -1.0
## Extra roll in radians, already scaled by the player's motion setting.
var lean: float = 0.0
## How closely the picture follows her up and down. Lower rides over a string of bounds instead of bobbing with them.
var rise_rate: float = 13.5
## 1 looks over the right shoulder, -1 over the left: away from a wall she runs along.
var shoulder_side: float = 1.0
var _side: float = 1.0
## How much of the way from her head to the eye's pivot is free.
var _free: float = 1.0
var _rise: float = 13.5
var _ahead: Vector3 = Vector3.ZERO
var _splat_left: float = 0.0
var _knock_left: float = 0.0
var _knock_total: float = 0.8
var _knock_power: float = 0.0
var _fov: float = 75.0
var _fov_goal: float = 75.0
var _fov_kick: float = 0.0
var _bank_goal: float = 0.0
var _shoulder: Vector3 = Vector3(0.85, 1.75, 0)
var _lag_offset: Vector3 = Vector3.ZERO
var _lag_goal: Vector3 = Vector3.ZERO
var _last_vel: Vector3 = Vector3.ZERO
var _smooth_vel: Vector3 = Vector3.ZERO
var _smooth_origin: Vector3 = Vector3.ZERO
var _origin_ready: bool = false
var _kick: Vector3 = Vector3.ZERO
var _reach: float = 3.8
var _kick_speed: Vector3 = Vector3.ZERO
## Staged finisher choreography, additive on top of the normal follow and zeroed exactly at the end.
var _fin_active: bool = false
var _fin_elapsed: float = 0.0
var _fin_total: float = 1.2
var _fin_windup: float = 0.25
var _fin_impact: float = 0.15
var _fin_hold: float = 0.5
var _fin_settle: float = 0.3
var _fin_target: Node3D = null
var _fin_target_pos: Vector3 = Vector3.ZERO
var _fin_hit_done: bool = false
var _fin_len: float = 0.0
var _fin_fov: float = 0.0
var _fin_yaw: float = 0.0
var _fin_pitch: float = 0.0
## What the picture shows of (arm, fov, yaw, pitch): eased every frame, so a fast screen sees no physics steps and a
## cancelled beat glides home.
var _fin_shown: Vector4 = Vector4.ZERO


func _ready() -> void:
	top_level = true
	var shoulder: Array = GameConfig.list("hero_iron_man.camera.shoulder_offset")
	if shoulder.size() == 3:
		_shoulder = Vector3(float(shoulder[0]), float(shoulder[1]), float(shoulder[2]))
	_arm = SpringArm3D.new()
	_arm.collision_mask = 1 | 2
	var probe: SphereShape3D = SphereShape3D.new()
	probe.radius = 0.25
	_arm.shape = probe
	_length = GameConfig.num("hero_iron_man.camera.spring_arm_length_ground", 4.1)
	_arm.spring_length = _length
	_reach = _length
	var parent_body: CollisionObject3D = get_parent() as CollisionObject3D
	if parent_body != null:
		_arm.add_excluded_object(parent_body.get_rid())
	add_child(_arm)
	_camera = Camera3D.new()
	_camera.fov = GameConfig.num("hero_iron_man.camera.fov_base", 75.0)
	_camera.far = 2600.0
	_arm.add_child(_camera)


func get_spring_arm() -> SpringArm3D:
	return _arm


func get_camera() -> Camera3D:
	return _camera


func activate() -> void:
	_camera.make_current()


func add_shake(strength: float) -> void:
	_trauma = minf(1.0, _trauma + strength * 0.85)


## A short, sprung knock along the blow. `strength` 1 is the heaviest hit.
func kick(way: Vector3, strength: float) -> void:
	_kick_speed += (get_yaw_basis().inverse() * way * 2.2 + Vector3(0, 0, -1.0)) * strength
	_fov -= 2.8 * strength
	add_shake(0.18 * strength)


## A step back and a closer look at the mess. Only this player's picture; no clock is touched.
func splat(seconds: float) -> void:
	if _fin_active:
		cancel_finisher()
	_splat_left = seconds
	add_shake(0.5)


## Staged finisher picture: push-in during the wind-up, a single punch on impact, a slow hold and an ease-out settle.
## Purely additive to the normal follow, built from the same collision-checked spring arm, reduced with motion prefs.
func finisher_cam(target: Node3D, windup: float, impact: float, hold: float, settle: float) -> void:
	_fin_windup = maxf(0.0, windup)
	_fin_impact = maxf(0.0, impact)
	_fin_hold = maxf(0.0, hold)
	_fin_settle = maxf(0.0, settle)
	_fin_total = maxf(0.05, _fin_windup + _fin_impact + _fin_hold + _fin_settle)
	_fin_elapsed = 0.0
	_fin_hit_done = false
	_fin_active = true
	_fin_target = target
	_fin_target_pos = Fx.center(target) if target != null and is_instance_valid(target) else Vector3.ZERO
	_splat_left = 0.0


## Drops the finisher picture (aborted beat, changed state); it eases back onto the normal follow.
func cancel_finisher() -> void:
	_fin_active = false
	_fin_elapsed = 0.0
	_fin_target = null
	_fin_hit_done = false
	_fin_len = 0.0
	_fin_fov = 0.0
	_fin_yaw = 0.0
	_fin_pitch = 0.0


func is_finisher_active() -> bool:
	return _fin_active


func get_finisher_fov_offset() -> float:
	return _fin_fov


## 0 before, 1 after; useful for tests and reels.
func get_finisher_elapsed() -> float:
	return _fin_elapsed


## Knocked out for a beat: head rolls, the world tilts and slowly settles. Scale by impact; reduced motion keeps it tiny.
func knocked(strength: float = 1.0, seconds: float = 0.8) -> void:
	_knock_power = clampf(strength, 0.25, 1.25)
	_knock_total = maxf(0.25, seconds)
	_knock_left = _knock_total
	add_shake(0.38 * _knock_power)


func get_knocked() -> float:
	return clampf(_knock_left / maxf(0.05, _knock_total), 0.0, 1.0) * _knock_power


## Local-only FOV punch (e.g. Unibeam surge / Thruster Dash); never touches Engine.time_scale.
func set_fov_kick(extra_fov: float) -> void:
	_fov_kick = clampf(extra_fov, -12.0, 16.0)


func get_yaw() -> float:
	return _yaw


func set_yaw(yaw: float) -> void:
	_yaw = yaw


## Aim help: turns the look by a little, on top of whatever the mouse does.
func nudge_look(yaw: float, pitch: float) -> void:
	_yaw = wrapf(_yaw + yaw, -PI, PI)
	_pitch = clampf(_pitch + pitch, -PITCH_LIMIT, PITCH_LIMIT)


func get_yaw_basis() -> Basis:
	return Basis(Vector3.UP, _yaw)


func get_aim_direction() -> Vector3:
	return -(Basis(Vector3.UP, _yaw) * Basis(Vector3.RIGHT, _pitch)).z


func rotate_look(relative: Vector2) -> void:
	_yaw = wrapf(_yaw - relative.x * MOUSE_SENSITIVITY, -PI, PI)
	_pitch = clampf(_pitch - relative.y * MOUSE_SENSITIVITY, -PITCH_LIMIT, PITCH_LIMIT)


## The controller reports the movement state each physics tick.
## Uses damped velocity/acceleration smoothing so takeoff, landing, boosts and swings never snap or jitter.
func follow(state: int, bank: float, delta: float, hero_velocity: Vector3 = Vector3.ZERO) -> void:
	var vel_alpha: float = 1.0 - exp(-9.0 * delta)
	var prev_smooth: Vector3 = _smooth_vel
	_smooth_vel = _smooth_vel.lerp(hero_velocity, vel_alpha)
	var speed: float = _smooth_vel.length()
	var accel: Vector3 = ((_smooth_vel - prev_smooth) / maxf(delta, 0.001)).limit_length(45.0)
	_last_vel = hero_velocity
	var length_key: String = "spring_arm_length_ground"
	if state == GameTypes.MovementState.FLIGHT_BOOST:
		length_key = "spring_arm_length_boost"
	elif state == GameTypes.MovementState.HOVER or state == GameTypes.MovementState.FLIGHT_CRUISE:
		length_key = "spring_arm_length_flight"
	var base_fov: float = GameConfig.num("hero_iron_man.camera.fov_base", 75.0)
	var boost_fov: float = GameConfig.num("hero_iron_man.camera.fov_boost", 92.0)
	var speed_t: float = smoothstep(10.0, 58.0, speed)
	if state == GameTypes.MovementState.FLIGHT_BOOST:
		speed_t = maxf(speed_t, 0.7)
	var ease_in: float = 1.0 - exp(-4.2 * delta)
	var target_len: float = GameConfig.num("hero_iron_man.camera." + length_key, 4.2) + speed_t * 0.85 + extra_length
	_length = lerpf(_length, target_len, ease_in)
	if fov_extra >= 0.0:
		boost_fov = base_fov + fov_extra
	_fov_goal = lerpf(base_fov, boost_fov, speed_t) + _fov_kick
	_splat_left = maxf(0.0, _splat_left - delta)
	_knock_left = maxf(0.0, _knock_left - delta)
	if _splat_left > 0.0:
		_length = lerpf(_length, target_len + 2.2, ease_in * 1.6)
		_fov_goal = base_fov - 16.0
	_bank_goal = 0.14 if _splat_left > 0.0 else clampf(bank * GameConfig.num("hero_iron_man.camera.banking_lag_weight", 0.12), -0.14, 0.14)
	if _splat_left <= 0.0 and lean != 0.0:
		_bank_goal = clampf(lean, -0.14, 0.14)
	_tick_finisher_cam(delta)
	# Gentle velocity-based lag that pulls back cleanly without shifting the aim reticle sideways.
	var max_lag: float = 0.65
	_lag_goal = (-accel * 0.008 - _smooth_vel * 0.007).limit_length(max_lag)
	_arm.spring_length = _length


## Advance the staged finisher picture and compute its additive offsets. A shorter arm only ever pulls in, so the
## spring arm's collision sphere still keeps the camera out of walls; the look bias never moves the camera itself.
func _tick_finisher_cam(delta: float) -> void:
	if not _fin_active:
		_fin_len = 0.0
		_fin_fov = 0.0
		_fin_yaw = 0.0
		_fin_pitch = 0.0
		return
	if _fin_target != null and is_instance_valid(_fin_target) and _fin_target.is_inside_tree():
		_fin_target_pos = Fx.center(_fin_target)
	_fin_elapsed += delta
	if _fin_elapsed >= _fin_total - 0.0005:
		_fin_elapsed = _fin_total
		_fin_active = false
		_fin_target = null
		_fin_len = 0.0
		_fin_fov = 0.0
		_fin_yaw = 0.0
		_fin_pitch = 0.0
		return
	var reduced: float = 0.22 if HudPrefs.reduce_motion() else 1.0
	var t: float = _fin_elapsed
	var push: float = 0.0
	var fov: float = 0.0
	var look_w: float = 0.0
	var w_end: float = _fin_windup
	var i_end: float = w_end + _fin_impact
	var h_end: float = i_end + _fin_hold
	if t < w_end:
		var k: float = smoothstep(0.0, maxf(0.001, w_end), t)
		k = k * k
		push = 0.85 * k
		fov = -7.0 * k
		look_w = 0.35 * k
	elif t < i_end:
		if not _fin_hit_done:
			_fin_hit_done = true
			add_shake(0.34 * reduced)
		var k: float = clampf((t - w_end) / maxf(0.001, _fin_impact), 0.0, 1.0)
		var surge: float = sin(k * PI * 0.5)
		push = lerpf(0.85, 1.15, surge)
		fov = lerpf(-7.0, -12.0, surge)
		look_w = lerpf(0.35, 0.45, surge)
	elif t < h_end:
		var k: float = clampf((t - i_end) / maxf(0.001, _fin_hold), 0.0, 1.0)
		var e: float = smoothstep(0.0, 1.0, k)
		push = lerpf(1.15, 0.65, e)
		fov = lerpf(-12.0, -5.0, e)
		look_w = lerpf(0.45, 0.30, e)
	else:
		var k: float = clampf((t - h_end) / maxf(0.001, _fin_settle), 0.0, 1.0)
		var out: float = 1.0 - smoothstep(0.0, 1.0, k)
		push = 0.65 * out
		fov = -5.0 * out
		look_w = 0.30 * out
	_fin_len = push * reduced
	_fin_fov = fov * reduced
	var head: Vector3 = _smooth_origin + Vector3.UP * _shoulder.y
	var to: Vector3 = _fin_target_pos - head
	if to.length_squared() > 0.01 and look_w > 0.0:
		var d: Vector3 = to.normalized()
		var want_yaw: float = atan2(-d.x, -d.z)
		var want_pitch: float = asin(clampf(d.y, -1.0, 1.0))
		_fin_yaw = clampf(wrapf(want_yaw - _yaw, -PI, PI) * look_w * reduced, -0.34, 0.34)
		_fin_pitch = clampf((want_pitch - _pitch) * look_w * reduced, -0.20, 0.20)
	else:
		_fin_yaw = 0.0
		_fin_pitch = 0.0


## The arm starts beside her, and beside her can be inside a wall, which then vanishes from the picture.
func _clear_of_walls(offset: Vector3, step: float) -> Vector3:
	var head: Vector3 = Vector3.UP * _shoulder.y
	var way: Vector3 = offset - head
	var far: float = way.length()
	if far < 0.05:
		return offset
	var from: Vector3 = _smooth_origin + head
	var ray: PhysicsRayQueryParameters3D = PhysicsRayQueryParameters3D.create(from, from + way / far * (far + 0.35), _arm.collision_mask)
	ray.hit_from_inside = false
	var hit: Dictionary = get_world_3d().direct_space_state.intersect_ray(ray)
	var free: float = 1.0 if hit.is_empty() else clampf((from.distance_to(hit["position"]) - 0.35) / far, 0.0, 1.0)
	_free = free if free < _free else lerpf(_free, free, 1.0 - exp(-5.0 * step))
	return head + way * _free


## Placed once per drawn frame with smooth damped pivot tracking so ground, flight, takeoff, landing and hits stay silky.
func _process(delta: float) -> void:
	var hero: Node3D = get_parent() as Node3D
	if hero == null or not _camera.current:
		return
	var step: float = minf(delta, 0.033)
	_fov = lerpf(_fov, _fov_goal, 1.0 - exp(-5.5 * step))
	_roll = lerpf(_roll, _bank_goal, 1.0 - exp(-5.0 * step))
	_lag_offset = _lag_offset.lerp(_lag_goal, 1.0 - exp(-6.5 * step))
	_ahead = _ahead.lerp(look_ahead, 1.0 - exp(-3.2 * step))
	_trauma = maxf(0.0, _trauma - step * 1.65)
	var raw_origin: Vector3 = hero.get_global_transform_interpolated().origin
	if not _origin_ready or _smooth_origin.distance_to(raw_origin) > 12.0:
		_smooth_origin = raw_origin
		_origin_ready = true
	else:
		# Crisp horizontal tracking with gentle vertical damping so small terrain bumps and takeoff/landing transitions never jerk.
		var harder: float = maxf(0.0, _smooth_vel.length() - 20.0) * chase
		var horiz_t: float = 1.0 - exp(-(22.0 + harder) * step)
		_rise = lerpf(_rise, rise_rate, 1.0 - exp(-4.0 * step))
		var vert_t: float = 1.0 - exp(-(_rise + harder) * step)
		_smooth_origin = Vector3(
			lerpf(_smooth_origin.x, raw_origin.x, horiz_t),
			lerpf(_smooth_origin.y, raw_origin.y, vert_t),
			lerpf(_smooth_origin.z, raw_origin.z, horiz_t)
		)
	var yaw_basis: Basis = get_yaw_basis()
	_side = lerpf(_side, shoulder_side, 1.0 - exp(-7.0 * step))
	var offset: Vector3 = yaw_basis * (_shoulder * Vector3(_side, 1.0, 1.0)) + _lag_offset + _ahead
	if fov_extra >= 0.0:
		offset = _clear_of_walls(offset, step)
	_fin_shown = _fin_shown.lerp(Vector4(_fin_len, _fin_fov, _fin_yaw, _fin_pitch), 1.0 - exp(-26.0 * step))
	if not _fin_active and _fin_shown.length_squared() < 0.0001:
		_fin_shown = Vector4.ZERO
	var fin_basis: Basis = yaw_basis * Basis(Vector3.UP, _fin_shown.z) * Basis(Vector3.RIGHT, _pitch + _fin_shown.w)
	global_transform = Transform3D(fin_basis, _smooth_origin + offset)
	_kick_speed += (-_kick * 360.0 - _kick_speed * 28.0) * step
	_kick += _kick_speed * step
	# Smooth pull-in when geometry is close, smooth ease-out when clear (no abrupt spring snapping).
	var room: float = _arm.get_hit_length()
	var pull_rate: float = 18.0 if room < _reach else 5.5
	_reach = lerpf(_reach, room, 1.0 - exp(-pull_rate * step))
	# The push-in only ever shortens the arm, so it cannot enter a wall.
	_camera.position = Vector3(0, 0, maxf(minf(_reach, 0.5), _reach - _fin_shown.x)) + _kick.limit_length(0.32)
	_camera.fov = _fov + _fin_shown.y
	var shake: float = _trauma * _trauma
	var t: float = Time.get_ticks_msec() * 0.001
	var knock: float = get_knocked() * (0.25 if HudPrefs.reduce_motion() else 1.0)
	var knock_roll: float = -0.28 * knock + sin(t * 1.7) * 0.05 * knock
	var knock_nod: float = sin(t * 2.3 + 0.6) * 0.06 * knock + 0.04 * knock
	_camera.position.y -= 0.10 * knock
	_camera.rotation = Vector3(sin(t * 43.0) * 0.025 * shake + sin(t * 1.9) * 0.01 * wobble + knock_nod, sin(t * 37.0 + 1.7) * 0.025 * shake + sin(t * 1.3 + 1.0) * 0.012 * wobble, _roll + sin(t * 49.0 + 0.6) * 0.032 * shake + knock_roll)

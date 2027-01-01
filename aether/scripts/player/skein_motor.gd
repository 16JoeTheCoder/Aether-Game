class_name SkeinMotor
extends RefCounted

## Skein's movement and nothing else: an intent and a time step go in, a velocity comes out. No nodes, no Input, no
## effects, so the player, the tests and the replays all run exactly this. The only place that decides a velocity:
## whoever wants to shove her calls push(), which is felt at the start of the next step.
## Order per tick: step() -> the body moves -> moved() reports what it hit. See docs/SKEIN_PROTOCOL.md.

enum State { GROUNDED, SPRINT, SLIDE_ROLL, SKIP, SWING, GLIDE, ZIP, WALLRUN, CLING, AIRBORNE, STAGGER, DOWNED, GRABBED, WATER, DEAD }

const GRIP: Vector3 = Vector3(0.0, 1.4, 0.0)
const ON_LINE: Array[int] = [State.SKIP, State.SWING, State.ZIP]
const ON_FOOT: Array[int] = [State.GROUNDED, State.SPRINT, State.SLIDE_ROLL]
const OUTSIDE: Array[int] = [State.STAGGER, State.DOWNED, State.GRABBED, State.DEAD]
const LN2: float = 0.6931


## What the player wants this tick.
class Intent:
	extends RefCounted
	## Flat, in world space, at most 1 long.
	var wish: Vector3 = Vector3.ZERO
	var stick: Vector2 = Vector2.ZERO
	var aim: Vector3 = Vector3.FORWARD
	var line_pressed: bool = false
	var line_held: bool = false
	var glide_held: bool = false
	var jump_pressed: bool = false
	var shift: bool = false
	var drop: bool = false
	var brake: bool = false
	## F found something to do: roll to a stop.
	var halt: bool = false


var probe: SkeinProbe
var state: int = State.GROUNDED
var velocity: Vector3 = Vector3.ZERO
## What happened this tick, for sound, pose and damage: jump, land, line, release, skip, glide, fold, zip, zip_hit, kick, wall, vault.
var events: Array[StringName] = []
## Where the line holds: {at, body, local, id}. Empty without a line.
var hold: Dictionary = {}
var length: float = 20.0
var right_hand: bool = true
## -1 wall on the left, 1 on the right, 0 none.
var wall_side: int = 0
var wall_normal: Vector3 = Vector3.ZERO
## Speed the body came down with at the last landing.
var fall_speed: float = 0.0
## Velocity at the moment of the last blow, before the bounce.
var hit_velocity: Vector3 = Vector3.ZERO
## Multiplies what legs and lines can do (energy surges, ley streams).
var pace: float = 1.0
var gravity_scale: float = 1.0
var side: float = 1.0

var _age: float = 0.0
var _air: float = 0.0
var _floor: bool = true
var _refire: float = 0.0
var _line_buffer: float = 0.0
var _jump_buffer: float = 0.0
var _by_space: bool = false
var _was_held: bool = false
var _inbox: Vector3 = Vector3.ZERO
var _before: Vector3 = Vector3.ZERO
var _goal: float = 0.0
var _wall_left: float = 0.0
var _wall_speed: float = 0.0
var _wall_way: Vector3 = Vector3.UP
var _off_wall: float = 0.0
var _touching: bool = false
var _pitch: float = 0.0
var _halting: float = 0.0


static func num(key: String) -> float:
	return GritConfig.skein_num(key)


static func flat(v: Vector3) -> Vector3:
	return Vector3(v.x, 0.0, v.z)


## Share that is left after `delta` when half is gone every `half_life`.
static func fade(half_life: float, delta: float) -> float:
	return exp(-LN2 * delta / maxf(0.01, half_life))


func is_on_line() -> bool:
	return ON_LINE.has(state)


func is_in_air() -> bool:
	return not _floor


func state_age() -> float:
	return _age


## A shove from outside. Felt at the start of the next step.
func push(impulse: Vector3) -> void:
	if impulse.is_finite():
		_inbox += impulse


## The body is somebody else's for now (tumble, downed, slam): forget the line, keep nothing running.
func suspend(as_state: int) -> void:
	if state != as_state:
		_enter(as_state)
	hold = {}
	_halting = 0.0
	_was_held = true


## Somebody set the body's speed. If it had been taken away from her it is hers again from here on; a line stays a line.
func resume(speed: Vector3, on_floor: bool) -> void:
	velocity = speed
	if not OUTSIDE.has(state):
		return
	_floor = on_floor
	_enter(State.GROUNDED if on_floor else State.AIRBORNE)


## Space, or a test: hang from whatever is in reach.
func hang(want: Intent, at: Vector3) -> bool:
	_by_space = _hang(want, at)
	return _by_space


func release() -> void:
	if state == State.SWING:
		_release(true)


func let_go() -> void:
	if state in [State.SKIP, State.SWING, State.ZIP, State.GLIDE]:
		_enter(State.AIRBORNE)
	hold = {}


func anchor() -> Vector3:
	return probe.where(hold) if not hold.is_empty() else Vector3.INF


func step(want: Intent, at: Vector3, delta: float) -> Vector3:
	events.clear()
	_age += delta
	_refire = maxf(0.0, _refire - delta)
	_air = 0.0 if _floor else _air + delta
	velocity += _inbox
	_inbox = Vector3.ZERO
	_line_buffer = num("line_buffer_s") if want.line_pressed else maxf(0.0, _line_buffer - delta)
	_jump_buffer = num("jump_buffer_s") if want.jump_pressed else maxf(0.0, _jump_buffer - delta)
	# A hold that began while she was down or stunned counts again from the next press on.
	if not want.line_held:
		_was_held = false
	_read(want, at)
	match state:
		State.GROUNDED, State.SPRINT, State.SLIDE_ROLL:
			_walk(want, delta)
		State.SKIP:
			_skip(want, at, delta)
		State.SWING:
			_swing(want, at, delta)
		State.GLIDE:
			_glide(want, delta)
		State.ZIP:
			_zip(at, delta)
		State.WALLRUN:
			_run_wall(want, delta)
		State.CLING:
			_cling(want, delta)
		State.WATER:
			_swim(want, delta)
		_:
			_fall(want, delta)
	velocity = velocity.limit_length(num("max_speed") * maxf(1.0, pace))
	if not velocity.is_finite():
		velocity = Vector3.ZERO
	_before = velocity
	return velocity


## What the body ran into on the way.
func moved(after: Vector3, on_floor: bool, on_wall: bool, normal: Vector3, want: Intent, at: Vector3) -> void:
	velocity = after
	_touching = on_wall and normal.y < 0.67 and normal.y > -0.3
	if _touching:
		wall_normal = normal
	var landed: bool = on_floor and not _floor
	_floor = on_floor
	if probe.in_water(at):
		if state != State.WATER and not is_on_line():
			_enter(State.WATER)
		return
	if state == State.WATER:
		_enter(State.GROUNDED if on_floor else State.AIRBORNE)
	if on_floor and state in [State.SKIP, State.SWING, State.GLIDE, State.AIRBORNE, State.WALLRUN, State.CLING] and (landed or _age > 0.12) and _before.y <= 2.0:
		_land()
	elif on_floor and ON_FOOT.has(state):
		_wall_left = num("wall_run_s")
	elif not on_floor and ON_FOOT.has(state) and _air > num("coyote_s"):
		_enter(State.AIRBORNE)
	if _touching and not on_floor and state in [State.SKIP, State.SWING, State.GLIDE, State.AIRBORNE]:
		_meet_wall(want)
	if state == State.ZIP and _touching and (probe.lock_point() - at).length() < num("zip_reach_m") + probe.lock_radius() + 3.0:
		_connect(probe.lock_point() - at)
	elif state == State.ZIP and _age > 0.1 and (_touching or (on_floor and _age > 0.25)):
		_enter(State.AIRBORNE)
		_refire = num("refire_s")


# --- Decisions -----------------------------------------------------------------------------------

func _enter(next: int) -> void:
	if state == State.GLIDE and next != State.GLIDE:
		events.append(&"fold")
	if state == State.SWING and next != State.SWING:
		hold = {}
	if state == State.SKIP and next != State.SKIP:
		hold = {}
	if next != State.WALLRUN and next != State.CLING:
		wall_side = 0
	state = next
	_age = 0.0


func _read(want: Intent, at: Vector3) -> void:
	if want.halt:
		let_go()
		_halting = 1.4
	if _halting > 0.0 and (want.line_pressed or want.jump_pressed):
		_halting = 0.0
	if want.drop and is_on_line():
		_release(false)
		_was_held = true
	if want.brake:
		_brake(want)
	if _jump_buffer > 0.0:
		_jump(want, at)
	# The press itself: a foe in the sights first, then the line.
	if want.line_pressed and state != State.ZIP and not OUTSIDE.has(state) and probe.lock_point() != Vector3.INF:
		_start_zip()
		return
	if state == State.ZIP:
		return
	if state == State.SWING or state == State.SKIP:
		var held: bool = _by_space or want.line_held
		if not held and _age > 0.12:
			_release(state == State.SWING)
		return
	if want.glide_held and not _floor and state in [State.AIRBORNE, State.GLIDE] and not want.line_held:
		if state != State.GLIDE and _air > num("coyote_s"):
			_enter(State.GLIDE)
			_pitch = asin(clampf(velocity.y / maxf(1.0, velocity.length()), -1.0, 1.0))
			events.append(&"glide")
	elif state == State.GLIDE and _age > num("min_dwell_s"):
		_enter(State.AIRBORNE)
	if _halting <= 0.0 and _refire <= 0.0 and not _was_held and (want.line_held or _line_buffer > 0.0):
		if state == State.WALLRUN and _age < 0.3:
			return
		_throw_line(want, at)


func _jump(want: Intent, at: Vector3) -> void:
	if state == State.CLING or state == State.WALLRUN or (_touching and not _floor):
		_jump_buffer = 0.0
		_kick_off(want)
	elif state == State.SWING and _by_space:
		_jump_buffer = 0.0
		_release(true)
	elif state == State.WATER:
		_jump_buffer = 0.0
		velocity.y = num("jump_speed")
		_enter(State.AIRBORNE)
	elif ON_FOOT.has(state):
		_jump_buffer = 0.0
		velocity.y = num("jump_speed")
		_enter(State.AIRBORNE)
		_floor = false
		_air = num("coyote_s")
		events.append(&"jump")
	elif state in [State.AIRBORNE, State.GLIDE] and not want.line_held and want.jump_pressed:
		_jump_buffer = 0.0
		if state == State.GLIDE:
			_enter(State.AIRBORNE)
		elif _hang(want, at):
			_by_space = true


## From the ground a skip, in the air something real to hang from, else a skip off whatever lies below.
func _throw_line(want: Intent, at: Vector3) -> void:
	_by_space = false
	if not _floor and _air > 0.1 and _hang(want, at):
		_line_buffer = 0.0
		return
	# Too high for the ground to be of any use: fall, or glide.
	if not _floor and (velocity.y > 3.0 or probe.ground(at) < at.y - num("skip_height_m")):
		return
	var goal: Vector3 = probe.pick_skip(at, velocity, want)
	if goal == Vector3.INF:
		return
	_line_buffer = 0.0
	hold = {"at": goal}
	_goal = clampf(flat(velocity).length() + num("skip_gain"), num("skip_speed") * pace, maxf(num("skip_speed_max") * pace, flat(velocity).length()))
	var lift: float = num("skip_lift") * (0.6 if want.shift else 1.0)
	# Uphill needs more, a wall ahead more still.
	lift += clampf((goal.y - at.y) * 0.7, 0.0, 9.0) + (5.0 if _touching else 0.0)
	velocity.y = maxf(velocity.y, lift) if _floor else maxf(velocity.y, minf(velocity.y + 7.0, 3.0))
	_flip()
	_enter(State.SKIP)
	_floor = false
	events.append(&"skip")


func _hang(want: Intent, at: Vector3) -> bool:
	var found: Dictionary = probe.pick_anchor(at + GRIP, velocity, want, side)
	if found.is_empty():
		return false
	hold = found
	_flip()
	length = clampf((probe.where(hold) - at - GRIP).length(), num("line_min_m"), num("anchor_range_m"))
	_wall_left = num("wall_run_s")
	_enter(State.SWING)
	events.append(&"line")
	return true


func _flip() -> void:
	right_hand = side > 0.0
	side = -side


func _release(boost: bool) -> void:
	if boost:
		velocity = velocity * num("release_boost") + Vector3.UP * num("release_lift") * clampf(velocity.length() / 25.0, 0.3, 1.0)
		# She is thrown on, not up: what would only carry her above every anchor goes into the run.
		var spare: float = velocity.y - num("release_up_max")
		if spare > 0.0 and flat(velocity).length() > 1.0:
			velocity.y -= spare
			velocity += flat(velocity).normalized() * minf(spare * 0.3, maxf(0.0, num("swing_speed") * pace - flat(velocity).length()))
		events.append(&"release")
	_by_space = false
	_enter(State.AIRBORNE)
	_refire = num("refire_s") if boost else num("skip_cooldown_s")


func _start_zip() -> void:
	_line_buffer = 0.0
	_by_space = false
	hold = {"at": probe.lock_point()}
	_enter(State.ZIP)
	_flip()
	_goal = maxf(num("zip_speed") * pace, velocity.length())
	events.append(&"zip")


func _brake(want: Intent) -> void:
	let_go()
	var across: float = want.stick.x
	if absf(across) > 0.2 and want.wish.length() > 0.1:
		velocity = velocity * 0.5 + want.wish.normalized() * 22.0
	else:
		velocity *= 0.25
	_was_held = true
	if not ON_FOOT.has(state):
		_enter(State.AIRBORNE)


func _land() -> void:
	fall_speed = maxf(0.0, -_before.y)
	var speed: float = maxf(flat(velocity).length(), flat(_before).length() * num("landing_keep"))
	# A dive turns into run: part of the fall goes forward.
	if flat(_before).length() > 8.0:
		speed += minf(6.0, fall_speed * 0.12)
	var way: Vector3 = flat(_before).normalized()
	velocity = Vector3(way.x * speed, minf(velocity.y, 0.0), way.z * speed)
	_wall_left = num("wall_run_s")
	_refire = minf(_refire, 0.02)
	_by_space = false
	_enter(State.SLIDE_ROLL if speed > num("sprint_speed") else State.GROUNDED)
	events.append(&"land")


# --- On foot -------------------------------------------------------------------------------------

func _walk(want: Intent, delta: float) -> void:
	var v: Vector3 = flat(velocity)
	var speed: float = v.length()
	var top: float = num("sprint_speed" if want.shift else "ground_speed") * pace
	var wishing: bool = want.wish.length() > 0.1
	velocity.y = maxf(velocity.y, -2.0) if _floor else velocity.y - num("gravity") * gravity_scale * delta
	if _halting > 0.0:
		_halting = 0.0 if speed < 0.6 else _halting - delta
		v = v.move_toward(Vector3.ZERO, maxf(num("stop_decel") * 1.6, speed * 2.2) * delta)
	elif speed > top * 1.08:
		# Faster than legs: she slides and bounds, and it bleeds off slowly.
		if state != State.SLIDE_ROLL:
			_enter(State.SLIDE_ROLL)
		var way: Vector3 = v / speed
		if wishing:
			var along: float = way.dot(want.wish.normalized())
			if along < -0.35:
				speed = maxf(top, speed - 30.0 * delta)
			else:
				way = _turn(way, want.wish, num("ground_turn_deg_s") * 0.5 * delta)
		var calm: float = num("flow_half_life_s") if wishing or want.line_held else num("flow_idle_half_life_s")
		v = way * (top + (speed - top) * fade(calm, delta) - (0.5 * delta))
	else:
		var wanted: int = State.SPRINT if want.shift and wishing else State.GROUNDED
		if state != wanted and _age > num("min_dwell_s"):
			_enter(wanted)
		if wishing:
			v = v.move_toward(want.wish * top, num("ground_accel") * delta)
		else:
			v = v.move_toward(Vector3.ZERO, maxf(num("stop_decel"), 30.0 - speed * 2.4) * delta)
	velocity = Vector3(v.x, velocity.y, v.z)


static func _turn(way: Vector3, to: Vector3, degrees: float) -> Vector3:
	var angle: float = way.signed_angle_to(to, Vector3.UP)
	return way.rotated(Vector3.UP, clampf(angle, -deg_to_rad(degrees), deg_to_rad(degrees)))


# --- In the air ----------------------------------------------------------------------------------

func _fall(want: Intent, delta: float) -> void:
	velocity.y -= num("gravity") * gravity_scale * delta
	_steer_air(want, delta)


func _steer_air(want: Intent, delta: float) -> void:
	var v: Vector3 = flat(velocity)
	var speed: float = v.length()
	if want.wish.length() > 0.1:
		var to: Vector3 = want.wish.normalized()
		if speed < num("ground_speed") * 1.2:
			v = v.move_toward(to * num("ground_speed") * 1.2, num("air_steer") * delta)
		elif v.dot(to) < -0.35 * speed:
			v = v.move_toward(Vector3.ZERO, 18.0 * delta)
		else:
			v = _turn(v / speed, to, num("air_turn_deg_s") * delta) * speed
	if speed > num("swing_speed") * pace and not want.shift:
		v *= fade(5.0, delta)
	velocity = Vector3(v.x, velocity.y, v.z)


## Pulled at a point on the ground and let go well before it: a long flat bound.
func _skip(want: Intent, at: Vector3, delta: float) -> void:
	var to: Vector3 = flat(anchor() - at)
	var dist: float = to.length()
	velocity.y -= num("gravity") * gravity_scale * 0.62 * delta
	if dist < num("skip_release_m") or _age > num("skip_max_s") or flat(velocity).dot(to) < -1.0:
		_release(false)
		return
	var way: Vector3 = to / dist
	if want.wish.length() > 0.1:
		way = _turn(way, want.wish, 25.0)
	var v: Vector3 = flat(velocity).move_toward(way * _goal, num("skip_accel") * delta)
	velocity = Vector3(v.x, velocity.y, v.z)


## A weight on a rope: gravity pulls, the line only ever pulls back. She never flies at the anchor, she swings under it.
func _swing(want: Intent, at: Vector3, delta: float) -> void:
	var pin: Vector3 = anchor()
	if pin == Vector3.INF:
		_release(false)
		return
	var grip: Vector3 = at + GRIP
	var rope: Vector3 = grip - pin
	var dist: float = maxf(0.1, rope.length())
	var out: Vector3 = rope / dist
	var v: Vector3 = flat(velocity)
	var heading: Vector3 = (flat(want.aim).normalized() * 0.55 + v.normalized() * 0.45).normalized()
	var top: float = num("swing_speed") * pace
	velocity.y -= num("gravity") * gravity_scale * delta
	if velocity.length() < top:
		var along: Vector3 = heading - out * heading.dot(out)
		velocity += along * num("swing_push") * (1.25 if want.stick.y < -0.1 or want.line_held else 0.7) * delta
	elif velocity.length() > top * 1.15:
		velocity *= fade(3.0, delta)
	if absf(want.stick.x) > 0.1 and heading.length() > 0.1:
		velocity += heading.cross(Vector3.UP) * want.stick.x * num("swing_steer") * delta
	# The line comes in at a steady rate: fast while Shift is down, and far enough to clear the ground below the anchor.
	var ground: float = probe.ground(Vector3(pin.x, at.y, pin.z))
	var room: float = pin.y - maxf(ground, probe.ground(at)) - GRIP.y - num("swing_clearance_m")
	var shortest: float = num("line_min_m")
	var goal: float = shortest if want.shift else clampf(room, shortest, length)
	var rate: float = num("swing_reel_mps") if want.shift else num("swing_slack_reel_mps")
	# Thrown from low down the line is far too long for the arc: it hauls her up, hard at first.
	if length > room:
		rate = maxf(num("swing_reel_mps"), (length - room) * num("swing_haul"))
	length = maxf(goal, length - rate * delta) if length > goal else length
	# Hold the line.
	var next: Vector3 = rope + velocity * delta
	if next.length() > length:
		var n: Vector3 = next.normalized()
		var away: float = velocity.dot(n)
		if away > 0.0:
			var speed: float = velocity.length()
			velocity -= n * away
			if velocity.length() > 0.5:
				velocity = velocity.normalized() * lerpf(velocity.length(), speed, 1.0 if away < 4.0 else 0.8)
		var haul: float = minf((next.length() - length) * 7.0, num("swing_haul_max_mps"))
		var inward: float = -velocity.dot(n)
		if inward < haul:
			velocity -= n * (haul - inward)
	# Near the ground the arc flattens out instead of hitting it.
	var ahead: Vector3 = at + flat(velocity) * 0.22
	var low: float = at.y - maxf(probe.ground(at), probe.ground(ahead))
	if low < num("swing_clearance_m") and velocity.y < 1.5:
		velocity.y = lerpf(1.5, velocity.y, exp(-14.0 * delta))
	if _age > 0.25 and _arc_is_over(rope, velocity):
		_release(true)
	elif _age > num("swing_max_s") or pin.y - grip.y < 1.0:
		_release(true)


## The useful half is behind her: rising well past the anchor, or about to fall back.
func _arc_is_over(rope: Vector3, v: Vector3) -> bool:
	var way: Vector3 = flat(v).normalized()
	var past: float = rope.dot(way)
	return past > 0.0 and ((v.y > 2.0 and past > absf(rope.y) * num("swing_over_at")) or (v.y < 0.5 and past > absf(rope.y) * 0.35))


## Silk under the arms. Height and speed are one purse: diving fills it with speed, pulling up spends it, drag takes a cut.
func _glide(want: Intent, delta: float) -> void:
	var speed: float = maxf(4.0, velocity.length())
	var g: float = num("gravity") * gravity_scale
	var trim: float = -asin(clampf(num("glide_sink_mps") / speed, 0.0, 0.6))
	var wanted: float = trim
	var stall: float = num("glide_stall_mps")
	if speed < stall:
		wanted = -deg_to_rad(22.0)
	elif want.shift:
		wanted = -deg_to_rad(num("glide_dive_deg"))
	elif want.stick.y < -0.1 and want.aim.y < -0.25:
		wanted = maxf(-deg_to_rad(num("glide_dive_deg")), asin(want.aim.y))
	elif want.stick.y > 0.1 or want.aim.y > 0.3:
		wanted = deg_to_rad(num("glide_climb_deg")) * clampf((speed - stall) / 16.0, 0.0, 1.0)
	_pitch = move_toward(_pitch, wanted, deg_to_rad(num("glide_pitch_deg_s")) * delta)
	speed = clampf(speed + (-g * sin(_pitch) - num("glide_drag") * speed * speed) * delta, 4.0, num("glide_speed_max"))
	var way: Vector3 = flat(velocity)
	var ahead: Vector3 = flat(want.aim).normalized()
	way = way.normalized() if way.length() > 1.0 else ahead
	if absf(want.stick.x) > 0.1:
		ahead = ahead.rotated(Vector3.UP, -want.stick.x * 0.9)
	way = _turn(way, ahead, num("glide_turn_deg_s") * delta)
	velocity = way * speed * cos(_pitch) + Vector3.UP * speed * sin(_pitch)


func _zip(at: Vector3, delta: float) -> void:
	var goal: Vector3 = probe.lock_point()
	if goal == Vector3.INF:
		goal = hold["at"]
	hold["at"] = goal
	var to: Vector3 = goal - (at + Vector3.UP)
	if to.length() < num("zip_reach_m") + probe.lock_radius():
		_connect(to)
		return
	if _age > 1.2:
		_release(false)
		return
	velocity = velocity.move_toward(to.normalized() * _goal, 300.0 * delta)


## Feet first into it, and off again with most of the speed.
func _connect(to: Vector3) -> void:
	var way: Vector3 = flat(_before).normalized() if flat(_before).length() > 1.0 else flat(to).normalized()
	var keep: float = maxf(_before.length() * num("zip_keep"), 20.0)
	hit_velocity = _before
	# Too big to go through: off to the side and up, never back into it. Anything smaller she only glances off.
	way = way.rotated(Vector3.UP, side * (1.9 if probe.lock_radius() > 2.0 else 0.35))
	velocity = way * keep + Vector3.UP * num("zip_bounce_lift")
	hold = {}
	_enter(State.AIRBORNE)
	_refire = num("refire_s")
	events.append(&"zip_hit")


# --- Walls ---------------------------------------------------------------------------------------

func _meet_wall(want: Intent) -> void:
	var into: float = -_before.dot(wall_normal)
	var speed: float = _before.length()
	if _wall_left <= 0.0 or _age < num("min_dwell_s") or into < 1.0:
		return
	if speed < num("wall_min_speed") and want.wish.dot(-wall_normal) < 0.2:
		return
	var flat_normal: Vector3 = flat(wall_normal).normalized()
	var along: Vector3 = flat(_before) - flat_normal * flat(_before).dot(flat_normal)
	var climb: float = clampf(into / maxf(1.0, flat(_before).length()), 0.0, 1.0)
	_wall_way = (along.normalized() * (1.0 - climb * climb) + Vector3.UP * maxf(0.25, climb)).normalized()
	_wall_speed = maxf(num("wall_run_speed"), speed * num("wall_keep"))
	_off_wall = 0.0
	_enter(State.WALLRUN)
	_mark_side()
	events.append(&"wall")


func _mark_side() -> void:
	var run: Vector3 = flat(_wall_way)
	wall_side = 1 if run.length() < 0.3 or (-wall_normal).dot(run.normalized().cross(Vector3.UP)) >= 0.0 else -1


func _run_wall(want: Intent, delta: float) -> void:
	_wall_left -= delta
	_off_wall = 0.0 if _touching else _off_wall + delta
	if _off_wall > 0.1:
		# Over the edge: carry on across the top.
		var on: Vector3 = flat(_before)
		if _wall_way.y > 0.6:
			velocity = flat(-wall_normal).normalized() * maxf(9.0, _wall_speed * 0.55) + Vector3.UP * minf(7.0, _wall_speed * 0.4) + on * 0.3
		_enter(State.AIRBORNE)
		return
	if _wall_left <= 0.0:
		if want.line_held:
			_kick_off(want)
		else:
			_enter(State.AIRBORNE)
		return
	_wall_speed = lerpf(num("wall_run_speed"), _wall_speed, fade(0.9, delta))
	var flat_normal: Vector3 = flat(wall_normal).normalized()
	if want.wish.length() > 0.1:
		var into: float = -want.wish.dot(flat_normal)
		var along: Vector3 = want.wish + flat_normal * into
		if into < -0.6:
			_enter(State.AIRBORNE)
			velocity += flat_normal * 4.0
			return
		var wanted: Vector3 = (along + Vector3.UP * (maxf(0.0, into) + 0.15)).normalized()
		_wall_way = _wall_way.slerp(wanted, 1.0 - exp(-5.0 * delta)).normalized() if _wall_way.dot(wanted) > -0.95 else wanted
	elif not want.line_held:
		_wall_way = (_wall_way + Vector3.DOWN * 0.9 * delta).normalized()
		if _age > 0.35 and _wall_speed < num("wall_run_speed") * 1.15:
			_enter(State.CLING)
			return
	var slope: Vector3 = _wall_way - wall_normal * _wall_way.dot(wall_normal)
	velocity = slope.normalized() * _wall_speed - wall_normal * 2.0
	_mark_side()


func _cling(want: Intent, delta: float) -> void:
	_off_wall = 0.0 if _touching else _off_wall + delta
	wall_side = 1
	velocity = velocity.move_toward(Vector3.DOWN * 0.8 - wall_normal * 1.5, 60.0 * delta)
	if _off_wall > 0.12 or _age > num("cling_s") or want.drop:
		_wall_left = 0.0
		_enter(State.AIRBORNE)
	elif want.wish.length() > 0.3 and _age > 0.1:
		_wall_speed = num("wall_run_speed")
		_wall_way = Vector3.UP
		_enter(State.WALLRUN)


func _kick_off(want: Intent) -> void:
	var ahead: Vector3 = flat(want.aim).normalized()
	var flat_normal: Vector3 = flat(wall_normal).normalized()
	ahead = (ahead - flat_normal * minf(0.0, ahead.dot(flat_normal))).normalized() if ahead.length() > 0.1 else flat_normal
	var keep: float = maxf(0.0, flat(velocity).length() * 0.8)
	velocity = flat_normal * 11.0 + Vector3.UP * 12.0 + ahead * maxf(6.0, keep)
	_wall_left = maxf(0.0, _wall_left - 0.5)
	_refire = num("refire_s")
	_touching = false
	_enter(State.AIRBORNE)
	events.append(&"kick")


func _swim(want: Intent, delta: float) -> void:
	var v: Vector3 = flat(velocity).move_toward(want.wish * 9.0, (20.0 + flat(velocity).length() * 0.8) * delta)
	velocity = Vector3(v.x, move_toward(velocity.y, 3.5, 45.0 * delta), v.z)

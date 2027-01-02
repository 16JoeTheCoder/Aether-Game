class_name TempestHero
extends PetrelHero

## Tempest, the Thunderhead Brawler. Normal jump + double-tap storm-god flight (hover, cruise, boost with S-brake);
## E owns Stormfall. At a sprint nothing small stays standing in front.

const CHECK_REACH_M: float = 2.2
const CHECK_REPEAT_MS: int = 900

var _checked: Dictionary = {}
var _flight_telemetry: Dictionary = {"forward": 0.0, "strafe": 0.0, "vertical": 0.0, "turn_rate": 0.0, "braking": false}
var _prev_flight_yaw: float = 0.0


func _kit_path() -> String:
	return "res://data/heroes/storm_breaker_kit.tres"


func _make_animator() -> HeroRigAnimator:
	return TempestAnimator.new()


func _make_combat() -> HeroCombat:
	return TempestCombat.new()


func _suit_hp() -> float:
	return _num("max_hp", 260.0)


func _air_state() -> int:
	return GameTypes.MovementState.GROUNDED


func _num(key: String, fallback: float) -> float:
	return GameConfig.num("hero_tempest." + key, fallback)


func get_leap_charge() -> float:
	return 0.0


func get_flight_telemetry() -> Dictionary:
	return _flight_telemetry


func _physics_process(delta: float) -> void:
	super(delta)
	if is_local() and is_armored() and not _combat.is_slamming():
		_body_check()


# --- Jump and storm-god flight -------------------------------------------------------------------

func _handle_jump(_delta: float) -> void:
	if not Input.is_action_just_pressed("jump_ascend"):
		return
	# Josef's rule: Tempest cannot fly without his axe — first Space on floor is a normal jump,
	# second tap does nothing special (no flight, no air-jump, no recall).
	if not (_combat as TempestCombat).has_hammer():
		_tap_ms = -10000
		if _state == GameTypes.MovementState.GROUNDED and is_on_floor():
			velocity.y = GameConfig.num("hero_iron_man.jump_velocity", 10.5)
			broadcast_anim("takeoff", 0.36, false)
		return
	if _double_tapped():
		_toggle_flight()
	elif _state == GameTypes.MovementState.GROUNDED and is_on_floor():
		velocity.y = GameConfig.num("hero_iron_man.jump_velocity", 10.5)
		broadcast_anim("takeoff", 0.36, false)


func _toggle_flight() -> void:
	if is_flying():
		set_state(GameTypes.MovementState.GROUNDED)
		_combat.start_superhero_landing()
		return
	if not (_combat as TempestCombat).has_hammer():
		return
	velocity.y = maxf(velocity.y, 11.0)
	broadcast_anim("tempest_takeoff_launch", 0.44, false)
	StormFx.sky_strike(get_parent(), global_position, 0.8)
	StormAudio.thunder(global_position, 0.6)
	set_state(GameTypes.MovementState.FLIGHT_CRUISE)


## Storm-god directional flight: upright and commanding, with hover settle, full vertical lift, and S-brake out of boost.
func _fly(stick: Vector2, lift: float, delta: float) -> void:
	var aim: Vector3 = get_aim_direction()
	var yaw_basis: Basis = _camera.get_yaw_basis()
	var braking: bool = false
	# Holding back (S) while boosting flares into a hover-catch air brake.
	if _state == GameTypes.MovementState.FLIGHT_BOOST and stick.y > 0.35:
		braking = true
		set_state(GameTypes.MovementState.FLIGHT_CRUISE)
		velocity = velocity.move_toward(Vector3.ZERO, 95.0 * delta)
		if _animator is TempestAnimator:
			(_animator as TempestAnimator).trigger_flight_brake()
	else:
		var fast: bool = _state == GameTypes.MovementState.FLIGHT_BOOST
		var heading: Vector3 = (aim * (1.0 if fast else -stick.y) + yaw_basis.x * stick.x + Vector3.UP * lift).limit_length(1.0)
		var top: float = _speed(_kit.boost_speed if fast else _kit.hover_speed * 1.25)
		var accel_rate: float = 68.0 if fast else 58.0
		velocity = velocity.move_toward(heading * top, accel_rate * delta)
		if not fast:
			if stick.length() < 0.1 and absf(lift) < 0.1 and velocity.length() < 3.5:
				if _state != GameTypes.MovementState.HOVER:
					set_state(GameTypes.MovementState.HOVER)
			elif _state == GameTypes.MovementState.HOVER and (stick.length() >= 0.1 or absf(lift) >= 0.1):
				set_state(GameTypes.MovementState.FLIGHT_CRUISE)
	var ahead: Vector3 = Vector3(sin(_facing), 0.0, cos(_facing))
	var right_v: Vector3 = Vector3(cos(_facing), 0.0, -sin(_facing))
	var turn_rate: float = angle_difference(_prev_flight_yaw, _facing) / maxf(delta, 0.001)
	_prev_flight_yaw = _facing
	_flight_telemetry = {
		"forward": velocity.dot(ahead),
		"strafe": velocity.dot(right_v),
		"vertical": velocity.y,
		"turn_rate": turn_rate,
		"braking": braking,
	}


# --- Body check ----------------------------------------------------------------------------------

func _body_check() -> void:
	var flat: Vector3 = Vector3(velocity.x, 0, velocity.z)
	if flat.length() < _num("body_check_speed", 11.0):
		return
	var now: int = Time.get_ticks_msec()
	var ahead: Vector3 = flat.normalized()
	for victim: Node3D in Fx.near(get_tree(), &"enemies", global_position, CHECK_REACH_M):
		var id: int = victim.get_instance_id()
		if now - int(_checked.get(id, -CHECK_REPEAT_MS)) < CHECK_REPEAT_MS or (victim.global_position - global_position).dot(ahead) < 0.0:
			continue
		_checked[id] = now
		broadcast_anim("body_check", 0.4, true)
		_camera.add_shake(0.2)
		VfxManager.sound("friendly_bonk", victim.global_position)
		PhysicsImpactBus.impact(victim, _peer_id, _num("body_check_damage", 45.0), "body_check", ahead * _num("body_check_impulse", 30.0) + Vector3.UP * 6.0, Fx.center(victim))
	if _checked.size() > 64:
		_checked.clear()

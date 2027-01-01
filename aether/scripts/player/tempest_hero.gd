class_name TempestHero
extends PetrelHero

## Tempest, the Thunderhead Brawler. Leaps instead of flying: hold jump to charge a Sky-Leap, double-tap to ride the
## spinning maul down the wind. At a sprint nothing small stays standing in front.

const CHECK_REACH_M: float = 2.2
const CHECK_REPEAT_MS: int = 900
const FULL_LEAP: float = 0.4

var _charge: float = 0.0
var _checked: Dictionary = {}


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
	return _charge


func _physics_process(delta: float) -> void:
	super(delta)
	if is_local() and is_armored() and not _combat.is_slamming():
		_body_check()


# --- Sky-Leap and glide --------------------------------------------------------------------------

func _handle_jump(delta: float) -> void:
	if Input.is_action_just_pressed("jump_ascend") and _double_tapped():
		_charge = 0.0
		_toggle_flight()
		return
	if _state != GameTypes.MovementState.GROUNDED or not is_on_floor():
		_charge = 0.0
	elif Input.is_action_pressed("jump_ascend"):
		_charge = minf(1.0, _charge + delta / _num("leap_charge_s", 0.9))
		if _charge > 0.2:
			_animator.play_once("leap_charge", 0.12)
	elif _charge > 0.0 or Input.is_action_just_released("jump_ascend"):
		sky_leap(_charge)


## `charge` 0 is a hop, 1 clears a cliff.
func sky_leap(charge: float) -> void:
	_charge = 0.0
	velocity.y = lerpf(GameConfig.num("hero_iron_man.jump_velocity", 10.5), _num("leap_velocity", 44.0), charge)
	if charge < FULL_LEAP:
		return
	broadcast_anim("leap_launch", 0.6, false)
	_camera.add_shake(0.25 * charge)
	VfxManager.dust(global_position, 3.0 * charge)
	VfxManager.sound("sonic_boom", global_position)


func _toggle_flight() -> void:
	if is_flying():
		set_state(GameTypes.MovementState.GROUNDED)
		_combat.start_superhero_landing()
		return
	# It catches up with him in the air.
	(_combat as TempestCombat).recall_hammer(true)
	velocity.y = maxf(velocity.y, 11.0)
	broadcast_anim("leap_launch", 0.45, false)
	StormFx.sky_strike(get_parent(), global_position, 0.8)
	StormAudio.thunder(global_position, 0.6)
	set_state(GameTypes.MovementState.FLIGHT_CRUISE)


## Storm-god directional flight: hammer leads the way, upright and commanding, with full vertical lift.
func _fly(stick: Vector2, lift: float, delta: float) -> void:
	var aim: Vector3 = get_aim_direction()
	var fast: bool = _state == GameTypes.MovementState.FLIGHT_BOOST
	var yaw_basis: Basis = _camera.get_yaw_basis()
	var heading: Vector3 = (aim * (1.0 if fast else -stick.y) + yaw_basis.x * stick.x + Vector3.UP * lift).limit_length(1.0)
	var top: float = _speed(_kit.boost_speed if fast else _kit.hover_speed * 1.25)
	velocity = velocity.move_toward(heading * top, 62.0 * delta)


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

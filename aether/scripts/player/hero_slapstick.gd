class_name HeroSlapstick
extends Node

## The funny side of getting hit: what a missing plate does to its owner, and everything a flying hero can still do
## (flail, stick the landing, bowl, be caught, be kicked home). Runs on the hero's own machine; the host counts.

var _hero: PetrelHero
var _air_s: float = 0.0
var _top: float = 0.0
var _culprit: int = 0
var _hit_ids: Dictionary = {}
var _pins: int = 0
var _tucked_ms: int = -10000
var _harmless: bool = false
var _jet_s: float = 0.0
var _recoil_s: float = 0.0
var _fall: float = 0.0
var _flail_left: float = 0.0
var _flail_on: bool = false

## Ground speed past which an unpowered fall switches from the tucked freefall pose to the arms-out flail.
const LONG_FALL_SPEED: float = 22.0


func setup(hero: PetrelHero) -> void:
	_hero = hero


static func _num(key: String, fallback: float) -> float:
	return GameConfig.num("cooked." + key, fallback)


func _lacks(plate: int) -> bool:
	return CookedLedger.lacks(_hero.get_peer_id(), plate)


# --- Missing plates ------------------------------------------------------------------------------

## No boots, no grip.
func grip() -> float:
	return _num("bare_feet_grip", 0.16) if _lacks(CookedLedger.Plate.GREAVES) and _hero.is_armored() else 1.0


func push_mult() -> float:
	return _num("no_pauldron_push", 1.3) if _lacks(CookedLedger.Plate.PAULDRON) else 1.0


func tick(delta: float, can_act: bool) -> void:
	_hero.get_camera_rig().wobble = 1.0 if _lacks(CookedLedger.Plate.HELMET) else 0.0
	if can_act and _hero.is_armored() and _hero.get_ride() == null:
		_tick_jet(delta)
		_tick_recoil(delta)
		_tick_landing()
	_fall = -_hero.velocity.y if not _hero.is_on_floor() else 0.0
	_tick_long_fall(delta)


## Fast unpowered falls throw the arms and legs wide, then drop the flail the instant they land or power up.
func _tick_long_fall(delta: float) -> void:
	_flail_left = maxf(0.0, _flail_left - delta)
	var state: int = _hero.get_movement_state()
	var fast: bool = _fall > LONG_FALL_SPEED and state == GameTypes.MovementState.GROUNDED and not _hero.is_acrobat() and not _hero.is_guided_fall() \
		and _hero.get_ride() == null and not _hero.is_eliminated()
	if not fast:
		if _hero.is_on_floor() or state != GameTypes.MovementState.GROUNDED or _fall <= LONG_FALL_SPEED * 0.6:
			_clear_long_fall()
		return
	if _flail_left > 0.0:
		return
	_flail_left = 2.4
	_flail_on = true
	_hero.broadcast_anim("long_fall_flail", 2.5, false)


func _clear_long_fall() -> void:
	_flail_left = 0.0
	if not _flail_on:
		return
	_flail_on = false
	var animator: HeroRigAnimator = _hero.get_animator()
	var current: String = str(animator.get("_override")) if animator != null else ""
	if current.is_empty() or current == "long_fall_flail":
		_hero.broadcast_anim("", 0.0, false)


## Half a jet: it carries for a moment and then flips its owner over.
func _tick_jet(delta: float) -> void:
	if not _lacks(CookedLedger.Plate.THRUSTER) or not _hero.is_flying():
		_jet_s = 0.0
		return
	_jet_s += delta
	if _jet_s > _num("half_jet_s", 1.5):
		_jet_s = 0.0
		var side: Vector3 = Vector3.RIGHT.rotated(Vector3.UP, randf() * TAU)
		_hero.velocity = _hero.velocity * 0.4 + side * 7.0 + Vector3.UP * 3.0
		_hero.set_state(GameTypes.MovementState.GROUNDED)
		_hero.broadcast_anim("stall_tumble", 0.7, false)
		VfxManager.spark(_hero.global_position + Vector3.UP, Vector3.DOWN, Color(1.0, 0.6, 0.25), 14)
		CookedLedger.shout("PFFT", _hero.global_position + Vector3.UP * 2.2, 0.7)


## One bare hand on the trigger pushes back.
func _tick_recoil(delta: float) -> void:
	_recoil_s -= delta
	if _lacks(CookedLedger.Plate.GAUNTLET) and _recoil_s <= 0.0 and not _hero.is_building() and Input.is_action_pressed("fire_repulsor"):
		_recoil_s = 0.45
		_hero.velocity -= _hero.get_aim_direction() * _num("bare_hand_recoil", 7.5)
		_hero.get_camera_rig().add_shake(0.12)


func _tick_landing() -> void:
	if _lacks(CookedLedger.Plate.GREAVES) and _hero.is_on_floor() and _fall > _num("slip_fall", 17.0) and not _hero.is_hit_immune():
		var ahead: Vector3 = Vector3(_hero.velocity.x, 0, _hero.velocity.z)
		_harmless = true
		_hero.broadcast_anim("slip_back", 0.78, false)
		_hero.tumble((ahead.normalized() if ahead.length() > 1.0 else Vector3(sin(_hero.get_facing()), 0, cos(_hero.get_facing()))) * 14.0 + Vector3.UP * 4.0)
		CookedLedger.shout("SLIP", _hero.global_position + Vector3.UP * 2.0, 0.8)


# --- In the air ----------------------------------------------------------------------------------

func launched(culprit: int) -> void:
	_air_s = 0.0
	_top = 0.0
	_culprit = culprit
	_hit_ids.clear()
	_pins = 0
	AudioMixer.hush(1.6)
	CookedLedger.note(_hero.get_peer_id(), "ragdolls")


## A kick from a friend is transport, never the end.
func harmless() -> void:
	_harmless = true


## Caught himself in the air: the flight counts, the splat does not come.
func saved() -> void:
	_tell_flight()
	_harmless = false


## Arms and legs steer a little.
func flail(delta: float, wish: Vector3) -> Vector3:
	_air_s += delta
	_top = maxf(_top, _hero.velocity.length())
	if Input.is_action_just_pressed("jump_ascend"):
		_tucked_ms = Time.get_ticks_msec()
	_bowl()
	_look_for_hands()
	return wish * _num("flail_pull", 11.0) * delta


## Everything in the way of a flying hero is a pin.
func _bowl() -> void:
	var speed: float = _hero.velocity.length()
	if speed < 9.0:
		return
	var at: Vector3 = _hero.global_position + Vector3.UP
	var by: int = _culprit if _culprit > 0 else _hero.get_peer_id()
	for foe: Node3D in Fx.near(get_tree(), &"enemies", at, 2.4):
		if _hit_ids.has(foe.get_instance_id()):
			continue
		_hit_ids[foe.get_instance_id()] = true
		_pins += 1
		PhysicsImpactBus.impact(foe, by, speed * _num("pin_damage_per_mps", 3.0), "hero_bowling", _hero.velocity * 0.8 + Vector3.UP * 6.0, Fx.center(foe))
		CookedLedger.pin(_hero.get_peer_id(), _culprit, _pins, foe.global_position + Vector3.UP * 2.0)
	for titan: Node3D in Fx.near(get_tree(), &"boss", at, 14.0):
		if _hit_ids.has(titan.get_instance_id()) or not (titan is BossBase) or not (titan as BossBase).touches(at, 1.6):
			continue
		_hit_ids[titan.get_instance_id()] = true
		PhysicsImpactBus.impact(titan, by, speed * _num("missile_damage_per_mps", 9.0), "hero_bowling", Vector3.ZERO, at)
		CookedLedger.shout("BONK", at + Vector3.UP * 2.0, 1.6)
		_hero.velocity = -_hero.velocity * 0.35 + Vector3.UP * 7.0


## A friend on the wing picks a tumbling hero out of the air.
func _look_for_hands() -> void:
	if _air_s < 0.35 or _hero.is_on_floor():
		return
	for node: Node in get_tree().get_nodes_in_group("heroes"):
		var friend: PetrelHero = node as PetrelHero
		if friend == _hero or not friend.is_armored() or not friend.is_flying() or (friend.get_peer_id() == _culprit and _air_s < 1.0):
			continue
		if friend.global_position.distance_to(_hero.global_position) < GameConfig.num("hero_iron_man.combat.air_catch_radius_m", 4.5):
			_tell_flight()
			CookedLedger.caught_by(_hero.get_peer_id(), friend.get_peer_id())
			CookedLedger.shout("GOTCHA", _hero.global_position + Vector3.UP * 2.0, 1.0)
			friend.broadcast_anim("catch_ally", 0.44, true)
			_hero.get_up_now(friend.velocity * 0.7 + Vector3.UP * 4.0)
			return


func _tell_flight() -> void:
	CookedLedger.note(_hero.get_peer_id(), "airtime", _air_s)
	CookedLedger.note(_hero.get_peer_id(), "top_speed", _top)


## The end of the flight. True when it was settled here: landed on the feet, or the last splat of a bare hero.
func touched(wall: bool, speed: float) -> bool:
	_tell_flight()
	var id: int = _hero.get_peer_id()
	var at: Vector3 = _hero.global_position
	var harmless_flight: bool = _harmless
	_harmless = false
	if CookedLedger.is_cooked(id) and speed > _num("super_splat_speed", 15.0) and not harmless_flight:
		CookedLedger.note(id, "supers")
		CookedLedger.shout("SPLAT", at + Vector3.UP * 2.0, 1.8)
		VoicePlayer.hero(id, "super_splat")
		VfxManager.dust(at, 6.0)
		VfxManager.sound("wall_splat", at)
		_hero.get_camera_rig().splat(1.3)
		_hero.super_splat()
		return true
	if wall:
		CookedLedger.note(id, "splats")
		CookedLedger.shout("SPLAT", at + Vector3.UP * 2.0, 1.1)
		_hero.get_camera_rig().splat(0.7)
		return false
	if Time.get_ticks_msec() - _tucked_ms < int(_num("stick_window_s", 0.4) * 1000.0):
		CookedLedger.note(id, "landings")
		CookedLedger.shout("NAILED IT", at + Vector3.UP * 2.2, 0.9)
		VfxManager.dust(at, 2.6)
		_hero.get_up_now(Vector3.ZERO)
		_hero.broadcast_anim("slam_impact_pose", 0.55, false)
		return true
	CookedLedger.note(id, "faceplants")
	return false


## Lying there, every press of the jump key helps.
func mash() -> float:
	return _num("mash_s", 0.22) if Input.is_action_just_pressed("jump_ascend") else 0.0

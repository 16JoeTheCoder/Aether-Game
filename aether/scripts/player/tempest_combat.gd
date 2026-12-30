class_name TempestCombat
extends HeroCombat

## Tempest's weapons. The salvaged maul of Act 1 is reforged into the Stormcrown axe in Act 2 and crowned in Act 3:
## every step hits harder, reaches further and throws more lightning. Slot 1 is the weapon itself, slot 2 chain
## lightning, slot 3 the ground. X calls the orbital strike, which splits into a cage through Halyard's prism.

const STORM: Color = Color(0.45, 0.85, 1.0)
const SWING_GAP_S: Array[float] = [0.36, 0.38, 0.58]
const SWING_CLIPS: Array[String] = ["tempest_drive_a", "tempest_drive_b", "tempest_drive_heavy"]
const COMBO_WINDOW_MS: int = 1100
const CAGE_BOLTS: int = 12
const AURA_TICK_S: float = 0.5

var _hammer: StormHammer
var _beat: int = 0
var _beat_ms: int = -10000
var _strike_cd: float = 0.0
var _vortex: float = 0.0
var _dome_left: float = 0.0
var _dome_tick: float = 0.0
var _aura_tick: float = 0.0
var _leap: float = -1.0
var _leaping: bool = false


func _num(key: String, fallback: float) -> float:
	return GameConfig.num("hero_tempest." + key, fallback)


func _rig() -> TempestAnimator:
	return _hero.get_animator() as TempestAnimator


func has_hammer() -> bool:
	return not is_instance_valid(_hammer)


func get_hammer() -> StormHammer:
	return _hammer if is_instance_valid(_hammer) else null


## Damage of the weapon in hand: 1 for the maul, more for the axe, most for the crowned axe.
func forge() -> float:
	var steps: Array = GameConfig.list("hero_tempest.forge_mult")
	var tier: int = _hero.get_origin_tier()
	return float(steps[tier]) if tier < steps.size() else 1.0


func tick(delta: float, can_act: bool) -> void:
	_strike_cd -= delta
	super(delta, can_act)
	_rig().set_storm(is_overdriven() or is_raging())
	_spin_vortex(delta)
	_pull_dome(delta)
	_burn_aura(delta)
	_fly_leap(delta, can_act)


func is_raging() -> bool:
	return suit_mode == GameTypes.SuitMode.WEAPONS


func get_ultimate_name() -> String:
	return "STORM STRIKE"


func is_ultimate_ready() -> bool:
	if _strike_cd > 0.0:
		return false
	if _supercharged:
		return true
	if _hero.get_origin_tier() == GameTypes.OriginTier.OMEGA_SUIT:
		return energy >= 45.0
	return energy >= 90.0


func _use_weapon(_delta: float) -> void:
	var primary: bool = _attack1_pressed() and _fire_cd <= 0.0
	var secondary: bool = _attack2_just_pressed()
	if not has_hammer() and (primary or secondary):
		_hammer.clap_on_catch = true
		recall_hammer()
		_fire_cd = 0.25
		return
	# Attack 1 (LMB / 1): Clean forward heavy hammer drive (or contextual hammer throw when aiming at a distant target).
	if primary:
		var close_foe: Node3D = Fx.nearest(get_tree(), &"enemies", _hero.global_position, 6.2)
		var distant_foe: Node3D = aimed_foe(68.0, 0.94)
		var distant_ok: bool = close_foe == null and distant_foe != null and distant_foe.global_position.distance_to(_hero.global_position) > 11.5
		if distant_ok and _attack1_just_pressed():
			throw_hammer()
			_fire_cd = 0.35
		else:
			swing()
	# Attack 2 (RMB / 2): Lightning / Ground-Breaker AOE (dive thunder-slam when airborne, ground fissure + chain lightning on ground).
	if secondary:
		if not _hero.is_on_floor() and _hero.global_position.y - _hero.ground_point(_hero.global_position).y > 3.5:
			start_slam()
		elif float(cooldowns["alt"]) <= 0.0:
			cooldowns["alt"] = 2.0
			break_ground()
			arc_lightning()
		else:
			arc_lightning()


## The thunder stance: an aura that shocks whatever comes close and drains energy for it.
func _burn_aura(delta: float) -> void:
	if not is_raging() or not _hero.is_armored() or not _hero.is_local():
		return
	energy = maxf(0.0, energy - 5.0 * delta)
	_aura_tick += delta
	if _aura_tick < AURA_TICK_S or energy < 1.0:
		return
	_aura_tick = 0.0
	var at: Vector3 = _hero.global_position + Vector3.UP
	var left: int = 3 + _hero.get_origin_tier()
	for victim: Node3D in Fx.near(get_tree(), &"enemies", _hero.global_position, _num("aura_radius_m", 7.0)):
		_show("lightning", at, Fx.center(victim))
		PhysicsImpactBus.impact(victim, _hero.get_peer_id(), _num("aura_damage", 16.0) * forge(), "thunder_aura", Vector3.ZERO, Fx.center(victim))
		left -= 1
		if left == 0:
			break


## Q: a dome of static that drags everything within 14 m to its middle.
func ability_q() -> void:
	if float(cooldowns["q"]) > 0.0 or not _spend(24.0):
		return
	cooldowns["q"] = _num("dome_cooldown_s", 8.0)
	_dome_left = 1.6
	_dome_tick = 0.0
	_hero.release_harpoon()
	_hero.broadcast_anim("call_storm", 0.8, true)


func _pull_dome(delta: float) -> void:
	if _dome_left <= 0.0:
		return
	_dome_left -= delta
	_dome_tick -= delta
	if _dome_tick > 0.0:
		return
	_dome_tick = 0.3
	var at: Vector3 = _hero.global_position
	var radius: float = _num("dome_radius_m", 14.0)
	_show("ring", at + Vector3.UP * 0.5, Vector3.ZERO, radius)
	for victim: Node3D in Fx.near(get_tree(), &"enemies", at, radius):
		_show("lightning", at + Vector3.UP, Fx.center(victim))
		PhysicsImpactBus.impact(victim, _hero.get_peer_id(), 14.0 * forge(), "static_vortex", (at - victim.global_position).limit_length(12.0), Fx.center(victim))


## E: from the ground, hold to charge a leap that comes down as a crater slam. In the air it slams at once.
func ability_e() -> void:
	if _hero.is_on_floor() and _leap < 0.0:
		_leap = 0.0
	elif not _hero.is_on_floor():
		start_slam()


func _fly_leap(delta: float, can_act: bool) -> void:
	if _leaping:
		if _hero.velocity.y < 2.0:
			_leaping = false
			start_slam()
		return
	if _leap < 0.0:
		return
	if not can_act:
		_leap = -1.0
		return
	_leap = minf(1.0, _leap + delta / 0.8)
	_hero.broadcast_anim("leap_charge", 0.12, false)
	if Input.is_action_pressed("jump_ascend"):
		return
	leap_slam(_leap)


func leap_slam(charge: float) -> void:
	_leap = -1.0
	_leaping = true
	var aim: Vector3 = (_hero.get_aim_direction() * Vector3(1, 0, 1)).normalized()
	_hero.velocity = aim * lerpf(10.0, 26.0, charge) + Vector3.UP * lerpf(17.0, 34.0, charge)
	_hero.broadcast_anim("leap_launch", 0.5, false)
	_show("steam", _hero.global_position, Vector3.ZERO, 3.0 + 4.0 * charge)


## R: the weapon comes straight back through everything and lands in the fist with a thunderclap. Held already, it
## grounds the suit's heat instead.
func refresh() -> void:
	if not has_hammer():
		_hammer.clap_on_catch = true
		recall_hammer()
	elif _ready_for("r", _num("clap_cooldown_s", 6.0)):
		heat = maxf(0.0, heat - _cfg("vent_heat", 45.0))
		_hero.break_stall()
		thunderclap(5.0, 30.0)


func thunderclap(radius: float, damage: float) -> void:
	var at: Vector3 = _hero.global_position
	_hero.broadcast_anim("two_palm_blast", 0.45, true)
	_show("ring", at + Vector3.UP, Vector3.ZERO, radius)
	_show("lightning", at + Vector3.UP * 40.0, at)
	VfxManager.sound("orbital_impact", at)
	_hero.get_camera_rig().add_shake(0.5)
	Fx.blast(get_tree(), _foes(), at, radius, damage * forge(), 24.0, _hero.get_peer_id(), "thunderclap")


func _finisher_title() -> String:
	return "PIN-DROP"


func _finisher_line() -> String:
	return "You could hear it land"


@rpc("any_peer", "call_local", "unreliable")
func _rpc_pose(clip: String, seconds: float) -> void:
	_hero.get_animator().play_once(clip, seconds)


# --- Maul ----------------------------------------------------------------------------------------

func swing() -> void:
	if not _spend(3.0):
		return
	var now: int = Time.get_ticks_msec()
	_beat = (_beat + 1) % 3 if now - _beat_ms < COMBO_WINDOW_MS else 0
	_beat_ms = now
	_fire_cd = SWING_GAP_S[_beat]
	add_heat(1.0)
	_hero.broadcast_anim(SWING_CLIPS[_beat], SWING_GAP_S[_beat], true)
	_hero.face_aim(0.6)
	if _hero.is_on_floor():
		var aim: Vector3 = _hero.get_aim_direction()
		_hero.velocity += Vector3(aim.x, 0, aim.z).normalized() * 7.0
	VfxManager.sound("air_brake", _hero.global_position)
	# Pass 9: if locking onto a boss melee anchor, lunge in for heavy melee + armor break and get thrown clear.
	var lunge_dmg: float = (_num("swing_finisher_damage", 110.0) if _beat == 2 else _num("swing_damage", 58.0)) * forge()
	if try_boss_melee_lunge(lunge_dmg, "storm_maul"):
		return
	get_tree().create_timer(0.16).timeout.connect(_land_swing.bind(_beat))


func _land_swing(beat: int) -> void:
	if not is_inside_tree() or not _hero.is_armored():
		return
	var last: bool = beat == 2
	var aim: Vector3 = _hero.get_aim_direction()
	var from: Vector3 = _hero.global_position + Vector3.UP
	var tier: int = _hero.get_origin_tier()
	var reach: float = (_num("swing_range_m", 3.6) + tier * 0.6) * (1.25 if last else 1.0)
	var damage: float = (_num("swing_finisher_damage", 110.0) if last else _num("swing_damage", 58.0)) * _bonus("weapon_mult", 1.0) * forge()
	var push: Vector3 = aim * 14.0 + Vector3.UP * 20.0 if last else aim * 13.0 + Vector3.UP * 2.0
	var landed: bool = false
	for victim: Node3D in Fx.near(get_tree(), &"enemies", _hero.global_position, reach):
		if (Fx.center(victim) - from).normalized().dot(aim) > 0.1:
			PhysicsImpactBus.impact(victim, _hero.get_peer_id(), damage, "storm_maul", push, Fx.center(victim))
			landed = true
	var hit: Dictionary = _hero.aim_ray(reach + 2.5)
	var solid: Node = hit.get("collider") as Node
	if solid != null and not solid.is_in_group("enemies") and solid.has_method("apply_damage"):
		PhysicsImpactBus.impact(solid, _hero.get_peer_id(), damage, "storm_maul", aim * 13.0, hit["position"])
		landed = true
	landed = _bat_loose_things(from, aim, reach + 1.5) or landed
	if landed:
		_hero.get_camera_rig().add_shake(0.3 if last else 0.16)
		Fx.pulse(_hero.get_parent(), from + aim * 2.0, 1.6 if last else 0.9, STORM, 0.2, true)
		VfxManager.sound("slam" if last else "wall_splat", from)
	if tier > 0:
		var foe: Node3D = Fx.nearest(get_tree(), &"enemies", _hero.global_position, reach + 6.0)
		if foe != null:
			chain(from + aim, foe, tier * 2, 18.0 * forge(), "storm_edge")
	if last and tier == GameTypes.OriginTier.OMEGA_SUIT:
		_send_crescent(from, (aim * Vector3(1, 0.4, 1)).normalized())


## The crowned axe finishes its combo with a blade of lightning that travels on without it.
func _send_crescent(from: Vector3, aim: Vector3) -> void:
	var side: Vector3 = aim.cross(Vector3.UP).normalized()
	for i: int in 6:
		var at: Vector3 = from + aim * (3.0 + i * 4.0)
		get_tree().create_timer(0.05 * i).timeout.connect(func() -> void:
			if not is_inside_tree():
				return
			_show("lightning", at - side * 3.5, at + side * 3.5)
			_show("bolt", at - side * 3.2, at + side * 3.2, 4.0)
			Fx.blast(get_tree(), _foes(), at - Vector3.UP, 3.4, _num("crescent_damage", 95.0), 22.0, _hero.get_peer_id(), "storm_crescent"))


## Salvage cores, relics and power cells fly where the weapon sends them. A core near a titan's bearing homes in on it.
func _bat_loose_things(from: Vector3, aim: Vector3, reach: float) -> bool:
	var batted: bool = false
	for loose: Node3D in Fx.near(get_tree(), &"tractorable", from, reach):
		if loose is RigidBody3D and (loose.global_position - from).normalized().dot(aim) > 0.0:
			var way: Vector3 = aim
			for titan: Node3D in Fx.near(get_tree(), &"boss", from, 120.0):
				var to: Vector3 = (Fx.center(titan) - loose.global_position).normalized()
				if to.dot(aim) > 0.7:
					way = to
			NetProtocol.request_tractor_grab.rpc_id(1, loose.get_path(), true, way * bat_speed())
			batted = true
	if batted:
		_show("dome", from + aim * 2.0, Vector3.ZERO, 3.0)
		_hero.get_camera_rig().add_shake(0.5)
	return batted


## Two and a half times the speed at which bodies splat on walls.
func bat_speed() -> float:
	return GameConfig.num("physics_and_gore.wall_splat_min_speed", 18.0) * 2.5


# --- Chain lightning -----------------------------------------------------------------------------

func arc_lightning() -> void:
	if not _spend(5.0):
		return
	_fire_cd = 0.3
	add_heat(2.0)
	_hero.face_aim(0.5)
	_hero.broadcast_anim("arc_cast", 0.3, true)
	var hand: Vector3 = _rig().get_socket("palm_l").global_position
	VfxManager.sound("repulsor", hand)
	var reach: float = _num("arc_range_m", 32.0)
	var damage: float = _num("arc_damage", 34.0) * _bonus("weapon_mult", 1.0) * forge()
	var relay: Dictionary = PrismRelayInterface.refract_ability(get_tree(), &"lightning", hand, _hero.get_aim_direction(), 1.0)
	if bool(relay.get("accepted", false)):
		split_through_relay(hand, relay["impact_position"], damage * float(relay["multiplier"]))
		return
	var assisted_aim: Vector3 = assist_aim(hand, _hero.get_aim_direction(), reach)
	for aim: Vector3 in fan(hand, assisted_aim):
		var foe: Node3D = _foe_along(aim, reach)
		if foe != null:
			chain(hand, foe, 2 + _hero.get_origin_tier(), damage, "chain_lightning")
			continue
		var hit: Dictionary = _hero.aim_ray(reach, aim)
		var end: Vector3 = hit.get("position", hand + aim * reach)
		_show("lightning", hand, end)
		var target: Node = hit.get("collider") as Node
		if target != null and target.has_method("apply_damage"):
			PhysicsImpactBus.impact(target, _hero.get_peer_id(), damage, "chain_lightning", aim * 3.0, end)


func _foe_along(aim: Vector3, reach: float) -> Node3D:
	var from: Vector3 = _hero.global_position + Vector3.UP
	var best: Node3D = null
	var best_score: float = 0.93
	for foe: Node3D in Fx.near(get_tree(), &"enemies", from, reach):
		var score: float = aim.dot((Fx.center(foe) - from).normalized())
		if score > best_score:
			best = foe
			best_score = score
	return best


## One bolt into Halyard's prism, up to eight out of it. Returns how many foes were struck.
func split_through_relay(from: Vector3, prism: Vector3, damage: float) -> int:
	_show("lightning", from, prism)
	var struck: int = 0
	for group: StringName in _foes():
		for foe: Node3D in Fx.near(get_tree(), group, prism, 30.0):
			if struck >= 8:
				return struck
			struck += 1
			_show("lightning", prism, Fx.center(foe))
			PhysicsImpactBus.impact(foe, _hero.get_peer_id(), damage, "chain_lightning", Vector3.ZERO, Fx.center(foe))
	return struck


## A bolt out of the sky that leaves what it hits twitching.
func call_bolt() -> void:
	if float(cooldowns["alt"]) > 0.0 or not _spend(18.0):
		return
	cooldowns["alt"] = _num("bolt_cooldown_s", 3.0)
	add_heat(6.0)
	_hero.broadcast_anim("call_bolt", 0.6, true)
	var at: Vector3 = _hero.get_aim_point(70.0)
	_show("ring", at + Vector3.UP * 0.4, Vector3.ZERO, 5.0)
	get_tree().create_timer(0.35).timeout.connect(func() -> void:
		if not is_inside_tree():
			return
		for i: int in 3:
			_show("lightning", at + Vector3(i * 4.0 - 4.0, 70.0, 0), at)
		VfxManager.sound("orbital_impact", at)
		Fx.blast(get_tree(), _foes(), at - Vector3.UP * 0.5, 5.0, _num("bolt_damage", 90.0) * forge(), 6.0, _hero.get_peer_id(), "thunderbolt")
		for foe: Node3D in Fx.near(get_tree(), &"enemies", at, 5.0):
			afflict(foe, "stun", 1.4))


# --- The ground ----------------------------------------------------------------------------------

## A crack runs along the ground and throws up whatever stands on it.
func break_ground() -> void:
	if not _spend(12.0):
		return
	_fire_cd = 1.0
	add_heat(6.0)
	_hero.face_aim(0.8)
	_hero.broadcast_anim("ground_break", 0.7, true)
	var from: Vector3 = _hero.global_position
	var way: Vector3 = (_hero.get_aim_direction() * Vector3(1, 0, 1)).normalized()
	for i: int in 7:
		get_tree().create_timer(0.3 + i * 0.07).timeout.connect(_crack.bind(from + way * (2.5 + i * 3.2)))


func _crack(at: Vector3) -> void:
	if not is_inside_tree():
		return
	at = _hero.ground_point(at)
	_show("steam", at, Vector3.ZERO, 2.8)
	_show("lightning", at, at + Vector3.UP * 6.0)
	VfxManager.shake_at(at, 0.3, 30.0)
	for group: StringName in _foes():
		for foe: Node3D in Fx.near(get_tree(), group, at, 3.0):
			PhysicsImpactBus.impact(foe, _hero.get_peer_id(), _num("fissure_damage", 62.0) * forge(), "ground_breaker", Vector3.UP * 19.0, Fx.center(foe))


func hurl_boulder() -> void:
	if float(cooldowns["alt"]) > 0.0 or not _spend(20.0):
		return
	cooldowns["alt"] = _num("boulder_cooldown_s", 2.6)
	add_heat(8.0)
	_hero.face_aim(0.8)
	_hero.broadcast_anim("boulder_heave", 0.5, true)
	var from: Vector3 = _hero.global_position + Vector3.UP * 2.6
	_show("steam", _hero.global_position, Vector3.ZERO, 3.0)
	_rpc_boulder.rpc(from, (_hero.get_aim_point(90.0) - from).normalized())


@rpc("any_peer", "call_local", "reliable")
func _rpc_boulder(from: Vector3, aim: Vector3) -> void:
	var rock: StormBoulder = StormBoulder.new()
	rock.setup(_hero, _num("boulder_damage", 150.0) * forge())
	_hero.get_parent().add_child(rock)
	rock.global_position = from
	rock.linear_velocity = aim * _num("boulder_speed", 44.0) + Vector3.UP * 5.0
	rock.reset_physics_interpolation()


# --- Throwing ------------------------------------------------------------------------------------

func throw_hammer() -> void:
	if not has_hammer() or not _spend(9.0):
		return
	add_heat(5.0)
	_hero.face_aim(0.8)
	if _hero.is_flying():
		_hero.set_state(GameTypes.MovementState.GROUNDED)
	var from: Vector3 = _hero.global_position + Vector3.UP * 1.4
	var pins: bool = _hero.get_origin_tier() >= GameTypes.OriginTier.MK2_AERIAL
	var target: Vector3 = _hero.get_aim_point(90.0)
	var course: Vector3 = (target - from).normalized() if target.distance_to(from) > 2.0 else _hero.get_aim_direction()
	_rpc_throw.rpc(from + course, course, pins, int(_num("ricochet_bounces", 4.0)) if _augments.has(GameTypes.AugmentType.RICOCHET_STORM_HAMMER) else 0)


@rpc("any_peer", "call_local", "reliable")
func _rpc_throw(from: Vector3, course: Vector3, pins: bool, hops: int) -> void:
	if is_instance_valid(_hammer):
		_hammer.queue_free()
	_hammer = StormHammer.new()
	_hammer.setup(_hero, course, pins, hops)
	_hero.get_parent().add_child(_hammer)
	_hammer.global_position = from
	_hammer.reset_physics_interpolation()
	_rig().set_hammer_in_hand(false)
	_hero.get_animator().play_once("hammer_throw", 0.45)
	VfxManager.sound("missile", from)


func recall_hammer() -> void:
	if is_instance_valid(_hammer):
		_hero.broadcast_anim("catch_ally", 0.35, true)
		_rpc_recall.rpc()


@rpc("any_peer", "call_local", "reliable")
func _rpc_recall() -> void:
	if is_instance_valid(_hammer):
		_hammer.call_back()


func catch_hammer(hammer: StormHammer) -> void:
	if hammer == _hammer:
		_hammer = null
		_rig().set_hammer_in_hand(true)
		if _hero.is_local():
			_hero.broadcast_anim("catch_ally", 0.3, true)
		VfxManager.sound("build_snap", _hero.global_position)
		if hammer.clap_on_catch and _hero.is_local():
			thunderclap(_num("clap_radius_m", 10.0), _num("clap_damage", 70.0))


# --- Slam and vortex -----------------------------------------------------------------------------

func _shockwave(radius: float, damage: float, push: float) -> void:
	super(radius, damage, push)
	var at: Vector3 = _hero.global_position
	VfxManager.lightning(at + Vector3.UP * 60.0, at)
	if _augments.has(GameTypes.AugmentType.METEOR_ANVIL):
		get_tree().create_timer(0.7).timeout.connect(_aftershock.bind(at, radius))


func _aftershock(at: Vector3, radius: float) -> void:
	_rpc_slam_fx.rpc(at, radius)
	var foes: Array[StringName] = [&"enemies", &"boss"]
	Fx.blast(get_tree(), foes, at, radius, 60.0, 26.0, _hero.get_peer_id(), "meteor_anvil")


## Static Vortex: the spinning maul drags foes in and shocks them.
func _spin_vortex(delta: float) -> void:
	if not _augments.has(GameTypes.AugmentType.STATIC_VORTEX) or not _hero.is_flying():
		return
	_vortex += delta
	if _vortex < 0.35:
		return
	_vortex = 0.0
	var at: Vector3 = _hero.global_position
	for victim: Node3D in Fx.near(get_tree(), &"enemies", at, _num("vortex_radius_m", 9.0)):
		VfxManager.lightning(at + Vector3.UP, Fx.center(victim))
		PhysicsImpactBus.impact(victim, _hero.get_peer_id(), _num("vortex_damage", 14.0), "static_vortex", (at - victim.global_position).limit_length(9.0), Fx.center(victim))


# --- Orbital strike ------------------------------------------------------------------------------

func start_beam() -> void:
	if _strike_cd > 0.0:
		return
	var unlocked: bool = _hero.get_origin_tier() == GameTypes.OriginTier.OMEGA_SUIT or _supercharged or energy >= 90.0
	if not unlocked:
		return
	var cost: float = 45.0 if (_hero.get_origin_tier() == GameTypes.OriginTier.OMEGA_SUIT or _supercharged) else 70.0
	if not _supercharged and not _spend(cost):
		return
	_supercharged = false
	_strike_cd = _num("strike_cooldown_s", 6.0)
	_hero.broadcast_anim("call_strike", 0.8, true)
	call_strike(_hero.get_aim_point(BEAM_RANGE_M), _hero.get_aim_direction())


## Calls the strike down on `at`. Returns true when Halyard's prism split it into a cage.
func call_strike(at: Vector3, aim: Vector3) -> bool:
	var split: Dictionary = PrismRelayInterface.refract_ability(get_tree(), &"lightning", _hero.global_position + Vector3.UP, aim, 1.0)
	if not bool(split.get("accepted", false)):
		split = PrismRelayInterface.refract_ability(get_tree(), &"lightning", at + Vector3.UP * 55.0, Vector3.DOWN, 1.0)
	var caged: bool = bool(split.get("accepted", false))
	_rpc_strike.rpc(at, caged, split.get("impact_position", at), float(split.get("multiplier", 1.0)))
	Fx.spike(get_tree(), "orbital_strike")
	return caged


@rpc("any_peer", "call_local", "reliable")
func _rpc_strike(at: Vector3, caged: bool, prism: Vector3, power: float) -> void:
	Fx.pulse(_hero.get_parent(), at + Vector3.UP * 0.4, _num("strike_radius_m", 9.0), STORM, 0.7)
	VfxManager.sound("orbital_flare", at)
	var tree: SceneTree = get_tree()
	for i: int in int(_num("strike_ticks", 5.0)):
		tree.create_timer(0.7 + i * 0.13).timeout.connect(_strike_tick.bind(at, i))
	if caged:
		for i: int in int(_num("cage_pulses", 4.0)):
			tree.create_timer(0.7 + i * 0.3).timeout.connect(_cage_pulse.bind(prism, power, i))


func _strike_tick(at: Vector3, index: int) -> void:
	if not is_inside_tree():
		return
	var radius: float = _num("strike_radius_m", 9.0)
	if index == 0:
		Fx.beam(_hero.get_parent(), at, at + Vector3.UP * 260.0, radius * 0.32, STORM, 0.9)
		VfxManager.dust(at, radius)
		VfxManager.spark(at + Vector3.UP, Vector3.UP, STORM, 40)
		Fx.pulse(_hero.get_parent(), at + Vector3.UP, radius * 0.7, STORM, 0.45, true)
		VfxManager.shake_at(at, 0.9, 120.0)
		VfxManager.sound("orbital_impact", at)
		_overcharge_crew(at, radius + 3.0)
	VfxManager.lightning(at + Vector3(randf_range(-20, 20), 120, randf_range(-20, 20)), at + Vector3(randf_range(-5, 5), 0, randf_range(-5, 5)))
	if _hero.is_local():
		var foes: Array[StringName] = [&"enemies", &"boss"]
		Fx.blast(get_tree(), foes, at, radius, _num("strike_tick_damage", 150.0) * _bonus("weapon_mult", 1.0), 12.0, _hero.get_peer_id(), "orbital_strike")


## Each peer tops up its own hero: 150% energy and no heat for anyone standing in the light.
func _overcharge_crew(at: Vector3, radius: float) -> void:
	for node: Node in get_tree().get_nodes_in_group("heroes"):
		var hero: PetrelHero = node as PetrelHero
		if hero.is_local() and hero.is_armored() and hero.global_position.distance_to(at) < radius:
			hero.get_combat().grant_storm_charge(_num("storm_charge_s", 10.0))


func _cage_pulse(prism: Vector3, power: float, index: int) -> void:
	if not is_inside_tree():
		return
	var radius: float = _num("cage_radius_m", 22.0)
	for i: int in CAGE_BOLTS:
		var angle: float = (i + index * 0.5) * TAU / CAGE_BOLTS
		VfxManager.lightning(prism, prism + Vector3(cos(angle) * radius, -4.0, sin(angle) * radius))
	Fx.pulse(_hero.get_parent(), prism, radius, STORM, 0.35)
	if index == 0:
		GameEvents.black_box_highlight_triggered.emit("LIGHTNING CAGE", "One bolt in, twelve bolts out", int(_cfg("hit_stop_black_box_ms", 120.0)))
	if not _hero.is_local():
		return
	for group: StringName in [&"enemies", &"boss"]:
		for victim: Node3D in Fx.near(get_tree(), group, prism, radius):
			VfxManager.lightning(prism, Fx.center(victim))
			PhysicsImpactBus.impact(victim, _hero.get_peer_id(), _num("cage_damage", 170.0) * power, "lightning_cage", Vector3.ZERO, Fx.center(victim))

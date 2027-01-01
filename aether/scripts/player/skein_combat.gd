class_name SkeinCombat
extends HeroCombat

## Skein's lines. Slot 1 snares and pins, slot 2 shocks and wires foes up as conductors, slot 3 sets traps.
## Energy is line fluid: R changes the cartridge and snaps every line that still holds somebody.

const HAND_CLIPS: Array[String] = ["web_shot", "jab", "web_shot", "cross"]
const Q_HOLD_S: float = 0.28

enum Dash { NONE, ZIP, WIND_UP, SLING }

var _shots: int = 0
var _dash: int = Dash.NONE
var _dash_left: float = 0.0
var _dash_way: Vector3 = Vector3.FORWARD
var _dash_foe: Node3D
var _dash_point: Vector3 = Vector3.ZERO
var _struck: Array[Node3D] = []
var _q_hold: float = -1.0
var _wire_tick: float = 0.0
var _mines: Array[SkeinMine] = []
var _blitzing: bool = false


func _num(key: String, fallback: float) -> float:
	return GameConfig.num("hero_skein." + key, fallback)


func _rig() -> SkeinAnimator:
	return _hero.get_animator() as SkeinAnimator


func _bonus(key: String, fallback: float) -> float:
	if key == "shield_regen":
		return 0.0
	return fallback


func is_slamming() -> bool:
	return super() or _dash != Dash.NONE


func is_dashing() -> bool:
	return _dash != Dash.NONE


func cancel_slam() -> void:
	super()
	_dash = Dash.NONE


func tick(delta: float, can_act: bool) -> void:
	super(delta, can_act)
	_run_dash(delta)
	_run_wires(delta)
	if _q_hold < 0.0:
		return
	if not can_act:
		_q_hold = -1.0
	elif Input.is_action_pressed("special_q"):
		_q_hold += delta
		if _q_hold >= Q_HOLD_S:
			_q_hold = -1.0
			if not aerial_yank():
				zip_kick()
	else:
		_q_hold = -1.0
		zip_kick()


func get_ultimate_name() -> String:
	return "WEB BLITZ"


func is_ultimate_ready() -> bool:
	if _blitzing or _ult_cd > 0.0:
		return false
	if _supercharged:
		return true
	if _hero.get_origin_tier() == GameTypes.OriginTier.OMEGA_SUIT:
		return energy >= 45.0
	return energy >= 90.0


func _exit_tree() -> void:
	pass


## Balanced 2-button web kit:
## Attack 1 (LMB / 1) = Web Line (traversal & control): swing / web-zip when airborne or looking away from close foes;
##   rapid impact web snare / yank when aiming at enemies.
## Attack 2 (RMB / 2) = Web Strike (speed-scaled damage & AOE): kinetic zip-kick / slingshot slam while moving fast or
##   swinging (scales up to 2.6x with speed!); explosive web-ball + taser net AOE when grounded against a group.
func _use_weapon(_delta: float) -> void:
	if (_hero as SkeinHero).has_motor():
		return
	var skein: SkeinHero = _hero as SkeinHero
	var primary_tap: bool = _attack1_just_pressed() and _dash == Dash.NONE
	var primary_hold: bool = _attack1_pressed() and _fire_cd <= 0.0 and _dash == Dash.NONE
	var secondary_tap: bool = _attack2_just_pressed() and _dash == Dash.NONE

	if primary_tap or primary_hold:
		var target_foe: Node3D = aimed_foe(_num("web_range_m", 48.0), 0.92)
		if target_foe != null:
			# Aiming at an enemy: snare/control shots (and yank if already snared on fresh tap).
			if primary_tap and target_foe.has_method("is_snared") and bool(target_foe.call("is_snared")) and float(cooldowns["q"]) <= 0.0:
				aerial_yank()
				_fire_cd = 0.28
			elif primary_hold:
				shoot_web()
		elif primary_tap and skein != null:
			# Not aiming at an enemy: Web Line drives traversal (swing in air, or web-zip toward aimed perch).
			if skein.is_swinging():
				skein.release_line()
			elif not _hero.is_on_floor() or _hero.get_aim_direction().y > 0.15:
				skein.start_swing(false)
			else:
				shoot_web()
		elif primary_hold:
			shoot_web()

	if secondary_tap:
		var fast_or_air: bool = not _hero.is_on_floor() or (skein != null and skein.is_swinging()) or _hero.velocity.length() > 14.0
		var foe: Node3D = aimed_foe(_num("zip_range_m", 42.0), 0.88)
		if fast_or_air:
			if skein != null and skein.is_swinging():
				skein.release_line()
			if foe != null and float(cooldowns["q"]) <= 0.0:
				zip_kick()
			elif float(cooldowns["e"]) <= 0.0:
				ability_e()
			else:
				throw_web_ball()
		else:
			if float(cooldowns["alt"]) <= 0.0:
				throw_web_ball()
				if Fx.near(get_tree(), &"enemies", _hero.global_position, 14.0).size() >= 2:
					cast_net()
			else:
				fire_taser()


func _shoot_pose(clip: String, seconds: float) -> Vector3:
	_shots += 1
	_hero.face_aim(0.5)
	_hero.broadcast_anim(clip, seconds, true)
	return _rig().get_socket("palm_r" if _shots % 2 == 0 else "palm_l").global_position


@rpc("any_peer", "call_local", "unreliable")
func _rpc_pose(clip: String, seconds: float) -> void:
	_hero.get_animator().play_once(clip, seconds)


# --- Slot 1: impact webs -------------------------------------------------------------------------

func shoot_web() -> void:
	if not _spend(1.8):
		return
	_fire_cd = _num("web_interval_s", 0.12)
	var hand: Vector3 = _shoot_pose(HAND_CLIPS[_shots % HAND_CLIPS.size()], 0.2)
	VfxManager.sound("harpoon_fire", hand)
	var assisted_web: Vector3 = assist_aim(hand, _hero.get_aim_direction(), _num("web_range_m", 48.0))
	for aim: Vector3 in fan(hand, assisted_web):
		var hit: Dictionary = _hero.aim_ray(_num("web_range_m", 48.0), aim)
		var end: Vector3 = hit.get("position", hand + aim * _num("web_range_m", 48.0))
		_show("web", hand, end)
		var target: Node = hit.get("collider") as Node
		if target == null or not target.has_method("apply_damage"):
			continue
		PhysicsImpactBus.impact(target, _hero.get_peer_id(), _num("web_damage", 17.0) * _bonus("weapon_mult", 1.0), "impact_web", aim * 3.0, end)
		afflict(target, "snare", _num("snare_s", 4.0))
		if _augments.has(GameTypes.AugmentType.SYMBIOTE_IMPACT_WEBS):
			_hero.heal(1.5)
			for near: Node3D in Fx.near(get_tree(), &"enemies", end, 3.2):
				if near != target:
					_show("web", end, Fx.center(near))
					PhysicsImpactBus.impact(near, _hero.get_peer_id(), 9.0, "impact_web", Vector3.ZERO, Fx.center(near))
					afflict(near, "snare", 2.0)


## A fist-sized ball of line: knocks one foe off its feet and glues it where it lands.
func throw_web_ball() -> void:
	if not _spend(14.0):
		return
	cooldowns["alt"] = _num("ball_cooldown_s", 2.4)
	var hand: Vector3 = _shoot_pose("web_throw", 0.4)
	var foe: Node3D = aimed_foe(_num("web_range_m", 48.0), 0.95)
	var end: Vector3 = Fx.center(foe) if foe != null else _hero.get_aim_point(48.0)
	_show("web", hand, end, 4.0)
	_show("dome", end, Vector3.ZERO, 1.6)
	if foe != null:
		var aim: Vector3 = (end - hand).normalized()
		PhysicsImpactBus.impact(foe, _hero.get_peer_id(), _num("ball_damage", 42.0), "web_ball", aim * _num("ball_impulse", 44.0) + Vector3.UP * 3.0, end)
		afflict(foe, "snare", 5.0)
		afflict(foe, "stun", 4.5)


# --- Slot 2: taser webs --------------------------------------------------------------------------

func fire_taser() -> void:
	if not _spend(4.5):
		return
	_fire_cd = _num("taser_interval_s", 0.34)
	var hand: Vector3 = _shoot_pose("web_shot", 0.3)
	for aim: Vector3 in fan(hand, _hero.get_aim_direction()):
		var hit: Dictionary = _hero.aim_ray(36.0, aim)
		var target: Node3D = hit.get("collider") as Node3D
		var end: Vector3 = hit.get("position", hand + aim * 36.0)
		_show("web", hand, end)
		_show("lightning", hand, end)
		if target != null and target.is_in_group("enemies"):
			chain(hand, target, 2, _num("taser_damage", 26.0) * _bonus("weapon_mult", 1.0), "taser_web", 8.0, _num("taser_stun_s", 0.7))
		elif target != null and target.has_method("apply_damage"):
			PhysicsImpactBus.impact(target, _hero.get_peer_id(), _num("taser_damage", 26.0), "taser_web", aim, end)


## Wires a crowd up: for seven seconds they pass current on, hers and everybody else's.
func wire_up() -> void:
	if not _spend(18.0):
		return
	cooldowns["alt"] = _num("conduct_cooldown_s", 5.0)
	var hand: Vector3 = _shoot_pose("web_throw", 0.4)
	var foe: Node3D = aimed_foe(36.0, 0.92)
	var at: Vector3 = foe.global_position if foe != null else _hero.get_aim_point(36.0)
	_show("web", hand, at + Vector3.UP, 2.0)
	for near: Node3D in Fx.near(get_tree(), &"enemies", at, 7.0):
		_show("web", at + Vector3.UP, Fx.center(near))
		afflict(near, "conduct", _num("conduct_s", 7.0))
		afflict(near, "stun", 0.8)


func _run_wires(delta: float) -> void:
	_wire_tick -= delta
	if _wire_tick > 0.0 or not _hero.is_local():
		return
	_wire_tick = 0.6
	var wired: Array[Node3D] = []
	for foe: Node3D in Fx.near(get_tree(), &"enemies", _hero.global_position, 70.0):
		if bool(foe.call("is_conducting")):
			wired.append(foe)
	for i: int in wired.size():
		var a: Vector3 = Fx.center(wired[i])
		if i > 0 and a.distance_to(Fx.center(wired[i - 1])) < 14.0:
			_show("lightning", Fx.center(wired[i - 1]), a)
		PhysicsImpactBus.impact(wired[i], _hero.get_peer_id(), 7.0 * minf(4.0, wired.size()), "taser_web", Vector3.ZERO, a)


# --- Slot 3: traps -------------------------------------------------------------------------------

func set_mine() -> void:
	if not _spend(10.0):
		return
	_fire_cd = 0.6
	_shoot_pose("web_throw", 0.35)
	_mines = _mines.filter(func(m: Variant) -> bool: return is_instance_valid(m))
	if _mines.size() >= int(_num("mine_max", 4.0)):
		_mines.pop_front().queue_free()
	var hit: Dictionary = _hero.aim_ray(30.0)
	_rpc_mine.rpc(hit.get("position", _hero.ground_point(_hero.get_aim_point(16.0))), hit.get("normal", Vector3.UP))


@rpc("any_peer", "call_local", "reliable")
func _rpc_mine(at: Vector3, normal: Vector3) -> void:
	var mine: SkeinMine = SkeinMine.new()
	mine.setup(_hero)
	_hero.get_parent().add_child(mine)
	var side: Vector3 = normal.cross(Vector3.RIGHT if absf(normal.x) < 0.8 else Vector3.FORWARD).normalized()
	mine.global_transform = Transform3D(Basis(side, normal, side.cross(normal)), at)
	_mines.append(mine)
	VfxManager.sound("build_snap", at)


## Ropes the two closest foes and pulls them together hard enough to splat on each other.
func spring_mine(mine: SkeinMine) -> void:
	var at: Vector3 = mine.global_position
	mine.queue_free()
	var foes: Array[Node3D] = Fx.near(get_tree(), &"enemies", at, 12.0)
	foes.sort_custom(func(a: Node3D, b: Node3D) -> bool: return a.global_position.distance_squared_to(at) < b.global_position.distance_squared_to(at))
	_show("ring", at + Vector3.UP * 0.4, Vector3.ZERO, 5.0)
	VfxManager.sound("harpoon_hit", at)
	var damage: float = _num("mine_damage", 85.0)
	if foes.size() < 2:
		if foes.size() == 1:
			PhysicsImpactBus.impact(foes[0], _hero.get_peer_id(), damage, "web_mine", Vector3.UP * 26.0, Fx.center(foes[0]))
		return
	var a: Vector3 = Fx.center(foes[0])
	var b: Vector3 = Fx.center(foes[1])
	_show("web", a, b, 3.0)
	var pull: Vector3 = (b - a).normalized() if a.distance_to(b) > 0.2 else Vector3.RIGHT
	PhysicsImpactBus.impact(foes[0], _hero.get_peer_id(), damage, "web_mine", pull * 30.0, a)
	PhysicsImpactBus.impact(foes[1], _hero.get_peer_id(), damage, "web_mine", pull * -30.0, b)
	for i: int in range(2, foes.size()):
		afflict(foes[i], "snare", 3.0)


func cast_net() -> void:
	if not _spend(20.0):
		return
	cooldowns["alt"] = _num("net_cooldown_s", 4.0)
	var hand: Vector3 = _shoot_pose("web_throw", 0.45)
	var reach: float = _num("net_range_m", 17.0)
	var aim: Vector3 = _hero.get_aim_direction()
	for ray: int in 9:
		_show("web", hand, hand + aim.rotated(Vector3.UP, (ray - 4) * 0.14) * reach)
	for foe: Node3D in Fx.near(get_tree(), &"enemies", _hero.global_position, reach):
		if aim.dot((Fx.center(foe) - hand).normalized()) > 0.78:
			_show("web", hand, Fx.center(foe), 1.6)
			afflict(foe, "snare", 5.0)
			afflict(foe, "stun", 2.0)
			PhysicsImpactBus.impact(foe, _hero.get_peer_id(), 20.0, "splitter_net", Vector3.DOWN * 4.0, Fx.center(foe))


# --- Q, E, R, Z ----------------------------------------------------------------------------------

## Q: a tap zips in feet first, holding it pulls the target over instead.
func ability_q() -> void:
	if float(cooldowns["q"]) <= 0.0:
		_q_hold = 0.0


## The speed part of her one damage budget: 1 standing, 2.6 flat out.
func speed_damage_mult() -> float:
	return _speed_part(_hero.velocity.length())


func _speed_part(speed: float) -> float:
	var most: float = GritConfig.skein_num("kinetic_speed_max")
	return clampf(1.0 + (most - 1.0) * speed / maxf(1.0, GritConfig.skein_num("kinetic_speed_full")), 1.0, most)


## Everything that makes a blow heavier is added up here, once, and cut off at the hard cap.
func kinetic_mult(speed: float) -> float:
	return clampf(_speed_part(speed), 1.0, GritConfig.skein_num("kinetic_hard_cap"))


# --- Blows: the owner says what it hit, the host decides what that did ----------------------------

const CLAIMS: Dictionary = {"zip_kick": ["zip_damage", 34.0]}

var _struck_ms: Dictionary = {}


func claim(foe: Node3D, kind: String, way: Vector3) -> void:
	if not is_instance_valid(foe) or not foe.is_inside_tree():
		return
	_rpc_claim.rpc_id(1, foe.get_path(), kind, _hero.global_position, way)
	if not NetProtocol.is_server_authority():
		# The host's answer takes a moment; the blow is felt now.
		HitFeel.strike(foe, {"source_peer_id": _hero.get_peer_id(), "amount": _base(kind) * kinetic_mult(way.length()), "impulse": way.normalized() * float(CLAIMS[kind][1]), "hit_position": Fx.center(foe), "source_tag": kind, "is_overkill_gore": false})


func _base(kind: String) -> float:
	return GritConfig.skein_num(str(CLAIMS[kind][0]))


@rpc("any_peer", "call_local", "reliable")
func _rpc_claim(path: NodePath, kind: String, at: Vector3, way: Vector3) -> void:
	if not NetProtocol.is_server_authority() or not multiplayer.get_remote_sender_id() in [0, _hero.get_peer_id()]:
		return
	judge(get_node_or_null(path) as Node3D, kind, at, way)


## Why the last claim was turned down, for the tests and the developer panel. Empty after one that held.
var refused: String = ""


func _refuse(why: String) -> float:
	refused = why
	return 0.0


## Host only. Returns the damage dealt, 0 for a claim that does not hold up.
func judge(foe: Node3D, kind: String, at: Vector3, way: Vector3) -> float:
	if foe == null or not CLAIMS.has(kind) or not at.is_finite() or not way.is_finite() or not _hero.is_armored():
		return _refuse("not a claim")
	if not foe.has_method("apply_damage") or not (foe.is_in_group("enemies") or foe.is_in_group("boss")):
		return _refuse("not a foe")
	# Two snapshots may lie between where she was and where she says she is, and as much between two views of the foe.
	var slack: float = GritConfig.skein_num("claim_reach_m") + _hero.velocity.length() * 0.2
	if at.distance_to(_hero.global_position) > slack or at.distance_to(Fx.center(foe)) > slack + float(foe.get_meta("reach", 0.0)):
		return _refuse("too far: %.0f m from where she is, %.0f m from the foe" % [at.distance_to(_hero.global_position), at.distance_to(Fx.center(foe))])
	# Not through a wall.
	var eye: Vector3 = at + Vector3.UP * 1.4
	var wall: Dictionary = _hero.get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(eye, Fx.center(foe), 1 | 2, [_hero.get_rid()]))
	if not wall.is_empty() and wall["collider"] != foe and (wall["position"] as Vector3).distance_to(Fx.center(foe)) > 2.0 + float(foe.get_meta("reach", 0.0)):
		return _refuse("behind a wall")
	var now: int = Time.get_ticks_msec()
	var key: int = foe.get_instance_id()
	var wait: float = GritConfig.skein_num("strike_boss_lockout_s" if foe.is_in_group("boss") else "strike_foe_lockout_s")
	if now - int(_struck_ms.get(key, -100000)) < int(wait * 1000.0):
		return _refuse("too soon")
	if _struck_ms.size() > 64:
		_struck_ms.clear()
	_struck_ms[key] = now
	refused = ""
	var speed: float = minf(way.length(), (_hero as SkeinHero).get_seen_speed() + GritConfig.skein_num("claim_speed_slack"))
	var amount: float = _base(kind) * kinetic_mult(speed)
	PhysicsImpactBus.impact(foe, _hero.get_peer_id(), amount, kind, way.normalized() * float(CLAIMS[kind][1]) + Vector3.UP * 5.0, Fx.center(foe))
	return amount


func zip_kick() -> void:
	if not _spend(8.0) or not _ready_for("q", _num("zip_cooldown_s", 2.5)):
		return
	# Pass 9: if aiming at a boss melee anchor, lunge directly to the anchor, strike with speed bonus & eject clear.
	if try_boss_melee_lunge(_num("zip_damage", 70.0) * speed_damage_mult(), "zip_kick"):
		_hero.broadcast_anim("slam_dive", 0.5, false)
		return
	var reach: float = _num("zip_range_m", 42.0)
	_dash_foe = aimed_foe(reach, 0.93)
	_dash_point = Fx.center(_dash_foe) if _dash_foe != null else _hero.get_aim_point(reach)
	_dash = Dash.ZIP
	_dash_left = 1.1
	_struck.clear()
	_hero.release_harpoon()
	_show("web", _rig().get_socket("palm_r").global_position, _dash_point, 1.5)
	_hero.broadcast_anim("slam_dive", 0.6, false)
	VfxManager.sound("harpoon_fire", _hero.global_position)


## Pulls the thing under the crosshair in: friends without a suit first, then loose cores, then foes.
func aerial_yank() -> bool:
	if not _ready_for("q", _num("zip_cooldown_s", 2.5)):
		return false
	var hand: Vector3 = _shoot_pose("web_yank", 0.45)
	var reach: float = _num("yank_range_m", 45.0)
	var rescue: bool = _augments.has(GameTypes.AugmentType.RAPID_RESCUE_SLINGSHOT)
	var aim: Vector3 = _hero.get_aim_direction()
	for group: StringName in [&"heroes", &"tractorable"]:
		for loose: Node3D in Fx.near(get_tree(), group, _hero.global_position, reach):
			var to: Vector3 = Fx.center(loose) - hand
			var wanted: bool = loose is RigidBody3D if group == &"tractorable" else loose != _hero and not bool(loose.call("is_armored")) and not bool(loose.call("is_eliminated"))
			if not wanted or to.normalized().dot(aim) < (0.2 if rescue and group == &"heroes" else 0.94):
				continue
			_show("web", hand, Fx.center(loose), 1.5)
			var pull: Vector3 = -to.normalized() * clampf(to.length() * 1.6, 14.0, 46.0) + Vector3.UP * 7.0
			NetProtocol.request_tractor_grab.rpc_id(1, loose.get_path(), true, pull)
			if rescue and group == &"heroes":
				loose.rpc("field_revive")
			return true
	var foe: Node3D = aimed_foe(reach, 0.94)
	if foe != null and foe.has_method("on_yanked"):
		_show("web", hand, Fx.center(foe), 3.0)
		foe.rpc_id(1, "on_yanked", _hero.get_peer_id())
		return true
	if foe == null or foe.is_in_group("boss"):
		return false
	_show("web", hand, Fx.center(foe), 1.5)
	var way: Vector3 = (_hero.global_position + Vector3.UP - Fx.center(foe)).normalized()
	PhysicsImpactBus.impact(foe, _hero.get_peer_id(), 30.0, "aerial_yank", way * 34.0, Fx.center(foe))
	afflict(foe, "snare", 3.0)
	return true


## E: two lines, one catapult. Winds up for a blink and flies feet first through everything in the way.
func ability_e() -> void:
	if not _spend(16.0) or not _ready_for("e", _num("sling_cooldown_s", 5.0)):
		return
	_dash = Dash.WIND_UP
	_dash_left = 0.26
	_dash_way = _hero.get_aim_direction()
	_struck.clear()
	var side: Vector3 = _hero.get_camera_rig().get_yaw_basis().x
	for s: float in [-1.0, 1.0]:
		_show("web", _rig().get_socket("palm_r" if s > 0.0 else "palm_l").global_position, _hero.global_position + _dash_way * 13.0 + side * s * 6.0 + Vector3.UP * 4.0, 2.0)
	if _augments.has(GameTypes.AugmentType.TRIPLE_TETHER_WRECKING_BALL):
		_show("web", _chest(), _hero.global_position + _dash_way * 13.0 + Vector3.UP * 9.0, 2.0)
	_hero.broadcast_anim("wall_cling", 0.26, false)
	VfxManager.sound("harpoon_fire", _hero.global_position)


func _run_dash(delta: float) -> void:
	if _dash == Dash.NONE:
		return
	_dash_left -= delta
	_hero.face_aim(0.2)
	match _dash:
		Dash.WIND_UP:
			_hero.velocity = -_dash_way * 9.0 + Vector3.UP * 3.0
			if _dash_left <= 0.0:
				_dash = Dash.SLING
				_dash_left = 1.0
				_hero.broadcast_anim("slam_dive", 1.0, false)
				VfxManager.sound("sonic_boom", _hero.global_position)
		Dash.SLING:
			_hero.velocity = _dash_way * _num("sling_speed", 54.0)
			_ram(3.2)
			if _dash_left <= 0.0 or ((_hero.is_on_floor() or _hero.is_on_wall()) and _dash_left < 0.92):
				_dash = Dash.NONE
				var heavy: bool = _augments.has(GameTypes.AugmentType.TRIPLE_TETHER_WRECKING_BALL)
				_hero.velocity = _dash_way * 8.0 + Vector3.UP * 9.0
				_shockwave(7.0 * (1.6 if heavy else 1.0), _num("sling_damage", 120.0) * (1.5 if heavy else 1.0) * speed_damage_mult(), 30.0)
		Dash.ZIP:
			if is_instance_valid(_dash_foe):
				_dash_point = Fx.center(_dash_foe)
			var to: Vector3 = _dash_point - (_hero.global_position + Vector3.UP)
			_hero.velocity = to.normalized() * _num("zip_speed", 58.0)
			if to.length() > 2.4 and _dash_left > 0.0 and not (_dash_left < 0.9 and _hero.is_on_wall()):
				return
			_dash = Dash.NONE
			_hero.velocity = to.normalized() * 6.0 + Vector3.UP * 10.0
			if is_instance_valid(_dash_foe) and to.length() < 5.0:
				_show("dome", _dash_point, Vector3.ZERO, 1.8)
				_hero.get_camera_rig().add_shake(0.3)
				PhysicsImpactBus.impact(_dash_foe, _hero.get_peer_id(), _num("zip_damage", 70.0) * _bonus("weapon_mult", 1.0) * speed_damage_mult(), "zip_kick", to.normalized() * 34.0 + Vector3.UP * 5.0, _dash_point)


## Everything the slingshot flies through is thrown ahead fast enough to splat.
func _ram(reach: float) -> void:
	for foe: Node3D in Fx.near(get_tree(), &"enemies", _hero.global_position, reach):
		if not _struck.has(foe):
			_struck.append(foe)
			PhysicsImpactBus.impact(foe, _hero.get_peer_id(), _num("sling_damage", 120.0) * 0.5 * speed_damage_mult(), "double_tether", _dash_way * _num("sling_impulse", 38.0) + Vector3.UP * 4.0, Fx.center(foe))


func snap_lines() -> int:
	var snapped: int = 0
	for foe: Node3D in Fx.near(get_tree(), &"enemies", _hero.global_position, 60.0):
		if not bool(foe.call("is_snared")):
			continue
		snapped += 1
		var at: Vector3 = Fx.center(foe)
		_show("dome", at, Vector3.ZERO, 2.2)
		_show("spark", at, Vector3.UP)
		afflict(foe, "release", 0.0)
		PhysicsImpactBus.impact(foe, _hero.get_peer_id(), _num("snap_damage", 45.0) * (2.0 if bool(foe.call("is_held")) else 1.0), "snap_line", Vector3.UP * 11.0, at)
	return snapped


func _finisher_title() -> String:
	return "PENDULUM PILEDRIVER"


func _finisher_line() -> String:
	return "Up, over, and straight down"


# --- X: Kinetic Web-Blitz ------------------------------------------------------------------------

func start_beam() -> void:
	if _blitzing or _ult_cd > 0.0:
		return
	var unlocked: bool = _hero.get_origin_tier() == GameTypes.OriginTier.OMEGA_SUIT or _supercharged or energy >= 90.0
	if not unlocked:
		return
	var marks: Array[Node3D] = pick_blitz_targets()
	var cost: float = 45.0 if (_hero.get_origin_tier() == GameTypes.OriginTier.OMEGA_SUIT or _supercharged) else 70.0
	if marks.is_empty() or (not _supercharged and not _spend(cost)):
		return
	_supercharged = false
	_ult_cd = 10.0
	_blitzing = true
	Fx.spike(get_tree(), "web_blitz")
	_hero.velocity = Vector3.UP * 16.0
	_hero.broadcast_anim("blitz_dash", 0.5, false)
	for i: int in marks.size():
		get_tree().create_timer(0.12 + i * 0.09).timeout.connect(_ricochet.bind(marks, i))
	get_tree().create_timer(0.3 + marks.size() * 0.09).timeout.connect(_loom_flurry)


## Up to twelve marks within 40 m, nearest first. A titan takes every line the crowd leaves over.
func pick_blitz_targets() -> Array[Node3D]:
	var limit: int = int(_num("blitz_targets", 12.0))
	var from: Vector3 = _hero.global_position
	var marks: Array[Node3D] = Fx.near(get_tree(), &"enemies", from, _num("blitz_range_m", 40.0))
	marks.sort_custom(func(a: Node3D, b: Node3D) -> bool: return a.global_position.distance_squared_to(from) < b.global_position.distance_squared_to(from))
	marks = marks.slice(0, limit)
	var titan: Node3D = Fx.nearest(get_tree(), &"boss", from, _num("blitz_range_m", 40.0))
	while titan != null and marks.size() < limit:
		marks.append(titan)
	return marks


func _ricochet(marks: Array[Node3D], index: int) -> void:
	if not is_inside_tree() or not is_instance_valid(marks[index]) or not marks[index].is_inside_tree():
		return
	var at: Vector3 = Fx.center(marks[index])
	var from: Vector3 = _rig().get_socket("palm_r").global_position
	if index > 0 and is_instance_valid(marks[index - 1]) and marks[index - 1] != marks[index]:
		from = Fx.center(marks[index - 1])
	_show("web", from, at, 3.0)
	_show("dome", at, Vector3.ZERO, 1.5)
	VfxManager.sound("harpoon_hit", at)
	PhysicsImpactBus.impact(marks[index], _hero.get_peer_id(), _num("blitz_damage", 130.0), "web_blitz", (at - from).normalized() * 22.0, at, Vector3.UP, false, true)


func _loom_flurry() -> void:
	_blitzing = false
	if not is_inside_tree():
		return
	_rig().flurry(0.8)
	_hero.broadcast_anim("loom_flurry", 0.8, false)
	for beat: int in 5:
		get_tree().create_timer(beat * 0.14).timeout.connect(func() -> void:
			if is_inside_tree():
				_show("ring", _hero.global_position + Vector3.UP, Vector3.ZERO, 7.0)
				Fx.blast(get_tree(), _foes(), _hero.global_position, 7.0, 60.0, 14.0, _hero.get_peer_id(), "loom_flurry"))

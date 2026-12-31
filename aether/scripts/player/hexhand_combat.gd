class_name HexhandCombat
extends HeroCombat

## Hexhand's card & staff kit (Pass 10):
## Slot 1: Charged Talisman Cards (LMB rapid homing-assisted cards / RMB 5-card fan)
## Slot 2: Explosive Staff Melee (LMB 3-hit combo + boss melee anchor lunge / RMB staff slam)
## Slot 3: Card Mines (reuses SkeinMine trap pattern, capped at 5)
## Q: Arcane Vault (acrobatic staff leap)  |  E: Scatter Burst  |  X: Wild-Card Storm

const STAFF_CLIPS: Array[String] = ["hex_staff_a", "hex_staff_b", "hex_staff_heavy"]
const CARD_CLIPS: Array[String] = ["card_flick_a", "card_flick_b", "jab", "cross"]
const MAX_CARD_MINES: int = 5

var _staff_beat: int = 0
var _staff_ms: int = -10000
var _card_idx: int = 0
var _mines: Array[SkeinMine] = []


func _exit_tree() -> void:
	for m: SkeinMine in _mines:
		if is_instance_valid(m):
			m.queue_free()
	_mines.clear()


func get_ultimate_name() -> String:
	return "WILD-CARD STORM"


func is_ultimate_ready() -> bool:
	if _ult_cd > 0.0:
		return false
	if _supercharged:
		return true
	return energy >= (45.0 if _hero.get_origin_tier() == GameTypes.OriginTier.OMEGA_SUIT else 90.0)


## Unified LMB / RMB / Q / E / X contract:
## LMB: Charged Talisman Cards (rapid homing-assisted throw; every 4th throw fires a 5-card fan).
## RMB: Explosive Staff Melee / Slam (close melee combo + boss anchor lunge; airborne or distant crowd -> Staff Slam / Card Mine).
## Q: Scatter Burst (signature radial card blast) | E: Arcane Vault (mobility staff leap) | X: Wild-Card Storm.
func _use_weapon(_delta: float) -> void:
	var primary: bool = _attack1_pressed() and _fire_cd <= 0.0
	var secondary_tap: bool = _attack2_just_pressed()
	var secondary_hold: bool = _attack2_pressed() and _fire_cd <= 0.0
	if primary:
		if _card_idx % 4 == 3 and float(cooldowns["alt"]) <= 0.0:
			throw_card_fan()
		else:
			throw_talisman_card()
	if secondary_tap or secondary_hold:
		var close_foe: Node3D = Fx.nearest(get_tree(), &"enemies", _hero.global_position, 6.0)
		var near_boss: Node3D = Fx.nearest(get_tree(), &"boss", _hero.global_position, 24.0)
		if close_foe != null or near_boss != null:
			if secondary_hold:
				staff_combo()
		elif secondary_tap:
			if not _hero.is_on_floor():
				start_slam()
			elif float(cooldowns["alt"]) <= 0.0:
				staff_slam()
			else:
				place_card_mine()


## Slot 1 LMB: rapid aim-assisted explosive talisman card.
func throw_talisman_card() -> void:
	if not _spend(4.0):
		return
	_fire_cd = 0.2
	_card_idx += 1
	_hero.face_aim(0.5)
	_hero.broadcast_anim(CARD_CLIPS[_card_idx % CARD_CLIPS.size()], 0.25, true)
	var hand: Vector3 = _hero.get_animator().get_socket("palm_r" if _card_idx % 2 == 0 else "palm_l").global_position
	VfxManager.sound("harpoon_fire", hand)
	var dir: Vector3 = assist_aim(hand, _hero.get_aim_direction(), 75.0)
	for aim: Vector3 in fan(hand, dir):
		var hit: Dictionary = _hero.aim_ray(75.0, aim)
		var end: Vector3 = hit.get("position", hand + aim * 75.0)
		_show("bolt", hand, end, 1.1)
		var target: Node = hit.get("collider") as Node
		if target != null and target.has_method("apply_damage"):
			PhysicsImpactBus.impact(target, _hero.get_peer_id(), 30.0 * _bonus("weapon_mult", 1.0), "hex_card", aim * 10.0, end)
			Fx.pulse(_hero.get_parent(), end, 1.6, _tint, 0.22, true)


## Slot 1 RMB: 5-card charged homing fan.
func throw_card_fan() -> void:
	if float(cooldowns["alt"]) > 0.0 or not _spend(18.0):
		return
	cooldowns["alt"] = 2.6
	_hero.face_aim(0.6)
	_hero.broadcast_anim("web_throw", 0.4, true)
	var from: Vector3 = _hero.get_animator().get_socket("palm_l").global_position
	var aim: Vector3 = _hero.get_aim_direction()
	var foe: Node3D = aimed_foe(75.0, 0.9)
	for i: int in 5:
		var ang: float = (float(i) - 2.0) * 0.14
		var missile: HeroMissile = HeroMissile.new()
		missile.setup(foe, aim.rotated(Vector3.UP, ang) * 48.0 + Vector3.UP * 5.0, 38.0 * _bonus("weapon_mult", 1.0), _hero.get_peer_id())
		_hero.get_parent().add_child(missile)
		missile.global_position = from
	VfxManager.sound("missile", from)


## Slot 2 LMB: 3-hit cycling explosive staff melee combo + boss melee anchor lunge!
func staff_combo() -> void:
	if not _spend(3.5):
		return
	var now: int = Time.get_ticks_msec()
	_staff_beat = (_staff_beat + 1) % 3 if now - _staff_ms < 1100 else 0
	_staff_ms = now
	_fire_cd = [0.32, 0.36, 0.56][_staff_beat]
	_hero.face_aim(0.55)
	_hero.broadcast_anim(STAFF_CLIPS[_staff_beat], _fire_cd, true)
	var base_dmg: float = [52.0, 62.0, 105.0][_staff_beat]
	if try_boss_melee_lunge(base_dmg, "hex_staff"):
		return
	var hits: int = punch_cone(4.5 if _staff_beat == 2 else 3.6, 0.25, base_dmg, 28.0 if _staff_beat == 2 else 14.0, "hex_staff")
	if _staff_beat == 2:
		var burst_at: Vector3 = _hero.global_position + _hero.get_aim_direction() * 3.0 + Vector3.UP
		_show("dome", burst_at, Vector3.ZERO, 4.0)
		Fx.blast(get_tree(), _foes(), burst_at, 4.5, 58.0 * _bonus("weapon_mult", 1.0), 22.0, _hero.get_peer_id(), "hex_staff_burst")
	if hits > 0 or _staff_beat == 2:
		VfxManager.sound("slam" if _staff_beat == 2 else "wall_splat", _hero.global_position)


func staff_slam() -> void:
	if float(cooldowns["alt"]) > 0.0 or not _spend(14.0):
		return
	cooldowns["alt"] = 2.4
	_hero.broadcast_anim("slam_impact_pose", 0.45, false)
	_shockwave(7.0, 82.0, 26.0)


## Slot 3: explosive talisman card mine (reuses SkeinMine).
func place_card_mine() -> void:
	if not _spend(10.0):
		return
	_fire_cd = 0.5
	_hero.broadcast_anim("web_throw", 0.3, true)
	_mines = _mines.filter(func(m: Variant) -> bool: return is_instance_valid(m))
	while _mines.size() >= MAX_CARD_MINES:
		var old: SkeinMine = _mines.pop_front() as SkeinMine
		if is_instance_valid(old):
			old.queue_free()
	var hit: Dictionary = _hero.aim_ray(30.0)
	_rpc_card_mine.rpc(hit.get("position", _hero.ground_point(_hero.get_aim_point(16.0))), hit.get("normal", Vector3.UP))


@rpc("any_peer", "call_local", "reliable")
func _rpc_card_mine(at: Vector3, normal: Vector3) -> void:
	var mine: SkeinMine = SkeinMine.new()
	mine.setup(_hero)
	_hero.get_parent().add_child(mine)
	var side: Vector3 = normal.cross(Vector3.RIGHT if absf(normal.x) < 0.8 else Vector3.FORWARD).normalized()
	mine.global_transform = Transform3D(Basis(side, normal, side.cross(normal)), at)
	_mines.append(mine)
	VfxManager.sound("build_snap", at)


func spring_mine(mine: SkeinMine) -> void:
	var at: Vector3 = mine.global_position
	mine.queue_free()
	_show("dome", at + Vector3.UP * 0.4, Vector3.ZERO, 5.5)
	VfxManager.explosion(at, 4.5)
	Fx.blast(get_tree(), _foes(), at, 6.0, 115.0 * _bonus("weapon_mult", 1.0), 26.0, _hero.get_peer_id(), "card_mine")


## Q: Scatter Burst — radial kinetic card explosion pushing foes away.
func ability_q() -> void:
	if float(cooldowns["q"]) > 0.0 or not _spend(18.0):
		return
	cooldowns["q"] = 4.5
	_hero.broadcast_anim("two_palm_blast", 0.45, true)
	var at: Vector3 = _hero.global_position + Vector3.UP
	_show("dome", at, Vector3.ZERO, 8.0)
	_show("ring", at, Vector3.ZERO, 9.5)
	Fx.blast(get_tree(), _foes(), at, 9.5, 86.0 * _bonus("weapon_mult", 1.0), 34.0, _hero.get_peer_id(), "hex_scatter")
	VfxManager.sound("slam", at)


## E: Arcane Vault — acrobatic upward/forward vault off the staff.
func ability_e() -> void:
	if float(cooldowns["e"]) > 0.0 or not _spend(12.0):
		return
	cooldowns["e"] = 3.2
	var aim: Vector3 = (_hero.get_aim_direction() * Vector3(1, 0, 1)).normalized()
	_hero.velocity = aim * 20.0 + Vector3.UP * 18.0
	_hero.broadcast_anim("staff_vault", 0.52, false)
	_show("ring", _hero.global_position + Vector3.UP * 0.3, Vector3.ZERO, 3.6)
	VfxManager.sound("sonic_boom", _hero.global_position)


## X: Wild-Card Storm — 12 homing explosive cards.
func start_beam() -> void:
	if _ult_cd > 0.0:
		return
	var unlocked: bool = _hero.get_origin_tier() == GameTypes.OriginTier.OMEGA_SUIT or _supercharged or energy >= 90.0
	if not unlocked:
		return
	var cost: float = 45.0 if (_hero.get_origin_tier() == GameTypes.OriginTier.OMEGA_SUIT or _supercharged) else 70.0
	if not _supercharged and not _spend(cost):
		return
	_supercharged = false
	_ult_cd = 10.0
	_hero.broadcast_anim("call_storm", 0.8, true)
	var targets: Array[Node3D] = Fx.near(get_tree(), &"enemies", _hero.global_position, 85.0)
	var boss: Node3D = Fx.nearest(get_tree(), &"boss", _hero.global_position, 95.0)
	if boss != null:
		targets.push_front(boss)
	for i: int in 12:
		var target: Node3D = targets[i % targets.size()] if not targets.is_empty() else null
		var missile: HeroMissile = HeroMissile.new()
		var ang: float = float(i) * TAU / 12.0
		missile.setup(target, Vector3(cos(ang) * 20.0, 14.0, sin(ang) * 20.0) + _hero.get_aim_direction() * 18.0, 58.0 * _bonus("weapon_mult", 1.0), _hero.get_peer_id())
		_hero.get_parent().add_child(missile)
		missile.global_position = _chest()
	VfxManager.sound("missile", _hero.global_position)

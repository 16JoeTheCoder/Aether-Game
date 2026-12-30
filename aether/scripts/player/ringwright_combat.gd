class_name RingwrightCombat
extends HeroCombat

## Ringwright's chakram arsenal (Pass 10):
## Slot 1: Ring Volley (LMB rapid volley / RMB heavy twin rings)
## Slot 2: Returning Ring Saw (curves toward foes and returns — reuses StormHammer return pattern)
## Slot 3: Ring Cage (expanding snare dome)
## Q: Ring Guard (parry + shield)  |  E: Ring Step (blink dash)  |  X: Grand Ring Barrage

const VOLLEY_CLIPS: Array[String] = ["ring_slash_c", "ring_slash_a", "ring_slash_b"]

var _volley_idx: int = 0
var _ring_saw: Node3D
var _saw_returning: bool = false
var _saw_dir: Vector3 = Vector3.FORWARD
var _saw_left: float = 0.0
var _saw_struck: Array[Node3D] = []


func get_ultimate_name() -> String:
	return "GRAND RING BARRAGE"


func is_ultimate_ready() -> bool:
	if _ult_cd > 0.0:
		return false
	if _supercharged:
		return true
	return energy >= (45.0 if _hero.get_origin_tier() == GameTypes.OriginTier.OMEGA_SUIT else 90.0)


## Unified 1 / 2 + X contract (Addendum 1B):
## Attack 1 (LMB / 1): Ring Volley precision ranged fire (every 4th shot sends heavy twin rings).
## Attack 2 (RMB / 2): Returning Ring Saw (recall if out; throw curving saw at open foes; Ring Cage snare/parry vs close crowd).
## X: Grand Ring Barrage.
func _use_weapon(_delta: float) -> void:
	var primary: bool = _attack1_pressed() and _fire_cd <= 0.0
	var secondary: bool = _attack2_just_pressed()
	if primary:
		if _volley_idx % 4 == 3 and float(cooldowns["alt"]) <= 0.0:
			fire_twin_rings()
		else:
			fire_ring_volley()
	if secondary:
		if is_instance_valid(_ring_saw):
			recall_ring_saw()
			_fire_cd = 0.25
		elif Fx.near(get_tree(), &"enemies", _hero.global_position, 12.0).size() >= 2 and float(cooldowns["alt"]) <= 0.0:
			cast_ring_cage()
			parry()
		else:
			throw_ring_saw()


func tick(delta: float, can_act: bool) -> void:
	super(delta, can_act)
	_tick_ring_saw(delta)


func fire_ring_volley() -> void:
	if not _spend(4.5):
		return
	_fire_cd = 0.22
	add_heat(1.4)
	_volley_idx += 1
	var clip: String = VOLLEY_CLIPS[_volley_idx % VOLLEY_CLIPS.size()]
	_hero.face_aim(0.5)
	_hero.get_animator().set_aim_target(_hero.get_aim_direction(), 0.3, 1 if _volley_idx % 2 == 0 else -1)
	_hero.broadcast_anim(clip, 0.28, true)
	var hand: Vector3 = _hero.get_animator().get_socket("palm_r" if _volley_idx % 2 == 0 else "palm_l").global_position
	VfxManager.sound("repulsor", hand)
	var base_aim: Vector3 = assist_aim(hand, _hero.get_aim_direction(), 85.0)
	for aim: Vector3 in fan(hand, base_aim):
		var hit: Dictionary = _hero.aim_ray(85.0, aim)
		var end: Vector3 = hit.get("position", hand + aim * 85.0)
		_show("bolt", hand, end, 1.35)
		var target: Node = hit.get("collider") as Node
		if target != null and target.has_method("apply_damage"):
			PhysicsImpactBus.impact(target, _hero.get_peer_id(), 32.0 * _bonus("weapon_mult", 1.0), "ring_volley", aim * 12.0, end)


func fire_twin_rings() -> void:
	if float(cooldowns["alt"]) > 0.0 or not _spend(14.0):
		return
	cooldowns["alt"] = 2.0
	_hero.face_aim(0.6)
	_hero.broadcast_anim("repulsor_dual_fire", 0.35, true)
	var hand: Vector3 = _hero.get_animator().get_socket("palm_r").global_position
	var aim: Vector3 = assist_aim(hand, _hero.get_aim_direction(), 85.0)
	for off: float in [-0.05, 0.05]:
		var dir: Vector3 = aim.rotated(Vector3.UP, off)
		var hit: Dictionary = _hero.aim_ray(85.0, dir)
		var end: Vector3 = hit.get("position", hand + dir * 85.0)
		_show("bolt", hand, end, 2.2)
		var target: Node = hit.get("collider") as Node
		if target != null and target.has_method("apply_damage"):
			PhysicsImpactBus.impact(target, _hero.get_peer_id(), 54.0 * _bonus("weapon_mult", 1.0), "ring_twin", dir * 20.0, end)


func throw_ring_saw() -> void:
	if is_instance_valid(_ring_saw) or not _spend(10.0):
		return
	_fire_cd = 0.4
	_hero.face_aim(0.6)
	_hero.broadcast_anim("hammer_throw", 0.4, true)
	var from: Vector3 = _hero.global_position + Vector3.UP * 1.4
	_saw_dir = assist_aim(from, _hero.get_aim_direction(), 65.0)
	_saw_returning = false
	_saw_left = 36.0
	_saw_struck.clear()
	_ring_saw = Node3D.new()
	_ring_saw.name = "RingSaw_%d" % _hero.get_peer_id()
	var disc: MeshInstance3D = Fx.mesh(Fx.ring(0.55, 0.09), Fx.glow(Color(0.96, 0.8, 0.28), 5.0))
	_ring_saw.add_child(disc)
	_ring_saw.add_child(Fx.trail(Color(0.28, 0.92, 0.85, 0.8), 0.3, 0.35))
	_hero.get_parent().add_child(_ring_saw)
	_ring_saw.global_position = from + _saw_dir * 1.2
	_ring_saw.reset_physics_interpolation()
	if _hero.get_animator().has_method("set_ring_held"):
		_hero.get_animator().call("set_ring_held", false)
	VfxManager.sound("missile", from)


func recall_ring_saw() -> void:
	if is_instance_valid(_ring_saw):
		_saw_returning = true
		_saw_struck.clear()


func _tick_ring_saw(delta: float) -> void:
	if not is_instance_valid(_ring_saw):
		return
	_ring_saw.rotate_y(delta * 26.0)
	var hand: Vector3 = _hero.global_position + Vector3.UP * 1.3
	if _saw_returning:
		var to_hand: Vector3 = hand - _ring_saw.global_position
		if to_hand.length() < 62.0 * delta + 1.2:
			_catch_ring_saw()
			return
		var prev: Vector3 = _ring_saw.global_position
		_ring_saw.global_position += to_hand.normalized() * 62.0 * delta
		_saw_hit_sweep(prev, _ring_saw.global_position)
		return
	# Gentle aim-assist curve toward ahead enemy/boss (limited turn rate).
	var turn: float = GameConfig.num("combat_pass9.hammer_curve_turn_rad_s", 2.6)
	var curve_target: Node3D = null
	var best_d: float = 0.86
	for grp: StringName in [&"enemies", &"boss"]:
		for cand: Node3D in Fx.near(get_tree(), grp, _ring_saw.global_position, 26.0):
			if _saw_struck.has(cand):
				continue
			var to_c: Vector3 = Fx.center(cand) - _ring_saw.global_position
			if to_c.length_squared() > 1.0:
				var dt: float = _saw_dir.dot(to_c.normalized())
				if dt > best_d:
					best_d = dt
					curve_target = cand
	if curve_target != null:
		var des: Vector3 = (Fx.center(curve_target) - _ring_saw.global_position).normalized()
		var ang: float = _saw_dir.angle_to(des)
		if ang > 0.001:
			_saw_dir = _saw_dir.slerp(des, minf(1.0, (turn * delta) / ang)).normalized()
	var step: float = 52.0 * delta
	var before: Vector3 = _ring_saw.global_position
	_ring_saw.global_position += _saw_dir * step
	_saw_left -= step
	_saw_hit_sweep(before, _ring_saw.global_position)
	if _saw_left <= 0.0:
		recall_ring_saw()


func _saw_hit_sweep(from: Vector3, to: Vector3) -> void:
	if not _hero.is_local():
		return
	for grp: StringName in [&"enemies", &"boss", &"mirror_prisms"]:
		for victim: Node3D in Fx.near(get_tree(), grp, to, 5.5):
			if _saw_struck.has(victim):
				continue
			var at: Vector3 = Fx.center(victim)
			if Geometry3D.get_closest_point_to_segment(at, from, to).distance_to(at) < 1.9 + float(victim.get_meta("reach", 0.0)):
				_saw_struck.append(victim)
				PhysicsImpactBus.impact(victim, _hero.get_peer_id(), 78.0 * _bonus("weapon_mult", 1.0), "ring_saw", (to - from).normalized() * 18.0, at)
				VfxManager.spark(at, Vector3.UP, Color(0.96, 0.8, 0.28), 14)


func _catch_ring_saw() -> void:
	if is_instance_valid(_ring_saw):
		_ring_saw.queue_free()
	_ring_saw = null
	if _hero.get_animator().has_method("set_ring_held"):
		_hero.get_animator().call("set_ring_held", true)
	if _hero.get_animator().get_hit_phase() == GameTypes.HitPhase.NONE:
		_hero.broadcast_anim("ring_catch", 0.3, true)
	VfxManager.sound("build_snap", _hero.global_position)


func cast_ring_cage() -> void:
	if float(cooldowns["alt"]) > 0.0 or not _spend(18.0):
		return
	cooldowns["alt"] = 4.5
	_fire_cd = 0.45
	_hero.face_aim(0.5)
	_hero.broadcast_anim("ring_cage", 0.4, true)
	var at: Vector3 = _hero.get_aim_point(50.0)
	_show("ring", at + Vector3.UP * 0.5, Vector3.ZERO, 8.5)
	_show("dome", at + Vector3.UP * 0.8, Vector3.ZERO, 8.0)
	for foe: Node3D in Fx.near(get_tree(), &"enemies", at, 8.5):
		afflict(foe, "snare", 5.0)
		afflict(foe, "stun", 1.2)
		PhysicsImpactBus.impact(foe, _hero.get_peer_id(), 36.0 * _bonus("weapon_mult", 1.0), "ring_cage", Vector3.ZERO, Fx.center(foe))


## Q: Ring Guard — parry dome + instant shield surge + reflects projectiles.
func ability_q() -> void:
	if float(cooldowns["q"]) > 0.0 or not _spend(16.0):
		return
	cooldowns["q"] = 5.5
	parry()
	shield = minf(SHIELD_MAX, shield + 45.0)
	_show("dome", _hero.global_position + Vector3.UP, Vector3.ZERO, 4.5)
	_hero.broadcast_anim("block", 0.5, true)


## E: Ring Step — instant portal blink forward through a golden ring.
func ability_e() -> void:
	if float(cooldowns["e"]) > 0.0 or not _spend(14.0):
		return
	cooldowns["e"] = 3.5
	var start: Vector3 = _hero.global_position
	var aim: Vector3 = _hero.get_aim_direction()
	var hit: Dictionary = _ray(start + Vector3.UP, aim, 18.0)
	var dest: Vector3 = (hit["position"] as Vector3) - aim * 1.2 if not hit.is_empty() else start + aim * 18.0
	_show("ring", start + Vector3.UP, Vector3.ZERO, 2.2)
	_hero.global_position = dest
	_hero.reset_physics_interpolation()
	_hero.velocity = aim * 18.0 + Vector3.UP * 4.0
	_show("ring", dest + Vector3.UP, Vector3.ZERO, 2.8)
	_hero.broadcast_anim("air_brake_flip", 0.35, false)
	VfxManager.sound("sonic_boom", dest)


func refresh() -> void:
	if is_instance_valid(_ring_saw):
		recall_ring_saw()
	super()


## X: Grand Ring Barrage — launches 10 homing rings at nearby foes & bosses.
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
	_hero.broadcast_anim("call_storm", 0.7, true)
	var targets: Array[Node3D] = Fx.near(get_tree(), &"enemies", _hero.global_position, 85.0)
	var boss: Node3D = Fx.nearest(get_tree(), &"boss", _hero.global_position, 95.0)
	if boss != null:
		targets.push_front(boss)
	for i: int in 10:
		var target: Node3D = targets[i % targets.size()] if not targets.is_empty() else null
		var missile: HeroMissile = HeroMissile.new()
		var ang: float = float(i) * TAU / 10.0
		var launch: Vector3 = (Vector3(cos(ang), 0.7, sin(ang)) * 18.0) + _hero.get_aim_direction() * 22.0
		missile.setup(target, launch, 62.0 * _bonus("weapon_mult", 1.0), _hero.get_peer_id())
		_hero.get_parent().add_child(missile)
		missile.global_position = _chest() + Vector3(cos(ang), 0.4, sin(ang)) * 1.4
	VfxManager.sound("missile", _hero.global_position)

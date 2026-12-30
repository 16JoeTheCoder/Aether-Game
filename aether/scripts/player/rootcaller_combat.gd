class_name RootcallerCombat
extends HeroCombat

## Rootcaller's earth & nature kit (Pass 10):
## Slot 1: Lift & Throw (raises a boulder straight from bare ground so NEVER out of ammo; host-synced & capped!)
## Slot 2: Root Snare (entangling root zone)
## Slot 3: Thorn Burst (piercing fan)
## Q: Rock Wall (temporary cover wall, capped at 3)  |  E: Earth Launch (launches foes up)  |  X: Titan Rootquake

const MAX_FLYING_ROCKS: int = 6
const MAX_ROCK_WALLS: int = 3
const ROCK_CLIPS: Array[String] = ["rock_hurl_a", "rock_hurl_b"]
const THORN_CLIPS: Array[String] = ["thorn_fling_a", "thorn_fling_b"]

var _cast_idx: int = 0
var _live_rocks: Array[Node3D] = []
var _live_walls: Array[Node3D] = []


func _exit_tree() -> void:
	for r: Node3D in _live_rocks:
		if is_instance_valid(r):
			r.queue_free()
	for w: Node3D in _live_walls:
		if is_instance_valid(w):
			w.queue_free()
	_live_rocks.clear()
	_live_walls.clear()


func get_ultimate_name() -> String:
	return "TITAN ROOTQUAKE"


func is_ultimate_ready() -> bool:
	if _ult_cd > 0.0:
		return false
	if _supercharged:
		return true
	return energy >= (45.0 if _hero.get_origin_tier() == GameTypes.OriginTier.OMEGA_SUIT else 90.0)


## Unified 1 / 2 + X contract (Addendum 1B):
## Attack 1 (LMB / 1): Rock Lift & Hurl (raises rock straight from ground; close crowd triggers Stone Sweep scatter).
## Attack 2 (RMB / 2): Root Snare AOE ring + Thorn Burst piercing fan (auto-adapts on cooldown).
## X: Titan Rootquake.
func _use_weapon(_delta: float) -> void:
	var primary: bool = _attack1_pressed() and _fire_cd <= 0.0
	var secondary: bool = _attack2_just_pressed()
	if primary:
		if Fx.near(get_tree(), &"enemies", _hero.global_position, 9.0).size() >= 2 and float(cooldowns["alt"]) <= 0.0:
			scatter_stones()
		else:
			lift_and_throw_rock()
	if secondary:
		if float(cooldowns["alt"]) <= 0.0:
			cast_root_snare()
		else:
			fire_thorn_burst()


## Slot 1 LMB: raises a boulder directly from bare ground and hurls it (capped & host-synced).
func lift_and_throw_rock() -> void:
	if not _spend(11.0):
		return
	_fire_cd = 0.62
	_cast_idx += 1
	_hero.face_aim(0.7)
	_hero.broadcast_anim(ROCK_CLIPS[_cast_idx % ROCK_CLIPS.size()], 0.45, true)
	var from: Vector3 = _hero.global_position + Vector3.UP * 2.4
	var aim: Vector3 = assist_aim(from, (_hero.get_aim_point(85.0) - from).normalized(), 85.0)
	_show("steam", _hero.global_position, Vector3.ZERO, 2.6)
	_rpc_hurl_rock.rpc(from, aim, 125.0 * _bonus("weapon_mult", 1.0))


@rpc("any_peer", "call_local", "reliable")
func _rpc_hurl_rock(from: Vector3, aim: Vector3, damage: float) -> void:
	_live_rocks = _live_rocks.filter(func(n: Variant) -> bool: return is_instance_valid(n))
	while _live_rocks.size() >= MAX_FLYING_ROCKS:
		var oldest: Node3D = _live_rocks.pop_front() as Node3D
		if is_instance_valid(oldest):
			oldest.queue_free()
	var rock: StormBoulder = StormBoulder.new()
	rock.setup(_hero, damage)
	_hero.get_parent().add_child(rock)
	rock.global_position = from
	rock.linear_velocity = aim * 44.0 + Vector3.UP * 4.5
	rock.reset_physics_interpolation()
	_live_rocks.append(rock)
	VfxManager.sound("slam", from)


func get_live_rock_count() -> int:
	_live_rocks = _live_rocks.filter(func(n: Variant) -> bool: return is_instance_valid(n))
	return _live_rocks.size()


func scatter_stones() -> void:
	if float(cooldowns["alt"]) > 0.0 or not _spend(16.0):
		return
	cooldowns["alt"] = 2.6
	_hero.face_aim(0.6)
	_hero.broadcast_anim("stone_sweep", 0.45, true)
	var from: Vector3 = _hero.global_position + Vector3.UP * 2.0
	var aim: Vector3 = _hero.get_aim_direction()
	for ang: float in [-0.16, 0.0, 0.16]:
		_rpc_hurl_rock.rpc(from, aim.rotated(Vector3.UP, ang), 70.0 * _bonus("weapon_mult", 1.0))


## Slot 2: Root Snare — snares and damages enemies in an entangling ring.
func cast_root_snare() -> void:
	if float(cooldowns["alt"]) > 0.0 or not _spend(14.0):
		return
	cooldowns["alt"] = 2.8
	_fire_cd = 0.45
	_hero.face_aim(0.5)
	_hero.broadcast_anim("root_snare", 0.45, true)
	var at: Vector3 = _hero.ground_point(_hero.get_aim_point(55.0))
	_show("ring", at + Vector3.UP * 0.4, Vector3.ZERO, 9.0)
	VfxManager.dust(at, 4.5)
	for foe: Node3D in Fx.near(get_tree(), &"enemies", at, 9.0):
		afflict(foe, "snare", 5.5)
		PhysicsImpactBus.impact(foe, _hero.get_peer_id(), 48.0 * _bonus("weapon_mult", 1.0), "root_snare", Vector3.DOWN * 6.0, Fx.center(foe))


## Slot 3: Thorn Burst — rapid 5-thorn piercing spread with aim assist.
func fire_thorn_burst() -> void:
	if not _spend(7.5):
		return
	_fire_cd = 0.34
	_cast_idx += 1
	_hero.face_aim(0.5)
	_hero.broadcast_anim(THORN_CLIPS[_cast_idx % THORN_CLIPS.size()], 0.3, true)
	var hand: Vector3 = _hero.get_animator().get_socket("palm_r").global_position
	var base: Vector3 = assist_aim(hand, _hero.get_aim_direction(), 58.0)
	VfxManager.sound("harpoon_fire", hand)
	for i: int in 5:
		var ang: float = (float(i) - 2.0) * 0.075
		var dir: Vector3 = base.rotated(Vector3.UP, ang)
		var hit: Dictionary = _hero.aim_ray(58.0, dir)
		var end: Vector3 = hit.get("position", hand + dir * 58.0)
		_show("bolt", hand, end, 0.9)
		var target: Node = hit.get("collider") as Node
		if target != null and target.has_method("apply_damage"):
			PhysicsImpactBus.impact(target, _hero.get_peer_id(), 24.0 * _bonus("weapon_mult", 1.0), "thorn_burst", dir * 8.0, end)


## Q: Rock Wall — raises temporary blocking stone cover at aim point (auto-expires after 12 s).
func ability_q() -> void:
	if float(cooldowns["q"]) > 0.0 or not _spend(18.0):
		return
	cooldowns["q"] = 6.0
	_hero.face_aim(0.5)
	_hero.broadcast_anim("wall_raise", 0.5, true)
	var at: Vector3 = _hero.ground_point(_hero.get_aim_point(24.0))
	var yaw: float = atan2(_hero.get_aim_direction().x, _hero.get_aim_direction().z)
	_rpc_rock_wall.rpc(at, yaw)


@rpc("any_peer", "call_local", "reliable")
func _rpc_rock_wall(at: Vector3, yaw: float) -> void:
	_live_walls = _live_walls.filter(func(n: Variant) -> bool: return is_instance_valid(n))
	while _live_walls.size() >= MAX_ROCK_WALLS:
		var old: Node3D = _live_walls.pop_front() as Node3D
		if is_instance_valid(old):
			old.queue_free()
	var wall: StaticBody3D = StaticBody3D.new()
	wall.name = "RootRockWall"
	wall.collision_layer = 2
	wall.collision_mask = 0
	var size: Vector3 = Vector3(6.0, 3.6, 1.3)
	wall.add_child(Fx.mesh(Fx.box(size), Fx.matte(Color(0.32, 0.36, 0.28), 0.85)))
	wall.add_child(Fx.box_collider(size))
	_hero.get_parent().add_child(wall)
	wall.global_position = at + Vector3.UP * (size.y * 0.5)
	wall.rotation.y = yaw
	_live_walls.append(wall)
	VfxManager.dust(at, 4.0)
	VfxManager.sound("slam", at)
	var wall_id: int = wall.get_instance_id()
	get_tree().create_timer(12.0).timeout.connect(func() -> void:
		var obj: Object = instance_from_id(wall_id)
		if obj != null and is_instance_valid(obj):
			(obj as Node).queue_free())


func get_live_wall_count() -> int:
	_live_walls = _live_walls.filter(func(n: Variant) -> bool: return is_instance_valid(n))
	return _live_walls.size()


## E: Earth Launch — erupts stone spikes beneath foes in front, launching them high into the air.
func ability_e() -> void:
	if float(cooldowns["e"]) > 0.0 or not _spend(18.0):
		return
	cooldowns["e"] = 4.5
	_hero.face_aim(0.6)
	_hero.broadcast_anim("earth_launch", 0.5, true)
	var at: Vector3 = _hero.ground_point(_hero.global_position + (_hero.get_aim_direction() * Vector3(1, 0, 1)).normalized() * 8.0)
	_show("steam", at, Vector3.ZERO, 6.5)
	_show("ring", at + Vector3.UP * 0.4, Vector3.ZERO, 7.5)
	VfxManager.shake_at(at, 0.45, 45.0)
	for grp: StringName in _foes():
		for foe: Node3D in Fx.near(get_tree(), grp, at, 8.0):
			PhysicsImpactBus.impact(foe, _hero.get_peer_id(), 72.0 * _bonus("weapon_mult", 1.0), "earth_launch", Vector3.UP * 28.0, Fx.center(foe))


## X: Titan Rootquake — seismic eruption pulsing 4 times around aim point.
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
	_hero.broadcast_anim("rootquake", 0.9, true)
	var center: Vector3 = _hero.ground_point(_hero.get_aim_point(60.0))
	for beat: int in 4:
		get_tree().create_timer(0.2 + beat * 0.45).timeout.connect(func() -> void:
			if not is_inside_tree():
				return
			var rad: float = 10.0 + beat * 3.5
			_show("ring", center + Vector3.UP * 0.4, Vector3.ZERO, rad)
			VfxManager.dust(center, rad * 0.6)
			VfxManager.shake_at(center, 0.7, 90.0)
			Fx.blast(get_tree(), _foes(), center, rad, 115.0 * _bonus("weapon_mult", 1.0), 22.0, _hero.get_peer_id(), "rootquake")
			for foe: Node3D in Fx.near(get_tree(), &"enemies", center, rad):
				afflict(foe, "snare", 4.0))

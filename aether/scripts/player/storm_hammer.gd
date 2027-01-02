class_name StormHammer
extends RigidBody3D

## The thrown Stormbreaker axe. Leaves the hand at launch speed (+ inherited hero velocity), accelerates after a
## short follow-through ramp up to a max-speed hammer, spins end-over-end cutting-edge-first along its flight line,
## pierces light foes with diminishing falloff, and embeds indefinitely in bosses (tracking the struck bone), walls,
## floors and structures with a jam depth driven by impact speed x surface hardness. Recall wrenches it free with
## visible shudder, sparks, tension lightning and rip-out burst before accelerating home from a dead stop.
## Every peer flies its own copy; only the thrower's copy deals damage and sends authoritative embed/catch RPCs.

enum Leg { OUT, EMBEDDED, WRENCHING, BACK }

const BREADTH_M: float = 1.65

var _thrower: PetrelHero
var _hops: int = 0
var _leg: int = Leg.OUT
var _course: Vector3 = Vector3.FORWARD
var _speed: float = 24.0
var _flight_t: float = 0.0
var _spin_angle: float = 0.0
var _pace: float = 6.0
var _age: float = 0.0
var _struck: Array[Node3D] = []
var _pierce_count: int = 0
var _model: Node3D
var _scale_mult: float = 1.12
var _spawn_pos: Vector3 = Vector3.ZERO
var _has_spawn_pos: bool = false
var _wake: Trail3D
var _crackle: Node3D
var _hauled: bool = false
var _holding_recall: bool = false
var _bloodied: bool = false

# Embed & wrench state
var _jam: float = 0.0
var _embed_hit_pos: Vector3 = Vector3.ZERO
var _embed_pos: Vector3 = Vector3.ZERO
var _embed_normal: Vector3 = Vector3.UP
var _embed_basis: Basis = Basis.IDENTITY
var _embed_boss: Node3D
var _embed_skeleton: Skeleton3D
var _embed_bone_idx: int = -1
var _embed_local_xf: Transform3D = Transform3D.IDENTITY
var _wrench_total: float = 0.2
var _wrench_left: float = 0.0
var _tug_fx_cd: float = 0.0
var _embed_spark_cd: float = 0.0


func setup(thrower: PetrelHero, course: Vector3, inherit_velocity: Vector3 = Vector3.ZERO, hops: int = 0, spawn_pos: Vector3 = Vector3.INF) -> void:
	_thrower = thrower
	_course = course.normalized()
	_hops = hops
	if spawn_pos.is_finite():
		_spawn_pos = spawn_pos
		_has_spawn_pos = true
	var launch: float = _grit("throw_launch_speed_mps", _grit("throw_speed_mps", 24.0))
	var inherit_mult: float = _grit("throw_inherit_velocity", 1.0)
	var inherited: float = maxf(0.0, inherit_velocity.dot(_course)) * inherit_mult
	_speed = minf(_grit("throw_max_speed_mps", 72.0), launch + inherited)
	_flight_t = 0.0


static func _grit(key: String, fallback: float) -> float:
	return GritConfig.tempest_num("tempest_" + key, fallback)


## A charged wake that scales in width and brilliance as the axe accelerates.
static func wake() -> Trail3D:
	var ribbon: Trail3D = Fx.trail(Color(0.62, 0.80, 1.0, 0.55), 0.16, 0.22)
	var taper: Curve = Curve.new()
	taper.add_point(Vector2(0.0, 1.0))
	taper.add_point(Vector2(1.0, 0.0))
	ribbon.width_curve = taper
	var fade: Gradient = Gradient.new()
	fade.set_color(0, Color(0.84, 0.94, 1.0, 0.65))
	fade.set_color(1, Color(0.32, 0.52, 1.0, 0.0))
	ribbon.color_gradient = fade
	return ribbon


func _ready() -> void:
	add_to_group("hero_projectiles")
	collision_layer = 16
	collision_mask = 0
	gravity_scale = 0.0
	freeze_mode = RigidBody3D.FREEZE_MODE_KINEMATIC
	freeze = true
	if _has_spawn_pos:
		global_position = _spawn_pos
	elif is_instance_valid(_thrower):
		var anim_init: TempestAnimator = _thrower.get_animator() as TempestAnimator
		global_position = anim_init.get_socket("hand_r").global_position if anim_init != null else (_thrower.global_position + Vector3.UP * 1.4)
	add_child(Fx.sphere_collider(0.4))
	Fx.smooth(self)
	var anim: TempestAnimator = _thrower.get_animator() as TempestAnimator
	_model = Identity.model(anim.weapon_path(), Vector3(0.6, 0.4, 0.4), Color(0.3, 0.34, 0.4))
	var tier: int = _thrower.get_origin_tier()
	_scale_mult = 0.92 if tier == GameTypes.OriginTier.MK1_SCRAP else (1.12 if tier == GameTypes.OriginTier.OMEGA_SUIT else 1.0)
	add_child(_model)
	_set_model_spin(0.0)
	anim.dress_weapon(_model)
	_wake = wake()
	add_child(_wake)
	_crackle = StormFx.crackle(self, 0.6, _grit("throw_failsafe_s", 20.0), 0.65)
	_align_to(_course)
	reset_physics_interpolation()


## Orients _model so Stormbreaker's cutting edge (+X) faces forward along -Z (_course) and spins end-over-end.
func _set_model_spin(angle: float) -> void:
	if _model == null:
		return
	var b: Basis = Basis(Vector3.RIGHT, -angle) * Basis(Vector3.UP, PI * 0.5)
	_model.transform = Transform3D(b.scaled(Vector3.ONE * _scale_mult), Vector3.ZERO)


func _set_model_identity() -> void:
	if _model == null:
		return
	_model.transform = Transform3D(Basis.IDENTITY.scaled(Vector3.ONE * _scale_mult), Vector3.ZERO)


func get_leg() -> int:
	return _leg


func is_embedded() -> bool:
	return _leg == Leg.EMBEDDED or _leg == Leg.WRENCHING


func is_wrenching() -> bool:
	return _leg == Leg.WRENCHING


func is_hauled() -> bool:
	return _hauled


func get_speed() -> float:
	return _speed if _leg == Leg.OUT else (_pace if _leg == Leg.BACK else 0.0)


func get_jam() -> float:
	return _jam


func has_drawn_blood() -> bool:
	return _bloodied


func get_embed_sync() -> Dictionary:
	return {
		"pos": _embed_hit_pos,
		"dir": _course,
		"normal": _embed_normal,
		"jam": _jam,
		"boss": _embed_boss.get_path() if is_instance_valid(_embed_boss) else NodePath(),
		"bone": _embed_bone_idx,
	}


func set_holding_recall(holding: bool) -> void:
	_holding_recall = holding
	if holding and (_leg == Leg.WRENCHING or _leg == Leg.BACK):
		_hauled = true


## Called locally or via RPC to pull the axe home. Embedded axes enter WRENCHING first; free-flying axes turn back.
func call_back(hauled: bool = false) -> void:
	_hauled = _hauled or hauled
	if hauled:
		_holding_recall = true
	if _leg == Leg.BACK:
		return
	if _leg == Leg.WRENCHING:
		return
	if _leg == Leg.EMBEDDED:
		_begin_wrench()
		return
	_begin_return(_speed * 0.25)


func _begin_wrench() -> void:
	_leg = Leg.WRENCHING
	var odin: bool = (_thrower.get_combat() as TempestCombat).is_odinforce()
	var base_t: float = _grit("embed_tug_base_s", 0.18) + _jam * _grit("embed_tug_max_s", 1.35)
	if odin:
		base_t *= _grit("embed_odinforce_tug_mult", 0.25)
	_wrench_total = maxf(0.05, base_t)
	_wrench_left = _wrench_total
	_tug_fx_cd = 0.0
	if _thrower.is_local():
		_thrower.broadcast_anim("tempest_recall_tug", _wrench_total + 0.2, false)
	StormAudio.creak(global_position, 0.0)


func _begin_return(start_speed: float) -> void:
	_leg = Leg.BACK
	_embed_boss = null
	_embed_skeleton = null
	_embed_bone_idx = -1
	_pace = maxf(_grit("return_start_speed_mps", 6.0), start_speed)
	_struck.clear()
	if _wake != null:
		_wake.emitting = true
	if is_instance_valid(_thrower) and _thrower.is_local():
		_thrower.broadcast_anim("tempest_recall_wait", 1.8, false)


## Applies authoritative embed state received from the thrower (co-op sync + late join).
func apply_remote_embed(pos: Vector3, dir: Vector3, normal: Vector3, jam: float, boss: Node3D, bone_idx: int) -> void:
	_course = dir.normalized() if dir.length_squared() > 0.001 else Vector3.FORWARD
	_embed_normal = normal.normalized() if normal.length_squared() > 0.001 else Vector3.UP
	_jam = clampf(jam, 0.0, 1.0)
	_embed_hit_pos = pos
	_leg = Leg.EMBEDDED
	var embed_xf: Transform3D = _compute_embed_xf(pos, _embed_normal, _jam)
	_set_model_identity()
	_embed_basis = embed_xf.basis
	if boss != null and is_instance_valid(boss):
		_attach_to_boss(boss, embed_xf, bone_idx)
	else:
		global_transform = embed_xf
		_embed_pos = embed_xf.origin
		reset_physics_interpolation()
	if _wake != null:
		_wake.emitting = false


func _physics_process(delta: float) -> void:
	_age += delta
	if not is_instance_valid(_thrower) or not _thrower.is_inside_tree():
		queue_free()
		return
	var failsafe_s: float = _grit("throw_failsafe_s", 20.0)
	var failsafe_m: float = _grit("throw_failsafe_m", 80.0)
	if _leg != Leg.BACK and (_age > failsafe_s or global_position.distance_to(_thrower.global_position) > failsafe_m):
		_begin_return(_grit("return_start_speed_mps", 6.0))
	match _leg:
		Leg.OUT:
			_tick_out(delta)
		Leg.EMBEDDED:
			_tick_embedded(delta)
		Leg.WRENCHING:
			_tick_wrenching(delta)
		Leg.BACK:
			_come_home(delta)


func _speed_ratio() -> float:
	var lo: float = _grit("embed_jam_min_speed", 20.0)
	var hi: float = maxf(lo + 1.0, _grit("throw_max_speed_mps", 72.0))
	return clampf((_speed - lo) / (hi - lo), 0.0, 1.0)


func _align_to(dir: Vector3) -> void:
	if dir.length_squared() < 0.0001:
		return
	var up: Vector3 = Vector3.UP if absf(dir.normalized().y) < 0.96 else Vector3.FORWARD
	global_basis = Basis.looking_at(dir.normalized(), up)


func _tick_out(delta: float) -> void:
	_flight_t += delta
	var lag_s: float = _grit("throw_release_lag_s", 0.08)
	var ramp_s: float = maxf(0.01, _grit("throw_accel_ramp_s", 0.08))
	var max_s: float = _grit("throw_max_speed_mps", 72.0)
	if _flight_t > lag_s:
		var ramp_k: float = clampf((_flight_t - lag_s) / ramp_s, 0.0, 1.0)
		var accel: float = _grit("throw_accel_mps2", 42.0) * ramp_k
		_speed = move_toward(_speed, max_s, accel * delta)
	var sr: float = _speed_ratio()
	_align_to(_course)
	# Spin end-over-end cutting-edge-first around local right axis; spin ramps with speed.
	_spin_angle += delta * (_grit("throw_spin_rad_s", 18.0) + 22.0 * sr)
	_set_model_spin(_spin_angle)
	if _wake != null:
		_wake.width = lerpf(0.11, 0.34, sr)
	_advance(delta, sr)


func _advance(delta: float, sr: float) -> void:
	var from: Vector3 = global_position
	var to: Vector3 = from + _course * _speed * delta
	# Static world & structures ONLY (mask 1 | 2) — never layer-8 enemies, so light foes are pierced cleanly.
	var hit: Dictionary = get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(from, to, 1 | 2))
	var wall: Node3D = hit.get("collider") as Node3D
	if wall != null:
		to = hit["position"] as Vector3
	global_position = to

	# 1. Sweep bosses separately: stop & embed on contact.
	for boss: Node3D in Fx.near(get_tree(), &"boss", to, _speed * delta + 6.0):
		var bat: Vector3 = Fx.center(boss)
		var reach: float = BREADTH_M + maxf(1.2, float(boss.get_meta("reach", 1.8)))
		if Geometry3D.get_closest_point_to_segment(bat, from, to).distance_to(bat) <= reach:
			var impact_pt: Vector3 = Geometry3D.get_closest_point_to_segment(bat, from, to)
			_embed_in_boss(boss, impact_pt, sr)
			return

	# 2. Sweep light/normal enemies: pierce through once each with diminishing falloff.
	var max_pierce: int = int(_grit("throw_pierce_max", 6.0))
	for victim: Node3D in Fx.near(get_tree(), &"enemies", to, _speed * delta + 4.0):
		if _struck.has(victim):
			continue
		var at: Vector3 = Fx.center(victim)
		if Geometry3D.get_closest_point_to_segment(at, from, to).distance_to(at) <= BREADTH_M + float(victim.get_meta("reach", 0.0)):
			_pierce_enemy(victim, at, sr, max_pierce)

	# 3. Static world / wall / floor / structure embed.
	if wall != null:
		_embed_in_surface(wall, to, hit["normal"] as Vector3, sr)


func _pierce_enemy(victim: Node3D, at: Vector3, sr: float, max_pierce: int) -> void:
	_struck.append(victim)
	var idx: int = _pierce_count
	_pierce_count += 1
	StormFx.impact(get_parent(), at, lerpf(0.75, 1.35, sr))
	StormAudio.hammer_hit(at, sr > 0.55)
	if _thrower.is_local():
		var falloff: float = pow(_grit("throw_pierce_falloff", 0.8), float(mini(idx, max_pierce)))
		var speed_mult: float = lerpf(0.75, 1.25, sr)
		var damage: float = _grit("throw_damage", 120.0) * _forge() * falloff * speed_mult
		# Cap multi-target knockback so pack pierces stay weighty without launching 20 mobs infinitely.
		var kb_scale: float = 1.0 if idx < 3 else 0.55
		var push_mag: float = minf(36.0, _grit("throw_impulse", 34.0) * lerpf(0.8, 1.2, sr) * kb_scale)
		var push: Vector3 = _course * push_mag + Vector3.UP * 2.5
		PhysicsImpactBus.impact(victim, _thrower.get_peer_id(), damage, "storm_hammer", push, at)
		if idx == 0:
			_thrower.get_camera_rig().add_shake(lerpf(0.10, 0.28, sr))
	# Optional Ricochet augment: after piercing max_pierce foes, hop cleanly toward another target if hops remain.
	if _hops > 0 and _pierce_count >= max_pierce:
		_hop(at)


func _hop(from: Vector3) -> void:
	var next: Node3D = null
	var best: float = _grit("throw_ricochet_m", 18.0)
	for other: Node3D in Fx.near(get_tree(), &"enemies", from, best):
		var d: float = Fx.center(other).distance_to(from)
		if not _struck.has(other) and d < best:
			best = d
			next = other
	if next == null:
		return
	_hops -= 1
	StormFx.bolt(get_parent(), from, Fx.center(next), 1.0)
	StormAudio.arc(from)
	_course = (Fx.center(next) - from).normalized()


func _compute_jam(surface_mult: float) -> float:
	var lo: float = _grit("embed_jam_min_speed", 20.0)
	var hi: float = maxf(lo + 1.0, _grit("embed_jam_max_speed", 72.0))
	return clampf((_speed - lo) / (hi - lo) * surface_mult, 0.0, 1.0)


func _embed_in_boss(boss: Node3D, at: Vector3, sr: float) -> void:
	var jam: float = _compute_jam(_grit("embed_surface_boss", 1.0))
	var bone_idx: int = _nearest_boss_bone(boss, at)
	var normal: Vector3 = -_course
	_jam = jam
	_embed_hit_pos = at
	_embed_normal = normal
	_leg = Leg.EMBEDDED
	var embed_xf: Transform3D = _compute_embed_xf(at, normal, jam)
	_set_model_identity()
	_embed_basis = embed_xf.basis
	_attach_to_boss(boss, embed_xf, bone_idx)
	if _wake != null:
		_wake.emitting = false
	StormFx.impact(get_parent(), at, lerpf(1.1, 1.9, sr))
	VfxManager.spark(at, normal, Color(0.76, 0.90, 1.0), int(lerpf(10, 22, sr)))
	StormAudio.embed(at, jam)
	if _thrower.is_local():
		var speed_mult: float = lerpf(0.80, 1.30, sr)
		var dmg: float = _grit("throw_damage", 120.0) * _forge() * speed_mult
		PhysicsImpactBus.impact(boss, _thrower.get_peer_id(), dmg, "storm_hammer", _course * lerpf(14.0, 28.0, sr), at)
		if boss is BossBase:
			(boss as BossBase).add_stagger(lerpf(45.0, 110.0, sr))
		_thrower.get_camera_rig().add_shake(lerpf(0.24, 0.55, sr))
		(_thrower.get_combat() as TempestCombat).notify_hammer_embedded(_embed_hit_pos, _course, normal, jam, boss.get_path(), bone_idx)


func _embed_in_surface(wall: Node3D, at: Vector3, normal: Vector3, sr: float) -> void:
	var surface_mult: float = _grit("embed_surface_stone", 1.15)
	if normal.y >= 0.65:
		surface_mult = _grit("embed_surface_floor", 1.0)
	elif wall.is_in_group("destructible_props"):
		surface_mult = _grit("embed_surface_wood", 0.8)
	var jam: float = _compute_jam(surface_mult)
	_jam = jam
	_embed_hit_pos = at
	_embed_normal = normal
	_leg = Leg.EMBEDDED
	var embed_xf: Transform3D = _compute_embed_xf(at, normal, jam)
	_set_model_identity()
	_embed_basis = embed_xf.basis
	global_transform = embed_xf
	_embed_pos = embed_xf.origin
	reset_physics_interpolation()
	if _wake != null:
		_wake.emitting = false
	StormFx.impact(get_parent(), at, lerpf(0.95, 1.65, sr))
	StormFx.scorch(get_parent(), at, lerpf(1.2, 2.8, jam), 5.0)
	VfxManager.debris(at, normal, "stone", int(lerpf(5, 14, jam)), int(lerpf(8, 18, sr)))
	StormAudio.embed(at, jam)
	if _thrower.is_local():
		if wall.has_method("apply_damage"):
			PhysicsImpactBus.impact(wall, _thrower.get_peer_id(), _grit("throw_damage", 120.0) * _forge() * lerpf(0.8, 1.25, sr), "storm_hammer", _course * 20.0, at)
		var groups: Array[StringName] = [&"enemies"]
		Fx.blast(get_tree(), groups, at, lerpf(3.2, 5.4, sr), 38.0 * _forge() * lerpf(0.75, 1.2, sr), 14.0, _thrower.get_peer_id(), "storm_hammer")
		_thrower.get_camera_rig().add_shake(lerpf(0.16, 0.44, sr))
		(_thrower.get_combat() as TempestCombat).notify_hammer_embedded(_embed_hit_pos, _course, normal, jam, NodePath(), -1)


## Computes a dramatic, fully visible embedded Stormbreaker transform on any floor, wall, slope or boss:
## the cutting edge (+X) bites into the surface at `at` (deeper with `jam`), while the axe head, runes,
## poll and tall haft (-Y) jut proudly up and back toward Tempest — never buried underground.
func _compute_embed_xf(at: Vector3, normal: Vector3, jam: float) -> Transform3D:
	var n: Vector3 = normal.normalized() if normal.length_squared() > 0.001 else Vector3.UP
	var fwd: Vector3 = _course - n * _course.dot(n)
	if fwd.length_squared() < 0.01:
		var from_hero: Vector3 = at - _thrower.global_position if is_instance_valid(_thrower) else Vector3.FORWARD
		fwd = from_hero - n * from_hero.dot(n)
	if fwd.length_squared() < 0.01:
		fwd = Vector3.FORWARD if absf(n.z) < 0.9 else Vector3.RIGHT
		fwd = fwd - n * fwd.dot(n)
	fwd = fwd.normalized()
	var model_z: Vector3 = fwd.cross(n).normalized()
	var tilt: float = lerpf(0.68, 0.48, clampf(jam, 0.0, 1.0))
	var model_y: Vector3 = (-n * cos(tilt) + fwd * sin(tilt)).normalized()
	var model_x: Vector3 = model_y.cross(model_z).normalized()
	var basis: Basis = Basis(model_x, model_y, model_z).orthonormalized()
	# Anchor the cutting blade edge (local +0.42 X, +0.92 Y) slightly inside the surface crack based on jam depth.
	var local_bite: Vector3 = Vector3(0.42, 0.92, 0.0) * _scale_mult
	var bury: float = lerpf(0.05, 0.22, clampf(jam, 0.0, 1.0))
	var origin: Vector3 = at - n * bury - basis * local_bite
	return Transform3D(basis, origin)


func _nearest_boss_bone(boss: Node3D, at: Vector3) -> int:
	var skel: Skeleton3D = boss.find_child("Skeleton3D", true, false) as Skeleton3D
	if skel == null:
		return -1
	var best_idx: int = -1
	var best_d2: float = INF
	for i: int in skel.get_bone_count():
		var bp: Vector3 = skel.global_transform * skel.get_bone_global_pose(i).origin
		var d2: float = bp.distance_squared_to(at)
		if d2 < best_d2:
			best_d2 = d2
			best_idx = i
	return best_idx


func _attach_to_boss(boss: Node3D, embed_world: Transform3D, bone_idx: int) -> void:
	_embed_boss = boss
	_embed_skeleton = boss.find_child("Skeleton3D", true, false) as Skeleton3D
	_embed_bone_idx = bone_idx
	global_transform = embed_world
	_embed_pos = embed_world.origin
	if _embed_skeleton != null and _embed_bone_idx >= 0 and _embed_bone_idx < _embed_skeleton.get_bone_count():
		var bone_xf: Transform3D = _embed_skeleton.global_transform * _embed_skeleton.get_bone_global_pose(_embed_bone_idx)
		_embed_local_xf = bone_xf.affine_inverse() * embed_world
	else:
		_embed_local_xf = boss.global_transform.affine_inverse() * embed_world
	reset_physics_interpolation()


func _follow_boss_embed() -> bool:
	if _embed_boss == null:
		return true
	if not is_instance_valid(_embed_boss) or not _embed_boss.is_inside_tree() or _embed_boss.is_queued_for_deletion():
		return false
	if _embed_boss is BossBase and (_embed_boss as BossBase).get_hp() <= 0.0:
		return false
	var target_xf: Transform3D
	if _embed_skeleton != null and is_instance_valid(_embed_skeleton) and _embed_bone_idx >= 0 and _embed_bone_idx < _embed_skeleton.get_bone_count():
		target_xf = (_embed_skeleton.global_transform * _embed_skeleton.get_bone_global_pose(_embed_bone_idx)) * _embed_local_xf
	else:
		target_xf = _embed_boss.global_transform * _embed_local_xf
	_embed_pos = target_xf.origin
	_embed_basis = target_xf.basis.orthonormalized()
	global_transform = Transform3D(_embed_basis, _embed_pos)
	return true


func _tick_embedded(delta: float) -> void:
	if not _follow_boss_embed():
		_pop_free()
		return
	_embed_spark_cd -= delta
	if _embed_spark_cd <= 0.0:
		_embed_spark_cd = randf_range(0.35, 0.7)
		VfxManager.spark(global_position, _embed_normal, Color(0.55, 0.82, 1.0), 3)


func _tick_wrenching(delta: float) -> void:
	if not _follow_boss_embed():
		_pop_free()
		return
	var odin: bool = (_thrower.get_combat() as TempestCombat).is_odinforce()
	var rate: float = (_grit("embed_hold_speedup", 1.6) if _holding_recall else 1.0) * (4.0 if odin else 1.0)
	_wrench_left -= delta * rate
	var progress: float = clampf(1.0 - _wrench_left / maxf(0.01, _wrench_total), 0.0, 1.0)
	var hand: Vector3 = (_thrower.get_animator() as TempestAnimator).get_socket("hand_r").global_position
	var pull_dir: Vector3 = (hand - _embed_pos).normalized()
	# Visible shudder and rocking against the pull line, intensifying as it breaks free.
	var amp: float = lerpf(0.02, 0.09, progress) * (0.6 + 0.6 * _jam)
	var jig: Vector3 = Vector3(sin(_age * 68.0), cos(_age * 83.0), sin(_age * 74.0 + 1.1)) * amp
	global_position = _embed_pos + pull_dir * (0.14 * progress) + jig
	var rock: float = sin(_age * 52.0) * lerpf(0.08, 0.28, progress)
	global_basis = _embed_basis.rotated(pull_dir.cross(Vector3.UP).normalized() if pull_dir.cross(Vector3.UP).length_squared() > 0.01 else Vector3.RIGHT, rock)
	_tug_fx_cd -= delta
	if _tug_fx_cd <= 0.0:
		_tug_fx_cd = 0.14
		StormFx.bolt(get_parent(), hand, global_position, 0.75 + 0.6 * progress, 0.16, 3)
		VfxManager.spark(global_position, _embed_normal, Color(0.74, 0.90, 1.0), 6)
		VfxManager.dust(global_position, 0.9 + 0.8 * progress)
		StormAudio.creak(global_position, progress)
		if _thrower.is_local():
			_thrower.get_camera_rig().add_shake(0.05 + 0.10 * progress)
	if _wrench_left <= 0.0:
		_pop_free()


func _pop_free() -> void:
	var at: Vector3 = global_position
	var boss: Node3D = _embed_boss
	StormFx.impact(get_parent(), at, 1.1 + 0.6 * _jam)
	VfxManager.debris(at, _embed_normal, "stone", int(lerpf(5, 12, _jam)), 12)
	StormAudio.rip_out(at, _jam)
	if _thrower.is_local():
		var pop_imp: float = _grit("embed_pop_impulse", 22.0) * (0.65 + 0.7 * _jam)
		if boss != null and is_instance_valid(boss) and boss.is_inside_tree():
			var rip_dmg: float = _grit("throw_return_damage", 95.0) * 0.55 * _forge() * (0.7 + 0.6 * _jam)
			PhysicsImpactBus.impact(boss, _thrower.get_peer_id(), rip_dmg, "hammer_rip", (_thrower.global_position - at).normalized() * pop_imp, at)
			if boss is BossBase:
				(boss as BossBase).add_stagger(40.0 + 60.0 * _jam)
		var groups: Array[StringName] = [&"enemies"]
		Fx.blast(get_tree(), groups, at, 4.2, 30.0 * _forge(), pop_imp, _thrower.get_peer_id(), "hammer_rip")
		_thrower.get_camera_rig().kick((at - _thrower.global_position).normalized(), 0.28 + 0.25 * _jam)
		_thrower.get_camera_rig().add_shake(0.24 + 0.22 * _jam)
	_begin_return(_grit("return_start_speed_mps", 6.0))


## Accelerates from a dead stop (6 m/s) up to return_speed_mps (62) / recall_speed_mps (105 hauled).
## On final approach (< 7 m), stops spinning and smoothly aligns grip-first into hand_r's exact world transform
## so Stormbreaker lands flush in Tempest's palm with zero pop or warp.
func _come_home(delta: float) -> void:
	var top: float = _grit("recall_speed_mps", 105.0) if _hauled else _grit("return_speed_mps", 62.0)
	var accel: float = _grit("recall_accel", 420.0) if _hauled else 150.0
	_pace = move_toward(_pace, top + _thrower.velocity.length() * 0.5, accel * delta)
	var anim: TempestAnimator = _thrower.get_animator() as TempestAnimator
	var hand_xf: Transform3D = anim.get_weapon_world_transform()
	var hand: Vector3 = hand_xf.origin
	var to: Vector3 = hand - global_position
	var dist: float = to.length()
	var step: float = _pace * delta
	if dist <= step + 0.14:
		var before_final: Vector3 = global_position
		global_transform = Transform3D(hand_xf.basis.orthonormalized(), hand)
		_set_model_identity()
		_cut_through(before_final, hand)
		_caught()
		return
	var dir: Vector3 = to / maxf(0.0001, dist)
	var sr: float = clampf(_pace / maxf(1.0, top), 0.0, 1.0)
	# Smoothly blend from spinning flight into exact hand-grip alignment over the last 7 metres.
	var approach_t: float = clampf(1.0 - (dist - 0.5) / 6.5, 0.0, 1.0)
	approach_t = approach_t * approach_t * (3.0 - 2.0 * approach_t)
	_spin_angle += delta * (18.0 + (26.0 if _hauled else 14.0) * sr) * (1.0 - approach_t)
	var flight_up: Vector3 = Vector3.UP if absf(dir.y) < 0.96 else Vector3.FORWARD
	var spin_world: Basis = (Basis.looking_at(dir, flight_up) * Basis(Vector3.RIGHT, -_spin_angle) * Basis(Vector3.UP, PI * 0.5)).orthonormalized()
	var target_world: Basis = hand_xf.basis.orthonormalized()
	global_basis = Basis(spin_world.get_rotation_quaternion().slerp(target_world.get_rotation_quaternion(), approach_t))
	_set_model_identity()
	if _wake != null:
		_wake.width = lerpf(0.14, 0.36 if _hauled else 0.26, sr) * lerpf(1.0, 0.35, approach_t)
	var before: Vector3 = global_position
	global_position += dir * step
	_cut_through(before, global_position)


func _cut_through(from: Vector3, to: Vector3) -> void:
	if not _thrower.is_local():
		return
	for group: StringName in [&"enemies", &"boss", &"mirror_prisms"]:
		for victim: Node3D in Fx.near(get_tree(), group, to, 6.0):
			var at: Vector3 = Fx.center(victim)
			if _struck.has(victim) or Geometry3D.get_closest_point_to_segment(at, from, to).distance_to(at) > BREADTH_M + float(victim.get_meta("reach", 0.0)):
				continue
			_struck.append(victim)
			_bloodied = true
			var damage: float = _grit("throw_return_damage", 95.0) * _forge() * (_grit("recall_damage_mult", 1.6) if _hauled else 1.0)
			PhysicsImpactBus.impact(victim, _thrower.get_peer_id(), damage, "hammer_recall", (to - from).normalized() * (26.0 if _hauled else 13.0) + Vector3.UP * 6.0, at)
			if _hauled:
				_thrower.get_combat().afflict(victim, "stun", _grit("recall_stun_s", 0.8))


func _forge() -> float:
	return (_thrower.get_combat() as TempestCombat).forge()


func _caught() -> void:
	if _thrower.is_local():
		(_thrower.get_combat() as TempestCombat).finish_hammer_catch(self)
	else:
		(_thrower.get_combat() as TempestCombat).catch_hammer(self)
	queue_free()

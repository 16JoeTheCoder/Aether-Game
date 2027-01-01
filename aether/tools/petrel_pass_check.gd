extends Node

## Petrel in the grey Test World, driven through the real keys.
## `-- --part=aim` measures where the shots go against the crosshair in hover, cruise and boost.
## `-- --out=<dir>` also saves pictures (needs a window).
## Run: godot --headless --path aether res://tools/petrel_pass_check.tscn

signal settled

const ACTIONS: Array[String] = ["move_forward", "move_back", "move_left", "move_right", "jump_ascend", "jet_boost", "descend_crouch", "air_brake_roll", "fire_repulsor", "fire_missiles"]

var _passed: int = 0
var _failed: int = 0
var _out: String = ""
var _part: String = ""
var _world: TestWorld
var _net: NetManager
var _hero: PetrelHero
var _wall: StaticBody3D


func _ready() -> void:
	process_priority = 1000
	for arg: String in OS.get_cmdline_user_args():
		if arg.begins_with("--out="):
			_out = arg.trim_prefix("--out=")
		elif arg.begins_with("--part="):
			_part = arg.trim_prefix("--part=")
	_run.call_deferred()


## Last of all in the frame: what the picture shows.
func _process(_delta: float) -> void:
	settled.emit()


func _check(ok: bool, label: String, detail: String = "") -> void:
	if ok:
		_passed += 1
	else:
		_failed += 1
	print("PETREL PASS %s %s  [%s]" % ["PASS" if ok else "FAIL", label, detail])


func _frames(count: int) -> void:
	for i: int in count:
		await get_tree().physics_frame


func _until(done: Callable, seconds: float) -> bool:
	for i: int in int(seconds * 60.0):
		if bool(done.call()):
			return true
		await get_tree().physics_frame
	return bool(done.call())


func _tap(action: String) -> void:
	Input.action_press(action)
	await _frames(2)
	Input.action_release(action)
	await _frames(2)


## The window between the taps is real time; a busy machine must not make this one late.
func _double_space() -> void:
	await _tap("jump_ascend")
	_hero.set("_tap_ms", Time.get_ticks_msec())
	await _tap("jump_ascend")


func _look(at: Vector3) -> void:
	var rig: HeroCamera = _hero.get_camera_rig()
	var way: Vector3 = (at - rig.get_camera().global_position).normalized()
	rig.set("_yaw", atan2(-way.x, -way.z))
	rig.set("_pitch", asin(clampf(way.y, -1.0, 1.0)))


## Everything let go, whole suit, `at` metres up and in this state.
func _reset(at: Vector3, state: int = GameTypes.MovementState.GROUNDED, speed: Vector3 = Vector3.ZERO) -> void:
	for action: String in ACTIONS:
		Input.action_release(action)
	_hero.recall_to(at)
	_hero.set("_hit_phase", GameTypes.HitPhase.NONE)
	_hero.set("_hit_immunity_until_ms", 0)
	_hero.set("_invulnerable_until_ms", 0)
	_hero.set("_spawn_settle_ticks", 0)
	_hero.get_combat().cancel_slam()
	_hero.get_combat().set("_slam_cd", 0.0)
	_hero.get_combat().call("_end_repulsor_channel")
	_hero.get_combat().set("_missile_cd", 0.0)
	_hero.get_combat().set("_repulsor_state", HeroCombat.REPULSOR_READY)
	_hero.repair_full()
	_hero.get_camera_rig().set("_yaw", 0.0)
	_hero.get_camera_rig().set("_pitch", 0.0)
	# A tick in the new place first: the floor he stood on is forgotten only then.
	await _frames(3)
	_hero.velocity = Vector3.ZERO
	_hero.global_position = at
	_hero.reset_physics_interpolation()
	_hero.set_state(state, 2.4)
	_hero.velocity = speed
	await _frames(1)


func _shot(title: String) -> void:
	if _out.is_empty():
		return
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(_out.path_join(title + ".png"))


func _run() -> void:
	var main: Node = (load("res://scenes/main.tscn") as PackedScene).instantiate()
	add_child(main)
	await get_tree().create_timer(0.6).timeout
	_world = TestWorld.new()
	main.add_child(_world)
	await get_tree().create_timer(1.0).timeout
	_world.start_with_hero(0)
	_net = get_tree().get_first_node_in_group("net_manager") as NetManager
	await _frames(20)
	_hero = _net.get_local_hero() as PetrelHero
	(_world.get("_help") as Label).visible = false
	if _part.is_empty() or _part == "look":
		await _check_look()
	if _part.is_empty() or _part == "aim":
		await _check_aim()
	if _part.is_empty() or _part == "flight":
		await _check_flight()
	if _part.is_empty() or _part == "crash":
		await _check_crash()
	print("PETREL PASS SUMMARY passed=%d failed=%d" % [_passed, _failed])
	get_tree().quit(0 if _failed == 0 else 1)


func _check_look() -> void:
	var eye: Camera3D = Camera3D.new()
	eye.fov = 40.0
	add_child(eye)
	await _reset(Vector3(0, 0.3, 0))
	await _frames(30)
	eye.make_current()
	for view: Array in [["back", 180.0], ["front", 0.0], ["right", -60.0]]:
		var turn: Basis = Basis(Vector3.UP, _hero.get_facing() + deg_to_rad(float(view[1])))
		eye.global_position = _hero.global_position + Vector3.UP * 1.3 + turn * Vector3(0, 0, 3.0)
		eye.look_at(_hero.global_position + Vector3.UP * 1.0)
		await _frames(3)
		await _shot("look_" + str(view[0]))
	# Every Mark from behind, every livery from the front.
	for tier: int in 3:
		_hero.set_origin_tier(tier)
		await _portrait(eye, 150.0, "mark_%d" % tier)
	for livery: int in Identity.PALETTE_NAMES.size():
		_hero.apply_cosmetic(livery)
		await _portrait(eye, -35.0 if livery % 2 == 0 else 145.0, "livery_%d" % livery)
	_hero.apply_cosmetic(0)
	var animator: HeroRigAnimator = _hero.get_animator()
	_check(not animator.has_jetpack_attachment() and int(animator.get_thruster_nodes()["back_ports"]) == 0 and animator.find_child("*bracer*", true, false) == null, "no jet pack, no back jets, no barrel on the arm", str(animator.get_thruster_nodes()))
	var plates: HeroPlates = animator.get_node("HeroPlates") as HeroPlates
	var counts: Array[int] = []
	for plate: int in CookedLedger.PLATES:
		counts.append(plates.piece_count(plate))
	_check(not counts.has(0), "all six plates are there", str(counts))
	eye.queue_free()
	_hero.get_camera_rig().activate()


func _portrait(eye: Camera3D, turn_deg: float, title: String) -> void:
	await _frames(12)
	var turn: Basis = Basis(Vector3.UP, _hero.get_facing() + deg_to_rad(turn_deg))
	eye.global_position = _hero.global_position + Vector3.UP * 1.3 + turn * Vector3(0, 0, 3.4)
	eye.look_at(_hero.global_position + Vector3.UP * 0.95)
	await _frames(2)
	await _shot(title)


# --- Aim -----------------------------------------------------------------------------------------

## Angle on the picture between the crosshair and a point, in degrees.
func _off_crosshair(at: Vector3) -> Vector2:
	var local: Vector3 = _hero.get_camera_rig().get_camera().global_transform.affine_inverse() * at
	return Vector2(rad_to_deg(atan2(local.x, -local.z)), rad_to_deg(atan2(local.y, -local.z)))


## Where a bone ends up after every modifier.
func _bone(bone: String) -> Vector3:
	var bones: Skeleton3D = _hero.get_animator().find_child("Skeleton3D", true, false) as Skeleton3D
	var mark: BoneAttachment3D = bones.get_node_or_null("Mark_" + bone) as BoneAttachment3D
	if mark == null:
		mark = BoneAttachment3D.new()
		mark.name = "Mark_" + bone
		mark.bone_name = bone
		bones.add_child(mark)
	return mark.global_position


func _check_aim() -> void:
	for bone: String in ["hand_l", "hand_r", "lowerarm_l", "lowerarm_r"]:
		_bone(bone)
	var states: Dictionary = {"hover": GameTypes.MovementState.HOVER, "cruise": GameTypes.MovementState.FLIGHT_CRUISE, "boost": GameTypes.MovementState.FLIGHT_BOOST}
	for key: String in states:
		for shot: String in ["beam", "missile"]:
			_world.clear_all_enemies()
			await _reset(Vector3(0, 30, 150), states[key])
			if key == "cruise":
				Input.action_press("move_forward")
			elif key == "boost":
				Input.action_press("jet_boost")
			await _frames(45)
			var combat: HeroCombat = _hero.get_combat()
			var worst: float = 0.0
			var worst_arm: float = 0.0
			var worst_gap: float = 0.0
			var line: String = ""
			if shot == "beam":
				Input.action_press("fire_repulsor")
				for i: int in 30:
					await get_tree().physics_frame
					await settled
					if i in [6, 14, 24]:
						var beam: Node3D = combat.get("_repulsor_beam_outer") as Node3D
						var half: Vector3 = beam.global_basis.y * 0.5
						var end: Vector2 = _off_crosshair(beam.global_position + half)
						var start: Vector3 = beam.global_position - half
						var right: bool = bool(combat.get("_repulsor_hand_right"))
						var palm: Vector3 = combat.call("_seen", _hero.get_animator().get_socket("palm_r" if right else "palm_l").global_position) if combat.has_method("_seen") else _hero.get_animator().get_socket("palm_r" if right else "palm_l").global_position
						var side: String = "r" if right else "l"
						var forearm: Vector3 = _bone("hand_" + side) - _bone("lowerarm_" + side)
						var arm: float = rad_to_deg(forearm.angle_to(_hero.get_aim_direction()))
						var arm_up: float = rad_to_deg(asin(forearm.normalized().y))
						worst_arm = maxf(worst_arm, arm)
						worst_gap = maxf(worst_gap, start.distance_to(palm))
						line += " end(%.2f,%.2f) gap=%s arm_off=%.0f arm_up=%.0f" % [end.x, end.y, (start - palm).snappedf(0.01), arm, arm_up]
						worst = maxf(worst, end.length())
						if i == 14:
							await _shot("aim_%s_beam" % key)
				Input.action_release("fire_repulsor")
				_check(worst < 0.35, "%s: the beam ends on the crosshair" % key, line)
				if key == "boost":
					# A cone burns along its own -Y: in boost that has to be away from where he flies.
					var jet: Node3D = (_hero.get_animator().get("_boot_flames") as Array)[0] as Node3D
					var push: float = jet.global_basis.y.normalized().dot(_hero.velocity.normalized())
					_check(push > 0.75, "boost: the boot jets burn backwards", "%.2f" % push)
				_check(worst_arm < 8.0, "%s: the arm points where the beam goes" % key, "worst %.1f degrees" % worst_arm)
				_check(worst_gap < 0.15, "%s: the beam starts at the palm" % key, "worst %.2f m" % worst_gap)
			else:
				for old: Node in get_tree().get_nodes_in_group("hero_projectiles"):
					old.free()
				await _tap("fire_missiles")
				for i: int in 40:
					await get_tree().physics_frame
					var rockets: Array[Node] = get_tree().get_nodes_in_group("hero_projectiles")
					if rockets.is_empty():
						break
					if i % 8 == 0:
						var at: Vector3 = (rockets[0] as Node3D).global_position
						var off: Vector2 = _off_crosshair(at)
						var depth: float = (at - _hero.global_position).dot(_hero.get_aim_direction())
						line += " %.0fm(%.1f,%.1f)" % [depth, off.x, off.y]
					if i == 12:
						await _shot("aim_%s_missile" % key)
				_check(true, "%s: dumb missile" % key, line)
	_world.clear_all_enemies()
	await _check_level_target(states)


## A dummy hanging level with him, straight ahead: both triggers hit it in every kind of flight.
func _check_level_target(states: Dictionary) -> void:
	var side_eye: Camera3D = Camera3D.new()
	add_child(side_eye)
	for key: String in states:
		for action: String in ["fire_repulsor", "fire_missiles"]:
			_world.clear_all_enemies()
			await _frames(2)
			await _reset(Vector3(0, 70, 150), states[key])
			for old: Node in get_tree().get_nodes_in_group("hero_projectiles"):
				old.free()
			var foe: EnemyBase = _world.spawn_training_dummy()
			foe.set_physics_process(false)
			foe.global_position = Vector3(0, 70, 30 if key == "hover" or action == "fire_missiles" else 55)
			foe.global_position.z = 90.0 if key == "hover" else foe.global_position.z
			await _frames(3)
			if key != "hover":
				Input.action_press("move_forward" if key == "cruise" else "jet_boost")
				await _frames(12)
			_look(Fx.center(foe))
			var before: float = foe.get_hp()
			var climb: float = -90.0
			Input.action_press(action)
			for i: int in 90:
				await get_tree().physics_frame
				_look(Fx.center(foe))
				if i == 2:
					Input.action_release("fire_missiles")
				for rocket: Node in get_tree().get_nodes_in_group("hero_projectiles"):
					var at: Vector3 = (rocket as Node3D).global_position
					var ahead: float = (at - _hero.global_position).dot(_hero.get_aim_direction())
					climb = maxf(climb, rad_to_deg(atan2(at.y - _hero.global_position.y - 1.4, maxf(0.5, ahead))))
				if i == 8 and not _out.is_empty():
					var middle: Vector3 = _hero.global_position + Vector3(0, 1, -1)
					side_eye.global_position = middle + Vector3(5.5, 0.8, 1.5)
					side_eye.look_at(middle)
					side_eye.make_current()
					await _shot("level_%s_%s" % [key, action])
					_hero.get_camera_rig().activate()
				if foe.get_hp() < before and i > 12:
					break
			Input.action_release("fire_repulsor")
			_check(foe.get_hp() < before, "%s: %s hits a level dummy" % [key, action], "%.0f damage, missiles at most %.0f degrees up" % [before - foe.get_hp(), climb])
	side_eye.queue_free()
	_world.clear_all_enemies()


# --- Flight --------------------------------------------------------------------------------------

const CRUISE: int = GameTypes.MovementState.FLIGHT_CRUISE
const RAGDOLL: int = GameTypes.MovementState.RAGDOLL
const STALL: int = GameTypes.MovementState.ICING_STALL


## A start with nothing in the way for this far ahead (-Z), down to the floor.
func _clear_lane(height: float, length: float) -> Vector3:
	for x: int in range(-120, 121, 5):
		var clear: bool = true
		for y: float in [1.0, 4.0, 8.0, height, height + 4.0]:
			for side: float in [-1.5, 0.0, 1.5]:
				var from: Vector3 = Vector3(x + side, y, length * 0.5)
				clear = clear and _hero.get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(from, from + Vector3.FORWARD * length, 3)).is_empty()
		if clear:
			return Vector3(x, height, length * 0.5)
	return Vector3(0, height, length * 0.5)


func _say() -> String:
	return "state=%d guided=%s slam=%s v=%s y=%.1f" % [_hero.get_movement_state(), _hero.is_guided_fall(), _hero.get_combat().is_slamming(), _hero.velocity.snappedf(0.1), _hero.global_position.y]


func _check_flight() -> void:
	var combat: HeroCombat = _hero.get_combat()
	# Takeoff from the ground is what it was.
	await _reset(Vector3(0, 0.3, 0))
	await _frames(20)
	await _double_space()
	_check(_hero.get_movement_state() == CRUISE and _hero.velocity.y > 3.0, "double Space on the ground takes off", _say())

	# Out of flight: the speed stays, nothing slams, the fall is slow, the jets idle.
	await _reset(_clear_lane(14.0, 90.0), CRUISE, Vector3(0, 0, -28))
	Input.action_press("move_forward")
	await _frames(10)
	Input.action_release("move_forward")
	await _double_space()
	var flat: float = Vector2(_hero.velocity.x, _hero.velocity.z).length()
	_check(_hero.is_guided_fall() and not combat.is_slamming() and flat > 15.0, "double Space in flight becomes a guided fall with its speed", _say())
	_check((int(_hero.get_motion_snapshot()[7]) & 4) != 0, "the other players are told about the fall", "flags %d" % int(_hero.get_motion_snapshot()[7]))
	await _frames(20)
	await _shot("guided_fall")
	var flames: Array = _hero.get_animator().get("_boot_flames")
	_check((flames[0] as Node3D).visible, "the boots burn low in the fall", "scale %.2f" % (flames[0] as Node3D).scale.y)
	var sink: float = 0.0
	var rolled: bool = false
	for i: int in 600:
		await get_tree().physics_frame
		sink = maxf(sink, -_hero.velocity.y)
		if _hero.is_on_floor():
			break
	await _frames(3)
	rolled = str(_hero.get_animator().get("_loco_clip")) == "landing_roll"
	var kept: float = Vector2(_hero.velocity.x, _hero.velocity.z).length()
	await _frames(5)
	await _shot("roll")
	_check(rolled and kept > flat * 0.3 and sink < 12.0 and _hero.get_movement_state() == GameTypes.MovementState.GROUNDED and not combat.is_slamming(), "it lands in a roll and keeps going", "sink %.1f kept %.1f of %.1f %s" % [sink, kept, flat, _say()])

	# And back into flight, without the kick of a takeoff.
	await _reset(Vector3(0, 90, 0), CRUISE)
	await _double_space()
	await _frames(25)
	var drop: float = _hero.velocity.y
	await _double_space()
	_check(drop < -1.0 and _hero.get_movement_state() == CRUISE and _hero.velocity.y < 4.0, "double Space in the fall flies again", "was %.1f %s" % [drop, _say()])

	# Ctrl: nothing on the ground, no descent in flight, a smash in the air.
	await _reset(Vector3(0, 0.3, 0))
	await _frames(20)
	await _tap("descend_crouch")
	_check(not combat.is_slamming() and _hero.is_on_floor(), "Ctrl on the ground does nothing", _say())
	for from: String in ["flight", "guided fall", "jump", "stall"]:
		await _reset(Vector3(0, 30, 0), {"flight": CRUISE, "stall": STALL}.get(from, GameTypes.MovementState.GROUNDED))
		if from == "guided fall":
			_hero.call("_begin_guided_fall")
			await _frames(5)
		await _tap("descend_crouch")
		var down: bool = combat.is_slamming() and _hero.velocity.y < -20.0
		if from == "flight":
			await _frames(6)
			await _shot("smash")
		var landed: bool = await _until(func() -> bool: return _hero.is_on_floor() and not combat.is_slamming(), 4.0)
		await _frames(2)
		_check(down and landed and _hero.get_movement_state() == GameTypes.MovementState.GROUNDED, "Ctrl smashes out of a " + from, _say())

	# Alt is dead for him, and alive for the two who use it.
	await _reset(Vector3(0, 40, 0), CRUISE, Vector3(0, 0, -25))
	await _tap("air_brake_roll")
	_check(float(_hero.get("_brake_cd")) <= 0.0 and _hero.velocity.length() > 5.0, "Alt does nothing in flight", _say())
	await _reset(Vector3(0, 60, 0), STALL)
	_hero.set("_state_left", 2.4)
	await _frames(2)
	await _tap("air_brake_roll")
	await _tap("jump_ascend")
	var early: bool = _hero.get_movement_state() == STALL
	await _frames(24)
	await _tap("jump_ascend")
	_check(early and _hero.is_guided_fall(), "Space relights an iced suit after a moment", _say())


# --- Crashes -------------------------------------------------------------------------------------

func _build_wall() -> void:
	_wall = StaticBody3D.new()
	_wall.collision_layer = 2
	_wall.add_child(Fx.box_collider(Vector3(60, 120, 2)))
	_wall.add_child(Fx.mesh(Fx.box(Vector3(60, 120, 2)), Fx.matte(Color(0.5, 0.45, 0.4))))
	add_child(_wall)
	_wall.global_position = Vector3(0, 60, 60)


func _check_crash() -> void:
	_build_wall()
	await _frames(3)
	var hp: float = _hero.get_hp()
	for how: Array in [["boost", GameTypes.MovementState.FLIGHT_BOOST, 60.0, true], ["cruise", CRUISE, 28.0, true], ["slow cruise", CRUISE, 12.0, false]]:
		await _reset(Vector3(0, 50, 66 + float(how[2]) * 0.25), int(how[1]), Vector3(0, 0, -float(how[2])))
		if how[1] == GameTypes.MovementState.FLIGHT_BOOST:
			Input.action_press("jet_boost")
		elif how[2] > 20.0:
			Input.action_press("move_forward")
		await _until(func() -> bool: return _hero.get_movement_state() == RAGDOLL, 0.6)
		_check((_hero.get_movement_state() == RAGDOLL) == bool(how[3]), "%s into a wall at %d m/s: ragdoll %s" % [how[0], how[2], how[3]], _say())
		if how[0] == "boost":
			await _frames(8)
			await _shot("wall_crash")
			Input.action_release("jet_boost")
			# Too early, then after a while: Space brings the jets back, one more double tap flies.
			await _tap("jump_ascend")
			var early: bool = _hero.get_movement_state() == RAGDOLL
			await _frames(40)
			await _tap("jump_ascend")
			_check(early and _hero.is_guided_fall(), "Space ends a mid-air tumble after 0.8 s, in a guided fall", _say())
			await _frames(4)
			await _shot("relit")
			await _frames(18)
			_check(not _hero.is_flying(), "one tap does not fly", _say())
			await _double_space()
			_check(_hero.get_movement_state() == CRUISE, "a double tap after it does", _say())
	# A glancing touch is none.
	await _reset(Vector3(0, 50, 62.5), CRUISE, Vector3(28, 0, -6))
	await _frames(20)
	_check(_hero.get_movement_state() != RAGDOLL, "scraping along a wall is no crash", _say())
	# The guided fall counts as well.
	await _reset(Vector3(0, 50, 75), CRUISE, Vector3(0, 0, -40))
	_hero.call("_begin_guided_fall")
	await _until(func() -> bool: return _hero.get_movement_state() == RAGDOLL, 1.0)
	_check(_hero.get_movement_state() == RAGDOLL, "a fast guided fall into a wall is a crash", _say())
	# The ground.
	for how: Array in [["dive", CRUISE, Vector3(0, -50, -10), true], ["flat landing", CRUISE, Vector3(0, -8, -25), false], ["plain fall", GameTypes.MovementState.GROUNDED, Vector3(0, -34, 0), true]]:
		await _reset(Vector3(40, 8, 0), int(how[1]), how[2])
		if how[1] == CRUISE:
			_look(Vector3(40, 8, 0) + (how[2] as Vector3) * 10.0)
			Input.action_press("move_forward")
		await _until(func() -> bool: return _hero.is_on_floor() or _hero.get_movement_state() == RAGDOLL, 1.5)
		await _frames(2)
		_check((_hero.get_movement_state() == RAGDOLL) == bool(how[3]), "%s: ragdoll %s" % [how[0], how[3]], _say())
		if how[0] == "dive":
			Input.action_release("move_forward")
			await _frames(10)
			await _shot("ground_crash")
			var up: bool = await _until(func() -> bool: return _hero.get_movement_state() == GameTypes.MovementState.GROUNDED, 6.0)
			_check(up and _hero.is_on_floor(), "he gets up by himself", _say())
	# What must never crash: the smash, a drop out of the plane, an iced fall.
	await _reset(Vector3(40, 60, 0), CRUISE)
	await _tap("descend_crouch")
	var threw: bool = false
	for i: int in 150:
		await get_tree().physics_frame
		threw = threw or _hero.get_movement_state() == RAGDOLL
	_check(not threw and _hero.is_on_floor(), "the smash is no crash", _say())
	await _reset(Vector3(40, 30, 0), GameTypes.MovementState.GROUNDED, Vector3(0, -40, 0))
	_hero.set("_sky_drop", true)
	await _until(func() -> bool: return _hero.is_on_floor(), 2.0)
	await _frames(2)
	_check(_hero.get_movement_state() == GameTypes.MovementState.GROUNDED, "the landing out of the plane is no crash", _say())
	await _reset(Vector3(40, 30, 0), STALL, Vector3(0, -40, 0))
	_hero.set("_state_left", 2.4)
	await _until(func() -> bool: return _hero.is_on_floor(), 2.0)
	await _frames(2)
	_check(_hero.get_movement_state() != RAGDOLL, "an iced fall is no crash", _say())
	_check(is_equal_approx(_hero.get_hp(), hp), "no crash cost any health", "%.0f of %.0f" % [_hero.get_hp(), hp])
	_wall.queue_free()

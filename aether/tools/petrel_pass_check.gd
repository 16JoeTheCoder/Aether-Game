extends Node

## Petrel in the grey Test World, driven through the real keys.
## `-- --part=aim` measures where the shots go against the crosshair in hover, cruise and boost.
## `-- --out=<dir>` also saves pictures (needs a window).
## Run: godot --headless --path aether res://tools/petrel_pass_check.tscn

signal settled

const ACTIONS: Array[String] = ["move_forward", "move_back", "move_left", "move_right", "jump_ascend", "jet_boost", "descend_crouch", "air_brake_roll", "fire_repulsor", "fire_missiles", "special_q", "special_e", "ultimate_x"]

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
	var combat: PetrelCombat = _hero.get_combat() as PetrelCombat
	if combat.has_method("is_refocuser_active") and bool(combat.call("is_refocuser_active")):
		combat.ability_q()
		combat.set("_q_wanted", 0.0)
		await get_tree().physics_frame
	_hero.recall_to(at)
	_hero.set("_hit_phase", GameTypes.HitPhase.NONE)
	_hero.set("_hit_immunity_until_ms", 0)
	_hero.set("_invulnerable_until_ms", 0)
	_hero.set("_spawn_settle_ticks", 0)
	_hero.get_combat().cancel_slam()
	_hero.get_combat().set("_slam_cd", 0.0)
	_ready_arms()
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


## Nothing running, nothing cooling down, the bar full.
func _ready_arms() -> void:
	var combat: PetrelCombat = _hero.get_combat() as PetrelCombat
	combat.cancel_ram()
	combat.cancel_channel()
	for cooling: String in ["_salvo_cd", "_fire_cd", "_ult_cd", "_nova_left", "_nova_peak", "_rest"]:
		combat.set(cooling, 0.0)
	combat.set("_point_cd", 0.0)
	combat.set("_spent", false)
	combat.cooldowns["q"] = 0.0
	combat.cooldowns["e"] = 0.0
	combat.energy = combat.energy_cap()
	combat.set_beam_charge(1.0)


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
	if _part.is_empty() or _part == "arms":
		await _check_energy()
		await _check_pulses()
		await _check_salvo()
		await _check_nova()
		await _check_refocuser()
		await _check_unibooster()
		await _check_unibeam()
		await _check_fixes()
		await _check_finisher()
		await _check_visor()
	if _part == "refocuser":
		await _check_refocuser()
	if _part == "finisher":
		await _check_finisher()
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
		for shot: String in ["pulse", "missile"]:
			_world.clear_all_enemies()
			await _reset(Vector3(0, 30, 150), states[key])
			if key == "cruise":
				Input.action_press("move_forward")
			elif key == "boost":
				Input.action_press("jet_boost")
			await _frames(45)
			var combat: PetrelCombat = _hero.get_combat() as PetrelCombat
			var worst: float = 0.0
			var worst_arm: float = 0.0
			var line: String = ""
			if shot == "pulse":
				var hands: Dictionary = {}
				Input.action_press("fire_repulsor")
				for i: int in 48:
					await get_tree().physics_frame
					await settled
					# Two frames after a pulse: the arm is out, the recoil has not pulled it back yet.
					if i > 12 and is_equal_approx(snappedf(float(combat.get("_fire_cd")), 0.0001), snappedf(GritConfig.petrel_num("petrel_pulse_interval_s", 0.2) - 1.0 / 60.0, 0.0001)):
						var right: bool = combat.is_right_hand()
						hands[right] = true
						var side: String = "r" if right else "l"
						var forearm: Vector3 = _bone("hand_" + side) - _bone("lowerarm_" + side)
						var arm: float = rad_to_deg(forearm.angle_to(_hero.get_aim_direction()))
						worst_arm = maxf(worst_arm, arm)
						line += " %s arm_off=%.0f" % [side, arm]
						await _shot("aim_%s_pulse_%s" % [key, side])
				Input.action_release("fire_repulsor")
				_check(hands.size() == 2, "%s: both palms take turns" % key, line)
				if key == "boost":
					var jet: Node3D = (_hero.get_animator().get("_boot_jets") as Array)[0] as Node3D
					var push: float = jet.global_basis.y.normalized().dot(_hero.velocity.normalized())
					_check(push > 0.75, "boost: the boot jets burn backwards", "%.2f" % push)
				_check(worst_arm < 16.0, "%s: the arm points where the pulse goes" % key, "worst %.1f degrees" % worst_arm)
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
			foe.global_position = Vector3(0, 70, 65 if action == "fire_missiles" else 55)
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
	var flames: Array = _hero.get_animator().get("_boot_jets")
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
	for from: String in ["flight", "guided fall", "jump"]:
		await _reset(Vector3(0, 30, 0), CRUISE if from == "flight" else GameTypes.MovementState.GROUNDED)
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
	# No heat, so nothing ever ices up.
	_hero.debug_set_heat(100.0)
	await _frames(3)
	_check(_hero.get_movement_state() == CRUISE and _hero.get_heat() <= 0.0, "he cannot overheat", _say())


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
	# What must never crash: the smash, a drop out of the plane.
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
	_check(is_equal_approx(_hero.get_hp(), hp), "no crash cost any health", "%.0f of %.0f" % [_hero.get_hp(), hp])
	_wall.queue_free()


# --- Arms ----------------------------------------------------------------------------------------

const DECK: Vector3 = Vector3(0, 40, 120)


## A foe who only stands there, `ahead` metres in front of a hovering hero.
func _foe(offset: Vector3, hp: float = 1000.0) -> EnemyBase:
	var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
	var foe: EnemyBase = director.spawn_enemy(DECK + offset, GameTypes.BiomeType.SUNLIT_WILDS, GameTypes.EnemyGimmickType.STANDARD)
	foe.set_physics_process(false)
	foe.global_position = DECK + offset
	foe.reset_physics_interpolation()
	foe.set_max_hp(hp)
	foe.set_modifiers(0.0, 0.0, 0.0)
	return foe


func _arms() -> PetrelCombat:
	return _hero.get_combat() as PetrelCombat


func _hover() -> void:
	_world.clear_all_enemies()
	for old: Node in get_tree().get_nodes_in_group("hero_projectiles"):
		old.queue_free()
	await _reset(DECK, GameTypes.MovementState.HOVER)
	await _frames(4)


func _check_energy() -> void:
	var combat: PetrelCombat = _arms()
	await _hover()
	Input.action_press("jet_boost")
	await _frames(20)
	var full: float = combat.energy
	await _frames(60)
	var drain: float = full - combat.energy
	_check(drain > 7.5 and drain < 10.5, "boost drains 8 to 10 energy a second", "%.1f" % drain)
	combat.energy = 1.0
	await _frames(25)
	_check(_hero.is_flying() and _hero.get_movement_state() != GameTypes.MovementState.FLIGHT_BOOST, "an empty bar drops him to cruise, not out of the sky", _say())
	await _until(func() -> bool: return combat.energy >= 12.0, 3.0)
	await _frames(6)
	_check(_hero.get_movement_state() == GameTypes.MovementState.FLIGHT_BOOST, "and the boost comes back by itself", "energy %.0f %s" % [combat.energy, _say()])
	Input.action_release("jet_boost")
	await _until(func() -> bool: return _hero.get_movement_state() != GameTypes.MovementState.FLIGHT_BOOST, 1.0)
	combat.energy = 20.0
	combat.set("_rest", 0.0)
	await _frames(60)
	_check(combat.energy > 34.0, "the bar refills when nothing is spent", "%.0f after a second" % combat.energy)


func _check_pulses() -> void:
	var combat: PetrelCombat = _arms()
	await _hover()
	var foe: EnemyBase = _foe(Vector3(0, 0, -25))
	await _frames(3)
	_look(Fx.center(foe))
	await _frames(2)
	var before: float = combat.energy
	Input.action_press("fire_repulsor")
	for i: int in 60:
		_look(Fx.center(foe))
		await get_tree().physics_frame
	Input.action_release("fire_repulsor")
	var used: float = before - combat.energy
	var dealt: float = 1000.0 - foe.get_hp()
	_check(dealt > 55.0 and dealt < 200.0 and used > 24.0 and used < 36.0, "LMB held: five pulses a second", "%.0f damage for %.0f energy" % [dealt, used])
	combat.energy = 2.0
	var hp: float = foe.get_hp()
	combat.fire_pulse()
	_check(is_equal_approx(hp, foe.get_hp()) and is_equal_approx(combat.energy, 2.0), "an empty bar only clicks")


func _count_rockets() -> int:
	return get_tree().get_nodes_in_group("hero_projectiles").size()


func _check_salvo() -> void:
	var combat: PetrelCombat = _arms()
	await _hover()
	var foes: Array[EnemyBase] = [_foe(Vector3(-6, 0, -45), 4000.0), _foe(Vector3(6, 2, -48), 4000.0)]
	await _frames(3)
	_look(DECK + Vector3(0, 1.5, -45))
	await _frames(2)
	var before: float = combat.energy
	await _tap("fire_missiles")
	var cost: float = before - combat.energy
	var most: int = 0
	var open: float = 0.0
	for i: int in 40:
		await get_tree().physics_frame
		most = maxi(most, _count_rockets())
		open = maxf(open, (_hero.get_animator() as PetrelAnimator).hatch_openness())
		if i == 9 or i == 16:
			await _shot("salvo_%d" % i)
	_check(most == 4 and is_equal_approx(snappedf(cost, 0.1), 16.0) and open > 0.9, "RMB tap: the hatches open, four missiles", "%d missiles, %.0f energy, lids %.2f" % [most, cost, open])
	await _until(func() -> bool: return _count_rockets() == 0, 4.0)
	_check(foes[0].get_hp() < 4000.0 and foes[1].get_hp() < 4000.0, "they find both foes", "%.0f and %.0f" % [foes[0].get_hp(), foes[1].get_hp()])
	before = combat.energy
	combat.set("_salvo_cd", 1.0)
	_check(not combat.fire_salvo(false) and combat.energy >= before, "no second salvo while it reloads")
	_ready_arms()
	Input.action_press("fire_missiles")
	await _frames(70)
	var locks: int = (combat.get("_locks") as Array).size()
	Input.action_release("fire_missiles")
	most = 0
	for i: int in 45:
		await get_tree().physics_frame
		most = maxi(most, _count_rockets())
	_check(locks >= 2 and most == 6, "RMB held: locks first, then six", "%d locks, %d missiles" % [locks, most])
	# Nobody there: they fly to the crosshair, and end in a bang on their own.
	await _hover()
	_look(DECK + Vector3(0, 60, -60))
	await _tap("fire_missiles")
	await _frames(30)
	var flying: int = _count_rockets()
	var gone: bool = await _until(func() -> bool: return _count_rockets() == 0, 4.5)
	_check(flying == 4 and gone, "without a foe they still fly, and time out", "%d" % flying)
	# A rock in between takes the hit.
	await _hover()
	var behind: EnemyBase = _foe(Vector3(0, 0, -40))
	var slab: StaticBody3D = StaticBody3D.new()
	slab.collision_layer = 1
	slab.add_child(Fx.box_collider(Vector3(60, 60, 2)))
	add_child(slab)
	slab.global_position = DECK + Vector3(0, 0, -20)
	await _frames(3)
	combat.call("_rpc_salvo", [behind.get_path(), behind.get_path()] as Array[NodePath], Fx.center(behind), Vector3.FORWARD)
	await _frames(20)
	await _until(func() -> bool: return _count_rockets() == 0, 4.0)
	_check(is_equal_approx(behind.get_hp(), 1000.0), "a wall in the way stops them", "%.0f" % behind.get_hp())
	slab.queue_free()


func _check_nova() -> void:
	var combat: PetrelCombat = _arms()
	await _hover()
	var close: EnemyBase = _foe(Vector3(5, 0, -5))
	var far: EnemyBase = _foe(Vector3(0, 0, -19))
	await _frames(3)
	var before: float = combat.energy
	combat.shield = 0.0
	await _tap("special_q")
	var spent: float = before - combat.energy
	var early: float = close.get_hp()
	_check(combat.is_charging_nova() and early > 950.0, "Q charges first", "charging %s, hp %.0f, cooldown %.2f" % [combat.is_charging_nova(), early, combat.get_cooldown("q")])
	await _shot("nova_charge")
	await _until(func() -> bool: return not combat.is_charging_nova(), 1.0)
	await _frames(4)
	await _shot("nova_burst")
	_check(close.get_hp() < 1000.0 and is_equal_approx(far.get_hp(), 1000.0), "the Nova hits what is close and only that", "%.0f / %.0f" % [close.get_hp(), far.get_hp()])
	var raw_cd: float = float(combat.cooldowns.get("q", 0.0))
	var start_e: float = GritConfig.petrel_num("petrel_refocuser_start_energy", 100.0)
	var dur_s: float = GritConfig.petrel_num("petrel_refocuser_duration_s", 8.0)
	_check(spent > 27.0 and spent < 29.5 and combat.shield <= 0.0 and combat.is_refocuser_active() and combat.energy >= start_e - 1.5 and combat.get_refocuser_left() > dur_s - 1.0 and raw_cd <= 0.05,
		"28 energy cast, bar refilled on deploy, 8 s mode timer, Q cooldown starts when the mode folds, no shield",
		"%.1f cast energy, %.0f now, mode left %.1f, raw cd %.2f" % [spent, combat.energy, combat.get_refocuser_left(), raw_cd])


func _check_unibooster() -> void:
	var combat: PetrelCombat = _arms()
	var rig: PetrelAnimator = _hero.get_animator() as PetrelAnimator
	await _hover()
	var row: Array[EnemyBase] = [_foe(Vector3(0, 0, -60), 900.0), _foe(Vector3(7, 0, -190), 4000.0)]
	await _frames(3)
	_look(DECK + Vector3(0, 1.0, -60))
	await _frames(2)
	var start: Vector3 = _hero.global_position
	var full: float = combat.energy
	await _tap("special_e")
	_check(full - combat.energy < 1.0, "lighting it costs nothing at once")
	_check(combat.get_ram_stage() == PetrelCombat.Ram.ARM and is_equal_approx(snappedf(combat.damage_taken_mult(), 0.01), 0.85), "E closes the ring", "x%.2f" % combat.damage_taken_mult())
	await _frames(10)
	await _shot("unibooster_arm")
	await _until(func() -> bool: return combat.get_ram_stage() == PetrelCombat.Ram.RUN, 1.0)
	_check(rig.get_ring().is_visible_in_tree(), "the ring is on him")
	# He fights on: pulses and a salvo, out of the same bar.
	var far: EnemyBase = row[1]
	var bar: float = combat.energy
	var sharp: bool = false
	var top: float = 0.0
	Input.action_press("fire_repulsor")
	for i: int in 70:
		_look(Fx.center(far) if i > 30 else DECK + Vector3(0, 1.0, -60))
		await get_tree().physics_frame
		sharp = sharp or rig.is_lance_out()
		top = maxf(top, _hero.velocity.length())
		if i == 22:
			await _shot("unibooster_fight")
		if i == 40:
			Input.action_release("fire_repulsor")
			await _tap("fire_missiles")
			await _shot("unibooster_salvo")
	Input.action_release("fire_repulsor")
	_check(combat.get_ram_stage() == PetrelCombat.Ram.RUN and bar - combat.energy > 25.0, "he shoots while he rides, and pays for both", "%.0f energy in a second" % (bar - combat.energy))
	_check(row[0].get_hp() < 900.0 and row[0].get_hp() > 0.0 and not sharp, "without a titan: no point, a raider in the way is only knocked aside", "%.0f of 900" % row[0].get_hp())
	_check(top > 78.0 and _hero.global_position.distance_to(start) > 60.0, "fast and far", "%.0f m/s, %.0f m" % [top, _hero.global_position.distance_to(start)])
	combat.energy = 1.0
	await _until(func() -> bool: return combat.get_ram_stage() == PetrelCombat.Ram.OFF, 2.0)
	await _frames(3)
	_check(combat.get_cooldown("e") > 1.0 and is_equal_approx(combat.damage_taken_mult(), 1.0) and _hero.collision_mask == 11 and _hero.is_flying() and _hero.velocity.length() > 20.0, "an empty bar ends it softly, and everything is put back", "mask %d %s" % [_hero.collision_mask, _say()])
	# E again ends it early. Until then it burns about twice what a boost does.
	await _hover()
	await _tap("special_e")
	await _until(func() -> bool: return combat.get_ram_stage() == PetrelCombat.Ram.RUN, 1.0)
	bar = combat.energy
	await _frames(60)
	_check(bar - combat.energy > 16.0 and bar - combat.energy < 22.0, "it burns 19 a second", "%.1f" % (bar - combat.energy))
	await _tap("special_e")
	_check(combat.get_ram_stage() == PetrelCombat.Ram.OFF, "E again ends it")
	# Rock ends it, and it is no crash.
	await _hover()
	var slab: StaticBody3D = StaticBody3D.new()
	slab.collision_layer = 1
	slab.add_child(Fx.box_collider(Vector3(60, 60, 2)))
	add_child(slab)
	slab.global_position = DECK + Vector3(0, 0, -25)
	await _frames(3)
	_look(DECK + Vector3(0, 1.0, -60))
	await _tap("special_e")
	await _until(func() -> bool: return combat.get_ram_stage() == PetrelCombat.Ram.RUN, 1.0)
	await _until(func() -> bool: return combat.get_ram_stage() == PetrelCombat.Ram.OFF, 2.0)
	await _frames(20)
	_check(_hero.global_position.z > slab.global_position.z and _hero.get_movement_state() != RAGDOLL, "rock ends it, and it is no crash", _say())
	slab.queue_free()
	# A titan: a few bites under the cap, then the one blast.
	await _hover()
	var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
	director.summon_boss(&"ASHEN_COLOSSUS", Vector3(0, 0, -40))
	await _frames(240)
	var boss: BossBase = director.get_boss()
	# In his intro nothing hurts him.
	await _until(func() -> bool: return boss == null or int(boss.get("_phase")) == GameTypes.BossPhase.PHASE_1_ARMORED_MARCH, 20.0)
	if boss == null:
		_check(false, "a titan to drill")
		return
	var health: float = _titan_health(boss)
	var mid: Vector3 = Fx.center(boss)
	_hero.global_position = mid + Vector3(0, 0, 75)
	_hero.reset_physics_interpolation()
	_ready_arms()
	await _frames(2)
	_look(mid)
	await _tap("special_e")
	await _until(func() -> bool: return combat.get_ram_stage() == PetrelCombat.Ram.RUN, 1.0)
	var blunt: bool = not rig.is_lance_out()
	var struck: bool = await _until(func() -> bool:
		_look(mid)
		return combat.get_ram_stage() == PetrelCombat.Ram.STRIKE, 2.5)
	await _frames(5)
	await _shot("unibooster_point")
	_check(blunt and struck and rig.is_lance_out() and is_equal_approx(snappedf(combat.damage_taken_mult(), 0.01), 0.6), "the point forms just before he hits the titan", "x%.2f" % combat.damage_taken_mult())
	var drilled: bool = await _until(func() -> bool:
		_look(mid)
		return combat.get_ram_stage() == PetrelCombat.Ram.DRILL, 2.5)
	await _frames(8)
	await _shot("unibooster_drill")
	await _until(func() -> bool: return combat.get_ram_stage() == PetrelCombat.Ram.OFF, 2.0)
	await _frames(3)
	var dealt: float = float(combat.get("_drill_dealt"))
	_check(drilled and dealt > 200.0 and dealt <= GritConfig.petrel_num("petrel_ram_drill_cap", 290.0) + 0.5 and health - _titan_health(boss) > 200.0, "a titan is drilled, under the cap", "%.0f drilled, titan lost %.0f" % [dealt, health - _titan_health(boss)])
	await _shot("unibooster_boom")
	await _frames(40)
	_check(not rig.is_lance_out() and combat.get_ram_stage() == PetrelCombat.Ram.OFF, "and goes out again after")
	var shred: float = boss.get_armor_shred() if boss.has_method("get_armor_shred") else -1.0
	_check(shred > 0.2 and shred <= 0.3, "its armour softens", "%.2f" % shred)
	boss.queue_free()
	await _frames(10)


## Flesh and plates together.
func _titan_health(boss: BossBase) -> float:
	var sum: float = boss.get_hp()
	for plate: float in boss.get("_plate_hp"):
		sum += maxf(0.0, plate)
	return sum


func _check_unibeam() -> void:
	var combat: PetrelCombat = _arms()
	await _hover()
	var foe: EnemyBase = _foe(Vector3(0, 0, -30), 5000.0)
	await _frames(3)
	_look(Fx.center(foe))
	await _frames(2)
	combat.set_beam_charge(1.0)
	await _tap("ultimate_x")
	_check(combat.is_channelling() and is_equal_approx(foe.get_hp(), 5000.0), "X opens the chest first")
	await _frames(20)
	await _shot("unibeam_charge")
	await _until(func() -> bool:
		_look(Fx.center(foe))
		return foe.get_hp() < 5000.0, 2.2)
	var before: float = foe.get_hp()
	for i: int in 60:
		_look(Fx.center(foe))
		await get_tree().physics_frame
		if i == 30:
			await _shot("unibeam")
	_check(before - foe.get_hp() >= 610.0, "at least 620 a second", "%.0f" % (before - foe.get_hp()))
	_check(foe.get_armor_shred() > 0.2 and foe.get_armor_shred() <= 0.3, "shred stays under the shared cap", "%.2f" % foe.get_armor_shred())
	await _until(func() -> bool: return not combat.is_channelling(), 4.0)
	await _frames(3)
	_check(combat.get_beam_foe() == null, "the beam lets go of its foe")
	_check(int(combat.get("_beam_stage")) == 0 and is_equal_approx(Engine.time_scale, 1.0), "it dies away and the clock never stopped")
	# Aimed beside a weak one, with a strong one a bit further off: it swings over to the strong one and stays on it.
	await _hover()
	var weak: EnemyBase = _foe(Vector3(-4, 0, -40), 300.0)
	var strong: EnemyBase = _foe(Vector3(6, 2, -45), 4000.0)
	await _frames(3)
	_look(DECK + Vector3(-2, 1.0, -42))
	combat.set_beam_charge(1.0)
	await _tap("ultimate_x")
	await _until(func() -> bool: return int(combat.get("_beam_stage")) == 2, 1.5)
	await _frames(12)
	before = strong.get_hp()
	for i: int in 60:
		# It walks sideways, he does nothing.
		strong.global_position.x += 3.0 / 60.0
		await get_tree().physics_frame
		if i == 20:
			await _shot("unibeam_hold")
	_check(combat.get_beam_foe() == strong and before - strong.get_hp() > 610.0, "the beam finds the strongest and does not miss it", "%.0f in a second, weak one %s" % [before - strong.get_hp(), str(weak.get_hp() if is_instance_valid(weak) else 0.0)])
	combat.cancel_channel()
	_world.clear_all_enemies()


# --- Q mode: Arc Refocuser -----------------------------------------------------------------------

func _refocuser_up(combat: PetrelCombat, seconds: float = 1.5) -> bool:
	await _tap("special_q")
	return await _until(func() -> bool: return combat.is_refocuser_active(), seconds)


func _check_refocuser() -> void:
	var combat: PetrelCombat = _arms()
	var anim: PetrelAnimator = _hero.get_animator() as PetrelAnimator
	GritConfig.set_override("petrel.petrel_pulse_knockback", 0.0)
	# Halyard's blaster adds its own damage to nearby dummies; stand him down while measuring ours.
	var companion: Node = get_tree().get_first_node_in_group("jarvis_wingman")
	var companion_on: bool = companion != null and bool(companion.call("is_active"))
	if companion != null:
		companion.set("_active", false)
		companion.set_physics_process(false)
	var dur_t: float = GritConfig.petrel_num("petrel_refocuser_duration_s", 8.0)
	var cd_t: float = GritConfig.petrel_num("petrel_refocuser_cooldown_s", 8.0)
	var move_t: float = GritConfig.petrel_num("petrel_refocuser_move_mult", 0.55)
	var pulse_cost_t: float = GritConfig.petrel_num("petrel_refocuser_pulse_cost", 8.0)
	var dmg_mult_t: float = GritConfig.petrel_num("petrel_refocuser_pulse_damage_mult", 1.6)
	var int_mult_t: float = GritConfig.petrel_num("petrel_refocuser_pulse_interval_mult", 0.8)
	var blade_mult_t: float = GritConfig.petrel_num("petrel_refocuser_blade_damage_mult", 0.5)
	var start_e_t: float = GritConfig.petrel_num("petrel_refocuser_start_energy", 100.0)
	var min_e_t: float = GritConfig.petrel_num("petrel_refocuser_min_energy", 20.0)
	var nova_cost_t: float = GritConfig.petrel_num("petrel_nova_energy_cost", 28.0)
	var base_int_t: float = GritConfig.petrel_num("petrel_pulse_interval_s", 0.2)
	var base_cost_t: float = GritConfig.petrel_num("petrel_pulse_energy_cost", 5.5)

	# 1) Cast: the same radial Nova burst costs 28 energy, then deploying fills the bar to start energy for 8 s.
	await _hover()
	_ready_arms()
	combat.energy = 100.0
	var before: float = combat.energy
	await _tap("special_q")
	var charging: bool = combat.is_charging_nova()
	var spent_cast: float = before - combat.energy
	await _until(func() -> bool: return not combat.is_charging_nova(), 1.2)
	await _frames(3)
	var deployed: bool = combat.is_refocuser_active()
	var left0: float = combat.get_refocuser_left()
	var energy_now: float = combat.energy
	await _shot("refocuser_cast")
	_check(charging and deployed and left0 > dur_t - 1.0 and left0 <= dur_t + 0.05, "Q casts and deploys the Refocuser for its duration", "charging %s active %s left %.1f of %.1f" % [charging, deployed, left0, dur_t])
	_check(spent_cast > nova_cost_t - 0.6 and spent_cast < nova_cost_t + 1.6, "the Refocuser cast spends the Nova's energy", "%.1f of %.1f" % [spent_cast, nova_cost_t])
	_check(energy_now >= start_e_t - 1.5, "deploying fills the bar to start energy", "%.1f (start %.0f)" % [energy_now, start_e_t])
	_check(float(combat.cooldowns.get("q", 0.0)) <= 0.05 and combat.get_cooldown("q") > dur_t * 0.8, "the Q cooldown does not run during the mode", "raw cd %.2f, shown %.1f" % [float(combat.cooldowns.get("q", 0.0)), combat.get_cooldown("q")])

	# 1b) Casting on a nearly empty bar still deploys, fills the bar and does not fold at once.
	await _hover()
	_ready_arms()
	combat.energy = 30.0
	await _frames(1)
	await _tap("special_q")
	var low_charging: bool = combat.is_charging_nova()
	var low_charge_energy: float = combat.energy
	await _until(func() -> bool: return not combat.is_charging_nova(), 1.2)
	await _frames(3)
	var low_active: bool = combat.is_refocuser_active()
	var low_energy: float = combat.energy
	await _frames(12)
	_check(low_charging and low_active and combat.is_refocuser_active() and low_energy >= start_e_t - 2.0 and combat.get_refocuser_left() > dur_t - 1.0,
		"casting with only 30 energy still deploys, fills the bar and does not fold at once",
		"charge energy %.1f, active %s, energy %.1f -> %.1f, left %.1f" % [low_charge_energy, low_active, low_energy, combat.energy, combat.get_refocuser_left()])

	# 2) Q again folds it: no second Nova, no Nova energy, and the cooldown begins at the end.
	await _hover()
	_ready_arms()
	await _refocuser_up(combat, 1.5)
	_world.clear_all_enemies()
	var near: EnemyBase = _foe(DECK + Vector3(4, 0, -4), 2000.0)
	await _frames(2)
	var hp0: float = near.get_hp()
	var e0: float = combat.energy
	var left_before: float = combat.get_refocuser_left()
	await _tap("special_q")
	var folded: bool = not combat.is_refocuser_active()
	var nova_again: bool = combat.is_charging_nova()
	var cd_end: float = combat.get_cooldown("q")
	_check(folded and not nova_again and is_equal_approx(near.get_hp(), hp0) and e0 - combat.energy < 1.0, "Q again folds the Refocuser with no second Nova", "active %s charging %s foe %.0f energy %.2f" % [combat.is_refocuser_active(), nova_again, near.get_hp(), e0 - combat.energy])
	_check(cd_end > cd_t * 0.8 and cd_end <= cd_t + 0.1, "the Q cooldown starts when the mode ends", "%.1f after folding with %.1f s left" % [cd_end, left_before])
	_world.clear_all_enemies()

	# 3) Ground speed is move_mult of normal while deployed, and boost is locked.
	await _reset(Vector3(0, 0.3, 0))
	await _frames(16)
	Input.action_press("move_forward")
	await _frames(55)
	var base_ground: float = _hero.velocity.length()
	Input.action_release("move_forward")
	await _frames(3)
	_ready_arms()
	await _refocuser_up(combat, 1.5)
	_hero.velocity = Vector3.ZERO
	await _frames(2)
	Input.action_press("move_forward")
	await _frames(55)
	var mode_ground: float = _hero.velocity.length()
	Input.action_release("move_forward")
	var ground_ratio: float = mode_ground / maxf(base_ground, 0.01)
	_check(absf(ground_ratio - move_t) < 0.06, "ground speed in the mode is the move multiplier", "%.1f / %.1f = %.2f (x%.2f)" % [mode_ground, base_ground, ground_ratio, move_t])
	_check(not combat.can_boost(), "boost is locked while the Refocuser is out")
	await _frames(3)

	# 4) Air speed too.
	await _reset(Vector3(0, 90, 200), CRUISE)
	Input.action_press("move_forward")
	await _frames(85)
	var base_air: float = Vector2(_hero.velocity.x, _hero.velocity.z).length()
	Input.action_release("move_forward")
	await _frames(2)
	_ready_arms()
	await _refocuser_up(combat, 1.5)
	Input.action_press("move_forward")
	await _frames(85)
	var mode_air: float = Vector2(_hero.velocity.x, _hero.velocity.z).length()
	Input.action_release("move_forward")
	var air_ratio: float = mode_air / maxf(base_air, 0.01)
	_check(absf(air_ratio - move_t) < 0.06, "air speed in the mode is the move multiplier", "%.1f / %.1f = %.2f (x%.2f)" % [mode_air, base_air, air_ratio, move_t])

	# 5) Baseline normal pulse on one dummy, then overcharged pulse: one trigger = main 1.6x + two blade rays 0.5x.
	await _hover()
	var base_foe: EnemyBase = _foe(Vector3(0, 0, -25), 4000.0)
	await _frames(3)
	_look(Fx.center(base_foe))
	await _frames(3)
	_ready_arms()
	var nb: float = combat.energy
	var nh: float = base_foe.get_hp()
	Input.action_press("fire_repulsor")
	await _frames(1)
	Input.action_release("fire_repulsor")
	await _frames(3)
	var norm_cost: float = nb - combat.energy
	var norm_dmg: float = nh - base_foe.get_hp()
	_check(norm_cost > base_cost_t - 0.3 and norm_cost < base_cost_t + 0.3 and norm_dmg > 20.0 and norm_dmg < 40.0, "baseline pulse: base cost for one palm hit", "%.1f energy, %.1f damage" % [norm_cost, norm_dmg])

	await _hover()
	_ready_arms()
	await _refocuser_up(combat, 1.5)
	await _frames(25)
	var row: Array[EnemyBase] = [_foe(Vector3(-2.7, 0, -25), 4000.0), _foe(Vector3(0, 0, -25), 4000.0), _foe(Vector3(2.7, 0, -25), 4000.0)]
	var center: EnemyBase = row[1]
	await _frames(3)
	_look(Fx.center(center))
	await _frames(3)
	combat.energy = 100.0
	await _frames(2)
	_look(Fx.center(center))
	await _frames(2)
	var e_before: float = combat.energy
	var c_before: float = center.get_hp()
	var l_before: float = row[0].get_hp()
	var r_before: float = row[2].get_hp()
	combat.fire_pulse()
	var pulse_cost: float = e_before - combat.energy
	await _frames(3)
	var main_dmg: float = c_before - center.get_hp()
	var left_dmg: float = l_before - row[0].get_hp()
	var right_dmg: float = r_before - row[2].get_hp()
	_check(absf(pulse_cost - pulse_cost_t) < 0.05, "one overcharged trigger (three rays) costs one pulse", "%.2f energy of %.1f" % [pulse_cost, pulse_cost_t])
	_check(main_dmg > norm_dmg * (dmg_mult_t - 0.12) and main_dmg < norm_dmg * (dmg_mult_t + 0.12) and left_dmg > main_dmg * (blade_mult_t - 0.08) and left_dmg < main_dmg * (blade_mult_t + 0.08) and right_dmg > main_dmg * (blade_mult_t - 0.08) and right_dmg < main_dmg * (blade_mult_t + 0.08),
		"overcharged pulse: main palm ray x1.6 plus two blade rays at x0.5 hit their dummies",
		"main %.1f (normal %.1f), blades %.1f left + %.1f right" % [main_dmg, norm_dmg, left_dmg, right_dmg])

	# 6) Cadence: holding LMB fires at base interval x interval mult and each shot deals the same main + blades.
	await _frames(14)
	_look(Fx.center(center))
	combat.energy = 100.0
	await _frames(1)
	var center_hold: float = center.get_hp()
	var l_hold: float = row[0].get_hp()
	var r_hold: float = row[2].get_hp()
	Input.action_press("fire_repulsor")
	var last_energy: float = combat.energy
	var shot_frames: Array[int] = []
	for f: int in 55:
		_look(Fx.center(center))
		await get_tree().physics_frame
		var now_energy: float = combat.energy
		if last_energy - now_energy > 4.0:
			shot_frames.append(f)
		last_energy = now_energy
	Input.action_release("fire_repulsor")
	await _frames(3)
	var shots_n: int = shot_frames.size()
	var avg_gap: float = 0.0
	if shots_n >= 2:
		avg_gap = float(shot_frames[shots_n - 1] - shot_frames[0]) / float(shots_n - 1) / 60.0
	var expected_gap: float = base_int_t * int_mult_t
	var hold_main: float = (center_hold - center.get_hp()) / float(maxi(1, shots_n))
	var hold_left: float = (l_hold - row[0].get_hp()) / float(maxi(1, shots_n))
	var hold_right: float = (r_hold - row[2].get_hp()) / float(maxi(1, shots_n))
	_check(shots_n >= 6 and avg_gap > expected_gap - 0.02 and avg_gap < expected_gap + 0.03, "overcharged pulses fire at the shorter interval", "%d shots, %.3f s apart (target %.3f)" % [shots_n, avg_gap, expected_gap])
	_check(hold_main > main_dmg * 0.85 and hold_main < main_dmg * 1.15 and hold_left > main_dmg * (blade_mult_t - 0.08) and hold_left < main_dmg * (blade_mult_t + 0.08) and hold_right > main_dmg * (blade_mult_t - 0.08) and hold_right < main_dmg * (blade_mult_t + 0.08),
		"every overcharged shot keeps the main + blade damage", "%.1f main, %.1f + %.1f blades per shot" % [hold_main, hold_left, hold_right])
	var mode_gap: float = avg_gap

	# 6b) Holding LMB from a fresh deploy: the feed still cannot pay for the fire, so it folds on energy after 2.0-3.5 s.
	await _hover()
	_ready_arms()
	await _refocuser_up(combat, 1.5)
	await _frames(2)
	combat.energy = start_e_t
	var hold_start_ms: int = Time.get_ticks_msec()
	Input.action_press("fire_repulsor")
	var hold_folded: bool = await _until(func() -> bool: return not combat.is_refocuser_active(), 5.0)
	var hold_lasted: float = float(Time.get_ticks_msec() - hold_start_ms) / 1000.0
	Input.action_release("fire_repulsor")
	var hold_cd: float = combat.get_cooldown("q")
	_check(hold_folded and hold_lasted >= 2.0 and hold_lasted <= 3.5 and hold_cd > cd_t * 0.7,
		"holding LMB from a fresh deploy keeps the mode for 2.0 to 3.5 s before folding on energy",
		"folded after %.2f s, energy %.1f, cd %.1f" % [hold_lasted, combat.energy, hold_cd])

	# 7) E folds the mode and its Q cooldown starts at the end.
	await _hover()
	_ready_arms()
	await _refocuser_up(combat, 1.5)
	await _frames(2)
	combat.cooldowns["e"] = 0.0
	combat.energy = 100.0
	await _tap("special_e")
	var e_cd: float = combat.get_cooldown("q")
	_check(not combat.is_refocuser_active() and e_cd > cd_t * 0.8 and e_cd <= cd_t + 0.1, "E folds the Refocuser and starts its cooldown", "active %s cd %.1f ram %d" % [combat.is_refocuser_active(), e_cd, combat.get_ram_stage()])
	combat.cancel_ram()

	# 8) X folds the mode.
	await _hover()
	_ready_arms()
	await _refocuser_up(combat, 1.5)
	await _frames(2)
	combat.set_beam_charge(1.0)
	combat.set("_ult_cd", 0.0)
	await _tap("ultimate_x")
	_check(not combat.is_refocuser_active() and combat.get_cooldown("q") > cd_t * 0.8, "X folds the Refocuser", "active %s cd %.1f channelling %s" % [combat.is_refocuser_active(), combat.get_cooldown("q"), combat.is_channelling()])
	combat.cancel_channel()

	# 9) Low energy folds it.
	await _hover()
	_ready_arms()
	await _refocuser_up(combat, 1.5)
	await _frames(2)
	combat.energy = min_e_t - 2.0
	await _frames(4)
	_check(not combat.is_refocuser_active() and combat.get_cooldown("q") > cd_t * 0.8, "energy under the minimum folds the Refocuser", "active %s energy %.1f cd %.1f (min %.0f)" % [combat.is_refocuser_active(), combat.energy, combat.get_cooldown("q"), min_e_t])

	# 10) A stun folds it.
	await _hover()
	_ready_arms()
	await _refocuser_up(combat, 1.5)
	await _frames(2)
	combat.energy = 100.0
	_hero.set("_stagger_left", 0.5)
	await _frames(3)
	_check(not combat.is_refocuser_active() and combat.get_cooldown("q") > cd_t * 0.8, "a stun folds the Refocuser", "active %s stagger %.2f" % [combat.is_refocuser_active(), float(_hero.get("_stagger_left"))])
	_hero.set("_stagger_left", 0.0)

	# 11) The timer runs out by itself after the full duration, not on energy, and the cooldown starts then.
	await _hover()
	_ready_arms()
	combat.energy = 100.0
	await _tap("special_q")
	await _until(func() -> bool: return combat.is_refocuser_active(), 1.5)
	var deployed_ms: int = Time.get_ticks_msec()
	var timed_out: bool = await _until(func() -> bool: return not combat.is_refocuser_active(), dur_t + 1.2)
	var lasted: float = float(Time.get_ticks_msec() - deployed_ms) / 1000.0
	var t_cd: float = combat.get_cooldown("q")
	_check(timed_out and lasted > dur_t - 0.4 and lasted < dur_t + 0.4 and t_cd > cd_t * 0.8 and combat.energy > start_e_t - 2.0,
		"not firing keeps the mode alive the full duration, then its cooldown starts at the end",
		"lasted %.2f s of %.1f, cd %.2f, energy %.0f" % [lasted, dur_t, t_cd, combat.energy])

	# 12) After the mode a normal pulse is exactly what it was: base cost, base interval, base damage.
	await _hover()
	var one: EnemyBase = _foe(Vector3(0, 0, -25), 4000.0)
	await _frames(3)
	_look(Fx.center(one))
	await _frames(3)
	_ready_arms()
	combat.energy = 100.0
	await _frames(1)
	var one_before: float = one.get_hp()
	Input.action_press("fire_repulsor")
	var last_n: float = combat.energy
	var n_frames: Array[int] = []
	for f: int in 60:
		_look(Fx.center(one))
		await get_tree().physics_frame
		var ne: float = combat.energy
		if last_n - ne > 3.0:
			n_frames.append(f)
		last_n = ne
	Input.action_release("fire_repulsor")
	await _frames(3)
	var n_shots: int = n_frames.size()
	var n_gap: float = 0.0
	if n_shots >= 2:
		n_gap = float(n_frames[n_shots - 1] - n_frames[0]) / float(n_shots - 1) / 60.0
	var n_per_dmg: float = (one_before - one.get_hp()) / float(maxi(1, n_shots))
	var n_per_cost: float = (100.0 - combat.energy) / float(maxi(1, n_shots))
	_check(not combat.is_refocuser_active() and n_shots >= 4 and n_gap > base_int_t - 0.02 and n_gap < base_int_t + 0.03 and n_gap > mode_gap * 1.12 and n_per_cost > base_cost_t - 0.5 and n_per_cost < base_cost_t + 0.5 and n_per_dmg > norm_dmg * 0.85 and n_per_dmg < norm_dmg * 1.15,
		"after the mode a normal pulse is unchanged: base cost, interval and damage",
		"%d shots %.3f s apart, %.1f energy and %.1f damage each (mode %.3f s)" % [n_shots, n_gap, n_per_cost, n_per_dmg, mode_gap])

	# 13) Mode visuals: blades out on the animator, still no back ports, all six plates on.
	await _hover()
	_ready_arms()
	await _refocuser_up(combat, 1.5)
	await _frames(20)
	var thr: Dictionary = anim.get_thruster_nodes()
	var plates: HeroPlates = anim.get_node("HeroPlates") as HeroPlates
	var counts: Array[int] = []
	for plate: int in CookedLedger.PLATES:
		counts.append(plates.piece_count(plate))
	var deployed_vis: bool = anim.has_method("is_refocuser_deployed") and bool(anim.call("is_refocuser_deployed"))
	_check(int(thr.get("back_ports", -1)) == 0 and int(thr.get("boots", 0)) == 2 and int(thr.get("palms", 0)) == 2 and counts.size() == 6 and not counts.has(0),
		"Refocuser out: back_ports == 0 and all six plates stay on", "%s plates %s" % [str(thr), str(counts)])
	_check(deployed_vis, "the back blades fan out on the animator while deployed", "deployed %s" % str(deployed_vis))

	# 14) Peer-side copy: the _rpc_refocuser path starts, holds, ends on the end word, and failsafe-times out if lost.
	await _hover()
	_ready_arms()
	var saved_peer: int = _hero.get_peer_id()
	_hero.set("_peer_id", saved_peer + 1)
	await _frames(1)
	combat.call("_rpc_refocuser", true, 2.0)
	await _frames(2)
	var peer_on: bool = combat.is_refocuser_active() and combat.get_refocuser_left() > 1.9
	await _frames(40)
	var peer_still: bool = combat.is_refocuser_active()
	combat.call("_rpc_refocuser", false, 0.0)
	await _frames(2)
	var peer_end: bool = not combat.is_refocuser_active() and combat.get_cooldown("q") > cd_t * 0.8
	combat.cooldowns["q"] = 0.0
	combat.call("_rpc_refocuser", true, 0.5)
	await _frames(2)
	var peer_start_ms: int = Time.get_ticks_msec()
	var peer_failsafe: bool = await _until(func() -> bool: return not combat.is_refocuser_active(), 0.5 + 0.6 + 0.5)
	var peer_lasted: float = float(Time.get_ticks_msec() - peer_start_ms) / 1000.0
	_hero.set("_peer_id", saved_peer)
	await _frames(2)
	_check(peer_on and peer_still and peer_end and peer_failsafe and peer_lasted > 0.9 and peer_lasted < 1.5,
		"peer copy: _rpc_refocuser starts, holds, ends on the end word, and failsafe-times out if it is lost",
		"on %s held %s end %s failsafe %s after %.2f s (left 0.5 + 0.6)" % [peer_on, peer_still, peer_end, peer_failsafe, peer_lasted])

	_world.clear_all_enemies()
	GritConfig.clear_overrides()
	if companion != null:
		companion.set("_active", companion_on)
		companion.set_physics_process(true)


# --- Staged finisher -----------------------------------------------------------------------------

func _check_finisher() -> void:
	var combat: PetrelCombat = _arms()
	_world.clear_all_enemies()
	await _reset(Vector3(0, 0.3, 0))
	await _frames(14)
	var aim: Vector3 = Vector3(sin(_hero.get_facing()), 0.0, cos(_hero.get_facing()))
	var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
	var spot: Vector3 = _hero.global_position + aim * 2.7
	var victim: EnemyBase = director.spawn_enemy(spot, GameTypes.BiomeType.SUNLIT_WILDS, GameTypes.EnemyGimmickType.STANDARD)
	victim.set_physics_process(false)
	victim.global_position = spot
	victim.reset_physics_interpolation()
	victim.set_max_hp(1000.0)
	victim.set_modifiers(0.0, 0.0, 0.0)
	victim.apply_damage({"amount": 930.0, "source_peer_id": _hero.get_peer_id(), "source_tag": "test"})
	await _frames(3)
	_hero.face_aim(0.2)
	_look(Fx.center(victim))
	await _frames(2)
	var windup: float = GameConfig.num("hero_iron_man.combat.execution_windup_s", 0.25)
	var start_ms: int = Time.get_ticks_msec()
	combat.finish()
	var saw_exec: bool = false
	var death_ms: int = -1
	var end_ms: int = -1
	var alive_at_once: bool = is_instance_valid(victim) and not victim.is_dead() and victim.get_hp() > 0.0
	for i: int in 200:
		await get_tree().physics_frame
		var now: int = Time.get_ticks_msec()
		if _hero.get_movement_state() == GameTypes.MovementState.AERIAL_EXECUTION:
			saw_exec = true
		if death_ms < 0 and (not is_instance_valid(victim) or victim.is_dead() or victim.get_hp() <= 0.0):
			death_ms = now
		if saw_exec and _hero.get_movement_state() != GameTypes.MovementState.AERIAL_EXECUTION:
			end_ms = now
			break
	if end_ms < 0:
		end_ms = Time.get_ticks_msec()
	var total_ms: float = float(end_ms - start_ms)
	var death_after_ms: float = float(death_ms - start_ms) if death_ms >= 0 else -1.0
	_check(saw_exec and total_ms >= 1000.0, "the finisher beat lasts at least 1.0 s in the running hero", "%.0f ms" % total_ms)
	_check(alive_at_once and death_ms >= 0 and death_after_ms >= windup * 1000.0 - 60.0, "the finisher kill lands after the wind-up", "dead at %.0f ms, windup %.0f ms" % [death_after_ms, windup * 1000.0])
	await _frames(4)
	await _shot("finisher_settle")
	await _until(func() -> bool: return _hero.get_movement_state() == GameTypes.MovementState.GROUNDED, 2.0)
	_world.clear_all_enemies()


func _find_visor() -> TacticalVisor:
	for node: Node in get_tree().root.find_children("*", "Control", true, false):
		if node is TacticalVisor:
			return node as TacticalVisor
	return null


## Final-pass fixes: balanced speeds, early brake + slow reverse, pulse hit confirm, crash damage and Unibeam charge.
func _check_fixes() -> void:
	var combat: PetrelCombat = _arms()
	var anim: PetrelAnimator = _hero.get_animator() as PetrelAnimator
	# Speed order: E Unibooster > boost > cruise > hover (worst-case tier + suit multipliers), Petrel fastest base flyer.
	var cap: float = GameConfig.num("hero_iron_man.flight_speed_mult_cap", 1.15)
	var kit: HeroKitResource = _hero.get_kit()
	var hover_cap: float = kit.hover_speed * cap
	var cruise_cap: float = GameConfig.num("hero_iron_man.flight_cruise_speed", 27.0) * cap
	var boost_cap: float = kit.boost_speed * cap
	var ram: float = GritConfig.petrel_num("petrel_ram_speed", 82.0)
	_check(ram > boost_cap and boost_cap > cruise_cap and cruise_cap > hover_cap and boost_cap > 48.0,
		"speed order: E > boost > cruise > hover, Petrel still fastest base",
		"E %.0f > boost %.1f > cruise %.1f > hover %.1f" % [ram, boost_cap, cruise_cap, hover_cap])
	# Early brake: crossing the deck at cruise speed with nobody touching the stick brakes while still fast.
	await _reset(DECK + Vector3(0, 0, 40), CRUISE, Vector3(0, 0, -22))
	await _frames(3)
	_check(float(anim.get("_brake")) > 0.15 and anim.get_base_clip() == "petrel_brake_loop",
		"brake pose starts early, while still fast", "brake %.2f clip %s" % [float(anim.get("_brake")), anim.get_base_clip()])
	# S brakes first, then backs off slowly; never a fast reverse.
	await _reset(DECK + Vector3(0, 0, 40), CRUISE, Vector3(0, 0, -22))
	Input.action_press("move_back")
	var saw_reverse: bool = false
	for i: int in 70:
		await get_tree().physics_frame
		if i > 8 and _hero.velocity.z > 2.0:
			saw_reverse = true
	Input.action_release("move_back")
	var back_speed: float = _hero.velocity.length()
	_check(saw_reverse and back_speed <= 16.0 and back_speed > 2.0,
		"S brakes then reverses slowly (no 30 m/s backward flight)", "back %.1f m/s" % back_speed)
	# Boost + S is a pure brake, no reverse.
	await _reset(DECK + Vector3(0, 0, 40), GameTypes.MovementState.FLIGHT_BOOST, Vector3(0, 0, -35))
	Input.action_press("move_back")
	await _frames(45)
	Input.action_release("move_back")
	_check(_hero.velocity.z >= -0.5, "boost + S only brakes, never reverses", "z %.1f" % _hero.velocity.z)
	# Pulse hit confirmation reaches the visor.
	await _hover()
	var foe: EnemyBase = _foe(Vector3(0, 0, -25), 4000.0)
	await _frames(3)
	_look(Fx.center(foe))
	await _frames(2)
	await _tap("fire_repulsor")
	await _frames(4)
	var visor: TacticalVisor = _find_visor()
	_check(visor != null and visor.get_hit_marker() > 0.0 and foe.get_hp() < 4000.0,
		"a pulse hit flashes the visor hit marker", "marker %.2f hp %.0f" % [(visor.get_hit_marker() if visor != null else -1.0), foe.get_hp()])
	# Damage takes the host-authoritative path and hurts him; knock-out camera triggers.
	await _hover()
	_hero.set("_invulnerable_until_ms", 0)
	var hp: float = _hero.get_hp()
	var hp_before: float = hp
	_hero.call("_apply_impact_damage", 20.0, "fall_impact", true)
	await _frames(4)
	_check(_hero.get_hp() < hp_before - 5.0 and _hero.get_movement_state() != RAGDOLL,
		"hard impacts hurt Petrel through the damage path", "hp %.0f -> %.0f" % [hp_before, _hero.get_hp()])
	_hero.call("_kick_knock", 0.8, 0.8)
	await _frames(2)
	_check(_hero.get_camera_rig().get_knocked() > 0.05, "knock-out camera settles in", "%.2f" % _hero.get_camera_rig().get_knocked())
	_hero.repair_full()
	# Unibeam: charged by damage/passive, hard floor, energy no longer matters.
	combat.set_beam_charge(0.0)
	combat.energy = 0.0
	_check(not combat.is_ultimate_ready(), "Unibeam is not ready on an empty charge even with a full bar")
	combat.energy = 100.0
	_check(not combat.is_ultimate_ready(), "Unibeam is not ready at full energy without charge")
	combat.set("_beam_charge_pending", 1.0)
	combat.set("_beam_charge", 0.0)
	await _frames(30)
	var fast_fill: float = combat.get_beam_charge()
	_check(fast_fill > 0.0005 and fast_fill <= 0.01, "Unibeam charge fills but never faster than the 3 minute floor", "%.4f after 0.5 s" % fast_fill)
	combat.set_beam_charge(1.0)
	_check(combat.is_ultimate_ready(), "Unibeam ready at full charge")
	combat.start_beam()
	await _frames(2)
	_check(combat.is_channelling() and combat.get_beam_charge() <= 0.001, "Unibeam spends the whole charge when it starts")
	combat.cancel_channel()
	_world.clear_all_enemies()


## The helmet display follows the fight: brackets, the way a blow came from, and how much of it all the player wants.
func _check_visor() -> void:
	var visor: TacticalVisor = null
	for node: Node in get_tree().root.find_children("*", "Control", true, false):
		if node is TacticalVisor:
			visor = node as TacticalVisor
	_check(visor != null and visor.is_on(), "the tactical visor is up")
	if visor == null:
		return
	await _hover()
	for i: int in 5:
		_foe(Vector3(-12 + 6 * i, 0, -45), 4000.0)
	await _frames(3)
	_look(DECK + Vector3(0, 1.5, -45))
	Input.action_press("fire_missiles")
	await _frames(70)
	var seats: int = visor.get_bracket_count()
	_hero.apply_damage({"amount": 20.0, "source_tag": "enemy", "impulse": Vector3(-3, 0, 0), "hit_position": _hero.global_position})
	await _frames(3)
	await _shot("visor_locks_and_hurt")
	Input.action_release("fire_missiles")
	_check(seats >= 2 and seats <= 4, "a bracket on each locked foe, four at most", "%d" % seats)
	_check(visor.get_hurt_count() == 1, "one arc for one blow", "%d" % visor.get_hurt_count())
	var level: int = HudPrefs.hud_intensity()
	var still: bool = HudPrefs.reduce_motion()
	HudPrefs.set_hud_intensity(HudPrefs.Level.BARE)
	HudPrefs.set_reduce_motion(true)
	await _frames(2)
	_check(HudPrefs.alpha() < 0.5 and HudPrefs.reduce_motion(), "it can be turned down and held still")
	await _shot("visor_bare")
	HudPrefs.set_hud_intensity(level)
	HudPrefs.set_reduce_motion(still)
	_world.clear_all_enemies()

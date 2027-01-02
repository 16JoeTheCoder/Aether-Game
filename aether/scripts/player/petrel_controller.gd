class_name PetrelHero
extends CharacterBody3D

## Playable hero: movement states, health, launches and network snapshots. Weapons live in HeroCombat,
## looks in HeroRigAnimator, death rules in MortalRespawn.

## The local hero lost health. `way` points towards where it came from.
signal hurt_from(way: Vector3, amount: float)

const GRAVITY: float = 24.0
const MODEL_YAW_TO_AIM: float = PI
const RAGDOLL_THRESHOLD: float = 24.0
const RAGDOLL_S: float = 1.1
const BRAKE_COOLDOWN_S: float = 1.2
const LOBBY_HEAL_DELAY_MS: int = 2000
const AIR_STATES: Array[int] = [GameTypes.MovementState.HOVER, GameTypes.MovementState.FLIGHT_CRUISE, GameTypes.MovementState.FLIGHT_BOOST]
## Mark I flies, but slowly and hot. Later Marks open the throttle.
const TIER_SPEED: Array[float] = [0.85, 1.0, 1.10]

var _peer_id: int = 1
var _kit: HeroKitResource
var _state: int = GameTypes.MovementState.GROUNDED
var _state_left: float = 0.0
var _hp: float = 200.0
var _max_hp: float = 200.0
var _mortal: bool = false
var _phase: int = GameTypes.GamePhase.LOBBY_DANGER_ROOM
var _cosmetic: int = 0
var _wear: float = 0.0
var _splatter: float = 0.0
var _critical: bool = false
var _input_enabled: bool = true
var _overlord: bool = false
var _tap_ms: int = -10000
var _brake_cd: float = 0.0
var _invulnerable_until_ms: int = 0
var _last_hit_ms: int = 0
var _facing: float = PI
var _face_aim_left: float = 0.0
var _tether_anchor: Vector3 = Vector3.INF
var _tether_left: float = 0.0
var _weather: int = GameTypes.RiftWeatherType.CLEAR
var _mutators: Array[int] = []
var _zones: Array[String] = []
var _frame: int = 0
var _launch_culprit: int = 0
var _launch_from: Vector3 = Vector3.ZERO
var _launch_points: PackedVector3Array = PackedVector3Array()
var _launch_speed: float = 0.0
var _launch_age: float = 0.0
var _let_go_ms: int = -10000
var _remote: Array = []
var _remote_eliminated: bool = false
var _flight_dust_cd: float = 0.0
var _hit_phase: int = GameTypes.HitPhase.NONE
var _hit_phase_left: float = 0.0
var _hit_dir: Vector3 = Vector3.BACK
var _hit_air_age: float = 0.0
var _hit_immunity_until_ms: int = 0
var _stagger_left: float = 0.0
var _spawn_settle_ticks: int = 0
## Petrel with the thrusters throttled down: a steered, slow fall. Any change of movement state ends it.
var _guided: bool = false
## Seconds left of the roll out of such a fall: the speed along the ground is kept.
var _roll_left: float = 0.0
var _ragdoll_s: float = 0.0
var _fall_peak_down: float = 0.0
var _was_on_floor_prev: bool = true
var _impact_hit_ms: int = 0

## Aboard a plane the place in the cabin counts, not the one in the world.
var _ride: DwarfPlane
var _place: Vector3 = Vector3.ZERO
var _cabin_fall: float = 0.0
var _off_ride_until_ms: int = 0
var _sky_drop: bool = false
var _slapstick: HeroSlapstick
var _camera: HeroCamera
var _animator: HeroRigAnimator
var _combat: HeroCombat
var _respawn: MortalRespawn
var _sensor: Area3D
var _shape: CollisionShape3D
var _debug_wire: MeshInstance3D


func setup(peer_id: int) -> void:
	_peer_id = peer_id


# --- What another hero overrides -----------------------------------------------------------------

func _kit_path() -> String:
	return Identity.HERO_KIT


func _make_animator() -> HeroRigAnimator:
	return PetrelAnimator.new()


func _make_combat() -> HeroCombat:
	return PetrelCombat.new()


func _suit_hp() -> float:
	return GameConfig.num("hero_iron_man.max_hp", 200.0)


## Petrel's own flight rules: guided fall, Ctrl smash, crashes, no Alt. The other heroes share this script without them.
func is_petrel() -> bool:
	return _kit != null and (_kit.hero_id == &"PETREL" or _kit.hero_id == &"IRON_MAN")


## Petrel's flight numbers: grit.json `petrel.petrel_*` wins over game_config.json `hero_iron_man.flight_rules.*`.
func _rule(key: String, fallback: float) -> float:
	return GritConfig.petrel_num("petrel_" + key, GameConfig.num("hero_iron_man.flight_rules." + key, fallback))


## State a hero drops into when a tumble or a stall ends in mid-air.
func _air_state() -> int:
	return GameTypes.MovementState.HOVER


func _ready() -> void:
	add_to_group("heroes")
	add_to_group("damageable")
	collision_layer = 4
	collision_mask = 1 | 2 | 8
	_kit = HeroKitResource.load_kit(_kit_path())
	floor_snap_length = GameConfig.num("hero_iron_man.floor_snap_length", 0.35)
	floor_max_angle = deg_to_rad(GameConfig.num("hero_iron_man.floor_max_angle_deg", 48.0))
	_max_hp = _suit_hp()
	_hp = _max_hp
	var capsule: CapsuleShape3D = CapsuleShape3D.new()
	capsule.radius = 0.45
	capsule.height = 1.8
	_shape = Fx.collider(capsule, Vector3(0, 0.9, 0))
	add_child(_shape)
	_sensor = Area3D.new()
	_sensor.collision_layer = 0
	_sensor.collision_mask = 64
	_sensor.add_child(Fx.sphere_collider(1.0, Vector3.UP))
	add_child(_sensor)
	_animator = _make_animator()
	_animator.configure(_kit)
	_animator.name = "HeroRigAnimator"
	add_child(_animator)
	_camera = HeroCamera.new()
	_camera.name = "HeroCamera"
	add_child(_camera)
	_respawn = MortalRespawn.new()
	_respawn.name = "MortalRespawn"
	add_child(_respawn)
	_respawn.setup(self)
	_slapstick = HeroSlapstick.new()
	_slapstick.name = "HeroSlapstick"
	add_child(_slapstick)
	_slapstick.setup(self)
	_combat = _make_combat()
	_combat.name = "HeroCombat"
	add_child(_combat)
	_combat.setup(self)
	apply_cosmetic(_cosmetic)
	Fx.smooth(self, [_camera, _combat])
	if is_local():
		_camera.activate()
	GameEvents.game_phase_changed.connect(_on_phase_changed)
	GameEvents.weather_anomaly_changed.connect(func(weather: int, _s: float) -> void: _weather = weather)
	GameEvents.world_seed_ready.connect(func(_seed: int, mutators: Array[int]) -> void: _mutators = mutators)
	GameEvents.explosive_gore_requested.connect(_on_gore)
	GameEvents.overlord_mode_entered.connect(func(peer: int) -> void: _overlord = _overlord or peer == _peer_id)
	GameEvents.overlord_mode_exited.connect(func(peer: int) -> void: _overlord = _overlord and peer != _peer_id)


# --- Accessors -----------------------------------------------------------------------------------

func is_local() -> bool:
	return is_inside_tree() and _peer_id == multiplayer.get_unique_id()


func get_peer_id() -> int:
	return _peer_id


func get_kit() -> HeroKitResource:
	return _kit


func get_movement_state() -> int:
	return _state


func get_hp() -> float:
	return _hp


func get_max_hp() -> float:
	return _max_hp


func get_energy() -> float:
	return _combat.energy


func get_heat() -> float:
	return _combat.heat


func get_shield() -> float:
	return _combat.shield


func get_suit_mode() -> int:
	return _combat.suit_mode


func get_combat() -> HeroCombat:
	return _combat


func get_animator() -> HeroRigAnimator:
	return _animator


func get_camera_rig() -> HeroCamera:
	return _camera


func get_mortal_respawn() -> MortalRespawn:
	return _respawn


func get_power_core_node() -> Node3D:
	return _respawn.get_core()


func is_mortal_respawn_enabled() -> bool:
	return _respawn.is_enabled()


func is_eliminated() -> bool:
	return _respawn.is_eliminated() if is_local() else _remote_eliminated


func is_overlord_active() -> bool:
	return _overlord


## In the suit and able to act.
func is_armored() -> bool:
	return not _mortal and not is_eliminated() and _state != GameTypes.MovementState.DOWNED


## Enemies ignore freshly unarmoured heroes for a few seconds.
func is_targetable() -> bool:
	return not is_eliminated() and _state != GameTypes.MovementState.DOWNED and not _respawn.is_smoked()


func is_flying() -> bool:
	return AIR_STATES.has(_state)


func is_guided_fall() -> bool:
	return _guided


func is_in_lobby() -> bool:
	return _phase == GameTypes.GamePhase.LOBBY_DANGER_ROOM


func is_in_zone(kind: String) -> bool:
	return _zones.has(kind)


func has_mutator(id: int) -> bool:
	return _mutators.has(id)


func is_building() -> bool:
	var builder: BuildManager = get_tree().get_first_node_in_group("build_manager") as BuildManager
	return is_local() and builder != null and builder.is_build_mode()


func set_input_enabled(enabled: bool) -> void:
	_input_enabled = enabled


func get_augments() -> Array[int]:
	return _combat.get_augments()


func grant_augment(augment_id: int) -> void:
	_combat.grant_augment(augment_id)


func apply_super_charge() -> void:
	_combat.apply_super_charge()


func set_heat(value: float) -> void:
	_combat.heat = clampf(value, 0.0, 100.0)


func debug_set_heat(value: float) -> void:
	set_heat(value)


func debug_set_hp(value: float) -> void:
	_hp = clampf(value, 0.0, _max_hp)


func get_origin_tier() -> int:
	return _animator.get_origin_tier()


func set_origin_tier(tier: int) -> void:
	if tier == get_origin_tier():
		return
	_animator.set_origin_tier(clampi(tier, 0, 2))
	GameEvents.hero_origin_upgraded.emit(_peer_id, get_origin_tier())
	_publish_visuals()


func apply_cosmetic(preset: int) -> void:
	_cosmetic = preset
	if _animator != null:
		_animator.apply_palette(preset)
		_publish_visuals()


func get_visual_state() -> Dictionary:
	var state: GameTypes.PlayerVisualState = GameTypes.PlayerVisualState.new()
	state.peer_id = _peer_id
	state.display_name = _kit.display_name
	state.cosmetic_id = _cosmetic
	state.origin_tier = get_origin_tier()
	state.damage_wear = _wear
	state.blood_splatter = _splatter
	state.is_last_stand = _respawn.is_last_stand()
	state.is_mortal = _mortal
	return state.to_dict()


func _publish_visuals() -> void:
	GameEvents.hero_visual_state_changed.emit(_peer_id, get_visual_state())


# --- Aim -----------------------------------------------------------------------------------------

func get_aim_direction() -> Vector3:
	return _camera.get_aim_direction()


func aim_ray(reach: float, along: Vector3 = Vector3.ZERO) -> Dictionary:
	var from: Vector3 = _camera.get_camera().global_position
	var aim: Vector3 = get_aim_direction() if along == Vector3.ZERO else along
	# Start level with the hero so nothing between camera and hero can swallow the shot.
	from += aim * maxf(0.0, (global_position + Vector3.UP - from).dot(aim))
	var query: PhysicsRayQueryParameters3D = PhysicsRayQueryParameters3D.create(from, from + aim * reach, 1 | 2 | 8)
	return get_world_3d().direct_space_state.intersect_ray(query)


## What lies under the crosshair, or the far end of the line of sight. `along` is a bent aim (aim assist).
func get_aim_point(reach: float, along: Vector3 = Vector3.ZERO) -> Vector3:
	var aim: Vector3 = get_aim_direction() if along == Vector3.ZERO else along
	return aim_ray(reach, aim).get("position", _camera.get_camera().global_position + aim * reach)


func face_aim(seconds: float) -> void:
	_face_aim_left = maxf(_face_aim_left, seconds)


## Nearest solid ground below a point (terrain, structures — excluding moving planes), or the point itself.
func ground_point(at: Vector3) -> Vector3:
	if not is_inside_tree():
		return at
	var world: WorldGenerator = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
	var terrain_y: float = world.get_terrain_height_at(at) if (world != null and world.is_generated()) else 0.0
	var top_y: float = maxf(at.y, terrain_y) + 3.0
	var space: PhysicsDirectSpaceState3D = get_world_3d().direct_space_state
	var exclude: Array[RID] = [get_rid()]
	for p: Node in get_tree().get_nodes_in_group("planes"):
		if p is CollisionObject3D:
			exclude.append((p as CollisionObject3D).get_rid())
	var near_query: PhysicsRayQueryParameters3D = PhysicsRayQueryParameters3D.create(Vector3(at.x, top_y, at.z), Vector3(at.x, minf(at.y, terrain_y) - 60.0, at.z), 1 | 2, exclude)
	var hit: Dictionary = space.intersect_ray(near_query)
	if not hit.is_empty() and (hit["normal"] as Vector3).y >= 0.45:
		var pos: Vector3 = hit["position"] as Vector3
		if world != null and world.is_generated():
			pos.y = maxf(pos.y, terrain_y)
		return pos
	var terrain_query: PhysicsRayQueryParameters3D = PhysicsRayQueryParameters3D.create(at + Vector3.UP * 60.0, at + Vector3.DOWN * 400.0, 1, exclude)
	var thit: Dictionary = space.intersect_ray(terrain_query)
	if not thit.is_empty():
		return thit["position"] as Vector3
	return Vector3(at.x, terrain_y, at.z) if (world != null and world.is_generated()) else at


## Guaranteed walkable floor Y at (x, z), accounting for island terrain, flat sandbox floor, and compound slabs.
func safe_ground_y(at: Vector3) -> float:
	if not is_inside_tree():
		return maxf(0.05, at.y)
	var world: WorldGenerator = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
	var has_terrain: bool = world != null and world.is_generated()
	var base_y: float = world.get_terrain_height_at(at) if has_terrain else (0.05 if absf(at.x) < 12.8 and absf(at.z) < 12.8 else 0.0)
	var space: PhysicsDirectSpaceState3D = get_world_3d().direct_space_state
	var from_y: float = maxf(at.y, base_y) + 3.0
	var query: PhysicsRayQueryParameters3D = PhysicsRayQueryParameters3D.create(Vector3(at.x, from_y, at.z), Vector3(at.x, base_y - 4.0, at.z), 1 | 2)
	var hit: Dictionary = space.intersect_ray(query)
	if not hit.is_empty() and (hit["normal"] as Vector3).y >= 0.5:
		base_y = maxf(base_y, (hit["position"] as Vector3).y)
	return base_y


## Ensures collision is active and lets physics/interpolation settle on valid ground before gravity acts.
func settle_on_ground(ticks: int = 2, force_snap: bool = false) -> void:
	if _shape != null:
		_shape.disabled = false
	var floor_y: float = safe_ground_y(global_position)
	if force_snap or global_position.y < floor_y + 0.12:
		global_position.y = floor_y + 0.15
	velocity = Vector3.ZERO
	_spawn_settle_ticks = maxi(_spawn_settle_ticks, ticks)
	reset_physics_interpolation()


# --- Main loop -----------------------------------------------------------------------------------

func _unhandled_input(event: InputEvent) -> void:
	if is_local() and _input_enabled and event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		_camera.rotate_look((event as InputEventMouseMotion).relative)


func _physics_process(delta: float) -> void:
	if not is_local():
		_follow_snapshot(delta)
		return
	_frame += 1
	_respawn.tick(delta)
	if is_eliminated() or _respawn.is_respawning():
		velocity = Vector3.ZERO
		return
	if _spawn_settle_ticks > 0:
		_spawn_settle_ticks -= 1
		if _shape != null:
			_shape.disabled = false
		var settle_y: float = safe_ground_y(global_position)
		if global_position.y < settle_y + 0.08:
			global_position.y = settle_y + 0.14
			velocity.y = maxf(velocity.y, 0.0)
			reset_physics_interpolation()
	_brake_cd -= delta
	_face_aim_left -= delta
	if _frame % 6 == 0:
		_scan_zones()
	var can_act: bool = _can_act()
	_combat.tick(delta, can_act and is_armored() and not is_piloting() and _state != GameTypes.MovementState.ICING_STALL)
	if can_act and _state == GameTypes.MovementState.ICING_STALL and not is_petrel():
		if Input.is_action_just_pressed("jump_ascend"):
			_combat.start_superhero_landing()
	if can_act and not is_building() and Input.is_action_just_pressed("interact_f"):
		interact()
	_slapstick.tick(delta, can_act)
	if get_ride() != null:
		_ride_along(delta, can_act)
	else:
		_update_state(delta, can_act)
		_move(delta, can_act)
		_look_for_ride()
	_tick_impact_damage()
	_track_launch(delta)
	_update_wear(delta)
	_tick_flight_dust(delta)
	_update_debug_hitbox()
	_animator.set_hit_phase(_hit_phase, _hit_dir)
	_animator.set_guided_fall(_guided)
	_animator.set_look(get_aim_direction())
	_animator.update_pose(_state, velocity, _facing, is_on_floor(), deg_to_rad(_kit.max_roll_bank_deg), delta)
	_camera.chase = 1.2 if is_petrel() else 0.0
	_camera.extra_length = 13.0 if is_piloting() else _combat.camera_length()
	_camera.follow(_state, _animator.get_bank(), delta, _ride.get_plane_velocity() if is_piloting() else velocity)
	if _frame % 3 == 0:
		GameEvents.hero_telemetry_updated.emit(_peer_id, _hp, _max_hp, _combat.energy, _combat.heat, velocity.length(), maxf(0.0, global_position.y - ground_point(global_position).y), _combat.suit_mode, _state)


## Plays an animation locally and replicates it to remote peers (upper-body or full-body).
func broadcast_anim(clip: String, seconds: float, upper_only: bool = false) -> void:
	if upper_only:
		_animator.play_upper(clip, seconds)
	else:
		_animator.play_once(clip, seconds)
	if is_local() and multiplayer.has_multiplayer_peer() and not (multiplayer.multiplayer_peer is OfflineMultiplayerPeer):
		_rpc_anim_event.rpc(clip, seconds, upper_only)


@rpc("any_peer", "call_remote", "unreliable")
func _rpc_anim_event(clip: String, seconds: float, upper_only: bool) -> void:
	if _animator == null:
		return
	if upper_only:
		_animator.play_upper(clip, seconds)
	else:
		_animator.play_once(clip, seconds)


func _can_act() -> bool:
	if not _input_enabled or CutsceneDirector.is_playing() or _overlord or _phase == GameTypes.GamePhase.VICTORY_CUTSCENE or _phase == GameTypes.GamePhase.POST_RUN_SUMMARY:
		return false
	if _stagger_left > 0.0:
		return false
	return _state != GameTypes.MovementState.RAGDOLL and _state != GameTypes.MovementState.AERIAL_EXECUTION and _state != GameTypes.MovementState.DOWNED


func get_hit_phase() -> int:
	return _hit_phase


func is_hit_immune() -> bool:
	return Time.get_ticks_msec() < _hit_immunity_until_ms


func is_invulnerable() -> bool:
	return Time.get_ticks_msec() < _invulnerable_until_ms


func grant_iframes(seconds: float) -> void:
	if seconds <= 0.0:
		return
	var until: int = Time.get_ticks_msec() + int(seconds * 1000.0)
	_invulnerable_until_ms = maxi(_invulnerable_until_ms, until)


## At home in the air without jets: a long fall is a dive, not an accident, and speed makes no sonic boom.
func is_acrobat() -> bool:
	return false


func _tick_flight_dust(delta: float) -> void:
	_flight_dust_cd = maxf(0.0, _flight_dust_cd - delta)
	if not is_flying() or velocity.length() < 12.0 or _flight_dust_cd > 0.0:
		return
	var g: Vector3 = ground_point(global_position)
	var alt: float = global_position.y - g.y
	if alt >= 0.0 and alt < 7.0:
		_flight_dust_cd = 0.24
		VfxManager.dust(g, clampf(2.6 - alt * 0.25, 1.0, 2.6))


func set_state(state: int, seconds: float = 0.0) -> void:
	if state == GameTypes.MovementState.FLIGHT_BOOST and _state != state:
		GameEvents.sonic_boom_triggered.emit(global_position, velocity if velocity.length() > 1.0 else get_aim_direction() * 60.0)
	var boosting: bool = state == GameTypes.MovementState.FLIGHT_BOOST and _state != state
	_state = state
	_guided = false
	_state_left = seconds
	if boosting and is_local():
		_combat.on_boost_started()


func _update_state(delta: float, can_act: bool) -> void:
	_state_left -= delta
	_stagger_left = maxf(0.0, _stagger_left - delta)
	match _state:
		GameTypes.MovementState.DOWNED:
			return
		GameTypes.MovementState.MORTAL_DEPOWERED:
			return
		GameTypes.MovementState.ICING_STALL:
			if _state_left <= 0.0 or is_in_zone("water") or is_in_zone("steam"):
				_clear_stall(GameTypes.MovementState.GROUNDED if is_on_floor() else _air_state())
			elif can_act and is_petrel():
				_escape_stall()
			elif can_act and Input.is_action_just_pressed("air_brake_roll"):
				_air_brake()
			return
		GameTypes.MovementState.RAGDOLL:
			_tick_hit_phases(delta)
			return
		GameTypes.MovementState.AERIAL_EXECUTION:
			if _state_left <= 0.0:
				set_state(GameTypes.MovementState.GROUNDED if is_on_floor() else _air_state())
			return
	if _combat.heat >= 100.0 and not is_on_floor():
		set_state(GameTypes.MovementState.ICING_STALL, GameConfig.num("hero_iron_man.reactor.icing_stall_duration_s", 2.4))
		_combat.cancel_slam()
		return
	if is_flying() and is_on_floor() and velocity.y <= 0.1 and not _combat.is_ramming() and not (can_act and Input.is_action_pressed("jump_ascend")):
		set_state(GameTypes.MovementState.GROUNDED)
	if not can_act or _combat.is_ramming():
		return
	_handle_jump(delta)
	if is_petrel():
		if Input.is_action_just_pressed("descend_crouch"):
			_smash()
	elif Input.is_action_just_pressed("air_brake_roll") and is_flying():
		_air_brake()
	if is_flying():
		_update_throttle()


## Boost held in the air opens the jets. Heroes without jets override this.
func _update_throttle() -> void:
	var wants_boost: bool = Input.is_action_pressed("jet_boost") and not _combat.is_channelling() and _combat.can_boost()
	if wants_boost and _state != GameTypes.MovementState.FLIGHT_BOOST:
		set_state(GameTypes.MovementState.FLIGHT_BOOST)
	elif not wants_boost and _state == GameTypes.MovementState.FLIGHT_BOOST:
		set_state(GameTypes.MovementState.FLIGHT_CRUISE)


func _double_tapped() -> bool:
	var now: int = Time.get_ticks_msec()
	var twice: bool = now - _tap_ms <= int(GameConfig.num("hero_iron_man.double_tap_space_window_s", 0.28) * 1000.0)
	_tap_ms = -10000 if twice else now
	return twice


func _handle_jump(_delta: float) -> void:
	if not Input.is_action_just_pressed("jump_ascend"):
		return
	if _double_tapped():
		_toggle_flight()
	elif _state == GameTypes.MovementState.GROUNDED and is_on_floor():
		velocity.y = GameConfig.num("hero_iron_man.jump_velocity", 10.5)
		broadcast_anim("takeoff", 0.36, false)


## Double tap Space:
## - On ground / falling: takeoff into smooth flight.
## - While flying: Petrel throttles down into a guided fall, the others dive into a superhero landing.
## - In that fall: back into flight, without the kick of a takeoff.
func _toggle_flight() -> void:
	if is_flying() and is_petrel():
		_begin_guided_fall()
	elif is_flying():
		set_state(GameTypes.MovementState.GROUNDED)
		_combat.start_superhero_landing()
	else:
		if _state == GameTypes.MovementState.GROUNDED and not _guided:
			velocity.y = maxf(velocity.y, 9.0)
			broadcast_anim("takeoff_b", 0.38, false)
			VfxManager.dust(global_position, 2.4)
			VfxManager.sound("air_brake", global_position)
		set_state(GameTypes.MovementState.FLIGHT_CRUISE)


# --- Petrel: guided fall, smash and crash --------------------------------------------------------

## Out of flight without losing any speed: the jets idle, slow the drop and steer a little.
func _begin_guided_fall() -> void:
	set_state(GameTypes.MovementState.GROUNDED)
	_guided = true
	_sky_drop = false
	VfxManager.sound("air_brake", global_position)


## Ctrl in the air: the superhero landing. On the ground the key does nothing.
func _smash() -> void:
	if is_on_floor() or _combat.is_dashing() or not _combat.can_smash():
		return
	_sky_drop = false
	set_state(GameTypes.MovementState.GROUNDED)
	_combat.start_superhero_landing()


## Iced up: Space lights the jets again after a moment, Ctrl rides the fall into the ground.
func _escape_stall() -> void:
	if Input.is_action_just_pressed("descend_crouch"):
		_clear_stall(GameTypes.MovementState.GROUNDED)
		_smash()
	elif Input.is_action_just_pressed("jump_ascend") and GameConfig.num("hero_iron_man.reactor.icing_stall_duration_s", 2.4) - _state_left >= _rule("stall_restart_s", 0.4):
		_clear_stall(GameTypes.MovementState.GROUNDED)
		_begin_guided_fall()


## The Unibooster takes over: out of any fall, roll or landing and into the air.
func begin_ram() -> void:
	_sky_drop = false
	_roll_left = 0.0
	set_state(GameTypes.MovementState.FLIGHT_CRUISE)


## The ring is shut: from here on it is the fastest flight there is.
func run_ram() -> void:
	set_state(GameTypes.MovementState.FLIGHT_BOOST)


func end_ram() -> void:
	set_state(GameTypes.MovementState.FLIGHT_CRUISE)


func set_facing(yaw: float) -> void:
	_facing = yaw


func _glide(wish: Vector3, delta: float) -> void:
	var flat: Vector3 = Vector3(velocity.x, 0, velocity.z)
	if wish.length() > 0.1:
		# Steering turns the speed he has; it only adds some when he is slow.
		flat = flat.move_toward(wish.limit_length(1.0) * maxf(flat.length(), _speed(_kit.hover_speed)), _rule("guided_steer", 20.0) * delta)
	else:
		flat = flat.move_toward(Vector3.ZERO, _rule("guided_drag", 3.0) * delta)
	var sink: float = -_rule("guided_fall_speed", 10.0)
	var pull: float = GRAVITY * _gravity_mult()
	if velocity.y < sink:
		pull = _rule("guided_brake", 32.0)
	elif velocity.y < 0.0:
		pull *= _rule("guided_gravity", 0.45)
	velocity = Vector3(flat.x, move_toward(velocity.y, sink, pull * delta), flat.z)


## After the slide of this tick: a hard knock throws him, a guided fall that ends well rolls on. `before` is the speed
## he came in with. Nothing here hurts him; the tumble is the price.
func _check_crash(before: Vector3) -> void:
	if _state != GameTypes.MovementState.GROUNDED and not is_flying():
		return
	if not _sky_drop and not is_invulnerable() and not is_eliminated():
		for i: int in get_slide_collision_count():
			var knock: KinematicCollision3D = get_slide_collision(i)
			var normal: Vector3 = knock.get_normal()
			var body: Node = knock.get_collider() as Node
			if body == null or body is RigidBody3D or body.is_in_group("enemies") or body.is_in_group("heroes"):
				continue
			if body.is_in_group("destructible_props") and body.has_method("get_hp") and float(body.call("get_hp")) <= GameConfig.num("hero_hit_rules.small_prop_max_hp", 160.0):
				continue
			# Flying along with a moving hull is no crash, and neither is a hull that runs into him.
			var hit: float = minf(-before.dot(normal), -(before - knock.get_collider_velocity()).dot(normal))
			var ground: bool = normal.y >= 0.7
			if hit < (_rule("crash_floor_speed", 25.0) if ground else _rule("crash_wall_speed", 20.0)):
				continue
			_crash(before, normal, hit, ground)
			return
	if _guided and is_on_floor():
		_guided = false
		_roll_left = _rule("roll_s", 0.5) if Vector2(velocity.x, velocity.z).length() > HeroRigAnimator.ROLL_OUT_SPEED else 0.0


func _tick_impact_damage() -> void:
	if get_ride() != null or _sky_drop or _state == GameTypes.MovementState.RAGDOLL or _state == GameTypes.MovementState.DOWNED:
		_fall_peak_down = 0.0
		_was_on_floor_prev = is_on_floor()
		return
	var on_floor_now: bool = is_on_floor()
	if not on_floor_now:
		_fall_peak_down = maxf(_fall_peak_down, -velocity.y)
	else:
		if not _was_on_floor_prev and _fall_peak_down > 0.0 and is_petrel():
			if not _guided and not _combat.is_slamming() and not _combat.is_ramming() and not _combat.is_dashing() and not is_invulnerable():
				var min_s: float = _rule("fall_damage_min_speed", 24.0)
				if _fall_peak_down > min_s:
					var dmg: float = minf(_rule("fall_damage_max", 55.0), (_fall_peak_down - min_s) * _rule("fall_damage_per_mps", 2.2))
					_apply_impact_damage(dmg, "fall_impact", true)
					_kick_knock(clampf((_fall_peak_down - min_s) / 28.0 + 0.35, 0.35, 1.0), 0.8)
		_fall_peak_down = 0.0
	_was_on_floor_prev = on_floor_now


## Routes self-inflicted impact damage through the host-authoritative damage path, scaled by armor/cooked plates.
func _apply_impact_damage(amount: float, tag: String, own_crash: bool) -> void:
	if amount <= 0.0 or is_eliminated() or is_in_lobby() or is_invulnerable() or _respawn.is_smoked():
		return
	if own_crash and _hp > 1.0:
		amount = minf(amount, _hp - 1.0)
	amount = minf(amount, _rule("impact_damage_max", 70.0))
	if amount <= 0.0:
		return
	var now: int = Time.get_ticks_msec()
	if now - _impact_hit_ms < 180:
		return
	_impact_hit_ms = now
	PhysicsImpactBus.impact(self, 0, amount, tag, Vector3.ZERO, global_position + Vector3.UP, Vector3.UP, true, false)


func _kick_knock(strength: float, seconds: float) -> void:
	if not is_local():
		return
	_camera.knocked(strength, seconds)
	GameEvents.hero_knocked_out.emit(_peer_id, strength, seconds)
	if _combat is PetrelCombat:
		(_combat as PetrelCombat).play_ringing(strength)


func _crash(before: Vector3, normal: Vector3, hit: float, ground: bool) -> void:
	var along: Vector3 = before - normal * before.dot(normal)
	var throw: Vector3 = along * 0.55 + normal * clampf(hit * 0.2, 4.0, 9.0)
	if not ground:
		throw = along * 0.3 + normal * clampf(hit * 0.3, 6.0, 14.0) + Vector3.UP * 3.0
	# His own doing: the grace after a blow does not cover it, and it never finishes off a bare hero.
	_hit_immunity_until_ms = 0
	_slapstick.harmless()
	_launch_culprit = 0
	_begin_superhero_launch(throw, true)
	VfxManager.spark(global_position + Vector3.UP, normal, Color(1.0, 0.78, 0.48), 16)
	VfxManager.dust(global_position, clampf(hit * 0.12, 2.4, 5.0))
	# Impact damage scales with how hard he met the wall or the ground.
	var dmg: float = 0.0
	if ground:
		var min_s: float = _rule("ragdoll_floor_min_speed", 16.0)
		dmg = (_rule("fall_damage_per_mps", 2.2) if hit > _rule("fall_damage_min_speed", 24.0) else _rule("ragdoll_floor_damage_per_mps", 2.0)) * maxf(0.0, hit - min_s)
	else:
		dmg = maxf(0.0, hit - _rule("wall_damage_min_speed", 16.0)) * _rule("wall_damage_per_mps", 1.8)
	_apply_impact_damage(minf(dmg, _rule("impact_damage_max", 70.0)), "fall_impact" if ground else "wall_crash", true)
	_kick_knock(clampf(0.35 + hit / 45.0, 0.35, 1.0), 0.85)


## Tumbling through the air for a while: Space lights the jets again and the fall is his once more.
func _try_restart() -> bool:
	if not is_petrel() or is_on_floor() or _ragdoll_s < _rule("ragdoll_restart_s", 0.8) or not _input_enabled or CutsceneDirector.is_playing():
		return false
	if not [GameTypes.HitPhase.LAUNCH, GameTypes.HitPhase.DOWN].has(_hit_phase) or not Input.is_action_just_pressed("jump_ascend"):
		return false
	# This close to the ground the same key still sticks the landing.
	if _hit_phase == GameTypes.HitPhase.LAUNCH and global_position.y - ground_point(global_position).y < _rule("ragdoll_restart_min_m", 2.5):
		return false
	_slapstick.saved()
	_finish_hit_recovery()
	_begin_guided_fall()
	_facing = _camera.get_yaw() + MODEL_YAW_TO_AIM
	return true


func _clear_stall(next_state: int) -> void:
	_combat.heat = minf(_combat.heat, 55.0)
	set_state(next_state)


## Frees a suit that iced up. Returns false when there was nothing to free.
func break_stall() -> bool:
	if _state != GameTypes.MovementState.ICING_STALL:
		return false
	_clear_stall(_air_state())
	return true


func on_slam_landed() -> void:
	velocity = Vector3.ZERO
	_combat.heat = minf(_combat.heat, 60.0)
	set_state(GameTypes.MovementState.GROUNDED)


func begin_execution(seconds: float) -> void:
	set_state(GameTypes.MovementState.AERIAL_EXECUTION, seconds)
	_invulnerable_until_ms = Time.get_ticks_msec() + int(seconds * 1000.0)
	velocity *= 0.15


func _air_brake() -> void:
	if _brake_cd > 0.0:
		return
	_brake_cd = BRAKE_COOLDOWN_S
	_invulnerable_until_ms = Time.get_ticks_msec() + 500
	_tether_left = 0.0
	if _state == GameTypes.MovementState.ICING_STALL:
		_clear_stall(_air_state())
	var side: float = Input.get_axis("move_left", "move_right")
	if absf(side) > 0.2:
		velocity += _camera.get_yaw_basis().x * signf(side) * 30.0
	else:
		velocity *= 0.08
	broadcast_anim("air_brake_flip", 0.5, false)
	VfxManager.sound("air_brake", global_position)


func _gravity_mult() -> float:
	var mult: float = 1.0
	if has_mutator(GameTypes.MutatorId.ORBITAL_LOW_G):
		mult *= GameConfig.num("mutators.ORBITAL_LOW_G.gravity_mult", 0.55)
	if _weather == GameTypes.RiftWeatherType.LOW_GRAVITY_SHATTER:
		mult /= GameConfig.num("stability_and_director.weather_effects.LOW_GRAVITY_SHATTER.jump_height_mult", 3.0)
	if is_in_zone("low_gravity"):
		mult *= GameConfig.num("stability_and_director.tier_effects.RIFT_STORM.low_gravity_pocket_scale", 0.55)
	return mult


func _speed(base: float) -> float:
	var mult: float = _combat.get_speed_mult()
	if is_flying():
		mult *= TIER_SPEED[get_origin_tier()]
		if not is_petrel():
			mult *= GameConfig.num("hero_iron_man.others_flight_speed_mult", 0.94)
		# Tier and suit-mode speed bonuses must not stack into a rocket: cap the total flight multiplier.
		mult = minf(mult, GameConfig.num("hero_iron_man.flight_speed_mult_cap", 1.15))
	if is_in_zone("ley_stream"):
		mult *= GameConfig.num("world.hazards.ley_stream_speed_bonus", 1.65)
	return base * mult


func _move(delta: float, can_act: bool) -> void:
	if _combat.is_slamming():
		move_and_slide()
		return
	if _combat.is_dashing():
		move_and_slide()
		_combat.dash_moved()
		_enforce_ground_floor()
		return
	var stick: Vector2 = Input.get_vector("move_left", "move_right", "move_forward", "move_back") if can_act else Vector2.ZERO
	var lift: float = Input.get_axis("descend_crouch", "jump_ascend") if can_act else 0.0
	if is_petrel() and can_act:
		lift = Input.get_action_strength("jump_ascend")
	var yaw_basis: Basis = _camera.get_yaw_basis()
	var wish: Vector3 = yaw_basis * Vector3(stick.x, 0, stick.y)
	match _state:
		GameTypes.MovementState.HOVER, GameTypes.MovementState.FLIGHT_CRUISE, GameTypes.MovementState.FLIGHT_BOOST:
			_fly(stick, lift, delta)
		GameTypes.MovementState.ICING_STALL:
			velocity += (Vector3.DOWN * GRAVITY * 1.3 + wish * 6.0) * delta
		GameTypes.MovementState.RAGDOLL:
			velocity.y -= GRAVITY * _gravity_mult() * delta
			if _hit_phase == GameTypes.HitPhase.LAUNCH and _input_enabled and not CutsceneDirector.is_playing():
				var arms: Vector2 = Input.get_vector("move_left", "move_right", "move_forward", "move_back")
				velocity += _slapstick.flail(delta, yaw_basis * Vector3(arms.x, 0, arms.y))
			if _hit_phase == GameTypes.HitPhase.DOWN or _hit_phase == GameTypes.HitPhase.GET_UP or _hit_phase == GameTypes.HitPhase.IMPACT:
				var flat_drag: float = 28.0 if is_on_floor() else 6.0
				velocity.x = move_toward(velocity.x, 0.0, flat_drag * delta)
				velocity.z = move_toward(velocity.z, 0.0, flat_drag * delta)
		GameTypes.MovementState.DOWNED:
			# Co-op downed heroes can slowly crawl toward cover or teammates.
			var crawl: Vector2 = Input.get_vector("move_left", "move_right", "move_forward", "move_back") if (_input_enabled and not is_eliminated()) else Vector2.ZERO
			var crawl_wish: Vector3 = yaw_basis * Vector3(crawl.x, 0, crawl.y)
			var crawl_spd: float = GameConfig.num("survival.crawl_speed", 2.4)
			var drag: float = 18.0 if is_on_floor() else 1.0
			velocity.x = move_toward(velocity.x, crawl_wish.x * crawl_spd, drag * delta)
			velocity.z = move_toward(velocity.z, crawl_wish.z * crawl_spd, drag * delta)
			velocity.y -= GRAVITY * _gravity_mult() * delta
			if crawl_wish.length() > 0.1:
				_facing = atan2(crawl_wish.x, crawl_wish.z)
		GameTypes.MovementState.AERIAL_EXECUTION:
			velocity = velocity.move_toward(Vector3.DOWN * 40.0, 60.0 * delta)
		_:
			_walk(wish, can_act, delta)
	_pull_tether(delta)
	_carry_by_ally()
	_roll_left -= delta
	if _roll_left > 0.0 and is_on_floor():
		_facing = atan2(velocity.x, velocity.z)
	elif wish.length() > 0.1 and is_on_floor() and _face_aim_left <= 0.0:
		_facing = atan2(wish.x, wish.z)
	elif is_flying() or _guided or _face_aim_left > 0.0:
		_facing = _camera.get_yaw() + MODEL_YAW_TO_AIM
	var before: Vector3 = global_position
	var fall: float = -velocity.y
	var crash: float = velocity.length()
	var came: Vector3 = velocity
	move_and_slide()
	if is_petrel():
		_check_crash(came)
	_enforce_ground_floor()
	if _sky_drop:
		_check_sky_drop(fall)
	if _state == GameTypes.MovementState.RAGDOLL and _hit_phase == GameTypes.HitPhase.LAUNCH:
		_check_launch_impact(crash)
	if is_on_wall() and is_on_floor() and wish.length() > 0.1 and before.distance_to(global_position) < 0.02:
		_step_up(wish.normalized())


func _fly(stick: Vector2, lift: float, delta: float) -> void:
	var yaw_basis: Basis = _camera.get_yaw_basis()
	var aim: Vector3 = get_aim_direction()
	var flat_aim: Vector3 = Vector3(aim.x, 0.0, aim.z)
	if flat_aim.length_squared() < 0.0001:
		flat_aim = -yaw_basis.z
	flat_aim = flat_aim.normalized()
	var fwd: float = velocity.dot(flat_aim)
	var reverse_floor: float = _rule("brake_reverse_floor", 2.0)
	var brake_decel: float = _rule("brake_decel", 65.0)
	match _state:
		GameTypes.MovementState.HOVER:
			var drift: Vector3 = yaw_basis * Vector3(stick.x, 0, stick.y) + Vector3.UP * lift
			var top: float = _speed(_kit.hover_speed)
			if stick.y > 0.1:
				# Backing off in a hover is slow and controlled.
				var rev: float = _speed(_rule("reverse_speed_mps", 10.0))
				velocity = velocity.move_toward(drift.limit_length(1.0) * rev, brake_decel * 0.8 * delta)
			else:
				velocity = velocity.move_toward(drift.limit_length(1.0) * top, 55.0 * delta)
		GameTypes.MovementState.FLIGHT_CRUISE:
			var top: float = _speed(GameConfig.num("hero_iron_man.flight_cruise_speed", 27.0))
			var want_fwd: float = -stick.y
			if want_fwd < -0.1 and fwd > reverse_floor:
				# S brakes the forward rush first; it never snaps straight into fast reverse.
				var lateral: Vector3 = yaw_basis.x * stick.x + Vector3.UP * lift
				var current_lat: Vector3 = velocity - flat_aim * fwd
				var lat_target: Vector3 = current_lat.move_toward(lateral * top, 70.0 * delta)
				var new_fwd: float = move_toward(fwd, 0.0, brake_decel * delta)
				velocity = flat_aim * new_fwd + lat_target
			elif want_fwd < -0.1:
				var rev: float = _speed(_rule("reverse_cruise_speed_mps", 12.0))
				var rev_target: Vector3 = (-flat_aim * rev) + (yaw_basis.x * stick.x + Vector3.UP * lift) * rev * 0.6
				velocity = velocity.move_toward(rev_target.limit_length(rev), brake_decel * delta)
			else:
				if fwd > reverse_floor and want_fwd <= 0.0 and velocity.length() > 0.5:
					# Releasing W brakes cleanly at the same rate the animator reads as a brake.
					var lateral2: Vector3 = yaw_basis.x * stick.x + Vector3.UP * lift
					var current_lat2: Vector3 = velocity - flat_aim * fwd
					var lat_target2: Vector3 = current_lat2.move_toward(lateral2 * top, 70.0 * delta)
					var new_fwd2: float = move_toward(fwd, 0.0, 70.0 * delta)
					velocity = flat_aim * new_fwd2 + lat_target2
				else:
					var forward: Vector3 = flat_aim * want_fwd + yaw_basis.x * stick.x + Vector3.UP * lift
					velocity = velocity.move_toward(forward.limit_length(1.0) * top, 70.0 * delta)
		GameTypes.MovementState.FLIGHT_BOOST:
			var top: float = _speed(_kit.boost_speed)
			if stick.y > 0.15:
				# S in a boost is a hard air-brake: no reverse, just stop.
				var lateral: Vector3 = yaw_basis.x * stick.x * 0.45 + Vector3.UP * lift * 0.4
				var current_lat: Vector3 = velocity - flat_aim * fwd
				var lat_target: Vector3 = current_lat.move_toward(lateral * top, 70.0 * delta)
				var new_fwd: float = move_toward(fwd, 0.0, _rule("boost_brake_decel", 55.0) * delta)
				velocity = flat_aim * new_fwd + lat_target
			else:
				var heading: Vector3 = (aim + yaw_basis.x * stick.x * 0.45 + Vector3.UP * lift * 0.4).normalized()
				velocity = velocity.move_toward(heading * top, 110.0 * delta)


func _walk(wish: Vector3, can_act: bool, delta: float) -> void:
	if _guided and not is_on_floor():
		_glide(wish, delta)
		return
	var top: float = _kit.ground_speed
	if _mortal:
		top = GameConfig.num("hero_iron_man.mortal_sprint_speed", 11.5) * (1.2 if _respawn.is_smoked() else 1.0)
	elif can_act and Input.is_action_pressed("jet_boost"):
		top = GameConfig.num("hero_iron_man.ground_sprint_speed", 14.5)
	var grip: float = 90.0 * _slapstick.grip() if is_on_floor() else 22.0
	if _roll_left > 0.0 and is_on_floor():
		grip = minf(grip, _rule("roll_grip", 12.0))
	var flat: Vector3 = Vector3(velocity.x, 0, velocity.z).move_toward(wish * _speed(top), grip * delta)
	velocity.x = flat.x
	velocity.z = flat.z
	if not is_on_floor():
		velocity.y -= GRAVITY * _gravity_mult() * delta


func _enforce_ground_floor() -> void:
	if get_ride() != null or is_eliminated() or _respawn.is_respawning():
		return
	var world: WorldGenerator = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
	if world != null and world.is_generated():
		var ty: float = world.get_terrain_height_at(global_position)
		if global_position.y < ty - 0.75:
			global_position.y = ty + 0.2
			velocity.y = maxf(velocity.y, 0.0)
			reset_physics_interpolation()
	elif is_in_lobby() and global_position.y < -1.0:
		global_position.y = 0.25
		velocity.y = maxf(velocity.y, 0.0)
		reset_physics_interpolation()


func _step_up(direction: Vector3) -> void:
	var step: float = GameConfig.num("hero_iron_man.step_up_height_m", 0.45)
	var raised: Transform3D = global_transform.translated(Vector3.UP * step)
	if not test_move(global_transform, Vector3.UP * step) and not test_move(raised, direction * 0.35):
		global_position += Vector3.UP * step + direction * 0.1


# --- The plane -----------------------------------------------------------------------------------

## Yaw of the body, not of the camera.
func get_facing() -> float:
	return _facing


func get_ride() -> DwarfPlane:
	return _ride if is_instance_valid(_ride) else null


func is_piloting() -> bool:
	return get_ride() != null and _ride.get_pilot() == _peer_id


func _look_for_ride() -> void:
	if Time.get_ticks_msec() < _off_ride_until_ms or _combat.is_slamming() or _state in [GameTypes.MovementState.RAGDOLL, GameTypes.MovementState.FLIGHT_BOOST, GameTypes.MovementState.AERIAL_EXECUTION]:
		return
	for node: Node in get_tree().get_nodes_in_group("planes"):
		var plane: DwarfPlane = node as DwarfPlane
		if plane.takes_aboard(global_position, is_flying()):
			_ride = plane
			_place = plane.to_local(global_position)
			_cabin_fall = 0.0
			_sky_drop = false
			velocity = Vector3.ZERO
			_camera.get_spring_arm().add_excluded_object(plane.get_rid())
			if _state != GameTypes.MovementState.DOWNED and not _mortal:
				set_state(GameTypes.MovementState.GROUNDED)
			return


func _ride_along(delta: float, can_act: bool) -> void:
	if _state == GameTypes.MovementState.RAGDOLL or _combat.is_slamming() or not _ride.is_flyable():
		leave_ride()
		return
	var turn: float = _ride.get_turn()
	_facing = wrapf(_facing + turn, -PI, PI)
	if is_piloting():
		_place = DwarfPlane.SEAT
		_facing = _ride.global_rotation.y
		velocity = Vector3.ZERO
		_steer(can_act)
	else:
		_camera.set_yaw(wrapf(_camera.get_yaw() + turn, -PI, PI))
		var stick: Vector2 = Input.get_vector("move_left", "move_right", "move_forward", "move_back") if can_act or _state == GameTypes.MovementState.DOWNED and _input_enabled else Vector2.ZERO
		var pace: float = GameConfig.num("survival.crawl_speed", 2.4) if _state == GameTypes.MovementState.DOWNED else 5.2
		var step: Vector3 = _camera.get_yaw_basis() * Vector3(stick.x, 0, stick.y) * pace
		if can_act and Input.is_action_just_pressed("jump_ascend") and _cabin_fall == 0.0:
			_cabin_fall = 7.0
		var moved: Array = _ride.walk(_place, Basis(Vector3.UP, _ride.global_rotation.y).inverse() * step, _cabin_fall, delta)
		_place = moved[0]
		_cabin_fall = moved[1]
		velocity = step
		if step.length() > 0.1 and _face_aim_left <= 0.0:
			_facing = atan2(step.x, step.z)
		elif _face_aim_left > 0.0:
			_facing = _camera.get_yaw() + MODEL_YAW_TO_AIM
		if not moved[3]:
			global_position = _ride.to_global(_place)
			leave_ride()
			return
	global_position = _ride.to_global(_place)


## Hands on the yoke. The host decides what the plane makes of it.
func _steer(can_act: bool) -> void:
	if _frame % 3 != 0:
		return
	var stick: Vector2 = Input.get_vector("move_left", "move_right", "move_forward", "move_back") if can_act else Vector2.ZERO
	var look: Vector3 = get_aim_direction()
	_ride.hands.rpc_id(1, -stick.y, stick.x, Input.get_axis("descend_crouch", "jump_ascend") if can_act else 0.0, atan2(look.x, look.z), asin(clampf(look.y, -1.0, 1.0)))


func leave_ride() -> void:
	var plane: DwarfPlane = get_ride()
	_ride = null
	if plane == null:
		return
	_off_ride_until_ms = Time.get_ticks_msec() + 1200
	if not is_local():
		return
	_camera.get_spring_arm().remove_excluded_object(plane.get_rid())
	if plane.get_pilot() == _peer_id:
		plane.ask_seat.rpc_id(1, false)
	velocity += plane.get_plane_velocity()
	_sky_drop = global_position.y - ground_point(global_position).y > GameConfig.num("plane.sky_drop_min_m", 9.0)
	if _sky_drop:
		VoicePlayer.hero(_peer_id, "jump")


## Everybody walks away from a crash, barely.
func survive_crash(at: Vector3) -> void:
	leave_ride()
	if not is_local() or is_eliminated():
		return
	_sky_drop = false
	global_position = Vector3(global_position.x, maxf(global_position.y, ground_point(global_position).y + 1.5), global_position.z)
	reset_physics_interpolation()
	_hp = clampf(_hp, 1.0, maxf(1.0, _max_hp * GameConfig.num("plane.crash_hp_share", 0.15)))
	_invulnerable_until_ms = Time.get_ticks_msec() + 3000
	var away: Vector3 = (global_position - at) * Vector3(1, 0, 1)
	velocity = Vector3.ZERO
	if not _mortal and _state != GameTypes.MovementState.DOWNED:
		_begin_superhero_launch((away.normalized() if away.length() > 0.3 else Vector3.RIGHT.rotated(Vector3.UP, _peer_id)) * 20.0 + Vector3.UP * 14.0)


## Out of a plane nobody breaks a leg: the ground does.
func _check_sky_drop(fall: float) -> void:
	if is_flying() or is_tethered() or is_eliminated() or _state in [GameTypes.MovementState.RAGDOLL, GameTypes.MovementState.DOWNED] or _combat.is_slamming():
		_sky_drop = false
	elif is_on_floor():
		_sky_drop = false
		_combat.land_from_sky(fall)


func _scan_zones() -> void:
	_zones.clear()
	for area: Area3D in _sensor.get_overlapping_areas():
		var kind: String = str(area.get_meta("zone_kind", ""))
		if not kind.is_empty():
			_zones.append(kind)
		if area.get_meta("pickup_kind", "") == "super_charge_core" and is_armored():
			NetProtocol.pickup_super_charge_core.rpc_id(1, int(area.get_meta("plate_id", -1)))


# --- F: the one key for everything in reach ------------------------------------------------------

## What F would do right now, as a line for the HUD. Empty when nothing is in reach.
func get_interact_hint() -> String:
	return str(_interaction()[1])


func interact() -> void:
	var kind: String = _interaction()[0]
	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	match kind:
		"plane_fly", "plane_leave":
			_ride.ask_seat.rpc_id(1, kind == "plane_fly")
		"plane_door":
			_ride.ask_door.rpc_id(1)
		"drop":
			for other: Node in get_tree().get_nodes_in_group("heroes"):
				if other != self and (other as PetrelHero).global_position.distance_to(global_position) < 3.5:
					(other as PetrelHero).let_go.rpc()
		"scoop":
			var core: Node3D = _nearest_core()
			if core is PrismCore:
				(core as PrismCore).take(self)
			else:
				NetProtocol.pickup_super_charge_core.rpc_id(1, int(core.get_meta("plate_id", -1)))
		"punt":
			var flat: Vector3 = (get_aim_direction() * Vector3(1, 0, 1)).normalized()
			face_aim(0.5)
			broadcast_anim("punt_kick", 0.44, false)
			_nearest_kickable().punted.rpc(flat * GameConfig.num("cooked.punt_speed", 25.0) + Vector3.UP * GameConfig.num("cooked.punt_lift", 12.0))
		"revive":
			(_nearest_downed()).field_revive.rpc()
		"finish":
			_combat.finish()
		"hurl", "grab":
			_combat.toggle_tractor()
		"reclaim":
			_respawn.reclaim(_respawn.get_core())
		"bay":
			var lobby: LobbyController = get_tree().get_first_node_in_group("lobby_controller") as LobbyController
			net.choose_hero(lobby.get_bay_at(global_position))
		"launch":
			net.order("launch")
		"terminal":
			GameEvents.terminal_requested.emit()
		"challenge_lair":
			var lair: Node3D = _nearest_lair()
			var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
			if lair != null and director != null:
				director.request_challenge_lair(StringName(str(lair.get_meta("boss_id"))))
		"shove":
			_combat.shove()


## [kind, hint] of the nearest thing worth pressing F for (unified Pass 5 contextual key).
func _interaction() -> Array[String]:
	if is_eliminated() or _state == GameTypes.MovementState.DOWNED:
		return ["", ""]
	if is_piloting():
		return ["plane_leave", "F: leave the seat"]
	if is_carrying_ally():
		return ["drop", "F: let go"]
	if _mortal:
		var mine: PowerCore = _respawn.get_core()
		return ["reclaim", "F: take back the suit"] if mine != null and mine.global_position.distance_to(global_position) < 4.0 else ["", ""]
	var friend: PetrelHero = _nearest_kickable()
	if friend != null and (friend.get_movement_state() != GameTypes.MovementState.DOWNED or Input.is_action_pressed("jet_boost")):
		return ["punt", "F: punt"]
	if _nearest_downed() != null:
		return ["revive", "F: revive teammate   SHIFT + F: punt"]
	if get_ride() != null and _ride.near_seat(_place):
		return ["plane_fly", "F: fly the plane"]
	if get_ride() != null and _ride.near_lever(_place):
		return ["plane_door", "F: close the ramp" if _ride.is_door_open() else "F: open the ramp"]
	if _combat.get_held() != null:
		return ["hurl", "F: throw"]
	if _combat.has_finishable():
		return ["finish", "F: finisher"]
	if _nearest_core() != null:
		return ["scoop", "F: absorb core"]
	if _combat.has_tractor_target():
		return ["grab", "F: grab"]
	if is_in_lobby() and is_in_zone("armory_bay"):
		return ["bay", "F: suit up"]
	if is_in_lobby() and is_in_zone("launch_ring") and (get_tree().get_first_node_in_group("net_manager") as NetManager).is_captain():
		return ["launch", "F: launch now"]
	if is_in_zone("armory_pad"):
		return ["terminal", "F: armory bench"]
	var lair: Node3D = _nearest_lair()
	if lair != null:
		var locked: bool = (get_tree().get_first_node_in_group("run_director") as RunDirector).is_boss_locked(StringName(str(lair.get_meta("boss_id"))))
		return ["", "Sealed: beat the other seven first"] if locked else ["challenge_lair", "F: challenge %s" % str(lair.get_meta("boss_name", "Boss"))]
	if Fx.nearest(get_tree(), &"enemies", global_position, 3.2) != null:
		return ["shove", "F: shove"]
	return ["", ""]


func _nearest_lair() -> Node3D:
	if is_in_lobby():
		return null
	for node: Node in get_tree().get_nodes_in_group("boss_lairs"):
		var lair: Node3D = node as Node3D
		if lair != null and lair.global_position.distance_to(global_position) < 26.0:
			var bid: StringName = StringName(str(lair.get_meta("boss_id", "")))
			var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
			if director.get_boss_by_id(bid) == null and not director.is_boss_beaten(bid):
				return lair
	return null


func _update_debug_hitbox() -> void:
	if not BossBase.debug_hitboxes:
		if _debug_wire != null:
			_debug_wire.visible = false
		return
	if _debug_wire == null:
		_debug_wire = MeshInstance3D.new()
		_debug_wire.top_level = true
		_debug_wire.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var mat: StandardMaterial3D = StandardMaterial3D.new()
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.albedo_color = Color(0.25, 0.9, 1.0)
		mat.no_depth_test = true
		_debug_wire.material_override = mat
		_debug_wire.mesh = ImmediateMesh.new()
		add_child(_debug_wire)
	_debug_wire.visible = true
	var cap: CapsuleShape3D = _shape.shape as CapsuleShape3D if _shape != null else null
	if cap == null:
		return
	var im: ImmediateMesh = _debug_wire.mesh as ImmediateMesh
	im.clear_surfaces()
	im.surface_begin(Mesh.PRIMITIVE_LINES)
	var c: Vector3 = _shape.global_position
	var r: float = cap.radius
	var hh: float = cap.height * 0.5
	for y_off: float in [-hh, 0.0, hh]:
		for s: int in 10:
			var a0: float = float(s) * TAU / 10.0
			var a1: float = float(s + 1) * TAU / 10.0
			im.surface_add_vertex(c + Vector3(cos(a0) * r, y_off, sin(a0) * r))
			im.surface_add_vertex(c + Vector3(cos(a1) * r, y_off, sin(a1) * r))
	im.surface_end()


func _nearest_core() -> Node3D:
	for core: Node3D in Fx.near(get_tree(), &"pickups", global_position + Vector3.UP, 5.0):
		if core is SuperChargeCore or core is PrismCore:
			return core
	return null


func _nearest_kickable() -> PetrelHero:
	for node: Node in get_tree().get_nodes_in_group("heroes"):
		var friend: PetrelHero = node as PetrelHero
		if friend != self and not friend.is_eliminated() and friend.is_kickable() and friend.global_position.distance_to(global_position) < 3.2:
			return friend
	return null


func _nearest_downed() -> PetrelHero:
	for mate: Node3D in Fx.near(get_tree(), &"heroes", global_position, 3.5):
		if mate != self and (mate as PetrelHero).get_movement_state() == GameTypes.MovementState.DOWNED and not (mate as PetrelHero).is_eliminated():
			return mate as PetrelHero
	return null


## An ally pressed F next to this downed hero: three presses, or one press and a few seconds close by.
@rpc("any_peer", "call_local", "reliable")
func field_revive() -> void:
	if is_local():
		_respawn.help(1.0)


@rpc("any_peer", "call_local", "reliable")
func let_go() -> void:
	_let_go_ms = Time.get_ticks_msec()


# --- Forces & Superhero Hits (Pass 4) ------------------------------------------------------------

func apply_external_impulse(v: Vector3, tag: String = "") -> void:
	if not is_local() or is_eliminated() or _combat.is_ramming():
		return
	var hit_tag: String = _resolve_hit_tag(tag, v)
	if hit_tag == "launch" and _state != GameTypes.MovementState.DOWNED and not _mortal:
		_begin_superhero_launch(v)
		return
	velocity += v
	if hit_tag == "stagger" and _state != GameTypes.MovementState.DOWNED and not _mortal and not is_hit_immune():
		_stagger_left = maxf(_stagger_left, GameConfig.num("hero_hit_rules.stagger_s", 0.35))
		broadcast_anim("stall_tumble", _stagger_left, true)
		_camera.add_shake(0.28)


func _resolve_hit_tag(source_tag: String, impulse: Vector3) -> String:
	if not source_tag.is_empty():
		var tags: Dictionary = GameConfig.section("hit_tags")
		if tags.has(source_tag):
			return str(tags[source_tag])
	if impulse.length() >= RAGDOLL_THRESHOLD:
		return "launch"
	if impulse.length() >= 12.0:
		return "stagger"
	return "chip"


## `own_speed`: a slip goes as fast as it goes, a hit always throws properly.
func _begin_superhero_launch(impulse: Vector3, own_speed: bool = false) -> void:
	if is_hit_immune() or _hit_phase == GameTypes.HitPhase.DOWN or _hit_phase == GameTypes.HitPhase.GET_UP:
		velocity += impulse * 0.35
		return
	_combat.cancel_slam()
	var dir: Vector3 = impulse.normalized() if impulse.length_squared() > 0.01 else Vector3(-sin(_facing), 0.25, -cos(_facing)).normalized()
	var flat_dir: Vector3 = Vector3(dir.x, 0.0, dir.z)
	if flat_dir.length_squared() < 0.01:
		flat_dir = Vector3(-sin(_facing), 0.0, -cos(_facing))
	flat_dir = flat_dir.normalized()
	_hit_dir = flat_dir
	# Face opposite to travel direction so the tumble is authentically back-first.
	_facing = atan2(-flat_dir.x, -flat_dir.z)
	var min_spd: float = 0.0 if own_speed else GameConfig.num("hero_hit_rules.launch_min_speed", 24.0)
	var lift: float = 0.0 if own_speed else GameConfig.num("hero_hit_rules.launch_lift", 9.0)
	var launch_spd: float = maxf(min_spd, Vector2(impulse.x, impulse.z).length())
	velocity = flat_dir * launch_spd + Vector3.UP * maxf(lift, impulse.y)
	_hit_air_age = 0.0
	_ragdoll_s = 0.0
	_slapstick.launched(_launch_culprit)
	_set_hit_phase(GameTypes.HitPhase.LAUNCH, GameConfig.num("hero_hit_rules.max_launch_air_s", 2.6))
	set_state(GameTypes.MovementState.RAGDOLL, GameConfig.num("hero_hit_rules.max_launch_air_s", 2.6))
	_camera.add_shake(0.55)
	VfxManager.sound("wall_splat", global_position)


func _check_launch_impact(speed: float) -> void:
	# Small destructible props smash straight through on contact; large solids stop the hero.
	var small_hp: float = GameConfig.num("hero_hit_rules.small_prop_max_hp", 160.0)
	for prop: Node3D in Fx.near(get_tree(), &"destructible_props", global_position + Vector3.UP, 2.0):
		var php: float = float(prop.call("get_hp")) if prop.has_method("get_hp") else 100.0
		if php <= small_hp and prop.has_method("apply_damage"):
			PhysicsImpactBus.impact(prop, _peer_id, php + 50.0, "hero_tumble_smash", velocity * 0.7, prop.global_position)
	if _hit_air_age < 0.14:
		return
	var hit_wall: bool = is_on_wall()
	var hit_floor: bool = is_on_floor() and velocity.y <= 2.0
	if not hit_wall and not hit_floor:
		return
	if _slapstick.touched(hit_wall, speed):
		return
	var impact_speed: float = speed
	var down_speed: float = absf(velocity.y)
	if hit_wall:
		var n: Vector3 = get_wall_normal()
		velocity = n * 4.5 + Vector3.DOWN * 3.0
		VfxManager.spark(global_position + Vector3.UP, n, Color(1.0, 0.78, 0.48), 16)
	else:
		velocity = velocity * 0.25
	VfxManager.dust(global_position, 3.6)
	VfxManager.sound("wall_splat", global_position)
	_camera.add_shake(0.65)
	# Ragdoll impacts hurt: wall or floor, think of the sky.
	var own_crash: bool = _launch_culprit <= 0
	var dmg: float = 0.0
	if hit_wall:
		dmg = maxf(0.0, impact_speed - _rule("wall_damage_min_speed", 16.0)) * _rule("wall_damage_per_mps", 1.8)
	else:
		dmg = maxf(0.0, maxf(down_speed, impact_speed * 0.6) - _rule("ragdoll_floor_min_speed", 16.0)) * _rule("ragdoll_floor_damage_per_mps", 2.0)
	_apply_impact_damage(minf(dmg, _rule("impact_damage_max", 70.0)), "wall_crash" if hit_wall else "ragdoll_impact", own_crash)
	_kick_knock(clampf(0.4 + impact_speed / 50.0, 0.4, 1.15), 0.95)
	_set_hit_phase(GameTypes.HitPhase.IMPACT, GameConfig.num("hero_hit_rules.impact_hold_s", 0.16))


func _tick_hit_phases(delta: float) -> void:
	_hit_phase_left -= delta
	_ragdoll_s += delta
	if _try_restart():
		return
	match _hit_phase:
		GameTypes.HitPhase.LAUNCH:
			_hit_air_age += delta
			if _hit_phase_left <= 0.0:
				_set_hit_phase(GameTypes.HitPhase.DOWN, randf_range(GameConfig.num("hero_hit_rules.down_min_s", 1.5), GameConfig.num("hero_hit_rules.down_max_s", 2.5)))
		GameTypes.HitPhase.IMPACT:
			if _hit_phase_left <= 0.0:
				_set_hit_phase(GameTypes.HitPhase.DOWN, randf_range(GameConfig.num("hero_hit_rules.down_min_s", 1.5), GameConfig.num("hero_hit_rules.down_max_s", 2.5)))
		GameTypes.HitPhase.DOWN:
			# Allow quick tech get-up via ALT after being down at least 0.8 s. Petrel has no ALT: he mashes Space.
			var down_min: float = GameConfig.num("hero_hit_rules.down_min_s", 1.5)
			if _hit_phase_left <= down_min - 0.8 and _input_enabled and not is_petrel() and Input.is_action_just_pressed("air_brake_roll"):
				_hit_phase_left = 0.0
			if _input_enabled:
				_hit_phase_left -= _slapstick.mash()
			if _hit_phase_left <= 0.0:
				_set_hit_phase(GameTypes.HitPhase.GET_UP, GameConfig.num("hero_hit_rules.get_up_s", 0.65))
		GameTypes.HitPhase.GET_UP:
			if _hit_phase_left <= 0.0:
				_finish_hit_recovery()
		_:
			if _state_left <= 0.0:
				_finish_hit_recovery()


func _set_hit_phase(phase: int, duration_s: float) -> void:
	_hit_phase = phase
	_hit_phase_left = duration_s
	_animator.set_hit_phase(phase, _hit_dir)
	if is_local() and multiplayer.has_multiplayer_peer() and not (multiplayer.multiplayer_peer is OfflineMultiplayerPeer):
		_rpc_hit_phase.rpc(phase, _hit_dir)


## Out of a tumble at once, with this much speed left.
func get_up_now(speed: Vector3) -> void:
	velocity = speed
	_finish_hit_recovery()


func tumble(impulse: Vector3) -> void:
	if is_local() and not is_eliminated() and not _mortal and _state != GameTypes.MovementState.DOWNED:
		_begin_superhero_launch(impulse, true)


## Nothing left on the body to take the wall.
func super_splat() -> void:
	velocity = Vector3.ZERO
	_hit_phase = GameTypes.HitPhase.NONE
	_animator.set_hit_phase(GameTypes.HitPhase.NONE, _hit_dir)
	_hp = 0.0
	_respawn.on_hp_depleted()


## A friend's boot: out of trouble, and never deadly.
@rpc("any_peer", "call_local", "reliable")
func punted(way: Vector3) -> void:
	var from: int = multiplayer.get_remote_sender_id()
	if not is_local() or is_eliminated() or not way.is_finite() or not is_kickable():
		return
	way = way.limit_length(34.0)
	_slapstick.harmless()
	CookedLedger.punted_by(_peer_id, from if from != 0 else _peer_id)
	if _state == GameTypes.MovementState.DOWNED:
		velocity = way
		global_position += Vector3.UP * 0.2
		return
	_hit_phase = GameTypes.HitPhase.NONE
	_hit_immunity_until_ms = 0
	_launch_culprit = 0
	_begin_superhero_launch(way)


func is_kickable() -> bool:
	return _state == GameTypes.MovementState.DOWNED or (_state == GameTypes.MovementState.RAGDOLL and _hit_phase in [GameTypes.HitPhase.DOWN, GameTypes.HitPhase.IMPACT])


func _finish_hit_recovery() -> void:
	_hit_phase = GameTypes.HitPhase.NONE
	_hit_phase_left = 0.0
	_hit_immunity_until_ms = Time.get_ticks_msec() + int(GameConfig.num("hero_hit_rules.immunity_s", 2.5) * 1000.0)
	_animator.set_hit_phase(GameTypes.HitPhase.NONE, _hit_dir)
	if is_local() and multiplayer.has_multiplayer_peer() and not (multiplayer.multiplayer_peer is OfflineMultiplayerPeer):
		_rpc_hit_phase.rpc(GameTypes.HitPhase.NONE, _hit_dir)
	set_state(GameTypes.MovementState.GROUNDED if is_on_floor() else _air_state())


@rpc("any_peer", "call_remote", "reliable")
func _rpc_hit_phase(phase: int, dir: Vector3) -> void:
	_hit_phase = phase
	_hit_dir = dir
	if _animator != null:
		_animator.set_hit_phase(phase, dir)


func apply_knockback(impulse: Vector3) -> void:
	apply_external_impulse(impulse)


func apply_harpoon_tether(anchor_pos: Vector3, duration_s: float) -> void:
	if Time.get_ticks_msec() < _invulnerable_until_ms:
		return
	_tether_anchor = anchor_pos
	_tether_left = duration_s


func release_harpoon() -> void:
	_tether_left = 0.0


func is_tethered() -> bool:
	return _tether_left > 0.0


func _pull_tether(delta: float) -> void:
	_tether_left = maxf(0.0, _tether_left - delta)
	if _tether_left > 0.0:
		velocity = velocity.lerp((_tether_anchor - global_position).normalized() * 18.0, minf(1.0, 4.0 * delta))


## Unarmoured or downed heroes grab on to any ally flying close by. Jumping lets go.
func _carry_by_ally() -> void:
	if not _mortal and _state != GameTypes.MovementState.DOWNED:
		return
	if (_input_enabled and Input.is_action_pressed("jump_ascend")) or Time.get_ticks_msec() - _let_go_ms < 1500:
		return
	for other: Node in get_tree().get_nodes_in_group("heroes"):
		var carrier: PetrelHero = other as PetrelHero
		if carrier != self and carrier.is_armored() and carrier.is_flying() and carrier.global_position.distance_to(global_position) < GameConfig.num("hero_iron_man.combat.air_catch_radius_m", 4.5):
			velocity = (carrier.global_position + Vector3.DOWN * 1.6 - global_position) * 12.0
			return


func is_carrying_ally() -> bool:
	if not is_inside_tree() or not is_armored() or not is_flying():
		return false
	for other: Node in get_tree().get_nodes_in_group("heroes"):
		if other != self and not (other as PetrelHero).is_armored() and not (other as PetrelHero).is_eliminated() and (other as PetrelHero).global_position.distance_to(global_position) < 3.0:
			return true
	return false


# --- Damage --------------------------------------------------------------------------------------

func apply_damage(payload: Dictionary) -> void:
	if not is_local() or is_eliminated() or _state == GameTypes.MovementState.DOWNED:
		return
	if Time.get_ticks_msec() < _invulnerable_until_ms or _respawn.is_smoked() or CutsceneDirector.is_playing():
		return
	var source: int = int(payload.get("source_peer_id", 0))
	var impulse: Vector3 = payload.get("impulse", Vector3.ZERO)
	var amount: float = float(payload.get("amount", 0.0))
	var source_tag: String = str(payload.get("source_tag", ""))
	var companion: Node = get_tree().get_first_node_in_group("jarvis_wingman")
	if companion != null:
		amount -= float(companion.call("absorb_with_aegis", amount, self))
	if is_armored() and CookedLedger.lacks(_peer_id, CookedLedger.Plate.CHEST):
		amount *= GameConfig.num("cooked.no_chest_damage", 1.35)
	elif is_armored():
		amount = _combat.absorb(amount)
	if impulse.length() > 14.0:
		impulse *= _slapstick.push_mult()
	var hit_tag: String = _resolve_hit_tag(source_tag, impulse)
	if impulse.length() > 0.5 or hit_tag == "launch":
		if source > 0 and source != _peer_id and is_armored() and not CookedLedger.is_cooked(_peer_id) and source_tag != "fastball_toss" and impulse.length() < GameConfig.num("cooked.friend_launch_min", 20.0):
			# A friend's splash nudges a suited hero, it takes a real blow to throw one.
			impulse *= 0.4
			source_tag = "bounce"
		if source > 0 and impulse.length() > 14.0:
			_begin_launch(source)
		apply_external_impulse(impulse, source_tag)
	if amount <= 0.0:
		return
	_last_hit_ms = Time.get_ticks_msec()
	_hp -= amount
	# Towards whoever did it: against the push, or else where the blow landed.
	var struck_at: Vector3 = payload.get("hit_position", Vector3.ZERO)
	hurt_from.emit(-(payload.get("impulse", Vector3.ZERO) as Vector3) if (payload.get("impulse", Vector3.ZERO) as Vector3).length() > 0.5 else struck_at - global_position, amount)
	if hit_tag != "launch" and _animator != null:
		_animator.play_hit_reaction()
	_camera.add_shake(clampf(amount / 90.0, 0.08, 0.6))
	if is_in_lobby():
		_hp = maxf(1.0, _hp)
	elif _hp <= 0.0:
		_hp = 0.0
		_combat.cancel_slam()
		_kick_knock(1.0, 1.1)
		_respawn.on_hp_depleted()


func heal(amount: float) -> void:
	if _state != GameTypes.MovementState.DOWNED and not is_eliminated():
		_hp = minf(_max_hp, _hp + amount)


func repair_full() -> void:
	if _mortal or is_eliminated():
		return
	_hp = _max_hp
	_combat.energy = 100.0
	_combat.heat = 0.0
	_splatter = 0.0


func revive(fraction: float) -> void:
	set_state(GameTypes.MovementState.GROUNDED)
	_hp = _max_hp * fraction


func become_mortal(at: Vector3) -> void:
	leave_ride()
	_mortal = true
	_max_hp = GameConfig.num("hero_iron_man.mortal_max_hp", 60.0)
	_hp = _max_hp
	global_position = at + Vector3.UP * 0.1
	reset_physics_interpolation()
	velocity = Vector3.ZERO
	_animator.set_mortal(true)
	set_state(GameTypes.MovementState.MORTAL_DEPOWERED)
	_publish_visuals()


func rearm() -> void:
	_mortal = false
	_max_hp = _suit_hp()
	_animator.set_mortal(false)
	set_state(GameTypes.MovementState.GROUNDED)
	repair_full()
	_publish_visuals()


func vanish() -> void:
	leave_ride()
	visible = false
	_shape.set_deferred("disabled", true)
	velocity = Vector3.ZERO
	_publish_visuals()


func reappear(at: Vector3, protection_s: float = 5.0) -> void:
	visible = true
	if _shape != null:
		_shape.disabled = false
	_mortal = false
	_max_hp = _suit_hp()
	_animator.set_mortal(false)
	if is_local():
		CookedLedger.clean(_peer_id)
	_hit_phase = GameTypes.HitPhase.NONE
	_hit_phase_left = 0.0
	_invulnerable_until_ms = Time.get_ticks_msec() + int(protection_s * 1000.0)
	_hit_immunity_until_ms = _invulnerable_until_ms
	set_state(GameTypes.MovementState.GROUNDED)
	var floor_y: float = safe_ground_y(at)
	recall_to(Vector3(at.x, maxf(at.y, floor_y + 0.15), at.z))
	_spawn_settle_ticks = maxi(_spawn_settle_ticks, 3)
	repair_full()
	_publish_visuals()


func recall_to(at: Vector3) -> void:
	leave_ride()
	_sky_drop = false
	_guided = false
	_roll_left = 0.0
	if _shape != null and not is_eliminated() and not _respawn.is_respawning():
		_shape.disabled = false
	var target: Vector3 = at
	var floor_y: float = safe_ground_y(target)
	if target.y < floor_y + 0.12:
		target.y = floor_y + 0.15
	global_position = target
	velocity = Vector3.ZERO
	if target.y <= floor_y + 1.5:
		_spawn_settle_ticks = maxi(_spawn_settle_ticks, 2)
	reset_physics_interpolation()
	if is_flying() or _state == GameTypes.MovementState.ICING_STALL or _state == GameTypes.MovementState.RAGDOLL:
		set_state(GameTypes.MovementState.GROUNDED)


func _update_wear(delta: float) -> void:
	if is_in_lobby() and Time.get_ticks_msec() - _last_hit_ms > LOBBY_HEAL_DELAY_MS:
		heal(60.0 * delta)
	if global_position.y < -40.0:
		var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
		var safe: Vector3 = director.get_nearest_respawn_point(global_position) if (director != null and director.has_method("get_nearest_respawn_point")) else Vector3(5.0, 0.35, 3.0)
		recall_to(safe)
	var ratio: float = _hp / maxf(1.0, _max_hp)
	var critical: bool = is_armored() and ratio < GameConfig.num("hero_iron_man.combat.battle_damage_hp_threshold", 0.35)
	if critical != _critical:
		_critical = critical
		_animator.set_critical(critical)
		GameEvents.hero_battle_damage_state.emit(_peer_id, critical)
	_wear = move_toward(_wear, 1.0 if critical else clampf(1.0 - ratio, 0.0, 0.6), delta * 0.8)
	if is_in_zone("water") or is_in_zone("steam"):
		_splatter = move_toward(_splatter, 0.0, delta * 0.6)
	if _frame % 6 == 0:
		_animator.set_wear(_wear, _splatter)
		_animator.set_glow(1.0 + (1.5 if _combat.is_overdriven() else 0.0) + (0.6 if _respawn.is_last_stand() else 0.0))


func _on_gore(payload: Dictionary) -> void:
	if (payload.get("position", Vector3.INF) as Vector3).distance_to(global_position) < 8.0:
		_splatter = minf(1.0, _splatter + 0.12)


func set_phase(phase: int) -> void:
	_phase = phase


func _on_phase_changed(phase: int) -> void:
	if phase == GameTypes.GamePhase.ACTIVE_RUN and _phase == GameTypes.GamePhase.LOBBY_DANGER_ROOM:
		set_origin_tier(GameTypes.OriginTier.MK1_SCRAP)
		repair_full()
	_phase = phase


# --- Friendly launches ---------------------------------------------------------------------------

func _begin_launch(culprit: int) -> void:
	_launch_culprit = culprit
	_launch_from = global_position
	_launch_points = PackedVector3Array([Vector3.ZERO])
	_launch_speed = 0.0
	_launch_age = 0.0


func _track_launch(delta: float) -> void:
	if _launch_culprit == 0:
		return
	_launch_age += delta
	_launch_speed = maxf(_launch_speed, velocity.length())
	if _frame % 8 == 0 and _launch_points.size() < 64:
		_launch_points.append(global_position - _launch_from)
	if (_launch_age > 0.4 and (is_on_floor() or _state != GameTypes.MovementState.RAGDOLL)) or _launch_age > 8.0:
		_launch_points.append(global_position - _launch_from)
		var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
		if net != null:
			net.report_launch(_launch_culprit, _peer_id, global_position.distance_to(_launch_from), _launch_speed, _launch_points)
		_launch_culprit = 0


# --- Network snapshots ---------------------------------------------------------------------------

func get_motion_snapshot() -> Array:
	var flags: int = 0
	if is_on_floor():
		flags |= 1
	if _animator != null and _animator.is_upper_layer_active():
		flags |= 2
	if _guided:
		flags |= 4
	var pitch_q: int = clampi(int(round((get_aim_direction().y + 1.0) * 127.0)), 0, 255)
	flags |= (pitch_q << 8)
	flags |= ((_hit_phase & 7) << 16)
	return [global_position, velocity, _facing, _state + (100 if is_eliminated() else 0), _hp, get_origin_tier() + (10 if _mortal else 0), _combat.get_beam_end(), flags, _place if get_ride() != null else Vector3.INF]


func apply_motion_snapshot(snapshot: Array) -> void:
	_remote = snapshot


func _follow_ride(delta: float) -> void:
	var place: Vector3 = _remote[8] if _remote.size() >= 9 else Vector3.INF
	if not place.is_finite():
		_ride = null
		return
	if get_ride() == null:
		_ride = get_tree().get_first_node_in_group("planes") as DwarfPlane
		_place = place
	_place = _place.lerp(place, 1.0 - exp(-14.0 * delta))


func _follow_snapshot(delta: float) -> void:
	if _remote.is_empty():
		return
	velocity = _remote[1]
	_follow_ride(delta)
	var target: Vector3 = (_remote[0] as Vector3) + velocity * 0.05
	if get_ride() != null:
		global_position = _ride.to_global(_place)
	else:
		global_position = target if global_position.distance_to(target) > 25.0 else global_position.lerp(target, 1.0 - exp(-14.0 * delta))
	_facing = _remote[2]
	_state = int(_remote[3]) % 100
	_remote_eliminated = int(_remote[3]) >= 100
	_hp = _remote[4]
	visible = not _remote_eliminated
	var mortal: bool = int(_remote[5]) >= 10
	if mortal != _mortal:
		_mortal = mortal
		_animator.set_mortal(mortal)
	_animator.set_origin_tier(int(_remote[5]) % 10)
	_combat.show_remote_beam(_remote[6])
	var on_floor_sync: bool = (int(_remote[7]) & 1) != 0 if _remote.size() >= 8 else absf(velocity.y) < 0.5
	if _remote.size() >= 8 and (int(_remote[7]) & 2) != 0:
		var pitch_y: float = float((int(_remote[7]) >> 8) & 255) / 127.0 - 1.0
		var horiz: float = sqrt(maxf(0.0, 1.0 - pitch_y * pitch_y))
		_animator.set_aim_target(Vector3(sin(_facing) * horiz, pitch_y, cos(_facing) * horiz), 0.15)
	if _remote.size() >= 8:
		var remote_hit: int = (int(_remote[7]) >> 16) & 7
		if remote_hit != _hit_phase:
			_hit_phase = remote_hit
			_animator.set_hit_phase(_hit_phase, _hit_dir)
		_guided = (int(_remote[7]) & 4) != 0
		_animator.set_guided_fall(_guided)
		var look_y: float = float((int(_remote[7]) >> 8) & 255) / 127.0 - 1.0
		var flat: float = sqrt(maxf(0.0, 1.0 - look_y * look_y))
		_animator.set_look(Vector3(sin(_facing) * flat, look_y, cos(_facing) * flat))
	_animator.update_pose(_state, velocity, _facing, on_floor_sync, deg_to_rad(_kit.max_roll_bank_deg), delta)

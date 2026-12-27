class_name HalyardWingman
extends Node3D

## Halyard, the solo wingman: scatter blasters, tow line, stasis nets, prism relay, drones and an aegis bubble.
## Steps aside as soon as a second player joins. An eliminated player can fly it in the Last Stand.

const PEER_CHECK_S: float = 1.0
const PRISM_SECONDS: float = 6.0
const PRISM_COOLDOWN_S: float = 10.0
const NET_COOLDOWN_S: float = 9.0
const VALKYRIE_COOLDOWN_S: float = 30.0
const AEGIS_COOLDOWN_S: float = 25.0
const TOW_SECONDS: float = 6.0
const BLASTER_RANGE_M: float = 24.0
const BOLT: Color = Color(0.45, 1.0, 0.78)

var _owner_peer: int = 1
var _tier: int = 1
var _active: bool = true
var _phase: int = GameTypes.GamePhase.LOBBY_DANGER_ROOM
var _velocity: Vector3 = Vector3.ZERO
var _pilot: int = 0
var _pilot_move: Vector3 = Vector3.ZERO
var _pilot_fire: bool = false
var _check: float = 0.0
var _fire_cd: float = 0.0
var _net_cd: float = 4.0
var _blink_cd: float = 0.0
var _prism_left: float = 0.0
var _prism_cd: float = 0.0
var _drone_left: float = 0.0
var _drone_cd: float = 0.0
var _drone_tick: float = 0.0
var _aegis_hp: float = 0.0
var _aegis_left: float = 0.0
var _aegis_cd: float = 0.0
var _aegis_target: Node3D
var _tow_left: float = 0.0
var _spin_left: float = 0.0
var _toast_ready_ms: Dictionary = {}
var _clip_until_ms: int = 0

var _model: Node3D
var _player: AnimationPlayer
var _prism_mesh: MeshInstance3D
var _bubble: MeshInstance3D
var _tow_line: MeshInstance3D
var _drones: Array[MeshInstance3D] = []


func setup(owner_peer_id: int = 1) -> void:
	_owner_peer = owner_peer_id


func _ready() -> void:
	add_to_group("jarvis_wingman")
	_model = Identity.model(Identity.COMPANION_MODEL, Vector3(0.8, 0.8, 0.8), Color(0.3, 0.8, 1.0))
	add_child(_model)
	_player = _model.find_child("AnimationPlayer", true, false) as AnimationPlayer
	if _player != null:
		_player.playback_default_blend_time = 0.2
		for clip: String in ["hover_skate_idle", "tow_carry"]:
			if _player.has_animation(clip):
				_player.get_animation(clip).loop_mode = Animation.LOOP_LINEAR
	_socket("Socket_ThrusterRing").add_child(Fx.trail(Color(BOLT, 0.6), 0.14, 0.5))
	_prism_mesh = Fx.mesh(Fx.tube(0.01, 1.6, 0.8), Fx.glow(Color(1.0, 0.85, 0.5), 3.0, 0.45))
	(_prism_mesh.mesh as CylinderMesh).radial_segments = 3
	_prism_mesh.position.y = 1.6
	_prism_mesh.visible = false
	add_child(_prism_mesh)
	Fx.smooth(self, [_player])
	_bubble = Fx.mesh(Fx.ball(1.0), Fx.glow(BOLT, 0.8, 0.16))
	_bubble.top_level = true
	_bubble.visible = false
	add_child(_bubble)
	_tow_line = Fx.mesh(Fx.tube(0.04, 1.0), Fx.glow(BOLT, 3.0, 0.8))
	_tow_line.top_level = true
	_tow_line.visible = false
	add_child(_tow_line)
	GameEvents.game_phase_changed.connect(func(phase: int) -> void: _phase = phase)
	GameEvents.jarvis_tier_upgraded.connect(_on_tier)
	GameEvents.hero_mortal_respawned.connect(_on_mortal)
	GameEvents.hero_telemetry_updated.connect(_on_telemetry)
	GameEvents.compound_core_hp_changed.connect(_on_core_hp)
	GameEvents.friendly_launch_recorded.connect(func(_c: int, _v: int, _d: float, _s: float) -> void: _toast("friendly_launch"))
	GameEvents.boss_armor_plate_dropped.connect(func(_id: int, _at: Vector3) -> void: _toast("plate_drop"))
	GameEvents.desperate_last_stand_triggered.connect(func() -> void: _toast("last_stand"))
	GameEvents.boss_awakened.connect(func(ascended: bool, _at: Vector3) -> void: _toast("supercharged_boss" if ascended else ""))
	GameEvents.aerial_execution_triggered.connect(func(_p: int, _at: Vector3) -> void: _toast("aerial_execution"))
	GameEvents.colossus_rising_started.connect(func(_at: Vector3, _s: float) -> void: _toast("early_rise"))
	GameEvents.overlord_mode_exited.connect(func(peer: int) -> void: set_manual_pilot(peer, false))
	multiplayer.peer_connected.connect(func(_id: int) -> void: _refresh_presence())
	multiplayer.peer_disconnected.connect(func(_id: int) -> void: _refresh_presence())
	_refresh_presence.call_deferred()


func _socket(socket: String) -> Node3D:
	var found: Node3D = _model.find_child(socket, true, false) as Node3D
	return found if found != null else _model


# --- API -----------------------------------------------------------------------------------------

func get_tier() -> int:
	return _tier


func is_active() -> bool:
	return _active


func get_visual_state() -> Dictionary:
	var state: GameTypes.PlayerVisualState = GameTypes.PlayerVisualState.new()
	state.peer_id = Identity.COMPANION_PEER_ID
	state.display_name = Identity.COMPANION_NAME
	state.is_jarvis = true
	state.origin_tier = _tier - 1
	return state.to_dict()


func is_prism_relay_active() -> bool:
	return _active and _prism_left > 0.0


func get_prism_relay_position() -> Vector3:
	return global_position + Vector3.UP * 1.6


func deploy_prism() -> bool:
	if not _active or _tier < 2 or _prism_cd > 0.0 or _prism_left > 0.0:
		return false
	_prism_left = PRISM_SECONDS
	_prism_cd = PRISM_COOLDOWN_S + PRISM_SECONDS
	_clip("prism_deploy_spread", PRISM_SECONDS)
	_toast("prism_ready")
	GameEvents.jarvis_prism_relay_active.emit(true, get_prism_relay_position())
	return true


func refract_ability(ability_tag: StringName, origin: Vector3, dir: Vector3, _power: float) -> Dictionary:
	var hit: Dictionary = PrismRelayInterface.ray_hits_active_relay(get_tree(), origin, dir, 60.0, 3.0)
	if not is_prism_relay_active() or not bool(hit["hit"]):
		return {"accepted": false, "multiplier": 1.0, "impact_position": Vector3.ZERO, "kind": &"none"}
	var kind: StringName = &"crossed_unibeam" if ability_tag == &"unibeam" else ability_tag
	return {"accepted": true, "multiplier": GameConfig.num("jarvis_companion.prism_relay_damage_mult", 1.85), "impact_position": get_prism_relay_position(), "kind": kind}


## Soaks damage for whoever the bubble currently covers. Returns the absorbed amount.
func absorb_with_aegis(amount: float, target: Node3D = null) -> float:
	if _aegis_hp <= 0.0 or not is_instance_valid(_aegis_target) or (target != null and target != _aegis_target):
		return 0.0
	var soaked: float = minf(_aegis_hp, amount)
	_aegis_hp -= soaked
	return soaked


func apply_damage(payload: Dictionary) -> void:
	if (payload.get("impulse", Vector3.ZERO) as Vector3).length() > 15.0:
		_spin_left = 1.5
		_velocity += (payload["impulse"] as Vector3) * 0.5
		_clip("ragdoll_spark_spin", 1.5)


func set_manual_pilot(peer_id: int, enabled: bool) -> void:
	if enabled and _active:
		_pilot = peer_id
	elif _pilot == peer_id:
		_pilot = 0
	_pilot_move = Vector3.ZERO
	_pilot_fire = false


func is_manual_piloted() -> bool:
	return _pilot != 0


func get_pilot_peer() -> int:
	return _pilot


func apply_pilot_input(move_vec: Vector3, fire_primary: bool, fire_stasis: bool, deploy_prism_now: bool) -> void:
	_pilot_move = move_vec.limit_length(1.0)
	_pilot_fire = fire_primary
	if fire_stasis:
		_cast_net(global_position + _velocity.normalized() * 8.0)
	if deploy_prism_now:
		deploy_prism()


# --- Events --------------------------------------------------------------------------------------

func _refresh_presence() -> void:
	var peers: int = 1 + (multiplayer.get_peers().size() if multiplayer.has_multiplayer_peer() else 0)
	_active = peers < int(GameConfig.num("jarvis_companion.deploy_below_player_count", 2.0))
	visible = _active


func _on_tier(tier: int) -> void:
	_tier = clampi(tier, 1, 3)
	_toast("upgrade")


func _on_mortal(_peer: int, _crater: Vector3) -> void:
	_tow_left = TOW_SECONDS
	_toast("tow_rescue")


func _on_telemetry(_peer: int, hp: float, max_hp: float, _e: float, _h: float, _s: float, _a: float, _m: int, state: int) -> void:
	if state == GameTypes.MovementState.ICING_STALL:
		_toast("icing_stall")
	if hp < max_hp * 0.25 and state != GameTypes.MovementState.DOWNED:
		_raise_aegis(_nearest_hero())


func _on_core_hp(hp: float, max_hp: float) -> void:
	if hp < max_hp:
		_raise_aegis(get_tree().get_first_node_in_group("compound_core") as Node3D)


func _toast(category: String) -> void:
	if not _active or not Identity.LINES.has(category):
		return
	var now: int = Time.get_ticks_msec()
	if now < int(_toast_ready_ms.get(category, 0)):
		return
	_toast_ready_ms[category] = now + int(GameConfig.num("jarvis_companion.toast_cooldown_s", 7.0) * 1000.0)
	GameEvents.jarvis_toast_emitted.emit(String(Identity.LINES[category]), category)


# --- Behaviour -----------------------------------------------------------------------------------

func _nearest_hero() -> Node3D:
	var best: Node3D = null
	var best_d: float = INF
	for hero: Node in get_tree().get_nodes_in_group("heroes"):
		if bool(hero.call("is_eliminated")):
			continue
		var d: float = (hero as Node3D).global_position.distance_to(global_position)
		if d < best_d:
			best_d = d
			best = hero as Node3D
	return best


func _physics_process(delta: float) -> void:
	_check += delta
	if _check >= PEER_CHECK_S:
		_check = 0.0
		_refresh_presence()
	if not _active:
		_bubble.visible = false
		return
	for timer: String in ["_fire_cd", "_net_cd", "_blink_cd", "_prism_cd", "_drone_cd", "_aegis_cd", "_spin_left"]:
		set(timer, maxf(0.0, float(get(timer)) - delta))
	_steer(delta)
	_tick_prism(delta)
	_tick_aegis(delta)
	if _phase != GameTypes.GamePhase.VICTORY_CUTSCENE and _spin_left <= 0.0:
		_fight(delta)
	if _player != null and Time.get_ticks_msec() >= _clip_until_ms:
		var idle: String = "tow_carry" if _tow_line.visible else "hover_skate_idle"
		if _player.current_animation != idle:
			_player.play(idle)


func _steer(delta: float) -> void:
	var speed: float = GameConfig.num("jarvis_companion.hover_speed", 26.0)
	var hero: Node3D = _nearest_hero()
	var wanted: Vector3 = Vector3.ZERO
	_tow_line.visible = false
	if _pilot != 0:
		wanted = _pilot_move * speed * GameConfig.num("tactical_overlord.jarvis_pilot_speed_mult", 1.2)
	elif hero != null:
		var spot: Vector3 = hero.global_position + Basis(Vector3.UP, Time.get_ticks_msec() * 0.0002) * Vector3(3.6, 2.5, 3.6)
		if _tow_left > 0.0 and int(hero.call("get_movement_state")) == GameTypes.MovementState.MORTAL_DEPOWERED:
			_tow_left -= delta
			spot = _tow(hero, delta)
		var offset: Vector3 = spot - global_position
		wanted = offset.limit_length(speed * 1.6 if offset.length() > 30.0 else speed)
		if offset.length() > 60.0:
			global_position = spot
			reset_physics_interpolation()
			_velocity = Vector3.ZERO
		elif offset.length() > 18.0 and _blink_cd <= 0.0:
			_blink(offset)
	_velocity = _velocity.lerp(wanted * (1.0 if _pilot != 0 else 1.8), 1.0 - exp(-4.0 * delta))
	global_position += _velocity * delta
	global_position.y = maxf(global_position.y, _floor_height() + 1.0)
	var look: Vector3 = Vector3(_velocity.x, 0, _velocity.z)
	if look.length() < 1.5 and hero != null:
		look = (hero as PetrelHero).get_aim_direction() if hero is PetrelHero else Vector3.BACK
		look.y = 0.0
	if look.length() > 0.05:
		rotation.y = lerp_angle(rotation.y, atan2(look.x, look.z), 1.0 - exp(-5.0 * delta))
	var local: Vector3 = global_basis.inverse() * _velocity
	_model.rotation.x = lerpf(_model.rotation.x, clampf(local.z / speed, -1.0, 1.0) * 0.45, 1.0 - exp(-6.0 * delta))
	_model.rotation.z = lerpf(_model.rotation.z, clampf(-local.x / speed, -1.0, 1.0) * 0.5, 1.0 - exp(-6.0 * delta))
	if _spin_left > 0.0:
		_model.rotation.y += delta * 18.0
	else:
		_model.rotation.y = 0.0


func _floor_height() -> float:
	var world: WorldGenerator = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
	return maxf(-1.5, world.get_terrain_height_at(global_position)) if world != null else 0.0


func _blink(offset: Vector3) -> void:
	_blink_cd = GameConfig.num("jarvis_companion.blink_cooldown_s", 4.5)
	Fx.pulse(get_parent(), global_position, 1.6, BOLT, 0.3, true)
	global_position += offset.limit_length(GameConfig.num("jarvis_companion.blink_distance_m", 14.0))
	_clip("blink_dash_squash", 0.35)


func _tow(hero: Node3D, _delta: float) -> Vector3:
	var core: Node3D = hero.call("get_power_core_node") as Node3D
	if core == null:
		return hero.global_position + Vector3.UP * 3.0
	_tow_line.visible = true
	Fx.stretch(_tow_line, _socket("Socket_VentralTractor").global_position, Fx.center(hero))
	var pull: Vector3 = core.global_position - hero.global_position
	pull.y = 0.0
	(hero as CharacterBody3D).move_and_collide(pull.normalized() * 4.0 * get_physics_process_delta_time())
	return hero.global_position + pull.normalized() * 3.0 + Vector3.UP * 3.0


func _fight(delta: float) -> void:
	var piloted: bool = _pilot != 0
	var target: Node3D = Fx.nearest(get_tree(), &"enemies", global_position, BLASTER_RANGE_M)
	if target == null and _phase != GameTypes.GamePhase.LOBBY_DANGER_ROOM:
		target = _boss_target(BLASTER_RANGE_M * 1.5)
	if target != null and _fire_cd <= 0.0 and (not piloted or _pilot_fire):
		_fire_cd = 0.5 / (GameConfig.num("tactical_overlord.jarvis_pilot_fire_rate_mult", 1.15) if piloted else 1.0)
		_clip("rail_fire", 0.3)
		for rail: String in ["Socket_RailArmL", "Socket_RailArmR"]:
			Fx.beam(get_parent(), _socket(rail).global_position, Fx.center(target), 0.035, BOLT)
		_hurt(target, GameConfig.num("jarvis_companion.arc_blaster_damage", 18.0), "companion_blaster")
	if _tier >= 2 and not piloted:
		if _net_cd <= 0.0 and target != null and target.is_in_group("enemies"):
			_cast_net(target.global_position)
		var hero: PetrelHero = _nearest_hero() as PetrelHero
		if hero != null and hero.get_combat().is_channelling() and hero.global_position.distance_to(global_position) < 25.0:
			if deploy_prism():
				global_position = hero.global_position + Vector3.UP * 0.6 + hero.get_aim_direction() * 9.0
	if _tier >= 3:
		_run_drones(delta, target)


func _boss_target(reach: float) -> Node3D:
	var boss: Node3D = Fx.nearest(get_tree(), &"boss", global_position, reach)
	return boss if boss != null and int(boss.call("get_boss_phase")) != GameTypes.BossPhase.EARLY_RISING else null


func _hurt(target: Node3D, damage: float, tag: String) -> void:
	if NetProtocol.is_server_authority():
		PhysicsImpactBus.impact(target, Identity.COMPANION_PEER_ID, damage, tag, Vector3.ZERO, Fx.center(target))


func _cast_net(at: Vector3) -> void:
	if _tier < 2 or _net_cd > 0.0:
		return
	_net_cd = NET_COOLDOWN_S
	var radius: float = GameConfig.num("jarvis_companion.stasis_net_radius_m", 9.0)
	Fx.pulse(get_parent(), at + Vector3.UP, radius, Color(0.6, 0.6, 1.0), 0.8, true)
	for enemy: Node3D in Fx.near(get_tree(), &"enemies", at, radius):
		enemy.call("apply_stasis", GameConfig.num("jarvis_companion.stasis_net_duration_s", 4.5))


func _run_drones(delta: float, target: Node3D) -> void:
	if _drone_left <= 0.0 and _drone_cd <= 0.0 and target != null:
		_drone_left = GameConfig.num("jarvis_companion.valkyrie_duration_s", 22.0)
		_drone_cd = _drone_left + VALKYRIE_COOLDOWN_S
		for i: int in int(GameConfig.num("jarvis_companion.valkyrie_drone_count", 2.0)):
			var drone: MeshInstance3D = Fx.mesh(Fx.tube(0.0, 0.5, 0.2), Fx.glow(BOLT, 3.0))
			add_child(drone)
			_drones.append(drone)
	if _drones.is_empty():
		return
	_drone_left -= delta
	_drone_tick += delta
	for i: int in _drones.size():
		var angle: float = Time.get_ticks_msec() * 0.003 + i * TAU / _drones.size()
		_drones[i].position = Vector3(cos(angle) * 4.0, 1.0, sin(angle) * 4.0)
		if _drone_tick >= 0.5 and target != null:
			Fx.beam(get_parent(), _drones[i].global_position, Fx.center(target), 0.025, BOLT)
			_hurt(target, 6.0, "valkyrie_drone")
	if _drone_tick >= 0.5:
		_drone_tick = 0.0
	if _drone_left <= 0.0:
		for drone: MeshInstance3D in _drones:
			drone.queue_free()
		_drones.clear()


func _tick_prism(delta: float) -> void:
	_prism_mesh.visible = _prism_left > 0.0
	if _prism_left <= 0.0:
		return
	_prism_left -= delta
	_prism_mesh.rotate_y(delta * 2.0)
	if _prism_left <= 0.0:
		GameEvents.jarvis_prism_relay_active.emit(false, get_prism_relay_position())


func _raise_aegis(target: Node3D) -> void:
	if _tier < 3 or _aegis_cd > 0.0 or target == null or not _active:
		return
	_aegis_cd = AEGIS_COOLDOWN_S
	_aegis_left = 10.0
	_aegis_hp = GameConfig.num("jarvis_companion.aegis_bubble_hp", 450.0)
	_aegis_target = target


func _tick_aegis(delta: float) -> void:
	_aegis_left -= delta
	if _aegis_left <= 0.0:
		_aegis_hp = 0.0
	_bubble.visible = _aegis_hp > 0.0 and is_instance_valid(_aegis_target)
	if _bubble.visible:
		var radius: float = GameConfig.num("jarvis_companion.aegis_bubble_radius_m", 6.5)
		_bubble.global_transform = Transform3D(Basis.IDENTITY.scaled(Vector3.ONE * radius * 0.6), Fx.center(_aegis_target))


func _clip(clip: String, seconds: float) -> void:
	if _player != null and _player.has_animation(clip):
		_player.play(clip)
		_clip_until_ms = Time.get_ticks_msec() + int(seconds * 1000.0)

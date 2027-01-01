class_name HeroCombat
extends Node3D

## Energy, heat, abilities, tractor, augments and combos. Only the local hero runs input.
## Every hero answers to the same keys (LMB, RMB, Q, E, X, F, M, Esc). A new hero overrides _use_weapon,
## ability_q, ability_e, finish, and start_beam, and never reads the keyboard anywhere else.

const REPULSOR_READY: int = 0
const REPULSOR_CHANNEL: int = 1
const REPULSOR_RECHARGE: int = 2
const FIRE_INTERVAL_S: float = 0.2
const REPULSOR_RANGE_M: float = 95.0
const LOCK_RANGE_M: float = 95.0
const LOCK_INTERVAL_S: float = 0.12
const MISSILE_COOLDOWN_S: float = 2.6
const PARRY_WINDOW_S: float = 0.6
const PARRY_RADIUS_M: float = 6.0
const BEAM_RANGE_M: float = 165.0
const BEAM_TICK_S: float = 0.1
const SLAM_DIVE_SPEED: float = 58.0
const SHIELD_MAX: float = 80.0
const LASER_RANGE_M: float = 34.0
const LASER_TICK_S: float = 0.08
const HOT: Color = Color(1.0, 0.6, 0.25)

static var _recent_slams: Array[Dictionary] = []

var energy: float = 100.0
var heat: float = 0.0
var shield: float = 0.0
var suit_mode: int = GameTypes.SuitMode.THRUSTERS
## Seconds left of the three-way split a Prism Core grants to beams, lightning and tasers.
var prism_left: float = 0.0
## Seconds until Q, E and alt specials are ready again.
var cooldowns: Dictionary = {"q": 0.0, "e": 0.0, "alt": 0.0}

var _hero: PetrelHero
var _tint: Color = HOT
var _storm_left: float = 0.0
var _augments: Array[int] = []
var _overdrive_left: float = 0.0
var _supercharged: bool = false
var _assemble_left: float = 0.0
var _assemble_ready_ms: int = 0
var _fire_cd: float = 0.0
var _right_hand: bool = true
var _locks: Array[Node3D] = []
var _lock_timer: float = 0.0
var _missile_cd: float = 0.0
var _parry_until_ms: int = 0
var _beam_left: float = 0.0
var _beam_charge_left: float = 0.0
var _beam_tick: float = 0.0
var _beam_end: Vector3 = Vector3.INF
var _beam_mesh: MeshInstance3D
var _beam_core_mesh: MeshInstance3D
var _unibeam_charge_mesh: MeshInstance3D
var _beam_first_hit_frozen: bool = false
var _repulsor_state: int = REPULSOR_READY
var _repulsor_channel_left: float = 0.0
var _repulsor_recharge_left: float = 0.0
var _repulsor_tick: float = 0.0
var _repulsor_hand_right: bool = true
var _repulsor_first_tick: bool = false
var _repulsor_beam_inner: MeshInstance3D
var _repulsor_beam_outer: MeshInstance3D
var _guard_left: float = 0.0
var _guard_reflect_tick: float = 0.0
var _thruster_dash_left: float = 0.0
var _thruster_dash_dir: Vector3 = Vector3.FORWARD
var _thruster_dash_speed: float = 80.0
var _thruster_dash_trail_tick: float = 0.0
var _slamming: bool = false
var _superhero_landing: bool = false
var _slam_age: float = 0.0
var _slam_speed: float = 0.0
var _slam_cd: float = 0.0
var _repulsor_end: Vector3 = Vector3.ZERO
var _repulsor_side: String = "palm_r"
var _repulsor_until_ms: int = 0
var _ult_cd: float = 0.0
var _ult_was_ready: bool = false
var _shove_cd: float = 0.0
var _laser_tick: float = 0.0
var _held: Node3D
var _tether: MeshInstance3D
var _wake_timer: float = 0.0
var _drones: Array[MeshInstance3D] = []
var _drone_timer: float = 0.0
var _boss_tools: Array[String] = []


func setup(hero: PetrelHero) -> void:
	_hero = hero
	_tint = hero.get_kit().emissive_color
	_beam_mesh = Fx.mesh(Fx.tube(0.42, 1.0), Fx.glow(_tint, 5.2, 0.72))
	_beam_mesh.top_level = true
	_beam_mesh.visible = false
	_beam_mesh.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(_beam_mesh)
	_beam_core_mesh = Fx.mesh(Fx.tube(0.20, 1.0), Fx.glow(Color(1.0, 0.96, 0.84), 9.0, 0.95))
	_beam_core_mesh.top_level = true
	_beam_core_mesh.visible = false
	_beam_core_mesh.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(_beam_core_mesh)
	_unibeam_charge_mesh = Fx.mesh(Fx.ball(0.28), Fx.glow(Color(1.0, 0.92, 0.72), 8.5, 0.9))
	_unibeam_charge_mesh.top_level = true
	_unibeam_charge_mesh.visible = false
	_unibeam_charge_mesh.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(_unibeam_charge_mesh)
	_repulsor_beam_outer = Fx.mesh(Fx.tube(0.14, 1.0), Fx.glow(Color(0.38, 0.84, 1.0), 4.5, 0.65))
	_repulsor_beam_outer.top_level = true
	_repulsor_beam_outer.visible = false
	_repulsor_beam_outer.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(_repulsor_beam_outer)
	_repulsor_beam_inner = Fx.mesh(Fx.tube(0.06, 1.0), Fx.glow(Color(1.0, 0.95, 0.82), 8.0, 0.92))
	_repulsor_beam_inner.top_level = true
	_repulsor_beam_inner.visible = false
	_repulsor_beam_inner.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(_repulsor_beam_inner)
	_tether = Fx.mesh(Fx.tube(0.05, 1.0), Fx.glow(Color(0.5, 1.0, 0.8), 4.0, 0.7))
	_tether.top_level = true
	_tether.visible = false
	add_child(_tether)
	GameEvents.assemble_window_triggered.connect(_on_assemble)
	NetProtocol.rpc_augment_selected.connect(_on_augment_selected)


func _cfg(key: String, fallback: float) -> float:
	return GameConfig.num("hero_iron_man.combat." + key, fallback)


func _bonus(key: String, fallback: float) -> float:
	return GameConfig.num("hero_iron_man.reactor.triangle_bonuses.%s.%s" % [GameTypes.SuitMode.keys()[suit_mode], key], fallback)


func get_speed_mult() -> float:
	return _bonus("speed_mult", 1.0)


func is_overdriven() -> bool:
	return _overdrive_left > 0.0


func is_slamming() -> bool:
	return _slamming


## True while the hero sees weak points through everything.
func is_sensing() -> bool:
	return false


func is_channelling() -> bool:
	return _beam_left > 0.0 or _beam_charge_left > 0.0


func get_repulsor_state() -> int:
	return _repulsor_state


func is_repulsor_channelling() -> bool:
	return _repulsor_state == REPULSOR_CHANNEL


func is_repulsor_recharging() -> bool:
	return _repulsor_state == REPULSOR_RECHARGE


func get_repulsor_recharge_left() -> float:
	return maxf(0.0, _repulsor_recharge_left)


func is_guarding() -> bool:
	return _guard_left > 0.0


func is_dashing() -> bool:
	return _thruster_dash_left > 0.0


## End of the active beam, or Vector3.INF when the beam is off.
func get_beam_end() -> Vector3:
	return _beam_end


## Remote heroes get their beam from the motion snapshot.
func show_remote_beam(end: Vector3) -> void:
	_beam_end = end
	_draw_beam()


func get_locks() -> Array[Node3D]:
	return _locks


# --- Per-frame -----------------------------------------------------------------------------------

func tick(delta: float, can_act: bool) -> void:
	_fire_cd -= delta
	_missile_cd -= delta
	_slam_cd -= delta
	_ult_cd = maxf(0.0, _ult_cd - delta)
	_overdrive_left = maxf(0.0, _overdrive_left - delta)
	_storm_left = maxf(0.0, _storm_left - delta)
	_assemble_left = maxf(0.0, _assemble_left - delta)
	_update_reactor(delta)
	_update_drones(delta)
	if _slamming:
		_update_slam(delta)
	prism_left = maxf(0.0, prism_left - delta)
	_shove_cd -= delta
	for key: String in cooldowns:
		cooldowns[key] = maxf(0.0, float(cooldowns[key]) - delta)
	_poll_ultimate_ready()
	if can_act:
		if _hero.is_building() or _slamming:
			_drop_locks()
			_holster()
		else:
			_use_weapon(delta)
			_read_abilities(delta)
		_read_commands()
	else:
		_drop_locks()
		_holster()
		_beam_left = 0.0
		_beam_charge_left = 0.0
	_update_repulsor_channel(delta, can_act and not _hero.is_building() and not _slamming)
	_update_guard(delta)
	_update_dash(delta)
	_update_beam(delta)
	_update_held(delta)
	_update_wake(delta)


## Unified Grit Pass contract for ALL SIX heroes: LMB, RMB, Q, E, X ultimate tap, F interact, M map, Esc pause.
## Number slots (1/2/3), R refresh, and Z stance/command menu are removed.
func uses_simplified_contract() -> bool:
	return true


func _attack1_pressed() -> bool:
	return Input.is_action_pressed("fire_repulsor")


func _attack1_just_pressed() -> bool:
	return Input.is_action_just_pressed("fire_repulsor")


func _attack2_pressed() -> bool:
	return Input.is_action_pressed("fire_missiles")


func _attack2_just_pressed() -> bool:
	return Input.is_action_just_pressed("fire_missiles")


func get_ultimate_name() -> String:
	return "UNIBEAM"


func is_ultimate_ready() -> bool:
	if is_channelling() or _ult_cd > 0.0:
		return false
	if _supercharged:
		return true
	if _hero.get_origin_tier() == GameTypes.OriginTier.OMEGA_SUIT:
		return energy >= GritConfig.petrel_num("petrel_unibeam_omega_cost", 45.0)
	return uses_simplified_contract() and energy >= GritConfig.petrel_num("petrel_unibeam_base_cost", 85.0)


func _poll_ultimate_ready() -> void:
	if _hero == null or not _hero.is_local():
		return
	var ready: bool = is_ultimate_ready() and _hero.is_armored()
	if ready != _ult_was_ready:
		_ult_was_ready = ready
		GameEvents.hero_ultimate_ready_changed.emit(_hero.get_peer_id(), ready, get_ultimate_name())
		if ready and not _hero.is_in_lobby():
			VfxManager.sound("shield_parry", _hero.global_position)


func _update_reactor(delta: float) -> void:
	var state: int = _hero.get_movement_state()
	var regen: float = GameConfig.num("hero_iron_man.reactor.base_regen_per_s", 14.0)
	if has_boss_tool("titan_core"):
		regen *= 1.25
	if _hero.is_in_lobby():
		regen *= 2.0
	if _hero.is_in_zone("ley_stream"):
		regen *= 6.0
	energy = clampf(energy + regen * delta, 0.0, energy_cap())
	if suit_mode == GameTypes.SuitMode.SHIELDS and energy > 1.0:
		if shield < SHIELD_MAX:
			energy -= regen * 0.8 * delta
		shield = minf(SHIELD_MAX, shield + _bonus("shield_regen", 0.0) * delta)
	else:
		shield = maxf(0.0, shield - 6.0 * delta)
	var cooling: float = 12.0
	if state == GameTypes.MovementState.HOVER:
		cooling = 8.0
	elif state == GameTypes.MovementState.FLIGHT_CRUISE:
		cooling = 5.0
	elif state == GameTypes.MovementState.FLIGHT_BOOST:
		cooling = 0.0
		add_heat(11.0 * delta)
	if _hero.get_mortal_respawn().is_last_stand():
		cooling *= 1.0 + GameConfig.num("hero_iron_man.reactor.last_stand_heat_dissipation_bonus", 0.15)
	if _hero.is_in_zone("steam") or _hero.is_in_zone("water"):
		cooling = GameConfig.num("world.hazards.thermal_heat_cool_rate", 45.0)
	heat = clampf(heat - cooling * delta, 0.0, 100.0)
	if is_overdriven():
		heat = 0.0


## Cooling multiplier the Last Stand grants (1.0 normally).
func get_heat_dissipation_mult() -> float:
	return 1.0 + (GameConfig.num("hero_iron_man.reactor.last_stand_heat_dissipation_bonus", 0.15) if _hero.get_mortal_respawn().is_last_stand() else 0.0)


func add_heat(amount: float) -> void:
	if is_overdriven():
		return
	var mult: float = _bonus("heat_mult", 1.0)
	if _hero.has_mutator(GameTypes.MutatorId.GLASS_CANNON):
		mult *= GameConfig.num("mutators.GLASS_CANNON.heat_mult", 1.3)
	heat = clampf(heat + amount * mult, 0.0, 100.0)


## An Arcane Prism Core: beams, lightning, tasers and webs leave three ways for a while.
func take_prism(seconds: float) -> void:
	prism_left = maxf(prism_left, seconds)
	VfxManager.sound("shield_parry", _hero.global_position)


func start_overdrive(seconds: float) -> void:
	var dur: float = seconds * (1.25 if has_boss_tool("titan_core") else 1.0)
	_overdrive_left = maxf(_overdrive_left, dur)
	energy = energy_cap()
	heat = 0.0


func grant_boss_tool(tool_id: String) -> void:
	if not tool_id.is_empty() and not _boss_tools.has(tool_id):
		_boss_tools.append(tool_id)


func has_boss_tool(tool_id: String) -> bool:
	return _boss_tools.has(tool_id)


func get_boss_tools() -> Array[String]:
	return _boss_tools.duplicate()


## An ally's orbital strike fills the tank past the brim: 150% energy and no heat while it lasts.
func grant_storm_charge(seconds: float) -> void:
	_storm_left = seconds
	start_overdrive(seconds)


## The host hands an ally's hero the charge; the hero itself lives on its owner's machine.
func rpc_storm_charge(seconds: float) -> void:
	_rpc_storm_charge.rpc_id(_hero.get_peer_id(), seconds)


@rpc("any_peer", "call_local", "reliable")
func _rpc_storm_charge(seconds: float) -> void:
	if multiplayer.get_remote_sender_id() in [0, 1] and _hero.is_local() and _hero.is_armored():
		grant_storm_charge(clampf(seconds, 0.0, 20.0))


## What the host multiplies this hero's blows, and the blows it takes, by.
func damage_dealt_mult() -> float:
	return 1.0


func damage_taken_mult() -> float:
	return 1.0


func is_storm_charged() -> bool:
	return _storm_left > 0.0


func energy_cap() -> float:
	return GameConfig.num("hero_tempest.storm_charge_energy", 150.0) if _storm_left > 0.0 else 100.0


func apply_super_charge() -> void:
	start_overdrive(GameConfig.num("boss_colossus.super_charge_duration_s", 10.0))
	_supercharged = true


func _spend(cost: float) -> bool:
	if _assemble_left > 0.0 or is_overdriven():
		return true
	if energy < cost:
		return false
	energy -= cost
	return true


# --- Keys ----------------------------------------------------------------------------------------

@rpc("any_peer", "call_local", "reliable")
func _rpc_call_prism() -> void:
	var companion: Node = get_tree().get_first_node_in_group("jarvis_wingman")
	if companion != null and NetProtocol.is_server_authority():
		companion.call("deploy_prism")


func _call_sky_drop() -> void:
	if not _hero.is_in_lobby():
		NetProtocol.request_sky_drop_pod.rpc_id(1, _hero.get_aim_point(220.0), mini(2, _hero.get_origin_tier() + 1))


func _read_abilities(delta: float) -> void:
	if Input.is_action_just_pressed("special_q"):
		ability_q()
	if Input.is_action_just_pressed("special_e"):
		ability_e()
	_read_ultimate(delta)


## X: tap fires the hero's ultimate immediately.
func _read_ultimate(_delta: float) -> void:
	if Input.is_action_just_pressed("ultimate_x"):
		if is_channelling():
			_beam_left = 0.0
			_beam_charge_left = 0.0
		else:
			start_beam()


func call_assemble() -> bool:
	var company: bool = get_tree().get_nodes_in_group("heroes").size() > 1
	var companion: Node = get_tree().get_first_node_in_group("jarvis_wingman")
	if companion != null and bool(companion.call("is_active")):
		company = true
	if not company or energy < 99.0 or Time.get_ticks_msec() < _assemble_ready_ms:
		return false
	_assemble_ready_ms = Time.get_ticks_msec() + 45000
	NetProtocol.trigger_assemble_window.rpc_id(1)
	return true


func _read_commands() -> void:
	if Input.is_action_just_pressed("squad_ping"):
		var aim: Vector3 = _hero.get_aim_point(220.0)
		var on_boss: bool = Fx.nearest(get_tree(), &"boss", aim, 8.0) != null
		NetProtocol.broadcast_squad_ping.rpc(GameTypes.PingType.BOSS_WEAKPOINT if on_boss else GameTypes.PingType.RALLY_HERE, aim)


func get_cooldown(key: String) -> float:
	return float(cooldowns.get(key, 0.0))


func _ready_for(key: String, seconds: float) -> bool:
	if float(cooldowns[key]) > 0.0:
		return false
	cooldowns[key] = seconds
	return true


# --- Petrel's LMB / RMB / Q / E -----------------------------------------------------------------

func _use_weapon(delta: float) -> void:
	if is_channelling():
		return
	# Primary (LMB): One heavy continuous palm Repulsor blast followed by recharge lockout.
	if _attack1_pressed() and _repulsor_state == REPULSOR_READY:
		fire_repulsor()
	# Heavy / contextual (RMB): close crowd -> Gravity Well; mid/long range -> Micro-Missile Salvo.
	if _attack2_just_pressed():
		var close_crowd: int = Fx.near(get_tree(), &"enemies", _hero.global_position, 12.0).size()
		if close_crowd >= 2 and float(cooldowns["alt"]) <= 0.0:
			cast_gravity_well()
		elif _missile_cd <= 0.0:
			_fire_contextual_salvo()
		elif float(cooldowns["alt"]) <= 0.0:
			cast_gravity_well()
	elif _attack2_pressed() and _missile_cd <= 0.0:
		_acquire_locks(delta)
	elif not _locks.is_empty():
		fire_missiles()


## Instant tracking missile salvo for Attack 2: locks nearby foes in front and launches right away,
## or fires a tight dumbfire volley toward the crosshair if no foes are locked.
func _fire_contextual_salvo() -> void:
	var from: Vector3 = _hero.global_position
	var aim: Vector3 = _hero.get_aim_direction()
	var targets: Array[Node3D] = []
	var cap: int = mini(_lock_cap(), 6)
	for group: StringName in [&"enemies", &"boss", &"painted_lock_target"]:
		for cand: Node3D in Fx.near(get_tree(), group, from, LOCK_RANGE_M):
			if targets.size() >= cap:
				break
			if aim.dot((Fx.center(cand) - from).normalized()) > 0.65:
				targets.append(cand)
	if not targets.is_empty():
		_locks = targets
		fire_missiles()
	else:
		fire_dumb_missile()
		_missile_cd = 0.65


## Whatever a weapon left hanging in the air goes away: called on a swap, a stagger and in build mode.
func _holster() -> void:
	if _repulsor_state == REPULSOR_CHANNEL:
		_end_repulsor_channel()


## Q — Repulsor Guard: defensive brace pose + energy shield arc that absorbs damage, reflects projectiles,
## breaks harpoon tethers, and blasts nearby foes back (host-authoritative).
func ability_q() -> void:
	if float(cooldowns["q"]) > 0.0 or _guard_left > 0.0:
		return
	if not _spend(GritConfig.petrel_num("petrel_guard_energy_cost", 18.0)):
		return
	cooldowns["q"] = GritConfig.petrel_num("petrel_guard_cooldown_s", 5.5)
	_guard_left = GritConfig.petrel_num("petrel_guard_duration_s", 1.15)
	_guard_reflect_tick = 0.0
	var absorb_add: float = GritConfig.petrel_num("petrel_guard_absorb", 85.0)
	shield = minf(SHIELD_MAX + 40.0, shield + absorb_add)
	var parry_s: float = GritConfig.petrel_num("petrel_guard_parry_window_s", 0.45)
	_parry_until_ms = maxi(_parry_until_ms, Time.get_ticks_msec() + int(parry_s * 1000.0))
	_hero.release_harpoon()
	_hero.face_aim(_guard_left)
	_hero.broadcast_anim("repulsor_guard", _guard_left, true)
	_rpc_guard_fx.rpc(true)
	VfxManager.sound("shield_parry", _hero.global_position)
	_show("dome", _hero.global_position + Vector3.UP * 1.1, Vector3.ZERO, 2.2)
	reflect_projectiles(PARRY_RADIUS_M)
	for victim: Node3D in Fx.near(get_tree(), &"enemies", _hero.global_position, 32.0):
		if victim.has_method("cut_tether"):
			victim.call("cut_tether")
	var push_r: float = GritConfig.petrel_num("petrel_guard_pushback_radius_m", 8.0)
	var push_imp: float = GritConfig.petrel_num("petrel_guard_pushback_impulse", 30.0)
	Fx.blast(get_tree(), _foes(), _hero.global_position, push_r, 28.0 * _bonus("weapon_mult", 1.0), push_imp, _hero.get_peer_id(), "repulsor_guard")


func _update_guard(delta: float) -> void:
	if _guard_left <= 0.0:
		return
	_guard_left -= delta
	_guard_reflect_tick -= delta
	if _guard_reflect_tick <= 0.0:
		_guard_reflect_tick = 0.12
		reflect_projectiles(PARRY_RADIUS_M)
	if _guard_left <= 0.0:
		_guard_left = 0.0
		_rpc_guard_fx.rpc(false)


@rpc("any_peer", "call_local", "reliable")
func _rpc_guard_fx(active: bool) -> void:
	if _hero != null and _hero.get_animator() != null:
		_hero.get_animator().set_guard_shield(active)


## E — Thruster Dash: crisp directional burst in air or on ground with brief i-frames, thruster flare, and heat trail.
func ability_e() -> void:
	if float(cooldowns["e"]) > 0.0 or _thruster_dash_left > 0.0:
		return
	if not _spend(GritConfig.petrel_num("petrel_dash_energy_cost", 14.0)):
		return
	cooldowns["e"] = GritConfig.petrel_num("petrel_dash_cooldown_s", 3.2)
	_hero.break_stall()
	_hero.release_harpoon()
	var dur: float = maxf(0.10, GritConfig.petrel_num("petrel_dash_duration_s", 0.24))
	var dist: float = maxf(6.0, GritConfig.petrel_num("petrel_dash_distance_m", 20.0))
	var stick: Vector2 = Input.get_vector("move_left", "move_right", "move_forward", "move_back") if _hero.is_local() else Vector2.ZERO
	var yaw_basis: Basis = _hero.get_camera_rig().get_yaw_basis()
	var wish: Vector3 = yaw_basis * Vector3(stick.x, 0.0, stick.y)
	if wish.length_squared() < 0.04:
		wish = _hero.get_aim_direction()
		if not _hero.is_flying():
			wish.y = 0.0
	elif _hero.is_flying() and stick.y < -0.2:
		wish = (_hero.get_aim_direction() * -stick.y + yaw_basis.x * stick.x)
	if wish.length_squared() < 0.01:
		wish = -yaw_basis.z
	_thruster_dash_dir = wish.normalized()
	_thruster_dash_speed = dist / dur
	_thruster_dash_left = dur
	_thruster_dash_trail_tick = 0.0
	_hero.grant_iframes(dur + 0.14)
	_hero.velocity = _thruster_dash_dir * _thruster_dash_speed
	_hero.face_aim(dur + 0.12)
	_hero.broadcast_anim("air_brake_flip", dur + 0.16, false)
	_rpc_dash_fx.rpc(true, _hero.global_position, _thruster_dash_dir)
	if _hero.is_local():
		_hero.get_camera_rig().set_fov_kick(6.5)
		_hero.get_camera_rig().kick(-_thruster_dash_dir, 0.35)
		_hero.get_camera_rig().add_shake(0.22)
	VfxManager.sound("air_brake", _hero.global_position)


func _update_dash(delta: float) -> void:
	if _thruster_dash_left <= 0.0:
		return
	_thruster_dash_left -= delta
	_thruster_dash_trail_tick -= delta
	_hero.velocity = _thruster_dash_dir * _thruster_dash_speed
	if _thruster_dash_trail_tick <= 0.0:
		_thruster_dash_trail_tick = 0.055
		var trail_pos: Vector3 = _hero.global_position + Vector3.UP * 0.9
		_show("ring", trail_pos, Vector3.ZERO, 1.35)
		_show("spark", trail_pos, -_thruster_dash_dir)
	if _thruster_dash_left <= 0.0:
		_thruster_dash_left = 0.0
		_hero.velocity = _thruster_dash_dir * minf(_thruster_dash_speed * 0.35, 22.0)
		_rpc_dash_fx.rpc(false, _hero.global_position, _thruster_dash_dir)
		if _hero.is_local() and not is_channelling():
			_hero.get_camera_rig().set_fov_kick(0.0)


@rpc("any_peer", "call_local", "unreliable")
func _rpc_dash_fx(active: bool, at: Vector3, dir: Vector3) -> void:
	if _hero != null and _hero.get_animator() != null:
		_hero.get_animator().set_dash_thrusters(active)
	if active:
		VfxManager.spark(at + Vector3.UP * 0.9, -dir, Color(0.55, 0.88, 1.0), 12)
		VfxManager.dust(at, 2.2)


func _foes() -> Array[StringName]:
	return [&"enemies", &"boss", &"mirror_prisms"]


## Leaving the ground at full throttle bowls over whoever stood behind the jets.
func on_boost_started() -> void:
	var at: Vector3 = _hero.global_position
	if at.y - _hero.ground_point(at).y > 6.0 or not _hero.is_armored():
		return
	_show("steam", at, Vector3.ZERO, 7.0)
	Fx.blast(get_tree(), _foes(), at, _cfg("backblast_radius_m", 7.0), 22.0, _cfg("backblast_impulse", 30.0), _hero.get_peer_id(), "backblast")


# --- Shared shooting -----------------------------------------------------------------------------

## One direction, or three while a Prism Core is carried or stands in the line of fire.
func fan(from: Vector3, aim: Vector3) -> Array[Vector3]:
	var out: Array[Vector3] = [aim]
	var split: bool = prism_left > 0.0
	for core: Node in get_tree().get_nodes_in_group("prism_cores"):
		var at: Vector3 = (core as Node3D).global_position
		var along: float = (at - from).dot(aim)
		split = split or (along > 0.0 and along < 60.0 and (from + aim * along).distance_to(at) < 2.2)
	if split:
		var up: Vector3 = _hero.get_camera_rig().get_yaw_basis().y
		out.append(aim.rotated(up, 0.16))
		out.append(aim.rotated(up, -0.16))
	return out


func _ray(from: Vector3, aim: Vector3, reach: float) -> Dictionary:
	return get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(from, from + aim * reach, 1 | 2 | 8, [_hero.get_rid()]))


## Pass 9 aim assist: bends ranged shots slightly toward a locked/aimed enemy center.
## Turn angle is capped so fast targets can slip; never snaps to boss weak points (those need real aim).
func assist_aim(from: Vector3, aim: Vector3, reach: float, max_bend_deg: float = -1.0) -> Vector3:
	var dir: Vector3 = aim.normalized()
	var ray_origin: Vector3 = from
	if _hero != null and _hero.get_camera_rig() != null and _hero.get_camera_rig().get_camera() != null:
		var cam_pos: Vector3 = _hero.get_camera_rig().get_camera().global_position
		ray_origin = cam_pos + dir * maxf(0.0, (_hero.global_position + Vector3.UP - cam_pos).dot(dir))
	# If the raw aim ray already hits a damageable foe/plate, keep the player's exact aim (weak points stay manual!).
	var direct_hit: Dictionary = _hero.aim_ray(reach, dir) if _hero != null else {}
	var direct_col: Node = direct_hit.get("collider") as Node
	if direct_col != null and direct_col.has_method("apply_damage"):
		return dir
	var cone: float = GameConfig.num("combat_pass9.aim_assist_cone_cos", 0.96)
	var max_rad: float = deg_to_rad(max_bend_deg if max_bend_deg > 0.0 else GameConfig.num("combat_pass9.aim_assist_max_bend_deg", 5.5))
	var target: Node3D = null
	var best_dot: float = cone
	for group: StringName in [&"enemies", &"boss"]:
		for cand: Node3D in Fx.near(get_tree(), group, ray_origin, reach):
			var to: Vector3 = Fx.center(cand) - ray_origin
			if to.length_squared() < 1.0:
				continue
			var d: float = dir.dot(to.normalized())
			if d > best_dot:
				best_dot = d
				target = cand
	if target == null:
		return dir
	var desired: Vector3 = (Fx.center(target) - ray_origin).normalized()
	var ang: float = dir.angle_to(desired)
	if ang <= 0.001:
		return dir
	var frac: float = minf(1.0, max_rad / ang)
	return dir.slerp(desired, frac).normalized()


## Pass 9 melee anchor lunge: lock onto a boss anchor, lunge in, strike (~2x dmg & 2.5x armor break), get thrown clear.
func try_boss_melee_lunge(base_damage: float, tag: String = "melee_anchor_strike") -> bool:
	var from: Vector3 = _hero.global_position + Vector3.UP
	var aim: Vector3 = _hero.get_aim_direction()
	var best_boss: BossBase = null
	var best_anchor: Dictionary = {}
	var best_score: float = 0.72
	for node: Node in get_tree().get_nodes_in_group("boss"):
		var boss: BossBase = node as BossBase
		if boss == null or boss.is_down():
			continue
		var reach: float = GameConfig.num("combat_pass9.melee_lunge_kneel_range_m", 34.0) if boss.is_staggered() else GameConfig.num("combat_pass9.melee_lunge_range_m", 24.0)
		if has_boss_tool("storm_grapple"):
			reach *= 1.35
		var anc: Dictionary = boss.get_nearest_melee_anchor(from)
		var dist: float = float(anc.get("dist", INF))
		if dist > reach:
			continue
		var anc_pos: Vector3 = anc["pos"] as Vector3
		var score: float = aim.dot((anc_pos - from).normalized())
		if score > best_score:
			best_score = score
			best_boss = boss
			best_anchor = anc
	if best_boss == null:
		return false
	var target_pos: Vector3 = best_anchor["pos"] as Vector3
	var to_anc: Vector3 = target_pos - from
	var approach: Vector3 = target_pos - to_anc.normalized() * minf(2.4, to_anc.length() * 0.5)
	_hero.global_position = _hero.global_position.lerp(approach, 0.75)
	_hero.reset_physics_interpolation()
	_hero.face_aim(0.5)
	_show("bolt", from, target_pos, 2.2)
	best_boss.request_melee_lunge.rpc_id(1, _hero.get_peer_id(), int(best_anchor["index"]), base_damage * _bonus("weapon_mult", 1.0), tag)
	_hero.get_camera_rig().add_shake(0.32)
	return true


## Best foe inside a cone around the aim. `tight` is the cosine of its half angle.
func aimed_foe(reach: float, tight: float) -> Node3D:
	var from: Vector3 = _hero.global_position + Vector3.UP
	var aim: Vector3 = _hero.get_aim_direction()
	var best: Node3D = null
	var best_score: float = tight
	for group: StringName in _foes():
		for candidate: Node3D in Fx.near(get_tree(), group, from, reach):
			var score: float = aim.dot((Fx.center(candidate) - from).normalized())
			if score > best_score:
				best = candidate
				best_score = score
	return best


## Lightning from foe to foe. Foes wired up by a taser conduct: more damage and two more jumps.
func chain(from: Vector3, first: Node3D, hops: int, damage: float, tag: String, jump_m: float = 11.0, stun_s: float = 0.0) -> int:
	var struck: Array[Node3D] = []
	var at: Vector3 = from
	var next: Node3D = first
	while next != null and hops >= 0:
		struck.append(next)
		hops -= 1
		var to: Vector3 = Fx.center(next)
		_show("lightning", at, to)
		var wired: bool = next.has_method("is_conducting") and bool(next.call("is_conducting"))
		if wired:
			hops += 2 if struck.size() < 14 else 0
		PhysicsImpactBus.impact(next, _hero.get_peer_id(), damage * (1.8 if wired else 1.0), tag, (to - at).normalized() * 4.0, to)
		if stun_s > 0.0:
			afflict(next, "stun", stun_s)
		at = to
		next = null
		var best: float = jump_m
		for other: Node3D in Fx.near(get_tree(), &"enemies", at, jump_m):
			var d: float = Fx.center(other).distance_to(at)
			if not struck.has(other) and d < best:
				best = d
				next = other
	return struck.size()


## Puts a condition on a foe through the host: "stun", "snare" or "conduct".
func afflict(target: Node, kind: String, seconds: float) -> void:
	if target != null and target.has_method("afflict") and target.is_inside_tree():
		_rpc_afflict.rpc_id(1, target.get_path(), kind, seconds)


@rpc("any_peer", "call_local", "reliable")
func _rpc_afflict(path: NodePath, kind: String, seconds: float) -> void:
	var target: Node = get_node_or_null(path)
	if NetProtocol.is_server_authority() and target != null and target.has_method("afflict"):
		target.call("afflict", kind, minf(seconds, 12.0))


## Effects every peer should see.
func _show(kind: String, from: Vector3, to: Vector3, size: float = 1.0) -> void:
	_rpc_show.rpc(kind, from, to, size)


@rpc("any_peer", "call_local", "unreliable")
func _rpc_show(kind: String, from: Vector3, to: Vector3, size: float) -> void:
	var parent: Node = _hero.get_parent()
	match kind:
		"bolt":
			Fx.beam(parent, from, to, 0.05 * size, _tint, 0.1)
			Fx.pulse(parent, to, 0.7 * size, _tint, 0.2, true)
		"laser":
			Fx.beam(parent, from, to, 0.035, Color(1.0, 0.95, 0.8), 0.09)
			Fx.beam(parent, from, to, 0.09, _tint, 0.09)
			VfxManager.spark(to, (from - to).normalized(), _tint, 5)
		"web":
			Fx.beam(parent, from, to, 0.03 * size, Color(0.92, 0.96, 1.0), 0.22)
		"lightning":
			VfxManager.lightning(from, to)
		"spark":
			VfxManager.spark(from, to, _tint, 10)
		"steam":
			VfxManager.dust(from, size)
			Fx.pulse(parent, from + Vector3.UP * 0.4, size, Color(0.9, 0.95, 1.0), 0.5)
			VfxManager.sound("air_brake", from)
		"ring":
			Fx.pulse(parent, from, size, _tint, 0.45)
		"dome":
			Fx.pulse(parent, from, size, _tint, 0.35, true)


# --- Repulsor ------------------------------------------------------------------------------------

## While hovering, the palms track whatever is close to the crosshair.
func _gimbal(aim: Vector3, reach: float) -> Vector3:
	if _hero.get_movement_state() != GameTypes.MovementState.HOVER:
		return aim
	var foe: Node3D = aimed_foe(reach, 0.985)
	if foe == null or not foe.is_in_group("enemies"):
		return aim
	return (Fx.center(foe) - _hero.get_camera_rig().get_camera().global_position).normalized()


## The one place a shot gets its course: aim assist bends the line of sight, and the shot goes from the barrel to
## whatever that line meets, so it arrives under the crosshair however far the camera hangs back.
func crosshair_way(from: Vector3, reach: float) -> Vector3:
	var sight: Vector3 = assist_aim(from, _gimbal(_hero.get_aim_direction(), reach), reach)
	var course: Vector3 = _hero.get_aim_point(reach, sight) - from
	return course.normalized() if course.dot(sight) > 0.5 else sight


## Where a point on the body is on the screen right now: between two physics ticks a fast hero is a metre further on.
func _seen(at: Vector3) -> Vector3:
	return _hero.get_global_transform_interpolated() * (_hero.global_transform.affine_inverse() * at)


## Beams stay on the barrel in every drawn frame, not only in every physics tick.
func _process(_delta: float) -> void:
	if _hero == null or NetManager.is_dedicated():
		return
	if _repulsor_beam_outer != null and _repulsor_beam_outer.visible:
		if Time.get_ticks_msec() > _repulsor_until_ms:
			# The word that it ended got lost on the way.
			_rpc_repulsor_fx(Vector3.ZERO, Vector3.ZERO, false, _repulsor_side == "palm_r")
		else:
			_draw_repulsor()
	if _beam_end != Vector3.INF:
		_draw_beam()


## Heavy continuous palm repulsor blast: fires one sustained palm beam then locks out for heat recharge.
func fire_repulsor() -> void:
	if _repulsor_state != REPULSOR_READY:
		return
	if not _spend(GritConfig.petrel_num("petrel_repulsor_energy_cost", 16.0)):
		return
	_repulsor_state = REPULSOR_CHANNEL
	_repulsor_channel_left = maxf(0.15, GritConfig.petrel_num("petrel_repulsor_channel_s", 0.72))
	_repulsor_tick = 0.0
	_repulsor_first_tick = true
	_right_hand = not _right_hand
	_repulsor_hand_right = _right_hand
	add_heat(GritConfig.petrel_num("petrel_repulsor_heat", 6.5))
	var animator: HeroRigAnimator = _hero.get_animator()
	animator.kick(_repulsor_hand_right)
	animator.set_aim_target(_hero.get_aim_direction(), _repulsor_channel_left + 0.15, 1 if _repulsor_hand_right else -1)
	animator.set_repulsor_muzzle(1 if _repulsor_hand_right else -1, "fire")
	_hero.broadcast_anim("repulsor_aim_r" if _repulsor_hand_right else "repulsor_dual_fire", _repulsor_channel_left + 0.15, true)
	_hero.face_aim(_repulsor_channel_left + 0.25)
	var palm: Vector3 = animator.get_socket("palm_r" if _repulsor_hand_right else "palm_l").global_position
	VfxManager.sound("repulsor", palm)
	AudioMixer.play_at_tuned("thump", palm, -5.0, 0.86)
	if _hero.is_local():
		_hero.get_camera_rig().kick(-_hero.get_aim_direction(), 0.28)
		_hero.get_camera_rig().add_shake(0.18)
	_repulsor_beam_tick()


func _update_repulsor_channel(delta: float, can_continue: bool) -> void:
	if _repulsor_state == REPULSOR_CHANNEL:
		if not can_continue or is_channelling():
			_end_repulsor_channel()
			return
		_repulsor_channel_left -= delta
		_repulsor_tick += delta
		_hero.face_aim(0.25)
		var animator: HeroRigAnimator = _hero.get_animator()
		animator.set_aim_target(_hero.get_aim_direction(), 0.2, 1 if _repulsor_hand_right else -1)
		var palm: Vector3 = animator.get_socket("palm_r" if _repulsor_hand_right else "palm_l").global_position
		var reach: float = GritConfig.petrel_num("petrel_repulsor_range_m", REPULSOR_RANGE_M)
		var base_aim: Vector3 = assist_aim(palm, _gimbal(_hero.get_aim_direction(), reach), reach)
		var hit: Dictionary = _hero.aim_ray(reach, base_aim)
		var end: Vector3 = hit.get("position", _hero.get_aim_point(reach, base_aim))
		_rpc_repulsor_fx.rpc(palm, end, true, _repulsor_hand_right)
		var tick_s: float = maxf(0.05, GritConfig.petrel_num("petrel_repulsor_tick_s", 0.12))
		if _repulsor_tick >= tick_s:
			_repulsor_tick -= tick_s
			_repulsor_beam_tick()
		if _repulsor_channel_left <= 0.0:
			_end_repulsor_channel()
	elif _repulsor_state == REPULSOR_RECHARGE:
		_repulsor_recharge_left -= delta
		if _repulsor_recharge_left <= 0.0:
			_repulsor_recharge_left = 0.0
			_repulsor_state = REPULSOR_READY
			_hero.get_animator().set_repulsor_muzzle(0, "ready")


func _repulsor_beam_tick() -> void:
	var animator: HeroRigAnimator = _hero.get_animator()
	var palm: Vector3 = animator.get_socket("palm_r" if _repulsor_hand_right else "palm_l").global_position
	var reach: float = GritConfig.petrel_num("petrel_repulsor_range_m", REPULSOR_RANGE_M)
	var base_aim: Vector3 = assist_aim(palm, _gimbal(_hero.get_aim_direction(), reach), reach)
	var channel_s: float = maxf(0.15, GritConfig.petrel_num("petrel_repulsor_channel_s", 0.72))
	var tick_s: float = maxf(0.05, GritConfig.petrel_num("petrel_repulsor_tick_s", 0.12))
	var total_dmg: float = GritConfig.petrel_num("petrel_repulsor_damage", 62.0) * _bonus("weapon_mult", 1.0)
	var num_ticks: float = maxf(1.0, channel_s / tick_s)
	var tick_dmg: float = total_dmg / num_ticks
	var kb: float = GritConfig.petrel_num("petrel_repulsor_knockback", 32.0) * (0.75 if _repulsor_first_tick else 0.30)
	_repulsor_first_tick = false
	var rays: Array[Vector3] = fan(palm, base_aim)
	for i: int in rays.size():
		_repulse_tick(palm, rays[i], reach, tick_dmg, kb, i == 0)


func _repulse_tick(palm: Vector3, aim: Vector3, reach: float, damage: float, knockback: float, primary: bool) -> void:
	# The line of sight decides what is hit; the blow itself comes from the palm.
	var hit: Dictionary = _hero.aim_ray(reach, aim)
	var end: Vector3 = hit.get("position", _hero.get_aim_point(reach, aim))
	aim = (end - palm).normalized()
	if primary:
		_rpc_repulsor_fx.rpc(palm, end, true, _repulsor_hand_right)
	else:
		_show("bolt", palm, end, 1.4)
	VfxManager.spark(end, -aim, Color(1.0, 0.78, 0.38), 6)
	var target: Node = hit.get("collider") as Node
	if target == null or not target.has_method("apply_damage"):
		return
	var overkill: bool = target.has_method("get_hp") and float(target.call("get_hp")) <= damage
	var payload: GameTypes.DamagePayload = PhysicsImpactBus.make_payload(_hero.get_peer_id(), damage, "repulsor", aim * knockback, end, hit.get("normal", Vector3.UP), false, overkill)
	if target.has_method("on_repulsor_hit") and bool(target.call("on_repulsor_hit", payload.to_dict())):
		return
	PhysicsImpactBus.apply_impact(target, payload)


func _end_repulsor_channel() -> void:
	_repulsor_state = REPULSOR_RECHARGE
	_repulsor_channel_left = 0.0
	_repulsor_recharge_left = maxf(0.2, GritConfig.petrel_num("petrel_repulsor_recharge_s", 1.35))
	var animator: HeroRigAnimator = _hero.get_animator()
	var palm: Vector3 = animator.get_socket("palm_r" if _repulsor_hand_right else "palm_l").global_position
	animator.set_repulsor_muzzle(1 if _repulsor_hand_right else -1, "cool")
	_rpc_repulsor_fx.rpc(palm, palm, false, _repulsor_hand_right)
	VfxManager.dust(palm, 0.95)
	VfxManager.sound("air_brake", palm)


@rpc("any_peer", "call_local", "unreliable")
func _rpc_repulsor_fx(from: Vector3, to: Vector3, active: bool, right_hand: bool) -> void:
	if _repulsor_beam_inner == null or _repulsor_beam_outer == null:
		return
	_repulsor_beam_inner.visible = active
	_repulsor_beam_outer.visible = active
	if _hero != null and _hero.get_animator() != null:
		_hero.get_animator().set_repulsor_muzzle((1 if right_hand else -1) if active else 0, "fire" if active else "cool")
	if active:
		# The arm lies along the beam on every machine, also when the target is close and the camera looks past the palm.
		_hero.get_animator().set_aim_target(to - from, 0.2, 1 if right_hand else -1)
		_repulsor_end = to
		_repulsor_until_ms = Time.get_ticks_msec() + 300
		_repulsor_side = "palm_r" if right_hand else "palm_l"
		_draw_repulsor()


func _draw_repulsor() -> void:
	var from: Vector3 = _seen(_hero.get_animator().get_socket(_repulsor_side).global_position)
	var pulse: float = 1.0 + 0.14 * sin(Time.get_ticks_msec() * 0.06)
	Fx.stretch(_repulsor_beam_outer, from, _repulsor_end, pulse)
	Fx.stretch(_repulsor_beam_inner, from, _repulsor_end, pulse * 0.9)


## A knot of gravity at the crosshair: drags foes in three times, then lets go with a bang.
func cast_gravity_well() -> void:
	if float(cooldowns["alt"]) > 0.0 or not _spend(22.0):
		return
	cooldowns["alt"] = _cfg("well_cooldown_s", 5.0)
	add_heat(6.0)
	_hero.face_aim(0.6)
	var animator: HeroRigAnimator = _hero.get_animator()
	animator.set_aim_target(_hero.get_aim_direction(), 0.45, 0)
	_hero.broadcast_anim("well_cast", 0.4, true)
	var at: Vector3 = _hero.get_aim_point(45.0)
	var reach: float = _cfg("well_radius_m", 10.0) * (1.5 if _augments.has(GameTypes.AugmentType.REPULSOR_GRAVITY_WELL) else 1.0)
	_show("bolt", animator.get_socket("palm_r").global_position, at, 2.0)
	for beat: int in 3:
		get_tree().create_timer(0.1 + beat * 0.35).timeout.connect(_gravity_well.bind(at, reach))
	get_tree().create_timer(1.25).timeout.connect(func() -> void:
		if is_inside_tree():
			_show("dome", at, Vector3.ZERO, 5.0)
			Fx.blast(get_tree(), _foes(), at, 6.0, 70.0, 22.0, _hero.get_peer_id(), "gravity_well"))


## Thin cutting beam. Three times as hard on titan plates and seals.
func cut_with_laser(delta: float) -> void:
	_laser_tick -= delta
	if _laser_tick > 0.0 or not _spend(1.4):
		return
	_laser_tick = LASER_TICK_S
	add_heat(1.5)
	_hero.face_aim(0.3)
	_hero.get_animator().set_aim_target(_hero.get_aim_direction(), 0.25, 1)
	_hero.broadcast_anim("repulsor_aim_r", 0.2, true)
	var palm: Vector3 = _hero.get_animator().get_socket("palm_r").global_position
	for aim: Vector3 in fan(palm, _gimbal(_hero.get_aim_direction(), LASER_RANGE_M)):
		var hit: Dictionary = _hero.aim_ray(LASER_RANGE_M, aim)
		var end: Vector3 = hit.get("position", _hero.get_aim_point(LASER_RANGE_M, aim))
		_show("laser", palm, end)
		var target: Node = hit.get("collider") as Node
		if target != null and target.has_method("apply_damage"):
			var on_plate: bool = target.has_method("has_plate_at") and bool(target.call("has_plate_at", end))
			PhysicsImpactBus.impact(target, _hero.get_peer_id(), _cfg("laser_dps", 150.0) * LASER_TICK_S * _bonus("weapon_mult", 1.0) * (3.0 if on_plate else 1.0), "arc_laser", aim * 1.5, end)


## Shotgun of air: everything in a short cone leaves.
func cone_punt() -> void:
	if float(cooldowns["alt"]) > 0.0 or not _spend(16.0):
		return
	cooldowns["alt"] = _cfg("punt_cooldown_s", 2.2)
	add_heat(7.0)
	_hero.face_aim(0.6)
	_hero.get_animator().set_aim_target(_hero.get_aim_direction(), 0.4, 0)
	_hero.broadcast_anim("punt_blast", 0.35, true)
	_hero.get_camera_rig().add_shake(0.35)
	var aim: Vector3 = _hero.get_aim_direction()
	_show("dome", _chest() + aim * 3.0, Vector3.ZERO, 3.0)
	VfxManager.sound("slam", _hero.global_position)
	if not _hero.is_on_floor():
		_hero.velocity -= aim * 9.0
	punch_cone(_cfg("punt_range_m", 10.0), 0.6, _cfg("punt_damage", 65.0), _cfg("punt_impulse", 44.0), "concussive_punt")


## Hits every foe in a cone in front of the hero. Returns how many.
func punch_cone(reach: float, tight: float, damage: float, impulse: float, tag: String) -> int:
	var from: Vector3 = _hero.global_position + Vector3.UP
	var aim: Vector3 = _hero.get_aim_direction()
	var hits: int = 0
	for group: StringName in [&"enemies", &"boss", &"destructible_props"]:
		for victim: Node3D in Fx.near(get_tree(), group, from, reach):
			var to: Vector3 = Fx.center(victim) - from
			if to.normalized().dot(aim) > tight or to.length() < 1.6:
				PhysicsImpactBus.impact(victim, _hero.get_peer_id(), damage * _bonus("weapon_mult", 1.0), tag, (aim + Vector3.UP * 0.25).normalized() * impulse, Fx.center(victim))
				hits += 1
	return hits


# --- Micro-missiles ------------------------------------------------------------------------------

func _lock_cap() -> int:
	return int(_cfg("micro_missile_twin_locks", 12.0)) if _augments.has(GameTypes.AugmentType.TWIN_LINKED_MISSILES) else int(_cfg("micro_missile_base_locks", 6.0))


func _acquire_locks(delta: float) -> void:
	if _hero.get_origin_tier() < GameTypes.OriginTier.MK2_AERIAL or _missile_cd > 0.0:
		return
	var before: int = _locks.size()
	_locks = _locks.filter(func(t: Variant) -> bool: return is_instance_valid(t) and (t as Node3D).is_inside_tree())
	var builder: BuildManager = get_tree().get_first_node_in_group("build_manager") as BuildManager
	_lock_timer += delta * (builder.get_pylon_lock_speed_mult() if builder != null else 1.0)
	if _lock_timer >= LOCK_INTERVAL_S and _locks.size() < _lock_cap():
		_lock_timer = 0.0
		var next: Node3D = _best_lock()
		if next != null:
			_locks.append(next)
	if _locks.size() != before:
		GameEvents.hero_missile_locks_updated.emit(_locks)


## Prefers unlocked targets near the crosshair; the boss can soak up several locks.
func _best_lock() -> Node3D:
	var from: Vector3 = _hero.global_position
	var aim: Vector3 = _hero.get_aim_direction()
	var reach: float = LOCK_RANGE_M
	var director: Node = get_tree().get_first_node_in_group("run_director")
	if director != null:
		reach *= float(director.call("get_lock_range_mult"))
	var best: Node3D = null
	var best_score: float = 0.88
	for group: StringName in [&"enemies", &"boss", &"painted_lock_target"]:
		for candidate: Node3D in Fx.near(get_tree(), group, from, reach):
			var score: float = aim.dot((Fx.center(candidate) - from).normalized())
			if _locks.has(candidate):
				score -= 0.08 if group != &"enemies" else 1.0
			if score > best_score:
				best = candidate
				best_score = score
	return best


## Straight-flying rocket, no lock needed.
func fire_dumb_missile() -> void:
	if not _spend(4.0):
		return
	_fire_cd = _cfg("dumbfire_interval_s", 0.26)
	add_heat(2.4)
	_right_hand = not _right_hand
	_hero.face_aim(0.6)
	_hero.broadcast_anim("repulsor_aim_r", 0.24, true)
	var from: Vector3 = _hero.get_animator().get_socket("shoulder_r" if _right_hand else "shoulder_l").global_position
	var way: Vector3 = crosshair_way(from, 120.0)
	var missile: HeroMissile = HeroMissile.new()
	missile.setup(null, way * (HeroMissile.SPEED * 1.25 + maxf(0.0, _hero.velocity.dot(way))), _cfg("micro_missile_damage", 42.0) * _bonus("weapon_mult", 1.0), _hero.get_peer_id())
	_hero.get_parent().add_child(missile)
	missile.global_position = from
	VfxManager.sound("missile", from)


func _drop_locks() -> void:
	if not _locks.is_empty():
		_locks = []
		GameEvents.hero_missile_locks_updated.emit(_locks)


func fire_missiles() -> void:
	if not _spend(_locks.size() * 2.5):
		_drop_locks()
		return
	_missile_cd = MISSILE_COOLDOWN_S
	add_heat(_locks.size() * 1.2)
	_hero.broadcast_anim("repulsor_dual_fire", 0.35, true)
	var animator: HeroRigAnimator = _hero.get_animator()
	var damage: float = _cfg("micro_missile_damage", 42.0) * _bonus("weapon_mult", 1.0)
	for i: int in _locks.size():
		if not is_instance_valid(_locks[i]):
			continue
		var left: bool = i % 2 == 0
		var missile: HeroMissile = HeroMissile.new()
		var side: Vector3 = _hero.get_camera_rig().get_yaw_basis().x * (-1.0 if left else 1.0)
		# A missile slower than the suit would climb away behind it: it takes his speed along and, the faster he goes,
		# the less it pops up before it turns in.
		var ahead: Vector3 = _hero.get_aim_direction()
		var carried: float = maxf(0.0, _hero.velocity.dot(ahead))
		var rush: float = smoothstep(15.0, 55.0, carried)
		var start: Vector3 = (side * (5.0 + i) + Vector3.UP * (13.0 + i)) * (1.0 - 0.75 * rush) + ahead * 30.0 * rush
		missile.setup(_locks[i], start + _hero.velocity * lerpf(0.5, 1.0, rush), damage, _hero.get_peer_id(), carried)
		_hero.get_parent().add_child(missile)
		missile.global_position = animator.get_socket("shoulder_l" if left else "shoulder_r").global_position
	VfxManager.sound("missile", _hero.global_position)
	_drop_locks()


# --- Shield --------------------------------------------------------------------------------------

func is_parrying() -> bool:
	return Time.get_ticks_msec() < _parry_until_ms


func parry() -> void:
	_parry_until_ms = Time.get_ticks_msec() + int(PARRY_WINDOW_S * 1000.0)
	_hero.broadcast_anim("block", 0.35, true)
	Fx.pulse(_hero, _hero.global_position + Vector3.UP, PARRY_RADIUS_M * 0.5, Color(0.5, 0.9, 1.0), PARRY_WINDOW_S, true)
	for beat: int in 4:
		get_tree().create_timer(beat * PARRY_WINDOW_S * 0.25).timeout.connect(reflect_projectiles.bind(PARRY_RADIUS_M))


## Sends hostile projectiles in reach back where they came from.
func reflect_projectiles(reach: float) -> void:
	if not is_inside_tree():
		return
	for shot: Node3D in Fx.near(get_tree(), &"enemy_projectiles", _hero.global_position + Vector3.UP, reach):
		shot.call("reflect", _hero.get_peer_id())


## Runs incoming damage through the parry window, then the shield pool. Returns what is left.
func absorb(amount: float) -> float:
	if Time.get_ticks_msec() < _parry_until_ms:
		_parry_until_ms = 0
		VfxManager.sound("shield_parry", _hero.global_position)
		var groups: Array[StringName] = [&"enemies", &"boss"]
		Fx.blast(get_tree(), groups, _hero.global_position, PARRY_RADIUS_M, 40.0 + amount, 26.0, _hero.get_peer_id(), "shield_parry")
		if _augments.has(GameTypes.AugmentType.KINETIC_ABSORBER_SHIELD):
			start_overdrive(3.0)
		return 0.0
	var soaked: float = minf(shield, amount)
	shield -= soaked
	return amount - soaked


# --- Unibeam (internal id: keel_beam / keelbeam_brace) -------------------------------------------

func start_beam() -> void:
	if is_channelling() or _ult_cd > 0.0:
		return
	var omega_cost: float = GritConfig.petrel_num("petrel_unibeam_omega_cost", 45.0)
	var base_cost: float = GritConfig.petrel_num("petrel_unibeam_base_cost", 85.0)
	var is_omega: bool = _hero.get_origin_tier() == GameTypes.OriginTier.OMEGA_SUIT
	var unlocked: bool = is_omega or _supercharged or (uses_simplified_contract() and energy >= base_cost)
	if not unlocked:
		return
	var cost: float = omega_cost if (is_omega or _supercharged) else base_cost
	if not _supercharged and not _spend(cost):
		return
	_supercharged = false
	_ult_cd = GritConfig.petrel_num("petrel_unibeam_cooldown_s", 10.0)
	_beam_charge_left = maxf(0.0, GritConfig.petrel_num("petrel_unibeam_charge_s", 0.30))
	_beam_left = maxf(0.5, GritConfig.petrel_num("petrel_unibeam_duration_s", 3.4))
	_beam_tick = 0.0
	_beam_first_hit_frozen = false
	_hero.face_aim(_beam_charge_left + 0.35)
	_hero.broadcast_anim("keelbeam_brace", _beam_charge_left + 0.35, true)
	VfxManager.sound("unibeam", _chest())
	AudioMixer.play_at_tuned("thump", _chest(), -2.0, 0.72)
	if _beam_charge_left <= 0.0:
		_on_unibeam_ignite()


func _on_unibeam_ignite() -> void:
	Fx.spike(get_tree(), "unibeam")
	if _hero.is_local():
		_hero.get_camera_rig().set_fov_kick(GritConfig.petrel_num("petrel_unibeam_fov_kick", 7.5))
		_hero.get_camera_rig().kick(-_hero.get_aim_direction(), 0.55)
		_hero.get_camera_rig().add_shake(0.38)
	_show("ring", _chest(), Vector3.ZERO, 2.4)
	_show("spark", _chest(), _hero.get_aim_direction())


func _update_beam(delta: float) -> void:
	if _beam_charge_left > 0.0:
		_beam_charge_left -= delta
		_hero.face_aim(0.3)
		_hero.get_animator().set_aim_target(_hero.get_aim_direction(), 0.25, 0)
		_hero.broadcast_anim("keelbeam_brace", 0.25, true)
		if _unibeam_charge_mesh != null:
			_unibeam_charge_mesh.visible = true
			_unibeam_charge_mesh.global_position = _chest()
			var pulse: float = 0.8 + 0.65 * (1.0 - clampf(_beam_charge_left / maxf(0.05, GritConfig.petrel_num("petrel_unibeam_charge_s", 0.30)), 0.0, 1.0))
			_unibeam_charge_mesh.scale = Vector3.ONE * pulse
		if _hero.is_local():
			_hero.get_camera_rig().add_shake(0.09)
			_hero.get_camera_rig().set_fov_kick(-3.0)
		if _beam_charge_left <= 0.0:
			_beam_charge_left = 0.0
			if _unibeam_charge_mesh != null:
				_unibeam_charge_mesh.visible = false
			_on_unibeam_ignite()
		return
	if _unibeam_charge_mesh != null and _unibeam_charge_mesh.visible:
		_unibeam_charge_mesh.visible = false
	if _beam_left <= 0.0:
		if _beam_end != Vector3.INF:
			_beam_end = Vector3.INF
			_draw_beam()
			_show("steam", _chest(), Vector3.ZERO, 2.2)
			if _hero.is_local() and not is_dashing():
				_hero.get_camera_rig().set_fov_kick(0.0)
		return
	_beam_left -= delta
	_hero.face_aim(0.3)
	_hero.get_animator().set_aim_target(_hero.get_aim_direction(), 0.25, 0)
	_hero.broadcast_anim("keelbeam_brace", 0.2, true)
	add_heat(9.0 * delta)
	var reach: float = GritConfig.petrel_num("petrel_unibeam_range_m", BEAM_RANGE_M)
	var hit: Dictionary = _hero.aim_ray(reach)
	_beam_end = hit.get("position", _hero.get_aim_point(reach))
	_draw_beam()
	if _hero.is_local():
		_hero.get_camera_rig().set_fov_kick(GritConfig.petrel_num("petrel_unibeam_fov_kick", 7.5))
		_hero.get_camera_rig().add_shake(0.11)
	var director: Node = get_tree().get_first_node_in_group("run_director")
	if director != null:
		director.call("drain_stability", _cfg("unibeam_stability_drain", 4.5) * delta)
	_beam_tick += delta
	if _beam_tick < BEAM_TICK_S:
		return
	_beam_tick -= BEAM_TICK_S
	var origin: Vector3 = _chest()
	var dps: float = GritConfig.petrel_num("petrel_unibeam_dps", 380.0)
	var damage: float = dps * BEAM_TICK_S * _bonus("weapon_mult", 1.0) * (1.25 if _assemble_left > 0.0 else 1.0)
	VfxManager.spark(_beam_end, -_hero.get_aim_direction(), Color(1.0, 0.85, 0.45), 8)
	var direct: Node = hit.get("collider") as Node
	if direct != null and direct.has_method("apply_damage"):
		_beam_hit(direct, damage, _beam_end)
	var rays: Array[Vector3] = fan(origin, _hero.get_aim_direction())
	for i: int in range(1, rays.size()):
		var side: Dictionary = _ray(origin, rays[i], reach)
		var side_end: Vector3 = side.get("position", origin + rays[i] * reach)
		_show("bolt", origin, side_end, 6.0)
		_beam_line(origin, side_end, damage, null, reach)
	_beam_line(origin, _beam_end, damage, direct, reach)


func _beam_line(from: Vector3, to: Vector3, damage: float, skip: Node, reach: float) -> void:
	var width: float = 1.45 * _beam_width()
	for group: StringName in [&"enemies", &"boss"]:
		for victim: Node3D in Fx.near(get_tree(), group, _hero.global_position, reach):
			var at: Vector3 = Fx.center(victim)
			if victim != skip and Geometry3D.get_closest_point_to_segment(at, from, to).distance_to(at) < width + float(victim.get_meta("reach", 0.0)) * 0.65:
				_beam_hit(victim, damage, at)


func _beam_hit(target: Node, damage: float, at: Vector3) -> void:
	var shred_pct: float = GritConfig.petrel_num("petrel_unibeam_armor_shred", 0.28)
	var shred_dur: float = GritConfig.petrel_num("petrel_unibeam_shred_duration_s", 8.0)
	if target.has_method("apply_armor_shred"):
		target.call("apply_armor_shred", shred_pct, shred_dur)
	elif "boss" in target and target.get("boss") != null and (target.get("boss") as Node).has_method("apply_armor_shred"):
		(target.get("boss") as Node).call("apply_armor_shred", shred_pct, shred_dur)
	var kb: float = GritConfig.petrel_num("petrel_unibeam_knockback", 18.0)
	PhysicsImpactBus.impact(target, _hero.get_peer_id(), damage, "keel_beam", _hero.get_aim_direction() * kb, at)
	if _hero.is_local() and not _beam_first_hit_frozen:
		_beam_first_hit_frozen = true
		HitFeel.freeze(target, 0.05)
		HitFeel.freeze(_hero.get_animator(), 0.05)


func _beam_width() -> float:
	var base: float = GritConfig.petrel_num("petrel_unibeam_width_mult", 2.0)
	return base * (_cfg("assemble_beam_width_mult", 1.5) if _assemble_left > 0.0 else 1.0)


func _chest() -> Vector3:
	return _hero.get_animator().get_socket("chest_core").global_position


func _draw_beam() -> void:
	var active: bool = _beam_end != Vector3.INF
	_beam_mesh.visible = active
	if _beam_core_mesh != null:
		_beam_core_mesh.visible = active
	if active:
		var w: float = _beam_width() * (1.0 + 0.14 * sin(Time.get_ticks_msec() * 0.06))
		var from: Vector3 = _seen(_chest())
		Fx.stretch(_beam_mesh, from, _beam_end, w)
		if _beam_core_mesh != null:
			Fx.stretch(_beam_core_mesh, from, _beam_end, w * 0.85)


# --- Ground slam & Superhero Landing -------------------------------------------------------------

## Off cooldown and not already on the way down.
func can_smash() -> bool:
	return not _slamming and _slam_cd <= 0.0


## Ctrl in the air (Petrel) or double-tap Space while flying (the others): cuts thrusters, dives sharply, and snaps into a three-point superhero landing.
## Works from both low and high altitude over flat ground or terrain, with zero fall damage.
func start_superhero_landing() -> void:
	if _slamming:
		return
	_superhero_landing = true
	_slam_cd = 0.0
	VfxManager.sound("air_brake", _hero.global_position)
	if _hero.is_on_floor():
		_land_superhero()
		return
	_slamming = true
	_slam_age = 0.0
	var alt: float = maxf(0.0, _hero.global_position.y - _hero.ground_point(_hero.global_position).y)
	_slam_speed = clampf(34.0 + alt * 0.9, 34.0, 68.0)
	_hero.velocity = Vector3(_hero.velocity.x * 0.35, -_slam_speed, _hero.velocity.z * 0.35)
	_hero.broadcast_anim("slam_dive", 4.0, false)


func start_slam() -> void:
	if _slamming or _slam_cd > 0.0:
		return
	_superhero_landing = false
	if _hero.is_on_floor():
		_slam_cd = 0.8
		_hero.broadcast_anim("slam_impact_pose", 0.45, false)
		_shockwave(_cfg("slam_base_radius_m", 8.0) * 0.55, _cfg("slam_base_damage", 85.0) * 0.6, 20.0)
		return
	_slamming = true
	_slam_age = 0.0
	_slam_speed = SLAM_DIVE_SPEED
	_hero.broadcast_anim("slam_dive", 6.0, false)


func _update_slam(delta: float) -> void:
	_slam_age += delta
	_slam_speed = maxf(_slam_speed, absf(_hero.velocity.y))
	var target_down: float = _slam_speed if _superhero_landing else maxf(SLAM_DIVE_SPEED, _slam_speed)
	_hero.velocity = Vector3(_hero.velocity.x * 0.85, -target_down, _hero.velocity.z * 0.85)
	if _hero.is_on_floor() and (_slam_age > 0.03 or _superhero_landing):
		if _superhero_landing:
			_land_superhero()
		else:
			_land_slam()
	elif _slam_age > 6.0:
		cancel_slam()


func cancel_slam() -> void:
	_slamming = false
	_superhero_landing = false
	_hero.get_animator().play_once("hover_idle", 0.0)


func _land_superhero() -> void:
	_slamming = false
	_superhero_landing = false
	_slam_cd = 0.55
	heat = maxf(0.0, heat - 35.0)
	_hero.velocity = Vector3.ZERO
	_hero.set_state(GameTypes.MovementState.GROUNDED)
	_hero.on_slam_landed()
	_hero.broadcast_anim("superhero_landing", 0.72, false)
	var at: Vector3 = _hero.global_position
	var radius: float = clampf(7.5 + _slam_speed * 0.14, 7.5, 16.0)
	VfxManager.dust(at, clampf(radius * 0.45, 3.0, 7.5))
	_hero.get_camera_rig().kick(Vector3.DOWN, 0.85)
	_hero.get_camera_rig().add_shake(0.55)
	_shockwave(radius, _cfg("slam_base_damage", 85.0) * (0.9 + _slam_speed / 100.0), 28.0)
	VoicePlayer.hero(_hero.get_peer_id(), "landing")


func _land_slam() -> void:
	_slamming = false
	_slam_cd = 0.8
	heat = maxf(0.0, heat - 40.0)
	_hero.on_slam_landed()
	_hero.broadcast_anim("slam_impact_pose", 0.5, false)
	var radius: float = _cfg("slam_base_radius_m", 8.0) + _cfg("slam_velocity_radius_scale", 0.22) * _slam_speed
	var push: float = 34.0
	if _augments.has(GameTypes.AugmentType.METEOR_DIVE_THRUSTERS) or _augments.has(GameTypes.AugmentType.METEOR_ANVIL):
		radius *= 2.0
		push *= 2.0
	if _synced_with_ally():
		radius = maxf(radius, _cfg("sync_orbit_slam_radius_m", 25.0))
		push *= 1.5
		GameEvents.black_box_highlight_triggered.emit("SYNC SLAM", "Two heroes, one crater", int(_cfg("hit_stop_black_box_ms", 120.0)))
	_shockwave(radius, _cfg("slam_base_damage", 85.0) * (1.0 + _slam_speed / 90.0), push)


## The landing after a jump out of the plane. It never harms a friend.
func land_from_sky(fall: float) -> void:
	_slam_cd = 0.8
	_hero.on_slam_landed()
	_hero.broadcast_anim("slam_impact_pose", 0.7, false)
	var radius: float = GameConfig.num("plane.landing_radius_m", 9.0) + minf(fall, 60.0) * 0.08
	var at: Vector3 = _hero.global_position
	_rpc_slam_fx.rpc(at, radius)
	_hero.get_camera_rig().kick(Vector3.DOWN, 1.0)
	_hero.get_camera_rig().add_shake(0.6)
	Fx.blast(get_tree(), _foes(), at, radius, GameConfig.num("plane.landing_damage", 160.0) * (1.0 + minf(fall, 60.0) / 60.0), 30.0, _hero.get_peer_id(), "superhero_slam")
	VoicePlayer.hero(_hero.get_peer_id(), "landing")


func _synced_with_ally() -> bool:
	var now: int = Time.get_ticks_msec()
	var window: int = int(_cfg("sync_orbit_slam_window_s", 1.5) * 1000.0)
	_recent_slams = _recent_slams.filter(func(s: Dictionary) -> bool: return now - int(s["ms"]) < window)
	for s: Dictionary in _recent_slams:
		if int(s["peer"]) != _hero.get_peer_id() and (s["at"] as Vector3).distance_to(_hero.global_position) < _cfg("sync_orbit_slam_dist_m", 10.0):
			return true
	return false


func _shockwave(radius: float, damage: float, push: float) -> void:
	var at: Vector3 = _hero.global_position
	_rpc_slam_fx.rpc(at, radius)
	_hero.get_camera_rig().add_shake(0.7)
	damage *= _bonus("weapon_mult", 1.0)
	Fx.blast(get_tree(), _foes(), at, radius, damage, push, _hero.get_peer_id(), "superhero_slam")
	var friends: Array[StringName] = [&"heroes"]
	Fx.blast(get_tree(), friends, at, radius * 0.7, damage, push * 0.8, _hero.get_peer_id(), "superhero_slam", true)
	for prop: Node3D in Fx.near(get_tree(), &"destructible_props", at, radius):
		PhysicsImpactBus.impact(prop, _hero.get_peer_id(), damage, "superhero_slam", (prop.global_position - at).normalized() * push * 0.5, prop.global_position)
	for zone: Node3D in Fx.near(get_tree(), &"pickups", at, radius):
		if zone.get_meta("zone_kind", "") == "magma_vent":
			zone.call("erupt")
	if _augments.has(GameTypes.AugmentType.REPULSOR_GRAVITY_WELL):
		get_tree().create_timer(0.45).timeout.connect(_gravity_well.bind(at, radius + 8.0))


@rpc("any_peer", "call_local", "unreliable")
func _rpc_slam_fx(at: Vector3, radius: float) -> void:
	_recent_slams.append({"peer": _hero.get_peer_id(), "at": at, "ms": Time.get_ticks_msec()})
	Fx.pulse(_hero.get_parent(), at + Vector3.UP * 0.3, radius, _tint, 0.45)
	VfxManager.sound("slam", at)


func _gravity_well(at: Vector3, radius: float) -> void:
	Fx.pulse(_hero.get_parent(), at + Vector3.UP, radius * 0.5, Color(0.6, 0.4, 1.0), 0.5, true)
	for victim: Node3D in Fx.near(get_tree(), &"enemies", at, radius):
		var pull: Vector3 = (at - victim.global_position).limit_length(20.0)
		PhysicsImpactBus.impact(victim, _hero.get_peer_id(), 12.0, "gravity_well", pull, Fx.center(victim))


# --- Tractor -------------------------------------------------------------------------------------

func toggle_tractor() -> void:
	if is_instance_valid(_held):
		_hurl()
		return
	var from: Vector3 = _hero.global_position + Vector3.UP
	var aim: Vector3 = _hero.get_aim_direction()
	var best: float = 0.9
	for group: StringName in [&"tractorable", &"heroes"]:
		for candidate: Node3D in Fx.near(get_tree(), group, from, _cfg("tractor_range_m", 28.0)):
			if candidate == _hero:
				continue
			var score: float = aim.dot((Fx.center(candidate) - from).normalized())
			if score > best:
				best = score
				_held = candidate
	if not is_instance_valid(_held):
		var plate: Vector3 = PlateDebris.lying_near(_hero.global_position, 3.5)
		if plate.is_finite():
			CookedLedger.toss_plate(_hero.get_peer_id(), plate, (aim + Vector3.UP * 0.12).normalized() * 38.0)
			_hero.broadcast_anim("throw", 0.5, false)
			return
	if is_instance_valid(_held):
		if _held.is_in_group("heroes") or not NetProtocol.is_server_authority():
			_hurl()
		else:
			_hero.broadcast_anim("two_palm_blast", 0.35, true)


func _hurl() -> void:
	var velocity: Vector3 = (_hero.get_aim_direction() + Vector3.UP * 0.12).normalized() * _cfg("tractor_hurl_impulse", 55.0)
	_hero.broadcast_anim("throw", 0.45, true)
	NetProtocol.request_tractor_grab.rpc_id(1, _held.get_path(), true, velocity)
	_held = null
	VfxManager.sound("harpoon_fire", _hero.global_position)


func get_held() -> Node3D:
	return _held if is_instance_valid(_held) else null


func has_tractor_target() -> bool:
	if is_instance_valid(_held) or PlateDebris.lying_near(_hero.global_position, 3.5).is_finite():
		return true
	var from: Vector3 = _hero.global_position + Vector3.UP
	var aim: Vector3 = _hero.get_aim_direction()
	for group: StringName in [&"tractorable", &"heroes"]:
		for candidate: Node3D in Fx.near(get_tree(), group, from, _cfg("tractor_range_m", 28.0)):
			if candidate != _hero and aim.dot((Fx.center(candidate) - from).normalized()) > 0.9:
				return true
	return false


func has_finishable() -> bool:
	return _finishable() != null


func _update_held(delta: float) -> void:
	_tether.visible = is_instance_valid(_held) and _held.is_inside_tree()
	if not _tether.visible:
		return
	var hold: Vector3 = _hero.global_position + Vector3.UP * 1.5 + _hero.get_aim_direction() * 5.0
	Fx.stretch(_tether, _hero.get_animator().get_socket("palm_l").global_position, _held.global_position)
	if _held is RigidBody3D:
		(_held as RigidBody3D).freeze = false
		(_held as RigidBody3D).linear_velocity = (hold - _held.global_position) * 9.0
	elif _held.has_method("apply_stasis"):
		_held.call("apply_stasis", 0.3)
		_held.global_position = _held.global_position.lerp(hold, 1.0 - exp(-9.0 * delta))


# --- Augments ------------------------------------------------------------------------------------

func _on_augment_selected(peer_id: int, augment_id: int) -> void:
	if (peer_id if peer_id > 0 else 1) == _hero.get_peer_id():
		grant_augment(augment_id)


func grant_augment(augment_id: int) -> void:
	if _augments.has(augment_id) or _augments.size() >= int(_cfg("max_augments", 4.0)):
		return
	_augments.append(augment_id)
	GameEvents.hero_augment_equipped.emit(_hero.get_peer_id(), augment_id)
	if augment_id == GameTypes.AugmentType.AUXILIARY_DRONE_SWARM:
		for i: int in 2:
			var drone: MeshInstance3D = Fx.mesh(Fx.ball(0.16), Fx.glow(Color(0.5, 1.0, 0.8), 4.0))
			_hero.add_child(drone)
			_drones.append(drone)


func get_augments() -> Array[int]:
	return _augments


func _update_drones(delta: float) -> void:
	if _drones.is_empty():
		return
	var t: float = Time.get_ticks_msec() * 0.002
	for i: int in _drones.size():
		_drones[i].position = Vector3(cos(t + i * PI) * 1.7, 2.0 + sin(t * 1.7) * 0.2, sin(t + i * PI) * 1.7)
	_drone_timer += delta
	if _drone_timer < 0.8 or not _hero.is_armored():
		return
	_drone_timer = 0.0
	var target: Node3D = Fx.nearest(get_tree(), &"enemies", _hero.global_position, 30.0)
	if target == null:
		return
	for drone: MeshInstance3D in _drones:
		Fx.beam(_hero.get_parent(), drone.global_position, Fx.center(target), 0.03, Color(0.5, 1.0, 0.8))
		PhysicsImpactBus.impact(target, _hero.get_peer_id(), 10.0, "drone_bolt", Vector3.ZERO, Fx.center(target))


func _update_wake(delta: float) -> void:
	if not _augments.has(GameTypes.AugmentType.AFTERBURNER_NAPALM_WAKE) or _hero.get_movement_state() != GameTypes.MovementState.FLIGHT_BOOST:
		return
	_wake_timer += delta
	if _wake_timer < 0.3:
		return
	_wake_timer = 0.0
	var patch: Node3D = Node3D.new()
	var flame: MeshInstance3D = Fx.mesh(Fx.tube(2.6, 0.3, 1.8), Fx.glow(Color(1.0, 0.35, 0.05), 3.0, 0.5))
	patch.add_child(flame)
	_hero.get_parent().add_child(patch)
	patch.global_position = _hero.ground_point(_hero.global_position)
	var tw: Tween = patch.create_tween()
	for i: int in 8:
		tw.tween_interval(0.5)
		tw.tween_callback(_burn.bind(patch))
	tw.tween_callback(patch.queue_free)


func _burn(patch: Node3D) -> void:
	for victim: Node3D in Fx.near(get_tree(), &"enemies", patch.global_position, 3.0):
		PhysicsImpactBus.impact(victim, _hero.get_peer_id(), 6.0, "napalm", Vector3.ZERO, Fx.center(victim))


# --- Combos --------------------------------------------------------------------------------------

func _on_assemble(duration_s: float, peer_ids: Array[int]) -> void:
	if peer_ids.has(_hero.get_peer_id()):
		_assemble_left = duration_s
		energy = 100.0


## V: any foe under 15% health and in reach dies in style. With nobody that weak around it is a quick shove.
func finish() -> void:
	if _shove_cd > 0.0:
		return
	_shove_cd = 0.45
	var victim: Node3D = _finishable()
	if victim == null:
		shove()
		return
	var at: Vector3 = Fx.center(victim)
	var from: Vector3 = _hero.global_position
	_show("bolt", from + Vector3.UP, at, 2.0)
	var step: Vector3 = victim.global_position - from
	if step.length() > 2.0:
		_hero.global_position = victim.global_position - step.normalized() * 1.6 + Vector3.UP * 0.2
	NetProtocol.execute_aerial_finisher.rpc_id(1, victim.get_path())
	GameEvents.aerial_execution_triggered.emit(_hero.get_peer_id(), at)
	GameEvents.black_box_highlight_triggered.emit(_finisher_title(), _finisher_line(), int(_cfg("hit_stop_black_box_ms", 120.0)))
	Fx.spike(get_tree(), "aerial_execution")
	energy = energy_cap()
	_hero.heal(_hero.get_max_hp() * _cfg("execution_heal_pct", 0.25))
	_hero.begin_execution(_cfg("execution_duration_s", 0.8))
	_hero.get_camera_rig().splat(_cfg("execution_duration_s", 0.8))
	_tag_team(at)


func _finisher_title() -> String:
	return "AERIAL EXECUTION"


func _finisher_line() -> String:
	return "Target eliminated."


func _finishable() -> Node3D:
	var from: Vector3 = _hero.global_position + Vector3.UP
	var aim: Vector3 = _hero.get_aim_direction()
	var best: Node3D = null
	var best_score: float = 0.25
	for victim: Node3D in Fx.near(get_tree(), &"enemies", from, _cfg("execution_range_m", 22.0)):
		if not bool(victim.call("is_finishable")):
			continue
		var to: Vector3 = Fx.center(victim) - from
		var score: float = aim.dot(to.normalized()) if to.length() > 5.0 else 1.0
		if score > best_score and get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(from, Fx.center(victim), 1 | 2)).is_empty():
			best = victim
			best_score = score
	return best


## An ally or Halyard next to the kill joins in: the crowd around it gets hit too.
func _tag_team(at: Vector3) -> void:
	var partner: Node3D = null
	for mate: Node3D in Fx.near(get_tree(), &"heroes", at, 14.0):
		if mate != _hero and bool(mate.call("is_armored")):
			partner = mate
	var companion: Node3D = get_tree().get_first_node_in_group("jarvis_wingman") as Node3D
	if partner == null and companion != null and bool(companion.call("is_active")) and companion.global_position.distance_to(at) < 24.0:
		partner = companion
	if partner == null:
		return
	_show("bolt", Fx.center(partner), at, 3.0)
	Fx.blast(get_tree(), _foes(), at - Vector3.UP, 8.0, 90.0, 26.0, _hero.get_peer_id(), "tag_team")
	Fx.ticker("Coordinated strike confirmed.")


func shove() -> void:
	_hero.face_aim(0.4)
	_hero.broadcast_anim("aerial_exec_grab", 0.35, false)
	_hero.get_camera_rig().add_shake(0.12)
	if punch_cone(3.4, 0.3, 14.0, 24.0, "shove") > 0:
		VfxManager.sound("friendly_bonk", _hero.global_position)

class_name HeroCombat
extends Node3D

## Energy, heat, abilities, tractor, augments and combos. Only the local hero runs input.
## Every hero answers to the same keys (LMB, RMB, Q, E, X, F, M, Esc). A new hero overrides _use_weapon,
## ability_q, ability_e, finish, and start_beam, and never reads the keyboard anywhere else.

const PARRY_WINDOW_S: float = 0.6
const PARRY_RADIUS_M: float = 6.0
const SLAM_DIVE_SPEED: float = 58.0
const SHIELD_MAX: float = 80.0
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
var _parry_until_ms: int = 0
var _beam_end: Vector3 = Vector3.INF
var _slamming: bool = false
var _superhero_landing: bool = false
var _slam_age: float = 0.0
var _slam_speed: float = 0.0
var _slam_cd: float = 0.0
var _ult_cd: float = 0.0
var _ult_was_ready: bool = false
var _shove_cd: float = 0.0
var _held: Node3D
var _tether: MeshInstance3D
var _wake_timer: float = 0.0
var _drones: Array[MeshInstance3D] = []
var _drone_timer: float = 0.0
var _boss_tools: Array[String] = []
## Staged finisher beat (shared by all six heroes). Only the local hero ever runs this.
const FINISHER_RESERVATION: String = "_aether_finisher"
var _finishing: bool = false
var _fin_elapsed: float = 0.0
var _fin_total: float = 1.2
var _fin_windup: float = 0.25
var _fin_impact: float = 0.15
var _fin_hold: float = 0.5
var _fin_settle: float = 0.3
var _fin_impact_done: bool = false
var _fin_victim: Node3D = null
var _fin_victim_start: Vector3 = Vector3.ZERO
var _fin_lunge_from: Vector3 = Vector3.ZERO
var _fin_lunge_target: Vector3 = Vector3.ZERO


func setup(hero: PetrelHero) -> void:
	_hero = hero
	_tint = hero.get_kit().emissive_color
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
	return false


## Drops whatever he is channelling.
func cancel_channel() -> void:
	pass


## The jets ask before they open up.
func can_boost() -> bool:
	return true


## True while he is a projectile himself: nothing throws him and no wall makes him tumble.
## Metres the camera stands further off, or nearer, for what he is doing.
func camera_length() -> float:
	return 0.0


func is_ramming() -> bool:
	return false


func is_dashing() -> bool:
	return false


## After the slide of a tick in which is_dashing() was true.
func dash_moved() -> void:
	pass


## End of the active beam, or Vector3.INF when the beam is off.
func get_beam_end() -> Vector3:
	return _beam_end


## Remote heroes get their beam from the motion snapshot.
func show_remote_beam(end: Vector3) -> void:
	_beam_end = end


func get_locks() -> Array[Node3D]:
	return _locks


# --- Per-frame -----------------------------------------------------------------------------------

func tick(delta: float, can_act: bool) -> void:
	_fire_cd -= delta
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
	_tick_finisher(delta)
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
		cancel_channel()
	_tick_own(delta, can_act and not _hero.is_building() and not _slamming)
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
	return ""


func is_ultimate_ready() -> bool:
	return false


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
	_update_shield(delta, regen)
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


func _update_shield(delta: float, regen: float) -> void:
	if suit_mode == GameTypes.SuitMode.SHIELDS and energy > 1.0:
		if shield < SHIELD_MAX:
			energy -= regen * 0.8 * delta
		shield = minf(SHIELD_MAX, shield + _bonus("shield_regen", 0.0) * delta)
	else:
		shield = maxf(0.0, shield - 6.0 * delta)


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
			cancel_channel()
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


# --- What every hero brings himself --------------------------------------------------------------

func _use_weapon(_delta: float) -> void:
	pass


## Whatever a weapon left hanging in the air goes away: called on a swap, a stagger and in build mode.
func _holster() -> void:
	pass


func ability_q() -> void:
	pass


func ability_e() -> void:
	pass


func start_beam() -> void:
	pass


## Once per tick after the keys: what runs on by itself.
func _tick_own(_delta: float, _can_act: bool) -> void:
	pass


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


## Where a point on the body is on the screen right now: between two physics ticks a fast hero is a metre further on.
func _seen(at: Vector3) -> Vector3:
	return _hero.get_global_transform_interpolated() * (_hero.global_transform.affine_inverse() * at)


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


func _drop_locks() -> void:
	if not _locks.is_empty():
		_locks = []
		GameEvents.hero_missile_locks_updated.emit(_locks)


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


func _chest() -> Vector3:
	return _hero.get_animator().get_socket("chest_core").global_position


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
	_after_shockwave(at, radius)


@rpc("any_peer", "call_local", "unreliable")
func _rpc_slam_fx(at: Vector3, radius: float) -> void:
	_recent_slams.append({"peer": _hero.get_peer_id(), "at": at, "ms": Time.get_ticks_msec()})
	Fx.pulse(_hero.get_parent(), at + Vector3.UP * 0.3, radius, _tint, 0.45)
	VfxManager.sound("slam", at)


func _after_shockwave(at: Vector3, radius: float) -> void:
	if _augments.has(GameTypes.AugmentType.REPULSOR_GRAVITY_WELL):
		get_tree().create_timer(0.45).timeout.connect(_gravity_well.bind(at, radius + 8.0))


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


## F: any foe under 15% health and in reach dies in style. With nobody that weak around it is a quick shove.
## The beat is staged (wind-up lunge -> impact -> hold -> settle, default 1.2 s): the kill, heal, tag-team, black box,
## FX and local hit-stop all land on the impact frame, never on the key press. i-frames cover the whole beat.
func finish() -> void:
	if _finishing or _shove_cd > 0.0:
		return
	var victim: Node3D = _finishable()
	if victim == null:
		_shove_cd = 0.45
		shove()
		return
	if _hero == null or not _hero.is_armored() or _hero.is_eliminated() or _hero.get_movement_state() == GameTypes.MovementState.RAGDOLL or _hero.get_movement_state() == GameTypes.MovementState.DOWNED:
		return
	_read_execution_stages()
	if not _reserve_finisher(victim, _fin_total):
		return
	_shove_cd = 0.45
	_finishing = true
	_fin_elapsed = 0.0
	_fin_impact_done = false
	_fin_victim = victim
	_fin_victim_start = victim.global_position
	_fin_lunge_from = _hero.global_position
	_aim_finisher_lunge()
	_hero.begin_execution(_fin_total)
	_hero.face_aim(minf(0.35, _fin_windup))
	# Hold the victim still as far as the existing host API allows while the wind-up plays out.
	afflict(victim, "stun", _fin_windup + 0.12)
	var cam: HeroCamera = _hero.get_camera_rig()
	if cam != null:
		cam.finisher_cam(victim, _fin_windup, _fin_impact, _fin_hold, _fin_settle)


## Where the lunge ends: 1.6 m short of the victim, wherever it drifts during the wind-up.
func _aim_finisher_lunge() -> void:
	var toward: Vector3 = _fin_victim.global_position - _fin_lunge_from
	_fin_lunge_target = _fin_lunge_from
	if toward.length() > 1.6:
		_fin_lunge_target += toward - toward.normalized() * 1.6 + Vector3.UP * 0.2


func _read_execution_stages() -> void:
	_fin_total = maxf(0.1, _cfg("execution_duration_s", 1.2))
	var w: float = maxf(0.0, _cfg("execution_windup_s", 0.25))
	var i: float = maxf(0.0, _cfg("execution_impact_s", 0.15))
	var h: float = maxf(0.0, _cfg("execution_hold_s", 0.5))
	var s: float = maxf(0.0, _cfg("execution_settle_s", 0.3))
	var sum: float = w + i + h + s
	if sum <= 0.0001:
		w = 0.25
		i = 0.15
		h = 0.5
		s = 0.3
		sum = 1.2
	var scale: float = _fin_total / sum
	_fin_windup = w * scale
	_fin_impact = i * scale
	_fin_hold = h * scale
	_fin_settle = maxf(0.0, _fin_total - _fin_windup - _fin_impact - _fin_hold)


func _reserved_by_other(victim: Node3D) -> bool:
	if victim == null or not is_instance_valid(victim) or not victim.has_meta(FINISHER_RESERVATION):
		return false
	var info: Variant = victim.get_meta(FINISHER_RESERVATION)
	if not (info is Dictionary):
		victim.remove_meta(FINISHER_RESERVATION)
		return false
	var d: Dictionary = info as Dictionary
	var now: int = Time.get_ticks_msec()
	if now > int(d.get("until", 0)):
		victim.remove_meta(FINISHER_RESERVATION)
		return false
	return int(d.get("owner", 0)) != _hero.get_instance_id()


func _reserve_finisher(victim: Node3D, seconds: float) -> bool:
	if _reserved_by_other(victim):
		return false
	victim.set_meta(FINISHER_RESERVATION, {"owner": _hero.get_instance_id(), "until": Time.get_ticks_msec() + int(ceil(seconds * 1000.0)) + 200})
	return true


func _release_finisher(victim: Variant) -> void:
	if victim == null or not is_instance_valid(victim):
		return
	var node: Node3D = victim as Node3D
	if node == null or not node.has_meta(FINISHER_RESERVATION):
		return
	var info: Variant = node.get_meta(FINISHER_RESERVATION)
	if info is Dictionary and int((info as Dictionary).get("owner", 0)) == _hero.get_instance_id():
		node.remove_meta(FINISHER_RESERVATION)


func is_finishing() -> bool:
	return _finishing


func get_finisher_stage_seconds() -> Dictionary:
	return {"windup": _fin_windup, "impact": _fin_impact, "hold": _fin_hold, "settle": _fin_settle, "total": _fin_total}


func _victim_still_valid() -> bool:
	if _fin_victim == null or not is_instance_valid(_fin_victim) or not _fin_victim.is_inside_tree():
		return false
	if _fin_victim.is_queued_for_deletion():
		return false
	if _fin_victim.has_method("is_finishable") and not bool(_fin_victim.call("is_finishable")):
		return false
	return true


func _restore_after_finisher() -> void:
	if _hero == null or not is_instance_valid(_hero) or not _hero.is_inside_tree():
		return
	var near_ground: bool = _hero.is_on_floor() or _hero.global_position.y - _hero.ground_point(_hero.global_position).y <= 0.6
	if near_ground:
		_hero.set_state(GameTypes.MovementState.GROUNDED)
	else:
		_hero.set_state(GameTypes.MovementState.HOVER)
	_hero.velocity = Vector3.ZERO


func _abort_finisher(restore_hero_state: bool) -> void:
	if not _finishing:
		return
	_finishing = false
	_fin_impact_done = false
	# The victim may be freed by now: hand the field over as it is, never through a typed local.
	_release_finisher(_fin_victim)
	_fin_victim = null
	if _hero != null and is_instance_valid(_hero) and _hero.is_inside_tree():
		var cam: HeroCamera = _hero.get_camera_rig()
		if cam != null:
			cam.cancel_finisher()
		if restore_hero_state and _hero.get_movement_state() == GameTypes.MovementState.AERIAL_EXECUTION:
			_restore_after_finisher()
	elif _hero != null and is_instance_valid(_hero):
		var cam_free: HeroCamera = _hero.get_camera_rig()
		if cam_free != null:
			cam_free.cancel_finisher()


func _end_finisher() -> void:
	if not _finishing:
		return
	_finishing = false
	_fin_impact_done = false
	# The victim may be freed by now: hand the field over as it is, never through a typed local.
	_release_finisher(_fin_victim)
	_fin_victim = null
	if _hero != null and is_instance_valid(_hero) and _hero.is_inside_tree():
		var cam: HeroCamera = _hero.get_camera_rig()
		if cam != null:
			cam.cancel_finisher()
		var state: int = _hero.get_movement_state()
		if state == GameTypes.MovementState.AERIAL_EXECUTION or state == GameTypes.MovementState.HOVER:
			_restore_after_finisher()


func _exit_tree() -> void:
	if _finishing:
		_finishing = false
		_release_finisher(_fin_victim)
		_fin_victim = null


## One physics tick of the staged finisher. Runs for every hero through the shared tick().
func _tick_finisher(delta: float) -> void:
	if not _finishing:
		return
	if _hero == null or not is_instance_valid(_hero) or not _hero.is_inside_tree():
		_abort_finisher(false)
		return
	var hero_state: int = _hero.get_movement_state()
	if not _hero.is_armored() or _hero.is_eliminated():
		_abort_finisher(false)
		return
	if hero_state != GameTypes.MovementState.AERIAL_EXECUTION:
		# The controller timer can end a tick before ours after the impact already landed: finish cleanly, then settle.
		if _fin_impact_done and hero_state in [GameTypes.MovementState.GROUNDED, GameTypes.MovementState.HOVER, GameTypes.MovementState.FLIGHT_CRUISE]:
			_end_finisher()
			return
		# Hero downed, ragdolled, taken out of the beat or leaving: stop cleanly. Before impact nothing is granted.
		_abort_finisher(hero_state != GameTypes.MovementState.RAGDOLL and hero_state != GameTypes.MovementState.DOWNED)
		return
	if not _fin_impact_done:
		if not _victim_still_valid():
			_abort_finisher(true)
			return
		if _fin_victim.global_position.distance_to(_fin_victim_start) > _cfg("execution_victim_move_tolerance_m", 6.0):
			_abort_finisher(true)
			return
		var prev: float = _fin_elapsed
		_fin_elapsed += delta
		if _fin_elapsed < _fin_windup:
			_drive_finisher_lunge(prev, _fin_elapsed, delta)
			return
		_drive_finisher_lunge(prev, _fin_windup, delta)
		_finisher_impact()
		return
	_fin_elapsed += delta
	_hero.velocity = Vector3.UP * (60.0 * delta)
	if _fin_elapsed >= _fin_total - 0.0001:
		_end_finisher()


func _drive_finisher_lunge(prev: float, now: float, delta: float) -> void:
	_aim_finisher_lunge()
	var s0: float = smoothstep(0.0, 1.0, prev / maxf(0.001, _fin_windup))
	var s1: float = smoothstep(0.0, 1.0, now / maxf(0.001, _fin_windup))
	# The same share of what is left each tick: it still arrives on time after a bump or when the victim moves.
	var step: Vector3 = (_fin_lunge_target - _hero.global_position) * clampf((s1 - s0) / maxf(0.001, 1.0 - s0), 0.0, 1.0)
	# Sweep with the body's own collider and slide along what it meets. Whatever still keeps him short, the bolt
	# bridges: sight was checked at the key press, so a pressed finisher never fizzles on a stone.
	for i: int in 4:
		if step.length_squared() < 0.0000001:
			break
		var hit: KinematicCollision3D = _hero.move_and_collide(step)
		if hit == null:
			break
		step = hit.get_remainder().slide(hit.get_normal())
	# The controller drags AERIAL_EXECUTION down by 60 m/s^2 each tick; the small lift cancels that exactly.
	_hero.velocity = Vector3.UP * (60.0 * delta)


## Impact frame: revalidate, then host kill request, FX, camera punch, black box, heal, tag-team and local hit-stop.
func _finisher_impact() -> void:
	if _fin_impact_done:
		return
	if not _victim_still_valid():
		_abort_finisher(true)
		return
	if _fin_victim.global_position.distance_to(_fin_victim_start) > _cfg("execution_victim_move_tolerance_m", 6.0):
		_abort_finisher(true)
		return
	_fin_impact_done = true
	var victim: Node3D = _fin_victim
	var at: Vector3 = Fx.center(victim)
	_show("bolt", _hero.global_position + Vector3.UP, at, 0.7)
	# Host-authoritative kill exactly once, on the impact frame (a client asks the host; the host refuses a dead target).
	NetProtocol.execute_aerial_finisher.rpc_id(1, victim.get_path())
	GameEvents.aerial_execution_triggered.emit(_hero.get_peer_id(), at)
	# hit_stop_ms 0: the HUD's old world slow-mo would touch Engine.time_scale; our hit-stop is local HitFeel.freeze below.
	GameEvents.black_box_highlight_triggered.emit(_finisher_title(), _finisher_line(), 0)
	Fx.spike(get_tree(), "aerial_execution")
	energy = energy_cap()
	_hero.heal(_hero.get_max_hp() * _cfg("execution_heal_pct", 0.25))
	_tag_team(at)
	var stop: float = clampf(_cfg("hit_stop_black_box_ms", 120.0) * 0.001, 0.0, 0.25)
	if stop > 0.0:
		HitFeel.freeze(_hero.get_animator(), stop)
		if is_instance_valid(victim) and victim.is_inside_tree():
			HitFeel.freeze(victim, stop)
	_hero.face_aim(0.3)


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
		if _reserved_by_other(victim):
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
	_show("bolt", Fx.center(partner), at, 1.2)
	Fx.blast(get_tree(), _foes(), at - Vector3.UP, 8.0, 90.0, 26.0, _hero.get_peer_id(), "tag_team")
	Fx.ticker("Coordinated strike confirmed.")


func shove() -> void:
	_hero.face_aim(0.4)
	_hero.broadcast_anim("aerial_exec_grab", 0.35, false)
	_hero.get_camera_rig().add_shake(0.12)
	if punch_cone(3.4, 0.3, 14.0, 24.0, "shove") > 0:
		VfxManager.sound("friendly_bonk", _hero.global_position)

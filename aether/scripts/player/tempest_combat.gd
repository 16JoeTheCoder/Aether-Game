class_name TempestCombat
extends HeroCombat

## Tempest's weapons. The salvaged maul of Act 1 is reforged into the Stormcrown axe in Act 2 and crowned in Act 3:
## every step hits harder, reaches further and throws more lightning. LMB is the hammer combo, RMB throws the hammer at
## the best target (hold to haul it home), Q is the Stormcall, E the leap and X the Odinforce.
## The host owns the Odinforce: it deals the shockwave, counts kills and damage, and tells every peer when it ends.

const STORM: Color = Color(0.72, 0.86, 1.0)
const SWING_CLIPS: Array[String] = ["tempest_drive_a", "tempest_drive_b", "tempest_drive_heavy"]
## Seconds into each swing at which the blow lands, at normal attack speed. Matches the clips in HeroPoseBank.
const SWING_HITS: Array[float] = [0.17, 0.19, 0.38]
const COMBO_WINDOW_MS: int = 1300
const WAVE_MPS: float = 62.0
const ODIN_IDLE: int = 0
const ODIN_RAISE: int = 1
const ODIN_DROP: int = 2
const FALL_IDLE: int = 0
const FALL_RISE: int = 1
const FALL_DIVE: int = 2

var _hammer: StormHammer
var _beat: int = 0
var _beat_ms: int = -10000
var _swing_queued: bool = false
var _swing_hit_left: float = -1.0
var _swing_hit_beat: int = 0
var _throw_cd: float = 0.0
var _rmb_held: float = 0.0
var _rmb_threw: bool = false
var _recall_hold_sent: bool = false
var _storm_windup: float = -1.0
var _vortex: float = 0.0
var _stormfall_phase: int = FALL_IDLE
var _stormfall_timer: float = 0.0
var _stormfall_dir: Vector3 = Vector3.FORWARD
var _odin_phase: int = ODIN_IDLE
var _odin_wait: float = 0.0
var _odin_charge: float = 0.0
var _odin_charge_told: float = 0.0
var _odin_fov: float = 0.0
var _odin_aura_cd: float = 0.0
## The same on every peer; only the host's copy decides.
var _odin_left: float = 0.0
var _odin_full: float = 1.0
var _odin_age: float = 0.0
var _odin_on: bool = false
var _odin_credit: float = 0.0
var _odin_told: float = 0.0
var _slam_ready_ms: int = 0
var _odin_loop: AudioStreamPlayer3D


func setup(hero: PetrelHero) -> void:
	super(hero)
	add_to_group("late_sync")
	GameEvents.hero_damage_dealt.connect(_on_damage_dealt)
	GameEvents.hero_kill_scored.connect(_on_kill)


func _exit_tree() -> void:
	StormAudio.stop_loop(_odin_loop, 0.0)


func _num(key: String, fallback: float) -> float:
	return GameConfig.num("hero_tempest." + key, fallback)


func _grit(key: String, fallback: float) -> float:
	return GritConfig.tempest_num("tempest_" + key, fallback)


func _rig() -> TempestAnimator:
	return _hero.get_animator() as TempestAnimator


func has_hammer() -> bool:
	return not is_instance_valid(_hammer)


func get_hammer() -> StormHammer:
	return _hammer if is_instance_valid(_hammer) else null


## Damage of the weapon in hand: 1 for the maul, more for the axe, most for the crowned axe.
func forge() -> float:
	var steps: Array = GameConfig.list("hero_tempest.forge_mult")
	var tier: int = _hero.get_origin_tier()
	return float(steps[tier]) if tier < steps.size() else 1.0


func tick(delta: float, can_act: bool) -> void:
	_throw_cd = maxf(0.0, _throw_cd - delta)
	if _odin_on:
		# Everything he does comes back sooner, and the tank fills faster.
		_fire_cd -= delta * (_grit("odinforce_attack_speed_mult", 1.25) - 1.0)
		var extra: float = _grit("odinforce_regen_mult", 1.8) - 1.0
		energy = minf(energy_cap(), energy + GameConfig.num("hero_iron_man.reactor.base_regen_per_s", 14.0) * extra * delta)
		heat = maxf(0.0, heat - 12.0 * extra * delta)
	super(delta, can_act)
	_tick_swing_hit(delta, can_act)
	_spin_vortex(delta)
	_call_storm(delta)
	_tick_stormfall(delta, can_act)
	_raise_odin(delta)


func get_speed_mult() -> float:
	return super() * (_grit("odinforce_speed_mult", 1.2) if _odin_on else 1.0)


func get_ultimate_name() -> String:
	return "ODINFORCE"


func get_odinforce_charge() -> float:
	return clampf(_odin_charge, 0.0, 1.0)


func set_odinforce_charge(value: float) -> void:
	_odin_charge = clampf(value, 0.0, 1.0)
	if NetProtocol.is_server_authority():
		_rpc_odin_charge.rpc(_odin_charge)


func apply_super_charge() -> void:
	super()
	_odin_charge = 1.0
	if NetProtocol.is_server_authority():
		_rpc_odin_charge.rpc(_odin_charge)


func is_ultimate_ready() -> bool:
	return (_odin_charge >= 0.999 or _supercharged) and _odin_phase == ODIN_IDLE and not _odin_on and _storm_windup < 0.0 and _stormfall_phase == FALL_IDLE


func _use_weapon(delta: float) -> void:
	if _odin_phase != ODIN_IDLE or _storm_windup >= 0.0 or _stormfall_phase != FALL_IDLE:
		return
	_read_throw(delta)
	# A click during a swing is kept and comes out as the next one.
	if _attack1_just_pressed() and _fire_cd < 0.28:
		_swing_queued = true
	if _fire_cd > 0.0 or not (_attack1_pressed() or _swing_queued):
		return
	_swing_queued = false
	if not has_hammer():
		storm_fist()
	elif _wants_dive():
		_fire_cd = 0.5
		start_slam()
	else:
		swing()


## High in the air and looking down, the hammer combo is a dive.
func _wants_dive() -> bool:
	if _hero.is_on_floor() or _hero.is_flying() or _hero.get_aim_direction().y > -0.55:
		return false
	return _hero.global_position.y - _hero.ground_point(_hero.global_position).y > 3.5


## RMB. In hand: throws along aim. Away/embedded: wrenches free and recalls; hold RMB speeds wrenching and hauls.
func _read_throw(delta: float) -> void:
	if _attack2_just_pressed():
		_rmb_held = 0.0
		_rmb_threw = has_hammer()
		_recall_hold_sent = false
		if not has_hammer():
			recall_hammer(false)
		elif _throw_cd <= 0.0 and _fire_cd <= 0.18:
			throw_hammer()
		return
	if not _attack2_pressed():
		_rmb_held = 0.0
		if _recall_hold_sent:
			_recall_hold_sent = false
			if not has_hammer():
				_rpc_recall_hold.rpc(false)
		return
	_rmb_held += delta
	var grace: float = _grit("recall_throw_grace_s", 0.45) if _rmb_threw else _grit("recall_hold_s", 0.18)
	if not has_hammer() and _rmb_held >= grace:
		if not _recall_hold_sent:
			_recall_hold_sent = true
			_rpc_recall_hold.rpc(true)
		if not _hammer.is_hauled() or _hammer.get_leg() == StormHammer.Leg.EMBEDDED:
			recall_hammer(true)


# --- Q: Storm Lance ------------------------------------------------------------------------------

## Q "Storm Lance": 0.50 s aimable storm-charge windup with localized sky darkening, then unleashes a
## frontal lightning lance (26 m x 7 m) + branching arcs. In Odinforce: massive, gold/white-hot, 1.5x damage.
func ability_q() -> void:
	if float(cooldowns["q"]) > 0.0 or _storm_windup >= 0.0 or _stormfall_phase != FALL_IDLE or _odin_phase != ODIN_IDLE:
		return
	if not _spend(_grit("storm_lance_energy_cost", 30.0)):
		return
	_cancel_swing()
	cooldowns["q"] = _grit("storm_lance_cooldown_s", 9.5)
	_storm_windup = _grit("storm_lance_windup_s", 0.5)
	_hero.release_harpoon()
	_hero.face_aim(_storm_windup + 0.55)
	_hero.broadcast_anim("tempest_q_windup", _storm_windup + 0.15, true)
	_rpc_storm.rpc("call", _hero.global_position, Vector3.ZERO, _storm_windup)


func is_storm_calling() -> bool:
	return _storm_windup >= 0.0


func _call_storm(delta: float) -> void:
	if _storm_windup < 0.0:
		return
	# Aimable throughout the windup.
	_hero.face_aim(0.25)
	_storm_windup -= delta
	if _storm_windup > 0.0:
		return
	_storm_windup = -1.0
	if _hero.is_armored():
		release_storm()


## Fires the Storm Lance straight down the crosshair. Returns total targets struck (host/local).
func release_storm() -> int:
	var aim: Vector3 = _hero.get_aim_direction().normalized()
	var hand: Vector3 = _rig().get_socket("hand_r").global_position + aim * 0.45
	var empowered: bool = _odin_on
	_hero.face_aim(0.45)
	_hero.broadcast_anim("tempest_q_blast", 0.55, true)
	StormFx.attack_aura(_rig().get_weapon(), 0.45, empowered)
	_hero.get_camera_rig().add_shake(0.88 if empowered else 0.55)
	_hero.get_camera_rig().kick(-aim, 0.95 if empowered else 0.58)
	HitFeel.freeze(_rig(), 0.075 if empowered else 0.05)
	# Halyard prism synergy: refracts the Storm Lance into eight arcs.
	var relay: Dictionary = PrismRelayInterface.refract_ability(get_tree(), &"lightning", hand, aim, 1.0)
	if bool(relay.get("accepted", false)):
		var qe_mult: float = _grit("odinforce_qe_damage_mult", 1.5) if empowered else 1.0
		var relay_dmg: float = _grit("storm_lance_damage", 145.0) * _bonus("weapon_mult", 1.0) * forge() * qe_mult * float(relay["multiplier"])
		var hit_n: int = split_through_relay(hand, relay["impact_position"], relay_dmg)
		StormAudio.storm_lance(hand, empowered)
		return hit_n
	if NetProtocol.is_server_authority():
		return _execute_storm_lance_host(hand, aim)
	_rpc_request_storm_lance.rpc_id(1, hand, aim)
	return 1


@rpc("any_peer", "call_local", "reliable")
func _rpc_request_storm_lance(from: Vector3, aim: Vector3) -> void:
	if not NetProtocol.is_server_authority() or not from.is_finite() or not aim.is_finite():
		return
	var sender: int = multiplayer.get_remote_sender_id()
	if sender != 0 and sender != _hero.get_peer_id():
		return
	if from.distance_to(_hero.global_position) > 12.0:
		from = _hero.global_position + Vector3.UP * 1.3
	_execute_storm_lance_host(from, aim.normalized())


func _execute_storm_lance_host(from: Vector3, aim: Vector3) -> int:
	var empowered: bool = _odin_on
	var vfx_mult: float = _grit("odinforce_qe_vfx_mult", 1.6) if empowered else 1.0
	var qe_dmg_mult: float = _grit("odinforce_qe_damage_mult", 1.5) if empowered else 1.0
	var span: float = _grit("storm_lance_range_m", 26.0) * (1.2 if empowered else 1.0)
	var half_w: float = _grit("storm_lance_width_m", 7.0) * 0.5 * (1.35 if empowered else 1.0)
	var end_pt: Vector3 = from + aim * span
	# Stop visual beam on thick world terrain/walls so it doesn't poke through mountains.
	var wall_hit: Dictionary = get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(from, end_pt, 1, [_hero.get_rid()]))
	if not wall_hit.is_empty():
		end_pt = wall_hit["position"] as Vector3
	var primary_dmg: float = _grit("storm_lance_damage", 145.0) * _bonus("weapon_mult", 1.0) * forge() * qe_dmg_mult
	var stun_s: float = _grit("storm_lance_stun_s", 1.2) * (1.2 if empowered else 1.0)
	var kb: float = _grit("storm_lance_knockback", 24.0) * (1.25 if empowered else 1.0)
	var primary_hits: Array[Node3D] = []
	var peer: int = _hero.get_peer_id()
	for group: StringName in _foes():
		for foe: Node3D in Fx.near(get_tree(), group, from + aim * (span * 0.5), span * 0.55 + half_w + 3.0):
			var at: Vector3 = Fx.center(foe)
			var closest: Vector3 = Geometry3D.get_closest_point_to_segment(at, from, end_pt)
			var reach: float = half_w + float(foe.get_meta("reach", 0.0))
			if closest.distance_to(at) <= reach:
				primary_hits.append(foe)
				var push: Vector3 = aim * kb + Vector3.UP * (5.0 if empowered else 3.0)
				PhysicsImpactBus.impact(foe, peer, primary_dmg, "storm_bolt", push, at)
				afflict(foe, "stun", stun_s)
	# Up to 4 branching arcs jumping off the lance into nearby foes at 0.5x damage.
	var max_branches: int = int(_grit("storm_lance_branches", 4.0)) + (2 if empowered else 0)
	var branch_r: float = _grit("storm_lance_branch_radius_m", 12.0) * (1.2 if empowered else 1.0)
	var branch_dmg: float = primary_dmg * _grit("storm_lance_branch_mult", 0.5)
	var branch_pts: Array[Vector3] = []
	var branched: Array[Node3D] = []
	for group: StringName in _foes():
		if branched.size() >= max_branches:
			break
		for foe: Node3D in Fx.near(get_tree(), group, from + aim * (span * 0.5), span * 0.55 + branch_r):
			if branched.size() >= max_branches:
				break
			if primary_hits.has(foe) or branched.has(foe):
				continue
			var at: Vector3 = Fx.center(foe)
			var closest: Vector3 = Geometry3D.get_closest_point_to_segment(at, from, end_pt)
			if closest.distance_to(at) <= branch_r:
				branched.append(foe)
				branch_pts.append(at)
				PhysicsImpactBus.impact(foe, peer, branch_dmg, "storm_bolt", (at - closest).normalized() * (kb * 0.65) + Vector3.UP * 2.5, at)
				afflict(foe, "stun", stun_s * 0.75)
	_rpc_storm_lance.rpc(from, end_pt, branch_pts, empowered, vfx_mult)
	return primary_hits.size() + branched.size()


@rpc("any_peer", "call_local", "reliable")
func _rpc_storm_lance(from: Vector3, end_pt: Vector3, branch_pts: Array, empowered: bool, _vfx_mult: float) -> void:
	var world: Node = _hero.get_parent()
	StormFx.storm_lance(world, from, end_pt, empowered, branch_pts)
	VfxManager.dust(end_pt, 3.0 if empowered else 2.0)
	VfxManager.debris(end_pt, Vector3.UP, "stone", 12 if empowered else 6, 22 if empowered else 14)
	VfxManager.shake_at(from, 0.75 if empowered else 0.45, 70.0 if empowered else 45.0)
	StormAudio.storm_lance(from, empowered)


## Every picture and sound of the storm, on every machine.
@rpc("any_peer", "call_local", "unreliable")
func _rpc_storm(kind: String, at: Vector3, to: Vector3, size: float) -> void:
	var world: Node = _hero.get_parent()
	var gold: float = 1.0 if _odin_on else 0.0
	match kind:
		"call":
			StormFx.storm_sky(world, at, size + 0.9, 1.25 if _odin_on else 0.95, -1.0, gold)
			StormFx.crackle(_rig().get_weapon(), 0.75, size + 0.15, 1.4 if _odin_on else 1.0, gold)
			StormAudio.odin_charge(at)
		"pulse":
			StormFx.thunder_wave(world, at, size, 0.4)
			StormAudio.thunder(at, 0.8)
		"sky":
			StormFx.sky_strike(world, at, size, gold)
		"arc":
			StormFx.bolt(world, at, to, size, 0.3, 4, gold)
			StormFx.impact(world, to, 0.8, gold)
			StormAudio.arc(to)
		"hit":
			StormFx.impact(world, at, size, gold)
			StormAudio.hammer_hit(at, false)
		"finisher":
			StormFx.impact(world, at, 1.6 * size, gold)
			StormFx.bolt(world, at + Vector3.UP * 2.6, to, 1.5, 0.3, 6, gold)
			StormFx.scorch(world, to, 2.6 * size, 5.0)
			VfxManager.dust(to, 2.4 * size)
			VfxManager.debris(to, Vector3.UP, "stone", 6, 14)
			StormAudio.hammer_hit(at, true)
			StormAudio.stone(to, 0.7)
		"crater":
			var floor_at: Vector3 = _hero.ground_point(at)
			if absf(floor_at.y - at.y) < 7.0:
				at = floor_at
			StormFx.sky_strike(world, at, 1.1, gold)
			StormFx.scorch(world, at, size * 0.45, 7.0)
			StormFx.thunder_wave(world, at, size, 0.45)
			VfxManager.debris(at, Vector3.UP, "stone", 10, 26)
			StormAudio.thunder(at, 1.0)
			StormAudio.stone(at, 1.0)
		"raise":
			StormFx.storm_sky(world, at, size + 2.4, 1.5, -1.0, 0.4)
			StormFx.crackle(_rig().get_weapon(), 0.9, size + 0.3, 2.0, 0.5)
			StormFx.crackle(_hero, 1.3, size + 0.3, 1.0, 0.5)
			StormAudio.odin_charge(at)


# --- E: Stormfall --------------------------------------------------------------------------------

## E "Stormfall": tap to vault 5.5 m skyward (0.32 s apex), then drive Stormbreaker straight down at 58 m/s
## into a radial AoE + 3 forward ground-lightning waves. In Odinforce: massive, gold/white-hot, 1.5x damage.
func ability_e() -> void:
	if float(cooldowns["e"]) > 0.0 or _stormfall_phase != FALL_IDLE or _storm_windup >= 0.0 or _odin_phase != ODIN_IDLE:
		return
	if not _spend(_grit("stormfall_energy_cost", 24.0)):
		return
	_cancel_swing()
	cooldowns["e"] = _grit("stormfall_cooldown_s", 7.0)
	var aim_flat: Vector3 = _hero.get_aim_direction()
	aim_flat.y = 0.0
	_stormfall_dir = aim_flat.normalized() if aim_flat.length_squared() > 0.001 else -_hero.global_basis.z
	_hero.face_aim(0.8)
	_hero.set_state(GameTypes.MovementState.GROUNDED)
	var height: float = _grit("stormfall_jump_height_m", 5.5)
	var apex_s: float = maxf(0.14, _grit("stormfall_apex_s", 0.32))
	if _hero.is_on_floor():
		_stormfall_phase = FALL_RISE
		_stormfall_timer = apex_s
		var vy: float = (2.0 * height) / apex_s * 0.72
		_hero.velocity = _stormfall_dir * 7.5 + Vector3.UP * vy
	else:
		_stormfall_phase = FALL_RISE
		_stormfall_timer = 0.14
		_hero.velocity = _stormfall_dir * 6.0 + Vector3.UP * 10.0
	_hero.broadcast_anim("tempest_e_jump", apex_s + 0.25, true)
	StormFx.attack_aura(_rig().get_weapon(), apex_s + 0.35, _odin_on)
	_show("steam", _hero.global_position, Vector3.ZERO, 4.5)
	StormAudio.whoosh(_hero.global_position, true)


func is_stormfalling() -> bool:
	return _stormfall_phase != FALL_IDLE


func _tick_stormfall(delta: float, can_act: bool) -> void:
	if _stormfall_phase == FALL_IDLE:
		return
	if not can_act or not _hero.is_armored():
		_stormfall_phase = FALL_IDLE
		return
	_stormfall_timer -= delta
	if _stormfall_phase == FALL_RISE:
		if _stormfall_timer <= 0.0:
			_stormfall_phase = FALL_DIVE
			_stormfall_timer = 1.4
			_hero.broadcast_anim("tempest_e_slam", 1.2, true)
			_hero.velocity = _stormfall_dir * 6.0 + Vector3.DOWN * _grit("stormfall_slam_speed_mps", 58.0)
		return
	# FALL_DIVE: drive axe straight down until floor contact or failsafe timeout.
	_hero.velocity = _stormfall_dir * 5.0 + Vector3.DOWN * _grit("stormfall_slam_speed_mps", 58.0)
	if _hero.is_on_floor() or _stormfall_timer <= 0.0:
		_land_stormfall()


func _land_stormfall() -> void:
	_stormfall_phase = FALL_IDLE
	_hero.velocity = Vector3.ZERO
	_hero.on_slam_landed()
	var empowered: bool = _odin_on
	_hero.broadcast_anim("tempest_e_slam", 0.65, false)
	var rig: HeroCamera = _hero.get_camera_rig()
	rig.kick(Vector3.DOWN, 1.45 if empowered else 1.0)
	rig.add_shake(0.95 if empowered else 0.65)
	HitFeel.freeze(_rig(), 0.105 if empowered else 0.075)
	var floor_at: Vector3 = _hero.ground_point(_hero.global_position)
	if absf(floor_at.y - _hero.global_position.y) > 8.0:
		floor_at = _hero.global_position
	_rpc_request_stormfall.rpc_id(1, floor_at, _stormfall_dir)


@rpc("any_peer", "call_local", "reliable")
func _rpc_request_stormfall(at: Vector3, forward: Vector3) -> void:
	if not NetProtocol.is_server_authority() or not at.is_finite() or not forward.is_finite():
		return
	var sender: int = multiplayer.get_remote_sender_id()
	if sender != 0 and sender != _hero.get_peer_id():
		return
	if at.distance_to(_hero.global_position) > 36.0:
		at = _hero.ground_point(_hero.global_position)
	var fwd: Vector3 = Vector3(forward.x, 0.0, forward.z)
	fwd = fwd.normalized() if fwd.length_squared() > 0.001 else Vector3.FORWARD
	var empowered: bool = _odin_on
	var qe_dmg_mult: float = _grit("odinforce_qe_damage_mult", 1.5) if empowered else 1.0
	var radius: float = _grit("stormfall_radius_m", 10.0) * (1.3 if empowered else 1.0)
	var aoe_dmg: float = _grit("stormfall_damage", 115.0) * _bonus("weapon_mult", 1.0) * forge() * qe_dmg_mult
	var wave_len: float = _grit("stormfall_wave_length_m", 16.0) * (1.3 if empowered else 1.0)
	var wave_dmg: float = _grit("stormfall_wave_damage", 65.0) * _bonus("weapon_mult", 1.0) * forge() * qe_dmg_mult
	var stun_s: float = _grit("stormfall_stun_s", 0.9) * (1.2 if empowered else 1.0)
	var peer: int = _hero.get_peer_id()
	# 1. Radial AoE + knock-up.
	var radial_struck: Array[Node3D] = []
	for group: StringName in _foes():
		for foe: Node3D in Fx.near(get_tree(), group, at, radius):
			radial_struck.append(foe)
			var out: Vector3 = (foe.global_position - at)
			out.y = 0.0
			out = out.normalized() if out.length_squared() > 0.001 else fwd
			var push: Vector3 = out * 18.0 + Vector3.UP * (17.0 if empowered else 13.0)
			PhysicsImpactBus.impact(foe, peer, aoe_dmg, "stormfall", push, Fx.center(foe))
			afflict(foe, "stun", stun_s)
	# 2. 3 forward ground-lightning waves (-24, 0, +24 deg).
	var wave_struck: Array[Node3D] = []
	var wave_half_w: float = 2.4 * (1.25 if empowered else 1.0)
	var angles: Array[float] = [-0.42, 0.0, 0.42]
	for ang: float in angles:
		var wdir: Vector3 = fwd.rotated(Vector3.UP, ang)
		var seg_end: Vector3 = at + wdir * wave_len
		for group: StringName in _foes():
			for foe: Node3D in Fx.near(get_tree(), group, at + wdir * (wave_len * 0.5), wave_len * 0.55 + wave_half_w):
				if wave_struck.has(foe):
					continue
				var pt: Vector3 = Fx.center(foe)
				var closest: Vector3 = Geometry3D.get_closest_point_to_segment(pt, at, seg_end)
				if closest.distance_to(pt) <= wave_half_w + float(foe.get_meta("reach", 0.0)):
					wave_struck.append(foe)
					# Targets outside the radial blast take full wave damage; targets already hit take 50% shock bonus.
					var dmg: float = wave_dmg * (0.5 if radial_struck.has(foe) else 1.0)
					PhysicsImpactBus.impact(foe, peer, dmg, "stormfall", wdir * 16.0 + Vector3.UP * 11.0, pt)
					afflict(foe, "stun", stun_s)
	# Halyard prism check along the center ground wave.
	var relay: Dictionary = PrismRelayInterface.refract_ability(get_tree(), &"lightning", at + Vector3.UP, fwd, 1.0)
	if bool(relay.get("accepted", false)):
		split_through_relay(at + Vector3.UP, relay["impact_position"], wave_dmg * float(relay["multiplier"]))
	_rpc_stormfall.rpc(at, fwd, radius, wave_len, empowered)


@rpc("any_peer", "call_local", "reliable")
func _rpc_stormfall(at: Vector3, fwd: Vector3, radius: float, wave_len: float, empowered: bool) -> void:
	var world: Node = _hero.get_parent()
	StormFx.stormfall(world, at, fwd, radius, wave_len, empowered)
	_dust_ring(at, radius * 0.45)
	VfxManager.debris(at, Vector3.UP, "stone", 18 if empowered else 10, 34 if empowered else 22)
	VfxManager.shake_at(at, 0.9 if empowered else 0.65, 110.0 if empowered else 75.0)
	StormAudio.stormfall(at, empowered)


func thunderclap(radius: float, damage: float) -> void:
	var at: Vector3 = _hero.global_position
	_rpc_storm.rpc("pulse", at, Vector3.ZERO, radius)
	_hero.get_camera_rig().add_shake(0.4)
	Fx.blast(get_tree(), _foes(), at, radius, damage * forge(), 24.0, _hero.get_peer_id(), "thunderclap")


func _finisher_title() -> String:
	return "PIN-DROP"


func _finisher_line() -> String:
	return "You could hear it land"


@rpc("any_peer", "call_local", "unreliable")
func _rpc_pose(clip: String, seconds: float) -> void:
	_hero.get_animator().play_once(clip, seconds)


# --- Maul ----------------------------------------------------------------------------------------

func _swing_gap(beat: int) -> float:
	match beat:
		0: return _grit("lmb_gap_a_s", 0.46)
		1: return _grit("lmb_gap_b_s", 0.5)
		_: return _grit("lmb_gap_finisher_s", 0.82)


func _swing_damage(last: bool) -> float:
	return (_grit("lmb_finisher_damage", 168.0) if last else _grit("lmb_damage", 74.0)) * forge()


func swing() -> void:
	if not _spend(_grit("lmb_energy_cost", 3.0)):
		return
	var now: int = Time.get_ticks_msec()
	_beat = (_beat + 1) % 3 if now - _beat_ms < COMBO_WINDOW_MS else 0
	_beat_ms = now
	var last: bool = _beat == 2
	_fire_cd = _swing_gap(_beat)
	add_heat(1.0)
	_hero.broadcast_anim(SWING_CLIPS[_beat], _fire_cd, true)
	_hero.face_aim(_fire_cd + 0.15)
	if _hero.is_on_floor():
		var aim: Vector3 = _hero.get_aim_direction()
		_hero.velocity += Vector3(aim.x, 0, aim.z).normalized() * _grit("lmb_step_mps", 8.0)
	StormAudio.whoosh(_hero.global_position, last)
	# Pass 9: if locking onto a boss melee anchor, lunge in for heavy melee + armor break and get thrown clear.
	if try_boss_melee_lunge(_swing_damage(last) * damage_dealt_mult(), "storm_maul"):
		return
	_swing_hit_beat = _beat
	_swing_hit_left = SWING_HITS[_beat]


func _cancel_swing() -> void:
	_swing_hit_left = -1.0
	_swing_queued = false


func _tick_swing_hit(delta: float, can_act: bool) -> void:
	if _swing_hit_left < 0.0:
		return
	if not can_act or not _hero.is_armored() or _slamming or _storm_windup >= 0.0 or _odin_phase != ODIN_IDLE:
		_cancel_swing()
		return
	var rate: float = _grit("odinforce_attack_speed_mult", 1.25) if _odin_on else 1.0
	_swing_hit_left -= delta * rate
	if _swing_hit_left <= 0.0:
		var beat: int = _swing_hit_beat
		_swing_hit_left = -1.0
		_land_swing(beat)


func _land_swing(beat: int) -> void:
	if not is_inside_tree() or not _hero.is_armored():
		return
	var last: bool = beat == 2
	var aim: Vector3 = _hero.get_aim_direction()
	var flat: Vector3 = (aim * Vector3(1, 0, 1)).normalized()
	var from: Vector3 = _hero.global_position + Vector3.UP
	var tier: int = _hero.get_origin_tier()
	var reach: float = (_grit("lmb_reach_m", 4.0) + tier * 0.6) * (_grit("lmb_finisher_reach_mult", 1.3) if last else 1.0)
	var damage: float = _swing_damage(last) * _bonus("weapon_mult", 1.0)
	var push: Vector3 = flat * _grit("lmb_finisher_knockback", 40.0) + Vector3.UP * _grit("lmb_finisher_lift", 15.0) if last else aim * 15.0 + Vector3.UP * 2.0
	var landed: bool = false
	for victim: Node3D in Fx.near(get_tree(), &"enemies", _hero.global_position, reach):
		if (Fx.center(victim) - from).normalized().dot(aim) > (-0.1 if last else 0.1):
			PhysicsImpactBus.impact(victim, _hero.get_peer_id(), damage, "storm_maul", push, Fx.center(victim))
			landed = true
	var hit: Dictionary = _hero.aim_ray(reach + 2.5)
	var solid: Node = hit.get("collider") as Node
	if solid != null and not solid.is_in_group("enemies") and solid.has_method("apply_damage"):
		PhysicsImpactBus.impact(solid, _hero.get_peer_id(), damage, "storm_maul", aim * 13.0, hit["position"])
		landed = true
	landed = _bat_loose_things(from, aim, reach + 1.5) or landed
	var struck: Vector3 = from + aim * 2.0
	if last:
		# The finisher always breaks something: the foe, or the ground in front of him.
		_rpc_storm.rpc("finisher", struck, _hero.ground_point(_hero.global_position + flat * 2.4), 1.0 + 0.15 * tier)
		StormFx.attack_aura(_rig().get_weapon(), 0.36, _odin_on)
		_hero.get_camera_rig().kick((flat + Vector3.DOWN).normalized(), _grit("lmb_finisher_kick", 1.1) * (1.0 if landed else 0.45))
		_hero.get_camera_rig().add_shake(0.4 if landed else 0.2)
		if landed:
			HitFeel.freeze(_rig(), _grit("lmb_finisher_hitstop_s", 0.11))
	elif landed:
		_rpc_storm.rpc("hit", struck, Vector3.ZERO, 0.8)
		StormFx.attack_aura(_rig().get_weapon(), 0.22, _odin_on)
		_hero.get_camera_rig().add_shake(0.18)
	if tier > 0:
		var foe: Node3D = Fx.nearest(get_tree(), &"enemies", _hero.global_position, reach + 6.0)
		if foe != null:
			chain(from + aim, foe, tier * 2, 18.0 * forge(), "storm_edge")
	if last and tier == GameTypes.OriginTier.OMEGA_SUIT:
		_send_crescent(from, (aim * Vector3(1, 0.4, 1)).normalized())


## The hammer is away: a fist full of lightning, short and quick, while it comes home.
func storm_fist() -> void:
	_fire_cd = 0.4
	_hero.face_aim(0.5)
	_hero.broadcast_anim("arc_cast", 0.3, true)
	recall_hammer(false)
	var hand: Vector3 = _rig().get_socket("palm_l").global_position
	var foe: Node3D = aimed_foe(9.0, 0.6)
	if foe == null:
		StormAudio.arc(hand)
		return
	_rpc_storm.rpc("arc", hand, Fx.center(foe), 1.0)
	PhysicsImpactBus.impact(foe, _hero.get_peer_id(), _grit("arc_damage", _num("arc_damage", 34.0)) * forge(), "storm_edge", _hero.get_aim_direction() * 9.0, Fx.center(foe))


## The crowned axe finishes its combo with a blade of lightning that travels on without it.
## Tracks per-crescent hit IDs so a boss or mob takes at most 1 crescent hit (95 dmg), never 6 overlapping hits.
func _send_crescent(from: Vector3, aim: Vector3) -> void:
	var side: Vector3 = aim.cross(Vector3.UP).normalized()
	var struck_ids: Dictionary = {}
	var dmg: float = _grit("crescent_damage", _num("crescent_damage", 95.0))
	var peer: int = _hero.get_peer_id()
	for i: int in 6:
		var at: Vector3 = from + aim * (3.0 + i * 4.0)
		get_tree().create_timer(0.05 * i).timeout.connect(func() -> void:
			if not is_inside_tree():
				return
			_rpc_storm.rpc("arc", at - side * 3.5, at + side * 3.5, 1.8)
			var center: Vector3 = at - Vector3.UP
			for group: StringName in _foes():
				for foe: Node3D in Fx.near(get_tree(), group, center, 3.4):
					var id: int = foe.get_instance_id()
					if struck_ids.has(id):
						continue
					struck_ids[id] = true
					var push: Vector3 = (Fx.center(foe) - center).normalized() * 22.0
					PhysicsImpactBus.impact(foe, peer, dmg, "storm_crescent", push, Fx.center(foe)))


## Salvage cores, relics and power cells fly where the weapon sends them. A core near a titan's bearing homes in on it.
func _bat_loose_things(from: Vector3, aim: Vector3, reach: float) -> bool:
	var batted: bool = false
	for loose: Node3D in Fx.near(get_tree(), &"tractorable", from, reach):
		if loose is RigidBody3D and (loose.global_position - from).normalized().dot(aim) > 0.0:
			var way: Vector3 = aim
			for titan: Node3D in Fx.near(get_tree(), &"boss", from, 120.0):
				var to: Vector3 = (Fx.center(titan) - loose.global_position).normalized()
				if to.dot(aim) > 0.7:
					way = to
			NetProtocol.request_tractor_grab.rpc_id(1, loose.get_path(), true, way * bat_speed())
			batted = true
	if batted:
		_show("dome", from + aim * 2.0, Vector3.ZERO, 3.0)
		_hero.get_camera_rig().add_shake(0.5)
	return batted


## Two and a half times the speed at which bodies splat on walls.
func bat_speed() -> float:
	return GameConfig.num("physics_and_gore.wall_splat_min_speed", 18.0) * 2.5


# --- Chain lightning -----------------------------------------------------------------------------

## One bolt into Halyard's prism, up to eight out of it. Returns how many foes were struck.
func split_through_relay(from: Vector3, prism: Vector3, damage: float) -> int:
	_rpc_storm.rpc("arc", from, prism, 2.0)
	var struck: int = 0
	for group: StringName in _foes():
		for foe: Node3D in Fx.near(get_tree(), group, prism, 30.0):
			if struck >= 8:
				return struck
			struck += 1
			_rpc_storm.rpc("arc", prism, Fx.center(foe), 1.4)
			PhysicsImpactBus.impact(foe, _hero.get_peer_id(), damage, "chain_lightning", Vector3.ZERO, Fx.center(foe))
	return struck


# --- Throwing ------------------------------------------------------------------------------------

func throw_hammer() -> void:
	if not has_hammer() or not _spend(_grit("throw_energy_cost", 9.0)):
		return
	_cancel_swing()
	_throw_cd = _grit("throw_cooldown_s", 0.9)
	_fire_cd = 0.3
	add_heat(5.0)
	_hero.face_aim(0.6)
	# Tempest cannot stay airborne without his axe.
	if _hero.is_flying():
		_hero.set_state(GameTypes.MovementState.GROUNDED)
	var hand_pos: Vector3 = _rig().get_socket("hand_r").global_position
	var from: Vector3 = hand_pos if hand_pos.is_finite() else (_hero.global_position + Vector3.UP * 1.4)
	var target: Node3D = throw_target()
	var goal: Vector3 = Fx.center(target) if target != null else _hero.get_aim_point(90.0)
	var course: Vector3 = (goal - from).normalized() if goal.distance_to(from) > 2.0 else _hero.get_aim_direction()
	var hops: int = int(_grit("throw_ricochets", 3.0)) + (int(_num("ricochet_bounces", 4.0)) if _augments.has(GameTypes.AugmentType.RICOCHET_STORM_HAMMER) else 0)
	_hero.get_camera_rig().kick(course, 0.42)
	_hero.get_camera_rig().add_shake(0.18)
	_rpc_throw.rpc(from, course, _hero.velocity, hops)


## Straight crosshair aim with a tight soft assist cone (~11.5 deg, cos >= 0.98); no sideways mid-air curving.
func throw_target() -> Node3D:
	var from: Vector3 = _hero.global_position + Vector3.UP * 1.4
	var aim: Vector3 = _hero.get_aim_direction()
	var reach: float = _grit("throw_target_range_m", 62.0)
	var cone_cos: float = _grit("throw_target_cone_cos", 0.98)
	var best: Node3D = null
	var best_score: float = -INF
	for group: StringName in _foes():
		for foe: Node3D in Fx.near(get_tree(), group, from, reach):
			var to: Vector3 = Fx.center(foe) - from
			var dist: float = to.length()
			if dist < 1.2:
				continue
			var facing: float = aim.dot(to / dist)
			if facing < cone_cos:
				continue
			var score: float = facing - 0.15 * dist / reach
			if score > best_score and _in_sight(from, Fx.center(foe)):
				best = foe
				best_score = score
	return best


func _in_sight(from: Vector3, to: Vector3) -> bool:
	return get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(from, to, 1, [_hero.get_rid()])).is_empty()


@rpc("any_peer", "call_local", "reliable")
func _rpc_throw(from: Vector3, course: Vector3, inherit_vel: Vector3, hops: int) -> void:
	if is_instance_valid(_hammer):
		_hammer.queue_free()
	_hammer = StormHammer.new()
	_hammer.setup(_hero, course, inherit_vel, hops, from)
	_hero.get_parent().add_child(_hammer)
	_hammer.global_position = from
	_hammer.reset_physics_interpolation()
	_rig().set_hammer_in_hand(false)
	_hero.get_animator().play_once("tempest_throw_windup_release", 0.46)
	var launch_sr: float = clampf(inherit_vel.dot(course.normalized()) / 40.0, 0.0, 1.0)
	StormAudio.throw_hammer(from, launch_sr)


## Reliable co-op embed broadcast so every peer sees the exact embed point, jam depth, and boss bone attachment.
func notify_hammer_embedded(pos: Vector3, dir: Vector3, normal: Vector3, jam: float, boss_path: NodePath, bone_idx: int) -> void:
	_rpc_embed.rpc(pos, dir, normal, jam, boss_path, bone_idx)


@rpc("any_peer", "call_local", "reliable")
func _rpc_embed(pos: Vector3, dir: Vector3, normal: Vector3, jam: float, boss_path: NodePath, bone_idx: int) -> void:
	var boss: Node3D = get_node_or_null(boss_path) as Node3D if not boss_path.is_empty() else null
	if not is_instance_valid(_hammer):
		_hammer = StormHammer.new()
		_hammer.setup(_hero, dir, Vector3.ZERO, 0)
		_hero.get_parent().add_child(_hammer)
		_rig().set_hammer_in_hand(false)
	if not _hero.is_local() or not _hammer.is_embedded():
		_hammer.apply_remote_embed(pos, dir, normal, jam, boss, bone_idx)


## Calls it home. Embedded axes wrench free first; `hauled` speeds extraction and cuts through enemies on return.
func recall_hammer(hauled: bool) -> void:
	if not is_instance_valid(_hammer):
		return
	if _hammer.get_leg() == StormHammer.Leg.BACK and not hauled:
		return
	if _hammer.get_leg() == StormHammer.Leg.WRENCHING and not hauled:
		return
	_rpc_recall.rpc(hauled)


@rpc("any_peer", "call_local", "reliable")
func _rpc_recall(hauled: bool) -> void:
	if is_instance_valid(_hammer):
		_hammer.call_back(hauled)


@rpc("any_peer", "call_local", "reliable")
func _rpc_recall_hold(holding: bool) -> void:
	if is_instance_valid(_hammer):
		_hammer.set_holding_recall(holding)


func finish_hammer_catch(hammer: StormHammer) -> void:
	if hammer != _hammer:
		return
	var hand: Vector3 = _rig().get_socket("hand_r").global_position
	var incoming: Vector3 = (hand - hammer.global_position).normalized() if hand.distance_squared_to(hammer.global_position) > 0.001 else -_hero.get_aim_direction()
	_rpc_catch.rpc(hammer.is_hauled(), hammer.has_drawn_blood(), hammer.get_speed(), incoming)


@rpc("any_peer", "call_local", "reliable")
func _rpc_catch(hauled: bool, bloodied: bool, catch_speed: float = 45.0, incoming_dir: Vector3 = Vector3.ZERO) -> void:
	if is_instance_valid(_hammer):
		_hammer.queue_free()
	_hammer = null
	_recall_hold_sent = false
	_rig().set_hammer_in_hand(true)
	var sr: float = clampf((catch_speed - 12.0) / 80.0, 0.0, 1.0)
	var hand_pos: Vector3 = _rig().get_socket("hand_r").global_position
	var world: Node = _hero.get_parent()
	StormAudio.catch_hammer(hand_pos, hauled or bloodied or sr > 0.45)
	StormFx.impact(world, hand_pos, lerpf(0.55, 1.25, sr))
	VfxManager.spark(hand_pos, -incoming_dir if incoming_dir.length_squared() > 0.01 else Vector3.UP, Color(0.76, 0.90, 1.0), int(lerpf(8, 18, sr)))
	_hero.get_animator().play_once("tempest_recall_catch", 0.44)
	if not _hero.is_local():
		return
	# Heavy Thor catch momentum arrest: crisp micro-hitstop, physical boot recoil, camera punch + shake.
	HitFeel.freeze(_rig(), lerpf(0.04, 0.085, maxf(sr, 0.55 if hauled else 0.0)))
	var push_dir: Vector3 = incoming_dir if incoming_dir.length_squared() > 0.01 else -_hero.get_aim_direction()
	var flat_push: Vector3 = Vector3(push_dir.x, 0.0, push_dir.z)
	if flat_push.length_squared() > 0.001:
		_hero.velocity += flat_push.normalized() * lerpf(2.8, 6.2, maxf(sr, 0.5 if hauled else 0.0))
	_hero.get_camera_rig().kick(push_dir.normalized(), lerpf(0.28, 0.58, maxf(sr, 0.55 if hauled else 0.0)))
	_hero.get_camera_rig().add_shake(lerpf(0.18, 0.38, maxf(sr, 0.55 if hauled else 0.0)))
	if hauled and bloodied:
		thunderclap(_grit("clap_radius_m", _num("clap_radius_m", 10.0)) * 0.6, _grit("clap_damage", _num("clap_damage", 70.0)))


func catch_hammer(hammer: StormHammer) -> void:
	if hammer != _hammer:
		return
	var hand_pos: Vector3 = _rig().get_socket("hand_r").global_position
	var heavy: bool = hammer.is_hauled() or hammer.get_speed() > 45.0
	_hammer = null
	_rig().set_hammer_in_hand(true)
	StormAudio.catch_hammer(hand_pos, heavy)
	StormFx.impact(_hero.get_parent(), hand_pos, 0.9 if heavy else 0.6)
	_hero.get_animator().play_once("tempest_recall_catch", 0.44)


# --- Slam and vortex -----------------------------------------------------------------------------

func _shockwave(radius: float, damage: float, push: float) -> void:
	super(radius, damage, push)
	var at: Vector3 = _hero.global_position
	_rpc_storm.rpc("crater", at, Vector3.ZERO, radius)
	_hero.get_camera_rig().kick(Vector3.DOWN, 0.8)
	if _augments.has(GameTypes.AugmentType.METEOR_ANVIL):
		get_tree().create_timer(0.7).timeout.connect(_aftershock.bind(at, radius))


## The storm's own crater picture stands in for the ring every other hero's slam shows.
@rpc("any_peer", "call_local", "unreliable")
func _rpc_slam_fx(at: Vector3, radius: float) -> void:
	# Two slams at once still count as a synced one.
	_recent_slams.append({"peer": _hero.get_peer_id(), "at": at, "ms": Time.get_ticks_msec()})
	_dust_ring(at, radius * 0.35)
	VfxManager.shake_at(at, 0.5, 60.0)


## Dust thrown up around him, never over him: he stays readable in the middle of it.
func _dust_ring(at: Vector3, radius: float) -> void:
	for i: int in 5:
		VfxManager.dust(_hero.ground_point(at + Vector3.FORWARD.rotated(Vector3.UP, i * TAU / 5.0) * radius), 1.8)


func _aftershock(at: Vector3, radius: float) -> void:
	_rpc_storm.rpc("crater", at, Vector3.ZERO, radius)
	var foes: Array[StringName] = [&"enemies", &"boss"]
	Fx.blast(get_tree(), foes, at, radius, 60.0, 26.0, _hero.get_peer_id(), "meteor_anvil")


## Static Vortex: the spinning maul drags foes in and shocks them.
func _spin_vortex(delta: float) -> void:
	if not _augments.has(GameTypes.AugmentType.STATIC_VORTEX) or not _hero.is_flying():
		return
	_vortex += delta
	if _vortex < 0.35:
		return
	_vortex = 0.0
	var at: Vector3 = _hero.global_position
	for victim: Node3D in Fx.near(get_tree(), &"enemies", at, _num("vortex_radius_m", 9.0)):
		StormFx.bolt(_hero.get_parent(), at + Vector3.UP, Fx.center(victim), 0.8, 0.25, 3)
		PhysicsImpactBus.impact(victim, _hero.get_peer_id(), _num("vortex_damage", 14.0), "static_vortex", (at - victim.global_position).limit_length(9.0), Fx.center(victim))


# --- Odinforce -----------------------------------------------------------------------------------

## X: charge-earned Odinforce (damage dealt + passive time; ~4-5 min active cadence, 16 s base / 36 s cap).
## No energy cost or cooldown gate; charge resets on activation. While active, Q & E become massive & gold/white-hot (1.5x dmg).
func start_beam() -> void:
	if not is_ultimate_ready():
		return
	_cancel_swing()
	var had_super: bool = _supercharged
	_supercharged = false
	_odin_charge = 0.0
	_storm_windup = -1.0
	_stormfall_phase = FALL_IDLE
	if _slamming:
		cancel_slam()
	_odin_phase = ODIN_RAISE
	_odin_wait = _grit("odinforce_windup_s", 0.75)
	set_meta("_odin_super_grant", had_super)
	recall_hammer(true)
	_hero.grant_iframes(_odin_wait + 0.5)
	_hero.face_aim(_odin_wait + 0.6)
	_hero.broadcast_anim("call_strike", _odin_wait + 0.1, false)
	_hero.get_camera_rig().set_fov_kick(-6.0)
	_hero.get_camera_rig().add_shake(0.3)
	_rpc_storm.rpc("raise", _hero.global_position, Vector3.ZERO, _odin_wait)


func is_raising_odin() -> bool:
	return _odin_phase != ODIN_IDLE


func is_odinforce() -> bool:
	return _odin_on


func get_odinforce_left() -> float:
	return maxf(0.0, _odin_left)


func damage_dealt_mult() -> float:
	return _grit("odinforce_damage_mult", 1.35) if _odin_on else 1.0


func damage_taken_mult() -> float:
	return _grit("odinforce_damage_taken_mult", 0.6) if _odin_on else 1.0


func _raise_odin(delta: float) -> void:
	_odin_fov = move_toward(_odin_fov, 3.0 if _odin_on else 0.0, 14.0 * delta)
	if _odin_phase == ODIN_IDLE:
		if _odin_fov > 0.0 or _odin_on:
			_hero.get_camera_rig().set_fov_kick(_odin_fov)
		return
	if not _hero.is_armored():
		_odin_phase = ODIN_IDLE
		_hero.get_camera_rig().set_fov_kick(0.0)
		return
	_odin_wait -= delta
	if _odin_phase == ODIN_RAISE:
		# He hangs or stands where he is while it gathers.
		_hero.velocity = _hero.velocity.lerp(Vector3.ZERO, 1.0 - exp(-9.0 * delta))
		if _odin_wait > 0.0:
			return
		_odin_phase = ODIN_DROP
		_odin_wait = 2.5
		_hero.set_state(GameTypes.MovementState.GROUNDED)
		if not _hero.is_on_floor():
			_hero.broadcast_anim("slam_dive", 2.5, false)
	if _hero.is_on_floor() or _odin_wait <= 0.0:
		_strike_ground()
	else:
		_hero.velocity = Vector3.DOWN * SLAM_DIVE_SPEED


func _strike_ground() -> void:
	_odin_phase = ODIN_IDLE
	_hero.velocity = Vector3.ZERO
	_hero.on_slam_landed()
	_hero.broadcast_anim("slam_impact_pose", 0.6, false)
	var rig: HeroCamera = _hero.get_camera_rig()
	rig.kick(Vector3.DOWN, 1.5)
	rig.add_shake(_grit("odinforce_shake", 1.0))
	_odin_fov = _grit("odinforce_fov_kick", 12.0)
	rig.set_fov_kick(_odin_fov)
	HitFeel.freeze(_rig(), _grit("odinforce_hitstop_s", 0.14))
	VoicePlayer.hero(_hero.get_peer_id(), "ultimate")
	var had_super: bool = bool(get_meta("_odin_super_grant", false))
	set_meta("_odin_super_grant", false)
	_rpc_request_odinforce.rpc_id(1, _hero.ground_point(_hero.global_position), had_super)


@rpc("any_peer", "call_local", "reliable")
func _rpc_request_odinforce(at: Vector3, super_grant: bool = false) -> void:
	if not NetProtocol.is_server_authority() or not at.is_finite() or Time.get_ticks_msec() < _slam_ready_ms or _odin_on:
		return
	var sender: int = multiplayer.get_remote_sender_id()
	if sender != 0 and sender != _hero.get_peer_id():
		return
	if not super_grant and not _supercharged and _odin_charge < 0.95:
		return
	# The host's picture of a diving hero trails a little; anything further off is not his slam.
	if at.distance_to(_hero.global_position) > 40.0:
		at = _hero.global_position
	_odin_charge = 0.0
	_supercharged = false
	_rpc_odin_charge.rpc(0.0)
	_slam_ready_ms = Time.get_ticks_msec() + 1500
	_rpc_odin_slam.rpc(at, _grit("odinforce_radius_m", 36.0))
	_deal_shockwave(at)
	_rpc_odinforce.rpc(true, _grit("odinforce_duration_s", 16.0), 0.0)
	Fx.spike(get_tree(), "odinforce")


@rpc("any_peer", "call_local", "reliable")
func _rpc_odin_slam(at: Vector3, radius: float) -> void:
	if not _from_host():
		return
	var world: Node = _hero.get_parent()
	StormFx.sky_strike(world, at, 2.2)
	StormFx.thunder_wave(world, at, radius, radius / WAVE_MPS)
	StormFx.scorch(world, at, 7.5, 12.0)
	for i: int in 7:
		var out: Vector3 = Vector3.FORWARD.rotated(Vector3.UP, i * TAU / 7.0 + randf_range(-0.3, 0.3))
		StormFx.bolt(world, at + Vector3.UP * 1.6, _hero.ground_point(at + out * randf_range(7.0, 15.0)), 1.8, 0.4, 5)
	_dust_ring(at, 6.0)
	VfxManager.debris(at, Vector3.UP, "stone", 20, 40)
	VfxManager.shake_at(at, 0.9, 140.0)
	StormAudio.odin_boom(at)
	StormAudio.thunder(at, 1.5)
	StormAudio.stone(at, 1.3)


## Host only. The wave takes its time: whoever stands further out is hit later and softer.
func _deal_shockwave(at: Vector3) -> void:
	var radius: float = _grit("odinforce_radius_m", 36.0)
	for group: StringName in [&"enemies", &"boss", &"mirror_prisms", &"destructible_props"]:
		for victim: Node3D in Fx.near(get_tree(), group, at, radius):
			var away: float = (victim.global_position - at).length()
			get_tree().create_timer(away / WAVE_MPS).timeout.connect(_wave_hits.bind(victim.get_instance_id(), at, clampf(away / radius, 0.0, 1.0)))
	for node: Node in get_tree().get_nodes_in_group("heroes"):
		var friend: PetrelHero = node as PetrelHero
		if friend != null and friend != _hero and friend.global_position.distance_to(at) < 12.0:
			friend.get_combat().rpc_storm_charge(_num("storm_charge_s", 10.0))


func _wave_hits(victim_id: int, at: Vector3, far: float) -> void:
	var victim: Node3D = instance_from_id(victim_id) as Node3D
	if victim == null or not is_inside_tree() or not victim.is_inside_tree() or victim.is_queued_for_deletion():
		return
	var peer: int = _hero.get_peer_id()
	var where: Vector3 = Fx.center(victim)
	var out: Vector3 = ((victim.global_position - at) * Vector3(1, 0, 1)).normalized()
	var rank: float = 1.0 + 0.25 * _hero.get_origin_tier()
	var fade: float = 1.0 - 0.5 * far
	if victim is BossBase:
		PhysicsImpactBus.impact(victim, peer, _grit("odinforce_boss_damage", 900.0) * rank * fade, "odinforce", out * 10.0, where)
		(victim as BossBase).add_stagger(_grit("odinforce_boss_stagger", 260.0) * fade)
		return
	var push: Vector3 = (out + Vector3.UP * 0.45).normalized() * _grit("odinforce_knockback", 62.0) * (1.0 - 0.4 * far)
	var foe: EnemyBase = victim as EnemyBase
	if foe != null and is_small(foe):
		# Close to the blow they come apart, further out the wave carries them off.
		PhysicsImpactBus.impact(foe, peer, foe.get_max_hp() * 4.0, "odinforce", push, where, Vector3.UP, false, far < 0.3)
		return
	PhysicsImpactBus.impact(victim, peer, _grit("odinforce_damage", 300.0) * rank * fade, "odinforce", push, where)


## Small fry: what it would have for health in a solo run decides, so a bigger crew does not make it sturdier.
func is_small(foe: EnemyBase) -> bool:
	return foe.get_max_hp() / maxf(0.01, EnemyBase._player_scaling("mob_hp")) <= _grit("odinforce_small_hp", 260.0)


func _from_host() -> bool:
	return multiplayer.get_remote_sender_id() in [0, 1]


@rpc("any_peer", "call_local", "reliable")
func _rpc_odinforce(active: bool, left: float, age: float) -> void:
	if not _from_host():
		return
	_odin_left = left
	_odin_age = age
	_odin_full = maxf(left, 0.1)
	_odin_credit = 0.0
	if active == _odin_on:
		return
	_odin_on = active
	_rig().set_odinforce(active)
	if active:
		_odin_loop = StormAudio.start_loop(_hero)
	else:
		StormAudio.stop_loop(_odin_loop, 0.6)
		_odin_loop = null
	StormAudio.helmet(_hero.global_position, active)
	_tell_hud()


@rpc("any_peer", "call_local", "unreliable")
func _rpc_odin_time(left: float) -> void:
	if _from_host() and _odin_on:
		_odin_left = left
		_odin_full = maxf(_odin_full, left)


@rpc("any_peer", "call_local", "reliable")
func _rpc_odin_charge(charge: float) -> void:
	if _from_host():
		_odin_charge = clampf(charge, 0.0, 1.0)


func _tell_hud() -> void:
	GameEvents.hero_empowered_changed.emit(_hero.get_peer_id(), "ODINFORCE", get_odinforce_left() if _odin_on else 0.0, _odin_full)


## Runs for every Tempest on every machine: tick() is only for the local one.
func _physics_process(delta: float) -> void:
	if not _odin_on:
		if NetProtocol.is_server_authority() and _odin_phase == ODIN_IDLE and _hero.is_armored() and _odin_charge < 1.0:
			var prev: float = _odin_charge
			var passive_s: float = maxf(30.0, _grit("odinforce_charge_passive_s", 600.0))
			_odin_charge = minf(1.0, _odin_charge + delta / passive_s)
			_odin_charge_told -= delta
			if (_odin_charge >= 1.0 and prev < 1.0) or _odin_charge_told <= 0.0:
				_odin_charge_told = 0.5
				_rpc_odin_charge.rpc(_odin_charge)
		return
	_odin_left -= delta
	_odin_age += delta
	_odin_credit = maxf(0.0, _odin_credit - delta * _grit("odinforce_damage_extend_cap_per_s", 0.6))
	# Ambient golden crackling arcs across Stormbreaker & shoulders while Odinforce burns.
	_odin_aura_cd -= delta
	if _odin_aura_cd <= 0.0:
		_odin_aura_cd = 0.48
		if is_instance_valid(_rig().get_weapon()) and _rig().is_hammer_in_hand():
			StormFx.attack_aura(_rig().get_weapon(), 0.42, true)
		else:
			StormFx.attack_aura(_hero, 0.42, true)
	if _hero.is_local():
		_tell_hud()
	if not NetProtocol.is_server_authority():
		return
	_odin_told -= delta
	if _odin_told <= 0.0:
		_odin_told = 0.25
		_rpc_odin_time.rpc(_odin_left)
	if _odin_left <= 0.0 or _odin_age >= _grit("odinforce_max_duration_s", 36.0) or not _hero.is_armored():
		_rpc_odinforce.rpc(false, 0.0, 0.0)


## Host only: more time, never past the hard cap.
func _extend(seconds: float) -> void:
	_odin_left = minf(_odin_left + seconds, _grit("odinforce_max_duration_s", 36.0) - _odin_age)


func _on_kill(peer: int, tag: String) -> void:
	if _odin_on and peer == _hero.get_peer_id() and tag != "odinforce" and NetProtocol.is_server_authority():
		_extend(_grit("odinforce_kill_extend_s", 1.1))


## Host-only damage accounting: builds Odinforce charge while inactive, and extends duration while active.
func _on_damage_dealt(peer: int, amount: float, tag: String) -> void:
	if peer != _hero.get_peer_id() or tag == "odinforce" or not NetProtocol.is_server_authority():
		return
	if not _odin_on:
		if _odin_phase == ODIN_IDLE and _odin_charge < 1.0:
			var prev: float = _odin_charge
			var full_dmg: float = maxf(1000.0, _grit("odinforce_charge_damage_full", 120000.0))
			_odin_charge = minf(1.0, _odin_charge + maxf(0.0, amount) / full_dmg)
			if _odin_charge >= 1.0 and prev < 1.0:
				_rpc_odin_charge.rpc(_odin_charge)
		return
	var cap: float = _grit("odinforce_damage_extend_cap_per_s", 0.6)
	var gain: float = minf(amount / maxf(1.0, _grit("odinforce_damage_per_second", 450.0)), cap - _odin_credit)
	if gain > 0.0:
		_odin_credit += gain
		_extend(gain)


## A late joiner sees the helmet, charge meter, and any embedded axe too.
func sync_peer(peer: int) -> void:
	_rpc_odin_charge.rpc_id(peer, _odin_charge)
	if _odin_on:
		_rpc_odinforce.rpc_id(peer, true, _odin_left, _odin_age)
	if is_instance_valid(_hammer) and _hammer.is_embedded():
		var emb: Dictionary = _hammer.get_embed_sync()
		_rpc_embed.rpc_id(peer, emb["pos"] as Vector3, emb["dir"] as Vector3, emb["normal"] as Vector3, float(emb["jam"]), emb["boss"] as NodePath, int(emb["bone"]))


## Ten seconds of fury do not survive a save.
func get_save() -> Dictionary:
	return {}


func load_save(_data: Dictionary) -> void:
	pass

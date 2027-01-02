class_name PetrelCombat
extends HeroCombat

## Petrel under arms. One bar of energy feeds everything: LMB palm pulses, RMB shoulder salvo, Q Repulsor Nova,
## E Unibooster, X Unibeam, and the boost. No heat and no lockouts. Numbers: grit.json, `petrel.petrel_*`.

const BEAM_TICK_S: float = 0.1
const LOCK_INTERVAL_S: float = 0.12
const LOCK_RANGE_M: float = 95.0
const TAP_S: float = 0.18
const WAIT_S: float = 0.35
const NOVA_PEAK_S: float = 0.25
const DRILL_TICK_S: float = 0.1

## Off, the ring closes, super flight, the point is out, stuck in a titan.
enum Ram { OFF, ARM, RUN, STRIKE, DRILL }

## A missile still in its tube.
class Round:
	var left: bool
	var wait: float
	var target: NodePath
	var mark: Vector3
	var number: int

var fx: PetrelFx

var _rest: float = 0.0
var _spent: bool = false
var _dry_cd: float = 0.0
var _shot_wanted: float = 0.0
## Q or E pressed while something else still runs: kept for a moment, not lost.
var _q_wanted: float = 0.0
var _e_wanted: float = 0.0

var _salvo_cd: float = 0.0
var _hold: float = -1.0
var _lock_timer: float = 0.0
var _volley: Array[Round] = []

var _nova_left: float = 0.0
var _nova_peak: float = 0.0
var _reflect_tick: float = 0.0

## Refocuser mode: the blades fan out behind him and his palm pulses are overcharged.
var _refocuser_on: bool = false
var _refocuser_left: float = 0.0
var _refocuser_age: float = 0.0

var _ram: int = Ram.OFF
var _ram_left: float = 0.0
var _ram_way: Vector3 = Vector3.FORWARD
var _ram_hit: Dictionary[int, bool] = {}
## On every machine: the share of a hit he shrugs off while the ring is on.
var _ram_cut: float = 0.0
var _ram_age: float = 0.0
var _strike_lost: float = 0.0
var _point_cd: float = 0.0
var _drill_dealt: float = 0.0
var _drill_tick: float = 0.0
var _drilled: Node3D
var _hoop_left: float = 0.0
var _sweep: PhysicsShapeQueryParameters3D
var _sweep_ball: SphereShape3D

var _beam_left: float = 0.0
var _charge_left: float = 0.0
var _charge_s: float = 1.0
var _beam_charge: float = 0.0
var _beam_charge_pending: float = 0.0
var _beam_charge_told: float = 0.0
var _hit_step: int = 0
var _hit_ms: int = 0
var _beam_tick: float = 0.0
var _beam_struck: bool = false
## The strongest foe near the crosshair; the beam holds on to it.
var _beam_foe: Node3D
var _beam_look: float = 0.0
## On every machine: 0 no beam, 1 the chest opens, 2 it burns.
var _beam_stage: int = 0
var _beam_stage_ms: int = 0
var _beam_shown: Vector3 = Vector3.INF


func setup(hero: PetrelHero) -> void:
	super(hero)
	fx = PetrelFx.new()
	fx.name = "PetrelFx"
	add_child(fx)
	_sweep_ball = SphereShape3D.new()
	_sweep = PhysicsShapeQueryParameters3D.new()
	_sweep.shape = _sweep_ball
	_sweep.collision_mask = 8
	_sweep.exclude = [hero.get_rid()]
	add_to_group("late_sync")
	GameEvents.hero_damage_dealt.connect(_on_damage_dealt)
	hero.visibility_changed.connect(_on_hero_visibility)
	hero.tree_exiting.connect(_on_hero_tree_exiting)


func _num(key: String, fallback: float) -> float:
	return GritConfig.petrel_num("petrel_" + key, fallback)


func _rig() -> PetrelAnimator:
	return _hero.get_animator() as PetrelAnimator


func _sound(cue: String, at: Vector3, db: float = 0.0, pitch: float = 1.0) -> void:
	AudioMixer.play_at_tuned("petrel_" + cue, at, db, pitch, 0.0, 18.0)


func play_ringing(strength: float) -> void:
	_sound("ringing", _hero.global_position, -9.0 + 5.0 * clampf(strength, 0.0, 1.0), 1.0)


# --- Energy --------------------------------------------------------------------------------------

func add_heat(_amount: float) -> void:
	pass


## What a thing costs him right now: a glass cannon pays in energy, as he has no heat to pay with.
func price(cost: float) -> float:
	return cost * (GameConfig.num("mutators.GLASS_CANNON.heat_mult", 1.3) if _hero.has_mutator(GameTypes.MutatorId.GLASS_CANNON) else 1.0)


func can_afford(cost: float) -> bool:
	return _assemble_left > 0.0 or is_overdriven() or energy >= price(cost)


func _spend(cost: float) -> bool:
	if not super(price(cost)):
		if _dry_cd <= 0.0:
			_dry_cd = 0.45
			_sound("dry", _hero.global_position, -8.0)
		return false
	_rest = _num("regen_delay_s", 0.4)
	return true


func _update_reactor(delta: float) -> void:
	heat = 0.0
	_dry_cd -= delta
	var regen: float = _num("regen_per_s", 18.0)
	if has_boss_tool("titan_core"):
		regen *= 1.25
	if _hero.is_in_lobby():
		regen *= 2.0
	if _hero.is_in_zone("ley_stream"):
		regen *= 6.0
	regen *= get_heat_dissipation_mult()
	if _hero.get_movement_state() == GameTypes.MovementState.FLIGHT_BOOST and _ram == Ram.OFF:
		if not is_overdriven() and _assemble_left <= 0.0:
			energy = maxf(0.0, energy - price(_num("boost_drain_per_s", 9.0)) * delta)
			_rest = _num("regen_delay_s", 0.4)
		if energy <= 0.0:
			# Burnt dry: the jets fall back to cruise until the bar has something in it again.
			_spent = true
	elif is_busy() or _ram != Ram.OFF or _refocuser_on:
		_rest = _num("regen_delay_s", 0.4)
	elif _rest > 0.0:
		_rest -= delta
	else:
		energy = minf(energy_cap(), energy + regen * delta)
	energy = minf(energy, energy_cap())
	if energy >= _num("boost_min_energy", 10.0):
		_spent = false
	_update_shield(delta, regen)


func can_boost() -> bool:
	return not _spent and _ram == Ram.OFF and not is_channelling() and not _refocuser_on


func damage_taken_mult() -> float:
	return 1.0 - _ram_cut


func get_speed_mult() -> float:
	var base: float = super() * (_num("unibeam_move_mult", 0.45) if is_channelling() else 1.0)
	if not _refocuser_on:
		return base
	var move: float = _num("refocuser_move_mult", 0.55)
	if _hero != null and _hero.is_flying():
		# PetrelController adds the origin tier and caps the flight multiplier after this: compensate so the
		# deployed air speed is `move` of the normal flying speed, not of an uncapped one.
		var tier: float = PetrelHero.TIER_SPEED[clampi(_hero.get_origin_tier(), 0, PetrelHero.TIER_SPEED.size() - 1)]
		var cap: float = GameConfig.num("hero_iron_man.flight_speed_mult_cap", 1.15)
		return move * minf(base * tier, cap) / maxf(0.1, tier)
	return base * move


# --- Keys ----------------------------------------------------------------------------------------

func is_busy() -> bool:
	return is_channelling() or _nova_left > 0.0 or (_ram != Ram.OFF and _ram != Ram.RUN)


func _use_weapon(delta: float) -> void:
	if _attack1_just_pressed():
		_shot_wanted = 0.16
	_shot_wanted -= delta
	if is_busy():
		_hold = -1.0
		_drop_locks()
		return
	if (_attack1_pressed() or _shot_wanted > 0.0) and _fire_cd <= 0.0:
		_shot_wanted = 0.0
		fire_pulse()
	# RMB: a tap looses four at whatever is in front of him, holding it picks up to six by hand.
	if _attack2_pressed() and _salvo_cd <= 0.0 and (_hold >= 0.0 or _attack2_just_pressed()):
		_hold = maxf(0.0, _hold) + delta
		if _hold >= TAP_S:
			_acquire_locks(delta)
	elif _hold >= 0.0 or (_attack2_just_pressed() and _salvo_cd <= 0.0):
		# The second case is a click so short that it was over before this tick saw it.
		var held: bool = _hold >= TAP_S
		_hold = -1.0
		fire_salvo(held)


func _read_abilities(delta: float) -> void:
	_q_wanted -= delta
	_e_wanted -= delta
	if Input.is_action_just_pressed("special_q"):
		_q_wanted = WAIT_S
	if Input.is_action_just_pressed("special_e"):
		_e_wanted = WAIT_S
	if not is_busy():
		if _q_wanted > 0.0:
			_q_wanted = 0.0
			ability_q()
		elif _e_wanted > 0.0:
			_e_wanted = 0.0
			ability_e()
	_read_ultimate(delta)


func _holster() -> void:
	_hold = -1.0
	_shot_wanted = 0.0
	_q_wanted = 0.0
	_e_wanted = 0.0


func _tick_own(delta: float, can_act: bool) -> void:
	_salvo_cd = maxf(0.0, _salvo_cd - delta)
	_point_cd = maxf(0.0, _point_cd - delta)
	_update_nova(delta, can_act)
	_update_refocuser(delta, can_act)
	if not can_act:
		cancel_ram()
	_update_ram(delta)
	_update_beam(delta)


## Q shows the mode's own timer until it retracts, then the refocuser cooldown that starts on retract.
func get_cooldown(key: String) -> float:
	if key == "q" and _refocuser_on:
		return maxf(float(cooldowns.get("q", 0.0)), _refocuser_left)
	return super(key)


## 0 when ready, else the share of the wait that is left. For the HUD.
func wait_share(key: String) -> float:
	match key:
		"rmb":
			return _salvo_cd / maxf(0.1, _num("salvo_cooldown_s", 3.0))
		"q":
			return get_cooldown("q") / maxf(0.1, _num("refocuser_cooldown_s", 8.0))
		"e":
			return get_cooldown("e") / maxf(0.1, _num("ram_cooldown_s", 1.5))
		"x":
			if _supercharged or _beam_charge >= 0.999:
				return 0.0
			return 1.0 - clampf(_beam_charge, 0.0, 1.0)
	return 0.0


## 1 as a pulse leaves, 0 when the next one is due. For the reticle.
func get_kick() -> float:
	var interval: float = _num("pulse_interval_s", 0.2) * (_num("refocuser_pulse_interval_mult", 0.8) if _refocuser_on else 1.0)
	return clampf(_fire_cd / maxf(0.05, interval), 0.0, 1.0)


## How far the Nova, the ring or the chest beam has gathered; 0 when nothing does.
func charge_share() -> float:
	if _charge_left > 0.0:
		return 1.0 - _charge_left / _charge_s
	if _nova_left > 0.0:
		return 1.0 - clampf(_nova_left / maxf(0.05, _num("nova_charge_s", 0.3)), 0.0, 1.0)
	if _ram == Ram.ARM:
		return 1.0 - clampf(_ram_left / maxf(0.05, _num("ram_arm_s", 0.3)), 0.0, 1.0)
	return 0.0


func cost_of(key: String) -> float:
	match key:
		"lmb":
			return _num("refocuser_pulse_cost", 8.0) if _refocuser_on else _num("pulse_energy_cost", 5.5)
		"rmb":
			return _num("missile_energy_cost", 4.0)
		"q":
			return _num("nova_energy_cost", 28.0)
		"e":
			return _num("ram_min_energy", 12.0)
		"x":
			return 0.0
	return 0.0


# --- LMB: palm pulses ----------------------------------------------------------------------------

## While hovering, the palms track whatever is close to the crosshair.
func _gimbal(aim: Vector3, reach: float) -> Vector3:
	if _hero.get_movement_state() != GameTypes.MovementState.HOVER:
		return aim
	var foe: Node3D = aimed_foe(reach, 0.985)
	if foe == null or not foe.is_in_group("enemies"):
		return aim
	return (Fx.center(foe) - _hero.get_camera_rig().get_camera().global_position).normalized()


func palm(right: bool) -> Vector3:
	return _rig().get_socket("palm_r" if right else "palm_l").global_position


func is_right_hand() -> bool:
	return _right_hand


## One pulse from the other palm. The line of sight decides what it hits, the blow itself comes from the palm.
func fire_pulse() -> bool:
	var active: bool = _refocuser_on
	var cost: float = _num("refocuser_pulse_cost", 8.0) if active else _num("pulse_energy_cost", 5.5)
	if not _spend(cost):
		return false
	var interval: float = _num("pulse_interval_s", 0.2) * (_num("refocuser_pulse_interval_mult", 0.8) if active else 1.0)
	_fire_cd = maxf(0.05, interval)
	_right_hand = not _right_hand
	var from: Vector3 = palm(_right_hand)
	var reach: float = _num("pulse_range_m", 95.0)
	var sight: Vector3 = assist_aim(from, _gimbal(_hero.get_aim_direction(), reach), reach)
	_hero.face_aim(0.4)
	var rays: Array[Vector3] = fan(from, sight)
	var damage: float = _num("pulse_damage", 32.0) * _bonus("weapon_mult", 1.0)
	if active:
		damage *= _num("refocuser_pulse_damage_mult", 1.6)
	# More pulses a second push less each, so a foe is not shot out of reach.
	var shove: float = _num("refocuser_pulse_interval_mult", 0.8) if active else 1.0
	for i: int in rays.size():
		_pulse_ray(from, rays[i], reach, i == 0, damage, shove)
	if active:
		_fire_refocuser_blades(sight, reach, damage)
	if _hero.is_local():
		_hero.get_camera_rig().kick(-sight, 0.1)
	return true


func _pulse_ray(from: Vector3, sight: Vector3, reach: float, main: bool, damage: float, shove: float = 1.0) -> void:
	var hit: Dictionary = _hero.aim_ray(reach, sight)
	var end: Vector3 = hit.get("position", _hero.get_aim_point(reach, sight))
	if main:
		_rpc_pulse.rpc(_right_hand, end, not hit.is_empty())
	else:
		_show("bolt", from, end, 1.2)
	var target: Node = hit.get("collider") as Node
	if target == null or not target.has_method("apply_damage"):
		return
	var way: Vector3 = (end - from).normalized()
	var payload: GameTypes.DamagePayload = PhysicsImpactBus.make_payload(_hero.get_peer_id(), damage, "repulsor", way * _num("pulse_knockback", 14.0) * shove, end, hit.get("normal", Vector3.UP), false, target.has_method("get_hp") and float(target.call("get_hp")) <= damage)
	if target.has_method("on_repulsor_hit") and bool(target.call("on_repulsor_hit", payload.to_dict())):
		return
	PhysicsImpactBus.apply_impact(target, payload)
	var is_foe: bool = target.is_in_group("enemies") or target.is_in_group("boss") or "boss" in target
	if _hero.is_local() and is_foe:
		_hit_confirm(is_foe)
	if main and DisplayServer.get_name() != "headless" and target.is_in_group("enemies"):
		# Two frames in which only the one who was hit stands still.
		HitFeel.freeze(target, 0.04)


## The back blades fire with the palm while deployed: same ray/damage path, spread out, quieter on the feel.
func _fire_refocuser_blades(sight: Vector3, reach: float, pulse_damage: float) -> void:
	var count: int = maxi(0, int(round(_num("refocuser_blade_rays", 2.0))))
	if count <= 0:
		return
	var spread: float = deg_to_rad(_num("refocuser_blade_spread_deg", 6.0))
	var blade_damage: float = pulse_damage * _num("refocuser_blade_damage_mult", 0.5)
	for i: int in count:
		var from: Vector3 = _blade_emitter(i)
		var off: float = spread * (1.0 if i % 2 == 0 else -1.0) * float(1 + i / 2)
		var dir: Vector3 = sight.rotated(Vector3.UP, off)
		_blade_ray(from, dir, reach, blade_damage)


## Where blade ray `index` starts: the animator's emitter if it has landed, else behind his shoulder.
func _blade_emitter(index: int) -> Vector3:
	var rig: PetrelAnimator = _rig()
	if rig != null and rig.has_method("get_refocuser_emitter"):
		var node: Node3D = rig.call("get_refocuser_emitter", index) as Node3D
		if node != null and is_instance_valid(node):
			return node.global_position
	var aim: Vector3 = _hero.get_aim_direction()
	var side: Vector3 = aim.cross(Vector3.UP).normalized() * (1.0 if index % 2 == 0 else -1.0)
	return _chest() + side * 0.45 - aim * 0.35


func _blade_ray(from: Vector3, sight: Vector3, reach: float, damage: float) -> void:
	var hit: Dictionary = _hero.aim_ray(reach, sight)
	var end: Vector3 = hit.get("position", _hero.get_aim_point(reach, sight))
	_rpc_blade.rpc(from, end, not hit.is_empty())
	var target: Node = hit.get("collider") as Node
	if target == null or not target.has_method("apply_damage"):
		return
	var way: Vector3 = (end - from).normalized()
	# Same host/peer impact path as the palm pulse, lighter shove and no extra hit-stop or hit marker.
	var payload: GameTypes.DamagePayload = PhysicsImpactBus.make_payload(_hero.get_peer_id(), damage, "repulsor", way * _num("pulse_knockback", 14.0) * _num("refocuser_blade_damage_mult", 0.5), end, hit.get("normal", Vector3.UP), false, target.has_method("get_hp") and float(target.call("get_hp")) <= damage)
	if target.has_method("on_repulsor_hit") and bool(target.call("on_repulsor_hit", payload.to_dict())):
		return
	PhysicsImpactBus.apply_impact(target, payload)


@rpc("any_peer", "call_local", "unreliable")
func _rpc_blade(from: Vector3, to: Vector3, struck: bool) -> void:
	if _hero == null or _rig() == null:
		return
	var origin: Vector3 = _seen(from)
	fx.blade_ray(origin, to, struck)
	if struck:
		VfxManager.spark(to, (origin - to).normalized(), Color(0.6, 0.88, 1.0), 4)


func _hit_confirm(is_boss: bool) -> void:
	var now: int = Time.get_ticks_msec()
	if now - _hit_ms > 1200:
		_hit_step = 0
	else:
		_hit_step = mini(_hit_step + 1, 2)
	_hit_ms = now
	GameEvents.hero_hit_confirmed.emit(_hero.get_peer_id(), 1 if is_boss else 0)
	_sound("hit", _hero.global_position, -5.0, 1.0 + 0.06 * float(_hit_step))


@rpc("any_peer", "call_local", "unreliable")
func _rpc_pulse(right: bool, end: Vector3, struck: bool) -> void:
	if _hero == null or _rig() == null:
		return
	var from: Vector3 = _seen(palm(right))
	_rig().pulse(right, end - from)
	if _refocuser_on and _rig().has_method("refocuser_pulse"):
		_rig().call("refocuser_pulse", right)
	fx.pulse_shot(from, end, struck)
	if _refocuser_on:
		_sound("refocuser_pulse", from, -1.0, randf_range(1.02, 1.12) * (1.03 if right else 0.98))
	else:
		_sound("pulse", from, -1.0, randf_range(0.96, 1.05) * (1.03 if right else 0.98))
	if struck:
		VfxManager.spark(end, (from - end).normalized(), Color(0.6, 0.88, 1.0), 5)


# --- RMB: shoulder salvo -------------------------------------------------------------------------

func salvo_size(held: bool) -> int:
	var size: int = int(_num("salvo_hold_missiles", 6.0)) if held else int(_num("salvo_tap_missiles", 4.0))
	if _augments.has(GameTypes.AugmentType.REPULSOR_GRAVITY_WELL):
		size += 2
	if _augments.has(GameTypes.AugmentType.TWIN_LINKED_MISSILES):
		size += int(_num("salvo_twin_bonus", 4.0))
	if _refocuser_on:
		size += int(round(_num("refocuser_salvo_bonus", 0.0)))
	return size


func _acquire_locks(delta: float) -> void:
	var before: int = _locks.size()
	_locks = _locks.filter(func(t: Variant) -> bool: return is_instance_valid(t) and (t as Node3D).is_inside_tree())
	var builder: BuildManager = get_tree().get_first_node_in_group("build_manager") as BuildManager
	_lock_timer += delta * (builder.get_pylon_lock_speed_mult() if builder != null else 1.0)
	if _lock_timer >= LOCK_INTERVAL_S and _locks.size() < salvo_size(true):
		_lock_timer = 0.0
		var next: Node3D = _best_lock()
		if next != null:
			_locks.append(next)
	if _locks.size() != before:
		GameEvents.hero_missile_locks_updated.emit(_locks)


func _lock_range() -> float:
	var director: Node = get_tree().get_first_node_in_group("run_director")
	return LOCK_RANGE_M * (float(director.call("get_lock_range_mult")) if director != null else 1.0)


## Prefers foes near the crosshair that have no lock yet; once all are taken, or on a titan, they get a second one.
func _best_lock() -> Node3D:
	var from: Vector3 = _hero.global_position
	var aim: Vector3 = _hero.get_aim_direction()
	var best: Node3D = null
	var best_score: float = 0.8
	for group: StringName in [&"enemies", &"boss", &"painted_lock_target"]:
		for candidate: Node3D in Fx.near(get_tree(), group, from, _lock_range()):
			var score: float = aim.dot((Fx.center(candidate) - from).normalized()) - 0.06 * _locks.count(candidate)
			if score > best_score:
				best = candidate
				best_score = score
	return best


func fire_salvo(held: bool) -> bool:
	if _salvo_cd > 0.0:
		return false
	var each: float = _num("missile_energy_cost", 4.0)
	var size: int = salvo_size(held)
	if not (_assemble_left > 0.0 or is_overdriven()):
		size = mini(size, int(energy / price(each)))
	if size < 1 or not _spend(each * size):
		if size < 1:
			_spend(each)
		_drop_locks()
		return false
	_salvo_cd = _num("salvo_cooldown_s", 3.0)
	if not held or _locks.is_empty():
		_locks = _in_front(size)
	var paths: Array[NodePath] = []
	for i: int in size:
		paths.append(_locks[i % _locks.size()].get_path() if not _locks.is_empty() and is_instance_valid(_locks[i % _locks.size()]) else NodePath())
	GameEvents.hero_missile_locks_updated.emit(_locks)
	_hero.face_aim(0.6)
	_rpc_salvo.rpc(paths, _hero.get_aim_point(120.0), _hero.get_aim_direction())
	if _hero.is_local():
		_hero.get_camera_rig().kick(Vector3.DOWN, 0.16)
	_drop_locks()
	return true


func _in_front(size: int) -> Array[Node3D]:
	var out: Array[Node3D] = []
	var from: Vector3 = _hero.global_position
	var aim: Vector3 = _hero.get_aim_direction()
	for group: StringName in [&"enemies", &"boss", &"painted_lock_target"]:
		for foe: Node3D in Fx.near(get_tree(), group, from, _lock_range()):
			if aim.dot((Fx.center(foe) - from).normalized()) > 0.72:
				out.append(foe)
	out.sort_custom(func(a: Node3D, b: Node3D) -> bool: return aim.dot((Fx.center(a) - from).normalized()) > aim.dot((Fx.center(b) - from).normalized()))
	return out.slice(0, size)


@rpc("any_peer", "call_local", "reliable")
func _rpc_salvo(targets: Array[NodePath], mark: Vector3, aim: Vector3) -> void:
	if _hero == null or _rig() == null or targets.size() > 16:
		return
	var gap: float = _num("salvo_gap_s", 0.055)
	for i: int in targets.size():
		var shell: Round = Round.new()
		shell.left = i % 2 == 0
		shell.wait = 0.08 + gap * i
		shell.target = targets[i]
		# Without a foe they spread a little round the crosshair.
		shell.mark = mark + aim.cross(Vector3.UP).normalized() * (float(i) - (targets.size() - 1) * 0.5) * 1.6
		shell.number = i
		_volley.append(shell)
	_rig().open_hatches(_num("hatch_open_s", 0.4) + gap * targets.size())
	_rig().set_aim_target(aim, 0.5, 0)
	_rig().play_upper("petrel_salvo", 0.62)
	_sound("hatch", _hero.global_position + Vector3.UP * 1.5, -4.0)


## Runs on every machine: each flies its own missiles, only the shooter's do harm.
func _physics_process(delta: float) -> void:
	if _hero != null and NetProtocol.is_server_authority() and _hero.is_armored() and _beam_charge < 1.0:
		var passive_s: float = maxf(60.0, _num("unibeam_charge_passive_s", 450.0))
		var min_s: float = maxf(60.0, _num("unibeam_charge_min_s", 180.0))
		var passive_gain: float = delta / passive_s
		var cap_gain: float = delta / min_s
		var want_gain: float = passive_gain + _beam_charge_pending
		var gain: float = minf(want_gain, cap_gain)
		_beam_charge_pending = maxf(0.0, _beam_charge_pending - maxf(0.0, gain - passive_gain))
		var prev: float = _beam_charge
		_beam_charge = minf(1.0, _beam_charge + gain)
		_beam_charge_told -= delta
		if (_beam_charge >= 1.0 and prev < 1.0) or _beam_charge_told <= 0.0:
			_beam_charge_told = 0.5
			_rpc_beam_charge.rpc(_beam_charge)
	if _volley.is_empty() or _hero == null:
		return
	for shell: Round in _volley:
		shell.wait -= delta
		if shell.wait <= 0.0:
			_launch(shell)
	_volley = _volley.filter(func(shell: Round) -> bool: return shell.wait > 0.0)


func _launch(shell: Round) -> void:
	var port: Transform3D = _rig().hatch_port(shell.left)
	var aim: Vector3 = _hero.get_aim_direction() if _hero.is_local() else Vector3(sin(_hero.get_facing()), 0.0, cos(_hero.get_facing()))
	var carried: float = maxf(0.0, _hero.velocity.dot(aim))
	var side: Vector3 = aim.cross(Vector3.UP).normalized() * (-1.0 if shell.left else 1.0)
	# Out of the hatch, peeling wide like a Sidewinder: each one branches further outward before it lights and turns in.
	var fan_side: float = _num("missile_fan_side_mps", 8.0)
	var fan_up: float = _num("missile_fan_up_mps", 4.0)
	var branch: float = fan_side * (1.0 + 0.22 * float(shell.number))
	var toss: Vector3 = port.basis.y * PetrelMissile.MUZZLE_SPEED * (1.0 - 0.5 * smoothstep(15.0, 60.0, carried)) + side * branch + Vector3.UP * (fan_up * (0.8 + 0.12 * float(shell.number))) + aim * 6.0
	var missile: PetrelMissile = PetrelMissile.new()
	missile.aim(get_node_or_null(shell.target) as Node3D if not shell.target.is_empty() else null, shell.mark, toss + _hero.velocity, _num("missile_damage", 42.0) * _bonus("weapon_mult", 1.0), _hero.get_peer_id(), carried, _hero.is_local(), fx)
	_hero.get_parent().add_child(missile)
	missile.global_position = port.origin + port.basis.y * 0.15
	missile.reset_physics_interpolation()
	fx.pop(port.origin, port.basis.y)
	_sound("pop", port.origin, -3.0, randf_range(0.92, 1.12))


# --- Q: Repulsor Nova ----------------------------------------------------------------------------

func ability_q() -> void:
	if _refocuser_on:
		# Pressed again while deployed: retract only, never a second Nova in the same press.
		_fold_refocuser("q")
		return
	if get_cooldown("q") > 0.0 or is_busy():
		return
	if not _spend(_num("nova_energy_cost", 28.0)):
		return
	if _ram == Ram.RUN:
		_fold()
	_nova_left = maxf(0.05, _num("nova_charge_s", 0.3))
	_reflect_tick = 0.0
	_hero.release_harpoon()
	_hero.face_aim(_nova_left + 0.5)
	_cut_lines()
	_rpc_nova.rpc(0, _hero.is_on_floor())


func is_charging_nova() -> bool:
	return _nova_left > 0.0


func _cut_lines() -> void:
	for victim: Node3D in Fx.near(get_tree(), &"enemies", _hero.global_position, 32.0):
		if victim.has_method("cut_tether"):
			victim.call("cut_tether")


func _update_nova(delta: float, can_act: bool) -> void:
	if _nova_left <= 0.0 and _nova_peak <= 0.0:
		return
	_reflect_tick -= delta
	if _reflect_tick <= 0.0:
		_reflect_tick = 0.06
		reflect_projectiles(_num("nova_reflect_m", 7.0) if _nova_left > 0.0 else _num("nova_radius_m", 12.0))
	if _nova_left > 0.0:
		if not can_act:
			_nova_left = 0.0
			cooldowns["q"] = _num("refocuser_cooldown_s", 8.0)
			_rpc_nova.rpc(2, false)
			return
		_nova_left -= delta
		if _nova_left <= 0.0:
			_nova_left = 0.0
			_release_nova()
	else:
		_nova_peak -= delta


func _release_nova() -> void:
	_nova_peak = NOVA_PEAK_S
	var at: Vector3 = _hero.global_position + Vector3.UP
	var radius: float = _num("nova_radius_m", 12.0)
	_rpc_nova.rpc(1, _hero.is_on_floor())
	var damage: float = _num("nova_damage", 90.0) * _bonus("weapon_mult", 1.0)
	for victim: Node3D in Fx.near(get_tree(), &"enemies", at, radius):
		afflict(victim, "stun", _num("nova_stagger_s", 0.9))
	Fx.blast(get_tree(), _foes(), at, radius, damage, _num("nova_impulse", 34.0), _hero.get_peer_id(), "repulsor_nova")
	for prop: Node3D in Fx.near(get_tree(), &"destructible_props", at, radius * 0.7):
		PhysicsImpactBus.impact(prop, _hero.get_peer_id(), damage, "repulsor_nova", (prop.global_position - at).normalized() * 14.0, prop.global_position)
	if _hero.is_local():
		_hero.get_camera_rig().kick(Vector3.DOWN, 0.7)
		_hero.get_camera_rig().add_shake(0.5)
		_punch_fov(_num("nova_fov_kick", 9.0), 0.22)
	_deploy_refocuser()


## The picture opens for a moment.
func _punch_fov(degrees: float, seconds: float) -> void:
	_hero.get_camera_rig().set_fov_kick(degrees)
	get_tree().create_timer(seconds).timeout.connect(func() -> void:
		if is_inside_tree() and not is_channelling() and _ram == Ram.OFF:
			_hero.get_camera_rig().set_fov_kick(0.0))


## Stage 0 he coils, 1 it goes off, 2 he was knocked out of it.
@rpc("any_peer", "call_local", "reliable")
func _rpc_nova(stage: int, grounded: bool) -> void:
	if _hero == null or _rig() == null:
		return
	match stage:
		0:
			_rig().play_once("petrel_nova_ground" if grounded else "petrel_nova_air", 0.95, true)
			fx.nova_charge(_chest(), maxf(0.05, _num("nova_charge_s", 0.3)))
			_sound("nova_charge", _chest(), -2.0)
		1:
			var floor_y: float = _hero.ground_point(_hero.global_position).y
			fx.nova_burst(_hero.global_position + Vector3.UP, _num("nova_radius_m", 12.0), floor_y)
			_rig().flare(1.0)
			_sound("nova_boom", _hero.global_position, 3.0)
			if _hero.global_position.y - floor_y < 5.0:
				VfxManager.dust(Vector3(_hero.global_position.x, floor_y, _hero.global_position.z), 6.0)
		2:
			_rig().play_once("", 0.0)


# --- Q mode: Arc Refocuser -----------------------------------------------------------------------

func is_refocuser_active() -> bool:
	return _refocuser_on


func get_refocuser_left() -> float:
	return _refocuser_left if _refocuser_on else 0.0


## The burst has gone off: the blades fan out and the slow, costly overcharge begins.
func _deploy_refocuser() -> void:
	if _refocuser_on:
		return
	_refocuser_on = true
	_refocuser_left = maxf(0.1, _num("refocuser_duration_s", 8.0))
	_refocuser_age = 0.0
	# The open fan floods the reactor: he always starts the mode with a bar worth spending.
	energy = maxf(energy, minf(energy_cap(), _num("refocuser_start_energy", 100.0)))
	_spent = false
	_refocuser_visual(true)
	_rpc_refocuser.rpc(true, _refocuser_left)


## The one way out of the mode: timer, Q, E, X, low energy, stun, ragdoll, downed, death, respawn or removal.
func _fold_refocuser(_reason: String, tell: bool = true) -> void:
	if not _refocuser_on:
		return
	_refocuser_on = false
	_refocuser_left = 0.0
	_refocuser_age = 0.0
	cooldowns["q"] = _num("refocuser_cooldown_s", 8.0)
	_refocuser_visual(false)
	if tell and is_inside_tree():
		_rpc_refocuser.rpc(false, 0.0)


func _refocuser_visual(active: bool) -> void:
	var rig: PetrelAnimator = _rig()
	if rig != null and rig.has_method("set_refocuser"):
		rig.call("set_refocuser", active)
	if _hero == null:
		return
	var at: Vector3 = _hero.global_position + Vector3.UP * 1.5
	if active:
		_sound("refocuser_deploy", at, -1.0)
	else:
		_sound("refocuser_retract", at, -1.0)
	fx.refocuser_burst(at - _hero.get_aim_direction() * 0.35)


## Runs in the owner's tick: upkeep drain, low-energy cut and the timer.
func _update_refocuser(delta: float, can_act: bool) -> void:
	if not _refocuser_on or _hero == null or not _hero.is_local():
		return
	if not can_act:
		_fold_refocuser("incapacitated")
		return
	_refocuser_left -= delta
	_refocuser_age += delta
	if not is_overdriven() and _assemble_left <= 0.0:
		# The fan feeds him even while he fires (the usual refill waits for a pause), minus its own upkeep. Holding the
		# trigger still burns far more than comes in: about two and a half seconds of fire, or bursts for the whole mode.
		var flow: float = _num("refocuser_feed_per_s", 20.0) - price(_num("refocuser_drain_per_s", 2.0))
		energy = clampf(energy + flow * delta, 0.0, energy_cap())
		_rest = _num("regen_delay_s", 0.4)
	if energy < _num("refocuser_min_energy", 20.0):
		_fold_refocuser("energy")
		return
	if _refocuser_left <= 0.0:
		_fold_refocuser("timer")


## Mode start/end for every peer and late joiners; `call_local` keeps the owner in step.
@rpc("any_peer", "call_local", "reliable")
func _rpc_refocuser(active: bool, left: float) -> void:
	if _hero == null or _rig() == null:
		return
	if active:
		if _refocuser_on:
			_refocuser_left = maxf(0.05, left)
			_refocuser_age = 0.0
			return
		_refocuser_on = true
		_refocuser_left = maxf(0.05, left)
		_refocuser_age = 0.0
		_refocuser_visual(true)
	elif _refocuser_on:
		_fold_refocuser("rpc", false)


## A peer joining mid-mode sees the blades out and the end on time.
func sync_peer(peer: int) -> void:
	if _refocuser_on:
		# Only the owner counts `left` down; for everyone else it is what was left `age` seconds ago.
		_rpc_refocuser.rpc_id(peer, true, _refocuser_left if _hero.is_local() else _refocuser_left - _refocuser_age)


func get_save() -> Dictionary:
	return {}


func load_save(_data: Dictionary) -> void:
	pass


func _on_hero_visibility() -> void:
	if _hero != null and not _hero.visible:
		_fold_refocuser("hidden", _hero.is_local())


func _on_hero_tree_exiting() -> void:
	_fold_refocuser("removed", false)


# --- E: Unibooster -------------------------------------------------------------------------------

## Super flight: the ring closes round his legs, he is faster than any boost, and fights on with LMB and RMB, hands at
## his sides in between. It burns the same bar as the guns, twice as fast as a boost, for as long as there is any: good for
## a fight and good for getting somewhere. Only against a titan does the hard-light point form, just before he strikes, and
## go out again just after. That strike ends the ride, and the point takes its time to come back.
func ability_e() -> void:
	if _refocuser_on:
		# E always retracts the blades, then lights Unibooster in the same press.
		_fold_refocuser("e")
	if _ram == Ram.RUN:
		# Pressed again: enough.
		if _ram_age > 0.5:
			_fold()
		return
	if get_cooldown("e") > 0.0 or is_busy() or _slamming:
		return
	# Nothing is paid up front: it burns while it runs. Only an all but empty bar does not light it.
	if not can_afford(_num("ram_min_energy", 12.0)):
		_spend(_num("ram_min_energy", 12.0))
		return
	_rest = _num("regen_delay_s", 0.4)
	_hero.release_harpoon()
	_hero.begin_ram()
	_ram = Ram.ARM
	_ram_left = maxf(0.05, _num("ram_arm_s", 0.3))
	_ram_age = 0.0
	_ram_way = _hero.get_aim_direction()
	if _hero.is_on_floor():
		_ram_way = (_ram_way * Vector3(1.0, 0.0, 1.0)).normalized() + Vector3.UP * maxf(0.12, _ram_way.y)
		_ram_way = _ram_way.normalized()
		_hero.velocity = Vector3.UP * 7.0
	_ram_hit.clear()
	_drill_dealt = 0.0
	_drilled = null
	_hoop_left = 0.0
	# Bodies no longer stop him; rock and walls still do.
	_hero.collision_mask = 1 | 2
	_rpc_unibooster_fx.rpc(1, _ram_way)


func is_ramming() -> bool:
	return _ram != Ram.OFF


## At that speed the camera trails metres behind by itself: brought back in, or he would be a dot.
func camera_length() -> float:
	return -_num("ram_camera_pull_m", 4.2) if _ram == Ram.RUN or _ram == Ram.STRIKE else 0.0


func is_dashing() -> bool:
	return _ram != Ram.OFF


func get_ram_stage() -> int:
	return _ram


## How far the point is back, 0 to 1.
func point_share() -> float:
	return 1.0 - clampf(_point_cd / maxf(0.1, _num("ram_strike_cooldown_s", 11.0)), 0.0, 1.0)


func _update_ram(delta: float) -> void:
	if _ram == Ram.OFF:
		return
	_ram_left -= delta
	_ram_age += delta
	var aim: Vector3 = _hero.get_aim_direction()
	match _ram:
		Ram.ARM:
			_steer(aim, 6.0 * delta)
			_hero.velocity = _hero.velocity.lerp(_ram_way * 12.0, 1.0 - exp(-7.0 * delta))
			if _ram_left <= 0.0:
				_ram = Ram.RUN
				_hero.run_ram()
				_rpc_unibooster_fx.rpc(2, _ram_way)
				if _hero.is_local():
					_hero.get_camera_rig().set_fov_kick(-5.0)
					_hero.get_camera_rig().kick(-_ram_way, 0.8)
		Ram.RUN:
			if not is_overdriven() and _assemble_left <= 0.0:
				energy = maxf(0.0, energy - price(_num("ram_drain_per_s", 19.0)) * delta)
			_steer(aim, _num("ram_steer_rad_s", 2.6) * delta)
			# S holds back, A and D slide him sideways: he is in a fight, not on a rail.
			var stick: Vector2 = Input.get_vector("move_left", "move_right", "move_back", "move_forward") if _hero.is_local() else Vector2.ZERO
			var side: Vector3 = _ram_way.cross(Vector3.UP).normalized() * stick.x * _num("ram_strafe", 20.0)
			var speed: float = _num("ram_slow_speed", 42.0) if stick.y < -0.3 else _num("ram_speed", 82.0)
			_hero.velocity = _hero.velocity.lerp(_ram_way * speed + side, 1.0 - exp(-6.0 * delta))
			_sweep_foes()
			if _ram == Ram.RUN and _titan_ahead():
				_ram = Ram.STRIKE
				_strike_lost = 0.0
				_rpc_unibooster_fx.rpc(4, _ram_way)
				if _hero.is_local():
					_hero.get_camera_rig().set_fov_kick(8.0)
			elif _ram == Ram.RUN and energy <= 0.0:
				_fold()
		Ram.STRIKE:
			_steer(aim, _num("ram_strike_steer_rad_s", 1.2) * delta)
			_hero.velocity = _hero.velocity.lerp(_ram_way * _num("ram_strike_speed", 104.0), 1.0 - exp(-12.0 * delta))
			_sweep_foes()
			_trail(delta, 0.1)
			if _hero.is_local():
				_hero.get_camera_rig().add_shake(0.07)
			_strike_lost = 0.0 if _titan_ahead() else _strike_lost + delta
			if _ram == Ram.STRIKE and _strike_lost > 0.25:
				# Turned away, or it stepped aside: the point folds and the fight goes on.
				_ram = Ram.RUN
				_rpc_unibooster_fx.rpc(5, _ram_way)
				if _hero.is_local():
					_hero.get_camera_rig().set_fov_kick(3.0)
		Ram.DRILL:
			_drill(delta)
	if _ram != Ram.OFF:
		_hero.set_facing(atan2(_ram_way.x, _ram_way.z))


func _steer(aim: Vector3, most: float) -> void:
	var angle: float = _ram_way.angle_to(aim)
	if angle > 3.1:
		_ram_way = (_ram_way + _ram_way.cross(Vector3.UP) * 0.1).normalized()
	elif angle > 0.001:
		_ram_way = _ram_way.slerp(aim, minf(1.0, most / angle)).normalized()


func _trail(delta: float, gap: float) -> void:
	_hoop_left -= delta
	if _hoop_left <= 0.0:
		_hoop_left = gap
		_rpc_hoop.rpc(_hero.global_position + Vector3.UP * 0.9, _ram_way)


## True when a fighting titan is where he will be in a moment, and the point is ready for it.
func _titan_ahead() -> bool:
	if _point_cd > 0.0:
		return false
	var at: Vector3 = _hero.global_position + Vector3.UP
	var reach: float = maxf(_hero.velocity.length(), 60.0) * _num("ram_shield_lead_s", 0.38)
	for titan: Node in get_tree().get_nodes_in_group("boss"):
		var boss: BossBase = titan as BossBase
		if boss == null or not boss.is_fighting():
			continue
		for i: int in 5:
			if boss.touches(at + _ram_way * reach * 0.25 * i, 2.0):
				return true
	return false


## Everything his body passes through this tick is hit once per ride. Behind the point that is a hit to end most
## raiders; without it he only knocks them out of the way.
func _sweep_foes() -> void:
	_sweep_ball.radius = _num("ram_hit_radius_m", 2.3) if _ram == Ram.STRIKE else 1.5
	var at: Vector3 = _hero.global_position + Vector3.UP
	_sweep.transform = Transform3D(Basis.IDENTITY, at + _ram_way * 1.4)
	var sharp: bool = _ram == Ram.STRIKE
	for found: Dictionary in get_world_3d().direct_space_state.intersect_shape(_sweep, 16):
		var body: Node3D = found["collider"] as Node3D
		if body == null or not body.has_method("apply_damage"):
			continue
		var titan: BossBase = body as BossBase if body is BossBase else (body.get("boss") as BossBase if "boss" in body else null)
		var whole: Node3D = titan if titan != null else body
		if _ram_hit.has(whole.get_instance_id()):
			continue
		if titan != null:
			if not titan.is_fighting():
				continue
			if _point_cd > 0.0:
				# No point yet: he bounces off like off a wall.
				_bounce((at - Fx.center(titan)).normalized())
				return
			_bite(titan, body)
			return
		_ram_hit[whole.get_instance_id()] = true
		var push: Vector3 = _ram_way * 30.0 + Vector3.UP * 6.0
		if not sharp:
			var off: Vector3 = Fx.center(body) - at
			off -= _ram_way * off.dot(_ram_way)
			push = _ram_way * 12.0 + off.normalized() * 14.0 + Vector3.UP * 5.0
		PhysicsImpactBus.apply_impact(body, PhysicsImpactBus.make_payload(_hero.get_peer_id(), _num("ram_mob_damage", 260.0) if sharp else _num("ram_clip_damage", 70.0), "unibooster", push, Fx.center(body), -_ram_way, false, sharp))
		if not sharp and _hero.is_local():
			_hero.get_camera_rig().kick(_ram_way, 0.25)
	# What a flying body smashes anyway does not stop this one either.
	var small: float = GameConfig.num("hero_hit_rules.small_prop_max_hp", 160.0)
	for prop: Node3D in Fx.near(get_tree(), &"destructible_props", at + _ram_way * 3.0, 3.2):
		if _ram_hit.has(prop.get_instance_id()):
			continue
		_ram_hit[prop.get_instance_id()] = true
		var left: float = float(prop.call("get_hp")) if prop.has_method("get_hp") else 100.0
		PhysicsImpactBus.impact(prop, _hero.get_peer_id(), left + 50.0 if left <= small else 120.0, "unibooster", _ram_way * 20.0, prop.global_position)


func _bite(titan: BossBase, body: Node3D) -> void:
	if _ram != Ram.STRIKE:
		_rpc_unibooster_fx.rpc(4, _ram_way)
	_point_cd = _num("ram_strike_cooldown_s", 11.0)
	_ram_hit[titan.get_instance_id()] = true
	_ram = Ram.DRILL
	_ram_left = _num("ram_drill_s", 0.55)
	_drill_tick = 0.0
	_drilled = body
	_shred(titan, _num("ram_armor_shred", 0.25), _num("ram_shred_duration_s", 6.0))


## Stuck in a titan: a few bites, never more than the cap, then the big one.
func _drill(delta: float) -> void:
	_hero.velocity = _ram_way * 3.0
	_drill_tick -= delta
	if not is_instance_valid(_drilled) or not _drilled.is_inside_tree():
		_end_ram(_ram_way)
		return
	if _drill_tick <= 0.0:
		_drill_tick = DRILL_TICK_S
		var cap: float = _num("ram_drill_cap", 290.0)
		var bite: float = minf(cap / maxf(1.0, _num("ram_drill_s", 0.55) / DRILL_TICK_S), cap - _drill_dealt)
		if bite > 0.5:
			_drill_dealt += bite
			PhysicsImpactBus.impact(_drilled, _hero.get_peer_id(), bite, "unibooster_drill", _ram_way * 4.0, _hero.global_position + Vector3.UP + _ram_way * 1.6)
			VfxManager.spark(_hero.global_position + Vector3.UP + _ram_way * 2.0, -_ram_way, PetrelFx.AMBER, 10)
		if _hero.is_local():
			_hero.get_camera_rig().add_shake(0.22)
	if _ram_left <= 0.0:
		_end_ram(-_ram_way)


## Rock and walls in the way. Behind the point they set it off; without it he catches himself and the ride is over.
## Skimming along them is neither.
func dash_moved() -> void:
	if _ram != Ram.RUN and _ram != Ram.STRIKE:
		return
	for i: int in _hero.get_slide_collision_count():
		var knock: KinematicCollision3D = _hero.get_slide_collision(i)
		var body: Node = knock.get_collider() as Node
		if body != null and _ram_hit.has(body.get_instance_id()) and body.is_in_group("destructible_props") and (not body.has_method("get_hp") or float(body.call("get_hp")) <= GameConfig.num("hero_hit_rules.small_prop_max_hp", 160.0)):
			continue
		# Parts of a titan are solid too: running into one is the strike itself.
		var titan: BossBase = body as BossBase if body is BossBase else (body.get("boss") as BossBase if body != null and "boss" in body else null)
		if titan != null and titan.is_fighting() and _point_cd <= 0.0:
			_bite(titan, body as Node3D)
			return
		if knock.get_normal().dot(_ram_way) < -0.45:
			if _ram == Ram.STRIKE:
				_end_ram(knock.get_normal())
			else:
				_bounce(knock.get_normal())
			return


## He catches himself on something solid: the ride is over, nobody is hurt.
func _bounce(out: Vector3) -> void:
	_put_away()
	_hero.velocity = out * 13.0 + Vector3.UP * 6.0
	_rpc_unibooster_fx.rpc(7, _ram_way)
	if _hero.is_local():
		_hero.get_camera_rig().kick(_ram_way, 0.9)
		_hero.get_camera_rig().add_shake(0.4)


func _put_away() -> void:
	_ram = Ram.OFF
	_ram_hit.clear()
	_hero.collision_mask = 1 | 2 | 8
	cooldowns["e"] = _num("ram_cooldown_s", 1.5)
	_hero.end_ram()
	if _hero.is_local():
		_hero.get_camera_rig().set_fov_kick(0.0)


## The ride ends by itself: the ring opens and falls away, and he flies on with what speed he has.
func _fold() -> void:
	_put_away()
	_hero.velocity = _hero.velocity.limit_length(60.0)
	_rpc_unibooster_fx.rpc(6, _ram_way)


## The strike goes off: one explosion, and he is thrown clear along `out` with the jets lit.
func _end_ram(out: Vector3) -> void:
	var drilled: bool = _ram == Ram.DRILL
	var through: bool = out.dot(_ram_way) > 0.5
	_put_away()
	var at: Vector3 = _hero.global_position + Vector3.UP + _ram_way * 1.2
	var radius: float = _num("ram_blast_radius_m", 8.0)
	Fx.blast(get_tree(), _foes(), at, radius, _num("ram_blast_damage", 140.0) * _bonus("weapon_mult", 1.0), _num("ram_blast_impulse", 34.0), _hero.get_peer_id(), "unibooster_blast", false, true)
	for prop: Node3D in Fx.near(get_tree(), &"destructible_props", at, radius * 0.75):
		PhysicsImpactBus.impact(prop, _hero.get_peer_id(), 140.0, "unibooster_blast", (prop.global_position - at).normalized() * 18.0, prop.global_position)
	_hero.velocity = _ram_way * 24.0 if through else out * (18.0 if drilled else 13.0) + Vector3.UP * 7.0
	_rpc_unibooster_fx.rpc(3, _ram_way)
	if _hero.is_local():
		_hero.get_camera_rig().kick(_ram_way, 0.9)
		_hero.get_camera_rig().add_shake(0.6)


## Cut short: no bang. For a death, a recall or a cutscene.
func cancel_ram() -> void:
	if _ram == Ram.OFF:
		return
	_ram = Ram.OFF
	_hero.collision_mask = 1 | 2 | 8
	_hero.get_camera_rig().set_fov_kick(0.0)
	_rpc_unibooster_fx.rpc(0, _ram_way)


## Stage 1 the ring closes, 2 super flight, 4 the point forms, 5 it folds again, 3 the strike goes off, 6 the ride ends,
## 7 it ended on a wall, 0 all put away. The host reads from it how much he takes.
@rpc("any_peer", "call_local", "reliable")
func _rpc_unibooster_fx(stage: int, way: Vector3) -> void:
	if _hero == null or _rig() == null:
		return
	var on: bool = stage in [1, 2, 4, 5]
	_ram_cut = 0.0 if not on else (_num("ram_shield_reduction", 0.4) if stage == 4 else _num("ram_damage_reduction", 0.15))
	_rig().set_ram(on)
	_rig().set_lance(stage == 4)
	var at: Vector3 = _hero.global_position + Vector3.UP
	match stage:
		0, 5:
			_rig().play_once("", 0.0)
		1:
			_rig().play_once("petrel_ram_in", 0.34, true)
			_sound("ram_arm", at)
		2:
			fx.hoop(at, way, 5.0, 0.4)
			_sound("ram_go", at, 2.0)
			VfxManager.dust(_hero.global_position, 3.0)
		4:
			_rig().play_once("petrel_ram", 3.0, true)
			fx.hoop(at + way * 1.5, way, 3.5, 0.25)
			_sound("ram_arm", at, 2.0, 1.35)
		3:
			_rig().play_once("petrel_ram_out", 0.62, true)
			fx.ram_burst(at + way * 1.2, way, _num("ram_blast_radius_m", 8.0))
			VfxManager.explosion(at + way * 1.2, 5.0)
			_sound("ram_boom", at, 4.0)
		6:
			_rig().play_once("", 0.0)
			fx.hoop(at, way, 2.5, 0.3)
			_sound("unibeam_end", at, -6.0, 1.3)
		7:
			_rig().play_once("petrel_ram_out", 0.62, true)
			VfxManager.dust(at + way, 3.0)
			VfxManager.spark(at + way, -way, PetrelFx.AMBER, 12)
			_sound("unibeam_end", at, -3.0, 1.1)


@rpc("any_peer", "call_local", "unreliable")
func _rpc_hoop(at: Vector3, way: Vector3) -> void:
	fx.hoop(at, way, 2.6, 0.22, 0.45)


# --- X: Unibeam ----------------------------------------------------------------------------------

func get_ultimate_name() -> String:
	return "UNIBEAM"


func is_channelling() -> bool:
	return _beam_left > 0.0 or _charge_left > 0.0


func cancel_channel() -> void:
	if _refocuser_on:
		_fold_refocuser("cancel")
	_charge_left = 0.0
	_beam_left = 0.0


func _beam_cost() -> float:
	return 0.0


func get_beam_charge() -> float:
	return clampf(_beam_charge, 0.0, 1.0)


func set_beam_charge(value: float) -> void:
	_beam_charge = clampf(value, 0.0, 1.0)
	if NetProtocol.is_server_authority():
		_rpc_beam_charge.rpc(_beam_charge)


func is_ultimate_ready() -> bool:
	return not is_channelling() and _ult_cd <= 0.0 and (_beam_charge >= 0.999 or _supercharged)


func start_beam() -> void:
	if _refocuser_on:
		# X folds the blades, then the Unibeam charge begins in the same press if it is ready.
		_fold_refocuser("x")
	if is_busy() or _ult_cd > 0.0 or _slamming or not is_ultimate_ready():
		return
	if _ram == Ram.RUN:
		_fold()
	_supercharged = false
	_ult_cd = _num("unibeam_cooldown_s", 0.0)
	_beam_charge = 0.0
	_beam_charge_pending = 0.0
	if NetProtocol.is_server_authority():
		_rpc_beam_charge.rpc(0.0)
	else:
		_rpc_consume_beam_charge.rpc_id(1)
	_charge_s = maxf(0.05, _num("unibeam_charge_s", 1.0))
	_charge_left = _charge_s
	_beam_left = maxf(0.5, _num("unibeam_duration_s", 4.0))
	_beam_tick = 0.0
	_beam_struck = false
	_beam_foe = null
	_beam_look = 0.0
	_rpc_unibeam.rpc(1, _hero.is_on_floor())


func get_beam_foe() -> Node3D:
	return _beam_foe if is_channelling() and is_instance_valid(_beam_foe) else null


func _eye() -> Vector3:
	return _hero.get_camera_rig().get_camera().global_position


func _in_sight(foe: Node3D) -> bool:
	return get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(_chest(), Fx.center(foe), 1)).is_empty()


## Titans before all others, then whoever can take the most; among equals the one nearest to the crosshair.
func _strongest(cone: float) -> Node3D:
	var aim: Vector3 = _hero.get_aim_direction()
	var eye: Vector3 = _eye()
	var best: Node3D = null
	var best_score: float = 0.0
	for group: StringName in [&"boss", &"enemies"]:
		for foe: Node3D in Fx.near(get_tree(), group, _hero.global_position, _num("unibeam_range_m", 165.0)):
			if foe is BossBase and not (foe as BossBase).is_fighting():
				continue
			var off: float = aim.angle_to(Fx.center(foe) - eye)
			if off > cone:
				continue
			var might: float = float(foe.call("get_max_hp")) if foe.has_method("get_max_hp") else 1.0
			var score: float = might * (1.0 - 0.5 * off / cone)
			if score > best_score and _in_sight(foe):
				best = foe
				best_score = score
		if best != null:
			break
	return best


## Draws the crosshair over to that foe, firmly but slower than a hand on the mouse: pull away and it lets go.
func _hold_beam_foe(delta: float) -> void:
	if not _hero.is_local():
		return
	var cone: float = deg_to_rad(_num("unibeam_lock_deg", 20.0))
	var aim: Vector3 = _hero.get_aim_direction()
	if _beam_foe != null and (not is_instance_valid(_beam_foe) or not _beam_foe.is_inside_tree() or (_beam_foe.has_method("is_dead") and bool(_beam_foe.call("is_dead"))) or aim.angle_to(Fx.center(_beam_foe) - _eye()) > cone * 1.3):
		_beam_foe = null
		_beam_look = 0.0
	_beam_look -= delta
	if _beam_look <= 0.0:
		_beam_look = 0.2
		if _beam_foe == null or not _in_sight(_beam_foe):
			_beam_foe = _strongest(cone)
	if _beam_foe == null:
		return
	# A titan is as big as a house: once he is in the crosshair, where on him is the player's business.
	if _beam_foe is BossBase:
		var on: Dictionary = _hero.aim_ray(_num("unibeam_range_m", 165.0))
		var body: Node = on.get("collider") as Node
		if body == _beam_foe or (body != null and "boss" in body):
			return
	var rig: HeroCamera = _hero.get_camera_rig()
	var goal: Vector3 = (Fx.center(_beam_foe) - _eye()).normalized()
	var most: float = _num("unibeam_pull_rad_s", 1.5) * delta
	var soft: float = 1.0 - exp(-9.0 * delta)
	rig.nudge_look(clampf(angle_difference(atan2(-aim.x, -aim.z), atan2(-goal.x, -goal.z)) * soft, -most, most), clampf((asin(clampf(goal.y, -1.0, 1.0)) - asin(clampf(aim.y, -1.0, 1.0))) * soft, -most, most))


## Where the beam goes: along the crosshair, or the last few degrees over to the foe it holds.
func _beam_way() -> Vector3:
	var aim: Vector3 = _hero.get_aim_direction()
	var foe: Node3D = get_beam_foe()
	if foe == null or foe is BossBase:
		return aim
	var goal: Vector3 = (Fx.center(foe) - _eye()).normalized()
	return goal if aim.angle_to(goal) < deg_to_rad(_num("unibeam_bend_deg", 7.0)) else aim


func _update_beam(delta: float) -> void:
	if not is_channelling():
		if _beam_stage != 0 and _hero.is_local():
			_beam_end = Vector3.INF
			_rpc_unibeam.rpc(0, _hero.is_on_floor())
			if _ram == Ram.OFF:
				_hero.get_camera_rig().set_fov_kick(0.0)
		return
	_hold_beam_foe(delta)
	_hero.face_aim(0.3)
	_hero.get_animator().set_aim_target(_hero.get_aim_direction(), 0.25, 0)
	if _charge_left > 0.0:
		_charge_left -= delta
		var t: float = 1.0 - clampf(_charge_left / _charge_s, 0.0, 1.0)
		if _hero.is_local():
			_hero.get_camera_rig().set_fov_kick(-5.5 * t)
			_hero.get_camera_rig().add_shake(0.08 + 0.12 * t)
		if _charge_left <= 0.0:
			_charge_left = 0.0
			Fx.spike(get_tree(), "unibeam")
			_rpc_unibeam.rpc(2, _hero.is_on_floor())
			if _hero.is_local():
				_hero.get_camera_rig().kick(-_hero.get_aim_direction(), 1.2)
				_hero.get_camera_rig().add_shake(0.65)
		return
	_beam_left -= delta
	var reach: float = _num("unibeam_range_m", 165.0)
	var aim: Vector3 = _beam_way()
	var hit: Dictionary = _hero.aim_ray(reach, aim)
	_beam_end = hit.get("position", _hero.get_aim_point(reach, aim))
	if _hero.is_flying():
		# It pushes back.
		_hero.velocity -= aim * 7.0 * delta
	if _hero.is_local():
		_hero.get_camera_rig().set_fov_kick(_num("unibeam_fov_kick", 10.0))
		_hero.get_camera_rig().add_shake(0.10)
	var director: Node = get_tree().get_first_node_in_group("run_director")
	if director != null:
		director.call("drain_stability", _cfg("unibeam_stability_drain", 4.5) * delta)
	_beam_tick += delta
	if _beam_tick < BEAM_TICK_S:
		return
	_beam_tick -= BEAM_TICK_S
	var origin: Vector3 = _chest()
	var damage: float = _num("unibeam_dps", 650.0) * BEAM_TICK_S * _bonus("weapon_mult", 1.0) * (1.25 if _assemble_left > 0.0 else 1.0)
	VfxManager.spark(_beam_end, -aim, Color(0.7, 0.9, 1.0), 8)
	var direct: Node = hit.get("collider") as Node
	if direct != null and direct.has_method("apply_damage"):
		_beam_hit(direct, damage, _beam_end)
	var rays: Array[Vector3] = fan(origin, aim)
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
	_shred(target, _num("unibeam_armor_shred", 0.28), _num("unibeam_shred_duration_s", 8.0))
	PhysicsImpactBus.impact(target, _hero.get_peer_id(), damage, "keel_beam", _hero.get_aim_direction() * _num("unibeam_knockback", 26.0), at)
	if _hero.is_local() and not _beam_struck:
		_beam_struck = true
		HitFeel.freeze(target, 0.05)
		HitFeel.freeze(_hero.get_animator(), 0.05)


## Ram and beam soften the same plate: the stronger one counts, and never past the shared cap.
func _shred(target: Node, share: float, seconds: float) -> void:
	share = minf(share, _num("armor_shred_cap", 0.3))
	if not target.has_method("apply_armor_shred") and "boss" in target:
		target = target.get("boss") as Node
	if target != null and target.has_method("apply_armor_shred"):
		target.call("apply_armor_shred", share, seconds)


func _beam_width() -> float:
	return _num("unibeam_width_mult", 2.6) * (_cfg("assemble_beam_width_mult", 1.5) if _assemble_left > 0.0 else 1.0)


## Stage 1 the chest opens, 2 the beam breaks out, 0 it dies away.
@rpc("any_peer", "call_local", "reliable")
func _rpc_unibeam(stage: int, grounded: bool) -> void:
	if _hero == null or _rig() == null:
		return
	_beam_stage = stage
	_beam_stage_ms = Time.get_ticks_msec()
	var at: Vector3 = _chest()
	match stage:
		1:
			var wind_s: float = maxf(0.2, _num("unibeam_charge_s", 1.0))
			_pose_beam("petrel_unibeam_charge", wind_s, grounded)
			_sound("unibeam_charge", at, 1.0, 0.65 / wind_s)
		2:
			_pose_beam("petrel_unibeam", _num("unibeam_duration_s", 4.0) + 0.2, grounded)
			_sound("unibeam_fire", at, 6.0)
			_rig().flare(1.0)
			var floor_y: float = _hero.ground_point(_hero.global_position).y
			if at.y - floor_y < 4.5:
				VfxManager.dust(Vector3(at.x, floor_y, at.z), 5.0)
		0:
			_rig().play_once("", 0.0)
			_rig().play_upper("", 0.0)
			fx.beam_off()
			_sound("unibeam_end", at, -1.0)


func _pose_beam(clip: String, seconds: float, grounded: bool) -> void:
	if grounded:
		_rig().play_upper(clip + "_ground", seconds)
	else:
		_rig().play_once(clip, seconds, true)


func show_remote_beam(end: Vector3) -> void:
	_beam_end = end


## Light stays on the body in every drawn frame, not only in every physics tick.
func _process(delta: float) -> void:
	if _hero != null and _refocuser_on and not _hero.is_local():
		_refocuser_age += delta
		if _refocuser_age > _refocuser_left + 0.6:
			# The word that the mode ended got lost on the way.
			_fold_refocuser("timeout", false)
	if _hero == null or NetManager.is_dedicated() or _beam_stage == 0:
		return
	var age: float = (Time.get_ticks_msec() - _beam_stage_ms) / 1000.0
	if not _hero.is_local() and age > (1.5 if _beam_stage == 1 else _num("unibeam_duration_s", 4.0) + 0.6):
		# The word that it ended got lost on the way.
		_beam_stage = 0
		fx.beam_off()
		return
	var from: Vector3 = _seen(_chest())
	var end: Vector3 = _beam_end if _beam_end != Vector3.INF else from + Vector3(sin(_hero.get_facing()), 0.0, cos(_hero.get_facing())) * 10.0
	if _hero.is_local() and _beam_end == Vector3.INF:
		end = from + _hero.get_aim_direction() * 10.0
	var way: Vector3 = (end - from).normalized()
	var open: float = clampf(age / maxf(0.05, _num("unibeam_charge_s", 1.0)), 0.0, 1.0) if _beam_stage == 1 else 1.0
	fx.aperture(from, way, open, _hero.ground_point(_hero.global_position).y)
	if _beam_stage == 2 and _beam_end != Vector3.INF:
		fx.beam(from + way * 0.12, end, _beam_width() * 0.36 * (1.0 + 0.8 * exp(-age * 9.0)))


@rpc("any_peer", "call_local", "reliable")
func _rpc_beam_charge(charge: float) -> void:
	if multiplayer.get_remote_sender_id() in [0, 1]:
		_beam_charge = clampf(charge, 0.0, 1.0)


@rpc("any_peer", "call_local", "reliable")
func _rpc_consume_beam_charge() -> void:
	if NetProtocol.is_server_authority():
		_beam_charge = 0.0
		_beam_charge_pending = 0.0
		_rpc_beam_charge.rpc(0.0)


## Host-only damage accounting: builds Unibeam charge from damage dealt.
func _on_damage_dealt(peer: int, amount: float, tag: String) -> void:
	if peer != _hero.get_peer_id() or not NetProtocol.is_server_authority():
		return
	if tag == "keel_beam" or _beam_charge >= 1.0:
		return
	var full_dmg: float = maxf(1000.0, _num("unibeam_charge_damage_full", 90000.0))
	_beam_charge_pending = minf(1.0, _beam_charge_pending + maxf(0.0, amount) / full_dmg)


## The augment that used to pull foes in now loads two more missiles.
func _after_shockwave(_at: Vector3, _radius: float) -> void:
	pass

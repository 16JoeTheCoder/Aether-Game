extends Node

## Autoload: PhysicsImpactBus (POST_ZIP_DELTA v2.1) — ONE typed impact router for every physics hit:
##   Friendly-Fire Multiplier (0.20 HP / 1.80 impulse from game_config.match; x2 under PINBALL_CHAOS)
##   -> Impulse & Knockback -> RagdollPool (16 cap) -> Wall-Splat detection -> Velocity-Gated GorePool
##   -> worst friendly-fire launch feeds the Danger Room Wall of Shame.
##
## It is a thin facade over the frozen network path (NetProtocol.request_apply_damage ->
## NetManager.rpc_damage_received -> friendly-fire scaling -> target.apply_damage) and the
## existing GameEvents (explosive_gore_requested, ragdoll_impulse_requested,
## friendly_launch_recorded). Gameplay code calls PhysicsImpactBus.apply_impact() /
## request_ragdoll() / request_gore() — the raw NetProtocol path still works unchanged.

var friendly_fire_hp_multiplier: float = 0.2
var friendly_fire_impulse_multiplier: float = 1.8
var pinball_chaos_impulse_mult: float = 2.0
var _pinball_chaos_active: bool = false
var _config_loaded: bool = false
## Stage 4 effect variety gating: per-target cooldowns so routine small hits stay crisp/restrained
## while launches, boss slams, finishers, executions and huge hits unleash full ragdoll/gore/dismemberment.
var _gore_cooldown_ms: int = 380
var _ragdoll_cooldown_ms: int = 450
var _last_gore_ms: Dictionary = {}
var _last_ragdoll_ms: Dictionary = {}
var _spectacle_tags: Array[String] = [
	"superhero_slam", "orbital_strike", "lightning_cage", "keel_beam", "web_blitz", "loom_flurry",
	"double_tether", "zip_kick", "aerial_execution", "wall_splat", "tractor_hurl", "gravity_well",
	"thunderclap", "ground_breaker", "boss_slam", "colossus_slam", "meteor_anvil", "storm_crescent",
	"concussive_punt", "web_mine", "tag_team", "titan_rootquake",
]


func _ready() -> void:
	_load_config()


func _load_config() -> void:
	if _config_loaded:
		return
	_config_loaded = true
	var path: String = "res://data/game_config.json"
	if not FileAccess.file_exists(path):
		return
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
	if not (parsed is Dictionary):
		return
	var d: Dictionary = parsed as Dictionary
	var match_cfg: Variant = d.get("match", {})
	if match_cfg is Dictionary:
		friendly_fire_hp_multiplier = float((match_cfg as Dictionary).get("friendly_fire_hp_multiplier", friendly_fire_hp_multiplier))
		friendly_fire_impulse_multiplier = float((match_cfg as Dictionary).get("friendly_fire_impulse_multiplier", friendly_fire_impulse_multiplier))
	var mut: Variant = d.get("mutators", {})
	if mut is Dictionary:
		var pc: Variant = (mut as Dictionary).get("PINBALL_CHAOS", {})
		if pc is Dictionary:
			pinball_chaos_impulse_mult = float((pc as Dictionary).get("impulse_mult", pinball_chaos_impulse_mult))
	var gore_cfg: Variant = d.get("physics_and_gore", {})
	if gore_cfg is Dictionary:
		_gore_cooldown_ms = int((gore_cfg as Dictionary).get("gore_cooldown_ms", _gore_cooldown_ms))
		_ragdoll_cooldown_ms = int((gore_cfg as Dictionary).get("ragdoll_cooldown_ms", _ragdoll_cooldown_ms))


## True when a hit qualifies for full spectacle (ragdoll/dismember/heavy gore) per the unified feel spec (feel.json).
func is_spectacle_hit(source_tag: String, amount: float, impulse: Vector3, is_overkill: bool) -> bool:
	var tier: String = HitFeel.tier_for(source_tag, amount, impulse, is_overkill)
	var spec: Dictionary = HitFeel.tier_spec(tier)
	if not spec.is_empty():
		return bool(spec.get("allow_ragdoll", false)) or bool(spec.get("allow_gore", false))
	if is_overkill or _spectacle_tags.has(source_tag):
		return true
	return amount >= 75.0 or impulse.length() >= 24.0


## Called by NetManager/RunDirector whenever the lobby mutators are applied.
func set_active_mutators(mutators: Array[int]) -> void:
	_pinball_chaos_active = mutators.has(GameTypes.MutatorId.PINBALL_CHAOS)


func is_pinball_chaos_active() -> bool:
	return _pinball_chaos_active


## Current impulse multiplier the bus applies to knockback / friendly launches (1.0 or PINBALL_CHAOS.impulse_mult).
func get_impulse_multiplier() -> float:
	return pinball_chaos_impulse_mult if _pinball_chaos_active else 1.0


## Builds a canonical damage payload. Default `is_friendly_allowed = false` (offensive hits).
func make_payload(
	source_peer_id: int,
	amount: float,
	source_tag: String,
	impulse: Vector3 = Vector3.ZERO,
	hit_position: Vector3 = Vector3.ZERO,
	hit_normal: Vector3 = Vector3.UP,
	is_friendly_allowed: bool = false,
	is_overkill_gore: bool = false
) -> GameTypes.DamagePayload:
	var p: GameTypes.DamagePayload = GameTypes.DamagePayload.new()
	p.source_peer_id = source_peer_id
	p.amount = amount
	p.impulse = impulse
	p.hit_position = hit_position
	p.hit_normal = hit_normal
	p.is_friendly_allowed = is_friendly_allowed
	p.is_overkill_gore = is_overkill_gore
	p.source_tag = source_tag
	return p


## CANONICAL entry: route one impact through the bus.
## The actual friendly-fire HP/impulse scaling is applied in NetManager._on_damage_received (single
## authority point) using the same config values this bus exposes; PINBALL_CHAOS doubles the impulse here.
func apply_impact(target: Node, payload: GameTypes.DamagePayload) -> bool:
	if target == null or not is_instance_valid(target) or not target.has_method("apply_damage"):
		return false
	var impulse: Vector3 = payload.impulse
	if _pinball_chaos_active and impulse.length_squared() > 0.0:
		impulse = impulse * pinball_chaos_impulse_mult
	var allow_gore: bool = payload.is_overkill_gore and is_spectacle_hit(payload.source_tag, payload.amount, impulse, payload.is_overkill_gore)
	var payload_dict: Dictionary = {
		"source_peer_id": payload.source_peer_id,
		"amount": payload.amount,
		"impulse": impulse,
		"hit_position": payload.hit_position,
		"hit_normal": payload.hit_normal,
		"is_overkill_gore": allow_gore,
		"is_friendly_allowed": payload.is_friendly_allowed,
		"source_tag": payload.source_tag,
	}
	HitFeel.strike(target, payload_dict)
	var net: Node = get_node_or_null("/root/NetProtocol")
	if net != null and net.has_method("request_apply_damage"):
		_send_damage(net, target.get_path(), payload_dict)
		return true
	target.apply_damage(payload_dict)
	return true


## Pass 1B contract fix: a plain call never leaves a client, so its hits were dropped. Send those to the host.
func _send_damage(net: Node, target_path: NodePath, payload_dict: Dictionary) -> void:
	if net.call("is_server_authority"):
		net.call("request_apply_damage", target_path, payload_dict)
	else:
		net.rpc_id(1, "request_apply_damage", target_path, payload_dict)


## Back-compat alias of apply_impact().
func apply_damage(target: Node, payload: GameTypes.DamagePayload) -> bool:
	return apply_impact(target, payload)


## Same as apply_impact() with an already-built dictionary payload (keys of DamagePayload.to_dict()).
func apply_impact_dict(target: Node, payload_dict: Dictionary) -> bool:
	if target == null or not is_instance_valid(target) or not target.has_method("apply_damage"):
		return false
	var normalized: Dictionary = GameTypes.DamagePayload.dict_from_damage(payload_dict)
	normalized["hit_position"] = payload_dict.get("hit_position", Vector3.ZERO)
	normalized["hit_normal"] = payload_dict.get("hit_normal", Vector3.UP)
	var imp: Variant = payload_dict.get("impulse", Vector3.ZERO)
	if imp is Vector3:
		normalized["impulse"] = (imp as Vector3) * get_impulse_multiplier()
	HitFeel.strike(target, normalized)
	var net: Node = get_node_or_null("/root/NetProtocol")
	if net != null and net.has_method("request_apply_damage"):
		_send_damage(net, target.get_path(), normalized)
		return true
	target.apply_damage(normalized)
	return true


## Activates a pooled ragdoll for `target` (RagdollPool in group "ragdoll_pool").
## Enforces a per-target cooldown so routine hits stay readable while big launches always fire full ragdoll.
func request_ragdoll(target: Node3D, impulse: Vector3, hit_pos: Vector3) -> bool:
	if target == null or not is_instance_valid(target):
		return false
	var scaled: Vector3 = impulse * get_impulse_multiplier()
	var now: int = Time.get_ticks_msec()
	var key: int = target.get_instance_id()
	if scaled.length() < 32.0 and now - int(_last_ragdoll_ms.get(key, -10000)) < _ragdoll_cooldown_ms:
		return false
	_last_ragdoll_ms[key] = now
	if _last_ragdoll_ms.size() > 128:
		_last_ragdoll_ms.clear()
	var pool: Node = get_tree().get_first_node_in_group("ragdoll_pool")
	if pool != null and pool.has_method("request_ragdoll"):
		return bool(pool.call("request_ragdoll", target, scaled, hit_pos))
	return false


## Emits explosive gore (GorePool listens to GameEvents.explosive_gore_requested).
## Routine low-intensity splashes are rate-limited; high-intensity executions/overkills always pop at full spectacle.
func request_gore(gore: GameTypes.GorePayload) -> void:
	var now: int = Time.get_ticks_msec()
	var cell: Vector3i = Vector3i(roundi(gore.position.x * 0.25), roundi(gore.position.y * 0.25), roundi(gore.position.z * 0.25))
	if gore.intensity < 0.75 and not gore.spawn_gibs and now - int(_last_gore_ms.get(cell, -10000)) < _gore_cooldown_ms:
		return
	_last_gore_ms[cell] = now
	if _last_gore_ms.size() > 128:
		_last_gore_ms.clear()
	var payload: Dictionary = {
		"position": gore.position,
		"direction": gore.direction,
		"intensity": gore.intensity,
		"is_arcane_ichor": gore.is_arcane_ichor,
		"is_boss_magma": gore.is_boss_magma,
		"spawn_gibs": gore.spawn_gibs,
		"gib_count": gore.gib_count,
	}
	GameEvents.explosive_gore_requested.emit(payload)


## Reports one friendly-fire launch so it can compete for the Wall of Shame record
## (NetManager/ProfileStore listens to GameEvents.friendly_launch_recorded).
func report_friendly_launch(culprit_peer_id: int, victim_peer_id: int, distance_m: float, impact_speed_mps: float) -> void:
	GameEvents.friendly_launch_recorded.emit(culprit_peer_id, victim_peer_id, distance_m, impact_speed_mps)


## Convenience: full hit in one call (impact + optional ragdoll when the impulse passes the threshold).
func impact(
	target: Node,
	source_peer_id: int,
	amount: float,
	source_tag: String,
	impulse: Vector3 = Vector3.ZERO,
	hit_position: Vector3 = Vector3.ZERO,
	hit_normal: Vector3 = Vector3.UP,
	is_friendly_allowed: bool = false,
	is_overkill_gore: bool = false,
	ragdoll_threshold: float = 0.0
) -> bool:
	var payload: GameTypes.DamagePayload = make_payload(source_peer_id, amount, source_tag, impulse, hit_position, hit_normal, is_friendly_allowed, is_overkill_gore)
	var sent: bool = apply_impact(target, payload)
	if sent and ragdoll_threshold > 0.0 and impulse.length() >= ragdoll_threshold and target is Node3D:
		request_ragdoll(target as Node3D, impulse, hit_position)
	return sent

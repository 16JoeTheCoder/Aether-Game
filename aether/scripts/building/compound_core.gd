class_name CompoundCore
extends StaticBody3D

## Respawn beacon. Reaching 0 HP starts the Desperate Last Stand; it never ends the match by itself.

var _max_hp: float = 1500.0
var _hp: float = 1500.0
var _destroyed: bool = false
var _phase: int = GameTypes.GamePhase.LOBBY_DANGER_ROOM
var _lamp: MeshInstance3D


func _ready() -> void:
	collision_layer = 2
	collision_mask = 0
	add_to_group("compound_core")
	add_to_group("late_sync")
	set_meta("player_built", true)
	add_to_group("damageable")
	_max_hp = GameConfig.num("building.compound_core_max_hp", 1500.0)
	_hp = _max_hp
	add_child(Fx.box_collider(Vector3(1.8, 3.0, 1.8), Vector3(0, 1.5, 0)))
	add_child(Identity.model("res://assets/models/custom/aether_capacitor_lod0.glb", Vector3(1.6, 2.4, 1.6), Color(0.2, 0.3, 0.4)))
	_lamp = Fx.mesh(Fx.ball(0.35), Fx.glow(Color(1.0, 0.6, 0.25), 4.0))
	_lamp.position.y = 2.7
	add_child(_lamp)
	GameEvents.game_phase_changed.connect(func(phase: int) -> void: _phase = phase)
	GameEvents.world_seed_ready.connect(_on_run_start)


func _on_run_start(_world_seed: int, mutators: Array[int]) -> void:
	if mutators.has(GameTypes.MutatorId.IRONMAN_BRUTALITY):
		_max_hp *= GameConfig.num("mutators.IRONMAN_BRUTALITY.core_hp_mult", 0.5)
	_hp = _max_hp
	GameEvents.compound_core_hp_changed.emit(_hp, _max_hp)


func get_hp() -> float:
	return _hp


func get_max_hp() -> float:
	return _max_hp


func is_destroyed() -> bool:
	return _destroyed


func sync_peer(peer_id: int) -> void:
	if _hp < _max_hp:
		_rpc_hp.rpc_id(peer_id, _hp)
	if _destroyed:
		NetProtocol.trigger_desperate_last_stand.rpc_id(peer_id)


func get_save() -> Dictionary:
	return {"hp": _hp} if _hp < _max_hp else {}


func load_save(data: Dictionary) -> void:
	_rpc_hp(float(data["hp"]))


func apply_damage(payload: Dictionary) -> void:
	if _destroyed or _phase == GameTypes.GamePhase.LOBBY_DANGER_ROOM:
		return
	var amount: float = float(payload.get("amount", 0.0))
	var companion: Node = get_tree().get_first_node_in_group("jarvis_wingman")
	if companion != null:
		amount -= float(companion.call("absorb_with_aegis", amount, self))
	if amount <= 0.0:
		return
	_rpc_hp.rpc(maxf(0.0, _hp - amount))


@rpc("authority", "call_local", "reliable")
func _rpc_hp(value: float) -> void:
	_hp = value
	set_meta("compound_damaged", true)
	GameEvents.compound_core_hp_changed.emit(_hp, _max_hp)
	if _hp <= 0.0 and not _destroyed:
		_destroyed = true
		_lamp.material_override = Fx.matte(Color(0.12, 0.1, 0.1))
		if NetProtocol.is_server_authority():
			NetProtocol.trigger_desperate_last_stand.rpc()

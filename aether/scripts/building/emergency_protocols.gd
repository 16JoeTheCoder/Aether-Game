class_name EmergencyProtocols
extends Node3D

## Shared-aether panic buttons. The host pays, checks cooldowns and deals the damage; every peer sees the effect.

const NAMES: Array[String] = ["SHOCK_FENCE_PULSE", "ORBITAL_REPULSOR_BARRAGE"]
const ZAP: Color = Color(0.45, 0.85, 1.0)
const FLARE: Color = Color(1.0, 0.5, 0.15)
const ALL_BODIES: Array[StringName] = [&"heroes", &"enemies", &"boss", &"built_module", &"compound_core"]

var _ready_at_ms: Array[int] = [0, 0]


func _ready() -> void:
	add_to_group("emergency_protocols")


func get_cost(protocol: int) -> int:
	return int(_num(protocol, "cost", 200.0))


func get_cooldown_left_s(protocol: int) -> float:
	return maxf(0.0, (_ready_at_ms[protocol] - Time.get_ticks_msec()) / 1000.0)


func trigger(protocol: int, target_pos: Vector3 = Vector3.ZERO) -> bool:
	if not NetProtocol.is_server_authority() or protocol < 0 or protocol >= NAMES.size():
		return false
	if get_cooldown_left_s(protocol) > 0.0:
		return false
	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	if net == null or not net.spend_aether(get_cost(protocol)):
		return false
	_rpc_run.rpc(protocol, target_pos)
	return true


func _num(protocol: int, key: String, fallback: float) -> float:
	return GameConfig.num("building.emergency_protocols.%s.%s" % [NAMES[protocol], key], fallback)


@rpc("authority", "call_local", "reliable")
func _rpc_run(protocol: int, target_pos: Vector3) -> void:
	_ready_at_ms[protocol] = Time.get_ticks_msec() + int(_num(protocol, "cooldown_s", 30.0) * 1000.0)
	if protocol == GameTypes.ProtocolType.SHOCK_FENCE_PULSE:
		_shock_fence()
	else:
		_barrage(target_pos)


func _shock_fence() -> void:
	var p: int = GameTypes.ProtocolType.SHOCK_FENCE_PULSE
	var radius: float = _num(p, "radius_m", 40.0)
	GameEvents.emergency_protocol_triggered.emit(p, Vector3.ZERO)
	for module: Node in get_tree().get_nodes_in_group("built_module"):
		Fx.pulse(self, (module as Node3D).global_position + Vector3.UP, 3.0, ZAP, 0.6)
	if NetProtocol.is_server_authority():
		var groups: Array[StringName] = [&"heroes", &"enemies", &"boss"]
		Fx.blast(get_tree(), groups, Vector3.ZERO, radius, _num(p, "damage", 160.0), _num(p, "impulse", 32.0), Identity.COMPANION_PEER_ID, "shock_fence", true)


func _barrage(target_pos: Vector3) -> void:
	var p: int = GameTypes.ProtocolType.ORBITAL_REPULSOR_BARRAGE
	var delay: float = _num(p, "delay_s", 3.0)
	var radius: float = _num(p, "radius_m", 16.0)
	GameEvents.emergency_protocol_triggered.emit(p, target_pos)
	var flare: MeshInstance3D = Fx.mesh(Fx.tube(0.3, 60.0), Fx.glow(FLARE, 4.0, 0.5))
	add_child(flare)
	flare.global_position = target_pos + Vector3.UP * 30.0
	var tw: Tween = create_tween()
	tw.tween_interval(delay)
	for i: int in int(_num(p, "beams", 3.0)):
		var spot: Vector3 = target_pos + Vector3(4.0, 0, 0).rotated(Vector3.UP, i * TAU / 3.0)
		tw.tween_callback(_strike.bind(spot, radius))
		tw.tween_interval(0.25)
	tw.tween_callback(flare.queue_free)
	GameEvents.black_box_highlight_triggered.emit("ORBITAL BARRAGE", "Skyfall authorised", int(GameConfig.num("hero_iron_man.combat.hit_stop_black_box_ms", 120.0)))


func _strike(at: Vector3, radius: float) -> void:
	var p: int = GameTypes.ProtocolType.ORBITAL_REPULSOR_BARRAGE
	Fx.beam(self, at + Vector3.UP * 120.0, at, 2.2, FLARE, 0.5)
	Fx.pulse(self, at, radius, FLARE, 0.7)
	if not NetProtocol.is_server_authority():
		return
	Fx.blast(get_tree(), ALL_BODIES, at, radius, _num(p, "damage", 520.0), _num(p, "impulse", 48.0), Identity.COMPANION_PEER_ID, "orbital_barrage", true, true)
	for prop: Node3D in Fx.near(get_tree(), &"destructible_props", at, radius):
		prop.call("shatter", Vector3.UP * 20.0, at)

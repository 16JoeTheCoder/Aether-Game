class_name PingBoard
extends Node3D

## One waypoint per player, in the colour of their hero, seen by everyone: on the map, on the compass and as a pillar of
## light in the world. A ping goes away when its owner removes it, arrives, or leaves.

const BEAM_M: float = 700.0
const ARRIVE_M: float = 9.0

## peer -> Vector3
var _pings: Dictionary[int, Vector3] = {}
var _beams: Dictionary[int, Node3D] = {}
var _arrived: bool = false


func _ready() -> void:
	add_to_group("ping_board")
	add_to_group("late_sync")


static func color_of(peer: int, tree: SceneTree) -> Color:
	var net: NetManager = tree.get_first_node_in_group("net_manager") as NetManager
	return Roster.hero_kit(net.get_hero_pick(peer)).emissive_color.lerp(Color.WHITE, 0.12) if net != null else Color.WHITE


func get_pings() -> Dictionary[int, Vector3]:
	return _pings


func ping(at: Vector3) -> void:
	_ask.rpc_id(1, at, true)


func remove_own() -> void:
	_ask.rpc_id(1, Vector3.ZERO, false)


func sync_peer(peer_id: int) -> void:
	for owner_id: int in _pings:
		_show.rpc_id(peer_id, owner_id, _pings[owner_id], true)


@rpc("any_peer", "call_local", "reliable")
func _ask(at: Vector3, active: bool) -> void:
	if not NetProtocol.is_server_authority() or not at.is_finite() or Vector2(at.x, at.z).length() > IslandPlan.HALF_EXTENT_M * 1.5:
		return
	var sender: int = multiplayer.get_remote_sender_id()
	_show.rpc(sender if sender != 0 else multiplayer.get_unique_id(), at, active)


@rpc("authority", "call_local", "reliable")
func _show(peer: int, at: Vector3, active: bool) -> void:
	_pings.erase(peer)
	if is_instance_valid(_beams.get(peer)):
		_beams[peer].queue_free()
	_beams.erase(peer)
	if not active:
		return
	var world: WorldGenerator = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
	at.y = maxf(world.get_terrain_height_at(at), IslandPlan.WATER_Y) if world != null else at.y
	_pings[peer] = at
	var own: bool = peer == multiplayer.get_unique_id()
	_arrived = _arrived and not own
	if DisplayServer.get_name() == "headless":
		return
	_beams[peer] = _make_beam(peer, at)
	if not own:
		var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
		Fx.ticker("%s marked a place on the map" % net.get_display_name(peer))


func _make_beam(peer: int, at: Vector3) -> Node3D:
	var tint: Color = color_of(peer, get_tree())
	var root: Node3D = Node3D.new()
	add_child(root)
	root.global_position = at
	var mat: ShaderMaterial = ShaderMaterial.new()
	mat.shader = load("res://assets/shaders/ping_beam.gdshader") as Shader
	mat.set_shader_parameter("tint", tint)
	var tube: CylinderMesh = CylinderMesh.new()
	tube.top_radius = 0.7
	tube.bottom_radius = 0.7
	tube.height = BEAM_M
	tube.cap_top = false
	tube.cap_bottom = false
	var beam: MeshInstance3D = Fx.mesh(tube, mat)
	beam.name = "Beam"
	beam.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	beam.position.y = BEAM_M * 0.5 - 4.0
	root.add_child(beam)
	var foot: Node3D = Identity.model(AssetResolver.get_path_for_role("world_objects.waypoint_light_pillar"), Vector3(1, 1, 1), tint)
	foot.scale = Vector3.ONE * 0.35
	root.add_child(foot)
	var label: Label3D = Label3D.new()
	label.name = "Label"
	label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	label.fixed_size = true
	label.no_depth_test = true
	label.pixel_size = 0.0011
	label.font_size = 26
	label.outline_size = 9
	label.modulate = tint
	label.position.y = 9.0
	root.add_child(label)
	return root


func _process(_delta: float) -> void:
	if _pings.is_empty():
		return
	var camera: Camera3D = get_viewport().get_camera_3d()
	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	var hero: Node3D = net.get_local_hero() if net != null else null
	for peer: int in _pings.keys():
		if net != null and net.get_hero(peer) == null:
			_show(peer, Vector3.ZERO, false)
			continue
		var at: Vector3 = _pings[peer]
		if hero != null and peer == multiplayer.get_unique_id() and Vector2(at.x - hero.global_position.x, at.z - hero.global_position.z).length() < ARRIVE_M:
			if not _arrived:
				_arrived = true
				remove_own()
			continue
		var beam: Node3D = _beams.get(peer)
		if camera == null or not is_instance_valid(beam):
			continue
		# Wider with distance, so it reads from the far shore and never blinds up close.
		var far: float = Vector2(camera.global_position.x - at.x, camera.global_position.z - at.z).length()
		var pillar: MeshInstance3D = beam.get_node("Beam") as MeshInstance3D
		var wide: float = clampf(far / 55.0, 1.0, 9.0)
		pillar.scale = Vector3(wide, 1.0, wide)
		pillar.material_override.set("shader_parameter/strength", clampf(far / 30.0, 0.15, 0.8))
		(beam.get_node("Label") as Label3D).text = "%s\n%d m" % [net.get_display_name(peer), int(far)]

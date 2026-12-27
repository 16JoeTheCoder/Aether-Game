class_name SkyDropPod
extends Node3D

## Called-in armory pod: falls for 1.2 s, flattens the landing zone, then refits the first hero who touches it.

const FALL_HEIGHT_M: float = 45.0
const FALL_TIME_S: float = 1.2
const PAD_LIFETIME_S: float = 90.0

var _peer_id: int = 1
var _target: Vector3 = Vector3.ZERO
var _tier: int = 1
var _model: Node3D
var _landed: bool = false
var _used: bool = false


func setup(peer_id: int, target_pos: Vector3, tier: int) -> void:
	_peer_id = peer_id
	_target = target_pos
	_tier = tier


func _ready() -> void:
	add_to_group("pickups")
	set_meta("zone_kind", "sky_drop_pod")
	var world: Node = get_tree().get_first_node_in_group("world_generator")
	if world != null and bool(world.call("is_generated")):
		_target.y = float(world.call("get_terrain_height_at", _target))
	global_position = _target
	_model = Identity.model("res://assets/models/custom/sky_drop_pod_lod0.glb", Vector3(1.6, 2.5, 1.6), Color(0.3, 0.4, 0.5))
	_model.position.y = FALL_HEIGHT_M
	add_child(_model)
	var tw: Tween = create_tween()
	tw.tween_property(_model, "position:y", 0.0, FALL_TIME_S).set_ease(Tween.EASE_IN).set_trans(Tween.TRANS_QUAD)
	tw.tween_callback(_land)


func _land() -> void:
	_landed = true
	var radius: float = GameConfig.num("building.sky_drop_impact_radius_m", 10.0)
	Fx.pulse(get_parent(), global_position + Vector3.UP * 0.3, radius, Color(1.0, 0.65, 0.3), 0.6)
	if NetProtocol.is_server_authority():
		var groups: Array[StringName] = [&"heroes", &"enemies", &"boss"]
		Fx.blast(get_tree(), groups, global_position, radius, GameConfig.num("building.sky_drop_impact_damage", 350.0), 40.0, _peer_id, "sky_drop_pod", true, true)
	var body: StaticBody3D = StaticBody3D.new()
	body.collision_layer = 2
	body.collision_mask = 0
	body.add_child(Fx.box_collider(Vector3(1.3, 2.4, 1.3), Vector3(0, 1.2, 0)))
	add_child(body)
	var halo: MeshInstance3D = Fx.mesh(Fx.ring(2.5, 0.12), Fx.glow(Color(0.4, 1.0, 0.75), 3.0))
	halo.position.y = 0.15
	add_child(halo)
	get_tree().create_timer(PAD_LIFETIME_S).timeout.connect(queue_free)


func _physics_process(_delta: float) -> void:
	if not _landed or _used:
		return
	var hero: Node3D = Fx.nearest(get_tree(), &"heroes", global_position, 2.7)
	if hero == null or bool(hero.call("is_eliminated")):
		return
	_used = true
	if int(hero.call("get_origin_tier")) < _tier:
		hero.call("set_origin_tier", _tier)
	hero.call("repair_full")
	Fx.pulse(get_parent(), global_position + Vector3.UP, 4.0, Color(0.4, 1.0, 0.75), 0.6)
	var tw: Tween = create_tween()
	tw.tween_interval(1.5)
	tw.tween_callback(queue_free)

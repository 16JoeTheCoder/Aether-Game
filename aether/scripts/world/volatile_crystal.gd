class_name VolatileCrystal
extends StaticBody3D

## Explosive crystal. Breaking one sets off its neighbours a moment later.

const CHUNK_ID: int = 9000
const COLOR: Color = Color(0.5, 0.75, 1.0)

var _index: int = 0
var _size: float = 1.0
var _broken: bool = false


func setup(index: int, size: float) -> void:
	_index = index
	_size = size


func _ready() -> void:
	collision_layer = 2
	collision_mask = 0
	add_to_group("destructible_props")
	add_to_group("damageable")
	set_meta("volatile_crystal", true)
	set_meta("chunk_id", CHUNK_ID)
	var model: Node3D = Identity.model("res://assets/models/custom/crystal_cluster_lod0.glb", Vector3(1.5, 1.8, 1.4), COLOR)
	model.scale = Vector3.ONE * _size
	add_child(model)
	add_child(Fx.box_collider(Vector3(1.3, 1.7, 1.2) * _size, Vector3(0, 0.85 * _size, 0)))
	GameEvents.prop_destroyed.connect(_on_prop_destroyed)


func apply_damage(payload: Dictionary) -> void:
	shatter(payload.get("impulse", Vector3.ZERO), global_position)


func shatter(impulse: Vector3, _origin: Vector3) -> void:
	if not _broken and NetProtocol.is_server_authority():
		NetProtocol.replicate_prop_destroy.rpc(CHUNK_ID, _index, global_position, impulse)


func _on_prop_destroyed(chunk_id: int, index: int, _at: Vector3, _impulse: Vector3) -> void:
	if chunk_id != CHUNK_ID or index != _index or _broken:
		return
	_broken = true
	collision_layer = 0
	var radius: float = GameConfig.num("world.hazards.crystal_chain_radius_m", 30.0)
	Fx.pulse(get_parent(), global_position + Vector3.UP, radius * 0.35, COLOR, 0.5, true)
	if NetProtocol.is_server_authority():
		var groups: Array[StringName] = [&"heroes", &"enemies", &"boss"]
		Fx.blast(get_tree(), groups, global_position, radius * 0.35, GameConfig.num("world.hazards.crystal_chain_damage", 180.0), 26.0, 0, "crystal_chain", false, true)
		get_tree().create_timer(0.14).timeout.connect(_chain.bind(radius))
	visible = false


func _chain(radius: float) -> void:
	for prop: Node3D in Fx.near(get_tree(), &"destructible_props", global_position, radius):
		if prop != self and prop.has_meta("volatile_crystal"):
			(prop as VolatileCrystal).shatter(Vector3.UP * 10.0, global_position)
	queue_free()

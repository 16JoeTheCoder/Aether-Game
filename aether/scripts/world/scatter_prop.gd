class_name ScatterProp
extends StaticBody3D

## Collision proxy for one instance of a DestructibleScatter chunk.

var _chunk: DestructibleScatter
var _index: int = 0


func setup(chunk: DestructibleScatter, index: int, size: Vector3) -> void:
	_chunk = chunk
	_index = index
	collision_layer = 2
	collision_mask = 0
	set_meta("chunk_id", chunk.chunk_id)
	add_to_group("destructible_props")
	add_to_group("damageable")
	add_child(Fx.box_collider(size, Vector3(0, size.y * 0.5, 0)))


func apply_damage(payload: Dictionary) -> void:
	shatter(payload.get("impulse", Vector3.ZERO), global_position)


func shatter(impulse: Vector3, _origin: Vector3) -> void:
	_chunk.destroy(_index, impulse)

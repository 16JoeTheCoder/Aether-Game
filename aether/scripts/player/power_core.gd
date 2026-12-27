class_name PowerCore
extends Area3D

## What is left of the suit after a full death. Its owner has to run back and touch it.

var _owner_peer: int = 1
var _model: Node3D


func setup(owner_peer: int) -> void:
	_owner_peer = owner_peer
	name = "PowerCore_%d" % owner_peer


func _ready() -> void:
	collision_layer = 64
	collision_mask = 4
	add_to_group("pickups")
	set_meta("pickup_kind", "power_core")
	set_meta("owner_peer", _owner_peer)
	add_child(Fx.sphere_collider(1.6, Vector3.UP))
	_model = Identity.model("res://assets/models/custom/power_core_lod0.glb", Vector3(0.5, 0.5, 0.5), Color(1.0, 0.6, 0.2))
	_model.scale = Vector3.ONE * 1.6
	_model.position.y = 1.0
	add_child(_model)
	var beam: MeshInstance3D = Fx.mesh(Fx.tube(0.25, 70.0), Fx.glow(Color(1.0, 0.6, 0.25), 3.0, 0.4))
	beam.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	beam.position.y = 35.0
	add_child(beam)
	body_entered.connect(_on_body_entered)


func _process(delta: float) -> void:
	_model.rotate_y(delta * 1.8)


func _on_body_entered(body: Node3D) -> void:
	if body is PetrelHero and (body as PetrelHero).get_peer_id() == _owner_peer:
		(body as PetrelHero).get_mortal_respawn().reclaim(self)

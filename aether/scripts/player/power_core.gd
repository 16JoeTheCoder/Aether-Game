class_name PowerCore
extends Area3D

## What is left of the suit after a full death. Its owner has to run back and touch it.

var _owner_peer: int = 1
var _model: Node3D
var _spire_mat: StandardMaterial3D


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
	# Ground-level beacon only: the sky stays clear (only the active boss beacon rises).
	var ring: MeshInstance3D = Fx.mesh(Fx.ring(1.6, 0.14), Fx.glow(Color(1.0, 0.6, 0.25), 3.0, 0.4))
	ring.name = "GroundRing"
	ring.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	ring.position.y = 0.2
	add_child(ring)
	_spire_mat = Fx.glow(Color(1.0, 0.6, 0.25), 2.2, 0.32)
	var spire: MeshInstance3D = Fx.mesh(Fx.tube(0.18, 2.2, 0.05), _spire_mat)
	spire.name = "PulseSpire"
	spire.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	spire.position.y = 1.1
	add_child(spire)
	body_entered.connect(_on_body_entered)


func _process(delta: float) -> void:
	_model.rotate_y(delta * 1.8)
	if _spire_mat != null:
		_spire_mat.emission_energy_multiplier = 2.2 + 0.7 * (0.5 + 0.5 * sin(Time.get_ticks_msec() * 0.004))


func _on_body_entered(body: Node3D) -> void:
	if body is PetrelHero and (body as PetrelHero).get_peer_id() == _owner_peer:
		(body as PetrelHero).get_mortal_respawn().reclaim(self)

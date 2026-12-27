class_name SuperChargeCore
extends RigidBody3D

## Falls out of a broken titan plate. Touch it to be super-charged, or hurl it back to cut off a roar.

const HURL_WINDOW_MS: int = 5000

var _plate_id: int = 0
var _left: float = 20.0
var _model: Node3D


func setup(plate_id: int) -> void:
	_plate_id = plate_id
	name = "SuperChargeCore_%d" % plate_id


func _ready() -> void:
	_left = GameConfig.num("boss_colossus.super_charge_decay_s", 20.0)
	collision_layer = 0
	collision_mask = 1 | 2
	mass = 8.0
	add_to_group("pickups")
	add_to_group("tractorable")
	set_meta("aim_height", 0.0)
	set_meta("pickup_kind", "super_charge_core")
	set_meta("plate_id", _plate_id)
	add_child(Fx.sphere_collider(0.7))
	Fx.smooth(self)
	var touch: Area3D = Area3D.new()
	touch.collision_layer = 64
	touch.collision_mask = 0
	touch.set_meta("pickup_kind", "super_charge_core")
	touch.set_meta("plate_id", _plate_id)
	touch.add_child(Fx.sphere_collider(1.8))
	add_child(touch)
	_model = Identity.model("res://assets/models/custom/super_charge_core_lod0.glb", Vector3.ONE, Color(1.0, 0.7, 0.2))
	_model.scale = Vector3.ONE * 1.8
	add_child(_model)
	SurfaceKit.dress_prop(_model)
	var light: OmniLight3D = OmniLight3D.new()
	light.light_color = Color(1.0, 0.6, 0.2)
	light.light_energy = 5.0
	light.omni_range = 14.0
	add_child(light)
	add_child(Fx.trail(Color(1.0, 0.6, 0.2, 0.7), 0.7, 0.6))


func _physics_process(delta: float) -> void:
	_model.rotate_y(delta * 3.0)
	_left -= delta
	if _left < 5.0:
		_model.visible = fmod(_left, 0.4) > 0.15
	if _left <= 0.0:
		queue_free()
		return
	if NetProtocol.is_server_authority() and Time.get_ticks_msec() - int(get_meta("hurled_at", -HURL_WINDOW_MS)) < HURL_WINDOW_MS:
		for node: Node in get_tree().get_nodes_in_group("boss"):
			if (node as BossBase).touches(global_position, 3.0):
				(node as BossBase).receive_hurled_core(self)
				return

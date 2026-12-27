class_name PrismCore
extends RigidBody3D

## Arcane Prism Core, the heart of a broken ward. Shoot through it, or carry it: either way every beam, bolt and taser
## leaves three ways.

var _left: float = 10.0
var _model: Node3D


func setup(id: int) -> void:
	name = "PrismCore_%d" % id


func _ready() -> void:
	_left = GameConfig.num("boss_rift_archon.prism_core_s", 10.0)
	collision_layer = 0
	collision_mask = 1 | 2
	mass = 6.0
	gravity_scale = 0.5
	add_to_group("prism_cores")
	add_to_group("pickups")
	add_to_group("tractorable")
	set_meta("aim_height", 0.0)
	set_meta("pickup_kind", "prism_core")
	add_child(Fx.sphere_collider(0.8))
	Fx.smooth(self)
	_model = Identity.model(BossBase.SHARED + "prism_obelisk_shield_lod0.glb", Vector3.ONE, Color(0.7, 0.5, 1.0))
	_model.scale = Vector3.ONE * 0.7
	_model.position.y = -0.84
	var pivot: Node3D = Node3D.new()
	pivot.add_child(_model)
	add_child(pivot)
	_model = pivot
	var light: OmniLight3D = OmniLight3D.new()
	light.light_color = Color(0.75, 0.5, 1.0)
	light.light_energy = 5.0
	light.omni_range = 12.0
	add_child(light)
	add_child(Fx.trail(Color(0.7, 0.5, 1.0, 0.7), 0.5, 0.5))


func _physics_process(delta: float) -> void:
	_model.rotate_y(delta * 2.5)
	_left -= delta
	if _left < 3.0:
		_model.visible = fmod(_left, 0.4) > 0.15
	if _left <= 0.0:
		queue_free()
		return
	for hero: Node3D in Fx.near(get_tree(), &"heroes", global_position - Vector3.UP, 2.6):
		if (hero as PetrelHero).is_local() and (hero as PetrelHero).is_armored():
			take(hero as PetrelHero)
			return


func take(hero: PetrelHero) -> void:
	hero.get_combat().take_prism(GameConfig.num("boss_rift_archon.prism_split_s", 12.0))
	_rpc_taken.rpc()


@rpc("any_peer", "call_local", "reliable")
func _rpc_taken() -> void:
	Fx.pulse(get_parent(), global_position, 3.0, Color(0.75, 0.5, 1.0), 0.4, true)
	queue_free()

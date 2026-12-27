class_name StormBoulder
extends RigidBody3D

## A lump of island wrapped in lightning. Bursts on the first thing it meets. Only the thrower's copy deals damage.

const LIFE_S: float = 5.0
const BLAST_M: float = 5.5

var _thrower: PetrelHero
var _damage: float = 150.0
var _age: float = 0.0
var _spark: float = 0.0


func setup(thrower: PetrelHero, damage: float) -> void:
	_thrower = thrower
	_damage = damage


func _ready() -> void:
	add_to_group("hero_projectiles")
	collision_layer = 16
	collision_mask = 1 | 2 | 8
	mass = 200.0
	continuous_cd = true
	contact_monitor = true
	max_contacts_reported = 2
	add_child(Fx.sphere_collider(0.9))
	Fx.smooth(self)
	var shape: SphereMesh = Fx.ball(1.0)
	shape.radial_segments = 7
	shape.rings = 4
	add_child(Fx.mesh(shape, Fx.stone(Color(0.36, 0.34, 0.33), 0.2, Vector2(0.7, 0.5))))
	add_child(Fx.trail(Color(0.45, 0.85, 1.0, 0.8), 0.7, 0.35))
	angular_velocity = Vector3(6, 2, 3)
	body_entered.connect(func(_other: Node) -> void: _burst())


func _physics_process(delta: float) -> void:
	_age += delta
	_spark -= delta
	if _spark <= 0.0:
		_spark = 0.12
		var foe: Node3D = Fx.nearest(get_tree(), &"enemies", global_position, 7.0)
		if foe != null:
			VfxManager.lightning(global_position, Fx.center(foe))
	if _age > LIFE_S or not is_instance_valid(_thrower):
		queue_free()


func _burst() -> void:
	if is_queued_for_deletion() or not is_instance_valid(_thrower):
		return
	queue_free()
	VfxManager.dust(global_position, BLAST_M)
	VfxManager.explosion(global_position, 3.0)
	VfxManager.shake_at(global_position, 0.6, 60.0)
	VfxManager.lightning(global_position + Vector3.UP * 30.0, global_position)
	if _thrower.is_local():
		var foes: Array[StringName] = [&"enemies", &"boss", &"mirror_prisms"]
		Fx.blast(get_tree(), foes, global_position - Vector3.UP, BLAST_M, _damage, 32.0, _thrower.get_peer_id(), "storm_boulder")

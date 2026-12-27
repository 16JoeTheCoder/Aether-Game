class_name SkeinMine
extends Node3D

## Trip mine: when something steps close it ropes the two nearest foes together and slams them into each other.
## Every peer sees it, only its owner's copy does anything.

const ARM_S: float = 0.5
const LIFE_S: float = 45.0

var _owner_hero: PetrelHero
var _age: float = 0.0
var _core: MeshInstance3D


func setup(hero: PetrelHero) -> void:
	_owner_hero = hero


func _ready() -> void:
	add_to_group("skein_mines")
	var line: StandardMaterial3D = Fx.matte(Color(0.9, 0.94, 0.97), 0.6)
	for i: int in 3:
		var band: MeshInstance3D = Fx.mesh(Fx.ring(0.34 - i * 0.09, 0.025), line)
		band.position.y = 0.04 + i * 0.03
		add_child(band)
	for i: int in 4:
		var spoke: MeshInstance3D = Fx.mesh(Fx.box(Vector3(0.03, 0.03, 0.72)), line)
		spoke.position.y = 0.05
		spoke.rotation.y = i * PI * 0.25
		add_child(spoke)
	_core = Fx.mesh(Fx.ball(0.09), Fx.glow(Color(1.0, 0.35, 0.3), 4.0))
	_core.position.y = 0.14
	add_child(_core)


func _physics_process(delta: float) -> void:
	_age += delta
	_core.scale = Vector3.ONE * (1.0 + 0.3 * sin(_age * 9.0))
	if not is_instance_valid(_owner_hero) or _age > LIFE_S:
		queue_free()
	elif _age > ARM_S and _owner_hero.is_local() and Fx.nearest(get_tree(), &"enemies", global_position, GameConfig.num("hero_skein.mine_reach_m", 5.0)) != null:
		(_owner_hero.get_combat() as SkeinCombat).spring_mine(self)

class_name PlateDebris
extends Node3D

## Armour that comes off: a fixed pool of physical chunks, and the cracks a plate shows before it goes.
## Picture only. Every peer sees its own chunks; the scatter is seeded by the place, so they look alike.

const ROLES: Array[String] = ["generated.gore_dismember.ragdoll_armor_chunk", "generated.gore_dismember.ragdoll_helmet_cracked",
	"generated.gore_dismember.ragdoll_boot_chunk", "generated.gore_dismember.ragdoll_trophy_hand",
	"generated.gore_dismember.ragdoll_stump_cap", "generated.gore_dismember.ragdoll_limb_arm",
	"generated.gore_dismember.ragdoll_limb_leg", "generated.gore_dismember.ragdoll_limb_head",
	"generated.hero_cores_plates.boss_break_plate_a", "generated.hero_cores_plates.boss_break_plate_b",
	"generated.hero_cores_plates.boss_break_plate_c", "generated.colossus_plates.boss_armor_plate_a",
	"generated.colossus_plates.boss_armor_plate_b", "generated.colossus_plates.boss_armor_plate_c"]
const CRACK_SHADER: String = "res://assets/shaders/plate_crack.gdshader"

static var _instance: PlateDebris
static var _crack: ShaderMaterial

var _bodies: Array[RigidBody3D] = []
var _meshes: Array[MeshInstance3D] = []
var _left: PackedFloat32Array = PackedFloat32Array()
var _rang: Array[bool] = []
var _stock: Array[Mesh] = []
var _next: int = 0
## chunk -> who threw it; only on the thrower's own machine, which decides what it bonks.
var _thrown: Dictionary = {}


func _enter_tree() -> void:
	_instance = self


func _exit_tree() -> void:
	if _instance == self:
		_instance = null


func _ready() -> void:
	name = "PlateDebris"
	for role: String in ROLES:
		var path: String = AssetResolver.get_path_for_role(role)
		if not ResourceLoader.exists(path):
			continue
		var model: Node3D = (load(path) as PackedScene).instantiate() as Node3D
		ArtStyle.dress(model)
		var found: MeshInstance3D = _first_mesh(model)
		if found != null:
			# The look is kept on the mesh, so a chunk needs only the mesh.
			var mesh: Mesh = found.mesh.duplicate() as Mesh
			for i: int in mesh.get_surface_count():
				mesh.surface_set_material(i, found.get_active_material(i))
			_stock.append(mesh)
		model.free()
	if _stock.is_empty():
		_stock.append(Fx.box(Vector3(1.0, 0.25, 0.8)))
	var count: int = int(GameConfig.list("feel.plates.pool")[Quality.get_level()])
	_left.resize(count)
	for i: int in count:
		var body: RigidBody3D = RigidBody3D.new()
		body.collision_layer = 0
		body.collision_mask = 1
		body.mass = 40.0
		body.contact_monitor = true
		body.max_contacts_reported = 1
		body.freeze = true
		body.visible = false
		var shape: CollisionShape3D = CollisionShape3D.new()
		shape.shape = BoxShape3D.new()
		body.add_child(shape)
		var mesh: MeshInstance3D = MeshInstance3D.new()
		mesh.mesh = _stock[i % _stock.size()]
		body.add_child(mesh)
		body.position = Vector3(0, -200, 0)
		add_child(body)
		body.body_entered.connect(_on_hit.bind(i))
		_bodies.append(body)
		_meshes.append(mesh)
		_rang.append(true)


## `model` lends its first mesh (null picks a plate from the generated stock). `size` is the box of the chunk.
static func drop(model: Node3D, at: Transform3D, velocity: Vector3, spin: Vector3, size: Vector3) -> void:
	if is_instance_valid(_instance) and not _instance._bodies.is_empty():
		_instance._drop(model, at, velocity, spin, size)


## A chunk lying within reach, or INF.
static func lying_near(at: Vector3, reach: float) -> Vector3:
	var i: int = _instance._nearest(at, reach) if is_instance_valid(_instance) else -1
	return _instance._bodies[i].global_position if i >= 0 else Vector3.INF


## Every machine throws the chunk it sees nearest to `at`. `bonks` on the thrower's machine only.
static func toss(at: Vector3, velocity: Vector3, thrower: int, bonks: bool) -> void:
	if not is_instance_valid(_instance):
		return
	var i: int = _instance._nearest(at, 6.0)
	if i < 0:
		return
	var body: RigidBody3D = _instance._bodies[i]
	body.global_position += Vector3.UP * 1.2
	body.linear_velocity = velocity
	body.angular_velocity = Vector3(14, 3, 0)
	_instance._left[i] = maxf(_instance._left[i], 5.0)
	_instance._rang[i] = false
	if bonks:
		_instance._thrown[i] = thrower


func _nearest(at: Vector3, reach: float) -> int:
	var best: int = -1
	for i: int in _bodies.size():
		var away: float = _bodies[i].global_position.distance_to(at)
		if _left[i] > 0.0 and away < reach:
			reach = away
			best = i
	return best


## One point of damage. It is the thought that counts.
func _bonk(i: int) -> void:
	var at: Vector3 = _bodies[i].global_position
	for group: StringName in [&"enemies", &"boss"]:
		for foe: Node3D in Fx.near(get_tree(), group, at, 14.0 if group == &"boss" else 1.8):
			if foe is BossBase and not (foe as BossBase).touches(at, 0.6):
				continue
			PhysicsImpactBus.impact(foe, int(_thrown[i]), 1.0, "plate_bonk", Vector3.ZERO, at)
			CookedLedger.shout("BONK", at + Vector3.UP, 0.9)
			VfxManager.sound("hit_metal", at)
			_bodies[i].linear_velocity = -_bodies[i].linear_velocity * 0.3 + Vector3.UP * 4.0
			_thrown.erase(i)
			return


static func active_count() -> int:
	var n: int = 0
	if is_instance_valid(_instance):
		for left: float in _instance._left:
			n += int(left > 0.0)
	return n


static func pool_size() -> int:
	return _instance._bodies.size() if is_instance_valid(_instance) else 0


func _drop(model: Node3D, at: Transform3D, velocity: Vector3, spin: Vector3, size: Vector3) -> void:
	var i: int = _next
	_next = (_next + 1) % _bodies.size()
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash(Vector3i(at.origin * 2.0))
	var lent: MeshInstance3D = _first_mesh(model) if model != null else null
	var mesh: MeshInstance3D = _meshes[i]
	mesh.mesh = lent.mesh if lent != null else _stock[rng.randi() % _stock.size()]
	mesh.material_override = lent.material_override if lent != null else null
	var box: AABB = mesh.mesh.get_aabb()
	var fit: float = maxf(size.x, maxf(size.y, size.z)) / maxf(0.01, box.get_longest_axis_size())
	mesh.scale = Vector3.ONE * fit
	mesh.position = -box.get_center() * fit
	var body: RigidBody3D = _bodies[i]
	((body.get_child(0) as CollisionShape3D).shape as BoxShape3D).size = size.max(Vector3.ONE * 0.1)
	body.global_transform = at.orthonormalized()
	body.reset_physics_interpolation()
	body.visible = true
	body.freeze = false
	body.linear_velocity = velocity + Vector3(rng.randf_range(-2, 2), rng.randf_range(0, 2), rng.randf_range(-2, 2))
	body.angular_velocity = spin + Vector3(rng.randf_range(-3, 3), rng.randf_range(-3, 3), rng.randf_range(-3, 3))
	_left[i] = GameConfig.num("feel.plates.life_s", 14.0)
	_thrown.erase(i)
	_rang[i] = false


func _on_hit(_other: Node, i: int) -> void:
	if _rang[i]:
		return
	_rang[i] = true
	var at: Vector3 = _bodies[i].global_position
	VfxManager.sound("hit_metal", at)
	VfxManager.dust(at, 1.2)


func _physics_process(delta: float) -> void:
	for i: int in _bodies.size():
		if _left[i] <= 0.0:
			continue
		_left[i] -= delta
		if _thrown.has(i):
			_bonk(i)
		if _left[i] <= 0.0 or _bodies[i].global_position.y < -30.0:
			_left[i] = 0.0
			_thrown.erase(i)
			_bodies[i].freeze = true
			_bodies[i].visible = false
			_bodies[i].global_position = Vector3(0, -200, 0)


static func _first_mesh(root: Node) -> MeshInstance3D:
	if root is MeshInstance3D and (root as MeshInstance3D).mesh != null:
		return root as MeshInstance3D
	for child: Node in root.get_children():
		var found: MeshInstance3D = _first_mesh(child)
		if found != null:
			return found
	return null


## Lays the crack skin over every mesh of a plate. Call once, when its owner is built.
static func prepare_cracks(plate: Node3D) -> void:
	if plate == null or NetManager.is_dedicated() or plate.has_meta("cracks"):
		return
	if _crack == null:
		_crack = ShaderMaterial.new()
		_crack.shader = load(CRACK_SHADER) as Shader
	var skins: Array[MeshInstance3D] = []
	for found: Node in plate.find_children("*", "MeshInstance3D", true, false) + ([plate] if plate is MeshInstance3D else []):
		var mi: MeshInstance3D = found as MeshInstance3D
		var skin: MeshInstance3D = MeshInstance3D.new()
		skin.name = "Cracks"
		skin.mesh = mi.mesh
		skin.skin = mi.skin
		skin.material_override = _crack
		skin.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		if not mi.skeleton.is_empty():
			skin.skeleton = NodePath("../" + String(mi.skeleton))
		mi.add_child(skin)
		skin.set_instance_shader_parameter("grain", 5.0 / maxf(0.01, mi.mesh.get_aabb().get_longest_axis_size()))
		skins.append(skin)
	plate.set_meta("cracks", skins)


## `damage` 0 (whole) to 1 (about to break).
static func show_damage(plate: Node3D, damage: float) -> void:
	if plate == null or not plate.has_meta("cracks"):
		return
	for skin: MeshInstance3D in plate.get_meta("cracks"):
		skin.set_instance_shader_parameter("damage", clampf(damage, 0.0, 1.0))

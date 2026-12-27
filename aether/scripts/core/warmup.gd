class_name Warmup
extends Node3D

## Loads what the first fight needs while the world is still being built: creatures with their clips and gear, titans,
## and the effect scenes. Everything is drawn once below the ground, so no pipeline is compiled in the middle of a jump.

static var _kept: Array[Resource] = []

var _frames: int = 0


static func release() -> void:
	_kept.clear()


func _ready() -> void:
	name = "Warmup"
	if not _kept.is_empty():
		queue_free()
		return
	var species: Array[String] = []
	for biome: String in EnemyBase.BIOME_KEYS:
		for path: String in AssetResolver.get_paths_for_role("mobs." + biome):
			if not species.has(path):
				species.append(path)
	for path: String in species:
		var body: Node3D = _place(path)
		if body != null:
			CreatureAnims.attach(body, path.get_file(), EnemyBase.CLIPS)
		_place("res://assets/models/raider_gear/%s_gear_lod0.glb" % path.get_file().get_basename())
	for kit: BossKitResource in Roster.boss_kits():
		_place(kit.model_path)
		_kept.append(load(kit.boss_scene_path))
	for part: String in ["storm_hammer", "storm_axe", "prism_obelisk_shield", "rift_crystal_cluster", "glowing_armor_plate"]:
		_place(BossBase.SHARED + part + "_lod0.glb")


func _place(path: String) -> Node3D:
	if path.is_empty() or not ResourceLoader.exists(path):
		return null
	var scene: PackedScene = load(path) as PackedScene
	if scene == null:
		return null
	_kept.append(scene)
	var model: Node3D = scene.instantiate() as Node3D
	add_child(model)
	return model


## Three drawn frames in front of the camera are enough.
func _process(_delta: float) -> void:
	var camera: Camera3D = get_viewport().get_camera_3d()
	if camera != null:
		global_position = camera.global_position - camera.global_basis.z * 14.0 + Vector3.DOWN * 9.0
	_frames += 1
	if _frames == 2:
		VfxManager.explosion(global_position, 2.0)
		VfxManager.spark(global_position, Vector3.UP, Color.WHITE, 4)
	elif _frames > 4:
		queue_free()

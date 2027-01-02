class_name Warmup
extends Node3D

## Loads what the first fight needs while the world is still being built: creatures with their clips and gear, titans,
## and the effect scenes. Everything is drawn once below the ground, so no pipeline is compiled in the middle of a jump.

static var _kept: Array[Resource] = []

var _frames: int = 0
## The wake of Tempest's hammer. A trail is only drawn while it moves.
var _ribbon: Trail3D
var _petrel: PetrelFx


static func release() -> void:
	_kept.clear()


func _ready() -> void:
	name = "Warmup"
	if not _kept.is_empty():
		set_process(false)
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
	for id: String in EnemyBase.roamer_ids():
		_place(str(EnemyBase.species_spec(id)["model"]))
	for skin: String in ["Imp_BaseColor_2", "Imp_BaseColor_3", "Puglin_BaseColor_2", "Puglin_BaseColor_3"]:
		var path: String = EnemyBase.SKIN_DIR + "T_%s.png" % skin
		if ResourceLoader.exists(path):
			_kept.append(load(path))
	for kit: BossKitResource in Roster.boss_kits():
		_stand_in(load(kit.boss_scene_path) as PackedScene)
	for part: String in ["storm_hammer", "storm_axe", "prism_obelisk_shield", "rift_crystal_cluster", "glowing_armor_plate"]:
		_place(BossBase.SHARED + part + "_lod0.glb")
	# Pass 7-8 warmup: mutated beasts, dwarf ally (plus UAL idle/sleep clip bake to avoid outpost reclaim hitch), structure collapse, and audio streams.
	for role: String in [
		"creatures.wolf_mutated.model",
		"creatures.bull_mutated_s1.model",
		"creatures.fox_mutated_s1.model",
		"creatures.husky_mutated_s1.model",
		"creatures.stag_mutated_s1.model",
		"dwarves.dwarf_miner",
		"dwarves.dwarf_guard",
		"structures.house_01.intact",
		"structures.house_01.damaged",
		"structures.house_01.destroyed",
	]:
		var placed: Node3D = _place(AssetResolver.get_path_for_role(role))
		if placed != null and role.begins_with("dwarves."):
			DwarfAlly.warmup_library(placed)
	for sfx_key: String in ["structure_collapse_burst_01", "structure_collapse_rumble_01", "structure_debris_01", "structure_damage_01", "structure_build_complete", "structure_repair"]:
		var st: AudioStream = AssetResolver.load_audio(sfx_key)
		if st != null:
			_kept.append(st)
	# Tempest: every thunder sound, and his helmet, which first shows in the middle of a fight.
	for cue: String in ["thunder_crack", "thunder_rumble", "arc", "hammer_hit", "hammer_whoosh", "hammer_throw", "hammer_catch", "stone_crumble", "odin_charge", "odin_boom", "helmet_on", "helmet_off", "odin_loop"]:
		for path: String in AssetResolver.get_paths_for_role("audio.tempest_" + cue):
			if ResourceLoader.exists(path):
				_kept.append(load(path))
	# Skein: all her sounds, the limbs that come out in a fight and the silk of her sail. The spires stand in the world.
	for cue: String in SkeinAudio.FALLBACK_DB:
		for path: String in AssetResolver.get_paths_for_role("audio.skein_" + cue):
			if ResourceLoader.exists(path):
				_kept.append(load(path))
	for part: String in ["loom_limb", "back_mount"]:
		_place("res://assets/models/web_slinger/%s_lod0.glb" % part)
	var silk: ShaderMaterial = ShaderMaterial.new()
	silk.shader = load(SkeinSail.SHADER) as Shader
	_kept.append(silk)
	add_child(Fx.mesh(Fx.box(Vector3.ONE), silk))
	_ribbon = StormHammer.wake()
	add_child(_ribbon)
	# Warm up unified feel spec, grit tunables, hero card metadata, Petrel FX meshes, and active-boss beacon shader.
	HitFeel.tier_for("repulsor", 20.0)
	GritConfig.reload_data()
	if ResourceLoader.exists("res://assets/shaders/ping_beam.gdshader"):
		var bmat: ShaderMaterial = ShaderMaterial.new()
		bmat.shader = load("res://assets/shaders/ping_beam.gdshader") as Shader
		bmat.set_shader_parameter("tint", Color(1.0, 0.14, 0.1))
		var bmesh: MeshInstance3D = Fx.mesh(Fx.tube(0.2, 1.0), bmat)
		bmesh.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(bmesh)
	# Petrel: his sounds, the ring and the hatches, a missile, and every light he can make.
	for cue: String in PetrelFx.CUES:
		for path: String in AssetResolver.get_paths_for_role("audio.petrel_" + cue):
			if ResourceLoader.exists(path):
				_kept.append(load(path))
	for part: String in ["unibooster", "hatch", "refocuser"]:
		_place("res://assets/models/petrel/petrel_%s_lod0.glb" % part)
	_petrel = PetrelFx.new()
	add_child(_petrel)
	var shell: PetrelMissile = PetrelMissile.new()
	shell.process_mode = Node.PROCESS_MODE_DISABLED
	add_child(shell)
	shell.remove_from_group("hero_projectiles")
	if ResourceLoader.exists("res://scripts/ui/icon_kit.gd"):
		var ik: Script = load("res://scripts/ui/icon_kit.gd") as Script
		if ik != null:
			ik.call("load_hero_cards")


## The whole titan, dressed and lit as in the fight: the bare model would leave its overlay, halo and light uncompiled.
## It takes no part in anything.
func _stand_in(scene: PackedScene) -> void:
	_kept.append(scene)
	var boss: BossBase = scene.instantiate() as BossBase
	boss.process_mode = Node.PROCESS_MODE_DISABLED
	add_child(boss)
	for node: Node in [boss] + boss.find_children("*", "", true, false):
		for group: StringName in node.get_groups():
			if not String(group).begins_with("_"):
				node.remove_from_group(group)
		if node is CollisionObject3D:
			(node as CollisionObject3D).collision_layer = 0


func _place(path: String) -> Node3D:
	if path.is_empty() or not ResourceLoader.exists(path):
		return null
	var scene: PackedScene = load(path) as PackedScene
	if scene == null:
		return null
	_kept.append(scene)
	var model: Node3D = scene.instantiate() as Node3D
	ArtStyle.dress(model)
	add_child(model)
	return model


## Three drawn frames in front of the camera are enough.
func _process(_delta: float) -> void:
	var camera: Camera3D = get_viewport().get_camera_3d()
	if camera != null:
		global_position = camera.global_position - camera.global_basis.z * 14.0 + Vector3.DOWN * 9.0
	_frames += 1
	_ribbon.position = Vector3(1.5 * _frames, 1.0, 0.0)
	if _frames == 2:
		VfxManager.explosion(global_position, 2.0)
		VfxManager.warm(global_position)
		VfxManager.warm_finisher(global_position)
		StormFx.warm(self)
		_petrel.show_all(global_position)
		VfxManager.spark(global_position, Vector3.UP, Color.WHITE, 4)
		for surface: String in HitFeel.SURFACE_COLORS:
			VfxManager.debris(global_position, Vector3.UP, surface, 4, 8)
	elif _frames > 4:
		queue_free()

class_name EnemyBase
extends CharacterBody3D

## Every regular monster. The host runs the AI and damage; other peers replay positions and clips.

enum Mode { SPAWN, CHASE, WINDUP, RECOVER, STAGGER, RAGDOLL, DEAD }

const GRAVITY: float = 26.0
const CLIPS: Array[String] = ["Idle", "Walk", "Sprint", "Zombie_Walk_Fwd", "Zombie_Scratch", "Sword_Attack", "Sword_Heavy_Combo", "Hit_Chest", "Death01", "Swim_Idle", "NinjaJump_Idle", "Hit_Knockback", "Idle_Shield", "Spell_Simple_Shoot", "Jog_Fwd", "Zombie_Idle", "Hit_Head", "LayToIdle", "Melee_Hook", "Melee_Hook_Rec", "Sword_Regular_A", "Sword_Regular_A_Rec", "Sword_Regular_B", "Sword_Regular_B_Rec", "Sword_Regular_C"]
const BIOME_KEYS: Array[String] = ["SUNLIT_WILDS", "SUNLIT_WILDS", "BASALT_CANYONS", "CRYSTAL_HIGHLANDS", "ASH_RIFT"]
const RIM: Array[Color] = [Color(1, 0.8, 0.4), Color(1.0, 0.8, 0.35), Color(1.0, 0.45, 0.15), Color(0.45, 0.7, 1.0), Color(1.0, 0.2, 0.1)]
## gimmick -> [hp, speed, melee damage, model scale, aggro, display name]
## Feel Pass Stage 3: fewer concurrent mobs, each tougher with more presence, small enemies deal far less damage.
const STATS: Array[Array] = [
	[185.0, 6.8, 8.5, 1.05, 52.0, "Riftling"],
	[45.0, 9.2, 16.0, 0.65, 55.0, "Bile Tick"],
	[220.0, 11.5, 8.0, 0.95, 65.0, "Hook Harpy"],
	[400.0, 5.4, 14.0, 1.05, 58.0, "Mirror Sentinel"],
	[1150.0, 4.5, 34.0, 1.75, 50.0, "Rift Leech"],
	[1450.0, 5.0, 30.0, 1.38, 300.0, "Siege Breacher"],
	[420.0, 16.0, 16.0, 0.85, 130.0, "Void Hunter"],
]
## Attack clips and the seconds into each at which the blow lands (tools/clip_probe.gd). Picture only: the host's
## wind-up timer says when the blow is dealt, and the clip is retimed to meet it.
const SWINGS: Dictionary = {"Sword_Attack": 0.38, "Zombie_Scratch": 0.57, "Melee_Hook": 0.25, "Sword_Regular_A": 0.25, "Sword_Regular_B": 0.27}
const BIG_SWINGS: Dictionary = {"Sword_Heavy_Combo": 0.38, "Sword_Regular_C": 0.65}
## Beast species -> [contact in the "charge" clip, ground speed of "stalk", of "run"], at model scale 1.
const BEASTS: Dictionary = {"wolf_mutated": [0.3, 1.3, 5.0], "bull_mutated": [0.52, 1.1, 3.5], "fox_mutated": [0.3, 0.9, 3.2],
	"husky_mutated": [0.3, 1.1, 3.2], "stag_mutated": [0.42, 1.2, 5.0]}
const BEAST_KNOCKDOWN_HIT_S: float = 0.25
## Ground speed of the library gaits on a body whose hips are UAL_HIP_M high.
const STRIDES: Dictionary = {"Walk": 1.0, "Jog_Fwd": 5.3, "Sprint": 8.1, "Zombie_Walk_Fwd": 0.9}
const UAL_HIP_M: float = 0.92
const BEAST_DB_PATH: String = "res://data/beast_dismember.json"
## Roaming species on their own rigs; merged into the same species table, without parts.
const ROAMERS_PATH: String = "res://data/beasts.json"
## A beast's `_size` of 1 stands for a body this tall, so reach, push and gore scale alike for every species.
const BEAST_BODY_M: float = 1.35
const SKIN_DIR: String = "res://assets/packs/mobs/variants/"
const BIOME_BEASTS: Array[Array] = [
	["wolf_mutated", "fox_mutated", "stag_mutated", "husky_mutated"],
	["wolf_mutated", "fox_mutated", "stag_mutated", "husky_mutated"],
	["bull_mutated", "wolf_mutated"],
	["stag_mutated", "husky_mutated", "wolf_mutated"],
	["wolf_mutated", "bull_mutated", "stag_mutated", "fox_mutated", "husky_mutated"],
]

static var _beast_db: Dictionary = {}
static var _beast_db_loaded: bool = false
static var _beast_picks: Dictionary = {}
static var _elite_skins: Dictionary = {}

## Part of a raid: goes for buildings before heroes. Host only.
var raiding: bool = false
var net_id: int = 0

var _biome: int = GameTypes.BiomeType.SUNLIT_WILDS
var _gimmick: int = GameTypes.EnemyGimmickType.STANDARD
var _elite: bool = false
var _scale_mult: float = 1.0
var _beast_species: String = ""
var _beast_stage: int = 1
var _dismember_mod: DismemberModifier
var _part_hp: Dictionary = {}
var _severed: Dictionary = {}
var _cripple_state: int = 0  # 0 normal, 1 limp, 2 crawl
var _bleed_dps: float = 0.0
var _howled: bool = false
## Temper of a grazer: left alone it wanders; hit or crowded, it fights until this moment.
var _grazer: bool = false
var _angry_until_ms: int = 0
var _roam: Vector3 = Vector3.ZERO
var _roam_left: float = 0.0
var _pounce_cd: float = 2.5
var _far_lod: bool = false
var _lod_clock: float = 0.0
var _size: float = 1.5
var _hp: float = 100.0
var _max_hp: float = 100.0
var _mode: int = Mode.SPAWN
var _mode_left: float = 0.6
var _target: Node3D
var _attack_cd: float = 1.0
var _special_cd: float = 3.0
var _think: float = 0.0
var _stasis_until_ms: int = 0
var _snare_until_ms: int = 0
var _conduct_until_ms: int = 0
var _snares: int = 0
var _wrap: Node3D
var _charged: bool = false
var _damage_mult: float = 1.0
var _speed_mult: float = 1.0
var _aggro_mult: float = 1.0
var _tether_victim: Node3D
var _tether_damage: float = 0.0
var _shred_mult: float = 0.0
var _shred_left: float = 0.0
var _last_source: int = 0
var _last_tag: String = ""
var _hit_react_idx: int = 0
var _strafe: float = 1.0
var _remote_pos: Vector3 = Vector3.INF
var _remote_yaw: float = 0.0

# Picture only.
var _stride_ratio: float = 1.0
var _ground_speed: float = 0.0
var _last_at: Vector3 = Vector3.INF
var _gait: String = ""
var _act_left: float = 0.0
var _act_t: float = 0.0
var _act_hit: float = 0.0
var _act_windup: float = 0.0
var _swings: int = 0

var _visual: Node3D
var _player: AnimationPlayer
var _rim: ShaderMaterial
var _flash: float = 0.0
var _shape: CollisionShape3D
var _shield: Node3D
var _tether_mesh: MeshInstance3D
var _wings: Array[Node3D] = []
var _swell: float = 0.0
## Raised by the Rift-Archon: shambles up and explodes.
var _undead: bool = false


func setup(biome: int, gimmick: int, elite: bool, scale_mult: float, beast_species: String = "", beast_stage: int = 1) -> void:
	_biome = biome
	_gimmick = gimmick
	_elite = elite
	_scale_mult = scale_mult
	_beast_species = beast_species
	_beast_stage = clampi(beast_stage, 1, 3)


static func _load_beast_db() -> Dictionary:
	if not _beast_db_loaded:
		_beast_db_loaded = true
		var species: Dictionary = {}
		for path: String in [BEAST_DB_PATH, ROAMERS_PATH]:
			if FileAccess.file_exists(path):
				var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
				if parsed is Dictionary:
					species.merge((parsed as Dictionary).get("species", {}) as Dictionary)
		_beast_db = {"species": species}
	return _beast_db


static func uses_model(asset_id: String) -> bool:
	return JSON.stringify(_load_beast_db()["species"]).contains("/%s/" % asset_id)


static func roamer_ids() -> Array[String]:
	var out: Array[String] = []
	var species: Dictionary = _load_beast_db()["species"]
	for id: String in species:
		if (species[id] as Dictionary).has("native_m"):
			out.append(id)
	return out


static func species_spec(id: String) -> Dictionary:
	return (_load_beast_db()["species"] as Dictionary).get(id, {}) as Dictionary


static func is_grazer_species(id: String) -> bool:
	return str(species_spec(id).get("temper", "")) == "grazer"


## Weighted by biome: the five mutated beasts and every roamer that lives there.
static func pick_beast_species(biome: int, seed_id: int, hunters_only: bool = false) -> String:
	biome = clampi(biome, 0, BIOME_BEASTS.size() - 1)
	var key: int = biome * 2 + int(hunters_only)
	if not _beast_picks.has(key):
		var list: Array[String] = []
		for id: Variant in BIOME_BEASTS[biome]:
			for n: int in int(GameConfig.num("beasts.mutated_weight", 2)):
				list.append(str(id))
		for id: String in roamer_ids():
			if not (hunters_only and is_grazer_species(id)):
				for n: int in int((species_spec(id).get("biomes", {}) as Dictionary).get(str(biome), 0)):
					list.append(id)
		_beast_picks[key] = list
	var picks: Array[String] = _beast_picks[key]
	return picks[rand_from_seed(seed_id)[0] % picks.size()]


func _beast_spec() -> Dictionary:
	if _beast_species.is_empty():
		return {}
	var species_map: Dictionary = _load_beast_db().get("species", {})
	return species_map.get(_beast_species, {}) as Dictionary


func _stage_scale_factor() -> float:
	if _beast_species.is_empty():
		return 1.0
	var usual: float = [1.0, 1.0, 1.25, 1.5][clampi(_beast_stage, 1, 3)]
	# Small species grow further at the last stage, so that it still towers.
	var spec: Dictionary = _beast_spec()
	if spec.has("native_m"):
		return float((spec.get("stage_scale", {}) as Dictionary).get(str(_beast_stage), usual))
	return usual


## Monsters grow with the distance from the village. The place travels with the spawn message, so every peer agrees.
func _native_scale() -> float:
	var danger: float = clampf((Vector2(position.x, position.z).length() - 70.0) / 600.0, 0.0, 1.0)
	var middle: float = lerpf(GameConfig.num("world.monster_scale_near", 1.5), GameConfig.num("world.monster_scale_far", 3.5), danger)
	return middle + 0.5 * (fmod(net_id * 0.37, 1.0) - 0.5)


func _ready() -> void:
	add_to_group("enemies")
	add_to_group("damageable")
	if not _beast_species.is_empty():
		add_to_group("beasts")
	collision_layer = 8
	collision_mask = 1 | 2
	var stats: Array = STATS[_gimmick]
	var spec: Dictionary = _beast_spec()
	var roamer: bool = spec.has("native_m")
	_grazer = str(spec.get("temper", "")) == "grazer"
	if not _beast_species.is_empty():
		_size = _stage_scale_factor() * _scale_mult * (float(spec["height_m"]) / BEAST_BODY_M if roamer else 1.0)
	else:
		_size = _native_scale() * float(stats[3]) * _scale_mult
		if _scale_mult >= 2.0:
			_size = _scale_mult * float(stats[3])
	var stage_hp: float = [1.0, 1.0, 1.45, 2.0][clampi(_beast_stage, 1, 3)] if not _beast_species.is_empty() else 1.0
	_max_hp = float(spec.get("hp", stats[0])) * stage_hp * (3.0 if _elite else 1.0) * _player_scaling("mob_hp")
	_hp = _max_hp
	_strafe = 1.0 if net_id % 2 == 0 else -1.0
	set_meta("aim_height", (0.78 if not _beast_species.is_empty() else 0.95) * _size)
	set_meta("reach", (0.65 if not _beast_species.is_empty() else 0.45) * _size)
	var capsule: CapsuleShape3D = CapsuleShape3D.new()
	capsule.radius = (0.45 if not _beast_species.is_empty() else 0.34) * _size
	capsule.height = (BEAST_BODY_M if not _beast_species.is_empty() else 1.75) * _size
	if roamer:
		var tall: float = BEAST_BODY_M * _size
		capsule.radius = minf(0.28 * tall, 2.2)
		capsule.height = maxf(0.9 * tall, 2.0 * capsule.radius)
		set_meta("aim_height", 0.55 * tall)
		set_meta("reach", capsule.radius + 0.1 * tall)
	_shape = Fx.collider(capsule, Vector3(0, capsule.height * 0.5, 0))
	add_child(_shape)
	_build_visual()
	_init_dismember_parts()
	Fx.smooth(self, [_visual.get_child(0), _tether_mesh])
	_clip(_idle_clip(), 0.0, true)
	if _player != null:
		_player.advance(0.0)
	if _gimmick == GameTypes.EnemyGimmickType.BILE_TICK:
		add_to_group("tractorable")
	Fx.pulse(get_parent(), global_position + Vector3.UP * 0.2, 1.6 * _size, RIM[_biome], 0.6)


static func _player_scaling(key: String) -> float:
	var tree: SceneTree = Engine.get_main_loop() as SceneTree
	var net: NetManager = tree.get_first_node_in_group("net_manager") as NetManager
	return GameConfig.num("match.player_scaling.%d.%s" % [clampi(net.get_peer_count() if net != null else 1, 1, 5), key], 1.0)


func _build_visual() -> void:
	_visual = Node3D.new()
	_visual.scale = Vector3.ONE * _size
	add_child(_visual)
	if not _beast_species.is_empty():
		_build_beast_visual()
		return
	var role: String = "mobs.gimmicks." + String(GameTypes.EnemyGimmickType.keys()[_gimmick])
	var paths: Array[String] = AssetResolver.get_paths_for_role(role) if _gimmick != GameTypes.EnemyGimmickType.STANDARD else AssetResolver.get_paths_for_role("mobs." + BIOME_KEYS[_biome])
	var path: String = paths[net_id % paths.size()] if not paths.is_empty() else ""
	var model: Node3D = Identity.model(path, Vector3(0.8, 1.8, 0.6), RIM[_biome].darkened(0.5))
	_visual.add_child(model)
	_player = CreatureAnims.attach(model, path.get_file(), CLIPS)
	var skeleton: Skeleton3D = model.find_child("Skeleton3D", true, false) as Skeleton3D
	if _player != null and skeleton != null:
		var hip: Vector3 = skeleton.global_transform * skeleton.get_bone_global_rest(skeleton.find_bone("pelvis")).origin
		_stride_ratio = maxf(0.2, (hip.y - global_position.y) / UAL_HIP_M / _size)
	_rim = ShaderMaterial.new()
	if ResourceLoader.exists("res://assets/shaders/biome_rim.gdshader"):
		_rim.shader = load("res://assets/shaders/biome_rim.gdshader") as Shader
		_rim.set_shader_parameter("rim_color", RIM[_biome] * (1.8 if _elite or _charged else 0.7))
		for found: Node in model.find_children("*", "MeshInstance3D", true, false):
			(found as MeshInstance3D).material_overlay = _rim
	SurfaceKit.wear(model, path.get_file().get_basename(), Color.WHITE.lerp(RIM[_biome], 0.35))
	if _elite:
		_wear_elite_skin(model, path.get_file().get_basename())
	match _gimmick:
		GameTypes.EnemyGimmickType.HOOK_HARPY:
			_add_wings(model)
			_tether_mesh = Fx.mesh(Fx.tube(0.06, 1.0), Fx.glow(Color(1.0, 0.5, 0.2), 2.5))
			_tether_mesh.top_level = true
			_tether_mesh.visible = false
			add_child(_tether_mesh)
		GameTypes.EnemyGimmickType.VOID_HUNTER:
			_add_wings(model)
		GameTypes.EnemyGimmickType.MIRROR_SENTINEL:
			_shield = Identity.model("res://assets/models/custom/mirror_shield_disc_lod0.glb", Vector3(1.1, 1.1, 0.1), Color(0.7, 0.85, 1.0))
			_shield.position = Vector3(0, 1.05, 0.62)
			_shield.rotation.y = PI
			_shield.scale = Vector3.ONE * 1.35
			_visual.add_child(_shield)
		GameTypes.EnemyGimmickType.RIFT_LEECH_JUGGERNAUT:
			# Mount a compact fitted dorsal carapace flat against spine_03 so it sits flush on the back without clipping.
			_strap(model, "spine_03", Vector3(0.0, 0.02, -0.18), 0.14, true)
		GameTypes.EnemyGimmickType.SIEGE_BREACHER:
			for side: float in [-1.0, 1.0]:
				_strap(model, "spine_03", Vector3(side * 0.14, 0.04, -0.16), 0.16, true)


## Alpha imps and puglins come in the pack's spare colours.
func _wear_elite_skin(model: Node3D, id: String) -> void:
	if id != "imp" and id != "puglin":
		return
	var path: String = SKIN_DIR + "T_%s_BaseColor_%d.png" % [id.capitalize(), 2 + net_id % 2]
	if not ResourceLoader.exists(path):
		return
	for found: Node in model.find_children("*", "MeshInstance3D", true, false):
		var mesh: MeshInstance3D = found as MeshInstance3D
		for i: int in mesh.mesh.get_surface_count():
			var worn: ShaderMaterial = mesh.get_active_material(i) as ShaderMaterial
			var paint: Texture2D = worn.get_shader_parameter("paint") as Texture2D if worn != null else null
			if paint == null or not paint.resource_path.contains("BaseColor"):
				continue
			var key: String = "%d/%s" % [worn.get_instance_id(), path]
			if not _elite_skins.has(key):
				var skin: ShaderMaterial = worn.duplicate() as ShaderMaterial
				skin.set_shader_parameter("paint", load(path))
				_elite_skins[key] = skin
			mesh.set_surface_override_material(i, _elite_skins[key])


func _build_beast_visual() -> void:
	for child: Node in _visual.get_children():
		child.queue_free()
	var spec: Dictionary = _beast_spec()
	var stages: Dictionary = spec.get("stages", {}) as Dictionary
	var path: String = str(spec.get("model", stages.get(str(_beast_stage), stages.get("1", ""))))
	var model: Node3D = Identity.model(path, Vector3(0.9, 1.1, 1.6), RIM[_biome].darkened(0.4))
	if spec.has("native_m") and not model.has_meta("asset_resolver_placeholder"):
		model.scale *= BEAST_BODY_M / float(spec["native_m"])
	_visual.add_child(model)
	_player = model.find_child("AnimationPlayer", true, false) as AnimationPlayer
	if _player != null:
		BeastPoseBank.patch_creature(_player, _beast_species)
		_player.playback_default_blend_time = 0.2
		for role: String in ["idle", "stalk", "run", "graze"]:
			var loop_clip: String = _beast_clip(role)
			if _player.has_animation(loop_clip):
				_player.get_animation(loop_clip).loop_mode = Animation.LOOP_LINEAR
	var skel: Skeleton3D = model.find_child("Skeleton3D", true, false) as Skeleton3D
	_dismember_mod = null
	if skel != null and spec.has("parts"):
		_dismember_mod = DismemberModifier.new()
		_dismember_mod.set_shrink_scale(float(spec.get("shrink_scale", 0.001)))
		skel.add_child(_dismember_mod)
		# Re-apply any already-severed limbs when stage model swaps.
		for pkey: String in _severed.keys():
			_apply_sever_visual(pkey)
	_rim = ShaderMaterial.new()
	if ResourceLoader.exists("res://assets/shaders/biome_rim.gdshader"):
		_rim.shader = load("res://assets/shaders/biome_rim.gdshader") as Shader
		var aura_boost: float = 2.6 if _beast_stage >= 3 else (1.4 if _beast_stage == 2 or _elite else 0.85)
		var rim_col: Color = Color(1.0, 0.18, 0.32) if _beast_stage >= 3 else RIM[_biome]
		_rim.set_shader_parameter("rim_color", rim_col * aura_boost)
		for found: Node in model.find_children("*", "MeshInstance3D", true, false):
			(found as MeshInstance3D).material_overlay = _rim


func _init_dismember_parts() -> void:
	_part_hp.clear()
	if _beast_species.is_empty():
		return
	var parts: Dictionary = _beast_spec().get("parts", {}) as Dictionary
	for pkey: Variant in parts.keys():
		var pdict: Dictionary = parts[pkey] as Dictionary
		_part_hp[str(pkey)] = maxf(18.0, float(pdict.get("hp_fraction", 0.3)) * _max_hp)


func _beast_clip(role: String) -> String:
	if _beast_species.is_empty():
		return {"idle": "Idle", "walk": "Walk", "run": "Sprint", "stalk": "Walk", "attack": "Sword_Attack", "hurt": "Hit_Chest", "death": "Death01"}.get(role, "Idle")
	var clips: Dictionary = _beast_spec().get("clips", {}) as Dictionary
	return str(clips.get(role, role))


## Hangs a scaled armour plate on a bone, so the big brutes read as armoured from far away.
func _strap(model: Node3D, bone: String, offset: Vector3, plate_scale: float, flat_back: bool = false) -> void:
	var skeleton: Skeleton3D = model.find_child("Skeleton3D", true, false) as Skeleton3D
	if skeleton == null:
		return
	var mount: BoneAttachment3D = BoneAttachment3D.new()
	mount.bone_name = bone
	skeleton.add_child(mount)
	var plate: Node3D = Identity.model("res://assets/models/custom/colossus_armor_plate_lod0.glb", Vector3(2.4, 1.8, 0.35), Color(0.3, 0.25, 0.25))
	plate.scale = Vector3.ONE * plate_scale
	mount.add_child(plate)
	var rest: Transform3D = skeleton.get_bone_global_rest(skeleton.find_bone(bone))
	var orient: Basis = Basis.IDENTITY if flat_back else Basis(Vector3.RIGHT, -PI * 0.5)
	var wanted: Transform3D = Transform3D(orient.scaled(Vector3.ONE * plate_scale), rest.origin + offset)
	plate.transform = rest.affine_inverse() * wanted


func _add_wings(model: Node3D) -> void:
	for side: float in [-1.0, 1.0]:
		var wing: Node3D = Identity.model("res://assets/models/custom/harpy_wing_lod0.glb", Vector3(1.5, 1.4, 0.1), RIM[_biome])
		var hinge: Node3D = Node3D.new()
		hinge.position = Vector3(side * 0.08, 1.3, -0.14)
		hinge.scale = Vector3(-side, 1, 1)
		hinge.add_child(wing)
		model.add_child(hinge)
		_wings.append(hinge)


# --- Accessors -----------------------------------------------------------------------------------

func get_hp() -> float:
	return _hp


func get_max_hp() -> float:
	return _max_hp


func set_max_hp(value: float) -> void:
	_max_hp = value
	_hp = value


func get_biome() -> int:
	return _biome


func get_gimmick() -> int:
	return _gimmick


func is_elite() -> bool:
	return _elite


func is_dead() -> bool:
	return _mode == Mode.DEAD


func get_display_name() -> String:
	if _undead:
		return "Void-Zombie"
	if not _beast_species.is_empty():
		var nice: String = str(_beast_spec().get("name", _beast_species.replace("_mutated", "").capitalize()))
		return ("Alpha " if _elite else "") + "Stage-%d %s" % [_beast_stage, nice]
	return ("Alpha " if _elite and _scale_mult >= 3.0 else "") + String(STATS[_gimmick][5])


func get_beast_species() -> String:
	return _beast_species


func get_beast_stage() -> int:
	return _beast_stage


func get_cripple_state() -> int:
	return _cripple_state


func get_severed_parts() -> Array[String]:
	var out: Array[String] = []
	for k: Variant in _severed.keys():
		out.append(str(k))
	return out


func set_beast_stage(stage: int) -> void:
	stage = clampi(stage, 1, 3)
	if _beast_species.is_empty() or stage == _beast_stage:
		return
	var old_scale: float = _stage_scale_factor()
	_beast_stage = stage
	var new_scale: float = _stage_scale_factor()
	_size = _size * (new_scale / maxf(0.1, old_scale))
	if _visual != null:
		_visual.scale = Vector3.ONE * _size
		_build_beast_visual()


func get_visual() -> Node3D:
	return _visual


func is_staggered_executable() -> bool:
	return _elite and _mode != Mode.DEAD and _hp / maxf(1.0, _max_hp) < GameConfig.num("hero_iron_man.combat.execution_hp_threshold", 0.15)


## Weak enough for a finisher.
func is_finishable() -> bool:
	return _mode != Mode.DEAD and _hp / maxf(1.0, _max_hp) < GameConfig.num("hero_iron_man.combat.execution_hp_threshold", 0.15)


## Conditions put on by heroes, host only. A third snare in a row wraps the creature up completely.
func afflict(kind: String, seconds: float) -> void:
	if _mode == Mode.DEAD:
		return
	_provoke()
	var until: int = Time.get_ticks_msec() + int(seconds * 1000.0)
	match kind:
		"stun":
			_stasis_until_ms = maxi(_stasis_until_ms, until)
		"snare":
			_snares = _snares + 1 if is_snared() else 1
			_snare_until_ms = maxi(_snare_until_ms, until)
			if _snares >= 3:
				_stasis_until_ms = maxi(_stasis_until_ms, until)
		"release":
			_snares = 0
			_snare_until_ms = 0
	_rpc_condition.rpc(kind, seconds)


@rpc("authority", "call_local", "reliable")
func _rpc_condition(kind: String, seconds: float) -> void:
	var until: int = Time.get_ticks_msec() + int(seconds * 1000.0)
	match kind:
		"conduct":
			_conduct_until_ms = until
		"snare":
			_snare_until_ms = maxi(_snare_until_ms, until)
			if _wrap == null:
				_wrap = _spin_wrap()
		"release":
			_snare_until_ms = 0


func is_snared() -> bool:
	return Time.get_ticks_msec() < _snare_until_ms


func is_conducting() -> bool:
	return Time.get_ticks_msec() < _conduct_until_ms


func is_held() -> bool:
	return Time.get_ticks_msec() < _stasis_until_ms


## Bands of line around the body, shown while it is snared.
func _spin_wrap() -> Node3D:
	var wrap: Node3D = Node3D.new()
	var line: StandardMaterial3D = Fx.matte(Color(0.9, 0.94, 0.97), 0.7)
	for i: int in 5:
		var band: MeshInstance3D = Fx.mesh(Fx.ring(0.42 - absf(i - 2) * 0.04, 0.05), line)
		band.position.y = 0.55 + i * 0.22
		band.rotation = Vector3(0.35 if i % 2 == 0 else -0.4, i * 1.1, 0.2)
		band.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		wrap.add_child(band)
	_visual.add_child(wrap)
	return wrap


## A fallen raider gets up again as a Void-Zombie: slow, violet and full of rift.
@rpc("authority", "call_local", "reliable")
func raise_undead() -> void:
	_undead = true
	_hp = minf(_hp, 70.0)
	_mode = Mode.SPAWN
	_mode_left = 1.3
	add_to_group("tractorable")
	add_to_group("void_zombies")
	_rim.set_shader_parameter("rim_color", Color(0.75, 0.3, 1.0) * 2.2)
	_rim.set_shader_parameter("charge", 0.1)
	_visual.position.y = -1.6 * _size
	create_tween().tween_property(_visual, "position:y", 0.0, 1.2).set_trans(Tween.TRANS_SINE)
	_act("LayToIdle", 1.3, 1.53 / 1.3)


func is_undead() -> bool:
	return _undead


func _explodes() -> bool:
	return _undead or _gimmick == GameTypes.EnemyGimmickType.BILE_TICK


func cut_tether() -> void:
	if is_instance_valid(_tether_victim):
		_rpc_cut.rpc()


@rpc("any_peer", "call_local", "reliable")
func _rpc_cut() -> void:
	_release_tether()


## Weather and stability modifiers, pushed by the RunDirector.
func set_modifiers(damage: float, speed: float, aggro: float) -> void:
	_damage_mult = damage * (GameConfig.num("stability_and_director.tier_effects.FRACTURED_SKY.aether_charged_damage_mult", 1.25) if _charged else 1.0)
	_speed_mult = speed
	_aggro_mult = aggro


func set_charged() -> void:
	_charged = true


func is_charged() -> bool:
	return _charged


func _is_flyer() -> bool:
	return _gimmick == GameTypes.EnemyGimmickType.HOOK_HARPY or _gimmick == GameTypes.EnemyGimmickType.VOID_HUNTER


# --- Frame ---------------------------------------------------------------------------------------

func _process(delta: float) -> void:
	_flash = maxf(0.0, _flash - delta * 6.0)
	if _rim != null and _rim.shader != null:
		_rim.set_shader_parameter("hit_flash", _flash)
	_lod_clock += delta
	if _lod_clock >= 0.4:
		_lod_clock = 0.0
		var cam: Camera3D = get_viewport().get_camera_3d()
		if cam != null:
			var dist: float = cam.global_position.distance_to(global_position)
			_far_lod = dist > 65.0
			if _player != null:
				_player.active = dist < 120.0
	if _far_lod:
		return
	if not _wings.is_empty():
		var flap: float = sin(Time.get_ticks_msec() * 0.011 + net_id) * 0.55
		for i: int in _wings.size():
			_wings[i].rotation.y = (0.35 + flap) * (1.0 if i == 0 else -1.0)
	if _tether_mesh != null:
		_tether_mesh.visible = is_instance_valid(_tether_victim)
		if _tether_mesh.visible:
			Fx.stretch(_tether_mesh, Fx.center(self), Fx.center(_tether_victim))
	if _wrap != null:
		_wrap.visible = is_snared()
	if _swell > 0.0:
		_visual.scale = Vector3.ONE * _size * (1.0 + _swell * 0.7)
	elif _cripple_state >= 2 and _visual != null:
		_visual.position.y = lerpf(_visual.position.y, -0.22 * _size, minf(1.0, delta * 6.0))


func _physics_process(delta: float) -> void:
	if _mode == Mode.RAGDOLL or _mode == Mode.DEAD:
		return
	if not NetProtocol.is_server_authority():
		_follow_host(delta)
		_animate(delta)
		return
	if Time.get_ticks_msec() < _stasis_until_ms:
		velocity = velocity.move_toward(Vector3.UP * 0.4, 30.0 * delta)
		move_and_slide()
		_act_left = 0.0
		if _player != null:
			_player.speed_scale = 1.0
		_clip("Swim_Idle")
		return
	_mode_left -= delta
	_attack_cd -= delta
	_special_cd -= delta
	_pounce_cd -= delta
	_think -= delta
	if _shred_left > 0.0:
		_shred_left = maxf(0.0, _shred_left - delta)
		if _shred_left <= 0.0:
			_shred_mult = 0.0
	if _bleed_dps > 0.0:
		_hp -= _bleed_dps * delta
		if _hp <= 0.0:
			_perish(false)
			return
	if _think <= 0.0:
		_think = Quality.ai_far_tick_s() if _far_lod else 0.32
		_pick_target()
	match _mode:
		Mode.SPAWN, Mode.STAGGER, Mode.RECOVER:
			_brake(delta)
			if _mode_left <= 0.0:
				_mode = Mode.CHASE
		Mode.WINDUP:
			_brake(delta)
			_face(_target, delta)
			if _explodes():
				_swell = 1.0 - maxf(0.0, _mode_left) / 0.6
			if _mode_left <= 0.0:
				_strike()
		Mode.CHASE:
			_chase(delta)
	if not _is_flyer() and not is_on_floor():
		velocity.y -= GRAVITY * delta
	move_and_slide()
	_animate(delta)
	if global_position.y < -14.0:
		_perish(false)


func _brake(delta: float) -> void:
	velocity.x = move_toward(velocity.x, 0.0, 40.0 * delta)
	velocity.z = move_toward(velocity.z, 0.0, 40.0 * delta)
	if _is_flyer():
		velocity.y = move_toward(velocity.y, 0.0, 40.0 * delta)


## Raiders and breachers come for the settlement: any building, outpost or module still standing, then the beacon.
func _settlement_target() -> Node3D:
	var best: Node3D = null
	var best_d: float = INF
	for group: StringName in [&"built_module", &"built_structure", &"outposts"]:
		for prey: Node3D in Fx.near(get_tree(), group, global_position, 45.0):
			var d: float = prey.global_position.distance_squared_to(global_position)
			if d < best_d and BossBase.is_standing(prey):
				best = prey
				best_d = d
	var core: CompoundCore = get_tree().get_first_node_in_group("compound_core") as CompoundCore
	if best == null and core != null and not core.is_destroyed() and (not raiding or core.global_position.distance_to(global_position) < 90.0):
		best = core
	return best


func _pick_target() -> void:
	var reach: float = float(STATS[_gimmick][4]) * _aggro_mult
	_target = null
	if _grazer and not raiding:
		var close: float = GameConfig.num("beasts.provoke_m", 6.0) + (_shape.shape as CapsuleShape3D).radius
		if Fx.nearest(get_tree(), &"heroes", global_position, close) != null:
			_provoke()
		if not is_angry():
			_howled = false
			if Fx.nearest(get_tree(), &"heroes", global_position, GameConfig.num("beasts.sleep_m", 80.0)) == null:
				_think = Quality.ai_far_tick_s()
				_roam = Vector3.ZERO
				_roam_left = _think
			return
	if _gimmick == GameTypes.EnemyGimmickType.SIEGE_BREACHER or (raiding and Fx.nearest(get_tree(), &"heroes", global_position, 9.0) == null):
		_target = _settlement_target()
		if _target != null:
			return
	var best: float = INF
	for hero: Node in get_tree().get_nodes_in_group("heroes"):
		if not bool(hero.call("is_targetable")):
			continue
		var d: float = (hero as Node3D).global_position.distance_to(global_position)
		if d < reach and d < best:
			best = d
			_target = hero as Node3D


func _provoke() -> void:
	if _grazer:
		_angry_until_ms = Time.get_ticks_msec() + int(GameConfig.num("beasts.calm_s", 20.0) * 1000.0)


func is_angry() -> bool:
	return Time.get_ticks_msec() < _angry_until_ms


## A grazer minding its own business: nothing that picks targets by itself may choose it.
## Anger is not replicated, so a client goes by the wounds it has seen.
func is_calm() -> bool:
	if not _grazer or raiding or _mode == Mode.DEAD:
		return false
	return not is_angry() if NetProtocol.is_server_authority() else _hp >= _max_hp


## The nearest monster worth attacking unprompted.
static func nearest_foe(tree: SceneTree, at: Vector3, reach: float) -> Node3D:
	var best: Node3D = null
	var best_d: float = INF
	for foe: Node3D in Fx.near(tree, &"enemies", at, reach):
		var d: float = foe.global_position.distance_squared_to(at)
		if d < best_d and not (foe is EnemyBase and (foe as EnemyBase).is_calm()):
			best = foe
			best_d = d
	return best


## An undisturbed grazer strolls a little, stops to feed, and turns back from water and walls.
func _wander(delta: float) -> void:
	_roam_left -= delta
	if _roam_left <= 0.0:
		_roam_left = randf_range(3.0, 7.0)
		_roam = Vector3.FORWARD.rotated(Vector3.UP, randf() * TAU) if randf() < 0.45 else Vector3.ZERO
	var world: WorldGenerator = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
	if is_on_wall() or (_roam != Vector3.ZERO and world != null and world.get_terrain_height_at(global_position + _roam * 4.0) < 0.0):
		_roam = -_roam
	var pace: float = float(_beast_spec().get("speed", 6.0)) * _speed_mult * GameConfig.num("beasts.wander_speed", 0.28)
	velocity.x = move_toward(velocity.x, _roam.x * pace, 20.0 * delta)
	velocity.z = move_toward(velocity.z, _roam.z * pace, 20.0 * delta)
	if _roam != Vector3.ZERO:
		_visual.rotation.y = lerp_angle(_visual.rotation.y, atan2(_roam.x, _roam.z), 1.0 - exp(-4.0 * delta))


func _face(at: Node3D, delta: float) -> void:
	if is_instance_valid(at):
		var to: Vector3 = at.global_position - global_position
		if Vector2(to.x, to.z).length() > 0.2:
			_visual.rotation.y = lerp_angle(_visual.rotation.y, atan2(to.x, to.z), 1.0 - exp(-8.0 * delta))


func _chase(delta: float) -> void:
	var cripple_mult: float = 0.24 if _cripple_state >= 2 else (0.55 if _cripple_state == 1 else 1.0)
	var stage_spd: float = [1.0, 1.0, 1.18, 1.32][clampi(_beast_stage, 1, 3)] if not _beast_species.is_empty() else 1.0
	var speed: float = float(_beast_spec().get("speed", STATS[_gimmick][1])) * stage_spd * _speed_mult * cripple_mult * (0.3 if is_snared() else 1.0)
	if not is_instance_valid(_target):
		if _grazer:
			_wander(delta)
		else:
			_brake(delta)
		return
	_face(_target, delta)
	_run_special()
	var to: Vector3 = _target.global_position - global_position
	var flat: Vector3 = Vector3(to.x, 0, to.z)
	if _is_flyer():
		_fly(to, speed, delta)
		return
	# Pass 7: Beast stage behaviors (Stage 1 stalk & howl; Stage 2 charge/pounce; Stage 3 knockdown lunge).
	if not _beast_species.is_empty() and _cripple_state == 0:
		var dist: float = flat.length()
		if not _howled and dist < 24.0:
			_howled = true
			_mode = Mode.STAGGER
			_mode_left = 0.65
			_rpc_act.rpc(_beast_clip("howl"), 0.65, 1.5, 0.0)
			VfxManager.sound("boss_roar", global_position)
			return
		if _beast_stage >= 2 and _pounce_cd <= 0.0 and dist > 6.5 and dist < 16.0 and is_on_floor():
			_pounce_cd = 4.2 if _beast_stage == 2 else 3.0
			var leap_dir: Vector3 = flat.normalized()
			velocity = leap_dir * (speed * 1.95) + Vector3.UP * 8.5
			_rpc_act.rpc(_beast_clip("pounce" if _beast_stage == 2 else "knockdown"), 0.8, 1.2, 0.0)
			return
	var melee: float = 1.5 * _size + float(_target.get_meta("reach", 0.8))
	if flat.length() < melee and absf(to.y) < 2.6 * _size:
		if _attack_cd <= 0.0:
			_wind_up()
		_brake(delta)
		return
	var heading: Vector3 = flat.normalized()
	if is_on_wall():
		var wall: Object = get_last_slide_collision().get_collider() if get_slide_collision_count() > 0 else null
		if wall is BuildModule or wall is CompoundCore or wall.is_in_group("outposts"):
			_target = wall as Node3D
			if _attack_cd <= 0.0:
				_wind_up()
			return
		heading = (heading + heading.cross(Vector3.UP) * _strafe * 1.6).normalized()
	if not _far_lod:
		for other: Node3D in Fx.near(get_tree(), &"enemies", global_position, 1.0 * _size):
			if other != self:
				heading += (global_position - other.global_position).normalized() * 0.4
	var stalking: bool = not _beast_species.is_empty() and _beast_stage == 1 and flat.length() > 12.0 and flat.length() < 26.0
	var move_spd: float = speed * (0.58 if stalking else 1.0)
	velocity.x = move_toward(velocity.x, heading.x * move_spd, 45.0 * delta)
	velocity.z = move_toward(velocity.z, heading.z * move_spd, 45.0 * delta)


func _fly(to: Vector3, speed: float, delta: float) -> void:
	var flat: Vector3 = Vector3(to.x, 0, to.z)
	var wanted: Vector3
	if _gimmick == GameTypes.EnemyGimmickType.VOID_HUNTER and _attack_cd <= 0.0:
		wanted = to.normalized() * speed * 1.7
		if to.length() < 2.4 * _size:
			_rpc_act.rpc("Sword_Regular_A", 0.45, 1.0, 0.06)
			_strike()
			velocity = Vector3.UP * 12.0 - to.normalized() * 8.0
			return
	else:
		var orbit: Vector3 = flat.normalized().cross(Vector3.UP) * _strafe
		var height: float = to.y + 11.0 + sin(Time.get_ticks_msec() * 0.001 + net_id) * 2.0
		wanted = (flat.normalized() * clampf((flat.length() - 15.0) * 0.2, -1.0, 1.0) + orbit * 0.6) * speed + Vector3.UP * clampf(height, -8.0, 8.0)
	velocity = velocity.move_toward(wanted, 34.0 * delta)


func _wind_up() -> void:
	_mode = Mode.WINDUP
	_mode_left = 0.6 if _explodes() else 0.42
	_swings += 1
	var clip: String
	if not _beast_species.is_empty():
		clip = _beast_clip("knockdown" if _beast_stage >= 3 else "attack")
	else:
		var from: Array = (BIG_SWINGS if _size >= 2.8 else SWINGS).keys()
		clip = from[(net_id + _swings) % from.size()]
	_rpc_act.rpc(clip, _mode_left + 0.45, 1.0, _mode_left)


func _strike() -> void:
	_mode = Mode.RECOVER
	_mode_left = 0.45
	_attack_cd = 1.5
	if _explodes():
		_detonate()
		return
	if not is_instance_valid(_target):
		return
	var to: Vector3 = _target.global_position - global_position
	if to.length() > 2.6 * _size + float(_target.get_meta("reach", 0.8)):
		return
	var stage_dmg: float = [1.0, 1.0, 1.35, 1.75][clampi(_beast_stage, 1, 3)] if not _beast_species.is_empty() else 1.0
	var damage: float = float(_beast_spec().get("damage", STATS[_gimmick][2])) * stage_dmg * _damage_mult * (1.6 if _elite else 1.0)
	var structure: bool = _target is BuildModule or _target is CompoundCore or _target is StructureController or _target.is_in_group("outposts")
	if structure and _gimmick == GameTypes.EnemyGimmickType.SIEGE_BREACHER:
		damage *= 4.0
	var tag: String = "siege_breacher" if structure else "enemy_melee"
	var push_scale: float = 6.0 * _size
	if not _beast_species.is_empty() and not structure:
		if _beast_stage >= 3:
			tag = "beast_knockdown"
			push_scale = 24.0
		elif _beast_stage == 2:
			tag = "beast_pounce"
			push_scale = 14.0
		else:
			tag = "beast_bite"
	PhysicsImpactBus.impact(_target, 0, damage, tag, to.normalized() * push_scale + Vector3.UP * (7.0 if tag == "beast_knockdown" else 3.0), Fx.center(_target))


func _detonate() -> void:
	if _mode == Mode.DEAD:
		return
	var at: Vector3 = global_position
	_perish(true)
	var groups: Array[StringName] = [&"heroes", &"enemies"]
	if not _undead:
		Fx.blast(get_tree(), groups, at, 5.0, float(STATS[_gimmick][2]) * _damage_mult, 20.0, 0, "bile_burst", false, true)
		return
	var damage: float = GameConfig.num("boss_rift_archon.zombie_damage", 70.0)
	VfxManager.explosion(at, 5.0)
	Fx.blast(get_tree(), groups, at, 5.5, damage, 24.0, 0, "void_burst", false, true)
	# Thrown at its maker it hurts the maker.
	var titans: Array[StringName] = [&"boss", &"mirror_prisms"]
	Fx.blast(get_tree(), titans, at, 6.0, damage * 5.0, 0.0, int(get_meta("hurled_by", _last_source)), "void_burst")


func _run_special() -> void:
	if _special_cd > 0.0 or not is_instance_valid(_target):
		return
	match _gimmick:
		GameTypes.EnemyGimmickType.HOOK_HARPY:
			if _target.is_in_group("heroes") and _target.global_position.distance_to(global_position) < 30.0:
				_special_cd = 6.0
				_rpc_tether.rpc(_target.get_path(), 2.2)
		GameTypes.EnemyGimmickType.RIFT_LEECH_JUGGERNAUT:
			_special_cd = GameConfig.num("stability_and_director.rift_leech_tick_s", 4.0)
			var director: Node = get_tree().get_first_node_in_group("run_director")
			if director != null:
				director.call("drain_stability", GameConfig.num("stability_and_director.rift_leech_drain_per_tick", 1.0))
				Fx.beam(get_parent(), Fx.center(self), Fx.center(self) + Vector3.UP * 60.0, 0.4, Color(1.0, 0.2, 0.1), 0.6)


@rpc("authority", "call_local", "reliable")
func _rpc_tether(path: NodePath, seconds: float) -> void:
	var victim: Node3D = get_node_or_null(path) as Node3D
	if victim == null:
		return
	_tether_victim = victim
	_tether_damage = 0.0
	victim.call("apply_harpoon_tether", global_position, seconds)
	VfxManager.sound("harpoon_hit", victim.global_position)
	get_tree().create_timer(seconds).timeout.connect(_release_tether)


func _release_tether() -> void:
	if is_instance_valid(_tether_victim):
		_tether_victim.call("release_harpoon")
	_tether_victim = null


# --- Damage --------------------------------------------------------------------------------------

## Mirror Sentinels bounce repulsor fire that lands inside their frontal 120 degrees.
func on_repulsor_hit(payload: Dictionary) -> bool:
	if _shield == null or _mode == Mode.STAGGER or _mode == Mode.RAGDOLL:
		return false
	var shooter: Node3D = Fx.nearest(get_tree(), &"heroes", (payload["hit_position"] as Vector3) - (payload["impulse"] as Vector3).normalized() * 8.0, 200.0)
	if shooter == null:
		return false
	var to: Vector3 = (shooter.global_position - global_position).normalized()
	if to.dot(_visual.global_basis.z.normalized()) < 0.5:
		return false
	Fx.beam(get_parent(), payload["hit_position"], Fx.center(shooter), 0.05, Color(0.6, 0.85, 1.0), 0.15)
	VfxManager.sound("shield_parry", global_position)
	PhysicsImpactBus.impact(shooter, 0, float(payload["amount"]) * 0.5, "mirror_reflect", to * -4.0, Fx.center(shooter))
	return true


func apply_damage(payload: Dictionary) -> void:
	if _mode == Mode.DEAD:
		return
	var amount: float = float(payload.get("amount", 0.0))
	if _shred_left > 0.0 and _shred_mult > 0.0:
		amount *= (1.0 + _shred_mult)
	var impulse: Vector3 = payload.get("impulse", Vector3.ZERO)
	var hit_pos: Vector3 = payload.get("hit_position", Fx.center(self))
	_last_source = int(payload.get("source_peer_id", 0))
	_last_tag = str(payload.get("source_tag", ""))
	_provoke()
	_hp -= amount
	_rpc_hurt.rpc(_hp, amount >= 1.0)
	if not _beast_species.is_empty() and NetProtocol.is_server_authority():
		_apply_dismember_hit(amount, hit_pos, impulse)
	if _mode == Mode.DEAD:
		return
	if is_instance_valid(_tether_victim):
		_tether_damage += amount
		if _tether_damage >= 30.0:
			_release_tether()
	if _hp <= 0.0:
		if _explodes():
			_detonate()
		else:
			_perish(bool(payload.get("is_overkill_gore", false)) or -_hp > _max_hp * 0.4, impulse)
		return
	apply_knockback(impulse)


## Pass 7: Host-authoritative beast dismemberment (nearest intact limb/tail/head to hit_position).
func _apply_dismember_hit(amount: float, hit_pos: Vector3, impulse: Vector3) -> void:
	var parts: Dictionary = _beast_spec().get("parts", {}) as Dictionary
	if parts.is_empty() or _visual == null:
		return
	var best_key: String = ""
	var best_dist: float = INF
	for pkey: Variant in parts.keys():
		var k: String = str(pkey)
		if _severed.has(k):
			continue
		var pdict: Dictionary = parts[pkey] as Dictionary
		var loc_arr: Array = pdict.get("socket_local", [0.0, 0.8, 0.0]) as Array
		var world_sock: Vector3 = _visual.global_transform * Vector3(float(loc_arr[0]), float(loc_arr[1]), float(loc_arr[2]))
		var d: float = world_sock.distance_squared_to(hit_pos)
		if d < best_dist:
			best_dist = d
			best_key = k
	if best_key.is_empty():
		return
	var remain: float = float(_part_hp.get(best_key, 30.0)) - amount
	_part_hp[best_key] = remain
	if remain <= 0.0:
		sever_part(best_key, impulse)


func sever_part(part_key: String, impulse: Vector3 = Vector3.UP * 8.0) -> bool:
	if _beast_species.is_empty() or _severed.has(part_key):
		return false
	var parts: Dictionary = _beast_spec().get("parts", {}) as Dictionary
	if not parts.has(part_key):
		return false
	if NetProtocol.is_server_authority():
		_rpc_sever_part.rpc(part_key, impulse)
		return true
	return false


@rpc("authority", "call_local", "reliable")
func _rpc_sever_part(part_key: String, impulse: Vector3) -> void:
	if _severed.has(part_key):
		return
	var parts: Dictionary = _beast_spec().get("parts", {}) as Dictionary
	if not parts.has(part_key):
		return
	_severed[part_key] = true
	var pdict: Dictionary = parts[part_key] as Dictionary
	_apply_sever_visual(part_key)
	# Launch ready-made severed limb through the zero-allocation 32-cap DismemberPool.
	var loc_arr: Array = pdict.get("socket_local", [0.0, 0.8, 0.0]) as Array
	var world_sock: Vector3 = _visual.global_transform * Vector3(float(loc_arr[0]), float(loc_arr[1]), float(loc_arr[2])) if _visual != null else Fx.center(self)
	var throw_vel: Vector3 = (impulse.normalized() if impulse.length_squared() > 0.1 else Vector3(randf_range(-1, 1), 0.8, randf_range(-1, 1)).normalized()) * clampf(impulse.length() * 0.65, 7.0, 18.0) + Vector3.UP * 5.0
	var limb_col: Color = GorePool.ICHOR if _biome == GameTypes.BiomeType.CRYSTAL_HIGHLANDS else GorePool.BLOOD
	DismemberPool.throw_limb(world_sock, throw_vel, str(pdict.get("limb_path", "")), limb_col, _size, str(pdict.get("limb_node", "")))
	var splash: GameTypes.GorePayload = GameTypes.GorePayload.new()
	splash.position = world_sock
	splash.direction = throw_vel.normalized()
	splash.intensity = clampf(_size * 0.6, 0.7, 2.0)
	splash.is_arcane_ichor = _biome == GameTypes.BiomeType.CRYSTAL_HIGHLANDS
	splash.spawn_gibs = true
	splash.gib_count = 3
	PhysicsImpactBus.request_gore(splash)
	# Apply living crippled movement & bleed-out consequences.
	var eff: String = str(pdict.get("effect", "limp"))
	match eff:
		"fatal":
			if NetProtocol.is_server_authority():
				_perish(false, impulse)
		"crawl":
			_cripple_state = 2
			_bleed_dps = maxf(_bleed_dps, _max_hp * 0.10)
			_act(_beast_clip("hurt"), 0.5, 1.2)
		"limp":
			var legs_lost: int = 0
			for lk: String in ["leg_fl", "leg_fr", "leg_bl", "leg_br"]:
				if _severed.has(lk):
					legs_lost += 1
			_cripple_state = 2 if legs_lost >= 2 else 1
			_bleed_dps = maxf(_bleed_dps, _max_hp * (0.10 if _cripple_state >= 2 else 0.05))
			_act(_beast_clip("hurt"), 0.5, 1.2)
		_:
			_bleed_dps = maxf(_bleed_dps, _max_hp * 0.04)
			_act(_beast_clip("hurt"), 0.5, 1.2)


func _apply_sever_visual(part_key: String) -> void:
	if _dismember_mod == null:
		return
	var parts: Dictionary = _beast_spec().get("parts", {}) as Dictionary
	if not parts.has(part_key):
		return
	var pdict: Dictionary = parts[part_key] as Dictionary
	var cut_raw: Array = pdict.get("cut_bones", []) as Array
	var cut_bones: Array[String] = []
	for b: Variant in cut_raw:
		cut_bones.append(str(b))
	if cut_bones.is_empty():
		cut_bones.append(str(pdict.get("bone", "")))
	_dismember_mod.sever_bones(cut_bones)
	var cap_bone: String = str(pdict.get("cap_bone", pdict.get("parent_bone", "")))
	var cap_r_arr: Array = pdict.get("cap_radius_m", [0.08, 0.08, 0.08]) as Array
	var cap_rad: Vector3 = Vector3(float(cap_r_arr[0]), float(cap_r_arr[1]), float(cap_r_arr[2])) if cap_r_arr.size() >= 3 else Vector3(0.08, 0.08, 0.08)
	var stump_col: Color = GorePool.ICHOR if _biome == GameTypes.BiomeType.CRYSTAL_HIGHLANDS else GorePool.BLOOD
	_dismember_mod.attach_stump_cap(cap_bone, cap_rad, Vector3.ZERO, stump_col)


@rpc("authority", "call_local", "unreliable")
func _rpc_hurt(hp: float, flash: bool) -> void:
	_hp = hp
	if flash:
		_flash = 1.0


func apply_knockback(impulse: Vector3) -> void:
	if _mode == Mode.DEAD:
		return
	var resist: float = 0.25 if _gimmick == GameTypes.EnemyGimmickType.SIEGE_BREACHER else 1.0
	resist /= maxf(1.0, _size * 0.55)
	var push: Vector3 = impulse * resist
	var grounded_mode: bool = bool(GameConfig.value("physics_and_gore.grounded_ragdoll_release", true))
	if push.length() > 14.0 and _mode != Mode.RAGDOLL:
		if PhysicsImpactBus.request_ragdoll(self, push / PhysicsImpactBus.get_impulse_multiplier(), Fx.center(self)):
			return
		if grounded_mode:
			# Never fall back to airborne stagger-fly when ragdoll pool/cooldown declines:
			# keep the foe grounded with a horizontal shove + stagger (overflow kills are handled by RagdollPool._evict_one).
			velocity += Vector3(push.x, 0.0, push.z).limit_length(10.0)
			if _mode != Mode.WINDUP:
				_mode = Mode.STAGGER
				_mode_left = 0.35
				_play_varied_hit_react()
			return
	if grounded_mode:
		velocity += Vector3(push.x, minf(push.y, 2.5), push.z)
	else:
		velocity += push
	if push.length() > 5.0 and _mode != Mode.WINDUP:
		_mode = Mode.STAGGER
		_mode_left = 0.35
		_play_varied_hit_react()


## Pass 10: cycles 3 distinct hit reactions so enemies never flinch identically 3x in a row.
func _play_varied_hit_react() -> void:
	_hit_react_idx = (_hit_react_idx + 1) % 3
	if not _beast_species.is_empty():
		_rpc_act.rpc(_beast_clip("hurt"), 0.35, 1.4, 0.0)
	else:
		var head: bool = _hit_react_idx == 1
		_rpc_act.rpc("Hit_Head" if head else "Hit_Chest", 0.35, 1.2 if head else 0.95, 0.0)
	if _visual != null:
		var tilt: float = -0.22 if _hit_react_idx == 0 else (0.22 if _hit_react_idx == 1 else 0.0)
		var back: float = -0.26 if _hit_react_idx == 2 else -0.10
		_visual.rotation.z = tilt
		_visual.rotation.x = back
		var tw: Tween = create_tween()
		tw.tween_property(_visual, "rotation:z", 0.0, 0.25)
		tw.parallel().tween_property(_visual, "rotation:x", 0.0, 0.25)


func apply_stasis(duration_s: float) -> void:
	_stasis_until_ms = Time.get_ticks_msec() + int(duration_s * 1000.0)


func apply_armor_shred(pct: float, duration_s: float) -> void:
	if _mode == Mode.DEAD or pct <= 0.0 or duration_s <= 0.0:
		return
	if NetProtocol.is_server_authority():
		_rpc_set_shred.rpc(clampf(pct, 0.0, 0.75), clampf(duration_s, 0.5, 20.0))
	elif is_inside_tree():
		_rpc_request_shred.rpc_id(1, clampf(pct, 0.0, 0.75), clampf(duration_s, 0.5, 20.0))


@rpc("any_peer", "call_local", "reliable")
func _rpc_request_shred(pct: float, duration_s: float) -> void:
	if NetProtocol.is_server_authority() and _mode != Mode.DEAD:
		_rpc_set_shred.rpc(clampf(pct, 0.0, 0.75), clampf(duration_s, 0.5, 20.0))


@rpc("authority", "call_local", "reliable")
func _rpc_set_shred(pct: float, duration_s: float) -> void:
	_shred_mult = maxf(_shred_mult, pct)
	_shred_left = maxf(_shred_left, duration_s)


func get_armor_shred() -> float:
	return _shred_mult if _shred_left > 0.0 else 0.0


func _perish(gore: bool, impulse: Vector3 = Vector3.ZERO) -> void:
	if _mode != Mode.DEAD:
		_rpc_perish.rpc(gore, impulse, _last_source, _last_tag)


@rpc("authority", "call_local", "reliable")
func _rpc_perish(gore: bool, impulse: Vector3, source: int, tag: String) -> void:
	_release_tether()
	var was_ragdoll: bool = _mode == Mode.RAGDOLL
	_mode = Mode.DEAD
	collision_layer = 0
	remove_from_group("enemies")
	remove_from_group("tractorable")
	var splash: GameTypes.GorePayload = GameTypes.GorePayload.new()
	splash.position = Fx.center(self)
	splash.direction = impulse.normalized() if impulse.length() > 0.5 else Vector3.UP
	splash.intensity = clampf(_size * 0.5, 0.6, 2.5)
	splash.is_arcane_ichor = _biome == GameTypes.BiomeType.CRYSTAL_HIGHLANDS
	splash.spawn_gibs = gore
	splash.gib_count = 8 if gore else 0
	PhysicsImpactBus.request_gore(splash)
	if NetProtocol.is_server_authority():
		var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
		if director != null:
			director.on_enemy_died(self, source, tag)
			VoicePlayer.hero(source, "kill_big" if _elite else "kill")
		if not _undead:
			get_tree().call_group("necromancers", "on_raider_fell", global_position, _biome)
	if gore:
		queue_free()
		return
	_act_left = 0.0
	if _player != null:
		_player.speed_scale = 1.0
	if not was_ragdoll:
		_clip(_beast_clip("death"), 0.12, true)
	var tw: Tween = create_tween()
	tw.tween_interval(2.2)
	tw.tween_property(_visual, "position:y", -2.0 * _size, 1.0)
	tw.tween_callback(queue_free)


# --- Ragdoll hand-off ----------------------------------------------------------------------------

func on_ragdoll_started() -> void:
	_release_tether()
	_mode = Mode.RAGDOLL
	collision_layer = 0
	_act("Hit_Knockback" if _beast_species.is_empty() else _beast_clip("hurt"), 0.0, 1.0)


func on_ragdoll_finished() -> void:
	_visual.basis = Basis(Vector3.UP, _visual.global_rotation.y).scaled(Vector3.ONE * _size)
	_visual.position = Vector3.ZERO
	if _mode == Mode.DEAD:
		return
	collision_layer = 8
	velocity = Vector3.ZERO
	_mode = Mode.STAGGER
	_mode_left = 0.5
	_last_at = Vector3.INF
	if _beast_species.is_empty():
		_act("LayToIdle", 0.5, 2.4, 0.0, 0.33)


func on_hard_impact() -> void:
	if _explodes():
		_detonate()


# --- Replication ---------------------------------------------------------------------------------

func get_yaw() -> float:
	return _visual.rotation.y


func apply_remote(at: Vector3, yaw: float) -> void:
	_remote_pos = at
	_remote_yaw = yaw


func _follow_host(delta: float) -> void:
	if _remote_pos == Vector3.INF:
		return
	var step: Vector3 = _remote_pos - global_position
	global_position += step * (1.0 - exp(-10.0 * delta))
	_visual.rotation.y = lerp_angle(_visual.rotation.y, _remote_yaw, 1.0 - exp(-10.0 * delta))


# --- Animation -----------------------------------------------------------------------------------
# Picture only: nothing here moves a body or deals a blow.

## A one-off move from the host: `lock` seconds before the gaits take over again. With a `windup` the clip is
## retimed so that its contact falls on the end of it.
@rpc("authority", "call_local", "unreliable")
func _rpc_act(clip: String, lock: float, rate: float, windup: float) -> void:
	_act(clip, lock, rate, windup)


func _act(clip: String, lock: float, rate: float, windup: float = 0.0, from: float = 0.0) -> void:
	_act_left = lock
	_act_t = 0.0
	_act_windup = windup
	_gait = ""
	if _player == null or not _player.has_animation(clip):
		return
	_act_hit = _contact_s(clip) if windup > 0.0 else 0.0
	_player.speed_scale = rate
	if windup > 0.0:
		_pace_swing()
	_clip(clip, 0.08, true)
	if from > 0.0:
		_player.seek(from, false)
	if _player.has_animation(clip + "_Rec"):
		_player.queue(clip + "_Rec")


func _contact_s(clip: String) -> float:
	if _beast_spec().has("contact_s"):
		return float(_beast_spec()["contact_s"])
	if not _beast_species.is_empty():
		return BEAST_KNOCKDOWN_HIT_S if clip == "knockdown" else float((BEASTS.get(_beast_species, [0.3]) as Array)[0])
	return float(SWINGS.get(clip, BIG_SWINGS.get(clip, 0.35)))


## Slow gathering, then a sharp blow that meets the host's timer, then the clip as it was made.
func _pace_swing() -> void:
	var lead: float = minf(0.14, _act_windup * 0.35)
	var rate: float = 1.0
	if _act_t < _act_windup - lead:
		rate = _act_hit * 0.55 / (_act_windup - lead)
	elif _act_t < _act_windup:
		rate = _act_hit * 0.45 / lead
	_player.speed_scale = rate


func _animate(delta: float) -> void:
	var moved: float = 0.0
	if _last_at != Vector3.INF:
		moved = Vector2(global_position.x - _last_at.x, global_position.z - _last_at.z).length()
	_last_at = global_position
	if moved < 3.0:
		_ground_speed = lerpf(_ground_speed, moved / delta, 1.0 - exp(-12.0 * delta))
	if _player == null:
		return
	if _act_left > 0.0:
		_act_left -= delta
		_act_t += delta
		if _act_windup > 0.0:
			_pace_swing()
		return
	# Small differences, so a pack does not breathe in step.
	var jitter: float = 0.92 + 0.16 * fposmod(net_id * 0.618, 1.0)
	if _is_flyer():
		_player.speed_scale = jitter
		_clip("Swim_Idle", 0.25)
	elif _ground_speed < 0.4:
		_gait = ""
		_player.speed_scale = jitter
		# Picture only, so each peer may pick its own moment to feed.
		var feeding: bool = _grazer and (Time.get_ticks_msec() / 6000 + net_id) % 3 == 0
		_clip(_beast_clip("graze") if feeding else _idle_clip(), 0.25)
	elif not _beast_species.is_empty():
		var feet: Array = BEASTS.get(_beast_species, [0.3, 1.2, 4.0])
		var spec: Dictionary = _beast_spec()
		if spec.has("native_m"):
			var shrink: float = BEAST_BODY_M / float(spec["native_m"])
			feet = [0.0, float(spec["walk_mps"]) * shrink, float(spec["run_mps"]) * shrink]
		var walk: float = float(feet[1]) * _size
		var run: float = float(feet[2]) * _size
		var slow: bool = _cripple_state > 0 or _ground_speed < sqrt(walk * run) * (1.1 if _gait == "stalk" else 0.9)
		_gait = "stalk" if slow else "run"
		_player.speed_scale = clampf(_ground_speed / (walk if slow else run), 0.5, 2.3)
		_clip(_beast_clip(_gait), 0.18)
	else:
		_gait = _pick_gait()
		_player.speed_scale = clampf(_ground_speed / (float(STRIDES[_gait]) * _stride_ratio * _size), 0.4, 2.2)
		_clip(_gait, 0.18)


## The gait whose own pace is nearest to the real one, with a little loyalty to the current one.
func _pick_gait() -> String:
	if _undead or _gimmick == GameTypes.EnemyGimmickType.RIFT_LEECH_JUGGERNAUT:
		return "Zombie_Walk_Fwd"
	var best: String = "Walk"
	var best_cost: float = INF
	for gait: String in ["Walk", "Jog_Fwd", "Sprint"]:
		var cost: float = absf(log(_ground_speed / (float(STRIDES[gait]) * _stride_ratio * _size))) - (0.2 if gait == _gait else 0.0)
		if cost < best_cost:
			best_cost = cost
			best = gait
	return best


func _idle_clip() -> String:
	if not _beast_species.is_empty():
		return _beast_clip("idle")
	if _undead or _gimmick == GameTypes.EnemyGimmickType.RIFT_LEECH_JUGGERNAUT:
		return "Zombie_Idle"
	if _gimmick == GameTypes.EnemyGimmickType.MIRROR_SENTINEL:
		return "Idle_Shield"
	return "Swim_Idle" if _is_flyer() else "Idle"


## Cross-fades to `clip`. A loop starts at this creature's own point in its cycle.
func _clip(clip: String, blend: float = 0.18, restart: bool = false) -> void:
	if _player == null or not _player.has_animation(clip):
		return
	if not restart and _player.assigned_animation == clip:
		return
	_player.clear_queue()
	if restart and _player.current_animation == clip:
		_player.stop(true)
	_player.play(clip, blend)
	var anim: Animation = _player.get_animation(clip)
	if anim.loop_mode != Animation.LOOP_NONE:
		_player.seek(fposmod(net_id * 0.618, 1.0) * anim.length, false)

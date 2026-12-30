class_name BeastPoseBank
extends RefCounted

## Runtime animation repair & pose authoring for roaming beasts, dinosaurs, and the Canyon Tyrant.
## Works in model-upright character space (converting through skeleton/armature rest transforms)
## so FBX dinosaurs (Z-up, 100-300x parent scale) and glTF quadrupeds (Y-up) animate cleanly without
## rearing upright, flipping, stretching, or sinking below the floor.

const GRAZER_SPECIES: Array[String] = [
	"alpaca", "bull", "cow", "deer", "donkey", "horse", "horse_white",
	"fox", "stag", "husky", "shiba_inu",
]

const DINO_SPECIES: Array[String] = [
	"apatosaurus", "stegosaurus", "triceratops", "velociraptor", "parasaurolophus",
]

static var _cache: Dictionary = {}


static func release() -> void:
	_cache.clear()


## Patches or authors clean clips on a roaming beast's AnimationPlayer.
static func patch_creature(player: AnimationPlayer, species: String) -> void:
	if player == null or species.is_empty():
		return
	var skeleton: Skeleton3D = _find_skeleton(player)
	if skeleton == null:
		return
	var lib: AnimationLibrary = _ensure_default_lib(player)
	if lib == null:
		return
	var prefix: String = _detect_prefix(player, skeleton)
	if DINO_SPECIES.has(species):
		_patch_dinosaur(lib, skeleton, prefix, species)
	elif GRAZER_SPECIES.has(species):
		_patch_grazer(lib, skeleton, prefix, species)


## Authors real upright stagger and tail-swipe clips for the Canyon Tyrant (trex_boss.fbx).
static func patch_boss_tyrant(player: AnimationPlayer) -> void:
	if player == null:
		return
	var skeleton: Skeleton3D = _find_skeleton(player)
	if skeleton == null:
		return
	var lib: AnimationLibrary = _ensure_default_lib(player)
	if lib == null:
		return
	var prefix: String = _detect_prefix(player, skeleton)
	_register_cached(lib, "tyrant_stagger", func() -> Animation:
		# Upright braced recoil & heavy knee bend (never drops flat to the ground).
		return _build_model_clip(skeleton, prefix, 1.35, Animation.LOOP_NONE, [
			[0.0, Vector3.ZERO, {"Body": Vector3(0, 0, 0)}],
			[0.24, Vector3(0, -0.008, -0.006), {
				"Body": Vector3(-16, 10, 6), "Torso": Vector3(-12, 8, 0),
				"Neck": Vector3(-24, 14, 0), "Head": Vector3(-18, 12, 0),
				"BackLeg.L": Vector3(14, 0, 0), "BackLeg.R": Vector3(18, 0, 0),
				"Tail1": Vector3(12, -16, 0), "Tail2": Vector3(8, -14, 0),
			}],
			[0.72, Vector3(0, -0.011, -0.004), {
				"Body": Vector3(18, -6, -4), "Torso": Vector3(14, -6, 0),
				"Neck": Vector3(22, -8, 0), "Head": Vector3(14, -10, 0),
				"BackLeg.L": Vector3(24, 0, 0), "BackLeg.R": Vector3(24, 0, 0),
				"BackUpLeg.L": Vector3(-22, 0, 0), "BackUpLeg.R": Vector3(-22, 0, 0),
				"Tail1": Vector3(-10, 12, 0), "Tail2": Vector3(-6, 10, 0),
			}],
			[1.35, Vector3(0, -0.009, 0.0), {
				"Body": Vector3(14, 0, 0), "Torso": Vector3(10, 0, 0),
				"Neck": Vector3(16, 0, 0), "Head": Vector3(8, 0, 0),
				"BackLeg.L": Vector3(20, 0, 0), "BackLeg.R": Vector3(20, 0, 0),
				"Tail1": Vector3(-8, 0, 0),
			}],
		]))
	_register_cached(lib, "tyrant_tail_swipe", func() -> Animation:
		# Coiled windup then sweeping tail lash with counter-rotated torso/head.
		return _build_model_clip(skeleton, prefix, 1.35, Animation.LOOP_NONE, [
			[0.0, Vector3.ZERO, {"Body": Vector3(0, 0, 0)}],
			[0.42, Vector3(0, -0.005, 0.0), {
				"Body": Vector3(8, -32, 0), "Torso": Vector3(6, -18, 0),
				"Neck": Vector3(6, 24, 0), "Head": Vector3(0, 18, 0),
				"Tail1": Vector3(-4, -36, 0), "Tail2": Vector3(-4, -34, 0),
				"Tail3": Vector3(0, -30, 0), "Tail4": Vector3(0, -24, 0),
			}],
			[0.82, Vector3(0, -0.003, 0.004), {
				"Body": Vector3(4, 48, 0), "Torso": Vector3(4, 24, 0),
				"Neck": Vector3(4, -26, 0), "Head": Vector3(0, -20, 0),
				"Tail1": Vector3(-2, 48, 0), "Tail2": Vector3(0, 44, 0),
				"Tail3": Vector3(0, 38, 0), "Tail4": Vector3(0, 30, 0),
				"Tail5": Vector3(0, 22, 0),
			}],
			[1.35, Vector3.ZERO, {"Body": Vector3.ZERO, "Torso": Vector3.ZERO, "Neck": Vector3.ZERO, "Head": Vector3.ZERO, "Tail1": Vector3.ZERO, "Tail2": Vector3.ZERO, "Tail3": Vector3.ZERO, "Tail4": Vector3.ZERO, "Tail5": Vector3.ZERO}],
		]))


static func _patch_dinosaur(lib: AnimationLibrary, skeleton: Skeleton3D, prefix: String, species: String) -> void:
	match species:
		"apatosaurus":
			# Real Apatosaurus death: legs buckle, heavy flank settles onto floor, long neck lowers softly forward/sideways (never vertical through floor).
			_register_cached(lib, "Armature|Apatosaurus_Death", func() -> Animation:
				return _build_model_clip(skeleton, prefix, 1.55, Animation.LOOP_NONE, [
					[0.0, Vector3.ZERO, {"Body": Vector3.ZERO}],
					[0.38, Vector3(0, -0.008, 0.0), {
						"Body": Vector3(8, 0, -14), "Shoulders": Vector3(10, 0, 0),
						"Neck": Vector3(16, 12, 0), "Head": Vector3(12, 8, 0),
						"FrontLeg.L": Vector3(18, 0, -10), "FrontLeg.R": Vector3(-16, 0, 14),
						"BackLeg.L": Vector3(16, 0, -8), "BackLeg.R": Vector3(-14, 0, 12),
						"Tail1": Vector3(6, -12, 0), "Tail2": Vector3(4, -10, 0),
					}],
					[0.92, Vector3(0, -0.015, 0.0), {
						"Body": Vector3(4, 6, -64), "Shoulders": Vector3(6, 0, -6),
						"Neck": Vector3(16, 18, 26), "Head": Vector3(10, 10, 14),
						"FrontLeg.L": Vector3(24, 0, -18), "FrontLeg.R": Vector3(16, 0, 22),
						"BackLeg.L": Vector3(22, 0, -16), "BackLeg.R": Vector3(14, 0, 20),
						"Tail1": Vector3(4, -14, 14), "Tail2": Vector3(2, -12, 12),
						"Tail3": Vector3(0, -10, 8),
					}],
					[1.55, Vector3(0, -0.016, 0.0), {
						"Body": Vector3(2, 8, -70), "Shoulders": Vector3(4, 0, -4),
						"Neck": Vector3(14, 22, 34), "Head": Vector3(8, 12, 18),
						"FrontLeg.L": Vector3(26, 0, -20), "FrontLeg.R": Vector3(18, 0, 24),
						"BackLeg.L": Vector3(24, 0, -18), "BackLeg.R": Vector3(16, 0, 22),
						"Tail1": Vector3(2, -16, 20), "Tail2": Vector3(0, -12, 16),
						"Tail3": Vector3(0, -10, 10),
					}],
				]))
		"stegosaurus":
			# Clean grounded side-collapse (no upright rearing) + distortion-free tail-whip attack.
			_register_cached(lib, "Armature|Stegosaurus_Death", func() -> Animation:
				return _build_model_clip(skeleton, prefix, 1.45, Animation.LOOP_NONE, [
					[0.0, Vector3.ZERO, {"Body": Vector3.ZERO}],
					[0.35, Vector3(0, -0.008, 0.0), {
						"Body": Vector3(10, -4, -18), "Neck": Vector3(16, 0, 0),
						"FrontLeg.L": Vector3(20, 0, -10), "FrontLeg.R": Vector3(-16, 0, 14),
						"BackLeg.L": Vector3(18, 0, -8), "BackLeg.R": Vector3(-14, 0, 12),
						"Tail1": Vector3(6, -10, 0),
					}],
					[0.95, Vector3(0, -0.022, 0.0), {
						"Body": Vector3(4, 6, -74), "Neck": Vector3(18, 10, 20), "Head": Vector3(10, 8, 12),
						"FrontLeg.L": Vector3(24, 0, -18), "FrontLeg.R": Vector3(16, 0, 20),
						"BackLeg.L": Vector3(22, 0, -16), "BackLeg.R": Vector3(14, 0, 18),
						"Tail1": Vector3(4, -14, 18), "Tail2": Vector3(2, -12, 14),
					}],
					[1.45, Vector3(0, -0.023, 0.0), {
						"Body": Vector3(2, 6, -78), "Neck": Vector3(16, 12, 24), "Head": Vector3(8, 8, 14),
						"FrontLeg.L": Vector3(26, 0, -20), "FrontLeg.R": Vector3(18, 0, 22),
						"BackLeg.L": Vector3(24, 0, -18), "BackLeg.R": Vector3(16, 0, 20),
						"Tail1": Vector3(2, -14, 22), "Tail2": Vector3(0, -12, 16),
					}],
				]))
			_register_cached(lib, "Armature|Stegosaurus_Attack", func() -> Animation:
				# Crisp forward-braced horizontal tail sweep without body inversion or vertical tail dip.
				return _build_model_clip(skeleton, prefix, 1.10, Animation.LOOP_NONE, [
					[0.0, Vector3.ZERO, {"Body": Vector3.ZERO}],
					[0.32, Vector3(0, -0.003, -0.002), {
						"Body": Vector3(4, -14, 0), "Torso": Vector3(4, -8, 0),
						"Neck": Vector3(8, 12, 0), "Head": Vector3(6, 10, 0),
						"Tail1": Vector3(0, -26, 0), "Tail2": Vector3(0, -24, 0),
						"Tail3": Vector3(0, -20, 0), "Tail4": Vector3(0, -16, 0),
					}],
					[0.62, Vector3(0, -0.002, 0.004), {
						"Body": Vector3(6, 16, 0), "Torso": Vector3(4, 10, 0),
						"Neck": Vector3(10, -14, 0), "Head": Vector3(8, -10, 0),
						"Tail1": Vector3(0, 32, 0), "Tail2": Vector3(0, 28, 0),
						"Tail3": Vector3(0, 24, 0), "Tail4": Vector3(0, 18, 0),
						"Tail5": Vector3(0, 14, 0),
					}],
					[1.10, Vector3.ZERO, {"Body": Vector3.ZERO, "Torso": Vector3.ZERO, "Neck": Vector3.ZERO, "Head": Vector3.ZERO, "Tail1": Vector3.ZERO, "Tail2": Vector3.ZERO, "Tail3": Vector3.ZERO, "Tail4": Vector3.ZERO, "Tail5": Vector3.ZERO}],
				]))
		"triceratops":
			# Heavy front-leg buckle and grounded side collapse (no flipping upright on hind legs).
			_register_cached(lib, "Armature|Triceratops_Death", func() -> Animation:
				return _build_model_clip(skeleton, prefix, 1.50, Animation.LOOP_NONE, [
					[0.0, Vector3.ZERO, {"Body": Vector3.ZERO}],
					[0.36, Vector3(0, -0.008, 0.003), {
						"Body": Vector3(14, 0, -14), "Neck": Vector3(14, 8, 0), "Head": Vector3(16, 6, 0),
						"FrontLeg.L": Vector3(28, 0, -12), "FrontLeg.R": Vector3(24, 0, 12),
						"BackLeg.L": Vector3(-10, 0, -6), "BackLeg.R": Vector3(-8, 0, 8),
					}],
					[0.95, Vector3(0, -0.022, 0.002), {
						"Body": Vector3(6, 6, -74), "Neck": Vector3(14, 10, 18), "Head": Vector3(12, 8, 16),
						"FrontLeg.L": Vector3(32, 0, -18), "FrontLeg.R": Vector3(18, 0, 22),
						"BackLeg.L": Vector3(22, 0, -14), "BackLeg.R": Vector3(14, 0, 18),
						"Tail1": Vector3(4, -12, 16), "Tail2": Vector3(2, -10, 12),
					}],
					[1.50, Vector3(0, -0.023, 0.002), {
						"Body": Vector3(4, 6, -78), "Neck": Vector3(12, 12, 22), "Head": Vector3(10, 8, 18),
						"FrontLeg.L": Vector3(34, 0, -20), "FrontLeg.R": Vector3(20, 0, 24),
						"BackLeg.L": Vector3(24, 0, -16), "BackLeg.R": Vector3(16, 0, 20),
						"Tail1": Vector3(2, -12, 20), "Tail2": Vector3(0, -10, 14),
					}],
				]))
		"velociraptor":
			# Stagger forward and collapse onto side (no vertical rear/flip).
			_register_cached(lib, "Armature|Velociraptor_Death", func() -> Animation:
				return _build_model_clip(skeleton, prefix, 1.25, Animation.LOOP_NONE, [
					[0.0, Vector3.ZERO, {"Body": Vector3.ZERO}],
					[0.28, Vector3(0, -0.009, 0.004), {
						"Body": Vector3(16, 6, -22), "Neck": Vector3(18, 10, 0), "Head": Vector3(14, 8, 0),
						"BackLeg.L": Vector3(26, 0, -12), "BackLeg.R": Vector3(-18, 0, 14),
						"Tail1": Vector3(-10, -14, 0), "Tail2": Vector3(-6, -12, 0),
					}],
					[0.78, Vector3(0, -0.027, 0.004), {
						"Body": Vector3(6, 10, -78), "Neck": Vector3(16, 12, 20), "Head": Vector3(10, 8, 16),
						"BackLeg.L": Vector3(32, 0, -22), "BackLeg.R": Vector3(12, 0, 22),
						"FrontLeg.L": Vector3(24, 0, -14), "FrontLeg.R": Vector3(18, 0, 16),
						"Tail1": Vector3(2, -14, 20), "Tail2": Vector3(0, -10, 16),
					}],
					[1.25, Vector3(0, -0.028, 0.004), {
						"Body": Vector3(4, 10, -82), "Neck": Vector3(14, 14, 24), "Head": Vector3(8, 10, 18),
						"BackLeg.L": Vector3(34, 0, -24), "BackLeg.R": Vector3(14, 0, 24),
						"Tail1": Vector3(0, -14, 24), "Tail2": Vector3(0, -10, 18),
					}],
				]))
		"parasaurolophus":
			# Grounded side-collapse resting cleanly above the floor line (no dip below floor).
			_register_cached(lib, "Armature|Parasaurolophus_Death", func() -> Animation:
				return _build_model_clip(skeleton, prefix, 1.35, Animation.LOOP_NONE, [
					[0.0, Vector3.ZERO, {"Body": Vector3.ZERO}],
					[0.34, Vector3(0, -0.008, 0.003), {
						"Body": Vector3(14, 4, -20), "Neck": Vector3(16, 8, 0), "Head": Vector3(12, 6, 0),
						"BackLeg.L": Vector3(24, 0, -10), "BackLeg.R": Vector3(-16, 0, 12),
						"Tail1": Vector3(-8, -12, 0),
					}],
					[0.86, Vector3(0, -0.024, 0.003), {
						"Body": Vector3(4, 8, -76), "Neck": Vector3(16, 12, 20), "Head": Vector3(10, 8, 14),
						"BackLeg.L": Vector3(30, 0, -18), "BackLeg.R": Vector3(14, 0, 20),
						"Tail1": Vector3(2, -14, 18), "Tail2": Vector3(0, -10, 14),
					}],
					[1.35, Vector3(0, -0.024, 0.003), {
						"Body": Vector3(2, 8, -80), "Neck": Vector3(14, 14, 22), "Head": Vector3(8, 8, 16),
						"BackLeg.L": Vector3(32, 0, -20), "BackLeg.R": Vector3(16, 0, 22),
						"Tail1": Vector3(0, -14, 20), "Tail2": Vector3(0, -10, 16),
					}],
				]))


static func _patch_grazer(lib: AnimationLibrary, skeleton: Skeleton3D, prefix: String, species: String) -> void:
	# 1. Fix flattened/sunk Death clip: lift Body slightly onto its flank so ribcage stays above Y=0 and in-frame.
	var cache_key: String = species + "/Death_grounded"
	if lib.has_animation("Death"):
		var fixed: Animation = _cache.get(cache_key) as Animation
		if fixed == null:
			fixed = _ground_grazer_death(lib.get_animation("Death"), skeleton)
			_cache[cache_key] = fixed
		if fixed != null:
			lib.remove_animation("Death")
			lib.add_animation("Death", fixed)
	# 2. Give Alpaca a real forward lunge attack (replaces weak head-bob Attack_Headbutt) without stretching IK legs.
	if species == "alpaca":
		_register_cached(lib, "Attack_Lunge", func() -> Animation:
			return _build_alpaca_lunge(skeleton, prefix))


static func _build_alpaca_lunge(skeleton: Skeleton3D, prefix: String) -> Animation:
	# Advances Body together with all 4 IK foot targets so the whole alpaca lunges cleanly forward with zero leg stretching.
	var anim: Animation = _build_model_clip(skeleton, prefix, 0.90, Animation.LOOP_NONE, [
		[0.0, Vector3.ZERO, {"Body": Vector3.ZERO}],
		[0.24, Vector3(0, 0.08, -0.22), {
			"Body": Vector3(-12, 0, 0), "Torso": Vector3(-6, 0, 0),
			"Neck1": Vector3(-16, 0, 0), "Neck2": Vector3(-10, 0, 0), "Head": Vector3(14, 0, 0),
		}],
		[0.44, Vector3(0, 0.12, 0.58), {
			"Body": Vector3(14, 0, 0), "Torso": Vector3(10, 0, 0),
			"Neck1": Vector3(38, 0, 0), "Neck2": Vector3(26, 0, 0), "Neck3": Vector3(18, 0, 0), "Head": Vector3(-14, 0, 0),
		}],
		[0.64, Vector3(0, 0.04, 0.36), {
			"Body": Vector3(8, 0, 0), "Torso": Vector3(6, 0, 0),
			"Neck1": Vector3(22, 0, 0), "Neck2": Vector3(14, 0, 0), "Head": Vector3(-6, 0, 0),
		}],
		[0.90, Vector3.ZERO, {"Body": Vector3.ZERO, "Torso": Vector3.ZERO, "Neck1": Vector3.ZERO, "Neck2": Vector3.ZERO, "Neck3": Vector3.ZERO, "Head": Vector3.ZERO}],
	])
	var foot_keys: Array = [
		[0.0, Vector3.ZERO, Vector3.ZERO],
		[0.24, Vector3(0, 0.16, -0.10), Vector3(0, 0.0, -0.12)],
		[0.44, Vector3(0, 0.08, 0.62), Vector3(0, 0.02, 0.52)],
		[0.64, Vector3(0, 0.0, 0.38), Vector3(0, 0.0, 0.34)],
		[0.90, Vector3.ZERO, Vector3.ZERO],
	]
	for bname: String in ["IKFrontLeg.L", "IKFrontLeg.R", "IKBackLeg.L", "IKBackLeg.R"]:
		var idx: int = skeleton.find_bone(bname)
		if idx < 0:
			continue
		var is_front: bool = bname.begins_with("IKFront")
		var track: int = anim.add_track(Animation.TYPE_POSITION_3D)
		anim.track_set_path(track, NodePath("%s:%s" % [prefix, bname]))
		anim.track_set_interpolation_type(track, Animation.INTERPOLATION_CUBIC)
		var parent_idx: int = skeleton.get_bone_parent(idx)
		var parent_inv: Basis = skeleton.get_bone_global_rest(parent_idx).basis.inverse() if parent_idx >= 0 else Basis.IDENTITY
		var rest_pos: Vector3 = skeleton.get_bone_rest(idx).origin
		var mscale: float = maxf(0.001, skeleton.motion_scale)
		for fk: Variant in foot_keys:
			var arr: Array = fk as Array
			var off: Vector3 = arr[1] if is_front else arr[2]
			anim.position_track_insert_key(track, float(arr[0]), (rest_pos + parent_inv * off) / mscale)
	return anim


## Keeps glTF quadruped deaths resting cleanly ON TOP of the floor instead of rolling underground.
static func _ground_grazer_death(src: Animation, skeleton: Skeleton3D) -> Animation:
	if src == null or skeleton == null:
		return null
	var anim: Animation = src.duplicate() as Animation
	anim.loop_mode = Animation.LOOP_NONE
	var body_idx: int = skeleton.find_bone("Body")
	if body_idx < 0:
		return anim
	var rest_y: float = maxf(0.35, skeleton.get_bone_rest(body_idx).origin.y)
	var lift_y: float = rest_y * 0.68
	var len_s: float = maxf(0.1, anim.length)
	for t: int in anim.get_track_count():
		var path: String = String(anim.track_get_path(t))
		if not path.ends_with(":Body"):
			continue
		var ttype: int = anim.track_get_type(t)
		if ttype == Animation.TYPE_POSITION_3D:
			for k: int in anim.track_get_key_count(t):
				var kt: float = anim.track_get_key_time(t, k)
				var frac: float = clampf(kt / (len_s * 0.72), 0.0, 1.0)
				var ease_f: float = frac * frac * (3.0 - 2.0 * frac)
				var v: Vector3 = anim.track_get_key_value(t, k) as Vector3
				# Pull X back so the rolled body stays centered and lift Y above the floor plane.
				v.x -= rest_y * 0.52 * ease_f
				v.y = maxf(v.y, rest_y) + lift_y * ease_f
				anim.track_set_key_value(t, k, v)
		elif ttype == Animation.TYPE_ROTATION_3D:
			for k: int in anim.track_get_key_count(t):
				var q: Quaternion = anim.track_get_key_value(t, k) as Quaternion
				var eul: Vector3 = q.get_euler()
				# Clamp Z roll to ~78 deg so the flank rests naturally on the floor without rolling past 90 deg underground.
				if eul.z < deg_to_rad(-78.0):
					eul.z = deg_to_rad(-78.0)
					anim.track_set_key_value(t, k, Quaternion.from_euler(eul).normalized())
	return anim


static func _register_cached(lib: AnimationLibrary, clip_name: String, builder: Callable) -> void:
	var anim: Animation = _cache.get(clip_name) as Animation
	if anim == null:
		anim = builder.call() as Animation
		if anim != null:
			_cache[clip_name] = anim
	if anim == null:
		return
	if lib.has_animation(clip_name):
		lib.remove_animation(clip_name)
	lib.add_animation(clip_name, anim)


static func _find_skeleton(player: AnimationPlayer) -> Skeleton3D:
	var root: Node = player.get_node_or_null(player.root_node)
	if root == null:
		root = player.get_parent()
	if root == null:
		return null
	return root.find_child("Skeleton3D", true, false) as Skeleton3D


static func _ensure_default_lib(player: AnimationPlayer) -> AnimationLibrary:
	var lib: AnimationLibrary = player.get_animation_library("")
	if lib == null:
		lib = AnimationLibrary.new()
		player.add_animation_library("", lib)
	return lib


static func _detect_prefix(player: AnimationPlayer, skeleton: Skeleton3D) -> String:
	for anim_name: StringName in player.get_animation_list():
		var anim: Animation = player.get_animation(anim_name)
		if anim == null:
			continue
		for t: int in anim.get_track_count():
			var s: String = String(anim.track_get_path(t))
			var colon: int = s.find(":")
			if colon > 0:
				return s.substr(0, colon)
	var root: Node = player.get_node_or_null(player.root_node)
	if root != null:
		return String(root.get_path_to(skeleton))
	return skeleton.name


## Builds an Animation using model-upright (+Y up, +Z forward, +X right) offsets & Euler angles (degrees).
## Automatically adapts to FBX Z-up armatures (like the dinosaur pack) and glTF Y-up rigs alike.
static func _build_model_clip(skeleton: Skeleton3D, prefix: String, length_s: float, loop_mode: Animation.LoopMode, keys: Array) -> Animation:
	var anim: Animation = Animation.new()
	anim.length = length_s
	anim.loop_mode = loop_mode
	# Compute rotation from skeleton space into model-upright space.
	# Dinosaurs have Body rest Y along (0,0,1) (Z-up) and Z along (0,-1,0); glTF quadrupeds have Y-up.
	var body_idx: int = skeleton.find_bone("Body")
	var is_z_up: bool = false
	if body_idx >= 0:
		var rest_y: Vector3 = skeleton.get_bone_global_rest(body_idx).basis.y.normalized()
		is_z_up = absf(rest_y.z) > 0.7
	# Basis converting model-upright (+X right, +Y up, +Z forward) vector into skeleton space.
	var model_to_skel: Basis = Basis(Vector3(1, 0, 0), Vector3(0, 0, 1), Vector3(0, -1, 0)) if is_z_up else Basis.IDENTITY
	var skel_to_model: Basis = model_to_skel.inverse()

	var bones_used: Dictionary = {}
	for k: Variant in keys:
		var bdict: Dictionary = (k as Array)[2]
		for bname: String in bdict.keys():
			bones_used[bname] = true

	if body_idx >= 0:
		var pos_track: int = anim.add_track(Animation.TYPE_POSITION_3D)
		anim.track_set_path(pos_track, NodePath("%s:Body" % prefix))
		anim.track_set_interpolation_type(pos_track, Animation.INTERPOLATION_CUBIC)
		var parent_idx: int = skeleton.get_bone_parent(body_idx)
		var parent_inv: Basis = skeleton.get_bone_global_rest(parent_idx).basis.inverse() if parent_idx >= 0 else Basis.IDENTITY
		var rest_pos: Vector3 = skeleton.get_bone_rest(body_idx).origin
		var mscale: float = maxf(0.001, skeleton.motion_scale)
		for k: Variant in keys:
			var arr: Array = k as Array
			var offset_model: Vector3 = arr[1]
			var offset_skel: Vector3 = model_to_skel * offset_model
			var pos_local: Vector3 = (rest_pos + parent_inv * offset_skel) / mscale
			anim.position_track_insert_key(pos_track, float(arr[0]), pos_local)

	for bname: String in bones_used.keys():
		var idx: int = skeleton.find_bone(bname)
		if idx < 0:
			continue
		var track: int = anim.add_track(Animation.TYPE_ROTATION_3D)
		anim.track_set_path(track, NodePath("%s:%s" % [prefix, bname]))
		anim.track_set_interpolation_type(track, Animation.INTERPOLATION_CUBIC)
		var local_rest: Basis = skeleton.get_bone_rest(idx).basis
		var global_rest: Basis = skeleton.get_bone_global_rest(idx).basis
		var global_inv: Basis = global_rest.inverse()
		for k: Variant in keys:
			var arr: Array = k as Array
			var bdict: Dictionary = arr[2]
			var deg_vec: Vector3 = bdict.get(bname, Vector3.ZERO)
			var delta_model: Basis = Basis.from_euler(Vector3(deg_to_rad(deg_vec.x), deg_to_rad(deg_vec.y), deg_to_rad(deg_vec.z)))
			var delta_skel: Basis = model_to_skel * delta_model * skel_to_model
			var new_local: Basis = local_rest * (global_inv * delta_skel * global_rest)
			anim.rotation_track_insert_key(track, float(arr[0]), new_local.get_rotation_quaternion().normalized())
	return anim

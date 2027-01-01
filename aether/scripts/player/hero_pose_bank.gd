class_name HeroPoseBank
extends RefCounted

## Runtime pose-authoring step for all 65-joint Quaternius humanoid heroes.
## Authors superhero keyframed clips (takeoff, freefall, landing, flight poses, swing, wall-run,
## tumble/down/get-up, idle variants) directly into a hero's AnimationPlayer library using
## skeleton-space bone rotations so every character shares consistent axes regardless of bone roll.

const UPPER_BODY_BONES: Array[String] = [
	"spine_01", "spine_02", "spine_03", "neck_01", "Head",
	"clavicle_l", "upperarm_l", "lowerarm_l", "hand_l",
	"index_01_l", "index_02_l", "index_03_l", "index_04_leaf_l",
	"middle_01_l", "middle_02_l", "middle_03_l", "middle_04_leaf_l",
	"pinky_01_l", "pinky_02_l", "pinky_03_l", "pinky_04_leaf_l",
	"ring_01_l", "ring_02_l", "ring_03_l", "ring_04_leaf_l",
	"thumb_01_l", "thumb_02_l", "thumb_03_l", "thumb_04_leaf_l",
	"clavicle_r", "upperarm_r", "lowerarm_r", "hand_r",
	"index_01_r", "index_02_r", "index_03_r", "index_04_leaf_r",
	"middle_01_r", "middle_02_r", "middle_03_r", "middle_04_leaf_r",
	"pinky_01_r", "pinky_02_r", "pinky_03_r", "pinky_04_leaf_r",
	"ring_01_r", "ring_02_r", "ring_03_r", "ring_04_leaf_r",
	"thumb_01_r", "thumb_02_r", "thumb_03_r", "thumb_04_leaf_r",
]


## Detects the exact skeleton track prefix used by existing GLB animations (e.g. "GeneralSkeleton" or "Skeleton3D").
static func detect_skeleton_prefix(player: AnimationPlayer, skeleton: Skeleton3D) -> String:
	for anim_name: StringName in player.get_animation_list():
		var anim: Animation = player.get_animation(anim_name)
		if anim == null:
			continue
		for t: int in anim.get_track_count():
			var path_str: String = String(anim.track_get_path(t))
			var colon: int = path_str.find(":")
			if colon > 0:
				return path_str.substr(0, colon)
	var root: Node = player.get_node_or_null(player.root_node)
	if root != null and skeleton != null:
		return String(root.get_path_to(skeleton))
	return skeleton.name if skeleton != null else "Skeleton3D"


## Returns all Animation track NodePaths belonging to upper-body bones for AnimationNodeBlend2 filtering.
static func upper_body_filter_paths(player: AnimationPlayer, skeleton: Skeleton3D) -> Array[NodePath]:
	var prefix: String = detect_skeleton_prefix(player, skeleton)
	var seen: Dictionary = {}
	var out: Array[NodePath] = []
	for bone: String in UPPER_BODY_BONES:
		var np: NodePath = NodePath("%s:%s" % [prefix, bone])
		seen[String(np)] = true
		out.append(np)
	for anim_name: StringName in player.get_animation_list():
		var anim: Animation = player.get_animation(anim_name)
		if anim == null:
			continue
		for t: int in anim.get_track_count():
			var p: NodePath = anim.track_get_path(t)
			var sub: String = String(p.get_subname(0)) if p.get_subname_count() > 0 else ""
			if UPPER_BODY_BONES.has(sub) and not seen.has(String(p)):
				seen[String(p)] = true
				out.append(p)
	return out


## Authors procedural superhero clips into the AnimationPlayer's default library.
static func author_clips(player: AnimationPlayer, skeleton: Skeleton3D, hero_id: StringName) -> void:
	if player == null or skeleton == null:
		return
	var lib: AnimationLibrary = player.get_animation_library("")
	if lib == null:
		lib = AnimationLibrary.new()
		player.add_animation_library("", lib)
	var prefix: String = detect_skeleton_prefix(player, skeleton)
	var is_brawler: bool = hero_id == &"STORM_BREAKER"

	# --- Pass 1 & 2: Takeoff variants ---
	_register(lib, "takeoff", _build_clip(skeleton, prefix, 0.42, Animation.LOOP_NONE, [
		[0.0, Vector3(0, -0.18, 0), {"pelvis": Vector3(14, 0, 0), "spine_01": Vector3(10, 0, 0), "thigh_l": Vector3(-36, 0, 4), "calf_l": Vector3(52, 0, 0), "thigh_r": Vector3(-34, 0, -4), "calf_r": Vector3(50, 0, 0), "upperarm_l": Vector3(26, 0, -24), "upperarm_r": Vector3(26, 0, 24)}],
		[0.14, Vector3(0, 0.12, 0), {"pelvis": Vector3(-8, 0, 0), "spine_02": Vector3(-10, 0, 0), "Head": Vector3(8, 0, 0), "thigh_r": Vector3(-48, 0, -4), "calf_r": Vector3(68, 0, 0), "thigh_l": Vector3(12, 0, 2), "calf_l": Vector3(10, 0, 0), "upperarm_l": Vector3(18, 0, -34), "lowerarm_l": Vector3(-18, 0, 0), "upperarm_r": Vector3(18, 0, 34), "lowerarm_r": Vector3(-18, 0, 0)}],
		[0.42, Vector3(0, 0.04, 0), {"pelvis": Vector3(-2, 0, 0), "spine_02": Vector3(-4, 0, 0), "thigh_r": Vector3(-22, 0, -4), "calf_r": Vector3(32, 0, 0), "thigh_l": Vector3(4, 0, 2), "upperarm_l": Vector3(8, 0, -26), "upperarm_r": Vector3(8, 0, 26)}],
	]))
	_register(lib, "takeoff_b", _build_clip(skeleton, prefix, 0.44, Animation.LOOP_NONE, [
		[0.0, Vector3(0, -0.20, 0), {"pelvis": Vector3(16, -6, 0), "spine_02": Vector3(12, 0, 0), "thigh_l": Vector3(-40, 0, 4), "calf_l": Vector3(56, 0, 0), "thigh_r": Vector3(-30, 0, -4), "calf_r": Vector3(44, 0, 0), "upperarm_r": Vector3(30, 0, 20), "upperarm_l": Vector3(22, 0, -28)}],
		[0.16, Vector3(0, 0.14, 0), {"pelvis": Vector3(-10, 6, 0), "spine_02": Vector3(-12, 0, 0), "Head": Vector3(10, 0, 0), "upperarm_r": Vector3(-135, 0, 14), "lowerarm_r": Vector3(-15, 0, 0), "upperarm_l": Vector3(28, 0, -32), "thigh_l": Vector3(-42, 0, 4), "calf_l": Vector3(60, 0, 0), "thigh_r": Vector3(14, 0, -2)}],
		[0.44, Vector3(0, 0.05, 0), {"pelvis": Vector3(-4, 0, 0), "upperarm_r": Vector3(-40, 0, 24), "upperarm_l": Vector3(14, 0, -24), "thigh_l": Vector3(-18, 0, 3), "calf_l": Vector3(26, 0, 0)}],
	]))
	_register(lib, "takeoff_c", _build_clip(skeleton, prefix, 0.42, Animation.LOOP_NONE, [
		[0.0, Vector3(0, -0.16, 0), {"pelvis": Vector3(12, 0, 0), "spine_02": Vector3(8, 0, 0), "thigh_l": Vector3(-32, 0, 8), "calf_l": Vector3(46, 0, 0), "thigh_r": Vector3(-32, 0, -8), "calf_r": Vector3(46, 0, 0), "upperarm_l": Vector3(-18, 0, -46), "lowerarm_l": Vector3(-42, 0, 0), "upperarm_r": Vector3(-18, 0, 46), "lowerarm_r": Vector3(-42, 0, 0)}],
		[0.15, Vector3(0, 0.14, 0), {"pelvis": Vector3(-12, 0, 0), "spine_02": Vector3(-14, 0, 0), "Head": Vector3(12, 0, 0), "upperarm_l": Vector3(24, 0, -56), "lowerarm_l": Vector3(-12, 0, 0), "upperarm_r": Vector3(24, 0, 56), "lowerarm_r": Vector3(-12, 0, 0), "thigh_l": Vector3(16, 0, 6), "calf_l": Vector3(18, 0, 0), "thigh_r": Vector3(-14, 0, -6), "calf_r": Vector3(28, 0, 0)}],
		[0.42, Vector3(0, 0.04, 0), {"pelvis": Vector3(-4, 0, 0), "upperarm_l": Vector3(12, 0, -30), "upperarm_r": Vector3(12, 0, 30)}],
	]))

	# --- Freefall ---
	_register(lib, "freefall", _build_clip(skeleton, prefix, 1.0, Animation.LOOP_LINEAR, [
		[0.0, Vector3(0, 0.0, 0), {"pelvis": Vector3(22, 0, 0), "spine_02": Vector3(-12, 0, 0), "Head": Vector3(-16, 0, 0), "upperarm_l": Vector3(12, 0, -68), "lowerarm_l": Vector3(-36, 0, 0), "upperarm_r": Vector3(12, 0, 68), "lowerarm_r": Vector3(-36, 0, 0), "thigh_l": Vector3(-14, 0, 16), "calf_l": Vector3(36, 0, 0), "thigh_r": Vector3(10, 0, -16), "calf_r": Vector3(28, 0, 0)}],
		[0.5, Vector3(0, 0.03, 0), {"pelvis": Vector3(26, 0, 3), "spine_02": Vector3(-10, 0, -3), "Head": Vector3(-18, 0, 0), "upperarm_l": Vector3(18, 0, -76), "lowerarm_l": Vector3(-42, 0, 0), "upperarm_r": Vector3(8, 0, 62), "lowerarm_r": Vector3(-30, 0, 0), "thigh_l": Vector3(-6, 0, 18), "calf_l": Vector3(26, 0, 0), "thigh_r": Vector3(-14, 0, -18), "calf_r": Vector3(40, 0, 0)}],
		[1.0, Vector3(0, 0.0, 0), {"pelvis": Vector3(22, 0, 0), "spine_02": Vector3(-12, 0, 0), "Head": Vector3(-16, 0, 0), "upperarm_l": Vector3(12, 0, -68), "lowerarm_l": Vector3(-36, 0, 0), "upperarm_r": Vector3(12, 0, 68), "lowerarm_r": Vector3(-36, 0, 0), "thigh_l": Vector3(-14, 0, 16), "calf_l": Vector3(36, 0, 0), "thigh_r": Vector3(10, 0, -16), "calf_r": Vector3(28, 0, 0)}],
	]))

	# --- Landing variants ---
	_register(lib, "landing", _build_clip(skeleton, prefix, 0.34, Animation.LOOP_NONE, [
		[0.0, Vector3(0, -0.10, 0), {"pelvis": Vector3(12, 0, 0), "thigh_l": Vector3(-28, 0, 6), "calf_l": Vector3(44, 0, 0), "thigh_r": Vector3(-24, 0, -6), "calf_r": Vector3(38, 0, 0), "upperarm_l": Vector3(10, 0, -34), "upperarm_r": Vector3(10, 0, 34)}],
		[0.12, Vector3(0, -0.22, 0), {"pelvis": Vector3(20, 0, 0), "spine_02": Vector3(12, 0, 0), "Head": Vector3(-18, 0, 0), "thigh_l": Vector3(-48, 0, 8), "calf_l": Vector3(72, 0, 0), "thigh_r": Vector3(-44, 0, -8), "calf_r": Vector3(68, 0, 0), "upperarm_l": Vector3(22, 0, -44), "lowerarm_l": Vector3(-30, 0, 0), "upperarm_r": Vector3(22, 0, 44), "lowerarm_r": Vector3(-30, 0, 0)}],
		[0.34, Vector3(0, 0.0, 0), {"pelvis": Vector3(0, 0, 0), "spine_02": Vector3(0, 0, 0), "Head": Vector3(0, 0, 0), "thigh_l": Vector3(0, 0, 0), "calf_l": Vector3(0, 0, 0), "thigh_r": Vector3(0, 0, 0), "calf_r": Vector3(0, 0, 0), "upperarm_l": Vector3(0, 0, 0), "upperarm_r": Vector3(0, 0, 0)}],
	]))
	_register(lib, "landing_heavy", _build_clip(skeleton, prefix, 0.58, Animation.LOOP_NONE, [
		[0.0, Vector3(0, -0.26, 0), {"pelvis": Vector3(26, 0, 0), "spine_02": Vector3(18, 0, 0), "thigh_l": Vector3(-55, 0, 10), "calf_l": Vector3(84, 0, 0), "thigh_r": Vector3(-30, 0, -10), "calf_r": Vector3(76, 0, 0)}],
		[0.14, Vector3(0, -0.44, 0), {"pelvis": Vector3(36, 12, 0), "spine_01": Vector3(18, 0, 0), "spine_02": Vector3(14, -8, 0), "Head": Vector3(-42, 0, 0), "thigh_l": Vector3(-80, 0, 14), "calf_l": Vector3(105, 0, 0), "thigh_r": Vector3(14, 0, -12), "calf_r": Vector3(110, 0, 0), "upperarm_r": Vector3(-52, 0, 10), "lowerarm_r": Vector3(-10, 0, 0), "upperarm_l": Vector3(38, 0, -48), "lowerarm_l": Vector3(-35, 0, 0)}],
		[0.36, Vector3(0, -0.34, 0), {"pelvis": Vector3(26, 6, 0), "spine_02": Vector3(10, 0, 0), "Head": Vector3(-28, 0, 0), "thigh_l": Vector3(-56, 0, 10), "calf_l": Vector3(78, 0, 0), "thigh_r": Vector3(-10, 0, -8), "calf_r": Vector3(68, 0, 0), "upperarm_r": Vector3(-26, 0, 16), "upperarm_l": Vector3(24, 0, -32)}],
		[0.58, Vector3(0, 0.0, 0), {"pelvis": Vector3(0, 0, 0), "spine_01": Vector3(0, 0, 0), "spine_02": Vector3(0, 0, 0), "Head": Vector3(0, 0, 0), "thigh_l": Vector3(0, 0, 0), "calf_l": Vector3(0, 0, 0), "thigh_r": Vector3(0, 0, 0), "calf_r": Vector3(0, 0, 0), "upperarm_r": Vector3(0, 0, 0), "upperarm_l": Vector3(0, 0, 0)}],
	]))
	_register(lib, "landing_roll", _build_clip(skeleton, prefix, 0.48, Animation.LOOP_NONE, [
		[0.0, Vector3(0, -0.22, 0), {"pelvis": Vector3(36, 12, 10), "spine_02": Vector3(24, 0, 0), "thigh_l": Vector3(-60, 0, 8), "calf_l": Vector3(88, 0, 0), "thigh_r": Vector3(-46, 0, -8), "calf_r": Vector3(72, 0, 0)}],
		[0.20, Vector3(0, -0.42, 0), {"pelvis": Vector3(165, 16, 18), "spine_02": Vector3(28, 0, 0), "thigh_l": Vector3(-86, 0, 6), "calf_l": Vector3(115, 0, 0), "thigh_r": Vector3(-82, 0, -6), "calf_r": Vector3(112, 0, 0), "upperarm_l": Vector3(-44, 0, -18), "upperarm_r": Vector3(-44, 0, 18)}],
		[0.48, Vector3(0, 0.0, 0), {"pelvis": Vector3(0, 0, 0), "spine_02": Vector3(0, 0, 0), "thigh_l": Vector3(0, 0, 0), "calf_l": Vector3(0, 0, 0), "thigh_r": Vector3(0, 0, 0), "calf_r": Vector3(0, 0, 0), "upperarm_l": Vector3(0, 0, 0), "upperarm_r": Vector3(0, 0, 0)}],
	]))

	# --- Pass 2: Superhero flight poses (hover, cruise, boost) ---
	_register(lib, "hover_hero", _build_clip(skeleton, prefix, 1.6, Animation.LOOP_LINEAR, [
		[0.0, Vector3(0, 0.0, 0), {"pelvis": Vector3(-4, 0, 0), "spine_02": Vector3(-5, 0, 0), "Head": Vector3(4, 0, 0), "upperarm_l": Vector3(10, 0, -28), "lowerarm_l": Vector3(-24, 0, -8), "upperarm_r": Vector3(10, 0, 28), "lowerarm_r": Vector3(-24, 0, 8), "thigh_l": Vector3(-6, 0, 5), "calf_l": Vector3(12, 0, 0), "thigh_r": Vector3(-24, 0, -6), "calf_r": Vector3(36, 0, 0), "foot_l": Vector3(18, 0, 0), "foot_r": Vector3(22, 0, 0)}],
		[0.8, Vector3(0, 0.07, 0), {"pelvis": Vector3(-6, 0, 0), "spine_02": Vector3(-3, 0, 0), "Head": Vector3(5, 0, 0), "upperarm_l": Vector3(14, 0, -34), "lowerarm_l": Vector3(-20, 0, -10), "upperarm_r": Vector3(14, 0, 34), "lowerarm_r": Vector3(-20, 0, 10), "thigh_l": Vector3(-10, 0, 6), "calf_l": Vector3(18, 0, 0), "thigh_r": Vector3(-28, 0, -7), "calf_r": Vector3(42, 0, 0), "foot_l": Vector3(22, 0, 0), "foot_r": Vector3(26, 0, 0)}],
		[1.6, Vector3(0, 0.0, 0), {"pelvis": Vector3(-4, 0, 0), "spine_02": Vector3(-5, 0, 0), "Head": Vector3(4, 0, 0), "upperarm_l": Vector3(10, 0, -28), "lowerarm_l": Vector3(-24, 0, -8), "upperarm_r": Vector3(10, 0, 28), "lowerarm_r": Vector3(-24, 0, 8), "thigh_l": Vector3(-6, 0, 5), "calf_l": Vector3(12, 0, 0), "thigh_r": Vector3(-24, 0, -6), "calf_r": Vector3(36, 0, 0), "foot_l": Vector3(18, 0, 0), "foot_r": Vector3(22, 0, 0)}],
	]))
	var cruise_arm_r: Vector3 = Vector3(-92, 0, 12) if is_brawler else Vector3(32, 0, 24)
	_register(lib, "flight_cruise_hero", _build_clip(skeleton, prefix, 1.2, Animation.LOOP_LINEAR, [
		[0.0, Vector3(0, 0.0, 0), {"pelvis": Vector3(36, 0, 0), "spine_01": Vector3(8, 0, 0), "spine_02": Vector3(-10, 0, 0), "neck_01": Vector3(-16, 0, 0), "Head": Vector3(-22, 0, 0), "upperarm_l": Vector3(32, 0, -24), "lowerarm_l": Vector3(-16, 0, 0), "upperarm_r": cruise_arm_r, "lowerarm_r": Vector3(-14, 0, 0), "thigh_l": Vector3(14, 0, 4), "calf_l": Vector3(14, 0, 0), "thigh_r": Vector3(-6, 0, -4), "calf_r": Vector3(26, 0, 0), "foot_l": Vector3(30, 0, 0), "foot_r": Vector3(32, 0, 0)}],
		[0.6, Vector3(0, 0.04, 0), {"pelvis": Vector3(39, 0, 0), "spine_01": Vector3(8, 0, 0), "spine_02": Vector3(-12, 0, 0), "neck_01": Vector3(-18, 0, 0), "Head": Vector3(-24, 0, 0), "upperarm_l": Vector3(36, 0, -28), "lowerarm_l": Vector3(-14, 0, 0), "upperarm_r": cruise_arm_r + Vector3(0, 0, 3), "lowerarm_r": Vector3(-12, 0, 0), "thigh_l": Vector3(16, 0, 4), "calf_l": Vector3(18, 0, 0), "thigh_r": Vector3(-4, 0, -4), "calf_r": Vector3(22, 0, 0), "foot_l": Vector3(32, 0, 0), "foot_r": Vector3(34, 0, 0)}],
		[1.2, Vector3(0, 0.0, 0), {"pelvis": Vector3(36, 0, 0), "spine_01": Vector3(8, 0, 0), "spine_02": Vector3(-10, 0, 0), "neck_01": Vector3(-16, 0, 0), "Head": Vector3(-22, 0, 0), "upperarm_l": Vector3(32, 0, -24), "lowerarm_l": Vector3(-16, 0, 0), "upperarm_r": cruise_arm_r, "lowerarm_r": Vector3(-14, 0, 0), "thigh_l": Vector3(14, 0, 4), "calf_l": Vector3(14, 0, 0), "thigh_r": Vector3(-6, 0, -4), "calf_r": Vector3(26, 0, 0), "foot_l": Vector3(30, 0, 0), "foot_r": Vector3(32, 0, 0)}],
	]))
	var boost_arm_r: Vector3 = Vector3(-156, 0, 8) if is_brawler else Vector3(44, 0, 14)
	_register(lib, "flight_boost_hero", _build_clip(skeleton, prefix, 0.8, Animation.LOOP_LINEAR, [
		[0.0, Vector3(0, 0.0, 0), {"pelvis": Vector3(72, 0, 0), "spine_01": Vector3(6, 0, 0), "spine_02": Vector3(-14, 0, 0), "spine_03": Vector3(-12, 0, 0), "neck_01": Vector3(-22, 0, 0), "Head": Vector3(-30, 0, 0), "upperarm_l": Vector3(44, 0, -14), "lowerarm_l": Vector3(-8, 0, 0), "upperarm_r": boost_arm_r, "lowerarm_r": Vector3(-8, 0, 0), "thigh_l": Vector3(8, 0, 2), "calf_l": Vector3(6, 0, 0), "thigh_r": Vector3(10, 0, -2), "calf_r": Vector3(8, 0, 0), "foot_l": Vector3(42, 0, 0), "foot_r": Vector3(42, 0, 0)}],
		[0.4, Vector3(0, 0.02, 0), {"pelvis": Vector3(74, 0, 0), "spine_01": Vector3(6, 0, 0), "spine_02": Vector3(-15, 0, 0), "spine_03": Vector3(-13, 0, 0), "neck_01": Vector3(-23, 0, 0), "Head": Vector3(-31, 0, 0), "upperarm_l": Vector3(48, 0, -16), "lowerarm_l": Vector3(-6, 0, 0), "upperarm_r": boost_arm_r + Vector3(2, 0, 0), "lowerarm_r": Vector3(-6, 0, 0), "thigh_l": Vector3(10, 0, 2), "calf_l": Vector3(8, 0, 0), "thigh_r": Vector3(8, 0, -2), "calf_r": Vector3(6, 0, 0), "foot_l": Vector3(44, 0, 0), "foot_r": Vector3(44, 0, 0)}],
		[0.8, Vector3(0, 0.0, 0), {"pelvis": Vector3(72, 0, 0), "spine_01": Vector3(6, 0, 0), "spine_02": Vector3(-14, 0, 0), "spine_03": Vector3(-12, 0, 0), "neck_01": Vector3(-22, 0, 0), "Head": Vector3(-30, 0, 0), "upperarm_l": Vector3(44, 0, -14), "lowerarm_l": Vector3(-8, 0, 0), "upperarm_r": boost_arm_r, "lowerarm_r": Vector3(-8, 0, 0), "thigh_l": Vector3(8, 0, 2), "calf_l": Vector3(6, 0, 0), "thigh_r": Vector3(10, 0, -2), "calf_r": Vector3(8, 0, 0), "foot_l": Vector3(42, 0, 0), "foot_r": Vector3(42, 0, 0)}],
	]))

	# --- Idle variants (Pass 2 variety) ---
	_register(lib, "idle_var_a", _build_clip(skeleton, prefix, 2.2, Animation.LOOP_LINEAR, [
		[0.0, Vector3(0, 0.0, 0), {"pelvis": Vector3(0, 4, 2), "spine_02": Vector3(2, -4, -2), "Head": Vector3(0, 8, 0), "upperarm_l": Vector3(4, 0, -8), "upperarm_r": Vector3(-4, 0, 10), "lowerarm_r": Vector3(-16, 0, 0)}],
		[1.1, Vector3(0, -0.02, 0), {"pelvis": Vector3(2, -4, -2), "spine_02": Vector3(-2, 4, 2), "Head": Vector3(-3, -10, 0), "upperarm_l": Vector3(-4, 0, -10), "lowerarm_l": Vector3(-14, 0, 0), "upperarm_r": Vector3(4, 0, 8)}],
		[2.2, Vector3(0, 0.0, 0), {"pelvis": Vector3(0, 4, 2), "spine_02": Vector3(2, -4, -2), "Head": Vector3(0, 8, 0), "upperarm_l": Vector3(4, 0, -8), "upperarm_r": Vector3(-4, 0, 10), "lowerarm_r": Vector3(-16, 0, 0)}],
	]))
	_register(lib, "idle_var_b", _build_clip(skeleton, prefix, 2.4, Animation.LOOP_LINEAR, [
		[0.0, Vector3(0, -0.03, 0), {"pelvis": Vector3(4, -6, 0), "spine_02": Vector3(4, 6, 0), "Head": Vector3(-4, 4, 0), "thigh_l": Vector3(-8, 0, 4), "calf_l": Vector3(12, 0, 0), "upperarm_l": Vector3(-10, 0, -14), "lowerarm_l": Vector3(-26, 0, 0), "upperarm_r": Vector3(-6, 0, 14), "lowerarm_r": Vector3(-22, 0, 0)}],
		[1.2, Vector3(0, 0.0, 0), {"pelvis": Vector3(2, -4, 0), "spine_02": Vector3(0, 4, 0), "Head": Vector3(0, 0, 0), "thigh_l": Vector3(-4, 0, 3), "calf_l": Vector3(6, 0, 0), "upperarm_l": Vector3(-6, 0, -12), "lowerarm_l": Vector3(-20, 0, 0), "upperarm_r": Vector3(-2, 0, 12), "lowerarm_r": Vector3(-18, 0, 0)}],
		[2.4, Vector3(0, -0.03, 0), {"pelvis": Vector3(4, -6, 0), "spine_02": Vector3(4, 6, 0), "Head": Vector3(-4, 4, 0), "thigh_l": Vector3(-8, 0, 4), "calf_l": Vector3(12, 0, 0), "upperarm_l": Vector3(-10, 0, -14), "lowerarm_l": Vector3(-26, 0, 0), "upperarm_r": Vector3(-6, 0, 14), "lowerarm_r": Vector3(-22, 0, 0)}],
	]))

	# --- Pass 3: Swing phases, release tricks, and wall-run ---
	_register(lib, "swing_back", _build_clip(skeleton, prefix, 0.5, Animation.LOOP_LINEAR, [
		[0.0, Vector3(0, 0.0, 0), {"pelvis": Vector3(-14, 0, 0), "spine_02": Vector3(-14, 0, 0), "Head": Vector3(12, 0, 0), "thigh_l": Vector3(26, 0, 6), "calf_l": Vector3(64, 0, 0), "thigh_r": Vector3(18, 0, -6), "calf_r": Vector3(54, 0, 0), "upperarm_l": Vector3(24, 0, -32), "lowerarm_l": Vector3(-28, 0, 0)}],
		[0.5, Vector3(0, 0.0, 0), {"pelvis": Vector3(-14, 0, 0), "spine_02": Vector3(-14, 0, 0), "Head": Vector3(12, 0, 0), "thigh_l": Vector3(26, 0, 6), "calf_l": Vector3(64, 0, 0), "thigh_r": Vector3(18, 0, -6), "calf_r": Vector3(54, 0, 0), "upperarm_l": Vector3(24, 0, -32), "lowerarm_l": Vector3(-28, 0, 0)}],
	]))
	_register(lib, "swing_bottom", _build_clip(skeleton, prefix, 0.5, Animation.LOOP_LINEAR, [
		[0.0, Vector3(0, 0.0, 0), {"pelvis": Vector3(20, 0, 0), "spine_02": Vector3(10, 0, 0), "Head": Vector3(-18, 0, 0), "thigh_l": Vector3(-42, 0, 6), "calf_l": Vector3(68, 0, 0), "thigh_r": Vector3(-28, 0, -6), "calf_r": Vector3(36, 0, 0), "upperarm_l": Vector3(30, 0, -36), "lowerarm_l": Vector3(-40, 0, 0)}],
		[0.5, Vector3(0, 0.0, 0), {"pelvis": Vector3(20, 0, 0), "spine_02": Vector3(10, 0, 0), "Head": Vector3(-18, 0, 0), "thigh_l": Vector3(-42, 0, 6), "calf_l": Vector3(68, 0, 0), "thigh_r": Vector3(-28, 0, -6), "calf_r": Vector3(36, 0, 0), "upperarm_l": Vector3(30, 0, -36), "lowerarm_l": Vector3(-40, 0, 0)}],
	]))
	_register(lib, "swing_release", _build_clip(skeleton, prefix, 0.45, Animation.LOOP_NONE, [
		[0.0, Vector3(0, 0.0, 0), {"pelvis": Vector3(24, 0, 0), "spine_02": Vector3(14, 0, 0), "thigh_l": Vector3(-54, 0, 8), "calf_l": Vector3(84, 0, 0), "thigh_r": Vector3(-48, 0, -8), "calf_r": Vector3(80, 0, 0), "upperarm_l": Vector3(-35, 0, -30), "upperarm_r": Vector3(-35, 0, 30)}],
		[0.24, Vector3(0, 0.08, 0), {"pelvis": Vector3(-10, 0, 0), "spine_02": Vector3(-14, 0, 0), "Head": Vector3(10, 0, 0), "thigh_l": Vector3(-14, 0, 12), "calf_l": Vector3(24, 0, 0), "thigh_r": Vector3(14, 0, -12), "calf_r": Vector3(22, 0, 0), "upperarm_l": Vector3(10, 0, -66), "upperarm_r": Vector3(10, 0, 66)}],
		[0.45, Vector3(0, 0.0, 0), {"pelvis": Vector3(16, 0, 0), "spine_02": Vector3(-8, 0, 0), "thigh_l": Vector3(-12, 0, 12), "calf_l": Vector3(30, 0, 0), "thigh_r": Vector3(8, 0, -12), "calf_r": Vector3(26, 0, 0), "upperarm_l": Vector3(12, 0, -62), "upperarm_r": Vector3(12, 0, 62)}],
	]))
	_register(lib, "trick_frontflip", _build_clip(skeleton, prefix, 0.56, Animation.LOOP_NONE, [
		[0.0, Vector3(0, 0.0, 0), {"pelvis": Vector3(30, 0, 0), "spine_02": Vector3(24, 0, 0), "thigh_l": Vector3(-80, 0, 6), "calf_l": Vector3(115, 0, 0), "thigh_r": Vector3(-80, 0, -6), "calf_r": Vector3(115, 0, 0), "upperarm_l": Vector3(-48, 0, -18), "lowerarm_l": Vector3(-70, 0, 0), "upperarm_r": Vector3(-48, 0, 18), "lowerarm_r": Vector3(-70, 0, 0)}],
		[0.28, Vector3(0, 0.05, 0), {"pelvis": Vector3(175, 0, 0), "spine_02": Vector3(24, 0, 0), "thigh_l": Vector3(-84, 0, 6), "calf_l": Vector3(118, 0, 0), "thigh_r": Vector3(-84, 0, -6), "calf_r": Vector3(118, 0, 0), "upperarm_l": Vector3(-52, 0, -18), "upperarm_r": Vector3(-52, 0, 18)}],
		[0.56, Vector3(0, 0.0, 0), {"pelvis": Vector3(20, 0, 0), "spine_02": Vector3(-8, 0, 0), "thigh_l": Vector3(-12, 0, 12), "calf_l": Vector3(26, 0, 0), "thigh_r": Vector3(8, 0, -12), "calf_r": Vector3(24, 0, 0), "upperarm_l": Vector3(12, 0, -64), "upperarm_r": Vector3(12, 0, 64)}],
	]))
	_register(lib, "trick_twist", _build_clip(skeleton, prefix, 0.54, Animation.LOOP_NONE, [
		[0.0, Vector3(0, 0.0, 0), {"pelvis": Vector3(10, 0, 0), "spine_02": Vector3(6, 20, 0), "upperarm_l": Vector3(-20, 0, -45), "upperarm_r": Vector3(20, 0, 45), "thigh_l": Vector3(-20, 0, 10), "calf_l": Vector3(45, 0, 0)}],
		[0.27, Vector3(0, 0.06, 0), {"pelvis": Vector3(14, 175, 16), "spine_02": Vector3(-8, 20, 0), "upperarm_l": Vector3(10, 0, -70), "upperarm_r": Vector3(10, 0, 70), "thigh_l": Vector3(-28, 0, 12), "calf_l": Vector3(56, 0, 0), "thigh_r": Vector3(16, 0, -10), "calf_r": Vector3(24, 0, 0)}],
		[0.54, Vector3(0, 0.0, 0), {"pelvis": Vector3(18, 0, 0), "spine_02": Vector3(-8, 0, 0), "upperarm_l": Vector3(12, 0, -64), "upperarm_r": Vector3(12, 0, 64)}],
	]))
	_register(lib, "trick_dive", _build_clip(skeleton, prefix, 0.6, Animation.LOOP_NONE, [
		[0.0, Vector3(0, 0.0, 0), {"pelvis": Vector3(58, 0, 0), "spine_02": Vector3(-18, 0, 0), "Head": Vector3(-34, 0, 0), "upperarm_l": Vector3(40, 0, -42), "upperarm_r": Vector3(40, 0, 42), "thigh_l": Vector3(14, 0, 4), "calf_l": Vector3(22, 0, 0), "thigh_r": Vector3(14, 0, -4), "calf_r": Vector3(22, 0, 0)}],
		[0.35, Vector3(0, 0.0, 0), {"pelvis": Vector3(84, 0, 0), "spine_02": Vector3(-22, 0, 0), "Head": Vector3(-44, 0, 0), "upperarm_l": Vector3(46, 0, -24), "upperarm_r": Vector3(46, 0, 24), "thigh_l": Vector3(10, 0, 2), "calf_l": Vector3(10, 0, 0), "thigh_r": Vector3(10, 0, -2), "calf_r": Vector3(10, 0, 0)}],
		[0.6, Vector3(0, 0.0, 0), {"pelvis": Vector3(24, 0, 0), "spine_02": Vector3(-10, 0, 0), "Head": Vector3(-16, 0, 0), "upperarm_l": Vector3(14, 0, -62), "upperarm_r": Vector3(14, 0, 62)}],
	]))
	_register(lib, "wall_run_l", _build_clip(skeleton, prefix, 0.52, Animation.LOOP_LINEAR, [
		[0.0, Vector3(0, -0.06, 0), {"pelvis": Vector3(22, 0, -24), "spine_02": Vector3(10, 8, -8), "Head": Vector3(-18, -8, 16), "thigh_l": Vector3(-46, 0, 6), "calf_l": Vector3(68, 0, 0), "thigh_r": Vector3(32, 0, -6), "calf_r": Vector3(40, 0, 0), "upperarm_l": Vector3(34, 0, -22), "lowerarm_l": Vector3(-65, 0, 0), "upperarm_r": Vector3(-36, 0, 26), "lowerarm_r": Vector3(-68, 0, 0)}],
		[0.26, Vector3(0, -0.02, 0), {"pelvis": Vector3(22, 0, -24), "spine_02": Vector3(10, -8, -8), "Head": Vector3(-18, 8, 16), "thigh_l": Vector3(32, 0, 6), "calf_l": Vector3(40, 0, 0), "thigh_r": Vector3(-46, 0, -6), "calf_r": Vector3(68, 0, 0), "upperarm_l": Vector3(-36, 0, -22), "lowerarm_l": Vector3(-68, 0, 0), "upperarm_r": Vector3(34, 0, 26), "lowerarm_r": Vector3(-65, 0, 0)}],
		[0.52, Vector3(0, -0.06, 0), {"pelvis": Vector3(22, 0, -24), "spine_02": Vector3(10, 8, -8), "Head": Vector3(-18, -8, 16), "thigh_l": Vector3(-46, 0, 6), "calf_l": Vector3(68, 0, 0), "thigh_r": Vector3(32, 0, -6), "calf_r": Vector3(40, 0, 0), "upperarm_l": Vector3(34, 0, -22), "lowerarm_l": Vector3(-65, 0, 0), "upperarm_r": Vector3(-36, 0, 26), "lowerarm_r": Vector3(-68, 0, 0)}],
	]))
	_register(lib, "wall_run_r", _build_clip(skeleton, prefix, 0.52, Animation.LOOP_LINEAR, [
		[0.0, Vector3(0, -0.06, 0), {"pelvis": Vector3(22, 0, 24), "spine_02": Vector3(10, -8, 8), "Head": Vector3(-18, 8, -16), "thigh_l": Vector3(32, 0, 6), "calf_l": Vector3(40, 0, 0), "thigh_r": Vector3(-46, 0, -6), "calf_r": Vector3(68, 0, 0), "upperarm_l": Vector3(-36, 0, -26), "lowerarm_l": Vector3(-68, 0, 0), "upperarm_r": Vector3(34, 0, 22), "lowerarm_r": Vector3(-65, 0, 0)}],
		[0.26, Vector3(0, -0.02, 0), {"pelvis": Vector3(22, 0, 24), "spine_02": Vector3(10, 8, 8), "Head": Vector3(-18, -8, -16), "thigh_l": Vector3(-46, 0, 6), "calf_l": Vector3(68, 0, 0), "thigh_r": Vector3(32, 0, -6), "calf_r": Vector3(40, 0, 0), "upperarm_l": Vector3(34, 0, -26), "lowerarm_l": Vector3(-65, 0, 0), "upperarm_r": Vector3(-36, 0, 22), "lowerarm_r": Vector3(-68, 0, 0)}],
		[0.52, Vector3(0, -0.06, 0), {"pelvis": Vector3(22, 0, 24), "spine_02": Vector3(10, -8, 8), "Head": Vector3(-18, 8, -16), "thigh_l": Vector3(32, 0, 6), "calf_l": Vector3(40, 0, 0), "thigh_r": Vector3(-46, 0, -6), "calf_r": Vector3(68, 0, 0), "upperarm_l": Vector3(-36, 0, -26), "lowerarm_l": Vector3(-68, 0, 0), "upperarm_r": Vector3(34, 0, 22), "lowerarm_r": Vector3(-65, 0, 0)}],
	]))

	# --- Pass 4: Superhero hit tumble, knocked down, and get-up ---
	_register(lib, "tumble_back", _build_clip(skeleton, prefix, 0.72, Animation.LOOP_LINEAR, [
		[0.0, Vector3(0, 0.0, 0), {"pelvis": Vector3(-48, 0, -10), "spine_02": Vector3(-24, 0, 8), "Head": Vector3(-18, 0, 0), "upperarm_l": Vector3(-46, 0, -58), "lowerarm_l": Vector3(-35, 0, 0), "upperarm_r": Vector3(-34, 0, 64), "lowerarm_r": Vector3(-42, 0, 0), "thigh_l": Vector3(-34, 0, 18), "calf_l": Vector3(48, 0, 0), "thigh_r": Vector3(-16, 0, -14), "calf_r": Vector3(34, 0, 0)}],
		[0.36, Vector3(0, 0.0, 0), {"pelvis": Vector3(-56, 8, 12), "spine_02": Vector3(-28, -8, -8), "Head": Vector3(-24, 6, 0), "upperarm_l": Vector3(-28, 0, -72), "lowerarm_l": Vector3(-48, 0, 0), "upperarm_r": Vector3(-52, 0, 52), "lowerarm_r": Vector3(-26, 0, 0), "thigh_l": Vector3(-18, 0, 14), "calf_l": Vector3(30, 0, 0), "thigh_r": Vector3(-40, 0, -18), "calf_r": Vector3(56, 0, 0)}],
		[0.72, Vector3(0, 0.0, 0), {"pelvis": Vector3(-48, 0, -10), "spine_02": Vector3(-24, 0, 8), "Head": Vector3(-18, 0, 0), "upperarm_l": Vector3(-46, 0, -58), "lowerarm_l": Vector3(-35, 0, 0), "upperarm_r": Vector3(-34, 0, 64), "lowerarm_r": Vector3(-42, 0, 0), "thigh_l": Vector3(-34, 0, 18), "calf_l": Vector3(48, 0, 0), "thigh_r": Vector3(-16, 0, -14), "calf_r": Vector3(34, 0, 0)}],
	]))
	_register(lib, "down_ground", _build_clip(skeleton, prefix, 1.2, Animation.LOOP_LINEAR, [
		[0.0, Vector3(0, -0.76, 0), {"pelvis": Vector3(-84, 8, 12), "spine_02": Vector3(8, 0, 0), "Head": Vector3(16, -12, 0), "upperarm_l": Vector3(-16, 0, -54), "lowerarm_l": Vector3(-42, 0, 0), "upperarm_r": Vector3(-42, 0, 26), "lowerarm_r": Vector3(-68, 0, 0), "thigh_l": Vector3(-24, 0, 14), "calf_l": Vector3(52, 0, 0), "thigh_r": Vector3(-8, 0, -12), "calf_r": Vector3(18, 0, 0)}],
		[0.6, Vector3(0, -0.74, 0), {"pelvis": Vector3(-82, 8, 10), "spine_02": Vector3(12, 0, 0), "Head": Vector3(20, -8, 0), "upperarm_l": Vector3(-18, 0, -50), "lowerarm_l": Vector3(-44, 0, 0), "upperarm_r": Vector3(-38, 0, 28), "lowerarm_r": Vector3(-64, 0, 0), "thigh_l": Vector3(-26, 0, 14), "calf_l": Vector3(56, 0, 0), "thigh_r": Vector3(-8, 0, -12), "calf_r": Vector3(20, 0, 0)}],
		[1.2, Vector3(0, -0.76, 0), {"pelvis": Vector3(-84, 8, 12), "spine_02": Vector3(8, 0, 0), "Head": Vector3(16, -12, 0), "upperarm_l": Vector3(-16, 0, -54), "lowerarm_l": Vector3(-42, 0, 0), "upperarm_r": Vector3(-42, 0, 26), "lowerarm_r": Vector3(-68, 0, 0), "thigh_l": Vector3(-24, 0, 14), "calf_l": Vector3(52, 0, 0), "thigh_r": Vector3(-8, 0, -12), "calf_r": Vector3(18, 0, 0)}],
	]))
	_register(lib, "get_up", _build_clip(skeleton, prefix, 0.65, Animation.LOOP_NONE, [
		[0.0, Vector3(0, -0.74, 0), {"pelvis": Vector3(-78, 8, 10), "spine_02": Vector3(14, 0, 0), "Head": Vector3(22, 0, 0), "upperarm_r": Vector3(-36, 0, 24), "lowerarm_r": Vector3(-56, 0, 0), "thigh_l": Vector3(-32, 0, 12), "calf_l": Vector3(62, 0, 0)}],
		[0.28, Vector3(0, -0.38, 0), {"pelvis": Vector3(32, 0, 0), "spine_02": Vector3(16, 0, 0), "Head": Vector3(-30, 0, 0), "thigh_l": Vector3(-72, 0, 10), "calf_l": Vector3(96, 0, 0), "thigh_r": Vector3(-24, 0, -8), "calf_r": Vector3(84, 0, 0), "upperarm_r": Vector3(-46, 0, 14), "upperarm_l": Vector3(20, 0, -30)}],
		[0.65, Vector3(0, 0.0, 0), {"pelvis": Vector3(0, 0, 0), "spine_02": Vector3(0, 0, 0), "Head": Vector3(0, 0, 0), "thigh_l": Vector3(0, 0, 0), "calf_l": Vector3(0, 0, 0), "thigh_r": Vector3(0, 0, 0), "calf_r": Vector3(0, 0, 0), "upperarm_r": Vector3(0, 0, 0), "upperarm_l": Vector3(0, 0, 0)}],
	]))

	# --- Pass 10: Combo cycling & distinct hit reactions (no move looks identical 3x running) ---
	_register(lib, "attack_combo_a", _build_clip(skeleton, prefix, 0.36, Animation.LOOP_NONE, [
		[0.0, Vector3.ZERO, {"spine_02": Vector3(4, -22, 0), "upperarm_r": Vector3(-84, 18, 22), "lowerarm_r": Vector3(-26, 0, 0), "upperarm_l": Vector3(20, 0, -28)}],
		[0.14, Vector3.ZERO, {"spine_02": Vector3(8, 28, -4), "upperarm_r": Vector3(-92, -34, 10), "lowerarm_r": Vector3(-10, 0, 0), "upperarm_l": Vector3(28, 0, -34)}],
		[0.36, Vector3.ZERO, {"spine_02": Vector3(0, 0, 0), "upperarm_r": Vector3(0, 0, 0), "lowerarm_r": Vector3(0, 0, 0), "upperarm_l": Vector3(0, 0, 0)}],
	]))
	_register(lib, "attack_combo_b", _build_clip(skeleton, prefix, 0.38, Animation.LOOP_NONE, [
		[0.0, Vector3.ZERO, {"spine_02": Vector3(4, 24, 0), "upperarm_l": Vector3(-86, -18, -22), "lowerarm_l": Vector3(-24, 0, 0), "upperarm_r": Vector3(22, 0, 26)}],
		[0.16, Vector3.ZERO, {"spine_02": Vector3(8, -26, 5), "upperarm_l": Vector3(-94, 32, -8), "lowerarm_l": Vector3(-12, 0, 0), "upperarm_r": Vector3(26, 0, 32)}],
		[0.38, Vector3.ZERO, {"spine_02": Vector3(0, 0, 0), "upperarm_l": Vector3(0, 0, 0), "lowerarm_l": Vector3(0, 0, 0), "upperarm_r": Vector3(0, 0, 0)}],
	]))
	_register(lib, "attack_combo_c", _build_clip(skeleton, prefix, 0.44, Animation.LOOP_NONE, [
		[0.0, Vector3.ZERO, {"spine_02": Vector3(-14, 0, 0), "upperarm_l": Vector3(-120, 0, -24), "upperarm_r": Vector3(-120, 0, 24), "Head": Vector3(-10, 0, 0)}],
		[0.18, Vector3.ZERO, {"spine_02": Vector3(22, 0, 0), "upperarm_l": Vector3(-52, 16, -12), "upperarm_r": Vector3(-52, -16, 12), "Head": Vector3(12, 0, 0)}],
		[0.44, Vector3.ZERO, {"spine_02": Vector3(0, 0, 0), "upperarm_l": Vector3(0, 0, 0), "upperarm_r": Vector3(0, 0, 0), "Head": Vector3(0, 0, 0)}],
	]))
	# --- Stronger hit reactions (clearly readable torso snap & arm recoil, no longer near-idle) ---
	_register(lib, "hit_react_l", _build_clip(skeleton, prefix, 0.34, Animation.LOOP_NONE, [
		[0.0, Vector3(0, -0.06, 0), {"pelvis": Vector3(-8, 16, -12), "spine_01": Vector3(-12, 18, -14), "spine_02": Vector3(-18, 28, -22), "Head": Vector3(-22, 34, -20), "upperarm_l": Vector3(-52, 0, -68), "lowerarm_l": Vector3(-42, 0, 0), "upperarm_r": Vector3(28, 0, 44)}],
		[0.14, Vector3(0, -0.04, 0), {"pelvis": Vector3(-6, 12, -8), "spine_02": Vector3(-14, 22, -16), "Head": Vector3(-18, 26, -14), "upperarm_l": Vector3(-36, 0, -52), "upperarm_r": Vector3(18, 0, 32)}],
		[0.34, Vector3.ZERO, {"pelvis": Vector3.ZERO, "spine_01": Vector3.ZERO, "spine_02": Vector3.ZERO, "Head": Vector3.ZERO, "upperarm_l": Vector3.ZERO, "lowerarm_l": Vector3.ZERO, "upperarm_r": Vector3.ZERO}],
	]))
	_register(lib, "hit_react_r", _build_clip(skeleton, prefix, 0.34, Animation.LOOP_NONE, [
		[0.0, Vector3(0, -0.06, 0), {"pelvis": Vector3(-8, -16, 12), "spine_01": Vector3(-12, -18, 14), "spine_02": Vector3(-18, -28, 22), "Head": Vector3(-22, -34, 20), "upperarm_r": Vector3(-52, 0, 68), "lowerarm_r": Vector3(-42, 0, 0), "upperarm_l": Vector3(28, 0, -44)}],
		[0.14, Vector3(0, -0.04, 0), {"pelvis": Vector3(-6, -12, 8), "spine_02": Vector3(-14, -22, 16), "Head": Vector3(-18, -26, 14), "upperarm_r": Vector3(-36, 0, 52), "upperarm_l": Vector3(18, 0, -32)}],
		[0.34, Vector3.ZERO, {"pelvis": Vector3.ZERO, "spine_01": Vector3.ZERO, "spine_02": Vector3.ZERO, "Head": Vector3.ZERO, "upperarm_r": Vector3.ZERO, "lowerarm_r": Vector3.ZERO, "upperarm_l": Vector3.ZERO}],
	]))
	_register(lib, "hit_react_back", _build_clip(skeleton, prefix, 0.38, Animation.LOOP_NONE, [
		[0.0, Vector3(0, -0.08, 0), {"pelvis": Vector3(-18, 0, 0), "spine_01": Vector3(-18, 0, 0), "spine_02": Vector3(-34, 0, 0), "Head": Vector3(-36, 0, 0), "upperarm_l": Vector3(-56, 0, -58), "lowerarm_l": Vector3(-38, 0, 0), "upperarm_r": Vector3(-56, 0, 58), "lowerarm_r": Vector3(-38, 0, 0)}],
		[0.16, Vector3(0, -0.05, 0), {"pelvis": Vector3(-12, 0, 0), "spine_02": Vector3(-24, 0, 0), "Head": Vector3(-24, 0, 0), "upperarm_l": Vector3(-38, 0, -42), "upperarm_r": Vector3(-38, 0, 42)}],
		[0.38, Vector3.ZERO, {"pelvis": Vector3.ZERO, "spine_01": Vector3.ZERO, "spine_02": Vector3.ZERO, "Head": Vector3.ZERO, "upperarm_l": Vector3.ZERO, "lowerarm_l": Vector3.ZERO, "upperarm_r": Vector3.ZERO, "lowerarm_r": Vector3.ZERO}],
	]))

	# --- Addendum 1C: Real kick clip for punt (replaces slide stand-in), carry/flail/slip/hop, and Heroes 4-6 fixes ---
	_register(lib, "punt_kick", _build_clip(skeleton, prefix, 0.44, Animation.LOOP_NONE, [
		[0.0, Vector3(0, -0.04, 0), {"pelvis": Vector3(-8, -14, 0), "spine_02": Vector3(-10, 12, 0), "thigh_r": Vector3(36, 0, -4), "calf_r": Vector3(68, 0, 0), "upperarm_l": Vector3(-32, 0, -34), "upperarm_r": Vector3(26, 0, 28)}],
		[0.15, Vector3(0, 0.04, 0), {"pelvis": Vector3(-22, 18, -8), "spine_02": Vector3(-16, -16, 6), "thigh_r": Vector3(-92, 0, -4), "calf_r": Vector3(8, 0, 0), "foot_r": Vector3(36, 0, 0), "thigh_l": Vector3(10, 0, 4), "calf_l": Vector3(12, 0, 0), "upperarm_l": Vector3(34, 0, -48), "upperarm_r": Vector3(-42, 0, 42)}],
		[0.44, Vector3.ZERO, {"pelvis": Vector3.ZERO, "spine_02": Vector3.ZERO, "thigh_r": Vector3.ZERO, "calf_r": Vector3.ZERO, "foot_r": Vector3.ZERO, "thigh_l": Vector3.ZERO, "calf_l": Vector3.ZERO, "upperarm_l": Vector3.ZERO, "upperarm_r": Vector3.ZERO}],
	]))
	_register(lib, "long_fall_flail", _build_clip(skeleton, prefix, 0.64, Animation.LOOP_LINEAR, [
		[0.0, Vector3.ZERO, {"pelvis": Vector3(-18, 0, -10), "spine_02": Vector3(-16, 10, 0), "upperarm_l": Vector3(-130, 0, -50), "upperarm_r": Vector3(-60, 0, 72), "thigh_l": Vector3(-52, 0, 14), "calf_l": Vector3(64, 0, 0), "thigh_r": Vector3(18, 0, -12), "calf_r": Vector3(24, 0, 0)}],
		[0.32, Vector3.ZERO, {"pelvis": Vector3(-14, 0, 10), "spine_02": Vector3(-12, -10, 0), "upperarm_l": Vector3(-60, 0, -72), "upperarm_r": Vector3(-130, 0, 50), "thigh_l": Vector3(18, 0, 12), "calf_l": Vector3(24, 0, 0), "thigh_r": Vector3(-52, 0, -14), "calf_r": Vector3(64, 0, 0)}],
		[0.64, Vector3.ZERO, {"pelvis": Vector3(-18, 0, -10), "spine_02": Vector3(-16, 10, 0), "upperarm_l": Vector3(-130, 0, -50), "upperarm_r": Vector3(-60, 0, 72), "thigh_l": Vector3(-52, 0, 14), "calf_l": Vector3(64, 0, 0), "thigh_r": Vector3(18, 0, -12), "calf_r": Vector3(24, 0, 0)}],
	]))
	_register(lib, "carry_ally", _build_clip(skeleton, prefix, 1.0, Animation.LOOP_LINEAR, [
		[0.0, Vector3.ZERO, {"spine_02": Vector3(8, 0, 0), "upperarm_l": Vector3(-64, 24, -18), "lowerarm_l": Vector3(-72, 0, 0), "upperarm_r": Vector3(-64, -24, 18), "lowerarm_r": Vector3(-72, 0, 0)}],
		[1.0, Vector3.ZERO, {"spine_02": Vector3(8, 0, 0), "upperarm_l": Vector3(-64, 24, -18), "lowerarm_l": Vector3(-72, 0, 0), "upperarm_r": Vector3(-64, -24, 18), "lowerarm_r": Vector3(-72, 0, 0)}],
	]))
	_register(lib, "rootcaller_hover", _build_clip(skeleton, prefix, 1.8, Animation.LOOP_LINEAR, [
		[0.0, Vector3(0, 0.06, 0), {"pelvis": Vector3(-6, 0, 0), "spine_02": Vector3(-6, 0, 0), "Head": Vector3(6, 0, 0), "upperarm_l": Vector3(-42, 0, -58), "lowerarm_l": Vector3(-38, 0, 0), "upperarm_r": Vector3(-42, 0, 58), "lowerarm_r": Vector3(-38, 0, 0), "thigh_l": Vector3(-56, 18, 22), "calf_l": Vector3(92, 0, 0), "thigh_r": Vector3(-48, -18, -22), "calf_r": Vector3(86, 0, 0)}],
		[0.9, Vector3(0, 0.14, 0), {"pelvis": Vector3(-8, 0, 0), "spine_02": Vector3(-8, 0, 0), "Head": Vector3(8, 0, 0), "upperarm_l": Vector3(-48, 0, -66), "lowerarm_l": Vector3(-32, 0, 0), "upperarm_r": Vector3(-48, 0, 66), "lowerarm_r": Vector3(-32, 0, 0), "thigh_l": Vector3(-60, 18, 24), "calf_l": Vector3(96, 0, 0), "thigh_r": Vector3(-52, -18, -24), "calf_r": Vector3(90, 0, 0)}],
		[1.8, Vector3(0, 0.06, 0), {"pelvis": Vector3(-6, 0, 0), "spine_02": Vector3(-6, 0, 0), "Head": Vector3(6, 0, 0), "upperarm_l": Vector3(-42, 0, -58), "lowerarm_l": Vector3(-38, 0, 0), "upperarm_r": Vector3(-42, 0, 58), "lowerarm_r": Vector3(-38, 0, 0), "thigh_l": Vector3(-56, 18, 22), "calf_l": Vector3(92, 0, 0), "thigh_r": Vector3(-48, -18, -22), "calf_r": Vector3(86, 0, 0)}],
	]))
	_register(lib, "rootcaller_flight_cruise", _build_clip(skeleton, prefix, 1.2, Animation.LOOP_LINEAR, [
		[0.0, Vector3(0, 0.06, 0), {"pelvis": Vector3(22, 0, 0), "spine_02": Vector3(-12, 0, 0), "Head": Vector3(-14, 0, 0), "upperarm_l": Vector3(-28, 0, -66), "lowerarm_l": Vector3(-26, 0, 0), "upperarm_r": Vector3(-28, 0, 66), "lowerarm_r": Vector3(-26, 0, 0), "thigh_l": Vector3(-28, 0, 10), "calf_l": Vector3(54, 0, 0), "thigh_r": Vector3(12, 0, -10), "calf_r": Vector3(22, 0, 0)}],
		[0.6, Vector3(0, 0.12, 0), {"pelvis": Vector3(26, 0, 0), "spine_02": Vector3(-14, 0, 0), "Head": Vector3(-16, 0, 0), "upperarm_l": Vector3(-34, 0, -72), "lowerarm_l": Vector3(-22, 0, 0), "upperarm_r": Vector3(-34, 0, 72), "lowerarm_r": Vector3(-22, 0, 0), "thigh_l": Vector3(-32, 0, 10), "calf_l": Vector3(60, 0, 0), "thigh_r": Vector3(16, 0, -10), "calf_r": Vector3(26, 0, 0)}],
		[1.2, Vector3(0, 0.06, 0), {"pelvis": Vector3(22, 0, 0), "spine_02": Vector3(-12, 0, 0), "Head": Vector3(-14, 0, 0), "upperarm_l": Vector3(-28, 0, -66), "lowerarm_l": Vector3(-26, 0, 0), "upperarm_r": Vector3(-28, 0, 66), "lowerarm_r": Vector3(-26, 0, 0), "thigh_l": Vector3(-28, 0, 10), "calf_l": Vector3(54, 0, 0), "thigh_r": Vector3(12, 0, -10), "calf_r": Vector3(22, 0, 0)}],
	]))
	_register(lib, "rootcaller_flight_boost", _build_clip(skeleton, prefix, 0.9, Animation.LOOP_LINEAR, [
		[0.0, Vector3(0, 0.04, 0), {"pelvis": Vector3(44, 0, 0), "spine_02": Vector3(-18, 0, 0), "Head": Vector3(-24, 0, 0), "upperarm_l": Vector3(-84, 0, -34), "lowerarm_l": Vector3(-14, 0, 0), "upperarm_r": Vector3(-84, 0, 34), "lowerarm_r": Vector3(-14, 0, 0), "thigh_l": Vector3(14, 0, 6), "calf_l": Vector3(24, 0, 0), "thigh_r": Vector3(-18, 0, -6), "calf_r": Vector3(42, 0, 0)}],
		[0.45, Vector3(0, 0.08, 0), {"pelvis": Vector3(48, 0, 0), "spine_02": Vector3(-20, 0, 0), "Head": Vector3(-26, 0, 0), "upperarm_l": Vector3(-88, 0, -38), "lowerarm_l": Vector3(-10, 0, 0), "upperarm_r": Vector3(-88, 0, 38), "lowerarm_r": Vector3(-10, 0, 0), "thigh_l": Vector3(18, 0, 6), "calf_l": Vector3(28, 0, 0), "thigh_r": Vector3(-22, 0, -6), "calf_r": Vector3(46, 0, 0)}],
		[0.9, Vector3(0, 0.04, 0), {"pelvis": Vector3(44, 0, 0), "spine_02": Vector3(-18, 0, 0), "Head": Vector3(-24, 0, 0), "upperarm_l": Vector3(-84, 0, -34), "lowerarm_l": Vector3(-14, 0, 0), "upperarm_r": Vector3(-84, 0, 34), "lowerarm_r": Vector3(-14, 0, 0), "thigh_l": Vector3(14, 0, 6), "calf_l": Vector3(24, 0, 0), "thigh_r": Vector3(-18, 0, -6), "calf_r": Vector3(42, 0, 0)}],
	]))
	_register(lib, "ring_cage", _build_clip(skeleton, prefix, 0.46, Animation.LOOP_NONE, [
		[0.0, Vector3.ZERO, {"spine_02": Vector3(-10, 0, 0), "upperarm_l": Vector3(-132, 16, -24), "lowerarm_l": Vector3(-22, 0, 0), "upperarm_r": Vector3(-132, -16, 24), "lowerarm_r": Vector3(-22, 0, 0)}],
		[0.20, Vector3.ZERO, {"spine_02": Vector3(8, 0, 0), "upperarm_l": Vector3(-76, -20, -78), "lowerarm_l": Vector3(-12, 0, 0), "upperarm_r": Vector3(-76, 20, 78), "lowerarm_r": Vector3(-12, 0, 0)}],
		[0.46, Vector3.ZERO, {"spine_02": Vector3.ZERO, "upperarm_l": Vector3.ZERO, "lowerarm_l": Vector3.ZERO, "upperarm_r": Vector3.ZERO, "lowerarm_r": Vector3.ZERO}],
	]))
	_register(lib, "hex_staff_a", _build_clip(skeleton, prefix, 0.36, Animation.LOOP_NONE, [
		[0.0, Vector3.ZERO, {"spine_02": Vector3(6, -24, 0), "upperarm_r": Vector3(0, 32, 34), "lowerarm_r": Vector3(0, 48, 0), "upperarm_l": Vector3(0, -36, -48), "lowerarm_l": Vector3(0, -52, 0)}],
		[0.14, Vector3.ZERO, {"spine_02": Vector3(12, 26, 0), "upperarm_r": Vector3(0, 74, 18), "lowerarm_r": Vector3(0, 14, 0), "upperarm_l": Vector3(0, 18, -56), "lowerarm_l": Vector3(0, -34, 0)}],
		[0.36, Vector3.ZERO, {"spine_02": Vector3.ZERO, "upperarm_r": Vector3(0, 20, 56), "lowerarm_r": Vector3(0, 24, 0), "upperarm_l": Vector3(0, -18, -58), "lowerarm_l": Vector3(0, -24, 0)}],
	]))
	_register(lib, "hex_staff_b", _build_clip(skeleton, prefix, 0.38, Animation.LOOP_NONE, [
		[0.0, Vector3.ZERO, {"spine_02": Vector3(-8, 18, 0), "upperarm_r": Vector3(0, 42, -38), "lowerarm_r": Vector3(0, 38, 0), "upperarm_l": Vector3(0, -28, -52), "lowerarm_l": Vector3(0, -44, 0)}],
		[0.16, Vector3.ZERO, {"spine_02": Vector3(16, -16, 0), "upperarm_r": Vector3(0, 68, 28), "lowerarm_r": Vector3(0, 12, 0), "upperarm_l": Vector3(0, 22, -56), "lowerarm_l": Vector3(0, -32, 0)}],
		[0.38, Vector3.ZERO, {"spine_02": Vector3.ZERO, "upperarm_r": Vector3(0, 20, 56), "lowerarm_r": Vector3(0, 24, 0), "upperarm_l": Vector3(0, -18, -58), "lowerarm_l": Vector3(0, -24, 0)}],
	]))
	_register(lib, "hex_staff_heavy", _build_clip(skeleton, prefix, 0.52, Animation.LOOP_NONE, [
		[0.0, Vector3.ZERO, {"spine_02": Vector3(-16, -12, 0), "upperarm_r": Vector3(0, 36, -64), "lowerarm_r": Vector3(0, 28, 0), "upperarm_l": Vector3(0, -44, -22), "lowerarm_l": Vector3(0, -42, 0)}],
		[0.20, Vector3.ZERO, {"spine_02": Vector3(24, 14, 0), "upperarm_r": Vector3(0, 76, 36), "lowerarm_r": Vector3(0, 10, 0), "upperarm_l": Vector3(0, -22, -58), "lowerarm_l": Vector3(0, -36, 0)}],
		[0.52, Vector3.ZERO, {"spine_02": Vector3.ZERO, "upperarm_r": Vector3(0, 20, 56), "lowerarm_r": Vector3(0, 24, 0), "upperarm_l": Vector3(0, -18, -58), "lowerarm_l": Vector3(0, -24, 0)}],
	]))
	_register(lib, "card_flick_a", _build_clip(skeleton, prefix, 0.30, Animation.LOOP_NONE, [
		[0.0, Vector3.ZERO, {"spine_02": Vector3(6, -18, 0), "upperarm_l": Vector3(0, -56, -26), "lowerarm_l": Vector3(0, -68, 0), "upperarm_r": Vector3(0, 18, 52), "lowerarm_r": Vector3(0, 38, 0)}],
		[0.12, Vector3.ZERO, {"spine_02": Vector3(10, 22, 0), "upperarm_l": Vector3(0, -82, -10), "lowerarm_l": Vector3(0, -8, 0), "upperarm_r": Vector3(0, -10, 56), "lowerarm_r": Vector3(0, 28, 0)}],
		[0.30, Vector3.ZERO, {"spine_02": Vector3.ZERO, "upperarm_l": Vector3(0, -18, -58), "lowerarm_l": Vector3(0, -24, 0), "upperarm_r": Vector3(0, 20, 56), "lowerarm_r": Vector3(0, 24, 0)}],
	]))
	_register(lib, "card_flick_b", _build_clip(skeleton, prefix, 0.30, Animation.LOOP_NONE, [
		[0.0, Vector3.ZERO, {"spine_02": Vector3(6, 18, 0), "upperarm_r": Vector3(0, 56, 26), "lowerarm_r": Vector3(0, 68, 0), "upperarm_l": Vector3(0, -18, -52), "lowerarm_l": Vector3(0, -38, 0)}],
		[0.12, Vector3.ZERO, {"spine_02": Vector3(10, -22, 0), "upperarm_r": Vector3(0, 82, 10), "lowerarm_r": Vector3(0, 8, 0), "upperarm_l": Vector3(0, 10, -56), "lowerarm_l": Vector3(0, -28, 0)}],
		[0.30, Vector3.ZERO, {"spine_02": Vector3.ZERO, "upperarm_r": Vector3(0, 20, 56), "lowerarm_r": Vector3(0, 24, 0), "upperarm_l": Vector3(0, -18, -58), "lowerarm_l": Vector3(0, -24, 0)}],
	]))

	# --- Feel Pass: Petrel three-point superhero landing ---
	_register(lib, "superhero_landing", _build_clip(skeleton, prefix, 0.72, Animation.LOOP_NONE, [
		[0.0, Vector3(0, -0.34, 0), {"pelvis": Vector3(38, 10, 0), "spine_01": Vector3(20, 0, 0), "spine_02": Vector3(18, -8, 0), "Head": Vector3(-38, 0, 0), "thigh_l": Vector3(-86, 0, 14), "calf_l": Vector3(106, 0, 0), "thigh_r": Vector3(22, 0, -10), "calf_r": Vector3(114, 0, 0), "upperarm_r": Vector3(-62, 6, 8), "lowerarm_r": Vector3(-8, 0, 0), "upperarm_l": Vector3(44, 0, -52), "lowerarm_l": Vector3(-32, 0, 0)}],
		[0.24, Vector3(0, -0.46, 0), {"pelvis": Vector3(42, 12, 0), "spine_01": Vector3(22, 0, 0), "spine_02": Vector3(16, -10, 0), "Head": Vector3(-44, -6, 0), "thigh_l": Vector3(-92, 0, 16), "calf_l": Vector3(112, 0, 0), "thigh_r": Vector3(28, 0, -12), "calf_r": Vector3(118, 0, 0), "upperarm_r": Vector3(-66, 8, 6), "lowerarm_r": Vector3(-6, 0, 0), "upperarm_l": Vector3(50, 0, -58), "lowerarm_l": Vector3(-28, 0, 0)}],
		[0.48, Vector3(0, -0.36, 0), {"pelvis": Vector3(30, 6, 0), "spine_01": Vector3(12, 0, 0), "spine_02": Vector3(6, -4, 0), "Head": Vector3(-16, 0, 0), "thigh_l": Vector3(-64, 0, 12), "calf_l": Vector3(82, 0, 0), "thigh_r": Vector3(8, 0, -8), "calf_r": Vector3(72, 0, 0), "upperarm_r": Vector3(-32, 0, 12), "upperarm_l": Vector3(28, 0, -34)}],
		[0.72, Vector3(0, 0.0, 0), {"pelvis": Vector3(0, 0, 0), "spine_01": Vector3(0, 0, 0), "spine_02": Vector3(0, 0, 0), "Head": Vector3(0, 0, 0), "thigh_l": Vector3(0, 0, 0), "calf_l": Vector3(0, 0, 0), "thigh_r": Vector3(0, 0, 0), "calf_r": Vector3(0, 0, 0), "upperarm_r": Vector3(0, 0, 0), "lowerarm_r": Vector3(0, 0, 0), "upperarm_l": Vector3(0, 0, 0), "lowerarm_l": Vector3(0, 0, 0)}],
	]))

	# --- Grit Pass Stage 4: Petrel Repulsor Guard / brace (staggered defensive brace stance behind front energy shield) ---
	_register(lib, "repulsor_guard", _build_clip(skeleton, prefix, 0.90, Animation.LOOP_NONE, [
		[0.0, Vector3(0, -0.10, 0), {"pelvis": Vector3(12, 14, 0), "spine_01": Vector3(8, 8, -3), "spine_02": Vector3(8, 8, -3), "Head": Vector3(-8, -16, 0), "thigh_l": Vector3(-28, 6, 8), "calf_l": Vector3(44, 0, 0), "thigh_r": Vector3(16, -6, -10), "calf_r": Vector3(24, 0, 0), "upperarm_l": Vector3(0, 56, -32), "lowerarm_l": Vector3(0, 66, 0), "upperarm_r": Vector3(0, -56, 32), "lowerarm_r": Vector3(0, -66, 0)}],
		[0.18, Vector3(0, -0.14, 0), {"pelvis": Vector3(16, 18, 0), "spine_01": Vector3(10, 10, -4), "spine_02": Vector3(10, 10, -4), "Head": Vector3(-10, -20, 0), "thigh_l": Vector3(-34, 8, 10), "calf_l": Vector3(52, 0, 0), "thigh_r": Vector3(20, -8, -12), "calf_r": Vector3(30, 0, 0), "upperarm_l": Vector3(0, 64, -36), "lowerarm_l": Vector3(0, 74, 0), "upperarm_r": Vector3(0, -64, 36), "lowerarm_r": Vector3(0, -74, 0)}],
		[0.72, Vector3(0, -0.14, 0), {"pelvis": Vector3(16, 18, 0), "spine_01": Vector3(10, 10, -4), "spine_02": Vector3(10, 10, -4), "Head": Vector3(-10, -20, 0), "thigh_l": Vector3(-34, 8, 10), "calf_l": Vector3(52, 0, 0), "thigh_r": Vector3(20, -8, -12), "calf_r": Vector3(30, 0, 0), "upperarm_l": Vector3(0, 64, -36), "lowerarm_l": Vector3(0, 74, 0), "upperarm_r": Vector3(0, -64, 36), "lowerarm_r": Vector3(0, -74, 0)}],
		[0.90, Vector3(0, 0.0, 0), {"pelvis": Vector3(6, -8, 0), "spine_01": Vector3(4, -4, 0), "spine_02": Vector3(6, -8, 0), "Head": Vector3(0, 8, 0), "upperarm_l": Vector3(0, 20, -28), "lowerarm_l": Vector3(0, 16, 0), "upperarm_r": Vector3(0, -20, 28), "lowerarm_r": Vector3(0, -16, 0)}],
	]))

	# --- Feel Pass: Tempest upright commanding storm-god flight (distinct from Iron Man) ---
	_register(lib, "tempest_hover", _build_clip(skeleton, prefix, 1.8, Animation.LOOP_LINEAR, [
		[0.0, Vector3(0, 0.0, 0), {"pelvis": Vector3(-6, -8, 0), "spine_01": Vector3(-4, 4, 0), "spine_02": Vector3(-6, 6, 0), "Head": Vector3(8, 0, 0), "upperarm_r": Vector3(-78, 0, 14), "lowerarm_r": Vector3(-22, 0, 0), "upperarm_l": Vector3(14, 0, -28), "lowerarm_l": Vector3(-28, 0, 0), "thigh_l": Vector3(-22, 0, 8), "calf_l": Vector3(38, 0, 0), "thigh_r": Vector3(8, 0, -6), "calf_r": Vector3(14, 0, 0)}],
		[0.9, Vector3(0, 0.08, 0), {"pelvis": Vector3(-8, -6, 0), "spine_01": Vector3(-4, 3, 0), "spine_02": Vector3(-8, 6, 0), "Head": Vector3(10, 0, 0), "upperarm_r": Vector3(-84, 0, 16), "lowerarm_r": Vector3(-18, 0, 0), "upperarm_l": Vector3(18, 0, -34), "lowerarm_l": Vector3(-24, 0, 0), "thigh_l": Vector3(-26, 0, 9), "calf_l": Vector3(44, 0, 0), "thigh_r": Vector3(10, 0, -6), "calf_r": Vector3(18, 0, 0)}],
		[1.8, Vector3(0, 0.0, 0), {"pelvis": Vector3(-6, -8, 0), "spine_01": Vector3(-4, 4, 0), "spine_02": Vector3(-6, 6, 0), "Head": Vector3(8, 0, 0), "upperarm_r": Vector3(-78, 0, 14), "lowerarm_r": Vector3(-22, 0, 0), "upperarm_l": Vector3(14, 0, -28), "lowerarm_l": Vector3(-28, 0, 0), "thigh_l": Vector3(-22, 0, 8), "calf_l": Vector3(38, 0, 0), "thigh_r": Vector3(8, 0, -6), "calf_r": Vector3(14, 0, 0)}],
	]))
	_register(lib, "tempest_flight_cruise", _build_clip(skeleton, prefix, 1.2, Animation.LOOP_LINEAR, [
		[0.0, Vector3(0, 0.0, 0), {"pelvis": Vector3(12, -12, 0), "spine_01": Vector3(-2, 6, 0), "spine_02": Vector3(-6, 10, 0), "neck_01": Vector3(-4, 0, 0), "Head": Vector3(-6, 4, 0), "upperarm_r": Vector3(-104, 4, 8), "lowerarm_r": Vector3(-10, 0, 0), "upperarm_l": Vector3(24, 0, -36), "lowerarm_l": Vector3(-34, 0, 0), "thigh_l": Vector3(-34, 0, 8), "calf_l": Vector3(54, 0, 0), "thigh_r": Vector3(14, 0, -6), "calf_r": Vector3(16, 0, 0), "foot_r": Vector3(22, 0, 0)}],
		[0.6, Vector3(0, 0.05, 0), {"pelvis": Vector3(15, -10, 0), "spine_01": Vector3(-2, 6, 0), "spine_02": Vector3(-8, 10, 0), "neck_01": Vector3(-4, 0, 0), "Head": Vector3(-8, 4, 0), "upperarm_r": Vector3(-108, 4, 10), "lowerarm_r": Vector3(-8, 0, 0), "upperarm_l": Vector3(28, 0, -40), "lowerarm_l": Vector3(-30, 0, 0), "thigh_l": Vector3(-38, 0, 8), "calf_l": Vector3(58, 0, 0), "thigh_r": Vector3(16, 0, -6), "calf_r": Vector3(18, 0, 0), "foot_r": Vector3(26, 0, 0)}],
		[1.2, Vector3(0, 0.0, 0), {"pelvis": Vector3(12, -12, 0), "spine_01": Vector3(-2, 6, 0), "spine_02": Vector3(-6, 10, 0), "neck_01": Vector3(-4, 0, 0), "Head": Vector3(-6, 4, 0), "upperarm_r": Vector3(-104, 4, 8), "lowerarm_r": Vector3(-10, 0, 0), "upperarm_l": Vector3(24, 0, -36), "lowerarm_l": Vector3(-34, 0, 0), "thigh_l": Vector3(-34, 0, 8), "calf_l": Vector3(54, 0, 0), "thigh_r": Vector3(14, 0, -6), "calf_r": Vector3(16, 0, 0), "foot_r": Vector3(22, 0, 0)}],
	]))
	_register(lib, "tempest_flight_boost", _build_clip(skeleton, prefix, 0.9, Animation.LOOP_LINEAR, [
		[0.0, Vector3(0, 0.0, 0), {"pelvis": Vector3(24, -14, 0), "spine_01": Vector3(-4, 8, 0), "spine_02": Vector3(-10, 12, 0), "neck_01": Vector3(-6, 0, 0), "Head": Vector3(-12, 4, 0), "upperarm_r": Vector3(-126, 6, 6), "lowerarm_r": Vector3(-6, 0, 0), "upperarm_l": Vector3(36, 0, -44), "lowerarm_l": Vector3(-30, 0, 0), "thigh_l": Vector3(-44, 0, 8), "calf_l": Vector3(68, 0, 0), "thigh_r": Vector3(22, 0, -6), "calf_r": Vector3(12, 0, 0), "foot_r": Vector3(32, 0, 0)}],
		[0.45, Vector3(0, 0.04, 0), {"pelvis": Vector3(27, -14, 0), "spine_01": Vector3(-4, 8, 0), "spine_02": Vector3(-12, 12, 0), "neck_01": Vector3(-6, 0, 0), "Head": Vector3(-14, 4, 0), "upperarm_r": Vector3(-130, 6, 8), "lowerarm_r": Vector3(-4, 0, 0), "upperarm_l": Vector3(40, 0, -48), "lowerarm_l": Vector3(-26, 0, 0), "thigh_l": Vector3(-48, 0, 8), "calf_l": Vector3(72, 0, 0), "thigh_r": Vector3(24, 0, -6), "calf_r": Vector3(14, 0, 0), "foot_r": Vector3(34, 0, 0)}],
		[0.9, Vector3(0, 0.0, 0), {"pelvis": Vector3(24, -14, 0), "spine_01": Vector3(-4, 8, 0), "spine_02": Vector3(-10, 12, 0), "neck_01": Vector3(-6, 0, 0), "Head": Vector3(-12, 4, 0), "upperarm_r": Vector3(-126, 6, 6), "lowerarm_r": Vector3(-6, 0, 0), "upperarm_l": Vector3(36, 0, -44), "lowerarm_l": Vector3(-30, 0, 0), "thigh_l": Vector3(-44, 0, 8), "calf_l": Vector3(68, 0, 0), "thigh_r": Vector3(22, 0, -6), "calf_r": Vector3(12, 0, 0), "foot_r": Vector3(32, 0, 0)}],
	]))

	# --- Tempest Pass: heavy hammer combo. The blow lands at TempestCombat.SWING_HITS; the weight carries on after it. ---
	_register(lib, "tempest_drive_a", _build_clip(skeleton, prefix, 0.46, Animation.LOOP_NONE, [
		[0.0, Vector3.ZERO, {"spine_02": Vector3(-6, -14, 0), "upperarm_r": Vector3(-60, 0, 26), "lowerarm_r": Vector3(-64, 0, 0), "upperarm_l": Vector3(10, 0, -24)}],
		[0.10, Vector3.ZERO, {"spine_02": Vector3(-12, -30, 0), "Head": Vector3(0, 18, 0), "upperarm_r": Vector3(-96, 0, 34), "lowerarm_r": Vector3(-74, 0, 0), "upperarm_l": Vector3(-14, 0, -30)}],
		[0.17, Vector3.ZERO, {"spine_02": Vector3(18, 22, 0), "Head": Vector3(-8, -12, 0), "upperarm_r": Vector3(-86, -6, 8), "lowerarm_r": Vector3(-8, 0, 0), "upperarm_l": Vector3(30, 0, -36)}],
		[0.27, Vector3.ZERO, {"spine_02": Vector3(24, 32, 0), "Head": Vector3(-12, -18, 0), "upperarm_r": Vector3(-52, -12, -6), "lowerarm_r": Vector3(-12, 0, 0), "upperarm_l": Vector3(34, 0, -38)}],
		[0.46, Vector3.ZERO, {"spine_02": Vector3(4, 8, 0), "Head": Vector3.ZERO, "upperarm_r": Vector3(-14, 0, 4), "lowerarm_r": Vector3(-18, 0, 0), "upperarm_l": Vector3(6, 0, -12)}],
	]))
	_register(lib, "tempest_drive_b", _build_clip(skeleton, prefix, 0.50, Animation.LOOP_NONE, [
		[0.0, Vector3.ZERO, {"spine_02": Vector3(10, 26, 0), "upperarm_r": Vector3(-48, -12, -8), "lowerarm_r": Vector3(-26, 0, 0), "upperarm_l": Vector3(20, 0, -28)}],
		[0.11, Vector3.ZERO, {"spine_02": Vector3(6, 40, 0), "Head": Vector3(0, -24, 0), "upperarm_r": Vector3(-74, -30, -20), "lowerarm_r": Vector3(-58, 0, 0), "upperarm_l": Vector3(30, 0, -34)}],
		[0.19, Vector3.ZERO, {"spine_02": Vector3(12, -18, 0), "Head": Vector3(-6, 12, 0), "upperarm_r": Vector3(-84, 6, 26), "lowerarm_r": Vector3(-8, 0, 0), "upperarm_l": Vector3(-12, 0, -40)}],
		[0.30, Vector3.ZERO, {"spine_02": Vector3(10, -36, 0), "Head": Vector3(-4, 24, 0), "upperarm_r": Vector3(-62, 10, 52), "lowerarm_r": Vector3(-14, 0, 0), "upperarm_l": Vector3(-20, 0, -40)}],
		[0.50, Vector3.ZERO, {"spine_02": Vector3(0, -8, 0), "Head": Vector3.ZERO, "upperarm_r": Vector3(-20, 0, 12), "lowerarm_r": Vector3(-20, 0, 0), "upperarm_l": Vector3(0, 0, -14)}],
	]))
	_register(lib, "tempest_drive_heavy", _build_clip(skeleton, prefix, 0.82, Animation.LOOP_NONE, [
		[0.0, Vector3.ZERO, {"spine_02": Vector3(-4, -12, 0), "upperarm_r": Vector3(-90, 0, 18), "lowerarm_r": Vector3(-50, 0, 0), "upperarm_l": Vector3(-70, 0, -12), "lowerarm_l": Vector3(-50, 0, 0)}],
		[0.24, Vector3(0, 0.03, 0), {"spine_01": Vector3(-8, 0, 0), "spine_02": Vector3(-22, -6, 0), "Head": Vector3(14, 0, 0), "upperarm_r": Vector3(-166, 0, 12), "lowerarm_r": Vector3(-62, 0, 0), "upperarm_l": Vector3(-160, 0, -12), "lowerarm_l": Vector3(-64, 0, 0)}],
		[0.31, Vector3(0, 0.03, 0), {"spine_01": Vector3(-10, 0, 0), "spine_02": Vector3(-24, -6, 0), "Head": Vector3(14, 0, 0), "upperarm_r": Vector3(-170, 0, 12), "lowerarm_r": Vector3(-66, 0, 0), "upperarm_l": Vector3(-164, 0, -12), "lowerarm_l": Vector3(-68, 0, 0)}],
		[0.38, Vector3(0, -0.12, 0), {"spine_01": Vector3(16, 0, 0), "spine_02": Vector3(34, 4, 0), "Head": Vector3(-26, 0, 0), "upperarm_r": Vector3(-62, 0, 6), "lowerarm_r": Vector3(-6, 0, 0), "upperarm_l": Vector3(-58, 0, -6), "lowerarm_l": Vector3(-10, 0, 0), "thigh_l": Vector3(-34, 0, 0), "calf_l": Vector3(40, 0, 0), "thigh_r": Vector3(18, 0, 0), "calf_r": Vector3(22, 0, 0)}],
		[0.56, Vector3(0, -0.13, 0), {"spine_01": Vector3(18, 0, 0), "spine_02": Vector3(36, 4, 0), "Head": Vector3(-28, 0, 0), "upperarm_r": Vector3(-56, 0, 6), "lowerarm_r": Vector3(-8, 0, 0), "upperarm_l": Vector3(-52, 0, -6), "lowerarm_l": Vector3(-12, 0, 0), "thigh_l": Vector3(-36, 0, 0), "calf_l": Vector3(42, 0, 0), "thigh_r": Vector3(18, 0, 0), "calf_r": Vector3(24, 0, 0)}],
		[0.82, Vector3.ZERO, {"spine_01": Vector3.ZERO, "spine_02": Vector3.ZERO, "Head": Vector3.ZERO, "upperarm_r": Vector3(-10, 0, 0), "lowerarm_r": Vector3(-14, 0, 0), "upperarm_l": Vector3.ZERO, "lowerarm_l": Vector3.ZERO, "thigh_l": Vector3.ZERO, "calf_l": Vector3.ZERO, "thigh_r": Vector3.ZERO, "calf_r": Vector3.ZERO}],
	]))

	# --- Feel Pass Cleanup: Remaining missing clips (all 65-joint heroes) ---
	_register(lib, "slope_stance", _build_clip(skeleton, prefix, 1.8, Animation.LOOP_LINEAR, [
		[0.0, Vector3(0, -0.10, 0), {"pelvis": Vector3(10, -8, -10), "spine_01": Vector3(-6, 6, 8), "spine_02": Vector3(-4, 4, 6), "Head": Vector3(0, 4, -4), "thigh_l": Vector3(-34, 0, 16), "calf_l": Vector3(58, 0, 0), "foot_l": Vector3(-18, 0, 14), "thigh_r": Vector3(12, 0, -14), "calf_r": Vector3(14, 0, 0), "foot_r": Vector3(10, 0, -14), "upperarm_l": Vector3(8, 0, -26), "lowerarm_l": Vector3(-24, 0, 0), "upperarm_r": Vector3(-10, 0, 24), "lowerarm_r": Vector3(-18, 0, 0)}],
		[0.9, Vector3(0, -0.12, 0), {"pelvis": Vector3(12, -8, -10), "spine_01": Vector3(-6, 6, 8), "spine_02": Vector3(-2, 4, 6), "Head": Vector3(-2, 4, -4), "thigh_l": Vector3(-38, 0, 16), "calf_l": Vector3(64, 0, 0), "foot_l": Vector3(-20, 0, 14), "thigh_r": Vector3(14, 0, -14), "calf_r": Vector3(18, 0, 0), "foot_r": Vector3(12, 0, -14), "upperarm_l": Vector3(10, 0, -30), "lowerarm_l": Vector3(-28, 0, 0), "upperarm_r": Vector3(-8, 0, 28), "lowerarm_r": Vector3(-22, 0, 0)}],
		[1.8, Vector3(0, -0.10, 0), {"pelvis": Vector3(10, -8, -10), "spine_01": Vector3(-6, 6, 8), "spine_02": Vector3(-4, 4, 6), "Head": Vector3(0, 4, -4), "thigh_l": Vector3(-34, 0, 16), "calf_l": Vector3(58, 0, 0), "foot_l": Vector3(-18, 0, 14), "thigh_r": Vector3(12, 0, -14), "calf_r": Vector3(14, 0, 0), "foot_r": Vector3(10, 0, -14), "upperarm_l": Vector3(8, 0, -26), "lowerarm_l": Vector3(-24, 0, 0), "upperarm_r": Vector3(-10, 0, 24), "lowerarm_r": Vector3(-18, 0, 0)}],
	]))
	_register(lib, "slip_back", _build_clip(skeleton, prefix, 0.78, Animation.LOOP_NONE, [
		[0.0, Vector3(0, 0.04, 0), {"pelvis": Vector3(-28, 0, 0), "spine_02": Vector3(-18, 0, 0), "thigh_l": Vector3(-68, 0, 10), "calf_l": Vector3(16, 0, 0), "thigh_r": Vector3(-44, 0, -10), "calf_r": Vector3(24, 0, 0), "upperarm_l": Vector3(-124, 0, -48), "upperarm_r": Vector3(-118, 0, 52)}],
		[0.34, Vector3(0, -0.36, 0), {"pelvis": Vector3(-76, 4, 8), "spine_02": Vector3(-14, 0, 0), "Head": Vector3(22, 0, 0), "thigh_l": Vector3(-78, 0, 14), "calf_l": Vector3(36, 0, 0), "thigh_r": Vector3(-62, 0, -14), "calf_r": Vector3(44, 0, 0), "upperarm_l": Vector3(-46, 0, -68), "upperarm_r": Vector3(-46, 0, 68)}],
		[0.78, Vector3(0, -0.74, 0), {"pelvis": Vector3(-86, 6, 8), "spine_02": Vector3(8, 0, 0), "Head": Vector3(18, -8, 0), "thigh_l": Vector3(-22, 0, 12), "calf_l": Vector3(48, 0, 0), "thigh_r": Vector3(-12, 0, -12), "calf_r": Vector3(24, 0, 0), "upperarm_l": Vector3(-16, 0, -56), "upperarm_r": Vector3(-16, 0, 56)}],
	]))
	_register(lib, "one_foot_hop", _build_clip(skeleton, prefix, 0.56, Animation.LOOP_LINEAR, [
		[0.0, Vector3(0, -0.06, 0), {"pelvis": Vector3(8, 0, -6), "spine_02": Vector3(6, 0, 8), "thigh_l": Vector3(-18, 0, 4), "calf_l": Vector3(32, 0, 0), "thigh_r": Vector3(-68, 0, -12), "calf_r": Vector3(108, 0, 0), "upperarm_l": Vector3(10, 0, -56), "upperarm_r": Vector3(-34, 0, 32), "lowerarm_r": Vector3(-42, 0, 0)}],
		[0.24, Vector3(0, 0.16, 0), {"pelvis": Vector3(-4, 0, -4), "spine_02": Vector3(-4, 0, 6), "thigh_l": Vector3(8, 0, 4), "calf_l": Vector3(10, 0, 0), "foot_l": Vector3(24, 0, 0), "thigh_r": Vector3(-76, 0, -14), "calf_r": Vector3(114, 0, 0), "upperarm_l": Vector3(-26, 0, -72), "upperarm_r": Vector3(-44, 0, 42)}],
		[0.56, Vector3(0, -0.06, 0), {"pelvis": Vector3(8, 0, -6), "spine_02": Vector3(6, 0, 8), "thigh_l": Vector3(-18, 0, 4), "calf_l": Vector3(32, 0, 0), "thigh_r": Vector3(-68, 0, -12), "calf_r": Vector3(108, 0, 0), "upperarm_l": Vector3(10, 0, -56), "upperarm_r": Vector3(-34, 0, 32), "lowerarm_r": Vector3(-42, 0, 0)}],
	]))
	_register(lib, "overhead_raise", _build_clip(skeleton, prefix, 0.72, Animation.LOOP_NONE, [
		[0.0, Vector3(0, -0.06, 0), {"pelvis": Vector3(8, 0, 0), "spine_02": Vector3(6, 0, 0), "upperarm_l": Vector3(-46, 0, -28), "lowerarm_l": Vector3(-40, 0, 0), "upperarm_r": Vector3(-46, 0, 28), "lowerarm_r": Vector3(-40, 0, 0)}],
		[0.24, Vector3(0, 0.04, 0), {"pelvis": Vector3(-8, 0, 0), "spine_01": Vector3(-8, 0, 0), "spine_02": Vector3(-14, 0, 0), "Head": Vector3(-24, 0, 0), "upperarm_l": Vector3(-164, 0, -18), "lowerarm_l": Vector3(-12, 0, 0), "upperarm_r": Vector3(-168, 0, 18), "lowerarm_r": Vector3(-10, 0, 0), "thigh_l": Vector3(-10, 0, 8), "thigh_r": Vector3(12, 0, -8)}],
		[0.52, Vector3(0, 0.02, 0), {"pelvis": Vector3(-6, 0, 0), "spine_02": Vector3(-12, 0, 0), "Head": Vector3(-20, 0, 0), "upperarm_l": Vector3(-160, 0, -22), "lowerarm_l": Vector3(-14, 0, 0), "upperarm_r": Vector3(-164, 0, 22), "lowerarm_r": Vector3(-12, 0, 0)}],
		[0.72, Vector3.ZERO, {"pelvis": Vector3.ZERO, "spine_01": Vector3.ZERO, "spine_02": Vector3.ZERO, "Head": Vector3.ZERO, "upperarm_l": Vector3.ZERO, "lowerarm_l": Vector3.ZERO, "upperarm_r": Vector3.ZERO, "lowerarm_r": Vector3.ZERO, "thigh_l": Vector3.ZERO, "thigh_r": Vector3.ZERO}],
	]))
	_register(lib, "shoulder_charge", _build_clip(skeleton, prefix, 0.50, Animation.LOOP_NONE, [
		[0.0, Vector3(0, -0.10, 0), {"pelvis": Vector3(22, -26, 0), "spine_02": Vector3(16, -24, -10), "Head": Vector3(-12, 34, 0), "upperarm_l": Vector3(-44, 34, -22), "lowerarm_l": Vector3(-86, 0, 0), "upperarm_r": Vector3(38, -14, 24), "lowerarm_r": Vector3(-56, 0, 0), "thigh_l": Vector3(-36, 0, 10), "calf_l": Vector3(54, 0, 0), "thigh_r": Vector3(28, 0, -8), "calf_r": Vector3(26, 0, 0)}],
		[0.18, Vector3(0, -0.14, 0.08), {"pelvis": Vector3(30, -44, -8), "spine_01": Vector3(14, -14, 0), "spine_02": Vector3(18, -28, -14), "Head": Vector3(-18, 52, 8), "clavicle_l": Vector3(0, 18, -10), "upperarm_l": Vector3(-58, 46, -16), "lowerarm_l": Vector3(-96, 0, 0), "upperarm_r": Vector3(54, -18, 28), "lowerarm_r": Vector3(-48, 0, 0), "thigh_l": Vector3(-48, 0, 10), "calf_l": Vector3(68, 0, 0), "thigh_r": Vector3(38, 0, -10), "calf_r": Vector3(22, 0, 0)}],
		[0.50, Vector3.ZERO, {"pelvis": Vector3.ZERO, "spine_01": Vector3.ZERO, "spine_02": Vector3.ZERO, "Head": Vector3.ZERO, "clavicle_l": Vector3.ZERO, "upperarm_l": Vector3.ZERO, "lowerarm_l": Vector3.ZERO, "upperarm_r": Vector3.ZERO, "lowerarm_r": Vector3.ZERO, "thigh_l": Vector3.ZERO, "calf_l": Vector3.ZERO, "thigh_r": Vector3.ZERO, "calf_r": Vector3.ZERO}],
	]))
	_register(lib, "two_palm_blast", _build_clip(skeleton, prefix, 0.48, Animation.LOOP_NONE, [
		[0.0, Vector3(0, -0.06, 0), {"pelvis": Vector3(10, 0, 0), "spine_02": Vector3(-8, 0, 0), "upperarm_l": Vector3(-36, 20, -24), "lowerarm_l": Vector3(-96, 0, 0), "upperarm_r": Vector3(-36, -20, 24), "lowerarm_r": Vector3(-96, 0, 0)}],
		[0.14, Vector3(0, -0.08, -0.04), {"pelvis": Vector3(14, 0, 0), "spine_02": Vector3(16, 0, 0), "Head": Vector3(-10, 0, 0), "upperarm_l": Vector3(-92, 8, -14), "lowerarm_l": Vector3(-6, 0, 0), "hand_l": Vector3(-68, 0, 0), "upperarm_r": Vector3(-92, -8, 14), "lowerarm_r": Vector3(-6, 0, 0), "hand_r": Vector3(-68, 0, 0), "thigh_l": Vector3(-22, 0, 12), "calf_l": Vector3(36, 0, 0), "thigh_r": Vector3(18, 0, -12), "calf_r": Vector3(24, 0, 0)}],
		[0.32, Vector3(0, -0.06, -0.03), {"pelvis": Vector3(10, 0, 0), "spine_02": Vector3(10, 0, 0), "upperarm_l": Vector3(-88, 6, -16), "lowerarm_l": Vector3(-10, 0, 0), "upperarm_r": Vector3(-88, -6, 16), "lowerarm_r": Vector3(-10, 0, 0)}],
		[0.48, Vector3.ZERO, {"pelvis": Vector3.ZERO, "spine_02": Vector3.ZERO, "Head": Vector3.ZERO, "upperarm_l": Vector3.ZERO, "lowerarm_l": Vector3.ZERO, "hand_l": Vector3.ZERO, "upperarm_r": Vector3.ZERO, "lowerarm_r": Vector3.ZERO, "hand_r": Vector3.ZERO, "thigh_l": Vector3.ZERO, "calf_l": Vector3.ZERO, "thigh_r": Vector3.ZERO, "calf_r": Vector3.ZERO}],
	]))
	_register(lib, "heave_ground", _build_clip(skeleton, prefix, 0.62, Animation.LOOP_NONE, [
		[0.0, Vector3(0, -0.34, 0), {"pelvis": Vector3(44, 0, 0), "spine_02": Vector3(24, 0, 0), "Head": Vector3(-34, 0, 0), "thigh_l": Vector3(-74, 0, 14), "calf_l": Vector3(104, 0, 0), "thigh_r": Vector3(-70, 0, -14), "calf_r": Vector3(100, 0, 0), "upperarm_l": Vector3(-36, 16, -14), "lowerarm_l": Vector3(-28, 0, 0), "upperarm_r": Vector3(-36, -16, 14), "lowerarm_r": Vector3(-28, 0, 0)}],
		[0.24, Vector3(0, 0.08, 0), {"pelvis": Vector3(-12, 0, 0), "spine_02": Vector3(-18, 0, 0), "Head": Vector3(-22, 0, 0), "thigh_l": Vector3(-10, 0, 10), "calf_l": Vector3(16, 0, 0), "thigh_r": Vector3(14, 0, -10), "calf_r": Vector3(14, 0, 0), "upperarm_l": Vector3(-148, 0, -24), "lowerarm_l": Vector3(-16, 0, 0), "upperarm_r": Vector3(-148, 0, 24), "lowerarm_r": Vector3(-16, 0, 0)}],
		[0.62, Vector3.ZERO, {"pelvis": Vector3.ZERO, "spine_02": Vector3.ZERO, "Head": Vector3.ZERO, "thigh_l": Vector3.ZERO, "calf_l": Vector3.ZERO, "thigh_r": Vector3.ZERO, "calf_r": Vector3.ZERO, "upperarm_l": Vector3.ZERO, "lowerarm_l": Vector3.ZERO, "upperarm_r": Vector3.ZERO, "lowerarm_r": Vector3.ZERO}],
	]))
	_register(lib, "catch_ally", _build_clip(skeleton, prefix, 0.44, Animation.LOOP_NONE, [
		[0.0, Vector3.ZERO, {"spine_02": Vector3(10, 0, 0), "upperarm_l": Vector3(-86, 12, -26), "lowerarm_l": Vector3(-24, 0, 0), "upperarm_r": Vector3(-86, -12, 26), "lowerarm_r": Vector3(-24, 0, 0)}],
		[0.18, Vector3(0, -0.06, 0), {"spine_02": Vector3(-8, 0, 0), "upperarm_l": Vector3(-62, 30, -14), "lowerarm_l": Vector3(-78, 0, 0), "upperarm_r": Vector3(-62, -30, 14), "lowerarm_r": Vector3(-78, 0, 0)}],
		[0.44, Vector3.ZERO, {"spine_02": Vector3.ZERO, "upperarm_l": Vector3.ZERO, "lowerarm_l": Vector3.ZERO, "upperarm_r": Vector3.ZERO, "lowerarm_r": Vector3.ZERO}],
	]))
	_register(lib, "standing_stagger", _build_clip(skeleton, prefix, 0.72, Animation.LOOP_NONE, [
		[0.0, Vector3(0, -0.06, 0), {"pelvis": Vector3(-16, 12, -8), "spine_01": Vector3(-14, 10, -8), "spine_02": Vector3(-22, 16, -12), "Head": Vector3(-24, 20, 0), "thigh_l": Vector3(-24, 0, 12), "calf_l": Vector3(44, 0, 0), "thigh_r": Vector3(20, 0, -10), "calf_r": Vector3(26, 0, 0), "upperarm_l": Vector3(-44, 0, -64), "upperarm_r": Vector3(-36, 0, 58)}],
		[0.34, Vector3(0, -0.14, 0), {"pelvis": Vector3(20, -10, 6), "spine_01": Vector3(14, -8, 4), "spine_02": Vector3(22, -12, 8), "Head": Vector3(16, -10, 0), "thigh_l": Vector3(-38, 0, 14), "calf_l": Vector3(62, 0, 0), "thigh_r": Vector3(-22, 0, -12), "calf_r": Vector3(48, 0, 0), "upperarm_l": Vector3(-24, 0, -42), "upperarm_r": Vector3(-24, 0, 42)}],
		[0.72, Vector3.ZERO, {"pelvis": Vector3.ZERO, "spine_01": Vector3.ZERO, "spine_02": Vector3.ZERO, "Head": Vector3.ZERO, "thigh_l": Vector3.ZERO, "calf_l": Vector3.ZERO, "thigh_r": Vector3.ZERO, "calf_r": Vector3.ZERO, "upperarm_l": Vector3.ZERO, "upperarm_r": Vector3.ZERO}],
	]))
	_register(lib, "quick_get_up", _build_clip(skeleton, prefix, 0.44, Animation.LOOP_NONE, [
		[0.0, Vector3(0, -0.72, 0), {"pelvis": Vector3(-82, 0, 0), "spine_02": Vector3(18, 0, 0), "thigh_l": Vector3(-68, 0, 10), "calf_l": Vector3(106, 0, 0), "thigh_r": Vector3(-68, 0, -10), "calf_r": Vector3(106, 0, 0), "upperarm_l": Vector3(-134, 0, -24), "upperarm_r": Vector3(-134, 0, 24)}],
		[0.20, Vector3(0, -0.22, 0), {"pelvis": Vector3(38, 0, 0), "spine_02": Vector3(20, 0, 0), "thigh_l": Vector3(-66, 0, 12), "calf_l": Vector3(92, 0, 0), "thigh_r": Vector3(-54, 0, -12), "calf_r": Vector3(84, 0, 0), "upperarm_l": Vector3(26, 0, -42), "upperarm_r": Vector3(26, 0, 42)}],
		[0.44, Vector3.ZERO, {"pelvis": Vector3.ZERO, "spine_02": Vector3.ZERO, "thigh_l": Vector3.ZERO, "calf_l": Vector3.ZERO, "thigh_r": Vector3.ZERO, "calf_r": Vector3.ZERO, "upperarm_l": Vector3.ZERO, "upperarm_r": Vector3.ZERO}],
	]))
	_register(lib, "rope_pull", _build_clip(skeleton, prefix, 0.52, Animation.LOOP_NONE, [
		[0.0, Vector3(0, -0.04, 0), {"pelvis": Vector3(14, -12, 0), "spine_02": Vector3(12, -16, 0), "upperarm_l": Vector3(0, -76, -16), "lowerarm_l": Vector3(0, -14, 0), "upperarm_r": Vector3(0, 72, 16), "lowerarm_r": Vector3(0, 18, 0)}],
		[0.22, Vector3(0, -0.10, -0.06), {"pelvis": Vector3(-20, 16, 0), "spine_02": Vector3(-18, 18, 0), "Head": Vector3(12, -10, 0), "thigh_l": Vector3(-42, 0, 10), "calf_l": Vector3(54, 0, 0), "thigh_r": Vector3(24, 0, -10), "calf_r": Vector3(28, 0, 0), "upperarm_l": Vector3(0, -28, -46), "lowerarm_l": Vector3(0, -78, 0), "upperarm_r": Vector3(0, 24, 46), "lowerarm_r": Vector3(0, 82, 0)}],
		[0.52, Vector3.ZERO, {"pelvis": Vector3.ZERO, "spine_02": Vector3.ZERO, "Head": Vector3.ZERO, "thigh_l": Vector3.ZERO, "calf_l": Vector3.ZERO, "thigh_r": Vector3.ZERO, "calf_r": Vector3.ZERO, "upperarm_l": Vector3(0, -16, -58), "lowerarm_l": Vector3(0, -20, 0), "upperarm_r": Vector3(0, 16, 58), "lowerarm_r": Vector3(0, 20, 0)}],
	]))
	_register(lib, "staff_vault", _build_clip(skeleton, prefix, 0.56, Animation.LOOP_NONE, [
		[0.0, Vector3(0, -0.16, 0), {"pelvis": Vector3(24, -10, 0), "spine_02": Vector3(14, 0, 0), "upperarm_r": Vector3(-108, 0, 26), "lowerarm_r": Vector3(-14, 0, 0), "upperarm_l": Vector3(-68, 12, -24), "thigh_l": Vector3(-42, 0, 8), "calf_l": Vector3(64, 0, 0)}],
		[0.24, Vector3(0, 0.24, 0), {"pelvis": Vector3(-18, 18, 14), "spine_02": Vector3(-12, 14, 0), "Head": Vector3(10, -10, 0), "upperarm_r": Vector3(44, 0, 32), "lowerarm_r": Vector3(-20, 0, 0), "upperarm_l": Vector3(-136, 0, -34), "thigh_l": Vector3(-78, 0, 14), "calf_l": Vector3(108, 0, 0), "thigh_r": Vector3(-34, 0, -14), "calf_r": Vector3(64, 0, 0)}],
		[0.56, Vector3.ZERO, {"pelvis": Vector3.ZERO, "spine_02": Vector3.ZERO, "Head": Vector3.ZERO, "upperarm_r": Vector3.ZERO, "lowerarm_r": Vector3.ZERO, "upperarm_l": Vector3.ZERO, "thigh_l": Vector3.ZERO, "calf_l": Vector3.ZERO, "thigh_r": Vector3.ZERO, "calf_r": Vector3.ZERO}],
	]))
	_register(lib, "air_flip", _build_clip(skeleton, prefix, 0.50, Animation.LOOP_NONE, [
		[0.0, Vector3.ZERO, {"pelvis": Vector3(36, 0, 0), "spine_02": Vector3(24, 0, 0), "thigh_l": Vector3(-84, 0, 8), "calf_l": Vector3(116, 0, 0), "thigh_r": Vector3(-84, 0, -8), "calf_r": Vector3(116, 0, 0), "upperarm_l": Vector3(-44, 0, -24), "upperarm_r": Vector3(-44, 0, 24)}],
		[0.24, Vector3(0, 0.12, 0), {"pelvis": Vector3(180, 18, 0), "spine_02": Vector3(26, 0, 0), "thigh_l": Vector3(-88, 0, 8), "calf_l": Vector3(120, 0, 0), "thigh_r": Vector3(-88, 0, -8), "calf_r": Vector3(120, 0, 0), "upperarm_l": Vector3(-52, 0, -20), "upperarm_r": Vector3(-52, 0, 20)}],
		[0.50, Vector3.ZERO, {"pelvis": Vector3.ZERO, "spine_02": Vector3.ZERO, "thigh_l": Vector3.ZERO, "calf_l": Vector3.ZERO, "thigh_r": Vector3.ZERO, "calf_r": Vector3.ZERO, "upperarm_l": Vector3.ZERO, "upperarm_r": Vector3.ZERO}],
	]))
	_register(lib, "wing_attack", _build_clip(skeleton, prefix, 0.48, Animation.LOOP_NONE, [
		[0.0, Vector3.ZERO, {"spine_02": Vector3(-16, 0, 0), "upperarm_l": Vector3(18, -28, -82), "lowerarm_l": Vector3(-14, 0, 0), "upperarm_r": Vector3(18, 28, 82), "lowerarm_r": Vector3(-14, 0, 0)}],
		[0.18, Vector3.ZERO, {"spine_02": Vector3(20, 0, 0), "upperarm_l": Vector3(-76, 42, -26), "lowerarm_l": Vector3(-18, 0, 0), "upperarm_r": Vector3(-76, -42, 26), "lowerarm_r": Vector3(-18, 0, 0)}],
		[0.48, Vector3.ZERO, {"spine_02": Vector3.ZERO, "upperarm_l": Vector3.ZERO, "lowerarm_l": Vector3.ZERO, "upperarm_r": Vector3.ZERO, "lowerarm_r": Vector3.ZERO}],
	]))
	_register(lib, "heavy_titan_walk", _build_clip(skeleton, prefix, 1.2, Animation.LOOP_LINEAR, [
		[0.0, Vector3(0, -0.06, 0), {"pelvis": Vector3(6, -8, -5), "spine_02": Vector3(6, 10, 4), "thigh_l": Vector3(-34, 0, 8), "calf_l": Vector3(36, 0, 0), "thigh_r": Vector3(24, 0, -8), "calf_r": Vector3(18, 0, 0), "upperarm_l": Vector3(20, 0, -24), "upperarm_r": Vector3(-26, 0, 24)}],
		[0.6, Vector3(0, -0.06, 0), {"pelvis": Vector3(6, 8, 5), "spine_02": Vector3(6, -10, -4), "thigh_l": Vector3(24, 0, 8), "calf_l": Vector3(18, 0, 0), "thigh_r": Vector3(-34, 0, -8), "calf_r": Vector3(36, 0, 0), "upperarm_l": Vector3(-26, 0, -24), "upperarm_r": Vector3(20, 0, 24)}],
		[1.2, Vector3(0, -0.06, 0), {"pelvis": Vector3(6, -8, -5), "spine_02": Vector3(6, 10, 4), "thigh_l": Vector3(-34, 0, 8), "calf_l": Vector3(36, 0, 0), "thigh_r": Vector3(24, 0, -8), "calf_r": Vector3(18, 0, 0), "upperarm_l": Vector3(20, 0, -24), "upperarm_r": Vector3(-26, 0, 24)}],
	]))


## Called AFTER HeroMotion.fill() so authored hero poses & reel fixes are never overwritten by UAL placeholders.
static func author_overrides(player: AnimationPlayer, skeleton: Skeleton3D, hero_id: StringName) -> void:
	if player == null or skeleton == null:
		return
	var lib: AnimationLibrary = player.get_animation_library("")
	if lib == null:
		return
	var prefix: String = detect_skeleton_prefix(player, skeleton)

	# 1. All 6 heroes: keep our authored real kick & strong hit reactions over UAL stand-ins.
	if lib.has_animation("punt_kick"):
		_register(lib, "punt", lib.get_animation("punt_kick").duplicate() as Animation)
	for hclip: String in ["hit_react_l", "hit_react_r", "hit_react_back"]:
		# Re-register the strong authored flinches so shared.json's weak Hit_Head/Hit_Chest never overwrite them.
		pass
	_register(lib, "hit_react_l", _build_clip(skeleton, prefix, 0.36, Animation.LOOP_NONE, [
		[0.0, Vector3(0, -0.06, 0), {"pelvis": Vector3(-10, 18, -14), "spine_01": Vector3(-14, 20, -16), "spine_02": Vector3(-20, 32, -24), "Head": Vector3(-24, 36, -22), "upperarm_l": Vector3(-56, 0, -72), "lowerarm_l": Vector3(-44, 0, 0), "upperarm_r": Vector3(32, 0, 46)}],
		[0.15, Vector3(0, -0.04, 0), {"pelvis": Vector3(-6, 12, -10), "spine_02": Vector3(-14, 24, -18), "Head": Vector3(-18, 28, -16), "upperarm_l": Vector3(-38, 0, -56), "upperarm_r": Vector3(20, 0, 34)}],
		[0.36, Vector3.ZERO, {"pelvis": Vector3.ZERO, "spine_01": Vector3.ZERO, "spine_02": Vector3.ZERO, "Head": Vector3.ZERO, "upperarm_l": Vector3.ZERO, "lowerarm_l": Vector3.ZERO, "upperarm_r": Vector3.ZERO}],
	]))
	_register(lib, "hit_react_r", _build_clip(skeleton, prefix, 0.36, Animation.LOOP_NONE, [
		[0.0, Vector3(0, -0.06, 0), {"pelvis": Vector3(-10, -18, 14), "spine_01": Vector3(-14, -20, 16), "spine_02": Vector3(-20, -32, 24), "Head": Vector3(-24, -36, 22), "upperarm_r": Vector3(-56, 0, 72), "lowerarm_r": Vector3(-44, 0, 0), "upperarm_l": Vector3(32, 0, -46)}],
		[0.15, Vector3(0, -0.04, 0), {"pelvis": Vector3(-6, -12, 10), "spine_02": Vector3(-14, -24, 18), "Head": Vector3(-18, -28, 16), "upperarm_r": Vector3(-38, 0, 56), "upperarm_l": Vector3(20, 0, -34)}],
		[0.36, Vector3.ZERO, {"pelvis": Vector3.ZERO, "spine_01": Vector3.ZERO, "spine_02": Vector3.ZERO, "Head": Vector3.ZERO, "upperarm_r": Vector3.ZERO, "lowerarm_r": Vector3.ZERO, "upperarm_l": Vector3.ZERO}],
	]))
	_register(lib, "hit_react_back", _build_clip(skeleton, prefix, 0.40, Animation.LOOP_NONE, [
		[0.0, Vector3(0, -0.08, 0), {"pelvis": Vector3(-20, 0, 0), "spine_01": Vector3(-20, 0, 0), "spine_02": Vector3(-36, 0, 0), "Head": Vector3(-38, 0, 0), "upperarm_l": Vector3(-60, 0, -62), "lowerarm_l": Vector3(-40, 0, 0), "upperarm_r": Vector3(-60, 0, 62), "lowerarm_r": Vector3(-40, 0, 0)}],
		[0.16, Vector3(0, -0.05, 0), {"pelvis": Vector3(-14, 0, 0), "spine_02": Vector3(-26, 0, 0), "Head": Vector3(-26, 0, 0), "upperarm_l": Vector3(-40, 0, -46), "upperarm_r": Vector3(-40, 0, 46)}],
		[0.40, Vector3.ZERO, {"pelvis": Vector3.ZERO, "spine_01": Vector3.ZERO, "spine_02": Vector3.ZERO, "Head": Vector3.ZERO, "upperarm_l": Vector3.ZERO, "lowerarm_l": Vector3.ZERO, "upperarm_r": Vector3.ZERO, "lowerarm_r": Vector3.ZERO}],
	]))

	# 2. Per-hero distinct poses closing every hero-reel NOTES.md defect.
	match hero_id:
		&"STORM_BREAKER":
			# Keep hammer cleanly outside torso on every swing/drive clip.
			if lib.has_animation("tempest_drive_a"):
				_register(lib, "swing_a", lib.get_animation("tempest_drive_a").duplicate() as Animation)
			if lib.has_animation("tempest_drive_b"):
				_register(lib, "swing_b", lib.get_animation("tempest_drive_b").duplicate() as Animation)
			if lib.has_animation("tempest_drive_heavy"):
				_register(lib, "swing_heavy", lib.get_animation("tempest_drive_heavy").duplicate() as Animation)
			# Distinct call_strike (two-handed overhead sky-summon), call_storm (wide chest-out channel),
			# call_bolt (forward-pointing lightning-rod lunge), aerial_exec_grab (airborne two-hand dunk),
			# body_check (low braced shoulder charge with hammer tucked at right hip).
			_register(lib, "call_strike", lib.get_animation("overhead_raise").duplicate() as Animation)
			_register(lib, "call_storm", _build_clip(skeleton, prefix, 0.72, Animation.LOOP_NONE, [
				[0.0, Vector3(0, -0.06, 0), {"pelvis": Vector3(-6, 0, 0), "spine_02": Vector3(-10, 0, 0), "upperarm_r": Vector3(-34, 0, 62), "upperarm_l": Vector3(-34, 0, -62)}],
				[0.24, Vector3(0, 0.04, 0), {"pelvis": Vector3(-10, 0, 0), "spine_01": Vector3(-8, 0, 0), "spine_02": Vector3(-16, 0, 0), "Head": Vector3(-28, 0, 0), "upperarm_r": Vector3(-64, -22, 82), "lowerarm_r": Vector3(-14, 0, 0), "upperarm_l": Vector3(-64, 22, -82), "lowerarm_l": Vector3(-14, 0, 0), "thigh_l": Vector3(-12, 0, 14), "thigh_r": Vector3(-12, 0, -14)}],
				[0.72, Vector3.ZERO, {"pelvis": Vector3.ZERO, "spine_01": Vector3.ZERO, "spine_02": Vector3.ZERO, "Head": Vector3.ZERO, "upperarm_r": Vector3.ZERO, "lowerarm_r": Vector3.ZERO, "upperarm_l": Vector3.ZERO, "lowerarm_l": Vector3.ZERO, "thigh_l": Vector3.ZERO, "thigh_r": Vector3.ZERO}],
			]))
			_register(lib, "call_bolt", _build_clip(skeleton, prefix, 0.64, Animation.LOOP_NONE, [
				[0.0, Vector3(0, -0.04, 0), {"pelvis": Vector3(8, -16, 0), "spine_02": Vector3(6, -18, 0), "upperarm_r": Vector3(-62, 0, 22), "lowerarm_r": Vector3(-54, 0, 0), "upperarm_l": Vector3(24, 0, -34)}],
				[0.26, Vector3(0, -0.10, 0.06), {"pelvis": Vector3(18, 20, 0), "spine_02": Vector3(14, 24, 0), "Head": Vector3(-12, -20, 0), "upperarm_r": Vector3(-92, 0, 10), "lowerarm_r": Vector3(-4, 0, 0), "upperarm_l": Vector3(44, 0, -48), "lowerarm_l": Vector3(-24, 0, 0), "thigh_l": Vector3(-42, 0, 10), "calf_l": Vector3(56, 0, 0), "thigh_r": Vector3(28, 0, -8)}],
				[0.64, Vector3.ZERO, {"pelvis": Vector3.ZERO, "spine_02": Vector3.ZERO, "Head": Vector3.ZERO, "upperarm_r": Vector3.ZERO, "lowerarm_r": Vector3.ZERO, "upperarm_l": Vector3.ZERO, "lowerarm_l": Vector3.ZERO, "thigh_l": Vector3.ZERO, "calf_l": Vector3.ZERO, "thigh_r": Vector3.ZERO}],
			]))
			_register(lib, "aerial_exec_grab", _build_clip(skeleton, prefix, 0.56, Animation.LOOP_NONE, [
				[0.0, Vector3(0, 0.08, 0), {"pelvis": Vector3(36, 0, 0), "spine_02": Vector3(18, 0, 0), "thigh_l": Vector3(-64, 0, 12), "calf_l": Vector3(96, 0, 0), "thigh_r": Vector3(-46, 0, -12), "calf_r": Vector3(84, 0, 0), "upperarm_l": Vector3(-126, 18, -22), "lowerarm_l": Vector3(-26, 0, 0), "upperarm_r": Vector3(-126, -18, 22), "lowerarm_r": Vector3(-26, 0, 0)}],
				[0.24, Vector3(0, 0.04, 0), {"pelvis": Vector3(52, 0, 0), "spine_02": Vector3(24, 0, 0), "Head": Vector3(-26, 0, 0), "thigh_l": Vector3(-72, 0, 10), "calf_l": Vector3(104, 0, 0), "thigh_r": Vector3(-56, 0, -10), "calf_r": Vector3(92, 0, 0), "upperarm_l": Vector3(-56, 22, -16), "lowerarm_l": Vector3(-52, 0, 0), "upperarm_r": Vector3(-56, -22, 16), "lowerarm_r": Vector3(-52, 0, 0)}],
				[0.56, Vector3.ZERO, {"pelvis": Vector3.ZERO, "spine_02": Vector3.ZERO, "Head": Vector3.ZERO, "thigh_l": Vector3.ZERO, "calf_l": Vector3.ZERO, "thigh_r": Vector3.ZERO, "calf_r": Vector3.ZERO, "upperarm_l": Vector3.ZERO, "lowerarm_l": Vector3.ZERO, "upperarm_r": Vector3.ZERO, "lowerarm_r": Vector3.ZERO}],
			]))
			_register(lib, "body_check", lib.get_animation("shoulder_charge").duplicate() as Animation)

		&"WEB_SLINGER":
			# Differentiate swing_release (wide sweeping mid-air vault arch) from leap_launch (coiled crouch jump).
			_register(lib, "swing_release", _build_clip(skeleton, prefix, 0.52, Animation.LOOP_NONE, [
				[0.0, Vector3(0, 0.06, 0), {"pelvis": Vector3(-18, -12, 0), "spine_02": Vector3(-18, 10, 0), "Head": Vector3(14, 0, 0), "thigh_l": Vector3(-38, 0, 14), "calf_l": Vector3(36, 0, 0), "thigh_r": Vector3(32, 0, -12), "calf_r": Vector3(44, 0, 0), "upperarm_l": Vector3(-118, 0, -68), "lowerarm_l": Vector3(-14, 0, 0), "upperarm_r": Vector3(26, 0, 74), "lowerarm_r": Vector3(-16, 0, 0)}],
				[0.24, Vector3(0, 0.14, 0), {"pelvis": Vector3(-24, 14, 6), "spine_02": Vector3(-20, -12, 0), "Head": Vector3(16, 0, 0), "thigh_l": Vector3(26, 0, 16), "calf_l": Vector3(28, 0, 0), "thigh_r": Vector3(-44, 0, -16), "calf_r": Vector3(52, 0, 0), "upperarm_l": Vector3(18, 0, -78), "upperarm_r": Vector3(-110, 0, 68)}],
				[0.52, Vector3(0, 0.04, 0), {"pelvis": Vector3(12, 0, 0), "spine_02": Vector3(-6, 0, 0), "thigh_l": Vector3(-12, 0, 10), "calf_l": Vector3(26, 0, 0), "thigh_r": Vector3(8, 0, -10), "calf_r": Vector3(22, 0, 0), "upperarm_l": Vector3(10, 0, -58), "upperarm_r": Vector3(10, 0, 58)}],
			]))
			_register(lib, "web_yank", lib.get_animation("rope_pull").duplicate() as Animation)
			# Loom-line travel: one pose per motor state, held while the state lasts.
			_register(lib, "skein_glide", _build_clip(skeleton, prefix, 1.1, Animation.LOOP_LINEAR, [
				[0.0, Vector3(0, 0.0, 0), {"pelvis": Vector3(74, 0, 0), "spine_02": Vector3(-10, 0, 0), "Head": Vector3(-46, 0, 0), "upperarm_l": Vector3(0.0, 4, -12), "lowerarm_l": Vector3(0.0, 8, -4), "upperarm_r": Vector3(0.0, -4, 12), "lowerarm_r": Vector3(0.0, -8, 4), "thigh_l": Vector3(8, 0, 20), "calf_l": Vector3(14, 0, 0), "thigh_r": Vector3(8, 0, -20), "calf_r": Vector3(14, 0, 0)}],
				[0.55, Vector3(0, 0.02, 0), {"pelvis": Vector3(71, 0, 0), "spine_02": Vector3(-7, 0, 0), "Head": Vector3(-49, 0, 0), "upperarm_l": Vector3(3.0, 4, -12), "lowerarm_l": Vector3(-3.0, 8, -4), "upperarm_r": Vector3(3.0, -4, 12), "lowerarm_r": Vector3(-3.0, -8, 4), "thigh_l": Vector3(11, 0, 20), "calf_l": Vector3(11, 0, 0), "thigh_r": Vector3(11, 0, -20), "calf_r": Vector3(11, 0, 0)}],
				[1.1, Vector3(0, 0.0, 0), {"pelvis": Vector3(74, 0, 0), "spine_02": Vector3(-10, 0, 0), "Head": Vector3(-46, 0, 0), "upperarm_l": Vector3(0.0, 4, -12), "lowerarm_l": Vector3(0.0, 8, -4), "upperarm_r": Vector3(0.0, -4, 12), "lowerarm_r": Vector3(0.0, -8, 4), "thigh_l": Vector3(8, 0, 20), "calf_l": Vector3(14, 0, 0), "thigh_r": Vector3(8, 0, -20), "calf_r": Vector3(14, 0, 0)}],
			]))
			_register(lib, "skein_dive", _build_clip(skeleton, prefix, 0.8, Animation.LOOP_LINEAR, [
				[0.0, Vector3(0, 0.0, 0), {"pelvis": Vector3(112, 0, 0), "spine_02": Vector3(-8, 0, 0), "Head": Vector3(-34, 0, 0), "upperarm_l": Vector3(18.0, 0, -76), "lowerarm_l": Vector3(-12, 0, 0), "upperarm_r": Vector3(18.0, 0, 76), "lowerarm_r": Vector3(-12, 0, 0), "thigh_l": Vector3(6, 0, 3), "calf_l": Vector3(10, 0, 0), "thigh_r": Vector3(-12, 0, -3), "calf_r": Vector3(34, 0, 0)}],
				[0.4, Vector3(0, 0.02, 0), {"pelvis": Vector3(109, 0, 0), "spine_02": Vector3(-5, 0, 0), "Head": Vector3(-37, 0, 0), "upperarm_l": Vector3(21.0, 0, -76), "lowerarm_l": Vector3(-15, 0, 0), "upperarm_r": Vector3(21.0, 0, 76), "lowerarm_r": Vector3(-15, 0, 0), "thigh_l": Vector3(9, 0, 3), "calf_l": Vector3(7, 0, 0), "thigh_r": Vector3(-9, 0, -3), "calf_r": Vector3(31, 0, 0)}],
				[0.8, Vector3(0, 0.0, 0), {"pelvis": Vector3(112, 0, 0), "spine_02": Vector3(-8, 0, 0), "Head": Vector3(-34, 0, 0), "upperarm_l": Vector3(18.0, 0, -76), "lowerarm_l": Vector3(-12, 0, 0), "upperarm_r": Vector3(18.0, 0, 76), "lowerarm_r": Vector3(-12, 0, 0), "thigh_l": Vector3(6, 0, 3), "calf_l": Vector3(10, 0, 0), "thigh_r": Vector3(-12, 0, -3), "calf_r": Vector3(34, 0, 0)}],
			]))
			_register(lib, "skein_skip_r", _build_clip(skeleton, prefix, 0.5, Animation.LOOP_LINEAR, [
				[0.0, Vector3(0, 0.0, 0), {"pelvis": Vector3(44, -10, 0), "spine_02": Vector3(4, 14, 0), "Head": Vector3(-36, -4, 0), "upperarm_r": Vector3(-150.0, 0, 78), "lowerarm_r": Vector3(-10, 0, 0), "upperarm_l": Vector3(52.0, 0, -64), "lowerarm_l": Vector3(-34, 0, 0), "thigh_l": Vector3(-64, 0, 8), "calf_l": Vector3(88, 0, 0), "thigh_r": Vector3(26, 0, -8), "calf_r": Vector3(46, 0, 0)}],
				[0.25, Vector3(0, 0.02, 0), {"pelvis": Vector3(41, -10, 0), "spine_02": Vector3(7, 14, 0), "Head": Vector3(-39, -4, 0), "upperarm_r": Vector3(-147.0, 0, 78), "lowerarm_r": Vector3(-13, 0, 0), "upperarm_l": Vector3(55.0, 0, -64), "lowerarm_l": Vector3(-37, 0, 0), "thigh_l": Vector3(-61, 0, 8), "calf_l": Vector3(85, 0, 0), "thigh_r": Vector3(29, 0, -8), "calf_r": Vector3(43, 0, 0)}],
				[0.5, Vector3(0, 0.0, 0), {"pelvis": Vector3(44, -10, 0), "spine_02": Vector3(4, 14, 0), "Head": Vector3(-36, -4, 0), "upperarm_r": Vector3(-150.0, 0, 78), "lowerarm_r": Vector3(-10, 0, 0), "upperarm_l": Vector3(52.0, 0, -64), "lowerarm_l": Vector3(-34, 0, 0), "thigh_l": Vector3(-64, 0, 8), "calf_l": Vector3(88, 0, 0), "thigh_r": Vector3(26, 0, -8), "calf_r": Vector3(46, 0, 0)}],
			]))
			_register(lib, "skein_skip_l", _build_clip(skeleton, prefix, 0.5, Animation.LOOP_LINEAR, [
				[0.0, Vector3(0, 0.0, 0), {"pelvis": Vector3(44, 10, 0), "spine_02": Vector3(4, -14, 0), "Head": Vector3(-36, 4, 0), "upperarm_l": Vector3(-150.0, 0, -78), "lowerarm_l": Vector3(-10, 0, 0), "upperarm_r": Vector3(52.0, 0, 64), "lowerarm_r": Vector3(-34, 0, 0), "thigh_r": Vector3(-64, 0, -8), "calf_r": Vector3(88, 0, 0), "thigh_l": Vector3(26, 0, 8), "calf_l": Vector3(46, 0, 0)}],
				[0.25, Vector3(0, 0.02, 0), {"pelvis": Vector3(41, 10, 0), "spine_02": Vector3(7, -14, 0), "Head": Vector3(-39, 4, 0), "upperarm_l": Vector3(-147.0, 0, -78), "lowerarm_l": Vector3(-13, 0, 0), "upperarm_r": Vector3(55.0, 0, 64), "lowerarm_r": Vector3(-37, 0, 0), "thigh_r": Vector3(-61, 0, -8), "calf_r": Vector3(85, 0, 0), "thigh_l": Vector3(29, 0, 8), "calf_l": Vector3(43, 0, 0)}],
				[0.5, Vector3(0, 0.0, 0), {"pelvis": Vector3(44, 10, 0), "spine_02": Vector3(4, -14, 0), "Head": Vector3(-36, 4, 0), "upperarm_l": Vector3(-150.0, 0, -78), "lowerarm_l": Vector3(-10, 0, 0), "upperarm_r": Vector3(52.0, 0, 64), "lowerarm_r": Vector3(-34, 0, 0), "thigh_r": Vector3(-64, 0, -8), "calf_r": Vector3(88, 0, 0), "thigh_l": Vector3(26, 0, 8), "calf_l": Vector3(46, 0, 0)}],
			]))
			_register(lib, "skein_slide", _build_clip(skeleton, prefix, 0.6, Animation.LOOP_LINEAR, [
				[0.0, Vector3(0, -0.5, 0), {"pelvis": Vector3(-34, 0, -6), "spine_02": Vector3(22, 0, 0), "Head": Vector3(14, 0, 0), "upperarm_l": Vector3(48.0, 0, -58), "lowerarm_l": Vector3(-28, 0, 0), "upperarm_r": Vector3(-36.0, 0, 52), "lowerarm_r": Vector3(-38, 0, 0), "thigh_l": Vector3(-46, 0, 10), "calf_l": Vector3(8, 0, 0), "thigh_r": Vector3(-62, 0, -14), "calf_r": Vector3(104, 0, 0)}],
				[0.3, Vector3(0, -0.48, 0), {"pelvis": Vector3(-37, 0, -6), "spine_02": Vector3(25, 0, 0), "Head": Vector3(11, 0, 0), "upperarm_l": Vector3(51.0, 0, -58), "lowerarm_l": Vector3(-31, 0, 0), "upperarm_r": Vector3(-33.0, 0, 52), "lowerarm_r": Vector3(-41, 0, 0), "thigh_l": Vector3(-43, 0, 10), "calf_l": Vector3(5, 0, 0), "thigh_r": Vector3(-59, 0, -14), "calf_r": Vector3(101, 0, 0)}],
				[0.6, Vector3(0, -0.5, 0), {"pelvis": Vector3(-34, 0, -6), "spine_02": Vector3(22, 0, 0), "Head": Vector3(14, 0, 0), "upperarm_l": Vector3(48.0, 0, -58), "lowerarm_l": Vector3(-28, 0, 0), "upperarm_r": Vector3(-36.0, 0, 52), "lowerarm_r": Vector3(-38, 0, 0), "thigh_l": Vector3(-46, 0, 10), "calf_l": Vector3(8, 0, 0), "thigh_r": Vector3(-62, 0, -14), "calf_r": Vector3(104, 0, 0)}],
			]))
			_register(lib, "skein_cling", _build_clip(skeleton, prefix, 1.4, Animation.LOOP_LINEAR, [
				[0.0, Vector3(0, -0.2, 0), {"pelvis": Vector3(-6, 0, 0), "spine_02": Vector3(14, 0, 0), "Head": Vector3(-24, 18, 0), "upperarm_l": Vector3(-150.0, 0, -76), "lowerarm_l": Vector3(-34, 0, 0), "upperarm_r": Vector3(-96.0, 0, 62), "lowerarm_r": Vector3(-52, 0, 0), "thigh_l": Vector3(-92, 0, 34), "calf_l": Vector3(112, 0, 0), "thigh_r": Vector3(-48, 0, -32), "calf_r": Vector3(86, 0, 0)}],
				[0.7, Vector3(0, -0.18, 0), {"pelvis": Vector3(-9, 0, 0), "spine_02": Vector3(17, 0, 0), "Head": Vector3(-27, 18, 0), "upperarm_l": Vector3(-147.0, 0, -76), "lowerarm_l": Vector3(-37, 0, 0), "upperarm_r": Vector3(-93.0, 0, 62), "lowerarm_r": Vector3(-55, 0, 0), "thigh_l": Vector3(-89, 0, 34), "calf_l": Vector3(109, 0, 0), "thigh_r": Vector3(-45, 0, -32), "calf_r": Vector3(83, 0, 0)}],
				[1.4, Vector3(0, -0.2, 0), {"pelvis": Vector3(-6, 0, 0), "spine_02": Vector3(14, 0, 0), "Head": Vector3(-24, 18, 0), "upperarm_l": Vector3(-150.0, 0, -76), "lowerarm_l": Vector3(-34, 0, 0), "upperarm_r": Vector3(-96.0, 0, 62), "lowerarm_r": Vector3(-52, 0, 0), "thigh_l": Vector3(-92, 0, 34), "calf_l": Vector3(112, 0, 0), "thigh_r": Vector3(-48, 0, -32), "calf_r": Vector3(86, 0, 0)}],
			]))
			_register(lib, "skein_soar", _build_clip(skeleton, prefix, 0.8, Animation.LOOP_LINEAR, [
				[0.0, Vector3(0, 0.0, 0), {"pelvis": Vector3(34, 0, 0), "spine_02": Vector3(-16, 0, 0), "Head": Vector3(-22, 0, 0), "upperarm_l": Vector3(36, 0, -42), "lowerarm_l": Vector3(-22, 0, 0), "upperarm_r": Vector3(36, 0, 42), "lowerarm_r": Vector3(-22, 0, 0), "thigh_l": Vector3(-34, 0, 6), "calf_l": Vector3(74, 0, 0), "thigh_r": Vector3(18, 0, -6), "calf_r": Vector3(36, 0, 0)}],
				[0.4, Vector3(0, 0.02, 0), {"pelvis": Vector3(31, 0, 0), "spine_02": Vector3(-13, 0, 0), "Head": Vector3(-25, 0, 0), "upperarm_l": Vector3(39, 0, -42), "lowerarm_l": Vector3(-25, 0, 0), "upperarm_r": Vector3(39, 0, 42), "lowerarm_r": Vector3(-25, 0, 0), "thigh_l": Vector3(-31, 0, 6), "calf_l": Vector3(71, 0, 0), "thigh_r": Vector3(21, 0, -6), "calf_r": Vector3(33, 0, 0)}],
				[0.8, Vector3(0, 0.0, 0), {"pelvis": Vector3(34, 0, 0), "spine_02": Vector3(-16, 0, 0), "Head": Vector3(-22, 0, 0), "upperarm_l": Vector3(36, 0, -42), "lowerarm_l": Vector3(-22, 0, 0), "upperarm_r": Vector3(36, 0, 42), "lowerarm_r": Vector3(-22, 0, 0), "thigh_l": Vector3(-34, 0, 6), "calf_l": Vector3(74, 0, 0), "thigh_r": Vector3(18, 0, -6), "calf_r": Vector3(36, 0, 0)}],
			]))

		&"ROOTCALLER":
			# Real levitating earth-sage flight poses (never overwritten by Jump/Roll).
			if lib.has_animation("rootcaller_hover"):
				_register(lib, "hover_idle", lib.get_animation("rootcaller_hover").duplicate() as Animation)
			if lib.has_animation("rootcaller_flight_cruise"):
				_register(lib, "flight_cruise", lib.get_animation("rootcaller_flight_cruise").duplicate() as Animation)
			if lib.has_animation("rootcaller_flight_boost"):
				_register(lib, "flight_boost", lib.get_animation("rootcaller_flight_boost").duplicate() as Animation)
			# 4 completely distinct poses for rootquake, earth_launch, aerial_exec_grab, slam_dive.
			_register(lib, "rootquake", _build_clip(skeleton, prefix, 0.90, Animation.LOOP_NONE, [
				[0.0, Vector3(0, 0.02, 0), {"pelvis": Vector3(-12, 0, 0), "spine_02": Vector3(-16, 0, 0), "Head": Vector3(-20, 0, 0), "upperarm_l": Vector3(-156, 10, -24), "lowerarm_l": Vector3(-22, 0, 0), "upperarm_r": Vector3(-156, -10, 24), "lowerarm_r": Vector3(-22, 0, 0)}],
				[0.28, Vector3(0, -0.34, 0), {"pelvis": Vector3(42, 0, 0), "spine_01": Vector3(18, 0, 0), "spine_02": Vector3(24, 0, 0), "Head": Vector3(-34, 0, 0), "thigh_l": Vector3(-72, 0, 18), "calf_l": Vector3(98, 0, 0), "thigh_r": Vector3(-72, 0, -18), "calf_r": Vector3(98, 0, 0), "upperarm_l": Vector3(-68, 12, -14), "lowerarm_l": Vector3(-8, 0, 0), "upperarm_r": Vector3(-68, -12, 14), "lowerarm_r": Vector3(-8, 0, 0)}],
				[0.62, Vector3(0, -0.26, 0), {"pelvis": Vector3(30, 0, 0), "spine_02": Vector3(16, 0, 0), "thigh_l": Vector3(-54, 0, 16), "calf_l": Vector3(74, 0, 0), "thigh_r": Vector3(-54, 0, -16), "calf_r": Vector3(74, 0, 0), "upperarm_l": Vector3(-56, 0, -34), "upperarm_r": Vector3(-56, 0, 34)}],
				[0.90, Vector3.ZERO, {"pelvis": Vector3.ZERO, "spine_01": Vector3.ZERO, "spine_02": Vector3.ZERO, "Head": Vector3.ZERO, "thigh_l": Vector3.ZERO, "calf_l": Vector3.ZERO, "thigh_r": Vector3.ZERO, "calf_r": Vector3.ZERO, "upperarm_l": Vector3.ZERO, "lowerarm_l": Vector3.ZERO, "upperarm_r": Vector3.ZERO, "lowerarm_r": Vector3.ZERO}],
			]))
			_register(lib, "earth_launch", lib.get_animation("heave_ground").duplicate() as Animation)
			_register(lib, "aerial_exec_grab", _build_clip(skeleton, prefix, 0.52, Animation.LOOP_NONE, [
				[0.0, Vector3(0, 0.06, 0), {"pelvis": Vector3(54, 0, 0), "spine_02": Vector3(-16, 0, 0), "Head": Vector3(-32, 0, 0), "upperarm_l": Vector3(-108, -14, -26), "lowerarm_l": Vector3(-14, 0, 0), "upperarm_r": Vector3(-108, 14, 26), "lowerarm_r": Vector3(-14, 0, 0), "thigh_l": Vector3(22, 0, 12), "calf_l": Vector3(34, 0, 0), "thigh_r": Vector3(-18, 0, -12), "calf_r": Vector3(44, 0, 0)}],
				[0.24, Vector3(0, 0.04, 0), {"pelvis": Vector3(46, 0, 0), "spine_02": Vector3(-10, 0, 0), "Head": Vector3(-24, 0, 0), "upperarm_l": Vector3(-86, 22, -12), "lowerarm_l": Vector3(-48, 0, 0), "upperarm_r": Vector3(-86, -22, 12), "lowerarm_r": Vector3(-48, 0, 0), "thigh_l": Vector3(16, 0, 10), "thigh_r": Vector3(-12, 0, -10)}],
				[0.52, Vector3.ZERO, {"pelvis": Vector3.ZERO, "spine_02": Vector3.ZERO, "Head": Vector3.ZERO, "upperarm_l": Vector3.ZERO, "lowerarm_l": Vector3.ZERO, "upperarm_r": Vector3.ZERO, "lowerarm_r": Vector3.ZERO, "thigh_l": Vector3.ZERO, "calf_l": Vector3.ZERO, "thigh_r": Vector3.ZERO, "calf_r": Vector3.ZERO}],
			]))
			_register(lib, "slam_dive", _build_clip(skeleton, prefix, 0.80, Animation.LOOP_LINEAR, [
				[0.0, Vector3(0, 0.0, 0), {"pelvis": Vector3(76, 0, 0), "spine_02": Vector3(-18, 0, 0), "Head": Vector3(-40, 0, 0), "upperarm_l": Vector3(-156, 12, -14), "lowerarm_l": Vector3(-12, 0, 0), "upperarm_r": Vector3(-156, -12, 14), "lowerarm_r": Vector3(-12, 0, 0), "thigh_l": Vector3(-28, 0, 10), "calf_l": Vector3(72, 0, 0), "thigh_r": Vector3(18, 0, -10), "calf_r": Vector3(44, 0, 0)}],
				[0.80, Vector3(0, 0.0, 0), {"pelvis": Vector3(76, 0, 0), "spine_02": Vector3(-18, 0, 0), "Head": Vector3(-40, 0, 0), "upperarm_l": Vector3(-156, 12, -14), "lowerarm_l": Vector3(-12, 0, 0), "upperarm_r": Vector3(-156, -12, 14), "lowerarm_r": Vector3(-12, 0, 0), "thigh_l": Vector3(-28, 0, 10), "calf_l": Vector3(72, 0, 0), "thigh_r": Vector3(18, 0, -10), "calf_r": Vector3(44, 0, 0)}],
			]))

		&"RINGWRIGHT":
			# Unmistakable ring_cage overhead-to-wide dome cast + distinct slam_dive vs aerial_exec_grab vs call_storm.
			_register(lib, "ring_cage", _build_clip(skeleton, prefix, 0.56, Animation.LOOP_NONE, [
				[0.0, Vector3(0, -0.04, 0), {"pelvis": Vector3(-6, 0, 0), "spine_02": Vector3(-12, 0, 0), "upperarm_l": Vector3(-144, 18, -20), "lowerarm_l": Vector3(-24, 0, 0), "upperarm_r": Vector3(-144, -18, 20), "lowerarm_r": Vector3(-24, 0, 0)}],
				[0.24, Vector3(0, 0.04, 0), {"pelvis": Vector3(6, 0, 0), "spine_02": Vector3(10, 0, 0), "Head": Vector3(-8, 0, 0), "upperarm_l": Vector3(-82, -26, -84), "lowerarm_l": Vector3(-10, 0, 0), "upperarm_r": Vector3(-82, 26, 84), "lowerarm_r": Vector3(-10, 0, 0), "thigh_l": Vector3(-18, 0, 12), "calf_l": Vector3(26, 0, 0), "thigh_r": Vector3(12, 0, -12)}],
				[0.56, Vector3.ZERO, {"pelvis": Vector3.ZERO, "spine_02": Vector3.ZERO, "Head": Vector3.ZERO, "upperarm_l": Vector3.ZERO, "lowerarm_l": Vector3.ZERO, "upperarm_r": Vector3.ZERO, "lowerarm_r": Vector3.ZERO, "thigh_l": Vector3.ZERO, "calf_l": Vector3.ZERO, "thigh_r": Vector3.ZERO}],
			]))
			_register(lib, "slam_dive", _build_clip(skeleton, prefix, 0.80, Animation.LOOP_LINEAR, [
				[0.0, Vector3.ZERO, {"pelvis": Vector3(72, 0, 0), "spine_02": Vector3(-18, 0, 0), "Head": Vector3(-38, 0, 0), "upperarm_l": Vector3(44, 0, -56), "lowerarm_l": Vector3(-14, 0, 0), "upperarm_r": Vector3(44, 0, 56), "lowerarm_r": Vector3(-14, 0, 0), "thigh_l": Vector3(16, 0, 6), "calf_l": Vector3(24, 0, 0), "thigh_r": Vector3(-22, 0, -6), "calf_r": Vector3(58, 0, 0)}],
				[0.80, Vector3.ZERO, {"pelvis": Vector3(72, 0, 0), "spine_02": Vector3(-18, 0, 0), "Head": Vector3(-38, 0, 0), "upperarm_l": Vector3(44, 0, -56), "lowerarm_l": Vector3(-14, 0, 0), "upperarm_r": Vector3(44, 0, 56), "lowerarm_r": Vector3(-14, 0, 0), "thigh_l": Vector3(16, 0, 6), "calf_l": Vector3(24, 0, 0), "thigh_r": Vector3(-22, 0, -6), "calf_r": Vector3(58, 0, 0)}],
			]))
			_register(lib, "aerial_exec_grab", _build_clip(skeleton, prefix, 0.50, Animation.LOOP_NONE, [
				[0.0, Vector3(0, 0.06, 0), {"pelvis": Vector3(44, 0, 0), "spine_02": Vector3(-10, 0, 0), "Head": Vector3(-22, 0, 0), "upperarm_l": Vector3(-102, -22, -32), "lowerarm_l": Vector3(-16, 0, 0), "upperarm_r": Vector3(-102, 22, 32), "lowerarm_r": Vector3(-16, 0, 0), "thigh_l": Vector3(-34, 0, 12), "calf_l": Vector3(68, 0, 0), "thigh_r": Vector3(18, 0, -10)}],
				[0.24, Vector3(0, 0.04, 0), {"pelvis": Vector3(36, 0, 0), "spine_02": Vector3(6, 0, 0), "upperarm_l": Vector3(-84, 34, -12), "lowerarm_l": Vector3(-56, 0, 0), "upperarm_r": Vector3(-84, -34, 12), "lowerarm_r": Vector3(-56, 0, 0)}],
				[0.50, Vector3.ZERO, {"pelvis": Vector3.ZERO, "spine_02": Vector3.ZERO, "Head": Vector3.ZERO, "upperarm_l": Vector3.ZERO, "lowerarm_l": Vector3.ZERO, "upperarm_r": Vector3.ZERO, "lowerarm_r": Vector3.ZERO, "thigh_l": Vector3.ZERO, "calf_l": Vector3.ZERO, "thigh_r": Vector3.ZERO}],
			]))
			_register(lib, "call_storm", lib.get_animation("overhead_raise").duplicate() as Animation)

		&"HEXHAND":
			# Keep bo-staff strictly outside right shoulder/torso line and card flick crisp without cloth clipping.
			if lib.has_animation("hex_staff_a"):
				_register(lib, "swing_a", lib.get_animation("hex_staff_a").duplicate() as Animation)
			if lib.has_animation("hex_staff_b"):
				_register(lib, "swing_b", lib.get_animation("hex_staff_b").duplicate() as Animation)
			if lib.has_animation("hex_staff_heavy"):
				_register(lib, "swing_heavy", lib.get_animation("hex_staff_heavy").duplicate() as Animation)
			if lib.has_animation("card_flick_a"):
				_register(lib, "web_shot", lib.get_animation("card_flick_a").duplicate() as Animation)
			if lib.has_animation("staff_vault"):
				_register(lib, "air_brake_flip", lib.get_animation("staff_vault").duplicate() as Animation)


static func _register(lib: AnimationLibrary, anim_name: String, anim: Animation) -> void:
	if lib.has_animation(anim_name):
		lib.remove_animation(anim_name)
	lib.add_animation(anim_name, anim)


## Builds an Animation from keyframes: each entry is [time_s, pelvis_world_offset: Vector3, bone_deg_dict].
static func _build_clip(skeleton: Skeleton3D, prefix: String, length_s: float, loop_mode: Animation.LoopMode, keys: Array) -> Animation:
	var anim: Animation = Animation.new()
	anim.length = length_s
	anim.loop_mode = loop_mode
	var bones_used: Dictionary = {}
	for k: Variant in keys:
		var bdict: Dictionary = (k as Array)[2]
		for bname: String in bdict.keys():
			bones_used[bname] = true
	var pelvis_idx: int = skeleton.find_bone("pelvis")
	if pelvis_idx >= 0:
		var pos_track: int = anim.add_track(Animation.TYPE_POSITION_3D)
		anim.track_set_path(pos_track, NodePath("%s:pelvis" % prefix))
		anim.track_set_interpolation_type(pos_track, Animation.INTERPOLATION_CUBIC)
		var parent_idx: int = skeleton.get_bone_parent(pelvis_idx)
		var parent_inv: Basis = skeleton.get_bone_global_rest(parent_idx).basis.inverse() if parent_idx >= 0 else Basis.IDENTITY
		var rest_pos: Vector3 = skeleton.get_bone_rest(pelvis_idx).origin
		var mscale: float = maxf(0.001, skeleton.motion_scale)
		for k: Variant in keys:
			var arr: Array = k as Array
			var offset_world: Vector3 = arr[1]
			var pos_local: Vector3 = (rest_pos + parent_inv * offset_world) / mscale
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
			var delta_basis: Basis = Basis.from_euler(Vector3(deg_to_rad(deg_vec.x), deg_to_rad(deg_vec.y), deg_to_rad(deg_vec.z)))
			var new_local: Basis = local_rest * (global_inv * delta_basis * global_rest)
			anim.rotation_track_insert_key(track, float(arr[0]), new_local.get_rotation_quaternion().normalized())
	return anim

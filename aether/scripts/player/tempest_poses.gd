class_name TempestPoses
extends RefCounted

## Tempest's authored body poses: ground idles, axe-carrying run overrides, flight/hover matrix, and combat moves.
## Uses the same model-space directional limb convention as PetrelPoses (+X his left, +Y up, +Z ahead, seen from
## his chest for arms and hips for legs), avoiding T-pose Euler quirks on the 65-joint Quaternius rig.
##   hips                     shift of the pelvis in metres
##   pelvis, spine_01, ...    turn in degrees (x leans forward, y turns left, z tips to the right)
##   arm_l / arm_r            [upper arm, forearm, palm, fingers] directions
##   leg_l / leg_r            [thigh, shin] directions and toe pitch in degrees
##   fist / fist_l / fist_r   0 open hand, 1 closed grip (right hand grips the axe haft)

const TORSO: Array[String] = ["pelvis", "spine_01", "spine_02", "spine_03", "neck_01", "Head"]
const FINGERS: Array[String] = ["index", "middle", "ring", "pinky"]
const LOOP_KEYS: int = 12
const RIGHT_ARM_BONES: Array[String] = ["upperarm_r", "lowerarm_r", "hand_r"]

static var _baked: Dictionary[String, Animation] = {}


static func release() -> void:
	_baked.clear()


## Puts all of Tempest's authored clips into his AnimationPlayer and fixes right-arm axe carry on walk/jog/sprint.
static func fill(player: AnimationPlayer, skeleton: Skeleton3D) -> void:
	var library: AnimationLibrary = player.get_animation_library("")
	if library == null:
		return
	var prefix: String = HeroPoseBank.detect_skeleton_prefix(player, skeleton)
	if _baked.is_empty():
		_bake(skeleton, prefix)
	for clip: String in _baked:
		if library.has_animation(clip):
			library.remove_animation(clip)
		library.add_animation(clip, _baked[clip])
	# Keep genuine UAL stride legs/pelvis/left-arm on walk/jog/run_sprint, but lock the right arm to a heavy
	# low-side axe carry so Stormbreaker never swings behind his head or clips his shoulder/cape.
	_overlay_run_axe(library, skeleton, prefix, "walk", 0.08, -0.10, -0.12)
	_overlay_run_axe(library, skeleton, prefix, "jog", 0.14, -0.18, -0.18)
	_overlay_run_axe(library, skeleton, prefix, "run_sprint", 0.22, -0.26, -0.24)


# --- Base poses ----------------------------------------------------------------------------------

## Heroic standing idle: broad storm-god stance, chest tall, axe carried heavy and clear at his right side.
static func _idle() -> Dictionary:
	return {
		"hips": Vector3(0.0, -0.02, 0.0),
		"pelvis": Vector3(2, -6, 0), "spine_01": Vector3(0, 3, 0), "spine_02": Vector3(-2, 4, 0), "spine_03": Vector3(-3, 2, 0),
		"neck_01": Vector3(2, -2, 0), "Head": Vector3(2, -2, 0),
		"arm_l": [Vector3(0.32, -0.94, 0.08), Vector3(0.18, -0.88, 0.44), Vector3(-0.78, -0.58, 0.16), Vector3(0.12, -0.55, 0.82)],
		"arm_r": [Vector3(-0.38, -0.91, 0.10), Vector3(-0.34, -0.90, 0.24), Vector3(0.88, -0.25, 0.40), Vector3(0.04, -0.80, -0.58)],
		"leg_l": [Vector3(0.14, -0.98, 0.12), Vector3(0.12, -0.99, -0.06), 0.0],
		"leg_r": [Vector3(-0.16, -0.98, -0.08), Vector3(-0.14, -0.99, -0.12), 4.0],
		"fist_l": 0.45,
		"fist_r": 1.0,
	}


## Upright commanding storm-god hover: chest proud, axe held forward-right clear of head and cape.
static func _hover() -> Dictionary:
	return {
		"hips": Vector3.ZERO,
		"pelvis": Vector3(-4, -8, 0), "spine_01": Vector3(0, 4, 0), "spine_02": Vector3(-4, 5, 0), "spine_03": Vector3(-4, 4, 0),
		"neck_01": Vector3(3, -3, 0), "Head": Vector3(4, -2, 0),
		"arm_l": [Vector3(0.46, -0.86, -0.16), Vector3(0.34, -0.78, 0.52), Vector3(-0.56, -0.76, 0.28), Vector3(0.24, -0.35, 0.90)],
		"arm_r": [Vector3(-0.42, -0.68, 0.60), Vector3(-0.26, -0.16, 0.95), Vector3(0.86, -0.32, 0.38), Vector3(-0.24, 0.72, 0.64)],
		"leg_l": [Vector3(0.12, -0.92, 0.36), Vector3(0.08, -0.90, -0.42), 28.0],
		"leg_r": [Vector3(-0.14, -0.99, -0.08), Vector3(-0.10, -0.96, -0.26), 38.0],
		"fist_l": 0.75,
		"fist_r": 1.0,
	}


## Heroic upright cruise: forward lean ~22 deg (distinct from Petrel's flat dart), axe leading forward-right.
static func _cruise() -> Dictionary:
	return {
		"hips": Vector3.ZERO,
		"pelvis": Vector3(22, -10, 0), "spine_01": Vector3(2, 5, 0), "spine_02": Vector3(-6, 6, 0), "spine_03": Vector3(-8, 6, 0),
		"neck_01": Vector3(-8, -4, 0), "Head": Vector3(-10, -4, 0),
		"arm_l": [Vector3(0.44, -0.78, -0.44), Vector3(0.32, -0.76, -0.56), Vector3(-0.62, -0.66, -0.40), Vector3(0.18, -0.74, 0.64)],
		"arm_r": [Vector3(-0.34, -0.36, 0.86), Vector3(-0.18, 0.08, 0.98), Vector3(0.92, -0.24, 0.28), Vector3(-0.18, 0.76, 0.62)],
		"leg_l": [Vector3(0.12, -0.84, 0.52), Vector3(0.08, -0.84, -0.52), 38.0],
		"leg_r": [Vector3(-0.12, -0.97, -0.22), Vector3(-0.08, -0.94, -0.34), 48.0],
		"fist_l": 0.9,
		"fist_r": 1.0,
	}


## Full storm-god lance boost: right arm extended ahead with axe leading, left fist swept back, cape streaming.
static func _boost() -> Dictionary:
	return {
		"hips": Vector3.ZERO,
		"pelvis": Vector3(38, -12, 0), "spine_01": Vector3(0, 6, 0), "spine_02": Vector3(-10, 8, 0), "spine_03": Vector3(-12, 8, 0),
		"neck_01": Vector3(-12, -6, 0), "Head": Vector3(-16, -6, 0),
		"arm_l": [Vector3(0.38, -0.66, -0.64), Vector3(0.28, -0.58, -0.76), Vector3(-0.68, -0.58, -0.44), Vector3(0.14, -0.82, 0.55)],
		"arm_r": [Vector3(-0.20, 0.14, 0.96), Vector3(-0.10, 0.20, 0.97), Vector3(0.94, -0.18, 0.26), Vector3(-0.14, 0.80, 0.58)],
		"leg_l": [Vector3(0.10, -0.76, 0.64), Vector3(0.06, -0.76, -0.64), 48.0],
		"leg_r": [Vector3(-0.10, -0.94, -0.32), Vector3(-0.06, -0.92, -0.38), 58.0],
		"fist_l": 1.0,
		"fist_r": 1.0,
	}


static func _with(base: Dictionary, over: Dictionary) -> Dictionary:
	var out: Dictionary = base.duplicate(true)
	out.merge(over.duplicate(true), true)
	return out


static func mirrored(pose: Dictionary) -> Dictionary:
	var out: Dictionary = {}
	for key: String in pose:
		var into: String = key
		if key.ends_with("_l"):
			into = key.trim_suffix("_l") + "_r"
		elif key.ends_with("_r"):
			into = key.trim_suffix("_r") + "_l"
		var v: Variant = pose[key]
		if v is Array:
			var limb: Array = []
			for part: Variant in v as Array:
				limb.append((part as Vector3) * Vector3(-1, 1, 1) if part is Vector3 else part)
			out[into] = limb
		elif key == "hips":
			out[into] = (v as Vector3) * Vector3(-1, 1, 1)
		elif v is Vector3:
			out[into] = (v as Vector3) * Vector3(1, -1, -1)
		else:
			out[into] = v
	return out


# --- Clip baking ---------------------------------------------------------------------------------

static func _bake(skeleton: Skeleton3D, prefix: String) -> void:
	var idle: Dictionary = _idle()
	var idle_breath: Array = [
		["hips", 0, Vector3(0.0, 0.015, 0.0), 1, 0.0],
		["spine_02", 0, Vector3(1.5, 0, 0), 1, 0.15],
		["spine_03", 0, Vector3(1.2, 0, 0), 1, 0.25],
		["arm_l", 0, Vector3(0, 0, 2.5), 1, 0.3],
		["arm_r", 0, Vector3(1.5, 0, -2.0), 1, 0.35],
	]
	_loop(skeleton, prefix, "idle_grounded", 3.2, idle, idle_breath)
	_loop(skeleton, prefix, "idle_var_a", 4.2, _with(idle, {
		"pelvis": Vector3(2, -10, 2), "spine_02": Vector3(-2, 6, -2),
		"Head": Vector3(2, 10, 0),
	}), idle_breath + [
		["Head", 0, Vector3(0, 16, 0), 1, 0.0],
		["neck_01", 0, Vector3(0, 8, 0), 1, 0.95],
	])
	_loop(skeleton, prefix, "idle_var_b", 3.8, _with(idle, {
		"hips": Vector3(0.0, -0.04, 0.0),
		"pelvis": Vector3(4, 4, -2), "spine_02": Vector3(-3, -4, 2),
		"arm_r": [Vector3(-0.40, -0.88, 0.22), Vector3(-0.28, -0.78, 0.56), Vector3(0.84, -0.36, 0.38), Vector3(-0.22, -0.60, 0.76)],
	}), idle_breath + [
		["arm_r", 1, Vector3(4, 0, -3), 1, 0.2],
		["Head", 0, Vector3(-2, -12, 0), 1, 0.1],
	])

	# Stage 1 baseline flight loops (eliminates HeroPoseBank T-pose immediately; expanded to full matrix in Stage 2).
	var hover_breath: Array = [
		["hips", 0, Vector3(0.0, 0.045, 0.0), 2, 0.0],
		["spine_02", 0, Vector3(1.8, 0, 0), 2, 0.2],
		["arm_l", 0, Vector3(0, 0, 4.0), 2, 0.35],
		["arm_r", 0, Vector3(2.0, 0, -3.0), 2, 0.4],
		["leg_l", 0, Vector3(4.0, 0, 0), 2, 0.45],
		["leg_r", 0, Vector3(3.0, 0, 0), 2, 0.6],
	]
	var flight_hum: Array = [
		["hips", 0, Vector3(0.0, 0.02, 0.0), 2, 0.0],
		["arm_l", 1, Vector3(2.5, 0, 3.0), 2, 0.25],
		["arm_r", 1, Vector3(1.5, 0, -1.5), 2, 0.35],
		["leg_l", 1, Vector3(4.0, 0, 1.5), 2, 0.4],
		["leg_r", 1, Vector3(3.5, 0, -1.5), 2, 0.6],
	]
	_loop(skeleton, prefix, "tempest_hover", 3.6, _hover(), hover_breath)
	_loop(skeleton, prefix, "tempest_flight_cruise", 2.0, _cruise(), flight_hum)
	_loop(skeleton, prefix, "tempest_flight_boost", 1.2, _boost(), flight_hum)


## Re-authors ONLY the right arm + right fingers on an existing mocap locomotion clip (walk/jog/run_sprint) so the
## legs keep natural stride and ground contact while the heavy axe stays low and wide outside his body and cape.
static func _overlay_run_axe(library: AnimationLibrary, skeleton: Skeleton3D, prefix: String, clip_name: String, swing_amp: float, back_bias: float, drop_bias: float) -> void:
	if not library.has_animation(clip_name):
		return
	var src: Animation = library.get_animation(clip_name)
	if src == null or src.length <= 0.01:
		return
	var anim: Animation = src.duplicate() as Animation
	anim.loop_mode = Animation.LOOP_LINEAR
	# Map existing rotation tracks by bone name so we can sample the animated chest chain.
	var track_by_bone: Dictionary = {}
	for t: int in anim.get_track_count():
		if anim.track_get_type(t) == Animation.TYPE_ROTATION_3D:
			var b: String = String(anim.track_get_path(t)).get_slice(":", 1)
			track_by_bone[b] = t
	# Collect bones we are replacing.
	var replace_bones: Array[String] = RIGHT_ARM_BONES.duplicate()
	for finger: String in FINGERS:
		for joint: int in [1, 2, 3]:
			var fb: String = "%s_%02d_r" % [finger, joint]
			if skeleton.find_bone(fb) >= 0:
				replace_bones.append(fb)
	# Remove old tracks for those bones (iterate backwards so indices stay valid).
	for t: int in range(anim.get_track_count() - 1, -1, -1):
		if anim.track_get_type(t) == Animation.TYPE_ROTATION_3D:
			var b: String = String(anim.track_get_path(t)).get_slice(":", 1)
			if replace_bones.has(b):
				anim.remove_track(t)
	# Rebuild lookup after removals (only need parent chain up to clavicle_r).
	track_by_bone.clear()
	for t: int in anim.get_track_count():
		if anim.track_get_type(t) == Animation.TYPE_ROTATION_3D:
			var b: String = String(anim.track_get_path(t)).get_slice(":", 1)
			track_by_bone[b] = t
	var out_tracks: Dictionary[String, int] = {}
	for b: String in replace_bones:
		var tr: int = anim.add_track(Animation.TYPE_ROTATION_3D)
		anim.track_set_path(tr, NodePath("%s:%s" % [prefix, b]))
		anim.track_set_interpolation_type(tr, Animation.INTERPOLATION_LINEAR)
		out_tracks[b] = tr

	var clav_idx: int = skeleton.find_bone("clavicle_r")
	var chain: Array[int] = []
	var cur: int = clav_idx
	while cur >= 0:
		chain.push_front(cur)
		cur = skeleton.get_bone_parent(cur)

	var steps: int = maxi(12, int(ceilf(anim.length * 24.0)))
	for k: int in steps + 1:
		var frac: float = float(k) / float(steps)
		var time_s: float = frac * anim.length
		# Compute animated global basis of clavicle_r, then delta from global rest.
		var glob: Basis = Basis.IDENTITY
		for b_idx: int in chain:
			var b_name: String = skeleton.get_bone_name(b_idx)
			var local_b: Basis
			if track_by_bone.has(b_name):
				local_b = Basis(anim.rotation_track_interpolate(int(track_by_bone[b_name]), time_s))
			else:
				local_b = skeleton.get_bone_rest(b_idx).basis
			glob = glob * local_b
		var clav_rest_glob: Basis = skeleton.get_bone_global_rest(clav_idx).basis if clav_idx >= 0 else Basis.IDENTITY
		var chest_turn: Basis = glob * clav_rest_glob.inverse()

		# Subtle rhythmic carry swing (arm stays low and wide to the right, haft trailing slightly back-down).
		var phase: float = sin(frac * TAU)
		var upper: Vector3 = Vector3(-0.42, -0.86 + drop_bias * 0.25, back_bias + swing_amp * 0.65 * phase).normalized()
		var fore: Vector3 = Vector3(-0.34, -0.80 + drop_bias * 0.35, 0.28 + back_bias * 0.4 + swing_amp * phase).normalized()
		var palm: Vector3 = Vector3(0.86, -0.40, 0.28).normalized()
		var fingers: Vector3 = Vector3(-0.22, -0.84, 0.48 + swing_amp * 0.4 * phase).normalized()

		var turn: Dictionary = {}
		if clav_idx >= 0:
			turn["clavicle_r"] = chest_turn
		var out: Dictionary = {}
		_solve_arm(skeleton, turn, out, "r", [upper, fore, palm, fingers], 1.0)
		for b: String in out:
			if out_tracks.has(b):
				anim.rotation_track_insert_key(out_tracks[b], time_s, out[b])
	library.remove_animation(clip_name)
	library.add_animation(clip_name, anim)


# --- Loop / clip solver (mirrors PetrelPoses) ----------------------------------------------------

static func _loop(skeleton: Skeleton3D, prefix: String, clip: String, seconds: float, base: Dictionary, layers: Array) -> void:
	var keys: Array = []
	var most: int = 1
	for layer: Array in layers:
		most = maxi(most, int(layer[3]))
	var count: int = maxi(LOOP_KEYS, most * 6)
	for k: int in count + 1:
		var t: float = float(k) / float(count)
		var pose: Dictionary = base.duplicate(true)
		for layer: Array in layers:
			var part: String = layer[0]
			var swing: Vector3 = (layer[2] as Vector3) * sin(TAU * (t * int(layer[3]) + float(layer[4])))
			var now: Variant = pose.get(part, Vector3.ZERO)
			if now is Array:
				(now as Array)[int(layer[1])] = Basis.from_euler(swing * (PI / 180.0)) * ((now as Array)[int(layer[1])] as Vector3)
				pose[part] = now
			else:
				pose[part] = (now as Vector3) + swing
		keys.append([t * seconds, pose])
	_clip(skeleton, prefix, clip, true, keys)


static func _clip(skeleton: Skeleton3D, prefix: String, clip: String, loops: bool, keys: Array) -> void:
	var anim: Animation = Animation.new()
	anim.length = float((keys[-1] as Array)[0])
	anim.loop_mode = Animation.LOOP_LINEAR if loops else Animation.LOOP_NONE
	var tracks: Dictionary[String, int] = {}
	for key: Array in keys:
		var pose: Dictionary = key[1]
		var turns: Dictionary = _solve(skeleton, pose)
		for bone: String in turns:
			if not tracks.has(bone):
				var track: int = anim.add_track(Animation.TYPE_ROTATION_3D)
				anim.track_set_path(track, NodePath("%s:%s" % [prefix, bone]))
				anim.track_set_interpolation_type(track, Animation.INTERPOLATION_LINEAR if loops else Animation.INTERPOLATION_CUBIC)
				tracks[bone] = track
			anim.rotation_track_insert_key(tracks[bone], float(key[0]), turns[bone])
		if pose.has("hips") or not pose.has("arm_l") or pose.has("pelvis"):
			if not tracks.has("@hips"):
				var place: int = anim.add_track(Animation.TYPE_POSITION_3D)
				anim.track_set_path(place, NodePath("%s:pelvis" % prefix))
				tracks["@hips"] = place
			var hip: int = skeleton.find_bone("pelvis")
			var above: int = skeleton.get_bone_parent(hip)
			var into: Basis = skeleton.get_bone_global_rest(above).basis.inverse() if above >= 0 else Basis.IDENTITY
			anim.position_track_insert_key(tracks["@hips"], float(key[0]), (skeleton.get_bone_rest(hip).origin + into * (pose.get("hips", Vector3.ZERO) as Vector3)) / maxf(0.001, skeleton.motion_scale))
	_baked[clip] = anim


static func _solve(skeleton: Skeleton3D, pose: Dictionary) -> Dictionary:
	var turn: Dictionary = {}
	var out: Dictionary = {}
	for bone: String in TORSO:
		if pose.has(bone):
			_put(skeleton, turn, out, bone, _above(skeleton, turn, bone) * Basis.from_euler((pose[bone] as Vector3) * (PI / 180.0)))
	for side: String in ["l", "r"]:
		if pose.has("arm_" + side):
			var fist_key: String = "fist_" + side
			var curl: float = float(pose.get(fist_key, pose.get("fist", 1.0 if side == "r" else 0.4)))
			_solve_arm(skeleton, turn, out, side, pose["arm_" + side] as Array, curl)
		if pose.has("leg_" + side):
			var limb: Array = pose["leg_" + side]
			var hips: Basis = _above(skeleton, turn, "thigh_" + side)
			_put(skeleton, turn, out, "thigh_" + side, hips * _arc(Vector3.DOWN, limb[0]))
			var shin: Basis = hips * _arc(Vector3.DOWN, limb[1])
			_put(skeleton, turn, out, "calf_" + side, shin)
			_put(skeleton, turn, out, "foot_" + side, shin * Basis(Vector3.RIGHT, deg_to_rad(float(limb[2]))))
	return out


static func _solve_arm(skeleton: Skeleton3D, turn: Dictionary, out: Dictionary, side: String, limb: Array, curl: float) -> void:
	var sign_x: float = 1.0 if side == "l" else -1.0
	var chest: Basis = _above(skeleton, turn, "clavicle_" + side)
	var rest_way: Vector3 = Vector3(sign_x, 0, 0)
	_put(skeleton, turn, out, "upperarm_" + side, chest * _arc(rest_way, limb[0]))
	var fore: Vector3 = (limb[1] as Vector3).normalized()
	var palm: Vector3 = (limb[2] as Vector3).normalized()
	var fingers: Vector3 = limb[3] as Vector3
	fingers = (fingers - palm * fingers.dot(palm)).normalized()
	var lower: Basis = _arc(rest_way, fore)
	var has: Vector3 = lower * Vector3.DOWN
	var wants: Vector3 = palm - fore * palm.dot(fore)
	if wants.length() > 0.2:
		lower = Basis(fore, has.signed_angle_to(wants.normalized(), fore) * 0.6 * clampf(wants.length() * 1.4, 0.0, 1.0)) * lower
	_put(skeleton, turn, out, "lowerarm_" + side, chest * lower)
	var held: Basis = Basis(fingers, palm, fingers.cross(palm)) * Basis(rest_way, Vector3.DOWN, rest_way.cross(Vector3.DOWN)).inverse()
	_put(skeleton, turn, out, "hand_" + side, chest * held)
	for finger: String in FINGERS:
		for joint: int in [1, 2, 3]:
			var bone: String = "%s_%02d_%s" % [finger, joint, side]
			if skeleton.find_bone(bone) >= 0:
				_put(skeleton, turn, out, bone, _above(skeleton, turn, bone) * Basis(Vector3.BACK, -sign_x * deg_to_rad(8.0 + 72.0 * curl)))


static func _arc(from: Vector3, to: Vector3) -> Basis:
	var way: Vector3 = to.normalized()
	return Basis(Quaternion(from, way)) if from.dot(way) > -0.999 else Basis(Vector3.UP, PI)


static func _above(skeleton: Skeleton3D, turn: Dictionary, bone: String) -> Basis:
	var at: int = skeleton.get_bone_parent(skeleton.find_bone(bone))
	while at >= 0:
		var name_of: String = skeleton.get_bone_name(at)
		if turn.has(name_of):
			return turn[name_of]
		at = skeleton.get_bone_parent(at)
	return Basis.IDENTITY


static func _put(skeleton: Skeleton3D, turn: Dictionary, out: Dictionary, bone: String, whole: Basis) -> void:
	var index: int = skeleton.find_bone(bone)
	if index < 0:
		return
	var rest: Basis = skeleton.get_bone_global_rest(index).basis
	var own: Basis = _above(skeleton, turn, bone).inverse() * whole
	turn[bone] = whole
	out[bone] = (skeleton.get_bone_rest(index).basis * (rest.inverse() * own * rest)).get_rotation_quaternion().normalized()

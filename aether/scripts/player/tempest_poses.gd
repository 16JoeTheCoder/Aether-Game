class_name TempestPoses
extends RefCounted

## Tempest's authored body poses: ground idles, axe-carrying run overrides, full storm-god flight/hover/boost
## matrix, transitions, and combat moves.
## Uses the same model-space directional limb convention as PetrelPoses (+X his left, +Y up, +Z ahead, seen from
## his chest for arms and hips for legs), avoiding T-pose Euler quirks on the 65-joint Quaternius rig.
##   hips                     shift of the pelvis in metres
##   pelvis, spine_01, ...    turn in degrees (x leans forward, y turns left, z tips to the right)
##   arm_l / arm_r            [upper arm, forearm, palm, fingers] directions
##   leg_l / leg_r            [thigh, shin] directions and toe pitch in degrees
##   fist / fist_l / fist_r   0 open hand, 1 closed grip (right hand grips the axe haft)

const TORSO: Array[String] = ["pelvis", "spine_01", "spine_02", "spine_03", "neck_01", "Head"]
const FINGERS: Array[String] = ["index", "middle", "ring", "pinky"]
const LOOP_KEYS: int = 24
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


# --- Ground & Hover base poses -------------------------------------------------------------------

## Heroic standing idle: athletic Infinity War warrior stance (staggered feet, flexed knees, angled chest,
## poised left arm, Stormbreaker carried upright-forward-right completely clear of floor, face and cape).
static func _idle() -> Dictionary:
	return {
		"hips": Vector3(0.0, -0.07, 0.0),
		"pelvis": Vector3(6, -16, 0), "spine_01": Vector3(-2, 6, 0), "spine_02": Vector3(-4, 8, 0), "spine_03": Vector3(-4, 6, 0),
		"neck_01": Vector3(2, -4, 0), "Head": Vector3(2, -6, 0),
		"arm_l": [Vector3(0.36, -0.84, 0.40), Vector3(0.14, -0.52, 0.84), Vector3(-0.74, -0.56, 0.36), Vector3(0.14, -0.22, 0.96)],
		"arm_r": [Vector3(-0.42, -0.82, 0.38), Vector3(-0.30, -0.56, 0.77), Vector3(0.84, 0.34, 0.42), Vector3(-0.26, -0.84, 0.48)],
		"leg_l": [Vector3(0.18, -0.90, 0.38), Vector3(0.14, -0.96, -0.22), 0.0],
		"leg_r": [Vector3(-0.20, -0.94, -0.28), Vector3(-0.16, -0.90, -0.40), 10.0],
		"fist_l": 0.65,
		"fist_r": 1.0,
	}


## Upright commanding storm-god hover: chest proud, axe held high-guard clear of head and cape, left fist poised.
static func _hover() -> Dictionary:
	return {
		"hips": Vector3.ZERO,
		"pelvis": Vector3(-4, -8, 0), "spine_01": Vector3(0, 4, 0), "spine_02": Vector3(-4, 5, 0), "spine_03": Vector3(-4, 4, 0),
		"neck_01": Vector3(3, -3, 0), "Head": Vector3(4, -2, 0),
		"arm_l": [Vector3(0.46, -0.86, -0.14), Vector3(0.34, -0.76, 0.54), Vector3(-0.56, -0.76, 0.28), Vector3(0.24, -0.35, 0.90)],
		"arm_r": [Vector3(-0.54, -0.66, 0.52), Vector3(-0.38, -0.18, 0.90), Vector3(0.92, -0.18, 0.34), Vector3(-0.22, -0.88, 0.42)],
		"leg_l": [Vector3(0.12, -0.92, 0.36), Vector3(0.08, -0.90, -0.42), 28.0],
		"leg_r": [Vector3(-0.14, -0.99, -0.08), Vector3(-0.10, -0.96, -0.26), 38.0],
		"fist_l": 0.78,
		"fist_r": 1.0,
	}


## Hover drifting forward into cruise.
static func _hover_fwd() -> Dictionary:
	return _with(_hover(), {
		"pelvis": Vector3(12, -10, 0), "spine_02": Vector3(-5, 6, 0), "spine_03": Vector3(-6, 5, 0),
		"neck_01": Vector3(-4, -3, 0), "Head": Vector3(-6, -3, 0),
		"arm_l": [Vector3(0.44, -0.82, -0.36), Vector3(0.32, -0.78, -0.44), Vector3(-0.62, -0.68, -0.36), Vector3(0.18, -0.74, 0.64)],
		"arm_r": [Vector3(-0.46, -0.52, 0.72), Vector3(-0.30, -0.06, 0.95), Vector3(0.94, -0.14, 0.30), Vector3(-0.18, -0.84, 0.50)],
		"leg_l": [Vector3(0.12, -0.88, 0.46), Vector3(0.08, -0.86, -0.50), 34.0],
		"leg_r": [Vector3(-0.12, -0.98, -0.16), Vector3(-0.08, -0.95, -0.30), 44.0],
	})


## Hover backing off: leans back into the air, left palm out ahead, axe braced low-right.
static func _hover_back() -> Dictionary:
	return _with(_hover(), {
		"pelvis": Vector3(-20, -4, 0), "spine_01": Vector3(4, 2, 0), "spine_02": Vector3(6, 3, 0), "spine_03": Vector3(4, 2, 0),
		"neck_01": Vector3(6, -2, 0), "Head": Vector3(8, -2, 0),
		"arm_l": [Vector3(0.46, -0.64, 0.60), Vector3(0.24, -0.16, 0.95), Vector3(0.08, -0.22, 0.97), Vector3(0.44, 0.86, 0.18)],
		"arm_r": [Vector3(-0.56, -0.80, -0.18), Vector3(-0.44, -0.78, 0.44), Vector3(0.88, -0.26, 0.38), Vector3(0.06, -0.82, -0.56)],
		"leg_l": [Vector3(0.14, -0.78, 0.60), Vector3(0.10, -0.98, 0.12), 18.0],
		"leg_r": [Vector3(-0.16, -0.90, 0.40), Vector3(-0.10, -0.98, -0.06), 26.0],
		"fist_l": 0.15,
	})


## Hover strafing left: tipped left into the slide, legs trailing right, axe counter-balanced wide right.
static func _hover_strafe_l() -> Dictionary:
	return _with(_hover(), {
		"pelvis": Vector3(2, 6, -18), "spine_01": Vector3(0, 2, 4), "spine_02": Vector3(-2, 4, 6), "spine_03": Vector3(-2, 2, 4),
		"neck_01": Vector3(0, -4, 4), "Head": Vector3(0, -6, 6),
		"arm_l": [Vector3(0.38, -0.84, 0.38), Vector3(0.26, -0.52, 0.81), Vector3(-0.52, -0.78, 0.34), Vector3(0.28, -0.24, 0.92)],
		"arm_r": [Vector3(-0.76, -0.60, 0.24), Vector3(-0.74, -0.44, 0.50), Vector3(0.86, -0.28, 0.42), Vector3(-0.08, -0.86, -0.50)],
		"leg_l": [Vector3(-0.10, -0.92, 0.36), Vector3(-0.20, -0.88, -0.42), 30.0],
		"leg_r": [Vector3(-0.30, -0.94, 0.02), Vector3(-0.34, -0.90, -0.24), 40.0],
	})


## Hover strafing right: tipped right, axe leading out right, left fist out to balance, legs trailing left.
static func _hover_strafe_r() -> Dictionary:
	return _with(_hover(), {
		"pelvis": Vector3(2, -14, 18), "spine_01": Vector3(0, 4, -4), "spine_02": Vector3(-2, 6, -6), "spine_03": Vector3(-2, 4, -4),
		"neck_01": Vector3(0, 4, -4), "Head": Vector3(0, 6, -6),
		"arm_l": [Vector3(0.76, -0.58, -0.28), Vector3(0.72, -0.46, 0.50), Vector3(-0.74, -0.62, 0.24), Vector3(0.42, -0.32, 0.84)],
		"arm_r": [Vector3(-0.54, -0.56, 0.62), Vector3(-0.46, -0.10, 0.88), Vector3(0.92, -0.18, 0.34), Vector3(-0.22, -0.86, 0.46)],
		"leg_l": [Vector3(0.30, -0.92, 0.24), Vector3(0.34, -0.88, -0.32), 32.0],
		"leg_r": [Vector3(0.10, -0.98, -0.06), Vector3(0.18, -0.94, -0.26), 42.0],
	})


## Pure vertical ascent in hover: axe thrust high-forward, boots extended down.
static func _hover_rise() -> Dictionary:
	return _with(_hover(), {
		"pelvis": Vector3(-6, -8, 0), "spine_02": Vector3(-8, 4, 0), "spine_03": Vector3(-8, 4, 0),
		"neck_01": Vector3(-10, -2, 0), "Head": Vector3(-14, -2, 0),
		"arm_l": [Vector3(0.36, -0.92, -0.14), Vector3(0.24, -0.94, 0.22), Vector3(-0.58, -0.78, 0.20), Vector3(0.18, -0.50, 0.84)],
		"arm_r": [Vector3(-0.42, 0.46, 0.78), Vector3(-0.28, 0.76, 0.58), Vector3(0.94, -0.16, 0.28), Vector3(-0.24, -0.44, 0.86)],
		"leg_l": [Vector3(0.08, -0.98, 0.14), Vector3(0.05, -0.98, -0.14), 52.0],
		"leg_r": [Vector3(-0.08, -0.99, -0.06), Vector3(-0.05, -0.97, -0.22), 58.0],
	})


## Pure vertical descent in hover: knees slightly tucked, arms wider to brake descent.
static func _hover_sink() -> Dictionary:
	return _with(_hover(), {
		"pelvis": Vector3(8, -6, 0), "neck_01": Vector3(8, 0, 0), "Head": Vector3(14, 0, 0),
		"arm_l": [Vector3(0.76, -0.58, 0.18), Vector3(0.62, -0.42, 0.66), Vector3(-0.42, -0.88, 0.18), Vector3(0.38, -0.18, 0.90)],
		"arm_r": [Vector3(-0.68, -0.60, 0.42), Vector3(-0.52, -0.34, 0.78), Vector3(0.90, -0.24, 0.36), Vector3(-0.14, -0.86, 0.48)],
		"leg_l": [Vector3(0.18, -0.78, 0.60), Vector3(0.10, -0.88, -0.46), 22.0],
		"leg_r": [Vector3(-0.20, -0.90, 0.38), Vector3(-0.10, -0.82, -0.56), 30.0],
	})


# --- Cruise poses --------------------------------------------------------------------------------

## Heroic upright cruise: forward lean ~22 deg (distinct from Petrel's flat dart), axe angled forward-right.
static func _cruise() -> Dictionary:
	return {
		"hips": Vector3.ZERO,
		"pelvis": Vector3(22, -10, 0), "spine_01": Vector3(2, 5, 0), "spine_02": Vector3(-6, 6, 0), "spine_03": Vector3(-8, 6, 0),
		"neck_01": Vector3(-8, -4, 0), "Head": Vector3(-10, -4, 0),
		"arm_l": [Vector3(0.44, -0.78, -0.44), Vector3(0.32, -0.76, -0.56), Vector3(-0.62, -0.66, -0.40), Vector3(0.18, -0.74, 0.64)],
		"arm_r": [Vector3(-0.38, -0.34, 0.86), Vector3(-0.22, 0.06, 0.97), Vector3(0.94, -0.18, 0.28), Vector3(-0.18, -0.80, 0.56)],
		"leg_l": [Vector3(0.12, -0.84, 0.52), Vector3(0.08, -0.84, -0.52), 38.0],
		"leg_r": [Vector3(-0.12, -0.97, -0.22), Vector3(-0.08, -0.94, -0.34), 48.0],
		"fist_l": 0.9,
		"fist_r": 1.0,
	}


static func _cruise_bank_l() -> Dictionary:
	return _with(_cruise(), {
		"pelvis": Vector3(20, 4, -18), "spine_01": Vector3(2, 6, -6), "spine_02": Vector3(-5, 8, -8), "spine_03": Vector3(-6, 8, -6),
		"neck_01": Vector3(-6, 6, 5), "Head": Vector3(-8, 12, 8),
		"arm_l": [Vector3(0.74, -0.58, -0.32), Vector3(0.64, -0.66, -0.38), Vector3(-0.56, -0.72, -0.40), Vector3(0.36, -0.62, 0.68)],
		"arm_r": [Vector3(-0.34, -0.36, 0.86), Vector3(-0.16, 0.04, 0.98), Vector3(0.94, -0.16, 0.28), Vector3(-0.16, -0.80, 0.56)],
		"leg_l": [Vector3(-0.10, -0.86, 0.50), Vector3(-0.18, -0.82, -0.54), 38.0],
		"leg_r": [Vector3(-0.28, -0.94, -0.18), Vector3(-0.28, -0.92, -0.28), 48.0],
	})


static func _cruise_bank_r() -> Dictionary:
	return _with(_cruise(), {
		"pelvis": Vector3(20, -22, 18), "spine_01": Vector3(2, 4, 6), "spine_02": Vector3(-5, 6, 8), "spine_03": Vector3(-6, 6, 6),
		"neck_01": Vector3(-6, -8, -5), "Head": Vector3(-8, -14, -8),
		"arm_l": [Vector3(0.36, -0.84, -0.40), Vector3(0.24, -0.82, -0.52), Vector3(-0.66, -0.64, -0.38), Vector3(0.14, -0.76, 0.62)],
		"arm_r": [Vector3(-0.56, -0.24, 0.79), Vector3(-0.42, 0.10, 0.90), Vector3(0.90, -0.20, 0.38), Vector3(-0.24, -0.82, 0.52)],
		"leg_l": [Vector3(0.28, -0.86, 0.42), Vector3(0.28, -0.84, -0.46), 38.0],
		"leg_r": [Vector3(0.10, -0.96, -0.22), Vector3(0.16, -0.92, -0.34), 48.0],
	})


static func _cruise_climb() -> Dictionary:
	return _with(_cruise(), {
		"pelvis": Vector3(12, -10, 0), "spine_02": Vector3(-12, 6, 0), "spine_03": Vector3(-14, 6, 0),
		"neck_01": Vector3(-10, -4, 0), "Head": Vector3(-14, -4, 0),
		"arm_l": [Vector3(0.36, -0.86, -0.36), Vector3(0.26, -0.86, -0.44), Vector3(-0.62, -0.70, -0.34), Vector3(0.14, -0.76, 0.62)],
		"arm_r": [Vector3(-0.34, 0.24, 0.91), Vector3(-0.20, 0.52, 0.83), Vector3(0.94, -0.14, 0.28), Vector3(-0.22, -0.58, 0.78)],
		"leg_l": [Vector3(0.10, -0.92, 0.36), Vector3(0.06, -0.90, -0.42), 46.0],
		"leg_r": [Vector3(-0.10, -0.98, -0.16), Vector3(-0.06, -0.96, -0.26), 54.0],
	})


static func _cruise_dive() -> Dictionary:
	return _with(_cruise(), {
		"pelvis": Vector3(36, -12, 0), "spine_02": Vector3(-2, 6, 0), "spine_03": Vector3(-4, 6, 0),
		"neck_01": Vector3(-14, -4, 0), "Head": Vector3(-18, -4, 0),
		"arm_l": [Vector3(0.56, -0.68, -0.48), Vector3(0.46, -0.68, -0.56), Vector3(-0.64, -0.64, -0.42), Vector3(0.22, -0.74, 0.62)],
		"arm_r": [Vector3(-0.40, -0.54, 0.74), Vector3(-0.24, -0.28, 0.93), Vector3(0.92, -0.22, 0.32), Vector3(-0.16, -0.88, 0.44)],
		"leg_l": [Vector3(0.12, -0.78, 0.60), Vector3(0.08, -0.78, -0.62), 44.0],
		"leg_r": [Vector3(-0.12, -0.94, -0.32), Vector3(-0.08, -0.90, -0.42), 54.0],
	})


static func _cruise_strafe_l() -> Dictionary:
	return _with(_cruise_bank_l(), {
		"pelvis": Vector3(16, 10, -22),
		"arm_l": [Vector3(0.60, -0.72, 0.34), Vector3(0.46, -0.54, 0.70), Vector3(-0.52, -0.78, 0.34), Vector3(0.32, -0.28, 0.90)],
	})


static func _cruise_strafe_r() -> Dictionary:
	return _with(_cruise_bank_r(), {
		"pelvis": Vector3(16, -26, 22),
		"arm_r": [Vector3(-0.62, -0.26, 0.74), Vector3(-0.48, 0.08, 0.87), Vector3(0.88, -0.22, 0.42), Vector3(-0.24, -0.82, 0.52)],
	})


# --- Boost poses ---------------------------------------------------------------------------------

## Full storm-god lance silhouette: heroic ~38 deg charge, axe thrust straight ahead, left fist back, cape streaming.
static func _boost() -> Dictionary:
	return {
		"hips": Vector3.ZERO,
		"pelvis": Vector3(38, -12, 0), "spine_01": Vector3(0, 6, 0), "spine_02": Vector3(-10, 8, 0), "spine_03": Vector3(-12, 8, 0),
		"neck_01": Vector3(-12, -6, 0), "Head": Vector3(-16, -6, 0),
		"arm_l": [Vector3(0.38, -0.66, -0.64), Vector3(0.28, -0.58, -0.76), Vector3(-0.68, -0.58, -0.44), Vector3(0.14, -0.82, 0.55)],
		"arm_r": [Vector3(-0.22, 0.12, 0.96), Vector3(-0.12, 0.18, 0.97), Vector3(0.95, -0.14, 0.28), Vector3(-0.16, -0.74, 0.64)],
		"leg_l": [Vector3(0.10, -0.76, 0.64), Vector3(0.06, -0.76, -0.64), 48.0],
		"leg_r": [Vector3(-0.10, -0.94, -0.32), Vector3(-0.06, -0.92, -0.38), 58.0],
		"fist_l": 1.0,
		"fist_r": 1.0,
	}


static func _boost_bank_l() -> Dictionary:
	return _with(_boost(), {
		"pelvis": Vector3(36, 4, -22), "spine_01": Vector3(0, 6, -6), "spine_02": Vector3(-10, 8, -8), "spine_03": Vector3(-12, 8, -6),
		"neck_01": Vector3(-10, 8, 6), "Head": Vector3(-14, 14, 8),
		"arm_l": [Vector3(0.66, -0.52, -0.54), Vector3(0.56, -0.54, -0.62), Vector3(-0.62, -0.62, -0.48), Vector3(0.28, -0.70, 0.64)],
		"leg_l": [Vector3(-0.14, -0.80, 0.58), Vector3(-0.20, -0.78, -0.60), 48.0],
		"leg_r": [Vector3(-0.26, -0.92, -0.26), Vector3(-0.26, -0.90, -0.34), 58.0],
	})


static func _boost_bank_r() -> Dictionary:
	return _with(_boost(), {
		"pelvis": Vector3(36, -24, 22), "spine_01": Vector3(0, 4, 6), "spine_02": Vector3(-10, 6, 8), "spine_03": Vector3(-12, 6, 6),
		"neck_01": Vector3(-10, -8, -6), "Head": Vector3(-14, -14, -8),
		"arm_r": [Vector3(-0.42, 0.14, 0.89), Vector3(-0.30, 0.18, 0.94), Vector3(0.92, -0.16, 0.36), Vector3(-0.22, -0.74, 0.62)],
		"leg_l": [Vector3(0.26, -0.80, 0.54), Vector3(0.26, -0.78, -0.56), 48.0],
		"leg_r": [Vector3(0.10, -0.94, -0.30), Vector3(0.16, -0.90, -0.38), 58.0],
	})


static func _boost_up() -> Dictionary:
	return _with(_boost(), {
		"pelvis": Vector3(26, -12, 0), "spine_02": Vector3(-14, 8, 0), "spine_03": Vector3(-16, 8, 0),
		"arm_r": [Vector3(-0.20, 0.36, 0.91), Vector3(-0.10, 0.48, 0.87), Vector3(0.95, -0.12, 0.28), Vector3(-0.18, -0.60, 0.78)],
	})


static func _boost_down() -> Dictionary:
	return _with(_boost(), {
		"pelvis": Vector3(50, -12, 0), "spine_02": Vector3(-4, 8, 0), "spine_03": Vector3(-6, 8, 0),
		"neck_01": Vector3(-16, -6, 0), "Head": Vector3(-20, -6, 0),
		"arm_r": [Vector3(-0.24, -0.14, 0.96), Vector3(-0.14, -0.06, 0.99), Vector3(0.95, -0.18, 0.26), Vector3(-0.14, -0.84, 0.52)],
	})


## Coiled crouch before takeoff, surge or heavy landing recovery.
static func _coil(lean: float, drop: float = 0.0) -> Dictionary:
	return {
		"hips": Vector3(0.0, -drop, 0.0),
		"pelvis": Vector3(lean, -8, 0), "spine_01": Vector3(10, 4, 0), "spine_02": Vector3(12, 4, 0), "spine_03": Vector3(10, 4, 0),
		"neck_01": Vector3(-8, -4, 0), "Head": Vector3(-14, -4, 0),
		"arm_l": [Vector3(0.46, -0.82, 0.16), Vector3(0.10, -0.58, 0.80), Vector3(-0.66, -0.62, 0.42), Vector3(0.14, -0.22, 0.96)],
		"arm_r": [Vector3(-0.56, -0.78, -0.26), Vector3(-0.46, -0.70, 0.54), Vector3(0.88, -0.26, 0.38), Vector3(0.02, -0.82, -0.56)],
		"leg_l": [Vector3(0.16, -0.44, 0.88), Vector3(0.08, -0.88, -0.46), 16.0],
		"leg_r": [Vector3(-0.16, -0.56, 0.80), Vector3(-0.08, -0.84, -0.52), 20.0],
		"fist_l": 0.9,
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
	# Ground idles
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
		"hips": Vector3(0.0, -0.09, 0.0),
		"pelvis": Vector3(8, -10, -2), "spine_02": Vector3(-5, 4, 2),
		"arm_r": [Vector3(-0.46, -0.78, 0.42), Vector3(-0.32, -0.48, 0.82), Vector3(0.84, 0.34, 0.42), Vector3(-0.26, -0.84, 0.48)],
	}), idle_breath + [
		["arm_r", 1, Vector3(3, 0, -2), 1, 0.2],
		["Head", 0, Vector3(-2, -12, 0), 1, 0.1],
	])
	# Braced slope stance & mid-air freefall (never fall back to HeroPoseBank's T-pose arm clips on ramps/jumps).
	_loop(skeleton, prefix, "slope_stance", 2.4, _with(idle, {
		"hips": Vector3(0.0, -0.14, 0.02),
		"pelvis": Vector3(12, -18, -4), "spine_02": Vector3(-6, 8, 4),
		"leg_l": [Vector3(0.22, -0.80, 0.54), Vector3(0.16, -0.94, -0.28), -6.0],
		"leg_r": [Vector3(-0.22, -0.92, -0.34), Vector3(-0.16, -0.86, -0.48), 14.0],
	}), idle_breath)
	_loop(skeleton, prefix, "freefall", 1.2, _with(_hover(), {
		"pelvis": Vector3(14, -10, 0), "spine_02": Vector3(-6, 6, 0),
		"arm_l": [Vector3(0.56, -0.68, 0.46), Vector3(0.38, -0.48, 0.78), Vector3(-0.62, -0.64, 0.44), Vector3(0.24, -0.24, 0.94)],
		"arm_r": [Vector3(-0.50, -0.52, 0.68), Vector3(-0.34, -0.14, 0.93), Vector3(0.90, 0.16, 0.40), Vector3(-0.22, -0.86, 0.46)],
		"leg_l": [Vector3(0.18, -0.78, 0.58), Vector3(0.12, -0.84, -0.52), 34.0],
		"leg_r": [Vector3(-0.18, -0.92, -0.32), Vector3(-0.12, -0.84, -0.52), 46.0],
	}), [
		["arm_l", 0, Vector3(4, 0, 5), 2, 0.0],
		["leg_l", 0, Vector3(5, 0, 0), 2, 0.2],
		["leg_r", 0, Vector3(5, 0, 0), 2, 0.7],
	])

	# Hover loops (3 idle variants + directional drift/strafe/vertical)
	var hover: Dictionary = _hover()
	var hover_breath: Array = [
		["hips", 0, Vector3(0.0, 0.045, 0.0), 2, 0.0],
		["spine_02", 0, Vector3(1.8, 0, 0), 2, 0.2],
		["spine_03", 0, Vector3(1.4, 0, 0), 2, 0.3],
		["arm_l", 0, Vector3(0, 0, 4.0), 2, 0.35],
		["arm_r", 0, Vector3(2.0, 0, -2.5), 2, 0.4],
		["leg_l", 0, Vector3(3.8, 0, 0), 2, 0.45],
		["leg_r", 0, Vector3(3.2, 0, 0), 2, 0.6],
	]
	var air_hum: Array = [
		["hips", 0, Vector3(0.0, 0.022, 0.0), 2, 0.0],
		["arm_l", 1, Vector3(2.5, 0, 3.0), 2, 0.25],
		["arm_r", 1, Vector3(1.5, 0, -1.5), 2, 0.35],
		["leg_l", 1, Vector3(4.0, 0, 1.5), 2, 0.4],
		["leg_r", 1, Vector3(3.5, 0, -1.5), 2, 0.6],
		["spine_03", 0, Vector3(1.0, 0.8, 0), 1, 0.2],
	]
	_loop(skeleton, prefix, "tempest_hover_a", 4.6, hover, hover_breath + [
		["Head", 0, Vector3(0, 20, 0), 1, 0.0],
		["neck_01", 0, Vector3(0, 10, 0), 1, 0.95],
		["spine_03", 0, Vector3(0, 5, 0), 1, 0.9],
	])
	_loop(skeleton, prefix, "tempest_hover_b", 4.2, _with(hover, {
		"pelvis": Vector3(-5, -12, 3), "spine_02": Vector3(-2, 6, -3), "Head": Vector3(4, 4, -2),
		"leg_l": [Vector3(0.08, -0.98, 0.14), Vector3(0.06, -0.95, -0.28), 38.0],
		"leg_r": [Vector3(-0.16, -0.90, 0.40), Vector3(-0.08, -0.88, -0.44), 28.0],
	}), hover_breath + [
		["hips", 0, Vector3(0.05, 0, 0), 1, 0.0],
		["pelvis", 0, Vector3(0, 0, 5), 1, 0.05],
		["spine_02", 0, Vector3(0, 0, -4), 1, 0.1],
	])
	_loop(skeleton, prefix, "tempest_hover_c", 3.8, _with(hover, {
		"pelvis": Vector3(-3, -6, -2),
		"arm_l": [Vector3(0.58, -0.78, 0.18), Vector3(0.44, -0.62, 0.64), Vector3(-0.46, -0.82, 0.30), Vector3(0.32, -0.26, 0.90)],
		"arm_r": [Vector3(-0.48, -0.54, 0.68), Vector3(-0.32, -0.08, 0.94), Vector3(0.92, -0.16, 0.34), Vector3(-0.20, -0.84, 0.48)],
	}), hover_breath + [
		["arm_r", 1, Vector3(4, 3, -3), 2, 0.1],
		["Head", 0, Vector3(4, -8, 0), 1, 0.15],
	])
	_loop(skeleton, prefix, "tempest_hover_fwd", 2.0, _hover_fwd(), air_hum)
	_loop(skeleton, prefix, "tempest_hover_back", 2.0, _hover_back(), air_hum)
	_loop(skeleton, prefix, "tempest_hover_strafe_l", 2.0, _hover_strafe_l(), air_hum)
	_loop(skeleton, prefix, "tempest_hover_strafe_r", 2.0, _hover_strafe_r(), air_hum)
	_loop(skeleton, prefix, "tempest_hover_rise", 2.0, _hover_rise(), air_hum)
	_loop(skeleton, prefix, "tempest_hover_sink", 2.0, _hover_sink(), air_hum)
	# Legacy alias
	_baked["tempest_hover"] = _baked["tempest_hover_a"].duplicate() as Animation

	# Cruise loops (fwd, bank L/R, climb, dive, strafe L/R)
	_loop(skeleton, prefix, "tempest_cruise_fwd", 2.0, _cruise(), air_hum)
	_loop(skeleton, prefix, "tempest_cruise_bank_l", 2.0, _cruise_bank_l(), air_hum)
	_loop(skeleton, prefix, "tempest_cruise_bank_r", 2.0, _cruise_bank_r(), air_hum)
	_loop(skeleton, prefix, "tempest_cruise_climb", 2.0, _cruise_climb(), air_hum)
	_loop(skeleton, prefix, "tempest_cruise_dive", 2.0, _cruise_dive(), air_hum)
	_loop(skeleton, prefix, "tempest_cruise_strafe_l", 2.0, _cruise_strafe_l(), air_hum)
	_loop(skeleton, prefix, "tempest_cruise_strafe_r", 2.0, _cruise_strafe_r(), air_hum)
	_baked["tempest_flight_cruise"] = _baked["tempest_cruise_fwd"].duplicate() as Animation

	# Boost loops (charge, bank L/R, climb/dive) + one-shots (surge, brake)
	var boost_hum: Array = [
		["hips", 0, Vector3(0.0, 0.010, 0.0), 4, 0.0],
		["arm_l", 1, Vector3(1.5, 0, 1.5), 3, 0.3],
		["arm_r", 1, Vector3(1.0, 0, -1.0), 3, 0.45],
		["leg_l", 1, Vector3(2.0, 0, 1.0), 3, 0.1],
		["leg_r", 1, Vector3(2.0, 0, -1.0), 3, 0.6],
	]
	_loop(skeleton, prefix, "tempest_boost_charge", 1.1, _boost(), boost_hum)
	_loop(skeleton, prefix, "tempest_boost_bank_l", 1.1, _boost_bank_l(), boost_hum)
	_loop(skeleton, prefix, "tempest_boost_bank_r", 1.1, _boost_bank_r(), boost_hum)
	_loop(skeleton, prefix, "tempest_boost_up", 1.1, _boost_up(), boost_hum)
	_loop(skeleton, prefix, "tempest_boost_down", 1.1, _boost_down(), boost_hum)
	_baked["tempest_flight_boost"] = _baked["tempest_boost_charge"].duplicate() as Animation

	_clip(skeleton, prefix, "tempest_boost_surge", false, [
		[0.0, _cruise()],
		[0.10, _with(_coil(28.0, 0.0), {
			"arm_r": [Vector3(-0.52, -0.44, 0.72), Vector3(-0.36, -0.26, 0.89), Vector3(0.92, -0.20, 0.32), Vector3(-0.14, -0.86, 0.48)],
		})],
		[0.24, _with(_boost(), {
			"pelvis": Vector3(46, -14, 0), "spine_03": Vector3(-16, 10, 0),
			"arm_r": [Vector3(-0.16, 0.16, 0.97), Vector3(-0.08, 0.22, 0.97), Vector3(0.95, -0.14, 0.28), Vector3(-0.16, -0.72, 0.66)],
		})],
		[0.44, _boost()],
	])
	_clip(skeleton, prefix, "tempest_boost_brake", false, [
		[0.0, _with(_hover_fwd(), {"pelvis": Vector3(18, -8, 0)})],
		[0.16, _with(_hover_back(), {
			"pelvis": Vector3(-34, -4, 0), "spine_02": Vector3(10, 4, 0),
			"arm_l": [Vector3(0.76, -0.44, 0.48), Vector3(0.56, -0.12, 0.82), Vector3(0.14, -0.24, 0.96), Vector3(0.46, 0.84, 0.24)],
			"arm_r": [Vector3(-0.72, -0.58, -0.36), Vector3(-0.62, -0.56, 0.54), Vector3(0.86, -0.28, 0.42), Vector3(0.06, -0.84, -0.52)],
			"leg_l": [Vector3(0.18, -0.64, 0.74), Vector3(0.12, -0.96, 0.24), 8.0],
			"leg_r": [Vector3(-0.20, -0.74, 0.64), Vector3(-0.12, -0.97, 0.12), 14.0],
		})],
		[0.36, _hover_back()],
		[0.60, hover],
	])

	# Transitions (clean blend windows 0.12 - 0.22 s)
	_clip(skeleton, prefix, "tempest_takeoff_launch", false, [
		[0.0, _coil(16.0, 0.22)],
		[0.13, _with(_hover_rise(), {
			"pelvis": Vector3(-10, -10, 0), "spine_02": Vector3(-12, 6, 0), "Head": Vector3(-16, -4, 0),
			"arm_r": [Vector3(-0.34, 0.64, 0.68), Vector3(-0.22, 0.86, 0.44), Vector3(0.94, -0.14, 0.30), Vector3(-0.26, -0.34, 0.90)],
			"leg_l": [Vector3(0.12, -0.72, 0.68), Vector3(0.06, -0.78, -0.62), 42.0],
			"leg_r": [Vector3(-0.10, -0.99, -0.06), Vector3(-0.06, -0.99, -0.12), 62.0],
		})],
		[0.44, hover],
	])
	_clip(skeleton, prefix, "tempest_hover_to_cruise", false, [
		[0.0, hover],
		[0.16, _hover_fwd()],
		[0.34, _cruise()],
	])
	_clip(skeleton, prefix, "tempest_cruise_to_boost", false, [
		[0.0, _cruise()],
		[0.12, _with(_cruise(), {"pelvis": Vector3(30, -12, 0), "spine_02": Vector3(-2, 6, 0)})],
		[0.32, _boost()],
	])
	_clip(skeleton, prefix, "tempest_land_recover", false, [
		[0.0, _coil(28.0, 0.32)],
		[0.14, _with(_coil(34.0, 0.38), {
			"arm_r": [Vector3(-0.52, -0.82, 0.24), Vector3(-0.42, -0.84, 0.34), Vector3(0.88, -0.25, 0.40), Vector3(0.04, -0.80, -0.58)],
		})],
		[0.36, _with(idle, {"hips": Vector3(0.0, -0.12, 0.0), "pelvis": Vector3(12, -6, 0)})],
		[0.54, idle],
	])
	_clip(skeleton, prefix, "tempest_crash_recover", false, [
		[0.0, _coil(38.0, 0.44)],
		[0.24, _coil(24.0, 0.26)],
		[0.52, _with(idle, {"hips": Vector3(0.0, -0.08, 0.0), "pelvis": Vector3(10, -4, 0)})],
		[0.72, idle],
	])

	# Edge-first LMB melee combo (hit frames match TempestCombat.SWING_HITS [0.17, 0.19, 0.38]; lengths > hit + 0.2 s).
	# Cutting edge lies along palm-side (-Y in hand rest); every swing aligns the wrist so the blade leads the arc
	# cleanly outside the head, torso and cape.
	_clip(skeleton, prefix, "tempest_drive_a", false, [
		[0.00, _with(idle, {
			"pelvis": Vector3(4, -18, 0), "spine_02": Vector3(-4, -16, 0), "spine_03": Vector3(-4, -12, 0), "Head": Vector3(0, 18, 0),
			"arm_l": [Vector3(0.42, -0.72, 0.56), Vector3(0.18, -0.44, 0.88), Vector3(-0.68, -0.58, 0.44), Vector3(0.10, -0.24, 0.96)],
			"arm_r": [Vector3(-0.76, -0.32, -0.56), Vector3(-0.66, -0.18, -0.72), Vector3(0.48, -0.72, 0.50), Vector3(-0.72, -0.62, -0.30)],
		})],
		[0.09, _with(idle, {
			"hips": Vector3(0.0, -0.06, 0.0),
			"pelvis": Vector3(8, -28, 0), "spine_02": Vector3(-8, -24, 0), "spine_03": Vector3(-6, -18, 0), "Head": Vector3(0, 28, 0),
			"arm_l": [Vector3(0.36, -0.56, 0.74), Vector3(0.10, -0.26, 0.96), Vector3(-0.74, -0.50, 0.44), Vector3(0.08, -0.16, 0.98)],
			"arm_r": [Vector3(-0.82, -0.10, -0.56), Vector3(-0.70, 0.08, -0.70), Vector3(0.44, -0.64, 0.62), Vector3(-0.74, -0.58, -0.34)],
			"leg_l": [Vector3(0.18, -0.92, 0.34), Vector3(0.14, -0.96, -0.24), 0.0],
			"leg_r": [Vector3(-0.22, -0.92, -0.32), Vector3(-0.18, -0.92, -0.34), 8.0],
		})],
		[0.17, _with(idle, {
			"hips": Vector3(0.0, -0.08, 0.06),
			"pelvis": Vector3(14, 18, 0), "spine_02": Vector3(12, 22, -4), "spine_03": Vector3(8, 18, -4), "Head": Vector3(-8, -18, 0),
			"arm_l": [Vector3(0.62, -0.68, -0.38), Vector3(0.48, -0.68, -0.54), Vector3(-0.62, -0.64, -0.44), Vector3(0.24, -0.70, 0.66)],
			"arm_r": [Vector3(-0.18, -0.12, 0.97), Vector3(0.12, -0.08, 0.99), Vector3(0.18, -0.96, -0.16), Vector3(-0.96, -0.18, 0.14)],
			"leg_l": [Vector3(0.20, -0.84, 0.50), Vector3(0.14, -0.94, -0.30), 0.0],
			"leg_r": [Vector3(-0.18, -0.90, -0.40), Vector3(-0.14, -0.86, -0.48), 16.0],
		})],
		[0.29, _with(idle, {
			"hips": Vector3(0.0, -0.07, 0.06),
			"pelvis": Vector3(16, 28, 0), "spine_02": Vector3(14, 28, -6), "spine_03": Vector3(10, 22, -6), "Head": Vector3(-10, -28, 0),
			"arm_l": [Vector3(0.66, -0.60, -0.44), Vector3(0.54, -0.58, -0.60), Vector3(-0.64, -0.60, -0.48), Vector3(0.26, -0.66, 0.70)],
			"arm_r": [Vector3(0.28, -0.26, 0.92), Vector3(0.56, -0.24, 0.79), Vector3(0.08, -0.92, -0.38), Vector3(-0.88, -0.22, 0.42)],
			"leg_l": [Vector3(0.20, -0.84, 0.50), Vector3(0.14, -0.94, -0.30), 0.0],
			"leg_r": [Vector3(-0.18, -0.90, -0.40), Vector3(-0.14, -0.86, -0.48), 16.0],
		})],
		[0.48, idle],
	])

	_clip(skeleton, prefix, "tempest_drive_b", false, [
		[0.00, _with(idle, {
			"pelvis": Vector3(10, 22, 0), "spine_02": Vector3(8, 20, -4), "Head": Vector3(-4, -20, 0),
			"arm_l": [Vector3(0.58, -0.68, -0.44), Vector3(0.46, -0.66, -0.58), Vector3(-0.62, -0.64, -0.44), Vector3(0.24, -0.68, 0.68)],
			"arm_r": [Vector3(0.22, -0.30, 0.92), Vector3(0.52, -0.26, 0.81), Vector3(-0.22, 0.92, 0.30), Vector3(0.84, 0.32, -0.44)],
		})],
		[0.10, _with(idle, {
			"hips": Vector3(0.0, -0.07, 0.0),
			"pelvis": Vector3(12, 30, 0), "spine_02": Vector3(10, 28, -6), "spine_03": Vector3(6, 22, -4), "Head": Vector3(-6, -28, 0),
			"arm_l": [Vector3(0.62, -0.64, -0.44), Vector3(0.52, -0.60, -0.60), Vector3(-0.62, -0.62, -0.46), Vector3(0.26, -0.66, 0.70)],
			"arm_r": [Vector3(0.32, -0.24, 0.91), Vector3(0.62, -0.20, 0.76), Vector3(-0.24, 0.92, 0.30), Vector3(0.80, 0.34, -0.48)],
			"leg_l": [Vector3(0.18, -0.88, 0.42), Vector3(0.14, -0.94, -0.30), 0.0],
			"leg_r": [Vector3(-0.20, -0.92, -0.32), Vector3(-0.16, -0.90, -0.40), 12.0],
		})],
		[0.19, _with(idle, {
			"hips": Vector3(0.0, -0.08, 0.06),
			"pelvis": Vector3(12, -16, 0), "spine_02": Vector3(10, -20, 4), "spine_03": Vector3(8, -18, 4), "Head": Vector3(-6, 18, 0),
			"arm_l": [Vector3(0.46, -0.68, 0.56), Vector3(0.22, -0.44, 0.86), Vector3(-0.68, -0.58, 0.44), Vector3(0.14, -0.24, 0.96)],
			"arm_r": [Vector3(-0.34, -0.14, 0.93), Vector3(-0.46, -0.14, 0.88), Vector3(-0.18, 0.96, 0.18), Vector3(0.88, 0.08, 0.46)],
			"leg_l": [Vector3(0.16, -0.90, -0.38), Vector3(0.12, -0.88, -0.44), 14.0],
			"leg_r": [Vector3(-0.20, -0.84, 0.50), Vector3(-0.14, -0.94, -0.30), 0.0],
		})],
		[0.32, _with(idle, {
			"hips": Vector3(0.0, -0.06, 0.04),
			"pelvis": Vector3(10, -28, 0), "spine_02": Vector3(8, -30, 6), "spine_03": Vector3(6, -24, 6), "Head": Vector3(-4, 28, 0),
			"arm_l": [Vector3(0.44, -0.66, 0.60), Vector3(0.22, -0.38, 0.90), Vector3(-0.70, -0.54, 0.46), Vector3(0.12, -0.20, 0.96)],
			"arm_r": [Vector3(-0.78, -0.22, 0.58), Vector3(-0.88, -0.22, 0.42), Vector3(-0.10, 0.96, 0.24), Vector3(0.56, -0.18, 0.80)],
		})],
		[0.52, idle],
	])

	_clip(skeleton, prefix, "tempest_drive_heavy", false, [
		[0.00, _with(idle, {
			"pelvis": Vector3(-4, -10, 0), "spine_02": Vector3(-8, -8, 0),
			"arm_l": [Vector3(0.44, 0.28, 0.84), Vector3(0.24, 0.52, 0.82), Vector3(-0.62, -0.44, 0.64), Vector3(0.18, 0.68, 0.70)],
			"arm_r": [Vector3(-0.56, 0.36, 0.74), Vector3(-0.42, 0.68, 0.60), Vector3(0.92, -0.14, 0.36), Vector3(-0.26, -0.34, 0.90)],
		})],
		[0.16, _with(idle, {
			"hips": Vector3(0.0, 0.05, -0.02),
			"pelvis": Vector3(-14, -10, 0), "spine_01": Vector3(-10, 0, 0), "spine_02": Vector3(-18, -6, 0), "spine_03": Vector3(-16, -4, 0), "Head": Vector3(16, 6, 0),
			"arm_l": [Vector3(0.48, 0.80, 0.36), Vector3(0.30, 0.94, 0.16), Vector3(-0.76, -0.16, 0.62), Vector3(0.16, 0.90, 0.38)],
			"arm_r": [Vector3(-0.46, 0.84, 0.28), Vector3(-0.34, 0.90, 0.24), Vector3(0.94, 0.12, 0.32), Vector3(-0.28, -0.28, 0.92)],
			"leg_l": [Vector3(0.18, -0.94, 0.28), Vector3(0.14, -0.96, -0.22), 0.0],
			"leg_r": [Vector3(-0.18, -0.96, -0.20), Vector3(-0.14, -0.96, -0.22), 8.0],
		})],
		[0.25, _with(idle, {
			"hips": Vector3(0.0, -0.06, 0.04),
			"pelvis": Vector3(10, 2, 0), "spine_01": Vector3(6, 0, 0), "spine_02": Vector3(12, 4, 0), "spine_03": Vector3(10, 4, 0), "Head": Vector3(-10, -2, 0),
			"arm_l": [Vector3(0.50, -0.40, -0.76), Vector3(0.40, -0.46, -0.78), Vector3(-0.66, -0.58, -0.46), Vector3(0.20, -0.72, 0.66)],
			"arm_r": [Vector3(-0.30, 0.08, 0.95), Vector3(-0.20, -0.10, 0.97), Vector3(0.96, 0.08, 0.22), Vector3(-0.08, -0.88, 0.46)],
		})],
		[0.35, _with(idle, {
			"hips": Vector3(0.0, -0.22, 0.10),
			"pelvis": Vector3(22, 8, 0), "spine_01": Vector3(10, 0, 0), "spine_02": Vector3(14, 6, 0), "spine_03": Vector3(8, 6, 0), "Head": Vector3(-22, -6, 0),
			"arm_l": [Vector3(0.54, -0.50, -0.68), Vector3(0.44, -0.48, -0.76), Vector3(-0.66, -0.58, -0.46), Vector3(0.20, -0.72, 0.66)],
			"arm_r": [Vector3(-0.22, -0.18, 0.96), Vector3(-0.14, -0.24, 0.96), Vector3(0.98, 0.08, 0.14), Vector3(0.08, -0.96, -0.26)],
			"leg_l": [Vector3(0.20, -0.68, 0.70), Vector3(0.14, -0.90, -0.40), 0.0],
			"leg_r": [Vector3(-0.20, -0.86, -0.46), Vector3(-0.14, -0.78, -0.60), 22.0],
		})],
		[0.58, _with(idle, {
			"hips": Vector3(0.0, -0.22, 0.10),
			"pelvis": Vector3(22, 8, 0), "spine_01": Vector3(10, 0, 0), "spine_02": Vector3(14, 6, 0), "spine_03": Vector3(8, 6, 0), "Head": Vector3(-22, -6, 0),
			"arm_l": [Vector3(0.56, -0.50, -0.66), Vector3(0.46, -0.48, -0.74), Vector3(-0.66, -0.58, -0.46), Vector3(0.20, -0.72, 0.66)],
			"arm_r": [Vector3(-0.22, -0.22, 0.95), Vector3(-0.14, -0.28, 0.95), Vector3(0.98, 0.06, 0.14), Vector3(0.08, -0.95, -0.28)],
			"leg_l": [Vector3(0.20, -0.68, 0.70), Vector3(0.14, -0.88, -0.44), 0.0],
			"leg_r": [Vector3(-0.20, -0.86, -0.46), Vector3(-0.14, -0.78, -0.60), 24.0],
		})],
		[0.82, idle],
	])
	_baked["swing_a"] = _baked["tempest_drive_a"].duplicate() as Animation
	_baked["swing_b"] = _baked["tempest_drive_b"].duplicate() as Animation
	_baked["swing_heavy"] = _baked["tempest_drive_heavy"].duplicate() as Animation

	# Stage 4: heavy throw release, strained wrench tug (looping), and momentum-absorbing hand catch.
	_clip(skeleton, prefix, "tempest_throw_windup_release", false, [
		[0.00, _with(idle, {
			"hips": Vector3(0.0, -0.06, -0.04),
			"pelvis": Vector3(-8, -30, 0), "spine_02": Vector3(-12, -28, 0), "spine_03": Vector3(-8, -20, 0), "Head": Vector3(4, 34, 0),
			"arm_l": [Vector3(0.32, -0.22, 0.92), Vector3(0.12, -0.06, 0.99), Vector3(-0.78, -0.44, 0.44), Vector3(0.06, -0.10, 0.99)],
			"arm_r": [Vector3(-0.66, 0.48, -0.58), Vector3(-0.56, 0.66, -0.50), Vector3(0.88, -0.24, 0.40), Vector3(-0.26, -0.48, 0.84)],
		})],
		[0.10, _with(idle, {
			"hips": Vector3(0.0, -0.10, 0.08),
			"pelvis": Vector3(18, 22, 0), "spine_02": Vector3(16, 26, -6), "spine_03": Vector3(12, 20, -4), "Head": Vector3(-12, -24, 0),
			"arm_l": [Vector3(0.62, -0.64, -0.44), Vector3(0.50, -0.62, -0.60), Vector3(-0.64, -0.62, -0.44), Vector3(0.24, -0.68, 0.68)],
			"arm_r": [Vector3(-0.18, 0.08, 0.98), Vector3(-0.06, 0.06, 0.99), Vector3(0.94, -0.14, 0.30), Vector3(-0.14, -0.82, 0.54)],
			"fist_r": 0.15,
		})],
		[0.26, _with(idle, {
			"hips": Vector3(0.0, -0.08, 0.08),
			"pelvis": Vector3(20, 28, 0), "spine_02": Vector3(18, 30, -8), "spine_03": Vector3(12, 22, -6), "Head": Vector3(-14, -28, 0),
			"arm_l": [Vector3(0.66, -0.60, -0.44), Vector3(0.54, -0.58, -0.60), Vector3(-0.64, -0.60, -0.46), Vector3(0.24, -0.66, 0.70)],
			"arm_r": [Vector3(0.18, -0.34, 0.92), Vector3(0.36, -0.44, 0.82), Vector3(0.76, -0.54, 0.36), Vector3(-0.06, -0.88, 0.46)],
			"fist_r": 0.1,
		})],
		[0.46, idle],
	])
	_baked["hammer_throw"] = _baked["tempest_throw_windup_release"].duplicate() as Animation

	var tug_base: Dictionary = _with(idle, {
		"hips": Vector3(0.0, -0.12, -0.06),
		"pelvis": Vector3(-14, -14, -4), "spine_01": Vector3(-6, -4, 0), "spine_02": Vector3(-10, -8, -4), "spine_03": Vector3(-8, -8, -2),
		"neck_01": Vector3(8, 10, 2), "Head": Vector3(10, 14, 2),
		"arm_l": [Vector3(0.64, -0.58, -0.50), Vector3(0.52, -0.52, -0.68), Vector3(-0.64, -0.60, -0.48), Vector3(0.24, -0.68, 0.68)],
		"arm_r": [Vector3(-0.18, 0.04, 0.98), Vector3(-0.08, 0.04, 0.99), Vector3(0.84, 0.24, 0.48), Vector3(-0.10, -0.92, 0.38)],
		"leg_l": [Vector3(0.22, -0.82, 0.54), Vector3(0.16, -0.96, -0.22), -6.0],
		"leg_r": [Vector3(-0.22, -0.90, -0.38), Vector3(-0.16, -0.86, -0.48), 16.0],
		"fist_l": 1.0,
		"fist_r": 0.32,
	})
	_loop(skeleton, prefix, "tempest_recall_tug", 0.48, tug_base, [
		["hips", 0, Vector3(0.0, 0.014, -0.025), 2, 0.0],
		["spine_02", 0, Vector3(-3.5, -2.5, 0), 2, 0.1],
		["arm_r", 0, Vector3(2.5, 0, -2.5), 3, 0.0],
		["arm_r", 1, Vector3(3.0, 2.0, 0), 4, 0.2],
	])

	# Outstretched waiting hand while Stormbreaker rockets back toward his palm (classic Thor recall).
	var wait_base: Dictionary = _with(idle, {
		"hips": Vector3(0.0, -0.05, 0.02),
		"pelvis": Vector3(4, -10, 0), "spine_02": Vector3(2, -8, 0), "spine_03": Vector3(2, -6, 0), "Head": Vector3(-2, 10, 0),
		"arm_l": [Vector3(0.46, -0.78, -0.42), Vector3(0.36, -0.74, -0.56), Vector3(-0.66, -0.62, -0.42), Vector3(0.20, -0.72, 0.66)],
		"arm_r": [Vector3(-0.18, 0.02, 0.98), Vector3(-0.08, 0.04, 0.99), Vector3(0.88, 0.26, 0.40), Vector3(-0.22, -0.86, 0.46)],
		"leg_l": [Vector3(0.18, -0.92, 0.34), Vector3(0.14, -0.96, -0.18), 0.0],
		"leg_r": [Vector3(-0.18, -0.94, -0.26), Vector3(-0.14, -0.90, -0.40), 10.0],
		"fist_l": 0.85,
		"fist_r": 0.12,
	})
	_loop(skeleton, prefix, "tempest_recall_wait", 0.50, wait_base, [
		["arm_r", 1, Vector3(1.5, 1.0, 0), 2, 0.0],
		["spine_02", 0, Vector3(1.5, 0, 0), 1, 0.0],
	])

	# Heavy Thor catch: open hand waits -> fist snaps shut -> whole torso & right shoulder recoil sharply back absorbing momentum -> heroic settle.
	_clip(skeleton, prefix, "tempest_recall_catch", false, [
		[0.00, _with(wait_base, {
			"fist_r": 0.35,
		})],
		[0.06, _with(idle, {
			"hips": Vector3(0.0, -0.13, -0.09),
			"pelvis": Vector3(-16, -26, -6), "spine_01": Vector3(-6, -8, -2), "spine_02": Vector3(-16, -26, -8), "spine_03": Vector3(-12, -22, -6), "Head": Vector3(12, 26, 6),
			"arm_l": [Vector3(0.66, -0.54, -0.52), Vector3(0.56, -0.52, -0.64), Vector3(-0.62, -0.60, -0.50), Vector3(0.28, -0.66, 0.70)],
			"arm_r": [Vector3(-0.64, -0.36, 0.68), Vector3(-0.56, -0.08, 0.82), Vector3(0.88, 0.28, 0.38), Vector3(-0.24, -0.84, 0.48)],
			"leg_l": [Vector3(0.24, -0.80, 0.56), Vector3(0.18, -0.96, -0.22), -8.0],
			"leg_r": [Vector3(-0.24, -0.88, -0.42), Vector3(-0.18, -0.82, -0.54), 18.0],
			"fist_l": 1.0,
			"fist_r": 1.0,
		})],
		[0.16, _with(idle, {
			"hips": Vector3(0.0, -0.11, -0.07),
			"pelvis": Vector3(-12, -22, -4), "spine_01": Vector3(-4, -6, 0), "spine_02": Vector3(-12, -20, -6), "spine_03": Vector3(-8, -16, -4), "Head": Vector3(8, 20, 4),
			"arm_l": [Vector3(0.56, -0.66, -0.50), Vector3(0.46, -0.66, -0.58), Vector3(-0.64, -0.64, -0.42), Vector3(0.22, -0.70, 0.68)],
			"arm_r": [Vector3(-0.58, -0.46, 0.66), Vector3(-0.48, -0.20, 0.85), Vector3(0.86, 0.30, 0.40), Vector3(-0.26, -0.84, 0.48)],
			"leg_l": [Vector3(0.20, -0.86, 0.46), Vector3(0.16, -0.96, -0.20), -4.0],
			"leg_r": [Vector3(-0.20, -0.90, -0.36), Vector3(-0.16, -0.86, -0.48), 14.0],
			"fist_l": 0.9,
			"fist_r": 1.0,
		})],
		[0.30, _with(idle, {
			"hips": Vector3(0.0, -0.05, -0.02),
			"pelvis": Vector3(-4, -12, 0), "spine_02": Vector3(-5, -10, 0),
			"arm_r": [Vector3(-0.46, -0.74, 0.48), Vector3(-0.36, -0.54, 0.76), Vector3(0.84, 0.34, 0.42), Vector3(-0.26, -0.84, 0.48)],
			"fist_r": 1.0,
		})],
		[0.44, idle],
	])

	# Stage 6: Q "Storm Lance" windup & blast, E "Stormfall" sky-jump & axe-down ground slam.
	_clip(skeleton, prefix, "tempest_q_windup", false, [
		[0.00, _with(idle, {
			"hips": Vector3(0.0, -0.05, -0.02),
			"pelvis": Vector3(-4, -12, 0), "spine_02": Vector3(-6, -12, 0), "spine_03": Vector3(-4, -8, 0), "Head": Vector3(4, 14, 0),
			"arm_l": [Vector3(0.36, -0.26, 0.89), Vector3(0.18, 0.08, 0.98), Vector3(-0.74, -0.34, 0.58), Vector3(0.14, 0.28, 0.95)],
			"arm_r": [Vector3(-0.44, 0.24, 0.86), Vector3(-0.28, 0.54, 0.79), Vector3(0.92, -0.10, 0.36), Vector3(-0.22, -0.58, 0.78)],
		})],
		[0.24, _with(idle, {
			"hips": Vector3(0.0, -0.10, -0.06),
			"pelvis": Vector3(-12, -22, -4), "spine_01": Vector3(-6, -8, 0), "spine_02": Vector3(-12, -18, -4), "spine_03": Vector3(-10, -14, -2), "Head": Vector3(10, 24, 4),
			"arm_l": [Vector3(0.32, 0.14, 0.94), Vector3(0.10, 0.30, 0.95), Vector3(-0.66, -0.24, 0.70), Vector3(0.10, 0.42, 0.90)],
			"arm_r": [Vector3(-0.54, 0.58, 0.60), Vector3(-0.36, 0.76, 0.54), Vector3(0.94, 0.06, 0.32), Vector3(-0.24, -0.44, 0.86)],
			"leg_l": [Vector3(0.20, -0.84, 0.50), Vector3(0.16, -0.96, -0.22), 0.0],
			"leg_r": [Vector3(-0.20, -0.90, -0.36), Vector3(-0.16, -0.86, -0.48), 14.0],
			"fist_l": 0.2,
			"fist_r": 1.0,
		})],
		[0.50, _with(idle, {
			"hips": Vector3(0.0, -0.12, -0.08),
			"pelvis": Vector3(-16, -26, -4), "spine_01": Vector3(-8, -10, 0), "spine_02": Vector3(-14, -22, -6), "spine_03": Vector3(-12, -16, -4), "Head": Vector3(12, 28, 4),
			"arm_l": [Vector3(0.28, 0.20, 0.94), Vector3(0.08, 0.36, 0.93), Vector3(-0.62, -0.20, 0.75), Vector3(0.08, 0.46, 0.88)],
			"arm_r": [Vector3(-0.58, 0.68, 0.44), Vector3(-0.40, 0.82, 0.40), Vector3(0.94, 0.10, 0.30), Vector3(-0.26, -0.38, 0.88)],
			"leg_l": [Vector3(0.22, -0.80, 0.56), Vector3(0.16, -0.96, -0.24), -4.0],
			"leg_r": [Vector3(-0.22, -0.88, -0.42), Vector3(-0.16, -0.82, -0.54), 18.0],
			"fist_l": 0.15,
			"fist_r": 1.0,
		})],
	])

	_clip(skeleton, prefix, "tempest_q_blast", false, [
		[0.00, _with(idle, {
			"hips": Vector3(0.0, -0.10, 0.08),
			"pelvis": Vector3(16, 16, 0), "spine_01": Vector3(6, 8, 0), "spine_02": Vector3(12, 18, -4), "spine_03": Vector3(10, 14, -4), "Head": Vector3(-10, -18, 0),
			"arm_l": [Vector3(0.64, -0.56, -0.52), Vector3(0.54, -0.54, -0.64), Vector3(-0.64, -0.60, -0.48), Vector3(0.24, -0.68, 0.68)],
			"arm_r": [Vector3(-0.18, 0.06, 0.98), Vector3(-0.08, 0.04, 0.99), Vector3(0.96, 0.04, 0.24), Vector3(-0.12, -0.86, 0.48)],
			"leg_l": [Vector3(0.22, -0.78, 0.58), Vector3(0.16, -0.94, -0.28), 0.0],
			"leg_r": [Vector3(-0.22, -0.88, -0.42), Vector3(-0.16, -0.80, -0.56), 20.0],
		})],
		[0.14, _with(idle, {
			"hips": Vector3(0.0, -0.14, 0.04),
			"pelvis": Vector3(10, 10, 0), "spine_01": Vector3(4, 6, 0), "spine_02": Vector3(8, 12, -4), "spine_03": Vector3(6, 10, -2), "Head": Vector3(-6, -12, 0),
			"arm_l": [Vector3(0.66, -0.52, -0.54), Vector3(0.56, -0.50, -0.66), Vector3(-0.64, -0.58, -0.50), Vector3(0.24, -0.66, 0.70)],
			"arm_r": [Vector3(-0.24, 0.14, 0.96), Vector3(-0.14, 0.16, 0.97), Vector3(0.96, 0.06, 0.24), Vector3(-0.14, -0.84, 0.52)],
			"leg_l": [Vector3(0.22, -0.78, 0.58), Vector3(0.16, -0.94, -0.28), 0.0],
			"leg_r": [Vector3(-0.22, -0.88, -0.42), Vector3(-0.16, -0.80, -0.56), 20.0],
		})],
		[0.34, _with(idle, {
			"hips": Vector3(0.0, -0.06, 0.02),
			"pelvis": Vector3(4, 2, 0), "spine_02": Vector3(2, 4, 0),
			"arm_r": [Vector3(-0.34, -0.34, 0.88), Vector3(-0.22, -0.20, 0.95), Vector3(0.90, 0.18, 0.38), Vector3(-0.20, -0.86, 0.46)],
		})],
		[0.55, idle],
	])

	_clip(skeleton, prefix, "tempest_e_jump", false, [
		[0.00, _with(idle, {
			"hips": Vector3(0.0, -0.20, 0.04),
			"pelvis": Vector3(18, -8, 0), "spine_02": Vector3(10, -6, 0), "Head": Vector3(-16, 6, 0),
			"arm_l": [Vector3(0.56, -0.64, -0.52), Vector3(0.46, -0.60, -0.64), Vector3(-0.66, -0.62, -0.42), Vector3(0.22, -0.72, 0.66)],
			"arm_r": [Vector3(-0.52, -0.44, -0.72), Vector3(-0.42, -0.20, -0.88), Vector3(0.88, -0.18, 0.44), Vector3(-0.18, -0.88, 0.42)],
			"leg_l": [Vector3(0.18, -0.62, 0.76), Vector3(0.12, -0.86, -0.50), 12.0],
			"leg_r": [Vector3(-0.18, -0.68, 0.70), Vector3(-0.12, -0.82, -0.56), 16.0],
		})],
		[0.14, _with(idle, {
			"hips": Vector3(0.0, 0.10, 0.0),
			"pelvis": Vector3(-14, -6, 0), "spine_01": Vector3(-10, 0, 0), "spine_02": Vector3(-18, -4, 0), "spine_03": Vector3(-16, -4, 0), "Head": Vector3(18, 4, 0),
			"arm_l": [Vector3(0.44, 0.84, 0.30), Vector3(0.28, 0.94, 0.16), Vector3(-0.74, -0.14, 0.66), Vector3(0.16, 0.90, 0.38)],
			"arm_r": [Vector3(-0.36, 0.90, 0.24), Vector3(-0.24, 0.94, 0.20), Vector3(0.94, 0.12, 0.32), Vector3(-0.24, -0.32, 0.90)],
			"leg_l": [Vector3(0.14, -0.64, 0.76), Vector3(0.10, -0.84, -0.54), 38.0],
			"leg_r": [Vector3(-0.14, -0.94, -0.30), Vector3(-0.10, -0.86, -0.50), 50.0],
		})],
		[0.36, _with(idle, {
			"hips": Vector3(0.0, 0.08, 0.02),
			"pelvis": Vector3(-18, -8, 0), "spine_01": Vector3(-10, 0, 0), "spine_02": Vector3(-22, -6, 0), "spine_03": Vector3(-18, -4, 0), "Head": Vector3(24, 6, 0),
			"arm_l": [Vector3(0.48, 0.78, 0.38), Vector3(0.30, 0.92, 0.24), Vector3(-0.72, -0.16, 0.66), Vector3(0.18, 0.88, 0.42)],
			"arm_r": [Vector3(-0.34, 0.92, 0.18), Vector3(-0.22, 0.96, 0.14), Vector3(0.94, 0.14, 0.30), Vector3(-0.26, -0.26, 0.92)],
			"leg_l": [Vector3(0.16, -0.58, 0.80), Vector3(0.10, -0.80, -0.58), 42.0],
			"leg_r": [Vector3(-0.16, -0.90, -0.40), Vector3(-0.10, -0.80, -0.58), 54.0],
		})],
	])

	_clip(skeleton, prefix, "tempest_e_slam", false, [
		[0.00, _with(idle, {
			"hips": Vector3(0.0, 0.04, 0.06),
			"pelvis": Vector3(26, 4, 0), "spine_01": Vector3(10, 0, 0), "spine_02": Vector3(16, 4, 0), "spine_03": Vector3(12, 4, 0), "Head": Vector3(-20, -4, 0),
			"arm_l": [Vector3(0.58, -0.36, -0.72), Vector3(0.48, -0.38, -0.78), Vector3(-0.66, -0.56, -0.48), Vector3(0.22, -0.70, 0.66)],
			"arm_r": [Vector3(-0.20, -0.32, 0.92), Vector3(-0.12, -0.52, 0.84), Vector3(0.96, 0.08, 0.24), Vector3(0.10, -0.94, -0.30)],
			"leg_l": [Vector3(0.18, -0.68, 0.72), Vector3(0.12, -0.82, -0.56), 44.0],
			"leg_r": [Vector3(-0.18, -0.86, -0.46), Vector3(-0.12, -0.78, -0.62), 54.0],
		})],
		[0.14, _with(idle, {
			"hips": Vector3(0.0, -0.34, 0.12),
			"pelvis": Vector3(34, 8, 0), "spine_01": Vector3(14, 0, 0), "spine_02": Vector3(18, 6, 0), "spine_03": Vector3(12, 4, 0), "Head": Vector3(-26, -6, 0),
			"arm_l": [Vector3(0.62, -0.42, -0.66), Vector3(0.52, -0.40, -0.74), Vector3(-0.64, -0.58, -0.50), Vector3(0.24, -0.68, 0.68)],
			"arm_r": [Vector3(-0.16, -0.56, 0.82), Vector3(-0.08, -0.74, 0.66), Vector3(0.98, 0.06, 0.16), Vector3(0.14, -0.92, -0.36)],
			"leg_l": [Vector3(0.22, -0.52, 0.82), Vector3(0.16, -0.88, -0.44), 0.0],
			"leg_r": [Vector3(-0.22, -0.76, -0.60), Vector3(-0.16, -0.62, -0.76), 28.0],
		})],
		[0.42, _with(idle, {
			"hips": Vector3(0.0, -0.32, 0.10),
			"pelvis": Vector3(30, 6, 0), "spine_01": Vector3(12, 0, 0), "spine_02": Vector3(16, 4, 0), "spine_03": Vector3(10, 4, 0), "Head": Vector3(-22, -4, 0),
			"arm_l": [Vector3(0.58, -0.46, -0.66), Vector3(0.48, -0.44, -0.74), Vector3(-0.64, -0.58, -0.50), Vector3(0.24, -0.68, 0.68)],
			"arm_r": [Vector3(-0.18, -0.52, 0.84), Vector3(-0.10, -0.70, 0.70), Vector3(0.98, 0.06, 0.16), Vector3(0.12, -0.92, -0.34)],
			"leg_l": [Vector3(0.22, -0.56, 0.80), Vector3(0.16, -0.88, -0.44), 0.0],
			"leg_r": [Vector3(-0.22, -0.78, -0.58), Vector3(-0.16, -0.66, -0.74), 26.0],
		})],
		[0.65, idle],
	])

	# X "Odinforce" sky-raise (replaces HeroPoseBank's broken T-pose Euler call_strike) & slam impact pose.
	_clip(skeleton, prefix, "call_strike", false, [
		[0.00, _with(idle, {
			"hips": Vector3(0.0, -0.08, 0.0),
			"pelvis": Vector3(-6, -12, 0), "spine_02": Vector3(-8, -8, 0), "Head": Vector3(12, 8, 0),
			"arm_l": [Vector3(0.46, -0.78, 0.42), Vector3(0.32, -0.58, 0.74), Vector3(-0.72, -0.58, 0.36), Vector3(0.18, -0.26, 0.94)],
			"arm_r": [Vector3(-0.44, 0.36, 0.82), Vector3(-0.28, 0.70, 0.65), Vector3(0.92, 0.08, 0.36), Vector3(-0.24, -0.44, 0.86)],
			"fist_l": 1.0,
			"fist_r": 1.0,
		})],
		[0.24, _with(idle, {
			"hips": Vector3(0.0, 0.04, -0.02),
			"pelvis": Vector3(-16, -8, 0), "spine_01": Vector3(-8, 0, 0), "spine_02": Vector3(-16, -6, 0), "spine_03": Vector3(-14, -4, 0), "neck_01": Vector3(-14, 0, 0), "Head": Vector3(-22, 6, 0),
			"arm_l": [Vector3(0.56, -0.72, -0.40), Vector3(0.44, -0.68, -0.58), Vector3(-0.68, -0.60, -0.42), Vector3(0.24, -0.70, 0.66)],
			"arm_r": [Vector3(-0.24, 0.94, 0.24), Vector3(-0.14, 0.97, 0.18), Vector3(0.95, 0.14, 0.26), Vector3(-0.24, -0.24, 0.94)],
			"leg_l": [Vector3(0.20, -0.88, 0.44), Vector3(0.14, -0.96, -0.22), 0.0],
			"leg_r": [Vector3(-0.22, -0.92, -0.32), Vector3(-0.16, -0.88, -0.44), 12.0],
			"fist_l": 1.0,
			"fist_r": 1.0,
		})],
		[0.75, _with(idle, {
			"hips": Vector3(0.0, 0.05, -0.03),
			"pelvis": Vector3(-18, -8, 0), "spine_01": Vector3(-8, 0, 0), "spine_02": Vector3(-18, -6, 0), "spine_03": Vector3(-16, -4, 0), "neck_01": Vector3(-16, 0, 0), "Head": Vector3(-24, 6, 0),
			"arm_l": [Vector3(0.58, -0.70, -0.42), Vector3(0.46, -0.66, -0.58), Vector3(-0.68, -0.60, -0.42), Vector3(0.24, -0.70, 0.66)],
			"arm_r": [Vector3(-0.20, 0.96, 0.18), Vector3(-0.12, 0.98, 0.14), Vector3(0.96, 0.14, 0.24), Vector3(-0.22, -0.22, 0.94)],
			"leg_l": [Vector3(0.20, -0.88, 0.44), Vector3(0.14, -0.96, -0.22), 0.0],
			"leg_r": [Vector3(-0.22, -0.92, -0.32), Vector3(-0.16, -0.88, -0.44), 12.0],
			"fist_l": 1.0,
			"fist_r": 1.0,
		})],
	])
	_baked["slam_impact_pose"] = _baked["tempest_e_slam"].duplicate() as Animation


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
	var replace_bones: Array[String] = RIGHT_ARM_BONES.duplicate()
	for finger: String in FINGERS:
		for joint: int in [1, 2, 3]:
			var fb: String = "%s_%02d_r" % [finger, joint]
			if skeleton.find_bone(fb) >= 0:
				replace_bones.append(fb)
	for t: int in range(anim.get_track_count() - 1, -1, -1):
		if anim.track_get_type(t) == Animation.TYPE_ROTATION_3D:
			var b: String = String(anim.track_get_path(t)).get_slice(":", 1)
			if replace_bones.has(b):
				anim.remove_track(t)
	var track_by_bone: Dictionary = {}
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
	var solved: Array[Dictionary] = []
	var times: Array[float] = []
	var hips_pos: Array[Vector3] = []
	var has_hips: bool = false
	var hip: int = skeleton.find_bone("pelvis")
	var above: int = skeleton.get_bone_parent(hip)
	var into: Basis = skeleton.get_bone_global_rest(above).basis.inverse() if above >= 0 else Basis.IDENTITY
	var rest_hip: Vector3 = skeleton.get_bone_rest(hip).origin
	var mscale: float = maxf(0.001, skeleton.motion_scale)
	for key: Array in keys:
		var pose: Dictionary = key[1]
		times.append(float(key[0]))
		solved.append(_solve(skeleton, pose))
		if pose.has("hips") or not pose.has("arm_l") or pose.has("pelvis"):
			has_hips = true
		hips_pos.append((rest_hip + into * (pose.get("hips", Vector3.ZERO) as Vector3)) / mscale)

	if loops or keys.size() < 2:
		for i: int in keys.size():
			var t_s: float = times[i]
			var turns: Dictionary = solved[i]
			for bone: String in turns:
				if not tracks.has(bone):
					var track: int = anim.add_track(Animation.TYPE_ROTATION_3D)
					anim.track_set_path(track, NodePath("%s:%s" % [prefix, bone]))
					anim.track_set_interpolation_type(track, Animation.INTERPOLATION_LINEAR)
					tracks[bone] = track
				anim.rotation_track_insert_key(tracks[bone], t_s, turns[bone])
			if has_hips:
				if not tracks.has("@hips"):
					var place: int = anim.add_track(Animation.TYPE_POSITION_3D)
					anim.track_set_path(place, NodePath("%s:pelvis" % prefix))
					anim.track_set_interpolation_type(place, Animation.INTERPOLATION_LINEAR)
					tracks["@hips"] = place
				anim.position_track_insert_key(tracks["@hips"], t_s, hips_pos[i])
	else:
		# Smoothstep-eased quaternion SLERP resampling eliminates Godot cubic-quaternion overshoot while keeping buttery curves.
		for seg: int in keys.size() - 1:
			var t0: float = times[seg]
			var t1: float = times[seg + 1]
			var sub_steps: int = maxi(2, int(ceilf((t1 - t0) * 30.0)))
			var a_turns: Dictionary = solved[seg]
			var b_turns: Dictionary = solved[seg + 1]
			var last_s: int = sub_steps if seg == keys.size() - 2 else (sub_steps - 1)
			for s: int in last_s + 1:
				var u: float = float(s) / float(sub_steps)
				var e: float = u * u * (3.0 - 2.0 * u)
				var t_s: float = lerpf(t0, t1, u)
				for bone: String in a_turns:
					if not tracks.has(bone):
						var track: int = anim.add_track(Animation.TYPE_ROTATION_3D)
						anim.track_set_path(track, NodePath("%s:%s" % [prefix, bone]))
						anim.track_set_interpolation_type(track, Animation.INTERPOLATION_LINEAR)
						tracks[bone] = track
					var qa: Quaternion = a_turns[bone] as Quaternion
					var qb: Quaternion = b_turns.get(bone, qa) as Quaternion
					anim.rotation_track_insert_key(tracks[bone], t_s, qa.slerp(qb, e).normalized())
				if has_hips:
					if not tracks.has("@hips"):
						var place: int = anim.add_track(Animation.TYPE_POSITION_3D)
						anim.track_set_path(place, NodePath("%s:pelvis" % prefix))
						anim.track_set_interpolation_type(place, Animation.INTERPOLATION_LINEAR)
						tracks["@hips"] = place
					anim.position_track_insert_key(tracks["@hips"], t_s, hips_pos[seg].lerp(hips_pos[seg + 1], e))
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

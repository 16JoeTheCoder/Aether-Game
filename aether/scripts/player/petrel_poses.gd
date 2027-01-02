class_name PetrelPoses
extends RefCounted

## Petrel's own flying body: every clip is written here as a handful of poses.
## A pose names where limbs point instead of how joints turn: +X his left, +Y up, +Z ahead, seen from his own chest
## (arms) or hips (legs), so the same arm reads the same whether he stands or lies flat in the air.
##   hips                     shift of the pelvis in metres
##   pelvis, spine_01, ...    turn in degrees (x leans forward, y turns left, z tips to the right)
##   arm_l / arm_r            [upper arm, forearm, palm, fingers] directions
##   leg_l / leg_r            [thigh, shin] directions and how far the toes point, in degrees
##   fist                     0 open hand, 1 closed

const TORSO: Array[String] = ["pelvis", "spine_01", "spine_02", "spine_03", "neck_01", "Head"]
const FINGERS: Array[String] = ["index", "middle", "ring", "pinky"]
const LOOP_KEYS: int = 12

static var _baked: Dictionary[String, Animation] = {}


static func release() -> void:
	_baked.clear()


## Puts all of Petrel's clips into his player.
static func fill(player: AnimationPlayer, skeleton: Skeleton3D) -> void:
	var library: AnimationLibrary = player.get_animation_library("")
	if _baked.is_empty():
		_bake(skeleton, HeroPoseBank.detect_skeleton_prefix(player, skeleton))
	for clip: String in _baked:
		if library.has_animation(clip):
			library.remove_animation(clip)
		library.add_animation(clip, _baked[clip])


# --- The poses -----------------------------------------------------------------------------------

## Hanging on his boots: one knee a little forward, hands spread flat as stabilisers.
static func _hover() -> Dictionary:
	return {
		"hips": Vector3.ZERO, "pelvis": Vector3(-4, 0, 0), "spine_01": Vector3(2, 0, 0), "spine_02": Vector3(3, 0, 0), "spine_03": Vector3(-2, 0, 0), "neck_01": Vector3(2, 0, 0), "Head": Vector3(1, 0, 0),
		"arm_l": [Vector3(0.62, -0.78, -0.10), Vector3(0.42, -0.84, 0.34), Vector3(0.10, -0.97, -0.10), Vector3(0.72, -0.12, 0.66)],
		"arm_r": [Vector3(-0.62, -0.78, -0.10), Vector3(-0.42, -0.84, 0.34), Vector3(-0.10, -0.97, -0.10), Vector3(-0.72, -0.12, 0.66)],
		"leg_l": [Vector3(0.10, -0.95, 0.28), Vector3(0.06, -0.93, -0.36), 34.0],
		"leg_r": [Vector3(-0.13, -0.99, 0.02), Vector3(-0.07, -0.97, -0.22), 42.0],
		"fist": 0.12,
	}


static func _with(base: Dictionary, over: Dictionary) -> Dictionary:
	var out: Dictionary = base.duplicate(true)
	out.merge(over.duplicate(true), true)
	return out


## The same pose seen in a mirror.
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


static func _drift_f() -> Dictionary:
	return {
		"pelvis": Vector3(34, 0, 0), "spine_01": Vector3(3, 0, 0), "spine_02": Vector3(-5, 0, 0), "spine_03": Vector3(-6, 0, 0), "neck_01": Vector3(-10, 0, 0), "Head": Vector3(-14, 0, 0),
		"arm_l": [Vector3(0.50, -0.80, -0.34), Vector3(0.36, -0.90, -0.18), Vector3(-0.05, -0.80, -0.58), Vector3(0.66, -0.50, 0.50)],
		"arm_r": [Vector3(-0.50, -0.80, -0.34), Vector3(-0.36, -0.90, -0.18), Vector3(0.05, -0.80, -0.58), Vector3(-0.66, -0.50, 0.50)],
		"leg_l": [Vector3(0.09, -0.98, 0.14), Vector3(0.06, -0.92, -0.38), 48.0],
		"leg_r": [Vector3(-0.11, -0.99, -0.08), Vector3(-0.06, -0.96, -0.26), 54.0],
		"fist": 0.15,
	}


## Backing off: sits back into it, both palms pushing ahead.
static func _drift_b() -> Dictionary:
	return {
		"pelvis": Vector3(-24, 0, 0), "spine_01": Vector3(6, 0, 0), "spine_02": Vector3(8, 0, 0), "spine_03": Vector3(4, 0, 0), "neck_01": Vector3(6, 0, 0), "Head": Vector3(6, 0, 0),
		"arm_l": [Vector3(0.48, -0.66, 0.50), Vector3(0.22, -0.18, 0.95), Vector3(0.10, -0.22, 0.97), Vector3(0.45, 0.86, 0.18)],
		"arm_r": [Vector3(-0.48, -0.66, 0.50), Vector3(-0.22, -0.18, 0.95), Vector3(-0.10, -0.22, 0.97), Vector3(-0.45, 0.86, 0.18)],
		"leg_l": [Vector3(0.14, -0.78, 0.60), Vector3(0.10, -0.99, 0.06), 20.0],
		"leg_r": [Vector3(-0.16, -0.90, 0.40), Vector3(-0.10, -0.98, -0.10), 28.0],
		"fist": 0.05,
	}


## Sliding to his left: tipped into it, the right palm pushes out, the legs hang back.
static func _drift_l() -> Dictionary:
	return {
		"pelvis": Vector3(4, 8, -24), "spine_01": Vector3(0, 0, 4), "spine_02": Vector3(0, 0, 6), "spine_03": Vector3(0, -4, 4), "neck_01": Vector3(0, -2, 5), "Head": Vector3(0, -2, 7),
		"arm_l": [Vector3(0.34, -0.92, 0.10), Vector3(0.24, -0.66, 0.70), Vector3(-0.50, -0.84, 0.10), Vector3(0.35, -0.12, 0.92)],
		"arm_r": [Vector3(-0.84, -0.50, 0.05), Vector3(-0.95, -0.26, 0.14), Vector3(-0.92, -0.38, 0.05), Vector3(-0.20, 0.72, 0.60)],
		"leg_l": [Vector3(-0.10, -0.93, 0.30), Vector3(-0.22, -0.90, -0.36), 36.0],
		"leg_r": [Vector3(-0.34, -0.93, 0.04), Vector3(-0.36, -0.90, -0.20), 44.0],
		"fist": 0.08,
	}


static func _cruise() -> Dictionary:
	return {
		"pelvis": Vector3(64, 0, 0), "spine_01": Vector3(0, 0, 0), "spine_02": Vector3(-7, 0, 0), "spine_03": Vector3(-9, 0, 0), "neck_01": Vector3(-16, 0, 0), "Head": Vector3(-20, 0, 0),
		"arm_l": [Vector3(0.44, -0.86, -0.22), Vector3(0.28, -0.95, -0.12), Vector3(-0.10, -0.80, -0.58), Vector3(0.52, -0.66, 0.54)],
		"arm_r": [Vector3(-0.44, -0.86, -0.22), Vector3(-0.28, -0.95, -0.12), Vector3(0.10, -0.80, -0.58), Vector3(-0.52, -0.66, 0.54)],
		"leg_l": [Vector3(0.05, -0.99, 0.06), Vector3(0.04, -0.98, -0.16), 62.0],
		"leg_r": [Vector3(-0.06, -0.99, -0.06), Vector3(-0.04, -0.95, -0.30), 66.0],
		"fist": 0.2,
	}


## Turning left at speed: shoulders into the turn, inner arm out as a wing, legs swung out behind.
static func _cruise_l() -> Dictionary:
	return _with(_cruise(), {
		"pelvis": Vector3(60, 10, -14), "spine_01": Vector3(0, 6, -6), "spine_02": Vector3(-6, 8, -8), "spine_03": Vector3(-8, 8, -6), "neck_01": Vector3(-14, 8, 4), "Head": Vector3(-18, 12, 6),
		"arm_l": [Vector3(0.76, -0.62, -0.12), Vector3(0.66, -0.74, 0.02), Vector3(0.05, -0.72, -0.68), Vector3(0.82, -0.44, 0.34)],
		"arm_r": [Vector3(-0.30, -0.94, -0.14), Vector3(-0.12, -0.98, 0.06), Vector3(0.20, -0.80, -0.55), Vector3(-0.44, -0.66, 0.60)],
		"leg_l": [Vector3(-0.12, -0.98, 0.14), Vector3(-0.16, -0.92, -0.34), 60.0],
		"leg_r": [Vector3(-0.26, -0.96, -0.04), Vector3(-0.26, -0.94, -0.20), 66.0],
	})


static func _boost() -> Dictionary:
	return {
		"pelvis": Vector3(82, 0, 0), "spine_01": Vector3(-2, 0, 0), "spine_02": Vector3(-6, 0, 0), "spine_03": Vector3(-8, 0, 0), "neck_01": Vector3(-20, 0, 0), "Head": Vector3(-26, 0, 0),
		"arm_l": [Vector3(0.27, -0.95, -0.14), Vector3(0.13, -0.99, -0.05), Vector3(-0.30, -0.66, -0.68), Vector3(0.20, -0.86, 0.46)],
		"arm_r": [Vector3(-0.27, -0.95, -0.14), Vector3(-0.13, -0.99, -0.05), Vector3(0.30, -0.66, -0.68), Vector3(-0.20, -0.86, 0.46)],
		"leg_l": [Vector3(0.00, -1.0, 0.03), Vector3(-0.02, -0.99, -0.07), 74.0],
		"leg_r": [Vector3(0.00, -1.0, -0.02), Vector3(0.02, -0.99, -0.12), 76.0],
		"fist": 0.45,
	}


static func _boost_l() -> Dictionary:
	return _with(_boost(), {
		"pelvis": Vector3(78, 14, -20), "spine_01": Vector3(-2, 6, -6), "spine_02": Vector3(-6, 8, -8), "spine_03": Vector3(-8, 8, -6), "neck_01": Vector3(-18, 8, 6), "Head": Vector3(-22, 12, 8),
		"arm_l": [Vector3(0.58, -0.80, -0.14), Vector3(0.46, -0.88, 0.00), Vector3(-0.05, -0.70, -0.70), Vector3(0.66, -0.58, 0.46)],
		"leg_l": [Vector3(-0.16, -0.98, 0.10), Vector3(-0.20, -0.95, -0.22), 72.0],
		"leg_r": [Vector3(-0.20, -0.98, 0.00), Vector3(-0.20, -0.97, -0.14), 76.0],
	})


## Jets idling: chest to the wind, arms and knees wide to brake.
static func _glide() -> Dictionary:
	return {
		"pelvis": Vector3(20, 0, 0), "spine_01": Vector3(-4, 0, 0), "spine_02": Vector3(-8, 0, 0), "spine_03": Vector3(-8, 0, 0), "neck_01": Vector3(4, 0, 0), "Head": Vector3(6, 0, 0),
		"arm_l": [Vector3(0.90, -0.34, -0.20), Vector3(0.78, -0.30, 0.54), Vector3(0.05, -0.99, 0.05), Vector3(0.62, 0.05, 0.78)],
		"arm_r": [Vector3(-0.90, -0.34, -0.20), Vector3(-0.78, -0.30, 0.54), Vector3(-0.05, -0.99, 0.05), Vector3(-0.62, 0.05, 0.78)],
		"leg_l": [Vector3(0.24, -0.84, 0.46), Vector3(0.12, -0.72, -0.68), 30.0],
		"leg_r": [Vector3(-0.26, -0.94, 0.16), Vector3(-0.14, -0.68, -0.72), 36.0],
		"fist": 0.05,
	}


## Everything pulled in: before a boost, a nova or a launch.
static func _coil(lean: float) -> Dictionary:
	return {
		"pelvis": Vector3(lean, 0, 0), "spine_01": Vector3(10, 0, 0), "spine_02": Vector3(14, 0, 0), "spine_03": Vector3(12, 0, 0), "neck_01": Vector3(-6, 0, 0), "Head": Vector3(-14, 0, 0),
		"arm_l": [Vector3(0.50, -0.82, 0.14), Vector3(-0.52, 0.16, 0.84), Vector3(-0.72, 0.05, -0.68), Vector3(-0.50, 0.66, 0.56)],
		"arm_r": [Vector3(-0.50, -0.82, 0.14), Vector3(0.52, 0.16, 0.84), Vector3(0.72, 0.05, -0.68), Vector3(0.50, 0.66, 0.56)],
		"leg_l": [Vector3(0.16, -0.30, 0.94), Vector3(0.08, -0.90, -0.42), 30.0],
		"leg_r": [Vector3(-0.16, -0.44, 0.88), Vector3(-0.08, -0.86, -0.50), 34.0],
		"fist": 0.3,
	}


## The release: chest thrown out, both palms flung wide and down.
static func _burst() -> Dictionary:
	return {
		"pelvis": Vector3(-14, 0, 0), "spine_01": Vector3(-8, 0, 0), "spine_02": Vector3(-14, 0, 0), "spine_03": Vector3(-14, 0, 0), "neck_01": Vector3(8, 0, 0), "Head": Vector3(14, 0, 0),
		"arm_l": [Vector3(0.84, -0.42, 0.34), Vector3(0.84, -0.44, 0.32), Vector3(0.50, -0.68, 0.54), Vector3(0.44, 0.72, 0.54)],
		"arm_r": [Vector3(-0.84, -0.42, 0.34), Vector3(-0.84, -0.44, 0.32), Vector3(-0.50, -0.68, 0.54), Vector3(-0.44, 0.72, 0.54)],
		"leg_l": [Vector3(0.26, -0.94, 0.20), Vector3(0.18, -0.94, -0.28), 40.0],
		"leg_r": [Vector3(-0.28, -0.95, -0.12), Vector3(-0.20, -0.90, -0.40), 46.0],
		"fist": 0.0,
	}


## Feet wide on the ground, hips low.
static func _brace(drop: float, width: float) -> Dictionary:
	return {
		"hips": Vector3(0, -drop, 0),
		"leg_l": [Vector3(width, -0.86, 0.40), Vector3(width * 0.35, -0.93, -0.34), -4.0],
		"leg_r": [Vector3(-width, -0.90, 0.12), Vector3(-width * 0.35, -0.80, -0.58), 14.0],
	}


## On his feet with the back fan out: dug in low, chest proud, arms bent and ready.
static func _stand() -> Dictionary:
	return _with(_hover(), {
		"hips": Vector3(0, -0.01, 0),
		"leg_l": [Vector3(0.10, -0.99, 0.04), Vector3(0.05, -0.99, -0.06), 0.0],
		"leg_r": [Vector3(-0.10, -0.99, 0.02), Vector3(-0.05, -0.98, -0.08), 0.0],
	})


## Arc Refocuser on his feet: braced wide, hips low, the torso free to turn and shoot.
static func _refocuser_stand() -> Dictionary:
	return {
		"hips": Vector3(0, -0.12, 0),
		"pelvis": Vector3(3, 0, 0), "spine_01": Vector3(-2, 0, 0), "spine_02": Vector3(-4, 0, 0), "spine_03": Vector3(-4, 0, 0), "neck_01": Vector3(2, 0, 0), "Head": Vector3(2, 0, 0),
		"arm_l": [Vector3(0.66, -0.70, -0.08), Vector3(0.52, -0.66, 0.40), Vector3(0.12, -0.95, 0.08), Vector3(0.68, -0.10, 0.72)],
		"arm_r": [Vector3(-0.66, -0.70, -0.08), Vector3(-0.52, -0.66, 0.40), Vector3(-0.12, -0.95, 0.08), Vector3(-0.68, -0.10, 0.72)],
		"leg_l": [Vector3(0.30, -0.88, 0.30), Vector3(0.14, -0.88, -0.42), -4.0],
		"leg_r": [Vector3(-0.34, -0.90, 0.16), Vector3(-0.16, -0.84, -0.50), 12.0],
		"fist": 0.18,
	}


## Arc Refocuser in the air: upright turret hover, knees loose, both palms ready to answer.
static func _refocuser_hover() -> Dictionary:
	return {
		"hips": Vector3.ZERO,
		"pelvis": Vector3(2, 0, 0), "spine_01": Vector3(-2, 0, 0), "spine_02": Vector3(-4, 0, 0), "spine_03": Vector3(-3, 0, 0), "neck_01": Vector3(2, 0, 0), "Head": Vector3(2, 0, 0),
		"arm_l": [Vector3(0.66, -0.70, -0.14), Vector3(0.50, -0.66, 0.40), Vector3(0.12, -0.96, 0.06), Vector3(0.68, -0.14, 0.70)],
		"arm_r": [Vector3(-0.66, -0.70, -0.14), Vector3(-0.50, -0.66, 0.40), Vector3(-0.12, -0.96, 0.06), Vector3(-0.68, -0.14, 0.70)],
		"leg_l": [Vector3(0.14, -0.94, 0.18), Vector3(0.08, -0.90, -0.36), 36.0],
		"leg_r": [Vector3(-0.16, -0.96, 0.06), Vector3(-0.09, -0.92, -0.28), 42.0],
		"fist": 0.18,
	}


## Flat as a bolt, legs locked together for the ring, both fists ahead behind the light.
static func _ram() -> Dictionary:
	return {
		"pelvis": Vector3(86, 0, 0), "spine_01": Vector3(0, 0, 0), "spine_02": Vector3(-2, 0, 0), "spine_03": Vector3(-4, 0, 0), "neck_01": Vector3(-18, 0, 0), "Head": Vector3(-30, 0, 0),
		"arm_l": [Vector3(0.34, 0.66, 0.67), Vector3(-0.20, 0.95, 0.22), Vector3(-0.60, 0.20, -0.77), Vector3(-0.10, 0.98, 0.10)],
		"arm_r": [Vector3(-0.34, 0.66, 0.67), Vector3(0.20, 0.95, 0.22), Vector3(0.60, 0.20, -0.77), Vector3(0.10, 0.98, 0.10)],
		"leg_l": [Vector3(-0.03, -1.0, 0.0), Vector3(-0.03, -1.0, -0.01), 78.0],
		"leg_r": [Vector3(0.03, -1.0, 0.0), Vector3(0.03, -1.0, -0.01), 78.0],
		"fist": 1.0,
	}


## Leaning into the big beam: chest open, arms thrown back out of its way.
static func _beam() -> Dictionary:
	return {
		"pelvis": Vector3(6, 0, 0), "spine_01": Vector3(-4, 0, 0), "spine_02": Vector3(-10, 0, 0), "spine_03": Vector3(-12, 0, 0), "neck_01": Vector3(8, 0, 0), "Head": Vector3(12, 0, 0),
		"arm_l": [Vector3(0.66, -0.56, -0.50), Vector3(0.60, -0.74, 0.30), Vector3(0.20, -0.95, 0.20), Vector3(0.66, -0.10, 0.74)],
		"arm_r": [Vector3(-0.66, -0.56, -0.50), Vector3(-0.60, -0.74, 0.30), Vector3(-0.20, -0.95, 0.20), Vector3(-0.66, -0.10, 0.74)],
		"leg_l": [Vector3(0.22, -0.92, 0.34), Vector3(0.14, -0.86, -0.48), 30.0],
		"leg_r": [Vector3(-0.24, -0.95, -0.14), Vector3(-0.16, -0.86, -0.50), 40.0],
		"fist": 0.9,
	}


## One palm straight ahead, the other tucked at the hip. `back` is how far the blow has knocked it in.
static func _pulse(back: float) -> Dictionary:
	return {
		"spine_01": Vector3(0, lerpf(6.0, -4.0, back), 0), "spine_02": Vector3(lerpf(5.0, -7.0, back), lerpf(10.0, -8.0, back), 0), "spine_03": Vector3(lerpf(3.0, -6.0, back), lerpf(10.0, -8.0, back), 0), "neck_01": Vector3(0, lerpf(-10.0, 6.0, back), 0), "Head": Vector3(lerpf(-2.0, 5.0, back), lerpf(-12.0, 8.0, back), 0),
		"arm_r": [Vector3(-0.12, lerpf(-0.06, -0.55, back), 0.98), Vector3(0.02, lerpf(0.0, 0.34, back), 0.98), Vector3(0.0, 0.10, 0.99), Vector3(-0.15, 0.98, 0.05)],
		"arm_l": [Vector3(0.48, -0.80, -0.30), Vector3(0.22, -0.34, 0.90), Vector3(-0.20, -0.96, 0.10), Vector3(0.10, -0.05, 0.99)],
		"fist": 0.05,
	}


## Head down, shoulders up: the hatches on his back look where he looks.
static func _salvo(deep: float) -> Dictionary:
	return {
		"spine_01": Vector3(6.0 * deep, 0, 0), "spine_02": Vector3(12.0 * deep, 0, 0), "spine_03": Vector3(14.0 * deep, 0, 0), "neck_01": Vector3(-14.0 * deep, 0, 0), "Head": Vector3(-14.0 * deep, 0, 0),
		"arm_l": [Vector3(0.66, -0.66, -0.20 - 0.30 * deep), Vector3(0.60, -0.56, 0.56), Vector3(0.10, -0.97, 0.10), Vector3(0.50, 0.0, 0.86)],
		"arm_r": [Vector3(-0.66, -0.66, -0.20 - 0.30 * deep), Vector3(-0.60, -0.56, 0.56), Vector3(-0.10, -0.97, 0.10), Vector3(-0.50, 0.0, 0.86)],
		"fist": 0.8,
	}


# --- The clips -----------------------------------------------------------------------------------

static func _bake(skeleton: Skeleton3D, prefix: String) -> void:
	var hover: Dictionary = _hover()
	var breath: Array = [
		["hips", 0, Vector3(0.0, 0.045, 0.0), 2, 0.0], ["spine_02", 0, Vector3(1.6, 0, 0), 2, 0.2], ["spine_03", 0, Vector3(1.2, 0, 0), 2, 0.3],
		["arm_l", 0, Vector3(0, 0, 4.0), 2, 0.35], ["arm_r", 0, Vector3(0, 0, -4.0), 2, 0.38], ["arm_l", 1, Vector3(3, 0, 5), 2, 0.5], ["arm_r", 1, Vector3(3, 0, -5), 2, 0.54],
		["leg_l", 0, Vector3(3.5, 0, 0), 2, 0.45], ["leg_r", 0, Vector3(3.0, 0, 0), 2, 0.6], ["leg_l", 1, Vector3(5.0, 0, 0), 2, 0.6], ["leg_r", 1, Vector3(5.0, 0, 0), 2, 0.75],
	]
	# Three ways to wait in the air: looking round, shifting his weight, trimming with the palms.
	_loop(skeleton, prefix, "petrel_hover_a", 5.0, hover, breath + [
		["Head", 0, Vector3(0, 24, 0), 1, 0.0], ["neck_01", 0, Vector3(0, 12, 0), 1, 0.97], ["spine_03", 0, Vector3(0, 7, 0), 1, 0.92], ["pelvis", 0, Vector3(0, 4, 0), 1, 0.85]])
	_loop(skeleton, prefix, "petrel_hover_b", 4.4, _with(hover, {
		"pelvis": Vector3(-5, -8, 3), "spine_02": Vector3(4, 5, -3), "Head": Vector3(2, 5, -2),
		"leg_l": [Vector3(0.08, -0.99, 0.06), Vector3(0.05, -0.97, -0.24), 42.0], "leg_r": [Vector3(-0.16, -0.90, 0.40), Vector3(-0.08, -0.90, -0.42), 32.0]}), breath + [
		["hips", 0, Vector3(0.06, 0, 0), 1, 0.0], ["pelvis", 0, Vector3(0, 0, 6), 1, 0.05], ["spine_02", 0, Vector3(0, 0, -5), 1, 0.1], ["leg_l", 0, Vector3(0, 0, 5), 1, 0.2], ["leg_r", 0, Vector3(0, 0, 5), 1, 0.25]])
	_loop(skeleton, prefix, "petrel_hover_c", 4.0, _with(hover, {
		"arm_l": [Vector3(0.78, -0.60, 0.06), Vector3(0.60, -0.62, 0.50), Vector3(0.18, -0.97, -0.05), Vector3(0.66, 0.05, 0.75)]}), breath + [
		["arm_l", 2, Vector3(14, 0, 10), 3, 0.0], ["arm_r", 2, Vector3(-12, 0, 12), 2, 0.3], ["arm_l", 1, Vector3(8, 6, 0), 3, 0.1], ["pelvis", 0, Vector3(2, 0, 3), 3, 0.15], ["Head", 0, Vector3(5, -8, 0), 1, 0.1]])
	var shiver: Array = [
		["hips", 0, Vector3(0, 0.02, 0), 2, 0.0], ["arm_l", 1, Vector3(3, 0, 3), 2, 0.3], ["arm_r", 1, Vector3(3, 0, -3), 2, 0.4], ["leg_l", 1, Vector3(5, 0, 2), 2, 0.5], ["leg_r", 1, Vector3(5, 0, -2), 2, 0.7], ["spine_03", 0, Vector3(1.0, 0.8, 0), 1, 0.2],
	]
	_loop(skeleton, prefix, "petrel_drift", 2.0, hover, breath)
	_loop(skeleton, prefix, "petrel_drift_f", 2.0, _drift_f(), shiver)
	_loop(skeleton, prefix, "petrel_drift_b", 2.0, _drift_b(), shiver)
	_loop(skeleton, prefix, "petrel_drift_l", 2.0, _drift_l(), shiver)
	_loop(skeleton, prefix, "petrel_drift_r", 2.0, mirrored(_drift_l()), shiver)
	_loop(skeleton, prefix, "petrel_rise", 2.0, _with(hover, {
		"pelvis": Vector3(4, 0, 0), "neck_01": Vector3(-10, 0, 0), "Head": Vector3(-14, 0, 0),
		"arm_l": [Vector3(0.36, -0.93, -0.06), Vector3(0.24, -0.96, 0.12), Vector3(0.05, -0.99, 0.0), Vector3(0.80, -0.10, 0.58)],
		"arm_r": [Vector3(-0.36, -0.93, -0.06), Vector3(-0.24, -0.96, 0.12), Vector3(-0.05, -0.99, 0.0), Vector3(-0.80, -0.10, 0.58)],
		"leg_l": [Vector3(0.05, -0.99, 0.08), Vector3(0.03, -0.99, -0.10), 58.0], "leg_r": [Vector3(-0.06, -0.99, -0.02), Vector3(-0.03, -0.98, -0.18), 62.0]}), shiver)
	_loop(skeleton, prefix, "petrel_sink", 2.0, _with(hover, {
		"pelvis": Vector3(8, 0, 0), "neck_01": Vector3(8, 0, 0), "Head": Vector3(14, 0, 0),
		"arm_l": [Vector3(0.86, -0.50, 0.05), Vector3(0.66, -0.36, 0.66), Vector3(0.05, -0.99, 0.0), Vector3(0.62, 0.05, 0.78)],
		"arm_r": [Vector3(-0.86, -0.50, 0.05), Vector3(-0.66, -0.36, 0.66), Vector3(-0.05, -0.99, 0.0), Vector3(-0.62, 0.05, 0.78)],
		"leg_l": [Vector3(0.18, -0.76, 0.62), Vector3(0.10, -0.90, -0.42), 22.0], "leg_r": [Vector3(-0.20, -0.90, 0.38), Vector3(-0.10, -0.80, -0.60), 30.0]}), shiver)

	var cruise: Dictionary = _cruise()
	_loop(skeleton, prefix, "petrel_cruise", 2.0, cruise, shiver)
	_loop(skeleton, prefix, "petrel_cruise_l", 2.0, _cruise_l(), shiver)
	_loop(skeleton, prefix, "petrel_cruise_r", 2.0, mirrored(_cruise_l()), shiver)
	# The whole body already tips with the climb; these only arch and tuck.
	_loop(skeleton, prefix, "petrel_cruise_up", 2.0, _with(cruise, {
		"pelvis": Vector3(58, 0, 0), "spine_02": Vector3(-12, 0, 0), "spine_03": Vector3(-14, 0, 0), "neck_01": Vector3(-12, 0, 0), "Head": Vector3(-14, 0, 0),
		"arm_l": [Vector3(0.34, -0.93, -0.16), Vector3(0.20, -0.97, -0.10), Vector3(-0.1, -0.86, -0.50), Vector3(0.46, -0.52, 0.70)],
		"arm_r": [Vector3(-0.34, -0.93, -0.16), Vector3(-0.20, -0.97, -0.10), Vector3(0.1, -0.86, -0.50), Vector3(-0.46, -0.52, 0.70)]}), shiver)
	_loop(skeleton, prefix, "petrel_cruise_down", 2.0, _with(cruise, {
		"pelvis": Vector3(72, 0, 0), "spine_02": Vector3(0, 0, 0), "spine_03": Vector3(-3, 0, 0), "neck_01": Vector3(-20, 0, 0), "Head": Vector3(-24, 0, 0),
		"arm_l": [Vector3(0.62, -0.68, -0.38), Vector3(0.48, -0.84, -0.24), Vector3(-0.1, -0.76, -0.64), Vector3(0.66, -0.56, 0.48)],
		"arm_r": [Vector3(-0.62, -0.68, -0.38), Vector3(-0.48, -0.84, -0.24), Vector3(0.1, -0.76, -0.64), Vector3(-0.66, -0.56, 0.48)],
		"leg_r": [Vector3(-0.07, -0.98, 0.10), Vector3(-0.05, -0.80, -0.60), 60.0]}), shiver)
	var hum: Array = [["hips", 0, Vector3(0, 0.008, 0), 4, 0.0], ["arm_l", 1, Vector3(1.2, 0, 1.2), 3, 0.3], ["arm_r", 1, Vector3(1.2, 0, -1.2), 3, 0.5], ["leg_l", 1, Vector3(1.8, 0, 0.8), 3, 0.1], ["leg_r", 1, Vector3(1.8, 0, -0.8), 3, 0.6]]
	_loop(skeleton, prefix, "petrel_boost", 1.0, _boost(), hum)
	_loop(skeleton, prefix, "petrel_boost_l", 1.0, _boost_l(), hum)
	_loop(skeleton, prefix, "petrel_boost_r", 1.0, mirrored(_boost_l()), hum)
	_loop(skeleton, prefix, "petrel_boost_up", 1.0, _with(_boost(), {"pelvis": Vector3(76, 0, 0), "spine_02": Vector3(-10, 0, 0), "spine_03": Vector3(-13, 0, 0)}), hum)
	_loop(skeleton, prefix, "petrel_boost_down", 1.0, _with(_boost(), {"pelvis": Vector3(88, 0, 0), "spine_02": Vector3(0, 0, 0), "spine_03": Vector3(-2, 0, 0)}), hum)
	# Super flight with the ring on: hands at his sides as in the boost, the legs one straight line inside the ring.
	var legs: Dictionary = {"leg_l": [Vector3(-0.03, -1.0, 0.0), Vector3(-0.03, -1.0, -0.01), 78.0], "leg_r": [Vector3(0.03, -1.0, 0.0), Vector3(0.03, -1.0, -0.01), 78.0]}
	_loop(skeleton, prefix, "petrel_super", 1.0, _with(_boost(), legs), hum)
	_loop(skeleton, prefix, "petrel_super_l", 1.0, _with(_boost_l(), legs), hum)
	_loop(skeleton, prefix, "petrel_super_r", 1.0, _with(mirrored(_boost_l()), legs), hum)
	_loop(skeleton, prefix, "petrel_super_up", 1.0, _with(_with(_boost(), {"pelvis": Vector3(78, 0, 0), "spine_02": Vector3(-10, 0, 0), "spine_03": Vector3(-13, 0, 0)}), legs), hum)
	_loop(skeleton, prefix, "petrel_super_down", 1.0, _with(_with(_boost(), {"pelvis": Vector3(88, 0, 0), "spine_02": Vector3(0, 0, 0), "spine_03": Vector3(-2, 0, 0)}), legs), hum)
	# Changes of pace: the kick into the boost, the catch at the end of one, leaving the ground.
	_clip(skeleton, prefix, "petrel_surge", false, [[0.0, _with(_cruise(), {"pelvis": Vector3(56, 0, 0)})], [0.09, _with(_coil(58.0), {"leg_l": [Vector3(0.12, -0.72, 0.68), Vector3(0.06, -0.74, -0.66), 50.0], "leg_r": [Vector3(-0.12, -0.80, 0.58), Vector3(-0.06, -0.70, -0.70), 50.0]})],
		[0.22, _with(_boost(), {"pelvis": Vector3(90, 0, 0), "spine_03": Vector3(-20, 0, 0), "arm_l": [Vector3(0.44, -0.82, -0.36), Vector3(0.34, -0.90, -0.26), Vector3(-0.1, -0.70, -0.70), Vector3(0.50, -0.66, 0.50)], "arm_r": [Vector3(-0.44, -0.82, -0.36), Vector3(-0.34, -0.90, -0.26), Vector3(0.1, -0.70, -0.70), Vector3(-0.50, -0.66, 0.50)]})], [0.42, _boost()]])
	_clip(skeleton, prefix, "petrel_brake", false, [[0.0, _with(_drift_f(), {"pelvis": Vector3(24, 0, 0)})], [0.16, _with(_drift_b(), {"pelvis": Vector3(-40, 0, 0), "leg_l": [Vector3(0.18, -0.64, 0.74), Vector3(0.12, -0.96, 0.24), 8.0], "leg_r": [Vector3(-0.20, -0.74, 0.64), Vector3(-0.12, -0.97, 0.12), 14.0]})], [0.34, _with(_drift_b(), {"pelvis": Vector3(-30, 0, 0)})], [0.62, hover]])
	_loop(skeleton, prefix, "petrel_brake_loop", 1.4, _with(_drift_b(), {
		"pelvis": Vector3(-38, 0, 0), "spine_01": Vector3(8, 0, 0), "spine_02": Vector3(10, 0, 0), "spine_03": Vector3(6, 0, 0), "neck_01": Vector3(10, 0, 0), "Head": Vector3(12, 0, 0),
		"leg_l": [Vector3(0.18, -0.64, 0.74), Vector3(0.12, -0.96, 0.24), 8.0], "leg_r": [Vector3(-0.20, -0.74, 0.64), Vector3(-0.12, -0.97, 0.12), 14.0]}), shiver)
	_loop(skeleton, prefix, "petrel_reverse", 2.0, _with(_hover(), {
		"pelvis": Vector3(-16, 0, 0), "spine_01": Vector3(6, 0, 0), "spine_02": Vector3(8, 0, 0), "spine_03": Vector3(4, 0, 0), "neck_01": Vector3(2, 0, 0), "Head": Vector3(4, 0, 0),
		"arm_l": [Vector3(0.56, -0.62, 0.56), Vector3(0.34, -0.34, 0.88), Vector3(0.10, -0.22, 0.97), Vector3(0.52, 0.60, 0.60)],
		"arm_r": [Vector3(-0.56, -0.62, 0.56), Vector3(-0.34, -0.34, 0.88), Vector3(-0.10, -0.22, 0.97), Vector3(-0.52, 0.60, 0.60)],
		"leg_l": [Vector3(0.14, -0.78, 0.60), Vector3(0.08, -0.99, 0.06), 26.0], "leg_r": [Vector3(-0.16, -0.88, 0.44), Vector3(-0.10, -0.98, -0.10), 32.0]}), breath + shiver)
	_clip(skeleton, prefix, "petrel_takeoff", false, [[0.0, _with(_coil(16.0), {"hips": Vector3(0, -0.20, 0), "leg_l": [Vector3(0.14, -0.66, 0.74), Vector3(0.06, -0.80, -0.60), 4.0], "leg_r": [Vector3(-0.14, -0.72, 0.68), Vector3(-0.06, -0.74, -0.66), 8.0]})],
		[0.12, _with(_hover(), {"pelvis": Vector3(-10, 0, 0), "arm_l": [Vector3(0.30, -0.94, -0.12), Vector3(0.22, -0.97, -0.02), Vector3(0.05, -0.99, 0.0), Vector3(0.80, -0.10, 0.58)], "arm_r": [Vector3(-0.30, -0.94, -0.12), Vector3(-0.22, -0.97, -0.02), Vector3(-0.05, -0.99, 0.0), Vector3(-0.80, -0.10, 0.58)], "leg_l": [Vector3(0.05, -0.99, 0.0), Vector3(0.03, -0.99, -0.06), 62.0], "leg_r": [Vector3(-0.06, -0.96, 0.26), Vector3(-0.03, -0.88, -0.46), 56.0], "Head": Vector3(-14, 0, 0)})], [0.42, hover]])
	_loop(skeleton, prefix, "petrel_glide", 1.6, _glide(), breath + [["arm_l", 0, Vector3(0, 0, 6), 1, 0.0], ["arm_r", 0, Vector3(0, 0, 6), 1, 0.0], ["pelvis", 0, Vector3(0, 0, 4), 1, 0.1]])
	_clip(skeleton, prefix, "petrel_glide_in", false, [[0.0, _with(_drift_f(), {})], [0.14, _with(_glide(), {"pelvis": Vector3(-12, 0, 0), "arm_l": [Vector3(0.84, 0.10, 0.52), Vector3(0.62, 0.30, 0.72), Vector3(0.0, -0.80, 0.60), Vector3(0.55, 0.50, 0.66)], "arm_r": [Vector3(-0.84, 0.10, 0.52), Vector3(-0.62, 0.30, 0.72), Vector3(0.0, -0.80, 0.60), Vector3(-0.55, 0.50, 0.66)]})], [0.42, _glide()]])

	# Weapons. Pulses and the salvo are worn on the upper body only.
	var shot: Array = [[0.0, _pulse(0.0)], [0.035, _pulse(1.0)], [0.10, _pulse(0.55)], [0.24, _pulse(0.0)], [0.44, _pulse(0.0)]]
	_clip(skeleton, prefix, "petrel_pulse_r", false, shot)
	_clip(skeleton, prefix, "petrel_pulse_l", false, shot.map(func(key: Array) -> Array: return [key[0], mirrored(key[1])]))
	_clip(skeleton, prefix, "petrel_salvo", false, [[0.0, _salvo(0.2)], [0.10, _salvo(1.25)], [0.20, _salvo(0.75)], [0.30, _salvo(1.1)], [0.42, _salvo(0.8)], [0.62, _salvo(0.1)]])
	for ground: bool in [false, true]:
		var coil: Dictionary = _coil(22.0)
		var deep: Dictionary = _coil(30.0)
		var burst: Dictionary = _burst()
		var rest: Dictionary = hover
		if ground:
			coil = _with(coil, _brace(0.20, 0.44))
			deep = _with(deep, _brace(0.27, 0.48))
			burst = _with(burst, _brace(0.12, 0.50))
			rest = _with(hover, {"leg_l": [Vector3(0.10, -0.99, 0.04), Vector3(0.05, -0.99, -0.06), 0.0], "leg_r": [Vector3(-0.10, -0.99, 0.02), Vector3(-0.05, -0.99, -0.08), 0.0], "hips": Vector3(0, -0.01, 0)})
		_clip(skeleton, prefix, "petrel_nova_ground" if ground else "petrel_nova_air", false, [[0.0, _with(rest, {})], [0.13, coil], [0.29, deep], [0.36, _with(burst, {"spine_03": Vector3(-22, 0, 0)})], [0.46, burst], [0.62, burst], [0.95, rest]])
	var ram: Dictionary = _ram()
	_clip(skeleton, prefix, "petrel_ram_in", false, [[0.0, _with(_cruise(), {})], [0.10, _with(_coil(50.0), {"leg_l": [Vector3(0.02, -0.97, 0.20), Vector3(0.0, -0.99, -0.06), 60.0], "leg_r": [Vector3(-0.02, -0.97, 0.20), Vector3(0.0, -0.99, -0.06), 60.0]})], [0.24, _with(_with(_boost(), legs), {"pelvis": Vector3(91, 0, 0), "spine_03": Vector3(-18, 0, 0)})], [0.34, _with(_boost(), legs)]])
	_loop(skeleton, prefix, "petrel_ram", 0.5, ram, [["spine_02", 0, Vector3(0.8, 0.8, 0), 3, 0.0], ["arm_l", 1, Vector3(1.2, 0, 1.0), 4, 0.1], ["arm_r", 1, Vector3(1.2, 0, 1.0), 4, 0.3]])
	_clip(skeleton, prefix, "petrel_ram_out", false, [[0.0, _with(_coil(60.0), {})], [0.14, _with(_burst(), {"pelvis": Vector3(-46, 0, 0)})], [0.34, _with(_drift_b(), {})], [0.62, hover]])
	_loop(skeleton, prefix, "petrel_unibeam", 0.6, _beam(), [["hips", 0, Vector3(0.006, 0.008, 0.006), 5, 0.0], ["spine_02", 0, Vector3(1.2, 1.0, 0), 4, 0.1], ["spine_03", 0, Vector3(1.0, 0, 1.0), 5, 0.4], ["arm_l", 1, Vector3(3, 2, 2), 4, 0.2], ["arm_r", 1, Vector3(3, 2, 2), 5, 0.6], ["leg_r", 1, Vector3(3, 0, 0), 2, 0.3]])
	_clip(skeleton, prefix, "petrel_unibeam_charge", false, [[0.0, hover], [0.30, _with(_coil(14.0), {"leg_l": [Vector3(0.18, -0.84, 0.50), Vector3(0.10, -0.86, -0.50), 30.0], "leg_r": [Vector3(-0.18, -0.92, 0.34), Vector3(-0.10, -0.82, -0.56), 34.0]})], [0.78, _with(_coil(24.0), {"leg_l": [Vector3(0.20, -0.78, 0.58), Vector3(0.10, -0.84, -0.54), 30.0], "leg_r": [Vector3(-0.20, -0.88, 0.42), Vector3(-0.10, -0.80, -0.58), 34.0]})], [1.0, _with(_coil(28.0), {"leg_l": [Vector3(0.20, -0.76, 0.60), Vector3(0.10, -0.84, -0.54), 30.0], "leg_r": [Vector3(-0.20, -0.86, 0.44), Vector3(-0.10, -0.80, -0.58), 34.0], "arm_l": [Vector3(0.42, -0.86, 0.20), Vector3(-0.46, 0.20, 0.86), Vector3(-0.62, 0.06, -0.78), Vector3(-0.46, 0.70, 0.54)], "arm_r": [Vector3(-0.42, -0.86, 0.20), Vector3(0.46, 0.20, 0.86), Vector3(0.62, 0.06, -0.78), Vector3(0.46, 0.70, 0.54)]})]])
	# On his feet the same, dug in.
	_loop(skeleton, prefix, "petrel_unibeam_ground", 0.6, _with(_beam(), _brace(0.15, 0.42)), [["hips", 0, Vector3(0.004, 0.006, 0.004), 5, 0.0], ["spine_02", 0, Vector3(1.2, 1.0, 0), 4, 0.1], ["spine_03", 0, Vector3(1.0, 0, 1.0), 5, 0.4], ["arm_l", 1, Vector3(3, 2, 2), 4, 0.2], ["arm_r", 1, Vector3(3, 2, 2), 5, 0.6]])
	_clip(skeleton, prefix, "petrel_unibeam_charge_ground", false, [[0.0, _with(hover, _brace(0.04, 0.30))], [0.32, _with(_coil(16.0), _brace(0.20, 0.42))], [0.78, _with(_coil(24.0), _brace(0.26, 0.44))], [1.0, _with(_coil(30.0), _brace(0.30, 0.46))]])
	# Arc Refocuser: the quick fan-out with a spring overshoot, the held turret pose, and the snapping fold back.
	var ref_hover: Dictionary = _refocuser_hover()
	var ref_stand: Dictionary = _refocuser_stand()
	var ref_flare: Dictionary = _with(_burst(), {
		"pelvis": Vector3(-10, 0, 0), "spine_02": Vector3(-18, 0, 0), "spine_03": Vector3(-16, 0, 0),
		"leg_l": [Vector3(0.22, -0.94, 0.22), Vector3(0.14, -0.92, -0.30), 44.0],
		"leg_r": [Vector3(-0.24, -0.96, 0.04), Vector3(-0.15, -0.90, -0.36), 50.0]})
	_clip(skeleton, prefix, "petrel_refocuser_deploy", false, [[0.0, hover],
		[0.07, _with(_coil(16.0), {"leg_l": [Vector3(0.18, -0.88, 0.44), Vector3(0.10, -0.86, -0.50), 32.0], "leg_r": [Vector3(-0.18, -0.90, 0.38), Vector3(-0.10, -0.84, -0.54), 36.0]})],
		[0.15, ref_flare], [0.25, ref_hover]])
	_clip(skeleton, prefix, "petrel_refocuser_deploy_ground", false, [[0.0, _stand()], [0.07, _with(_coil(18.0), _brace(0.20, 0.44))], [0.15, _with(ref_flare, _brace(0.10, 0.48))], [0.25, ref_stand]])
	_loop(skeleton, prefix, "petrel_refocuser_loop", 2.0, ref_hover, [
		["hips", 0, Vector3(0.0, 0.014, 0.0), 2, 0.0], ["spine_02", 0, Vector3(0.9, 0.8, 0), 2, 0.12], ["spine_03", 0, Vector3(0.7, 0.9, 0), 3, 0.35],
		["arm_l", 1, Vector3(1.8, 0, 1.4), 2, 0.2], ["arm_r", 1, Vector3(1.8, 0, -1.4), 2, 0.29], ["arm_l", 2, Vector3(2.6, 0, 1.0), 2, 0.5],
		["arm_r", 2, Vector3(2.6, 0, -1.0), 2, 0.55], ["leg_l", 1, Vector3(2.4, 0, 0.8), 2, 0.4], ["leg_r", 1, Vector3(2.2, 0, -0.8), 2, 0.52],
		["Head", 0, Vector3(0.8, 2.4, 0), 1, 0.0]])
	_loop(skeleton, prefix, "petrel_refocuser_loop_ground", 2.0, ref_stand, [
		["hips", 0, Vector3(0.0, 0.012, 0.0), 2, 0.0], ["spine_02", 0, Vector3(0.9, 0.7, 0), 2, 0.12], ["spine_03", 0, Vector3(0.7, 0.8, 0), 3, 0.35],
		["arm_l", 1, Vector3(1.6, 0, 1.2), 2, 0.2], ["arm_r", 1, Vector3(1.6, 0, -1.2), 2, 0.29], ["arm_l", 2, Vector3(2.2, 0, 1.0), 2, 0.5],
		["arm_r", 2, Vector3(2.2, 0, -1.0), 2, 0.55], ["leg_l", 1, Vector3(1.2, 0, 0), 2, 0.4], ["leg_r", 1, Vector3(1.2, 0, 0), 2, 0.52],
		["Head", 0, Vector3(0.6, 2.0, 0), 1, 0.0]])
	_clip(skeleton, prefix, "petrel_refocuser_out", false, [[0.0, ref_hover],
		[0.05, _with(_coil(10.0), {"leg_l": [Vector3(0.10, -0.98, 0.18), Vector3(0.06, -0.96, -0.24), 40.0], "leg_r": [Vector3(-0.12, -0.98, 0.04), Vector3(-0.07, -0.94, -0.20), 46.0]})],
		[0.20, hover]])
	_clip(skeleton, prefix, "petrel_refocuser_out_ground", false, [[0.0, ref_stand], [0.05, _with(_coil(10.0), _brace(0.16, 0.42))], [0.20, _stand()]])


## A pose that lives: each layer swings one part by a few degrees (or metres, for the hips) in its own time.
## Layer: [part, place in a limb, size, swings per loop, start 0..1].
static func _loop(skeleton: Skeleton3D, prefix: String, clip: String, seconds: float, base: Dictionary, layers: Array) -> void:
	var keys: Array = []
	var most: int = 1
	for layer: Array in layers:
		most = maxi(most, int(layer[3]))
	var count: int = maxi(LOOP_KEYS, most * 6)
	for k: int in count + 1:
		var t: float = float(k) / count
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


## Local rotations for every bone a pose speaks of. Turns are kept as what each bone does to the rest pose in model space.
static func _solve(skeleton: Skeleton3D, pose: Dictionary) -> Dictionary:
	var turn: Dictionary = {}
	var out: Dictionary = {}
	for bone: String in TORSO:
		if pose.has(bone):
			_put(skeleton, turn, out, bone, _above(skeleton, turn, bone) * Basis.from_euler((pose[bone] as Vector3) * (PI / 180.0)))
	for side: String in ["l", "r"]:
		var sign_x: float = 1.0 if side == "l" else -1.0
		if pose.has("arm_" + side):
			var limb: Array = pose["arm_" + side]
			var chest: Basis = _above(skeleton, turn, "clavicle_" + side)
			var rest_way: Vector3 = Vector3(sign_x, 0, 0)
			_put(skeleton, turn, out, "upperarm_" + side, chest * _arc(rest_way, limb[0]))
			var fore: Vector3 = (limb[1] as Vector3).normalized()
			var palm: Vector3 = (limb[2] as Vector3).normalized()
			var fingers: Vector3 = limb[3] as Vector3
			fingers = (fingers - palm * fingers.dot(palm)).normalized()
			var lower: Basis = _arc(rest_way, fore)
			# The forearm takes most of the twist, or the wrist would look broken.
			var has: Vector3 = lower * Vector3.DOWN
			var wants: Vector3 = palm - fore * palm.dot(fore)
			if wants.length() > 0.2:
				lower = Basis(fore, has.signed_angle_to(wants.normalized(), fore) * 0.6 * clampf(wants.length() * 1.4, 0.0, 1.0)) * lower
			_put(skeleton, turn, out, "lowerarm_" + side, chest * lower)
			var held: Basis = Basis(fingers, palm, fingers.cross(palm)) * Basis(rest_way, Vector3.DOWN, rest_way.cross(Vector3.DOWN)).inverse()
			_put(skeleton, turn, out, "hand_" + side, chest * held)
			var curl: float = float(pose.get("fist", 0.1))
			for finger: String in FINGERS:
				for joint: int in [1, 2, 3]:
					var bone: String = "%s_%02d_%s" % [finger, joint, side]
					if skeleton.find_bone(bone) >= 0:
						_put(skeleton, turn, out, bone, _above(skeleton, turn, bone) * Basis(Vector3.BACK, -sign_x * deg_to_rad(8.0 + 72.0 * curl)))
		if pose.has("leg_" + side):
			var limb: Array = pose["leg_" + side]
			var hips: Basis = _above(skeleton, turn, "thigh_" + side)
			_put(skeleton, turn, out, "thigh_" + side, hips * _arc(Vector3.DOWN, limb[0]))
			var shin: Basis = hips * _arc(Vector3.DOWN, limb[1])
			_put(skeleton, turn, out, "calf_" + side, shin)
			_put(skeleton, turn, out, "foot_" + side, shin * Basis(Vector3.RIGHT, deg_to_rad(float(limb[2]))))
	return out


static func _arc(from: Vector3, to: Vector3) -> Basis:
	var way: Vector3 = to.normalized()
	return Basis(Quaternion(from, way)) if from.dot(way) > -0.999 else Basis(Vector3.UP, PI)


## The turn a bone inherits from the nearest bone above it that has one.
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

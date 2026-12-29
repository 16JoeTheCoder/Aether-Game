class_name HeroFlightModifier
extends SkeletonModifier3D

## Additive upper-body layer: twists spine/head into turns & flight aim, kicks firing arms back,
## and drives left or right arm reach onto swing lines.

var bank: float = 0.0
var lean: float = 0.0
var accel_pitch: float = 0.0
var recoil_l: float = 0.0
var recoil_r: float = 0.0
var aim_yaw: float = 0.0
var aim_pitch: float = 0.0
var aim_weight: float = 0.0
var aim_hand: int = 0  # -1 left, 0 both, 1 right

## World points left/right hands reach for (swing lines), or Vector3.INF.
var grip: Vector3 = Vector3.INF
var grip_l: Vector3 = Vector3.INF

var _spine: int = -1
var _spine2: int = -1
var _chest: int = -1
var _head: int = -1
var _arm_l: int = -1
var _elbow_l: int = -1
var _hand_l: int = -1
var _arm_r: int = -1
var _elbow_r: int = -1
var _hand_r: int = -1


func _ready() -> void:
	var skeleton: Skeleton3D = get_skeleton()
	if skeleton == null:
		return
	_spine = skeleton.find_bone("spine_01")
	_spine2 = skeleton.find_bone("spine_02")
	_chest = skeleton.find_bone("spine_03")
	_head = skeleton.find_bone("Head")
	_arm_l = skeleton.find_bone("upperarm_l")
	_elbow_l = skeleton.find_bone("lowerarm_l")
	_hand_l = skeleton.find_bone("hand_l")
	_arm_r = skeleton.find_bone("upperarm_r")
	_elbow_r = skeleton.find_bone("lowerarm_r")
	_hand_r = skeleton.find_bone("hand_r")


func _process_modification_with_delta(delta: float) -> void:
	var skeleton: Skeleton3D = get_skeleton()
	if skeleton == null:
		return
	var total_lean: float = lean + accel_pitch * 0.45
	_turn(skeleton, _spine, Vector3(total_lean * 0.45, 0.0, bank * 0.35))
	_turn(skeleton, _spine2, Vector3(total_lean * 0.25 + aim_pitch * aim_weight * 0.25, aim_yaw * aim_weight * 0.35, bank * 0.15))
	_turn(skeleton, _chest, Vector3(total_lean * 0.3 + aim_pitch * aim_weight * 0.35, bank * 0.22 + aim_yaw * aim_weight * 0.45, bank * 0.2))
	_turn(skeleton, _head, Vector3(-total_lean * 0.45 + aim_pitch * aim_weight * 0.4, aim_yaw * aim_weight * 0.3, -bank * 0.25))
	if aim_weight > 0.02:
		var arm_pitch: float = clampf(aim_pitch, -0.9, 0.9) * aim_weight
		var arm_yaw: float = clampf(aim_yaw, -0.9, 0.9) * aim_weight
		if aim_hand <= 0:
			_turn(skeleton, _arm_l, Vector3(arm_pitch * 0.6 - recoil_l * 0.42, arm_yaw * 0.35, 0.0))
		else:
			_turn(skeleton, _arm_l, Vector3(-recoil_l * 0.4, 0.0, 0.0))
		if aim_hand >= 0:
			_turn(skeleton, _arm_r, Vector3(arm_pitch * 0.6 - recoil_r * 0.42, arm_yaw * 0.35, 0.0))
		else:
			_turn(skeleton, _arm_r, Vector3(-recoil_r * 0.4, 0.0, 0.0))
	else:
		_turn(skeleton, _arm_l, Vector3(-recoil_l * 0.4, 0.0, 0.0))
		_turn(skeleton, _arm_r, Vector3(-recoil_r * 0.4, 0.0, 0.0))
	if grip != Vector3.INF and _hand_r >= 0 and _arm_r >= 0 and _elbow_r >= 0:
		var at_r: Vector3 = skeleton.global_transform.affine_inverse() * grip
		_point(skeleton, _arm_r, _elbow_r, at_r)
		_point(skeleton, _elbow_r, _hand_r, at_r)
	if grip_l != Vector3.INF and _hand_l >= 0 and _arm_l >= 0 and _elbow_l >= 0:
		var at_l: Vector3 = skeleton.global_transform.affine_inverse() * grip_l
		_point(skeleton, _arm_l, _elbow_l, at_l)
		_point(skeleton, _elbow_l, _hand_l, at_l)
	recoil_l = move_toward(recoil_l, 0.0, delta * 6.0)
	recoil_r = move_toward(recoil_r, 0.0, delta * 6.0)


## Swings a bone so that its child lies on the way to `at`.
func _point(skeleton: Skeleton3D, bone: int, child: int, at: Vector3) -> void:
	var pose: Transform3D = skeleton.get_bone_global_pose(bone)
	var now: Vector3 = (skeleton.get_bone_global_pose(child).origin - pose.origin).normalized()
	var wanted: Vector3 = (at - pose.origin).normalized()
	if now.length_squared() > 0.001 and wanted.length_squared() > 0.001 and now.dot(wanted) > -0.999:
		pose.basis = Basis(Quaternion(now, wanted)) * pose.basis
		skeleton.set_bone_global_pose(bone, pose)


## Rotates a bone in skeleton space, so the axes mean the same thing on every bone.
func _turn(skeleton: Skeleton3D, bone: int, angles: Vector3) -> void:
	if bone < 0 or angles.length_squared() < 0.000001:
		return
	var pose: Transform3D = skeleton.get_bone_global_pose(bone)
	pose.basis = Basis.from_euler(angles) * pose.basis
	skeleton.set_bone_global_pose(bone, pose)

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
## An arm that shoots lies exactly along `point_way` (world), whatever the body does; recoil drives the elbow back.
var point_left: bool = false
var point_right: bool = false
var point_way: Vector3 = Vector3.ZERO
var _point_weight_l: float = 0.0
var _point_weight_r: float = 0.0
## Where the face turns (world), as far as a neck goes. Zero: wherever the clip looks.
var look_way: Vector3 = Vector3.ZERO
var look_weight: float = 0.0
## How far the loose ends hang behind a change of speed (world, about 0..1): legs most, arms less.
var drag: Vector3 = Vector3.ZERO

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
var _neck: int = -1
var _legs: Array[int] = []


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
	_neck = skeleton.find_bone("neck_01")
	for bone: String in ["thigh_l", "calf_l", "foot_l", "thigh_r", "calf_r", "foot_r"]:
		_legs.append(skeleton.find_bone(bone))


func _process_modification_with_delta(delta: float) -> void:
	var skeleton: Skeleton3D = get_skeleton()
	if skeleton == null:
		return
	if drag.length_squared() > 0.0001:
		_hang_back(skeleton)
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
	if look_weight > 0.01 and look_way.length_squared() > 0.1:
		_look(skeleton)
	_point_weight_l = _aim_arm(skeleton, delta, point_left, _point_weight_l, _arm_l, _elbow_l, _hand_l, recoil_l)
	_point_weight_r = _aim_arm(skeleton, delta, point_right, _point_weight_r, _arm_r, _elbow_r, _hand_r, recoil_r)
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


## The first shot snaps the arm up: a tap must leave the palm at once.
func snap_point(right: bool) -> void:
	if right:
		_point_weight_r = 1.0
	else:
		_point_weight_l = 1.0


func _aim_arm(skeleton: Skeleton3D, delta: float, wanted: bool, weight: float, arm: int, elbow: int, hand: int, recoil: float) -> float:
	weight = move_toward(weight, 1.0 if wanted else 0.0, delta * (16.0 if wanted else 7.0))
	if weight <= 0.0 or point_way.length_squared() < 0.1 or arm < 0 or elbow < 0 or hand < 0:
		return weight
	var way: Vector3 = (skeleton.global_basis.inverse() * point_way).normalized()
	var upper: Vector3 = way
	var fore: Vector3 = way
	if recoil > 0.0:
		var side: Vector3 = way.cross(Vector3.UP if absf(way.y) < 0.95 else Vector3.BACK).normalized()
		upper = way.rotated(side, -0.95 * recoil)
		fore = way.rotated(side, 0.11 * recoil)
	_point(skeleton, arm, elbow, skeleton.get_bone_global_pose(arm).origin + upper, weight)
	_point(skeleton, elbow, hand, skeleton.get_bone_global_pose(elbow).origin + fore, weight)
	return weight


func _hang_back(skeleton: Skeleton3D) -> void:
	var lag: Vector3 = skeleton.global_basis.orthonormalized().inverse() * drag
	for side: int in 2:
		for joint: int in 2:
			var bone: int = _legs[side * 3 + joint]
			var child: int = _legs[side * 3 + joint + 1]
			if bone >= 0 and child >= 0:
				_trail(skeleton, bone, child, lag * (0.55 if joint == 0 else 0.5))
	if _arm_l >= 0 and _elbow_l >= 0 and not point_left:
		_trail(skeleton, _arm_l, _elbow_l, lag * 0.3)
	if _arm_r >= 0 and _elbow_r >= 0 and not point_right:
		_trail(skeleton, _arm_r, _elbow_r, lag * 0.3)


func _trail(skeleton: Skeleton3D, bone: int, child: int, lag: Vector3) -> void:
	var from: Vector3 = skeleton.get_bone_global_pose(bone).origin
	var way: Vector3 = (skeleton.get_bone_global_pose(child).origin - from).normalized()
	_point(skeleton, bone, child, from + way + lag)


## Neck first, then head, each only part of the way, so nothing ever turns like an owl.
func _look(skeleton: Skeleton3D) -> void:
	var way: Vector3 = (skeleton.global_basis.inverse() * look_way).normalized()
	for step: Array in [[_neck, 0.35, 0.5], [_head, 0.8, 0.85]]:
		var bone: int = step[0]
		if bone < 0:
			continue
		var pose: Transform3D = skeleton.get_bone_global_pose(bone)
		var face: Vector3 = (pose.basis * (skeleton.get_bone_global_rest(bone).basis.inverse() * Vector3.BACK)).normalized()
		var angle: float = face.angle_to(way)
		if angle < 0.01 or angle > 3.0:
			continue
		var turn: float = minf(angle * float(step[1]), float(step[2])) * look_weight
		pose.basis = Basis(face.cross(way).normalized(), turn) * pose.basis
		skeleton.set_bone_global_pose(bone, pose)


## Swings a bone so that its child lies on the way to `at`.
func _point(skeleton: Skeleton3D, bone: int, child: int, at: Vector3, weight: float = 1.0) -> void:
	var pose: Transform3D = skeleton.get_bone_global_pose(bone)
	var now: Vector3 = (skeleton.get_bone_global_pose(child).origin - pose.origin).normalized()
	var wanted: Vector3 = (at - pose.origin).normalized()
	if now.length_squared() > 0.001 and wanted.length_squared() > 0.001 and now.dot(wanted) > -0.999:
		pose.basis = Basis(Quaternion.IDENTITY.slerp(Quaternion(now, wanted), weight)) * pose.basis
		skeleton.set_bone_global_pose(bone, pose)


## Rotates a bone in skeleton space, so the axes mean the same thing on every bone.
func _turn(skeleton: Skeleton3D, bone: int, angles: Vector3) -> void:
	if bone < 0 or angles.length_squared() < 0.000001:
		return
	var pose: Transform3D = skeleton.get_bone_global_pose(bone)
	pose.basis = Basis.from_euler(angles) * pose.basis
	skeleton.set_bone_global_pose(bone, pose)

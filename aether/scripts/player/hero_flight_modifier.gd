class_name HeroFlightModifier
extends SkeletonModifier3D

## Additive upper-body layer: twists the spine into turns and kicks the firing arm back.

var bank: float = 0.0
var lean: float = 0.0
var recoil_l: float = 0.0
var recoil_r: float = 0.0

## World point the right hand reaches for, or INF.
var grip: Vector3 = Vector3.INF

var _spine: int = -1
var _elbow: int = -1
var _hand: int = -1
var _chest: int = -1
var _arm_l: int = -1
var _arm_r: int = -1


func _ready() -> void:
	var skeleton: Skeleton3D = get_skeleton()
	if skeleton == null:
		return
	_spine = skeleton.find_bone("spine_01")
	_chest = skeleton.find_bone("spine_03")
	_arm_l = skeleton.find_bone("upperarm_l")
	_arm_r = skeleton.find_bone("upperarm_r")
	_elbow = skeleton.find_bone("lowerarm_r")
	_hand = skeleton.find_bone("hand_r")


func _process_modification_with_delta(delta: float) -> void:
	var skeleton: Skeleton3D = get_skeleton()
	if skeleton == null:
		return
	_turn(skeleton, _spine, Vector3(lean * 0.5, 0, bank * 0.35))
	_turn(skeleton, _chest, Vector3(lean * 0.5, bank * 0.25, bank * 0.2))
	_turn(skeleton, _arm_l, Vector3(-recoil_l * 0.4, 0, 0))
	_turn(skeleton, _arm_r, Vector3(-recoil_r * 0.4, 0, 0))
	if grip != Vector3.INF and _hand >= 0:
		var at: Vector3 = skeleton.global_transform.affine_inverse() * grip
		_point(skeleton, _arm_r, _elbow, at)
		_point(skeleton, _elbow, _hand, at)
	recoil_l = move_toward(recoil_l, 0.0, delta * 6.0)
	recoil_r = move_toward(recoil_r, 0.0, delta * 6.0)


## Swings a bone so that its child lies on the way to `at`.
func _point(skeleton: Skeleton3D, bone: int, child: int, at: Vector3) -> void:
	var pose: Transform3D = skeleton.get_bone_global_pose(bone)
	var now: Vector3 = (skeleton.get_bone_global_pose(child).origin - pose.origin).normalized()
	var wanted: Vector3 = (at - pose.origin).normalized()
	if now.dot(wanted) > -0.999:
		pose.basis = Basis(Quaternion(now, wanted)) * pose.basis
		skeleton.set_bone_global_pose(bone, pose)


## Rotates a bone in skeleton space, so the axes mean the same thing on every bone.
func _turn(skeleton: Skeleton3D, bone: int, angles: Vector3) -> void:
	if bone < 0 or angles.length_squared() < 0.000001:
		return
	var pose: Transform3D = skeleton.get_bone_global_pose(bone)
	pose.basis = Basis.from_euler(angles) * pose.basis
	skeleton.set_bone_global_pose(bone, pose)

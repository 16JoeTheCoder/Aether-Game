class_name HeroFeet
extends SkeletonModifier3D

## Keeps the feet on the ground: on slopes and steps each leg bends to where the ground really is, and a landing presses
## the hips down between planted feet, deeper the harder the fall.

const REACH_M: float = 0.55
const LEGS: Array[Array] = [["thigh_l", "calf_l", "foot_l"], ["thigh_r", "calf_r", "foot_r"]]

var body: CharacterBody3D
## 1 standing, 0 in the air or sprinting.
var weight: float = 0.0

var _bones: Array[PackedInt32Array] = []
var _pelvis: int = -1
var _lift: PackedFloat32Array = [0.0, 0.0]
var _tilt: Array[Vector3] = [Vector3.UP, Vector3.UP]
var _dip: float = 0.0
var _dip_speed: float = 0.0


func _ready() -> void:
	var skeleton: Skeleton3D = get_skeleton()
	_pelvis = skeleton.find_bone("pelvis")
	for leg: Array in LEGS:
		_bones.append(PackedInt32Array(leg.map(func(bone: String) -> int: return skeleton.find_bone(bone))))


## `fall_speed` in metres a second.
func land(fall_speed: float) -> void:
	_dip_speed = -clampf(fall_speed * 0.16, 0.0, 4.2)


func _process_modification_with_delta(delta: float) -> void:
	var skeleton: Skeleton3D = get_skeleton()
	if skeleton == null or _pelvis < 0 or body == null:
		return
	# A spring that is almost, but not quite, without bounce: weight, not rubber.
	_dip_speed += (-_dip * 170.0 - _dip_speed * 21.0) * delta
	_dip = clampf(_dip + _dip_speed * delta, -0.42, 0.04)
	if weight < 0.01 and absf(_dip) < 0.004:
		_lift.fill(0.0)
		return
	var to_world: Transform3D = skeleton.global_transform
	var to_bones: Transform3D = to_world.affine_inverse()
	var floor_y: float = body.global_position.y
	var feet: Array[Transform3D] = []
	for i: int in 2:
		var foot: Transform3D = skeleton.get_bone_global_pose(_bones[i][2])
		feet.append(foot)
		var goal: float = 0.0
		var normal: Vector3 = Vector3.UP
		if weight > 0.01:
			var at: Vector3 = to_world * foot.origin
			var ray: PhysicsRayQueryParameters3D = PhysicsRayQueryParameters3D.create(Vector3(at.x, floor_y + REACH_M, at.z), Vector3(at.x, floor_y - REACH_M, at.z), 3, [body.get_rid()])
			var hit: Dictionary = body.get_world_3d().direct_space_state.intersect_ray(ray)
			if not hit.is_empty() and (hit["normal"] as Vector3).y > 0.6:
				goal = (hit["position"] as Vector3).y - floor_y
				normal = hit["normal"]
		_lift[i] = lerpf(_lift[i], goal * weight, 1.0 - exp(-14.0 * delta))
		_tilt[i] = _tilt[i].lerp(normal, 1.0 - exp(-14.0 * delta)).normalized()
	var drop: float = minf(0.0, minf(_lift[0], _lift[1])) + _dip
	var hips: Transform3D = skeleton.get_bone_global_pose(_pelvis)
	hips.origin += to_bones.basis * Vector3(0.0, drop, 0.0)
	skeleton.set_bone_global_pose(_pelvis, hips)
	for i: int in 2:
		var goal: Transform3D = feet[i]
		goal.origin += to_bones.basis * Vector3(0.0, _lift[i], 0.0)
		var lean: Quaternion = Quaternion.IDENTITY.slerp(Quaternion(Vector3.UP, _tilt[i]), weight)
		goal.basis = to_bones.basis.orthonormalized() * Basis(lean) * to_world.basis.orthonormalized() * goal.basis
		_bend(skeleton, _bones[i], goal)


## Two bones, one goal: sets the knee from the distance, then swings the whole leg onto the goal.
func _bend(skeleton: Skeleton3D, leg: PackedInt32Array, goal: Transform3D) -> void:
	var hip: Transform3D = skeleton.get_bone_global_pose(leg[0])
	var knee: Transform3D = skeleton.get_bone_global_pose(leg[1])
	var ankle: Vector3 = skeleton.get_bone_global_pose(leg[2]).origin
	var upper: float = hip.origin.distance_to(knee.origin)
	var lower: float = knee.origin.distance_to(ankle)
	var reach: float = clampf(hip.origin.distance_to(goal.origin), absf(upper - lower) + 0.01, (upper + lower) * 0.999)
	var axis: Vector3 = (knee.origin - hip.origin).cross(ankle - knee.origin)
	if axis.length_squared() < 0.000001:
		axis = skeleton.global_basis.inverse() * body.global_basis.x
	axis = axis.normalized()
	var now: float = (knee.origin - hip.origin).angle_to(ankle - knee.origin)
	var wanted: float = PI - acos(clampf((upper * upper + lower * lower - reach * reach) / (2.0 * upper * lower), -1.0, 1.0))
	knee.basis = Basis(axis, wanted - now) * knee.basis
	skeleton.set_bone_global_pose(leg[1], knee)
	var way: Vector3 = (skeleton.get_bone_global_pose(leg[2]).origin - hip.origin).normalized()
	hip.basis = Basis(Quaternion(way, (goal.origin - hip.origin).normalized())) * hip.basis
	skeleton.set_bone_global_pose(leg[0], hip)
	var foot: Transform3D = skeleton.get_bone_global_pose(leg[2])
	foot.basis = goal.basis
	skeleton.set_bone_global_pose(leg[2], foot)

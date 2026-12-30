class_name HeroFeet
extends SkeletonModifier3D

## Keeps the feet on the ground: on slopes and steps each leg bends to where the ground really is, and a landing presses
## the hips down between planted feet, deeper the harder the fall.

const REACH_M: float = 0.55
const LEGS: Array[Array] = [["thigh_l", "calf_l", "foot_l"], ["thigh_r", "calf_r", "foot_r"]]

var body: CharacterBody3D
## True while the hero walks or runs: every foot that comes down makes a step.
var stepping: bool = false
## 1 standing, 0 in the air or sprinting.
var weight: float = 0.0

var _bones: Array[PackedInt32Array] = []
var _pelvis: int = -1
var _lift: PackedFloat32Array = [0.0, 0.0]
var _tilt: Array[Vector3] = [Vector3.UP, Vector3.UP]
var _dip: float = 0.0
var _down: Array[bool] = [true, true]
var _dip_speed: float = 0.0
var _slope_normal: Vector3 = Vector3.UP
var _slope_deg: float = 0.0


func get_slope_normal() -> Vector3:
	return _slope_normal


func get_slope_angle_deg() -> float:
	return _slope_deg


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
	if stepping:
		_listen(skeleton)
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
	var avg_normal: Vector3 = Vector3.ZERO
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
		avg_normal += normal
		_lift[i] = lerpf(_lift[i], goal * weight, 1.0 - exp(-14.0 * delta))
		_tilt[i] = _tilt[i].lerp(normal, 1.0 - exp(-14.0 * delta)).normalized()
	_slope_normal = (avg_normal * 0.5).normalized() if avg_normal.length_squared() > 0.01 else Vector3.UP
	_slope_deg = rad_to_deg(_slope_normal.angle_to(Vector3.UP)) if weight > 0.05 else 0.0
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


## A step sounds when the ankle comes down past a hand's width above the ground.
func _listen(skeleton: Skeleton3D) -> void:
	for i: int in 2:
		var foot: Vector3 = skeleton.global_transform * skeleton.get_bone_global_pose(_bones[i][2]).origin
		var height: float = foot.y - body.global_position.y
		if height > 0.2:
			_down[i] = false
		elif height < 0.15 and not _down[i]:
			_down[i] = true
			var speed: float = Vector2(body.velocity.x, body.velocity.z).length()
			AudioMixer.footstep(foot, ground_at(foot), 0.4, clampf(speed * 0.5 - 3.0, -3.0, 3.0))


## What lies underfoot: water and built floors first, then the region.
func ground_at(at: Vector3) -> String:
	var world: WorldGenerator = body.get_tree().get_first_node_in_group("world_generator") as WorldGenerator
	if world == null:
		return "stone"
	if world.is_in_water(at):
		return "water"
	if at.y > world.get_terrain_height_at(at) + 0.6:
		return "wood"
	return ["stone", "grass", "gravel", "snow", "gravel"][world.get_biome_at(at)]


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

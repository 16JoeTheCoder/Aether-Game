class_name SkeinSail
extends MeshInstance3D

## The Glide Weave: silk let out between wrist, flank and ankle, and a smaller sheet between the legs. It is laid over
## the skeleton every drawn frame, so it follows any pose, and it is gone the moment it is folded.

const SHADER: String = "res://assets/shaders/skein_sail.gdshader"
const ACROSS: int = 6
const ALONG: int = 7

var _open: float = 0.0
var _wanted: bool = false
var _speed: float = 0.0
var _skeleton: Skeleton3D
var _bones: Dictionary = {}
var _sheet: ArrayMesh = ArrayMesh.new()
var _points: PackedVector3Array = PackedVector3Array()
var _normals: PackedVector3Array = PackedVector3Array()
var _uvs: PackedVector2Array = PackedVector2Array()
var _index: PackedInt32Array = PackedInt32Array()


func _ready() -> void:
	_skeleton = get_parent() as Skeleton3D
	for bone: String in ["upperarm_l", "upperarm_r", "hand_l", "hand_r", "thigh_l", "thigh_r", "foot_l", "foot_r", "spine_02", "pelvis"]:
		_bones[bone] = _skeleton.find_bone(bone)
	mesh = _sheet
	var silk: ShaderMaterial = ShaderMaterial.new()
	silk.shader = load(SHADER) as Shader
	material_override = silk
	custom_aabb = AABB(Vector3(-3, -3, -3), Vector3(6, 6, 6))
	physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	visible = false


func set_open(wanted: bool, speed: float, delta: float) -> void:
	_wanted = wanted
	_speed = lerpf(_speed, speed, 1.0 - exp(-5.0 * delta))


func is_out() -> bool:
	return _open > 0.02


func _process(delta: float) -> void:
	_open = move_toward(_open, 1.0 if _wanted else 0.0, delta * (7.0 if _wanted else 9.0))
	visible = _open > 0.02
	if not visible:
		return
	_points.clear()
	_normals.clear()
	_uvs.clear()
	_index.clear()
	var hips: Vector3 = _at("pelvis").origin
	var chest: Vector3 = _at("spine_02").origin
	# Away from the belly, whatever the rig's own axes are.
	var front: Vector3 = (_at("foot_l").origin + _at("foot_r").origin) * 0.5 - hips
	var back: Vector3 = front.cross(_at("upperarm_l").origin - _at("upperarm_r").origin).normalized()
	for side: String in ["l", "r"]:
		_wing(_at("upperarm_" + side).origin, _at("hand_" + side).origin, _at("thigh_" + side).origin.lerp(chest, 0.1), _at("foot_" + side).origin, back)
	_tail(_at("thigh_l").origin, _at("thigh_r").origin, _at("foot_l").origin, _at("foot_r").origin, back)
	var arrays: Array = []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = _points
	arrays[Mesh.ARRAY_NORMAL] = _normals
	arrays[Mesh.ARRAY_TEX_UV] = _uvs
	arrays[Mesh.ARRAY_INDEX] = _index
	_sheet.clear_surfaces()
	_sheet.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)


func _at(bone: String) -> Transform3D:
	return _skeleton.get_bone_global_pose(int(_bones[bone]))


func _wing(shoulder: Vector3, hand: Vector3, hip: Vector3, foot: Vector3, back: Vector3) -> void:
	_sheet_between(func(v: float) -> Vector3:
		return shoulder.lerp(hip, v / 0.55) if v < 0.55 else hip.lerp(foot, (v - 0.55) / 0.45 * 0.8)
	, func(v: float) -> Vector3:
		var edge: Vector3 = hand.lerp(foot.lerp(hip, 0.2), v)
		# The free edge is cut in a curve, like a sail.
		return edge.lerp(hip, 0.34 * sin(v * PI))
	, back, 0.2)


func _tail(hip_l: Vector3, hip_r: Vector3, foot_l: Vector3, foot_r: Vector3, back: Vector3) -> void:
	_sheet_between(func(v: float) -> Vector3:
		return hip_l.lerp(foot_l, v * 0.85)
	, func(v: float) -> Vector3:
		return hip_r.lerp(foot_r, v * 0.85)
	, back, 0.07)


func _sheet_between(inner: Callable, outer: Callable, back: Vector3, belly: float) -> void:
	var first: int = _points.size()
	var t: float = Time.get_ticks_msec() * 0.001
	var wind: float = clampf(_speed / 34.0, 0.35, 1.3)
	for j: int in ALONG + 1:
		var v: float = float(j) / ALONG
		var from: Vector3 = inner.call(v)
		var to: Vector3 = outer.call(v)
		for i: int in ACROSS + 1:
			var u: float = float(i) / ACROSS
			var flutter: float = sin(t * (15.0 + wind * 9.0) + v * 7.0 + u * 3.0) * 0.016 * v * wind
			_points.append(from.lerp(to, u * _open) + back * (sin(u * PI) * sin((0.15 + v * 0.75) * PI) * belly * wind + flutter * sin(u * PI)) * _open)
			_uvs.append(Vector2(u, v))
	var wide: int = ACROSS + 1
	for j: int in ALONG + 1:
		for i: int in wide:
			var along_u: Vector3 = _points[first + j * wide + mini(i + 1, ACROSS)] - _points[first + j * wide + maxi(i - 1, 0)]
			var along_v: Vector3 = _points[first + mini(j + 1, ALONG) * wide + i] - _points[first + maxi(j - 1, 0) * wide + i]
			var n: Vector3 = along_u.cross(along_v).normalized()
			_normals.append(n if n.dot(back) > 0.0 else -n)
			if i < ACROSS and j < ALONG:
				var a: int = first + j * wide + i
				_index.append_array([a, a + 1, a + wide, a + 1, a + wide + 1, a + wide])

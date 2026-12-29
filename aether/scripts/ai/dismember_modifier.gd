class_name DismemberModifier
extends SkeletonModifier3D

## Runs after AnimationPlayer evaluation to scale severed bone chains (and IK paw bones) down to
## shrink_scale so glTF scale tracks (value 1) never pop severed limbs back into view.
## Stump caps are attached to the surviving parent bone via BoneAttachment3D.

const DEFAULT_SHRINK: Vector3 = Vector3(0.001, 0.001, 0.001)
const STUMP_COLOR: Color = Color(0.42, 0.06, 0.06)

var _severed_indices: Array[int] = []
var _shrink_scale: Vector3 = DEFAULT_SHRINK
var _stumps: Array[BoneAttachment3D] = []


func set_shrink_scale(s: float) -> void:
	var v: float = maxf(0.0001, s)
	_shrink_scale = Vector3(v, v, v)


func sever_bone(bone_name: String) -> bool:
	var skel: Skeleton3D = get_skeleton()
	if skel == null:
		return false
	var idx: int = skel.find_bone(bone_name)
	if idx < 0:
		return false
	if not _severed_indices.has(idx):
		_severed_indices.append(idx)
	active = true
	return true


func sever_bones(bone_names: Array) -> int:
	var count: int = 0
	for item: Variant in bone_names:
		if sever_bone(str(item)):
			count += 1
	return count


func get_severed_count() -> int:
	return _severed_indices.size()


func is_bone_severed(bone_name: String) -> bool:
	var skel: Skeleton3D = get_skeleton()
	if skel == null:
		return false
	var idx: int = skel.find_bone(bone_name)
	return idx >= 0 and _severed_indices.has(idx)


## Attaches a small rounded gore stump cap to the surviving parent bone so the cut closes cleanly.
func attach_stump_cap(parent_bone_name: String, cap_radius: Vector3, local_offset: Vector3 = Vector3.ZERO, color: Color = STUMP_COLOR) -> BoneAttachment3D:
	var skel: Skeleton3D = get_skeleton()
	if skel == null or skel.find_bone(parent_bone_name) < 0:
		return null
	var attach: BoneAttachment3D = BoneAttachment3D.new()
	attach.bone_name = parent_bone_name
	skel.add_child(attach)
	var mesh_inst: MeshInstance3D = MeshInstance3D.new()
	var cap: SphereMesh = SphereMesh.new()
	cap.radial_segments = 8
	cap.rings = 4
	cap.radius = 0.5
	cap.height = 1.0
	mesh_inst.mesh = cap
	mesh_inst.scale = Vector3(
		maxf(0.04, cap_radius.x),
		maxf(0.04, cap_radius.y),
		maxf(0.04, cap_radius.z)
	)
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = 0.55
	mat.metallic_specular = 0.35
	mesh_inst.material_override = mat
	mesh_inst.position = local_offset
	mesh_inst.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	attach.add_child(mesh_inst)
	_stumps.append(attach)
	return attach


func reset_all() -> void:
	_severed_indices.clear()
	for stump: BoneAttachment3D in _stumps:
		if is_instance_valid(stump):
			stump.queue_free()
	_stumps.clear()


func _process_modification() -> void:
	var skel: Skeleton3D = get_skeleton()
	if skel == null or _severed_indices.is_empty():
		return
	for idx: int in _severed_indices:
		if idx >= 0 and idx < skel.get_bone_count():
			skel.set_bone_pose_scale(idx, _shrink_scale)

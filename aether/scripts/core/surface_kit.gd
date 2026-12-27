class_name SurfaceKit
extends RefCounted

## Gives vertex-colored models the procedural detail shaders. Skinned meshes deform before the vertex shader runs,
## so their rest positions are baked into CUSTOM0 once per mesh and the detail sticks to the surface.

const HERO: String = "res://assets/shaders/hero_armor.gdshader"
const TITAN: String = "res://assets/shaders/titan_stone.gdshader"

static var _rest_meshes: Dictionary = {}
static var _prop_material: ShaderMaterial


static func has_vertex_color(mesh: Mesh) -> bool:
	return mesh is ArrayMesh and mesh.get_surface_count() > 0 and ((mesh as ArrayMesh).surface_get_format(0) & Mesh.ARRAY_FORMAT_COLOR) != 0


## Applies `shader_path` to every mesh below `root` and returns one material per mesh.
static func dress(root: Node3D, shader_path: String) -> Array[ShaderMaterial]:
	var out: Array[ShaderMaterial] = []
	if not ResourceLoader.exists(shader_path):
		return out
	var shader: Shader = load(shader_path) as Shader
	for found: Node in root.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = found as MeshInstance3D
		if not has_vertex_color(mi.mesh):
			continue
		var mat: ShaderMaterial = ShaderMaterial.new()
		mat.shader = shader
		if mi.skin != null:
			mi.mesh = with_rest_positions(mi.mesh as ArrayMesh)
			mat.set_shader_parameter("use_rest", true)
		mi.material_override = mat
		out.append(mat)
	return out


## Static custom props share one armour material, so turrets and pods look like they came from the same yard.
static func dress_prop(root: Node3D) -> void:
	if not ResourceLoader.exists(HERO):
		return
	if _prop_material == null:
		_prop_material = ShaderMaterial.new()
		_prop_material.shader = load(HERO) as Shader
		_prop_material.set_shader_parameter("recolor", false)
		_prop_material.set_shader_parameter("damage_wear", 0.22)
	for found: Node in root.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = found as MeshInstance3D
		if has_vertex_color(mi.mesh) and mi.skin == null:
			mi.material_override = _prop_material


static func with_rest_positions(mesh: ArrayMesh) -> ArrayMesh:
	if _rest_meshes.has(mesh):
		return _rest_meshes[mesh] as ArrayMesh
	var out: ArrayMesh = ArrayMesh.new()
	for s: int in mesh.get_surface_count():
		var arrays: Array = mesh.surface_get_arrays(s)
		var rest: PackedFloat32Array = (arrays[Mesh.ARRAY_VERTEX] as PackedVector3Array).to_byte_array().to_float32_array()
		arrays[Mesh.ARRAY_CUSTOM0] = rest
		var flags: int = Mesh.ARRAY_CUSTOM_RGB_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT
		if (mesh.surface_get_format(s) & Mesh.ARRAY_FLAG_USE_8_BONE_WEIGHTS) != 0:
			flags |= Mesh.ARRAY_FLAG_USE_8_BONE_WEIGHTS
		out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays, [], {}, flags)
		out.surface_set_material(s, mesh.surface_get_material(s))
	_rest_meshes[mesh] = out
	return out


static func release() -> void:
	_rest_meshes.clear()
	_prop_material = null

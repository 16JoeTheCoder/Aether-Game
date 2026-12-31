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


## Textured skin and dyed clothes keep their paint: the armour shader knows vertex colours only and would turn them white.
static func _has_own_paint(mi: MeshInstance3D) -> bool:
	var source: BaseMaterial3D = mi.mesh.surface_get_material(0) as BaseMaterial3D
	return mi.has_meta("worn") or (source != null and source.albedo_texture != null)


## Applies `shader_path` to every mesh below `root` and returns one material per mesh.
static func dress(root: Node3D, shader_path: String) -> Array[ShaderMaterial]:
	var out: Array[ShaderMaterial] = []
	if not ResourceLoader.exists(shader_path):
		return out
	var shader: Shader = load(shader_path) as Shader
	for found: Node in root.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = found as MeshInstance3D
		if not has_vertex_color(mi.mesh) or _has_own_paint(mi):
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
	_prop_material.set_shader_parameter("grit_amount", 1.0 if GritConfig.flag("grit_palette.enabled", false) else 0.0)
	for found: Node in root.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = found as MeshInstance3D
		if has_vertex_color(mi.mesh) and mi.skin == null:
			mi.material_override = _prop_material


## Clothes fitted to one of the pack bodies, moved onto the wearer's own skeleton and dyed.
static func wear(model: Node3D, gear: String, dye: Color) -> void:
	var path: String = "res://assets/models/raider_gear/%s_gear_lod0.glb" % gear
	var skeleton: Skeleton3D = model.find_child("Skeleton3D", true, false) as Skeleton3D
	if skeleton == null or not ResourceLoader.exists(path):
		return
	var set_of_gear: Node3D = Identity.model(path, Vector3.ONE, dye)
	for found: Node in set_of_gear.find_children("*", "MeshInstance3D", true, false):
		var piece: MeshInstance3D = found as MeshInstance3D
		piece.owner = null
		piece.reparent(skeleton, false)
		piece.skeleton = NodePath("..")
		piece.set_meta("worn", true)
		for s: int in piece.mesh.get_surface_count():
			var cloth: ShaderMaterial = piece.get_active_material(s) as ShaderMaterial
			if cloth != null:
				cloth = cloth.duplicate() as ShaderMaterial
				cloth.set_shader_parameter("tint", dye)
				piece.set_surface_override_material(s, cloth)
	set_of_gear.free()


## A dye that keeps the light and dark of the cloth and only shifts its hue.
static func dye_of(color: Color, depth: float = 1.35) -> Color:
	var top: float = maxf(maxf(color.r, color.g), maxf(color.b, 0.01))
	return (Color(color.r / top, color.g / top, color.b / top).lerp(Color.WHITE, 0.4) * depth)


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

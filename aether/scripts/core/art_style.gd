class_name ArtStyle
extends RefCounted

## Gives every borrowed model the house look (house_style.gdshaderinc). Each source material becomes one shared shader
## material, so a hundred crates still draw with one. Our own shaders (heroes, titans, terrain, buildings' masonry) stay.

const FOLDER: String = "res://assets/shaders/"

static var _made: Dictionary = {}
static var _shaders: Dictionary = {}


static func release() -> void:
	_made.clear()
	_shaders.clear()


## `lived_in`: windows and lanterns light up at night.
static func dress(root: Node, lived_in: bool = true) -> void:
	if NetManager.is_dedicated() or root == null:
		return
	for found: Node in root.find_children("*", "MeshInstance3D", true, false) + ([root] if root is MeshInstance3D else []):
		var mi: MeshInstance3D = found as MeshInstance3D
		if mi.mesh == null or mi.material_override != null:
			continue
		for s: int in mi.mesh.get_surface_count():
			var styled: Material = of(mi.get_active_material(s), mi.skin != null, lived_in)
			if styled != null:
				mi.set_surface_override_material(s, styled)


## For meshes drawn by the hundred: the look goes onto the mesh itself.
static func dress_mesh(mesh: Mesh) -> void:
	if mesh == null or NetManager.is_dedicated():
		return
	for s: int in mesh.get_surface_count():
		var styled: Material = of(mesh.surface_get_material(s), false, false)
		if styled != null:
			mesh.surface_set_material(s, styled)


## The house version of a material, or null when it should stay (ours already, see-through or unlit).
static func of(source: Material, moves: bool, lived_in: bool) -> ShaderMaterial:
	var base: BaseMaterial3D = source as BaseMaterial3D
	if base == null or base.shading_mode == BaseMaterial3D.SHADING_MODE_UNSHADED or base.transparency == BaseMaterial3D.TRANSPARENCY_ALPHA:
		return null
	var key: String = "%d/%s/%s" % [base.get_instance_id(), moves, lived_in]
	if _made.has(key):
		return _made[key]
	var leafy: bool = base.transparency != BaseMaterial3D.TRANSPARENCY_DISABLED
	var out: ShaderMaterial = ShaderMaterial.new()
	out.resource_name = base.resource_name
	out.shader = _shader("world_leaf" if leafy else ("world_lit_double" if base.cull_mode == BaseMaterial3D.CULL_DISABLED else "world_lit"))
	out.set_shader_parameter("tint", base.albedo_color)
	out.set_shader_parameter("vertex_paint", base.vertex_color_use_as_albedo)
	if base.albedo_texture != null:
		out.set_shader_parameter("paint", base.albedo_texture)
	if leafy:
		var bark: bool = base.resource_name.to_lower().contains("bark")
		out.set_shader_parameter("sway", 0.0 if bark else 1.0)
		out.set_shader_parameter("cut", clampf(base.alpha_scissor_threshold, 0.2, 0.6))
	else:
		out.set_shader_parameter("grain", 0.0 if moves else 1.0)
		out.set_shader_parameter("lamps", 1.0 if lived_in and not moves and base.vertex_color_use_as_albedo and base.albedo_texture == null else 0.0)
		if base.normal_enabled and base.normal_texture != null:
			out.set_shader_parameter("bumps", base.normal_texture)
			out.set_shader_parameter("bump_strength", minf(base.normal_scale, 0.35))
		if base.emission_enabled and (base.emission_texture != null or base.emission.get_luminance() > 0.02):
			out.set_shader_parameter("glow", base.emission)
			out.set_shader_parameter("glow_energy", minf(base.emission_energy_multiplier, 3.0))
			if base.emission_texture != null:
				out.set_shader_parameter("glow_map", base.emission_texture)
	# Kept with its source, whose id would otherwise be reused.
	out.set_meta("source", base)
	_made[key] = out
	return out


static func _shader(name: String) -> Shader:
	if not _shaders.has(name):
		_shaders[name] = load(FOLDER + name + ".gdshader")
	return _shaders[name] as Shader

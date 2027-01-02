extends Node3D
## Shared GLB preview renderer for the asset swarm.
## Renders a 2x2 turntable contact sheet (front, 3/4 hero, side, back) of one GLB without importing it.
##
## Usage (from repo root, needs a display; NOT --headless):
##   QC_GLB=assets/models/custom/world_slots/bench/bench_lod0.glb \
##   QC_OUT=_work/custom_assets/world_slots/bench.png \
##   gdq --path . --rendering-driver vulkan --resolution 1280x960 res://tools/asset-pipeline/qc_turntable.tscn
##
## Optional: QC_LABEL=bench prints in the console (no text overlay in the sheet).
## Cell order: top-left = front (-Z side), top-right = 3/4 hero, bottom-left = side (+X), bottom-right = back (+Z).

const CELL_W: int = 640
const CELL_H: int = 480
const FOV_DEG: float = 30.0

var _cam: Camera3D
var _vp: SubViewport
var _ground: MeshInstance3D
var _asset: Node3D


func _ready() -> void:
	var glb_path: String = OS.get_environment("QC_GLB")
	var out_path: String = OS.get_environment("QC_OUT")
	var label: String = OS.get_environment("QC_LABEL")
	if glb_path.is_empty() or out_path.is_empty():
		push_error("qc_turntable: set QC_GLB and QC_OUT")
		get_tree().quit(2)
		return
	if not FileAccess.file_exists(glb_path):
		push_error("qc_turntable: missing GLB %s" % glb_path)
		get_tree().quit(2)
		return

	_setup_world()
	_asset = _load_glb(glb_path)
	if _asset == null:
		get_tree().quit(3)
		return
	add_child(_asset)
	await get_tree().process_frame
	await get_tree().process_frame
	await get_tree().process_frame
	_harden_vertex_colors(_asset)

	var bounds: AABB = _global_bounds(_asset)
	if bounds.size.length() < 0.001:
		bounds = AABB(Vector3(-0.5, 0.0, -0.5), Vector3(1.0, 1.0, 1.0))
	_frame_ground(bounds)

	_vp = SubViewport.new()
	_vp.size = Vector2i(CELL_W, CELL_H)
	_vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	_vp.msaa_3d = Viewport.MSAA_2X
	_vp.transparent_bg = false
	add_child(_vp)
	_cam = Camera3D.new()
	# The project interpolates between physics ticks; a jump to the next view must not be smoothed.
	_cam.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	_cam.fov = FOV_DEG
	_cam.near = 0.03
	_cam.far = 400.0
	_vp.add_child(_cam)
	_cam.current = true

	var center: Vector3 = bounds.position + bounds.size * 0.5
	var radius: float = maxf(bounds.size.length() * 0.5, 0.05)
	var dist: float = radius / sin(deg_to_rad(FOV_DEG * 0.5)) * 1.12
	var views: Array[Vector3] = [
		Vector3(0.0, 0.16, -1.0),           # front: camera on -Z side (asset front faces -Z)
		Vector3(0.62, 0.34, -0.78),         # 3/4 hero
		Vector3(1.0, 0.14, 0.0),            # side (+X)
		Vector3(0.0, 0.16, 1.0),            # back (+Z)
	]
	var sheet: Image = Image.create(CELL_W * 2, CELL_H * 2, false, Image.FORMAT_RGBA8)
	for i: int in views.size():
		var dir: Vector3 = (views[i] as Vector3).normalized()
		var pos: Vector3 = center + dir * dist
		if pos.y < bounds.position.y + 0.12:
			pos.y = bounds.position.y + 0.12
		_cam.look_at_from_position(pos, center, Vector3.UP)
		await RenderingServer.frame_post_draw
		await RenderingServer.frame_post_draw
		var img: Image = _vp.get_texture().get_image()
		img.convert(Image.FORMAT_RGBA8)
		sheet.blit_rect(img, Rect2i(0, 0, CELL_W, CELL_H), Vector2i((i % 2) * CELL_W, (i / 2) * CELL_H))

	var abs_out: String = ProjectSettings.globalize_path(out_path) if out_path.begins_with("res://") else out_path
	DirAccess.make_dir_recursive_absolute(abs_out.get_base_dir())
	var err: int = sheet.save_png(abs_out)
	if err != OK:
		push_error("qc_turntable: could not save %s (err %d)" % [abs_out, err])
		get_tree().quit(4)
		return
	print("QC_TURNTABLE ok label=%s glb=%s out=%s size_m=%.2f,%.2f,%.2f min_y=%.3f" % [
		label, glb_path, abs_out, bounds.size.x, bounds.size.y, bounds.size.z, bounds.position.y
	])
	get_tree().quit(0)


func _setup_world() -> void:
	var env: Environment = Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.43, 0.45, 0.48)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.78, 0.80, 0.86)
	env.ambient_light_energy = 0.62
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.tonemap_white = 1.25
	env.ssao_enabled = false
	env.glow_enabled = false
	var we: WorldEnvironment = WorldEnvironment.new()
	we.environment = env
	add_child(we)

	var key: DirectionalLight3D = DirectionalLight3D.new()
	key.light_energy = 1.35
	key.light_color = Color(1.0, 0.96, 0.88)
	key.shadow_enabled = true
	key.directional_shadow_max_distance = 60.0
	key.rotation_degrees = Vector3(-48.0, 32.0, 0.0)
	add_child(key)

	var fill: DirectionalLight3D = DirectionalLight3D.new()
	fill.light_energy = 0.42
	fill.light_color = Color(0.78, 0.86, 1.0)
	fill.shadow_enabled = false
	fill.rotation_degrees = Vector3(-28.0, -145.0, 0.0)
	add_child(fill)


func _load_glb(path: String) -> Node3D:
	# Accept both res:// and filesystem paths.
	var fs_path: String = ProjectSettings.globalize_path(path) if path.begins_with("res://") else path
	var doc: GLTFDocument = GLTFDocument.new()
	var state: GLTFState = GLTFState.new()
	var err: int = doc.append_from_file(fs_path, state)
	if err != OK:
		push_error("qc_turntable: GLTFDocument failed on %s (err %d)" % [path, err])
		return null
	var node: Node = doc.generate_scene(state)
	if node == null or not (node is Node3D):
		push_error("qc_turntable: generate_scene failed on %s" % path)
		return null
	return node as Node3D


func _harden_vertex_colors(root: Node3D) -> void:
	for n: Node in root.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = n as MeshInstance3D
		if mi.mesh == null:
			continue
		for s: int in mi.mesh.get_surface_count():
			var mat: Material = mi.get_active_material(s)
			if mat is BaseMaterial3D:
				var m: BaseMaterial3D = mat.duplicate() as BaseMaterial3D
				m.vertex_color_use_as_albedo = true
				m.roughness = 0.86
				m.metallic = 0.0
				mi.set_surface_override_material(s, m)


func _global_bounds(root: Node3D) -> AABB:
	var first: bool = true
	var out: AABB = AABB()
	for n: Node in root.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = n as MeshInstance3D
		if mi.mesh == null:
			continue
		var bb: AABB = mi.global_transform * mi.get_aabb()
		if first:
			out = bb
			first = false
		else:
			out = out.merge(bb)
	return out


func _frame_ground(bounds: AABB) -> void:
	_ground = MeshInstance3D.new()
	var pm: PlaneMesh = PlaneMesh.new()
	var span: float = maxf(24.0, bounds.size.length() * 7.0)
	pm.size = Vector2(span, span)
	_ground.mesh = pm
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.albedo_color = Color(0.34, 0.36, 0.38)
	mat.roughness = 1.0
	mat.metallic = 0.0
	_ground.material_override = mat
	_ground.position = Vector3(bounds.position.x + bounds.size.x * 0.5, bounds.position.y - 0.015, bounds.position.z + bounds.size.z * 0.5)
	add_child(_ground)

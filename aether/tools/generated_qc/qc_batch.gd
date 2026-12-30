extends Node3D
## Batched turntable renderer: ONE Godot process renders a list of GLBs (saves ~4-6 s startup per PNG).
## Same 2x2 sheet layout + QC_TURNTABLE stdout line as qc_turntable.gd.
##
## Usage via assets/tools/generated-pipeline/qc_batch.sh (recommended; routes through the system-wide gdq queue).
## Env:
##   QC_JOBS    path to a TSV file: <glb>\t<out_png>\t<label>  (blank lines / # comments skipped)
##   QC_CELL_W  optional cell width  (default 640; preview 480)
##   QC_CELL_H  optional cell height (default 480; preview 360)
## Exit 0 only when every job rendered.

const FOV_DEG: float = 30.0

var _cell_w: int = 640
var _cell_h: int = 480
var _vp: SubViewport
var _cam: Camera3D
var _ground: MeshInstance3D
var _asset: Node3D


func _ready() -> void:
	var jobs_path: String = OS.get_environment("QC_JOBS")
	if jobs_path.is_empty():
		push_error("qc_batch: set QC_JOBS")
		get_tree().quit(2)
		return
	var cw: String = OS.get_environment("QC_CELL_W")
	if cw.is_valid_int():
		_cell_w = maxi(64, int(cw))
	var ch: String = OS.get_environment("QC_CELL_H")
	if ch.is_valid_int():
		_cell_h = maxi(48, int(ch))
	if not FileAccess.file_exists(jobs_path):
		push_error("qc_batch: missing job list %s" % jobs_path)
		get_tree().quit(2)
		return
	var jobs: Array[Dictionary] = []
	var text: String = FileAccess.get_file_as_string(jobs_path)
	for raw: String in text.split("\n"):
		var line: String = raw.strip_edges()
		if line.is_empty() or line.begins_with("#"):
			continue
		var parts: PackedStringArray = line.split("\t")
		if parts.size() < 2:
			continue
		var label: String = parts[2] if parts.size() > 2 else parts[1].get_file().get_basename()
		jobs.append({"glb": parts[0], "out": parts[1], "label": label})
	if jobs.is_empty():
		push_error("qc_batch: no jobs in %s" % jobs_path)
		get_tree().quit(2)
		return

	_setup_world()
	_vp = SubViewport.new()
	_vp.size = Vector2i(_cell_w, _cell_h)
	_vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	_vp.msaa_3d = Viewport.MSAA_2X
	_vp.transparent_bg = false
	add_child(_vp)
	_cam = Camera3D.new()
	_cam.fov = FOV_DEG
	_cam.near = 0.03
	_cam.far = 400.0
	_vp.add_child(_cam)
	_cam.current = true

	var failed: int = 0
	for job: Dictionary in jobs:
		var ok: bool = await _render_job(job)
		if not ok:
			failed += 1
	print("QC_BATCH done jobs=%d failed=%d" % [jobs.size(), failed])
	get_tree().quit(0 if failed == 0 else 1)


func _render_job(job: Dictionary) -> bool:
	var glb_path: String = str(job["glb"])
	var out_path: String = str(job["out"])
	var label: String = str(job["label"])
	if not FileAccess.file_exists(glb_path):
		push_error("qc_batch: missing GLB %s" % glb_path)
		print("QC_TURNTABLE fail label=%s missing_glb=%s" % [label, glb_path])
		return false
	_asset = _load_glb(glb_path)
	if _asset == null:
		print("QC_TURNTABLE fail label=%s load_error=%s" % [label, glb_path])
		return false
	add_child(_asset)
	await get_tree().process_frame
	await get_tree().process_frame
	await get_tree().process_frame
	_harden_vertex_colors(_asset)

	var bounds: AABB = _global_bounds(_asset)
	if bounds.size.length() < 0.001:
		bounds = AABB(Vector3(-0.5, 0.0, -0.5), Vector3(1.0, 1.0, 1.0))
	_frame_ground(bounds)

	var center: Vector3 = bounds.position + bounds.size * 0.5
	var radius: float = maxf(bounds.size.length() * 0.5, 0.05)
	var dist: float = radius / sin(deg_to_rad(FOV_DEG * 0.5)) * 1.12
	var views: Array[Vector3] = [
		Vector3(0.0, 0.16, -1.0),           # front: camera on -Z side (asset front faces -Z)
		Vector3(0.62, 0.34, -0.78),         # 3/4 hero
		Vector3(1.0, 0.14, 0.0),            # side (+X)
		Vector3(0.0, 0.16, 1.0),            # back (+Z)
	]
	var sheet: Image = Image.create(_cell_w * 2, _cell_h * 2, false, Image.FORMAT_RGBA8)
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
		sheet.blit_rect(img, Rect2i(0, 0, _cell_w, _cell_h), Vector2i((i % 2) * _cell_w, (i / 2) * _cell_h))

	var abs_out: String = ProjectSettings.globalize_path(out_path) if out_path.begins_with("res://") else out_path
	DirAccess.make_dir_recursive_absolute(abs_out.get_base_dir())
	var err: int = sheet.save_png(abs_out)
	_cleanup_asset()
	await get_tree().process_frame
	if err != OK:
		push_error("qc_batch: could not save %s (err %d)" % [abs_out, err])
		print("QC_TURNTABLE fail label=%s save_error=%s" % [label, abs_out])
		return false
	print("QC_TURNTABLE ok label=%s glb=%s out=%s size_m=%.2f,%.2f,%.2f min_y=%.3f" % [
		label, glb_path, abs_out, bounds.size.x, bounds.size.y, bounds.size.z, bounds.position.y
	])
	return true


func _cleanup_asset() -> void:
	if _asset != null:
		_asset.queue_free()
		_asset = null
	if _ground != null:
		_ground.queue_free()
		_ground = null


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
	var fs_path: String = ProjectSettings.globalize_path(path) if path.begins_with("res://") else path
	var doc: GLTFDocument = GLTFDocument.new()
	var state: GLTFState = GLTFState.new()
	var err: int = doc.append_from_file(fs_path, state)
	if err != OK:
		push_error("qc_batch: GLTFDocument failed on %s (err %d)" % [path, err])
		return null
	var node: Node = doc.generate_scene(state)
	if node == null or not (node is Node3D):
		push_error("qc_batch: generate_scene failed on %s" % path)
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

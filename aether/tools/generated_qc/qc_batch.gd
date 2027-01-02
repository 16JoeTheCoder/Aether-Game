extends Node3D
## Batched turntable renderer: ONE Godot process renders a list of GLBs (saves ~4-6 s startup per PNG).
## Same 2x2 sheet layout + QC_TURNTABLE stdout line as qc_turntable.gd.
##
## Cold mode (default): QC_JOBS is a TSV of `<glb>\t<out_png>\t<label>`; prints one `GDQ_ITEM ok|fail`
## marker per item and exits 0 only when every item rendered.
## Warm mode (GDQ_WARM=1, spawned by gdqd): keeps the world/viewport/camera loaded and reads JSON lines
## on stdin (`run_manifest`, `bye`); writes JSON lines on stdout (`hello`, `item_progress`, `item_result`).
## `QC_CELL_W` / `QC_CELL_H` set the sheet cell; a manifest may override them.

const FOV_DEG: float = 30.0
const WARM_PROTOCOL: int = 1

var _cell_w: int = 640
var _cell_h: int = 480
var _vp: SubViewport
var _cam: Camera3D
var _ground: MeshInstance3D
var _asset: Node3D

var _warm: bool = false
var _lines: Array[String] = []
var _lines_mutex := Mutex.new()
var _stdin_eof: bool = false
var _reader: Thread
var _busy: bool = false
var _stop: bool = false


func _ready() -> void:
	_warm = OS.get_environment("GDQ_WARM") == "1"
	var cw: String = OS.get_environment("QC_CELL_W")
	if cw.is_valid_int():
		_cell_w = maxi(64, int(cw))
	var ch: String = OS.get_environment("QC_CELL_H")
	if ch.is_valid_int():
		_cell_h = maxi(48, int(ch))
	var jobs: Array[Dictionary] = []
	if not _warm:
		var jobs_path: String = OS.get_environment("QC_JOBS")
		if jobs_path.is_empty():
			push_error("qc_batch: set QC_JOBS")
			get_tree().quit(2)
			return
		if not FileAccess.file_exists(jobs_path):
			push_error("qc_batch: missing job list %s" % jobs_path)
			get_tree().quit(2)
			return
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
	# The project interpolates between physics ticks; a jump to the next view must not be smoothed.
	_cam.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	_cam.fov = FOV_DEG
	_cam.near = 0.03
	_cam.far = 400.0
	_vp.add_child(_cam)
	_cam.current = true

	if _warm:
		_start_warm()
		return

	var failed: int = 0
	var idx: int = 0
	for job: Dictionary in jobs:
		var ok: bool = await _render_job(job)
		print("GDQ_ITEM %s %d %s" % ["ok" if ok else "fail", idx, str(job.get("label", ""))])
		if not ok:
			failed += 1
		idx += 1
	print("QC_BATCH done jobs=%d failed=%d" % [jobs.size(), failed])
	get_tree().quit(0 if failed == 0 else 1)


func _render_job(job: Dictionary) -> bool:
	var glb_path: String = str(job["glb"])
	var out_path: String = str(job["out"])
	var label: String = str(job["label"])
	var res: Dictionary = await _render_sheet(glb_path, out_path)
	if not bool(res.get("ok", false)):
		var why: String = str(res.get("error", "failed"))
		if why.begins_with("missing_glb"):
			push_error("qc_batch: missing GLB %s" % glb_path)
			print("QC_TURNTABLE fail label=%s missing_glb=%s" % [label, glb_path])
		elif why == "load_error":
			print("QC_TURNTABLE fail label=%s load_error=%s" % [label, glb_path])
		else:
			push_error("qc_batch: could not save %s (err %s)" % [out_path, str(res.get("err", why))])
			print("QC_TURNTABLE fail label=%s save_error=%s" % [label, out_path])
		return false
	var size_m: Array = res.get("size_m", [0.0, 0.0, 0.0]) as Array
	var abs_out: String = str(res.get("out", out_path))
	print("QC_TURNTABLE ok label=%s glb=%s out=%s size_m=%.2f,%.2f,%.2f min_y=%.3f" % [
		label, glb_path, abs_out, float(size_m[0]), float(size_m[1]), float(size_m[2]), float(res.get("min_y", 0.0))
	])
	return true


func _render_sheet(glb_path: String, out_path: String) -> Dictionary:
	_vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	if not FileAccess.file_exists(glb_path):
		return {"ok": false, "error": "missing_glb:%s" % glb_path}
	_asset = _load_glb(glb_path)
	if _asset == null:
		return {"ok": false, "error": "load_error"}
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
		return {"ok": false, "error": "save_error", "err": err}
	return {"ok": true, "out": abs_out, "size_m": [bounds.size.x, bounds.size.y, bounds.size.z], "min_y": bounds.position.y}


# ---- warm mode (GDQ_WARM=1): long-lived worker for gdqd's warm pool ----

func _start_warm() -> void:
	Engine.time_scale = 1.0
	# Idle warm worker: only poll stdin a few times a second; a manifest raises the cap for its render.
	Engine.max_fps = 10
	_vp.render_target_update_mode = SubViewport.UPDATE_DISABLED
	_reader = Thread.new()
	_reader.start(_read_stdin)
	_emit({
		"type": "hello", "protocol": WARM_PROTOCOL, "pid": OS.get_process_id(),
		"engine": str(Engine.get_version_info().get("string", "")),
		"driver": RenderingServer.get_current_rendering_driver_name(),
		"method": RenderingServer.get_current_rendering_method(),
		"device": RenderingServer.get_video_adapter_name(),
		"max_fps": Engine.max_fps, "vsync": DisplayServer.window_get_vsync_mode(),
	})


func _read_stdin() -> void:
	# /dev/stdin cannot be opened on a pipe on Linux; OS.read_buffer_from_stdin(1) blocks until one byte.
	var buf: PackedByteArray = PackedByteArray()
	while true:
		var b: PackedByteArray = OS.read_buffer_from_stdin(1)
		if b.is_empty():
			if not buf.is_empty():
				var tail: String = buf.get_string_from_utf8()
				_lines_mutex.lock()
				_lines.append(tail)
				_lines_mutex.unlock()
			_lines_mutex.lock()
			_stdin_eof = true
			_lines_mutex.unlock()
			return
		if b[0] == 10:
			var line: String = buf.get_string_from_utf8()
			buf = PackedByteArray()
			_lines_mutex.lock()
			_lines.append(line)
			_lines_mutex.unlock()
		elif b[0] != 13:
			buf.append(b[0])


func _emit(msg: Dictionary) -> void:
	print(JSON.stringify(msg))


func _process(_delta: float) -> void:
	if not _warm or _busy or _stop:
		return
	var line: String = ""
	_lines_mutex.lock()
	if not _lines.is_empty():
		line = _lines.pop_front()
	var eof: bool = _stdin_eof
	_lines_mutex.unlock()
	if line.is_empty():
		if eof:
			get_tree().quit(0)
		return
	_handle_warm_line(line)


func _handle_warm_line(line: String) -> void:
	var parsed: Variant = JSON.parse_string(line)
	if not (parsed is Dictionary):
		_emit({"type": "item_result", "ok": false, "final": true, "error": "bad_json"})
		return
	var msg: Dictionary = parsed as Dictionary
	var mtype: String = str(msg.get("type", ""))
	if mtype == "run_manifest":
		_busy = true
		_run_warm_manifest(msg)
	elif mtype == "bye":
		_emit({"type": "bye", "pid": OS.get_process_id()})
		_stop = true
		get_tree().quit(0)
	else:
		_emit({"type": "item_result", "ok": false, "final": true, "error": "unknown_type:%s" % mtype})


func _reset_warm_state(cw: int, ch: int) -> void:
	_cleanup_asset()
	await get_tree().process_frame
	Engine.time_scale = 1.0
	Engine.max_fps = 0
	get_tree().paused = false
	seed(0)
	_cell_w = maxi(64, cw)
	_cell_h = maxi(48, ch)
	_vp.size = Vector2i(_cell_w, _cell_h)
	_vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	_cam.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	_cam.fov = FOV_DEG
	_cam.near = 0.03
	_cam.far = 400.0
	_cam.transform = Transform3D.IDENTITY
	_cam.current = true


func _run_warm_manifest(msg: Dictionary) -> void:
	var t0: int = Time.get_ticks_usec()
	var manifest_id: String = str(msg.get("id", ""))
	var raw_items: Array = msg.get("items", []) as Array
	var cw: int = int(msg.get("cell_w", _cell_w))
	var ch: int = int(msg.get("cell_h", _cell_h))
	await _reset_warm_state(cw, ch)
	var failed: int = 0
	for i: int in raw_items.size():
		var glb_path: String = ""
		var out_path: String = ""
		var label: String = ""
		var raw: Variant = raw_items[i]
		if raw is String:
			var parts: PackedStringArray = (raw as String).split("\t")
			if parts.size() >= 2:
				glb_path = parts[0]
				out_path = parts[1]
				label = parts[2] if parts.size() > 2 else parts[1].get_file().get_basename()
		elif raw is Dictionary:
			var d: Dictionary = raw as Dictionary
			glb_path = str(d.get("glb", ""))
			out_path = str(d.get("out", ""))
			label = str(d.get("label", out_path.get_file().get_basename()))
		_emit({"type": "item_progress", "id": manifest_id, "index": i, "total": raw_items.size(), "label": label, "state": "start"})
		var item_t0: int = Time.get_ticks_usec()
		var res: Dictionary
		if glb_path.is_empty() or out_path.is_empty():
			res = {"ok": false, "error": "missing_glb_or_out"}
		else:
			res = await _render_sheet(glb_path, out_path)
		if not bool(res.get("ok", false)):
			failed += 1
		var r: Dictionary = {
			"type": "item_result", "id": manifest_id, "index": i, "total": raw_items.size(), "label": label,
			"ms": float(Time.get_ticks_usec() - item_t0) / 1000.0,
		}
		r.merge(res, true)
		_emit(r)
	var elapsed_ms: float = float(Time.get_ticks_usec() - t0) / 1000.0
	_vp.render_target_update_mode = SubViewport.UPDATE_DISABLED
	Engine.max_fps = 10
	_emit({
		"type": "item_result", "id": manifest_id, "final": true, "total": raw_items.size(), "failed": failed,
		"ok": failed == 0, "elapsed_ms": elapsed_ms, "rss_kb": _rss_kb(), "vram_mb": _vram_mb(),
		"objects": int(Performance.get_monitor(Performance.OBJECT_COUNT)),
		"nodes": int(Performance.get_monitor(Performance.OBJECT_NODE_COUNT)),
		"orphans": int(Performance.get_monitor(Performance.OBJECT_ORPHAN_NODE_COUNT)),
	})
	_busy = false


func _rss_kb() -> int:
	var out: Array = []
	var code: int = OS.execute("sh", ["-c", "awk '/^VmRSS:/{print $2}' /proc/%d/status" % OS.get_process_id()], out)
	if code == 0 and out.size() > 0:
		var s: String = str(out[0]).strip_edges()
		if s.is_valid_int():
			return int(s)
	return -1


func _vram_mb() -> int:
	return int(RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_VIDEO_MEM_USED)) / (1024 * 1024)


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

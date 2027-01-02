extends Node3D
## Shared animated-GLB preview renderer for the LIFE asset mini-wave (and any animated asset).
## Plays ONE clip of a GLB and renders a 2x4 contact strip (8 evenly spaced frames, 480x360 each -> 1920x720)
## on a mid-grey studio backdrop with a ground plane. Does NOT import the GLB (uses GLTFDocument directly).
##
## Usage (from repo root, needs a display; NOT --headless; launch through the shared gdq queue, no manual lock):
##   QC_GLB=assets/models/custom/animals_v2/lion/lion_lod0.glb \
##   QC_CLIP=Walk QC_OUT=_work/custom_assets/animals_v2/lion/anim_Walk.png QC_LABEL=lion \
##     gdq --path . --rendering-driver vulkan --resolution 960x540 res://tools/asset-pipeline/qc_anim.tscn
##
## Env: QC_GLB (path), QC_CLIP (clip name), QC_OUT (PNG path), QC_LABEL (optional), QC_LOOP (optional "1" to wrap t on length).

## Optional env QC_LAYOUT=8x1 renders a cheap 8x1 preview strip (240x180 cells) instead of the 4x2 sheet.
var COLS: int = 4
var ROWS: int = 2
var FRAMES: int = 8
var CELL_W: int = 480
var CELL_H: int = 360
const FOV_DEG: float = 30.0

var _vp: SubViewport
var _cam: Camera3D
var _ap: AnimationPlayer
var _asset: Node3D
var _label: Label
var _clip: String = ""


func _ready() -> void:
	if OS.get_environment("QC_LAYOUT") == "8x1":
		COLS = 8
		ROWS = 1
		FRAMES = 8
		CELL_W = 240
		CELL_H = 180
	var glb_path: String = OS.get_environment("QC_GLB")
	var clip_want: String = OS.get_environment("QC_CLIP")
	var out_path: String = OS.get_environment("QC_OUT")
	var label_txt: String = OS.get_environment("QC_LABEL")
	if glb_path.is_empty() or clip_want.is_empty() or out_path.is_empty():
		push_error("qc_anim: set QC_GLB, QC_CLIP and QC_OUT")
		get_tree().quit(2)
		return
	if not FileAccess.file_exists(glb_path):
		push_error("qc_anim: missing GLB %s" % glb_path)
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

	_ap = _find_anim_player(_asset)
	if _ap == null:
		push_error("qc_anim: no AnimationPlayer in %s" % glb_path)
		get_tree().quit(3)
		return
	var clips: PackedStringArray = _ap.get_animation_list()
	var clip_name: String = _resolve_clip(clips, clip_want)
	if clip_name.is_empty():
		push_error("qc_anim: clip '%s' not found in %s (available: %s)" % [clip_want, glb_path, ", ".join(clips)])
		get_tree().quit(4)
		return
	_clip = clip_name
	var anim: Animation = _ap.get_animation(clip_name)
	if anim == null or anim.length <= 0.0001:
		push_error("qc_anim: clip '%s' has zero length" % clip_name)
		get_tree().quit(4)
		return
	var dur: float = anim.length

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
	_cam.far = 500.0
	_vp.add_child(_cam)
	_cam.current = true

	_label = Label.new()
	_label.position = Vector2(10, 6)
	_label.size = Vector2(CELL_W - 20, 30)
	_label.add_theme_font_size_override("font_size", 17)
	_label.add_theme_color_override("font_color", Color(1, 1, 1))
	_label.add_theme_color_override("font_outline_color", Color(0.08, 0.08, 0.1))
	_label.add_theme_constant_override("outline_size", 5)
	_vp.add_child(_label)

	# Pass 1: sample transforms at the 8 frame times to frame the camera and ground plane over the whole motion.
	_ap.play(clip_name)
	_ap.speed_scale = 0.0
	var times: Array[float] = []
	for i: int in FRAMES:
		times.append(dur * float(i) / float(FRAMES))
	var union: AABB = AABB()
	var first: bool = true
	for t: float in times:
		_ap.seek(t, true)
		await get_tree().process_frame
		_ap.seek(t, true)
		await get_tree().process_frame
		var bb: AABB = _global_bounds(_asset)
		if bb.size.length() > 0.001:
			if first:
				union = bb
				first = false
			else:
				union = union.merge(bb)
	if first or union.size.length() < 0.01:
		union = AABB(Vector3(-1, 0, -1), Vector3(2, 2, 2))

	_frame_ground(union)
	var center: Vector3 = union.position + union.size * 0.5
	var radius: float = maxf(union.size.length() * 0.5, 0.25)
	var dist: float = radius / sin(deg_to_rad(FOV_DEG * 0.5)) * 1.05
	# 3/4 side view: reads stride, leg grounding and silhouette of quadrupeds / props.
	var dir: Vector3 = Vector3(0.86, 0.30, -0.42).normalized()
	var cam_pos: Vector3 = center + dir * dist
	_cam.look_at_from_position(cam_pos, center, Vector3.UP)

	var sheet: Image = Image.create(CELL_W * COLS, CELL_H * ROWS, false, Image.FORMAT_RGBA8)
	for i: int in FRAMES:
		var t: float = times[i]
		_ap.seek(t, true)
		_label.text = "%s  ·  %s  |  frame %d/%d  t=%.2fs / %.2fs" % [label_txt, clip_want, i + 1, FRAMES, t, dur]
		await RenderingServer.frame_post_draw
		var img: Image = _vp.get_texture().get_image()
		img.convert(Image.FORMAT_RGBA8)
		sheet.blit_rect(img, Rect2i(0, 0, CELL_W, CELL_H), Vector2i((i % COLS) * CELL_W, (i / COLS) * CELL_H))

	var abs_out: String = ProjectSettings.globalize_path(out_path) if out_path.begins_with("res://") else out_path
	DirAccess.make_dir_recursive_absolute(abs_out.get_base_dir())
	var err: int = sheet.save_png(abs_out)
	if err != OK:
		push_error("qc_anim: could not save %s (err %d)" % [abs_out, err])
		get_tree().quit(5)
		return
	print("QC_ANIM ok label=%s glb=%s clip=%s (of %s) dur=%.3fs frames=%d bounds=%.2f,%.2f,%.2f min_y=%.3f out=%s" % [
		label_txt, glb_path, clip_want, clip_name, dur, FRAMES, union.size.x, union.size.y, union.size.z, union.position.y, abs_out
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
		push_error("qc_anim: GLTFDocument failed on %s (err %d)" % [path, err])
		return null
	var node: Node = doc.generate_scene(state)
	if node == null or not (node is Node3D):
		push_error("qc_anim: generate_scene failed on %s" % path)
		return null
	return node as Node3D


func _find_anim_player(root: Node) -> AnimationPlayer:
	if root is AnimationPlayer:
		return root as AnimationPlayer
	for n: Node in root.find_children("*", "AnimationPlayer", true, false):
		return n as AnimationPlayer
	return null


func _resolve_clip(clips: PackedStringArray, want: String) -> String:
	for c: String in clips:
		if c == want:
			return c
	# tolerate importer prefixes like "Armature|Idle" / "Cougar|Idle" / "Idle_..."
	var best: String = ""
	for c: String in clips:
		var parts: PackedStringArray = c.split("|")
		var tail: String = parts[parts.size() - 1] if parts.size() > 0 else c
		if tail == want or c.ends_with("_" + want) or tail == want + "_Arm":
			if best.is_empty() or c.length() < best.length():
				best = c
	return best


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
	# Fallback: include skeleton bone positions if skinned AABB reads degenerate.
	if first or out.size.length() < 0.02:
		for n: Node in root.find_children("*", "Skeleton3D", true, false):
			var sk: Skeleton3D = n as Skeleton3D
			if sk == null:
				continue
			for b: int in sk.get_bone_count():
				var p: Vector3 = sk.global_transform * sk.get_bone_global_pose(b).origin
				var tiny: AABB = AABB(p - Vector3(0.05, 0.05, 0.05), Vector3(0.1, 0.1, 0.1))
				if first:
					out = tiny
					first = false
				else:
					out = out.merge(tiny)
	return out


func _frame_ground(bounds: AABB) -> void:
	var ground: MeshInstance3D = MeshInstance3D.new()
	var pm: PlaneMesh = PlaneMesh.new()
	var span: float = maxf(20.0, bounds.size.length() * 6.0)
	pm.size = Vector2(span, span)
	ground.mesh = pm
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.albedo_color = Color(0.35, 0.37, 0.39)
	mat.roughness = 1.0
	mat.metallic = 0.0
	ground.material_override = mat
	ground.position = Vector3(bounds.position.x + bounds.size.x * 0.5, bounds.position.y - 0.004, bounds.position.z + bounds.size.z * 0.5)
	add_child(ground)

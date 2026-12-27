extends Node3D
## Godot 4.8 studio viewer for imported models (custom vertex-color GLBs and textured packs).
## Import first: godot --headless --path aether --import
##
## Run from the repo root:
##   godot --path aether res://tools/viewer.tscn -- \
##     --model res://assets/models/iron_man_lod0.glb --clip flight_boost --time 0.4 \
##     --camera quad --vcol --out C:/abs/preview.png
##
## User args (after `--`):
##   --model  <res://... | absolute path inside the project>  imported scene to instantiate
##   --clip   <name|index>                 Animation clip (default: first clip, if any)
##   --time   <seconds>                    Freeze the clip at this time (clamped to clip length)
##   --camera <front|side|iso|quad>        Default iso. quad = front, side / iso, back
##   --yaw    <degrees>                    Turn the subject (180 shows -Z-facing props from the front)
##   --hide   <Node[,Node...]>             Hide named nodes (e.g. suit mark sub-meshes)
##   --vcol                                White vertex-color material override + COLOR_0 audit
##   --out    <file.png>                   Capture to PNG and quit(0); omit to stay interactive

const CAMERA_MODES: PackedStringArray = ["front", "side", "iso", "quad"]
const QUAD_SLOTS: PackedStringArray = ["front", "side", "iso", "back"]
const FOCUS: Vector3 = Vector3(0.0, 1.0, 0.0)
const CAMERA_DISTANCE: float = 4.5
const CAMERA_FOV: float = 40.0
const DEFAULT_WINDOW_SIZE: Vector2i = Vector2i(1280, 800)
const GRID_HALF_EXTENT: float = 12.0
const GRID_STEP: float = 0.5
const GRID_MAJOR_EVERY: int = 4
const BACKGROUND_COLOR: Color = Color(0.045, 0.05, 0.06)
const SETTLE_FRAMES: int = 4

var _model_root: Node3D = null
var _main_camera: Camera3D = null
var _quad_layer: CanvasLayer = null
var _active_camera: String = "iso"
var _window_size: Vector2i = DEFAULT_WINDOW_SIZE
var _vcol: bool = false
var _focus: Vector3 = FOCUS
var _distance: float = CAMERA_DISTANCE
var _studio_floor: Node3D = null
var _key_light: DirectionalLight3D = null
var _quad_cameras: Dictionary = {}


func _ready() -> void:
	var cli: Dictionary = _parse_cli(OS.get_cmdline_user_args())
	if cli.has("error"):
		printerr("VIEWER ERROR: %s" % str(cli["error"]))
		print_usage()
		get_tree().quit(2)
		return
	if cli.has("help"):
		print_usage()
		get_tree().quit(0)
		return

	get_window().size = DEFAULT_WINDOW_SIZE
	get_window().content_scale_mode = Window.CONTENT_SCALE_MODE_DISABLED

	_vcol = cli.has("vcol")
	_build_studio()
	_build_quad_layer()

	var model_arg: String = str(cli.get("model", ""))
	if model_arg == "":
		printerr("VIEWER ERROR: --model <res://... or absolute path> is required")
		get_tree().quit(2)
		return
	var model_path: String = _resolve_input_path(model_arg)
	if not ResourceLoader.exists(model_path):
		printerr("VIEWER ERROR: model not found or not imported (run --import first): %s" % model_path)
		get_tree().quit(1)
		return
	if not _load_model(model_path):
		get_tree().quit(1)
		return

	var clip_arg: String = str(cli.get("clip", ""))
	var has_time: bool = cli.has("time")
	var time_arg: float = float(str(cli.get("time", "0.0")))
	var camera_arg: String = str(cli.get("camera", "iso")).to_lower()
	_model_root.rotate_y(deg_to_rad(float(str(cli.get("yaw", "0")))))
	for hidden_name: String in str(cli.get("hide", "")).split(",", false):
		var hidden: Node3D = _model_root.find_child(hidden_name, true, false) as Node3D
		if hidden == null:
			printerr("VIEWER ERROR: --hide node '%s' not found" % hidden_name)
			get_tree().quit(1)
			return
		hidden.visible = false
	if not _setup_animation(clip_arg, time_arg, has_time):
		get_tree().quit(1)
		return
	await get_tree().process_frame
	_frame_subject()
	_set_camera_mode(camera_arg)

	# Let the renderer settle: imported meshes, skinned pose, shadows, and quad viewports.
	for _i: int in range(SETTLE_FRAMES):
		await get_tree().process_frame

	var out_arg: String = str(cli.get("out", ""))
	if out_arg == "":
		print("VIEWER ready (interactive; no --out given)")
		return

	await RenderingServer.frame_post_draw
	var image: Image = get_viewport().get_texture().get_image()
	if image == null:
		printerr("VIEWER ERROR: viewport texture image is null")
		get_tree().quit(1)
		return
	var out_path: String = _resolve_output_path(out_arg)
	var dir_err: Error = DirAccess.make_dir_recursive_absolute(out_path.get_base_dir())
	if dir_err != OK and dir_err != ERR_ALREADY_EXISTS:
		printerr("VIEWER ERROR: cannot create output directory %s (%s)" % [out_path.get_base_dir(), error_string(dir_err)])
		get_tree().quit(1)
		return
	var save_err: Error = image.save_png(out_path)
	if save_err != OK:
		printerr("VIEWER ERROR: could not save PNG %s (%s)" % [out_path, error_string(save_err)])
		get_tree().quit(1)
		return
	var file_bytes: int = 0
	if FileAccess.file_exists(out_path):
		file_bytes = FileAccess.get_file_as_bytes(out_path).size()
	print("VIEWER screenshot=%s size=%dx%d bytes=%d" % [out_path, image.get_width(), image.get_height(), file_bytes])
	print("VIEWER done")
	get_tree().quit(0)


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

func print_usage() -> void:
	print("usage: godot --path aether res://tools/viewer.tscn -- --model <res://...|abs> [--clip <name|index>] [--time <sec>] [--camera front|side|iso|quad] [--yaw <deg>] [--hide <nodes>] [--vcol] [--out <png>]")


func _parse_cli(args: PackedStringArray) -> Dictionary:
	var out: Dictionary = {}
	var i: int = 0
	while i < args.size():
		var arg: String = args[i]
		if arg == "--help" or arg == "-h":
			out["help"] = true
			i += 1
		elif arg == "--vcol":
			out["vcol"] = true
			i += 1
		elif arg == "--yaw" or arg == "--hide" or arg == "--model" or arg == "--clip" or arg == "--time" or arg == "--camera" or arg == "--out":
			if i + 1 >= args.size():
				return {"error": "missing value for %s" % arg}
			out[arg.substr(2)] = args[i + 1]
			i += 2
		else:
			return {"error": "unknown argument %s" % arg}
	if out.has("camera") and not CAMERA_MODES.has(str(out["camera"]).to_lower()):
		return {"error": "invalid --camera (expected front|side|iso|quad)"}
	if out.has("time") and not str(out["time"]).is_valid_float():
		return {"error": "invalid --time (expected seconds as a number)"}
	return out


func _resolve_input_path(raw: String) -> String:
	if raw.begins_with("res://"):
		return raw
	if raw.is_absolute_path():
		return ProjectSettings.localize_path(raw.simplify_path())
	return "res://" + raw


func _resolve_output_path(raw: String) -> String:
	if raw.begins_with("res://") or raw.begins_with("user://"):
		return ProjectSettings.globalize_path(raw)
	if raw.is_absolute_path():
		return raw.simplify_path()
	return ProjectSettings.globalize_path("res://").path_join(raw).simplify_path()


# ---------------------------------------------------------------------------
# Studio: neutral lighting, ground, grid, cameras
# ---------------------------------------------------------------------------

func _make_material(color: Color, roughness: float = 0.9) -> StandardMaterial3D:
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = roughness
	mat.metallic = 0.0
	return mat


func _make_unshaded_material(color: Color) -> StandardMaterial3D:
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.albedo_color = color
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	return mat


func _build_studio() -> void:
	# --- clean lighting baseline: neutral filmic tonemap + ambient color + key/rim suns ---
	var env: Environment = Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = BACKGROUND_COLOR
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.72, 0.78, 0.9)
	env.ambient_light_energy = 0.55
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.tonemap_exposure = 1.0
	env.tonemap_white = 1.0
	var world_env: WorldEnvironment = WorldEnvironment.new()
	world_env.name = "StudioWorldEnvironment"
	world_env.environment = env
	add_child(world_env)

	var key: DirectionalLight3D = DirectionalLight3D.new()
	key.name = "StudioKeyLight"
	key.light_color = Color(1.0, 0.96, 0.9)
	key.light_energy = 2.2
	key.shadow_enabled = true
	key.directional_shadow_max_distance = 30.0
	_key_light = key
	add_child(key)
	key.position = Vector3(4.0, 7.0, 5.0)
	key.look_at(FOCUS, Vector3.UP)

	var rim: DirectionalLight3D = DirectionalLight3D.new()
	rim.name = "StudioRimLight"
	rim.light_color = Color(0.68, 0.78, 1.0)
	rim.light_energy = 0.7
	rim.shadow_enabled = false
	add_child(rim)
	rim.position = Vector3(-4.0, 3.5, -5.0)
	rim.look_at(FOCUS, Vector3.UP)

	# --- flat floor (lowered under subjects that extend below y = 0) ---
	_studio_floor = Node3D.new()
	_studio_floor.name = "StudioFloor"
	add_child(_studio_floor)
	var floor_mesh: PlaneMesh = PlaneMesh.new()
	floor_mesh.size = Vector2(48.0, 48.0)
	floor_mesh.material = _make_material(Color(0.10, 0.11, 0.125), 0.95)
	var floor_node: MeshInstance3D = MeshInstance3D.new()
	floor_node.name = "StudioGround"
	floor_node.mesh = floor_mesh
	floor_node.position = Vector3(0.0, -0.002, 0.0)
	_studio_floor.add_child(floor_node)

	# --- flat reference grid (0.5 m minor, 2.0 m major) built from thin boxes ---
	var minor_mat: StandardMaterial3D = _make_material(Color(0.20, 0.22, 0.25), 0.9)
	var major_mat: StandardMaterial3D = _make_material(Color(0.31, 0.34, 0.38), 0.9)
	var grid_root: Node3D = Node3D.new()
	grid_root.name = "StudioGroundGrid"
	_studio_floor.add_child(grid_root)
	var line_len: float = GRID_HALF_EXTENT * 2.0
	var steps: int = int(round(GRID_HALF_EXTENT / GRID_STEP))
	for k: int in range(-steps, steps + 1):
		var pos: float = float(k) * GRID_STEP
		var mat: StandardMaterial3D = major_mat if posmod(k, GRID_MAJOR_EVERY) == 0 else minor_mat

		var along_x_mesh: BoxMesh = BoxMesh.new()
		along_x_mesh.size = Vector3(line_len, 0.002, 0.016)
		along_x_mesh.material = mat
		var along_x_node: MeshInstance3D = MeshInstance3D.new()
		along_x_node.mesh = along_x_mesh
		along_x_node.position = Vector3(0.0, 0.0, pos)
		grid_root.add_child(along_x_node)

		var along_z_mesh: BoxMesh = BoxMesh.new()
		along_z_mesh.size = Vector3(0.016, 0.002, line_len)
		along_z_mesh.material = mat
		var along_z_node: MeshInstance3D = MeshInstance3D.new()
		along_z_node.mesh = along_z_mesh
		along_z_node.position = Vector3(pos, 0.0, 0.0)
		grid_root.add_child(along_z_node)

	# --- orientation strips: +X red (viewer right / side), +Z blue (front) ---
	var axis_x_mesh: BoxMesh = BoxMesh.new()
	axis_x_mesh.size = Vector3(3.0, 0.004, 0.035)
	axis_x_mesh.material = _make_unshaded_material(Color(0.72, 0.16, 0.16))
	var axis_x_node: MeshInstance3D = MeshInstance3D.new()
	axis_x_node.name = "StudioAxisXPos"
	axis_x_node.mesh = axis_x_mesh
	axis_x_node.position = Vector3(1.5, 0.002, 0.0)
	_studio_floor.add_child(axis_x_node)

	var axis_z_mesh: BoxMesh = BoxMesh.new()
	axis_z_mesh.size = Vector3(0.035, 0.004, 3.0)
	axis_z_mesh.material = _make_unshaded_material(Color(0.18, 0.36, 0.78))
	var axis_z_node: MeshInstance3D = MeshInstance3D.new()
	axis_z_node.name = "StudioAxisZPos"
	axis_z_node.mesh = axis_z_mesh
	axis_z_node.position = Vector3(0.0, 0.002, 1.5)
	_studio_floor.add_child(axis_z_node)

	# --- main full-window camera ---
	_main_camera = Camera3D.new()
	_main_camera.name = "ViewerCameraMain"
	_main_camera.fov = CAMERA_FOV
	_main_camera.near = 0.05
	_main_camera.far = 200.0
	_main_camera.current = true
	add_child(_main_camera)


func _direction_for_mode(mode: String) -> Vector3:
	match mode:
		"front":
			return Vector3(0.0, 0.12, 1.0).normalized()
		"side":
			return Vector3(1.0, 0.12, 0.0).normalized()
		"back":
			return Vector3(0.0, 0.12, -1.0).normalized()
		_:
			return Vector3(1.0, 0.45, 1.0).normalized()


func _apply_camera_transform(cam: Camera3D, mode: String) -> void:
	cam.position = _focus + _direction_for_mode(mode) * _distance
	cam.look_at(_focus, Vector3.UP)


func _build_quad_layer() -> void:
	_quad_layer = CanvasLayer.new()
	_quad_layer.name = "QuadViewLayer"
	_quad_layer.layer = 2
	_quad_layer.visible = false
	add_child(_quad_layer)

	var grid: GridContainer = GridContainer.new()
	grid.name = "QuadGrid"
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 2)
	grid.add_theme_constant_override("v_separation", 2)
	_quad_layer.add_child(grid)
	grid.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

	var main_world: World3D = get_viewport().find_world_3d()
	for slot: int in range(QUAD_SLOTS.size()):
		var mode: String = QUAD_SLOTS[slot]
		var container: SubViewportContainer = SubViewportContainer.new()
		container.name = "Quad%s" % mode.capitalize()
		container.stretch = true
		container.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		container.size_flags_vertical = Control.SIZE_EXPAND_FILL
		grid.add_child(container)

		var viewport: SubViewport = SubViewport.new()
		viewport.name = "QuadViewport%s" % mode.capitalize()
		viewport.size = Vector2i(maxi(_window_size.x / 2, 1), maxi(_window_size.y / 2, 1))
		viewport.render_target_update_mode = SubViewport.UPDATE_WHEN_VISIBLE
		container.add_child(viewport)
		if main_world != null:
			viewport.world_3d = main_world

		var cam: Camera3D = Camera3D.new()
		cam.name = "QuadCamera%s" % mode.capitalize()
		cam.fov = CAMERA_FOV
		cam.near = 0.05
		cam.far = 200.0
		cam.current = true
		viewport.add_child(cam)
		_quad_cameras[mode] = cam
		_apply_camera_transform(cam, mode)


func _set_camera_mode(mode: String) -> void:
	_active_camera = mode if CAMERA_MODES.has(mode) else "iso"
	var is_quad: bool = _active_camera == "quad"
	_main_camera.current = true
	_apply_camera_transform(_main_camera, "iso" if is_quad else _active_camera)
	for quad_mode: String in _quad_cameras:
		_apply_camera_transform(_quad_cameras[quad_mode] as Camera3D, quad_mode)
	_quad_layer.visible = is_quad
	print("VIEWER camera=%s" % _active_camera)


## Aims every camera at the posed subject: static mesh AABBs, or posed bones for skinned meshes
## (their AABB is the bind pose, usually a wide T-pose).
func _frame_subject() -> void:
	var points: PackedVector3Array = PackedVector3Array()
	for node: Node in _model_root.find_children("*", "MeshInstance3D", true, false):
		var instance: MeshInstance3D = node as MeshInstance3D
		if instance.mesh == null or instance.skin != null or not instance.is_visible_in_tree():
			continue
		var box: AABB = instance.global_transform * instance.get_aabb()
		points.append(box.position)
		points.append(box.end)
	for node: Node in _model_root.find_children("*", "Skeleton3D", true, false):
		var skeleton: Skeleton3D = node as Skeleton3D
		for bone: int in range(skeleton.get_bone_count()):
			points.append(skeleton.global_transform * skeleton.get_bone_global_pose(bone).origin)
	var has_bones: bool = not _model_root.find_children("*", "Skeleton3D", true, false).is_empty()
	if points.is_empty():
		return
	var bounds: AABB = AABB(points[0], Vector3.ZERO)
	for point: Vector3 in points:
		bounds = bounds.expand(point)
	if has_bones:
		bounds = bounds.grow(bounds.get_longest_axis_size() * 0.06)
	var radius: float = bounds.size.length() * 0.5
	if radius < 0.001:
		return
	_focus = bounds.get_center()
	_distance = maxf(radius / sin(deg_to_rad(CAMERA_FOV * 0.5)) * 1.05, 0.3)
	var lowest: float = points[0].y
	for point: Vector3 in points:
		lowest = minf(lowest, point.y)
	_studio_floor.position.y = lowest - 0.02 if lowest < -0.02 else 0.0
	_key_light.directional_shadow_max_distance = maxf(30.0, _distance * 2.5)
	print("VIEWER bounds pos=%s size=%s distance=%.2f" % [bounds.position, bounds.size, _distance])


# ---------------------------------------------------------------------------
# Scene loading + audits
# ---------------------------------------------------------------------------

func _load_model(res_path: String) -> bool:
	var packed: PackedScene = load(res_path) as PackedScene
	if packed == null:
		printerr("VIEWER ERROR: %s did not load as a PackedScene" % res_path)
		return false
	var generated: Node = packed.instantiate()
	if generated is Node3D:
		_model_root = generated as Node3D
	else:
		_model_root = Node3D.new()
		_model_root.add_child(generated)
	if _model_root.has_meta("style_tier"):
		print("VIEWER style_tier=%s" % str(_model_root.get_meta("style_tier")))
	_model_root.name = "Subject"
	add_child(_model_root)
	print("VIEWER model=%s" % res_path)
	print("VIEWER materials=%s" % ("vcol" if _vcol else "native"))
	_audit_geometry(_model_root)
	_audit_skeleton(_model_root)
	return true


func _audit_geometry(root: Node3D) -> void:
	var mesh_nodes: Array[Node] = root.find_children("*", "MeshInstance3D", true, false)
	var surfaces: int = 0
	var color_surfaces: int = 0
	var textured_materials: int = 0
	for node: Node in mesh_nodes:
		var instance: MeshInstance3D = node as MeshInstance3D
		if instance == null or instance.mesh == null:
			continue
		var array_mesh: ArrayMesh = instance.mesh as ArrayMesh
		if array_mesh == null:
			continue
		for surface: int in range(array_mesh.get_surface_count()):
			surfaces += 1
			var arrays: Array = array_mesh.surface_get_arrays(surface)
			if arrays.size() > Mesh.ARRAY_COLOR:
				var colors: Variant = arrays[Mesh.ARRAY_COLOR]
				if colors is PackedColorArray and (colors as PackedColorArray).size() > 0:
					color_surfaces += 1
			var source_material: Material = instance.get_active_material(surface)
			if source_material is BaseMaterial3D:
				var base: BaseMaterial3D = source_material as BaseMaterial3D
				if base.albedo_texture != null:
					textured_materials += 1
			if not _vcol:
				continue
			var studio_material: StandardMaterial3D = StandardMaterial3D.new()
			studio_material.vertex_color_use_as_albedo = true
			studio_material.albedo_color = Color.WHITE
			studio_material.roughness = 0.82
			studio_material.metallic = 0.0
			instance.set_surface_override_material(surface, studio_material)
	var color_ok: bool = surfaces > 0 and color_surfaces == surfaces and textured_materials == 0
	print("VIEWER meshes=%d surfaces=%d color0_surfaces=%d textured_materials=%d" % [mesh_nodes.size(), surfaces, color_surfaces, textured_materials])
	if _vcol:
		print("VIEWER color0_check=%s" % ("PASS" if color_ok else "FAIL"))
	else:
		print("VIEWER color0_check=SKIPPED (native materials)")


func _audit_skeleton(root: Node3D) -> void:
	var skeletons: Array[Node] = root.find_children("*", "Skeleton3D", true, false)
	if skeletons.is_empty():
		print("VIEWER skin_joints=0")
		return
	var skeleton: Skeleton3D = skeletons[0] as Skeleton3D
	if skeleton == null:
		print("VIEWER skin_joints=0")
		return
	var count: int = skeleton.get_bone_count()
	var names: PackedStringArray = PackedStringArray()
	for bone: int in range(count):
		names.append(skeleton.get_bone_name(bone))
	print("VIEWER skin_joints=%d" % count)
	print("VIEWER skin_bones=%s" % ", ".join(names))


# ---------------------------------------------------------------------------
# Animation freeze
# ---------------------------------------------------------------------------

func _setup_animation(clip_arg: String, time_value: float, has_time: bool) -> bool:
	var players: Array[Node] = _model_root.find_children("*", "AnimationPlayer", true, false)
	if players.is_empty():
		print("VIEWER animation=NONE clips=")
		if clip_arg != "":
			printerr("VIEWER ERROR: --clip '%s' requested but the model has no AnimationPlayer" % clip_arg)
			return false
		return true
	var player: AnimationPlayer = players[0] as AnimationPlayer
	if player == null:
		print("VIEWER animation=NONE clips=")
		return clip_arg == ""

	var clips: PackedStringArray = PackedStringArray()
	for anim_name: StringName in player.get_animation_list():
		var text: String = String(anim_name)
		if text == "RESET":
			continue
		clips.append(text)
	print("VIEWER clips=%s" % ", ".join(clips))
	if clips.is_empty():
		print("VIEWER animation=NONE")
		if clip_arg != "":
			printerr("VIEWER ERROR: --clip '%s' requested but the model has no clips" % clip_arg)
			return false
		return true

	var chosen: String = clip_arg
	if chosen == "":
		chosen = clips[0]
	elif not clips.has(chosen) and chosen.is_valid_int():
		var numeric: int = int(chosen)
		if numeric >= 0 and numeric < clips.size():
			chosen = clips[numeric]
	if not clips.has(chosen):
		printerr("VIEWER ERROR: clip '%s' not found; available: %s" % [clip_arg, ", ".join(clips)])
		return false

	var anim: Animation = player.get_animation(chosen)
	var clip_length: float = anim.length if anim != null else 0.0
	var frozen: float = 0.0
	if has_time:
		frozen = clampf(time_value, 0.0, clip_length)
	player.play(chosen)
	player.seek(frozen, true)
	player.pause()
	print("VIEWER animation_clip=%s time=%.3f length=%.3f paused=true" % [chosen, frozen, clip_length])
	return true

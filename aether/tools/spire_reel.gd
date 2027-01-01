extends Node

## Renders review stills of the Loom Spires through the real game world at 1280x720 in daylight:
## one close human-eye shot and one from 60 m for each biome, plus the village approach.
## godot --path aether --resolution 1280x720 res://tools/spire_reel.tscn -- --out=<folder>

const WIDTH: int = 1280
const HEIGHT: int = 720
const SEED: int = 1337
const BIOME_NAMES: Array[String] = ["", "wilds", "canyons", "highlands", "rift"]

var _folder: String = ""
var _camera: Camera3D
var _world: WorldGenerator
var _frames: Array[Image] = []
var _names: Array[String] = []
var _all_spires: Array[Dictionary] = []
var _space: PhysicsDirectSpaceState3D
var _ray: PhysicsRayQueryParameters3D = PhysicsRayQueryParameters3D.new()


func _ready() -> void:
	_run.call_deferred()


func _arg(key: String, fallback: String) -> String:
	var args: PackedStringArray = OS.get_cmdline_user_args()
	for i: int in args.size():
		if args[i].begins_with(key + "="):
			return args[i].trim_prefix(key + "=")
		if args[i] == key and i + 1 < args.size() and not args[i + 1].begins_with("--"):
			return args[i + 1]
	return fallback


func _wait(seconds: float) -> void:
	await get_tree().create_timer(seconds).timeout


func _await_world(world: WorldGenerator, director: RunDirector) -> void:
	var deadline: int = Time.get_ticks_msec() + 45000
	while Time.get_ticks_msec() < deadline:
		if world != null and world.is_generated() and director != null and director.is_running():
			return
		await _wait(0.1)
	push_warning("spire_reel: world generation timed out")


func _run() -> void:
	var repo: String = ProjectSettings.globalize_path("res://").path_join("..").simplify_path()
	_folder = _arg("--out", repo.path_join("build/review/skein/spires"))
	var made: int = DirAccess.make_dir_recursive_absolute(_folder)
	if made != OK and made != ERR_ALREADY_EXISTS:
		push_warning("spire_reel: could not make %s (%s)" % [_folder, error_string(made)])
	get_window().size = Vector2i(WIDTH, HEIGHT)
	await get_tree().process_frame
	RunSave.stem = "user://spire_reel_save"
	var main: Node = (load("res://scenes/main.tscn") as PackedScene).instantiate()
	add_child(main)
	await _wait(1.0)
	if main.has_node("HudLayer"):
		(main.get_node("HudLayer") as CanvasLayer).visible = false
	CutsceneDirector.auto_skip = true
	var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
	_world = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
	director.set_sandbox(true)
	GameEvents.world_seed_ready.emit(SEED, [] as Array[int])
	await _await_world(_world, director)
	var sky: EnvironmentController = get_tree().get_first_node_in_group("environment_controller") as EnvironmentController
	if sky != null:
		sky.snap_to("golden")
		sky.hold_hour(10.5)
	await _wait(1.5)
	# Full-scope anchor layer for the review stills (same village spires as the slice, plus every biome).
	var plan: IslandPlan = _world.get_plan()
	var old_anchor: Node = get_tree().get_first_node_in_group("skein_anchors")
	var content: Node = old_anchor.get_parent() if old_anchor != null else _world.get_node_or_null("Island")
	if old_anchor != null:
		content.remove_child(old_anchor)
		old_anchor.queue_free()
	var anchors: SkeinAnchors = SkeinAnchors.new()
	anchors.name = "SkeinAnchors"
	content.add_child(anchors)
	anchors.build_scope(plan, "all")
	for i: int in 6:
		await get_tree().physics_frame
	await _wait(0.5)
	var spires: Array[Dictionary] = SkeinAnchors.plan_spires(plan, "all")
	_all_spires = spires
	_camera = Camera3D.new()
	_camera.far = 2600.0
	_camera.fov = 66.0
	_camera.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	add_child(_camera)
	_camera.make_current()
	var viewport: Viewport = get_viewport()
	_space = viewport.find_world_3d().direct_space_state if viewport != null else null
	_ray.collision_mask = 1 | 2 | 8
	_ray.collide_with_areas = false
	_ray.collide_with_bodies = true
	for biome: int in range(1, 5):
		var chosen: Dictionary = _choose_view(spires, biome)
		if chosen.is_empty():
			push_warning("spire_reel: no spire in biome %d" % biome)
			continue
		var target: Dictionary = chosen["entry"]
		var base: Vector3 = target["pos"]
		var height: float = float(target["height"])
		var eye_dir: Vector3 = chosen["eye_dir"]
		var eye_pos: Vector3 = base + eye_dir * 21.0
		eye_pos.y = _world.get_terrain_height_at(Vector3(eye_pos.x, 0.0, eye_pos.z)) + 1.7
		await _shot("spire_%s_eye" % BIOME_NAMES[biome], eye_pos, base + Vector3.UP * (height * 0.52))
		var mid_dir: Vector3 = chosen["far_dir"]
		var far_pos: Vector3 = base + mid_dir * 60.0
		far_pos.y = _world.get_terrain_height_at(Vector3(far_pos.x, 0.0, far_pos.z)) + 1.7
		await _shot("spire_%s_60m" % BIOME_NAMES[biome], far_pos, base + Vector3.UP * (height * 0.42))
	# Village approach: along the road from outside toward the village green.
	var approach: Vector3 = _village_road_point(plan, 118.0)
	var target_pos: Vector3 = Vector3(0.0, 2.2, 0.0)
	await _shot("village_approach_eye", approach + Vector3.UP * 1.7, target_pos)
	var far_approach: Vector3 = _village_road_point(plan, 185.0)
	await _shot("village_approach_60m", far_approach + Vector3.UP * 2.0, target_pos)
	_save_sheet()
	print("SPIRE REEL frames=%d folder=%s" % [_frames.size(), _folder])
	get_tree().quit(0 if _frames.size() >= 5 else 1)


func _choose_view(spires: Array[Dictionary], biome: int) -> Dictionary:
	var ranked: Array[Dictionary] = []
	for entry: Dictionary in spires:
		if int(entry["biome"]) != biome:
			continue
		var pos: Vector3 = entry["pos"]
		var d: float = Vector2(pos.x, pos.z).length()
		if d < 180.0 or d > 650.0:
			continue
		ranked.append(entry)
	ranked.sort_custom(func(a: Dictionary, b: Dictionary) -> bool:
		var da: float = Vector2((a["pos"] as Vector3).x, (a["pos"] as Vector3).z).length()
		var db: float = Vector2((b["pos"] as Vector3).x, (b["pos"] as Vector3).z).length()
		var sa: float = -absf(da - 390.0) * 0.02 + float(a["height"]) * 0.1
		var sb: float = -absf(db - 390.0) * 0.02 + float(b["height"]) * 0.1
		return sa > sb)
	var best: Dictionary = {}
	var best_score: float = -INF
	var tried: int = 0
	for entry: Dictionary in ranked:
		if tried >= 28:
			break
		tried += 1
		var base: Vector3 = entry["pos"]
		var height: float = float(entry["height"])
		var yaw: float = float(entry["yaw"])
		var eye_view: Dictionary = _view_score(base, height, yaw, 21.0, height * 0.52)
		var far_view: Dictionary = _view_score(base, height, yaw, 60.0, height * 0.42)
		var score: float = -float(eye_view["cost"]) - float(far_view["cost"])
		if not bool(eye_view["clear"]) or not bool(far_view["clear"]):
			score -= 500.0
		if bool(eye_view["clear"]) and bool(far_view["clear"]):
			best = {"entry": entry, "eye_dir": eye_view["dir"], "far_dir": far_view["dir"], "score": score}
			break
		if score > best_score:
			best_score = score
			best = {"entry": entry, "eye_dir": eye_view["dir"], "far_dir": far_view["dir"], "score": score}
	return best


## Best standing spot at `dist` metres around the spire: clear terrain line, no branches/walls near the lens or
## blocking the shaft, and the loom-frame crossbar seen across (not edge-on).
func _view_score(base: Vector3, height: float, yaw: float, dist: float, aim_y: float) -> Dictionary:
	var best_dir: Vector3 = Vector3.FORWARD
	var best_cost: float = INF
	var best_clear: bool = false
	var axis_z: Vector3 = Vector3(sin(yaw), 0.0, cos(yaw))
	var target_y: float = base.y + aim_y
	var low_y: float = clampf(height * 0.06, 0.9, 1.5)
	var terrain_y: float = base.y + low_y
	var target_points: Array[Vector3] = [
		base + Vector3.UP * low_y,
		base + Vector3.UP * (height * 0.52),
		base + Vector3.UP * (height * 0.88),
	]
	for i: int in 24:
		var angle: float = TAU * float(i) / 24.0
		var dir: Vector3 = Vector3(cos(angle), 0.0, sin(angle))
		var at: Vector3 = base + dir * dist
		var ground: float = _world.get_terrain_height_at(Vector3(at.x, 0.0, at.z))
		if ground < WorldGenerator.WATER_Y + 1.0:
			continue
		var cam_y: float = ground + 1.7
		var eye: Vector3 = Vector3(at.x, cam_y, at.z)
		var block: float = -INF
		for k: int in range(1, 18):
			var t: float = float(k) / 18.0
			var p: Vector3 = at.lerp(base, t)
			var g: float = _world.get_terrain_height_at(Vector3(p.x, 0.0, p.z))
			var line_y: float = lerpf(cam_y, terrain_y, t)
			block = maxf(block, g - line_y)
		var view_cost: float = 0.0
		var clear: bool = block <= 0.0
		view_cost += maxf(0.0, block + 0.2) * 60.0
		for tp: Vector3 in target_points:
			_ray.from = eye
			_ray.to = tp
			var hit: Dictionary = _space.intersect_ray(_ray)
			if not hit.is_empty():
				var hp: Vector3 = hit["position"]
				if hp.distance_to(tp) > 2.4:
					clear = false
					view_cost += 120.0
		var near_dirs: Array[Vector3] = [
			Vector3.UP, dir.rotated(Vector3.UP, 0.8), dir.rotated(Vector3.UP, -0.8),
			dir.rotated(Vector3.UP, 1.7), dir.rotated(Vector3.UP, -1.7), (dir + Vector3.UP).normalized(),
		]
		for nd: Vector3 in near_dirs:
			_ray.from = eye
			_ray.to = eye + nd * 4.2
			if not _space.intersect_ray(_ray).is_empty():
				clear = false
				view_cost += 45.0
		# See the crossbar across, not end-on.
		view_cost += (1.0 - absf(dir.dot(axis_z))) * 16.0
		var crowd: float = 0.0
		for other: Dictionary in _all_spires:
			if other["pos"] == base:
				continue
			var op: Vector3 = other["pos"]
			var d2: float = Vector2(op.x - at.x, op.z - at.z).length()
			if d2 < 11.0:
				crowd += 11.0 - d2
		var slope_cost: float = absf(_world.get_terrain_height_at(Vector3(at.x + 3.0, 0.0, at.z)) - ground) + absf(_world.get_terrain_height_at(Vector3(at.x, 0.0, at.z + 3.0)) - ground)
		var cost: float = view_cost + crowd * 0.2 + slope_cost * 1.2
		if clear and not best_clear:
			best_clear = true
			best_cost = cost
			best_dir = dir
		elif clear == best_clear and cost < best_cost:
			best_cost = cost
			best_dir = dir
	return {"dir": best_dir, "cost": best_cost, "clear": best_clear}


func _village_road_point(plan: IslandPlan, want_dist: float) -> Vector3:
	var best: Vector3 = Vector3(0.0, 0.0, want_dist)
	var best_gap: float = INF
	for road: PackedVector3Array in plan.roads:
		for q: Vector3 in road:
			var d: float = Vector2(q.x, q.z).length()
			var gap: float = absf(d - want_dist)
			if gap < best_gap and d > 70.0:
				best_gap = gap
				best = Vector3(q.x, _world.get_terrain_height_at(Vector3(q.x, 0.0, q.z)), q.z)
	return best


func _shot(shot_name: String, from: Vector3, to: Vector3) -> void:
	_camera.look_at_from_position(from, to)
	await _wait(0.35)
	await RenderingServer.frame_post_draw
	await RenderingServer.frame_post_draw
	var image: Image = get_viewport().get_texture().get_image()
	if image.get_width() != WIDTH or image.get_height() != HEIGHT:
		image.resize(WIDTH, HEIGHT, Image.INTERPOLATE_LANCZOS)
	var path: String = _folder.path_join("%s.png" % shot_name)
	image.save_png(path)
	_frames.append(image)
	_names.append(shot_name)
	print("SPIRE SHOT %s %dx%d from=%s to=%s" % [path, image.get_width(), image.get_height(), str(from), str(to)])


func _save_sheet() -> void:
	if _frames.is_empty():
		return
	var cols: int = 2
	var rows: int = int(ceil(float(_frames.size()) / float(cols)))
	var small_w: int = WIDTH / 2
	var small_h: int = HEIGHT / 2
	var sheet: Image = Image.create(small_w * cols, small_h * rows, false, _frames[0].get_format())
	for i: int in _frames.size():
		var frame: Image = _frames[i].duplicate() as Image
		frame.resize(small_w, small_h, Image.INTERPOLATE_LANCZOS)
		sheet.blit_rect(frame, Rect2i(0, 0, small_w, small_h), Vector2i(small_w * (i % cols), small_h * (i / cols)))
	var path: String = _folder.path_join("spires_contact.png")
	sheet.save_png(path)
	print("SPIRE SHEET %s %dx%d" % [path, sheet.get_width(), sheet.get_height()])

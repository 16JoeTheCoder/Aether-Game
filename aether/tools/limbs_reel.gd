extends Node3D

## Dev tool for Skein's Loom Limbs: grey-daylight contact sheets (front / back / side / three-quarter)
## and a headless numeric self-test.
##
## Renders (never headless):
##   XDG_DATA_HOME=$(mktemp -d) GDQ_CLASS=gpu-light gdq --path aether --resolution 1280x720 \
##     res://tools/limbs_reel.tscn -- --out /home/main/Documents/Aether-Game/build/review/skein/limbs
##
## Numeric self-test (headless):
##   GDQ_CLASS=cpu gdq --path aether --headless res://tools/limbs_reel.tscn -- --check

const OUT_DEFAULT: String = "/home/main/Documents/Aether-Game/build/review/skein/limbs"
const HERO_INDEX: int = 2
const VIEW_COLS: int = 4
const CELL_VIEW: Vector2i = Vector2i(480, 380)
const CELL_STRIP: Vector2i = Vector2i(320, 260)
const CELL_CLOSE: Vector2i = Vector2i(720, 540)
const VIEW_NAMES: Array[String] = ["front", "back", "side", "3/4"]

var _out: String = OUT_DEFAULT
var _body: CharacterBody3D
var _animator: HeroRigAnimator
var _limbs: SkeinLimbs
var _camera: Camera3D
var _label: Label
var _velocity: Vector3 = Vector3.ZERO
var _state: int = GameTypes.MovementState.GROUNDED
var _on_floor: bool = true
var _check_mode: bool = false
var _failed: bool = false


func _ready() -> void:
	var args: PackedStringArray = OS.get_cmdline_user_args()
	for i: int in args.size():
		var a: String = args[i]
		var nxt: String = args[i + 1] if i + 1 < args.size() else ""
		if a == "--check":
			_check_mode = true
		elif a == "--out" and not nxt.is_empty():
			_out = nxt
		elif a.begins_with("--out="):
			_out = a.substr(6)
	if _check_mode:
		_run_check()
		return
	DirAccess.make_dir_recursive_absolute(_out)
	_stage()
	_run.call_deferred()


# ---------------------------------------------------------------------------------------------------
# Stage

func _stage() -> void:
	var world: WorldEnvironment = WorldEnvironment.new()
	world.environment = Environment.new()
	world.environment.background_mode = Environment.BG_COLOR
	world.environment.background_color = Color(0.52, 0.57, 0.62)
	world.environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	world.environment.ambient_light_color = Color(0.78, 0.82, 0.88)
	world.environment.ambient_light_energy = 0.85
	add_child(world)
	var sun: DirectionalLight3D = DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-46, 32, 0)
	sun.light_energy = 1.15
	sun.shadow_enabled = true
	add_child(sun)
	var fill: DirectionalLight3D = DirectionalLight3D.new()
	fill.rotation_degrees = Vector3(-28, -142, 0)
	fill.light_energy = 0.35
	fill.shadow_enabled = false
	add_child(fill)
	var checker: ShaderMaterial = ShaderMaterial.new()
	checker.shader = Shader.new()
	checker.shader.code = "shader_type spatial; varying vec3 w; void vertex(){ w = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; } void fragment(){ vec2 c = floor(w.xz + 0.001); ALBEDO = mix(vec3(0.32), vec3(0.43), mod(c.x + c.y, 2.0)); ROUGHNESS = 1.0; }"
	var slab: MeshInstance3D = Fx.mesh(Fx.box(Vector3(400, 1, 400)), checker)
	slab.position = Vector3(0, -0.5, 0)
	add_child(slab)
	_body = CharacterBody3D.new()
	add_child(_body)
	_animator = (load("res://scripts/player/skein_animator.gd") as Script).new() as HeroRigAnimator
	_animator.configure(Roster.hero_kit(HERO_INDEX))
	_body.add_child(_animator)
	_animator.apply_palette(0)
	_limbs = SkeinLimbs.new()
	_limbs.name = "SkeinLimbs"
	_limbs.process_mode = Node.PROCESS_MODE_DISABLED
	_animator.get_socket("back_flaps").add_child(_limbs)
	_limbs.setup(Roster.hero_kit(HERO_INDEX))
	_camera = Camera3D.new()
	_camera.fov = 34.0
	_camera.near = 0.05
	add_child(_camera)
	var layer: CanvasLayer = CanvasLayer.new()
	add_child(layer)
	_label = Label.new()
	_label.position = Vector2(240, 12)
	_label.add_theme_font_size_override("font_size", 30)
	_label.add_theme_color_override("font_color", Color(1.0, 0.97, 0.9))
	_label.add_theme_color_override("font_outline_color", Color.BLACK)
	_label.add_theme_constant_override("outline_size", 8)
	layer.add_child(_label)
	_camera.current = true


func _physics_process(delta: float) -> void:
	if _animator == null or _check_mode:
		return
	_body.global_position += _velocity * delta
	_animator.update_pose(_state, _velocity, 0.0, _on_floor, 0.6, delta)


func _rest() -> void:
	_velocity = Vector3.ZERO
	_state = GameTypes.MovementState.GROUNDED
	_on_floor = true
	_body.global_position = Vector3.ZERO
	_animator.set_hit_phase(GameTypes.HitPhase.NONE)


func _wait(seconds: float) -> void:
	await get_tree().create_timer(seconds).timeout


# ---------------------------------------------------------------------------------------------------
# Deterministic limb stepping (the limbs are manual in the reel so captures land on exact frames)

func _step(seconds: float, dt: float = 1.0 / 120.0) -> void:
	var left: float = seconds
	while left > 1e-6:
		var d: float = minf(dt, left)
		_limbs._process(d)
		left -= d


func _step_frames(frames: int, dt: float = 1.0 / 60.0) -> void:
	for i: int in frames:
		_limbs._process(dt)


func _limbs_reset() -> void:
	_limbs.call("retract")
	_step(0.6, 1.0 / 60.0)


func _limbs_deploy() -> void:
	_limbs.deploy()
	_step(0.8, 1.0 / 60.0)


func _half_deploy() -> void:
	_limbs.retract()
	_step(0.6, 1.0 / 60.0)
	_limbs.deploy()
	_step_frames(6, 1.0 / 60.0)


func _set_charge(v: float) -> void:
	# Manual process mode: set_charge applies at once when not processing.
	_limbs.set_charge(v)


# ---------------------------------------------------------------------------------------------------
# Camera & captures

func _place_camera(view: String, dist: float, height: float, target_y: float) -> void:
	var at: Vector3 = _body.global_position + Vector3(0.0, target_y, 0.0)
	var offset: Vector3
	match view:
		"front":
			offset = Vector3(0.0, height, dist)
		"back":
			offset = Vector3(0.0, height, -dist)
		"side":
			offset = Vector3(dist, height, 0.0)
		"back34":
			offset = Vector3(dist * 0.72, height, -dist * 0.72)
		"close_back":
			offset = Vector3(dist * 0.62, height, -dist * 0.78)
		"close_front":
			offset = Vector3(dist * 0.72, height, dist * 0.64)
		"close_strike":
			offset = Vector3(dist * 0.78, height, dist * 0.58)
		_:
			offset = Vector3(dist * 0.70, height, dist * 0.70)
	_camera.global_position = at + offset
	_camera.look_at(at)


func _grab(cell: Vector2i, caption: String) -> Image:
	_label.text = caption
	await get_tree().process_frame
	await RenderingServer.frame_post_draw
	var shot: Image = get_viewport().get_texture().get_image()
	if shot.get_format() != Image.FORMAT_RGB8:
		shot.convert(Image.FORMAT_RGB8)
	var w: int = shot.get_width()
	var h: int = shot.get_height()
	var scale: float = maxf(float(cell.x) / float(w), float(cell.y) / float(h))
	var nw: int = maxi(cell.x, int(round(float(w) * scale)))
	var nh: int = maxi(cell.y, int(round(float(h) * scale)))
	shot.resize(nw, nh, Image.INTERPOLATE_BILINEAR)
	var crop: Image = shot.get_region(Rect2i((nw - cell.x) / 2, (nh - cell.y) / 2, cell.x, cell.y))
	return crop


func _save_sheet(name: String, cols: int, cell: Vector2i, cells: Array[Image]) -> void:
	var rows: int = int(ceil(float(cells.size()) / float(cols)))
	var sheet: Image = Image.create(cols * cell.x, rows * cell.y, false, Image.FORMAT_RGB8)
	for i: int in cells.size():
		sheet.blit_rect(cells[i], Rect2i(Vector2i.ZERO, cell), Vector2i((i % cols) * cell.x, (i / cols) * cell.y))
	var path: String = _out.path_join(name)
	sheet.save_png(path)
	print("LIMBS REEL saved ", path, " ", sheet.get_width(), "x", sheet.get_height())


func _strike_target(index: int, heavy: bool = false) -> Vector3:
	var base: Vector3 = _body.global_position
	if heavy:
		return base + Vector3(0.55, 2.42, 0.48)
	match index:
		0:
			return base + Vector3(-1.00, 1.15, 1.15)
		1:
			return base + Vector3(1.05, 1.30, 1.10)
		2:
			return base + Vector3(-1.05, 0.70, 0.95)
		_:
			return base + Vector3(1.10, 0.85, 1.00)


func _run() -> void:
	await _wait(0.6)
	# ---- Sheet 1: state views x front / back / side / three-quarter ------------------------------
	var states: Array[String] = ["retracted", "half deployed", "deployed idle", "running", "mid-air"]
	var cells: Array[Image] = []
	for st_i: int in states.size():
		var st: String = states[st_i]
		_rest()
		await _wait(0.35)
		match st:
			"retracted":
				_limbs_reset()
				_limbs.retract()
				_set_charge(0.0)
			"half deployed":
				_set_charge(0.0)
				_half_deploy()
			"deployed idle":
				_set_charge(0.35)
				_limbs_reset()
				_limbs_deploy()
				_step(0.6, 1.0 / 60.0)
			"running":
				_set_charge(0.35)
				_limbs_reset()
				_limbs_deploy()
				_step(0.6, 1.0 / 60.0)
				_velocity = Vector3(0.0, 0.0, 14.5)
				_body.global_position = Vector3.ZERO
				await _wait(0.65)
			"mid-air":
				_set_charge(0.35)
				_limbs_reset()
				_limbs_deploy()
				_step(0.6, 1.0 / 60.0)
				_on_floor = false
				_state = GameTypes.MovementState.HOVER
				_velocity = Vector3(0.0, 1.5, 7.0)
				_body.global_position = Vector3.ZERO
				await _wait(0.45)
		for v: String in VIEW_NAMES:
			_place_camera(v, 6.6, 1.15, 1.08)
			var cap: Image = await _grab(CELL_VIEW, "%s · %s" % [st, v])
			cells.append(cap)
	_save_sheet("limbs_views.png", VIEW_COLS, CELL_VIEW, cells)

	# ---- Sheet 2: each limb mid-strike, heavy strike, views --------------------------------------
	_rest()
	await _wait(0.45)
	_limbs_reset()
	_limbs_deploy()
	_step(0.6, 1.0 / 60.0)
	_set_charge(0.7)
	cells = []
	var strike_names: Array[String] = ["limb 0 strike", "limb 1 strike", "limb 2 strike", "limb 3 strike", "limb 1 heavy"]
	for si: int in strike_names.size():
		var idx: int = si if si < 4 else 1
		var heavy: bool = si == 4
		for v: String in VIEW_NAMES:
			# Reset to neutral idle, wind up and stop on the hit frame.
			_step(0.4, 1.0 / 60.0)
			_limbs.strike(idx, _strike_target(idx, heavy), heavy)
			_step(0.1325, 1.0 / 240.0)
			_place_camera(v, 6.6, 1.15, 1.08)
			var cap: Image = await _grab(CELL_VIEW, "%s · %s" % [strike_names[si], v])
			cells.append(cap)
	_save_sheet("limbs_strikes.png", VIEW_COLS, CELL_VIEW, cells)

	# ---- Sheet 3: 12-frame deploy strip ----------------------------------------------------------
	_rest()
	await _wait(0.4)
	_limbs_reset()
	_limbs.retract()
	_set_charge(0.3)
	_step(0.2, 1.0 / 60.0)
	_limbs.deploy()
	cells = []
	for f: int in 12:
		_place_camera("back34", 5.6, 1.1, 1.20)
		var cap: Image = await _grab(CELL_STRIP, "deploy %d/12  t=%.2fs" % [f + 1, float(f) * 0.034])
		cells.append(cap)
		_step(0.034, 1.0 / 120.0)
	_save_sheet("limbs_strip_deploy.png", 6, CELL_STRIP, cells)

	# ---- Sheet 4: 12-frame strike strip ----------------------------------------------------------
	_limbs_deploy()
	_step(0.4, 1.0 / 60.0)
	_set_charge(0.8)
	_limbs.strike(1, _strike_target(1, true), true)
	cells = []
	for f: int in 12:
		_place_camera("front34", 5.6, 1.15, 1.15)
		var cap: Image = await _grab(CELL_STRIP, "strike 1 (heavy) %d/12  t=%.3fs" % [f + 1, float(f) * 0.026])
		cells.append(cap)
		_step(0.026, 1.0 / 120.0)
	_save_sheet("limbs_strip_strike.png", 6, CELL_STRIP, cells)

	# ---- Sheet 5: close-ups ----------------------------------------------------------------------
	_rest()
	await _wait(0.4)
	_limbs_reset()
	_limbs_deploy()
	_step(0.7, 1.0 / 60.0)
	_set_charge(0.25)
	cells = []
	_place_camera("close_back", 3.4, 0.55, 1.42)
	cells.append(await _grab(CELL_CLOSE, "deployed · rear close-up (harness, mounts, joints)"))
	_place_camera("close_front", 4.2, 0.65, 1.20)
	cells.append(await _grab(CELL_CLOSE, "deployed · front 3/4 close-up (blade, notch, silk wraps)"))
	_place_camera("side", 3.5, 0.35, 1.30)
	cells.append(await _grab(CELL_CLOSE, "deployed · blade tip close-up"))
	_limbs.strike(0, _strike_target(0), false)
	_step(0.1325, 1.0 / 240.0)
	_place_camera("close_strike", 4.6, 0.75, 1.10)
	cells.append(await _grab(CELL_CLOSE, "limb 0 mid-strike · close-up"))
	_save_sheet("limbs_closeup.png", 2, CELL_CLOSE, cells)

	print("LIMBS REEL done")
	get_tree().quit()


# ---------------------------------------------------------------------------------------------------
# Numeric self-test (--check, headless)

func _make_limbs(parent: Node3D) -> SkeinLimbs:
	var limbs: SkeinLimbs = SkeinLimbs.new()
	limbs.process_mode = Node.PROCESS_MODE_DISABLED
	parent.add_child(limbs)
	limbs.setup(Roster.hero_kit(HERO_INDEX))
	return limbs


func _all_finite(limbs: SkeinLimbs) -> bool:
	for i: int in SkeinLimbs.LIMB_COUNT:
		if not limbs.tip(i).is_finite():
			return false
	return true


func _run_check() -> void:
	print("LIMBS CHECK start (headless)")
	var kit: HeroKitResource = Roster.hero_kit(HERO_INDEX)
	# 1) 200 random reachable targets, all four limbs, hit frame accuracy + signal.
	var rig: Node3D = Node3D.new()
	rig.position = Vector3(2.0, 0.5, -1.5)
	rig.rotation.y = 0.7
	add_child(rig)
	var limbs: SkeinLimbs = _make_limbs(rig)
	limbs.deploy()
	limbs.process_mode = Node.PROCESS_MODE_DISABLED
	# Step until fully out.
	for k: int in 180:
		limbs._process(1.0 / 120.0)
	var out_after: bool = limbs.is_out()
	var hits: Array[Vector3] = []
	var hit_indices: Array[int] = []
	limbs.struck.connect(func(index: int, at: Vector3) -> void:
		hit_indices.append(index)
		hits.append(at))
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = 20270101
	var max_err: float = 0.0
	var sum_err: float = 0.0
	var worst: float = 0.0
	var reachable: int = 200
	var failed_targets: int = 0
	var signal_ok: int = 0
	var nan_seen: bool = false
	var dt: float = 1.0 / 240.0
	for n: int in reachable:
		var idx: int = n % SkeinLimbs.LIMB_COUNT
		var hip_world: Vector3 = limbs.to_global(SkeinLimbs.HIPS[idx])
		var dir: Vector3 = Vector3.ZERO
		while dir.length_squared() < 0.01:
			dir = Vector3(rng.randf_range(-1.0, 1.0), rng.randf_range(-1.0, 1.0), rng.randf_range(-1.5, 1.5))
		dir = dir.normalized()
		var dist: float = rng.randf_range(0.9, SkeinLimbs.REACH - 0.02)
		var target: Vector3 = hip_world + dir * dist
		var heavy: bool = (n % 5) == 0
		var before: int = hit_indices.size()
		limbs.strike(idx, target, heavy)
		var guard: int = 0
		while hit_indices.size() == before and guard < 400:
			limbs._process(dt)
			guard += 1
		if not _all_finite(limbs):
			nan_seen = true
		var tip_now: Vector3 = limbs.tip(idx)
		var err: float = tip_now.distance_to(target)
		if hit_indices.size() > before:
			if hit_indices[hit_indices.size() - 1] == idx and hits[hits.size() - 1].distance_to(target) < 0.0001:
				signal_ok += 1
		max_err = maxf(max_err, err)
		sum_err += err
		worst = maxf(worst, err)
		if err > 0.05:
			failed_targets += 1
		# Let the limb finish its recover before the next strike.
		for k2: int in 80:
			limbs._process(dt)
			if limbs._strike_t[idx] < 0.0:
				break
		if not _all_finite(limbs):
			nan_seen = true
	print("LIMBS CHECK reach: deploy_out=%s targets=%d failed=%d signal_ok=%d max_err_m=%.5f mean_err_m=%.5f nan=%s" % [
		str(out_after), reachable, failed_targets, signal_ok, max_err, sum_err / float(reachable), str(nan_seen)])
	var pass_targets: bool = failed_targets == 0 and not nan_seen and signal_ok == reachable
	rig.queue_free()

	# 2) Deploy end pose across 30 / 60 / 144 fps (within 2 cm).
	var poses: Dictionary = {}
	var nan_fps: bool = false
	for fps: int in [30, 60, 144]:
		var holder: Node3D = Node3D.new()
		holder.position = Vector3(-1.5, 0.2, 2.0)
		holder.rotation.y = -0.4
		add_child(holder)
		var l2: SkeinLimbs = _make_limbs(holder)
		l2.deploy()
		l2.process_mode = Node.PROCESS_MODE_DISABLED
		var steps: int = int(round(0.9 * float(fps)))
		var step_dt: float = 1.0 / float(fps)
		for k: int in steps:
			l2._process(step_dt)
		var tips: Array[Vector3] = []
		for i: int in SkeinLimbs.LIMB_COUNT:
			tips.append(l2.tip(i))
		if not _all_finite(l2):
			nan_fps = true
		poses[fps] = tips
		print("LIMBS CHECK fps=%d out=%s visible=%s tip0=%s" % [fps, str(l2.is_out()), str(l2._limbs[0].visible), str(tips[0])])
		holder.queue_free()
	var max_delta: float = 0.0
	var pairs: Array[Array] = [[30, 60], [60, 144], [30, 144]]
	for pair: Array in pairs:
		var a: Array[Vector3] = poses[pair[0]] as Array[Vector3]
		var b: Array[Vector3] = poses[pair[1]] as Array[Vector3]
		var m: float = 0.0
		for i: int in SkeinLimbs.LIMB_COUNT:
			m = maxf(m, a[i].distance_to(b[i]))
		print("LIMBS CHECK fps_delta %d vs %d max_m=%.5f" % [pair[0], pair[1], m])
		max_delta = maxf(max_delta, m)
	var pass_fps: bool = max_delta <= 0.02 and not nan_fps
	print("LIMBS CHECK summary: targets_pass=%s fps_pass=%s max_err_m=%.5f max_fps_delta_m=%.5f nan=%s" % [
		str(pass_targets), str(pass_fps), max_err, max_delta, str(nan_seen or nan_fps)])
	print("LIMBS CHECK Result: %s" % ("OK" if pass_targets and pass_fps else "FAILED"))
	get_tree().quit(0 if pass_targets and pass_fps else 1)

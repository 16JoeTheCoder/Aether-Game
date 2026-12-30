extends Node3D

## Dev tool: every action of a hero on an empty stage, numbered, as a sheet of stills and as a video.
## godot --path aether --disable-vsync --resolution 960x540 res://tools/hero_reel.tscn -- --hero=1 --out=<dir> [--only=swing_a,sprint] [--no-video]
## Sheet columns: start, half-way to the contact, contact, just after, end of the move, 0.25 s later.

const ANIMATORS: Array[String] = ["hero_rig_animator", "tempest_animator", "skein_animator", "ringwright_animator", "rootcaller_animator", "hexhand_animator"]
const LETTERS: Array[String] = ["P", "T", "S", "R", "C", "H"]
const CELL: Vector2i = Vector2i(320, 270)
const COMMON: Array[String] = ["idle", "walk", "jog", "sprint", "stop", "slope", "takeoff", "freefall", "landing", "landing_heavy", "landing_roll", "hit_react_l", "hit_react_r", "hit_react_back", "knockdown"]
const SKIP: Array[String] = ["idle_grounded", "idle_var_a", "idle_var_b", "walk", "jog", "run_sprint", "takeoff", "takeoff_b", "takeoff_c", "freefall", "landing", "landing_heavy", "landing_roll", "hit_react_l", "hit_react_r", "hit_react_back", "tumble_back", "down_ground", "get_up"]

var _hero: int = 0
var _body: CharacterBody3D
var _animator: HeroRigAnimator
var _camera: Camera3D
var _label: Label
var _velocity: Vector3 = Vector3.ZERO
var _state: int = GameTypes.MovementState.GROUNDED
var _on_floor: bool = true
var _out: String = "user://reel"
var _video: bool = true
var _frame: int = 0
var _due: float = 0.0
var _rows: Array[Image] = []


func _ready() -> void:
	_hero = int(NetManager.option("--hero", "0"))
	_out = NetManager.option("--out", _out)
	var uargs: PackedStringArray = OS.get_cmdline_user_args()
	var out_idx: int = uargs.find("--out")
	if out_idx >= 0 and out_idx + 1 < uargs.size() and not uargs[out_idx + 1].begins_with("--"):
		_out = uargs[out_idx + 1]
	_video = not uargs.has("--no-video")
	DirAccess.make_dir_recursive_absolute(_out + "/frames")
	_stage()
	_run.call_deferred()


func _stage() -> void:
	var world: WorldEnvironment = WorldEnvironment.new()
	world.environment = Environment.new()
	world.environment.background_mode = Environment.BG_COLOR
	world.environment.background_color = Color(0.5, 0.56, 0.62)
	world.environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	world.environment.ambient_light_color = Color(0.75, 0.8, 0.9)
	world.environment.ambient_light_energy = 0.7
	add_child(world)
	var sun: DirectionalLight3D = DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48, 35, 0)
	sun.shadow_enabled = true
	add_child(sun)
	var checker: ShaderMaterial = ShaderMaterial.new()
	checker.shader = Shader.new()
	checker.shader.code = "shader_type spatial; varying vec3 w; void vertex(){ w = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; } void fragment(){ vec2 c = floor(w.xz + 0.001); ALBEDO = mix(vec3(0.3), vec3(0.42), mod(c.x + c.y, 2.0)); ROUGHNESS = 1.0; }"
	for part: Array in [[Vector3(400, 1, 400), Vector3(0, -0.5, 0), 0.0], [Vector3(8, 1, 8), Vector3(-30, 0, 0), 20.0]]:
		var slab: StaticBody3D = StaticBody3D.new()
		slab.collision_layer = 1
		slab.position = part[1]
		slab.rotation_degrees = Vector3(0, 0, part[2])
		slab.add_child(Fx.mesh(Fx.box(part[0]), checker))
		slab.add_child(Fx.box_collider(part[0]))
		add_child(slab)
	_body = CharacterBody3D.new()
	add_child(_body)
	_animator = (load("res://scripts/player/%s.gd" % ANIMATORS[_hero]) as Script).new() as HeroRigAnimator
	_animator.configure(Roster.hero_kit(_hero))
	_body.add_child(_animator)
	_camera = Camera3D.new()
	_camera.fov = 31.0
	add_child(_camera)
	var layer: CanvasLayer = CanvasLayer.new()
	_label = Label.new()
	_label.position = Vector2(176, 10)
	_label.add_theme_font_size_override("font_size", 34)
	_label.add_theme_color_override("font_outline_color", Color.BLACK)
	_label.add_theme_constant_override("outline_size", 8)
	layer.add_child(_label)
	add_child(layer)


func _physics_process(delta: float) -> void:
	if _animator == null:
		return
	_body.global_position += _velocity * delta
	_animator.update_pose(_state, _velocity, 0.0, _on_floor, 0.6, delta)


func _process(delta: float) -> void:
	# Three quarters from the front, following the hero.
	var at: Vector3 = _body.global_position + Vector3.UP * 0.95
	_camera.global_position = at + Vector3(3.3, 0.5, 3.4)
	_camera.look_at(at)
	_due += delta
	if _video and _due >= 1.0 / 30.0:
		_due = fmod(_due, 1.0 / 30.0)
		get_viewport().get_texture().get_image().save_jpg("%s/frames/%05d.jpg" % [_out, _frame], 0.85)
		_frame += 1


func _wait(seconds: float) -> void:
	await get_tree().create_timer(seconds).timeout


func _still(row: Image, column: int) -> void:
	await RenderingServer.frame_post_draw
	var shot: Image = get_viewport().get_texture().get_image()
	shot.resize(CELL.y * shot.get_width() / shot.get_height(), CELL.y)
	row.blit_rect(shot, Rect2i(Vector2i((shot.get_width() - CELL.x) / 2, 0), CELL), Vector2i(CELL.x * column, 0))


func _rest() -> void:
	_velocity = Vector3.ZERO
	_state = GameTypes.MovementState.GROUNDED
	_on_floor = true
	_body.global_position = Vector3.ZERO
	_animator.set_hit_phase(GameTypes.HitPhase.NONE)


func _run() -> void:
	await _wait(0.5)
	var only: PackedStringArray = NetManager.option("--only").split(",", false)
	var names: Array[String] = COMMON.duplicate()
	for move: String in HeroMotion.table(Roster.hero_kit(_hero).hero_id):
		if not SKIP.has(move) and not move.begins_with("_"):
			names.append(move)
	for i: int in names.size():
		if not only.is_empty() and not only.has(names[i]):
			continue
		_label.text = "%s%02d  %s" % [LETTERS[_hero], i + 1, names[i]]
		_rest()
		await _wait(0.45)
		await _act(names[i])
		print("REEL %s" % _label.text)
	if not _rows.is_empty():
		var sheet: Image = Image.create(CELL.x * 6, CELL.y * _rows.size(), false, _rows[0].get_format())
		for i: int in _rows.size():
			sheet.blit_rect(_rows[i], Rect2i(Vector2i.ZERO, _rows[i].get_size()), Vector2i(0, CELL.y * i))
		sheet.save_jpg("%s/%s.jpg" % [_out, String(Roster.hero_kit(_hero).display_name).to_lower()], 0.88)
	CreatureAnims.release()
	HeroMotion.release()
	get_tree().quit()


## Six stills at the given seconds after `begin`.
func _record(times: Array[float]) -> void:
	var row: Image = Image.create(CELL.x * 6, CELL.y, false, get_viewport().get_texture().get_image().get_format())
	var began: int = Time.get_ticks_msec()
	for i: int in times.size():
		while Time.get_ticks_msec() - began < times[i] * 1000.0:
			await get_tree().process_frame
		await _still(row, i)
	_rows.append(row)


func _act(name: String) -> void:
	var even: Array[float] = [0.1, 0.25, 0.4, 0.55, 0.7, 0.85]
	match name:
		"idle":
			await _record([0.0, 0.5, 1.0, 1.5, 2.0, 2.5])
		"walk", "jog", "sprint":
			_velocity.z = {"walk": 1.6, "jog": 5.3, "sprint": 14.5}[name]
			await _wait(0.5)
			await _record([0.0, 0.07, 0.14, 0.21, 0.28, 0.35])
		"stop":
			_velocity.z = 14.5
			await _wait(0.7)
			_velocity.z = 0.0
			await _record([0.0, 0.06, 0.12, 0.2, 0.3, 0.5])
		"slope":
			_body.global_position = Vector3(-30, 0.5 / cos(deg_to_rad(20.0)), 0)
			await _wait(0.35)
			await _record(even)
		"takeoff":
			_velocity.y = 7.0
			_on_floor = false
			_state = GameTypes.MovementState.HOVER
			await _record(even)
		"freefall":
			_on_floor = false
			_velocity.y = -0.5
			await _wait(0.6)
			await _record(even)
		"landing", "landing_heavy", "landing_roll":
			var fall: float = {"landing": 7.0, "landing_heavy": 22.0, "landing_roll": 11.0}[name]
			_on_floor = false
			_body.global_position.y = fall * 0.4
			_velocity = Vector3(0, -fall, 12.0 if name == "landing_roll" else 0.0)
			await _wait(0.4)
			_body.global_position.y = 0.0
			_velocity.y = 0.0
			_on_floor = true
			await _record([0.0, 0.08, 0.16, 0.3, 0.5, 0.8])
		"knockdown":
			_state = GameTypes.MovementState.RAGDOLL
			_on_floor = false
			_animator.set_hit_phase(GameTypes.HitPhase.LAUNCH, Vector3.BACK)
			_velocity.z = -9.0
			await _wait(0.5)
			_velocity = Vector3.ZERO
			_animator.set_hit_phase(GameTypes.HitPhase.DOWN, Vector3.BACK)
			await _wait(0.6)
			_animator.set_hit_phase(GameTypes.HitPhase.GET_UP, Vector3.BACK)
			get_tree().create_timer(0.65).timeout.connect(func() -> void:
				_state = GameTypes.MovementState.GROUNDED
				_on_floor = true
				_animator.set_hit_phase(GameTypes.HitPhase.NONE))
			await _record([0.0, 0.15, 0.3, 0.45, 0.65, 1.0])
		_:
			var spec: Dictionary = HeroMotion.table(Roster.hero_kit(_hero).hero_id).get(name, {}) as Dictionary
			var player: AnimationPlayer = _animator.get_animation_player()
			var length: float = player.get_animation(name).length if player.has_animation(name) else 0.6
			var hit: float = float(spec.get("hit_s", length * 0.4))
			_animator.play_once(name, length)
			await _record([0.0, hit * 0.5, hit, hit + 0.08, length, length + 0.25])
			# The same move on the run: the legs must not stop.
			if str(spec.get("body", "")) == "auto":
				_velocity.z = 8.0
				await _wait(0.5)
				_animator.play_once(name, length)
				await _record([0.0, hit * 0.5, hit, hit + 0.08, length, length + 0.25])

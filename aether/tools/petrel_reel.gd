extends Node3D

## Dev tool: what Petrel looks like in the air and under arms, as contact sheets. Every row is one piece of motion played
## in real time through PetrelAnimator.update_pose, as the controller does it; every tile is a moment of it.
##
##   gdq --path aether --resolution 640x360 res://tools/petrel_reel.tscn -- --part hover|fly|pace|arms --out <dir> [--side]
##
## Live pictures of his weapons in the world come from petrel_pass_check.tscn --part=arms --out=<dir>.

const TILE: Vector2i = Vector2i(300, 300)
const S: Dictionary = {"hang": GameTypes.MovementState.HOVER, "cruise": GameTypes.MovementState.FLIGHT_CRUISE, "boost": GameTypes.MovementState.FLIGHT_BOOST, "ground": GameTypes.MovementState.GROUNDED}

## [label, seconds to get into it, seconds filmed, steps]. Step: [from second, state, velocity (his left, up, ahead), turn rad/s, action].
var _parts: Dictionary = {
	"hover": [
		["hover (three idles)", 0.8, 13.0, [[0.0, "hang", Vector3.ZERO, 0.0, ""]]],
		["drift ahead", 0.6, 1.4, [[0.0, "hang", Vector3(0, 0, 11), 0.0, ""]]],
		["drift back", 0.6, 1.4, [[0.0, "hang", Vector3(0, 0, -11), 0.0, ""]]],
		["strafe left", 0.6, 1.4, [[0.0, "hang", Vector3(11, 0, 0), 0.0, ""]]],
		["strafe right", 0.6, 1.4, [[0.0, "hang", Vector3(-11, 0, 0), 0.0, ""]]],
		["rise, sink", 0.5, 2.0, [[0.0, "hang", Vector3(0, 10, 0), 0.0, ""], [1.4, "hang", Vector3(0, -10, 0), 0.0, ""]]],
	],
	"fly": [
		["cruise", 0.8, 1.6, [[0.0, "cruise", Vector3(0, 0, 30), 0.0, ""]]],
		["cruise, left turn", 0.8, 1.6, [[0.0, "cruise", Vector3(0, 0, 30), 1.6, ""]]],
		["cruise, right turn", 0.8, 1.6, [[0.0, "cruise", Vector3(0, 0, 30), -1.6, ""]]],
		["climb, dive", 0.6, 2.2, [[0.0, "cruise", Vector3(0, 20, 22), 0.0, ""], [1.5, "cruise", Vector3(0, -22, 22), 0.0, ""]]],
		["boost, left turn", 0.8, 1.6, [[0.0, "boost", Vector3(0, 0, 62), 1.4, ""]]],
		["boost climb, dive", 0.6, 2.2, [[0.0, "boost", Vector3(0, 42, 45), 0.0, ""], [1.5, "boost", Vector3(0, -42, 45), 0.0, ""]]],
	],
	"pace": [
		["takeoff", 0.4, 0.8, [[0.0, "ground", Vector3.ZERO, 0.0, ""], [0.4, "cruise", Vector3(0, 9, 0), 0.0, ""], [0.75, "cruise", Vector3.ZERO, 0.0, ""]]],
		["hover to cruise", 0.4, 1.0, [[0.0, "cruise", Vector3.ZERO, 0.0, ""], [0.45, "cruise", Vector3(0, 0, 30), 0.0, ""]]],
		["surge into boost", 0.5, 0.8, [[0.0, "cruise", Vector3(0, 0, 30), 0.0, ""], [0.5, "boost", Vector3(0, 0, 62), 0.0, ""]]],
		["brake and catch", 0.5, 1.3, [[0.0, "cruise", Vector3(0, 0, 30), 0.0, ""], [0.55, "cruise", Vector3.ZERO, 0.0, ""]]],
		["guided fall", 0.4, 1.2, [[0.0, "cruise", Vector3(0, 0, 26), 0.0, ""], [0.45, "ground", Vector3(0, -9, 18), 0.0, "guide"]]],
		["left to right", 0.6, 1.2, [[0.0, "hang", Vector3(13, 0, 0), 0.0, ""], [0.7, "hang", Vector3(-13, 0, 0), 0.0, ""]]],
	],
	"arms": [
		["pulses, hovering", 0.3, 0.7, [[0.0, "hang", Vector3.ZERO, 0.0, ""], [0.3, "hang", Vector3.ZERO, 0.0, "pulse"]]],
		["pulses, cruising", 0.5, 0.7, [[0.0, "cruise", Vector3(0, 0, 30), 0.0, ""], [0.5, "cruise", Vector3(0, 0, 30), 0.0, "pulse"]]],
		["pulses, standing", 0.3, 0.7, [[0.0, "ground", Vector3.ZERO, 0.0, ""], [0.3, "ground", Vector3.ZERO, 0.0, "pulse"]]],
		["salvo", 0.3, 0.9, [[0.0, "hang", Vector3.ZERO, 0.0, ""], [0.3, "hang", Vector3.ZERO, 0.0, "salvo"]]],
		["nova, air", 0.3, 0.95, [[0.0, "hang", Vector3.ZERO, 0.0, ""], [0.3, "hang", Vector3.ZERO, 0.0, "petrel_nova_air"]]],
		["nova, ground", 0.3, 0.95, [[0.0, "ground", Vector3.ZERO, 0.0, ""], [0.3, "ground", Vector3.ZERO, 0.0, "petrel_nova_ground"]]],
		["unibooster: ring, ride, ring off", 0.3, 1.7, [[0.0, "cruise", Vector3(0, 0, 20), 0.0, ""], [0.3, "cruise", Vector3(0, 0, 20), 0.0, "ram"], [0.6, "boost", Vector3(0, 0, 82), 0.0, ""], [1.5, "cruise", Vector3(0, 0, 50), 0.0, "ram_fold"]]],
		["unibooster: turns, guns", 1.0, 2.0, [[0.0, "cruise", Vector3(0, 0, 20), 0.0, "ram"], [0.35, "boost", Vector3(0, 0, 82), 1.5, ""], [1.6, "boost", Vector3(0, 0, 82), -1.5, ""], [2.2, "boost", Vector3(0, 0, 82), 0.0, "pulse"]]],
		["unibooster: point, strike, out", 1.0, 1.9, [[0.0, "cruise", Vector3(0, 0, 20), 0.0, "ram"], [0.35, "boost", Vector3(0, 0, 82), 0.0, ""], [1.2, "boost", Vector3(0, 0, 104), 0.0, "point"], [2.1, "cruise", Vector3(0, 7, -18), 0.0, "ram_out"]]],
		["unibeam, air", 0.3, 1.5, [[0.0, "hang", Vector3.ZERO, 0.0, ""], [0.3, "hang", Vector3.ZERO, 0.0, "petrel_unibeam_charge"], [0.9, "hang", Vector3.ZERO, 0.0, "petrel_unibeam"]]],
		["unibeam, ground", 0.3, 1.5, [[0.0, "ground", Vector3.ZERO, 0.0, ""], [0.3, "ground", Vector3.ZERO, 0.0, "petrel_unibeam_charge_ground"], [0.9, "ground", Vector3.ZERO, 0.0, "petrel_unibeam_ground"]]],
	],
}
var _animator: PetrelAnimator
var _view: SubViewport
var _camera: Camera3D
var _yaw: float = 0.0
var _speed: Vector3 = Vector3.ZERO
var _shots: float = 0.0
var _right: bool = false


func _ready() -> void:
	_run.call_deferred()


func _arg(key: String, fallback: String) -> String:
	var args: PackedStringArray = OS.get_cmdline_user_args()
	var at: int = args.find(key)
	return args[at + 1] if at >= 0 and at + 1 < args.size() else fallback


func _stage() -> void:
	_view = SubViewport.new()
	_view.size = TILE
	_view.own_world_3d = true
	_view.msaa_3d = Viewport.MSAA_4X
	_view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	add_child(_view)
	var env: Environment = Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.17, 0.2, 0.25)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.75, 0.82, 0.95)
	env.ambient_light_energy = 0.75
	env.glow_enabled = true
	env.glow_intensity = 0.5
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	var world: WorldEnvironment = WorldEnvironment.new()
	world.environment = env
	_view.add_child(world)
	var sun: DirectionalLight3D = DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-42, 30, 0)
	sun.light_energy = 1.5
	_view.add_child(sun)
	_camera = Camera3D.new()
	_camera.fov = 40.0
	_view.add_child(_camera)
	_animator = PetrelAnimator.new()
	_animator.configure(Roster.hero_kit(0))
	_view.add_child(_animator)


func _run() -> void:
	var part: String = _arg("--part", "hover")
	var out: String = _arg("--out", "/tmp/petrel_reel")
	var cols: int = 8
	DirAccess.make_dir_recursive_absolute(out)
	_stage()
	await get_tree().create_timer(0.6).timeout
	_animator.set_origin_tier(2)
	var rows: Array = _parts[part]
	var sheet: Image = Image.create(TILE.x * cols, TILE.y * rows.size(), false, Image.FORMAT_RGB8)
	for r: int in rows.size():
		var row: Array = rows[r]
		_yaw = 0.0
		_speed = (row[3][0] as Array)[2]
		_animator.set_guided_fall(false)
		_animator.play_once("", 0.0)
		_animator.play_upper("", 0.0)
		_animator.set_ram(false)
		_animator.set_lance(false)
		var clock: float = 0.0
		var step: int = -1
		var shot: int = 0
		_shots = -1.0
		while shot < cols:
			var delta: float = get_process_delta_time()
			var steps: Array = row[3]
			if step + 1 < steps.size() and clock >= float((steps[step + 1] as Array)[0]):
				step += 1
				_act(str((steps[step] as Array)[4]))
			var now: Array = steps[maxi(step, 0)]
			_yaw = wrapf(_yaw + float(now[3]) * delta, -PI, PI)
			_speed = _speed.move_toward(now[2], 90.0 * delta if not ["ram_out"].has(str(now[4])) else 900.0 * delta)
			var world_speed: Vector3 = Basis(Vector3.UP, _yaw) * _speed
			if _shots >= 0.0:
				_shots -= delta
				if _shots < 0.0:
					_shots = 0.2
					_right = not _right
					_animator.pulse(_right, Basis(Vector3.UP, _yaw) * Vector3(0.05, 0.1, 1.0))
			_animator.set_look(Basis(Vector3.UP, _yaw) * Vector3(0, 0, 1))
			_animator.update_pose(int(S[now[1]]), world_speed, _yaw, str(now[1]) == "ground" and str(now[4]) != "guide", deg_to_rad(40.0), delta)
			_look()
			clock += delta
			await get_tree().process_frame
			if clock >= float(row[1]) + float(row[2]) * shot / cols:
				await RenderingServer.frame_post_draw
				var image: Image = _view.get_texture().get_image()
				image.convert(Image.FORMAT_RGB8)
				sheet.blit_rect(image, Rect2i(Vector2i.ZERO, TILE), Vector2i(shot * TILE.x, r * TILE.y))
				shot += 1
		print("REEL %s row %d: %s" % [part, r, row[0]])
	sheet.save_png("%s/petrel_%s_%s.png" % [out, part, _arg("--side", "back")])
	print("REEL saved %s/petrel_%s_%s.png" % [out, part, _arg("--side", "back")])
	get_tree().quit()


func _act(what: String) -> void:
	_animator.set_guided_fall(what == "guide")
	match what:
		"", "guide":
			pass
		"pulse":
			_shots = 0.0
		"salvo":
			_animator.open_hatches(0.55)
			_animator.play_upper("petrel_salvo", 0.62)
		"ram":
			_animator.set_ram(true)
			_animator.play_once("petrel_ram_in", 0.34, true)
		"ram_fold":
			_animator.set_ram(false)
			_animator.play_once("", 0.0)
		"point":
			_animator.set_lance(true)
			_animator.play_once("petrel_ram", 2.0, true)
		"ram_out":
			_animator.set_ram(false)
			_animator.set_lance(false)
			_animator.play_once("petrel_ram_out", 0.62, true)
		_:
			_animator.play_once(what, 1.0, not what.ends_with("_ground"))


## Behind his shoulder as in the game, or from the front side.
func _look() -> void:
	var from: Vector3 = {"back": Vector3(1.9, 1.1, -3.6), "front": Vector3(2.3, 0.8, 3.4), "side": Vector3(4.0, 0.3, 0.2)}[_arg("--side", "back")]
	_camera.global_position = Vector3(0, 0.95, 0) + Basis(Vector3.UP, _yaw) * from
	_camera.look_at(Vector3(0, 0.95, 0))

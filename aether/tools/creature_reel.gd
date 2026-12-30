extends Node3D

## Dev tool: enemies, beasts and dwarves on an empty stage, driven the way the game drives their pictures.
## godot --path aether --disable-vsync --resolution 960x540 res://tools/creature_reel.tscn -- --out=<dir>
## `--lineup` instead draws every roaming species side by side behind a hero-sized post.
## One sheet per creature: a row each for walking pace, running pace, an attack (contact in column 4), a hit, death.

const CELL: Vector2i = Vector2i(320, 270)
const WINDUP: float = 0.42
## [name, gimmick, beast species, net id]
const CAST: Array = [["riftling_a", 0, "", 1], ["riftling_b", 0, "", 2], ["leech", 4, "", 3], ["sentinel", 3, "", 4],
	["wolf", 0, "wolf_mutated", 5], ["bull", 0, "bull_mutated", 6], ["stag", 0, "stag_mutated", 7]]

var _camera: Camera3D
var _out: String = "user://reel"
var _body: EnemyBase
var _speed: float = 0.0


func _ready() -> void:
	_out = NetManager.option("--out", _out)
	DirAccess.make_dir_recursive_absolute(_out)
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
	add_child(sun)
	var checker: ShaderMaterial = ShaderMaterial.new()
	checker.shader = Shader.new()
	checker.shader.code = "shader_type spatial; varying vec3 w; void vertex(){ w = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; } void fragment(){ vec2 c = floor(w.xz + 0.001); ALBEDO = mix(vec3(0.3), vec3(0.42), mod(c.x + c.y, 2.0)); ROUGHNESS = 1.0; }"
	add_child(Fx.mesh(Fx.box(Vector3(2000, 0.1, 2000)), checker))
	(get_child(-1) as Node3D).position.y = -0.05
	_camera = Camera3D.new()
	_camera.fov = 31.0
	add_child(_camera)


func _physics_process(delta: float) -> void:
	if _body == null:
		return
	_body.global_position.z += _speed * delta
	_body._animate(delta)


func _process(_delta: float) -> void:
	if _body == null:
		return
	var tall: float = 1.9 * _body._size * (1.25 if _body._beast_species != "" else 1.0)
	if _body._beast_spec().has("native_m"):
		tall = 2.0 * _body._size
	var at: Vector3 = _body.global_position + Vector3.UP * tall * 0.5
	_camera.global_position = at + Vector3(1.0, 0.12, 0.45).normalized() * tall * 2.4
	_camera.look_at(at)


func _run() -> void:
	await get_tree().create_timer(0.3).timeout
	var only: PackedStringArray = NetManager.option("--only").split(",", false)
	if "--lineup" in OS.get_cmdline_user_args():
		await _lineup()
		CreatureAnims.release()
		BeastPoseBank.release()
		get_tree().quit()
		return
	var cast: Array = CAST.duplicate()
	for id: String in EnemyBase.roamer_ids():
		cast.append([id, 0, id, cast.size()])
	for spec: Array in cast:
		if only.is_empty() or only.has(spec[0]):
			await _sheet(spec)
	if only.is_empty() or only.has("dwarf"):
		await _dwarves()
	CreatureAnims.release()
	BeastPoseBank.release()
	get_tree().quit()


func _sheet(spec: Array) -> void:
	_body = EnemyBase.new()
	_body.setup(GameTypes.BiomeType.SUNLIT_WILDS, int(spec[1]), false, 1.0, str(spec[2]), 1)
	_body.net_id = int(spec[3])
	add_child(_body)
	_body.set_physics_process(false)
	var run: float = float(EnemyBase.STATS[int(spec[1])][1])
	var rows: Array[Image] = []
	for speed: float in [1.6, run]:
		_speed = speed
		await get_tree().create_timer(0.8).timeout
		rows.append(await _row([0.0, 0.1, 0.2, 0.3, 0.4, 0.5]))
	_speed = 0.0
	await get_tree().create_timer(0.8).timeout
	_body._wind_up()
	_body._mode = EnemyBase.Mode.CHASE
	rows.append(await _row([0.0, 0.2, 0.34, WINDUP, 0.55, 0.8]))
	await get_tree().create_timer(0.5).timeout
	_body._play_varied_hit_react()
	rows.append(await _row([0.0, 0.07, 0.14, 0.22, 0.34, 0.6]))
	await get_tree().create_timer(0.5).timeout
	_body._act_left = 99.0
	_body._player.speed_scale = 1.0
	_body._clip(_body._beast_clip("death"), 0.12, true)
	rows.append(await _row([0.0, 0.2, 0.4, 0.6, 0.9, 1.5]))
	_save(rows, str(spec[0]))
	print("REEL %s size %.2f player %s" % [spec[0], _body._size, _body._player != null])
	_body.queue_free()
	_body = null


func _lineup() -> void:
	var ids: Array[String] = EnemyBase.roamer_ids()
	ids.sort_custom(func(a: String, b: String) -> bool: return float(EnemyBase.species_spec(a)["height_m"]) < float(EnemyBase.species_spec(b)["height_m"]))
	for half: int in 2:
		var shown: Array[EnemyBase] = []
		var x: float = 0.0
		var post: MeshInstance3D = Fx.mesh(Fx.box(Vector3(0.5, 1.8, 0.5)), Fx.matte(Color(0.9, 0.2, 0.2)))
		add_child(post)
		post.position = Vector3(0, 0.9, 0)
		x += 2.0
		for id: String in ids.slice(half * 9, half * 9 + 9):
			var beast: EnemyBase = EnemyBase.new()
			beast.setup(GameTypes.BiomeType.SUNLIT_WILDS, 0, false, 1.0, id, 1)
			add_child(beast)
			beast.set_physics_process(false)
			var wide: float = 0.6 * EnemyBase.BEAST_BODY_M * beast._size + 0.6
			x += wide * 0.5
			beast.position.x = x
			x += wide * 0.5
			beast.get_visual().rotation.y = 0.6
			shown.append(beast)
		_camera.global_position = Vector3(x * 0.5, x * 0.12, x * 1.15)
		_camera.look_at(Vector3(x * 0.5, x * 0.07, 0))
		await get_tree().create_timer(1.0).timeout
		await RenderingServer.frame_post_draw
		get_viewport().get_texture().get_image().save_png("%s/lineup%d.png" % [_out, half])
		print("LINEUP %d %s" % [half, ids.slice(half * 9, half * 9 + 9)])
		for beast: EnemyBase in shown:
			beast.free()
		post.free()


func _dwarves() -> void:
	var dwarves: Array[DwarfAlly] = []
	for i: int in 4:
		var dwarf: DwarfAlly = DwarfAlly.new()
		dwarf.setup(["dwarf_matron", "dwarf_guard", "dwarf_elder", "dwarf_matron"][i], Vector3(0, 0, i * 1.3 + 0.1))
		add_child(dwarf)
		dwarf.set_physics_process(false)
		dwarves.append(dwarf)
	var at: Vector3 = Vector3(0, 0.75, 2.0)
	_camera.global_position = at + Vector3(6.0, 1.0, 2.0)
	_camera.look_at(at)
	var rows: Array[Image] = []
	for turn: int in 3:
		for dwarf: DwarfAlly in dwarves:
			dwarf._play_clip(dwarf._idle_variant(10.0))
		await get_tree().create_timer(0.8).timeout
		rows.append(await _row([0.0, 0.3, 0.6, 0.9, 1.2, 1.5]))
	for speed: float in [0.8, 2.4]:
		for dwarf: DwarfAlly in dwarves:
			dwarf.velocity = Vector3(0, 0, speed)
			dwarf._play_clip("walk")
		await get_tree().create_timer(0.5).timeout
		rows.append(await _row([0.0, 0.1, 0.2, 0.3, 0.4, 0.5]))
	_save(rows, "dwarf")
	for dwarf: DwarfAlly in dwarves:
		dwarf.free()
	dwarves.clear()


func _row(times: Array) -> Image:
	var row: Image
	var began: int = Time.get_ticks_msec()
	for i: int in times.size():
		while Time.get_ticks_msec() - began < float(times[i]) * 1000.0:
			await get_tree().process_frame
		await RenderingServer.frame_post_draw
		var shot: Image = get_viewport().get_texture().get_image()
		shot.resize(CELL.y * shot.get_width() / shot.get_height(), CELL.y)
		if row == null:
			row = Image.create(CELL.x * 6, CELL.y, false, shot.get_format())
		row.blit_rect(shot, Rect2i(Vector2i((shot.get_width() - CELL.x) / 2, 0), CELL), Vector2i(CELL.x * i, 0))
	row.fill_rect(Rect2i(0, 0, CELL.x * 6, 2), Color.BLACK)
	return row


func _save(rows: Array[Image], name: String) -> void:
	var sheet: Image = Image.create(CELL.x * 6, CELL.y * rows.size(), false, rows[0].get_format())
	for i: int in rows.size():
		sheet.blit_rect(rows[i], Rect2i(Vector2i.ZERO, rows[i].get_size()), Vector2i(0, CELL.y * i))
	sheet.save_jpg("%s/%s.jpg" % [_out, name], 0.85)

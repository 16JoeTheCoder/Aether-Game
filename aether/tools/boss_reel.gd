extends Node

## Dev tool: five frames of every titan move (wind-up, travel, hit, recovery, back to rest), one strip per titan.
## godot --path aether --resolution 960x540 res://tools/boss_reel.tscn -- --out=<dir> [--boss=DINO_TYRANT] [--only=charge,kneel]

const Motion: GDScript = preload("res://tools/boss_motion.gd")
const CELL: Vector2i = Vector2i(384, 216)
## Seconds into an attack at which it hits; travelling moves are timed by their flight.
const HITS: Dictionary = {"slam": 1.0, "throw": 0.95, "siege": 1.0, "slash": 0.9, "kick": 1.05, "sweep": 0.95, "rings": 1.2, "nova": 1.0,
	"lances": 1.15, "raise": 1.0, "roar": 2.5, "fissures": 1.4, "beam": 2.0, "twin": 1.2, "brace": 1.0, "kneel": 1.4, "interrupt": 1.0, "march": 2.0}
const WINDS: Dictionary = {"charge": 0.9, "dash": 0.9, "pounce": 0.95, "rush": 0.9, "blink": 0.9}

var _director: RunDirector
var _world: WorldGenerator
var _hero: PetrelHero
var _camera: Camera3D
var _out: String = "user://reel"
var _only: PackedStringArray = PackedStringArray()
var _t: float = 0.0


func _ready() -> void:
	_run.call_deferred()


func _physics_process(delta: float) -> void:
	_t += delta


func _ground(at: Vector3) -> Vector3:
	return Vector3(at.x, _world.get_terrain_height_at(at), at.z)


func _run() -> void:
	var pick: String = ""
	for arg: String in OS.get_cmdline_user_args():
		if arg.begins_with("--out="):
			_out = arg.get_slice("=", 1)
		elif arg.begins_with("--boss="):
			pick = arg.get_slice("=", 1)
		elif arg.begins_with("--only="):
			_only = arg.get_slice("=", 1).split(",")
	DirAccess.make_dir_recursive_absolute(_out)
	add_child((load("res://scenes/main.tscn") as PackedScene).instantiate())
	await get_tree().create_timer(1.0).timeout
	_director = get_tree().get_first_node_in_group("run_director") as RunDirector
	_director.set_sandbox(true)
	GameEvents.world_seed_ready.emit(Motion.SEED, [] as Array[int])
	_world = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
	_hero = get_tree().get_first_node_in_group("heroes") as PetrelHero
	_camera = Camera3D.new()
	_camera.fov = 45.0
	_camera.far = 2000.0
	add_child(_camera)
	var home: Vector3 = Motion.dry_spot(_world)
	for id: StringName in Motion.BOSSES:
		if pick.is_empty() or pick.split(",").has(String(id)):
			await _strip(id, home)
	get_tree().quit()


func _strip(id: StringName, home: Vector3) -> void:
	var boss: BossBase = _director.summon_boss(id, home + Vector3.UP * 0.5)
	boss.begin_fight_now()
	await get_tree().create_timer(1.5).timeout
	var moves: Dictionary = (Motion.ATTACKS[id] as Dictionary).duplicate()
	moves["kneel"] = 12.0
	moves["interrupt"] = 12.0
	moves["march"] = 45.0
	var rows: Array[Image] = []
	for kind: String in moves:
		if _only.is_empty() or _only.has(kind):
			rows.append(await _row(boss, kind, float(moves[kind]), home))
			print("REEL %s row %d %s" % [id, rows.size(), kind])
	if rows.is_empty():
		return
	var strip: Image = Image.create(CELL.x * 5, CELL.y * rows.size(), false, rows[0].get_format())
	for i: int in rows.size():
		strip.blit_rect(rows[i], Rect2i(Vector2i.ZERO, rows[i].get_size()), Vector2i(0, CELL.y * i))
	strip.save_png("%s/%s.png" % [_out, String(id).to_lower()])


func _row(boss: BossBase, kind: String, gap: float, home: Vector3) -> Image:
	_director.clear_enemies()
	for key: String in boss._cooldowns:
		boss._cooldowns[key] = 999.0
	boss._action = ""
	boss._kneel_left = 0.0
	boss._cancel_attacks()
	boss._busy = 1.4
	boss.global_position = home
	boss.velocity = Vector3.ZERO
	boss.reset_physics_interpolation()
	var spot: Vector3 = _ground(home + Vector3(0, 0, gap))
	_hero._max_hp = Motion.HERO_HP
	_hero.recall_to(spot + Vector3.UP * 0.2)
	_hero.debug_set_hp(Motion.HERO_HP)
	(boss.get("_model") as Node3D).rotation.y = 0.0
	await get_tree().create_timer(1.0).timeout
	var travels: bool = WINDS.has(kind)
	var at: Vector3 = Fx.center(_hero)
	if kind == "blink" or kind == "rush" or kind == "pounce":
		at = boss._reachable(spot, 110.0, true)
	elif travels:
		at = boss._reachable(spot, 28.0)
	elif kind == "slam" or kind == "kick" or kind == "invert":
		at = boss.global_position
	var tall: float = 1.8 * boss.get_visual_scale() * boss.kit.model_factor
	var span: float = gap if travels else minf(gap, tall)
	var focus: Vector3 = home + Vector3(0, tall * 0.55, span * (0.5 if travels else 0.35))
	var back: float = maxf(tall * 2.1, span * 1.3)
	_camera.global_position = focus + Vector3(back * 0.92, tall * 0.25, back * 0.4)
	_camera.global_position.y = maxf(_camera.global_position.y, _ground(_camera.global_position).y + tall * 0.45)
	_camera.look_at(focus)
	_camera.make_current()
	for layer: Node in get_tree().root.find_children("*", "CanvasLayer", true, false):
		(layer as CanvasLayer).visible = false
	boss._busy = 0.0
	var times: Array[float] = []
	if travels:
		var flight: float = maxf(0.4, Vector2(at.x - home.x, at.z - home.z).length() / 34.0) if kind != "pounce" else 0.9
		var wind: float = float(WINDS[kind])
		times = [wind * 0.7, wind + flight * 0.5, wind + flight, wind + flight + 0.25, wind + flight + 0.8]
	else:
		var hit: float = float(HITS.get(kind, 0.85))
		times = [0.3, hit - 0.2, hit + 0.04, hit + 0.45, hit + 1.3]
	_t = 0.0
	match kind:
		"march":
			pass
		"kneel":
			boss._rpc_stagger_kneel.rpc(2.6)
		"interrupt":
			boss._rpc_interrupt.rpc()
		"barrage":
			boss.call("_barrage")
		_:
			boss._rpc_attack.rpc(kind, at)
	var row: Image
	for i: int in times.size():
		while _t < times[i]:
			await get_tree().physics_frame
		await RenderingServer.frame_post_draw
		var shot: Image = get_viewport().get_texture().get_image()
		shot.resize(CELL.x, CELL.y)
		if row == null:
			row = Image.create(CELL.x * 5, CELL.y, false, shot.get_format())
		row.blit_rect(shot, Rect2i(Vector2i.ZERO, CELL), Vector2i(CELL.x * i, 0))
	row.fill_rect(Rect2i(0, 0, CELL.x * 5, 2), Color.BLACK)
	return row

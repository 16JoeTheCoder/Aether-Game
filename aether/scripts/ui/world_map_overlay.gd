class_name WorldMapOverlay
extends Control

## The M map as a dwarven chart: parchment (island_chart.gdshader), the island of this run in baked ink (ChartInk),
## inked signs for the places, and live over them the titans, the crew and its pings.
## A boss nobody has met yet is a question mark.
## Wheel zooms (roads show up close), dragging pans. Left click: ping, or travel to an outpost the crew holds.
## Right click: take the own ping away.

const PORTRAITS: String = "res://assets/ui/boss_portraits/%s.png"
const GOLD: Color = Color(0.72, 0.5, 0.14)
const INK: Color = Color(0.2, 0.12, 0.06)
const PAPER: Color = Color(0.9, 0.8, 0.58)
const BONE: Color = Color(0.94, 0.89, 0.74)
const DIM: Color = Color(0.36, 0.27, 0.18)
const RED: Color = Color(0.66, 0.11, 0.05)
const TEAL: Color = Color(0.02, 0.36, 0.33)
const FULL_SPAN_M: float = 1640.0
const MIN_SPAN_M: float = 420.0

static var _pictures: Dictionary[String, Texture2D] = {}

var _open: bool = false
var _frame: Control
var _chart: ColorRect
var _marks: Control
var _paper: ShaderMaterial
var _charted: IslandPlan
var _task: int = -1
var _baked: Array[Image] = []
var _inked: bool = false
var _bake_started_ms: int = 0
## How long the last island took to ink, on its worker thread.
var bake_ms: int = 0
var _centre: Vector2 = Vector2.ZERO
var _span: float = FULL_SPAN_M
var _drag_from: Vector2 = Vector2.INF
## The view that shows the whole island.
var _middle: Vector2 = Vector2.ZERO
var _whole: float = FULL_SPAN_M
var _dragged: bool = false
var _raid_pos: Vector3 = Vector3.ZERO
var _raid_active: bool = false
var _mission_pos: Vector3 = Vector3.ZERO
var _mission_active: bool = false
var _time: float = 0.0


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_STOP
	visible = false
	_build_ui()
	GameEvents.mission_started.connect(func(_t: int, target_pos: Vector3, _text: String) -> void:
		_mission_pos = target_pos
		_mission_active = true)
	GameEvents.mission_completed.connect(func(_t: int, _s: float, _a: int) -> void: _mission_active = false)
	# The ink is drawn as soon as the island stands, long before anybody asks for the map.
	GameEvents.world_seed_ready.connect(func(_seed: int, _m: Array[int]) -> void: _load_island.call_deferred())


func _exit_tree() -> void:
	_join_bake()


## True once the island's ink is on the sheet.
func is_inked() -> bool:
	return _inked


# --- Layout --------------------------------------------------------------------------------------

func _build_ui() -> void:
	_frame = Control.new()
	_frame.name = "MapCanvas"
	_frame.clip_contents = true
	_frame.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_frame.mouse_filter = Control.MOUSE_FILTER_STOP
	_frame.mouse_default_cursor_shape = Control.CURSOR_CROSS
	_frame.gui_input.connect(_on_map_input)
	add_child(_frame)
	_chart = ColorRect.new()
	_chart.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_chart.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_paper = ShaderMaterial.new()
	_paper.shader = load("res://assets/shaders/island_chart.gdshader") as Shader
	_chart.material = _paper
	var noise: FastNoiseLite = FastNoiseLite.new()
	noise.frequency = 0.02
	noise.fractal_octaves = 5
	var grain: NoiseTexture2D = NoiseTexture2D.new()
	grain.width = 256
	grain.height = 256
	grain.seamless = true
	grain.noise = noise
	_paper.set_shader_parameter("grain", grain)
	_frame.add_child(_chart)
	_marks = Control.new()
	_marks.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_marks.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_marks.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	_marks.draw.connect(_draw_marks)
	_frame.add_child(_marks)


## Kept: a texture that only a draw call holds is gone before it is drawn.
static func _picture(path: String) -> Texture2D:
	if not _pictures.has(path):
		_pictures[path] = load(path) as Texture2D if ResourceLoader.exists(path) else null
	return _pictures[path]


# --- API -----------------------------------------------------------------------------------------

func toggle() -> void:
	_open = not _open
	UiMotion.set_open(self, _open)
	if _open:
		_time = 0.0
		_load_island()
		_centre = _middle
		_span = _whole
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE if _open else Input.MOUSE_MODE_CAPTURED


func is_open() -> bool:
	return _open


func get_guide_board_count() -> int:
	return Roster.boss_kits().size()


func set_raid_warning(active: bool, world_pos: Vector3 = Vector3.ZERO) -> void:
	_raid_active = active
	_raid_pos = world_pos


## The local player's ping.
func drop_waypoint(world_pos: Vector3) -> void:
	var board: PingBoard = _board()
	if board != null:
		board.ping(world_pos)


func get_waypoint() -> Vector3:
	return _board().get_pings().get(multiplayer.get_unique_id(), Vector3.INF)


## "Beaten", "Awake", "Marching", "Unknown", "Sealed" or nothing.
func get_boss_state(id: StringName) -> String:
	var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
	if director == null:
		return ""
	if director.is_boss_beaten(id):
		return "Beaten"
	var boss: BossBase = director.get_boss_by_id(id)
	if boss != null and not boss.is_down():
		return "Marching" if boss.is_marching_on_settlement() else "Awake"
	if not director.is_boss_found(id):
		return "Unknown"
	return "Sealed" if director.is_boss_locked(id) else ""


func _board() -> PingBoard:
	return get_tree().get_first_node_in_group("ping_board") as PingBoard


func _world() -> WorldGenerator:
	return get_tree().get_first_node_in_group("world_generator") as WorldGenerator


# --- Chart ---------------------------------------------------------------------------------------

func _load_island() -> void:
	var plan: IslandPlan = _world().get_plan() if _world() != null else null
	if plan == null or plan == _charted:
		return
	_join_bake()
	_charted = plan
	_inked = false
	_paper.set_shader_parameter("inked", 0.0)
	var box: Rect2 = Rect2()
	for i: int in range(0, plan.heights.size(), 3):
		if plan.heights[i] > IslandPlan.WATER_Y:
			box = box.expand(plan.at_index(i % plan.res, i / plan.res))
	_frame.size = size
	# Faces of the titans are fetched now, not in the frame the map opens.
	for kit: BossKitResource in Roster.boss_kits():
		_picture(PORTRAITS % String(kit.boss_id).to_lower())
	_whole = maxf(box.size.y, box.size.x * _frame.size.y / maxf(1.0, _frame.size.x)) * 1.32
	# A little high on the sheet: the row of eight lies along the bottom.
	_middle = box.get_center() + Vector2(0, _whole * 0.04)
	# No land marks where a sign will stand.
	var clear: PackedVector3Array = PackedVector3Array()
	for site: Dictionary in plan.sites:
		if site["kind"] in ["village", "settlement", "lair", "outpost", "airfield", "bridge"]:
			clear.append(Vector3(site["pos"].x, float(site["r"]) + 32.0, site["pos"].z))
	var heights: PackedFloat32Array = plan.heights.duplicate()
	var weights: PackedColorArray = plan.weights.duplicate()
	var roads: Array[PackedVector3Array] = plan.roads.duplicate(true)
	var res: int = plan.res
	var out: Array[Image] = []
	_baked = out
	_bake_started_ms = Time.get_ticks_msec()
	_task = WorkerThreadPool.add_task(func() -> void: out.append(ChartInk.bake(heights, weights, res, roads, clear)))


func _join_bake() -> void:
	if _task >= 0:
		WorkerThreadPool.wait_for_task_completion(_task)
		_task = -1


func _finish_bake() -> void:
	if _task < 0 or not WorkerThreadPool.is_task_completed(_task):
		return
	_join_bake()
	if _baked.is_empty():
		return
	_paper.set_shader_parameter("ink", ImageTexture.create_from_image(_baked[0]))
	_paper.set_shader_parameter("inked", 1.0)
	_inked = true
	bake_ms = Time.get_ticks_msec() - _bake_started_ms
	_warm()


## The sheet and its signs are drawn once, unseen, so the first real opening does not pay for them.
func _warm() -> void:
	if _open or DisplayServer.get_name() == "headless":
		return
	modulate.a = 0.004
	mouse_behavior_recursive = Control.MOUSE_BEHAVIOR_DISABLED
	visible = true
	_centre = _middle
	_span = _whole
	_paint()
	for i: int in 2:
		await get_tree().process_frame
	mouse_behavior_recursive = Control.MOUSE_BEHAVIOR_INHERITED
	if not _open:
		visible = false
		modulate.a = 1.0


func _scale_px() -> float:
	return _frame.size.y / _span


func _to_map(at: Vector3) -> Vector2:
	return (Vector2(at.x, at.z) - _centre) * _scale_px() + _frame.size * 0.5


func _to_world(at: Vector2) -> Vector3:
	var p: Vector2 = (at - _frame.size * 0.5) / _scale_px() + _centre
	return Vector3(p.x, _world().get_terrain_height_at(Vector3(p.x, 0, p.y)), p.y)


func _process(delta: float) -> void:
	_finish_bake()
	if not _open:
		return
	_time += delta
	_paint()


func _paint() -> void:
	_paper.set_shader_parameter("centre", _centre)
	_paper.set_shader_parameter("span", _span)
	_paper.set_shader_parameter("aspect", _frame.size.x / maxf(1.0, _frame.size.y))
	_marks.queue_redraw()


# --- Mouse ---------------------------------------------------------------------------------------

func _on_map_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion and _drag_from != Vector2.INF:
		var motion: InputEventMouseMotion = event as InputEventMouseMotion
		_dragged = _dragged or motion.position.distance_to(_drag_from) > 7.0
		if _dragged:
			_centre -= motion.relative / _scale_px()
			_clamp_view()
		return
	var button: InputEventMouseButton = event as InputEventMouseButton
	if button == null or _charted == null:
		return
	if button.button_index == MOUSE_BUTTON_LEFT:
		if button.pressed:
			_drag_from = button.position
			_dragged = false
		else:
			if not _dragged and _drag_from != Vector2.INF:
				_click(button.position)
			_drag_from = Vector2.INF
	elif button.pressed and button.button_index == MOUSE_BUTTON_RIGHT:
		_board().remove_own()
	elif button.pressed and button.button_index in [MOUSE_BUTTON_WHEEL_UP, MOUSE_BUTTON_WHEEL_DOWN]:
		# The point under the cursor stays under the cursor.
		var held: Vector2 = (button.position - _frame.size * 0.5) / _scale_px() + _centre
		_span = clampf(_span * (0.85 if button.button_index == MOUSE_BUTTON_WHEEL_UP else 1.0 / 0.85), MIN_SPAN_M, _whole)
		_centre = held - (button.position - _frame.size * 0.5) / _scale_px()
		_clamp_view()


func _clamp_view() -> void:
	var room: Vector2 = Vector2.ONE * maxf(0.0, (_whole * 1.1 - _span) * 0.5)
	_centre = _centre.clamp(_middle - room, _middle + room)


func _click(at: Vector2) -> void:
	for node: Node in get_tree().get_nodes_in_group("outposts"):
		var post: OutpostController = node as OutpostController
		if post.is_reclaimed() and at.distance_to(_to_map(post.global_position)) <= 20.0:
			_travel(post)
			return
	drop_waypoint(_to_world(at))


func _travel(post: OutpostController) -> void:
	for node: Node in get_tree().get_nodes_in_group("heroes"):
		var hero: PetrelHero = node as PetrelHero
		if hero != null and hero.is_local() and not hero.is_eliminated():
			hero.recall_to(post.get_respawn_position() + Vector3.UP * 1.2)
			Fx.ticker("Travelled to your outpost.")
			toggle()
			return


# --- Marks ---------------------------------------------------------------------------------------

func _draw_marks() -> void:
	var font: Font = get_theme_default_font()
	if _charted == null:
		_marks.draw_string(font, _frame.size * 0.5 - Vector2(150, 0), "The island takes shape when the run starts.", HORIZONTAL_ALIGNMENT_LEFT, -1, 18, DIM)
		_draw_compass()
		return
	var zoom: float = clampf(sqrt(_whole / _span), 1.0, 1.6)
	_draw_places(zoom)
	_draw_lairs(zoom)
	_draw_names(zoom)
	_draw_raids()
	_draw_pings()
	_draw_crew()
	_draw_compass()
	if not _inked:
		_label(Vector2(_frame.size.x * 0.5, _frame.size.y * 0.3), "The ink is still wet", 18, INK)
	_draw_eight()
	_draw_hover()
	# The controls, for the first seconds only.
	if _time < 6.0:
		_label(Vector2(_frame.size.x * 0.5, 34.0), "Click: ping.  Right click: remove.  Wheel: zoom.", 13, Color(INK, clampf(6.0 - _time, 0.0, 1.0)))


## Carved letters: dark ink gets a paper halo, anything else an ink one.
func _label(at: Vector2, text: String, font_size: int, color: Color) -> void:
	var halo: Color = PAPER if color.get_luminance() < 0.3 else INK
	RuneText.draw(_marks, at, text, float(font_size) * 0.85, color, Color(halo, 0.85 * color.a))


func _medal(at: Vector2, radius: float, picture: Texture2D, ring: Color, tint: Color = Color.WHITE) -> void:
	_marks.draw_circle(at + Vector2(0, radius * 0.16), radius + 3.0, Color(0, 0, 0, 0.4), true, -1.0, true)
	_marks.draw_circle(at, radius + 2.0, ring, true, -1.0, true)
	_marks.draw_circle(at, radius, Color(0.16, 0.1, 0.06), true, -1.0, true)
	if picture != null:
		_marks.draw_texture_rect(picture, Rect2(at - Vector2.ONE * radius, Vector2.ONE * radius * 2.0), false, tint)


func _dot(at: Vector2, radius: float, color: Color) -> void:
	_marks.draw_circle(at, radius + 2.0, INK, true, -1.0, true)
	_marks.draw_circle(at, radius, color, true, -1.0, true)


## Signs for the places, drawn live so they stay sharp at every zoom.
func _draw_places(zoom: float) -> void:
	for site: Dictionary in _charted.sites:
		var p: Vector2 = _to_map(site["pos"])
		match str(site["kind"]):
			"village":
				_sign_village(p, 1.35 * zoom)
			"settlement":
				_sign_hamlet(p, zoom)
			"airfield":
				_sign_airfield(p, float(site["yaw"]), zoom)
			"bridge":
				_sign_bridge(p, float(site["yaw"]), zoom)
	for node: Node in get_tree().get_nodes_in_group("outposts"):
		_sign_outpost(_to_map((node as Node3D).global_position), zoom, (node as OutpostController).is_reclaimed())


## Written last, so no den hides a name.
func _draw_names(zoom: float) -> void:
	for site: Dictionary in _charted.sites:
		var p: Vector2 = _to_map(site["pos"])
		match str(site["kind"]):
			"village":
				_label(p + Vector2(0, 30.0 * zoom), "Home", 15, INK)
			"settlement":
				_label(p + Vector2(0, 23.0 * zoom), str(IslandPlan.theme(site["type"])["name"]), 12, INK)
			"airfield":
				_label(p + Vector2(0, 30.0 * zoom), "Airfield", 12, INK)


func _stroke(points: PackedVector2Array, width: float = 1.8, color: Color = INK) -> void:
	_marks.draw_polyline(points, color, width, true)


## A gabled house with its base at `at`.
func _house(at: Vector2, w: float, h: float, fill: Color) -> void:
	var outline: PackedVector2Array = PackedVector2Array([at + Vector2(-w, 0), at + Vector2(-w, -h), at + Vector2(0, -h - w), at + Vector2(w, -h), at + Vector2(w, 0), at + Vector2(-w, 0)])
	_marks.draw_colored_polygon(outline.slice(0, 5), fill)
	_stroke(outline)


func _sign_village(p: Vector2, k: float) -> void:
	_marks.draw_circle(p, 17.0 * k, Color(PAPER, 0.75), true, -1.0, true)
	_marks.draw_arc(p, 17.0 * k, 0.0, TAU, 40, INK, 1.8, true)
	_house(p + Vector2(-8, 8) * k, 4.5 * k, 6.0 * k, PAPER)
	_house(p + Vector2(8, 8) * k, 4.5 * k, 6.0 * k, PAPER)
	_house(p + Vector2(0, 9) * k, 5.5 * k, 13.0 * k, GOLD)


func _sign_hamlet(p: Vector2, k: float) -> void:
	_house(p + Vector2(-6, 6) * k, 5.0 * k, 6.0 * k, PAPER)
	_house(p + Vector2(6, 8) * k, 4.0 * k, 5.0 * k, PAPER)
	_stroke(PackedVector2Array([p + Vector2(-13, 9) * k, p + Vector2(13, 9) * k]), 1.2)


## A watchtower; a held one flies a flag, a lost one is a broken stump.
func _sign_outpost(p: Vector2, k: float, held: bool) -> void:
	if not held:
		_stroke(PackedVector2Array([p + Vector2(-6, 8) * k, p + Vector2(-5, -3) * k, p + Vector2(-1, 1) * k, p + Vector2(2, -5) * k, p + Vector2(5, -2) * k, p + Vector2(6, 8) * k, p + Vector2(-6, 8) * k]), 1.6, Color(INK, 0.75))
		return
	var tower: PackedVector2Array = PackedVector2Array([p + Vector2(-6, 9) * k, p + Vector2(-4, -6) * k, p + Vector2(4, -6) * k, p + Vector2(6, 9) * k, p + Vector2(-6, 9) * k])
	_marks.draw_colored_polygon(tower.slice(0, 4), PAPER)
	_stroke(tower)
	_stroke(PackedVector2Array([p + Vector2(0, -6) * k, p + Vector2(0, -18) * k]))
	_marks.draw_colored_polygon(PackedVector2Array([p + Vector2(0, -18) * k, p + Vector2(12, -15) * k, p + Vector2(0, -11) * k]), TEAL)


## The runway the way it really lies, with a small plane over it.
func _sign_airfield(p: Vector2, yaw: float, k: float) -> void:
	var along: Vector2 = Vector2(sin(yaw), cos(yaw)) * 23.0 * k
	var across: Vector2 = along.orthogonal().normalized() * 6.0 * k
	var strip: PackedVector2Array = PackedVector2Array([p + along + across, p + along - across, p - along - across, p - along + across])
	_marks.draw_colored_polygon(strip, Color(PAPER, 0.95))
	strip.append(strip[0])
	_stroke(strip)
	_marks.draw_dashed_line(p - along * 0.85, p + along * 0.85, INK, 1.4, 4.0 * k)
	var c: Vector2 = p + across.normalized() * 14.0 * k
	_stroke(PackedVector2Array([c + Vector2(0, -7) * k, c + Vector2(0, 7) * k]), 2.4)
	_stroke(PackedVector2Array([c + Vector2(-8, -1) * k, c + Vector2(8, -1) * k]), 2.4)
	_stroke(PackedVector2Array([c + Vector2(-3, 6) * k, c + Vector2(3, 6) * k]))


func _sign_bridge(p: Vector2, yaw: float, k: float) -> void:
	var along: Vector2 = Vector2(sin(yaw), cos(yaw))
	var across: Vector2 = along.orthogonal()
	for side: float in [-1.0, 1.0]:
		var edge: Vector2 = p + across * side * 4.5 * k
		_stroke(PackedVector2Array([edge - along * 11.0 * k + across * side * 3.0 * k, edge - along * 7.0 * k, edge + along * 7.0 * k, edge + along * 11.0 * k + across * side * 3.0 * k]), 2.0)


## The mouth of a titan's den, under the coin that names it.
func _sign_den(at: Vector2, k: float) -> void:
	var arch: PackedVector2Array = PackedVector2Array([at + Vector2(-24, 14) * k, at + Vector2(-19, -8) * k, at + Vector2(-10, -20) * k, at + Vector2(0, -25) * k, at + Vector2(10, -20) * k, at + Vector2(19, -8) * k, at + Vector2(24, 14) * k])
	_marks.draw_colored_polygon(arch, Color(0.45, 0.32, 0.2, 0.85))
	arch.append(arch[0])
	_stroke(arch, 2.2)
	for x: float in [-14.0, 14.0]:
		_stroke(PackedVector2Array([at + Vector2(x, -15) * k, at + Vector2(x * 1.6, -27) * k]), 2.2)


func _draw_compass() -> void:
	var c: Vector2 = Vector2(_frame.size.x - 130.0, _frame.size.y - 130.0)
	_marks.draw_circle(c, 52.0, Color(PAPER, 0.8), true, -1.0, true)
	for r: float in [52.0, 46.0, 14.0]:
		_marks.draw_arc(c, r, 0.0, TAU, 64, INK, 1.4, true)
	for i: int in 8:
		var way: Vector2 = Vector2.from_angle(i * TAU / 8.0 - PI * 0.5)
		var reach: float = 58.0 if i % 2 == 0 else 34.0
		var side: Vector2 = way.orthogonal() * (8.0 if i % 2 == 0 else 5.0)
		var tip: Vector2 = c + way * reach
		_marks.draw_colored_polygon(PackedVector2Array([tip, c + side, c]), RED if i == 0 else INK)
		_marks.draw_colored_polygon(PackedVector2Array([tip, c, c - side]), PAPER.darkened(0.08))
		_stroke(PackedVector2Array([c + side, tip, c - side]), 1.2)
	for i: int in 4:
		_label(c + Vector2.from_angle(i * TAU / 4.0 - PI * 0.5) * 71.0 + Vector2(0, 7), ["N", "E", "S", "W"][i], 16, INK)


## One boss as a coin: its face, a question mark while nobody has met it, faded and crossed out once it is beaten.
func _coin(at: Vector2, r: float, id: StringName, state: String) -> void:
	if state == "Unknown":
		_medal(at, r, null, INK)
		var size_px: int = int(r * 1.3)
		var font: Font = get_theme_default_font()
		_marks.draw_string(font, at + Vector2(-font.get_string_size("?", HORIZONTAL_ALIGNMENT_LEFT, -1, size_px).x * 0.5, size_px * 0.36), "?", HORIZONTAL_ALIGNMENT_LEFT, -1, size_px, BONE)
		return
	var up: bool = state in ["Awake", "Marching"]
	var dull: bool = state in ["Beaten", "Sealed"]
	_medal(at, r, _picture(PORTRAITS % String(id).to_lower()), RED if up else (DIM if dull else GOLD), Color(0.62, 0.52, 0.4) if dull else Color.WHITE)
	if state == "Beaten":
		for way: Vector2 in [Vector2(1, 1), Vector2(1, -1)]:
			_marks.draw_line(at - way * r, at + way * r, PAPER, 7.0, true)
			_marks.draw_line(at - way * r, at + way * r, RED, 4.0, true)


func _draw_lairs(zoom: float) -> void:
	for lair: Dictionary in _world().get_lairs():
		var state: String = get_boss_state(lair["id"])
		if state not in ["Awake", "Marching"]:
			_sign_den(_to_map(lair["pos"]), zoom)
			_coin(_to_map(lair["pos"]), 14.0 * zoom, lair["id"], state)
	for node: Node in get_tree().get_nodes_in_group("boss"):
		var boss: BossBase = node as BossBase
		if boss == null or boss.is_down():
			continue
		var p: Vector2 = _to_map(boss.global_position)
		if boss.is_marching_on_settlement():
			_marks.draw_dashed_line(p, _to_map(boss.get_march_target()), RED, 2.5, 10.0, true, true)
		_marks.draw_arc(p, 18.0 * zoom + fmod(_time * 16.0, 16.0), 0.0, TAU, 40, Color(RED, 1.0 - fmod(_time, 1.0)), 2.5, true)
		_coin(p, 16.0 * zoom, boss.get_kit().boss_id, "Awake")


## The eight along the lower edge: how far the crew has come, at a glance.
func _draw_eight() -> void:
	var kits: Array[BossKitResource] = Roster.boss_kits()
	for i: int in kits.size():
		_coin(Vector2(_frame.size.x * 0.5 + (i - (kits.size() - 1) * 0.5) * 50.0, _frame.size.y - 62.0), 17.0, kits[i].boss_id, get_boss_state(kits[i].boss_id))


func _draw_raids() -> void:
	if _mission_active:
		var p: Vector2 = _to_map(_mission_pos)
		_marks.draw_arc(p, 16.0 + 3.0 * sin(_time * 3.0), 0.0, TAU, 36, GOLD, 3.0, true)
	if _raid_active:
		var p: Vector2 = _to_map(_raid_pos)
		_marks.draw_arc(p, 18.0 + 5.0 * sin(_time * 6.0), 0.0, TAU, 36, RED, 3.5, true)


## Everyone in the crew, live: an arrow in the colour of their hero, pointing where they look.
func _draw_crew() -> void:
	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	for node: Node in get_tree().get_nodes_in_group("heroes"):
		var hero: PetrelHero = node as PetrelHero
		if hero == null:
			continue
		var own: bool = hero.is_local()
		var p: Vector2 = _to_map(hero.global_position)
		var edge: Vector2 = p.clamp(Vector2.ONE * 18.0, _frame.size - Vector2.ONE * 18.0)
		var color: Color = PingBoard.color_of(hero.get_peer_id(), get_tree())
		var way: Vector3 = -hero.get_camera_rig().global_basis.z if own else hero.get_animator().global_basis.z
		var ahead: Vector2 = Vector2(way.x, way.z).normalized() if edge == p else (p - edge).normalized()
		var side: Vector2 = ahead.orthogonal()
		var r: float = 15.0 if own else 12.0
		var arrow: PackedVector2Array = PackedVector2Array([edge + ahead * r, edge - ahead * r * 0.75 + side * r * 0.72, edge - ahead * r * 0.3, edge - ahead * r * 0.75 - side * r * 0.72])
		if own:
			_marks.draw_arc(edge, 20.0 + fmod(_time * 14.0, 14.0), 0.0, TAU, 40, Color(color, 0.9 * (1.0 - fmod(_time, 1.0))), 2.0, true)
		if hero.is_eliminated():
			color = Color(0.5, 0.5, 0.52)
		_marks.draw_colored_polygon(arrow, color)
		arrow.append(arrow[0])
		_marks.draw_polyline(arrow, INK, 4.0, true)
		_marks.draw_polyline(arrow, Color.WHITE, 1.6, true)
		if not own:
			_label(edge + Vector2(0, -20), net.get_display_name(hero.get_peer_id()), 13, color.lightened(0.3))
			if CookedLedger.me() != null:
				var tier: int = CookedLedger.tier(hero.get_peer_id())
				CookedBadge.icon(_marks, edge + Vector2(-26, 22), 4.5, tier)
				_label(edge + Vector2(6, 26), CookedBadge.word(tier), 12, color.lightened(0.3))


func _draw_pings() -> void:
	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	var hero: Node3D = net.get_local_hero()
	var pings: Dictionary[int, Vector3] = _board().get_pings()
	for peer: int in pings:
		var color: Color = PingBoard.color_of(peer, get_tree())
		var p: Vector2 = _to_map(pings[peer]).clamp(Vector2(16, 40), _frame.size - Vector2.ONE * 12.0)
		_marks.draw_arc(p, 6.0 + fmod(_time * 26.0, 26.0), 0.0, TAU, 40, Color(color, 1.0 - fmod(_time, 1.0)), 2.5, true)
		var top: Vector2 = p + Vector2(0, -24)
		for pass_no: int in 2:
			var grow: float = 2.0 if pass_no == 0 else 0.0
			var tone: Color = INK if pass_no == 0 else color
			_marks.draw_circle(top, 9.0 + grow, tone, true, -1.0, true)
			_marks.draw_colored_polygon(PackedVector2Array([top + Vector2(-8.0 - grow, 4), top + Vector2(8.0 + grow, 4), p + Vector2(0, grow)]), tone)
		_marks.draw_circle(top, 3.6, Color.WHITE, true, -1.0, true)
		if hero != null:
			_label(top + Vector2(0, -14), "%d m" % int(Vector2(pings[peer].x - hero.global_position.x, pings[peer].z - hero.global_position.z).length()), 14, color.lightened(0.3))


## The name of what lies under the cursor, and nothing over empty ground.
func _draw_hover() -> void:
	var at: Vector2 = _frame.get_local_mouse_position()
	if _drag_from != Vector2.INF:
		return
	for lair: Dictionary in _world().get_lairs():
		if at.distance_to(_to_map(lair["pos"])) < 22.0:
			var state: String = get_boss_state(lair["id"])
			_label(at + Vector2(0, -20), {"Unknown": "Undiscovered lair", "": lair["name"], "Sealed": "%s: sealed until the other seven fall" % lair["name"]}.get(state, "%s: %s" % [lair["name"], state.to_lower()]), 16, INK)
	for node: Node in get_tree().get_nodes_in_group("outposts"):
		if (node as OutpostController).is_reclaimed() and at.distance_to(_to_map((node as Node3D).global_position)) < 20.0:
			_label(at + Vector2(0, -20), "Your outpost: click to travel", 16, TEAL)

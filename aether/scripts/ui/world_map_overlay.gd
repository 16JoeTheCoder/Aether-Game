class_name WorldMapOverlay
extends Control

## The M map as a dwarven chart: parchment (island_chart.gdshader), the island of this run in baked ink (ChartInk),
## inked signs for every place, and live over them the titans, the crew, the plane and its pings.
## One colour language: red = active/marching boss & threats, gold/amber = home, friendly settlements, held outposts
## and the airfield, teal/cyan = aether objectives, active missions and the plane, hero colours = crew and pings.
## Undiscovered lairs are a question mark; discovered ones show a portrait coin with their skull count (1-3);
## an awake or marching boss pulses red at RunDirector.get_active_boss_beacon_pos(); beaten ones are crossed out.
## Wheel zooms (roads, POIs and extra labels show up close), dragging pans. Left click: ping, or travel to a held outpost.
## Right click: take the own ping away.

const PORTRAITS: String = "res://assets/ui/boss_portraits/%s.png"
const RED: Color = Color(0.95, 0.18, 0.14)
const GOLD: Color = Color(0.96, 0.78, 0.34)
const TEAL: Color = Color(0.32, 0.88, 0.92)
const LOST: Color = Color(0.5, 0.48, 0.45)
const INK: Color = Color(0.2, 0.12, 0.06)
const PAPER: Color = Color(0.9, 0.8, 0.58)
const BONE: Color = Color(0.94, 0.89, 0.74)
const DIM: Color = Color(0.36, 0.27, 0.18)
const FULL_SPAN_M: float = 1640.0
const MIN_SPAN_M: float = 420.0
const LEGEND_W: float = 250.0
const LEGEND_H: float = 242.0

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
## Label boxes already placed this frame, so names never sit on top of one another or the legend.
var _labels: Array[Rect2] = []
var _legend_crew: Color = TEAL


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_STOP
	visible = false
	var crew_kit: HeroKitResource = Roster.hero_kit(0)
	if crew_kit != null:
		_legend_crew = crew_kit.emissive_color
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
	var director: RunDirector = _director()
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


func _director() -> RunDirector:
	return get_tree().get_first_node_in_group("run_director") as RunDirector


func _board() -> PingBoard:
	return get_tree().get_first_node_in_group("ping_board") as PingBoard


func _world() -> WorldGenerator:
	return get_tree().get_first_node_in_group("world_generator") as WorldGenerator


func _lairs() -> Array[Dictionary]:
	var world: WorldGenerator = _world()
	if world == null:
		var none: Array[Dictionary] = []
		return none
	return world.get_lairs()


func _airfield_marks() -> Array[Dictionary]:
	var world: WorldGenerator = _world()
	if world != null:
		var from_world: Array[Dictionary] = world.get_sites("airfield")
		if not from_world.is_empty():
			return from_world
	var out: Array[Dictionary] = []
	if _charted != null:
		for site: Dictionary in _charted.sites:
			if str(site["kind"]) == "airfield":
				out.append(site)
	return out


func _outpost_marks() -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	for node: Node in get_tree().get_nodes_in_group("outposts"):
		var post: OutpostController = node as OutpostController
		if post == null:
			continue
		out.append({"pos": post.global_position, "held": post.is_reclaimed(), "name": _pretty(String(post.name))})
	if out.is_empty() and _charted != null:
		for site: Dictionary in _charted.sites:
			if str(site["kind"]) == "outpost":
				out.append({"pos": site["pos"], "held": false, "name": _pretty(str(site["name"]))})
	return out


func _plane_node() -> Node3D:
	return get_tree().get_first_node_in_group("planes") as Node3D


func _skulls_of(id: StringName) -> int:
	for lair: Dictionary in _lairs():
		if lair["id"] == id:
			return clampi(int(lair.get("skulls", 1)), 1, 3)
	return 1


func _pretty(raw: String) -> String:
	return raw.replace("_", " ").strip_edges()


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
		if post != null and post.is_reclaimed() and at.distance_to(_to_map(post.global_position)) <= 20.0:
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
		_draw_legend()
		return
	var zoom: float = clampf(sqrt(_whole / _span), 1.0, 1.6)
	_reserve_ui()
	_draw_detail_ground(zoom)
	_draw_places(zoom)
	_draw_lairs(zoom)
	_draw_plane(zoom)
	_draw_raids()
	_draw_pings()
	_draw_crew()
	_draw_names(zoom)
	_draw_compass()
	_draw_eight()
	_draw_legend()
	if not _inked:
		_label(Vector2(_frame.size.x * 0.5, _frame.size.y * 0.3), "The ink is still wet", 18, INK)
	_draw_hover()


func _detail_level(zoom: float) -> int:
	if zoom >= 1.34:
		return 2
	if zoom >= 1.12:
		return 1
	return 0


func _legend_rect() -> Rect2:
	return Rect2(18.0, 18.0, LEGEND_W, LEGEND_H)


func _reserve_ui() -> void:
	_labels.clear()
	_labels.append(_legend_rect().grow(8.0))
	_labels.append(Rect2(_frame.size.x - 214.0, _frame.size.y - 214.0, 176.0, 176.0))
	_labels.append(Rect2(_frame.size.x * 0.5 - 240.0, _frame.size.y - 112.0, 480.0, 104.0))


## Carved letters: dark ink gets a paper halo, anything else an ink one.
func _label(at: Vector2, text: String, font_size: int, color: Color) -> void:
	var halo: Color = PAPER if color.get_luminance() < 0.3 else INK
	RuneText.draw(_marks, at, text, float(font_size) * 0.85, color, Color(halo, 0.85 * color.a))


## Places a label near `at + offset`, nudging it out of the way of labels already drawn this frame.
func _label_placed(at: Vector2, offset: Vector2, text: String, font_size: int, color: Color) -> void:
	var size_px: float = float(font_size) * 0.85
	var w: float = RuneText.width(text, size_px)
	var h: float = size_px + 4.0
	var base: Vector2 = at + offset
	var step: float = h + 5.0
	var candidates: Array[Vector2] = [
		base, base + Vector2(0, step), base - Vector2(0, step),
		base + Vector2(0, step * 2.0), base - Vector2(0, step * 2.0),
		base + Vector2(w * 0.6 + 12.0, -h * 0.3), base - Vector2(w * 0.6 + 12.0, -h * 0.3),
		base + Vector2(w * 0.6 + 12.0, h * 0.8), base - Vector2(w * 0.6 + 12.0, h * 0.8),
		base + Vector2(0, step * 3.0), base - Vector2(0, step * 3.0)]
	var chosen: Vector2 = base
	var placed: bool = false
	for c: Vector2 in candidates:
		var rect: Rect2 = Rect2(c.x - w * 0.5 - 4.0, c.y - size_px - 4.0, w + 8.0, h + 6.0)
		if rect.position.x < 10.0 or rect.position.y < 10.0 or rect.end.x > _frame.size.x - 10.0 or rect.end.y > _frame.size.y - 10.0:
			continue
		var blocked: bool = false
		for other: Rect2 in _labels:
			if rect.intersects(other):
				blocked = true
				break
		if not blocked:
			chosen = c
			_labels.append(rect)
			placed = true
			break
	if not placed:
		_labels.append(Rect2(chosen.x - w * 0.5 - 4.0, chosen.y - size_px - 4.0, w + 8.0, h + 6.0))
	_label(chosen, text, font_size, color)


func _medal(at: Vector2, radius: float, picture: Texture2D, ring: Color, tint: Color = Color.WHITE) -> void:
	_marks.draw_circle(at + Vector2(0, radius * 0.16), radius + 3.0, Color(0, 0, 0, 0.4), true, -1.0, true)
	_marks.draw_circle(at, radius + 2.0, ring, true, -1.0, true)
	_marks.draw_circle(at, radius, Color(0.16, 0.1, 0.06), true, -1.0, true)
	if picture != null:
		_marks.draw_texture_rect(picture, Rect2(at - Vector2.ONE * radius, Vector2.ONE * radius * 2.0), false, tint)


func _dot(at: Vector2, radius: float, color: Color) -> void:
	_marks.draw_circle(at, radius + 2.0, INK, true, -1.0, true)
	_marks.draw_circle(at, radius, color, true, -1.0, true)


## Roads, POI and landmark details only once the chart is zoomed in enough to read them.
func _draw_detail_ground(zoom: float) -> void:
	var level: int = _detail_level(zoom)
	if level < 1 or _charted == null:
		return
	for road: PackedVector3Array in _charted.roads:
		if road.size() < 2:
			continue
		var pts: PackedVector2Array = PackedVector2Array()
		for p: Vector3 in road:
			pts.append(_to_map(p))
		_marks.draw_polyline(pts, Color(PAPER, 0.35), 3.4, true)
		_marks.draw_polyline(pts, Color(0.45, 0.2, 0.1, 0.6), 1.6, true)
	for site: Dictionary in _charted.sites:
		var kind: String = str(site["kind"])
		if kind == "poi":
			var p_poi: Vector2 = _to_map(site["pos"])
			_marks.draw_circle(p_poi, 4.2, Color(PAPER, 0.85), true, -1.0, true)
			_marks.draw_arc(p_poi, 4.2, 0.0, TAU, 16, INK, 1.4, true)
			_marks.draw_circle(p_poi, 1.4, TEAL.darkened(0.15), true, -1.0, true)
		elif kind == "landmark":
			var p_land: Vector2 = _to_map(site["pos"])
			var mark: PackedVector2Array = PackedVector2Array([p_land + Vector2(0, -5.5), p_land + Vector2(4.5, 4.0), p_land + Vector2(-4.5, 4.0)])
			_marks.draw_colored_polygon(mark, Color(PAPER, 0.85))
			mark.append(mark[0])
			_stroke(mark, 1.4, INK)


## Signs for the places, drawn live so they stay sharp at every zoom.
func _draw_places(zoom: float) -> void:
	for site: Dictionary in _charted.sites:
		var p: Vector2 = _to_map(site["pos"])
		match str(site["kind"]):
			"village":
				_sign_village(p, 1.3 * zoom)
			"settlement":
				_sign_hamlet(p, zoom)
			"bridge":
				_sign_bridge(p, float(site["yaw"]), zoom)
	for site: Dictionary in _airfield_marks():
		_sign_airfield(_to_map(site["pos"]), float(site.get("yaw", 0.0)), zoom)
	for post: Dictionary in _outpost_marks():
		_sign_outpost(_to_map(post["pos"]), zoom, bool(post["held"]))


## Written last, so no den hides a name and no two labels fight for the same spot.
func _draw_names(zoom: float) -> void:
	var level: int = _detail_level(zoom)
	for site: Dictionary in _charted.sites:
		var p: Vector2 = _to_map(site["pos"])
		match str(site["kind"]):
			"village":
				_label_placed(p, Vector2(0, 32.0 * zoom), "HOME VILLAGE", 15, GOLD)
			"settlement":
				_label_placed(p, Vector2(0, 23.0 * zoom), str(IslandPlan.theme(site["type"])["name"]), 12, GOLD)
			"poi", "landmark":
				if level >= 2:
					_label_placed(p, Vector2(0, 16.0), _pretty(str(site["type"])), 10, DIM)
	for site: Dictionary in _airfield_marks():
		_label_placed(_to_map(site["pos"]), Vector2(0, 31.0 * zoom), "AIRFIELD", 12, GOLD)
	for post: Dictionary in _outpost_marks():
		var held: bool = bool(post["held"])
		_label_placed(_to_map(post["pos"]), Vector2(0, 22.0 * zoom), str(post["name"]), 11, GOLD if held else Color(0.58, 0.56, 0.53))
	var marker: Dictionary = _active_boss_marker()
	var marker_id: StringName = _marker_boss_id(marker)
	for lair: Dictionary in _lairs():
		if lair["id"] == marker_id:
			continue
		var state: String = get_boss_state(lair["id"])
		if state in ["Awake", "Marching"]:
			state = ""
		var p_lair: Vector2 = _to_map(lair["pos"])
		if state == "Unknown":
			if level >= 1:
				_label_placed(p_lair, Vector2(0, 30.0 * zoom), "UNKNOWN LAIR", 11, DIM)
		elif state == "Beaten":
			if level >= 1:
				_label_placed(p_lair, Vector2(0, 31.0 * zoom), "%s - BEATEN" % str(lair["name"]), 11, Color(0.56, 0.53, 0.5))
		elif state == "Sealed":
			if level >= 1:
				_label_placed(p_lair, Vector2(0, 31.0 * zoom), "%s - SEALED" % str(lair["name"]), 11, DIM)
		else:
			if level >= 1:
				_label_placed(p_lair, Vector2(0, 31.0 * zoom), "%s - %d SKULLS" % [str(lair["name"]), int(lair.get("skulls", 1))], 11, INK)
	if not marker.is_empty():
		var boss: BossBase = marker["boss"] as BossBase
		var p_boss: Vector2 = _to_map(marker["pos"])
		var text: String = "ACTIVE BOSS"
		if boss != null:
			text = "%s - %s" % [boss.get_display_name(), "MARCHING" if boss.is_marching_on_settlement() else "AWAKE"]
		_label_placed(p_boss, Vector2(0, -32.0 * zoom), text, 13, RED)
	var plane: Node3D = _plane_node()
	if plane != null:
		_label_placed(_to_map(plane.global_position), Vector2(0, -26.0 * zoom), "PLANE", 11, TEAL)
	if _mission_active:
		_label_placed(_to_map(_mission_pos), Vector2(0, -30.0), "OBJECTIVE", 12, TEAL)
	if _raid_active:
		_label_placed(_to_map(_raid_pos), Vector2(0, -30.0), "RAID", 12, RED)


func _stroke(points: PackedVector2Array, width: float = 1.8, color: Color = INK) -> void:
	_marks.draw_polyline(points, color, width, true)


## A gabled house with its base at `at`.
func _house(at: Vector2, w: float, h: float, fill: Color) -> void:
	var outline: PackedVector2Array = PackedVector2Array([at + Vector2(-w, 0), at + Vector2(-w, -h), at + Vector2(0, -h - w), at + Vector2(w, -h), at + Vector2(w, 0), at + Vector2(-w, 0)])
	_marks.draw_colored_polygon(outline.slice(0, 5), fill)
	_stroke(outline)


func _star(at: Vector2, outer: float, inner: float, fill: Color, outline: Color) -> void:
	var pts: PackedVector2Array = PackedVector2Array()
	for i: int in 10:
		var r: float = outer if i % 2 == 0 else inner
		var a: float = -PI * 0.5 + float(i) * TAU / 10.0
		pts.append(at + Vector2(cos(a), sin(a)) * r)
	for i: int in 10:
		var tri: PackedVector2Array = PackedVector2Array([at, pts[i], pts[(i + 1) % 10]])
		_marks.draw_colored_polygon(tri, fill)
	var edge: PackedVector2Array = pts.duplicate()
	edge.append(pts[0])
	_stroke(edge, maxf(1.4, outer * 0.14), outline)


## Home: a gold star around a warm hearth flame.
func _sign_village(p: Vector2, k: float) -> void:
	_marks.draw_circle(p, 20.0 * k, Color(PAPER, 0.82), true, -1.0, true)
	_marks.draw_arc(p, 20.0 * k, 0.0, TAU, 40, INK, 4.0, true)
	_marks.draw_arc(p, 20.0 * k, 0.0, TAU, 40, GOLD, 2.4, true)
	_star(p, 14.5 * k, 6.2 * k, GOLD, INK)
	_marks.draw_circle(p, 4.4 * k, INK, true, -1.0, true)
	_marks.draw_circle(p, 2.8 * k, Color(0.98, 0.55, 0.18), true, -1.0, true)


## Friendly settlement: a warm amber town diamond with a small house inside.
func _sign_hamlet(p: Vector2, k: float) -> void:
	var r: float = 11.5 * k
	var diamond: PackedVector2Array = PackedVector2Array([p + Vector2(0, -r), p + Vector2(r * 0.86, 0), p + Vector2(0, r), p + Vector2(-r * 0.86, 0)])
	_marks.draw_colored_polygon(diamond, GOLD)
	diamond.append(diamond[0])
	_stroke(diamond, 2.0, INK)
	_house(p + Vector2(0, 4.5 * k), 3.8 * k, 4.4 * k, PAPER)


## A held outpost flies a bright gold shield and flag; a lost one is a muted grey hollow ring.
func _sign_outpost(p: Vector2, k: float, held: bool) -> void:
	if not held:
		_marks.draw_arc(p, 9.5 * k, 0.0, TAU, 32, Color(0, 0, 0, 0.35), 4.2, true)
		_marks.draw_arc(p, 9.5 * k, 0.0, TAU, 32, Color(0.45, 0.43, 0.4, 0.95), 2.4, true)
		return
	var w: float = 9.0 * k
	var h: float = 11.0 * k
	_marks.draw_circle(p, 15.0 * k, Color(PAPER, 0.65), true, -1.0, true)
	var shield: PackedVector2Array = PackedVector2Array([p + Vector2(-w, -h * 0.82), p + Vector2(w, -h * 0.82), p + Vector2(w, h * 0.08), p + Vector2(0, h), p + Vector2(-w, h * 0.08)])
	_marks.draw_colored_polygon(shield, GOLD)
	shield.append(shield[0])
	_stroke(shield, 2.0, INK)
	_marks.draw_line(p + Vector2(-1.5 * k, -4.5 * k), p + Vector2(-1.5 * k, 5.5 * k), INK, 1.8, true)
	var flag: PackedVector2Array = PackedVector2Array([p + Vector2(-1.5 * k, -5.5 * k), p + Vector2(5.5 * k, -3.0 * k), p + Vector2(-1.5 * k, -0.5 * k)])
	_marks.draw_colored_polygon(flag, PAPER)
	flag.append(flag[0])
	_stroke(flag, 1.2, INK)


## The runway the way it really lies, in warm amber, with its dashed centreline.
func _sign_airfield(p: Vector2, yaw: float, k: float) -> void:
	var along: Vector2 = Vector2(sin(yaw), cos(yaw)) * 23.0 * k
	var across: Vector2 = along.orthogonal().normalized() * 6.5 * k
	var strip: PackedVector2Array = PackedVector2Array([p + along + across, p + along - across, p - along - across, p - along + across])
	_marks.draw_colored_polygon(strip, Color(PAPER, 0.95))
	strip.append(strip[0])
	_marks.draw_polyline(strip, INK, 3.8, true)
	_marks.draw_polyline(strip, GOLD, 2.0, true)
	_marks.draw_dashed_line(p - along * 0.8, p + along * 0.8, INK, 1.4, 4.5 * k)
	for side: float in [-1.0, 1.0]:
		var end: Vector2 = p + along * side * 0.72
		_marks.draw_line(end + across * 0.7, end - across * 0.7, INK, 2.0, true)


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


# --- Plane ---------------------------------------------------------------------------------------

func _draw_plane(zoom: float) -> void:
	var plane: Node3D = _plane_node()
	if plane == null:
		return
	var p: Vector2 = _to_map(plane.global_position)
	var plane_basis: Basis = plane.global_basis
	var f: Vector2 = Vector2(plane_basis.z.x, plane_basis.z.z)
	if f.length_squared() < 0.0001:
		f = Vector2(0, 1)
	f = f.normalized()
	var s: Vector2 = Vector2(-f.y, f.x)
	var k: float = 0.9 * zoom
	var dwarf: DwarfPlane = plane as DwarfPlane
	if dwarf != null and dwarf.is_airborne():
		_marks.draw_arc(p, 15.0 * k, 0.0, TAU, 28, Color(TEAL, 0.55), 1.8, true)
	_plane_icon(p, f, s, k, TEAL)


func _plane_icon(p: Vector2, f: Vector2, s: Vector2, k: float, color: Color) -> void:
	var tail_l: PackedVector2Array = PackedVector2Array([p - f * 6.5 * k + s * 6.5 * k, p - f * 9.5 * k + s * 6.5 * k, p - f * 9.5 * k + s * 1.5 * k, p - f * 7.0 * k + s * 1.5 * k])
	var tail_r: PackedVector2Array = PackedVector2Array([p - f * 6.5 * k - s * 6.5 * k, p - f * 9.5 * k - s * 6.5 * k, p - f * 9.5 * k - s * 1.5 * k, p - f * 7.0 * k - s * 1.5 * k])
	var wing_l: PackedVector2Array = PackedVector2Array([p + f * 4.5 * k + s * 15.0 * k, p + f * 1.5 * k + s * 15.0 * k, p - f * 2.5 * k + s * 2.2 * k, p + f * 2.5 * k + s * 2.2 * k])
	var wing_r: PackedVector2Array = PackedVector2Array([p + f * 4.5 * k - s * 15.0 * k, p + f * 1.5 * k - s * 15.0 * k, p - f * 2.5 * k - s * 2.2 * k, p + f * 2.5 * k - s * 2.2 * k])
	var body: PackedVector2Array = PackedVector2Array([p + f * 14.0 * k, p + f * 5.0 * k + s * 3.4 * k, p - f * 9.0 * k + s * 2.6 * k, p - f * 11.0 * k, p - f * 9.0 * k - s * 2.6 * k, p + f * 5.0 * k - s * 3.4 * k])
	var polys: Array[PackedVector2Array] = [tail_l, tail_r, wing_l, wing_r, body]
	for poly: PackedVector2Array in polys:
		_marks.draw_colored_polygon(poly, color)
		var edge: PackedVector2Array = poly.duplicate()
		edge.append(poly[0])
		_stroke(edge, 1.8, INK)


# --- Compass, pins, lairs, raids, crew -----------------------------------------------------------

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


## A skull emblem for lair difficulty / march danger.
func _skull(at: Vector2, size: float, fill: Color, outline: Color) -> void:
	var r: float = size * 0.5
	var head: Vector2 = at + Vector2(0, -size * 0.12)
	_marks.draw_circle(head + Vector2(0, 0.4), r + maxf(0.8, size * 0.12), outline, true, -1.0, true)
	_marks.draw_circle(head, r, fill, true, -1.0, true)
	var jaw: Rect2 = Rect2(at.x - size * 0.27, at.y + size * 0.18, size * 0.54, size * 0.34)
	_marks.draw_rect(jaw.grow(maxf(0.6, size * 0.1)), outline, true)
	_marks.draw_rect(jaw, fill, true)
	var eye: float = maxf(0.7, size * 0.13)
	_marks.draw_circle(at + Vector2(-size * 0.21, -size * 0.1), eye, outline, true, -1.0, true)
	_marks.draw_circle(at + Vector2(size * 0.21, -size * 0.1), eye, outline, true, -1.0, true)


func _skull_badge(at: Vector2, count: int, k: float, muted: bool) -> void:
	var w: float = 26.0 * k
	var h: float = 14.0 * k
	var rect: Rect2 = Rect2(at.x - w * 0.5, at.y - h * 0.5, w, h)
	var tone: Color = LOST if muted else BONE
	_marks.draw_rect(rect.grow(1.5), Color(0, 0, 0, 0.35), true)
	_marks.draw_rect(rect, Color(0.13, 0.09, 0.06, 0.92), true)
	_marks.draw_rect(rect, tone, false, maxf(1.0, 1.2 * k))
	_skull(at + Vector2(-6.5 * k, 0.0), 8.4 * k, tone, Color(0.13, 0.09, 0.06))
	var font: Font = get_theme_default_font()
	var fsize: int = maxi(9, int(10.0 * k))
	_marks.draw_string(font, at + Vector2(2.0 * k, 4.0 * k), str(clampi(count, 1, 3)), HORIZONTAL_ALIGNMENT_LEFT, -1, fsize, tone)


## One boss as a coin: its face, a question mark while nobody has met it, its skull count once found,
## faded and crossed out once it is beaten.
func _coin(at: Vector2, r: float, id: StringName, state: String, skulls: int = 0) -> void:
	if state == "Unknown":
		_medal(at, r, null, DIM)
		var size_px: int = int(r * 1.3)
		var font: Font = get_theme_default_font()
		_marks.draw_string(font, at + Vector2(-font.get_string_size("?", HORIZONTAL_ALIGNMENT_LEFT, -1, size_px).x * 0.5, size_px * 0.36), "?", HORIZONTAL_ALIGNMENT_LEFT, -1, size_px, BONE)
		return
	var up: bool = state in ["Awake", "Marching"]
	var dull: bool = state in ["Beaten", "Sealed"]
	_medal(at, r, _picture(PORTRAITS % String(id).to_lower()), RED if up else (LOST if dull else BONE), Color(0.62, 0.52, 0.4) if dull else Color.WHITE)
	if state == "Beaten":
		for way: Vector2 in [Vector2(1, 1), Vector2(1, -1)]:
			_marks.draw_line(at - way * r, at + way * r, PAPER, 7.0, true)
			_marks.draw_line(at - way * r, at + way * r, LOST, 4.0, true)
	if skulls > 0:
		var pk: float = clampf(r / 14.0, 0.85, 1.5)
		_skull_badge(at + Vector2(0, r + 10.0 * pk), skulls, pk, dull)


## The single red active-boss marker, mirroring RunDirector.get_active_boss_beacon_pos() for the red sky beacon.
func _active_boss_marker() -> Dictionary:
	var director: RunDirector = _director()
	var beacon: Vector3 = director.get_active_boss_beacon_pos() if director != null else Vector3.INF
	var awake: Array[BossBase] = []
	for node: Node in get_tree().get_nodes_in_group("boss"):
		var boss: BossBase = node as BossBase
		if boss != null and not boss.is_down() and boss.is_fighting():
			awake.append(boss)
	if beacon.is_finite():
		var nearest: BossBase = null
		var best_d: float = 18.0
		for boss: BossBase in awake:
			var d: float = boss.global_position.distance_to(beacon)
			if d < best_d:
				best_d = d
				nearest = boss
		return {"pos": beacon, "boss": nearest}
	if awake.is_empty():
		return {}
	# The beacon updates on the director's next frame; before that, pick the nearest titan like it does.
	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	var hero: Node3D = net.get_local_hero() if net != null else null
	var ref_pos: Vector3 = hero.global_position if hero != null else Vector3.ZERO
	var best: BossBase = awake[0]
	var best_d2: float = best.global_position.distance_squared_to(ref_pos)
	for boss: BossBase in awake:
		var d2: float = boss.global_position.distance_squared_to(ref_pos)
		if d2 < best_d2:
			best_d2 = d2
			best = boss
	return {"pos": best.global_position, "boss": best}


func _marker_boss_id(marker: Dictionary) -> StringName:
	var boss: BossBase = marker.get("boss") as BossBase
	return boss.get_kit().boss_id if boss != null else &""


func _draw_lairs(zoom: float) -> void:
	var marker: Dictionary = _active_boss_marker()
	var marker_id: StringName = _marker_boss_id(marker)
	for lair: Dictionary in _lairs():
		if lair["id"] == marker_id:
			continue
		var state: String = get_boss_state(lair["id"])
		# A second titan up at once keeps its neutral lair coin; only the beacon boss is red.
		if state in ["Awake", "Marching"]:
			state = ""
		var p: Vector2 = _to_map(lair["pos"])
		_sign_den(p, zoom)
		_coin(p, 14.0 * zoom, lair["id"], state, int(lair.get("skulls", 1)))
	if not marker.is_empty():
		var boss: BossBase = marker["boss"] as BossBase
		var p_boss: Vector2 = _to_map(marker["pos"])
		var r: float = 15.0 * zoom
		if boss != null and boss.is_marching_on_settlement():
			_marks.draw_dashed_line(p_boss, _to_map(boss.get_march_target()), RED, 2.6, 10.0, true, true)
		var pulse: float = fmod(_time * 1.25, 1.0)
		_marks.draw_arc(p_boss, r + 4.0 + pulse * 16.0, 0.0, TAU, 44, Color(RED, 0.95 * (1.0 - pulse)), 3.0, true)
		_marks.draw_arc(p_boss, r + 3.0, 0.0, TAU, 44, RED, 2.6, true)
		for i: int in 4:
			var way: Vector2 = Vector2.from_angle(float(i) * TAU / 4.0)
			_marks.draw_line(p_boss + way * (r + 3.0), p_boss + way * (r + 11.0), RED, 3.0, true)
		if boss != null:
			var id: StringName = boss.get_kit().boss_id
			_medal(p_boss, r, _picture(PORTRAITS % String(id).to_lower()), RED)
			_skull_badge(p_boss + Vector2(0, r + 10.0 * zoom), _skulls_of(id), zoom, false)
		else:
			_marks.draw_circle(p_boss, r, Color(RED, 0.28), true, -1.0, true)
			_marks.draw_arc(p_boss, r, 0.0, TAU, 32, RED, 2.5, true)


## The eight along the lower edge: how far the crew has come, at a glance.
func _draw_eight() -> void:
	var kits: Array[BossKitResource] = Roster.boss_kits()
	var y: float = _frame.size.y - 62.0
	for i: int in kits.size():
		var id: StringName = kits[i].boss_id
		_coin(Vector2(_frame.size.x * 0.5 + (i - (kits.size() - 1) * 0.5) * 50.0, y), 16.0, id, get_boss_state(id), _skulls_of(id))


func _draw_raids() -> void:
	if _mission_active:
		var p: Vector2 = _to_map(_mission_pos)
		var pulse: float = fmod(_time * 0.8, 1.0)
		_marks.draw_arc(p, 14.0 + 3.0 * sin(_time * 3.0), 0.0, TAU, 36, TEAL, 3.0, true)
		_marks.draw_arc(p, 20.0 + pulse * 14.0, 0.0, TAU, 36, Color(TEAL, 0.9 * (1.0 - pulse)), 2.2, true)
		var obj: PackedVector2Array = PackedVector2Array([p + Vector2(0, -8.0), p + Vector2(7.0, 0), p + Vector2(0, 8.0), p + Vector2(-7.0, 0)])
		_marks.draw_colored_polygon(obj, TEAL)
		obj.append(obj[0])
		_stroke(obj, 1.8, INK)
	if _raid_active:
		var p_raid: Vector2 = _to_map(_raid_pos)
		_marks.draw_arc(p_raid, 18.0 + 5.0 * sin(_time * 6.0), 0.0, TAU, 36, RED, 3.5, true)
		_marks.draw_arc(p_raid, 11.0, 0.0, TAU, 32, Color(RED, 0.8), 2.0, true)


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
		if ahead.length_squared() < 0.001:
			ahead = Vector2(0, 1)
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
			var label_text: String = net.get_display_name(hero.get_peer_id()) if net != null else "Hero"
			_label_placed(edge, Vector2(0, -20), label_text, 13, color.lightened(0.3))
			if CookedLedger.me() != null:
				var tier: int = CookedLedger.tier(hero.get_peer_id())
				CookedBadge.icon(_marks, edge + Vector2(-26, 22), 4.5, tier)
				_label(edge + Vector2(6, 26), CookedBadge.word(tier), 12, color.lightened(0.3))


## Player pings as pulsing ground rings in the pinger's hero colour, with the distance.
func _draw_pings() -> void:
	var board: PingBoard = _board()
	if board == null:
		return
	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	var hero: Node3D = net.get_local_hero() if net != null else null
	var pings: Dictionary[int, Vector3] = board.get_pings()
	for peer: int in pings:
		var color: Color = PingBoard.color_of(peer, get_tree())
		var p: Vector2 = _to_map(pings[peer]).clamp(Vector2(16, 40), _frame.size - Vector2.ONE * 12.0)
		var pulse: float = fmod(_time * 1.4, 1.0)
		_marks.draw_arc(p, 8.0, 0.0, TAU, 32, INK, 4.2, true)
		_marks.draw_arc(p, 8.0, 0.0, TAU, 32, color, 2.6, true)
		_marks.draw_arc(p, 8.0 + pulse * 16.0, 0.0, TAU, 36, Color(color, 1.0 - pulse), 2.4, true)
		_marks.draw_circle(p, 3.0, INK, true, -1.0, true)
		_marks.draw_circle(p, 1.8, color, true, -1.0, true)
		if hero != null:
			var dist: int = int(Vector2(pings[peer].x - hero.global_position.x, pings[peer].z - hero.global_position.z).length())
			_label_placed(p, Vector2(0, -16), "%d m" % dist, 13, color.lightened(0.15))


# --- Legend --------------------------------------------------------------------------------------

func _legend_shield(at: Vector2, size: float) -> void:
	var w: float = size
	var h: float = size * 1.15
	var shield: PackedVector2Array = PackedVector2Array([at + Vector2(-w, -h * 0.82), at + Vector2(w, -h * 0.82), at + Vector2(w, h * 0.08), at + Vector2(0, h), at + Vector2(-w, h * 0.08)])
	_marks.draw_colored_polygon(shield, GOLD)
	shield.append(shield[0])
	_stroke(shield, 1.4, INK)
	_marks.draw_line(at + Vector2(0, -h * 0.45), at + Vector2(0, h * 0.45), INK, 1.4, true)


func _draw_legend_icon(index: int, at: Vector2) -> void:
	match index:
		0:
			_star(at, 7.0, 3.0, GOLD, INK)
		1:
			var dir: Vector2 = Vector2(0.78, -0.62).normalized()
			var side: Vector2 = dir.orthogonal() * 2.4
			var strip_l: PackedVector2Array = PackedVector2Array([at + dir * 8.0 + side, at + dir * 8.0 - side, at - dir * 8.0 - side, at - dir * 8.0 + side])
			_marks.draw_colored_polygon(strip_l, Color(PAPER, 0.95))
			strip_l.append(strip_l[0])
			_marks.draw_polyline(strip_l, INK, 3.0, true)
			_marks.draw_polyline(strip_l, GOLD, 1.6, true)
			_marks.draw_dashed_line(at - dir * 6.0, at + dir * 6.0, INK, 1.0, 3.0)
		2:
			var diamond_l: PackedVector2Array = PackedVector2Array([at + Vector2(0, -7), at + Vector2(6, 0), at + Vector2(0, 7), at + Vector2(-6, 0)])
			_marks.draw_colored_polygon(diamond_l, GOLD)
			diamond_l.append(diamond_l[0])
			_stroke(diamond_l, 1.4, INK)
		3:
			_legend_shield(at + Vector2(-6, 0), 5.5)
			_marks.draw_arc(at + Vector2(8, 0), 4.5, 0.0, TAU, 20, LOST, 1.8, true)
		4:
			_marks.draw_arc(at, 6.0, 0.0, TAU, 24, RED, 1.8, true)
			for k: int in 4:
				var way_k: Vector2 = Vector2.from_angle(float(k) * TAU / 4.0)
				_marks.draw_line(at + way_k * 6.0, at + way_k * 10.0, RED, 1.8, true)
		5:
			_marks.draw_circle(at + Vector2(-7, 0), 6.5, INK, true, -1.0, true)
			_marks.draw_circle(at + Vector2(-7, 0), 5.0, Color(0.16, 0.1, 0.06), true, -1.0, true)
			var font: Font = get_theme_default_font()
			_marks.draw_string(font, at + Vector2(-10.0, 3.5), "?", HORIZONTAL_ALIGNMENT_LEFT, -1, 10, BONE)
			_skull(at + Vector2(8, 0), 10.0, BONE, INK)
		6:
			_plane_icon(at, Vector2(1, 0), Vector2(0, 1), 0.42, TEAL)
		7:
			var arrow_l: PackedVector2Array = PackedVector2Array([at + Vector2(0, -7), at + Vector2(6, 5), at + Vector2(0, 2), at + Vector2(-6, 5)])
			_marks.draw_colored_polygon(arrow_l, _legend_crew)
			arrow_l.append(arrow_l[0])
			_stroke(arrow_l, 1.4, INK)
		8:
			_marks.draw_arc(at, 6.0, 0.0, TAU, 24, TEAL, 2.0, true)
			var obj_l: PackedVector2Array = PackedVector2Array([at + Vector2(0, -4), at + Vector2(3.5, 0), at + Vector2(0, 4), at + Vector2(-3.5, 0)])
			_marks.draw_colored_polygon(obj_l, TEAL)


func _draw_legend() -> void:
	var rect: Rect2 = _legend_rect()
	var font: Font = get_theme_default_font()
	_marks.draw_rect(Rect2(rect.position + Vector2(3, 3), rect.size), Color(0, 0, 0, 0.35), true)
	_marks.draw_rect(rect, Color(0.12, 0.08, 0.05, 0.9), true)
	_marks.draw_rect(rect, Color(GOLD, 0.9), false, 2.0)
	_marks.draw_string(font, Vector2(rect.position.x + 12.0, rect.position.y + 21.0), "Legend", HORIZONTAL_ALIGNMENT_LEFT, -1, 13, GOLD)
	var rows: Array[String] = ["Home Village", "Airfield", "Settlement", "Outpost", "Active Boss", "Lair (?, Skulls)", "Plane", "Crew", "Aether Objective"]
	for i: int in rows.size():
		var cy: float = rect.position.y + 40.0 + float(i) * 17.0
		var icon_at: Vector2 = Vector2(rect.position.x + 24.0, cy - 4.0)
		_draw_legend_icon(i, icon_at)
		_marks.draw_string(font, Vector2(rect.position.x + 48.0, cy), rows[i], HORIZONTAL_ALIGNMENT_LEFT, -1, 11, BONE)
	var line_y: float = rect.position.y + 40.0 + float(rows.size() - 1) * 17.0 + 12.0
	_marks.draw_line(Vector2(rect.position.x + 12.0, line_y), Vector2(rect.end.x - 12.0, line_y), Color(GOLD, 0.45), 1.0, true)
	var controls: Array[String] = ["Click Outpost: Fast Travel", "Right-Click: Ping | Scroll: Zoom", "M: Close"]
	for j: int in controls.size():
		_marks.draw_string(font, Vector2(rect.position.x + 12.0, line_y + 15.0 + float(j) * 12.0), controls[j], HORIZONTAL_ALIGNMENT_LEFT, -1, 10, Color(PAPER, 0.88))


# --- Hover ---------------------------------------------------------------------------------------

## The name of what lies under the cursor, and nothing over empty ground.
func _draw_hover() -> void:
	var at: Vector2 = _frame.get_local_mouse_position()
	if _drag_from != Vector2.INF:
		return
	if _legend_rect().has_point(at):
		return
	for lair: Dictionary in _lairs():
		if at.distance_to(_to_map(lair["pos"])) < 24.0:
			var state: String = get_boss_state(lair["id"])
			var skulls: int = int(lair.get("skulls", 1))
			var text: String = ""
			match state:
				"Unknown":
					text = "Undiscovered lair"
				"Beaten":
					text = "%s: beaten" % str(lair["name"])
				"Sealed":
					text = "%s: sealed until the other seven fall" % str(lair["name"])
				"":
					text = "%s: %d skulls, sleeping" % [str(lair["name"]), skulls]
				_:
					text = "%s: %s" % [str(lair["name"]), state.to_lower()]
			_label(at + Vector2(0, -20), text, 16, INK)
			return
	var marker: Dictionary = _active_boss_marker()
	if not marker.is_empty():
		var p_boss: Vector2 = _to_map(marker["pos"])
		if at.distance_to(p_boss) < 26.0:
			var boss: BossBase = marker["boss"] as BossBase
			if boss != null:
				_label(at + Vector2(0, -20), "%s: %d skulls, %s" % [boss.get_display_name(), _skulls_of(boss.get_kit().boss_id), "marching on the village" if boss.is_marching_on_settlement() else "awake"], 16, RED)
			else:
				_label(at + Vector2(0, -20), "Active boss", 16, RED)
			return
	for post: Dictionary in _outpost_marks():
		if at.distance_to(_to_map(post["pos"])) < 22.0:
			if bool(post["held"]):
				_label(at + Vector2(0, -20), "Your outpost: click to travel", 16, GOLD)
			else:
				_label(at + Vector2(0, -20), "%s: lost outpost" % str(post["name"]), 16, Color(0.55, 0.52, 0.5))
			return
	var plane: Node3D = _plane_node()
	if plane != null and at.distance_to(_to_map(plane.global_position)) < 20.0:
		var dwarf: DwarfPlane = plane as DwarfPlane
		_label(at + Vector2(0, -20), "The plane: %s" % ("flying" if dwarf != null and dwarf.is_airborne() else "parked"), 16, TEAL)
		return
	for site: Dictionary in _charted.sites:
		if at.distance_to(_to_map(site["pos"])) < 24.0:
			match str(site["kind"]):
				"village":
					_label(at + Vector2(0, -20), "Home Village", 16, GOLD)
					return
				"settlement":
					_label(at + Vector2(0, -20), str(IslandPlan.theme(site["type"])["name"]), 16, GOLD)
					return
				"poi", "landmark":
					if _detail_level(clampf(sqrt(_whole / _span), 1.0, 1.6)) >= 1:
						_label(at + Vector2(0, -20), _pretty(str(site["type"])), 16, INK)
						return
	for site: Dictionary in _airfield_marks():
		if at.distance_to(_to_map(site["pos"])) < 28.0:
			_label(at + Vector2(0, -20), "Airfield", 16, GOLD)
			return

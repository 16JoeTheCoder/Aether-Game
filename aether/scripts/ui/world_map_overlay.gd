class_name WorldMapOverlay
extends Control

## Full-screen map & Dwarf Elder's Guide Board (Pass 8, toggled by M / map_toggle).
## Shows the 750 m island, 4 biome rings, home village, outposts (click reclaimed to fast travel),
## boss lairs (1/2/3 skulls), hero positions, active mission/raid markers, and click-to-drop waypoint.

const ISLAND_RADIUS_M: float = 750.0
const BIOME_RADII_M: Array[float] = [250.0, 440.0, 610.0, 750.0]
const BIOME_COLORS: Array[Color] = [
	Color(0.24, 0.44, 0.24, 0.85),
	Color(0.46, 0.30, 0.20, 0.85),
	Color(0.26, 0.38, 0.56, 0.85),
	Color(0.42, 0.16, 0.20, 0.85),
]
const WAYPOINT_SCENE: String = "res://assets/models/pairs/f2-world-b/waypoint_light_pillar/waypoint_light_pillar.tscn"
const GUIDE_BOSSES: Array[Dictionary] = [
	{
		"id": "hive_lord",
		"name": "Hive-Lord",
		"skulls": 1,
		"portrait": "res://assets/models/pairs/f2-world-b/boss_portraits/hive_lord.png",
		"accent": Color(0.65, 0.42, 0.95),
	},
	{
		"id": "rift_archon",
		"name": "Rift-Archon",
		"skulls": 2,
		"portrait": "res://assets/models/pairs/f2-world-b/boss_portraits/rift_archon.png",
		"accent": Color(0.35, 0.85, 1.0),
	},
	{
		"id": "ashen_colossus",
		"name": "Ashen Colossus",
		"skulls": 3,
		"portrait": "res://assets/models/pairs/f2-world-b/boss_portraits/ashen_colossus.png",
		"accent": Color(1.0, 0.45, 0.2),
	},
]

var _open: bool = false
var _waypoint: Vector3 = Vector3.ZERO
var _has_waypoint: bool = false
var _waypoint_node: Node3D
var _map_canvas: Control
var _guide_panel: PanelContainer
var _raid_pos: Vector3 = Vector3.ZERO
var _raid_active: bool = false
var _mission_pos: Vector3 = Vector3.ZERO
var _mission_active: bool = false
var _pulse: float = 0.0


func _ready() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_STOP
	visible = false
	_build_ui()
	GameEvents.mission_started.connect(func(_t: int, target_pos: Vector3, _title: String) -> void:
		_mission_pos = target_pos
		_mission_active = true
	)
	GameEvents.mission_completed.connect(func(_t: int, _s: float, _a: int) -> void:
		_mission_active = false
	)


func _build_ui() -> void:
	var bg: ColorRect = ColorRect.new()
	bg.set_anchors_preset(Control.PRESET_FULL_RECT)
	bg.color = Color(0.03, 0.04, 0.06, 0.86)
	bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(bg)

	_map_canvas = Control.new()
	_map_canvas.name = "MapCanvas"
	_map_canvas.set_anchors_preset(Control.PRESET_FULL_RECT)
	_map_canvas.anchor_right = 0.72
	_map_canvas.mouse_filter = Control.MOUSE_FILTER_STOP
	_map_canvas.draw.connect(_draw_map)
	_map_canvas.gui_input.connect(_on_map_input)
	add_child(_map_canvas)

	var hint: Label = Label.new()
	hint.text = "M close  |  Click map: waypoint  |  Click teal outpost: fast travel"
	hint.position = Vector2(28, 22)
	hint.add_theme_font_size_override("font_size", 15)
	hint.add_theme_color_override("font_color", Color(0.84, 0.88, 0.94, 0.85))
	add_child(hint)

	# Right-hand compact Dwarf Elder's Guide Board (3 boss portraits, 1/2/3 skulls)
	_guide_panel = PanelContainer.new()
	_guide_panel.name = "GuideBoard"
	_guide_panel.set_anchors_preset(Control.PRESET_RIGHT_WIDE)
	_guide_panel.anchor_left = 0.73
	_guide_panel.offset_left = 12
	_guide_panel.offset_top = 48
	_guide_panel.offset_right = -24
	_guide_panel.offset_bottom = -48
	var style: StyleBoxFlat = StyleBoxFlat.new()
	style.bg_color = Color(0.07, 0.08, 0.11, 0.94)
	style.border_color = Color(0.55, 0.44, 0.28, 0.8)
	style.set_border_width_all(2)
	style.set_corner_radius_all(8)
	style.set_content_margin_all(16)
	_guide_panel.add_theme_stylebox_override("panel", style)
	add_child(_guide_panel)

	var vbox: VBoxContainer = VBoxContainer.new()
	vbox.add_theme_constant_override("separation", 12)
	_guide_panel.add_child(vbox)

	var title: Label = Label.new()
	title.text = "ELDER'S BOARD"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_font_size_override("font_size", 20)
	title.add_theme_color_override("font_color", Color(0.96, 0.84, 0.56))
	vbox.add_child(title)

	for boss: Dictionary in GUIDE_BOSSES:
		vbox.add_child(_make_boss_card(boss))


func _make_boss_card(boss: Dictionary) -> Control:
	var card: PanelContainer = PanelContainer.new()
	var cs: StyleBoxFlat = StyleBoxFlat.new()
	cs.bg_color = Color(0.11, 0.12, 0.16, 0.95)
	cs.border_color = boss["accent"] as Color
	cs.set_border_width_all(1)
	cs.set_corner_radius_all(6)
	cs.set_content_margin_all(8)
	card.add_theme_stylebox_override("panel", cs)

	var row: HBoxContainer = HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	card.add_child(row)

	var portrait_rect: TextureRect = TextureRect.new()
	portrait_rect.custom_minimum_size = Vector2(72, 72)
	portrait_rect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	portrait_rect.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	var ppath: String = str(boss["portrait"])
	if ResourceLoader.exists(ppath):
		portrait_rect.texture = load(ppath) as Texture2D
	row.add_child(portrait_rect)

	var info: VBoxContainer = VBoxContainer.new()
	info.alignment = BoxContainer.ALIGNMENT_CENTER
	row.add_child(info)

	var nm: Label = Label.new()
	nm.text = str(boss["name"])
	nm.add_theme_font_size_override("font_size", 17)
	nm.add_theme_color_override("font_color", Color(0.94, 0.95, 0.98))
	info.add_child(nm)

	var skulls: Label = Label.new()
	var sk_count: int = int(boss["skulls"])
	skulls.text = ("◆ ".repeat(sk_count)).strip_edges() + "  (%d)" % sk_count
	skulls.add_theme_font_size_override("font_size", 14)
	skulls.add_theme_color_override("font_color", boss["accent"] as Color)
	info.add_child(skulls)

	return card


func toggle() -> void:
	_open = not _open
	visible = _open
	if _open:
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
		_map_canvas.queue_redraw()
	else:
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED


func is_open() -> bool:
	return _open


func get_guide_board_count() -> int:
	return GUIDE_BOSSES.size()


func get_waypoint() -> Vector3:
	return _waypoint


func set_raid_warning(active: bool, world_pos: Vector3 = Vector3.ZERO) -> void:
	_raid_active = active
	_raid_pos = world_pos


func drop_waypoint(world_pos: Vector3) -> void:
	var ty: float = _terrain_height(world_pos.x, world_pos.z)
	_waypoint = Vector3(world_pos.x, ty, world_pos.z)
	_has_waypoint = true
	if _waypoint_node == null or not is_instance_valid(_waypoint_node):
		if ResourceLoader.exists(WAYPOINT_SCENE):
			var scene: PackedScene = load(WAYPOINT_SCENE) as PackedScene
			if scene != null:
				_waypoint_node = scene.instantiate() as Node3D
		if _waypoint_node == null:
			var beam: MeshInstance3D = MeshInstance3D.new()
			var cyl: CylinderMesh = CylinderMesh.new()
			cyl.top_radius = 0.6
			cyl.bottom_radius = 1.2
			cyl.height = 140.0
			beam.mesh = cyl
			beam.position.y = 70.0
			beam.material_override = Fx.glow(Color(0.4, 0.92, 1.0), 4.0, 0.55)
			beam.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			_waypoint_node = beam
		_waypoint_node.name = "MapWaypointPillar"
		get_tree().root.add_child(_waypoint_node)
	_waypoint_node.global_position = _waypoint
	_waypoint_node.visible = true
	if _map_canvas != null:
		_map_canvas.queue_redraw()


func _process(delta: float) -> void:
	if not _open:
		return
	_pulse += delta * 3.5
	_map_canvas.queue_redraw()


func _map_center_and_radius() -> Dictionary:
	var sz: Vector2 = _map_canvas.size
	var r: float = minf(sz.x, sz.y) * 0.42
	return {"center": sz * 0.5 + Vector2(0.0, 14.0), "radius": maxf(80.0, r)}


func _world_to_map(world_pos: Vector3, center: Vector2, map_r: float) -> Vector2:
	return center + Vector2(world_pos.x, world_pos.z) * (map_r / ISLAND_RADIUS_M)


func _map_to_world(screen_pos: Vector2, center: Vector2, map_r: float) -> Vector3:
	var rel: Vector2 = (screen_pos - center) / (map_r / ISLAND_RADIUS_M)
	return Vector3(rel.x, _terrain_height(rel.x, rel.y), rel.y)


func _terrain_height(wx: float, wz: float) -> float:
	var wg: Node = get_tree().root.find_child("WorldGenerator", true, false)
	if wg != null and wg.has_method("get_terrain_height_at"):
		return float(wg.call("get_terrain_height_at", Vector3(wx, 0.0, wz)))
	return 0.0


func _on_map_input(event: InputEvent) -> void:
	if not (event is InputEventMouseButton):
		return
	var mb: InputEventMouseButton = event as InputEventMouseButton
	if not mb.pressed or mb.button_index != MOUSE_BUTTON_LEFT:
		return
	var geom: Dictionary = _map_center_and_radius()
	var center: Vector2 = geom["center"] as Vector2
	var map_r: float = float(geom["radius"])
	var click: Vector2 = mb.position

	# 1. Check click on any reclaimed outpost -> fast travel local hero
	for node: Node in get_tree().get_nodes_in_group("outposts"):
		var op: Node3D = node as Node3D
		if op == null or not op.has_method("is_reclaimed") or not bool(op.call("is_reclaimed")):
			continue
		var mp: Vector2 = _world_to_map(op.global_position, center, map_r)
		if click.distance_to(mp) <= 18.0:
			var target: Vector3 = op.call("get_respawn_position") as Vector3 if op.has_method("get_respawn_position") else op.global_position
			_fast_travel_local(target)
			return

	# 2. Otherwise drop/move waypoint inside the island disc
	if click.distance_to(center) <= map_r * 1.05:
		drop_waypoint(_map_to_world(click, center, map_r))


func _fast_travel_local(target: Vector3) -> void:
	for node: Node in get_tree().get_nodes_in_group("heroes"):
		var hero: Node3D = node as Node3D
		if hero != null and hero.is_multiplayer_authority():
			hero.global_position = target + Vector3.UP * 1.2
			hero.reset_physics_interpolation()
			Fx.ticker("Fast travelled to outpost.")
			toggle()
			return


func _draw_map() -> void:
	var geom: Dictionary = _map_center_and_radius()
	var center: Vector2 = geom["center"] as Vector2
	var map_r: float = float(geom["radius"])
	var font: Font = ThemeDB.fallback_font

	# Outer biome rings (largest to smallest)
	for i: int in range(BIOME_RADII_M.size() - 1, -1, -1):
		var rr: float = map_r * (BIOME_RADII_M[i] / ISLAND_RADIUS_M)
		_map_canvas.draw_circle(center, rr, BIOME_COLORS[i])
		_map_canvas.draw_arc(center, rr, 0.0, TAU, 72, Color(0.85, 0.9, 0.95, 0.25), 1.5)

	# Home Dwarf Village at center
	_map_canvas.draw_circle(center, 11.0, Color(1.0, 0.84, 0.36))
	_map_canvas.draw_arc(center, 14.0, 0.0, TAU, 24, Color(1.0, 0.92, 0.65), 2.0)
	_map_canvas.draw_string(font, center + Vector2(-28, 28), "VILLAGE", HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Color(1.0, 0.92, 0.65))

	# Outposts
	for node: Node in get_tree().get_nodes_in_group("outposts"):
		var op: Node3D = node as Node3D
		if op == null:
			continue
		var reclaimed: bool = op.has_method("is_reclaimed") and bool(op.call("is_reclaimed"))
		var p: Vector2 = _world_to_map(op.global_position, center, map_r)
		var col: Color = Color(0.25, 0.95, 0.88) if reclaimed else Color(0.95, 0.42, 0.28)
		_map_canvas.draw_rect(Rect2(p - Vector2(7, 7), Vector2(14, 14)), col)
		_map_canvas.draw_rect(Rect2(p - Vector2(7, 7), Vector2(14, 14)), Color.WHITE, false, 1.5)

	# Boss lairs (via world_gen.get_lairs())
	var wg: Node = get_tree().root.find_child("WorldGenerator", true, false)
	if wg != null and wg.has_method("get_lairs"):
		var lairs: Array = wg.call("get_lairs") as Array
		for item: Variant in lairs:
			if not (item is Dictionary):
				continue
			var ldict: Dictionary = item as Dictionary
			var lpos: Vector3 = ldict.get("pos", Vector3.ZERO) as Vector3
			var skulls: int = int(ldict.get("skulls", 1))
			var lp: Vector2 = _world_to_map(lpos, center, map_r)
			_map_canvas.draw_circle(lp, 9.0, Color(0.75, 0.2, 0.35))
			_map_canvas.draw_arc(lp, 11.0, 0.0, TAU, 20, Color(1.0, 0.72, 0.45), 1.8)
			_map_canvas.draw_string(font, lp + Vector2(-12, -14), "◆".repeat(skulls), HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Color(1.0, 0.78, 0.45))

	# Mission / Raid warnings
	if _mission_active:
		var mp: Vector2 = _world_to_map(_mission_pos, center, map_r)
		_map_canvas.draw_arc(mp, 13.0 + sin(_pulse) * 3.0, 0.0, TAU, 24, Color(1.0, 0.9, 0.3), 2.5)
	if _raid_active:
		var rp: Vector2 = _world_to_map(_raid_pos, center, map_r)
		_map_canvas.draw_arc(rp, 15.0 + sin(_pulse * 1.8) * 4.0, 0.0, TAU, 24, Color(1.0, 0.2, 0.2), 3.0)

	# Pass 9: Marching bosses heading toward a settlement (visible + path line so heroes can intercept)
	for node: Node in get_tree().get_nodes_in_group("boss"):
		var boss: BossBase = node as BossBase
		if boss == null or boss.is_down() or not boss.is_marching_on_settlement():
			continue
		var bp: Vector2 = _world_to_map(boss.global_position, center, map_r)
		var tp: Vector2 = _world_to_map(boss.get_march_target(), center, map_r)
		_map_canvas.draw_line(bp, tp, Color(1.0, 0.35, 0.15, 0.8), 2.5)
		_map_canvas.draw_circle(bp, 10.0, Color(1.0, 0.22, 0.18))
		_map_canvas.draw_arc(bp, 14.0 + sin(_pulse * 2.2) * 3.0, 0.0, TAU, 20, Color(1.0, 0.85, 0.35), 2.5)
		_map_canvas.draw_string(font, bp + Vector2(-28, -16), "MARCHING", HORIZONTAL_ALIGNMENT_LEFT, -1, 11, Color(1.0, 0.78, 0.35))

	# Heroes
	for node: Node in get_tree().get_nodes_in_group("heroes"):
		var hero: Node3D = node as Node3D
		if hero == null:
			continue
		var hp: Vector2 = _world_to_map(hero.global_position, center, map_r)
		var is_local: bool = hero.is_multiplayer_authority()
		_map_canvas.draw_circle(hp, 6.0 if is_local else 4.5, Color(1.0, 1.0, 1.0) if is_local else Color(0.55, 0.85, 1.0))
		_map_canvas.draw_arc(hp, 8.0 if is_local else 6.0, 0.0, TAU, 16, Color(0.1, 0.15, 0.2), 1.5)

	# Waypoint diamond
	if _has_waypoint:
		var wp: Vector2 = _world_to_map(_waypoint, center, map_r)
		var d: float = 9.0 + sin(_pulse) * 2.0
		var pts: PackedVector2Array = PackedVector2Array([
			wp + Vector2(0, -d),
			wp + Vector2(d, 0),
			wp + Vector2(0, d),
			wp + Vector2(-d, 0),
		])
		_map_canvas.draw_colored_polygon(pts, Color(0.4, 0.95, 1.0))
		pts.append(pts[0])
		_map_canvas.draw_polyline(pts, Color.WHITE, 1.5)

class_name WallOfShameHologram
extends Node3D

## Slowly rotating replay of last match's worst friendly launch.

const LINE_COLOR: Color = Color(1.0, 0.62, 0.25)
const TEXT_COLOR: Color = Color(0.6, 1.0, 0.85)
const SPAN_M: float = 5.0

var _record: Dictionary = {}
var _spinner: Node3D
var _title: Label3D
var _stats: Label3D
var _roast: Label3D


func _ready() -> void:
	add_to_group("wall_of_shame")
	_spinner = Node3D.new()
	add_child(_spinner)
	_title = _label(3.4, 64, LINE_COLOR)
	_title.text = "WALL OF SHAME"
	_stats = _label(2.95, 36, TEXT_COLOR)
	_roast = _label(-0.4, 28, TEXT_COLOR)
	set_record(_record)


func _label(height: float, size: int, color: Color) -> Label3D:
	var l: Label3D = Fx.sign3d("", color, size)
	l.position.y = height
	add_child(l)
	return l


func get_record() -> Dictionary:
	return _record


func is_showing_placeholder() -> bool:
	return _record.is_empty()


func refresh_from_profile() -> void:
	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	if net != null:
		set_record(net.get_profile_store().get_last_wall_of_shame())


func set_record(record: Dictionary) -> void:
	_record = record
	if _spinner == null:
		return
	for child: Node in _spinner.get_children():
		child.queue_free()
	if record.is_empty():
		_stats.text = "AWAITING FIRST INCIDENT, CAPTAIN."
		_roast.text = ""
		return
	var rec: GameTypes.WallOfShameRecord = GameTypes.WallOfShameRecord.from_dict(record)
	_stats.text = "%s > %s\nLAUNCH %.1f m   IMPACT %.1f m/s" % [rec.culprit_name, rec.victim_name, rec.launch_distance_m, rec.impact_speed_mps]
	_roast.text = rec.jarvis_roast
	_build_path(rec.trajectory_points, rec.launch_distance_m)


func _build_path(points: PackedVector3Array, distance_m: float) -> void:
	if points.size() < 2:
		points = PackedVector3Array()
		for i: int in 12:
			var t: float = i / 11.0
			points.append(Vector3(distance_m * t, distance_m * 1.2 * t * (1.0 - t), 0.0))
	var box: AABB = AABB(points[0], Vector3.ZERO)
	for p: Vector3 in points:
		box = box.expand(p)
	var fit: float = SPAN_M / maxf(0.1, box.get_longest_axis_size())
	var center: Vector3 = Vector3(box.get_center().x, box.position.y, box.get_center().z)
	var lines: ImmediateMesh = ImmediateMesh.new()
	lines.surface_begin(Mesh.PRIMITIVE_LINE_STRIP)
	for p: Vector3 in points:
		lines.surface_add_vertex((p - center) * fit)
	lines.surface_end()
	var path: MeshInstance3D = Fx.mesh(lines, Fx.glow(LINE_COLOR, 3.0))
	path.name = "Trajectory"
	_spinner.add_child(path)
	var victim: MeshInstance3D = Fx.mesh(Fx.ball(0.14), Fx.glow(TEXT_COLOR, 3.0))
	victim.position = (points[points.size() - 1] - center) * fit
	_spinner.add_child(victim)


func _process(delta: float) -> void:
	_spinner.rotate_y(delta * 0.25)

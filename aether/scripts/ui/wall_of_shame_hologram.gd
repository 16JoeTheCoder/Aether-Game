class_name WallOfShameHologram
extends Node3D

## Compact rotating trajectory hologram of last match's worst friendly launch (no floating world-space signage).

const LINE_COLOR: Color = Color(0.85, 0.56, 0.24)
const TEXT_COLOR: Color = Color(0.55, 0.78, 0.8)
const SPAN_M: float = 4.2

var _record: Dictionary = {}
var _spinner: Node3D


func _ready() -> void:
	add_to_group("wall_of_shame")
	_spinner = Node3D.new()
	add_child(_spinner)
	set_record(_record)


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
		return
	var rec: GameTypes.WallOfShameRecord = GameTypes.WallOfShameRecord.from_dict(record)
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
	var path: MeshInstance3D = Fx.mesh(lines, Fx.glow(LINE_COLOR, 1.8))
	path.name = "Trajectory"
	_spinner.add_child(path)
	var victim: MeshInstance3D = Fx.mesh(Fx.ball(0.12), Fx.glow(TEXT_COLOR, 1.8))
	victim.position = (points[points.size() - 1] - center) * fit
	_spinner.add_child(victim)


func _process(delta: float) -> void:
	_spinner.rotate_y(delta * 0.25)

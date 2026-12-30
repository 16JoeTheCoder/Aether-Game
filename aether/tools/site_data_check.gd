extends Node

## Checks data/site_assets.json and data/settlement_templates.json against assets/models/pairs.
## godot --headless --path aether res://tools/site_data_check.tscn

const PAIRS: String = "res://assets/models/pairs"
const GAP: float = 0.6
const LANE_HALF: float = 1.5
const CELL: float = 0.5
const EMPTY_HOME_R: float = 14.0
const WALLS: Array[String] = ["wall_straight", "wall_corner", "gate_house", "watchtower"]

var _fails: int = 0
var _assets: Dictionary = {}
var _four: Array[String] = []


func _ready() -> void:
	_assets = _read("res://data/site_assets.json").get("assets", {})
	_check_assets()
	_check_themes(_read("res://data/settlement_templates.json").get("themes", []))
	print("SITE DATA %s failed=%d" % ["PASS" if _fails == 0 else "FAIL", _fails])
	get_tree().quit(0 if _fails == 0 else 1)


func _fail(msg: String) -> void:
	_fails += 1
	print("  fail: ", msg)


func _read(path: String) -> Dictionary:
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
	if parsed is Dictionary:
		return parsed
	_fail("cannot parse " + path)
	return {}


func _check_assets() -> void:
	var folders: Dictionary = {}
	for fam: String in DirAccess.get_directories_at(PAIRS):
		for id: String in DirAccess.get_directories_at("%s/%s" % [PAIRS, fam]):
			folders[id] = fam
			var states: int = 0
			for st: String in ["under_construction", "intact", "damaged", "destroyed"]:
				if ResourceLoader.exists("%s/%s/%s/%s_%s.tscn" % [PAIRS, fam, id, id, st]):
					states += 1
			if states == 4:
				_four.append(id)
	for id: String in folders:
		if not _assets.has(id):
			_fail("folder not in site_assets: " + id)
	var roles: Dictionary = _read("res://data/people.json").get("roles", {})
	for id: String in _assets:
		var a: Dictionary = _assets[id]
		if a["kind"] == "villager":
			# Put together from pack bodies, so a role takes the place of a folder.
			if not roles.has(id):
				_fail("villager without a role in people.json: " + id)
		elif not folders.has(id) or folders[id] != a["family"]:
			_fail("site_assets entry without folder: " + id)
		var path: String = a["scene"]
		if not ResourceLoader.exists(path) or load(path) == null:
			_fail("scene does not load: %s %s" % [id, path])
	if _four.size() != 34:
		_fail("expected 34 four-state buildings, found %d" % _four.size())


func _check_themes(themes: Array) -> void:
	var covered: Dictionary = {}
	for theme: Dictionary in themes:
		var tid: String = theme["id"]
		var layouts: Array = theme["layouts"]
		if layouts.size() != 3:
			_fail("%s: needs 3 layouts" % tid)
		var first: Array = []
		for i: int in layouts.size():
			var tag: String = "%s[%d]" % [tid, i]
			var pieces: Array = layouts[i]["pieces"]
			var set_here: Dictionary = {}
			var known: bool = true
			for p: Dictionary in pieces:
				var id: String = p["asset"]
				if not _assets.has(id):
					_fail("%s: unknown asset %s" % [tag, id])
					known = false
				elif _four.has(id):
					set_here[id] = true
					covered[id] = true
			var keys: Array = set_here.keys()
			keys.sort()
			if i == 0:
				first = keys
			elif keys != first:
				_fail("%s: required set differs from layout 0: %s" % [tag, str(keys)])
			if known:
				_check_layout(tag, tid, float(theme["radius"]), pieces)
	for id: String in _four:
		if not covered.has(id):
			_fail("building in no theme: " + id)


## Footprint parts of one piece as world-space quads (x, z).
func _quads(p: Dictionary, lane: bool) -> Array[PackedVector2Array]:
	var id: String = p["asset"]
	var mn: Array = _assets[id]["min"]
	var sz: Array = _assets[id]["size"]
	var lo := Vector2(mn[0], mn[2])
	var hi := lo + Vector2(sz[0], sz[2])
	var rects: Array[Rect2] = [Rect2(lo, hi - lo)]
	if id == "wall_corner":
		rects = [Rect2(lo, Vector2(hi.x - lo.x, 1.3)), Rect2(lo, Vector2(1.3, hi.y - lo.y))]
	elif id == "gate_house" and lane:
		# the two piers; the 2.4 m passage is counted as a full lane
		rects = [Rect2(lo, Vector2(-LANE_HALF - lo.x, hi.y - lo.y)), Rect2(Vector2(LANE_HALF, lo.y), Vector2(hi.x - LANE_HALF, hi.y - lo.y))]
	var basis := Basis(Vector3.UP, deg_to_rad(float(p["yaw"])))
	var out: Array[PackedVector2Array] = []
	for r: Rect2 in rects:
		var quad := PackedVector2Array()
		for c: Vector2 in [r.position, Vector2(r.end.x, r.position.y), r.end, Vector2(r.position.x, r.end.y)]:
			var w: Vector3 = basis * Vector3(c.x, 0.0, c.y)
			quad.append(Vector2(w.x + float(p["x"]), w.z + float(p["z"])))
		out.append(quad)
	return out


## Separating axis test: true when the two quads come closer than gap.
func _near(a: PackedVector2Array, b: PackedVector2Array, gap: float) -> bool:
	for quad: PackedVector2Array in [a, b]:
		for i: int in 2:
			var axis: Vector2 = (quad[i + 1] - quad[i]).normalized()
			var ra := Vector2(INF, -INF)
			var rb := Vector2(INF, -INF)
			for v: Vector2 in a:
				ra = Vector2(minf(ra.x, v.dot(axis)), maxf(ra.y, v.dot(axis)))
			for v: Vector2 in b:
				rb = Vector2(minf(rb.x, v.dot(axis)), maxf(rb.y, v.dot(axis)))
			if ra.y + gap <= rb.x or rb.y + gap <= ra.x:
				return false
	return true


func _dist(point: Vector2, quad: PackedVector2Array) -> float:
	if Geometry2D.is_point_in_polygon(point, quad):
		return 0.0
	var best: float = INF
	for i: int in 4:
		best = minf(best, point.distance_to(Geometry2D.get_closest_point_to_segment(point, quad[i], quad[(i + 1) % 4])))
	return best


func _may_touch(a: String, b: String) -> bool:
	if WALLS.has(a) and WALLS.has(b):
		return true
	return (a == "gate_leaf" and b == "gate_house") or (b == "gate_leaf" and a == "gate_house")


func _check_layout(tag: String, tid: String, radius: float, pieces: Array) -> void:
	var solid: Array = []
	for p: Dictionary in pieces:
		solid.append(_quads(p, false))
	for i: int in pieces.size():
		var id: String = pieces[i]["asset"]
		var where: String = "%s: %s at (%s, %s)" % [tag, id, pieces[i]["x"], pieces[i]["z"]]
		for q: PackedVector2Array in solid[i]:
			for v: Vector2 in q:
				if v.length() > radius:
					_fail("%s reaches %.1f m, radius %.0f" % [where, v.length(), radius])
					break
			if tid == "home_village" and _dist(Vector2.ZERO, q) < EMPTY_HOME_R:
				_fail("%s is inside the empty circle (%.1f m)" % [where, _dist(Vector2.ZERO, q)])
		for j: int in range(i + 1, pieces.size()):
			var other: String = pieces[j]["asset"]
			if _may_touch(id, other):
				continue
			var hit: bool = false
			for qa: PackedVector2Array in solid[i]:
				for qb: PackedVector2Array in solid[j]:
					hit = hit or _near(qa, qb, GAP)
			if hit:
				_fail("%s overlaps %s at (%s, %s)" % [where, other, pieces[j]["x"], pieces[j]["z"]])
	var blockers: Array[PackedVector2Array] = []
	var ring: Array[PackedVector2Array] = []
	for p: Dictionary in pieces:
		var id: String = p["asset"]
		if id != "gate_leaf" and not id.begins_with("dwarf_") or id == "dwarf_shrine" or id == "dwarf_workbench":
			blockers.append_array(_quads(p, true))
		if WALLS.has(id):
			ring.append_array(_quads(p, false))
	if not _reaches_middle(radius, blockers, LANE_HALF):
		_fail(tag + ": no 3 m lane from outside to the middle")
	# the fort must be closed everywhere but the gate (whose whole footprint counts as solid here)
	if tid == "border_fort" and _reaches_middle(radius, ring, 0.2):
		_fail(tag + ": wall ring has a hole")


## Grid flood fill from the rim of the site to within 5 m of its centre.
func _reaches_middle(radius: float, quads: Array[PackedVector2Array], inflate: float) -> bool:
	var half: int = ceili((radius + 3.0) / CELL)
	var width: int = half * 2 + 1
	var blocked := PackedByteArray()
	blocked.resize(width * width)
	for q: PackedVector2Array in quads:
		var box := Rect2(q[0], Vector2.ZERO)
		for v: Vector2 in q:
			box = box.expand(v)
		box = box.grow(inflate)
		for gz: int in range(maxi(0, floori(box.position.y / CELL) + half), mini(width, ceili(box.end.y / CELL) + half + 1)):
			for gx: int in range(maxi(0, floori(box.position.x / CELL) + half), mini(width, ceili(box.end.x / CELL) + half + 1)):
				if _dist(Vector2(gx - half, gz - half) * CELL, q) < inflate:
					blocked[gz * width + gx] = 1
	var open: Array[Vector2i] = [Vector2i.ZERO]
	blocked[0] = 1
	while not open.is_empty():
		var at: Vector2i = open.pop_back()
		if Vector2(at - Vector2i(half, half)).length() * CELL <= 5.0:
			return true
		for step: Vector2i in [Vector2i.LEFT, Vector2i.RIGHT, Vector2i.UP, Vector2i.DOWN]:
			var n: Vector2i = at + step
			if n.x >= 0 and n.y >= 0 and n.x < width and n.y < width and blocked[n.y * width + n.x] == 0:
				blocked[n.y * width + n.x] = 1
				open.append(n)
	return false

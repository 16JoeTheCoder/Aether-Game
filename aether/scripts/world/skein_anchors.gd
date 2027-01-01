class_name SkeinAnchors
extends Node3D

## Real things for the Loom-Line Slinger to hang from: a seeded layer of tall Loom Spires (one MultiMesh per variant
## and 160 m cell) plus a spatial-hash registry of anchor points on them and on existing tall island sites.
## Every peer builds the same list; the index is the id. Nothing here touches IslandPlan's own random stream.

const CELL_M: float = 32.0
const VIS_CELL_M: float = 160.0
const SPIRE_NOMINAL_H: float = 18.0
const FOOT_SINK_M: float = 0.6
## Top of the warp-frame crossbar (the mesh AABB top) and the carved ring at 75 % height, in nominal metres.
const TOP_X: float = 2.2
const TOP_Z: float = 0.21
const TOP_Y: float = 18.0
const RING_Y: float = 13.35
const RING_R: float = 0.81
const RING_SIDES: int = 8
const LOD_RANGE_M: float = 140.0
const FAR_RANGE_M: float = 1150.0
const SLOPE_TAN: float = 0.7002
const SPIRE_DIR: String = "res://assets/models/loom_spires/"
const VARIANTS: Array[String] = ["wilds", "canyons", "highlands", "rift"]

var _positions: PackedVector3Array = PackedVector3Array()
var _world: PackedVector3Array = PackedVector3Array()
var _alive: PackedByteArray = PackedByteArray()
var _bound: PackedByteArray = PackedByteArray()
var _bodies: Array[Node3D] = []
var _cells: Array[Vector2i] = []
var _hash: Dictionary = {}
## One entry per body that owns local-space points: {body: Node3D, ids: Array[int], last: Transform3D}.
var _bound_groups: Array[Dictionary] = []
var _pending_sites: Array[Dictionary] = []
var _near_holders: Array[MultiMeshInstance3D] = []
var _far_holders: Array[MultiMeshInstance3D] = []
var _mesh_cache: Dictionary = {}
var _prop_material: ShaderMaterial = null
var _spire_count: int = 0


func _enter_tree() -> void:
	add_to_group("skein_anchors")


func _ready() -> void:
	add_to_group("skein_anchors")


# --- Public API -----------------------------------------------------------------------------------

## Pure: the same plan gives the same list on every peer. `scope` is "slice" (village + nearest basalt canyon
## region) or "all" (the whole island).
static func plan_spires(plan: IslandPlan, scope: String = "all") -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	if plan == null:
		return out
	var cfg: Dictionary = GameConfig.section("hero_skein.anchors")
	var stream: String = str(cfg.get("stream", "skein_anchor_v1"))
	var cover: float = float(cfg.get("cover_m", 52.0))
	var gap: float = float(cfg.get("gap_m", 34.0))
	var road_gap: float = float(cfg.get("road_gap_m", 75.0))
	var h_min: float = float(cfg.get("height_min_m", 13.0))
	var h_max: float = float(cfg.get("height_max_m", 24.0))
	var shore: float = float(cfg.get("shore_m", 3.5))
	var site_clear: float = float(cfg.get("site_clear_m", 6.0))
	var lair_clear: float = float(cfg.get("lair_clear_m", 16.0))
	var approach_half: float = float(cfg.get("approach_half_width_m", 26.0))
	var approach_len: float = float(cfg.get("approach_length_m", 260.0))
	var road_clear: float = float(cfg.get("road_clear_m", 3.0))
	var h_max_f: float = maxf(h_min, h_max)
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash([plan.seed, plan.salt, stream])

	var circles: Array[Vector3] = []
	var corridors: Array[PackedFloat32Array] = []
	for site: Dictionary in plan.sites:
		var kind: String = str(site["kind"])
		var pos: Vector3 = site["pos"]
		var r: float = float(site["r"])
		if kind == "lair":
			r += lair_clear
		else:
			r += site_clear
		if kind == "village":
			r = maxf(r, plan._village_flat_m() + site_clear)
		circles.append(Vector3(pos.x, pos.z, r))
		if kind == "airfield":
			var cor: PackedFloat32Array = PackedFloat32Array([pos.x, pos.z, float(site.get("yaw", 0.0)), approach_half, approach_len])
			corridors.append(cor)

	# Eligible land vertices: the coverage samples. Exclusions are painted onto the terrain grid first.
	var res: int = plan.res
	var step: float = plan.step
	var half: float = IslandPlan.HALF_EXTENT_M
	var excluded: PackedByteArray = _exclusion_mask(plan, circles, corridors)
	var shore_h: float = IslandPlan.WATER_Y + shore
	var slope_limit: float = SLOPE_TAN * SLOPE_TAN
	var sample_of_at: PackedInt32Array = PackedInt32Array()
	sample_of_at.resize(res * res)
	sample_of_at.fill(-1)
	var sample_x: PackedFloat32Array = PackedFloat32Array()
	var sample_z: PackedFloat32Array = PackedFloat32Array()
	for iz: int in res:
		var z: float = iz * step - half
		for ix: int in res:
			var at: int = iz * res + ix
			if plan.heights[at] < shore_h or excluded[at] != 0 or plan.paved[at] > 0.0:
				continue
			var ix0: int = maxi(0, ix - 1)
			var ix1: int = mini(res - 1, ix + 1)
			var iz0: int = maxi(0, iz - 1)
			var iz1: int = mini(res - 1, iz + 1)
			var dx: float = plan.heights[iz * res + ix1] - plan.heights[iz * res + ix0]
			var dz: float = plan.heights[iz1 * res + ix] - plan.heights[iz0 * res + ix]
			var span_x: float = float(ix1 - ix0) * step
			var span_z: float = float(iz1 - iz0) * step
			if span_x <= 0.001 or span_z <= 0.001:
				continue
			var sx: float = dx / span_x
			var sz: float = dz / span_z
			if sx * sx + sz * sz > slope_limit:
				continue
			var si: int = sample_x.size()
			sample_of_at[at] = si
			sample_x.append(ix * step - half)
			sample_z.append(z)
	var sample_count: int = sample_x.size()
	var covered: PackedByteArray = PackedByteArray()
	covered.resize(sample_count)
	covered.fill(0)

	var entries: Array[Dictionary] = []
	var gap_cell: float = maxf(gap, 1.0)
	var gap_hash: Dictionary = {}

	# 1. Beside every road, about every road_gap_m, alternating sides.
	for road: PackedVector3Array in plan.roads:
		if road.size() < 2:
			continue
		var cumulative: PackedFloat32Array = PackedFloat32Array()
		cumulative.resize(road.size())
		cumulative[0] = 0.0
		var total: float = 0.0
		for i: int in range(road.size() - 1):
			var a0: Vector3 = road[i]
			var b0: Vector3 = road[i + 1]
			total += Vector2(b0.x - a0.x, b0.z - a0.z).length()
			cumulative[i + 1] = total
		if total < 12.0:
			continue
		var along: float = rng.randf_range(road_gap * 0.3, road_gap * 0.7)
		var side: int = 1 if rng.randf() < 0.5 else -1
		var seg_i: int = 0
		while along < total:
			while seg_i < road.size() - 2 and cumulative[seg_i + 1] < along:
				seg_i += 1
			var seg_len: float = maxf(0.001, cumulative[seg_i + 1] - cumulative[seg_i])
			var a: Vector3 = road[seg_i]
			var b: Vector3 = road[seg_i + 1]
			var t: float = clampf((along - cumulative[seg_i]) / seg_len, 0.0, 1.0)
			var tx: float = (b.x - a.x) / seg_len
			var tz: float = (b.z - a.z) / seg_len
			var lateral: float = rng.randf_range(0.0, 4.0)
			var h_val: float = rng.randf_range(h_min, h_max_f)
			var yaw: float = rng.randf() * TAU
			var off: float = IslandPlan.ROAD_HALF_M + road_clear + lateral
			var cx: float = a.x + (b.x - a.x) * t + (-tz) * off * float(side)
			var cz: float = a.z + (b.z - a.z) * t + tx * off * float(side)
			if not _blocked(plan, cx, cz, shore, circles, corridors) and _gap_free(gap_hash, gap_cell, gap, cx, cz):
				var pos: Vector3 = Vector3(cx, plan.height_at(cx, cz), cz)
				var biome: int = plan.biome_at(cx, cz)
				entries.append({"id": entries.size(), "pos": pos, "yaw": yaw, "height": h_val, "biome": biome, "variant": clampi(biome - 1, 0, 3)})
				_gap_add(gap_hash, gap_cell, Vector2(cx, cz))
				_mark_covered(cx, cz, cover, res, step, half, sample_of_at, covered)
			side = -side
			along += road_gap

	# 2. Greedy fill over a jittered grid until every eligible point is within cover_m of a spire.
	var grid_spacing: float = maxf(gap * 1.05, cover * 0.85)
	var jitter: float = cover * 0.12
	var cells: int = int(ceil(plan.radius / grid_spacing))
	for gz: int in range(-cells, cells + 1):
		for gx: int in range(-cells, cells + 1):
			var jx: float = rng.randf_range(-jitter, jitter)
			var jz: float = rng.randf_range(-jitter, jitter)
			var h_val: float = rng.randf_range(h_min, h_max_f)
			var yaw: float = rng.randf() * TAU
			var cx: float = float(gx) * grid_spacing + jx
			var cz: float = float(gz) * grid_spacing + jz
			if cx * cx + cz * cz > (plan.radius + 30.0) * (plan.radius + 30.0):
				continue
			if _blocked(plan, cx, cz, shore, circles, corridors):
				continue
			if not _gap_free(gap_hash, gap_cell, gap, cx, cz):
				continue
			if not _covers_uncovered(cx, cz, cover, res, step, half, sample_of_at, covered):
				continue
			var pos: Vector3 = Vector3(cx, plan.height_at(cx, cz), cz)
			var biome: int = plan.biome_at(cx, cz)
			entries.append({"id": entries.size(), "pos": pos, "yaw": yaw, "height": h_val, "biome": biome, "variant": clampi(biome - 1, 0, 3)})
			_gap_add(gap_hash, gap_cell, Vector2(cx, cz))
			_mark_covered(cx, cz, cover, res, step, half, sample_of_at, covered)

	# 3. Any point still uncovered (usually beside a clearing) gets its own spire; uncovered points are more than
	#    cover_m from every spire, so they keep gap_m automatically.
	for si: int in sample_count:
		if covered[si] != 0:
			continue
		var cx: float = sample_x[si]
		var cz: float = sample_z[si]
		var h_val: float = rng.randf_range(h_min, h_max_f)
		var yaw: float = rng.randf() * TAU
		if _blocked(plan, cx, cz, shore, circles, corridors):
			continue
		if not _gap_free(gap_hash, gap_cell, gap, cx, cz):
			continue
		var pos: Vector3 = Vector3(cx, plan.height_at(cx, cz), cz)
		var biome: int = plan.biome_at(cx, cz)
		entries.append({"id": entries.size(), "pos": pos, "yaw": yaw, "height": h_val, "biome": biome, "variant": clampi(biome - 1, 0, 3)})
		_gap_add(gap_hash, gap_cell, Vector2(cx, cz))
		_mark_covered(cx, cz, cover, res, step, half, sample_of_at, covered)

	if scope != "slice":
		return entries
	# Slice: within 260 m of the village, plus the basalt-canyon region nearest to it.
	var nearest_basalt: int = _nearest_region(plan, 0.0, 0.0, GameTypes.BiomeType.BASALT_CANYONS)
	for entry: Dictionary in entries:
		var pos: Vector3 = entry["pos"]
		var keep: bool = Vector2(pos.x, pos.z).length() <= 260.0
		if not keep and nearest_basalt >= 0 and int(entry["biome"]) == GameTypes.BiomeType.BASALT_CANYONS:
			keep = _nearest_region(plan, pos.x, pos.z, 0) == nearest_basalt
		if keep:
			entry["id"] = out.size()
			out.append(entry)
	return out


func build(plan: IslandPlan) -> void:
	var scope: String = str(GameConfig.value("hero_skein.anchors.scope", "slice"))
	build_scope(plan, scope)


## Same as build(), with an explicit scope (tools use "all" for biome stills).
func build_scope(plan: IslandPlan, scope: String) -> void:
	_reset()
	add_to_group("skein_anchors")
	if plan == null:
		return
	build_spires(plan_spires(plan, scope))
	_collect_site_candidates(plan)


## Puts up the given spires ({id, pos, yaw, height, variant}) with their anchor points.
func build_spires(spires: Array[Dictionary]) -> void:
	_spire_count = spires.size()
	var dedicated: bool = NetManager.is_dedicated()
	var buckets: Dictionary = {}
	for entry: Dictionary in spires:
		var pos: Vector3 = entry["pos"]
		var yaw: float = float(entry["yaw"])
		var height: float = float(entry["height"])
		var variant: int = int(entry["variant"])
		var scale: float = height / SPIRE_NOMINAL_H
		var foot: Vector3 = Vector3(pos.x, pos.y - FOOT_SINK_M, pos.z)
		var body: StaticBody3D = StaticBody3D.new()
		body.name = "LoomSpire_%d" % int(entry["id"])
		body.collision_layer = 2
		body.collision_mask = 0
		body.position = foot
		body.rotation.y = yaw
		var shape: CylinderShape3D = CylinderShape3D.new()
		shape.radius = 0.85 * scale
		shape.height = height
		var collider: CollisionShape3D = CollisionShape3D.new()
		collider.shape = shape
		collider.position = Vector3(0.0, height * 0.5, 0.0)
		body.add_child(collider)
		body.add_to_group("loom_spires")
		add_child(body)
		var basis: Basis = Basis(Vector3.UP, yaw)
		for sx: float in [-1.0, 1.0]:
			for sz: float in [-1.0, 1.0]:
				var corner: Vector3 = Vector3(sx * (TOP_X + 0.05), TOP_Y + 0.05, sz * (TOP_Z + 0.05)) * scale
				add_point(foot + basis * corner)
		for i: int in RING_SIDES:
			var angle: float = TAU * float(i) / float(RING_SIDES)
			var lp: Vector3 = Vector3(cos(angle) * RING_R, RING_Y, sin(angle) * RING_R) * scale
			add_point(foot + basis * lp)
		if not dedicated:
			var cell: Vector2i = Vector2i(int(floor(pos.x / VIS_CELL_M)), int(floor(pos.z / VIS_CELL_M)))
			var key: Vector3i = Vector3i(variant, cell.x, cell.y)
			if not buckets.has(key):
				buckets[key] = [] as Array
			var xf: Transform3D = Transform3D(Basis(Vector3.UP, yaw).scaled(Vector3.ONE * scale), foot)
			(buckets[key] as Array).append(xf)
	if not dedicated:
		_build_visuals(buckets)
		apply_quality()


func add_point(at: Vector3, body: Node3D = null) -> int:
	var id: int = _positions.size()
	var local: Vector3 = at
	if body != null:
		local = body.to_local(at)
		_bind(body, id)
	_positions.append(local)
	_world.append(at)
	_alive.append(1)
	_bound.append(1 if body != null else 0)
	_bodies.append(body)
	var cell: Vector2i = Vector2i(int(floor(at.x / CELL_M)), int(floor(at.z / CELL_M)))
	_cells.append(cell)
	_add_cell(id, cell)
	return id


## Every live point within `reach` metres (3D distance), by spatial hash. No scene scans.
func near(from: Vector3, reach: float) -> PackedInt32Array:
	var out: PackedInt32Array = PackedInt32Array()
	if _alive.is_empty() or reach < 0.0:
		return out
	if not _bound_groups.is_empty():
		_sync_bound()
	var reach2: float = reach * reach
	var min_x: int = int(floor((from.x - reach) / CELL_M))
	var max_x: int = int(floor((from.x + reach) / CELL_M))
	var min_z: int = int(floor((from.z - reach) / CELL_M))
	var max_z: int = int(floor((from.z + reach) / CELL_M))
	for cz: int in range(min_z, max_z + 1):
		for cx: int in range(min_x, max_x + 1):
			var key: Vector2i = Vector2i(cx, cz)
			if not _hash.has(key):
				continue
			var ids: Array = _hash[key] as Array
			for id: int in ids:
				if _alive[id] == 0:
					continue
				if _bound[id] != 0:
					var body: Node3D = _bodies[id]
					if body == null or not is_instance_valid(body) or not body.is_inside_tree() or body.is_queued_for_deletion():
						continue
					if body is StructureController:
						var st: String = (body as StructureController).current_state
						if st == "destroyed" or st == "under_construction" or st == "planned":
							continue
				var p: Vector3 = _world[id]
				var dx: float = p.x - from.x
				var dy: float = p.y - from.y
				var dz: float = p.z - from.z
				if dx * dx + dy * dy + dz * dz <= reach2:
					out.append(id)
	return out


func get_point(id: int) -> Vector3:
	if not is_alive(id):
		return Vector3.INF
	if _bound[id] == 0:
		return _positions[id]
	var body: Node3D = _bodies[id]
	if body == null:
		return Vector3.INF
	return body.to_global(_positions[id])


func get_body(id: int) -> Node3D:
	if not is_alive(id) or _bound[id] == 0:
		return null
	return _bodies[id]


func is_alive(id: int) -> bool:
	if id < 0 or id >= _alive.size() or _alive[id] == 0:
		return false
	if _bound[id] == 0:
		return true
	var body: Node3D = _bodies[id]
	if body == null or not is_instance_valid(body) or not body.is_inside_tree() or body.is_queued_for_deletion():
		return false
	if body is StructureController:
		var state: String = (body as StructureController).current_state
		if state == "destroyed" or state == "under_construction" or state == "planned":
			return false
	return true


func count() -> int:
	return _alive.size()


func spire_count() -> int:
	return _spire_count


## Quality changes the draw distance, like _decorate/_chunk.
func apply_quality() -> void:
	if NetManager.is_dedicated():
		return
	var scale: float = Quality.scatter_distance_scale()
	var near_end: float = LOD_RANGE_M * scale
	var far_end: float = FAR_RANGE_M * scale
	for holder: MultiMeshInstance3D in _near_holders:
		if is_instance_valid(holder):
			holder.visibility_range_end = near_end
	for holder: MultiMeshInstance3D in _far_holders:
		if is_instance_valid(holder):
			holder.visibility_range_begin = near_end
			holder.visibility_range_end = far_end


# --- Registry internals ---------------------------------------------------------------------------

func _reset() -> void:
	_positions.clear()
	_world.clear()
	_alive.clear()
	_bound.clear()
	_bodies.clear()
	_cells.clear()
	_hash.clear()
	_bound_groups.clear()
	_pending_sites.clear()
	_near_holders.clear()
	_far_holders.clear()
	_spire_count = 0
	for child: Node in get_children():
		remove_child(child)
		child.queue_free()


func _bind(body: Node3D, id: int) -> void:
	for entry: Dictionary in _bound_groups:
		if entry["body"] == body:
			var ids: Array = entry["ids"] as Array
			ids.append(id)
			return
	var ids_new: Array = []
	ids_new.append(id)
	_bound_groups.append({"body": body, "ids": ids_new, "last": body.global_transform})


func _sync_bound() -> void:
	for entry: Dictionary in _bound_groups:
		var body: Node3D = entry["body"] as Node3D
		if not is_instance_valid(body) or not body.is_inside_tree():
			continue
		var xf: Transform3D = body.global_transform
		if xf == (entry["last"] as Transform3D):
			continue
		entry["last"] = xf
		var ids: Array = entry["ids"] as Array
		for id: int in ids:
			if _alive[id] == 0:
				continue
			var wp: Vector3 = xf * _positions[id]
			_world[id] = wp
			if _bound[id] == 0:
				continue
			var cell: Vector2i = Vector2i(int(floor(wp.x / CELL_M)), int(floor(wp.z / CELL_M)))
			if cell != _cells[id]:
				_remove_cell(id, _cells[id])
				_cells[id] = cell
				_add_cell(id, cell)


func _add_cell(id: int, cell: Vector2i) -> void:
	var ids: Array = []
	if _hash.has(cell):
		ids = _hash[cell] as Array
	else:
		_hash[cell] = ids
	ids.append(id)


func _remove_cell(id: int, cell: Vector2i) -> void:
	if not _hash.has(cell):
		return
	var ids: Array = _hash[cell] as Array
	var at: int = ids.find(id)
	if at >= 0:
		ids.remove_at(at)
	if ids.is_empty():
		_hash.erase(cell)


# --- Spire visuals --------------------------------------------------------------------------------

func _mesh_of(path: String) -> Mesh:
	if _mesh_cache.has(path):
		return _mesh_cache[path] as Mesh
	var mesh: Mesh = null
	if ResourceLoader.exists(path):
		var packed: PackedScene = load(path) as PackedScene
		if packed != null:
			var root: Node = packed.instantiate()
			var found: Array[Node] = root.find_children("*", "MeshInstance3D", true, false)
			if not found.is_empty():
				mesh = (found[0] as MeshInstance3D).mesh
			root.free()
	_mesh_cache[path] = mesh
	return mesh


func _prop_material_for(mesh: Mesh) -> Material:
	if _prop_material != null:
		return _prop_material
	var holder: Node3D = Node3D.new()
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.mesh = mesh
	holder.add_child(mi)
	SurfaceKit.dress_prop(holder)
	_prop_material = mi.material_override as ShaderMaterial
	holder.free()
	return _prop_material


func _build_visuals(buckets: Dictionary) -> void:
	var scale: float = Quality.scatter_distance_scale()
	for key_var: Variant in buckets.keys():
		var key: Vector3i = key_var as Vector3i
		var xf_list: Array = buckets[key] as Array
		if xf_list.is_empty():
			continue
		var variant: int = key.x
		var mesh0: Mesh = _mesh_of(SPIRE_DIR + "loom_spire_%s_lod0.glb" % VARIANTS[variant])
		var mesh1: Mesh = _mesh_of(SPIRE_DIR + "loom_spire_%s_lod1.glb" % VARIANTS[variant])
		if mesh0 == null:
			continue
		var mat: Material = _prop_material_for(mesh0)
		var near_mm: MultiMesh = _multimesh(mesh0, xf_list)
		var near_holder: MultiMeshInstance3D = MultiMeshInstance3D.new()
		near_holder.name = "LoomSpireNear_%d_%d_%d" % [variant, key.y, key.z]
		near_holder.multimesh = near_mm
		if mat != null:
			near_holder.material_override = mat
		near_holder.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		near_holder.visibility_range_end = LOD_RANGE_M * scale
		near_holder.visibility_range_end_margin = 0.0
		add_child(near_holder)
		_near_holders.append(near_holder)
		if mesh1 != null:
			var far_mm: MultiMesh = _multimesh(mesh1, xf_list)
			var far_holder: MultiMeshInstance3D = MultiMeshInstance3D.new()
			far_holder.name = "LoomSpireFar_%d_%d_%d" % [variant, key.y, key.z]
			far_holder.multimesh = far_mm
			if mat != null:
				far_holder.material_override = mat
			far_holder.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			far_holder.visibility_range_begin = LOD_RANGE_M * scale
			far_holder.visibility_range_begin_margin = 0.0
			far_holder.visibility_range_end = FAR_RANGE_M * scale
			far_holder.visibility_range_end_margin = 0.0
			add_child(far_holder)
			_far_holders.append(far_holder)


func _multimesh(mesh: Mesh, xf_list: Array) -> MultiMesh:
	var mm: MultiMesh = MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = mesh
	mm.instance_count = xf_list.size()
	for i: int in xf_list.size():
		mm.set_instance_transform(i, xf_list[i] as Transform3D)
	return mm


# --- Existing tall sites --------------------------------------------------------------------------

func _collect_site_candidates(plan: IslandPlan) -> void:
	var content: Node = get_parent()
	if content == null or not is_inside_tree():
		return
	var site_nodes: Dictionary = {}
	for node: Node in get_tree().get_nodes_in_group("island_site"):
		if node is Node3D and content.is_ancestor_of(node):
			site_nodes[node.get_instance_id()] = node
	if site_nodes.is_empty():
		return
	var seen_meshes: Dictionary = {}
	var candidates: Array[Dictionary] = []
	for id_var: Variant in site_nodes.keys():
		var site: Node3D = site_nodes[id_var] as Node3D
		for found: Node in site.find_children("*", "MeshInstance3D", true, false):
			var mi: MeshInstance3D = found as MeshInstance3D
			if mi == null or mi.mesh == null or seen_meshes.has(mi.get_instance_id()):
				continue
			seen_meshes[mi.get_instance_id()] = true
			var body_node: Node3D = null
			var parent: Node = mi.get_parent()
			while parent != null and parent != content:
				if parent is Node3D and site_nodes.has(parent.get_instance_id()):
					body_node = parent as Node3D
					break
				parent = parent.get_parent()
			if body_node == null:
				body_node = site
			var box: AABB = mi.global_transform * mi.get_aabb()
			if box.size.y <= 0.01:
				continue
			var center: Vector3 = box.get_center()
			if box.end.y - plan.height_at(center.x, center.z) <= 7.0:
				continue
			var corners: Array[Vector3] = [
				Vector3(box.position.x, box.end.y, box.position.z),
				Vector3(box.end.x, box.end.y, box.position.z),
				Vector3(box.position.x, box.end.y, box.end.z),
				Vector3(box.end.x, box.end.y, box.end.z),
			]
			var mesh_path: String = str(mi.get_path())
			for ci: int in 4:
				candidates.append({"at": corners[ci], "body": body_node, "key": "%s|%d" % [mesh_path, ci]})
	candidates.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return str(a["key"]) < str(b["key"]))
	if candidates.is_empty():
		return
	_pending_sites = candidates
	call_deferred("_verify_sites")


func _verify_sites() -> void:
	if not is_inside_tree() or _pending_sites.is_empty():
		return
	await get_tree().physics_frame
	if not is_inside_tree() or _pending_sites.is_empty():
		return
	var space: PhysicsDirectSpaceState3D = get_world_3d().direct_space_state
	if space == null:
		_pending_sites.clear()
		return
	var query: PhysicsRayQueryParameters3D = PhysicsRayQueryParameters3D.new()
	query.collision_mask = 1 | 2 | 8
	query.collide_with_areas = false
	query.collide_with_bodies = true
	for candidate: Dictionary in _pending_sites:
		var body: Node3D = candidate["body"] as Node3D
		if not is_instance_valid(body) or not body.is_inside_tree():
			continue
		var corner: Vector3 = candidate["at"]
		query.from = corner + Vector3.UP * 0.35
		query.to = corner + Vector3.DOWN * 1.6
		var hit: Dictionary = space.intersect_ray(query)
		if hit.is_empty():
			continue
		var p: Vector3 = hit["position"]
		if absf(p.y - corner.y) > 0.65:
			continue
		add_point(p + (hit["normal"] as Vector3) * 0.05, body)
	_pending_sites.clear()


# --- Planning internals ---------------------------------------------------------------------------

static func _blocked(plan: IslandPlan, x: float, z: float, shore: float, circles: Array[Vector3], corridors: Array[PackedFloat32Array]) -> bool:
	if plan.height_at(x, z) < IslandPlan.WATER_Y + shore:
		return true
	var d: float = plan.step
	var hx: float = plan.height_at(x + d, z) - plan.height_at(x - d, z)
	var hz: float = plan.height_at(x, z + d) - plan.height_at(x, z - d)
	if (hx * hx + hz * hz) / (4.0 * d * d) > SLOPE_TAN * SLOPE_TAN:
		return true
	if plan.road_at(x, z) > 0.0:
		return true
	for circle: Vector3 in circles:
		var dx: float = x - circle.x
		var dz: float = z - circle.y
		if dx * dx + dz * dz < circle.z * circle.z:
			return true
	for corridor: PackedFloat32Array in corridors:
		var dx: float = x - corridor[0]
		var dz: float = z - corridor[1]
		var yaw: float = corridor[2]
		var cs: float = cos(yaw)
		var sn: float = sin(yaw)
		var lx: float = dx * cs - dz * sn
		var lz: float = dx * sn + dz * cs
		if absf(lx) <= corridor[3] and absf(lz) <= corridor[4]:
			return true
	return false


static func _exclusion_mask(plan: IslandPlan, circles: Array[Vector3], corridors: Array[PackedFloat32Array]) -> PackedByteArray:
	var res: int = plan.res
	var step: float = plan.step
	var half: float = IslandPlan.HALF_EXTENT_M
	var mask: PackedByteArray = PackedByteArray()
	mask.resize(res * res)
	mask.fill(0)
	for circle: Vector3 in circles:
		var r: float = circle.z
		var ix0: int = maxi(0, int(floor((circle.x - r + half) / step)))
		var ix1: int = mini(res - 1, int(ceil((circle.x + r + half) / step)))
		var iz0: int = maxi(0, int(floor((circle.y - r + half) / step)))
		var iz1: int = mini(res - 1, int(ceil((circle.y + r + half) / step)))
		for iz: int in range(iz0, iz1 + 1):
			var pz: float = iz * step - half
			var dz: float = pz - circle.y
			for ix: int in range(ix0, ix1 + 1):
				var px: float = ix * step - half
				var dx: float = px - circle.x
				if dx * dx + dz * dz <= r * r:
					mask[iz * res + ix] = 1
	for corridor: PackedFloat32Array in corridors:
		var cx: float = corridor[0]
		var cz: float = corridor[1]
		var yaw: float = corridor[2]
		var reach: float = corridor[3] + corridor[4] + step
		var ix0: int = maxi(0, int(floor((cx - reach + half) / step)))
		var ix1: int = mini(res - 1, int(ceil((cx + reach + half) / step)))
		var iz0: int = maxi(0, int(floor((cz - reach + half) / step)))
		var iz1: int = mini(res - 1, int(ceil((cz + reach + half) / step)))
		var cs: float = cos(yaw)
		var sn: float = sin(yaw)
		var half_w: float = corridor[3]
		var length: float = corridor[4]
		for iz: int in range(iz0, iz1 + 1):
			var pz: float = iz * step - half
			var dz: float = pz - cz
			for ix: int in range(ix0, ix1 + 1):
				var px: float = ix * step - half
				var dx: float = px - cx
				var lx: float = dx * cs - dz * sn
				var lz: float = dx * sn + dz * cs
				if absf(lx) <= half_w and absf(lz) <= length:
					mask[iz * res + ix] = 1
	return mask


static func _mark_covered(x: float, z: float, cover: float, res: int, step: float, half: float, sample_of_at: PackedInt32Array, covered: PackedByteArray) -> void:
	var cover2: float = cover * cover
	var ix0: int = maxi(0, int(floor((x - cover + half) / step)))
	var ix1: int = mini(res - 1, int(ceil((x + cover + half) / step)))
	var iz0: int = maxi(0, int(floor((z - cover + half) / step)))
	var iz1: int = mini(res - 1, int(ceil((z + cover + half) / step)))
	for iz: int in range(iz0, iz1 + 1):
		var pz: float = iz * step - half
		var dz: float = pz - z
		if dz * dz > cover2:
			continue
		var row: int = iz * res
		for ix: int in range(ix0, ix1 + 1):
			var si: int = sample_of_at[row + ix]
			if si < 0 or covered[si] != 0:
				continue
			var px: float = ix * step - half
			var dx: float = px - x
			if dx * dx + dz * dz <= cover2:
				covered[si] = 1


static func _covers_uncovered(x: float, z: float, cover: float, res: int, step: float, half: float, sample_of_at: PackedInt32Array, covered: PackedByteArray) -> bool:
	var cover2: float = cover * cover
	var ix0: int = maxi(0, int(floor((x - cover + half) / step)))
	var ix1: int = mini(res - 1, int(ceil((x + cover + half) / step)))
	var iz0: int = maxi(0, int(floor((z - cover + half) / step)))
	var iz1: int = mini(res - 1, int(ceil((z + cover + half) / step)))
	for iz: int in range(iz0, iz1 + 1):
		var pz: float = iz * step - half
		var dz: float = pz - z
		if dz * dz > cover2:
			continue
		var row: int = iz * res
		for ix: int in range(ix0, ix1 + 1):
			var si: int = sample_of_at[row + ix]
			if si < 0 or covered[si] != 0:
				continue
			var px: float = ix * step - half
			var dx: float = px - x
			if dx * dx + dz * dz <= cover2:
				return true
	return false


static func _gap_free(gap_hash: Dictionary, cell: float, gap: float, x: float, z: float) -> bool:
	var gap2: float = gap * gap
	var gx: int = int(floor(x / cell))
	var gz: int = int(floor(z / cell))
	for dz: int in range(-1, 2):
		for dx: int in range(-1, 2):
			var key: Vector2i = Vector2i(gx + dx, gz + dz)
			if not gap_hash.has(key):
				continue
			for other: Vector2 in gap_hash[key] as Array:
				var ox: float = other.x - x
				var oz: float = other.y - z
				if ox * ox + oz * oz < gap2:
					return false
	return true


static func _gap_add(gap_hash: Dictionary, cell: float, at: Vector2) -> void:
	var key: Vector2i = Vector2i(int(floor(at.x / cell)), int(floor(at.y / cell)))
	var list: Array = []
	if gap_hash.has(key):
		list = gap_hash[key] as Array
	else:
		gap_hash[key] = list
	list.append(at)


static func _nearest_region(plan: IslandPlan, x: float, z: float, biome_filter: int) -> int:
	var best: int = -1
	var best_d: float = INF
	for i: int in plan.regions.size():
		var region: Vector3 = plan.regions[i]
		if biome_filter != 0 and int(round(region.y)) != biome_filter:
			continue
		var dx: float = region.x - x
		var dz: float = region.z - z
		var d: float = dx * dx + dz * dz
		if d < best_d:
			best_d = d
			best = i
	return best

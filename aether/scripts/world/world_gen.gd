class_name WorldGenerator
extends Node3D

## Builds the island of an IslandPlan: terrain, water, grass, scatter and everything that stands on the sites.
## The host makes the plan and sends it (NetManager), so every peer builds the same island with the same node names.

const HALF_EXTENT_M: float = IslandPlan.HALF_EXTENT_M
const WATER_Y: float = IslandPlan.WATER_Y
const PATH: Color = Color(0.5, 0.42, 0.3)
const STRUCTURE_HP: Vector2 = Vector2(300.0, 1200.0)
const GRASS_PATCH_M: float = 96.0
const GRASS_SIDE: int = 210
const PROP_CELL_M: float = 160.0
const DECOR_CELL_M: float = 90.0
const DECOR_REACH_M: float = 175.0
const BIOMES: Array[String] = ["SUNLIT_WILDS", "BASALT_CANYONS", "CRYSTAL_HIGHLANDS", "ASH_RIFT"]
const GROUND: Array[Color] = [Color(0.36, 0.52, 0.2), Color(0.45, 0.32, 0.25), Color(0.4, 0.46, 0.6), Color(0.23, 0.19, 0.2)]
const CLIFF: Array[Color] = [Color(0.42, 0.37, 0.28), Color(0.24, 0.2, 0.21), Color(0.56, 0.54, 0.7), Color(0.4, 0.17, 0.11)]
const BEACON: Array[Color] = [Color(1.0, 0.85, 0.4), Color(1.0, 0.5, 0.2), Color(0.55, 0.75, 1.0), Color(1.0, 0.25, 0.15)]

var _generated: bool = false
var _sandbox_flat: bool = false
var _seed: int = 0
var _res: int = 257
var _step: float = 6.25
var _plan: IslandPlan
## The host's island, put here by NetManager just before the run starts.
var next_plan: IslandPlan
var _pois: Array[Vector3] = []
var _poi_biomes: Array[int] = []
var _poi_kinds: Array[String] = []
var _lairs: Array[Dictionary] = []
var _decor_holders: Array[MultiMeshInstance3D] = []
var _content: Node3D
## Pieces of the settlements that wait for a number of beaten bosses: {after, root, piece, index, house}.
var _growth: Array[Dictionary] = []
var _lamps: Array[OmniLight3D] = []
var _lamp_clock: float = 0.0
var _anchors: SkeinAnchors
var _tint: FastNoiseLite = FastNoiseLite.new()
var _grass: ShaderMaterial
var _carpet: MultiMesh
var _ground: ShaderMaterial


func _ready() -> void:
	add_to_group("world_generator")
	_tint.frequency = 0.02


# --- API -----------------------------------------------------------------------------------------

func is_generated() -> bool:
	return _generated


func get_seed() -> int:
	return _seed


func get_compound_center() -> Vector3:
	return Vector3.ZERO


func get_poi_positions() -> Array[Vector3]:
	return _pois


func get_poi_biome(index: int) -> int:
	return _poi_biomes[index]


func get_poi_kind(index: int) -> String:
	return _poi_kinds[index]


func get_lairs() -> Array[Dictionary]:
	return _lairs


func get_plan() -> IslandPlan:
	return _plan


func get_sites(kind: String) -> Array[Dictionary]:
	return _plan.sites.filter(func(s: Dictionary) -> bool: return s["kind"] == kind) if _plan != null else [] as Array[Dictionary]


## 0 at the village, 1 at the far shore: how dangerous a place is.
func get_danger_at(at: Vector3) -> float:
	return clampf((Vector2(at.x, at.z).length() - 70.0) / 600.0, 0.0, 1.0)


## Inside the village or an outlying settlement: no beast is born there.
func is_settled(at: Vector3) -> bool:
	for site: Dictionary in _plan.sites if _plan != null else [] as Array[Dictionary]:
		if site["kind"] in ["village", "settlement", "airfield"] and Vector2(at.x - site["pos"].x, at.z - site["pos"].z).length() < float(site["r"]) + 12.0:
			return true
	return false


## Names, places and turns of everything on the sites, as one number. Equal on every peer.
func layout_hash() -> int:
	var lines: PackedStringArray = PackedStringArray()
	for node: Node in get_tree().get_nodes_in_group("island_site"):
		var n: Node3D = node as Node3D
		lines.append("%s %d %d %d %d" % [n.get_path(), roundi(n.global_position.x * 10.0), roundi(n.global_position.y * 10.0), roundi(n.global_position.z * 10.0), roundi(n.global_rotation.y * 100.0)])
	lines.sort()
	return hash("\n".join(lines))


## POI positions of one biome (GameTypes.BiomeType).
func get_pois_in(biome: int) -> Array[Vector3]:
	var out: Array[Vector3] = []
	for i: int in _pois.size():
		if _poi_biomes[i] == biome:
			out.append(_pois[i])
	return out


func clear_world() -> void:
	_generated = false
	_sandbox_flat = false
	_grass = null
	_carpet = null
	_ground = null
	_plan = null
	_pois.clear()
	_poi_biomes.clear()
	_poi_kinds.clear()
	_lairs.clear()
	_growth.clear()
	_lamps.clear()
	_decor_holders.clear()
	_anchors = null
	if _content != null:
		remove_child(_content)
		_content.queue_free()
		_content = null


## Without a plan from the host (tests, tools) the island is made from the seed.
func generate(world_seed: int, _active_mutators: Array[int] = []) -> void:
	clear_world()
	_seed = world_seed
	_plan = next_plan if next_plan != null and next_plan.seed == world_seed else IslandPlan.make(world_seed)
	next_plan = null
	_res = _plan.res
	_step = _plan.step
	_content = Node3D.new()
	_content.name = "Island"
	add_child(_content)
	_generated = true
	var coming: Array[String] = _fetch_models()
	_build_terrain()
	_build_water()
	for site: Dictionary in _plan.sites:
		_build_site(site)
	for biome: int in range(1, 5):
		Dressing.dress_region(_content, biome, _seed, Callable(self, "_dress_spot"))
	_build_scatter()
	_build_ground_patches()
	_build_hazards()
	_anchors = SkeinAnchors.new()
	_anchors.name = "SkeinAnchors"
	_content.add_child(_anchors)
	_anchors.build(_plan)
	for path: String in coming:
		ResourceLoader.load_threaded_get(path)
	apply_quality()


## Other threads read the models this island needs while this one shapes the ground.
func _fetch_models() -> Array[String]:
	var wanted: Dictionary = {}
	for biome: String in BIOMES:
		for path: String in AssetResolver.get_paths_for_role("world_props." + biome):
			wanted[path] = true
	for site: Dictionary in _plan.sites if not NetManager.is_dedicated() else [] as Array[Dictionary]:
		var ids: Array[String] = [str(site["type"])]
		if site["kind"] in ["village", "settlement"]:
			ids.clear()
			for piece: Dictionary in IslandPlan.theme(site["type"])["layouts"][int(site["layout"])]["pieces"]:
				if not piece.has("after"):
					ids.append(str(piece["asset"]))
		for id: String in ids:
			if not IslandPlan.assets().has(id):
				continue
			var entry: Dictionary = IslandPlan.assets()[id]
			wanted[AssetResolver.get_path_for_role("structures.%s.intact" % id) if entry["kind"] == "structure" else str(entry["scene"])] = true
	var coming: Array[String] = []
	for path: String in wanted:
		if not path.is_empty() and ResourceLoader.exists(path) and not ResourceLoader.has_cached(path) and ResourceLoader.load_threaded_request(path) == OK:
			coming.append(path)
	return coming


## Flat-plane sandbox arena: solid ground at y = 0 with subtle grid markings and perimeter swing pylons.
## Terrain attacks (ground slams, rock lift, shockwaves, craters) work natively because collision is on layer 1
## and get_terrain_height_at() returns 0.0.
func generate_sandbox_flat() -> void:
	clear_world()
	_seed = 0
	_plan = null
	_sandbox_flat = true
	_content = Node3D.new()
	_content.name = "SandboxArena"
	add_child(_content)
	_generated = true

	var floor_body: StaticBody3D = StaticBody3D.new()
	floor_body.name = "SandboxFloor"
	floor_body.collision_layer = 1
	floor_body.collision_mask = 0
	var floor_shape: BoxShape3D = BoxShape3D.new()
	floor_shape.size = Vector3(520.0, 4.0, 520.0)
	floor_body.add_child(Fx.collider(floor_shape, Vector3(0.0, -2.0, 0.0)))

	var plane_mesh: PlaneMesh = PlaneMesh.new()
	plane_mesh.size = Vector2(520.0, 520.0)
	plane_mesh.subdivide_width = 16
	plane_mesh.subdivide_depth = 16
	var floor_shader: Shader = Shader.new()
	floor_shader.code = """shader_type spatial;
render_mode specular_schlick_ggx;
varying vec3 world_pos;
void vertex() {
	world_pos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}
void fragment() {
	vec2 p = world_pos.xz;
	vec2 g10 = abs(fract(p / 10.0 - 0.5) - 0.5) / max(fwidth(p / 10.0), vec2(0.001));
	float line10 = 1.0 - min(min(g10.x, g10.y), 1.0);
	vec2 g50 = abs(fract(p / 50.0 - 0.5) - 0.5) / max(fwidth(p / 50.0), vec2(0.001));
	float line50 = 1.0 - min(min(g50.x, g50.y), 1.0);
	float dist = length(p);
	float ring = 0.0;
	for (int i = 1; i <= 4; i++) {
		float target = (i == 1) ? 20.0 : ((i == 2) ? 50.0 : ((i == 3) ? 100.0 : 160.0));
		float d = abs(dist - target);
		ring = max(ring, 1.0 - smoothstep(0.06, 0.24, d));
	}
	vec3 base = vec3(0.15, 0.17, 0.195);
	float checker = mod(floor(p.x / 50.0) + floor(p.y / 50.0), 2.0);
	base += vec3(0.014) * checker;
	vec3 col = mix(base, vec3(0.24, 0.28, 0.32), line10 * 0.45);
	col = mix(col, vec3(0.46, 0.54, 0.60), line50 * 0.55);
	col = mix(col, vec3(0.58, 0.61, 0.65), ring * 0.65);
	ALBEDO = col;
	ROUGHNESS = 0.80;
	SPECULAR = 0.20;
	METALLIC = 0.0;
}
"""
	var mat: ShaderMaterial = ShaderMaterial.new()
	mat.shader = floor_shader
	var floor_vis: MeshInstance3D = Fx.mesh(plane_mesh, mat)
	floor_vis.name = "SandboxFloorMesh"
	floor_body.add_child(floor_vis)
	_content.add_child(floor_body)

	# Crisp center cross for origin reference (no glowing ring spam).
	var cross_mat: StandardMaterial3D = Fx.matte(Color(0.58, 0.61, 0.65), 0.75)
	for axis: Vector3 in [Vector3(12.0, 0.03, 0.22), Vector3(0.22, 0.03, 12.0)]:
		var bar: MeshInstance3D = Fx.mesh(Fx.box(axis), cross_mat)
		bar.position = Vector3(0.0, 0.02, 0.0)
		bar.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		_content.add_child(bar)

	# Perimeter swing towers (layer 2) so Skein can practice real pendulum swinging without cluttering the center.
	var pylon_mat: StandardMaterial3D = Fx.matte(Color(0.36, 0.39, 0.43), 0.82)
	var cap_mat: StandardMaterial3D = Fx.matte(Color(0.58, 0.61, 0.65), 0.75)
	for ring_r: float in [48.0, 96.0]:
		var count: int = 8
		for i: int in count:
			var ang: float = (float(i) / float(count)) * TAU + (0.2 if ring_r > 60.0 else 0.0)
			var h: float = 28.0 if ring_r < 60.0 else 40.0
			var pos: Vector3 = Vector3(cos(ang) * ring_r, 0.0, sin(ang) * ring_r)
			var tower: StaticBody3D = StaticBody3D.new()
			tower.name = "SwingPylon_%d_%d" % [int(ring_r), i]
			tower.collision_layer = 2
			tower.collision_mask = 0
			tower.position = pos
			var col_size: Vector3 = Vector3(2.4, h, 2.4)
			tower.add_child(Fx.mesh(Fx.box(col_size), pylon_mat))
			tower.add_child(Fx.box_collider(col_size, Vector3(0.0, h * 0.5, 0.0)))
			(tower.get_child(0) as Node3D).position = Vector3(0.0, h * 0.5, 0.0)
			var cap: MeshInstance3D = Fx.mesh(Fx.box(Vector3(3.0, 0.5, 3.0)), cap_mat)
			cap.position = Vector3(0.0, h + 0.25, 0.0)
			tower.add_child(cap)
			_content.add_child(tower)
	var anchors: SkeinAnchors = SkeinAnchors.new()
	anchors.name = "SkeinAnchors"
	_content.add_child(anchors)
	for child: Node in _content.get_children():
		if child is StaticBody3D and str(child.name).begins_with("SwingPylon"):
			var tower: StaticBody3D = child as StaticBody3D
			var cap: Node3D = tower.get_child(tower.get_child_count() - 1) as Node3D
			var top: float = cap.position.y + 0.25
			for sx: float in [-1.0, 1.0]:
				for sz: float in [-1.0, 1.0]:
					anchors.add_point(tower.position + Vector3(sx * 1.55, top + 0.05, sz * 1.55))
	_anchors = anchors
	_build_skein_course(anchors, pylon_mat)
	_build_test_ground(anchors, pylon_mat)
	_build_test_props(pylon_mat)


## Outside the pylon rings: a north lane of plain grey poles to swing from, a canyon of two grey walls to the west,
## grey hurdles to the south, and open ground to the east. No textured props: this is a test ground.
func _build_skein_course(anchors: SkeinAnchors, stone: Material) -> void:
	for i: int in 10:
		var x: float = -220.0 + 36.0 * i
		var z: float = -160.0 + (11.0 if i % 2 == 0 else -11.0)
		var height: float = 15.0 + 3.0 * (i % 4)
		_test_pole(anchors, "TestPole_Lane_%d" % i, Vector3(x, 0.0, z), 1.15, height, stone)
	for wall: Array in [
		[Vector3(-176.0, 12.0, 10.0), Vector3(3.0, 24.0, 180.0)],
		[Vector3(-194.0, 12.0, 10.0), Vector3(3.0, 24.0, 180.0)],
		[Vector3(-30.0, 0.6, 205.0), Vector3(40.0, 1.2, 1.2)],
		[Vector3(-30.0, 0.9, 175.0), Vector3(40.0, 1.8, 1.2)],
		[Vector3(-30.0, 1.2, 145.0), Vector3(40.0, 2.4, 1.2)],
	]:
		var block: StaticBody3D = StaticBody3D.new()
		block.name = "CourseBlock"
		block.collision_layer = 2
		block.collision_mask = 0
		block.position = wall[0]
		block.add_child(Fx.mesh(Fx.box(wall[1]), stone))
		block.add_child(Fx.box_collider(wall[1], Vector3.ZERO))
		_content.add_child(block, true)


## Grey movement test ground: three ramps (12, 25, 35 degrees) with top landings, a staircase, a wall-run wall,
## a field of tall swing poles, low slalom poles, and breakable grey crates/barrels to hit.
func _build_test_ground(anchors: SkeinAnchors, stone: Material) -> void:
	var ramp_defs: Array[Dictionary] = [
		{"name": "RampGentle", "x": 32.0, "z": -78.0, "w": 7.0, "run": 26.0, "deg": 12.0},
		{"name": "RampMedium", "x": 32.0, "z": -66.0, "w": 7.0, "run": 22.0, "deg": 25.0},
		{"name": "RampSteep", "x": 32.0, "z": -54.0, "w": 7.0, "run": 18.0, "deg": 35.0},
	]
	for info: Dictionary in ramp_defs:
		var x0: float = float(info["x"])
		var z: float = float(info["z"])
		var w: float = float(info["w"])
		var run_m: float = float(info["run"])
		var rise: float = _test_ramp(str(info["name"]), x0, z, w, run_m, float(info["deg"]), stone)
		_test_platform_marks(anchors, Vector3(x0 + run_m + 5.0, 0.0, z), rise, w * 0.5 + 0.25)
	# Staircase: six 0.5 m steps up to a 3 m grey deck.
	for step: int in 6:
		var h: float = 0.5 * float(step + 1)
		_test_static_box("TestStair_%d" % step, Vector3(2.0, h, 8.0), Vector3(112.0 + 2.0 * float(step) + 1.0, h * 0.5, 6.0), stone)
	_test_static_box("TestStairDeck", Vector3(10.0, 3.0, 8.0), Vector3(129.0, 1.5, 6.0), stone)
	# A short free-standing wall for wall-run and jump tests.
	_test_static_box("TestWallRun", Vector3(2.0, 8.0, 24.0), Vector3(120.0, 4.0, -30.0), stone)
	# Tall swing pole field (three rows of three, heights 10 / 14 / 18 m) in the south-east.
	for i: int in 3:
		for j: int in 3:
			var px: float = 112.0 + 20.0 * float(i)
			var pz: float = 58.0 + 18.0 * float(j)
			var ph: float = 10.0 + 4.0 * float((i + j) % 3)
			_test_pole(anchors, "TestPole_Field_%d_%d" % [i, j], Vector3(px, 0.0, pz), 0.9, ph, stone)
	# Low slalom poles (no anchor marks) north-east, for collision and vault checks.
	var slalom: Array[Vector3] = [Vector3(74.0, 0.0, -18.0), Vector3(80.0, 0.0, -24.0), Vector3(86.0, 0.0, -18.0), Vector3(92.0, 0.0, -24.0), Vector3(98.0, 0.0, -18.0)]
	for k: int in slalom.size():
		_test_pole(anchors, "TestPole_Slalom_%d" % k, slalom[k], 0.35, 3.0 + float(k % 2) * 1.5, stone, false)


func _test_pole(anchors: SkeinAnchors, node_name: String, at: Vector3, radius: float, height: float, mat: Material, add_marks: bool = true) -> StaticBody3D:
	var body: StaticBody3D = StaticBody3D.new()
	body.name = node_name
	body.collision_layer = 2
	body.collision_mask = 0
	body.position = at
	var mesh: CylinderMesh = Fx.tube(radius, height, radius * 0.86)
	mesh.radial_segments = 12
	var mi: MeshInstance3D = Fx.mesh(mesh, mat)
	mi.position = Vector3(0.0, height * 0.5, 0.0)
	body.add_child(mi)
	var shape: CylinderShape3D = CylinderShape3D.new()
	shape.radius = radius
	shape.height = height
	body.add_child(Fx.collider(shape, Vector3(0.0, height * 0.5, 0.0)))
	_content.add_child(body, true)
	if add_marks and anchors != null:
		var top: float = height + 0.05
		anchors.add_point(at + Vector3(0.0, top, 0.0))
		for sx: float in [-1.0, 1.0]:
			for sz: float in [-1.0, 1.0]:
				anchors.add_point(at + Vector3(sx * (radius + 0.22), top, sz * (radius + 0.22)))
	return body


func _test_ramp(node_name: String, x0: float, z: float, width: float, run_m: float, angle_deg: float, mat: Material, platform_len: float = 10.0) -> float:
	var theta: float = deg_to_rad(angle_deg)
	var rise: float = run_m * tan(theta)
	var slope_len: float = run_m / cos(theta)
	var thickness: float = 0.5
	var up: Vector3 = Vector3(-sin(theta), cos(theta), 0.0)
	var top_mid: Vector3 = Vector3(x0 + run_m * 0.5, rise * 0.5, z)
	var center: Vector3 = top_mid - up * (thickness * 0.5)
	var body: StaticBody3D = StaticBody3D.new()
	body.name = node_name
	body.collision_layer = 2
	body.collision_mask = 0
	body.transform = Transform3D(Basis(Vector3(0.0, 0.0, 1.0), theta), center)
	body.add_child(Fx.mesh(Fx.box(Vector3(slope_len, thickness, width)), mat))
	body.add_child(Fx.box_collider(Vector3(slope_len, thickness, width)))
	_content.add_child(body, true)
	var plat_x0: float = x0 + run_m
	_test_static_box(node_name + "_Top", Vector3(platform_len, rise, width), Vector3(plat_x0 + platform_len * 0.5, rise * 0.5, z), mat)
	return rise


func _test_static_box(node_name: String, size: Vector3, at: Vector3, mat: Material, basis: Basis = Basis.IDENTITY, layer: int = 2) -> StaticBody3D:
	var body: StaticBody3D = StaticBody3D.new()
	body.name = node_name
	body.collision_layer = layer
	body.collision_mask = 0
	body.transform = Transform3D(basis, at)
	body.add_child(Fx.mesh(Fx.box(size), mat))
	body.add_child(Fx.box_collider(size))
	_content.add_child(body, true)
	return body


func _test_platform_marks(anchors: SkeinAnchors, base: Vector3, height: float, half_w: float) -> void:
	if anchors == null or height < 6.0:
		return
	for sx: float in [-1.0, 1.0]:
		for sz: float in [-1.0, 1.0]:
			anchors.add_point(base + Vector3(sx * half_w, height + 0.05, sz * half_w))


func _test_base_box_mesh(size: Vector3, mat: Material) -> ArrayMesh:
	var source: BoxMesh = BoxMesh.new()
	source.size = size
	var arrays: Array = source.get_mesh_arrays()
	var verts: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
	for i: int in verts.size():
		verts[i].y += size.y * 0.5
	arrays[Mesh.ARRAY_VERTEX] = verts
	var out: ArrayMesh = ArrayMesh.new()
	out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	out.surface_set_material(0, mat)
	return out


func _test_base_cyl_mesh(radius: float, height: float, mat: Material) -> ArrayMesh:
	var source: CylinderMesh = Fx.tube(radius, height, radius)
	var arrays: Array = source.get_mesh_arrays()
	var verts: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
	for i: int in verts.size():
		verts[i].y += height * 0.5
	arrays[Mesh.ARRAY_VERTEX] = verts
	var out: ArrayMesh = ArrayMesh.new()
	out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	out.surface_set_material(0, mat)
	return out


func _test_breakable_chunk(chunk_id: int, mesh: Mesh, spots: Array[Transform3D], collider: Vector3) -> void:
	if spots.is_empty():
		return
	var dict: Dictionary = {}
	for i: int in spots.size():
		dict[i] = spots[i]
	var scatter: DestructibleScatter = DestructibleScatter.new()
	_content.add_child(scatter)
	scatter.build(chunk_id, mesh, dict, collider, false)


func _build_test_props(mat: Material) -> void:
	var crate_mat: StandardMaterial3D = Fx.matte(Color(0.45, 0.48, 0.52), 0.85)
	var crate_mesh: ArrayMesh = _test_base_box_mesh(Vector3(1.1, 1.1, 1.1), crate_mat)
	var crate_spots: Array[Transform3D] = []
	for spot: Vector3 in [
		Vector3(-1.2, 0.0, 32.0), Vector3(0.0, 0.0, 32.0), Vector3(1.2, 0.0, 32.0), Vector3(2.4, 0.0, 32.0),
		Vector3(-1.2, 0.0, 33.2), Vector3(0.0, 0.0, 33.2), Vector3(0.0, 1.1, 32.0), Vector3(1.2, 1.1, 32.0),
	]:
		crate_spots.append(Transform3D(Basis.IDENTITY, spot))
	_test_breakable_chunk(9101, crate_mesh, crate_spots, Vector3(1.1, 1.1, 1.1))
	var barrel_mat: StandardMaterial3D = Fx.matte(Color(0.40, 0.43, 0.47), 0.85)
	var barrel_mesh: ArrayMesh = _test_base_cyl_mesh(0.5, 1.25, barrel_mat)
	var barrel_spots: Array[Transform3D] = []
	for spot: Vector3 in [
		Vector3(-10.0, 0.0, 31.0), Vector3(-8.7, 0.0, 31.0), Vector3(-7.4, 0.0, 31.0),
		Vector3(-10.0, 0.0, 32.4), Vector3(-8.7, 0.0, 32.4), Vector3(-7.4, 0.0, 32.4),
	]:
		barrel_spots.append(Transform3D(Basis.IDENTITY, spot))
	_test_breakable_chunk(9102, barrel_mesh, barrel_spots, Vector3(1.0, 1.25, 1.0))
	# A few low grey cover blocks beside the crates, for vault and jump checks.
	_test_static_box("TestCoverA", Vector3(2.4, 1.0, 2.4), Vector3(8.0, 0.5, 33.0), crate_mat)
	_test_static_box("TestCoverB", Vector3(2.4, 2.0, 2.4), Vector3(11.5, 1.0, 33.0), crate_mat)


func is_sandbox_flat() -> bool:
	return _sandbox_flat


func get_biome_at(world_pos: Vector3) -> int:
	if Vector2(world_pos.x, world_pos.z).length() < GameConfig.num("world.compound_plateau_radius_m", 45.0) or _plan == null:
		return GameTypes.BiomeType.COMPOUND_PLATEAU
	return _plan.biome_at(world_pos.x, world_pos.z)


## Height of the terrain surface, on the same triangles as the mesh. 0 before generation.
func get_terrain_height_at(world_pos: Vector3) -> float:
	return _plan.height_at(world_pos.x, world_pos.z) if _plan != null else 0.0


func is_in_water(world_pos: Vector3) -> bool:
	return _generated and not _sandbox_flat and world_pos.y < WATER_Y


## Deterministic dry positions inside a biome.
func get_spawn_points(biome: int, count: int) -> Array[Vector3]:
	var out: Array[Vector3] = []
	if _plan == null:
		return out
	for i: int in count:
		var spot: Vector3 = _spot_in(biome - 1, hash([biome, i, "spawn"]), 14.0)
		if spot != Vector3.INF:
			out.append(spot)
	return out


## A dry place in the middle of a biome, off the roads and `clear` metres from every site. Each place has its own
## dice, so one rounding difference between two machines can never shift all the others.
func _spot_in(ring: int, salt: int, clear: float) -> Vector3:
	if _plan == null:
		return Vector3.INF
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash([_seed, salt])
	for attempt: int in 60:
		var angle: float = rng.randf() * TAU
		var r: float = sqrt(rng.randf_range(80.0 * 80.0, _plan.radius * _plan.radius))
		var p: Vector3 = Vector3(cos(angle) * r, 0, sin(angle) * r)
		if _plan.share_at(p.x, p.z)[ring] < 0.7 or _plan.road_at(p.x, p.z) > 0.0:
			continue
		p.y = _plan.height_at(p.x, p.z)
		if p.y < WATER_Y + 1.4:
			continue
		if _plan.sites.all(func(s: Dictionary) -> bool: return (_plan.version < 2 and s["kind"] == "airfield") or Vector2(p.x - s["pos"].x, p.z - s["pos"].z).length() > float(s["r"]) + clear):
			return p
	return Vector3.INF


## An island from before the airfield keeps every seat where it was, so its saved props still fit. What stood on the new
## field moves to the edge of it.
func _off_field(p: Vector3) -> Vector3:
	if _plan == null or _plan.version >= 2 or p == Vector3.INF:
		return p
	for site: Dictionary in _plan.sites:
		if site["kind"] == "airfield":
			var off: Vector3 = (p - site["pos"]) * Vector3(1, 0, 1)
			var clear: float = float(site["r"]) + 8.0
			if off.length() < clear:
				p = site["pos"] + (off.normalized() if off.length() > 0.1 else Vector3.RIGHT) * clear
				p.y = _plan.height_at(p.x, p.z)
	return p


# --- Meshes --------------------------------------------------------------------------------------

func _build_terrain() -> void:
	var count: int = _res * _res
	var heights: PackedFloat32Array = _plan.heights
	var verts: PackedVector3Array = PackedVector3Array()
	var normals: PackedVector3Array = PackedVector3Array()
	var colors: PackedColorArray = PackedColorArray()
	verts.resize(count)
	normals.resize(count)
	colors.resize(count)
	var last: int = _res - 1
	var at: int = 0
	for iz: int in _res:
		var z: float = iz * _step - HALF_EXTENT_M
		for ix: int in _res:
			var x: float = ix * _step - HALF_EXTENT_M
			var h: float = heights[at]
			verts[at] = Vector3(x, h, z)
			var dx: float = heights[at - 1 if ix > 0 else at] - heights[at + 1 if ix < last else at]
			var dz: float = heights[at - _res if iz > 0 else at] - heights[at + _res if iz < last else at]
			var n: Vector3 = Vector3(dx, _step * 2.0, dz).normalized()
			normals[at] = n
			colors[at] = _ground_color(at, x, z, h, n.y)
			at += 1
	var indices: PackedInt32Array = PackedInt32Array()
	indices.resize(last * last * 6)
	var k: int = 0
	for iz: int in last:
		for ix: int in last:
			var a: int = iz * _res + ix
			indices[k] = a
			indices[k + 1] = a + 1
			indices[k + 2] = a + _res
			indices[k + 3] = a + 1
			indices[k + 4] = a + _res + 1
			indices[k + 5] = a + _res
			k += 6
	var arrays: Array = []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = verts
	arrays[Mesh.ARRAY_NORMAL] = normals
	arrays[Mesh.ARRAY_COLOR] = colors
	arrays[Mesh.ARRAY_INDEX] = indices
	var terrain: ArrayMesh = ArrayMesh.new()
	terrain.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	var body: StaticBody3D = StaticBody3D.new()
	body.name = "Terrain"
	body.collision_layer = 1
	body.collision_mask = 0
	body.add_child(Fx.mesh(terrain, _terrain_material()))
	var shape: ConcavePolygonShape3D = ConcavePolygonShape3D.new()
	shape.set_faces(terrain.get_faces())
	body.add_child(Fx.collider(shape))
	_content.add_child(body)
	_build_grass(colors)


func _ground_color(at: int, x: float, z: float, h: float, up: float) -> Color:
	var share: Color = _plan.weights[at]
	var flat: Color = Color(0, 0, 0)
	var steep: Color = Color(0, 0, 0)
	for i: int in 4:
		flat += GROUND[i] * share[i]
		steep += CLIFF[i] * share[i]
	flat = flat.lerp(PATH.lerp(flat, 0.35), _plan.paved[at])
	var c: Color = steep.lerp(flat, smoothstep(0.72, 0.9, up))
	if h < 0.5 and x * x + z * z > 7000.0:
		c = c.lerp(Color(0.62, 0.55, 0.38), smoothstep(0.5, -1.5, h) * 0.8)
	c = (c * (0.92 + 0.22 * _tint.get_noise_2d(x * 3.0, z * 3.0))).srgb_to_linear()
	c.a = share.a
	return c


func _noise_texture(frequency: float, octaves: int, size: int, as_normal: bool) -> NoiseTexture2D:
	var noise: FastNoiseLite = FastNoiseLite.new()
	noise.frequency = frequency
	noise.fractal_octaves = octaves
	var tex: NoiseTexture2D = NoiseTexture2D.new()
	tex.seamless = true
	tex.width = size
	tex.height = size
	tex.generate_mipmaps = true
	tex.as_normal_map = as_normal
	tex.bump_strength = 5.0
	tex.noise = noise
	return tex


func _terrain_material() -> Material:
	var mat: ShaderMaterial = ShaderMaterial.new()
	mat.shader = load("res://assets/shaders/terrain.gdshader") as Shader
	mat.set_shader_parameter("grain", _noise_texture(0.02, 5, 512, false))
	mat.set_shader_parameter("grain_normal", _noise_texture(0.03, 4, 512, true))
	_ground = mat
	return mat


## Grass around the camera only. Blade seats come from two small textures: terrain height, and turf colour + density.
func _build_grass(colors: PackedColorArray) -> void:
	var heights: Image = Image.create_from_data(_res, _res, false, Image.FORMAT_RF, _plan.heights.to_byte_array())
	var turf: Image = Image.create(_res, _res, false, Image.FORMAT_RGBA8)
	var density: Array[float] = [1.0, 0.3, 0.55, 0.0]
	var heights_m: PackedFloat32Array = _plan.heights
	var last: int = heights_m.size() - 1
	var at: int = 0
	for iz: int in _res:
		var z: float = iz * _step - HALF_EXTENT_M
		for ix: int in _res:
			var x: float = ix * _step - HALF_EXTENT_M
			var r: float = sqrt(x * x + z * z)
			var share: Color = _plan.weights[at]
			var d: float = 0.0
			for i: int in 4:
				d += density[i] * share[i]
			d *= smoothstep(50.0, 60.0, r) * (1.0 - _plan.paved[at]) * (0.55 + 0.6 * clampf(_tint.get_noise_2d(x * 1.6, z * 1.6) + 0.5, 0.0, 1.0))
			var slope: Vector2 = Vector2(heights_m[mini(at + 1, last)] - heights_m[at], heights_m[mini(at + _res, last)] - heights_m[at]) / _step
			d *= 1.0 - smoothstep(0.45, 0.65, slope.length())
			var c: Color = colors[at].linear_to_srgb()
			turf.set_pixel(ix, iz, Color(c.r, c.g, c.b, clampf(d, 0.0, 1.0)))
			at += 1
	var blade: ArrayMesh = _tuft_mesh()
	var mat: ShaderMaterial = ShaderMaterial.new()
	mat.shader = load("res://assets/shaders/grass.gdshader") as Shader
	mat.set_shader_parameter("height_map", ImageTexture.create_from_image(heights))
	mat.set_shader_parameter("turf_map", ImageTexture.create_from_image(turf))
	mat.set_shader_parameter("patch_size", GRASS_PATCH_M)
	mat.set_shader_parameter("half_extent", HALF_EXTENT_M)
	mat.set_shader_parameter("map_size", float(_res))
	blade.surface_set_material(0, mat)
	var side: int = GRASS_SIDE
	var cell: float = GRASS_PATCH_M / side
	var mm: MultiMesh = MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = blade
	mm.instance_count = side * side
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = 5
	var buffer: PackedFloat32Array = PackedFloat32Array()
	buffer.resize(side * side * 12)
	for i: int in side * side:
		var k: int = i * 12
		buffer[k] = 1.0
		buffer[k + 5] = 1.0
		buffer[k + 10] = 1.0
		# Seats are visited in a scattered order, so drawing fewer of them thins the carpet evenly.
		var seat: int = (i * 7919) % (side * side)
		buffer[k + 3] = (seat % side + rng.randf()) * cell
		buffer[k + 11] = (seat / side + rng.randf()) * cell
	mm.buffer = buffer
	var carpet: MultiMeshInstance3D = MultiMeshInstance3D.new()
	carpet.multimesh = mm
	carpet.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	carpet.custom_aabb = AABB(Vector3(-HALF_EXTENT_M, -30, -HALF_EXTENT_M), Vector3(HALF_EXTENT_M * 2.0, 160, HALF_EXTENT_M * 2.0))
	_content.add_child(carpet)
	_grass = mat
	_carpet = mm
	apply_quality()


func apply_quality() -> void:
	if _carpet != null:
		_carpet.visible_instance_count = int(_carpet.instance_count * Quality.grass_share())
	var dist_scale: float = Quality.scatter_distance_scale()
	for holder: MultiMeshInstance3D in _decor_holders:
		if is_instance_valid(holder):
			holder.visibility_range_end = DECOR_REACH_M * dist_scale
	if _anchors != null:
		_anchors.apply_quality()


## Five curved blades in a fan.
func _tuft_mesh() -> ArrayMesh:
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i: int in 5:
		var angle: float = i * 2.4
		var side: Vector3 = Vector3(cos(angle), 0, sin(angle))
		var lean: Vector3 = Vector3(-side.z, 0, side.x) * (0.08 + 0.05 * i)
		var seat: Vector3 = Vector3(cos(angle * 1.7), 0, sin(angle * 1.7)) * 0.13
		var tall: float = 0.42 + 0.09 * ((i * 3) % 5)
		var rows: Array[PackedVector3Array] = []
		for row: int in 3:
			var t: float = row / 3.0
			var middle: Vector3 = seat + Vector3.UP * tall * t + lean * t * t * 3.0
			var half: Vector3 = side * 0.026 * (1.0 - t * 0.55)
			rows.append(PackedVector3Array([middle - half, middle + half]))
		var tip: Vector3 = seat + Vector3.UP * tall + lean * 3.0
		for row: int in 2:
			var low: float = row / 3.0
			var high: float = (row + 1) / 3.0
			for corner: Array in [[rows[row][0], low], [rows[row][1], low], [rows[row + 1][0], high], [rows[row][1], low], [rows[row + 1][1], high], [rows[row + 1][0], high]]:
				st.set_normal(Vector3.UP)
				st.set_uv(Vector2(0.5, corner[1]))
				st.add_vertex(corner[0])
		for corner: Array in [[rows[2][0], 0.667], [rows[2][1], 0.667], [tip, 1.0]]:
			st.set_normal(Vector3.UP)
			st.set_uv(Vector2(0.5, corner[1]))
			st.add_vertex(corner[0])
	st.index()
	return st.commit()


func _process(delta: float) -> void:
	_tend_lamps(delta)
	if _grass == null:
		return
	var camera: Camera3D = get_viewport().get_camera_3d()
	if camera != null:
		_grass.set_shader_parameter("center", camera.global_position - camera.global_basis.z * GRASS_PATCH_M * 0.22)


## Rain darkens the ground, storms open the rift cracks further.
func set_weather_look(wetness: float, gust: float, rift_heat: float) -> void:
	if _ground != null:
		_ground.set_shader_parameter("wetness", wetness)
		_ground.set_shader_parameter("rift_heat", rift_heat)
	if _grass != null:
		_grass.set_shader_parameter("gust", gust)


func _build_water() -> void:
	var plane: PlaneMesh = PlaneMesh.new()
	plane.size = Vector2(6000, 6000)
	var mat: ShaderMaterial = ShaderMaterial.new()
	mat.shader = load("res://assets/shaders/water.gdshader") as Shader
	mat.set_shader_parameter("ripple", _noise_texture(0.02, 4, 512, true))
	var sea: MeshInstance3D = Fx.mesh(plane, mat)
	sea.position.y = WATER_Y
	_content.add_child(sea)
	var zone: WorldZone = WorldZone.new()
	zone.setup_box("water", Vector3(HALF_EXTENT_M * 2.4, 14.0, HALF_EXTENT_M * 2.4))
	zone.position.y = WATER_Y - 7.0
	_content.add_child(zone)
	# Floor below the sea so nothing falls forever.
	var floor_body: StaticBody3D = StaticBody3D.new()
	floor_body.collision_layer = 1
	floor_body.collision_mask = 0
	floor_body.add_child(Fx.box_collider(Vector3(6000, 2, 6000), Vector3(0, -18, 0)))
	_content.add_child(floor_body)


# --- Dressing ------------------------------------------------------------------------------------

func _pack_mesh(path: String) -> Mesh:
	if not ResourceLoader.exists(path):
		return null
	var root: Node = (load(path) as PackedScene).instantiate()
	var found: Array[Node] = root.find_children("*", "MeshInstance3D", true, false)
	var out: Mesh = (found[0] as MeshInstance3D).mesh if not found.is_empty() else null
	root.free()
	ArtStyle.dress_mesh(out)
	return out


func _build_scatter() -> void:
	for b: int in 4:
		var trees: Array[Mesh] = []
		var rocks: Array[Mesh] = []
		var decor: Array[Mesh] = []
		for path: String in AssetResolver.get_paths_for_role("world_props." + BIOMES[b]):
			var shape: Mesh = _pack_mesh(path)
			if shape == null:
				continue
			if path.contains("Tree") or path.contains("Pine"):
				trees.append(shape)
			elif path.contains("Rock_"):
				rocks.append(shape)
			elif not path.contains("Pebble") and not path.contains("RockPath"):
				decor.append(shape)
		if trees.is_empty():
			trees.append(Fx.tube(0.5, 7.0, 0.2))
		if rocks.is_empty():
			rocks.append(Fx.ball(1.4))
		for i: int in trees.size():
			_chunk(b, b * 100 + i, trees[i], [96, 44, 40, 40][b] / trees.size() + 6, Vector2(0.9, 1.7), Vector3(0.8, 5.0, 0.8), false)
		for i: int in rocks.size():
			_chunk(b, b * 100 + 40 + i, rocks[i], 22, Vector2(0.9, 2.6), Vector3(2.3, 1.7, 2.3), false)
		var pillar: CylinderMesh = Fx.tube(1.1, 11.0, 0.95)
		pillar.radial_segments = 6
		pillar.material = Fx.stone(CLIFF[b].darkened(0.1), 0.6 if b == 0 else 0.0, Vector2(9.0, 1.3))
		_chunk(b, b * 100 + 80, pillar, 14, Vector2(0.8, 1.35), Vector3(1.8, 11.0, 1.8), true)
		for shape: Mesh in decor:
			_decorate(b, b * 1000 + decor.find(shape), shape, 110)


## Scattered seats sorted into square cells, so the renderer can skip what is off screen and thin out what is far.
## Every seat keeps its own number, whatever cell it lands in.
func _cells(ring: int, salt: int, count: int, scale_range: Vector2, cell: float) -> Array[Dictionary]:
	var cells: Dictionary = {}
	for i: int in count:
		var p: Vector3 = _spot_in(ring, hash([salt, i]), 3.0)
		if p == Vector3.INF:
			continue
		var rng: RandomNumberGenerator = RandomNumberGenerator.new()
		rng.seed = hash([_seed, salt, i, "turn"])
		var spot: Transform3D = Transform3D(Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3.ONE * rng.randf_range(scale_range.x, scale_range.y)), _off_field(p))
		var key: Vector2i = Vector2i((Vector2(p.x, p.z) / cell).floor())
		if not cells.has(key):
			cells[key] = {}
		cells[key][i] = spot
	var out: Array[Dictionary] = []
	out.assign(cells.values())
	return out


func _chunk(ring: int, chunk_id: int, shape: Mesh, count: int, scale_range: Vector2, collider: Vector3, domino: bool) -> void:
	for cell: Dictionary in _cells(ring, chunk_id, count, scale_range, PROP_CELL_M):
		var scatter: DestructibleScatter = DestructibleScatter.new()
		_content.add_child(scatter)
		scatter.build(chunk_id, shape, cell, collider, domino)


func _decorate(ring: int, salt: int, shape: Mesh, count: int) -> void:
	for cell: Dictionary in _cells(ring, salt + 50000, count, Vector2(0.8, 1.6), DECOR_CELL_M):
		var mm: MultiMesh = MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.mesh = shape
		mm.instance_count = cell.size()
		var seat: int = 0
		for i: int in cell:
			mm.set_instance_transform(seat, cell[i])
			seat += 1
		var holder: MultiMeshInstance3D = MultiMeshInstance3D.new()
		holder.multimesh = mm
		holder.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		holder.visibility_range_end = DECOR_REACH_M * Quality.scatter_distance_scale()
		_content.add_child(holder)
		_decor_holders.append(holder)


# --- Sites ---------------------------------------------------------------------------------------

func _build_site(site: Dictionary) -> void:
	var pos: Vector3 = site["pos"]
	var type: String = str(site["type"])
	var node: Node3D
	match str(site["kind"]):
		"village", "settlement":
			node = _build_settlement(site)
		"lair":
			node = _build_lair(site)
		"outpost":
			var post: OutpostController = OutpostController.new()
			post.name = site["name"]
			_content.add_child(post)
			post.setup(type, type, pos)
			post.set_meta("asset", type)
			node = post
		"airfield":
			node = _build_airfield(site)
		"poi":
			_pois.append(pos)
			_poi_biomes.append(int(site["biome"]))
			_poi_kinds.append(type)
			var rng: RandomNumberGenerator = RandomNumberGenerator.new()
			rng.seed = hash([_seed, site["name"]])
			node = PoiBuilder.build(_content, pos, type, int(site["biome"]) - 1, rng)
			node.name = site["name"]
		_:
			node = _prop(type)
			node.name = site["name"]
			_content.add_child(node)
			node.position = pos
	if site["kind"] != "village":
		node.rotation.y = float(site["yaw"])
	var dress_seed: int = hash([_seed, site["name"]])
	var dress_ground: Callable = Callable(self, "_ground_at")
	match str(site["kind"]):
		"village", "settlement":
			var layout: Dictionary = IslandPlan.theme(type)["layouts"][int(site["layout"])] as Dictionary
			Dressing.dress_site(node, type, layout["pieces"] as Array, float(site["r"]), dress_seed, dress_ground)
			if str(site["kind"]) == "village":
				_populate_extra_village_dwarves(node)
				_mount_helmet_trophy(node, layout["pieces"] as Array)
		"outpost":
			Dressing.dress_site(node, "outpost", [], 13.0, dress_seed, dress_ground)
		"lair":
			Dressing.dress_site(node, "lair", [], float(site["r"]), dress_seed, dress_ground)
			Dressing.dress_lair(StringName(type), node, float(site["r"]), dress_seed, dress_ground)
	node.add_to_group("island_site")


func _ground_at(at: Vector3) -> float:
	return _plan.height_at(at.x, at.z) if _plan != null else 0.0


## A dry place away from sites and roads, for Dressing.dress_region.
func _dress_spot(biome: int, salt: int, clearance: float) -> Vector3:
	return _off_field(_spot_in(clampi(biome - 1, 0, 3), salt, clearance))


func _prop(id: String) -> Node3D:
	var entry: Dictionary = IslandPlan.assets()[id]
	var size: Array = entry["size"]
	var prop: Node3D = Identity.model(str(entry["scene"]), Vector3(size[0], size[1], size[2]), Color(0.4, 0.38, 0.35))
	prop.set_meta("asset", id)
	return prop


## One of the layouts in data/settlement_templates.json, turned as a whole.
func _build_settlement(site: Dictionary) -> Node3D:
	var root: Node3D = Node3D.new()
	root.name = site["name"]
	_content.add_child(root)
	root.position = site["pos"]
	root.rotation.y = float(site["yaw"])
	root.set_meta("settlement", str(IslandPlan.theme(site["type"])["name"]))
	var pieces: Array = IslandPlan.theme(site["type"])["layouts"][int(site["layout"])]["pieces"]
	for i: int in pieces.size():
		var piece: Dictionary = pieces[i]
		if piece.has("after"):
			# A building is there from the start as a mere plan, so saves and messages always find it under its name.
			var house: StructureController = _place_piece(site, root, piece, i, true) as StructureController if IslandPlan.assets()[piece["asset"]]["kind"] == "structure" else null
			_growth.append({"after": int(piece["after"]), "site": site, "root": root, "piece": piece, "index": i, "house": house})
		else:
			_place_piece(site, root, piece, i, false)
	return root


func _place_piece(site: Dictionary, root: Node3D, piece: Dictionary, i: int, planned: bool) -> Node3D:
	var id: String = piece["asset"]
	var entry: Dictionary = IslandPlan.assets()[id]
	var at: Vector3 = Vector3(float(piece["x"]), 0.0, float(piece["z"]))
	var node: Node3D
	match str(entry["kind"]):
		"structure":
			var size: Array = entry["size"]
			var house: StructureController = StructureController.new()
			house.setup(id, StructureController.PLANNED if planned else "intact", clampf(260.0 + float(size[0]) * float(size[2]) * 9.0, STRUCTURE_HP.x, STRUCTURE_HP.y), hash([_seed, site["name"], i]) & 0x7fffffff)
			house.set_meta("reach", clampf(minf(size[0], size[2]) * 0.5, 0.5, 5.0))
			node = house
		"dwarf":
			node = DwarfAlly.new()
		"villager":
			node = Villager.new()
		_:
			node = _prop(id)
	node.name = "%s_%d" % [id, i]
	node.set_meta("asset", id)
	node.position = at
	node.rotation.y = deg_to_rad(float(piece["yaw"]))
	root.add_child(node)
	if str(entry["kind"]) in ["dwarf", "villager"]:
		node.call("setup", id, root.to_global(at + Vector3.UP * 0.2))
	else:
		node.add_to_group("island_site")
	if id == "prop_lantern_post" and not NetManager.is_dedicated():
		_light_post(node, float(entry["size"][1]))
	return node


## Every peer, at every change of the ledger: what waited for this many beaten bosses goes up.
func grow(count: int, instant: bool) -> void:
	for entry: Dictionary in _growth.filter(func(e: Dictionary) -> bool: return int(e["after"]) <= count):
		_growth.erase(entry)
		var house: StructureController = entry["house"]
		if house != null:
			house.begin_growth(instant)
		else:
			_place_piece(entry["site"], entry["root"], entry["piece"], entry["index"], false)


const TROPHIES: Dictionary[StringName, String] = {
	&"HIVE_LORD": "lair_hive.trophy_hive_heart", &"RIFT_ARCHON": "lair_archon.trophy_archon_halo", &"ASHEN_COLOSSUS": "lair_colossus.trophy_colossus_core",
	&"SIEGE_CHIEFTAIN": "lair_chieftain.trophy_chieftain_horn", &"IMP_SWARM_CAPTAIN": "lair_imp.trophy_imp_crown", &"AEGIS_TITAN": "lair_aegis.trophy_aegis_shield",
	&"DINO_TYRANT": "lair_dino.trophy_dino_tooth", &"MECH_OVERLORD": "lair_mech.trophy_mech_core",
}


## The same free spot in the village on every peer, one for each titan.
func get_trophy_spot(id: StringName) -> Vector3:
	if _plan == null:
		return Vector3.ZERO
	var home: Dictionary = _plan.sites[0]
	var pieces: Array = IslandPlan.theme(home["type"])["layouts"][int(home["layout"])]["pieces"]
	var slot: int = TROPHIES.keys().find(id)
	for ring: int in 5:
		for step_no: int in 9:
			var angle: float = (slot + 0.5) * TAU / 8.0 + (step_no - 4) * 0.08
			var at: Vector3 = Vector3(sin(angle), 0, cos(angle)) * (18.0 - ring * 2.0)
			if pieces.all(func(p: Dictionary) -> bool: return Vector2(float(p["x"]) - at.x, float(p["z"]) - at.z).length() > maxf(float(IslandPlan.assets()[p["asset"]]["size"][0]), float(IslandPlan.assets()[p["asset"]]["size"][2])) * 0.55 + 1.2):
				return at
	var last: float = (slot + 0.5) * TAU / 8.0
	return Vector3(sin(last), 0, cos(last)) * 18.0


## A piece of every beaten titan on a plinth. Follows from the ledger, so it needs no save of its own.
func raise_trophies(beaten: Array[StringName]) -> void:
	if NetManager.is_dedicated():
		return
	for id: StringName in beaten:
		if _content.has_node("Trophy_%s" % id) or not TROPHIES.has(id):
			continue
		var stand: Node3D = Node3D.new()
		stand.name = "Trophy_%s" % id
		var plinth: MeshInstance3D = Fx.mesh(Fx.tube(0.75, 0.7, 0.6), Fx.stone(Color(0.46, 0.44, 0.42)))
		plinth.position.y = 0.35
		stand.add_child(plinth)
		var trophy: Node3D = Identity.model(AssetResolver.get_path_for_role("generated." + TROPHIES[id]), Vector3.ONE, Color(0.7, 0.6, 0.4))
		trophy.position.y = 0.7
		stand.add_child(trophy)
		_content.add_child(stand)
		stand.position = get_trophy_spot(id)
		stand.rotation.y = atan2(stand.position.x, stand.position.z)


## A mounted heroic helm beside the village trophy ring, facing the square. Client-only art.
func _mount_helmet_trophy(root: Node3D, pieces: Array) -> void:
	if NetManager.is_dedicated():
		return
	var local: Vector3 = _village_helmet_spot(pieces)
	var world: Vector3 = root.to_global(local)
	local.y = get_terrain_height_at(world) - root.global_position.y
	var stand: Node3D = Node3D.new()
	stand.name = "HelmetTrophy"
	stand.position = local
	stand.rotation.y = atan2(-local.x, -local.z)
	root.add_child(stand)
	var stone: StandardMaterial3D = Fx.matte(Color(0.44, 0.42, 0.4), 0.78)
	var wood: StandardMaterial3D = Fx.matte(Color(0.3, 0.2, 0.12), 0.8)
	var steel: StandardMaterial3D = Fx.matte(Color(0.58, 0.62, 0.68), 0.68)
	var trim: StandardMaterial3D = Fx.matte(Color(0.62, 0.46, 0.2), 0.7)
	var dark: StandardMaterial3D = Fx.matte(Color(0.07, 0.07, 0.08), 0.85)
	var light: StandardMaterial3D = Fx.glow(Color(0.45, 0.85, 1.0), 1.2, 0.9)
	var base: MeshInstance3D = Fx.mesh(Fx.tube(0.85, 0.55, 0.72), stone)
	base.position.y = 0.275
	stand.add_child(base)
	var plaque: MeshInstance3D = Fx.mesh(Fx.box(Vector3(1.5, 1.75, 0.14)), wood)
	plaque.position = Vector3(0.0, 1.45, 0.0)
	stand.add_child(plaque)
	for bar: Array in [[Vector3(1.58, 0.1, 0.18), Vector3(0.0, 2.36, 0.0)], [Vector3(1.58, 0.1, 0.18), Vector3(0.0, 0.54, 0.0)], [Vector3(0.1, 1.75, 0.18), Vector3(-0.74, 1.45, 0.0)], [Vector3(0.1, 1.75, 0.18), Vector3(0.74, 1.45, 0.0)]]:
		var trim_bar: MeshInstance3D = Fx.mesh(Fx.box(bar[0]), trim)
		trim_bar.position = bar[1]
		stand.add_child(trim_bar)
	var dome: MeshInstance3D = Fx.mesh(Fx.ball(0.42), steel)
	dome.position = Vector3(0.0, 1.85, 0.26)
	dome.scale = Vector3(1.0, 1.05, 0.9)
	stand.add_child(dome)
	var face: MeshInstance3D = Fx.mesh(Fx.box(Vector3(0.72, 0.5, 0.26)), steel)
	face.position = Vector3(0.0, 1.58, 0.3)
	stand.add_child(face)
	for side: float in [-1.0, 1.0]:
		var cheek: MeshInstance3D = Fx.mesh(Fx.box(Vector3(0.14, 0.46, 0.34)), steel)
		cheek.position = Vector3(side * 0.4, 1.52, 0.26)
		stand.add_child(cheek)
	var brow: MeshInstance3D = Fx.mesh(Fx.box(Vector3(0.66, 0.22, 0.08)), dark)
	brow.position = Vector3(0.0, 1.64, 0.4)
	stand.add_child(brow)
	var visor: MeshInstance3D = Fx.mesh(Fx.box(Vector3(0.54, 0.1, 0.06)), light)
	visor.position = Vector3(0.0, 1.64, 0.44)
	visor.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	stand.add_child(visor)
	var jaw: MeshInstance3D = Fx.mesh(Fx.box(Vector3(0.5, 0.18, 0.3)), steel)
	jaw.position = Vector3(0.0, 1.32, 0.28)
	stand.add_child(jaw)
	var crest: MeshInstance3D = Fx.mesh(Fx.box(Vector3(0.1, 0.24, 0.78)), trim)
	crest.position = Vector3(0.0, 2.28, 0.14)
	stand.add_child(crest)


func _village_helmet_spot(pieces: Array) -> Vector3:
	for ring: int in 5:
		for step_no: int in 9:
			var angle: float = (step_no - 4) * 0.09
			var at: Vector3 = Vector3(sin(angle), 0.0, cos(angle)) * (18.0 - ring * 2.0)
			if pieces.all(func(p: Dictionary) -> bool: return Vector2(float(p["x"]) - at.x, float(p["z"]) - at.z).length() > maxf(float(IslandPlan.assets()[p["asset"]]["size"][0]), float(IslandPlan.assets()[p["asset"]]["size"][2])) * 0.55 + 2.0):
				return at
	return Vector3(0.0, 0.0, 16.0)


## Client-only damp mud beside the village edge and roads, plus shallow flats along the shoreline.
func _build_ground_patches() -> void:
	if NetManager.is_dedicated() or _plan == null:
		return
	var disc: ArrayMesh = _patch_disc_mesh(18)
	var mud_mat: StandardMaterial3D = StandardMaterial3D.new()
	mud_mat.albedo_color = Color(0.19, 0.14, 0.09)
	mud_mat.roughness = 0.72
	mud_mat.metallic_specular = 0.18
	mud_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	mud_mat.vertex_color_use_as_albedo = true
	var water_mat: StandardMaterial3D = StandardMaterial3D.new()
	water_mat.albedo_color = Color(0.24, 0.6, 0.64, 0.36)
	water_mat.roughness = 0.16
	water_mat.metallic_specular = 0.2
	water_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	water_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	water_mat.vertex_color_use_as_albedo = true
	_add_patch_holder("MudPatches", disc, mud_mat, _mud_patch_spots())
	_add_patch_holder("ShallowWaterPatches", disc, water_mat, _shallow_patch_spots())


func _patch_disc_mesh(segments: int) -> ArrayMesh:
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i: int in segments:
		var a0: float = TAU * float(i) / float(segments)
		var a1: float = TAU * float(i + 1) / float(segments)
		var p0: Vector3 = Vector3(cos(a0), 0.0, sin(a0))
		var p1: Vector3 = Vector3(cos(a1), 0.0, sin(a1))
		st.set_normal(Vector3.UP)
		st.set_color(Color(1.0, 1.0, 1.0, 1.0))
		st.add_vertex(Vector3.ZERO)
		st.set_normal(Vector3.UP)
		st.set_color(Color(0.6, 0.6, 0.6, 0.0))
		st.add_vertex(p1)
		st.set_color(Color(0.6, 0.6, 0.6, 0.0))
		st.add_vertex(p0)
	return st.commit()


func _add_patch_holder(node_name: String, shape: Mesh, material: Material, spots: Array[Transform3D]) -> void:
	if spots.is_empty():
		return
	var mm: MultiMesh = MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = shape
	mm.instance_count = spots.size()
	for i: int in spots.size():
		mm.set_instance_transform(i, spots[i])
	var holder: MultiMeshInstance3D = MultiMeshInstance3D.new()
	holder.name = node_name
	holder.multimesh = mm
	holder.material_override = material
	holder.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_content.add_child(holder)


func _mud_patch_spots() -> Array[Transform3D]:
	var out: Array[Transform3D] = []
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash([_seed, "mud_patches"])
	var angle_offset: float = rng.randf() * TAU
	for attempt: int in 40:
		if out.size() >= 6:
			break
		var angle: float = angle_offset + float(attempt) * TAU / 9.0 + rng.randf_range(-0.16, 0.16)
		var r: float = rng.randf_range(64.0, 84.0)
		_try_add_patch(out, Vector3(cos(angle) * r, 0.0, sin(angle) * r), rng, Vector2(1.4, 2.8), false)
	if _plan != null and not _plan.roads.is_empty():
		for attempt: int in 40:
			if out.size() >= 10:
				break
			var road: PackedVector3Array = _plan.roads[rng.randi_range(0, _plan.roads.size() - 1)]
			if road.size() < 2:
				continue
			var seg: int = rng.randi_range(0, road.size() - 2)
			var a: Vector3 = road[seg]
			var b: Vector3 = road[seg + 1]
			var at: Vector3 = a.lerp(b, rng.randf())
			var along: Vector2 = Vector2(b.x - a.x, b.z - a.z)
			if along.length() > 0.01:
				var side: Vector2 = Vector2(-along.y, along.x).normalized() * (rng.randf_range(6.5, 12.0) * (1.0 if attempt % 2 == 0 else -1.0))
				at.x += side.x
				at.z += side.y
			_try_add_patch(out, at, rng, Vector2(1.2, 2.4), false)
	return out


func _shallow_patch_spots() -> Array[Transform3D]:
	var out: Array[Transform3D] = []
	if _plan == null:
		return out
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash([_seed, "shallow_patches"])
	var base_angle: float = rng.randf() * TAU
	for i: int in 8:
		var angle: float = base_angle + float(i) * TAU / 8.0 + rng.randf_range(-0.18, 0.18)
		var dir: Vector3 = Vector3(cos(angle), 0.0, sin(angle))
		var near: float = _plan.radius * 0.55
		var far: float = _plan.radius * 1.08
		var prev_h: float = _plan.height_at(dir.x * near, dir.z * near)
		var dist: float = near
		while dist < far and prev_h <= WATER_Y + 0.5:
			dist += 5.0
			prev_h = _plan.height_at(dir.x * dist, dir.z * dist)
		var placed: bool = false
		while dist < far and not placed:
			var next: float = dist + 5.0
			var h: float = _plan.height_at(dir.x * next, dir.z * next)
			if h <= WATER_Y + 0.5:
				var blend: float = clampf((prev_h - (WATER_Y + 0.15)) / maxf(prev_h - h, 0.001), 0.0, 1.0)
				var seat: float = dist + (next - dist) * blend
				placed = _try_add_patch(out, Vector3(dir.x * seat, 0.0, dir.z * seat), rng, Vector2(2.2, 4.8), true)
			dist = next
			prev_h = h
	return out


func _try_add_patch(out: Array[Transform3D], at: Vector3, rng: RandomNumberGenerator, radius_range: Vector2, water: bool) -> bool:
	var h: float = _plan.height_at(at.x, at.z)
	if water:
		if h < WATER_Y - 0.4 or h > WATER_Y + 0.4:
			return false
	elif h < WATER_Y + 0.6:
		return false
	var rx: float = rng.randf_range(radius_range.x, radius_range.y)
	var rz: float = rng.randf_range(radius_range.x, radius_range.y)
	var reach: float = maxf(rx, rz)
	var yaw: float = rng.randf() * TAU
	var h1: float = _plan.height_at(at.x + reach, at.z)
	var h2: float = _plan.height_at(at.x - reach, at.z)
	var h3: float = _plan.height_at(at.x, at.z + reach)
	var h4: float = _plan.height_at(at.x, at.z - reach)
	var hi: float = maxf(maxf(h1, h2), maxf(h3, h4))
	var lo: float = minf(minf(h1, h2), minf(h3, h4))
	if water:
		if hi > WATER_Y + 1.4 or lo < WATER_Y - 1.8:
			return false
	elif hi - h > 0.45 or h - lo > 0.45:
		return false
	var y: float = (WATER_Y + 0.035) if water else (h + 0.035)
	out.append(Transform3D(Basis(Vector3.UP, yaw).scaled(Vector3(rx, 1.0, rz)), Vector3(at.x, y, at.z)))
	return true


## Host: after a boss falls the crews also clear up what was knocked down.
func rebuild_ruins() -> void:
	for node: Node in get_tree().get_nodes_in_group("built_structure"):
		if node is StructureController and _content != null and _content.is_ancestor_of(node):
			(node as StructureController).rebuild()


func _light_post(post: Node3D, height: float) -> void:
	var lamp: OmniLight3D = OmniLight3D.new()
	lamp.position.y = height * 0.86
	lamp.light_color = Color(1.0, 0.72, 0.4)
	lamp.omni_range = 11.0
	lamp.light_energy = 0.0
	lamp.visible = false
	lamp.distance_fade_enabled = true
	lamp.distance_fade_begin = 70.0
	lamp.distance_fade_length = 20.0
	post.add_child(lamp)
	_lamps.append(lamp)


func _tend_lamps(delta: float) -> void:
	_lamp_clock -= delta
	if _lamp_clock > 0.0 or _lamps.is_empty():
		return
	_lamp_clock = 1.0
	var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
	var dark: float = DayClock.night(DayClock.hour(director.get_elapsed_s())) if director != null else 0.0
	for lamp: OmniLight3D in _lamps:
		lamp.visible = dark > 0.03
		lamp.light_energy = dark * GameConfig.num("sky.lantern_energy", 2.2)


## The runway lies along the field's own z axis; hangar, tower and stores stand beside it.
const AIRFIELD_PIECES: Array[Array] = [
	["airfield_hangar_frame", -21.0, 14.0, 90.0], ["airfield_control_tower", -24.0, -12.0, 90.0], ["airfield_windsock", 14.0, 27.0, 0.0],
	["airfield_repair_crane", -14.0, 24.0, 40.0], ["airfield_tool_cart", -13.0, 6.0, 20.0], ["airfield_fuel_drums", -20.0, 1.0, 0.0],
	["plane_prop_engine", -18.0, 22.0, 0.0], ["plane_ramp", -9.0, 20.0, 0.0], ["plane_seat", -17.0, 26.0, 0.0],
	["plane_wing_brace", -15.0, 28.0, 0.0], ["plane_cockpit_frame", -21.0, 26.0, 0.0], ["plane_cargo_straps", -12.0, 26.0, 0.0],
]


## Addendum 2F: multiplies home-village dwarf life around square, smithy, market & airfield road.
func _populate_extra_village_dwarves(root: Node3D) -> void:
	var roles: Array[String] = ["dwarf_smith", "dwarf_miner", "dwarf_guard", "dwarf_merchant", "dwarf_alchemist", "dwarf_elder"]
	var spots: Array[Vector3] = [
		Vector3(-18.0, 0.2, 16.0), Vector3(18.0, 0.2, 16.0), Vector3(-26.0, 0.2, -10.0), Vector3(26.0, 0.2, -10.0),
		Vector3(-12.0, 0.2, 28.0), Vector3(12.0, 0.2, 28.0), Vector3(0.0, 0.2, 34.0), Vector3(-32.0, 0.2, 8.0),
		Vector3(32.0, 0.2, 8.0), Vector3(-20.0, 0.2, -24.0), Vector3(20.0, 0.2, -24.0), Vector3(0.0, 0.2, -30.0),
	]
	for i: int in spots.size():
		var d: DwarfAlly = DwarfAlly.new()
		d.name = "VillageDwarfExtra_%d" % i
		root.add_child(d)
		var world_spot: Vector3 = root.to_global(spots[i])
		world_spot.y = get_terrain_height_at(world_spot) + 0.15
		d.setup(roles[i % roles.size()], world_spot)


func _build_airfield(site: Dictionary) -> Node3D:
	var root: Node3D = Node3D.new()
	root.name = site["name"]
	_content.add_child(root)
	root.position = site["pos"]
	root.rotation.y = float(site["yaw"])
	# Addendum 2G: real paved runway strip, threshold bars, center dashes, hangar apron, and tower cab light.
	var runway_mat: StandardMaterial3D = Fx.matte(Color(0.22, 0.23, 0.25), 0.86)
	var strip: MeshInstance3D = Fx.mesh(Fx.box(Vector3(16.0, 0.12, 88.0)), runway_mat)
	strip.position = Vector3(0.0, 0.02, 0.0)
	root.add_child(strip)
	var apron: MeshInstance3D = Fx.mesh(Fx.box(Vector3(22.0, 0.12, 28.0)), Fx.matte(Color(0.28, 0.28, 0.29), 0.84))
	apron.position = Vector3(-18.0, 0.02, 14.0)
	root.add_child(apron)
	var paint_mat: StandardMaterial3D = Fx.matte(Color(0.88, 0.86, 0.78), 0.8)
	for end_z: float in [-40.0, 40.0]:
		for bar_i: int in 4:
			var bx: float = -5.4 + bar_i * 3.6
			var tbar: MeshInstance3D = Fx.mesh(Fx.box(Vector3(1.5, 0.04, 5.2)), paint_mat)
			tbar.position = Vector3(bx, 0.09, end_z)
			tbar.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			root.add_child(tbar)
	for dash_i: int in 10:
		var dash: MeshInstance3D = Fx.mesh(Fx.box(Vector3(0.65, 0.04, 4.4)), paint_mat)
		dash.position = Vector3(0.0, 0.09, -31.5 + dash_i * 7.0)
		dash.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		root.add_child(dash)
	if not NetManager.is_dedicated():
		var tower_lamp: OmniLight3D = OmniLight3D.new()
		tower_lamp.light_color = Color(1.0, 0.74, 0.34)
		tower_lamp.light_energy = 4.0
		tower_lamp.omni_range = 24.0
		tower_lamp.position = Vector3(-24.0, 9.5, -12.0)
		root.add_child(tower_lamp)
	var pieces: Array[Array] = AIRFIELD_PIECES.duplicate()
	for i: int in 9:
		pieces.append(["runway_strip_marker", 0.0, -32.0 + i * 8.0, 0.0])
	for i: int in 10:
		for side: float in [-8.4, 8.4]:
			pieces.append(["runway_edge_light", side, -38.0 + i * 8.4, 0.0])
	for i: int in pieces.size():
		var prop: Node3D = Dressing.make_prop(pieces[i][0], i < AIRFIELD_PIECES.size())
		if prop == null:
			continue
		prop.name = "%s_%d" % [pieces[i][0], i]
		prop.position = Vector3(pieces[i][1], 0.0, pieces[i][2])
		prop.rotation.y = deg_to_rad(pieces[i][3])
		root.add_child(prop)
	var plane: DwarfPlane = DwarfPlane.new()
	plane.name = "Plane"
	root.add_child(plane)
	plane.setup(root.global_transform)
	# Expanded dwarf ground crew tending the runway, apron and plane.
	var crew_roles: Array[String] = ["dwarf_smith", "dwarf_miner", "dwarf_guard", "dwarf_merchant"]
	var crew_spots: Array[Vector3] = [Vector3(-9.5, 0.2, 14.0), Vector3(-9.5, 0.2, 19.0), Vector3(-16.0, 0.2, 6.0), Vector3(-18.0, 0.2, -10.0)]
	for i: int in crew_roles.size():
		var hand: DwarfAlly = DwarfAlly.new()
		hand.name = "Ground_Crew_%d" % i
		root.add_child(hand)
		hand.setup(crew_roles[i], root.to_global(crew_spots[i]))
	return root


func _build_lair(site: Dictionary) -> Node3D:
	var id: StringName = StringName(str(site["type"]))
	var skulls: int = int(site["skulls"])
	var title: String = Roster.boss_kits()[Roster.boss_index(id)].display_name
	var lair: Node3D = _prop(["lair_easy", "lair_hard", "lair_deadly"][clampi(skulls, 1, 3) - 1])
	lair.name = site["name"]
	lair.position = site["pos"]
	lair.add_to_group("boss_lairs")
	lair.set_meta("boss_id", id)
	lair.set_meta("boss_name", title)
	lair.set_meta("skulls", skulls)
	_content.add_child(lair)
	_lairs.append({"id": id, "name": title, "skulls": skulls, "pos": site["pos"], "node": lair})
	return lair


func _build_hazards() -> void:
	for b: int in 4:
		var spot: Vector3 = _off_field(_spot_in(b, 9000 + b, 12.0))
		if spot == Vector3.INF:
			continue
		# Ground-level landmark ruin only (Addendum 2D: clear sky — no 420 m stray sky columns).
		var beacon: Node3D = Identity.model("res://assets/models/custom/skyline_beacon_monolith_lod0.glb", Vector3(3, 13, 3), BEACON[b])
		beacon.scale = Vector3.ONE * 2.2
		beacon.position = spot - Vector3.UP
		_content.add_child(beacon)
	for i: int in 7:
		_zone(1, 9100 + i, "steam", 7.0, 70.0, Color(0.95, 0.95, 1.0))
	for i: int in 7:
		_zone(2, 9200 + i, "ley_stream", 9.0, 46.0, Color(0.45, 0.75, 1.0))
	for i: int in 10:
		_zone(1 if i % 2 == 0 else 3, 9300 + i, "magma_vent", 6.0, 6.0, Color(1.0, 0.4, 0.1))
	for cluster: int in 10:
		var center: Vector3 = _off_field(_spot_in(2, 9400 + cluster, 16.0))
		if center == Vector3.INF:
			continue
		var rng: RandomNumberGenerator = RandomNumberGenerator.new()
		rng.seed = hash([_seed, cluster, "crystals"])
		for i: int in 4:
			var at: Vector3 = center + Vector3(rng.randf_range(-11, 11), 0, rng.randf_range(-11, 11))
			at.y = get_terrain_height_at(at)
			var crystal: VolatileCrystal = VolatileCrystal.new()
			crystal.setup(cluster * 4 + i, rng.randf_range(1.0, 2.1))
			crystal.position = at
			_content.add_child(crystal)


func _zone(ring: int, salt: int, kind: String, radius: float, height: float, color: Color) -> void:
	var at: Vector3 = _off_field(_spot_in(ring, salt, radius + 6.0))
	if at == Vector3.INF:
		return
	var zone: WorldZone = WorldZone.new()
	zone.setup_column(kind, radius, height, color)
	zone.position = at
	_content.add_child(zone)

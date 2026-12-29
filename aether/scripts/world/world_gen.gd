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
		if site["kind"] in ["village", "settlement"] and Vector2(at.x - site["pos"].x, at.z - site["pos"].z).length() < float(site["r"]) + 12.0:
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
	_grass = null
	_carpet = null
	_ground = null
	_plan = null
	_pois.clear()
	_poi_biomes.clear()
	_poi_kinds.clear()
	_lairs.clear()
	_decor_holders.clear()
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
	_build_terrain()
	_build_water()
	for site: Dictionary in _plan.sites:
		_build_site(site)
	for biome: int in range(1, 5):
		Dressing.dress_region(_content, biome, _seed, Callable(self, "_dress_spot"))
	_build_scatter()
	_build_hazards()
	apply_quality()


func get_biome_at(world_pos: Vector3) -> int:
	if Vector2(world_pos.x, world_pos.z).length() < GameConfig.num("world.compound_plateau_radius_m", 45.0) or _plan == null:
		return GameTypes.BiomeType.COMPOUND_PLATEAU
	return _plan.biome_at(world_pos.x, world_pos.z)


## Height of the terrain surface, on the same triangles as the mesh. 0 before generation.
func get_terrain_height_at(world_pos: Vector3) -> float:
	return _plan.height_at(world_pos.x, world_pos.z) if _plan != null else 0.0


func is_in_water(world_pos: Vector3) -> bool:
	return _generated and world_pos.y < WATER_Y


## Deterministic dry positions inside a biome.
func get_spawn_points(biome: int, count: int) -> Array[Vector3]:
	var out: Array[Vector3] = []
	for i: int in count:
		var spot: Vector3 = _spot_in(biome - 1, hash([biome, i, "spawn"]), 14.0)
		if spot != Vector3.INF:
			out.append(spot)
	return out


## A dry place in the middle of a biome, off the roads and `clear` metres from every site. Each place has its own
## dice, so one rounding difference between two machines can never shift all the others.
func _spot_in(ring: int, salt: int, clear: float) -> Vector3:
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
		if _plan.sites.all(func(s: Dictionary) -> bool: return Vector2(p.x - s["pos"].x, p.z - s["pos"].z).length() > float(s["r"]) + clear):
			return p
	return Vector3.INF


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


func _process(_delta: float) -> void:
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
		var spot: Transform3D = Transform3D(Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3.ONE * rng.randf_range(scale_range.x, scale_range.y)), p)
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
		"outpost":
			Dressing.dress_site(node, "outpost", [], 13.0, dress_seed, dress_ground)
		"lair":
			Dressing.dress_site(node, "lair", [], float(site["r"]), dress_seed, dress_ground)
	node.add_to_group("island_site")


func _ground_at(at: Vector3) -> float:
	return _plan.height_at(at.x, at.z) if _plan != null else 0.0


## A dry place away from sites and roads, for Dressing.dress_region.
func _dress_spot(biome: int, salt: int, clearance: float) -> Vector3:
	return _spot_in(clampi(biome - 1, 0, 3), salt, clearance)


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
		var id: String = piece["asset"]
		var entry: Dictionary = IslandPlan.assets()[id]
		var at: Vector3 = Vector3(float(piece["x"]), 0.0, float(piece["z"]))
		var node: Node3D
		match str(entry["kind"]):
			"structure":
				var size: Array = entry["size"]
				var house: StructureController = StructureController.new()
				house.setup(id, "intact", clampf(260.0 + float(size[0]) * float(size[2]) * 9.0, STRUCTURE_HP.x, STRUCTURE_HP.y), hash([_seed, site["name"], i]) & 0x7fffffff)
				house.set_meta("reach", clampf(minf(size[0], size[2]) * 0.5, 0.5, 5.0))
				node = house
			"dwarf":
				node = DwarfAlly.new()
			_:
				node = _prop(id)
		node.name = "%s_%d" % [id, i]
		node.set_meta("asset", id)
		node.position = at
		node.rotation.y = deg_to_rad(float(piece["yaw"]))
		root.add_child(node)
		if node is DwarfAlly:
			(node as DwarfAlly).setup(id, root.to_global(at + Vector3.UP * 0.2))
		else:
			node.add_to_group("island_site")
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
		var spot: Vector3 = _spot_in(b, 9000 + b, 12.0)
		if spot == Vector3.INF:
			continue
		var beacon: Node3D = Identity.model("res://assets/models/custom/skyline_beacon_monolith_lod0.glb", Vector3(3, 13, 3), BEACON[b])
		beacon.scale = Vector3.ONE * 2.6
		beacon.position = spot - Vector3.UP
		_content.add_child(beacon)
		var column: MeshInstance3D = Fx.mesh(Fx.tube(1.2, 420.0), Fx.glow(BEACON[b], 2.0, 0.22))
		column.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		column.position = spot + Vector3.UP * 236.0
		_content.add_child(column)
	for i: int in 7:
		_zone(1, 9100 + i, "steam", 7.0, 70.0, Color(0.95, 0.95, 1.0))
	for i: int in 7:
		_zone(2, 9200 + i, "ley_stream", 9.0, 46.0, Color(0.45, 0.75, 1.0))
	for i: int in 10:
		_zone(1 if i % 2 == 0 else 3, 9300 + i, "magma_vent", 6.0, 6.0, Color(1.0, 0.4, 0.1))
	for cluster: int in 10:
		var center: Vector3 = _spot_in(2, 9400 + cluster, 16.0)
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
	var at: Vector3 = _spot_in(ring, salt, radius + 6.0)
	if at == Vector3.INF:
		return
	var zone: WorldZone = WorldZone.new()
	zone.setup_column(kind, radius, height, color)
	zone.position = at
	_content.add_child(zone)

class_name WorldGenerator
extends Node3D

## Seeded island: a flat compound plateau inside four concentric biome rings. Same seed, same island on every peer.

const HALF_EXTENT_M: float = 800.0
const PLATEAU_FLAT_M: float = 48.0
const PLATEAU_BLEND_M: float = 74.0
const WATER_Y: float = -2.0
const POI_FLATTEN_M: float = 26.0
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
var _heights: PackedFloat32Array = PackedFloat32Array()
var _rings: Array[Vector2] = []
var _radius: float = 750.0
var _pois: Array[Vector3] = []
var _poi_biomes: Array[int] = []
var _poi_kinds: Array[String] = []
var _lairs: Array[Dictionary] = []
var _decor_holders: Array[MultiMeshInstance3D] = []
var _rolling: FastNoiseLite
var _detail: FastNoiseLite
var _carve: FastNoiseLite
var _warp: FastNoiseLite
var _content: Node3D
var _grass: ShaderMaterial
var _carpet: MultiMesh
var _ground: ShaderMaterial


func _ready() -> void:
	add_to_group("world_generator")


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
	_heights = PackedFloat32Array()
	_pois.clear()
	_poi_biomes.clear()
	_poi_kinds.clear()
	_lairs.clear()
	_decor_holders.clear()
	if _content != null:
		remove_child(_content)
		_content.queue_free()
		_content = null


func generate(world_seed: int, _active_mutators: Array[int] = []) -> void:
	clear_world()
	_seed = world_seed
	_load_rings()
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = world_seed
	_rolling = _noise(rng, 0.0055, 3)
	_detail = _noise(rng, 0.02, 2)
	_carve = _noise(rng, 0.0068, 2)
	_warp = _noise(rng, 0.004, 2)
	_content = Node3D.new()
	_content.name = "Island"
	add_child(_content)
	_place_pois(rng)
	_build_heights()
	_flatten_pois()
	_generated = true
	_build_terrain()
	_build_water()
	_build_home_village()
	_build_outposts(rng)
	_build_lairs(rng)
	_build_water_props(rng)
	for i: int in _pois.size():
		PoiBuilder.build(_content, _pois[i], _poi_kinds[i], _poi_biomes[i] - 1, rng)
	_build_scatter(rng)
	_build_hazards(rng)
	apply_quality()


func get_biome_at(world_pos: Vector3) -> int:
	var r: float = Vector2(world_pos.x, world_pos.z).length()
	if r < GameConfig.num("world.compound_plateau_radius_m", 45.0):
		return GameTypes.BiomeType.COMPOUND_PLATEAU
	if _rings.is_empty():
		_load_rings()
	var warped: float = _warped(world_pos.x, world_pos.z, r)
	for i: int in _rings.size():
		if warped < _rings[i].y:
			return GameTypes.BiomeType.SUNLIT_WILDS + i
	return GameTypes.BiomeType.ASH_RIFT


## Height of the terrain surface, on the same triangles as the mesh. 0 before generation.
func get_terrain_height_at(world_pos: Vector3) -> float:
	if _heights.is_empty():
		return 0.0
	var gx: float = clampf((world_pos.x + HALF_EXTENT_M) / _step, 0.0, _res - 1.001)
	var gz: float = clampf((world_pos.z + HALF_EXTENT_M) / _step, 0.0, _res - 1.001)
	var ix: int = int(gx)
	var iz: int = int(gz)
	var fx: float = gx - ix
	var fz: float = gz - iz
	var at: int = iz * _res + ix
	var h10: float = _heights[at + 1]
	var h01: float = _heights[at + _res]
	if fx + fz <= 1.0:
		var h00: float = _heights[at]
		return h00 + (h10 - h00) * fx + (h01 - h00) * fz
	var h11: float = _heights[at + _res + 1]
	return h11 + (h01 - h11) * (1.0 - fx) + (h10 - h11) * (1.0 - fz)


func is_in_water(world_pos: Vector3) -> bool:
	return _generated and world_pos.y < WATER_Y


## Deterministic dry positions inside a biome ring.
func get_spawn_points(biome: int, count: int) -> Array[Vector3]:
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = _seed ^ (biome * 7919)
	var out: Array[Vector3] = []
	for i: int in count * 8:
		if out.size() >= count:
			break
		var p: Vector3 = _random_in_ring(rng, biome - 1, 20.0)
		if p.y > WATER_Y + 0.5:
			out.append(p)
	return out


# --- Height field --------------------------------------------------------------------------------

func _load_rings() -> void:
	_rings.clear()
	for ring: Dictionary in GameConfig.list("world.biome_rings"):
		_rings.append(Vector2(float(ring["inner_radius_m"]), float(ring["outer_radius_m"])))
	_radius = GameConfig.num("world.island_radius_m", 750.0)
	_res = int(GameConfig.num("world.terrain_resolution", 257.0))
	_step = HALF_EXTENT_M * 2.0 / (_res - 1)


func _noise(rng: RandomNumberGenerator, frequency: float, octaves: int) -> FastNoiseLite:
	var n: FastNoiseLite = FastNoiseLite.new()
	n.seed = rng.randi() & 0x7fffffff
	n.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	n.frequency = frequency
	n.fractal_octaves = octaves
	return n


func _warped(x: float, z: float, r: float) -> float:
	return r + (_warp.get_noise_2d(x, z) * 30.0 if _warp != null else 0.0)


func _raw_height(x: float, z: float) -> float:
	var r: float = sqrt(x * x + z * z)
	if r <= PLATEAU_FLAT_M:
		return 0.0
	var roll: float = _rolling.get_noise_2d(x, z)
	var fine: float = _detail.get_noise_2d(x, z)
	var cut: float = _carve.get_noise_2d(x, z)
	var wr: float = _warped(x, z, r)
	var h: float = 5.0 + roll * 18.0 + fine * 3.0
	var t: float = smoothstep(_rings[1].x - 28.0, _rings[1].x + 28.0, wr)
	if t > 0.0:
		var walls: float = 30.0 + roll * 26.0 + fine * 3.0
		h = lerpf(h, lerpf(3.0, walls, smoothstep(0.03, 0.16, absf(cut))), t)
	t = smoothstep(_rings[2].x - 28.0, _rings[2].x + 28.0, wr)
	if t > 0.0:
		h = lerpf(h, 44.0 + roll * 16.0 + fine * 2.0 + smoothstep(0.1, 0.24, cut) * 30.0, t)
	t = smoothstep(_rings[3].x - 28.0, _rings[3].x + 28.0, wr)
	if t > 0.0:
		h = lerpf(h, 22.0 + absf(roll) * 70.0 + fine * 6.0 - smoothstep(0.2, 0.35, cut) * 22.0, t)
	h *= smoothstep(PLATEAU_FLAT_M, PLATEAU_BLEND_M, r)
	h = lerpf(h, -16.0, smoothstep(_radius - 25.0, _radius + 25.0, r))
	return minf(h, GameConfig.num("world.max_elevation_m", 95.0)) if h > 90.0 else h


func _build_heights() -> void:
	_heights.resize(_res * _res)
	var at: int = 0
	for iz: int in _res:
		var z: float = iz * _step - HALF_EXTENT_M
		for ix: int in _res:
			_heights[at] = _raw_height(ix * _step - HALF_EXTENT_M, z)
			at += 1


func _flatten_pois() -> void:
	var reach: int = int(ceilf(POI_FLATTEN_M / _step))
	for p: int in _pois.size():
		var poi: Vector3 = _pois[p]
		var cx: int = int((poi.x + HALF_EXTENT_M) / _step)
		var cz: int = int((poi.z + HALF_EXTENT_M) / _step)
		for iz: int in range(maxi(0, cz - reach), mini(_res, cz + reach + 2)):
			for ix: int in range(maxi(0, cx - reach), mini(_res, cx + reach + 2)):
				var d: float = Vector2(ix * _step - HALF_EXTENT_M - poi.x, iz * _step - HALF_EXTENT_M - poi.z).length()
				var at: int = iz * _res + ix
				_heights[at] = lerpf(poi.y, _heights[at], smoothstep(15.0, POI_FLATTEN_M, d))


func _place_pois(rng: RandomNumberGenerator) -> void:
	var per_biome: int = int(GameConfig.num("world.poi_count_per_biome", 4.0))
	for b: int in _rings.size():
		var phase: float = rng.randf() * TAU
		for i: int in per_biome:
			var angle: float = phase + (i + rng.randf_range(-0.25, 0.25)) * TAU / per_biome
			var inner: float = maxf(_rings[b].x, 110.0) + 35.0
			var r: float = rng.randf_range(inner, _rings[b].y - 35.0)
			var x: float = cos(angle) * r
			var z: float = sin(angle) * r
			_pois.append(Vector3(x, maxf(_raw_height(x, z), 2.0), z))
			_poi_biomes.append(GameTypes.BiomeType.SUNLIT_WILDS + b)
			_poi_kinds.append(PoiBuilder.KINDS[0] if i == 0 else PoiBuilder.KINDS[1 + (b + i) % (PoiBuilder.KINDS.size() - 1)])


func _random_in_ring(rng: RandomNumberGenerator, ring: int, margin: float) -> Vector3:
	var angle: float = rng.randf() * TAU
	var inner: float = maxf(_rings[ring].x, 80.0) + margin
	var r: float = sqrt(rng.randf_range(inner * inner, pow(_rings[ring].y - margin, 2.0)))
	var p: Vector3 = Vector3(cos(angle) * r, 0, sin(angle) * r)
	p.y = get_terrain_height_at(p)
	return p


# --- Meshes --------------------------------------------------------------------------------------

func _build_terrain() -> void:
	var count: int = _res * _res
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
			var h: float = _heights[at]
			verts[at] = Vector3(x, h, z)
			var dx: float = _heights[at - 1 if ix > 0 else at] - _heights[at + 1 if ix < last else at]
			var dz: float = _heights[at - _res if iz > 0 else at] - _heights[at + _res if iz < last else at]
			var n: Vector3 = Vector3(dx, _step * 2.0, dz).normalized()
			normals[at] = n
			colors[at] = _ground_color(x, z, h, n.y)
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


func _ground_color(x: float, z: float, h: float, up: float) -> Color:
	var r: float = sqrt(x * x + z * z)
	var wr: float = _warped(x, z, r)
	var flat: Color = GROUND[0]
	var steep: Color = CLIFF[0]
	for i: int in range(1, _rings.size()):
		var t: float = smoothstep(_rings[i].x - 24.0, _rings[i].x + 24.0, wr)
		flat = flat.lerp(GROUND[i], t)
		steep = steep.lerp(CLIFF[i], t)
	var c: Color = steep.lerp(flat, smoothstep(0.72, 0.9, up))
	if h < 0.5 and r > PLATEAU_BLEND_M:
		c = c.lerp(Color(0.62, 0.55, 0.38), smoothstep(0.5, -1.5, h) * 0.8)
	c = (c * (0.92 + 0.22 * _detail.get_noise_2d(x * 3.0, z * 3.0))).srgb_to_linear()
	c.a = smoothstep(_rings[3].x - 24.0, _rings[3].x + 24.0, wr)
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
	var heights: Image = Image.create_from_data(_res, _res, false, Image.FORMAT_RF, _heights.to_byte_array())
	var turf: Image = Image.create(_res, _res, false, Image.FORMAT_RGBA8)
	var density: Array[float] = [1.0, 0.3, 0.55, 0.0]
	var last: int = _heights.size() - 1
	var at: int = 0
	for iz: int in _res:
		var z: float = iz * _step - HALF_EXTENT_M
		for ix: int in _res:
			var x: float = ix * _step - HALF_EXTENT_M
			var r: float = sqrt(x * x + z * z)
			var wr: float = _warped(x, z, r)
			var d: float = density[0]
			for i: int in range(1, _rings.size()):
				d = lerpf(d, density[i], smoothstep(_rings[i].x - 24.0, _rings[i].x + 24.0, wr))
			d *= smoothstep(50.0, 60.0, r) * (0.55 + 0.6 * clampf(_detail.get_noise_2d(x * 1.6, z * 1.6) + 0.5, 0.0, 1.0))
			var slope: Vector2 = Vector2(_heights[mini(at + 1, last)] - _heights[at], _heights[mini(at + _res, last)] - _heights[at]) / _step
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
	return out


func _build_scatter(rng: RandomNumberGenerator) -> void:
	for b: int in _rings.size():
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
			_chunk(rng, b, b * 100 + i, trees[i], [96, 44, 40, 40][b] / trees.size() + 6, Vector2(0.9, 1.7), Vector3(0.8, 5.0, 0.8), false)
		for i: int in rocks.size():
			_chunk(rng, b, b * 100 + 40 + i, rocks[i], 22, Vector2(0.9, 2.6), Vector3(2.3, 1.7, 2.3), false)
		var pillar: CylinderMesh = Fx.tube(1.1, 11.0, 0.95)
		pillar.radial_segments = 6
		pillar.material = Fx.stone(CLIFF[b].darkened(0.1), 0.6 if b == 0 else 0.0, Vector2(9.0, 1.3))
		_chunk(rng, b, b * 100 + 80, pillar, 14, Vector2(0.8, 1.35), Vector3(1.8, 11.0, 1.8), true)
		for shape: Mesh in decor:
			_decorate(rng, b, shape, 110)


func _scatter_transform(rng: RandomNumberGenerator, ring: int, scale_range: Vector2) -> Transform3D:
	for attempt: int in 12:
		var p: Vector3 = _random_in_ring(rng, ring, 6.0)
		var clear: bool = p.y > WATER_Y + 1.2
		for poi: Vector3 in _pois:
			clear = clear and Vector2(p.x - poi.x, p.z - poi.z).length() > 20.0
		if clear:
			var s: float = rng.randf_range(scale_range.x, scale_range.y)
			return Transform3D(Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3.ONE * s), p)
	return Transform3D(Basis.IDENTITY.scaled(Vector3.ONE * 0.01), Vector3(0, -60, 0))


## Scattered seats sorted into square cells, so the renderer can skip what is off screen and thin out what is far.
func _cells(rng: RandomNumberGenerator, ring: int, count: int, scale_range: Vector2, cell: float) -> Array[Array]:
	var cells: Dictionary = {}
	for i: int in count:
		var spot: Transform3D = _scatter_transform(rng, ring, scale_range)
		var key: Vector2i = Vector2i((Vector2(spot.origin.x, spot.origin.z) / cell).floor())
		if not cells.has(key):
			cells[key] = []
		(cells[key] as Array).append(spot)
	var out: Array[Array] = []
	out.assign(cells.values())
	return out


func _chunk(rng: RandomNumberGenerator, ring: int, chunk_id: int, shape: Mesh, count: int, scale_range: Vector2, collider: Vector3, domino: bool) -> void:
	var index: int = 0
	for cell: Array in _cells(rng, ring, count, scale_range, PROP_CELL_M):
		var spots: Array[Transform3D] = []
		spots.assign(cell)
		var scatter: DestructibleScatter = DestructibleScatter.new()
		_content.add_child(scatter)
		scatter.build(chunk_id * 100 + index, shape, spots, collider, domino)
		index += 1


func _decorate(rng: RandomNumberGenerator, ring: int, shape: Mesh, count: int) -> void:
	for cell: Array in _cells(rng, ring, count, Vector2(0.8, 1.6), DECOR_CELL_M):
		var mm: MultiMesh = MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.mesh = shape
		mm.instance_count = cell.size()
		for i: int in cell.size():
			mm.set_instance_transform(i, cell[i])
		var holder: MultiMeshInstance3D = MultiMeshInstance3D.new()
		holder.multimesh = mm
		holder.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		holder.visibility_range_end = DECOR_REACH_M * Quality.scatter_distance_scale()
		_content.add_child(holder)
		_decor_holders.append(holder)


# --- Pass 8: Dwarf village, outposts, lairs & water props ----------------------------------------

func _build_home_village() -> void:
	var village_root: Node3D = Node3D.new()
	village_root.name = "DwarfHomeVillage"
	_content.add_child(village_root)
	# Place destructible/repairable dwarf village buildings around the home plateau rim.
	var buildings: Array[Array] = [
		["house_01", Vector3(-24.0, 0.0, -18.0), 0.4],
		["house_cottage_small", Vector3(24.0, 0.0, -16.0), -0.5],
		["forge", Vector3(-22.0, 0.0, 18.0), 2.4],
		["elder_hall", Vector3(22.0, 0.0, 18.0), -2.2],
	]
	for i: int in buildings.size():
		var spec: Array = buildings[i]
		var ctrl: StructureController = StructureController.new()
		ctrl.name = "Village_%s_%d" % [str(spec[0]), i]
		ctrl.setup(str(spec[0]), "intact", 900.0, 100 + i)
		ctrl.position = spec[1]
		ctrl.rotation.y = float(spec[2])
		village_root.add_child(ctrl)
	# Spawn 6 allied dwarves in the home village.
	var dwarf_specs: Array[Array] = [
		["dwarf_elder", Vector3(16.0, 0.2, 14.0)],
		["dwarf_miner", Vector3(-16.0, 0.2, -12.0)],
		["dwarf_smith", Vector3(-17.0, 0.2, 13.0)],
		["dwarf_guard", Vector3(0.0, 0.2, -26.0)],
		["dwarf_farmer", Vector3(18.0, 0.2, -11.0)],
		["dwarf_matron", Vector3(-10.0, 0.2, 20.0)],
	]
	for i: int in dwarf_specs.size():
		var ds: Array = dwarf_specs[i]
		var npc: DwarfAlly = DwarfAlly.new()
		npc.name = "Home_%s" % str(ds[0])
		village_root.add_child(npc)
		npc.setup(str(ds[0]), ds[1])


func _build_outposts(rng: RandomNumberGenerator) -> void:
	var outpost_specs: Array[Array] = [
		["outpost_wilds", "outpost_watchpost", 0, 175.0],
		["outpost_canyons", "outpost_supply_depot", 1, 330.0],
		["outpost_highlands", "outpost_signal_post", 2, 510.0],
	]
	for i: int in outpost_specs.size():
		var spec: Array = outpost_specs[i]
		var angle: float = rng.randf_range(0.0, TAU)
		var pos: Vector3 = Vector3(cos(angle), 0.0, sin(angle)) * float(spec[3])
		pos.y = maxf(get_terrain_height_at(pos), WATER_Y + 2.0)
		var ctrl: OutpostController = OutpostController.new()
		ctrl.name = str(spec[0])
		_content.add_child(ctrl)
		ctrl.setup(str(spec[0]), str(spec[1]), pos)


func _build_lairs(rng: RandomNumberGenerator) -> void:
	# Skull order from CODE_PASSES.md: 1 Hive-Lord (lair_easy), 2 Rift-Archon (lair_hard), 3 Colossus (lair_deadly).
	var lair_specs: Array[Array] = [
		[&"HIVE_LORD", "Hive-Lord", 1, "world_objects.lair_easy", 235.0],
		[&"RIFT_ARCHON", "Rift-Archon", 2, "world_objects.lair_hard", 455.0],
		[&"ASHEN_COLOSSUS", "Ashen Colossus", 3, "world_objects.lair_deadly", 645.0],
	]
	var base_ang: float = rng.randf() * TAU
	for i: int in lair_specs.size():
		var spec: Array = lair_specs[i]
		var ang: float = base_ang + i * (TAU / 3.0) + rng.randf_range(-0.25, 0.25)
		var pos: Vector3 = Vector3(cos(ang), 0.0, sin(ang)) * float(spec[4])
		pos.y = maxf(get_terrain_height_at(pos), 2.5)
		var path: String = AssetResolver.get_path_for_role(str(spec[3]))
		var lair_node: Node3D = Identity.model(path, Vector3(18.0, 10.0, 18.0), BEACON[mini(i + 1, 3)])
		lair_node.name = "Lair_%s" % String(spec[0])
		lair_node.position = pos
		lair_node.rotation.y = atan2(-pos.x, -pos.z)
		lair_node.add_to_group("boss_lairs")
		lair_node.set_meta("boss_id", spec[0])
		lair_node.set_meta("boss_name", str(spec[1]))
		lair_node.set_meta("skulls", int(spec[2]))
		_content.add_child(lair_node)
		_lairs.append({"id": spec[0], "name": str(spec[1]), "skulls": int(spec[2]), "pos": pos, "node": lair_node})


func _build_water_props(rng: RandomNumberGenerator) -> void:
	var keys: Array[String] = ["dock_ruin", "shipwreck_boat", "sea_stack_cluster", "tide_lantern_buoy", "sunken_obelisk", "drowned_statue_head", "lily_reed_cluster"]
	for i: int in keys.size():
		var path: String = AssetResolver.get_path_for_role("water_props." + keys[i])
		if path.is_empty() or not ResourceLoader.exists(path):
			continue
		var ang: float = (float(i) + rng.randf_range(-0.2, 0.2)) * TAU / float(keys.size())
		var radius: float = _radius + rng.randf_range(12.0, 42.0)
		var prop: Node3D = Identity.model(path, Vector3(5.0, 4.0, 5.0), Color(0.3, 0.45, 0.5))
		prop.name = "Water_%s" % keys[i]
		prop.position = Vector3(cos(ang) * radius, WATER_Y, sin(ang) * radius)
		prop.rotation.y = ang + PI
		_content.add_child(prop)


func _build_hazards(rng: RandomNumberGenerator) -> void:
	for b: int in _rings.size():
		var spot: Vector3 = _random_in_ring(rng, b, 60.0)
		var beacon: Node3D = Identity.model("res://assets/models/custom/skyline_beacon_monolith_lod0.glb", Vector3(3, 13, 3), BEACON[b])
		beacon.scale = Vector3.ONE * 2.6
		beacon.position = spot - Vector3.UP
		_content.add_child(beacon)
		var column: MeshInstance3D = Fx.mesh(Fx.tube(1.2, 420.0), Fx.glow(BEACON[b], 2.0, 0.22))
		column.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		column.position = spot + Vector3.UP * 236.0
		_content.add_child(column)
	for i: int in 7:
		_zone(rng, 1, "steam", 7.0, 70.0, Color(0.95, 0.95, 1.0))
	for i: int in 7:
		_zone(rng, 2, "ley_stream", 9.0, 46.0, Color(0.45, 0.75, 1.0))
	for i: int in 10:
		_zone(rng, 1 if i % 2 == 0 else 3, "magma_vent", 6.0, 6.0, Color(1.0, 0.4, 0.1))
	var index: int = 0
	for cluster: int in 10:
		var center: Vector3 = _random_in_ring(rng, 2, 30.0)
		for i: int in 4:
			var at: Vector3 = center + Vector3(rng.randf_range(-11, 11), 0, rng.randf_range(-11, 11))
			at.y = get_terrain_height_at(at)
			var crystal: VolatileCrystal = VolatileCrystal.new()
			crystal.setup(index, rng.randf_range(1.0, 2.1))
			crystal.position = at
			_content.add_child(crystal)
			index += 1


func _zone(rng: RandomNumberGenerator, ring: int, kind: String, radius: float, height: float, color: Color) -> void:
	var zone: WorldZone = WorldZone.new()
	zone.setup_column(kind, radius, height, color)
	zone.position = _random_in_ring(rng, ring, 30.0)
	_content.add_child(zone)

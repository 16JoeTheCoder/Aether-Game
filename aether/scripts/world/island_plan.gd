class_name IslandPlan
extends RefCounted

## One island: biome regions, every site and the roads to them. The host makes it from a random seed and sends it to
## everyone else, so clients build exactly the host's island and never work out a position themselves.
## Order: regions -> ground -> sites -> flat ground under sites -> roads. Same plan, same height field.

## Raise this when the same seed would give a different island. A saved run keeps the version it was made with; from_dict
## still builds every version since OLDEST exactly as it was.
const VERSION: int = 3
const OLDEST: int = 1
const AIRFIELD_R: float = 40.0

const HALF_EXTENT_M: float = 800.0
const WATER_Y: float = -2.0
const VILLAGE_FLAT_M: float = 52.0
const VILLAGE_BLEND_M: float = 86.0
## Flat ground reaches this far past a site's radius: a bit more than one terrain cell.
const APRON_M: float = 9.0
const SITE_BLEND_M: float = 24.0
const SITE_GAP_M: float = 40.0
const MAJOR_GAP_M: float = 115.0
const LAIR_GAP_M: float = 185.0
const ROAD_HALF_M: float = 7.0
const ROAD_BLEND_M: float = 22.0
const ROAD_GRADE: float = 0.38
const WALK_GRADE: float = 0.95
const TRIES: int = 8
const TEMPLATES_PATH: String = "res://data/settlement_templates.json"
const ASSETS_PATH: String = "res://data/site_assets.json"
## Land assets with no site of their own, and why.
const NOT_PLACED: Dictionary = {
	"village_dwarf": "an old village baked into one model; the home village templates replace it",
	"rift_moon": "the moon is drawn by the sky itself, three times as large",
	"moon_eclipse": "as above; the blood moon tints the same disc",
	"waypoint_light_pillar": "the marker a player drops from the map",
}
const POI_PER_BIOME: int = 4

static var _data: Dictionary = {}

var version: int = VERSION
var seed: int = 0
## Which try gave a sound island. Part of the noise, so it travels with the plan.
var salt: int = 0
## What kind of island this is: outline, bays and lakes, relief, how the biomes share it. See _pick_shape().
var shape: Dictionary = {}
## x, z = centre, y = biome (GameTypes.BiomeType).
var regions: Array[Vector3] = []
## {name, kind, type, pos, yaw, r, biome} and per kind: skulls, layout.
var sites: Array[Dictionary] = []
var roads: Array[PackedVector3Array] = []
## Trenches under bridges: [centre, direction of the road].
var cuts: Array[Array] = []

var res: int = 257
var step: float = 6.25
var radius: float = 750.0
var heights: PackedFloat32Array = PackedFloat32Array()
## Share of each biome per vertex: r wilds, g canyons, b highlands, a rift.
var weights: PackedColorArray = PackedColorArray()
## 1 on a road, 0 away from it.
var paved: PackedFloat32Array = PackedFloat32Array()
## 1 where a site keeps its level ground, whatever road passes.
var _held: PackedByteArray = PackedByteArray()

var _rolling: FastNoiseLite
var _detail: FastNoiseLite
var _carve: FastNoiseLite
var _warp: FastNoiseLite


# --- Making and sending --------------------------------------------------------------------------

## Host only: tries until every rule in problems() holds.
static func make(world_seed: int) -> IslandPlan:
	var plan: IslandPlan
	for attempt: int in TRIES:
		plan = IslandPlan.new()
		plan.seed = world_seed
		plan.salt = attempt
		if plan._draw() and plan.problems().is_empty():
			return plan
	push_warning("IslandPlan: seed %d gave no sound island: %s" % [world_seed, "; ".join(plan.problems())])
	return plan


func to_dict() -> Dictionary:
	return {"version": version, "seed": seed, "salt": salt, "shape": shape, "regions": regions, "sites": sites, "roads": roads, "cuts": cuts}


static func from_dict(d: Dictionary) -> IslandPlan:
	var plan: IslandPlan = IslandPlan.new()
	plan.version = int(d.get("version", OLDEST))
	plan.seed = int(d["seed"])
	plan.salt = int(d["salt"])
	plan.shape = d["shape"]
	plan.regions.assign(d["regions"])
	plan.sites.assign(d["sites"])
	plan.roads.assign(d["roads"])
	plan.cuts.assign(d["cuts"])
	plan._prepare()
	plan._raise_ground()
	if plan.count("airfield") == 0:
		plan._add_airfield()
	plan._level_sites()
	for road: PackedVector3Array in plan.roads:
		plan._pave(road)
	plan._dig_cuts()
	return plan


static func _load_data(path: String, key: String) -> Variant:
	if not _data.has(path):
		_data[path] = JSON.parse_string(FileAccess.get_file_as_string(path))
	return (_data[path] as Dictionary)[key]


static func templates() -> Array:
	return _load_data(TEMPLATES_PATH, "themes") as Array


## asset id -> {family, kind, scene, size, front, use, biomes}
static func assets() -> Dictionary:
	return _load_data(ASSETS_PATH, "assets") as Dictionary


static func theme(id: String) -> Dictionary:
	for entry: Dictionary in templates():
		if entry["id"] == id:
			return entry
	return {}


func _draw() -> bool:
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash([seed, salt, "layout"])
	_pick_shape(rng)
	_prepare()
	_pick_regions(rng)
	_raise_ground()
	if not _place_sites(rng):
		return false
	_level_sites()
	if not _lay_roads():
		return false
	_place_bridges(rng)
	_dig_cuts()
	_place_water(rng)
	return true


func _prepare() -> void:
	radius = GameConfig.num("world.island_radius_m", 750.0)
	res = int(GameConfig.num("world.terrain_resolution", 257.0))
	step = HALF_EXTENT_M * 2.0 / (res - 1)
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash([seed, salt, "noise"])
	var grain: float = shape["grain"]
	_rolling = _noise(rng, 0.0055 * grain, 3)
	_detail = _noise(rng, 0.02, 2)
	_carve = _noise(rng, 0.0068 * grain, 2)
	_warp = _noise(rng, 0.004, 2)


func _noise(rng: RandomNumberGenerator, frequency: float, octaves: int) -> FastNoiseLite:
	var n: FastNoiseLite = FastNoiseLite.new()
	n.seed = rng.randi() & 0x7fffffff
	n.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	n.frequency = frequency
	n.fractal_octaves = octaves
	return n


# --- Kind of island ------------------------------------------------------------------------------

## Every run is another kind of island: long or round, lobed, bitten by bays, holed by lakes, flat or towering, and
## with one biome that rules it. What never changes: the village in the middle on dry ground, and problems().
func _pick_shape(rng: RandomNumberGenerator) -> void:
	var bites: Array[Vector3] = []
	var bays: int = [0, 0, 1, 1, 2, 3][rng.randi() % 6]
	for i: int in bays:
		var angle: float = rng.randf() * TAU
		var size: float = rng.randf_range(130.0, 300.0)
		var off: float = maxf(rng.randf_range(520.0, 760.0), size + 190.0)
		bites.append(Vector3(cos(angle) * off, size, sin(angle) * off))
	var lakes: int = [0, 0, 1, 2, 3, 5][rng.randi() % 6]
	for i: int in lakes:
		var angle: float = rng.randf() * TAU
		var size: float = rng.randf_range(38.0, 85.0)
		var off: float = rng.randf_range(size + 170.0, 560.0)
		bites.append(Vector3(cos(angle) * off, size, sin(angle) * off))
	var share: Array[float] = []
	for i: int in 4:
		share.append(rng.randf_range(0.6, 1.2))
	var ruler: int = rng.randi() % 4
	share[ruler] += rng.randf_range(0.3, 1.6)
	shape = {
		"turn": rng.randf() * TAU, "stretch": rng.randf_range(0.66, 1.0), "lobes": rng.randi_range(2, 6), "lobe_depth": rng.randf_range(0.0, 0.24),
		"bays": bays, "lakes": lakes, "bites": bites,
		"relief": rng.randf_range(0.55, 1.5), "grain": rng.randf_range(0.7, 1.5), "coast": rng.randf_range(20.0, 75.0),
		"regions": rng.randi_range(9, 24), "mixing": rng.randf_range(0.12, 0.7), "border": rng.randf_range(45.0, 100.0), "share": share, "ruler": ruler,
	}


## One line for the map: "A long, mountainous island of crystal highlands with 2 lakes and a bay".
func describe() -> String:
	var form: String = "long" if shape["stretch"] < 0.78 else ("ragged" if shape["lobe_depth"] > 0.15 else "round")
	var relief: String = "flat" if shape["relief"] < 0.8 else ("mountainous" if shape["relief"] > 1.2 else "hilly")
	var land: String = ["sunlit wilds", "basalt canyons", "crystal highlands", "ash rifts"][shape["ruler"]]
	var water: PackedStringArray = PackedStringArray()
	if shape["lakes"] > 0:
		water.append("a lake" if shape["lakes"] == 1 else "%d lakes" % shape["lakes"])
	if shape["bays"] > 0:
		water.append("a bay" if shape["bays"] == 1 else "%d bays" % shape["bays"])
	return "A %s, %s island of %s%s" % [form, relief, land, " with " + " and ".join(water) if not water.is_empty() else ""]


## Distance from the middle as if the island were a plain disc: `radius` is the waterline whatever the outline.
func _shore(x: float, z: float) -> float:
	var p: Vector2 = Vector2(x, z).rotated(shape["turn"])
	p.y /= float(shape["stretch"])
	var depth: float = shape["lobe_depth"]
	var out: float = p.length() / (1.0 - depth * (0.5 + 0.5 * cos(p.angle() * int(shape["lobes"]))))
	for bite: Vector3 in shape["bites"]:
		out = maxf(out, radius + bite.y - Vector2(x - bite.x, z - bite.z).length())
	return out + _warp.get_noise_2d(x * 1.5, z * 1.5 + 5000.0) * float(shape["coast"])


# --- Biome regions -------------------------------------------------------------------------------

## Points spread over the island, each the heart of one region. Harsher biomes lie farther out on average, but every
## island mixes them differently. The village always stands in the wilds.
func _pick_regions(rng: RandomNumberGenerator) -> void:
	regions = [Vector3(0, GameTypes.BiomeType.SUNLIT_WILDS, 0)]
	var gap: float = 260.0
	while regions.size() < int(shape["regions"]) and gap > 60.0:
		for i: int in 40:
			var p: Vector2 = _in_disc(rng, 150.0, radius - 40.0)
			if regions.all(func(other: Vector3) -> bool: return Vector2(other.x, other.z).distance_to(p) > gap) and regions.size() < int(shape["regions"]):
				regions.append(Vector3(p.x, 0, p.y))
		gap -= 25.0
	var order: Array[Array] = []
	for i: int in range(1, regions.size()):
		order.append([Vector2(regions[i].x, regions[i].z).length() / radius + rng.randf_range(-1.0, 1.0) * float(shape["mixing"]), i])
	order.sort_custom(func(a: Array, b: Array) -> bool: return a[0] < b[0])
	# The ruler of this island gets the most regions, but every biome at least two.
	var share: Array = shape["share"]
	var sum: float = share[0] + share[1] + share[2] + share[3]
	var spare: int = order.size() - 8
	var rank: int = 0
	var owed: float = 0.0
	for b: int in 4:
		owed += 2.0 + spare * float(share[b]) / sum
		while rank < order.size() and (rank < roundi(owed) or b == 3):
			regions[order[rank][1]].y = GameTypes.BiomeType.SUNLIT_WILDS + b
			rank += 1


func _in_disc(rng: RandomNumberGenerator, inner: float, outer: float) -> Vector2:
	var angle: float = rng.randf() * TAU
	var r: float = sqrt(rng.randf_range(inner * inner, outer * outer))
	return Vector2(cos(angle) * r, sin(angle) * r)


## Share of the four biomes at one point: nearest region wins, with a soft border and a bent grid.
func _shares(x: float, z: float) -> Color:
	var px: float = x + _warp.get_noise_2d(x, z) * 70.0
	var pz: float = z + _warp.get_noise_2d(x + 3000.0, z) * 70.0
	var border: float = shape["border"]
	var near: float = INF
	var dist: PackedFloat32Array = PackedFloat32Array()
	for region: Vector3 in regions:
		var d: float = sqrt((region.x - px) * (region.x - px) + (region.z - pz) * (region.z - pz))
		dist.append(d)
		near = minf(near, d)
	var share: Color = Color(0, 0, 0, 0)
	var sum: float = 0.0
	for i: int in regions.size():
		var w: float = 1.0 - (dist[i] - near) / border
		if w > 0.0:
			w *= w
			share[int(regions[i].y) - 1] += w
			sum += w
	return share / sum


# --- Ground --------------------------------------------------------------------------------------

func at_index(ix: int, iz: int) -> Vector2:
	return Vector2(ix * step - HALF_EXTENT_M, iz * step - HALF_EXTENT_M)


func _raise_ground() -> void:
	weights.resize(res * res)
	paved.resize(res * res)
	paved.fill(0.0)
	heights.resize(res * res)
	# Shares on every second vertex, averaged in between: borders are far softer than that.
	for iz: int in range(0, res, 2):
		for ix: int in range(0, res, 2):
			weights[iz * res + ix] = _shares(ix * step - HALF_EXTENT_M, iz * step - HALF_EXTENT_M)
	for iz: int in range(0, res, 2):
		for ix: int in range(1, res, 2):
			weights[iz * res + ix] = (weights[iz * res + ix - 1] + weights[iz * res + ix + 1]) * 0.5
	for iz: int in range(1, res, 2):
		for ix: int in res:
			weights[iz * res + ix] = (weights[(iz - 1) * res + ix] + weights[(iz + 1) * res + ix]) * 0.5
	var at: int = 0
	for iz: int in res:
		var z: float = iz * step - HALF_EXTENT_M
		for ix: int in res:
			heights[at] = _raw_height(ix * step - HALF_EXTENT_M, z, weights[at])
			at += 1


func _village_flat_m() -> float:
	return 62.0 if version >= 3 else VILLAGE_FLAT_M


func _village_blend_m() -> float:
	return 96.0 if version >= 3 else VILLAGE_BLEND_M


func _raw_height(x: float, z: float, share: Color) -> float:
	var r: float = sqrt(x * x + z * z)
	var vflat: float = _village_flat_m()
	if r <= vflat:
		return 0.0
	var shore: float = _shore(x, z)
	if shore > radius + 25.0:
		return -16.0
	var roll: float = _rolling.get_noise_2d(x, z)
	var fine: float = _detail.get_noise_2d(x, z)
	var cut: float = _carve.get_noise_2d(x, z)
	var h: float = 0.0
	if share.r > 0.0:
		h += share.r * (7.0 + roll * 16.0 + fine * 3.0)
	if share.g > 0.0:
		h += share.g * lerpf(4.0, 28.0 + roll * 26.0 + fine * 3.0, smoothstep(0.03, 0.16, absf(cut)))
	if share.b > 0.0:
		h += share.b * (38.0 + roll * 16.0 + fine * 2.0 + smoothstep(0.1, 0.24, cut) * 26.0)
	if share.a > 0.0:
		h += share.a * (20.0 + absf(roll) * 60.0 + fine * 6.0 - smoothstep(0.2, 0.35, cut) * 20.0)
	h = (4.0 + (h - 4.0) * float(shape["relief"])) * smoothstep(vflat, _village_blend_m(), r)
	if h > 90.0:
		h = 90.0 + (h - 90.0) * 0.2
	return lerpf(h, -16.0, smoothstep(radius - 45.0, radius + 20.0, shore))


func height_at(x: float, z: float) -> float:
	if heights.is_empty():
		return 0.0
	var gx: float = clampf((x + HALF_EXTENT_M) / step, 0.0, res - 1.001)
	var gz: float = clampf((z + HALF_EXTENT_M) / step, 0.0, res - 1.001)
	var ix: int = int(gx)
	var iz: int = int(gz)
	var fx: float = gx - ix
	var fz: float = gz - iz
	var at: int = iz * res + ix
	var h10: float = heights[at + 1]
	var h01: float = heights[at + res]
	if fx + fz <= 1.0:
		var h00: float = heights[at]
		return h00 + (h10 - h00) * fx + (h01 - h00) * fz
	var h11: float = heights[at + res + 1]
	return h11 + (h01 - h11) * (1.0 - fx) + (h10 - h11) * (1.0 - fz)


func _nearest(x: float, z: float) -> int:
	return clampi(roundi((z + HALF_EXTENT_M) / step), 0, res - 1) * res + clampi(roundi((x + HALF_EXTENT_M) / step), 0, res - 1)


func share_at(x: float, z: float) -> Color:
	return weights[_nearest(x, z)] if not weights.is_empty() else Color(1, 0, 0, 0)


func road_at(x: float, z: float) -> float:
	return paved[_nearest(x, z)] if not paved.is_empty() else 0.0


func biome_at(x: float, z: float) -> int:
	var share: Color = share_at(x, z)
	var best: int = 0
	for i: int in range(1, 4):
		if share[i] > share[best]:
			best = i
	return GameTypes.BiomeType.SUNLIT_WILDS + best


## Calls `visit(index, distance)` for every vertex within `reach` of a point.
func _around(x: float, z: float, reach: float, visit: Callable) -> void:
	var span: int = int(ceilf(reach / step))
	var cx: int = roundi((x + HALF_EXTENT_M) / step)
	var cz: int = roundi((z + HALF_EXTENT_M) / step)
	for iz: int in range(maxi(0, cz - span), mini(res, cz + span + 1)):
		for ix: int in range(maxi(0, cx - span), mini(res, cx + span + 1)):
			var d: float = (at_index(ix, iz) - Vector2(x, z)).length()
			if d <= reach:
				visit.call(iz * res + ix, d)


func _level_sites() -> void:
	_held.resize(res * res)
	_held.fill(0)
	_around(0.0, 0.0, _village_flat_m(), func(at: int, _d: float) -> void: _held[at] = 1)
	for site: Dictionary in sites:
		if site["kind"] in ["village", "water", "bridge"]:
			continue
		var pos: Vector3 = site["pos"]
		var flat: float = float(site["r"]) + APRON_M
		_around(pos.x, pos.z, flat + SITE_BLEND_M, func(at: int, d: float) -> void:
			heights[at] = lerpf(pos.y, heights[at], smoothstep(flat, flat + SITE_BLEND_M, d))
			if d <= flat:
				_held[at] = 1)


# --- Sites ---------------------------------------------------------------------------------------

func _place_sites(rng: RandomNumberGenerator) -> bool:
	var home: Dictionary = theme("home_village")
	var vflat: float = _village_flat_m()
	sites = [{"name": "Village", "kind": "village", "type": "home_village", "pos": Vector3.ZERO, "yaw": 0.0, "r": vflat - APRON_M, "biome": GameTypes.BiomeType.SUNLIT_WILDS, "layout": rng.randi() % (home["layouts"] as Array).size()}]
	# Addendum 2G: place the airfield right in front of the home village on a level front runway axis!
	var field_site: Dictionary = _airfield()
	field_site["pos"] = Vector3(0.0, 0.0, 114.0)
	field_site["yaw"] = 0.0
	field_site["biome"] = GameTypes.BiomeType.SUNLIT_WILDS
	sites.append(field_site)
	var used: Dictionary = {}
	for entry: Dictionary in templates():
		for layout: Dictionary in entry["layouts"]:
			for piece: Dictionary in layout["pieces"]:
				used[piece["asset"]] = true
		if entry["id"] != "home_village":
			var spot: Dictionary = {"name": "Settlement_%s" % entry["id"], "kind": "settlement", "type": entry["id"], "r": float(entry["radius"]), "layout": rng.randi() % (entry["layouts"] as Array).size()}
			if not _find_spot(rng, spot, entry["biomes"], 170.0, 560.0):
				return false
	# The Colossus lies farthest out; every other lair by its skulls.
	for spec: Dictionary in GameConfig.list("world.lairs"):
		var skulls: int = int(spec["skulls"])
		var band: Vector2 = [Vector2(170, 360), Vector2(300, 540), Vector2(450, 670)][skulls - 1]
		var lair: Dictionary = {"name": "Lair_%s" % spec["boss"], "kind": "lair", "type": spec["boss"], "r": [20.0, 22.0, 28.0][skulls - 1], "skulls": skulls}
		if not _find_spot(rng, lair, spec.get("biomes", []), maxf(band.x, 540.0) if spec["boss"] == "ASHEN_COLOSSUS" else band.x, band.y):
			return false
	var posts: Array[Array] = [["outpost_watchpost", 160.0, 300.0], ["outpost_supply_depot", 280.0, 470.0], ["outpost_signal_post", 420.0, 640.0]]
	for i: int in posts.size():
		if not _find_spot(rng, {"name": "Outpost_%d" % (i + 1), "kind": "outpost", "type": posts[i][0], "r": 13.0}, [], posts[i][1], posts[i][2]):
			return false
	for biome: int in range(1, 5):
		for i: int in POI_PER_BIOME:
			var kind: String = PoiBuilder.KINDS[0] if i == 0 else PoiBuilder.KINDS[1 + (biome + i) % (PoiBuilder.KINDS.size() - 1)]
			if not _find_spot(rng, {"name": "Poi_%d_%d" % [biome, i], "kind": "poi", "type": kind, "r": 15.0}, [biome], 120.0, 690.0):
				return false
	# Every landmark once, and wild props that no settlement uses twice.
	var catalog: Dictionary = assets()
	for id: String in catalog:
		var entry: Dictionary = catalog[id]
		if used.has(id) or NOT_PLACED.has(id) or not entry["kind"] in ["landmark", "prop"] or id.begins_with("bridge_"):
			continue
		for copy: int in 1 if entry["kind"] == "landmark" else 2:
			var size: Array = entry["size"]
			var spot: Dictionary = {"name": "Land_%s_%d" % [id, copy], "kind": "landmark", "type": id, "r": clampf(Vector2(size[0], size[2]).length() * 0.5 + 1.0, 4.0, 18.0)}
			if not _find_spot(rng, spot, entry.get("biomes", []), 100.0, 690.0):
				return false
	return true


static func _airfield() -> Dictionary:
	return {"name": "Airfield", "kind": "airfield", "type": "airfield", "r": AIRFIELD_R}


## An island from before the airfield gets one near the village, on the most level free ground. Off the roads, which stay
## as they were; if the island is too crowded for that, it goes without.
func _add_airfield() -> void:
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash([seed, salt, "airfield"])
	var reach: float = AIRFIELD_R + APRON_M
	var best: float = INF
	var site: Dictionary = _airfield()
	for i: int in 900:
		var p: Vector2 = _in_disc(rng, 100.0, 210.0 if i < 600 else 330.0)
		var y: float = height_at(p.x, p.y)
		if y < 2.0 or (i >= 600 and best < INF):
			continue
		var free: bool = sites.all(func(s: Dictionary) -> bool: return Vector2(p.x - s["pos"].x, p.y - s["pos"].z).length() > reach + float(s["r"]) + APRON_M)
		for road: PackedVector3Array in roads:
			if not free:
				break
			for q: Vector3 in road:
				if Vector2(q.x - p.x, q.z - p.y).length() < reach + ROAD_HALF_M:
					free = false
					break
		if not free:
			continue
		var low: float = y
		var high: float = y
		for k: int in 16:
			var h: float = height_at(p.x + cos(k * TAU / 16.0) * reach, p.y + sin(k * TAU / 16.0) * reach)
			low = minf(low, h)
			high = maxf(high, h)
		if low > 0.5 and high - low < best:
			best = high - low
			site["pos"] = Vector3(p.x, clampf((low + high) * 0.5, 3.0, 46.0), p.y)
			site["biome"] = biome_at(p.x, p.y)
	if best < INF:
		site["yaw"] = rng.randf() * TAU
		sites.append(site)


## The flattest of a dozen allowed places. Gives up the biome first, then the distance.
func _find_spot(rng: RandomNumberGenerator, site: Dictionary, biomes: Array, inner: float, outer: float) -> bool:
	var r: float = site["r"]
	for relax: int in 3:
		var best: float = INF
		var found: int = 0
		for i: int in 260:
			var p: Vector2 = _in_disc(rng, inner if relax < 2 else 110.0, outer if relax < 2 else 690.0)
			var y: float = height_at(p.x, p.y)
			if y < 2.0 or not _is_free(p, site):
				continue
			var biome: int = biome_at(p.x, p.y)
			if relax == 0 and not biomes.is_empty() and not (biomes.has(biome) or biomes.has(float(biome))):
				continue
			var low: float = y
			var high: float = y
			var sum: float = y
			for k: int in 8:
				var h: float = height_at(p.x + cos(k * TAU / 8.0) * (r + APRON_M), p.y + sin(k * TAU / 8.0) * (r + APRON_M))
				low = minf(low, h)
				high = maxf(high, h)
				sum += h
			if low < 0.5:
				continue
			found += 1
			if high - low < best:
				best = high - low
				site["pos"] = Vector3(p.x, clampf(sum / 9.0, 3.0, 46.0), p.y)
				site["biome"] = biome
			if found >= 12:
				break
		if found > 0:
			# Lairs look at the village; the rest stands as it falls.
			site["yaw"] = atan2(-site["pos"].x, -site["pos"].z) if site["kind"] == "lair" else rng.randf() * TAU
			sites.append(site)
			return true
	return false


func _is_free(p: Vector2, site: Dictionary) -> bool:
	var major: bool = site["kind"] in ["lair", "settlement", "outpost"]
	for other: Dictionary in sites:
		var at: Vector3 = other["pos"]
		var gap: float = float(site["r"]) + float(other["r"]) + SITE_GAP_M
		if major and other["kind"] in ["lair", "settlement", "outpost"]:
			gap = maxf(gap, LAIR_GAP_M if site["kind"] == "lair" and other["kind"] == "lair" else MAJOR_GAP_M)
		if Vector2(at.x, at.z).distance_to(p) < gap:
			return false
	return true


## Along the shore, each just outside the waterline.
func _place_water(rng: RandomNumberGenerator) -> void:
	var ids: Array[String] = []
	for id: String in assets():
		if assets()[id]["kind"] == "water":
			ids.append(id)
	var phase: float = rng.randf() * TAU
	for i: int in ids.size() * 2:
		var id: String = ids[i % ids.size()]
		var angle: float = phase + (i + rng.randf_range(-0.25, 0.25)) * TAU / (ids.size() * 2)
		var way: Vector2 = Vector2(cos(angle), sin(angle))
		var r: float = HALF_EXTENT_M - 20.0
		while r > 150.0 and height_at(way.x * r, way.y * r) < WATER_Y - 1.0:
			r -= 4.0
		var size: Array = assets()[id]["size"]
		r += maxf(float(size[0]), float(size[2])) * 0.5
		sites.append({"name": "Water_%s_%d" % [id, i], "kind": "water", "type": id, "pos": Vector3(way.x * r, WATER_Y, way.y * r), "yaw": angle + PI, "r": 6.0, "biome": biome_at(way.x * r, way.y * r)})


# --- Roads ---------------------------------------------------------------------------------------

## A walkable road from every site to the village, or to the first road it meets.
func _lay_roads() -> bool:
	var grid: AStarGrid2D = AStarGrid2D.new()
	var side: int = (res + 1) / 2
	var cell: float = step * 2.0
	grid.region = Rect2i(0, 0, side, side)
	grid.diagonal_mode = AStarGrid2D.DIAGONAL_MODE_ALWAYS
	grid.update()
	# Uneven going, so a road over open ground winds instead of following the grid.
	var going: FastNoiseLite = FastNoiseLite.new()
	going.seed = salt
	going.frequency = 0.011
	for iz: int in side:
		for ix: int in side:
			var at: int = iz * 2 * res + ix * 2
			var h: float = heights[at]
			var climb: float = maxf(absf(h - heights[at + 2 if ix < side - 1 else at]), absf(h - heights[at + 2 * res if iz < side - 1 else at])) / cell
			grid.set_point_weight_scale(Vector2i(ix, iz), 25.0 if h < 1.0 else 2.0 + 5.0 * absf(going.get_noise_2d(ix * cell, iz * cell)) + 14.0 * maxf(0.0, climb - 0.2))
	var land: Array[Dictionary] = sites.filter(func(s: Dictionary) -> bool: return s["kind"] != "village")
	for site: Dictionary in sites:
		_mark_disc(grid, site, true)
	land.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return (a["pos"] as Vector3).length_squared() < (b["pos"] as Vector3).length_squared())
	_mark_disc(grid, sites[0], false)
	roads.clear()
	# Cell -> the road point in it: a new road ends exactly on the road it meets.
	var laid: Dictionary[Vector2i, Vector3] = {}
	for site: Dictionary in land:
		_mark_disc(grid, site, false)
		var from: Vector2i = _cell_of(site["pos"])
		var path: Array[Vector2i] = grid.get_id_path(from, Vector2i((side - 1) / 2, (side - 1) / 2))
		_mark_disc(grid, site, true)
		if path.size() < 2:
			return false
		var road: PackedVector3Array = PackedVector3Array()
		for id: Vector2i in path:
			var p: Vector2 = Vector2(id) * cell - Vector2.ONE * HALF_EXTENT_M
			road.append(Vector3(p.x, 0.0, p.y))
			if p.length() < VILLAGE_FLAT_M - 8.0:
				break
			var met: Vector3 = _road_near(laid, id) if road.size() > 3 else Vector3.INF
			if met != Vector3.INF:
				road.append(met)
				break
		for pass_no: int in 4:
			for i: int in range(1, road.size() - 1):
				road[i] = (road[i - 1] + road[i] * 2.0 + road[i + 1]) * 0.25
		for i: int in road.size():
			road[i].y = height_at(road[i].x, road[i].z)
		_grade(road, site)
		roads.append(road)
		_pave(road)
		for p: Vector3 in road:
			laid[_cell_of(p)] = p
			grid.set_point_weight_scale(_cell_of(p), 1.0)
	return true


static func _road_near(laid: Dictionary[Vector2i, Vector3], id: Vector2i) -> Vector3:
	for z: int in range(-1, 2):
		for x: int in range(-1, 2):
			if laid.has(id + Vector2i(x, z)):
				return laid[id + Vector2i(x, z)]
	return Vector3.INF


func _cell_of(p: Vector3) -> Vector2i:
	return Vector2i(((Vector2(p.x, p.z) + Vector2.ONE * HALF_EXTENT_M) / (step * 2.0)).round())


func _mark_disc(grid: AStarGrid2D, site: Dictionary, solid: bool) -> void:
	var cell: float = step * 2.0
	var middle: Vector2i = _cell_of(site["pos"])
	var span: int = int(ceilf((float(site["r"]) + APRON_M) / cell))
	for z: int in range(-span, span + 1):
		for x: int in range(-span, span + 1):
			if Vector2(x, z).length() * cell <= float(site["r"]) + APRON_M:
				var id: Vector2i = middle + Vector2i(x, z)
				if grid.is_in_boundsv(id):
					grid.set_point_solid(id, solid)


## Smooths the heights along a road and caps its slope. Both ends keep theirs.
func _grade(road: PackedVector3Array, site: Dictionary) -> void:
	var last: int = road.size() - 1
	var start: Vector3 = site["pos"]
	var held: int = 0
	for i: int in last:
		if Vector2(road[i].x - start.x, road[i].z - start.z).length() <= float(site["r"]) + APRON_M:
			road[i].y = start.y
			held = i
		else:
			road[i].y = maxf(road[i].y, 1.5)
	for pass_no: int in 6:
		for i: int in range(held + 1, last):
			road[i].y = (road[i - 1].y + road[i].y + road[i + 1].y) / 3.0
	for i: int in range(held + 1, last):
		var reach: float = ROAD_GRADE * Vector2(road[i].x - road[i - 1].x, road[i].z - road[i - 1].z).length()
		road[i].y = clampf(road[i].y, road[i - 1].y - reach, road[i - 1].y + reach)
	for i: int in range(last - 1, held, -1):
		var reach: float = ROAD_GRADE * Vector2(road[i].x - road[i + 1].x, road[i].z - road[i + 1].z).length()
		road[i].y = clampf(road[i].y, road[i + 1].y - reach, road[i + 1].y + reach)


## Presses one road into the ground. Sites and roads that are already there stay as they are.
func _pave(road: PackedVector3Array) -> void:
	var near: Dictionary = {}
	for i: int in road.size() - 1:
		var a: Vector2 = Vector2(road[i].x, road[i].z)
		var b: Vector2 = Vector2(road[i + 1].x, road[i + 1].z)
		var low_x: int = maxi(0, int((minf(a.x, b.x) - ROAD_BLEND_M + HALF_EXTENT_M) / step))
		var low_z: int = maxi(0, int((minf(a.y, b.y) - ROAD_BLEND_M + HALF_EXTENT_M) / step))
		for iz: int in range(low_z, mini(res, int((maxf(a.y, b.y) + ROAD_BLEND_M + HALF_EXTENT_M) / step) + 2)):
			for ix: int in range(low_x, mini(res, int((maxf(a.x, b.x) + ROAD_BLEND_M + HALF_EXTENT_M) / step) + 2)):
				var p: Vector2 = at_index(ix, iz)
				var along: float = clampf((p - a).dot(b - a) / maxf(0.01, (b - a).length_squared()), 0.0, 1.0)
				var d: float = p.distance_to(a.lerp(b, along))
				var at: int = iz * res + ix
				if d < ROAD_BLEND_M and (not near.has(at) or d < near[at].x):
					near[at] = Vector2(d, lerpf(road[i].y, road[i + 1].y, along))
	for at: int in near:
		if paved[at] < 1.0 and _held[at] == 0:
			var hit: Vector2 = near[at]
			heights[at] = lerpf(hit.y, heights[at], smoothstep(ROAD_HALF_M, ROAD_BLEND_M, hit.x))
	for at: int in near:
		if near[at].x <= ROAD_HALF_M:
			paved[at] = 1.0


## Both bridges stand on a straight, level piece of road, over a trench dug for them.
func _place_bridges(rng: RandomNumberGenerator) -> void:
	for id: String in assets():
		if not id.begins_with("bridge_"):
			continue
		var best: float = INF
		var spot: Vector3 = Vector3.INF
		var way: Vector3 = Vector3.FORWARD
		for road: PackedVector3Array in roads:
			for i: int in range(2, road.size() - 2):
				var p: Vector3 = road[i]
				var turn: float = (road[i + 2] - road[i]).normalized().distance_to((road[i] - road[i - 2]).normalized())
				var score: float = turn * 8.0 + absf(road[i + 2].y - road[i - 2].y) + rng.randf() * 1.5
				if score < best and p.y > 3.0 and Vector2(p.x, p.z).length() > 120.0 and _is_free(Vector2(p.x, p.z), {"kind": "bridge", "r": 0.0}):
					best = score
					spot = p
					way = ((road[i + 2] - road[i - 2]) * Vector3(1, 0, 1)).normalized()
		if spot != Vector3.INF:
			cuts.append([spot, way])
			sites.append({"name": "Land_%s" % id, "kind": "bridge", "type": id, "pos": spot, "yaw": atan2(way.x, way.z), "r": 14.0, "biome": biome_at(spot.x, spot.z)})


func _dig_cuts() -> void:
	for cut: Array in cuts:
		var middle: Vector3 = cut[0]
		var way: Vector2 = Vector2((cut[1] as Vector3).x, (cut[1] as Vector3).z)
		_around(middle.x, middle.z, 42.0, func(at: int, d: float) -> void:
			var off: Vector2 = at_index(at % res, at / res) - Vector2(middle.x, middle.z)
			var along: float = absf(off.dot(way))
			# Level under the bridge ends, then down between them.
			if d < 24.0:
				heights[at] = lerpf(middle.y, heights[at], smoothstep(18.0, 24.0, d))
			heights[at] -= 3.4 * (1.0 - smoothstep(3.0, 9.0, along)) * (1.0 - smoothstep(26.0, 42.0, d)))


# --- Rules every island must meet ----------------------------------------------------------------

func count(kind: String) -> int:
	return sites.filter(func(s: Dictionary) -> bool: return s["kind"] == kind).size()


## Empty when the island is sound. The host refuses an island that is not; tools/island_check runs this on 500 seeds.
func problems() -> PackedStringArray:
	var out: PackedStringArray = PackedStringArray()
	if count("lair") != GameConfig.list("world.lairs").size():
		out.append("%d lairs" % count("lair"))
	if count("settlement") != templates().size() - 1 or count("outpost") != 3 or count("poi") != POI_PER_BIOME * 4:
		out.append("missing settlements, outposts or places")
	if version >= 2 and count("airfield") != 1:
		out.append("no airfield")
	var names: Dictionary = {}
	var seen: PackedByteArray = _walkable()
	for i: int in sites.size():
		var site: Dictionary = sites[i]
		var pos: Vector3 = site["pos"]
		names[site["name"]] = true
		if site["kind"] in ["water", "bridge"]:
			continue
		if pos.y < 0.0 or Vector2(pos.x, pos.z).length() + float(site["r"]) > radius:
			out.append("%s lies in the sea" % site["name"])
		var rough: Array[float] = [0.0]
		_around(pos.x, pos.z, float(site["r"]), func(at: int, _d: float) -> void: rough[0] = maxf(rough[0], absf(heights[at] - pos.y)))
		if rough[0] > 0.05:
			out.append("%s is not flat (%.2f m)" % [site["name"], rough[0]])
		if seen[_nearest(pos.x, pos.z)] == 0:
			out.append("%s cannot be reached on foot" % site["name"])
		for k: int in i:
			var other: Dictionary = sites[k]
			if not other["kind"] in ["water", "bridge"] and (other["pos"] as Vector3).distance_to(pos) < float(other["r"]) + float(site["r"]):
				out.append("%s overlaps %s" % [site["name"], other["name"]])
	if names.size() != sites.size():
		out.append("two sites share a name")
	return out


## Every vertex a hero can walk to from the village: dry, and no step steeper than WALK_GRADE.
func _walkable() -> PackedByteArray:
	var seen: PackedByteArray = PackedByteArray()
	seen.resize(res * res)
	var queue: PackedInt32Array = PackedInt32Array([_nearest(0, 0)])
	seen[queue[0]] = 1
	var limit: float = WALK_GRADE * step
	var head: int = 0
	while head < queue.size():
		var at: int = queue[head]
		head += 1
		var h: float = heights[at]
		var ix: int = at % res
		if ix == 0 or ix == res - 1 or at < res or at >= res * (res - 1):
			continue
		for next: int in [at - 1, at + 1, at - res, at + res]:
			if seen[next] == 0 and heights[next] > WATER_Y + 0.8 and absf(heights[next] - h) <= limit:
				seen[next] = 1
				queue.append(next)
	return seen

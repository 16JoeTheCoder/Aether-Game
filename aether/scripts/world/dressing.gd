class_name Dressing
extends RefCounted

## Ambient dressing from the generated Open World prop library (aether/data/generated_assets.json).
## Deterministic from the island seed: every peer builds the same props, with no save or network state of its own.

const DATA_PATH: String = "res://data/generated_assets.json"
const SITE_ASSETS_PATH: String = "res://data/site_assets.json"
const LOD_REACH_M: float = 44.0
const FAR_REACH_M: float = 290.0
const OUTDOOR_FOLDERS: Array[String] = ["world_slots", "yard_street", "small_creatures", "village_life", "nursery", "story_props"]
## Analog-world or water-only pieces: skipped as land dressing.
const NOT_LAND: Array[String] = ["tram_car", "wind_turbine_relic", "rowboat", "raft_moored", "jetty_ladder", "fish_trap", "water_lily_lantern", "sluice_gate"]

const COMMON: Array[String] = ["bench", "campfire_ring", "milestone", "signpost", "woodpile", "water_trough", "hay_stack", "heather_bale", "street_lamp", "ribbon_pole", "prayer_flag_line", "flower_arch", "giant_mushroom", "crystal_spire", "wind_chime", "moon_bench", "scarecrow", "beehive"]
const FARM_PROPS: Array[String] = ["crop_beans", "crop_cabbage", "crop_squash", "crop_wheat", "sheaf_row", "plough", "wheelbarrow", "hay_cart", "hay_stack", "scarecrow", "beehive", "chicken_coop", "water_trough", "rain_barrel", "compost_heap", "chopping_block", "orchard_ladder", "fruit_crates", "flower_cart", "cold_frame", "rabbit_hutch", "dog_kennel", "washing_stones", "picnic_blanket", "pumpkin_patch"]
const MARKET_PROPS: Array[String] = ["awning_stall", "trade_tent", "bench", "street_lamp", "string_lanterns", "signpost", "fruit_crates", "flower_cart", "wheelbarrow", "loom", "dye_vat", "wool_rack", "herb_rack", "woodpile", "water_trough", "street_game_table", "bottle_tree", "moss_lamp", "census_noticeboard", "kite_string"]

const THEME_POOLS: Dictionary = {
	"home_village": ["awning_stall", "trade_tent", "bench", "campfire_ring", "street_lamp", "string_lanterns", "signpost", "woodpile", "water_trough", "hay_stack", "hay_cart", "heather_bale", "tool_rack", "pumpkin_patch", "chicken_coop", "beehive", "herb_rack", "picnic_blanket", "ribbon_pole", "moon_bench", "scarecrow", "flower_arch", "census_noticeboard", "midwife_satchel", "rocking_bassinet", "triplet_basket", "wooden_crib", "moss_lamp", "crop_beans", "crop_wheat", "wheelbarrow", "chopping_block", "rain_barrel", "fruit_crates", "crystal_spire", "giant_mushroom"],
	"village": ["awning_stall", "trade_tent", "bench", "campfire_ring", "street_lamp", "string_lanterns", "signpost", "woodpile", "water_trough", "tool_rack", "pumpkin_patch", "beehive", "moon_bench", "scarecrow", "moss_lamp", "chopping_block", "wheelbarrow"],
	"farmstead": FARM_PROPS + ["street_lamp", "signpost", "woodpile", "tool_rack", "bench"],
	"mining_camp": ["campfire_ring", "bench", "woodpile", "tool_rack", "stone_crane", "stone_sled", "cargo_crane", "signpost", "milestone", "water_trough", "street_lamp", "crystal_spire", "bottle_tree", "loom", "hazard"],
	"sanctuary": ["flower_arch", "moon_bench", "prayer_flag_line", "string_lanterns", "wind_chime", "chime_arch", "temple_altar", "hearth_shrine_marker", "crystal_spire", "giant_mushroom", "heather_bale", "herb_rack", "milestone", "campfire_ring", "painted_stones", "beehive", "bottle_tree"],
	"market_town": MARKET_PROPS + ["awning_stall", "trade_tent", "bench", "signpost", "woodpile", "moss_lamp"],
	"border_fort": ["campfire_ring", "bench", "woodpile", "tool_rack", "water_trough", "signpost", "milestone", "street_lamp", "ribbon_pole", "stone_sled", "scarecrow", "heather_bale", "hay_stack", "wind_chime"],
	"outpost": ["campfire_ring", "bench", "woodpile", "tool_rack", "water_trough", "signpost", "milestone", "street_lamp", "ribbon_pole", "stone_sled"],
	"lair": ["crystal_spire", "giant_mushroom", "milestone", "signpost", "campfire_ring", "ribbon_pole", "prayer_flag_line", "wind_chime", "painted_stones", "crystal_spire", "campfire_ring"],
	"elf_grove": ["flower_arch", "moon_bench", "wind_chime", "chime_arch", "prayer_flag_line", "giant_mushroom", "crystal_spire", "heather_bale", "herb_rack", "beehive", "bird_table", "bottle_tree", "campfire_ring", "milestone"],
	"orc_hold": ["campfire_ring", "bench", "woodpile", "tool_rack", "stone_crane", "stone_sled", "cargo_crane", "water_trough", "hay_stack", "scarecrow", "signpost", "bottle_tree", "street_lamp", "ribbon_pole"],
	"human_haven": ["awning_stall", "trade_tent", "bench", "campfire_ring", "street_lamp", "string_lanterns", "signpost", "woodpile", "water_trough", "hay_stack", "tool_rack", "pumpkin_patch", "chicken_coop", "beehive", "herb_rack", "picnic_blanket", "ribbon_pole", "moon_bench", "flower_arch", "moss_lamp", "wheelbarrow", "chopping_block", "census_noticeboard", "midwife_satchel", "rocking_bassinet", "triplet_basket", "wooden_crib"],
}

const SITE_CRITTERS: Dictionary = {
	"home_village": ["hen", "rooster", "cat_sitting", "cat_asleep", "songbird", "ducklings", "butterfly", "bee"],
	"farmstead": ["hen", "rooster", "cat_asleep", "ducklings", "frog", "bee"],
	"market_town": ["cat_sitting", "songbird", "butterfly", "hen"],
	"sanctuary": ["songbird", "butterfly", "frog", "cat_sitting"],
	"outpost": ["cat_sitting", "songbird", "butterfly"],
	"lair": ["cat_asleep", "frog", "bee"],
	"elf_grove": ["songbird", "butterfly", "frog", "cat_asleep", "ducklings"],
	"orc_hold": ["rooster", "hen", "cat_sitting"],
	"human_haven": ["hen", "rooster", "cat_sitting", "songbird", "ducklings"],
}

## Scenic props for wilderness cells, by biome (1 sunlit, 2 basalt, 3 crystal, 4 ash).
const REGION_POOLS: Array[Array] = [
	["campfire_ring", "picnic_blanket", "flower_arch", "beehive", "pumpkin_patch", "scarecrow", "milestone", "signpost", "giant_mushroom", "moon_bench", "crystal_spire", "heather_bale", "herb_rack", "kite_string", "painted_stones", "hay_stack", "chicken_coop", "rain_barrel", "beehive", "small_fire"],
	["campfire_ring", "milestone", "signpost", "stone_sled", "giant_mushroom", "crystal_spire", "painted_stones", "kite_string", "stone_crane", "cargo_crane", "bottle_tree", "wind_chime", "flower_arch", "heather_bale", "rabbit_hutch", "frog"],
	["crystal_spire", "giant_mushroom", "moon_bench", "wind_chime", "prayer_flag_line", "flower_arch", "milestone", "campfire_ring", "heather_bale", "chime_arch", "flywheel_breaker_intact", "harmonic_cable_anchor", "bottle_tree", "temple_altar"],
	["crystal_spire", "milestone", "signpost", "prayer_flag_line", "campfire_ring", "hearth_shrine_marker", "harmonic_cable_anchor", "temple_altar", "chime_arch", "giant_mushroom", "stone_crane", "stone_sled", "wind_chime"],
]
const REGION_CRITTERS: Array[Array] = [
	["bee", "butterfly", "songbird", "hen", "rooster", "frog", "cat_asleep"],
	["frog", "butterfly", "bee", "songbird", "cat_sitting"],
	["butterfly", "bee", "songbird", "frog", "cat_asleep"],
	["bee", "frog", "butterfly"],
]

static var _loaded: bool = false
static var _by_id: Dictionary = {}
static var _site_assets: Dictionary = {}


static func _load() -> void:
	if _loaded:
		return
	_loaded = true
	_by_id.clear()
	if FileAccess.file_exists(DATA_PATH):
		var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(DATA_PATH))
		if parsed is Dictionary:
			for entry: Variant in (parsed as Dictionary).get("assets", []):
				if entry is Dictionary:
					_by_id[str((entry as Dictionary).get("id", ""))] = entry
	if FileAccess.file_exists(SITE_ASSETS_PATH):
		var parsed_assets: Variant = JSON.parse_string(FileAccess.get_file_as_string(SITE_ASSETS_PATH))
		if parsed_assets is Dictionary:
			_site_assets = (parsed_assets as Dictionary).get("assets", {}) as Dictionary


static func has(id: String) -> bool:
	_load()
	return _eligible(id)


static func _eligible(id: String) -> bool:
	if id == "small_fire" or id == "hazard" or NOT_LAND.has(id):
		return false
	if not _by_id.has(id):
		return false
	var entry: Dictionary = _by_id[id] as Dictionary
	if not OUTDOOR_FOLDERS.has(str(entry.get("folder", ""))):
		return false
	return str(entry.get("place", "floor")) == "floor"


## Build one prop: LOD0 near, LOD1 far, shared Aether look, and an optional simple collision box.
static func make_prop(id: String, with_collision: bool = true) -> Node3D:
	_load()
	if not _eligible(id):
		return null
	var entry: Dictionary = _by_id[id] as Dictionary
	var lod0: String = str(entry.get("lod0", ""))
	if lod0.is_empty() or not ResourceLoader.exists(lod0):
		return null
	var size_m: Array = entry.get("size_m", [1.0, 1.0, 1.0])
	var size: Vector3 = Vector3(float(size_m[0]), float(size_m[1]), float(size_m[2]))
	var root: Node3D = Node3D.new()
	root.name = id
	root.set_meta("generated_prop", id)
	var near: Node3D = Identity.model(lod0, size, Color.WHITE)
	near.name = "LOD0"
	root.add_child(near)
	_set_lod_range(near, 0.0, LOD_REACH_M)
	var lod1: String = str(entry.get("lod1", ""))
	if not lod1.is_empty() and ResourceLoader.exists(lod1):
		var far: Node3D = Identity.model(lod1, size, Color.WHITE)
		far.name = "LOD1"
		root.add_child(far)
		_set_lod_range(far, LOD_REACH_M, FAR_REACH_M)
		_set_shadows(far, GeometryInstance3D.SHADOW_CASTING_SETTING_OFF)
	if with_collision and bool(entry.get("solid", false)) and maxf(size.x, maxf(size.y, size.z)) > 0.55:
		var body: StaticBody3D = StaticBody3D.new()
		body.name = "Body"
		body.collision_layer = 2
		body.collision_mask = 0
		body.add_child(Fx.box_collider(Vector3(maxf(size.x, 0.35) * 0.82, maxf(size.y, 0.35) * 0.88, maxf(size.z, 0.35) * 0.82), Vector3(0.0, size.y * 0.44, 0.0)))
		root.add_child(body)
	return root


static func _set_lod_range(root: Node3D, begin: float, end: float) -> void:
	for found: Node in root.find_children("*", "GeometryInstance3D", true, false) + ([root] if root is GeometryInstance3D else []):
		var gi: GeometryInstance3D = found as GeometryInstance3D
		gi.visibility_range_begin = begin
		gi.visibility_range_begin_margin = 0.0
		gi.visibility_range_end = end
		gi.visibility_range_end_margin = 0.0


static func _set_shadows(root: Node3D, mode: GeometryInstance3D.ShadowCastingSetting) -> void:
	for found: Node in root.find_children("*", "GeometryInstance3D", true, false):
		(found as GeometryInstance3D).cast_shadow = mode


static func _size_of(id: String, entry: Dictionary) -> float:
	var s: Array = entry.get("size_m", [1.0, 1.0, 1.0])
	return maxf(float(s[0]), float(s[2])) * 0.5


static func _blocked_for_layout(layout: Array) -> Array[Vector3]:
	_load()
	var out: Array[Vector3] = []
	for piece: Variant in layout:
		if not piece is Dictionary:
			continue
		var id: String = str((piece as Dictionary).get("asset", ""))
		var entry: Variant = _site_assets.get(id, null)
		if not entry is Dictionary:
			continue
		var size: Array = (entry as Dictionary).get("size", [2.0, 2.0, 2.0])
		var r: float = maxf(float(size[0]), float(size[2])) * 0.5 + 0.8
		out.append(Vector3(float((piece as Dictionary).get("x", 0.0)), float((piece as Dictionary).get("z", 0.0)), r))
	return out


## Places ambient props around one village, settlement, outpost or lair. Returns how many were added.
## `layout` is the layout's pieces array; `ground(x, z)` returns the terrain height in local root space.
static func dress_site(root: Node3D, theme_or_kind: String, layout: Array, radius: float, seed: int, ground: Callable) -> int:
	_load()
	if root == null or radius <= 0.0:
		return 0
	var key: String = theme_or_kind
	if not THEME_POOLS.has(key):
		key = "market_town"
	var pool: Array = THEME_POOLS[key] as Array
	var blocked: Array[Vector3] = _blocked_for_layout(layout)
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash([seed, key, "dressing"])
	var target: int = int(clampf(radius * 0.48, 7.0, 20.0)) if not key in ["lair", "outpost"] else 5
	var placed: Array[Vector3] = []   # x, z, radius
	var count: int = 0
	var attempts: int = 0
	while placed.size() < target and attempts < target * 18:
		attempts += 1
		var angle: float = rng.randf() * TAU
		var dist: float = sqrt(rng.randf()) * maxf(4.0, radius - 2.0)
		if key == "lair":
			dist = lerpf(radius * 0.5, radius - 1.5, rng.randf())
		if dist < 3.0:
			continue
		var lx: float = cos(angle) * dist
		var lz: float = sin(angle) * dist
		var id: String = str(pool[rng.randi() % pool.size()])
		if not _eligible(id):
			continue
		var entry: Dictionary = _by_id[id] as Dictionary
		var pr: float = _size_of(id, entry) + 0.45
		var ok: bool = true
		for other: Vector3 in blocked:
			if Vector2(lx - other.x, lz - other.y).length() < pr + other.z:
				ok = false
				break
		if not ok:
			continue
		for other: Vector3 in placed:
			if Vector2(lx - other.x, lz - other.y).length() < pr + other.z:
				ok = false
				break
		if not ok:
			continue
		var prop: Node3D = make_prop(id, true)
		if prop == null:
			continue
		var world_at: Vector3 = root.to_global(Vector3(lx, 0.0, lz))
		var gy: float = float(ground.call(world_at))
		prop.position = Vector3(lx, gy - root.global_position.y, lz)
		prop.rotation.y = rng.randf() * TAU
		prop.name = "dress_%s_%d" % [id, count]
		root.add_child(prop)
		placed.append(Vector3(lx, lz, pr))
		count += 1
	# A little life: a couple of tiny critters near the placed props.
	var critter_pool: Array = SITE_CRITTERS.get(key, []) as Array
	if not critter_pool.is_empty() and not placed.is_empty():
		for i: int in 2:
			var id: String = str(critter_pool[rng.randi() % critter_pool.size()])
			var anchor: Vector3 = placed[rng.randi() % placed.size()]
			var at: Vector3 = Vector3(anchor.x + rng.randf_range(-1.6, 1.6), 0.0, anchor.y + rng.randf_range(-1.6, 1.6))
			var critter: Node3D = make_prop(id, false)
			if critter == null:
				continue
			var world_at: Vector3 = root.to_global(at)
			var gy: float = float(ground.call(world_at))
			critter.position = Vector3(at.x, gy - root.global_position.y, at.z)
			critter.rotation.y = rng.randf() * TAU
			critter.name = "critter_%s_%d" % [id, count]
			root.add_child(critter)
			count += 1
	return count


## Scatters a handful of scenic props per biome through `spot(biome, index, clearance)`.
static func dress_region(parent: Node3D, biome: int, seed: int, spot: Callable) -> int:
	_load()
	if parent == null or biome < 1 or biome > 4:
		return 0
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash([seed, biome, "region_dressing"])
	var pool: Array = REGION_POOLS[biome - 1] as Array
	var critters: Array = REGION_CRITTERS[biome - 1] as Array
	var count: int = 0
	for i: int in 8:
		var id: String = str(pool[rng.randi() % pool.size()])
		if not _eligible(id):
			continue
		var at: Vector3 = spot.call(biome, 7000 + biome * 100 + i, 2.5)
		if at == Vector3.INF:
			continue
		var prop: Node3D = make_prop(id, false)
		if prop == null:
			continue
		prop.position = at
		prop.rotation.y = rng.randf() * TAU
		prop.name = "region_%s_%d" % [id, i]
		parent.add_child(prop)
		count += 1
	for i: int in 3:
		var id: String = str(critters[rng.randi() % critters.size()])
		if not _eligible(id):
			continue
		var at: Vector3 = spot.call(biome, 7500 + biome * 100 + i, 1.0)
		if at == Vector3.INF:
			continue
		var critter: Node3D = make_prop(id, false)
		if critter == null:
			continue
		critter.position = at
		critter.rotation.y = rng.randf() * TAU
		critter.name = "region_critter_%s_%d" % [id, i]
		parent.add_child(critter)
		count += 1
	return count

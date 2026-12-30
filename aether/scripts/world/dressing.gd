class_name Dressing
extends RefCounted

## Ambient dressing from the generated Open World props and the CC0 pack pieces; pools live in data/dressing.json.
## Deterministic from the island seed: every peer builds the same props, with no save or network state of its own.
## A dedicated server builds only the solid bodies, so collision is the same everywhere.
## The ids listed under "slapstick" in data/dressing.json answer back (SlapstickProp); those keep their own state.

const DATA_PATH: String = "res://data/generated_assets.json"
const POOLS_PATH: String = "res://data/dressing.json"
const SITE_ASSETS_PATH: String = "res://data/site_assets.json"
const LOD_REACH_M: float = 44.0
const FAR_REACH_M: float = 290.0
const SMALL_REACH_M: float = 120.0
const LAIR_CLEAR_M: float = 8.0

static var _loaded: bool = false
static var _by_id: Dictionary = {}
static var _site_assets: Dictionary = {}
static var _pools: Dictionary = {}


static func _load() -> void:
	if _loaded:
		return
	_loaded = true
	_by_id.clear()
	for entry: Variant in _read(DATA_PATH).get("assets", []):
		if entry is Dictionary:
			_by_id[str((entry as Dictionary).get("id", ""))] = entry
	_site_assets = _read(SITE_ASSETS_PATH).get("assets", {}) as Dictionary
	_pools = _read(POOLS_PATH)


static func _read(path: String) -> Dictionary:
	if not FileAccess.file_exists(path):
		return {}
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
	return parsed as Dictionary if parsed is Dictionary else {}


static func _pool(group: String, key: String) -> Array:
	return (_pools.get(group, {}) as Dictionary).get(key, []) as Array


static func has(id: String) -> bool:
	_load()
	return _eligible(id)


static func _is_pack(id: String) -> bool:
	return (_pools.get("pack", {}) as Dictionary).has(id)


static func _eligible(id: String) -> bool:
	if _is_pack(id):
		return true
	if (_pools.get("not_land", []) as Array).has(id) or not _by_id.has(id):
		return false
	var entry: Dictionary = _by_id[id] as Dictionary
	if not (_pools.get("folders", []) as Array).has(str(entry.get("folder", ""))):
		return false
	return str(entry.get("place", "floor")) == "floor"


static func _kind(id: String) -> String:
	return str(((_pools.get("slapstick", {}) as Dictionary).get("kinds", {}) as Dictionary).get(id, ""))


## Whether there is room for one more reacting prop on this island.
static func _may_react(root: Node3D) -> bool:
	return root.is_inside_tree() and root.get_tree().get_nodes_in_group(SlapstickProp.GROUP).size() < int(SlapstickProp.num("max_props", 60.0))


static func _entry(id: String) -> Dictionary:
	return (_pools["pack"] as Dictionary)[id] as Dictionary if _is_pack(id) else _by_id[id] as Dictionary


static func _size(id: String) -> Vector3:
	var entry: Dictionary = _entry(id)
	var s: Array = entry.get("size" if _is_pack(id) else "size_m", [1.0, 1.0, 1.0])
	return Vector3(float(s[0]), float(s[1]), float(s[2]))


## Footprint radius used for spacing.
static func _radius_of(id: String) -> float:
	var s: Vector3 = _size(id)
	return maxf(s.x, s.z) * 0.5


## Build one prop with an optional simple collision box. Null when there is nothing to build here
## (unknown id, missing file, or a purely visual prop on a dedicated server).
static func make_prop(id: String, with_collision: bool = true, react: bool = false) -> Node3D:
	_load()
	if not _eligible(id):
		return null
	var entry: Dictionary = _entry(id)
	var size: Vector3 = _size(id)
	var solid: bool = with_collision and bool(entry.get("solid", false)) and maxf(size.x, maxf(size.y, size.z)) > 0.55
	var dedicated: bool = NetManager.is_dedicated()
	if dedicated and not solid:
		return null
	var root: Node3D = Node3D.new()
	root.name = id
	root.set_meta("generated_prop", id)
	if not dedicated and not _add_art(root, id, entry, size):
		root.free()
		return null
	if solid:
		var body: StaticBody3D
		if react and not _kind(id).is_empty():
			body = SlapstickProp.new()
			(body as SlapstickProp).setup(_kind(id), id, size)
		else:
			body = StaticBody3D.new()
		body.name = "Body"
		body.collision_layer = 2
		body.collision_mask = 0
		body.add_child(Fx.box_collider(Vector3(maxf(size.x, 0.35) * 0.82, maxf(size.y, 0.35) * 0.88, maxf(size.z, 0.35) * 0.82), Vector3(0.0, size.y * 0.44, 0.0)))
		root.add_child(body)
	return root


static func _add_art(root: Node3D, id: String, entry: Dictionary, size: Vector3) -> bool:
	if _is_pack(id):
		var path: String = str(entry.get("path", ""))
		if not ResourceLoader.exists(path):
			return false
		var piece: Node3D = Identity.model(path, size, Color.WHITE)
		piece.scale = Vector3.ONE * float(entry.get("scale", 1.0))
		root.add_child(piece)
		var big: float = maxf(size.x, maxf(size.y, size.z))
		_set_lod_range(piece, 0.0, FAR_REACH_M if big > 2.5 else SMALL_REACH_M)
		if big < 0.8:
			_set_shadows(piece, GeometryInstance3D.SHADOW_CASTING_SETTING_OFF)
		return true
	var lod0: String = str(entry.get("lod0", ""))
	if lod0.is_empty() or not ResourceLoader.exists(lod0):
		return false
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
	return true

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


## Puts `id` on the ground at local (x, z) under `root`. The node may be absent on a server; the slot is still taken.
static func _stand(root: Node3D, id: String, at: Vector2, yaw: float, node_name: String, ground: Callable, with_collision: bool = true) -> void:
	var world_at: Vector3 = root.to_global(Vector3(at.x, 0.0, at.y))
	var gy: float = float(ground.call(world_at))
	var prop: Node3D = make_prop(id, with_collision, with_collision and _may_react(root))
	if prop == null:
		return
	prop.position = Vector3(at.x, gy - root.global_position.y, at.y)
	prop.rotation.y = yaw
	prop.name = node_name
	root.add_child(prop)


static func _clear(at: Vector2, radius: float, taken: Array[Vector3]) -> bool:
	for other: Vector3 in taken:
		if at.distance_to(Vector2(other.x, other.y)) < radius + other.z:
			return false
	return true


## Places ambient props around one village, settlement, outpost, lair or airfield. Returns how many were placed.
## `layout` is the layout's pieces array; `ground(world)` returns the terrain height at a world point.
static func dress_site(root: Node3D, theme_or_kind: String, layout: Array, radius: float, seed: int, ground: Callable) -> int:
	_load()
	if root == null or radius <= 0.0:
		return 0
	var key: String = theme_or_kind if not _pool("site", theme_or_kind).is_empty() else "market_town"
	var pool: Array = _pool("site", key)
	if pool.is_empty():
		return 0
	var taken: Array[Vector3] = _blocked_for_layout(layout)   # x, z, radius
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash([seed, key, "dressing"])
	var target: int = int(clampf(radius * 0.48, 7.0, 20.0))
	if key == "lair" or key == "outpost":
		target = 5
	elif key == "airfield":
		target = 6
	# One rare accent (toy, breakable, big arch) comes first, on some sites only.
	var queue: Array[String] = []
	var accents: Array = _pool("accents", key)
	if not accents.is_empty() and rng.randf() < float(_pools.get("accent_chance", 0.0)):
		queue.append(str(accents[rng.randi() % accents.size()]))
	# A people's own things are never left to chance.
	var own: Array = _pool("people", key)
	if not own.is_empty():
		var first: int = rng.randi() % own.size()
		for i: int in 3:
			queue.append(str(own[(first + i) % own.size()]))
	if key == "airfield":
		for id: Variant in pool:
			queue.append(str(id))
	var placed: Array[Vector2] = []
	var attempts: int = 0
	while placed.size() < target and attempts < target * 18:
		attempts += 1
		var angle: float = rng.randf() * TAU
		var dist: float = sqrt(rng.randf()) * maxf(4.0, radius - 2.0)
		if key == "lair":
			dist = lerpf(radius * 0.5, radius - 1.5, rng.randf())
		if dist < 3.0:
			continue
		var id: String = queue[0] if not queue.is_empty() else str(pool[rng.randi() % pool.size()])
		if not _eligible(id):
			queue.erase(id)
			continue
		var at: Vector2 = Vector2.from_angle(angle) * dist
		var pr: float = _radius_of(id) + 0.45
		if not _clear(at, pr, taken):
			continue
		queue.erase(id)
		_stand(root, id, at, rng.randf() * TAU, "dress_%s_%d" % [id, placed.size()], ground)
		taken.append(Vector3(at.x, at.y, pr))
		placed.append(at)
	var reacting: int = _place_slapstick(root, key, radius, seed, taken, ground)
	var count: int = placed.size()
	# A little life: a couple of tiny critters near the placed props.
	var critters: Array = _pool("site_critters", key)
	if not critters.is_empty() and not placed.is_empty():
		for i: int in 2:
			var id: String = str(critters[rng.randi() % critters.size()])
			var at: Vector2 = placed[rng.randi() % placed.size()] + Vector2(rng.randf_range(-1.6, 1.6), rng.randf_range(-1.6, 1.6))
			var yaw: float = rng.randf() * TAU
			if not _eligible(id):
				continue
			_stand(root, id, at, yaw, "critter_%s_%d" % [id, count], ground, false)
			count += 1
	return count + reacting


## A few more things that answer back, on their own dice so that the rest of a site stays where it was. Never on a road
## and well clear of the buildings' doors.
static func _place_slapstick(root: Node3D, key: String, radius: float, seed: int, taken: Array[Vector3], ground: Callable) -> int:
	var spec: Dictionary = (_pools.get("slapstick", {}) as Dictionary)
	var pool: Array = (spec.get("sites", {}) as Dictionary).get(key, []) as Array
	if pool.is_empty():
		return 0
	var target: int = int((spec.get("count", {}) as Dictionary).get(key, 3))
	var world: Object = ground.get_object()
	var plan: IslandPlan = world.call("get_plan") as IslandPlan if world != null and world.has_method("get_plan") else null
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash([seed, key, "slapstick"])
	var first: int = rng.randi() % pool.size()
	var placed: int = 0
	var attempts: int = 0
	while placed < target and attempts < target * 24:
		attempts += 1
		var id: String = str(pool[(first + placed) % pool.size()])
		if not _eligible(id):
			first += 1
			continue
		var dist: float = rng.randf_range(radius * 0.3, maxf(radius * 0.3 + 1.0, radius - 1.5))
		if key == "lair":
			dist = lerpf(radius * 0.55, radius - 1.5, rng.randf())
		var at: Vector2 = Vector2.from_angle(rng.randf() * TAU) * dist
		var pr: float = _radius_of(id) + 1.0
		var yaw: float = rng.randf() * TAU
		if not _clear(at, pr, taken) or (plan != null and _on_road(plan, root.to_global(Vector3(at.x, 0.0, at.y)), pr)):
			continue
		_stand(root, id, at, yaw, "slap_%s_%d" % [id, placed], ground)
		taken.append(Vector3(at.x, at.y, pr))
		placed += 1
	return placed


static func _on_road(plan: IslandPlan, at: Vector3, radius: float) -> bool:
	for offset: Vector2 in [Vector2.ZERO, Vector2.LEFT, Vector2.RIGHT, Vector2.UP, Vector2.DOWN]:
		if plan.road_at(at.x + offset.x * radius, at.z + offset.y * radius) > 0.35:
			return true
	return false


## A boss's own things around its lair: one big piece at the front (+z), a ring of others and its trophy.
static func dress_lair(boss_id: StringName, root: Node3D, radius: float, seed: int, ground: Callable) -> int:
	_load()
	var spec: Dictionary = (_pools.get("lairs", {}) as Dictionary).get(String(boss_id), {}) as Dictionary
	if root == null or radius <= 0.0 or spec.is_empty():
		return 0
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash([seed, String(boss_id), "lair"])
	var taken: Array[Vector3] = []
	var count: int = 0
	var front: String = str(spec.get("front", ""))
	if _eligible(front):
		var at: Vector2 = Vector2(0.0, maxf(radius * 0.92, LAIR_CLEAR_M))
		_stand(root, front, at, 0.0, "lair_dress_%s_%d" % [boss_id, count], ground)
		taken.append(Vector3(at.x, at.y, _radius_of(front)))
		count += 1
	var ring: Array = (spec.get("ring", []) as Array).duplicate()
	ring.append(spec.get("trophy", ""))
	for i: int in ring.size():
		var id: String = str(ring[i])
		if not _eligible(id):
			continue
		# Even slots round the circle so the pieces never bunch up; a few tries to find room.
		for attempt: int in 12:
			var angle: float = PI * 0.5 + TAU * (float(i) + 1.0) / (float(ring.size()) + 1.0) + rng.randf_range(-0.2, 0.2)
			var dist: float = rng.randf_range(maxf(LAIR_CLEAR_M, radius * 0.45), maxf(LAIR_CLEAR_M, radius * 0.85))
			var at: Vector2 = Vector2.from_angle(angle) * dist
			if attempt < 11 and not _clear(at, _radius_of(id), taken):
				continue
			# Face the middle.
			_stand(root, id, at, atan2(-at.x, -at.y), "lair_dress_%s_%d" % [boss_id, count], ground)
			taken.append(Vector3(at.x, at.y, _radius_of(id)))
			count += 1
			break
	return count


## Scatters scenic props, a few oversized plants and small critters per biome through `spot(biome, index, clearance)`.
static func dress_region(parent: Node3D, biome: int, seed: int, spot: Callable) -> int:
	_load()
	if parent == null or biome < 1 or biome > 4:
		return 0
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash([seed, biome, "region_dressing"])
	var count: int = 0
	# [pool, picks, salt, clearance, name prefix]
	var passes: Array[Array] = [
		["region", 12, 7000, 2.5, "region"],
		["region_giants", int(_pools.get("giants_per_biome", 2)), 7200, 4.0, "region_giant"],
		["region_critters", 3, 7500, 1.0, "region_critter"],
	]
	for spec: Array in passes:
		var pool: Array = (_pools.get(spec[0], [[], [], [], []]) as Array)[biome - 1] as Array
		for i: int in int(spec[1]):
			if pool.is_empty():
				break
			var id: String = str(pool[rng.randi() % pool.size()])
			var yaw: float = rng.randf() * TAU
			if not _eligible(id):
				continue
			var at: Vector3 = spot.call(biome, int(spec[2]) + biome * 100 + i, float(spec[3]))
			if at == Vector3.INF:
				continue
			# The oversized plants are solid only where they bounce.
			var bouncy: bool = str(spec[4]) == "region_giant" and _kind(id) == "bounce" and _may_react(parent as Node3D)
			var prop: Node3D = make_prop(id, bouncy, bouncy)
			if prop == null:
				continue
			prop.position = at
			prop.rotation.y = yaw
			prop.name = "%s_%s_%d" % [spec[4], id, i]
			parent.add_child(prop)
			count += 1
	return count

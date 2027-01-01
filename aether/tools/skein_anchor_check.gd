extends Node

## Headless gate for the Skein anchor layer:
##   1. For --from/--count seeds: plan_spires is pure and unchanged IslandPlan.to_dict(); no spire breaks an
##      exclusion; spires keep gap_m; coverage >= 97 % of eligible points (scope "all") within cover_m.
##   2. Builds one real world and checks near()/get_point() against brute force, times near(), and exercises
##      body-local points plus the sandbox pylon anchors.
## godot --headless --path aether res://tools/skein_anchor_check.tscn -- --from=0 --count=10

const SLOPE_TAN: float = 0.7002

var _cfg: Dictionary
var _cover: float
var _gap: float
var _shore: float
var _site_clear: float
var _lair_clear: float
var _approach_half: float
var _approach_len: float
var _h_min: float
var _h_max: float


func _ready() -> void:
	_run.call_deferred()


func _arg_int(key: String, fallback: int) -> int:
	for arg: String in OS.get_cmdline_user_args():
		if arg.begins_with(key + "="):
			return int(arg.trim_prefix(key + "="))
	return fallback


func _load_cfg() -> void:
	_cfg = GameConfig.section("hero_skein.anchors")
	_cover = float(_cfg.get("cover_m", 52.0))
	_gap = float(_cfg.get("gap_m", 34.0))
	_shore = float(_cfg.get("shore_m", 3.5))
	_site_clear = float(_cfg.get("site_clear_m", 6.0))
	_lair_clear = float(_cfg.get("lair_clear_m", 16.0))
	_approach_half = float(_cfg.get("approach_half_width_m", 26.0))
	_approach_len = float(_cfg.get("approach_length_m", 260.0))
	_h_min = float(_cfg.get("height_min_m", 13.0))
	_h_max = float(_cfg.get("height_max_m", 24.0))


func _before_plan(plan: IslandPlan) -> Dictionary:
	return {"circles": _circles(plan), "corridors": _corridors(plan)}


func _circles(plan: IslandPlan) -> Array[Vector3]:
	var out: Array[Vector3] = []
	for site: Dictionary in plan.sites:
		var kind: String = str(site["kind"])
		var pos: Vector3 = site["pos"]
		var r: float = float(site["r"]) + (_lair_clear if kind == "lair" else _site_clear)
		if kind == "village":
			r = maxf(r, plan._village_flat_m() + _site_clear)
		out.append(Vector3(pos.x, pos.z, r))
	return out


func _corridors(plan: IslandPlan) -> Array[PackedFloat32Array]:
	var out: Array[PackedFloat32Array] = []
	for site: Dictionary in plan.sites:
		if str(site["kind"]) == "airfield":
			var pos: Vector3 = site["pos"]
			out.append(PackedFloat32Array([pos.x, pos.z, float(site.get("yaw", 0.0)), _approach_half, _approach_len]))
	return out


func _blocked(plan: IslandPlan, x: float, z: float, circles: Array[Vector3], corridors: Array[PackedFloat32Array]) -> bool:
	if plan.height_at(x, z) < IslandPlan.WATER_Y + _shore:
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
		if dx * dx + dz * dz < circle.z * circle.z - 1e-3:
			return true
	for corridor: PackedFloat32Array in corridors:
		var dx: float = x - corridor[0]
		var dz: float = z - corridor[1]
		var yaw: float = corridor[2]
		var lx: float = dx * cos(yaw) - dz * sin(yaw)
		var lz: float = dx * sin(yaw) + dz * cos(yaw)
		if absf(lx) <= corridor[3] and absf(lz) <= corridor[4]:
			return true
	return false


func _same_list(a: Array[Dictionary], b: Array[Dictionary]) -> bool:
	if a.size() != b.size():
		return false
	for i: int in a.size():
		var ea: Dictionary = a[i]
		var eb: Dictionary = b[i]
		if int(ea["id"]) != int(eb["id"]):
			return false
		if ea["pos"] != eb["pos"] or float(ea["yaw"]) != float(eb["yaw"]) or float(ea["height"]) != float(eb["height"]):
			return false
		if int(ea["biome"]) != int(eb["biome"]) or int(ea["variant"]) != int(eb["variant"]):
			return false
	return true


func _check_exclusions(plan: IslandPlan, spires: Array[Dictionary], circles: Array[Vector3], corridors: Array[PackedFloat32Array]) -> String:
	for i: int in spires.size():
		var e: Dictionary = spires[i]
		if int(e["id"]) != i:
			return "spire id %d at index %d" % [int(e["id"]), i]
		var pos: Vector3 = e["pos"]
		if absf(pos.y - plan.height_at(pos.x, pos.z)) > 0.01:
			return "spire %d pos.y off ground" % i
		if float(e["height"]) < _h_min - 0.001 or float(e["height"]) > _h_max + 0.001:
			return "spire %d height %.2f" % [i, float(e["height"])]
		var biome: int = plan.biome_at(pos.x, pos.z)
		if int(e["biome"]) != biome or int(e["variant"]) != clampi(biome - 1, 0, 3):
			return "spire %d biome/variant mismatch" % i
		if _blocked(plan, pos.x, pos.z, circles, corridors):
			return "spire %d breaks an exclusion at %s" % [i, str(pos)]
	# gap_m between every pair, by hash.
	var cell: float = maxf(_gap, 1.0)
	var hash: Dictionary = {}
	for i: int in spires.size():
		var pos: Vector3 = spires[i]["pos"]
		var gx: int = int(floor(pos.x / cell))
		var gz: int = int(floor(pos.z / cell))
		for dz: int in range(-1, 2):
			for dx: int in range(-1, 2):
				var key: Vector2i = Vector2i(gx + dx, gz + dz)
				if not hash.has(key):
					continue
				for other: Vector2 in hash[key] as Array:
					var ox: float = other.x - pos.x
					var oz: float = other.y - pos.z
					if ox * ox + oz * oz < (_gap - 0.01) * (_gap - 0.01):
						return "spires %d and another are %.2f m apart" % [i, sqrt(ox * ox + oz * oz)]
		var own: Vector2i = Vector2i(gx, gz)
		if not hash.has(own):
			hash[own] = [] as Array
		(hash[own] as Array).append(Vector2(pos.x, pos.z))
	return ""


func _coverage(plan: IslandPlan, spires: Array[Dictionary], circles: Array[Vector3], corridors: Array[PackedFloat32Array]) -> float:
	var res: int = plan.res
	var step: float = plan.step
	var half: float = IslandPlan.HALF_EXTENT_M
	var excluded: PackedByteArray = PackedByteArray()
	excluded.resize(res * res)
	excluded.fill(0)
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
					excluded[iz * res + ix] = 1
	for corridor: PackedFloat32Array in corridors:
		var cx: float = corridor[0]
		var cz: float = corridor[1]
		var yaw: float = corridor[2]
		var reach: float = corridor[3] + corridor[4] + step
		var ix0: int = maxi(0, int(floor((cx - reach + half) / step)))
		var ix1: int = mini(res - 1, int(ceil((cx + reach + half) / step)))
		var iz0: int = maxi(0, int(floor((cz - reach + half) / step)))
		var iz1: int = mini(res - 1, int(ceil((cz + reach + half) / step)))
		for iz: int in range(iz0, iz1 + 1):
			var pz: float = iz * step - half
			var dz: float = pz - cz
			for ix: int in range(ix0, ix1 + 1):
				var px: float = ix * step - half
				var dx: float = px - cx
				var lx: float = dx * cos(yaw) - dz * sin(yaw)
				var lz: float = dx * sin(yaw) + dz * cos(yaw)
				if absf(lx) <= corridor[3] and absf(lz) <= corridor[4]:
					excluded[iz * res + ix] = 1
	var eligible: PackedByteArray = PackedByteArray()
	eligible.resize(res * res)
	eligible.fill(0)
	var shore_h: float = IslandPlan.WATER_Y + _shore
	var slope_limit: float = SLOPE_TAN * SLOPE_TAN
	var total: int = 0
	for iz: int in res:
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
			var sx: float = dx / (float(ix1 - ix0) * step)
			var sz: float = dz / (float(iz1 - iz0) * step)
			if sx * sx + sz * sz > slope_limit:
				continue
			eligible[at] = 1
			total += 1
	if total == 0:
		return 100.0
	var covered: PackedByteArray = PackedByteArray()
	covered.resize(res * res)
	covered.fill(0)
	var cover2: float = _cover * _cover
	for entry: Dictionary in spires:
		var pos: Vector3 = entry["pos"]
		var ix0: int = maxi(0, int(floor((pos.x - _cover + half) / step)))
		var ix1: int = mini(res - 1, int(ceil((pos.x + _cover + half) / step)))
		var iz0: int = maxi(0, int(floor((pos.z - _cover + half) / step)))
		var iz1: int = mini(res - 1, int(ceil((pos.z + _cover + half) / step)))
		for iz: int in range(iz0, iz1 + 1):
			var pz: float = iz * step - half
			var dz: float = pz - pos.z
			if dz * dz > cover2:
				continue
			var row: int = iz * res
			for ix: int in range(ix0, ix1 + 1):
				var at: int = row + ix
				if eligible[at] == 0 or covered[at] != 0:
					continue
				var px: float = ix * step - half
				var dx: float = px - pos.x
				if dx * dx + dz * dz <= cover2:
					covered[at] = 1
	var hit: int = 0
	for at: int in res * res:
		if eligible[at] != 0 and covered[at] != 0:
			hit += 1
	return 100.0 * float(hit) / float(total)


func _slice_ok(plan: IslandPlan, all: Array[Dictionary], slice: Array[Dictionary]) -> String:
	var pi: int = 0
	for entry: Dictionary in slice:
		var found: bool = false
		while pi < all.size():
			var full: Dictionary = all[pi]
			pi += 1
			if full["pos"] == entry["pos"] and float(full["yaw"]) == float(entry["yaw"]) and float(full["height"]) == float(entry["height"]):
				found = true
				break
		if not found:
			return "slice entry not in full plan in order"
	return ""


func _run() -> void:
	_load_cfg()
	var from: int = _arg_int("--from", 0)
	var count: int = _arg_int("--count", 40)
	var failed: int = 0
	var spire_min: int = 1 << 30
	var spire_max: int = 0
	var spire_sum: int = 0
	var cov_min: float = 100.0
	var cov_sum: float = 0.0
	var slowest_ms: int = 0
	var plan_ms: int = 0
	for i: int in range(from, from + count):
		var seed_val: int = hash("island %d" % i)
		var plan: IslandPlan = IslandPlan.make(seed_val)
		var before: PackedByteArray = var_to_bytes(plan.to_dict())
		var before_heights: PackedByteArray = plan.heights.to_byte_array()
		var t0: int = Time.get_ticks_msec()
		var all_a: Array[Dictionary] = SkeinAnchors.plan_spires(plan, "all")
		var spent: int = Time.get_ticks_msec() - t0
		slowest_ms = maxi(slowest_ms, spent)
		plan_ms += spent
		var all_b: Array[Dictionary] = SkeinAnchors.plan_spires(plan, "all")
		var after: PackedByteArray = var_to_bytes(plan.to_dict())
		var after_heights: PackedByteArray = plan.heights.to_byte_array()
		var errs: PackedStringArray = PackedStringArray()
		if not _same_list(all_a, all_b):
			errs.append("plan_spires is not deterministic")
		if before != after or before_heights != after_heights:
			errs.append("planning changed IslandPlan")
		var circles: Array[Vector3] = _circles(plan)
		var corridors: Array[PackedFloat32Array] = _corridors(plan)
		var bad: String = _check_exclusions(plan, all_a, circles, corridors)
		if not bad.is_empty():
			errs.append(bad)
		var cov: float = _coverage(plan, all_a, circles, corridors)
		if cov < 97.0:
			errs.append("coverage %.2f%% < 97%%" % cov)
		if i == from:
			var slice: Array[Dictionary] = SkeinAnchors.plan_spires(plan, "slice")
			var slice_err: String = _slice_ok(plan, all_a, slice)
			if not slice_err.is_empty():
				errs.append(slice_err)
		spire_min = mini(spire_min, all_a.size())
		spire_max = maxi(spire_max, all_a.size())
		spire_sum += all_a.size()
		cov_min = minf(cov_min, cov)
		cov_sum += cov
		if not errs.is_empty():
			failed += 1
			print("SKEIN ANCHOR FAIL seed=%d (%d): %s" % [i, seed_val, "; ".join(errs)])
	var avg_spires: float = float(spire_sum) / float(maxi(1, count))
	var avg_cov: float = cov_sum / float(maxi(1, count))
	print("SKEIN ANCHOR CHECK from=%d count=%d seeds=%d failed=%d spires_min=%d spires_avg=%.1f spires_max=%d coverage_min=%.2f%% coverage_avg=%.2f%% plan_avg_ms=%d plan_slowest_ms=%d" % [
		from, count, count, failed, spire_min, avg_spires, spire_max, cov_min, avg_cov, plan_ms / maxi(1, count), slowest_ms,
	])
	var world_err: PackedStringArray = await _check_world()
	if not world_err.is_empty():
		failed += 1
		print("SKEIN ANCHOR WORLD FAIL: %s" % "; ".join(world_err))
	print("SKEIN ANCHOR RESULT failed=%d" % failed)
	get_tree().quit(0 if failed == 0 else 1)


func _wait_physics(frames: int) -> void:
	for i: int in frames:
		await get_tree().physics_frame


func _check_world() -> PackedStringArray:
	var errs: PackedStringArray = PackedStringArray()
	var world: WorldGenerator = WorldGenerator.new()
	world.name = "CheckWorld"
	add_child(world)
	world.generate(1337, [] as Array[int])
	await _wait_physics(4)
	var group: Array[Node] = get_tree().get_nodes_in_group("skein_anchors")
	if group.size() != 1:
		errs.append("expected 1 skein_anchors node, found %d" % group.size())
		world.queue_free()
		return errs
	var anchors: SkeinAnchors = group[0] as SkeinAnchors
	if anchors == null:
		errs.append("skein_anchors node has wrong class")
		world.queue_free()
		return errs
	var expected_spires: int = SkeinAnchors.plan_spires(world.get_plan(), str(GameConfig.value("hero_skein.anchors.scope", "slice"))).size()
	var total: int = anchors.count()
	var alive_points: int = 0
	for id: int in total:
		if anchors.is_alive(id):
			alive_points += 1
			var p: Vector3 = anchors.get_point(id)
			if p == Vector3.INF or not p.is_finite():
				errs.append("alive point %d has non-finite position" % id)
				break
	if anchors.spire_count() != expected_spires:
		errs.append("spire_count %d != planned %d" % [anchors.spire_count(), expected_spires])
	# Collision bodies: layer 2, mask 0, StaticBody3D.
	var bodies: int = 0
	var bad_body: int = 0
	for child: Node in anchors.get_children():
		if child is StaticBody3D:
			bodies += 1
			var sb: StaticBody3D = child as StaticBody3D
			if sb.collision_layer != 2 or sb.collision_mask != 0:
				bad_body += 1
	if bodies != expected_spires or bad_body > 0:
		errs.append("spire bodies %d/%d, bad layers %d" % [bodies, expected_spires, bad_body])
	# Visuals: MultiMesh holders for near and far LODs (on a non-dedicated run).
	var holders: int = 0
	for child: Node in anchors.get_children():
		if child is MultiMeshInstance3D:
			holders += 1
	if holders == 0:
		errs.append("no spire MultiMesh holders")
	# near() against brute force.
	var all_alive: PackedInt32Array = PackedInt32Array()
	var all_pos: PackedVector3Array = PackedVector3Array()
	for id: int in total:
		if anchors.is_alive(id):
			all_alive.append(id)
			all_pos.append(anchors.get_point(id))
	var queries: Array[Vector3] = [
		Vector3(0, 40, 0), Vector3(80, 30, -40), Vector3(-160, 45, 120), Vector3(240, 25, 260),
		Vector3(-320, 50, -260), Vector3(120, 20, -420), Vector3(-90, 60, 460), Vector3(520, 35, 40),
		Vector3(-560, 55, -80), Vector3(200, 70, 520), Vector3(-420, 30, 300), Vector3(60, 15, 90),
	]
	var near_ok: bool = true
	var near_checked: int = 0
	for qi: int in queries.size():
		var from: Vector3 = queries[qi] + (all_pos[qi % all_pos.size()] as Vector3) * 0.25
		var reach: float = [72.0, 40.0, 20.0, 72.0][qi % 4]
		var got: PackedInt32Array = anchors.near(from, reach)
		got.sort()
		var want: PackedInt32Array = PackedInt32Array()
		var reach2: float = (reach + 0.002) * (reach + 0.002)
		for k: int in all_alive.size():
			if (all_pos[k] as Vector3).distance_squared_to(from) <= reach2:
				want.append(all_alive[k])
		want.sort()
		near_checked += got.size()
		if got != want:
			near_ok = false
			errs.append("near() mismatch query %d: got %d want %d" % [qi, got.size(), want.size()])
			break
	# Timing near(): avg must be under 0.05 ms.
	for i: int in 64:
		anchors.near(queries[i % queries.size()], 72.0)
	var calls: int = 1500
	var t0: int = Time.get_ticks_usec()
	for i: int in calls:
		anchors.near(queries[i % queries.size()], 72.0)
	var elapsed_us: int = Time.get_ticks_usec() - t0
	var avg_ms: float = float(elapsed_us) / (1000.0 * float(calls))
	if avg_ms >= 0.05:
		errs.append("near() too slow: %.4f ms" % avg_ms)
	# Body-local point follows its body, then dies with it.
	var carrier: Node3D = Node3D.new()
	world.add_child(carrier)
	carrier.position = Vector3(40, 0, 40)
	var world_at: Vector3 = carrier.to_global(Vector3(0, 12, 0))
	var pid: int = anchors.add_point(world_at, carrier)
	if anchors.get_body(pid) != carrier:
		errs.append("get_body returned wrong body")
	var p0: Vector3 = anchors.get_point(pid)
	if p0.distance_to(world_at) > 0.01:
		errs.append("body-local point misplaced")
	carrier.position = Vector3(170, 0, -60)
	var p1: Vector3 = anchors.get_point(pid)
	if p1.distance_to(carrier.to_global(Vector3(0, 12, 0))) > 0.01:
		errs.append("body-local point did not follow body")
	var found_moved: bool = false
	for id: int in anchors.near(p1, 5.0):
		if id == pid:
			found_moved = true
	if not found_moved:
		errs.append("near() missed moved body-local point")
	var err_before: int = errs.size()
	carrier.queue_free()
	await get_tree().process_frame
	await get_tree().process_frame
	if anchors.is_alive(pid) or anchors.get_point(pid) != Vector3.INF or anchors.get_body(pid) != null:
		errs.append("freed body point still alive (alive=%s point=%s body=%s valid=%s)" % [str(anchors.is_alive(pid)), str(anchors.get_point(pid)), str(anchors.get_body(pid)), str(is_instance_valid(carrier))])
	var body_ok: bool = errs.size() == err_before
	print("SKEIN ANCHOR WORLD seed=1337 spires=%d points=%d alive=%d holders=%d near_queries=%d near_ids=%d near_ok=%s near_avg_ms=%.4f body_local_ok=%s" % [
		anchors.spire_count(), total, alive_points, holders, queries.size(), near_checked, str(near_ok), avg_ms, str(body_ok),
	])
	# Sandbox: the 16 SwingPylon tops are registered.
	world.generate_sandbox_flat()
	await get_tree().process_frame
	var sandbox_group: Array[Node] = get_tree().get_nodes_in_group("skein_anchors")
	var sandbox_points: int = 0
	if sandbox_group.size() == 1:
		sandbox_points = (sandbox_group[0] as SkeinAnchors).count()
	if sandbox_points < 64:
		errs.append("sandbox anchors %d (expected 64)" % sandbox_points)
	print("SKEIN ANCHOR SANDBOX points=%d" % sandbox_points)
	world.queue_free()
	await get_tree().process_frame
	await get_tree().process_frame
	return errs

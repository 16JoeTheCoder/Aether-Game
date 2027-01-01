extends Node

## Dev tool: boots the real game, stages a view and saves PNGs.
## godot --path aether res://tools/shot.tscn -- --shots lobby,run,boss --out <folder>   (or --out=<folder>)

const PLACES: Array[String] = ["lobby", "wilds", "canyons", "highlands", "rift", "fight", "colossus", "hive", "hive_lattice", "hive_crash", "archon", "archon_tide", "archon_sky", "tempest", "tempest_fight", "skein", "skein_swing", "storm", "raiders", "hud", "coast", "moon", "style", "map", "ping", "titan", "village", "square", "airfield", "farmstead", "mining_camp", "sanctuary", "market_town", "border_fort", "elf_grove", "orc_hold", "human_haven", "bridge_stone_arch", "bridge_timber_rope", "lair_1", "lair_2", "lair_3"]

var _main: Node
var _out: String = "user://"
var _camera: Camera3D
var _view: Array[Vector3] = []


func _ready() -> void:
	_run.call_deferred()


func _arg(key: String, fallback: String) -> String:
	var args: PackedStringArray = OS.get_cmdline_user_args()
	for i: int in args.size():
		if args[i].begins_with(key + "="):
			return args[i].trim_prefix(key + "=")
		if args[i] == key and i + 1 < args.size() and not args[i + 1].begins_with("--"):
			return args[i + 1]
	return fallback


func _wait(seconds: float) -> void:
	await get_tree().create_timer(seconds).timeout


func _await_world(world: WorldGenerator, director: RunDirector) -> void:
	var deadline: int = Time.get_ticks_msec() + 30000
	while Time.get_ticks_msec() < deadline:
		if world != null and world.is_generated() and director != null and director.is_running():
			return
		await _wait(0.1)
	push_warning("shot: world generation timed out")


func _apply_hour(hour: float) -> void:
	if hour < 0.0:
		return
	var sky: EnvironmentController = get_tree().get_first_node_in_group("environment_controller") as EnvironmentController
	if sky != null:
		sky.hold_hour(hour)
		await _wait(0.7)


func _run() -> void:
	_out = _arg("--out", ProjectSettings.globalize_path("user://"))
	var made: int = DirAccess.make_dir_recursive_absolute(_out)
	if made != OK and made != ERR_ALREADY_EXISTS:
		push_warning("shot: could not make output folder %s (%s)" % [_out, error_string(made)])
	var shots: PackedStringArray = _arg("--shots", "lobby").split(",")
	if not _arg("--quality", "").is_empty():
		Quality.override_level(int(_arg("--quality", "2")))
	var wanted_hour: float = float(_arg("--hour", "-1"))
	_main = (load("res://scenes/main.tscn") as PackedScene).instantiate()
	add_child(_main)
	await _wait(1.5)
	if OS.get_cmdline_user_args().has("--no-hud"):
		(_main.get_node("HudLayer") as CanvasLayer).visible = false
	if shots.has("skein") or shots.has("skein_swing"):
		(get_tree().get_first_node_in_group("net_manager") as NetManager).rpc("_rpc_hero_pick", 2)
		await _wait(0.5)
	if shots.has("tempest") or shots.has("tempest_fight"):
		# Straight to the RPC: a dev render must not touch the saved profile.
		(get_tree().get_first_node_in_group("net_manager") as NetManager).rpc("_rpc_hero_pick", 1)
		await _wait(0.5)
	if shots.has("lobby"):
		await _apply_hour(wanted_hour)
		await _save("lobby")
	if shots.size() > 1 or shots[0] != "lobby":
		var started: int = Time.get_ticks_msec()
		var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
		var world: WorldGenerator = _world()
		director.set_sandbox(true)
		GameEvents.world_seed_ready.emit(int(_arg("--seed", "1337")), [] as Array[int])
		await _await_world(world, director)
		print("SHOT generate_ms=%d" % (Time.get_ticks_msec() - started))
		_camera = Camera3D.new()
		_camera.far = 2600.0
		_camera.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
		_camera.fov = 65.0
		add_child(_camera)
		await _wait(2.0)
	for shot: String in shots:
		_view = []
		if shot != "lobby":
			await _stage(shot)
			await _apply_hour(wanted_hour)
			await _save(shot)
	get_tree().quit()


func _world() -> WorldGenerator:
	return get_tree().get_first_node_in_group("world_generator") as WorldGenerator


func _on_ground(at: Vector3) -> Vector3:
	at.y = _world().get_terrain_height_at(at) + 0.3
	return at


func _look(from: Vector3, to: Vector3) -> void:
	from.y = maxf(from.y, _world().get_terrain_height_at(from) + 1.5)
	_view = [from, to]
	_camera.make_current()
	_camera.look_at_from_position(from, to)


func _stage(shot: String) -> void:
	var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
	var hero: PetrelHero = get_tree().get_first_node_in_group("heroes") as PetrelHero
	var world: WorldGenerator = _world()
	var sky: EnvironmentController = get_tree().get_first_node_in_group("environment_controller") as EnvironmentController
	match shot:
		"wilds", "canyons", "highlands", "rift", "storm":
			var biome: int = {"wilds": 1, "canyons": 2, "highlands": 3, "rift": 4, "storm": 1}[shot]
			var poi: Vector3 = world.get_pois_in(biome)[0]
			sky.snap_to({"rift": "cataclysm", "storm": "storm", "highlands": "golden", "canyons": "fractured", "wilds": "golden"}[shot])
			hero.global_position = _on_ground(poi + Vector3(6, 0, 16))
			_look(_on_ground(poi + Vector3(9.5, 0, 24)) + Vector3.UP * 3.0, poi + Vector3(0, 4.5, 0))
			await _wait(1.0)
		"map":
			var map: WorldMapOverlay = get_tree().get_first_node_in_group("world_map") as WorldMapOverlay
			# A crew of three, a ping, a boss on the march, a held outpost and a beaten boss, so every sign shows.
			director.rules.mark_beaten(&"HIVE_LORD")
			director.rules.found = [&"HIVE_LORD", &"SIEGE_CHIEFTAIN", &"RIFT_ARCHON"] as Array[StringName]
			var map_post: OutpostController = get_tree().get_first_node_in_group("outposts") as OutpostController
			if map_post != null:
				map_post.call("_apply_visual_state", true)
			director.challenge_lair(&"DINO_TYRANT").begin_settlement_march(Vector3.ZERO)
			hero.global_position = _on_ground(Vector3(190, 0, 60))
			map.drop_waypoint(Vector3(-140, 0, -230))
			map.toggle()
			await _wait(0.6)
			if _arg("--zoom", "") == "1":
				map.set("_span", 520.0)
				map.set("_centre", Vector2(60, 0))
				await _wait(0.3)
		"ping":
			var open_map: WorldMapOverlay = get_tree().get_first_node_in_group("world_map") as WorldMapOverlay
			if open_map.is_open():
				open_map.toggle()
			sky.snap_to("golden")
			(get_tree().get_first_node_in_group("ping_board") as PingBoard).ping(Vector3(-140, 0, -230))
			_look(_on_ground(Vector3(120, 0, 160)) + Vector3.UP * 6.0, Vector3(-140, 60, -230))
			await _wait(1.0)
		"square":
			# Close view of the open-air Living Village Square: hero showcases, launch bell, smithy and hearth.
			sky.snap_to("golden")
			_look(Vector3(3.5, 11.5, 27.5), Vector3(-0.5, 1.4, -2.5))
			await _wait(1.2)
		"airfield":
			# The paved front runway at z = 114: strip, hangar apron, control tower and parked plane.
			sky.snap_to("golden")
			var field_pos: Vector3 = Vector3(0.0, 0.0, 114.0)
			for site: Dictionary in world.get_plan().sites:
				if str(site["kind"]) == "airfield":
					field_pos = site["pos"]
					break
			_look(field_pos + Vector3(26.0, 10.0, -22.0), field_pos + Vector3(-10.0, 2.0, 14.0))
			await _wait(1.2)
		"village", "farmstead", "mining_camp", "sanctuary", "market_town", "border_fort", "elf_grove", "orc_hold", "human_haven", "bridge_stone_arch", "bridge_timber_rope", "lair_1", "lair_2", "lair_3":
			sky.snap_to("golden")
			var matched: bool = false
			for site: Dictionary in world.get_plan().sites:
				if str(site["type"]) == shot or str(site["kind"]) == shot or "lair_%d" % int(site.get("skulls", 0)) == shot:
					var at: Vector3 = site["pos"]
					var far: float = float(site["r"]) * 1.35 + 8.0
					_look(at + Vector3(0.45, 0.0, 1.0).rotated(Vector3.UP, float(site["yaw"])) * far + Vector3.UP * far * 0.55, at + Vector3.UP * 2.0)
					matched = true
					break
			if not matched:
				push_warning("shot: no site matched '%s'" % shot)
			await _wait(1.2)
		"moon":
			sky.snap_to("golden")
			var moon_hour: float = float(_arg("--hour", "23"))
			if moon_hour < 0.0:
				moon_hour = 23.0
			var up: Vector3 = DayClock.moon_way(moon_hour)
			var from: Vector3 = _on_ground(-Vector3(up.x, 0, up.z).normalized() * 120.0) + Vector3.UP * 9.0
			_look(from, from + (up - Vector3.UP * 0.22) * 100.0)
			await _wait(1.0)
		"style":
			# One of everything in one row, to judge whether it looks like one game.
			sky.snap_to("golden")
			var base: Vector3 = Vector3(0, 160, 300)
			var stage: StaticBody3D = StaticBody3D.new()
			stage.add_child(Fx.mesh(Fx.box(Vector3(70, 1, 40)), Fx.stone(Color(0.4, 0.42, 0.36), 0.4)))
			stage.add_child(Fx.box_collider(Vector3(70, 1, 40)))
			world.add_child(stage)
			stage.global_position = base + Vector3.DOWN * 0.5
			var house: StructureController = StructureController.new()
			house.setup("house_gabled_town", "intact", 900.0, 5)
			world.add_child(house)
			house.global_position = (base + Vector3(-13, 0, -9))
			var titan: BossBase = director.summon_boss(&"SIEGE_CHIEFTAIN", (base + Vector3(12, 0, -14)))
			titan.set_physics_process(false)
			for i: int in 6:
				var one: PetrelHero = Roster.hero_scene(i).instantiate() as PetrelHero
				one.setup(700 + i)
				world.add_child(one)
				one.global_position = (base + Vector3(-7.5 + i * 1.9, 0, 0))
				one.set_origin_tier(GameTypes.OriginTier.OMEGA_SUIT)
				one.set_physics_process(false)
			var row: Array[Node3D] = []
			for biome: int in 4:
				row.append(director.spawn_enemy((base + Vector3(-7.0 + biome * 2.6, 0, -4)), biome + 1, 0))
			var beast: EnemyBase = (load("res://scenes/enemies/enemy_base.tscn") as PackedScene).instantiate() as EnemyBase
			beast.setup(1, 0, false, 1.0, "wolf_mutated", 2)
			world.add_child(beast)
			beast.global_position = (base + Vector3(5.5, 0, -3))
			var dwarf: DwarfAlly = DwarfAlly.new()
			world.add_child(dwarf)
			dwarf.setup("dwarf_smith", (base + Vector3(5.5, 0, 0.5)))
			row.append_array([beast, dwarf])
			for who: Node3D in row:
				if who != null:
					who.set_physics_process(false)
			await _wait(1.5)
			for who: Node in get_tree().get_nodes_in_group("heroes"):
				(who as PetrelHero).get_animator().rotation.y = 0.0
			_look(base + Vector3(-1.5, 1.8, 7.0), base + Vector3(-1, 1.5, 0))
			await _wait(0.4)
		"coast":
			sky.snap_to("golden")
			_look(Vector3(0, 70, 840), Vector3(0, 20, 500))
			await _wait(1.0)
		"fight":
			sky.snap_to("golden")
			var at: Vector3 = world.get_spawn_points(1, 6)[int(_arg("--spot", "2"))]
			hero.global_position = at + Vector3(0, 3, 0)
			for i: int in 7:
				director.spawn_enemy(at + Vector3(6 + i % 3 * 2.4, 0.5, -4.0 + i * 1.7), 1 + i % 4, i)
			_look(at + Vector3(-6, 2.6, 5), at + Vector3(6, 1.2, -1))
			await _wait(1.2)
			VfxManager.explosion(at + Vector3(9, 0, 3), 5.0)
			await _wait(0.12)
		"titan":
			# Any titan as it stands in the open: --boss DINO_TYRANT
			sky.snap_to("golden")
			var any: BossBase = director.summon_boss(StringName(_arg("--boss", "DINO_TYRANT")), _on_ground(Vector3(-90, 0, 40)))
			any.set("_cooldowns", {})
			await _wait(1.5)
			for m: Node in get_tree().root.find_children("*", "MeshInstance3D", true, false):
				var box: AABB = (m as MeshInstance3D).global_transform * (m as MeshInstance3D).get_aabb()
				if (m as MeshInstance3D).is_visible_in_tree() and box.get_center().distance_to(any.global_position) < box.size.length() and box.size.length() > 60.0 and not str(m.get_path()).contains("Terrain"):
					print("BIG ", m.get_path(), box)
			_look(_on_ground(Vector3(-40, 0, 70)) + Vector3.UP * 8.0, Fx.center(any))
			await _wait(0.4)
		"colossus", "hive", "hive_lattice", "hive_crash", "archon", "archon_tide", "archon_sky":
			sky.snap_to("cataclysm" if shot == "colossus" else "arcane")
			director.summon_boss(&"ASHEN_COLOSSUS" if shot == "colossus" else (&"HIVE_LORD" if shot.begins_with("hive") else &"RIFT_ARCHON"), _on_ground(Vector3(-70, 0, 40)))
			director.get_boss().get("_cooldowns")["rush" if shot.begins_with("hive") else "blink"] = 99.0
			await _wait(6.0)
			var boss: BossBase = director.get_boss()
			var front: Vector3 = -boss.global_position.normalized()
			boss.set_physics_process(false)
			await _wait(0.2)
			var near: float = 30.0 if shot == "colossus" else 17.0
			if shot.begins_with("archon"):
				front = (front * Vector3(1, 0, 1)).normalized()
				boss.get("_model").rotation.y = atan2(front.x, front.z)
				await _wait(1.0)
			_look(boss.global_position + front * near + front.cross(Vector3.UP) * near * 0.45 + Vector3.UP * 7.0, boss.global_position + Vector3.UP * (10.0 if shot == "colossus" else 9.0))
			if shot == "archon":
				_look(Fx.center(boss) + front * 23.0 + front.cross(Vector3.UP) * 9.0 + Vector3.DOWN * 3.0, Fx.center(boss))
			if shot == "hive_lattice":
				boss.set_physics_process(true)
				boss.rpc("_rpc_attack", "lattice", boss.global_position)
				_look(boss.global_position + front * 34.0 + Vector3.UP * 16.0, boss.global_position + Vector3.UP * 5.0)
				await _wait(2.6)
			elif shot == "hive_crash":
				boss.set_physics_process(true)
				boss.rpc("_rpc_break_plate", 1)
				boss.rpc("_rpc_interrupt")
				_look(boss.global_position + front * 17.0 + front.cross(Vector3.UP) * 6.0 + Vector3.UP * 7.0, boss.global_position + Vector3.UP * 3.0)
				await _wait(2.6)
			elif shot == "archon_tide" or shot == "archon_sky":
				boss.set_physics_process(true)
				boss.skip_phase()
				if shot == "archon_sky":
					boss.skip_phase()
					await _wait(6.2)
					_look(Vector3(44, 14, 58), Vector3(0, 28, 0))
				else:
					hero.global_position = boss.global_position + front * 30.0
					boss.rpc("_rpc_attack", "raise", boss.global_position)
					_look(boss.global_position + front * 34.0 + Vector3.UP * 9.0, boss.global_position + Vector3.UP * 8.0)
					await _wait(2.4)
					_look(Fx.center(boss) + front * 30.0 + Vector3.DOWN * 5.0, boss.global_position + Vector3.UP * 9.0)
			await _wait(0.5)
		"tempest", "skein":
			sky.snap_to("golden")
			await _wait(0.5)
			hero = get_tree().get_first_node_in_group("heroes") as PetrelHero
			var at: Vector3 = world.get_spawn_points(1, 6)[1]
			hero.global_position = at + Vector3(0, 0.3, 0)
			hero.set_origin_tier(GameTypes.OriginTier.OMEGA_SUIT)
			await _wait(1.2)
			hero.get_animator().rotation.y = 0.0
			hero.set_physics_process(false)
			_look(hero.global_position + Vector3(1.5, 1.5, 3.0), hero.global_position + Vector3(0, 1.0, 0))
			await _wait(0.3)
		"tempest_fight":
			sky.snap_to("golden")
			hero = get_tree().get_first_node_in_group("heroes") as PetrelHero
			var at: Vector3 = world.get_spawn_points(1, 6)[2]
			hero.global_position = at + Vector3(0, 0.3, 0)
			hero.set_origin_tier(GameTypes.OriginTier.OMEGA_SUIT)
			for i: int in 6:
				director.spawn_enemy(at + Vector3(9 + i % 3 * 2.4, 0.5, -4.0 + i * 1.7), 1 + i % 4, 0)
			await _wait(1.0)
			_look(at + Vector3(-7, 3.4, 6), at + Vector3(6, 1.6, 0))
			hero.get_combat().apply_super_charge()
			(hero.get_combat() as TempestCombat).start_beam()
			await _wait(0.85)
		"skein_swing":
			sky.snap_to("golden")
			hero = get_tree().get_first_node_in_group("heroes") as PetrelHero
			hero.set_origin_tier(GameTypes.OriginTier.OMEGA_SUIT)
			hero.global_position = _on_ground(world.get_pois_in(1)[0] + Vector3(9, 0, 24)) + Vector3.UP * 14.0
			hero.velocity = Vector3(0, 0, -24)
			(hero as SkeinHero).start_swing(false)
			hero.get_camera_rig().activate()
			await _wait(0.9)
		"raiders":
			sky.snap_to("golden")
			var at: Vector3 = _on_ground(world.get_pois_in(1)[0] + Vector3(14, 0, 30))
			hero.global_position = at + Vector3(0, 0, -60)
			for i: int in 6:
				var mob: EnemyBase = director.spawn_enemy(at + Vector3(i * 1.8 - 4.5, 0.3, 0), 2 + i % 2, 0)
				mob.apply_stasis(0.0)
				mob.set_physics_process(false)
			await _wait(0.8)
			_look(at + Vector3(0, 1.8, 5.5), at + Vector3(0, 1.0, 0))
			await _wait(0.3)
		"hud":
			sky.snap_to("golden")
			var at: Vector3 = world.get_pois_in(1)[0]
			hero.global_position = _on_ground(at + Vector3(9, 0, 24)) + Vector3.UP * 3.0
			hero.set_state(GameTypes.MovementState.HOVER)
			hero.get_camera_rig().set_yaw(0.3)
			hero.get_camera_rig().activate()
			for i: int in 4:
				director.spawn_enemy(at + Vector3(i * 3 - 4, 0.5, 12), 1, i)
			await _wait(1.5)


func _save(shot: String) -> void:
	if not _view.is_empty():
		# The hero camera may have taken over in the meantime.
		_look(_view[0], _view[1])
		await _wait(0.1)
	await RenderingServer.frame_post_draw
	var path: String = _out.path_join("shot_%s.png" % shot)
	get_viewport().get_texture().get_image().save_png(path)
	print("SHOT %s fps=%d draw=%d prims=%d" % [path, Engine.get_frames_per_second(), RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME), RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME)])

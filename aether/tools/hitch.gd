extends Node

## Dev tool: worst frame after each kind of first-time event.
## godot --path aether --resolution 1600x900 res://tools/hitch.tscn -- --quality 0

var _worst: float = 0.0
var _last: int = 0


func _ready() -> void:
	_run.call_deferred()


func _process(_delta: float) -> void:
	var now: int = Time.get_ticks_usec()
	_worst = maxf(_worst, (now - _last) / 1000.0)
	_last = now


func _event(label: String, what: Callable, seconds: float = 1.5) -> void:
	_worst = 0.0
	_last = Time.get_ticks_usec()
	what.call()
	var script_ms: float = (Time.get_ticks_usec() - _last) / 1000.0
	await get_tree().create_timer(seconds).timeout
	print("HITCH %-14s worst frame %.1f ms (its script %.1f ms)" % [label, _worst, script_ms])


func _run() -> void:
	var args: PackedStringArray = OS.get_cmdline_user_args()
	if args.has("--quality"):
		Quality.override_level(int(args[args.find("--quality") + 1]))
	DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_DISABLED)
	add_child((load("res://scenes/main.tscn") as PackedScene).instantiate())
	await get_tree().create_timer(1.0).timeout
	var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
	director.set_sandbox(true)
	var world: WorldGenerator = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
	var started: int = Time.get_ticks_msec()
	GameEvents.world_seed_ready.emit(1337, [] as Array[int])
	while world != null and not world.is_generated():
		await get_tree().process_frame
	print("HITCH loading %d ms" % (Time.get_ticks_msec() - started))
	var hero: PetrelHero = get_tree().get_first_node_in_group("heroes") as PetrelHero
	var at: Vector3 = world.get_spawn_points(1, 6)[2]
	hero.recall_to(at + Vector3.UP)
	hero.debug_set_hp(99999.0)
	await get_tree().create_timer(2.0).timeout
	await _event("walking", func() -> void: pass)
	for biome: int in [1, 2, 3, 4]:
		await _event("raiders %d" % biome, func() -> void:
			for i: int in 6:
				director.spawn_enemy(at + Vector3(12, 1, 0).rotated(Vector3.UP, i * TAU / 6.0), biome, 0))
	await _event("explosion", func() -> void: VfxManager.explosion(at + Vector3(6, 0, 0), 5.0))
	await _event("beast dismember", func() -> void:
		var wolf: EnemyBase = director.spawn_beast(at + Vector3(8, 0.2, 0), 1, "wolf_mutated", 2)
		if wolf != null:
			wolf.apply_damage({"amount": 180.0, "source_peer_id": 1, "hit_position": wolf.global_position + Vector3(0.4, 0.5, 0.4), "source_tag": "test"}))
	await _event("house collapse", func() -> void:
		var h: StructureController = StructureController.new()
		h.setup("house_01", "intact", 100.0, 42)
		h.position = at + Vector3(-14, 0, 0)
		world.add_child(h)
		h.apply_damage({"amount": 200.0, "source_peer_id": 1, "hit_position": h.global_position, "source_tag": "test"}))
	await _event("outpost reclaim", func() -> void:
		var op: OutpostController = get_tree().get_first_node_in_group("outposts") as OutpostController
		if op != null:
			op.reclaim())
	var ledger: CookedLedger = CookedLedger.me()
	await _event("plate lost", func() -> void:
		ledger.call("_rpc_plates", 1, 1, 1)
		ledger.call("_rpc_lost", 1, 0, Vector3(6, 4, 0)))
	await _event("all plates lost", func() -> void:
		ledger.call("_rpc_plates", 1, CookedLedger.ALL, CookedLedger.ALL)
		for plate: int in CookedLedger.PLATES:
			ledger.call("_rpc_lost", 1, plate, Vector3(6, 4, 0)))
	await _event("comic word", func() -> void: CookedLedger.shout("BONK", at + Vector3.UP * 2.0))
	await _event("new suit", func() -> void: ledger.call("_rpc_plates", 1, 0, 0))
	await _event("report cards", func() -> void: ledger.show_cards())
	await _event("mass death", func() -> void: Fx.blast(get_tree(), [&"enemies"] as Array[StringName], at, 40.0, 9999.0, 30.0, 1, "test", false, true))
	for id: StringName in [&"ASHEN_COLOSSUS", &"HIVE_LORD", &"RIFT_ARCHON"]:
		await _event(String(id), func() -> void: director.summon_boss(id, at + Vector3(0, 0, -50)), 6.0)
	var boss: BossBase = director.get_boss()
	await _event("archon phase 2", func() -> void: boss.skip_phase(), 5.0)
	await _event("archon phase 3", func() -> void: boss.skip_phase(), 5.0)
	get_tree().quit()

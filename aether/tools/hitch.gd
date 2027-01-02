extends Node

## Dev tool: worst frame after each kind of first-time event.
## godot --path aether --resolution 1600x900 res://tools/hitch.tscn -- --quality 0
## `--tempest` plays Tempest's abilities instead of the general list, `--skein` Skein's ways to travel, `--petrel` Petrel's weapons.

var _worst: float = 0.0
var _last: int = 0
var _began: int = 0
var _label: String = ""
var _worst_at: float = 0.0


func _ready() -> void:
	_run.call_deferred()


func _process(_delta: float) -> void:
	var now: int = Time.get_ticks_usec()
	if (now - _last) / 1000.0 > _worst:
		_worst = (now - _last) / 1000.0
		_worst_at = (now - _began) / 1000000.0
	# Also between the events: a slow frame that belongs to none of them would otherwise be blamed on the next or missed.
	if _label != "" and (now - _last) / 1000.0 > 80.0:
		print("HITCH SLOW %.1f ms, %.2f s after '%s' began, %.1f s into the session" % [(now - _last) / 1000.0, (now - _began) / 1000000.0, _label, now / 1000000.0])
	_last = now


func _event(label: String, what: Callable, seconds: float = 1.5) -> void:
	_worst = 0.0
	_last = Time.get_ticks_usec()
	_began = _last
	_label = label
	what.call()
	var script_ms: float = (Time.get_ticks_usec() - _last) / 1000.0
	await get_tree().create_timer(seconds).timeout
	print("HITCH %-14s worst frame %.1f ms after %.2f s (its script %.1f ms)" % [label, _worst, _worst_at, script_ms])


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
	if args.has("--tempest"):
		await _tempest(director, at)
		get_tree().quit()
		return
	if args.has("--petrel"):
		await _petrel(director, at)
		get_tree().quit()
		return
	if args.has("--skein"):
		await _skein(director, at)
		get_tree().quit()
		return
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
	for fin_round: int in 2:
		var target: EnemyBase = _weak_foe(director, hero)
		await get_tree().create_timer(0.3).timeout
		var fin_label: String = "finisher (first)" if fin_round == 0 else "finisher (2nd)"
		await _event(fin_label, func() -> void: hero.get_combat().finish(), 2.0)
		await get_tree().create_timer(0.4).timeout
		if is_instance_valid(target):
			target.queue_free()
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


## A raider on 10% health right in front of the hero, standing still for the finisher.
func _weak_foe(director: RunDirector, hero: PetrelHero) -> EnemyBase:
	var ahead: Vector3 = Vector3(sin(hero.get_facing()), 0.0, cos(hero.get_facing()))
	var foe: EnemyBase = director.spawn_enemy(hero.global_position + ahead * 2.7, 1, 0)
	if foe != null:
		foe.set_physics_process(false)
		foe.set_max_hp(1000.0)
		foe.set_modifiers(0.0, 0.0, 0.0)
		foe.apply_damage({"amount": 930.0, "source_peer_id": hero.get_peer_id(), "source_tag": "test"})
	return foe


## Each ability twice: the first use shows what the warm-up missed, the second what it costs for real.
func _tempest(director: RunDirector, at: Vector3) -> void:
	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	if not net.sandbox_switch_hero(1):
		print("HITCH FAIL no Tempest")
		return
	await get_tree().create_timer(1.5).timeout
	var hero: TempestHero = net.get_local_hero() as TempestHero
	hero.recall_to(at + Vector3.UP)
	hero.debug_set_hp(99999.0)
	await get_tree().create_timer(1.5).timeout
	var combat: TempestCombat = hero.get_combat() as TempestCombat
	await _event("standing", func() -> void: pass)
	# The first death of a session has its own cost, whoever deals it: taken here so that it is not blamed on an ability.
	var raider: EnemyBase = director.spawn_enemy(hero.global_position + Vector3(0.0, 1.0, -6.0), 1, 0)
	await get_tree().create_timer(1.0).timeout
	await _event("first kill", func() -> void:
		raider.apply_damage({"amount": 9999.0, "source_peer_id": 1, "hit_position": raider.global_position + Vector3.UP, "source_tag": "storm_hammer"}), 2.0)
	# Stage 4: accelerating throw into the ground, embed, then wrench recall home.
	_aim_down(hero, 5.0)
	await _event("throw embed", combat.throw_hammer, 1.5)
	var axe: StormHammer = combat.get_hammer()
	if axe != null and axe.is_embedded():
		print("HITCH axe embedded jam %.2f" % axe.get_jam())
	await _event("wrench recall", func() -> void: combat.recall_hammer(false), 2.5)
	await _until_hammer_home(combat)
	for i: int in 4:
		director.spawn_enemy(hero.global_position + Vector3(5.0, 1.0, i * 2.0), 1, 0)
	await get_tree().create_timer(1.0).timeout
	await _event("four die", func() -> void: Fx.blast(get_tree(), [&"enemies"] as Array[StringName], hero.global_position, 40.0, 9999.0, 30.0, 1, "storm_hammer", false, true), 2.0)
	for pass_no: int in 2:
		for i: int in 8:
			director.spawn_enemy(hero.global_position + Vector3(5.0, 1.0, 0.0).rotated(Vector3.UP, i * TAU / 8.0), 1, 0)
		await get_tree().create_timer(1.5).timeout
		for beat: int in 3:
			await _event("swing %d" % (beat + 1), combat.swing, 0.9)
		combat.energy = 100.0
		await _event("throw", combat.throw_hammer, 2.5)
		combat.cooldowns["q"] = 0.0
		combat.energy = 100.0
		await _event("storm lance", combat.ability_q, 2.5)
		combat.cooldowns["e"] = 0.0
		combat.energy = 100.0
		await _event("stormfall", combat.ability_e, 2.5)
		await _until_landed(combat)
		hero.apply_super_charge()
		await _event("odinforce", combat.start_beam, 4.0)
		combat.cooldowns["q"] = 0.0
		combat.cooldowns["e"] = 0.0
		combat.energy = 100.0
		await _event("odin lance", combat.ability_q, 2.5)
		combat.cooldowns["e"] = 0.0
		combat.energy = 100.0
		await _event("odin stormfall", combat.ability_e, 2.5)
		await _until_landed(combat)
		await _until_calm(combat)
	print("HITCH cape %.2f ms per frame" % (hero.get_animator() as TempestAnimator).get_cape().get_cost_ms())


## Every weapon twice, in the air over the village.
func _petrel(director: RunDirector, at: Vector3) -> void:
	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	net.sandbox_switch_hero(0)
	await get_tree().create_timer(1.0).timeout
	var hero: PetrelHero = net.get_local_hero() as PetrelHero
	hero.debug_set_hp(99999.0)
	var combat: PetrelCombat = hero.get_combat() as PetrelCombat
	var raider: EnemyBase = director.spawn_enemy(at + Vector3(0.0, 1.0, -6.0), 1, 0)
	await get_tree().create_timer(1.0).timeout
	await _event("first kill", func() -> void:
		raider.apply_damage({"amount": 9999.0, "source_peer_id": 1, "hit_position": raider.global_position + Vector3.UP, "source_tag": "repulsor"}), 2.0)
	for pass_no: int in 2:
		hero.recall_to(at + Vector3.UP * 9.0)
		await get_tree().create_timer(0.3).timeout
		hero.set_state(GameTypes.MovementState.HOVER)
		var ahead: Vector3 = hero.get_aim_direction() * Vector3(1.0, 0.0, 1.0)
		for i: int in 6:
			var foe: EnemyBase = director.spawn_enemy(at + ahead.normalized() * (16.0 + 5.0 * i) + Vector3(i % 3 - 1, 1.0, 0.0), 1, 0)
			foe.set_max_hp(900.0)
		await get_tree().create_timer(1.5).timeout
		combat.energy = 100.0
		await _event("hover", func() -> void: pass, 1.0)
		await _event("pulses", func() -> void: Input.action_press("fire_repulsor"), 1.2)
		Input.action_release("fire_repulsor")
		combat.energy = 100.0
		await _event("salvo", func() -> void: combat.fire_salvo(false), 2.5)
		combat.cooldowns["q"] = 0.0
		combat.energy = 100.0
		await _event("nova", combat.ability_q, 1.5)
		combat.set("_ult_cd", 0.0)
		combat.energy = 100.0
		combat.set_beam_charge(1.0)
		await _event("unibeam", combat.start_beam, 5.0)
		combat.cooldowns["e"] = 0.0
		combat.energy = 100.0
		await _event("unibooster", combat.ability_e, 1.5)
		await _event("ride ends", combat.ability_e, 1.0)
		combat.cooldowns["q"] = 0.0
		combat.energy = 100.0
		await _event("refocuser", func() -> void:
			combat.ability_q()
			get_tree().create_timer(0.45).timeout.connect(func() -> void: combat.fire_pulse()), 2.0)
		if combat.is_refocuser_active():
			combat.ability_q()
		await get_tree().create_timer(0.2).timeout
		combat.set("_ult_cd", 0.0)


## On real keys. Twice, for the same reason.
func _skein(director: RunDirector, at: Vector3) -> void:
	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	if not net.sandbox_switch_hero(2):
		print("HITCH FAIL no Skein")
		return
	await get_tree().create_timer(1.5).timeout
	var hero: SkeinHero = net.get_local_hero() as SkeinHero
	hero.recall_to(at + Vector3.UP)
	hero.debug_set_hp(99999.0)
	await get_tree().create_timer(1.5).timeout
	# The first death of a session has its own cost, whoever deals it (see _tempest).
	var raider: EnemyBase = director.spawn_enemy(hero.global_position + Vector3(0.0, 1.0, -6.0), 1, 0)
	await get_tree().create_timer(1.0).timeout
	await _event("first kill", func() -> void:
		raider.apply_damage({"amount": 9999.0, "source_peer_id": 1, "hit_position": raider.global_position + Vector3.UP, "source_tag": "zip_kick"}), 2.0)
	hero.cost_peak_ms = 0.0
	for pass_no: int in 2:
		await _event("standing", func() -> void: pass)
		await _event("skip, swing", func() -> void:
			Input.action_press("move_forward")
			Input.action_press("fire_repulsor"), 6.0)
		await _event("let go, land", func() -> void:
			Input.action_release("fire_repulsor")
			Input.action_release("move_forward"), 2.5)
		await _event("glide", func() -> void:
			hero.recall_to(hero.global_position + Vector3.UP * 50.0)
			Input.action_press("move_forward")
			Input.action_press("fire_missiles"), 3.0)
		Input.action_release("fire_missiles")
		Input.action_release("move_forward")
		hero.recall_to(at + Vector3.UP)
		await get_tree().create_timer(1.0).timeout
		var ahead: Vector3 = SkeinMotor.flat(-hero.get_camera_rig().get_camera().global_basis.z).normalized()
		var foe: EnemyBase = director.spawn_enemy(hero.global_position + ahead * 16.0 + Vector3.UP, 1, 0)
		await get_tree().create_timer(1.0).timeout
		await _event("zip kick", func() -> void:
			if is_instance_valid(foe):
				var to: Vector3 = Fx.center(foe) - hero.get_camera_rig().get_camera().global_position
				hero.get_camera_rig().set_yaw(atan2(-to.x, -to.z))
				hero.get_camera_rig().set("_pitch", atan2(to.y, Vector2(to.x, to.z).length()))
			await get_tree().create_timer(0.15).timeout
			Input.action_press("fire_repulsor"), 2.0)
		Input.action_release("fire_repulsor")
		print("HITCH her movement %.2f ms per tick, worst %.2f ms" % [hero.cost_ms, hero.cost_peak_ms])
		hero.cost_peak_ms = 0.0


## Looks down at the ground ahead so the thrown axe embeds instead of sailing into open air.
func _aim_down(hero: PetrelHero, ahead_m: float) -> void:
	var fwd: Vector3 = hero.global_basis.z * -1.0
	fwd.y = 0.0
	fwd = fwd.normalized() if fwd.length_squared() > 0.001 else Vector3.FORWARD
	var target: Vector3 = hero.ground_point(hero.global_position + fwd * ahead_m) + Vector3.UP * 0.05
	var rig: HeroCamera = hero.get_camera_rig()
	var to: Vector3 = target - rig.get_camera().global_position
	rig.set_yaw(atan2(-to.x, -to.z))
	rig.set("_pitch", atan2(to.y, Vector2(to.x, to.z).length()))
	hero.face_aim(0.2)


func _until_hammer_home(combat: TempestCombat) -> void:
	var end: int = Time.get_ticks_msec() + 4000
	while not combat.has_hammer() and Time.get_ticks_msec() < end:
		await get_tree().process_frame


func _until_landed(combat: TempestCombat) -> void:
	var end: int = Time.get_ticks_msec() + 3000
	while combat.is_stormfalling() and Time.get_ticks_msec() < end:
		await get_tree().process_frame


## Waits the Odinforce out; its end (the helmet shatters) is an event of its own.
func _until_calm(combat: TempestCombat) -> void:
	_worst = 0.0
	var end: int = Time.get_ticks_msec() + 20000
	while combat.is_odinforce() and Time.get_ticks_msec() < end:
		await get_tree().process_frame
	await get_tree().create_timer(1.0).timeout
	print("HITCH %-14s worst frame %.1f ms" % ["odin runs, ends", _worst])

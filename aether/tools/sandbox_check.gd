extends Node

## Headless verification for the flat-plane Sandbox arena. Boots the real main scene, enters Sandbox mode and
## checks arena setup, hero grounding, instant hero switching, Mark/auto-level controls, target spawning/clearing,
## terrain collision under ground_point(), reset_position() and the "no saves" rule.
## Run: godot --headless --path aether res://tools/sandbox_check.tscn

var _passed: int = 0
var _failed: int = 0


func _ready() -> void:
	_run.call_deferred()


func _check(ok: bool, label: String, detail: String = "") -> void:
	if ok:
		_passed += 1
		print("SANDBOX CHECK PASS %s%s" % [label, ("  [" + detail + "]") if not detail.is_empty() else ""])
	else:
		_failed += 1
		print("SANDBOX CHECK FAIL %s%s" % [label, ("  [" + detail + "]") if not detail.is_empty() else ""])


func _until(done: Callable, seconds: float) -> bool:
	var end: int = Time.get_ticks_msec() + int(seconds * 1000.0)
	while Time.get_ticks_msec() < end:
		if bool(done.call()):
			return true
		await get_tree().physics_frame
	return bool(done.call())


func _frames(count: int) -> void:
	for i: int in count:
		await get_tree().physics_frame


func _hero(net: NetManager) -> PetrelHero:
	return net.get_local_hero() as PetrelHero if net != null else null


func _run() -> void:
	var packed: PackedScene = load("res://scenes/main.tscn") as PackedScene
	if packed == null:
		_check(false, "boot", "could not load res://scenes/main.tscn")
		_summary()
		get_tree().quit(1)
		return
	var main: Node = packed.instantiate()
	add_child(main)
	await get_tree().create_timer(0.6).timeout
	if not main.has_method("enter_sandbox"):
		_check(false, "boot", "main scene has no enter_sandbox()")
		_summary()
		get_tree().quit(1)
		return
	main.call("enter_sandbox")

	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
	var world: WorldGenerator = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
	var lobby: LobbyController = get_tree().get_first_node_in_group("lobby_controller") as LobbyController
	var booted: bool = await _until(func() -> bool:
		return get_tree().get_first_node_in_group("sandbox_mode") != null \
			and net != null and net.get_local_hero() != null \
			and world != null and world.is_sandbox_flat() \
			and director != null and director.is_sandbox() \
			and lobby != null and not lobby.visible
	, 6.0)
	_check(booted, "boot sandbox mode", "world=%s director=%s lobby_visible=%s" % [str(world != null), str(director != null), str(lobby.visible if lobby != null else true)])
	if not booted:
		_summary()
		get_tree().quit(1)
		return
	var sandbox: Node = get_tree().get_first_node_in_group("sandbox_mode") as Node
	await _frames(10)

	# 1. Arena setup
	_check(world.is_sandbox_flat(), "1 world.is_sandbox_flat")
	var terrain_y: float = world.get_terrain_height_at(Vector3(30.0, 0.0, -25.0))
	_check(is_zero_approx(terrain_y), "1 flat terrain height", "y=%.4f" % terrain_y)
	_check(lobby != null and not lobby.visible, "1 lobby hidden", "visible=%s" % str(lobby.visible if lobby != null else true))
	_check(director.is_sandbox(), "1 director.is_sandbox")

	# 2. Hero starts on/above flat ground and stays there
	var hero: PetrelHero = _hero(net)
	_check(hero != null and hero.global_position.y >= -0.1, "2 hero starts on flat ground", "pos=%s" % _fmt(hero.global_position if hero != null else Vector3.ZERO))
	await _frames(20)
	hero = _hero(net)
	_check(hero != null and hero.global_position.y >= -0.1, "2 hero stays above ground after 20 frames", "pos=%s" % _fmt(hero.global_position if hero != null else Vector3.ZERO))

	# 3. Instant hero switching keeps position on the flat floor
	var spot: Vector3 = Vector3(12.0, 0.25, -8.0)
	var swaps: Array = [[1, "Tempest"], [2, "Skein"], [0, "Petrel"]]
	for entry: Array in swaps:
		var index: int = int(entry[0])
		var hero_name: String = str(entry[1])
		var before: PetrelHero = _hero(net)
		if before != null:
			before.recall_to(spot)
		await get_tree().physics_frame
		sandbox.call("switch_hero", index)
		await _frames(15)
		var local_peer: int = net.get_local_peer_id()
		var pick: int = net.get_hero_pick(local_peer)
		var pick_peer1: int = net.get_hero_pick(1)
		var after: PetrelHero = _hero(net)
		var pos: Vector3 = after.global_position if after != null else Vector3(0.0, -100.0, 0.0)
		_check(pick == index and pick_peer1 == index, "3 switch to %s pick" % hero_name, "peer=%d pick=%d peer1_pick=%d" % [local_peer, pick, pick_peer1])
		_check(after != null and absf(pos.x - spot.x) <= 0.75 and absf(pos.z - spot.z) <= 0.75, "3 switch to %s keeps position" % hero_name, "pos=%s" % _fmt(pos))
		_check(after != null and pos.y >= -0.1, "3 switch to %s stays on floor" % hero_name, "y=%.3f" % pos.y)

	# 4. Level control
	sandbox.call("set_mark_level", 0)
	hero = _hero(net)
	_check(hero != null and hero.get_origin_tier() == 0, "4 set_mark_level(0)", "tier=%d" % (hero.get_origin_tier() if hero != null else -1))
	sandbox.call("set_mark_level", 2)
	hero = _hero(net)
	_check(hero != null and hero.get_origin_tier() == 2, "4 set_mark_level(2)", "tier=%d" % (hero.get_origin_tier() if hero != null else -1))
	sandbox.call("set_auto_level", true)
	_check(bool(sandbox.call("is_auto_level")), "4 set_auto_level(true)")
	sandbox.call("set_auto_level", false)
	_check(not bool(sandbox.call("is_auto_level")), "4 set_auto_level(false)")

	# 5. Targets and clear
	await get_tree().process_frame
	var base: Dictionary = sandbox.call("get_live_counts") as Dictionary
	var enemies_before: int = int(base.get("enemies", 0))
	var small: EnemyBase = sandbox.call("spawn_small_enemy") as EnemyBase
	var after_small: Dictionary = sandbox.call("get_live_counts") as Dictionary
	_check(small != null and int(after_small.get("enemies", 0)) == enemies_before + 1, "5 spawn_small_enemy adds 1", "enemies=%d" % int(after_small.get("enemies", 0)))
	var pack: Array = sandbox.call("spawn_enemy_pack", 4) as Array
	var after_pack: Dictionary = sandbox.call("get_live_counts") as Dictionary
	_check(pack.size() == 4 and int(after_pack.get("enemies", 0)) == enemies_before + 5, "5 spawn_enemy_pack(4) adds 4", "pack=%d enemies=%d" % [pack.size(), int(after_pack.get("enemies", 0))])
	var boss: BossBase = sandbox.call("spawn_boss", &"ASHEN_COLOSSUS") as BossBase
	var after_boss: Dictionary = sandbox.call("get_live_counts") as Dictionary
	_check(boss != null and int(after_boss.get("bosses", 0)) == 1, "5 spawn_boss(ASHEN_COLOSSUS)", "bosses=%d" % int(after_boss.get("bosses", 0)))
	sandbox.call("clear_all_enemies")
	await get_tree().process_frame
	await get_tree().process_frame
	await _frames(2)
	var cleared: Dictionary = sandbox.call("get_live_counts") as Dictionary
	_check(int(cleared.get("enemies", 0)) == 0 and int(cleared.get("bosses", 0)) == 0, "5 clear_all_enemies clears", "enemies=%d bosses=%d" % [int(cleared.get("enemies", 0)), int(cleared.get("bosses", 0))])

	# 6. Terrain attack sanity: ground_point() finds the flat floor at y = 0
	await _frames(2)
	hero = _hero(net)
	var ground: Vector3 = hero.ground_point(Vector3(10.0, 5.0, 10.0)) if hero != null else Vector3.INF
	_check(absf(ground.y) <= 0.1, "6 ground_point hits flat floor", "y=%.3f" % ground.y)

	# 7. reset_position returns hero home
	sandbox.call("reset_position")
	await _frames(10)
	hero = _hero(net)
	var home: Vector3 = hero.global_position if hero != null else Vector3(0.0, -100.0, 0.0)
	_check(hero != null and absf(home.x) <= 0.5 and absf(home.z) <= 0.5 and home.y >= -0.1 and home.y <= 0.75, "7 reset_position returns home", "pos=%s" % _fmt(home))

	# 8. No saves in sandbox & unified LMB/RMB/Q/E/X input contract
	_check(not net._can_save(), "8 net._can_save() is false")
	_check(InputMap.has_action("special_q") and InputMap.has_action("special_e") and not InputMap.has_action("weapon_slot_1") and not InputMap.has_action("weapon_slot_2"),
		"8 unified LMB/RMB/Q/E/X input contract")

	# 9. Stage 1 Tweak World: all 7 enemy types, all 8 bosses, training dummy, visual card panel (collapsed, no dropdowns, no F-keys)
	var enemy_cat: Array = sandbox.call("get_enemy_catalog") as Array
	var boss_cat: Array = sandbox.call("get_boss_catalog") as Array
	_check(enemy_cat.size() == 7, "9 enemy catalog has all 7 types", "count=%d" % enemy_cat.size())
	_check(boss_cat.size() == 8, "9 boss catalog has all 8 bosses", "count=%d" % boss_cat.size())
	sandbox.call("clear_all_enemies")
	await _frames(2)
	var types_ok: int = 0
	for entry: Variant in enemy_cat:
		var g: int = int((entry as Dictionary).get("gimmick", 0))
		var spawned: Array = sandbox.call("spawn_enemy_type", g, 1) as Array
		if spawned.size() == 1:
			types_ok += 1
	_check(types_ok == 7, "9 spawn_enemy_type spawns all 7 enemy types", "ok=%d/7" % types_ok)
	var dummy: EnemyBase = sandbox.call("spawn_training_dummy") as EnemyBase
	_check(dummy != null and dummy.get_max_hp() >= 1000.0, "9 spawn_training_dummy spawns durable target")
	sandbox.call("clear_all_enemies")
	await _frames(2)

	# Verify SandboxPanel UI structure directly (collapsed default, edge button, 6 hero cards, 9 spawn cards, 8 boss cards, zero OptionButtons, F1 ignored)
	var panel: SandboxPanel = SandboxPanel.new()
	add_child(panel)
	panel.bind(sandbox)
	await get_tree().process_frame
	var card_counts: Dictionary = panel.get_card_counts()
	var dropdowns: Array[Node] = panel.find_children("*", "OptionButton", true, false)
	var edge_btn: Node = panel.find_child("EdgeToggleButton", true, false)
	var old_hint: Node = panel.find_child("CollapsedHint", true, false)
	_check(not panel.is_open() and edge_btn != null and old_hint == null, "9 panel starts collapsed with edge button (no TAB text clutter)")
	_check(dropdowns.is_empty(), "9 panel has zero dropdown OptionButtons", "dropdowns=%d" % dropdowns.size())
	_check(int(card_counts.get("heroes", 0)) == 6 and int(card_counts.get("enemies", 0)) == 9 and int(card_counts.get("bosses", 0)) == 8,
		"9 visual cards cover 6 heroes, 7 enemies+pack+dummy, 8 bosses", "counts=%s" % str(card_counts))
	var f1_ev: InputEventKey = InputEventKey.new()
	f1_ev.keycode = KEY_F1
	f1_ev.physical_keycode = KEY_F1
	f1_ev.pressed = true
	panel._input(f1_ev)
	_check(not panel.is_open(), "9 F1 key does not open Tweak World panel (no F-keys)")
	panel.set_open(true)
	_check(panel.is_open(), "9 panel opens cleanly")
	panel.set_open(false)
	panel.queue_free()

	# Hot-reload tunables & extras
	var reloaded: Variant = sandbox.call("reload_tunables")
	_check(bool(reloaded), "9 sandbox.reload_tunables() reloads grit.json", "ret=%s path=%s exists=%s count=%d" % [str(reloaded), GritConfig.active_path(), str(FileAccess.file_exists(GritConfig.active_path())), GritConfig.get_reload_count()])
	sandbox.call("set_god_mode", true)
	sandbox.call("set_difficulty_mult", 1.5)
	sandbox.call("set_damage_numbers", false)
	sandbox.call("cycle_sky")
	_check(bool(sandbox.call("is_god_mode")) and is_equal_approx(float(sandbox.call("get_difficulty_mult")), 1.5) and not bool(sandbox.call("is_damage_numbers")),
		"9 extras (god mode, difficulty, damage numbers, sky cycle) work")

	# 10. Stage 4 Petrel suit checks (no jetpack, palm/boot/back-port thrusters + guard shield)
	sandbox.call("switch_hero", 0)
	await _frames(6)
	var petrel: PetrelHero = _hero(net)
	var p_anim: HeroRigAnimator = petrel.get_animator() if petrel != null else null
	var p_thr: Dictionary = p_anim.get_thruster_nodes() if p_anim != null else {}
	_check(p_anim != null and not p_anim.has_jetpack_attachment() and int(p_thr.get("boots", 0)) == 2 and int(p_thr.get("palms", 0)) == 2 and int(p_thr.get("back_ports", 0)) == 2,
		"10 Petrel has no jetpack and has boot/palm/back-port thrusters", "thr=%s" % str(p_thr))

	_summary()
	get_tree().quit(0 if _failed == 0 else 1)


func _fmt(at: Vector3) -> String:
	return "(%.2f, %.2f, %.2f)" % [at.x, at.y, at.z]


func _summary() -> void:
	if _failed == 0:
		print("SANDBOX CHECK PASS total=%d" % _passed)
	else:
		print("SANDBOX CHECK FAIL passed=%d failed=%d" % [_passed, _failed])

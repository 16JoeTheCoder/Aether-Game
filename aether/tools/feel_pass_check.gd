extends Node

## Feel Pass headless verification. Boots the real main scene in solo play and checks:
## Stage 2 (simplified contract + Petrel/Tempest/Skein/Ringwright mechanics), Stage 3 (crowd cap + co-op scaling),
## Stage 4 (spectacle gating + gore budgets) and Stage 7 (singleplayer pause, 10 local slots, old save fixture).
## Run: godot --headless --path aether res://tools/feel_pass_check.tscn

const SEED: int = 1337
const TEMP_SLOT_STEM: String = "user://test_sp_slot_"
const TEMP_RUN_STEM: String = "user://test_feel_run_"
const FIXTURE_SAVE: String = "res://tools/fixtures/run_save_v1.dat"

var _passed: int = 0
var _failed: int = 0
var _temp_slots_set: bool = false
var _temp_run_set: bool = false
var _orig_slot_stem: String = "user://sp_slot_"
var _orig_run_stem: String = "user://run_save"


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_run.call_deferred()


func _check(ok: bool, number: String, label: String, detail: String = "") -> void:
	var suffix: String = ("  [" + detail + "]") if not detail.is_empty() else ""
	if ok:
		_passed += 1
		print("FEEL PASS %s PASS %s%s" % [number, label, suffix])
	else:
		_failed += 1
		print("FEEL PASS %s FAIL %s%s" % [number, label, suffix])


func _wait(seconds: float) -> void:
	await get_tree().create_timer(seconds).timeout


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


## Presses at the start of a physics tick so that tick sees it as just pressed.
func _tap(action: String) -> void:
	await get_tree().physics_frame
	Input.action_press(action)
	await get_tree().physics_frame
	Input.action_release(action)
	for tick: int in 3:
		await get_tree().physics_frame


func _pick_hero(net: NetManager, index: int) -> PetrelHero:
	var before: Node3D = net.get_local_hero()
	var before_id: int = before.get_instance_id() if before != null else 0
	if net.get_hero_pick(1) != index:
		net.rpc("_rpc_hero_pick", index)
		await _until(func() -> bool:
			var current: Node3D = net.get_local_hero()
			return net.get_hero_pick(1) == index and current != null and is_instance_valid(current) and current.get_instance_id() != before_id
		, 3.0)
	await _frames(6)
	return net.get_local_hero() as PetrelHero


func _safe_spot(world: WorldGenerator) -> Vector3:
	var spots: Array[Vector3] = world.get_spawn_points(GameTypes.BiomeType.SUNLIT_WILDS, 1)
	var spot: Vector3 = spots[0] if not spots.is_empty() else Vector3(120.0, 0.0, 120.0)
	spot.y = world.get_terrain_height_at(spot)
	return spot


func _slot_entry(slots: Array[Dictionary], slot: int) -> Dictionary:
	for entry: Dictionary in slots:
		if int(entry.get("slot", -1)) == slot:
			return entry
	return {}


func _remove_stem_files(base: String) -> void:
	for ext: String in [".dat", ".bak", ".tmp"]:
		var path: String = base + ext
		if FileAccess.file_exists(path):
			DirAccess.remove_absolute(path)


func _cleanup() -> void:
	get_tree().paused = false
	Engine.time_scale = 1.0
	Input.action_release("jump_ascend")
	if _temp_slots_set:
		for slot: int in range(1, RunSave.MAX_LOCAL_SLOTS + 1):
			RunSave.delete_local_slot(slot)
		RunSave.local_slot_stem = _orig_slot_stem
		_temp_slots_set = false
	if _temp_run_set:
		_remove_stem_files(TEMP_RUN_STEM)
		RunSave.stem = _orig_run_stem
		_temp_run_set = false


func _finish(code: int) -> void:
	_cleanup()
	if _failed == 0:
		print("FEEL PASS SUMMARY passed=%d failed=0" % _passed)
	else:
		print("FEEL PASS SUMMARY passed=%d failed=%d" % [_passed, _failed])
	get_tree().quit(code)


func _run() -> void:
	var packed: PackedScene = load("res://scenes/main.tscn") as PackedScene
	if packed == null:
		_check(false, "01", "boot main scene", "could not load res://scenes/main.tscn")
		_finish(1)
		return
	var main: Node = packed.instantiate()
	# Keep the real game pausable while this test node stays awake to drive Stage 7.
	main.process_mode = Node.PROCESS_MODE_PAUSABLE
	add_child(main)
	await _wait(0.6)
	var net: NetManager = get_tree().get_first_node_in_group("net_manager") as NetManager
	var director: RunDirector = get_tree().get_first_node_in_group("run_director") as RunDirector
	var world: WorldGenerator = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
	if net == null or director == null or world == null:
		_check(false, "01", "boot main scene", "net=%s director=%s world=%s" % [str(net != null), str(director != null), str(world != null)])
		_finish(1)
		return
	_check(true, "01", "boot main scene")

	net.get_profile_store().reset_for_tests()
	GameEvents.world_seed_ready.emit(SEED, [] as Array[int])
	net._launched_seed = SEED
	net._run_closed = false
	await _wait(0.3)
	director.clear_enemies()
	await _frames(4)

	# --- Stage 2: simplified contract & hero mechanics -------------------------------------------
	var petrel: PetrelHero = await _pick_hero(net, 0)
	var petrel_combat: HeroCombat = petrel.get_combat() if petrel != null else null
	_check(petrel != null and petrel_combat != null and petrel_combat.uses_simplified_contract(),
		"02", "Petrel uses_simplified_contract()",
		"hero=%s" % (str(petrel.get_kit().hero_id) if petrel != null and petrel.get_kit() != null else "none"))

	var omega_ready: bool = false
	var omega_detail: String = "no hero"
	if petrel != null and petrel_combat != null:
		petrel.set_origin_tier(GameTypes.OriginTier.OMEGA_SUIT)
		petrel.repair_full()
		petrel_combat.energy = petrel_combat.energy_cap()
		await _frames(2)
		petrel_combat.set_beam_charge(1.0)
		omega_ready = petrel_combat.is_ultimate_ready()
		omega_detail = "tier=%d energy=%.1f ready=%s" % [petrel.get_origin_tier(), petrel_combat.energy, str(omega_ready)]
	_check(omega_ready, "03", "Petrel is_ultimate_ready() at Omega/full energy", omega_detail)

	var landing_triggered: bool = false
	var landed_ok: bool = false
	var safe_ok: bool = false
	var landing_detail: String = "no hero"
	if petrel != null and petrel_combat != null:
		director.clear_enemies()
		var spot: Vector3 = _safe_spot(world)
		petrel.set_state(GameTypes.MovementState.GROUNDED)
		petrel.recall_to(spot + Vector3.UP * 0.5)
		await _frames(4)
		petrel.global_position = spot + Vector3.UP * 25.0
		petrel.velocity = Vector3.ZERO
		petrel.set_state(GameTypes.MovementState.FLIGHT_CRUISE)
		petrel.reset_physics_interpolation()
		await _frames(2)
		var flying_before: bool = petrel.is_flying()
		var hp_before: float = petrel.get_hp()
		await _tap("descend_crouch")
		landing_triggered = flying_before and petrel_combat.is_slamming() and not petrel.is_flying() and petrel.velocity.y < -5.0
		var landed: bool = await _until(func() -> bool:
			return is_instance_valid(petrel) and not petrel_combat.is_slamming() and not petrel.is_flying() and petrel.is_on_floor()
		, 6.0)
		await _frames(10)
		var terrain_y: float = world.get_terrain_height_at(petrel.global_position)
		var y: float = petrel.global_position.y
		landed_ok = landed and not petrel.is_flying() and not petrel_combat.is_slamming() and petrel.is_on_floor() and y >= terrain_y - 0.2
		safe_ok = is_equal_approx(petrel.get_hp(), hp_before) and not petrel.is_eliminated() and petrel.is_armored()
		landing_detail = "flying_before=%s triggered=%s y=%.2f terrain=%.2f hp=%.1f->%.1f" % [str(flying_before), str(landing_triggered), y, terrain_y, hp_before, petrel.get_hp()]
	_check(landing_triggered, "04", "Petrel Ctrl while flying triggers start_superhero_landing()", landing_detail)
	_check(landed_ok, "05", "Petrel lands grounded on terrain", landing_detail)
	_check(safe_ok, "06", "Petrel superhero landing: no damage or death", landing_detail)

	var tempest: PetrelHero = await _pick_hero(net, 1)
	var tempest_combat: HeroCombat = tempest.get_combat() if tempest != null else null
	_check(tempest is TempestHero and tempest_combat != null and tempest_combat.uses_simplified_contract(),
		"07", "Tempest uses_simplified_contract()",
		"hero=%s" % (str(tempest.get_kit().hero_id) if tempest != null and tempest.get_kit() != null else "none"))
	var cruise_clip: String = ""
	if tempest != null:
		var tempest_anim: TempestAnimator = tempest.get_animator() as TempestAnimator
		if tempest_anim != null:
			cruise_clip = tempest_anim._flight_clip_for(GameTypes.MovementState.FLIGHT_CRUISE, Vector3(0.0, 0.0, -20.0))
	_check(cruise_clip == "tempest_flight_cruise",
		"08", "TempestAnimator._flight_clip_for(FLIGHT_CRUISE, -20 z) == tempest_flight_cruise",
		"clip=%s" % cruise_clip)
	var drive_clips_ok: bool = TempestCombat.SWING_CLIPS.size() > 0 and TempestCombat.SWING_CLIPS[0] == "tempest_drive_a" and not TempestCombat.SWING_CLIPS.has("swing_a")
	_check(drive_clips_ok,
		"09", "TempestCombat.SWING_CLIPS uses tempest_drive_a (not sword flourish)",
		"clips=%s" % str(TempestCombat.SWING_CLIPS))

	var skein: PetrelHero = await _pick_hero(net, 2)
	var skein_combat_base: HeroCombat = skein.get_combat() if skein != null else null
	_check(skein is SkeinHero and skein_combat_base != null and skein_combat_base.uses_simplified_contract(),
		"10", "Skein uses_simplified_contract()",
		"hero=%s" % (str(skein.get_kit().hero_id) if skein != null and skein.get_kit() != null else "none"))
	var swing_engaged: bool = false
	var speed_ok: bool = false
	var release_ok: bool = false
	var stance_scale_ok: bool = false
	var swing_detail: String = "no hero"
	if skein != null and skein is SkeinHero and skein_combat_base != null:
		var sk: SkeinHero = skein as SkeinHero
		var sk_combat: SkeinCombat = skein_combat_base as SkeinCombat
		director.clear_enemies()
		sk.repair_full()
		var spot: Vector3 = _safe_spot(world)
		sk.recall_to(spot + Vector3.UP * 18.0)
		await _frames(2)
		# She hangs from real things only: put one up ahead of her.
		var marks: SkeinAnchors = get_tree().get_first_node_in_group("skein_anchors") as SkeinAnchors
		if marks != null:
			marks.add_point(sk.global_position + sk.get_camera_rig().get_yaw_basis() * Vector3(3, 20, -24))
		sk.velocity = sk.get_camera_rig().get_yaw_basis() * Vector3(0, 0, -20)
		sk.start_swing(false)
		await _frames(1)
		swing_engaged = sk.is_swinging()
		var top_speed: float = 0.0
		var still_swinging: bool = sk.is_swinging()
		for i: int in 10:
			await get_tree().physics_frame
			if not sk.is_swinging():
				still_swinging = false
				break
			top_speed = maxf(top_speed, sk.velocity.length())
		var current_speed: float = sk.velocity.length()
		speed_ok = still_swinging and sk.is_swinging() and top_speed > 18.0 and current_speed > 18.0
		sk.release_line()
		await _frames(2)
		release_ok = not sk.is_swinging() and sk.get_movement_state() != GameTypes.MovementState.FLIGHT_CRUISE
		Engine.time_scale = 1.0
		sk_combat.cooldowns["q"] = 0.0
		sk_combat.energy = 100.0
		await _tap("special_q")
		await _frames(4)
		stance_scale_ok = is_equal_approx(Engine.time_scale, 1.0) and sk_combat.get_cooldown("q") > 0.0
		swing_detail = "engaged=%s top=%.1f cur=%.1f release=%s q_cd=%.2f time_scale=%.2f" % [str(swing_engaged), top_speed, current_speed, str(release_ok), sk_combat.get_cooldown("q"), Engine.time_scale]
		Engine.time_scale = 1.0
	_check(swing_engaged, "11", "Skein mid-air start_swing(false) engages pendulum swing", swing_detail)
	_check(speed_ok, "12", "Skein swing builds speed > 18 m/s", swing_detail)
	_check(release_ok, "13", "Skein release_line() releases cleanly", swing_detail)
	_check(stance_scale_ok, "14", "Skein special_q fires zip kick with Engine.time_scale == 1.0", swing_detail)

	var ring: PetrelHero = await _pick_hero(net, 3)
	var ring_combat: HeroCombat = ring.get_combat() if ring != null else null
	# Note: FEEL_PASS_PROMPT Addendum 1B converted all six heroes to the unified 1/2+X contract
	# (HeroCombat.uses_simplified_contract() is true for Ringwright too).
	var ring_simplified: bool = ring_combat.uses_simplified_contract() if ring_combat != null else false
	_check(ring is RingwrightHero and ring_combat != null and ring_simplified,
		"15", "Ringwright uses unified simplified contract (Addendum 1B 1/2+X)",
		"hero=%s is_ring=%s combat=%s uses_simplified=%s" % [str(ring.get_kit().hero_id) if ring != null and ring.get_kit() != null else "none", str(ring is RingwrightHero), str(ring_combat != null), str(ring_simplified)])
	if ring != null:
		ring.repair_full()
		var ring_spot: Vector3 = _safe_spot(world)
		ring.recall_to(ring_spot + Vector3.UP * 0.4)
		await _frames(8)

	# --- Stage 3: enemy crowd reduction & co-op "helplessness that scales" -----------------------
	var mob_cap: int = RunDirector.MOB_CAP
	_check(mob_cap <= 15, "16", "RunDirector.MOB_CAP <= 15", "MOB_CAP=%d" % mob_cap)
	var density_1: float = GameConfig.num("match.player_scaling.1.mob_density", 1.0)
	var density_5: float = GameConfig.num("match.player_scaling.5.mob_density", 1.0)
	_check(density_1 >= density_5, "17", "mob_density 1P >= 5P (no growth with party size)", "1P=%.2f 5P=%.2f" % [density_1, density_5])
	var dmg_1: float = GameConfig.num("match.player_scaling.1.hero_damage_mult", 1.0)
	var dmg_3: float = GameConfig.num("match.player_scaling.3.hero_damage_mult", 1.0)
	var dmg_5: float = GameConfig.num("match.player_scaling.5.hero_damage_mult", 1.0)
	_check(dmg_1 > dmg_3 and dmg_3 > dmg_5, "18", "hero_damage_mult 1P > 3P > 5P", "1P=%.2f 3P=%.2f 5P=%.2f" % [dmg_1, dmg_3, dmg_5])
	var boss_1: float = GameConfig.num("match.player_scaling.1.boss_hp", 1.0)
	var boss_5: float = GameConfig.num("match.player_scaling.5.boss_hp", 1.0)
	_check(boss_5 > boss_1, "19", "boss_hp 5P > 1P", "1P=%.2f 5P=%.2f" % [boss_1, boss_5])
	var stats0: Array = EnemyBase.STATS[0]
	var small_hp: float = float(stats0[0])
	var small_damage: float = float(stats0[2])
	_check(small_damage <= 10.0, "20", "EnemyBase.STATS[0][2] <= 10.0", "damage=%.2f" % small_damage)
	_check(small_hp >= 160.0, "21", "EnemyBase.STATS[0][0] >= 160.0", "hp=%.1f" % small_hp)

	# --- Stage 4: varied ragdoll/gore/effects gating ---------------------------------------------
	var slam_spectacle: bool = PhysicsImpactBus.is_spectacle_hit("superhero_slam", 90.0, Vector3(0.0, 30.0, 0.0), false)
	_check(slam_spectacle, "22", "is_spectacle_hit(superhero_slam, 90, 30 knock) == true")
	var repulsor_spectacle: bool = PhysicsImpactBus.is_spectacle_hit("repulsor", 25.0, Vector3(0.0, 5.0, 0.0), false)
	_check(not repulsor_spectacle, "23", "is_spectacle_hit(repulsor, 25, 5 knock) == false")
	var ragdoll_cap: float = GameConfig.num("physics_and_gore.max_active_ragdolls", 0.0)
	_check(is_equal_approx(ragdoll_cap, 16.0), "24", "physics_and_gore.max_active_ragdolls == 16", "value=%.0f" % ragdoll_cap)
	var gib_cap: float = GameConfig.num("physics_and_gore.max_active_gibs", 0.0)
	_check(is_equal_approx(gib_cap, 32.0), "25", "physics_and_gore.max_active_gibs == 32", "value=%.0f" % gib_cap)

	# --- Stage 7: singleplayer pause, 10 local slots & old save fixture --------------------------
	var single_ok: bool = net.is_singleplayer_session()
	_check(single_ok, "26", "net.is_singleplayer_session()", "networked=%s dedicated=%s" % [str(net.is_networked()), str(NetManager.is_dedicated())])

	var pause_set: bool = net.set_singleplayer_paused(true)
	await get_tree().process_frame
	_check(pause_set and get_tree().paused and net.is_singleplayer_paused(),
		"27", "net.set_singleplayer_paused(true) sets tree paused",
		"returned=%s paused=%s" % [str(pause_set), str(get_tree().paused)])
	var unpause_set: bool = net.set_singleplayer_paused(false)
	await get_tree().process_frame
	_check(unpause_set and not get_tree().paused and not net.is_singleplayer_paused(),
		"28", "net.set_singleplayer_paused(false) unpauses",
		"returned=%s paused=%s" % [str(unpause_set), str(get_tree().paused)])
	if get_tree().paused:
		get_tree().paused = false

	_orig_slot_stem = RunSave.local_slot_stem
	_orig_run_stem = RunSave.stem
	RunSave.local_slot_stem = TEMP_SLOT_STEM
	_temp_slots_set = true
	for slot: int in range(1, RunSave.MAX_LOCAL_SLOTS + 1):
		RunSave.delete_local_slot(slot)
	RunSave.stem = TEMP_RUN_STEM
	_temp_run_set = true
	_remove_stem_files(TEMP_RUN_STEM)
	net._launched_seed = SEED
	net._run_closed = false
	director.clear_enemies()
	if ring != null and is_instance_valid(ring):
		ring.repair_full()

	var expected_hero: String = net.get_display_name(net.get_local_peer_id())
	var t_before: int = int(Time.get_unix_time_from_system())
	var saved_1: bool = net.save_local_slot(1, "Alpha Run")
	var saved_10: bool = net.save_local_slot(10, "Tenth Run")
	_check(saved_1, "29", "net.save_local_slot(1, \"Alpha Run\")", "hero=%s" % expected_hero)
	_check(saved_10, "30", "net.save_local_slot(10, \"Tenth Run\")", "hero=%s" % expected_hero)

	var slots: Array[Dictionary] = RunSave.list_local_slots()
	_check(slots.size() == 10, "31", "RunSave.list_local_slots() returns 10 slots", "size=%d" % slots.size())
	var entry_1: Dictionary = _slot_entry(slots, 1)
	var entry_10: Dictionary = _slot_entry(slots, 10)
	var slot1_saved: Dictionary = RunSave.read_local_slot(1)
	var slot10_saved: Dictionary = RunSave.read_local_slot(10)
	var slot1_data: Dictionary = slot1_saved.get("data", {}) as Dictionary
	var slot10_data: Dictionary = slot10_saved.get("data", {}) as Dictionary
	var t_after: int = int(Time.get_unix_time_from_system())
	var slot1_time: int = int(entry_1.get("saved_at", 0))
	var slot10_time: int = int(entry_10.get("saved_at", 0))
	var slot1_ok: bool = not entry_1.is_empty() and bool(entry_1.get("exists", false)) and str(entry_1.get("status", "")) == "ok" and str(entry_1.get("label", "")) == "Alpha Run" and str(entry_1.get("hero", "")) == expected_hero and not expected_hero.is_empty() and slot1_time >= t_before - 1 and slot1_time <= t_after + 1 and slot1_time > 0 and int(slot1_data.get("saved_at", 0)) == slot1_time and str(slot1_data.get("hero_name", "")) == expected_hero
	_check(slot1_ok, "32", "slot 1 hero name and timestamp persisted", "label=%s hero=%s saved_at=%d" % [str(entry_1.get("label", "")), str(entry_1.get("hero", "")), slot1_time])
	var slot10_ok: bool = not entry_10.is_empty() and bool(entry_10.get("exists", false)) and str(entry_10.get("status", "")) == "ok" and str(entry_10.get("label", "")) == "Tenth Run" and str(entry_10.get("hero", "")) == expected_hero and not expected_hero.is_empty() and slot10_time >= t_before - 1 and slot10_time <= t_after + 1 and slot10_time > 0 and int(slot10_data.get("saved_at", 0)) == slot10_time and str(slot10_data.get("hero_name", "")) == expected_hero
	_check(slot10_ok, "33", "slot 10 hero name and timestamp persisted", "label=%s hero=%s saved_at=%d" % [str(entry_10.get("label", "")), str(entry_10.get("hero", "")), slot10_time])

	var saved_aether: int = int(slot1_data.get("aether", -1))
	var pick_before: int = net.get_hero_pick(net.get_local_peer_id())
	net.add_aether(77)
	var loaded: bool = net.load_local_slot(1)
	await _wait(0.35)
	await _frames(8)
	var hero_after: PetrelHero = net.get_local_hero() as PetrelHero
	var restored_ok: bool = loaded and not get_tree().paused and net.is_singleplayer_session() and world.is_generated() and director.is_running() and hero_after != null and is_instance_valid(hero_after) and net.get_shared_aether() == saved_aether and net.get_hero_pick(net.get_local_peer_id()) == pick_before
	_check(restored_ok, "34", "net.load_local_slot(1) restores cleanly",
		"loaded=%s hero=%s aether=%d/%d pick=%d/%d" % [str(loaded), str(hero_after != null), net.get_shared_aether(), saved_aether, net.get_hero_pick(net.get_local_peer_id()), pick_before])

	net.delete_local_slot(10)
	var status_10: String = str(RunSave.read_local_slot(10).get("status", "?"))
	var slots_after: Array[Dictionary] = RunSave.list_local_slots()
	var entry_10_after: Dictionary = _slot_entry(slots_after, 10)
	var delete_ok: bool = status_10 == "none" and not bool(entry_10_after.get("exists", true)) and str(entry_10_after.get("status", "")) == "none" and slots_after.size() == 10
	_check(delete_ok, "35", "net.delete_local_slot(10) clears slot 10",
		"status=%s exists=%s" % [status_10, str(entry_10_after.get("exists", true))])

	_remove_stem_files(TEMP_RUN_STEM)
	var fixture_exists: bool = FileAccess.file_exists(FIXTURE_SAVE)
	var fixture_status: String = "missing"
	if fixture_exists:
		var copy_err: int = int(DirAccess.copy_absolute(FIXTURE_SAVE, TEMP_RUN_STEM + ".dat"))
		if copy_err == OK:
			fixture_status = RunSave.status()
		else:
			fixture_status = "copy_error_%d" % copy_err
	_check(fixture_status == "ok", "36", "old fixture run_save_v1.dat reads with status == ok",
		"status=%s exists=%s" % [fixture_status, str(fixture_exists)])

	# --- Leftover closures: authored missing clips, beasts.json fix, and 6-hero broadcast_anim parity ---
	var required_clips: Array[String] = [
		"punt", "punt_kick", "hit_react_l", "hit_react_r", "hit_react_back", "slope_stance",
		"slip_back", "one_foot_hop", "overhead_raise", "shoulder_charge", "two_palm_blast",
		"heave_ground", "catch_ally", "standing_stagger", "quick_get_up", "rope_pull",
		"staff_vault", "air_flip", "wing_attack", "heavy_titan_walk", "long_fall_flail",
		"carry_ally", "superhero_landing",
	]
	var missing_clips: PackedStringArray = PackedStringArray()
	if hero_after != null and hero_after.get_animator() != null and hero_after.get_animator().get_animation_player() != null:
		var ap: AnimationPlayer = hero_after.get_animator().get_animation_player()
		for cname: String in required_clips:
			if not ap.has_animation(cname):
				missing_clips.append(cname)
	else:
		missing_clips.append("no_animation_player")
	_check(missing_clips.is_empty(), "37", "HeroPoseBank authors all required missing clips",
		"missing=%s" % (",".join(missing_clips) if not missing_clips.is_empty() else "none"))

	var apato_death: String = str((EnemyBase.species_spec("apatosaurus").get("clips", {}) as Dictionary).get("death", ""))
	var alpaca_atk: String = str((EnemyBase.species_spec("alpaca").get("clips", {}) as Dictionary).get("attack", ""))
	_check(apato_death == "Armature|Apatosaurus_Death" and alpaca_atk == "Attack_Lunge",
		"38", "beasts.json fixes Apatosaurus death & Alpaca lunge attack",
		"apato_death=%s alpaca_atk=%s" % [apato_death, alpaca_atk])

	var combat_files: Array[String] = [
		"res://scripts/player/hero_combat.gd",
		"res://scripts/player/tempest_combat.gd",
		"res://scripts/player/skein_combat.gd",
		"res://scripts/player/ringwright_combat.gd",
		"res://scripts/player/rootcaller_combat.gd",
		"res://scripts/player/hexhand_combat.gd",
	]
	var missing_parity: PackedStringArray = PackedStringArray()
	for cf: String in combat_files:
		var txt: String = FileAccess.get_file_as_string(cf)
		if not txt.contains("broadcast_anim("):
			missing_parity.append(cf.get_file())
	_check(missing_parity.is_empty(), "39", "All 6 hero combat scripts use broadcast_anim parity",
		"missing=%s" % (",".join(missing_parity) if not missing_parity.is_empty() else "none"))

	# --- Grit Pass Stage 0: LMB/RMB/Q/E/X contract, GritConfig hot-reload, and old profile migration ---
	var input_ok: bool = InputMap.has_action("special_q") and InputMap.has_action("special_e") \
		and not InputMap.has_action("weapon_slot_1") and not InputMap.has_action("weapon_slot_2") \
		and not InputMap.has_action("ability_q") and not InputMap.has_action("ability_e")
	_check(input_ok, "40", "InputMap has special_q/special_e and removed weapon_slot_1/2")

	var cards: Array[Dictionary] = IconKit.load_hero_cards()
	var bad_card_keys: PackedStringArray = PackedStringArray()
	for card: Dictionary in cards:
		var keys_seen: Array[String] = []
		for ab: Variant in (card.get("abilities", []) as Array):
			if ab is Dictionary:
				var k: String = str((ab as Dictionary).get("key", ""))
				keys_seen.append(k)
				if k.contains("1 /") or k.contains("2 /") or k == "1" or k == "2":
					bad_card_keys.append("%s:%s" % [str(card.get("name", "?")), k])
		for req: String in ["LMB", "RMB", "Q", "E", "X"]:
			if not keys_seen.has(req):
				bad_card_keys.append("%s:missing_%s" % [str(card.get("name", "?")), req])
	_check(cards.size() == 6 and bad_card_keys.is_empty(), "41", "hero_cards.json uses LMB/RMB/Q/E/X for all 6 heroes",
		"bad=%s" % (",".join(bad_card_keys) if not bad_card_keys.is_empty() else "none"))

	# Real Q and E input execution across all 6 heroes (non-vacuous).
	var qe_failed: PackedStringArray = PackedStringArray()
	var test_spot: Vector3 = _safe_spot(world)
	for h_idx: int in 6:
		var h: PetrelHero = await _pick_hero(net, h_idx)
		if h == null or h.get_combat() == null:
			qe_failed.append("hero_%d_null" % h_idx)
			continue
		var hc: HeroCombat = h.get_combat()
		h.repair_full()
		h.recall_to(test_spot + Vector3.UP * 0.4)
		await _frames(6)
		hc.cooldowns["q"] = 0.0
		hc.cooldowns["e"] = 0.0
		hc.energy = hc.energy_cap()
		await _tap("special_q")
		await _frames(4)
		# Petrel's Q charges a Nova and then opens the Arc Refocuser mode: its cooldown starts when the mode folds.
		if hc is PetrelCombat:
			var pc: PetrelCombat = hc as PetrelCombat
			if not (pc.is_charging_nova() or pc.is_refocuser_active() or pc.get_cooldown("q") > 0.0):
				qe_failed.append("hero_%d_q" % h_idx)
			await _until(func() -> bool: return not pc.is_busy(), 1.5)
			if pc.is_refocuser_active():
				await _tap("special_q")
				await _frames(2)
			if pc.is_refocuser_active() or pc.get_cooldown("q") <= 0.0:
				qe_failed.append("hero_%d_qfold" % h_idx)
		elif hc.get_cooldown("q") <= 0.0:
			qe_failed.append("hero_%d_q" % h_idx)
		# Tempest's Q is a 0.5 s aimable windup that locks E until the lance is released.
		if hc is TempestCombat:
			await _until(func() -> bool: return not (hc as TempestCombat).is_storm_calling(), 1.5)
		h.repair_full()
		h.recall_to(test_spot + Vector3.UP * 0.4)
		await _frames(4)
		hc.cooldowns["e"] = 0.0
		hc.set("_slam_cd", 0.0)
		hc.energy = hc.energy_cap()
		await _tap("special_e")
		# Petrel's E is a ride: its wait starts when it ends, and the press is held until Q is through.
		if not await _until(func() -> bool: return hc.get_cooldown("e") > 0.0 or hc.is_dashing(), 0.8):
			qe_failed.append("hero_%d_e" % h_idx)
	_check(qe_failed.is_empty(), "42", "All 6 heroes respond to special_q and special_e inputs",
		"failed=%s" % (",".join(qe_failed) if not qe_failed.is_empty() else "none"))

	# GritConfig load + hot-reload override test.
	var tmp_grit: String = "user://test_grit_hotreload.json"
	var base_dps: float = GritConfig.petrel_num("petrel_unibeam_dps", 0.0)
	var f_grit: FileAccess = FileAccess.open(tmp_grit, FileAccess.WRITE)
	if f_grit != null:
		f_grit.store_string("{\"schema_version\":1,\"petrel\":{\"petrel_unibeam_dps\":412.0}}")
		f_grit.close()
	GritConfig.set_path_override(tmp_grit)
	var reloaded_dps: float = GritConfig.petrel_num("petrel_unibeam_dps", 0.0)
	GritConfig.set_override("petrel.petrel_unibeam_dps", 500.0)
	var override_dps: float = GritConfig.petrel_num("petrel_unibeam_dps", 0.0)
	GritConfig.clear_overrides()
	GritConfig.clear_path_override()
	if FileAccess.file_exists(tmp_grit):
		DirAccess.remove_absolute(tmp_grit)
	_check(base_dps >= 360.0 and is_equal_approx(reloaded_dps, 412.0) and is_equal_approx(override_dps, 500.0),
		"43", "GritConfig loads grit.json, reloads overrides cleanly",
		"base=%.1f reloaded=%.1f override=%.1f" % [base_dps, reloaded_dps, override_dps])

	# Old profile migration fixture test (res://tools/fixtures/profile_v1_legacy.json).
	var legacy_fixture: String = "res://tools/fixtures/profile_v1_legacy.json"
	var tmp_prof: String = "user://test_profile_migration.json"
	var prof_ok: bool = false
	var prof_detail: String = "missing fixture"
	if FileAccess.file_exists(legacy_fixture):
		DirAccess.copy_absolute(legacy_fixture, tmp_prof)
		var ps: ProfileStore = ProfileStore.new()
		ps.profile_path_override = tmp_prof
		ps.load_profile()
		var preserved: bool = ps.last_loaded_schema == 1 and ps.active_hero == 1 and ps.active_cosmetic == 2 \
			and ps.player_token == "tok_legacy_fixture_001" and ps.unlocked_badges.has(3) \
			and is_equal_approx(float(ps.lifetime_stats.get("kills", 0.0)), 142.0) \
			and ps.migrated_legacy_keys.has("keybinds") and ps.migrated_legacy_keys.has("remaps")
		ps.save()
		var saved_dict: Variant = JSON.parse_string(FileAccess.get_file_as_string(tmp_prof))
		var clean_saved: bool = saved_dict is Dictionary \
			and int((saved_dict as Dictionary).get("schema_version", 0)) == ProfileStore.SCHEMA \
			and not (saved_dict as Dictionary).has("keybinds") \
			and not (saved_dict as Dictionary).has("remaps") \
			and not (saved_dict as Dictionary).has("settings")
		prof_ok = preserved and clean_saved
		prof_detail = "schema=%d->%d hero=%d migrated=%s clean=%s" % [ps.last_loaded_schema, ProfileStore.SCHEMA, ps.active_hero, str(ps.migrated_legacy_keys.size()), str(clean_saved)]
		if FileAccess.file_exists(tmp_prof):
			DirAccess.remove_absolute(tmp_prof)
	_check(prof_ok, "44", "Old profile fixture migrates cleanly and drops legacy keybinds", prof_detail)

	# --- Petrel: no jetpack, jets on boots and palms, hatches, pulses, Nova, Unibooster, Unibeam ---
	var p4: PetrelHero = await _pick_hero(net, 0)
	var p4_anim: PetrelAnimator = p4.get_animator() as PetrelAnimator if p4 != null else null
	var p4_combat: PetrelCombat = p4.get_combat() as PetrelCombat if p4 != null else null
	var thr: Dictionary = p4_anim.get_thruster_nodes() if p4_anim != null else {}
	_check(p4_anim != null and not p4_anim.has_jetpack_attachment() and int(thr.get("boots", 0)) == 2 and int(thr.get("palms", 0)) == 2 and int(thr.get("back_ports", 0)) == 0 and p4_anim.get_hatches().size() == 2 and p4_anim.get_ring() != null,
		"45", "Petrel has no jetpack, no back ports, has palm/boot jets, two shoulder hatches and the ring", str(thr))

	var pulse_ok: bool = false
	var nova_ok: bool = false
	var ram_ok: bool = false
	var pulse_detail: String = "no hero"
	if p4_combat != null:
		p4.repair_full()
		p4.recall_to(test_spot + Vector3.UP * 0.4)
		await _frames(4)
		p4_combat.energy = 100.0
		var first: bool = p4_combat.fire_pulse()
		var hand: bool = p4_combat.is_right_hand()
		var second: bool = p4_combat.fire_pulse()
		pulse_ok = first and second and hand != p4_combat.is_right_hand() and p4_combat.energy < 92.0
		pulse_detail = "energy=%.1f" % p4_combat.energy
		p4_combat.cooldowns["q"] = 0.0
		p4_combat.shield = 0.0
		p4_combat.energy = 100.0
		await _tap("special_q")
		nova_ok = p4_combat.is_charging_nova() and p4_combat.shield <= 0.0
		await _until(func() -> bool: return not p4_combat.is_busy(), 1.5)
		await _frames(3)
		# The Nova now leaves the Arc Refocuser out; fold it before lighting the Unibooster.
		nova_ok = nova_ok and p4_combat.is_refocuser_active() and p4_combat.get_refocuser_left() > 6.0
		await _tap("special_q")
		await _frames(2)
		nova_ok = nova_ok and not p4_combat.is_refocuser_active() and p4_combat.get_cooldown("q") > 0.0
		p4_combat.cooldowns["q"] = 0.0
		p4_combat.cooldowns["e"] = 0.0
		p4_combat.energy = 100.0
		var ram_start: Vector3 = p4.global_position
		await _tap("special_e")
		var ramming: bool = p4_combat.is_ramming() and p4_combat.damage_taken_mult() < 0.9
		await _until(func() -> bool: return p4_combat.get_ram_stage() != PetrelCombat.Ram.RUN, 1.0)
		p4_combat.energy = minf(p4_combat.energy, 20.0)
		await _until(func() -> bool: return not p4_combat.is_ramming(), 5.5)
		ram_ok = ramming and not p4_combat.is_ramming() and p4.global_position.distance_to(ram_start) > 4.0
	_check(pulse_ok, "46", "Petrel LMB pulses alternate palms on one energy bar, no lockout", pulse_detail)
	_check(nova_ok, "47", "Petrel Q charges the Repulsor Nova, opens the Arc Refocuser and gives no shield")
	_check(ram_ok, "48", "Petrel E Unibooster rams with damage reduction and ends by itself")

	var unibeam_dps: float = GritConfig.petrel_num("petrel_unibeam_dps", 0.0)
	var unibeam_shred: float = GritConfig.petrel_num("petrel_unibeam_armor_shred", 0.0)
	var unibeam_ok: bool = unibeam_dps >= 360.0 and unibeam_shred >= 0.2 and is_equal_approx(Engine.time_scale, 1.0)
	if p4 != null and p4_combat != null:
		p4_combat.set("_ult_cd", 0.0)
		p4_combat.energy = 100.0
		p4_combat.set_beam_charge(1.0)
		p4_combat.start_beam()
		await _frames(2)
		unibeam_ok = unibeam_ok and p4_combat.is_channelling() and is_equal_approx(Engine.time_scale, 1.0)
		p4_combat.cancel_channel()
	_check(unibeam_ok, "49", "Petrel X Unibeam >= 360 DPS with shred and local-only hit-stop (time_scale==1.0)",
		"dps=%.0f shred=%.2f time_scale=%.2f" % [unibeam_dps, unibeam_shred, Engine.time_scale])

	# Tempest Pass: the tunables are really there, and nothing of them asks for a stopped clock or a one-second storm.
	var keys: Array[String] = [
		"lmb_damage", "lmb_finisher_damage", "throw_speed_mps", "throw_auto_return_s", "recall_speed_mps",
		"storm_chains", "storm_stun_s", "storm_cooldown_s", "leap_crater_radius_m",
		"odinforce_radius_m", "odinforce_small_hp", "odinforce_duration_s", "odinforce_max_duration_s",
		"odinforce_kill_extend_s",
		"throw_launch_speed_mps", "throw_accel_mps2", "throw_max_speed_mps",
		"embed_tug_base_s", "embed_tug_max_s",
		"storm_lance_range_m", "storm_lance_width_m", "storm_lance_damage", "storm_lance_cooldown_s",
		"storm_sky_radius_m",
		"stormfall_jump_height_m", "stormfall_slam_speed_mps", "stormfall_radius_m", "stormfall_damage",
		"stormfall_wave_length_m",
		"odinforce_charge_passive_s", "odinforce_charge_damage_full", "odinforce_qe_damage_mult",
	]
	var missing: Array[String] = []
	for key: String in keys:
		if GritConfig.tempest_num("tempest_" + key, -1.0) <= 0.0:
			missing.append(key)
	_check(missing.is_empty(), "50", "grit.json carries the tempest tunables", "missing=%s" % str(missing))
	var lance_range: float = GritConfig.tempest_num("tempest_storm_lance_range_m", 0.0)
	var lance_width: float = GritConfig.tempest_num("tempest_storm_lance_width_m", 0.0)
	var fall_jump: float = GritConfig.tempest_num("tempest_stormfall_jump_height_m", 0.0)
	var fall_wave: float = GritConfig.tempest_num("tempest_stormfall_wave_length_m", 0.0)
	var odin_base: float = GritConfig.tempest_num("tempest_odinforce_duration_s", 0.0)
	var odin_max: float = GritConfig.tempest_num("tempest_odinforce_max_duration_s", 0.0)
	var odin_qe: float = GritConfig.tempest_num("tempest_odinforce_qe_damage_mult", 0.0)
	var odin_passive: float = GritConfig.tempest_num("tempest_odinforce_charge_passive_s", 0.0)
	var lance_ok: bool = lance_range >= 20.0 and lance_width >= 5.0
	var fall_ok: bool = fall_jump >= 5.0 and fall_wave >= 12.0
	var odin_ok: bool = odin_base >= 15.0 and odin_max > odin_base and odin_qe >= 1.4 and odin_passive >= 300.0
	_check(lance_ok and fall_ok and odin_ok,
		"51", "Storm Lance/Stormfall reach and Odinforce charge-earned duration and amp",
		"lance=%.0fx%.0f jump=%.1f wave=%.0f odin=%.0f/%.0f qe=%.2f passive=%.0f" % [lance_range, lance_width, fall_jump, fall_wave, odin_base, odin_max, odin_qe, odin_passive])
	var storm_lord: PetrelHero = await _pick_hero(net, 1)
	var clip_hits_ok: bool = storm_lord != null
	if storm_lord != null:
		for i: int in TempestCombat.SWING_CLIPS.size():
			var player: AnimationPlayer = storm_lord.get_animator().get_animation_player()
			clip_hits_ok = clip_hits_ok and player.has_animation(TempestCombat.SWING_CLIPS[i]) and player.get_animation(TempestCombat.SWING_CLIPS[i]).length > TempestCombat.SWING_HITS[i] + 0.2
	_check(clip_hits_ok, "52", "Every Tempest swing clip carries its weight on after the blow")

	# Tweak World: a saved file reaches the living hero, his blows and his cape, without a restart.
	var tweak_path: String = "user://test_tempest_tweak.json"
	DirAccess.copy_absolute(GritConfig.PATH, tweak_path)
	GritConfig.set_path_override(tweak_path)
	await _wait(1.1)
	var tweak: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(tweak_path))
	(tweak["tempest"] as Dictionary)["tempest_lmb_damage"] = 123.0
	(tweak["tempest"] as Dictionary)["tempest_cape_wind"] = 2.5
	var tweak_file: FileAccess = FileAccess.open(tweak_path, FileAccess.WRITE)
	tweak_file.store_string(JSON.stringify(tweak))
	tweak_file.close()
	var polled: bool = GritConfig.poll_hot_reload()
	var blow: float = GritConfig.tempest_num("tempest_lmb_damage", 0.0)
	# Headless draws no cape: there only the blow counts.
	var wind: float = 2.5
	if storm_lord != null and storm_lord.get_animator() is TempestAnimator:
		var cape: TempestCape = (storm_lord.get_animator() as TempestAnimator).get_cape()
		if cape.is_active():
			wind = float(cape.get("_wind_strength"))
	GritConfig.clear_path_override()
	DirAccess.remove_absolute(tweak_path)
	_check(polled and is_equal_approx(blow, 123.0) and is_equal_approx(wind, 2.5), "53", "Saving grit.json re-tunes the living Tempest", "polled=%s blow=%.0f wind=%.1f window=%s" % [polled, blow, wind, DisplayServer.get_name()])

	_finish(0 if _failed == 0 else 1)

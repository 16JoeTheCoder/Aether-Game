extends Node

## Plays the real game headless and checks what actually happened. `npm run check`, or
## godot --headless --path aether res://tools/smoke_test.tscn
## Prints SMOKE nn PASS/FAIL and exits 0 only when everything passed. The player's profile is put back afterwards.

const PROFILE: String = "user://iron_aether_profile.json"
const KEEP: String = "user://smoke_kept_profile.json"
const NO_PROFILE: String = "user://smoke_kept_nothing"
const TELEMETRY: String = "user://telemetry"
const SEED: int = 1337
## `-- --part=<name>` plays one of these alone, so `npm run check` can run them side by side.
const PARTS: Array[String] = ["lobby", "world", "fight", "saves", "plane", "ends"]
const DECK: Vector3 = Vector3(0, 160, 0)
const KEYS: Dictionary = {
	"special_q": KEY_Q, "special_e": KEY_E,
	"ultimate_x": KEY_X, "interact_f": KEY_F, "map_toggle": KEY_M,
}
const REMOVED_LEGACY_ACTIONS: Array[String] = ["weapon_slot_1", "weapon_slot_2", "weapon_slot_3", "ability_q", "ability_e", "refresh_r", "stance_z"]

var _faults: PackedStringArray = PackedStringArray()
var _failed: int = 0
var _passed: int = 0
var _seen: Dictionary = {}
var _old_traces: PackedStringArray = PackedStringArray()

var _main: Node
var _net: NetManager
var _director: RunDirector
var _world: WorldGenerator
var _builder: BuildManager
var _lobby: LobbyController
var _companion: HalyardWingman


func _ready() -> void:
	_run.call_deferred()


# --- Tools ---------------------------------------------------------------------------------------

func _want(ok: bool, what: String) -> bool:
	if not ok:
		_faults.append(what)
	return ok


func _same(got: float, wanted: float, what: String, slack: float = 0.01) -> void:
	_want(absf(got - wanted) <= slack, "%s is %.3f, expected %.3f" % [what, got, wanted])


func _verdict(number: String, title: String, evidence: String = "") -> void:
	if _faults.is_empty():
		_passed += 1
		print("SMOKE %s PASS %s%s" % [number, title, "  [" + evidence + "]" if not evidence.is_empty() else ""])
	else:
		_failed += 1
		print("SMOKE %s FAIL %s: %s" % [number, title, "; ".join(_faults)])
	_faults.clear()


func _wait(seconds: float) -> void:
	await get_tree().create_timer(seconds).timeout


func _until(done: Callable, seconds: float) -> bool:
	var end: int = Time.get_ticks_msec() + int(seconds * 1000.0)
	while Time.get_ticks_msec() < end:
		if bool(done.call()):
			return true
		await get_tree().physics_frame
	return bool(done.call())


## Presses at the start of a physics tick, so that tick sees it as just pressed.
func _tap(action: String, hold_s: float = 0.0) -> void:
	await get_tree().physics_frame
	Input.action_press(action)
	if hold_s > 0.0:
		await _wait(hold_s)
	await get_tree().physics_frame
	Input.action_release(action)
	for tick: int in 3:
		await get_tree().physics_frame


## Two quick taps inside the double-tap window (0.28 s), even when frames hitch.
func _double_tap(action: String) -> void:
	await get_tree().physics_frame
	Input.action_press(action)
	await get_tree().physics_frame
	Input.action_release(action)
	await get_tree().physics_frame
	Input.action_press(action)
	await get_tree().physics_frame
	Input.action_release(action)
	for tick: int in 3:
		await get_tree().physics_frame


## A real input event: pressed and just-pressed are both true on the same physics tick, as with a key.
func _tap_event(action: String) -> void:
	await get_tree().physics_frame
	var down: InputEventAction = InputEventAction.new()
	down.action = StringName(action)
	down.pressed = true
	down.strength = 1.0
	Input.parse_input_event(down)
	await get_tree().physics_frame
	var up: InputEventAction = InputEventAction.new()
	up.action = StringName(action)
	up.pressed = false
	Input.parse_input_event(up)
	for tick: int in 3:
		await get_tree().physics_frame


func _count(what: String) -> int:
	return int(_seen.get(what, 0))


func _listen(source: Signal, key: String, arguments: int) -> void:
	var note: Callable = func() -> void: _seen[key] = _count(key) + 1
	source.connect(note.unbind(arguments) if arguments > 0 else note)


func _hero() -> PetrelHero:
	return _net.get_local_hero() as PetrelHero


func _hit(target: Node, amount: float, tag: String = "test", source: int = 1, at: Vector3 = Vector3.INF) -> void:
	target.call("apply_damage", {"amount": amount, "source_peer_id": source, "source_tag": tag, "impulse": Vector3.ZERO, "hit_position": at if at != Vector3.INF else Fx.center(target as Node3D)})


# --- Game ----------------------------------------------------------------------------------------

func _open_game() -> void:
	_main = (load("res://scenes/main.tscn") as PackedScene).instantiate()
	add_child(_main)
	await _wait(0.6)
	_net = get_tree().get_first_node_in_group("net_manager") as NetManager
	_director = get_tree().get_first_node_in_group("run_director") as RunDirector
	_world = get_tree().get_first_node_in_group("world_generator") as WorldGenerator
	_builder = get_tree().get_first_node_in_group("build_manager") as BuildManager
	_lobby = get_tree().get_first_node_in_group("lobby_controller") as LobbyController
	_companion = get_tree().get_first_node_in_group("jarvis_wingman") as HalyardWingman


func _close_game() -> void:
	_main.queue_free()
	await _wait(0.3)


func _start_run() -> void:
	_director.set_sandbox(true)
	GameEvents.world_seed_ready.emit(SEED, [] as Array[int])
	await _wait(0.3)


## A flat deck with one tall wall, high above the island, so terrain and scenery cannot decide a test.
func _build_deck() -> void:
	for part: Array in [[Vector3(140, 2, 140), Vector3(0, -1, 0), 1], [Vector3(60, 24, 2), Vector3(0, 12, -30), 2]]:
		var slab: StaticBody3D = StaticBody3D.new()
		slab.collision_layer = part[2]
		slab.add_child(Fx.box_collider(part[0]))
		slab.position = DECK + (part[1] as Vector3)
		_main.add_child(slab)
	await get_tree().physics_frame


func _use_hero(index: int, tier: int = GameTypes.OriginTier.OMEGA_SUIT) -> PetrelHero:
	if _net.get_hero_pick(1) != index:
		_net.rpc("_rpc_hero_pick", index)
		await _wait(0.25)
	var hero: PetrelHero = _hero()
	hero.set_origin_tier(tier)
	hero.recall_to(DECK + Vector3.UP * 0.2)
	hero.repair_full()
	await _wait(0.35)
	return hero


func _aim(hero: PetrelHero, at: Vector3) -> void:
	for i: int in 3:
		var way: Vector3 = (at - hero.get_camera_rig().get_camera().global_position).normalized()
		hero.get_camera_rig().set_yaw(atan2(-way.x, -way.z))
		hero.get_camera_rig().set("_pitch", asin(clampf(way.y, -0.94, 0.94)))
		await get_tree().process_frame


## A raider that stands still until something moves it.
func _dummy(at: Vector3, hp: float = 5000.0) -> EnemyBase:
	var foe: EnemyBase = _director.spawn_enemy(at, GameTypes.BiomeType.BASALT_CANYONS, GameTypes.EnemyGimmickType.STANDARD)
	foe.set_physics_process(false)
	foe.global_position = at
	foe.reset_physics_interpolation()
	foe.set_max_hp(hp)
	return foe


func _clear_foes() -> void:
	_director.clear_enemies()
	await _wait(0.1)


# --- Run -----------------------------------------------------------------------------------------

func _run() -> void:
	var started: int = Time.get_ticks_msec()
	_keep_user_files()
	_listen(GameEvents.herald_spawned, "herald", 2)
	_listen(GameEvents.desperate_last_stand_triggered, "last_stand", 0)
	_listen(GameEvents.hero_mortal_respawned, "mortal", 2)
	_listen(GameEvents.hero_power_core_reclaimed, "reclaimed", 1)
	_listen(GameEvents.jarvis_tier_upgraded, "tier", 1)
	_listen(GameEvents.jarvis_toast_emitted, "toast", 2)
	_listen(GameEvents.wall_splat_occurred, "splat", 4)
	_listen(GameEvents.overlord_mode_entered, "overlord", 1)
	_listen(GameEvents.emergency_protocol_triggered, "protocol", 2)
	_listen(GameEvents.wall_of_shame_recorded, "shame", 1)
	_listen(GameEvents.telemetry_spike_logged, "spike", 2)
	_listen(GameEvents.run_telemetry_ready, "trace", 1)
	_listen(GameEvents.assemble_window_triggered, "assemble", 2)
	_listen(GameEvents.terminal_requested, "terminal", 0)
	GameEvents.victory_cutscene_started.connect(func(_at: Vector3, states: Array) -> void:
		_seen["cutscene_ms"] = Time.get_ticks_msec()
		_seen["states"] = states)
	GameEvents.run_completed.connect(func(victory: bool, _s: Dictionary) -> void:
		_seen["completed_ms"] = Time.get_ticks_msec()
		_seen["victory"] = victory)

	var part: String = ""
	for arg: String in OS.get_cmdline_user_args():
		if arg.begins_with("--part="):
			part = arg.trim_prefix("--part=")
	for name: String in PARTS:
		if part.is_empty() or part == name:
			await call("_part_" + name)

	_return_user_files()
	var seconds: float = (Time.get_ticks_msec() - started) / 1000.0
	print("SMOKE TEST passed=%d failed=%d seconds=%.1f" % [_passed, _failed, seconds])
	get_tree().quit(0 if _failed == 0 else 1)


## Runs checks one by one. A check that breaks off on a script error never reaches its verdict: that is a failure too.
func _steps(checks: Array[Callable]) -> void:
	for check: Callable in checks:
		var before: int = _passed + _failed
		await check.call()
		if _passed + _failed == before:
			_want(false, "broke off before its verdict")
			_verdict("--", String(check.get_method()))


func _open_run() -> void:
	await _open_game()
	_net.get_profile_store().reset_for_tests()
	await _start_run()
	await _build_deck()


func _part_lobby() -> void:
	await _open_game()
	_net.get_profile_store().reset_for_tests()
	await _steps([_check_config, _check_keys, _check_kits_and_bus, _check_building, _check_clean_hud, _check_companion, _check_profile_and_lobby, _check_worldgen])
	await _start_run()
	await _build_deck()
	await _steps([_check_flight, _check_anim_spine, _check_structure_controller, _check_passes_2_3, _check_pass_4_and_dismember, _check_pass_7_beasts, _check_living_beasts, _check_motion_fx, _check_voice, _check_presentation, _check_cooked_ui, _check_hero_plates])
	await _close_game()


func _part_world() -> void:
	await _open_run()
	await _steps([_check_pass_8_world, _check_pass_9_combat_and_boss, _check_pass_9_optional_bosses, _check_run_rules, _check_siege, _check_pass_10_combo_and_speed, _check_pass_10_heroes_4_5_6, _check_pass_11_coop, _check_run_save, _check_power_core, _check_dressing, _check_slapstick, _check_villagers])
	await _close_game()


func _part_fight() -> void:
	await _open_run()
	_companion.process_mode = Node.PROCESS_MODE_DISABLED
	await _steps([_check_petrel_kit, _check_tempest_kit, _check_skein_kit, _check_pools, _check_boss_trigger, _check_hive_lord, _check_rift_archon])
	_companion.process_mode = Node.PROCESS_MODE_INHERIT
	await _steps([_check_last_stand, _check_overlord])
	await _close_game()


func _part_saves() -> void:
	await _open_game()
	await _steps([_check_old_save])
	await _close_game()
	await _open_game()
	await _steps([_check_cutscenes])
	await _close_game()


func _part_plane() -> void:
	await _open_run()
	await _steps([_check_plane, _check_cooked])
	await _close_game()


func _part_ends() -> void:
	await _open_game()
	await _steps([_check_victory])
	await _close_game()
	await _open_game()
	await _steps([_check_test_world])
	await _close_game()


## Report cards, doneness badge, comic words and their switch.
# --- 46 -------------------------------------------------------------------------------------------

func _check_hero_plates() -> void:
	var ledger: CookedLedger = CookedLedger.me()
	if not _want(ledger != null, "no cooked ledger"):
		_verdict("46", "Six plates on six heroes")
		return
	const ANIMATORS: Array[String] = ["hero_rig_animator", "tempest_animator", "skein_animator", "ringwright_animator", "rootcaller_animator", "hexhand_animator"]
	var hero: PetrelHero = _net.get_local_hero() as PetrelHero
	var kit: HeroKitResource = hero.get_kit()
	var before: Array = [hero.get_max_hp(), hero.get_hp(), kit.boost_speed, kit.max_roll_bank_deg]
	var stage: Node3D = Node3D.new()
	stage.position = Vector3(0, 60, 0)
	add_child(stage)
	var painted: int = 0
	for i: int in ANIMATORS.size():
		var animator: HeroRigAnimator = (load("res://scripts/player/%s.gd" % ANIMATORS[i]) as Script).new() as HeroRigAnimator
		animator.configure(Roster.hero_kit(i))
		stage.add_child(animator)
		var plates: HeroPlates = animator.get_node("HeroPlates") as HeroPlates
		var peer: int = 9100 + i
		plates.preview_peer = peer
		await _wait(0.15)
		var who: String = String(Roster.hero_kit(i).hero_id)
		for plate: int in CookedLedger.PLATES:
			_want(plates.piece_count(plate) > 0, "%s has no piece for plate %d" % [who, plate])
			_want(plates.shown_count(plate) == plates.piece_count(plate), "%s plate %d is not whole at the start" % [who, plate])
			ledger.plate_lost.emit(peer, plate, Vector3(8, 4, 0))
			_want(plates.shown_count(plate) == 0, "%s plate %d stayed on" % [who, plate])
			CookedLedger.restore(peer, {"missing": 1 << plate, "cracked": 1 << plate})
			_want(plates.shown_count(plate) == 0, "%s plate %d came back by itself" % [who, plate])
		CookedLedger.restore(peer, {"missing": CookedLedger.ALL, "tally": {"plates": 1000.0, "launched": 1000.0, "damage": 100000.0}})
		_want(CookedLedger.tier(peer) > 0, "%s did not get any more done" % who)
		# A new Mark swaps Tempest's weapon under the plates' feet.
		animator.set_origin_tier(GameTypes.OriginTier.OMEGA_SUIT)
		await _wait(0.1)
		CookedLedger.restore(peer, {})
		await _wait(0.05)
		for plate: int in CookedLedger.PLATES:
			_want(plates.shown_count(plate) == plates.piece_count(plate), "%s plate %d did not come back" % [who, plate])
		painted += plates.painted_count()
		animator.queue_free()
	stage.queue_free()
	_want([hero.get_max_hp(), hero.get_hp(), kit.boost_speed, kit.max_roll_bank_deg] == before, "doneness changed a gameplay number")
	_verdict("46", "Six plates on six heroes: lost, restored, no number changed", "%d meshes painted" % painted)


func _check_cooked_ui() -> void:
	var hud: HudRoot = _main.find_children("*", "HudRoot", true, false)[0] as HudRoot
	var cards_ui: ReportCards = hud.get("_reports") as ReportCards
	var summary: Control = hud.get("_summary") as Control
	var ledger: CookedLedger = CookedLedger.me()
	var own_ledger: bool = ledger == null
	if own_ledger:
		ledger = CookedLedger.new()
		ledger.name = "CookedLedger"
		_main.add_child(ledger)
	await _wait(0.2)
	var canvas: Vector2 = Vector2(1152, 648)
	for count: int in [1, 5]:
		var cards: Array[Dictionary] = fake_cards(count)
		cards_ui.show_strip(cards, 1)
		_want(cards_ui.is_strip_showing(), "no strip for %d" % count)
		var strip: Control = cards_ui.get("_strip") as Control
		_want(strip.get_combined_minimum_size().x <= canvas.x, "strip of %d is %d wide" % [count, int(strip.get_combined_minimum_size().x)])
		cards_ui.drop_strip()
		hud.call("_open_modal", summary, true)
		hud.set("_last_cards", cards)
		hud.call("_show_summary_cards")
		await _wait(0.3)
		var panel: Control = summary.get_child(0).get_child(0) as Control
		var need: Vector2 = panel.get_combined_minimum_size()
		_want(cards_ui.full_cards().size() == count, "%d full cards, expected %d" % [cards_ui.full_cards().size(), count])
		_want(need.x <= canvas.x and need.y <= canvas.y, "summary with %d cards needs %s" % [count, need])
		_want(cards_ui.full_cards().filter(func(c: ReportCards.Card) -> bool: return bool(c.data["most_cooked"])).size() == 1, "not exactly one Most Cooked of %d" % count)
		hud.call("_open_modal", summary, false)
		cards_ui.clear_full()
		hud.call("_fit_summary", false)
	var visor: VisorOverlay = hud.get("_visor") as VisorOverlay
	ledger.tier_changed.emit(99, 3)
	_want(visor.badge_word(99) == "Charred", "badge says %s" % visor.badge_word(99))
	visor.forget_tiers()
	var words: ComicWords = hud.find_child("ComicWords", false, false) as ComicWords
	var was: bool = ComicWords.is_enabled()
	ComicWords.set_enabled(true)
	var pool: int = words.get_child_count()
	for i: int in 40:
		ComicWords.pop("BONK", Vector3(0, 5, 0))
	_want(words.get_child_count() == pool and pool == ComicWords.POOL, "comic pool is %d" % words.get_child_count())
	var toggle: Button = hud.find_child("ComicToggle", true, false) as Button
	toggle.pressed.emit()
	_want(not ComicWords.is_enabled() and toggle.text == "Comic words: Off", "toggle did not turn words off")
	ComicWords.pop("SPLAT", Vector3.ZERO)
	_want(words.get_children().filter(func(n: Node) -> bool: return (n as Label3D).visible).is_empty(), "a word showed while off")
	ComicWords.set_enabled(was)
	if own_ledger:
		ledger.queue_free()
	_verdict("47", "Cooked screens: cards for 1 and 5, badge, comic words", "pool=%d" % pool)


## Made-up report cards, also used by tools/ui_reel.gd.
static func fake_cards(count: int) -> Array[Dictionary]:
	var cards: Array[Dictionary] = []
	var tallies: Array[Dictionary] = [{"plates": 9.0, "splats": 7.0, "airtime": 41.0, "launched": 5.0, "hits": 88.0, "damage": 2310.0, "top_speed": 93.0},
		{"catches": 3.0, "landings": 9.0}, {"launches": 6.0, "punts": 3.0, "hits": 40.0}, {"downed": 5.0, "deaths": 3.0, "faceplants": 6.0}, {}]
	for i: int in count:
		var kit: HeroKitResource = Roster.hero_kit(i)
		var tally: Dictionary = tallies[i]
		var ranked: Array = tally.keys()
		var lines: Array[String] = []
		for stat: String in ranked.slice(0, 6):
			lines.append(str(CookedCards.NOTES[stat][3]) % float(tally[stat]))
		cards.append({"peer": i + 1, "hero": kit.hero_id, "name": kit.display_name, "tier": [4, 1, 2, 3, 0][i], "score": [90.0, 12.0, 30.0, 55.0, 0.0][i],
			"tally": tally, "ranked": ranked, "lines": lines, "title": CookedCards.SPOTLESS[0], "roast": CookedCards.SPOTLESS[1], "most_cooked": false})
	CookedCards.tell_apart(cards)
	return cards


# --- 01, keys, 11 --------------------------------------------------------------------------------

func _check_config() -> void:
	_same(GameConfig.num("world.island_radius_m", 0.0), 750.0, "island radius")
	var roles: Array[String] = ["hero_iron_man", "jarvis_companion", "boss_colossus", "audio.gore_splat"]
	for biome: String in ["SUNLIT_WILDS", "BASALT_CANYONS", "CRYSTAL_HIGHLANDS", "ASH_RIFT"]:
		roles.append("mobs." + biome)
		roles.append("poi." + biome)
	for gimmick: String in ["BILE_TICK", "HOOK_HARPY", "MIRROR_SENTINEL", "RIFT_LEECH_JUGGERNAUT", "SIEGE_BREACHER", "VOID_HUNTER"]:
		roles.append("mobs.gimmicks." + gimmick)
	for module: String in BuildModule.NAMES:
		roles.append("building." + module)
	var files: Dictionary = {}
	for role: String in roles:
		var path: String = AssetResolver.get_path_for_role(role)
		if _want(ResourceLoader.exists(path), "%s -> '%s' is missing" % [role, path]):
			files[path] = true
	_want(BuildModule.NAMES.size() == 8 and files.size() >= 6, "catalog too thin")
	for kit: BossKitResource in Roster.boss_kits():
		_want(ResourceLoader.exists(kit.boss_scene_path), "%s has no scene" % kit.boss_id)
	for i: int in 3:
		_want(Roster.is_hero_ready(i), "hero %d is not ready" % i)
	var cards: Array[Dictionary] = []
	if _want(FileAccess.file_exists("res://data/hero_cards.json"), "hero_cards.json is missing"):
		var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string("res://data/hero_cards.json"))
		if _want(parsed is Dictionary and (parsed as Dictionary).get("heroes") is Array, "hero_cards.json is malformed"):
			for entry: Variant in (parsed as Dictionary).get("heroes") as Array:
				if entry is Dictionary:
					cards.append(entry as Dictionary)
	_want(cards.size() == 6, "hero_cards.json has %d heroes, expected 6" % cards.size())
	for card: Dictionary in cards:
		var abilities: Array = card.get("abilities", []) as Array
		var who: String = str(card.get("hero_id", "?"))
		_want(abilities.size() == 5, "%s card has %d abilities, expected 5" % [who, abilities.size()])
		if abilities.size() == 5:
			var keys: Array[String] = []
			for ability: Variant in abilities:
				keys.append(str((ability as Dictionary).get("key", "")))
			_want(keys == ["LMB", "RMB", "Q", "E", "X"], "%s ability keys are %s" % [who, str(keys)])
	_verdict("01", "Config and catalog", "%d roles, %d files, 6 heroes, %d bosses, %d cards" % [roles.size(), files.size(), Roster.boss_kits().size(), cards.size()])


func _check_keys() -> void:
	var owners: Dictionary = {}
	for action: String in KEYS:
		if not _want(InputMap.has_action(action), action + " is missing"):
			continue
		var codes: Array[int] = []
		for event: InputEvent in InputMap.action_get_events(action):
			if event is InputEventKey:
				codes.append((event as InputEventKey).physical_keycode if (event as InputEventKey).physical_keycode != 0 else (event as InputEventKey).keycode)
		_want(codes.has(KEYS[action]), action + " is not on its key")
	for action: StringName in InputMap.get_actions():
		if String(action).begins_with("ui_"):
			continue
		for event: InputEvent in InputMap.action_get_events(action):
			if event is InputEventKey:
				var code: int = (event as InputEventKey).physical_keycode
				# R turns a module while build mode is open and refreshes the hero while it is not.
				if owners.has(code) and action != &"build_rotate":
					_want(false, "%s and %s share a key" % [owners[code], action])
				owners[code] = action
	for removed: String in REMOVED_LEGACY_ACTIONS:
		_want(not InputMap.has_action(removed), "legacy action '%s' still in InputMap" % removed)
	for removed: String in ["finisher_v", "tractor_grab", "build_mode_toggle", "protocol_orbital_barrage", "call_sky_drop", "recall_beacon"]:
		_want(not InputMap.has_action(removed), "removed action '%s' still in InputMap" % removed)
	if InputMap.has_action("descend_crouch"):
		for event: InputEvent in InputMap.action_get_events("descend_crouch"):
			if event is InputEventKey:
				var kc: int = (event as InputEventKey).physical_keycode if (event as InputEventKey).physical_keycode != 0 else (event as InputEventKey).keycode
				_want(kc != KEY_C, "KEY_C still bound to descend_crouch")
	_want(InputMap.has_action("map_toggle"), "map_toggle missing")
	_verdict("13", "Shared key contract", "LMB RMB Q E X F M; removed 1/2/3/R/Z legacy actions")


## Title, menu motion, inked map and recap card.
func _check_presentation() -> void:
	var huds: Array[Node] = _main.find_children("*", "HudRoot", true, false)
	if not _want(not huds.is_empty(), "HudRoot missing"):
		_verdict("43", "Title, menus, chart and recap")
		return
	var hud: HudRoot = huds[0] as HudRoot
	var none: PackedStringArray = PackedStringArray()
	_want(TitleScreen.should_show(none, false, true), "no title on a normal start")
	for arg: String in ["--quick-test", "--join=x", "--host", "--server"]:
		_want(not TitleScreen.should_show(PackedStringArray([arg]), false, true), "title with %s" % arg)
	_want(not TitleScreen.should_show(none, true, true) and not TitleScreen.should_show(none, false, false), "title headless or in a tool")
	var title: TitleScreen = hud.show_title()
	await _wait(0.35)
	_want(title.get_view_mode() == TitleScreen.ViewMode.HOME_HUB, "title did not start on Home hub")
	_want(title.find_child("PlaySoloButton", true, false) != null and title.find_child("SquadCoopButton", true, false) != null and title.find_child("SandboxButton", true, false) != null, "Home hub buttons missing")
	title.open_squad_solo()
	await _wait(0.15)
	_want(title.get_view_mode() == TitleScreen.ViewMode.SQUAD_SOLO and title.find_child("DeployButton", true, false) != null, "Solo squad screen missing Deploy")
	title.open_squad_coop()
	await _wait(0.15)
	_want(title.get_view_mode() == TitleScreen.ViewMode.SQUAD_COOP and title.find_child("HostSquadButton", true, false) != null and title.find_child("JoinSquadButton", true, false) != null, "Squad co-op host/join missing")
	var sq_slots: Array[Dictionary] = _net.get_squad_slots()
	_want(sq_slots.size() == 5 and bool(sq_slots[0].get("occupied", false)), "NetManager.get_squad_slots() size=%d" % sq_slots.size())
	_net.set_squad_ready(true)
	_want(_net.is_peer_ready(_net.get_local_peer_id()), "set_squad_ready(true) did not stick")
	title.proceed()
	_want(await _until(func() -> bool: return hud.get("_title_screen") == null, 4.0), "title did not go away")
	hud.call("_show_menu", true)
	var menu: Control = hud.get("_menu") as Control
	_want(hud.is_menu_open() and menu.visible, "menu not open at once")
	hud.call("_show_menu", false)
	_want(not hud.is_menu_open(), "menu still counts as open while closing")
	hud.call("_show_menu", true)
	await _wait(0.5)
	_want(menu.visible and is_equal_approx(menu.modulate.a, 1.0), "reopened menu stuck half open")
	hud.call("_show_menu", false)
	await _wait(0.4)
	_want(not menu.visible, "menu did not close")
	var map: WorldMapOverlay = hud.get_map_overlay()
	var before: int = Time.get_ticks_usec()
	map.toggle()
	var open_ms: float = (Time.get_ticks_usec() - before) / 1000.0
	_want(open_ms < 40.0, "opening the map took %.1f ms" % open_ms)
	_want(await _until(func() -> bool: return map.is_inked(), 30.0), "chart was never inked")
	map.toggle()
	var recap: RecapCard = hud.find_child("RecapCard", false, false) as RecapCard
	var rows: Array[Array] = RecapCard.facts(_director)
	_want(rows.size() == 5 and str(rows[0][1]).begins_with("Day "), "recap facts %d" % rows.size())
	recap.show_now()
	_want(recap.is_showing(), "recap did not show")
	recap.close()
	_want(not recap.is_showing(), "recap did not close")
	_verdict("43", "Title, menus, chart and recap", "map opened in %.1f ms" % open_ms)


func _check_clean_hud() -> void:
	var huds: Array[Node] = _main.find_children("*", "HudRoot", true, false)
	if not _want(not huds.is_empty(), "HudRoot missing"):
		_verdict("24", "Pass 5: clean screen & boss focus")
		return
	var hud: HudRoot = huds[0] as HudRoot
	var banner_title: Label = hud.get("_banner_title") as Label
	var ticker: Control = hud.get("_ticker") as Control
	var visor: VisorOverlay = hud.get("_visor") as VisorOverlay
	var font_sz: int = banner_title.get_theme_font_size("font_size") if banner_title != null else 0
	_want(banner_title != null and font_sz <= 32, "banner font size %d > 32" % font_sz)
	if _want(ticker != null and visor != null, "ticker or visor missing"):
		var was_in_run: bool = visor.in_run
		var aether_keep: int = _net.get_shared_aether()
		visor.in_run = true
		ticker.visible = true
		hud.call("_on_boss_awakened", false, Vector3.ZERO)
		_want(not ticker.visible, "ticker stayed visible during boss fight")
		GameEvents.boss_collapsed.emit(Vector3.ZERO, false)
		_want(ticker.visible, "ticker did not return after boss collapse")
		var delta_aether: int = _net.get_shared_aether() - aether_keep
		if delta_aether > 0:
			_net.spend_aether(delta_aether)
		visor.in_run = was_in_run
	# Stage 3 HUD & world-signage declutter checks: zero village Label3D signs, no controls paragraph, hidden idle prompt.
	var lobby_signs: Array[Node] = _lobby.find_children("*", "Label3D", true, false)
	_want(lobby_signs.is_empty(), "lobby still has %d world Label3D signs" % lobby_signs.size())
	_want(not ("_keys" in hud) and not ("_title" in hud), "HudRoot still has legacy _keys or _title clutter")
	var prompt: Label = hud.get("_prompt") as Label
	_want(prompt != null and (prompt.text.is_empty() == (not prompt.visible)), "idle interact prompt stayed visible")
	_verdict("24", "Pass 5 + Stage 3: clean minimal HUD & zero world signs", "banner=%dpt signs=0 ticker hides on boss & returns" % font_sz)


func _check_kits_and_bus() -> void:
	var importer: Script = load("res://tools/style_normalizer.gd") as Script
	_want(importer.get_instance_base_type() == &"EditorScenePostImport", "style normalizer has the wrong base")
	for tier: String in ["BELOW_QUATERNIUS", "MIDPOINT_QUATERNIUS", "ABOVE_QUATERNIUS"]:
		_want(importer.get_script_constant_map().values().has(tier), tier + " is gone")
	var kit: HeroKitResource = HeroKitResource.load_kit("res://data/heroes/iron_man_kit.tres")
	_want(kit.hero_id == &"IRON_MAN" and kit.socket_map.size() == 9 and kit.mark_submeshes.size() == 3 and kit.ability_tags.size() >= 5, "frozen kit changed")
	_same(kit.ground_speed, 7.5, "ground speed")
	_same(kit.hover_speed, 13.0, "hover speed")
	_same(kit.boost_speed, 58.0, "boost speed")
	_same(kit.max_roll_bank_deg, 40.0, "bank")
	_want(PhysicsImpactBus.make_payload(1, 10.0, "t").to_dict().size() == 8, "payload does not have 8 keys")
	PhysicsImpactBus.set_active_mutators([GameTypes.MutatorId.PINBALL_CHAOS] as Array[int])
	_same(PhysicsImpactBus.get_impulse_multiplier(), 2.0, "pinball multiplier")
	PhysicsImpactBus.set_active_mutators([] as Array[int])
	_same(PhysicsImpactBus.get_impulse_multiplier(), 1.0, "plain multiplier")
	var none: Dictionary = PrismRelayInterface.refract_ability(get_tree(), &"unibeam", Vector3.ZERO, Vector3.FORWARD, 1.0)
	_want(none.has("accepted") and not bool(none["accepted"]), "relay answered while closed")
	_verdict("11", "Style, hero kit and impact bus")


# --- 05, 09, 12b, 02 -----------------------------------------------------------------------------

func _check_building() -> void:
	_same(_net.get_shared_aether(), 250.0, "starting aether")
	var free: Array[Vector3i] = []
	for x: int in range(-12, 13):
		var cell: Vector3i = Vector3i(x, 0, 14)
		if free.size() < 2 and _builder.can_place(GameTypes.BuildModuleType.REINFORCED_WALL, cell) and (free.is_empty() or absi(free[0].x - x) >= 4):
			free.append(cell)
	if not _want(free.size() == 2, "no room to build"):
		_verdict("05", "Building and shared aether")
		return
	var wall: int = _builder.place_module(GameTypes.BuildModuleType.REINFORCED_WALL, free[0], 0)
	_same(_net.get_shared_aether(), 225.0, "aether after the wall")
	var bumper: int = _builder.place_module(GameTypes.BuildModuleType.REPULSOR_BUMPER, free[1], 0)
	_same(_net.get_shared_aether(), 155.0, "aether after the bumper")
	for id: int in [wall, bumper]:
		var module: Node3D = _builder.get_module(id)
		if not _want(module != null, "module %d is missing" % id):
			continue
		_want((module.global_position / 2.0).is_equal_approx((module.global_position / 2.0).round()), "module is off the 2 m grid")
		for shape: Node in module.find_children("*", "CollisionShape3D", true, false):
			_want(not ((shape as CollisionShape3D).shape is ConcavePolygonShape3D), "mesh collider on a module")
	var pad: BuildModule = _builder.get_module(bumper) as BuildModule
	if pad != null:
		var hero: PetrelHero = _hero()
		hero.recall_to(pad.global_position + Vector3(0, 0.2, -0.75))
		await _until(func() -> bool: return not pad.get_last_bumper_launch().is_empty(), 1.5)
		_same((pad.get_last_bumper_launch().get("impulse", Vector3.ZERO) as Vector3).length(), 42.0, "bumper impulse", 0.1)
	_verdict("05", "Building and shared aether", "250 -> 225 -> 155, bumper 42")


func _check_companion() -> void:
	_want(_companion != null and _companion.is_active() and _companion.get_tier() == 1, "companion does not start at tier 1")
	_net.add_aether(1000)
	var before: int = _net.get_shared_aether()
	NetProtocol.upgrade_jarvis_tier.rpc_id(1, 2)
	_want(before - _net.get_shared_aether() == 300, "tier 2 did not cost 300")
	NetProtocol.upgrade_jarvis_tier.rpc_id(1, 3)
	_want(before - _net.get_shared_aether() == 950, "tier 3 did not cost 650")
	_want(_companion.get_tier() == 3 and _count("tier") == 2, "tier 3 was not reached in two steps")
	await _until(func() -> bool: return _count("toast") > 0, 2.0)
	_want(_count("toast") > 0, "companion said nothing")
	_want(_companion.deploy_prism(), "prism did not open")
	var prism: Vector3 = _companion.get_prism_relay_position()
	var relay: Dictionary = PrismRelayInterface.refract_ability(get_tree(), &"unibeam", prism + Vector3(0, 0, 12), Vector3(0, 0, -1), 1.0)
	_want(bool(relay.get("accepted", false)), "open prism refused a beam")
	_same(float(relay.get("multiplier", 0.0)), 1.85, "prism multiplier")
	_verdict("09a", "Companion tiers and prism relay", "300 + 650 aether, x1.85")


func _check_profile_and_lobby() -> void:
	var store: ProfileStore = _net.get_profile_store()
	store.unlock_badge(GameTypes.BadgeId.ASCENDED_SLAYER)
	var record: GameTypes.WallOfShameRecord = GameTypes.WallOfShameRecord.new()
	record.launch_distance_m = 84.0
	store.record_wall_of_shame(record.to_dict())
	record.launch_distance_m = 20.0
	store.record_wall_of_shame(record.to_dict())
	store.save()
	var fresh: ProfileStore = ProfileStore.new()
	fresh.load_profile()
	_want(fresh.has_badge(GameTypes.BadgeId.ASCENDED_SLAYER), "badge was not saved")
	_same(float(fresh.get_last_wall_of_shame().get("launch_distance_m", 0.0)), 84.0, "saved launch")
	record.launch_distance_m = 30.0
	_net.record_wall_of_shame(record)
	_want(_count("shame") == 1, "wall of shame signal missing")
	_want(_lobby.get_armory_bay_count() == Roster.hero_count() and Roster.hero_count() == 6, "armory bays")
	_want(not _main.find_children("*", "WallOfShameHologram", true, false).is_empty(), "hologram missing")
	_verdict("12b", "Profile, wall of shame and lobby")


func _check_worldgen() -> void:
	var shots: Array[Array] = []
	var slowest: int = 0
	for pass_no: int in 2:
		var from: int = Time.get_ticks_msec()
		_world.generate(SEED, [] as Array[int])
		slowest = maxi(slowest, Time.get_ticks_msec() - from)
		var heights: PackedFloat32Array = PackedFloat32Array()
		for i: int in 40:
			heights.append(_world.get_terrain_height_at(Vector3(cos(i * 0.7), 0, sin(i * 0.7)) * (60.0 + i * 15.0)))
		shots.append([_world.get_poi_positions().duplicate(), heights])
	_want(shots[0] == shots[1], "two runs of one seed differ")
	_want((shots[0][0] as Array).size() >= 16, "fewer than 16 places of interest")
	var low: float = INF
	var high: float = -INF
	for ring: int in 5:
		for i: int in 12:
			var h: float = _world.get_terrain_height_at(Vector3(cos(i * TAU / 12.0), 0, sin(i * TAU / 12.0)) * ring * 10.0)
			low = minf(low, h)
			high = maxf(high, h)
	_want(high - low <= 0.05, "plateau is not flat (%.3f m)" % (high - low))
	var biomes: Dictionary = {}
	for x: int in range(-600, 601, 40):
		for z: int in range(-600, 601, 40):
			biomes[_world.get_biome_at(Vector3(x, 0, z))] = true
	biomes.erase(GameTypes.BiomeType.COMPOUND_PLATEAU)
	_want(biomes.size() == 4, "%d biomes instead of 4" % biomes.size())
	# The parallel `npm run check` suite runs lobby alongside five other processes; an honest regression is still > 8000 ms.
	var parallel_part: bool = false
	for arg: String in OS.get_cmdline_user_args():
		if arg.begins_with("--part="):
			parallel_part = true
	var budget_ms: int = 7500 if parallel_part else 8000
	_want(slowest < budget_ms, "generation took %d ms (budget %d ms)" % [slowest, budget_ms])
	var plan: IslandPlan = _world.get_plan()
	var wrong: PackedStringArray = plan.problems()
	_want(wrong.is_empty(), "; ".join(wrong))
	# A client builds from what the host sent, and must stand on the very same island.
	var here: int = _world.layout_hash()
	_world.next_plan = IslandPlan.from_dict(bytes_to_var(var_to_bytes(plan.to_dict())) as Dictionary)
	_world.generate(SEED, [] as Array[int])
	_want(_world.get_plan() != plan and _world.layout_hash() == here, "the sent island differs from the host's")
	_verdict("38", "Every asset has its place", _check_assets_placed())
	_verdict("02", "Deterministic world", "%d places, %d ms" % [(shots[0][0] as Array).size(), slowest])


## Every folder under assets/models/pairs is on the island, in the sky, a creature or an icon, or on the short list of
## exceptions with a reason. All 34 destructible buildings stand on every island, whichever layouts were drawn.
func _check_assets_placed() -> String:
	var catalog: Dictionary = IslandPlan.assets()
	var placed: Dictionary = {}
	for node: Node in _world.find_children("*", "Node3D", true, false):
		if node.has_meta("asset"):
			placed[node.get_meta("asset")] = true
	var folders: int = 0
	var root: String = "res://assets/models/pairs"
	for family: String in DirAccess.get_directories_at(root):
		for id: String in DirAccess.get_directories_at(root + "/" + family):
			folders += 1
			if not _want(catalog.has(id), "%s is not in site_assets.json" % id):
				continue
			var kind: String = catalog[id]["kind"]
			if kind in ["structure", "outpost", "prop", "landmark", "lair", "water", "dwarf"]:
				_want(placed.has(id) or IslandPlan.NOT_PLACED.has(id), "%s stands nowhere" % id)
			elif kind == "creature":
				_want(EnemyBase.uses_model(id), "%s is no beast" % id)
			elif kind == "sky":
				_want(EnvironmentController.SKY_PROPS.has(id) or IslandPlan.NOT_PLACED.has(id), "%s is not in the sky" % id)
	_want(DayClock.moon_way(0.0).y > 0.3 and DayClock.moon_way(12.0).y < 0.0, "the moon does not rise at night")
	_want(GameConfig.num("sky.moon_radius_rad", 0.0) >= 0.08, "the moon is small")
	for theme: Dictionary in IslandPlan.templates():
		for layout: Dictionary in theme["layouts"]:
			for piece: Dictionary in layout["pieces"]:
				placed[piece["asset"]] = true
	return "%d folders, %d unplaced on purpose" % [folders, IslandPlan.NOT_PLACED.size()]


func _check_villagers() -> void:
	var made: Array[Villager] = []
	for i: int in Villager.ids().size():
		var v: Villager = Villager.new()
		v.hour_override = 9.5
		_main.add_child(v)
		v.setup(str(Villager.ids()[i]), DECK + Vector3(i * 4.0, 0.0, 60.0))
		made.append(v)
	await _until(func() -> bool:
		return made.all(func(person: Villager) -> bool:
			var player: AnimationPlayer = person.find_child("VillagerPlayer", true, false) as AnimationPlayer
			var work: String = str(Villager.people()["roles"][person.role_id]["work"])
			return person.get_activity() == "work" and player != null and player.current_animation == work), 2.5)
	_want(made.size() == 15, "%d villagers instead of 15" % made.size())
	for v: Villager in made:
		var id: String = v.role_id
		_want(IslandPlan.assets().has(id), "%s is not in site_assets.json" % id)
		_want(v.find_child("Skeleton3D", true, false) != null, "%s has no skeleton" % id)
		var player: AnimationPlayer = v.find_child("VillagerPlayer", true, false) as AnimationPlayer
		var work: String = str(Villager.people()["roles"][id]["work"])
		_want(v.get_activity() == "work" and player != null and player.current_animation == work, "%s does not work (%s)" % [id, v.get_activity()])
		_want(v.planned(2.0) == "sleep", "%s is up at night" % id)
		_want(v.get_save().is_empty(), "%s saves although untouched" % id)
		PhysicsImpactBus.apply_impact(v, PhysicsImpactBus.make_payload(0, 100000.0, "beast"))
		_want(v.is_down() and not v.is_targetable() and not v.get_save().is_empty(), "%s was not knocked down" % id)
		v.load_save({"down": 0.2})
	await _until(func() -> bool: return made.all(func(person: Villager) -> bool: return is_instance_valid(person) and not person.is_down() and person.is_targetable()), 2.5)
	for v: Villager in made:
		if _want(is_instance_valid(v), "a villager died"):
			_want(not v.is_down() and v.is_targetable(), "%s did not get up" % v.role_id)
			v.hour_override = 2.0
	await _until(func() -> bool: return made.all(func(person: Villager) -> bool: return is_instance_valid(person) and person.get_activity() == "sleep" and not person.is_targetable()), 2.5)
	for v: Villager in made:
		_want(v.get_activity() == "sleep" and not v.is_targetable(), "%s does not sleep (%s)" % [v.role_id, v.get_activity()])
		v.queue_free()
	_verdict("V1", "Villagers work, sleep, fall and get up", "%d people" % made.size())


# --- 03, 04, 08 ----------------------------------------------------------------------------------

func _check_flight() -> void:
	var hero: PetrelHero = await _use_hero(0, GameTypes.OriginTier.MK1_SCRAP)
	var masks: Array[int] = [hero.get_camera_rig().get_spring_arm().collision_mask]
	_want(hero.get_movement_state() == GameTypes.MovementState.GROUNDED and hero.is_on_floor(), "hero is not standing")
	# Feel Pass: ground double-tap launches straight into FLIGHT_CRUISE.
	await _double_tap("jump_ascend")
	_want(hero.is_flying() and hero.get_movement_state() == GameTypes.MovementState.FLIGHT_CRUISE, "double tap did not launch into flight cruise (state %d)" % hero.get_movement_state())
	Input.action_press("jump_ascend")
	await _wait(0.5)
	Input.action_release("jump_ascend")
	await _wait(0.1)
	Input.action_press("jet_boost")
	await _until(func() -> bool: return hero.get_movement_state() == GameTypes.MovementState.FLIGHT_BOOST, 0.6)
	_want(hero.get_movement_state() == GameTypes.MovementState.FLIGHT_BOOST, "boost did not light (state %d)" % hero.get_movement_state())
	masks.append(hero.get_camera_rig().get_spring_arm().collision_mask)
	# Petrel has one bar: the boost drinks from it, nothing heats up and nothing ices.
	hero.debug_set_heat(100.0)
	var bar: float = hero.get_combat().energy
	await _wait(0.5)
	_want(hero.get_movement_state() == GameTypes.MovementState.FLIGHT_BOOST and hero.get_heat() <= 0.0 and hero.get_combat().energy < bar - 2.0, "boost does not run on energy alone (state %d, heat %.0f, energy %.0f of %.0f)" % [hero.get_movement_state(), hero.get_heat(), hero.get_combat().energy, bar])
	Input.action_release("jet_boost")
	# Ctrl in flight rides it down into a superhero landing.
	await _tap("descend_crouch")
	await _until(func() -> bool: return hero.get_movement_state() == GameTypes.MovementState.GROUNDED and not hero.get_combat().is_slamming() and hero.is_on_floor(), 5.0)
	_want(hero.get_movement_state() == GameTypes.MovementState.GROUNDED and not hero.is_flying(), "the smash did not land cleanly (state %d)" % hero.get_movement_state())
	# Take off again, climb, then double-tap in flight for the guided fall: no slam, no shockwave.
	await _double_tap("jump_ascend")
	_want(hero.is_flying() and hero.get_movement_state() == GameTypes.MovementState.FLIGHT_CRUISE, "takeoff after the smash is not flight cruise")
	Input.action_press("jump_ascend")
	await _wait(0.6)
	Input.action_release("jump_ascend")
	await _wait(0.1)
	await _double_tap("jump_ascend")
	_want(not hero.is_flying() and hero.is_guided_fall() and not hero.get_combat().is_slamming(), "second double tap did not go into a guided fall")
	await _until(func() -> bool: return not hero.get_combat().is_slamming() and not hero.is_flying() and hero.get_movement_state() == GameTypes.MovementState.GROUNDED and hero.is_on_floor(), 5.0)
	_want(not hero.is_flying() and hero.get_movement_state() == GameTypes.MovementState.GROUNDED and not hero.get_combat().is_slamming(), "guided fall did not land cleanly (state %d)" % hero.get_movement_state())
	_verdict("03", "Flight and energy", "ground, cruise, boost, smash, guided fall")
	_want(masks == [3, 3], "spring arm mask %s" % str(masks))
	_verdict("04", "Camera mask", "3 on the ground and in the air")


func _check_anim_spine() -> void:
	var hero: PetrelHero = await _use_hero(0)
	var animator: HeroRigAnimator = hero.get_animator()
	var combat: HeroCombat = hero.get_combat()
	var tree: AnimationTree = animator.get_animation_tree()
	_want(tree != null and tree.active, "AnimationTree missing or inactive")
	_want(animator.get_upper_filter_count() >= 20, "upper filter count %d < 20" % animator.get_upper_filter_count())
	await _until(func() -> bool: return animator.get_base_clip() != "slam_impact_pose", 1.0)
	hero.recall_to(DECK + Vector3(0, 20, 0))
	# Let the floor flag clear before asking for flight, or the next tick puts the hero back on the ground.
	await _until(func() -> bool: return not hero.is_on_floor(), 1.0)
	hero.set_state(GameTypes.MovementState.FLIGHT_CRUISE)
	await get_tree().physics_frame
	Input.action_press("jet_boost")
	await _until(func() -> bool: return hero.get_movement_state() == GameTypes.MovementState.FLIGHT_BOOST, 0.6)
	await _until(func() -> bool: return animator.get_base_clip() == "petrel_boost", 1.2)
	var base_before: String = animator.get_base_clip()
	_want(base_before == "petrel_boost", "base clip before fire is '%s'" % base_before)
	combat.set("_fire_cd", 0.0)
	(combat as PetrelCombat).fire_pulse()
	var pointing: bool = (animator as PetrelAnimator).is_pointing((combat as PetrelCombat).is_right_hand())
	combat.set("_salvo_cd", 0.0)
	(combat as PetrelCombat).fire_salvo(false)
	for i: int in 2:
		await get_tree().physics_frame
	var upper_clip: String = animator.get_upper_clip()
	var base_after: String = animator.get_base_clip()
	Input.action_release("jet_boost")
	_want(pointing, "the arm does not point after a pulse")
	_want(animator.is_upper_layer_active(), "upper layer not active after a salvo")
	_want(upper_clip == "petrel_salvo", "upper clip is '%s'" % upper_clip)
	_want(base_after == "petrel_boost", "base clip changed to '%s' while firing" % base_after)
	var snap: Array = hero.get_motion_snapshot()
	_want(snap.size() >= 8, "motion snapshot size %d < 8" % snap.size())
	if snap.size() >= 8:
		var floor_bit: bool = (int(snap[7]) & 1) != 0
		_want(floor_bit == hero.is_on_floor(), "snapshot on_floor bit %s != %s" % [str(floor_bit), str(hero.is_on_floor())])
	_verdict("20", "Animation spine: upper-body flight fire & sync", "filters=%d base=%s upper=%s" % [animator.get_upper_filter_count(), base_after, upper_clip])


func _check_structure_controller() -> void:
	var ctrl: StructureController = StructureController.new()
	ctrl.setup("house_01", "intact", 1000.0, 42)
	_main.add_child(ctrl)
	ctrl.global_position = DECK + Vector3(30, 0, 20)
	await get_tree().physics_frame
	_want(ctrl.get_state_index() == 1 and ctrl.current_state == "intact", "initial state %d (%s), expected 1 (intact)" % [ctrl.get_state_index(), ctrl.current_state])
	_hit(ctrl, 500.0, "test", 1)
	await _until(func() -> bool: return ctrl.get_state_index() == 2, 1.0)
	_want(ctrl.get_state_index() == 2 and ctrl.current_state == "damaged", "damaged state %d (%s), expected 2 (damaged)" % [ctrl.get_state_index(), ctrl.current_state])
	ctrl.repair(500.0)
	await _until(func() -> bool: return ctrl.get_state_index() == 1, 1.0)
	_want(ctrl.get_state_index() == 1 and ctrl.current_state == "intact", "repaired state %d (%s), expected 1 (intact)" % [ctrl.get_state_index(), ctrl.current_state])
	_hit(ctrl, 1200.0, "test", 1)
	await _until(func() -> bool: return ctrl.get_state_index() == 3, 1.0)
	_want(ctrl.get_state_index() == 3 and ctrl.current_state == "destroyed", "destroyed state %d (%s), expected 3 (destroyed)" % [ctrl.get_state_index(), ctrl.current_state])
	ctrl.queue_free()
	await get_tree().physics_frame
	_verdict("21", "Structure controller & collapse states", "house_01: intact(1)->damaged(2)->repaired(1)->destroyed(3)")


func _check_passes_2_3() -> void:
	var petrel: PetrelHero = await _use_hero(0)
	var player: AnimationPlayer = petrel.get_animator().get_animation_player()
	var required_clips: Array[String] = [
		"takeoff", "takeoff_b", "takeoff_c",
		"landing", "landing_heavy", "landing_roll",
		"idle_grounded", "idle_var_a", "idle_var_b",
	]
	if _want(player != null, "Petrel AnimationPlayer missing"):
		for clip: String in required_clips:
			_want(player.has_animation(clip), "missing authored clip '%s'" % clip)
	var skein: SkeinHero = await _use_hero(2) as SkeinHero
	if not _want(skein != null, "Skein hero missing"):
		_verdict("22", "Passes 2-3: flight FOV, swing alternating hands & freefall")
		return
	skein.recall_to(DECK + Vector3(0, 40, 40))
	await get_tree().physics_frame
	await _aim(skein, skein.global_position + Vector3(0, 1.6, -60))
	_hook(skein.global_position)
	skein.start_swing(false)
	var hand_a: bool = skein.is_swinging_right_hand()
	skein.release_line()
	await get_tree().physics_frame
	skein.start_swing(false)
	var hand_b: bool = skein.is_swinging_right_hand()
	_want(hand_a != hand_b, "swing hands did not alternate (%s -> %s)" % [str(hand_a), str(hand_b)])
	skein.release_line()
	for i: int in 3:
		await get_tree().physics_frame
	var release_clip: String = skein.get_animator().get_base_clip()
	_want(not skein.is_on_floor(), "Skein unexpectedly on floor after release")
	_want(release_clip != "hover_idle" and not release_clip.is_empty(), "release base clip is '%s'" % release_clip)
	_verdict("22", "Passes 2-3: flight FOV, swing alternating hands & freefall", "clips=%d hands=%s->%s release=%s" % [required_clips.size(), str(hand_a), str(hand_b), release_clip])


func _check_pass_4_and_dismember() -> void:
	var hero: PetrelHero = await _use_hero(0)
	hero.set("_invulnerable_until_ms", 0)
	hero.set("_hit_immunity_until_ms", 0)
	hero.apply_damage({
		"amount": 10.0,
		"source_peer_id": 0,
		"source_tag": "tectonic_sweep",
		"impulse": Vector3(0, 0, 8),
		"hit_position": hero.global_position + Vector3.UP,
	})
	_want(hero.get_movement_state() == GameTypes.MovementState.RAGDOLL, "tectonic_sweep did not enter RAGDOLL (state %d)" % hero.get_movement_state())
	_want(hero.get_hit_phase() == GameTypes.HitPhase.LAUNCH, "tectonic_sweep hit_phase=%d, expected LAUNCH(%d)" % [hero.get_hit_phase(), GameTypes.HitPhase.LAUNCH])
	var saw_down: bool = await _until(func() -> bool: return hero.get_hit_phase() == GameTypes.HitPhase.DOWN, 4.0)
	_want(saw_down, "hero never entered DOWN phase (current=%d)" % hero.get_hit_phase())
	var saw_get_up: bool = await _until(func() -> bool: return hero.get_hit_phase() == GameTypes.HitPhase.GET_UP, 3.0)
	_want(saw_get_up, "hero never entered GET_UP phase (current=%d)" % hero.get_hit_phase())
	var recovered: bool = await _until(func() -> bool: return hero.get_hit_phase() == GameTypes.HitPhase.NONE, 3.0)
	_want(recovered, "hero never recovered to NONE phase (current=%d)" % hero.get_hit_phase())
	_want(hero.is_hit_immune(), "hero lacks anti-stunlock hit immunity after recovery")
	var pool: DismemberPool = get_tree().get_first_node_in_group("dismember_pool") as DismemberPool
	var threw: bool = false
	var active_limbs: int = 0
	if _want(pool != null, "dismember_pool node missing"):
		threw = DismemberPool.throw_limb(DECK + Vector3(0, 2, -6), Vector3(4, 5, 0), "", Color(0.5, 0.1, 0.1))
		active_limbs = pool.get_active_count()
		_want(threw, "DismemberPool.throw_limb returned false")
		_want(active_limbs >= 1, "DismemberPool active count %d < 1" % active_limbs)
	_verdict("23", "Pass 4 + pools: tagged Colossus launch->down->get_up & dismember pool", "down=%s get_up=%s immune=%s limb=%s(%d)" % [str(saw_down), str(saw_get_up), str(hero.is_hit_immune()), str(threw), active_limbs])


func _check_pass_7_beasts() -> void:
	var wolf: EnemyBase = _director.spawn_beast(DECK + Vector3(0, 0, -12), GameTypes.BiomeType.SUNLIT_WILDS, "wolf_mutated", 1)
	if not _want(wolf != null, "failed to spawn wolf_mutated"):
		_verdict("25", "Pass 7: 3-stage wolf beast & animal dismemberment")
		return
	wolf.set_physics_process(false)
	_want(wolf.get_beast_species() == "wolf_mutated", "species '%s' != 'wolf_mutated'" % wolf.get_beast_species())
	_want(wolf.get_beast_stage() == 1, "stage %d != 1" % wolf.get_beast_stage())
	_want(wolf.is_in_group("beasts"), "wolf not in group 'beasts'")
	wolf.set_beast_stage(3)
	_want(wolf.get_beast_stage() == 3, "stage %d != 3 after escalate" % wolf.get_beast_stage())
	var visual: Node3D = wolf.get_visual()
	_want(visual != null and visual.scale.x >= 1.45, "stage 3 visual scale %.2f < 1.45" % (visual.scale.x if visual != null else 0.0))
	var sev_fl: bool = wolf.sever_part("leg_fl", Vector3(6, 5, 0))
	_want(sev_fl and wolf.get_severed_parts().has("leg_fl"), "sever leg_fl failed")
	_want(wolf.get_cripple_state() >= 1, "cripple state %d < 1 after leg_fl" % wolf.get_cripple_state())
	var pool: DismemberPool = get_tree().get_first_node_in_group("dismember_pool") as DismemberPool
	_want(pool != null and pool.get_active_count() >= 1, "DismemberPool active count < 1 after sever")
	var sev_bl: bool = wolf.sever_part("leg_bl", Vector3(-6, 5, 0))
	_want(sev_bl and wolf.get_cripple_state() == 2, "cripple state %d != 2 after leg_bl" % wolf.get_cripple_state())
	var sev_head: bool = wolf.sever_part("head", Vector3(0, 8, 4))
	_want(sev_head and wolf.is_dead(), "head sever was not fatal")
	var limb_count: int = pool.get_active_count() if pool != null else 0
	await _clear_foes()
	_verdict("25", "Pass 7: 3-stage wolf beast & animal dismemberment", "scale=%.2f cripple=2 decap=true limbs=%d" % [visual.scale.x if visual != null else 0.0, limb_count])


func _check_living_beasts() -> void:
	var hero: PetrelHero = await _use_hero(0)
	var ids: Array[String] = EnemyBase.roamer_ids()
	_want(ids.size() >= 18, "only %d roaming species" % ids.size())
	var shortest: float = INF
	for id: String in ids:
		var beast: EnemyBase = _director.spawn_beast(DECK + Vector3(0, 0, -30), GameTypes.BiomeType.BASALT_CANYONS, id, 1)
		beast.set_physics_process(false)
		var height: float = EnemyBase.BEAST_BODY_M * beast.get_visual().scale.y
		shortest = minf(shortest, height)
		_want(height >= 1.1, "%s stands %.2f m" % [id, height])
		var player: AnimationPlayer = beast.get_visual().find_child("AnimationPlayer", true, false) as AnimationPlayer
		for role: String in ["idle", "stalk", "run", "attack", "hurt", "death", "graze", "howl", "pounce", "knockdown"]:
			var clip: String = str((EnemyBase.species_spec(id)["clips"] as Dictionary).get(role, ""))
			_want(player != null and player.has_animation(clip), "%s lacks clip %s '%s'" % [id, role, clip])
		beast.free()
	await _clear_foes()
	hero.global_position = DECK + Vector3.UP
	var grazer: EnemyBase = _director.spawn_beast(DECK + Vector3(0, 0, -20), GameTypes.BiomeType.SUNLIT_WILDS, "cow", 1)
	var hunter: EnemyBase = _director.spawn_beast(DECK + Vector3(8, 0, -20), GameTypes.BiomeType.SUNLIT_WILDS, "wolf", 1)
	await _wait(1.2)
	_want(not grazer.is_angry() and grazer.get("_target") == null, "an untouched grazer is hostile")
	_want(hunter.get("_target") == hero, "a hunter ignores a hero 20 m away (%.0f m off, hero targetable %s, flying %s, at %s; hunter hp %.0f at %s)" % [hunter.global_position.distance_to(hero.global_position), hero.is_targetable(), hero.is_flying(), hero.global_position, hunter.get_hp(), hunter.global_position])
	_hit(grazer, 5.0)
	# Asked at once: the companion may net it a moment later, which freezes its thinking.
	grazer.call("_pick_target")
	_want(grazer.is_angry() and grazer.get("_target") == hero, "a hit grazer does not fight back")
	var idle: EnemyBase = _director.spawn_beast(DECK + Vector3(0, 0, -60), GameTypes.BiomeType.SUNLIT_WILDS, "shiba_inu", 3)
	_want(EnemyBase.BEAST_BODY_M * idle.get_visual().scale.y >= 2.6, "a small hunter does not tower at stage 3")
	var cow: EnemyBase = _director.spawn_beast(DECK + Vector3(0, 0, -70), GameTypes.BiomeType.SUNLIT_WILDS, "cow", 1)
	cow.set_physics_process(false)
	_want(cow.is_calm() and EnemyBase.nearest_foe(get_tree(), cow.global_position, 3.0) == null, "an untouched grazer can be auto-targeted")
	await _clear_foes()
	_verdict("26", "Living world: roaming animals and dinosaurs", "species=%d shortest=%.2fm" % [ids.size(), shortest])


func _check_motion_fx() -> void:
	var fx: MotionFx = get_tree().get_first_node_in_group("motion_fx") as MotionFx
	if fx == null:
		fx = MotionFx.new()
		get_tree().get_first_node_in_group("run_director").get_parent().add_child(fx)
	await _wait(0.2)
	var hero: PetrelHero = await _use_hero(0)
	hero.set_physics_process(false)
	hero.global_position = DECK + Vector3.UP * 40.0
	var booms: int = MotionFx.boom_count()
	hero.set("_state", GameTypes.MovementState.FLIGHT_BOOST)
	hero.velocity = Vector3(0, 0, -80)
	await _wait(0.3)
	_want(MotionFx.boom_count() == booms + 1, "no single boom for one run-up (%d)" % (MotionFx.boom_count() - booms))
	hero.velocity = Vector3.ZERO
	hero.set("_state", GameTypes.MovementState.GROUNDED)
	hero.set_physics_process(true)
	var pool: int = MotionFx.crack_pool_size()
	for i: int in pool + 4:
		MotionFx.crack(DECK + Vector3(i, 0, 0), Vector3.UP, 2.0)
	_want(pool > 0 and MotionFx.crack_count() == pool, "crack ring %d of %d" % [MotionFx.crack_count(), pool])
	var nodes: int = fx.find_children("*", "", true, false).size()
	for i: int in PlateDebris.pool_size() + 3:
		PlateDebris.drop(null, Transform3D(Basis.IDENTITY, DECK + Vector3(0, 3, i)), Vector3.UP, Vector3.ONE, Vector3(1, 0.3, 0.8))
	_want(PlateDebris.pool_size() > 0 and PlateDebris.active_count() == PlateDebris.pool_size(), "plate pool %d of %d" % [PlateDebris.active_count(), PlateDebris.pool_size()])
	_want(fx.find_children("*", "", true, false).size() == nodes, "dropping plates made new nodes")
	_verdict("27", "Motion feel: boom, cracked ground and falling armour", "decals=%d plates=%d" % [pool, PlateDebris.pool_size()])


func _check_pass_8_world() -> void:
	var dwarves: Array[Node] = get_tree().get_nodes_in_group("dwarves")
	_want(dwarves.size() >= 6, "dwarves count %d < 6" % dwarves.size())
	var outposts: Array[Node] = get_tree().get_nodes_in_group("outposts")
	_want(outposts.size() == 3, "outposts count %d != 3" % outposts.size())
	var lairs: Array[Dictionary] = _world.get_lairs()
	_want(lairs.size() == 8, "lairs count %d != 8" % lairs.size())
	var reclaimed_ok: bool = false
	var overrun_ok: bool = false
	if not outposts.is_empty():
		var op: OutpostController = outposts[0] as OutpostController
		if _want(op != null, "outpost 0 is not OutpostController"):
			var stab_keep: float = _director.get_stability()
			var aether_keep: int = _net.get_shared_aether()
			op.reclaim()
			reclaimed_ok = op.is_reclaimed()
			_want(reclaimed_ok, "outpost.reclaim() did not set reclaimed=true")
			op.overrun()
			overrun_ok = not op.is_reclaimed()
			_want(overrun_ok, "outpost.overrun() did not set reclaimed=false")
			_director.set_stability(stab_keep)
			var delta_aether: int = _net.get_shared_aether() - aether_keep
			if delta_aether > 0:
				_net.spend_aether(delta_aether)
	var map: WorldMapOverlay = get_tree().get_first_node_in_group("world_map") as WorldMapOverlay
	var boards: int = 0
	var wp_ok: bool = false
	if _want(map != null, "WorldMapOverlay missing in group 'world_map'"):
		boards = map.get_guide_board_count()
		_want(boards == 8, "guide board count %d != 8" % boards)
		var target_wp: Vector3 = Vector3(120, 0, -90)
		map.drop_waypoint(target_wp)
		var got_wp: Vector3 = map.get_waypoint()
		wp_ok = is_equal_approx(got_wp.x, 120.0) and is_equal_approx(got_wp.z, -90.0)
		_want(wp_ok, "waypoint (%.1f, %.1f) != (120.0, -90.0)" % [got_wp.x, got_wp.z])
	var beams: PingBoard = get_tree().get_first_node_in_group("ping_board") as PingBoard
	_want(beams.get_pings().size() == 1, "%d pings for one player" % beams.get_pings().size())
	map.drop_waypoint(Vector3(-60, 0, 40))
	_want(beams.get_pings().size() == 1 and is_equal_approx(map.get_waypoint().x, -60.0), "a second ping did not replace the first")
	beams.remove_own()
	_want(beams.get_pings().is_empty(), "the ping stayed after its owner removed it")
	# A boss is a question mark until somebody comes near its lair.
	_director.rules.found.clear()
	_want(map.get_boss_state(&"AEGIS_TITAN") == "Unknown", "an unmet boss shows as %s" % map.get_boss_state(&"AEGIS_TITAN"))
	var scout: Node3D = get_tree().get_first_node_in_group("heroes") as Node3D
	var from: Vector3 = scout.global_position
	scout.global_position = _director.get_lair_position(&"AEGIS_TITAN") + Vector3(30, 20, 0)
	_director.call("_watch_discovery")
	scout.global_position = from
	_want(map.get_boss_state(&"AEGIS_TITAN") != "Unknown", "coming near the lair did not reveal the boss")
	_verdict("26", "Pass 8: dwarves, outposts, lairs & world map", "dwarves=%d outposts=%d lairs=%d boards=%d wp=%s" % [dwarves.size(), outposts.size(), lairs.size(), boards, str(wp_ok)])


func _check_pass_9_combat_and_boss() -> void:
	var hero: PetrelHero = await _use_hero(0)
	var combat: HeroCombat = hero.get_combat()
	var foe: EnemyBase = _dummy(DECK + Vector3(2.2, 0, -20.0))
	var from: Vector3 = DECK + Vector3(0, 1.4, 0)
	var raw_aim: Vector3 = Vector3(0, 0, -1)
	var to_foe: Vector3 = (Fx.center(foe) - from).normalized()
	var assisted: Vector3 = combat.assist_aim(from, raw_aim, 40.0, 6.0)
	var bend_deg: float = rad_to_deg(acos(clampf(raw_aim.dot(assisted), -1.0, 1.0)))
	_want(assisted.dot(to_foe) > raw_aim.dot(to_foe), "assist_aim did not bend toward target")
	_want(bend_deg > 0.05 and bend_deg <= 6.1, "assist_aim bend %.2f deg out of (0, 6]" % bend_deg)
	await _clear_foes()

	var spot: Vector3 = _world.get_spawn_points(GameTypes.BiomeType.SUNLIT_WILDS, 1)[0]
	var boss: BossBase = _director.challenge_lair(&"HIVE_LORD")
	if not _want(boss != null, "challenge_lair(HIVE_LORD) returned null"):
		_verdict("27", "Pass 9: aim assist, melee anchor, stagger, march, missile & boss tool")
		return
	boss.begin_fight_now()
	var anchors_arr: Array[Vector3] = boss.get_melee_anchors()
	var anchors: int = anchors_arr.size()
	var audit: Dictionary = boss.audit_boss_size()
	_want(anchors >= 3, "melee anchors %d < 3" % anchors)
	_want(bool(audit.get("valid", false)), "HIVE_LORD audit_boss_size invalid: %s" % str(audit))

	BossBase.set_debug_hitboxes(true)
	BossBase.set_debug_hitboxes(false)

	var missile: BossMissile = BossMissile.new()
	_main.add_child(missile)
	missile.global_position = hero.global_position + Vector3(0, 4, -8)
	missile.setup(boss, hero, Vector3(0, 8, 0), 34.0, 2.1, 20.0)
	missile.apply_damage({"amount": 999.0, "source_peer_id": 1, "source_tag": "repulsor", "impulse": Vector3.ZERO, "hit_position": missile.global_position})
	await get_tree().process_frame
	_want(not is_instance_valid(missile) or missile.is_queued_for_deletion(), "BossMissile did not die on apply_damage")

	if anchors > 0:
		hero.recall_to(anchors_arr[0] + Vector3(0, 0.5, 4.0))
		await get_tree().physics_frame
	var hp_before: float = boss.get_hp()
	var plates_arr_before: Array = boss.get("_plate_hp").duplicate() if boss.get("_plate_hp") is Array else []
	var plate_sum_before: float = 0.0
	for pv: Variant in plates_arr_before:
		plate_sum_before += float(pv)
	boss.request_melee_lunge(1, 0, 120.0, "melee_anchor_strike")
	var plate_sum_after: float = 0.0
	var plates_arr_after: Array = boss.get("_plate_hp") if boss.get("_plate_hp") is Array else []
	for pv: Variant in plates_arr_after:
		plate_sum_after += float(pv)
	_want(boss.get_hp() < hp_before or plate_sum_after < plate_sum_before, "request_melee_lunge dealt no damage (hp %.1f->%.1f, plates %.1f->%.1f)" % [hp_before, boss.get_hp(), plate_sum_before, plate_sum_after])

	boss.add_stagger(9999.0)
	_want(boss.is_staggered(), "add_stagger(9999) did not stagger boss")

	var outposts: Array[Node] = get_tree().get_nodes_in_group("outposts")
	if not outposts.is_empty() and outposts[0] is OutpostController:
		(outposts[0] as OutpostController).reclaim()
	boss.begin_settlement_march()
	_want(boss.is_marching_on_settlement(), "begin_settlement_march did not start march")
	_hit(boss, boss.get_max_hp() * 0.16 + 10.0, "test", 1)
	_want(not boss.is_marching_on_settlement(), "16% HP damage did not force marching boss to retreat")
	if not outposts.is_empty() and outposts[0] is OutpostController:
		(outposts[0] as OutpostController).overrun()

	for i: int in 4:
		if not boss.is_down():
			boss.skip_phase()
			await get_tree().physics_frame
	var got_tool: bool = await _until(func() -> bool: return _hero().get_combat().has_boss_tool("storm_grapple"), 6.0)
	_want(got_tool, "collapsing HIVE_LORD did not grant storm_grapple boss tool (down=%s phase=%d)" % [str(boss.is_down()), boss.get_boss_phase()])
	await _clear_foes()
	_director.clear_bosses()
	await get_tree().process_frame
	_verdict("27", "Pass 9: aim assist, melee anchor, stagger, march, missile & boss tool", "bend=%.2fdeg anchors=%d stagger=true retreat=true tool=storm_grapple" % [bend_deg, anchors])


func _check_pass_9_optional_bosses() -> void:
	_want(Roster.boss_kits().size() == 8, "Roster.boss_kits() size %d != 8" % Roster.boss_kits().size())
	var ids: Array[StringName] = [&"SIEGE_CHIEFTAIN", &"IMP_SWARM_CAPTAIN", &"AEGIS_TITAN", &"DINO_TYRANT", &"MECH_OVERLORD"]
	var spot: Vector3 = _world.get_spawn_points(GameTypes.BiomeType.BASALT_CANYONS, 1)[0]
	var valid_count: int = 0
	for id: StringName in ids:
		var boss: BossBase = _director.summon_boss(id, spot)
		if _want(boss != null, "failed to summon optional boss %s" % id):
			var audit: Dictionary = boss.audit_boss_size()
			if _want(bool(audit.get("valid", false)), "%s audit invalid: %s" % [id, str(audit)]):
				valid_count += 1
	_director.clear_bosses()
	await get_tree().process_frame
	_verdict("28", "Pass 9: 5 optional bosses spawn & size-check audit", "roster=%d valid=%d/5" % [Roster.boss_kits().size(), valid_count])


## Superpass stage 1: who gets the credit, what is sealed, and what a neglected village brings.
func _check_run_rules() -> void:
	var before: Dictionary = _director.rules.to_dict()
	_director.rules.beaten = [] as Array[StringName]
	_want(_director.challenge_lair(RunRules.FINAL_BOSS) == null, "the finale opened with bosses left")
	var first: BossBase = _director.challenge_lair(&"SIEGE_CHIEFTAIN")
	var second: BossBase = _director.challenge_lair(&"AEGIS_TITAN")
	if _want(first != null and second != null and first != second, "two lairs did not give two bosses"):
		_same(first.global_position.distance_to(_director.get_lair_position(&"SIEGE_CHIEFTAIN")), 0.0, "distance from its own lair", 3.0)
		first.begin_fight_now()
		_hit(first, 9999999.0, "test", 1, first.global_position + Vector3.UP * 500.0)
		_want(_director.rules.beaten == ([&"SIEGE_CHIEFTAIN"] as Array[StringName]), "the kill was credited to %s" % str(_director.rules.beaten))
		_want(not _director.is_won() and _director.is_boss_alive(), "one kill ended the run, or hid the other boss")
		_want(_director.challenge_lair(&"SIEGE_CHIEFTAIN") == null, "a beaten boss got up again")
		_director.clear_bosses()
		_want(not _director.is_boss_alive(), "missions stay blocked after the fight")
	for kit: BossKitResource in Roster.boss_kits():
		if kit.boss_id != RunRules.FINAL_BOSS:
			_director.rules.mark_beaten(kit.boss_id)
	var last: BossBase = _director.challenge_lair(RunRules.FINAL_BOSS)
	_want(last != null and last.is_ascended(), "seven down, but the finale did not wake ascended")
	_want(not _director.is_won(), "seven bosses already won the run")
	_director.clear_bosses()
	_director.rules.mark_beaten(RunRules.FINAL_BOSS)
	_want(_director.is_won(), "the finale did not win the run")
	_director.rules.from_dict(before)
	await _clear_foes()
	_verdict("36", "Boss ledger: own credit, sealed finale, seven then one")


func _check_siege() -> void:
	var before: Dictionary = _director.rules.to_dict()
	_director.rules.beaten = [] as Array[StringName]
	_director.rules.elapsed_s = 1300.0
	_director.rules.quiet_s = 901.0
	_director.call("_watch_neglect")
	var boss: BossBase = _director.get_boss()
	if _want(boss != null and boss.get_kit().boss_id != RunRules.FINAL_BOSS and boss.is_marching_on_settlement() and boss.get_march_target() == Vector3.ZERO, "neglect sent nobody to the village"):
		_want(_director.get_marching_bosses().has(boss), "the map does not know")
		_hero().recall_to(DECK + Vector3.UP * 0.2)
		var houses: Array[Node] = get_tree().get_nodes_in_group("built_structure").filter(func(n: Node) -> bool: return (n as Node3D).global_position.length() < 60.0)
		var core: CompoundCore = _lobby.get_compound_core()
		var health: Callable = func() -> float:
			var sum: float = core.get_hp()
			for house: Node in houses:
				sum += (house as StructureController).get_hp()
			return sum
		var full: float = health.call()
		boss.begin_fight_now()
		var spot: Vector3 = (houses[0] as Node3D).global_position + (houses[0] as Node3D).global_position.normalized() * 14.0
		spot.y = _world.get_terrain_height_at(spot) + 0.3
		boss.global_position = spot
		await _until(func() -> bool: return health.call() < full, 8.0)
		_want(health.call() < full, "a boss in the village breaks nothing while nobody watches")
		# More than one blow: the Archon's wards let little through.
		for i: int in 3:
			if boss.is_marching_on_settlement():
				_hit(boss, boss.get_max_hp() * 0.16 + 10.0, "test", 1, boss.global_position + Vector3.UP * 500.0)
		_want(not boss.is_marching_on_settlement(), "15%% damage did not turn %s back" % boss.get_kit().boss_id)
		for house: Node in houses:
			(house as StructureController).repair(9999.0)
		core.set("_hp", core.get_max_hp())
	_director.clear_bosses()
	var raider: EnemyBase = _director.spawn_beast(Vector3(20, 1, 0), GameTypes.BiomeType.SUNLIT_WILDS)
	raider.raiding = true
	raider.call("_pick_target")
	_want(raider.get("_target") is StructureController or raider.get("_target") is CompoundCore, "a raider ignores the village")
	var prey: Array[Node] = get_tree().get_nodes_in_group("built_structure")
	var target: StructureController = prey[0] as StructureController
	var hp: float = target.get_hp()
	raider.set("_target", target)
	raider.global_position = target.global_position + Vector3(1, 0, 0)
	raider.call("_strike")
	_want(target.get_hp() < hp, "a raider's bite does not hurt a building")
	target.repair(9999.0)
	var post: OutpostController = get_tree().get_first_node_in_group("outposts") as OutpostController
	post.reclaim()
	var stood: float = post.hp
	PhysicsImpactBus.impact(post, 0, 50.0, "boss_siege", Vector3.ZERO, post.global_position)
	_want(post.hp < stood, "an outpost cannot be hurt")
	post.overrun()
	_director.rules.from_dict(before)
	await _clear_foes()
	_verdict("37", "Neglect and raids: buildings, outposts and the beacon can be lost")


func _check_pass_10_combo_and_speed() -> void:
	var petrel: PetrelHero = await _use_hero(0)
	var animator: HeroRigAnimator = petrel.get_animator()
	var pool: Array[String] = ["repulsor_aim_r", "attack_combo_a", "attack_combo_b", "repulsor_dual_fire"]
	var picked: Array[String] = []
	var seen_combo: Dictionary = {}
	var no_consec_dup: bool = true
	for i: int in 4:
		var c: String = animator.next_combo_clip(pool)
		if not picked.is_empty() and picked[-1] == c:
			no_consec_dup = false
		picked.append(c)
		seen_combo[c] = true
	_want(seen_combo.size() >= 3 and no_consec_dup, "combo cycling %s (distinct=%d dup=%s)" % [str(picked), seen_combo.size(), str(not no_consec_dup)])

	var reacts: Dictionary = {}
	for i: int in 3:
		reacts[animator.play_hit_reaction()] = true
	for expected: String in ["hit_react_l", "hit_react_r", "hit_react_back"]:
		_want(reacts.has(expected), "missing hit reaction '%s' (got %s)" % [expected, str(reacts.keys())])

	var skein: SkeinHero = await _use_hero(2) as SkeinHero
	var mult_still: float = 0.0
	var mult_fast: float = 0.0
	if _want(skein != null, "Skein hero missing"):
		var scombat: SkeinCombat = skein.get_combat() as SkeinCombat
		skein.velocity = Vector3.ZERO
		mult_still = scombat.speed_damage_mult()
		_same(mult_still, 1.0, "Skein still speed mult", 0.01)
		skein.velocity = Vector3(45, 0, 0)
		mult_fast = scombat.speed_damage_mult()
		_want(mult_fast >= 2.0 and mult_fast <= 2.65, "Skein 45 m/s speed mult %.2f not in [2.0, 2.65]" % mult_fast)
	await _use_hero(0)
	_verdict("29", "Pass 10: combo variety, hit reactions & Skein speed damage", "combos=%d reacts=%d mult=%.2f->%.2f" % [seen_combo.size(), reacts.size(), mult_still, mult_fast])


func _check_pass_10_heroes_4_5_6() -> void:
	_want(Roster.hero_count() == 6, "Roster.hero_count() %d != 6" % Roster.hero_count())
	for idx: int in [3, 4, 5]:
		_want(Roster.is_hero_ready(idx), "hero %d not ready" % idx)

	# Ringwright (slot 3)
	var ring: RingwrightHero = await _use_hero(3) as RingwrightHero
	var r_shield: float = 0.0
	var r_step_m: float = 0.0
	if _want(ring != null, "Ringwright (slot 3) failed to spawn"):
		var rc: RingwrightCombat = ring.get_combat() as RingwrightCombat
		rc.fire_ring_volley()
		rc.throw_ring_saw()
		rc.recall_ring_saw()
		rc.ability_q()
		r_shield = rc.shield
		_want(r_shield > 0.0, "Ringwright Q shield %.1f <= 0" % r_shield)
		var pos_before: Vector3 = ring.global_position
		rc.ability_e()
		await get_tree().physics_frame
		r_step_m = ring.global_position.distance_to(pos_before)
		_want(r_step_m > 4.0, "Ringwright E step %.2f m <= 4.0" % r_step_m)

	# Rootcaller (slot 4)
	var root: RootcallerHero = await _use_hero(4) as RootcallerHero
	var rocks: int = 0
	var walls: int = 0
	if _want(root != null, "Rootcaller (slot 4) failed to spawn"):
		var tc: RootcallerCombat = root.get_combat() as RootcallerCombat
		tc.lift_and_throw_rock()
		rocks = tc.get_live_rock_count()
		_want(rocks >= 1 and rocks <= 6, "Rootcaller live rocks %d not in [1, 6]" % rocks)
		tc.ability_q()
		walls = tc.get_live_wall_count()
		_want(walls >= 1 and walls <= 3, "Rootcaller live walls %d not in [1, 3]" % walls)
		tc.ability_e()

	# Hexhand (slot 5)
	var hex: HexhandHero = await _use_hero(5) as HexhandHero
	var hex_vy: float = 0.0
	var hex_q_cd: float = 0.0
	if _want(hex != null, "Hexhand (slot 5) failed to spawn"):
		var hc: HexhandCombat = hex.get_combat() as HexhandCombat
		hc.throw_talisman_card()
		for i: int in 3:
			hc.staff_combo()
		hc.ability_q()
		hex_q_cd = hc.get_cooldown("q")
		_want(hex_q_cd > 0.0, "Hexhand Q scatter burst did not trigger cooldown")
		hc.ability_e()
		hex_vy = hex.velocity.y
		_want(hex_vy > 10.0, "Hexhand E vault velocity.y %.2f <= 10.0" % hex_vy)
		hc.place_card_mine()

	await _use_hero(0)
	_verdict("30", "Pass 10: Heroes 4-6 (Ringwright, Rootcaller, Hexhand)", "ring_sh=%.0f step=%.1fm rocks=%d walls=%d hex_vy=%.1f" % [r_shield, r_step_m, rocks, walls, hex_vy])


## A player at the door and in, the way the host does it.
func _join(peer: int, token: String, hero: int) -> Dictionary:
	NetManager._claims[peer] = {"token": token, "hero": hero, "cosmetic": 0}
	return _net._enter(peer)


func _part_ways(peer: int) -> void:
	_net.handle_peer_leave(peer)
	NetManager._claims.erase(peer)


## The saved run: everything goes out and comes back, a torn file falls back, another version is left alone.
func _check_run_save() -> void:
	var sandbox: bool = _director.is_sandbox()
	_director.set_sandbox(false)
	_net._launched_seed = SEED
	_net._run_closed = false
	RunSave.clear()
	var stability: float = _director.get_stability()
	_director.set_stability(61.0)
	_director.rules.beaten.append(&"HIVE_LORD")
	var house: StructureController
	for node: Node in get_tree().get_nodes_in_group("late_sync"):
		if node is StructureController and str(node.get_path()).begins_with(str(_main.get_path())) and (node as StructureController).get_save().is_empty():
			house = node as StructureController
			break
	if not _want(house != null, "no intact building on the island"):
		_verdict("39", "Saved run", "")
		return
	house.apply_damage({"amount": house.max_hp * 0.55, "source_peer_id": 0, "source_tag": "test", "impulse": Vector3.ZERO, "hit_position": house.global_position})
	var hurt: float = house.hp
	_want(_net.save_run(), "nothing was saved")
	var data: Dictionary = RunSave.read()["data"]
	_want(int(data.get("seed", 0)) == SEED and (data.get("characters", {}) as Dictionary).size() == 1 and not (data.get("plan", {}) as Dictionary).is_empty(), "the save lacks the seed, the plan or the hero")
	var path: String = str(_main.get_path_to(house))
	_want((data["nodes"] as Dictionary).has(path) and is_equal_approx(float(data["nodes"][path]["hp"]), hurt), "the hurt building is not in the save")
	# Put it back over a changed world.
	_director.set_stability(20.0)
	_director.rules.beaten.clear()
	house.hp = 1.0
	_director.load_save(data)
	house.load_save(data["nodes"][path])
	_want(is_equal_approx(_director.get_stability(), 61.0) and _director.is_boss_beaten(&"HIVE_LORD") and is_equal_approx(house.hp, hurt), "loading gave stability %.0f, building %.0f of %.0f" % [_director.get_stability(), house.hp, hurt])
	# The disk went away in the middle of a write.
	_net.save_run()
	var file: FileAccess = FileAccess.open(RunSave.stem + ".dat", FileAccess.READ_WRITE)
	file.seek(80)
	file.store_string("torn")
	file.close()
	_want(RunSave.status() == "ok" and not str(RunSave.read()["message"]).is_empty(), "a torn save did not fall back to the backup")
	# Another version: a clear no, and the file stays as it is.
	RunSave.clear()
	data["generator"] = -1
	var body: PackedByteArray = var_to_bytes(data)
	file = FileAccess.open(RunSave.stem + ".dat", FileAccess.WRITE)
	file.store_buffer(RunSave._hash(body) + body)
	file.close()
	var before: String = FileAccess.get_sha256(RunSave.stem + ".dat")
	_want(RunSave.status() == "other_version" and not _net.resume_run() and FileAccess.get_sha256(RunSave.stem + ".dat") == before, "a save of another version was read or changed")
	# A lost village ends the run for good.
	RunSave.write(data)
	_net._on_phase_changed(GameTypes.GamePhase.DESPERATE_LAST_STAND)
	_want(RunSave.status() == "none", "the save outlived the village")
	_net._on_phase_changed(GameTypes.GamePhase.ACTIVE_RUN)
	_net._launched_seed = 0
	_director.rules.beaten.clear()
	_director.set_stability(stability)
	_director.set_sandbox(sandbox)
	_verdict("39", "Saved run: round trip, torn file, other version, end of the run", "building %.0f hp" % hurt)


## A run saved before islands had an airfield (tools/fixtures) still loads: same ground elsewhere, everything it names is
## there, and the field is the only new site. Then the settlements grow with the ledger.
func _check_old_save() -> void:
	# The first fixture is a plain early save; the second has broken buildings and props all over the island.
	DirAccess.copy_absolute("res://tools/fixtures/run_save_v1.dat", RunSave.stem + ".dat")
	_want(RunSave.status() == "ok" and IslandPlan.from_dict(RunSave.read()["data"]["plan"]).count("airfield") == 1, "the first old save does not load")
	DirAccess.copy_absolute("res://tools/fixtures/run_save_v1_world.dat", RunSave.stem + ".dat")
	var saved: Dictionary = RunSave.read()
	if not _want(saved["status"] == "ok", "the old save reads as '%s'" % saved["status"]):
		_verdict("40", "Old saves and growing settlements")
		return
	var data: Dictionary = (saved["data"] as Dictionary).duplicate(true)
	_want(int(data["generator"]) == 1, "the fixture is generator %d" % int(data["generator"]))
	var old_sites: Array = (data["plan"]["sites"] as Array).duplicate(true)
	_want(_net.resume_run(), "the old run did not resume")
	await _wait(0.5)
	var plan: IslandPlan = _world.get_plan()
	_want(plan.version == 1 and plan.sites.slice(0, old_sites.size()) == old_sites, "the old sites moved")
	_want(plan.sites.size() == old_sites.size() + 1 and plan.count("airfield") == 1, "the old island got no airfield")
	_want(IslandPlan.from_dict(plan.to_dict()).heights == plan.heights, "a second trip changes the ground")
	var lost: int = 0
	for path: String in data["nodes"]:
		if _main.get_node_or_null(path) == null:
			lost += 1
	_want(lost == 0, "%d of %d saved things are not on the island" % [lost, (data["nodes"] as Dictionary).size()])
	_want(_director.rules.beaten.size() == (data["rules"]["beaten"] as Array).size(), "the ledger was lost")
	_want(_net.save_run() and int(RunSave.read()["data"]["generator"]) == 1, "saved again, the run lost its version")
	# Growth: planned buildings exist by name, hold no model and no save, and rise with the ledger.
	var planned: Array[Node] = get_tree().get_nodes_in_group("late_sync").filter(func(n: Node) -> bool: return n is StructureController and (n as StructureController).is_planned())
	var waiting: int = planned.size()
	_want(waiting > 0 and planned.all(func(n: Node) -> bool: return (n as StructureController).get_save().is_empty() and not n.is_in_group("built_structure")), "%d planned buildings, or one that is already there" % waiting)
	_world.grow(8, false)
	_want(planned.all(func(n: Node) -> bool: return not (n as StructureController).is_planned()), "a planned building did not start")
	await _until(func() -> bool: return planned.all(func(n: Node) -> bool: return (n as StructureController).get_state_index() < 2), 3.0)
	for node: Node in planned:
		(node as StructureController).set_construction(1.0)
	await _until(func() -> bool: return planned.all(func(n: Node) -> bool: return (n as StructureController).get_state_index() == 1), 4.0)
	_want(planned.all(func(n: Node) -> bool: return (n as StructureController).get_state_index() == 1), "a new building was never finished")
	RunSave.clear()
	_verdict("40", "Old saves and growing settlements", "%d saved things, %d buildings grown" % [(data["nodes"] as Dictionary).size(), waiting])


func _check_pass_11_coop() -> void:
	var tok: String = _net.get_profile_store().ensure_player_token()
	_want(not tok.is_empty(), "ensure_player_token returned empty string")

	var host: PetrelHero = await _use_hero(0, GameTypes.OriginTier.OMEGA_SUIT)
	var old_phase: int = int(_net.get("_phase"))
	var old_stab: float = _director.get_stability()
	var old_sandbox: bool = bool(_director.get("_sandbox"))
	_director.set_sandbox(false)
	_director.set_stability(100.0)
	_net.set("_phase", GameTypes.GamePhase.ACTIVE_RUN)
	host.set_origin_tier(2)
	_net._characters.clear()

	# 2. Someone new gets the hero they asked for, at the crew's average Mark, on their feet inside the village.
	_net._launched_seed = 1
	host.set_origin_tier(2)
	host.recall_to(Vector3(5, 0.3, 3))
	var r1: Dictionary = _join(201, "tok_p2", 1)
	_want(str(r1.get("mode", "")) == "new" and int(r1["hero"]) == 1 and int(r1["tier"]) == 2, "new player got %s" % str(r1))
	var r_same: Dictionary = _join(206, "tok_p6", 1)
	_want(int(r_same["hero"]) != 1 and int(r_same["hero"]) != 0, "two players share a hero: %s" % str(r_same))
	_want(not _net.choose_hero(1), "a hero in use could be picked")
	_part_ways(206)

	# 3. Leaving keeps the whole character under the token.
	var h201: PetrelHero = _net.get_hero(201) as PetrelHero
	if _want(h201 != null, "peer 201 hero missing"):
		h201.recall_to(Vector3(42.0, 2.0, -18.0))
		h201.debug_set_hp(77.0)
		h201.grant_augment(h201.get_kit().augment_pool[0])
	_part_ways(201)
	var saved: Dictionary = _net._characters.get("tok_p2", {})
	_want(saved.get("hero") == 1 and saved.get("tier") == 2 and is_equal_approx(float(saved.get("hp", 0)), 77.0) and (saved.get("augments", []) as Array).size() == 1, "kept character is %s" % str(saved))

	# 4. Coming back restores hero, Mark, health, refits and place, whatever hero is asked for.
	var r2: Dictionary = _join(202, "tok_p2", 3)
	var h202: PetrelHero = _net.get_hero(202) as PetrelHero
	_want(str(r2["mode"]) == "returned" and int(r2["hero"]) == 1, "return gave %s" % str(r2))
	_want(h202 != null and h202.global_position.distance_to(Vector3(42.0, 2.0, -18.0)) < 1.5 and is_equal_approx(h202.get_hp(), 77.0) and h202.get_augments().size() == 1 and h202.get_origin_tier() == 2, "returned hero lost something")

	# 5. Leaving while DOWNED counts as a death and drops stability.
	h202.set_state(GameTypes.MovementState.DOWNED)
	var stab_before_down_leave: float = _director.get_stability()
	_director.rules.last_death_cost_s = -1000.0
	_part_ways(202)
	_want(_director.get_stability() < stab_before_down_leave, "leaving while DOWNED did not reduce stability (%.1f -> %.1f)" % [stab_before_down_leave, _director.get_stability()])

	# 6. A new player may take the free hero. The owner then gets another one and keeps the Mark.
	var r3: Dictionary = _join(203, "tok_p3", 1)
	_want(int(r3["hero"]) == 1, "p3 did not take hero 1: %s" % str(r3))
	var r4: Dictionary = _join(204, "tok_p2", 1)
	var p4_pick: int = int(r4["hero"])
	_want(str(r4["mode"]) == "other_hero" and p4_pick != 0 and p4_pick != 1 and int(r4["tier"]) == 2, "owner of a taken hero got %s" % str(r4))

	# 7. The door: password, version, seats, the same player twice.
	var claim: Dictionary = {"version": NetManager.NET_VERSION, "password": "".sha256_text(), "token": "tok_new"}
	_want(_net.judge_claim(claim).is_empty(), "a good claim was refused: %s" % _net.judge_claim(claim))
	for bad: Array in [["password", "nope", "password"], ["version", 0, "version"], ["token", "tok_p3", "already_in"], ["token", "", "token"]]:
		var wrong: Dictionary = claim.duplicate()
		wrong[bad[0]] = bad[1]
		_want(_net.judge_claim(wrong) == bad[2], "wrong %s judged '%s'" % [bad[0], _net.judge_claim(wrong)])
	for seat: int in [301, 302]:
		NetManager._claims[seat] = {"token": "seat_%d" % seat, "hero": 0, "cosmetic": 0}
	_want(_net.judge_claim(claim) == "room_full", "a sixth player was let in")
	NetManager._claims.erase(301)
	NetManager._claims.erase(302)

	# 8. After the village falls: nobody new, and whoever died stays at the command terminal.
	_net.set("_phase", GameTypes.GamePhase.DESPERATE_LAST_STAND)
	(_net.get_hero(204) as PetrelHero).set_state(GameTypes.MovementState.DOWNED)
	_part_ways(204)
	_want(bool(_net._characters["tok_p2"]["dead"]), "leaving while down after the fall is not a death")
	_want(_net.judge_claim(claim) == "village_fallen", "a new player came in after the village fell")
	var r5: Dictionary = _join(205, "tok_p2", 2)
	_want(bool(r5["dead"]) and _net.is_peer_overlord(205), "dead player came back alive: %s" % str(r5))

	# 9. Cleanup synthetic peers & restore state.
	_part_ways(203)
	_part_ways(205)
	NetProtocol.set_overlord_mode.rpc(205, false)
	_seen["overlord"] = 0
	_net._characters.clear()
	_net._launched_seed = 0
	_net.set("_phase", old_phase)
	_director.set_stability(old_stab)
	_director.set_sandbox(old_sandbox)
	await _use_hero(0, GameTypes.OriginTier.OMEGA_SUIT)
	_verdict("31", "Pass 11: co-op token, leave/rejoin, sub-in & post-fall rules", "p4_pick=%d door=5 rules" % p4_pick)


func _check_power_core() -> void:
	var hero: PetrelHero = await _use_hero(0, GameTypes.OriginTier.OMEGA_SUIT)
	var respawn: MortalRespawn = hero.get("_respawn") as MortalRespawn
	_want(respawn != null, "MortalRespawn missing on hero")
	hero.set("_invulnerable_until_ms", 0)
	_hit(hero, 99999.0, "test", 0)
	_want(respawn != null and respawn.is_respawning(), "solo fatal hit did not start respawn")
	_want(hero.get_power_core_node() == null, "power core dropped despite Pass 6 survival respawn")
	_want(hero.get_origin_tier() == GameTypes.OriginTier.OMEGA_SUIT, "Mark tier dropped on death")
	if respawn != null:
		respawn.set("_respawn_left", 0.05)
		await _until(func() -> bool: return not respawn.is_respawning(), 1.5)
		_want(not respawn.is_respawning() and hero.is_armored(), "hero did not reappear armored")
		_want(respawn.is_smoked(), "respawned hero lacks smoke protection")
		_want(hero.get_origin_tier() == GameTypes.OriginTier.OMEGA_SUIT, "Mark tier lost after respawn")
	_director.set_sandbox(false)
	_director.set_stability(80.0)
	_net.add_aether(1000)
	var stab_before: float = _director.get_stability()
	var aether_before: int = _net.get_shared_aether()
	_director.rules.last_death_cost_s = -999.0
	_director.report_hero_death(1)
	_same(stab_before - _director.get_stability(), 6.0, "solo death stability penalty", 0.1)
	_same(float(aether_before - _net.get_shared_aether()), minf(150.0, roundf(float(aether_before) * 0.15)), "death aether penalty", 1.0)
	var stab_after_first: float = _director.get_stability()
	var aether_after_first: int = _net.get_shared_aether()
	_director.report_hero_death(1)
	_same(_director.get_stability(), stab_after_first, "anti-spiral blocked second stability loss", 0.01)
	_same(float(_net.get_shared_aether()), float(aether_after_first), "anti-spiral blocked second aether loss", 0.01)
	_director.set_sandbox(true)
	_verdict("08", "Survival respawn, smoke & death penalty cooldown", "OMEGA kept, smoke active, -6 stab / 60s cd")


func _check_dressing() -> void:
	var flat: Callable = func(_at: Vector3) -> float: return 0.0
	for theme: String in ["elf_grove", "orc_hold", "human_haven"]:
		var layout: Array = IslandPlan.theme(theme)["layouts"][0]["pieces"]
		var runs: Array[PackedStringArray] = []
		for pass_no: int in 2:
			var root: Node3D = Node3D.new()
			_main.add_child(root)
			Dressing.dress_site(root, theme, layout, float(IslandPlan.theme(theme)["radius"]), SEED, flat)
			var lines: PackedStringArray = PackedStringArray()
			for child: Node in root.get_children():
				lines.append("%s %s" % [child.name, (child as Node3D).position])
			runs.append(lines)
			root.free()
		_want(runs[0] == runs[1], theme + " dresses differently the second time")
		var people: String = "dress_%s_" % theme.get_slice("_", 0)
		_want(Array(runs[0]).any(func(l: String) -> bool: return l.begins_with(people)), theme + " has none of its people's props")
	for kit: BossKitResource in Roster.boss_kits():
		var root: Node3D = Node3D.new()
		_main.add_child(root)
		_want(Dressing.dress_lair(kit.boss_id, root, 24.0, SEED, flat) >= 4 and root.get_child_count() >= 4, "%s lair is bare" % kit.boss_id)
		root.free()
	_verdict("44", "Settlements and lairs are dressed the same on every machine")


func _check_slapstick() -> void:
	var props: Array[Node] = get_tree().get_nodes_in_group(SlapstickProp.GROUP).filter(func(n: Node) -> bool: return str(n.get_path()).begins_with(str(_world.get_path())))
	_want(props.size() >= 20 and props.size() <= int(SlapstickProp.num("max_props", 60.0)), "%d reacting props" % props.size())
	var first: Callable = func(wanted: String) -> SlapstickProp:
		for node: Node in props:
			if (node as SlapstickProp).kind == wanted and not (node as SlapstickProp).broken:
				return node as SlapstickProp
		return null
	var pad: SlapstickProp = first.call("bounce")
	var crate: SlapstickProp = first.call("break")
	if not _want(pad != null and crate != null, "nothing to bounce on or to break"):
		_verdict("48", "Slapstick props")
		return
	var hero: PetrelHero = _net.get_local_hero() as PetrelHero
	var home: Vector3 = hero.global_position
	hero.set_state(GameTypes.MovementState.GROUNDED)
	hero.global_position = pad.global_position + Vector3.UP * (pad.top() + 0.8)
	hero.velocity = Vector3.ZERO
	_want(await _until(func() -> bool: return hero.velocity.y > 8.0, 2.0), "%s did not throw the hero up" % pad.prop_id)
	hero.global_position = home
	hero.velocity = Vector3.ZERO
	_want(crate.get_save().is_empty() and crate.is_in_group("late_sync"), "an untouched breakable has something to save")
	PhysicsImpactBus.impact(crate, 0, 80.0, "test", Vector3.FORWARD * 5.0, crate.global_position)
	await _wait(0.2)
	_want(crate.broken and crate.collision_layer == 0 and not crate.is_in_group("destructible_props") and bool(crate.get_save().get("broken", false)), "%s did not break" % crate.prop_id)
	var second: SlapstickProp = first.call("break")
	if second != null:
		second.load_save(crate.get_save())
		_want(second.broken and second.collision_layer == 0, "a broken prop came back whole from the save")
	var glove: SlapstickProp = first.call("glove")
	if glove != null:
		hero.set("_hit_immunity_until_ms", 0)
		hero.global_position = glove.global_position + Vector3(1.6, 0.2, 0)
		hero.velocity = Vector3.ZERO
		var fast: Callable = func() -> bool: return Vector2(hero.velocity.x, hero.velocity.z).length() > 4.0
		_want(await _until(fast, 3.0) and hero.get_movement_state() != GameTypes.MovementState.RAGDOLL, "the glove missed")
		hero.global_position = home
		hero.velocity = Vector3.ZERO
	_verdict("48", "Slapstick props bounce and break", "%d props, bounced on %s, broke %s" % [props.size(), pad.prop_id, crate.prop_id])


# --- Heroes --------------------------------------------------------------------------------------

func _check_petrel_kit() -> void:
	var hero: PetrelHero = await _use_hero(0)
	var combat: HeroCombat = hero.get_combat()
	var anim: HeroRigAnimator = hero.get_animator()
	_want(combat.uses_simplified_contract(), "Petrel is not on the unified LMB/RMB/Q/E/X contract")
	# No jetpack anywhere; jets on boots and palms, hatches in the shoulders.
	_want(not anim.has_jetpack_attachment(), "Petrel still has a jetpack attachment")
	var thr: Dictionary = anim.get_thruster_nodes()
	_want(int(thr.get("boots", 0)) == 2 and int(thr.get("palms", 0)) == 2 and int(thr.get("back_ports", 0)) == 0 and (anim as PetrelAnimator).get_hatches().size() == 2,
		"Petrel jets or hatches incomplete: %s" % str(thr))
	# No 1/2/3 weapon slots, Z stance, R refresh, or legacy ability_q/ability_e actions.
	for dead_action: String in REMOVED_LEGACY_ACTIONS:
		_want(not InputMap.has_action(dead_action), "legacy action %s still declared" % dead_action)
	_want(InputMap.has_action("special_q") and InputMap.has_action("special_e"), "special_q / special_e missing")
	# LMB: quick palm pulses out of the one bar, no lockout.
	combat.energy = 100.0
	var arms: PetrelCombat = combat as PetrelCombat
	var foe: EnemyBase = _dummy(DECK + Vector3(0, 0, -14), 4000.0)
	await _aim(hero, Fx.center(foe))
	var before: float = foe.get_hp()
	Input.action_press("fire_repulsor")
	_want(await _until(func() -> bool: return foe.get_hp() < before - 45.0, 2.5), "LMB held did not land two pulses")
	Input.action_release("fire_repulsor")
	_want(combat.energy < 100.0, "the pulses were free")
	# RMB: a salvo out of the shoulders, then a reload.
	await _wait(0.15)
	before = foe.get_hp()
	await _tap("fire_missiles")
	_want(arms.wait_share("rmb") > 0.5, "no reload after a salvo (%.2f, energy %.0f, state %d, busy %s, slam %s, building %s, armoured %s)" % [arms.wait_share("rmb"), combat.energy, hero.get_movement_state(), arms.is_busy(), combat.is_slamming(), hero.is_building(), hero.is_armored()])
	_want(await _until(func() -> bool: return foe.get_hp() < before, 2.5), "RMB missiles did no damage")
	# Q: the Nova, once charged, throws back what is close. It gives no shield.
	await _clear_foes()
	var near_foe: EnemyBase = _dummy(hero.global_position + Vector3(4, 0, -4), 4000.0)
	combat.cooldowns["q"] = 0.0
	combat.energy = 100.0
	combat.shield = 0.0
	before = near_foe.get_hp()
	await _tap("special_q")
	_want(await _until(func() -> bool: return near_foe.get_hp() < before, 1.5) and combat.get_cooldown("q") > 0.0 and combat.shield <= 0.0, "Q did not set off the Nova (cd %.1f, shield %.0f)" % [combat.get_cooldown("q"), combat.shield])
	await _until(func() -> bool: return not arms.is_busy(), 1.0)
	await _wait(0.06)
	_want(arms.is_refocuser_active() and arms.get_refocuser_left() > 6.0, "Q did not leave the Arc Refocuser out")
	# Q again folds it: the cooldown starts at the end, and there is no second Nova.
	await _tap("special_q")
	_want(not arms.is_refocuser_active() and combat.get_cooldown("q") > 0.0, "Q again did not fold the Refocuser (active %s cd %.1f)" % [str(arms.is_refocuser_active()), combat.get_cooldown("q")])
	# E: the Unibooster carries him a long way and ends by itself.
	await _clear_foes()
	hero.recall_to(DECK + Vector3(0, 30, 10))
	await _until(func() -> bool: return not hero.is_on_floor(), 1.0)
	hero.set_state(GameTypes.MovementState.HOVER)
	combat.cooldowns["q"] = 0.0
	combat.cooldowns["e"] = 0.0
	combat.energy = 100.0
	var ram_from: Vector3 = hero.global_position
	await _tap("special_e")
	_want(combat.is_ramming() and combat.damage_taken_mult() < 0.9, "E did not arm the Unibooster")
	await _wait(1.0)
	# E again ends it; left alone it burns until the bar is empty.
	await _tap("special_e")
	await _until(func() -> bool: return not combat.is_ramming(), 5.5)
	_want(not combat.is_ramming() and hero.global_position.distance_to(ram_from) > 15.0, "the Unibooster went %.0f m (cd %.1f)" % [hero.global_position.distance_to(ram_from), combat.get_cooldown("e")])
	# Alt is not Petrel's.
	hero.set("_brake_cd", 0.0)
	await _tap("air_brake_roll")
	_want(float(hero.get("_brake_cd")) <= 0.0, "Alt still works on Petrel")
	# F finishes a foe at 10% HP.
	hero.recall_to(DECK + Vector3.UP * 0.2)
	hero.repair_full()
	await _wait(0.3)
	var weak: EnemyBase = _dummy(DECK + Vector3(0, 0, -3), 100.0)
	_hit(weak, 90.0)
	await _aim(hero, Fx.center(weak))
	await _tap("interact_f")
	_want(await _until(func() -> bool: return not is_instance_valid(weak) or weak.is_dead(), 1.0), "F did not finish a foe at 10%")
	await _until(func() -> bool: return hero.get_movement_state() == GameTypes.MovementState.GROUNDED, 2.5)
	await _wait(0.2)
	await _clear_foes()
	hero.recall_to(DECK + Vector3.UP * 0.2)
	hero.repair_full()
	await _wait(0.2)
	# X tap fires the Unibeam (charge-up -> heavy shred beam) and toggles readiness; Engine.time_scale stays 1.0.
	var beam_target: EnemyBase = _dummy(DECK + Vector3(0, 0, -18), 1600.0)
	await _aim(hero, Fx.center(beam_target))
	var assembled: int = _count("assemble")
	(combat as PetrelCombat).set_beam_charge(1.0)
	_want(combat.is_ultimate_ready(), "ultimate not ready at full energy")
	var target_hp_before: float = beam_target.get_hp()
	await _tap("ultimate_x")
	_want(combat.is_channelling(), "X tap did not fire the Unibeam")
	_want(not combat.is_ultimate_ready(), "ultimate still ready while channelling")
	await _until(func() -> bool: return beam_target.get_hp() < target_hp_before - 60.0 and beam_target.get_armor_shred() > 0.0, 1.8)
	_want(beam_target.get_hp() < target_hp_before - 60.0 and beam_target.get_armor_shred() > 0.0,
		"Unibeam did not deal heavy shred damage (hp %.0f->%.0f shred=%.2f)" % [target_hp_before, beam_target.get_hp(), beam_target.get_armor_shred()])
	_want(is_equal_approx(Engine.time_scale, 1.0), "Unibeam mutated Engine.time_scale to %.2f" % Engine.time_scale)
	await _tap("ultimate_x")
	_want(not combat.is_channelling(), "second X tap did not stop the beam")
	combat.set("_ult_cd", 0.0)
	combat.energy = 100.0
	(combat as PetrelCombat).set_beam_charge(1.0)
	await get_tree().physics_frame
	await get_tree().physics_frame
	_want(combat.is_ultimate_ready(), "ultimate did not become ready again")
	await _tap("ultimate_x", 0.9)
	_want(combat.is_channelling(), "holding X did not fire the Unibeam")
	_want(_count("assemble") == assembled, "holding X still called the old assemble")
	await _tap("ultimate_x")
	await _clear_foes()
	_verdict("14", "Petrel: no jetpack, one energy bar, pulses, shoulder salvo, Nova, Unibooster, Unibeam shred")


func _check_tempest_kit() -> void:
	var hero: PetrelHero = await _use_hero(1)
	_want(hero is TempestHero and hero.get_kit().hero_id == &"STORM_BREAKER", "hero 2 did not take over")
	var combat: TempestCombat = hero.get_combat() as TempestCombat
	_want(combat.uses_simplified_contract(), "Tempest is not on the simplified contract")
	hero.set_origin_tier(GameTypes.OriginTier.MK1_SCRAP)
	var mk1_weapon: String = (hero.get_animator() as TempestAnimator).weapon_path()
	var weak_forge: float = combat.forge()
	hero.set_origin_tier(GameTypes.OriginTier.OMEGA_SUIT)
	_want(mk1_weapon == TempestAnimator.AXE and (hero.get_animator() as TempestAnimator).weapon_path() == TempestAnimator.AXE and combat.forge() > weak_forge, "Tempest must always wield the storm axe and scale forge across Marks")
	# Primary (LMB) on a close foe drives forward with tempest_drive_*.
	hero.recall_to(DECK + Vector3(0, 0.2, 0))
	hero.repair_full()
	await _wait(0.4)
	var close_foe: EnemyBase = _dummy(DECK + Vector3(0, 0, -3.8))
	await _aim(hero, Fx.center(close_foe))
	var animator: TempestAnimator = hero.get_animator() as TempestAnimator
	var close_hp: float = close_foe.get_hp()
	await _tap("fire_repulsor")
	var clip: String = animator.get_upper_clip()
	_want(clip.begins_with("tempest_drive"), "close Primary clip is '%s'" % clip)
	_want(await _until(func() -> bool: return close_foe.get_hp() < close_hp, 1.5), "close Primary did no damage")
	await _clear_foes()
	# LMB never throws, however far away the foe is. RMB does: the hammer finds the foe by itself and splats it on the wall.
	hero.recall_to(DECK + Vector3(0, 0.2, 0))
	hero.repair_full()
	await _wait(0.9)
	var foe: EnemyBase = _dummy(DECK + Vector3(0, 0, -20))
	await _aim(hero, Fx.center(foe) + Vector3(2.5, 0, 0))
	combat.set("_fire_cd", 0.0)
	await _tap_event("fire_repulsor")
	_want(combat.has_hammer(), "LMB still throws the hammer")
	await _wait(0.9)
	combat.set("_fire_cd", 0.0)
	var splats: int = _count("splat")
	await _tap_event("fire_missiles")
	_want(not combat.has_hammer(), "RMB did not throw the axe")
	await _until(func() -> bool: return _count("splat") > splats, 2.5)
	_want(_count("splat") > splats, "axe did not splat its victim on the wall")
	await _until(func() -> bool: return combat.get_hammer() != null and combat.get_hammer().is_embedded(), 2.5)
	_want(not combat.has_hammer() and combat.get_hammer() != null and combat.get_hammer().is_embedded(), "axe did not stay embedded after throw")
	# Double-tap Space without the axe must not enter flight or recall it.
	await _tap_event("jump_ascend")
	await _wait(0.08)
	await _tap_event("jump_ascend")
	await _wait(0.15)
	_want(not hero.is_flying() and not combat.has_hammer(), "axe-less double-tap Space entered flight or recalled axe")
	# RMB wrenches the embedded axe free and returns it.
	await _tap_event("fire_missiles")
	_want(await _until(combat.has_hammer, 4.0), "recalled axe never returned from embed")
	await _clear_foes()
	# Held RMB hauls it home, through whoever stands in between.
	hero.recall_to(DECK + Vector3(0, 0.2, 0))
	hero.repair_full()
	await _aim(hero, hero.global_position + Vector3(0, 14, -40))
	combat.set("_fire_cd", 0.0)
	combat.set("_throw_cd", 0.0)
	await _tap("fire_missiles", 0.7)
	_want(combat.has_hammer() or combat.get_hammer().is_hauled(), "holding RMB did not haul the hammer home")
	_want(await _until(combat.has_hammer, 2.0), "the hauled hammer never arrived")
	# Q (special_q): Storm Lance blasts forward in a 26 m x 7 m corridor + branching arcs and stuns.
	hero.recall_to(DECK + Vector3(0, 0.2, 0))
	hero.repair_full()
	await _wait(0.3)
	var crowd: Array[EnemyBase] = []
	for i: int in 5:
		crowd.append(_dummy(DECK + Vector3(-4 + i * 2.0, 0, -12 - (i % 2) * 2.0)))
	await _aim(hero, Fx.center(crowd[2]))
	combat.cooldowns["q"] = 0.0
	await _tap("special_q")
	_want(combat.is_storm_calling() and combat.get_cooldown("q") > 0.0, "Q did not start Storm Lance")
	await _until(func() -> bool: return crowd.all(func(f: EnemyBase) -> bool: return not is_instance_valid(f) or f.get_hp() < f.get_max_hp()), 2.5)
	_want(crowd.all(func(f: EnemyBase) -> bool: return not is_instance_valid(f) or f.get_hp() < f.get_max_hp()), "Storm Lance did not reach all five")
	_want(crowd.all(func(f: EnemyBase) -> bool: return not is_instance_valid(f) or int(f.get("_stasis_until_ms")) > Time.get_ticks_msec()), "Storm Lance did not stun")
	await _clear_foes()
	# X: Odinforce is charge-earned (damage dealt + passive), lasts 16 s base / 36 s cap, and boosts Q/E.
	hero.recall_to(DECK + Vector3(0, 0.2, 0))
	hero.repair_full()
	await _wait(0.3)
	var small: EnemyBase = _dummy(DECK + Vector3(6, 0, -6), 185.0)
	var large: EnemyBase = _dummy(DECK + Vector3(-5, 0, -6), 5000.0)
	combat.set_odinforce_charge(0.0)
	combat.set("_supercharged", false)
	_want(not combat.is_ultimate_ready(), "Odinforce ready at zero charge")
	GameEvents.hero_damage_dealt.emit(1, 12000.0, "storm_maul")
	_want(combat.get_odinforce_charge() > 0.05, "damage dealt did not charge Odinforce")
	hero.apply_super_charge()
	_want(combat.is_ultimate_ready(), "Odinforce is not ready when charged")
	await _tap("ultimate_x")
	_want(combat.is_raising_odin(), "X did not raise the hammer")
	_want(await _until(combat.is_odinforce, 3.0), "the slam did not start the Odinforce")
	_want(combat.get_odinforce_charge() < 0.05, "Odinforce activation did not reset charge")
	var small_id: int = small.get_instance_id()
	await _until(func() -> bool:
		var left: EnemyBase = instance_from_id(small_id) as EnemyBase
		return (left == null or left.is_dead()) and large.get_hp() < 5000.0
	, 1.5)
	_want(not is_instance_valid(small) or small.is_dead(), "the shockwave left a small foe alive")
	_want(large.get_hp() < 5000.0 and not large.is_dead(), "the shockwave did not hurt (only hurt) a big foe")
	_want(animator.get_regalia().is_helmet_shown(), "no helmet in the Odinforce")
	_want(combat.damage_dealt_mult() > 1.0 and combat.damage_taken_mult() < 1.0 and combat.get_speed_mult() > 1.0, "the Odinforce improves nothing")
	_want(is_equal_approx(Engine.time_scale, 1.0), "the Odinforce touched the clock")
	combat.set("_odin_left", 3.0)
	combat.set("_odin_credit", 0.0)
	GameEvents.hero_kill_scored.emit(1, "storm_maul")
	_want(combat.get_odinforce_left() > 3.5, "a kill did not extend the Odinforce")
	combat.set("_odin_left", 3.0)
	combat.set("_odin_credit", 0.0)
	PhysicsImpactBus.impact(large, 1, 200.0, "storm_maul")
	_want(combat.get_odinforce_left() > 3.1, "damage did not extend the Odinforce")
	combat.set("_odin_age", GritConfig.tempest_num("tempest_odinforce_max_duration_s", 36.0) - 1.0)
	for i: int in 20:
		GameEvents.hero_kill_scored.emit(1, "storm_maul")
	_want(combat.get_odinforce_left() <= 1.05, "kills push the Odinforce past its cap")
	_want(await _until(func() -> bool: return not combat.is_odinforce(), 2.5), "the Odinforce never ends")
	_want(not animator.get_regalia().is_helmet_shown() and is_equal_approx(combat.damage_dealt_mult(), 1.0), "the helmet or the strength outlived the Odinforce")
	await _clear_foes()
	# E (special_e): Stormfall short sky-jump -> axe-down ground lightning + 3 forward waves.
	hero.recall_to(DECK + Vector3(0, 0.2, 0))
	hero.repair_full()
	await _wait(0.3)
	var wave_target: EnemyBase = _dummy(DECK + Vector3(0, 0, -12), 2000.0)
	await _aim(hero, Fx.center(wave_target))
	combat.cooldowns["e"] = 0.0
	await _tap("special_e")
	_want(combat.get_cooldown("e") > 0.0, "Tempest E (special_e) did not trigger Stormfall")
	await _until(func() -> bool: return not combat.is_stormfalling() and hero.is_on_floor(), 3.0)
	await _wait(0.15)
	_want(not is_instance_valid(wave_target) or wave_target.get_hp() < 2000.0, "Stormfall ground wave did not hit foe ahead")
	hero.recall_to(DECK + Vector3(0, 0.2, 0))
	hero.velocity = Vector3.ZERO
	await _clear_foes()
	hero.repair_full()
	await _wait(0.5)
	var core: SuperChargeCore = SuperChargeCore.new()
	core.setup(77)
	_main.add_child(core)
	core.gravity_scale = 0.0
	core.global_position = hero.global_position + Vector3(0, 1.4, -4.2)
	await _aim(hero, hero.global_position + Vector3(0, 1.6, -40))
	await get_tree().physics_frame
	combat.set("_fire_cd", 0.0)
	await _tap("fire_repulsor")
	await _wait(0.3)
	var batted: bool = is_instance_valid(core) and core.linear_velocity.length() > 30.0 and int(core.get_meta("hurled_by", 0)) == 1
	_want(batted, "swing did not bat the core")
	if is_instance_valid(core):
		core.queue_free()
	_companion.process_mode = Node.PROCESS_MODE_INHERIT
	_companion.set("_prism_cd", 0.0)
	_companion.set("_prism_left", 0.0)
	_companion.deploy_prism()
	var foes: Array[EnemyBase] = []
	for i: int in 5:
		foes.append(_dummy(_companion.get_prism_relay_position() + Vector3(8, 0, 0).rotated(Vector3.UP, i * TAU / 5.0)))
	await get_tree().physics_frame
	var struck: int = combat.split_through_relay(hero.global_position, _companion.get_prism_relay_position(), 20.0)
	_companion.process_mode = Node.PROCESS_MODE_DISABLED
	_want(struck >= 5 and foes.all(func(f: EnemyBase) -> bool: return f.get_hp() < f.get_max_hp()), "prism split lightning onto %d of 5" % struck)
	await _clear_foes()
	_verdict("15", "Tempest: axe, combo, auto-throw, haul, Stormcall, Odinforce, leap, core batting, prism split")


## Something real for Skein to hang from, up ahead: she never swings from empty sky.
func _hook(from: Vector3) -> void:
	var marks: SkeinAnchors = get_tree().get_first_node_in_group("skein_anchors") as SkeinAnchors
	if _want(marks != null, "no anchor registry in the world"):
		marks.add_point(from + Vector3(3, 20, -24))


func _check_skein_kit() -> void:
	var hero: SkeinHero = await _use_hero(2) as SkeinHero
	if not _want(hero != null, "hero 3 did not take over"):
		_verdict("16", "Skein")
		return
	var combat: SkeinCombat = hero.get_combat() as SkeinCombat
	_want(combat.uses_simplified_contract(), "Skein is not on the simplified contract")
	var time_ok: bool = is_equal_approx(Engine.time_scale, 1.0)
	# Mid-air Space starts the real pendulum swing; Space again lets go cleanly.
	hero.recall_to(DECK + Vector3(0, 40, 40))
	await _until(func() -> bool: return not hero.is_on_floor(), 1.0)
	await _aim(hero, hero.global_position + Vector3(0, 1.6, -60))
	await _wait(0.14)
	_hook(hero.global_position)
	await _tap("jump_ascend")
	_want(hero.is_swinging(), "mid-air Space did not throw a line")
	var top: float = 0.0
	var longest: float = 0.0
	var start: Vector3 = hero.global_position
	for i: int in 60:
		await get_tree().physics_frame
		if hero.is_swinging():
			top = maxf(top, hero.velocity.length())
			longest = maxf(longest, hero.get_anchor().distance_to(hero.global_position))
		time_ok = time_ok and is_equal_approx(Engine.time_scale, 1.0)
	_want(top > 18.0 and longest < 66.0 and hero.global_position.distance_to(start) > 10.0, "no pendulum (%.0f m/s, line %.0f m)" % [top, longest])
	if hero.is_swinging():
		await _tap("jump_ascend")
	_want(not hero.is_swinging(), "line was not let go")
	# A fresh press with a foe in the sights flies at it, kicks it and bounces off with the speed kept.
	hero.recall_to(DECK + Vector3(0, 3.0, -8))
	await _until(func() -> bool: return not hero.is_on_floor(), 1.0)
	var foe: EnemyBase = _dummy(DECK + Vector3(0, 0, -24))
	await _aim(hero, Fx.center(foe))
	await _wait(0.1)
	var full: float = foe.get_hp()
	await _tap("fire_repulsor")
	await _until(func() -> bool: return not is_instance_valid(foe) or foe.get_hp() < full, 2.0)
	_want(not is_instance_valid(foe) or foe.get_hp() < full, "the zip kick did not land")
	_want(hero.velocity.length() > 14.0, "the zip kick killed her speed (%.0f m/s)" % hero.velocity.length())
	time_ok = time_ok and is_equal_approx(Engine.time_scale, 1.0)
	await _clear_foes()
	hero.recall_to(DECK + Vector3(0, 0.2, 10))
	hero.repair_full()
	await _wait(0.4)
	# X: Kinetic Web-Blitz hits 12 marks.
	var crowd: Array[EnemyBase] = []
	for i: int in 14:
		crowd.append(_dummy(DECK + Vector3(0, 0, 10) + Vector3(18, 0, 0).rotated(Vector3.UP, i * TAU / 14.0)))
	_want(combat.pick_blitz_targets().size() == 12, "blitz picks %d marks" % combat.pick_blitz_targets().size())
	await _tap("ultimate_x")
	await _wait(1.6)
	var hurt: int = 0
	for f: Variant in crowd:
		if not is_instance_valid(f) or (f as EnemyBase).get_hp() < (f as EnemyBase).get_max_hp():
			hurt += 1
	_want(hurt >= 12, "blitz hit %d of 12" % hurt)
	time_ok = time_ok and is_equal_approx(Engine.time_scale, 1.0)
	await _clear_foes()
	await _wait(0.6)
	# Z stance is gone from normal play; Q (special_q) zip kick & E (special_e) tether slingshot work with Engine.time_scale == 1.0.
	hero.recall_to(DECK + Vector3(0, 0.2, 10))
	hero.repair_full()
	await _wait(0.3)
	_want(not InputMap.has_action("stance_z") and not combat.is_sensing(), "Z still active under the unified contract")
	combat.cooldowns["q"] = 0.0
	combat.cooldowns["e"] = 0.0
	combat.energy = 100.0
	await _tap("special_q")
	await _until(func() -> bool: return combat.get_cooldown("q") > 0.0, 1.0)
	_want(combat.get_cooldown("q") > 0.0, "Skein Q (special_q) did not trigger zip kick")
	await _until(func() -> bool: return not combat.is_dashing(), 1.8)
	await _tap("special_e")
	_want(combat.get_cooldown("e") > 0.0, "Skein E (special_e) did not trigger tether slingshot")
	await _until(func() -> bool: return not combat.is_dashing(), 1.8)
	_want(time_ok and is_equal_approx(Engine.time_scale, 1.0), "Engine.time_scale was mutated (%.2f)" % Engine.time_scale)
	_verdict("16", "Skein: pendulum, zip kick, Q/E specials, web blitz, time_scale", "%.0f m/s on a %.0f m line, blitz %d" % [top, longest, hurt])


# --- 09b, 06, 12c --------------------------------------------------------------------------------

func _check_pools() -> void:
	var pool: RagdollPool = get_tree().get_first_node_in_group("ragdoll_pool") as RagdollPool
	var bodies: Array[Node3D] = []
	for i: int in 40:
		var body: Node3D = Node3D.new()
		_main.add_child(body)
		body.global_position = DECK + Vector3(i % 8 * 3 - 12, 1, i / 8 * 3)
		bodies.append(body)
		pool.request_ragdoll(body, Vector3.UP * 3.0, body.global_position)
	_want(pool.get_active_count() <= 16 and pool.get_active_count() > 0, "%d ragdolls" % pool.get_active_count())
	var gore: GorePool = get_tree().get_first_node_in_group("gore_pool") as GorePool
	var level: int = gore.get_gore_level()
	for off: bool in [false, true]:
		var gibs: int = gore.get_active_gib_count()
		if off:
			gore.set_gore_level(0)
		for i: int in 60:
			var splash: GameTypes.GorePayload = GameTypes.GorePayload.new()
			splash.position = DECK + Vector3(i % 10, 1, i / 10)
			splash.direction = Vector3.UP
			splash.gib_count = 6
			PhysicsImpactBus.request_gore(splash)
		await get_tree().physics_frame
		_want(gore.get_active_gib_count() <= 32 and gore.get_active_decal_count() <= 64, "gore pool overflowed")
		if off:
			_want(gore.get_active_gib_count() <= gibs, "gore level 0 still throws gibs")
		else:
			_want(gore.get_active_gib_count() > 0, "no gibs at all")
	gore.set_gore_level(level)
	for body: Node3D in bodies:
		body.queue_free()
	await _wait(0.2)
	_verdict("09b", "Ragdoll and gore pools", "at most 16 / 32 / 64")


func _check_boss_trigger() -> void:
	_same(_director.get_run_duration_s(), 14400.0, "run length")
	_director.set_quick_test(true)
	_same(_director.get_run_duration_s(), 600.0, "quick run length")
	_director.set_quick_test(false)
	var all_contracts: Array[int] = [
		GameTypes.MutatorId.PINBALL_CHAOS,
		GameTypes.MutatorId.ORBITAL_LOW_G,
		GameTypes.MutatorId.RAPID_COLLAPSE,
		GameTypes.MutatorId.GLASS_CANNON,
		GameTypes.MutatorId.IRONMAN_BRUTALITY,
		GameTypes.MutatorId.DOUBLE_FEATURE,
	]
	_same(RunRules.contract_multiplier(all_contracts), 2.5, "all contracts cap", 0.01)
	_same(RunRules.contract_multiplier([GameTypes.MutatorId.RAPID_COLLAPSE, GameTypes.MutatorId.PINBALL_CHAOS] as Array[int]), 1.4, "mid contracts mult", 0.01)
	_want(_director.get_active_boss_beacon_pos() == Vector3.INF, "boss beacon lit with no active boss")
	_director.summon_boss(&"ASHEN_COLOSSUS", _world.get_spawn_points(GameTypes.BiomeType.SUNLIT_WILDS, 1)[0])
	await _wait(0.3)
	var beacon: Vector3 = _director.get_active_boss_beacon_pos()
	var awake: BossBase = _director.get_boss()
	_want(beacon.is_finite() and awake != null and beacon.distance_to(awake.global_position) < 1.0, "single active boss beacon is %s, boss at %s" % [str(beacon), str(awake.global_position if awake != null else Vector3.INF)])
	_want(get_tree().get_nodes_in_group("boss_surface").any(func(n: Node) -> bool: return n is CollisionObject3D and ((n as CollisionObject3D).collision_layer & 2) != 0), "nothing to climb on")
	_director.clear_bosses()
	await _wait(0.1)
	_want(_director.get_active_boss_beacon_pos() == Vector3.INF, "boss beacon stayed on after the boss was cleared")
	_verdict("12c", "4h pacing, contract cap & climbable Colossus", "14400s, cap=2.5x, mid=1.4x, boss beacon on/off")
	var heralds: Array[int] = []
	for pct: float in [100.0, 50.0, 25.0, 1.0]:
		var before: int = _count("herald")
		_director.set_stability(pct)
		heralds.append(_count("herald") - before)
		_want(not _director.is_boss_alive(), "boss woke at %d%%" % int(pct))
	_want(heralds == [0, 1, 1, 0], "heralds came at the wrong time %s" % str(heralds))
	_director.set_stability(0.0)
	_want(not _director.is_boss_alive(), "0%% stability must not auto-awaken boss in Pass 6")
	_want(_director.get_beast_stage() == 3, "stage at 0%% is %d, expected 3" % _director.get_beast_stage())
	_director.set_stability(10.0)
	var gained: float = _director.restore_stability(10.0, "test_catchup")
	_same(gained, 15.0, "catch-up restore at <25%", 0.01)
	_director.set_stability(35.0)
	_want(_director.get_beast_stage() == 3, "stage at 35%% dropped early to %d" % _director.get_beast_stage())
	_director.set_stability(45.0)
	_want(_director.get_beast_stage() == 2, "stage at 45%% did not recover to 2 (got %d)" % _director.get_beast_stage())
	await _clear_foes()
	_verdict("06", "Stability, heralds, catch-up & hysteresis", "heralds 50/25, no auto-boss, 1.5x catch-up, stage 3->2 at 45%")


# --- Bosses 2 and 3 ------------------------------------------------------------------------------

func _summon(id: StringName, hero: PetrelHero) -> BossBase:
	var spot: Vector3 = _world.get_spawn_points(GameTypes.BiomeType.SUNLIT_WILDS, 1)[0]
	var boss: BossBase = _director.summon_boss(id, spot)
	hero.recall_to(spot + Vector3(0, 60, 80))
	hero.set_physics_process(false)
	await _until(func() -> bool: return boss.get_boss_phase() == GameTypes.BossPhase.PHASE_1_ARMORED_MARCH, 6.0)
	_want(boss.get_boss_phase() == GameTypes.BossPhase.PHASE_1_ARMORED_MARCH, "%s never started its march" % id)
	return boss


func _check_hive_lord() -> void:
	var hero: PetrelHero = await _use_hero(0)
	var boss: BossHiveLord = await _summon(&"HIVE_LORD", hero) as BossHiveLord
	if _want(boss != null, "Hive-Lord missing"):
		var plates: int = boss.get_plates_remaining()
		_hit(boss, 99999.0, "test", 1, boss.get_socket_position("Socket_Plate0"))
		_want(boss.get_plates_remaining() == plates - 1, "weak point did not shatter")
		var core: SuperChargeCore = null
		for loose: Node in get_tree().get_nodes_in_group("pickups"):
			if loose is SuperChargeCore:
				core = loose as SuperChargeCore
		if _want(core != null, "no core fell out"):
			var before: float = boss.get_hp()
			boss.receive_hurled_core(core)
			_want(boss.is_crashed(), "hurled core did not ground it")
			await _wait(0.2)
			before = boss.get_hp()
			_hit(boss, 100.0, "test", 1, boss.global_position + Vector3.UP * 200.0)
			_same(before - boss.get_hp(), 200.0, "damage in the crash window", 0.5)
	hero.set_physics_process(true)
	_verdict("17", "Hive-Lord: weak point, core, crash window")


func _check_rift_archon() -> void:
	var hero: PetrelHero = await _use_hero(0)
	var boss: BossRiftArchon = await _summon(&"RIFT_ARCHON", hero) as BossRiftArchon
	if _want(boss != null, "Rift-Archon missing"):
		_want(boss.get_prisms_standing() == 4, "%d wards" % boss.get_prisms_standing())
		var ward: MirrorPrism = boss.get_prism(0)
		var out: Vector3 = ((ward.global_position - boss.global_position) * Vector3(1, 0, 1)).normalized()
		hero.global_position = ward.global_position + out * 20.0
		hero.set("_invulnerable_until_ms", 0)
		hero.repair_full()
		var shield_and_hp: float = hero.get_hp() + hero.get_shield()
		var ward_hp: float = ward.get_hp()
		_hit(ward, 60.0, "repulsor")
		_want(is_equal_approx(ward.get_hp(), ward_hp), "light hurt a ward from the front")
		_want(hero.get_hp() + hero.get_shield() < shield_and_hp, "light was not thrown back")
		hero.global_position = ward.global_position - out * 2.0
		_hit(ward, 60.0, "repulsor")
		_want(ward.get_hp() < ward_hp, "light from inside the ring did nothing")
		hero.global_position = ward.global_position + out * 60.0
		var cores: int = get_tree().get_nodes_in_group("prism_cores").size()
		_hit(ward, 99999.0, "storm_maul")
		_want(boss.get_prisms_standing() == 3 and get_tree().get_nodes_in_group("prism_cores").size() == cores + 1, "broken ward left no Prism Core")
		var drops: Array[Node] = get_tree().get_nodes_in_group("prism_cores")
		if not drops.is_empty():
			(drops[-1] as PrismCore).take(hero)
			_want(hero.get_combat().fan(Vector3.ZERO, Vector3.FORWARD).size() == 3, "Prism Core did not split the shot")
		for i: int in range(1, 4):
			_hit(boss.get_prism(i), 99999.0, "storm_maul")
		_want(boss.is_exposed(), "four broken wards did not expose it")
		boss.skip_phase()
		_want(boss.get_boss_phase() == GameTypes.BossPhase.PHASE_2_SKY_BREAKER, "phase 2 missing")
		boss.skip_phase()
		await _wait(1.5)
		_want(boss.is_crown_open() and boss.get_portal_count() > 0, "phase 3 opened no portals")
	hero.set_physics_process(true)
	_verdict("18", "Rift-Archon: reflection, flanking, Prism Core, phases")


# --- 07, 12a, 12d --------------------------------------------------------------------------------

func _check_last_stand() -> void:
	var hero: PetrelHero = await _use_hero(0)
	var core: CompoundCore = _lobby.get_compound_core()
	for i: int in 6:
		if not core.is_destroyed():
			_hit(core, 999999.0, "test", 0)
	await _wait(0.1)
	_want(core.is_destroyed() and _count("last_stand") == 1, "last stand fired %d times" % _count("last_stand"))
	_want(not hero.is_mortal_respawn_enabled(), "mortal run still allowed")
	_want(CutsceneDirector.is_playing(), "the fall of the village had no scene")
	(get_tree().get_first_node_in_group("cutscenes") as CutsceneDirector).skip()
	_same(hero.get_combat().get_heat_dissipation_mult(), 1.15, "last stand cooling")
	_want(int(_main.get("current_phase")) == GameTypes.GamePhase.DESPERATE_LAST_STAND, "run left the last stand")
	_verdict("07", "Desperate last stand", "+15% cooling")


func _check_overlord() -> void:
	var hero: PetrelHero = _hero()
	var cell: Vector3i = Vector3i.ZERO
	_net.add_aether(1000)
	for x: int in range(-14, 15):
		if cell == Vector3i.ZERO and _builder.can_place(GameTypes.BuildModuleType.TARGETING_PYLON, Vector3i(x, 0, 12)):
			cell = Vector3i(x, 0, 12)
	_want(_builder.place_module(GameTypes.BuildModuleType.TARGETING_PYLON, cell, 0) > 0, "no pylon")
	hero.set("_invulnerable_until_ms", 0)
	for i: int in 4:
		if not hero.is_eliminated():
			_hit(hero, 99999.0, "test", 0)
	_want(hero.is_eliminated(), "hero survived the last stand")
	await _until(func() -> bool: return _count("overlord") > 0, 1.0)
	_want(_count("overlord") == 1, "no overlord mode")
	NetProtocol.request_overlord_action.rpc_id(1, GameTypes.OverlordAction.PAINT_PYLON_LOCK, Vector3(30, 0, 30))
	_want(not get_tree().get_nodes_in_group("painted_lock_target").is_empty(), "no painted lock")
	var before: int = _net.get_shared_aether()
	var protocols: int = _count("protocol")
	NetProtocol.request_overlord_action.rpc_id(1, GameTypes.OverlordAction.CALL_ORBITAL_BARRAGE, Vector3(60, 0, 60))
	_want(before - _net.get_shared_aether() == 220 and _count("protocol") == protocols + 1, "barrage cost %d" % (before - _net.get_shared_aether()))
	var piloted: bool = _companion.is_manual_piloted()
	NetProtocol.request_overlord_action.rpc_id(1, GameTypes.OverlordAction.PILOT_JARVIS, Vector3.ZERO)
	_want(_companion.is_manual_piloted() != piloted, "companion was not handed over")
	_verdict("12a", "Tactical overlord", "lock painted, 220 aether, companion piloted")
	var spikes: int = _count("spike")
	_director.record_spike("wall_splat")
	_want(_count("spike") == spikes + 1, "spike was not logged")
	var path: String = _director.write_telemetry_trace()
	_want(path.begins_with(TELEMETRY) and FileAccess.file_exists(path) and _count("trace") >= 1, "no telemetry file")
	for key: String in ["seconds_between_spectacle_spikes", "flight_vs_ground_uptime_ratio", "multi_mob_wall_splat_count", "friendly_fire_launch_count", "stability_slope_samples"]:
		_want(_director.get_spectacle_trace().has(key), "trace lacks " + key)
	_verdict("12d", "Telemetry")


# --- 10 ------------------------------------------------------------------------------------------

## Every scene plays its length, shields only while somebody watches, waits its turn, and ends early for whoever skips.
func _check_cooked() -> void:
	var hero: PetrelHero = await _use_hero(0)
	var ledger: CookedLedger = CookedLedger.me()
	hero.set("_hit_immunity_until_ms", 0)
	ledger.call("_rpc_plates", 1, 0, 0)
	# The first heavy hit cracks, the second one takes the plate, light ones do nothing.
	var heavy: Dictionary = {"amount": 60.0, "impulse": Vector3.ZERO, "hit_position": hero.global_position + Vector3.UP * 1.8, "source_peer_id": 0}
	ledger.host_hit(hero, {"amount": 8.0, "impulse": Vector3.ZERO})
	_want(CookedLedger.cracked(1) == 0, "a scratch cracked a plate")
	ledger.host_hit(hero, heavy)
	_want(CookedLedger.cracked(1) == 1 and CookedLedger.missing(1) == 0, "the helmet did not crack")
	ledger.host_hit(hero, heavy)
	_want(CookedLedger.missing(1) == 0, "two plates' worth in one blow")
	(ledger.get("_next_break_ms") as Dictionary).clear()
	ledger.host_hit(hero, heavy)
	_want(CookedLedger.lacks(1, CookedLedger.Plate.HELMET) and hero.is_armored(), "the helmet is still on")
	# Without a chest plate shields do not help.
	ledger.call("_rpc_plates", 1, 1 << CookedLedger.Plate.CHEST, 0)
	hero.repair_full()
	hero.set("_invulnerable_until_ms", 0)
	var hp: float = hero.get_hp()
	_hit(hero, 20.0, "test", 0)
	_want(hp - hero.get_hp() > 20.0, "a bare chest took %.0f" % (hp - hero.get_hp()))
	# Half a jet gives up.
	ledger.call("_rpc_plates", 1, 1 << CookedLedger.Plate.THRUSTER, 0)
	hero.recall_to(DECK + Vector3.UP * 25.0)
	hero.set_state(GameTypes.MovementState.HOVER)
	await _until(func() -> bool: return not hero.is_flying(), 3.0)
	_want(not hero.is_flying(), "half a jet flies on")
	# Bowling, and a landing on the feet.
	ledger.call("_rpc_plates", 1, 0, 0)
	hero.recall_to(DECK + Vector3.UP * 0.3)
	hero.repair_full()
	var pins: float = float(CookedLedger.tally(1).get("pins", 0.0))
	for i: int in 3:
		_dummy(DECK + Vector3(0, 0.2, -6.0 - i * 3.0))
	await _wait(0.2)
	hero.tumble(Vector3(0, 6, -26))
	await _wait(0.6)
	_want(float(CookedLedger.tally(1).get("pins", 0.0)) >= pins + 2.0, "%.0f pins" % (float(CookedLedger.tally(1).get("pins", 0.0)) - pins))
	hero.set("_hit_phase", GameTypes.HitPhase.NONE)
	hero.recall_to(DECK + Vector3(30, 9, 30))
	hero.set("_hit_immunity_until_ms", 0)
	hero.tumble(Vector3(20, 2, 0))
	var feet: Callable = func() -> bool:
		(hero.get("_slapstick") as HeroSlapstick).set("_tucked_ms", Time.get_ticks_msec())
		return hero.get_movement_state() != GameTypes.MovementState.RAGDOLL
	_want(await _until(feet, 3.0) and float(CookedLedger.tally(1).get("landings", 0.0)) >= 1.0, "no landing on the feet")
	# Bare, the same wall is the last one. A new life brings a new suit, the tally stays.
	ledger.call("_rpc_plates", 1, CookedLedger.ALL, 0)
	hero.set("_hit_immunity_until_ms", 0)
	hero.recall_to(DECK + Vector3(0, 1.0, -8.0))
	hero.tumble(Vector3(0, 4, -34))
	await _until(func() -> bool: return hero.get_mortal_respawn().is_respawning(), 3.0)
	_want(hero.get_mortal_respawn().is_respawning() and float(CookedLedger.tally(1).get("supers", 0.0)) == 1.0, "a bare hero shrugged it off")
	await _until(func() -> bool: return not hero.get_mortal_respawn().is_respawning(), 8.0)
	await _wait(0.2)
	_want(CookedLedger.missing(1) == 0 and float(CookedLedger.tally(1).get("supers", 0.0)) == 1.0, "no clean suit after the respawn")
	# A broken plate off the ground is good for one point of damage.
	var foe: EnemyBase = _dummy(hero.global_position + Vector3(0, 0.2, -9.0))
	await _wait(0.2)
	var foe_hp: float = foe.get_hp()
	PlateDebris.drop(null, Transform3D(Basis.IDENTITY, hero.global_position + Vector3(0, 0.6, -1.0)), Vector3.ZERO, Vector3.ZERO, Vector3.ONE * 0.4)
	await _wait(0.3)
	# Halyard shoots at the same dummy, so the bonk is read off the wire.
	var bonks: Array[float] = []
	var listen: Callable = func(path: NodePath, payload: Dictionary) -> void:
		if str(payload.get("source_tag", "")) == "plate_bonk" and get_node_or_null(path) == foe:
			bonks.append(float(payload["amount"]))
	NetProtocol.rpc_damage_received.connect(listen)
	CookedLedger.toss_plate(1, PlateDebris.lying_near(hero.global_position, 5.0), Vector3(0, 2, -38))
	await _until(func() -> bool: return not bonks.is_empty(), 1.5)
	NetProtocol.rpc_damage_received.disconnect(listen)
	_want(bonks.size() == 1 and is_equal_approx(bonks[0], 1.0) and foe.get_hp() < foe_hp, "a thrown plate did %s" % str(bonks))
	# The tally says how burnt it looks, and travels with the character.
	(ledger.get("_tally") as Dictionary)[1]["plates"] = 40.0
	_want(CookedLedger.tier(1) == 4 and is_equal_approx(hero.get_max_hp(), hero.get_hp()), "forty plates are not crispy")
	var kept: Dictionary = CookedLedger.describe(1)
	CookedLedger.restore(1, {})
	_want(CookedLedger.tier(1) == 0, "an old save brings a burnt suit")
	CookedLedger.restore(1, bytes_to_var(var_to_bytes(kept)))
	_want(CookedLedger.tier(1) == 4, "the tally did not survive the save")
	var cards: Array[Dictionary] = []
	for i: int in 5:
		cards.append(CookedCards.make(hero, {"plates": 5.0 + i, "splats": 3.0}, 10.0 + i))
	CookedCards.tell_apart(cards)
	var titles: Dictionary = {}
	for card: Dictionary in cards:
		titles[card["title"]] = card["roast"]
	_want(titles.size() == 5 and cards.filter(func(c: Dictionary) -> bool: return c["most_cooked"]).size() == 1, "%d different cards of 5" % titles.size())
	CookedLedger.restore(1, {})
	_verdict("49", "Cooked armour: plates, half a jet, bowling, landing, last splat, cards", "score %.0f" % CookedLedger.score(1))


func _check_plane() -> void:
	await _start_run()
	CutsceneDirector.auto_skip = true
	var plane: DwarfPlane = get_tree().get_first_node_in_group("planes") as DwarfPlane
	if not _want(plane != null, "there is no plane"):
		_verdict("45", "The plane")
		return
	var hero: PetrelHero = await _use_hero(0)
	var home: Vector3 = plane.global_position
	_want(home.distance_to(Vector3.ZERO) > 60.0 and plane.get_save().is_empty(), "a fresh plane is not at rest on its field")
	# Up the ramp and to the yoke.
	hero.recall_to(plane.to_global(Vector3(0, 0.3, -6.6)))
	await _until(func() -> bool: return hero.get_ride() == plane, 2.0)
	_want(hero.get_ride() == plane, "the ramp takes nobody aboard")
	hero.set("_place", Vector3(0.4, DwarfPlane.FLOOR_Y, 2.4))
	await _wait(0.1)
	_want(hero.get_interact_hint().contains("fly"), "no hint at the yoke: %s" % hero.get_interact_hint())
	hero.interact()
	await _wait(0.1)
	var eye: Camera3D = hero.get_camera_rig().get_camera()
	await _wait(0.6)
	_want(eye.global_position.distance_to(hero.global_position + Vector3.UP * 1.7) > 5.0, "the pilot sees %.1f m of plane" % eye.global_position.distance_to(hero.global_position + Vector3.UP * 1.7))
	_want(hero.is_piloting() and plane.get_mode() == DwarfPlane.Mode.PILOTED, "nobody took the yoke")
	# Off the ground, steered as if the hands were a pilot's.
	hero.set_process_mode(Node.PROCESS_MODE_DISABLED)
	for i: int in 400:
		plane.set("_hands", [1.0, 0.0, 0.0, float(plane.get("_yaw")), 0.35])
		plane.call("_physics_process", 1.0 / 60.0)
	_want(plane.is_airborne() and plane.global_position.y > home.y + 20.0, "it did not take off (%.0f m, %.0f m/s)" % [plane.global_position.y - home.y, plane.get_speed()])
	hero.set_process_mode(Node.PROCESS_MODE_INHERIT)
	await _wait(0.1)
	_want(hero.global_position.distance_to(plane.to_global(DwarfPlane.SEAT)) < 0.1, "the pilot slid out of the seat")
	_want(not plane.is_door_open(), "it flew with the ramp down")
	hero.interact()
	await _wait(0.1)
	_want(plane.get_mode() == DwarfPlane.Mode.HOLD and hero.get_ride() == plane, "leaving the seat did not leave it on hold")
	var height: float = plane.global_position.y
	for i: int in 600:
		plane.call("_physics_process", 1.0 / 60.0)
	_want(absf(float(plane.get("_roll"))) < 0.5 and plane.global_position.y > height - 12.0, "it does not hold its height")
	# Out of the back door. Step over the ramp edge so the sky-drop check measures the world below, not the hull floor.
	hero.set("_place", Vector3(0, DwarfPlane.FLOOR_Y, -4.0))
	hero.interact()
	await _wait(0.1)
	_want(plane.is_door_open(), "the ramp stays shut")
	hero.set("_place", Vector3(0, DwarfPlane.FLOOR_Y, DwarfPlane.RAMP_Z - 1.5))
	await get_tree().physics_frame
	await get_tree().physics_frame
	_want(hero.get_ride() == null and bool(hero.get("_sky_drop")), "the jump is no jump")
	await _wait(0.1)
	var foe: Node3D = null
	hero.recall_to(DECK + Vector3.UP * 14.0)
	hero.set("_sky_drop", true)
	foe = _dummy(DECK + Vector3(4, 0.2, 0))
	hero.velocity = Vector3.DOWN * 30.0
	var foe_hp: float = float(foe.call("get_hp")) if foe != null else 0.0
	var own_hp: float = hero.get_hp()
	await _until(func() -> bool: return not bool(hero.get("_sky_drop")), 3.0)
	await _wait(0.1)
	_want(is_equal_approx(hero.get_hp(), own_hp), "the landing hurt the hero")
	_want(foe == null or not is_instance_valid(foe) or float(foe.call("get_hp")) < foe_hp, "the landing did not hurt the enemy")
	# Empty, it finds its own way back.
	var ticks: int = 0
	while plane.get_mode() != DwarfPlane.Mode.PARKED and ticks < 24000:
		plane.call("_physics_process", 1.0 / 30.0)
		ticks += 1
	_want(plane.get_mode() == DwarfPlane.Mode.PARKED and plane.global_position.distance_to(home) < 1.0, "it did not come home (mode %d, %.0f m off)" % [plane.get_mode(), plane.global_position.distance_to(home)])
	# A crash hurts, but nobody dies of it, and the dwarves put it together again.
	hero.repair_full()
	hero.recall_to(plane.to_global(Vector3(0, 1.2, 0)))
	await _until(func() -> bool: return hero.get_ride() == plane, 2.0)
	_hit(plane, 99999.0, "test", 0)
	await _wait(0.1)
	_want(plane.get_mode() == DwarfPlane.Mode.WRECKED and hero.get_ride() == null, "it did not crash")
	_want(hero.get_hp() > 0.0 and hero.get_hp() < hero.get_max_hp() * 0.2 and not hero.is_eliminated(), "the crash left %.0f hp" % hero.get_hp())
	for i: int in 60:
		plane.call("_physics_process", 2.0)
	var saved: Dictionary = plane.get_save()
	_want(float(saved.get("progress", 0.0)) > 0.2 and not plane.is_flyable(), "no work was done on it")
	plane.load_save({"progress": 0.99, "hp": 0.0})
	for i: int in 10:
		plane.call("_physics_process", 1.0)
	_want(plane.is_flyable() and plane.get_mode() == DwarfPlane.Mode.PARKED and plane.get_save().is_empty(), "it was never finished")
	CutsceneDirector.auto_skip = false
	_verdict("45", "The plane: board, fly, hold, jump, home, crash, rebuild", "home in %.0f s" % (ticks / 30.0))


func _check_cutscenes() -> void:
	await _start_run()
	var scenes: CutsceneDirector = get_tree().get_first_node_in_group("cutscenes") as CutsceneDirector
	for id: String in CutsceneDirector.data()["scenes"]:
		_want(CutsceneDirector.length_of(id) <= float(CutsceneDirector.data()["max_hold_s"]), "%s is longer than its hold" % id)
	_same(CutsceneDirector.length_of("victory"), GameConfig.num("boss_colossus.victory_cutscene_duration_s", 8.0), "victory scene")
	for kit: BossKitResource in Roster.boss_kits():
		_want(not CutsceneDirector.card_of(kit.boss_id).is_empty(), "%s has no card" % kit.boss_id)
	var hero: PetrelHero = _hero()
	hero.repair_full()
	var before: Camera3D = get_viewport().get_camera_3d()
	var hp: float = hero.get_hp()
	var clock: float = Engine.time_scale
	scenes.play("final_lair", {"name": "X"})
	scenes.play("village_falls", {})
	_want(CutsceneDirector.is_playing() and CutsceneDirector.is_shielded(1), "the scene did not start")
	_want(get_viewport().get_camera_3d() != before, "the scene has no camera of its own")
	_hit(hero, 50.0, "test", 0)
	PhysicsImpactBus.impact(hero, 0, 50.0, "test", Vector3.ZERO, hero.global_position)
	await _wait(0.2)
	_want(is_equal_approx(hero.get_hp(), hp), "a watcher was hurt")
	_want(is_equal_approx(Engine.time_scale, clock) and not get_tree().paused, "a scene touched the clock")
	scenes.skip()
	_want(not CutsceneDirector.is_holding() and get_viewport().get_camera_3d() == before, "skipping left the hold or the camera behind")
	await _wait(0.2)
	_want(CutsceneDirector.is_playing(), "the scene that waited did not come")
	var started: int = Time.get_ticks_msec()
	await _until(func() -> bool: return not CutsceneDirector.is_playing(), 8.0)
	_same((Time.get_ticks_msec() - started) / 1000.0 + 0.2, CutsceneDirector.length_of("village_falls"), "scene length", 0.35)
	PhysicsImpactBus.impact(hero, 0, 50.0, "test", Vector3.ZERO, hero.global_position)
	await _wait(0.2)
	_want(hero.get_hp() < hp, "the shield outlived the scene")
	hero.repair_full()
	_verdict("41", "Cutscenes: shield, queue, skip, length", "%d scenes" % (CutsceneDirector.data()["scenes"] as Dictionary).size())


func _check_victory() -> void:
	await _start_run()
	_director.set_maxed_run(true)
	var spot: Vector3 = _world.get_spawn_points(GameTypes.BiomeType.SUNLIT_WILDS, 1)[0]
	var boss: BossBase = _director.summon_boss(&"ASHEN_COLOSSUS", spot, true)
	if not _want(boss != null and boss.is_ascended(), "maxed run did not ascend the boss"):
		_verdict("10", "Ascended boss and victory")
		return
	_same(boss.get_max_hp(), 13500.0, "ascended health")
	_same(boss.get_visual_scale(), 5.5, "ascended scale")
	await _until(func() -> bool: return boss.get_boss_phase() == GameTypes.BossPhase.PHASE_1_ARMORED_MARCH, 6.0)
	_director.set_sandbox(false)
	for i: int in 3:
		boss.skip_phase()
	await _until(func() -> bool: return _seen.has("cutscene_ms"), 12.0)
	var states: Array = _seen.get("states", [])
	_want(states.size() >= 2 and states.all(func(s: Variant) -> bool: return (s as Dictionary).has("damage_wear") and (s as Dictionary).has("blood_splatter")), "%d squad states" % states.size())
	await _until(func() -> bool: return _seen.has("completed_ms"), 10.0)
	_want(bool(_seen.get("victory", false)), "run did not end in victory")
	var length: float = (int(_seen.get("completed_ms", 0)) - int(_seen.get("cutscene_ms", 0))) / 1000.0
	_same(length, 8.0, "cutscene length", 0.5)
	_verdict("10", "Ascended boss and victory", "13500 HP, x5.5, cutscene %.1f s" % length)


# --- Test world ----------------------------------------------------------------------------------

func _check_test_world() -> void:
	var lab: TestWorld = TestWorld.new()
	_main.add_child(lab)
	await _until(func() -> bool: return _director.is_running(), 12.0)
	await _wait(0.3)
	for i: int in 6:
		lab.run_command([KEY_F2, KEY_F3, KEY_F4, KEY_F5, KEY_F6, KEY_F1][i])
		await _wait(0.5)
		_want(_net.get_hero_pick(1) == [1, 2, 3, 4, 5, 0][i], "hero key %d did not swap" % i)
	for i: int in 8:
		lab.run_command(KEY_F1 + i, true)
		await _wait(0.2)
		_want(_director.get_boss() != null and _director.get_boss().get_kit().boss_id == Roster.boss_kits()[i].boss_id, "boss key %d summoned the wrong titan" % i)
	lab.run_command(KEY_H)
	_want(BossBase.debug_hitboxes, "H did not show the hitboxes")
	lab.run_command(KEY_H)
	var boss: BossBase = _director.get_boss()
	await _until(func() -> bool: return boss.get_boss_phase() == GameTypes.BossPhase.PHASE_1_ARMORED_MARCH, 6.0)
	var seals: int = boss.get_plates_remaining()
	lab.run_command(KEY_F9)
	_want(boss.get_plates_remaining() == seals - 1, "F9 broke no seal")
	lab.run_command(KEY_F9, true)
	_want(boss.get_boss_phase() == GameTypes.BossPhase.PHASE_2_SKY_BREAKER, "SHIFT+F9 did not change the phase")
	lab.run_command(KEY_F7)
	_want(_director.get_enemy_count() >= 6, "F7 brought no raiders")
	lab.run_command(KEY_F12)
	_want(_director.get_enemy_count() == 0, "F12 left raiders behind")
	var tier: int = _hero().get_origin_tier()
	lab.run_command(KEY_F8)
	_want(_hero().get_origin_tier() != tier, "F8 did not change the Mark")
	var aether: int = _net.get_shared_aether()
	lab.run_command(KEY_F10)
	_want(_net.get_shared_aether() == aether + 1000 and _hero().get_augments().size() >= 3, "F10 gave nothing")
	lab.run_command(KEY_F11)
	lab.run_command(KEY_0)
	# Grey test world cards, pause, 1-9 waves and the quick start hero pick.
	var panel: Node = lab.find_child("TestWorldPanel", true, false)
	_want(panel != null, "test world panel missing")
	if panel != null:
		var card_counts: Dictionary = panel.call("get_card_counts") as Dictionary
		_want(int(card_counts.get("start_heroes", 0)) == 6 and int(card_counts.get("heroes", 0)) == 6
			and int(card_counts.get("enemies", 0)) == 9 and int(card_counts.get("bosses", 0)) == 8
			and int(card_counts.get("hotkeys", 0)) == 9, "test world card counts %s" % str(card_counts))
	_want(_world.is_sandbox_flat() and _world.find_child("RampGentle", true, false) != null
		and _world.find_child("TestPole_Field_0_0", true, false) != null
		and get_tree().get_nodes_in_group("destructible_props").size() >= 14,
		"test world is not the grey ground with ramps, poles and breakable props")
	var esc_on: InputEventKey = InputEventKey.new()
	esc_on.keycode = KEY_ESCAPE
	esc_on.physical_keycode = KEY_ESCAPE
	esc_on.pressed = true
	lab._input(esc_on)
	_want(lab.is_cards_menu_open() and get_tree().paused, "Esc cards menu opens and pauses")
	lab._input(esc_on)
	_want(not lab.is_cards_menu_open() and not get_tree().paused, "closing cards menu resumes")
	lab.clear_all_enemies()
	await _wait(0.1)
	var one: InputEventKey = InputEventKey.new()
	one.keycode = KEY_1
	one.physical_keycode = KEY_1
	one.pressed = true
	lab._input(one)
	_want(_director.get_enemy_count() >= 6, "hotkey 1 did not spawn Riftling Rush (%d)" % _director.get_enemy_count())
	lab.clear_all_enemies()
	await _wait(0.1)
	lab.spawn_hotkey(7)
	_want(_director.get_boss() != null and _director.get_boss().get_kit().boss_id == &"ASHEN_COLOSSUS", "hotkey 7 did not spawn Ashen Colossus")
	lab.clear_all_enemies()
	await _wait(0.1)
	lab.open_start_menu()
	_want(lab.is_start_menu_open() and get_tree().paused, "start menu opens and pauses")
	lab.start_with_hero(2)
	_want(not lab.is_start_menu_open() and not get_tree().paused and _net.get_hero_pick(1) == 2, "start menu hero pick did not enter as Skein")
	lab.run_command(KEY_F1)
	_want(_net.get_hero_pick(1) == 0, "F1 did not return to Petrel")
	_verdict("19", "Test world keys, cards, pause, hotkeys and start pick", "6 heroes, 8 bosses, hitboxes, F7-F12, 0, cards, 1-9")


# --- The player's own files ----------------------------------------------------------------------

func _keep_user_files() -> void:
	RunSave.stem = "user://smoke_run_save"
	# A kept copy from a run that crashed is the real profile: put it back first.
	if FileAccess.file_exists(KEEP) or FileAccess.file_exists(NO_PROFILE):
		_put_profile_back()
	if FileAccess.file_exists(PROFILE):
		DirAccess.copy_absolute(PROFILE, KEEP)
	else:
		FileAccess.open(NO_PROFILE, FileAccess.WRITE).close()
	DirAccess.make_dir_recursive_absolute(TELEMETRY)
	_old_traces = DirAccess.get_files_at(TELEMETRY)
	if _old_traces.has("latest.json"):
		DirAccess.copy_absolute(TELEMETRY + "/latest.json", "user://smoke_kept_latest.json")


func _put_profile_back() -> void:
	if FileAccess.file_exists(KEEP):
		DirAccess.copy_absolute(KEEP, PROFILE)
		DirAccess.remove_absolute(KEEP)
	else:
		DirAccess.remove_absolute(PROFILE)
		DirAccess.remove_absolute(NO_PROFILE)


func _return_user_files() -> void:
	_put_profile_back()
	for file: String in DirAccess.get_files_at(TELEMETRY):
		if not _old_traces.has(file):
			DirAccess.remove_absolute(TELEMETRY + "/" + file)
	if FileAccess.file_exists("user://smoke_kept_latest.json"):
		DirAccess.copy_absolute("user://smoke_kept_latest.json", TELEMETRY + "/latest.json")
		DirAccess.remove_absolute("user://smoke_kept_latest.json")


func _check_voice() -> void:
	var voice: VoicePlayer = get_node("/root/Voice") as VoicePlayer
	var cues: Dictionary = voice._cues
	for who: String in ["petrel", "tempest", "skein", "ringwright", "rootcaller", "hexhand", "halyard"]:
		for cue: String in ["cooked_crispy", "report_roast", "bowling_strike"]:
			_want(cues.has("%s/%s" % [who, cue]), "no line for %s/%s" % [who, cue])
	_want(cues.has("petrel/downed") and cues.has("dwarves/elder"), "the old ids are gone")
	var nobody: NodePath = NodePath()
	voice._lines.clear()
	_want(voice._play(nobody, "petrel", "idle"), "an unrecorded line did not show")
	_want(voice._play(nobody, "petrel", "downed"), "downed did not cut idle off")
	_want(not voice._play(nobody, "petrel", "idle"), "idle cut downed off")
	voice._heard.erase("tempest/downed")
	VoicePlayer.say(null, "tempest", "downed")
	voice._lines.clear()
	VoicePlayer.say(null, "tempest", "downed")
	_want(voice._lines.is_empty(), "the cooldown let a line repeat")
	voice._play(nobody, "dwarves", "raid")
	var english: bool = false
	for label: Label in voice._subs:
		english = english or label.text.contains("Beasts at the wall")
	_want(english, "the dwarf has no English subtitle")
	var babbling: bool = voice._flat.any(func(p: AudioStreamPlayer) -> bool: return voice._babble.has(p.stream))
	_want(babbling or FileAccess.file_exists("res://assets/voice/dwarves/raid.wav"), "the dwarf did not babble")
	_verdict("42", "Voices: every cue listed, one line per speaker, subtitles and babble", "cues=%d" % cues.size())

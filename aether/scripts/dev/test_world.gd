class_name TestWorld
extends CanvasLayer

## Grey movement test world (`npm run dev`): flat grid floor, ramps, poles and grey breakable props, no island props.
## Opens with a quick hero pick. Esc pauses and opens the card menu (switch hero mid-fight, spawn any enemy / boss).
## Keys 1-9 spawn set waves and bosses in play. Never writes the saved profile.

const SEED: int = 1337
const ARENA_HOME: Vector3 = Vector3(0.0, 0.25, 0.0)
const SKIES: Array[String] = ["golden", "fractured", "storm", "arcane", "cataclysm"]
const HOTKEY_WAVES: Array[Dictionary] = [
	{"n": 1, "name": "Riftling Rush", "members": [{"gimmick": GameTypes.EnemyGimmickType.STANDARD, "count": 6}]},
	{"n": 2, "name": "Bile Tick Brood", "members": [{"gimmick": GameTypes.EnemyGimmickType.BILE_TICK, "count": 4}]},
	{"n": 3, "name": "Harpy Flight", "members": [{"gimmick": GameTypes.EnemyGimmickType.HOOK_HARPY, "count": 4}]},
	{"n": 4, "name": "Sentinel Wall", "members": [{"gimmick": GameTypes.EnemyGimmickType.MIRROR_SENTINEL, "count": 3}]},
	{"n": 5, "name": "Siege Crew", "members": [{"gimmick": GameTypes.EnemyGimmickType.SIEGE_BREACHER, "count": 2}, {"gimmick": GameTypes.EnemyGimmickType.RIFT_LEECH_JUGGERNAUT, "count": 1}]},
	{"n": 6, "name": "Raider Horde", "members": [{"gimmick": GameTypes.EnemyGimmickType.STANDARD, "count": 4}, {"gimmick": GameTypes.EnemyGimmickType.BILE_TICK, "count": 2}, {"gimmick": GameTypes.EnemyGimmickType.HOOK_HARPY, "count": 2}]},
	{"n": 7, "name": "Ashen Colossus", "boss": &"ASHEN_COLOSSUS"},
	{"n": 8, "name": "Hive-Lord", "boss": &"HIVE_LORD"},
	{"n": 9, "name": "Rift-Archon", "boss": &"RIFT_ARCHON"},
]
const HELP: String = """TEST WORLD  ·  GREY MOVEMENT GROUND   (0 hides this)
WASD move · Space jump · Shift sprint/boost · Ctrl down (Petrel: smash) · Alt brake (not Petrel)
LMB / RMB / Q / E / X / F (Petrel: pulses, salvo tap or hold, Nova, Unibooster, Unibeam) · Esc pause + cards (switch hero, spawn anything)
1  Riftling Rush      2  Bile Tick Brood    3  Harpy Flight
4  Sentinel Wall      5  Siege Crew         6  Raider Horde
7  Ashen Colossus     8  Hive-Lord          9  Rift-Archon
F1-F6 heroes · SHIFT+F1-F8 all bosses · F7 raider pack · F12 clear
H hitboxes · F8 next Mark · F9 break seal (SHIFT+F9 phase)
F10 all refits + aether · F11 next sky"""

var _sky: int = 0
var _pack: int = 0
var _help: Label
var _panel: Node
var _start_open: bool = false
var _cards_open: bool = false
var _paused_by_menu: bool = false
var _god_mode: bool = false
var _dummy: EnemyBase
var _dummy_damage_total: float = 0.0
var _dummy_hit_count: int = 0
var _dummy_window_s: float = 0.0
var _dummy_last_hp: float = 0.0


func _ready() -> void:
	name = "TestWorld"
	layer = 20
	process_mode = Node.PROCESS_MODE_ALWAYS
	_help = Label.new()
	_help.name = "TestWorldHelp"
	_help.text = HELP
	_help.position = Vector2(24.0, 92.0)
	_help.add_theme_font_override("font", Fx.sign_font())
	_help.add_theme_font_size_override("font_size", 14)
	_help.add_theme_color_override("font_color", Color(0.93, 0.89, 0.8, 0.85))
	_help.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.7))
	_help.add_theme_constant_override("outline_size", 5)
	add_child(_help)
	_start.call_deferred()


func _exit_tree() -> void:
	if _paused_by_menu:
		var tree: SceneTree = get_tree()
		if tree != null and tree.paused:
			tree.paused = false


func _director() -> RunDirector:
	return get_tree().get_first_node_in_group("run_director") as RunDirector


func _net() -> NetManager:
	return get_tree().get_first_node_in_group("net_manager") as NetManager


func _world() -> WorldGenerator:
	return get_tree().get_first_node_in_group("world_generator") as WorldGenerator


func _lobby() -> LobbyController:
	return get_tree().get_first_node_in_group("lobby_controller") as LobbyController


func _hero() -> PetrelHero:
	var net: NetManager = _net()
	return net.get_local_hero() as PetrelHero if net != null else null


func _start() -> void:
	var director: RunDirector = _director()
	var world: WorldGenerator = _world()
	var lobby: LobbyController = _lobby()
	if director != null:
		director.set_sandbox(true)
		if not director.is_running():
			director.start_run()
	if lobby != null:
		lobby.set_sandbox_hidden(true)
	if world != null:
		world.generate_sandbox_flat()
	var main: Node = get_parent()
	if main != null and main.has_method("set_sandbox_active"):
		main.call("set_sandbox_active")
	var hero: PetrelHero = _hero()
	if hero != null:
		hero.set_origin_tier(GameTypes.OriginTier.OMEGA_SUIT)
		hero.recall_to(ARENA_HOME)
		hero.repair_full()
	_attach_panel()
	if _panel != null:
		_panel.call("refresh")
	if DisplayServer.get_name() != "headless":
		open_start_menu()


func _attach_panel() -> void:
	if _panel != null:
		return
	var path: String = "res://scripts/ui/test_world_panel.gd"
	if not ResourceLoader.exists(path):
		return
	var script: Script = load(path) as Script
	if script == null:
		return
	_panel = script.new() as Node
	if _panel == null:
		return
	_panel.name = "TestWorldPanel"
	add_child(_panel)
	if _panel.has_method("bind"):
		_panel.call("bind", self)


func _process(delta: float) -> void:
	if get_tree().paused:
		return
	var hero: PetrelHero = _hero()
	if hero == null:
		return
	if _god_mode and hero.get_hp() < hero.get_max_hp():
		hero.debug_set_hp(hero.get_max_hp())
	if is_instance_valid(_dummy) and _dummy.is_inside_tree():
		var cur_hp: float = _dummy.get_hp()
		if cur_hp < _dummy_last_hp:
			var dealt: float = _dummy_last_hp - cur_hp
			_dummy_damage_total += dealt
			_dummy_hit_count += 1
			_dummy_window_s = maxf(_dummy_window_s, 0.1)
			if cur_hp < _dummy.get_max_hp() * 0.25:
				_dummy.set_max_hp(_dummy.get_max_hp())
				cur_hp = _dummy.get_hp()
		if _dummy_hit_count > 0:
			_dummy_window_s += delta
		_dummy_last_hp = cur_hp


# --- Menus and pause -----------------------------------------------------------------------------

func is_start_menu_open() -> bool:
	return _start_open


func is_cards_menu_open() -> bool:
	return _cards_open


func open_start_menu() -> void:
	if _start_open:
		return
	_start_open = true
	_cards_open = false
	if _panel != null:
		_panel.call("open_start_menu", get_hero_index())
	_set_menu_pause(true)


func close_start_menu() -> void:
	if not _start_open:
		return
	_start_open = false
	if _panel != null:
		_panel.call("close_start_menu")
	_set_menu_pause(false)


func start_with_hero(index: int) -> void:
	var ok: bool = switch_hero(index)
	if not ok and _hero() == null:
		return
	_start_open = false
	_cards_open = false
	if _panel != null:
		_panel.call("close_start_menu")
	_set_menu_pause(false)
	var hero: PetrelHero = _hero()
	if hero != null:
		hero.repair_full()


func open_cards_menu() -> void:
	if _start_open or _cards_open:
		return
	_cards_open = true
	if _panel != null:
		_panel.call("open_cards")
	_set_menu_pause(true)


func close_cards_menu() -> void:
	if not _cards_open:
		return
	_cards_open = false
	if _panel != null:
		_panel.call("close_cards")
	_set_menu_pause(false)


func toggle_cards_menu() -> void:
	if _cards_open:
		close_cards_menu()
	else:
		open_cards_menu()


func _set_menu_pause(on: bool) -> void:
	_paused_by_menu = on
	var net: NetManager = _net()
	if on:
		if net != null and net.is_singleplayer_session():
			net.set_singleplayer_paused(true)
		else:
			get_tree().paused = true
	else:
		get_tree().paused = false
	_apply_input_gate()


func _apply_input_gate() -> void:
	var menu_open: bool = _start_open or _cards_open
	var hero: PetrelHero = _hero()
	if hero != null:
		hero.set_input_enabled(not menu_open)
	if DisplayServer.get_name() != "headless":
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE if menu_open else Input.MOUSE_MODE_CAPTURED


# --- Input ---------------------------------------------------------------------------------------

func _input(event: InputEvent) -> void:
	var key: InputEventKey = event as InputEventKey
	if key == null or not key.pressed or key.echo:
		return
	var code: int = key.keycode if key.keycode != 0 else key.physical_keycode
	if _start_open:
		if code >= KEY_1 and code <= KEY_1 + Roster.hero_count() - 1:
			start_with_hero(code - KEY_1)
		get_viewport().set_input_as_handled()
		return
	if code == KEY_ESCAPE or code == KEY_TAB:
		toggle_cards_menu()
		get_viewport().set_input_as_handled()
		return
	if code >= KEY_1 and code <= KEY_9:
		spawn_hotkey(code - KEY_1 + 1)
		get_viewport().set_input_as_handled()
		return
	if _cards_open:
		get_viewport().set_input_as_handled()
		return
	run_command(code, key.shift_pressed)
	if code == KEY_0 or (code >= KEY_F1 and code <= KEY_F12) or code == KEY_H:
		get_viewport().set_input_as_handled()


## Legacy function-key test controls (kept for the scripts and smoke check; the main play flow is 1-9 and Esc).
func run_command(key: int, shifted: bool = false) -> void:
	var hero: PetrelHero = _hero()
	if shifted and key >= KEY_F1 and key < KEY_F1 + Roster.boss_kits().size():
		_director().summon_boss(Roster.boss_kits()[key - KEY_F1].boss_id, _ahead(48.0))
		return
	match key:
		KEY_F1, KEY_F2, KEY_F3, KEY_F4, KEY_F5, KEY_F6:
			switch_hero(key - KEY_F1)
		KEY_H:
			BossBase.set_debug_hitboxes(not BossBase.debug_hitboxes)
		KEY_F7:
			spawn_enemy_pack(6)
		KEY_F8:
			if hero != null:
				hero.set_origin_tier((hero.get_origin_tier() + 1) % GameTypes.OriginTier.size())
		KEY_F9:
			var boss: BossBase = _director().get_boss()
			if boss != null and not boss.is_down():
				if shifted:
					boss.skip_phase()
				else:
					boss.break_next_plate()
		KEY_F10:
			if hero != null:
				for id: int in hero.get_kit().augment_pool:
					hero.grant_augment(id)
				_net().add_aether(1000)
				hero.repair_full()
		KEY_F11:
			_sky = (_sky + 1) % SKIES.size()
			var env: EnvironmentController = get_tree().get_first_node_in_group("environment_controller") as EnvironmentController
			if env != null:
				env.snap_to(SKIES[_sky])
		KEY_F12:
			clear_all_enemies()
		KEY_0:
			_help.visible = not _help.visible


# --- Waves, heroes, spawns -----------------------------------------------------------------------

func get_hotkey_labels() -> Array[String]:
	var out: Array[String] = []
	for entry: Dictionary in HOTKEY_WAVES:
		out.append("%d · %s" % [int(entry["n"]), str(entry["name"])])
	return out


func spawn_hotkey(n: int) -> void:
	var director: RunDirector = _director()
	if director == null:
		return
	var idx: int = clampi(n - 1, 0, HOTKEY_WAVES.size() - 1)
	var entry: Dictionary = HOTKEY_WAVES[idx]
	if entry.has("boss"):
		director.summon_boss(entry["boss"] as StringName, _ahead(38.0))
		return
	var center: Vector3 = _ahead(22.0)
	var members: Array = entry["members"] as Array
	var total: int = 0
	for raw: Variant in members:
		total += int((raw as Dictionary).get("count", 1))
	var spawned: int = 0
	for raw: Variant in members:
		var member: Dictionary = raw as Dictionary
		var gimmick: int = int(member.get("gimmick", GameTypes.EnemyGimmickType.STANDARD))
		var count: int = int(member.get("count", 1))
		var biome: int = _biome_for(gimmick)
		for k: int in count:
			var ang: float = (float(spawned) / maxf(1.0, float(total))) * TAU
			var radius: float = 4.2 + 1.4 * float((spawned + k) % 2)
			var at: Vector3 = center + Vector3(cos(ang) * radius, 0.0, sin(ang) * radius)
			director.spawn_enemy(at, biome, gimmick)
			spawned += 1


func _biome_for(gimmick: int) -> int:
	for entry: Dictionary in SandboxMode.ENEMY_CATALOG:
		if int(entry["gimmick"]) == gimmick:
			return int(entry["biome"])
	return GameTypes.BiomeType.SUNLIT_WILDS


func switch_hero(index: int) -> bool:
	var net: NetManager = _net()
	if net == null:
		return false
	var ok: bool = net.sandbox_switch_hero(index)
	if ok:
		_apply_input_gate()
		if _panel != null:
			_panel.call("refresh")
	return ok


func get_hero_index() -> int:
	var net: NetManager = _net()
	return net.get_hero_pick(net.get_local_peer_id()) if net != null else 0


func _ahead(metres: float) -> Vector3:
	var hero: PetrelHero = _hero()
	if hero == null:
		return Vector3(0.0, 0.25, -metres)
	var aim: Vector3 = hero.get_aim_direction() * Vector3(1.0, 0.0, 1.0)
	var dir: Vector3 = aim.normalized() if aim.length() > 0.05 else Vector3(sin(hero.get_facing()), 0.0, cos(hero.get_facing()))
	var at: Vector3 = hero.global_position + dir * metres
	at.y = 0.25
	return at


func spawn_enemy_type(gimmick: int, count: int = 1) -> Array[EnemyBase]:
	var director: RunDirector = _director()
	var spawned: Array[EnemyBase] = []
	if director == null:
		return spawned
	var clamped: int = clampi(gimmick, 0, EnemyBase.STATS.size() - 1)
	var biome: int = _biome_for(clamped)
	var center: Vector3 = _ahead(float(GritConfig.num("tweak_world.spawn_distance_m", 16.0)))
	var total: int = maxi(1, count)
	for i: int in total:
		var offset: Vector3 = Vector3.ZERO
		if total > 1:
			var ang: float = (float(i) / float(total)) * TAU
			offset = Vector3(cos(ang) * 3.8, 0.0, sin(ang) * 3.8)
		var enemy: EnemyBase = director.spawn_enemy(center + offset, biome, clamped)
		if enemy != null:
			spawned.append(enemy)
	_refresh_panel()
	return spawned


func spawn_small_enemy() -> EnemyBase:
	var list: Array[EnemyBase] = spawn_enemy_type(GameTypes.EnemyGimmickType.STANDARD, 1)
	return list[0] if not list.is_empty() else null


func spawn_enemy_pack(count: int = 0) -> Array[EnemyBase]:
	var director: RunDirector = _director()
	var spawned: Array[EnemyBase] = []
	if director == null:
		return spawned
	var total: int = count if count > 0 else int(GritConfig.num("tweak_world.pack_size", 4.0))
	_pack += 1
	var center: Vector3 = _ahead(float(GritConfig.num("tweak_world.spawn_distance_m", 16.0)) + 4.0)
	for i: int in total:
		var ang: float = (float(i) / maxf(1.0, float(total))) * TAU
		var offset: Vector3 = Vector3(cos(ang) * 4.5, 0.0, sin(ang) * 4.5)
		var kind: int = GameTypes.EnemyGimmickType.STANDARD if i > 0 else GameTypes.EnemyGimmickType.values()[_pack % GameTypes.EnemyGimmickType.size()]
		var foe: EnemyBase = director.spawn_enemy(center + offset, 1 + (_pack % 4), kind)
		if foe != null:
			spawned.append(foe)
	_refresh_panel()
	return spawned


func spawn_boss(boss_id: StringName = &"ASHEN_COLOSSUS") -> BossBase:
	var director: RunDirector = _director()
	if director == null:
		return null
	var boss: BossBase = director.summon_boss(boss_id, _ahead(38.0))
	_refresh_panel()
	return boss


func spawn_training_dummy() -> EnemyBase:
	var director: RunDirector = _director()
	if director == null:
		return null
	if is_instance_valid(_dummy):
		_dummy.queue_free()
	_dummy = director.spawn_enemy(_ahead(14.0), GameTypes.BiomeType.SUNLIT_WILDS, GameTypes.EnemyGimmickType.STANDARD)
	if _dummy != null:
		_dummy.set_max_hp(maxf(1000.0, GritConfig.num("tweak_world.dummy_hp", 50000.0)))
		_dummy.set_modifiers(0.0, 0.0, 0.0)
		_dummy_last_hp = _dummy.get_hp()
		_dummy_damage_total = 0.0
		_dummy_hit_count = 0
		_dummy_window_s = 0.0
	_refresh_panel()
	return _dummy


func get_dummy_stats() -> Dictionary:
	var dps: float = _dummy_damage_total / maxf(0.5, _dummy_window_s) if _dummy_hit_count > 0 else 0.0
	return {"hits": _dummy_hit_count, "total": _dummy_damage_total, "dps": dps}


func clear_all_enemies() -> void:
	var director: RunDirector = _director()
	if director != null:
		director.clear_enemies()
	for node: Node in get_tree().get_nodes_in_group("boss"):
		if is_instance_valid(node):
			node.queue_free()
	if is_instance_valid(_dummy):
		_dummy.queue_free()
		_dummy = null
	_refresh_panel()


func reset_position() -> void:
	var hero: PetrelHero = _hero()
	if hero == null:
		return
	hero.recall_to(ARENA_HOME)
	hero.repair_full()
	CookedLedger.clean(hero.get_peer_id())
	_refresh_panel()


func reset_cooldowns() -> void:
	var hero: PetrelHero = _hero()
	if hero == null:
		return
	var combat: HeroCombat = hero.get_combat()
	if combat != null:
		combat.energy = combat.energy_cap()
		combat.heat = 0.0
		for k: String in combat.cooldowns.keys():
			combat.cooldowns[k] = 0.0
		combat.set("_missile_cd", 0.0)
		combat.set("_ult_cd", 0.0)


func grant_all_augments() -> void:
	var hero: PetrelHero = _hero()
	if hero == null:
		return
	for id: int in hero.get_kit().augment_pool:
		hero.grant_augment(id)
	hero.repair_full()
	_refresh_panel()


func get_mark_level() -> int:
	var hero: PetrelHero = _hero()
	return hero.get_origin_tier() if hero != null else 0


func set_mark_level(tier: int) -> void:
	var hero: PetrelHero = _hero()
	if hero == null:
		return
	hero.set_origin_tier(clampi(tier, 0, GameTypes.OriginTier.size() - 1))
	hero.repair_full()
	_refresh_panel()


func set_god_mode(enabled: bool) -> void:
	_god_mode = enabled
	if enabled:
		var hero: PetrelHero = _hero()
		if hero != null:
			hero.repair_full()
	_refresh_panel()


func is_god_mode() -> bool:
	return _god_mode


func get_live_counts() -> Dictionary:
	return {
		"enemies": get_tree().get_nodes_in_group("enemies").size(),
		"bosses": get_tree().get_nodes_in_group("boss").size(),
	}


func _refresh_panel() -> void:
	if _panel != null:
		_panel.call("refresh")

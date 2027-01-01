class_name SandboxMode
extends Node

## Tweak World (flat-plane testing & tuning arena, `npm run sandbox` / `--sandbox` or from Home hub).
## Clean grid floor with solid terrain collision (layer 1, y = 0) so ground slams, shockwaves and rock lifts work,
## instant hero switching without losing position, visual spawn cards for every enemy type and all 8 bosses,
## Mark / auto-level / augments, training dummy DPS, live grit.json hot-reload, sky cycle, and Return to Home.
## No saves, no clock, no stability drain.

signal sandbox_state_changed

const AUTO_LEVEL_INTERVAL_S: float = 10.0
const HOT_RELOAD_POLL_S: float = 0.5
const ARENA_HOME: Vector3 = Vector3(0.0, 0.25, 0.0)

const ENEMY_CATALOG: Array[Dictionary] = [
	{"gimmick": GameTypes.EnemyGimmickType.STANDARD, "name": "Riftling", "tag": "Melee", "icon": "stat_damage", "biome": GameTypes.BiomeType.SUNLIT_WILDS, "color": "#c88636"},
	{"gimmick": GameTypes.EnemyGimmickType.BILE_TICK, "name": "Bile Tick", "tag": "Exploder", "icon": "stat_aoe", "biome": GameTypes.BiomeType.BASALT_CANYONS, "color": "#8cb84a"},
	{"gimmick": GameTypes.EnemyGimmickType.HOOK_HARPY, "name": "Hook Harpy", "tag": "Harpoon", "icon": "stat_mobility", "biome": GameTypes.BiomeType.CRYSTAL_HIGHLANDS, "color": "#58a6c8"},
	{"gimmick": GameTypes.EnemyGimmickType.MIRROR_SENTINEL, "name": "Sentinel", "tag": "Shield", "icon": "ui_shield", "biome": GameTypes.BiomeType.CRYSTAL_HIGHLANDS, "color": "#7b9eb8"},
	{"gimmick": GameTypes.EnemyGimmickType.RIFT_LEECH_JUGGERNAUT, "name": "Rift Leech", "tag": "Heavy", "icon": "stat_toughness", "biome": GameTypes.BiomeType.ASH_RIFT, "color": "#b8503c"},
	{"gimmick": GameTypes.EnemyGimmickType.SIEGE_BREACHER, "name": "Breacher", "tag": "Siege", "icon": "ui_skull", "biome": GameTypes.BiomeType.BASALT_CANYONS, "color": "#c86832"},
	{"gimmick": GameTypes.EnemyGimmickType.VOID_HUNTER, "name": "Void Hunter", "tag": "Stalker", "icon": "map_poi", "biome": GameTypes.BiomeType.ASH_RIFT, "color": "#a85ec8"},
]

var _auto_level: bool = false
var _auto_level_clock: float = 0.0
var _hot_reload_clock: float = 0.0
var _difficulty_mult: float = 1.0
var _god_mode: bool = false
var _damage_numbers: bool = true
var _sky_idx: int = 0
var _pack_counter: int = 0
var _panel: Node
var _dummy: EnemyBase
var _dummy_damage_total: float = 0.0
var _dummy_hit_count: int = 0
var _dummy_window_s: float = 0.0
var _dummy_last_hp: float = 0.0


func _ready() -> void:
	name = "SandboxMode"
	add_to_group("sandbox_mode")
	_difficulty_mult = GritConfig.num("tweak_world.default_difficulty", 1.0)
	_boot.call_deferred()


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


func _boot() -> void:
	var director: RunDirector = _director()
	var world: WorldGenerator = _world()
	var lobby: LobbyController = _lobby()
	if director != null:
		director.set_sandbox(true)
	if lobby != null:
		lobby.set_sandbox_hidden(true)
	if world != null:
		world.generate_sandbox_flat()
	var main: Node = get_parent()
	if main != null and main.has_method("set_sandbox_active"):
		main.call("set_sandbox_active")
	var hero: PetrelHero = _hero()
	if hero != null:
		hero.set_origin_tier(GameTypes.OriginTier.MK2_AERIAL)
		hero.recall_to(ARENA_HOME)
		hero.repair_full()
	_attach_panel()
	sandbox_state_changed.emit()


func _attach_panel() -> void:
	if NetManager.is_dedicated() or DisplayServer.get_name() == "headless":
		return
	var panel_path: String = "res://scripts/ui/sandbox_panel.gd"
	if not ResourceLoader.exists(panel_path):
		return
	var script: Script = load(panel_path) as Script
	if script != null:
		_panel = script.new() as Node
		if _panel != null:
			_panel.name = "SandboxPanel"
			add_child(_panel)
			if _panel.has_method("bind"):
				_panel.call("bind", self)


func get_panel() -> Node:
	return _panel


func set_skein_readout(on: bool) -> void:
	var old: Node = get_node_or_null("SkeinOverlay")
	if on and old == null:
		add_child(SkeinOverlay.new())
	elif not on and old != null:
		old.free()


func _process(delta: float) -> void:
	_hot_reload_clock += delta
	if _hot_reload_clock >= HOT_RELOAD_POLL_S:
		_hot_reload_clock = 0.0
		if GritConfig.poll_hot_reload():
			sandbox_state_changed.emit()
	var hero: PetrelHero = _hero()
	if hero == null:
		return
	if _god_mode and hero.get_hp() < hero.get_max_hp():
		hero.debug_set_hp(hero.get_max_hp())
	if _auto_level:
		_auto_level_clock += delta
		if _auto_level_clock >= AUTO_LEVEL_INTERVAL_S:
			_auto_level_clock = 0.0
			var next_tier: int = (hero.get_origin_tier() + 1) % GameTypes.OriginTier.size()
			set_mark_level(next_tier)
	if is_instance_valid(_dummy) and _dummy.is_inside_tree():
		var cur_hp: float = _dummy.get_hp()
		if cur_hp < _dummy_last_hp:
			var dealt: float = _dummy_last_hp - cur_hp
			_dummy_damage_total += dealt
			_dummy_hit_count += 1
			_dummy_window_s = maxf(_dummy_window_s, 0.1)
			if _damage_numbers and DisplayServer.get_name() != "headless":
				ComicWords.pop("%d" % roundi(dealt), _dummy.global_position + Vector3(randf_range(-0.6, 0.6), 2.3, randf_range(-0.6, 0.6)), Color(0.95, 0.82, 0.42), 1.0)
			# Auto-refill dummy so it never dies during DPS feel testing.
			if cur_hp < _dummy.get_max_hp() * 0.25:
				_dummy.set_max_hp(_dummy.get_max_hp())
				cur_hp = _dummy.get_hp()
		if _dummy_hit_count > 0:
			_dummy_window_s += delta
		_dummy_last_hp = cur_hp


# --- Catalogs ------------------------------------------------------------------------------------

func get_enemy_catalog() -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	for entry: Dictionary in ENEMY_CATALOG:
		out.append(entry.duplicate(true))
	return out


func get_boss_catalog() -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	for kit: BossKitResource in Roster.boss_kits():
		out.append({
			"boss_id": kit.boss_id,
			"name": kit.display_name,
			"color": kit.glow_color,
			"is_finale": kit.boss_id == &"ASHEN_COLOSSUS",
		})
	return out


# --- Public API (used by SandboxPanel and tests) -------------------------------------------------

func switch_hero(index: int) -> bool:
	var net: NetManager = _net()
	if net == null:
		return false
	var ok: bool = net.sandbox_switch_hero(index)
	if ok:
		sandbox_state_changed.emit()
	return ok


func get_hero_index() -> int:
	var net: NetManager = _net()
	return net.get_hero_pick(net.get_local_peer_id()) if net != null else 0


func set_mark_level(tier: int) -> void:
	var hero: PetrelHero = _hero()
	if hero == null:
		return
	var clamped: int = clampi(tier, 0, GameTypes.OriginTier.size() - 1)
	hero.set_origin_tier(clamped)
	hero.repair_full()
	sandbox_state_changed.emit()


func get_mark_level() -> int:
	var hero: PetrelHero = _hero()
	return hero.get_origin_tier() if hero != null else 0


func set_auto_level(enabled: bool) -> void:
	_auto_level = enabled
	_auto_level_clock = 0.0
	sandbox_state_changed.emit()


func is_auto_level() -> bool:
	return _auto_level


func set_difficulty_mult(mult: float) -> void:
	_difficulty_mult = clampf(mult, 0.25, 3.0)
	sandbox_state_changed.emit()


func get_difficulty_mult() -> float:
	return _difficulty_mult


func set_god_mode(enabled: bool) -> void:
	_god_mode = enabled
	if enabled:
		var hero: PetrelHero = _hero()
		if hero != null:
			hero.repair_full()
	sandbox_state_changed.emit()


func is_god_mode() -> bool:
	return _god_mode


func _ahead(metres: float) -> Vector3:
	var hero: PetrelHero = _hero()
	if hero == null:
		return Vector3(0.0, 0.2, -metres)
	var aim: Vector3 = hero.get_aim_direction() * Vector3(1.0, 0.0, 1.0)
	var dir: Vector3 = aim.normalized() if aim.length() > 0.05 else Vector3(sin(hero.get_facing()), 0.0, cos(hero.get_facing()))
	var at: Vector3 = hero.global_position + dir * metres
	var world: WorldGenerator = _world()
	at.y = (world.get_terrain_height_at(at) if world != null else 0.0) + 0.35
	return at


func _apply_enemy_difficulty(enemy: EnemyBase) -> void:
	if enemy == null:
		return
	if not is_equal_approx(_difficulty_mult, 1.0):
		enemy.set_max_hp(enemy.get_max_hp() * _difficulty_mult)
		enemy.set_modifiers(_difficulty_mult, 1.0, 1.0)


func spawn_enemy_type(gimmick: int, count: int = 1) -> Array[EnemyBase]:
	var director: RunDirector = _director()
	var spawned: Array[EnemyBase] = []
	if director == null:
		return spawned
	var clamped: int = clampi(gimmick, 0, EnemyBase.STATS.size() - 1)
	var biome: int = GameTypes.BiomeType.SUNLIT_WILDS
	for entry: Dictionary in ENEMY_CATALOG:
		if int(entry["gimmick"]) == clamped:
			biome = int(entry["biome"])
			break
	var dist: float = GritConfig.num("tweak_world.spawn_distance_m", 16.0)
	var center: Vector3 = _ahead(dist)
	var total: int = maxi(1, count)
	for i: int in total:
		var offset: Vector3 = Vector3.ZERO
		if total > 1:
			var ang: float = (float(i) / float(total)) * TAU
			offset = Vector3(cos(ang) * 3.8, 0.0, sin(ang) * 3.8)
		var enemy: EnemyBase = director.spawn_enemy(center + offset, biome, clamped)
		if enemy != null:
			_apply_enemy_difficulty(enemy)
			spawned.append(enemy)
	sandbox_state_changed.emit()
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
	_pack_counter += 1
	var center: Vector3 = _ahead(GritConfig.num("tweak_world.spawn_distance_m", 16.0) + 4.0)
	for i: int in total:
		var ang: float = (float(i) / maxf(1.0, float(total))) * TAU
		var offset: Vector3 = Vector3(cos(ang) * 4.5, 0.0, sin(ang) * 4.5)
		var kind: int = GameTypes.EnemyGimmickType.STANDARD if i > 0 else GameTypes.EnemyGimmickType.values()[_pack_counter % GameTypes.EnemyGimmickType.size()]
		var foe: EnemyBase = director.spawn_enemy(center + offset, 1 + (_pack_counter % 4), kind)
		if foe != null:
			_apply_enemy_difficulty(foe)
			spawned.append(foe)
	sandbox_state_changed.emit()
	return spawned


func spawn_boss(boss_id: StringName = &"ASHEN_COLOSSUS") -> BossBase:
	var director: RunDirector = _director()
	if director == null:
		return null
	var boss: BossBase = director.summon_boss(boss_id, _ahead(42.0))
	if boss != null and not is_equal_approx(_difficulty_mult, 1.0) and boss.has_method("scale_sandbox_hp"):
		boss.call("scale_sandbox_hp", _difficulty_mult)
	sandbox_state_changed.emit()
	return boss


func clear_all_enemies() -> void:
	var director: RunDirector = _director()
	if director != null:
		director.clear_enemies()
	for node: Node in get_tree().get_nodes_in_group("boss"):
		if is_instance_valid(node):
			node.queue_free()
	sandbox_state_changed.emit()


func reset_position() -> void:
	var hero: PetrelHero = _hero()
	if hero == null:
		return
	hero.recall_to(ARENA_HOME)
	hero.repair_full()
	CookedLedger.clean(hero.get_peer_id())
	sandbox_state_changed.emit()


func grant_all_augments() -> void:
	var hero: PetrelHero = _hero()
	if hero == null:
		return
	for id: int in hero.get_kit().augment_pool:
		hero.grant_augment(id)
	hero.repair_full()
	sandbox_state_changed.emit()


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
	sandbox_state_changed.emit()
	return _dummy


func get_dummy_stats() -> Dictionary:
	var dps: float = _dummy_damage_total / maxf(0.5, _dummy_window_s) if _dummy_hit_count > 0 else 0.0
	return {"hits": _dummy_hit_count, "total": _dummy_damage_total, "dps": dps}


func set_damage_numbers(enabled: bool) -> void:
	_damage_numbers = enabled
	sandbox_state_changed.emit()


func is_damage_numbers() -> bool:
	return _damage_numbers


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
	sandbox_state_changed.emit()


func cycle_sky() -> void:
	var skies: Array[String] = ["golden", "fractured", "storm", "arcane", "cataclysm"]
	_sky_idx = (_sky_idx + 1) % skies.size()
	var env: EnvironmentController = get_tree().get_first_node_in_group("environment_controller") as EnvironmentController
	if env != null:
		env.snap_to(skies[_sky_idx])
	sandbox_state_changed.emit()


func reload_tunables() -> bool:
	var ok: bool = GritConfig.reload_data()
	sandbox_state_changed.emit()
	return ok


func return_to_home() -> void:
	Main.return_to_home(get_tree())


func get_live_counts() -> Dictionary:
	return {
		"enemies": get_tree().get_nodes_in_group("enemies").size(),
		"bosses": get_tree().get_nodes_in_group("boss").size(),
	}

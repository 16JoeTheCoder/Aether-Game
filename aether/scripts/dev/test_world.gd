class_name TestWorld
extends CanvasLayer

## Single-player test world (`npm run dev`): the real game with the clock stopped and every hero, titan and
## creature on a function key. It never writes the saved profile.

const SEED: int = 1337
const SKIES: Array[String] = ["golden", "fractured", "storm", "arcane", "cataclysm"]
const HELP: String = """TEST WORLD   (0 hides this)
F1-F6  Petrel, Tempest, Skein, Ringwright, Rootcaller, Hexhand
SHIFT+F1-F8  Colossus, Hive-Lord, Archon, Chieftain,
             Imp Captain, Aegis, Dino Tyrant, Mech Overlord
F7  Raider pack      F8  Next suit Mark
H   Hitboxes on or off
F9  Break a boss seal   SHIFT+F9  Next boss phase
F10 All refits, full tank, +1000 aether
F11 Next sky         F12 Clear enemies"""

var _sky: int = 0
var _pack: int = 0
var _help: Label


func _ready() -> void:
	name = "TestWorld"
	layer = 20
	_help = Label.new()
	_help.text = HELP
	_help.position = Vector2(56, 230)
	_help.add_theme_font_override("font", Fx.sign_font())
	_help.add_theme_font_size_override("font_size", 15)
	_help.add_theme_color_override("font_color", Color(0.93, 0.89, 0.8, 0.85))
	_help.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.7))
	_help.add_theme_constant_override("outline_size", 5)
	add_child(_help)
	_start.call_deferred()


func _director() -> RunDirector:
	return get_tree().get_first_node_in_group("run_director") as RunDirector


func _net() -> NetManager:
	return get_tree().get_first_node_in_group("net_manager") as NetManager


func _hero() -> PetrelHero:
	return _net().get_local_hero() as PetrelHero


func _world() -> WorldGenerator:
	return get_tree().get_first_node_in_group("world_generator") as WorldGenerator


func _start() -> void:
	_director().set_sandbox(true)
	var none: Array[int] = []
	GameEvents.world_seed_ready.emit(SEED, none)
	var world: WorldGenerator = _world()
	var wait_frames: int = 0
	while is_inside_tree() and (world == null or not world.is_generated()) and wait_frames < 180:
		await get_tree().process_frame
		world = _world()
		wait_frames += 1
	if not is_inside_tree():
		return
	var hero: PetrelHero = _hero()
	if hero == null:
		return
	var spots: Array[Vector3] = world.get_spawn_points(GameTypes.BiomeType.SUNLIT_WILDS, 1) if world != null else [] as Array[Vector3]
	var at: Vector3 = spots[0] if not spots.is_empty() else Vector3(0.0, world.get_terrain_height_at(Vector3.ZERO) if world != null else 0.0, 20.0)
	hero.recall_to(at + Vector3.UP)
	hero.set_origin_tier(GameTypes.OriginTier.OMEGA_SUIT)


## A spot on the ground, `metres` in front of the player.
func _ahead(metres: float) -> Vector3:
	var hero: PetrelHero = _hero()
	var aim: Vector3 = hero.get_aim_direction() * Vector3(1, 0, 1)
	var at: Vector3 = hero.global_position + (aim.normalized() if aim.length() > 0.05 else Vector3.BACK) * metres
	at.y = _world().get_terrain_height_at(at) + 0.5
	return at


func _unhandled_key_input(event: InputEvent) -> void:
	var key: InputEventKey = event as InputEventKey
	if key != null and key.pressed and not key.echo:
		run_command(key.keycode, key.shift_pressed)


func run_command(key: int, shifted: bool = false) -> void:
	var hero: PetrelHero = _hero()
	if shifted and key >= KEY_F1 and key < KEY_F1 + Roster.boss_kits().size():
		_director().summon_boss(Roster.boss_kits()[key - KEY_F1].boss_id, _ahead(60.0))
		return
	match key:
		KEY_F1, KEY_F2, KEY_F3, KEY_F4, KEY_F5, KEY_F6:
			var tier: int = hero.get_origin_tier()
			_net().rpc("_rpc_hero_pick", key - KEY_F1)
			await get_tree().create_timer(0.2).timeout
			_hero().set_origin_tier(tier)
		KEY_H:
			BossBase.set_debug_hitboxes(not BossBase.debug_hitboxes)
		KEY_F7:
			_pack += 1
			for i: int in 6:
				var kind: int = GameTypes.EnemyGimmickType.values()[(_pack + i) % GameTypes.EnemyGimmickType.size()] if i < 2 else GameTypes.EnemyGimmickType.STANDARD
				_director().spawn_enemy(_ahead(16.0) + Vector3(i % 3 * 3.0 - 3.0, 0, i / 3 * 3.0), 1 + _pack % 4, kind)
		KEY_F8:
			hero.set_origin_tier((hero.get_origin_tier() + 1) % GameTypes.OriginTier.size())
		KEY_F9:
			var boss: BossBase = _director().get_boss()
			if boss != null and not boss.is_down():
				if shifted:
					boss.skip_phase()
				else:
					boss.break_next_plate()
		KEY_F10:
			for id: int in hero.get_kit().augment_pool:
				hero.grant_augment(id)
			_net().add_aether(1000)
			hero.repair_full()
		KEY_F11:
			_sky = (_sky + 1) % SKIES.size()
			(get_tree().get_first_node_in_group("environment_controller") as EnvironmentController).snap_to(SKIES[_sky])
		KEY_F12:
			_director().clear_enemies()
		KEY_0:
			_help.visible = not _help.visible

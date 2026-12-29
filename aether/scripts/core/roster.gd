class_name Roster
extends RefCounted

## The two lists a new character has to join. Order is the id used on the network: append, never reorder.

const HERO_KITS: Array[String] = [
	"res://data/heroes/petrel_kit.tres",
	"res://data/heroes/storm_breaker_kit.tres",
	"res://data/heroes/web_slinger_kit.tres",
	"res://data/heroes/ringwright_kit.tres",
	"res://data/heroes/rootcaller_kit.tres",
	"res://data/heroes/hexhand_kit.tres",
]
const BOSS_KITS: Array[String] = [
	"res://data/bosses/ashen_colossus_kit.tres",
	"res://data/bosses/hive_lord_kit.tres",
	"res://data/bosses/rift_archon_kit.tres",
	"res://data/bosses/siege_chieftain_kit.tres",
	"res://data/bosses/imp_swarm_captain_kit.tres",
	"res://data/bosses/aegis_titan_kit.tres",
	"res://data/bosses/dino_tyrant_kit.tres",
	"res://data/bosses/mech_overlord_kit.tres",
]
const CORE_BOSS_IDS: Array[StringName] = [&"HIVE_LORD", &"RIFT_ARCHON", &"ASHEN_COLOSSUS"]


static func is_core_boss(id: StringName) -> bool:
	return CORE_BOSS_IDS.has(id)


static func hero_count() -> int:
	return HERO_KITS.size()


static func hero_kit(index: int) -> HeroKitResource:
	return HeroKitResource.load_kit(HERO_KITS[clampi(index, 0, HERO_KITS.size() - 1)])


## Scene of a hero, or Petrel's when that hero has not been built yet.
static func hero_scene(index: int) -> PackedScene:
	var path: String = hero_kit(index).hero_scene_path
	return load(path if ResourceLoader.exists(path) else hero_kit(0).hero_scene_path) as PackedScene


static func is_hero_ready(index: int) -> bool:
	return index >= 0 and index < HERO_KITS.size() and ResourceLoader.exists(hero_kit(index).hero_scene_path)


## Kits whose scene exists. Unfinished bosses never enter the bounty draw.
static func boss_kits() -> Array[BossKitResource]:
	var out: Array[BossKitResource] = []
	for path: String in BOSS_KITS:
		if ResourceLoader.exists(path):
			var kit: BossKitResource = load(path) as BossKitResource
			if kit != null and ResourceLoader.exists(kit.boss_scene_path):
				out.append(kit)
	return out


static func boss_index(id: StringName) -> int:
	var kits: Array[BossKitResource] = boss_kits()
	for i: int in kits.size():
		if kits[i].boss_id == id:
			return i
	return 0

class_name ProfileStore
extends RefCounted

## Persistent player profile (badges, cosmetics, stats, last run) as JSON in user://.

const SCHEMA: int = 3
const REEL_LIMIT: int = 20
const LEGACY_IGNORED_KEYS: Array[String] = [
	"keybinds", "remaps", "input_map", "controls", "settings", "legacy_controls",
	"weapon_slot_1", "weapon_slot_2", "weapon_slot_3", "ability_q", "ability_e", "refresh_r", "stance_z",
]

var unlocked_badges: Array[int] = []
var unlocked_cosmetics: Array[int] = [0]
var active_cosmetic: int = 0
var active_hero: int = 0
var unlocked_heroes: Array[int] = [0]
var player_token: String = ""
var player_name: String = ""
var lifetime_stats: Dictionary = {}
var black_box_reel: Array[Dictionary] = []
var last_wall_of_shame: Dictionary = {}
var last_telemetry_trace: Dictionary = {}
var profile_path_override: String = ""
var last_loaded_schema: int = SCHEMA
var migrated_legacy_keys: Array[String] = []


func get_profile_path() -> String:
	return profile_path_override if not profile_path_override.is_empty() else "user://iron_aether_profile.json"


func reset_for_tests() -> void:
	unlocked_badges = []
	unlocked_cosmetics = [0]
	active_cosmetic = 0
	active_hero = 0
	unlocked_heroes = [0]
	player_token = ""
	player_name = ""
	lifetime_stats = {}
	black_box_reel = []
	last_wall_of_shame = {}
	last_telemetry_trace = {}
	last_loaded_schema = SCHEMA
	migrated_legacy_keys = []


func load_profile() -> void:
	reset_for_tests()
	if not FileAccess.file_exists(get_profile_path()):
		return
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(get_profile_path()))
	if not (parsed is Dictionary):
		push_warning("Profile file is unreadable; starting with defaults.")
		return
	var d: Dictionary = parsed as Dictionary
	last_loaded_schema = int(d.get("schema_version", 1))
	for legacy_key: String in LEGACY_IGNORED_KEYS:
		if d.has(legacy_key):
			migrated_legacy_keys.append(legacy_key)
	var badges_raw: Variant = d.get("unlocked_badges", [])
	if badges_raw is Array:
		for id: Variant in (badges_raw as Array):
			var bid: int = int(id)
			if not unlocked_badges.has(bid):
				unlocked_badges.append(bid)
	var cos_raw: Variant = d.get("unlocked_cosmetics", [])
	if cos_raw is Array:
		for id: Variant in (cos_raw as Array):
			var cid: int = int(id)
			if not unlocked_cosmetics.has(cid):
				unlocked_cosmetics.append(cid)
	active_cosmetic = maxi(0, int(d.get("active_cosmetic", 0)))
	var max_hero: int = maxi(0, Roster.hero_count() - 1)
	active_hero = clampi(int(d.get("active_hero", 0)), 0, max_hero)
	var heroes_raw: Variant = d.get("unlocked_heroes", [])
	if heroes_raw is Array:
		for id: Variant in (heroes_raw as Array):
			var hid: int = clampi(int(id), 0, max_hero)
			if not unlocked_heroes.has(hid):
				unlocked_heroes.append(hid)
	player_token = str(d.get("player_token", ""))
	player_name = str(d.get("player_name", "")).strip_edges().left(20)
	var stats_raw: Variant = d.get("lifetime_stats", {})
	lifetime_stats = (stats_raw as Dictionary).duplicate(true) if stats_raw is Dictionary else {}
	var reel_raw: Variant = d.get("black_box_reel", [])
	if reel_raw is Array:
		for item: Variant in (reel_raw as Array):
			if item is Dictionary:
				black_box_reel.append((item as Dictionary).duplicate(true))
	var wall_raw: Variant = d.get("last_wall_of_shame", {})
	last_wall_of_shame = (wall_raw as Dictionary).duplicate(true) if wall_raw is Dictionary else {}
	var trace_raw: Variant = d.get("last_telemetry_trace", {})
	last_telemetry_trace = (trace_raw as Dictionary).duplicate(true) if trace_raw is Dictionary else {}


## Written to a temp file first, so a crash mid-write cannot corrupt the profile.
func save() -> void:
	var temp: String = get_profile_path() + ".tmp"
	var file: FileAccess = FileAccess.open(temp, FileAccess.WRITE)
	if file == null:
		push_warning("Could not save the profile: %s" % error_string(FileAccess.get_open_error()))
		return
	file.store_string(JSON.stringify({
		"schema_version": SCHEMA,
		"unlocked_badges": unlocked_badges,
		"unlocked_cosmetics": unlocked_cosmetics,
		"active_cosmetic": active_cosmetic,
		"active_hero": active_hero,
		"unlocked_heroes": unlocked_heroes,
		"player_token": player_token,
		"player_name": player_name,
		"lifetime_stats": lifetime_stats,
		"black_box_reel": black_box_reel,
		"last_wall_of_shame": last_wall_of_shame,
		"last_telemetry_trace": last_telemetry_trace,
	}, "\t"))
	file.close()
	DirAccess.rename_absolute(temp, get_profile_path())


func unlock_badge(badge_id: int) -> void:
	if not unlocked_badges.has(badge_id):
		unlocked_badges.append(badge_id)
		save()


func has_badge(badge_id: int) -> bool:
	return unlocked_badges.has(badge_id)


func get_unlocked_badges() -> Array[int]:
	return unlocked_badges


func unlock_cosmetic(preset_id: int) -> void:
	if not unlocked_cosmetics.has(preset_id):
		unlocked_cosmetics.append(preset_id)
		save()


## Returns true the first time a hero is unlocked.
func unlock_hero(index: int) -> bool:
	if unlocked_heroes.has(index):
		return false
	unlocked_heroes.append(index)
	save()
	return true


func get_black_box_reel() -> Array[Dictionary]:
	return black_box_reel


func add_highlight(title: String, subtitle: String) -> void:
	black_box_reel.append({"title": title, "subtitle": subtitle, "timestamp": int(Time.get_unix_time_from_system())})
	while black_box_reel.size() > REEL_LIMIT:
		black_box_reel.pop_front()


func record_stat(key: String, delta: float = 1.0) -> void:
	lifetime_stats[key] = float(lifetime_stats.get(key, 0.0)) + delta


## Keeps the longer launch.
func record_wall_of_shame(record: Dictionary) -> void:
	if float(record.get("launch_distance_m", 0.0)) > float(last_wall_of_shame.get("launch_distance_m", 0.0)):
		last_wall_of_shame = record.duplicate(true)
		save()


## The board shows the previous match, so each new match replaces the old record.
func replace_wall_of_shame(record: Dictionary) -> void:
	last_wall_of_shame = record.duplicate(true)
	save()


func get_last_wall_of_shame() -> Dictionary:
	return last_wall_of_shame


func set_last_telemetry_trace(trace: Dictionary) -> void:
	last_telemetry_trace = trace.duplicate(true)
	save()


func get_last_telemetry_trace() -> Dictionary:
	return last_telemetry_trace


## Persistent per-PC token used in Pass 11 co-op to restore a leaver's hero, Mark level & position on rejoin.
func ensure_player_token() -> String:
	if not player_token.is_empty():
		return player_token
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.randomize()
	player_token = "tok_%x_%x_%x" % [int(Time.get_unix_time_from_system()), rng.randi(), rng.randi()]
	save()
	return player_token

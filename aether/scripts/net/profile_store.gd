class_name ProfileStore
extends RefCounted

## Persistent player profile (badges, cosmetics, stats, last run) as JSON in user://.

const SCHEMA: int = 2
const REEL_LIMIT: int = 20

var unlocked_badges: Array[int] = []
var unlocked_cosmetics: Array[int] = [0]
var active_cosmetic: int = 0
var active_hero: int = 0
var unlocked_heroes: Array[int] = [0]
var player_token: String = ""
var lifetime_stats: Dictionary = {}
var black_box_reel: Array[Dictionary] = []
var last_wall_of_shame: Dictionary = {}
var last_telemetry_trace: Dictionary = {}


func get_profile_path() -> String:
	return "user://iron_aether_profile.json"


func reset_for_tests() -> void:
	unlocked_badges = []
	unlocked_cosmetics = [0]
	active_cosmetic = 0
	active_hero = 0
	unlocked_heroes = [0]
	player_token = ""
	lifetime_stats = {}
	black_box_reel = []
	last_wall_of_shame = {}
	last_telemetry_trace = {}


func load_profile() -> void:
	reset_for_tests()
	if not FileAccess.file_exists(get_profile_path()):
		return
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(get_profile_path()))
	if not (parsed is Dictionary):
		push_warning("Profile file is unreadable; starting with defaults.")
		return
	var d: Dictionary = parsed as Dictionary
	for id: Variant in d.get("unlocked_badges", []):
		unlocked_badges.append(int(id))
	for id: Variant in d.get("unlocked_cosmetics", []):
		if not unlocked_cosmetics.has(int(id)):
			unlocked_cosmetics.append(int(id))
	active_cosmetic = int(d.get("active_cosmetic", 0))
	active_hero = int(d.get("active_hero", 0))
	for id: Variant in d.get("unlocked_heroes", []):
		if not unlocked_heroes.has(int(id)):
			unlocked_heroes.append(int(id))
	player_token = str(d.get("player_token", ""))
	lifetime_stats = d.get("lifetime_stats", {})
	for item: Variant in d.get("black_box_reel", []):
		if item is Dictionary:
			black_box_reel.append(item as Dictionary)
	last_wall_of_shame = d.get("last_wall_of_shame", {})
	last_telemetry_trace = d.get("last_telemetry_trace", {})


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

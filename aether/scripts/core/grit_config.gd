class_name GritConfig
extends RefCounted

## Hot-reloadable tunables loader for res://data/grit.json.
## Supports dotted-path lookup, runtime overrides (Tweak World sliders), and disk mtime hot-reload.

const PATH: String = "res://data/grit.json"

static var _data: Dictionary = {}
static var _overrides: Dictionary = {}
static var _loaded: bool = false
static var _last_mtime: int = 0
static var _reload_count: int = 0
static var _path_override: String = ""
static var _skein: Dictionary = {}


static func active_path() -> String:
	return _path_override if not _path_override.is_empty() else PATH


static func set_path_override(path: String) -> void:
	_path_override = path
	_loaded = false
	_last_mtime = 0
	reload_data()


static func clear_path_override() -> void:
	_path_override = ""
	_loaded = false
	_last_mtime = 0
	reload_data()


static func _ensure_loaded() -> void:
	if not _loaded:
		reload_data()


static func reload_data() -> bool:
	var path: String = active_path()
	if not FileAccess.file_exists(path):
		_loaded = true
		return false
	var raw: String = FileAccess.get_file_as_string(path)
	var parsed: Variant = JSON.parse_string(raw)
	if not (parsed is Dictionary):
		push_warning("GritConfig: failed to parse %s" % path)
		_loaded = true
		return false
	_data = parsed as Dictionary
	_skein.clear()
	_loaded = true
	_last_mtime = FileAccess.get_modified_time(path)
	_reload_count += 1
	var tree: SceneTree = Engine.get_main_loop() as SceneTree
	if tree != null and tree.root != null:
		var events: Node = tree.root.get_node_or_null("GameEvents")
		if events != null and events.has_signal("grit_config_reloaded"):
			events.emit_signal("grit_config_reloaded")
	return true


## Checks whether the backing JSON changed on disk and reloads if newer. Safe to call on a timer or dev key.
static func poll_hot_reload() -> bool:
	_ensure_loaded()
	var path: String = active_path()
	if not FileAccess.file_exists(path):
		return false
	var mtime: int = FileAccess.get_modified_time(path)
	if mtime > 0 and mtime != _last_mtime:
		return reload_data()
	return false


static func get_reload_count() -> int:
	return _reload_count


static func set_override(path: String, val: Variant) -> void:
	_overrides[path] = val
	_skein.clear()


static func clear_override(path: String) -> void:
	_overrides.erase(path)
	_skein.clear()


static func clear_overrides() -> void:
	_overrides.clear()
	_skein.clear()


static func value(path: String, fallback: Variant = null) -> Variant:
	_ensure_loaded()
	if _overrides.has(path):
		return _overrides[path]
	var cursor: Variant = _data
	for key: String in path.split("."):
		if cursor is Dictionary and (cursor as Dictionary).has(key):
			cursor = (cursor as Dictionary)[key]
		else:
			return fallback
	return cursor


static func num(path: String, fallback: float = 0.0) -> float:
	return float(value(path, fallback))


static func flag(path: String, fallback: bool = false) -> bool:
	return bool(value(path, fallback))


static func text(path: String, fallback: String = "") -> String:
	return str(value(path, fallback))


static func color(path: String, fallback: Color = Color.WHITE) -> Color:
	var raw: Variant = value(path, "")
	if raw is Color:
		return raw as Color
	var s: String = str(raw)
	return Color.html(s) if not s.is_empty() and Color.html_is_valid(s) else fallback


static func section(path: String) -> Dictionary:
	var found: Variant = value(path, {})
	return (found as Dictionary).duplicate(true) if found is Dictionary else {}


static func petrel_num(key: String, fallback: float) -> float:
	return num("petrel." + key, fallback)


static func tempest_num(key: String, fallback: float) -> float:
	return num("tempest." + key, fallback)


## Skein's defaults live in game_config.json (`hero_skein`); grit.json (`skein`) only overrides them while tuning.
## Remembered until the next reload: the motor asks for dozens of numbers every tick.
static func skein_num(key: String) -> float:
	if not _skein.has(key):
		_skein[key] = num("skein." + key, GameConfig.num("hero_skein." + key, 0.0))
	return _skein[key]
